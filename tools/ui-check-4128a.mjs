/* Проверки выпуска 4.128, часть А «Генератор» в браузере (телефон 390 × 844; пятый прогон тестеров — Игорь, Руслан, Елена, Кира).
   Правила без браузера — tools/gen-4128a.test.js; здесь — то, что видно на экране:
   · «Сила», опытный, зал, 3 дня: присед со штангой и жим штанги лёжа — во вкладках двух дней, «3 × 3–5» у них, становая — в одном дне;
   · «Больше подходов» в параметрах недели: касание выбирает мышцу (aria-pressed), над неделей — «Больше подходов: ягодицы»,
     «Убрать» снимает; в разовой тренировке поля нет;
   · неделя новичка, «Масса», 60+, зал, 3 дня: времена вкладок дней отличаются не больше чем на 12 мин (Игорь Н1: было 23 / 56 / 67);
   · гребной тренажёр при «Грыже диска» — совет о наклоне от таза в карточке.
   Вызывается из tools/ui-check.mjs: run({browser, open, check, fakeFigures, file, errors}). */
const setup = (p, o) => p.evaluate(o => {
  try { closeWorkout(); } catch (e) {}
  if (typeof firstRunClose === 'function') try { firstRunClose(); } catch (e) {}
  S.places = PLACE_DEFAULTS.map(x => ({ ...x, equip: x.equip.slice() })); S.place = 'gym'; S.adapt = null; ensurePlaces(S);
  Object.assign(S, { view: 'plan', mode: 'program', format: 'classic', goal: 'mass', level: 'mid', days: 3, split: null, week: 1, day: 0, focus: null, dur: null, protect: [], health: [], wkGroups: [], cyc: null, dayPick: null }, o);
  ensurePlaces(S); ensureProtect(S); ensureHealth(S); ensureDur(S); S.medOk = (S.health || []).join(','); LOG.data = {}; regen();
}, o);
const tabs = p => p.evaluate(() => (prog ? prog.days : []).map(d => ({ name: d.name, min: d.plan.minutes, ids: (d.plan.items || []).map(it => it.ex.id + ' ' + it.rx.sets + '×' + it.rx.reps) })));

