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
