'use strict';
/* 4.120, часть Б, п. 3 (Кира 1): разгрузка — по тренировкам (дням), а не по записям упражнений; после одной тренировки
   с недобором — мягкий совет без «Облегчить тренировку». Правило и его основание — 15-autoreg.js (fatigueCheck, underCheck);
   на экране — tools/ui-check-4120b.mjs. */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {loadApp} = require('./lang-model');

const RP = '10–12';
/* тренировка n дней назад: ex — {id: повторы трёх подходов}; повторы ниже 10 — недобор */
const day = (n, ex) => Object.fromEntries(Object.entries(ex).map(([id, reps]) => [id, {n, reps}]));
const LOW = [9, 8, 8], OK = [12, 11, 10];
/* Кира: первая тренировка — 6 упражнений, в 3 из них 8–9 повторов */
const KIRA = {dbbench:LOW, dbrow:OK, goblet:LOW, dbcurl:OK, dbpress:[10, 9, 9], lunge:OK};
function app(days, {lang = 'ru', rp = RP} = {}) {
  const a = loadApp({lang});
  const data = {};
  for (const d of days) for (const [id, {n, reps}] of Object.entries(d)) (data[id] = data[id] || []).push({n, reps});
  a.get(`(() => { const d = n => dayKey(new Date(Date.now() - n * 864e5)); LOG.data = {};
    for (const [id, list] of Object.entries(${JSON.stringify(data)})) LOG.data[id] = list.sort((x, y) => y.n - x.n).map(x => ({d:d(x.n), s:x.reps.map(r => [10, r]), ${rp ? `rp:${JSON.stringify(rp)}` : ''}}));
    plan = buildPlan(); })()`);
  return a;
}
const recs = a => a.json('autoreg().map(r => ({kind:r.kind, text:r.text}))');

test('Кира: на следующий день после первой тренировки с недобором — не «накопленная усталость», а мягкий совет без «Облегчить тренировку»', () => {
  const a = app([day(1, KIRA)]);
  assert.equal(a.get('fatigueCheck(plan.items)'), null, 'одна тренировка — не усталость (было: «За 10 дней в 3 из 6 записей…»)');
  assert.deepEqual(recs(a), [{kind:'under', text:'В прошлой тренировке в 3 из 6 упражнений не дотянули до нижней границы повторов. Так бывает, пока подбираете вес, и в неудачный день: '
    + 'в следующий раз попробуйте добрать повторы с тем же весом — что менять дальше, подскажут карточки.'}]);
  const html = a.get('autoregHtml()');
  assert.doesNotMatch(html, /data-ar-light|data-ar-deload|разгрузочн/); assert.match(html, /data-ar-dismiss="under:\d{4}-\d\d-\d\d"/);
  /* «Скрыть» — до следующей тренировки: эта больше не показывается, следующая с недобором — снова */
  a.get(`AR.dismissed[arKey(autoreg()[0])] = true`); assert.deepEqual(recs(a), []);
  const b = app([day(2, KIRA), day(1, {dbbench:LOW, goblet:LOW, dbrow:OK})]); b.get(`AR.dismissed['under:' + dayKey(new Date(Date.now() - 2 * 864e5))] = true`);
  assert.deepEqual(recs(b).map(r => r.kind), ['under']);
});

