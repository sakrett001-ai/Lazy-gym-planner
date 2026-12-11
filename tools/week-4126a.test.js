'use strict';
/* 4.126, часть А — неделя ведёт по дням (пятый прогон тестеров, сборка 4.124.0: Вера Н1, Н2; Кира Н5; Артём Н2, Н3, Н4; Олег —
   шаг 2 «Удержание»). Без страницы — приложение в vm, «сегодня» — подменённые часы. Экран (вкладки, строка над кнопкой, вопрос
   «Другой вариант», итог, двойное касание «Показать план») — tools/ui-check-4126a.mjs. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadModel } = require('./biomechanics-audit');
const plain = x => JSON.parse(JSON.stringify(x));
const strip = h => String(h).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();

function app(storage = {}) {
  const m = loadModel({ fullApp: true, storage });
  m.get('renderSetup=()=>{}; logRefresh=()=>{}; LOG.mode="local";');
  /* часы: «сегодня» — заданный день, 12:00 */
  m.get(`(() => { const D = Date; let off = 0; globalThis.__now = s => { off = D.parse(s + 'T12:00:00') - D.now(); };
    globalThis.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } }; })()`);
  const a = { m, get: e => m.get(e), json: e => JSON.parse(m.get(`JSON.stringify(${e})`)) };
  a.S = m.get('S'); a.LOG = m.get('LOG');
  return a;
}
function reset(a, extra = {}) {
  a.get(`S.places = PLACE_DEFAULTS.map(p => ({...p, equip:p.equip.slice()})); S.place = 'gym'; S.adapt = null; ensurePlaces(S);`);
  Object.assign(a.S, { mode: 'program', format: 'classic', goal: 'mass', level: 'mid', count: 5, groups: ['chest', 'back', 'shoulders'], seed: 3, fold: null,
    fav: [], customs: [], custom: null, gen: null, protect: [], health: [], days: 3, split: 'full', week: 1, day: 0, focus: null, logPick: null, dur: null,
    weekFrom: null, cyc: null, dayPick: null, view: 'plan', frSkipped: undefined }, extra);
  a.get(`ensureCustoms(S); ensureFold(S); ensureProtect(S); ensureDur(S); ensureHealth(S); AR.light = false; swaps = S.swaps = {}; rerollMsg = null; rerollAsk = false;
    LOG.data = {}; prog = null; plan = null; S.pain = {off:[], pend:[], log:[]}; localStorage.removeItem('podhod.workout.v3'); localStorage.removeItem('podhod.reroll.v1');`);
}
/* открыть программу в день d так, как это делает отрисовка плана: неделя цикла, сборка, день по журналу */
const openProgram = (a, d) => { a.get(`__now(${JSON.stringify(d)})`); a.get('weekSync(); prog = buildProgram(); if (S.day >= prog.days.length) S.day = 0; weekLead(); plan = prog.days[S.day].plan;'); return a.S.day; };
/* весь день программы i записан в день d (как подходы в карточках) — с отметкой дня */
function doDay(a, i, d, part = 1) {
  a.get(`__now(${JSON.stringify(d)})`);
  a.get(`(() => { const keep = S.day; S.day = ${i}; const p = prog.days[${i}].plan; let n = 0; const all = p.items.reduce((s, it) => s + it.rx.sets, 0);
    for (const it of p.items) for (let k = 0; k < it.rx.sets; k++) { if (n++ >= Math.ceil(all * ${part})) break; const s = todaySession(it.ex.id, true); while (s.s.length < k) s.s.push(null); s.s[k] = [40, 8]; }
    S.day = keep; })()`);
}
const label = a => strip(a.get('workoutStartHtml(workoutPlanState())'));

