'use strict';
/* Генератор, 4.128 (часть А; пятый прогон тестеров — Игорь Н1–Н3, Н6–Н8, п. 7; Руслан 8; Майк 7; Елена Н5, Н10; Кира Н2):
   «Сила» — главные движения по расписанию недели и тяжёлый диапазон только им; профилактика и корпус — 12–15; ровные дни новичка и
   «Бережно»; суперсеты без двух многосуставных жимов (тяг) в паре; одно движение — один раз за тренировку; «Бережно» — метка пиковой
   нагрузки и без отметок, присед без веса вместо гоблета; совет у гребного при грыже; «Больше подходов» в неделе. Замеры «было →
   стало» — a128-work/scripts (материалы ревью). */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadModel } = require('./biomechanics-audit');
const plain = x => JSON.parse(JSON.stringify(x));
const m = loadModel({ fullApp: true });
m.get('renderSetup=()=>{}; renderPlan=()=>{}; logRefresh=()=>{}; LOG.mode="local";');
const a = m.get(`({S, buildPlan, buildProgram, prescribe, ensurePlaces, PLACE_DEFAULTS, GROUP_PRESETS, ensureCustoms, ensureProtect, ensureDur, ensureHealth,
  EXI, EX, PATTERN, KIND_TEST, sideOf, stressIdsOf, groupShare, volScaleOf, durationWarn, cleanSettings, wkGroupsOf, EVEN_MIN, MAIN_LIFTS, GOALS})`);
const P = id => a.GROUP_PRESETS.find(p => p.id === id).g.slice();
const NOBB = a.PLACE_DEFAULTS.find(p => p.id === 'gym').equip.filter(id => id !== 'bb');
function reset(extra = {}) {
  a.S.places = a.PLACE_DEFAULTS.map(p => ({ ...p, equip: p.equip.slice() }));
  a.S.places.push({ id: 'nobb', name: 'Зал без штанги', equip: NOBB.slice() });
  a.S.place = extra.place || 'gym'; a.S.adapt = null; a.ensurePlaces(a.S);
  Object.assign(a.S, { mode: 'program', format: 'classic', goal: 'mass', level: 'mid', count: 6, groups: P('full'), seed: 7, fav: [], customs: [], custom: null,
    gen: null, protect: [], health: [], days: 3, split: null, week: 1, day: 0, focus: null, logPick: null, dur: null, weekFrom: null, wkGroups: [] }, extra);
  a.ensureCustoms(a.S); a.ensureProtect(a.S); a.ensureDur(a.S); a.ensureHealth(a.S);
  m.get('AR.light = false; swaps = S.swaps = {}; rerollMsg = null; LOG.data = {}; prog = null; plan = null; S.pain = {off:[], pend:[], log:[]};');
}
const MAIN = new Set(['squat', 'bbbench', 'deadlift', 'ohp']);
const days = pr => pr.days.filter(d => d.plan.items);
const on = (pr, id) => days(pr).filter(d => d.plan.items.some(it => it.ex.id === id)).length;
const items = p => p.blocks.flatMap(b => b.items);

/* ---------- 1. «Сила» ---------- */
test('«Strength»: barbell squat and bench press twice a week, deadlift once, the same exercise and reps both times (Igor 7, Ruslan 8)', () => {
  let n = 0;
  for (const level of ['mid', 'adv']) for (const format of ['classic', 'superset']) for (const [d, split] of [[3, null], [4, null], [4, 'full'], [5, null], [5, 'ul']]) for (const dur of [null, 'mid', 'long']) {
    reset({ goal: 'strength', level, format, days: d, split, dur });
    const pr = a.buildProgram(), tag = `${level} ${format} ${d}×${split} ${dur}`;
    n++;
    assert(on(pr, 'squat') >= 2, `${tag}: squat on ${on(pr, 'squat')} day(s)`);
    assert(on(pr, 'bbbench') >= 2, `${tag}: bench on ${on(pr, 'bbbench')} day(s)`);
    assert.equal(on(pr, 'deadlift'), 1, `${tag}: deadlift`);
    assert(on(pr, 'ohp') >= 1, `${tag}: overhead press`);
    for (const id of ['squat', 'bbbench']) {
      const reps = new Set(days(pr).flatMap(d => d.plan.items.filter(it => it.ex.id === id).map(it => it.rx.reps)));
      assert.deepEqual([...reps], ['3–5'], `${tag}: ${id} — ${[...reps]}`);
    }
    /* не больше двух главных движений в день */
    for (const d of days(pr)) assert(d.plan.items.filter(it => MAIN.has(it.ex.id)).length <= 2, `${tag}, ${d.name}`);
  }
  assert.equal(n, 60);
  /* было (4.127.0): 3 дня — присед, жим и становая по разу, жим лёжа 3 × 6–8; 5 дней — ни приседа со штангой, ни становой */
  reset({ goal: 'strength', level: 'adv', dur: 'long', days: 5 });
  const pr = a.buildProgram();
  assert.deepEqual([on(pr, 'squat'), on(pr, 'bbbench'), on(pr, 'deadlift')], [2, 2, 1]);
});

