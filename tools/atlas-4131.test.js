'use strict';
/* Атлас, 4.131 (хвост 4.129, анатом Н1): цвет по фазам у ягодичного моста со штангой, мостика и боковых выпадов — по усилию
   «момент в суставе ÷ кривая силы» (tools/muscles/effort.js); кривая разгибания бедра — Bazett-Jones и др., 2017
   (tools/mannequin/strength-curves.js, hipExtension). */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {loadApp} = require('./lang-model');
const ru = loadApp(), en = loadApp({lang:'en'});
const E = require('./muscles/effort.js'), C = require('./mannequin/strength-curves.js');

test('кривая разгибания бедра: точки источника, пик при сгибании 90°, к разогнутому бедру — 58 %', () => {
  const f = C.hipExtension.f;
  assert(Math.abs(f(90) - 1) < 1e-9 && Math.abs(f(30) - 1.14 / 1.43) < 1e-9 && Math.abs(f(0) - .83 / 1.43) < 1e-9);
  for (let th = 0; th < 90; th += 5) assert(f(th + 5) >= f(th), 'монотонно до пика ' + th);
});

test('мост, мостик и боковые выпады: узлы яркости = расчёт, пик — где труднее', () => {
  const MAIN = {hipthrust:['glutes', ['hams']], bridge:['glutes', ['hams']], sidelunge:['quads', ['hams', 'adductors']], seatlegcurl:['hams', []]};
  const out = E.run(Object.keys(MAIN));
  const near = (a, b, id) => a.forEach((v, i) => assert(Math.abs(v - b[i]) <= .011, `${id}: узел ${i} — ${b[i]}, расчёт ${v}`));
  for (const [id, [m, sup]] of Object.entries(MAIN)) {
    const p = ru.json(`EXI.${id}.anim.catalogProfile`), want = E.nodes(out[id]), ws = E.nodes(out[id], E.SPAN_S);
    near(want.concentric, p.muscles[m].concentric, id); near(want.eccentric, p.muscles[m].eccentric, id);
    for (const x of sup) { near(ws.concentric, p.muscles[x].concentric, id + ' ' + x); near(ws.eccentric, p.muscles[x].eccentric, id + ' ' + x); }
    assert.equal(p.muscles[m].concentric[0], p.muscles[m].eccentric[0]); assert.equal(p.muscles[m].concentric[2], p.muscles[m].eccentric[2]);
    assert(p.muscles[m].eccentric[1] <= p.muscles[m].concentric[1], id);
    assert(p.sources.some(s => /^https:\/\//.test(s[1]) && /\d{4}/.test(s[0])), `${id}: источник`);
    assert(en.json(`EXI.${id}.anim.catalogProfile.sources`).every(s => !/[а-яё]/i.test(s[0])), `${id}: источники по-английски`);
    const ex = ru.json(`({pri:EXI.${id}.pri,sec:EXI.${id}.sec})`);
    assert.deepEqual(Object.keys(p.muscles).sort(), [...new Set([...ex.pri, ...ex.sec])].sort(), id);
  }
  const c = (id, m) => ru.json(`EXI.${id}.anim.catalogProfile.muscles`)[m].concentric;
  /* мост — труднее всего наверху (бедро разогнуто, сила разгибателей меньше), внизу ягодичные не гаснут */
  for (const id of ['hipthrust', 'bridge']) { assert(c(id, 'glutes')[2] > c(id, 'glutes')[1] + .1 && c(id, 'glutes')[0] >= .5, id); }
  /* боковой выпад — труднее всего внизу (t = 0), в стойке почти отдых */
  assert(c('sidelunge', 'quads')[0] > .8 && c('sidelunge', 'quads')[2] < .45);
  assert.deepEqual(c('sidelunge', 'glutes'), c('sidelunge', 'quads'));
  /* без кривой силы — прежний шаблон */
  for (const id of ['shrug', 'reversefly']) assert.deepEqual(ru.json(`EXI.${id}.anim.catalogProfile.muscles`)[ru.json(`EXI.${id}.pri[0]`)].concentric, [.42, .83, .62], id);
});
