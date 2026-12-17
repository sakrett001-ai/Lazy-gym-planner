'use strict';
/* Генератор 4.121, часть Б (замечания к 4.118.0 — Игорь, тренер-методист; Руслан; Майк; план qa-plan-4.118, раздел «4.121»):
   отдых по цели и роли упражнения, а не под время; суперсеты — тяжёлый присед отдельно, жим раньше разводки; «Сила» опытного —
   основные движения дважды в неделю, тяжёлые присед и тяга с пола по очереди; честные строки «Нет: …», «Мало: …» и о времени;
   «разгрузка» вместо «мало»; текст плана без пустых заголовков. Замеры «было → стало» — b121-work/scripts (в материалах ревью). */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadModel } = require('./biomechanics-audit');
const m = loadModel({ fullApp: true });
m.get('renderSetup=()=>{}; renderPlan=()=>{}; logRefresh=()=>{}; LOG.mode="local";');
const a = m.get(`({S, buildPlan, buildProgram, prescribe, ensurePlaces, PLACE_DEFAULTS, GROUP_PRESETS, ensureCustoms, ensureProtect, ensureDur, EXI,
  PATTERN, HEAVY_SPINE, KINDS, KIND_TEST, TWICE_KINDS, DAY_T, kindsHtml, durationWarn, GOALS, DURATIONS, volBars, blocksText, planOutScope})`);
const P = id => a.GROUP_PRESETS.find(p => p.id === id).g.slice();
const LEVELS = ['beg', 'mid', 'adv'], GOALS = ['strength', 'mass', 'cut', 'gentle'], DURS = [null, 'short', 'mid', 'long'];
function reset(extra = {}) {
  a.S.places = a.PLACE_DEFAULTS.map(p => ({ ...p, equip: p.equip.slice() }));
  a.S.place = extra.place || 'gym'; a.S.adapt = null; a.ensurePlaces(a.S);
  Object.assign(a.S, { mode: 'single', format: 'classic', goal: 'mass', level: 'mid', count: 6, groups: P('full'), seed: 7, fav: [], customs: [], custom: null,
    gen: null, protect: [], health: [], days: 3, split: null, week: 1, day: 0, focus: null, logPick: null, dur: null, weekFrom: null }, extra);
  a.ensureCustoms(a.S); a.ensureProtect(a.S); a.ensureDur(a.S);
  m.get('AR.light = false; swaps = S.swaps = {}; rerollMsg = null; LOG.data = {}; prog = null; plan = null;');
}
const items = p => p.blocks.flatMap(b => b.items);
const strip = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/* ---------- 1. отдых (Игорь 1) ---------- */
/* ACSM, Ratamess et al., MSSE 2009; 41(3):687–708, раздел «Rest Periods» (читал текст): основным упражнениям с тяжёлым весом —
   не меньше 2–3 мин, вспомогательным — 1–2 мин; для роста мышц новичку и тренирующемуся — 1–2 мин */
test('rest comes from the goal and the role of the exercise — the same for any time, and inside the ACSM ranges (Igor 1)', () => {
  let n = 0;
  for (const place of ['gym', 'home']) for (const goal of GOALS) for (const level of LEVELS) for (const format of ['classic', 'superset', 'circuit'])
    for (const dur of DURS) {
      reset({ place, goal, level, format, dur });
      const p = a.buildPlan(), G = a.GOALS[goal], tag = `${place} ${goal} ${level} ${format} ${dur}`;
      for (const b of p.blocks) {
        if (b.kind === 'circuit') { assert.equal(b.roundRest, G.circ.roundRest, tag + ': rest after a round'); assert(b.rest === G.circ.rest || b.rest === Math.max(G.circ.rest, 30), tag + ': transition'); continue; }
        if (b.kind === 'pair' && b.items.length > 1) assert.equal(b.rest, G.ss.rest, tag + ': rest after a pair');
        for (const it of b.items) {
          const own = a.prescribe(it.ex, null, p.E, 0, { assist: !!it.rx.assist }).rest;
          assert.equal(it.rx.rest, own, `${tag}: ${it.ex.id} rest ${it.rx.rest} — by goal and role ${own}`); n++;
          if (it.ex.kind || it.ex.g === 'cardio' || it.rx.static) continue;
          if (goal === 'strength' && it.rx.scheme === 'heavy' && !it.rx.assist && level !== 'beg') assert(it.rx.rest >= 120, `${tag}: ${it.ex.id} — core heavy ≥ 2 min`);
          else if (goal === 'strength' || goal === 'mass') assert(it.rx.rest >= 60 && it.rx.rest <= 180, `${tag}: ${it.ex.id} ${it.rx.rest}`);
          if (goal === 'strength' && (it.rx.assist || it.rx.scheme === 'mod' || it.ex.type === 'i')) assert(it.rx.rest <= 120, `${tag}: ${it.ex.id} — assistance 1–2 min`);
          if (goal === 'mass' && level !== 'adv') assert(it.rx.rest <= 120, `${tag}: ${it.ex.id} — hypertrophy 1–2 min`);
        }
      }
    }
  assert(n > 1000, 'exercises checked: ' + n);
});

