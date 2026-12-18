const test = require("node:test"),
  assert = require("node:assert/strict");
const { JSDOM, VirtualConsole } = require("jsdom");
const core = require("../src/event-preview/core.js");
const pkg = require("../src/event-preview/package.js");
const { examples, plan } = require("../src/event-preview/schemas.generated.js");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const read = (e) => core.readEvent(JSON.stringify(e), JSON.stringify(plan));
const models = examples.map(read);
const [signup, notice, group, practice] = models;
function variant(mode) {
  const e = structuredClone(group.data),
    l = e.learning;
  l.input_mode = mode;
  if (mode === "ready_replies") {
    delete l.input.template_en;
    l.input.options.forEach((o) => (o.text_en = "Meet " + o.text_en + "."));
  } else {
    l.input = {
      chunks: [{ id: "meet", text_en: "Meet" }, ...l.input.options],
      max_chunks: 2,
    };
    l.answers.forEach((a) => a.selection.unshift("meet"));
    l.answers.push({
      id: "clarify",
      selection: ["meet"],
      resolution: "clarify",
      choice_id: null,
      clarification_en: "With whom?",
    });
  }
  return e;
}
test("schemas and corrected package", () => {
  for (const m of models) assert.deepEqual(m.check.errors, []);
  assert.deepEqual(pkg.inspect(models, plan).errors, []);
  assert.equal(core.weight(group.data, group.initial), 1.2);
  assert.equal(
    core.play(practice, practice.initial, 9, "study").state.knowledge,
    47,
  );
});
test("all input modes, form errors and deferred resolution", () => {
  for (const mode of ["ready_replies", "chunk_builder"]) {
    const m = read(variant(mode));
    assert.deepEqual(m.check.errors, []);
    assert.equal(
      core.play(m, m.initial, 10, m.data.learning.answers[0].selection).outcome
        .id,
      "join_group",
    );
    if (mode === "chunk_builder")
      for (const seq of [["meet"], ["with_us", "meet"]])
        assert.ok(
          core.play(m, m.initial, 10, seq, () => assert.fail()).feedback,
        );
  }
  const r = core.play(signup, signup.initial, 10, ["can", "to_come"]);
  assert.equal(r.answer.resolution, "form_error");
  assert.equal(r.links[0].event_id, notice.data.event_id);
  const s = pkg.transfer(signup, notice, r.state);
  assert.equal(core.play(notice, s, 10, null).state.club, "confirmed");
  assert.equal(
    core.play(signup, signup.initial, 10, ["cant", "come"]).links.length,
    0,
  );
});
test("broken references, field types, slots and links are rejected", () => {
  for (const mutate of [
    (e) => (e.learning.input.template_en = "{modal}"),
    (e) => (e.requires[0].value = { state: "pending" }),
    (e) => (e.requires[0].binding = "missing"),
    (e) => (e.choices[0].outcome_ids = ["absent"]),
    (e) => e.learning.answers[0].selection.reverse(),
    (e) => (e.outcomes[0].weight = -1),
  ]) {
    const e = structuredClone(signup.data);
    mutate(e);
    assert.ok(read(e).check.errors.length);
  }
  const e = structuredClone(signup.data);
  e.outcomes[0].effects.unshift({
    op: "set_state",
    binding: "club",
    value: "confirmed",
  });
  assert.match(
    pkg.inspect([read(e), notice], null).errors.join(),
    /после перехода/,
  );
  assert.ok(pkg.inspect([signup], null).errors.length);
});
test("weighted outcomes and state limits", () => {
  const e = structuredClone(practice.data);
  e.choices[0].outcome_ids.push("rest");
  e.outcomes[1].weight = 3;
  const m = read(e),
    s = { ...m.initial, knowledge: 99 };
  assert.equal(core.play(m, s, 10, "study", () => 0.249).state.knowledge, 100);
  assert.equal(core.play(m, s, 10, "study", () => 0.25).state.knowledge, 99);
});
test("CLI batch and partial failure", () => {
  const run = (...args) =>
    spawnSync(
      process.execPath,
      [path.join(__dirname, "check-events.cjs"), "--json", ...args],
      { cwd: path.join(__dirname, ".."), encoding: "utf8" },
    );
  const dir = "planner/examples/school_life";
  assert.equal(run("--run", dir).status, 0);
  const r = run("missing.json", dir + "/group.json");
  assert.equal(r.status, 1);
  assert.equal(JSON.parse(r.stdout).passed, 1);
  assert.equal(run().status, 2);
});
test("local HTML loads scripts and handles each interaction", async () => {
  const errors = [],
    vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push(e.message));
  const dom = await JSDOM.fromFile(
    path.join(__dirname, "../event-preview.html"),
    { resources: "usable", runScripts: "dangerously", virtualConsole: vc },
  );
  await new Promise((resolve) => dom.window.addEventListener("load", resolve));
  const doc = dom.window.document,
    q = (s) => doc.querySelector(s);
  function click(text) {
    const b = [...doc.querySelectorAll("#preview button")].find((x) =>
      x.textContent.startsWith(text),
    );
    assert.ok(b, text + ": " + q("#preview").textContent + errors);
    b.click();
  }
  function choose(id, v) {
    const n = q('#preview select[aria-label="' + id + '"]');
    n.value = v;
    n.onchange();
  }
  assert.deepEqual(errors, []);
  choose("modal", "can");
  choose("action", "to_come");
  click("Отправить");
  assert.match(q("#preview").textContent, /без to/);
  click("Перейти");
  click("Проиграть");
  assert.match(q("#state-changes").textContent, /confirmed/);
  function load(e) {
    q("#source").value = JSON.stringify(e);
    q("#load").click();
  }
  load(group.data);
  choose("gap", "with_us");
  click("Отправить");
  assert.match(q("#outcome-info").textContent, /join_group/);
  load(variant("ready_replies"));
  click("Meet with me");
  assert.match(q("#outcome-info").textContent, /meet_pair/);
  load(variant("chunk_builder"));
  click("Meet");
  click("Отправить");
  assert.match(q("#preview").textContent, /With whom/);
  click("with us");
  click("Отправить");
  assert.match(q("#outcome-info").textContent, /join_group/);
  load(practice.data);
  click("Выбрать занятие");
  assert.match(q("#state-changes").textContent, /47/);
  assert.deepEqual(errors, []);
  dom.window.close();
});
test("the compiled examples and registry match their sources", () => {
  const compiled = require("../src/event-preview/schemas.generated.js");
  assert.deepEqual(
    compiled.registry,
    require("../docs/generation/entities.json"),
  );
  for (const e of examples)
    assert.deepEqual(
      e,
      require(
        "../planner/examples/school_life/" +
          e.event_id.split(".").at(-1) +
          ".json",
      ),
    );
});
test('hint language is fixed by the package level',()=>{
  const e=structuredClone(group.data);
  e.learning.level='b1_b2';
  assert.ok(read(e).check.errors.length);
  e.learning.hints=[{type:'meaning',text_en:'Think about how many people are inviting your classmate.'}];
  assert.deepEqual(read(e).check.errors,[]);
  e.learning.level='a1_a2';
  assert.ok(read(e).check.errors.length);
});
test('the original rejected run stays reproducible',()=>{
  const result=spawnSync(process.execPath,['scripts/check-events.cjs','--run','planner/fixtures/school_rejected','--json'],{encoding:'utf8'});
  assert.equal(result.status,1);
  assert.equal(JSON.parse(result.stdout).passed,1);
});
test('monthly transition includes January of the next age',()=>{
  const e=structuredClone(signup.data);
  e.timing.age[1]=12;
  assert.match(pkg.inspect([read(e),notice],null).errors.join(),/декабрь/);
});
