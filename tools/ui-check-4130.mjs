/* Проверки выпуска 4.130 «Вид и слова» в браузере (пятый прогон тестеров — Тимур, Галина Ивановна, Майк, Вера).
   Правила без браузера — tools/look-4130.test.js; здесь — то, что видно на экране:
   · вопрос «Завершить тренировку?» — нейтральный (не красный) и целиком на экране;
   · панель «Нагрузка на суставы» в разборе — без красной рамки; список скорости — со стрелкой;
   · пунктир — только у «пусто, можно добавить»: заготовки мест — сплошная рамка, «+ Место» — пунктир;
   · раскрывающиеся блоки — без родного треугольника, стрелка справа;
   · заставка: кот — картинка иконки приложения;
   · «Разобрать технику» без «↗» на карточке, в атласе и на экране тренировки; имя для диктора начинается с него;
   · вкладка «Журнал» — одно имя для диктора; кнопки под планом — в одну строку на 390 px;
   · шрифт 200 %: значки и стрелки блоков выросли; шаг 4 первых вопросов на 360 × 640 — кнопка «Дальше» ниже отметок.
   Вызывается из tools/ui-check.mjs: run({browser, open, check, file, errors}). */
const rgb = s => (s.match(/[\d.]+/g) || []).map(Number);
/* красноватый: красный канал заметно больше зелёного и синего */
const reddish = s => { const [r, g, b] = rgb(s); return r > 150 && r - g > 60 && r - b > 60; };

