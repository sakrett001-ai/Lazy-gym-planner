/* Проверки выпуска 4.128, часть Б, в браузере (пятый прогон тестеров, сборка 4.124.0):
   · Игорь Н4, Н5 — дом с гантелями: «только на скамье, а её здесь нет»; улица: в неделе ни двери, ни стула;
   · Кира Н3, Н4 — «Всё тело» + касание «Ягодицы» — только они, строка состояния; второе касание добавляет; «Добавить упражнение»
     дома под «Ягодицы» — и выпады;
   · Майк Н1, Н4 — кардио к «Всему телу» на 45 мин: кардиотренажёр и «Всё тело и кардио»; свёрнутая строка — «и ещё N»;
   · Руслан Н1, Н4, Н6, Н7, пп. 4, 5 — свои блины через запятую (как прочитано, ошибка не закрывает окно), гриф Смита, единицы тела
     отдельно, разминка в фунтах в одну строку, фермер в журнале, место в фунтах, дистанция «22,9» после смены единиц;
   · тренажёр с блинами на экране тренировки — «Вес блинов, кг» и «Вес платформы не считайте»;
   · политика — страницы privacy.html и en/privacy.html с тем же текстом, без внешних ресурсов, «Подробнее» в приложении;
   · календарь в среду — с понедельника этой недели.
   Вызывается из tools/ui-check.mjs: run({browser, check, fakeFigures, file, errors}). Расчёты — tools/places-units-4128b.test.js. */
import path from 'node:path';
import fs from 'node:fs';

