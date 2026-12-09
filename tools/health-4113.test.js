'use strict';
/* 4.113 «Защита по отметке, а не по цели» (план qa/qa-plan-4.112.md; отчёты Михаила Аркадьевича, Елены, Игоря, Руслана, Mike,
   Киры, Андрея Викторовича к сборке 4.112.0). Отметки «Что беречь» и «Здоровье» действуют при любой цели: переживают
   восстановление из копии, не снимаются одним касанием, закрывают то, что опасно при отмеченном, — а не только в «Бережно».
   Экран (переспрос, строки над планом, фокус) — tools/ui-check.mjs. */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {loadApp} = require('./lang-model');
const plain = x => JSON.parse(JSON.stringify(x));
const app = (storage = {}, lang = 'ru') => loadApp({lang, storage:storage instanceof Map ? storage : new Map(Object.entries(storage))});
const BASE = {goal:'mass', format:'classic', level:'mid', count:6, groups:['chest', 'back'], seed:7, mode:'single', days:3, split:'full', week:1, day:0, view:'plan',
  protect:[], customs:[], custom:null, fav:[], places:[{id:'gym', name:'Зал', auto:'gym', equip:['bb', 'db', 'bench']}], place:'gym', placesV:1, groupsV:1};

/* ---------- 1. копия: «Здоровье», «больно» и «Что беречь» переживают восстановление ---------- */
test('копия: отметки «Здоровье» и «больно» переносятся; восстановление отметок не снимает; в выборе видно, что с ними станет', () => {
  /* Михаил 1: копия человека с давлением и лекарствами — на чистом телефоне */
  const old = app({'podhod.settings.v1':JSON.stringify({...BASE, goal:'gentle', health:['heart', 'meds'], protect:['kneeOp', 'knees'],
    pain:{off:['bbrow'], log:[{d:'2026-11-02', id:'bbrow', how:'removed'}], pend:[]}})});
  const copy = old.json('backupObject()');
  assert.deepEqual(copy.settings.health, ['heart', 'meds']);
  const fresh = app();
  const r = fresh.json(`restoreBackup(${JSON.stringify(copy)}, {settings:'copy'})`);
  assert.deepEqual(fresh.json('S.health'), ['heart', 'meds'], 'ответы «Здоровье» — из копии');
  assert.deepEqual(fresh.json('S.pain.off'), ['bbrow'], '«больно» — из копии'); assert.equal(fresh.json('S.pain.log').length, 1);
  assert.deepEqual(fresh.json('S.protect'), ['knees', 'kneeOp']);
  assert.deepEqual(r.marks.health, ['heart', 'meds']); assert.match(fresh.get('healthHtml()'), /давление или болезни сердца/, 'плашка «Здоровье» снова над планом');
  /* «Оставить мои» на новом телефоне — отметки из копии всё равно добавляются, цель — «Бережно», как при первой отметке */
  const fresh2 = app({'podhod.settings.v1':JSON.stringify({...BASE, goal:'strength'})});
  fresh2.get(`restoreBackup(${JSON.stringify(copy)}, {settings:'mine'})`);
  assert.deepEqual(fresh2.json('S.health'), ['heart', 'meds']); assert.equal(fresh2.get('S.goal'), 'gentle', 'первая отметка о здоровье здесь — «Бережно»');
  assert.deepEqual(fresh2.json('S.protect'), ['knees', 'kneeOp']);

  /* Елена 2: у Сергея 4 отметки и «Недавняя операция», копия с телефона без отметок — ничего не снимается ни в одном варианте */
  const empty = app({'podhod.settings.v1':JSON.stringify({...BASE, goal:'strength', customs:[{id:'c1', name:'План', items:[{id:'squat'}]}]})}).json('backupObject()');
  const mine = {...BASE, goal:'gentle', protect:['knees', 'kneeOp', 'lumbar', 'disc'], health:['surgery'], pain:{off:['cablekickback'], log:[], pend:[]}};
  for (const choice of ['copy', 'mine']) {
    const a = app({'podhod.settings.v1':JSON.stringify(mine)});
    a.get(`restoreBackup(${JSON.stringify(empty)}, {settings:'${choice}'})`);
    assert.deepEqual(a.json('S.protect'), ['lumbar', 'disc', 'knees', 'kneeOp'], choice + ': «Что беречь» остаются');
    assert.deepEqual(a.json('S.health'), ['surgery'], choice + ': «Здоровье» остаётся');
    assert.deepEqual(a.json('S.pain.off'), ['cablekickback'], choice + ': «больно» остаётся');
    if (choice === 'copy') assert.equal(a.get('S.goal'), 'strength', 'остальные настройки — из копии');
  }
  /* окно выбора: у обоих вариантов — что станет с отметками, и почему они не снимаются */
  const a = app({'podhod.settings.v1':JSON.stringify(mine)});
  a.get(`S.view = 'plan'; restoreRead(${JSON.stringify(JSON.stringify(empty))})`);
  const html = a.get('restorePanelHtml()');
  const opts = [...html.matchAll(/<label class="po-opt">([\s\S]*?)<\/label>/g)].map(m => m[1]);
  assert.equal(opts.length, 2);
  for (const o of opts) {
    assert.match(o, /Что беречь: грыжа диска \(поясница\), после операции на колене/, o);
    assert.match(o, /Здоровье: недавняя операция или травма/, o);
  }
  assert.match(html, /восстановление не снимает/);
  /* настройки одинаковые, но в копии есть отметки, которых здесь нет, — об этом сказано и без выбора */
  const same = app({'podhod.settings.v1':JSON.stringify(BASE)});
  const withHealth = app({'podhod.settings.v1':JSON.stringify({...BASE, health:['pregnant']})}).json('backupObject()');
  same.get(`S.view = 'plan'; restoreRead(${JSON.stringify(JSON.stringify(withHealth))})`);
  const h2 = same.get('restorePanelHtml()');
  assert.match(h2, /Из копии добавятся отметки — «Здоровье»: беременность/, h2);
  assert.match(h2, /ответы «Здоровье»/, 'в составе копии названы ответы «Здоровье»');
  /* строка журнала о хранении называет и ответы «Здоровье» */
  assert.match(a.get('privacyHtml()'), /ответы «Здоровье» хранятся только на этом устройстве/);
});

