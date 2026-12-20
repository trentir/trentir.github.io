import { support, checkLanguage, russian, supportSchema } from "./lesson-language";
import { ENGINE_MESSAGES } from "./messages";
import { z } from "zod";
import type { Life, GameEvent } from "./types";

const id = z.string().regex(/^[a-z][a-z0-9_]{0,47}$/);
const age = z.int().min(0).max(110);
const text = z.string().trim().min(1).max(400);
const pair = { en: text, ru: text };
const effect = z.strictObject({
  stat: z.enum(["knowledge", "happiness", "social", "health"]),
  delta: z.int().min(-3).max(3),
});
const base = {
  id, topic: id, age: z.tuple([age, age]), weight: z.int().min(1).max(100),
  gap: age.optional(), requires: z.array(z.enum(["school", "job", "partner", "siblings", "hobby", "child"])).max(6).optional(),
  after: z.strictObject({id, answer: id}).optional(), ...pair,
};
const option = z.strictObject({id, ...pair});
const point = z.int().min(-3).max(3).optional();
const effects=z.strictObject({knowledge:point,happiness:point,social:point,health:point,
  savings:z.number().min(-100).max(0).optional()});
const result = z.strictObject({en:text.optional(),ru:text,title:russian.max(80).optional(),
  effect: effect.optional(),effects:effects.optional()});
const changes=z.strictObject({knowledge:z.number(),happiness:z.number(),social:z.number(),health:z.number(),savings:z.number()});
export type Changes=z.infer<typeof changes>;
const task = { ...base, target: text, ...supportSchema().partial().shape, hint:text.optional() };
const scene = z.discriminatedUnion("kind", [
  z.strictObject({...base, kind: z.literal("background"), category: z.enum([
    "study","friendship","exercise","creativity","challenge","play","familyTime","discovery",
    "quiet","travel","mentoring","garden","legacy",
  ])}),
  z.strictObject({...task, kind: z.literal("meaning_choice"), mode: z.literal("ready_replies"),
    options: z.array(option.extend({result})).min(2).max(4)}),
  z.strictObject({...task, kind: z.literal("practice"), mode: z.enum(["ready_replies","gap_fill"]),
    options: z.array(option).min(2).max(4), correct: id, explanation: text, result}),
]);
export const contract = z.strictObject({
  version: z.union([z.literal(1),z.literal(2)]), title:support.title.optional(), id, level: z.enum(["a1_a2","b1_b2"]),
  events: z.array(scene).max(400),
  adaptations: z.array(z.strictObject({key:z.string().regex(/^(event|decision|choice)\.[\w.]+$/).max(100), en:text})).max(300).optional(),
});
export type Pack = z.infer<typeof contract>;
type Scene = Pack["events"][number];
type Task = Exclude<Scene,{kind:"background"}>;
const attempt = z.strictObject({id, age, changes:changes.optional(), answer:id.optional(), correct:z.boolean().optional(),
  translated:z.boolean(), hinted:z.boolean()});
const progress = z.strictObject({
  pack:contract, history:z.array(attempt).max(500), pending:id.optional(), feedback:z.boolean().optional(),
  translated:z.boolean(), hinted:z.boolean(), reserved:age.optional(), year:age.optional(),
  translations:z.array(z.string().max(200)).max(1500),
});
export type LearningLog = z.infer<typeof progress>;

export function parsePack(input:unknown):Pack {
  const pack = contract.parse(input);
  if(pack.version===2 && !pack.title) throw Error("Нет названия пакета");
  const known = new Map<string,Scene>();
  for (const e of pack.events) {
    if (known.has(e.id) || e.age[0]>e.age[1] || e.age[1]<1 || e.age[0]>109) throw Error(e.id+" — повтор ID или возраст");
    if (e.after) {
      const parent = known.get(e.after.id);
      if (!parent || parent.kind !== "meaning_choice" || !parent.options.some(o=>o.id===e.after!.answer)
          || parent.age[0]>=e.age[1]) throw Error(e.id+" — недоступное продолжение");
    }
    if (e.kind!=="background") {
      if(pack.version===2){
        checkLanguage(supportSchema().parse(e),e.en,e.options.map(o=>o.en),pack.level==="a1_a2");
        russian.parse(e.ru);
        e.options.forEach(o=>russian.parse(o.ru));
        if(e.kind==="practice") russian.parse(e.explanation);
        const results=e.kind==="practice"?[e.result]:e.options.map(o=>o.result);
        const signatures=new Set<string>();
        for(const r of results){
          russian.parse(r.ru);
          if(!r.title || r.effect || !r.effects || !Object.values(r.effects).some(Boolean))
            throw Error(e.id+" — укажи итог и эффект");
          signatures.add(JSON.stringify(Object.entries(r.effects).filter(([,v])=>v)));
        }
        if(signatures.size!==results.length || results.every(r=>r.effects?.savings))
          throw Error(e.id+" — нужны разные последствия и доступный вариант без затрат");
      }
      const ids = new Set(e.options.map(o=>o.id));
      if (ids.size!==e.options.length || new Set(e.options.map(o=>o.en)).size!==ids.size)
        throw Error(e.id+" — варианты должны различаться");
      if (e.kind==="practice" && (!ids.has(e.correct) ||
          (e.mode==="gap_fill" && e.en.split("___").length!==2))) throw Error(e.id+" — проверь ответ и пропуск");
    }
    known.set(e.id,e);
  }
  const placeholders = (value:string) => (value.match(/\{[^{}]+\}/g) ?? []).sort().join("|");
  for (const item of pack.adaptations ?? []) {
    const original = (ENGINE_MESSAGES as Record<string,string>)[item.key];
    if (!original || placeholders(original)!==placeholders(item.en)) throw Error(item.key+" — проверь ключ и параметры");
  }
  const keys = pack.adaptations?.map(a=>a.key) ?? [];
  if ((!known.size && !keys.length) || new Set(keys).size!==keys.length ||
      new TextEncoder().encode(JSON.stringify(pack)).length>250000) throw Error("Проверь размер пакета и ключи адаптации");
  return pack;
}

