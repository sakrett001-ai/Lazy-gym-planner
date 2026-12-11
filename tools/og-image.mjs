/* Картинка предпросмотра ссылки на сайт (Open Graph, 1200 × 630): src/og-image.png. Её показывают мессенджеры и соцсети
   при отправке адреса сайта и ссылки на план; build.js копирует её в dist/ и пишет в <head> (og:image, twitter:image).
   Картинка собрана в 4.111 (значок с котом, надпись, три фигуры «Манекен»), в 4.123 перекрашены значок и «Gym».
   4.127 (Кира, идея; Тимур Н13): на первой, самой крупной фигуре — отжимания — горели красные метки пиковой нагрузки на
   запястьях: в превью это читается как «опасно» и «травма». Этот сценарий перерисовывает левую панель (отжимания) тем же
   рендерером, что разбор упражнения в приложении: вид «Манекен», ракурс «Сбоку», 88 % повторения (подъём, руки почти
   прямые — как было), метки нагрузки выключены; панель вставляется на прежнее место (30, 186)–(570, 600) со скруглением 20.
   Значок, надпись, приседания с гантелью и махи гирей — как были (меток на них нет).
     npm run build && node tools/og-image.mjs   — переписать src/og-image.png
   Проверка — tools/links-4127b.test.js (в панелях нет красных меток). */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const file = path.join(root, 'dist/lazy-gym-planner-offline-ru.html'), out = path.join(root, 'src/og-image.png');
if (!fs.existsSync(file)) { console.error('Нет собранного файла — сначала npm run build'); process.exit(2); }
const PANEL = { x: 30, y: 186, w: 540, h: 414, r: 20 }, PHASE = 880, ZOOM = 1.12, CX = 0.47, CY = 0.62;
/* PNG с палитрой 256 цветов (как прежняя картинка: лёгкая, и её читает проверка tools/look-4123a.test.js): палитра — медианным
   сечением по гистограмме 5 бит на канал, пиксели — к ближайшему цвету с рассеиванием ошибки (Флойд — Стейнберг: без полос на
   тёмных переходах фона) */
