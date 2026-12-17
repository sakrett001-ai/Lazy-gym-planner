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
