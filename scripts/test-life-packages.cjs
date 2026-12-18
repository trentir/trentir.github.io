const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM,VirtualConsole}=require('jsdom');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
function game(){
  const errors=[],vc=new VirtualConsole();
  vc.on('jsdomError',e=>errors.push(e.message));
  const dom=new JSDOM(html,{url:'https://languagochi.test/',runScripts:'dangerously',virtualConsole:vc});
  const w=dom.window;
  return {w,doc:w.document,evaluate:src=>w.eval(src),errors,close:()=>dom.window.close()};
}
test('local catalog lists rejected runs and respects English level',()=>{
  const g=game();
  try{
    const index=g.evaluate('localPackages.findIndex(p=>p.id==="examples/school_life")');
    const good=g.doc.querySelector('[data-package="'+index+'"]');
    assert.equal(good.disabled,false);
    for(const input of g.doc.querySelectorAll('.package-option.unavailable input'))assert.equal(input.disabled,true);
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
