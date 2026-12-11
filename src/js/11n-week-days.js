/* ===================== НЕДЕЛЯ ВЕДЁТ ПО ДНЯМ (4.126, часть А) =====================
   Пятый прогон тестеров (сборка 4.124.0): Вера Н1, Кира Н5, Олег (шаг 2 «Удержание»), Артём Н3. Было: «Программа на неделю»
   в любой день открывалась на «Пн — Всё тело А», сделанные дни не отмечались, «Начать тренировку» после сделанной тренировки
   снова запускала её же, неделя цикла шла по календарю (и через 40 дней без тренировок была «2 · нагрузка»), а у программы по
   ссылке — своими планами подписчицы — стояла «1 · вход» навсегда. Теперь:
   · подход, записанный в программе, помечен днём программы (pd в записи журнала: 'p:day:Д:Т[:Б]', у своих планов программы —
     'c:<код плана>'; todaySession, 13-log.js). «Сделано» — по журналу: в эту календарную неделю (пн–вс) у дня есть подходы, и это
     не идущая тренировка (начатая и не законченная — weekLiveTag);
   · день открывается сам (weekLead): идущая тренировка, иначе сегодняшняя несделанная, иначе следующая несделанная после
     сегодня, иначе пропущенная раньше на этой неделе; всё сделано — первый день следующей недели. Выбор делается один раз за
     день (S.dayPick = {d — день, p — какая программа}); выбрал день руками — он держится до конца дня (weekPickMark);
   · сделанные дни отмечены во вкладках (✓ и слово «сделано» — для диктора), кнопка называет день: «Начать: Ср — Всё тело Б»;
   · неделя цикла растёт по сделанным неделям (cycWeek): неделя засчитана, если сделано не меньше половины тренировок программы
     (из 2 — 1, из 3 — 2, из 4 — 2, из 5 — 3). Одна пропущенная тренировка цикл не держит, а неделя почти без тренировок
     повторяется: прибавлять подход и снижать запас не на чем. После перерыва от 28 дней (как у снижения веса и подходов после
     перерыва, 15-autoreg.js: LAYOFF_SETS_FROM) цикл начинается заново с «Входа»: по метаанализу Bosquet et al., Scand J Med Sci
     Sports 2013 (аннотация: потери растут с длительностью перерыва) в пересказе Stronger by Science («Detraining», читал:
     «Strength losses accelerated after 28 days of training cessation»), до четырёх недель сила почти не уходит;
   · то же у своих планов, которые пришли программой (по ссылке, из файла или «Сохранить неделю»): планы одной программы с
     ключами дней («Пн · Всё тело А», 11a-names.js) — дни этой программы (cpWeekList): вкладки дней над планом, свой цикл
     (c.cyc), неделя цикла плана (c.week) — по сделанным неделям.
   Строка над кнопкой (weekLineHtml): «Сегодня лучше отдых… Следующая — Ср, Всё тело Б» (кнопка тогда не синяя), «Все тренировки
   недели сделаны», после тренировки — «Следующая — …»; на экране итога — «Следующая: Ср · Всё тело Б» и «В календарь»
   (weekFinishLine). Проверки — tools/week-4126a.test.js, в браузере — tools/ui-check-4126a.mjs. */

