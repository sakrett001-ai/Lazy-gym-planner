'use strict';
/* 4.119, часть Б — защита данных (замечания Ксении и Артёма к 4.118.0, breaker-report.md, novice-report.md): экран спасения
   и его файл, файл отложенного («Скачать испорченное»), копия «версии 99», «Загрузить план» с файлом не-JSON, «Мой план (2)»,
   плашка испорченных настроек после «Понятно». Расчёты — модель приложения (tools/lang-model.js), сессия вкладки
   (sessionStorage) и перезагрузка — общей Map; в браузере (экран спасения, две вкладки) — tools/ui-check-4119b.mjs. */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {loadApp} = require('./lang-model');

/* «вкладка»: хранилище браузера и sessionStorage — общие для её перезагрузок */
function tab(storage = new Map(), session = new Map()) {
  const load = () => {
    const a = loadApp({storage});
    a.context.sessionStorage = {getItem:k => session.get(k) ?? null, setItem:(k, v) => session.set(k, String(v)), removeItem:k => session.delete(k)};
    a.context.location.reload = () => {};
    a.get('renderJournal = () => {}; renderJournalKeep = () => {}');
    return a;
  };
  return {storage, session, load};
}
const plain = html => String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const SUB = 'Подходы, записанные в ней, сохранены в журнале.';

/* все виды данных: цель, уровень, свои планы, место, единицы, «Что беречь», «Здоровье», «больно», журнал, замеры, пульс и его
   настройки, гриф и блины, календарь, атлас, облегчённый режим и начатая тренировка */
function seeded() {
  const t = tab(), a = t.load();
  a.get(`(() => {
    const d = n => dayKey(new Date(Date.now() - n * 864e5));
    Object.assign(S, {goal:'strength', level:'adv', units:'lb', protect:['knees'], health:['dizzy'],
      pain:{off:['bbbench'], log:[{d:d(3), id:'bbbench', how:'removed'}], pend:[]}, mode:'single', custom:'c2',
      customs:[{id:'c1', name:'Ноги дома', items:[{id:'squat', sets:4, reps:'6'}, {id:'dbcurl', sets:3, reps:'10'}]}, {id:'c2', name:'Верх зал', items:[{id:'bbrow', sets:3, reps:'8'}]}]});
    S.places.push({id:'p9', name:'Дача', equip:['db', 'band']});
    ensurePlaces(S); ensureCustoms(S); ensureProtect(S); ensureHealth(S); ensurePain(S); saveSettings();
    LOG.data = {squat:[{d:d(9), s:[[80, 5], [80, 5]]}, {d:d(5), s:[[82.5, 5]]}], bbrow:[{d:d(5), s:[[50, 8], [50, 8]]}], dbcurl:[{d:d(2), s:[[12, 10]]}]}; logSaveLocal();
    BODY.rows = [{d:d(6), kg:82.5, waist:86}, {d:d(1), kg:82}]; bodySaveLocal();
    HEART.days = {[d(5)]:{max:150, avg:120, n:10}}; heartSaveLocal(); Heart.setPrefs({rest:'hr', thr:110, age:40});
    GEAR_UNITS.kg.bar = 15; GEAR_UNITS.kg.plates = [20, 10, 5, 2.5]; gearSave();
    Object.assign(ICS, {time:'07:30', weeks:6, alarm:30}); Keep.set(ICS_KEY, JSON.stringify(ICS));
    motionPrefs.speed = 0.25; saveMotionPrefs(); AR.light = true; arSave();
    Keep.set(WORKOUT_STORE, JSON.stringify({stamp:'[]', day:todayKey(), days:[todayKey()], index:2, done:2, total:10}));
  })()`);
  return t;
}
/* что вернулось: всё видимое человеку */
const STATE = `({goal:S.goal, level:S.level, units:S.units, customs:S.customs.map(c => c.name + ':' + c.items.length), places:S.places.map(p => p.name),
  protect:S.protect, health:S.health, pain:S.pain.off, painLog:S.pain.log.length, log:Object.keys(LOG.data).sort(), body:BODY.rows.length,
  heart:Object.keys(HEART.days).length, heartPrefs:Heart.prefs(), bar:GEAR_UNITS.kg.bar, plates:GEAR_UNITS.kg.plates, ics:ICS.time, speed:motionPrefs.speed, light:AR.light})`;
