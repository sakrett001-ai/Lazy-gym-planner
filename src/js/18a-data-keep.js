/* ===================== ДАННЫЕ БЕЗ ПОТЕРЬ: вкладки, тренировка, сообщения =====================
   Хранилище и безопасный запуск — 00a-keep.js; проверка записей журнала — 13a-sets.js (checkLog); восстановление копии —
   18-measures.js. Здесь:
   · начатая тренировка хранит свой список упражнений (workoutSnap): обновление приложения или новая сборка плана не меняют
     оставшиеся упражнения (Ксения 12);
   · другая вкладка записала подход — журнал и настройки сливаются (13-log.js: logMergeDisk, 11-planner.js: settingsMerge),
     экран обновляется; подход, записанный в двух вкладках под одним номером, остаётся в обеих (Ксения 3, Артём 3);
   · сообщения о спасённых данных и о хранилище, которое не принимает записи (Ксения 1, 6, 7, 15), просьба к браузеру хранить
     данные постоянно (navigator.storage.persist) и строка «где хранятся данные» в журнале (Кира 16, Михаил 12).
   Проверки — tools/data-keep.test.js, в браузере — tools/ui-check.mjs. */

/* ---------- тренировка хранит свой список ---------- */
/* что определяет состав тренировки: если это не менялось, а список вышел другим, — изменилась сборка плана (новая версия),
   и начатая тренировка идёт по своему списку */
function planCtx() {
  const c = S.mode === 'custom' && typeof customOf === 'function' ? customOf() : null;
  /* в своём плане состав задал человек, мышцы плана (4.111) на него не влияют: в отметке — мышцы обычных планов (S.gen),
     как до 4.111, когда мышцы были общими, — тренировка, начатая до обновления, идёт по своему списку. Неделя и отметки
     плана — только когда они есть (у планов прежних версий их нет — отметка та же) */
  const groups = c && S.gen && Array.isArray(S.gen.groups) ? S.gen.groups : S.groups;
  return JSON.stringify([S.mode, S.day, S.week, S.days, S.split, S.goal, S.format, S.level, S.count, [...groups].sort(), [...S.equip].sort(), S.seed,
    S.focus, S.dur, [...(S.protect || [])].sort(), S.place, S.adapt || null, S.swaps || {}, S.logPick ? S.logPick.d + JSON.stringify(S.logPick.groups) : null,
    c ? [c.id, c.items, c.goal, c.format, c.level, ...(c.week ? [c.week] : []), ...(c.protect ? [c.protect] : [])] : null, !!(typeof AR !== 'undefined' && AR.light)]);
}
/* очередь подходов → {ctx, items:[упражнение с дозировкой], q:[[номер упражнения, подход, подходов, отдых, этап]]} */
function workoutSnap(queue) {
  if (!Array.isArray(queue) || !queue.length) return null;
  const items = [], at = new Map();
  for (const s of queue) if (!at.has(s.it)) {
    at.set(s.it, items.length);
    const it = s.it;
    items.push({id:it.ex.id, slot:it.slot, label:it.label, name:it.name, eqIds:it.eqIds || [], eqLine:it.eqLine || '', rounds:it.rounds, rx:JSON.parse(JSON.stringify(it.rx || {}))});
  }
  return {ctx:planCtx(), items, q:queue.map(s => [at.get(s.it), s.k, s.n, s.rest, s.phase])};
}
function snapItem(o) {
  const ex = EXI[o.id]; if (!ex) return null;
  const E = effEquip(S.equip);
  return {ex, slot:o.slot, label:o.label, name:typeof o.name === 'string' ? o.name : exName(ex, E), eqIds:Array.isArray(o.eqIds) ? o.eqIds : chosenEquip(ex, E),
    eqLine:typeof o.eqLine === 'string' ? o.eqLine : equipLine(ex, E), has:propHas(ex, E), rx:{...o.rx}, rounds:o.rounds, sub:null};
}
/* сохранённая тренировка → очередь: из списка (с 4.107) или, у тренировок прежних версий, из её отметки stamp — там упражнения,
   номера подходов, число подходов, отдых и повторы каждого подхода; дозировка остального — как сейчас */
