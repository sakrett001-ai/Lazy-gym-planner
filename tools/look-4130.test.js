'use strict';
/* Выпуск 4.130 «Вид и слова» (план qa-plan-4.124.md, раздел 4.130; пятый прогон тестеров — Тимур, Галина Ивановна, Майк, Вера):
   красный — только опасное, пунктир — одно значение, один вид раскрывающихся блоков, кот заставки — иконка приложения,
   значок вкладки — голова кота, числа картинки итога — шрифтом чисел приложения; диктор — одно имя вкладки «Журнал»,
   объявления после удаления записи; английский поиск и слова; одно название окна разбора.
   Экран — tools/ui-check-4130.mjs. */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {loadApp} = require('./lang-model');
const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

const ru = loadApp(), en = loadApp({lang:'en'});
for (const a of [ru, en]) { a.context.performance = performance; a.get('if(typeof renderSetup!=="function")renderSetup=()=>{};'); }
const css = fs.readdirSync(path.join(root, 'src/css')).sort().map(f => read('src/css/' + f)).join('\n');
const look = read('src/css/58-look-4130.css'), a11y = read('src/css/59-a11y-4130.css');
const dict = JSON.parse(read('i18n/en.json'));

/* ---------- 1–2. Красный и пунктир ---------- */
test('red is for danger only: the joint-load panel and the «Finish workout?» question are neutral (Timur N2)', () => {
  assert.match(look, /\.stress-panel \{ border-color:var\(--line\); background:var\(--surface-2\); \}/);
  assert.match(look, /\.wv-end \.wv-ask, \.wip-end \.wv-ask \{ background:var\(--surface-2\)/);
  assert.match(look, /\.wv-end \.wv-ask-yes, \.wip-end \.wv-ask-yes \{ border:1px solid var\(--line\); color:var\(--ink\); \}/);
  /* сама точка-метка остаётся красной, вопрос о подозрительном весе — тоже */
  assert.match(css, /\.stress-dot \{[^}]*background:var\(--hot\)/);
  assert.match(css, /\.wv-ask-yes\{border:1\.5px solid var\(--hot\)/);
  assert.match(look, /\.c-joints-b \{[^}]*color:var\(--ink\)/);
  /* панель вопроса показывается целиком */
  assert.match(read('src/js/14-workout-mode.js'), /box\.querySelector\('\.wv-ask'\)\.scrollIntoView\(\{block:'nearest'\}\)/);
});

test('a dashed border means one thing — «empty, add here»: presets and strict marks are solid (Timur N3)', () => {
  assert.match(look, /\.pre \{ border-style:solid;/);
  assert.match(look, /\.chip-strict, \.at-show \{ border-style:solid; \}/);
  assert.match(look, /\.wv-quick\[aria-disabled="true"\] \{ border-style:solid; \}/);
  /* пунктир остаётся у «+ Место», пустых списков и места убранного упражнения */
  for (const sel of ['.place-add', '.empty', '.sw-gone']) assert.match(css, new RegExp(sel.replace('.', '\\.') + ' \\{[^}]*dashed'), sel);
});

/* ---------- 3. Раскрывающиеся блоки и кнопки ---------- */
test('one look for collapsible blocks: no native triangle, the same chevron on the right (Timur N5)', () => {
  assert.match(look, /summary \{ list-style:none;/);
  assert.match(look, /details > summary::after[^{]*\{[^}]*border-right:2px solid var\(--muted\)[^}]*transform:rotate\(45deg\)/);
  assert.match(look, /details\[open\] > summary::after[^{]*\{ transform:rotate\(-135deg\)/);
  assert.match(look, /\.tech summary::before, \.wu summary::before, \.j-day > summary > \.j-dd::before \{ content:none; display:none; \}/);
});

test('buttons: quick log is not «selected», the speed list has its arrow, neighbours share one weight (Timur N6, N8)', () => {
  assert.match(look, /\.wv-quick \{ border:1px solid var\(--line\);/);
  assert.match(look, /\.mv-controls select \{[^}]*background-image:linear-gradient/);
  assert.match(look, /\.btn-ghost, \.fav\.fav-t, \.mv-head #mv-back, \.mv-head #mv-close \{ font-weight:500; \}/);
  assert.match(look, /\.top \.lang \{ display:inline-flex; align-items:center; justify-content:center; text-indent:\.08em; \}/);
  assert.match(look, /@media \(hover:hover\) \{/);
});

/* ---------- 4. Лицо продукта ---------- */
test('face: the splash cat is the app icon itself, the tab icon is the cat’s head (Timur N4)', () => {
  const body = read('src/body.html'), splash = body.slice(body.indexOf('<div id="boot-splash"'), body.indexOf('<script>'));
  assert.match(splash, /<img class="bs-cat" src="__ICON_192__" alt="" aria-hidden="true" width="192" height="192">/);
  assert.doesNotMatch(splash, /<svg class="bs-cat"/);
  assert(splash.indexOf('bs-cat') < splash.indexOf('bs-logo'));
  const build = read('build.js');
  assert.match(build, /body = body\.replace\(\/__ICON_192__\/g, splashIcon\)/);
  assert.match(build, /data:image\/png;base64,\$\{fs\.readFileSync\(path\.join\(SRC, 'icon-192\.png'\)\)/, 'в офлайн-файле картинка встроена');
  /* значок вкладки: 32 × 32, собирается из иконки приложения */
  const png = fs.readFileSync(path.join(root, 'src/favicon-32.png'));
  assert.equal(png.readUInt32BE(16), 32); assert.equal(png.readUInt32BE(20), 32);
  assert.match(read('tools/icons/favicon.py'), /icon-512\.png[\s\S]*crop\(HEAD\)[\s\S]*favicon-32\.png/);
});

test('share card: tile numbers use the app’s number font; pound volume is whole (Timur N13)', () => {
  const src = read('src/js/14c-share-card.js');
  assert.match(src, /NUM = "'JetBrains Mono', ui-monospace/);
  assert.match(src, /g\.font = `700 \$\{vpx\}px \$\{NUM\}`/);
  assert.match(src, /"700 60px 'JetBrains Mono'"/, 'шрифт чисел загружается до рисования');
  ru.get(`S.units='lb'`);
  const t = ru.json(`cardTiles({min:40,n:10,of:10,worked:5,total:5601.37})`).pop();
  assert.match(t[0], /^\d{1,3}(\s\d{3})*$/, 'объём в фунтах — целое: ' + t[0]);
  ru.get(`S.units='kg'`);
  assert.equal(ru.json(`cardTiles({min:40,n:10,of:10,worked:5,total:5601.37})`).pop()[0].replace(/\s/g, ' '), '5 601,37');
});

/* ---------- 5. Диктор ---------- */
test('screen reader: the «Log» tab has one name, deleting and restoring an entry is announced (Galina N7, N9)', () => {
  assert.equal(ru.get('journalTabName(1)'), 'Журнал, 1 тренировка');
  assert.equal(ru.get('journalTabName(0)'), '');
  assert.equal(en.get('journalTabName(3)'), 'Log, 3 workouts');
  const extra = ru.get('journalTabExtra(2)');
  assert.equal(extra, ' <small aria-hidden="true">2</small>');
  const log = read('src/js/13-log.js');
  assert.match(log, /keepSay\('Запись за \{d\} удалена\. Кнопка «Вернуть» — 10 секунд\.'\.replace\('\{d\}', when\)\)/);
  assert.match(log, /else keepSay\(`Запись за \$\{fmtDay\(u\.s\.d, true\)\} возвращена\.`\)/);
  assert.equal(ru.get('gallerySayText(3)'), 'Найдено: 3 упражнения');
  assert.equal(en.get('gallerySayText(1)'), 'Found: 1 exercise');
  assert.match(read('src/body.html'), /<p id="mv-gsay" class="vh" role="status"><\/p>/);
});

test('large text: the set table header, icons and checkboxes grow with the font (Galina N4, N10)', () => {
  assert.match(a11y, /@container card \(max-width:15rem\) \{\s*\.lt-h > :first-child \{ grid-row:span 2;/);
  assert.match(a11y, /\.cg-chev, details > summary::after[^{]*\{ width:\.5rem; height:\.5rem; \}/);
  assert.match(a11y, /\.mv-tadd > span \{ width:2\.125rem; height:2\.125rem; \}/);
  /* в новых правилах значков и флажков нет размеров в px */
  const icons = a11y.slice(a11y.indexOf('Значки и флажки'), a11y.indexOf('Шаг 4 первых вопросов'));
  assert.doesNotMatch(icons.replace(/\/\*[\s\S]*?\*\//g, ''), /\d+px/);
});

/* ---------- 6. Английская версия ---------- */
const find = (a, q) => a.json(`(()=>{searchMemo=null;const r=searchExercises(${JSON.stringify(q)});return {mode:r.mode,as:r.as,ids:r.list.map(e=>e.id),g:r.list.slice(0,5).map(e=>e.g)};})()`);
test('English search: everyday words find the right exercises (Mike N2, N9)', () => {
  let r = find(en, 'butt'); assert(r.g.every(g => g === 'glutes'), 'butt — ягодицы первыми: ' + r.ids.slice(0, 5));
  assert(r.ids.indexOf('pecdeck') > 4 || !r.ids.includes('pecdeck'));
  r = find(en, 'outer thigh'); assert.deepEqual(r.ids.slice().sort(), ['abduction', 'bandabduct']);
  for (const q of ['pull ups', 'pull-ups', 'pullups']) assert.equal(find(en, q).ids[0], 'pullup', q);
  for (const q of ['chin-ups', 'chin ups']) assert.equal(find(en, q).ids[0], 'chinup', q);
  for (const q of ['sit-ups', 'sit ups', 'situps']) assert(find(en, q).ids.includes('crunch'), q);
  r = find(en, 'arms'); assert(r.g.every(g => ['biceps', 'triceps', 'forearms'].includes(g)), 'arms — руки, а не «One-arm …»: ' + r.ids.slice(0, 5));
  r = find(en, 'push ups'); assert.equal(r.ids[0], 'pushup');
  /* запасной поиск без одного слова */
  /* 4.131: «seated leg curl» — теперь своё упражнение (Майк Н9); запасной поиск — на «standing leg curl» */
  r = find(en, 'seated leg curl'); assert.equal(r.ids[0], 'seatlegcurl');
  r = find(en, 'standing leg curl'); assert.equal(r.mode, 'part'); assert.equal(r.as, 'leg curl'); assert.deepEqual(r.ids.slice().sort(), ['legcurl', 'seatlegcurl']);
  assert.equal(en.get(`searchNoteText({mode:'part',as:'leg curl'})`), 'No exact matches — showing results for “leg curl”.');
  assert.equal(ru.get(`searchNoteText({mode:'part',as:'тяга'})`), 'Точных совпадений нет — показано для «тяга».');
  /* русская версия — те же правила: «руки», короткое множественное число не ломает прежнее */
  r = find(ru, 'руки'); assert(r.g.slice(0, 3).every(g => ['biceps', 'triceps', 'forearms'].includes(g)));
  assert.equal(find(ru, 'абв гдеж').mode, 'none');
});

test('English wording: no calques and no anatomy Latin in tips (Mike N3, N6, N8)', () => {
  const vals = Object.values(dict).filter(v => typeof v === 'string').join('\n');
  for (const bad of [/to your limit/, /in brackets/, /increment rule/, /Short signal/, /\bseries\b/, /olecranon/, /acromion/, /tibial tuberosity/])
    assert.doesNotMatch(vals, bad, String(bad));
  assert.equal(dict['не до предела'], 'not to failure');
  assert.equal(dict['серия'], 'round');
  /* предел веса в фунтах — круглый */
  en.get(`S.units='lb'`);
  assert.match(en.get(`readSetInput('2000','3',EXI.squat).msg`).replace(/\u00a0/g, ' '), /up to 1100 lb\.$/);
  en.get(`S.units='kg'`);
  assert.equal(dict['не хватает {n}'], '{n} short');
});

/* ---------- 7. Слова ---------- */
test('words: one name for the breakdown window, no «↗»; «Custom plan» without «from favourites» (Vera N6–N8)', () => {
  const body = read('src/body.html');
  const app = fs.readdirSync(path.join(root, 'src/js')).filter(f => /^1[0-9].*\.js$/.test(f)).map(f => read('src/js/' + f)).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(body.replace(/<script>[\s\S]*?<\/script>/g, ''), /↗/);
  assert.doesNotMatch(app, /↗|Увеличить|Разобрать движение|Крупно, со всех сторон/);
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, '').split('58-look-4130')[0].slice(-0), /content:'\\2197'[^}]*\}\s*$/);
  assert.match(body, /id="wv-technique" title="Разобрать технику" aria-label="Разобрать технику">/);
  assert.match(body, /id="motion-atlas"[^>]*>Атлас движений<\/button>/);
  assert.equal(ru.get('MODES.custom.hint'), 'вручную');
  assert.match(body, /id="wv-finish-close" class="wv-primary">К плану<\/button>/);
  /* журнал: одно название упражнения в списке по дням и в списке по упражнениям */
  assert.match(read('src/js/13-log.js'), /<span class="j-name">\$\{esc\(typeof exNameHere === 'function' \? exNameHere\(ex\) : ex\.name\)/);
  /* «← Все упражнения» со стрелкой — только после витрины */
  assert.match(read('src/js/13c-gallery.js'), /back\.textContent = was \? '← Все упражнения' : 'Все упражнения'/);
});