const WANT = {goal:'strength', level:'adv', units:'lb', customs:['Ноги дома:2', 'Верх зал:1'], places:['Зал', 'Дом', 'Улица', 'Дома с эспандером', 'Дача'],
  protect:['knees'], health:['dizzy'], pain:['bbbench'], painLog:1, log:['bbrow', 'dbcurl', 'squat'], body:2, heart:1, heartPrefs:{rest:'hr', thr:110, age:40},
  bar:15, plates:[20, 10, 5, 2.5], ics:'07:30', speed:0.25, light:true};
/* восстановление файлом в «чистом» приложении, как в журнале: панель, «Восстановить», итог; затем перезагрузка */
function restoreInto(t, text) {
  const a = t.load(); a.get('logLoadLocal()');
  a.get(`restoreRead(${JSON.stringify(text)})`);
  const panel = plain(a.get('restorePanelHtml()')), choice = a.get('restorePending && restorePending.choice');
  a.get('restoreApply()');
  const msg = a.get('LOG.msg');
  const b = t.load(); b.get('logLoadLocal()');
  return {panel, choice, msg, after:a.json(STATE), reloaded:b.json(STATE), b};
}

/* ---------- 1. экран «Приложение не открылось» (Ксения 1) ---------- */
test('экран спасения: данные → два падения → файл → «Открыть без сохранённых данных» → восстановление возвращает всё (Ксения 1)', () => {
  const t = seeded();
  /* первое падение: настройки и начатая тренировка отложены, перезапуск; в сессии — что отложено. С 4.120 вместо настроек —
     только отметки «Что беречь», «Здоровье», «больно» и цель «Бережно» (tools/marks-4120.test.js) */
  t.load().get(`bootFailed(new Error('boom'))`);
  assert.deepEqual(Object.keys(JSON.parse(t.storage.get('podhod.settings.v1'))).sort(), ['goal', 'health', 'pain', 'protect']);
  assert.deepEqual(JSON.parse(t.session.get('podhod.safe')).keys, ['podhod.settings.v1', 'podhod.workout.v3']);
  /* второе падение — экран спасения; «Сохранить все данные в файл» */
  const crashed = t.load(); crashed.get(`bootFailed(new Error('boom'))`);
  const file = crashed.get('JSON.stringify(rescueObject())'), o = JSON.parse(file);
  for (const k of ['settings', 'log', 'body', 'heart', 'gear', 'autoreg', 'ics', 'motion']) assert.ok(o[k], `в файле раздел ${k}`);
  assert.equal(o.settings.goal, 'strength', 'настройки — из отложенных при перезапуске, а не обычные');
  assert.deepEqual(o.settings.health, ['dizzy']); assert.deepEqual(o.heart.prefs, {rest:'hr', thr:110, age:40});
  /* исходные тексты — всех ключей приложения, кроме того, что пересчитывается, и самого отложенного */
  assert.ok(o.raw['podhod.log.v1'] && o.raw['podhod.gear.v1'] && o.raw['podhod.heart.prefs.v1']);
  assert.equal(o.raw['podhod.broken.v1'], undefined);
  assert.deepEqual(o.broken.map(x => x.key).sort(), ['podhod.settings.v1', 'podhod.workout.v3'], 'отложенное — отдельно');
  /* «Открыть без сохранённых данных»: всё отложено, плашка — как вернуть */
  crashed.get('rescueClean()');
  for (const k of ['podhod.settings.v1', 'podhod.log.v1', 'podhod.body.v1', 'podhod.gear.v1']) assert.equal(t.storage.has(k), false, k);
  const clean = t.load(); clean.get('keepBootNotes()');
  assert.match(plain(clean.get('keepNoteHtml()')), /^Приложение открыто без сохранённых данных\. Они не стёрты, а отложены отдельно\. Чтобы вернуть всё, выберите файл, сохранённый на экране «Приложение не открылось»: «Журнал» → «Восстановить из копии»\./);
  assert.doesNotMatch(clean.get('keepNoteHtml()'), /data-keep="drop"/, 'без «Удалить»: отложенное — всё, что есть у человека');
  assert.equal(clean.get('S.goal'), 'mass'); assert.deepEqual(clean.json('S.health'), []);
  /* восстановление файлом: панель — что вернётся и что нет; по умолчанию «Взять из копии» */
  const r = restoreInto(t, file);
  assert.equal(r.choice, 'copy');
  assert.match(r.panel, /В копии: записей журнала — 4, замеров — 2, дней с пульсом — 1, планы и настройки, ответы «Здоровье»\./);
  assert.match(r.panel, new RegExp('Начатая тренировка не вернётся — продолжить её нельзя\\. ' + SUB));
  assert.match(r.msg, /^Восстановлено: новых записей журнала — 4, замеров — 2, дней с пульсом — 1, планы и настройки — из копии \(цель — Сила, своих планов — 2, мест — 5\), отметки «Что беречь» из копии — колени, отметки «Здоровье» из копии — головокружения или обмороки за последний год, убранных, потому что было больно, — 1\. Начатая тренировка не вернётся/);
  assert.deepEqual(r.after, WANT); assert.deepEqual(r.reloaded, WANT, 'и после перезагрузки');
});