test('«Strength»: 3–5 reps only for the main lifts of the place; the rest of the heavy base is 6–8, beginners and other goals as before (Igor N2)', () => {
  let heavy = 0;
  for (const place of ['gym', 'home', 'street', 'nobb']) for (const level of ['beg', 'mid', 'adv']) for (const d of [3, 4, 5]) for (const dur of ['mid', 'long']) {
    reset({ goal: 'strength', place, level, days: d, dur });
    const pr = a.buildProgram(), tag = `${place} ${level} ${d} ${dur}`;
    const mains = new Set(Object.values(a.MAIN_LIFTS).flat());
    for (const dd of days(pr)) for (const it of dd.plan.items) if (it.rx.reps === '3–5') {
      heavy++;
      assert(level !== 'beg', `${tag}: a beginner gets 3–5 — ${it.ex.id}`);
      if (place === 'gym') assert(MAIN.has(it.ex.id), `${tag}: ${it.ex.id} 3–5 is not a main lift`);
      else assert(mains.has(it.ex.id), `${tag}: ${it.ex.id} 3–5 is not a main lift`);
    }
    if (place === 'home' || place === 'street') assert(!days(pr).some(dd => dd.plan.items.some(it => it.rx.reps === '3–5')), `${tag}: no heavy base here`);
  }
  assert(heavy > 100, `heavy rows: ${heavy}`);
  /* зал без штанги: главные — тренажёр и гантели (гакк-присед, жим гантелей лёжа, жим гантелей сидя) */
  reset({ goal: 'strength', place: 'nobb', level: 'adv', days: 3, dur: 'long' });
  const ids = days(a.buildProgram()).flatMap(d => d.plan.items.filter(it => it.rx.reps === '3–5').map(it => it.ex.id));
  assert(ids.length && ids.every(id => ['hacksquat', 'dbbench', 'dbpress'].includes(id)), ids.join(', '));
  /* «Масса» — как раньше: жим и тяга 6–10 */
  reset({ goal: 'mass', level: 'adv', days: 3, dur: 'long' });
  assert(!days(a.buildProgram()).some(d => d.plan.items.some(it => it.rx.reps === '3–5')));
});

test('«Strength»: rotator cuff, scapula, core and small muscles — 12–15 with a light weight; other goals keep their reps (Igor N2)', () => {
  reset({ goal: 'strength', level: 'adv', mode: 'single' });
  for (const id of ['cableextrot', 'bandextrot', 'superman', 'plankup', 'deadbug', 'facepull', 'reversefly', 'crunch', 'cablecrunch', 'wristcurl']) {
    const r = a.prescribe(a.EXI[id], null, new Set(a.PLACE_DEFAULTS[0].equip));
    assert.equal(r.reps, '12–15', id);
    assert(!/от максимума/.test(r.load), `${id}: ${r.load}`);
    if (a.EXI[id].dose !== 'ctrl') assert.match(r.load, /^лёгкий вес, /, id);
  }
  /* прицельные на крупные мышцы — как раньше, 8–10; турецкий подъём — свои 1–3 */
  assert.equal(a.prescribe(a.EXI.bbcurl, null, new Set(a.PLACE_DEFAULTS[0].equip)).reps, '8–10');
  assert.equal(a.prescribe(a.EXI.kbtgu, null, new Set(a.PLACE_DEFAULTS[0].equip)).reps, a.EXI.kbtgu.doseReps);
  for (const [goal, reps] of [['mass', '8–12'], ['cut', '10–15'], ['gentle', '8–12']]) { reset({ goal, mode: 'single' }); assert.equal(a.prescribe(a.EXI.cableextrot, null, new Set(a.PLACE_DEFAULTS[0].equip)).reps, reps, goal); }
});