/* ---------- 1. программа открывается на сегодняшней или следующей несделанной (Вера Н1) ---------- */
test('program: Monday — Mon A; Monday done → Wednesday — Wed B with Mon ✓; Tuesday — next not done; button names the day (Vera N1)', () => {
  const a = app(); reset(a);
  assert.equal(openProgram(a, '2026-12-07'), 0, 'понедельник — Пн');
  assert.equal(label(a), 'Начать: Пн — Всё тело А →');
  doDay(a, 0, '2026-12-07');
  /* понедельник сделан — в тот же день вкладка не прыгает (выбор держится до конца дня), кнопка — «сделана», над ней — следующая */
  assert.equal(openProgram(a, '2026-12-07'), 0);
  assert.equal(a.get('workoutPlanState().kind'), 'done');
  assert.equal(strip(a.get('weekLine(workoutPlanState()).html')), 'Следующая — Ср, Всё тело Б.');
  /* вторник: сегодня тренировки нет — следующая несделанная, среда */
  assert.equal(openProgram(a, '2026-12-08'), 1, 'вторник — Ср');
  /* среда: Ср — Всё тело Б, понедельник отмечен */
  assert.equal(openProgram(a, '2026-12-09'), 1, 'среда — Ср');
  assert.equal(label(a), 'Начать: Ср — Всё тело Б →');
  assert.deepEqual(a.json('weekStatus(weekDays(), todayKey())'), ['done', '', '']);
  const tabs = strip(a.get('weekTabsHtml(prog)'));
  assert.match(tabs, /^Пн ✓ Всё тело А сделано Ср Всё тело Б ≈\d+ мин Пт Всё тело В ≈\d+ мин$/, tabs);
  assert.match(a.get('weekTabsHtml(prog)'), /<i class="wk-ok" aria-hidden="true"> ✓<\/i>/, '✓ — только глазами, диктору — «сделано»');
});

test('program: Wednesday with Monday missed — today’s Wed B; Sunday with Mon missed — catch up Mon; all done — next week’s Mon A, calm button', () => {
  const a = app(); reset(a);
  assert.equal(openProgram(a, '2026-12-09'), 1, 'среда, понедельник пропущен — сегодняшняя');
  doDay(a, 1, '2026-12-09');
  /* пятница: сегодняшняя */
  assert.equal(openProgram(a, '2026-12-11'), 2);
  doDay(a, 2, '2026-12-11');
  /* воскресенье: пропущен только понедельник — его и предложить */
  assert.equal(openProgram(a, '2026-12-13'), 0, 'воскресенье — пропущенный Пн');
  doDay(a, 0, '2026-12-13');
  /* всё сделано: заново выбирать день (новый день) — первый день следующей недели, строка «Все тренировки недели сделаны» */
  a.S.dayPick = null;
  assert.equal(openProgram(a, '2026-12-13'), 0);
  /* строка для кнопки «Начать»: неделя сделана — следующая на следующей неделе, кнопка не синяя */
  const line = a.json('weekLine({kind:"start"})');
  assert.equal(line.calm, true);
  assert.equal(strip(line.html), 'Все тренировки недели сделаны. Следующая — Пн, Всё тело А, на следующей неделе.');
  /* понедельник новой недели — снова Пн, ничего не отмечено */
  assert.equal(openProgram(a, '2026-12-14'), 0);
  assert.deepEqual(a.json('weekStatus(weekDays(), todayKey())'), ['', '', '']);
});

test('program: a day picked by hand holds until the end of the day; the next day the lead picks again', () => {
  const a = app(); reset(a);
  openProgram(a, '2026-12-09');
  /* среда, человек открыл «Пт» руками (вкладка — weekPickMark) */
  a.S.day = 2; a.get('weekPickMark()');
  assert.equal(openProgram(a, '2026-12-09'), 2, 'ручной выбор не сбрасывается посреди дня');
  doDay(a, 0, '2026-12-09');
  assert.equal(openProgram(a, '2026-12-09'), 2, 'и после записи в другой день программы');
  assert.equal(openProgram(a, '2026-12-11'), 2, 'пятница — сегодняшняя');
  /* «Что собрать» переключили туда и обратно (обработчик ставит первый день) — выбранный сегодня день возвращается */
  a.S.mode = 'single'; a.S.mode = 'program'; a.S.day = 0;
  assert.equal(openProgram(a, '2026-12-11'), 2, 'после смены «Что собрать» — тот же выбранный день');
  /* другая программа (другой сплит) — выбор заново */
  a.S.days = 4; a.S.split = 'ul';
  assert.equal(openProgram(a, '2026-12-11'), a.json('prog.days.findIndex(d => d.wd === 4)'), 'сменили программу — день по журналу');
});

