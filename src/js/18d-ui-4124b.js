/* ===================== 4.124, часть Б: вид фигуры одной кнопкой на низком экране подхода ===================== */

/* Переключатель «Анатомия · Скелет · Манекен» на экране подхода (ревью 4.123 Б, вопрос 3 — предложение): в низком окне телефона
   (то же, что у значков «Пауза» и «Разобрать технику», 49-ui-4123b.css: касание, ширина до 700 px, высота до 790 px) три кнопки
   стояли поверх рисунка — у жима ногами над платформой и стопами (снимки 390 × 700 и 390 × 740 — заметки 4.123 Б и 4.124 Б).
   Там вместо трёх — одна кнопка с текущим видом: касание — следующий доступный вид по кругу (Анатомия → Скелет → Манекен →
   Анатомия; без объёмной графики доступен только «Манекен» — кнопка выключена, подсказка та же, что у выключенных). Имя для
   диктора — текущий вид и следующий: «Вид фигуры: Манекен. Следующий — Анатомия» (видимая надпись — в начале имени, WCAG 2.5.3).
   Нажатие передаётся кнопке следующего вида — дальше прежний выбор (14-workout-mode.js: applyWorkoutView, motionPrefs.view
   запоминается). На высоком экране — три кнопки, как было (50-ui-4124b.css). Кнопка обновляется по aria-pressed и disabled
   трёх кнопок (MutationObserver): applyWorkoutView не меняется. */
const WV_CYCLE_ICON = '<svg viewBox="0 0 20 20" aria-hidden="true" class="ui-i"><path d="M4.5 9.5a5.5 5.5 0 0 1 9.6-3.6M15.5 10.5a5.5 5.5 0 0 1-9.6 3.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M14.6 2.8v3.6H11M5.4 17.2v-3.6H9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/* три кнопки вида, нажатая и следующая доступная по кругу */
function wvFigureState() {
  const g = typeof document !== 'undefined' && document.getElementById ? document.getElementById('wv-figure') : null;
  if (!g || !g.querySelectorAll) return null;
  const all = [...g.querySelectorAll('[data-wv-figure]')];
  if (!all.length) return null;
  const i = Math.max(0, all.findIndex(b => b.getAttribute('aria-pressed') === 'true'));
  const next = all.slice(i + 1).concat(all.slice(0, i)).find(b => !b.disabled) || null;
  return { g, all, cur: all[i], next };
}
function wvFigureOnePaint() {
  const st = wvFigureState(); if (!st) return;
  let b = st.g.querySelector('.wv-figure-one');
  if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'wv-figure-one'; b.addEventListener('click', wvFigureOneNext); st.g.appendChild(b); }
  const cur = st.cur.textContent.trim(), next = st.next ? st.next.textContent.trim() : '';
  const html = `<span class="wv-fo-t">${esc(cur)}</span>${WV_CYCLE_ICON}`;
  if (b.innerHTML !== html) b.innerHTML = html;
  const name = next ? 'Вид фигуры: {cur}. Следующий — {next}'.replace('{cur}', cur).replace('{next}', next) : 'Вид фигуры: {cur}'.replace('{cur}', cur);
  if (b.getAttribute('aria-label') !== name) b.setAttribute('aria-label', name);
  const title = next ? 'Следующий вид: {next}'.replace('{next}', next) : (st.all.find(x => x.disabled) || {}).title || '';
  if (b.title !== title) b.title = title;
  if (b.disabled !== !next) b.disabled = !next;
}
function wvFigureOneNext() {
  const st = wvFigureState(); if (st && st.next) st.next.click();
}
(function wvFigureOneInit() {
  const init = () => {
    const st = wvFigureState(); if (!st) return;
    wvFigureOnePaint();
    /* только изменения трёх кнопок вида: своя кнопка в группе — не повод перерисовываться (иначе круг) */
    if (typeof MutationObserver === 'function') new MutationObserver(list => { if (list.some(m => m.target.hasAttribute && m.target.hasAttribute('data-wv-figure'))) wvFigureOnePaint(); })
      .observe(st.g, { subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'disabled'] });
  };
  if (typeof document === 'undefined' || !document.getElementById) return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
