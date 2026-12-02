'use strict';
/* 4.118, часть А — прочность данных (замечания Ксении к 4.112.0, breaker-report.md): испорченное не роняет приложение, не
   пропадает молча и не возвращается после «Удалить»; что не читалось — сказано своими словами, что сохранено и что делать.
   Расчёты без браузера — модель приложения (tools/lang-model.js); экран спасения и «Удалить» с перезапуском — tools/ui-check.mjs. */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {loadApp} = require('./lang-model');
const app = (storage = {}, lang = 'ru') => loadApp({lang, storage:new Map(Object.entries(storage))});
const LOG = {bbbench:[{d:'2026-11-02', s:[[60, 8], [60, 8]]}, {d:'2026-11-05', s:[[62.5, 8]]}], squat:[{d:'2026-11-02', s:[[80, 5]]}]};
const TRAPS = ['constructor', 'toString', 'valueOf', 'hasOwnProperty', '__proto__'];

/* ---------- 1. «Удалить испорченное» не возвращается (Ксения 1) ---------- */
test('испорченный журнал и замеры: исходное отложено, исправленное сразу записано — следующий запуск без плашки (Ксения 1)', () => {
  const raw = JSON.stringify(LOG), cut = raw.slice(0, 90);
  const a = app({'podhod.log.v1':cut}); a.get('logLoadLocal()');
  assert.equal(a.json('Keep.broken()')[0].raw, cut, 'исходное отложено');
  const fixed = a.storage.get('podhod.log.v1');
  assert.notEqual(fixed, cut, 'на месте обрезанного — исправленный журнал, без нового подхода');
  assert.deepEqual(JSON.parse(fixed), a.json('LOG.data'));
  /* «Удалить» стирает отложенное; следующий запуск — журнал читается целиком, плашки нет */
  a.get('Keep.clearBroken()');
  const b = app({'podhod.log.v1':fixed}); b.get('logLoadLocal()');
  assert.equal(b.json('Keep.broken()').length, 0); assert.equal(b.get('Keep.notes().size'), 0);
  assert.deepEqual(b.json('LOG.data'), a.json('LOG.data'));
  /* замеры: мусорная строка отброшена, уцелевшее записано сразу */
  const body = '{"rows":[{"d":"2026-11-01","kg":80},{"d":"x"}]}';
  const c = app({'podhod.body.v1':body});
  assert.equal(c.json('Keep.broken()')[0].raw, body);
  assert.deepEqual(JSON.parse(c.storage.get('podhod.body.v1')), {rows:[{d:'2026-11-01', kg:80}]});
  const d = app({'podhod.body.v1':c.storage.get('podhod.body.v1')});
  assert.equal(d.get('Keep.notes().size'), 0, 'следующий запуск — без плашки');
  /* отложить не удалось (хранилище полно) — испорченное не затирается исправленным */
  const full = new Map([['podhod.log.v1', cut]]), e = loadApp({storage:full});
  e.get(`localStorage.setItem = (k, v) => { if (k === 'podhod.log.v1' || k === 'podhod.broken.v1') { const er = new Error('full'); er.name = 'QuotaExceededError'; throw er; } }`);
  e.get('logLoadLocal()');
  assert.equal(full.get('podhod.log.v1'), cut, 'не отложено — не затёрто');
});

