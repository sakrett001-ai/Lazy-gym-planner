'use strict';
/* Генератор, состав тренировки (4.121, часть А; замечания тренера-методиста Игоря из четвёртого прогона — план 4.118, раздел
   «4.121»): ноги новичку — базовые движения, а не одни тренажёры; дни «Жим» и «Тяга» — вспомогательные группы дня не вытесняет
   потолок подходов; «Заменить» — сначала то же движение; круговая тренированного в зале — гантели, блок и тренажёр раньше гири;
   сисси-присед и наклон на одной ноге с весом — не новичку. Замер «было → стало» — a121-work/scripts (материалы ревью). */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadModel } = require('./biomechanics-audit');
const plain = x => JSON.parse(JSON.stringify(x));
const m = loadModel({ fullApp: true });
m.get('renderSetup=()=>{}; renderPlan=()=>{}; logRefresh=()=>{}; LOG.mode="local";');
const a = m.get(`({S, buildPlan, buildProgram, ensurePlaces, PLACE_DEFAULTS, GROUP_PRESETS, ensureCustoms, ensureProtect, ensureDur, ensureHealth, EXI, EX, PATTERN,
  KIND_TEST, fitsBody, protectHits, stressIdsOf, stressBalanceLoaded, swapOptions, swapCandidates, effEquip, dayExtra, begOff, available})`);
const P = id => a.GROUP_PRESETS.find(p => p.id === id).g.slice();
const HOMEGYM = ['db', 'bb', 'kb', 'band', 'abwheel', 'incline', 'pullup', 'dipbars'];
function reset(extra = {}) {
  a.S.places = a.PLACE_DEFAULTS.map(p => ({ ...p, equip: p.equip.slice() }));
  a.S.places.push({ id: 'none', name: 'Пусто', equip: [] }, { id: 'homegym', name: 'Домашний зал', equip: HOMEGYM.slice() });
  a.S.place = extra.place || 'gym'; a.S.adapt = null; a.ensurePlaces(a.S);
  Object.assign(a.S, { mode: 'single', format: 'classic', goal: 'mass', level: 'mid', count: 6, groups: P('full'), seed: 7, fav: [], customs: [], custom: null,
    gen: null, protect: [], health: [], days: 3, split: null, week: 1, day: 0, focus: null, logPick: null, dur: null, weekFrom: null }, extra);
  a.ensureCustoms(a.S); a.ensureProtect(a.S); a.ensureDur(a.S); a.ensureHealth(a.S);
  m.get('AR.light = false; swaps = S.swaps = {}; rerollMsg = null; LOG.data = {}; prog = null; plan = null; S.pain = {off:[], pend:[], log:[]};');
}
const ids = p => plain((p.items || []).map(it => it.ex.id));
const LEG_G = new Set(['quads', 'glutes', 'hams', 'adductors', 'calves']);
const legBase = ex => ex.type === 'c' && (LEG_G.has(ex.g) || ['squat', 'hinge', 'lunge', 'bridge'].includes(a.PATTERN[ex.id]));
const machineLike = ex => ex.eq.length > 0 && ex.eq.every(g => g.every(id => ['cable', 'smith', 'legpress', 'legext', 'legcurl', 'pecdeck', 'hyper', 'abductor', 'calfseat', 'calfstand', 'hack'].includes(id)));
const kbOrBand = ex => /^kb/.test(ex.id) || (ex.eq.length > 0 && ex.eq.every(g => g.every(id => id === 'kb' || id === 'band')));

