'use strict';
/* Двойное касание при смене экрана (src/js/00b-tap-guard.js, 4.114: Артём 1, 2, 5, 6, 8, 14 и перепроверка 4). Здесь — правило
   без страницы: какое касание не считается. В браузере (касания, замедление процессора ×4, клавиатура) —
   tools/ui-check-4114.mjs. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ctx = vm.createContext({ setTimeout, clearTimeout, Math });
vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/00b-tap-guard.js'), 'utf8') + '\n;globalThis.__t={tapBlocked,TapGuard,TAP_GUARD,TAP_R,afterPaint};', ctx);
const { tapBlocked, TapGuard, TAP_GUARD, TAP_R, afterPaint } = ctx.__t;
const A = { id: 'done' }, B = { id: 'pause' };

test('a second tap in the same place on what slid under the finger is ignored until the guard after the repaint ends', () => {
  const z = { x: 195, y: 700, el: A, until: Infinity, strict: false, moved: true };
  assert.equal(tapBlocked(z, { x: 200, y: 705, el: B, t: 10 }), true, 'before the repaint: blocked');
  z.until = 1000 + TAP_GUARD;
  assert.equal(tapBlocked(z, { x: 200, y: 705, el: B, t: 1000 + TAP_GUARD - 1 }), true, 'within the guard after the repaint: blocked');
  assert.equal(tapBlocked(z, { x: 200, y: 705, el: B, t: 1000 + TAP_GUARD + 1 }), false, 'after the guard: counted');
  assert.equal(tapBlocked(z, { x: 195 + TAP_R + 5, y: 700, el: B, t: 1001 }), false, 'another place on the screen: counted');
  assert.equal(tapBlocked(z, { x: 200, y: 705, el: A, t: 1001 }), false, '«Заменить» again — the same button counts');
  /* экран не сказал, что сменился: касания не фильтруются (✓ подходов в таблице подряд) */
  z.moved = false;
  assert.equal(tapBlocked(z, { x: 200, y: 705, el: B, t: 1001 }), false, 'no mark: a neighbouring button counts');
  assert.ok(TAP_R < 46, 'the ✓ of the next row in the card table (46 px below) is not «the same place»');
});

test('the same button without a screen change works as before (+15 s twice); with a marked screen change it is ignored too', () => {
  const z = { x: 300, y: 400, el: A, until: 2000, strict: false, moved: false };
  assert.equal(tapBlocked(z, { x: 300, y: 400, el: A, t: 1500 }), false, 'same button, no mark: counted');
  z.strict = true;
  assert.equal(tapBlocked(z, { x: 300, y: 400, el: A, t: 1500 }), true, '«Пропустить» on the next exercise: blocked');
  assert.equal(tapBlocked(null, { x: 300, y: 400, el: A, t: 1500 }), false, 'no previous tap: counted');
});

test('without a page the guard is inert; afterPaint falls back to a timer', async () => {
  assert.equal(typeof TapGuard.mark, 'function');
  assert.doesNotThrow(() => TapGuard.mark());
  const t0 = Date.now(); await new Promise(r => afterPaint(r, 30));
  assert.ok(Date.now() - t0 >= 25, 'no requestAnimationFrame — after the fallback timer');
});