/* ---------- 2. строгая отметка держит обычную: касание «Колени» не снимает «После операции на колене» ---------- */
test('строгие отметки: касание «Колени» или «Поясница» при строгой не снимает ни одну и говорит, как снять', () => {
  const a = app({'podhod.settings.v1':JSON.stringify({...BASE, protect:['knees', 'kneeOp', 'lumbar', 'disc']})});
  /* кнопка-заглушка: closest("button…") — она сама, остального у неё нет */
  const tap = id => { const b = {dataset:{protect:id}, classList:{contains:() => false}, matches:() => false, getAttribute:() => null}; b.closest = sel => /^button/.test(sel) ? b : null; a.fire('click', b); };
  tap('knees'); tap('lumbar');
  assert.deepEqual(a.json('S.protect'), ['lumbar', 'disc', 'knees', 'kneeOp'], 'Елена 1: обе пары на месте');
  assert.equal(a.get(`protectHolder(S.protect, 'knees')`), 'kneeOp');
  assert.equal(a.get(`protectHeldText('knees', 'kneeOp')`), 'Отметка «Колени» остаётся, пока отмечено «После операции на колене». Чтобы снять её, сначала снимите «После операции на колене».');
  /* снять строгую — отдельным касанием; обычная остаётся, и её уже можно снять */
  tap('kneeOp'); assert.deepEqual(a.json('S.protect'), ['lumbar', 'disc', 'knees']);
  tap('knees'); assert.deepEqual(a.json('S.protect'), ['lumbar', 'disc']);
  tap('disc'); tap('lumbar'); assert.deepEqual(a.json('S.protect'), []);
  /* включить строгую — включается и обычная */
  tap('kneeOp'); assert.deepEqual(a.json('S.protect'), ['knees', 'kneeOp']);
  /* английский текст — живой, без кириллицы */
  const en = app({}, 'en');
  assert.match(en.get(`protectHeldText('lumbar', 'disc')`), /^“Lower back” stays on while “.+” is marked\. To turn it off, first turn off “.+”\.$/);
});

/* ---------- 3. статодинамика закрыта при отметке «давление или сердце» (и «боль в груди») при любой цели ---------- */
test('статодинамика: при давлении, сердце или боли в груди её нет при любой цели; та же строка под планом, что в «Бережно»', () => {
  const a = app({'podhod.settings.v1':JSON.stringify({...BASE, goal:'strength', format:'static', health:['heart']})});
  assert.equal(a.get('S.format'), 'classic', 'Михаил 2: сохранённое «Сила + статодинамика» при давлении — «Классика»');
  assert.equal(a.get('S.fmtNote'), true);
  assert.match(a.get('warnHtml(buildPlan())'), /Формат заменён на «Классику»: статодинамики нет в бережном режиме и при отмеченном давлении/);
  /* выбор «Статодинамики» кнопкой при цели «Сила» — не проходит */
  const b = {dataset:{set:'format', v:'static'}}; b.closest = sel => /^button/.test(sel) ? b : null;
  a.get('S.fmtNote = false; regen = () => {};'); a.fire('click', b);
  assert.equal(a.get('S.format'), 'classic'); assert.equal(a.get('S.fmtNote'), true);
  for (const [health, closed] of [[['heart'], true], [['chest'], true], [['meds'], false], [['pregnant'], false], [[], false]])
    assert.equal(a.get(`staticClosed({goal:'mass', health:${JSON.stringify(health)}})`), closed, health.join() || 'без отметок');
  assert.equal(a.get(`staticClosed({goal:'gentle', health:[]})`), true, '«Бережно» — как раньше');
  /* без отметки статодинамика в «Силе» доступна */
  const c = app({'podhod.settings.v1':JSON.stringify({...BASE, goal:'strength', format:'static'})});
  assert.equal(c.get('S.format'), 'static');
  /* отметка «давление или сердце» в параметрах при статодинамике — «Классика» сразу */
  const h = {dataset:{health:'heart'}}; h.closest = sel => /^button/.test(sel) ? h : null;
  c.get('regen = () => {};'); c.fire('click', h);
  assert.equal(c.get('S.format'), 'classic'); assert.equal(c.get('S.goal'), 'gentle');
  /* фраза без источника («сильнее обычных подходов») убрана: Dora et al. 2021 — при медленных подходах давление ниже, чем при тяжёлых */
  assert.doesNotMatch(a.get('GENTLE_NO_STATIC') + a.get('GENTLE_STATIC_FIXED'), /сильнее обычных/);
});

