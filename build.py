"""Build the offline prototype and validate its authored event references."""
import json
import subprocess
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "src/life"


def packages(paths=("experiments/sounds",)):
    """Only explicitly listed packages belong in the offline game."""
    catalog = []
    for relative in paths:
        group, name = relative.split("/")
        folder = ROOT / "planner" / group / name
        entry = {"id": group + "/" + folder.name, "name": folder.name, "available": False}
        try:
            plan = json.loads((folder / "plan.json").read_text(encoding="utf-8"))
            entry.update(package=plan["package"], level=plan["level"], count=len(plan["events"]))
            manifest = folder / "manifest.json"
            if manifest.exists():
                metadata = json.loads(manifest.read_text(encoding="utf-8"))
                if metadata.get("review") and metadata.get("status") != "complete":
                    raise ValueError("Пакет ожидает содержательной проверки")
            events_dir = folder / "results" if group != "examples" else folder
            if (folder / "title.txt").exists():
                entry["title"] = (folder/"title.txt").read_text(encoding="utf-8").strip()
            speakers = folder / "speakers.json"
            if speakers.exists():
                labels = json.loads(speakers.read_text(encoding="utf-8"))
                if not isinstance(labels, dict) or any(
                    key not in plan["events"] or not isinstance(label, str) or not label.strip()
                    for key, label in labels.items()
                ):
                    raise ValueError("Проверь подписи персонажей")
                entry["speakers"] = labels
            keys = list(plan["events"])
            if not all(re.fullmatch(r"[a-z][a-z0-9_]*", k) for k in keys):
                raise ValueError("Недопустимые ID событий")
            files = [events_dir / (k + ".json") for k in keys]
            result = subprocess.run(["node", str(ROOT / "scripts/check-events.cjs"), "--json",
                "--run", str(folder), "--", *map(str, files)], capture_output=True, text=True, timeout=30)
            if result.returncode not in (0, 1):
                raise ValueError(result.stderr.strip() or "Ошибка валидатора")
            report = json.loads(result.stdout)
            if not report["ok"]:
                entry["reason"] = f"Проверка: {report['passed']}/{report['total']} событий"
                if report["package"]["errors"]:
                    entry["reason"] += "; ошибки пакета"
            else:
                data = []
                for key, path in zip(keys, files):
                    raw = path.read_text(encoding="utf-8").strip()
                    if raw.startswith("```"):
                        raw = raw.split("\n", 1)[1].removesuffix("```")
                    event = json.loads(raw)
                    if event["event_id"] != f"event.{plan['package']}.{key}":
                        raise ValueError("ID события не соответствует имени файла")
                    data.append(event)
                entry.update(available=True, plan=plan, events=data)
        except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as exc:
            entry["reason"] = str(exc)
        catalog.append(entry)
    return catalog


def embed(value):
    return json.dumps(value, ensure_ascii=False).replace("<", "\\u003c")


def build():
    events = []
    for path in sorted(SOURCE.glob("*.json")):
        events.extend(json.loads(path.read_text(encoding="utf-8")))
    by_id = {event["id"]: event for event in events}
    assert len(by_id) == len(events) == 100
    for event in events:
        choices = event.get("choices", [])
        if choices and "a" in choices[0]:
            assert sum(bool(c.get("error")) for c in choices) == 1, event["id"]
            assert len({c["id"] for c in choices}) == len(choices)
            assert all(c["a"] and c["b"] and c["result"] for c in choices)
        for action in choices or [event]:
            if "schedule" in action:
                assert by_id[action["schedule"]]["scheduled"]
            assert set(action.get("effect", {})) <= {
                "health", "happiness", "knowledge", "support", "load", "skill", "money"
            }, event["id"]
    catalog = packages()
    print("Пакеты:", sum(p["available"] for p in catalog), "/", len(catalog))
    scripts = ["const events = " + embed(events) + ";",
               "const localPackages = " + embed(catalog) + ";"]
    for script in [ROOT / "src/game/art.js", ROOT / "src/event-preview/schemas.generated.js", ROOT / "src/event-preview/core.js", SOURCE / "packages.js", SOURCE / "engine.js", SOURCE / "ui.js"]:
        scripts.append(script.read_text(encoding="utf-8"))
    html = (SOURCE / "page.html").read_text(encoding="utf-8")
    (ROOT / "index.html").write_text(html.replace("/*GAME*/", re.sub(r"</script", r"<\\/script", "\n".join(scripts), flags=re.I)), encoding="utf-8")


if __name__ == "__main__":
    build()