/* ---------- дни программы ---------- */
/* ключ дня программы — тот же, что ключ имени сохранённого плана (11d-custom.js: frozenPlans) */
const progDayKey = d => `day:${d.wd}:${d.tid}${d.li ? ':' + d.li : ''}`;
const WK_DAY_AUTO = /^day:([0-6]):(\w+)(?::([1-4]))?(?:#\d+)?$/;
/* свой план — день программы: {wd, tid, li} по ключу имени; иначе null */
function cpDayOf(c) {
  const m = c && typeof c.auto === 'string' ? WK_DAY_AUTO.exec(c.auto) : null;
  return m && DAY_T[m[2]] ? {wd:+m[1], tid:m[2], li:m[3] ? +m[3] : 0} : null;
}
/* название дня без дня недели: «Всё тело Б» (буквы — как в buildProgram) */
function dayTitle(tid, li) { const letters = DAY_T[tid].name === 'Всё тело' ? 'АБВГ' : 'АБ'; return DAY_T[tid].name + (li ? ' ' + letters[li - 1] : ''); }
/* свои планы одной программы (общее название и ключи дней), по дням недели; меньше двух — не программа */
function cpWeekList(c = typeof customOf === 'function' ? customOf() : null) {
  if (!c || !c.group || !cpDayOf(c)) return null;
  const list = S.customs.filter(p => p.group === c.group && cpDayOf(p)).sort((a, b) => cpDayOf(a).wd - cpDayOf(b).wd);
  return list.length >= 2 ? list : null;
}
/* дни открытой программы: {tag, wd, name, i | id, has}; не программа — null */
function weekDays() {
  if (S.mode === 'program' && prog && prog.days) return prog.days.map((d, i) => ({tag:'p:' + progDayKey(d), wd:d.wd, name:d.name, i, has:!!d.plan.items}));
  if (S.mode === 'custom') {
    const list = cpWeekList(); if (!list) return null;
    return list.map(c => { const d = cpDayOf(c); return {tag:'c:' + c.id, wd:d.wd, name:dayTitle(d.tid, d.li), id:c.id, has:c.items.length > 0}; });
  }
  return null;
}
/* открытый день программы (его ставят в отметку записи журнала) */
function weekDayNow(days = weekDays()) {
  if (!days) return null;
  return S.mode === 'program' ? days[S.day] || null : days.find(d => d.id === S.custom) || null;
}
/* отметка записи журнала: какой день программы сейчас тренируется (13-log.js: todaySession). Открыт экран тренировки — день
   этой тренировки (она идёт по своему списку, даже если в плане уже открыт другой день), иначе — открытый день */
function weekDayTag() {
  const wv = typeof document !== 'undefined' && document.querySelector ? document.querySelector('#workout-view') : null;
  if (wv && wv.open && typeof workout !== 'undefined' && workout && typeof workoutLoad === 'function') { const o = workoutLoad(); if (o) return savedTagOf(o); }
  const d = weekDayNow(); return d ? d.tag : null;
}
/* что за программа открыта — для выбора дня один раз за день */
function weekSig() {
  if (S.mode === 'program') return `p:${prog ? prog.split : S.split}:${S.days}`;
  const list = S.mode === 'custom' ? cpWeekList() : null;
  return list ? 'g:' + list[0].group : null;
}

/* ---------- сделано по журналу ---------- */
const wdOfKey = key => { const [y, m, d] = key.split('-').map(Number); return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; };
/* отметка дня → даты с подходами */
function tagDates(data = LOG.data) {
  const out = new Map();
  for (const ss of Object.values(data || {})) if (Array.isArray(ss)) for (const s of ss) {
    if (!s || typeof s.pd !== 'string' || !Array.isArray(s.s) || !s.s.some(Boolean)) continue;
    let set = out.get(s.pd); if (!set) out.set(s.pd, set = new Set()); set.add(s.d);
  }
  return out;
}
/* начатая и не законченная тренировка (сохранённая, 14-workout-mode.js): отметка её дня; закончена, всё сделано, нет — null */
function weekLiveTag(o = typeof workoutLoad === 'function' ? workoutLoad() : null) {
  if (!o || o.ended || !(o.done > 0) || (Number.isInteger(o.total) && o.done >= o.total)) return null;
  return savedTagOf(o);
}
/* день программы сохранённой тренировки — по её отметке (что собрать и день) и коду своего плана в списке (18a-data-keep.js) */
function savedTagOf(o) {
  let a = null; try { a = JSON.parse(o.snap ? o.snap.ctx : o.stamp); } catch (e) { return null; }
  if (!Array.isArray(a)) return null;
  if (a[0] === 'program') { const d = prog && prog.days && prog.days[a[1]]; return d ? 'p:' + progDayKey(d) : null; }
  if (a[0] === 'custom') { const c = a.find(x => Array.isArray(x) && typeof x[0] === 'string' && S.customs.some(p => p.id === x[0])); return c ? 'c:' + c[0] : null; }
  return null;
}
/* состояние дней на неделе today: 'live' — идёт (не закончена), 'done' — сделано, '' — нет. cur — состояние кнопки открытого
   дня (workoutPlanState): подходы записаны в карточках и сделано не всё — тренировка идёт */
function weekStatus(days, today = todayKey(), {data = LOG.data, live = weekLiveTag(), cur = null} = {}) {
  const mon = mondayKey(today), sun = shiftKey(mon, 6), dates = tagDates(data), now = weekDayNow(days);
  return days.map(d => {
    if (d.tag === live || (now && d.tag === now.tag && cur && cur.kind === 'continue')) return 'live';
    const ds = dates.get(d.tag);
    return ds && [...ds].some(x => x >= mon && x <= sun) ? 'done' : '';
  });
}
/* какой день открыть: идущий, сегодняшний, следующий после сегодня, пропущенный раньше; всё сделано — -1 */
function weekPickIndex(days, st, today = todayKey()) {
  const live = st.indexOf('live'); if (live >= 0) return live;
  const wd = wdOfKey(today), ok = i => days[i].has && st[i] !== 'done';
  for (const f of [i => days[i].wd === wd, i => days[i].wd > wd, () => true]) { const i = days.findIndex((d, k) => ok(k) && f(k)); if (i >= 0) return i; }
  return -1;
}
/* выбранный день по журналу — один раз за день: сегодня день ещё не выбирали (или открыта другая программа) — выбрать.
   Вернёт true, если день или план сменились */
function weekLead(today = todayKey()) {
  const days = weekDays(), sig = weekSig(); if (!days || !sig) return false;
  let d = null, fresh = false;
  /* сегодня день уже выбран (сам или руками) — он и остаётся, даже если «Что собрать» переключали туда и обратно (k — какой) */
  if (S.dayPick && S.dayPick.d === today && S.dayPick.p === sig) {
    d = days.find(x => S.mode === 'program' ? x.i === S.dayPick.k : x.id === S.dayPick.k);
    if (!d) return false;
  } else {
    const st = weekStatus(days, today), i = weekPickIndex(days, st, today); d = days[i >= 0 ? i : 0];
    S.dayPick = {d:today, p:sig, k:S.mode === 'program' ? d.i : d.id}; fresh = true;
  }
  let moved = false;
  if (S.mode === 'program' && S.day !== d.i) { S.day = d.i; moved = true; }
  if (S.mode === 'custom' && S.custom !== d.id) { openCustom(d.id); moved = true; }
  if (moved || fresh) saveSettings();
  return moved;
}
/* день выбран руками (вкладка дня, план программы в своих планах) — держится до конца дня */
function weekPickMark(k = S.mode === 'program' ? S.day : S.custom) { const sig = weekSig(); if (sig) S.dayPick = {d:todayKey(), p:sig, k}; }

/* ---------- неделя цикла по сделанным неделям ---------- */
const CYC_BREAK = 28;
const cycDay = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v);
function cycOk(c) { return !!c && typeof c === 'object' && !Array.isArray(c) && cycDay(c.from) && Number.isInteger(c.w) && c.w >= 1 && c.w <= WEEKS.length; }
/* cyc = {from — понедельник начала счёта, w — неделя цикла в ту неделю, at — неделя, показанная последней, brk — последняя
   тренировка перед перерывом, после которого цикл начат заново}. tagOk — отметки дней этой программы, need — сколько тренировок
   засчитывают неделю. Вернёт {w, cyc} (cyc — новый, если цикл начат заново после перерыва) */