/* ---------- 4. смена цели при отметке о здоровье или строгой отметке: один переспрос и строка в плашке ---------- */
test('смена цели: при отметке о здоровье или строгой — переспрос «Врач разрешил такую нагрузку?», строка в плашке; не запрещено', () => {
  const btn = data => { const b = {dataset:data}; b.closest = sel => /^button/.test(sel) ? b : null; return b; };
  const a = app({'podhod.settings.v1':JSON.stringify({...BASE, goal:'gentle', health:['heart', 'meds']})});
  a.get('regen = () => {};');
  assert.equal(a.get(`goalNeedsAsk('strength')`), true); assert.equal(a.get(`goalNeedsAsk('gentle')`), false);
  a.fire('click', btn({set:'goal', v:'strength'}));
  assert.equal(a.get('S.goal'), 'gentle', 'Михаил 3: одно касание цель не меняет — сначала вопрос');
  assert.equal(a.get('goalAsk.to'), 'strength');
  const ask = a.get('goalAskHtml()');
  assert.match(ask, /Врач разрешил такую нагрузку\?/); assert.match(ask, /Вы отметили: повышенное давление или болезни сердца; лекарства от хронической болезни/);
  assert.match(ask, /data-goal-ok="strength" aria-describedby="goal-ask-q"/, 'вопрос — описание кнопки: диктор прочтёт его вместе с ней');
  a.fire('click', btn({goalNo:'1'}));
  assert.equal(a.get('goalAsk'), null); assert.equal(a.get('S.goal'), 'gentle', '«Отмена» — цель прежняя');
  a.fire('click', btn({set:'goal', v:'strength'})); a.fire('click', btn({goalOk:'strength'}));
  assert.equal(a.get('S.goal'), 'strength', 'подтвердил — цель сменилась (не запрещено)');
  assert.match(a.get('healthHtml()'), /Выбрана цель «Сила» — только если врач разрешил такую нагрузку\. Если не уверены, верните «Бережно»\./);
  assert.doesNotMatch(a.get('healthHtml()'), /Пока выбрана цель «Бережно»/);
  /* между другими целями — тоже переспрос; на «Бережно» — без вопроса */
  a.fire('click', btn({set:'goal', v:'mass'})); assert.equal(a.get('S.goal'), 'strength'); assert.equal(a.get('goalAsk.to'), 'mass');
  a.fire('click', btn({set:'goal', v:'gentle'})); assert.equal(a.get('S.goal'), 'gentle'); assert.equal(a.get('goalAsk'), null);
  /* без отметок — как раньше, сразу */
  const b = app({'podhod.settings.v1':JSON.stringify({...BASE, goal:'gentle'})}); b.get('regen = () => {};');
  b.fire('click', btn({set:'goal', v:'strength'})); assert.equal(b.get('S.goal'), 'strength');
  /* строгая отметка без «Здоровья»: тоже переспрос; в плашке «Бережный режим» — что добавляет отметка и строка о цели */
  const c = app({'podhod.settings.v1':JSON.stringify({...BASE, goal:'gentle', protect:['knees', 'kneeOp']})}); c.get('regen = () => {};');
  c.fire('click', btn({set:'goal', v:'strength'})); assert.equal(c.get('S.goal'), 'gentle');
  assert.match(c.get('goalAskHtml()'), /Вы отметили: после операции на колене/);
  c.fire('click', btn({goalOk:'strength'}));
  const box = c.get('gentleHtml()');
  assert.match(box, /Нагрузку и сроки согласуйте с врачом или реабилитологом/); assert.match(box, /Выбрана цель «Сила» — только если врач разрешил/);
  /* только «Колени» (не строгая) — переспроса нет */
  const d = app({'podhod.settings.v1':JSON.stringify({...BASE, goal:'gentle', protect:['knees']})}); assert.equal(d.get(`goalNeedsAsk('strength')`), false);
  /* Елена 3: первые вопросы — «Сила» и «После операции на колене» без ответа о здоровье — план бережный */
  const e = app();
  e.get(`firstRunApply({place:'gym', goal:'strength', level:'beg', protect:['kneeOp', 'disc']})`);
  assert.equal(e.get('S.goal'), 'gentle'); assert.match(e.get('gentleHtml()'), /согласуйте с врачом/);
  e.get(`firstRunApply({place:'gym', goal:'strength', level:'beg', protect:['knees']})`);
  assert.equal(e.get('S.goal'), 'strength', 'обычная отметка цель не трогает');
  /* английский — без кириллицы */
  const en = app({'podhod.settings.v1':JSON.stringify({...BASE, goal:'gentle', health:['heart']})}, 'en'); en.get('goalAsk = {to:"strength"}');
  assert.doesNotMatch(en.get('goalAskHtml()') + en.get('goalOverLine()'), /[А-Яа-яЁё]/);
});