test('legs for a beginner in the gym: squat or leg press, a hinge and (from 5 exercises) a lunge or step-up; the rest — machines (Igor 2)', () => {
  let n = 0;
  for (const goal of ['strength', 'mass', 'cut', 'gentle']) for (const format of ['classic', 'superset']) for (const dur of [null, 'short', 'mid', 'long']) for (const seed of [7, 11]) {
    reset({ level: 'beg', goal, format, dur, seed, groups: P('legs') });
    const p = a.buildPlan(), ex = p.items.map(it => it.ex), tag = `${goal} ${format} ${dur} ${seed}: ${ids(p).join(' ')}`;
    n++;
    assert(ex.some(a.KIND_TEST.squat), 'squat or leg press — ' + tag);
    assert(ex.some(a.KIND_TEST.hingeB), 'a two-leg hinge — ' + tag);
    /* 4.128, решение владельца 11.12.2026: в «Бережно» упражнение с меткой пиковой нагрузки не ставится вторым на свою группу, а у
       выпадов и зашагиваний метка колена — после приседа или жима ногами их нет (было: выпад от пяти упражнений во всех целях) */
    if (ex.length >= 5 && goal !== 'gentle') assert(ex.some(a.KIND_TEST.lunge), 'a lunge or step-up — ' + tag);
    if (goal === 'gentle') { const pk = p.picks.map(id => a.EXI[id]); for (const x of pk) if (a.stressIdsOf(x).length) assert.equal(pk.find(o => o.g === x.g), x, `${x.id} with a mark — the second on ${x.g}: ${tag}`); }
    assert(ex.filter(legBase).length >= 2 && ex.filter(legBase).length <= 3, 'two or three basic lifts — ' + tag);
    /* остальное — тренажёры и блок (а не гиря, лента или штанга второго уровня) */
    /* 4.128, решение владельца 11.12.2026: в «Бережно» второе на группу — без метки пиковой нагрузки; на квадрицепс в зале без метки —
       жим ногами с высокой постановкой стоп, стульчик у стены и присед без веса (у разгибания ног в тренажёре, гакк-приседа, жима ногами
       и выпадов — метки колена) */
    for (const x of ex) if (!legBase(x)) assert(machineLike(x) || (goal === 'gentle' && !x.eq.length && !a.stressIdsOf(x).length), `${x.id} is a machine — ${tag}`);
  }
  assert(n === 64);
  /* было в 4.120: «Рельеф» — жим ногами и пять тренажёров */
  reset({ level: 'beg', goal: 'cut', groups: P('legs') });
  assert(a.buildPlan().items.filter(it => legBase(it.ex)).length >= 3, ids(a.buildPlan()).join(' '));
});

test('a joint mark, «Health», «it hurts», «Gentle» and pregnancy still filter the new base lifts: with «Knees» no lunges and no squats that load the knee (owner: «insure the knees»)', () => {
  const knee = ex => a.stressIdsOf(ex).some(id => /^knee/.test(id));
  let n = 0, lunges = 0;
  for (const place of ['gym', 'home', 'homegym', 'street']) for (const goal of ['mass', 'cut', 'gentle', 'strength']) for (const dur of [null, 'long']) for (const flags of [{ protect: ['knees'] }, { protect: ['kneeOp'] }, { health: ['pregnant'] }, { health: ['dizzy'] }, {}]) {
    reset({ place, level: 'beg', goal, dur, groups: P('legs'), ...flags });
    if (place === 'gym' && !flags.protect && !flags.health) m.get(`S.pain = {off:['legpresshigh'], pend:[], log:[]}`);
    const p = a.buildPlan(), tag = `${place} ${goal} ${dur} ${JSON.stringify(flags)}: ${ids(p).join(' ')}`;
    for (const it of p.items || []) {
      n++;
      assert(a.fitsBody(it.ex), `${it.ex.id} does not fit — ${tag}`);
      if (flags.protect) { assert(!knee(it.ex), `${it.ex.id} loads the knee — ${tag}`); assert(!a.KIND_TEST.lunge(it.ex), `${it.ex.id}: a lunge with «Knees» — ${tag}`); }
      if (!flags.protect && a.KIND_TEST.lunge(it.ex)) lunges++;
    }
    if (place === 'gym' && !flags.protect && !flags.health) assert(!ids(p).includes('legpresshigh'), '«it hurts» keeps it out — ' + tag);
  }
  assert(n > 500 && lunges > 20, `${n} exercises checked, ${lunges} lunges without the knee mark (the check is not empty)`);
});

test('the rule stays where it belongs: upper days get no squat or hinge; an intermediate legs day keeps its hip thrust', () => {
  for (const level of ['beg', 'mid', 'adv']) for (const gn of ['upper', 'push', 'pull']) {
    reset({ level, groups: P(gn) });
    assert(!a.buildPlan().items.some(it => a.KIND_TEST.squat(it.ex) || a.KIND_TEST.hingeB(it.ex)), `${level} ${gn}: ${ids(a.buildPlan()).join(' ')}`);
  }
  /* опытному выпад не обязателен: третьим многосуставным остаётся ягодичный мост со штангой */
  reset({ level: 'adv', groups: P('legs') });
  assert.deepEqual(ids(a.buildPlan()).slice(0, 3), ['squat', 'rdl', 'hipthrust']);
});