function queueFromSaved(saved) {
  const sn = saved && saved.snap;
  if (sn) {
    const items = sn.items.map(snapItem); if (items.some(x => !x)) return null;
    return sn.q.map(([i, k, n, rest, phase]) => ({it:items[i], k, n:Number.isInteger(n) && n > 0 ? n : items[i].rx.sets, rest:Number(rest) || 0, phase:typeof phase === 'string' ? phase : 'Классика'}));
  }
  let a = null; try { a = JSON.parse(saved.stamp); } catch (e) { return null; }
  if (!Array.isArray(a) || a.length < 6 || !Array.isArray(a[5])) return null;
  const [, , , format] = a, steps = a[5], items = new Map(), q = [];
  for (const st of steps) {
    if (!Array.isArray(st) || !EXI[st[0]] || !Number.isInteger(st[1])) return null;
    let it = items.get(st[0]);
    if (!it) { it = previewItem(st[0]); it.label = String(items.size + 1); it.eqIds = chosenEquip(it.ex, effEquip(S.equip)); it.slot = items.size; it.sub = null; it.rx = {...it.rx}; items.set(st[0], it); }
    const n = Number.isInteger(st[2]) && st[2] > 0 ? st[2] : it.rx.sets;
    it.rx.sets = n; if (st[4] != null) it.rx.reps = st[4]; if (format === 'circuit') { it.rx.circ = true; it.rounds = n; }
    q.push({it, k:st[1], n, rest:Number(st[3]) || 0, phase:format === 'circuit' ? `Круг ${st[1] + 1} из ${n}` : format === 'superset' ? `Суперсет · круг ${st[1] + 1}` : 'Классика'});
  }
  return q.length ? q : null;
}
/* очередь для «Начать / Продолжить тренировку»: начатая сегодня тренировка (или не законченная в прошлый день, если её
   продолжают — cont), в которой уже есть подходы, — по своему списку, пока не меняли то, из чего собирается план; иначе — по
   плану (новая тренировка — всегда по плану) */
function workoutQueueNow(saved = workoutLoad(), {cont = true} = {}) {
  const q = plan && plan.items && plan.items.length ? workoutQueue(plan) : [];
  if (!saved || saved.ended || saved.stamp === workoutStamp(q)) return q;
  if (!cont && saved.days[saved.days.length - 1] !== todayKey()) return q;
  if (saved.snap ? saved.snap.ctx !== planCtx() : !legacyCtxSame(saved.stamp)) return q;
  const sq = queueFromSaved(saved); if (!sq) return q;
  const days = wkDaysWith(saved.days, todayKey());
  return sq.some(s => wkSet(LOG.data, s.it.ex.id, s.k, days)) ? sq : q;
}
/* у тренировки прежней версии: что собрать, день, неделя, формат и цель — те же */
function legacyCtxSame(stamp) {
  try { const a = JSON.parse(stamp); return Array.isArray(a) && a[0] === S.mode && a[1] === S.day && a[2] === S.week && a[3] === S.format && a[4] === S.goal; } catch (e) { return false; }
}

/* Начатая тренировка, которая не читается (4.118, Ксения 7): мусор или обрезанный текст вместо неё — «Продолжить тренировку»
   раньше просто пропадала, молча. Теперь исходное отложено (его можно скачать), на плашке сказано, что продолжить её нельзя,
   а подходы — в журнале. Отложить не удалось (хранилище полно) — не трогаем, плашка та же */
function workoutKeepCheck() {
  const raw = Keep.get(WORKOUT_STORE); if (raw == null) return;
  let o; try { o = JSON.parse(raw); } catch (e) { o = undefined; }
  if (o === null || wkNormalize(o, Date.now(), todayKey())) return;
  if (Keep.quarantine(WORKOUT_STORE, raw, 'workout: unreadable')) Keep.remove(WORKOUT_STORE);
  Keep.note('workout', {empty:!raw.trim()});
}
workoutKeepCheck();

