/* Проверки выпуска 4.124, часть Б, в браузере (план qa-plan-4.118.md, раздел 4.124; замечания анатома Андрея Викторовича
   и Майка, четвёртый прогон; вопросы 5 и 6 ревью 4.123 Б): мышцы тяг сверху в разборе, советы меток нагрузки, подписи фаз
   и кнопка положения у становой, английский атлас (кардио без повтора названия, поиск «inner thigh»), вид фигуры одной кнопкой
   на низком экране подхода, рамка полей. Контраст рамки полей на всех экранах — tools/a11y-check.mjs (п. 10).
   Вызывается из tools/ui-check.mjs: run({browser, open, check, fakeFigures, file, errors}). Расчёты — tools/atlas-4124b.test.js. */
const txt = s => (s || '').replace(/\s+/g, ' ').trim();

export default async function run({ browser, open, check, fakeFigures, file, errors }) {
  /* ---------- п.1–3: разбор — мышцы тяги верхнего блока, советы меток, подписи фаз становой ---------- */
  {
    const p = await open(390, 844);
    const motion = async id => {
      await p.evaluate(id => { const d = document.querySelector('#motion-view'); if (d.open) d.close(); openMotionItem(previewItem(id)); }, id);
      await p.waitForFunction(id => document.querySelector('#motion-view').open && typeof detailMotion === 'object' && detailMotion && detailMotion.it.ex.id === id && document.querySelector('#mv-exercise').value === id, id, { timeout: 20000 });
    };
    await motion('latpull');
    const m = await p.evaluate(() => {
      const t = document.querySelector('#mv-muscle-toggle'); if (!t.checked) t.click();
      return { pri: document.querySelector('#mv-primary').textContent, sec: document.querySelector('#mv-secondary').textContent,
        phases: [...document.querySelectorAll('#mv-muscle-list > li:not(.muscle-region-row) strong')].map(x => x.textContent) };
    });
    const working = [...m.pri.split(', '), ...m.sec.split(', ')];
    check(m.phases.length === working.length && m.phases.every(x => working.includes(x)) && working.includes('Трапеции') && !m.phases.includes('Прямая мышца живота'),
      `разбор тяги верхнего блока: «Мышцы по фазам» и «Работающие мышцы» — одни и те же группы, трапеции в обоих, пресса нет (${JSON.stringify(m)})`);

    for (const [id, re] of [['pecdeck', /локти не уходили за спину/], ['standcalf', /в тренажёре для жима ногами или сидя[\s\S]*только до уровня носков/], ['farmer', /приседая[\s\S]*со скамьи/]]) {
      await motion(id);
      const s = txt(await p.evaluate(() => document.querySelector('#mv-stress-list').textContent));
      check(re.test(s) && !/Опускайтесь до комфортной глубины|сидя с опорой спины или лёжа/.test(s), `разбор, ${id}: совет под меткой нагрузки — про это упражнение («${s.slice(0, 160)}…»)`);
    }

    /* становая: кнопка положения t = 1 — «Верхняя точка», подпись над рисунком и пояснение «Мышц по фазам» — теми же словами */
    for (const [id, want] of [['deadlift', 'Верхняя точка'], ['squat', 'Нижняя точка'], ['bbcurl', 'Конечная точка'], ['kbswing', 'Верхняя точка']]) {
      await motion(id);
      await p.evaluate(() => { const t = document.querySelector('#mv-muscle-toggle'); if (!t.checked && !t.disabled) t.click(); });
      /* нажатие — событием на самой кнопке, а не по координатам: в полном прогоне под нагрузкой нажатие у сгибания со штангой
         не дошло до кнопки (часы остались в начале — «Исходное положение»), отдельно — проходило */
      await p.evaluate(() => document.querySelector('[data-mv-pose="end"]').click());
      const r = await p.evaluate(() => ({ btn: document.querySelector('[data-mv-pose="end"]').textContent, label: document.querySelector('#mv-phase').textContent, note: document.querySelector('#mv-muscle-note').textContent }));
      check(r.btn === want && r.label === want && (id === 'kbswing' || r.note.startsWith(want + ':')), `разбор, ${id}: кнопка положения, подпись фазы и пояснение — «${want}» (${JSON.stringify(r)})`);
    }
    await motion('deadlift');
    await p.evaluate(() => document.querySelector('[data-mv-pose="return"]').click());
    const back = await p.evaluate(() => ({ btn: document.querySelector('[data-mv-pose="return"]').textContent, label: document.querySelector('#mv-phase').textContent, note: document.querySelector('#mv-muscle-note').textContent }));
    check(back.btn === 'Опускание' && back.label === 'Опускание' && back.note === 'Мышцы контролируют опускание.', `разбор становой: кнопка середины опускания, подпись и пояснение — «Опускание» (${JSON.stringify(back)})`);
    /* кнопка середины фазы возврата — той же подписью, что над рисунком в этот момент */
    for (const [id, want] of [['squat', 'Подъём'], ['bbcurl', 'Возврат'], ['kbswing', 'Замах назад']]) {
      await motion(id);
      await p.evaluate(() => document.querySelector('[data-mv-pose="return"]').click());
      const r = await p.evaluate(() => ({ btn: document.querySelector('[data-mv-pose="return"]').textContent, label: document.querySelector('#mv-phase').textContent }));
      check(r.btn === want && r.label === want, `разбор, ${id}: кнопка середины возврата и подпись фазы — «${want}» (${JSON.stringify(r)})`);
    }
    await p.close();
  }

  /* ---------- п.4: английский атлас — кардио без повтора названия, поиск «inner thigh» ---------- */
  {
    const enFile = file.replace(/-ru\.html$/, '-en.html');
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    p.on('pageerror', e => errors.push(String(e)));
    await p.goto('file://' + enFile); await p.waitForFunction(() => typeof S === 'object' && typeof regen === 'function', null, { timeout: 60000 });
    await fakeFigures(p);
    await p.evaluate(() => { try { firstRunClose(); } catch (e) {} S.view = 'atlas'; S.atlasM = 'quads'; regen(); const s = document.querySelector('[data-atlas-show]'); if (s) s.click(); });
    const rows = await p.evaluate(() => [...document.querySelectorAll('.at-row .at-n')].map(n => [n.querySelector('b').textContent, n.querySelector('small').textContent]));
    const cardio = rows.filter(([n]) => /^(Treadmill|Stationary bike|Elliptical|Stair climber|Rowing machine)$/.test(n));
    check(cardio.length >= 4 && cardio.every(([n, s]) => !s.toLowerCase().split(' · ').includes(n.toLowerCase())) && cardio.every(([, s]) => /^together with/.test(s)),
      `английский атлас: у кардиотренажёров под названием нет его повтора (${JSON.stringify(cardio)})`);
    await p.evaluate(() => { S.view = 'plan'; regen(); openGallery(); });
    for (const q of ['inner thigh', 'adductor', 'hip adduction']) {
      await p.fill('.mv-gsearch input', q);
      await p.waitForFunction(q => [...document.querySelectorAll('.mv-tile')].some(t => t.getClientRects().length) || /Nothing found/.test(document.querySelector('#motion-view').textContent), q, { timeout: 10000 }).catch(() => {});
      const names = await p.evaluate(() => [...document.querySelectorAll('.mv-tile .mv-tname')].filter(e => e.getClientRects().length).map(e => e.textContent.trim()));
      check(names.length >= 3 && names.every(n => /adduction|Copenhagen/i.test(n)), `английский атлас, поиск «${q}»: упражнения на приводящие (${names.join(', ')})`);
    }
    await p.fill('.mv-gsearch input', 'treadmill'); await p.waitForTimeout(300);
    const tile = await p.evaluate(() => { const t = [...document.querySelectorAll('.mv-tile')].find(x => x.getClientRects().length && /Treadmill/.test(x.querySelector('.mv-tname').textContent)); return t ? { name: t.querySelector('.mv-tname').textContent, sub: t.querySelector('.mv-tsub')?.textContent ?? null } : null; });
    check(tile && tile.sub !== 'Treadmill', `английский атлас: плитка «Treadmill» без строки «Treadmill» под названием (${JSON.stringify(tile)})`);
    await p.close();
  }

  /* ---------- п.5: вид фигуры одной кнопкой на низком экране подхода, тремя — на высоком ---------- */
  for (const [w, h, one] of [[360, 664, true], [390, 700, true], [390, 740, true], [390, 844, false]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(String(e)));
    try {
      await p.goto('file://' + file); await p.waitForFunction(() => typeof S === 'object' && typeof regen === 'function', null, { timeout: 60000 });
      await fakeFigures(p);
      /* заглушка с переключением слоёв: так доступны все три вида (без неё — только «Манекен», как без объёмной графики) */
      await p.evaluate(() => { const f = window.createMotionFigure; window.createMotionFigure = (...a) => Object.assign(f(...a), { setLayers() {} }); });
      await p.evaluate(() => { try { firstRunClose(); } catch (e) {} motionPrefs.view = 'anatomy'; Object.assign(S, { view: 'plan', mode: 'single', groups: ['quads', 'glutes'], count: 4, seed: 3 }); LOG.data = {}; regen(); document.querySelector('#start-workout').click(); });
      await p.waitForFunction(() => document.querySelector('#workout-view').open && document.querySelector('#wv-figure').getBoundingClientRect().width > 0, null, { timeout: 20000 });
      const st = () => p.evaluate(() => {
        const g = document.querySelector('#wv-figure'), b = g.querySelector('.wv-figure-one'), vis = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none';
        const three = [...g.querySelectorAll('[data-wv-figure]')], r = g.getBoundingClientRect();
        return { one: vis(b), three: three.filter(vis).length, text: b ? b.querySelector('.wv-fo-t').textContent : null, name: b ? b.getAttribute('aria-label') : null, disabled: b ? b.disabled : null,
          pressed: (three.find(x => x.getAttribute('aria-pressed') === 'true') || {}).textContent, view: motionPrefs.view, w: Math.round(r.width), h: b ? Math.round(b.getBoundingClientRect().height) : 0 };
      });
      let s = await st();
      if (!one) { check(!s.one && s.three === 3, `экран подхода ${w} × ${h}: три кнопки вида, как было (${JSON.stringify(s)})`); continue; }
      check(s.one && !s.three && s.text === s.pressed && s.name.startsWith('Вид фигуры: ' + s.text + '.') && /Следующий — /.test(s.name) && !s.disabled && s.h >= 44 && s.w <= 140,
        `экран подхода ${w} × ${h}: одна кнопка с текущим видом, имя для диктора — вид и следующий, цель не меньше 44 px (${JSON.stringify(s)})`);
      if (!s.one) continue;
      const seen = [s.text];
      for (let k = 0; k < 3; k++) {
        await p.click('#wv-figure .wv-figure-one');
        await p.waitForFunction(prev => document.querySelector('#wv-figure .wv-fo-t').textContent !== prev, s.text, { timeout: 5000 }).catch(() => {});
        s = await st(); seen.push(s.text);
      }
      check(seen.join(' → ') === 'Анатомия → Скелет → Манекен → Анатомия' && s.view === 'anatomy', `экран подхода ${w} × ${h}: касание — следующий вид по кругу, выбор запоминается (${seen.join(' → ')}, ${s.view})`);
    } finally { await ctx.close(); }
  }
  /* без объёмной графики доступен только «Манекен»: кнопка выключена, подсказка — почему */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(String(e)));
    try {
      await p.goto('file://' + file); await p.waitForFunction(() => typeof S === 'object' && typeof regen === 'function', null, { timeout: 60000 });
      await fakeFigures(p);
      await p.evaluate(() => { try { firstRunClose(); } catch (e) {} Object.assign(S, { view: 'plan', mode: 'single', groups: ['quads'], count: 3, seed: 3 }); LOG.data = {}; regen(); document.querySelector('#start-workout').click(); });
      await p.waitForFunction(() => document.querySelector('#workout-view').open, null, { timeout: 20000 });
      const s = await p.evaluate(() => { const b = document.querySelector('#wv-figure .wv-figure-one'); return b ? { text: b.textContent.trim(), disabled: b.disabled, title: b.title, name: b.getAttribute('aria-label') } : null; });
      check(!!s && s.text === 'Манекен' && s.disabled && /WebGL/.test(s.title) && s.name === 'Вид фигуры: Манекен', `экран подхода без объёмной графики: кнопка вида «Манекен» выключена, подсказка — нужна объёмная графика (${JSON.stringify(s)})`);
    } finally { await ctx.close(); }
  }

  /* ---------- п.6: рамка полей — токен --field-line; ошибка — по-прежнему красной рамкой ---------- */
  for (const theme of ['light', 'dark']) {
    const p = await open(390, 844);
    await p.evaluate(t => { document.documentElement.dataset.theme = t; S.fold = { setup: false }; regen(); }, theme);
    const r = await p.evaluate(() => {
      const d = document.createElement('div'); document.body.append(d); d.style.color = 'var(--field-line)'; const tok = getComputedStyle(d).color; d.style.color = 'var(--hot)'; const hot = getComputedStyle(d).color; d.remove();
      const fields = [...document.querySelectorAll('.setup input:not([type=checkbox]):not([type=radio]):not([type=range]), .setup select, #plan .lt-in')].filter(e => e.getClientRects().length);
      const bad = fields.filter(e => getComputedStyle(e).borderTopColor !== tok && !e.closest('.lt-r.done')).map(e => `${e.tagName.toLowerCase()}.${e.className} ${getComputedStyle(e).borderTopColor}`);
      const w = document.querySelector('.place-w input'); let err = null;
      if (w) { w.setAttribute('aria-invalid', 'true'); err = getComputedStyle(w).borderTopColor === hot; w.removeAttribute('aria-invalid'); }
      return { n: fields.length, bad, err };
    });
    check(r.n >= 3 && !r.bad.length && r.err !== false, `рамка полей (${theme}): ${r.n} полей — токен --field-line, ошибка — красной рамкой (${r.bad.join('; ')})`);
    await p.close();
  }
}
