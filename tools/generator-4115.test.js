'use strict';
/* Генератор, третья ступень (4.115; отчёты тестеров 4.112.0 — Игорь, тренер-методист; Артём, Галина). Квота видов движения
   по делу, дни «Жим» и «Тяга», тренированным в полном зале — штанга, блок и тренажёр, не больше пяти подходов на упражнение,
   приводящие — малая группа, круговая по времени, порядок, недели 2–3 в шкале, новичок, «вчера — сегодня отдых», «Вернуть» на
   несколько шагов, нагрузка в тексте копии. Замер «было → стало» по сетке — a115-work/scripts/grid115.js (в материалах ревью). */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadModel } = require('./biomechanics-audit');
const plain = x => JSON.parse(JSON.stringify(x));
const m = loadModel({ fullApp: true });
m.get('renderSetup=()=>{}; renderPlan=()=>{}; logRefresh=()=>{}; LOG.mode="local";');
const a = m.get(`({S, buildPlan, buildProgram, prescribe, ensurePlaces, PLACE_DEFAULTS, GROUP_PRESETS, ensureCustoms, ensureProtect, ensureDur, EXI, EX, PATTERN,
  KINDS, KIND_TEST, kindsHtml, volScale, volScaleOf, effEquip, rerollPlan, rerollBack, rerollText, restTodayGroups, restTodayInfo, blocksText, planText,
  DAY_T, WEEKS, EX_TOP, GOALS, warnHtml})`);
const P = id => a.GROUP_PRESETS.find(p => p.id === id).g.slice();
const LEVELS = ['beg', 'mid', 'adv'], GOALS = ['strength', 'mass', 'cut', 'gentle'];
function reset(extra = {}) {
  a.S.places = a.PLACE_DEFAULTS.map(p => ({ ...p, equip: p.equip.slice() })); a.S.places.push({ id: 'none', name: 'Пусто', equip: [] });
  a.S.place = extra.place || 'gym'; a.S.adapt = null; a.ensurePlaces(a.S);
  Object.assign(a.S, { mode: 'single', format: 'classic', goal: 'mass', level: 'mid', count: 6, groups: P('full'), seed: 7, fav: [], customs: [], custom: null,
    gen: null, protect: [], health: [], days: 3, split: null, week: 1, day: 0, focus: null, logPick: null, dur: null, weekFrom: null }, extra);
  a.ensureCustoms(a.S); a.ensureProtect(a.S); a.ensureDur(a.S);
  m.get('AR.light = false; swaps = S.swaps = {}; rerollMsg = null; LOG.data = {}; prog = null; plan = null;');
}
const ids = p => (p.items || []).map(it => it.ex.id);
const floorOf = (level, goal) => level === 'beg' || goal === 'gentle' ? 2 : 3;
const compound = ex => ex.type === 'c' && ex.g !== 'abs' && ex.g !== 'cardio' && !ex.kind;
const SPLITS = [[2, 'full'], [3, 'full'], [3, 'ppl'], [4, 'ul'], [4, 'full'], [5, 'ppl'], [5, 'ul']];
const gymWeeks = [];
for (const level of LEVELS) for (const goal of GOALS) for (const [days, split] of SPLITS) for (const dur of [null, 'long']) {
  reset({ level, goal, mode: 'program', days, split, dur });
  gymWeeks.push({ tag: `${level} ${goal} ${days}×${split} ${dur || '-'}`, level, goal, days, split, dur, pr: a.buildProgram() });
}