function cycWeek(cyc, tagOk, need, today = todayKey(), data = LOG.data) {
  const mon = mondayKey(today), weeks = new Map();
  let last = null;
  for (const [tag, ds] of tagDates(data)) if (tagOk(tag)) for (const d of ds) {
    if (d > today) continue;
    const m = mondayKey(d); let set = weeks.get(m); if (!set) weeks.set(m, set = new Set()); set.add(tag);
    if (!last || d > last) last = d;
  }
  if (last && Math.round((Date.parse(today) - Date.parse(last)) / 864e5) >= CYC_BREAK && cyc.brk !== last) return {w:1, cyc:{from:mon, w:1, brk:last}};
  let n = 0;
  for (let k = cyc.from, guard = 0; k < mon && guard < 1000; k = shiftKey(k, 7), guard++) if ((weeks.get(k) || new Set()).size >= need) n++;
  return {w:(cyc.w - 1 + n) % WEEKS.length + 1, cyc};
}
const cycNeed = n => Math.max(1, Math.ceil(n / 2));
/* неделя цикла программы; вернёт true, если она сменилась (или счёт начат — настройки записать) */
function weekSync(today = todayKey()) {
  const mon = mondayKey(today);
  /* настройки прежних версий: неделя — по календарю от weekFrom (как было до 4.126), дальше — по сделанным неделям; неделю
     поменяли не здесь (другая вкладка прежней версии, проверка) — счёт от неё, как при выборе руками */
  if (!cycOk(S.cyc) || S.cyc.at !== S.week) {
    let w = S.week;
    if (!cycOk(S.cyc) && cycDay(S.weekFrom)) { const n = Math.floor(Math.round((Date.parse(mon) - Date.parse(S.weekFrom)) / 864e5) / 7); w = ((n % WEEKS.length) + WEEKS.length) % WEEKS.length + 1; }
    S.cyc = {from:mon, w, at:w, ...(cycOk(S.cyc) && S.cyc.brk ? {brk:S.cyc.brk} : {})}; S.week = w;
    return true;
  }
  const r = cycWeek(S.cyc, tag => tag.startsWith('p:'), cycNeed(S.days), today), ch = r.w !== S.week || r.cyc !== S.cyc;
  S.cyc = {...r.cyc, at:r.w}; S.week = r.w;
  return ch;
}
/* неделя выбрана руками — счёт пойдёт от неё с этого понедельника */
function weekPick(w, today = todayKey()) { S.week = w; S.cyc = {from:mondayKey(today), w, at:w, ...(cycOk(S.cyc) && S.cyc.brk ? {brk:S.cyc.brk} : {})}; }
/* у своих планов программы — свой цикл (c.cyc, одинаковый у всех планов программы) и неделя плана (c.week) */
function cpCycSync(list = cpWeekList(), today = todayKey()) {
  if (!list) return false;
  const tags = new Set(list.map(c => 'c:' + c.id)), base = list.map(c => c.cyc).find(cycOk);
  const w0 = list.find(c => Number.isInteger(c.week))?.week || 1;
  let cyc = base && base.at === w0 ? base : {from:mondayKey(today), w:w0, at:w0, ...(base && base.brk ? {brk:base.brk} : {})};
  const r = cycWeek(cyc, t => tags.has(t), cycNeed(list.length), today);
  cyc = {...r.cyc, at:r.w};
  let ch = false;
  for (const c of list) {
    /* неделя, подходы которой записаны в плане, — та, с которой счёт начат (до первой смены недели) */
    if (!Number.isInteger(c.wb)) { c.wb = Number.isInteger(c.week) ? c.week : 1; ch = true; }
    if (JSON.stringify(c.cyc) !== JSON.stringify(cyc)) { c.cyc = {...cyc}; ch = true; }
    if (c.week !== r.w) { c.week = r.w; ch = true; }
  }
  return ch;
}
/* подходы своих планов программы по неделе цикла: насколько у упражнения на неделе плана (c.week) их больше или меньше, чем на
   неделе, с которой план записан (c.wb), — по тем же правилам, что в программе (prescribe: нагрузка и пик — подход прибавляется
   многосуставным, разгрузка — 60 %). Не программа, статодинамика — 0 */