/* ---------- подход, который записала другая вкладка ---------- */
/* у подхода на экране сейчас запись, которой не было, когда его показали: её сделала другая вкладка */
function workoutTaken(step) {
  if (!workout || workout.shown !== 'null') return null;
  return workoutValue(step) || null;
}
/* «Подход выполнен» на таком подходе: записывается следующим номером этого упражнения сегодня, оба подхода остаются */
function workoutCommitTaken(step, got, taken) {
  const ex = step.it.ex, s = todaySession(ex.id, true), lr = lrOn(ex);
  let rec = lr ? makeSidedSet([got[0].kg, got[0].reps], [got[1].kg, got[1].reps], ex) : null;
  if (!rec) rec = [got[0].kg, got[0].reps];
  const days = workoutDays(), used = k => !!s.s[k] || !!wkSet(LOG.data, ex.id, k, days);
  let k = step.k + 1; while (used(k)) k++;
  while (s.s.length < k) s.s.push(null);
  s.s[k] = rec; markSession(s, step.it, step.n, k); markActive(s.d);
  if (!workout.days.includes(s.d)) workout.days.push(s.d);
  delete workout.drafts[workoutDraftKey(step)];
  logTouch(ex.id); logRefresh([ex.id]);
  const next = workoutFirstOpen(workout.queue, workout.index);
  if (next < 0) { workoutFinish(); return; }
  workoutShow(next);
  wvStatus(`${'Подход'} ${step.k + 1} ${'уже записан в другой вкладке:'} ${setText(taken, ex)}. ${'Этот записан подходом'} ${k + 1}.`, true);
  saveWorkout();
}
/* журнал изменила другая вкладка: экран тренировки — по журналу. Подход на экране записан там, а здесь в полях ничего
   не вписано — переход к следующему несделанному */
function workoutOtherTab() {
  if (!workout || !$('#workout-view') || !$('#workout-view').open) return;
  /* на отдыхе: подход «Далее» записан там — «Далее» по журналу (4.114, Артём 13; 14-workout-mode.js) */
  if ($('#wv-active').hidden) { if (typeof workoutRestOther === 'function') workoutRestOther(); return; }
  const step = workout.queue[workout.index]; if (!step) return;
  const v = workoutTaken(step), d = workout.drafts[workoutDraftKey(step)], typed = d && Object.values(d).some(x => String(x || '').trim());
  if (v && !typed) {
    const next = workoutFirstOpen(workout.queue, workout.index);
    if (next < 0) { workoutFinish(); return; }
    workoutShow(next);
    wvStatus(`${'Подход'} ${step.k + 1} ${'записан в другой вкладке:'} ${setText(v, step.it.ex)}.`, true);
  } else if (typeof workoutTick === 'function') workoutTick();
}

/* короткое объявление для диктора (переспрос «Точно удалить запись за …?» — смена имени кнопки в фокусе озвучивается не везде) */
/* Живая область — с запуска (keepPaint), а не в момент первого объявления (4.118, Галина 8): область, вставленная в страницу
   вместе с текстом, многие дикторы не слышат — «Точно удалить запись за …?» звучало только сменой имени кнопки */
