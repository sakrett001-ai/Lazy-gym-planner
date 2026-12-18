/* Проверки выпуска 4.118, часть А (план qa-plan-4.112.md, раздел 4.118: прочность данных, диктор, ярды, QR-код и плотная
   ссылка) в браузере. Вызывается из tools/ui-check.mjs: run({browser, open, check, fakeFigures, file, errors}).
   Расчёты без браузера — tools/data-4118.test.js, tools/yards.test.js, tools/plan-link-dense.test.js, tools/qr.test.js. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const tick = ms => new Promise(r => setTimeout(r, ms));
const b64u = s => Buffer.from(s).toString('base64url');

export default async function run({ browser, open, check, fakeFigures, file, errors }) {
  /* Страница с хранилищем, заданным до запуска. Засев — со страницы-зонда (пустой файл file://: у всех file:// одно
     хранилище), а не сценарием до кода страницы: под нагрузкой полной проверки запись в хранилище таким сценарием изредка
     приводила к тому, что записанное страницей потом пропадало после перезагрузки (отметка «засеяно» в sessionStorage
     терялась — журнал засевался заново, и «Удалить испорченное» «возвращалось»; так же — в ui-check-4119b.mjs). Обёртка
     «старый вид фигуры» ui-check.mjs тоже пишет в хранилище при запуске — здесь она не нужна (freshMotion). */
  const probeFile = path.join(os.tmpdir(), 'lgp-ui-check-probe.html');
  fs.writeFileSync(probeFile, '<!doctype html><meta charset="utf-8"><title>probe</title>');
  const seed = async (store, { width = 390, height = 844, hash = '', init = '' } = {}) => {
    const ctx = await browser.newContext({ viewport: { width, height }, freshMotion: true });
    if (init) await ctx.addInitScript(x => { (0, eval)(x); }, init);
    const z = await ctx.newPage(); await z.goto('file://' + probeFile);
    await z.evaluate(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, store);
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(String(e))); p.on('close', () => ctx.close().catch(() => {}));
    p.probe = z;
    await p.goto('file://' + file + hash);
    await p.waitForFunction(() => (typeof BOOT === 'object' && BOOT.phase === 'done') || document.querySelector('.rescue'), null, { timeout: 120000 }).catch(() => {});
    await tick(300);
    return p;
  };
  /* перезагрузка — когда нужная запись видна из другого документа (зонд), и с ожиданием именно нового документа */
  const reload = async (p, fn) => {
    if (fn) await p.probe.waitForFunction(fn, null, { timeout: 30000, polling: 200 }).catch(() => {});
    await p.evaluate(() => { window.__lgpOld = 1; }); await p.reload();
    await p.waitForFunction(() => !window.__lgpOld && typeof BOOT === 'object' && BOOT.phase === 'done', null, { timeout: 120000 }).catch(() => {}); await tick(300);
  };
  const note = p => p.evaluate(() => ($('#keep-notes')?.textContent || '').replace(/\s+/g, ' ').trim());
  const LOG = JSON.stringify({ bbbench: [{ d: '2026-11-02', s: [[60, 8], [60, 8]] }, { d: '2026-11-05', s: [[62.5, 8]] }], squat: [{ d: '2026-11-02', s: [[80, 5]] }] });

  /* ---------- п.1: прочность данных (Ксения 1, 4, 7, 11) ---------- */
  {
    /* обрезанный журнал: плашка, «Удалить» с переспросом — после перезагрузки ни плашки, ни отложенного */
    const p = await seed({ 'podhod.log.v1': LOG.slice(0, 90), 'podhod.planSeen.v1': '1' });
    check(/Журнал в памяти браузера был обрезан — уцелело записей: 2\..*Если есть резервная копия/.test(await note(p)), `обрезанный журнал: плашка и что делать (${await note(p)})`);
    await p.evaluate(() => { const b = document.querySelector('[data-keep="drop"]'); b.click(); b.click(); });
    /* исправленный журнал записан ещё при запуске, отложенное стёрто; перезагрузка — когда это видно из другого документа */
    const fixed = await p.evaluate(() => { try { return Object.keys(JSON.parse(localStorage.getItem('podhod.log.v1'))).length > 0 && !localStorage.getItem('podhod.broken.v1'); } catch (e) { return false; } });
    await reload(p, () => { try { return Object.keys(JSON.parse(localStorage.getItem('podhod.log.v1'))).length > 0 && !localStorage.getItem('podhod.broken.v1'); } catch (e) { return false; } });
    const r = await p.evaluate(() => ({ note: ($('#keep-notes')?.textContent || '').trim(), broken: localStorage.getItem('podhod.broken.v1'), log: Object.keys(JSON.parse(localStorage.getItem('podhod.log.v1'))) }));
    check(fixed && !r.note && !r.broken && r.log.includes('bbbench'), `«Удалить испорченное» не возвращается после перезагрузки (Ксения 1): ${JSON.stringify({ fixed, ...r })}`);
    await p.close();
    /* испорченная начатая тренировка — сказано, что продолжить её нельзя; отложена */
    const w = await seed({ 'podhod.workout.v3': '{"stamp":"[\\"single\\",0,1,\\"cl', 'podhod.log.v1': LOG, 'podhod.planSeen.v1': '1' });
    const t = await note(w);
    check(/Начатая тренировка в памяти браузера не читалась — продолжить её нельзя\. Записанные подходы — в журнале\./.test(t) && /Скачать испорченное/.test(t)
      && await w.evaluate(() => JSON.parse(localStorage.getItem('podhod.broken.v1')).some(x => x.key === 'podhod.workout.v3')), `испорченная начатая тренировка — плашка (Ксения 7): ${t}`);
    await w.close();
    /* код упражнения «constructor» в ссылке — окно плана открывается, упражнение названо неизвестным (Ксения 4) */
    const plan = { format: 'lazy-gym-planner/plans', version: 1, plans: [{ name: 'Тест', goal: 'mass', items: [{ id: 'constructor', sets: 3 }, { id: 'bbbench', sets: 3, reps: '8' }] }] };
    const k = await seed({ 'podhod.planSeen.v1': '1', 'podhod.settings.v1': '{"goal":"mass"}' }, { hash: '#plan=j' + b64u(JSON.stringify(plan)) });
    await k.waitForFunction(() => document.querySelector('#plan-in[open]'), null, { timeout: 10000 }).catch(() => {});
    check(await k.evaluate(() => /неизвестны упражнения: constructor/.test(document.querySelector('#plan-in[open]')?.textContent || '')), 'ссылка с кодом «constructor» — окно плана, упражнение неизвестно (Ксения 4)');
    await k.close();
    /* экран «Приложение не открылось» (Ксения 11): ошибка браузера — в «Подробностях», приложение под экраном скрыто */
    const before = errors.length;
    const d = await seed({ 'podhod.log.v1': LOG }, { init: `Object.defineProperty(window, 'PODHOD_LOCALE', { configurable: true, set(v) { this.__loc = v; }, get() { throw new Error('boom'); } });` });
    await d.waitForSelector('.rescue', { timeout: 20000 }).catch(() => {});
    const s = await d.evaluate(() => ({ lead: document.querySelector('.rescue p')?.textContent || '', det: !!document.querySelector('.rescue details.rescue-err:not([hidden])'), open: document.querySelector('.rescue details')?.open,
      shown: [...document.querySelectorAll('.rescue p')].filter(x => x.checkVisibility()).map(x => x.textContent).join(' '), wrap: document.querySelector('.wrap')?.hidden }));
    check(/^Что-то в сохранённых данных приложение не смогло прочитать\./.test(s.lead) && s.det && !s.open && !/boom|Ошибка/.test(s.shown) && s.wrap === true,
      `экран спасения: по-русски, ошибка свёрнута в «Подробности для разработчика», приложение под ним скрыто (${JSON.stringify(s)})`);
    await d.close();
    errors.splice(before);
  }

  /* ---------- п.2: диктор (Галина 4, 7, 8) ---------- */
  {
    const w = await open(390, 844);
    /* вкладка «Журнал»: цифра и слова для диктора — вместе (Галина 4) */
    await w.evaluate(() => { const d = new Date(); d.setDate(d.getDate() - 1); LOG.data = { bbbench: [{ d: dayKey(d), s: [[60, 8]] }] }; logSaveLocal(); regen(); });
    await w.evaluate(() => { LOG.data.squat = [{ d: todayKey(), s: [[80, 5]] }]; logTouch('squat'); logRefresh(['squat']); });
    const tab = await w.evaluate(() => { const b = document.querySelector('[data-view="journal"]'); return [b.querySelector('small').textContent, b.getAttribute('aria-label'), b.querySelector('small').getAttribute('aria-hidden'), !!b.querySelector('.vh')]; });
    /* 4.130 (Галина Ивановна Н9): имя вкладки для диктора — одно, целиком («Журнал 2, 2 тренировки» читалось с числом дважды) */
    check(tab.join('|') === '2|Журнал, 2 тренировки|true|false', `вкладка «Журнал» после нового подхода: «2», диктору «Журнал, 2 тренировки» (${tab.join('|')})`);
    /* начало тренировки: фокус на названии, диктору — «Тренировка началась. …, подход 1 из N. Задание: …» (Галина 7) */
    await w.click('#start-workout');
    await w.waitForFunction(() => /^Тренировка началась\. /.test($('#wv-say').textContent), null, { timeout: 5000 }).catch(() => {});
    const a = await w.evaluate(() => ({ focus: document.activeElement.id, say: $('#wv-say').textContent, status: $('#wv-save-status').getAttribute('role'), name: document.getElementById($('#workout-view').getAttribute('aria-labelledby'))?.id,
      close: [...$('#wv-close').childNodes].filter(n => !(n.nodeType === 1 && n.getAttribute('aria-hidden') === 'true')).map(n => n.textContent).join('').trim() }));
    check(a.focus === 'wv-title' && /^Тренировка началась\. .+, подход 1 из \d+\. Задание: .+\.$/.test(a.say) && a.status === null && a.name === 'wv-title' && a.close === 'К плану',
      `начало тренировки: фокус на названии, задание первого подхода диктору, строка под кнопкой не живая, «К плану» без «×» (${JSON.stringify(a)})`);
    /* рамка фокуса названия с клавиатуры — акцентная, как у выбора упражнения (не чёрная браузерная) */
    check(await w.evaluate(() => [...document.styleSheets].flatMap(x => { try { return [...x.cssRules]; } catch (e) { return []; } }).some(r => r.selectorText && r.selectorText.includes('#wv-title:focus-visible') && /outline:\s*var\(--accent\) solid 2px|outline:\s*2px solid var\(--accent\)/.test(r.cssText))), 'рамка фокуса на названии — акцентная');
    await w.evaluate(() => { const r = $('#wv-reps'); if (!r.value) r.value = '8'; const k = $('#wv-kg'); if (k && !k.value) k.value = '20'; $('#wv-done').click(); }); await tick(150);
    const rest = await w.evaluate(() => $('#workout-view').getAttribute('aria-labelledby'));
    await w.evaluate(() => workoutFinish()); await tick(100);
    const fin = await w.evaluate(() => $('#workout-view').getAttribute('aria-labelledby'));
    check(rest === 'wv-rest-heading' && fin === 'wv-finish-heading', `имя окна — по экрану: отдых «${rest}», итог «${fin}» (Галина 7)`);
    await w.evaluate(() => closeWorkout()); await w.close();
    /* вкладка с клавиатуры и Esc в окне «План по ссылке» — фокус не на всей странице (Галина 8); живая область — с запуска */
    const kb = await open(1280, 800);
    check(await kb.evaluate(() => document.getElementById('keep-live')?.getAttribute('role') === 'status'), 'живая область «Точно удалить?» есть с запуска');
    await kb.focus('[data-view="journal"]'); await kb.keyboard.press('Enter'); await tick(200);
    check(await kb.evaluate(() => document.activeElement?.dataset.view === 'journal' && document.activeElement.getAttribute('aria-selected') === 'true'), 'вкладка, выбранная с клавиатуры, остаётся в фокусе');
    await kb.close();
    const plan = { format: 'lazy-gym-planner/plans', version: 1, plans: [{ name: 'Тест', goal: 'mass', items: [{ id: 'bbbench', sets: 3, reps: '8' }] }] };
    const e = await seed({ 'podhod.planSeen.v1': '1', 'podhod.settings.v1': '{"goal":"mass"}' }, { width: 1280, height: 800, hash: '#plan=j' + b64u(JSON.stringify(plan)) });
    /* под нагрузкой полной проверки окно открывается дольше 10 с — Esc уходил раньше окна (фокус оставался на всей странице) */
    await e.waitForFunction(() => document.querySelector('#plan-in[open]'), null, { timeout: 60000 }).catch(() => {});
    check(await e.evaluate(() => !!document.querySelector('#plan-in[open]')), 'окно «План по ссылке» открылось');
    await e.keyboard.press('Escape');
    await e.waitForFunction(() => document.activeElement && document.activeElement !== document.body, null, { timeout: 10000 }).catch(() => {});
    check(await e.evaluate(() => document.activeElement?.getAttribute('role') === 'tab'), `Esc в окне «План по ссылке» — фокус на вкладке, а не на всей странице (${await e.evaluate(() => document.activeElement?.tagName)})`);
    await e.close();
  }

  /* ---------- п.3: дистанция при фунтах (Майк 7) ---------- */
  {
    const w = await open(390, 844);
    await w.evaluate(() => { Object.assign(S, { units: 'lb', mode: 'custom', customs: [{ id: 'f1', name: 'Farm', items: [{ id: 'farmer' }, { id: 'squat' }] }], custom: 'f1', goal: 'strength' }); ensureCustoms(S); regen(); });
    const card = await w.evaluate(() => document.querySelector('.card[data-ex="farmer"] .rx-big')?.textContent.replace(/\s+/g, ' ').trim());
    await w.evaluate(() => startWorkout('farmer')); await tick(200);
    const wv = await w.evaluate(() => [$('#wv-target').textContent, $('#wv-rep-caption').textContent, $('#wv-reps').placeholder].map(t => t.replace(/\u00a0/g, ' ')));
    /* в карточке крупно «3 × 20 м», мелко рядом «22 ярда» одним куском (не рвётся и на 320 px) */
    const yd = await w.evaluate(() => { const y = document.querySelector('.card[data-ex="farmer"] .rx-yd'); return y ? [y.textContent.replace(/\u00a0/g, ' '), y.getClientRects().length, getComputedStyle(y).whiteSpace] : null; });
    check(/× 20 м 22 ярда$/.test(card || '') && yd && yd.join('|') === '22 ярда|1|nowrap' && wv.join('|') === '20 м (22 ярда)|Ярды|цель 22 ярда', `фунты: дистанция «3 × 20 м» и мелко «22 ярда», ввод в ярдах (${card}; ${JSON.stringify(yd)}; ${wv.join('|')})`);
    await w.evaluate(() => closeWorkout()); await w.close();
  }

  /* ---------- п.4: QR-код и плотная ссылка (Кира 8) ---------- */
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(String(e)));
    await p.goto('file://' + file); await p.waitForFunction(() => typeof BOOT === 'object' && BOOT.phase === 'done', null, { timeout: 120000 }); await tick(300);
    await fakeFigures(p);
    await p.click('#plan-share');
    await p.waitForFunction(() => !!document.querySelector('#plan-qr svg'), null, { timeout: 15000 }).catch(() => {});
    const q = await p.evaluate(async () => { const s = $('#plan-qr svg'), r = s && s.getBoundingClientRect(), t = await navigator.clipboard.readText().catch(() => ''); return { svg: !!s, w: r && Math.round(r.width), label: s?.getAttribute('aria-label'), cap: $('#plan-qr figcaption')?.textContent, link: (t.match(/#plan=(\S+)/) || [])[1] || '' }; });
    check(q.svg && q.w >= 150 && q.label === 'QR-код ссылки на план' && /Наведите камеру телефона/.test(q.cap || '') && /^y[A-Za-z0-9_-]+$/.test(q.link) && q.link.length < 400,
      `компьютер, «Поделиться планом»: под «Скопировано» — QR-код плотной ссылки (${JSON.stringify({ ...q, link: q.link.length })})`);
    /* картинка итога — с кодом плана этой тренировки */
    const card = await p.evaluate(async () => {
      startWorkout();
      for (const s of workout.queue) { const d = LOG.data[s.it.ex.id] || (LOG.data[s.it.ex.id] = []); let t = d.find(x => x.d === todayKey()); if (!t) d.push(t = { d: todayKey(), s: [] }); t.s[s.k] = [20, 8]; }
      workoutFinish(); const url = await shareSum.link, b = await shareMaking, place = qrCardPlace(qrMake(url)); closeWorkout();
      return { url: url && url.length, blob: b && b.size, place };
    });
    check(card.url > 0 && card.url < 400 && card.blob > 0 && card.place && card.place.px >= 4, `картинка итога: QR-код ссылки на план тренировки, модуль от 4 точек (${JSON.stringify(card)})`);
    await ctx.close();
  }
}
