import {useState} from "react";
import type {Support} from "../game/lesson-language";
import type {Life} from "../game/types";
import type {Changes} from "../game/lesson-pack";
import {moneyPresentation} from "../lib/money-display";

const soundKey="languagochi.sounds";
let audio:AudioContext|undefined;
let soundsOn=true;
function enabled(){
  try{return localStorage.getItem(soundKey)!=="off"}catch{return soundsOn}
}
export function playReply(correct?:boolean){
  if(!enabled() || typeof AudioContext==="undefined")return;
  try {
    const ctx=audio ??= new AudioContext();
    if(ctx.state==="suspended")void ctx.resume().catch(()=>{});
    const notes=correct===undefined?[440]:correct?[523,659,784]:[330,262];
    notes.forEach((hz,i)=>{
      const start=ctx.currentTime+i*.085;
      const tone=ctx.createOscillator(), gain=ctx.createGain();
      tone.frequency.value=hz;
      gain.gain.setValueAtTime(0,start);
      gain.gain.linearRampToValueAtTime(correct===false ? .025 : .045,start+.013);
      gain.gain.exponentialRampToValueAtTime(.0001,start+.23);
      tone.connect(gain).connect(ctx.destination);
      tone.start(start);tone.stop(start+.24);
    });
  }catch{/* Audio is optional. */}
}
export function ReplySounds(){
  const [on,setOn]=useState(enabled);
  return <button aria-pressed={on} onClick={()=>{
    soundsOn=!on;setOn(!on);
    try{localStorage.setItem(soundKey,on?"off":"on")}catch{}
    if(!on)playReply();
  }}>Звуки ответов · {on?"вкл":"выкл"}</button>;
}

export function SceneIntro({help,dialogue,onHint}:{help:Partial<Support>;dialogue:string;onHint?:()=>void}){
  const [hint,setHint]=useState(false);
  const [word,setWord]=useState("");
  const current=help.vocabulary?.find(v=>v.en===word);
  return <div className="scene-intro">
    {help.title && <h2>{help.title}</h2>}
    {help.context && <p>{help.context}</p>}
    <div className="spoken">{help.speaker && <small>{help.speaker}</small>}
      <strong>{dialogue}</strong>
    </div>
    {!!help.vocabulary?.length && <div className="word-bank" aria-label="Словарь">
      {help.vocabulary.map(v=><button key={v.en} lang="en" aria-pressed={v.en===word}
        onClick={()=>{setWord(word===v.en?"":v.en);onHint?.()}}>{v.en}</button>)}
    </div>}
    {current && <p role="status"><b lang="en">{current.en}</b> — {current.ru}</p>}
    {help.hint && <button className="reading-toggle" aria-expanded={hint} onClick={()=>{setHint(!hint);onHint?.()}}>
      {hint?"Скрыть подсказку":"Подсказка"}</button>}
    {hint && <p>{help.hint}</p>}
  </div>;
}

export function Verdict({correct,children}:{correct:boolean;children:React.ReactNode}){
  return <div className="verdict" data-correct={correct} role="status">
    <strong><span aria-hidden="true">{correct?"✓":"×"}</span> {correct?"Верно!":"Разберём ответ"}</strong>
    {children}
  </div>;
}

export const money=moneyPresentation("ru","RUB").money;
const labels={happiness:"Настроение",knowledge:"Знания",health:"Здоровье",social:"Общение",savings:"Накопления"};
export function Deltas({changes,stats}:{changes?:Changes;stats:Life["stats"]}){
  const keys=(Object.keys(labels) as (keyof Changes)[]).filter(key=>changes?.[key]);
  if(!changes || !keys.length)return <small>Показатели не изменились</small>;
  return <div className="lesson-changes">{keys.map(key=>{
    const v=changes[key];
    return <span key={key} data-gain={v>0}>{v>0?"+":"−"}{key==="savings"?money(Math.abs(v)):Math.abs(v).toLocaleString("ru")} {labels[key]}
      {key!=="savings" && <i className="change-track" aria-hidden="true">
        <i style={{width:stats[key]+"%", "--before":(stats[key]-v)+"%"} as React.CSSProperties}/>
      </i>}
    </span>;
  })}</div>;
}