test('program: an unfinished workout keeps its day (to continue it) and is not marked done; «Закончить её» — done, the next day is picked', () => {
  const a = app(); reset(a);
  openProgram(a, '2026-12-07');
  doDay(a, 0, '2026-12-07', 0.3);
  /* начатая тренировка понедельника сохранена и не закончена */
  a.get(`localStorage.setItem('podhod.workout.v3', JSON.stringify({stamp:workoutStamp(workoutQueue(plan)), snap:workoutSnap(workoutQueue(plan)), day:'2026-12-07', days:['2026-12-07'], index:1, done:3, total:20}))`);
  assert.equal(a.get('weekLiveTag()'), 'p:day:0:fa:1');
  /* вторник: день понедельника — его можно продолжить («Продолжить вчерашнюю»), он не отмечен сделанным */
  assert.equal(openProgram(a, '2026-12-08'), 0);
  assert.deepEqual(a.json('weekStatus(weekDays(), todayKey())'), ['live', '', '']);
  assert.equal(a.get('workoutPlanState().kind'), 'ask');
  /* «Закончить её» — день сделан, выбор на следующий день — среда */
  a.get('workoutEndSaved()');
  a.S.dayPick = null;
  assert.equal(openProgram(a, '2026-12-08'), 1);
});

test('journal: a set in the program is tagged with the program day; own week plans — with the plan; one-day workout — none; strict check keeps the tag', () => {
  const a = app(); reset(a);
  openProgram(a, '2026-12-09');
  a.get(`todaySession(plan.items[0].ex.id, true).s[0] = [40, 8]`);
  assert.equal(a.get('LOG.data[plan.items[0].ex.id][0].pd'), 'p:day:2:fb:2');
  reset(a, { mode: 'single' }); a.get('__now("2026-12-09"); plan = buildPlan({}); todaySession(plan.items[0].ex.id, true).s[0] = [40, 8]');
  assert.equal(a.get('LOG.data[plan.items[0].ex.id][0].pd'), undefined);
  /* строгая проверка (копия, восстановление) — отметка остаётся, мусор — мимо */
  const s = a.json(`checkSession({d:'2026-12-09', pd:'p:day:2:fb:2', s:[[40, 8]]}, EXI.squat, {strict:true})`);
  assert.equal(s.pd, 'p:day:2:fb:2');
  assert.equal(a.json(`checkSession({d:'2026-12-09', pd:'<script>', s:[[40, 8]]}, EXI.squat, {strict:true})`).pd, undefined);
});

/* ---------- 2. неделя цикла растёт по сделанным неделям (Олег, Кира Н5) ---------- */
test('cycle week grows by done weeks: half of the workouts count the week, less — the week repeats; after the deload — Intro; a break of 28 days — Intro again', () => {
  const a = app(); reset(a);
  openProgram(a, '2026-12-07');
  assert.equal(a.S.week, 1);
  doDay(a, 0, '2026-12-07');
  /* понедельник следующей недели: сделана 1 из 3 — неделя повторяется */
  openProgram(a, '2026-12-14'); assert.equal(a.S.week, 1, '1 из 3 — неделя повторяется');
  doDay(a, 0, '2026-12-14'); doDay(a, 1, '2026-12-16');
  openProgram(a, '2026-12-21'); assert.equal(a.S.week, 2, '2 из 3 — следующая неделя');
  doDay(a, 0, '2026-12-21'); doDay(a, 1, '2026-12-23'); doDay(a, 2, '2026-12-25');
  openProgram(a, '2026-12-28'); assert.equal(a.S.week, 3);
  doDay(a, 0, '2026-12-28'); doDay(a, 2, '2027-01-01');
  openProgram(a, '2027-01-04'); assert.equal(a.S.week, 4, 'разгрузка');
  doDay(a, 0, '2027-01-04'); doDay(a, 1, '2027-01-06');
  openProgram(a, '2027-01-11'); assert.equal(a.S.week, 1, 'после разгрузки — снова «Вход»');
  /* пустая неделя — цикл стоит */
  openProgram(a, '2027-01-18'); assert.equal(a.S.week, 1);
  /* неделя выбрана руками — счёт от неё; перерыв меньше 28 дней — неделя та же */
  a.get('weekPick(3, "2027-01-18")');
  openProgram(a, '2027-02-01'); assert.equal(a.S.week, 3, '20 дней без тренировок — та же неделя');
  /* перерыв от 28 дней после последней тренировки — «Вход» */
  openProgram(a, '2027-02-08'); assert.equal(a.S.week, 1, '33 дня — снова «Вход»');
  /* выбрали руками в перерыве — не перебивается */
  a.get('weekPick(2, "2027-02-08")');
  openProgram(a, '2027-02-10'); assert.equal(a.S.week, 2);
  /* 2 дня в неделю: засчитывает и одна тренировка */
  reset(a, { days: 2 }); openProgram(a, '2026-12-07'); doDay(a, 0, '2026-12-07');
  openProgram(a, '2026-12-14'); assert.equal(a.S.week, 2, 'из 2 — одна');
  assert.match(a.get('weekAutoText()'), /не меньше 1 из 2 тренировок/);
});

