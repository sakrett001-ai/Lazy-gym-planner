/* Проверки выпуска 4.123, часть А «Вид» в браузере (план qa-plan-4.118.md, раздел 4.123; замечания визуального дизайнера Тимура
   1, 3, 4, 5, 9, 28, 30 — отчёт не сохранился, описание из задания координатора). По исходникам — tools/look-4123a.test.js; здесь —
   то, что рисует браузер на телефоне 390 × 844 (русская и английская версии):
   · моноширинный — только у чисел и только настоящими начертаниями (500 и 700 есть в @font-face, ложного полужирного нет);
   · размеры шрифта на экране — из шкалы 12 / 14 / 15 / 16 / 18 / 22 / 28 / 64 px (кроме подписей внутри SVG);
   · красный — только опасное: на обычном плане, в журнале и атласе красным нарисованы только метки суставов;
   · «Здоровье» — жёлтая плашка, стоп-сигналы первым абзацем с красной чертой; бережная — без цветной полосы;
   · кот на заставке загрузки.
   Вызывается из tools/ui-check.mjs: run({browser, open, check, fakeFigures, file, errors}). */
import fs from 'node:fs';
import path from 'node:path';
const tick = ms => new Promise(r => setTimeout(r, ms));

/* в странице: видимый текст и поля — шрифт, вес, размер */
const TEXTS = () => {
  const out = [], root = [...document.querySelectorAll('dialog[open]')].pop() || document.body;
  const name = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/)[0] : (el.className && el.className.baseVal ? '.' + el.className.baseVal.split(' ')[0] : ''));
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const el = n.parentElement, t = n.textContent.trim(); if (!t || !el || el.closest('script,style,.vh,option')) continue;
    if (!el.getClientRects().length || (el.checkVisibility && !el.checkVisibility({ visibilityProperty: true, opacityProperty: true }))) continue;
    const cs = getComputedStyle(el);
    out.push({ el: name(el), t: t.slice(0, 40), mono: /JetBrains/.test(cs.fontFamily.split(',')[0]), w: cs.fontWeight, fs: parseFloat(cs.fontSize), svg: !!el.closest('svg') });
  }
  for (const el of root.querySelectorAll('input, textarea')) {
    if (!el.getClientRects().length || ['checkbox', 'radio', 'range', 'color', 'file'].includes(el.type)) continue;
    const cs = getComputedStyle(el), ph = getComputedStyle(el, '::placeholder');
    out.push({ el: name(el), t: el.value, mono: /JetBrains/.test(cs.fontFamily.split(',')[0]), w: cs.fontWeight, fs: parseFloat(cs.fontSize), input: true,
      ph: !el.value && el.placeholder ? { t: el.placeholder, mono: /JetBrains/.test(ph.fontFamily.split(',')[0]) } : null });
  }
  return out;
};

