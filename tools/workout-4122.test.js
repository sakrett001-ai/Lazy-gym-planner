'use strict';
/* 4.122, часть А: тренировка из плана (замечания владельца после настоящей тренировки 07.12.2026) и пункты плана qa-plan-4.118.md,
   раздел «4.122»: подходы, записанные в карточках, — идущая тренировка («Продолжить тренировку → 3 из 10», вход в текущее
   упражнение); «Завершить тренировку» раньше 100 % и честный итог; черновик подхода — только вписанное (вес плана не теряется);
   «Подберите вес…» под полями подхода; плашка бережного режима после «Пропустить»; генератор — прибавка новичку и «дважды в неделю»
   у «Уже тренируюсь» в «Силе». Без страницы — приложение в vm (как workout-flow.test.js); экран, «Назад» и касания —
   tools/ui-check-4122a.mjs. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadModel } = require('./biomechanics-audit');
const plain = x => JSON.parse(JSON.stringify(x));

function app() {
  const m = loadModel({ fullApp: true });
  m.get('renderSetup=()=>{}; renderPlan=()=>{}; logRefresh=()=>{}; LOG.mode="local";');
  const a = m.get(`({S, LOG, buildPlan, buildProgram, workoutQueue, todayKey, dayKey, PLACE_DEFAULTS, GROUP_PRESETS, ensurePlaces, ensureCustoms, ensureFold,
    ensureProtect, ensureDur, ensureHealth, wkNormalize, wkSet, wkCount, wkFirstOpen, wkPlanOnly, wkCurrent, wkPlanState, workoutStartHtml,
    workoutEndPlanHtml, workoutEndAsk, workoutKgHint, suggest, gentleShut, gentleHtml, HEART_STOP, applyDose, doseRounds, prescribe, effEquip, EXI, KIND_TEST, KINDS,
    TWICE_KINDS, strengthTwice, localStorage})`);
  a.m = m;
  return a;
}
function reset(a, extra = {}) {
  a.S.places = a.PLACE_DEFAULTS.map(p => ({ ...p, equip: p.equip.slice() })); a.S.place = extra.place || 'gym'; a.S.adapt = null; a.ensurePlaces(a.S);
  Object.assign(a.S, { mode: 'single', format: 'classic', goal: 'mass', level: 'mid', count: 5, groups: ['chest', 'back', 'shoulders'], seed: 3, fold: null,
    fav: [], customs: [], custom: null, gen: null, protect: [], health: [], days: 3, split: null, week: 1, day: 0, focus: null, logPick: null, dur: null, weekFrom: null }, extra);
  a.ensureCustoms(a.S); a.ensureFold(a.S); a.ensureProtect(a.S); a.ensureDur(a.S); a.ensureHealth(a.S);
  a.m.get('AR.light = false; swaps = S.swaps = {}; rerollMsg = null; LOG.data = {}; prog = null; plan = null; S.pain = {off:[], pend:[], log:[]};');
  a.localStorage.removeItem('podhod.workout.v3');
}
const put = (a, id, k, d, set, at) => {
  const ss = a.LOG.data[id] || (a.LOG.data[id] = []);
  let s = ss.find(x => x.d === d); if (!s) { s = { d, s: [] }; if (at) s.at = at; ss.push(s); }
  while (s.s.length < k) s.s.push(null);
  s.s[k] = set;
};
const strip = h => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/* ---------- п. 2 владельца: подходы записаны в карточках плана — тренировка идёт ---------- */
test('sets ticked in the plan cards: «Продолжить тренировку → 3 из 10», not «Начать»; all done — «сделана»; nothing — «Начать» (owner 2)', () => {
  const a = app(); reset(a);
  const plan = a.m.get('plan = buildPlan({})'), q = a.workoutQueue(plan), today = a.todayKey();
  assert.equal(a.wkPlanOnly(q, a.LOG.data, today), null, 'ничего не записано — нет идущей тренировки');
  for (const k of [0, 1, 2]) put(a, q[k].it.ex.id, q[k].k, today, [40, 10]);
  assert.deepEqual(plain(a.wkPlanOnly(q, a.LOG.data, today)), { kind: 'continue', done: 3, total: q.length });
  /* состояние кнопки — без начатой тренировки в хранилище (её не открывали) */
  const w = a.m.get('workoutPlanState()');
  assert.deepEqual(plain(w), { kind: 'continue', done: 3, total: q.length });
  /* 4.123 (Тимур 2): «→» неразрывно со словом (&nbsp;) */
  assert.equal(strip(a.workoutStartHtml(w)).replace(/&nbsp;/g, ' '), `Продолжить тренировку → 3 из ${q.length} подходов`);
  /* вчерашние записи — не сегодняшняя тренировка */
  const y = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return a.dayKey(d); })();
  a.LOG.data = {}; for (const k of [0, 1]) put(a, q[k].it.ex.id, q[k].k, y, [40, 10]);
  assert.equal(a.m.get('workoutPlanState()').kind, 'start', 'записи вчерашнего дня — «Начать тренировку»');
  /* записано всё — «Сегодня тренировка сделана ✓» */
  a.LOG.data = {}; q.forEach(s => put(a, s.it.ex.id, s.k, today, [40, 10]));
  assert.equal(a.m.get('workoutPlanState()').kind, 'done');
  /* вопрос о вчерашней тренировке — главнее: он остаётся, как был */
  a.LOG.data = {}; put(a, q[0].it.ex.id, 0, y, [40, 10]); put(a, q[1].it.ex.id, q[1].k, today, [40, 10]);
  a.localStorage.setItem('podhod.workout.v3', JSON.stringify({ stamp: a.m.get('workoutStamp(workoutQueue(plan))'), day: y, days: [y], index: 1, done: 1, total: q.length }));
  assert.equal(a.m.get('workoutPlanState()').kind, 'ask');
});