test('cycle week: settings of earlier versions keep their calendar week once, then count done weeks; a week set elsewhere — counting from it', () => {
  const a = app(); reset(a, { week: 2, weekFrom: '2026-11-09' });
  /* до 4.126 неделя шла по календарю от weekFrom: 07.12 — четыре недели спустя, неделя 1 (после разгрузки) */
  openProgram(a, '2026-12-09');
  assert.equal(a.S.week, 1);
  assert.deepEqual(plain(a.S.cyc), { from: '2026-12-07', w: 1, at: 1 });
  /* дальше календарь не двигает: без тренировок неделя та же */
  openProgram(a, '2026-12-21'); assert.equal(a.S.week, 1);
  /* неделю поменяли не здесь (другая вкладка, проверка) — счёт от неё */
  a.S.week = 3; openProgram(a, '2026-12-22'); assert.equal(a.S.week, 3); assert.equal(a.S.cyc.from, '2026-12-21');
});

/* ---------- 3. программа по ссылке у подписчицы (Кира Н5) ---------- */
test('program by link: the follower’s week plans open on today’s day, mark done days and grow the cycle week; the cycle survives a restart', () => {
  const t = app(); reset(t);
  openProgram(t, '2026-12-07');
  const file = t.json(`planFileObject(frozenPlans(), 'Кира')`);
  assert.equal(file.plans.length, 3);
  /* подписчица: чистый телефон, добавила в свои планы в понедельник */
  const s = app(); reset(s, { mode: 'single' });
  s.get('__now("2026-12-07")');
  const added = s.json(`(() => { const r = readPlanFile(${JSON.stringify(JSON.stringify(file))}); const a = addPlans(r.plans); openCustom(a[0].id); return a.map(c => [c.id, c.name, c.week, c.group]); })()`);
  assert.deepEqual(added.map(x => x[1]), ['Пн · Всё тело А', 'Ср · Всё тело Б', 'Пт · Всё тело В']);
  assert.equal(s.json('cpWeekList().length'), 3);
  /* понедельник: открыт «Пн», запись помечена планом */
  s.get('weekLeadCustom(); plan = buildPlan({})');
  assert.equal(s.S.custom, added[0][0]);
  assert.equal(label(s), 'Начать: Пн — Всё тело А →');
  s.get(`for (const it of plan.items) for (let k = 0; k < it.rx.sets; k++) { const x = todaySession(it.ex.id, true); while (x.s.length < k) x.s.push(null); x.s[k] = [20, 10]; }`);
  assert.equal(s.get('LOG.data[plan.items[0].ex.id][0].pd'), 'c:' + added[0][0]);
  /* среда: открывается «Ср», понедельник отмечен; вкладки дней — над планом */
  s.get('__now("2026-12-09"); weekLeadCustom(); plan = buildPlan({})');
  assert.equal(s.S.custom, added[1][0], 'в среду — «Ср · Всё тело Б»');
  assert.match(strip(s.get('cpDaysHtml()')), /^Пн ✓ Всё тело А сделано Ср Всё тело Б \d+ упражнени\S+ Пт Всё тело В \d+ упражнени\S+$/);
  s.get(`for (const it of plan.items) { const x = todaySession(it.ex.id, true); x.s[0] = [20, 10]; }`);
  /* следующий понедельник: 2 из 3 — неделя цикла 2 у всех планов программы, у плана — «неделя цикла: 2 · нагрузка» */
  s.get('__now("2026-12-14"); weekLeadCustom(); plan = buildPlan({})');
  assert.deepEqual(s.json('S.customs.map(c => c.week)'), [2, 2, 2]);
  assert.equal(s.S.custom, added[0][0], 'новая неделя — снова «Пн»');
  assert.match(strip(s.get('customHeadHtml()')), /неделя цикла: 2 · нагрузка/);
  /* подходы недели: многосуставным — на подход больше, как в программе; в плане — прежнее число, редактор говорит об этом */
  const sets = s.json(`plan.items.map(it => [it.ex.id, it.rx.sets, it.rx.setsOwn ?? null, cycSetsDelta(it.ex, customOf())])`);
  assert(sets.some(([, n, own, d]) => d === 1 && own != null && n === own + 1), JSON.stringify(sets));
  assert(sets.every(([, n, own, d]) => d === 0 ? own === null : n === own + d), JSON.stringify(sets));
  const it = s.get('plan.items.find(it => it.rx.wkSets)');
  assert.match(strip(s.get('(it => { cpOpen.add(it.slot); return customToolsHtml(it); })(plan.items.find(it => it.rx.wkSets))')), new RegExp(`Неделя цикла 2 · нагрузка: в этой тренировке подходов ${it.rx.sets}, в плане — ${it.rx.setsOwn}\.`));
  /* ссылка из такого плана уходит с подходами и неделей 2 — у нового получателя они совпадут */
  const out = s.json(`exportPlan(customOf()).items.map(x => x.sets)`);
  assert.deepEqual(out, sets.map(x => x[1]));
  /* разгрузка (неделя 4) — подходов меньше, чем в плане */
  s.get('for (const c of cpWeekList()) c.week = 4; plan = buildPlan({})');
  assert(s.json('plan.items.filter(it => it.rx.setsOwn != null).every(it => it.rx.sets < it.rx.setsOwn)') && s.json('plan.items.some(it => it.rx.setsOwn != null)'));
  s.get('for (const c of cpWeekList()) c.week = 2; plan = buildPlan({})');
  /* перезапуск: настройки проходят проверку, счёт цикла не теряется */
  const saved = s.json('S.customs');
  const back = s.json(`ensureCustoms({customs:${JSON.stringify(JSON.stringify(saved))} && ${JSON.stringify(saved)}, custom:null, mode:'custom'}).customs.map(c => c.cyc)`);
  assert.deepEqual(back, saved.map(c => c.cyc));
  assert(back.every(c => c && c.from === '2026-12-07' && c.w === 1 && c.at === 2));
  /* в ссылку и файл счёт цикла не уходит */
  assert(!JSON.stringify(s.json(`planFileObject(S.customs, '')`)).includes('"cyc"'));
});

