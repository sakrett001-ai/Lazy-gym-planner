/* Проверки выпуска 4.126, часть Б, в браузере: экран тренировки (замечания пятого прогона тестеров, сборка 4.124.0).
   · Артём Н7, Вера Н3 — повторы не подставляются как факт: цель — подсказкой, пустое поле — вопрос, вес — с подписью;
   · Артём Н1, Н5 — двойное касание после последнего подхода упражнения, «Пропустить», вопрос на месте кнопки (касания,
     процессор ×4);
   · Артём п. 2 и Н6, Галина Ивановна п. 2, Майк Н7 — «Подход выполнен» на первом экране: окна 360 × 740, 390 × 700,
     360 × 640, 360 × 780, шрифт 100 и 200 %, все упражнения каталога; шапка в одну строку;
   · Артём Н5 — «Пропустить» — сделать позже: в конце «Пропущено: … Сделать сейчас?»;
   · Руслан Н9 — название своего плана в шапке; Руслан Н3 — блины на сторону у каждого подхода со штангой.
   Вызывается из tools/ui-check.mjs: run({browser, check, fakeFigures, file, errors}). Расчёты — tools/workout-4126b.test.js. */
import path from 'node:path';

export default async function run({ browser, check, fakeFigures, file, errors }) {
  const tick = ms => new Promise(r => setTimeout(r, ms));
  const day = n => { const x = new Date(); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - n); const p = v => String(v).padStart(2, '0'); return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`; };
  /* телефон: касания, окно, шрифт страницы, замедление процессора; en — английская версия */
  const phone = async (w, h, { font = 100, cpu = 1, en = false } = {}) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(String(e))); p.on('close', () => ctx.close().catch(() => {}));
    await p.goto('file://' + (en ? path.join(path.dirname(file), 'lazy-gym-planner-offline-en.html') : file));
    await p.waitForFunction(() => typeof startWorkout === 'function' && typeof S === 'object', null, { timeout: 30000 });
    await fakeFigures(p);
    if (font !== 100) await p.addStyleTag({ content: `html{font-size:${font}%}` });
    if (cpu > 1) { const c = await ctx.newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: cpu }); }
    return p;
  };
  /* свой план (items) и журнал (log), начать тренировку */
  const plan = async (p, items, log = {}, extra = '') => {
    await p.evaluate(([items, log, extra]) => {
      try { if (typeof firstRunClose === 'function') firstRunClose(); } catch (e) {}
      localStorage.removeItem('podhod.workout.v3'); S.pain = { off: [], pend: [], log: [] }; S.units = 'kg';
      S.customs = [{ id: 'u126', name: 'Пт тяга', items }]; S.custom = 'u126'; ensureCustoms(S); openCustom('u126'); LOG.data = log; (0, eval)(extra); regen();
    }, [items, log, extra]);
  };
  const start = async p => {
    await p.evaluate(() => { if (workout && $('#workout-view').open) closeWorkout(); startWorkout(); });
    await p.waitForFunction(() => $('#workout-view').open && !!workout && (!$('#wv-active').hidden || !$('#wv-finish').hidden), null, { timeout: 15000 });
  };
  const today = p => p.evaluate(() => JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(LOG.data).map(([k, v]) => [k, (v.find(x => x.d === todayKey()) || { s: [] }).s])))));
  const center = (p, sel) => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);

  /* ---------- п. 1: повторы — подсказкой, пустое поле — вопрос; вес — с подписью (Артём Н7, Вера Н3) ---------- */
  for (const en of [false, true]) {
    const p = await phone(390, 844, { en });
    await plan(p, [{ id: 'bbbench', sets: 3, reps: '6–10' }], { bbbench: [{ d: day(3), target: 3, rp: '6–10', s: [[60, 8], [60, 8], [60, 8]] }] });
    await start(p);
    const T = en ? { goal: 'goal 9', from: 'same as last time', ask: 'Reps not entered. Log the set goal — 9 reps?', yes: 'Log', fix: 'Type it in', carried: 'same as the last set', quick: 'Log next set: 60 kg × 8' }
      : { goal: 'цель 9', from: 'как в прошлый раз', ask: 'Повторы не вписаны. Записать цель подхода — 9 повторов?', yes: 'Записать', fix: 'Вписать', carried: 'как в прошлом подходе', quick: 'Записать следующий подход: 60 кг × 8' };
    const f = await p.evaluate(() => ({ reps: $('#wv-reps').value, ph: $('#wv-reps').placeholder, kg: $('#wv-kg').value, from: $('#wv-kg-from').hidden ? '' : $('#wv-kg-from').textContent }));
    check(f.reps === '' && f.ph === T.goal && f.kg === '60' && f.from === T.from, `${en ? 'en' : 'ru'}: повторы пустые, цель — подсказкой «${T.goal}», вес 60 с подписью «${T.from}» (${JSON.stringify(f)})`);
    await p.click('#wv-done');
    const a = await p.evaluate(() => ({ ask: $('#wv-kg-ask').hidden ? '' : $('#wv-kg-ask-t').textContent, yes: $('#wv-kg-yes').textContent, fix: $('#wv-kg-fix').textContent, done: $('#wv-done').hidden, focus: document.activeElement.id, rest: !$('#wv-rest').hidden }));
    const l0 = await today(p);
    check(a.ask === T.ask && a.yes === T.yes && a.fix === T.fix && a.done && a.focus === 'wv-kg-fix' && !a.rest && !(l0.bbbench || []).some(Boolean),
      `${en ? 'en' : 'ru'}: «Подход выполнен» с пустыми повторами — вопрос, ничего не записано (${JSON.stringify({ a, l0 })})`);
    await tick(1700); await p.click('#wv-kg-fix');
    check(await p.evaluate(() => document.activeElement.id === 'wv-reps' && $('#wv-kg-ask').hidden && !$('#wv-done').hidden), `${en ? 'en' : 'ru'}: «${T.fix}» — курсор в поле повторов`);
    await p.fill('#wv-reps', '8'); await p.click('#wv-done');
    await p.waitForFunction(() => !$('#wv-rest').hidden, null, { timeout: 5000 }).catch(() => {});
    const q = await p.evaluate(() => ({ quick: $('#wv-quick').hidden ? '' : $('#wv-quick').textContent }));
    const l1 = await today(p);
    check(JSON.stringify(l1.bbbench) === '[[60,8]]' && q.quick === T.quick, `${en ? 'en' : 'ru'}: записано вписанное 60 × 8; на отдыхе — «${T.quick}» (${JSON.stringify({ l1, q })})`);
    await tick(1600); await p.click('#wv-continue');
    const s2 = await p.evaluate(() => ({ reps: $('#wv-reps').value, ph: $('#wv-reps').placeholder, from: $('#wv-kg-from').hidden ? '' : $('#wv-kg-from').textContent }));
    check(s2.reps === '' && s2.ph === T.goal && s2.from === T.carried, `${en ? 'en' : 'ru'}: второй подход — повторы пустые, вес «${T.carried}» (${JSON.stringify(s2)})`);
    /* «Записать» в вопросе — цель записана (её видели и подтвердили) */
    await p.click('#wv-done'); await tick(1700); await p.click('#wv-kg-yes');
    await p.waitForFunction(() => !$('#wv-rest').hidden, null, { timeout: 5000 }).catch(() => {});
    const l2 = (await today(p)).bbbench.map(x => x.slice(0, 2));
    check(JSON.stringify(l2) === '[[60,8],[60,9]]', `${en ? 'en' : 'ru'}: «${T.yes}» — записана цель 9 (${JSON.stringify(l2)})`);
    /* своё число в поле веса — подпись уходит */
    if (!en) {
      await tick(1600); await p.click('#wv-continue');
      await p.fill('#wv-kg', '62,5');
      check(await p.evaluate(() => $('#wv-kg-from').hidden), 'вписали свой вес — подписи «как в прошлом подходе» нет');
      /* Enter в пустом поле повторов — тот же вопрос; Esc — курсор в поле */
      await p.focus('#wv-reps'); await p.keyboard.press('Enter');
      const k = await p.evaluate(() => ({ ask: !$('#wv-kg-ask').hidden, focus: document.activeElement.id }));
      await p.keyboard.press('Escape');
      const k2 = await p.evaluate(() => ({ focus: document.activeElement.id, ask: !$('#wv-kg-ask').hidden, open: $('#workout-view').open }));
      check(k.ask && k.focus === 'wv-kg-fix' && k2.focus === 'wv-reps' && !k2.ask && k2.open, `Enter в пустом поле — вопрос, Esc — обратно в поле (${JSON.stringify({ k, k2 })})`);
    }
    await p.close();
  }

  /* ---------- п. 2: двойные касания (Артём Н1, Н5): касания, процессор ×4 ---------- */
  {
    const p = await phone(360, 740, { cpu: 4 });
    for (const gap of [600, 1000]) {
      await plan(p, [{ id: 'legpress', sets: 2, reps: '10' }, { id: 'cablerow', sets: 2, reps: '10' }], {});
      await start(p);
      /* первый подход записан; последний подход жима ногами — двойное касание «Подход выполнен» */
      await p.evaluate(() => { const s = workout.queue[0], ses = todaySession(s.it.ex.id, true); ses.s[0] = [40, 10]; workoutShow(1); workoutToTitle(); $('#wv-kg').value = '40'; $('#wv-reps').value = '10'; });
      await tick(300);
      const c = await center(p, '#wv-done');
      await p.touchscreen.tap(...c); await tick(gap); await p.touchscreen.tap(...c); await tick(900);
      const r = await p.evaluate(() => ({ rest: !$('#wv-rest').hidden, active: !$('#wv-active').hidden, fix: !!workout.fix, ask: [...document.querySelectorAll('.wv-end .wv-ask')].some(x => !x.hidden), next: workout.queue[workout.next]?.it.ex.id, until: workout.restUntil > Date.now() }));
      check(r.rest && !r.active && !r.fix && !r.ask && r.next === 'cablerow' && r.until, `второе касание через ${gap} мс после последнего подхода упражнения: отдых идёт, нет «Исправления записи», «Завершить?», отдых не пропущен (${JSON.stringify(r)})`);
      await p.evaluate(() => closeWorkout());
    }
    /* «Пропустить» дважды через 600 мс — пропущено одно упражнение */
    await plan(p, [{ id: 'legpress', sets: 1, reps: '10' }, { id: 'cablerow', sets: 1, reps: '10' }, { id: 'pecdeck', sets: 1, reps: '10' }], {});
    await start(p); await tick(400);
    const sk = await center(p, '#wv-skip');
    await p.touchscreen.tap(...sk); await tick(600); await p.touchscreen.tap(...sk); await tick(900);
    const k = await p.evaluate(() => ({ skipped: workout.skipped.slice(), cur: workout.queue[workout.index].it.ex.id }));
    check(k.skipped.join() === 'legpress' && k.cur === 'cablerow', `«Пропустить» дважды через 600 мс: пропущено одно упражнение (${JSON.stringify(k)})`);
    /* вопрос о пустых повторах встаёт на место кнопки — второе касание через 600 мс его не нажимает */
    await p.evaluate(() => { $('#wv-kg').value = '40'; $('#wv-reps').value = ''; }); await tick(1700);
    const d = await center(p, '#wv-done');
    await p.touchscreen.tap(...d); await tick(600); await p.touchscreen.tap(...d); await tick(700);
    const a = await p.evaluate(() => ({ ask: !$('#wv-kg-ask').hidden, logged: !!(LOG.data.cablerow || []).some(x => x.s.some(Boolean)) }));
    check(a.ask && !a.logged, `вопрос на месте «Подход выполнен»: второе касание через 600 мс ничего не записало (${JSON.stringify(a)})`);
    await p.evaluate(() => closeWorkout());
    await p.close();
  }

  /* ---------- п. 3: «Подход выполнен» на первом экране — окна × шрифт × все упражнения каталога ---------- */
  for (const [w, h, font] of [[360, 740, 100], [390, 700, 100], [360, 640, 100], [360, 640, 200], [390, 700, 200], [360, 780, 200]]) {
    const p = await phone(w, h, { font });
    const r = await p.evaluate(async () => {
      try { if (typeof firstRunClose === 'function') firstRunClose(); } catch (e) {}
      const ids = EX.map(e => e.id), bad = [], noTitle = [], frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r())));
      let n = 0, stuck = 0, heads = new Set();
      for (let i = 0; i < ids.length; i += 12) {
        S.customs = [{ id: 'g126', name: 'Все упражнения', items: ids.slice(i, i + 12).map(id => ({ id, sets: 2, ss: false })) }]; S.custom = 'g126'; ensureCustoms(S); openCustom('g126'); LOG.data = {}; regen();
        localStorage.removeItem('podhod.workout.v3'); startWorkout();
        /* шапка как у Артёма: «23 мин в тренировке», подходов — двузначное число */
        workout.spent = 23 * 60000;
        for (let j = 0; j < workout.queue.length; j++) {
          const s = workout.queue[j]; if (s.k !== 0) continue;
          workoutShow(j); workoutTick(); workoutToTitle(); await frame();
          const H = innerHeight, o = wvViewOK(), act = [$('#wv-kg-ask'), $('#wv-done')].find(e => !e.hidden), a = act.getBoundingClientRect();
          n++; if ($('.wv-record').classList.contains('wv-stuck')) stuck++;
          heads.add(Math.round($('.wv-progress-line').getBoundingClientRect().height));
          /* и отдельно от расчёта приложения: ни одно поле на экране не заходит под кнопку (у прилипшей — и под полосу фона 8 px) */
          const band = $('.wv-record').classList.contains('wv-stuck') ? 8 : 0;
          const over = [...document.querySelectorAll('#wv-kg, #wv-reps, #wv-kg-l, #wv-reps-l, #wv-kg-r, #wv-reps-r')].filter(e => e.getClientRects().length).some(e => { const r = e.getBoundingClientRect(); return r.top < H && r.bottom > 0 && r.bottom > a.top - band + 1 && r.top < a.bottom - 1; });
          if (!(a.top >= 0 && a.bottom <= H && o.done && o.fields && !over)) bad.push(`${s.it.ex.id} ${Math.round(a.top)}–${Math.round(a.bottom)}${o.fields && !over ? '' : ' на полях'}`);
          if (!o.title) noTitle.push(s.it.ex.id);
        }
        closeWorkout();
      }
      return { n, stuck, bad, noTitle, heads: [...heads], all: ids.length };
    });
    check(r.n === r.all && !r.bad.length, `${w} × ${h}, шрифт ${font} %: «Подход выполнен» на первом экране и не на полях во всех ${r.all} упражнениях (прилипла к низу — ${r.stuck}) ${r.bad.slice(0, 6).join('; ')}`);
    /* название над кнопкой: при 100 % — всегда; при 200 % на самом низком окне — почти всегда (иначе поля под кнопкой) */
    check(font === 100 ? !r.noTitle.length : r.noTitle.length <= 5, `${w} × ${h}, шрифт ${font} %: название видно (не видно — ${r.noTitle.length}: ${r.noTitle.slice(0, 6).join(', ')})`);
    if (font === 100 && w === 360) check(r.heads.length === 1 && r.heads[0] <= 20, `${w} × ${h}: строка «N из M подходов · 23 мин» — в одну строку (${JSON.stringify(r.heads)})`);
    await p.close();
  }
  /* шапка 360 × 740: «9 из 17 подходов», «23 мин» (без «в тренировке»), «К плану ×» — в одну строку; блок у низа уходит на место
     при прокрутке; сообщение об ошибке — в блоке, кнопка видна */
  {
    const p = await phone(360, 740);
    await plan(p, Array.from({ length: 9 }, (_, i) => ({ id: ['legpress', 'cablerow', 'pecdeck', 'legcurl', 'glutekick', 'plank', 'dbrow', 'bbbench', 'squat'][i], sets: 2 })), {});
    await start(p);
    const hd = await p.evaluate(() => { for (let k = 0; k < 9; k++) { const s = workout.queue[k], ses = todaySession(s.it.ex.id, true); ses.s[s.k] = s.it.ex.kind ? [null, 30] : [20, 10]; } workout.spent = 23 * 60000; workoutShow(workoutFirstOpen(workout.queue, 8)); workoutTick(); workoutToTitle();
      const lh = e => Math.round(e.getBoundingClientRect().height);
      return { prog: $('#wv-progress-label').textContent, el: $('#wv-elapsed').textContent, elShown: $('#wv-elapsed').innerText.trim(), line: lh($('.wv-progress-line')), close: lh($('#wv-close')), ctx: $('#wv-context').textContent }; });
    check(/^9 из 1\d подходов$/.test(hd.prog) && hd.el === '23 мин в тренировке' && hd.elShown === '23 мин' && hd.line <= 20 && hd.close <= 46 && hd.ctx === 'Пт тяга',
      `360 × 740: шапка в одну строку — «${hd.prog}», «${hd.elShown}», «К плану ×»; в шапке — название своего плана (${JSON.stringify(hd)})`);
    /* у одностороннего упражнения (отведение ноги на нижнем блоке) — кнопка на экране; при прокрутке до конца блок на месте */
    await p.evaluate(() => { const i = workout.queue.findIndex(s => s.it.ex.id === 'glutekick' && !workoutValue(s)); workoutShow(i); workoutToTitle(); });
    await tick(100);
    const g = await p.evaluate(() => { const a = $('#wv-done').getBoundingClientRect(), o = wvViewOK(); const v = $('#workout-view'); v.scrollTop = v.scrollHeight; wvStuckPaint(); return { top: a.top, bottom: a.bottom, o, after: $('.wv-record').classList.contains('wv-stuck') }; });
    check(g.bottom <= 740 && g.top >= 0 && g.o.fields && !g.after, `«Отведение ноги назад на нижнем блоке», 360 × 740: «Подход выполнен» на экране; прокрутили до конца — блок на своём месте (${JSON.stringify(g)})`);
    /* сообщение об ошибке — в блоке у нижнего края: и оно, и кнопка видны */
    await p.evaluate(() => { const i = workout.queue.findIndex(s => s.it.ex.id === 'bbbench' && !workoutValue(s)); workoutShow(i); workoutToTitle(); $('#wv-kg').value = ''; $('#wv-reps').value = '8'; });
    await p.click('#wv-done'); await tick(200);
    const e = await p.evaluate(() => { const r = s => $(s).getBoundingClientRect(); return { err: $('#wv-error').textContent, e: [r('#wv-error').top, r('#wv-error').bottom], d: [r('#wv-done').top, r('#wv-done').bottom], kg: [r('#wv-kg').top, r('#wv-kg').bottom], focus: document.activeElement.id }; });
    check(e.err === 'Укажите фактический вес снаряда.' && e.e[0] >= 0 && e.d[1] <= 740 && e.kg[1] <= e.d[0] && e.focus === 'wv-kg', `ошибка «Укажите фактический вес снаряда.» — видна, кнопка на экране, поле веса над ней (${JSON.stringify(e)})`);
    await p.close();
  }

  /* ---------- п. 4: «Пропустить» — сделать позже; в конце вопрос (Артём Н5) ---------- */
  {
    const p = await phone(390, 844);
    const items = [{ id: 'legpress', sets: 2, reps: '10' }, { id: 'cablerow', sets: 1, reps: '10' }, { id: 'pecdeck', sets: 1, reps: '10' }];
    const doSet = async () => { await p.evaluate(() => { $('#wv-kg').value = '40'; $('#wv-reps').value = '10'; commitWorkout(); }); await p.evaluate(() => { if (!$('#wv-rest').hidden) { workoutRestTaken(); const n = workoutNextOpen(); if (n >= 0) workoutShow(n); } }); };
    await plan(p, items, {});
    await start(p);
    await p.evaluate(() => { workout.skipAt = 0; $('#wv-skip').click(); });
    const l = await p.evaluate(() => ({ line: $('#wv-skip-t').textContent, cur: workout.queue[workout.index].it.ex.id, prog: $('#wv-progress-label').textContent }));
    check(l.line === 'Пропущено: Жим ногами. В конце тренировки спросим, сделать ли его.' && l.cur === 'cablerow', `«Пропустить»: строка говорит, что в конце спросим (${JSON.stringify(l)})`);
    /* закрыли и открыли тренировку — пропущенное помнится */
    await p.evaluate(() => closeWorkout()); await start(p);
    await doSet(); await doSet();
    const fin = await p.evaluate(() => ({ fin: !$('#wv-finish').hidden, t: $('#wv-skip-line').hidden ? '' : $('#wv-skip-t').textContent, b: $('#wv-unskip').textContent, pain: !$('#wv-pain').hidden, say: $('#wv-say').textContent }));
    await tick(100);
    const say = await p.evaluate(() => $('#wv-say').textContent);
    check(fin.fin && fin.t === 'Пропущено: Жим ногами. Сделать сейчас?' && fin.b === 'Сделать сейчас' && fin.pain && /Пропущено: Жим ногами\. Сделать сейчас\?$/.test(say),
      `в конце — «Пропущено: Жим ногами. Сделать сейчас?» с «Сделать сейчас» и «Больно»; диктору — тоже (${JSON.stringify({ ...fin, say })})`);
    await tick(1600); await p.click('#wv-unskip');
    const back = await p.evaluate(() => ({ active: !$('#wv-active').hidden, cur: workout.queue[workout.index].it.ex.id, k: workout.queue[workout.index].k, ended: workout.ended, skipped: workout.skipped.slice() }));
    check(back.active && back.cur === 'legpress' && back.k === 0 && !back.ended && !back.skipped.length, `«Сделать сейчас» — жим ногами снова в тренировке, на экране его первый подход (${JSON.stringify(back)})`);
    await doSet(); await doSet();
    const end2 = await p.evaluate(() => ({ fin: !$('#wv-finish').hidden, line: !$('#wv-skip-line').hidden }));
    check(end2.fin && !end2.line, `жим ногами сделан — итог без вопроса (${JSON.stringify(end2)})`);
    /* закончили раньше кнопкой «Завершить тренировку» — не спрашивать */
    await p.evaluate(() => closeWorkout());
    await plan(p, items, {}); await start(p);
    await p.evaluate(() => { workout.skipAt = 0; $('#wv-skip').click(); });
    await doSet();
    await p.evaluate(() => { const b = [...document.querySelectorAll('.wv-end')].find(x => !x.hidden); b.querySelector('[data-wv-end="ask"]').click(); b.querySelector('[data-wv-end="yes"]').click(); });
    const early = await p.evaluate(() => ({ fin: !$('#wv-finish').hidden, line: !$('#wv-skip-line').hidden }));
    check(early.fin && !early.line, `«Завершить тренировку» раньше — итог без вопроса о пропущенном (${JSON.stringify(early)})`);
    await p.close();
  }

  /* ---------- п. 5: название своего плана в шапке (Руслан Н9); обычный план — цель и формат, как раньше ---------- */
  {
    const p = await phone(390, 844);
    const names = [];
    for (const [id, name] of [['pn', 'Пн присед'], ['pt', 'Пт тяга']]) {
      await p.evaluate(([id, name]) => { localStorage.removeItem('podhod.workout.v3'); if (workout && $('#workout-view').open) closeWorkout();
        S.customs = [{ id: 'pn', name: 'Пн присед', items: [{ id: 'squat', sets: 2 }] }, { id: 'pt', name: 'Пт тяга', items: [{ id: 'deadlift', sets: 2 }] }]; ensureCustoms(S); openCustom(id); LOG.data = {}; regen(); startWorkout(); }, [id, name]);
      names.push(await p.evaluate(() => $('#wv-context').textContent));
    }
    await p.evaluate(() => { closeWorkout(); localStorage.removeItem('podhod.workout.v3'); S.mode = 'single'; Object.assign(S, { goal: 'mass', format: 'classic' }); regen(); startWorkout(); });
    names.push(await p.evaluate(() => $('#wv-context').textContent));
    check(names.join('|') === 'Пн присед|Пт тяга|Масса · Классика', `шапка: свой план — его название, обычный — цель и формат (${names.join(' | ')})`);
    await p.close();
  }

  /* ---------- п. 6: блины на сторону у каждого подхода со штангой (Руслан Н3): кг, фунты, свой набор ---------- */
  {
    const p = await phone(390, 844);
    const pl = () => p.evaluate(() => ({ t: $('#wv-plates').hidden ? '' : $('#wv-plates .wv-pl-t').textContent, say: $('#wv-plates').hidden ? '' : $('#wv-plates .vh').textContent, chips: $('#wv-plates .pl') ? [...document.querySelectorAll('#wv-plates .pl')].map(e => e.textContent).join(' ') : '' }));
    await plan(p, [{ id: 'deadlift', sets: 3, reps: '5', kg: [100, 120, 140] }, { id: 'dbrow', sets: 1, reps: '10' }], {});
    await start(p);
    const s1 = await pl();
    await p.evaluate(() => { $('#wv-kg').value = '100'; $('#wv-reps').value = '5'; commitWorkout(); });
    const rest = await p.evaluate(() => ({ t: $('#wv-next-plates').hidden ? '' : $('#wv-next-plates').textContent.replace(/\s+/g, ' ') }));
    await p.evaluate(() => { workoutRestTaken(); workoutShow(workout.next); });
    const s2 = await pl();
    await p.fill('#wv-kg', '142,5');
    const typed = await pl();
    await p.evaluate(() => workoutShow(workout.queue.findIndex(s => s.it.ex.id === 'dbrow')));
    const db = await pl();
    check(s1.say === '25, 15 кг' && s2.t === 'На сторону:' && s2.say === '25, 25 кг' && s2.chips === '25 25' && typed.say === '25, 25, 10, 1,25 кг' && !db.say && /^120 кг/.test(rest.t) && /25, 25 кг/.test(rest.t),
      `блины на сторону: 100 — 25, 15; второй подход 120 — 25, 25; вписали 142,5 — 25, 25, 10, 1,25; на отдыхе — к следующему; у гантелей — нет (${JSON.stringify({ s1, s2, typed, db, rest })})`);
    /* фунты и свой набор блинов */
    await p.evaluate(() => closeWorkout());
    await plan(p, [{ id: 'deadlift', sets: 3, reps: '5' }], {}, "S.units='lb'");
    await start(p);
    await p.evaluate(() => { workoutShow(2); $('#wv-kg').value = '440'; workoutPairTotal(); });
    const lb = await pl();
    await p.evaluate(() => { closeWorkout(); S.units = 'kg'; GEAR_UNITS.kg.plates = [20, 10, 5, 2.5, 1.25]; startWorkout(); workoutShow(0); $('#wv-kg').value = '142,5'; workoutPairTotal(); });
    const own = await pl();
    check(lb.say === '45, 45, 45, 45, 10, 5, 2,5 фунта' && own.say === '20, 20, 20, 1,25 кг', `фунты: 440 — 45·45·45·45·10·5·2,5; свой набор блинов: 142,5 — 20, 20, 20, 1,25 (${JSON.stringify({ lb, own })})`);
    await p.close();
  }
}
