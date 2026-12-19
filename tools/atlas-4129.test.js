'use strict';
/* Выпуск 4.129 «Атлас» (план qa-plan-4.124.md, раздел 4.129; пятый прогон тестеров — анатом Андрей Викторович, Тимур):
   подписи фаз у циклов и удержаний своими словами, ракурс по умолчанию у движений в стороны, свои советы меток
   (ролик, турецкий подъём, присед, мельница), метки позвоночника с направлением «назад» (яркая метка — со спины и сбоку).
   Экран — tools/ui-check-4129.mjs. */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {loadApp} = require('./lang-model');
const root = path.resolve(__dirname, '..');

const ru = loadApp(), en = loadApp({lang:'en'});
for (const a of [ru, en]) { a.context.performance = performance; a.get('if(typeof renderSetup!=="function")renderSetup=()=>{};'); }
const EX = ru.get('EX');
const ids = [...EX].map(e => e.id);

/* ---------- 1. Подписи фаз: циклы — своими словами, без «подъёма» и «опускания» ---------- */
const OWN = {farmer:'step', treadmill:'step', elliptical:'step', stairs:'step', bike:'pedal', mountain:'knee', deadbug:'sides', birddog:'sides', bicycle:'sides',
  jumpingjack:'jack', jumpsquat:'jump', thruster:'thruster', plankup:'plankup', sidelunge:'sidelunge'};
test('cyclic exercises name their phases in their own words (anatomist 5)', () => {
  for (const [id, key] of Object.entries(OWN)) {
    if (!ids.includes(id)) continue;
    for (const a of [ru, en]) {
      const L = a.json(`phaseText(EXI.${id}).labels`), base = a.json('PHASE_TEXT.work.labels'), down = a.json('PHASE_TEXT.down.labels');
      assert.equal(L.length, 4, id);
      assert(L.every(x => typeof x === 'string') && L[0] && L[2], `${id}: подписи половин цикла`);
      assert.notDeepEqual(L, base, `${id}: не общий шаблон`); assert.notDeepEqual(L, down, `${id}: не общий шаблон «вниз»`);
      assert.equal(a.get(`PHASE_OF.${id}`), key, id);
    }
    if (['step', 'pedal', 'knee', 'sides'].includes(key))
      assert.doesNotMatch(ru.json(`phaseText(EXI.${id}).labels`).join(' '), /Подъём|Опускание|Верхняя|Нижняя/, `${id}: у движения по очереди нет «подъёма» и «опускания»`);
  }
  /* все циклы каталога, у которых половины цикла — разные стороны, получили свои слова */
  const loops = [...EX].filter(e => e.anim && e.anim.loop).map(e => e.id);
  assert(loops.length >= 8, 'в каталоге есть циклы');
  for (const id of ['treadmill', 'bike', 'elliptical', 'stairs', 'mountain', 'bicycle'].filter(x => ids.includes(x))) assert(loops.includes(id) && OWN[id], id);
  /* английская сборка — без кириллицы в подписях */
  for (const id of Object.keys(OWN).filter(x => ids.includes(x))) assert.doesNotMatch(en.json(`phaseText(EXI.${id}).labels`).join(' '), /[а-яё]/i, id);
  /* «Стойка» в словаре — стойка для штанги (Rack): у выпадов в сторону подпись другая */
  assert(!ru.json('phaseText(EXI.sidelunge).labels').includes('Стойка'));
});

/* ---------- 2. Ракурс по умолчанию ---------- */
test('movements to the side open from the front, pull-ups from the back; a saved choice wins (anatomist 3)', () => {
  const cam = (id, pre = '') => ru.get(`(()=>{motionPrefs.side=true;motionPrefs.views={};${pre}return motionCamera(EXI.${id});})()`);
  const D = ru.json('CAMERA_DEFAULT');
  for (const [id, want] of Object.entries(D)) {
    if (!ids.includes(id)) continue;
    const have = ru.json(`EXI.${id}.anim.catalogCameras||null`);
    if (have && !have.includes(want)) continue;
    assert.equal(cam(id), want, `${id}: ракурс по умолчанию`);
  }
  for (const id of ['sideplank', 'sidelunge', 'latraise'].filter(x => ids.includes(x))) assert.equal(D[id], 'front', id);
  /* остальные — «Сбоку», как с 4.112 */
  for (const id of ['squat', 'bbbench', 'deadlift', 'dbcurl']) assert.equal(cam(id), 'side', id);
  /* сохранённый выбор человека сильнее */
  assert.equal(cam('latraise', 'motionPrefs.views={latraise:"side"};'), 'side');
  ru.get('motionPrefs.views={}');
});

