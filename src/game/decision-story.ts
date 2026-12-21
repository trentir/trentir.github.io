import {hobbyDisplayKey} from "./physical-hobbies";
import {support,checkLanguage,russian} from "./lesson-language";
import actions from "./content/dialogues/decision-actions.json";
import raw from "./content/dialogues/decision-stories.json";
import type { Life } from "./types";
import { z } from "zod";

type Kind = keyof typeof actions;
const line = z.string().trim().min(1).max(400);
const pair = z.strictObject({en:line,ru:line});
const variant = z.strictObject({...support,scene:pair, choices:z.record(z.string(),pair)});
type Variant = z.infer<typeof variant>;

export function validateStories(input: unknown) {
  const data = z.record(z.string(),z.array(variant)).parse(input);
  const same = (a:string[], b:string[]) => a.slice().sort().join("|") === b.slice().sort().join("|");
  if (!same(Object.keys(actions),Object.keys(data))) throw Error("Incomplete story catalog");
  for (const [kind, rows] of Object.entries(data)) {
    const expected = actions[kind as Kind];
    const token = kind === "marriage" ? "{partner}" : kind === "relationship" ? "{name}" : "";
    if (rows.length !== (kind === "temperament" ? 3 : 2) ||
        new Set(rows.map(row=>row.scene.en)).size !== rows.length) throw Error(kind);
    for (const row of rows) {
      checkLanguage(row,row.scene.en,Object.values(row.choices).map(o=>o.en));
      russian.parse(row.scene.ru);
      Object.values(row.choices).forEach(o=>russian.parse(o.ru));
      if(!row.context.includes(token) || /[{}]/.test(token?row.context.replaceAll(token,""):row.context)) throw Error(kind);
      if (!same(Object.keys(row.choices),expected)) throw Error(kind);
      for (const lang of ["en","ru"] as const) {
        if (new Set(expected.map(k=>row.choices[k][lang])).size !== expected.length) throw Error(kind);
        for (const [key, text] of Object.entries({...row.choices,scene:row.scene})) {
          const value = text[lang];
          const param = key==="offer" ? "{job}" : token;
          if ((key==="offer") && !value.includes(param)) throw Error(kind);
          if (/[{}]/.test(param ? value.replaceAll(param,"") : value)) throw Error(kind);
        }
      }
    }
  }
  return data;
}

const stories: Record<string,Variant[]> = validateStories(raw);
export function decisionStory(life: Life, en:(key:string)=>string, ru:(key:string)=>string, previewVariant?:0|1) {
  const d = life.pendingDecision;
  if (!d || d.type !== "choice" || !d.key.startsWith("decision.")) return;
  const kind = d.key.slice(9) as Kind;
  if (!Object.hasOwn(actions,kind)) return;
  const partner = life.family.partner;
  if (kind==="marriage" && (!partner?.alive || !["dating","cohabiting"].includes(life.relationship.status))) return;
  if (kind==="relationship" && typeof d.params.name!=="string") return;
  const index = kind==="marriage" ? Number(life.relationship.status==="cohabiting") :
    kind==="children" ? Number(life.family.children.length>0) :
    (life.seed + life.decisions.filter(id=>id.startsWith(kind+"-")).length) % stories[kind].length;
  const row = stories[kind][previewVariant ?? index];
  const options = new Map<string,z.infer<typeof pair>>();
  const name = kind==="marriage" ? partner?.name : d.params.name;
  const fill = (text:string) => text.replace(/\{(partner|name)\}/g,()=>String(name));
  const required = new Set(actions[kind]);
  for (const c of d.choices) {
    const offer = kind==="job" && life.jobOffers.find(job=>job.id===c.id);
    const key = offer ? "offer" : c.id;
    if (!actions[kind].includes(key) || options.has(c.id) || (!offer && key==="offer")) return;
    required.delete(key);
    const reply = row.choices[key];
    const job = offer ? "job."+offer.job : "";
    options.set(c.id,{
      en:fill(reply.en).replace("{job}",()=>en(job)),
      ru:fill(reply.ru).replace("{job}",()=>ru(job)),
    });
  }
  if (required.size) return;
  const hobby=kind==="balance" ? life.hobbies[0] : undefined;
  const context=fill(row.context)+(hobby ? " Среди твоих увлечений — "+ru(hobbyDisplayKey(life,hobby.id))+"." :
    kind==="balance" && life.family.children.some(child=>child.alive) ? " Можно провести один из вечеров с детьми." : "");
  return {kind,help:{...row,context},scene:{en:fill(row.scene.en),ru:fill(row.scene.ru)},options};
}

// These are the simulator's fixed actions, independent of which dialogue was used.
export function storyResult(before:Life,after:Life,id:string){
  const decision=before.pendingDecision;
  if(!decision || !after.decisions.includes(decision.id))return;
  if(decision.key==="decision.academicAfterUniversity"){
    if(id==="academicKeep")return "Ты продолжаешь работать на прежнем месте.";
    if(id==="academicWork")return "Ты начинаешь поиск работы.";
    if(after.academics?.enrollment?.stage==="graduate")return "Тебя приняли в магистратуру.";
    return id==="academicGraduateAbroad"?"Заявка на обучение за границей рассмотрена.":"В этот раз поступить не удалось.";
  }
  if(decision.key==="decision.job"){
    return id==="wait"?"Поиск продолжается. Сейчас у тебя нет работы.":"Предложение принято. У тебя новая работа.";
  }
  const lines: Record<string,string>={
    partner:"Теперь вы встречаетесь.",independent:"Пока ты выбираешь жизнь без пары.",
    marry:"Вы поженились!",breakUp:"Ваши отношения закончились.",
    cohabit:before.relationship.status==="dating"?"Вы съехались.":"Вы продолжаете жить вместе без брака.",
    keepDating:before.relationship.status==="cohabiting"?"Вы живёте отдельно и продолжаете встречаться.":"Вы продолжаете встречаться.",
    haveChild:"В семье появился ребёнок.",waitChild:"Вы отложили разговор о детях на три года.",
    childfree:"Вы решили больше не планировать детей.",
    mechanic:"Началось трёхлетнее обучение на механика.",hairdresser:"Началось двухлетнее обучение на парикмахера.",
    keepJob:"Ты откладываешь обучение.",family:"Теперь в центре внимания близкие.",
    health:"Теперь на первом месте здоровье.",explore:"Ты решаешь уделять больше времени творчеству."
  };
  return lines[id];
}