/* «≈N мин» — та же оценка, что из отдыха в карточке: подходы × (работа + отдых) + переход; в паре суперсета — по кругам пары */
test('«≈N min» adds up from the rest shown in the cards (Igor 1)', () => {
  for (const goal of GOALS) for (const format of ['classic', 'superset']) for (const dur of DURS) {
    reset({ goal, format, dur, level: 'adv' });
    const p = a.buildPlan(); let sec = 0;
    for (const b of p.blocks) {
      if (b.kind === 'list') for (const it of b.items) sec += it.rx.sets * (it.rx.work + it.rx.rest) + 60;
      else {
        const shown = b.items.map(it => it.rx.restShown);
        assert.equal(shown[shown.length - 1], b.rest, `${goal} ${format}: the card shows the pair rest`);
        for (let k = 0; k < b.sets; k++) sec += b.items.filter(it => k < it.rx.sets).reduce((s, it) => s + it.rx.work, 0) + 15 + b.rest;
        sec += 60;
      }
    }
    assert.equal(p.minutes, Math.round(sec / 60), `${goal} ${format} ${dur}`);
  }
});

/* время подгоняется числом упражнений и подходов: короче — меньше подходов, отдых тот же */
test('a short strength workout has fewer sets, not shorter rest (Igor 1)', () => {
  for (const level of LEVELS) {
    reset({ goal: 'strength', level, dur: 'short' });
    const p = a.buildPlan();
    for (const it of items(p)) assert.equal(it.rx.rest, a.prescribe(it.ex, null, p.E, 0, { assist: !!it.rx.assist }).rest, `${level}: ${it.ex.id}`);
    assert(p.items.filter(it => it.rx.scheme === 'heavy' && !it.rx.assist).every(it => it.rx.rest === a.GOALS.strength.rest.c), level + ': core lifts rest 3 min');
  }
});

