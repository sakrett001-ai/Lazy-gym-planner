/* Проверки выпуска 4.129 «Атлас» в браузере (телефон 390 × 844; пятый прогон тестеров — анатом Андрей Викторович, Тимур,
   Галина Ивановна). Правила без браузера — tools/atlas-4129.test.js; здесь — то, что видно на экране разбора:
   · удержание (планка): одна кнопка положения — «Удержание»;
   · цикл (велотренажёр): кнопки положений — свои слова половин цикла, без «Конечная точка» и «Возврат»;
   · ракурс по умолчанию: махи в стороны — «Спереди», подтягивания — «Сзади», присед — «Сбоку»; выбранный руками — запоминается;
   · подпись фазы — на подложке: контраст текста с подложкой не меньше 4,5 : 1 и при шрифте 200 %.
   Вызывается из tools/ui-check.mjs: run({browser, open, check, fakeFigures, file, errors}). */
const openEx = (p, id, pre = '') => p.evaluate(([id, pre]) => {
  try { closeWorkout(); } catch (e) {}
  if (typeof firstRunClose === 'function') try { firstRunClose(); } catch (e) {}
  motionPrefs.side = true; motionPrefs.views = {}; if (pre) (0, eval)(pre);
  openMotionItem(previewItem(id), 0);
  const vis = b => !b.hidden && getComputedStyle(b).display !== 'none';
  return { poses: [...document.querySelectorAll('[data-mv-pose]')].filter(vis).map(b => b.textContent.trim()), view: document.querySelector('#mv-view')?.textContent.trim(), phase: document.querySelector('#mv-phase')?.textContent.trim() };
}, [id, pre]);
const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const rgb = s => (s.match(/[\d.]+/g) || []).map(Number);

export default async function run({ open, check }) {
  const p = await open(390, 844);
  try {
    const has = id => p.evaluate(id => !!EXI[id], id);
    /* ---------- удержание ---------- */
    let r = await openEx(p, 'plank');
    check(r.poses.length === 1 && r.poses[0] === 'Удержание', `планка: одна кнопка положения «Удержание» (${JSON.stringify(r.poses)})`);
    /* ---------- цикл ---------- */
    if (await has('bike')) {
      r = await openEx(p, 'bike');
      check(r.poses.length === 2 && r.poses.every(x => /Нажим/.test(x)) && !r.poses.some(x => /Конечная|Возврат|Старт/.test(x)), `велотренажёр: кнопки положений — половины цикла (${JSON.stringify(r.poses)})`);
    }
    if (await has('sidelunge')) {
      r = await openEx(p, 'sidelunge');
      check(r.poses.includes('Выпад в сторону') && r.poses.includes('Стоя прямо') && !r.poses.includes('Стойка') && !r.poses.includes('Возврат'), `боковые выпады: свои слова (${JSON.stringify(r.poses)})`);
      check(r.view === 'Спереди', `боковые выпады: ракурс по умолчанию «Спереди» (${r.view})`);
    }
    /* ---------- ракурс по умолчанию ---------- */
    for (const [id, want] of [['latraise', 'Спереди'], ['pullup', 'Сзади'], ['squat', 'Сбоку']]) {
      r = await openEx(p, id);
      check(r.view === want, `${id}: ракурс по умолчанию «${want}» (${r.view})`);
    }
    r = await openEx(p, 'latraise', 'motionPrefs.views={latraise:"side"}');
    check(r.view === 'Сбоку', `махи в стороны: выбранный руками ракурс сильнее (${r.view})`);
    await p.evaluate(() => { motionPrefs.views = {}; });
    /* ---------- подпись фазы на подложке ---------- */
    for (const size of ['100%', '200%']) {
      await p.evaluate(s => { document.documentElement.style.fontSize = s; }, size);
      await openEx(p, 'squat');
      const st = await p.evaluate(() => { const e = document.querySelector('#mv-phase'), c = getComputedStyle(e); return { bg: c.backgroundColor, fg: c.color, w: e.getBoundingClientRect().width }; });
      const bg = rgb(st.bg), fg = rgb(st.fg), k = bg.length >= 3 && (bg[3] === undefined || bg[3] > .9) ? ratio(fg, bg) : 0;
      check(k >= 4.5 && st.w > 0, `подпись фазы при шрифте ${size}: на подложке, контраст ${k.toFixed(1)} : 1 (${st.fg} на ${st.bg})`);
    }
    await p.evaluate(() => { document.documentElement.style.fontSize = ''; try { closeMotion && closeMotion(); } catch (e) {} });
  } finally { await p.close(); }
}