function keepLive() {
  if (typeof document === 'undefined' || !document.body || !document.getElementById) return null;
  let el = document.getElementById('keep-live');
  if (!el) { el = document.createElement('p'); el.id = 'keep-live'; el.className = 'vh'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  return el;
}
function keepSay(text) {
  try {
    const el = keepLive(); if (!el) return;
    el.textContent = ''; setTimeout(() => { el.textContent = text; }, 30);
  } catch (e) {}
}

/* ---------- изменения из другой вкладки ---------- */
/* фокус в поле ввода — перерисовка позже (когда поле отпустят), чтобы не сбить ввод */
let keepRepaint = null;
function keepPaintLater(fn) {
  const ae = document.activeElement, typing = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT');
  if (!typing) { fn(); return; }
  keepRepaint = fn;
  ae.addEventListener('blur', () => { const f = keepRepaint; keepRepaint = null; if (f) setTimeout(f, 0); }, {once:true});
}
Keep.watch(LOG_KEY, text => {
  if (text == null || text === logBase) return;
  const changed = logMergeDisk(text);
  if (!changed.length) return;
  workoutOtherTab();
  keepPaintLater(() => { logRefresh(changed); keepStartPaint(); });
});
/* Тренировка идёт в другой вкладке (4.119, Ксения 6): здесь карточки показывали её подходы, а кнопка звала «Начать
   тренировку» (нажатие продолжало ту же тренировку). Кнопка и вопрос над ней — по начатой тренировке из хранилища:
   «Продолжить тренировку → 2 из 16». Здесь открыт свой экран тренировки — план перерисуется, когда его закроют. */
function keepStartPaint() {
  if (S.view !== 'plan' || ($('#workout-view') && $('#workout-view').open) || typeof paintStartButtons !== 'function') return;
  paintStartButtons();
}
Keep.watch(WORKOUT_STORE, () => keepPaintLater(keepStartPaint));
Keep.watch(STORE, text => {
  const took = settingsMerge(text); if (!took.length) return;
  ensurePlaces(S); ensureCustoms(S); ensureFold(S); ensureProtect(S);
  S.lr = cleanLr(S.lr);
  swaps = S.swaps && typeof S.swaps === 'object' && !Array.isArray(S.swaps) ? S.swaps : (S.swaps = {});
  if (workout && $('#workout-view') && $('#workout-view').open) return; /* план перерисуется, когда тренировку закроют */
  keepPaintLater(() => { const y = window.scrollY; renderSetup(); renderPlan(); window.scrollTo(0, y); });
});
Keep.watch(BODY_KEY, text => {
  if (text == null) return;
  const p = bodyParse(text); if (!p) return;
  const merged = mergeBodyRows(BODY.rows, p.rows);
  if (JSON.stringify(merged) === JSON.stringify(BODY.rows)) return;
  BODY.rows = merged;
  if (S.view === 'journal') keepPaintLater(renderJournal);
});

/* ---------- сообщения: спасённые данные, хранилище ---------- */
const KEEP_DISMISSED = new Set();
/* хранилище не принимает записи: заметно, с выходом — полная копия в файл (и на странице, и на экране тренировки) */
function keepBadHtml() {
  const st = Keep.state(); if (st === 'ok') return '';
  return `<div class="keep-note keep-bad" role="alert"><p><b>${st === 'full' ? 'Записи не сохраняются: хранилище браузера переполнено.' : 'Записи не сохраняются на этом устройстве: браузер запретил сайту хранить данные.'}</b> `
    + `${st === 'full' ? 'Место могли занять и другие страницы этого сайта.' : 'Так бывает в приватном окне или при запрете сохранять данные сайтов.'} ${'Пока страница открыта, записанное есть в памяти — сохраните полную копию в файл, чтобы его не потерять.'}</p>`
    + `<div class="keep-b"><button type="button" class="btn" data-keep="backup">${'Сохранить копию в файл'}</button></div></div>`;
}
/* Плашка о спасённых данных (4.118, Ксения 8): что не читалось — по каждому ключу своими словами (пустое значение — «оказалось
   пустым», настройки-массив — «не читались», а не «заменена обычными: .»), что сохранено и что делать. «Испорченное не
   стёрто…» и «Скачать испорченное» — только когда отложенное есть: пустые значения отложить нечего. */
const KEEP_NOTE_IDS = ['settings', 'log', 'body', 'workout', 'safe', 'rescued'];
/* Обрезанные настройки (4.127, Ксения Н1): было одно «заменена обычными: прочие настройки», а сброшены «Беречь суставы»,
   «Здоровье» и места — человек узнавал об этом только по упражнениям в плане. Теперь — что именно не прочиталось
   (lost.missing, 11-planner.js: settingsLost) и что прочитано не целиком (lost.part: места или свои планы до места обрыва),
   важное — первым; мелочи вида (раздел, свёрнутые блоки, мышца в атласе…) — одним словом. Отметки «Здоровье» и «Беречь
   суставы» — отдельной строкой: были ли они, по обрезанной записи не узнать, поэтому — «если отмечали, отметьте заново».
   bad — поля с неверным видом (если были и они). Проверка — tools/data-4127a.test.js (обрезка 55, 90 и 98 %). */
const KEEP_LOST_MAIN = ['health', 'protect', 'pain', 'customs', 'places', 'place', 'goal', 'mode', 'days', 'split', 'cyc', 'week', 'format', 'level',
  'dur', 'count', 'groups', 'equip', 'fav', 'units', 'lr', 'focus'];
function settingsLostText(lost, bad = []) {
  const main = k => KEEP_LOST_MAIN.includes(k), order = list => [...list].sort((a, b) => KEEP_LOST_MAIN.indexOf(a) - KEEP_LOST_MAIN.indexOf(b));
  /* служебные номера версий (placesV, groupsV) — не настройки человека; «место» — только если сами места прочитаны */
  const tech = ['placesV', 'groupsV', 'healthV', 'dmAsk'], part = lost.part && SETTINGS_LABEL[lost.part] && !tech.includes(lost.part) ? lost.part : null;
  const miss = lost.missing.filter(k => k !== part && SETTINGS_LABEL[k] && !tech.includes(k) && !(k === 'place' && (lost.missing.includes('places') || part === 'places')));
  const big = order(miss.filter(main)), small = miss.filter(k => !main(k));
  const out = ['Настройки в памяти браузера были записаны не до конца.'];
  if (big.length || small.length) out.push(`${'Не прочитались и заменены обычными:'} ${[big.length ? settingsBadText(big) : '', small.length ? (big.length ? 'прочие мелкие настройки' : settingsBadText(small)) : ''].filter(Boolean).join(big.length && small.length ? ' и ' : '')}.`);
  if (part) out.push(`${'Прочитано не всё:'} ${settingsBadText([part])}.`);
  if (!big.length && !small.length && !part) out.push('Всё нужное из них прочиталось.');
  const marks = ['health', 'protect'].filter(k => miss.includes(k) || part === k);
  if (marks.length) out.push(`${marks.length > 1 ? 'Если вы отмечали «Здоровье» или «Беречь суставы», отметьте их заново в параметрах — пока их нет, план их не учитывает.'
    : marks[0] === 'health' ? 'Если вы отмечали «Здоровье», отметьте заново в параметрах — пока отметок нет, план их не учитывает.'
    : 'Если вы отмечали «Беречь суставы», отметьте заново в параметрах — пока отметок нет, план их не учитывает.'}`);
  const wrong = (bad || []).filter(k => k !== '*');
  if (wrong.length) out.push(`${'Ещё в настройках было испорчено и заменено обычным:'} ${settingsBadText(wrong)}.`);
  return out.join(' ');
}
function keepNoteHtml() {
  const notes = Keep.notes(), parts = [keepBadHtml()];
  /* открыто без сохранённых данных с экрана спасения (4.119, Ксения 1: после «Открыть без сохранённых данных» не было ни
     слова — только первые вопросы, как у нового человека) — что с данными и как их вернуть */
  const rescued = notes.get('rescued') && !KEEP_DISMISSED.has('rescued') && Keep.broken().length;
  if (rescued) return parts.join('') + `<div class="keep-note" role="status"><p>${esc('Приложение открыто без сохранённых данных. Они не стёрты, а отложены отдельно. Чтобы вернуть всё, выберите файл, сохранённый на экране «Приложение не открылось»: «Журнал» → «Восстановить из копии». Файла нет — нажмите «Скачать испорченное»: в этом файле всё отложенное, его можно выбрать там же.')}</p>`
    + `<div class="keep-b"><button type="button" class="btn btn-2" data-keep="broken">${'Скачать испорченное'}</button><button type="button" class="btn btn-2" data-keep="ok">${'Понятно'}</button></div></div>`;
  const fixed = [];
  const s = notes.get('settings'); if (s && !KEEP_DISMISSED.has('settings')) fixed.push(s.empty ? 'Сохранённые настройки оказались пустыми — открыты обычные.' : s.whole ? 'Сохранённые настройки не читались — открыты обычные.'
    : s.lost ? settingsLostText(s.lost, s.fields)
    : s.fields.length ? `Часть сохранённых настроек была испорчена и заменена обычными: ${settingsBadText(s.fields)}.` : 'Часть сохранённых настроек была испорчена и заменена обычными.');
  const l = notes.get('log'); if (l && !KEEP_DISMISSED.has('log')) fixed.push(l.empty ? 'Журнал в памяти браузера оказался пустым.' : l.whole ? 'Журнал в памяти браузера не читался.' : l.cut ? `Журнал в памяти браузера был обрезан — уцелело записей: ${l.kept}.` : `В журнале в памяти браузера были испорченные записи — они не показываются: ${logDropText(l.drops)}.`);
  const b = notes.get('body'); if (b && !KEEP_DISMISSED.has('body')) fixed.push(b.empty ? 'Замеры в памяти браузера оказались пустыми.' : b.whole ? 'Замеры в памяти браузера не читались.'
    : b.cut && !b.dropped ? `Замеры в памяти браузера были обрезаны — уцелело: ${b.kept}.` : `Часть замеров в памяти браузера не читалась — пропущено: ${b.dropped}.`);
  const w = notes.get('workout'); if (w && !KEEP_DISMISSED.has('workout')) fixed.push(`${w.empty ? 'Начатая тренировка в памяти браузера оказалась пустой — продолжить её нельзя.' : 'Начатая тренировка в памяти браузера не читалась — продолжить её нельзя.'} ${'Записанные подходы — в журнале.'}`);
  let safeSet = false;
  const safe = notes.get('safe'); if (safe && !KEEP_DISMISSED.has('safe')) {
    /* 4.120: отметки «Что беречь», «Здоровье» и «больно» перезапуск оставляет (00a-keep.js: keepMarks) — по факту: оставил
       (marks.text) — так и сказано, и цель «Бережно», если её поставил он; настройки читались, а отметок не было — о них ни
       слова; не читались или записать не удалось — отметки отложены вместе с остальным и сейчас не действуют */
    const m = safe.marks && typeof safe.marks === 'object' ? safe.marks : {};
    let kept = null; try { kept = typeof m.text === 'string' ? JSON.parse(m.text) : null; } catch (e) {}
    fixed.push(kept ? 'Приложение не открылось с сохранёнными настройками и запущено заново. Журнал и замеры на месте, отметки «Что беречь», «Здоровье» и «больно» действуют.'
      : 'Приложение не открылось с сохранёнными настройками и запущено с обычными. Журнал и замеры на месте.');
    if (kept && kept.goal === 'gentle') fixed.push('Цель пока — «Бережно».');
    /* 4.119 (Ксения 2): отложенные настройки — свои планы и прочее; файл отложенного принимается «Восстановить из копии» —
       сказать, что они сейчас не действуют и как их вернуть */
    safeSet = Array.isArray(safe.keys) && safe.keys.includes(STORE) && Keep.broken().length > 0;
    if (safeSet) fixed.push(kept ? 'Остальные прежние настройки — цель, свои планы, места — отложены. Чтобы вернуть их, нажмите «Скачать испорченное» и выберите этот файл в «Журнал» → «Восстановить из копии».'
      : m.read ? 'Прежние настройки — цель, свои планы, места — отложены и сейчас не действуют. Чтобы вернуть их, нажмите «Скачать испорченное» и выберите этот файл в «Журнал» → «Восстановить из копии».'
      : 'Прежние настройки — цель, свои планы, места, отметки «Что беречь», «Здоровье» и «больно» — отложены и сейчас не действуют. Чтобы вернуть их, нажмите «Скачать испорченное» и выберите этот файл в «Журнал» → «Восстановить из копии».');
  }
  const kept = Keep.broken().length;
  /* об отложенных настройках уже сказано, где они и как их вернуть, — общая строка «Испорченное не стёрто…» не повторяет */
  const tail = safeSet ? '' : kept ? 'Испорченное не стёрто: оно сохранено отдельно, его можно скачать файлом.' : 'Отдельно сохранять было нечего: там было пусто.';
  if (fixed.length) parts.push(`<div class="keep-note" role="status"><p>${fixed.map(esc).join(' ')}${tail ? ' ' + tail : ''} ${'Если есть резервная копия, всё можно вернуть из неё: «Журнал» → «Восстановить из копии».'}</p>`
    + `<div class="keep-b">${kept ? `<button type="button" class="btn btn-2" data-keep="broken">${'Скачать испорченное'}</button>` : ''}`
    /* «Удалить» — только когда испорченное действительно лежит отдельно (решение владельца по 4.107, вопрос 6) */
    + (kept ? `<button type="button" class="btn btn-2" data-keep="drop" aria-label="${'Удалить испорченные данные'}">${'Удалить'}</button>` : '')
    + `<button type="button" class="btn btn-2" data-keep="ok">${'Понятно'}</button></div></div>`);
  return parts.join('');
}
function keepPaint() {
  if (typeof document === 'undefined' || !document.body || !document.querySelector) return;
  try { keepLive(); } catch (e) {}
  const html = keepNoteHtml();
  let box = document.getElementById('keep-notes');
  if (!box) { if (!html) return; box = document.createElement('div'); box.id = 'keep-notes'; const main = document.querySelector('main'); if (main && main.parentNode) main.parentNode.insertBefore(box, main); else document.body.prepend(box); }
  if (box.innerHTML !== html) box.innerHTML = html;
  /* на экране тренировки (модальное окно поверх страницы) — то же предупреждение о хранилище */
  const wv = document.getElementById('workout-view');
  if (wv) {
    let w = document.getElementById('keep-notes-wv'); const bad = keepBadHtml();
    if (!w && bad) { w = document.createElement('div'); w.id = 'keep-notes-wv'; wv.prepend(w); }
    if (w && w.innerHTML !== bad) w.innerHTML = bad;
  }
  const st = $('#log-status'); if (st) st.innerHTML = statusHtml();
}
Keep.on(() => keepPaint());
/* при запуске (99-boot.js): прошлый запуск не удался и прошёл с обычными настройками (KEEP_SAFE) или приложение открыто
   без сохранённых данных с экрана спасения (KEEP_RESCUED, 00a-keep.js: rescueClean) — сказать об этом */
function keepBootNotes() {
  try { const f = sessionStorage.getItem(KEEP_SAFE); if (f) { sessionStorage.removeItem(KEEP_SAFE); Keep.note('safe', JSON.parse(f) || {}); } } catch (e) {}
  try { if (sessionStorage.getItem(KEEP_RESCUED)) { sessionStorage.removeItem(KEEP_RESCUED); Keep.note('rescued', {}); } } catch (e) {}
}
/* под кнопкой копии на плашке: где искать скачанный файл (строка состояния — диктору) */
function keepSentNote(b) {
  const box = b.closest('.keep-b') || b.parentElement; if (!box) return;
  let p = box.parentElement.querySelector('.keep-sent');
  if (!p) { p = document.createElement('p'); p.className = 'keep-sent'; p.setAttribute('role', 'status'); box.after(p); }
  p.textContent = savedWhere(`${backupStem()}-${todayKey()}.json`);
}
async function keepBackupFile() {
  const name = `${backupStem()}-${todayKey()}.json`;
  const r = await saveFile(name, JSON.stringify(backupObject()), 'application/json');
  return r;
}
/* «Понятно» и «Удалить» на плашке (4.119, Артём 1): испорченные настройки в памяти браузера заменяются исправленными —
   теми, с которыми приложение уже работает, — и плашка не возвращается при каждом запуске (как журнал и замеры с 4.118:
   там исправленное записывается сразу). «Понятно» — только когда исходное отложено в хранилище (иначе оно пропало бы);
   «Удалить» — отложенное стирают нарочно. Другая вкладка или правка здесь уже записали другое — не трогаем. */
function keepSettingsFix(drop) {
  const n = Keep.notes().get('settings'); if (!n || (!drop && !n.aside)) return false;
  if (Keep.get(STORE) !== n.raw) return false;
  saveSettings();
  return true;
}
function keepDismiss(drop) {
  if (drop) Keep.clearBroken();
  keepSettingsFix(drop);
  for (const k of KEEP_NOTE_IDS) KEEP_DISMISSED.add(k);
}
/* файл отложенного: его принимает «Восстановить из копии» — возвращается то, что в нём читается (4.119, Ксения 2;
   18-measures.js: backupFill) */
function keepBrokenObject() { return {app:'podhod', broken:true, exported:new Date().toISOString(), day:todayKey(), items:Keep.broken()}; }
function keepBrokenFile() {
  return saveFile(`lazy-gym-broken-${todayKey()}.json`, JSON.stringify(keepBrokenObject(), null, 1), 'application/json');
}
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-keep]'); if (!t) return;
  const a = t.dataset.keep;
  /* 4.123: «сохранена» — только когда это известно ('ok'); ссылка скачивания нажата ('sent') — где искать файл, под кнопкой */
  if (a === 'backup') keepBackupFile().then(r => { if (r === 'ok') t.textContent = 'Копия сохранена'; else if (r === 'sent') keepSentNote(t); });
  else if (a === 'broken') keepBrokenFile();
  /* «Удалить»: первое нажатие — «Точно удалить?» (как у записей журнала), второе стирает отложенное и убирает плашку */
  else if (a === 'drop' && !t.classList.contains('armed')) armDelete(t, 'Точно удалить испорченные данные?', 'Удалить испорченные данные');
  else if (a === 'ok' || a === 'drop') {
    keepDismiss(a === 'drop'); keepPaint();
    if (a === 'drop') keepSay('Испорченные данные удалены.');
    const f = $('#views button[aria-selected="true"]') || $('#views button'); if (f) f.focus();
  }
});

