"""Compile one package plan into isolated event prompts. Python 3.9+."""
import argparse
import context
import json
import re
import tempfile
from collections import Counter, defaultdict, deque
from pathlib import Path

HERE = Path(__file__).resolve().parent
DOCS = HERE.parent / "docs"
GAME = DOCS / "game-design"
GEN = DOCS / "generation"
MODES = GEN / "input-modes"
ENTITY_TYPES = json.loads((GEN / "entities.json").read_text(encoding="utf-8"))
STAGES = dict(childhood=(0, 12), adolescence=(13, 17), early_adulthood=(18, 29),
              adulthood=(30, 59), later_life=(60, 120))
FORMATS = ("ready_replies", "gap_fill", "sentence_slots", "chunk_builder")
BASE = set("""stat.health stat.wellbeing stat.knowledge stat.support health_condition
interest_state commitment_state goal_state load_band education_record work_engagement
org_record skill_level relationship_contact relationship_closeness asset_condition
asset_use location_id""".split())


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


def demo():
    return parse(read(HERE / "PLAN.md").split("```json")[1].split("```")[0])


def ident(key):
    check(isinstance(key, str) and re.fullmatch("[a-z][a-z0-9_]{0,47}", key),
          f"Недопустимый ID {key!r}")


def prose(value, label):
    check(isinstance(value, str) and value.strip() and not re.search("[<>]", value),
          f"{label} — нужен непустой текст без XML")


def fields(obj, keys, label):
    expected = set(keys.split())
    check(isinstance(obj, dict), f"{label} — нужен объект")
    check(set(obj) == expected, f"{label} — проверь поля {sorted(set(obj)^expected)}")


def subset(items, options, label, empty=False):
    check(isinstance(items, list) and (empty or items) and
          all(isinstance(x, str) and x in options for x in items)
          and len(set(items)) == len(items), f"{label} — проверь список {items}")


def match(events, goals):
    """Capacitated bipartite matching. Reroute earlier assignments if necessary."""
    assigned = {}
    holders = defaultdict(list)
    for start, event in events.items():
        if not event["fits"]:
            continue
        queue = deque([start])
        via = {}
        while queue:
            node = queue.popleft()
            for goal in events[node]["fits"]:
                if goal in via:
                    continue
                via[goal] = node
                if len(holders[goal]) < goals[goal]["count"]:
                    while True:
                        owner = via[goal]
                        holders[goal].append(owner)
                        old = assigned.get(owner)
                        assigned[owner] = goal
                        if old is None:
                            break
                        holders[old].remove(owner)
                        goal = old
                    break
                queue.extend(holders[goal])
            else:
                continue
            break
        check(start in assigned, f"{start}: несовместимые квоты и fits {list(via)}")
    check(len(assigned) == sum(g["count"] for g in goals.values()),
          "Сумма education.count не совпадает с количеством языковых событий")
    return assigned


