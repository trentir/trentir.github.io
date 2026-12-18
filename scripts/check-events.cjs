#!/usr/bin/env node
"use strict";
const fs = require("node:fs"),
  path = require("node:path");
const { readEvent, parse } = require("../src/event-preview/core.js");
const { inspect } = require("../src/event-preview/package.js");
const usage =
  "node scripts/check-events.cjs [--json] [--extra plan.json] [--package] event.json ... | --run DIR [--repair-dir NEW_DIR]";
const read = (f) => fs.readFileSync(f, "utf8");
function main(args) {
  const files = [],
    models = [];
  let extraFile,
    json = false,
    batch = false,
    run,
    assigned,
    repairDir;
  while (args.length) {
    const arg = args.shift();
    if (arg === "--help") {
      console.log(usage);
      return 0;
    }
    if (arg === "--json") json = true;
    else if (arg === "--package") batch = true;
    else if (arg === "--extra" || arg === "--run" || arg === "--repair-dir") {
      if (!args[0] || args[0].startsWith("-"))
        throw Error(arg + " требует путь");
      if (arg === "--run") run = args.shift();
      else if (arg === "--repair-dir") repairDir = args.shift();
      else extraFile = args.shift();
    } else if (arg === "--") {
      files.push(...args);
      break;
    } else if (arg.startsWith("-")) throw Error("Неизвестный параметр " + arg);
    else files.push(arg);
  }
  if (run) {
    batch = true;
    extraFile = path.join(run, "plan.json");
    const report = path.join(run, "report.json");
    if (fs.existsSync(report)) assigned = parse(read(report)).assigned;
    if (!files.length) {
      const folder = fs.existsSync(path.join(run, "results"))
        ? path.join(run, "results")
        : run;
      files.push(
        ...fs
          .readdirSync(folder)
          .filter(
            (x) =>
              x.endsWith(".json") && !["plan.json", "report.json"].includes(x),
          )
          .sort()
          .map((x) => path.join(folder, x)),
      );
    }
  }
  if (!files.length) throw Error("Нужны файлы событий");
  const extra = extraFile ? read(extraFile) : "{}",
    plan = parse(extra);
  const results = files.map((file) => {
    try {
      const model = readEvent(read(file), extra);
      const { data, check, initial, age } = model,
        ok = !check.errors.length;
      if (ok) models.push(model);
      return {
        file,
        event_id: data?.event_id ?? null,
        ok,
        ...check,
        ...(ok ? { interaction: data.interaction, age, initial } : {}),
      };
    } catch (e) {
      return { file, ok: false, errors: [e.message], warnings: [] };
    }
  });
  const passed = models.length,
    failed = results.length - passed;
  const pkg = batch
    ? inspect(models, plan.events ? plan : null, assigned)
    : null;
  if (repairDir && !run) throw Error("--repair-dir требует --run");
  const report = {
    ok: !failed && !pkg?.errors.length,
    total: results.length,
    passed,
    failed,
    results,
    package: pkg,
  };
  if (repairDir && !report.ok) {
    const prompts = [];
    for (const r of results) {
      const key = path.basename(r.file, ".json");
      if (!Object.hasOwn(plan.events, key) || !/^([a-z][a-z0-9_]*)$/.test(key))
        continue;
      const id = "event." + plan.package + "." + key;
      const issues = [
        ...r.errors,
        ...pkg.errors.filter(
          (msg) => msg.startsWith(id + " ") || msg.startsWith(id + "/"),
        ),
      ];
      if (!issues.length || !fs.existsSync(r.file)) continue;
      const task = read(path.join(run, "prompts", key + ".txt"));
      prompts.push([
        key,
        task +
          "\nИсправь предыдущий ответ. Сохрани условия заказа. Верни только JSON.\n" +
          issues.join("\n") +
          "\n<previous_response>\n" +
          read(r.file) +
          "\n</previous_response>\n",
      ]);
    }
    fs.mkdirSync(repairDir);
    for (const [key, text] of prompts)
      fs.writeFileSync(path.join(repairDir, key + ".txt"), text, {
        flag: "wx",
      });
    fs.writeFileSync(
      path.join(repairDir, "report.json"),
      JSON.stringify(report, null, 2),
    );
  }
  if (json) console.log(JSON.stringify(report, null, 2));
  else {
    for (const r of [
      ...results,
      ...(pkg ? [{ file: "Пакет", ok: !pkg.errors.length, ...pkg }] : []),
    ]) {
      console.log(r.ok ? "PASS" : "FAIL", r.file);
      r.errors.forEach((x) => console.log("  ERROR", x));
      r.warnings.forEach((x) => console.log("  WARN", x));
    }
    console.log("События", passed + "/" + results.length);
  }
  return report.ok ? 0 : 1;
}
try {
  process.exitCode = main(process.argv.slice(2));
} catch (e) {
  console.error(e.message + "\n" + usage);
  process.exitCode = 2;
}
