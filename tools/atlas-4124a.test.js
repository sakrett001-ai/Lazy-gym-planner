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

/* точки рамки по фазам (как scene.includeBounds в main.mjs): held — тело и снаряд, rest — остальная сцена (рама тренажёра) */
async function motionFrame(id, steps = 12) {
  const O = await import('../src/volume/orbit.mjs'), S = await import('../src/volume/scene.mjs');
  const anim = model.EX.find(ex => ex.id === id).anim, view = S.createCatalogScene(catalogVolumeData(anim, 0, 0)), opts = { settings: view.settings || S.CAMERA_SETTINGS };
  const c = O.frameCollector(opts.settings, opts), held = [], rest = [], keys = [];
  for (let i = 0; i <= steps; i++) {
    const d = catalogVolumeData(anim, i / steps, 0);
    view.apply(d, { color: muscleColor }, { shape: true });
    view.includeBounds(undefined, (x, y, z) => { c.add(x, y, z); held.push([x, y, z]); }, 'held', (x, y, z) => { c.extend(x, y, z); rest.push([x, y, z]); });
    for (const [k, r] of [['head', .12], ['gripL', .08], ['gripR', .08], ['toeL', .05], ['toeR', .05], ['heelL', .05], ['heelR', .05], ['ballL', .05], ['ballR', .05]]) { const p = d.pose[k]; if (p) keys.push([p[0] / 100, (186 - p[1]) / 100, p[2] / 100, r]); }
  }
  view.dispose();
  return { O, S, opts, frame: c.data(), held, rest, keys, settings: opts.settings };
}
const inFrame = q => q[2] > 0 && Math.abs(q[0]) <= 1 && Math.abs(q[1]) <= 1;

/* 3. Тимур 23: кадр разбора — по телу и снаряду (как на экране тренировки); свободной камерой можно отдалить до всего тренажёра */
test('analysis view: a free camera frames the body and what the hands hold; zoomed out to the limit the whole machine is in frame at any preset', async () => {
  const { JSDOM: D } = require('jsdom'), dom = new D('<body></body>'); globalThis.window = dom.window; globalThis.document = dom.window.document;
  try {
    for (const id of ['legpresshigh', 'legcurl', 'cablefly', 'latpull', 'smithsquat', 'pecdeck', 'lpcalf']) {
      const { O, opts, frame, held, rest } = await motionFrame(id);
      assert(rest.length > 0, `${id}: the machine frame is outside the frame of the body`);
      assert(frame.all.every((v, i) => i < 3 ? v <= frame.box[i] : v >= frame.box[i]), `${id}: the scene box holds the body box`);
      for (const cam of Object.keys(opts.settings)) for (const aspect of [1.15, 1.87, 2.2]) {
        const v = O.presetView(frame, cam, aspect, opts), lim = O.viewLimits(frame, v, aspect, opts);
        for (const p of held) assert(inFrame(O.projectPoint(frame, v, aspect, p, opts)), `${id}/${cam}/${aspect}: the body and the held equipment are in the preset frame`);
        const z = { ...v, zoom: lim.zMin };
        assert(lim.zMin < 1, `${id}/${cam}: one can zoom out`);
        for (const p of rest) assert(inFrame(O.projectPoint(frame, z, aspect, p, opts)), `${id}/${cam}/${aspect}: zoomed out to ×${lim.zMin.toFixed(2)} — the whole machine is in frame`);
        /* отдаление — отъезд камеры: тот же угол обзора, камера дальше; под пол не уходит */
        const pz = O.cameraPose(frame, z, aspect, opts), p1 = O.cameraPose(frame, v, aspect, opts);
        assert(Math.abs(pz.zoom - 1) < 1e-12 && Math.hypot(...pz.position.map((x, i) => x - p1.position[i])) > .1, `${id}/${cam}: zooming out moves the camera back`);
      }
    }
    /* отдаление ниже горизонта: камера не уходит под пол (допуск 2 см — как в orbit.test.js: высота камеры считается без cos наклона у сдвига) */
    const { O, opts, frame } = await motionFrame('legpresshigh');
    let v = { ...O.presetView(frame, 'side', 1.6, opts), pitch: -8 * Math.PI / 180 };
    for (let i = 0; i < 12; i++) v = O.zoomView(v, .8, .3, -.2, 1.6, O.viewLimits(frame, v, 1.6, opts));
    const pose = O.cameraPose(frame, v, 1.6, opts);
    assert(v.zoom < .5 && pose.position[1] >= O.FLOOR_CLEAR - .02, `zoomed out to ×${v.zoom.toFixed(2)} below the horizon the camera stays above the floor (${pose.position[1].toFixed(2)} m)`);
  } finally { delete globalThis.window; delete globalThis.document; dom.window.close(); }
});
test('analysis view: the free camera in the figure frames the body by default; fit "all" keeps the old whole-scene frame', async () => {
  const r = await runtime(), figures = [];
  try {
    const R = model.EX.find(ex => ex.id === 'legpresshigh').anim.catalogRig(0), pts = ['head', 'hip', 'handL', 'handR', 'knL', 'toeL', 'toeR'].map(k => [R[k][0] / 100, (186 - R[k][1]) / 100, R[k][2] / 100]);
    const span = f => { const q = pts.map(p => f.projectWorld(p)), s = a => Math.max(...a) - Math.min(...a); assert(q.every(inFrame)); return Math.max(s(q.map(v => v[0])), s(q.map(v => v[1]))); };
    const held = r.create(r.options('legpresshigh', 'side', { interactive: true, t: 0 })); figures.push(held);
    const all = r.create(r.options('legpresshigh', 'side', { interactive: true, fit: 'all', t: 0 })); figures.push(all);
    assert(span(held) > span(all) * 1.3, `the person is larger in the analysis frame (${span(all).toFixed(2)} → ${span(held).toFixed(2)})`);
  } finally { for (const f of figures) f.dispose(); r.dom.window.close(); }
});