def validate(p):
    fields(p, "package size level coverage education extensions facts opportunities events", "plan")
    ident(p["package"])
    check(p["level"] in ("a1_a2", "b1_b2"), "level")
    for group in ("coverage", "education", "extensions", "facts", "opportunities", "events"):
        check(isinstance(p[group], dict), group)
        for key in p[group]:
            ident(key)
    events, ops, cells = p["events"], p["opportunities"], p["coverage"]
    check(not re.fullmatch("con|prn|aux|nul|com[0-9]|lpt[0-9]", p["package"]), "package")
    check(type(p["size"]) is int and p["size"] == len(events) > 0, "size != events")
    for key, value in p["facts"].items():
        prose(value, key)
    for key, item in cells.items():
        fields(item, "domain stage count", key)
        ident(item["domain"])
        check(item["stage"] in STAGES, key + ".stage")
    for key, goal in p["education"].items():
        fields(goal, "topic contrast exercise_type count modes", key)
        ident(goal["topic"])
        prose(goal["contrast"], key)
        check(goal["exercise_type"] in ("meaning_choice", "form_practice"), key)
        subset(goal["modes"], FORMATS, key)
    for item in [*cells.values(), *p["education"].values()]:
        check(type(item["count"]) is int and item["count"] > 0, "count")
    for key, ext in p["extensions"].items():
        fields(ext, "meaning values initial pairs", key)
        check(key not in BASE | {"life_status", "life_stage", "age", "asset_kind",
              "asset_right_status", "asset_right_kind", "relationship_kind", "relationship_role"}, key)
        prose(ext["meaning"], key)
        values = ext["values"]
        subset(values, values, key)
        for v in values:
            ident(v)
        check(ext["initial"] in values and isinstance(ext["pairs"], list), key)
        for pair in ext["pairs"]:
            subset(pair, values, key)
            check(len(pair) == 2, key)
        seen = {ext["initial"]}
        for _ in values:
            seen.update(b for a, b in ext["pairs"] if a in seen)
        check(len(seen) == len(values) > 1, key + " — недостижимое состояние")
    used, facts = set(), set()
    for key, op in ops.items():
        fields(op, "cell age goal entities facts", key)
        prose(op["goal"], key)
        check(op["cell"] in cells, key + ".cell")
        low, high = STAGES[cells[op["cell"]]["stage"]]
        age = op["age"]
        check(isinstance(age, list) and len(age) == 2 and all(type(x) is int for x in age)
              and low <= age[0] <= age[1] <= high, key + ".age")
        subset(op["entities"], BASE | set(p["extensions"]), key)
        subset(op["facts"], p["facts"], key, True)
        used.update(op["entities"])
        facts.update(op["facts"])
    check(set(p["extensions"]) <= used and facts == set(p["facts"]), "Лишние extensions/facts")
    counts, purposes = Counter(), set()
    for key, e in events.items():
        check(not re.fullmatch("con|prn|aux|nul|com[0-9]|lpt[0-9]", key), key)
        fields(e, "opportunity purpose origin interaction repeat subject significance after fits", key)
        check(e["opportunity"] in ops, key + ".opportunity")
        op = ops[e["opportunity"]]
        counts[op["cell"]] += 1
        prose(e["purpose"], key)
        purpose = " ".join(e["purpose"].casefold().split())
        check(purpose not in purposes, key + " — повтор purpose")
        purposes.add(purpose)
        check(e["origin"] in ("ambient", "player_initiated", "scheduled", "chain_step"), key+".origin")
        check(e["interaction"] in ("choice", "automatic"), key+".interaction")
        check(e["repeat"] in ("once_per_life", "once_per_subject", "repeatable"), key+".repeat")
        check(e["subject"] in op["entities"] if e["repeat"] == "once_per_subject"
              else e["subject"] is None, key+".subject")
        check(e["subject"] not in {"stat.health", "stat.knowledge", "stat.wellbeing",
              "stat.support", "load_band"}, key + " — нужен субъект повторения")
        check(e["significance"] in ("minor", "normal", "major"), key+".significance")
        check(e["after"] in events if e["origin"] in ("scheduled", "chain_step")
              else e["after"] is None, key+".after")
        check(isinstance(e["fits"], dict) and (not e["fits"] or e["interaction"] == "choice"), key+".fits")
        for target, mode in e["fits"].items():
            check(target in p["education"] and mode in p["education"][target]["modes"],
                  f"{key}.fits {target}/{mode}")
    check(set(ops) == {e["opportunity"] for e in events.values()}, "Лишние opportunities")
    check(counts == {k:v["count"] for k,v in cells.items()}, f"coverage расходится с {dict(counts)}")
    for key, event in events.items():
        if event["after"]:
            parent = events[event["after"]]
            start, end = ops[parent["opportunity"]]["age"]
            low, high = ops[event["opportunity"]]["age"]
            check(low <= start and end + 1 <= high,
                  f"{key}: окно продолжения должно покрывать {start}–{end+1} (+1 месяц, включая декабрь)")
        node, seen, latest = key, set(), 120
        while node:
            check(node not in seen, key + " — цикл after")
            seen.add(node)
            lo, hi = ops[events[node]["opportunity"]]["age"]
            latest = min(latest, hi)
            check(lo <= latest, key + " — невозможная последовательность возрастов")
            node = events[node]["after"]
    return match(events, p["education"])


def registry():
    records = {"age": "Возраст в полных годах, 0..120", "location_id": "ID текущей локации"}
    for name in ("01-state", "03-careers", "04-property", "05-relationships"):
        for line in read(GAME / (name + ".md")).splitlines():
            match_id = re.match(r"^\| `([a-z_.]+)` \| (.*)\|$", line)
            if match_id:
                records.setdefault(match_id[1], match_id[2].strip())
    return records


def scope(p, op, records):
    names = ["age", "life_stage", "life_status", *op["entities"]]
    if {"relationship_contact", "relationship_closeness"} & set(names):
        names.extend(["relationship_kind", "relationship_role"])
    if {"asset_condition", "asset_use"} & set(names):
        names.extend(["asset_kind", "asset_right_kind", "asset_right_status"])
    result = {}
    for name in names:
        if name in p["extensions"]:
            result[name] = dict(p["extensions"][name], write="set_state только по pairs")
            continue
        spec = ENTITY_TYPES[name]
        result[name] = {"read": records[name], "write": " | ".join(spec["operations"]) or None,
                        "type": {k:v for k,v in spec.items() if k not in ("initial", "operations")}}
    return result


