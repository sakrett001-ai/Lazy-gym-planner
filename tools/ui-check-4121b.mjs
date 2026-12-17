/* Проверки выпуска 4.121, часть Б, в браузере (генератор): отдых в карточках по цели и роли упражнения и одинаковый при любом
   времени, тяжёлый присед в суперсетах — отдельно и с отдыхом в тексте плана, «Сила» опытного — становая в неделе, строки «Нет: …»
   на улице, «разгрузка» на полосах разгрузочной недели. Вызывается из tools/ui-check.mjs: run({browser, open, check, fakeFigures,
   file, errors}). Расчёты — tools/generator-4121.test.js. */
export default async function run({ open, check }) {
  const p = await open(390, 844);
  const txt = s => (s || '').replace(/\s+/g, ' ').trim();

  /* п.1: отдых в карточках — 3 мин у основных многосуставных «Силы», 2 мин у вспомогательных — и при 20–30, и при 60+ мин */
  const rest = await p.evaluate(() => {
    const out = {};
    for (const dur of ['short', 'long']) {
      Object.assign(S, { mode: 'single', goal: 'strength', level: 'mid', format: 'classic', groups: ['quads', 'glutes', 'hams', 'chest', 'back', 'shoulders'], dur, seed: 7 }); regen();
      out[dur] = [...document.querySelectorAll('#plan .card')].map(c => {
        const it = plan.items.find(x => x.ex.id === c.dataset.ex);
        return { id: c.dataset.ex, heavy: !!it && it.rx.scheme === 'heavy' && !it.rx.assist, rest: (c.querySelector('.rx-rest') || {}).textContent || '' };
      });
    }
    return out;
  });
  const okRest = l => l.length >= 3 && l.every(c => c.heavy ? c.rest === 'отдых 3 мин' : /^отдых (2 мин|1 мин 30 с)$/.test(c.rest));
  check(okRest(rest.short) && okRest(rest.long), `отдых в карточках «Силы» — по роли упражнения: 3 мин у основных, 1,5–2 мин у остальных, и при 20–30, и при 60+ мин (${JSON.stringify(rest)})`);

  /* п.2: суперсеты «Масса», 60+ — присед без пары, с отдыхом; разводка — после жима; в тексте плана нет строки «A:» */
  const ss = await p.evaluate(() => {
    Object.assign(S, { mode: 'single', goal: 'mass', level: 'mid', format: 'superset', groups: GROUP_PRESETS.find(g => g.id === 'full').g.slice(), dur: 'long', seed: 7 }); regen();
    const lines = planText().split('\n');
    const order = plan.blocks.flatMap(b => b.items).map(it => it.ex.id);
    const sq = plan.blocks.find(b => b.items.some(it => it.ex.id === 'squat'));
    return { lines: lines.slice(0, 8), order, sqAlone: !!sq && sq.items.length === 1, empty: lines.some(l => /^[A-Z]:\s*$/.test(l)),
      sqLine: lines.find(l => /^A\. /.test(l)) || '', fly: order.findIndex(id => EXI[id].type === 'i' && EXI[id].g === 'chest'), press: order.findIndex(id => EXI[id].type === 'c' && EXI[id].g === 'chest') };
  });
  check(ss.sqAlone && !ss.empty && /отдых 2 мин/.test(ss.sqLine) && (ss.fly < 0 || ss.press < ss.fly),
    `суперсеты: тяжёлый присед без пары, в тексте плана — с отдыхом и без пустого «A:», разводка после жима (${JSON.stringify({ lines: ss.lines, order: ss.order })})`);

  /* п.3: «Сила», опытный, 4 тренировки «всё тело» — становая в неделе, жим лёжа и присед — в двух днях. Жим стоя — раз в неделю
     с 4.128 (главные движения по расписанию, MAIN_TIMES в 11-planner.js: второй раз жима над головой у опытного убран) */
  const pr = await p.evaluate(() => {
    Object.assign(S, { mode: 'program', goal: 'strength', level: 'adv', format: 'classic', days: 4, split: 'full', dur: 'mid', week: 1, day: 0, weekFrom: null }); regen();
    const days = prog.days.map(d => d.plan.items.map(it => it.ex.id));
    const kd = k => prog.days.filter(d => d.plan.items.some(it => KIND_TEST[k](it.ex) && it.ex.type === 'c' && it.rx.sets0 >= 3)).length;
    return { days, dl: days.some(l => l.includes('deadlift')), squat: kd('squat'), bench: kd('bench'), hinge: kd('hinge2'), vpush: kd('vpush'), note: (document.querySelector('.kinds-note') || {}).textContent || '' };
  });
  check(pr.dl && pr.squat >= 2 && pr.bench >= 2 && pr.hinge >= 2 && pr.vpush >= 1 && /За неделю есть:/.test(pr.note),
    `«Сила», опытный, 4 дня: основные движения дважды, становая в неделе (${JSON.stringify(pr)})`);

  /* п.4: улица, «Сила», 2 дня по 20–30 мин — без «не хватило места» о том, чего здесь нет с весом */
  const street = await p.evaluate(() => {
    S.place = 'street'; ensurePlaces(S);
    Object.assign(S, { mode: 'program', goal: 'strength', level: 'mid', format: 'classic', days: 2, split: null, dur: 'short', week: 1 }); regen();
    return (document.querySelector('.kinds-note') || {}).textContent.replace(/\s+/g, ' ').trim();
  });
  check(!/не хватило места/.test(street) && /нет снаряда с весом, а варианты со своим весом или с лентой в неделю ставятся не обязательно/.test(street),
    `улица: строка «Нет: …» — правда (${street})`);

  /* п.5: разгрузочная неделя — «разгрузка», а не «мало» */
  const dl = await p.evaluate(() => {
    S.place = 'gym'; ensurePlaces(S);
    Object.assign(S, { mode: 'program', goal: 'mass', level: 'mid', format: 'classic', days: 3, split: null, dur: null, count: 5 }); weekPick(4); regen();
    return { bars: [...document.querySelectorAll('.vbars em')].map(e => e.textContent), note: [...document.querySelectorAll('.p-load .lb-note')].map(e => e.textContent).join(' ') };
  });
  check(dl.bars.includes('разгрузка') && !dl.bars.includes('мало') && /Разгрузочная неделя: подходов примерно на 40% меньше обычного/.test(txt(dl.note)),
    `разгрузочная неделя: полосы «разгрузка», под ними — почему (${JSON.stringify(dl.bars)})`);
  await p.evaluate(() => { weekPick(1); S.mode = 'single'; regen(); });
  await p.close();
}