test('«Push» and «Pull» days: the cap does not squeeze out the groups the day is named for — lateral raise and elbow extension, rear delt and curl (Igor 3)', () => {
  const side = a.KIND_TEST.side, tri = a.KIND_TEST.triIso, rear = a.KIND_TEST.rear, bi = a.KIND_TEST.biIso;
  const vpush = ex => a.PATTERN[ex.id] === 'vpush', vpull = ex => a.PATTERN[ex.id] === 'vpull';
  let n = 0;
  /* at — в неделе «Силы» опытного, где основные движения дважды (часть Б), вспомогательные группы на упражнение позже: второй раз
     основного движения важнее (dayExtra) */
  const check = (p, gn, tag, at = 0) => {
    const ex = p.items.map(it => it.ex), k = ex.length, t = `${tag}: ${p.items.map(it => it.ex.id + ' ' + it.rx.sets).join(' | ')}`;
    if (k < 4 + at) return; n++;
    if (gn === 'push') {
      assert(ex.some(side), 'a lateral raise — ' + t); assert(ex.some(vpush) && ex.some(a.KIND_TEST.bench), 'a bench press and an overhead press — ' + t);
      if (k >= 5 + at) assert(ex.some(tri), 'an elbow extension — ' + t);
    } else {
      assert(ex.some(rear), 'rear delt — ' + t); assert(ex.some(vpull) && ex.some(a.KIND_TEST.hrow), 'a row and a vertical pull — ' + t);
      if (k >= 5 + at) assert(ex.some(bi), 'a curl — ' + t);
    }
    /* махи и задняя дельта — рабочими подходами, не «для галочки»: в отдельной тренировке классикой и в круговой не меньше трёх
       (потолок срезает другие); в суперсетах и в неделе — не меньше двух: подходы пары общие, и потолок срезает пару целиком
       (общая сборка 4.121: пара «махи + разгибание рук» с полом в три подхода не срезалась — трицепс 11,5 при потолке 11);
       в неделе шкала недели срезает подход у прицельных (weekTrim) */
    for (const it of p.items) if (side(it.ex) || rear(it.ex)) assert(it.rx.sets >= (tag.includes('×ppl') || tag.includes('superset') ? 2 : 3), `${it.ex.id} ${it.rx.sets} sets — ${t}`);
  };
  for (const level of ['mid', 'adv']) for (const goal of ['strength', 'mass', 'cut']) for (const format of ['classic', 'superset', 'circuit']) for (const dur of [null, 'mid', 'long']) for (const gn of ['push', 'pull']) {
    reset({ level, goal, format, dur, groups: P(gn) });
    check(a.buildPlan(), gn, `${level} ${goal} ${format} ${dur} ${gn}`);
  }
  for (const level of ['mid', 'adv']) for (const goal of ['strength', 'mass', 'cut']) for (const days of [3, 5]) for (const dur of [null, 'mid', 'long']) {
    reset({ level, goal, mode: 'program', days, split: 'ppl', dur });
    for (const d of a.buildProgram().days) if (d.tid === 'push' || d.tid === 'pull') check(d.plan, d.tid, `${level} ${goal} ${days}×ppl ${dur} ${d.name}`, goal === 'strength' && level === 'adv' && dur !== 'short' ? 1 : 0);
  }
  assert(n > 150, 'days checked: ' + n);
  /* было: «Жим» опытного, «Масса», 60+ — жим лёжа, жим стоя и узким хватом по 5 подходов, и всё */
  reset({ level: 'adv', groups: P('push'), dur: 'long' });
  assert(a.buildPlan().items.some(it => side(it.ex)) && a.buildPlan().items.some(it => tri(it.ex)), ids(a.buildPlan()).join(' '));
});

