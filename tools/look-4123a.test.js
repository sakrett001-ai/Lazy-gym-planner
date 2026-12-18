'use strict';
/* Выпуск 4.123, часть А «Вид» (план qa-plan-4.118.md, раздел 4.123; замечания визуального дизайнера Тимура — отчёт не сохранился,
   описание — из задания координатора): цифры (настоящий JetBrains Mono 700), шкала шрифтов, моноширинный — только числа,
   красный — только опасное, плашки «Здоровье» и бережного режима, лицо продукта (иконка, фирменный синий, кот на заставке).
   Здесь — по исходникам (CSS, разметка, модель приложения); на экране — tools/ui-check-4123a.mjs. */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const {loadApp} = require('./lang-model');
const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const cssDir = path.join(root, 'src/css');
const CSS = fs.readdirSync(cssDir).filter(f => f.endsWith('.css')).sort().map(f => [f, fs.readFileSync(path.join(cssDir, f), 'utf8')]);

/* правила CSS: файл, селектор (с @media, если есть), объявления [свойство, значение]. Комментарии убраны */
function rules() {
  const out = [];
  for (const [f, src] of CSS) {
    const s = src.replace(/\/\*[\s\S]*?\*\//g, '');
    const stack = []; let buf = '';
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '{') { stack.push(buf.trim()); buf = ''; }
      else if (c === '}') {
        const sel = stack.pop();
        if (sel !== undefined && !sel.startsWith('@') && buf.trim()) {
          const decl = buf.split(';').map(d => { const k = d.indexOf(':'); return k < 0 ? null : [d.slice(0, k).trim(), d.slice(k + 1).trim()]; }).filter(Boolean);
          out.push({f, sel:sel.replace(/\s+/g, ' '), media:stack.filter(x => x.startsWith('@')).join(' '), decl});
        }
        buf = '';
      } else buf += c;
    }
  }
  return out;
}
const RULES = rules();
/* размер шрифта из объявления font-size или font (шорткат) */
const sizeOf = (p, v) => {
  if (p === 'font-size') return v.replace(/\s*!important$/, '');
  if (p !== 'font') return null;
  const m = v.match(/^(?:(?:italic|normal|\d{3}|bold)\s+)*((?:min|max|clamp|calc)\((?:[^()]|\([^()]*\))*\)|var\(--fs-[\w-]+\)|[\d.]+(?:rem|px|em)|inherit)/);
  return m ? m[1] : (v === 'inherit' ? 'inherit' : '?' + v);
};
const lin = c => { c /= 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; };
const lum = hex => { const n = parseInt(hex.slice(1), 16); return .2126 * lin(n >> 16) + .7152 * lin(n >> 8 & 255) + .0722 * lin(n & 255); };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
/* значения токенов :root (светлая) и тёмной темы из 10-base.css */
function tokens() {
  const s = CSS.find(([f]) => f === '10-base.css')[1];
  const block = re => { const m = s.match(re); const o = {}; for (const [, k, v] of m[1].matchAll(/(--[\w-]+):\s*([^;]+);/g)) o[k] = v.trim(); return o; };
  return {light:block(/:root \{([\s\S]*?)\n\}/), dark:{...block(/:root \{([\s\S]*?)\n\}/), ...block(/:root\[data-theme="dark"\] \{([\s\S]*?)\n\}/)}};
}