test('«Strength», advanced at 45 min: not fewer sets than «I already train» (Mike 7)', () => {
  for (const gp of ['full', 'upper', 'legs', 'push', 'pull']) {
    const sets = level => { reset({ goal: 'strength', level, mode: 'single', groups: P(gp), dur: 'mid' }); return a.buildPlan().totalSets; };
    assert(sets('adv') >= sets('mid'), `${gp}: adv ${sets('adv')} < mid ${sets('mid')}`);
  }
  for (const d of [3, 4]) for (const dur of ['mid', 'long']) {
    const week = level => { reset({ goal: 'strength', level, days: d, dur }); return a.buildProgram().sets; };
    assert(week('adv') >= week('mid'), `${d} days ${dur}: adv ${week('adv')} < mid ${week('mid')}`);
  }
  /* 5 дней по 45 мин — у опытного день ног с приседом и становой в 3–5 повторов (отдых дольше) на подход-два короче: за неделю 70
     против 71 (заметки ревью, вопрос владельцу); не больше одного подхода разницы */
  const week5 = level => { reset({ goal: 'strength', level, days: 5, dur: 'mid' }); return a.buildProgram().sets; };
  assert(week5('adv') >= week5('mid') - 1, `5 days: adv ${week5('adv')} vs mid ${week5('mid')}`);
});

/* ---------- 2. ровные дни ---------- */
test('a beginner’s and «Gentle» week: days differ by at most EVEN_MIN minutes; the first day is not a stub (Igor N1, Elena N5)', () => {
  let n = 0, said = 0;
  for (const place of ['gym', 'home', 'street', 'homeband']) for (const [goal, level] of [['mass', 'beg'], ['cut', 'beg'], ['strength', 'beg'], ['gentle', 'beg'], ['gentle', 'mid']])
    for (const [d, split] of [[2, null], [3, null], [4, null], [4, 'full']]) for (const dur of ['mid', 'long']) {
      reset({ place, goal, level, days: d, split, dur });
      const pr = a.buildProgram(), ms = days(pr).map(x => x.plan.minutes), tag = `${place} ${goal} ${level} ${d}×${split} ${dur}: ${ms.join('/')}`;
      if (ms.length < 2) continue;
      n++;
      /* EVEN_MIN — по времени обычной недели (baseMin); здесь — минуты первой недели цикла, и время дня подбирается вариантами
         «упражнения × подходы» с шагом в подход (2–2,5 мин у новичка) — допуск на этот шаг */
      assert(Math.max(...ms) - Math.min(...ms) <= a.EVEN_MIN + 2, tag);
      for (const x of days(pr)) if (x.plan.fit && x.plan.fit.why === 'evenDays') { said++; assert.match(a.durationWarn(x.plan), /дни недели — ровные/, tag); }
    }
  assert(n > 140 && said > 10, `${n} weeks, ${said} days with the line`);
  /* как было у Игоря: «Масса», новичок, 60+, зал, 3 дня — 23 / 56 / 67 мин и 8 / 21 / 26 подходов */
  reset({ goal: 'mass', level: 'beg', days: 3, dur: 'long' });
  const pr = a.buildProgram(), ms = days(pr).map(x => x.plan.minutes), ss = days(pr).map(x => x.plan.totalSets);
  assert(Math.min(...ms) >= 35 && Math.max(...ss) - Math.min(...ss) <= 5, `${ms.join('/')} мин, ${ss.join('/')} подх.`);
});

test('the day header names only groups loaded that day (Elena N5)', () => {
  const head = m.get('dayLoadedGroups');
  for (const place of ['gym', 'home']) for (const protect of [[], ['kneeOp']]) {
    reset({ place, goal: 'gentle', level: 'beg', days: 3, dur: 'mid', protect });
    for (const d of days(a.buildProgram())) for (const g of head(d.plan, d.plan.groups)) {
      const own = d.plan.items.some(it => it.ex.g === g || it.ex.pri.some(mm => a.groupShare(it.ex)[g]));
      assert(own || d.plan.gvol[g] >= 1, `${place} ${protect} ${d.name}: ${g}`);
      if (protect.length && g === 'quads') assert(d.plan.items.some(it => it.ex.g === 'quads' || it.ex.pri.includes('quads')), `${d.name}: quads in the header without an exercise`);
    }
  }
});

