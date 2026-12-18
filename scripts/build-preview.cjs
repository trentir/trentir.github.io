// Compile schemas once so local file:// previews need neither a server nor npm.
const Ajv = require("ajv/dist/2020");
const standalone = require("ajv/dist/standalone").default;

const ajv = new Ajv({ strict: false, allErrors: true, code: { source: true } });
const schemas = { event: "planner_v1.schema.json" };
ajv.addSchema(
  require("../docs/generation/planner_v1.schema.json"),
  schemas.event,
);
for (const name of [
  "common",
  "ready_replies",
  "gap_fill",
  "sentence_slots",
  "chunk_builder",
]) {
  const key = name + ".schema.json";
  ajv.addSchema(require("../docs/generation/input-modes/" + key), key);
  if (name !== "common") schemas[name] = key;
}
const examples = ["signup", "notice", "group", "practice_time"].map((id) =>
  require("../planner/examples/school_life/" + id + ".json"),
);
const source =
  standalone(ajv, schemas) +
  `
exports.registry=require('./docs/generation/entities.json')
exports.examples=${JSON.stringify(examples)}
exports.plan=require('./planner/examples/school_life/plan.json')
`;
require("esbuild").buildSync({
  stdin: { contents: source, resolveDir: process.cwd() },
  bundle: true,
  minify: true,
  globalName: "PreviewSchemas",
  outfile: "src/event-preview/schemas.generated.js",
  footer: {
    js: 'if(typeof module!=="undefined")module.exports=PreviewSchemas;',
  },
});
