import test from "node:test";
import assert from "node:assert/strict";
import {createNewGame} from "../src/game/new-game";
import {advanceYear,makeChoice,addReflection,DEFAULT_SETTINGS} from "../src/game/engine";
import {encodeSave,decodeSave} from "../src/game/storage";
import {validateJobs,jobScenes} from "../src/game/job-scenes";
import data from "../src/game/content/dialogues/job-scenes.json";

test("job scenes preserve the preview offer IDs, salary, RNG and saved outcomes",()=>{
  const catalog=validateJobs(data);
  let life=createNewGame({...DEFAULT_SETTINGS,dailyThemeDay:"2026-12-20"},2);
  for(let i=0;i<700&&life.alive;i++){
    const d=life.pendingDecision;
    if(d?.key==="decision.job")break;
    life=!d?advanceYear(life):d.type==="reflection"?addReflection(life,""):
      makeChoice(life,d.key==="decision.marriage"&&life.relationship.status==="dating"?"cohabit":d.choices[0].id);
  }
  assert.deepEqual(life.jobOffers.map(o=>o.job),["engineer","teacher","nurse"]);
  const original=structuredClone(life);
  assert.equal(jobScenes(life,{teacher:catalog.teacher}),undefined);
  for(const variant of [0,1]){
    const rows=jobScenes(life,catalog,variant)!;
    assert.deepEqual(rows,life.jobOffers.map(o=>catalog[o.job][variant]));
    for(const id of [...life.jobOffers.map(o=>o.id),"wait"]){
      const offer=life.jobOffers.find(o=>o.id===id);
      const after=makeChoice(life,id);
      const saved=decodeSave(encodeSave(after,[])).life!;
      assert.equal(saved.stats.job,offer?.job??"none");
      assert.equal(saved.stats.annualIncome,offer?.income??0);
      assert.equal(saved.stats.employment,offer?"employed":"unemployed");
    }
  }
  assert.deepEqual(life,original);
});
