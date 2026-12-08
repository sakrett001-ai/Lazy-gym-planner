'use strict';
/* 4.124, часть А (атлас): блины прозрачны, когда закрывают кисть; кадр разбора и экрана тренировки по телу и снаряду,
   отдаление до всего тренажёра; ракурс «Сзади» у жима ногами; опорные колено и голень на скамье в тяге гантели одной рукой. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { JSDOM } = require('jsdom');
const { loadModel } = require('./biomechanics-audit');
const source = fs.readFileSync(path.join(__dirname, '../src/volume/main.mjs'), 'utf8').replace(/^import[^\n]*\n/gm, '').replace('export function createVolumeFigure', 'function createVolumeFigure');
const model = loadModel();
const { catalogVolumeData, muscleColor } = model.get('({catalogVolumeData,muscleColor})');
/* фигура объёмной сцены на заглушке рендерера (как в tools/volume-lifecycle.test.js) */
async function runtime() {
  const THREE = await import('three'), { createCatalogScene, world, CAMERA_SETTINGS } = await import('../src/volume/scene.mjs'), orbit = await import('../src/volume/orbit.mjs'), { attachOrbit } = await import('../src/volume/controls.mjs');
  const dom = new JSDOM('<body></body>'), w = dom.window, counters = {};
  w.WebGL2RenderingContext = function () {};
  w.HTMLCanvasElement.prototype.getContext = function (type) { if (type === '2d') return { drawImage() {} }; return {}; };
  class Renderer {
    constructor({ canvas }) { this.domElement = canvas; this.shadowMap = { enabled: true, autoUpdate: true, needsUpdate: false }; }
    setPixelRatio() {} setSize(a, b) { this.domElement.width = a; this.domElement.height = b; } render(scene, camera) { counters.scene = scene; counters.camera = camera; } dispose() {} forceContextLoss() {}
  }
  vm.runInNewContext(source, { window: w, document: w.document, THREE: { ...THREE, WebGLRenderer: Renderer }, createCatalogScene, world, CAMERA_SETTINGS, ...orbit, attachOrbit, setTimeout });
  const options = (id, camera, extra = {}) => ({ label: id, camera, t: .5, trace: [], vectors: [], color: muscleColor, data: (t, index) => catalogVolumeData(model.EX.find(ex => ex.id === id).anim, t, index, undefined), ...extra });
  return { THREE, dom, w, counters, create: w.GymVolume.create, options, orbit, CAMERA_SETTINGS };
}
const faded = o => /-fade$/.test(Array.isArray(o.material) ? o.material[0].name : o.material.name || '');
const toneOf = o => { for (let p = o.parent; p; p = p.parent) if (p.userData?.tone !== undefined) return p.userData.tone; return undefined; };
const movers = scene => { const out = []; scene.getObjectByName('equipment').traverse(o => { if (o.isMesh) out.push(o); }); return out; };
const statics = scene => scene.getObjectByName('equipment-static').children;
const worldX = (THREE, o) => o.getWorldPosition(new THREE.Vector3()).x;