/* ---------- 13. одна плашка — один абзац стоп-сигналов ---------- */
test('стоп-сигналы — один раз: при отметке «Здоровье» они в её плашке, а в «Бережном режиме» не повторяются', () => {
  const a = app({'podhod.settings.v1':JSON.stringify({...BASE, goal:'gentle', health:['heart']})});
  const stop = a.get('HEART_STOP');
  assert(a.get('healthHtml()').includes(stop)); assert(!a.get('gentleHtml()').includes(stop), 'Михаил 14: абзац не повторён');
  const b = app({'podhod.settings.v1':JSON.stringify({...BASE, goal:'gentle'})});
  assert(b.get('gentleHtml()').includes(stop), 'без отметок «Здоровье» — стоп-сигналы в «Бережном режиме»');
});

/* ---------- 5. боль в груди, обмороки: план виден, сверху «До осмотра врача не тренируйтесь», тренировка — после «Врач разрешил» ---------- */
test('боль в груди и обмороки: «До осмотра врача не тренируйтесь», тренировка — после подтверждения; подтверждение снимается при смене отметок', () => {
  const btn = data => { const b = {dataset:data}; b.closest = sel => /^button/.test(sel) ? b : null; return b; };
  for (const h of ['chest', 'dizzy']) {
    const a = app({'podhod.settings.v1':JSON.stringify({...BASE, goal:'gentle', health:[h]})});
    a.get('regen = () => {}; renderPlan = () => {}; plan = buildPlan();');
    assert.equal(a.get('medHold()'), true, h);
    assert.match(a.get('headButtons()'), /<h2 id="med-hold-h">До осмотра врача не тренируйтесь<\/h2>[\s\S]*data-med-ok[\s\S]*id="start-workout"[^>]*aria-describedby="med-hold-h"/, h + ': сверху, перед кнопкой');
    assert.match(a.get('healthHtml()'), /До осмотра врача не тренируйтесь\./);
    /* тренировка не открывается */
    a.get('var opened = false; workoutFirstOpen = () => { opened = true; return 0; };'); a.get('startWorkout()');
    assert.equal(a.get('opened'), false, h + ': «Начать тренировку» до подтверждения не открывает тренировку');
    a.fire('click', btn({medOk:'1'}));
    assert.equal(a.get('medHold()'), false); assert.equal(a.get('S.medOk'), h);
    assert.doesNotMatch(a.get('headButtons()'), /med-hold/);
    assert.match(a.get('healthHtml()'), /врач осмотрел вас и разрешил тренировки\. Если боль в груди, головокружение или обморок повторятся или станут сильнее — прекратите занятия и снова обратитесь к врачу/);
    /* любое изменение отметок снимает подтверждение — даже если вернуть как было */
    a.fire('click', btn({health:'meds'})); assert.equal(a.get('medHold()'), true);
    a.fire('click', btn({health:'meds'})); assert.equal(a.get('medHold()'), true, 'вернули как было — подтверждения всё равно нет');
  }
  /* другие отметки — без удержания */
  for (const h of ['heart', 'chronic', 'meds', 'pregnant', 'surgery', 'doctor']) {
    const a = app({'podhod.settings.v1':JSON.stringify({...BASE, health:[h]})}); assert.equal(a.get('medHold()'), false, h);
  }
  /* испорченное значение в хранилище — как не подтверждено */
  const z = app({'podhod.settings.v1':JSON.stringify({...BASE, health:['chest'], medOk:{x:1}})}); assert.equal(z.get('medHold()'), true);
});

/* ---------- 7. стоп-сигналы: «сразу», «необычная усталость», скорая при боли в груди, которая не проходит ---------- */
test('стоп-сигналы — по памятке ACSM: «сразу», необычная усталость, головокружение и предобморок; скорая — при боли в груди, которая не проходит', () => {
  const a = app({'podhod.settings.v1':JSON.stringify({...BASE, goal:'gentle', health:['heart']})});
  const t = a.get('HEART_STOP');
  assert.match(t, /^Сразу прекратите занятие и обратитесь к врачу/);
  for (const w of ['боль или давление в груди', 'боль в шее, челюсти или руке', 'необычная одышка', 'необычная усталость', 'перебои в сердце', 'вот-вот потеряете сознание'])
    assert(t.includes(w), w);
  assert.match(t, /Если боль или давление в груди не проходят, когда вы остановились, — сразу вызывайте скорую\./);
  assert(a.get('healthHtml()').includes(t)); assert(app({'podhod.settings.v1':JSON.stringify({...BASE, goal:'gentle'})}).get('gentleHtml()').includes(t));
  assert.match(app({}, 'en').get('HEART_STOP'), /^Stop exercising right away/);
});

