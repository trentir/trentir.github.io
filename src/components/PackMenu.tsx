import {useEffect,useRef,useState} from "react";
import {parsePack,packTitle,type Pack} from "../game/lesson-pack";
import everydayData from "../game/everyday.json";
import {BookOpen,MessagesSquare,FilePlus2} from "lucide-react";

const everyday = parsePack(everydayData);
const storageKey = "languagochi.packs.v1";
type Selection = {stories:boolean; events:"off"|"everyday"|"custom"; custom?:Pack};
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
        events:saved.events==="everyday"?"everyday":saved.events==="custom" && custom?"custom":"off"});
    } catch {setWarning("Не удалось восстановить выбор пакетов.")}
  },[]);
  const update=(patch:Partial<Selection>)=>{
    const next={...selection,...patch};
    setSelection(next);
    try {localStorage.setItem(storageKey,JSON.stringify(next));setWarning("");}
    catch {setWarning("Выбор сохранится только до перезагрузки.")}
  };
  return {selection,update,warning,pack:selection.events==="everyday"?everyday:selection.events==="custom"?selection.custom:undefined};
}

export function PackMenu({state,preview,active}:{state:ReturnType<typeof usePackSelection>;preview:(mode:"stories"|"everyday")=>void;active?:string}){
  const {selection,update,warning}=state;
  const [error,setError]=useState("");
  const input=useRef<HTMLInputElement>(null);
  const rows=[
    {id:"stories",title:"Важные решения",info:"Отношения, работа, семья",icon:MessagesSquare},
    {id:"everyday",title:"Повседневные ситуации",info:everyday.events.length+" событий · английский A1–A2",icon:BookOpen},
    ...(selection.custom?[{id:"custom",title:packTitle(selection.custom),info:"Свой пакет · "+selection.custom.events.length+" событий",icon:FilePlus2}]:[])
  ] as const;
  return <section className="pack-menu" aria-label="Пакеты">
    <div className="pack-heading"><strong>Пакеты</strong>
      <button onClick={()=>input.current?.click()}>{selection.custom?"Заменить свой":"Добавить свой"}</button>
      <input hidden ref={input} type="file" accept=".json,application/json" onChange={async e=>{
        const file=e.target.files?.[0];e.target.value="";
        if(!file)return;
        try {
          if(file.size>1000000) throw Error();
          const custom=parsePack(JSON.parse(await file.text()));
          update({custom,events:"custom"});setError("");
        }catch{setError("Проверь формат и размер файла пакета.")}
      }}/>
    </div>
    {rows.map(({id,title,info,icon:Icon})=>{
      const enabled=id==="stories"?selection.stories:selection.events===id;
      return <div key={id} className="pack-row">
        <Icon size={21} aria-hidden="true"/>
        <div><strong>{title}</strong><small>{info}</small>
          {id!=="custom" && <button className="pack-try" onClick={()=>preview(id==="stories"?"stories":"everyday")}>Попробовать</button>}
        </div>
        <button role="switch" aria-label={title} aria-checked={enabled} onClick={()=>
          id==="stories"?update({stories:!enabled}):update({events:enabled?"off":id==="custom"?"custom":"everyday"})}>
          <span/>
        </button>
      </div>
    })}
    <small>Решения меняются сразу. {selection.custom?"Для новой жизни выбери один пакет событий.":"События подключаются при начале новой жизни."}
      {active && " Сейчас в игре · "+active}</small>
    {(warning||error)&&<p role="alert">{error||warning}</p>}
  </section>;
}