export default async function run({ browser, open, check, file, errors }) {
  const p = await open(390, 844);
  try {
    /* ---------- заставка ---------- */
    let r = await p.evaluate(() => { const e = document.querySelector('#boot-splash .bs-cat'); return e ? { tag: e.tagName, src: (e.getAttribute('src') || '').slice(0, 22), hid: e.getAttribute('aria-hidden') } : null; });
    check(!r || (r.tag === 'IMG' && /^data:image\/png|icon-192/.test(r.src) && r.hid === 'true'), `заставка: кот — картинка иконки приложения (${JSON.stringify(r)})`);

    /* ---------- план: слова, пунктир, блоки ---------- */
    r = await p.evaluate(() => {
      const vis = e => !!e && e.offsetParent !== null;
      const arrows = [...document.querySelectorAll('button, a, summary, .illus-v')].filter(vis).filter(e => /↗/.test(e.textContent) || /↗/.test(getComputedStyle(e, '::after').content)).map(e => e.textContent.trim().slice(0, 30));
      const zoom = [...document.querySelectorAll('.illus')].filter(vis).slice(0, 3).map(e => e.getAttribute('aria-label') || '');
      const cap = [...document.querySelectorAll('.illus-v')].filter(vis).slice(0, 3).map(e => e.textContent.trim());
      const pre = [...document.querySelectorAll('.pre')].filter(vis).map(e => getComputedStyle(e).borderTopStyle);
      const add = [...document.querySelectorAll('.place-add')].filter(vis).map(e => getComputedStyle(e).borderTopStyle);
      const sums = [...document.querySelectorAll('details > summary')].filter(vis).slice(0, 40).map(s => { const c = getComputedStyle(s), a = getComputedStyle(s, '::after'); return { t: s.textContent.trim().slice(0, 24), list: c.listStyleType, w: parseFloat(a.width), right: a.right, pos: a.position }; });
      const tab = [...document.querySelectorAll('#views button')].map(b => ({ t: b.textContent.trim(), a: b.getAttribute('aria-label'), vh: !!b.querySelector('.vh') }));
      /* 4.131: в «Компактно» на телефоне подписи под рисунком нет (60-dense-4131.css) — остаётся имя кнопки-лупы */
      const compact = innerWidth < 700 && [...document.querySelectorAll('.card[data-ex]')].some(c => !c.classList.contains('open-more'));
      return { arrows, zoom, cap, pre, add, sums, tab, compact };
    });
    check(r.arrows.length === 0, `план: стрелок «↗» нет (${JSON.stringify(r.arrows)})`);
    check((r.cap.length > 0 || r.compact) && r.zoom.length > 0 && r.cap.every(t => t === 'Разобрать технику') && r.zoom.every(t => /^Разобрать технику: /.test(t)), `карточка: подпись и имя рисунка — «Разобрать технику» (${JSON.stringify({ cap: r.cap, zoom: r.zoom })})`);
    check(r.pre.every(s => s === 'solid') && r.add.every(s => s === 'dashed'), `пунктир: заготовки — сплошная рамка, «+ Место» — пунктир (${JSON.stringify({ pre: r.pre, add: r.add })})`);
    check(r.sums.length > 0 && r.sums.every(s => s.list === 'none' && s.pos === 'absolute' && s.w > 5 && s.w < 12), `раскрывающиеся блоки: без треугольника, стрелка справа (${JSON.stringify(r.sums.filter(s => !(s.list === 'none' && s.pos === 'absolute' && s.w > 5 && s.w < 12)))})`);
    check(r.tab.every(t => !t.vh), `вкладки: скрытых дублей названия нет (${JSON.stringify(r.tab)})`);

    /* кнопки под планом — в одну строку */
    r = await p.evaluate(() => { const row = [...document.querySelectorAll('.plan-actions, .p-actions, .actions')].find(e => e.offsetParent && /Поделиться планом/.test(e.textContent)); if (!row) return null; const bs = [...row.querySelectorAll('button, a')].filter(b => b.offsetParent).map(b => { const q = b.getBoundingClientRect(); return { t: b.textContent.trim().slice(0, 20), top: Math.round(q.top), h: Math.round(q.height), over: b.scrollWidth > b.clientWidth + 1 }; }); return bs; });
    check(!r || (r.every(b => !b.over && b.h <= 52)), `кнопки под планом: текст в одну строку и не обрезан (${JSON.stringify(r)})`);

    /* журнал: одно имя вкладки с числом тренировок */
    r = await p.evaluate(() => {
      const d = new Date(); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const name1 = journalTabName(1), name0 = journalTabName(0), extra = journalTabExtra(1);
      return { name1, name0, extra, k };
    });
    check(r.name1 === 'Журнал, 1 тренировка' && r.name0 === '' && !/class="vh"/.test(r.extra), `вкладка «Журнал»: одно имя для диктора (${JSON.stringify(r)})`);

    /* ---------- разбор: панель нагрузки, скорость, «Все упражнения» ---------- */
    await p.evaluate(() => { openMotionItem(previewItem('squat'), 0); }); await p.waitForTimeout(700);
    r = await p.evaluate(() => {
      const sp = document.querySelector('.stress-panel'), sel = document.querySelector('.mv-controls select'), back = document.querySelector('#mv-back'), close = document.querySelector('#mv-close');
      const c = sp && getComputedStyle(sp), s = sel && getComputedStyle(sel);
      return { border: c && c.borderTopColor, bg: c && c.backgroundColor, arrow: s && s.backgroundImage.slice(0, 16), pad: s && parseFloat(s.paddingRight), back: back && back.textContent.trim(), wBack: back && getComputedStyle(back).fontWeight, wClose: close && getComputedStyle(close).fontWeight };
    });
    check(!r.border || (!reddish(r.border) && !reddish(r.bg)), `разбор: панель «Нагрузка на суставы» без красного (${JSON.stringify(r)})`);
    check(/gradient/.test(r.arrow || '') && r.pad >= 20, `разбор: у списка скорости есть стрелка и место под неё (${JSON.stringify(r)})`);
    check(!r.wBack || r.wBack === r.wClose, `разбор: «Все упражнения» и «Закрыть» — одной насыщенности (${r.wBack} / ${r.wClose})`);
    check(r.back === 'Все упражнения', `разбор, открытый из плана: «Все упражнения» без стрелки «назад» (${r.back})`);
    await p.evaluate(() => { try { closeMotion(); } catch (e) {} });

    /* ---------- атлас ---------- */
    await p.evaluate(() => { [...document.querySelectorAll('#views button')].find(b => /Атлас|Упражнения/.test(b.textContent))?.click(); }); await p.waitForTimeout(500);
    r = await p.evaluate(() => { const b = [...document.querySelectorAll('.at-open')].filter(e => e.offsetParent).slice(0, 3); return b.map(e => ({ t: e.textContent.trim(), a: e.getAttribute('aria-label') || '', svg: !!e.querySelector('svg'), after: getComputedStyle(e, '::after').content })); });
    check(r.every(b => !/↗/.test(b.t + b.after) && /^Разобрать технику/.test(b.a || b.t)), `атлас: «Разобрать технику» без «↗» (${JSON.stringify(r)})`);
    await p.evaluate(() => { [...document.querySelectorAll('#views button')][0].click(); }); await p.waitForTimeout(300);

    /* ---------- тренировка: вопрос о завершении ---------- */
    await p.evaluate(() => { [...document.querySelectorAll('button')].find(b => /Начать тренировку/.test(b.textContent) && b.offsetParent)?.click(); }); await p.waitForTimeout(700);
    r = await p.evaluate(() => { const t = document.querySelector('#wv-technique'), q = document.querySelector('.wv-quick'); return { tech: t && (t.getAttribute('aria-label') || '') + '|' + t.textContent.trim(), quick: q && getComputedStyle(q).borderTopStyle + ' ' + getComputedStyle(q).borderTopColor }; });
    check(r.tech && /^Разобрать технику/.test(r.tech) && !/↗/.test(r.tech), `тренировка: кнопка «Разобрать технику» без «↗» (${r.tech})`);
    /* вопрос появляется после первого записанного подхода */
    await p.fill('#wv-kg', '40').catch(() => {}); await p.fill('#wv-reps', '8'); await p.waitForTimeout(700); await p.click('#wv-done'); await p.waitForTimeout(900);
    await p.evaluate(() => { const b = [...document.querySelectorAll('.wv-end [data-wv-end="ask"]')].find(b => b.offsetParent); if (b) b.scrollIntoView({ block: 'end' }); }); await p.waitForTimeout(700);
    await p.evaluate(() => { [...document.querySelectorAll('.wv-end [data-wv-end="ask"]')].find(b => b.offsetParent)?.click(); }); await p.waitForTimeout(500);
    r = await p.evaluate(() => { const a = [...document.querySelectorAll('.wv-end .wv-ask, .wip-end .wv-ask')].find(e => e.offsetParent); if (!a) return null; const c = getComputedStyle(a), q = a.getBoundingClientRect(), y = a.querySelector('.wv-ask-yes'), cy = y && getComputedStyle(y); return { bg: c.backgroundColor, border: c.borderTopColor, top: Math.round(q.top), bottom: Math.round(q.bottom), vh: innerHeight, yes: cy && cy.borderTopColor, yesInk: cy && cy.color }; });
    check(r && !reddish(r.bg) && !reddish(r.border) && !reddish(r.yes || '') && !reddish(r.yesInk || ''), `«Завершить тренировку?» — нейтральный вопрос, без красного (${JSON.stringify(r)})`);
    check(r && r.top >= 0 && r.bottom <= r.vh, `«Завершить тренировку?» — вопрос целиком на экране (${JSON.stringify(r)})`);
    await p.evaluate(() => { try { closeWorkout(); } catch (e) {} });

    /* ---------- шрифт 200 % ---------- */
    r = await p.evaluate(() => {
      const size = () => { const s = [...document.querySelectorAll('details > summary')].find(e => e.offsetParent), i = [...document.querySelectorAll('.btn svg, .chip svg, .ui-i')].find(e => e.getBoundingClientRect().width > 0); return { chev: s ? parseFloat(getComputedStyle(s, '::after').width) : 0, icon: i ? i.getBoundingClientRect().width : 0 }; };
      const a = size(); document.documentElement.style.fontSize = '200%'; const b = size(); document.documentElement.style.fontSize = ''; return { a, b };
    });
    check(r.b.chev >= r.a.chev * 1.8 && (!r.a.icon || r.b.icon >= r.a.icon * 1.8), `шрифт 200 %: стрелки блоков и значки выросли вместе с текстом (${JSON.stringify(r)})`);
  } finally { await p.close(); }

  /* ---------- первый запуск, шаг 4 на маленьком телефоне: кнопка «Дальше» ниже отметок ---------- */
  const c2 = await browser.newContext({ viewport: { width: 360, height: 640 }, firstRun: true });
  try {
    const q = await c2.newPage(); q.on('pageerror', e => errors.push(String(e)));
    await q.goto('file://' + file); await q.waitForFunction(() => document.querySelector('#first-run[open]'), null, { timeout: 60000 });
    for (let i = 0; i < 6; i++) {
      if (await q.evaluate(() => document.querySelector('#first-run').dataset.step === 'more')) break;
      await q.waitForFunction(() => Date.now() - FR.at > FR_GUARD, null, { timeout: 10000 });
      await q.evaluate(() => { const o = [...document.querySelectorAll('#first-run .fr-opt')].find(e => e.offsetParent); if (o) o.click(); else document.querySelector('#first-run .fr-next, #fr-next')?.click(); });
      await q.waitForTimeout(350);
    }
    const r = await q.evaluate(() => { const d = document.querySelector('#first-run'); if (d.dataset.step !== 'more') return { step: d.dataset.step }; const marks = [...d.querySelectorAll('.fr-fold')].filter(e => e.offsetParent).map(e => Math.round(e.getBoundingClientRect().bottom)); const go = [...d.querySelectorAll('button')].filter(b => b.offsetParent && /Дальше|Составить|Готово|Показать план/.test(b.textContent)).map(b => ({ t: b.textContent.trim().slice(0, 16), top: Math.round(b.getBoundingClientRect().top), bottom: Math.round(b.getBoundingClientRect().bottom) })); return { step: 'more', marks, go, vh: innerHeight }; });
    check(r.step === 'more' && r.marks.length === 2 && r.go.length > 0 && r.go.every(b => b.top >= Math.max(...r.marks) && b.bottom <= r.vh), `шаг 4 на 360 × 640: обе отметки и кнопка видны без прокрутки, кнопка ниже отметок (${JSON.stringify(r)})`);
  } finally { await c2.close(); }

  /* ---------- английская версия: поиск обиходными словами, предел веса ---------- */
  const enFile = file.replace(/offline-ru\.html$/, 'offline-en.html');
  if (enFile !== file) {
    const c3 = await browser.newContext({ viewport: { width: 390, height: 844 } });
    try {
      const e = await c3.newPage(); e.on('pageerror', x => errors.push(String(x)));
      await e.goto('file://' + enFile); await e.waitForFunction(() => typeof S === 'object' && typeof regen === 'function'); await e.waitForTimeout(400);
      const r = await e.evaluate(() => { try { firstRunClose(); } catch (x) {} const f = q => { searchMemo = null; const r = searchExercises(q); return { mode: r.mode, first: r.list[0] && r.list[0].id, g: r.list[0] && r.list[0].g, n: r.list.length }; }; return { butt: f('butt'), thigh: f('outer thigh'), pull: f('pull ups'), chin: f('chin-ups'), arms: f('arms'), sit: f('sit-ups'), part: f('standing leg curl'), seat: f('seated leg curl') }; });
      check(r.butt.g === 'glutes' && r.thigh.n === 2 && r.pull.first === 'pullup' && r.chin.first === 'chinup' && ['biceps', 'triceps', 'forearms'].includes(r.arms.g) && r.sit.n > 0 && r.part.mode === 'part' && ['legcurl', 'seatlegcurl'].includes(r.part.first) && r.seat.first === 'seatlegcurl', `en: поиск обиходными словами (${JSON.stringify(r)})`);
    } finally { await c3.close(); }
  }
}