test('файл спасения прежней версии (4.118): настройки только в отложенном — восстановление берёт их оттуда (Ксения 1)', () => {
  const t = seeded(), st = t.storage, today = new Date().toISOString();
  /* как rescueObject 4.118: разделы — из хранилища (настроек там уже нет), отложенное — отдельно */
  const raw = {}; for (const [k, v] of st) if (!['podhod.settings.v1', 'podhod.workout.v3'].includes(k)) raw[k] = v;
  const old = {app:'podhod', v:2, rescue:true, exported:today, version:'4.118.0', log:JSON.parse(st.get('podhod.log.v1')), body:JSON.parse(st.get('podhod.body.v1')).rows,
    heart:{days:JSON.parse(st.get('podhod.heart.v1')).days}, raw,
    broken:[{key:'podhod.settings.v1', at:today, why:'boot: boom', raw:st.get('podhod.settings.v1')}, {key:'podhod.workout.v3', at:today, why:'boot: boom', raw:st.get('podhod.workout.v3')}]};
  const r = restoreInto(tab(), JSON.stringify(old));
  assert.deepEqual(r.after, WANT, 'цель, планы, места, отметки, пульс с настройками, гриф, календарь, атлас — вернулись');
  assert.match(r.panel, /Начатая тренировка не вернётся/);
});

test('файл спасения: ключ, который не читается, назван в панели; читаемое берётся из отложенного (Ксения 1)', () => {
  const t = seeded();
  t.storage.set('podhod.gear.v1', 'мусор{'); t.storage.set('podhod.ics.v1', '{"time":"07:30","weeks":6,"al');
  const o = JSON.parse(t.load().get('JSON.stringify(rescueObject())'));
  assert.equal(o.gear, undefined); assert.deepEqual(o.ics, {time:'07:30', weeks:6}, 'обрезанное — уцелевшее');
  assert.equal(o.raw['podhod.gear.v1'], 'мусор{', 'исходный текст — в файле');
  const r = restoreInto(tab(), JSON.stringify(o));
  assert.match(r.panel, /Не читается и не вернётся: гриф и блины\./); assert.match(r.msg, /Не читается и не вернётся: гриф и блины\./);
  /* выбор текста: здешний не читается или его нет — из отложенного, свежее первым */
  const a = tab().load();
  const pick = texts => a.json(`keepSectionsFrom(k => (${JSON.stringify(texts)})[k] || [])`);
  assert.deepEqual(pick({'podhod.motion.v2':[null, 'мусор', '{"speed":0.5}', '{"speed":1}']}), {sec:{motion:{speed:0.5}}, bad:[]});
  assert.deepEqual(pick({'podhod.gear.v1':['мусор', 'null']}), {sec:{}, bad:['podhod.gear.v1']});
  assert.deepEqual(pick({'podhod.heart.prefs.v1':['{"rest":"hr"}']}), {sec:{heart:{days:{}, prefs:{rest:'hr'}}}, bad:[]});
  /* файл спасения в этой вкладке после безопасного перезапуска: настройки — отложенные, даже если на их место записаны обычные */
  const u = seeded(); u.load().get(`bootFailed(new Error('boom'))`);
  u.storage.set('podhod.settings.v1', JSON.stringify({goal:'mass'}));
  assert.equal(u.load().json('rescueObject().settings.goal'), 'strength');
});

