/* Проверки выпуска 4.124, часть А «Атлас: кадр» в браузере (настоящая объёмная графика, программный WebGL; замечания анатома
   Андрея Викторовича 3 и 6 и Тимура 23 — отчёты не сохранились, описание из задания координатора). Математика и сцена без
   браузера — tools/atlas-4124a.test.js; здесь — то, что видно на телефоне:
   · экран подхода, низкий экран 390 × 700 (и 390 × 844): стопы на платформе жима ногами и под валиком сгибания ног, кисти с
     рукоятями кроссовера и голова — в кадре и мимо кнопок поверх сцены («Анатомия · Скелет · Манекен», «Пауза», «Разобрать
     технику», подпись ракурса) во всех фазах и ракурсах; на высоком экране кнопки рисунок не задевают — кадр прежний (×1);
   · разбор: кадр по телу и снаряду — в жиме ногами «Сбоку» человек крупнее, чем в кадре по всей сцене; отдалить можно до
     всего тренажёра (углы рамы в кадре);
   · «Сзади» у жима ногами — сверху за головой (наклон 35°).
   Вызывается из tools/ui-check.mjs: run({browser, check, file, errors}). */
const tick = ms => new Promise(r => setTimeout(r, ms));

/* в странице: ключевые точки по 41 фазе — за кадром и под кнопками (точка — центр сустава) */
const KEYS = () => {
  const F = workout.motion, rig = F.it.ex.anim.catalogRig, R0 = document.querySelector('#wv-stage .volume-figure').getBoundingClientRect();
  const over = [...document.querySelectorAll('.wv-stage-wrap > :not(#wv-stage)')].flatMap(e => e.classList.contains('wv-figure-tools') ? [...e.children] : [e])
    .map(e => e.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0 && r.right > R0.left + 6 && r.left < R0.right - 6 && r.bottom > R0.top + 6 && r.top < R0.bottom - 6);
  const keys = ['toeL', 'toeR', 'heelL', 'heelR', 'ballL', 'ballR', 'gripL', 'gripR', 'handleL', 'handleR', 'head'], out = {};
  for (const cam of F.it.ex.anim.catalogCameras) {
    F.f.setCamera(cam, { instant: true });
    let outside = 0, under = 0;
    for (let i = 0; i <= 40; i++) {
      const R = rig(i / 40);
      for (const k of keys) {
        if (!R[k]) continue;
        const q = F.f.projectWorld([R[k][0] / 100, (186 - R[k][1]) / 100, R[k][2] / 100]);
        if (Math.abs(q[0]) > 1 || Math.abs(q[1]) > 1 || q[2] <= 0) { outside++; continue; }
        const x = R0.left + (q[0] + 1) / 2 * R0.width, y = R0.top + (1 - q[1]) / 2 * R0.height;
        if (over.some(r => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)) under++;
      }
    }
    out[cam] = { outside, under, zoom: +F.f.cameraState().zoom.toFixed(2) };
  }
  return { out, over: over.length };
};

