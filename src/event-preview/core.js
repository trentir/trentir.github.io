"use strict";
const EventPreviewCore = (() => {
  const S =
    typeof module === "undefined"
      ? PreviewSchemas
      : require("./schemas.generated.js");
  const parse = (s) =>
    JSON.parse(s.trim().replace(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i, "$1"));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const object = (x) => !!x && typeof x === "object" && !Array.isArray(x);
  function registry(extra) {
    if (!object(extra)) throw Error("Ожидается план или словарь расширений");
    const defs = new Map(Object.entries(S.registry));
    for (const [key, d] of Object.entries(extra.extensions ?? extra)) {
      if (
        defs.has(key) ||
        !Array.isArray(d?.values) ||
        !d.values.every((x) => typeof x === "string" && x.trim()) ||
        !d.values.includes(d.initial) ||
        !Array.isArray(d.pairs) ||
        !d.pairs.every(
          (p) =>
            Array.isArray(p) &&
            p.length === 2 &&
            p.every((x) => d.values.includes(x)),
        )
      )
        throw Error("Некорректное расширение " + key);
      defs.set(key, { ...d, operations: ["set_state"] });
    }
    return defs;
  }
  function valid(d, v) {
    if (d.values) return d.values.includes(v);
    if (d.fields)
      return (
        object(v) &&
        Object.keys(v).length > 0 &&
        Object.entries(v).every(
          ([k, x]) => Object.hasOwn(d.fields, k) && d.fields[k].includes(x),
        )
      );
    return d.max != null
      ? Number.isFinite(v) && v >= d.min && v <= d.max
      : typeof v === "string" && !!v.trim();
  }
  const elements = (l) =>
    l.input.chunks ??
    l.input.options ??
    l.input.slots.flatMap((s) => s.options);
  function phrase(l, ids) {
    const texts = ids.map(
      (id) => elements(l).find((x) => x.id === id)?.text_en ?? "___",
    );
    let i = 0;
    const line =
      l.input.template_en?.replace(/\{[^{}]+\}/g, () => texts[i++] ?? "___") ??
      texts.join(" ");
    return line
      .trim()
      .replace(/\s+([.,!?])/g, "$1")
      .replace(/^./, (x) => x.toUpperCase());
  }
  function readEvent(source, extraSource = "{}") {
    const data = parse(source),
      defs = registry(parse(extraSource || "{}")),
      errors = [],
      warnings = [],
      bindings = new Map();
    const check = { errors, warnings };
    const loaded = { data, defs, check, bindings };
    function schema(fn, value, prefix) {
      if (fn(value)) return true;
      for (const e of fn.errors)
        errors.push(
          prefix +
            e.instancePath +
            " " +
            e.message +
            " " +
            (e.params.additionalProperty ?? e.params.pattern ?? ""),
        );
      return false;
    }
    if (!schema(S.event, data, "/event")) {
      // A malformed local ID still permits reference and value diagnostics.
      if (
        !S.event.errors.every(
          (e) =>
            e.keyword === "pattern" && e.params.pattern === "^[a-z][a-z0-9_]*$",
        )
      )
        return loaded;
    }
    const l = data.learning;
    if (l && !schema(S[l.input_mode], l, "/learning")) return loaded;
    const [lo, hi] = data.timing.age;
    if (lo > hi) errors.push("timing.age — обратный диапазон");
    loaded.age = Math.floor((lo + hi) / 2);
    function unique(arr, key, path) {
      const ids = new Set();
      for (const x of arr) {
        if (ids.has(x[key])) errors.push(path + " — повтор ID " + x[key]);
        ids.add(x[key]);
      }
      return ids;
    }
    unique(data.bindings, "id", "bindings");
    for (const b of data.bindings) {
      const d = defs.get(b.entity);
      if (!d)
        errors.push(
          "bindings." +
            b.id +
            " — неизвестная сущность " +
            b.entity +
            " · загрузите plan.json",
        );
      else bindings.set(b.id, { ...d, entity: b.entity });
    }
    loaded.initial = Object.fromEntries(
      [...bindings].map(([id, d]) => [
        id,
        d.entity === "age" ? loaded.age : d.initial,
      ]),
    );
    function resolve(c, path) {
      const d = bindings.get(c.binding);
      if (!d) errors.push(path + " — нет binding " + c.binding);
      return d;
    }
    function conditions(arr, path) {
      for (const [i, c] of arr.entries()) {
        const p = path + ".requires[" + i + "]",
          d = resolve(c, p);
        if (!d) continue;
        if (
          c.op === "has_record"
            ? typeof c.value !== "boolean"
            : !valid(d, c.value) || (c.op !== "eq" && d.max == null)
        )
          errors.push(p + " — недопустимое условие для " + d.entity);
      }
    }
    conditions(data.requires, "event");
    if (data.on_cancel) {
      const c = data.on_cancel, d = resolve(c, "on_cancel");
      if (!["scheduled","chain_step"].includes(data.origin) ||
          !d?.pairs?.some(([a,b]) => a===c.from && b===c.to) ||
          !data.requires.some(r => r.binding===c.binding && r.op==="eq" && r.value===c.from))
        errors.push("on_cancel — нужен допустимый переход из ожидаемого локального состояния продолжения");
    }
    const outcomes = unique(data.outcomes, "id", "outcomes");
    for (const o of data.outcomes) {
      const path = "outcomes." + o.id;
      conditions(o.requires, path);
      for (const [i, e] of o.effects.entries()) {
        if (e.event_id) continue;
        const p = path + ".effects[" + i + "]",
          d = resolve(e, p);
        if (!d) continue;
        if (
          d.pairs &&
          e.op === "set_state" &&
          !d.pairs.some(
            ([from, to]) =>
              to === e.value &&
              [...data.requires, ...o.requires].every(
                (c) =>
                  c.binding !== e.binding || c.op !== "eq" || c.value === from,
              ),
          )
        )
          errors.push(p + " — запрещён переход в " + e.value);
        if (!d.operations.includes(e.op))
          errors.push(p + " — запрещена операция " + e.op);
        else if (
          e.op === "adjust_stat"
            ? !Number.isInteger(e.value)
            : e.op === "create_record" && !d.fields
              ? !object(e.value) || !d.values.includes(e.value.state)
              : !valid(d, e.value)
        )
          errors.push(p + " — недопустимое значение для " + d.entity);
      }
    }
    data.selection?.weight_modifiers.forEach((m, i) =>
      conditions(m.requires, "selection.weight_modifiers[" + i + "]"),
    );
    const choices = unique(data.choices ?? [], "choice_id", "choices");
    for (const c of data.choices ?? [data]) {
      if (c !== data) conditions(c.requires, "choices." + c.choice_id);
      for (const id of c.outcome_ids)
        if (!outcomes.has(id)) errors.push("outcome_ids — нет исхода " + id);
    }
    if (l) {
      const ids = unique(elements(l), "id", "learning.input");
      unique(l.answers, "id", "learning.answers");
      const slots = l.input.slots;
      if (slots) {
        unique(slots, "id", "slots");
        const markers = Array.from(
          l.input.template_en.matchAll(/\{([^{}]+)\}/g),
          (m) => m[1],
        );
        if (
          !same(
            markers,
            slots.map((s) => s.id),
          ) ||
          /[{}]/.test(l.input.template_en.replace(/\{[^{}]+\}/g, ""))
        )
          errors.push(
            "learning.input.template_en — ожидаются маркеры " +
              slots.map((s) => "{" + s.id + "}").join(" "),
          );
      }
      const seen = new Set();
      for (const a of l.answers) {
        const seq = a.selection,
          key = JSON.stringify(seq);
        if (
          seen.has(key) ||
          seq.some((id) => !ids.has(id)) ||
          new Set(seq).size !== seq.length ||
          seq.length > l.input.max_chunks ||
          (slots &&
            (seq.length !== slots.length ||
              slots.some((s, i) => !s.options.some((x) => x.id === seq[i]))))
        )
          errors.push(
            "learning.answers." +
              a.id +
              " — недопустимая или повторная selection",
          );
        seen.add(key);
        if (a.choice_id !== null && !choices.has(a.choice_id))
          errors.push(a.id + " — неизвестный choice_id");
      }
      for (const id of choices)
        if (
          !l.answers.some(
            (a) => a.choice_id === id && a.resolution === "correct",
          )
        )
          errors.push("Нет корректной реплики для " + id);
      if (l.exercise_type === "meaning_choice" && choices.size < 2)
        errors.push("meaning_choice требует двух намерений");
      if (l.input.options)
        for (const id of ids)
          if (!seen.has(JSON.stringify([id])))
            (l.input_mode === "ready_replies" ? errors : warnings).push(
              "Нет разметки " + id,
            );
      if (slots && seen.size < slots.reduce((n, s) => n * s.options.length, 1))
        warnings.push("Часть комбинаций слотов без разметки");
    }
    return loaded;
  }
  function matches(c, state) {
    const v = state[c.binding],
      x = c.value;
    if (c.op === "has_record") return (v != null) === x;
    if (v == null) return false;
    if (c.op === "eq")
      return object(x)
        ? Object.entries(x).every(([k, y]) => v[k] === y)
        : v === x;
    return c.op === "gte" ? v >= x : v <= x;
  }
  const meets = (cs, s) => cs.every((c) => matches(c, s));
  function available(e, s, age) {
    return (
      age >= e.timing.age[0] && age <= e.timing.age[1] && meets(e.requires, s)
    );
  }
  function weight(e, s) {
    return e.selection?.weight_modifiers.reduce(
      (w, m) => (meets(m.requires, s) ? w * m.factor : w),
      e.selection.base_weight,
    );
  }
  function options(e, s, id) {
    const c = e.choices ? e.choices.find((x) => x.choice_id === id) : e;
    if (!c || !meets(c.requires, s)) return [];
    return e.outcomes.filter(
      (o) => c.outcome_ids.includes(o.id) && meets(o.requires, s),
    );
  }
  function apply(model, s, o) {
    const state = { ...s },
      links = [];
    for (const e of o.effects) {
      if (e.event_id) {
        links.push(e);
        continue;
      }
      const d = model.bindings.get(e.binding),
        old = state[e.binding];
      if (e.op === "create_record") {
        if (old != null) throw Error(e.binding + " — запись уже существует");
        state[e.binding] = d.fields ? e.value : e.value.state;
      } else {
        if (old == null) throw Error(e.binding + " — запись отсутствует");
        if (d.pairs && !d.pairs.some(([a, b]) => a === old && b === e.value))
          throw Error(
            e.binding + " — запрещён переход " + old + " → " + e.value,
          );
        state[e.binding] =
          e.op === "adjust_stat"
            ? Math.max(0, Math.min(100, old + e.value))
            : d.fields
              ? { ...old, ...e.value }
              : e.value;
      }
    }
    return { state, links };
  }
  function play(model, s, age, answer, draw = Math.random) {
    const e = model.data,
      l = e.learning;
    if (!available(e, s, age)) throw Error("Событие недоступно");
    const a = l?.answers.find((x) => same(x.selection, answer));
    if (l && !a) return { feedback: "Попробуй изменить реплику.", state: s };
    if (a?.resolution === "clarify")
      return { feedback: a.clarification_en, state: s };
    const list = options(e, s, a?.choice_id ?? answer);
    if (!list.length) throw Error("Нет доступного исхода");
    const total = list.reduce((n, o) => n + o.weight, 0),
      roll = draw();
    if (!(roll >= 0 && roll < 1)) throw Error("Проверь значение броска");
    let x = roll * total;
    const outcome = list.find((o) => (x -= o.weight) < 0) ?? list.at(-1);
    return {
      ...apply(model, s, outcome),
      outcome,
      answer: a,
      roll,
      probability: outcome.weight / total,
    };
  }
  return {
    readEvent,
    parse,
    valid,
    phrase,
    matches,
    available,
    weight,
    options,
    apply,
    play,
    meets,
  };
})();
if (typeof module !== "undefined") module.exports = EventPreviewCore;
