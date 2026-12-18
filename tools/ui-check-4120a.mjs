/* Проверки выпуска 4.120, часть А «Запись подхода, фунты, экран подхода» в браузере (план qa-plan-4.118.md, раздел 4.120;
   замечания четвёртого прогона: Руслан 1–4, 6, 7, прошлое 11; Майк 1–4; Артём 2–4; Галина 1, 2; Вера 3). Вызывается из
   tools/ui-check.mjs: run({browser, open, check, fakeFigures, file, errors}). Расчёты без браузера — tools/log-4120.test.js. */
const tick = ms => new Promise(r => setTimeout(r, ms));
const sp = v => String(v).replace(/ /g, ' ');

export default async function run({ browser, open, check, fakeFigures, file, errors }) {
  const ago = n => `(()=>{const d=new Date();d.setDate(d.getDate()-${n});return dayKey(d);})()`;
  /* свой план из одного-двух упражнений, журнал — как задан, начатой тренировки нет */
  const plan = (p, items, log = '{}', units = 'kg') => p.evaluate(([items, log, units]) => {
    S.units = units; S.customs = [{ id: 'u120', name: 'План', items }]; S.custom = 'u120'; ensureCustoms(S); openCustom('u120');
    LOG.data = (0, eval)('(' + log + ')'); try { localStorage.removeItem(WORKOUT_STORE); } catch (e) {} regen();
  }, [items, log, units]);
  const start = async p => { await p.evaluate(() => $('#start-workout').click()); await tick(300); };
  const done = async (p, kg, reps) => { await p.evaluate(([kg, reps]) => { $('#wv-kg').value = kg; $('#wv-reps').value = reps; $('#wv-done').click(); }, [kg, reps]); await tick(250); };
  const go = async p => { await p.evaluate(() => $('#wv-continue').click()); await tick(250); };
  const L = lb => `Math.round(${lb}*LB_KG*1e5)/1e5`;

  /* ---------- п.1, п.9: 225 фунтов — без «Блинами такой вес не набрать», объём со склонением (Руслан 1, 5; Майк 1) ---------- */
  {
    const p = await open(390, 844);
    await plan(p, [{ id: 'squat', sets: 5, reps: '3' }], '{}', 'lb');
    await start(p); await done(p, '225', '3');
    const r = await p.evaluate(() => ({ rest: !$('#wv-rest').hidden, note: $('#wv-rest-note').textContent, quick: $('#wv-quick').hidden ? '' : $('#wv-quick').textContent }));
    check(r.rest && !/Блинами/.test(r.note) && /объём подхода 675 фунтов\./.test(sp(r.note)) && sp(r.quick) === 'Записать следующий подход: 225 фунтов × 3',
      `225 фунтов: на отдыхе нет «не набрать», «675 фунтов», «225 фунтов × 3» (${JSON.stringify(r)})`);
    for (const lb of ['315', '355', '440', '455']) {
      await go(p); await done(p, lb, '3');
      const n = await p.evaluate(() => $('#wv-rest').hidden ? $('#wv-save-status').textContent : $('#wv-rest-note').textContent);
      check(!/Блинами/.test(n), `${lb} фунтов — без «Блинами такой вес не набрать» (${n})`);
    }
    await p.close();
  }

  /* ---------- п.2: опечатка вниз в первой тренировке и во второй (Майк 2) ---------- */
  {
    const p = await open(390, 844);
    await plan(p, [{ id: 'hipthrust', sets: 3, reps: '10' }], '{}', 'lb');
    await start(p); await done(p, '275', '10'); await go(p); await done(p, '27', '10');
    const a = await p.evaluate(() => ({ ask: $('#wv-kg-ask').hidden ? '' : $('#wv-kg-ask-t').textContent, rest: !$('#wv-rest').hidden, n: (LOG.data.hipthrust || [{ s: [] }])[0].s.filter(Boolean).length }));
    check(!a.rest && a.n === 1 && sp(a.ask) === 'Это меньше, чем весит пустой гриф (45 фунтов). Записать 27 фунтов?', `первая тренировка: 27 после 275 — переспрос, не записано молча (${JSON.stringify(a)})`);
    await p.evaluate(() => closeWorkout()); await tick(150);
    await plan(p, [{ id: 'hipthrust', sets: 3, reps: '10' }], `{hipthrust:[{d:${ago(3)},u:'lb',target:3,s:[[${L(275)},10],[${L(275)},10],[${L(27)},10]]}]}`, 'lb');
    await start(p);
    const f1 = await p.evaluate(() => $('#wv-kg').value);
    await done(p, '275', '10'); await go(p); await done(p, '275', '10');
    const q = await p.evaluate(() => $('#wv-quick').hidden ? '' : $('#wv-quick').textContent);
    await go(p);
    const f3 = await p.evaluate(() => ({ kg: $('#wv-kg').value, hint: $('#wv-input-hint').textContent }));
    check(f1 === '275' && sp(q) === 'Записать следующий подход: 275 фунтов × 10' && f3.kg === '275' && !/как в прошлый раз/i.test(f3.hint),
      `вторая тренировка после 275 / 275 / 27: кнопка на отдыхе и поле третьего подхода — 275, а не 27 (${JSON.stringify({ f1, q, f3 })})`);
    await p.close();
  }

  /* ---------- п.3, п.4: свой план после перерыва и на «Дом» (Руслан 3, 2) ---------- */
  {
    const p = await open(390, 844);
    await plan(p, [{ id: 'squat', sets: 5, reps: '3', kg: [200] }], `{squat:[{d:${ago(35)},s:[[200,3],[200,3],[200,3],[200,3],[200,3]]}]}`);
    const ar = await p.evaluate(() => [...document.querySelectorAll('.ar li p')].map(e => e.textContent).join(' '));
    await start(p);
    const w = await p.evaluate(() => ({ label: $('#wv-set-label').textContent, prog: $('#wv-progress-label').textContent, kg: $('#wv-kg').value }));
    check(/Подходов в ней вдвое меньше обычного/.test(ar) && w.label === 'Подход 1 из 3' && /^0 из 3 /.test(w.prog) && w.kg === '170',
      `свой план 5 × 3 после 35 дней: в тренировке 3 подхода, вес снижен (${JSON.stringify({ ar: ar.slice(0, 60), ...w })})`);
    await p.evaluate(() => closeWorkout()); await tick(150);
    const home = await p.evaluate(() => { LOG.data = {}; try { localStorage.removeItem(WORKOUT_STORE); } catch (e) {} S.place = S.places.find(x => x.auto === 'home').id; ensurePlaces(S); storePlanSetting('place'); regen();
      const c = document.querySelector('.card'); return { id: c.dataset.ex, kg: c.querySelector('.rx-kg')?.textContent || '', warm: c.querySelector('.wu summary')?.textContent || '', sug: c.querySelector('.sug')?.textContent || '' }; });
    await start(p);
    const hw = await p.evaluate(() => ({ cap: $('#wv-weight-caption').textContent, kg: $('#wv-kg').value }));
    check(home.id !== 'squat' && !home.kg && !home.warm && /Первая запись\. Подберите вес/.test(home.sug) && hw.kg === '' && /гантел/.test(hw.cap),
      `свой план «Сила» на «Дом»: у замены нет 200 кг, разминки к 200 и 200 в поле гантели (${JSON.stringify({ home, hw })})`);
    await p.close();
  }

  /* ---------- п.5: смена единиц посреди тренировки (Майк 4) ---------- */
  {
    const p = await open(390, 844);
    await plan(p, [{ id: 'bbbench', sets: 4, reps: '8' }]);
    await start(p); await done(p, '105', '8'); await go(p); await done(p, '105', '8'); await go(p);
    await p.evaluate(() => $('#wv-close').click()); await tick(200);
    const sw = await p.evaluate(() => { const b = document.querySelector('[data-units="lb"]'); if (!b) return false; b.click(); return wu() === 'lb'; }); await tick(200);
    await start(p);
    const r = await p.evaluate(() => ({ kg: $('#wv-kg').value, cap: $('#wv-weight-caption').textContent, label: $('#wv-set-label').textContent }));
    check(sw && r.kg === '230' && r.cap === 'Вес, фунт' && r.label === 'Подход 3 из 4', `105 кг → фунты: в поле 230, а не 105 (${JSON.stringify({ sw, ...r })})`);
    await p.close();
  }

  /* ---------- п.6: «Подход выполнен» на первом экране при любой высоте окна (Артём 2, Майк 3, Вера 3) ---------- */
  const phone = async (w, h, font) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(String(e))); p.on('close', () => ctx.close().catch(() => {}));
    await p.goto('file://' + file); await p.waitForTimeout(400); await fakeFigures(p);
    if (font) await p.addStyleTag({ content: `html{font-size:${font}%}` });
    return p;
  };
  for (const [w, h] of [[390, 664], [360, 690], [360, 740], [390, 844]]) {
    const p = await phone(w, h);
    await plan(p, [{ id: 'bbbench', sets: 4, reps: '8' }], `{bbbench:[{d:${ago(3)},s:[[60,8],[60,8],[60,8],[60,8]]}]}`);
    await start(p);
    const m = await p.evaluate(() => { const r = s => $(s).getBoundingClientRect(); return { coarse: matchMedia('(pointer:coarse)').matches, h: innerHeight, stage: Math.round(r('#wv-stage').height), done: [Math.round(r('#wv-done').top), Math.round(r('#wv-done').bottom)], kg: Math.round(r('#wv-kg').bottom), title: Math.round(r('#wv-title').top), x2: $('#wv-kg-total').hidden }; });
    check(m.coarse && m.done[0] >= 0 && m.done[1] <= m.h && m.kg <= m.h && m.stage >= 150 && m.stage <= 284 && m.x2,
      `${w} × ${h}: «Вес», «Повторы» и «Подход выполнен» целиком в окне, сцена ${m.stage} px (${JSON.stringify(m)})`);
    /* второй подход в первой тренировке: «Прошлый раз —» места не занимает */
    await plan(p, [{ id: 'bbbench', sets: 4, reps: '8' }]);
    await start(p); await done(p, '60', '8'); await go(p);
    const n = await p.evaluate(() => ({ prev: $('#wv-previous').textContent, shown: $('.wv-target').getClientRects().length > 0, done: Math.round($('#wv-done').getBoundingClientRect().bottom), h: innerHeight }));
    check(n.prev === '—' && !n.shown && n.done <= n.h, `${w} × ${h}: «Прошлый раз —» с прочерком скрыт (${JSON.stringify(n)})`);
    await p.close();
  }
  /* шрифт 200 %: не хуже — сцена не выше прежней, прокрутки вбок нет */
  for (const [w, h] of [[390, 664], [390, 844]]) {
    const p = await phone(w, h, 200);
    await plan(p, [{ id: 'bbbench', sets: 4, reps: '8' }], `{bbbench:[{d:${ago(3)},s:[[60,8],[60,8],[60,8],[60,8]]}]}`);
    await start(p);
    const m = await p.evaluate(() => ({ stage: Math.round($('#wv-stage').getBoundingClientRect().height), sw: $('#workout-view').scrollWidth, cw: $('#workout-view').clientWidth, title: $('#wv-title').getBoundingClientRect().top }));
    check(m.stage <= 284 && m.sw <= m.cw + 1 && m.title >= 0, `шрифт 200 %, ${w} × ${h}: сцена не выше прежней, без прокрутки вбок, название на экране (${JSON.stringify(m)})`);
    await p.close();
  }

  /* ---------- п.7: двойное касание «Подход выполнен» не выключает звук (Галина 1) ---------- */
  {
    /* 4.130: значки растут вместе со шрифтом, и при 200 % «Звук таймеров» встал в один ряд с «+15 сек.», правее середины.
       Место касания — то место кнопки «Подход выполнен», где после записи окажется «Звук таймеров»: первым проходом оно
       замеряется, вторым — проверяется само двойное касание. Правило защиты то же */
    const box = (p, sel) => p.evaluate(s => { const r = $(s).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }, sel);
    const go = async pick => {
      const p = await phone(390, 844, 200);
      await plan(p, [{ id: 'dbbench', sets: 4, reps: '10' }]);
      await start(p);
      await p.evaluate(() => { $('#wv-kg').value = '20'; $('#wv-reps').value = '10'; RestAlarm.setOn(true); });
      /* кнопку докрутили к верху окна — после записи на её месте «Звук таймеров» */
      await p.evaluate(() => { const v = $('#workout-view'); v.scrollTop += $('#wv-done').getBoundingClientRect().top - 70; }); await tick(200);
      const done = await box(p, '#wv-done'), at = pick(done);
      await p.mouse.click(at.x, at.y); await tick(900);
      return { p, at, done, sound: await box(p, '#wv-sound') };
    };
    const mid = r => ({ x: (r.l + r.r) / 2, y: (r.t + r.b) / 2 });
    const m = await go(mid); await m.p.close();
    const both = { l: Math.max(m.done.l, m.sound.l), t: Math.max(m.done.t, m.sound.t), r: Math.min(m.done.r, m.sound.r), b: Math.min(m.done.b, m.sound.b) };
    const { p, at } = await go(d => both.r - both.l > 8 && both.b - both.t > 8 ? mid(both) : mid(d));
    const under = await p.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.id || '', at);
    await p.mouse.click(at.x, at.y); await tick(200);
    const s1 = await p.evaluate(() => ({ rest: !$('#wv-rest').hidden, pressed: $('#wv-sound').getAttribute('aria-pressed'), on: RestAlarm.on }));
    check(under === 'wv-sound' && s1.rest && s1.pressed === 'true' && s1.on, `второе касание через 0,9 с по «Звук таймеров» не выключает звук (${JSON.stringify({ under, ...s1 })})`);
    await tick(1000);
    await p.mouse.click(at.x, at.y); await tick(200);
    const s2 = await p.evaluate(() => ({ pressed: $('#wv-sound').getAttribute('aria-pressed'), on: RestAlarm.on }));
    check(s2.pressed === 'false' && !s2.on, `после защиты (1,5 с) переключатель звука работает (${JSON.stringify(s2)})`);
    await p.evaluate(() => RestAlarm.setOn(true));
    await p.close();
  }

  /* ---------- п.8: время тренировки на итоге и на картинке (Артём 3, 4; Руслан 6) ---------- */
  {
    const p = await open(390, 844);
    await p.evaluate(() => { const real = Date.now.bind(Date); window.__sh = 0; Date.now = () => real() + window.__sh; });
    await plan(p, [{ id: 'dbbench', sets: 2, reps: '10' }]);
    await start(p);
    await p.evaluate(() => { __sh += 4 * 60e3; }); await done(p, '20', '10');
    await p.evaluate(() => { __sh += 60e3; $('#wv-close').click(); }); await tick(150);
    await p.evaluate(() => { __sh += 30 * 60e3; $('#start-workout').click(); }); await tick(300);
    await p.evaluate(() => { __sh += 3 * 60e3; if (!$('#wv-rest').hidden) $('#wv-continue').click(); }); await tick(200);
    await p.evaluate(() => { __sh += 2 * 60e3; }); await done(p, '20', '10'); await tick(200);
    const f = await p.evaluate(() => ({ fin: !$('#wv-finish').hidden, el: $('#wv-elapsed').textContent, min: shareSum && shareSum.min }));
    await p.evaluate(() => { __sh += 20 * 60e3; workoutTick(); });
    const later = await p.evaluate(() => $('#wv-elapsed').textContent);
    await p.evaluate(() => $('#wv-finish-close').click()); await tick(200);
    await p.evaluate(() => $('#start-workout').click()); await tick(400);
    const again = await p.evaluate(() => ({ fin: !$('#wv-finish').hidden, el: $('#wv-elapsed').textContent, min: shareSum && shareSum.min }));
    check(f.fin && f.min === 40 && f.el === '40 мин в тренировке' && later === f.el && again.fin && again.min === 40 && again.el === f.el,
      `40 минут от начала (экран открыт 10): на итоге и на картинке — 40, после конца не растёт, через «сделана ✓» — то же (${JSON.stringify({ f, later, again })})`);
    await p.close();
  }

  /* ---------- п.9: редактор повторов своего плана — «абв» и «100» не пропадают молча (Руслан, прошлое 11) ---------- */
  {
    const p = await open(390, 844);
    await p.evaluate(() => { S.mode = 'custom'; });
    await plan(p, [{ id: 'squat', sets: 5, reps: '3', kg: [200] }]);
    await p.click('[data-cp-edit="0"]'); await tick(150);
    const st = () => p.evaluate(() => ({ val: $('[data-cp-reps="0"]')?.value, err: $('#cp-reps-e-0') && !$('#cp-reps-e-0').hidden ? $('#cp-reps-e-0').textContent : '', inv: $('[data-cp-reps="0"]')?.getAttribute('aria-invalid'), reps: customOf().items[0].reps ?? null, sets: customOf().items[0].sets, focus: document.activeElement?.dataset?.cpReps }));
    await p.fill('[data-cp-reps="0"]', 'абв'); await p.click('[data-cp-step="0"][data-d="1"]'); await tick(200);
    const a = await st();
    check(a.val === 'абв' && /Впишите повторы числом/.test(a.err) && a.inv === 'true' && a.sets === 6 && a.reps === '3', `«абв», затем «+» подходов: в поле «абв» и сообщение, а не прежнее «3» молча (${JSON.stringify(a)})`);
    await p.fill('[data-cp-reps="0"]', '100'); await p.press('[data-cp-reps="0"]', 'Tab'); await tick(150);
    await p.click('[data-cp-edit="0"]'); await tick(200);
    const b = await st();
    check(b.val === '100' && /Оставить 100\?/.test(b.err) && b.focus === '0', `«100», затем «Подходы, вес, заметка»: панель не свернулась, переспрос на месте, фокус в поле (${JSON.stringify(b)})`);
    await p.fill('[data-cp-reps="0"]', '5'); await p.press('[data-cp-reps="0"]', 'Tab'); await tick(200);
    const c = await st();
    check(c.val === '5' && !c.err && c.reps === '5', `верные повторы принимаются, сообщение уходит (${JSON.stringify(c)})`);
    await p.close();
  }
}