function cycSetsDelta(ex, c) {
  if (!c || !cpDayOf(c) || !Number.isInteger(c.wb) || !Number.isInteger(c.week) || c.wb === c.week || !WEEKS[c.wb - 1] || !WEEKS[c.week - 1]) return 0;
  const E = effEquip(S.equip), now = prescribe(ex, WEEKS[c.week - 1], E), was = prescribe(ex, WEEKS[c.wb - 1], E);
  return now.static || was.static ? 0 : now.sets - was.sets;
}
/* перед отрисовкой своего плана: неделя программы и день — по журналу */
function weekLeadCustom(today = todayKey()) {
  if (S.mode !== 'custom' || S.view !== 'plan') return;
  const ch = cpCycSync(cpWeekList(), today);
  /* открыт другой план — параметры (цель, место, список планов) тоже его */
  if (weekLead(today)) { if (typeof renderSetup === 'function') renderSetup(); } else if (ch) saveSettings();
}
/* подсказка под неделями цикла: когда неделя переключается */
function weekAutoText() {
  return 'Неделя цикла переключается в понедельник, если на прошлой неделе сделано не меньше {n} из {m} тренировок; иначе неделя повторяется. После перерыва от 4 недель — снова «Вход». Выберите другую — счёт пойдёт от неё.'
    .replace('{n}', cycNeed(S.days)).replace('{m}', S.days);
}

