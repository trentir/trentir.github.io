import {lessonAction} from "../game/engine";
import type {Life} from "../game/types";
import {SceneIntro,Deltas,Verdict,money,playReply} from "./LearningFeedback";
import {useState} from "react";
import { lessonTask, outcome, type LearningLog } from "../game/lesson-pack";

export function Lesson({log, update, answer, stats,life}: {
  life?:Life;
  log: LearningLog; stats:Life["stats"];
  update: (patch: Partial<LearningLog>) => void;
  answer: (id: string) => void;
}) {
  const task = lessonTask(log)!;
  const action=life && lessonAction(life,task.id);
  const row = log.feedback ? log.history.at(-1) : undefined;
  const result = row && outcome(task, row.answer!);
  const selected = task.options.find(option => option.id === row?.answer);
  const correct = task.kind === "practice" ? task.options.find(o => o.id === task.correct) : undefined;
  const completed = task.mode === "gap_fill" && row ? correct?.en : selected?.en;
  const [translated,setTranslated]=useState(log.translated);
  const line=task.en.replace("___", completed ?? "___");
  const word=task.vocabulary?.find(w=>selected?.en.toLowerCase().includes(w.en.toLowerCase()));
  return <section className="lesson">
    {result ? <div aria-live="polite">
      {task.kind==="practice" ? <Verdict correct={!!row?.correct}>
        {!row?.correct && <p>Ваш ответ — <s lang="en">{selected?.en}</s></p>}
        <p>Правильный ответ — <b lang="en">{task.mode==="gap_fill"?line:correct?.en}</b></p>
        <p>{task.explanation}</p>
      </Verdict> : <>
        <p lang="en" className="spoken">{selected?.en}</p>
        {word && <p><b lang="en">{word.en}</b> — {word.ru}</p>}
      </>}
      <h2>{result.title ?? "Результат"}</h2>
      <p>{result.ru}</p>
      {log.pack.events.some(event=>event.after?.id===task.id && event.after?.answer===row?.answer) &&
        <p><strong>В биографии</strong> · {result.title}</p>}
      <Deltas stats={stats} changes={row?.changes}/>
      <button className="primary" onClick={()=>update({pending:undefined, feedback:false, translated:false, hinted:false})}>Дальше</button>
    </div> : <>
      <SceneIntro help={task} dialogue={line} onHint={()=>update({hinted:true})}/>
      <button className="reading-toggle" aria-expanded={translated} onClick={()=>{
        if(!translated)update({translated:true});setTranslated(!translated)
      }}>{translated?"Скрыть перевод":"Перевести"}</button>
      {translated && <p>{task.ru}</p>}
      <div className="choices decision-choices">
        {task.options.map((o,i)=>{
          const consequence=o.id==="accept"?action:undefined;
          const cost=consequence?.cost ?? -(outcome(task,o.id).effects?.savings??0);
          return <button key={o.id} disabled={consequence?.available===false || cost>stats.savings} onClick={()=>{
            playReply(task.kind==="practice"?task.correct===o.id:undefined);answer(o.id)
          }}>
            <span>{i+1}</span><span className="choice-body">
              <span className="choice-label" lang="en">{o.en}</span>
              {translated && <small>{o.ru}</small>}
              {consequence && <small>{consequence.label}</small>}
              {cost>0 && <small>−{money(cost)}{cost>stats.savings?" · Недостаточно накоплений":""}</small>}
            </span>
          </button>
        })}
      </div>
    </>}
  </section>;
}

export function LessonSummary({log}: {log: LearningLog}) {
  const checked = log.history.filter(r=>r.correct!==undefined);
  return <section className="panel">
    <h3>Мой английский</h3>
    <p>Решений в наборе · {log.history.filter(r=>r.answer).length}</p>
    <p>Верных ответов · {checked.filter(r=>r.correct).length} из {checked.length}</p>
    <p>Переводов · {log.translations.length + log.history.filter(r=>r.translated).length}</p>
    <p>Подсказок · {log.history.filter(r=>r.hinted).length}</p>
    {checked.filter(r=>!r.correct).map((row,i)=>{
      const task = log.pack.events.find(e=>e.id===row.id);
      if (task?.kind!=="practice") return null;
      return <details key={i}><summary>{task.title ?? "Задание"} · {row.age} лет</summary>
        <p>{task.en}</p>
        <p>{task.options.find(o=>o.id===row.answer)?.en} → {task.options.find(o=>o.id===task.correct)?.en}</p>
        <p>{task.explanation}</p>
      </details>;
    })}
  </section>;
}

export function StoryTags({log}: {log: LearningLog}) {
  const tags = log.history.flatMap(({id, answer}) => {
    if (!answer || !log.pack.events.some(e => e.after?.id === id && e.after.answer === answer)) return [];
    const scene = log.pack.events.find(e => e.id === id);
    if (scene?.kind !== "meaning_choice") return [];
    const result = outcome(scene, answer);
    return [result.title ?? scene.title ?? result.ru];
  });
  return <section className="panel story-tags">
    <h3>Теги истории</h3>
    {tags.length ? <ul>{[...new Set(tags)].map(tag => <li key={tag}>{tag}</li>)}</ul>
      : <small>Здесь появятся решения, которые влияют на продолжение истории.</small>}
  </section>;
}
