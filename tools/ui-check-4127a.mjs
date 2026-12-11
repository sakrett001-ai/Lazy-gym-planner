/* Проверки выпуска 4.127, часть А «Данные» в браузере (телефон 390 × 844; пятый прогон тестеров: Ксения Н1–Н4, Н6, Н7, Вера Н4,
   Н5, Олег — политика; решения владельца 09.12.2026 и 11.12.2026). Расчёты — tools/data-4127a.test.js; здесь — то, что видно:
   · «Приложение не загрузилось» при подменённом app.js (ошибка синтаксиса, исключение, 404, обрыв, нет сети): причина — своими
     словами, «Сохранить данные в файл» — и этот файл восстанавливается на новом устройстве;
   · плашка обрезанных настроек называет «Здоровье» и места;
   · «Удалить все данные с этого устройства»: «Отмена» (в фокусе) ничего не трогает; удаление — первый запуск с той же строкой,
     в хранилище — только то, что пишет новый запуск;
   · первый шаг вопросов: «Уже пользовались? Восстановить из копии» на первом экране; таблица Excel — ответ в окне вопросов;
     копия — журнал с карточкой «Восстановить из копии от сегодня» (часы — Москва, 02:59);
   · «Загрузить план» с чужим JSON, «Журнал для Excel» в «Восстановить из копии»;
   · политика конфиденциальности и «Написать автору» в журнале (ru, en); отметка «Диабет» в параметрах и вопросах; вис в плашке.
   Страницы — с локального сервера (как сайт: app.js отдельным файлом), хранилище засевается со страницы-зонда того же адреса
   (не сценарием до кода страницы — ui-check-4119b.mjs). Вызывается из tools/ui-check.mjs: run({browser, check, file, errors}). */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const tick = ms => new Promise(r => setTimeout(r, ms));

