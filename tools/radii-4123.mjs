/* Три радиуса (4.123, часть Б; Тимур 8): крупный --r-l (карточки, панели, окна), средний --r-m (кнопки, поля, переключатели),
   малый --r-s (метки, полосы, сегменты внутри переключателя), «пилюля» 999px и круг 50% — без изменений.
   Радиусы в src/css/*.css заданы числами (14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3 px …). Чтобы не править строки других файлов
   (в 4.123 рядом идёт часть А — шрифты в тех же строках), значения переводятся в токены слоем в конце 49-ui-4123b.css: каждое
   объявление радиуса повторено там с тем же селектором, в том же @media / @container и в том же порядке — каскад прежний,
   меняются только значения. Слой строит этот файл; проверка tools/ui-4123b.test.js сверяет слой с исходниками.
     node tools/radii-4123.mjs            — напечатать таблицу «было → стало»
     node tools/radii-4123.mjs --write    — переписать слой в 49-ui-4123b.css (между отметками radii:begin / radii:end)
     node tools/radii-4123.mjs --inplace  — заменить числа токенами прямо в исходных файлах и убрать слой (после слияния частей) */
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const CSS = path.join(root, 'src/css'), OWN = '49-ui-4123b.css';
export const BEGIN = '/* radii:begin — слой строит tools/radii-4123.mjs, руками не править */', END = '/* radii:end */';

/* CSS → список объявлений радиуса: {file, ctx (цепочка @media/@container), sel, prop, value, line} */
export function radiusDecls(text, file) {
  const out = [], stack = [];
  let i = 0, buf = '', line = 1;
  const n = text.length;
  while (i < n) {
    const ch = text[i];
    if (ch === '/' && text[i + 1] === '*') { const e = text.indexOf('*/', i + 2); const chunk = text.slice(i, e < 0 ? n : e + 2); line += (chunk.match(/\n/g) || []).length; i = e < 0 ? n : e + 2; continue; }
    if (ch === '\n') line++;
    if (ch === '{') {
      const head = buf.trim(); buf = '';
      if (head.startsWith('@')) { stack.push({ at: head.replace(/\s+/g, ' ') }); i++; continue; }
      const e = text.indexOf('}', i + 1), body = text.slice(i + 1, e), startLine = line;
      line += (body.match(/\n/g) || []).length;
      const inKeyframes = stack.some(s => /^@(-webkit-)?keyframes/.test(s.at)), inFont = stack.some(s => /^@font-face/.test(s.at));
      if (!inKeyframes && !inFont) for (const m of body.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(?:^|;)\s*((?:border-(?:top|bottom)-(?:left|right)-)?radius|border-radius|border-(?:top|bottom)-(?:left|right)-radius)\s*:\s*([^;]+)/g))
        out.push({ file, ctx: stack.map(s => s.at), sel: head.replace(/\s+/g, ' '), prop: m[1], value: m[2].trim(), line: startLine });
      i = e + 1; continue;
    }
    if (ch === '}') { stack.pop(); buf = ''; i++; continue; }
    buf += ch; i++;
  }
  return out;
}

/* ---------- куда какое значение ----------
   Числа: от 12 px — крупный, 7–11 — средний, до 6 — малый. Исключения — по смыслу элемента: */