/* ---------- вкладки дней ---------- */
/* вкладка: день недели, название, минуты или «сделано» (✓ — только глазами, диктору — слово) */
function weekTabHtml(d, on, done, attr, small) {
  return `<button type="button" role="tab" class="${on ? 'on' : ''}${done ? ' wk-done' : ''}" ${attr} aria-selected="${on}"><b>${WD[d.wd]}${done ? '<i class="wk-ok" aria-hidden="true"> ✓</i>' : ''}</b><span>${esc(d.name)}</span><small>${done ? 'сделано' : small}</small></button>`;
}
function weekTabsHtml(pr = prog) {
  const days = weekDays(), st = days ? weekStatus(days, todayKey(), {cur:weekCur()}) : [];
  return `<nav class="days" role="tablist" aria-label="Дни недели">${pr.days.map((d, i) => weekTabHtml(d, i === S.day, st[i] === 'done', `data-day="${i}"`, d.plan.items ? `≈${d.plan.minutes} мин` : 'нет упражнений')).join('')}</nav>`;
}
/* дни своих планов программы — над планом (Кира Н5: «Ср» и «Пт» у подписчицы были видны только в параметрах) */
function cpDaysHtml() {
  const days = S.mode === 'custom' ? weekDays() : null; if (!days) return '';
  const st = weekStatus(days, todayKey(), {cur:weekCur()});
  return `<nav class="days cp-days" role="tablist" aria-label="Дни программы">${days.map((d, i) => weekTabHtml(d, d.id === S.custom, st[i] === 'done', `data-cp-day="${d.id}"`,
    d.has ? `${S.customs.find(c => c.id === d.id).items.length} ${plural(S.customs.find(c => c.id === d.id).items.length, 'упражнение', 'упражнения', 'упражнений')}` : 'пусто')).join('')}</nav>`;
}
/* состояние кнопки открытого дня (14-workout-mode.js: workoutPlanState) */
function weekCur() { try { return typeof workoutPlanState === 'function' && plan && plan.items ? workoutPlanState() : null; } catch (e) { return null; } }

/* ---------- следующая тренировка ---------- */
/* следующая несделанная после открытого дня (или после сегодня) на этой неделе; дальше — первая на следующей неделе.
   after — день недели, после которого искать */
