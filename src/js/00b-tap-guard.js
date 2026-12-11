/* ===================== двойное касание при смене экрана (4.114: Артём 1, 2, 5, 6, 8, 14 и перепроверка 4) =====================
   Касание сменило экран — подход записан и встал отдых, окно закрылось и под ним план, под пальцем подъехал список замен,
   исчезла плашка, — а второе касание того же двойного нажатия попадало в то, что встало на место кнопки: пауза отдыха,
   «−15 сек.», «Атлас движений», строка списка замен, второй свой план, параметры. Теперь:
   · экран, который от касания сменился, говорит об этом: TapGuard.mark() — на том же месте (не дальше TAP_R px) не
     считается никакое касание TAP_GUARD мс после того, как касание обработано и экран перерисован (кадр нарисован);
     mark('moved') — под палец подъезжает другое (список замен, исчезла плашка): не считается касание по другой кнопке,
     а та же («Заменить» ещё раз — свернуть) — считается. Без отметки касания не фильтруются: ✓ подходов в таблице
     карточки, кнопки, которые двигают строку под собой, — как раньше. Отсчёт — от перерисовки, а не от начала обработки:
     на медленном телефоне сама смена экрана идёт 0,7–1 с, и защита от её начала успевала кончиться (Артём: «Пропустить»
     дважды — пропущены два упражнения при защите 0,7 с);
   · окна (<dialog>) отмечаются сами (открылись или закрылись от касания); экран тренировки — при смене подхода, отдыха,
     итога; «Пропустить» и «Подход выполнен» на следующем подходе — та же кнопка с новым смыслом, поэтому mark(), а не 'moved'.
   Та же кнопка без смены экрана (+15 сек. дважды) работает как раньше. Клавиатура и диктор не задеты: нажатие клавишей —
   click без касания (detail 0, не учитывается вовсе); диктор нажимает в центре элемента после жеста перехода к нему —
   это дольше защиты. Первые вопросы держат и свою защиту (11k-first-run.js: FR_GUARD). Проверки — tools/tap-guard.test.js
   и tools/ui-check.mjs (касания с замедлением процессора). */
const TAP_GUARD = 500, TAP_R = 24;
/* fn — когда экран нарисован после текущей обработки: кадр (requestAnimationFrame) и следующая задача. Вкладка в фоне кадров
   не рисует — тогда через wait мс */
function afterPaint(fn, wait = 1000) {
  let done = false; const go = () => { if (!done) { done = true; fn(); } };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => setTimeout(go, 0));
  setTimeout(go, wait);
}
/* чистая часть (проверяется без браузера): касание at = {x, y, el, t} против зоны прошлого касания z = {x, y, el, until,
   strict, moved}; true — касание не считать */
function tapBlocked(z, at) {
  if (!z || !at || !(at.t <= z.until)) return false;
  if (Math.hypot(at.x - z.x, at.y - z.y) > TAP_R) return false;
  if (z.strict) return true;
  return !!z.moved && at.el !== z.el;
}
const TapGuard = (() => {
  if (typeof document === 'undefined' || typeof addEventListener !== 'function' || typeof MutationObserver !== 'function') return {mark() {}, zone:() => null};
  const now = () => performance.now();
  /* кнопка под пальцем — ближайший управляющий элемент (у ссылки, флажка, строки списка — он сам), ключом: id, иначе тег,
     data-атрибуты и текст. Не сам узел: кнопка, перерисованная на том же месте («только то, что есть в месте» нажали
     второй раз), — та же кнопка, а строка списка или пауза отдыха под пальцем — другая */
  const ctl = t => { const e = t && t.closest ? t.closest('button, a[href], input, select, textarea, summary, label, [role="button"], [tabindex]') : null;
    if (!e) return null; if (e.id) return '#' + e.id;
    return e.tagName + '|' + [...e.attributes].filter(a => a.name.startsWith('data-') || a.name === 'href' || a.name === 'name').map(a => a.name + '=' + a.value).sort().join('&') + '|' + (e.textContent || '').trim().slice(0, 40); };
  let zone = null, tap = null;
  /* новое касание: не считать ли его (решается по нажатию — у <label> за касанием идут два click, по подписи и по полю) */
  addEventListener('pointerdown', e => {
    if (e.isPrimary === false) return;
    /* скрытая панель замера скорости (?perf, 19-perf-panel.js) — инструмент: «Замерить» и сразу «Остановить» на том же месте */
    if (e.target && e.target.closest && e.target.closest('#perf-panel')) { tap = null; return; }
    const at = {x:e.clientX, y:e.clientY, el:ctl(e.target), t:now()};
    tap = {at, blocked:tapBlocked(zone, at)};
  }, true);
  addEventListener('click', e => {
    if (!e.isTrusted || e.detail === 0 || !tap) return; /* клавиатура, программные нажатия */
    if (tap.blocked) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (zone && zone.tap === tap) return; /* второй click того же касания (подпись → поле) */
    const z = zone = {x:tap.at.x, y:tap.at.y, el:tap.at.el, until:Infinity, strict:false, moved:false, hold:0, tap};
    afterPaint(() => { if (zone === z && z.until === Infinity) z.until = now() + Math.max(TAP_GUARD, z.hold || 0); });
  }, true);
  /* клавиша — человек уже не касается экрана в двойном нажатии: зона снимается (Esc, Tab, ввод в поле) */
  addEventListener('keydown', () => { zone = null; }, true);
  /* экран сменился от этого касания: в его месте не считается и та же кнопка. how = 'moved' — под палец подъезжает другое
     (список замен плавной прокруткой): не считается другая кнопка, а та же («Заменить» ещё раз — свернуть) — считается */
  /* Только пока касание ещё обрабатывается (до его перерисовки): смена экрана позже — от таймера, замера скорости, другой
     вкладки — к касанию не относится и зону не держит («Остановить» замера на месте «Замерить» работает) */
  /* hold — дольше обычного (мс после перерисовки): 4.126 (Артём Н1, Н5) — после записи последнего подхода упражнения на месте
     «Подход выполнен» встают «Перейти к подходу», «Исправить последнюю запись», «Завершить тренировку», а после «Пропустить» —
     «Пропустить» следующего упражнения; второе касание двойного нажатия на медленном телефоне приходит через 0,5–1 с. Там — та
     же защита, что у «Записать следующий подход» (14-workout-mode.js: WV_QUICK_GUARD) */
  function mark(how, hold) {
    const z = zone; if (!z || z.until !== Infinity) return;
    if (how === 'moved') z.moved = true; else z.strict = true;
    if (hold > 0) z.hold = Math.max(z.hold || 0, hold);
  }
  /* окна (<dialog>) открылись или закрылись — смена экрана: под пальцем теперь другое */
  /* окно сменилось не от этого касания (закрыто программой, таймером) — прежняя зона к новому экрану не относится */
  const watch = () => new MutationObserver(ms => { if (!ms.some(m => m.target.tagName === 'DIALOG')) return; if (zone && zone.until !== Infinity) zone = null; else mark(); })
    .observe(document.documentElement, {attributes:true, attributeFilter:['open'], subtree:true});
  if (document.documentElement) watch(); else addEventListener('DOMContentLoaded', watch);
  return {mark, zone:() => zone};
})();
