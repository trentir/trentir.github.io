import {validateJobs} from "../src/game/job-scenes";
import {validateStories} from "../src/game/decision-story";
import {readFileSync} from "node:fs";
import {z} from "zod";
import {contract, parsePack, attachPack, lessonTask, outcome} from "../src/game/lesson-pack";
import {createNewGame} from "../src/game/new-game";
import {advanceYear, answerLesson, makeChoice, addReflection, DEFAULT_SETTINGS} from "../src/game/engine";
import {encodeSave, decodeSave} from "../src/game/storage";
import {ENGINE_MESSAGES} from "../src/game/messages";

function main() {
  const mode=process.argv[2];
  if (mode==="schema") return z.toJSONSchema(contract);
  if (mode==="catalog") return ENGINE_MESSAGES;
  if (mode==="jobs") return validateJobs(JSON.parse(readFileSync(0,"utf8")));
  if (mode==="stories") return validateStories(JSON.parse(readFileSync(0,"utf8")));
  const pack=parsePack(JSON.parse(readFileSync(0,"utf8")));
  if (mode==="validate") return pack;
  if (mode!=="simulate") throw Error("Use schema, catalog, validate or simulate");
  const runs=Number(process.argv[3] ?? 8);
  if (!Number.isInteger(runs) || runs<1 || runs>1000) throw Error("Invalid run count");
  const seen=new Map(pack.events.map(e=>[e.id,0]));
  const maxAge=Math.max(1,...pack.events.map(e=>e.age[1]));
  for(let i=1;i<=runs;i++) {
    let life=attachPack(createNewGame(DEFAULT_SETTINGS,Math.imul(i,2654435761)>>>0),pack);
    let steps=0;
    while(life.alive && life.age<=maxAge) {
      if (++steps>1500) throw Error("Simulation stalled");
      const log=life.lessons!;
      const decision=life.pendingDecision;
      if(log.pending) {
        const task=lessonTask(log)!;
        const available=task.options.filter(o=>life.stats.savings+(outcome(task,o.id).effects?.savings??0)>=0);
        life=answerLesson(life,available[(steps+i)%available.length].id);
        life=decodeSave(encodeSave(life,[])).life!;
        Object.assign(life.lessons!,{pending:undefined, feedback:false, translated:false, hinted:false});
      } else if(decision) {
        life=decision.type==="reflection" ? addReflection(life,"") :
          makeChoice(life,decision.choices[(i+steps)%decision.choices.length].id);
      } else life=advanceYear(life);
    }
    encodeSave(life,[]);
    for(const row of life.lessons!.history) seen.set(row.id,seen.get(row.id)!+1);
  }
  return {runs,seen:Object.fromEntries(seen),unseen:[...seen].filter(([,n])=>!n).map(([id])=>id)};
}
try {console.log(JSON.stringify(main()))}
catch(error) {console.error(String(error));process.exitCode=1}