export default async function run({ browser, check, file, errors }) {
  /* ---------- экран подхода: низкий и высокий экран телефона ---------- */
  for (const [w, h] of [[390, 700], [390, 844]]) {
    const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const p = await c.newPage(); p.on('pageerror', e => errors.push(String(e)));
    try {
      await p.goto('file://' + file); await p.waitForFunction(() => window.GymVolume, null, { timeout: 60000 });
      for (const id of ['legpress', 'legcurl', 'cablefly']) {
        await p.evaluate(id => { try { closeWorkout(); } catch (e) {} motionPrefs.view = 'mannequin'; S.mode = 'custom'; S.customs = [{ id: 'k4', name: 'Кадр', items: [{ id }] }]; S.custom = 'k4'; ensureCustoms(S); openCustom('k4'); regen(); startWorkout(id); workout.motion.paused = true; }, id);
        await p.waitForFunction(id => document.querySelector('#wv-stage .volume-figure')?.dataset.orbit === '' && workout?.motion?.it.ex.id === id, id, { timeout: 120000 });
        const r = await p.evaluate(KEYS), bad = Object.entries(r.out).filter(([, o]) => o.outside || o.under);
        if (h === 700) check(r.over > 0 && !bad.length, `экран подхода ${w} × ${h}, ${id}: стопы, кисти с рукоятями и голова в кадре и мимо кнопок поверх сцены во всех фазах и ракурсах (${bad.map(([k, o]) => `${k}: за кадром ${o.outside}, под кнопкой ${o.under}`).join('; ') || 'кнопок над рисунком ' + r.over})`);
        else check(!bad.length && Object.values(r.out).every(o => o.zoom === 1), `экран подхода ${w} × ${h}, ${id}: кнопки рисунок не задевают — кадр прежний, всё в кадре (${JSON.stringify(r.out)})`);
      }
      await p.evaluate(() => closeWorkout());
    } finally { await c.close(); }
  }

  /* ---------- разбор: кадр по телу и снаряду, отдаление до всего тренажёра, «Сзади» у жима ногами ---------- */
  {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const p = await c.newPage(); p.on('pageerror', e => errors.push(String(e)));
    try {
      await p.goto('file://' + file); await p.waitForFunction(() => window.GymVolume, null, { timeout: 60000 });
      await p.evaluate(() => { motionPrefs.view = 'mannequin'; motionPrefs.dual = false; motionPrefs.views = { legpresshigh: 'side' }; openMotionItem(previewItem('legpresshigh')); detailMotion.paused = true; });
      await p.waitForFunction(() => document.querySelector('#mv-stage .volume-figure')?.dataset.orbit === '' && detailMotion?.it.ex.id === 'legpresshigh', null, { timeout: 120000 });
      /* та же сцена с кадром по всей сцене (fit:'all' — как разбор до 4.124) — рядом, того же размера */
      const span = await p.evaluate(async () => {
        const F = detailMotion, stage = document.querySelector('#mv-stage .volume-figure'), box = stage.getBoundingClientRect();
        const twin = createMotionFigure(F.it.ex.anim, { has: F.it.has, ratio: 1.15, t: 0, label: 'all', camera: 'side', interactive: true, fit: 'all' });
        twin.svg.style.cssText = `position:fixed;left:0;top:0;width:${box.width}px;height:${box.height}px`; document.body.append(twin.svg);
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const R = F.it.ex.anim.catalogRig(0), pts = ['head', 'hip', 'handL', 'handR', 'knL', 'toeL', 'toeR'].map(k => [R[k][0] / 100, (186 - R[k][1]) / 100, R[k][2] / 100]);
        const size = f => { const q = pts.map(p => f.projectWorld(p)), s = a => Math.max(...a) - Math.min(...a); return { span: Math.max(s(q.map(v => v[0])), s(q.map(v => v[1]))), inside: q.every(v => Math.abs(v[0]) <= 1 && Math.abs(v[1]) <= 1) }; };
        const held = size(F.f), all = size(twin); twin.dispose(); twin.svg.remove();
        return { held, all };
      });
      check(span.held.inside && span.held.span > span.all.span * 1.3, `разбор: кадр по телу и снаряду — в жиме ногами «Сбоку» человек крупнее, чем в кадре по всей сцене (${span.all.span.toFixed(2)} → ${span.held.span.toFixed(2)} кадра), и в кадре`);
      /* отдаление клавишей «−» до предела: углы рамы тренажёра (неподвижные детали) в кадре */
      await p.evaluate(() => document.querySelector('#mv-stage .volume-figure').focus());
      for (let i = 0; i < 14; i++) await p.keyboard.press('-');
      await p.waitForFunction(() => !detailMotion.f.cameraState().moving, null, { timeout: 20000 });
      const far = await p.evaluate(() => {
        const F = detailMotion, R = F.it.ex.anim.catalogRig(0), st = F.f.cameraState(), pts = [];
        for (const s of R.props) for (const k of ['a', 'b', 'c']) if (Array.isArray(s[k]) && s[k].length === 3) pts.push([s[k][0] / 100, (186 - s[k][1]) / 100, s[k][2] / 100]);
        const q = pts.map(p => F.f.projectWorld(p));
        return { zoom: st.zoom, n: pts.length, out: q.filter(v => Math.abs(v[0]) > 1 || Math.abs(v[1]) > 1 || v[2] <= 0).length };
      });
      check(far.zoom < 1 && far.n > 20 && !far.out, `разбор: отдаление до предела (×${far.zoom.toFixed(2)}) — весь тренажёр в кадре (${far.n - far.out} из ${far.n} узлов деталей)`);
      /* «Сзади» у жима ногами — сверху за головой */
      await p.evaluate(() => { closeMotion(); motionPrefs.views = { legpress: 'back' }; openMotionItem(previewItem('legpress')); detailMotion.paused = true; });
      await p.waitForFunction(() => document.querySelector('#mv-stage .volume-figure')?.dataset.orbit === '' && detailMotion?.it.ex.id === 'legpress', null, { timeout: 120000 });
      const back = await p.evaluate(() => ({ cam: detailMotion.f.camera, pitch: detailMotion.f.cameraState().pitch * 180 / Math.PI, label: $('#mv-view').textContent }));
      check(back.cam === 'back' && Math.abs(back.pitch - 35) < .5 && back.label === 'Сзади', `жим ногами «Сзади»: камера сверху за головой (наклон ${back.pitch.toFixed(1)}°, «${back.label}»)`);
      await p.evaluate(() => closeMotion());
    } finally { await c.close(); }
  }
}