test('weekly kinds count only with working sets of a compound; the note says «есть», «мало» or «нет» (Igor 1, 2, 13)', () => {
  for (const w of gymWeeks) {
    const items = w.pr.days.flatMap(d => d.plan.items || []);
    for (const k of Object.keys(a.KINDS)) {
      /* 4.128: становая после приседа в том же дне — два рабочих подхода тяжёлой базы (spine2; Starting Strength: присед 3 × 5, становая
         1 × 5) — вид засчитан, как и в программе (buildProgram) */
      const enough = items.filter(it => a.KIND_TEST[k](it.ex) && compound(it.ex) && (it.rx.sets0 >= floorOf(w.level, w.goal) || it.rx.spine2));
      assert(enough.length, `${w.tag}: ${k} — ${items.filter(it => a.KIND_TEST[k](it.ex)).map(it => it.ex.id + ' ' + it.rx.sets0).join(', ') || 'нет'}`);
    }
  }
  /* гиперэкстензия — прицельное: вида «наклон» не закрывает (было: у опытного на 5 днях наклон недели — гиперэкстензия 2 × 10–12) */
  assert.equal(a.KIND_TEST.hinge2(a.EXI.hyper), false);
  assert.equal(a.KIND_TEST.hinge2(a.EXI.rdl), true);
  /* дома и на улице — все пять видов: что есть, чего нет и почему */
  reset({ place: 'street', goal: 'strength', mode: 'program', days: 2, split: 'ul', dur: 'mid' });
  const street = a.kindsHtml(a.buildProgram().kinds);
  assert.match(street, /За неделю есть: /); assert.match(street, /здесь для этого нет снаряда/);
  for (const k of Object.keys(a.KINDS)) assert(street.includes(a.KINDS[k].name), `street: ${k} is named — ${street}`);
  reset({ place: 'home', level: 'beg', mode: 'program', days: 5, dur: 'mid' });
  const home = a.kindsHtml(a.buildProgram().kinds);
  for (const k of Object.keys(a.KINDS)) assert(home.includes(a.KINDS[k].name), `home: ${k} is named — ${home}`);
  /* «мало»: вид в неделе только одним-двумя подходами */
  const fake = { on: ['hrow'], off: [], have: new Set(), weak: new Set(['hrow']), all: ['hrow'], can: new Set(['hrow']) };
  /* 4.121 (Игорь 8): «мало» — о подходах в упражнении (вид засчитывается от трёх рабочих), а не «за неделю»: за неделю их бывало и
     четыре — две тяги по два подхода; новичку вид засчитывается от двух подходов — «мало» значит по одному */
  assert.match(a.kindsHtml(fake), /Мало: горизонтальная тяга — по одному подходу в упражнении, а рабочих нужно от двух\./);
  a.S.level = 'mid';
  assert.match(a.kindsHtml(fake), /Мало: горизонтальная тяга — по одному-два подхода в упражнении, а рабочих нужно от трёх\./);
});

test('push day has a bench press and an overhead press, pull day — a row and a vertical pull (Igor 1)', () => {
  let push = 0, pull = 0;
  for (const w of gymWeeks) for (const d of w.pr.days) {
    if (!d.plan.items) continue;
    const ex = d.plan.items.map(it => it.ex);
    if (d.tid === 'push') { push++; assert(ex.some(a.KIND_TEST.bench) && ex.some(a.KIND_TEST.vpush), `${w.tag} ${d.name}: ${ids(d.plan)}`); }
    if (d.tid === 'pull') { pull++; assert(ex.some(a.KIND_TEST.hrow) && ex.some(a.KIND_TEST.vpull), `${w.tag} ${d.name}: ${ids(d.plan)}`); }
  }
  assert(push > 40 && pull > 40, `${push} push days, ${pull} pull days`);
  /* было: опытный, 5 дней — в «Тяге» одна тяга гири 6 × 6–10, в «Жиме» нет жима лёжа */
  reset({ level: 'adv', mode: 'program', days: 5, dur: 'long' });
  const pr = a.buildProgram(), byT = t => pr.days.find(d => d.tid === t).plan;
  assert(!ids(byT('pull')).includes('kbrow'), ids(byT('pull')).join(' '));
});