test('«Продолжить тренировку» enters the current exercise — after the last set of the exercise started last today, not the first one (owner 2)', () => {
  const a = app(); reset(a);
  const plan = a.m.get('plan = buildPlan({})'), q = a.workoutQueue(plan), today = a.todayKey(), value = s => a.wkSet(a.LOG.data, s.it.ex.id, s.k, [today]);
  const ids = [...new Set(q.map(s => s.it.ex.id))], at = id => q.findIndex(s => s.it.ex.id === id);
  assert(ids.length >= 3, ids.join());
  /* первое упражнение начато в 10:00 и сделано не целиком, третье — в 10:20, один подход: войти ко второму подходу третьего */
  put(a, ids[0], 0, today, [40, 10], 1000); put(a, ids[2], 0, today, [20, 12], 2000);
  const c = a.wkCurrent(q, a.LOG.data, [today], value, []);
  assert.equal(q[c.index].it.ex.id, ids[2], `текущее упражнение — третье (${q[c.index].it.ex.id})`);
  assert.equal(q[c.index].k, 1);
  assert.equal(c.last, at(ids[2]));
  /* без отметок времени (записи прежних версий) — после последнего записанного по порядку */
  a.LOG.data = {}; put(a, ids[0], 0, today, [40, 10]); put(a, ids[1], 0, today, [40, 10]);
  assert.equal(q[a.wkCurrent(q, a.LOG.data, [today], value, []).index].it.ex.id, ids[1]);
  /* ничего не записано — первый подход */
  a.LOG.data = {};
  assert.deepEqual(plain(a.wkCurrent(q, a.LOG.data, [today], value, [])), { index: 0, last: -1, at: null });
});

