import test from "node:test";
import assert from "node:assert/strict";
import { createNewGame } from "../src/game/new-game";
import { advanceYear, answerLesson, DEFAULT_SETTINGS } from "../src/game/engine";
import { attachPack, parsePack, offerLesson, varyBackground } from "../src/game/lesson-pack";
import { encodeSave, decodeSave } from "../src/game/storage";

const options = ["a","b"].map(id=>({id,en:id,ru:id}));
const result = {en:"ok",ru:"ок",effect:{stat:"social",delta:1}};
const base = {id:"test",topic:"test",age:[1,25],weight:1,en:"___",ru:"тест",target:"test"};
const task = {...base,kind:"practice",mode:"gap_fill",options,correct:"a",explanation:"test",result};
const raw = {version:1,id:"test",level:"a1_a2",events:[task]};
const fresh = () => createNewGame({...DEFAULT_SETTINGS,country:"JPN"},124);

test("a free feed slot pauses once, including across saves, with equal outcomes for form errors",()=>{
  let life=attachPack(fresh(),parsePack(raw));
  life=advanceYear(life);
  assert.equal(life.lessons?.pending,"test");
  life=decodeSave(encodeSave(life,[])).life!;
  assert.equal(advanceYear(life),life);
  const wrong=answerLesson(life,"b");
  assert.deepEqual(wrong.stats,answerLesson(life,"a").stats);
  assert.equal(wrong.lessons!.history[0].correct,false);
  assert.equal(answerLesson(wrong,"a"),wrong);
  assert.equal(decodeSave(encodeSave(wrong,[])).life!.lessons!.feedback,true);
});
test("reject invalid choices and effects, respect prerequisites, capacity and prior intent",()=>{
  assert.throws(()=>parsePack({...raw,events:[{...task,correct:"x"}]}));
  assert.throws(()=>parsePack({...raw,events:[{...task,result:{...result,effect:{stat:"social",delta:50}}}]}));
  const choice={...base,kind:"meaning_choice",mode:"ready_replies",options:options.map(o=>({...o,result}))};
  const follow={...task,id:"follow",after:{id:"test",answer:"b"}};
  const pack=parsePack({...raw,events:[choice,follow]});
  const life=attachPack(fresh(),pack);
  assert.equal(offerLesson(life),false);
  life.age=1;
  life.lessons!.reserved=1;
  assert.equal(offerLesson(life),false);
  life.lessons!.reserved=undefined;
  assert.ok(offerLesson(life));
  for (const id of ["a","b"]) {
    const next=answerLesson(life,id);
    next.lessons!.pending=undefined;
    next.lessons!.feedback=false;
    next.age=2;
    assert.equal(offerLesson(next),id==="b");
  }
});
test("background matches category and defaults to once per life",()=>{
  const life=attachPack(fresh(),parsePack({...raw,events:[{id:"bg",topic:"test",age:[0,5],weight:1,en:"x",ru:"у",kind:"background",category:"play"}]}));
  const entry={...life.events[0],kind:"everyday" as const,key:"event.play",params:{}};
  varyBackground(life,entry);
  varyBackground(life,entry);
  assert.equal(life.lessons!.history.length,1);
});

import everyday from "../src/game/content/lessons/everyday.json";
test("workshop charges only affordable choices and records actual deltas once",()=>{
  const [sample]=everyday.events;
  const workshop={...sample,id:"postcard_or_cup",options:[
    {...sample.options[0],id:"add_cup_painting",result:{...sample.options[0].result,effects:{savings:-17.24,happiness:2}}},
    {...sample.options[1],id:"postcards_only"},
  ]};
  const life=attachPack(fresh(),parsePack({...everyday,events:[workshop]}));
  life.lessons!.pending=workshop.id;
  life.stats.savings=0;
  assert.equal(answerLesson(life,"add_cup_painting"),life);
  life.stats.savings=100;
  const paid=answerLesson(life,"add_cup_painting");
  assert.equal(paid.stats.savings,82.76);
  const changes=paid.lessons!.history.at(-1)!.changes!;
  assert.equal(changes.savings,-17.24);
  assert.equal(changes.happiness,Math.round((paid.stats.happiness-life.stats.happiness)*100)/100);
  assert.equal(answerLesson(paid,"add_cup_painting"),paid);
  assert.equal(answerLesson(life,"postcards_only").stats.savings,100);
  assert.deepEqual(decodeSave(encodeSave(paid,[])).life!.lessons,paid.lessons);
});
test("v2 enforces Russian context, useful vocabulary, short lines and distinct effects",()=>{
  for(const patch of [{hint:undefined},{context:"English only"},{en:"word ".repeat(30)},{vocabulary:[{en:"absent",ru:"нет"}]}]){
    assert.throws(()=>parsePack({...everyday,events:[{...everyday.events[0],...patch}]}));
  }
  const row=everyday.events[0];
  assert.throws(()=>parsePack({...everyday,events:[{...row,options:row.options.map(o=>({...o,result:row.options[0].result}))}]}));
});
test("v1 English hints and old bilingual results remain loadable",()=>{
  assert.equal(parsePack({...raw,events:[{...task,hint:"Read carefully"}]}).version,1);
});