test('trained in a full gym: barbell, dumbbells, cable and machines before kettlebell and band; at home and for beginners — as before (Igor 3, 19, 20)', () => {
  const soft = ex => /^kb/.test(ex.id) || (ex.eq.length > 0 && ex.eq.every(g => g.every(id => id === 'band' || id === 'kb')));
  let n = 0, hit = 0;
  for (const level of ['mid', 'adv']) for (const goal of ['strength', 'mass', 'cut']) for (const gn of ['full', 'upper', 'legs', 'pull', 'push']) for (const dur of [null, 'long']) {
    reset({ level, goal, groups: P(gn), dur });
    for (const it of a.buildPlan().items) { n++; if (soft(it.ex)) hit++; }
  }
  for (const w of gymWeeks) if (w.level !== 'beg') for (const d of w.pr.days) for (const it of d.plan.items || []) { n++; if (soft(it.ex)) hit++; }
  assert(hit / n < 0.02, `${hit} of ${n} kettlebell or band exercises in a full gym`);
  /* главные присед и наклон недели — не гиря и не гоблет */
  for (const w of gymWeeks) if (w.level !== 'beg') {
    const items = w.pr.days.flatMap(d => d.plan.items || []);
    for (const k of ['squat', 'hinge2']) assert(items.some(it => a.KIND_TEST[k](it.ex) && !soft(it.ex) && it.ex.id !== 'goblet'), `${w.tag}: ${k} — ${items.filter(it => a.KIND_TEST[k](it.ex)).map(it => it.ex.id)}`);
  }
  /* дома резина и гантели остаются */
  reset({ place: 'home', level: 'mid' });
  assert(a.buildPlan().items.some(it => it.ex.eq.some(g => g.includes('band'))), 'home keeps bands: ' + ids(a.buildPlan()));
});

test('at most five sets of one exercise; a carry — three (owner, plan 4.112: «four or five»; Igor 4, 5, 22)', () => {
  let n = 0;
  const check = (p, tag) => { for (const it of p.items || []) { if (it.rx.circ || it.rx.static) continue; n++; assert(it.rx.sets <= (it.ex.kind === 'dist' ? 3 : 5), `${tag}: ${it.ex.id} ${it.rx.sets}×`); } };
  for (const place of ['gym', 'home', 'street']) for (const level of LEVELS) for (const goal of GOALS) for (const format of ['classic', 'superset']) for (const gn of ['full', 'upper', 'pull']) for (const dur of [null, 'long']) {
    reset({ place, level, goal, format, groups: P(gn), dur }); check(a.buildPlan(), `${place} ${level} ${goal} ${format} ${gn} ${dur}`);
  }
  for (const w of gymWeeks) for (const week of [1, 2, 3]) {
    reset({ level: w.level, goal: w.goal, mode: 'program', days: w.days, split: w.split, dur: w.dur, week });
    for (const d of a.buildProgram().days) check(d.plan, `${w.tag} week ${week} ${d.name}`);
  }
  assert(n > 5000, 'exercises checked: ' + n);
  /* было: «Масса», опытный, 60+ мин, руки — 4 упражнения по 5–6 подходов; теперь их больше */
  reset({ level: 'adv', groups: ['biceps', 'triceps'], dur: 'long' });
  assert(a.buildPlan().items.length >= 5, ids(a.buildPlan()).join(' '));
  /* дома нет прогулки фермера: 30 м с гантелями в квартире не пройти */
  for (const level of LEVELS) for (const [days, split] of SPLITS) { reset({ place: 'home', level, mode: 'program', days, split }); assert(!a.buildProgram().days.some(d => ids(d.plan).includes('farmer')), `home ${level} ${days}×${split}`); }
});

