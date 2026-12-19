const root=document.querySelector('#root'), storageKey='languagochi.standard.1';
let s, timer, panel='', paused=false, saved=true;
try{s=JSON.parse(localStorage.getItem(storageKey))}catch{saved=false}
function save(){
  try{localStorage.setItem(storageKey,JSON.stringify(s))}catch{saved=false}
}
function button(text,action,style=''){
  return '<button class="'+style+'" onclick="'+action+'">'+text+'</button>';
}
function esc(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function packageSelectionPage(){
  return '<h3>Пакеты событий</h3><div class="package-list"><label class="package-option"><input id="base-package" type="checkbox" checked><span><b>Базовая жизнь</b><small>'+events.length+' событий · оба уровня</small></span></label>'+
  localPackages.map((p,i)=>'<label class="package-option'+(p.available?'':' unavailable')+'"><input type="checkbox" data-package="'+i+'" '+(p.available?'':'disabled')+' onchange="updatePackageSelection(this)"><span><b>'+esc(p.title||p.package||p.name)+'</b><small>'+esc(p.name)+' · '+esc(p.level==='b1_b2'?'B1–B2':p.level==='a1_a2'?'A1–A2':'')+' · '+esc(p.count??0)+' событий</small>'+(p.available?'':'<small class="package-error">'+esc(p.reason)+'</small>')+'</span></label>').join('')+
  '</div><p class="muted" id="package-status"></p>';
}
function updatePackageSelection(changed){
  const level=document.querySelector('#level').value;
  const inputs=[...document.querySelectorAll('[data-package]')];
  if(changed?.checked){
    const p=localPackages[Number(changed.dataset.package)];
    for(const input of inputs)if(input!==changed&&localPackages[Number(input.dataset.package)].package===p.package)input.checked=false;
  }
  for(const input of inputs){
    const p=localPackages[Number(input.dataset.package)];
    input.disabled=!p.available||p.level!==(level==='a'?'a1_a2':'b1_b2');
    if(input.disabled)input.checked=false;
  }
  const status=document.querySelector('#package-status');
  if(status)status.textContent='Выбрано дополнительных пакетов: '+inputs.filter(x=>x.checked).length+'. Пакеты должны соответствовать уровню английского. Для каждого пакета можно выбрать один вариант.';
}
function startPage(){
  return `<div class="start"><section class="hero"><div><p>Современная Россия</p><h1>Как сложится<br>твоя жизнь?</h1>
  <p>Выбирай, чему уделять время, строй планы и договаривайся с людьми на английском.</p></div>${art()}</section>
  <section><div class="row"><label>Родной город<select id="city">${Object.keys(cities).map(c=>'<option>'+c+'</option>').join('')}</select></label>
  <label>Английский<select id="level" onchange="updatePackageSelection()"><option value="a">A1–A2</option><option value="b">B1–B2</option></select></label></div>
  ${packageSelectionPage()}
  <div class="stack">${button('Начать жизнь →','begin()','primary')}</div>
  <small>Год проходит автоматически. Во время выбора и планирования время остановится.</small></section></div>`;
}
function begin(){
  const selected=[...document.querySelectorAll('[data-package]:checked:not(:disabled)')].map(x=>localPackages[Number(x.dataset.package)]);
  const base=document.querySelector('#base-package').checked;
  if(!base&&!selected.length){document.querySelector('#package-status').textContent='Выбери хотя бы один пакет.';return}
  s=fresh(document.querySelector('#city').value,document.querySelector('#level').value,Date.now()>>>0,selected,base);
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
    if(reason||s.plan||monthIndex()+duration*12>85*12)return;
    s.plan={id,name,due:s.age+duration,dueMonth:monthIndex()+duration*12};
    note('Новый план',name+' · '+months[s.plan.dueMonth%12]+', '+s.plan.due+' лет');
  }
  panel='';render();
}
function management(){
  if(panel==='package-actions'){
    const list=packageActions();
    return '<h2>Действия пакетов</h2><div class="stack">'+(list.length?list.map((e,i)=>button(esc(packageTitle(e))+'<small>'+esc(e.pack.package)+'</small>','startPackageAction('+i+')')).join(''):'<p>Сейчас нет доступных действий.</p>')+'</div>';
  }
  if(panel==='focus')return '<h2>Фокус года</h2><div class="stack">'+Object.entries(focuses).filter(([k])=>k!=='work'||s.age>=16).map(([k,v])=>button(v[0]+'<small>'+v[1]+'</small>',"focusOn('"+k+"')",s.focus===k?'gold':'')).join('')+'</div>';
  if(panel==='plans')return '<h2>Планы</h2>'+(s.plan?'<p>'+s.plan.name+' · до '+s.plan.due+' лет</p>'+button('Отменить план','planAt(-1)'):'<p>Один активный план добавляет единицу нагрузки за год.</p><div class="stack">'+plans().map((p,i)=>'<button '+(p[4]||monthIndex()+12*p[2]>85*12?'disabled':'')+' onclick="planAt('+i+')">'+p[1]+' · '+p[2]+' г.<small>'+(monthIndex()+12*p[2]>85*12?'За пределами партии':p[4]||p[3])+'</small></button>').join('')+'</div>');
}
function startPackageAction(i){
  const entry=packageActions()[i];if(!entry)return;
  panel='';packageStart(entry.key);render();
}
function choosePackageOption(slot,i){
  const l=packageModels().get(s.packageCurrent)?.event.learning;
  if(!l)return;
  const options=l.input.slots?l.input.slots[slot].options:l.input.options;
  const option=options[i];
  if(l.input_mode==='ready_replies'){packageAnswer([option.id]);render();return}
  s.packageSelection[slot]=option?.id||'';
  s.packageMessage='';render();
}
function choosePackageChunk(i){
  const l=packageModels().get(s.packageCurrent).event.learning;
  const id=l.input.chunks[i].id;
  if(!s.packageSelection.includes(id)&&s.packageSelection.length<l.input.max_chunks)s.packageSelection.push(id);
  s.packageMessage='';render();
}
function removePackageChunk(i){s.packageSelection.splice(i,1);s.packageMessage='';render()}
function packageSubmit(){
  packageAnswer(s.packageSelection);render();
}
function dialogue(label,line,player=false){
  return '<div class="reply dialogue'+(player?' player':'')+'"><small>'+esc(label)+'</small>'+esc(line)+'</div>';
}
function packageScene(entry){
  const e=entry.event,l=e.learning;
  let html='<small>'+s.age+' лет · '+esc(s.city)+' · '+esc(entry.pack.package)+'</small><h2>'+esc(packageTitle(entry))+'</h2><p>'+esc(e.presentation.context_ru)+'</p>';
  const speaker=entry.pack.speakers?.[e.event_id.split('.').at(-1)]||'Собеседник';
  if(e.presentation.prompt_en)html+=dialogue(speaker,e.presentation.prompt_en);
  if(s.phase==='result'){
    const f=s.feedback;
    if(f.text)html+=dialogue(l?'Ты':'Твой выбор',f.text,true);
    if(f.listener)html+=dialogue(speaker,f.listener);
    html+='<p>'+esc(f.result)+'</p><p class="muted">'+esc(f.changes)+'</p>';
    if(f.correct)html+='<div class="tip"><b>'+esc(f.correct)+'</b><p>'+esc(f.explanation)+'</p></div>';
    return html+button('Дальше →',"s.packageCurrent=null;s.phase='flow';render()",'gold');
  }
  if(!l){
    const allowed=packageChoices(entry,packageBindingState(entry));
    html+='<div class="stack">'+allowed.map((c)=>button(esc(c.intent_ru),'packageAnswer(packageModels().get(s.packageCurrent).event.choices['+e.choices.indexOf(c)+'].choice_id);render()')).join('')+'</div>';
  }else if(l.input_mode==='ready_replies'){
    html+='<div class="stack">'+l.input.options.map((o,i)=>button(esc(o.text_en),'choosePackageOption(0,'+i+')')).join('')+'</div>';
  }else if(l.input_mode==='chunk_builder'){
    html+='<div class="package-phrase">'+(s.packageSelection.length?s.packageSelection.map((id,i)=>button(esc(l.input.chunks.find(x=>x.id===id).text_en),'removePackageChunk('+i+')','gold')).join(''):'<small>Собери реплику</small>')+'</div><div class="package-phrase">'+l.input.chunks.map((o,i)=>'<button '+(s.packageSelection.includes(o.id)||s.packageSelection.length>=l.input.max_chunks?'disabled':'')+' onclick="choosePackageChunk('+i+')">'+esc(o.text_en)+'</button>').join('')+'</div><button class="primary" '+(!s.packageSelection.length?'disabled':'')+' onclick="packageSubmit()">Отправить</button>';
  }else{
    const slots=l.input.slots||[{id:'gap',options:l.input.options}];let i=0;
    html+='<div class="package-phrase">'+l.input.template_en.split(/(\{[^{}]+\})/).map(part=>{
      if(!part.startsWith('{'))return esc(part);
      const idx=i++,slot=slots[idx];
      return '<select aria-label="'+esc(slot.id)+'" onchange="choosePackageOption('+idx+',Number(this.value))"><option value="-1">___</option>'+slot.options.map((o,j)=>'<option value="'+j+'" '+(s.packageSelection[idx]===o.id?'selected':'')+'>'+esc(o.text_en)+'</option>').join('')+'</select>';
    }).join(' ')+'</div><button class="primary" '+(!slots.every((_,i)=>s.packageSelection[i])?'disabled':'')+' onclick="packageSubmit()">Отправить</button>';
  }
  if(l?.hints.length){
    html+='<div class="package-phrase">'+l.hints.map((h,i)=>button(h.type==='grammar'?'Грамматика':'Смысл','togglePackageHint('+i+')')).join('')+'</div>';
    html+=s.packageHint.map(i=>'<div class="tip">'+esc((l.level==='b1_b2'?l.hints[i].text_en:l.hints[i].text_ru)||l.hints[i].text_ru)+'</div>').join('');
  }
  if(s.packageMessage)html+='<div class="tip">'+esc(s.packageMessage)+'</div>';
  return html;
}
function togglePackageHint(i){
  s.packageUsedHint=true;
  s.packageHint=s.packageHint.includes(i)?s.packageHint.filter(x=>x!==i):[...s.packageHint,i];
  render();
}
function scene(){
  const e=byId[s.current];
  if(s.phase==='end')return '<h2>Твоя история</h2><p>Событий за жизнь — '+s.seen.length+'. Диалогов — '+s.study.length+'. Исправлений — '+s.study.filter(x=>x.correct).length+'.</p>'+button('Новая жизнь','reset()','gold');
  if(s.phase==='flow')return '<h2>'+s.city+' · '+s.age+' лет · '+months[s.month??0]+'</h2><div class="row">'+button(paused?'Продолжить':'Пауза','paused=!paused;render()','primary')+button('Следующий месяц →','advance();render()')+'</div>';
  if(s.packageCurrent){
    const entry=packageModels().get(s.packageCurrent);
    if(entry)return packageScene(entry);
  }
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
  return '<aside><div class="row"><h3>Состояние</h3><b>'+s.age+' лет · '+months[s.month??0]+'</b></div>'+
    Object.keys(labels).slice(0,4).map(k=>'<div class="row">'+labels[k]+'<b>'+s.stats[k]+'</b></div><progress max="100" value="'+s.stats[k]+'"></progress>').join('')+
    '<p>Запас '+s.stats.money+' · Опыт '+s.stats.skill+'<br>Нагрузка '+s.stats.load+'/10</p>'+
    s.flags.filter(f=>flagsRU[f]).map(f=>'<span class="tag">'+flagsRU[f]+'</span>').join('')+
    '<div class="stack">'+(s.age>6?button('Фокус · '+focuses[s.focus][0],"toggle('focus')"):'')+(s.phase==='flow'?button(s.plan?s.plan.name+' · до '+s.plan.due+' лет':'Выбрать план',"toggle('plans')",'primary'):'')+'</div>'+
    (s.phase==='flow'&&activePackages().length?'<div class="stack">'+button('Действия пакетов · '+packageActions().length,"toggle('package-actions')")+'</div>':'')+
    (activePackages().length?'<div><small>Пакеты в партии</small><br>'+activePackages().map(p=>'<span class="tag">'+esc(p.title||p.package)+'</span>').join('')+'</div>':'')+
    '<small>'+s.city+' · '+(s.level==='a'?'A1–A2':'B1–B2')+'</small></aside>';
}
function render(){
  clearTimeout(timer);
  save();
  const header='<header><strong>Languagochi</strong>'+(s?button('Начать заново','reset()'):'')+'</header>'+(saved?'':'<p>Браузер ограничил сохранение. Прогресс доступен в этой вкладке.</p>');
  if(!s){root.innerHTML=header+startPage();updatePackageSelection();return}
  const history=s.history.map(x=>'<article><small>'+x.age+' лет'+(x.month==null?'':' · '+months[x.month])+'</small> <b>'+esc(x.title)+'</b><p>'+esc(x.text)+'</p><small>'+esc(x.changes)+'</small></article>').join('');
  const review=s.study.slice().reverse().map(x=>'<article>'+esc(x.text)+(x.correct?' → '+esc(x.correct):'')+'<p>'+esc(x.rule||byId[x.event]?.rule||'')+'</p></article>').join('');
  root.innerHTML=header+'<div class="grid"><div><section class="event-panel">'+(panel?button('← Назад',"toggle('')")+management():scene())+'</section><section><h3>Лента жизни</h3>'+history+'</section></div><div>'+statusCard()+'<aside><h3>Мои реплики · '+s.study.length+'</h3>'+(review||'Здесь появятся твои диалоги.')+'</aside></div></div>';
  if(!panel&&!paused&&s.phase==='flow')timer=setTimeout(()=>{advance();render()},400);
}
render();