/* ---------- 2. суперсеты (Игорь 4) ---------- */
test('supersets: a heavy barbell squat or deadlift stands alone, an isolation never comes before the press of its group (Igor 4)', () => {
  let solo = 0, pairs = 0;
  for (const place of ['gym', 'home', 'street']) for (const goal of GOALS) for (const level of LEVELS)
    for (const groups of ['full', 'upper', 'legs', 'push', 'pull']) for (const dur of DURS) for (const seed of [7, 11, 23]) {
      reset({ place, goal, level, groups: P(groups), dur, format: 'superset', seed });
      const p = a.buildPlan(); if (!p.items) continue;
      const tag = `${place} ${goal} ${level} ${groups} ${dur} s${seed}`, seq = items(p);
      for (const b of p.blocks) {
        const heavy = b.items.filter(it => a.HEAVY_SPINE.has(it.ex.id) && ['squat', 'hinge'].includes(a.PATTERN[it.ex.id]) && it.rx.scheme === 'heavy' && !it.rx.assist
          && it.rx.pctN && (it.rx.pctN[0] + it.rx.pctN[1]) / 2 >= 70);
        if (heavy.length) { assert.equal(b.items.length, 1, `${tag}: ${b.items.map(it => it.ex.id).join(' + ')}`); solo++; }
        if (b.items.length < 2) continue;
        pairs++;
        const [x, y] = b.items;
        assert(!(a.HEAVY_SPINE.has(x.ex.id) && a.HEAVY_SPINE.has(y.ex.id)), `${tag}: two spine-loading lifts in a pair — ${x.ex.id} + ${y.ex.id}`);
        assert(!((x.ex.type === 'c') !== (y.ex.type === 'c') && x.ex.g === y.ex.g), `${tag}: isolation paired with a compound of its group — ${x.ex.id} + ${y.ex.id}`);
      }
      seq.forEach((it, i) => {
        if (it.ex.type === 'c') return;
        const later = seq.slice(i + 1).find(c => c.ex.type === 'c' && c.ex.g === it.ex.g);
        assert(!later, `${tag}: ${it.label} ${it.ex.id} before ${later && later.label} ${later && later.ex.id}`);
      });
    }
  assert(solo > 100 && pairs > 1000, `solo ${solo}, pairs ${pairs}`);
  /* как было у Игоря: «Масса», 60+ — присед в паре с разводкой, разводка (A2) раньше жима в Смите (B2) */
  reset({ goal: 'mass', dur: 'long', format: 'superset' });
  const p = a.buildPlan(), at = id => items(p).findIndex(it => it.ex.id === id);
  const sq = p.blocks.find(b => b.items.some(it => it.ex.id === 'squat'));
  assert(sq && sq.items.length === 1, 'the squat stands alone');
  const fly = items(p).find(it => it.ex.type === 'i' && it.ex.g === 'chest'), press = items(p).find(it => it.ex.type === 'c' && it.ex.g === 'chest');
  if (fly && press) assert(at(press.ex.id) < at(fly.ex.id), `${press.ex.id} before ${fly.ex.id}`);
  /* в «Рельефе» присед лёгкий (≈65–71%) — в паре можно, но не с тягой в наклоне */
  reset({ goal: 'cut', level: 'adv', format: 'superset' });
  const c = a.buildPlan(), cb = c.blocks.find(b => b.items.some(it => it.ex.id === 'squat'));
  if (cb && cb.items.length > 1) assert(!cb.items.some(it => it !== cb.items[0] && a.HEAVY_SPINE.has(it.ex.id)), 'cut: squat is not paired with a bent-over row');
});

/* ---------- 3. «Сила» опытного: основные движения дважды в неделю (Игорь 7; Руслан 8) ---------- */
/* 4.128: становая после приседа (spine2) — два рабочих подхода тяжёлой базы, вид засчитан (как в buildProgram) */
const kindDays = (pr, k) => pr.days.filter(d => (d.plan.items || []).some(it => a.KIND_TEST[k](it.ex) && it.ex.type === 'c' && (it.rx.sets0 >= 3 || it.rx.spine2)));
const eligDays = (pr, k) => pr.days.filter(d => a.KINDS[k].g.some(g => (d.plan.groups || []).includes(g)));
/* 4.128 (Игорь 7, Руслан 8 — пятый прогон, «нет»): правило 4.121 «второй раз — другим упражнением» заменено. Главные движения «Силы» —
   по расписанию недели (mainsSchedule): присед и жим лёжа дважды тем же упражнением и в том же диапазоне (у одного упражнения одна
   дозировка — подсказка веса по журналу не путается), становая и жим стоя — раз; второй раз наклона и жима над головой у опытного
   убран (баланс жимов и тяг выводил спину выше «много»). Неделя на 2 дня — каждое главное движение раз (на два дня по два главных
   движения: присед, становая, жим лёжа, жим стоя). Подробно — tools/gen-4128a.test.js */