/* ---------- 4. строка над кнопкой: «Сегодня лучше отдых» (Артём Н3) ---------- */
test('rest today: the line above the button names the next workout and the button is not the main one; one-day workout — «tomorrow»', () => {
  const a = app(); reset(a);
  openProgram(a, '2026-12-07'); doDay(a, 0, '2026-12-07');
  openProgram(a, '2026-12-08');
  const w = a.json('workoutPlanState()'), line = a.json(`weekLine(${JSON.stringify(w)})`);
  assert.equal(w.kind, 'start');
  assert.equal(line.calm, true);
  assert.match(strip(line.html), /^Сегодня лучше отдых\. Вчера уже работали: .+\. Следующая — Ср, Всё тело Б\.$/);
  const head = a.get('headButtons()');
  assert.match(head, /class="btn wk-calm" id="start-workout"[^>]*aria-describedby="wk-line"/, 'кнопка не синяя и описана строкой');
  assert(head.indexOf('id="wk-line"') < head.indexOf('id="start-workout"'), 'строка — над кнопкой');
  /* блок ниже плана — только «Хочется позаниматься сегодня?» */
  assert.match(strip(a.get('restTodayHtml(plan)')), /^Хочется позаниматься сегодня\?/);
  /* открыт руками сделанный «Пн» — «следующая» всё равно среда, а не он */
  a.S.day = 0; a.get('weekPickMark(); plan = prog.days[0].plan');
  const mon = a.json('weekLine({kind:"start"})');
  assert(!mon || /Следующая — Ср, Всё тело Б\.$/.test(strip(mon.html)), JSON.stringify(mon));
  a.S.day = 1; a.get('weekPickMark(); plan = prog.days[1].plan');
  /* разовая тренировка: та же строка, «эту тренировку лучше сделать завтра»; надпись кнопки прежняя */
  reset(a, { mode: 'single', groups: ['quads', 'glutes', 'hams', 'back', 'chest'] });
  a.get('__now("2026-12-07"); plan = buildPlan({})');
  a.get(`for (const it of plan.items) for (let k = 0; k < it.rx.sets; k++) { const x = todaySession(it.ex.id, true); while (x.s.length < k) x.s.push(null); x.s[k] = [40, 8]; }`);
  a.get('__now("2026-12-08"); plan = buildPlan({})');
  const sl = a.json('weekLine(workoutPlanState())');
  assert.match(strip(sl.html), /^Сегодня лучше отдых\. Вчера уже работали: .+\. Эту тренировку лучше сделать завтра\.$/);
  assert.equal(label(a), 'Начать тренировку →');
  /* без вчерашней нагрузки — ни строки, ни «не синей» кнопки */
  a.get('LOG.data = {}');
  assert.equal(a.get('weekLine(workoutPlanState())'), null);
  assert.match(a.get('headButtons()'), /class="btn" id="start-workout"/);
});