export function attachPack(life:Life, pack:Pack):Life {
  return {...life, lessons:{pack:parsePack(pack),history:[],translated:false,hinted:false,translations:[]}};
}

export function validateLessons(value:unknown, currentAge:number) {
  const log = progress.parse(value);
  parsePack(log.pack);
  for (const row of log.history) {
    const e = log.pack.events.find(item=>item.id===row.id);
    if (!e || row.age>currentAge || (e.kind==="background" ? row.answer!==undefined :
        !e.options.some(o=>o.id===row.answer)) ||
        row.correct!==(e.kind==="practice" ? e.correct===row.answer : undefined)) throw Error("Ошибка истории обучения");
  }
  if (log.pending && !log.pack.events.some(e=>e.id===log.pending && e.kind!=="background"))
    throw Error("Ошибка задания");
  if (log.feedback && (!log.pending || log.history.at(-1)?.id!==log.pending || !log.history.at(-1)?.answer)) throw Error("Ошибка результата");
}

function eligible(l:Life,e:Scene) {
  const rows=l.lessons!.history;
  if (l.age<e.age[0] || l.age>e.age[1] || rows.length>=500) return false;
  const last=[...rows].reverse().find(r=>r.id===e.id);
  if (last && (!e.gap || l.age-last.age<e.gap)) return false;
  if (e.after && !rows.some(r=>r.id===e.after!.id && r.answer===e.after!.answer && r.age<l.age)) return false;
  const facts={school:l.schooling.enrolled,job:l.stats.employment==="employed",partner:l.family.partner?.alive,
    siblings:l.family.siblings.length>0,child:l.family.children.some(c=>c.alive),hobby:l.hobbies.length>0};
  return e.requires?.every(k=>facts[k]) ?? true;
}

// Keep lesson selection independent from the simulator's random stream.
function pick<T extends Scene>(l:Life, candidates:T[], available?:(id:string)=>boolean) {
  const pool=candidates.filter(e=>eligible(l,e) && (!available || available(e.id)));
  const draw=(Math.imul(l.seed ^ Math.imul(l.age+1,2654435761) ^ l.lessons!.history.length,1664525)>>>0)/4294967296;
  let threshold=draw*pool.reduce((n,e)=>n+e.weight,0);
  return pool.find(e=>(threshold-=e.weight)<0);
}
export function varyBackground(l:Life, entry:GameEvent) {
  const log=l.lessons;
  if (!log || entry.kind!=="everyday") return;
  const e=pick(l,log.pack.events.filter(e=>e.kind==="background" && "event."+e.category===entry.key));
  if (!e) return;
  entry.params.lessonId=e.id;
  log.history.push({id:e.id,age:l.age,translated:false,hinted:false});
}
export function offerLesson(l:Life, available?:(id:string)=>boolean) {
  const log=l.lessons;
  if (!log || log.pending || log.year===l.age || log.reserved===l.age || l.pendingDecision || !l.alive) return false;
  const e=pick(l,log.pack.events.filter(e=>e.kind!=="background"),available);
  if (!e) return false;
  log.pending=e.id;
  log.year=l.age;
  return true;
}
export function lessonTask(log:LearningLog) {
  return log.pack.events.find((e):e is Task=>e.id===log.pending && e.kind!=="background");
}
export function outcome(task:Task,answer:string) {
  return task.kind==="practice" ? task.result : task.options.find(o=>o.id===answer)!.result;
}
export function lessonText(l:Life,entry:GameEvent) {
  const e=l.lessons?.pack.events.find(item=>item.id===entry.params.lessonId);
  if (!e) return;
  if (e.kind==="background") return e;
  if (e.options.some(o=>o.id===entry.params.answer)) {
    const {ru,title}=outcome(e,String(entry.params.answer));
    const linked=l.lessons?.pack.events.some(scene=>scene.after?.id===e.id && scene.after?.answer===entry.params.answer);
    const text=linked && title ? `В биографии · ${title}. ${ru}` : ru;
    return {en:text,ru:text};
  }
}

export function packTitle(pack:Pack){
  return pack.title ?? (pack.id==="everyday_ten"?"Повседневные ситуации":"Свой пакет");
}