test('strength, advanced: squat and bench press twice a week with the same exercise, deadlift and overhead press once (Igor 7, Ruslan 8; 4.128)', () => {
  for (const [days, split, dur] of [[4, 'full', null], [4, 'full', 'mid'], [4, 'full', 'long'], [4, 'ul', 'long']]) {
    reset({ goal: 'strength', level: 'adv', mode: 'program', days, split, dur });
    const pr = a.buildProgram(), tag = `${days}×${split} ${dur}`, on = id => pr.days.filter(d => (d.plan.items || []).some(it => it.ex.id === id)).length;
    assert(on('squat') >= 2 && on('bbbench') >= 2, `${tag}: squat ${on('squat')}, bench ${on('bbbench')}`);
    assert.equal(on('deadlift'), 1, tag); assert(on('ohp') >= 1, tag);
  }
  /* становая со штангой — и в неделе «всё тело», и в «верх / низ» (была только в «всё тело», Игорь 7: «в Верх/низ становой нет ни в
     одной из 4 недель цикла») */
  for (const [days, split, dur] of [[2, 'full', null], [2, 'full', 'mid'], [2, 'full', 'long'], [3, 'full', 'mid'], [3, 'full', 'long'], [4, 'full', 'mid'], [4, 'ul', null], [4, 'ul', 'mid'], [5, 'ppl', 'long']]) {
    reset({ goal: 'strength', level: 'adv', mode: 'program', days, split, dur });
    assert(a.buildProgram().days.some(d => (d.plan.items || []).some(it => it.ex.id === 'deadlift')), `${days}×${split} ${dur}: deadlift`);
  }
  /* по сетке: присед и жим лёжа — дважды в каждой неделе от трёх дней, где для них есть два дня (кроме 20–30 мин); каждый вид — хотя
     бы раз (было в 4.127.0: «дважды» любого из четырёх видов — 100 из 144, присед со штангой и жим штанги лёжа дважды — почти никогда) */
  let tot = 0, ok = 0, once = 0, onceTot = 0;
  for (const format of ['classic', 'superset']) for (const [days, split] of [[2, null], [3, null], [4, null], [4, 'full'], [5, null], [5, 'ul']]) for (const dur of DURS) {
    reset({ goal: 'strength', level: 'adv', mode: 'program', days, split, dur, format });
    const pr = a.buildProgram();
    for (const k of ['squat', 'hinge2', 'bench', 'vpush', 'hrow']) { const e = eligDays(pr, k).length, d = kindDays(pr, k).length; if (e) { onceTot++; if (d) once++; } }
    for (const [k, id] of [['squat', 'squat'], ['bench', 'bbbench']]) if (days >= 3 && dur !== 'short' && eligDays(pr, k).length >= 2) {
      tot++; if (pr.days.filter(d => (d.plan.items || []).some(it => it.ex.id === id)).length >= 2) ok++;
    }
  }
  assert(ok === tot && tot === 60, `twice ${ok}/${tot}`);
  assert(once === onceTot && once >= 238, `at least once ${once}/${onceTot}`);
});

test('strength: squat and deadlift in one day — squat first, the deadlift in two sets when the week has two leg days; one leg day — both in full (Starting Strength; 4.128)', () => {
  let both = 0, one = 0, checked = 0;
  for (const level of ['mid', 'adv']) for (const format of ['classic', 'superset']) for (const [days, split] of [[2, null], [3, null], [3, 'ppl'], [4, null], [4, 'full'], [5, null], [5, 'ul']]) for (const dur of DURS) {
    reset({ goal: 'strength', level, mode: 'program', days, split, dur, format });
    const pr = a.buildProgram();
    const legDays = pr.days.filter(d => ['squat', 'hinge2'].some(k => a.KINDS[k].g.some(g => a.DAY_T[d.tid].g.includes(g)))).length;
    for (const d of pr.days) {
      const seq = d.plan.items ? items(d.plan) : [], tag = `${level} ${format} ${days}×${split} ${dur}, ${d.name}`;
      const sq = seq.findIndex(it => it.ex.id === 'squat' && !it.rx.assist), dl = seq.findIndex(it => it.ex.id === 'deadlift' && !it.rx.assist);
      if (sq < 0 || dl < 0) continue;
      if (format === 'classic') assert(sq < dl, `${tag}: deadlift before squat`);
      if (legDays >= 2) { both++; assert(seq[dl].rx.spine2 && seq[dl].rx.sets0 <= 2 && seq[dl].rx.reps === '3–5', `${tag}: deadlift ${seq[dl].rx.sets0} × ${seq[dl].rx.reps}`); }
      /* «20–30 мин» — подходов по времени (дозировка короткой тренировки), и в один день ног их меньше трёх */
      else { one++; assert(!seq[dl].rx.spine2 && seq[dl].rx.sets0 >= (dur === 'short' ? 2 : 3), `${tag}: one leg day — ${seq[dl].rx.sets0}`); }
    }
    /* вспомогательная тяжёлая база (румынская тяга, жим ногами, ягодичный мост) — после главных */
    for (const d of pr.days) {
      const seq = d.plan.items ? items(d.plan) : [];
      const h = seq.findIndex(it => a.HEAVY_SPINE.has(it.ex.id) && ['squat', 'hinge'].includes(a.PATTERN[it.ex.id]) && it.rx.scheme === 'heavy' && !it.rx.assist);
      const l = seq.findIndex(it => a.HEAVY_SPINE.has(it.ex.id) && ['squat', 'hinge'].includes(a.PATTERN[it.ex.id]) && it.rx.assist);
      if (h >= 0 && l >= 0 && format === 'classic') { checked++; assert(h < l, `${level} ${days}×${split} ${dur}, ${d.name}: heavy ${seq[h].ex.id} after ${seq[l].ex.id}`); }
    }
  }
  assert(both > 20 && one > 0 && checked > 20, `two sets: ${both}, full: ${one}, order checked: ${checked}`);
});