/* ---------- где хранятся данные: постоянное хранилище, iPhone ---------- */
const KEEP_STORE = {persisted:null, asked:false};
const isIOS = () => typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
const isStandalone = () => typeof navigator !== 'undefined' && (navigator.standalone === true || (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches));
function keepPersistRead() {
  const sm = typeof navigator !== 'undefined' && navigator.storage;
  if (!sm || typeof sm.persisted !== 'function') return;
  sm.persisted().then(v => { KEEP_STORE.persisted = !!v; const st = $('#log-status'); if (st) st.innerHTML = statusHtml(); }).catch(() => {});
}
/* Просьба к браузеру не стирать данные сайта самому (при нехватке места, у Safari — после 7 дней без захода): после первого
   записанного подхода — человек уже пользуется журналом (Firefox спрашивает разрешения окном) */
function keepPersistAsk() {
  const sm = typeof navigator !== 'undefined' && navigator.storage;
  if (KEEP_STORE.asked || KEEP_STORE.persisted || !sm || typeof sm.persist !== 'function' || LOG.mode === 'cloud') return;
  KEEP_STORE.asked = true;
  sm.persist().then(v => { KEEP_STORE.persisted = !!v; const st = $('#log-status'); if (st) st.innerHTML = statusHtml(); }).catch(() => {});
}
/* строка о хранении в журнале (statusHtml, 13-log.js): где хранится, просил ли браузер не стирать, что с iPhone */
function storageLineHtml() {
  if (LOG.mode === 'cloud') return '';
  const st = Keep.state();
  if (st !== 'ok') return '';
  const parts = [];
  if (KEEP_STORE.persisted === true) parts.push('Браузер обещал не стирать их сам.');
  else if (KEEP_STORE.persisted === false) parts.push('Браузер может стереть их сам, если на устройстве кончится место.');
  if (isIOS() && !isStandalone()) parts.push('На iPhone и iPad Safari стирает данные сайта, если его не открывать 7 дней, — добавьте приложение на экран «Домой» («Поделиться» → «На экран „Домой“») и делайте копию.');
  const big = Keep.usage(); if (big > 3.5e6) parts.push(`Данные приложения занимают ${(big / 1e6).toFixed(1).replace('.', DEC)} млн знаков из примерно 5 млн, которые браузер даёт сайту, — сохраните полную копию в файл.`);
  return parts.length ? ' ' + parts.join(' ') : '';
}
