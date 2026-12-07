'use strict';
/* 4.120, часть Б: отметки о здоровье при безопасном перезапуске (решение владельца по 4.119) и строка о расхождении мышц
   живота в плашке беременности (2019 Canadian Guideline, Mottola et al.). Модель приложения — tools/lang-model.js; сессия
   вкладки (sessionStorage) и перезагрузка — общей Map, как в tools/rescue-4119.test.js; в браузере — tools/ui-check-4120b.mjs. */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {loadApp} = require('./lang-model');

function tab(storage = new Map(), session = new Map(), lang = 'ru') {
  const load = () => {
    const a = loadApp({storage, lang});
    a.context.sessionStorage = {getItem:k => session.get(k) ?? null, setItem:(k, v) => session.set(k, String(v)), removeItem:k => session.delete(k)};
    a.context.location.reload = () => {};
    a.get('renderJournal = () => {}; renderJournalKeep = () => {}');
    return a;
  };
  return {storage, session, load};
}
const plain = html => String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const d = n => { const x = new Date(Date.now() - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
/* настройки человека с больными коленями: цель «Сила», колени, головокружения (врач разрешил), «больно» — ягодичный мост
   со штангой, свой план; журнал — одна запись */
const SETTINGS = {goal:'strength', level:'mid', protect:['knees'], health:['dizzy'], medOk:'dizzy',
  pain:{off:['hipthrust'], log:[{d:d(3), id:'hipthrust', how:'removed'}], pend:['bbbench']}, customs:[{id:'c1', name:'Ноги', items:[{id:'squat', sets:4, reps:'6'}]}], custom:'c1'};
const seeded = (settings = SETTINGS, lang = 'ru') => tab(new Map([['podhod.settings.v1', typeof settings === 'string' ? settings : JSON.stringify(settings)],
  ['podhod.log.v1', JSON.stringify({squat:[{d:d(5), s:[[80, 5]]}]})], ['podhod.workout.v3', JSON.stringify({stamp:'[]', day:d(0), days:[d(0)], index:1})]]), new Map(), lang);
/* что действует после загрузки */
const STATE = `({goal:S.goal, protect:S.protect, health:S.health, pain:S.pain.off, painLog:S.pain.log.length, medOk:S.medOk === undefined ? null : S.medOk, hold:medHold(),
  customs:S.customs.map(c => c.name)})`;
/* план на ноги в зале: упражнения с пиковой нагрузкой на колени, «больно», и что убрано при головокружениях */
const LEGS = `(() => { S.mode = 'single'; S.groups = ['quads', 'glutes', 'hams']; S.count = 6; S.place = 'gym'; S.adapt = null; ensurePlaces(S);
  const knee = new Set(PROTECT_BY.knees.rules), out = {knee:[], pain:[], dizzy:[], all:[]};
  for (const seed of [1, 7, 23, 51]) { S.seed = seed; swaps = S.swaps = {}; for (const it of buildPlan().items || []) {
    const ex = it.ex; out.all.push(ex.id);
    if (stressIdsOf(ex).some(r => knee.has(r))) out.knee.push(ex.id);
    if (painBy(ex)) out.pain.push(ex.id);
    if (stressBalanceLoaded(ex) || stressFallCatch(ex)) out.dizzy.push(ex.id);
  } }
  return out; })()`;

/* ---------- 1. списки кодов — те же, что в приложении ---------- */
test('отметки при перезапуске: списки кодов в 00a-keep.js совпадают с «Что беречь» и «Здоровье»', () => {
  const a = loadApp();
  assert.deepEqual(a.json('KEEP_MARKS.protect'), a.json('PROTECT.map(p => p.id)'));
  assert.deepEqual(a.json('KEEP_MARKS.health'), a.json('HEALTH.map(h => h.id)'));
  assert.deepEqual(a.json('KEEP_MARKS.strict').sort(), a.json('PROTECT.filter(p => p.base).map(p => p.id)').sort());
  assert.equal(a.get('KEEP_MARKS.painMax'), a.get('PAIN_LOG_MAX'));
});

/* ---------- 2. чтение строгое: неизвестное отбрасывается ---------- */
test('отметки при перезапуске: читаются строго — неизвестные коды, чужие типы и неверные записи отбрасываются', () => {
  const a = loadApp();
  const m = o => a.json(`keepMarks(${JSON.stringify(typeof o === 'string' ? o : JSON.stringify(o))})`);
  /* коды — только известные, по порядку списка, без повторов; «constructor», «__proto__», числа и объекты — мимо */
  assert.deepEqual(m({protect:['knees', 'constructor', '__proto__', 5, {}, 'knees', 'neck'], health:['xx', 'pregnant', 'toString', null]}),
    {s:{protect:['neck', 'knees'], health:['pregnant'], goal:'gentle'}, read:true});
  /* не список — ничего */
  assert.deepEqual(m({protect:'knees', health:{heart:true}}), {s:{}, read:true});
  /* «больно»: коды упражнений — известные; отмеченное посреди тренировки — сразу вне подбора; журнал — записи правильного вида */
  assert.deepEqual(m({pain:{off:['hipthrust', 'нет-такого', 'nosuchexercise', 7], pend:['bbbench', 'hipthrust'], log:[{d:'2026-12-01', id:'hipthrust', how:'removed'},
    {d:'2026-12-01', id:'squat', how:'swapped', to:'legpress'}, {d:'2026-12-01', id:'squat', how:'swapped', to:'xx-yy'}, {d:'вчера', id:'squat', how:'removed'},
    {d:'2026-12-01', id:'squat', how:'eaten'}, 'мусор', null]}}),
    {s:{pain:{off:['hipthrust', 'bbbench'], log:[{d:'2026-12-01', id:'hipthrust', how:'removed'}, {d:'2026-12-01', id:'squat', how:'swapped', to:'legpress'},
      {d:'2026-12-01', id:'squat', how:'swapped'}], pend:[]}}, read:true});
  /* журнал пометок — не длиннее, чем хранит приложение */
  const log = Array.from({length:250}, (_, i) => ({d:'2026-11-01', id:'squat', how:'removed', n:i}));
  assert.equal(m({pain:{log}}).s.pain.log.length, 200);
  /* цель «Бережно»: была она, отметка «Здоровье» или строгая отметка; просто колени — цель не трогается */
  assert.deepEqual(m({goal:'gentle'}), {s:{goal:'gentle'}, read:true});
  assert.deepEqual(m({goal:'strength', protect:['kneeOp']}), {s:{protect:['kneeOp'], goal:'gentle'}, read:true});
  assert.deepEqual(m({goal:'strength', protect:['disc']}), {s:{protect:['disc'], goal:'gentle'}, read:true});
  assert.deepEqual(m({goal:'strength', protect:['knees']}), {s:{protect:['knees']}, read:true});
  assert.deepEqual(m({goal:'strength', health:['meds']}), {s:{health:['meds'], goal:'gentle'}, read:true});
  /* остальное не переносится: цель, свои планы, «Врач разрешил» */
  assert.deepEqual(m({goal:'strength', customs:[{id:'c1'}], medOk:'dizzy', units:'lb'}), {s:{}, read:true});
  /* обрезанный текст — что уцелело; не читается вовсе — read:false */
  assert.deepEqual(m('{"protect":["knees","lumbar"],"health":["heart"],"customs":[{"id":"c1","na'), {s:{protect:['lumbar', 'knees'], health:['heart'], goal:'gentle'}, read:true});
  for (const bad of ['мусор{{', '[1,2,3]', '7', '', 'null']) assert.deepEqual(m(bad), {s:{}, read:false}, bad);
});

/* ---------- 3. сбой → перезапуск: отметки действуют, план бережёт колени ---------- */
test('сбой запуска → перезапуск: «Что беречь», «Здоровье» и «больно» действуют, цель «Бережно», остальное отложено; план без нагрузки на колени', () => {
  /* без отметок те же условия дают упражнения с нагрузкой на колени и ягодичный мост со штангой — проверка ниже не пустая */
  const bare = tab(new Map([['podhod.settings.v1', JSON.stringify({goal:'strength'})]])).load().json(LEGS);
  assert(bare.knee.length >= 4, bare.all.join()); assert(bare.all.includes('hipthrust'), bare.all.join());
  const t = seeded();
  t.load().get(`bootFailed(new Error('boom'))`);
  /* в хранилище вместо настроек — только отметки; исходные настройки и тренировка — в отложенном */
  assert.deepEqual(JSON.parse(t.storage.get('podhod.settings.v1')), {protect:['knees'], health:['dizzy'], pain:{off:['hipthrust', 'bbbench'], log:[{d:d(3), id:'hipthrust', how:'removed'}], pend:[]}, goal:'gentle'});
  const safe = JSON.parse(t.session.get('podhod.safe'));
  assert.deepEqual(safe.keys, ['podhod.settings.v1', 'podhod.workout.v3']); assert.equal(safe.marks.read, true); assert.equal(safe.marks.text, t.storage.get('podhod.settings.v1'));
  const a = t.load(); a.get('keepBootNotes()');
  assert.equal(JSON.parse(a.get('JSON.stringify(Keep.broken())')).filter(x => x.key === 'podhod.settings.v1').length, 1);
  const st = a.json(STATE);
  assert.deepEqual(st, {goal:'gentle', protect:['knees'], health:['dizzy'], pain:['hipthrust', 'bbbench'], painLog:1, medOk:null, hold:true, customs:['Мой план']},
    'отметки действуют; «Врач разрешил» не перенесён — снова «До осмотра врача не тренируйтесь»');
  const legs = a.json(LEGS);
  assert(legs.all.length >= 12, legs.all.join());
  assert.deepEqual(legs.knee, [], 'колени: ' + legs.knee.join()); assert.deepEqual(legs.pain, [], '«больно»: ' + legs.pain.join()); assert.deepEqual(legs.dizzy, [], 'головокружения: ' + legs.dizzy.join());
  /* плашка — по факту */
  assert.equal(plain(a.get('keepNoteHtml()')), 'Приложение не открылось с сохранёнными настройками и запущено заново. Журнал и замеры на месте, отметки «Что беречь», «Здоровье» и «больно» действуют. Цель пока — «Бережно». '
    + 'Остальные прежние настройки — цель, свои планы, места — отложены. Чтобы вернуть их, нажмите «Скачать испорченное» и выберите этот файл в «Журнал» → «Восстановить из копии». '
    + 'Если есть резервная копия, всё можно вернуть из неё: «Журнал» → «Восстановить из копии». Скачать испорченное Удалить Понятно');
  /* и после ещё одной перезагрузки отметки на месте (они в хранилище, а не только в сессии) */
  const b = t.load(); assert.deepEqual(b.json('[S.protect, S.health, S.pain.off]'), [['knees'], ['dizzy'], ['hipthrust', 'bbbench']]);
});

test('сбой запуска: только колени — цель как обычно; отметок нет — о них ни слова; настройки не читались — отметки отложены', () => {
  /* только «Что беречь» — колени: цель не «Бережно», о цели в плашке не сказано */
  const k = seeded({goal:'strength', protect:['knees']}); k.load().get(`bootFailed(new Error('boom'))`);
  const a = k.load(); a.get('keepBootNotes()');
  assert.deepEqual(a.json('[S.goal, S.protect]'), ['mass', ['knees']]);
  assert.doesNotMatch(plain(a.get('keepNoteHtml()')), /Бережно/);
  /* отметок не было: настройки отложены целиком, как в 4.119; в плашке — без отметок */
  const n = seeded({goal:'strength', customs:[{id:'c1', name:'Ноги', items:[]}]}); n.load().get(`bootFailed(new Error('boom'))`);
  assert.equal(n.storage.has('podhod.settings.v1'), false);
  const b = n.load(); b.get('keepBootNotes()');
  assert.match(plain(b.get('keepNoteHtml()')), /^Приложение не открылось с сохранёнными настройками и запущено с обычными\. Журнал и замеры на месте\. Прежние настройки — цель, свои планы, места — отложены и сейчас не действуют\. /);
  /* настройки не читались (испорчены целиком): что в них было, неизвестно — отметки отложены вместе с остальным */
  const u = seeded('мусор{{'); u.load().get(`bootFailed(new Error('boom'))`);
  assert.equal(u.storage.has('podhod.settings.v1'), false);
  const c = u.load(); c.get('keepBootNotes()');
  assert.match(plain(c.get('keepNoteHtml()')), /Прежние настройки — цель, свои планы, места, отметки «Что беречь», «Здоровье» и «больно» — отложены и сейчас не действуют\./);
});

/* ---------- 4. повторный сбой — экран спасения, как раньше ---------- */
test('сбой и с отметками → экран «Приложение не открылось»; файл — с настоящими настройками; «Открыть без сохранённых данных» и «Скачать испорченное» возвращают всё', () => {
  const t = seeded();
  t.load().get(`bootFailed(new Error('boom'))`);
  const c = t.load(); c.get(`var rescued = null; rescueScreen = m => { rescued = m; }; bootFailed(new Error('boom again'))`);
  assert.equal(c.get('rescued'), 'boom again', 'второй сбой — экран спасения');
  assert.equal(c.get('location.reload.called || false'), false);
  /* файл «все данные» — настройки из отложенных перезапуском (цель «Сила», свой план), а не отметки вместо них */
  const o = c.json('rescueObject()');
  assert.equal(o.settings.goal, 'strength'); assert.deepEqual(o.settings.customs.map(x => x.name), ['Ноги']); assert.equal(o.settings.medOk, 'dizzy');
  /* «Открыть без сохранённых данных»: отметки — копия части отложенных настроек — второй раз не откладываются */
  c.get('rescueClean()');
  assert.equal(t.storage.has('podhod.settings.v1'), false);
  const broken = c.json('Keep.broken()');
  assert.deepEqual(broken.filter(x => x.key === 'podhod.settings.v1').map(x => x.why), ['boot: boom']);
  /* после этого — как в 4.119: без данных, отметки не действуют (первые вопросы спросят о них) */
  const clean = t.load(); clean.get('keepBootNotes()');
  assert.deepEqual(clean.json('[S.goal, S.protect, S.health]'), ['mass', [], []]);
  /* файл отложенного возвращает настоящие настройки и отметки */
  const file = clean.get('JSON.stringify(keepBrokenObject())');
  clean.get('logLoadLocal()'); clean.get(`restoreRead(${JSON.stringify(file)})`); clean.get('restoreApply()');
  assert.deepEqual(clean.json('({goal:S.goal, customs:S.customs.map(c => c.name), protect:S.protect, health:S.health, pain:S.pain.off})'),
    {goal:'strength', customs:['Ноги'], protect:['knees'], health:['dizzy'], pain:['hipthrust', 'bbbench']});
});

/* ---------- 5. английская версия ---------- */
test('английская версия: плашка после перезапуска с отметками — без кириллицы', () => {
  for (const settings of [SETTINGS, {goal:'strength'}, 'мусор{{']) {
    const t = seeded(settings, 'en'); t.load().get(`bootFailed(new Error('boom'))`);
    const a = t.load(); a.get('keepBootNotes()');
    const note = plain(a.get('keepNoteHtml()'));
    assert.doesNotMatch(note, /[А-Яа-яЁё]/, note);
    if (settings === SETTINGS) assert.match(note, /^The app didn’t open with the saved settings and was restarted\. The log and measurements are in place, and your “Protect”, “Health” and “it hurts” marks are in effect\. For now the goal is “Easy”\./);
  }
});

/* ---------- 6. беременность: расхождение мышц живота ---------- */
const box = (a, health) => a.get(`(() => { S.goal = 'gentle'; S.medOk = undefined; S.health = ${JSON.stringify(health)}; ensureHealth(S); return healthHtml(); })()`);
const items = html => [...html.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(m => m[1]);
test('беременность: строка о расхождении мышц живота (Канадское руководство 2019); стоп-сигналы — одним абзацем; плашка без повторов', () => {
  const a = loadApp();
  const DR = 'Если мышцы живота заметно разошлись по средней линии (диастаз), не делайте упражнений на пресс, например скручиваний, и покажитесь реабилитологу.';
  const preg = box(a, ['pregnant']), li = items(preg), stop = a.get('PREG_STOP'), heart = a.get('HEART_STOP');
  assert(li.includes(DR), li.join('\n'));
  /* стоп-сигналы: один абзац; 4.123 (Тимур 5) — первым абзацем под заголовком плашки (было — последним в видимом списке; 4.122:
     второстепенные строки — ниже, в «Подробнее», 11l-health.js); в нём все признаки обоих прежних абзацев; общий отдельно не повторяется */
  const first = (preg.match(/<\/summary>\s*<p class="hb-stop">([\s\S]*?)<\/p>/) || [])[1];
  assert.equal(first, stop); assert.equal(preg.split(stop).length, 2); assert(!preg.includes(heart));
  for (const w of ['кровянистые выделения', 'подтекание вод', 'регулярные болезненные схватки', 'боль или давление в груди', 'боль в шее, челюсти или руке', 'необычная одышка',
    'необычная усталость', 'перебои в сердце', 'головокружение или ощущение, что вот-вот потеряете сознание', 'головная боль', 'мышечная слабость, из-за которой трудно держать равновесие',
    'боль или отёк в икре']) assert(stop.includes(w), w);
  assert.match(stop, /^Сразу прекратите занятие и обратитесь к врачу/); assert.match(stop, /Если боль или давление в груди не проходят, когда вы остановились, — сразу вызывайте скорую\.$/);
  /* врач, который ведёт беременность, — вместо общего «Спросите врача», одной строкой */
  assert.equal(preg.split('Нагрузку согласуйте с врачом, который ведёт беременность.').length, 2); assert(!preg.includes('Спросите врача, какая нагрузка вам подходит.'));
  /* дыхание — про беременность; строки о лекарствах, снижающих пульс, при одной беременности нет */
  /* 4.122: первой строкой «Подробнее» (видимый список — врач и стоп-сигналы) */
  const more = html => items(html.split('<details class="hb-more"')[1] || '');
  assert.equal(more(preg)[0], 'При беременности не задерживайте дыхание: выдыхайте на усилии.'); assert.doesNotMatch(preg, /бета-блокатор/);
  /* беременность и давление: общая строка о дыхании и строка о пульсе — как раньше; стоп-сигналы — тот же один абзац */
  const bothHtml = box(a, ['heart', 'pregnant']), both = items(bothHtml);
  assert.equal(more(box(a, ['heart', 'pregnant']))[0], a.get('BREATH_MED')); assert(both.some(t => /бета-блокаторы\), пульс с часов/.test(t))); assert(both.includes(DR)); assert.equal(bothHtml.split(stop).length + bothHtml.split(heart).length - 2, 1);
  /* боль в груди и беременность: наверху «До осмотра врача не тренируйтесь», врач беременности — строкой */
  const hold = box(a, ['chest', 'pregnant']);
  assert.match(plain(hold), /До осмотра врача не тренируйтесь\./); assert(items(hold).includes('Нагрузку согласуйте с врачом, который ведёт беременность.'));
  /* без беременности — как раньше */
  for (const h of [['heart'], ['surgery'], ['chronic', 'meds']]) {
    const x = box(a, h);
    assert(!x.includes(DR) && x.includes(heart) && x.includes('Спросите врача, какая нагрузка вам подходит.') && /бета-блокатор/.test(x) && x.includes(a.get('BREATH_MED')), h.join());
  }
  /* Руководство советует не делать упражнений на пресс тем, у кого расхождение, а не всем беременным: скручивания из подбора
     при беременности не убираются (вопрос владельцу — в заметках ревью 4.120) */
  a.get(`S.health = ['pregnant']; ensureHealth(S);`);
  assert.equal(a.get('healthWhy(EXI.crunch)'), ''); assert.equal(a.get('healthWhy(EXI.bicycle)'), '');
});

test('беременность: английская плашка — без кириллицы, с «diastasis recti»', () => {
  const en = loadApp({lang:'en'});
  for (const h of [['pregnant'], ['heart', 'pregnant'], ['chest', 'pregnant']]) {
    const html = box(en, h);
    assert.doesNotMatch(plain(html), /[А-Яа-яЁё]/, h.join());
    assert.match(html, /If your abdominal muscles have visibly separated down the middle \(diastasis recti\), skip ab exercises such as crunches and see a physical therapist\./);
  }
  assert.match(en.get('PREG_STOP'), /call 911 \(or your local emergency number\) right away\.$/);
});
