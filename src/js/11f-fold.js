/* ===================== СВОРАЧИВАНИЕ БЛОКОВ =====================
   Объёмные блоки сворачиваются в строку-сводку, из которой видно главное:
   • параметры (на телефоне и планшете — на компьютере они в боковой колонке и не мешают);
   • нагрузка по мышцам в шапке плана;
   • в карточке упражнения — мышцы и таблица записи подходов (подсказка по весу остаётся на виду).
   «Подробно / Компактно» над карточками задаёт, как они открываются; отдельную карточку можно развернуть или
   свернуть — это помнится до перезагрузки страницы. Параметры, нагрузка и вид карточек сохраняются в настройках. */
const FOLD_CARDS = ['compact', 'full'];
function ensureFold(s) {
  const f = s.fold && typeof s.fold === 'object' ? s.fold : {};
  /* gentle: true — свернул человек, 'open' — раскрыл сам, false — не выбирал (тогда при крупном тексте свёрнут: foldShut) */
  s.fold = {setup:f.setup === true, load:f.load === true, cards:FOLD_CARDS.includes(f.cards) ? f.cards : 'compact', gentle:f.gentle === true ? true : f.gentle === 'open' ? 'open' : false, health:f.health === true};
  return s.fold;
}
/* Крупный текст: на ширину экрана — меньше 19 строчных «rem» (телефон 390–412 px со шрифтом от ≈150 %, масштаб 200 %).
   При шрифте 200 % до первого упражнения было восемь экранов (Галина 10): шапка, параметры, сводка, раскрытые «Здоровье»
   и «Бережный режим», разминка. Теперь при крупном тексте «Бережный режим» сначала свёрнут — видна его строка, раскрывается
   касанием, выбор запоминается; «Здоровье» остаётся раскрытым (там «посоветуйтесь с врачом» и стоп-сигналы). Нагрузка по
   мышцам на телефоне свёрнута после первых вопросов и так (11k-first-run.js) */
function bigText() {
  try { const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; return innerWidth / rem < 19; } catch (e) { return false; }
}
/* свёрнут ли блок: выбор человека, а если его нет — по крупному тексту */
function foldShut(v) { return v === true || (v !== 'open' && bigText()); }
ensureFold(S);
/* После первого плана параметры на телефоне и планшете свёрнуты: при каждом следующем запуске на первом экране —
   план, а не два с половиной экрана параметров (выбранное видно строкой, нажатие ведёт к полю). Самый первый
   запуск открывает мастер из нескольких вопросов (11k-first-run.js); после него параметры тоже свёрнуты, а отметка
   «план показан» пишется, только когда мастер пройден или пропущен (FIRST_RUN, 11-planner.js). На компьютере параметры
   в боковой колонке. */
const PLAN_SEEN = 'podhod.planSeen.v1';
const setupFoldsHere = () => typeof matchMedia === 'function' && matchMedia('(max-width:959px)').matches;
(() => {
  if (FIRST_RUN) return;
  let seen = false;
  try { seen = !!(localStorage.getItem(PLAN_SEEN) || localStorage.getItem(STORE)); localStorage.setItem(PLAN_SEEN, '1'); } catch (e) {}
  if (seen && setupFoldsHere()) S.fold.setup = true;
})();
/* 4.122 (Вера 5; решение владельца по вопросу 6): «Компактно» — картинка, название, подходы и «Заменить»; мышцы, метки
   пиковой нагрузки, «История» и «↑ ↓» — в «Подробно» или по касанию «Подробнее» в карточке (группа more). Было: карточка
   874 px и 15 элементов, ниже экрана телефона. «Начать отсюда» и «Техника выполнения» остаются: первая — в одной строке
   с «Заменить» (лишней строки нет), во второй — советы по технике и безопасности. «История» видна и с раскрытой записью
   подходов (она про записи). Проверки — tools/clarity-4122.test.js, tools/ui-check-4122b.mjs */
const FOLD_GROUPS = ['mus', 'log', 'more'];
/* строка «Подробнее» карточки: что в ней раскроется */
function cardMoreHtml(it, joints, moves) {
  const what = (it.rx.tempo || it.rx.load ? ['темп и вес'] : []).concat(['мышцы']).concat(joints ? ['нагрузка на суставы'] : [], ['история'], moves ? ['порядок'] : []);
  return `<button type="button" class="cg-h c-more" data-cfold="more" aria-expanded="${cardOpen('more', it.ex.id)}"><span class="cg-x"><span class="cg-t">Подробнее</span><span class="cg-s">${what.join(', ')}</span></span>${chev}<span class="vh">: ${esc(it.name)}</span></button>`;
}
const cardFold = new Map(); /* «группа:упражнение» → раскрыт ли блок в этой карточке, если человек менял его сам */
function cardOpen(g, id) { const k = g + ':' + id; return cardFold.has(k) ? cardFold.get(k) : ensureFold(S).cards === 'full'; }
function cardFoldClass(id) { return FOLD_GROUPS.filter(g => cardOpen(g, id)).map(g => ' open-' + g).join(''); }
const lowFirst = s => s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
const upFirst = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
const chev = '<i class="cg-chev" aria-hidden="true"></i>';