export default async function run({ open, check }) {
  const p = await open(390, 844);
  try {
    /* ---------- «Сила»: главные движения недели ---------- */
    await setup(p, { goal: 'strength', level: 'adv', dur: 'long', days: 3 });
    let t = await tabs(p);
    const on = id => t.filter(d => d.ids.some(x => x.startsWith(id + ' '))).length;
    check(on('squat') === 2 && on('bbbench') === 2 && on('deadlift') === 1 && t.every(d => d.ids.filter(x => / ×3–5$|×3–5$/.test(x)).every(x => /^(squat|bbbench|deadlift|ohp) /.test(x))),
      `«Сила», опытный, 3 дня: присед и жим лёжа дважды, становая раз, 3–5 — только им (${JSON.stringify(t)})`);
    /* видно и на экране: вкладка «Пт» — присед со штангой «3 × 3–5» */
    const fri = t.findIndex((d, i) => i > 0 && d.ids.some(x => x.startsWith('squat ')));
    /* день — как касанием вкладки (weekPickMark): иначе renderPlan ставит день по сегодняшней дате (11n-week-days.js), и проверка
       зависела от дня недели прогона */
    await p.evaluate(i => { S.day = i; weekPickMark(); renderPlan(); }, fri);
    const card = await p.evaluate(() => [...document.querySelectorAll('#plan .card')].map(c => c.innerText.replace(/\s+/g, ' ')).find(s => /Приседания со штангой/.test(s)) || '');
    check(fri > 0 && /3 × 3–5/.test(card), `карточка приседа во второй день — 3 × 3–5 («${card.slice(0, 120)}»)`);

    /* ---------- «Больше подходов» ---------- */
    await setup(p, { goal: 'cut', level: 'beg', dur: 'mid', days: 3, place: 'home' });
    let f = await p.evaluate(() => ({ shown: !$('#f-prog').hidden && !!document.querySelector('#f-wkg [data-wkg="glutes"]'), note: $('#wkg-note').textContent, head: !!document.querySelector('#plan .focus-chip') }));
    check(f.shown && /своё упражнение в 2–3 днях недели/.test(f.note) && !f.head, `«Больше подходов» в параметрах недели, над неделей строки нет (${JSON.stringify(f)})`);
    await p.click('#f-wkg [data-wkg="glutes"]');
    await p.waitForFunction(() => document.querySelector('#f-wkg [data-wkg="glutes"]').getAttribute('aria-pressed') === 'true');
    f = await p.evaluate(() => ({ s: S.wkGroups, chip: (document.querySelector('#plan .focus-chip') || {}).textContent || '', days: prog.days.filter(d => d.plan.items.some(it => it.ex.g === 'glutes')).length }));
    check(JSON.stringify(f.s) === '["glutes"]' && /Больше подходов: ягодицы/.test(f.chip) && f.days === 3, `касание «Ягодицы»: упражнение на ягодицы во всех трёх днях, строка над неделей (${JSON.stringify(f)})`);
    await p.click('#plan .focus-chip [data-wkg-clear]');
    await p.waitForFunction(() => !document.querySelector('#plan .focus-chip'));
    f = await p.evaluate(() => ({ s: S.wkGroups, pressed: document.querySelector('#f-wkg [data-wkg="glutes"]').getAttribute('aria-pressed') }));
    check(JSON.stringify(f.s) === '[]' && f.pressed === 'false', `«Убрать» снимает выбор (${JSON.stringify(f)})`);
    await p.evaluate(() => { S.mode = 'single'; regen(); });
    check(await p.evaluate(() => $('#f-prog').hidden), 'в тренировке на день поля «Больше подходов» нет (оно в параметрах недели)');

    /* ---------- ровные дни новичка ---------- */
    await setup(p, { goal: 'mass', level: 'beg', dur: 'long', days: 3 });
    const mins = await p.evaluate(() => [...document.querySelectorAll('.wk-tabs button, [data-day]')].map(b => b.textContent.replace(/\s+/g, ' ')).filter(s => /мин/.test(s)));
    t = await tabs(p);
    const ms = t.map(d => d.min);
    check(Math.max(...ms) - Math.min(...ms) <= 12 && Math.min(...ms) >= 35, `новичок, «Масса», 60+, 3 дня: ${ms.join(' / ')} мин (вкладки: ${mins.join(' | ')})`);

    /* ---------- гребной при грыже ---------- */
    /* набор кардио зависит от варианта подбора и состояния после прежних шагов: вариант — первый, где гребной в тренировке есть
       (проверяется совет у него, а не то, попал ли он) */
    await p.evaluate(() => { Object.assign(S, { mode: 'single', goal: 'mass', groups: ['cardio'], protect: ['disc'] }); ensureProtect(S);
      for (let seed = 1; seed <= 30; seed++) { S.seed = seed; regen(); if (plan.items.some(it => it.ex.id === 'rower')) break; } });
    const row = await p.evaluate(() => (plan.items.find(it => it.ex.id === 'rower') || { rx: { notes: [] } }).rx.notes.join(' | '));
    /* совет — в «Технике выполнения» карточки, как и прочие советы rx.notes; блок свёрнут, innerText его не видит */
    const text = await p.evaluate(() => [...document.querySelectorAll('#plan .card')].map(c => c.textContent).join(' ').replace(/\s+/g, ' '));
    check(/наклон от таза, поясница ровная; боль в спине — остановитесь/.test(row) && (!/Гребной/.test(text) || /наклон от таза/.test(text)),
      `гребной при грыже: совет в карточке (${row})`);
  } finally { await p.close(); }
}
