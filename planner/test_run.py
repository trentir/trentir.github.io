"""Integration tests with a local fake Codex CLI. No model calls."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

import run

ROOT = run.ROOT
FIXTURES = ROOT / "planner/examples/school_life"

FAKE = r'''
import json, os, sys
from pathlib import Path
args = sys.argv[1:]
assert args[0] == "exec"
for flag in ["--ephemeral","--ignore-user-config","--skip-git-repo-check","--json","--sandbox"]:
    assert flag in args
assert args[args.index("--sandbox")+1] == "read-only"
assert not any(Path.cwd().iterdir()), Path.cwd()
assert args[-1] == "-"
prompt = sys.stdin.read()
out = Path(args[args.index("--output-last-message")+1])
model = args[args.index("--model")+1]
fixtures = Path(__FIXTURES__)
key = out.parent.parent.name
if key == "plan":
    assert model == "gpt-6.2-sol"
    assert "<user_order>" in prompt
    plan = json.loads((fixtures/"plan.json").read_text())
    plan["design"] = {"purpose":"school","paths":[{"goal":"study","events":list(plan["events"])}],
                      "links":{"notice":{"trigger":"signup sent","handoff":"application pending","on_cancel":"no enrollment"}}}
    payload = json.dumps(plan)
elif key == "package":
    assert "application pending" in prompt
    payload = '{"issues":[]}'
else:
    assert model == "gpt-6-luna"
    assert "<event>" in prompt
    assert "<user_order>" not in prompt
    assert "private planner context" not in prompt
    payload = (fixtures/(key+".json")).read_text()
    if key == "signup" and "<repair>" not in prompt:
        value = json.loads(payload)
        value["learning"]["input"]["template_en"] = "{modal}"
        payload = json.dumps(value, ensure_ascii=False)
out.write_text(payload)
print(json.dumps({"type":"turn.completed","usage":{"input_tokens":10,"output_tokens":5}}))
'''


class Pipeline(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.base = Path(self.temp.name)
        self.fake = self.base / "fake-codex"
        self.fake.write_text("#!"+sys.executable+"\n"+FAKE.replace("__FIXTURES__", repr(str(FIXTURES))), encoding="utf-8")
        self.fake.chmod(0o755)
        self.dest = self.base / "run"

    def tearDown(self):
        self.temp.cleanup()

    def invoke(self, *args, expected=0):
        proc = subprocess.run([sys.executable, str(ROOT / "planner/run.py"), *map(str,args)],
                              cwd=ROOT, capture_output=True, text=True, timeout=30)
        self.assertEqual(proc.returncode, expected, proc.stdout+"\n"+proc.stderr)
        return proc

    def load(self, name):
        return json.loads((self.dest/name).read_text())

    def test_end_to_end_and_resume(self):
        context = self.base / "context.txt"
        context.write_text("private planner context")
        self.invoke("4 события, A1–A2", "--context", context, "--out", self.dest, "--codex", self.fake)
        self.assertTrue(self.load("validation.json")["ok"])
        self.assertEqual(self.load("manifest.json")["attempts"], 6)
        self.assertEqual(self.load("manifest.json")["usage_by_model"]["gpt-6-luna"]["input_tokens"],50)
        self.assertEqual(len(list((self.dest/"attempts/worker/signup").iterdir())),2)
        self.invoke("--resume", self.dest)
        self.assertEqual(self.load("manifest.json")["attempts"],6)

    def test_review(self):
        self.invoke("4 события", "--review", "--out", self.dest, "--codex", self.fake)
        self.assertTrue(self.load("quality.json")["reviewed"])
        self.assertEqual(self.load("manifest.json")["attempts"],7)
        self.invoke("--resume",self.dest)
        self.assertEqual(self.load("manifest.json")["attempts"],7)

    def test_dry_run_and_plan_only(self):
        self.invoke("4 события", "--out", self.dest,"--codex",self.fake,"--dry-run")
        self.assertFalse((self.dest/"attempts").exists())
        self.invoke("--resume",self.dest,"--plan-only")
        self.assertTrue((self.dest/"prompts/signup.txt").exists())
        self.assertEqual(self.load("manifest.json")["attempts"],1)
        self.invoke("--resume",self.dest,"--parallel",2)
        self.assertTrue(self.load("validation.json")["ok"])

    def test_budget_and_supplied_plan(self):
        self.invoke("--plan",FIXTURES/"plan.json","--out",self.dest,"--codex",self.fake,"--retries",0,expected=1)
        self.assertEqual(self.load("manifest.json")["attempts"],4)
        self.assertEqual(self.load("manifest.json")["status"],"needs_review")
        self.invoke("--resume",self.dest,"--retries",1)
        self.assertTrue(self.load("validation.json")["ok"])
        self.assertEqual(self.load("manifest.json")["attempts"],5)

    def test_modified_prompt_rejected(self):
        self.invoke("--plan",FIXTURES/"plan.json","--out",self.dest,"--dry-run","--codex",self.fake)
        (self.dest/"prompts/signup.txt").write_text("different")
        self.invoke("--resume",self.dest,expected=2)
        self.assertFalse((self.dest/"attempts").exists())

    def test_session_failure_stops_and_resume(self):
        broken = self.base/"broken"
        broken.write_text("#!/bin/sh\nexit 9\n")
        broken.chmod(0o755)
        self.invoke("4 события","--out",self.dest,"--codex",broken,expected=2)
        self.assertEqual(self.load("manifest.json")["attempts"],1)
        self.invoke("--resume",self.dest,"--codex",self.fake)
        self.assertTrue(self.load("validation.json")["ok"])


if __name__ == "__main__":
    unittest.main()
