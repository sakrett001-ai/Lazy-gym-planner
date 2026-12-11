/* Проверки выпуска 4.127, часть Б, в браузере (пятый прогон тестеров, сборка 4.124.0; решения владельца 11.12.2026):
   · Кира Н1 — QR-код плана и на телефоне с меню «Поделиться»: после отправки и после отмены — под кнопкой (и в «Выгрузить»);
   · Ксения Н5 — ссылка с прилипшей «)» открывает план;
   · Кира Н6, Н7, Н9, Н10 — окно «План по ссылке» сверху (фокус на заголовке, 390 × 844 и 360 × 740), заметка автора, время
     у планки, место «Дом»; после «Добавить» касанием — без рамки у названия, с клавиатуры — рамка; «Закрыть» — строка «Вам
     прислали план… Посмотреть · Не нужно», она же после обновления вкладки;
   · Руслан Н2 — план в фунтах по ссылке у получателя в кг: 102,5 / 142,5 / 182,5 / 200 / 225;
   · пп. 8, 9 — «В календарь» у программы по ссылке (под планом и на итоге), окно — с текущей недели цикла;
   · п. 10 — ✓ в таблице карточки с пустыми повторами: вопрос «Записать цель подхода — 8 повторов?», «Записать» / «Вписать»,
     фокус и диктор; английская версия.
   Вызывается из tools/ui-check.mjs: run({browser, check, fakeFigures, file, errors}). Расчёты — tools/links-4127b.test.js. */
import path from 'node:path';