/* 2. Андрей Викторович 3: на низком экране подхода кнопки поверх сцены закрывали стопы, рукояти и голову — кадр их обходит */
test('workout frame: feet, hands and head clear the buttons over the stage; without buttons over the picture the preset is unchanged', async () => {
  const { JSDOM: D } = require('jsdom'), dom = new D('<body></body>'); globalThis.window = dom.window; globalThis.document = dom.window.document;
  try {
    /* экран подхода 390 × 700: рисунок 332 × 178 px, кнопки (px от левого верхнего угла рисунка): подпись ракурса, вид фигуры,
       «Пауза», «Разобрать технику» — в долях половины кадра, с запасом 4 px, как в main.mjs */
    const W = 332, H = 178, px = ([l, t, w, h]) => [(l - 4) / W * 2 - 1, 1 - (t + h + 4) / H * 2, (l + w + 4) / W * 2 - 1, 1 - (t - 4) / H * 2].map(v => Math.max(-1, Math.min(1, v)));
    const rects = [[3, 10, 36, 18], [132, 4, 205, 46], [-4, 129, 44, 44], [292, 129, 44, 44]].map(px), aspect = W / H;
    const clear = (O, frame, v, keys, opts) => {
      const n = { out: 0, under: 0 };
      for (const k of keys) { const q = O.projectPoint(frame, v, aspect, k, opts); if (!inFrame(q)) { n.out++; continue; } if (rects.some(r => q[0] > r[0] && q[0] < r[2] && q[1] > r[1] && q[1] < r[3])) n.under++; }
      return n;
    };
    let before = 0;
    for (const id of ['legpress', 'legcurl', 'cablefly']) {
      const { O, opts, frame, keys, held } = await motionFrame(id);
      for (const cam of Object.keys(opts.settings)) {
        const v = O.presetView(frame, cam, aspect, opts), w = O.clearView(frame, v, aspect, keys, rects, opts);
        before += clear(O, frame, v, keys, opts).under;
        const n = clear(O, frame, w, keys, opts);
        assert(!n.out && !n.under, `${id}/${cam}: feet, hands and head are in frame and clear of the buttons (${JSON.stringify(n)})`);
        assert(w.zoom >= O.CLEAR_MIN - 1e-9 && w.zoom <= 1, `${id}/${cam}: zoomed out at most to ×${O.CLEAR_MIN}`);
        for (const p of held) assert(inFrame(O.projectPoint(frame, w, aspect, p, opts)), `${id}/${cam}: the whole body stays in frame`);
        assert.equal(O.clearView(frame, v, aspect, keys, [], opts), v, `${id}/${cam}: without buttons over the picture — the same preset`);
      }
    }
    assert(before > 0, 'before the fix the buttons covered key points');
  } finally { delete globalThis.window; delete globalThis.document; dom.window.close(); }
});