export default async function run({ browser, open, check, fakeFigures, file }) {
  /* ---------- экраны: план (карточки «Подробно», запись), журнал, атлас, разбор, витрина, тренировка, отдых ---------- */
  const screens = async p => {
    const res = {};
    const go = async (name, f) => { await p.evaluate(f); await tick(250); res[name] = await p.evaluate(TEXTS); };
    await go('план', () => { Object.assign(S, { view: 'plan', mode: 'single', format: 'classic', goal: 'mass', level: 'mid', groups: ['chest', 'back', 'shoulders'], count: 6, seed: 3, fold: null, dur: null, health: ['heart'] });
      ensureFold(S).cards = 'full'; const d = n => dayKey(new Date(Date.now() - n * 864e5)); LOG.data = {}; regen(); const id = plan.items[0].ex.id; LOG.data = { [id]: [{ d: d(3), s: [[60, 8], [60, 8], [62.5, 6]] }] }; regen(); scrollTo(0, 0); });
    await go('журнал', () => { const d = n => dayKey(new Date(Date.now() - n * 864e5));
      LOG.data = { dbcurl: [{ d: d(9), s: [[5, 12], [5, 12]] }, { d: d(5), s: [[5, 13]] }, { d: d(2), s: [[5, 15], [5, 14]] }], bbbench: [{ d: d(3), s: [[60, 8], [60, 8], [62.5, 6]] }] };
      S.view = 'journal'; regen(); scrollTo(0, 0); });
    await go('атлас', () => { S.view = 'atlas'; S.atlasM = 'chest'; regen(); scrollTo(0, 0); });
    await go('разбор', () => { LOG.data = {}; S.view = 'plan'; regen(); openMotion(0); });
    await go('витрина', () => { closeMotion(); openGallery(); });
    await go('тренировка', () => { closeMotion(); document.querySelector('#start-workout').click(); });
    await p.fill('#wv-reps', '10'); await p.fill('#wv-kg', '20').catch(() => {}); await p.click('#wv-done'); await tick(150);
    if (await p.evaluate(() => !document.querySelector('#wv-kg-ask').hidden)) await p.click('#wv-kg-yes');
    await tick(150); res['отдых'] = await p.evaluate(TEXTS);
    await p.evaluate(() => closeWorkout());
    return res;
  };
  const SCALE = [12, 14, 15, 16, 18, 22, 28, 64];
  const verdict = (lang, res) => {
    const letters = [], weights = [], ph = [], sizes = [];
    for (const [scr, list] of Object.entries(res)) for (const x of list) {
      if (x.mono && /\p{L}/u.test(x.t)) letters.push(`${scr}: ${x.el} «${x.t}»`);
      if (x.mono && !['500', '700'].includes(String(x.w))) weights.push(`${scr}: ${x.el} ${x.w}`);
      if (x.ph && x.ph.mono && /\p{L}/u.test(x.ph.t)) ph.push(`${scr}: ${x.el} «${x.ph.t}»`);
      /* 0 px — текст кнопки спрятан, видна стрелка ::after (33-phone.css) */
      if (!x.svg && x.fs > 0 && !SCALE.includes(Math.round(x.fs * 100) / 100)) sizes.push(`${scr}: ${x.el} ${x.fs}px «${x.t}»`);
    }
    const uniq = a => [...new Set(a)].slice(0, 8);
    check(!letters.length && !ph.length, `${lang}: моноширинный — только числа, слова и подсказки полей — основным шрифтом (${uniq(letters.concat(ph)).join('; ')})`);
    check(!weights.length, `${lang}: моноширинный — только начертаниями 500 и 700, без ложного полужирного (${uniq(weights).join('; ')})`);
    check(!sizes.length, `${lang}: размеры шрифта на экране — из шкалы 12 / 14 / 15 / 16 / 18 / 22 / 28 / 64 px (${uniq(sizes).join('; ')})`);
    /* где срабатывать: числа моноширинным есть на каждом из экранов с числами */
    const monoOn = Object.fromEntries(Object.entries(res).map(([k, l]) => [k, l.some(x => x.mono && /\d/.test(x.t))]));
    check(monoOn['план'] && monoOn['журнал'] && monoOn['тренировка'] && monoOn['отдых'], `${lang}: числа моноширинным — на плане, в журнале, на экранах подхода и отдыха (${JSON.stringify(monoOn)})`);
  };
  {
    const p = await open(390, 844);
    verdict('ru', await screens(p));
    /* начертание 700 загружено и используется — не дорисовано из 500 */
    const faces = await p.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter(f => /JetBrains/.test(f.family)).map(f => `${f.weight} ${f.status}`); });
    check(faces.includes('700 loaded'), `JetBrains Mono 700 загружен (${faces.join(', ')})`);
    await p.close();
  }
  {
    const enFile = path.join(path.dirname(file), 'lazy-gym-planner-offline-en.html');
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await p.goto('file://' + enFile); await p.waitForTimeout(500); await fakeFigures(p); await p.evaluate(() => firstRunClose());
    verdict('en', await screens(p));
    await p.close();
  }

  /* ---------- красный — только опасное: обычный план, журнал, атлас ---------- */
  {
    const p = await open(390, 844);
    const reds = () => p.evaluate(() => {
      const probe = document.createElement('i'); probe.style.color = 'var(--hot)'; document.body.append(probe); const hot = getComputedStyle(probe).color; probe.remove();
      const out = [];
      for (const el of document.querySelectorAll('body *')) {
        if (!el.getClientRects().length || el.closest('svg')) continue;
        const cs = getComputedStyle(el), r = [cs.color, cs.backgroundColor, cs.borderLeftColor].includes(hot) && (cs.color === hot ? el.textContent.trim() : true);
        if (!r) continue;
        /* метки суставов (опасное) — на месте */
        if (el.closest('.c-joints, .stress-panel, .sw-j, [aria-invalid="true"]')) continue;
        out.push(el.tagName.toLowerCase() + '.' + String(el.className).split(' ')[0]);
      }
      return [...new Set(out)];
    });
    await p.evaluate(() => { Object.assign(S, { view: 'plan', mode: 'single', groups: ['quads', 'glutes', 'hams', 'chest', 'back'], count: 6, seed: 3, fold: null, health: [] }); ensureFold(S).cards = 'full'; regen(); });
    const plan = await reds(), joints = await p.evaluate(() => document.querySelectorAll('#plan .c-joints').length);
    await p.evaluate(() => { const d = n => dayKey(new Date(Date.now() - n * 864e5)); LOG.data = { bbbench: [{ d: d(9), s: [[60, 8]] }, { d: d(2), s: [[60, 6]] }] }; S.view = 'journal'; regen(); });
    const journal = await reds();
    await p.evaluate(() => { S.view = 'atlas'; S.atlasM = 'chest'; regen(); });
    const atlas = await reds();
    const logo = await p.evaluate(() => { const c = getComputedStyle(document.querySelector('.logo span')).color, e = getComputedStyle(document.querySelector('.at-head .eyebrow') || document.querySelector('.eyebrow')).color, d = document.createElement('i'); d.style.color = 'var(--muted)'; document.body.append(d); const m = getComputedStyle(d).color; d.remove(); return [c, e, m]; });
    check(!plan.length && !journal.length && !atlas.length && joints > 0 && logo[0] === 'rgb(178, 75, 0)' && logo[1] === logo[2],
      `красный — только опасное: на плане (метки суставов — да), в журнале со спадом и в атласе красного нет; «Gym» — оранжевым, «АТЛАС МЫШЦ» — серым, как все надстрочники (${JSON.stringify({ plan, journal, atlas, joints, logo })})`);
    await p.close();
  }

  /* ---------- плашки: «Здоровье» — жёлтая, стоп-сигналы первым абзацем; бережная — без цветной полосы ---------- */
  for (const theme of ['light', 'dark']) {
    const p = await open(390, 844);
    const r = await p.evaluate(t => {
      document.documentElement.dataset.theme = t;
      firstRunApply({ place: 'home', equip: [], equipFor: 'home', goal: 'gentle', dur: 'short', level: 'beg', protect: ['knees', 'lumbar'], health: ['heart', 'meds'] }); S.fold = null; ensureFold(S).setup = true; regen();
      const tok = v => { const i = document.createElement('i'); i.style.color = `var(${v})`; document.body.append(i); const c = getComputedStyle(i).color; i.remove(); return c; };
      const hb = document.querySelector('.health-box'), gb = document.querySelector('.gentle-box'), first = hb.querySelector(':scope > summary + *');
      const cs = getComputedStyle(hb), st = getComputedStyle(first), g = getComputedStyle(gb);
      return { bg: cs.backgroundColor === tok('--warn-bg'), title: getComputedStyle(hb.querySelector('summary')).color === tok('--warn-ink'), first: first.className, stopText: first.textContent === HEART_STOP,
        mark: st.borderLeftColor === tok('--hot') && parseFloat(st.borderLeftWidth) >= 3, gentle: parseFloat(g.borderLeftWidth) <= 1 && g.borderLeftColor === tok('--line') };
    }, theme);
    check(r.bg && r.title && r.first === 'hb-stop' && r.stopText && r.mark && r.gentle,
      `${theme}: «Здоровье» — фон и заголовок жёлтыми токенами, стоп-сигналы первым абзацем с красной чертой; бережная плашка без цветной полосы (${JSON.stringify(r)})`);
    await p.close();
  }

  /* ---------- кот на заставке загрузки: виден, над логотипом, по центру ---------- */
  {
    const html = fs.readFileSync(file, 'utf8'), splash = html.slice(html.indexOf('<div id="boot-splash"'), html.indexOf('<div class="wrap"'));
    const css = (html.match(/<style>\n([\s\S]*?)\n<\/style>/g) || []).join('\n');
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await p.setContent(`<!doctype html><html lang="ru"><head>${css}</head><body>${splash.replace(/<script>[\s\S]*?<\/script>/g, '')}</body></html>`);
    await tick(300);
    const r = await p.evaluate(() => { const c = document.querySelector('#boot-splash .bs-cat'), l = document.querySelector('.bs-logo'); if (!c) return null; const a = c.getBoundingClientRect(), b = l.getBoundingClientRect();
      return { w: Math.round(a.width), h: Math.round(a.height), above: a.bottom <= b.top, center: Math.abs((a.left + a.right) / 2 - innerWidth / 2) < 2, hidden: c.getAttribute('aria-hidden') }; });
    check(r && r.w === 96 && r.h === 96 && r.above && r.center && r.hidden === 'true', `заставка загрузки: кот с гирей 96 × 96 над логотипом, по центру, для диктора скрыт (${JSON.stringify(r)})`);
    await p.close();
  }
}
