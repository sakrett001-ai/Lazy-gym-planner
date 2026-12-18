'use strict';
/* Генератор, 4.129 (вопрос 1 ревью 4.128 А): ровные дни новичка и «Бережно» в неделе «верх / низ» — не укорачиванием дней низа до
   коротких дней верха, а добором дней верха корпусом и икрами (UL_FILL, buildProgram). Было (4.128.0): «Рельеф», новичок, зал,
   4 дня, 45 мин — 42 подхода за неделю и дни по 21–23 мин; в 4.127.0 — 77 подходов и дни 29–47 мин. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadModel } = require('./biomechanics-audit');
const m = loadModel({ fullApp: true });
m.get('renderSetup=()=>{}; renderPlan=()=>{}; logRefresh=()=>{}; LOG.mode="local";');
const a = m.get(`({S, buildProgram, ensurePlaces, PLACE_DEFAULTS, GROUP_PRESETS, ensureCustoms, ensureProtect, ensureDur, ensureHealth, EVEN_MIN, UL_FILL, volScale})`);
function week(extra) {
  a.S.places = a.PLACE_DEFAULTS.map(p => ({ ...p, equip: p.equip.slice() })); a.S.place = extra.place || 'gym'; a.S.adapt = null; a.ensurePlaces(a.S);
  Object.assign(a.S, { mode: 'program', format: 'classic', goal: 'mass', level: 'beg', count: 6, groups: a.GROUP_PRESETS.find(p => p.id === 'full').g.slice(), seed: 7, fav: [], customs: [], custom: null,
    gen: null, protect: [], health: [], days: 4, split: null, week: 1, day: 0, focus: null, logPick: null, dur: null, weekFrom: null, wkGroups: [] }, extra);
  a.ensureCustoms(a.S); a.ensureProtect(a.S); a.ensureDur(a.S); a.ensureHealth(a.S);
  m.get('AR.light = false; swaps = S.swaps = {}; rerollMsg = null; LOG.data = {}; prog = null; plan = null; S.pain = {off:[], pend:[], log:[]};');
  const pr = a.buildProgram(), hi = a.volScale().hi;
  return { pr, hi, mins: pr.days.map(d => d.plan.minutes), sets: pr.days.reduce((s, d) => s + d.plan.items.reduce((b, it) => b + it.rx.sets0, 0), 0) };
}

test('«верх / низ» новичка на 45 мин: дни ровные и не вдвое короче выбранного времени', () => {
  for (const place of ['gym', 'home']) for (const goal of ['cut', 'mass']) for (const seed of [3, 7, 11]) {
    const w = week({ goal, place, seed, dur: 'mid' }), tag = `${place} ${goal} ${seed}: ${w.mins.join(' / ')} мин, ${w.sets} подх.`;
    assert(Math.max(...w.mins) - Math.min(...w.mins) <= a.EVEN_MIN + 2, 'even — ' + tag);
    assert(Math.min(...w.mins) >= 30, 'not half the chosen time — ' + tag);
    assert(w.sets >= 56, 'week volume — ' + tag);
    for (const [g, v] of Object.entries(w.pr.gvol)) assert(v <= w.hi + 0.5, `${g} ${v} within the scale — ` + tag);
  }
});

test('дни верха добирают время корпусом и икрами, название дня прежнее', () => {
  const w = week({ goal: 'cut', dur: 'mid' });
  const ups = w.pr.days.filter(d => /^Верх/.test(d.name));
  assert.equal(ups.length, 2);
  assert(ups.some(d => d.plan.items.some(it => a.UL_FILL.includes(it.ex.g))), 'abs or calves on an upper day');
  for (const d of ups) assert(d.plan.items.filter(it => !a.UL_FILL.includes(it.ex.g)).length >= 3, 'the upper day is still an upper day');
});

test('где ровных дней нет — подбор прежний: «Уже тренируюсь» и 20–30 мин без добора', () => {
  const mid = week({ level: 'mid', goal: 'mass', dur: 'mid' });
  for (const d of mid.pr.days.filter(d => /^Верх/.test(d.name))) assert(!d.plan.items.some(it => it.ex.g === 'calves'), 'no calves on the upper day of an experienced week');
});