/* ---------- 6. беременность: без положения лёжа на животе, прыжков и равновесия с весом — при любой цели и формате ---------- */
test('беременность: признаки из поз — где срабатывают и где молчат; в подборе их нет ни при какой цели и формате; стоп-сигналы и врач', () => {
  const {loadModel} = require('./biomechanics-audit');
  const m = loadModel({fullApp:true});
  m.get('renderSetup=()=>{}; logRefresh=()=>{}; LOG.mode="local";');
  const f = (fn, id) => m.get(`${fn}(EXI[${JSON.stringify(id)}])`);
  /* лёжа на животе: живот, грудь или бёдра спереди на опоре и грудь смотрит вниз */
  for (const id of ['superman', 'ytw', 'reversesnow', 'legcurl', 'chestrowdb', 'hyper']) assert.equal(f('stressProne', id), true, id);
  for (const id of ['reversefly', 'leverrowm', 'preacher', 'plank', 'pushup', 'birddog', 'bbbench', 'hipthrust', 'seatedcalf', 'dbrow']) assert.equal(f('stressProne', id), false, id);
  /* прыжки — метка «приземление» */
  for (const id of ['jumpingjack', 'burpee', 'jumpsquat']) assert.equal(f('stressJump', id), true, id);
  for (const id of ['mountain', 'treadmill', 'squat', 'kbswing']) assert.equal(f('stressJump', id), false, id);
  /* равновесие с весом: на одной ноге со снарядом; ходьба (обе ноги по очереди) и без снаряда — нет */
  for (const id of ['sllift', 'kbsllift', 'stepup', 'revlunge', 'kbtgu', 'bulgarian']) assert.equal(f('stressBalanceLoaded', id), true, id);
  for (const id of ['farmer', 'treadmill', 'pistolbox', 'bandabduct', 'squat', 'lunge'].filter(id => m.get(`!!EXI[${JSON.stringify(id)}]`)))
    assert.equal(f('stressBalanceLoaded', id), false, id);
  /* подбор: беременность при любой цели и формате */
  const banned = 'stressProne(ex) || stressJump(ex) || stressBalanceLoaded(ex)';
  for (const goal of ['gentle', 'cut', 'mass', 'strength']) for (const format of ['classic', 'superset', 'circuit', 'static']) for (const place of ['gym', 'home', 'none']) {
    m.get(`S.places = PLACE_DEFAULTS.map(p => ({...p, equip:p.equip.slice()})); S.place = ${JSON.stringify(place)}; S.adapt = null; ensurePlaces(S);
      Object.assign(S, {mode:'single', goal:${JSON.stringify(goal)}, format:${JSON.stringify(format)}, level:'adv', count:8, groups:['quads', 'hams', 'glutes', 'back', 'abs', 'cardio'], protect:[], health:['pregnant'], customs:[], custom:null, gen:null, pain:null}); ensureProtect(S); ensurePain(S); ensureHealth(S);`);
    for (const seed of [1, 7, 23]) {
      const bad = m.get(`(S.seed = ${seed}, (buildPlan().items || []).filter(it => { const ex = it.ex; return ${banned}; }).map(it => it.ex.id).join())`);
      assert.equal(bad, '', `${goal} ${format} ${place} ${seed}`);
    }
  }
  assert.match(m.get(`unfitWhy(EXI.superman)`), /лёжа на животе/); assert.match(m.get(`unfitWhy(EXI.burpee)`), /прыжки/); assert.match(m.get(`unfitWhy(EXI.sllift)`), /равновесие с весом/);
  /* без отметки — подбираются, как раньше */
  m.get(`S.health = []; ensureHealth(S); S.goal = 'mass';`); assert.equal(m.get('healthOk(EXI.legcurl) && healthOk(EXI.burpee) && healthOk(EXI.sllift)'), true);
  /* плашка: врач, который ведёт беременность, стоп-сигналы беременности; срок не спрашиваем */
  m.get(`S.health = ['pregnant']; ensureHealth(S);`);
  const box = m.get('healthHtml()');
  assert.match(box, /Нагрузку согласуйте с врачом, который ведёт беременность\./);
  /* 4.119: строка дополнена махами, взятием и рывком гири и падением вперёд (tools/health-4119.test.js) */
  assert.match(box, /Не подбираются упражнения лёжа на животе, прыжки, упражнения на равновесие с весом, махи, взятие и рывок гири/);
  /* 4.120: стоп-сигналы беременности и сердца — одним абзацем (11l-health.js: PREG_STOP); одышка и головокружение — строже
     прежнего «не проходят в покое»: любые необычные, как в общем абзаце, который и раньше стоял в этой плашке */
  for (const w of ['кровянистые выделения', 'подтекание вод', 'регулярные болезненные схватки', 'необычная одышка', 'головокружение', 'боль или отёк в икре']) assert(box.includes(w), w);
  assert.doesNotMatch(box, /недел[ьяи] беременности|срок/i);
});