def mode_rules(mode):
    common = json.loads(read(MODES / "common.schema.json"))
    common["properties"]["input_mode"] = {"const": mode}
    selected = json.loads(read(MODES / (mode + ".schema.json")))
    # Bundle references locally, retaining the shared definitions at the root.
    schema = json.loads(json.dumps(selected).replace('"common.schema.json#/', '"#/'))
    schema["$defs"] = common.pop("$defs")
    check(schema["allOf"][0] == {"$ref": "common.schema.json"}, mode)
    schema["allOf"][0] = common
    shared = read(MODES / "00-common.md")
    xml = shared.split("```xml")[1].split("```")[0]
    fallback = shared.split("## Неразмеченные комбинации")[1].split("##")[0]
    spec = read(MODES / (mode + ".md"))
    spec = re.sub(r"\[([^]]+)\]\([^)]+\)", r"\1", spec)
    return xml + fallback + spec + "\nСхема learning (JSON Schema 2020-12)\n" + dump(schema)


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


def output(event, entities, learning):
    ops = {}
    for op in ("set_state", "create_record", "adjust_stat"):
        targets = [k for k,v in entities.items() if op in (v["write"] or "")]
        if targets:
            ops[op] = targets
    links = event["next"]
    layout = {
        "event_id": event["event_id"], "content_version": "planner_v1",
        "topic_tags": [event["domain"]], "origin": event["origin"],
        "interaction": event["interaction"], "timing": {"age": event["age"]},
        "repeat": {"kind": event["repeat"], "subject": event["subject"]},
        "bindings": [{"id":"ID", "entity":"ключ", "selector_ru":"как найти конкретную запись"}],
        "requires": [{"binding":"ID","op":"eq | gte | lte | has_record","value":"значение поля"}],
        "presentation": {"context_ru":"факты до решения"},
        "outcomes": [{"id":"ID","weight":1,"requires":[],"result_ru":"результат","effects":[]}]
    }
    if event["repeat"] == "repeatable":
        layout["repeat"]["cooldown_days"] = "целое > 0"
    if event["origin"] == "ambient":
        layout["selection"] = {"base_weight":1,"weight_modifiers":[{"requires":[],"factor":1}]}
    if event["interaction"] == "choice":
        layout["choices"] = [{"choice_id":"ID","intent_ru":"намерение","requires":[],"outcome_ids":["ID"]}]
    else:
        layout["outcome_ids"] = ["ID"]
    if learning:
        layout["learning"] = "объект по схеме input_mode_rules"
        layout["presentation"]["prompt_en"] = "реплика"
        layout["outcomes"][0]["listener_en"] = "реакция"
    schema = json.loads(read(GEN / "planner_v1.schema.json"))
    # Keep only the selected input contract in this isolated prompt.
    if learning:
        schema["properties"]["learning"] = {"type":"object"}
        schema["required"].append("learning")
    else:
        del schema["properties"]["learning"]
    return ("""Шаблон planner_v1. Соблюдай схему игровой части. Для learning действует отдельная схема задания.
Используй локальные ID на английском в snake_case, включая исходы. Все binding, даже для статов,
ссылаются только на bindings[].id. Значения из values передавай строкой. Для fields передавай
объект с указанными свойствами. create_record для перечисления принимает объект с полем state.
Учитывай, на какой ветке уместно продолжение. Проверь, что эффекты ветки совместимы с условиями продолжения.
В шаблоне со слотами указывай каждый маркер ровно один раз в порядке slots.
Массивы расширяй по необходимости. requires — все проверки одновременно, [] означает всегда.
has_record проверяет наличие (value boolean), eq равенство, gte/lte числовые границы.
Для составного поля value — объект с проверяемыми свойствами. Все ссылки локальны.
Веса положительны, factor умножает вес при выполнении условий.
effects — массив объектов {op,binding,value}. Для adjust_stat value — целая дельта,
для set_state новое значение, для create_record объект записи. write=null только чтение.
Для каждого next предусмотрен хотя бы один эффект {op,event_id} с указанной операцией.
Для scheduled или chain_step, если отмена требует смены локального статуса, укажи on_cancel с binding, from и to.
from должен проверяться в requires события через eq, пара from → to разрешена в pairs.
Не назначай других продолжений. У каждого выбора или прямого перехода есть достижимый исход.
Разрешённые операции по полям и шаблон объекта:
""" + dump({"operations": ops, "transitions": links, "template": layout}) + "\n" +
            json.dumps(schema, ensure_ascii=False, separators=(",",":")))


