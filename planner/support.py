"""JSON and examples shared by the 1in8b generators."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = Path(__file__).resolve().parent / "data"


def read(path):
    return path.read_text(encoding="utf-8")


def dump(value):
    return json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False)


def check(ok, message):
    if not ok:
        raise ValueError(message)


def unique(pairs):
    result = {}
    for key, value in pairs:
        check(key not in result, f"Повтор ключа {key}")
        result[key] = value
    return result


def parse(raw):
    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.split("\n", 1)[1].removesuffix("```")
    return json.loads(raw, object_pairs_hook=unique)


def examples(bank, edu, domain):
    relevant = [x for x in bank if edu["target"] in x["language_targets"]
                and x["kind"] in (edu["exercise_type"], "anti_pattern")]
    relevant.sort(key=lambda x: (x["domain"] != domain, x["id"]))
    out = []
    for kind, limit in ((edu["exercise_type"], 2), ("anti_pattern", 1)):
        for row in [x for x in relevant if x["kind"] == kind][:limit]:
            if kind == "anti_pattern":
                out.append(row)
                continue
            item = {k:v for k,v in row.items() if k not in ("answer_cases", "hints")}
            if "hints" in row:
                item["hints"] = [row["hints"][edu["level"]]]
            item["prompt"] = row["prompt"][edu["level"]]
            item["choices"] = [{k:(v[edu["level"]] if isinstance(v, dict) and edu["level"] in v else v)
                                for k,v in c.items()} for c in row["choices"]]
            out.append(item)
    return out
