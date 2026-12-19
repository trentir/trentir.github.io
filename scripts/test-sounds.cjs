const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const core=require('../src/event-preview/core.js');
const {simulate}=require('./simulate-package.cjs');
const dir=path.join(__dirname,'../planner/experiments/sounds');
const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
const plan=JSON.parse(read('plan.json'));
const jobs=JSON.parse(read('../../content/sounds/jobs.json'));
const models=Object.fromEntries(Object.keys(plan.events).map(k=>
  [k,core.readEvent(read('results/'+k+'.json'),read('plan.json'))]));

test('all authored messages, corrections and clarifications respect their game choices',()=>{
  let errors=0;
  for(const [key,m] of Object.entries(models)){
    assert.deepEqual(m.check.errors,[],key);
    const e=m.data,l=e.learning;
    const age=e.timing.age[0],state={...m.initial};
    for(const cond of e.requires)state[cond.binding]=cond.value;
    assert.ok(core.available(e,state,age));
    assert.equal(core.available(e,state,age-1),false);
    assert.equal(core.available(e,state,e.timing.age[1]+1),false);
    const outcomes=e.choices.map(c=>{
      const [outcome]=core.options(e,state,c.choice_id);
      return {outcome,...core.apply(m,state,outcome)};
    });
    if(!l)continue;
    for(const a of l.answers){
      const idx=e.choices.findIndex(c=>c.choice_id===a.choice_id);
      const played=core.play(m,state,age,a.selection,()=>0.5);
      assert.deepEqual(played.state,outcomes[idx].state);
      assert.deepEqual(played.links,outcomes[idx].links);
      assert.equal(played.outcome.id,outcomes[idx].outcome.id);
      if(a.resolution==='form_error'){
        errors++;
        assert.equal(a.correction_en,jobs[key].answers[idx]);
      }else assert.equal(core.phrase(l,a.selection),jobs[key].answers[idx]);
    }
    const retry=core.play(m,state,age,[],()=>assert.fail('retry must not roll'));
    assert.equal(retry.state,state);
    assert.ok(retry.feedback);
    if(l.input.slots)assert.equal(l.answers.length,4);
  }
  assert.ok(errors>=10);
});

test('48 simulated lives cover all events, including both memories',()=>{
  const r=simulate(dir);
  assert.deepEqual([...r.failures],[]);
  assert.deepEqual([...r.unseen],[]);
  assert.equal(r.seen.reunion+r.seen.chorus,48);
});
