import {z} from "zod";
import {support, russian, checkLanguage} from "./lesson-language";
import type {Life} from "./types";

const pair=z.strictObject({en:z.string().trim().min(1).max(240),ru:russian});
const scene=z.strictObject({...support,scene:pair,accept:pair,decline:pair,result:russian});
export type JobScene=z.infer<typeof scene>;

export function validateJobs(input:unknown) {
  const jobs=z.record(z.string().regex(/^[a-zA-Z][\w-]{0,63}$/),z.array(scene).length(2)).parse(input);
  const contexts=new Set<string>();
  const lines=new Set<string>();
  const issues:string[]=[];
  if(!Object.keys(jobs).length) throw Error("Нет профессий");
  for(const rows of Object.values(jobs)) for(const row of rows){
    try {checkLanguage(row,row.scene.en,[row.accept.en,row.decline.en])}
    catch(error){issues.push(String(error))}
    for(const {en} of [row.scene,row.accept,row.decline]){
      const key=en.toLowerCase().replace(/[^a-z ]/g,"");
      if(lines.has(key))issues.push(row.title+" — повтор реплики: "+en);
      lines.add(key);
    }
    if(contexts.has(row.context)||row.accept.en===row.decline.en||row.accept.ru===row.decline.ru||
       /[{}]/.test(Object.values(row).flatMap(v=>typeof v==="string"?[v]:Object.values(v)).join(" ")))
      throw Error("Проверь повторы и подстановки: "+row.title);
    contexts.add(row.context);
  }
  if(issues.length)throw Error(issues.join("\n"));
  return jobs;
}

export function jobScenes(life:Life, catalog:Record<string,JobScene[]>, variant?:number){
  const d=life.pendingDecision;
  if(d?.key!=="decision.job" || !life.jobOffers.length || !d.choices.some(c=>c.id==="wait"))return;
  const index=variant ?? ((life.seed+life.decisions.filter(id=>id.startsWith("job-")).length)%2);
  const rows=life.jobOffers.map(offer=>catalog[offer.job]?.[index]);
  if(rows.every((r):r is JobScene=>!!r) && life.jobOffers.every(o=>d.choices.some(c=>c.id===o.id)))return rows;
}
