const root=document.querySelector('#root'), storageKey='languagochi.standard.1';
let s, timer, panel='', paused=false, saved=true;
try{s=JSON.parse(localStorage.getItem(storageKey))}catch{saved=false}
function save(){
  try{localStorage.setItem(storageKey,JSON.stringify(s))}catch{saved=false}
}
function button(text,action,style=''){
  return '<button class="'+style+'" onclick="'+action+'">'+text+'</button>';
}
function startPage(){
  return `<div class="start"><section class="hero"><div><p>Современная Россия</p><h1>Как сложится<br>твоя жизнь?</h1>
  <p>Выбирай, чему уделять время, строй планы и договаривайся с людьми на английском.</p></div>${art()}</section>
  <section><div class="row"><label>Родной город<select id="city">${Object.keys(cities).map(c=>'<option>'+c+'</option>').join('')}</select></label>
  <label>Английский<select id="level"><option value="a">A1–A2</option><option value="b">B1–B2</option></select></label></div>
  <div class="stack">${button('Начать жизнь →','begin()','primary')}</div>
  <small>Год проходит автоматически. Во время выбора и планирования время остановится.</small></section></div>`;
}
function begin(){
  s=fresh(document.querySelector('#city').value,document.querySelector('#level').value,Date.now()>>>0);
  note('Детство',s.city+' · Тебе пять лет. Впереди первый школьный год.');
  paused=false;panel='';render();
}
function reset(){
  if(confirm('Начать новую жизнь? Текущая история будет заменена.')){s=null;panel='';render()}
}
function toggle(name){panel=panel===name?'':name;render()}
function focusOn(key){s.focus=key;panel='';render()}
function planAt(index){
  if(index<0){note('План отменён',s.plan.name);s.plan=null}
  else{
    const [id,name,duration,,reason]=plans()[index];
    if(reason||s.plan)return;
    s.plan={id,name,due:s.age+duration};
    note('Новый план',name+' · срок к возрасту '+s.plan.due);
  }
  panel='';render();
}
function management(){
  if(panel==='focus')return '<h2>Фокус года</h2><div class="stack">'+Object.entries(focuses).filter(([k])=>k!=='work'||s.age>=16).map(([k,v])=>button(v[0]+'<small>'+v[1]+'</small>',"focusOn('"+k+"')",s.focus===k?'gold':'')).join('')+'</div>';
  if(panel==='plans')return '<h2>Планы</h2>'+(s.plan?'<p>'+s.plan.name+' · до '+s.plan.due+' лет</p>'+button('Отменить план','planAt(-1)'):'<p>Один активный план добавляет единицу нагрузки за год.</p><div class="stack">'+plans().map((p,i)=>'<button '+(p[4]||s.age+p[2]>85?'disabled':'')+' onclick="planAt('+i+')">'+p[1]+' · '+p[2]+' г.<small>'+(s.age+p[2]>85?'За пределами партии':p[4]||p[3])+'</small></button>').join('')+'</div>');
}
function scene(){
  const e=byId[s.current];
  if(s.phase==='end')return '<h2>Твоя история</h2><p>Событий за жизнь — '+s.seen.length+'. Диалогов — '+s.study.length+'. Исправлений — '+s.study.filter(x=>x.correct).length+'.</p>'+button('Новая жизнь','reset()','gold');
  if(s.phase==='flow')return '<h2>'+s.city+' · '+s.age+' лет</h2><div class="row">'+button(paused?'Продолжить':'Пауза','paused=!paused;render()','primary')+button('Следующий год →','advance();render()')+'</div>';
  let html='<small>'+s.age+' лет · '+s.city+'</small><h2>'+e.title+'</h2><p>'+e.story+'</p>';
  if(s.phase==='choice'){
    if(s.options[0].prefix){
      const starts=[...new Set(s.options.map(o=>o.prefix))];
      html+='<small>Собери ответ</small><div class="stack">'+starts.map((prefix,i)=>button(prefix,'s.prefix='+i+';render()',s.prefix===i?'gold':'')).join('')+'</div>';
      if(s.prefix!==null)html+='<div class="stack">'+s.options.map((o,i)=>o.prefix===starts[s.prefix]?button(o.suffix,'answer('+i+');render()'):'').join('')+'</div>';
    }else{
      html+='<div class="stack">'+s.options.map((o,i)=>button(o.text,'answer('+i+');render()')).join('')+'</div>';
    }
    if(e.hint)html+=s.help?'<div class="tip">'+e.hint+'</div>':button('Подсказка','s.help=true;render()');
  }else{
    const f=s.feedback;
    html+='<div class="reply">'+f.text+'</div><p>'+f.result+'</p><p class="muted">'+f.changes+'</p>';
    if(f.correct)html+='<div class="tip">Try this instead<br><b>'+f.correct+'</b></div>';
    if(e.rule)html+='<p>'+e.rule+'</p>';
    html+=button('Дальше →',"s.phase='flow';render()",'gold');
  }
  return html;
}
function statusCard(){
  return '<aside><div class="row"><h3>Состояние</h3><b>'+s.age+' лет</b></div>'+
    Object.keys(labels).slice(0,4).map(k=>'<div class="row">'+labels[k]+'<b>'+s.stats[k]+'</b></div><progress max="100" value="'+s.stats[k]+'"></progress>').join('')+
    '<p>Запас '+s.stats.money+' · Опыт '+s.stats.skill+'<br>Нагрузка '+s.stats.load+'/10</p>'+
    s.flags.filter(f=>flagsRU[f]).map(f=>'<span class="tag">'+flagsRU[f]+'</span>').join('')+
    '<div class="stack">'+(s.age>6?button('Фокус · '+focuses[s.focus][0],"toggle('focus')"):'')+(s.phase==='flow'?button(s.plan?s.plan.name+' · до '+s.plan.due+' лет':'Выбрать план',"toggle('plans')",'primary'):'')+'</div>'+
    '<small>'+s.city+' · '+(s.level==='a'?'A1–A2':'B1–B2')+'</small></aside>';
}
function render(){
  clearTimeout(timer);
  save();
  const header='<header><strong>Languagochi</strong>'+(s?button('Начать заново','reset()'):'')+'</header>'+(saved?'':'<p>Браузер ограничил сохранение. Прогресс доступен в этой вкладке.</p>');
  if(!s){root.innerHTML=header+startPage();return}
  const history=s.history.map(x=>'<article><small>'+x.age+' лет</small> <b>'+x.title+'</b><p>'+x.text+'</p><small>'+x.changes+'</small></article>').join('');
  const review=s.study.slice().reverse().map(x=>'<article>'+x.text+(x.correct?' → '+x.correct:'')+'<p>'+byId[x.event].rule+'</p></article>').join('');
  root.innerHTML=header+'<div class="grid"><div><section class="event-panel">'+(panel?button('← Назад',"toggle('')")+management():scene())+'</section><section><h3>Лента жизни</h3>'+history+'</section></div><div>'+statusCard()+'<aside><h3>Мои реплики · '+s.study.length+'</h3>'+(review||'Здесь появятся твои диалоги.')+'</aside></div></div>';
  if(!panel&&!paused&&s.phase==='flow')timer=setTimeout(()=>{advance();render()},3200);
}
render();