/* ---------- п. 3 владельца: «Завершить тренировку» раньше 100 % ---------- */
test('finished early: the plan says «Тренировка завершена ✓ · 7 из 10 подходов» and offers «итог»; while it runs — «Завершить тренировку» with a question (owner 3)', () => {
  const a = app(); reset(a);
  const plan = a.m.get('plan = buildPlan({})'), q = a.workoutQueue(plan), today = a.todayKey();
  for (const k of [0, 1, 2]) put(a, q[k].it.ex.id, q[k].k, today, [40, 10]);
  /* идёт — строка «Завершить тренировку», переспрос с числами */
  const run = a.m.get('workoutPlanState()');
  assert.match(a.workoutEndPlanHtml(run), /data-wip="endask"[^>]*>Завершить тренировку</);
  const ask = a.workoutEndPlanHtml(run, true);
  assert.match(strip(ask), new RegExp(`^Сделано 3 из ${q.length}\\. Завершить тренировку\\? Завершить Отмена$`), strip(ask));
  assert.equal(a.workoutEndAsk(7, 10), 'Сделано 7 из 10. Завершить тренировку?');
  /* закончили раньше — тренировка закрыта, кнопка — её итог; новой тренировки кнопка не начинает */
  a.localStorage.setItem('podhod.workout.v3', JSON.stringify({ stamp: a.m.get('workoutStamp(workoutQueue(plan))'), day: today, days: [today], index: 3, ended: true, done: 3, total: q.length, dur: 600000 }));
  const w = a.m.get('workoutPlanState()');
  assert.deepEqual(plain(w), { kind: 'done', part: true, done: 3, total: q.length });
  /* 4.123 (Тимур 2): подпись одной строкой «Тренировка завершена ✓ · итог →», число подходов — второй строкой */
  assert.equal(strip(a.workoutStartHtml(w)).replace(/&nbsp;/g, ' '), `Тренировка завершена ✓ · итог → 3 из ${q.length} подходов`);
  assert.equal(a.workoutEndPlanHtml(w), '', 'закончена — строки «Завершить тренировку» нет');
  /* сделано всё — прежняя надпись */
  q.forEach(s => put(a, s.it.ex.id, s.k, today, [40, 10]));
  assert.equal(strip(a.workoutStartHtml(a.m.get('workoutPlanState()'))).replace(/&nbsp;/g, ' '), 'Тренировка сделана ✓ · итог →');
  /* ничего не записано — ни «Завершить», ни «Продолжить» */
  reset(a); a.m.get('plan = buildPlan({})');
  assert.equal(a.m.get('workoutPlanState()').kind, 'start');
  assert.equal(a.workoutEndPlanHtml(a.m.get('workoutPlanState()')), '');
});

/* ---------- план, п. 5: «Подберите вес…» на экране подхода ---------- */
test('first set without a past record: «Подберите вес…» right under the fields where the weight is typed (plan 5 — Vera 8)', () => {
  const a = app(); reset(a, { goal: 'mass', level: 'mid' });
  const plan = a.m.get('plan = buildPlan({})'), it = plan.items.find(x => a.m.get(`loadType(EXI["${x.ex.id}"])`) === 'kg');
  assert(it, 'в плане есть упражнение со снарядом');
  const sg = a.suggest(it);
  assert.equal(sg.tone, 'new');
  const hint = a.workoutKgHint('none', it, sg, null, 0);
  assert.match(hint, /^Первая запись\. Подберите вес, с которым .+\. Впишите его и результат\.$/, hint);
  /* вес известен (по плану, как в прошлом подходе) — подсказки о подборе нет, как раньше */
  assert.doesNotMatch(a.workoutKgHint('carried', it, sg, null, 1), /Подберите/);
});

