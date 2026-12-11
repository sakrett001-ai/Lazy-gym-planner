/* Проверки выпуска 4.123, часть Б, в браузере (план qa-plan-4.118.md, раздел 4.123; замечания Тимура и Веры, четвёртый прогон):
   кнопка плана одной строкой, один вид «выбрано» (светлая и тёмная тема), три радиуса на экранах, главная кнопка синяя,
   поля, флажки, ссылки и надстрочники одного вида, точки суставов на «Манекене» (настоящая объёмная графика), «Закрыть ×»
   у окон, честный текст копий журнала и таблиц, значки «Пауза» и «Разобрать технику» на низком экране подхода.
   Вызывается из tools/ui-check.mjs: run({browser, open, check, fakeFigures, file, errors}). Расчёты — tools/ui-4123b.test.js. */
const txt = s => (s || '').replace(/\s+/g, ' ').trim();

/* цвет токена — так, как его считает браузер (rgb(...)) */
const tokenColors = p => p.evaluate(() => {
  const d = document.createElement('div'); document.body.appendChild(d); const out = {};
  for (const k of ['accent', 'accent-soft', 'accent-ink', 'line', 'field-line', 'surface', 'surface-2', 'hot', 'muted', 'ink']) { d.style.color = `var(--${k})`; out[k] = getComputedStyle(d).color; }
  d.remove(); return out;
});
/* вид элемента: заливка, рамка, тень-рамка */
const look = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => { const c = getComputedStyle(e);
  return { sel, t: (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24), bg: c.backgroundColor, bc: c.borderTopColor, bw: parseFloat(c.borderTopWidth), bs: c.borderTopStyle, sh: c.boxShadow, color: c.color, r: c.borderTopLeftRadius, h: e.getBoundingClientRect().height, w: e.getBoundingClientRect().width, td: c.textDecorationLine, tt: c.textTransform, acc: c.accentColor }; }), sel);
/* «выбрано»: мягкая синяя заливка и рамка 2 px синим (своя рамка и/или тень внутрь) */
const ring = (x, T) => (x.bc === T.accent && x.bs !== 'none' ? x.bw : 0) + ((x.sh.match(new RegExp(`${T.accent.replace(/[()]/g, '\\$&')} 0px 0px 0px (\\d+)px inset`)) || [])[1] | 0);
const selected = (x, T) => x.bg === T['accent-soft'] && ring(x, T) >= 2 && x.color === T.ink;
/* все радиусы на экране — из трёх токенов, «пилюля» или круг */
const radii = p => p.evaluate(() => {
  const root = getComputedStyle(document.documentElement), ok = new Set(['0px', ...['--r-s', '--r-m', '--r-l'].map(k => root.getPropertyValue(k).trim())]), bad = [];
  const scope = document.querySelector('dialog[open]') || document;
  for (const e of [scope, ...scope.querySelectorAll('*')]) {
    if (!e.getClientRects || !e.getClientRects().length) continue;
    const c = getComputedStyle(e), r = e.getBoundingClientRect();
    for (const v of [c.borderTopLeftRadius, c.borderTopRightRadius, c.borderBottomRightRadius, c.borderBottomLeftRadius]) {
      if (ok.has(v) || /%/.test(v) || parseFloat(v) >= 99 || parseFloat(v) >= Math.min(r.width, r.height) / 2) continue;
      bad.push(`${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}.${[...e.classList].join('.')} ${v}`); break;
    }
  }
  return [...new Set(bad)].slice(0, 8);
});

