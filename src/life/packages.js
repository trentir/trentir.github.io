// Adapter between planner_v1 packages and the monthly life simulation.
const packageCore=EventPreviewCore;
const packageStats={'stat.health':'health','stat.wellbeing':'happiness','stat.knowledge':'knowledge','stat.support':'support'};
let packageCache=null,packageCacheSource=null;
function activePackages(){
  return s?.packages||[];
}
function packageModels(){
  const source=activePackages();
  if(packageCacheSource===source)return packageCache;
  packageCacheSource=source;
  packageCache=new Map();
  for(const p of source){
    for(const e of p.events){
      const model=packageCore.readEvent(JSON.stringify(e),JSON.stringify(p.plan));
      if(!model.check.errors.length)packageCache.set(p.id+'/'+e.event_id,{key:p.id+'/'+e.event_id,pack:p,model,event:e});
    }
  }
  return packageCache;
}
function packageStateKey(entry,id,d){
  // The prototype has one record of each entity per package; distinct local
  // bindings in the same scene are kept separate.
  const duplicates=[...entry.model.bindings.values()].filter(x=>x.entity===d.entity).length>1;
  return entry.pack.id+'/'+d.entity+(duplicates?'/'+id:'');
}
function packageInitial(entry,id,d){
  if(Object.hasOwn(entry.pack.plan.extensions||{},d.entity))return d.initial;
  switch(d.entity){
    case 'education_record':return s.age>=7&&s.age<=17?{type:'school_general',status:'enrolled'}:has('degree')?{type:'higher',status:'completed'}:null;
    case 'work_engagement':return has('job')?{status:'active'}:null;
    case 'relationship_contact':return has('friend')?'active':null;
    case 'relationship_closeness':return has('friend')?'familiar':null;
    case 'relationship_kind':return has('friend')?'friendship':null;
    case 'relationship_role':return has('friend')?'peer':null;
    case 'skill_level':return s.stats.skill>=15?'working':s.stats.skill>0?'basic':'none';
    case 'asset_kind':return has('home')?'housing':has('car')?'vehicle':null;
    case 'asset_condition':return has('car')||has('home')?'usable':null;
    case 'asset_use':return has('home')?'home':has('car')?'transport':null;
    case 'asset_right_kind':return has('car')||has('home')?'sole_owner':null;
    case 'asset_right_status':return has('car')||has('home')?'active':null;
    default:return null;
  }
}
function packageBindingState(entry){
  const values={};
  for(const [id,d] of entry.model.bindings){
    const entity=d.entity,key=packageStateKey(entry,id,d);
    let value;
    if(packageStats[entity])value=s.stats[packageStats[entity]];
    else if(entity==='age')value=s.age;
    else if(entity==='life_stage')value=s.age<=12?'childhood':s.age<=17?'adolescence':s.age<=29?'early_adulthood':s.age<=59?'adulthood':'later_life';
    else if(entity==='life_status')value='alive';
    else if(entity==='location_id')value=s.city;
    else if(entity==='load_band')value=s.stats.load<=2?'light':s.stats.load<=5?'sustainable':s.stats.load<=7?'high':'overloaded';
    else if(Object.hasOwn(s.packageRecords||{},key))value=s.packageRecords[key];
    else value=packageInitial(entry,id,d);
    values[id]=value;
  }
  return values;
}
function packageChoices(entry,state){
  const e=entry.event;
  return (e.choices||[e]).filter(c=>{
    const outcomes=packageCore.options(e,state,c.choice_id);
    return outcomes.length&&outcomes.every(o=>{
      try{packageCore.apply(entry.model,state,o);return true}catch{return false}
    });
  });
}
function packageAvailable(entry){
  const e=entry.event,log=s.packageSeen?.[entry.key];
  const last=s.packageSeenMonth?.[entry.key]??(log==null?null:log*12);
  if(last!=null&&(e.repeat.kind!=='repeatable'||monthDay(monthIndex())-monthDay(last)<e.repeat.cooldown_days))return false;
  const state=packageBindingState(entry);
  if(e.repeat.kind==='once_per_subject'&& !e.bindings.some(b=>b.entity===e.repeat.subject&&state[b.id]!=null))return false;
  return packageCore.available(e,state,s.age)&&packageChoices(entry,state).length>0;
}
function packageActions(){
  return [...packageModels().values()].filter(e=>e.event.origin==='player_initiated'&&packageAvailable(e));
}
function packageTitle(entry){
  return entry.pack.plan.events[entry.event.event_id.split('.').at(-1)]?.purpose||entry.event.event_id;
}
function packageStart(key){
  const entry=packageModels().get(key);
  if(!entry||!packageAvailable(entry))return false;
  s.packageCurrent=key;
  s.packageSelection=[];
  s.packageHint=[];
  s.packageUsedHint=false;
  s.packageMessage='';
  if(entry.event.interaction==='automatic'){
    packageAnswer(null);
    if(s.phase==='result'){s.phase='flow';s.packageCurrent=null}
  }else s.phase='choice';
  return true;
}
function packageAnswer(selection){
  const entry=packageModels().get(s.packageCurrent);
  if(!entry)return;
  const state=packageBindingState(entry),e=entry.event,l=e.learning;
  try{
    if(!packageAvailable(entry))throw Error('Событие больше недоступно.');
    const answer=l?.answers.find(a=>JSON.stringify(a.selection)===JSON.stringify(selection));
    if((!l||answer&&answer.choice_id!==null)&&e.choices&&!packageChoices(entry,state).some(c=>c.choice_id===(l?answer.choice_id:selection)))throw Error('Это намерение сейчас недоступно. Попробуй другой ответ.');
    const result=packageCore.play(entry.model,state,s.age,selection,random);
    if(result.feedback){s.packageMessage=result.feedback;return}
    const changes=[];
    s.packageRecords??={};s.packageSeen??={};s.packageQueue??=[];
    for(const [id,d] of entry.model.bindings){
      const after=result.state[id],before=state[id];
      if(JSON.stringify(before)===JSON.stringify(after))continue;
      if(packageStats[d.entity]){
        const key=packageStats[d.entity];s.stats[key]=after;
        const delta=after-before;changes.push(labels[key]+' '+(delta>0?'+':'')+delta);
      }else{
        s.packageRecords[packageStateKey(entry,id,d)]=after;
        if(!Object.hasOwn(entry.pack.plan.extensions||{},d.entity))changes.push(d.entity+' → '+(typeof after==='object'?JSON.stringify(after):after));
      }
    }
    for(const link of result.links){
      const target=entry.pack.id+'/'+link.event_id;
      if(packageModels().has(target)&&!s.packageQueue.some(x=>x.key===target)){
        s.packageQueue.push({key:target,dueMonth:monthIndex()+1});
        changes.push('Продолжение через месяц');
      }
    }
    s.packageSeen[entry.key]=s.age;
    s.packageSeenMonth??={};s.packageSeenMonth[entry.key]=monthIndex();
    s.seen.push(entry.key);
    const a=result.answer,o=result.outcome;
    const text=l?packageCore.phrase(l,selection):e.choices?.find(c=>c.choice_id===selection)?.intent_ru||'';
    const feedback={text,correct:a?.correction_en||'',explanation:a?.explanation_ru||a?.explanation_en||'',listener:o.listener_en||'',result:o.result_ru,changes:changes.join(' · ')};
    s.feedback=feedback;
    if(l)s.study.push({event:entry.key,choice:a.choice_id,target:l.target,help:!!(s.packageUsedHint||s.packageHint.length),rule:feedback.explanation,...feedback});
    note(packageTitle(entry),[text,o.result_ru].filter(Boolean).join(' → '),feedback.changes);
    s.packageMessage='';s.phase='result';
  }catch(err){
    s.packageMessage=err.message;
    if(e.interaction==='automatic'){note(packageTitle(entry),'Событие пропущено: '+err.message);s.packageCurrent=null;s.phase='flow'}
  }
}
function packagePending(){
  s.packageQueue??=[];
  for(const queued of s.packageQueue.slice()){
    if((queued.dueMonth??queued.due*12)>monthIndex())continue;
    s.packageQueue=s.packageQueue.filter(x=>x!==queued);
    const entry=packageModels().get(queued.key);
    if(entry&&packageAvailable(entry))return entry;
    if(entry){
      const cancel=entry.event.on_cancel;
      let changes='';
      if(cancel&&packageBindingState(entry)[cancel.binding]===cancel.from){
        const d=entry.model.bindings.get(cancel.binding);
        s.packageRecords[packageStateKey(entry,cancel.binding,d)]=cancel.to;
        changes=d.entity+' → '+cancel.to;
      }
      note(packageTitle(entry),'Продолжение отменено: условия изменились.',changes);
    }
  }
}
function packagePool(){
  return [...packageModels().values()].filter(e=>e.event.origin==='ambient'&&packageAvailable(e));
}