function palettePng(w, h, rgba) {
  /* самые частые цвета (фон, синий значка, «Gym») — в палитре точно: ровные поля остаются своего цвета (проверка — ±3) */
  const exact = new Map();
  for (let i = 0; i < rgba.length; i += 4) { const k = rgba[i] << 16 | rgba[i + 1] << 8 | rgba[i + 2]; exact.set(k, (exact.get(k) || 0) + 1); }
  const keep = [...exact].sort((u, v) => v[1] - u[1]).slice(0, 32).map(([k]) => [k >> 16 & 255, k >> 8 & 255, k & 255]), kept = new Set(keep.map(c => c.join()));
  const q = v => v >> 3, hist = new Map();
  for (let i = 0; i < rgba.length; i += 4) { if (kept.has(`${rgba[i]},${rgba[i + 1]},${rgba[i + 2]}`)) continue; const k = q(rgba[i]) << 10 | q(rgba[i + 1]) << 5 | q(rgba[i + 2]); let e = hist.get(k); if (!e) hist.set(k, e = [0, 0, 0, 0]); e[0] += rgba[i]; e[1] += rgba[i + 1]; e[2] += rgba[i + 2]; e[3]++; }
  const cols = [...hist].map(([k, e]) => [k >> 10 & 31, k >> 5 & 31, k & 31, e[3], e]);
  let boxes = [cols];
  while (boxes.length < 256 - keep.length) {
    let bi = -1, bd = 0, ax = 0;
    boxes.forEach((b, i) => { if (b.length < 2) return; for (let c = 0; c < 3; c++) { let lo = 31, hi = 0; for (const x of b) { if (x[c] < lo) lo = x[c]; if (x[c] > hi) hi = x[c]; } if (hi - lo > bd) { bd = hi - lo; bi = i; ax = c; } } });
    if (bi < 0) break;
    const b = boxes[bi].sort((u, v) => u[ax] - v[ax]), tot = b.reduce((s, x) => s + x[3], 0);
    let acc = 0, cut = 1; for (; cut < b.length - 1; cut++) { acc += b[cut - 1][3]; if (acc >= tot / 2) break; }
    boxes.splice(bi, 1, b.slice(0, cut), b.slice(cut));
  }
  const pal = keep.concat(boxes.filter(b => b.length).map(b => { const n = b.reduce((s, x) => s + x[3], 0); return [0, 1, 2].map(c => Math.min(255, Math.round(b.reduce((s, x) => s + x[4][c], 0) / n))); }));
  const near = new Map(), pick = (r, g, b) => { const k = (r >> 2) << 12 | (g >> 2) << 6 | (b >> 2); let v = near.get(k); if (v === undefined) { let bd = Infinity; pal.forEach((p, i) => { const d = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - b) ** 2; if (d < bd) { bd = d; v = i; } }); near.set(k, v); } return v; };
  const err = new Float32Array(w * h * 3), idx = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, c = [0, 1, 2].map(k => Math.max(0, Math.min(255, Math.round(rgba[i * 4 + k] + err[i * 3 + k]))));
    const n = pick(c[0], c[1], c[2]); idx[y * (w + 1) + 1 + x] = n;
    for (let k = 0; k < 3; k++) { const e = c[k] - pal[n][k]; if (x + 1 < w) err[(i + 1) * 3 + k] += e * 7 / 16; if (y + 1 < h) { if (x) err[(i + w - 1) * 3 + k] += e * 3 / 16; err[(i + w) * 3 + k] += e * 5 / 16; if (x + 1 < w) err[(i + w + 1) * 3 + k] += e / 16; } }
  }
  const zlib = require('node:zlib'), chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t, 'ascii'), d]), c = Buffer.alloc(4); c.writeUInt32BE(zlib.crc32(td) >>> 0); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 3;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('PLTE', Buffer.from(pal.flat())), chunk('IDAT', zlib.deflateSync(idx, {level:9})), chunk('IEND', Buffer.alloc(0))]);
}
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 2, colorScheme: 'dark', locale: 'ru-RU' });
  const p = await ctx.newPage();
  await p.goto('file://' + file);
  await p.waitForFunction(() => typeof openMotionItem === 'function' && typeof S === 'object', null, { timeout: 60000 });
  await p.addStyleTag({ content: `#mv-stage,#mv-stage .volume-figure{width:${PANEL.w}px!important;height:${PANEL.h}px!important;max-width:none!important;max-height:none!important;aspect-ratio:auto!important}.mv-canvas{width:${PANEL.w}px!important;height:auto!important;max-width:none!important;aspect-ratio:auto!important}#mv-view,.mv-phase-line{visibility:hidden!important}` });
  await p.evaluate(() => { try { firstRunClose(); } catch (e) {} motionPrefs.view = 'mannequin'; motionPrefs.stress = false; saveMotionPrefs(); openMotionItem(previewItem('pushup')); });
  await p.waitForFunction(() => document.querySelector('#mv-stage canvas') && document.querySelectorAll('#mv-cameras button').length > 0, null, { timeout: 60000 });
  await p.evaluate(() => { [...document.querySelectorAll('#mv-cameras button')].find(b => b.textContent === 'Сбоку').click(); dispatchEvent(new Event('resize')); });
  await p.waitForTimeout(1500);
  await p.evaluate(v => { const r = document.querySelector('#mv-progress'); r.value = String(v); r.dispatchEvent(new Event('input')); }, PHASE);
  await p.waitForTimeout(3000);
  const ok = await p.evaluate(() => figureView() === 'mannequin' && motionPrefs.stress === false && !document.querySelector('#mv-stress-toggle').checked);
  if (!ok) throw new Error('вид «Манекен» без меток не включился');
  const shot = (await p.locator('#mv-stage canvas').screenshot()).toString('base64');
  const base = fs.readFileSync(out).toString('base64');
  /* вставка — на холсте страницы: панель увеличена в ZOOM раз вокруг (CX, CY), как прежний кадр, и скруглена */
  const png = await p.evaluate(async ({ shot, base, P, Z, CX, CY }) => {
    const img = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
    const [b, s] = await Promise.all([img('data:image/png;base64,' + base), img('data:image/png;base64,' + shot)]);
    const cv = document.createElement('canvas'); cv.width = b.width; cv.height = b.height;
    const g = cv.getContext('2d'); g.drawImage(b, 0, 0);
    const cw = s.width / Z, ch = s.height / Z, sx = CX * s.width - cw * CX, sy = CY * s.height - ch * CY;
    g.save(); g.beginPath(); g.roundRect(P.x, P.y, P.w, P.h, P.r); g.clip();
    g.imageSmoothingQuality = 'high'; g.drawImage(s, sx, sy, cw, ch, P.x, P.y, P.w, P.h); g.restore();
    const d = g.getImageData(0, 0, cv.width, cv.height).data; let bin = '';
    for (let i = 0; i < d.length; i += 0x8000) bin += String.fromCharCode.apply(null, d.subarray(i, i + 0x8000));
    return {w:cv.width, h:cv.height, rgba:btoa(bin)};
  }, { shot, base, P: PANEL, Z: ZOOM, CX, CY });
  fs.writeFileSync(out, palettePng(png.w, png.h, Buffer.from(png.rgba, 'base64')));
  console.log(`${path.relative(root, out)}: левая панель перерисована (${Math.round(fs.statSync(out).size / 1024)} КБ)`);
} finally { await browser.close(); }
