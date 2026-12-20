'use strict';
/* Вид, 4.131 (Тимур Н9, пятый прогон; Вера п. 5): отступы по сетке 2 px, один серый вторичного текста в светлой теме,
   плотная карточка «Компактно» на телефоне (src/css/60-dense-4131.css). Замер высоты карточки — tools/ui-check.mjs. */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..'), dir = path.join(root, 'src/css');
const css = fs.readdirSync(dir).filter(f => f.endsWith('.css')).map(f => [f, fs.readFileSync(path.join(dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')]);

test('отступы (gap, padding, margin) — без нечётных 3–15 px', () => {
  const bad = [];
  for (const [f, s] of css) for (const m of s.matchAll(/(?:^|[;{\s])((?:row-|column-)?gap|padding(?:-[a-z-]+)?|margin(?:-[a-z-]+)?)\s*:\s*([^;}]*)/g))
    for (const v of m[2].matchAll(/(?<![\d.])(\d+)px/g)) if ([3, 5, 7, 9, 11, 13, 15].includes(+v[1])) bad.push(`${f}: ${m[1]}:${m[2].trim()}`);
  assert.deepEqual(bad, []);
});

test('светлая тема: вторичный текст одним серым (--faint = --muted)', () => {
  const base = css.find(([f]) => f === '10-base.css')[1];
  assert.match(base, /:root\s*\{[^}]*--faint:var\(--muted\)/);
});

test('«Компактно» на телефоне: темп, вид упражнения и подпись фазы — только в «Подробнее»; крупный шрифт не трогается', () => {
  const s = css.find(([f]) => f === '60-dense-4131.css')[1];
  assert.match(s, /@media \(max-width:699px\)/);
  for (const sel of ['.muscle-tile-note', '.c-type', '.c-meta']) assert(s.includes(`.card:not(.open-more) ${sel}`), sel);
  assert.match(s, /\.card:not\(\.open-more\) \.c-top \.motion-caption \{ display:none; \}/);
  /* «Пауза» остаётся в карточке (WCAG 2.2.2) */
  assert.doesNotMatch(s, /motion-bar[^{]*\{[^}]*display:none/);
});
