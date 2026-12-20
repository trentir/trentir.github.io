import test from 'node:test';
import assert from 'node:assert/strict';
import geography from '../src/data/russian-geography.json';
import { countryName, countryProbability, geographyPool, isRussianRegion } from '../src/game/countries';
import { DEFAULT_SETTINGS, lifeTable, makeChoice, requestActivity } from '../src/game/engine';
import { createNewGame } from '../src/game/new-game';
import { decodeSave, encodeSave } from '../src/game/storage';
import { previewCountry } from '../src/lib/birth-journey';
import { familyChoice } from './helpers/adult-family-simulation';

const settings = { ...DEFAULT_SETTINGS, geography: 'russia' as const, dailyThemeDay: '2026-12-20' };
const load = (life: ReturnType<typeof createNewGame>) => decodeSave(encodeSave(life, [])).life!;

test('regional draws use Rosstat birth counts and round-trip for every region', () => {
  const regions = geographyPool('russia');
  const total = geography.regions.reduce((sum, region) => sum + region.births, 0);
  assert.equal(regions.length, 16);
  assert.equal(new Set(geography.regions.map(region => region.district)).size, 8);
  let cumulative = 0;
  for (const region of geography.regions) {
    const probability = region.births / total;
    const sampled = previewCountry('births', cumulative + probability / 2, 'russia');
    cumulative += probability;
    assert.equal(sampled.id, region.id);
    assert.equal(countryProbability(sampled, 'births'), probability);
    assert.equal(countryName(sampled, 'ru'), region.nameRu);
    const district = geography.districts[region.district as keyof typeof geography.districts];
    assert.ok(Math.abs(lifeTable(sampled, 'F').expectancy - district.femaleLifeExpectancy) < 0.1);
    assert.ok(Math.abs(lifeTable(sampled, 'M').expectancy - district.maleLifeExpectancy) < 0.1);

    const life = load(createNewGame({ ...settings, country: region.id }, 1));
    assert.equal(life.country.id, region.id);
    assert.match(life.name, /^[А-ЯЁа-яё]+ [А-ЯЁа-яё]+$/u);
    assert.ok(life.family.parents.every(parent => parent.citizenship === 'RUS'));
    assert.ok(life.companions.every(companion => isRussianRegion(companion.country.id)));
  }
  assert.equal(load(createNewGame({ ...DEFAULT_SETTINGS, country: 'JPN' }, 1)).country.id, 'JPN');
});

test('a regional life can age, move domestically and resume with its original birthplace', () => {
  let life = createNewGame(settings, 1);
  assert.ok(isRussianRegion(life.country.id));
  assert.equal(life.country.id, createNewGame(settings, 1).country.id);
  for (let step = 0; step < 300 && life.age < 65 && life.alive; step++) {
    life = familyChoice(life);
    const offered = requestActivity(life, 'migration');
    if (offered === life) continue;
    const origin = life.country.id;
    const destination = offered.migration.offerCountry!.id;
    assert.ok(isRussianRegion(destination));
    assert.notEqual(destination, origin);
    life = load(makeChoice(load(offered), 'migrateTogether'));
    assert.equal(life.country.id, destination);
    assert.equal(life.migration.birthCountry.id, origin);
    assert.equal(life.migration.moves.at(-1)?.country, destination);
    return;
  }
  assert.fail('Expected a domestic migration offer during working age');
});