/* ---------- 4. коды «constructor», «toString», «__proto__» (Ксения 4) ---------- */
test('коды «constructor», «toString», «__proto__» — неизвестные: ссылка, копия и хранилище не падают (Ксения 4)', () => {
  const a = app();
  for (const id of TRAPS) {
    /* ссылка и файл плана: упражнение — неизвестное, план открывается */
    const file = JSON.stringify({format:'lazy-gym-planner/plans', version:1, plans:[{name:'Тест', goal:id, format:id, level:id, items:[{id, sets:3}, {id:'bbbench', sets:3, reps:'8'}]}]});
    const r = a.json(`(() => { const r = readPlanFile(${JSON.stringify(file)}); return {err:r.error || null, items:r.plans && r.plans[0].items.map(x => x.id), goal:r.plans && r.plans[0].goal || null, unknown:r.unknown}; })()`);
    assert.equal(r.err, null, id); assert.deepEqual(r.items, ['bbbench'], id); assert.equal(r.goal, null, `${id}: цель не принята`);
    assert.equal(r.unknown.length, 1, `${id}: сказано, что упражнение неизвестно`);
    assert.doesNotThrow(() => a.get(`planInItems(readPlanFile(${JSON.stringify(file)}).plans[0])`), id);
    /* копия: такой ключ в журнале — не известное упражнение; панель восстановления собирается */
    const copy = `{"app":"podhod","v":2,"exported":"2026-11-20T10:00:00Z","log":{"${id}":[{"d":"2026-11-02","s":[[1,1]]}],"squat":[{"d":"2026-11-03","s":[[80,5]]}]}}`;
    const p = a.json(`(() => { const r = readBackupText(${JSON.stringify(copy)}); const L = restoreLogPlan(r.obj); return {ex:Object.keys(L.next), added:L.added}; })()`);
    assert.deepEqual(p.ex, ['squat'], id); assert.equal(p.added, 1, id);
    /* хранилище: журнал читается, «__proto__» не меняет прототип записей */
    const b = app({'podhod.log.v1':`{"${id}":[{"d":"2026-11-02","s":[[1,1]]}],"bbbench":[{"d":"2026-11-02","s":[[60,8]]}]}`});
    b.get('logLoadLocal()');
    assert.deepEqual(b.json('Object.keys(LOG.data)'), ['bbbench'], id);
    assert.equal(b.get('Object.getPrototypeOf(LOG.data) === Object.prototype && Object.getPrototypeOf(LOG.foreign) === Object.prototype'), true, id);
    assert.doesNotThrow(() => b.get('trainingDays(); journalDays(); logStoreObject()'), id);
  }
  /* значения настроек — коды из прототипа не проходят проверку ни из хранилища, ни из копии */
  const bad = {goal:'constructor', format:'toString', level:'valueOf', mode:'hasOwnProperty', split:'constructor', focus:'toString', dur:'constructor',
    fav:['constructor'], protect:['constructor'], health:['toString'], lr:{constructor:true}, customs:[{id:'c1', name:'x', goal:'valueOf', items:[{id:'constructor', sets:3}, {id:'squat'}]}]};
  const s = app({'podhod.settings.v1':JSON.stringify(bad)});
  const S = s.json('({goal:S.goal, format:S.format, level:S.level, mode:S.mode, split:S.split, focus:S.focus, fav:S.fav, protect:S.protect, health:S.health})');
  assert.deepEqual(S, {goal:'mass', format:'classic', level:'mid', mode:'single', split:s.get('DEFAULTS.split'), focus:null, fav:[], protect:[], health:[]});
  assert.match(s.get('keepNoteHtml()'), /заменена обычными: цель, формат, уровень, что собрать, сплит, акцент, избранное/);
  const sp = a.json(`(() => { const p = restoreSettingsPlan({app:'podhod', v:2, settings:${JSON.stringify(bad)}}); return {goal:p.s.goal, bad:p.bad, items:p.s.customs[0].items.map(x => x.id), cgoal:p.s.customs[0].goal || null}; })()`);
  assert.equal(sp.goal, 'mass'); assert(sp.bad.includes('goal') && sp.bad.includes('format'), sp.bad.join());
  /* «__proto__» ключом настроек — не прототип настроек */
  const pr = app({'podhod.settings.v1':'{"__proto__":{"health":["heart"],"x":1},"goal":"strength"}'});
  assert.equal(pr.get('S.goal'), 'strength'); assert.equal(pr.get('Object.getPrototypeOf(S) === Object.prototype && S.x === undefined'), true);
});