/* 4. Андрей Викторович 6: «Сзади» у жима ногами — сверху за головой; колени не за головой */
test('leg press «Back» looks over the head: knees and feet are not hidden by the head; other exercises keep their presets', async () => {
  const { JSDOM: D } = require('jsdom'), dom = new D('<body></body>'); globalThis.window = dom.window; globalThis.document = dom.window.document;
  try {
    const S = await import('../src/volume/scene.mjs'), THREE = await import('three');
    for (const id of ['legpress', 'legpresshigh', 'legpresslow', 'lpcalf']) {
      const anim = model.EX.find(ex => ex.id === id).anim, d0 = catalogVolumeData(anim, 0, 0), view = S.createCatalogScene(d0);
      assert.deepEqual(view.settings.back, [180, -35], `${id}: «Back» is tilted 35° down`);
      for (const k of ['above', 'angle', 'side', 'front']) assert.deepEqual(view.settings[k], S.CAMERA_SETTINGS[k], `${id}: ${k} as before`);
      /* в ракурсе «Сзади» колени и стопы — не за головой (по экрану дальше её радиуса) во всех фазах */
      const cam = view.cameras.back;
      for (const t of [0, .5, 1]) {
        const R = catalogVolumeData(anim, t, 0).pose, scr = p => new THREE.Vector3(p[0] / 100, (186 - p[1]) / 100, p[2] / 100).applyMatrix4(cam.matrixWorldInverse), h = scr(R.head);
        for (const k of ['knL', 'knR', 'toeL', 'toeR']) { const q = scr(R[k]); assert(Math.hypot(q.x - h.x, q.y - h.y) > .14, `${id} t=${t}: ${k} is not behind the head`); }
      }
      view.dispose();
    }
    /* без views — прежние предустановки */
    const view = S.createCatalogScene(catalogVolumeData(model.EX.find(ex => ex.id === 'squat').anim, 0, 0));
    assert.equal(view.settings, S.CAMERA_SETTINGS); view.dispose();
    assert.deepEqual(S.cameraSettings(0, null, { back: -35 }).back, [180, -35]);
    assert.equal(S.cameraSettings(0, null, null), S.CAMERA_SETTINGS);
  } finally { delete globalThis.window; delete globalThis.document; dom.window.close(); }
});

/* 5. Майк 5: тяга гантели одной рукой (и разгибание в наклоне) — опорные колено и голень лежат на скамье */
test('one-arm row and kickback: the supporting knee and the whole shin lie on the bench pad; the foot hangs past its end', () => {
  for (const id of ['dbrow', 'kickback']) {
    const anim = model.EX.find(ex => ex.id === id).anim;
    for (let i = 0; i <= 8; i++) {
      const R = anim.catalogRig(i / 8), pad = R.props.find(p => p.id === 'bench:pad'), y = p => 186 - p[1];
      assert(pad, `${id}: bench pad in the scene`);
      const top = 186 - pad.c[1] + pad.size[1] / 2, z0 = pad.c[2] - pad.size[2] / 2, z1 = pad.c[2] + pad.size[2] / 2;
      assert(Math.abs(top - 44) < .01, `${id}: bench top 44 cm`);
      for (const k of ['knR', 'anR']) {
        assert(R[k][2] > z0 + 1 && R[k][2] < z1, `${id} t=${i / 8}: ${k} over the pad (z ${R[k][2].toFixed(1)} in ${z0}…${z1})`);
        assert(y(R[k]) > top + 3 && y(R[k]) < top + 6.5, `${id} t=${i / 8}: ${k} ${(y(R[k]) - top).toFixed(1)} cm above the pad — the shin lies on it`);
      }
      assert(R.toeR[2] < z0, `${id}: the foot hangs past the end of the bench`);
      /* бедро почти вертикально: колено под тазобедренным суставом */
      assert(Math.hypot(R.knR[0] - R.hipR[0], R.knR[2] - R.hipR[2]) < 3, `${id}: the knee under the hip`);
      assert(R.contacts.some(c => c.body === 'shinR' && c.prop === 'bench:pad'), `${id}: the shin contact is declared`);
    }
  }
});