/* ---------- 1. цифры: настоящий JetBrains Mono 700 вместо ложного полужирного ---------- */
test('цифры: у JetBrains Mono в @font-face — 500 (кириллица, латиница) и 700 (латиница); файл, лицензия и кеш сервис-воркера на месте', () => {
  const fonts = read('src/css/00-fonts.css');
  const faces = [...fonts.matchAll(/@font-face \{[^}]*font-family: 'JetBrains Mono';[^}]*font-weight: (\d+); src: url\(\.\.\/fonts\/([\w.-]+)\)/g)].map(m => [+m[1], m[2]]);
  assert.deepEqual(faces.map(([w, f]) => `${w} ${f}`).sort(), ['500 jetbrains-mono-cyrillic-500.woff2', '500 jetbrains-mono-latin-500.woff2', '700 jetbrains-mono-latin-700.woff2']);
  for (const [, f] of faces) assert(fs.statSync(path.join(root, 'src/fonts', f)).size > 4000, f);
  /* 700 — латиница целиком, как у 500: цифры, «×», «−», «–», двоеточие, запятая и точка — в ней */
  const range = w => fonts.match(new RegExp(`font-weight: ${w}; src: url\\(\\.\\./fonts/jetbrains-mono-latin-${w}\\.woff2\\)[^;]*; unicode-range: ([^;]+);`))[1];
  assert.equal(range(700), range(500));
  for (const f of ['LICENSE-JetBrains-Mono-OFL.txt', 'LICENSE-Golos-Text-OFL.txt', 'LICENSE-Russo-One-OFL.txt']) assert.match(read('src/fonts/' + f), /SIL Open Font License, Version 1\.1/, f);
  assert.match(read('src/sw.js'), /'fonts\/jetbrains-mono-latin-700\.woff2'/, 'файл 700 — в кеше сервис-воркера (работа без сети)');
});

test('цифры: ни одного моноширинного с весом, которого нет в @font-face (500 и 700) — ни в font, ни отдельным font-weight', () => {
  const bad = [];
  for (const r of RULES) {
    const font = r.decl.find(([p, v]) => p === 'font' && /var\(--f-mono\)/.test(v)), fam = r.decl.find(([p, v]) => p === 'font-family' && /var\(--f-mono\)/.test(v));
    if (!font && !fam) continue;
    const w = font ? (font[1].match(/^(\d{3})\s/) || [])[1] : null, fw = (r.decl.find(([p]) => p === 'font-weight') || [])[1];
    const weight = fw || w;
    if (!['500', '700'].includes(weight)) bad.push(`${r.f}: ${r.sel} — вес ${weight || 'не задан (400)'}`);
  }
  assert.deepEqual(bad, []);
  /* где срабатывать: проверка видит прежнюю ошибку (вес 600 у моноширинного) */
  assert(!RULES.some(r => r.decl.some(([p, v]) => p === 'font' && /^600 .*var\(--f-mono\)/.test(v))), 'вес 600 моноширинного не остался');
});

