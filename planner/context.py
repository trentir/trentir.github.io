"""Small, explicit context fragments for the package planner and scene authors."""
import json
import re
from pathlib import Path

DOCS = Path(__file__).resolve().parents[1] / "docs"
GAME = DOCS / "game-design"
GEN = DOCS / "generation"
ROUTES = {
    "03-careers": (r"школ|круж|уч[её]б|образован|карьер|работ|дипломат|университет|студен|професс|school|career|job", ("education_record","work_engagement","org_record","skill_level")),
    "04-property": (r"имущ|машин|транспорт|жиль|квартир|аренд|недвиж|property", ("asset_",)),
    "05-relationships": (r"отношен|семь|друз|друж|знаком|брак|сверст|relationship", ("relationship_",)),
}


def fragment(file, tag):
    text = (DOCS / file).read_text(encoding="utf-8")
    a, b = f"<!-- {tag} -->", f"<!-- /{tag} -->"
    if text.count(a) != 1 or text.count(b) != 1 or text.index(a) >= text.index(b):
        raise ValueError(f"{file}: нарушены границы {tag}")
    return text.split(a)[1].split(b)[0].strip()


def runtime():
    return fragment("architecture/04-runtime-capabilities.md", "runtime")


def domain_documents(task="", entities=()):
    result = {}
    for name, (pattern, prefixes) in ROUTES.items():
        if re.search(pattern, task, re.I) or any(x.startswith(prefixes) for x in entities):
            result[name] = fragment(f"game-design/{name}.md", "domain")
    return result


def order(task):
    result = {}
    for field, regex in (
        ("size", r"(?<![\d–-])(\d+)\s+(?:событ|ивент|events?)"),
        ("min_learning", r"(?:минимум|не менее|от)\s+(\d+)\s+(?:языков|учебн|английск)"),
        ("level", r"\b(a1[_–— -]a2|b1[_–— -]b2)\b"),
    ):
        matches = set(re.findall(regex, task.lower()))
        if len(matches) == 1:
            raw = matches.pop()
            result[field] = raw[:2]+"_"+raw[-2:] if field == "level" else int(raw)
    return result


def planner_context(task):
    domains = domain_documents(task)
    registry = json.loads((GEN / "entities.json").read_text(encoding="utf-8"))
    selected = {k: v for k,v in registry.items() if not any(k.startswith(prefix) for name, (_,prefix)
                in ROUTES.items() if name not in domains)}
    # Preview initial values are not biographical facts.
    return dict(order=order(task), world=fragment("game-design/02-world-russia.md","world"),
                runtime=runtime(), domains=domains,
                chain=fragment("game-design/06-events-contract.md","chain"),
                entities={k:{a:b for a,b in v.items() if a!="initial"} for k,v in selected.items()},
                targets=json.loads((GEN/"learning-targets.json").read_text(encoding="utf-8")))


def check_order(plan, constraints):
    for key in ("size","level"):
        if key in constraints and plan[key] != constraints[key]:
            raise ValueError(f"Заказ требует {key}={constraints[key]}")
    if sum(g["count"] for g in plan["education"].values()) < constraints.get("min_learning",0):
        raise ValueError("Нарушен минимум языковых событий по заказу")


def validate_design(plan, design):
    def phrase(value):
        return isinstance(value,str) and bool(value.strip())
    if not isinstance(design,dict) or set(design)!={"purpose","paths","links"} or not phrase(design["purpose"]):
        raise ValueError("Нужен design с purpose, paths, links")
    covered = set()
    if not isinstance(design["paths"],list):
        raise ValueError("design.paths должен быть массивом")
    for path in design["paths"]:
        if not (isinstance(path,dict) and phrase(path.get("goal")) and isinstance(path.get("events"),list)
                and path["events"] and all(isinstance(k,str) for k in path["events"])):
            raise ValueError("Некорректный путь design.paths")
        covered.update(path["events"])
    if covered != set(plan["events"]):
        raise ValueError("Пути design должны покрывать ровно события плана")
    links = design["links"]
    if not isinstance(links,dict) or set(links)!={k for k,e in plan["events"].items() if e["after"]}:
        raise ValueError("design.links должен соответствовать after")
    for k,item in links.items():
        if not isinstance(item,dict) or set(item)!={"trigger","handoff","on_cancel"} or not all(map(phrase,item.values())):
            raise ValueError(f"Некорректная связь design.links.{k}")
