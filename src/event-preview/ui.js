"use strict";
(() => {
  const $ = (id) => document.getElementById(id),
    core = EventPreviewCore,
    pretty = (x) => JSON.stringify(x, null, 2);
  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  function button(parent, text, click, cls, disabled = false) {
    const b = el("button", text, cls);
    b.onclick = click;
    b.disabled = disabled;
    parent.append(b);
    return b;
  }
  let model,
    age,
    state,
    selection,
    result,
    feedback,
    shown,
    batch = [];
  const panel = $("preview");
  function reset() {
    selection = [];
    result = null;
    feedback = "";
    shown = new Set();
    render();
  }
  function load(source, initial, startAge) {
    $("source").value = source;
    $("validation").replaceChildren();
    $("fields").replaceChildren();
    model = null;
    try {
      const m = core.readEvent(source, $("extra").value);
      if (m.check.errors.length) throw Error(m.check.errors.join("\n"));
      model = m;
      age = startAge ?? m.age;
      state = initial ?? { ...m.initial };
      $("validation").append(el("p", "Загружено · " + m.data.event_id, "ok"));
      m.check.warnings.forEach((w) =>
        $("validation").append(el("p", w, "warn")),
      );
      fields();
    } catch (err) {
      $("validation").append(el("div", err.message, "error"));
    }
    reset();
  }
  function fields() {
    const parent = $("fields");
    function field(title, value, change, values) {
      const label = el("label", title),
        input = el(values ? "select" : "input");
      if (values) for (const v of values) input.append(new Option(v, v));
      else if (typeof value === "number") input.type = "number";
      input.value = value;
      input.onchange = () => {
        try {
          change(input.value);
          input.setCustomValidity("");
          reset();
        } catch (err) {
          input.setCustomValidity(err.message);
          input.reportValidity();
        }
      };
      label.append(input);
      parent.append(label);
    }
    field("Возраст", age, (x) => {
      if (!x || !Number.isInteger(+x) || +x < 0 || +x > 120)
        throw Error("Возраст от 0 до 120");
      age = +x;
      for (const [k, d] of model.bindings)
        if (d.entity === "age") state[k] = age;
    });
    for (const [id, d] of model.bindings) {
      if (d.entity === "age") continue;
      const value = state[id];
      field(
        id + " · " + d.entity,
        typeof value === "object" ? JSON.stringify(value) : value,
        (x) => {
          const v =
            x === "null"
              ? null
              : d.fields
                ? JSON.parse(x)
                : d.max != null
                  ? Number(x)
                  : x;
          if (v !== null && (!x || !core.valid(d, v)))
            throw Error("Недопустимое значение");
          state[id] = v;
        },
        d.values ? [...d.values, "null"] : undefined,
      );
    }
  }
  function submit(value) {
    try {
      const r = core.play(model, state, age, value, () => {
        if ($("roll-mode").value === "random") return Math.random();
        const input = $("roll");
        if (!input.value || !input.checkValidity())
          throw Error("Бросок от 0 до 99,99");
        return Number(input.value) / 100;
      });
      if (r.feedback) feedback = r.feedback;
      else result = r;
    } catch (err) {
      feedback = err.message;
    }
    render();
  }
  function editor(l) {
    const { input, input_mode: mode } = l,
      box = el("div", null, "actions");
    panel.append(box);
    if (mode === "ready_replies") {
      for (const o of input.options)
        button(box, o.text_en, () => submit([o.id]));
    } else {
      let complete = false;
      if (mode === "chunk_builder") {
        const assembled = el("div", null, "assembly blocks");
        box.before(assembled);
        for (const [i, id] of selection.entries())
          button(
            assembled,
            input.chunks.find((x) => x.id === id).text_en,
            () => {
              selection.splice(i, 1);
              feedback = "";
              render();
            },
          );
        for (const o of input.chunks)
          button(
            box,
            o.text_en,
            () => {
              selection.push(o.id);
              feedback = "";
              render();
            },
            "",
            selection.includes(o.id) || selection.length >= input.max_chunks,
          );
        complete = !!selection.length;
      } else {
        const slots = input.slots ?? [{ id: "gap", options: input.options }];
        let i = 0;
        for (const part of input.template_en.split(/(\{[^{}]+\})/)) {
          if (!part.startsWith("{")) {
            box.append(part);
            continue;
          }
          const idx = i++,
            slot = slots[idx],
            select = el("select");
          select.setAttribute("aria-label", slot.id);
          select.append(new Option("___", ""));
          for (const o of slot.options)
            select.append(new Option(o.text_en, o.id));
          select.value = selection[idx] ?? "";
          select.onchange = () => {
            selection[idx] = select.value;
            feedback = "";
            render();
          };
          box.append(select);
        }
        complete = slots.every((_, i) => selection[i]);
      }
      button(panel, "Отправить", () => submit(selection), "primary", !complete);
      button(panel, "Очистить", () => {
        selection = [];
        feedback = "";
        render();
      });
    }
    const hints = el("div", null, "actions");
    panel.append(hints);
    l.hints.forEach((h, i) => {
      button(hints, h.type === "grammar" ? "Грамматика" : "Смысл", () => {
        shown.has(i) ? shown.delete(i) : shown.add(i);
        render();
      });
      if (shown.has(i))
        panel.append(
          el("div", l.level === "b1_b2" ? h.text_en : h.text_ru, "tip"),
        );
    });
  }
  function render() {
    for (const id of [
      "preview",
      "availability",
      "inspection",
      "outcome-info",
      "state-changes",
      "meta",
    ])
      $(id).replaceChildren();
    $("reset").disabled = $("settings").disabled = !model;
    if (!model) return;
    const e = model.data,
      l = e.learning,
      available = core.available(e, state, age);
    $("meta").textContent = [e.origin, l?.input_mode ?? e.interaction, l?.level]
      .filter(Boolean)
      .join(" · ");
    $("availability").append(
      el(
        "p",
        available ? "Доступно" : "Условия не выполнены",
        available ? "ok" : "warn",
      ),
    );
    panel.append(el("small", age + " лет"), el("p", e.presentation.context_ru));
    if (e.presentation.prompt_en)
      panel.append(el("div", e.presentation.prompt_en, "reply"));
    if (result) {
      const o = result.outcome,
        a = result.answer;
      if (a) panel.append(el("p", core.phrase(l, a.selection), "reply"));
      if (o.listener_en) panel.append(el("p", o.listener_en));
      panel.append(el("p", o.result_ru));
      if (a?.resolution === "form_error")
        panel.append(
          el(
            "div",
            [a.correction_en, a.explanation_ru, a.explanation_en]
              .filter(Boolean)
              .join(" "),
            "tip",
          ),
        );
      $("outcome-info").textContent =
        o.id +
        " · " +
        (100 * result.probability).toFixed(1) +
        "% · бросок " +
        (100 * result.roll).toFixed(2);
      $("state-changes").append(
        el("pre", pretty({ до: state, после: result.state })),
      );
      for (const link of result.links) {
        const target = batch.find((m) => m.data.event_id === link.event_id);
        button(
          panel,
          "Перейти к " + link.event_id,
          () =>
            load(
              pretty(target.data),
              PreviewPackage.transfer(model, target, result.state),
              Math.max(age, target.data.timing.age[0]),
            ),
          "primary",
          !target,
        );
      }
      button(panel, "Повторить", reset, "gold");
    } else if (!available)
      panel.append(el("p", "Измени начальное состояние для запуска.", "muted"));
    else if (l) editor(l);
    else if (e.choices)
      for (const c of e.choices)
        button(
          panel,
          c.intent_ru,
          () => submit(c.choice_id),
          "",
          !core.options(e, state, c.choice_id).length,
        );
    else button(panel, "Проиграть событие", () => submit(null), "primary");
    if (feedback) panel.append(el("p", feedback, "tip"));
    const info = $("inspection");
    if (l) {
      info.append(el("p", l.objective_ru));
      for (const a of l.answers)
        button(
          info,
          core.phrase(l, a.selection) +
            " · " +
            a.resolution +
            " → " +
            (a.choice_id ?? "уточнение"),
          () => {
            selection = [...a.selection];
            feedback = "";
            if (l.input_mode === "ready_replies") submit(selection);
            else render();
          },
          "",
          !!result || !available,
        );
    }
    info.append(
      el(
        "pre",
        pretty({
          вес: core.weight(e, state),
          условия: e.requires.map((c) => ({
            ...c,
            выполнено: core.matches(c, state),
          })),
          варианты: (e.choices ?? [e]).map((c) => ({
            id: c.choice_id,
            исходы: core
              .options(e, state, c.choice_id)
              .map((o) => [o.id, o.weight]),
          })),
        }),
      ),
    );
  }
  function openBatch(files, plan = {}, index = 0) {
    $("extra").value = pretty(plan);
    $("package").replaceChildren();
    batch = [];
    const messages = [];
    for (const f of files) {
      let label = f.name;
      try {
        const m = core.readEvent(f.source, $("extra").value);
        if (m.check.errors.length) throw Error(m.check.errors.join("\n"));
        batch.push(m);
      } catch (err) {
        label = "✕ " + label;
        messages.push(f.name + " · " + err.message);
      }
      button($("package"), label, () => load(f.source));
    }
    if (files.length > 1) {
      const report = PreviewPackage.inspect(batch, plan.events ? plan : null);
      messages.push(...report.errors, ...report.warnings);
    }
    $("report").textContent = messages.join("\n");
    load(files[index]?.source ?? "");
  }
  function samples(i) {
    openBatch(
      PreviewSchemas.examples.map((data) => ({
        name: data.event_id.split(".").at(-1),
        source: pretty(data),
      })),
      PreviewSchemas.plan,
      i,
    );
  }
  $("files").onchange = async function () {
    try {
      const files = [],
        all = Array.from(this.files);
      let plan = {};
      for (const f of all) {
        const source = await f.text();
        if (f.name === "plan.json") plan = core.parse(source);
        else if (f.name !== "report.json") files.push({ name: f.name, source });
      }
      openBatch(files, plan);
    } catch (err) {
      $("report").textContent = err.message;
    }
  };
  $("load").onclick = () => {
    batch = [];
    $("package").replaceChildren();
    $("report").textContent = "";
    load($("source").value);
  };
  $("reset").onclick = reset;
  $("sample-choice").onclick = () => samples(0);
  $("sample-auto").onclick = () => samples(1);
  $("roll-mode").onchange = () => {
    $("roll-label").hidden = $("roll-mode").value !== "fixed";
  };
  for (const id of ["extra", "source"])
    $(id).oninput = () => {
      $("validation").textContent = "Изменения ещё не загружены";
    };
  samples(0);
})();
