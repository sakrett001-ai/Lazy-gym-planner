/* Проверки выпуска 4.122, часть А в браузере: тренировка из плана — замечания владельца после настоящей тренировки 07.12.2026
   (веса, вписанные в плане, — в полях экрана тренировки и обратно; «Продолжить тренировку», когда подходы записаны в карточках и
   идёт отдых; «Завершить тренировку» раньше 100 % и честный итог) и пункты плана qa-plan-4.118.md, раздел «4.122»: системная
   «Назад» (вкладки, «Чем заменить», «Больно», «Гриф и блины»), «Подберите вес…» на экране подхода, плашка бережного режима после
   «Пропустить», шаг 4 первых вопросов при 360 × 740 и шрифте 200 %, двойное касание «Что беречь?». Расчёты — tools/workout-4122.test.js.
   Вызывается из tools/ui-check.mjs: run({browser, open, check, fakeFigures, file, errors}). */
export default async function run({ browser, open, check, file, errors }) {
  /* свой план владельца: «Понедельник, грудные», «Масса», классика, опытный, «Зал» */
  const own = (p, items) => p.evaluate(items => {
    Object.assign(S, { mode: 'custom', goal: 'mass', level: 'adv', format: 'classic', place: 'gym' }); ensurePlaces(S);
    S.customs = [{ id: 'mon', name: 'Понедельник, грудные', items }]; S.custom = 'mon'; ensureCustoms(S); openCustom('mon');
    S.fold.cards = 'full'; LOG.data = {}; localStorage.removeItem('podhod.workout.v3'); regen();
  }, items);
  const ITEMS = [{ id: 'bbbench', sets: 4, reps: '8' }, { id: 'inclinebb', sets: 2 }, { id: 'dbfly', sets: 2 }, { id: 'cablefly', sets: 2 }];
  const wv = p => p.evaluate(() => ({ open: $('#workout-view').open, id: workout && workout.queue[workout.index]?.it.ex.id, k: workout && workout.queue[workout.index]?.k,
    kg: $('#wv-kg').value, reps: $('#wv-reps').value, active: !$('#wv-active').hidden, rest: !$('#wv-rest').hidden, fin: !$('#wv-finish').hidden }));
  const btn = p => p.evaluate(() => $('#start-workout').textContent.replace(/\s+/g, ' ').trim());
  const waitOpen = p => p.waitForFunction(() => $('#workout-view').open, null, { timeout: 15000 });

  /* ---------- п. 1 владельца: веса из плана — в полях экрана тренировки ---------- */
  {
    const p = await open(390, 844);
    await own(p, ITEMS.map((x, i) => i === 0 ? { ...x, kg: [80], ku: 'kg' } : x));
    await p.click('#start-workout'); await waitOpen(p);
    let s = await wv(p);
    /* 4.126 (Артём Н7, Вера Н3): повторы плана — подсказкой «цель 8», не значением */
    const ph = await p.evaluate(() => $('#wv-reps').placeholder);
    check(s.id === 'bbbench' && s.kg === '80' && s.reps === '' && ph === 'цель 8', `свой план с весом 80 — в поле экрана тренировки 80, повторы — подсказкой (${JSON.stringify({ ...s, ph })})`);
    await p.click('#wv-close');
    /* открыли и закрыли экран, потом поправили вес в своём плане — на экране новый вес (было: оставался прежний) */
    await p.evaluate(() => { const c = customOf(); c.items[0].kg = [90]; saveSettings(); regen(); });
    await p.click('#start-workout'); await waitOpen(p); s = await wv(p);
    check(s.kg === '90', `вес плана поправлен после того, как тренировку открывали, — на экране новый (${JSON.stringify(s)})`);
    /* вписал на экране 85 — ушёл к плану и обратно: 85 (вписанное не теряется) */
    await p.fill('#wv-kg', '85'); await p.click('#wv-close');
    await p.click('#start-workout'); await waitOpen(p); s = await wv(p);
    check(s.kg === '85', `вписанное на экране тренировки остаётся после «К плану» (${JSON.stringify(s)})`);
    await p.click('#wv-close');
    /* а потом вес поправили в «Подходы, вес, заметка» — вписан последним, он и на экране */
    await p.click('[data-cp-edit="0"]'); await p.fill('[data-cp-kg="0"][data-k="0"]', '95'); await p.press('[data-cp-kg="0"][data-k="0"]', 'Tab');
    await p.waitForFunction(() => (customOf().items[0].kg || [])[0] === 95, null, { timeout: 5000 }).catch(() => {});
    await p.click('#start-workout'); await waitOpen(p); s = await wv(p);
    check(s.kg === '95', `вес поправлен в своём плане после вписанного на экране — на экране вес плана (${JSON.stringify(s)})`);
    await p.click('#wv-close');
    await p.close();
  }
  /* вписано в поля записи подходов в карточке и не отмечено — на экране тренировки; вписанное там — снова в карточке */
  {
    const p = await open(390, 844);
    await own(p, ITEMS);
    const f = (id, k, fld, v) => p.fill(`.card[data-ex="${id}"] .lt-r[data-k="${k}"] [data-f="${fld}"]`, v);
    await f('bbbench', 0, 'kg', '70'); await f('bbbench', 0, 'reps', '8'); await f('bbbench', 1, 'kg', '75'); await f('inclinebb', 0, 'kg', '55');
    await p.click('#start-workout'); await waitOpen(p);
    const s1 = await wv(p);
    await p.click('#wv-next'); const s2 = await wv(p);
    await p.evaluate(() => { $('#wv-exercise').value = 'inclinebb'; $('#wv-exercise').dispatchEvent(new Event('change')); }); const s3 = await wv(p);
    check(s1.kg === '70' && s1.reps === '8' && s2.kg === '75' && s3.kg === '55', `вписанное в карточках — в полях экрана тренировки (${JSON.stringify([s1, s2, s3])})`);
    await p.fill('#wv-kg', '57,5'); await p.click('#wv-close');
    const back = await p.evaluate(() => ({ b0: $('.card[data-ex="bbbench"] .lt-r[data-k="0"] [data-f="kg"]').value, b1: $('.card[data-ex="bbbench"] .lt-r[data-k="1"] [data-f="kg"]').value,
      i0: $('.card[data-ex="inclinebb"] .lt-r[data-k="0"] [data-f="kg"]').value }));
    check(back.b0 === '70' && back.b1 === '75' && back.i0 === '57,5', `вернулся к плану — в карточках вписанное, и поправленное на экране тренировки (${JSON.stringify(back)})`);
    await p.close();
  }

  /* ---------- п. 2 и 3 владельца: подходы записаны в карточках, идёт отдых; «Завершить тренировку» ---------- */
  {
    const p = await open(390, 844);
    await own(p, ITEMS);
    check(await btn(p) === 'Начать тренировку →', 'ничего не записано — «Начать тренировку →»');
    for (let k = 0; k < 3; k++) {
      await p.fill(`.card[data-ex="bbbench"] .lt-r[data-k="${k}"] [data-f="kg"]`, '80'); await p.fill(`.card[data-ex="bbbench"] .lt-r[data-k="${k}"] [data-f="reps"]`, '8');
      await p.click(`.card[data-ex="bbbench"] [data-tick][data-k="${k}"]`);
    }
    const b = await btn(p), rest = await p.evaluate(() => !$('#timer').hidden);
    check(b === 'Продолжить тренировку →3 из 10 подходов' && rest, `три подхода записаны в карточке, внизу отдых — «Продолжить тренировку → 3 из 10» (${b}, отдых: ${rest})`);
    check(await p.evaluate(() => /^Завершить тренировку$/.test($('#wip-end [data-wip="endask"]')?.textContent || '')), 'под кнопкой — «Завершить тренировку»');
    await p.click('#start-workout'); await waitOpen(p);
    let s = await wv(p);
    const nx = await p.evaluate(() => [$('#wv-next-name').textContent, $('#wv-next-detail').textContent, workout.restUntil > Date.now()]);
    check(s.rest && nx[0] === 'Жим штанги лёжа' && /^Подход 4 из 4/.test(nx[1]) && nx[2], `вход — в текущее упражнение: отдых продолжается, «Далее: Жим штанги лёжа, подход 4 из 4» (${JSON.stringify([s, nx])})`);
    check(await p.evaluate(() => $('#timer').hidden), 'отдых внизу плана перешёл на экран тренировки, внизу его больше нет');
    /* «Завершить тренировку» на экране отдыха: переспрос, «Отмена», Esc */
    const endB = '#wv-end-rest [data-wv-end="ask"]';
    check(await p.evaluate(s => !!document.querySelector(s)?.offsetParent, endB), '«Завершить тренировку» на экране отдыха');
    await p.waitForTimeout(700); await p.click(endB);
    const q = await p.evaluate(() => ({ t: $('#wv-end-rest .wv-ask-t').textContent, focus: document.activeElement.dataset.wvEnd, link: $('#wv-end-rest [data-wv-end="ask"]').hidden }));
    check(q.t === 'Сделано 3 из 10. Завершить тренировку?' && q.focus === 'no' && q.link, `переспрос «Сделано 3 из 10. Завершить тренировку?», фокус на «Отмена» (${JSON.stringify(q)})`);
    await p.keyboard.press('Escape');
    check(await p.evaluate(() => $('#workout-view').open && $('#wv-end-rest .wv-ask').hidden && document.activeElement.dataset.wvEnd === 'ask'), 'Esc закрывает переспрос, тренировка остаётся');
    await p.waitForTimeout(700); await p.click(endB); await p.waitForTimeout(700); await p.click('#wv-end-rest [data-wv-end="no"]');
    check(await p.evaluate(() => $('#wv-end-rest .wv-ask').hidden && !$('#wv-rest').hidden), '«Отмена» — тренировка идёт');
    /* записали ещё один подход — и «Завершить» (касание по новому экрану — после защиты от двойного касания, 0,5 с: TapGuard) */
    const settle = () => p.waitForTimeout(700);
    /* 4.126: повторы в поле не подставляются (Артём Н7, Вера Н3) — вписываем */
    await settle(); await p.click('#wv-continue'); await settle(); await p.fill('#wv-reps', '8'); await p.click('#wv-done');
    await p.waitForFunction(() => !$('#wv-rest').hidden, null, { timeout: 5000 }).catch(() => {});
    await settle(); await p.click('#wv-end-rest [data-wv-end="ask"]'); await settle(); await p.click('#wv-end-rest [data-wv-end="yes"]');
    s = await wv(p);
    const fin = await p.evaluate(() => ({ text: $('#wv-finish-text').textContent, rows: [...document.querySelectorAll('#wv-summary p')].map(r => r.textContent.replace(/\s+/g, ' ').trim()), prog: $('#wv-progress-label').textContent }));
    check(s.fin && /^Выполнено 4 из 10 подходов в 1 упражнении\./.test(fin.text) && /4 ✓$/.test(fin.rows[0]) && /0 из 2$/.test(fin.rows[1]) && fin.prog === '4 из 10 подходов',
      `«Завершить» — итог честно: «Выполнено 4 из 10 подходов…», «0 из 2» у несделанного (${JSON.stringify(fin)})`);
    await p.click('#wv-finish-close');
    const after = await btn(p);
    /* 4.123 (Тимур 2): подпись одной строкой, число подходов — второй строкой */
    check(after === 'Тренировка завершена ✓ · итог →4 из 10 подходов' && !(await p.$('#wip-end')), `в плане — «Тренировка завершена ✓ · 4 из 10 подходов» без «Завершить» (${after})`);
    await p.click('#start-workout'); await waitOpen(p); s = await wv(p);
    check(s.fin, 'кнопка открывает итог закончившейся тренировки, а не новую');
    await p.click('#wv-finish-close');
    await p.close();
  }
  /* «Завершить тренировку» с плана — переспрос и итог */
  {
    const p = await open(390, 844);
    await own(p, ITEMS);
    await p.fill('.card[data-ex="bbbench"] .lt-r[data-k="0"] [data-f="kg"]', '80'); await p.fill('.card[data-ex="bbbench"] .lt-r[data-k="0"] [data-f="reps"]', '8');
    await p.click('.card[data-ex="bbbench"] [data-tick][data-k="0"]');
    await p.click('#wip-end [data-wip="endask"]');
    const q = await p.evaluate(() => ({ t: $('#wip-end .wv-ask-t')?.textContent, focus: document.activeElement.dataset.wip }));
    check(q.t === 'Сделано 1 из 10. Завершить тренировку?' && q.focus === 'endno', `с плана: переспрос «Сделано 1 из 10. Завершить тренировку?» (${JSON.stringify(q)})`);
    await p.click('#wip-end [data-wip="endno"]');
    check(await p.evaluate(() => !!$('#wip-end [data-wip="endask"]') && document.activeElement.dataset.wip === 'endask'), 'с плана: «Отмена» — строка на месте');
    await p.click('#wip-end [data-wip="endask"]'); await p.click('#wip-end [data-wip="endyes"]'); await waitOpen(p);
    const s = await wv(p), t = await p.evaluate(() => $('#wv-finish-text').textContent);
    check(s.fin && /^Выполнено 1 из 10 подходов в 1 упражнении\./.test(t), `с плана: «Завершить» — итог «1 из 10» (${t})`);
    await p.click('#wv-finish-close');
    await p.close();
  }

  /* ---------- план, п. 4: системная «Назад» ---------- */
  {
    const p = await open(390, 844);
    await own(p, ITEMS);
    const url = p.url();
    await p.click('[data-view="journal"]'); await p.click('[data-view="atlas"]');
    await p.goBack(); await p.waitForFunction(() => S.view === 'journal', null, { timeout: 5000 }).catch(() => {});
    const v1 = await p.evaluate(() => S.view);
    await p.goBack(); await p.waitForFunction(() => S.view === 'plan', null, { timeout: 5000 }).catch(() => {});
    const v2 = await p.evaluate(() => S.view);
    check(v1 === 'journal' && v2 === 'plan' && p.url() === url, `вкладки в истории: «Мышцы» → «Назад» — «Журнал», ещё раз — «План», страница та же (${v1}, ${v2})`);
    /* «Чем заменить»: «Назад» сворачивает список, тренировка остаётся */
    await p.click('#start-workout'); await waitOpen(p);
    await p.click('#wv-swap');
    await p.goBack(); await p.waitForFunction(() => $('#wv-swap-pick').hidden, null, { timeout: 5000 }).catch(() => {});
    let s = await p.evaluate(() => ({ open: $('#workout-view').open, list: !$('#wv-swap-pick').hidden, exp: $('#wv-swap').getAttribute('aria-expanded'), focus: document.activeElement.id, stack: OverlayBack.state().stack.join() }));
    check(s.open && !s.list && s.exp === 'false' && s.focus === 'wv-swap' && s.stack === 'workout', `«Назад» в «Чем заменить» — список свёрнут, тренировка открыта (${JSON.stringify(s)})`);
    /* свернул кнопкой — запись снята: следующая «Назад» закрывает тренировку */
    await p.click('#wv-swap'); await p.click('#wv-swap');
    await p.waitForFunction(() => OverlayBack.state().stack.join() === 'workout' && !OverlayBack.state().skip, null, { timeout: 5000 }).catch(() => {});
    await p.goBack(); await p.waitForFunction(() => !$('#workout-view').open, null, { timeout: 5000 }).catch(() => {});
    check(await p.evaluate(() => !$('#workout-view').open) && p.url() === url, 'список свернули кнопкой — «Назад» закрывает тренировку, страница та же');
    /* «Больно»: «Назад» сворачивает выбор */
    await p.click('#start-workout'); await waitOpen(p);
    await p.click('#wv-skip'); await p.waitForFunction(() => !$('#wv-pain').hidden && $('#wv-pain').offsetParent, null, { timeout: 5000 }).catch(() => {});
    await p.waitForTimeout(600); await p.click('#wv-pain');
    await p.goBack(); await p.waitForFunction(() => $('#wv-pain-box').hidden, null, { timeout: 5000 }).catch(() => {});
    s = await p.evaluate(() => ({ open: $('#workout-view').open, box: !$('#wv-pain-box').hidden, exp: $('#wv-pain').getAttribute('aria-expanded') }));
    check(s.open && !s.box && s.exp === 'false', `«Назад» в выборе после «Больно» — выбор свёрнут, тренировка открыта (${JSON.stringify(s)})`);
    await p.click('#wv-unskip');
    /* «Гриф и блины» из разминки: «Назад» закрывает окно, тренировка остаётся */
    await p.evaluate(() => workoutShow(0));
    await p.fill('#wv-kg', '60'); await p.waitForSelector('#wv-warm summary', { timeout: 5000 }).catch(() => {});
    await p.click('#wv-warm summary').catch(() => {});
    const gear = await p.$('#wv-warm [data-gear]');
    if (gear) {
      await gear.click(); await p.waitForFunction(() => $('#gear-view')?.open, null, { timeout: 5000 }).catch(() => {});
      await p.goBack(); await p.waitForFunction(() => !$('#gear-view').open, null, { timeout: 5000 }).catch(() => {});
      s = await p.evaluate(() => ({ gear: $('#gear-view').open, open: $('#workout-view').open }));
      check(!s.gear && s.open, `«Назад» в окне «Гриф и блины» — окно закрыто, тренировка открыта (${JSON.stringify(s)})`);
    } else check(false, 'в разминке к жиму штанги есть «настроить» (гриф и блины)');
    await p.click('#wv-close');
    await p.close();
  }

  /* ---------- план, п. 5: «Подберите вес…» под полями подхода ---------- */
  {
    const p = await open(390, 844);
    await own(p, ITEMS);
    await p.click('#start-workout'); await waitOpen(p);
    const h = await p.evaluate(() => { const e = $('#wv-input-hint'), r = e.getBoundingClientRect(); return { t: e.textContent, shown: !!e.offsetParent && r.height > 0 }; });
    check(h.shown && /^Первая запись\. Подберите вес, с которым 8 повторов .+ Впишите его и результат\.$/.test(h.t), `первый подход без прошлой записи: «Подберите вес…» под полями (${JSON.stringify(h)})`);
    await p.click('#wv-close');
    await p.close();
  }

  /* ---------- план, п. 6 и 7: первые вопросы ---------- */
  const fresh = async (width, height) => {
    const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, firstRun: true }), p = await ctx.newPage();
    p.on('pageerror', e => errors.push(String(e))); p.on('close', () => ctx.close().catch(() => {}));
    await p.goto('file://' + file); await p.waitForSelector('#first-run[open]', { timeout: 120000 });
    return p;
  };
  const ready = p => p.waitForFunction(() => Date.now() - FR.at >= FR_GUARD, null, { timeout: 10000 });
  {
    const p = await fresh(390, 844);
    await ready(p); await p.tap('#fr-skip');
    await p.waitForFunction(() => !$('#first-run').open && document.querySelector('.gentle-box'), null, { timeout: 15000 }).catch(() => {});
    const g = await p.evaluate(() => ({ goal: S.goal, open: document.querySelector('.gentle-box')?.open, skipped: !!$('#fr-skipped'), summary: document.querySelector('.gentle-box summary')?.textContent }));
    check(g.goal === 'gentle' && g.open === false && g.skipped && g.summary === 'Как заниматься бережно и когда остановиться', `после «Пропустить» плашка бережного режима свёрнута, заголовок на виду (${JSON.stringify(g)})`);
    /* стоп-сигналы сердца («Здоровье» не отмечали — других на странице нет) видны и у свёрнутой плашки: под её заголовком, один раз */
    const stop = () => p.evaluate(() => { const all = [...document.querySelectorAll('#plan .gentle-stop')], e = all[0], box = document.querySelector('.gentle-box'), r = e && e.getBoundingClientRect();
      return { n: all.length, shown: !!e && e.offsetHeight > 0 && (!e.checkVisibility || e.checkVisibility()), inside: !!e && box.contains(e), right: !!e && /^Сразу прекратите занятие и обратитесь к врачу/.test(e.textContent), under: !!e && Math.abs(r.top - box.getBoundingClientRect().bottom) < 2,
        card: Math.round(document.querySelector('#plan .card').getBoundingClientRect().top + scrollY) }; });
    let st = await stop();
    check(st.n === 1 && st.shown && !st.inside && st.right && st.under, `после «Пропустить»: плашка свёрнута, стоп-сигналы видны сразу под её заголовком, один раз (${JSON.stringify(st)})`);
    await p.tap('.gentle-box summary'); await p.waitForTimeout(150);
    st = await stop();
    check(st.n === 1 && st.shown && st.inside, `раскрыл — стоп-сигналы внутри плашки, один раз (${JSON.stringify(st)})`);
    await p.evaluate(() => regen());
    check(await p.evaluate(() => document.querySelector('.gentle-box').open && S.fold.gentle === 'open'), 'раскрыл сам — так и остаётся');
    st = await stop();
    check(st.n === 1 && st.inside, `после пересборки — раскрыта, стоп-сигналы один раз (${JSON.stringify(st)})`);
    await p.tap('.gentle-box summary'); await p.waitForTimeout(150);
    st = await stop();
    check(st.n === 1 && st.shown && !st.inside && st.under, `свернул сам — стоп-сигналы снова под заголовком (${JSON.stringify(st)})`);
    await p.close();
  }
  for (const big of [false, true]) {
    const p = await fresh(360, 740);
    if (big) await p.addStyleTag({ content: 'html{font-size:200%}' });
    await ready(p); await p.tap('[data-fr-place="gym"]'); await ready(p); await p.tap('[data-fr-goal="mass"]'); await ready(p);
    const r = await p.evaluate(() => { const box = s => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom) }; };
      return { step: $('#first-run').dataset.step, next: box('#fr-next'), joint: box('[data-fr-fold="joint"]'), health: box('[data-fr-fold="health"]'), vh: innerHeight, scroll: $('#first-run').scrollTop }; });
    const nextOn = r.next.t >= 0 && r.next.b <= r.vh;
    if (!big) check(r.step === 'more' && nextOn && r.scroll === 0 && r.joint.b <= r.next.t && r.health.b <= r.next.t,
      `шаг 4 при 360 × 740: «Показать план», «Что беречь?» и «Здоровье» — на первом экране, кнопки не перекрываются (${JSON.stringify(r)})`);
    else check(r.step === 'more' && nextOn, `шаг 4 при 360 × 740 и шрифте 200 %: «Показать план» на экране (${JSON.stringify(r)})`);
    if (!big) {
      /* двойное касание «Что беречь?» — раскрыто, а не раскрыто и тут же свёрнуто */
      const c = { x: 180, y: Math.round((r.joint.t + r.joint.b) / 2) };
      await p.touchscreen.tap(c.x, c.y); await p.waitForTimeout(120); await p.touchscreen.tap(c.x, c.y); await p.waitForTimeout(700);
      const d = await p.evaluate(() => ({ open: $('[data-fr-fold="joint"]').getAttribute('aria-expanded'), panel: !$('#fr-fp-joint').hidden, protect: (FR.A.protect || []).join() }));
      check(d.open === 'true' && d.panel && !d.protect, `двойное касание «Что беречь?» раскрывает один раз и ничего не отмечает (${JSON.stringify(d)})`);
      /* одно касание через секунду — сворачивает, как раньше */
      await p.touchscreen.tap(c.x, c.y); await p.waitForTimeout(300);
      check(await p.evaluate(() => $('[data-fr-fold="joint"]').getAttribute('aria-expanded') === 'false'), 'следующее касание — сворачивает');
    }
    await p.close();
  }
}
