/* Проверки выпуска 4.126, часть А «Неделя ведёт по дням» в браузере (телефон 390 × 844; замечания пятого прогона: Вера Н1, Н2,
   Кира Н5, Артём Н2–Н4, Олег — шаг 2). Правила без браузера — tools/week-4126a.test.js; здесь — то, что видно на экране:
   · программа в среду после сделанного понедельника: открыта «Ср», у «Пн» — ✓ и «сделано» (и в имени вкладки для диктора), кнопка
     «Начать: Ср — Всё тело Б →» одной строкой; вкладка, выбранная руками, держится после пересборки;
   · вторник после понедельника: строка «Сегодня лучше отдых… Следующая — Ср, Всё тело Б» над кнопкой на первом экране, кнопка не синяя;
   · итог тренировки в программе: «Следующая: Пт · Всё тело В.» и «В календарь» (открывает окно календаря); в разовой — строки нет;
   · «Другой вариант» при начатой тренировке: вопрос, фокус на «Нет», подбор тот же; второе касание — вопрос остаётся; «Собрать
     другой» — другой подбор; после перезагрузки «Вернуть» возвращает прежний и «Продолжить тренировку»;
   · свои планы программы (по ссылке): вкладки дней над планом;
   · первые вопросы: двойное касание «Показать план» при замедлении процессора ×4 не меняет план и не открывает «Поделиться»; одиночное
     касание «Другой вариант» через 2,5 с — работает; над первым планом — «Программа на неделю по дням →».
   «Сегодня» — подменённые часы страницы (Date, без записи в хранилище). Вызывается из tools/ui-check.mjs:
   run({browser, open, check, fakeFigures, file, errors}). */
const sleep = ms => new Promise(r => setTimeout(r, ms));
/* часы страницы: «сегодня» — заданный день, 10:00 (повторный вызов переставляет) */
const setDay = (p, d) => p.evaluate(day => {
  if (!window.__D) { window.__D = Date; window.__off = 0; const D = Date; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + window.__off); } static now() { return D.now() + window.__off; } }; }
  window.__off = window.__D.parse(day + 'T10:00:00') - window.__D.now();
}, d);
const program = p => p.evaluate(() => { Object.assign(S, { mode: 'program', goal: 'mass', level: 'mid', format: 'classic', days: 3, split: 'full', view: 'plan', cyc: null, dayPick: null, week: 1 }); S.fold.setup = true; LOG.data = {}; regen(); });
/* все подходы открытого дня — в журнал (как в карточках плана) */
const doOpenDay = p => p.evaluate(() => { for (const it of plan.items) for (let k = 0; k < it.rx.sets; k++) { const s = todaySession(it.ex.id, true); while (s.s.length < k) s.s.push(null); s.s[k] = [40, 8]; } logSaveLocal(); });
const btnText = p => p.evaluate(() => $('#start-workout').textContent.replace(/\s+/g, ' ').trim());

