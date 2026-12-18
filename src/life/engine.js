const cities = {
  Казань: ['study', 'Учёба и стажировки'],
  'Набережные Челны': ['work', 'Производство и работа'],
  Владивосток: ['hobby', 'Путешествия и увлечения'],
  Екатеринбург: ['work', 'Промышленность и проекты'],
  Томск: ['study', 'Университетская среда'],
  Калининград: ['people', 'Общественные инициативы']
};
const labels = {health:'Здоровье', happiness:'Счастье', knowledge:'Знания', support:'Поддержка', load:'Нагрузка', skill:'Опыт', money:'Запас'};
const focuses = {
  balance:['Баланс','Отдых и привычные дела',{load:-1,happiness:1}],
  study:['Учёба','Знания растут, нагрузка выше',{knowledge:3,load:1}],
  work:['Работа','Опыт и запас за счёт свободного времени',{skill:1,money:1,load:1,support:-1}],
  people:['Близкие','Поддержка и совместные дела',{support:3,happiness:1}],
  health:['Здоровье','Восстановление и снижение нагрузки',{health:3,load:-2}],
  hobby:['Увлечения','Больше радости и практики',{happiness:3,skill:1}]
};
const flagsRU = {friend:'Дружба',partner:'Партнёрство',child:'Родительство',car:'Машина',degree:'Диплом',job:'Работа',home:'Своё жильё',project:'Проект',lead:'Руководство',network:'Сеть мастерских'};
const byId = Object.fromEntries(events.map(e=>[e.id,e]));
const has = flag=>s.flags.includes(flag);
function fresh(city,level,seed,packages=[],baseEnabled=true) {
  return {city,level,seed,packages,baseEnabled,packageRecords:{},packageSeen:{},packageQueue:[],packageCurrent:null,age:5,month:0,focus:'balance',flags:[],seen:[],queue:[],history:[],study:[],
    stats:{health:85,happiness:70,knowledge:8,support:56,load:1,skill:0,money:3},plan:null,phase:'flow'};
}
function random(){
  s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;
  return s.seed/4294967296;
}
function note(title,text,changes=''){
  s.history.unshift({age:s.age,month:s.month??0,title,text,changes});
}
function apply(action){
  const changes=[];
  for(const [key,value] of Object.entries(action.effect||{})){
    const before=s.stats[key];
    const max=key==='load'?10:key==='money'?Infinity:100;
    s.stats[key]=Math.max(0,Math.min(max,before+value));
    const delta=s.stats[key]-before;
    if(delta) changes.push(labels[key]+' '+(delta>0?'+':'')+delta);
  }
  for(const flag of action.remove||[]){
    if(has(flag)&&flagsRU[flag]) changes.push('− '+flagsRU[flag]);
    s.flags=s.flags.filter(f=>f!==flag);
  }
  for(const flag of action.add||[]){
    if(!has(flag)){
      s.flags.push(flag);
      if(flagsRU[flag]) changes.push('+ '+flagsRU[flag]);
    }
  }
  if(action.schedule&&!s.seen.includes(action.schedule)&&!s.queue.some(x=>x.id===action.schedule)){
    s.queue.push({id:action.schedule,due:s.age+1});
    changes.push('Продолжение через год');
  }
  return changes.join(' · ');
}
function plans(){
  const p=s.stats;
  const ready=(condition,why)=>condition?'':why;
  const list=[
    ['club','Вступить в кружок',1,'Опыт и новые друзья',ready(!has('friend'),'Уже есть друг'),{add:['friend'],effect:{skill:2,support:5}}],
    ['degree','Получить образование',4,'Диплом и знания',ready(s.age>=16&&p.knowledge>=20&&!has('degree'),'С 16 лет · знания 20 · без диплома'),{add:['degree'],effect:{knowledge:12}}],
    ['job','Найти работу',1,'Стаж и запас каждый год',ready(s.age>=16&&!has('job'),'С 16 лет · без работы'),{add:['job'],effect:{skill:2}}],
    ['project','Открыть мастерскую',2,'Можно развивать своё дело',ready(s.age>=18&&!has('project')&&p.skill>=5&&p.money>=3,'С 18 лет · опыт 5 · запас 3 · без проекта'),{add:['project'],effect:{money:-3,load:2}}],
    ['lead','Возглавить команду',2,'Руководство и профессиональный опыт',ready(has('job')&&!has('lead')&&p.skill>=12&&(has('degree')||has('project')),'Работа · опыт 12 · диплом или проект · без руководящей роли'),{add:['lead'],effect:{skill:4,load:2}}],
    ['network','Открыть сеть мастерских',3,'Расширить дело на другие регионы',ready(!has('network')&&has('lead')&&has('project')&&p.support>=60&&p.money>=8,'Руководство · проект · поддержка 60 · запас 8 · первая сеть'),{add:['network'],effect:{money:-8,happiness:10}}],
    ['home','Купить жильё',2,'Собственный дом',ready(s.age>=18&&!has('home')&&p.money>=8,'С 18 лет · запас 8 · без жилья'),{add:['home'],effect:{money:-8,happiness:6}}],
    ['car','Приобрести машину',1,'Личный транспорт',ready(s.age>=18&&!has('car')&&p.money>=4,'С 18 лет · запас 4 · без машины'),{add:['car'],effect:{money:-4}}],
    ['meet','Знакомиться и встречаться',1,'По взаимному согласию начать отношения',ready(s.age>=18&&!has('partner')&&p.support>=40,'С 18 лет · поддержка 40 · без пары'),{add:['partner'],effect:{happiness:4}}],
    ['child','Обсудить пополнение в семье',2,'При согласии обоих стать родителями',ready(s.age>=20&&has('partner')&&!has('child')&&p.load<=6,'С 20 лет · партнёр · нагрузка до 6 · первый ребёнок'),{add:['child'],effect:{load:2,support:4}}]
  ];
  for(const city of Object.keys(cities)) if(city!==s.city) list.push(['move'+city,'Переехать · '+city,1,cities[city][1],ready(s.age>=18&&p.money>=2,'С 18 лет · запас 2'),{city,effect:{money:-2}}]);
  return list;
}
const months=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
function monthIndex(){return s.age*12+(s.month??0)}
function monthDay(index){
  return Math.floor(index/12)*365+[0,31,59,90,120,151,181,212,243,273,304,334][index%12];
}
function year(){
  s.age++;
  const annual={...focuses[s.focus][2]};
  if(has('job')) annual.money=(annual.money||0)+1;
  if(s.age>55) annual.health=(annual.health||0)-1;
  if(s.plan) annual.load=(annual.load||0)+1;
  if(s.stats.load>=7){
    annual.health=(annual.health||0)-3;
    annual.happiness=(annual.happiness||0)-2;
  }
  const changes=apply({effect:annual});
  if(changes) note(focuses[s.focus][0],s.stats.load>=7?'Высокая нагрузка. Выдели время на восстановление.':'',changes);
}
function settlePlan(){
  if(s.plan&&(s.plan.dueMonth??s.plan.due*12)<=monthIndex()){
    const plan=plans().find(p=>p[0]===s.plan.id);
    s.plan=null;
    if(!plan||plan[4]) note('План остановлен',plan?.[4]||'Условия изменились.');
    else {
      const action=plan[5];
      if(action.city) s.city=action.city;
      note('План выполнен',plan[1],apply(action));
    }
  }
}
function nextEvent(){
  const next=packagePending();
  if(next)return next;
  const pending=s.queue.find(x=>x.due<=s.age);
  if(pending){
    s.queue=s.queue.filter(x=>x!==pending);
    return byId[pending.id];
  }
  const pool=(s.baseEnabled===false||s.month!==0?[]:events).filter(e=>!e.scheduled&&!s.seen.includes(e.id)&&s.age>=e.age[0]&&s.age<=e.age[1]&&(e.requires||[]).every(has));
  const weights=pool.map(e=>(e.topic===s.focus?3:1)*(e.topic===cities[s.city][0]?1.7:1)*(e.requires?.length?5:1));
  for(const entry of packagePool()){pool.push(entry);weights.push(packageCore.weight(entry.event,packageBindingState(entry)));}
  let roll=random()*weights.reduce((a,b)=>a+b,0);
  return pool.find((_,i)=>(roll-=weights[i])<0);
}
function advance(){
  if(s.age>=85&&!s.queue.length&&!s.packageQueue?.length){s.phase='end';return}
  s.month=((s.month??0)+1)%12;
  if(s.month===0)year();
  settlePlan();
  const e=nextEvent();
  if(!e) return;
  if(e.model){packageStart(e.key);return}
  s.packageCurrent=null;
  s.seen.push(e.id);
  if(!e.choices){note(e.title,e.story+' '+e.result,apply(e));return}
  s.current=e.id;
  s.phase='choice';
  s.help=false;
  s.prefix=null;
  s.options=e.choices.map((c,i)=>({i,text:c.label||(s.level==='a'?c.a:c.b)}));
  if(e.blocks&&s.level==='a'){
    const race=e.id==='sch3';
    s.options=[];
    for(const [i,c] of e.choices.entries()){
      const subject=race?(i?'You':'I'):'I';
      const tail=race?'run first.':c.a.slice(7);
      for(const error of [false,true]){
        const prefix=subject+(race?' will':error?' wants':' want');
        const suffix=(race&&error?'to ':'')+tail;
        s.options.push({i,prefix,suffix,error,text:prefix+' '+suffix});
      }
    }
  }else if(s.level==='a') e.choices.forEach((c,i)=>{if(c.error)s.options.push({i,text:c.error,error:true})});
  for(let i=s.options.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [s.options[i],s.options[j]]=[s.options[j],s.options[i]];
  }
}
function answer(index){
  if(s.phase!=='choice')return;
  const e=byId[s.current], opt=s.options[index], c=e.choices[opt.i];
  const changes=apply(c);
  s.feedback={text:opt.text,correct:opt.error?c.a:'',result:c.result,changes};
  if(c.a)s.study.push({event:e.id,choice:c.id,target:e.target,help:s.help,...s.feedback});
  note(e.title,opt.text+' → '+c.result,changes);
  s.phase='result';
}
