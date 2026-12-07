/* Проверки выпуска 4.116 «Первый вход и «Поделиться»» в браузере (план qa-plan-4.112.md, раздел 4.116; решения владельца —
   вопросы 5 и 7). Вызывается из tools/ui-check.mjs: run({browser, check, fakeFigures, file, errors}). Страницы — с локального
   сервера (сервис-воркер, ссылка на план), телефон 390 × 844 с касаниями. Четвёртый шаг вопросов — в ui-check.mjs (блок мастера). */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const tick = ms => new Promise(r => setTimeout(r, ms));

export default async function run({ browser, check, fakeFigures, file, errors }) {
  const dist = path.dirname(file), hits = {};
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.bin': 'application/octet-stream', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
  /* как GitHub Pages: max-age=600 и Last-Modified; счётчик скачиваний файлов с «?v=» */
  const srv = http.createServer((req, res) => {
    let u = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (u.endsWith('/')) u += 'index.html';
    const f = path.join(dist, u); if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    if (req.url.includes('?v=')) hits[u] = (hits[u] || 0) + 1;
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'max-age=600', 'Last-Modified': fs.statSync(f).mtime.toUTCString() }); fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}/`;
  /* телефон с касаниями; seen — не первый запуск (отметка «план показан» — только при первом открытии вкладки) */
  const phone = async ({ seen = true, ...o } = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ru-RU', serviceWorkers: 'block', acceptDownloads: true, firstRun: true, ...o });
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(String(e)));
    if (seen) await p.addInitScript(() => { try { if (!sessionStorage.getItem('lgp-seen')) { localStorage.setItem('podhod.planSeen.v1', '1'); sessionStorage.setItem('lgp-seen', '1'); } } catch (e) {} });
    return { ctx, p };
  };
  const loaded = async p => { await p.waitForFunction(() => typeof S === 'object' && document.querySelector('#plan .card, #plan .empty'), null, { timeout: 30000 }); await fakeFigures(p); };
  const tap = async (p, sel) => { const c = await p.evaluate(s => { const e = document.querySelector(s); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel); await p.touchscreen.tap(...c); await tick(250); };
  const top = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top + scrollY) : null; }, sel);

  /* ---------- п.4: первый вход не качает главные файлы дважды (Кира 1) ---------- */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ru-RU', firstRun: true }), p = await ctx.newPage(); p.on('pageerror', e => errors.push(String(e)));
    await p.goto(base);
    /* оболочка в кеше сервис-воркера (запись в кеш видна не сразу после активации — ждём её) */
    const cached = await p.waitForFunction(async () => { for (const k of await caches.keys()) { const c = await caches.open(k); if ((await c.keys()).some(r => /app\.js\?v=/.test(r.url))) return true; } return false; }, null, { timeout: 60000, polling: 300 }).then(() => true, () => false);
    await tick(500);
    const main = ['/app.js', '/app.css', '/volume.js', '/pwa.js'].map(f => hits[f] || 0);
    check(cached && main.every(n => n === 1), `сервис-воркер: app.js, app.css, volume.js, pwa.js скачаны по одному разу, в кеше есть (${JSON.stringify(main)})`);
    await ctx.close();
  }
  /* ---------- п.4: зависшая загрузка — через 30 с «Обновить страницу» (Артём 9) ---------- */
  {
    const { ctx, p } = await phone();
    await p.addInitScript(() => { const st = window.setTimeout; window.setTimeout = (f, d, ...a) => st(f, d === 30000 ? 300 : d, ...a); });
    await p.route('**/app.js*', () => {}); /* ответа нет */
    p.goto(base).catch(() => {}); await p.waitForSelector('#boot-splash'); await tick(900);
    const s = await p.evaluate(() => ({ long: !document.getElementById('bs-long').hidden, fail: !document.getElementById('bs-fail').hidden, bar: !document.querySelector('.bs-bar').hidden, btn: [...document.querySelectorAll('#boot-splash button')].filter(b => b.offsetParent).map(b => b.textContent).join() }));
    check(s.long && !s.fail && s.bar && s.btn === 'Обновить страницу', `загрузка зависла: «Загрузка идёт дольше обычного» и «Обновить страницу», полоса бежит (${JSON.stringify(s)})`);
    await ctx.close();
  }

  /* ---------- п.2: «Поделиться планом» наверху (вопрос 5; Кира 5, Руслан 8) ---------- */
  {
    const { ctx, p } = await phone(); await p.goto(base); await loaded(p);
    const b = await p.evaluate(() => { const r = s => document.querySelector(s)?.getBoundingClientRect(); const st = r('#start-workout'), re = r('#reroll'), sh = r('#plan-share'), card = r('#plan .card');
      return { inHead: !!document.querySelector('.p-head #plan-share'), text: $('#plan-share').textContent, row: Math.abs(re.top - sh.top) < 2 && re.top >= st.bottom, h: Math.round(sh.height), wide: Math.round(st.width), card: Math.round(card.top), tail: [...document.querySelectorAll('.p-tail button')].map(x => x.id).join(), copy: !!document.querySelector('#copy') }; });
    check(b.inHead && b.text === 'Поделиться планом' && b.row && b.h >= 44 && b.tail === 'save-plan' && !b.copy,
      `план: «Поделиться планом» наверху, рядом с «Другой вариант» под «Начать тренировку»; внизу — «Сохранить как свой план» (${JSON.stringify(b)})`);
    /* меню «Поделиться» телефона: текст плана и ссылка на этот сайт */
    await p.evaluate(() => { window.__shared = null; navigator.share = d => { window.__shared = d; return Promise.resolve(); }; });
    await tap(p, '#plan-share'); await p.waitForFunction(() => window.__shared, null, { timeout: 10000 });
    const sh = await p.evaluate(() => ({ url: __shared.url, text: __shared.text, plan: planText() }));
    check(sh.url.startsWith(base + '#plan=y') && /#plan=y[A-Za-z0-9_-]+$/.test(sh.url) && sh.text === sh.plan, `«Поделиться планом»: меню «Поделиться» с текстом плана и ссылкой (${sh.url.length} знаков)`);
    /* отменили — так и сказано */
    await p.evaluate(() => { navigator.share = () => Promise.reject(Object.assign(new Error('cancel'), { name: 'AbortError' })); });
    await tap(p, '#plan-share'); await tick(300);
    check(await p.textContent('#copy-msg') === 'Отправка отменена.', '«Поделиться планом» отменили — «Отправка отменена.» под кнопкой');
    /* свой план: «Поделиться планом» во всю ширину; «Выгрузить» — сразу под карточками, выше «Добавить упражнение» */
    await p.evaluate(() => { S.customs = [{ id: 'c1', name: 'Мой', items: [{ id: 'squat' }, { id: 'bbbench' }, { id: 'latpull' }] }]; S.custom = 'c1'; const prev = S.mode; S.mode = 'custom'; switchModeSettings(prev); ensureCustoms(S); openCustom('c1'); regen(); });
    const c = await p.evaluate(() => ({ share: Math.round($('#plan-share').getBoundingClientRect().width), start: Math.round($('#start-workout').getBoundingClientRect().width),
      last: Math.round([...document.querySelectorAll('#plan .card')].pop().getBoundingClientRect().bottom + scrollY), tail: Math.round($('.p-tail').getBoundingClientRect().top + scrollY), add: Math.round(document.querySelector('#cp-q, .cp-add').getBoundingClientRect().top + scrollY) }));
    check(c.share === c.start && c.tail > c.last && c.tail - c.last < 200 && c.add > c.tail, `свой план: «Поделиться планом» во всю ширину, «Выгрузить» под карточками и выше «Добавить упражнение» (${JSON.stringify(c)})`);
    await ctx.close();
    /* компьютер без меню «Поделиться» — копирование */
    const d = await phone({ hasTouch: false, isMobile: false, viewport: { width: 1280, height: 900 } }); await d.p.goto(base); await loaded(d.p);
    await d.p.evaluate(() => { window.__copied = null; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: t => { window.__copied = t; return Promise.resolve(); } } }); });
    await d.p.click('#plan-share'); await d.p.waitForFunction(() => window.__copied, null, { timeout: 10000 });
    check(/#plan=y/.test(await d.p.evaluate(() => __copied)) && /^Скопировано: текст плана и ссылка/.test(await d.p.textContent('#copy-msg')), 'компьютер: «Поделиться планом» копирует текст со ссылкой и говорит об этом');
    await d.ctx.close();
  }

  /* ---------- п.3: ссылка на план ---------- */
  const A = await phone(); await A.p.goto(base); await loaded(A.p);
  const link = await A.p.evaluate(() => {
    Object.assign(S, { mode: 'custom', customs: [{ id: 'pa', name: 'Всё тело', goal: 'strength', format: 'classic', level: 'mid', items: [{ id: 'squat', sets: 5, reps: '3', kg: [100] }, { id: 'bbbench', sets: 4, reps: '8/5/3/1', kg: [60, 70, 80, 90] }, { id: 'latpull', sets: 3, reps: '10' }] }], custom: 'pa' });
    ensureCustoms(S); loadPlanSettings(); regen(); return planLinkUrl(currentLinkObject());
  });
  await A.ctx.close();
  const hash = link.slice(link.indexOf('#'));
  {
    /* первый запуск по ссылке: окно плана сразу, вопросов нет (Кира 6); «Что беречь» в окне (Елена 13) */
    const { ctx, p } = await phone({ seen: false }); await p.goto(base + hash); await p.waitForSelector('#plan-in[open]', { timeout: 15000 });
    const s = await p.evaluate(() => ({ fr: document.documentElement.classList.contains('first-run') || $('#first-run').open, hint: $('#plan-in .gear-hint').textContent, kg: [...document.querySelectorAll('#plan-in .pi-items small')].map(x => x.textContent.replace(/ /g, ' ')).join(' | '),
      folds: [...document.querySelectorAll('#plan-in [data-fr-fold]')].map(b => b.getAttribute('aria-expanded')).join(), swap: document.querySelectorAll('#plan-in .pi-swap').length }));
    check(!s.fr && /^Вам прислали план\. Добавьте его/.test(s.hint) && !/Ваши отметки/.test(s.hint) && s.folds === 'false,false' && !s.swap,
      `первый запуск по ссылке: сначала окно плана, в нём свёрнутые «Что беречь» и «Здоровье» (${JSON.stringify(s)})`);
    check(s.kg === '5 × 3 · 100 кг | 4 × 8/5/3/1 · 60 / 70 / 80 / 90 кг | 3 × 10', `окно плана: веса по плану (Руслан 20) (${s.kg})`);
    await tap(p, '#plan-in [data-fr-fold="joint"]'); await tap(p, '#plan-in [data-fr-protect="knees"]');
    check(await p.evaluate(() => document.querySelectorAll('#plan-in .pi-swap').length > 0 && $('#plan-in #fr-fs-joint').textContent === 'Отмечено: колени'), 'отметил «Колени» в окне — у упражнений «нужна замена», на кнопке «Отмечено: колени»');
    await tap(p, '#pi-add'); await tick(700);
    const a = await p.evaluate(() => ({ dlg: !!document.querySelector('#plan-in[open]'), fr: $('#first-run').open, mode: S.mode, protect: S.protect.join(), seen: localStorage.getItem('podhod.planSeen.v1'), plans: S.customs.map(c => c.name).join(), focus: document.activeElement.className }));
    check(!a.dlg && !a.fr && a.mode === 'custom' && a.protect === 'knees' && a.seen === '1' && a.plans === 'Всё тело', `«Добавить»: открыт план, вопросов нет, отметка «Колени» — в параметрах (${JSON.stringify(a)})`);
    await p.reload(); await tick(1200);
    check(await p.evaluate(() => !$('#first-run').open && S.mode === 'custom'), 'после этого — обычный запуск, без вопросов');
    await ctx.close();
    /* закрыл окно, не добавив, — вопросы; отметка из окна — в ответах */
    const g = await phone({ seen: false }); await g.p.goto(base + hash); await g.p.waitForSelector('#plan-in[open]', { timeout: 15000 });
    await tap(g.p, '#plan-in [data-fr-fold="health"]'); await tap(g.p, '#plan-in [data-fr-health="heart"]'); await tap(g.p, '#pi-close'); await tick(600);
    check(await g.p.evaluate(() => $('#first-run').open && $('#first-run').dataset.step === 'place' && FR.A.health.join() === 'heart'), 'закрыл окно плана — первые вопросы, отметка «Здоровье» из окна сохранилась');
    await g.ctx.close();
  }
  {
    /* та же ссылка второй раз — «уже есть», а не копия (Кира 11, Ксения 15) */
    const { ctx, p } = await phone(); await p.goto(base + hash); await p.waitForSelector('#plan-in[open]', { timeout: 15000 });
    check(await p.evaluate(() => !/Ваши отметки/.test($('#plan-in .gear-hint').textContent)), 'отметок нет — «Ваши отметки действуют» не сказано (Елена 13)');
    await tap(p, '#pi-add'); await tick(600);
    await p.goto(base + hash); await p.waitForSelector('#plan-in[open]', { timeout: 15000 });
    const s = await p.evaluate(() => ({ have: $('#plan-in .pi-have')?.textContent, box: $('#plan-in [data-pi]').checked, btn: $('#pi-add').textContent }));
    check(s.have === 'Такой план у вас уже есть: «Всё тело»' && !s.box && s.btn === 'Открыть мой план', `та же ссылка второй раз: «уже есть», флажок снят, «Открыть мой план» (${JSON.stringify(s)})`);
    await tap(p, '#plan-in [data-pi]');
    check(await p.textContent('#pi-add') === 'Добавить в свои планы', 'отметил флажок — «Добавить в свои планы»');
    await tap(p, '#plan-in [data-pi]'); await tap(p, '#pi-add'); await tick(600);
    check(await p.evaluate(() => S.customs.length === 1 && S.mode === 'custom' && customOf().name === 'Всё тело' && !document.querySelector('#plan-in[open]')), '«Открыть мой план» — открыт свой, копии нет');
    /* обрезанная ссылка — только сообщение (Кира 12); с 4.118 ссылка плотная и короче 300 знаков — режем пополам */
    await p.goto(base + hash.slice(0, Math.floor(hash.length / 2))); await p.waitForSelector('#plan-in[open]', { timeout: 15000 }); await tick(300);
    check(await p.evaluate(() => /повреждена/.test($('#plan-in .warn')?.textContent || '') && !/Вам прислали/.test($('#plan-in').textContent)), 'обрезанная ссылка: сообщение без «Вам прислали план…»');
    await ctx.close();
  }

  /* ---------- п.6: свой план — касание после ввода названия не теряется (Майк 3) ---------- */
  {
    const { ctx, p } = await phone(); await p.goto(base); await loaded(p);
    await p.evaluate(() => { const prev = S.mode; S.mode = 'custom'; switchModeSettings(prev); ensureCustoms(S); const c = customOf(); c.items = [{ id: 'squat' }, { id: 'bbbench' }]; delete c.group; delete c.for; delete c.note; ensureFold(S).setup = false; regen(); });
    await tap(p, '#cp-name'); await p.keyboard.press('Control+A'); await p.keyboard.type('Upper A');
    await tap(p, '.cp-about > summary');
    const first = await p.evaluate(() => document.querySelector('.cp-about').open);
    await tap(p, '#cp-group'); await p.keyboard.type('Program'); await tap(p, '#cp-for'); await p.keyboard.type('Mike'); await tick(900);
    const r = await p.evaluate(() => ({ focus: document.activeElement.id, val: $('#cp-for').value, name: customOf().name, group: customOf().group, chip: document.querySelector(`[data-cp-plan="${customOf().id}"] b`).textContent, title: $('#plan .p-title').textContent, groups: [...document.querySelectorAll('.cp-group')].map(x => x.textContent).join() }));
    check(first && r.focus === 'cp-for' && r.val === 'Mike' && r.name === 'Upper A' && r.group === 'Program' && r.chip === 'Upper A' && r.title === 'Upper A' && r.groups === 'Program',
      `свой план: «Программа, для кого, заметка» открылась с первого касания, имя спортсмена вводится; название и программа — в списке и плане (${JSON.stringify({ first, ...r })})`);
    await ctx.close();
  }

  /* ---------- п.7: открытие на «Журнале» (Артём 15), системная «Назад» в вопросах (Артём 10) ---------- */
  {
    const { ctx, p } = await phone(); await p.goto(base); await loaded(p);
    await p.evaluate(() => { S.view = 'journal'; saveSettings(); renderSetup(); renderPlan(); });
    await p.reload(); await tick(1200);
    const reload = await p.evaluate(() => S.view);
    const p2 = await ctx.newPage(); p2.on('pageerror', e => errors.push(String(e))); await p2.goto(base); await tick(1500);
    check(reload === 'journal' && await p2.evaluate(() => S.view === 'plan' && !!document.querySelector('#plan .p-head')), `закрыл на «Журнале»: перезагрузка — там же, новый запуск — план (перезагрузка: ${reload})`);
    /* «Пройти вопросы заново» → системная «Назад» на первом вопросе — «Отмена», со страницы не уходим */
    await p2.evaluate(() => setSetupFold(false)); await tap(p2, '#fr-again'); await tick(600);
    const url = p2.url(); await p2.goBack(); await tick(600);
    check(p2.url() === url && await p2.evaluate(() => !$('#first-run').open && FR.again && document.activeElement && document.activeElement.id === 'fr-again'), '«Пройти вопросы заново» → системная «Назад» на первом вопросе — «Отмена», страница та же');
    await ctx.close();
    /* закрыл вкладку на шаге 4, открыл снова, коснулся — системная «Назад» ведёт по шагам */
    const c = await phone({ seen: false }); await c.p.goto(base); await c.p.waitForSelector('#first-run[open]');
    const w = () => c.p.waitForFunction(() => Date.now() - FR.at >= FR_GUARD);
    await w(); await tap(c.p, '[data-fr-place="home"]'); await w(); await tap(c.p, '#fr-next'); await w(); await tap(c.p, '[data-fr-goal="cut"]'); await w();
    await c.p.reload(); await c.p.waitForSelector('#first-run[open]'); await tick(700);
    const s0 = await c.p.evaluate(() => $('#first-run').dataset.step);
    await tap(c.p, '[data-fr-level="mid"]'); await c.p.goBack(); await tick(600);
    const s1 = await c.p.evaluate(() => $('#first-run').open && $('#first-run').dataset.step);
    await c.p.goBack(); await tick(600);
    const s2 = await c.p.evaluate(() => $('#first-run').open && $('#first-run').dataset.step);
    check(s0 === 'more' && s1 === 'goal' && s2 === 'equip' && c.p.url().startsWith(base), `продолжение с шага 4: системная «Назад» — на шаг 3, потом 2 (${s0} → ${s1} → ${s2})`);
    await c.ctx.close();
  }

  /* ---------- п.5: картинка итога — время и лучший подход в итоге (Кира 7, Руслан 21), сообщение «где искать» (Галина 12) ---------- */
  {
    const { ctx, p } = await phone({ hasTouch: false, isMobile: false }); await p.goto(base); await loaded(p);
    await p.evaluate(() => { Object.assign(S, { mode: 'single', goal: 'strength', level: 'mid', groups: ['chest', 'back'], count: 3, dur: null }); regen(); document.querySelector('#start-workout').click(); });
    await tick(400);
    await p.evaluate(() => { const d = todayKey(); for (const st of workout.queue) { const ss = LOG.data[st.it.ex.id] = LOG.data[st.it.ex.id] || []; let x = ss.find(z => z.d === d); if (!x) ss.push(x = { d, s: [] }); x.s[st.k] = [40 + st.k * 5, 10 - st.k]; } workout.days = [d]; workout.spent = 18 * 60000; workoutFinish(); });
    await tick(500);
    const sum = await p.evaluate(() => ({ min: shareSum.min, best: shareSum.rows.map(r => r.best && r.best.kg + '×' + r.best.reps).join() }));
    check(sum.min >= 18 && /^\d+×\d+(,\d+×\d+)+$/.test(sum.best), `картинка итога: время тренировки и лучший подход каждого упражнения (${JSON.stringify(sum)})`);
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.click('#wv-share')]);
    const buf = fs.readFileSync(await dl.path());
    /* 4.122 (владелец): скачал ли браузер, страница не знает — «если скачал, она в «Загрузках»», а не «сохранена» (ui-check-4122b.mjs) */
    check(buf.readUInt32BE(16) === 1080 && buf.readUInt32BE(20) === 1350 && /^Если браузер скачал картинку \(lazy-gym-[\d-]+\.png\), она в папке «Загрузки»/.test(await p.textContent('#wv-share-msg')), 'картинка итога 1080 × 1350 скачана, сказано, где искать');
    await ctx.close();
  }
  srv.close();
}
