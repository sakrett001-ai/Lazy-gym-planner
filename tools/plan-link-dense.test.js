'use strict';
/* 4.118, часть А — плотная ссылка на план (Кира 8, blogger-report.md; решение владельца 7.4.116.1): «#plan=y…» — тот же план,
   что «#plan=z…», но по местам, без названий полей, коды — номерами, мышцы и инвентарь — маской (src/js/11m-plan-link.js:
   denseFromFile, denseToFile). Без сервера; старые ссылки «z» и «j» открываются как раньше; личных данных в ссылке нет. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const { loadModel } = require('./biomechanics-audit');
const plain = x => JSON.parse(JSON.stringify(x));
function app() {
  const m = loadModel({ fullApp: true, storage: {} });
  Object.assign(m.get('globalThis'), { CompressionStream, DecompressionStream, Blob, TextEncoder, TextDecoder });
  m.get('renderSetup=()=>{}; logRefresh=()=>{}; LOG.mode="local";');
  m.get(`S.places = PLACE_DEFAULTS.map(p => ({ ...p, auto: p.id, equip: p.equip.slice() })); S.place = 'gym'; S.adapt = null; ensurePlaces(S);
    Object.assign(S, { mode: 'single', format: 'classic', goal: 'mass', level: 'mid', count: 6, groups: ['chest', 'back', 'shoulders'], fav: [], customs: [], custom: null, gen: null, seed: 3, protect: [] });
    ensureCustoms(S);`);
  const f = n => m.get(n);
  return { m, get: f, link: o => f('planLinkEncode')(plain(o)), read: async c => plain(await f('readPlanLink')(c)),
    /* прежние форматы — как их писали версии до 4.118 */
    z: o => 'z' + f('b64uEncode')(zlib.deflateRawSync(Buffer.from(JSON.stringify(o)))), j: o => 'j' + f('b64uEncode')(Buffer.from(JSON.stringify(o))),
    mode: md => { m.get(`{ const prev = S.mode; S.mode = '${md}'; switchModeSettings(prev); }`); } };
}
const CASES = {
  'тренировка в зале': `S.place = 'gym'; plan = buildPlan({})`,
  'дома, бережно': `S.place = 'home'; Object.assign(S, {goal:'gentle', level:'beg', groups:['glutes', 'back', 'chest', 'abs'], count:5}); plan = buildPlan({})`,
};

test('плотная ссылка — тот же план, что прежняя «z», и на треть (и больше) короче', async () => {
  const a = app(), sizes = [];
  for (const [name, setup] of Object.entries(CASES)) {
    a.m.get(setup);
    const obj = plain(a.get('currentLinkObject()')), y = await a.link(obj), z = a.z(obj);
    assert.match(y, /^y[A-Za-z0-9_-]+$/, name);
    const ry = await a.read(y), rz = await a.read(z);
    assert.equal(ry.error, undefined, name); assert.deepEqual(ry.plans, rz.plans, `${name}: тот же план`); assert.equal(ry.newer, false);
    assert(y.length <= z.length * 2 / 3, `${name}: ${y.length} против ${z.length}`);
    sizes.push(`${name}: «z» ${z.length}, «y» ${y.length}`);
  }
  /* неделя из пяти дней и свой план со всем, что в нём бывает: вес по подходам, темп, заметки, пары суперсета, для кого и от кого */
  a.mode('program'); a.m.get(`S.place = 'gym'; S.days = 5; prog = buildProgram(); plan = prog.days[0].plan`);
  const week = plain(a.get('currentLinkObject()')), wy = await a.link(week), wz = a.z(week);
  assert.deepEqual((await a.read(wy)).plans, (await a.read(wz)).plans, 'неделя'); assert(wy.length <= wz.length * 2 / 3, `неделя: ${wy.length} против ${wz.length}`);
  sizes.push(`неделя из 5 дней: «z» ${wz.length}, «y» ${wy.length}`);
  a.mode('custom');
  a.m.get(`S.customs = [{id:'big', name:'Мой «план» <b>', for:'Анна', group:'Сила', note:'Разминка 10 минут.', week:3, goal:'strength', format:'superset', level:'adv',
    items:[{id:'bbbench', sets:4, reps:'10/8/6/5', kg:[40, 45, 50, 55], tempo:'3-1-1-0', note:'Пауза внизу', ss:false}, {id:'squat', kg:[100]}, {id:'farmer'}, {id:'plank', sets:2}]}];
    ensureCustoms(S); openCustom('big'); plan = buildPlan({});`);
  const big = plain(a.get(`planFileObject([customOf()], 'Марина', {link:true, items:[viewItems(customOf(), plan)]})`)), by = await a.link(big);
  const rb = await a.read(by), rbz = await a.read(a.z(big));
  assert.deepEqual(rb.plans, rbz.plans, 'свой план со всеми полями'); assert.equal(rb.from, 'Марина');
  assert.deepEqual([rb.plans[0].for, rb.plans[0].group, rb.plans[0].week, rb.plans[0].note], ['Анна', 'Сила', 3, 'Разминка 10 минут.']);
  assert.deepEqual(rb.plans[0].items.find(it => it.id === 'bbbench'), rbz.plans[0].items.find(it => it.id === 'bbbench'));
  console.log('длина кода ссылки: ' + sizes.join('; '));
});

