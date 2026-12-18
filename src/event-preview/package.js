"use strict";
const PreviewPackage = (() => {
  const core =
    typeof module === "undefined" ? EventPreviewCore : require("./core.js");
  // Transfer only unambiguous records. A selector in prose cannot identify a person.
  function transfer(from, to, state) {
    const next = { ...to.initial };
    for (const [id, d] of to.bindings) {
      const keys = [...from.bindings].filter(([, b]) => b.entity === d.entity);
      if (
        keys.length === 1 &&
        [...to.bindings.values()].filter((b) => b.entity === d.entity)
          .length === 1
      )
        next[id] = state[keys[0][0]];
    }
    return next;
  }
  function inspect(models, plan, assigned) {
    const index = new Map(),
      errors = [],
      warnings = [];
    const expected = new Map(
      Object.entries(plan?.events ?? {}).map(([k, v]) => [
        "event." + plan.package + "." + k,
        v,
      ]),
    );
    for (const m of models) {
      const id = m.data.event_id;
      if (index.has(id)) errors.push("Повтор event_id " + id);
      index.set(id, m);
    }
    for (const id of expected.keys())
      if (!index.has(id))
        errors.push("Не загружено или не прошло проверку " + id);
    for (const [id, m] of index) {
      const e = m.data,
        task = expected.get(id),
        key = id.split(".").at(-1);
      if (plan && !task) errors.push("Событие вне плана " + id);
      if (task) {
        const op = plan.opportunities[task.opportunity];
        if (
          e.origin !== task.origin ||
          e.interaction !== task.interaction ||
          e.repeat.kind !== task.repeat ||
          e.repeat.subject !== task.subject ||
          String(e.timing.age) !== String(op.age)
        )
          errors.push(id + " — параметры расходятся с планом");
        const allowed = new Set([
          "age",
          "life_stage",
          "life_status",
          ...op.entities,
        ]);
        if (
          op.entities.some((x) =>
            ["relationship_contact", "relationship_closeness"].includes(x),
          )
        )
          allowed.add("relationship_kind").add("relationship_role");
        if (
          op.entities.some((x) => ["asset_use", "asset_condition"].includes(x))
        )
          allowed
            .add("asset_kind")
            .add("asset_right_kind")
            .add("asset_right_status");
        for (const b of e.bindings)
          if (!allowed.has(b.entity))
            errors.push(id + " — вне задания " + b.entity);
        const l = e.learning,
          g = plan.education[l?.target];
        if (
          (assigned && assigned[key] !== l?.target) ||
          (l &&
            (!g ||
              task.fits[l.target] !== l.input_mode ||
              l.level !== plan.level ||
              l.topic !== g.topic ||
              l.exercise_type !== g.exercise_type))
        )
          errors.push(id + " — неверный учебный заказ");
      }
      const targets = new Set();
      const used = new Set((e.choices ?? [e]).flatMap((c) => c.outcome_ids));
      for (const o of e.outcomes) {
        if (!used.has(o.id)) {
          errors.push(id + " — недоступный исход " + o.id);
          continue;
        }
        const possible = (e.choices ?? [e]).filter((c) =>
          c.outcome_ids.includes(o.id),
        );
        let reachable = false;
        for (const c of possible) {
          const state = { ...m.initial },
            constraints = [
              ...new Set([...e.requires, ...c.requires, ...o.requires]),
            ];
          for (const r of constraints) {
            if (r.op === "eq")
              state[r.binding] =
                typeof r.value === "object"
                  ? { ...state[r.binding], ...r.value }
                  : r.value;
            if (r.op === "has_record" && !r.value) state[r.binding] = null;
            if (r.op === "gte")
              state[r.binding] = Math.max(state[r.binding], r.value);
            if (r.op === "lte")
              state[r.binding] = Math.min(state[r.binding], r.value);
          }
          if (!core.meets(constraints, state)) continue;
          reachable = true;
          let result;
          try {
            result = core.apply(m, state, o);
          } catch (err) {
            warnings.push(
              id + "/" + o.id + " — на тестовых данных " + err.message,
            );
            continue;
          }
          for (const link of result.links) {
            targets.add(link.event_id);
            const to = index.get(link.event_id);
            if (!to) {
              errors.push(id + " — отсутствует продолжение " + link.event_id);
              continue;
            }
            if (
              to.data.origin !==
                (link.op === "schedule_event" ? "scheduled" : "chain_step") ||
              (plan && expected.get(link.event_id)?.after !== key)
            )
              errors.push(id + " — неверный переход " + link.event_id);
            if (e.timing.age[0] < to.data.timing.age[0] ||
                e.timing.age[1] + 1 > to.data.timing.age[1])
              errors.push(id + " — окно " + link.event_id + " не покрывает все старты через месяц, включая декабрь");
            const next = transfer(m, to, result.state);
            for (const r of to.data.requires)
              if (!core.matches(r, next)) {
                const entity = to.bindings.get(r.binding).entity;
                const changed = o.effects.some(
                  (x) => m.bindings.get(x.binding)?.entity === entity,
                );
                (changed ? errors : warnings).push(
                  id +
                    "/" +
                    o.id +
                    " → " +
                    link.event_id +
                    " — после перехода не выполнено условие " +
                    r.binding,
                );
              }
          }
        }
        if (!reachable)
          errors.push(id + "/" + o.id + " — противоречивые условия");
      }
      for (const [child, t] of expected)
        if (t.after === key && !targets.has(child))
          errors.push(id + " — нет перехода к " + child);
    }
    if (plan) {
      for (const [target, goal] of Object.entries(plan.education)) {
        const count = models.filter(
          (m) => m.data.learning?.target === target,
        ).length;
        if (count !== goal.count)
          errors.push(
            "Учебная цель " +
              target +
              " — получено " +
              count +
              " из " +
              goal.count,
          );
      }
    }
    return { errors: [...new Set(errors)], warnings: [...new Set(warnings)] };
  }
  return { inspect, transfer };
})();
if (typeof module !== "undefined") module.exports = PreviewPackage;