/* ---------- 6. вес 1e308 из хранилища (Ксения 6) ---------- */
test('вес больше 2000 кг из хранилища — отброшен с сообщением, «Infinityкг» не бывает (Ксения 6)', () => {
  const a = app({'podhod.log.v1':JSON.stringify({bbbench:[{d:'2026-11-28', s:[[1e308, 5]]}], squat:[{d:'2026-11-28', s:[[80, 5]]}]})});
  a.get('logLoadLocal()');
  assert.equal(a.get('LOG.data.bbbench === undefined'), true, 'единственный подход 1e308 — мимо');
  assert.match(a.get('keepNoteHtml()'), /1 подход \(вес не число, меньше нуля или больше 2000 кг — 1\)/, 'и в плашке сказано, даже когда другого в записи нет');
  assert(!/Infinity|NaN/.test(JSON.stringify(a.json('trainingDays()'))));
  /* то, что пишет само приложение, остаётся: 1000 кг в жиме ногами, 99999 повторов после «Записать», 42 км бега */
  const b = app({'podhod.log.v1':JSON.stringify({legpress:[{d:'2026-11-28', s:[[1000, 5], [100, 99999]]}]})});
  b.get('logLoadLocal()');
  assert.equal(b.json('LOG.data.legpress[0].s').length, 2); assert.equal(b.get('Keep.notes().size'), 0);
  /* повторы 1e308 — тоже мимо */
  const c = app({'podhod.log.v1':JSON.stringify({squat:[{d:'2026-11-28', s:[[80, 1e308], [80, 5]]}]})});
  c.get('logLoadLocal()');
  assert.deepEqual(c.json('LOG.data.squat[0].s'), [null, [80, 5]]);
});

/* ---------- 7. испорченная начатая тренировка (Ксения 7) ---------- */
test('начатая тренировка не читается — отложена, сказано, что продолжить нельзя, а подходы в журнале (Ксения 7)', () => {
  for (const raw of ['мусор', '{"stamp":"[\\"single\\",0,1,\\"cl', '{"stamp":5}', '[1,2]', '']) {
    const a = app({'podhod.workout.v3':raw, 'podhod.log.v1':JSON.stringify(LOG)});
    assert.equal(a.get('Keep.notes().has("workout")'), true, raw);
    const html = a.get('keepNoteHtml()');
    assert.match(html, /Начатая тренировка в памяти браузера (не читалась|оказалась пустой) — продолжить её нельзя\. Записанные подходы — в журнале\./, raw);
    if (raw) {
      assert.equal(a.json('Keep.broken()')[0].key, 'podhod.workout.v3', raw); assert.equal(a.json('Keep.broken()')[0].raw, raw);
      assert.equal(a.storage.has('podhod.workout.v3'), false, `${raw}: на её месте ничего — следующий запуск без плашки`);
      assert.match(html, /Испорченное не стёрто.*data-keep="broken"/s, raw);
    }
  }
  /* целая тренировка и «null» — без плашки */
  const ok = app({'podhod.workout.v3':JSON.stringify({stamp:'[]', day:'2026-11-28', days:['2026-11-28'], index:0})});
  assert.equal(ok.get('Keep.notes().size'), 0);
  assert.equal(app({'podhod.workout.v3':'null'}).get('Keep.notes().size'), 0);
});

/* ---------- 8. тексты плашки (Ксения 8) ---------- */
test('плашка о спасённых данных: массив вместо настроек, пустые значения — свои слова и что делать (Ксения 8)', () => {
  const arr = app({'podhod.settings.v1':'[1,2,3]'});
  const h = arr.get('keepNoteHtml()');
  assert.match(h, /Сохранённые настройки не читались — открыты обычные\./); assert(!/обычными: \./.test(h), 'не «заменена обычными: .»');
  assert.match(h, /Если есть резервная копия, всё можно вернуть из неё: «Журнал» → «Восстановить из копии»\./);
  /* все ключи пустые: отложить нечего — так и сказано, кнопок «Скачать» и «Удалить» нет */
  const st = {}; for (const k of ['podhod.settings.v1', 'podhod.log.v1', 'podhod.body.v1', 'podhod.workout.v3']) st[k] = '';
  const e = app(st); e.get('logLoadLocal()');
  const t = e.get('keepNoteHtml()');
  for (const re of [/Сохранённые настройки оказались пустыми — открыты обычные\./, /Журнал в памяти браузера оказался пустым\./, /Замеры в памяти браузера оказались пустыми\./,
    /Начатая тренировка в памяти браузера оказалась пустой/, /Отдельно сохранять было нечего: там было пусто\./]) assert.match(t, re);
  assert(!/Испорченное не стёрто|data-keep="broken"|data-keep="drop"/.test(t), 'нет обещания «сохранено отдельно» и кнопок к пустому');
  assert(!/пропущено: все/.test(t), 'не «Часть замеров… пропущено: все»');
  /* замеры не читаются совсем — «не читались», обрезаны без потерь строк — «уцелело» */
  assert.match(app({'podhod.body.v1':'{"rows":5}'}).get('keepNoteHtml()'), /Замеры в памяти браузера не читались\./);
  assert.match(app({'podhod.body.v1':'{"rows":[{"d":"2026-11-01","kg":80},{"d":"2026-11-02","kg":8'}).get('keepNoteHtml()'), /Замеры в памяти браузера были обрезаны — уцелело: 1\./);
  /* «Понятно» и «Удалить» убирают и строку о тренировке */
  const w = app({'podhod.workout.v3':'мусор'});
  w.get('KEEP_NOTE_IDS.forEach(k => KEEP_DISMISSED.add(k))');
  assert.equal(w.get('keepNoteHtml()'), '');
});

