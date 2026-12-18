#!/usr/bin/env node
// Exercise the real monthly game with the selected package and no legacy events.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const core=require('../src/event-preview/core.js');
const read=f=>fs.readFileSync(f,'utf8');
function simulate(dir,count=48){
  const plan=JSON.parse(read(path.join(dir,'plan.json')));
  const folder=fs.existsSync(path.join(dir,'results'))?path.join(dir,'results'):dir;
  const pack={id:'simulation',package:plan.package,plan,
    events:Object.keys(plan.events).map(k=>core.parse(read(path.join(folder,k+'.json'))))};
  const context=vm.createContext({EventPreviewCore:core,events:[],pack,count});
  const code=['engine.js','packages.js'].map(f=>read(path.join(__dirname,'../src/life',f))).join('\n');
  // Content stays in the data object, never interpolated into executable code.
  return vm.runInContext(code+'\nlet s; ('+play.toString()+')()',context,{timeout:30000});
}
function play(){
  const seen={}, outcomes={}, failures=[], cancelled=[];
  for(let i=0;i<count;i++){
    s=fresh('Казань','a',i+1,[pack],false);
    s.level=pack.plan.level==='a1_a2'?'a':'b';
    if(i%3===0)s.focus='study';
    if(!focuses[s.focus])s.focus='balance';
    let seed=(i+1)*7919;
    const pick=list=>list[(seed=(Math.imul(seed,1103515245)+12345)>>>0)%list.length];
    for(let step=0;step<1000&&s.phase!=='end';step++){
      if(s.phase==='flow'){
        const actions=packageActions();
        if(actions.length&&pick([true,true,false]))packageStart(pick(actions).key);
        else advance();
      }
      if(s.phase==='choice'){
        const entry=packageModels().get(s.packageCurrent),e=entry.event;
        const choice=pick(packageChoices(entry,packageBindingState(entry)));
        const answer=e.learning?pick(e.learning.answers.filter(a=>a.choice_id===choice.choice_id&&a.resolution==='correct'))?.selection:choice.choice_id;
        packageAnswer(answer);
        if(s.phase!=='result'){
          failures.push({run:i,event:e.event_id,reason:s.packageMessage});break;
        }
      }
      if(s.phase==='result'){s.packageCurrent=null;s.phase='flow'}
    }
    for(const key of new Set(s.seen)){
      const id=key.split('.').at(-1);
      seen[id]=(seen[id]||0)+1;
    }
    for(const [key,value] of Object.entries(s.packageRecords)){
      const name=key.split('/').at(-1)+'='+JSON.stringify(value);
      outcomes[name]=(outcomes[name]||0)+1;
    }
    for(const item of s.history)if(item.text.startsWith('Продолжение отменено'))cancelled.push({run:i,title:item.title});
  }
  return {runs:count,seen,unseen:Object.keys(pack.plan.events).filter(k=>!seen[k]),outcomes,failures,cancelled};
}
module.exports={simulate};
if(require.main===module)console.log(JSON.stringify(simulate(process.argv[2]),null,2));