export default async function run({ browser, open, check, fakeFigures, file, errors }) {
  /* ---------- п.1: кнопка плана — подпись одной строкой, «→» не одна на строке, число подходов второй строкой ---------- */
  const planState = (p, kind) => p.evaluate(async kind => {
    Object.assign(S, { mode: 'single', format: 'classic', goal: 'mass', level: 'mid', groups: ['chest'], count: 4, seed: 3, dur: null }); LOG.data = {}; try { localStorage.removeItem(WORKOUT_STORE); } catch (e) {} workout = null; regen();
    if (kind === 'start') return;
    document.querySelector('#start-workout').click();
    await new Promise(r => { const t = () => (typeof workout === 'object' && workout && workout.queue.length ? r() : setTimeout(t, 20)); t(); });
    const d = todayKey(), q = workout.queue, n = kind === 'cont' ? 3 : kind === 'part' ? 4 : q.length;
    for (const st of q.slice(0, n)) { const ss = LOG.data[st.it.ex.id] = LOG.data[st.it.ex.id] || []; let x = ss.find(z => z.d === d); if (!x) ss.push(x = { d, s: [] }); x.s[st.k] = [40, 10]; }
    workout.days = [d]; if (kind !== 'cont') workoutFinish(); saveWorkout(); closeWorkout(); regen();
  }, kind);
  /* строки подписи: сколько строк и стоит ли «→» на одной строке с предыдущим словом */
  const lines = p => p.evaluate(() => {
    const b = document.querySelector('#start-workout'), t = b.querySelector('.wip-t') || b, n = b.querySelector('.wip-n'), lh = parseFloat(getComputedStyle(t).lineHeight) || parseFloat(getComputedStyle(t).fontSize) * 1.2;
    const node = [...t.querySelectorAll('*'), t].flatMap(e => [...e.childNodes]).find(x => x.nodeType === 3 && x.textContent.includes('→')) || t.firstChild, s = node.textContent, i = s.lastIndexOf('→'), r = document.createRange();
    const top = k => { r.setStart(node, k); r.setEnd(node, k + 1); return Math.round(r.getBoundingClientRect().top); };
    let k = i - 1; while (k > 0 && /\s/.test(s[k])) k--;
    return { text: b.textContent.replace(/\s+/g, ' ').trim(), lines: Math.round(t.getBoundingClientRect().height / lh), arrowWithWord: top(i) === top(k), small: n ? n.textContent : null, smallBelow: n ? n.getBoundingClientRect().top >= t.getBoundingClientRect().bottom - 1 : null };
  });
  for (const w of [360, 390]) {
    const p = await open(w, 800);
    for (const kind of ['start', 'cont', 'part', 'done']) {
      await planState(p, kind);
      const r = await lines(p);
      const want = { start: /^Начать тренировку →$/, cont: /^Продолжить тренировку →\d+ из \d+ подходов$/, part: /^Тренировка завершена ✓ · итог →\d+ из \d+ подходов$/, done: /^Тренировка сделана ✓ · итог →$/ }[kind];
      check(want.test(r.text) && r.lines === 1 && r.arrowWithWord && (kind === 'cont' || kind === 'part' ? r.smallBelow : r.small === null),
        `кнопка плана, ${w} px, ${kind}: подпись одной строкой, «→» рядом со словом, число подходов — второй строкой (${JSON.stringify(r)})`);
    }
    await p.close();
  }
  {
    const p = await open(360, 800);
    await p.addStyleTag({ content: 'html{font-size:200%}' });
    for (const kind of ['cont', 'part', 'done']) {
      await planState(p, kind); const r = await lines(p);
      check(r.arrowWithWord, `кнопка плана, шрифт 200 %, ${kind}: перенос можно, но «→» не одна на строке (${JSON.stringify(r)})`);
    }
    await p.close();
  }

  /* ---------- п.2: один вид «выбрано» — светлая и тёмная темы ---------- */
  for (const dark of [false, true]) {
    const p = await open(390, 844);
    if (dark) await p.emulateMedia({ colorScheme: 'dark' });
    await p.evaluate(() => { S.fold.setup = false; S.protect = ['knees']; regen(); });
    const T = await tokenColors(p);
    const on = [], off = [];
    for (const s of ['.seg-b.on', '.views button.on', '.place.on', '.chip.on', '.pre.on', '.fold-seg button.on']) on.push(...await look(p, s));
    for (const s of ['#f-goal .seg-b:not(.on)', '.views button:not(.on)', '.place:not(.on):not(.place-add)', '#j-chips .chip:not(.on)', '.fold-seg button:not(.on)']) off.push(...(await look(p, s)).slice(0, 2));
    /* экран тренировки и разбор: вид фигуры, текущий подход, ракурсы */
    await p.evaluate(() => { S.protect = []; regen(); document.querySelector('#start-workout').click(); });
    await p.waitForFunction(() => typeof workout === 'object' && workout && document.querySelector('#workout-view').open, null, { timeout: 20000 });
    for (const s of ['.wv-figure button[aria-pressed="true"]', '.wv-set-chips .is-current']) on.push(...await look(p, s));
    off.push(...(await look(p, '.wv-figure button[aria-pressed="false"]')).slice(0, 1));
    await p.evaluate(() => { closeWorkout(); openMotionItem(previewItem('bbrow')); });
    await p.waitForFunction(() => document.querySelector('#motion-view').open, null, { timeout: 20000 });
    for (const s of ['#mv-figure button[aria-pressed="true"]', '#mv-cameras button[aria-pressed="true"]']) on.push(...await look(p, s));
    await p.evaluate(() => closeMotion());
    const badOn = on.filter(x => !selected(x, T)), badOff = off.filter(x => selected(x, T) || ring(x, T) >= 2);
    check(on.length >= 10 && !badOn.length && !badOff.length, `«выбрано» одного вида (${dark ? 'тёмная' : 'светлая'} тема): мягкая синяя заливка и рамка 2 px, тёмный текст; у невыбранного рамки 2 px нет (${on.length} выбранных; не так: ${JSON.stringify([...badOn, ...badOff].slice(0, 4))})`);
    /* главная кнопка — синяя в обеих темах; выбранное — не синей заливкой */
    const prim = await look(p, '#start-workout');
    check(prim[0]?.bg === T.accent && prim[0]?.color === T['accent-ink'] && on.every(x => x.bg !== T.accent), `главная кнопка синяя, выбранное — не синей заливкой (${dark ? 'тёмная' : 'светлая'} тема)`);
    await p.close();
  }

  /* ---------- п.3, п.4, п.5: радиусы, главная кнопка, поля, ссылки, надстрочники ---------- */
  {
    const p = await open(390, 844);
    const T = await tokenColors(p);
    await p.evaluate(() => { S.fold.setup = false; regen(); });
    const bad = { план: await radii(p) };
    await p.evaluate(() => { S.fold.cards = 'full'; regen(); }); bad['план, подробно'] = await radii(p);
    /* поля, ссылки, надстрочники в параметрах */
    const fields = [...await look(p, '#place-name'), ...await look(p, '.place-w input'), ...await look(p, '#h-age'), ...await look(p, '.card .lt-in')];
    const links = [...await look(p, '#fr-again'), ...await look(p, '.e-toggle'), ...await look(p, '.place-del')];
    const brows = [...await look(p, '.p-head .eyebrow'), ...await look(p, '.setup .lbl'), ...await look(p, '.lb-h:not(.cg-h)'), ...await look(p, '.cg-h.lb-h .cg-t')];
    /* общий вид полей не перебивает красную рамку ошибки */
    const inval = await p.evaluate(() => ['#h-age', '.place-w input'].map(s => { const e = document.querySelector(s); e.setAttribute('aria-invalid', 'true'); const c = getComputedStyle(e).borderTopColor; e.removeAttribute('aria-invalid'); return c; }));
    check(inval.every(c => c === T.hot), `поле с ошибкой — по-прежнему красной рамкой (${inval})`);
    /* «Точно удалить?» — красной рамкой */
    await p.click('.place-del'); const armed = (await look(p, '.place-del.armed'))[0];
    check(armed && armed.bc === T.hot && armed.bw >= 1 && armed.bg !== T.hot && armed.color === T.hot, `«Точно удалить?» — красной рамкой, не заливкой (${JSON.stringify(armed)})`);
    await p.evaluate(() => { S.view = 'journal'; regen(); }); bad['журнал'] = await radii(p);
    const jr = { save: (await look(p, '#b-form .btn:not(.btn-2)'))[0], go: (await look(p, '.empty .btn'))[0], sec: await look(p, '.j-tools .btn-2') };
    fields.push(...await look(p, '#b-form input'));
    check(jr.save?.bg === T.accent && jr.go?.bg === T.accent && jr.sec.length >= 3 && jr.sec.every(x => x.bg === T.surface && x.bw === 1 && x.bc === T.line),
      `журнал: «Записать» и «Перейти к плану» — синие (были тёмные), копии и таблицы — белые с серой рамкой (${JSON.stringify({ save: jr.save?.bg, go: jr.go?.bg, sec: jr.sec.map(x => x.bg) })})`);
    await p.evaluate(() => { S.view = 'plan'; regen(); document.querySelector('#start-workout').click(); });
    await p.waitForFunction(() => typeof workout === 'object' && workout && document.querySelector('#workout-view').open, null, { timeout: 20000 });
    bad['подход'] = await radii(p);
    const wv = { done: (await look(p, '#wv-done'))[0], close: (await look(p, '#wv-close'))[0] };
    brows.push(...await look(p, '#wv-active .wv-eyebrow'));
    await p.evaluate(() => { const d = todayKey(); for (const st of workout.queue) { const ss = LOG.data[st.it.ex.id] = LOG.data[st.it.ex.id] || []; let x = ss.find(z => z.d === d); if (!x) ss.push(x = { d, s: [] }); x.s[st.k] = [40, 8]; } workoutFinish(); });
    await p.waitForFunction(() => !document.querySelector('#wv-share').hidden, null, { timeout: 20000 });
    /* итог: одна синяя — «Вернуться к плану»; «Сохранить картинку итога» — рамкой */
    const fin = await p.evaluate(() => [...document.querySelectorAll('#wv-finish button')].filter(b => b.getClientRects().length).map(b => ({ id: b.id, bg: getComputedStyle(b).backgroundColor })));
    const blue = fin.filter(x => x.bg === T.accent), share = (await look(p, '#wv-share'))[0];
    check(wv.done?.bg === T.accent && blue.length === 1 && share?.bg !== T.accent && share?.bw >= 1, `экран тренировки: «Подход выполнен» — синяя; на итоге одна синяя кнопка, «Сохранить картинку итога» — рамкой (${JSON.stringify({ done: wv.done?.bg, fin })})`);
    await p.evaluate(() => { closeWorkout(); openMotionItem(previewItem('bbrow')); });
    await p.waitForFunction(() => document.querySelector('#motion-view').open, null, { timeout: 20000 });
    bad['разбор'] = await radii(p);
    const mclose = (await look(p, '#mv-close'))[0], checks = await look(p, '#motion-view input[type="checkbox"]');
    brows.push(...await look(p, '.mv-eyebrow'));
    check(checks.length >= 3 && checks.every(x => x.w === 18 && x.h === 18 && x.acc === T.accent), `флажки одного размера (18 px) и цвета, «Два ракурса» — тоже (${JSON.stringify(checks.map(x => [x.w, x.acc]))})`);
    await p.evaluate(() => closeMotion());
    /* окна: у каждого «Закрыть ×» вверху справа — как у разбора; закрывает окно; нижние кнопки на месте */
    const dlg = async (name, openIt, id, bottom, primary) => {
      await p.evaluate(openIt); await p.waitForFunction(id => document.querySelector('#' + id)?.open, id, { timeout: 10000 });
      const r = await p.evaluate(([id, bottom]) => { const d = document.querySelector('#' + id), x = d.querySelector('.dlg-x'), h = d.querySelector('h2'), dr = d.getBoundingClientRect(), xr = x?.getBoundingClientRect(), hr = h?.getBoundingClientRect();
        return { x: !!x, text: x?.textContent.replace(/\s+/g, ' ').trim(), right: xr && Math.round(dr.right - xr.right), top: xr && Math.round(xr.top - dr.top), row: xr && hr && hr.top < xr.bottom && xr.top < hr.bottom, bottom: !!d.querySelector('#' + bottom) }; }, [id, bottom]);
      const bx = (await look(p, `#${id} .dlg-x`))[0], pr = primary ? (await look(p, primary))[0] : null;
      bad[name] = await radii(p);
      fields.push(...await look(p, `#${id} input:not([type="radio"]):not([type="checkbox"]):not([type="file"]), #${id} select`));
      await p.click(`#${id} .dlg-x`); const closed = await p.evaluate(id => !document.querySelector('#' + id).open, id);
      check(r.x && r.text === 'Закрыть ×' && r.right >= 0 && r.right <= 24 && r.top >= 0 && r.top <= 24 && r.row && r.bottom && closed
        && bx.bc === mclose.bc && bx.bw === mclose.bw && bx.r === mclose.r && bx.bg === mclose.bg && (!pr || pr.bg === T.accent),
        `окно «${name}»: «Закрыть ×» вверху справа, в строке заголовка, вид — как у разбора; закрывает окно; нижняя кнопка на месте${primary ? ', главная — синяя' : ''} (${JSON.stringify({ ...r, closed, look: [bx.bc, bx.r, bx.bg], mv: [mclose.bc, mclose.r, mclose.bg], primary: pr?.bg })})`);
    };
    await dlg('Гриф и блины', () => openGear(), 'gear-view', 'gear-cancel', '#gear-save');
    /* запись снимает событие close окна (17-warmup.js), а браузер шлёт его отдельной задачей — через 10 мс после касания, не сразу:
       в повторе этих шагов на сборке 4.124.0 сразу после касания запись ещё стояла в 9 случаях из 15, через 50 мс — ни в одном (09.12.2026).
       Проверка падала в полном прогоне то и дело. Ждём событие, не дольше 3 с */
    check(await p.waitForFunction(() => !OverlayBack.has || !OverlayBack.has('gear'), null, { timeout: 3000 }).then(() => true, () => false), '«Закрыть ×» в «Гриф и блины» снимает запись окна в истории (системная «Назад» не закрывает уже закрытое)');
    await p.evaluate(() => { S.mode = 'program'; regen(); });
    await dlg('В календарь', () => openIcs(), 'ics-view', 'ics-cancel', '#ics-save');
    await p.evaluate(() => { S.customs = [{ id: 'v1', name: 'Мой', items: [{ id: 'pullup' }, { id: 'dbcurl' }] }]; S.custom = 'v1'; ensureCustoms(S); openCustom('v1'); S.mode = 'custom'; regen(); });
    await dlg('Выгрузить план', () => openPlanOut(), 'plan-out', 'po-close', '#po-save');
    await dlg('Загрузить план', () => openPlanIn(), 'plan-in', 'pi-close');
    check(wv.close && wv.close.bc === mclose.bc && wv.close.r === mclose.r && wv.close.bg === mclose.bg && /^К плану ×$/.test(txt(await p.textContent('#wv-close'))), '«К плану ×» на экране тренировки — того же вида, что «Закрыть ×»');
    /* первые вопросы: «← Назад» и «Пропустить» — кнопками того же вида */
    await p.evaluate(() => document.querySelector('#fr-again').click()); await p.waitForFunction(() => document.querySelector('#first-run').open, null, { timeout: 10000 });
    bad['первые вопросы'] = await radii(p);
    const skip = (await look(p, '#fr-skip'))[0];
    check(skip && skip.bc === mclose.bc && skip.r === mclose.r && skip.bg === mclose.bg, `первые вопросы: «Пропустить» вверху справа — того же вида, что «Закрыть ×» (${JSON.stringify(skip)})`);
    await p.evaluate(() => firstRunClose());
    const badR = Object.entries(bad).filter(([, v]) => v.length);
    check(!badR.length, `радиусы — только крупный, средний и малый (${Object.keys(bad).join(', ')}): ${JSON.stringify(badR)}`);
    const R = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--r-m').trim());
    /* 4.124 (ревью 4.123 Б, вопрос 6): рамка полей — свой токен --field-line, не ниже 3 : 1 (WCAG 1.4.11; 50-ui-4124b.css), а не --line карточек */
    const badF = fields.filter(x => x.h < 44 || x.r !== R || x.bc !== T['field-line'] || x.bw !== 1 || (x.bg !== T.surface && !/lt-in/.test(x.sel)));
    check(fields.length >= 15 && !badF.length, `поля ввода одного вида: высота от 44 px, рамка 1 px токеном рамки полей, средний радиус, белые (${fields.length}; не так: ${JSON.stringify(badF.slice(0, 3))})`);
    const badL = links.filter(x => x.color !== T.accent || x.td !== 'underline');
    check(links.length >= 3 && !badL.length, `ссылки одного вида: синие, подчёркнутые (${JSON.stringify(badL)})`);
    const badB = brows.filter(x => x.color !== T.muted || x.tt !== 'uppercase');
    check(brows.length >= 5 && !badB.length, `надстрочники одного вида: серые, прописными (было: «Атлас мышц» красным, на экранах тренировки и разбора — синим) (${JSON.stringify(badB.slice(0, 3))})`);
    /* значки: звук и пауза — линейные, без эмодзи */
    check(await p.evaluate(() => [...document.querySelectorAll('[data-rest-sound], #wv-rest-pause')].every(b => b.querySelector('svg.ui-i') && !/[\u{1F514}\u{1F515}⏸▶]/u.test(b.textContent))), '«Звук таймеров» и «Пауза отдыха» — линейные значки, без эмодзи');
    await p.close();
  }

  /* ---------- п.6: точки суставов на «Манекене» скрыты, «Суставы» включает; «Скелет» — с точками; красные метки на месте ---------- */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, freshMotion: true });
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(String(e)));
    try {
      await p.goto('file://' + file);
      await p.waitForFunction(() => typeof S === 'object' && typeof openMotionItem === 'function' && document.querySelector('#plan .card, #plan .empty'), null, { timeout: 120000 });
      await p.evaluate(() => { try { firstRunClose(); } catch (e) {} openMotionItem(previewItem('deadlift')); });
      const fig = () => p.evaluate(() => { const f = document.querySelector('#mv-stage .volume-figure'); return { view: motionPrefs.view, joints: f?.dataset.joints, stress: f?.dataset.stress, box: $('#mv-joints').checked, mq: motionPrefs.jointsMq, sk: f?.dataset.skeleton }; });
      const ready = await p.waitForFunction(() => document.querySelector('#mv-stage .volume-figure')?.dataset.joints, null, { timeout: 90000 }).then(() => true, () => false);
      const a = await fig();
      check(ready && a.view === 'mannequin' && a.joints === 'off' && a.stress === 'on' && !a.box, `разбор, «Манекен» (первый вход): точек суставов нет, «Суставы» не отмечен, красные метки нагрузки на месте (${JSON.stringify(a)})`);
      await p.click('#mv-joints');
      const b = await fig();
      check(b.joints === 'on' && b.box && b.mq === true && JSON.parse(await p.evaluate(() => localStorage.getItem('podhod.motion.v2'))).jointsMq === true, `«Суставы» на «Манекене» включает точки, выбор запоминается (${JSON.stringify(b)})`);
      await p.click('#mv-joints');
      await p.click('[data-mv-figure="skeleton"]');
      await p.waitForFunction(() => document.querySelector('#mv-stage .volume-figure')?.dataset.skeleton === 'on', null, { timeout: 90000 }).catch(() => {});
      const c = await fig();
      check(c.sk === 'on' && c.joints === 'on' && c.box && c.stress === 'on', `«Скелет»: точки суставов видны, как раньше, флажок «Суставы» — его выбор (${JSON.stringify(c)})`);
      await p.click('[data-mv-figure="mannequin"]');
      const d = await fig();
      check(d.joints === 'off' && !d.box, `снова «Манекен» — без точек, флажок снят (${JSON.stringify(d)})`);
      /* экран тренировки: «Манекен» без точек, метки на месте */
      await p.evaluate(() => { closeMotion(); Object.assign(S, { view: 'plan', mode: 'custom' }); S.customs = [{ id: 'j1', name: 'Суставы', items: [{ id: 'deadlift' }] }]; S.custom = 'j1'; ensureCustoms(S); regen(); document.querySelector('#start-workout').click(); });
      const w = await p.waitForFunction(() => document.querySelector('#wv-stage .volume-figure')?.dataset.joints, null, { timeout: 90000 }).then(() => p.evaluate(() => ({ joints: document.querySelector('#wv-stage .volume-figure').dataset.joints, stress: document.querySelector('#wv-stage .volume-figure').dataset.stress })), () => null);
      check(w && w.joints === 'off' && w.stress === 'on', `экран тренировки, «Манекен»: точек суставов нет, красные метки нагрузки на месте (${JSON.stringify(w)})`);
    } finally { await ctx.close(); }
  }

  /* ---------- п.8: копия журнала и таблицы — честный текст, ссылка на файл не отзывается сразу ---------- */
  {
    const p = await open(390, 844);
    await p.evaluate(() => { LOG.data = { bbbench: [{ d: todayKey(), s: [[40, 10]] }] }; S.view = 'journal'; regen();
      window.__urls = []; const make = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { const u = make(b); window.__urls.push(u); return u; }; });
    for (const [id, re] of [['#exp-csv', /^lazy-gym-log-[\d-]+\.csv$/], ['#exp-json', /^lazy-gym-backup-[\d-]+\.json$/], ['#exp-body', /^lazy-gym-body-[\d-]+\.csv$/]]) {
      const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.click(id)]);
      await p.waitForFunction(() => document.querySelector('#j-msg').textContent.length > 0, null, { timeout: 5000 });
      const msg = await p.textContent('#j-msg'), name = dl.suggestedFilename();
      /* ссылка жива и после 1,5 с (прежний срок отзыва): ждём именно время — оно и есть проверяемое условие */
      await p.waitForTimeout(1700);
      const alive = await p.evaluate(() => fetch(window.__urls.at(-1)).then(r => r.ok, () => false));
      check(re.test(name) && msg.startsWith(`Если браузер скачал файл (${name}), он в папке «Загрузки» (на Android — «Мои файлы» или «Файлы» → «Загрузки»).`) && !/сохранен/.test(msg) && alive,
        `«${await p.textContent(id)}»: файл скачивается; текст — «если браузер скачал файл — он в «Загрузках»», не «сохранена»; ссылка на файл жива и через 1,7 с (${JSON.stringify({ name, msg, alive })})`);
      await p.evaluate(() => { document.querySelector('#j-msg').textContent = ''; });
    }
    await p.close();
  }

  /* ---------- п.9: «Пауза» и «Разобрать технику» — значками на низком экране телефона, подписью — на высоком ---------- */
  for (const [w, h, icons] of [[360, 664, true], [390, 740, true], [390, 844, false]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(String(e)));
    try {
      await p.goto('file://' + file); await p.waitForFunction(() => typeof S === 'object' && typeof regen === 'function', null, { timeout: 60000 });
      await fakeFigures(p);
      await p.evaluate(() => { try { firstRunClose(); } catch (e) {} Object.assign(S, { view: 'plan', mode: 'single', groups: ['quads', 'glutes'], count: 4, seed: 3 }); LOG.data = {}; regen(); document.querySelector('#start-workout').click(); });
      await p.waitForFunction(() => document.querySelector('#workout-view').open && document.querySelector('#wv-technique').getBoundingClientRect().width > 0, null, { timeout: 20000 });
      const r = await p.evaluate(() => [...document.querySelectorAll('#wv-motion, #wv-technique')].map(b => { const r = b.getBoundingClientRect(), t = b.querySelector('.wv-tool-t'), i = b.querySelector('.ui-i');
        return { w: Math.round(r.width), h: Math.round(r.height), text: t.textContent, textShown: t.getBoundingClientRect().width > 2, icon: getComputedStyle(i).display !== 'none', title: b.title, name: b.getAttribute('aria-label') }; }));
      const ok = r.length === 2 && r.every(x => x.text && x.title && x.name === x.text && (icons ? x.w <= 46 && x.h >= 44 && x.icon && !x.textShown : x.textShown && !x.icon));
      check(ok && r[0].text === 'Пауза' && r[1].text === 'Разобрать технику ↗', `экран подхода ${w} × ${h}: «Пауза» и «Разобрать технику» — ${icons ? 'значками 44 × 44, подпись — для диктора и подсказкой' : 'подписью, как раньше'} (${JSON.stringify(r)})`);
      if (icons) {
        await p.click('#wv-motion');
        const s = await p.evaluate(() => ({ text: document.querySelector('#wv-motion .wv-tool-t').textContent, title: document.querySelector('#wv-motion').title, name: document.querySelector('#wv-motion').getAttribute('aria-label'), pressed: document.querySelector('#wv-motion').hasAttribute('aria-pressed') }));
        check(s.text === 'Воспроизвести' && s.title === 'Воспроизвести' && s.name === 'Воспроизвести' && !s.pressed, `значок паузы на сцене: после нажатия — «Воспроизвести» (подпись и подсказка), без aria-pressed (${JSON.stringify(s)})`);
      }
    } finally { await ctx.close(); }
  }
}