/* ---------- план, п. 6: после «Пропустить» плашка бережного режима свёрнута ---------- */
test('after «Пропустить» in the first questions the gentle-mode box is folded; opened by hand — stays open; the plan stays gentle (plan 6 — Kira 3)', () => {
  const a = app(); reset(a, { goal: 'gentle', level: 'beg' });
  assert.equal(a.gentleShut(), false, 'обычно — раскрыта');
  a.S.frSkipped = true;
  assert.equal(a.gentleShut(), true, 'после «Пропустить» — свёрнута');
  a.S.fold.gentle = 'open';
  assert.equal(a.gentleShut(), false, 'раскрыл сам — раскрыта');
  /* стоп-сигналы сердца не прячутся: свёрнута — абзац сразу после плашки (вне свёрнутой части), раскрыта — внутри, ровно один раз */
  const stops = h => (h.match(/class="gentle-stop[^"]*"/g) || []).length, after = h => h.slice(h.indexOf('</details>'));
  a.S.fold.gentle = false;
  let h = a.gentleHtml();
  assert(/<details class="gentle-box">/.test(h), 'свёрнута');
  assert.equal(stops(h), 1, 'стоп-сигналы — один раз');
  assert(after(h).includes(a.HEART_STOP) && /class="gentle-stop gentle-stop-out"/.test(after(h)), 'свёрнута — стоп-сигналы под плашкой, вне свёрнутой части, текст целиком');
  a.S.fold.gentle = 'open'; h = a.gentleHtml();
  assert(/<details class="gentle-box" open>/.test(h) && stops(h) === 1 && !after(h).includes('gentle-stop') && h.includes(a.HEART_STOP), 'раскрыта — внутри, один раз');
  /* «Здоровье» отмечено — стоп-сигналы в её плашке, здесь их нет (как раньше) */
  a.S.fold.gentle = false; a.S.health = ['heart']; a.ensureHealth(a.S);
  assert.equal(stops(a.gentleHtml()), 0, 'при «Здоровье» — в её плашке');
  a.S.health = []; a.ensureHealth(a.S);
  a.S.fold.gentle = false; a.S.goal = 'mass';
  assert.equal(a.gentleShut(), false, 'сменил цель — строки «Вы пропустили вопросы» нет, плашка как обычно');
  /* бережный план — как был: прыжков и тяжёлой штанги на спину нет */
  a.S.goal = 'gentle'; a.S.protect = ['knees']; a.ensureProtect(a.S);
  const p = a.m.get('buildPlan({})');
  assert(p.items.every(it => !a.m.get(`stressIdsOf(EXI["${it.ex.id}"])`).some(r => ['knee', 'kneeOpen', 'landing'].includes(r))), 'с «Коленями» — без нагрузки на колени');
});

/* ---------- план, п. 8: генератор ---------- */
test('a beginner gets at most 4 sets (rounds) per exercise when time adds sets; 4 base sets get no 5th (owner on review 4.121; ACSM 2009, p. 691)', () => {
  const a = app();
  let n = 0;
  for (const place of ['gym', 'home']) for (const goal of ['strength', 'mass', 'cut', 'gentle']) for (const format of ['classic', 'superset', 'circuit']) for (const dur of ['mid', 'long'])
    for (const groups of [a.GROUP_PRESETS.find(p => p.id === 'full').g.slice(), ['chest', 'shoulders', 'triceps'], ['quads', 'glutes', 'hams', 'calves']]) {
      reset(a, { place, goal, format, dur, level: 'beg', groups });
      const p = a.buildPlan(), tag = `${place} ${goal} ${format} ${dur} ${groups.join('+')}`;
      for (const it of p.items || []) {
        n++;
        const sets = it.rx.circ ? (it.rounds || it.rx.sets) : it.rx.sets;
        assert(sets <= 4, `${tag}: ${it.ex.id} ${sets}`);
      }
    }
  assert(n > 300, `checked ${n}`);
  /* сама прибавка: 2 → 3, 3 → 4, 4 → 4; у тех, кто уже тренируется, — как раньше */
  reset(a, { level: 'beg' });
  const rx = s => ({ sets: s, setsTop: 5 });
  assert.deepEqual([2, 3, 4].map(s => a.applyDose(rx(s), { s: 1 }).sets), [3, 4, 4]);
  assert.deepEqual([2, 3, 4].map(s => a.applyDose(rx(s), { s: 2 }).sets), [4, 4, 4]);
  assert.deepEqual([2, 3, 4].map(r => a.doseRounds(r, { s: 2 })), [4, 4, 4]);
  assert.deepEqual([3, 4].map(s => a.applyDose(rx(s), { s: -1 }).sets), [2, 3], 'короче — подход меньше, как раньше');
  reset(a, { level: 'mid' });
  assert.deepEqual([3, 4].map(s => a.applyDose(rx(s), { s: 1 }).sets), [4, 5]);
  assert.deepEqual([3, 4].map(r => a.doseRounds(r, { s: 2 })), [5, 6]);
});

test('«Strength», «I already train»: squat, hinge, bench and overhead press twice a week in total-body weeks; split weeks and beginners — as before (owner on review 4.121; ACSM 2009 «Frequency»)', () => {
  const a = app(), FULL = a.GROUP_PRESETS.find(p => p.id === 'full').g;
  const kindDays = (pr, k) => pr.days.filter(d => (d.plan.items || []).some(it => a.KIND_TEST[k](it.ex) && it.ex.type === 'c' && it.rx.sets0 >= 3));
  const eligDays = (pr, k) => pr.days.filter(d => a.KINDS[k].g.some(g => (d.plan.groups || []).includes(g)));
  const week = o => { reset(a, { count: 6, groups: FULL.slice(), seed: 7, ...o }); return a.buildProgram(); };
  reset(a, { goal: 'strength', level: 'mid' });
  assert.equal(a.strengthTwice(['fa', 'fb', 'fc']), true, 'неделя всего тела');
  assert.equal(a.strengthTwice(['up', 'lo', 'up', 'lo']), false, '«Верх / низ» — как раньше: каждая группа и так дважды');
  assert.equal(a.strengthTwice(['push', 'pull', 'legs']), false);
  reset(a, { goal: 'strength', level: 'adv' }); assert.equal(a.strengthTwice(['up', 'lo', 'up', 'lo']), true, 'опытному — как в 4.121');
  reset(a, { goal: 'strength', level: 'beg' }); assert.equal(a.strengthTwice(['fa', 'fb', 'fc']), false, 'новичку — как раньше');
  reset(a, { goal: 'mass', level: 'mid' }); assert.equal(a.strengthTwice(['fa', 'fb', 'fc']), false, 'не «Сила» — как раньше');
  reset(a, { goal: 'strength', level: 'mid', dur: 'short' }); assert.equal(a.strengthTwice(['fa', 'fb', 'fc']), false, '20–30 мин — один раз, как у опытного');
  /* неделя всего тела ×4, где места хватает на всё: каждый вид дважды, второй раз — другим упражнением (как у опытного в rx-4121) */
  for (const dur of [null, 'mid', 'long']) {
    const pr = week({ goal: 'strength', level: 'mid', mode: 'program', days: 4, split: 'full', dur }), tag = `4×full ${dur}`;
    for (const k of a.TWICE_KINDS) if (eligDays(pr, k).length >= 2) {
      assert(kindDays(pr, k).length >= 2, `${tag}: ${k} on ${kindDays(pr, k).length} day(s)`);
      const ids = pr.days.flatMap(d => (d.plan.items || []).filter(it => a.KIND_TEST[k](it.ex) && it.ex.type === 'c').map(it => it.ex.id));
      assert.equal(new Set(ids).size, ids.length, `${tag}: ${k} — ${ids.join(', ')}`);
    }
  }
  /* недели всего тела (2, 3, 4 дня): дважды — не реже, чем у опытного на тех же неделях (49 из 72; у «Уже тренируюсь» в 4.121.0 —
     22); потолок подходов упражнения (generator-4109) — пять */
  let tot = 0, ok = 0;
  for (const format of ['classic', 'superset']) for (const [days, split] of [[2, null], [3, null], [4, 'full']]) for (const dur of [null, 'short', 'mid', 'long']) {
    const pr = week({ goal: 'strength', level: 'mid', mode: 'program', days, split, dur, format });
    for (const k of a.TWICE_KINDS) { if (eligDays(pr, k).length >= 2 && dur !== 'short') { tot++; if (kindDays(pr, k).length >= 2) ok++; } }
    for (const d of pr.days) for (const it of d.plan.items || []) assert(it.rx.sets <= 5, `${format} ${days}×${split} ${dur}: ${it.ex.id} ${it.rx.sets}`);
  }
  assert(ok >= 49 && tot === 72, `twice ${ok}/${tot}`);
});