def prompts(p, assigned, design=None):
    records = registry()
    task = read(GEN / "event-packet.md").split("```xml")[1].split("```")[0].strip()
    bank = json.loads(read(GAME / "09-learning-example-bank.json"))["examples"]
    rules = context.fragment("game-design/06-events-contract.md","effects")
    rules += "\n" + context.runtime()
    events = p["events"]

    def link(key):
        e = events[key]
        return dict(event_id="event."+p["package"]+"."+key, purpose=e["purpose"], origin=e["origin"],
                    age=p["opportunities"][e["opportunity"]]["age"])

    for key, e in events.items():
        op = p["opportunities"][e["opportunity"]]
        cell = p["coverage"][op["cell"]]
        event = dict(link(key), domain=cell["domain"], life_stage=cell["stage"], goal=op["goal"],
                     **{k:e[k] for k in ("repeat", "subject", "interaction", "significance")})
        event["after"] = link(e["after"]) if e["after"] else None
        event["next"] = [dict(link(k), op="schedule_event" if v["origin"] == "scheduled" else "advance_chain")
                         for k,v in events.items() if v["after"] == key]
        entities = scope(p, op, records)
        if design:
            edges = [key] if e["after"] else []
            edges.extend(k for k,v in events.items() if v["after"] == key)
            if edges:
                event["contracts"] = {k:design["links"][k] for k in edges}
        world = dict(id="world.standard_russia", era="современность", genre="реалистичный симулятор жизни",
                     facts={k:p["facts"][k] for k in op["facts"]})
        world["rules"] = context.domain_documents(entities=entities)
        if "location_id" in entities:
            world["geography"] = context.fragment("game-design/02-world-russia.md","world")
        blocks = dict(world=world, event=event, available_entities=entities)
        if key in assigned:
            target = assigned[key]
            goal = p["education"][target]
            mode = e["fits"][target]
            edu = dict(level=p["level"], target=target, input_mode=mode,
                       **{k:goal[k] for k in ("topic","contrast","exercise_type")})
            edu["context_language"], edu["hint_language"] = (
                ("ru","ru") if p["level"] == "a1_a2" else ("ru, вопрос и ответ en","en"))
            method = context.fragment("game-design/08-learning-examples.md",edu["exercise_type"])
            guidance = ("Соблюдай input_mode_rules. Реплику собеседника вынеси в prompt_en. "
                        "Скопируй level, topic, target, exercise_type, input_mode из education. "
                        "contrast поясняет цель. Не добавляй его в learning. "
                        "Не меняй вероятности из-за ошибок формы. При clarify эффекты ждут ответа. "
                        "Для a1_a2 только text_ru, для b1_b2 только text_en в hints. Подсказки объясняют правило и оставляют часть работы ученику.")
            column = 2 if p["level"] == "a1_a2" else 3
            rows = context.fragment("game-design/07-language-variants.md","levels").splitlines()
            guidance += "\n" + "\n".join(row.split("|")[1].strip()+" — "+row.split("|")[column].strip()
                                for row in rows if row.startswith("| ") and "Поверхность" not in row)
            blocks.update(education=edu, rules=rules+"\n"+method+"\n"+guidance, input_mode_rules=mode_rules(mode))
            samples = examples(bank, edu, cell["domain"])
            if samples:
                blocks["examples"] = "Только иллюстрации. Не копируй факты. anti_pattern — ошибка.\n"+dump(samples)
        else:
            instruction = ("Покажи произошедшее изменение без выбора." if e["interaction"] == "automatic"
                           else "Дай понятные действия. Покажи важные условия до выбора и результат после.")
            blocks["rules"] = rules+"\nБез learning. Все игровые тексты на русском. "+instruction
        blocks["output_format"] = output(event, entities, key in assigned)
        parts = [task]
        for tag, value in blocks.items():
            body = value if isinstance(value, str) else dump(value)
            parts.append(f"<{tag}>\n{body}\n</{tag}>")
        yield key, "\n\n".join(parts)+"\n"


def build(p, destination=None, design=None):
    assigned = validate(p)
    if design is not None:
        context.validate_design(p, design)
    files = dict(prompts(p, assigned, design))
    destination = (destination or HERE / "runs" / p["package"]).resolve()
    check(not destination.exists(), f"Папка уже существует: {destination}. Выбери другой --out")
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=destination.parent) as tmp:
        run = Path(tmp) / "run"
        folder = run / "prompts"
        folder.mkdir(parents=True)
        for key, body in files.items():
            (folder / (key+".txt")).write_text(body, encoding="utf-8")
        (run / "plan.json").write_text(dump(p)+"\n", encoding="utf-8")
        report = {"coverage": p["coverage"], "assigned": assigned, "counts": Counter(assigned.values()),
                  "files": {k:len(v.encode()) for k,v in files.items()}}
        (run / "report.json").write_text(dump(report)+"\n", encoding="utf-8")
        run.rename(destination)
    return destination / "prompts"


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("plan", help="plan.json или demo")
    cli.add_argument("--out", type=Path)
    args = cli.parse_args()
    try:
        plan = demo() if args.plan == "demo" else parse(read(Path(args.plan)))
        result = build(plan, args.out)
        print(f"{plan['size']} → {result}")
    except (ValueError, KeyError, TypeError, IndexError, OSError) as exc:
        cli.error(str(exc))
