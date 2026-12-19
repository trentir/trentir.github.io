const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM,VirtualConsole}=require('jsdom');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const fixtures=JSON.parse(require('node:child_process').execFileSync('python3',[
  '-c', 'import build,json; print(json.dumps(build.packages(["examples/school_life","experiments/hobbies_monthly_12"])))'
],{cwd:path.join(__dirname,'..'),encoding:'utf8'}));
function game(){
  const errors=[],vc=new VirtualConsole();
  vc.on('jsdomError',e=>errors.push(e.message));
  const dom=new JSDOM(html,{url:'https://languagochi.test/',runScripts:'dangerously',virtualConsole:vc});
  const w=dom.window;
  assert.deepEqual(Array.from(w.eval('localPackages'),p=>p.id),['experiments/sounds']);
  w.eval('localPackages').push(...structuredClone(fixtures));
  return {w,doc:w.document,evaluate:src=>w.eval(src),errors,close:()=>dom.window.close()};
}
test('only sounds appears in the menu and respects English level',()=>{
  const g=game();
  try{
    assert.equal(g.doc.querySelectorAll('[data-package]').length,1);
    const index=0;
    const good=g.doc.querySelector('[data-package="'+index+'"]');
    assert.equal(good.disabled,false);
    assert.equal(g.evaluate("localPackages[0].package"),"sounds");
    g.doc.querySelector('#level').value='b';g.evaluate('updatePackageSelection()');
    assert.equal(good.disabled,true);
    g.doc.querySelector('#level').value='a';g.evaluate('updatePackageSelection()');
    good.checked=true;g.evaluate('updatePackageSelection()');
    g.doc.querySelector('#base-package').checked=false;
    g.evaluate('begin();clearTimeout(timer)');
    assert.equal(g.evaluate('s.packages.length'),1);
    assert.equal(g.evaluate('s.baseEnabled'),false);
    assert.equal(g.errors.length,0);
  }finally{g.close()}
});
test('player action, language slots, correction, and scheduled continuation in real game',()=>{
  const g=game();
  try{
    g.evaluate("s=fresh('Казань','a',123,[localPackages.find(p=>p.id==='examples/school_life')],false);s.age=9;paused=true;render()");
    assert.equal(g.evaluate('packageActions().length'),1);
    g.evaluate('startPackageAction(0)');
    assert.match(g.doc.querySelector('.event-panel').textContent,/Can you come/);
    g.evaluate('choosePackageOption(0,0);choosePackageOption(1,1);packageSubmit()');
    assert.equal(g.evaluate('s.phase'),'result');
    assert.equal(g.evaluate('s.packageQueue.length'),1);
    assert.match(g.doc.querySelector('.event-panel').textContent,/без to/);
    g.evaluate("s.packageCurrent=null;s.phase='flow';advance();render()");
    assert.equal(g.evaluate('s.age'),9);
    assert.equal(g.evaluate('s.month'),1);
    assert.equal(g.evaluate("Object.values(s.packageRecords).includes('confirmed')"),true);
    assert.equal(g.evaluate('s.packageQueue.length'),0);
    assert.equal(g.evaluate('packageActions().length'),0);
    assert.match(g.doc.querySelector('.grid').textContent,/подтверждает запись/);
    assert.equal(g.errors.length,0);
  }finally{g.close()}
});
test('package ambient event shares stats and persists its selected package',()=>{
  const g=game();
  try{
    g.evaluate("s=fresh('Казань','a',123,[localPackages.find(p=>p.id==='examples/school_life')],false);s.age=9;paused=true;advance();render()");
    assert.equal(g.evaluate('s.packageCurrent.split(".").at(-1)'),'practice_time');
    const before=g.evaluate('s.stats.knowledge');
    g.evaluate("packageAnswer('study');render()");
    assert.equal(g.evaluate('s.stats.knowledge'),before+2);
    const saved=JSON.parse(g.w.localStorage.getItem('languagochi.standard.1'));
    assert.equal(saved.packages.length,1);
    assert.equal(saved.stats.knowledge,before+2);
    assert.equal(g.errors.length,0);
  }finally{g.close()}
});
test('unselected packages never appear; legacy save remains usable',()=>{
  const g=game();
  try{
    g.evaluate("s=fresh('Казань','a',123);delete s.packages;delete s.packageQueue;delete s.packageRecords;delete s.packageSeen;delete s.baseEnabled;paused=true;s.age=9;advance();render()");
    assert.equal(g.evaluate('packageModels().size'),0);
    assert.equal(g.evaluate('packageActions().length'),0);
    assert.equal(g.errors.length,0);
  }finally{g.close()}
});
test('December signup survives birthday and old saves start in January',()=>{
  const g=game();
  try{
    g.evaluate("s=fresh('Казань','a',98,[localPackages.find(p=>p.id==='examples/school_life')],false);s.age=11;s.month=11;paused=true;startPackageAction(0);packageAnswer(['can','come']);s.packageCurrent=null;s.phase='flow';advance()");
    assert.equal(g.evaluate('s.age'),12);
    assert.equal(g.evaluate('s.month'),0);
    assert.equal(g.evaluate("Object.values(s.packageRecords).includes('confirmed')"),true);
    assert.equal(g.evaluate('packageActions().length'),0);
    g.evaluate("s=fresh('Казань','a',98,[],false);delete s.month;advance()");
    assert.equal(g.evaluate('s.month'),1);
    assert.equal(g.evaluate('s.age'),5);
    g.evaluate('planAt(0);for(let i=0;i<11;i++)advance()');
    assert.equal(g.evaluate("has('friend')"),false);
    g.evaluate('advance()');
    assert.equal(g.evaluate("has('friend')"),true);
  }finally{g.close()}
});
test('monthly cooldown uses actual non-leap month lengths',()=>{
  const g=game();
  try{
    g.evaluate("s=fresh('Казань','a',98,[localPackages.find(p=>p.id==='examples/school_life')],false);s.age=9;paused=true;advance();packageAnswer('study');s.packageCurrent=null;s.phase='flow'");
    g.evaluate('for(let i=0;i<5;i++)advance()');
    assert.equal(g.evaluate('packagePool().length'),0);
    g.evaluate('advance()');
    assert.equal(g.evaluate("s.packageCurrent.endsWith('.practice_time')"),true);
  }finally{g.close()}
});
test('hobbies package gates activities by focus and cancels pending entries safely',()=>{
  const g=game();
  try{
    g.evaluate("s=fresh('Казань','a',17,[localPackages.find(p=>p.package==='hobbies_monthly_12')],false);s.age=8;paused=true");
    assert.equal(g.evaluate("packageModels().size"),12);
    assert.equal(g.evaluate("packageActions().length"),0);
    g.evaluate("advance();packageAnswer(['draw']);s.phase='flow';s.packageCurrent=null");
    assert.ok(g.evaluate("packageActions().some(a=>a.key.endsWith('.sketch_practice'))"));
    assert.ok(!g.evaluate("packageActions().some(a=>a.key.endsWith('.logic_practice'))"));
    g.evaluate("packageStart(packageActions().find(a=>a.key.endsWith('.switch_tables')).key);packageAnswer(['want','solve']);s.phase='flow';s.packageCurrent=null");
    assert.ok(g.evaluate("packageActions().some(a=>a.key.endsWith('.logic_practice'))"));
    g.evaluate("s.packageRecords[s.packages[0].id+'/logic_progress']='registered';s.packageQueue=[{key:[...packageModels().keys()].find(k=>k.endsWith('.logic_review')),dueMonth:monthIndex()}];s.age=18;packagePending()");
    assert.equal(g.evaluate("s.packageRecords[s.packages[0].id+'/logic_progress']"),'closed');
    assert.equal(g.errors.length,0);
  }finally{g.close()}
});
test('all twelve hobbies events are reachable in reproducible monthly simulations',()=>{
  const result=require('./simulate-package.cjs').simulate('planner/experiments/hobbies_monthly_12');
  assert.deepEqual(structuredClone(result),require('../planner/experiments/hobbies_monthly_12/simulation.json'));
  assert.equal(result.unseen.length+result.failures.length,0);
});

