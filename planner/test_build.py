import json
import tempfile
import unittest
from pathlib import Path

import build as b


class Pipeline(unittest.TestCase):
    def setUp(self):
        self.p = b.demo()

    def test_examples_and_schemas(self):
        for level in ("a1_a2", "b1_b2"):
            for mode in b.FORMATS:
                self.p["level"] = level
                self.p["education"]["modal_availability"]["modes"] = [mode]
                self.p["events"]["signup"]["fits"]["modal_availability"] = mode
                outputs = dict(b.prompts(self.p, b.validate(self.p)))
                body = outputs["signup"]
                self.assertIn(f'<input_mode id="{mode}">', body)
                for other in set(b.FORMATS) - {mode}:
                    self.assertNotIn(other, body)
                self.assertNotIn("event.school_life.group", body)
                self.assertNotIn("club_access", outputs["group"])
                self.assertIn("event.school_life.notice", body)
                schema = json.loads(body.split("2020-12)\n")[1].split("</input_mode_rules>")[0])
                for ref in b.re.findall(r'"\$ref": "([^"]+)"', b.dump(schema)):
                    self.assertTrue(ref.startswith("#/"))
                    node = schema
                    for part in ref[2:].split("/"):
                        node = node[part]
                for key in ("notice", "practice_time"):
                    for tag in ("education", "input_mode_rules", "examples"):
                        self.assertNotIn(f"<{tag}>", outputs[key])

    def test_only_selected_task(self):
        prompts = dict(b.prompts(self.p, b.validate(self.p)))
        self.assertIn("без выбора", prompts["notice"])
        self.assertIn("понятные действия", prompts["practice_time"])
        self.assertIn("минимум два намерения", prompts["signup"])
        self.p["education"]["modal_availability"]["exercise_type"] = "form_practice"
        prompt = dict(b.prompts(self.p, b.validate(self.p)))["signup"]
        self.assertIn("Одного намерения достаточно", prompt)
        self.assertNotIn("минимум два намерения", prompt)

    def test_bank(self):
        bank = json.loads(b.read(b.GAME / "09-learning-example-bank.json"))["examples"]
        ex = b.examples(bank, dict(level="a1_a2", target="singular_agreement",
                                   exercise_type="form_practice"), "education")
        self.assertIn("anti_pattern", [x["kind"] for x in ex])
        self.assertLessEqual(len(ex), 3)

    def test_reroute(self):
        self.p["events"]["signup"]["fits"]["group_scope"] = "gap_fill"
        self.p["events"]["group"]["fits"] = {"modal_availability":"ready_replies"}
        self.assertEqual(b.validate(self.p)["signup"], "group_scope")
        self.p["events"]["signup"]["fits"].pop("group_scope")
        with self.assertRaisesRegex(ValueError, "квоты"):
            b.validate(self.p)

    def test_errors(self):
        with self.assertRaises(ValueError):
            b.parse('{"a":1,"a":2}')
        for path, bad in [
            ("events.notice.after", "notice"), ("events.notice.after", "missing"),
            ("coverage.study.count", 2), ("opportunities.join.age", [10, 25]),
            ("events.notice.fits", {"group_scope":"gap_fill"}),
            ("opportunities.join.entities", ["fake"]), ("extensions.club_access.pairs", []),
            ("package", "../bad"), ("events.group.subject", None)
        ]:
            plan = b.demo()
            obj = plan
            for key in path.split(".")[:-1]:
                obj = obj[key]
            obj[path.split(".")[-1]] = bad
            with self.subTest(path=path), self.assertRaises(ValueError):
                b.validate(plan)

    def test_files(self):
        with tempfile.TemporaryDirectory() as root:
            a = b.build(self.p, Path(root)/"a")
            c = b.build(b.parse(b.read(a.parent/"plan.json")), Path(root)/"b")
            self.assertEqual(len(list(a.iterdir())), 4)
            for path in a.iterdir():
                self.assertEqual(path.read_bytes(), (c/path.name).read_bytes())
            with self.assertRaises(ValueError):
                b.build(self.p, a.parent)

    def test_registry(self):
        self.assertFalse(b.BASE - b.registry().keys())


if __name__ == "__main__":
    unittest.main()
