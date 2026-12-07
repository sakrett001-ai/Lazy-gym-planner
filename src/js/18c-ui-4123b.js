/* ===================== 4.123, часть Б: окна, значки ===================== */

/* «Закрыть ×» вверху справа у всех окон (Вера 10; ревью 4.122 Б, вопрос 2 — предложение принято): как у разбора техники
   (#mv-close), у экрана тренировки — «К плану ×» (тренировка не заканчивается). Окна: «Гриф и блины», «В календарь»,
   «Выгрузить план», «Загрузить план» / «План по ссылке». Нижние «Закрыть» и «Отмена» рядом с действием — остаются.
   Кнопка закрывает окно, как нижняя «Закрыть» и Esc: dialog.close() — дальше прежнее событие close окна (системная «Назад»,
   возврат фокуса, вопросы после «Плана по ссылке» при первом запуске). Вид — 49-ui-4123b.css. */
const dlgX = () => `<button type="button" class="dlg-x" data-dlg-x>${'Закрыть'}&nbsp;<span aria-hidden="true">×</span></button>`;
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-dlg-x]'); if (!b) return;
  const d = b.closest('dialog'); if (d && d.open) d.close();
});

/* Значки вместо эмодзи (Тимур 15): «Звук таймеров» (было 🔔 / 🔕 — цветной эмодзи среди линейных значков) и «Пауза отдыха»
   (было ⏸ / ▶ — на части телефонов тоже эмодзи). Линия — как у значков плана (ICON, 11-planner.js): поле 20 × 20, толщина 1,8.
   Функция, а не константа: её зовут и раньше этого файла (12b-rest-alarm.js — при запуске) */
function uiIcon(name) { return ({
  bell:'<svg viewBox="0 0 20 20" aria-hidden="true" class="ui-i"><path d="M5.5 13.5V9a4.5 4.5 0 0 1 9 0v4.5l1.5 1.5H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.3 17a1.9 1.9 0 0 0 3.4 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  bellOff:'<svg viewBox="0 0 20 20" aria-hidden="true" class="ui-i"><path d="M5.5 13.5V9a4.5 4.5 0 0 1 9 0v4.5l1.5 1.5H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.3 17a1.9 1.9 0 0 0 3.4 0M3 3l14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  pause:'<svg viewBox="0 0 20 20" aria-hidden="true" class="ui-i"><path d="M7 4.5v11M13 4.5v11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  zoom:'<svg viewBox="0 0 20 20" aria-hidden="true" class="ui-i"><circle cx="8.5" cy="8.5" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12.2 12.2 16.5 16.5M8.5 6.3v4.4M6.3 8.5h4.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  play:'<svg viewBox="0 0 20 20" aria-hidden="true" class="ui-i"><path d="M6.5 4.5v11l9-5.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>'
})[name] || ''; }

/* «Пауза» и «Разобрать технику» на сцене экрана подхода (ревью 4.120 А, вопрос 2 — «если мешает»): в низком окне телефона
   (сцена ниже 284 px, 47-fit-4120.css) кнопки стоят поверх углов рисунка и закрывали стопы и платформу (жим ногами), снаряд,
   опору (снимки 360 × 664, 390 × 700, 390 × 740 — заметки 4.123 Б). Там они — значками 44 × 44 (49-ui-4123b.css): подпись
   скрыта, имя для диктора — aria-label (тот же текст, что подпись: на высоком экране имя совпадает с видимым), подсказка —
   title. Имя кнопки «Пауза» / «Воспроизвести» — как раньше, без aria-pressed (tools/a11y-check.mjs) */
function wvToolPaint(b, text, icon) {
  if (!b) return;
  b.innerHTML = `${uiIcon(icon)}<span class="wv-tool-t">${esc(text)}</span>`; b.title = text; b.setAttribute('aria-label', text);
}