const BUTTON = /(^|[\s,>+~])(button|input|select|textarea)\b|\.btn\b|-primary\b|\.wv-quick\b|\.wv-share\b(?!-)|\.bs-reload\b|\.fr-opt\b|\.fr-fold\b|\.lt-in\b|\.lt-ok\b/;
/* сегменты внутри переключателя с отступом 3–4 px: угол параллелен рамке (10 − 4 = 6) — малый */
const INNER = /\.seg-b\b|\.views button|\.fold-seg button|\.cp-tabs button|#mv-cameras button|\.at-cams button|\.wv-seg button|\.wv-figure button/;
/* переключатели и группы кнопок (их рамка — как у кнопки), маленькие плашки и подсказки внутри карточки — средний */
const MID = /^\.seg\b|^\.views\b|\.fold-seg\s*$|\.cp-tabs\s*$|\.motion-cameras\s*$|\.at-cams\s*$|\.wv-seg\s*$|\.wv-figure\s*$|\.fr-seg\s*$|\.sug\b(?! b)|\.wv-target\b|\.wv-cue\b|\.t-tip\b|\.wv-ask\b(?!-)|\.lt-r\.lt-arm|\.place\b|\.cp-row\b|\.at-row\b|\.cp-addb\b|\.keep-note\b|\.reroll-msg\b|\.wip-ask\b|\.warn\b|\.phase-static\b|\.cp-hints\b|\.cp-about\b|\.cp-note\b|\.goal-ask\b|\.med-hold\b|\.wv-hr-warn\b|\.wv-pain-box\b|\.gentle-stop-out\b|\.warn-inline\b|\.fr-skipped\b|\.j-restore\b|\.mv-cue\b|\.focus-chip\b/;
/* малые при любом числе: полосы прогресса, метки и бейджи */
const SMALL = /#wv-progress|\.b-letter\b|#mv-view\b|\.mv-view-label\b/;
/* крупные при любом числе: продолжение панели (плашка под «Бережно» — тем же углом, что сама плашка) */
const LARGE = /\.gentle-stop-out\b/;
/* малое и без деления: полосы, значки, метки (свои малые числа тоже остаются малыми) */
export function mapRadius(value, sel) {
  if (/var\(--r(-[lms])?\b/.test(value)) return null;           /* уже токен */
  const parts = value.split(/\s+/), mapped = parts.map(v => mapOne(v, sel));
  if (mapped.every((v, k) => v === parts[k])) return null;      /* 0, 50%, 999px — без изменений */
  return mapped.join(' ');
}
function mapOne(v, sel) {
  const m = /^(\d+(?:\.\d+)?)px$/.exec(v); if (!m) return v;
  const px = +m[1]; if (px === 0 || px >= 99) return v;
  const last = sel.split(',').map(s => s.trim());
  const any = re => last.some(s => re.test(s));
  if (any(LARGE)) return 'var(--r-l)';
  if (any(SMALL)) return 'var(--r-s)';
  if (px <= 6 && !any(BUTTON)) return 'var(--r-s)';
  if (any(INNER)) return 'var(--r-s)';
  if (any(BUTTON)) return 'var(--r-m)';
  if (px >= 12 && !any(MID)) return 'var(--r-l)';
  if (px >= 7) return 'var(--r-m)';
  return 'var(--r-s)';
}

/* все объявления исходников (кроме своего файла) и их новые значения */
export function sourceDecls() {
  const files = fs.readdirSync(CSS).filter(f => f.endsWith('.css') && f !== OWN).sort();
  return files.flatMap(f => radiusDecls(fs.readFileSync(path.join(CSS, f), 'utf8'), f));
}
/* слой: те же селекторы и контексты по порядку; объявления, которые не меняются (0, 50%, 999px, токены), тоже повторены,
   если у того же селектора в том же контексте есть меняемое, — иначе слой перебил бы их своим более поздним правилом */
export function layer(decls = sourceDecls()) {
  const touched = new Set(decls.filter(d => mapRadius(d.value, d.sel)).map(d => d.sel));
  const keep = decls.filter(d => touched.has(d.sel));
  const lines = [BEGIN];
  let ctx = [];
  const close = () => { for (let k = ctx.length - 1; k >= 0; k--) lines.push('  '.repeat(k) + '}'); ctx = []; };
  let lastFile = '';
  for (const d of keep) {
    if (d.ctx.join('|') !== ctx.join('|')) { close(); d.ctx.forEach((c, k) => lines.push('  '.repeat(k) + c + ' {')); ctx = d.ctx.slice(); }
    if (d.file !== lastFile && !ctx.length) { lines.push(`/* ${d.file} */`); lastFile = d.file; }
    const v = mapRadius(d.value, d.sel) || d.value;
    lines.push('  '.repeat(ctx.length) + `${d.sel} { ${d.prop}:${v}; }`);
  }
  close();
  lines.push(END);
  return lines.join('\n');
}

const arg = process.argv[2];
if (import.meta.url === `file://${process.argv[1]}`) {
  const decls = sourceDecls();
  if (arg === '--write') {
    const f = path.join(CSS, OWN), s = fs.readFileSync(f, 'utf8'), a = s.indexOf(BEGIN), b = s.indexOf(END);
    const next = a < 0 ? s.trimEnd() + '\n\n' + layer(decls) + '\n' : s.slice(0, a) + layer(decls) + s.slice(b + END.length);
    fs.writeFileSync(f, next); console.log('слой радиусов записан:', decls.filter(d => mapRadius(d.value, d.sel)).length, 'значений');
  } else if (arg === '--inplace') {
    for (const file of [...new Set(decls.map(d => d.file))]) {
      const p = path.join(CSS, file); let s = fs.readFileSync(p, 'utf8');
      for (const d of decls.filter(x => x.file === file)) { const v = mapRadius(d.value, d.sel); if (!v) continue;
        const re = new RegExp(`(${d.prop.replace(/-/g, '\\-')}\\s*:\\s*)${d.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
        const at = s.indexOf(d.sel.split(',')[0].trim()); s = s.slice(0, at) + s.slice(at).replace(re, `$1${v}`); }
      fs.writeFileSync(p, s);
    }
    const f = path.join(CSS, OWN), s = fs.readFileSync(f, 'utf8'), a = s.indexOf(BEGIN), b = s.indexOf(END);
    if (a >= 0) fs.writeFileSync(f, s.slice(0, a).trimEnd() + '\n' + s.slice(b + END.length).trimStart());
    console.log('числа заменены токенами в исходниках, слой убран');
  } else {
    const rows = new Map();
    for (const d of decls) { const v = mapRadius(d.value, d.sel); if (!v) continue; const k = `${d.value} → ${v}`; rows.set(k, [...(rows.get(k) || []), d.sel.split(',')[0]]); }
    for (const [k, s] of [...rows].sort()) console.log(k.padEnd(32), s.length, '·', [...new Set(s)].slice(0, 8).join(' · '));
  }
}
