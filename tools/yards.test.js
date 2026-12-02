'use strict';
/* 4.118, часть А — дистанция при фунтах (Майк 7, american-report.md; решение владельца 6.4.2): хранится в метрах; дистанция
   плана — «20 м (22 ярда)», в английской версии «20 m (22 yd)»; свои записи вписываются и показываются в ярдах; журнал,
   таблица для Excel и свой план — теми же числами. 1 ярд = 0,9144 м ровно. В килограммах всё как раньше. */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {loadApp} = require('./lang-model');
const day = n => { const x = new Date(); x.setDate(x.getDate() - n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const app = (units, lang = 'ru', log = {}) => {
  const settings = {units, goal:'strength', mode:'custom', custom:'c1', customs:[{id:'c1', name:'Farm', items:[{id:'farmer'}, {id:'squat'}]}], equip:['db', 'bb', 'rack', 'bench']};
  const a = loadApp({lang, storage:new Map([['podhod.settings.v1', JSON.stringify(settings)], ['podhod.log.v1', JSON.stringify(log)]])});
  a.get('logLoadLocal(); regen = regen || (() => {}); plan = buildPlan({});');
  return a;
};

test('ярд — 0,9144 м ровно; склонение «ярд, ярда, ярдов»', () => {
  const a = app('lb');
  assert.equal(a.get('YD_M'), 0.9144);
  assert.deepEqual(a.json('[1, 2, 5, 11, 21, 22, 25, 101, 22.5].map(v => v + " " + ydWord(v))'), ['1 ярд', '2 ярда', '5 ярдов', '11 ярдов', '21 ярд', '22 ярда', '25 ярдов', '101 ярд', '22.5 ярда']);
});

test('дистанция плана при фунтах — «20 м (22 ярда)», в английской версии — «20 m (22 yd)»; в карточке ярды мелко рядом; в килограммах — как было', () => {
  const ru = app('lb'), N = '\u00a0';
  /* между числом и словом — неразрывный пробел: «(22 ярда)» не рвётся */
  assert.equal(ru.get(`distDose('20 м')`), `20 м (22${N}ярда)`);
  assert.equal(ru.get(`distDose('30 м')`), `30 м (33${N}ярда)`);
  assert.equal(ru.get(`distDose('40 м')`), `40 м (44${N}ярда)`);
  assert.equal(ru.get(`distDose('20–30 м')`), `20–30 м (22–33${N}ярда)`);
  assert.equal(ru.get(`distDose('20 м', true)`), `22${N}ярда`, 'в поле ввода — только ярды');
  assert.equal(ru.get(`distDose('12–15')`), '12–15', 'повторы не трогаем');
  assert.equal(ru.get(`distDose('2–3 мин')`), '2–3 мин', 'минуты — не метры');
  /* карточка плана: крупно «3 × 20 м», рядом мелко «22 ярда» одним куском */
  const card = ru.get(`rxHtml(plan.items.find(it => it.ex.id === 'farmer'))`);
  assert.match(card, new RegExp(`<span class="rx-big">\\d+ × 20 м <small class="rx-yd">22${N}ярда</small>`), card.slice(0, 160));
  /* текст плана — «20 м (22 ярда)» */
  assert.match(ru.get('planText()'), new RegExp(`Прогулка фермера — \\d+ × 20 м \\(22${N}ярда\\)`));
  const en = app('lb', 'en');
  assert.equal(en.get(`distDose('20 m')`), `20 m (22${N}yd)`); assert.equal(en.get(`repLabel(EXI.farmer)`), 'Yards');
  assert.match(en.get(`rxHtml(plan.items.find(it => it.ex.id === 'farmer'))`), new RegExp(`× 20 m <small class="rx-yd">22${N}yd</small>`));
  const kg = app('kg');
  assert.equal(kg.get(`distDose('20 м')`), '20 м'); assert.equal(kg.get(`repLabel(EXI.farmer)`), 'Метры');
  const kc = kg.get(`rxHtml(plan.items.find(it => it.ex.id === 'farmer'))`);
  assert.match(kc, /× 20 м<\/span>/); assert(!/rx-yd|ярд/.test(kc), 'в килограммах ярдов нет');
  assert.match(kg.get('planText()'), /Прогулка фермера — \d+ × 20 м, /);
});

test('записи при фунтах вписываются в ярдах и хранятся метрами; показ — теми же числами', () => {
  const a = app('lb', 'ru', {farmer:[{d:day(3), s:[[30, 20], [30, 25]], u:'kg'}]});
  /* вписали 22 ярда — в журнал 20,1168 м; обратно — те же 22 */
  const r = a.json(`readSetInput('70', '22', EXI.farmer)`);
  assert.equal(r.reps, 20.1168); assert.equal(a.json(`hereSet([${r.kg}, ${r.reps}], 'lb', {ex:EXI.farmer})[1]`), 22);
  assert.equal(a.json(`readSetInput('70', '22,5', EXI.farmer).reps`), 20.574);
  /* вписанное в метрах прежде — целыми ярдами: 20 м — 22, 25 м — 27 */
  assert.deepEqual(a.json(`hereSession(LOG.data.farmer[0], {ex:EXI.farmer}).s.map(x => x[1])`), [22, 27]);
  assert.equal(a.get(`hereSession(LOG.data.farmer[0], {ex:EXI.farmer}).conv`), true, 'вес в килограммах пересчитан');
  /* журнал: «30 кг» в фунтах шагом гантелей и ярды */
  assert.match(a.get(`setsText(hereSession(LOG.data.farmer[0], {ex:EXI.farmer}).s, EXI.farmer)`), /^65×22 · 65×27$/);
  /* таблица для Excel: столбец «ярды», числа — как на экране */
  a.get(`LOG.data.farmer.push({d:todayKey(), s:[[${r.kg}, ${r.reps}]], u:'lb'})`);
  const csv = a.get('csvText()').split('\r\n');
  assert.match(csv[0], /;Повторы \/ секунды \/ ярды;/);
  assert.deepEqual(csv.slice(1).filter(l => /фермера/.test(l)).map(l => l.split(';')[5]), ['22', '27', '22']);
  /* график: лучшая дистанция в ярдах */
  assert.equal(a.get(`metricOf(EXI.farmer).unit`), 'ярд'); assert.equal(a.get(`metricOf(EXI.farmer).f(LOG.data.farmer[LOG.data.farmer.length - 1])`), 22);
  /* в килограммах — метры, как было */
  const k = app('kg', 'ru', {farmer:[{d:day(3), s:[[30, 20]]}]});
  assert.equal(k.json(`readSetInput('30', '22', EXI.farmer).reps`), 22);
  assert.match(k.get('csvText()').split('\r\n')[0], /;Повторы \/ секунды \/ метры;/);
  assert.equal(k.get(`metricOf(EXI.farmer).unit`), 'м');
});