/* ---------- 5. «Другой вариант» при начатой тренировке (Артём Н2, Вера Н2) ---------- */
test('«Другой вариант» with a started workout asks first («Нет» is the main button); the answer «Собрать другой» rerolls; «Вернуть» survives a reload', () => {
  const storage = {};
  const a = app(); reset(a, { mode: 'single' });
  a.get('__now("2026-12-09"); plan = buildPlan({})');
  a.get(`(() => { const q = workoutQueue(plan); for (const s of q.slice(0, 2)) { const x = todaySession(s.it.ex.id, true); while (x.s.length < s.k) x.s.push(null); x.s[s.k] = [40, 8]; } })()`);
  assert.equal(a.get('workoutPlanState().kind'), 'continue');
  const seed = a.S.seed;
  /* первое касание — вопрос, подбор тот же */
  a.get('rerollAsk = true');
  const ask = a.get('rerollAskHtml()');
  assert.match(strip(ask), /^Тренировка начата \(2 из \d+\)\. Собрать другой вариант\? Начатая не продолжится\. Нет Собрать другой$/);
  assert.match(ask, /<button type="button" class="btn" data-rr="no" aria-describedby="rr-ask-t">Нет<\/button><button type="button" class="btn btn-2" data-rr="yes">/, '«Нет» — главная кнопка');
  assert.equal(a.S.seed, seed);
  /* без начатой тренировки вопроса нет */
  a.get('LOG.data = {}'); assert.equal(a.get('rerollAskOn()'), false); a.get('rerollAsk = false');
  /* «Собрать другой»: подбор другой, «Вернуть» — в хранилище до конца дня */
  a.get(`(() => { const q = workoutQueue(plan); for (const s of q.slice(0, 2)) { const x = todaySession(s.it.ex.id, true); while (x.s.length < s.k) x.s.push(null); x.s[s.k] = [40, 8]; } })()`);
  a.get('renderPlan = () => {}; rerollPlan()');
  assert.notEqual(a.S.seed, seed);
  const kept = JSON.parse(a.get('localStorage.getItem("podhod.reroll.v1")'));
  assert.equal(kept.d, '2026-12-09'); assert.equal(kept.m.hist[0].seed, seed);
  /* перезагрузка в тот же день: те же настройки и то же хранилище — «Вернуть» на месте и возвращает прежний подбор (часы новой
     страницы настоящие — день записи ставится сегодняшним) */
  storage['podhod.settings.v1'] = JSON.stringify(a.S);
  const now = new Date(), today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const c = loadModel({ fullApp: true, storage: { ...storage, 'podhod.reroll.v1': JSON.stringify({ ...kept, d: today }) } });
  c.get('renderSetup=()=>{}; renderPlan=()=>{}; logRefresh=()=>{}; LOG.mode="local";');
  assert.equal(c.get('rerollHist().length'), 1, 'после перезагрузки «Вернуть» есть');
  c.get('rerollBack()');
  assert.equal(c.get('S.seed'), seed, '«Вернуть» — прежний подбор');
  assert.equal(c.get('localStorage.getItem("podhod.reroll.v1")'), null, 'вернули всё — хранить нечего');
  /* вчерашняя запись — не восстанавливается; другое зерно — тоже */
  const d = loadModel({ fullApp: true, storage: { ...storage, 'podhod.reroll.v1': JSON.stringify({ ...kept, d: '2000-01-01' }) } });
  assert.equal(d.get('rerollMsg'), null);
  /* пересборка плана (regen) снимает и сохранённое */
  a.get('regen()');
  assert.equal(a.get('localStorage.getItem("podhod.reroll.v1")'), null);
});