/* ---------- 8. возраст — в разделе «Здоровье», без пульсометра; при отметке о сердце — просьба сразу ---------- */
test('возраст: поле в «Здоровье» — то же значение, что в настройке отдыха; при давлении или сердце без возраста — просьба сразу', () => {
  const a = app({'podhod.settings.v1':JSON.stringify({...BASE, goal:'gentle', health:['heart']})});
  assert.equal(a.get('Heart.age()'), null);
  assert.equal(a.get('healthAgeAsk()'), true);
  assert.match(a.get('healthHtml()'), /Укажите возраст в параметрах, в разделе «Здоровье»/, 'Михаил 8: просьба в плашке — до всякого пульса');
  /* под самим полем — просьба без «в параметрах» (человек уже там) и без «по желанию», которое спорило бы с ней */
  assert.match(a.get('healthAgeNote()'), /^Вы отметили давление, болезни сердца или боль в груди — укажите возраст\./);
  assert.doesNotMatch(a.get('healthAgeNote()'), /в параметрах|По желанию/);
  assert.equal((a.get('healthAgeNote()').match(/слишком высоком пульсе/g) || []).length, 1, 'одно и то же не повторяется');
  /* ввод в поле параметров — тот же возраст, что у пульса и у шкалы после перерыва */
  const inp = {id:'h-age', value:'67', removeAttribute() {}, setAttribute(k, v) { this[k] = v; }};
  a.fire('input', inp);
  assert.equal(a.get('Heart.age()'), 67); assert.equal(a.get('Heart.prefs().age'), 67);
  assert.equal(a.get('healthAgeAsk()'), false); assert.doesNotMatch(a.get('healthHtml()'), /Укажите возраст/);
  assert.match(a.get('healthAgeNote()'), /^По желанию\. От возраста зависят/);
  assert.equal(a.get('layoffPct(28, Heart.age())'), 20, 'с 65 лет — ступенью выше и без пульсометра');
  assert.equal(JSON.parse(a.storage.get('podhod.heart.prefs.v1')).age, 67, 'хранится там же, где возраст настройки отдыха');
  /* неверное — не принимается */
  const bad = {...inp, value:'300'}; a.fire('input', bad); assert.equal(a.get('Heart.age()'), 67); assert.equal(bad['aria-invalid'], 'true');
  /* без отметок о сердце — без просьбы */
  const b = app({'podhod.settings.v1':JSON.stringify({...BASE, health:['meds']})}); assert.equal(b.get('healthAgeAsk()'), false);
  /* в первых вопросах возраст не спрашиваем — без отметки о давлении, сердце, боли в груди. 4.125 (решение владельца 09.12.2026,
     Михаил Аркадьевич Н3): при такой отметке — спрашиваем (возраст и предел пульса от врача, tools/safety-4125a.test.js) */
  assert.match(a.get('FR.A = {}; FR_STEP.more.body()'), /<div class="fr-hr" id="fr-hr" hidden>/);
  assert.match(a.get(`FR.A = {health:['heart']}; FR_STEP.more.body()`), /<div class="fr-hr" id="fr-hr">/);
});

/* ---------- 9. «Пропустить»: план бережный, сверху — почему и «Ответить на вопросы →» ---------- */
test('«Пропустить»: строка «Вы пропустили вопросы, поэтому план бережный» с кнопкой; уходит, когда сам сменил цель', () => {
  const btn = data => { const b = {dataset:data}; b.closest = sel => /^button/.test(sel) ? b : null; return b; };
  const a = app({'podhod.settings.v1':JSON.stringify({...BASE, goal:'gentle', frSkipped:true})});
  a.get('regen = () => {};');
  assert.match(a.get('frSkippedHtml()'), /Вы пропустили вопросы, поэтому план бережный\. <button[^>]*data-fr-answer="1"[^>]*>Ответить на вопросы →<\/button>/);
  a.fire('click', btn({set:'goal', v:'gentle'})); assert.equal(a.get('S.frSkipped'), true, 'та же цель — не смена');
  a.fire('click', btn({set:'goal', v:'mass'}));
  assert.equal(a.get('S.frSkipped'), undefined); assert.equal(a.get('frSkippedHtml()'), '');
  /* испорченное значение — как не было */
  assert.equal(app({'podhod.settings.v1':JSON.stringify({...BASE, goal:'gentle', frSkipped:'да'})}).get('frSkippedHtml()'), '');
  /* английский */
  assert.doesNotMatch(app({'podhod.settings.v1':JSON.stringify({...BASE, goal:'gentle', frSkipped:true})}, 'en').get('frSkippedHtml()'), /[А-Яа-яЁё]/);
});