/* ---------- 2. файл «Скачать испорченное» (Ксения 2) ---------- */
test('файл отложенного принимается: после однократного падения из него возвращаются настройки и отметки (Ксения 2)', () => {
  const t = seeded();
  t.load().get(`bootFailed(new Error('boom'))`);
  const a = t.load(); a.get('keepBootNotes()');
  const note = plain(a.get('keepNoteHtml()'));
  /* 4.120: отметки «Что беречь», «Здоровье» и «больно» перезапуск оставляет — плашка говорит это (tools/marks-4120.test.js) */
  assert.match(note, /Приложение не открылось с сохранёнными настройками и запущено заново\. Журнал и замеры на месте, отметки «Что беречь», «Здоровье» и «больно» действуют\. Цель пока — «Бережно»\. Остальные прежние настройки — цель, свои планы, места — отложены\. Чтобы вернуть их, нажмите «Скачать испорченное» и выберите этот файл в «Журнал» → «Восстановить из копии»\./);
  assert.doesNotMatch(note, /Испорченное не стёрто/, 'об отложенном сказано один раз');
  const file = a.get('JSON.stringify(keepBrokenObject(), null, 1)');
  /* в этой же вкладке, где журнал есть: выбор — «Взять из копии» по умолчанию */
  a.get('logLoadLocal()'); a.get(`restoreRead(${JSON.stringify(file)})`);
  assert.equal(a.get('restorePending.choice'), 'copy');
  assert.match(plain(a.get('restorePanelHtml()')), /В копии: планы и настройки, ответы «Здоровье»\..*Начатая тренировка не вернётся/);
  a.get('restoreApply()');
  assert.deepEqual(a.json('({goal:S.goal, customs:S.customs.map(c => c.name), protect:S.protect, health:S.health, pain:S.pain.off})'),
    {goal:'strength', customs:['Ноги дома', 'Верх зал'], protect:['knees'], health:['dizzy'], pain:['bbbench']});
  /* обрезанный при пересылке файл отложенного — уцелевшее */
  const cut = file.slice(0, file.indexOf('"podhod.workout.v3"'));
  assert.equal(tab().load().json(`readBackupText(${JSON.stringify(cut)}).obj.settings.goal`), 'strength');
});

test('файл отложенного, в котором ничего не читается: сказано, что вернуть нечего и почему (Ксения 2)', () => {
  const a = tab().load();
  const file = JSON.stringify({app:'podhod', broken:true, exported:'2026-11-30T10:00:00Z', items:[
    {key:'podhod.settings.v1', at:'2026-11-30T10:00:00Z', why:'settings: *', raw:'мусор{{'}, {key:'podhod.workout.v3', at:'2026-11-30T10:00:00Z', why:'workout: unreadable', raw:'{"stamp":"[\\"sin'}]});
  a.get(`restoreRead(${JSON.stringify(file)})`);
  assert.equal(a.get('LOG.msg'), `Вернуть из этого файла нечего. Не читается и не вернётся: настройки (цель, свои планы, места, «Что беречь», «Здоровье»). Начатая тренировка не вернётся — продолжить её нельзя. ${SUB}`);
  assert.equal(a.get('restorePending'), null);
  /* пустой список отложенного */
  a.get(`restoreRead(${JSON.stringify(JSON.stringify({app:'podhod', broken:true, items:[]}))})`);
  assert.equal(a.get('LOG.msg'), 'Вернуть из этого файла нечего.');
});