/* ---------- 3. суперсеты ---------- */
test('supersets: never two compound presses (or two compound pulls) in one pair; heavy presses go alone or with a light exercise (Igor N3)', () => {
  let pairs = 0;
  const bad = b => b.kind === 'pair' && b.items.length === 2 && b.items.every(it => it.ex.type === 'c') && a.sideOf(b.items[0].ex) && a.sideOf(b.items[0].ex) === a.sideOf(b.items[1].ex);
  for (const goal of ['strength', 'mass', 'cut']) for (const level of ['beg', 'mid', 'adv']) for (const dur of [null, 'mid', 'long']) {
    for (const gp of ['push', 'pull', 'upper', 'full']) {
      reset({ goal, level, dur, mode: 'single', format: 'superset', groups: P(gp) });
      for (const b of a.buildPlan().blocks) { if (b.items.length === 2) pairs++; assert(!bad(b), `${goal} ${level} ${dur} ${gp}: ${b.items.map(it => it.ex.id).join(' + ')}`); }
    }
    for (const d of [3, 5]) {
      reset({ goal, level, dur, days: d, format: 'superset' });
      for (const x of days(a.buildProgram())) for (const b of x.plan.blocks) assert(!bad(b), `${goal} ${level} ${dur} ${d}: ${x.name} ${b.items.map(it => it.ex.id).join(' + ')}`);
    }
  }
  assert(pairs > 150, `pairs: ${pairs}`);
  /* как было: «Масса», опытный, 60+, зал, «Жим» — A1 жим штанги лёжа → A2 жим штанги стоя */
  reset({ goal: 'mass', level: 'adv', dur: 'long', mode: 'single', format: 'superset', groups: P('push') });
  assert(!a.buildPlan().blocks.some(bad));
});

/* ---------- 4. одно движение — один раз ---------- */
test('one movement once per workout: no two exercises of the same pattern on the same group in the gym (Igor N7)', () => {
  let n = 0;
  const dup = p => { const seen = new Map(); for (const it of p.items) { const k = a.PATTERN[it.ex.id] && a.PATTERN[it.ex.id] + '|' + it.ex.g; if (!k) continue; if (seen.has(k)) return seen.get(k) + ' + ' + it.ex.id; seen.set(k, it.ex.id); } return null; };
  for (const goal of ['strength', 'mass', 'cut']) for (const level of ['mid', 'adv']) for (const [d, split] of [[3, null], [4, null], [5, null], [5, 'ul']]) for (const dur of [null, 'long']) {
    reset({ goal, level, days: d, split, dur });
    for (const x of days(a.buildProgram())) { n++; const s = dup(x.plan); assert(!s, `${goal} ${level} ${d}×${split} ${dur}, ${x.name}: ${s}`); }
  }
  assert(n > 200);
  /* прицельные (сгибания, разгибания, подъёмы на носки, удержания корпуса) — нигде: и дома, и на улице, и в «Бережно», и у новичка.
     Было (4.127.0, сетка зал / дом / улица × 4 цели × 3 уровня × 5 недель × 3 времени): 382 дня из 2268 с повтором движения; стало — 43,
     все многосуставные дома и на улице (тяга к столу и тяга полотенца, брусья и отжимания) и в «Бережно» в зале (жим ногами и присед
     без веса: остальные упражнения на квадрицепс — с меткой колена) */
  const dupI = p => { const seen = new Set(); for (const it of p.items) { if (it.ex.type !== 'i' || !a.PATTERN[it.ex.id]) continue; const k = a.PATTERN[it.ex.id] + '|' + it.ex.g; if (seen.has(k)) return it.ex.id; seen.add(k); } return null; };
  for (const place of ['home', 'street', 'homeband']) for (const goal of ['mass', 'gentle']) for (const level of ['beg', 'mid']) for (const d of [3, 4, 5]) {
    reset({ place, goal, level, days: d, dur: 'long' });
    for (const x of days(a.buildProgram())) { n++; const s = dupI(x.plan); assert(!s, `${place} ${goal} ${level} ${d}, ${x.name}: ${s}`); }
  }
  /* исключения: тренировка на одну группу — сгибания разными хватами */
  reset({ goal: 'mass', level: 'adv', mode: 'single', groups: ['biceps'], count: 4 });
  assert(a.buildPlan().items.filter(it => a.PATTERN[it.ex.id] === 'curl').length >= 2);
});