test('adductors are a small group: own scale, one exercise per workout, no separate station in a circuit (owner, question 6; Igor 6, 21)', () => {
  reset();
  assert.deepEqual(plain(a.volScaleOf('adductors')), { lo: 5, hi: 20, small: true });
  assert.deepEqual(plain(a.volScaleOf('quads')), plain(a.volScale()));
  reset({ level: 'beg' }); assert.equal(a.volScaleOf('adductors').lo, 2);
  for (const place of ['gym', 'home', 'homeband']) for (const level of LEVELS) for (const goal of GOALS) for (const format of ['classic', 'superset', 'circuit']) for (const dur of [null, 'long']) {
    reset({ place, level, goal, format, groups: P('legs'), dur });
    const p = a.buildPlan(), add = p.items.filter(it => it.ex.g === 'adductors');
    assert(add.length <= (format === 'circuit' ? 0 : 1), `${place} ${level} ${goal} ${format} ${dur}: ${ids(p)}`);
  }
  /* было: новичку «Ноги», 60+ — сведение в тренажёре и сведение на блоке, два подъёма на носки */
  reset({ level: 'beg', groups: P('legs'), dur: 'long' });
  const p9 = a.buildPlan();
  assert(p9.items.filter(it => it.ex.g === 'adductors').length <= 1 && p9.items.filter(it => a.PATTERN[it.ex.id] === 'calf').length <= 1, ids(p9).join(' '));
  /* только приводящие — упражнений на них больше одного */
  reset({ groups: ['adductors'], count: 3 });
  assert(a.buildPlan().items.length >= 2);
  /* полоса и строка под ней — своя граница */
  reset({ mode: 'program', days: 4, split: 'ul' });
  m.get('prog = buildProgram()');
  assert.match(m.get("volScaleText(['adductors'])"), /У приводящих нижняя граница — 5/);
  assert.doesNotMatch(m.get('volScaleText()'), /нижняя граница —/);
});

test('circuit week: days have the same number of rounds; a novice’s week is not 17, 23 and 41 minutes (Igor 7)', () => {
  for (const level of LEVELS) for (const goal of ['cut', 'mass', 'gentle']) for (const dur of ['short', 'mid', 'long']) for (const days of [2, 3, 4]) {
    reset({ level, goal, format: 'circuit', mode: 'program', days, split: 'full', dur });
    const r = a.buildProgram().days.filter(d => d.plan.items).map(d => d.plan.blocks[0].rounds);
    assert(Math.max(...r) - Math.min(...r) <= 0, `${level} ${goal} ${dur} ${days}: rounds ${r}`);
  }
  reset({ level: 'beg', goal: 'cut', format: 'circuit', mode: 'program', days: 3, split: 'full', dur: 'mid' });
  const mins = a.buildProgram().days.map(d => d.plan.minutes);
  assert(Math.max(...mins) - Math.min(...mins) <= 6, 'minutes ' + mins);
});

test('order: the heavy bent-over row before hinges, main press and pull not in the last superset pair (Igor 8, 14)', () => {
  reset({ goal: 'strength', level: 'adv', groups: P('pull'), dur: 'long' });
  const p = a.buildPlan(), order = p.blocks.flatMap(b => b.items).map(it => it.ex.id), row = order.indexOf('bbrow');
  if (row >= 0) assert(!order.slice(0, row).some(id => a.PATTERN[id] === 'hinge'), order.join(' '));
  for (const place of ['gym', 'home']) for (const level of ['mid', 'adv']) for (const goal of ['mass', 'cut']) for (const dur of ['mid', 'long']) {
    reset({ place, level, goal, format: 'superset', dur });
    const q = a.buildPlan(); if (q.blocks.length < 4) continue;
    const up = q.blocks.findIndex(b => b.items.some(it => ['hpush', 'ipush', 'vpush', 'hrow', 'vpull'].includes(a.PATTERN[it.ex.id]) && it.ex.type === 'c'));
    assert(up <= 1, `${place} ${level} ${goal} ${dur}: ${q.blocks.map(b => b.items.map(it => it.ex.id).join('+')).join(' | ')}`);
  }
});

