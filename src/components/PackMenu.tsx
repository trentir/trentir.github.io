import {PackCreator} from "./PackCreator";
import {lifeDialogues} from "../game/life-dialogues";
import {useEffect,useRef,useState} from "react";
import {parsePack,packTitle,type Pack} from "../game/lesson-pack";
import businessData from "../game/content/lessons/business_work.json";
import momentsData from "../game/content/lessons/small_moments.json";
import exemplarData from "../game/content/lessons/exemplars.json";
import {BookOpen,MessagesSquare,FilePlus2} from "lucide-react";

export const business = parsePack(businessData);
export const moments = parsePack(momentsData);
export const exemplars = parsePack(exemplarData);
const storageKey = "languagochi.packs.v1";
type EventPack = "exemplars"|"business_work"|"custom";
type Selection = {stories:boolean; events:EventPack[]; custom?:Pack};
const defaults:Selection={stories:true,events:[]};
const combined = parsePack({...exemplars,id:"exemplars_business",title:"Английские события",
  events:[...exemplars.events,...business.events]});

export function usePackSelection(){
  const [selection,setSelection]=useState(defaults);
  const [warning,setWarning]=useState("");
  useEffect(()=>{
    try {
      const raw=localStorage.getItem(storageKey);
      if(!raw) return;
      const saved=JSON.parse(raw);
      const custom=saved.custom ? parsePack(saved.custom) : undefined;
      const events:unknown[] = Array.isArray(saved.events)?saved.events:[saved.events];
      setSelection({stories:saved.stories!==false,custom,
        events:events.filter((key):key is EventPack=>key==="exemplars"||key==="business_work"||(key==="custom"&&!!custom))});
    } catch {setWarning("Не удалось восстановить выбор тематических наборов.")}
  },[]);
  const update=(patch:Partial<Selection>)=>{
    const next={...selection,...patch};
    setSelection(next);
    try {localStorage.setItem(storageKey,JSON.stringify(next));setWarning("");}
    catch {setWarning("Выбор сохранится только до перезагрузки.")}
  };
  const english=selection.events.includes("exemplars");
  const work=selection.events.includes("business_work");
  const pack=selection.events.includes("custom")?selection.custom:
    english&&work?combined:english?exemplars:work?business:undefined;
  return {selection,update,warning,pack};
}

export function PackMenu({state,preview}:{state:ReturnType<typeof usePackSelection>;preview:(mode:"stories"|"exemplars"|"business_work")=>void}){
  const {selection,update,warning}=state;
  const [error,setError]=useState("");
  const input=useRef<HTMLInputElement>(null);
  const [creating,setCreating]=useState(false);
  const rows=[
    {id:"stories",title:"Важные решения",info:"Отношения, работа, семья",icon:MessagesSquare},
    {id:"exemplars",title:packTitle(exemplars),info:exemplars.events.length+" событий и "+Object.keys(lifeDialogues).length+" жизненных решений",icon:BookOpen},
    {id:"business_work",title:packTitle(business),info:business.events.length+" события · английский A1–A2 · для работающих героев",icon:BookOpen},
    ...(selection.custom?[{id:"custom" as const,title:packTitle(selection.custom),info:"Свой набор · "+selection.custom.events.length+" событий",icon:FilePlus2}]:[])
  ] as const;
  return <section className="pack-menu" aria-label="Тематические наборы">
    <div className="pack-modes" role="group" aria-label="Режим работы с пакетами">
      <button aria-pressed={!creating} onClick={()=>setCreating(false)}>Игра</button>
      <button aria-pressed={creating} onClick={()=>setCreating(true)}>Создание набора</button>
    </div>
    <div hidden={!creating}><PackCreator/></div>
    <div hidden={creating}>
    <div className="pack-heading"><strong>Тематические наборы</strong>
      <button onClick={()=>input.current?.click()}>{selection.custom?"Заменить свой":"Добавить свой"}</button>
      <input hidden ref={input} type="file" accept=".json,application/json" onChange={async e=>{
        const file=e.target.files?.[0];e.target.value="";
        if(!file)return;
        try {
          if(file.size>1000000) throw Error();
          const custom=parsePack(JSON.parse(await file.text()));
          update({custom,events:["custom"]});setError("");
        }catch{setError("Проверь формат и размер файла набора.")}
      }}/>
    </div>
    {rows.map(({id,title,info,icon:Icon})=>{
      const enabled=id==="stories"?selection.stories:selection.events.includes(id);
      return <div key={id} className="pack-row">
        <Icon size={21} aria-hidden="true"/>
        <div><strong>{title}</strong><small>{info}</small>
          {id!=="custom" && <button className="pack-try" onClick={()=>preview(id)}>Попробовать</button>}
        </div>
        <button role="switch" aria-label={title} aria-checked={enabled} onClick={()=>
          id==="stories"?update({stories:!enabled}):update({events:enabled
            ?selection.events.filter(key=>key!==id)
            :id==="custom"?["custom"]:[...selection.events.filter(key=>key!=="custom"),id]})}>
          <span/>
        </button>
      </div>
    })}
    {(warning||error)&&<p role="alert">{error||warning}</p>}
    </div>
  </section>;
}