export default async function run({ browser, open, check, fakeFigures, file, errors }) {
  /* ---------- программа: день по журналу, отметки, кнопка, итог ---------- */
  {
    const p = await open(390, 844);
    try {
      await setDay(p, '2026-12-07'); await program(p);
      check(await btnText(p) === 'Начать: Пн — Всё тело А →' && await p.evaluate(() => S.day === 0), `понедельник: «Начать: Пн — Всё тело А →» (${await btnText(p)})`);
      await doOpenDay(p);
      await setDay(p, '2026-12-09'); await p.evaluate(() => regen());
      const wed = await p.evaluate(() => {
        const tabs = [...document.querySelectorAll('#plan .days [role="tab"]')], b = $('#start-workout'), t = b.querySelector('.wip-t'), lh = parseFloat(getComputedStyle(t).lineHeight) || 20;
        return { day: S.day, sel: tabs.findIndex(x => x.getAttribute('aria-selected') === 'true'), mon: tabs[0].className, monText: tabs[0].textContent.replace(/\s+/g, ' ').trim(),
          others: tabs.slice(1).map(x => x.classList.contains('wk-done')), btn: b.textContent.replace(/\s+/g, ' ').trim(), oneLine: t.getBoundingClientRect().height < lh * 1.6,
          btnTop: b.getBoundingClientRect().top };
      });
      check(wed.day === 1 && wed.sel === 1 && /wk-done/.test(wed.mon) && wed.monText === 'Пн ✓Всё тело Асделано' && wed.others.every(x => !x),
        `среда после понедельника: открыта «Ср», у «Пн» — ✓ и «сделано» (${JSON.stringify(wed)})`);
      check(wed.btn === 'Начать: Ср — Всё тело Б →' && wed.oneLine && wed.btnTop < 844, `кнопка «Начать: Ср — Всё тело Б →» одной строкой на первом экране (${JSON.stringify(wed)})`);
      /* имя вкладки для диктора — со словом «сделано», ✓ скрыт */
      const name = await p.evaluate(() => { const t = document.querySelector('#plan .days [role="tab"]'); return [t.querySelector('.wk-ok').getAttribute('aria-hidden'), t.innerText.replace(/\s+/g, ' ')]; });
      check(name[0] === 'true' && /сделано/.test(name[1]), `вкладка «Пн»: ✓ скрыт от диктора, слово «сделано» есть (${name})`);
      /* вкладка руками — держится после пересборки в тот же день */
      await p.click('#plan .days [data-day="2"]');
      await p.evaluate(() => regen());
      check(await p.evaluate(() => S.day === 2 && $('#start-workout').textContent.includes('Пт')), 'вкладка «Пт», выбранная руками, держится после пересборки');
      await p.click('#plan .days [data-day="1"]');
      /* итог тренировки среды: «Следующая: Пт · Всё тело В.» и «В календарь» */
      await p.evaluate(() => { closeMotion?.(); document.querySelector('#start-workout').click(); });
      await p.waitForFunction(() => document.querySelector('#workout-view').open);
      /* все подходы среды записаны — итог */
      await p.evaluate(() => { for (const s of workout.queue) { const x = todaySession(s.it.ex.id, true); while (x.s.length < s.k) x.s.push(null); x.s[s.k] = [40, 8]; } logSaveLocal(); workoutFinish(); });
      const fin = await p.evaluate(() => { const b = $('#wv-finish-next'); return b && { shown: b.checkVisibility(), text: $('#wv-next-t').textContent, ics: !!$('#wv-finish-ics') && $('#wv-finish-ics').checkVisibility() }; });
      check(fin && fin.shown && fin.text === 'Следующая: Пт · Всё тело В.' && fin.ics, `итог программы: «Следующая: Пт · Всё тело В.» и «В календарь» (${JSON.stringify(fin)})`);
      await p.click('#wv-finish-ics');
      check(await p.evaluate(() => !!$('#ics-view') && $('#ics-view').open), '«В календарь» на итоге открывает окно календаря');
      await p.evaluate(() => { $('#ics-view').close(); closeWorkout(); });
      /* после итога в плане: «Тренировка сделана ✓», строка «Следующая — Пт, Всё тело В.» */
      const after = await p.evaluate(() => ({ btn: $('#start-workout').textContent.replace(/\s+/g, ' ').trim(), line: $('#wk-line')?.textContent }));
      check(/^Тренировка сделана ✓ · итог →$/.test(after.btn) && after.line === 'Следующая — Пт, Всё тело В.', `план после итога: «сделана» и «Следующая — Пт…» (${JSON.stringify(after)})`);
      /* вторник после понедельника: «Сегодня лучше отдых» над кнопкой, кнопка не синяя */
      await p.evaluate(() => { localStorage.removeItem('podhod.workout.v3'); LOG.data = {}; S.dayPick = null; S.cyc = null; regen(); });
      await setDay(p, '2026-12-07'); await p.evaluate(() => { S.dayPick = null; regen(); }); await doOpenDay(p);
      await setDay(p, '2026-12-08'); await p.evaluate(() => { regen(); scrollTo(0, 0); });
      const tue = await p.evaluate(() => {
        const l = $('#wk-line'), b = $('#start-workout'), cs = getComputedStyle(b), acc = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
        return { line: l && l.textContent, lineB: l && l.getBoundingClientRect().bottom, btnT: b.getBoundingClientRect().top, btnB: b.getBoundingClientRect().bottom, calm: b.classList.contains('wk-calm'),
          blue: cs.backgroundColor, acc, desc: b.getAttribute('aria-describedby'), rest: $('.rest-today h2')?.textContent };
      });
      check(tue.line && /^Сегодня лучше отдых\. Вчера уже работали: .+\. Следующая — Ср, Всё тело Б\.$/.test(tue.line) && tue.lineB <= tue.btnT && tue.btnB <= 844,
        `вторник: строка «Сегодня лучше отдых… Следующая — Ср» над кнопкой, обе на первом экране (${JSON.stringify(tue)})`);
      check(tue.calm && tue.desc === 'wk-line' && tue.rest === 'Хочется позаниматься сегодня?', `вторник: кнопка не синяя и описана строкой, ниже — только «Хочется позаниматься сегодня?» (${JSON.stringify(tue)})`);
      /* разовая тренировка — итог без «Следующая» */
      await p.evaluate(() => { localStorage.removeItem('podhod.workout.v3'); LOG.data = {}; S.mode = 'single'; regen(); document.querySelector('#start-workout').click(); });
      await p.waitForFunction(() => document.querySelector('#workout-view').open);
      await p.evaluate(() => workoutFinish());
      check(await p.evaluate(() => !$('#wv-finish-next') || $('#wv-finish-next').hidden), 'итог разовой тренировки — без «Следующая»');
      await p.evaluate(() => closeWorkout());
    } finally { await p.close(); }
  }

  /* ---------- «Другой вариант» при начатой тренировке; «Вернуть» после перезагрузки ---------- */
  {
    const p = await open(390, 844);
    try {
      await p.evaluate(() => { S.mode = 'single'; S.groups = ['chest', 'back', 'shoulders', 'quads']; S.count = 5; S.seed = 3; regen(); document.querySelector('#start-workout').click(); });
      await p.waitForFunction(() => document.querySelector('#workout-view').open);
      /* два подхода — в журнал, как «Подход выполнен» (своя проверка экрана тренировки — у части Б) */
      await p.evaluate(() => { for (const s of workout.queue.slice(0, 2)) { const x = todaySession(s.it.ex.id, true); while (x.s.length < s.k) x.s.push(null); x.s[s.k] = [40, 8]; } logSaveLocal(); saveWorkout(); closeWorkout(); });
      const seed = await p.evaluate(() => S.seed);
      check(/^Продолжить тренировку → ?2 из \d+ подход/.test(await btnText(p)), `тренировка начата — «Продолжить тренировку → 2 из …» (${await btnText(p)})`);
      await p.click('#reroll');
      const ask = await p.evaluate(() => ({ t: $('#rr-ask-t')?.textContent, focus: document.activeElement?.dataset?.rr, seed: S.seed, below: $('#rr-ask') && $('#rr-ask').getBoundingClientRect().top > $('#reroll').getBoundingClientRect().bottom - 1 }));
      check(ask.t && /^Тренировка начата \(2 из \d+\)\. Собрать другой вариант\? Начатая не продолжится\.$/.test(ask.t) && ask.focus === 'no' && ask.seed === seed && ask.below,
        `«Другой вариант» при начатой тренировке — вопрос под кнопками, фокус на «Нет», подбор тот же (${JSON.stringify(ask)})`);
      await p.click('#reroll');
      check(await p.evaluate(s => !!$('#rr-ask') && S.seed === s, seed), 'второе касание «Другой вариант» — вопрос остаётся, план тот же');
      await p.click('#rr-ask [data-rr="no"]');
      check(await p.evaluate(s => !$('#rr-ask') && S.seed === s && document.activeElement?.id === 'reroll' && /^Продолжить тренировку/.test($('#start-workout').textContent), seed), '«Нет»: вопрос убран, тренировка продолжается, фокус на «Другой вариант»');
      await p.click('#reroll'); await p.click('#rr-ask [data-rr="yes"]');
      const now = await p.evaluate(() => ({ seed: S.seed, back: document.querySelectorAll('[data-reroll-undo]').length, kept: !!localStorage.getItem('podhod.reroll.v1') }));
      check(now.seed !== seed && now.back >= 1 && now.kept, `«Собрать другой»: подбор другой, «Вернуть» есть и сохранён (${JSON.stringify(now)})`);
      await p.reload(); await p.waitForFunction(() => typeof regen === 'function' && !!$('#start-workout')); await fakeFigures(p);
      const re = await p.evaluate(() => ({ back: document.querySelectorAll('[data-reroll-undo]').length, seed: S.seed }));
      check(re.back >= 1 && re.seed === now.seed, `после перезагрузки «Вернуть» на месте (${JSON.stringify(re)})`);
      await p.click('[data-reroll-undo]');
      check(await p.evaluate(s => S.seed === s && /^Продолжить тренировку/.test($('#start-workout').textContent.trim()) && !localStorage.getItem('podhod.reroll.v1'), seed),
        '«Вернуть» после перезагрузки — прежний подбор и «Продолжить тренировку»');
    } finally { await p.close(); }
  }

  /* ---------- свои планы программы (по ссылке): вкладки дней над планом ---------- */
  {
    const p = await open(390, 844);
    try {
      await setDay(p, '2026-12-07'); await program(p);
      await p.evaluate(() => { const plans = frozenPlans(); S.customs = []; addPlans(plans); openCustom(S.customs[0].id); S.dayPick = null; regen(); });
      await doOpenDay(p);
      await setDay(p, '2026-12-09'); await p.evaluate(() => regen());
      const cp = await p.evaluate(() => { const tabs = [...document.querySelectorAll('#plan .cp-days [role="tab"]')], h = $('#plan .p-head'); return { n: tabs.length, sel: tabs.findIndex(x => x.getAttribute('aria-selected') === 'true'), mon: tabs[0]?.className, name: customOf().name, btn: $('#start-workout').textContent.replace(/\s+/g, ' ').trim(), after: tabs[0] && h.compareDocumentPosition(tabs[0]) & Node.DOCUMENT_POSITION_FOLLOWING }; });
      check(cp.n === 3 && cp.sel === 1 && /wk-done/.test(cp.mon) && cp.name === 'Ср · Всё тело Б' && cp.btn === 'Начать: Ср — Всё тело Б →' && cp.after,
        `свои планы программы в среду: «Ср · Всё тело Б», вкладки дней с ✓ у «Пн» (${JSON.stringify(cp)})`);
      await p.click('#plan .cp-days [data-cp-day]:nth-child(3)');
      check(await p.evaluate(() => customOf().name === 'Пт · Всё тело В' && document.activeElement?.dataset.cpDay === S.custom), 'вкладка «Пт» открывает план пятницы, фокус на ней');
    } finally { await p.close(); }
  }

  /* ---------- первые вопросы: двойное касание «Показать план» при медленном процессоре; путь к программе на неделю ---------- */
  for (const [w, h, gap] of [[360, 740, 150], [390, 700, 400]]) {
    const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, firstRun: true });
    const p = await c.newPage(); p.on('pageerror', e => errors.push(String(e)));
    try {
      await p.goto('file://' + file);
      const D = p.locator('#first-run');
      await D.getByRole('button', { name: /^Зал/ }).waitFor({ timeout: 60000 }); await sleep(700);
      await D.getByRole('button', { name: /^Зал/ }).tap(); await sleep(700);
      await D.getByRole('button', { name: /^Масса/ }).tap();
      await D.getByRole('button', { name: 'Показать план' }).waitFor(); await sleep(700);
      const seed = await p.evaluate(() => S.seed);
      const cdp = await c.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      for (const dx of [-80, 80]) {
        if (dx > 0) {
          /* второй раз — снова первые вопросы (как новый человек): сбросить и открыть */
          await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
          await p.evaluate(() => { localStorage.clear(); }); await p.reload();
          await D.getByRole('button', { name: /^Зал/ }).waitFor({ timeout: 60000 }); await sleep(700);
          await D.getByRole('button', { name: /^Зал/ }).tap(); await sleep(700);
          await D.getByRole('button', { name: /^Масса/ }).tap();
          await D.getByRole('button', { name: 'Показать план' }).waitFor(); await sleep(700);
          await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        }
        const bb = await D.getByRole('button', { name: 'Показать план' }).boundingBox();
        const x = bb.x + bb.width / 2 + dx, y = bb.y + bb.height / 2;
        await p.touchscreen.tap(x, y); await sleep(gap); await p.touchscreen.tap(x, y);
        await p.waitForFunction(() => !document.querySelector('#first-run').open && !!document.querySelector('#start-workout'), null, { timeout: 60000 }); await sleep(2600);
        const r = await p.evaluate(() => ({ reroll: !!document.querySelector('.reroll-msg'), seed: S.seed, share: !document.querySelector('#plan-qr').hidden || !!document.querySelector('#copy-msg').textContent.trim(), dialogs: [...document.querySelectorAll('dialog[open]')].map(d => d.id) }));
        check(!r.reroll && r.seed === seed && !r.share && !r.dialogs.length, `${w}×${h}, ×4, касания через ${gap} мс, ${dx < 0 ? 'левая' : 'правая'} половина: план тот же, «Поделиться» не открылось (${JSON.stringify(r)})`);
      }
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      /* через 2,5 с — обычное касание «Другой вариант» работает */
      await p.locator('#reroll').tap(); await sleep(300);
      check(await p.evaluate(s => S.seed !== s || !!document.querySelector('.reroll-msg'), seed), `${w}×${h}: касание «Другой вариант» после защиты работает`);
      /* над первым планом — путь к программе на неделю */
      const offer = await p.evaluate(() => { const o = $('#wk-offer'); return o && { text: o.textContent.replace(/\s+/g, ' ').trim(), top: o.getBoundingClientRect().top + scrollY, plan: $('#plan').getBoundingClientRect().top + scrollY }; });
      check(offer && offer.text === 'Это тренировка на один день. Программа на неделю по дням →', `первый план: «Это тренировка на один день. Программа на неделю по дням →» (${JSON.stringify(offer)})`);
      if (offer) {
        await p.evaluate(() => scrollTo(0, 0)); await p.locator('#wk-offer button').tap(); await sleep(300);
        check(await p.evaluate(() => S.mode === 'program' && !$('#wk-offer') && /^Начать: /.test($('#start-workout').textContent.trim())), '«Программа на неделю по дням →» собирает программу, строка уходит');
      }
    } finally { await c.close(); }
  }
}