test('разгрузка — по тренировкам: не меньше 4 за 10 дней, недобор хотя бы в половине из них', () => {
  /* шесть записей с недобором в один день — одна тренировка */
  assert.equal(app([day(1, {dbbench:LOW, dbrow:LOW, goblet:LOW, dbcurl:LOW, dbpress:LOW, lunge:LOW})]).get('fatigueCheck(plan.items)'), null);
  /* три тренировки, все с недобором, — ещё не 4: мягкий совет */
  const three = app([day(5, KIRA), day(3, KIRA), day(1, KIRA)]);
  assert.equal(three.get('fatigueCheck(plan.items)'), null); assert.deepEqual(recs(three).map(r => r.kind), ['under']);
  /* четыре тренировки, две с недобором — разгрузка */
  const four = app([day(8, KIRA), day(6, {dbbench:OK, goblet:OK}), day(4, {dbbench:OK, goblet:OK}), day(2, KIRA)]);
  const f = four.json('fatigueCheck(plan.items)');
  assert.deepEqual([f.kind, f.n, f.low], ['fatigue', 4, 2]);
  assert.equal(f.text, 'За 10 дней в 2 из 4 тренировок не дотянули до нижней границы повторов — в половине упражнений или больше. Похоже на накопленную усталость: возьмите разгрузочную неделю — подходов на 40% меньше, веса на 10–15% ниже.');
  assert.deepEqual(recs(four).map(r => r.kind), ['fatigue'], 'при разгрузке мягкого совета нет'); assert.match(four.get('autoregHtml()'), /data-ar-light/);
  /* четыре тренировки, одна с недобором — не разгрузка; последняя без недобора — и совета нет */
  const one = app([day(8, KIRA), day(6, {dbbench:OK}), day(4, {dbbench:OK}), day(2, {dbbench:OK})]);
  assert.equal(one.get('fatigueCheck(plan.items)'), null); assert.deepEqual(recs(one), []);
  /* тренировка с недобором — когда он хотя бы в половине упражнений: 1 из 4 — нет, 2 из 4 — да */
  assert.deepEqual(recs(app([day(1, {dbbench:LOW, dbrow:OK, goblet:OK, dbcurl:OK})])), []);
  assert.deepEqual(recs(app([day(1, {dbbench:LOW, dbrow:OK, goblet:LOW, dbcurl:OK})])).map(r => r.kind), ['under']);
  /* одно упражнение в тренировке — без «1 из 1» */
  assert.equal(recs(app([day(1, {dbbench:LOW})]))[0].text.split('.')[0], 'В прошлой тренировке не дотянули до нижней границы повторов');
});

test('разгрузка и мягкий совет: сегодняшние, старше 10 дней и записи без плана повторов не считаются', () => {
  /* сегодня — тренировка ещё идёт */
  assert.deepEqual(recs(app([day(0, KIRA)])), []);
  /* старше 10 дней — вне окна; четыре тренировки, но две из них за окном */
  const old = app([day(14, KIRA), day(12, KIRA), day(6, KIRA), day(2, KIRA)]);
  assert.equal(old.json('fatigueDays().length'), 2); assert.equal(old.get('fatigueCheck(plan.items)'), null);
  /* записи прежних версий (без rp) — не с чем сравнивать */
  assert.deepEqual(recs(app([day(1, KIRA)], {rp:null})), []);
  /* после перерыва (от 14 дней) — только плашка перерыва */
  assert.deepEqual(recs(app([day(20, KIRA)])).map(r => r.kind), ['layoff']);
});

test('английская версия: разгрузка и мягкий совет — без кириллицы', () => {
  const CYR = /[А-Яа-яЁё]/;
  const a = app([day(1, KIRA)], {lang:'en'});
  const u = recs(a)[0].text;
  assert.equal(u, 'In your last workout, 3 of 6 exercises fell short of the bottom of the rep range. That happens while you’re finding the right weight, or on an off day: next time try to reach the reps with the same weight — the cards will tell you what to change next.');
  assert.doesNotMatch(recs(app([day(1, {dbbench:LOW})], {lang:'en'}))[0].text, CYR);
  const f = app([day(8, KIRA), day(6, {dbbench:OK}), day(4, {dbbench:OK}), day(2, KIRA)], {lang:'en'}).json('fatigueCheck(plan.items)').text;
  assert.equal(f, 'In the last 10 days, 2 of 4 workouts fell short of the bottom of the rep range in half the exercises or more. This looks like accumulated fatigue: take a deload week — 40% fewer sets, weights 10–15% lower.');
});