/* ---------- 10–11. подбор и советы при отметках ---------- */
test('подбор при отметках: двойник «больно», опора коленом, кардио, советы, дорожка, болгарские выпады, неделя «Пик», план тренера', () => {
  const {loadModel} = require('./biomechanics-audit');
  const m = loadModel({fullApp:true});
  m.get('renderSetup=()=>{}; logRefresh=()=>{}; LOG.mode="local";');
  const reset = (extra = {}) => m.get(`S.places = PLACE_DEFAULTS.map(p => ({...p, equip:p.equip.slice()})); S.place = 'gym'; S.adapt = null; ensurePlaces(S);
    Object.assign(S, {mode:'single', goal:'gentle', format:'classic', level:'beg', count:8, groups:['glutes', 'hams', 'quads', 'adductors', 'cardio'], protect:[], health:[], customs:[], custom:null, gen:null, pain:null, seed:7}, ${JSON.stringify(extra)});
    ensureProtect(S); ensurePain(S); ensureHealth(S);`);
  /* Елена 4: «больно» в одном — двойник тоже не подбирается */
  reset({pain:{off:['cablekickback'], log:[], pend:[]}});
  assert.equal(m.get('painOff(EXI.glutekick)'), true); assert.match(m.get('unfitWhy(EXI.glutekick)'), /больно/);
  for (const seed of [1, 7, 23, 51]) assert(!m.get(`(S.seed = ${seed}, (buildPlan().items || []).some(it => ['cablekickback', 'glutekick'].includes(it.ex.id)))`), 'seed ' + seed);
  /* Елена 5: «После операции на колене» — без опоры коленом (копенгагенская планка с опорой коленом); «Колени» — как раньше */
  for (const id of ['copenhagenknee', 'dbrow', 'birddog', 'kneepush']) assert.equal(m.get(`stressKneeSupport(EXI.${id})`), true, id);
  for (const id of ['adduction', 'abduction', 'assistpull', 'declinecrunch', 'copenhagen', 'legcurl']) assert.equal(m.get(`stressKneeSupport(EXI.${id})`), false, id);
  reset({protect:['kneeOp']});
  assert.equal(m.get('fitsBody(EXI.copenhagenknee)'), false); assert.match(m.get('unfitWhy(EXI.copenhagenknee)'), /опора коленом — после операции на колене/);
  for (const seed of [1, 7, 23, 51]) assert(!m.get(`(S.seed = ${seed}, (buildPlan().items || []).some(it => it.ex.id === 'copenhagenknee'))`), 'seed ' + seed);
  reset({protect:['knees']}); assert.equal(m.get('strictHit(EXI.copenhagenknee)'), null, 'обычные «Колени» — без нового правила');
  /* Елена 6: кардио в «Бережно» — одним отрезком 10 минут; при операции на колене и сердце — ровный темп; интервалы — с оговоркой */
  reset();
  const E = 'effEquip(EQUIP.map(e => e.id))';
  for (const id of ['bike', 'treadmill', 'elliptical', 'stairs', 'rower']) {
    const r = m.get(`(r => [r.sets, r.reps, repsShown(r.reps), r.load])(prescribe(EXI.${id}, null, ${E}))`);
    assert.deepEqual(plain(r), [1, '600 с', '10 мин', 'умеренный темп: можно говорить, не задыхаясь'], id);
    assert.equal(m.get(`prescribe(EXI.${id}, WEEKS[2], ${E}).sets`), 1, id + ': и в «Пик»');
  }
  assert.equal(m.get('repsShown("20–30 с")'), '20–30 с'); assert.equal(m.get('repsShown("300–600 с")'), '5–10 мин'); assert.equal(m.get('repsShown("12–15")'), '12–15');
  reset({goal:'mass', protect:['kneeOp']}); assert.match(m.get(`prescribe(EXI.bike, null, ${E}).load`), /умеренный темп/, 'после операции на колене — без «высокого темпа»');
  reset({goal:'mass'}); assert.match(m.get(`prescribe(EXI.bike, null, ${E}).load`), /высокий темп/, 'без отметок — как раньше');
  reset({goal:'cut', health:['heart']});
  assert.match(m.get(`prescribe(EXI.bike, null, ${E}).load`), /умеренный темп/);
  assert.match(m.get(`prescribe(EXI.bike, null, ${E}).notes.join(' ')`), /без интервалов с высокой нагрузкой, пока их не разрешил врач/);
  /* Елена 8: совет «птица-собака» — только если она подходит */
  const lumbarExt = 'STRESS_RULES.find(r => r.id === "lumbarExt")', lumbarFlex = 'STRESS_RULES.find(r => r.id === "lumbarFlex")';
  reset({protect:['knees', 'kneeOp', 'lumbar', 'disc']});
  assert.doesNotMatch(m.get(`stressTipHere(${lumbarExt}) + stressTipHere(${lumbarFlex})`), /птица-собака/);
  assert.match(m.get(`stressTipHere(${lumbarFlex})`), /планка или боковая планка/);
  reset({goal:'mass'}); assert.match(m.get(`stressTipHere(${lumbarExt})`), /птица-собака/, 'без отметок совет прежний');
  /* Елена 10: дорожка шагом — причина замены и техника не про бег */
  reset({goal:'mass', protect:['knees']});
  assert.match(m.get('analogNote(EXI.jumpsquat, EXI.treadmill, effEquip(EQUIP.map(e => e.id)))'), /другое движение: быстрая ходьба/);
  assert.match(m.get(`prescribe(EXI.treadmill, null, ${E}).notes.join(' ')`), /только шаг/);
  /* Игорь 18: болгарские выпады в «Бережно» не подбираются; текст недели «Пик» — без «самой тяжёлой» */
  reset(); assert.equal(m.get('gentleOk(EXI.bulgarian)'), false); assert.match(m.get('unfitWhy(EXI.bulgarian)'), /задняя нога на скамье/);
  assert.equal(m.get('gentleOk(EXI.lunge)'), true, 'сплит-приседания с двумя ногами на полу остаются');
  assert.doesNotMatch(m.get('WEEKS[2].note'), /Самая тяжёлая/); reset({goal:'mass'}); assert.match(m.get('WEEKS[2].note'), /Самая тяжёлая/);
  /* Елена 11: план тренера с целью «Масса» у человека с отметками — сказано, что нагрузка автора */
  reset({goal:'mass', mode:'custom', health:['surgery']});
  assert.match(m.get('goalOverLine()'), /Нагрузка этого плана — как задал его автор \(цель «Масса»\)/);
  /* Андрей Викторович 11: свои советы у тяги гантели одной рукой, разгибания в наклоне, рывка гири, гакк-машины, тяг в наклоне */
  const tip = (id, rule) => m.get(`(jointStress(EXI.${id}).rules.find(r => r.id === '${rule}') || {}).tip || ''`);
  assert.doesNotMatch(tip('dbrow', 'kneel') + tip('kickback', 'kneel'), /коврик|стоя или сидя/);
  assert.doesNotMatch(tip('kbsnatch', 'axial') + tip('hacksquat', 'axial'), /сидя с опорой спины или лёжа/);
  assert.doesNotMatch(tip('bbrow', 'hams') + tip('tbarrow', 'hams'), /из нижней точки/);
  assert.match(tip('bbrow', 'hams'), /наклон — от таза/);
});