/* ---------- 3. Свои советы меток: ролик, турецкий подъём, присед, мельница ---------- */
test('stress tips of the ab wheel, Turkish get-up, squat and windmill are their own; the rules and frames stay (anatomist 6)', () => {
  const rules = (a, id) => a.json(`jointStress(EXI.${id}).rules.map(r=>({id:r.id,what:r.what,tip:r.tip,on:r.f.filter(k=>k.length).length}))`);
  const base = (a, id) => a.json(`(({what,tip})=>({what,tip}))(STRESS_RULE.${id})`);
  const OWN_TIP = {rollout:['kneel'], kbtgu:['kneel'], squat:['lumbar', 'axial'], kbwindmill:['lumbar', 'lumbarTwist', 'axial', 'hams']};
  const seen = new Set();
  for (const [id, list] of Object.entries(OWN_TIP)) for (const a of [ru, en]) {
    const R = rules(a, id);
    for (const rid of list) {
      const r = R.find(x => x.id === rid); if (!r) continue;
      assert(r.on > 0, `${id} ${rid}: метка горит`);
      assert.notEqual(r.tip, base(a, rid).tip, `${id} ${rid}: свой совет`);
      assert(!seen.has(a === ru ? r.tip : 'en:' + r.tip), `${id} ${rid}: совет не повторяет другой`); seen.add(a === ru ? r.tip : 'en:' + r.tip);
      if (a === en) assert.doesNotMatch(r.what + r.tip, /[а-яё]/i, `${id} ${rid}: английский`);
    }
  }
  /* хотя бы одно своё правило у каждого из четырёх действительно есть в каталоге */
  for (const [id, list] of Object.entries(OWN_TIP)) assert(rules(ru, id).some(r => list.includes(r.id)), `${id}: правило из списка есть`);
  const t = id => Object.fromEntries(rules(ru, id).map(r => [r.id, r.what + ' ' + r.tip]));
  assert.match(t('rollout').kneel, /коврик/); assert.match(t('squat').axial, /жим ногами/); assert.doesNotMatch(t('squat').axial, /сидя с опорой спины/);
  /* пороги и правила не менялись: текст — отдельная таблица */
  const src = fs.readFileSync(path.join(root, 'src/js/09f-joint-stress.js'), 'utf8');
  assert.match(src, /STRESS_TEXT/);
});

/* ---------- 4. Метки позвоночника несут направление «назад» ---------- */
test('spine marks carry the back direction, limb marks do not (anatomist 2)', () => {
  const pts = (id, t) => ru.json(`(()=>{const a=EXI.${id}.anim;return jointStressPoints(a,EXI.${id}.anim.catalogRig(${t}),${t},0);})()`);
  let spine = 0, limb = 0;
  for (const [id, t] of [['squat', 1], ['deadlift', 0], ['shrug', 1], ['dbrow', 1]]) {
    if (!ids.includes(id)) continue;
    for (const m of pts(id, t)) {
      if (m.key === 'lumbar' || m.key === 'neck') { spine++; assert(Array.isArray(m.n) && Math.abs(Math.hypot(...m.n) - 1) < 1e-6, `${id} ${m.key}: единичное «назад»`); }
      else { limb++; assert.equal(m.n, undefined, `${id} ${m.key}`); }
    }
  }
  assert(spine > 0, 'есть метка позвоночника'); assert(limb > 0, 'есть метка конечности');
  /* в стойке «назад» поясницы смотрит против взгляда (pelvis n — вперёд) */
  const R = ru.json('(()=>{const R=EXI.shrug.anim.catalogRig(0);return{n:R.n,z:R.frames.lumbar.z};})()');
  assert(R.n[0] * R.z[0] + R.n[1] * R.z[1] + R.n[2] * R.z[2] > .8, 'ось z поясницы — вперёд, метка — назад');
  /* сцена: яркий диск проверяет глубину, бледная метка — нет */
  const scene = fs.readFileSync(path.join(root, 'src/volume/scene.mjs'), 'utf8');
  assert.match(scene, /stressFaintHalo=new THREE\.MeshBasicMaterial\(\{\.\.\.stressBase,opacity:\.13,depthTest:false\}\)/);
  assert.doesNotMatch(scene.match(/stressHalo=new THREE\.MeshBasicMaterial\([^)]*\)/)[0], /depthTest:false/);
});