test('accessory groups are not forced where the rule does not apply: three exercises, legs in the day, full body, static-dynamic', () => {
  reset();
  const G = gs => new Set(gs);
  assert.deepEqual(plain(a.dayExtra(G(P('push')), 3)), []);
  assert.deepEqual(plain(a.dayExtra(G(P('push')), 5)), ['side', 'triIso']);
  assert.deepEqual(plain(a.dayExtra(G(P('pull')), 4)), ['rear']);
  assert.deepEqual(plain(a.dayExtra(G(P('upper')), 6)), [], 'upper — back and chest together');
  assert.deepEqual(plain(a.dayExtra(G(P('full')), 6)), []);
  assert.deepEqual(plain(a.dayExtra(G(['chest', 'shoulders', 'triceps', 'quads']), 6)), [], 'legs in the day');
  reset({ format: 'static', groups: P('push') });
  assert.deepEqual(plain(a.dayExtra(G(P('push')), 6)), [], 'static-dynamic: one exercise per group');
  /* в коротком «Жиме» (3 упражнения) — три жима, как раньше */
  reset({ level: 'adv', groups: P('push'), dur: 'short' });
  assert.deepEqual(plain(ids(a.buildPlan()).map(id => a.PATTERN[id])), ['hpush', 'vpush', 'hpush']);
});

test('«Swap» keeps the kind of movement: the same movement first, the rest lower (Igor 5)', () => {
  reset({ groups: P('full') });
  const p = { items: [], E: a.effEquip(a.S.equip) };
  const list = id => { const o = a.swapOptions(a.EXI[id], p); return plain(o.close.map(r => r.ex.id)); };
  /* мост: сначала другие мосты и тяга бедром, затем разгибание бедра наклоном на ягодицы; отведение ноги назад — ниже или нет */
  const ht = list('hipthrust');
  assert.deepEqual(ht.slice(0, 3).sort(), ['bandbridge', 'bridge', 'glutebridge1'], ht.join(' '));
  assert(!ht.slice(0, 3).some(id => /kickback|glutekick/.test(id)), ht.join(' '));
  const kick = ht.findIndex(id => /kickback|glutekick/.test(id)), pt = ht.indexOf('pullthrough');
  assert(pt > 0 && (kick < 0 || kick > pt), ht.join(' '));
  assert.deepEqual(list('bridge').slice(0, 3).sort(), ['bandbridge', 'glutebridge1', 'hipthrust']);
  /* наклон — без махов гири; махи в стороны — сначала махи; жим лёжа — сначала жимы, брусья ниже */
  assert(!list('deadlift').some(id => /kbswing|kbclean|kbsnatch/.test(id)), list('deadlift').join(' '));
  assert(!list('rdl').some(id => /kbswing|kbclean|kbsnatch/.test(id)), list('rdl').join(' '));
  assert.deepEqual(list('latraise').slice(0, 2).sort(), ['bandlatraise', 'cablelat']);
  const bench = list('bbbench'); if (bench.includes('dip')) assert(bench.indexOf('dip') > bench.indexOf('kbfloorpress'), bench.join(' '));
  for (const id of ['squat', 'legpress', 'goblet', 'bbrow', 'cablerow', 'latpull', 'ohp']) assert(list(id).every(x => a.PATTERN[x] === a.PATTERN[id]), `${id}: ${list(id).join(' ')}`);
  /* дома: мостик — мостик с мини-петлёй и на одной ноге */
  reset({ place: 'home' });
  assert.deepEqual(plain(a.swapOptions(a.EXI.bridge, { items: [], E: a.effEquip(a.S.equip) }).close.map(r => r.ex.id)), ['bandbridge', 'glutebridge1']);
});

test('circuit for the trained in a gym: dumbbells, cable and machines before a kettlebell and a band; where there are no machines the kettlebell stays (Igor 6)', () => {
  let n = 0, soft = 0;
  for (const level of ['mid', 'adv']) for (const goal of ['strength', 'mass', 'cut']) for (const gn of ['full', 'upper', 'legs', 'push', 'pull']) for (const dur of [null, 'short', 'long']) {
    reset({ level, goal, groups: P(gn), dur, format: 'circuit' });
    for (const it of a.buildPlan().items) { n++; if (kbOrBand(it.ex)) soft++; }
  }
  for (const level of ['mid', 'adv']) for (const [days, split] of [[3, 'full'], [3, 'ppl'], [4, 'ul']]) {
    reset({ level, format: 'circuit', mode: 'program', days, split });
    for (const d of a.buildProgram().days) for (const it of d.plan.items || []) { n++; if (kbOrBand(it.ex)) soft++; }
  }
  assert(n > 400 && soft === 0, `${soft} of ${n} kettlebell or band stations`);
  /* в «Домашнем зале» (без тренажёров) гиря в круговой остаётся; новичку в зале — как раньше (свои правила, begGym) */
  let kb = 0;
  for (const goal of ['strength', 'mass', 'cut']) for (const gn of ['full', 'legs', 'push']) { reset({ place: 'homegym', goal, groups: P(gn), format: 'circuit' }); kb += a.buildPlan().items.filter(it => /^kb/.test(it.ex.id)).length; }
  assert(kb > 0, 'home gym circuits still use the kettlebell');
});

