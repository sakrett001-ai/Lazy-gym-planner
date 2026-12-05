'use strict';
/* 4.117 (часть А, решение владельца по ревью 4.113, п. 4): тяга гантели одной рукой при «Колени» не подбирается — колено стоит
   на скамье (метка «опора коленом»). Вариант без колена на скамье — «Тяга гантели одной рукой в разножке» (dbrowst): стоя в
   разножке, свободная ладонь на конце скамьи; снаряд тот же. В подбор плана вариант идёт, только когда основное упражнение
   есть в инвентаре, но не подходит по отметкам (alt, altOff в 11-planner.js): планы без отметок не меняются; в своём плане при
   «Колени» он и заменяет тягу с коленом на скамье. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadModel } = require('./biomechanics-audit');
const plain = x => JSON.parse(JSON.stringify(x));
const m = loadModel({ fullApp: true });
m.get('renderSetup=()=>{}; logRefresh=()=>{}; LOG.mode="local";');
const a = m.get(`({S,EX,EXI,PATTERN,PLACE_DEFAULTS,buildPlan,buildProgram,ensureProtect,ensureCustoms,ensurePlaces,openCustom,stressIdsOf,stressKneeSupport,
  fitsBody,altOff,effEquip,catalogVolumeData,CATALOG_LATERALITY})`);
function reset(extra = {}) {
  a.S.places = a.PLACE_DEFAULTS.map(p => ({ ...p, equip: p.equip.slice() })); a.S.place = 'gym'; a.S.adapt = null; a.ensurePlaces(a.S);
  Object.assign(a.S, { mode: 'single', format: 'classic', goal: 'mass', level: 'mid', count: 6, groups: ['back', 'biceps'], seed: 7,
    fav: [], customs: [], custom: null, gen: null, protect: [], days: 3, week: 1, day: 0, focus: null }, extra);
  a.ensureCustoms(a.S); a.ensureProtect(a.S);
}
const ids = p => plain((p.items || []).map(it => it.ex.id));
const home = () => { a.S.place = 'home'; const p = a.S.places.find(x => x.id === 'home'); p.equip = ['db', 'bench']; a.ensurePlaces(a.S); };

test('the staggered-stance row is a real catalog exercise: same muscles and equipment as the one-arm row, no knee on the bench', () => {
  const v = a.EXI.dbrowst, base = a.EXI.dbrow;
  assert(v, 'dbrowst in the catalog'); assert.equal(v.alt, 'dbrow');
  assert.deepEqual(plain(v.eq), plain(base.eq)); assert.deepEqual(plain(v.pri), plain(base.pri)); assert.deepEqual(plain(v.sec), plain(base.sec));
  assert.equal(a.PATTERN.dbrowst, 'hrow'); assert.equal(v.sides, 'one'); assert(v.tech.length >= 3 && v.err.length && v.breath);
  assert.equal(a.stressKneeSupport(v), false, 'no knee on the bench'); assert(!a.stressIdsOf(v).some(r => /^knee/.test(r)), 'no knee marks: ' + a.stressIdsOf(v));
  assert(a.stressIdsOf(base).includes('kneel'), 'the one-arm row keeps its knee mark');
  /* работает левая рука, правая — опорная (ладонь на скамье); ракурсы с боков — с рабочей стороны */
  assert.deepEqual(plain(a.CATALOG_LATERALITY.dbrowst), { upper: 'L', support: 'upper' });
  const d = a.catalogVolumeData(v.anim, .5, 0);
  assert.equal(d.workSide, 'L');
  assert(d.props.some(p => /^bench/.test(p.id || '')) && d.props.some(p => /^db/.test(p.id || '')), 'bench and dumbbell in the scene');
});
test('generator: without marks plans do not change, with «Колени» the staggered-stance row takes the place of the one-arm row', () => {
  /* 4.121: в «Тяге» (спина и бицепс) теперь и задняя дельта (dayExtra) — набор тренировок другой. Где без отметок стояла тяга
     гантели с коленом на скамье, с «Коленями» на её месте — тяга без опоры коленом: вариант в разножке или другая тяга
     (было бы: требование «именно вариант» в каждом зерне; подбор и раньше при «Коленях» часто ставил тягу Т-грифа — зёрна
     1, 23, 51); вариант при этом подбирается — хотя бы в одном зерне */
  let withRow = 0, variant = 0;
  const kneeFreeRow = ex => a.PATTERN[ex.id] === 'hrow' && !a.stressIdsOf(ex).some(id => /^knee/.test(id));
  for (const seed of [1, 3, 7, 11, 23, 31, 51, 77]) for (const where of ['gym', 'home']) {
    reset({ seed }); if (where === 'home') home();
    const E = a.effEquip(a.S.places.find(p => p.id === a.S.place).equip);
    assert.equal(a.altOff(a.EXI.dbrowst, E), true, 'without marks the variant stays out of the pool');
    const plain1 = ids(a.buildPlan());
    assert(!plain1.includes('dbrowst'), `${where} ${seed}: no variant without marks`);
    reset({ seed, protect: ['knees'] }); if (where === 'home') home();
    const knees = ids(a.buildPlan());
    assert(!knees.includes('dbrow'), `${where} ${seed}: knees — no knee on the bench`);
    if (plain1.includes('dbrow')) { withRow++; assert(knees.some(id => kneeFreeRow(a.EXI[id])), `${where} ${seed}: a row without the knee on the bench takes its place: ${knees}`); }
    if (knees.includes('dbrowst')) variant++;
    assert.equal(a.altOff(a.EXI.dbrowst, a.effEquip(a.S.places.find(p => p.id === a.S.place).equip)), false, 'with knees the variant is in the pool');
  }
  assert(withRow > 0 && variant > 0, `some plans had the one-arm row (${withRow}), with «Колени» the variant is picked (${variant})`);
  /* без скамьи нет и основного упражнения — вариант не подбирается (у него та же скамья) */
  reset({ protect: ['knees'] }); a.S.place = 'home'; a.S.places.find(x => x.id === 'home').equip = ['db']; a.ensurePlaces(a.S);
  assert(!ids(a.buildPlan()).includes('dbrowst'));
});
test('own plan with «Колени»: the one-arm row is replaced by the staggered-stance row', () => {
  reset({ mode: 'custom', protect: ['knees'] }); home();
  a.S.customs = [{ id: 'v1', name: 'Дом', items: [{ id: 'dbrow' }, { id: 'dbcurl' }] }]; a.ensureCustoms(a.S); a.openCustom('v1');
  const p = a.buildPlan(), sub = (p.items || []).find(it => it.sub && it.sub.from.id === 'dbrow');
  assert(sub, 'the one-arm row is replaced'); assert.equal(sub.ex.id, 'dbrowst');
});
