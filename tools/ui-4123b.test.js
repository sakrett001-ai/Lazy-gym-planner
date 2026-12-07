'use strict';
/* Выпуск 4.123, часть Б «Вид» (план qa-plan-4.118.md, раздел 4.123; замечания визуального дизайнера Тимура и продуктового
   дизайнера Веры, четвёртый прогон тестеров; отчёты не сохранились — описание из задания координатора): кнопка плана одной
   строкой, один вид «выбрано», три радиуса, главная кнопка синяя, поля и значки одного вида, точки суставов на «Манекене»,
   «Закрыть ×» у окон, честный текст копий, значки на низком экране подхода. Экран — tools/ui-check-4123b.mjs. */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {loadApp} = require('./lang-model');
const root = path.resolve(__dirname, '..');
const css = f => fs.readFileSync(path.join(root, 'src/css', f), 'utf8');
const plain = h => String(h).replace(/<[^>]+>/g, '|').replace(/&nbsp;/g, ' ').replace(/\|+/g, '|').replace(/^\||\|$/g, '');

/* ---------- 1. кнопка плана: подпись одной строкой, «→» и «✓» неразрывно, число подходов — второй строкой ---------- */
test('plan button: one label line with a non-breaking arrow; the set count is a second small line (Timur 2)', () => {
  const ru = loadApp(), en = loadApp({lang:'en'});
  const h = (a, w) => a.get(`workoutStartHtml(${JSON.stringify(w)})`);
  const cases = [
    [{kind:'start'}, 'Начать тренировку →', 'Start workout →'],
    [{kind:'continue', done:3, total:11}, 'Продолжить тренировку →|3 из 11 подходов', 'Continue workout →|3 of 11 sets'],
    [{kind:'done', part:true, done:4, total:11}, 'Тренировка завершена ✓ · итог →|4 из 11 подходов', 'Workout complete ✓ · summary →|4 of 11 sets'],
    [{kind:'done', done:11, total:11}, 'Тренировка сделана ✓ · итог →', 'Workout done ✓ · summary →']
  ];
  for (const [w, r, e] of cases) {
    const a = h(ru, w), b = h(en, w);
    assert.equal(plain(a), r, `ru ${w.kind}`); assert.equal(plain(b), e, `en ${w.kind}`);
    for (const x of [a, b]) {
      assert.match(x, /^<span class="wip-t">/, 'подпись — отдельной строкой');
      assert.doesNotMatch(x.replace(/<[^>]+>/g, ''), / [→✓]/, 'перед «→» и «✓» — неразрывный пробел: стрелка не уходит одна на строку');
      assert.equal((x.match(/class="wip-n"/g) || []).length, w.kind === 'continue' || w.part ? 1 : 0, 'вторая строка — только число подходов');
    }
  }
  /* было: «Сегодня тренировка сделана ✓ · итог и записи →» */
  assert.doesNotMatch(h(ru, {kind:'done', done:1, total:1}), /итог и записи|Сегодня/);
  const s = css('49-ui-4123b.css');
  assert.match(s, /#start-workout \{ flex-direction:column;/, 'подпись и число — столбцом, а не рядом');
});

/* ---------- 3. три радиуса: слой в 49-ui-4123b.css совпадает с исходниками, значения — только токены ---------- */
test('three radii: the token layer covers every numeric radius of the other CSS files and is up to date (Timur 8)', async () => {
  const R = await import('./radii-4123.mjs');
  const own = css('49-ui-4123b.css');
  assert.match(own, /:root \{ --r-l:14px; --r-m:10px; --r-s:6px; --r:var\(--r-l\); \}/);
  const a = own.indexOf(R.BEGIN), b = own.indexOf(R.END);
  assert(a > 0 && b > a, 'слой радиусов на месте');
  assert.equal(own.slice(a, b + R.END.length), R.layer(), 'слой устарел: node tools/radii-4123.mjs --write (или новый радиус — сразу токеном var(--r-l|m|s))');
  /* вне слоя в своём файле — только токены, 0, круг и «пилюля» */
  const mine = R.radiusDecls(own.slice(0, a) + own.slice(b + R.END.length), '49');
  for (const d of mine) assert.match(d.value, /^(var\(--r-[lms]\)|0|50%|999px)( (var\(--r-[lms]\)|0))*$/, `${d.sel}: ${d.value}`);
  /* в слое — тоже только они */
  for (const d of R.radiusDecls(own.slice(a, b), 'layer')) for (const v of d.value.split(' ')) assert.match(v, /^(var\(--r-[lms]\)|0|50%|\d{3,}px|\d+(\.\d+)?%)$/, `${d.sel}: ${d.value}`);
  /* по смыслу: карточки и окна — крупный, кнопки и поля — средний, сегменты внутри переключателя и метки — малый */
  const map = (sel, v) => R.mapRadius(v, sel);
  assert.equal(map('.gear-view', '16px'), 'var(--r-l)'); assert.equal(map('.motion-tile', '13px'), 'var(--r-l)'); assert.equal(map('.workout-view', '22px'), 'var(--r-l)');
  assert.equal(map('.btn', '10px'), 'var(--r-m)'); assert.equal(map('.wv-primary', '12px'), 'var(--r-m)'); assert.equal(map('.lt-in', '9px'), 'var(--r-m)'); assert.equal(map('.seg', '11px'), 'var(--r-m)');
  assert.equal(map('.seg-b', '8px'), 'var(--r-s)'); assert.equal(map('.views button', '9px'), 'var(--r-s)'); assert.equal(map('.c-type', '5px'), 'var(--r-s)'); assert.equal(map('.lb-t', '3px'), 'var(--r-s)');
  assert.equal(map('.chip', '999px'), null); assert.equal(map('.ls-dot', '50%'), null); assert.equal(map('.setup', 'var(--r)'), null);
});

/* ---------- 2, 4, 5: один вид «выбрано», главная кнопка, поля и ссылки — правила на месте ---------- */
test('one «selected» look, a blue primary button, outlined secondary ones, one look for fields, ticks, links and eyebrows (Timur 7, 8, 10–20)', () => {
  const s = css('49-ui-4123b.css');
  for (const sel of ['.seg-b.on', '.views button.on', '.fold-seg button.on', '.wv-figure button[aria-pressed="true"]', '#mv-cameras button[aria-pressed="true"]',
    '.place.on', '.chip.on', '.pre.on', '.c-var button.on', '.mv-gkinds button.on', '.days button.on', '.fr-seg .on', '.motion-cameras button[aria-pressed="true"]'])
    assert(s.includes(sel), `«выбрано»: ${sel}`);
  assert.match(s, /background:var\(--accent-soft\); color:var\(--ink\); box-shadow:inset 0 0 0 2px var\(--accent\)/, 'без своей рамки — рамка 2 px тенью внутрь');
  assert.match(s, /\n\.btn \{ background:var\(--accent\); color:var\(--accent-ink\); \}/, 'главная — синяя');
  assert.match(s, /\.place-del\.armed, \.h-del\.armed, \.btn\.armed \{ color:var\(--hot\); border:1\.5px solid var\(--hot\);/, '«Точно удалить?» — красной рамкой, не заливкой');
  assert.match(s, /input\[type="checkbox"\], input\[type="radio"\] \{ width:18px; height:18px; accent-color:var\(--accent\);/);
  /* «Л/П отдельно» — флажок, а не ползунок */
  assert.match(s, /\.lt-lrb\[aria-pressed="true"\]::before, \.wv-lr\[aria-pressed="true"\]::before \{ content:'✓';/);
});

/* ---------- 5. значки: без эмодзи в кнопках звука и паузы ---------- */
test('icons: the sound and rest-pause buttons are line icons, not emoji (Timur 15)', () => {
  const body = fs.readFileSync(path.join(root, 'src/body.html'), 'utf8');
  assert.doesNotMatch(body, /[🔔🔕⏸]/u, 'в разметке нет 🔔 и ⏸');
  const a = loadApp();
  for (const k of ['bell', 'bellOff', 'pause', 'play', 'zoom']) assert.match(a.get(`uiIcon('${k}')`), /^<svg viewBox="0 0 20 20" aria-hidden="true" class="ui-i">/);
  for (const k of ['bell', 'bellOff', 'pause', 'play', 'zoom']) assert.doesNotMatch(a.get(`uiIcon('${k}')`), /stroke-width="(?!1\.8")/, `${k}: толщина линии 1,8`);
  /* значки плана — одной толщины */
  const icons = a.get('Object.entries(ICON).filter(([k]) => k !== "check").map(([k, v]) => k + ":" + [...v.matchAll(/stroke-width="([\\d.]+)"/g)].map(m => m[1]).join())');
  for (const x of icons) assert.match(x, /^\w+:(1\.8,?)+$/, x);
  const js = fs.readFileSync(path.join(root, 'src/js/12b-rest-alarm.js'), 'utf8');
  assert.doesNotMatch(js.replace(/\/\*[\s\S]*?\*\//g, ''), /[🔔🔕]/u);
});

/* ---------- 6. точки суставов: на «Манекене» по умолчанию скрыты, в «Скелете» — видны; метки нагрузки не тронуты ---------- */
test('joint dots: hidden on «Манекен» by default, the «Суставы» box turns them on; «Скелет» keeps them; red load marks stay (Timur 6, question 8)', () => {
  const a = loadApp();
  assert.equal(a.get('motionPrefs.jointsMq'), false, 'на «Манекене» по умолчанию — без точек');
  assert.equal(a.get('motionPrefs.joints'), true, 'в «Скелете» и «Анатомии» — как было');
  assert.equal(a.get('motionPrefs.stress'), true, 'красные метки нагрузки — как были');
  assert.equal(a.get('jointsPrefKey("mannequin")'), 'jointsMq'); assert.equal(a.get('jointsPrefKey("skeleton")'), 'joints'); assert.equal(a.get('jointsPrefKey("anatomy")'), 'joints');
  /* прежние настройки с joints: true (значение по умолчанию прежних версий): на «Манекене» точек нет, в «Скелете» — есть */
  const old = loadApp({storage:new Map([['podhod.motion.v2', JSON.stringify({joints:true, view:'mannequin', viewV:1, vectorsV:2})]])});
  assert.equal(old.get('motionPrefs.jointsMq'), false); assert.equal(old.get('motionPrefs.joints'), true);
  /* выбор человека на «Манекене» запоминается */
  const on = loadApp({storage:new Map([['podhod.motion.v2', JSON.stringify({jointsMq:true, view:'mannequin', viewV:1, vectorsV:2})]])});
  assert.equal(on.get('motionPrefs.jointsMq'), true);
});

/* объёмная фигура (src/volume/main.mjs) в песочнице, как в tools/volume-lifecycle.test.js */
async function volume() {
  const {JSDOM} = require('jsdom'), {loadModel} = require('./biomechanics-audit');
  const source = fs.readFileSync(path.join(root, 'src/volume/main.mjs'), 'utf8').replace(/^import[^\n]*\n/gm, '').replace('export function createVolumeFigure', 'function createVolumeFigure');
  const THREE = await import('three'), {createCatalogScene, world, CAMERA_SETTINGS} = await import('../src/volume/scene.mjs'), orbit = await import('../src/volume/orbit.mjs'), {attachOrbit} = await import('../src/volume/controls.mjs');
  const dom = new JSDOM('<body></body>'), w = dom.window, seen = {};
  w.WebGL2RenderingContext = function () {};
  w.HTMLCanvasElement.prototype.getContext = function (type) { return type === '2d' ? {drawImage() {}} : {}; };
  class Renderer { constructor({canvas}) { this.domElement = canvas; this.shadowMap = {enabled:true, autoUpdate:true, needsUpdate:false}; } setPixelRatio() {} setSize(a, b) { this.domElement.width = a; this.domElement.height = b; } render(scene) { seen.scene = scene; } dispose() {} forceContextLoss() {} getContext() { return {isContextLost:() => false}; } }
  vm.runInNewContext(source, {window:w, document:w.document, THREE:{...THREE, WebGLRenderer:Renderer}, createCatalogScene, world, CAMERA_SETTINGS, ...orbit, attachOrbit, setTimeout});
  const m = loadModel(), {catalogVolumeData, muscleColor} = m.get('({catalogVolumeData,muscleColor})');
  const options = id => ({label:id, camera:'side', t:1, trace:[], vectors:[], color:muscleColor, data:(t, index) => catalogVolumeData(m.EX.find(ex => ex.id === id).anim, t, index)});
  return {dom, seen, create:w.GymVolume.create, options};
}
test('joint dots in the 3D figure: «Манекен» follows jointsMq, «Скелет» follows joints; the red load marks do not depend on either', async () => {
  const r = await volume(), zlib = require('node:zlib'), Skeleton = require('../src/js/09bq-skeleton.js');
  globalThis.Skeleton = Skeleton;
  const bones = Skeleton.decode(zlib.gunzipSync(fs.readFileSync(path.join(root, 'src/data/skeleton.bin'))));
  let f;
  try {
    f = r.create({...r.options('squat'), joints:true, jointsMq:false, stress:true}); f.at(1, {index:1});
    const dots = () => r.seen.scene.getObjectByName('joint-dots').visible, marks = () => r.seen.scene.getObjectByName('joint-stress').children.some(o => o.visible);
    assert.equal(dots(), false, '«Манекен»: точек нет'); assert.equal(f.svg.dataset.joints, 'off'); assert.equal(marks(), true, 'красные метки нагрузки на месте'); assert.equal(f.svg.dataset.stress, 'on');
    f.setJointsMq(true); assert.equal(dots(), true, '«Суставы» включены — точки есть'); assert.equal(f.svg.dataset.joints, 'on');
    f.setJointsMq(false); f.setSkeleton(bones); assert.equal(dots(), true, '«Скелет»: точки — по прежнему выбору (видны)'); assert.equal(marks(), true);
    f.setJoints(false); assert.equal(dots(), false, '«Скелет», «Суставы» сняты — точек нет');
    f.setSkeleton(null); f.setJointsMq(true); assert.equal(dots(), true, 'снова «Манекен» — свой выбор');
  } finally { f?.dispose(); r.dom.window.close(); delete globalThis.Skeleton; }
});

/* ---------- 7. «Закрыть ×» вверху справа у окон ---------- */
test('windows: «Закрыть ×» at the top right of every dialog, the bottom «Закрыть» / «Отмена» stay (Vera 10)', () => {
  const a = loadApp();
  assert.equal(plain(a.get('dlgX()')), 'Закрыть\u00a0|×');
  const en = loadApp({lang:'en'});
  assert.equal(plain(en.get('dlgX()')), 'Close\u00a0|×');
  for (const [name, src, bottom] of [['17-warmup.js', /<form method="dialog" class="gear">\$\{dlgX\(\)\}/, 'gear-cancel'], ['16-ics.js', /class="gear ics">\$\{dlgX\(\)\}/, 'ics-cancel'],
    ['11e-plan-files.js', /class="gear po">\$\{dlgX\(\)\}/, 'po-close'], ['11e-plan-files.js', /class="gear pi">\$\{dlgX\(\)\}/, 'pi-close']]) {
    const js = fs.readFileSync(path.join(root, 'src/js', name), 'utf8');
    assert.match(js, src, `${name}: «Закрыть ×» — первым в окне`); assert(js.includes(`id="${bottom}"`), `${name}: нижняя кнопка осталась`);
  }
  const body = fs.readFileSync(path.join(root, 'src/body.html'), 'utf8');
  assert.match(body, /id="wv-close">К плану <span aria-hidden="true">×<\/span>/, 'экран тренировки — «К плану ×»');
  assert.match(body, /id="mv-close" aria-label="Закрыть разбор">Закрыть ×/);
});

/* ---------- 8. честный текст копий: «если браузер скачал файл — он в «Загрузках»», ссылка живёт минуту ---------- */
function exportApp(lang, dl) {
  const a = loadApp({lang});
  const msg = {textContent:''}, clicks = [], timers = [], revoked = [];
  Object.assign(a.context.document, {querySelector:s => s === '#j-msg' ? msg : null, body:{appendChild() {}},
    createElement:tag => ({tag, style:{}, click() { clicks.push({href:this.href, download:this.download}); }, remove() {}})});
  Object.assign(a.context, {Blob, setTimeout:(fn, ms) => { timers.push(ms); return 0; }, URL:{createObjectURL:() => 'blob:test/1', revokeObjectURL:u => revoked.push(u)}});
  if (dl) a.get('LOG.dl = {save: async () => {}}');
  return {a, msg, clicks, timers, revoked};
}
test('backup and Excel table: «если браузер скачал файл — он в «Загрузках»», not «сохранена»; the download link lives a minute (review 4.122 B, question 1)', async () => {
  for (const kind of ['csv', 'json']) {
    const t = exportApp('ru');
    assert.equal(await t.a.get('saveFile("x.csv", "a", "text/csv")'), 'sent', 'ссылка нажата — не «сохранено»');
    await t.a.get(`exportLog('${kind}')`);
    const name = t.clicks[1].download;
    assert.match(name, kind === 'csv' ? /^lazy-gym-log-\d{4}-\d\d-\d\d\.csv$/ : /^lazy-gym-backup-\d{4}-\d\d-\d\d\.json$/);
    assert.equal(t.msg.textContent.startsWith(`Если браузер скачал файл (${name}), он в папке «Загрузки» (на Android — «Мои файлы» или «Файлы» → «Загрузки»).`), true, t.msg.textContent);
    assert.doesNotMatch(t.msg.textContent, /сохранен/);
    assert.match(t.msg.textContent, kind === 'csv' ? /Откройте его в Excel: столбцы разделены точкой с запятой\.$/ : /Восстановить из этой копии всё можно здесь же, на любом устройстве\.$/);
    assert(t.timers.every(ms => ms >= 60000), `ссылка не отзывается сразу (${t.timers})`); assert.equal(t.revoked.length, 0);
  }
  const en = exportApp('en'); await en.a.get(`exportLog('csv')`);
  assert.match(en.msg.textContent, /^If your browser downloaded the file \(lazy-gym-log-[\d-]+\.csv\), it’s in your Downloads folder \(on Android: Files or My Files → Downloads\)\. Open it in Excel: columns are separated by commas\.$/);
  /* внутри Claude хранилище загрузок отвечает — тогда «сохранена» правда */
  const dl = exportApp('ru', true); await dl.a.get(`exportLog('json')`);
  assert.equal(dl.msg.textContent, 'Полная копия сохранена. Восстановить из неё всё можно здесь же, на любом устройстве.');
  /* остальные файлы — тем же текстом: замеры, календарь, план, копия с плашки; экран спасения — ссылка тоже живёт минуту */
  const src = n => fs.readFileSync(path.join(root, 'src/js', n), 'utf8');
  assert.match(src('18-measures.js'), /r === 'sent' \? `\$\{savedWhere\(name\)\} \$\{exportCsvHow\(\)\}`/);
  assert.match(src('16-ics.js'), /r === 'sent' \? `\$\{savedWhere\(name\)\}/);
  assert.match(src('11e-plan-files.js'), /r === 'sent' \? savedWhere\(name\)/);
  assert.match(src('18a-data-keep.js'), /else if \(r === 'sent'\) keepSentNote\(t\)/);
  assert.match(src('00a-keep.js'), /URL\.revokeObjectURL\(a\.href\); a\.remove\(\); \}, 60000\);/);
  assert.doesNotMatch(src('13-log.js'), /revokeObjectURL\(a\.href\); a\.remove\(\); \}, 1500\)/);
});