test('sounds: both childhood choices gate the correct later memory, including after reload',()=>{
  const g=game();
  try{
    for(const [index,now,later] of [[0,'whale','reunion'],[1,'chant','chorus']]){
      g.evaluate(`s=fresh('Казань','a',5,[localPackages.find(p=>p.package==='sounds')],false);
        paused=true;s.age=9;advance();render()`);
      assert.match(g.doc.querySelector('.dialogue small').textContent,/Учительница/);
      g.evaluate('togglePackageHint(0);togglePackageHint(0);choosePackageOption(0,'+index+')');
      assert.equal(g.evaluate('s.study[0].help'),true);
      assert.equal(g.doc.querySelector('.dialogue.player small').textContent,'Ты');
      assert.equal(g.doc.querySelectorAll('.dialogue').length,3);
      g.evaluate("s=JSON.parse(localStorage.getItem(storageKey));s.packageCurrent=null;s.phase='flow'");
      const available=()=>g.evaluate("packagePool().map(e=>e.event.event_id.split('.').at(-1)).join(',')");
      assert.equal(available(),now);
      g.evaluate("s.age=67");
      assert.equal(available(),later);
      g.evaluate('s.packageRecords={}');
      assert.equal(available(),'');
    }
    assert.equal(g.errors.length,0);
  }finally{g.close()}
});