/* ---------- 4. строки «Нет: …», «Мало: …» и о времени (Игорь 8, 9, 10) ---------- */
const NAMES = () => Object.fromEntries(Object.entries(a.KINDS).map(([k, v]) => [v.name, k]));
const listOf = (txt, re) => { const mm = txt.match(re); return mm ? mm[1].split(', ').map(n => NAMES()[n]) : []; };
test('weekly kinds: «no room» only for kinds the quota places; bodyweight-only kinds and «few» say what is true (Igor 8, 9)', () => {
  let light = 0, room = 0, few = 0;
  for (const place of ['street', 'home', 'gym']) for (const goal of GOALS) for (const level of LEVELS) for (const [days, split] of [[2, null], [3, null], [4, null], [5, null]]) for (const dur of [null, 'short', 'mid']) {
    reset({ place, goal, level, mode: 'program', days, split, dur });
    const pr = a.buildProgram(), txt = strip(a.kindsHtml(pr.kinds)), tag = `${place} ${goal} ${level} ${days} ${dur}: ${txt}`;
    const noRoom = listOf(txt, /Нет: ([^—]+) — не хватило места/), noWeight = listOf(txt, /Нет: ([^—]+) — здесь для этого нет снаряда с весом/), weak = listOf(txt, /Мало: ([^—]+) — по/);
    for (const k of noRoom) { room++; assert(pr.kinds.on.includes(k), `${tag}: «no room» for ${k}, which the quota does not place`); }
    if (noRoom.length) assert(dur ? /выберите время побольше/.test(txt) : /добавьте упражнение/.test(txt), tag);
    for (const k of noWeight) { light++; assert(!pr.kinds.on.includes(k) && pr.kinds.can.has(k), tag); }
    const kF = level === 'beg' || goal === 'gentle' ? 2 : 3;
    for (const k of weak) {
      few++;
      const its = pr.days.flatMap(d => (d.plan.items || []).filter(it => a.KIND_TEST[k](it.ex)));
      assert(its.length && its.every(it => it.rx.sets0 < kF), `${tag}: «few» ${k} — ${its.map(it => it.ex.id + ' ' + it.rx.sets0).join(', ')}`);
    }
  }
  assert(light > 100, `bodyweight-only lines: ${light}, «no room»: ${room}, «few»: ${few}`);
  /* как было: улица, «Сила», 2 дня по 20–30 мин — присед, жим над головой и тяга «не хватило места» */
  reset({ place: 'street', goal: 'strength', level: 'mid', mode: 'program', days: 2, dur: 'short' });
  const t = strip(a.kindsHtml(a.buildProgram().kinds));
  assert(!/не хватило места/.test(t) && /здесь для этого нет снаряда с весом/.test(t), t);
});

