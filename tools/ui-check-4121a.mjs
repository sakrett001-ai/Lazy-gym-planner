/* Проверки выпуска 4.121, часть А «Генератор: состав тренировки» в браузере (план qa-plan-4.118.md, раздел 4.121; замечания
   тренера-методиста Игоря четвёртого прогона: 2, 3, 5, 6). Подбор без браузера — tools/generator-4121.test.js; здесь — то, что
   видит человек на телефоне: карточки «Ноги» новичку, «Жим» опытного, список «Заменить» у ягодичного моста, круговая в зале.
   Вызывается из tools/ui-check.mjs: run({browser, open, check, fakeFigures, file, errors}). */
const tick = ms => new Promise(r => setTimeout(r, ms));

export default async function run({ open, check }) {
  const p = await open(390, 844);
  /* план на странице: id карточек по порядку */
  const cards = () => p.evaluate(() => [...document.querySelectorAll('.card[data-ex]')].map(c => c.dataset.ex));
  const set = o => p.evaluate(o => { S.place = 'gym'; ensurePlaces(S); Object.assign(S, { mode: 'single', format: 'classic', fold: null, focus: null, protect: [], health: [], swaps: {} }, o); swaps = S.swaps; regen(); }, o);

  /* ---------- п.1: «Ноги» новичку в зале — жим ногами, наклон, выпад и тренажёры (Игорь 2) ---------- */
  await set({ level: 'beg', goal: 'cut', groups: ['quads', 'adductors', 'hams', 'glutes', 'calves'], dur: null, count: 6, seed: 7 });
  {
    const ids = await cards();
    const kinds = await p.evaluate(ids => ids.map(id => [KIND_TEST.squat(EXI[id]), KIND_TEST.hingeB(EXI[id]), KIND_TEST.lunge(EXI[id])]), ids);
    check(kinds.some(k => k[0]) && kinds.some(k => k[1]) && kinds.some(k => k[2]), `«Ноги» новичку в зале: присед или жим ногами, наклон и выпад в карточках (${ids.join(' ')})`);
  }

  /* ---------- п.2: «Жим» опытного — махи в стороны и разгибание рук на трицепс (Игорь 3) ---------- */
  await set({ level: 'adv', goal: 'mass', groups: ['chest', 'shoulders', 'triceps'], dur: 'long', seed: 7 });
  {
    const ids = await cards();
    const ok = await p.evaluate(ids => [ids.some(id => KIND_TEST.side(EXI[id])), ids.some(id => KIND_TEST.triIso(EXI[id]))], ids);
    check(ok[0] && ok[1], `«Жим» опытного, 60+ мин: махи в стороны и разгибание рук в карточках (${ids.join(' ')})`);
  }
  await set({ level: 'adv', goal: 'mass', groups: ['back', 'biceps', 'forearms'], dur: 'long', seed: 7 });
  {
    const ids = await cards();
    check(await p.evaluate(ids => ids.some(id => KIND_TEST.rear(EXI[id])), ids), `«Тяга» опытного: упражнение на заднюю дельту в карточках (${ids.join(' ')})`);
  }

  /* ---------- п.3: «Заменить» у ягодичного моста — сначала мосты, отведение ноги назад ниже (Игорь 5) ---------- */
  await set({ level: 'mid', goal: 'mass', groups: ['glutes'], dur: null, count: 3, seed: 7 });
  {
    let ids = await cards();
    if (!ids.includes('hipthrust')) { await p.evaluate(() => { swapSet(plan.items[0].slot, 'hipthrust'); regen(); planUndo = null; }); ids = await cards(); }
    const btn = await p.evaluate(() => { const c = [...document.querySelectorAll('.card[data-ex]')].find(c => c.dataset.ex === 'hipthrust'); const b = c && c.querySelector('[data-swap]'); return b ? '#' + (b.id || (b.id = 'sw-btn-4121')) : null; });
    check(!!btn, `в плане «Ягодицы» есть ягодичный мост со штангой и кнопка «Заменить» (${ids.join(' ')})`);
    if (btn) {
      await p.click(btn); await tick(250);
      const list = await p.evaluate(b => { const box = document.getElementById(document.querySelector(b).getAttribute('aria-controls')); return [...box.querySelectorAll('[data-swap-to]')].map(x => x.getAttribute('data-swap-to')); }, btn);
      const bridges = ['bridge', 'bandbridge', 'glutebridge1'], kick = list.findIndex(id => /kickback|glutekick/.test(id));
      check(list.slice(0, 3).every(id => bridges.includes(id)) && (kick < 0 || kick >= 3), `«Заменить» у моста: первыми — мосты, отведение ноги назад ниже или нет (${list.join(' ')})`);
    }
  }

  /* ---------- п.4: круговая тренированного в зале — без гири и ленты (Игорь 6) ---------- */
  await set({ format: 'circuit', level: 'mid', goal: 'mass', groups: ['chest', 'shoulders', 'triceps'], dur: 'mid', seed: 7 });
  {
    const ids = await cards();
    check(ids.length > 0 && !ids.some(id => /^kb|^band/.test(id)), `круговая «Жим» в зале у тренированного — без гири и ленты (${ids.join(' ')})`);
  }
  await p.close();
}
