'use strict';
/* Выпуск 4.114 «Тренировка: запись подхода» (qa/qa-plan-4.112.md, раздел 4.114): проверка веса и повторов, килограммы
   и фунты, середина тренировки, мелочи. Каждая проверка — замечание тестера третьего прогона (testers3: Руслан —
   пауэрлифтер, Майк — фунты, Ксения — ломает данные, Артём — новичок, Галина Ивановна, Кира, Елена). Модель приложения на
   языке сборки — tools/lang-model.js; экран — tools/ui-check-4114.mjs. */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {loadApp} = require('./lang-model');
const day = n => { const x = new Date(); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - n); const p = v => String(v).padStart(2, '0'); return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`; };
/* неразрывный пробел перед единицей («230 кг») — обычным, для сравнения */
const sp = v => String(v).replace(/\u00a0/g, ' ');
const item = (id, eq, rx) => `({...previewItem('${id}'),eqIds:${JSON.stringify(eq)}${rx ? `,rx:{...previewItem('${id}').rx,...${JSON.stringify(rx)}}` : ''}})`;

/* ---------- п.5: проверка веса и повторов ---------- */
test('weight question downwards: «23» instead of «230», 2,5 kg on a barbell, 0,0001; a pyramid’s light first set is not asked', () => {
  const a = loadApp({lang:'ru'});
  a.get(`LOG.data={deadlift:[{d:'${day(3)}',s:[[230,2],[230,2],[230,2]]}],bbbench:[{d:'${day(3)}',s:[[60,8],[100,5],[140,3],[160,1]]}]}`);
  const dl = item('deadlift', ['bb']);
  assert.match(sp(a.get(`kgDoubt(${dl},[23],0).text`)), /^Это намного меньше, чем в прошлый раз \(230 кг\)\. Записать 23 кг\?$/);
  assert.equal(a.get(`kgDoubt(${dl},[23],0).down`), true);
  assert.match(sp(a.get(`kgDoubt(${item('squat', ['bb', 'rack'])},[2.5],0).text`)), /меньше, чем весит гриф штанги\. Записать 2,5 кг\?/);
  assert.match(sp(a.get(`kgDoubt(${item('dbcurl', ['db'])},[0.0001],0).text`)), /необычно маленький вес\. Записать 0,0001 кг\?/, 'the number as typed, not «0»');
  assert.equal(a.get(`kgDoubt(${dl},[207],0)`), null, 'a deload of −10 % is not asked');
  assert.equal(a.get(`kgDoubt(${dl},[120],0)`), null, 'half of last time is not asked yet');
  const bench = item('bbbench', ['bb', 'bench']);
  assert.equal(a.get(`kgDoubt(${bench},[60],0)`), null, 'pyramid 60 / 100 / 140 / 160: the first set is compared with the first set');
  assert.match(sp(a.get(`kgDoubt(${bench},[60],3).text`)), /меньше, чем в прошлый раз \(160 кг\)/);
  /* свой вес подхода по плану: 20 вместо 200 */
  assert.match(sp(a.get(`kgDoubt(${item('squat', ['bb', 'rack'], {kgPlan:[200], kgU:'kg'})},[20],0).text`)), /меньше, чем в плане \(200 кг\)/);
});

test('one ceiling for the log and the plan: 500 kg (1000 kg for leg press and hack squat); above it — refused, not asked', () => {
  const a = loadApp({lang:'ru'});
  assert.deepEqual(a.json(`(r=>({...r,msg:r.msg.replace(/\u00a0/g,' ')}))(readSetInput('5000','3',EXI.squat))`), {bad:'kg', msg:'Вес не принят: в журнале — до 500 кг.'});
  assert.deepEqual(a.json(`readSetInput('500','3',EXI.squat)`), {kg:500, reps:3});
  assert.equal(a.get(`kgMaxOf(${item('legpress', ['legpress'])})`), 1000);
  assert.equal(a.get(`kgMaxOf(EXI.legpress)`), 1000, 'by the exercise alone too (plan files)');
  assert.equal(a.get(`kgMaxOf(${item('squat', ['bb', 'rack'])})`), 500);
  assert.equal(a.json(`readSetInput('1e308','3',EXI.squat).bad`), 'kg', '«1e308» is not a weight');
  const en = loadApp({lang:'en', nav:['en-US']});
  assert.match(sp(en.json(`readSetInput('2000','3',EXI.squat).msg`)), /up to 1102 lb\.$/);
  /* редактор плана — тот же потолок (cleanKg на чтении плана) */
  assert.deepEqual(a.json(`cleanCustomItem({id:'legpress',kg:[800]}).kg`), [800]);
  assert.equal(a.get(`cleanCustomItem({id:'squat',kg:[800]}).kg === undefined`), true);
});

test('a barbell weight that plates cannot make (200,25) — a hint after logging, not a refusal', () => {
  const a = loadApp({lang:'ru'});
  const sq = item('squat', ['bb', 'rack']);
  assert.match(a.get(`kgPlateNote(${sq},200.25)`), /Блинами такой вес не набрать: на штанге вес меняется хотя бы на 0,5 кг\. Записано как есть/);
  assert.equal(a.get(`kgPlateNote(${sq},202.5)`), '');
  assert.equal(a.get(`kgPlateNote(${sq},201)`), '', 'with 0,25 kg change plates 201 is possible');
  assert.equal(a.get(`kgPlateNote(${item('dbcurl', ['db'])},12.25)`), '', 'dumbbells — no plate hint');
  assert.deepEqual(a.json(`readSetInput('200,25','3',EXI.squat)`), {kg:200.25, reps:3}, 'logged as typed');
});

test('warm-up: «1e308» does not break it; a weight above the ceiling has no warm-up', () => {
  const a = loadApp({lang:'ru'});
  const sq = item('squat', ['bb', 'rack']);
  assert.equal(a.get(`warmupHtml(${sq},1e308)`), '');
  assert.equal(a.get(`warmupHtml(${sq},5000)`), '');
  assert.match(a.get(`warmupHtml(${sq},200)`), /Разминка к 200/);
});

test('plan editor reps: a message on 0, letters and minus; a question on 100; «5/4/3/2/1/1/1» then «2» gives the sets back', () => {
  const a = loadApp({lang:'ru'});
  a.get(`S.customs=[{id:'e',name:'E',items:[{id:'bbbench',sets:4,reps:'8'},{id:'pullup',sets:3}]}];S.custom='e';ensureCustoms(S);openCustom('e');S.mode='custom';plan=buildPlan()`);
  assert.match(a.get(`cpRepsCheck(0,'0').msg`), /от 1 до 999/);
  assert.match(a.get(`cpRepsCheck(0,'абв').msg`), /числом/);
  assert.match(a.get(`cpRepsCheck(0,'-3').msg`), /меньше одного/);
  assert.match(a.get(`cpRepsCheck(0,'100').ask`), /^Для подхода с весом это необычно много повторов\. Оставить 100\?$/);
  assert.equal(a.get(`cpRepsCheck(0,'12')`), null);
  assert.equal(a.get(`cpRepsCheck(1,'100')`), null, 'pull-ups without weight: the limit is 150');
  a.get(`customSetReps(0,'5/4/3/2/1/1/1')`);
  assert.deepEqual(a.json(`[customOf().items[0].reps,customOf().items[0].sets]`), ['5/4/3/2/1/1/1', 7]);
  a.get(`customSetReps(0,'2')`);
  assert.deepEqual(a.json(`[customOf().items[0].reps,customOf().items[0].sets]`), ['2', 4], 'the sets the plan had before the pyramid');
  /* число подходов меняли руками после пирамиды — оно остаётся */
  a.get(`customSetReps(0,'5/3/1');customSet(0,'sets',5);customSetReps(0,'3')`);
  assert.equal(a.json(`customOf().items[0].sets`), 5);
});