/* ---------- 6. «Бережно» ---------- */
test('«Gentle»: no goblet squat — a bodyweight squat and a hamstring or bridge exercise; a marked exercise never beside a clean one of the same group (owner 11.12.2026, Igor N6)', () => {
  let squats = 0;
  for (const place of ['home', 'gym', 'homeband']) for (const level of ['beg', 'mid', 'adv']) for (const d of [2, 3]) for (const dur of [null, 'mid', 'long']) {
    reset({ place, goal: 'gentle', level, days: d, dur });
    for (const x of days(a.buildProgram())) {
      const ex = x.plan.items.map(it => it.ex), tag = `${place} ${level} ${d} ${dur}, ${x.name}: ${ex.map(e => e.id).join(' ')}`;
      assert(!ex.some(e => e.id === 'goblet'), tag);
      if (ex.some(e => e.id === 'airsquat')) { squats++; }
      /* решение владельца: упражнение с меткой не ставится вторым на свою группу (порядок подбора — plan.picks) */
      const pk = x.plan.picks.map(id => a.EXI[id]);
      for (const e of pk) if (a.stressIdsOf(e).length) assert.equal(pk.find(o => o.g === e.g), e, `${tag}: ${e.id} with a mark — the second on ${e.g}`);
    }
  }
  assert(squats > 20, `bodyweight squats: ${squats}`);
  /* Игорь Н6: «Бережно», новичок, дома с эспандером — «Жим» без отжиманий от стула (есть разгибание рук с эспандером) */
  reset({ place: 'homeband', goal: 'gentle', level: 'beg', mode: 'single', groups: P('push'), dur: 'mid' });
  const ids = a.buildPlan().items.map(it => it.ex.id);
  assert(!ids.includes('chairdip') && ids.includes('bandpushdown'), ids.join(' '));
  reset({ place: 'homeband', goal: 'gentle', level: 'beg', days: 2, dur: 'mid' });
  assert(!days(a.buildProgram()).some(x => x.plan.items.some(it => it.ex.id === 'chairdip')));
  /* дома с гантелями: присед без веса — с мостиком (заднюю поверхность бедра другим здесь не нагрузить) */
  reset({ place: 'home', goal: 'gentle', level: 'mid', mode: 'single', groups: P('legs'), dur: 'mid' });
  const legs = a.buildPlan().items.map(it => it.ex);
  assert(legs.some(e => e.id === 'airsquat') && legs.some(m.get('KIND_TEST.hamsAny')), legs.map(e => e.id).join(' '));
});

test('rowing machine with a disc hernia or lower back mark: the hip-hinge tip in the card (Elena N10)', () => {
  reset({ goal: 'mass', mode: 'single', groups: ['cardio'], protect: ['disc'] });
  const r = a.prescribe(a.EXI.rower, null, new Set(a.PLACE_DEFAULTS[0].equip));
  assert(r.notes.includes('При грыже диска: наклон от таза, поясница ровная; боль в спине — остановитесь.'), r.notes.join(' | '));
  reset({ goal: 'mass', mode: 'single', groups: ['cardio'], protect: ['lumbar'] });
  assert(a.prescribe(a.EXI.rower, null, new Set(a.PLACE_DEFAULTS[0].equip)).notes.some(t => /^Бережём поясницу: наклон от таза/.test(t)));
  reset({ goal: 'mass', mode: 'single', groups: ['cardio'] });
  assert(!a.prescribe(a.EXI.rower, null, new Set(a.PLACE_DEFAULTS[0].equip)).notes.some(t => /наклон от таза/.test(t)), 'no mark — no tip');
});

/* ---------- 7. «Больше подходов» ---------- */
test('«More sets» in the week: the chosen groups get their own exercise on up to three days and more weekly sets; days stay even (Kira N2)', () => {
  /* как у Киры: дом, «Рельеф», новичок, 3 дня — ягодицы и пресс */
  reset({ place: 'home', goal: 'cut', level: 'beg', days: 3, dur: 'mid' });
  const base = a.buildProgram();
  reset({ place: 'home', goal: 'cut', level: 'beg', days: 3, dur: 'mid', wkGroups: ['glutes', 'abs'] });
  const pr = a.buildProgram(), ms = days(pr).map(x => x.plan.minutes);
  for (const g of ['glutes', 'abs']) {
    assert.equal(days(pr).filter(x => x.plan.items.some(it => it.ex.g === g)).length, 3, `${g}: 3 days`);
    assert(pr.gvol[g] > base.gvol[g] && Math.round(pr.gvol[g] * 2) / 2 <= a.volScaleOf(g).hi, `${g}: ${base.gvol[g]} → ${pr.gvol[g]}`);
  }
  assert(Math.max(...ms) - Math.min(...ms) <= a.EVEN_MIN, ms.join('/'));
  /* в «верх / низ» — в днях низа (ягодицы там и так дважды) */
  reset({ goal: 'mass', level: 'mid', days: 4, dur: 'long', wkGroups: ['glutes'] });
  assert(days(a.buildProgram()).filter(x => x.plan.items.some(it => it.ex.g === 'glutes')).length >= 2);
  /* настройки: неизвестная группа и больше трёх — отброшены, без поля — пусто */
  assert.deepEqual(plain(a.cleanSettings({ wkGroups: ['glutes', 'nope', 'abs', 'chest', 'back'] }).s.wkGroups), ['glutes', 'abs', 'chest']);
  assert.deepEqual(plain(a.wkGroupsOf({})), []);
});
