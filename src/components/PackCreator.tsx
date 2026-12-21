import {useState} from "react";

export function PackCreator(){
  const [submitted,setSubmitted]=useState(false);
  const [level,setLevel]=useState("A1–A2");
  const [count,setCount]=useState(5);
  return <form className="pack-creator" onSubmit={event=>{
    event.preventDefault();
    setSubmitted(true);
  }}>
    <label>Название набора<input maxLength={70} placeholder="Первая поездка за границу"/></label>
    <label>Какие ситуации добавить?<textarea rows={3} maxLength={2000}
      placeholder="Заказ в кафе, поиск вокзала и разговор с попутчиком"/></label>
    <div>
      <fieldset><legend>Уровень английского</legend>
        <div className="pack-stepper">{["A1–A2","B1–B2"].map(value=>
          <button key={value} type="button" aria-pressed={level===value} onClick={()=>setLevel(value)}>{value}</button>
        )}</div>
      </fieldset>
      <fieldset><legend>Количество событий</legend>
        <div className="pack-stepper">
          <button type="button" aria-label="Уменьшить количество событий" disabled={count<=1} onClick={()=>setCount(count-1)}>−</button>
          <output>{count}</output>
          <button type="button" aria-label="Увеличить количество событий" disabled={count>=400} onClick={()=>setCount(count+1)}>+</button>
        </div>
      </fieldset>
    </div>
    <button type="submit">Создать пакет</button>
    {submitted&&<p role="status">В демоверсии создание наборов недоступно.</p>}
  </form>;
}
