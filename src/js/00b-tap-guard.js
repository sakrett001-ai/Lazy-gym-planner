/* ===================== двойное касание при смене экрана (4.114: Артём 1, 2, 5, 6, 8, 14 и перепроверка 4) =====================
   Касание сменило экран — подход записан и встал отдых, окно закрылось и под ним план, под пальцем подъехал список замен,
   исчезла плашка, — а второе касание того же двойного нажатия попадало в то, что встало на место кнопки: пауза отдыха,
   «−15 сек.», «Атлас движений», строка списка замен, второй свой план, параметры. Теперь:
   · касание в том же месте (не дальше TAP_R px от прошлого) по другой кнопке не считается TAP_GUARD мс после того, как
     прошлое касание обработано и экран перерисован (кадр нарисован), — если под пальцем теперь другое (экран сдвинулся).
     Соседние кнопки (✓ подходов в строках таблицы — 46 px друг от друга) нажимаются подряд как раньше. Отсчёт — от перерисовки, а не от начала обработки:
     на медленном телефоне сама смена экрана идёт 0,7–1 с, и защита от её начала успевала кончиться (Артём: «Пропустить»
     дважды — пропущены два упражнения при защите 0,7 с);
   · где на том же месте остаётся та же кнопка с новым смыслом («Пропустить» и «Подход выполнен» на следующем подходе,
     открывшееся или закрывшееся окно), экран вызывает TapGuard.mark(): тогда не считается и касание той же кнопки.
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
   strict, shifted}; shifted — после перерисовки под пальцем другое (null — экран ещё не перерисован); true — не считать */
function tapBlocked(z, at) {
  if (!z || !at || !(at.t <= z.until)) return false;
  if (Math.hypot(at.x - z.x, at.y - z.y) > TAP_R) return false;
  if (z.strict) return true;
  return at.el !== z.el && z.shifted !== false;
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
    const at = {x:e.clientX, y:e.clientY, el:ctl(e.target), t:now()};
    tap = {at, blocked:tapBlocked(zone, at)};
  }, true);
  addEventListener('click', e => {
    if (!e.isTrusted || e.detail === 0 || !tap) return; /* клавиатура, программные нажатия */
    if (tap.blocked) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (zone && zone.tap === tap) return; /* второй click того же касания (подпись → поле) */
    const z = zone = {x:tap.at.x, y:tap.at.y, el:tap.at.el, until:Infinity, strict:false, shifted:null, tap};
    afterPaint(() => { if (zone !== z || z.until !== Infinity) return; z.shifted = ctl(document.elementFromPoint(z.x, z.y)) !== z.el; z.until = now() + TAP_GUARD; });
  }, true);
  /* экран сменился от этого касания: в его месте не считается и та же кнопка */
  function mark() {
    const z = zone; if (!z || now() - z.tap.at.t > 2000) return;
    z.strict = true;
    if (z.until !== Infinity) { z.until = Infinity; afterPaint(() => { if (zone === z && z.until === Infinity) z.until = now() + TAP_GUARD; }); }
  }
  /* окна (<dialog>) открылись или закрылись — смена экрана: под пальцем теперь другое */
  const watch = () => new MutationObserver(ms => { if (ms.some(m => m.target.tagName === 'DIALOG')) mark(); })
    .observe(document.documentElement, {attributes:true, attributeFilter:['open'], subtree:true});
  if (document.documentElement) watch(); else addEventListener('DOMContentLoaded', watch);
  return {mark, zone:() => zone};
})();