/* ---------- карточка: мышцы и запись подходов ---------- */
/* seen — мышцы, уже названные в плане выше: пояснение «где это» — при первом упоминании (muscleCardHtml, 00-engine.js) */
function musFoldHead(ex, seen) {
  const open = cardOpen('mus', ex.id), 
    /* каждая мышца — своим элементом: видимая надпись кнопки по частям входит в её имя для диктора (WCAG 2.5.3, a11y-check) */
    list = ms => ms.map((m, i) => `<span class="mus-i">${muscleCardHtml(m, ex, seen, i > 0)}</span>`).join(', ');
  return `<button type="button" class="cg-h" data-cfold="mus" aria-expanded="${open}"><span class="cg-x"><span class="cg-t">Мышцы</span><span class="cg-s cg-mus"><span class="cg-p">${list(ex.pri)}</span>${ex.sec.length ? `<span class="cg-sec">${list(ex.sec)}</span>` : ''}</span></span>${chev}</button>`;
}
function logFoldBar(it, n, done) {
  const id = it.ex.id, open = cardOpen('log', id), cnt = histCount(id);
  return `<div class="lt-bar"><button type="button" class="cg-h lt-tog" data-cfold="log" aria-expanded="${open}" aria-controls="lt-${id}"><span class="cg-x"><span class="cg-t">Подходы</span><span class="cg-s${done ? ' cg-done' : ''}">${logBarText(done, n)}</span></span>${chev}</button>
    <button type="button" class="btn-ghost" data-hist="1" aria-expanded="false">${ICON.chart}<span>История</span><span class="vh">: ${esc(it.name)}</span><small>${cnt || ''}</small></button></div>`;
}
function logBarText(done, n) { return `${done} из ${n}`; }
/* отметили или сняли подход — счётчик в заголовке записи */
function logBarUpdate(card) {
  const s = card && card.querySelector('.lt-tog .cg-s'); if (!s) return;
  const done = card.querySelectorAll('.lt-r.done').length;
  s.textContent = logBarText(done, card.querySelectorAll('.lt-r').length); s.classList.toggle('cg-done', done > 0);
}
/* после перерисовки записи: кнопка «История» знает, открыта ли история */
function syncCardLog(card) {
  const h = card.querySelector('.c-hist'), hb = card.querySelector('[data-hist]');
  if (h && hb) hb.setAttribute('aria-expanded', String(!h.hidden));
}
function setCardsView(v) {
  ensureFold(S).cards = v; cardFold.clear(); saveSettings();
  document.querySelectorAll('.card[data-ex]').forEach(card => {
    for (const g of FOLD_GROUPS) {
      const open = cardOpen(g, card.dataset.ex);
      card.classList.toggle('open-' + g, open);
      card.querySelectorAll(`[data-cfold="${g}"]`).forEach(b => b.setAttribute('aria-expanded', String(open)));
    }
  });
  document.querySelectorAll('[data-cards]').forEach(b => { const on = b.dataset.cards === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
}
function cardsViewHtml() {
  const v = ensureFold(S).cards, b = (k, label) => `<button type="button" data-cards="${k}" class="${v === k ? 'on' : ''}" aria-pressed="${v === k}">${label}</button>`;
  return `<div class="fold-bar"><span>Карточки</span><div class="fold-seg" role="group" aria-label="Вид карточек">${b('compact', 'Компактно')}${b('full', 'Подробно')}</div></div>`;
}

/* ---------- шапка плана: нагрузка по мышцам ---------- */
/* 4.122 (Артём 7): в свёрнутой строке «Подходов на группу мышц: плечи 10,5, …» дробное число было без пояснения — оно под
   полосами, а они свёрнуты. Есть дробное — под строкой то же пояснение коротко (видно только в свёрнутом виде: в раскрытом
   есть полное) */
function loadFoldHead(title, top) {
  const open = !ensureFold(S).load, half = /\d[,.]5\b/.test(top);
  return `<button type="button" class="cg-h lb-h" data-lfold="1" aria-expanded="${open}"><span class="cg-x"><span class="cg-t">${title}</span><span class="cg-s">${top}</span></span>${chev}</button>`
    + (half ? `<p class="lb-half">${'Дробное число — подход засчитан наполовину: в упражнении эта мышца помогает.'}</p>` : '');
}
/* more — свёрнутая строка плана (4.128, Майк Н4, Вера Н9: «Спина 6, задняя поверхность бедра 6, плечи 4» — кажется, что груди и
   ног нет): остальные группы — числом, «и ещё 3» */
function loadTop(rows, more = false) {
  const t = rows.slice(0, 3).map(([n, v], i) => `${i ? lowFirst(n) : n} ${fmtNum(v)}`).join(', '), n = rows.length - 3;
  return more && n > 0 ? t + ' ' + 'и ещё {n}'.replace('{n}', n) : t;
}

/* ---------- параметры на телефоне ---------- */
function setupSummary() {
  const out = [];
  const go = (sel, text) => out.push(`<button type="button" class="sb-chip" data-sgo="${sel}">${esc(text)}</button>`);
  if (S.mode === 'program') { go('#f-mode', 'Программа на неделю'); go('#f-prog', `${S.days} ${plural(S.days, 'тренировка', 'тренировки', 'тренировок')} · ${SPLITS[splitFor(S.days)].name}`); }
  else if (S.mode === 'custom') { go('#f-mode', 'Свой план'); go('#f-custom', customOf().name); }
  else go('#f-mode', 'Тренировка на день');
  go('#f-goal', `${GOALS[S.goal].name} · ${FORMATS[S.format].name.toLowerCase()} · ${LEVELS[S.level].name.toLowerCase()}`);
  /* время на тренировку задано — вместо числа упражнений (оно подобрано под время, 11j-duration.js) */
  const D = typeof durationOf === 'function' ? durationOf() : null;
  if (D) go('#f-dur', D.say);
  if (S.mode === 'single') { if (!D) go('#count-l', `${S.count} ${plural(S.count, 'упражнение', 'упражнения', 'упражнений')}`); go('#f-muscles', S.groups.length ? titleFor() : 'Мышцы не выбраны'); }
  if (typeof PROTECT_BY !== 'undefined' && protectOn(S).length) go('#f-joints', 'Бережём ' + hitsText(protectOn(S).map(id => PROTECT_BY[id])));
  go('#e-places', placeOf().name);
  return out.join('');
}
function setupBarHtml() {
  const folded = ensureFold(S).setup;
  return `<div class="sb-head"><h2 class="lbl">Параметры</h2><button type="button" class="sb-tog" data-sfold="1" aria-expanded="${!folded}">${folded ? 'Развернуть' : 'Свернуть'}${chev}</button></div>${folded ? `<div class="sb-chips">${setupSummary()}</div>` : ''}`;
}
function renderSetupFold() {
  const folded = ensureFold(S).setup, bar = $('#setup-bar');
  $('.setup').classList.toggle('folded', folded);
  if (bar) bar.innerHTML = setupBarHtml();
}
function setSetupFold(folded, from) {
  ensureFold(S).setup = folded; saveSettings(); renderSetupFold();
  /* свернули снизу — возвращаемся к сводке, иначе план «уезжает» вверх */
  if (folded && from === 'end') { const bar = $('#setup-bar'); if (bar && bar.getBoundingClientRect().top < 0) bar.scrollIntoView({block:'start'}); }
}

document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.cfold) {
    const card = t.closest('.card'), g = t.dataset.cfold, id = card.dataset.ex, open = !card.classList.contains('open-' + g);
    cardFold.set(g + ':' + id, open); card.classList.toggle('open-' + g, open);
    card.querySelectorAll(`[data-cfold="${g}"]`).forEach(b => b.setAttribute('aria-expanded', String(open)));
    return;
  }
  if (t.dataset.cards) { setCardsView(t.dataset.cards); return; }
  if (t.dataset.lfold) {
    const folded = !ensureFold(S).load; S.fold.load = folded; saveSettings();
    const fig = t.closest('.p-load'); if (fig) fig.classList.toggle('folded', folded);
    const head = t.closest('.p-head'); if (head) head.classList.toggle('load-folded', folded);
    t.setAttribute('aria-expanded', String(!folded));
    return;
  }
  if (t.dataset.sfold) { setSetupFold(!ensureFold(S).setup, t.id === 'setup-fold-end' ? 'end' : 'top'); return; }
  if (t.dataset.sgo) {
    setSetupFold(false);
    const n = $(t.dataset.sgo), f = n && (n.closest('.field') || n);
    if (f) { f.scrollIntoView({block:'start'}); const b = f.querySelector('button, input, select'); if (b) b.focus({preventScroll:true}); }
  }
});
