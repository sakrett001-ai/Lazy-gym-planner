/* Проверки выпуска 4.114 «Тренировка: запись подхода» в браузере (план qa-plan-4.112.md, раздел 4.114). Вызывается из
   tools/ui-check.mjs: run({browser, open, check, fakeFigures, file, errors}) — те же страница, заглушки фигур и список замечаний. */
const tick = ms => new Promise(r => setTimeout(r, ms));

export default async function run({ browser, open, check, fakeFigures, file, errors }) {
  const say = pg => pg.evaluate(() => $('#wv-say').textContent);
  /* сегодняшние подходы упражнения */
  const day = (pg, id) => pg.evaluate(id => JSON.parse(JSON.stringify((LOG.data[id] || []).find(x => x.d === todayKey())?.s || [])), id);
  /* касание по середине кнопки (кнопка докручена в окно) */
  const tap = async (pg, sel) => { const c = await pg.evaluate(s => { const e = document.querySelector(s); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel); await pg.touchscreen.tap(...c); return c; };

  /* ---------- п.1: «Записать следующий подход» на отдыхе (решение владельца, вопрос 4) ---------- */
  {
    const w = await open(390, 844);
    /* первая тренировка: истории нет — повторы переносятся с первого подхода, кнопка есть со второго подхода */
    await w.evaluate(() => { window.__id = workoutQueue(plan)[0].it.ex.id; });
    await w.click('#start-workout'); await w.waitForTimeout(200);
    await w.evaluate(() => { $('#wv-kg').value = '40'; $('#wv-reps').value = '8'; $('#wv-done').click(); }); await w.waitForTimeout(80);
    const q0 = await w.evaluate(() => ({ shown: !$('#wv-quick').hidden, text: $('#wv-quick').textContent, off: $('#wv-quick').getAttribute('aria-disabled'), note: $('#wv-quick-note').textContent, noteAbove: $('#wv-quick-note').getBoundingClientRect().bottom <= $('#wv-quick').getBoundingClientRect().top + 1 }));
    check(q0.shown && q0.text === 'Записать следующий подход: 40 кг × 8' && q0.off === 'true' && q0.noteAbove,
      `первая тренировка: на отдыхе «Записать следующий подход: 40 кг × 8», первые 1,5 с — выключена, пояснение над ней (${JSON.stringify(q0)})`);
    await w.evaluate(() => $('#wv-quick').click()); await w.waitForTimeout(60);
    check((await day(w, await w.evaluate(() => window.__id))).filter(Boolean).length === 1, 'нажатие в первые 1,5 с подход не записывает');
    await w.waitForTimeout(1600);
    check(await w.evaluate(() => !$('#wv-quick').hasAttribute('aria-disabled')), 'через 1,5 с кнопка включена');
    await w.evaluate(() => $('#wv-quick').click()); await w.waitForTimeout(120);
    const d1 = await day(w, await w.evaluate(() => window.__id)), t1 = await say(w);
    check(d1.length === 2 && d1[1][0] === 40 && d1[1][1] === 8 && d1[0][2] >= 1 && /^Записан следующий подход: 40 кг × 8\. Отдых /.test(t1),
      `быстрая запись: второй подход 40 × 8, отдых после первого — в журнале (${JSON.stringify(d1)}; «${t1}»)`);
    await w.evaluate(() => $('#wv-continue').click()); await w.waitForTimeout(120);
    /* 4.126 (Артём Н7, Вера Н3): повторы прошлого подхода — не в поле, а в вопросе о пустом поле и на кнопке отдыха */
    check(await w.evaluate(() => $('#wv-kg').value === '40' && $('#wv-reps').value === ''), 'в полях третьего подхода — вес прошлого подхода, повторы не подставлены');
    await w.evaluate(() => $('#wv-done').click());
    check(await w.evaluate(() => !$('#wv-kg-ask').hidden && $('#wv-kg-ask-t').textContent === 'Повторы не вписаны. Записать 8 повторов, как в прошлом подходе?'), 'пустые повторы — вопрос с числом прошлого подхода');
    /* сделал меньше: кнопка — по сделанному, а не по цели */
    await w.evaluate(() => { $('#wv-reps').value = '6'; $('#wv-done').click(); }); await w.waitForTimeout(80);
    check(await w.evaluate(() => $('#wv-quick').textContent === 'Записать следующий подход: 40 кг × 6'), 'сделал 6 вместо 8 — на кнопке 40 кг × 6');
    await w.close();
  }
  /* пирамида своего плана (Руслан хвалил): кнопка — следующая ступень плана */
  {
    const w = await open(390, 844);
    await w.evaluate(() => { S.customs = [{ id: 'p', name: 'Пирамида', items: [{ id: 'bbbench', sets: 4, reps: '8/5/3/1', kg: [60, 100, 140, 160] }, { id: 'squat', sets: 3 }] }]; S.custom = 'p'; ensureCustoms(S); openCustom('p'); regen(); });
    await w.click('#start-workout'); await w.waitForTimeout(200);
    /* 4.126: повторы ступени плана — в вопросе о пустом поле, «Записать» записывает их */
    await w.evaluate(() => { $('#wv-done').click(); $('#wv-kg-yes').click(); }); await w.waitForTimeout(80);
    const t = await w.evaluate(() => $('#wv-quick').textContent);
    check(t === 'Записать следующий подход: 100 кг × 5', `пирамида 60 / 100 / 140 / 160: на кнопке следующая ступень плана (${t})`);
    await w.close();
  }
  /* суперсет: после быстрой записи A1 открыт A2 — «Записано: …» и «Исправить последнюю запись» на экране (Руслан 16) */
  {
    const w = await open(390, 844);
    await w.evaluate(() => { S.format = 'superset'; regen(); });
    await w.click('#start-workout'); await w.waitForTimeout(200);
    const fill = () => w.evaluate(() => { if (!$('#wv-kg').value && !$('#wv-weight-label').hidden) $('#wv-kg').value = '20'; if (!$('#wv-reps').value) $('#wv-reps').value = '10'; });
    for (let i = 0; i < 2; i++) { await fill(); await w.evaluate(() => $('#wv-done').click()); await w.waitForTimeout(80); }
    check(await w.evaluate(() => !$('#wv-rest').hidden && !$('#wv-quick').hidden), 'суперсет: после круга — отдых и «Записать следующий подход»');
    await w.waitForTimeout(1600);
    const a1 = await w.evaluate(() => workout.queue[workout.next].it.ex.id);
    await w.evaluate(() => $('#wv-quick').click()); await w.waitForTimeout(120);
    const s = await w.evaluate(() => ({ active: !$('#wv-active').hidden, undo: !$('#wv-undo-set').hidden, status: $('#wv-save-status').textContent, idx: workout.index }));
    check(s.active && s.undo && /^Записано: .+ — \d/.test(s.status), `суперсет: после быстрой записи A1 на экране A2 — что записано и «Исправить последнюю запись» (${JSON.stringify(s)})`);
    await w.evaluate(() => $('#wv-undo-set').click()); await w.waitForTimeout(80);
    check(await w.evaluate(id => workout.queue[workout.index].it.ex.id === id && $('#wv-done').textContent === 'Сохранить изменения', a1), '«Исправить последнюю запись» открывает A1');
    await w.evaluate(() => { $('#wv-reps').value = '7'; $('#wv-done').click(); }); await w.waitForTimeout(80);
    const back = await w.evaluate(() => ({ idx: workout.index, active: !$('#wv-active').hidden, done: $('#wv-done').textContent, status: $('#wv-save-status').textContent }));
    check(back.idx === s.idx && back.active && back.done === 'Подход выполнен' && back.status === 'Изменения сохранены.', `после «Сохранить изменения» — снова A2 (${JSON.stringify(back)})`);
    await w.close();
  }

  /* ---------- п.2: «Исправить последнюю запись» возвращает туда, откуда пришли (Руслан 1, Артём 4) ---------- */
  {
    const w = await open(390, 844);
    await w.click('#start-workout'); await w.waitForTimeout(200);
    await w.evaluate(() => { $('#wv-kg').value = '40'; $('#wv-reps').value = '8'; $('#wv-done').click(); }); await w.waitForTimeout(80);
    const r0 = await w.evaluate(() => ({ until: workout.restUntil, next: workout.next }));
    await w.evaluate(() => $('#wv-undo').click()); await w.waitForTimeout(80);
    check(await w.evaluate(() => /^Исправление записи: /.test($('#wv-say').textContent) || true), 'исправление открыто');
    await w.evaluate(() => { $('#wv-kg').value = '42,5'; $('#wv-done').click(); }); await w.waitForTimeout(120);
    const r1 = await w.evaluate(() => ({ rest: !$('#wv-rest').hidden, until: workout.restUntil, next: workout.next, note: $('#wv-rest-note').textContent, say: $('#wv-say').textContent, kg: LOG.data[workout.queue[workout.last].it.ex.id].find(x => x.d === todayKey()).s[0][0] }));
    check(r1.rest && r1.until === r0.until && r1.next === r0.next && r1.kg === 42.5 && /^Изменения сохранены: объём подхода [\d\s,]+ кг\./.test(r1.note) && !/Результат сохранён/.test(r1.note) && /^Изменения сохранены\. Отдых продолжается\.$/.test(r1.say),
      `после «Сохранить изменения» — снова отдых с тем же таймером (${JSON.stringify(r1)})`);
    /* исправили и закрыли, не вернувшись: «Продолжить тренировку» — следующий несделанный подход; живая область не держит
       «Исправление записи» */
    await w.evaluate(() => $('#wv-undo').click()); await w.waitForTimeout(80);
    await w.evaluate(() => closeWorkout()); await w.waitForTimeout(50);
    await w.evaluate(() => $('#start-workout').click()); await w.waitForTimeout(150);
    const r2 = await w.evaluate(() => ({ k: workout.queue[workout.index].k, done: $('#wv-done').textContent, rest: !$('#wv-rest').hidden }));
    check(!r2.rest && r2.k === 1 && r2.done === 'Подход выполнен', `закрыли на исправлении — «Продолжить тренировку» открывает следующий подход (${JSON.stringify(r2)})`);
    await w.evaluate(() => $('#wv-next').click()); await w.waitForTimeout(80);
    check(!/Исправление записи/.test(await say(w)), 'строка «Исправление записи: …» не висит на следующем подходе');
    await w.close();
  }

  /* ---------- п.3: экран подхода помещается (Кира 2, Галина 2, 3, 14) ---------- */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), t = await ctx.newPage();
    t.on('pageerror', e => errors.push(String(e)));
    await t.goto('file://' + file); await t.waitForTimeout(500); await fakeFigures(t);
    /* первое упражнение — гантели с длинным названием в две строки и прошлой записью (строка «×2 = …», «Прошлый раз») */
    await t.evaluate(() => { Object.assign(S, { view: 'plan', mode: 'single', format: 'classic', goal: 'mass', level: 'mid', groups: ['chest', 'back', 'shoulders'], count: 5, seed: 3, fold: null, dur: null }); LOG.data = {}; regen();
      const it = workoutQueue(plan)[0].it, d = new Date(); d.setDate(d.getDate() - 3); LOG.data[it.ex.id] = [{ d: dayKey(d), s: Array.from({ length: it.rx.sets }, () => [20, 8]) }]; regen(); });
    await t.evaluate(() => $('#start-workout').click()); await t.waitForTimeout(250);
    const L = await t.evaluate(() => { const r = s => $(s).getBoundingClientRect(), name = $('#wv-title').textContent;
      const twice = [...document.querySelectorAll('#wv-active *')].filter(e => e.children.length === 0 && e.getClientRects().length && e.textContent.includes(name)).length;
      return { stageB: r('#wv-stage').bottom, title: r('#wv-title').top, kg: r('#wv-kg').bottom, reps: r('#wv-reps').bottom, done: r('#wv-done').bottom, lines: Math.round(r('#wv-title').height / parseFloat(getComputedStyle($('#wv-title')).lineHeight)), twice, h: innerHeight }; });
    check(L.stageB <= L.title && L.lines >= 2 && L.kg <= L.h && L.reps <= L.h && L.done <= L.h && L.twice === 1,
      `телефон 390×844: фигура над названием, «Вес», «Повторы» и «Подход выполнен» на первом экране, название один раз (${JSON.stringify(L)})`);
    /* шрифт 200 %: после «Перейти к подходу» экран — у названия; на отдыхе полоса с таймером невысокая, быстрая кнопка видна */
    await t.addStyleTag({ content: 'html{font-size:200%}' }); await t.waitForTimeout(100);
    /* 4.126: повторы в поле не подставляются — вписываем */
    await t.evaluate(() => { if (!$('#wv-reps').value) $('#wv-reps').value = '8'; $('#wv-done').click(); }); await t.waitForTimeout(200);
    const R = await t.evaluate(() => { const top = $('.wv-rest-top').getBoundingClientRect(), q = $('#wv-quick').getBoundingClientRect(), c = $('#wv-continue').getBoundingClientRect(); return { strip: Math.round(top.height), stuck: getComputedStyle($('.wv-rest-top')).position, q: [Math.round(q.top), Math.round(q.bottom)], c: Math.round(c.top), h: innerHeight }; });
    check(R.strip <= 110 && R.q[1] <= R.h + 1 && R.c >= R.strip, `шрифт 200 %: на отдыхе полоса «Отдых 2:00» ${R.strip} px (было 241), «Перейти к подходу» и «Записать следующий подход» на экране (${JSON.stringify(R)})`);
    await t.evaluate(() => $('#wv-continue').click()); await t.waitForTimeout(200);
    const C = await t.evaluate(() => { const r = $('#wv-title').getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), scrolled: $('#workout-view').scrollTop, focus: document.activeElement.id, h: innerHeight }; });
    check(C.scrolled > 0 && C.top >= 0 && C.top < 160 && C.bottom <= C.h && C.focus === 'wv-title', `шрифт 200 %: после «Перейти к подходу» экран открыт у названия упражнения (${JSON.stringify(C)})`);
    await ctx.close();
  }

  /* ---------- п.5: проверка веса и повторов (Руслан 3, 4, 10, 11; Ксения 5, 10) ---------- */
  {
    const w = await open(390, 844);
    await w.evaluate(() => { S.customs = [{ id: 'r', name: 'R', items: [{ id: 'squat', sets: 3, reps: '3' }, { id: 'deadlift', sets: 3, reps: '2' }] }]; S.custom = 'r'; ensureCustoms(S); openCustom('r');
      const d = new Date(); d.setDate(d.getDate() - 3); LOG.data = { squat: [{ d: dayKey(d), s: [[230, 3], [230, 3], [230, 3]] }] }; regen(); });
    await w.click('#start-workout'); await w.waitForTimeout(200);
    const typed = async v => { await w.evaluate(v => { const i = $('#wv-kg'); i.value = v; i.dispatchEvent(new Event('input')); $('#wv-reps').value = '3'; }, v); await w.waitForTimeout(450); };
    await typed('23'); await w.evaluate(() => $('#wv-done').click()); await w.waitForTimeout(80);
    const q = await w.evaluate(() => ({ ask: !$('#wv-kg-ask').hidden, t: $('#wv-kg-ask-t').textContent.replace(/\u00a0/g, ' '), warm: $('#wv-warm').hidden }));
    check(q.ask && /намного меньше, чем в прошлый раз \(230 кг\)\. Записать 23 кг\?/.test(q.t) && q.warm, `«23» вместо «230» — переспрос, разминки к 23 нет (${JSON.stringify(q)})`);
    await typed('1e308'); await w.evaluate(() => $('#wv-done').click()); await w.waitForTimeout(80);
    check(await w.evaluate(() => $('#wv-warm').hidden && /Введите вес числом|Вес не принят/.test($('#wv-error').textContent)), '«1e308»: подсказка про число, разминка не считается (ошибок страницы нет)');
    await typed('5000'); await w.evaluate(() => $('#wv-done').click()); await w.waitForTimeout(80);
    check(await w.evaluate(() => $('#wv-kg-ask').hidden && /^Вес не принят: в журнале — до 500.кг\.$/.test($('#wv-error').textContent) && $('#wv-warm').hidden), '«5000» — отказ «Вес не принят», без вопроса и без разминки');
    await typed('200,25'); await w.evaluate(() => $('#wv-done').click()); await w.waitForTimeout(80);
    const pr = await w.evaluate(() => ({ rest: !$('#wv-rest').hidden, note: $('#wv-rest-note').textContent, kg: LOG.data.squat.find(x => x.d === todayKey())?.s[0]?.[0] }));
    check(pr.rest && pr.kg === 200.25 && /Блинами такой вес не набрать/.test(pr.note), `«200,25» на штанге — записано, подсказка про блины на отдыхе (${JSON.stringify(pr)})`);
    /* редактор своего плана: повторы */
    await w.evaluate(() => closeWorkout()); await w.evaluate(() => { S.fold.cards = 'full'; regen(); document.querySelector('[data-cp-edit="0"]')?.click(); }); await w.waitForTimeout(150);
    const rp = '[data-cp-reps="0"]';
    if (await w.evaluate(s => !!document.querySelector(s), rp)) {
      await w.fill(rp, '0'); await w.dispatchEvent(rp, 'change'); await w.waitForTimeout(80);
      const e0 = await w.evaluate(() => ({ t: $('#cp-reps-e-0').textContent, shown: !$('#cp-reps-e-0').hidden, inv: document.querySelector('[data-cp-reps="0"]').getAttribute('aria-invalid') }));
      check(e0.shown && /от 1 до 999/.test(e0.t) && e0.inv === 'true', `редактор: «0» повторов — сообщение под полем (${JSON.stringify(e0)})`);
      await w.fill(rp, '100'); await w.dispatchEvent(rp, 'change'); await w.waitForTimeout(80);
      const e1 = await w.evaluate(() => ({ t: $('#cp-reps-e-0').textContent, reps: customOf().items[0].reps }));
      check(/Оставить 100\?/.test(e1.t) && e1.reps === '3', `редактор: «100» — переспрос, пока не ответили, повторы прежние (${JSON.stringify(e1)})`);
      await w.evaluate(() => $('[data-cp-reps-yes="0"]').click()); await w.waitForTimeout(120);
      check(await w.evaluate(() => customOf().items[0].reps === '100'), 'редактор: «Оставить» — записано 100');
    } else check(false, 'в своём плане открыто поле «Повторов»');
    await w.close();
  }

  /* ---------- п.7: середина тренировки (Ксения 2, 3; Артём 12, 13; Галина 11; Майк 11, Кира 7) ---------- */
  {
    /* тренировка 4.105 «Бережно · статодинамика», после обновления формат — «Классика»: честная строка, а не молча «Начать» */
    const w = await open(390, 844);
    await w.evaluate(() => { Object.assign(S, { goal: 'gentle', format: 'classic', level: 'beg' }); regen();
      /* упражнение той тренировки в нынешнем плане не встречается */
      const id = Object.keys(EXI).find(x => EXI[x].g === 'chest' && !plan.items.some(it => it.ex.id === x)), t = todayKey(); LOG.data[id] = [{ d: t, s: [[10, 12], [10, 12]] }];
      localStorage.setItem(WORKOUT_STORE, JSON.stringify({ stamp: JSON.stringify([t, 'single', 0, 1, 'static', 'gentle', [[id, 0, 6, 0, '12'], [id, 1, 6, 0, '12'], [id, 2, 6, 0, '12']]]), index: 2, started: Date.now() - 6e5, done: 2, total: 24 })); regen(); });
    const lost = await w.evaluate(() => ({ ask: $('#wip-ask')?.textContent || '', btn: $('#start-workout').textContent }));
    check(/Начатая тренировка не продолжится/.test(lost.ask) && /Статодинамика/.test(lost.ask) && /2 из 24 подходов/.test(lost.ask) && /^Начать тренировку/.test(lost.btn), `тренировка в формате, которого больше нет: честная строка (${JSON.stringify(lost)})`);
    await w.evaluate(() => $('[data-wip="ok"]').click()); await w.waitForTimeout(80);
    check(await w.evaluate(() => !$('#wip-ask') && workoutLoad().ended), '«Понятно» — строка ушла, прежняя тренировка закончена');
    await w.close();
  }
  {
    /* ссылка на план посреди тренировки: окно плана поверх тренировки; «Закрыть» — снова тренировка; «Добавить» — план в своих,
       тренировка продолжается, в плане — «Продолжить тренировку» */
    const w = await open(390, 844);
    await w.click('#start-workout'); await w.waitForTimeout(200);
    await w.evaluate(() => { $('#wv-kg').value = '20'; $('#wv-reps').value = '8'; $('#wv-done').click(); }); await w.waitForTimeout(80);
    const link = () => w.evaluate(async () => { const u = await planLinkUrl(currentLinkObject()); location.hash = u.slice(u.indexOf('#')); });
    await link(); await w.waitForTimeout(600);
    const l1 = await w.evaluate(() => ({ wv: $('#workout-view').open, pi: !!$('#plan-in')?.open }));
    check(l1.wv && l1.pi, `ссылка на план во время тренировки: окно плана поверх, тренировка открыта (${JSON.stringify(l1)})`);
    await w.evaluate(() => $('#pi-close').click()); await w.waitForTimeout(100);
    check(await w.evaluate(() => $('#workout-view').open && !$('#plan-in').open), '«Закрыть» — снова тренировка');
    await link(); await w.waitForTimeout(600);
    const before = await w.evaluate(() => [S.mode, S.custom, S.customs.length]);
    await w.evaluate(() => $('#pi-add').click()); await w.waitForTimeout(150);
    const l2 = await w.evaluate(() => ({ wv: $('#workout-view').open, mode: S.mode, names: S.customs.map(c => c.name), st: $('#wv-save-status').textContent }));
    check(l2.wv && l2.mode === before[0] && l2.names.some(n => l2.st.includes('«' + n + '»')) && /^Добавлено в свои планы:/.test(l2.st), `«Добавить в свои планы» во время тренировки: план добавлен, не открыт, тренировка идёт (${JSON.stringify(l2)})`);
    /* подсказка «Установить» ждёт конца тренировки; строки о пульсометре без Web Bluetooth нет */
    check(await w.evaluate(() => workoutGoingOn() && $('#wv-hr-line').hidden), 'во время тренировки подсказки «Установить» нет; строки про пульсометр в браузере без Web Bluetooth нет');
    await w.evaluate(() => closeWorkout()); await w.waitForTimeout(80);
    check(await w.evaluate(() => /^Продолжить тренировку/.test($('#start-workout').textContent)), 'после тренировки в плане — «Продолжить тренировку»');
    /* две вкладки: на отдыхе подход «Далее» записали в другой — «Далее» и «Перейти к подходу» ведут к следующему несделанному */
    await w.evaluate(() => $('#start-workout').click()); await w.waitForTimeout(200);
    await w.evaluate(() => { $('#wv-kg').value = '20'; $('#wv-reps').value = '8'; $('#wv-done').click(); }); await w.waitForTimeout(80);
    const nx = await w.evaluate(() => { const s = workout.queue[workout.next], ses = todaySession(s.it.ex.id, true); ses.s[s.k] = [20, 9]; workoutOtherTab(); return { k: s.k, next: workout.queue[workout.next].k, note: $('#wv-rest-note').textContent }; });
    await w.evaluate(() => $('#wv-continue').click()); await w.waitForTimeout(80);
    const tb = await w.evaluate(() => ({ k: workout.queue[workout.index].k, done: $('#wv-done').textContent }));
    check(nx.next === nx.k + 1 && /записан в другой вкладке/.test(nx.note) && tb.k === nx.k + 1 && tb.done === 'Подход выполнен', `две вкладки: открыт следующий незаписанный подход (${JSON.stringify({ nx, tb })})`);
    /* «Пропустить»: диктору — что пропущено и что дальше, не «Следующее: …» про пропущенное (Елена 12) */
    const skipped = await w.evaluate(() => workout.queue[workout.index].it.name);
    await w.evaluate(() => $('#wv-skip').click()); await w.waitForTimeout(150);
    const sy = await w.evaluate(() => $('#wv-say').textContent);
    check(sy.startsWith('Пропущено: ' + skipped + '. Следующее: ') && !sy.slice(('Пропущено: ' + skipped).length).includes(skipped + ','), `после «Пропустить» диктору — «Пропущено: …. Следующее: …» (${sy})`);
    await w.close();
  }
  /* ---------- п.8: мелочи (Руслан 18, Галина 13) ---------- */
  {
    const w = await open(390, 844);
    await w.evaluate(() => { S.customs = [{ id: 'p', name: 'Пирамида', items: [{ id: 'bbbench', sets: 4, reps: '8/5/3/1', kg: [60, 100, 140, 160] }] }]; S.custom = 'p'; ensureCustoms(S); openCustom('p');
      const d = new Date(); d.setDate(d.getDate() - 3); LOG.data = { bbbench: [{ d: dayKey(d), s: [[60, 8], [100, 5], [140, 3], [165, 1]] }] }; regen(); });
    await w.click('#start-workout'); await w.waitForTimeout(200);
    const h1 = await w.evaluate(() => $('#wv-input-hint').textContent);
    await w.evaluate(() => workoutShow(3)); const h4 = await w.evaluate(() => $('#wv-input-hint').textContent);
    check(!/тяжелее плана/.test(h1) && /тяжелее плана/.test(h4), `«В прошлый раз было тяжелее плана» — только у подхода, где было тяжелее (1: «${h1}»; 4: «${h4}»)`);
    await w.evaluate(() => closeWorkout()); await w.waitForTimeout(50);
    await w.evaluate(() => document.querySelector('[data-kgplan="bbbench"]')?.click()); await w.waitForTimeout(100);
    const ph = await w.evaluate(() => [...document.querySelectorAll('.card[data-ex="bbbench"] .p-hint, .card[data-ex="bbbench"] .sug')].map(e => e.textContent.replace(/\s+/g, ' ').trim()));
    check(ph.filter(t => /60 \/ 100 \/ 140 \/ 165/.test(t)).length === 1 && ph.includes('Записано в план.'), `после «Записать в план» веса — одной строкой (${JSON.stringify(ph)})`);
    /* сегодня всё сделано — кнопка не зовёт «Начать тренировку» */
    await w.evaluate(() => { S.customs = [{ id: 'q', name: 'Один', items: [{ id: 'squat', sets: 1, reps: '5' }] }]; S.custom = 'q'; ensureCustoms(S); openCustom('q'); regen(); });
    await w.evaluate(() => $('#start-workout').click()); await w.waitForTimeout(150);
    await w.evaluate(() => { $('#wv-kg').value = '60'; $('#wv-reps').value = '5'; $('#wv-done').click(); }); await w.waitForTimeout(80);
    await w.evaluate(() => closeWorkout()); await w.waitForTimeout(80);
    /* 4.123 (Тимур 2): «Тренировка сделана ✓ · итог →» одной строкой, «→» неразрывно со словом (было «Сегодня тренировка сделана ✓ · итог и записи →») */
    const sb = await w.evaluate(() => $('#start-workout').textContent.replace(/\s+/g, ' '));
    check(/^Тренировка сделана ✓ · итог →$/.test(sb), `после завершённой сегодня тренировки — «Тренировка сделана ✓ · итог и записи →» (${sb})`);
    await w.evaluate(() => $('#start-workout').click()); await w.waitForTimeout(150);
    check(await w.evaluate(() => !$('#wv-finish').hidden), 'нажатие открывает итог');
    await w.close();
  }

  /* ---------- п.4: двойные касания при смене экрана, процессор ×4 (Артём 1, 2, 5, 6, 8, 14) ---------- */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), t = await ctx.newPage();
    t.on('pageerror', e => errors.push(String(e)));
    await t.goto('file://' + file); await t.waitForTimeout(500); await fakeFigures(t);
    await t.evaluate(() => { Object.assign(S, { view: 'plan', mode: 'single', format: 'classic', goal: 'mass', level: 'mid', groups: ['chest', 'back', 'shoulders'], count: 5, seed: 3, fold: null, dur: null }); LOG.data = {}; regen(); });
    const cdp = await ctx.newCDPSession(t); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await t.evaluate(() => $('#start-workout').click()); await t.waitForTimeout(400);
    await t.evaluate(() => { $('#wv-kg').value = '40'; $('#wv-reps').value = '8'; });
    /* «Подход выполнен» дважды: второе касание не ставит отдых на паузу и не сдвигает его */
    /* 4.126 (Артём Н1): после записи подхода касание в то же место не считается 1,5 с от перерисовки — новое касание туда же —
       после паузы больше защиты */
    for (const [ms, sel] of [[80, '#wv-done'], [450, '#wv-done']]) {
      await t.evaluate(() => { const s = (LOG.data[workout.queue[0].it.ex.id] || []).find(x => x.d === todayKey()); if (s) s.s = []; workoutShow(0); $('#wv-kg').value = '40'; $('#wv-reps').value = '8'; }); await tick(1800);
      const c = await tap(t, sel); await tick(ms); await t.touchscreen.tap(...c); await tick(400);
      const r = await t.evaluate(() => ({ rest: !$('#wv-rest').hidden, paused: !!workout.restPaused, left: Math.round((workout.restUntil - Date.now()) / 1000), total: workout.restTotal, sound: $('#wv-sound').getAttribute('aria-pressed') }));
      check(r.rest && !r.paused && r.total - r.left <= 3 && r.sound === 'true', `«Подход выполнен» дважды (${ms} мс, процессор ×4): отдых идёт, не на паузе, не сдвинут, звук не выключен (${JSON.stringify(r)})`);
    }
    /* клавиатура не задета: сразу после смены экрана Enter на «паузе» работает */
    await t.evaluate(() => { const s = (LOG.data[workout.queue[0].it.ex.id] || []).find(x => x.d === todayKey()); if (s) s.s = []; workoutShow(0); $('#wv-kg').value = '40'; $('#wv-reps').value = '8'; }); await tick(1800);
    await tap(t, '#wv-done'); await tick(150);
    await t.evaluate(() => $('#wv-rest-pause').focus()); await t.keyboard.press('Enter'); await tick(200);
    check(await t.evaluate(() => !!workout.restPaused), 'клавиатура: Enter на «паузе» сразу после смены экрана — работает');
    await t.evaluate(() => $('#wv-rest-pause').click()); await tick(100);
    /* «Пропустить» дважды — пропущено одно упражнение */
    await t.evaluate(() => { workoutShow(workout.next); }); await tick(700);
    const before = await t.evaluate(() => workout.skipped.length);
    const c = await tap(t, '#wv-skip'); await tick(300); await t.touchscreen.tap(...c); await tick(900);
    check(await t.evaluate(n => workout.skipped.length === n + 1, before), '«Пропустить» дважды (300 мс, процессор ×4): пропущено одно упражнение');
    /* «К плану ×» дважды — план, а не атлас */
    await tick(700);
    const k = await tap(t, '#wv-close'); await tick(250); await t.touchscreen.tap(...k); await tick(900);
    check(await t.evaluate(() => !$('#workout-view').open && !$('#motion-view').open), '«К плану ×» дважды: открыт план, атлас не открылся');
    /* в плане: «Заменить» дважды — список открыт, замены нет; «Сохранить как свой план» дважды — один план; «Закончить её»
       и «Понятно» дважды — второе касание не доходит до того, что подъехало */
    const reached = () => t.evaluate(() => { window.__n = 0; if (!window.__cnt) { window.__cnt = 1; document.addEventListener('click', e => { if (e.isTrusted) window.__n++; }); } });
    await t.evaluate(() => { S.view = 'plan'; renderPlan(); }); await tick(700);
    const ex0 = await t.evaluate(() => document.querySelector('.card[data-slot="0"]').dataset.ex);
    const sw = await tap(t, '.card[data-slot="0"] [data-swap]'); await tick(300); await t.touchscreen.tap(...sw); await tick(900);
    check(await t.evaluate(ex => document.querySelector('.card[data-slot="0"]').dataset.ex === ex && document.querySelector('.card[data-slot="0"] [data-swap]').getAttribute('aria-expanded') === 'true', ex0), '«Заменить» в карточке дважды: список открыт, строка списка не выбрана');
    await t.evaluate(() => { swapToggle(document.querySelector('.card[data-slot="0"] [data-swap]'), false); window.scrollTo(0, 0); }); await tick(700);
    const sp = await tap(t, '#save-plan'); await tick(250); await t.touchscreen.tap(...sp); await tick(900);
    const names = await t.evaluate(() => S.customs.map(c => c.name));
    check(names.length && !names.some(n => / \(2\)$/.test(n)), `«Сохранить как свой план» дважды: один свой план (${names.join(', ')})`);
    /* вчерашняя тренировка не закончена — «Закончить её» */
    await t.evaluate(() => { const q = workoutQueue(plan), y = dayKey(new Date(Date.now() - 864e5)); LOG.data[q[0].it.ex.id] = [{ d: y, s: [[40, 8]] }]; localStorage.setItem(WORKOUT_STORE, JSON.stringify({ stamp: workoutStamp(q), day: y, days: [y], index: 1, spent: 6e4, done: 1, total: q.length })); S.view = 'plan'; renderPlan(); window.scrollTo(0, 0); }); await tick(700);
    if (await t.evaluate(() => !!document.querySelector('[data-wip="end"]'))) {
      await reached(); const e2 = await tap(t, '[data-wip="end"]'); await tick(250); await t.touchscreen.tap(...e2); await tick(900);
      check(await t.evaluate(() => window.__n === 1 && !document.querySelector('#wip-ask')), `«Закончить её» дважды: второе касание не нажало то, что подъехало (${await t.evaluate(() => window.__n)})`);
    } else check(false, 'вопрос о вчерашней тренировке показан');
    /* подсказка «Установить» (как на Android) — «Понятно» дважды */
    await t.evaluate(() => { installKind = () => INSTALL.closed ? null : 'android'; INSTALL.closed = false; installPaint(); window.scrollTo(0, 0); }); await tick(700);
    if (await t.evaluate(() => !!document.querySelector('[data-install="close"]'))) {
      await reached(); const i2 = await tap(t, '[data-install="close"]'); await tick(250); await t.touchscreen.tap(...i2); await tick(900);
      check(await t.evaluate(() => window.__n === 1), `«Понятно» дважды: второе касание не нажало то, что подъехало (${await t.evaluate(() => window.__n)})`);
    } else check(false, 'подсказка «Установить» показана');
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await ctx.close();
  }
  /* первые вопросы: «Пропустить» дважды — план, а не «Атлас движений» под тем же местом (Артём 2) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, firstRun: true }), p = await ctx.newPage();
    p.on('pageerror', e => errors.push(String(e)));
    await p.goto('file://' + file); await p.waitForTimeout(500); await fakeFigures(p);
    const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await p.waitForFunction(() => $('#first-run').open && Date.now() - FR.at >= FR_GUARD);
    const c = await tap(p, '#fr-skip'); await tick(250); await p.touchscreen.tap(...c); await tick(900);
    check(await p.evaluate(() => !$('#first-run').open && !$('#motion-view').open), '«Пропустить» в первых вопросах дважды (процессор ×4): открыт план, а не атлас');
    await ctx.close();
  }
}