test('the sissy squat is not for a beginner and not in «Gentle»: not picked, not offered as a swap, not a substitute; intermediates keep it (Igor 11, owner)', () => {
  let seenMid = 0, n = 0;
  for (const place of ['street', 'homeband', 'none', 'home', 'gym']) for (const goal of ['strength', 'mass', 'cut', 'gentle']) for (const format of ['classic', 'superset', 'circuit']) {
    reset({ place, level: 'beg', goal, format, groups: P('legs'), dur: 'long' });
    n++; assert(!ids(a.buildPlan()).includes('sissysquat'), `${place} ${goal} ${format}: ${ids(a.buildPlan()).join(' ')}`);
    reset({ place, level: 'mid', goal, format, groups: P('legs'), dur: 'long' });
    if (ids(a.buildPlan()).includes('sissysquat')) seenMid++;
  }
  for (const place of ['street', 'homeband']) for (const [days, split] of [[3, 'ppl'], [4, 'ul'], [5, 'ppl']]) for (const goal of ['strength', 'cut']) {
    reset({ place, level: 'beg', goal, mode: 'program', days, split, dur: 'long' });
    for (const d of a.buildProgram().days) assert(!ids(d.plan).includes('sissysquat'), `${place} ${days}×${split} ${d.name}: ${ids(d.plan).join(' ')}`);
  }
  assert(seenMid > 0, 'intermediates still get it somewhere: ' + seenMid);
  /* замена разгибания ног */
  reset({ level: 'beg', place: 'gym' });
  assert(!a.swapCandidates(a.EXI.legext, { items: [], E: a.effEquip(a.S.equip) }).some(ex => ex.id === 'sissysquat'));
  /* и в «Бережно» — с отметками и без, у любого уровня (решение владельца по вопросу 2 ревью 4.121 А: «по коленям надо
     максимально застраховаться»); было на 4.120.0 — 38 из 240 тренировок «Бережно», больше всего на улице */
  let gentle = 0;
  for (const place of ['street', 'none', 'homeband', 'home']) for (const level of ['mid', 'adv']) for (const format of ['classic', 'superset', 'circuit']) for (const dur of [null, 'long']) for (const protect of [[], ['lumbar'], ['knees']]) {
    reset({ place, level, goal: 'gentle', format, dur, groups: P('legs'), protect }); gentle++;
    assert(!ids(a.buildPlan()).includes('sissysquat'), `«Бережно» ${place} ${level} ${format} ${dur} ${protect}: ${ids(a.buildPlan()).join(' ')}`);
  }
  for (const place of ['street', 'none']) for (const [days, split] of [[3, 'ppl'], [4, 'ul']]) {
    reset({ place, level: 'mid', goal: 'gentle', mode: 'program', days, split, dur: 'long' });
    for (const d of a.buildProgram().days) assert(!ids(d.plan).includes('sissysquat'), `«Бережно» ${place} ${days}×${split} ${d.name}: ${ids(d.plan).join(' ')}`);
  }
  for (const place of ['street', 'homeband', 'gym']) {
    reset({ place, level: 'mid', goal: 'gentle' });
    assert(!a.swapCandidates(a.EXI.legext, { items: [], E: a.effEquip(a.S.equip) }).some(ex => ex.id === 'sissysquat'), `«Бережно» ${place}: not a swap for the leg extension`);
    assert(!a.swapCandidates(a.EXI.wallsit, { items: [], E: a.effEquip(a.S.equip) }).some(ex => ex.id === 'sissysquat'), `«Бережно» ${place}: not a swap for the wall sit`);
  }
  assert(gentle === 144);
  /* свой план — выбор человека: сисси-присед в нём остаётся и в «Бережно» (без «Коленей») */
  reset({ place: 'street', level: 'mid', goal: 'gentle', mode: 'custom' });
  m.get(`S.customs = [{ id: 's1', name: 'Ноги', items: [{ id: 'sissysquat' }] }]; ensureCustoms(S); openCustom('s1');`);
  assert(ids(a.buildPlan()).includes('sissysquat'), 'own plan keeps it: ' + ids(a.buildPlan()).join(' '));
  reset({ level: 'mid', place: 'gym' });
  assert(a.swapCandidates(a.EXI.legext, { items: [], E: a.effEquip(a.S.equip) }).some(ex => ex.id === 'sissysquat'));
});