function weekNext(after = null, today = todayKey()) {
  const days = weekDays(); if (!days) return null;
  const st = weekStatus(days, today, {cur:weekCur()}), now = weekDayNow(days), from = after ?? Math.max(wdOfKey(today), now ? now.wd : -1);
  const ok = i => days[i].has && st[i] !== 'done' && st[i] !== 'live' && days[i] !== now;
  const i = days.findIndex((d, k) => ok(k) && d.wd > from);
  if (i >= 0) return {...days[i], next:false};
  const first = days.find(d => d.has);
  return first ? {...first, next:true} : null;
}
/* «Всё тело Б»: буква дня не переносится одна на строку */
const nbLast = t => String(t).replace(/ (\S{1,2})$/, '\u00a0$1');
const weekDayLabel = d => `${WD[d.wd]}, ${nbLast(d.name)}`;

/* ---------- строка над кнопкой (Артём Н3, Олег) ----------
   · тренировку открытого дня сегодня лучше не делать: вчера работали её мышцы (restTodayInfo, 13d-muscle-load.js) — «Сегодня
     лучше отдых: вчера уже работали … Следующая — Ср, Всё тело Б» (или «эту тренировку лучше сделать завтра»), кнопка — не
     синяя: она не зовёт тренироваться сегодня;
   · все тренировки недели сделаны — «Следующая — Пн, Всё тело А» на следующей неделе, кнопка тоже не синяя;
   · тренировка открытого дня сегодня сделана — «Следующая — Пт, Всё тело В».
   Возвращает {html, calm} — calm: кнопка «Начать» не синяя */
let weekRest = false;
/* строка «Сегодня лучше отдых» стоит над кнопкой — блок ниже плана только предлагает тренировку на отдохнувшие мышцы */
const weekRestShown = () => weekRest;
function weekLine(w) {
  weekRest = false;
  if (!w || (w.kind !== 'start' && w.kind !== 'done') || !plan || !plan.items) return null;
  const days = weekDays(), now = days ? weekDayNow(days) : null, today = todayKey();
  if (w.kind === 'done') {
    const nx = days && weekNext(); if (!nx) return null;
    return {html:`<p class="wk-line" id="wk-line">${esc((nx.next ? 'Следующая — {day}, на следующей неделе.' : 'Следующая — {day}.').replace('{day}', weekDayLabel(nx)))}</p>`, calm:false};
  }
  const info = typeof restTodayInfo === 'function' ? restTodayInfo(plan) : {groups:[]};
  const st = days ? weekStatus(days, today, {cur:w}) : null, all = st && days.every((d, i) => !d.has || st[i] === 'done'), first = days && days.find(d => d.has);
  if (all && first) return {html:`<p class="wk-line wk-rest" id="wk-line"><b>${'Все тренировки недели сделаны.'}</b> ${esc('Следующая — {day}, на следующей неделе.'.replace('{day}', weekDayLabel(first)))}</p>`, calm:true};
  if (!info.groups.length) return null;
  const list = info.groups.map(g => GN[g].toLowerCase()).join(', ');
  /* следующая — открытый день, если он не сделан (его и начнёт кнопка), иначе следующая несделанная */
  const tg = now && st[days.indexOf(now)] !== 'done' ? {...now, next:false} : now ? weekNext() : null;
  const next = !tg || (tg.wd === wdOfKey(today) && !tg.next) ? 'Эту тренировку лучше сделать завтра.'
    : (tg.next ? 'Следующая — {day}, на следующей неделе.' : 'Следующая — {day}.').replace('{day}', weekDayLabel(tg));
  weekRest = true;
  return {html:`<p class="wk-line wk-rest" id="wk-line"><b>${'Сегодня лучше отдых.'}</b> ${esc('Вчера уже работали: {list}.'.replace('{list}', list))} ${esc(next)}</p>`, calm:true};
}
/* «Начать: Ср — Всё тело Б» — кнопка называет день программы (Вера Н1); не программа — null */
function weekStartLabel() {
  const d = weekDayNow(); if (!d) return null;
  return 'Начать: {day} — {name}'.replace('{day}', WD[d.wd]).replace('{name}', esc(nbLast(d.name)));
}