test('sounds: December invitation, refusal, cancellation and closed records',()=>{
  const g=game();
  try{
    for(const [offer,child,age] of [['owl','hoot',11],['screen','shoes',16],['letter','answer',26],['tower','quiet',56]]){
      for(const path of ['accept','decline','cancel']){
        g.evaluate(`s=fresh('Казань','a',5,[localPackages.find(p=>p.package==='sounds')],false);
          paused=true;s.age=${age};s.month=11;packageStart('experiments/sounds/event.sounds.${offer}')`);
        const play=i=>g.evaluate(`{
          const e=packageModels().get(s.packageCurrent).event;
          const id=e.choices[${i}].choice_id;
          packageAnswer(e.learning?e.learning.answers.find(a=>a.choice_id===id&&a.resolution==='correct').selection:id);
          s.packageCurrent=null;s.phase='flow';
        }`);
        play(path==='decline'?1:0);
        if(path==='decline'){
          assert.equal(g.evaluate('s.packageQueue.length'),0);
          assert.equal(g.evaluate('Object.values(s.packageRecords)[0]'),'declined');
          continue;
        }
        assert.equal(g.evaluate('s.packageQueue.length'),1);
        if(path==='cancel')g.evaluate('s.age+=2');
        g.evaluate('advance()');
        assert.equal(g.evaluate('s.month'),0);
        assert.equal(g.evaluate('s.packageQueue.length'),0);
        if(path==='cancel'){
          assert.equal(g.evaluate('Object.values(s.packageRecords)[0]'),'cancelled');
        }else{
          assert.equal(g.evaluate('s.packageCurrent'),'experiments/sounds/event.sounds.'+child);
          play(1);
          assert.equal(g.evaluate('Object.values(s.packageRecords)[0]'),'done');
        }
      }
    }
    assert.equal(g.errors.length,0);
  }finally{g.close()}
});

test('sounds: two full lives in the base game, all four exercise modes and both endings',()=>{
  const g=game();
  try{
    for(const n of [0,1]){
      const report=g.evaluate(`(()=>{
        paused=true;
        const path=${n};
        s=fresh('Казань','a',17,[localPackages.find(p=>p.package==='sounds')],true);
        const modes=new Set();
        for(let ticks=0;ticks<1600&&s.phase!=='end';ticks++){
          if(s.phase==='flow'){
            const action=packageActions()[0];
            if(action) packageStart(action.key);
            else advance();
          }
          if(s.phase==='choice'){
            if(s.packageCurrent){
              const e=packageModels().get(s.packageCurrent).event,l=e.learning;
              const c=e.choices[path]||e.choices[0];
              if(l)modes.add(l.input_mode);
              packageAnswer(l?l.answers.find(a=>a.choice_id===c.choice_id&&a.resolution==='correct').selection:c.choice_id);
              if(s.phase!=='result')throw Error(e.event_id+' '+s.packageMessage);
            }else answer(0);
          }
          if(s.phase==='result'){s.packageCurrent=null;s.phase='flow'}
        }
        render();
        return {phase:s.phase,modes:modes.size,legacy:s.seen.some(k=>!k.includes('/')),seen:s.seen.join('|')};
      })()`);
      assert.equal(report.phase,'end');
      assert.equal(report.legacy,true);
      assert.equal(report.modes,4);
      assert.match(report.seen,n?/sounds\.chorus/:/sounds\.reunion/);
      assert.doesNotMatch(report.seen,n?/sounds\.reunion/:/sounds\.chorus/);
    }
    assert.equal(g.errors.length,0);
  }finally{g.close()}
});