test('loading and peak weeks stay within «high» +1 on the app’s own scale (Igor 10)', () => {
  let n = 0, over = 0;
  for (const w of gymWeeks) {
    if ((w.level === 'beg' || w.goal === 'gentle') && w.days > 3) continue;
    for (const week of [2, 3]) {
      reset({ level: w.level, goal: w.goal, mode: 'program', days: w.days, split: w.split, dur: w.dur, week });
      const pr = a.buildProgram();
      for (const [g, v] of Object.entries(pr.gvol)) if (g !== 'cardio') { n++; if (Math.round(v * 2) / 2 > a.volScaleOf(g).hi + 1) over++; }
    }
  }
  /* было (4.114.0): выше «много» — в 804 неделях 2–3 из 1680 на быстрой сетке; остаются случаи, где каждое упражнение уже на
     нижней границе подходов */
  assert(over / n < 0.01, `${over} of ${n} group-weeks above «high» + 1`);
});

test('beginner in the gym: fewer lifts with a peak load on the lower back; isolation never has more sets than the main lift (Artyom 5, Igor 23)', () => {
  let lum = 0, n = 0;
  const lumbar = m.get('begLumbar');
  for (const goal of ['strength', 'mass', 'cut']) for (const gn of ['full', 'legs']) for (const dur of [null, 'mid', 'long']) {
    reset({ level: 'beg', goal, groups: P(gn), dur });
    for (const it of a.buildPlan().items) { n++; if (lumbar(it.ex)) lum++; }
  }
  assert(lum / n < 0.12, `${lum} of ${n}`);
  for (const [days, split] of SPLITS) for (const goal of GOALS) {
    reset({ level: 'beg', goal, mode: 'program', days, split });
    for (const d of a.buildProgram().days) {
      const its = d.plan.items || [], main = Math.max(0, ...its.filter(it => compound(it.ex)).map(it => it.rx.sets0));
      if (main) for (const it of its) if (it.ex.type === 'i') assert(it.rx.sets0 <= main, `${days}×${split} ${goal} ${d.name}: ${it.ex.id} ${it.rx.sets0} > ${main}`);
    }
  }
});

test('«yesterday trained — today rest»: also when yesterday was half a workout of the same legs (Artyom, old 11)', () => {
  reset({ level: 'beg', dur: 'mid' });
  const p = a.buildPlan();
  /* вчера — два упражнения из шести: жим ногами 3 подхода и румынская тяга 2 (как у Артёма) */
  const log = { legpress: [{ d: '2026-11-30', s: [[120, 10], [120, 10], [120, 10]] }], rdl: [{ d: '2026-11-30', s: [[40, 10], [40, 10]] }] };
  const info = plain(a.restTodayInfo(p, log, '2026-12-01'));
  assert(info.groups.length && info.partial, JSON.stringify(info) + ' — ' + ids(p));
  /* сегодня уже тренировался, позавчера, другие мышцы — без строки */
  assert.deepEqual(plain(a.restTodayGroups(p, log, '2026-12-02')), []);
  reset({ level: 'beg', groups: P('upper'), dur: 'mid' });
  assert.deepEqual(plain(a.restTodayGroups(a.buildPlan(), log, '2026-12-01')), []);
  /* жим / тяга / ноги: день тяги после дня жима — без строки */
  reset({ mode: 'program', days: 5, split: 'ppl' });
  const pr = a.buildProgram(), push = pr.days.find(d => d.tid === 'push').plan, pull = pr.days.find(d => d.tid === 'pull').plan;
  const pushLog = Object.fromEntries(push.items.map(it => [it.ex.id, [{ d: '2026-11-30', s: Array(it.rx.sets).fill([30, 10]) }]]));
  assert.deepEqual(plain(a.restTodayGroups(pull, pushLog, '2026-12-01')), []);
});

