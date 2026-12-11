/* Проверки выпуска 4.119, часть А «Здоровье» в браузере (план qa-plan-4.118.md, раздел 4.119; решения владельца 03.12.2026 —
   вопросы 2, 3, 4). Вызывается из tools/ui-check.mjs: run({browser, open, check, fakeFigures, file, errors}).
   Подбор и тексты без браузера — tools/health-4119.test.js. */
const tick = ms => new Promise(r => setTimeout(r, ms));
const b64u = s => Buffer.from(s).toString('base64url');

export default async function run({ browser, open, check, fakeFigures, file, errors }) {
  /* ---------- п.3: «Пропустить» на последнем упражнении — та же строка «Пропущено: … Вернуть / Больно» (Елена 1) ---------- */
  const lastSkip = async () => {
    const w = await open(390, 844);
    await w.evaluate(() => { S.customs = [{ id: 'ls', name: 'Два', items: [{ id: 'dbbench', sets: 1, reps: '10' }, { id: 'bridge', sets: 1, reps: '12' }] }]; S.custom = 'ls'; ensureCustoms(S); openCustom('ls'); LOG.data = {}; regen(); });
    await w.click('#start-workout'); await tick(300);
    await w.evaluate(() => { $('#wv-kg').value = '20'; $('#wv-reps').value = '10'; $('#wv-done').click(); }); await tick(150);
    await w.evaluate(() => $('#wv-continue').click()); await tick(700);
    const name = await w.evaluate(() => workout.queue[workout.index].it.name);
    await w.evaluate(() => { workout.skipAt = 0; $('#wv-skip').click(); }); await tick(400);
    /* итог тяжелее обычного шага (картинка «Поделиться итогом»): объявление диктору приходит позже — ждём его */
    await w.waitForFunction(() => $('#wv-say').textContent.length > 0, null, { timeout: 10000 }).catch(() => {});
    return { w, name };
  };
  {
    const { w, name } = await lastSkip();
    const s = await w.evaluate(() => ({ fin: !$('#wv-finish').hidden, act: !$('#wv-active').hidden, inFin: !!$('#wv-finish #wv-skip-line'), line: $('#wv-skip-line').hidden ? '' : $('#wv-skip-t').textContent,
      pain: !$('#wv-pain').hidden, focus: document.activeElement.id, say: $('#wv-say').textContent, ended: workout.ended, un: $('#wv-unskip').textContent,
      above: $('#wv-skip-line').compareDocumentPosition($('#wv-summary')) & Node.DOCUMENT_POSITION_FOLLOWING }));
    /* 4.126 (Артём Н5): «Пропустить» — сделать позже: та же строка с вопросом «Сделать сейчас?», «Вернуть» называется «Сделать сейчас» */
    check(s.fin && !s.act && s.ended && s.inFin && s.line === `Пропущено: ${name}. Сделать сейчас?` && s.un === 'Сделать сейчас' && s.pain && s.focus === 'wv-unskip' && !!s.above,
      `«Пропустить» на последнем упражнении: итог, над списком — «Пропущено: … Вернуть / Больно», фокус на «Вернуть» (${JSON.stringify(s)})`);
    check(s.say.startsWith(`Пропущено: ${name}. Тренировка завершена. Выполнено 1 подход`), `диктору — как у остальных: «Пропущено: …», затем итог (${s.say})`);
    await w.click('#wv-pain'); await tick(150);
    const pb = await w.evaluate(() => ({ open: !$('#wv-pain-box').hidden, inFin: !!$('#wv-finish #wv-pain-box'), focus: document.activeElement.id, shown: $('#wv-pain-box').checkVisibility() }));
    check(pb.open && pb.inFin && pb.shown && pb.focus === 'wv-pain-swap', `«Больно» на итоге: выбор «Заменить» / «Убрать из плана» (${JSON.stringify(pb)})`);
    await w.click('#wv-pain-off'); await tick(150);
    const po = await w.evaluate(() => ({ pend: S.pain.pend.includes('bridge'), log: S.pain.log.some(x => x.id === 'bridge' && x.how === 'removed'), line: $('#wv-skip-t').textContent, focus: document.activeElement.id, pain: $('#wv-pain').hidden }));
    check(po.pend && po.log && /^Убрано из плана: Ягодичный мостик\. Само оно не вернётся/.test(po.line) && /То же движение тоже не подбирается: Ягодичный мостик с мини-петлёй\./.test(po.line) && po.pain && po.focus === 'wv-finish-close',
      `«Убрать из плана» на итоге: отмечено, сказано и про мостик с мини-петлёй, фокус на «Вернуться к плану» (${JSON.stringify(po)})`);
    /* закрыли тренировку — мостика и мостика с мини-петлёй в подборе нет */
    await w.click('#wv-finish-close'); await tick(300);
    /* 4.125 (решение владельца 09.12.2026): и мостик на одной ноге — тяжёлый вариант того же движения; другие упражнения на ягодицы — как раньше */
    check(await w.evaluate(() => painOff(EXI.bridge) && painOff(EXI.bandbridge) && painOff(EXI.glutebridge1) && !painOff(EXI.bandabduct)), '«больно» на мостике — после тренировки не подбираются мостик, мостик с мини-петлёй и мостик на одной ноге');
    await w.close();
  }
  {
    /* «Вернуть» на итоге — снова в тренировке, строка на своём месте */
    const { w, name } = await lastSkip();
    await w.click('#wv-unskip'); await tick(200);
    const u = await w.evaluate(() => ({ act: !$('#wv-active').hidden, fin: !$('#wv-finish').hidden, cur: workout.queue[workout.index].it.name, home: !!$('#wv-active #wv-skip-line') && !!$('#wv-active #wv-pain-box'), ended: workout.ended, skip: !$('#wv-skip').hidden }));
    check(u.act && !u.fin && u.cur === name && u.home && !u.ended && u.skip, `«Вернуть» на итоге — снова это упражнение, строка «Пропущено» — на своём месте (${JSON.stringify(u)})`);
    /* «Больно» → «Заменить» с итога: тренировка снова открыта, список замен — без того же движения */
    await w.evaluate(() => { workout.skipAt = 0; $('#wv-skip').click(); }); await tick(400);
    await w.click('#wv-pain'); await tick(150); await w.click('#wv-pain-swap'); await tick(300);
    const sw = await w.evaluate(() => ({ act: !$('#wv-active').hidden, open: !$('#wv-swap-pick').hidden, list: [...document.querySelectorAll('#wv-swap-pick [data-wv-swap]')].map(b => b.dataset.wvSwap), ended: workout.ended }));
    check(sw.act && sw.open && !sw.ended && !sw.list.includes('bandbridge'), `«Больно» → «Заменить» с итога: снова в тренировке, в заменах нет мостика с мини-петлёй (${JSON.stringify(sw)})`);
    await w.close();
  }

  /* ---------- п.4: план по ссылке при первом запуске со строгими отметками — «Врач разрешил такую нагрузку?» (Елена 2) ---------- */
  const plan = { format: 'lazy-gym-planner/plans', version: 1, plans: [{ name: 'Тренер', goal: 'mass', format: 'classic', level: 'mid', items: [{ id: 'legpresshigh', sets: 3, reps: '6–10' }, { id: 'hipthrust', sets: 3, reps: '6–10' }, { id: 'dbbench', sets: 3, reps: '8' }] }] };
  const linkFirst = async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, firstRun: true });
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(String(e))); p.on('close', () => ctx.close().catch(() => {}));
    await p.goto('file://' + file + '#plan=j' + b64u(JSON.stringify(plan)));
    await p.waitForSelector('#plan-in[open]', { timeout: 30000 });
    await fakeFigures(p);
    await p.click('#plan-in [data-fr-fold="joint"]'); await p.click('#plan-in [data-fr-protect="kneeOp"]'); await p.click('#plan-in [data-fr-protect="disc"]');
    return p;
  };
  for (const answer of ['gentle', 'ok']) {
    const p = await linkFirst();
    const t = await p.evaluate(() => ({ sum: $('#plan-in #fr-fs-joint').textContent, note: $('#plan-in #fr-fp-joint .fr-note').textContent }));
    check(/Цель плана — «Масса»: перед добавлением спросим, разрешил ли врач такую нагрузку\.$/.test(t.sum) && !/будет бережным/.test(t.sum + t.note),
      `окно ссылки при плане «Масса» не обещает «План будет бережным» (${JSON.stringify(t)})`);
    await p.click('#pi-add'); await tick(200);
    const a = await p.evaluate(() => ({ open: !!document.querySelector('#plan-in[open]'), ask: $('#pi-goal-ask')?.textContent.replace(/\s+/g, ' ').trim() || '', btns: $('#plan-in .gear-btns').hidden, focus: document.activeElement.dataset.piGoal || '', plans: S.customs.filter(c => c.items.length).length }));
    /* 4.125 (п. 5): главная — «Нет — добавить как «Бережно»» (на ней фокус), «Да, врач разрешил» — второй */
    check(a.open && a.btns && a.focus === 'gentle' && a.plans === 0 && /^Врач разрешил такую нагрузку\? Цель «Масса» — нарастить мышцы: .* Вы отметили: .*после операции на колене.* Если врач не разрешал или вы не уверены — «Нет»: план добавится с нагрузкой «Бережно» \(лёгкий вес, 12–15 повторов\) и вашим уровнем\. Нет — добавить как «Бережно»\s*Да, врач разрешил — «Масса»$/.test(a.ask),
      `«Добавить в свои планы» со строгими отметками — сначала вопрос о враче (${JSON.stringify(a)})`);
    await p.click(`#pi-goal-ask [data-pi-goal="${answer}"]`); await tick(500);
    const r = await p.evaluate(() => ({ open: !!document.querySelector('#plan-in[open]'), mode: S.mode, goal: S.goal, plan: customOf().goal, protect: S.protect.join(), box: ($('#plan .gentle-box, #plan .health-box')?.textContent || '').replace(/\s+/g, ' ') }));
    if (answer === 'gentle') check(!r.open && r.mode === 'custom' && r.goal === 'gentle' && r.plan === 'gentle' && /kneeOp/.test(r.protect), `«Нет» — план добавлен с целью «Бережно» (${JSON.stringify(r)})`);
    else check(!r.open && r.mode === 'custom' && r.goal === 'mass' && r.plan === 'mass' && /Нагрузка этого плана — как задал его автор \(цель «Масса»\)/.test(r.box), `«Да, врач разрешил» — цель плана «Масса», в плашке — что нагрузка автора (${JSON.stringify(r)})`);
    await p.close();
  }
  {
    /* Esc в вопросе — назад к кнопкам окна, ничего не добавлено */
    const p = await linkFirst();
    await p.click('#pi-add'); await tick(200); await p.keyboard.press('Escape'); await tick(200);
    const e = await p.evaluate(() => ({ open: !!document.querySelector('#plan-in[open]'), ask: !!$('#pi-goal-ask'), btns: !$('#plan-in .gear-btns').hidden, focus: document.activeElement.id, plans: S.customs.filter(c => c.items.length).length }));
    check(e.open && !e.ask && e.btns && e.focus === 'pi-add' && e.plans === 0, `Esc в вопросе — окно плана с кнопками, план не добавлен (${JSON.stringify(e)})`);
    await p.close();
  }

  /* ---------- п.4: «Взять из копии» с целью «Масса» у человека со строгими отметками (Елена 4) ---------- */
  {
    const w = await open(390, 844);
    const copy = await w.evaluate(() => { const keep = JSON.stringify(S); Object.assign(S, { goal: 'mass', protect: [], health: [] }); const c = backupObject(); Object.assign(S, JSON.parse(keep)); return c; });
    await w.evaluate(c => { Object.assign(S, { goal: 'gentle', protect: ['knees', 'kneeOp', 'lumbar', 'disc'], health: ['surgery'], view: 'journal' }); ensureProtect(S); saveSettings(); renderSetup(); restoreRead(JSON.stringify(c)); }, copy);
    await tick(300);
    await w.evaluate(() => { const r = document.querySelector('input[name="jr-set"][value="copy"]'); if (r) r.checked = true; });
    await w.click('#jr-go'); await tick(200);
    const a = await w.evaluate(() => ({ ask: $('#jr-goal-ask')?.textContent.replace(/\s+/g, ' ').trim() || '', goal: S.goal, focus: document.activeElement.dataset.jrGoal || '', pending: !!restorePending }));
    check(a.pending && a.goal === 'gentle' && a.focus === 'gentle' && /^Врач разрешил такую нагрузку\? Цель «Масса» — .* Вы отметили: недавняя операция или травма; .*после операции на колене.* Если врач не разрешал или вы не уверены — «Нет»: планы и настройки возьмутся из копии, а цель будет «Бережно»\. Нет — восстановить с «Бережно»/.test(a.ask),
      `«Взять из копии» с целью «Масса» — сначала вопрос о враче (${JSON.stringify(a)})`);
    await w.click('#jr-goal-ask [data-jr-goal="gentle"]'); await tick(300);
    const r = await w.evaluate(() => ({ goal: S.goal, msg: $('#j-msg')?.textContent || '', protect: S.protect.join() }));
    check(r.goal === 'gentle' && /Цель — «Бережно»\./.test(r.msg) && /kneeOp/.test(r.protect), `«Нет» — настройки из копии, цель «Бережно», отметки на месте (${JSON.stringify(r)})`);
    await w.close();
  }

  /* ---------- п.7: совет «Бережём поясницу» — первой строкой техники и на экране тренировки (Елена 6) ----------
     4.125 (Елена Н7): при «Грыже диска» тяга эспандера сидя не подбирается (в своём плане — замена), поэтому здесь — одна «Поясница» */
  {
    const w = await open(390, 844);
    await w.evaluate(() => { S.protect = ['lumbar']; ensureProtect(S); S.customs = [{ id: 'br', name: 'Тяга', items: [{ id: 'bandrow', sets: 2, reps: '12' }] }]; S.custom = 'br'; ensureCustoms(S); openCustom('br'); regen(); });
    const card = await w.evaluate(() => { const t = document.querySelector('.card .tech'); return { first: t.querySelector('ol.t-steps').previousElementSibling?.textContent || '', n: [...t.querySelectorAll('.t-tip')].filter(x => /поясницу/.test(x.textContent)).length }; });
    check(card.first === 'Бережём поясницу: сядьте на возвышение или согните колени, поясница ровная.' && card.n === 1, `карточка: совет «Бережём поясницу» — первой строкой техники, один раз (${JSON.stringify(card)})`);
    await w.click('#start-workout'); await tick(300);
    const wt = await w.evaluate(() => ({ tip: $('#wv-tip').hidden ? '' : $('#wv-tip').textContent, shown: $('#wv-tip').checkVisibility() }));
    check(wt.tip === 'Бережём поясницу: сядьте на возвышение или согните колени, поясница ровная.' && wt.shown, `экран тренировки: совет виден под названием (${JSON.stringify(wt)})`);
    await w.evaluate(() => closeWorkout()); await w.close();
  }
}
