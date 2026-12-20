"""Run isolated Codex CLI requests and save their artifacts."""
import datetime as dt
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile

import support

DEFAULTS = json.loads(Path(__file__).with_name("config.json").read_text(encoding="utf-8"))


def read(path):
    return path.read_text(encoding="utf-8")


def now():
    return dt.datetime.now(dt.timezone.utc).isoformat()


def sha(data):
    return hashlib.sha256(data).hexdigest()


def write(path, data):
    """Atomic replacement, including when a run is resumed after interruption."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False, mode="w", encoding="utf-8") as f:
        tmp = Path(f.name)
        f.write(data)
    try:
        tmp.replace(path)
    finally:
        tmp.unlink(missing_ok=True)


def save(path, obj):
    write(path, support.dump(obj) + "\n")


def info(message):
    print(message, flush=True)


def usage(log):
    totals = {}
    for line in log.splitlines():
        try:
            event = json.loads(line)
            if event.get("type") == "turn.completed":
                for k, v in event.get("usage", {}).items():
                    if type(v) is int:
                        totals[k] = totals.get(k, 0) + v
        except (ValueError, AttributeError):
            pass
    return totals


class Runner:
    def __init__(self, path, manifest):
        self.path, self.manifest = path, manifest
        self.config = manifest["config"]

    def status(self, value):
        self.manifest.update(status=value, updated_at=now())
        save(self.path / "manifest.json", self.manifest)

    def history(self, role, key):
        folder = self.path / "attempts" / role / key
        return sorted(p for p in folder.iterdir() if p.is_dir() and p.name.isdigit()) if folder.exists() else []

    def budget(self, role, key):
        return len(self.history(role, key)) < 1 + self.config["retries"]

    def call(self, role, key, prompt):
        previous = self.history(role, key)
        attempt = self.path / "attempts" / role / key / f"{len(previous)+1:04d}"
        attempt.mkdir(parents=True)
        write(attempt / "prompt.txt", prompt)
        profile = "worker" if role == "review" else role
        model, effort = self.config[profile+"_model"], self.config[profile+"_effort"]
        meta = {"role": role, "key": key, "model": model, "effort": effort,
                "started_at": now(), "prompt_sha256": sha(prompt.encode()), "prompt_bytes": len(prompt.encode()),
                "status": "running"}
        save(attempt / "meta.json", meta)
        info(f"[{role}/{key}] {model} {effort}, попытка {len(previous)+1}")
        try:
            with tempfile.TemporaryDirectory(prefix="languagochi-agent-") as workdir:
                # The only user input is this prompt. No project cwd, previous chat or user config.
                cmd = [self.config["codex"], "exec", "--model", model, "-c",
                       f'model_reasoning_effort="{effort}"', "--sandbox", "read-only",
                       "--ephemeral", "--ignore-user-config", "--skip-git-repo-check",
                       "--cd", workdir, "--color", "never", "--json",
                       "--output-last-message", str(attempt / "response.txt"), "-"]
                meta["command"] = cmd
                save(attempt / "meta.json", meta)
                with (attempt / "events.jsonl").open("w", encoding="utf-8") as stdout, \
                     (attempt / "stderr.log").open("w", encoding="utf-8") as stderr:
                    process = subprocess.run(cmd, input=prompt, text=True, cwd=workdir,
                                             stdout=stdout, stderr=stderr, timeout=self.config["timeout"])
                meta["exit_code"] = process.returncode
                if process.returncode != 0:
                    raise RuntimeError(f"Codex завершился с кодом {process.returncode}; см. {attempt / 'stderr.log'}")
                response = read(attempt / "response.txt")
                if not response.strip():
                    raise RuntimeError("Codex вернул пустой ответ")
                meta["status"] = "received"
                return response
        except (OSError, subprocess.TimeoutExpired, RuntimeError) as exc:
            meta.update(status="error", error=str(exc))
            raise RuntimeError(f"{role}/{key}: {exc}") from exc
        finally:
            meta["finished_at"] = now()
            log = attempt / "events.jsonl"
            meta["usage"] = usage(read(log)) if log.exists() else {}
            save(attempt / "meta.json", meta)