test('the time line under a plan says what is true (Igor 10)', () => {
  /* было: «короче не получается — в каждом упражнении уже наименьшее число подходов» при 8 станциях после выравнивания кругов, и
     «не хватает упражнений» при 7 станциях из большего выбора */
  let n = 0;
  for (const place of ['street', 'home']) for (const goal of GOALS) for (const level of LEVELS) for (const format of ['classic', 'superset', 'circuit'])
    for (const [days, split] of [[3, null], [4, null], [5, null]]) for (const dur of ['short', 'mid', 'long']) {
      reset({ place, goal, level, format, mode: 'program', days, split, dur });
      const pr = a.buildProgram(), D = a.DURATIONS[dur];
      const circ = pr.days.filter(d => d.plan.items && d.plan.blocks[0].kind === 'circuit').map(d => d.plan.blocks[0].rounds);
      for (const d of pr.days) {
        const p = d.plan; if (!p.items || !p.fit || p.fit.ok) continue;
        const w = a.durationWarn(p), tag = `${place} ${goal} ${level} ${format} ${days} ${dur}, ${d.name}: ${w}`; n++;
        assert(w, tag);
        if (p.fit.why === 'long') assert(p.minutes > D.hi, tag);
        if (p.fit.why === 'over') assert(p.minutes > D.hi && p.fit.alt < D.lo, tag);
        if (p.fit.why === 'step') assert(p.minutes < D.lo && p.fit.alt > D.hi, tag);
        if (p.fit.why === 'beg') assert(level === 'beg', tag);
        if (p.fit.why === 'even') assert(format === 'circuit' && new Set(circ).size === 1 && circ[0] === p.fit.rounds, tag);
        if (format === 'circuit') assert(p.fit.why !== 'long' || p.items.length <= 3, tag);
      }
    }
  assert(n > 50, 'warnings checked: ' + n);
  /* «Бережно», новичок, суперсеты, дом, 45 мин: 38 мин (подход новичку уже прибавлен) — а не 51 мин с «короче не получается» */
  reset({ place: 'home', format: 'superset', goal: 'gentle', level: 'beg', dur: 'mid' });
  const p = a.buildPlan();
  /* 4.128: с приседом без веса и мостиком вместо гоблета (решение владельца по «Бережно») тренировка уложилась в 40–50 мин — строки не
     нужно; не уложилась — строка о новичке, а не «короче не получается» */
  assert(p.minutes <= 50 && (p.fit.ok || /^Новичку больше подходов не прибавляем/.test(a.durationWarn(p))), `≈${p.minutes}: ${a.durationWarn(p)}`);
});

/* ---------- 5. мелочи ---------- */
test('deload week: bars below the guide say «разгрузка», not «мало» (Igor 12)', () => {
  reset({ goal: 'mass', mode: 'program', days: 3, week: 4 });
  const pr = a.buildProgram(), groups = new Set(pr.days.flatMap(d => a.DAY_T[d.tid].g));
  const dl = strip(a.volBars(pr.gvol, groups, true)), normal = strip(a.volBars(pr.gvol, groups, false));
  assert(/разгрузка/.test(dl) && !/мало/.test(dl), dl);
  assert(/мало/.test(normal), 'the same bars outside the deload say «мало»');
});

test('plan text: no empty headings — a lone superset exercise has its rest in its own line; empty plans are not exported (Igor 15)', () => {
  reset({ format: 'superset', goal: 'strength', count: 5 });
  const p = a.buildPlan(), lines = a.blocksText(p);
  assert(!lines.some(l => /^[A-Z]:\s*$/.test(l)), lines.join('\n'));
  for (const b of p.blocks) if (b.items.length === 1) assert(lines.some(l => l.startsWith(b.items[0].label + '. ') && /отдых \d/.test(l)), b.items[0].ex.id);
  reset({ customs: [{ id: 'c1', name: 'Пн', group: 'Неделя', items: [{ id: 'squat' }] }, { id: 'c2', name: 'Ср', group: 'Неделя', items: [] }, { id: 'c3', name: 'Пт', group: 'Неделя', items: [{ id: 'bbbench' }] }], custom: 'c1' });
  assert.deepEqual(a.planOutScope('group').map(c => c.id), ['c1', 'c3']);
});
