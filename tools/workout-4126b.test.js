'use strict';
/* 4.126, часть Б: экран тренировки (замечания пятого прогона тестеров, сборка 4.124.0). Здесь — расчёты без страницы (модель
   приложения на языке сборки — tools/lang-model.js); экран, касания, окна и шрифт — tools/ui-check-4126b.mjs.
   · Артём Н7, Вера Н3: повторы в поле — только вписанные; цель — серой подсказкой, пустое поле — вопрос «Записать цель?»;
     вес подставляется с подписью, откуда он; «Записать следующий подход» на экране отдыха — с числами прошлого подхода;
   · Руслан Н3: блины на сторону у каждого подхода со штангой (кг, фунты, свой набор блинов);
   · Артём Н5: «Пропустить» — «сделать позже»: в конце вопрос о пропущенных (не отмеченных «Больно», с несделанными подходами). */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {loadApp} = require('./lang-model');
const day = n => { const x = new Date(); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - n); const p = v => String(v).padStart(2, '0'); return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`; };

/* свой план и начатая тренировка по нему (без страницы: workout — простой объект, как его собирает startWorkout) */
function setup(a, items, log = {}) {
  a.get(`S.units='kg';S.pain={off:[],pend:[],log:[]};S.customs=[{id:'t',name:'Пт тяга',items:${JSON.stringify(items)}}];S.custom='t';ensureCustoms(S);openCustom('t');
    LOG.data=${JSON.stringify(log)};plan=buildPlan({});var q=workoutQueue(plan);
    workout={queue:q,drafts:{},days:[todayKey()],skipped:[],later:[],gone:[],index:0,next:-1};`);
}
const defaults = (a, i) => a.json(`(()=>{const s=workout.queue[${i}],sg=suggest(s.it),prev=sg.prev?.s[s.k]||sg.prev?.s.filter(Boolean).slice(-1)[0];return workoutDefaults(s,sg,prev)})()`);
const record = (a, i, set) => a.get(`(()=>{const s=workout.queue[${i}],ses=todaySession(s.it.ex.id,true);while(ses.s.length<s.k)ses.s.push(null);ses.s[s.k]=${JSON.stringify(set)};markSession(ses,s.it,s.n,s.k);})()`);

/* ---------- п. 1: повторы не подставляются как факт ---------- */
test('reps are never put into the field as a value: the target is the placeholder, an empty field gets a question (Artem N7, Vera N3)', () => {
  const a = loadApp({lang:'ru'});
  /* первый раз, цель «6–10» — поле пустое, подсказка «цель 6–10», предложить нечего */
  setup(a, [{id:'bbbench', sets:3, reps:'6–10'}]);
  let d = defaults(a, 0);
  assert.equal(d.reps, ''); assert.equal(d.goal, 'цель 6–10'); assert.equal(d.offer, null);
  /* второй подход в той же тренировке: вес — как в прошлом подходе (с подписью), повторы — пусто; в вопросе — 8, «как в прошлом подходе» */
  record(a, 0, [60, 8]);
  d = defaults(a, 1);
  assert.equal(d.reps, '', 'the reps of the set above are not put into the field');
  assert.equal(d.kg, '60'); assert.equal(d.from, 'carried'); assert.equal(a.get(`wvKgFromText('${d.from}')`), 'как в прошлом подходе');
  assert.deepEqual(d.offer, {v:'8', from:'carried'}); assert.equal(d.carry, '8');
  /* Вера Н3: в прошлый раз 60 × 8 — цель «на 1 повтор больше»: в поле не «9», а подсказка «цель 9»; вес — «как в прошлый раз» */
  setup(a, [{id:'bbbench', sets:3, reps:'6–10'}], {bbbench:[{d:day(3), target:3, rp:'6–10', s:[[60, 8], [60, 8], [60, 8]]}]});
  d = defaults(a, 0);
  assert.equal(d.reps, ''); assert.equal(d.goal, 'цель 9'); assert.deepEqual(d.offer, {v:'9', from:'aim'});
  assert.equal(d.kg, '60'); assert.equal(a.get(`wvKgFromText('${d.from}')`), 'как в прошлый раз');
  /* Артём Н7: в прошлый раз все подходы на верхней границе — вес прибавлен (с подписью), повторы — пусто, цель — нижняя граница */
  setup(a, [{id:'bbbench', sets:3, reps:'6–10'}], {bbbench:[{d:day(2), target:3, rp:'6–10', s:[[60, 10], [60, 10], [60, 10]]}]});
  d = defaults(a, 0);
  assert.equal(d.reps, ''); assert.equal(d.goal, 'цель 6'); assert.equal(d.from, 'up'); assert.equal(a.get(`wvKgFromText('up')`), 'прибавлен по журналу');
  assert.ok(Number(d.kg.replace(',', '.')) > 60);
  /* вписанное (черновик) и уже записанное — в поле, как раньше */
  a.get(`workout.drafts[workoutDraftKey(workout.queue[0])]={reps:'7'}`);
  assert.equal(defaults(a, 0).reps, '7');
  a.get(`delete workout.drafts[workoutDraftKey(workout.queue[0])]`); record(a, 0, [62.5, 6]);
  assert.equal(defaults(a, 0).reps, '6', 'a logged set is edited with its numbers');
  /* пирамида повторов своего плана — цель подхода, а не значение */
  setup(a, [{id:'squat', sets:3, reps:'5/3/1'}]);
  assert.deepEqual([0, 1, 2].map(i => [defaults(a, i).reps, defaults(a, i).goal]), [['', 'цель 5'], ['', 'цель 3'], ['', 'цель 1']]);
  /* удержание, секунды и метры — вопроса нет (секунды пишет таймер; пустое — ошибка, как раньше) */
  setup(a, [{id:'plank', sets:2}, {id:'farmer', sets:2}]);
  assert.equal(defaults(a, 0).offer, null); assert.equal(defaults(a, 2).offer, null);
  /* «Левая и правая отдельно»: стороны тоже пустые */
  setup(a, [{id:'dbrow', sets:2, reps:'8–12'}]);
  record(a, 0, [30, 10]);
  d = defaults(a, 1);
  assert.equal(d.l.reps, ''); assert.equal(d.r.reps, ''); assert.equal(d.l.carry, '10');
});

test('«Записать следующий подход» on the rest screen keeps the numbers of the set above — they are written on the button (4.114)', () => {
  const a = loadApp({lang:'ru'});
  setup(a, [{id:'bbbench', sets:3, reps:'6–10'}]);
  record(a, 0, [60, 8]);
  a.get('workout.next=1');
  assert.equal(a.get('workoutQuickSet().text'), '60 кг × 8');
  assert.deepEqual(a.json('[workoutQuickSet().kg, workoutQuickSet().reps]'), ['60', '8']);
  /* пирамида плана — следующая ступень плана, как раньше */
  setup(a, [{id:'squat', sets:3, reps:'5/3/1', kg:[100, 120, 140]}]);
  record(a, 0, [100, 5]);
  a.get('workout.next=1');
  assert.equal(a.get('workoutQuickSet().text'), '120 кг × 3');
});

test('the weight goes up only by the logged reps: 8 of 6–10 — the same weight, all at the top — heavier', () => {
  const a = loadApp({lang:'ru'});
  /* записано то, что вписали (8): прибавки нет — а прежде «Подход выполнен» записал бы подставленную цель */
  setup(a, [{id:'bbbench', sets:3, reps:'6–10'}], {bbbench:[{d:day(2), target:3, rp:'6–10', s:[[60, 8], [60, 8], [60, 8]]}]});
  assert.notEqual(a.get('suggest(workout.queue[0].it).tone'), 'up');
  assert.equal(a.get('suggest(workout.queue[0].it).kg'), 60);
  setup(a, [{id:'bbbench', sets:3, reps:'6–10'}], {bbbench:[{d:day(2), target:3, rp:'6–10', s:[[60, 10], [60, 10], [60, 10]]}]});
  assert.equal(a.get('suggest(workout.queue[0].it).tone'), 'up');
});

test('weight source tags: short words under the field; English', () => {
  const ru = loadApp({lang:'ru'}), en = loadApp({lang:'en'});
  const tags = a => ['same', 'today', 'pyramid', 'carried', 'plan', 'up', 'down', 'deload', 'draft', 'stored', 'none'].map(f => a.get(`wvKgFromText('${f}')`));
  assert.deepEqual(tags(ru), ['как в прошлый раз', 'как в прошлый раз', 'как в прошлый раз', 'как в прошлом подходе', 'по плану', 'прибавлен по журналу', 'снижен по журналу', 'снижен по подсказке', '', '', '']);
  assert.deepEqual(tags(en), ['same as last time', 'same as last time', 'same as last time', 'same as the last set', 'from the plan', 'raised per your log', 'lowered per your log', 'lowered per the tip', '', '', '']);
});

/* ---------- п. 6: блины на сторону у каждого подхода со штангой (Руслан Н3) ---------- */
test('plates per side for any barbell set: kg, pounds, own plates; not for dumbbells, lighter than the bar or a typo', () => {
  const a = loadApp({lang:'ru'});
  const it = id => `({...previewItem('${id}'),eqIds:${JSON.stringify(id === 'dbrow' ? ['db', 'bench'] : ['bb', 'rack'])}})`;
  const say = (id, kg) => { const h = a.get(`wvPlatesHtml(${it(id)}, '${kg}')`); return h ? h.match(/<span class="vh">([^<]*)<\/span>/)[1] : ''; };
  assert.equal(say('deadlift', '142,5'), '25, 25, 10, 1,25 кг');
  assert.equal(say('deadlift', '120'), '25, 25 кг');
  assert.equal(say('deadlift', '20'), 'пустой гриф 20 кг');
  assert.equal(say('deadlift', '15'), '', 'lighter than the bar — no line');
  assert.equal(say('deadlift', '5000'), '', 'above the ceiling — no line');
  assert.equal(say('deadlift', 'абв'), '');
  assert.equal(say('dbrow', '30'), '', 'dumbbells — no plates');
  assert.match(a.get(`wvPlatesHtml(${it('deadlift')}, '120')`), /^<span class="wv-pl-t">На сторону:<\/span><span class="wv-pl-c" aria-hidden="true">.*class="pl pl-25"/);
  /* фунты: блины в фунтах, гриф 45 (Руслан: 440 — 45·45·45·45·10·5·2,5) */
  a.get(`S.units='lb'`);
  assert.equal(say('deadlift', '440'), '45, 45, 45, 45, 10, 5, 2,5 фунта');
  assert.equal(say('deadlift', '315'), '45, 45, 45 фунтов');
  /* свой набор блинов («Гриф и блины») — по нему; не собрать — сколько не хватает */
  a.get(`S.units='kg';GEAR_UNITS.kg.plates=[20,10,5,2.5,1.25]`);
  assert.equal(say('deadlift', '142,5'), '20, 20, 20, 1,25 кг');
  a.get(`GEAR_UNITS.kg.plates=[20,10]`);
  assert.equal(say('deadlift', '145'), '20, 20, 20 кг (= 140, не хватает 5)');
  const en = loadApp({lang:'en'});
  en.get(`S.units='kg'`);
  assert.match(en.get(`wvPlatesHtml(${it('deadlift')}, '120')`), /^<span class="wv-pl-t">Per side:<\/span>.*<span class="vh">25, 25 kg<\/span>$/);
});

/* ---------- п. 4: «Пропустить» — сделать позже, в конце вопрос (Артём Н5) ---------- */
test('skipped with «Пропустить» and not done — offered at the end, in workout order; not after «Больно», not when done', () => {
  const a = loadApp({lang:'ru'});
  setup(a, [{id:'legpress', sets:2}, {id:'cablerow', sets:2}, {id:'pecdeck', sets:2}, {id:'legcurl', sets:2}]);
  const ids = a.json('[...new Set(workout.queue.map(s=>s.it.ex.id))]');
  assert.ok(ids.length >= 3, JSON.stringify(ids));
  a.get(`workout.skipped=['${ids[2]}','${ids[0]}'];workout.later=['${ids[2]}','${ids[0]}']`);
  assert.deepEqual(a.json('workoutLaterOpen()'), [ids[0], ids[2]], 'in the order of the workout');
  /* «Больно» — не предлагать */
  a.get(`S.pain.log.push({id:'${ids[2]}',d:todayKey(),how:'removed'})`);
  assert.deepEqual(a.json('workoutLaterOpen()'), [ids[0]]);
  /* пропущенное «Больно» того же движения (не «Пропустить») — не предлагать */
  a.get(`workout.skipped.push('${ids[1]}')`);
  assert.deepEqual(a.json('workoutLaterOpen()'), [ids[0]]);
  /* сделано (записано после «Вернуть» и снова пропущено) — не предлагать */
  for (const i of [0, 1]) record(a, i, [100, 10]);
  assert.deepEqual(a.json('workoutLaterOpen()'), []);
});