test('«Another version» → «Undo» goes back step by step to the original; a changed number of exercises is explained (Igor 24, Galina 16)', () => {
  reset();
  const p0 = ids(a.buildPlan()), s0 = a.S.seed;
  assert.equal(a.rerollPlan(), true); const p1 = ids(a.buildPlan()), s1 = a.S.seed;
  assert.equal(a.rerollPlan(), true); assert.notDeepEqual(ids(a.buildPlan()), p1);
  assert.equal(a.rerollBack(), true); assert.equal(a.S.seed, s1); assert.deepEqual(ids(a.buildPlan()), p1);
  assert.match(a.rerollText(), /^Вернули прежний вариант\. До него было ещё 1 вариант — снова «Вернуть»\./);
  assert.equal(a.rerollBack(), true); assert.equal(a.S.seed, s0); assert.deepEqual(ids(a.buildPlan()), p0);
  assert.equal(a.rerollBack(), false, 'nothing older');
  /* Галина: «Бережно», новичок, дом без снаряжения, 20–30 мин — упражнений стало меньше: строка говорит почему */
  let said = 0;
  for (let k = 0; k < 6; k++) {
    reset({ place: 'none', goal: 'gentle', level: 'beg', dur: 'short', protect: ['knees', 'lumbar'], seed: 7 + k });
    const n0 = a.buildPlan().items.length;
    if (!a.rerollPlan()) continue;
    const n1 = a.buildPlan().items.length;
    if (n1 !== n0) { said++; assert.match(a.rerollText(), /Упражнений теперь \d+, было \d+: под 20–30 мин подбирается столько упражнений, сколько укладывается по времени\./); }
    else assert.doesNotMatch(a.rerollText(), /Упражнений теперь/);
  }
});

test('copied plan text carries the load and the protected joints (Igor 25)', () => {
  reset({ mode: 'program', days: 3, split: 'full', protect: ['knees'], week: 1 });
  m.get('prog = buildProgram(); plan = prog.days[0].plan;');
  const text = a.planText();
  assert.match(text, /Место: Зал · бережём: колени/);
  /* 4.122 (Кира 2): нагрузка — одной строкой над списком, у упражнения — его процент в скобках (tools/clarity-4122.test.js) */
  assert.match(text, /\nНагрузка в подходе: оставляйте силы ещё на \d/);
  assert.match(text, /\n1\. .+ \(≈ \d+(–\d+)?%\)\n/);
});

test('«Strength» isolation is 8–10 without «heavy»; legs with dumbbells only are not a heavy max (Igor 12, 16)', () => {
  reset({ goal: 'strength', level: 'mid' });
  const E = a.effEquip(a.PLACE_DEFAULTS[0].equip);
  for (const id of ['cableadduct', 'standcalf']) { const r = a.prescribe(a.EXI[id], null, E); assert(r.reps === '8–10' && !/тяжело/.test(r.load), `${id}: ${r.reps} · ${r.load}`); }
  /* 4.128 (Игорь Н2): профилактика плеча и корпус в «Силе» — 12–15 лёгким весом (STRENGTH_LIGHT_REPS; tools/gen-4128a.test.js) */
  for (const id of ['facepull', 'cablecrunch']) { const r = a.prescribe(a.EXI[id], null, E); assert(r.reps === '12–15' && !/тяжело/.test(r.load), `${id}: ${r.reps} · ${r.load}`); }
  assert.equal(a.prescribe(a.EXI.squat, null, E).reps, '3–5');
  /* дома, после операции на колене, «Сила» — румынская тяга с гантелями не 3–5 при 81–88% */
  reset({ goal: 'strength', level: 'mid', place: 'home', dur: 'short', protect: ['kneeOp'] });
  for (const it of a.buildPlan().items) if (it.ex.id === 'rdl') assert(it.rx.reps === '6–8' && !/от максимума/.test(it.rx.load), `${it.rx.reps} · ${it.rx.load}`);
  const Eh = a.effEquip(a.PLACE_DEFAULTS[1].equip);
  assert.equal(a.prescribe(a.EXI.rdl, null, Eh).scheme, 'mod');
});

test('static-dynamic: under the bars — why the group can be above 11 (Igor 23)', () => {
  reset({ format: 'static', level: 'adv', groups: ['chest', 'triceps'] });
  m.get('plan = buildPlan()');
  assert.match(m.get('STATIC_BARS'), /ориентир здесь не 11 подходов на группу, а одно упражнение на группу/);
});