/* 1. Андрей Викторович 1: «меньший блин штанги и блин рычага тренажёра — прозрачные, кисть видна» */
test('plates in front of the hand fade: the small barbell plate and the plate on a machine lever; the frame and the bar stay solid', async () => {
  const r = await runtime(), figures = [];
  const show = (id, camera, t = .5) => { const f = r.create({ ...r.options(id, camera), t }); figures.push(f); f.at(t, { index: 0 }); return r.counters.scene; };
  try {
    /* жим лёжа «Сбоку» (камера справа от человека, −X): «двадцатка» и «пятёрка» ближнего конца закрывают кулак с грифом —
       обе прозрачные; «пятёрка» меньше порога мелкой детали (2 л), прежде она оставалась плотной */
    let scene = show('bbbench', 'side');
    const bar = movers(scene).filter(o => o.parent?.name?.startsWith('prop-barbell')), plates = bar.filter(o => o.name === 'plate');
    const near = plates.filter(o => worldX(r.THREE, o) < 0), far = plates.filter(o => worldX(r.THREE, o) > 0);
    assert.equal(near.length, 2, 'two plates on the near sleeve');
    const small = near.reduce((a, o) => o.scale.x < a.scale.x ? o : a), box = new r.THREE.Box3().setFromObject(small).getSize(new r.THREE.Vector3());
    assert(box.x * box.y * box.z < .002, 'the 5 kg plate is below the small-part threshold');
    assert(near.every(faded), 'both near plates (20 kg and 5 kg) fade: the fist on the bar is visible');
    assert(far.every(o => !faded(o)), 'plates behind the person stay solid');
    assert(bar.filter(o => o.name !== 'plate').every(o => !faded(o)), 'the bar, sleeves and collars stay solid');
    /* жим лёжа «Сверху под углом» (решение владельца 4.112): стойки закрывают руку — рама остаётся плотной, блины не закрывают кисть */
    scene = show('bbbench', 'above');
    assert(statics(scene).every(o => !faded(o)), 'bench uprights and bench stay solid (an arm is not a reason for the frame)');
    assert(movers(scene).filter(o => o.name === 'plate').every(o => !faded(o)), 'plates beside the hands stay solid');
    /* подъём на носки сидя «Сбоку»: ближний к камере диск на рычаге закрывает кисть на рукояти — прозрачный, дальний — нет;
       рычаг, рукояти, упор и рама тренажёра — плотные */
    scene = show('seatedcalf', 'side');
    const lever = movers(scene).filter(o => o.parent?.name?.includes(':scArm:'));
    const discs = lever.filter(o => /:disc[LR]$/.test(o.parent.name)), nearDisc = discs.filter(o => worldX(r.THREE, o) < 0), farDisc = discs.filter(o => worldX(r.THREE, o) > 0);
    assert(nearDisc.length === 1 && farDisc.length === 1, 'one disc on each side of the lever');
    assert(faded(nearDisc[0]) && !faded(farDisc[0]), 'the near disc fades, the far one stays solid');
    assert(lever.filter(o => !/:disc[LR]$/.test(o.parent.name)).every(o => !faded(o)), 'lever arms, horns, handles and pad stay solid');
    assert(statics(scene).every(o => !faded(o)), 'the machine frame stays solid');
    /* тяга Т-грифа «Под углом»: блины на дальней втулке у самых кистей — прозрачные */
    scene = show('tbarrow', 'angle');
    const tb = movers(scene).filter(o => /:plate\d$/.test(o.parent?.name || ''));
    assert(tb.length === 3 && tb.every(faded), 'T-bar plates in front of the hands fade');
    /* гантель с дисками в ладонях (разгибание из-за головы, «чаша»): диск — снаряд в руках, по кисти не прячется */
    scene = show('ohext', 'side');
    assert(movers(scene).filter(o => toneOf(o) === 'plate').every(o => !faded(o)), 'a cupped dumbbell is not hidden by the hand rule');
  } finally { for (const f of figures) f.dispose(); r.dom.window.close(); }
});
test('plate decisions hold over the whole repetition: the same view looks the same at the top and the bottom', async () => {
  const r = await runtime(); let f;
  try {
    f = r.create({ ...r.options('bbbench', 'side'), t: 0 }); f.at(0, { index: 0 });
    const state = () => movers(r.counters.scene).map(faded);
    const first = state(); f.at(1, { index: 1 }); f.at(.3, { index: 2 }); assert.deepEqual(state(), first, 'no flicker during the repetition');
    f.dispose(); f = r.create({ ...r.options('seatedcalf', 'side'), t: 1 }); f.at(1, { index: 1 });
    const top = state(); f.at(0, { index: 3 }); assert.deepEqual(state(), top, 'seated calf: the disc keeps its look from top to bottom');
  } finally { f?.dispose(); r.dom.window.close(); }
});