export default async function run({ browser, check, file, errors }) {
  const dist = path.dirname(file), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lgp-4127a-'));
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.bin': 'application/octet-stream', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
  const srv = http.createServer((req, res) => {
    let u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (u === '/__probe') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end('<!doctype html><meta charset="utf-8"><title>probe</title>'); return; }
    if (u.endsWith('/')) u += 'index.html';
    const f = path.join(dist, u); if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}/`;
  const phone = async (o = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'ru-RU', serviceWorkers: 'block', acceptDownloads: true, firstRun: true, freshMotion: true, ...o });
    const p = await ctx.newPage(); p.on('pageerror', e => { if (!/boom at start|Unexpected token|Unexpected end/.test(String(e))) errors.push(String(e)); });
    return { ctx, p };
  };
  /* засев со страницы-зонда того же адреса; ждём, пока запись видна */
  const seed = async (ctx, store) => { const z = await ctx.newPage(); await z.goto(base + '__probe'); await z.evaluate(s => { localStorage.clear(); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, store); await z.close(); };
  const booted = p => p.waitForFunction(() => (typeof BOOT === 'object' && BOOT.phase === 'done') || (document.getElementById('bs-fail') && !document.getElementById('bs-fail').hidden), null, { timeout: 60000 }).catch(() => {});
  const journal = p => p.evaluate(() => { if (typeof firstRunClose === 'function') firstRunClose(); showView('journal'); });
  const d = n => { const x = new Date(Date.now() - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const SETTINGS = JSON.stringify({ goal: 'gentle', format: 'classic', level: 'mid', count: 6, groups: ['chest', 'back'], equip: ['db', 'band'], seed: 7, mode: 'single', days: 3, split: 'full', week: 1, day: 0, view: 'plan',
    protect: ['lumbar', 'knees'], customs: [{ id: 'c1', name: 'Мой план', items: [{ id: 'goblet' }] }], custom: 'c1', places: [{ id: 'gym', name: 'Зал', auto: 'gym', equip: ['db', 'bb'] }, { id: 'p9', name: 'Дача', equip: ['db', 'band'] }],
    place: 'gym', placesV: 99, pain: { off: [], log: [], pend: [] }, health: ['meds', 'diabetes'] });
  const DATA = { 'podhod.settings.v1': SETTINGS, 'podhod.log.v1': JSON.stringify({ squat: [{ d: d(3), s: [[80, 5], [80, 5]] }], bbrow: [{ d: d(1), s: [[50, 8]] }] }), 'podhod.body.v1': JSON.stringify({ rows: [{ d: d(2), kg: 81 }] }), 'podhod.planSeen.v1': '1' };
  const before = errors.length;
  try {
    /* ---------- «Приложение не загрузилось»: причина и «Сохранить данные в файл» ---------- */
    let saved = null;
    for (const mode of ['syntax', 'throw', '404', 'abort', 'offline']) {
      const { ctx, p } = await phone();
      await seed(ctx, DATA);
      if (mode === 'syntax') await p.route('**/app.js*', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: 'const a = 1; let = ;' }));
      if (mode === 'throw') await p.route('**/app.js*', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: 'throw new Error("boom at start")' }));
      if (mode === '404') await p.route('**/app.js*', r => r.fulfill({ status: 404, body: 'not found' }));
      if (mode === 'abort' || mode === 'offline') await p.route('**/app.js*', r => r.abort());
      if (mode === 'offline') await p.addInitScript(() => Object.defineProperty(navigator, 'onLine', { get: () => false }));
      await p.goto(base); await p.waitForFunction(() => !document.getElementById('bs-fail').hidden, null, { timeout: 20000 }).catch(() => {});
      const s = await p.evaluate(() => ({ why: document.getElementById('bs-fail').dataset.why, text: document.getElementById('bs-fail').innerText.replace(/\s+/g, ' '),
        btns: [...document.querySelectorAll('#bs-fail button')].filter(b => b.offsetParent).map(b => b.textContent), focus: document.activeElement && document.activeElement.id }));
      const want = { syntax: 'run', throw: 'run', '404': 'net', abort: 'net', offline: 'off' }[mode];
      const net = /Проверьте сеть|Нет сети/.test(s.text);
      check(s.why === want && net === (want !== 'run') && (want !== 'run' || /не запустилось в этом браузере/.test(s.text)) && /Ваши записи не пропали/.test(s.text)
        && s.btns.length === 2 && s.btns.includes('Сохранить данные в файл') && s.btns[0] === (want === 'run' ? 'Сохранить данные в файл' : 'Обновить страницу') && s.focus === (want === 'run' ? 'bs-save' : 'bs-reload'),
        `«Приложение не загрузилось» (${mode}): причина «${want}», о сети — ${want === 'run' ? 'ни слова' : 'да'}, «Сохранить данные в файл» (${JSON.stringify(s)})`);
      if (mode === 'syntax') {
        const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.click('#bs-save')]);
        saved = path.join(tmp, dl.suggestedFilename()); await dl.saveAs(saved);
        check(/^lazy-gym-backup-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename()) && await p.isVisible('#bs-saved'), `«Сохранить данные в файл»: ${dl.suggestedFilename()}, под кнопкой — где искать файл`);
      }
      await ctx.close();
    }
    /* этот файл — на новом устройстве: «Восстановить из копии» возвращает журнал, планы, отметки */
    if (saved) {
      const { ctx, p } = await phone(); await p.goto(base); await booted(p); await journal(p);
      await p.setInputFiles('#imp-file', saved); await p.waitForSelector('#jr-go', { timeout: 15000 }).catch(() => {});
      await p.click('#jr-go'); await p.waitForFunction(() => /^Восстановлено/.test($('#j-msg')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
      const r = await p.evaluate(() => ({ msg: $('#j-msg').textContent, log: Object.keys(LOG.data).sort().join(), plans: S.customs.map(c => c.name).join(), places: S.places.map(p => p.name).join(), protect: S.protect.join(), health: S.health.join() }));
      check(r.log === 'bbrow,squat' && r.plans === 'Мой план' && /Дача/.test(r.places) && r.protect === 'lumbar,knees' && r.health === 'meds,diabetes', `файл с экрана «Приложение не загрузилось» восстанавливается целиком (${JSON.stringify(r)})`);
      await ctx.close();
    }

    /* ---------- обрезанные настройки: плашка называет, что сброшено ---------- */
    {
      const { ctx, p } = await phone(); await seed(ctx, { ...DATA, 'podhod.settings.v1': SETTINGS.slice(0, Math.floor(SETTINGS.length * 0.55)) });
      await p.goto(base); await booted(p);
      const t = await p.evaluate(() => ($('#keep-notes')?.innerText || '').replace(/\s+/g, ' '));
      check(/записаны не до конца/.test(t) && /«Здоровье»/.test(t) && /места/.test(t) && !/прочие настройки\./.test(t) && /отметьте/.test(t), `обрезанные настройки 55 %: плашка называет «Здоровье» и места («${t.slice(0, 260)}»)`);
      await ctx.close();
    }

    /* ---------- удалить все данные ---------- */
    {
      /* что пишет новый запуск сам (чистый браузер) — с этим и сравниваем «как при первом запуске» */
      const f = await phone(); await f.p.goto(base); await f.p.waitForFunction(() => document.getElementById('first-run')?.open, null, { timeout: 60000 }).catch(() => {}); await tick(500);
      const freshKeys = await f.p.evaluate(() => Object.keys(localStorage).sort()); await f.ctx.close();
      const { ctx, p } = await phone(); await seed(ctx, { ...DATA, 'podhod.broken.v1': JSON.stringify([{ key: 'podhod.log.v1', at: '2026-12-01T00:00:00Z', why: 'x', raw: '{' }]), 'podhod.frames.v1': '{}', 'other.site': 'keep' });
      await p.goto(base); await booted(p); await journal(p);
      const snap = () => p.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
      const was = await snap();
      await p.click('#jw-open');
      const open = await p.evaluate(() => ({ focus: document.activeElement.id, panel: $('#jw-panel').innerText.replace(/\s+/g, ' '), btns: [...document.querySelectorAll('#jw-panel button')].map(b => [b.id, b.className]) }));
      check(open.focus === 'jw-cancel' && /сначала сохраните полную копию/.test(open.panel) && JSON.stringify(open.btns.map(b => b[0])) === '["jw-backup","jw-cancel","jw-go"]' && open.btns[1][1] === 'btn' && /armed/.test(open.btns[2][1]),
        `«Удалить все данные»: подтверждение — копия, «Отмена» главной кнопкой и в фокусе, «Удалить всё» второй (${JSON.stringify(open)})`);
      await p.click('#jw-cancel'); await tick(200);
      check(await snap() === was && !(await p.$('#jw-panel')) && /Удаление отменено/.test(await p.textContent('#j-msg')), '«Отмена»: хранилище то же, панель закрыта, «Удаление отменено — ничего не изменилось.»');
      /* копия прямо из подтверждения */
      await p.click('#jw-open');
      const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.click('#jw-backup')]);
      check(/^lazy-gym-backup-/.test(dl.suggestedFilename()), 'в подтверждении «Сохранить полную копию» сохраняет копию');
      /* другая вкладка — перезагружается и не пишет своё. Её запуск пишет настройки (раздел «План»), и эта вкладка их подхватывает
         (settingsMerge) — журнал открываем заново */
      const other = await ctx.newPage(); await other.goto(base); await booted(other); await tick(500);
      await journal(p); if (!(await p.$('#jw-go'))) await p.click('#jw-open');
      await p.click('#jw-go', { timeout: 10000 });
      await p.waitForFunction(() => document.getElementById('first-run')?.open, null, { timeout: 60000 }).catch(() => {}); await tick(800);
      const after = await p.evaluate(() => ({ keys: Object.keys(localStorage).sort(), wiped: ($('.fr-wiped')?.textContent || ''), fr: document.getElementById('first-run').open, other: localStorage.getItem('other.site') }));
      await other.waitForFunction(() => document.getElementById('first-run')?.open, null, { timeout: 60000 }).catch(() => {});
      /* podhod.lang — сам выбор языка страницы: после удаления она открывается с ?lang= своего языка (18e-data-4127a.js: wipeUrl) */
      const stray = after.keys.filter(k => k.startsWith('podhod.') && !freshKeys.includes(k) && k !== 'podhod.lang');
      check(after.fr && /Все данные с этого устройства удалены/.test(after.wiped) && stray.length === 0 && after.other === 'keep' && await other.evaluate(() => document.getElementById('first-run').open),
        `после удаления: первые вопросы со строкой «удалены», в хранилище — только то, что пишет новый запуск (${JSON.stringify({ ...after, freshKeys, stray })}); другая вкладка — тоже первый запуск`);
      await ctx.close();
    }

    /* ---------- первый шаг вопросов: «Уже пользовались? Восстановить из копии» ---------- */
    {
      /* копия из Москвы, 10 дек 02:59 (23:59 по Гринвичу) — карточка «от сегодня» в 09:00, как в имени файла */
      const moscow = { timezoneId: 'Europe/Moscow' };
      const src = await phone(moscow); await src.p.clock.install({ time: new Date('2026-12-09T23:59:00Z') }); await seed(src.ctx, DATA);
      await src.p.goto(base); await booted(src.p); await journal(src.p);
      const [dl] = await Promise.all([src.p.waitForEvent('download', { timeout: 15000 }), src.p.click('#exp-json')]);
      const copy = path.join(tmp, 'moscow-' + dl.suggestedFilename()); await dl.saveAs(copy);
      const [dc] = await Promise.all([src.p.waitForEvent('download', { timeout: 15000 }), src.p.click('#exp-csv')]);
      const csv = path.join(tmp, dc.suggestedFilename()); await dc.saveAs(csv);
      await src.ctx.close();
      check(/2026-12-10\.json$/.test(dl.suggestedFilename()), `копия в 02:59 по Москве — файл …-2026-12-10.json (${dl.suggestedFilename()})`);
      const { ctx, p } = await phone(moscow); await p.clock.install({ time: new Date('2026-12-10T06:00:00Z') });
      await p.goto(base); await p.waitForFunction(() => document.getElementById('first-run')?.open, null, { timeout: 60000 }).catch(() => {}); await tick(600);
      const line = await p.evaluate(() => { const b = document.querySelector('#first-run .fr-restore-b'); if (!b) return null; const r = b.getBoundingClientRect(); return { text: b.closest('.fr-restore').textContent.replace(/\s+/g, ' ').trim(), bottom: Math.round(r.bottom), h: innerHeight, step: $('#first-run').dataset.step }; });
      check(line && line.text === 'Уже пользовались? Восстановить из копии' && line.bottom <= line.h && line.step === 'place', `первый шаг: «Уже пользовались? Восстановить из копии» на первом экране (${JSON.stringify(line)})`);
      await p.setInputFiles('#fr-imp-file', csv); await p.waitForFunction(() => ($('#fr-restore-msg')?.textContent || '').trim(), null, { timeout: 10000 }).catch(() => {});
      const bad = await p.evaluate(() => ({ msg: $('#fr-restore-msg').textContent, open: $('#first-run').open }));
      check(bad.open && /^Это выгрузка журнала для Excel — из неё журнал не восстановить, нужна «Полная копия»/.test(bad.msg), `таблица Excel на первом шаге — ответ здесь же, вопросы на месте (${JSON.stringify(bad)})`);
      await p.setInputFiles('#fr-imp-file', copy); await p.waitForSelector('#jr-h', { timeout: 15000 }).catch(() => {}); await tick(300);
      const ok = await p.evaluate(() => ({ open: $('#first-run').open, view: S.view, h: $('#jr-h')?.textContent, focus: document.activeElement && document.activeElement.id, choice: document.querySelector('input[name="jr-set"]:checked')?.value || null }));
      check(!ok.open && ok.view === 'journal' && ok.h === 'Восстановить из копии от сегодня' && ok.focus === 'jr-h', `копия на первом шаге — журнал с карточкой «Восстановить из копии от сегодня» (${JSON.stringify(ok)})`);
      await p.click('#jr-go'); await p.waitForFunction(() => /^Восстановлено/.test($('#j-msg')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
      const fin = await p.evaluate(() => ({ goal: S.goal, plans: S.customs.map(c => c.name).join(), skipped: !!S.frSkipped, health: S.health.join() }));
      check(fin.plans === 'Мой план' && !fin.skipped && fin.health === 'meds,diabetes', `после восстановления с первого шага — настройки копии, без «Вы пропустили вопросы» (${JSON.stringify(fin)})`);
      /* «Журнал для Excel» в журнале */
      await p.setInputFiles('#imp-file', csv); await tick(500);
      check(/^Это выгрузка журнала для Excel/.test(await p.textContent('#j-msg')), '«Журнал для Excel» в «Восстановить из копии» — «Это выгрузка журнала для Excel…»');
      await ctx.close();
    }

    /* ---------- «Загрузить план»: чужой JSON ---------- */
    {
      const { ctx, p } = await phone(); await seed(ctx, DATA); await p.goto(base); await booted(p);
      const files = { 'hello.json': '{"name":"Hello","items":[1,2]}', 'package.json': '{"name":"my-app","version":"1.0.0","items":["react","vue"]}', 'shopping.json': '{"title":"Список покупок","items":[{"id":1,"text":"молоко"}]}' };
      for (const [n, t] of Object.entries(files)) {
        fs.writeFileSync(path.join(tmp, n), t);
        await p.evaluate(() => openPlanIn()); await p.setInputFiles('#pi-file', path.join(tmp, n)); await p.waitForSelector('#plan-in .warn', { timeout: 10000 }).catch(() => {});
        const r = await p.evaluate(() => ({ warn: [...document.querySelectorAll('#plan-in .warn')].map(w => w.textContent), add: !!$('#pi-add') }));
        check(r.warn.length === 1 && r.warn[0] === 'Это не файл плана Lazy Gym Planner.' && !r.add, `«Загрузить план» ${n}: «Это не файл плана Lazy Gym Planner.», «Добавить» нет (${JSON.stringify(r)})`);
        await p.evaluate(() => $('#plan-in').close());
      }
      await ctx.close();
    }

    /* ---------- обновились с прежней версии с «Лекарствами»: строка о новой отметке «Диабет» (шрифт 200 % — ближе 7 экранов) ---------- */
    {
      const { ctx, p } = await phone({ viewport: { width: 412, height: 839 } });
      const OLD = JSON.stringify({ goal: 'gentle', level: 'beg', mode: 'single', groupsV: 1, health: ['heart', 'meds', 'dizzy'], protect: ['knees', 'lumbar'], place: 'home', dur: 'short', groups: ['chest', 'back', 'shoulders', 'abs', 'glutes', 'quads', 'adductors', 'hams'] });
      await seed(ctx, { 'podhod.settings.v1': OLD, 'podhod.planSeen.v1': '1' });
      await p.goto(base); await booted(p);
      await p.addStyleTag({ content: 'html{font-size:200%}' });
      const r = await p.evaluate(() => { S.fold = null; ensureFold(S).setup = true; S.fold.load = true; regen(); scrollTo(0, 0);
        const hb = document.querySelector('.health-box'), keep = [...hb.querySelectorAll('.hb-keep li')].filter(e => e.checkVisibility()).map(e => e.textContent);
        return { hint: keep.includes(DM_ASK), screens: +((document.querySelector('#plan .card').getBoundingClientRect().top + scrollY) / innerHeight).toFixed(2) }; });
      check(r.hint && r.screens < 7, `«Лекарства» до 4.127: строка о новой отметке «Диабет» на виду, шрифт 200 % — первая карточка ближе 7 экранов (${JSON.stringify(r)})`);
      await p.addStyleTag({ content: 'html{font-size:100%}' });
      await p.evaluate(() => { S.fold.setup = false; regen(); }); await p.click('#h-chips [data-health="diabetes"]');
      const d = await p.evaluate(() => { const t = $('.health-box').textContent; return { hint: t.includes(DM_ASK), sugar: t.includes(MEDS_SUGAR) }; });
      check(!d.hint && d.sugar, `отметил «Диабет» в параметрах — строки о новой отметке нет, строки о сахаре есть (${JSON.stringify(d)})`);
      await ctx.close();
    }

    /* ---------- политика и «Написать автору»; «Диабет»; вис в плашке ---------- */
    for (const lang of ['ru', 'en']) {
      const { ctx, p } = await phone({ locale: lang === 'en' ? 'en-US' : 'ru-RU' }); await seed(ctx, DATA);
      await p.goto(base + (lang === 'en' ? 'en/' : '')); await booted(p); await journal(p);
      const a = await p.evaluate(() => { const l = $('#j-author'), s = $('#j-policy > summary'); return { href: l && l.href, target: l && l.target, text: l && l.textContent, sum: s && s.textContent, vis: !!(l && l.checkVisibility() && s.checkVisibility()), after: !!(l && $('.j-private') && ($('.j-private').compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING)) }; });
      await p.click('#j-policy > summary');
      const pol = await p.evaluate(() => $('#j-policy').innerText.replace(/\s+/g, ' '));
      const ru = lang === 'ru';
      check(a.href === 'https://t.me/Sakrett' && a.target === '_blank' && a.vis && a.after && a.text.startsWith(ru ? 'Написать автору' : 'Contact the author') && a.sum === (ru ? 'Политика конфиденциальности' : 'Privacy policy')
        && (ru ? /не отправляет ваши данные/.test(pol) && /Telegram: @Sakrett/.test(pol) : /doesn’t send your data/.test(pol) && !/[А-Яа-яЁё]/.test(pol)),
        `${lang}: в журнале под строкой о личных данных — «${ru ? 'Политика конфиденциальности' : 'Privacy policy'}» (раскрывается) и «${ru ? 'Написать автору' : 'Contact the author'}» → Telegram (${JSON.stringify(a)})`);
      if (ru) {
        /* «Диабет» — в параметрах; в плашке — строки о сахаре; при беременности плашка называет вис */
        await p.evaluate(() => showView('plan'));
        const dm = await p.evaluate(() => ({ chip: !!document.querySelector('#h-chips [data-health="diabetes"][aria-pressed="true"]'), sugar: $('.health-box').textContent.includes(MEDS_HYPO) }));
        await p.evaluate(() => { S.health = ['meds']; ensureHealth(S); regen(); });
        const meds = await p.evaluate(() => $('.health-box').textContent.includes(MEDS_HYPO) || $('.health-box').textContent.includes(MEDS_SUGAR));
        await p.evaluate(() => { S.health = ['pregnant']; ensureHealth(S); regen(); });
        const preg = await p.evaluate(() => $('.health-box').textContent.replace(/\s+/g, ' '));
        check(dm.chip && dm.sugar && !meds && /Вис на перекладине \(подтягивания, подъём ног и коленей в висе\)/.test(preg),
          `«Диабет» отмечен в параметрах, строки о сахаре — при нём, при одних «Лекарствах» — нет; при беременности плашка называет вис (${JSON.stringify({ ...dm, meds })})`);
      }
      await ctx.close();
    }
  } finally {
    await new Promise(r => srv.close(r)); fs.rmSync(tmp, { recursive: true, force: true });
  }
  if (errors.length > before) check(false, '4.127 А: ошибки страницы — ' + errors.slice(before).join(' | ').slice(0, 300));
}