/* ---------- 12. после перерыва: меньше подходов, без процента от прежнего максимума; 65+ на полугоде ---------- */
test('после перерыва: от 4 недель — подходов вдвое меньше и без процента от максимума; с 65 лет после полугода — 40 %', () => {
  const {loadModel} = require('./biomechanics-audit');
  const m = loadModel({fullApp:true});
  m.get('renderSetup=()=>{}; logRefresh=()=>{}; LOG.mode="local";');
  const dayAgo = n => { const d = new Date(Date.now() - n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const setup = gap => m.get(`S.places = PLACE_DEFAULTS.map(p => ({...p, equip:p.equip.slice()})); S.place = 'gym'; S.adapt = null; ensurePlaces(S);
    Object.assign(S, {mode:'single', goal:'mass', format:'classic', level:'mid', count:6, groups:['quads', 'chest', 'back'], protect:[], health:[], customs:[], custom:null, gen:null, pain:null, seed:7});
    ensureProtect(S); ensurePain(S); ensureHealth(S); AR.light = false; LOG.data = {legpress:[{d:'${dayAgo(gap)}', s:[[60, 10], [60, 10]]}]};`);
  const legpress = () => m.get(`(p => { const it = p.items.find(i => i.ex.id === 'legpress' || i.ex.g === 'quads'); return JSON.stringify({sets:it.rx.sets, sets0:it.rx.sets0, load:it.rx.load, pct:it.rx.pctN}); })(buildPlan())`);
  setup(3); const base = JSON.parse(legpress());
  assert.match(base.load, /от максимума на 1 повтор/, 'без перерыва — процент на месте');
  setup(16); const short = JSON.parse(legpress());
  assert.equal(short.sets, base.sets, 'до 4 недель подходы прежние'); assert.doesNotMatch(short.load, /от максимума/, 'процента от прежнего максимума нет');
  setup(204); const long = JSON.parse(legpress());
  assert.equal(long.sets, Math.max(1, Math.round(base.sets / 2)), 'Михаил 12: после 204 дней подходов вдвое меньше');
  assert.doesNotMatch(long.load, /от максимума/); assert.equal(long.pct, null);
  assert.match(m.get('layoffCheck().text'), /Подходов в ней вдвое меньше обычного/);
  /* 65+ на полугоде — своя ступень */
  assert.equal(m.get('layoffPct(204, 67)'), 40); assert.equal(m.get('layoffPct(204, 40)'), 30); assert.equal(m.get('layoffPct(100, 67)'), 30);
  m.get('LOG.data = {};');
});

/* ---------- 13. мелочи: «ориентир» вместо запрета, пояснение отдыха до пульса в «Бережно» ---------- */
test('мелочи: 11 подходов за тренировку — ориентир; в «Бережно» отдых до пульса не «раньше плана — сразу»', () => {
  const fs = require('node:fs'), path = require('node:path');
  const src = f => fs.readFileSync(path.join(__dirname, '../src/js', f), 'utf8');
  assert.match(src('11-planner.js'), /'ориентир — до 11 подходов на группу мышц за тренировку: дальше прибавка в росте мышц уже малозаметна\.'/);
  assert.doesNotMatch(src('11-planner.js') + src('11j-duration.js'), /мышцы растут уже не заметнее/, 'Михаил 19: не «не нужно», а ориентир');
  assert.match(src('13d-muscle-load.js'), /с числом подходов прирост мышц в среднем растёт/, 'Михаил 16: Schoenfeld 2017 — без «от 10 подходов заметнее»');
  /* отдых до пульса: в «Бережно» отдых не короче плана (restFloor) — и пояснение такое же */
  const heart = src('14b-heart.js');
  assert.match(heart, /gentle \? 'Отдых кончается, когда пульс опустится ниже порога, но не раньше плана/);
  const a = app({'podhod.settings.v1':JSON.stringify({...BASE, goal:'gentle'})});
  assert.equal(a.get('restFloor(90, true)'), 90, 'в «Бережно» отдых не короче плана — как и сказано');
});