/* ---------- 2. шкала шрифтов ---------- */
const SCALE = {12:'.75rem', 14:'.875rem', 15:'.9375rem', 16:'1rem', 18:'1.125rem', 22:'1.375rem', 28:'1.75rem', timer:'4rem'};
/* исключения шкалы — по одному на причину (в CSS рядом — комментарий) */
const EXCEPT = [
  [/^\.mv-head h2$/, /^clamp\(/, 'заголовок упражнения в разборе растёт с шириной окна на компьютере'],
  [/^#wv-title$/, /^clamp\(/, 'заголовок упражнения на экране тренировки растёт с шириной окна на компьютере'],
  [/^\.mmap \.mm-l$|^\.sp-lab$|^\.sp-d$|^\.hm-l$/, /^[\d.]+px$/, 'подписи внутри SVG — в единицах рисунка'],
  [/^\.c-top \.motion-caption$/, /^\.6875rem$/, 'фаза под миниатюрой уже 390 px: «Исходное положение» в одну строку'],
  [/^\.c-top \.motion-tile \.illus-zoom$/, /^0$/, 'текст кнопки спрятан, видна стрелка ::after'],
  [/^#fr-title$/, /^min\(var\(--fs-22\), 11\.5cqi\)$/, 'заголовок шага вопросов: шкала, но не шире окна вопросов при крупном шрифте'],
  [/^\.logo$/, /^min\(var\(--fs-22\), 8\.5vw\)$/, 'логотип на телефоне — одно слово: шкала, но не шире окна (масштаб 200 %)']
];
test('шкала: токены --fs-12 … --fs-28 и --fs-timer — 12 / 14 / 15 (основной) / 16 / 18 / 22 / 28 / 64 px в rem', () => {
  const t = tokens().light;
  for (const [k, v] of Object.entries(SCALE)) assert.equal(t[`--fs-${k}`], v, k);
  assert.equal(Object.keys(t).filter(k => k.startsWith('--fs-')).length, Object.keys(SCALE).length, 'других размеров в шкале нет');
  assert.match(CSS.find(([f]) => f === '10-base.css')[1], /\nbody \{[^}]*font:400 var\(--fs-15\)\/1\.5 var\(--f-body\)/, 'основной текст — 15 px');
});

/* размеры не из шкалы: [«файл: селектор — размер»], использованные токены и исключения */
function offScale(list) {
  const bad = [], used = new Set(), exc = new Set();
  for (const r of list) for (const [p, v] of r.decl) {
    const size = sizeOf(p, v); if (size == null) continue;
    if (size === 'inherit' || /^[\d.]+em$/.test(size)) continue;
    const tok = size.match(/^var\(--fs-([\w-]+)\)$/);
    if (tok) { assert(SCALE[tok[1]], `${r.sel}: нет токена --fs-${tok[1]}`); used.add(tok[1]); continue; }
    const e = EXCEPT.find(([s, val]) => s.test(r.sel) && val.test(size));
    if (e) { exc.add(e[2]); continue; }
    bad.push(`${r.f}: ${r.sel} — ${size}`);
  }
  return {bad, used, exc};
}
test('шкала: все font-size и размеры в font — из токенов или em от них; исключения — только перечисленные, с причиной', () => {
  const {bad, used, exc} = offScale(RULES);
  assert.deepEqual(bad, []);
  assert.deepEqual([...exc].sort(), EXCEPT.map(e => e[2]).sort(), 'все исключения ещё нужны (лишнее — убрать из списка)');
  for (const k of Object.keys(SCALE)) assert(used.has(k), `размер ${k} используется`);
  /* где срабатывать: прежние размеры (12,5; 13; 17; 26 px), clamp() не у заголовка упражнения, px вне SVG — замечание */
  const fake = [{f:'x.css', sel:'.lt-err', decl:[['font-size', '.8125rem']]}, {f:'x.css', sel:'.c-name', decl:[['font', '600 1.0625rem/1.25 var(--f-body)']]},
    {f:'x.css', sel:'.p-title', decl:[['font', '400 clamp(1.625rem, 5vw, 2.25rem)/1.05 var(--f-display)']]}, {f:'x.css', sel:'.lb-v', decl:[['font-size', '12.5px']]}];
  assert.equal(offScale(fake).bad.length, fake.length);
  /* фаза под миниатюрой — 11 px только уже 390 px; от 390 px — 12 из шкалы */
  const cap = RULES.filter(r => r.sel === '.c-top .motion-caption' && r.decl.some(([p]) => p === 'font-size'));
  assert.deepEqual(cap.map(r => r.media), ['@media (max-width:389px)']);
});

/* ---------- 3. моноширинный — только числа ---------- */
const monoOf = sel => RULES.filter(r => r.sel === sel).some(r => r.decl.some(([p, v]) => (p === 'font' || p === 'font-family') && /var\(--f-mono\)/.test(v)));
test('моноширинный — только числа: числа — моноширинным; подписи, кнопки, метки, кнопка языка, заглавные — основным', () => {
  /* числа: вес, повторы, время, таймер, пульс, номер подхода, дата в журнале */
  for (const s of ['.stats dd', '.lt-in', '.rx-big', '.lt-n', '.lt-p', '.lb-v', '.vb-v', '.j-val', '.wu-kg', '.pl', '.set', '#t-time', '.b-now b', '.b-form input[type=date]', '.wv-set-chips button', '.wv-fields input', '#wv-rest-time', '.wv-hold-time', '.wv-hr-big b', '.h-age input'])
    assert(monoOf(s), 'моноширинным: ' + s);
  /* не числа или числа со словами («0 из 3», «+3 повт.», «на неделю», «пауза», «EN») */
  for (const s of ['.lang', '.seg-b small', '.place small', '.views button small', '.days button small', '.c-type', '.illus-v', '.illus.paused::after', '.lt-tog .cg-s', '.j-val em', '.wu-r', '.sug b', '.prog b', '.stepper button', '.c-meta b', '.rx-kg', '.lt-x2 b', '.wv-x2', '.fr-count', '.fr-seg small', '.p-hint textarea', '.pi-paste textarea, .po .p-hint textarea', '.b-now em', '.b-chips em', '.lp .lp-add', '#wv-summary strong small', '.pi-items small', '.cp-gh small'])
    assert(!monoOf(s), 'основным шрифтом: ' + s);
  /* подписи «заглавными» (text-transform:uppercase) — нигде не моноширинные */
  const caps = RULES.filter(r => r.decl.some(([p, v]) => p === 'text-transform' && v === 'uppercase') && r.decl.some(([p, v]) => /font/.test(p) && /--f-mono/.test(v)));
  assert.deepEqual(caps.map(r => r.sel), []);
  /* подсказка в поле числа («цель 6–10») — основным шрифтом */
  assert(RULES.some(r => r.sel === '.wv-fields input::placeholder' && r.decl.some(([p, v]) => p === 'font-family' && v === 'var(--f-body)')));
  /* картинка итога: адрес сайта — основным шрифтом; числа плиток с 4.130 — шрифтом чисел приложения (Тимур Н13, tools/look-4130.test.js) */
  { const card = read('src/js/14c-share-card.js'); assert.match(card, /g\.font = `500 28px \$\{BODY\}`[^\n]*CARD_SITE/); assert.deepEqual([...new Set(card.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter(l => /JetBrains Mono/.test(l)).map(l => /NUM|cardFonts|700 60px/.test(l)))], [true]); }
});

/* ---------- 4. красный — только опасное ---------- */
/* опасное (решение 9 плана 4.118): ошибки ввода, «Больно» и суставы, стоп-сигналы, переразгон пульса, отдых сверх времени;
   плюс то, что теряет данные без возврата (подтверждение удаления, данные не сохраняются, экран спасения) */
const DANGER = [
  [/aria-invalid|\.need\b|-err\b|#wv-error|\.wv-ask/, 'ошибка ввода'],
  [/pain|\.unfit|stress|c-joints|\.sw-j/, '«Больно» и суставы'],
  [/\.med-hold|\.hb-stop/, 'стоп-сигналы'],
  [/\.wv-hr-warn/, 'переразгон пульса'],
  [/rest-over|\.timer\.over/, 'отдых сверх времени'],
  [/armed|\.h-del|\.lt-arm|\.lt-cf|keep-bad|ls-bad|\.rescue/, 'удаление и потеря данных']
];
test('красный — только опасное: каждое правило с --hot или --hot-soft — из списка опасного; «Gym», «брови», полосы мышц, «нагружена» — не красные', () => {
  const notDanger = list => list.filter(r => r.decl.some(([, v]) => /var\(--hot/.test(v)) && !DANGER.some(([re]) => re.test(r.sel))).map(r => `${r.f}: ${r.sel}`);
  assert.deepEqual(notDanger(RULES), []);
  /* где срабатывать: прежние красные «Gym», «брови» и полосы — замечание */
  const old = ['.logo span', '.eyebrow', '.lb-t i', '.vb-t i', '.ml-sum .st-loaded i', '.j-val em.neg'].map(sel => ({f:'4.122.css', sel, decl:[['color', 'var(--hot)']]}));
  assert.equal(notDanger(old).length, old.length);
  const color = sel => RULES.filter(r => r.sel === sel).flatMap(r => r.decl).filter(([p]) => p === 'color' || p === 'background').map(([, v]) => v).join(' ');
  assert.equal(color('.logo span'), 'var(--mus-ink)', '«Gym» — оранжевым кота');
  assert.equal(color('.bs-logo span'), 'var(--mus-ink)', '«Gym» на заставке');
  assert.match(color('.eyebrow'), /var\(--muted\)/, '«АТЛАС МЫШЦ» и другие «брови» — серым, один вид надстрочников (4.123 Б)');
  for (const s of ['.lb-t i', '.ml-sum .st-loaded i']) assert.match(color(s), /var\(--mus\)/, s);
  assert(RULES.some(r => r.sel === '.vb-t i' && r.decl.some(([p, v]) => p === 'background' && v === 'var(--mus)')));
  assert(RULES.some(r => /\.st-loaded \.ml-st i/.test(r.sel) && r.decl.some(([, v]) => v === 'var(--mus)')));
  /* где красный остаётся: стоп-сигналы, отдых сверх времени, суставы, ошибки ввода */
  for (const s of ['.health-box .hb-stop', '.workout-view.rest-over #wv-rest-time', '.stress-marks .stress-core', '#wv-error', '.wv-hr-warn'])
    assert(RULES.some(r => r.sel === s && r.decl.some(([, v]) => /var\(--hot\)/.test(v))), 'красный: ' + s);
  /* картинка итога: «Gym» — тем же оранжевым, красного нет */
  const card = read('src/js/14c-share-card.js');
  assert.match(card, /cat:'#B24B00'/); assert.match(card, /\['Gym', C\.cat\]/); assert.doesNotMatch(card, /#C92723/);
});

test('оранжевый для текста --mus-ink: не меньше 4,5:1 на фоне и поверхностях в светлой и тёмной теме; в светлой — цвет «Gym» на картинке итога', () => {
  const t = tokens();
  for (const [name, th] of Object.entries(t)) for (const bg of ['--bg', '--surface', '--surface-2', '--illus']) {
    const k = ratio(th['--mus-ink'], th[bg]);
    assert(k >= 4.5, `${name}: --mus-ink на ${bg} — ${k.toFixed(2)}:1`);
  }
  assert.equal(t.light['--mus-ink'], '#B24B00');
  /* --mus (полосы, точки) — графика: не меньше 3:1 на поверхности (WCAG 1.4.11) */
  assert(ratio(t.light['--mus'], t.light['--surface']) >= 3);
});

/* ---------- 5. плашки ---------- */
const healthBox = (a, health, extra = '') => a.get(`(() => { S.goal = 'gentle'; S.medOk = undefined; ${extra} S.health = ${JSON.stringify(health)}; ensureHealth(S); return healthHtml(); })()`);
test('«Здоровье»: заголовок → стоп-сигналы первым абзацем → отмеченное и «спросите врача» → остальное на виду → «Подробнее»; слова прежние', () => {
  for (const lang of ['ru', 'en']) {
    const a = loadApp({lang});
    const HEART = a.get('HEART_STOP'), PREG = a.get('PREG_STOP');
    for (const [h, stop] of [[['heart'], HEART], [['heart', 'meds', 'dizzy'], HEART], [['pregnant'], PREG], [['chest', 'pregnant'], PREG], [['surgery'], HEART]]) {
      const html = healthBox(a, h).replace(/\s+/g, ' ');
      const order = [...html.matchAll(/<(summary|p class="hb-stop"|p|ul class="hb-keep"|details class="hb-more")[ >]/g)].map(m => m[1]);
      assert.deepEqual(order.slice(0, 3), ['summary', 'p class="hb-stop"', 'p'], `${lang} ${h}: ${order.join(' | ')}`);
      const stopText = html.match(/<p class="hb-stop">([^<]*)<\/p>/)[1].replace(/&#39;|&rsquo;/g, '’').replace(/&quot;/g, '"');
      assert.equal(stopText, stop, `${lang} ${h}: стоп-сигналы — слово в слово`);
      assert.equal(html.split(stop).length, 2, `${lang} ${h}: стоп-сигналы — один раз`);
      const iMarked = html.indexOf(lang === 'en' ? 'You marked:' : 'Вы отметили:'), iMore = html.indexOf('<details class="hb-more"'), iKeep = html.indexOf('<ul class="hb-keep">');
      assert(html.indexOf('hb-stop') < iMarked && iMarked < iMore && (iKeep < 0 || (iMarked < iKeep && iKeep < iMore)), `${lang} ${h}: порядок`);
    }
  }
});

test('плашки: «Здоровье» — на жёлтых токенах (--warn-bg, заголовок --warn-ink), стоп-сигналы — с красной чертой; бережная — без зелёной полосы', () => {
  const decl = sel => RULES.filter(r => r.sel === sel).flatMap(r => r.decl);
  assert(decl('.health-box').some(([p, v]) => p === 'background' && v === 'var(--warn-bg)'));
  assert(decl('.health-box > summary').some(([p, v]) => p === 'color' && v === 'var(--warn-ink)'));
  assert(decl('.health-box .hb-stop').some(([p, v]) => p === 'border-left' && /var\(--hot\)/.test(v)));
  /* полос слева цветом «хорошо» у плашек больше нет */
  const stripes = RULES.filter(r => /gentle|health/.test(r.sel) && r.decl.some(([p, v]) => /^border-left/.test(p) && /--good|--accent/.test(v)));
  assert.deepEqual(stripes.map(r => r.sel), []);
  /* контраст текста плашки: --ink, --muted и --warn-ink на --warn-bg — проверка доступности (tools/a11y-check.mjs) */
  const t = tokens();
  for (const th of [t.light, t.dark]) for (const fg of ['--ink', '--muted', '--warn-ink', '--accent']) assert(ratio(th[fg], th['--warn-bg']) >= 4.5, fg);
});

/* ---------- 6. лицо продукта ---------- */
/* PNG с палитрой (8 бит): цвет пикселя (x, y) — без сторонних библиотек */
function pngPixel(file, pts) {
  const b = fs.readFileSync(file); let i = 8, w, h, type, depth, pal, idat = [];
  while (i < b.length) { const n = b.readUInt32BE(i), t = b.toString('ascii', i + 4, i + 8), d = b.subarray(i + 8, i + 8 + n);
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; type = d[9]; } else if (t === 'PLTE') pal = d; else if (t === 'IDAT') idat.push(d); i += 12 + n; }
  assert.equal(type, 3, file + ': PNG с палитрой'); assert.equal(depth, 8);
  const raw = zlib.inflateSync(Buffer.concat(idat)), rows = [], stride = w;
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) { const f = raw[y * (stride + 1)], row = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let x = 0; x < stride; x++) { const a = x ? row[x - 1] : 0, up = prev[x], c = x ? prev[x - 1] : 0;
      row[x] = (row[x] + (f === 1 ? a : f === 2 ? up : f === 3 ? (a + up) >> 1 : f === 4 ? (() => { const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? up : c; })() : 0)) & 255; }
    rows.push(row); prev = row; }
  return pts.map(([x, y]) => { const k = rows[y][x]; return '#' + [pal[k * 3], pal[k * 3 + 1], pal[k * 3 + 2]].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase(); });
}
test('лицо: один фирменный синий — фон иконок, кнопки (--accent) и theme_color манифеста — #2347C8; icon.svg с картинкой внутри убран', () => {
  const t = tokens();
  assert.equal(t.light['--accent'], '#2347C8');
  assert.equal(JSON.parse(read('src/manifest.webmanifest')).theme_color, t.light['--accent']);
  const near = (c, want) => { const d = [1, 3, 5].map(k => Math.abs(parseInt(c.slice(k, k + 2), 16) - parseInt(want.slice(k, k + 2), 16))); return Math.max(...d) <= 3; };
  for (const [f, s] of [['icon-512.png', 512], ['icon-192.png', 192], ['icon-maskable-512.png', 512], ['apple-touch-icon.png', 180], ['favicon-32.png', 32]]) {
    const px = pngPixel(path.join(root, 'src', f), [[1, 1], [s - 2, 1], [1, s - 2], [s - 2, s - 2]]);
    assert(px.every(c => near(c, '#2347C8')), `${f}: углы ${px.join(' ')}`);
  }
  /* картинка предпросмотра: фон иконки — синий, «Gym» — оранжевый (не красный) */
  const og = pngPixel(path.join(root, 'src/og-image.png'), [[40, 40], [148, 140], [440, 100]]);
  assert(near(og[0], '#2347C8') && near(og[1], '#2347C8'), 'иконка на картинке предпросмотра: ' + og.join(' '));
  assert(!fs.existsSync(path.join(root, 'src/icon.svg')), 'icon.svg убран');
  assert.doesNotMatch(read('build.js'), /'icon\.svg'/); assert.doesNotMatch(read('src/sw.js'), /icon\.svg/);
});

/* 4.130 (Тимур Н4): на заставке был свой векторный кот, непохожий на кота иконки; теперь это сама иконка приложения */
test('лицо: кот с гирей на заставке загрузки — иконка приложения, до логотипа, для диктора скрыт', () => {
  const body = read('src/body.html');
  const splash = body.slice(body.indexOf('<div id="boot-splash"'), body.indexOf('<script>'));
  const img = splash.match(/<img class="bs-cat"[^>]*>/);
  assert(img, 'кот на заставке');
  assert.match(img[0], /aria-hidden="true"/); assert.match(img[0], /alt=""/);
  assert.match(img[0], /src="__ICON_192__"/, 'та же картинка, что иконка приложения');
  assert(splash.indexOf('bs-cat') < splash.indexOf('bs-logo'));
  assert.doesNotMatch(splash, /<svg class="bs-cat"/);
});
