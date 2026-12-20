import {z} from "zod";

export const russian = z.string().trim().min(1).max(280).regex(/[А-Яа-яЁё]/);
export const support = {
  title:russian.max(70),
  context:russian,
  speaker:russian.max(50),
  hint:russian.max(180),
  vocabulary:z.array(z.strictObject({en:z.string().trim().min(1).max(48),ru:russian.max(90)})).min(1).max(5)
};
export type Support = z.infer<ReturnType<typeof supportSchema>>;
export function supportSchema(){return z.object(support)}
export function checkLanguage(help:Support, dialogue:string, replies:string[], simple=true){
  supportSchema().parse(help);
  const lines=[dialogue,...replies];
  if (lines.some((s,i)=>!/[a-z]/i.test(s) || /[а-яё]/i.test(s) ||
      s.trim().split(/\s+/).length>(simple?(i?12:16):(i?22:30))))
    throw Error(help.title+" — сократи английскую реплику");
  if(help.vocabulary.some(w=>!lines.some(s=>s.toLowerCase().includes(w.en.toLowerCase()))))
    throw Error(help.title+" — выражение из словаря отсутствует в репликах");
}
