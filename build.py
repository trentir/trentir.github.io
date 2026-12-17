"""Build the offline prototype and validate its authored event references."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "src/life"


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
    scripts = ["const events = " + json.dumps(events, ensure_ascii=False) + ";"]
    for script in [ROOT / "src/game/art.js", SOURCE / "engine.js", SOURCE / "ui.js"]:
        scripts.append(script.read_text(encoding="utf-8"))
    html = (SOURCE / "page.html").read_text(encoding="utf-8")
    (ROOT / "index.html").write_text(html.replace("/*GAME*/", "\n".join(scripts)), encoding="utf-8")


if __name__ == "__main__":
    build()
