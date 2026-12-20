import test from 'node:test';
import assert from 'node:assert/strict';
import {naturalFamily} from './helpers/adult-family-simulation';
import {makeChoice} from '../src/game/engine';
import {descendantDecision,descendantSubject,resolveDescendantDecision} from '../src/game/descendants';
import {encodeSave,decodeSave} from '../src/game/storage';
function fixture(seed=124){
 const life=[...naturalFamily(seed)].find(l=>l.pendingDecision?.id.startsWith('descendant-wedding-child-'))!;
 if(!life)return null;
 const id=life.pendingDecision!.id.slice('descendant-wedding-'.length);
 const {person,state}=descendantSubject(life,id)!;
 person.country='USA';state.residence='independent';
 state.unionPlan={version:1,observedYear:life.year,orientation:'sameSex',sameSexPartner:true,cohabitationAge:null,cohabitationYear:null,fertilityTarget:9};
 return {life,id,person,state};
}
for (const sex of ['F', 'M'] as const) test(`${sex}: legacy same-sex wedding offers are blocked without charging and removed on load`, () => {
 const {life, id, person, state} = fixture()!;
 person.sex = sex;
 life.pendingDecision = descendantDecision(life, person, "wedding");
 const before = structuredClone(life);
 assert.equal(makeChoice(life, 'modestWedding'), life);
 assert.deepEqual(life, before);

 const restored = decodeSave(encodeSave(life, [])).life!;
 assert.equal(restored.pendingDecision, null);
 assert.equal(descendantSubject(restored, id)!.state.spouse, null);
 assert.deepEqual(descendantSubject(restored, id)!.state.unionPlan, state.unionPlan);
});

test('different-sex weddings use the opposite sex for the generated spouse', () => {
 const {life, id, person, state} = fixture()!;
 state.unionPlan!.orientation = 'oppositeSex';
 state.unionPlan!.sameSexPartner = false;
 const after = makeChoice(life, 'modestWedding');
 assert.equal(descendantSubject(after, id)!.state.spouse!.sex, person.sex === 'M' ? 'F' : 'M');
});

test('a same-sex wedding is rejected before resolving the choice', () => {
 const {life} = fixture()!;
 const before = structuredClone(life);
 assert.equal(resolveDescendantDecision(life,'modestWedding',{event:()=>{throw Error('event');},name:()=>{throw Error('name');},mortality:()=>0}),false);
 assert.deepEqual(life,before);
});

test('the player cannot accept a restored same-sex marriage offer', () => {
 const life = [...naturalFamily(124)].find(l => l.pendingDecision?.id.startsWith('marriage-'))!;
 life.family.partner!.sex = life.sex;
 assert.equal(makeChoice(life, 'marry'), life);

 const restored = decodeSave(encodeSave(life, [])).life!;
 assert.deepEqual(restored.pendingDecision!.choices.map(choice => choice.id), ['cohabit', 'keepDating', 'breakUp']);
 assert.equal(makeChoice(restored, 'cohabit').relationship.status, 'cohabiting');
});