test('the lost workout after «Другой вариант» says it honestly and offers «Вернуть»', () => {
  const a = app(); reset(a, { mode: 'single' });
  a.get('rerollMsg = {diff:[], now:S.seed, mode:S.mode, hist:[{seed:1, swaps:{}}]}');
  const html = a.get(`workoutAskHtml({kind:'lost', done:2, total:17})`);
  assert.equal(strip(html), 'Начатая тренировка не продолжится Собран другой вариант — по нему её не продолжить. 2 из 17 подходов — они уже в журнале. «Вернуть» вернёт прежний вариант, и её можно будет продолжить. Вернуть Понятно');
  assert.match(html, /data-reroll-undo="1"/);
  a.get('rerollMsg = null');
  assert.equal(strip(a.get(`workoutAskHtml({kind:'lost', done:2, total:17})`)), 'Начатая тренировка не продолжится План с тех пор собран иначе — по нему её не продолжить. 2 из 17 подходов — они уже в журнале. «Начать тренировку» начнёт новую по плану ниже. Понятно');
});

/* ---------- 6. двойное касание «Показать план» (Артём Н4) ---------- */
test('«Показать план»: a tap in the button’s place is not counted until 2 s after the plan is drawn, by the touch time; elsewhere and later — counted', () => {
  const a = app();
  const g = { l: 0, t: 600, r: 390, b: 700, until: 5000 };
  assert.equal(a.get('FR_SHOW_GUARD'), 2000);
  const blocked = at => a.get(`frShowBlocked(${JSON.stringify(g)}, ${JSON.stringify(at)})`);
  assert.equal(blocked({ x: 195, y: 650, t: 4000 }), true, 'то же место, до конца защиты');
  assert.equal(blocked({ x: 195, y: 650, t: 4999 }), true);
  assert.equal(blocked({ x: 195, y: 650, t: 5001 }), false, 'после — считается');
  assert.equal(blocked({ x: 195, y: 300, t: 4000 }), false, 'в другом месте — считается');
  assert.equal(a.get(`frShowBlocked({l:0, t:600, r:390, b:700, until:Infinity}, {x:195, y:650, t:1e9})`), true, 'план ещё не нарисован — не считается');
  assert.equal(a.get('frShowBlocked(null, {x:1, y:1, t:1})'), false);
});

/* ---------- 7. первый показ плана: путь к программе на неделю (Олег, шаг 2); итог — «Следующая» ---------- */
test('first plan: «Это тренировка на один день» with «Программа на неделю по дням →» for a new person only; finish — «Следующая: Ср · Всё тело Б»', () => {
  const a = app(); reset(a, { mode: 'single' });
  a.get('__now("2026-12-07")');
  const offer = a.get('weekOfferHtml()');
  assert.equal(strip(offer), 'Это тренировка на один день. Программа на неделю по дням →');
  assert.match(offer, /data-set="mode" data-v="program"/, 'та же смена «Что собрать», что в параметрах');
  /* после «Пропустить» — своя строка; с записями в журнале, в программе и в своём плане — нет */
  a.S.frSkipped = true; a.S.goal = 'gentle'; assert.equal(a.get('weekOfferHtml()'), '');
  reset(a, { mode: 'single' }); a.get('LOG.data = {squat:[{d:"2026-12-01", s:[[40, 8]]}]}'); assert.equal(a.get('weekOfferHtml()'), '');
  reset(a, { mode: 'program' }); assert.equal(a.get('weekOfferHtml()'), '');
  /* с отметками «Здоровье» план начинается с плашки «Здоровье» — строки нет (при шрифте 200 % первая карточка ближе 7 экранов) */
  reset(a, { mode: 'single', health: ['heart'] }); assert.equal(a.get('weekOfferHtml()'), '');
  /* итог: после понедельника — среда; после пятницы — понедельник следующей недели */
  reset(a); openProgram(a, '2026-12-07'); doDay(a, 0, '2026-12-07');
  assert.deepEqual(a.json('(d => [d.wd, d.name, d.next])(weekNext())'), [2, 'Всё тело Б', false]);
  openProgram(a, '2026-12-11'); a.S.day = 2; a.get('plan = prog.days[2].plan'); doDay(a, 2, '2026-12-11');
  assert.deepEqual(a.json('(d => [d.wd, d.name, d.next])(weekNext())'), [0, 'Всё тело А', true], 'после пятницы — понедельник следующей недели');
});
