/* Проверки выпуска 4.119, часть Б (план qa-plan-4.118.md, раздел 4.119, п. 9; 4.120, п. 10; замечания Ксении 1–6 и Артёма 1
   к 4.118.0) в браузере: экран спасения → файл → «Открыть без сохранённых данных» → «Восстановить из копии»; файл отложенного
   после однократного падения; две вкладки; плашка испорченных настроек после «Понятно» и перезагрузки; «Загрузить план» с
   файлом не-JSON. Вызывается из tools/ui-check.mjs: run({browser, check, fakeFigures, file, errors}). Расчёты — tools/rescue-4119.test.js. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const tick = ms => new Promise(r => setTimeout(r, ms));

export default async function run({ browser, check, fakeFigures, file, errors }) {
  /* Хранилище — без сценариев до кода страницы (addInitScript). Под нагрузкой (полный прогон ui-check) запись в localStorage
     или sessionStorage, сделанная сценарием в самом начале документа, изредка «отвязывала» хранилище страницы: позже записанное
     этой страницей после перезагрузки пропадало (замер 03.12.2026 под нагрузкой на процессор: со сценариями, которые пишут в
     хранилище, — 6 потерь из 64 перезагрузок, без них — 0 из 49). Отсюда были случайные падения: засев повторялся, пропадала отметка спасения, плашка
     перезапуска не появлялась. Поэтому:
     · засев — со страницы-зонда (пустой файл file://: у всех file:// одно хранилище) до открытия приложения;
     · обёртка «старый вид фигуры» ui-check.mjs (пишет в хранилище при запуске документа) — не для этих страниц (freshMotion);
     · падение запуска управляется window.name и типом навигации, а не хранилищем;
     · перед перезагрузкой — ждём, пока записанное видно из другого документа (зонд), а после — именно новый документ. */
  const probeFile = path.join(os.tmpdir(), 'lgp-ui-check-probe.html');
  fs.writeFileSync(probeFile, '<!doctype html><meta charset="utf-8"><title>probe</title>');
  const newCtx = () => browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true, freshMotion: true });
  /* зонд контекста: засев хранилища и проверка «запись видна из другого документа» */
  const probeOf = async (c, store) => {
    const z = await c.newPage(); await z.goto('file://' + probeFile);
    if (store) await z.evaluate(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, store);
    return z;
  };
  const visible = (z, fn, arg) => z.waitForFunction(fn, arg, { timeout: 30000, polling: 200 });
  /* страница приложения с хранилищем store и сценарием init до кода приложения (только подмена запуска, без хранилища) */
  const seed = async (store, { init = '', ctx = null } = {}) => {
    const c = ctx || await newCtx();
    if (!ctx && init) await c.addInitScript(x => { (0, eval)(x); }, init);
    const z = ctx ? null : await probeOf(c, store);
    const p = await c.newPage(); p.on('pageerror', e => errors.push(String(e)));
    if (!ctx) p.on('close', () => c.close().catch(() => {}));
    p.probe = z || ctx.probe;
    await p.goto('file://' + file);
    await ready(p);
    return p;
  };
  const ready = p => p.waitForFunction(() => !window.__lgpOld && ((typeof BOOT === 'object' && BOOT.phase === 'done') || document.querySelector('.rescue')), null, { timeout: 120000 }).catch(() => {}).then(() => tick(300));
  /* перезагрузка: когда нужная запись видна из другого документа (зонд), и с ожиданием именно нового документа */
  const reload = async (p, fn, arg) => { await visible(p.probe, fn, arg); await p.evaluate(() => { window.__lgpOld = 1; }); await p.reload(); await ready(p); };
  const note = p => p.evaluate(() => ($('#keep-notes')?.textContent || '').replace(/\s+/g, ' ').trim());
  const d = n => { const x = new Date(Date.now() - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  /* все виды данных: цель, свои планы, место, «Что беречь», «Здоровье», «больно», журнал, замеры, гриф, календарь */
  const DATA = {
    'podhod.settings.v1': JSON.stringify({ goal: 'strength', level: 'adv', protect: ['knees'], health: ['heart'], pain: { off: ['bbbench'], log: [{ d: d(3), id: 'bbbench', how: 'removed' }], pend: [] },
      customs: [{ id: 'c1', name: 'Ноги дома', items: [{ id: 'squat', sets: 4, reps: '6' }] }, { id: 'c2', name: 'Верх зал', items: [{ id: 'bbrow', sets: 3, reps: '8' }] }], custom: 'c1',
      places: [{ id: 'gym', name: 'Зал', auto: 'gym', equip: ['bb', 'db', 'bench'] }, { id: 'p9', name: 'Дача', equip: ['db', 'band'] }], place: 'gym', placesV: 99 }),
    'podhod.log.v1': JSON.stringify({ squat: [{ d: d(5), s: [[80, 5], [80, 5]] }], bbrow: [{ d: d(2), s: [[50, 8]] }] }),
    'podhod.body.v1': JSON.stringify({ rows: [{ d: d(4), kg: 82.5 }] }),
    'podhod.gear.v1': JSON.stringify({ bar: 15, plates: [20, 10, 5] }),
    'podhod.ics.v1': JSON.stringify({ time: '07:30', weeks: 6, alarm: 30 }),
    'podhod.workout.v3': JSON.stringify({ stamp: '[]', day: d(0), days: [d(0)], index: 1, done: 1, total: 10 }),
    'podhod.planSeen.v1': '1'
  };
  const STATE = () => ({ goal: S.goal, customs: S.customs.map(c => c.name), places: S.places.map(p => p.name), protect: S.protect, health: S.health, pain: S.pain.off,
    log: Object.keys(LOG.data).sort().join(), body: BODY.rows.length, bar: GEAR_UNITS.kg.bar, ics: ICS.time });
  const WANT = { goal: 'strength', customs: ['Ноги дома', 'Верх зал'], places: ['Зал', 'Дача'], protect: ['knees'], health: ['heart'], pain: ['bbbench'], log: 'bbrow,squat', body: 1, bar: 15, ics: '07:30' };
  /* падение при запуске (как подмена app.js у Ксении), пока выполняется условие when */
  const BOOM = when => `Object.defineProperty(window, 'PODHOD_LOCALE', { configurable: true, set(v) { this.__loc = v; }, get() { if (${when}) throw new Error('boom'); return this.__loc; } });`;
  const restoreFile = async (p, path) => {
    await p.evaluate(() => { S.view = 'journal'; renderSetup(); renderPlan(); });
    await p.setInputFiles('#imp-file', path);
    await p.waitForFunction(() => document.querySelector('.j-restore') || ($('#j-msg')?.textContent || '').trim(), null, { timeout: 10000 }).catch(() => {});
    return p.evaluate(() => ({ panel: ($('.j-restore')?.textContent || '').replace(/\s+/g, ' '), msg: $('#j-msg')?.textContent || '', copy: !!document.querySelector('input[name="jr-set"][value="copy"]:checked') }));
  };
  /* «Восстановить»; 4.119, часть А: при отметке о здоровье и цели не «Бережно» восстановление сначала спрашивает «Врач
     разрешил?» — вопрос обязан быть; отвечаем «Да», чтобы проверить, что вернулось всё; итог — когда он появился */
  const doctorOk = async p => {
    await p.click('#jr-go');
    const asked = await p.waitForSelector('#jr-goal-ask [data-jr-goal="ok"]', { timeout: 15000 }).then(() => true, () => false);
    check(asked, 'восстановление при отметке «Здоровье» и цели «Сила» спрашивает «Врач разрешил?»');
    if (asked) await p.click('#jr-goal-ask [data-jr-goal="ok"]');
    await p.waitForFunction(() => /^Восстановлено/.test($('#j-msg')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
  };
  const before = errors.length;

  /* ---------- п.1: экран «Приложение не открылось» → файл → без данных → восстановление (Ксения 1) ---------- */
  {
    const p = await seed(DATA, { init: BOOM(`!String(window.name).includes('lgp-nocrash')`) });
    await p.waitForSelector('.rescue', { timeout: 20000 }).catch(() => {});
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-rescue="save"]')]);
    const path = await dl.path(), saved = JSON.parse(fs.readFileSync(path, 'utf8'));
    check(saved.settings?.goal === 'strength' && saved.settings?.health?.[0] === 'heart' && saved.gear?.bar === 15 && saved.ics?.time === '07:30' && saved.raw?.['podhod.log.v1'] && saved.broken?.some(x => x.key === 'podhod.settings.v1'),
      `файл с экрана спасения: настройки (из отложенного перезапуском), гриф, календарь, исходные тексты и отложенное (${JSON.stringify(Object.keys(saved))})`);
    await p.evaluate(() => { window.name = 'lgp-nocrash'; });
    /* «Открыть без сохранённых данных»: кнопка — rescueClean() и перезагрузка; здесь перезагрузка — когда отложенное видно */
    check(await p.evaluate(() => document.querySelector('[data-rescue="clean"]')?.textContent === 'Открыть без сохранённых данных'), 'на экране спасения — «Открыть без сохранённых данных»');
    await p.evaluate(() => rescueClean());
    check(await p.evaluate(() => sessionStorage.getItem('podhod.rescued') === '1'), '«Открыть без сохранённых данных» оставляет отметку для плашки после перезагрузки');
    await reload(p, () => localStorage.getItem('podhod.log.v1') == null && JSON.parse(localStorage.getItem('podhod.broken.v1') || '[]').some(x => x.key === 'podhod.log.v1' && x.why === 'rescue'));
    const n = await note(p), clean = await p.evaluate(() => ({ goal: S.goal, health: S.health, log: Object.keys(LOG.data).length }));
    check(/^Приложение открыто без сохранённых данных\. Они не стёрты, а отложены отдельно\..*«Журнал» → «Восстановить из копии»/.test(n) && /Скачать испорченное/.test(n) && !/Удалить/.test(n) && clean.goal !== 'strength' && !clean.health.length && !clean.log,
      `«Открыть без сохранённых данных»: плашка — как вернуть данные (${n}; ${JSON.stringify(clean)})`);
    const r = await restoreFile(p, path);
    check(r.copy && /планы и настройки, ответы «Здоровье»/.test(r.panel) && /Начатая тренировка не вернётся — продолжить её нельзя/.test(r.panel), `панель восстановления: что вернётся и что нет, «Взять из копии» (${r.panel})`);
    await doctorOk(p);
    const msg = await p.evaluate(() => $('#j-msg').textContent), st = await p.evaluate(STATE);
    check(/^Восстановлено: .*планы и настройки — из копии \(цель — Сила, своих планов — 2, мест — 2\).*отметки «Здоровье» из копии — повышенное давление или болезни сердца.*Начатая тренировка не вернётся/.test(msg), `итог восстановления (${msg})`);
    check(JSON.stringify(st) === JSON.stringify(WANT), `вернулось всё: цель, свои планы, места, «Что беречь», «Здоровье», «больно», журнал, замеры, гриф, календарь (${JSON.stringify(st)})`);
    await reload(p, () => { try { const s = JSON.parse(localStorage.getItem('podhod.settings.v1')); return s.goal === 'strength' && s.health.includes('heart') && JSON.parse(localStorage.getItem('podhod.ics.v1')).time === '07:30'; } catch (e) { return false; } });
    const st2 = await p.evaluate(STATE);
    check(JSON.stringify(st2) === JSON.stringify(WANT), `и после перезагрузки (${JSON.stringify(st2)})`);
    await p.close();
  }

  /* ---------- п.2: однократное падение → «Скачать испорченное» → «Восстановить из копии» этим файлом (Ксения 2) ---------- */
  {
    /* падает только первое открытие; перезапуск приложения (location.reload) — уже нет */
    const p = await seed(DATA, { init: BOOM(`performance.getEntriesByType('navigation')[0]?.type !== 'reload'`) });
    await p.waitForFunction(() => typeof BOOT === 'object' && BOOT.phase === 'done' && performance.getEntriesByType('navigation')[0]?.type === 'reload', null, { timeout: 60000 }).catch(() => {}); await tick(300);
    const n = await note(p);
    /* 4.120: отметки «Что беречь», «Здоровье» и «больно» перезапуск оставляет, цель — «Бережно» (tools/ui-check-4120b.mjs) */
    check(/запущено заново\. Журнал и замеры на месте, отметки «Что беречь», «Здоровье» и «больно» действуют\..*Остальные прежние настройки — цель, свои планы, места — отложены\./.test(n) && !/Испорченное не стёрто/.test(n)
      && await p.evaluate(() => S.goal === 'gentle' && S.health.join() === 'heart' && S.protect.join() === 'knees' && S.pain.off.join() === 'bbbench' && S.customs.every(c => c.name !== 'Ноги дома')),
      `однократное падение: плашка — отметки действуют, остальное отложено и как его вернуть (${n})`);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#keep-notes [data-keep="broken"]')]);
    const r = await restoreFile(p, await dl.path());
    check(r.copy && !/не резервная копия/.test(r.msg) && /В копии: планы и настройки, ответы «Здоровье»/.test(r.panel), `файл отложенного принимается, по умолчанию «Взять из копии» (${r.msg || r.panel})`);
    await doctorOk(p);
    const st = await p.evaluate(() => ({ goal: S.goal, customs: S.customs.map(c => c.name), protect: S.protect, health: S.health }));
    check(st.goal === 'strength' && st.customs.join() === 'Ноги дома,Верх зал' && st.protect.join() === 'knees' && st.health.join() === 'heart', `из файла отложенного вернулись цель, свои планы и отметки (${JSON.stringify(st)})`);
    await p.close();
  }
  errors.splice(before); /* ошибки подменённого запуска — нарочно */

  /* ---------- п.6: две вкладки — тренировка в B, кнопка в A (Ксения 6) ---------- */
  {
    const ctx = await newCtx();
    const st = { ...DATA }; delete st['podhod.workout.v3']; st['podhod.settings.v1'] = JSON.stringify({ goal: 'mass', groups: ['chest', 'back'] });
    ctx.probe = await probeOf(ctx, st);
    const A = await seed(null, { ctx }), B = await seed(null, { ctx });
    const btn = pg => pg.evaluate(() => $('#start-workout').textContent.replace(/\s+/g, ' ').trim());
    const a0 = await btn(A);
    await fakeFigures(A); await fakeFigures(B);
    await B.evaluate(() => $('#start-workout').click());
    await B.waitForFunction(() => $('#workout-view').open && !$('#wv-active').hidden, null, { timeout: 15000 });
    for (let i = 0; i < 2; i++) {
      await B.evaluate(() => { const k = $('#wv-kg'), r = $('#wv-reps'); if (k && !k.value) k.value = '20'; if (!r.value) r.value = '8'; $('#wv-done').click(); });
      await B.waitForFunction(n => (workoutCount().done || 0) >= n, i + 1, { timeout: 15000 }).catch(() => {});
      await B.evaluate(() => { const c = $('#wv-continue'); if (c && c.offsetParent) c.click(); });
      await B.waitForFunction(() => !$('#wv-active').hidden || !$('#wv-finish').hidden, null, { timeout: 15000 }).catch(() => {});
    }
    await A.waitForFunction(() => /^Продолжить тренировку/.test($('#start-workout').textContent), null, { timeout: 20000 }).catch(() => {});
    const a1 = await btn(A), b1 = await B.evaluate(() => { closeWorkout(); return $('#start-workout').textContent.replace(/\s+/g, ' ').trim(); });
    check(/^Начать тренировку/.test(a0) && /^Продолжить тренировку → ?2 из \d+ подход/.test(a1) && a1 === b1, `вкладка A без перезагрузки — «Продолжить тренировку», как в B (A: ${a0} → ${a1}; B: ${b1})`);
    await ctx.close();
  }

  /* ---------- п.7: плашка испорченных настроек после «Понятно» и перезагрузки (Артём 1) ---------- */
  for (const raw of ['мусор{{', JSON.stringify({ goal: 5, customs: 7, groups: 'chest' })]) {
    const p = await seed({ 'podhod.settings.v1': raw, 'podhod.log.v1': DATA['podhod.log.v1'], 'podhod.planSeen.v1': '1' });
    const n0 = await note(p);
    await p.click('#keep-notes [data-keep="ok"]');
    /* исправленные записаны сразу; перезагрузка — когда они видны из другого документа */
    const fixed = await p.waitForFunction(() => (localStorage.getItem('podhod.settings.v1') || '').startsWith('{"goal":"mass"'), null, { timeout: 10000 }).then(() => true, () => false);
    await reload(p, () => (localStorage.getItem('podhod.settings.v1') || '').startsWith('{"goal":"mass"'));
    const r = await p.evaluate(() => ({ note: ($('#keep-notes')?.textContent || '').trim(), stored: localStorage.getItem('podhod.settings.v1'), broken: JSON.parse(localStorage.getItem('podhod.broken.v1') || '[]').map(x => x.raw) }));
    check(/настро/.test(n0) && fixed && !r.note && r.stored.startsWith('{"goal":"mass"') && r.broken.includes(raw), `${raw}: после «Понятно» и перезагрузки плашки нет, в памяти — исправленные, исходное отложено (${JSON.stringify({ n0: n0.slice(0, 60), fixed, ...r, stored: r.stored.slice(0, 30) })})`);
    await p.close();
  }

  /* ---------- п.4: «Загрузить план» с файлом не-JSON (Ксения 4) ---------- */
  {
    const p = await seed({ 'podhod.planSeen.v1': '1', 'podhod.settings.v1': '{"goal":"mass","mode":"custom"}' });
    await p.evaluate(() => openPlanIn()); await tick(200);
    await p.setInputFiles('#pi-file', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('Это обычный текст, а не план.\n') });
    await p.waitForFunction(() => /Это не файл плана/.test($('#plan-in')?.textContent || ''), null, { timeout: 5000 }).catch(() => {});
    const t = await p.evaluate(() => $('#plan-in').textContent.replace(/\s+/g, ' '));
    check(/Это не файл плана: в нём нет ни плана, ни ссылки на план\./.test(t) && !/В тексте нет ссылки/.test(t), `«Загрузить план» с файлом не-JSON — про файл (${t.slice(0, 200)})`);
    await p.close();
  }
}
