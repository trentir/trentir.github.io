import {lifeDialogue,lifeDialogues} from "../game/life-dialogues";
import {JobOffers,scenesFor} from "./JobOffers";
import {decisionStory,storyResult} from "../game/decision-story";
import {translator} from "../lib/i18n";
import type {Life,Settings} from "../game/types";
import {Deltas,money,SceneIntro} from "./LearningFeedback";
import {useState} from "react";
import {DecisionReply} from "./DecisionReply";
import {Lesson} from "./Lesson";
import {attachPack,parsePack,type Pack} from "../game/lesson-pack";
import {createNewGame} from "../game/new-game";
import {advanceYear,addReflection,makeChoice,answerLesson,DEFAULT_SETTINGS} from "../game/engine";
import catalog from "../game/content/dialogues/decision-stories.json";
import data from "../game/content/lessons/everyday.json";

import {exemplars,moments,business} from "./PackMenu";

const everyday=parsePack(data);
const previewSettings: Settings = {...DEFAULT_SETTINGS, geography: "russia", dailyThemeDay: "2026-12-20"};
const titles={marriage:"Брак",job:"Работа",relationship:"Знакомство",children:"Дети",apprenticeship:"Профессия",balance:"Приоритеты"};
const samples=Object.keys(titles).flatMap(key=>{
  const kind=key as keyof typeof titles;
  return catalog[kind].map((_,i)=>({kind,title:titles[kind]+" · "+(i+1)}));
});
// Use isolated games so a preview can resolve the same decision as a normal life.
function example(kind:string,second:boolean){
  let life=createNewGame(previewSettings,kind==="apprenticeship"?7:1);
  for(let i=0;life.alive && life.age<=41 && i<700;i++){
    const d=life.pendingDecision;
    if(!d){life=advanceYear(life);continue}
    if(d.type==="reflection"){life=addReflection(life,"");continue}
    if(d.key==="decision."+kind &&
       (kind!=="children" || !!life.family.children.length===second) &&
       (kind!=="marriage" || (life.relationship.status==="cohabiting")===second))return life;
    const cohabit=d.key==="decision.marriage" && life.relationship.status==="dating";
    life=makeChoice(life,cohabit?"cohabit":d.choices[0].id);
  }
}
const dialogueKinds=Object.keys(lifeDialogues) as (keyof typeof lifeDialogues)[];
function StorySample({index,next,dialogue}:{index:number;next:()=>void;dialogue?:keyof typeof lifeDialogues}){
  const kind=dialogue ?? samples[index].kind;
  const [before]=useState(()=>example(kind,!dialogue && index%2===1));
  const [after,setAfter]=useState<Life>();
  const [ru,setRu]=useState(false);
  const [result,setResult]=useState("");
  const [action,setAction]=useState("");
  const translate=translator("ru","RUB");
  const story=before && (dialogue?lifeDialogue(before,translator("en","RUB"),translate):decisionStory(before,translator("en","RUB"),translate,index%2?1:0));
  if(!before || !story)return <p>Для этой сцены пока нет примера прохождения.</p>;
  const reply=story.options.get(action);
  const details=(id:string)=>{
    const offer=before.jobOffers.find(o=>o.id===id);
    return offer ? money(offer.income)+" в год" : undefined;
  };
  if(after && reply){
    const diff=(k:"knowledge"|"happiness"|"health"|"social"|"savings")=>
      Math.round((after.stats[k]-before.stats[k])*100)/100;
    return <section className="lesson">
      <h2>{result?"Результат":story.help.title}</h2><p>{result || (storyResult(before,after,action) ?? reply.ru)}</p>
      {after.stats.annualIncome!==before.stats.annualIncome && <p>Годовой доход · {money(after.stats.annualIncome)}</p>}
      {!result && <Deltas stats={after.stats} changes={{knowledge:diff("knowledge"),happiness:diff("happiness"),
        social:diff("social"),health:diff("health"),savings:diff("savings")}}/>}
      <button className="primary" onClick={next}>Дальше</button>
    </section>
  }
  const jobs=!dialogue && kind==="job"?scenesFor(before,index%2):undefined;
  if(jobs)return <JobOffers life={before} rows={jobs} format={money} commit={(choice,text)=>{
    setAction(choice.id);setResult(text);setAfter(makeChoice(before,choice.id));
  }}/>;
  return <>
    <SceneIntro help={story.help} dialogue={story.scene[ru?"ru":"en"]}/>
    {reply?<DecisionReply action={action} reply={reply} details={details(action)}
      cancel={()=>setAction("")} confirm={()=>setAfter(makeChoice(before,action))}/>:
    <>
      <button className="reading-toggle" onClick={()=>setRu(!ru)}>{ru?"Вернуть английский":"Перевести"}</button>
      <div className="choices decision-choices">{[...story.options].map(([id,line],i)=>
        <button key={id} onClick={()=>setAction(id)}><span>{i+1}</span><span className="choice-body">
          {ru?line.ru:line.en}{details(id)&&<small>{details(id)}</small>}
        </span></button>)}</div>
    </>}
  </>;
}
function EventSample({pack,index,next}:{pack:Pack;index:number;next:(index?:number)=>void}){
  const [life,setLife]=useState(()=>{
    const sample=attachPack(createNewGame(previewSettings,1),pack);
    sample.stats.savings=100;
    if(pack===moments || pack===business) sample.age=pack.events[index].age[0];
    if(pack===exemplars){
      sample.age=pack.events[index].age[0];
      sample.stats.savings=1000000;
      sample.stats.incomeQuintile=5;
      sample.residence="rural";
      sample.schooling.enrolled=false;
      sample.stats.education=4;
    }
    sample.lessons!.pending=pack.events[index].id;
    return sample;
  });
  return <Lesson life={life} stats={life.stats} log={life.lessons!} answer={id=>setLife(l=>answerLesson(l,id))}
    update={patch=>{
      if("pending" in patch) {
        const attempt=life.lessons!.history.at(-1);
        const upcoming=pack.events[index+1];
        const skip=upcoming?.after?.id===attempt?.id && upcoming?.after?.answer!==attempt?.answer;
        next(pack===exemplars?undefined:(index+(skip?2:1))%pack.events.length);
      }
      else setLife(l=>({...l,lessons:{...l.lessons!,...patch}}));
    }}/>;
}
export function PackPreview({stories,examplePack=false,smallMoments=false,businessWork=false}:{stories:boolean;examplePack?:boolean;smallMoments?:boolean;businessWork?:boolean}){
  const [index,setIndex]=useState(0);
  const pack=businessWork?business:smallMoments?moments:examplePack?exemplars:everyday;
  const situations=pack.events.map(scene=>("title" in scene?scene.title:undefined) ?? scene.id);
  if(examplePack)situations.push(...dialogueKinds.map(kind=>lifeDialogues[kind].title));
  const names=stories?samples.map(s=>s.title):situations;
  const next=()=>setIndex((index+1)%names.length);

  return <>
    <p className="muted">Пробный режим · текущая жизнь не изменится</p>
    <div className="pack-nav">
      <select aria-label="Сцена" value={index} onChange={e=>setIndex(Number(e.target.value))}>
        {names.map((name,i)=><option key={i} value={i}>{name}</option>)}
      </select>
      <button onClick={next}>Дальше →</button>
    </div>
    {examplePack && index>=pack.events.length ? <StorySample key={index} index={index} dialogue={dialogueKinds[index-pack.events.length]} next={next}/> : stories ? <StorySample key={index} index={index} next={next}/> :
      <EventSample pack={pack} key={index} index={index} next={target=>target===undefined?next():setIndex(target)}/>}
  </>;
}
