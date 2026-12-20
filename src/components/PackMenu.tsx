import {lifeDialogues} from "../game/life-dialogues";
import {useEffect,useRef,useState} from "react";
import {parsePack,packTitle,type Pack} from "../game/lesson-pack";
import exemplarData from "../game/content/lessons/exemplars.json";
import everydayData from "../game/content/lessons/everyday.json";
import {BookOpen,MessagesSquare,FilePlus2} from "lucide-react";

const everyday = parsePack(everydayData);
export const exemplars = parsePack(exemplarData);
const storageKey = "languagochi.packs.v1";
type Selection = {stories:boolean; events:"off"|"everyday"|"exemplars"|"custom"; custom?:Pack};
const defaults:Selection={stories:true,events:"off"};

export function usePackSelection(){
  const [selection,setSelection]=useState(defaults);
  const [warning,setWarning]=useState("");
  useEffect(()=>{
    try {
      const raw=localStorage.getItem(storageKey);
      if(!raw) return;
      const saved=JSON.parse(raw);
      const custom=saved.custom ? parsePack(saved.custom) : undefined;
      setSelection({stories:saved.stories!==false,custom,
        events:saved.events==="everyday"||saved.events==="exemplars"?saved.events:saved.events==="custom" && custom?"custom":"off"});
    } catch {setWarning("Не удалось восстановить выбор тематических наборов.")}
  },[]);
  const update=(patch:Partial<Selection>)=>{
    const next={...selection,...patch};
    setSelection(next);
    try {localStorage.setItem(storageKey,JSON.stringify(next));setWarning("");}
    catch {setWarning("Выбор сохранится только до перезагрузки.")}
  };
  return {selection,update,warning,pack:selection.events==="everyday"?everyday:selection.events==="exemplars"?exemplars:selection.events==="custom"?selection.custom:undefined};
}

export function PackMenu({state,preview}:{state:ReturnType<typeof usePackSelection>;preview:(mode:"stories"|"everyday"|"exemplars")=>void}){
  const {selection,update,warning}=state;
  const [error,setError]=useState("");
  const input=useRef<HTMLInputElement>(null);
  const rows=[
    {id:"stories",title:"Важные решения",info:"Отношения, работа, семья",icon:MessagesSquare},
    {id:"everyday",title:"Повседневные ситуации",info:everyday.events.length+" событий · английский A1–A2",icon:BookOpen},
    {id:"exemplars",title:packTitle(exemplars),info:exemplars.events.length+" событий и "+Object.keys(lifeDialogues).length+" жизненных решений",icon:BookOpen},
    ...(selection.custom?[{id:"custom" as const,title:packTitle(selection.custom),info:"Свой набор · "+selection.custom.events.length+" событий",icon:FilePlus2}]:[])
  ] as const;
  return <section className="pack-menu" aria-label="Тематические наборы">
    <div className="pack-heading"><strong>Тематические наборы</strong>
      <button onClick={()=>input.current?.click()}>{selection.custom?"Заменить свой":"Добавить свой"}</button>
      <input hidden ref={input} type="file" accept=".json,application/json" onChange={async e=>{
        const file=e.target.files?.[0];e.target.value="";
        if(!file)return;
        try {
          if(file.size>1000000) throw Error();
          const custom=parsePack(JSON.parse(await file.text()));
          update({custom,events:"custom"});setError("");
        }catch{setError("Проверь формат и размер файла набора.")}
      }}/>
    </div>
    {rows.map(({id,title,info,icon:Icon})=>{
      const enabled=id==="stories"?selection.stories:selection.events===id;
      return <div key={id} className="pack-row">
        <Icon size={21} aria-hidden="true"/>
        <div><strong>{title}</strong><small>{info}</small>
          {id!=="custom" && <button className="pack-try" onClick={()=>preview(id)}>Попробовать</button>}
        </div>
        <button role="switch" aria-label={title} aria-checked={enabled} onClick={()=>
          id==="stories"?update({stories:!enabled}):update({events:enabled?"off":id})}>
          <span/>
        </button>
      </div>
    })}
    {(warning||error)&&<p role="alert">{error||warning}</p>}
  </section>;
}
