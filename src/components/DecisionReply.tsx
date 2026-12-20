import {Verdict,playReply} from "./LearningFeedback";
import {useState} from "react";

const practice: Record<string,[string,string,string,string]> = {
  mechanic:["I'll train as a mechanic ___ three years.","for","since","For указывает на длительность обучения."],
  hairdresser:["I'll train as a hairdresser ___ two years.","for","ago","For указывает на длительность обучения."],
  keepJob:["I won't ___ a course right now.","take","taking","После won't нужна начальная форма глагола."],
  family:["I want to spend more time ___ my loved ones.","with","at","Spend time with — проводить время с кем-то."],
  health:["I want to take care ___ my health.","of","on","Take care of — заботиться о чём-то."],
  explore:["I'd like ___ try something new.","to","for","После I'd like перед глаголом нужно to."],
};

export function DecisionReply({action, reply, details, cancel, confirm}:{
  action:string; reply:{en:string;ru:string}; details?:string; cancel:()=>void; confirm:()=>void
}) {
  const [answer,setAnswer] = useState("");
  const exercise = practice[action];
  const [sentence,correct,other,why] = exercise ?? [];
  const ready = ["family","health","explore"].includes(action);
  const options = action.length%2 ? [correct,other] : [other,correct];
  return <section className="decision-reply" aria-live="polite">
    <p lang="en"><strong>{reply.en}</strong></p>
    <p>{reply.ru}</p>
    {details && <p>{details}</p>}
    {exercise && <>
      <p className="muted">Та же мысль другими словами</p>
      {(!ready || answer) && <p lang="en">{sentence.replace("___",answer ? correct : "___")}</p>}
      {answer ? <Verdict correct={answer===correct}>{answer!==correct && <p>Ваш ответ — <s>{answer}</s>. Правильно — <b>{correct}</b>.</p>}<p>{why}</p></Verdict> :
        <div className="choices">{options.map(word=><button key={word} lang="en" onClick={()=>{playReply(word===correct);setAnswer(word)}}>{ready ? sentence.replace("___",word) : word}</button>)}</div>}
    </>}
    <div className="decision-reply-actions">
      <button onClick={cancel}>Изменить ответ</button>
      {(!exercise || answer) && <button className="primary" onClick={()=>{if(!exercise)playReply();confirm()}}>Подтвердить</button>}
    </div>
  </section>;
}
