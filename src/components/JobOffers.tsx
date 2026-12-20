import {useState,useEffect} from "react";
import type {Life,Choice} from "../game/types";
import {validateJobs,jobScenes,type JobScene} from "../game/job-scenes";
import data from "../game/content/dialogues/job-scenes.json";
import {SceneIntro} from "./LearningFeedback";
import {DecisionReply} from "./DecisionReply";

const catalog=validateJobs(data);
export const scenesFor=(life:Life,variant?:number)=>jobScenes(life,catalog,variant);

export function JobOffers({life,rows,format,commit,translate,shortcuts=false}:{
  life:Life;rows:JobScene[];format:(income:number)=>string;
  commit:(choice:Choice,result:string)=>void;translate?:(id:string)=>void;shortcuts?:boolean
}){
  const [index,setIndex]=useState(0);
  const [ru,setRu]=useState(false);
  const [answer,setAnswer]=useState<"accept"|"decline">();
  const offer=life.jobOffers[index], row=rows[index];
  const last=index===rows.length-1;
  const lang=ru?"ru":"en";
  const details=format(offer.income)+" в год"+(offer.terms?(offer.terms.formal?" · Официальная работа":" · Неофициальная работа"):"");
  function show(i:number){setIndex(i);setRu(false);setAnswer(undefined)}
  function select(kind:"accept"|"decline"){
    if(kind==="decline"&&!last)show(index+1);
    else setAnswer(kind);
  }
  useEffect(()=>{
    if(!shortcuts||answer)return;
    const key=(e:KeyboardEvent)=>{
      if(e.repeat||e.metaKey||e.ctrlKey||e.altKey||!["1","2"].includes(e.key))return;
      e.preventDefault();
      select(e.key==="1"?"accept":"decline");
    };
    window.addEventListener("keydown",key);
    return ()=>window.removeEventListener("keydown",key);
  },[shortcuts,answer,index,last]);
  return <section className="lesson">
    <small>Предложение {index+1} из {rows.length}</small>
    <SceneIntro key={index} help={row} dialogue={row.scene[lang]}/>
    {answer ? <DecisionReply action={answer} reply={row[answer]}
      details={answer==="accept"?details:"Отказ от всех предложений. У тебя не будет работы и зарплаты."}
      cancel={()=>setAnswer(undefined)} confirm={()=>{
        const choice=life.pendingDecision!.choices.find(c=>c.id===(answer==="accept"?offer.id:"wait"))!;
        commit(choice,answer==="accept"?row.result:"Поиск продолжается. Сейчас у тебя нет работы.");
      }}/> : <>
      <p><strong>{details}</strong></p>
      <button className="reading-toggle" onClick={()=>{if(!ru)translate?.(offer.id);setRu(!ru)}}>
        {ru?"Вернуть английский":"Перевести"}</button>
      <div className="choices decision-choices">
        {(["accept","decline"] as const).map((kind,i)=>
          <button key={kind} onClick={()=>select(kind)}><span>{i+1}</span>
            <span className="choice-body"><span lang={lang}>{row[kind][lang]}</span>
              {i===1&&<small>{last?"Отказаться от всех предложений":"Посмотреть следующую вакансию"}</small>}
            </span></button>)}
      </div>
      {index>0&&<button className="reading-toggle" onClick={()=>show(index-1)}>← Предыдущая вакансия</button>}
    </>}
  </section>;
}