export default async function run({ browser, check, fakeFigures, file, errors }) {
  const dist = path.dirname(file), en = path.join(dist, 'lazy-gym-planner-offline-en.html');
  const phone = async ({ w = 390, h = 844, url = file, time = null, locale = 'ru-RU' } = {}) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale });
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(String(e))); p.on('close', () => ctx.close().catch(() => {}));
    if (time) await p.clock.install({ time: new Date(time) });
    await p.goto('file://' + url);
    await p.waitForFunction(() => typeof S === 'object' && typeof regen === 'function', null, { timeout: 30000 });
    await fakeFigures(p);
    await p.evaluate(() => { Object.assign(S, { view: 'plan', units: 'kg', protect: [], health: [], focus: null, fold: null, seed: 7, adapt: null, dur: 'mid' }); LOG.data = {}; regen(); });
    return p;
  };
  /* касание пальцем (Playwright сам докручивает и ждёт, пока элемент встанет) */
  const tap = (p, sel) => p.locator(sel).tap();
  const p = await phone();

  /* ---------- места ---------- */
  {
    const r = await p.evaluate(() => {
      const out = {};
      Object.assign(S, { mode: 'program', place: 'home', goal: 'mass', level: 'mid', days: 3, split: 'full', format: 'classic', week: 1, day: 0 }); ensurePlaces(S); regen();
      out.home = document.querySelector('.kinds-note')?.textContent || '';
      const lines = [];
      for (const level of ['beg', 'adv']) {
        Object.assign(S, { place: 'street', level, goal: level === 'beg' ? 'cut' : 'mass', days: level === 'beg' ? 3 : 4, split: level === 'beg' ? 'full' : 'ul' }); ensurePlaces(S);
        regen();
        for (let d = 0; d < S.days; d++) { document.querySelector(`[data-day="${d}"]`).click(); lines.push(...[...document.querySelectorAll('#plan .card')].map(c => c.textContent.replace(/\s+/g, ' '))); }
      }
      out.street = lines.filter(t => /дверь|стул|стол/.test(t));
      out.inv = lines.some(t => /Австралийские подтягивания/.test(t));
      return out;
    });
    check(/Нет с весом: жим над головой, жим лёжа — с гантелями в приложении это делается только на скамье, а её здесь нет/.test(r.home) && !/нет снаряда с весом/.test(r.home),
      `дом с гантелями: «только на скамье, а её здесь нет», не «нет снаряда с весом» (Игорь Н4) (${r.home.slice(0, 200)})`);
    check(!r.street.length && r.inv, `улица, новичок и опытный: в карточках ни двери, ни стула, ни стола; тяга — австралийские подтягивания (Игорь Н5) (${r.street.slice(0, 2)})`);
  }

  /* ---------- мышцы ---------- */
  {
    await p.evaluate(() => { Object.assign(S, { mode: 'single', place: 'gym', goal: 'mass', level: 'adv', dur: 'mid', groups: GROUP_PRESETS.find(x => x.id === 'full').g.slice(), fold: { setup: false } }); ensurePlaces(S); regen(); });
    await tap(p, '#g-chips [data-g="glutes"]'); await p.waitForTimeout(150);
    const a = await p.evaluate(() => ({ g: S.groups.join(), msg: $('#lp-msg').hidden ? '' : $('#lp-msg').textContent, role: $('#lp-msg').getAttribute('role') }));
    await tap(p, '#g-chips [data-g="abs"]'); await p.waitForTimeout(150);
    const b = await p.evaluate(() => ({ g: S.groups.join(), msg: $('#lp-msg').hidden }));
    await tap(p, '#g-presets [data-gp="full"]'); await p.waitForTimeout(150);
    const c = await p.evaluate(() => S.groups.length);
    check(a.g === 'glutes' && a.msg === 'В тренировке теперь только: ягодицы. Касание другой мышцы добавит её, «Всё тело» вернёт все.' && a.role === 'status' && b.g === 'abs,glutes' && b.msg && c === 8,
      `«Всё тело» + «Ягодицы» — только ягодицы и строка состояния; «Пресс» — добавляется; «Всё тело» возвращает все (Кира Н4) (${JSON.stringify({ a, b, c })})`);
    /* кардио к «Всему телу» на 45 мин (касание «Кардио» не снимает остальные) */
    await tap(p, '#g-chips [data-g="cardio"]'); await p.waitForTimeout(150);
    const k = await p.evaluate(() => ({ n: S.groups.length, title: $('.p-title').textContent, cardio: plan.items.filter(it => it.ex.g === 'cardio').map(it => it.name), warn: $('#plan .warn')?.textContent || '' }));
    check(k.n === 9 && k.title === 'Всё тело и кардио' && k.cardio.length === 1 && !/Кардио/.test(k.warn), `кардио к «Всему телу», 45 мин: «${k.title}», в плане ${k.cardio} (Майк Н1)`);
    /* свёрнутая строка подходов */
    await p.evaluate(() => { S.groups = GROUP_PRESETS.find(x => x.id === 'full').g.slice(); S.fold = { setup: true, load: true }; regen(); });
    const s = await p.evaluate(() => $('.p-load .cg-s').textContent);
    check(/ и ещё \d$/.test(s), `свёрнутая строка «Подходов на группу мышц» — «и ещё N» (Майк Н4, Вера Н9): «${s}»`);
    /* «Добавить упражнение» дома: под «Ягодицы» — и выпады */
    const g = await p.evaluate(() => { S.places.find(x => x.id === 'home').equip = ['db']; S.place = 'home'; ensurePlaces(S);
      S.customs = [{ id: 'k1', name: 'Попа и пресс дома', place: 'home', goal: 'cut', level: 'beg', format: 'classic', items: [{ id: 'crunch' }] }]; S.custom = 'k1'; S.mode = 'custom'; ensureCustoms(S); loadPlanSettings(); S.groups = ['abs', 'glutes']; cpTab = 'groups'; regen();
      const h = [...document.querySelectorAll('#cp-list .cp-gh')].find(x => /Ягодицы/.test(x.textContent)); const out = []; let e = h && h.nextElementSibling;
      while (e && !e.classList.contains('cp-gh')) { if (e.classList.contains('cp-row')) out.push(e.querySelector('.cp-open b').textContent); e = e.nextElementSibling; }
      return { n: h ? h.querySelector('small').textContent : '', names: out };
    });
    check(+g.n >= 6 && g.names.some(n => /выпад/i.test(n)) && g.names.some(n => /мостик/i.test(n)), `«Добавить упражнение» дома, «Ягодицы»: ${g.n} — ${g.names.slice(0, 6).join(', ')} (Кира Н3)`);
  }

  /* ---------- «Гриф и блины»: свои блины через запятую, гриф Смита ---------- */
  {
    await p.evaluate(() => { S.mode = 'single'; S.place = 'gym'; ensurePlaces(S); regen(); openGear(); });
    await p.fill('#gear-plates', '25,20,15,10,5,2,5,1,25');
    const r1 = await p.evaluate(() => ({ read: $('#gear-read').textContent, inv: $('#gear-plates').getAttribute('aria-invalid'), desc: $('#gear-plates').getAttribute('aria-describedby') }));
    await p.fill('#gear-plates', 'абв'); await p.click('#gear-save'); await p.waitForTimeout(100);
    const r2 = await p.evaluate(() => ({ open: $('#gear-view').open, read: $('#gear-read').textContent, inv: $('#gear-plates').getAttribute('aria-invalid'), focus: document.activeElement?.id }));
    await p.fill('#gear-plates', '25,20,15,10,5,2,5,1,25'); await p.fill('#gear-smith', '7'); await p.click('#gear-save'); await p.waitForTimeout(100);
    const r3 = await p.evaluate(() => ({ open: $('#gear-view').open, plates: gearU().plates.join(' '), smith: gearU().smith,
      warm: warmupHtml({ ex: EXI.smithsquat, rx: { reps: '5' }, eqIds: ['smith'] }, 100).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') }));
    check(r1.read === 'Блины: 25 · 20 · 15 · 10 · 5 · 2,5 · 1,25 кг' && !r1.inv && r1.desc === 'gear-read', `свои блины «25,20,15,10,5,2,5,1,25» — семь блинов, как прочитано — под полем (Руслан Н1) (${JSON.stringify(r1)})`);
    check(r2.open && /^Не получилось прочитать «абв»/.test(r2.read) && r2.inv === 'true' && r2.focus === 'gear-plates', `«абв» — окно не закрывается, ошибка под полем, фокус в поле (${JSON.stringify(r2)})`);
    check(!r3.open && r3.plates === '25 20 15 10 5 2.5 1.25' && r3.smith === 7 && /Гриф Смита 7 кг/.test(r3.warm), `сохранено: блины и гриф Смита 7 кг — в разминке Смита (${JSON.stringify(r3).slice(0, 200)})`);
    await p.evaluate(() => { gearU().smith = null; gearU().plates = [25, 20, 15, 10, 5, 2.5, 1.25]; gearSave(); });
  }

  /* ---------- единицы тела, фермер, место в фунтах, разминка в фунтах ---------- */
  {
    await p.evaluate(() => { S.units = 'lb'; S.bodyUnits = null; BODY.rows = [{ d: todayKey(), kg: 93, waist: 88 }]; LOG.data = { farmer: [{ d: todayKey(), s: [[32, 20]] }] }; S.view = 'journal'; saveSettings(); renderSetup(); renderPlan(); });
    const before = await p.evaluate(() => [...document.querySelectorAll('#b-form label')].slice(0, 2).map(l => l.textContent.trim()).join(' | '));
    await tap(p, '[data-body-units="kg"]'); await p.waitForTimeout(150);
    const after = await p.evaluate(() => ({ labels: [...document.querySelectorAll('#b-form label')].slice(0, 2).map(l => l.textContent.trim()).join(' | '), s: S.bodyUnits, u: S.units, focus: document.activeElement?.dataset?.bodyUnits,
      now: $('.b-now')?.textContent.replace(/\s+/g, ' ') || '', day: $('.j-days .j-dt')?.textContent || '' }));
    check(before === 'Дата | Вес, фунт' && after.labels === 'Дата | Вес, кг' && after.s === 'kg' && after.u === 'lb' && after.focus === 'kg' && /93\s*кг/.test(after.now),
      `единицы тела отдельно: снаряд в фунтах, «Вес, кг», фокус на кнопке (Руслан Н4) (${before} → ${JSON.stringify(after)})`);
    check(after.day === 'с весом', `журнал: прогулка фермера 32 кг — «с весом», а не «свой вес» (Руслан Н7): «${after.day}»`);
    const pl = await p.evaluate(() => { S.view = 'plan'; S.place = 'home'; ensurePlaces(S); renderSetup(); renderPlan(); return $('#place-w-db-h').textContent; });
    check(/шагом 5 фунтов\.$/.test(pl) && /10 15 20 25/.test(pl) && !/фунт\./.test(pl), `место в фунтах: «шагом 5 фунтов», примеры в фунтах (Руслан, п. 5): «${pl}»`);
    const wu = await p.evaluate(() => {
      const kg = [225, 315, 405].map(v => Math.round(v * 0.45359237 * 1e5) / 1e5);
      S.place = 'gym'; ensurePlaces(S);
      S.customs = [{ id: 'r1', name: 'Пт тяга', goal: 'strength', format: 'classic', level: 'adv', place: 'gym', items: [{ id: 'deadlift', sets: 3, reps: '5/3/1', kg, ku: 'lb' }] }]; S.custom = 'r1'; S.mode = 'custom'; ensureCustoms(S); loadPlanSettings(); S.fold = { setup: true, load: true, cards: 'full' }; regen();
      const d = document.querySelector('.c-warm details'); d.open = true;
      const cells = [...d.querySelectorAll('.wu-kg')], lh = parseFloat(getComputedStyle(cells[0]).lineHeight) || 20;
      const note = d.querySelector('.wu-note-f'), btn = note.querySelector('[data-gear]');
      return { multi: cells.filter(c => c.getClientRects().length > 1 || c.getBoundingClientRect().height > lh * 1.6).map(c => c.textContent), words: cells.map(c => c.textContent).slice(0, 2), after: btn.nextSibling ? btn.nextSibling.textContent : '' };
    });
    check(!wu.multi.length && /фунтов$/.test(wu.words[1]) && wu.after === '', `разминка в фунтах: «${wu.words.join(', ')}» — в одну строку, после «настроить» нет « .» (Руслан Н6) (${wu.multi})`);
  }

  /* ---------- тренажёр с блинами и дистанция после смены единиц ---------- */
  {
    const w = await p.evaluate(() => { S.units = 'kg'; S.customs = [{ id: 'a1', name: 'Ноги', goal: 'mass', format: 'classic', level: 'beg', place: 'gym', items: [{ id: 'legpress' }, { id: 'farmer' }] }]; S.custom = 'a1'; S.mode = 'custom'; ensureCustoms(S); loadPlanSettings(); regen(); startWorkout('legpress');
      return { cap: $('#wv-weight-caption').textContent, hint: $('#wv-input-hint').textContent }; });
    check(w.cap === 'Вес блинов, кг' && /^Вес платформы не считайте\. /.test(w.hint), `экран тренировки, жим ногами: «${w.cap}», «${w.hint.slice(0, 60)}» (решение владельца, 4.126 Б, вопрос 4)`);
    /* прогулка фермера: подход в фунтах и ярдах, затем кг — следующий подход «22,9 м», а не «22.86» (Руслан, п. 4) */
    const q = await p.evaluate(() => { closeWorkout(); LOG.data = {}; S.units = 'lb'; saveSettings(); regen(); startWorkout('farmer'); $('#wv-kg').value = '100'; $('#wv-reps').value = '25'; return true; });
    await p.click('#wv-done'); await p.waitForTimeout(300);
    /* число подхода выше — то, что ляжет на «Записать следующий подход» (workoutQuickSet) */
    const d = await p.evaluate(() => { closeWorkout(); S.units = 'kg'; saveSettings(); regen(); startWorkout('farmer');
      const s = workout.queue.find(x => x.it.ex.id === 'farmer' && x.k === 1), D = workoutDefaults(s, suggest(s.it), null); return D.carry; });
    check(q && d === '22,9', `прогулка фермера после смены фунтов на кг: следующий подход — «${d}» м, а не «22.86» (Руслан, п. 4)`);
    await p.evaluate(() => closeWorkout());
  }

  /* ---------- политика: «Подробнее» и страницы ---------- */
  {
    const app = await p.evaluate(() => { S.view = 'journal'; renderSetup(); renderPlan(); const d = $('#j-policy'); d.open = true; const a = d.querySelector('.j-policy-more a');
      return { paras: [...d.querySelectorAll('p:not(.j-policy-more)')].map(x => x.textContent.replace(/\s+/g, ' ').trim()), href: a.href, target: a.target, h: a.getBoundingClientRect().height }; });
    check(app.href === 'https://sakrett001-ai.github.io/Lazy-gym-planner/privacy.html' && app.target === '_blank' && app.h >= 44, `политика в приложении: «Подробнее» — на страницу (в офлайн-файле — на сайте), поле нажатия ${app.h} px (${app.href})`);
    for (const [lang, rel] of [['ru', 'privacy.html'], ['en', 'en/privacy.html']]) {
      const f = path.join(dist, rel), html = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
      /* без внешних ресурсов: ни сценариев, ни стилей и картинок по ссылке, ни src= */
      check(html && !/<script|<link[^>]+stylesheet|<img|<iframe|\ssrc=|@import|url\(/i.test(html), `страница политики ${rel} есть и без внешних ресурсов`);
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, locale: lang === 'en' ? 'en-US' : 'ru-RU' });
      const q = await ctx.newPage(); q.on('pageerror', e => errors.push(String(e))); q.on('close', () => ctx.close().catch(() => {}));
      const reqs = []; q.on('request', r => reqs.push(r.url()));
      await q.goto('file://' + f); await q.waitForSelector('h1', { timeout: 30000 });
      const pg = await q.evaluate(() => ({ h1: document.querySelector('h1')?.textContent, paras: [...document.querySelectorAll('article p')].map(x => x.textContent.replace(/\s+/g, ' ').trim()), lang: document.documentElement.lang,
        wide: document.documentElement.scrollWidth > innerWidth }));
      if (lang === 'ru') check(JSON.stringify(pg.paras) === JSON.stringify(app.paras) && pg.h1 === 'Политика конфиденциальности', `privacy.html — тот же текст, что в «Журнале» (${pg.paras.length} абзацев)`);
      else check(pg.h1 === 'Privacy policy' && pg.paras.length === 6 && !/[А-Яа-яЁё]/.test(pg.paras.join(' ')), `en/privacy.html — по-английски, 6 абзацев`);
      check(pg.lang === lang && !pg.wide && reqs.every(u => u.startsWith('file://')), `${rel}: язык ${pg.lang}, без прокрутки вбок, запросов вне страницы нет (${reqs.filter(u => !u.startsWith('file://'))})`);
      await q.close();
    }
    const sw = fs.readFileSync(path.join(dist, 'sw.js'), 'utf8');
    check(/'privacy\.html'/.test(sw), 'сервис-воркер держит страницу политики в оболочке (без сети открывается она)');
  }
  await p.close();

  /* ---------- календарь в среду ---------- */
  {
    const q = await phone({ time: '2026-12-09T10:00:00' });
    const v = await q.evaluate(() => { Object.assign(S, { mode: 'program', place: 'gym', goal: 'mass', level: 'mid', days: 3, split: 'full', week: 2 }); ensurePlaces(S); regen(); openIcs(); return $('#ics-start').value; });
    check(v === '2026-12-07', `«В календарь» в среду 9 декабря — с понедельника этой недели, 7 декабря (вопрос 4 ревью 4.127 Б): ${v}`);
    await q.close();
  }

  /* ---------- английская версия ---------- */
  {
    const q = await phone({ url: en, locale: 'en-US' });
    const e = await q.evaluate(() => { S.units = 'lb'; openGear(); const i = $('#gear-plates'); i.value = '45,35,25,10,5,2.5'; i.dispatchEvent(new Event('input', { bubbles: true }));
      const r = { smith: [...document.querySelectorAll('#gear-view label')].map(l => l.firstChild.textContent).join(' | '), read: $('#gear-read').textContent };
      $('#gear-view').close(); S.view = 'journal'; renderSetup(); renderPlan(); r.body = [...document.querySelectorAll('.b-units span, .b-units button')].map(x => x.textContent).join(' | '); return r; });
    check(/Smith bar, lb/.test(e.smith) && e.read === 'Plates: 45 · 35 · 25 · 10 · 5 · 2.5 lb' && e.body === 'Body units | kg, cm | lb, in', `английская версия: «Smith bar», «Plates: …», «Body units» (${JSON.stringify(e)})`);
    await q.close();
  }
}
