/* Проверки выпуска 4.122, часть Б, в браузере (план qa-plan-4.118.md, раздел 4.122; замечание владельца 07.12.2026 о картинке
   итога): картинка итога — с системным «Поделиться» и без него, в том числе в рамке, как на сайте Floot (iframe srcdoc без
   sandbox и без web-share); плашка «Здоровье» — врач и стоп-сигналы на виду, остальное по «Подробнее»; карточка «Компактно».
   Вызывается из tools/ui-check.mjs: run({browser, open, check, fakeFigures, file, errors}). Расчёты — tools/clarity-4122.test.js. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const txt = s => (s || '').replace(/\s+/g, ' ').trim();

export default async function run({ browser, open, check, fakeFigures, file, errors }) {
  /* итог тренировки: 16 подходов в 4 упражнениях, как на снимке владельца; картинка нарисована */
  const finish = async p => {
    await p.evaluate(() => { Object.assign(S, { mode: 'single', format: 'classic', goal: 'mass', level: 'mid', groups: ['chest'], count: 4, seed: 3, dur: null }); LOG.data = {}; regen(); document.querySelector('#start-workout').click(); });
    await p.waitForFunction(() => typeof workout === 'object' && workout && workout.queue.length > 0, null, { timeout: 20000 });
    await p.evaluate(() => { const d = todayKey(); for (const st of workout.queue) { const ss = LOG.data[st.it.ex.id] = LOG.data[st.it.ex.id] || []; let x = ss.find(z => z.d === d); if (!x) ss.push(x = { d, s: [] }); x.s[st.k] = [40 + st.k * 5, 10 - st.k]; } workout.days = [d]; workoutFinish(); });
    await p.waitForFunction(() => typeof shareBlob !== 'undefined' && !!shareBlob, null, { timeout: 30000 });
  };

  /* ---------- п.1: без отправки файлов — скачивание, честный текст, картинка крупно ---------- */
  {
    const p = await open(390, 844);
    await finish(p);
    const btn = await p.textContent('#wv-share');
    /* координатор (07.12.2026): запасной путь — сразу, до нажатия: картинка и подсказка «нажмите и подержите» */
    await p.waitForFunction(() => { const i = document.querySelector('#wv-share-img'); return i && !i.hidden && i.complete && i.naturalWidth > 0; }, null, { timeout: 10000 });
    const pre = await p.evaluate(() => ({ tip: $('#wv-share-tip').hidden ? '' : $('#wv-share-tip').textContent, msg: $('#wv-share-msg').textContent, below: $('#wv-share-img').getBoundingClientRect().top >= $('#wv-share-tip').getBoundingClientRect().bottom }));
    check(/^(Нажмите на картинку и подержите|Сохранить картинку можно и так)/.test(pre.tip) && !pre.msg && pre.below, `итог без «Поделиться»: картинка и подсказка, как её сохранить, — сразу, до нажатия (${JSON.stringify(pre)})`);
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.click('#wv-share')]);
    await p.waitForFunction(() => { const i = document.querySelector('#wv-share-img'); return i && !i.hidden && i.complete && i.naturalWidth > 0; }, null, { timeout: 10000 });
    const r = await p.evaluate(() => { const i = $('#wv-share-img'), b = i.getBoundingClientRect(), cs = getComputedStyle(i);
      return { msg: $('#wv-share-msg').textContent, nat: [i.naturalWidth, i.naturalHeight], w: Math.round(b.width), h: Math.round(b.height), vw: innerWidth, vh: innerHeight, sel: cs.userSelect, alt: i.alt, same: i.src.startsWith('blob:') }; });
    check(btn === 'Сохранить картинку итога' && dl.suggestedFilename() === `lazy-gym-${await p.evaluate(() => todayKey())}.png`
      && /^Если браузер скачал картинку \(lazy-gym-[\d-]+\.png\), она в папке «Загрузки» \(на Android — «Мои файлы» или «Файлы» → «Загрузки»\)\. Не нашли — /.test(r.msg) && !/сохранена/.test(r.msg),
      `итог без «Поделиться»: «Сохранить картинку итога» скачивает файл; текст — «если скачал, то в «Загрузках»», не «сохранена» (${JSON.stringify({ btn, file: dl.suggestedFilename(), msg: r.msg })})`);
    check(r.nat[0] === 1080 && r.nat[1] === 1350 && r.same && r.w <= r.vw && r.w >= r.vw * 0.8 && r.h <= r.vh && r.sel !== 'none' && r.alt === 'Картинка итога тренировки',
      `итог без «Поделиться»: картинка 1080 × 1350 крупно под текстом — во всю ширину, не выше экрана, долгое нажатие не отключено (${JSON.stringify(r)})`);
    await p.close();
  }
  /* ---------- п.1: можно отправить файл — системное меню с картинкой, без скачивания ---------- */
  {
    const p = await open(390, 844);
    await p.evaluate(() => { window.__shared = []; navigator.canShare = d => !!(d && d.files && d.files.length); navigator.share = d => { window.__shared.push({ files: d.files.map(f => [f.name, f.type, f.size]), title: d.title }); return Promise.resolve(); }; });
    await finish(p);
    const btn = await p.textContent('#wv-share');
    check(await p.evaluate(() => $('#wv-share-img').hidden && $('#wv-share-tip').hidden), 'итог с «Поделиться»: картинки крупно и подсказки нет — главное действие системное меню');
    let downloaded = false; p.on('download', () => { downloaded = true; });
    await p.click('#wv-share'); await p.waitForFunction(() => window.__shared.length > 0, null, { timeout: 10000 });
    const r = await p.evaluate(() => ({ shared: window.__shared, msg: $('#wv-share-msg').textContent, img: !$('#wv-share-img').hidden }));
    check(btn === 'Сохранить или отправить картинку' && r.shared.length === 1 && /^lazy-gym-[\d-]+\.png$/.test(r.shared[0].files[0][0]) && r.shared[0].files[0][1] === 'image/png' && r.shared[0].files[0][2] > 10000 && !downloaded && !r.msg && !r.img,
      `итог с «Поделиться»: «Сохранить или отправить картинку» открывает системное меню с картинкой, без скачивания (${JSON.stringify({ btn, ...r, downloaded })})`);
    /* меню не открылось (рамка без разрешения: NotAllowedError) — скачивание и картинка крупно */
    await p.evaluate(() => { navigator.share = () => Promise.reject(Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' })); });
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.click('#wv-share')]);
    const r2 = await p.evaluate(() => ({ msg: $('#wv-share-msg').textContent, img: !$('#wv-share-img').hidden }));
    check(!!dl && r2.img && /^Если браузер скачал картинку/.test(r2.msg), `итог: меню «Поделиться» отказало — скачивание и картинка крупно (${JSON.stringify(r2)})`);
    await p.close();
  }
  /* ---------- п.1: рамка, как на сайте Floot (iframe srcdoc, allow="fullscreen; bluetooth", без sandbox) — скачивание идёт ---------- */
  {
    const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    const parent = `<!doctype html><meta charset="utf-8"><body style="margin:0"><iframe id="f" style="border:0;width:100vw;height:100vh" allow="fullscreen; bluetooth" srcdoc="${esc(fs.readFileSync(file, 'utf8'))}"></iframe>`;
    const srv = http.createServer((q, res) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(parent); });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
    try {
      const p = await ctx.newPage(); p.on('pageerror', e => errors.push(String(e)));
      await p.goto(`http://127.0.0.1:${srv.address().port}/`);
      const fr = await (await p.waitForSelector('#f')).contentFrame();
      await fr.waitForFunction(() => typeof S === 'object' && typeof workoutFinish === 'function' && document.querySelector('#plan .card, #plan .empty'), null, { timeout: 120000 });
      await fr.evaluate(() => { try { firstRunClose(); } catch (e) {} });
      await fakeFigures(fr);
      await finish(fr);
      const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), fr.click('#wv-share')]);
      const r = await fr.evaluate(() => ({ btn: $('#wv-share').textContent, msg: $('#wv-share-msg').textContent, img: !$('#wv-share-img').hidden, srcdoc: location.href }));
      check(r.srcdoc === 'about:srcdoc' && /^lazy-gym-[\d-]+\.png$/.test(dl.suggestedFilename()) && r.img && /^Если браузер скачал картинку/.test(r.msg),
        `рамка как на Floot (srcdoc без sandbox): скачивание идёт, картинка крупно для долгого нажатия (${JSON.stringify(r)})`);
    } finally { await ctx.close(); srv.close(); }
  }

  /* ---------- п.2: плашка «Здоровье» — врач и стоп-сигналы на виду, остальное по «Подробнее» ---------- */
  {
    const p = await open(390, 844);
    const seen = () => p.evaluate(() => { const hb = document.querySelector('.health-box'); return { h: Math.round(hb.getBoundingClientRect().height), open: hb.open, more: hb.querySelector('.hb-more').open,
      shown: [...hb.querySelectorAll(':scope > p, li, .hb-more > summary, .hb-more > p')].filter(e => e.checkVisibility()).map(e => e.textContent.replace(/\s+/g, ' ').trim()) }; });
    /* 4.127 (решение владельца 11.12.2026): строки о сахаре — при отметке «Диабет», поэтому она добавлена к «Лекарствам» */
    await p.evaluate(() => { firstRunApply({ place: 'home', equip: [], equipFor: 'home', goal: 'gentle', dur: 'short', level: 'beg', protect: ['knees', 'lumbar'], health: ['heart', 'meds', 'diabetes'] }); S.fold = null; ensureFold(S); regen(); });
    const a = await seen();
    const stop = await p.evaluate(() => HEART_STOP), heat = await p.evaluate(() => MEDS_HEAT), sugar = await p.evaluate(() => MEDS_SUGAR), hypo = await p.evaluate(() => MEDS_HYPO);
    /* решение координатора по ревью 4.122: строка о сахаре — на виду */
    /* 4.123 (Тимур 5): стоп-сигналы — первым абзацем под заголовком, затем отмеченное и «спросите врача», строка о сахаре */
    /* 4.125 (Михаил Аркадьевич Н6, Н7): за строкой о сахаре — признаки низкого сахара (на виду); в «Подробнее» — и «давление» */
    check(a.open && !a.more && a.shown.length === 5 && a.shown[0] === stop && /Спросите врача, какая нагрузка вам подходит\./.test(a.shown[1]) && a.shown[2] === sugar && a.shown[3] === hypo && a.shown[4] === 'Подробнее: дыхание, пульс, лекарства, давление, возраст',
      `«Здоровье»: на виду — стоп-сигналы, что отмечено и «спросите врача», строка о сахаре и признаки низкого сахара, «Подробнее: дыхание, пульс, лекарства, давление, возраст» (${JSON.stringify(a)})`);
    await p.click('.health-box .hb-more > summary'); await p.waitForFunction(() => document.querySelector('.hb-more').open);
    await p.evaluate(() => regen());
    const b = await seen();
    check(b.more && b.shown.includes(heat) && b.shown.some(t => /не задерживайте дыхание/.test(t)) && b.shown.some(t => /бета-блокаторы\), пульс с часов/.test(t)) && b.shown.some(t => /Укажите возраст/.test(t)) && b.h > a.h,
      `«Здоровье»: «Подробнее» раскрывает дыхание, пульс, лекарства (вода — полной строкой), возраст; после пересборки плана остаётся раскрытым (${JSON.stringify({ h: [a.h, b.h], n: b.shown.length })})`);
    await p.close();
  }
  /* шрифт 200 %: самая длинная плашка (давление, лекарства, головокружения) — первая карточка ближе 7 экранов (было 9,3) */
  {
    const p = await open(412, 839);
    await p.addStyleTag({ content: 'html{font-size:200%}' });
    /* 4.127: самая длинная плашка — и с отметкой «Диабет» (строки о сахаре — при ней) */
    const r = await p.evaluate(() => { firstRunApply({ place: 'home', equip: [], equipFor: 'home', goal: 'gentle', dur: 'short', level: 'beg', protect: ['knees', 'lumbar'], health: ['heart', 'meds', 'diabetes', 'dizzy'] });
      S.fold = null; ensureFold(S).setup = true; S.fold.load = true; regen(); scrollTo(0, 0);
      return { screens: +((document.querySelector('#plan .card').getBoundingClientRect().top + scrollY) / innerHeight).toFixed(2), open: document.querySelector('.health-box').open }; });
    check(r.open && r.screens < 7, `шрифт 200 %: давление, лекарства и головокружения — «Здоровье» раскрыто, первая карточка ближе 7 экранов (было 9,3) (${JSON.stringify(r)})`);
    await p.close();
  }

  /* ---------- п.3: карточка «Компактно» — картинка, название, подходы, «Заменить»; остальное по «Подробнее» ---------- */
  {
    const p = await open(390, 844);
    const cards = () => p.evaluate(() => [...document.querySelectorAll('#plan .card')].map(c => {
      const vis = s => [...c.querySelectorAll(s)].some(e => e.checkVisibility());
      return { id: c.dataset.ex, h: Math.round(c.getBoundingClientRect().height), mus: vis('.c-mus'), joints: vis('.c-joints'), move: vis('.c-move'), hist: vis('[data-hist]'), swap: vis('[data-swap]'), log: vis('[data-cfold="log"]'),
        img: vis('.illus'), name: vis('.c-name'), rx: vis('.rx'), more: vis('[data-cfold="more"]'), exp: c.querySelector('[data-cfold="more"]').getAttribute('aria-expanded') };
    }));
    /* ноги: у упражнений есть метки пиковой нагрузки */
    await p.evaluate(() => { Object.assign(S, { mode: 'single', goal: 'mass', level: 'mid', format: 'classic', groups: ['quads', 'glutes', 'hams', 'chest', 'back'], count: 6, seed: 3, fold: null }); ensureFold(S); regen(); });
    const c = await cards(), withJoints = await p.evaluate(() => document.querySelectorAll('#plan .card .c-joints').length);
    check(c.length >= 5 && withJoints > 0 && c.every(x => x.img && x.name && x.rx && x.swap && x.log && x.more && x.exp === 'false' && !x.mus && !x.joints && !x.move && !x.hist) && Math.max(...c.map(x => x.h)) < 760,
      `«Компактно»: картинка, название, подходы, «Заменить», «Подробнее»; мышц, меток, «Истории», «↑ ↓» нет; карточка ниже экрана телефона (было до 874 px) (${JSON.stringify(c.map(x => [x.id, x.h]))})`);
    /* касание «Подробнее» в одной карточке */
    const id = await p.evaluate(() => [...document.querySelectorAll('#plan .card')].find(c => c.querySelector('.c-joints')).dataset.ex);
    await p.evaluate(i => document.querySelector(`#plan .card[data-ex="${i}"] [data-cfold="more"]`).scrollIntoView({ block: 'center' }), id);
    await p.click(`#plan .card[data-ex="${id}"] [data-cfold="more"]`);
    const one = (await cards()).find(x => x.id === id), other = (await cards()).find(x => x.id !== id);
    check(one.mus && one.joints && one.move && one.hist && one.exp === 'true' && !other.mus && !other.move, `«Подробнее» в карточке раскрывает мышцы, метки, «Историю», «↑ ↓» — только в ней (${JSON.stringify({ one, other })})`);
    /* запись подходов раскрыта — «История» рядом (она про записи) */
    await p.evaluate(i => document.querySelector(`#plan .card:not([data-ex="${i}"]) [data-cfold="log"]`).click(), id);
    check((await cards()).some(x => x.id !== id && x.hist && !x.mus), 'раскрытая запись подходов — с кнопкой «История»');
    /* «Подробно» — всё во всех карточках */
    await p.click('[data-cards="full"]');
    const f = await cards();
    check(f.every(x => x.mus && x.move && x.hist && x.exp === 'true'), `«Подробно»: мышцы, «История», «↑ ↓» во всех карточках (${JSON.stringify(f.slice(0, 2))})`);
    await p.click('[data-cards="compact"]');
    check((await cards()).every(x => !x.mus && !x.move && x.exp === 'false'), '«Компактно» снова сворачивает «Подробнее» во всех карточках');
    /* п.7 (Артём 7): свёрнутая нагрузка по мышцам — дробное число с пояснением */
    await p.evaluate(() => { Object.assign(S, { groups: ['chest', 'back', 'shoulders'], count: 5, seed: 3 }); ensureFold(S).load = true; regen(); });
    const half = await p.evaluate(() => ({ top: $('.p-load .lb-h .cg-s')?.textContent || '', note: [...document.querySelectorAll('.p-load .lb-half')].filter(e => e.checkVisibility()).map(e => e.textContent).join() }));
    check(/\d,5/.test(half.top) && half.note === 'Дробное число — подход засчитан наполовину: в упражнении эта мышца помогает.', `свёрнутая нагрузка: «плечи 10,5…» — с пояснением дробного числа (${JSON.stringify(half)})`);
    await p.click('.p-load [data-lfold]');
    check(await p.evaluate(() => ![...document.querySelectorAll('.p-load .lb-half')].some(e => e.checkVisibility()) && $('.p-load .lb-note').checkVisibility()), 'раскрытая нагрузка: короткого пояснения нет, есть полное под полосами');
    await p.close();
  }

  /* ---------- п.4: журнал — тренировка раскрывается, «Ещё 5», копия под тренировками; п.5: «Точно удалить?» с «Отмена» ---------- */
  {
    const p = await open(390, 844);
    await p.evaluate(() => {
      LOG.data = {}; const d = k => dayKey(new Date(Date.now() - k * 864e5));
      for (let i = 0; i < 12; i++) { (LOG.data.bbbench = LOG.data.bbbench || []).push({ d: d(i * 2 + 1), s: [[40 + i, 10], [40 + i, 8]] }); if (i % 2) (LOG.data.dbrow = LOG.data.dbrow || []).push({ d: d(i * 2 + 1), s: [[20, 10]] }); }
      for (const k in LOG.data) LOG.data[k].sort((x, y) => x.d < y.d ? -1 : 1);
      logSaveLocal(); S.view = 'journal'; renderSetup(); renderPlan();
    });
    const y = s => p.evaluate(q => { const e = document.querySelector(q); return e ? Math.round(e.getBoundingClientRect().top + scrollY) : null; }, s);
    const order = { days: await y('.j-days'), keep: await y('.j-keep'), tools: await y('#exp-json'), status: await y('#log-status'), list: await y('.j-list') };
    const n0 = await p.evaluate(() => document.querySelectorAll('.j-days > ul > li').length), more = await p.textContent('.j-more');
    check(order.days < order.keep && order.keep < order.tools && order.keep < order.status && order.tools < order.list && n0 === 5 && more === 'Ещё 5',
      `журнал: пять тренировок и «Ещё 5», под ними — «Резервная копия и выгрузка» с кнопками и строкой о хранении (${JSON.stringify({ ...order, n0, more })})`);
    await p.click('.j-days .j-day > summary');
    const open1 = await p.evaluate(() => { const d = document.querySelector('.j-day'); return { open: d.open, ex: [...d.querySelectorAll('.j-dex li')].map(li => li.textContent.replace(/\s+/g, ' ').trim()), h: Math.round(d.querySelector('summary').getBoundingClientRect().height) }; });
    check(open1.open && open1.ex.length >= 1 && /Жим штанги лёжа/.test(open1.ex[0]) && /объём/.test(open1.ex[0]) && open1.h >= 44, `журнал: касание тренировки раскрывает упражнения дня с подходами и объёмом (${JSON.stringify(open1)})`);
    await p.click('.j-more');
    const r2 = await p.evaluate(() => ({ n: document.querySelectorAll('.j-days > ul > li').length, more: $('.j-more')?.textContent || '', focus: document.activeElement === document.querySelectorAll('.j-days > ul > li')[5].querySelector('summary'), first: document.querySelector('.j-day').open }));
    check(r2.n === 10 && r2.more === 'Ещё 2' && r2.focus && r2.first, `«Ещё 5»: ещё пять тренировок, фокус — на первой новой, раскрытая осталась раскрытой (${JSON.stringify(r2)})`);
    /* «Удалить» в истории упражнения: «Точно удалить?» и «Отмена» */
    await p.click('[data-jex="bbbench"] > summary');
    const sel = await p.evaluate(() => { const b = document.querySelector('[data-jex="bbbench"] [data-del]'); return `[data-del="bbbench"][data-d="${b.dataset.d}"]`; });
    await p.click(sel);
    const a1 = await p.evaluate(s => { const b = document.querySelector(s), n = b.nextElementSibling; return { text: b.textContent, no: n && n.classList.contains('del-no') ? n.textContent : null, log: LOG.data.bbbench.length }; }, sel);
    await p.click(`${sel} + .del-no`);
    const a2 = await p.evaluate(s => { const b = document.querySelector(s); return { text: b.textContent, armed: b.classList.contains('armed'), no: !!document.querySelector('.del-no'), focus: document.activeElement === b, log: LOG.data.bbbench.length }; }, sel);
    check(a1.text === 'Точно удалить?' && a1.no === 'Отмена' && a2.text === 'Удалить' && !a2.armed && !a2.no && a2.focus && a2.log === 12,
      `«Точно удалить?» — рядом «Отмена»: снимает переспрос, ничего не удалено, фокус на «Удалить» (${JSON.stringify({ a1, a2 })})`);
    await p.click(sel); await p.click(sel);
    check(await p.evaluate(() => LOG.data.bbbench.length === 11 && !document.querySelector('.del-no')), 'подтверждение удаляет запись, «Отмена» уходит');
    await p.close();
  }

  /* ---------- п.7: английская версия — «Intermediate» целиком; переключатель языка в окне первых вопросов (Майк 11, 12) ---------- */
  {
    const enFile = path.join(path.dirname(file), 'lazy-gym-planner-offline-en.html');
    const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, locale: 'en-US' });
    try {
      const p = await ctx.newPage(); p.on('pageerror', e => errors.push(String(e)));
      await p.goto('file://' + enFile); await p.waitForFunction(() => typeof S === 'object' && document.querySelector('#plan .card, #plan .empty'), null, { timeout: 60000 });
      const lines = await p.evaluate(() => { S.fold = S.fold || {}; S.fold.setup = false; regen();
        return [...document.querySelectorAll('#f-level .seg-b b')].map(b => { const r = document.createRange(); r.selectNodeContents(b); return [b.textContent, [...r.getClientRects()].filter(x => x.width > 0).length]; }); });
      check(lines.length === 3 && lines.every(([, n]) => n === 1), `английская версия, 360 px: уровни — каждый в одну строку, «Intermediate» не рвётся (${JSON.stringify(lines)})`);
    } finally { await ctx.close(); }
    /* русская сборка в английском браузере, первый запуск: «English version» в окне вопросов ведёт на английскую */
    const c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-US', firstRun: true });
    try {
      const p = await c2.newPage(); p.on('pageerror', e => errors.push(String(e)));
      await p.goto('file://' + file); await p.waitForFunction(() => document.querySelector('#first-run[open]'), null, { timeout: 60000 });
      /* касание сразу после открытия шага окно не принимает (11k-first-run.js: FR_GUARD) — ждём */
      await p.waitForFunction(() => Date.now() - FR.at > FR_GUARD, null, { timeout: 10000 });
      const r = await p.evaluate(() => { const b = $('#fr-lang'); return { shown: !!b && b.checkVisibility(), text: b && b.textContent, lang: b && b.lang, step: $('#first-run').dataset.step }; });
      await Promise.all([p.waitForURL(/offline-en\.html/, { timeout: 30000 }), p.click('#fr-lang')]);
      await p.waitForFunction(() => document.querySelector('#first-run[open]') && document.documentElement.lang === 'en', null, { timeout: 60000 });
      const t = await p.evaluate(() => $('#fr-title').textContent);
      check(r.shown && r.text === 'English version' && r.lang === 'en' && t === 'Where will you train?', `первый запуск в английском браузере: «English version» в окне вопросов открывает английскую версию (${JSON.stringify({ ...r, t })})`);
      await p.waitForFunction(() => Date.now() - FR.at > FR_GUARD, null, { timeout: 10000 });
      await p.click('#fr-skip'); await p.waitForFunction(() => !document.querySelector('#first-run[open]'), null, { timeout: 10000 });
      check(await p.evaluate(() => !$('#fr-lang').checkVisibility() && $('a.lang').checkVisibility()), 'окно вопросов закрыто — кнопки языка в нём не видно, язык — в шапке');
    } finally { await c2.close(); }
    /* английская сборка в русском браузере: «RU» с подписью «Русская версия» — как ссылка шапки (текста кириллицей нет) */
    const c3 = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ru-RU', firstRun: true });
    try {
      const p = await c3.newPage(); p.on('pageerror', e => errors.push(String(e)));
      await p.goto('file://' + enFile); await p.waitForFunction(() => document.querySelector('#first-run[open]'), null, { timeout: 60000 });
      const r = await p.evaluate(() => { const b = $('#fr-lang'); return { shown: b.checkVisibility(), text: b.textContent, title: b.title, lang: b.lang, head: $('a.lang').textContent }; });
      check(r.shown && r.text === 'RU' && r.text === r.head && r.title === 'Русская версия' && r.lang === 'ru', `английская версия, первый запуск: «RU» в окне вопросов, как в шапке (${JSON.stringify(r)})`);
    } finally { await c3.close(); }
  }
}
