/* Проверки выпуска 4.120, часть Б, в браузере: отметки о здоровье после сбоя запуска (и экран спасения при повторном сбое),
   плашка беременности при шрифте 200 %, мягкий совет вместо разгрузки после первой тренировки, диктор — число тренировок у
   вкладки «Журнал» после удаления записи, «Вернуть» пропущенное упражнение, «Продолжить тренировку» после конца отдыха,
   стрелки по вкладкам, «тяжелее». Вызывается из tools/ui-check.mjs: run({browser, open, check, fakeFigures, file, errors}).
   Расчёты — tools/marks-4120.test.js, tools/autoreg-4120.test.js. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const tick = ms => new Promise(r => setTimeout(r, ms));

export default async function run({ browser, open, check, fakeFigures, file, errors }) {
  const d = n => { const x = new Date(Date.now() - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const text = (p, sel) => p.evaluate(s => (document.querySelector(s)?.textContent || '').replace(/\s+/g, ' ').trim(), sel);

  /* ---------- п.1: сбой запуска → перезапуск с отметками; сбой и с ними → экран спасения ----------
     Хранилище засевается со страницы-зонда, без сценариев, которые пишут в него до кода страницы (как в ui-check-4119b.mjs);
     падение запуска управляется типом навигации */
  {
    const probeFile = path.join(os.tmpdir(), 'lgp-ui-check-4120b-probe.html');
    fs.writeFileSync(probeFile, '<!doctype html><meta charset="utf-8"><title>probe</title>');
    const store = { 'podhod.planSeen.v1': '1', 'podhod.log.v1': JSON.stringify({ squat: [{ d: d(5), s: [[80, 5]] }] }),
      'podhod.settings.v1': JSON.stringify({ goal: 'strength', protect: ['knees'], health: ['pregnant'], pain: { off: ['hipthrust'], log: [], pend: [] },
        customs: [{ id: 'c1', name: 'Ноги', items: [{ id: 'squat', sets: 4, reps: '6' }] }] }) };
    const BOOM = when => `Object.defineProperty(window, 'PODHOD_LOCALE', { configurable: true, set(v) { this.__loc = v; }, get() { if (${when}) throw new Error('boom'); return this.__loc; } });`;
    const before = errors.length;
    const boot = async when => {
      const c = await browser.newContext({ viewport: { width: 390, height: 844 }, freshMotion: true });
      await c.addInitScript(x => { (0, eval)(x); }, BOOM(when));
      const z = await c.newPage(); await z.goto('file://' + probeFile);
      await z.evaluate(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, store);
      const p = await c.newPage(); p.on('pageerror', e => errors.push(String(e)));
      await p.goto('file://' + file);
      return { c, p, z };
    };
    /* ждём перезапуска: страница перезагружается сама — между попытками документ может смениться */
    const settle = async (p, fn, ms = 60000) => { for (const end = Date.now() + ms; Date.now() < end; await tick(250)) { try { if (await p.evaluate(fn)) return true; } catch (e) {} } return false; };
    {
      const { c, p } = await boot(`performance.getEntriesByType('navigation')[0]?.type !== 'reload'`);
      const ok = await settle(p, () => typeof BOOT === 'object' && BOOT.phase === 'done' && performance.getEntriesByType('navigation')[0]?.type === 'reload');
      await tick(300); await fakeFigures(p);
      const st = await p.evaluate(() => ({ goal: S.goal, protect: S.protect, health: S.health, pain: S.pain.off, customs: S.customs.map(x => x.name) }));
      const note = await text(p, '#keep-notes');
      check(ok && JSON.stringify(st) === JSON.stringify({ goal: 'gentle', protect: ['knees'], health: ['pregnant'], pain: ['hipthrust'], customs: ['Мой план'] })
        && /^Приложение не открылось с сохранёнными настройками и запущено заново\. Журнал и замеры на месте, отметки «Что беречь», «Здоровье» и «больно» действуют\. Цель пока — «Бережно»\. Остальные прежние настройки — цель, свои планы, места — отложены\./.test(note),
        `после сбоя запуска «Что беречь», «Здоровье» и «больно» действуют, цель «Бережно», плашка — по факту (${JSON.stringify({ ok, st, note: note.slice(0, 200) })})`);
      const legs = await p.evaluate(() => { S.groups = ['quads', 'glutes', 'hams']; S.count = 6; regen(); const k = new Set(PROTECT_BY.knees.rules);
        return { all: plan.items.map(i => i.ex.id), bad: plan.items.filter(i => stressIdsOf(i.ex).some(r => k.has(r)) || painBy(i.ex) || !healthOk(i.ex)).map(i => i.ex.id),
          head: ($('#setup-bar')?.textContent || '').replace(/\s+/g, ' ') }; });
      check(legs.all.length >= 3 && !legs.bad.length && /Бережём колени/.test(legs.head), `после сбоя план на ноги без нагрузки на колени, без «больно» и упражнений, неподходящих при беременности (${JSON.stringify(legs)})`);
      await c.close();
    }
    {
      const { c, p, z } = await boot('true');
      await p.waitForSelector('.rescue', { timeout: 60000 }).catch(() => {});
      const r = await p.evaluate(() => ({ rescue: !!document.querySelector('.rescue'), h: document.querySelector('.rescue h1')?.textContent || '', goal: rescueObject().settings?.goal }));
      const stored = await z.evaluate(() => JSON.parse(localStorage.getItem('podhod.settings.v1') || 'null'));
      check(r.rescue && r.h === 'Приложение не открылось' && r.goal === 'strength' && stored && JSON.stringify(stored.protect) === '["knees"]' && !stored.customs,
        `сбой и с отметками — экран «Приложение не открылось»; файл — с настоящими настройками (${JSON.stringify({ r, stored })})`);
      await c.close();
    }
    errors.splice(before); /* ошибки подменённого запуска — нарочно */
  }

  /* ---------- п.2: плашка беременности — строка о диастазе; шрифт 200 %: первая карточка ближе 7 экранов ----------
     план Галины Ивановны из ui-check-4118b.mjs (дом без снаряжения, «Бережно», 20–30 мин, новичок, колени и поясница), но вместо
     давления — беременность. На 4.119.0 — 7,6 экрана, ещё без новой строки */
  {
    const p = await open(412, 839);
    await p.addStyleTag({ content: 'html{font-size:200%}' });
    const r = await p.evaluate(() => { firstRunApply({ place: 'home', equip: [], equipFor: 'home', goal: 'gentle', dur: 'short', level: 'beg', protect: ['knees', 'lumbar'], health: ['pregnant'] });
      S.fold = null; ensureFold(S).setup = true; S.fold.load = true; regen(); scrollTo(0, 0);
      return { screens: +((document.querySelector('#plan .card').getBoundingClientRect().top + scrollY) / innerHeight).toFixed(2), open: document.querySelector('.health-box').open,
        li: [...document.querySelectorAll('.health-box li')].map(x => x.textContent) }; });
    check(r.open && r.screens < 7 && r.li.includes('Если мышцы живота заметно разошлись по средней линии (диастаз), не делайте упражнений на пресс, например скручиваний, и покажитесь реабилитологу.'),
      `беременность: строка о диастазе; шрифт 200 % — первая карточка ближе 7 экранов (${JSON.stringify({ screens: r.screens, open: r.open, n: r.li.length })})`);
    await p.close();
  }

  /* ---------- п.3: на следующий день после первой тренировки с недобором — мягкий совет, а не разгрузка (Кира 1) ---------- */
  {
    const p = await open(390, 844);
    const r = await p.evaluate(y => {
      const rp = '10–12', low = [[14, 9], [14, 8], [14, 8]], ok = [[16, 12], [16, 11], [16, 10]];
      LOG.data = { dbbench: [{ d: y, s: low, rp }], dbrow: [{ d: y, s: ok, rp }], goblet: [{ d: y, s: low, rp }], dbcurl: [{ d: y, s: ok, rp }], dbpress: [{ d: y, s: low, rp }], lunge: [{ d: y, s: ok, rp }] };
      logSaveLocal(); regen();
      return { ar: [...document.querySelectorAll('section.ar li p')].map(x => x.textContent), light: !!document.querySelector('[data-ar-light], [data-ar-deload]') };
    }, d(1));
    check(!r.light && r.ar.some(t => /^В прошлой тренировке в 3 из 6 упражнений не дотянули до нижней границы повторов\. Так бывает, пока подбираете вес/.test(t)) && !r.ar.some(t => /усталость|разгрузочн/.test(t)),
      `после первой тренировки с недобором — мягкий совет, без «Облегчить тренировку» и разгрузочной недели (${JSON.stringify(r)})`);
    await p.close();
  }

  /* ---------- п.4: диктор ---------- */
  {
    const p = await open(390, 844);
    /* (3) удалили единственную запись за сегодня — у вкладки «Журнал» и цифра, и слова: 1 тренировка; «Вернуть» — снова 2 */
    await p.evaluate(([a, b]) => { LOG.data = { squat: [{ d: a, s: [[60, 8], [60, 8]] }], dbcurl: [{ d: b, s: [[10, 10]] }] }; logSaveLocal(); S.view = 'journal'; renderSetup(); renderPlan(); LOG.openId = 'dbcurl'; renderJournal(); }, [d(2), d(0)]);
    const tab = () => p.evaluate(() => { const b = document.querySelector('[data-view="journal"]'); return [b.querySelector('small').textContent, b.getAttribute('aria-label') || ''].join('|'); });   /* 4.130: слова для диктора — в имени вкладки */
    const t0 = await tab();
    await p.click('[data-del="dbcurl"]'); await tick(100); await p.click('[data-del="dbcurl"]'); await tick(300);
    const t1 = await tab(), focus1 = await p.evaluate(() => document.activeElement?.dataset?.histUndo || '');
    await p.click('[data-hist-undo="dbcurl"]'); await tick(300);
    const t2 = await tab();
    check(t0 === '2|Журнал, 2 тренировки' && t1 === '1|Журнал, 1 тренировка' && t2 === '2|Журнал, 2 тренировки' && focus1 === 'dbcurl',
      `удалили единственную запись дня — у вкладки «Журнал» 1 тренировка (цифра и для диктора), «Вернуть» — снова 2 (${JSON.stringify({ t0, t1, t2, focus1 })})`);

    /* (7) вкладки: стрелки — к соседней по кругу, Home и End; Enter открывает; Tab приводит на выбранную (tabindex) */
    await p.evaluate(() => { LOG.data = {}; logSaveLocal(); S.view = 'plan'; renderSetup(); renderPlan(); });
    await p.focus('[data-view="plan"]');
    const at = () => p.evaluate(() => `${document.activeElement?.dataset?.view || document.activeElement?.tagName}:${S.view}`);
    const seq = [];
    for (const k of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'Home', 'End']) { await p.keyboard.press(k); seq.push(await at()); }
    await p.keyboard.press('Enter'); await tick(200);
    const opened = await at(), idx = await p.evaluate(() => [...document.querySelectorAll('#views [role="tab"]')].map(b => `${b.dataset.view}:${b.getAttribute('tabindex')}:${b.getAttribute('aria-selected')}`).join());
    check(seq.join() === 'atlas:plan,journal:plan,plan:plan,journal:plan,plan:plan,journal:plan' && opened === 'journal:journal' && idx === 'plan:-1:false,atlas:-1:false,journal:null:true',
      `вкладки «План / Мышцы / Журнал»: стрелки, Home и End переходят, Enter открывает, в порядке Tab — выбранная (${JSON.stringify({ seq, opened, idx })})`);
    await p.evaluate(() => { S.view = 'plan'; renderSetup(); renderPlan(); });

    /* (4) «Пропустить» → «Вернуть»: фокус на «Пропустить» вернувшегося, диктору — что вернулось и задание */
    await p.evaluate(() => { Object.assign(S, { goal: 'mass', groups: ['chest', 'back'], count: 4 }); regen(); });
    await p.click('#start-workout'); await tick(300);
    await p.click('#wv-skip'); await tick(800);
    await p.click('#wv-unskip'); await tick(300);
    const un = await p.evaluate(() => ({ focus: document.activeElement?.id, say: $('#wv-say').textContent, title: $('#wv-title').textContent }));
    check(un.focus === 'wv-skip' && un.say.startsWith(`Возвращено: ${un.title}, подход 1 из `) && /\. Задание: .+\.$/.test(un.say), `«Вернуть» пропущенное: объявление и фокус на «Пропустить» (${JSON.stringify(un)})`);

    /* (5) отдых кончился давно, «Продолжить тренировку» — одна фраза, без «Отдых. Далее»; отдых кончился при открытом
       экране — «Можно продолжать», как раньше */
    await p.evaluate(() => { const k = $('#wv-kg'); if (k && !k.value) k.value = '20'; $('#wv-reps').value = '10'; $('#wv-done').click(); }); await tick(1700);
    await p.evaluate(() => closeWorkout()); await tick(200);
    await p.evaluate(() => { const st = JSON.parse(localStorage.getItem(WORKOUT_STORE)), sh = 7 * 60e3; st.restUntil -= sh; st.restFrom -= sh; localStorage.setItem(WORKOUT_STORE, JSON.stringify(st));
      window.__said = []; for (const id of ['wv-say', 'wv-rest-say']) new MutationObserver(() => { const t = document.getElementById(id).textContent; if (t) window.__said.push(t); }).observe(document.getElementById(id), { childList: true, characterData: true, subtree: true }); });
    await p.click('#start-workout'); await tick(1200);
    const said = await p.evaluate(() => window.__said.slice());
    await p.evaluate(() => { window.__said.length = 0; workout.restUntil = Date.now() + 400; workout.restOver = null; paintRestPhase(false); }); await tick(1200);
    const later = await p.evaluate(() => window.__said.slice());
    check(said.length === 1 && /^Тренировка продолжается\. Отдых окончен, можно продолжать\. Далее: .+, подход 2 из \d+\.$/.test(said[0]) && later.includes('Можно продолжать'),
      `«Продолжить тренировку» после конца отдыха — одна фраза; конец отдыха на открытом экране — «Можно продолжать» (${JSON.stringify({ said, later })})`);
    await p.evaluate(() => closeWorkout()); await tick(200);

    /* (старое 21) «тяжелее»: диктору «Заменено: … на …», фокус — на «Вернуть», «Вернуть» возвращает */
    await p.evaluate(() => { const st = workoutLoad(); if (st) { st.ended = true; Keep.set(WORKOUT_STORE, JSON.stringify(st)); } LOG.data = {}; logSaveLocal();
      S.place = 'home'; S.adapt = null; ensurePlaces(S); placeOf(S, 'home').equip = []; Object.assign(S, { mode: 'single', goal: 'mass', level: 'beg', groups: ['glutes'], count: 3, equip: [] });
      for (let seed = 1; seed < 60; seed++) { S.seed = seed; swaps = S.swaps = {}; regen(); if (plan.items.some(i => i.ex.id === 'bridge')) break; } renderSetup(); });
    const has = await p.evaluate(() => { const b = [...document.querySelectorAll('.card[data-ex="bridge"] [data-prog]')].find(x => x.textContent === 'тяжелее'); if (!b) return false; b.scrollIntoView({ block: 'center' }); b.focus(); return true; });
    await p.keyboard.press('Enter'); await tick(400);
    const up = await p.evaluate(() => ({ say: $('#plan-status').textContent, focus: document.activeElement?.matches('[data-swap-undo]') ? 'undo' : document.activeElement?.tagName,
      line: (document.querySelector('.sw-done')?.textContent || '').replace(/\s+/g, ' ').trim(), ids: plan.items.map(i => i.ex.id) }));
    await p.keyboard.press('Enter'); await tick(300);
    const back = await p.evaluate(() => plan.items.map(i => i.ex.id));
    check(has && up.say === 'Заменено: Ягодичный мостик на Ягодичный мостик на одной ноге.' && up.focus === 'undo' && up.ids.includes('glutebridge1') && /^Заменено: Ягодичный мостик → Ягодичный мостик на одной ноге\. ?Вернуть$/.test(up.line) && back.includes('bridge'),
      `«тяжелее»: диктору «Заменено: … на …», фокус на «Вернуть», «Вернуть» возвращает (${JSON.stringify({ has, up, back })})`);
    await p.close();
  }
}