/* ---------- 12, 13, 14: тексты окна плана и восстановления (Ксения 12–14) ---------- */
test('ссылка с 60 планами — «в ссылке»; копия без цели — «Взять из копии» без цели; копия новой версии — так и сказано (Ксения 12–14)', () => {
  const a = app();
  const many = JSON.stringify({format:'lazy-gym-planner/plans', version:1, plans:Array.from({length:60}, (_, i) => ({name:'П' + i, items:[{id:'squat'}]}))});
  const html = link => a.get(`(() => { planIn = {...readPlanFile(${JSON.stringify(many)}), link:${link}}; return planInHtml(); })()`);
  assert.match(html(true), /В ссылке больше 50 планов — откроются первые 50\./); assert(!/В файле/.test(html(true)));
  assert.match(html(false), /В файле больше 50 планов — загрузятся первые 50\./);
  /* копия, в настройках которой только мышцы и единицы веса */
  a.get(`S.customs = [{id:'c9', name:'Мой', items:[{id:'squat'}]}]; S.goal = 'strength'; S.groups = ['chest']; ensureCustoms(S);`);
  const panel = copy => a.get(`(() => { restoreRead(${JSON.stringify(JSON.stringify(copy))}); return restorePanelHtml(); })()`).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const p = panel({app:'podhod', v:2, exported:'2026-11-20T10:00:00Z', settings:{groups:['back', 'biceps'], units:'lb'}, log:{squat:[{d:'2026-11-03', s:[[80, 5]]}]}});
  assert.match(p, /Оставить мои цель — Сила, своих планов — 1/);
  assert.match(p, /Взять из копии мышцы, единицы веса\. Что беречь/, p); assert(!/Взять из копии цель/.test(p) && !/Взять из копии[^.]*своих планов — 0/.test(p), p);
  /* копия новой версии: сказано про версию; неизвестная цель — «непонятное этой версии», а не «испорчено» */
  const n = panel({app:'podhod', v:99, exported:'2026-11-20T10:00:00Z', settings:{goal:'power'}, log:{squat:[{d:'2026-11-03', s:[[80, 5]]}]}});
  assert.match(n, /Копия сделана в более новой версии приложения: то, что эта версия не знает, будет пропущено\. Обновите приложение\./);
  assert.match(n, /В настройках копии есть непонятное этой версии: цель — их не возьмём, останутся здешние\./); assert(!/испорчено/.test(n));
  a.get(`window.PODHOD_VERSION = '4.118.0'`);
  assert.equal(a.get(`backupNewer({v:2, version:'4.120.0'})`), true); assert.equal(a.get(`backupNewer({v:2, version:'4.117.3'})`), false); assert.equal(a.get(`backupNewer({v:2, version:'4.118.0'})`), false);
  /* та же версия — без строки о версии */
  assert(!/более новой версии/.test(panel({app:'podhod', v:2, settings:{goal:'mass'}, log:{}})));
});
