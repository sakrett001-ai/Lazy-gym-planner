/* Проверки выпуска 4.125, часть Б, в браузере (замечания пятого прогона: Елена Н1–Н8, Галина Ивановна Н1–Н2, Михаил Аркадьевич Н4;
   решения владельца 09.12.2026): плашка «Больно» называет упражнение, диктору — что больно и что можно сделать; «Больно → Убрать»
   посреди тренировки — то же движение пропущено, «Вернуть»; «Больно → Заменить» без замены — «Убрать из плана» там же; список
   «Убраны, потому что было больно» в параметрах — сразу; план по ссылке: отметки автора предложением, «Нет — добавить как
   «Бережно»» — нагрузка «Бережно». Вызывается из tools/ui-check.mjs: run({browser, open, check, fakeFigures, file, errors}).
   Расчёты — tools/safety-4125b.test.js. */
const b64u = s => Buffer.from(s).toString('base64url');

export default async function run({ browser, open, check, fakeFigures, file, errors }) {
  /* дом с эспандером, отметки Елены; свой план: мостик с мини-петлёй, мостик, тяга полотенца — по одному подходу */
  const workoutPage = async (items) => {
    const w = await open(390, 844);
    await w.evaluate(items => {
      S.places.find(p => p.id === 'home').equip = ['db', 'band', 'abwheel']; S.place = 'home'; ensurePlaces(S);
      S.protect = ['knees', 'kneeOp', 'lumbar', 'disc']; S.goal = 'gentle'; S.pain = null; ensureProtect(S); ensurePain(S);
      S.customs = [{ id: 'pn', name: 'Пациент', items }]; S.custom = 'pn'; ensureCustoms(S); openCustom('pn'); LOG.data = {}; regen();
    }, items);
    await w.click('#start-workout');
    await w.waitForFunction(() => $('#workout-view').open && !$('#wv-active').hidden && !!workout, null, { timeout: 15000 });
    return w;
  };
  const items3 = [{ id: 'bandbridge', sets: 1, reps: '12' }, { id: 'bridge', sets: 1, reps: '12' }, { id: 'towelrow', sets: 1, reps: '12' }];
  const skipFirst = async w => {
    await w.evaluate(() => { workout.skipAt = 0; $('#wv-skip').click(); });
    await w.waitForFunction(() => !$('#wv-pain').hidden && workout.queue[workout.index].it.ex.id === 'bridge', null, { timeout: 10000 });
  };

  /* ---------- п.2, п.3: «Больно» — плашка с названием, диктор; «Убрать» — то же движение пропущено, «Вернуть» ---------- */
  {
    const w = await workoutPage(items3);
    await skipFirst(w);
    await w.click('#wv-pain');
    await w.waitForFunction(() => /^Больно:/.test($('#wv-say').textContent), null, { timeout: 5000 }).catch(() => {});
    const a = await w.evaluate(() => ({ head: $('#wv-pain-h').textContent, swap: $('#wv-pain-swap').getAttribute('aria-label'), off: $('#wv-pain-off').getAttribute('aria-label'),
      focus: document.activeElement.id, say: $('#wv-say').textContent, live: $('#wv-say').getAttribute('aria-live') || $('#wv-say').getAttribute('role') }));
    check(a.head.startsWith('Больно: Ягодичный мостик с мини-петлёй — не продолжайте это упражнение.') && a.swap === 'Заменить: Ягодичный мостик с мини-петлёй'
      && a.off === 'Убрать из плана: Ягодичный мостик с мини-петлёй' && a.focus === 'wv-pain-swap' && a.say === 'Больно: Ягодичный мостик с мини-петлёй — не продолжайте. Заменить или убрать из плана?' && !!a.live,
      `«Больно»: плашка называет упражнение, кнопки — с названием, диктору — что больно и что можно (${JSON.stringify(a)})`);
    /* дерево доступности: имя кнопки — с названием упражнения */
    const ax = await w.locator('#wv-pain-swap').evaluate(b => b.getAttribute('aria-label'));
    check(ax === 'Заменить: Ягодичный мостик с мини-петлёй', `имя кнопки для диктора — «Заменить: …» (${ax})`);
    await w.click('#wv-pain-off');
    await w.waitForFunction(() => /Убрано из плана/.test($('#wv-say').textContent), null, { timeout: 5000 }).catch(() => {});
    const r = await w.evaluate(() => ({ cur: workout.queue[workout.index].it.ex.id, skipped: workout.skipped.slice(), same: $('#wv-same-line').hidden ? '' : $('#wv-same-t').textContent,
      focus: document.activeElement.id, say: $('#wv-say').textContent, status: $('#wv-save-status').textContent, pend: S.pain.pend.slice(),
      params: ($('#j-pain')?.textContent || '').replace(/\s+/g, ' ') }));
    check(r.cur === 'towelrow' && r.skipped.includes('bridge') && r.same === 'Пропущено и «Ягодичный мостик» — то же движение.' && r.focus === 'wv-same-back'
      && /^Убрано из плана: Ягодичный мостик с мини-петлёй\. .*Пропущено и «Ягодичный мостик» — то же движение\.$/.test(r.say) && /^Убрано из плана/.test(r.status) && r.pend.includes('bandbridge'),
      `«Больно → Убрать» посреди тренировки: мостик пропущен строкой с «Вернуть», на экране — тяга полотенца (${JSON.stringify(r)})`);
    check(/Убраны, потому что было больно:/.test(r.params) && /Ягодичный мостик с мини-петлёй/.test(r.params), `список «Убраны, потому что было больно» в параметрах — сразу, без перезагрузки (${r.params.slice(0, 160)})`);
    await w.click('#wv-same-back');
    const b = await w.evaluate(() => ({ cur: workout.queue[workout.index].it.ex.id, skipped: workout.skipped.slice(), line: $('#wv-same-line').hidden, say: $('#wv-say').textContent }));
    check(b.cur === 'bridge' && !b.skipped.includes('bridge') && b.line, `«Вернуть» у строки «Пропущено и …» — мостик снова в тренировке (${JSON.stringify(b)})`);
    await w.evaluate(() => closeWorkout());
    /* после закрытия тренировки — и мостик на одной ноге вне подбора (тяжёлый вариант того же движения) */
    check(await w.evaluate(() => painOff(EXI.bandbridge) && painOff(EXI.bridge) && painOff(EXI.glutebridge1)), 'после тренировки: мостик, мостик с мини-петлёй и мостик на одной ноге не подбираются');
    await w.close();
  }

  /* ---------- п.1, п.3: «Больно → Заменить»: замены нет — сказано, «Убрать из плана: …» в списке, диктору — для какого упражнения ---------- */
  {
    const w = await workoutPage(items3);
    await skipFirst(w);
    await w.click('#wv-pain'); await w.click('#wv-pain-swap');
    await w.waitForFunction(() => /Замен/.test($('#wv-say').textContent), null, { timeout: 5000 }).catch(() => {});
    const s = await w.evaluate(() => ({ title: $('#wv-title').textContent, list: [...document.querySelectorAll('#wv-swap-pick [data-wv-swap]')].map(b => b.dataset.wvSwap),
      rm: $('#wv-swap-pick [data-wv-pain-rm]')?.textContent || '', none: $('#wv-swap-pick .sw-none')?.textContent || '', focus: document.activeElement.dataset.wvPainRm || '', say: $('#wv-say').textContent }));
    check(s.title === 'Ягодичный мостик с мини-петлёй' && !s.list.some(id => ['bridge', 'glutebridge1', 'hipthrust'].includes(id)) && s.rm === 'Убрать из плана: Ягодичный мостик с мини-петлёй'
      && s.focus === 'bandbridge' && /^После «Больно» замены нет/.test(s.none) && s.say === 'Замены для «Ягодичный мостик с мини-петлёй» нет: уберите его из плана.',
      `«Больно → Заменить» у мостика: ни мостика на одной ноге, ни мостика; «Убрать из плана» прямо в списке, диктору — о каком упражнении (${JSON.stringify(s)})`);
    await w.click('#wv-swap-pick [data-wv-pain-rm]');
    const r = await w.evaluate(() => ({ pend: S.pain.pend.slice(), cur: workout.queue[workout.index].it.ex.id, same: !$('#wv-same-line').hidden }));
    check(r.pend.includes('bandbridge') && r.cur === 'towelrow' && r.same, `«Убрать из плана» из списка замен — отмечено, мостик пропущен, дальше тяга полотенца (${JSON.stringify(r)})`);
    await w.evaluate(() => closeWorkout()); await w.close();
  }

  /* ---------- п.6, п.4, п.5: план по ссылке — отметки автора предложением; «Нет — добавить как «Бережно»» — нагрузка «Бережно» ---------- */
  {
    const plan = { format: 'lazy-gym-planner/plans', version: 1, offer: { protect: ['knees', 'kneeOp', 'lumbar', 'disc'] },
      plans: [{ name: 'Сила', goal: 'strength', format: 'classic', level: 'adv', items: [{ id: 'rdl', sets: 4, reps: '3–5', rest: 180 }, { id: 'legpresshigh', sets: 3, reps: '6–8', rest: 120 }, { id: 'bbrow', sets: 4, reps: '3–5', rest: 180 }, { id: 'bbbench', sets: 3, reps: '6–8', rest: 120 }] }] };
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, firstRun: true });
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(String(e))); p.on('close', () => ctx.close().catch(() => {}));
    await p.goto('file://' + file + '#plan=j' + b64u(JSON.stringify(plan)));
    await p.waitForSelector('#plan-in[open]', { timeout: 30000 });
    await fakeFigures(p);
    const o = await p.evaluate(() => ({ q: $('#pi-offer-q')?.textContent || '', yes: !!$('[data-pi-offer="yes"]'), no: !!$('[data-pi-offer="no"]'), health: $('#plan-in .pi-health')?.textContent || '',
      marked: (FR.A.protect || []).length, swaps: document.querySelectorAll('#plan-in .pi-swap').length }));
    check(o.q === 'Автор плана отметил в «Что беречь»: грыжа диска (поясница), после операции на колене. Отметить и у вас?' && o.yes && o.no && o.marked === 0
      && o.health === 'Если есть ограничения по здоровью — отметьте «Здоровье» ниже.', `окно ссылки: «Автор плана отметил: … Отметить и у вас?», само не отмечено, напоминание о «Здоровье» (${JSON.stringify(o)})`);
    await p.click('[data-pi-offer="yes"]');
    const y = await p.evaluate(() => ({ marked: FR.A.protect.slice().sort(), msg: $('#pi-offer-msg').textContent, q: !!$('#pi-offer-q'), sum: $('#plan-in #fr-fs-joint')?.textContent || '',
      swaps: document.querySelectorAll('#plan-in .pi-swap').length, focus: document.activeElement.id }));
    check(y.marked.join() === 'disc,kneeOp,knees,lumbar' && /^Отмечено: грыжа диска \(поясница\), после операции на колене — ниже/.test(y.msg) && !y.q && /после операции на колене/.test(y.sum)
      && y.swaps > o.swaps && y.focus === 'pi-add', `«Да, отметить у меня» — отметки в окне, пометки «нужна замена» пересчитаны, фокус на «Добавить» (${JSON.stringify(y)})`);
    await p.click('#pi-add');
    await p.waitForSelector('#pi-goal-ask', { timeout: 5000 });
    const q = await p.evaluate(() => ({ first: $('#pi-goal-ask .goal-ask-b button:first-child').textContent, firstCls: $('#pi-goal-ask .goal-ask-b button:first-child').className,
      second: $('#pi-goal-ask .goal-ask-b button:last-child').className, focus: document.activeElement.dataset.piGoal || '' }));
    check(q.first === 'Нет — добавить как «Бережно»' && q.firstCls === 'btn' && q.second === 'btn btn-2' && q.focus === 'gentle', `вопрос о враче в окне ссылки: главная — «Нет — добавить как «Бережно»», «Да» — рамкой (${JSON.stringify(q)})`);
    await p.click('#pi-goal-ask [data-pi-goal="gentle"]');
    await p.waitForFunction(() => !document.querySelector('#plan-in[open]') && S.mode === 'custom' && !!plan && !!plan.items, null, { timeout: 15000 });
    const r = await p.evaluate(() => ({ goal: S.goal, level: S.level, reps: plan.items.map(it => it.rx.reps), rest: Math.max(...plan.items.map(it => it.rx.rest)), protect: S.protect.slice().sort(),
      eyebrow: ($('#plan .eyebrow')?.textContent || '').toLowerCase(), cards: [...document.querySelectorAll('#plan .card')].map(c => c.textContent).join(' ') }));
    check(r.goal === 'gentle' && r.level === 'beg' && r.reps.length > 0 && r.reps.every(x => x === '12–15') && r.rest <= 90 && !/3–5|6–8/.test(r.cards) && !/опытный/.test(r.eyebrow) && r.protect.includes('kneeOp'),
      `план по ссылке после «Нет»: нагрузка «Бережно» (12–15, отдых до 1,5 мин), уровень получателя, отметки — из окна (${JSON.stringify({ ...r, cards: r.cards.length })})`);
    await p.close();
  }
}
