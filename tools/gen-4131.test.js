'use strict';
/* Генератор, 4.131 (хвост 4.129): неделя новичка на 5 дней («жим / тяга / ноги» + «верх / низ») с заданным временем — дни ровные,
   «Жим» и «Тяга» добирают время корпусом и икрами (UL_FILL). Было (4.130.0): зал, «Рельеф», 45 мин — «Тяга» 13 мин из 6 подходов,
   «Ноги» 43 мин. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadModel } = require('./biomechanics-audit');
const m = loadModel({ fullApp: true });
m.get('renderSetup=()=>{}; renderPlan=()=>{}; logRefresh=()=>{}; LOG.mode="local";');
const a = m.get(`({S, buildProgram, ensurePlaces, PLACE_DEFAULTS, GROUP_PRESETS, ensureCustoms, ensureProtect, ensureDur, ensureHealth, EVEN_MIN, UL_FILL, volScale})`);
function week(extra) {
  a.S.places = a.PLACE_DEFAULTS.map(p => ({ ...p, equip: p.equip.slice() })); a.S.place = extra.place || 'gym'; a.S.adapt = null; a.ensurePlaces(a.S);
  Object.assign(a.S, { mode: 'program', format: 'classic', goal: 'cut', level: 'beg', count: 6, groups: a.GROUP_PRESETS.find(p => p.id === 'full').g.slice(), seed: 7, fav: [], customs: [], custom: null,
    gen: null, protect: [], health: [], days: 5, split: null, week: 1, day: 0, focus: null, logPick: null, dur: 'mid', weekFrom: null, wkGroups: [] }, extra);
  a.ensureCustoms(a.S); a.ensureProtect(a.S); a.ensureDur(a.S); a.ensureHealth(a.S);
  m.get('AR.light = false; swaps = S.swaps = {}; rerollMsg = null; LOG.data = {}; prog = null; plan = null; S.pain = {off:[], pend:[], log:[]};');
  const pr = a.buildProgram(), hi = a.volScale().hi;
  return { pr, hi, mins: pr.days.map(d => d.plan.minutes), sets: pr.days.reduce((s, d) => s + d.plan.items.reduce((b, it) => b + it.rx.sets0, 0), 0) };
}

test('5 дней новичка: дни ровные, «Тяга» не короче остальных вдвое, группы в шкале', () => {
  for (const place of ['gym', 'home']) for (const goal of ['cut', 'mass', 'strength']) for (const seed of [3, 7, 11]) {
    const w = week({ goal, place, seed }), tag = `${place} ${goal} ${seed}: ${w.mins.join(' / ')} мин, ${w.sets} подх.`;
    assert.equal(w.pr.days.map(d => d.name).join(), 'Жим,Тяга,Ноги,Верх,Низ', tag);
    assert(Math.max(...w.mins) - Math.min(...w.mins) <= a.EVEN_MIN + 2, 'even — ' + tag);
    assert(Math.min(...w.mins) >= 18, 'no 13-minute day — ' + tag);
    assert(w.sets >= 40, 'week volume — ' + tag);
    for (const [g, v] of Object.entries(w.pr.gvol)) assert(v <= w.hi + 0.5, `${g} ${v} within the scale — ` + tag);
  }
});

test('дни «Жим» и «Тяга» — по-прежнему жим и тяга: добор корпусом и икрами не вытесняет своё', () => {
  const w = week({});
  for (const d of w.pr.days.filter(d => d.name === 'Жим' || d.name === 'Тяга')) assert(d.plan.items.filter(it => !a.UL_FILL.includes(it.ex.g)).length >= 2, d.name);
});

test('у опытного неделя на 5 дней прежняя — без добора', () => {
  const w = week({ level: 'mid' });
  assert(!w.pr.days.find(d => d.name === 'Тяга').plan.items.some(it => it.ex.g === 'calves'));
});