/* ---------- 5. Подпись фазы — на подложке (контраст при шрифте 200 %) ---------- */
test('the phase caption has its own surface (Timur)', () => {
  const css = fs.readFileSync(path.join(root, 'src/css/20-motion.css'), 'utf8');
  assert.match(css, /#mv-phase,#mv-position\{background:var\(--surface\)/);
});

/* ---------- 6. Цвет мышц по фазам: узлы яркости = расчёт усилия (момент в суставе ÷ кривая силы) ---------- */
test('phase colours of ten exercises follow the effort curve, not the common template (anatomist 1)', () => {
  /* 4.131: к расчёту добавлены мост, мостик и боковые выпады (tools/atlas-4131.test.js) — здесь прежние десять */
  const MAIN = {latraise:'delt_s', bandlatraise:'delt_s', cablelat:'delt_s', calfraise:'calves', standcalf:'calves', legext:'quads', legcurl:'hams', abduction:'glutes', adduction:'adductors', hyper:'lowback'};
  const E = require('./muscles/effort.js'), out = E.run(Object.keys(MAIN));
  assert.deepEqual(Object.keys(out).sort(), Object.keys(MAIN).sort(), 'десять упражнений');
  const near = (a, b, id) => a.forEach((v, i) => assert(Math.abs(v - b[i]) <= .011, `${id}: узел ${i} — ${b[i]}, расчёт ${v}`));
  for (const [id, m] of Object.entries(MAIN)) {
    const p = ru.json(`EXI.${id}.anim.catalogProfile`), want = E.nodes(out[id]);
    near(want.concentric, p.muscles[m].concentric, id + ' ' + m); near(want.eccentric, p.muscles[m].eccentric, id + ' ' + m);
    assert.notDeepEqual(p.muscles[m].concentric, [.42, .83, .62], `${id}: не общий шаблон`);
    assert.equal(p.muscles[m].role, 'primary', id);
    /* края общие у рабочей и уступающей фаз — без скачка на развороте; уступающая не ярче рабочей */
    assert.equal(p.muscles[m].concentric[0], p.muscles[m].eccentric[0], id); assert.equal(p.muscles[m].concentric[2], p.muscles[m].eccentric[2], id);
    assert(p.muscles[m].eccentric[1] <= p.muscles[m].concentric[1], id);
    /* пик — «сильное участие», как у шаблона основной мышцы */
    assert(Math.max(...p.muscles[m].concentric) >= .83 && Math.max(...p.muscles[m].concentric) <= .88, `${id}: пик`);
    /* источник назван и в английской сборке переведён */
    assert(p.sources.some(s => /^https:\/\//.test(s[1]) && /\d{4}/.test(s[0])), `${id}: источник`);
    assert(en.json(`EXI.${id}.anim.catalogProfile.sources`).every(s => !/[а-яё]/i.test(s[0])), `${id}: источники по-английски`);
    /* состав мышц не изменился: профиль = «Работающие мышцы» */
    const ex = ru.json(`({pri:EXI.${id}.pri,sec:EXI.${id}.sec})`);
    assert.deepEqual(Object.keys(p.muscles).sort(), [...new Set([...ex.pri, ...ex.sec])].sort(), id);
  }
  /* вспомогательные в махах — та же форма с меньшим размахом */
  for (const id of ['latraise', 'bandlatraise', 'cablelat']) { const p = ru.json(`EXI.${id}.anim.catalogProfile.muscles`), w = E.nodes(out[id], E.SPAN_S); for (const m of ['traps', 'delt_f']) { near(w.concentric, p[m].concentric, id + ' ' + m); near(w.eccentric, p[m].eccentric, id + ' ' + m); } }
  /* о чём говорят кривые: махи — труднее всего наверху, с лентой внизу легче, чем с гантелями, на блоке нагрузка есть уже внизу */
  const c = id => ru.json(`EXI.${id}.anim.catalogProfile.muscles`)[MAIN[id]].concentric;
  assert(c('latraise')[2] > c('latraise')[1] && c('latraise')[1] > c('latraise')[0]);
  assert(c('bandlatraise')[0] < c('latraise')[0] && c('cablelat')[0] > c('latraise')[0] + .15);
  /* подъём на носки — пик на носках; сгибание ног и сведение-разведение — ровно; разгибание ног — труднее у прямых ног */
  assert(c('calfraise')[2] - c('calfraise')[1] > .2 && c('standcalf')[2] - c('standcalf')[1] > .2);
  for (const id of ['legcurl', 'abduction', 'adduction']) assert(Math.max(...c(id)) - Math.min(...c(id)) <= .03, id);
  assert(c('legext')[2] > c('legext')[1] && c('legext')[0] > c('legext')[1]);
  /* гиперэкстензия: разгибатели спины под нагрузкой во всех точках, ягодичная — слабое участие ровно (De Ridder 2013: 28 % MVC) */
  assert(Math.min(...c('hyper')) >= .68);
  const g = ru.json('EXI.hyper.anim.catalogProfile.muscles.glutes'); assert(Math.max(...g.concentric) < .45 && g.role === 'support');
  /* остальной каталог — прежний шаблон (менялись только десять) */
  assert.deepEqual(ru.json('EXI.shrug.anim.catalogProfile.muscles.traps.concentric'), [.42, .83, .62]);
});

/* ---------- 7. Мышцы на «Манекене»: мягкие края, без серых швов, слабая фаза — полупрозрачно (Тимур Н1) ---------- */
test('muscle zones on the Anny skin have soft edges, keep their hue on the edge and are translucent in the weak phase', async () => {
  const zlib = require('node:zlib'), A = require('../src/js/09bs-anny.js');
  const d = A.decode(zlib.gunzipSync(fs.readFileSync(path.join(root, 'src/data/anny.bin'))));
  const { createCatalogScene } = await import('../src/volume/scene.mjs');
  const { loadModel } = require('./biomechanics-audit'), m = loadModel(), cvd = m.get('catalogVolumeData'), ex = m.EX.find(e => e.id === 'squat');
  const data = t => cvd(m.get('catalogAnimFor')(ex.anim, () => true), t, 0, () => true);
  const prev = globalThis.AnnySkin, prevSk = globalThis.Skeleton, prevR = globalThis.mannequinRegionOf;
  globalThis.mannequinRegionOf = m.get('mannequinRegionOf'); globalThis.Skeleton = require('../src/js/09bq-skeleton.js');
  try {
    globalThis.AnnySkin = { ...A, data: d, regions: dd => A.regions(dd, m.get('mannequinRegionOf')) };
    const s = createCatalogScene(data(0)), col = () => s.anny.mesh.geometry.attributes.annyColor.array;
    /* один цвет на все зоны: на краю оттенок тот же (не темнеет к чёрному), меняется только плотность */
    const D1 = data(1);
    const withV = (D, v) => { D.values = Object.fromEntries(Object.keys(D.values).map(k => [k, v])); D.sideValues = null; return D; };
    s.apply(withV(D1, .86), { color: () => '#ff8000', muscles: true });
    let c = col(), full = 0, edge = 0, wrongHue = 0;
    for (let v = 0; v < d.nv; v++) { const a = c[v * 4 + 3]; if (!a) continue; if (a >= 250) full++; else edge++; if (Math.abs(c[v * 4] - 255) > 2 || Math.abs(c[v * 4 + 1] - 128) > 2 || c[v * 4 + 2] > 2) wrongHue++; }
    assert(full > 100, `зоны закрашены (${full})`);
    assert(edge > full * .15, `у зон есть мягкий край: ${edge} вершин с частичной плотностью при ${full} полных`);
    assert.equal(wrongHue, 0, 'оттенок на краю тот же — серого шва нет');
    /* плотность по участию: слабое — полупрозрачно, сильное — плотно */
    const D0 = data(0), weak = Math.max(...Object.values(D0.values || {}).filter(x => x > 0));
    s.apply(withV(data(0), .3), { color: () => '#ffe0a0', muscles: true });
    let mxWeak = 0; c = col(); for (let v = 0; v < d.nv; v++) mxWeak = Math.max(mxWeak, c[v * 4 + 3]);
    s.apply(withV(data(0), .86), { color: () => '#ff8000', muscles: true });
    let mxStrong = 0; c = col(); for (let v = 0; v < d.nv; v++) mxStrong = Math.max(mxStrong, c[v * 4 + 3]);
    assert(mxWeak > 100 && mxWeak < 165, `слабое участие — полупрозрачный оттенок (${mxWeak} из 255)`);
    assert(mxStrong >= 250, `сильное участие — плотный цвет (${mxStrong})`);
    assert(weak > 0);
    /* мышцы выключены — чистая кожа */
    s.apply(D0, { color: () => '#ff8000', muscles: false }); c = col(); let off = 0; for (let v = 0; v < d.nv; v++) if (c[v * 4 + 3]) off++; assert.equal(off, 0);
    s.dispose && s.dispose();
  } finally { globalThis.AnnySkin = prev; globalThis.Skeleton = prevSk; globalThis.mannequinRegionOf = prevR; }
});
