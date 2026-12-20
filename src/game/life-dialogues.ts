import type { Life } from "./types";
import data from "./content/dialogues/life-dialogues.json";

type Reply = {en: string; ru: string};
type Dialogue = {
  title: string;
  context: string;
  speaker: string;
  hint: string;
  scene: Reply;
  vocabulary: Reply[];
  choices: Record<string, Reply>;
};
export const lifeDialogues: Record<keyof typeof data, Dialogue> = data;

export function lifeDialogue(life:Life,en:(key:string)=>string,ru:(key:string)=>string){
  const decision=life.pendingDecision;
  if(!decision || decision.type!=="choice" || !decision.key.startsWith("decision."))return;
  const kind=decision.key.slice(9) as keyof typeof lifeDialogues;
  if(!Object.hasOwn(lifeDialogues,kind))return;
  if(kind==="marriage" && life.relationship.status!=="dating")return;
  if(kind==="children" && (life.family.children.length || !life.family.partner?.alive))return;
  const help=lifeDialogues[kind];
  const options=new Map<string,Reply>();
  for(const choice of decision.choices){
    const offer=kind==="job" && life.jobOffers.find(job=>job.id===choice.id);
    const reply=help.choices[offer?"offer":choice.id];
    if(!reply)return;
    options.set(choice.id,offer ? {
      en: reply.en.replace("{job}", en("job."+offer.job)),
      ru: reply.ru.replace("{job}", ru("job."+offer.job)),
    } : reply);
  }
  return {kind,help,scene:help.scene,options};
}