/* ---------- экран итога: «Следующая: Ср · Всё тело Б» и «В календарь» (Олег, Вера Н1) ----------
   Только у программы на неделю (своей и своих планов программы); у разовой тренировки — как было. «В календарь» — то же окно,
   что под программой (16-ics.js: openIcs); с 4.127 — и у своих планов программы (программа по ссылке: icsOn) */
function weekFinishLine() {
  const fin = $('#wv-finish'); if (!fin) return;
  let box = $('#wv-finish-next');
  const d = weekDays() ? weekNext() : null;
  if (!d) { if (box) box.hidden = true; return; }
  if (!box) {
    box = document.createElement('p'); box.id = 'wv-finish-next'; box.className = 'wv-finish-next';
    const after = $('#wv-finish-cool') || $('#wv-finish-text'); after.after(box);
  }
  const text = (d.next ? 'Следующая: {day} · {name}, на следующей неделе.' : 'Следующая: {day} · {name}.').replace('{day}', WD[d.wd]).replace('{name}', nbLast(d.name));
  box.innerHTML = `<span id="wv-next-t">${esc(text)}</span>${typeof openIcs === 'function' && (S.mode === 'program' || (typeof icsOn === 'function' && icsOn())) ? ` <button type="button" class="wv-link" id="wv-finish-ics" aria-describedby="wv-next-t">${'В календарь'}</button>` : ''}`;
  box.hidden = false;
}

/* ---------- первый показ плана: путь к программе на неделю (Олег, шаг 2) ----------
   Над планом на день у нового человека (в журнале ещё ничего нет) — строка «Это тренировка на один день» и ссылка «Программа на
   неделю →»: та же смена «Что собрать», что в параметрах (data-set="mode"). Без нового экрана; строка уходит сама с первой записью
   в журнале или когда выбрана программа. После «Пропустить» над планом своя строка (frSkippedHtml) — эта не добавляется; с
   отметками «Здоровье» план и так начинается с длинной плашки «Здоровье» (сначала врач), и строка не добавляется тоже: при шрифте
   200 % она отодвигала первую карточку дальше 7 экранов (проверка 4.122 Б) */
function weekOfferHtml() {
  if (S.mode !== 'single' || S.view !== 'plan' || S.logPick || (S.frSkipped && S.goal === 'gentle') || (Array.isArray(S.health) && S.health.length)) return '';
  if (typeof journalDays === 'function' ? journalDays() : Object.values(LOG.data).some(ss => ss.some(s => s.s.some(Boolean)))) return '';
  return `<p class="wk-offer" id="wk-offer">${'Это тренировка на один день.'} <button type="button" class="fr-again" data-set="mode" data-v="program">${'Программа на неделю по дням →'}</button></p>`;
}

/* ---------- события ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('button'); if (!t) return;
  /* вкладка дня программы — выбор держится до конца дня (переключает её 12-motion-player.js) */
  if (t.dataset.day !== undefined && S.mode === 'program') { S.day = +t.dataset.day; weekPickMark(); return; }
  /* план программы в своих планах — тоже выбор дня */
  if (t.dataset.cpPlan) { const c = S.customs.find(p => p.id === t.dataset.cpPlan); if (c && cpWeekList(c)) S.dayPick = {d:todayKey(), p:'g:' + c.group, k:c.id}; return; }
  if (t.id === 'wv-finish-ics') { openIcs(); return; }
}, true);
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-cp-day]'); if (!t) return;
  const c = S.customs.find(p => p.id === t.dataset.cpDay); if (!c) return;
  openCustom(c.id); S.dayPick = {d:todayKey(), p:'g:' + c.group, k:c.id};
  regen();
  const b = document.querySelector(`[data-cp-day="${c.id}"]`); if (b) b.focus({preventScroll:true});
});
