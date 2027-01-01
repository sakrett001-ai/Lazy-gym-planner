/* Проверки 4.132 в браузере: «Заменить» → «Показать все: N» (12c-swap.js: swapRest, swapShowAll) — в карточке плана и на экране
   тренировки. Правила списка без браузера — tools/swap-list.test.js. Вызывается из tools/ui-check.mjs. */
export default async function run({ browser, open, check }) {
  const p = await open(390, 844);
  try {
    await p.click('.card[data-slot="0"] [data-swap]'); await p.waitForTimeout(800);
    const shown = () => p.evaluate(() => [...document.querySelectorAll('.card[data-slot="0"] [data-swap-to]')].filter(b => b.offsetParent).length);
    const few = await shown(), label = await p.textContent('.card[data-slot="0"] [data-swap-all]');
    await p.click('.card[data-slot="0"] [data-swap-all]'); await p.waitForTimeout(800);
    const all = await shown(), r = await p.evaluate(() => ({ focus: !!document.activeElement.closest('.sw-rest'), more: !!document.querySelector('[data-swap-all]'), wide: document.documentElement.scrollWidth > innerWidth }));
    check(few > 0 && few <= 5 && all > few && label === `Показать все: ${all}`, `«Показать все»: коротких ${few}, всего ${all}, на кнопке — «${label}»`);
    check(r.focus && !r.more && !r.wide, `«Показать все»: фокус на первом добавленном, кнопки больше нет, страница не шире экрана (${JSON.stringify(r)})`);
    /* последнее в длинном списке: кнопка «Заменить» давно выше экрана, а «Вернуть» после выбора — на экране */
    const last = p.locator('.card[data-slot="0"] [data-swap-to]').last(), to = await last.getAttribute('data-swap-to');
    await last.scrollIntoViewIfNeeded(); await p.waitForTimeout(800); await last.click(); await p.waitForTimeout(400);
    const d = await p.evaluate(() => { const a = document.activeElement, b = a.getBoundingClientRect(); return { ex: document.querySelector('.card[data-slot="0"]').dataset.ex, undo: a.matches('[data-swap-undo]'), seen: b.top >= 0 && b.bottom <= innerHeight }; });
    check(d.ex === to && d.undo && d.seen, `выбор в конце полного списка: упражнение в плане, «Вернуть» на экране (${to}, ${JSON.stringify(d)})`);

    await p.click('#start-workout'); await p.waitForTimeout(700); await p.click('#wv-swap'); await p.waitForTimeout(700);
    await p.click('#wv-swap-pick [data-swap-all]'); await p.waitForTimeout(800);
    const next = await p.evaluate(() => document.activeElement.dataset.wvSwap || ''); await p.click(`#wv-swap-pick [data-wv-swap="${next}"]`); await p.waitForTimeout(500);
    check(next && await p.evaluate(() => workout.queue[workout.index].it.ex.id) === next, `тренировка: выбранное из полного списка встало на место (${next})`);
  } finally { await p.close(); }
}