test('a one-leg hinge holding a weight is not for a beginner and not in «Gentle»; without a weight (street) — as before (Igor 14)', () => {
  const loadedOneLeg = (it, E) => a.PATTERN[it.ex.id] === 'hinge' && a.stressBalanceLoaded(it.ex) && (it.ex.eq.length > 0 || (it.ex.opt || []).some(id => E.has(id)));
  let n = 0, mid = 0, street = 0;
  const scan = (p, E, bad, tag) => { for (const it of p.items || []) { n++; if (bad) assert(!loadedOneLeg(it, E), `${it.ex.id} — ${tag}`); } };
  for (const place of ['gym', 'home', 'homegym']) for (const format of ['classic', 'circuit']) for (const dur of [null, 'long']) {
    for (const [level, goal] of [['beg', 'mass'], ['beg', 'gentle'], ['mid', 'gentle'], ['adv', 'gentle'], ['beg', 'cut']]) for (const gn of ['legs', 'full']) {
      reset({ place, level, goal, format, dur, groups: P(gn) }); const p = a.buildPlan(); scan(p, p.E, true, `${place} ${level} ${goal} ${format} ${dur} ${gn}: ${ids(p).join(' ')}`);
    }
    for (const [days, split] of [[4, 'ul'], [5, 'ppl']]) for (const [level, goal] of [['beg', 'mass'], ['mid', 'gentle']]) {
      reset({ place, level, goal, format, dur, mode: 'program', days, split });
      for (const d of a.buildProgram().days) scan(d.plan, d.plan.E, true, `${place} ${level} ${goal} ${days}×${split} ${d.name}: ${ids(d.plan).join(' ')}`);
    }
    reset({ place, level: 'mid', goal: 'mass', format, dur, mode: 'program', days: 4, split: 'ul' });
    for (const d of a.buildProgram().days) if (ids(d.plan).includes('sllift')) mid++;
  }
  /* было в 4.120: дома, новичок, «Бережно», «Ноги» — «Румынская тяга на одной ноге · гантели по желанию 2 × 12–15» */
  reset({ place: 'home', level: 'beg', goal: 'gentle', groups: P('legs') });
  assert(!ids(a.buildPlan()).includes('sllift'), ids(a.buildPlan()).join(' '));
  assert(!a.swapCandidates(a.EXI.bridge, { items: [], E: a.effEquip(a.S.equip) }).concat(a.swapCandidates(a.EXI.rdl, { items: [], E: a.effEquip(a.S.equip) })).some(ex => ex.id === 'sllift'));
  /* на улице гантели нет — ступень цепочки остаётся (если полегче нет) */
  for (const goal of ['strength', 'mass', 'cut']) { reset({ place: 'street', level: 'beg', goal, groups: P('legs') }); if (ids(a.buildPlan()).includes('sllift')) street++; }
  assert(n > 300 && mid > 0 && street > 0, `${n} checked; the trained still get it (${mid}); bodyweight on the street (${street})`);
});

test('kettlebell swings are not in «Push / pull / legs» in a gym any more — they came from circuits, where the gym rule was off (Igor 13)', () => {
  let n = 0;
  for (const level of ['mid', 'adv']) for (const goal of ['strength', 'mass', 'cut']) for (const format of ['classic', 'circuit']) for (const dur of [null, 'mid']) for (const focus of [null, 'glutes', 'hams']) for (const days of [3, 5]) {
    reset({ level, goal, format, dur, focus, mode: 'program', days, split: 'ppl' });
    for (const d of a.buildProgram().days) for (const it of d.plan.items || []) { n++; assert(!/^kb(swing|clean|snatch|tgu)/.test(it.ex.id), `${level} ${goal} ${format} ${dur} ${focus} ${days} ${d.name}: ${ids(d.plan).join(' ')}`); }
  }
  assert(n > 1000, 'exercises checked: ' + n);
});