/* ---------- 3. копия «версии 99», в которой нечего взять (Ксения 3) ---------- */
test('копия «версии 99» с одной незнакомой целью: выбора нет, строка не с точки, итог — что не взято (Ксения 3)', () => {
  const t = seeded(), a = t.load(); a.get('logLoadLocal()');
  a.get(`window.PODHOD_VERSION = '4.119.0'`);
  a.get(`restoreRead(${JSON.stringify(JSON.stringify({app:'podhod', v:99, exported:'2026-11-20T10:00:00Z', version:'99.0.0', settings:{goal:'power'}}))})`);
  const html = a.get('restorePanelHtml()'), p = plain(html);
  assert.doesNotMatch(html, /name="jr-set"/, 'выбора «Оставить мои / Взять из копии» нет');
  assert.doesNotMatch(p, /планы и настройки|(^|\s)\. Что беречь/);
  assert.match(p, /В копии нет записей\./); assert.match(p, /В настройках копии есть непонятное этой версии: цель — их не возьмём, останутся здешние\./);
  a.get('restoreApply()');
  assert.equal(a.get('LOG.msg'), 'Из копии ничего не добавилось. Не взято непонятное этой версии: цель.');
  assert.equal(a.get('S.goal'), 'strength', 'цель не тронута');
  /* описание копии, в которой нечего назвать, начинается с отметок */
  assert.equal(a.get(`settingsSummary({}, {protect:['knees'], health:[]}, [])`), 'Что беречь: колени. Здоровье: ничего не отмечено.');
  /* копия с понятной целью — выбор есть, как раньше */
  a.get(`restoreRead(${JSON.stringify(JSON.stringify({app:'podhod', v:2, settings:{goal:'mass'}}))})`);
  assert.match(a.get('restorePanelHtml()'), /name="jr-set"/);
});

/* ---------- 4. «Загрузить план» с файлом не-JSON (Ксения 4) ---------- */
test('«Загрузить план»: файл с обычным текстом — сообщение про файл, вставленный текст — про ссылку (Ксения 4)', async () => {
  const a = tab().load();
  const r = await a.get(`readPlanAny('Это обычный текст, а не план.', {file:true})`);
  assert.equal(r.error, 'Это не файл плана: в нём нет ни плана, ни ссылки на план. Выберите файл .json, который выгрузили из Lazy Gym Planner («Выгрузить» → «Сохранить файл»).');
  assert.match((await a.get(`readPlanAny('Это обычный текст, а не план.')`)).error, /^В тексте нет ссылки на план\./);
  /* в файле текст со ссылкой — читается ссылка, а не «не файл плана» */
  assert.doesNotMatch((await a.get(`readPlanAny('План: https://x.invalid/#plan=zzzz', {file:true})`)).error || '', /Это не файл плана/);
  assert.equal((await a.get(`readPlanAny('', {file:true})`)).error, 'Файл пустой.');
});

/* ---------- 5. «Мой план (2)», когда «Мой план» нет (Ксения 5) ---------- */
test('план «Мой план» из файла при пустой заготовке — «Мой план», а не «Мой план (2)» (Ксения 5)', () => {
  const a = tab().load();
  const file = JSON.stringify({format:'lazy-gym-planner/plans', version:1, plans:[{name:'Мой план', items:[{id:'squat', sets:3, reps:'8'}]}]});
  assert.deepEqual(a.json('S.customs.map(c => c.name + ":" + c.items.length)'), ['Мой план:0']);
  a.get(`addPlans(readPlanFile(${JSON.stringify(file)}).plans)`);
  assert.deepEqual(a.json('S.customs.map(c => c.name + ":" + c.items.length)'), ['Мой план:1']);
  /* «Мой план» с упражнениями есть — второй получает номер */
  a.get(`addPlans(readPlanFile(${JSON.stringify(file.replace('squat', 'bbrow'))}).plans)`);
  assert.deepEqual(a.json('S.customs.map(c => c.name)'), ['Мой план', 'Мой план (2)']);
});

