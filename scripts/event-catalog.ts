import timelineEn from "../src/game/content/messages/en/timeline.json";
import { backgroundEvents } from "../src/game/content/background-events";
import { ENGINE_MESSAGES } from "../src/game/messages";
import { EVENT_KINDS } from "../src/game/types";
import { EN, catalogs, ensureLocale } from "../src/lib/i18n";
import ruBase from "../src/lib/catalogs/ru";
import { checkLanguage, russian as russianText } from "../src/game/lesson-language";
import { parsePack } from "../src/game/lesson-pack";
import { validateStories } from "../src/game/decision-story";
import { validateJobs } from "../src/game/job-scenes";
import everyday from "../src/game/content/lessons/everyday.json";
import exemplars from "../src/game/content/lessons/exemplars.json";
import decisions from "../src/game/content/dialogues/decision-stories.json";
import jobs from "../src/game/content/dialogues/job-scenes.json";
import { lifeDialogues } from "../src/game/life-dialogues";

const prefix = "src/game/content/";
const sections: Record<string, string> = {
  event: "timeline", decision: "decisions", choice: "choices", cause: "causes",
};
const [mode = "summary", query = ""] = process.argv.slice(2);
if (!["summary","list","find","check"].includes(mode) || (mode === "find" && !query)) {
  throw Error("Use events summary, events list, events find <id or phrase>, or events check");
}

await ensureLocale("ru");
const russian = catalogs.ru;
const packs = [parsePack(everyday), parsePack(exemplars)];
const storyCatalog = validateStories(decisions);
const jobCatalog = validateJobs(jobs);
for (const dialogue of Object.values(lifeDialogues)) {
  checkLanguage(dialogue,dialogue.scene.en,Object.values(dialogue.choices).map(reply=>reply.en),false);
  russianText.parse(dialogue.scene.ru);
  for (const reply of Object.values(dialogue.choices)) russianText.parse(reply.ru);
}
const keys = new Set([...Object.keys(EN), ...Object.keys(russian)]);
const engineMessages: Readonly<Record<string,string>> = ENGINE_MESSAGES;
const generated = /^event\.hobbyMilestone\./;
const messages = [...keys].sort().flatMap(id => {
  const section = sections[id.split(".")[0]];
  if (!section) return [];
  const registered = Object.hasOwn(engineMessages,id);
  const russianOwner = Object.hasOwn(ruBase,id);
  return [{
    id, section, registered,
    en: EN[id] ?? null, ru: russian[id] ?? null,
    files: {
      en: generated.test(id) && registered && !Object.hasOwn(timelineEn,id) ? "src/game/hobby-milestones.ts"
        : registered && EN[id] === engineMessages[id] ? prefix+"messages/en/"+section+".json"
        : EN[id] ? "src/lib/i18n.ts and English locale overlays" : null,
      ru: russianOwner && russian[id] === (ruBase as Record<string,string>)[id] ? prefix+"messages/ru/"+section+".json"
        : russian[id] ? "src/lib/catalogs/locale-assembly.ts and its locale overlays" : null,
    },
  }];
});
const lessons = packs.flatMap((pack,index) => pack.events.map(scene => ({
  id: scene.id, pack: pack.id, kind: scene.kind, age: scene.age,
  requires: scene.requires, after: scene.after, content: scene,
  file: prefix + (index === 0 ? "lessons/everyday.json" : "lessons/exemplars.json"),
})));
const dialogues = [
  ...Object.entries(storyCatalog).flatMap(([kind, variants])=>variants.map((content,index)=>({
    id: kind+"."+String(index+1), file: prefix+"dialogues/decision-stories.json", content,
  }))),
  ...Object.entries(jobCatalog).flatMap(([job, variants])=>variants.map((content,index)=>({
    id: "job."+job+"."+String(index+1), file: prefix+"dialogues/job-scenes.json", content,
  }))),
  ...Object.entries(lifeDialogues).map(([kind,content])=>({
    id: kind, file: prefix+"dialogues/life-dialogues.json", content,
  })),
];
let minAge = 0;
const background = backgroundEvents.flatMap(band => {
  const age = [minAge, band.throughAge];
  minAge = band.throughAge + 1;
  return band.events.map(row=>({id: row.key, ...row, age, file: prefix+"background-events.ts"}));
});
for (const row of background) {
  for (const id of [row.id, row.id+".first", row.id+".second"]) {
    if (!Object.hasOwn(engineMessages,id)) throw Error("Missing background message: "+id);
  }
}
const summary = {
  timelineKinds: EVENT_KINDS,
  messages: Object.fromEntries(Object.values(sections).map(section=>[
    section,messages.filter(row=>row.section===section).length,
  ])),
  backgroundRules: background.length,
  lessons: lessons.length,
  dialogues: dialogues.length,
};
const match = (row: unknown) => JSON.stringify(row).toLocaleLowerCase().includes(query.toLocaleLowerCase());
const output = mode==="summary" || mode==="check" ? summary : {
  timelineKinds: EVENT_KINDS,
  background: mode==="find" ? background.filter(match) : background,
  messages: mode==="find" ? messages.filter(match) : messages,
  lessons: mode==="find" ? lessons.filter(match) : lessons,
  dialogues: mode==="find" ? dialogues.filter(match) : dialogues,
};
console.log(JSON.stringify(output,null,2));
