"""Structural signals for reviewers. These are warnings, not semantic verdicts."""
import json
import context


def signals(plan, events):
    warnings = []
    writes, reads = set(), set()
    for key, e in events.items():
        bindings = {b["id"]: b["entity"] for b in e["bindings"]}
        groups = [e, *e.get("choices", []), *e["outcomes"],
                  *e.get("selection", {}).get("weight_modifiers", [])]
        for group in groups:
            reads.update((key, bindings[r["binding"]], str(r.get("value"))) for r in group.get("requires", []))
        for o in e["outcomes"]:
            for effect in o["effects"]:
                if effect["op"] == "set_state":
                    writes.add((key,bindings[effect["binding"]],str(effect["value"])))
        if len(e.get("choices", [])) > 1:
            effects = {json.dumps(o["effects"],sort_keys=True) for o in e["outcomes"]}
            if len(effects) == 1:
                warnings.append(f"{key}: одинаковые эффекты всех исходов")
        days = e["repeat"].get("cooldown_days")
        if days and days < 28:
            warnings.append(f"{key}: пауза {days} дн. округляется до месячного шага")
        if e["timing"]["age"][1] < 5 or e["timing"]["age"][0] > 85:
            warnings.append(f"{key}: вне обычного горизонта партии")
    for key, entity, value in sorted(writes):
        if entity in plan["extensions"] and not any((other,entity,value) in reads for other in events if other!=key):
            warnings.append(f"{key}: другие сцены не проверяют {entity}={value}")
    return warnings


def prompt(task, plan, design, events, warnings):
    body = dict(order=task,plan=plan,design=design,events=events,warnings=warnings)
    return (context.fragment("generation/quality-criteria.md","review")+"\n"+context.runtime()+
            "\n"+json.dumps(body,ensure_ascii=False,sort_keys=True))


def parse_review(data, keys):
    if not isinstance(data,dict) or not isinstance(data.get("issues"),list):
        raise ValueError("Нужен массив issues")
    for item in data["issues"]:
        if not (isinstance(item,dict) and item.get("event") in keys
                and item.get("scope") in ("event","chain","package")
                and item.get("severity") in ("minor","major")
                and all(isinstance(item.get(k),str) and item[k].strip() for k in ("problem","requirement"))):
            raise ValueError("Некорректное замечание ревьюера")
    return data["issues"]
