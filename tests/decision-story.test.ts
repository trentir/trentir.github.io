import test from "node:test";
import assert from "node:assert/strict";
import {createNewGame} from "../src/game/new-game";
import {advanceYear,makeChoice,addReflection,DEFAULT_SETTINGS} from "../src/game/engine";
import {decisionStory,validateStories} from "../src/game/decision-story";
import stories from "../src/game/content/dialogues/decision-stories.json";
import actions from "../src/game/content/dialogues/decision-actions.json";

test("reject missing actions, invented jobs and unresolved parameters",()=>{
  for(const key of Object.keys(actions)){
    const copy:Record<string,{choices:Record<string,unknown>}[]> = structuredClone(stories);
    delete copy[key][0].choices[Object.keys(copy[key][0].choices)[0]];
    assert.throws(()=>validateStories(copy));
  }
  const bad = structuredClone(stories);
  bad.job[1].choices.offer.en = "I'd like to be a baker.";
  assert.throws(()=>validateStories(bad));
  assert.throws(()=>validateStories({...stories,extra:[]}));
});

test("real decisions preserve the engine's options, RNG, job terms and relationship outcomes",()=>{
  const seen = new Set<string>();
  const label = (key:string)=>key;
  for(const seed of [1,2,3,7]){
    let l=createNewGame(DEFAULT_SETTINGS,seed);
    for(let i=0;l.alive && l.age<42 && i<700;i++){
      const d=l.pendingDecision;
      if(!d){l=advanceYear(l);continue}
      if(d.type==="reflection"){l=addReflection(l,"");continue}
      const kind=d.key.slice(9);
      const before=JSON.stringify(l);
      const story=decisionStory(l,label,label);
      assert.equal(JSON.stringify(l),before);
      if(Object.hasOwn(actions,kind)){
        assert.ok(story);
        seen.add(kind);
        assert.deepEqual([...story.options.keys()],d.choices.map(c=>c.id));
        assert.doesNotMatch([story.scene,...story.options.values()].flatMap(pair=>Object.values(pair)).join(" "),/[{}]/);
        const changed=structuredClone(l);
        changed.pendingDecision!.choices.pop();
        assert.equal(decisionStory(changed,label,label),undefined);
        if(kind==="marriage"){
          seen.add(l.relationship.status);
          assert.equal(makeChoice(l,"marry").family.married,true);
          assert.equal(makeChoice(l,"breakUp").family.partner,null);
        }
        if(kind==="children") seen.add(l.family.children.length?"another":"first");
        if(kind==="job") for(const offer of l.jobOffers){
          assert.ok(story.options.get(offer.id)!.en.includes("job."+offer.job));
          const after=makeChoice(l,offer.id);
          assert.equal(after.stats.job,offer.job);
          assert.equal(after.stats.annualIncome,offer.income);
        }
      } else assert.equal(story,undefined);
      l=makeChoice(l,kind==="marriage" && l.relationship.status==="dating"?"cohabit":d.choices[0].id);
    }
  }
  assert.deepEqual(seen,new Set([...Object.keys(actions),"dating","cohabiting","another","first"]));
});