test('старые ссылки «z» и «j» открываются как раньше; новые «y» — с проверками файла плана', async () => {
  const a = app(); a.m.get(CASES['тренировка в зале']);
  const obj = plain(a.get('currentLinkObject()'));
  for (const code of [a.z(obj), a.j(obj)]) { const r = await a.read(code); assert.equal(r.error, undefined, code[0]); assert.equal(r.plans.length, 1); assert.equal(r.plans[0].items.length, obj.plans[0].items.length); }
  /* испорченная, обрезанная, чужая плотная — понятное сообщение */
  const y = await a.link(obj), deflate = s => 'y' + a.get('b64uEncode')(zlib.deflateRawSync(Buffer.from(s)));
  for (const bad of [y.slice(0, y.length / 2 | 0), 'y', 'y!!!', deflate('{"a":1}'), deflate('[1,"x"]'), deflate('не json')]) assert.match((await a.read(bad)).error, /повреждена|обрезали/, bad.slice(0, 20));
  assert.match((await a.read(deflate('[1,[]]'))).error, /нет планов/);
  /* коды, которых эта версия не знает (новое оборудование, новая цель), и номер новее — «в более новой версии» (с 4.125 версия
     плотной ссылки — 2: с отметками «Что беречь» автора, tools/safety-4125b.test.js; новее — 3) */
  const r = await a.read(deflate(JSON.stringify([3, [[[['bbbench', 3, 90, '8'], ['sledpush', 3, 60, '20 м']], 'Новый', null, 'power', 0, 1, [1, 'neck'], ['Зал', null, [3, 'sled']]]]])));
  assert.equal(r.error, undefined); assert.equal(r.newer, true); assert.deepEqual(r.unknown, ['sledpush']);
  assert.deepEqual(r.plans[0].items.map(it => it.id), ['bbbench']); assert.equal(r.plans[0].goal, undefined, 'неизвестная цель — мимо'); assert.equal(r.plans[0].format, 'classic');
  assert.deepEqual(r.plans[0].placeIn.equip, ['db', 'bb'], 'инвентарь по маске, неизвестный — мимо');
});

test('в плотной ссылке нет личных данных: здоровья, журнала, единиц; отметки «Что беречь» — только предложением в конце (4.125)', async () => {
  const a = app();
  a.m.get(`S.protect = ['knees', 'lowback']; S.health = ['heart']; S.pain = {off:['squat'], log:[], pend:[]}; S.units = 'lb'; LOG.data = {bbbench:[{d:'2026-11-10', s:[[80.5, 5]]}]}; ensureProtect(S); plan = buildPlan({})`);
  const y = await a.link(a.get('currentLinkObject()'));
  const dense = JSON.parse(zlib.inflateRawSync(Buffer.from(y.slice(1).replace(/-/g, '+').replace(/_/g, '/'), 'base64')).toString('utf8'));
  /* решение владельца 09.12.2026: ссылка несёт «Что беречь» автора как предложение получателю (dense[3]), «Здоровье» — нет */
  assert.deepEqual(dense[3], ['knees']);
  assert(!/knees|lowback|heart|80\.5|2026-11-10|"lb"|squat/.test(JSON.stringify(dense.slice(0, 3))), JSON.stringify(dense).slice(0, 200));
  assert(!/lowback|heart|80\.5|2026-11-10|"lb"|squat/.test(JSON.stringify(dense)), JSON.stringify(dense).slice(0, 200));
});

test('замороженные списки плотной ссылки: порядок не меняется, новое — только в конец', () => {
  const a = app();
  /* старые ссылки читаются по номерам: эти списки — как в 4.118; новые коды дописываются в конец, иначе ссылки перепутаются */
  assert.deepEqual(plain(a.get('DENSE_EQUIP')).slice(0, 34), ['db', 'bb', 'kb', 'band', 'abwheel', 'bench', 'incline', 'decline', 'abbench', 'preacher', 'pullup', 'dipbars', 'captain', 'cable', 'smith',
    'legpress', 'legext', 'legcurl', 'pecdeck', 'hyper', 'hack', 'chestpress', 'shoulderpress', 'leverrow', 'tbar', 'gravitron', 'abductor', 'calfseat', 'calfstand', 'treadmill', 'bike', 'rower', 'elliptical', 'stairs']);
  assert.deepEqual(plain(a.get('DENSE_GROUPS')).slice(0, 13), ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs', 'glutes', 'quads', 'adductors', 'hams', 'calves', 'cardio']);
  assert.deepEqual(plain(a.get('[DENSE_GOALS, DENSE_FORMATS, DENSE_LEVELS]')), [['strength', 'mass', 'cut', 'gentle'], ['classic', 'superset', 'circuit', 'static'], ['beg', 'mid', 'adv']]);
  /* маска не длиннее 53 бит (точное число в JavaScript); инвентарь и мышцы каталога — в списках (иначе пойдут строками — тоже читается) */
  assert(a.get('DENSE_EQUIP.length') <= 53 && a.get('DENSE_GROUPS.length') <= 53);
  assert.deepEqual(plain(a.get('EQUIP.map(e => e.id).filter(id => !DENSE_EQUIP.includes(id))')), [], 'новое оборудование — дописать в конец DENSE_EQUIP');
  assert.deepEqual(plain(a.get('GROUPS.map(g => g.id).filter(id => !DENSE_GROUPS.includes(id))')), [], 'новую группу — дописать в конец DENSE_GROUPS');
});