/* ---------- 7. плашка испорченных настроек после «Понятно» (Артём 1) ---------- */
test('испорченные и «не того вида» настройки: «Понятно» записывает исправленные — плашка не возвращается (Артём 1)', () => {
  for (const raw of ['мусор{{', '[1,2,3]', JSON.stringify({goal:5, customs:7, groups:'chest'}), '']) {
    const t = tab(new Map([['podhod.settings.v1', raw], ['podhod.log.v1', JSON.stringify({squat:[{d:'2026-11-02', s:[[80, 5]]}]})]]));
    const a = t.load();
    assert.equal(a.get('Keep.notes().has("settings")'), true, raw);
    a.get('keepDismiss(false)');
    assert.equal(a.get('keepNoteHtml()'), '', `${raw}: плашка ушла`);
    assert.deepEqual(JSON.parse(t.storage.get('podhod.settings.v1')), a.json('S'), `${raw}: в памяти — исправленные`);
    if (raw) assert.equal(a.json('Keep.broken()')[0].raw, raw, `${raw}: исходное — в отложенном`);
    const b = t.load();
    assert.equal(b.get('Keep.notes().size'), 0, `${raw}: после перезагрузки плашки нет`);
  }
  /* «Удалить» — тоже */
  const t = tab(new Map([['podhod.settings.v1', 'мусор{{']])), a = t.load();
  a.get('keepDismiss(true)');
  assert.equal(a.json('Keep.broken()').length, 0); assert.equal(t.load().get('Keep.notes().size'), 0);
  /* отложить не удалось (хранилище полно) — «Понятно» не затирает исходное */
  class FullMap extends Map { set(k, v) { if (k === 'podhod.broken.v1') { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } return super.set(k, v); } }
  const full = new FullMap([['podhod.settings.v1', 'мусор{{']]), f = tab(full).load();
  assert.equal(f.get('Keep.notes().get("settings").aside'), false);
  f.get('keepDismiss(false)');
  assert.equal(full.get('podhod.settings.v1'), 'мусор{{', 'исходное не отложено — исправленное поверх не пишется');
  /* другая вкладка уже записала другое — не трогаем */
  const h = tab(new Map([['podhod.settings.v1', 'мусор{{']])), x = h.load();
  h.storage.set('podhod.settings.v1', JSON.stringify({goal:'cut'}));
  x.get('keepDismiss(false)');
  assert.equal(h.storage.get('podhod.settings.v1'), JSON.stringify({goal:'cut'}));
});

/* ---------- английская версия: новые строки переведены ---------- */
test('английская версия: плашки, панель восстановления и сообщение о файле — без кириллицы', async () => {
  const CYR = /[А-Яа-яЁё]/;
  const en = loadApp({lang:'en'});
  en.context.sessionStorage = {getItem:k => (k === 'podhod.rescued' ? '1' : null), setItem() {}, removeItem() {}};
  const lines = en.json(`restoreLostLines({keys:Object.keys(RESTORE_LOST_LABEL), workout:true})`).join(' ');
  assert.match(lines, /^Can’t be read and won’t be restored: settings \(goal, custom plans, places, “Protect”, “Health”\), log, measurements/); assert.doesNotMatch(lines, CYR);
  assert.doesNotMatch((await en.get(`readPlanAny('just text', {file:true})`)).error, CYR);
  en.get(`Keep.quarantine('podhod.log.v1', '{}', 'rescue'); keepBootNotes()`);
  assert.doesNotMatch(en.get('keepNoteHtml()'), CYR);
  en.get(`Keep.note('rescued', null); Keep.note('safe', {keys:['podhod.settings.v1']})`);
  const safe = en.get('keepNoteHtml()'); assert.match(safe, /set aside and not in effect now/); assert.doesNotMatch(safe, CYR);
  en.get(`restoreRead(${JSON.stringify(JSON.stringify({app:'podhod', broken:true, items:[]}))})`);
  assert.equal(en.get('LOG.msg'), 'There’s nothing to restore from this file.');
});