export default async function run({ browser, check, fakeFigures, file, errors }) {
  const en = path.join(path.dirname(file), 'lazy-gym-planner-offline-en.html');
  /* телефон: касания; firstRun — чистый телефон (мастер первого запуска не закрывается сам) */
  const phone = async ({ w = 390, h = 844, firstRun = false, url = file, hash = '' } = {}) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ru-RU', firstRun });
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(String(e))); p.on('close', () => ctx.close().catch(() => {}));
    /* ссылка на план — в адресе при запуске, как у подписчицы, открывшей её из мессенджера */
    await p.goto('file://' + url + hash);
    if (hash) await p.waitForSelector('#plan-in[open]', { timeout: 30000 });
    await p.waitForFunction(() => typeof S === 'object' && typeof planLinkUrl === 'function', null, { timeout: 30000 });
    await fakeFigures(p);
    return p;
  };
  const tap = async (p, sel) => {
    const c = await p.evaluate(s => { const e = document.querySelector(s); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
    await p.touchscreen.tap(...c);
  };
  const linkOpen = async (p, hash) => { await p.evaluate(h => { location.hash = h; }, hash); await p.waitForSelector('#plan-in[open]', { timeout: 30000 }); };

  /* ---------- отправитель: свой план Киры (Дом, только гантели, заметка, планка), неделя, план Руслана в фунтах ---------- */
  const A = await phone();
  const L = await A.evaluate(async () => {
    try { firstRunClose(); } catch (e) {}
    const h = u => u.slice(u.indexOf('#'));
    S.places.find(p => p.id === 'home').equip = ['db']; S.place = 'home'; ensurePlaces(S);
    Object.assign(S, { mode: 'custom', customs: [{ id: 'k1', name: 'Попа и пресс дома', goal: 'cut', format: 'classic', level: 'beg', place: 'home', note: '3 раза в неделю, Пн/Ср/Пт. Разминка обязательно!',
      items: [{ id: 'glutebridge1' }, { id: 'bridge' }, { id: 'revlunge' }, { id: 'rdl' }, { id: 'crunch' }, { id: 'plank' }] }], custom: 'k1' });
    ensureCustoms(S); loadPlanSettings(); regen();
    const own = h(await planLinkUrl(currentLinkObject()));
    Object.assign(S, { mode: 'program', days: 3, split: 'full', goal: 'cut', level: 'beg', week: 1 }); regen();
    const week = h(await planLinkUrl(currentLinkObject()));
    S.units = 'lb'; S.place = 'gym'; ensurePlaces(S);
    const kg = [225, 315, 405, 440, 495].map(v => Math.round(v * 0.45359237 * 1e5) / 1e5);
    Object.assign(S, { mode: 'custom', customs: [{ id: 'r1', name: 'Пт тяга', goal: 'strength', format: 'classic', level: 'adv', place: 'gym', items: [{ id: 'deadlift', sets: 5, reps: '5/3/1/1/3', kg, ku: 'lb' }] }], custom: 'r1' });
    ensureCustoms(S); loadPlanSettings(); ensurePlaces(S); regen();
    const lb = h(await planLinkUrl(currentLinkObject()));
    S.units = 'kg'; saveSettings();
    return { own, week, lb };
  });

  /* ---------- п. 1 (Кира Н1): QR-код после меню «Поделиться» — и после отмены, и после отправки ---------- */
  for (const mode of ['abort', 'ok']) {
    await A.evaluate(m => {
      navigator.share = async d => { window.__shared = d; if (m === 'abort') throw new DOMException('Share canceled', 'AbortError'); };
      S.customs = [{ id: 'k2', name: 'Попа и пресс дома', items: [{ id: 'bridge' }, { id: 'plank' }] }]; S.custom = 'k2'; S.mode = 'custom'; ensureCustoms(S); loadPlanSettings(); regen();
    }, mode);
    await tap(A, '#plan-share');
    await A.waitForFunction(() => !!window.__shared && !!document.querySelector('#plan-qr:not([hidden]) svg.qr'), null, { timeout: 10000 }).catch(() => {});
    const q = await A.evaluate(() => ({ qr: !!document.querySelector('#plan-qr:not([hidden]) svg.qr'), label: document.querySelector('#plan-qr svg')?.getAttribute('aria-label') || '',
      cap: document.querySelector('#plan-qr figcaption')?.textContent || '', msg: $('#copy-msg').textContent, url: (window.__shared || {}).url || '' }));
    check(q.qr && q.label === 'QR-код ссылки на план' && q.cap === 'Наведите камеру телефона на код — план откроется на нём.' && q.msg === (mode === 'abort' ? 'Отправка отменена.' : '') && /#plan=y/.test(q.url),
      `телефон с «Поделиться», ${mode === 'abort' ? 'отмена' : 'отправлено'}: под кнопкой QR-код той же ссылки (Кира Н1) (${JSON.stringify({ ...q, url: q.url.slice(0, 40) })})`);
    await A.evaluate(() => { window.__shared = null; });
  }
  /* «Выгрузить» → «Поделиться» — тоже код */
  await A.evaluate(() => { openPlanOut(); });
  await A.click('#po-share');
  await A.waitForFunction(() => !!document.querySelector('#po-qr:not([hidden]) svg.qr'), null, { timeout: 10000 }).catch(() => {});
  check(await A.evaluate(() => !!document.querySelector('#po-qr:not([hidden]) svg.qr') && $('#po-msg').textContent === 'Отправлено.'), '«Выгрузить» → «Поделиться»: после меню — QR-код ссылки');
  await A.close();

  /* ---------- пп. 2, 3: чистый телефон, ссылка с «)»: окно сверху, заметка, планка, место «Дом»; «Закрыть» — строка ---------- */
  {
    const p = await phone({ firstRun: true, hash: L.own + ')' });
    await p.waitForTimeout(300);
    const o = await p.evaluate(() => { const d = $('#plan-in'), h = d.querySelector('h2'), dr = d.getBoundingClientRect(), hr = h.getBoundingClientRect(), hint = d.querySelector('.gear-hint').getBoundingClientRect();
      return { err: !!d.querySelector('.warn'), scroll: d.scrollTop, focus: document.activeElement === h, h2: hr.top >= dr.top - 1, hint: hint.bottom <= innerHeight, outline: getComputedStyle(h).outlineStyle,
        note: d.querySelector('.pi-note')?.textContent || '', plank: [...d.querySelectorAll('.pi-items li')].map(li => li.textContent.replace(/\s+/g, ' ').trim()).find(t => /^Планка/.test(t)) || '',
        setup: d.querySelector('.pi-plan small')?.textContent || '' }; });
    check(!o.err && o.scroll === 0 && o.focus && o.h2 && o.hint && o.outline === 'none', `ссылка с «)» открывает план (Ксения Н5); окно сверху, фокус на заголовке без рамки (Кира Н6) (${JSON.stringify(o)})`);
    check(o.note === 'Заметка: 3 раза в неделю, Пн/Ср/Пт. Разминка обязательно!' && o.plank === 'Планка на предплечьях 2 × 20–30 с' && /место: Дом$/.test(o.setup),
      `окно ссылки: заметка автора (Н9), у планки «2 × 20–30 с», место «Дом» (Н10) (${JSON.stringify(o)})`);
    /* «Закрыть» — вопросы первого запуска; после них над планом строка, «Посмотреть» открывает окно снова */
    await tap(p, '#pi-close');
    await p.waitForFunction(() => $('#first-run').open, null, { timeout: 10000 }).catch(() => {});
    await p.evaluate(() => firstRunClose());
    await p.waitForSelector('#pl-later', { timeout: 10000 }).catch(() => {});
    const l = await p.evaluate(() => ({ text: $('#pl-later')?.textContent.replace(/\s+/g, ' ').trim() || '', btns: [...document.querySelectorAll('#pl-later button')].map(b => b.textContent) }));
    check(l.text === 'Вам прислали план «Попа и пресс дома» — он ещё не добавлен.ПосмотретьНе нужно' && l.btns.join() === 'Посмотреть,Не нужно', `«Закрыть» не теряет план: строка над планом (Кира Н7) (${JSON.stringify(l)})`);
    await tap(p, '[data-pl-later="open"]');
    await p.waitForSelector('#plan-in[open]', { timeout: 10000 }).catch(() => {});
    check(await p.evaluate(() => !!document.querySelector('#plan-in[open]') && /Попа и пресс дома/.test($('#plan-in').textContent) && $('#plan-in').scrollTop === 0), '«Посмотреть» — то же окно, сверху');
    await tap(p, '#pi-close'); await p.waitForTimeout(300);
    /* обновили вкладку — строка на месте */
    await p.reload(); await p.waitForFunction(() => typeof S === 'object' && !!document.querySelector('#pl-later'), null, { timeout: 30000 }).catch(() => {});
    check(await p.evaluate(() => !!document.querySelector('#pl-later') && !document.querySelector('#plan-in[open]')), 'после обновления вкладки строка «Вам прислали план…» на месте, окно само не открывается');
    await fakeFigures(p);
    await tap(p, '[data-pl-later="no"]');
    check(await p.evaluate(() => !document.querySelector('#pl-later') && document.activeElement && document.activeElement.id === 'plan-share'), '«Не нужно» — строки нет, фокус на «Поделиться планом»');
    await p.reload(); await p.waitForFunction(() => typeof S === 'object' && !!document.querySelector('#plan .card, #plan .empty'), null, { timeout: 30000 }).catch(() => {});
    check(await p.evaluate(() => !document.querySelector('#pl-later')), 'и после обновления — её нет');
    await p.close();
  }
  /* «Добавить» касанием: место «Дом», без «Дом (2)»; название плана в фокусе без рамки; с клавиатуры — с рамкой */
  for (const keys of [false, true]) {
    const p = await phone({ firstRun: true, hash: L.own });
    if (keys) { await p.focus('#pi-add'); await p.keyboard.press('Enter'); } else await tap(p, '#pi-add');
    await p.waitForFunction(() => !document.querySelector('#plan-in[open]') && document.activeElement && document.activeElement.classList.contains('p-title'), null, { timeout: 15000 }).catch(() => {});
    const a = await p.evaluate(() => { const t = document.activeElement, cs = getComputedStyle(t); return { title: t.classList.contains('p-title'), outline: cs.outlineStyle, place: placeOf().name, places: S.places.map(x => x.name).join(), line: !!document.querySelector('#pl-later') }; });
    check(a.title && a.outline === (keys ? 'solid' : 'none') && a.place === 'Дом' && !/Дом \(2\)/.test(a.places) && !a.line,
      `«Добавить» ${keys ? 'с клавиатуры — рамка у названия' : 'касанием — без рамки у названия'}, место «Дом» (Кира Н10) (${JSON.stringify(a)})`);
    await p.close();
  }
  /* неделя на 360 × 740: заголовок и «Вам прислали план» на первом экране */
  {
    const p = await phone({ w: 360, h: 740, firstRun: true, hash: L.week }); await p.waitForTimeout(300);
    const o = await p.evaluate(() => { const d = $('#plan-in'), hint = d.querySelector('.gear-hint').getBoundingClientRect(), h = d.querySelector('h2').getBoundingClientRect(); return { scroll: d.scrollTop, h2: h.top >= 0, hint: hint.top >= 0 && hint.bottom <= innerHeight }; });
    check(o.scroll === 0 && o.h2 && o.hint, `неделя по ссылке, 360 × 740: окно сверху, видно «Вам прислали план» (Кира Н6) (${JSON.stringify(o)})`);
    /* пп. 8, 9: программа по ссылке — «В календарь» под планом и на итоге; окно календаря — с текущей недели цикла */
    await tap(p, '#pi-add');
    await p.waitForFunction(() => !document.querySelector('#plan-in[open]') && S.mode === 'custom', null, { timeout: 15000 }).catch(() => {});
    await fakeFigures(p);
    const b = await p.evaluate(() => !!document.querySelector('#plan #ics-open'));
    await tap(p, '#ics-open');
    const c = await p.evaluate(() => ({ open: !!document.querySelector('#ics-view[open]'), hint: [...document.querySelectorAll('#ics-view .gear-hint')].map(x => x.textContent).join(' | ') }));
    check(b && c.open && /по дням сплита \(Пн, Ср, Пт\)/.test(c.hint) && /текущая неделя цикла: 1 · вход/.test(c.hint), `программа по ссылке: «В календарь» под планом, окно — её дни и текущая неделя цикла (${JSON.stringify(c)})`);
    await p.evaluate(() => $('#ics-view').close());
    await p.evaluate(() => { for (const c of S.customs) c.week = 3; saveSettings(); regen(); openIcs(); });
    check(await p.evaluate(() => /текущая неделя цикла: 3 · пик/.test($('#ics-view').textContent)), 'неделя цикла программы — 3: окно календаря начинается с неё');
    await p.evaluate(() => { $('#ics-view').close(); weekFinishLine(); });
    check(await p.evaluate(() => !!document.querySelector('#wv-finish-next #wv-finish-ics')), 'экран итога у программы по ссылке: «Следующая…» и «В календарь»');
    await p.close();
  }
  /* ---------- п. 4 (Руслан Н2): фунты по ссылке у получателя в кг ---------- */
  {
    const p = await phone();
    await p.evaluate(() => firstRunClose());
    await linkOpen(p, L.lb);
    const t = await p.evaluate(() => [...document.querySelectorAll('#plan-in .pi-items small')].map(x => x.textContent.replace(/ /g, ' ')).join(' | '));
    check(t === '5 × 5/3/1/1/3 · 102,5 / 142,5 / 182,5 / 200 / 225 кг', `план в фунтах по ссылке у получателя в кг — шагом штанги (${t})`);
    await p.close();
  }
  /* ---------- п. 10: ✓ в таблице карточки с пустыми повторами — вопрос (ru и en) ---------- */
  for (const lang of ['ru', 'en']) {
    const T = lang === 'en' ? { q: 'Reps not entered. Log the set goal — 8 reps?', yes: 'Log', fix: 'Type it in', q2: 'Reps not entered. Log 9 reps, as in the last set?' }
      : { q: 'Повторы не вписаны. Записать цель подхода — 8 повторов?', yes: 'Записать', fix: 'Вписать', q2: 'Повторы не вписаны. Записать 9 повторов, как в прошлом подходе?' };
    const p = await phone({ url: lang === 'en' ? en : file });
    await p.evaluate(() => {
      try { firstRunClose(); } catch (e) {}
      S.units = 'kg'; S.place = 'gym'; ensurePlaces(S);
      Object.assign(S, { mode: 'custom', customs: [{ id: 't', name: 'T', goal: 'mass', level: 'mid', items: [{ id: 'bbbench', sets: 3, reps: '8', kg: [60] }, { id: 'dbbench', sets: 3 }] }], custom: 't' });
      ensureCustoms(S); loadPlanSettings(); LOG.data = {}; S.fold.cards = 'full'; regen();
    });
    await fakeFigures(p);
    await tap(p, '.c-log[data-log="bbbench"] [data-tick][data-k="0"]');
    await p.waitForSelector('.c-log[data-log="bbbench"] .lt-kq', { timeout: 5000 }).catch(() => {});
    const a = await p.evaluate(() => { const g = document.querySelector('.c-log[data-log="bbbench"] .lt-kq'); if (!g) return null; const lab = document.getElementById(g.getAttribute('aria-labelledby'));
      return { role: g.getAttribute('role'), label: lab && lab.textContent, btns: [...g.querySelectorAll('button')].map(b => b.textContent), focus: document.activeElement.dataset.kgfix || '', logged: !!(LOG.data.bbbench || []).length }; });
    check(a && a.role === 'group' && a.label === T.q && a.btns.join() === `${T.yes},${T.fix}` && a.focus === 'bbbench' && !a.logged,
      `${lang}: ✓ с пустыми повторами — вопрос «${T.q}», фокус на «${T.fix}», диктору — вопрос (группа с названием); ничего не записано (${JSON.stringify(a)})`);
    await tap(p, '.c-log[data-log="bbbench"] [data-kgyes]');
    const y = await p.evaluate(() => ({ s: (todaySession('bbbench', false) || { s: [] }).s.filter(Boolean), ask: !!document.querySelector('.c-log[data-log="bbbench"] .lt-kq'), reps: document.querySelector('#rp-bbbench-0').value }));
    check(y.s.length === 1 && y.s[0][0] === 60 && y.s[0][1] === 8 && !y.ask && y.reps === '8', `${lang}: «${T.yes}» — записано 60 × 8 (${JSON.stringify(y)})`);
    await p.evaluate(() => { if (typeof stopRest === 'function') stopRest(); });
    await tap(p, '.c-log[data-log="bbbench"] [data-tick][data-k="1"]');
    await p.waitForSelector('.c-log[data-log="bbbench"] .lt-kq', { timeout: 5000 }).catch(() => {});
    await tap(p, '.c-log[data-log="bbbench"] [data-kgfix]');
    check(await p.evaluate(() => document.activeElement && document.activeElement.id === 'rp-bbbench-1' && !document.querySelector('.c-log[data-log="bbbench"] .lt-kq')), `${lang}: «${T.fix}» — курсор в поле повторов, вопроса нет`);
    /* диапазон: первый подход — ошибка; второй — «как в прошлом подходе» */
    await p.evaluate(() => { document.querySelector('#kg-dbbench-0').value = '20'; });
    await tap(p, '.c-log[data-log="dbbench"] [data-tick][data-k="0"]');
    const e = await p.evaluate(() => ({ err: document.querySelector('.c-log[data-log="dbbench"] .lt-err')?.textContent || '', ask: !!document.querySelector('.c-log[data-log="dbbench"] .lt-kq') }));
    check(!e.ask && e.err === (lang === 'en' ? 'Enter a whole number of reps completed.' : 'Укажите целое количество выполненных повторов.'), `${lang}: диапазон «8–12», первый подход без повторов — ошибка, не вопрос (${JSON.stringify(e)})`);
    await p.fill('#rp-dbbench-0', '9'); await tap(p, '.c-log[data-log="dbbench"] [data-tick][data-k="0"]');
    await p.evaluate(() => { if (typeof stopRest === 'function') stopRest(); });
    await tap(p, '.c-log[data-log="dbbench"] [data-tick][data-k="1"]');
    await p.waitForSelector('.c-log[data-log="dbbench"] .lt-kq', { timeout: 5000 }).catch(() => {});
    check(await p.evaluate(q => document.querySelector('.c-log[data-log="dbbench"] .lt-kq .lt-cft')?.textContent === q, T.q2), `${lang}: второй подход — «${T.q2}»`);
    /* вписали повторы — вопрос уходит */
    await p.fill('#rp-dbbench-1', '10');
    check(await p.evaluate(() => !document.querySelector('.c-log[data-log="dbbench"] .lt-kq')), `${lang}: вписали повторы — вопроса нет`);
    await p.close();
  }
}
