/* ===================== ИЗБРАННОЕ И СВОЙ ПЛАН =====================
   Избранное — упражнения, отмеченные звёздочкой в атласе, в разборе движения или в карточке плана.
   Свой план — тренировка из упражнений, выбранных вручную (из избранного или по мышцам): порядок, подходы,
   повторы и отдых задаёт человек; по умолчанию дозировку подставляют цель, формат и уровень, как в обычном плане.
   Своих планов может быть несколько, у каждого имя. Журнал, разминка, подсказки веса и режим тренировки — общие. */
const CUSTOM_MAX = 12, CUSTOM_NAME = 40, CUSTOM_TEXT = 40, CUSTOM_NOTE = 400, ITEM_NOTE = 200;
const CUSTOM_REPS = /^(\d{1,3})(?:\s*[–-]\s*(\d{1,3}))?$/;
const CUSTOM_TEMPO = /^[0-9X]{1,2}-[0-9X]{1,2}-[0-9X]{1,2}-[0-9X]{1,2}$/;
const PLAN_KEYS = ['goal', 'format', 'level'];
/* у каждого своего плана — ещё свои мышцы и место (4.111; Дмитрий 9: мышцы были общими для всех своих планов, «Верх А»
   упрекал «не нагружены: квадрицепс», «Низ А» — «грудь, плечи»; Марина 1: место не сохранялось в план, и у ученика вместо
   гантелей дома была штанга зала). Как цель, формат и уровень: переключатели в параметрах правят открытый план, обычная
   тренировка и неделя держат свои (S.gen). Отметки «Что беречь» плана (protect) и неделя цикла (week) в S не переносятся —
   их читает сборка плана (buildPlanAt, protectOn в 11g-gentle.js) */
const PLAN_OWN = ['groups', 'place'], PLAN_ALL = PLAN_KEYS.concat(PLAN_OWN);
const planVal = v => Array.isArray(v) ? v.slice() : v;
/* мышцы плана: известные группы в порядке параметров; не список — null */
function cleanGroups(v) { return Array.isArray(v) ? GROUPS.map(g => g.id).filter(id => v.includes(id)) : null; }
/* мышцы по упражнениям плана (планы прежних версий): целевые группы его упражнений; пустой план — null */
function groupsOfItems(items) {
  const set = new Set((items || []).map(it => EXI[it.id] && EXI[it.id].g).filter(Boolean));
  return set.size ? GROUPS.map(g => g.id).filter(id => set.has(id)) : null;
}
/* отметки «Что беречь» плана: до загрузки 11g-gentle.js — строки как есть, потом — только известные (planProtectClean там же) */
function cleanPlanProtect(v) {
  if (!Array.isArray(v)) return [];
  const list = [...new Set(v.filter(x => typeof x === 'string' && /^\w{1,20}$/.test(x)))];
  return typeof protectNorm === 'function' ? protectNorm(list) : list;
}
let cpTab = null, cpOpen = new Set(), cpDel = false;
/* 4.120 (Руслан, прошлое 11): «абв» или «100» в «Повторов», затем касание «+» подходов или «Подходы, вес, заметка» —
   панель перерисовывалась, и в поле молча вставало прежнее «3». Невписанные повторы с сообщением помнятся до перерисовки
   (cpRepsPend[место] = {plan, id, text, msg | ask}): поле — с вписанным и с тем же сообщением; панель с таким полем не
   сворачивается — фокус в поле. Принятые повторы, «Как по цели», другой план или упражнение на месте — без памяти */
const cpRepsPend = {};
function cpRepsPending(slot) {
  const p = cpRepsPend[slot], c = customOf(), o = c && c.items[slot];
  if (p && (!o || p.plan !== c.id || p.id !== o.id)) { delete cpRepsPend[slot]; return null; }
  return p || null;
}
/* поиск в «Добавить упражнение» (searchExercises, 11i-search.js): запрос держится до перезагрузки страницы */
let cpQ = '';
/* в открытый свой план добавили из атласа или разбора поверх него — страница плана перерисуется, когда окно закроется */
let cpStale = false;
/* блок «Программа, для кого, заметка» раскрыли — остаётся раскрытым, когда панель перерисовывается (Enter в «Названии»
   и другие правки), до перезагрузки страницы */
let cpAboutOpen = false;
document.addEventListener('toggle', e => { if (e.target && e.target.classList && e.target.classList.contains('cp-about')) cpAboutOpen = e.target.open; }, true);

/* текст от человека или из чужого файла: без управляющих символов, с ограничением длины (переводы строк в заметках остаются) */
/* 4.116 (Ксения 9): и без символов направления текста (U+202A–202E, U+2066–2069): «‮» в названии разворачивал его задом
   наперёд — на картинке итога и в тексте плана. Обычный текст справа налево (иврит, арабский) остаётся как есть */
function cleanText(v, max, lines = false) {
  if (typeof v !== 'string') return '';
  return v.replace(lines ? /[\u0000-\u0009\u000B-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g, lines ? '' : ' ').replace(/[\u202A-\u202E\u2066-\u2069]/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, max);
}
/* вес: одно число на все подходы или по подходам; 0–500 кг, до тысячных килограмма (вписанное в фунтах — тем же числом
   фунтов; прежние версии округляли до 0,25 кг) */
function cleanKg(v, max = 500) {
  const list = (Array.isArray(v) ? v : [v]).map(x => typeof x === 'string' ? parseFloat(x.replace(',', '.')) : x)
    .filter(x => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= max).map(x => Math.round(x * 1000) / 1000).slice(0, 10);
  return list.length ? list : null;
}
/* ввод веса: «60», «62,5», «60 / 62,5 / 65», «60, 62,5, 65» — запятая с пробелом, пробел, «/» и «;» разделяют подходы,
   запятая внутри числа — десятичная */
function parseKgInput(text) {
  /* вписано в выбранных единицах (13-log.js: fromU), хранится в килограммах */
  return cleanKg(String(text || '').split(/\s*[;\/]\s*|,\s+|\s+/).map(x => x.trim()).filter(Boolean).map(x => { const n = parseFloat(x.replace(',', '.')); return Number.isFinite(n) ? fromU(n) : x; }));
}
/* повторы: «8», «8–12» или по подходам — «10/8/6/5» (через «/», «;», запятую или пробел; 2–10 значений; одинаковые
   сводятся к одному числу). Хранятся и выгружаются в файл плана строкой «10/8/6/5»; прежние версии такую строку
   отбрасывают и берут повторы по цели. Неверное — null */
function cleanReps(v) {
  if (typeof v !== 'string') return null;
  const s = v.trim(), m = s.match(CUSTOM_REPS);
  if (m) return +m[1] >= 1 && (!m[2] || +m[2] >= +m[1]) ? (m[2] ? `${+m[1]}–${+m[2]}` : String(+m[1])) : null;
  const parts = s.split(/\s*[\/;,]\s*|\s+/).filter(Boolean);
  if (parts.length < 2 || parts.length > 10 || !parts.every(p => /^\d{1,3}$/.test(p) && +p >= 1)) return null;
  const n = parts.map(Number);
  return n.every(x => x === n[0]) ? String(n[0]) : n.join('/');
}
function cleanCustomItem(it) {
  if (!it || !EXI[it.id]) return null;
  const o = {id:it.id};
  if (Number.isInteger(it.sets) && it.sets >= 1 && it.sets <= 10) o.sets = it.sets;
  /* суперсет своего плана: false — не в паре со следующим (Дмитрий 15: пары выбирает человек); без поля — пары по порядку */
  if (it.ss === false) o.ss = false;
  const reps = cleanReps(it.reps); if (reps) o.reps = reps;
  if (Number.isInteger(it.rest) && it.rest >= 0 && it.rest <= 600) o.rest = it.rest;
  const kg = it.kg != null ? cleanKg(it.kg, typeof kgMaxOf === 'function' ? kgMaxOf(EXI[it.id]) : 500) : null; if (kg) o.kg = kg;
  /* единица, в которой вписан вес (4.108): 'kg' | 'lb'; без неё (прежние версии и файлы) — килограммы */
  if (kg && (it.ku === 'kg' || it.ku === 'lb')) o.ku = it.ku;
  if (typeof it.tempo === 'string' && CUSTOM_TEMPO.test(it.tempo.trim().toUpperCase())) o.tempo = it.tempo.trim().toUpperCase();
  const note = cleanText(it.note, ITEM_NOTE, true); if (note) o.note = note;
  return o;
}
function cleanPlan(c, id) {
  /* имя по умолчанию (ключ auto, 11a-names.js) — на языке страницы; без имени — «Мой план» */
  const nm = cleanText(c.name, CUSTOM_NAME), auto = autoKey(c.auto, nm, 'plan') || (nm ? null : 'my');
  const ids = new Set(), out = {id, name:auto ? autoName(auto) : nm, ...(auto ? {auto} : {}),
    items:(Array.isArray(c.items) ? c.items : []).map(cleanCustomItem).filter(it => it && !ids.has(it.id) && ids.add(it.id)).slice(0, CUSTOM_MAX)};
  for (const [k, dict] of [['goal', GOALS], ['format', FORMATS], ['level', LEVELS]]) if (typeof c[k] === 'string' && dict[c[k]]) out[k] = c[k];
  for (const k of ['group', 'for', 'from']) { const v = cleanText(c[k], CUSTOM_TEXT); if (v) out[k] = v; }
  /* неделя цикла, из которой сохранён план (savePlansFrom): запас и процент в карточках — как в программе в ту неделю
     (Марина 3 — старое, перепроверка Игоря: в программе на неделе 2 запас «3», в сохранённом плане — «2–3») */
  if (Number.isInteger(c.week) && c.week >= 1 && c.week <= WEEKS.length) out.week = c.week;
  const gauto = out.group && autoKey(c.gauto, out.group, 'group'); if (gauto) { out.group = autoName(gauto); out.gauto = gauto; }
  const note = cleanText(c.note, CUSTOM_NOTE, true); if (note) out.note = note;
  /* 4.111: мышцы, место (код места на этом устройстве), отметки «Что беречь», с которыми план пришёл, и неделя цикла */
  const gs = cleanGroups(c.groups); if (gs) out.groups = gs;
  if (typeof c.place === 'string' && /^[\w-]{1,40}$/.test(c.place)) out.place = c.place;
  const pr = cleanPlanProtect(c.protect); if (pr.length) out.protect = pr;
  if (Number.isInteger(c.week) && c.week >= 1 && c.week <= WEEKS.length) out.week = c.week;
  /* 4.126: счёт недель цикла у своих планов программы (11n-week-days.js: cpCycSync) — в файл и ссылку не уходит */
  const cy = c.cyc, day = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v), wk = v => Number.isInteger(v) && v >= 1 && v <= WEEKS.length;
  if (cy && typeof cy === 'object' && day(cy.from) && wk(cy.w)) out.cyc = {from:cy.from, w:cy.w, ...(wk(cy.at) ? {at:cy.at} : {}), ...(day(cy.brk) ? {brk:cy.brk} : {})};
  /* неделя, подходы которой записаны в плане (с неё план пришёл или сохранён) */
  if (wk(c.wb)) out.wb = c.wb;
  return out;
}
/* настройки из хранилища или резервной копии: только известные упражнения и разумные значения */
function ensureCustoms(s) {
  s.fav = Array.isArray(s.fav) ? [...new Set(s.fav.filter(id => typeof id === 'string' && EXI[id]))] : [];
  const seen = new Set();
  s.customs = (Array.isArray(s.customs) ? s.customs : []).filter(c => c && typeof c.id === 'string' && /^[\w-]{1,24}$/.test(c.id) && !seen.has(c.id) && seen.add(c.id)).map(c => cleanPlan(c, c.id));
  if (!s.customs.length) s.customs.push({id:'c1', name:autoName('my'), auto:'my', items:[]});
  if (!s.customs.some(c => c.id === s.custom)) s.custom = s.customs[0].id;
  /* последний выбранный в «+ В свой план» план: удалён или испорчен — забывается, первым в списке станет открытый */
  if (!s.customs.some(c => c.id === s.cpLast)) s.cpLast = null;
  if (!MODES[s.mode]) s.mode = 'single';
  s.author = cleanText(s.author, CUSTOM_TEXT);
  /* цель, формат и уровень обычных планов, пока открыт свой план (у своего — свои) */
  const g = s.gen && typeof s.gen === 'object' ? s.gen : {};
  s.gen = {goal:GOALS[g.goal] ? g.goal : s.goal, format:FORMATS[g.format] ? g.format : s.format, level:LEVELS[g.level] ? g.level : s.level,
    /* мышцы и место обычных планов (4.111); прежние версии их не хранили — общие, какие есть */
    groups:cleanGroups(g.groups) || (Array.isArray(s.groups) ? s.groups.slice() : []), place:typeof g.place === 'string' && /^[\w-]{1,40}$/.test(g.place) ? g.place : s.place};
  return s;
}
/* Пустой «Мой план» — заготовка: он есть, только пока своих планов нет. Пришли планы (загрузка, сохранение) — заготовка
   уходит, первым в списке и открытым становится пришедший (Кира 11, Дмитрий 23: «выбран пустой „Мой план“, сохранённый —
   второй кнопкой», «на новом телефоне остаётся пустой „Мой план“»). Переименованный или с упражнениями — не заготовка. */
const idleMy = c => c.auto === 'my' && !c.items.length && !c.group && !c.for && !c.note && !c.from;
/* имена своих планов, которые останутся, когда добавятся новые: пустая заготовка «Мой план» уйдёт (dropEmptyMy) — её имя
   не занято (4.119, Ксения 5: план «Мой план» из файла получал имя «Мой план (2)», а первого «Мой план» уже не было) */
function keptPlanNames(s = S) { return s.customs.filter(c => !idleMy(c)).map(c => c.name); }
function dropEmptyMy(s = S) {
  if (s.customs.length < 2 || !s.customs.some(idleMy)) return false;
  const was = s.custom;
  s.customs = s.customs.filter(c => !idleMy(c));
  if (!s.customs.some(c => c.id === was)) s.custom = s.customs[0].id;
  if (!s.customs.some(c => c.id === s.cpLast)) s.cpLast = null;
  return true;
}
function newPlanId() { let id; do id = 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); while (S.customs.some(c => c.id === id)); return id; }
function customOf(s = S) { return s.customs.find(c => c.id === s.custom) || s.customs[0]; }

/* У каждого своего плана свои цель, формат и уровень: план выглядит одинаково у тренера и у ученика.
   Переключатели в параметрах правят открытый план; обычная тренировка и неделя держат свои (S.gen). */
function loadPlanSettings() {
  const c = customOf();
  for (const k of PLAN_KEYS) { if (!c[k]) c[k] = S[k]; S[k] = c[k]; }
  /* мышцы плана прежних версий — по его упражнениям; пустой план — те, что выбраны сейчас */
  if (!Array.isArray(c.groups)) c.groups = groupsOfItems(c.items) || S.groups.slice();
  S.groups = c.groups.slice();
  /* место плана прежних версий (или удалённое) — то, где человек сейчас */
  if (!c.place || !S.places.some(p => p.id === c.place)) c.place = S.place;
  if (S.place !== c.place) { S.place = c.place; ensurePlaces(S); }
  gentleNoStatic();
}
function storePlanSetting(k) {
  if (!PLAN_ALL.includes(k)) return;
  if (S.mode === 'custom') customOf()[k] = planVal(S[k]); else S.gen[k] = planVal(S[k]);
}
function switchModeSettings(prev) {
  if (prev !== 'custom' && S.mode === 'custom') { for (const k of PLAN_ALL) S.gen[k] = planVal(S[k]); loadPlanSettings(); }
  else if (prev === 'custom' && S.mode !== 'custom') {
    for (const k of PLAN_ALL) if (S.gen[k] !== undefined) S[k] = planVal(S.gen[k]);
    ensurePlaces(S);
    gentleNoStatic();
  }
}
/* неделя цикла своего плана (сохранённого из недели программы или пришедшего с ней); программа — своя неделя; иначе null */
function planWeek() {
  if (S.mode === 'program') return WEEKS[S.week - 1] || null;
  const c = S.mode === 'custom' ? customOf() : null;
  return c && c.week ? WEEKS[c.week - 1] || null : null;
}
function planWeekNo() { const w = planWeek(); return w ? WEEKS.indexOf(w) + 1 : null; }
function openCustom(id) {
  const prev = S.mode; if (id) S.custom = id;
  S.mode = 'custom'; S.view = 'plan'; S.day = 0; cpOpen = new Set(); cpDel = false;
  if (prev === 'custom') loadPlanSettings(); else switchModeSettings(prev);
}
ensureCustoms(S);
if (S.mode === 'custom') loadPlanSettings();
/* сообщение о замене формата при запуске держится до первого действия */
fmtNoteFresh = false;

/* ---------- избранное ---------- */
const isFav = id => S.fav.includes(id);
function toggleFav(id) {
  if (!EXI[id]) return;
  S.fav = isFav(id) ? S.fav.filter(x => x !== id) : S.fav.concat(id);
  saveSettings(); refreshFav(id);
}
function favLabel(on) { return on ? 'Убрать из избранного' : 'В избранное'; }
function favButton(id, text = false) {
  const on = isFav(id);
  return `<button type="button" class="fav${on ? ' on' : ''}${text ? ' fav-t' : ''}" data-fav="${id}" aria-pressed="${on}" aria-label="${favLabel(on)}: ${esc(exNameHere(EXI[id]))}" title="${favLabel(on)}"><span class="fav-i" aria-hidden="true">${on ? '★' : '☆'}</span>${text ? `<span class="fav-l">${on ? 'В избранном' : 'В избранное'}</span>` : ''}</button>`;
}
/* звёздочки обновляются на месте: анимации и открытые панели не перестраиваются */
function refreshFav(id) {
  const on = isFav(id);
  for (const b of document.querySelectorAll(`[data-fav="${id}"]`)) {
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.setAttribute('title', favLabel(on));
    b.setAttribute('aria-label', `${favLabel(on)}: ${exNameHere(EXI[id])}`);
    const i = b.querySelector('.fav-i'); if (i) i.textContent = on ? '★' : '☆';
    const l = b.querySelector('.fav-l'); if (l) l.textContent = on ? 'В избранном' : 'В избранное';
  }
  const n = document.querySelector('[data-cp-tab="fav"] small'); if (n) n.textContent = S.fav.length || '';
  const c = document.querySelector('.at-favn'); if (c) c.textContent = S.fav.length;
  if (S.view === 'plan' && S.mode === 'custom' && (cpTab || 'fav') === 'fav' && $('#cp-list')) $('#cp-list').innerHTML = customListHtml();
}

/* ---------- свой план: правка ---------- */
const customHas = id => customOf().items.some(it => it.id === id);
function customAdd(id) {
  const c = customOf();
  if (!EXI[id] || customHas(id) || c.items.length >= CUSTOM_MAX) return false;
  c.items.push({id}); planUndo = null; saveSettings(); return true;
}
/* Новый свой план — как по кнопке «+ План»: «План N» (первый свободный номер), пустой. Цель, формат и уровень — те, что
   сейчас в параметрах (S[k]): в своём плане это настройки открытого плана, вне его — обычной тренировки (S.gen хранит их
   только пока открыт свой план, а вне его может отставать от S[k]). Программу (group) новый план берёт у открытого,
   как «+ План», только когда свой план открыт: из обычной тренировки план не попадает в чужую программу. */
function newCustomPlan() {
  const c = customOf(), taken = new Set(S.customs.map(p => p.name));
  let n = S.customs.length + 1; while (taken.has('План ' + n)) n++;
  return {id:newPlanId(), name:'План ' + n, auto:'plan:' + n, items:[], ...(S.mode === 'custom' && c.group ? {group:c.group, ...(c.gauto ? {gauto:c.gauto} : {})} : {}), ...Object.fromEntries(PLAN_ALL.map(k => [k, planVal(S[k])]))};
}
/* «+ В свой план» в атласе и в разборе: в выбранный план (planId) или в новый (planId пустой). Открытый план, режим
   и вид не меняются (S.custom, S.mode, S.view). Добавленное запоминает план первым в списке (S.cpLast). */
function customAddTo(id, planId) {
  if (!EXI[id]) return null;
  let c = planId ? S.customs.find(p => p.id === planId) : null, created = false;
  if (planId && !c) return null;
  if (!c) { c = newCustomPlan(); S.customs.push(c); created = true; }
  const has = c.items.some(it => it.id === id), full = !has && c.items.length >= CUSTOM_MAX;
  if (!has && !full) { c.items.push({id}); S.cpLast = c.id; }
  saveSettings();
  return {plan:c, added:!has && !full, created, has, full};
}
/* «Открыть план →» под сообщением; у только что созданного плана — «Открыть и назвать →»: план открывается с курсором
   в поле имени, имя выделено — как у «+ План» в параметрах (Дмитрий 16: из атласа создавался «План 2», а переименовать
   можно было только найдя поле в параметрах) */
function cpGoLabel(btn, created, short) {
  if (!btn) return;
  if (created) btn.dataset.cpName = '1'; else delete btn.dataset.cpName;
  btn.textContent = short ? (created ? 'Открыть и назвать' : 'Открыть план') : created ? 'Открыть и назвать →' : 'Открыть план →';
}
function customAddMsg(r) {
  const name = r.plan.name;
  return r.created ? `Создан план «${name}», упражнение добавлено.` : r.added ? `Добавлено в план: ${name}.`
    : r.has ? `Уже в плане: ${name}.` : `План «${name}» полон: в нём уже ${CUSTOM_MAX} упражнений.`;
}
/* порядок в списке: последний выбранный, без него — открытый, дальше — как в параметрах */
function cpPickOrder() {
  const first = S.customs.find(c => c.id === S.cpLast) || customOf();
  return [first, ...S.customs.filter(c => c !== first)];
}
function customMove(slot, d) {
  const items = customOf().items, j = slot + d;
  if (slot < 0 || j < 0 || slot >= items.length || j >= items.length) return;
  [items[slot], items[j]] = [items[j], items[slot]]; planUndo = null;
  const a = cpOpen.has(slot), b = cpOpen.has(j); cpOpen.delete(slot); cpOpen.delete(j); if (a) cpOpen.add(j); if (b) cpOpen.add(slot);
  saveSettings();
}
/* убирает упражнение из открытого плана; «Убрано: … Вернуть» на его месте — planRemove (12c-swap.js) */
function customRemove(slot) {
  const items = customOf().items; items.splice(slot, 1);
  cpOpen = new Set([...cpOpen].filter(i => i !== slot).map(i => i > slot ? i - 1 : i)); saveSettings();
}
function customSet(slot, key, value) {
  const items = customOf().items, it = items[slot]; if (!it) return;
  const next = {...it}, clear = value === null || value === undefined || value === '';
  if (clear) delete next[key]; else next[key] = value;
  const ok = cleanCustomItem(next);
  if (!ok || (!clear && !(key in ok))) return;   /* неверное значение не стирает прежнее */
  items[slot] = ok; planUndo = null; saveSettings();
}

/* повторы из поля «Повторов»: «8–12» или пирамида «10/8/6/5» — она задаёт и число подходов (четыре числа — четыре
   подхода); неверное — false, прежнее значение остаётся.
   4.114 (Руслан 11): пирамида «5/4/3/2/1/1/1» дала 7 подходов, а после «2» их оставалось 7 — теперь, если число подходов
   задала пирамида и его не меняли, одно число повторов возвращает прежнее число подходов (cpSetsBefore) */
const cpSetsBefore = {};
function customSetReps(slot, text) {
  const items = customOf().items, cur = items[slot];
  const ok = cleanCustomItem({id:cur?.id, reps:text});
  if (!ok || !ok.reps) return false;
  const was = repsPlanOf(cur.reps), list = ok.reps.includes('/');
  if (list && !was) cpSetsBefore[slot] = {id:cur.id, sets:cur.sets};
  customSet(slot, 'reps', ok.reps);
  if (list) customSet(slot, 'sets', ok.reps.split('/').length);
  else if (was && items[slot].sets === was.length && cpSetsBefore[slot] && cpSetsBefore[slot].id === cur.id) customSet(slot, 'sets', cpSetsBefore[slot].sets ?? null);
  if (!list) delete cpSetsBefore[slot];
  return true;
}
/* повторы, вписанные в «Повторов»: что не так ({msg}), о чём переспросить ({ask}) или null — всё в порядке.
   Пределы — те же, что у журнала (repsDoubt, 13-log.js: с весом больше 50 — переспрос, без веса — больше 150) */
function cpRepsCheck(slot, text) {
  const t = String(text || '').trim(), it = plan && plan.items && plan.items.find(x => x.slot === slot);
  if (!t) return {msg:'Впишите повторы: число, диапазон «8–12» или по подходам «10/8/6/5».'};
  if (/^[−–-]/.test(t)) return {msg:'Повторов не может быть меньше одного.'};
  if (!cleanReps(t)) return {msg:/^[\d\s\/;,–-]+$/.test(t) ? 'Повторов — от 1 до 999: число, диапазон «8–12» или по подходам «10/8/6/5».' : 'Впишите повторы числом, например 8, «8–12» или «10/8/6/5».'};
  const n = Math.max(...(t.match(/\d+/g) || ['0']).map(Number)), heavy = !!it && (loadType(it.ex) === 'kg' || (!!it.rx.kgPlan && loadType(it.ex) !== 'none')); /* доп. вес без веса в плане — как без веса */
  const lim = heavy ? REPS_LIMIT.kg : REPS_LIMIT.none;
  return n > lim ? {ask:`${heavy ? 'Для подхода с весом это необычно много повторов.' : 'Это необычно много повторов для одного подхода.'} ${'Оставить'} ${n}?`, n} : null;
}
/* сообщение под «Повторов»: что не так или переспрос «Оставить 100?» с кнопкой */
function cpRepsErrHtml(slot, p) { return p.msg ? esc(p.msg) : `${esc(p.ask)} <button type="button" class="link" data-cp-reps-yes="${slot}">${'Оставить'}</button>`; }
/* Пары суперсетов своего плана (Дмитрий 15: «хочу выбрать пары сам, остальное — классикой»): по порядку плана упражнение
   берёт в пару следующее, если у него нет «не в паре со следующим» (ss: false); такое — отдельное упражнение со своими
   подходами и отдыхом. Без отметок — соседние пары, как раньше. list — упражнения плана по порядку, itemOf(k) — его запись */
function customPairs(list, itemOf) {
  const out = [];
  for (let k = 0; k < list.length;) {
    const o = itemOf(k) || {};
    if (o.ss !== false && k + 1 < list.length) { out.push([list[k], list[k + 1]]); k += 2; } else { out.push([list[k]]); k++; }
  }
  return out;
}
/* дозировка по цели и формату, поверх — правка человека (кроме статодинамики: там серии заданы методом) */
/* 4.120 (Руслан 2): свой план «Сила» (присед 5 × 3 по 200 кг, становая 230) в месте «Дом» — присед заменён гоблет-
   приседаниями (11-planner.js: аналог того, чего здесь нет), а вес плана переносился на гантель: «Гоблет-приседания 5 × 3 ·
   200 кг», «Разминка к 200 кг», в поле «Вес гантели, кг» — 200. Вес плана переносится на замену только с тем же снарядом
   (штанга → штанга, тот же тренажёр); с другим — веса в плане нет, и замена начинается, как первая запись: «Подберите вес».
   to — упражнение в плане, ids — его снаряд в этом месте (chosenEquip) */
function sameLoadGear(fromId, to, ids) {
  const from = EXI[fromId]; if (!from || !to) return false;
  if (from.id === to.id) return true;
  if (loadType(from) !== loadType(to)) return false;
  const w = l => [...new Set(l.filter(i => WEIGHTED.has(i)))], a = w(from.eq.flat()), b = w(Array.isArray(ids) ? ids : to.eq.flat());
  return b.length > 0 && b.every(i => a.includes(i));
}
/* c — свой план (у своих планов программы подходы меняются с неделей цикла, как в программе: 11n-week-days.js, cycSetsDelta) */
function customRx(rx, o, ex, ids, c = null) {
  if (!o) return rx;
  const r = {...rx};
  if (!rx.static) {
    if (o.sets) r.sets = o.sets;
    /* 4.126 (Кира Н5): неделя цикла своих планов программы растёт — на неделях нагрузки и пика подход прибавляется, в разгрузку
       подходов меньше, как в программе; в плане — прежнее число (setsOwn: его показывает и правит редактор) */
    const wd = o.sets && !rx.circ && c && typeof cycSetsDelta === 'function' ? cycSetsDelta(ex, c) : 0;
    if (wd) { r.setsOwn = o.sets; r.sets = Math.max(1, Math.min(10, o.sets + wd)); r.wkSets = c.week; }
    /* процент от максимума — по своим повторам плана (Руслан 14; пирамида — от меньшего до большего, loadAt, 11-planner.js) */
    if (o.reps && !ex.kind) { r.reps = o.reps; r.work = midOf(o.reps) * GOALS[S.goal].rep * (ex.uni ? 2 : 1); if (rx.loadAt) r.load = rx.loadAt(o.reps); }
    if (o.rest !== undefined) r.rest = o.rest;
    if (o.tempo && !ex.kind) { r.tempo = o.tempo; r.tempoOwn = true; }
  }
  /* вес и заметка тренера — и в статодинамике */
  if (o.kg && sameLoadGear(o.id, ex, ids)) { r.kgPlan = o.kg; r.kgU = o.ku || 'kg'; }
  if (o.note) r.coachNote = o.note;
  r.edited = r.sets !== rx.sets || r.reps !== rx.reps || r.rest !== rx.rest || r.tempo !== rx.tempo || !!o.kg || !!o.note;
  return r;
}
/* вес по плану для подхода k (с нуля): список короче подходов — последний вес повторяется */
const planKg = (rx, k) => rx && rx.kgPlan ? rx.kgPlan[Math.min(k, rx.kgPlan.length - 1)] : null;
function planKgText(list) { return list.every(v => v === list[0]) ? fmtKg(list[0]) : list.map(fmtKg).join(' / '); }
/* вес по плану — в выбранной единице: вписанный в другой — ближайший шаг снаряда (13-log.js: hereKg), 200 кг в фунтах — 440 */
function planKgsHere(it) { return it.rx.kgPlan.map(v => hereKg(v, it.rx.kgU || 'kg', it)); }

/* подсказки по составу: выбранные мышцы без упражнений и заметный перекос жимов и тяг, передней и задней поверхности бедра */
function customHints(p) {
  const out = [], v = g => p.gvol[g] || 0;
  const idle = S.groups.filter(g => g !== 'cardio' && v(g) < 1);
  if (idle.length) out.push(`Пока не нагружены: ${idle.map(g => GN[g].toLowerCase()).join(', ')}. Добавьте упражнение ниже — или снимите эти мышцы в параметрах.`);
  /* перекос — по основным упражнениям (не по вспомогательной работе) и только когда в плане есть обе стороны:
     день «только жим» или «только тяга» — осознанный выбор */
  const sets = g => p.items.filter(it => g.includes(it.ex.g)).reduce((a, it) => a + (it.rounds || it.rx.sets), 0);
  const push = sets(['chest', 'shoulders']), pull = sets(['back']);
  if (pull >= 1 && push >= 4 && push > pull * 2.5) out.push('Жимов заметно больше, чем тяг. Плечевым суставам полезен баланс: добавьте тягу для спины — горизонтальную или вертикальную.');
  else if (push >= 1 && pull >= 4 && pull > push * 2.5) out.push('Тяг заметно больше, чем жимов. Для баланса добавьте жим — для груди или плеч.');
  return out;
}

/* ---------- отрисовка ---------- */
/* список своих планов: без программы — сверху, программы — группами со своим заголовком */
function customListsHtml() {
  const c = customOf(), groups = [...new Set(S.customs.map(p => p.group || ''))].sort((a, b) => (a ? 1 : 0) - (b ? 1 : 0));
  const chip = p => `<button type="button" class="place${p.id === c.id ? ' on' : ''}" data-cp-plan="${p.id}" aria-pressed="${p.id === c.id}"><b>${esc(p.name)}</b><small>${p.items.length ? p.items.length + ' ' + plural(p.items.length, 'упражнение', 'упражнения', 'упражнений') : 'пусто'}</small></button>`;
  return groups.map(g => `${g ? `<p class="cp-group">${esc(g)}</p>` : ''}<div class="places cp-plans" role="group" aria-label="${g ? esc(g) : 'Свои планы'}">${S.customs.filter(p => (p.group || '') === g).map(chip).join('')}</div>`).join('');
}
/* 4.116 (Майк 3): после ввода названия первое касание терялось — изменение поля (change, когда фокус уходит) перерисовывало
   параметры и план, и то, чего касался палец, исчезало до click: «Программа, для кого, заметка» открывалась со второго
   касания, имя спортсмена после программы не вводилось. Теперь изменение сохраняется сразу, а на экране — после этого
   касания (его click), и поля с раскрывающимся блоком не заменяются: обновляются список планов, подсказки программ и план */
function cpAfterTap(fn) {
  if (typeof addEventListener !== 'function') return fn();
  let done = false;
  const go = () => { if (done) return; done = true; removeEventListener('click', late, true); removeEventListener('keydown', go, true); clearTimeout(t); fn(); };
  const late = () => setTimeout(go, 0);
  addEventListener('click', late, true); addEventListener('keydown', go, true);
  const t = setTimeout(go, 700);
}
function cpSetupPatch() {
  if (S.mode !== 'custom') return;
  const box = $('#cp-lists'), dl = $('#cp-groups');
  if (box) box.innerHTML = customListsHtml();
  if (dl) dl.innerHTML = [...new Set(S.customs.map(p => p.group).filter(Boolean))].map(g => `<option value="${esc(g)}"></option>`).join('');
  if (S.view === 'plan') renderPlan();
}
function customSetupHtml() {
  const c = customOf(), lists = customListsHtml();
  const known = [...new Set(S.customs.map(p => p.group).filter(Boolean))];
  return `<div id="cp-lists">${lists}</div>` + `<div class="cp-acts"><button type="button" class="place place-add" data-cp-new="1">+ План</button><button type="button" class="btn-ghost" data-cp-copy="1">Копия плана</button><button type="button" class="btn-ghost" data-cp-import="1">${ICON.load}<span>Загрузить план</span></button></div>`
    + `<div class="place-tools"><label class="place-name">Название<input id="cp-name" type="text" maxlength="${CUSTOM_NAME}" value="${esc(c.name)}" autocomplete="off"></label>`
    + (S.customs.length > 1 ? `<button type="button" class="place-del${cpDel ? ' armed' : ''}" data-cp-del="1">${cpDel ? 'Точно удалить?' : 'Удалить план'}</button>${cpDel ? `<button type="button" class="place-del del-no" data-cp-del-no="1">${'Отмена'}</button>` : ''}` : '') + `</div>`
    + `<details class="cp-about"${c.group || c.for || c.note || cpAboutOpen ? ' open' : ''}><summary>Программа, для кого, заметка</summary><div class="cp-about-f">
        <label class="place-name">Программа<input id="cp-group" type="text" maxlength="${CUSTOM_TEXT}" list="cp-groups" value="${esc(c.group || '')}" placeholder="Например: Сила, неделя 1" autocomplete="off"><datalist id="cp-groups">${known.map(g => `<option value="${esc(g)}"></option>`).join('')}</datalist></label>
        <label class="place-name">Для кого<input id="cp-for" type="text" maxlength="${CUSTOM_TEXT}" value="${esc(c.for || '')}" placeholder="Имя ученика" autocomplete="off"></label>
        <label class="place-name cp-pnote">Заметка к плану<textarea id="cp-pnote" rows="2" maxlength="${CUSTOM_NOTE}" placeholder="Цель, самочувствие, что важно в этой тренировке">${esc(c.note || '')}</textarea></label>
        ${c.from ? `<p class="f-note">От кого: ${esc(c.from)}</p>` : ''}
      </div></details>`;
}
function customRowHtml(ex, E) {
  const here = available(ex, E), inPlan = customHas(ex.id), full = customOf().items.length >= CUSTOM_MAX, name = exName(ex, here ? E : effEquip(EQUIP.map(e => e.id)));
  /* 4.125 (Елена Н8): в своём плане, но в план не вошло («Бережный режим: нечем заменить») — не галочка, а как есть */
  const lost = inPlan && typeof plan !== 'undefined' && plan && plan.custom && (plan.lost || []).some(x => x.id === ex.id);
  const add = lost ? `<button type="button" class="cp-addb in lost" disabled>${available(ex, plan.E) ? 'Не вошло: нечем заменить' : 'Не вошло: нет инвентаря'}</button>`
    : inPlan ? `<button type="button" class="cp-addb in" disabled>✓ В плане</button>`
    : full ? `<button type="button" class="cp-addb" disabled>Не больше ${CUSTOM_MAX}</button>`
    : `<button type="button" class="cp-addb" data-cp-add="${ex.id}" aria-label="Добавить в план: ${esc(name)}">+ В план</button>`;
  return `<li class="cp-row${here ? '' : ' away'}">${favButton(ex.id)}<button type="button" class="cp-open" data-cp-open="${ex.id}" aria-haspopup="dialog" aria-controls="motion-view" aria-label="${'Разобрать технику'}: ${esc(name)}"><b>${esc(name)}</b><small>${esc([here ? equipLine(ex, E) : 'здесь нет инвентаря — в плане будет замена', ex.pri.slice(0, 2).map(m => MUSCLE_NAMES[m].toLowerCase()).join(', ')].filter(Boolean).join(' · '))}${ex.lvl >= 3 ? ' · сложное' : ''}${unfitHtml(ex, true)}</small></button>${add}</li>`;
}
/* найденное поиском «Добавить упражнение»: весь каталог (и то, чего здесь нет, — в плане будет замена), по 8, остальное —
   по кнопке; ничего — ближайшие по написанию */
function customFoundHtml() {
  const E = effEquip(S.equip), R = searchExercises(cpQ), note = searchNoteText(R);
  if (!R.list.length) {
    const near = R.near.map(ex => `<button type="button" class="link" data-cp-q="${esc(exNameHere(ex))}">${esc(exNameHere(ex))}</button>`).join(' · ');
    return `<li class="cp-none">Ничего не нашлось.${near ? ` Похожие по написанию: ${near}` : ' Проверьте написание или попробуйте другое слово.'}</li>`;
  }
  const rows = R.list.map((ex, i) => customRowHtml(ex, E).replace('<li class="cp-row', i >= 8 ? '<li hidden data-cp-g="q" class="cp-row' : '<li class="cp-row'));
  return `<li class="cp-gh">${'Найдено: {n}'.replace('{n}', R.list.length)}${note ? ` <small>${esc(note)}</small>` : ''}</li>` + rows.join('')
    + (R.list.length > 8 ? `<li class="cp-morel"><button type="button" class="link" data-cp-more="q">${'Ещё {n}'.replace('{n}', R.list.length - 8)}</button></li>` : '');
}
function customListHtml() {
  if (cpQ.trim()) return customFoundHtml();
  const E = effEquip(S.equip), tab = cpTab || (S.fav.length ? 'fav' : 'groups');
  if (tab === 'fav') {
    if (!S.fav.length) return `<li class="cp-none">Избранного пока нет. Отметьте упражнения звёздочкой ☆ — здесь, в атласе мышц или в разборе движения.</li>`;
    return S.fav.map(id => customRowHtml(EXI[id], E)).join('');
  }
  if (!S.groups.length) return `<li class="cp-none">Отметьте мышцы в параметрах — здесь появятся упражнения для них.</li>`;
  return S.groups.map(g => {
    const list = cpGroupList(g, E);
    /* по шесть на группу, остальное — по кнопке: на телефоне список не превращается в ленту */
    const rows = list.map((ex, i) => customRowHtml(ex, E).replace('<li class="cp-row', i >= 6 ? `<li hidden data-cp-g="${g}" class="cp-row` : '<li class="cp-row'));
    return list.length ? `<li class="cp-gh">${esc(GN[g])} <small>${list.length}</small></li>` + rows.join('') + (list.length > 6 ? `<li class="cp-morel"><button type="button" class="link" data-cp-more="${g}">${'Ещё {n}'.replace('{n}', list.length - 6)}</button></li>` : '') : '';
  }).join('') || `<li class="cp-none">Для этих мышц здесь нет упражнений — добавьте инвентарь места.</li>`;
}
/* 4.128 (Кира Н3: дома под «Ягодицы» — только два мостика, хотя у выпадов, румынской тяги и приседаний ягодичные — основные): в
   группе мышц — упражнения, где она целевая, и после них те, где её мышца основная (как считает и подбор, groupsOf; так же
   проверяется «нечем нагрузить» — emptyBodyGroups). Кардио — только своё */
function cpGroupList(g, E) {
  const lvlMax = S.level === 'beg' ? 2 : 3;
  return EX.filter(ex => (ex.g === g || (g !== 'cardio' && ex.pri.some(m => MUSCLE_GROUP[m] === g))) && available(ex, E) && ex.lvl <= lvlMax)
    .sort((a, b) => (fitsBody(a) ? 0 : 1) - (fitsBody(b) ? 0 : 1) || (a.g === g ? 0 : 1) - (b.g === g ? 0 : 1) || (a.type === 'c' ? 0 : 1) - (b.type === 'c' ? 0 : 1) || (EX_W[b.id] ?? 1) - (EX_W[a.id] ?? 1));
}
function customAddHtml() {
  const tab = cpTab || (S.fav.length ? 'fav' : 'groups'), E = effEquip(S.equip);
  const nG = new Set(S.groups.flatMap(g => cpGroupList(g, E).map(ex => ex.id))).size;
  const t = (id, label, n) => `<button type="button" role="tab" data-cp-tab="${id}" aria-selected="${tab === id}" class="${tab === id ? 'on' : ''}">${label} <small>${n || ''}</small></button>`;
  return `<section class="cp-add" id="cp-add" aria-labelledby="cp-add-h">
    <h2 id="cp-add-h">Добавить упражнение</h2>
    <label class="cp-find"><span class="vh">Найти упражнение во всём каталоге</span><input type="search" id="cp-q" value="${esc(cpQ)}" placeholder="Найти: жим, тяга, присед…" autocomplete="off"></label>
    <div class="cp-tabs" role="tablist" aria-label="Откуда добавить">${t('fav', '★ Избранное', S.fav.length)}${t('groups', 'По выбранным мышцам', nG)}</div>
    <ol class="cp-list" id="cp-list">${customListHtml()}</ol>
    <p class="f-note">Звёздочка ☆ добавляет упражнение в избранное. Больше вариантов с описанием мышц — в атласе. <button type="button" class="link" data-view="atlas">Открыть атлас мышц →</button></p>
  </section>`;
}
/* Под превью атласа (at = 'at') и в разборе движения (at = 'mv'): избранное и «+ В свой план». Кнопка раскрывает прямо
   под собой список своих планов (cpPickHtml) — его наполняет нажатие, так он всегда свежий. И на странице своего плана:
   разбор поверх неё не добавляет молча в открытый план (замечание 12 тестера) — открытый план в списке первым, если
   последним не выбирали другой. Сразу в открытый план добавляет только «+ В план» в «Добавить упражнение». */
function cpKeepHtml(id, at) {
  return `${favButton(id, true)}<button type="button" class="btn-ghost" data-cp-add="${id}" aria-expanded="false" aria-controls="cp-pick-${at}">+ В свой план</button>`
    + `<div class="cp-pick" id="cp-pick-${at}" role="group" aria-labelledby="cp-pick-${at}-h" hidden></div>`
    + `<p class="cp-msg" role="status" hidden><span></span> <button type="button" class="link" data-cp-go="1">Открыть план →</button></p>`;
}
/* пункты: свои планы с числом упражнений (и программой, если есть), последним — «+ Новый план». План, где упражнение уже
   есть, и полный план не добавляют (aria-disabled: пункт остаётся в порядке фокуса и сообщает, почему) */
function cpPickHtml(id, boxId) {
  const rows = cpPickOrder().map(p => {
    const n = p.items.length, has = p.items.some(it => it.id === id), full = !has && n >= CUSTOM_MAX;
    const count = n ? n + ' ' + plural(n, 'упражнение', 'упражнения', 'упражнений') : 'пусто';
    const state = has ? `<span class="cp-pick-st in">✓ уже в плане</span>` : full ? `<span class="cp-pick-st">полон</span>` : '';
    return `<button type="button" class="place cp-pick-i" data-cp-to="${p.id}"${has || full ? ' aria-disabled="true"' : ''}><span class="cp-pick-n"><b>${esc(p.name)}</b><small>${p.group ? esc(p.group) + ' · ' : ''}${count}</small></span>${state}</button>`;
  }).join('');
  /* бережный режим: предупредить до добавления (отчёт Елены, п. 5) — в своём плане его заменит похожее или оно не войдёт */
  const why = EXI[id] ? unfitWhy(EXI[id]) : '';
  const warn = why ? `<p class="cp-pick-warn unfit" role="note">${esc('{why}: в своём плане его заменит похожее упражнение без этой нагрузки, а если замены нет — оно не войдёт в план.'.replace('{why}', upFirst(why)))}</p>` : '';
  return `<p class="cp-pick-h" id="${boxId}-h">В какой план добавить</p>${warn}${rows}<button type="button" class="place place-add cp-pick-i" data-cp-to="">+ Новый план</button>`;
}
/* панель под карточкой своего плана: порядок, подходы, повторы, отдых */
function customToolsHtml(it) {
  const c = customOf(), slot = it.slot, o = c.items[slot] || {}, r = it.rx, open = cpOpen.has(slot), n = c.items.length;
  /* после перерыва в тренировке подходов вдвое меньше (15-autoreg.js: layoffRx), а редактор показывает и правит подходы плана */
  /* 4.126: у своих планов программы подходы недели цикла — свои (customRx: wkSets), в плане — прежнее число */
  const pend = cpRepsPending(slot), sets = r.setsOwn ?? r.sets, lay = r.setsOwn != null && r.setsOwn !== r.sets ? `<p class="f-note cp-lay">${esc((r.layoff ? 'После перерыва в этой тренировке подходов вдвое меньше — {n}. В плане их по-прежнему {m}.'
    : 'Неделя цикла {w}: в этой тренировке подходов {n}, в плане — {m}.').replace('{w}', `${r.wkSets} · ${(WEEKS[r.wkSets - 1] || WEEKS[0]).name.toLowerCase()}`).replace('{n}', r.sets).replace('{m}', r.setsOwn))}</p>` : '';
  const restOpts = [0, 15, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300];
  if (!restOpts.includes(r.rest)) restOpts.push(r.rest), restOpts.sort((a, b) => a - b);
  const edit = r.static ? `<p class="f-note">В статодинамике серии, темп и отдых заданы методом — меняются цель и уровень.</p>`
    : `${cpPairHtml(it)}${lay}<div class="cp-fields">
        ${r.circ ? '' : `<div class="cp-f"><span>Подходов</span><div class="stepper sm"><button type="button" data-cp-step="${slot}" data-d="-1" aria-label="Меньше подходов"${sets <= 1 ? ' disabled' : ''}>−</button><output>${sets}</output><button type="button" data-cp-step="${slot}" data-d="1" aria-label="Больше подходов"${sets >= 10 ? ' disabled' : ''}>+</button></div></div>`}
        ${it.ex.kind ? '' : `<label class="cp-f"><span>Повторов</span><input type="text" inputmode="text" maxlength="40" data-cp-reps="${slot}" value="${esc(pend ? pend.text : r.reps)}" aria-label="Повторов: 8–12 или по подходам через «/», например 10/8/6/5" aria-describedby="cp-reps-e-${slot}"${pend && pend.msg ? ' aria-invalid="true"' : ''} autocomplete="off"></label><p class="cp-err cp-reps-err" id="cp-reps-e-${slot}" role="alert"${pend ? '' : ' hidden'}>${pend ? cpRepsErrHtml(slot, pend) : ''}</p>`}
        ${r.circ ? '' : `<label class="cp-f"><span>Отдых</span><select data-cp-rest="${slot}">${restOpts.map(s => `<option value="${s}"${s === r.rest ? ' selected' : ''}>${s ? fmtRest(s) : 'без отдыха'}</option>`).join('')}</select></label>`}
        ${it.ex.kind ? '' : `<label class="cp-f"><span>Темп</span><input type="text" maxlength="11" data-cp-tempo="${slot}" value="${esc(o.tempo || '')}" placeholder="${esc(r.tempo || '3-0-1-0')}" aria-label="Темп: опускание, пауза, подъём, пауза — например 3-0-1-0" autocomplete="off"></label>`}
        ${o.sets || o.reps || o.rest !== undefined || o.tempo ? `<button type="button" class="btn-ghost cp-reset" data-cp-reset="${slot}">Как по цели</button>` : ''}
      </div>`;
  /* тренажёр с блинами — «Вес блинов» (4.128, 13a-sets.js: plateLoaded) */
  const lt = loadType(it.ex), u = wUnit(), kgLabel = lt === 'assist' ? `Противовес, ${u}` : lt === 'extra' ? `Дополнительный вес, ${u}` : lt === 'kg' && typeof plateLoaded === 'function' && plateLoaded(it) ? `Вес блинов, ${u}` : `Вес, ${u}`;
  const extra = `<div class="cp-fields">
      ${lt === 'none' ? '' : o.id && o.id !== it.ex.id && EXI[o.id] && !sameLoadGear(o.id, it.ex, it.eqIds) ? cpKgSwapHtml(o) : cpKgFieldsHtml(it, kgLabel)}
      <label class="cp-f cp-note"><span>Заметка к упражнению</span><textarea rows="2" maxlength="${ITEM_NOTE}" data-cp-note="${slot}" placeholder="Например: пауза 1 с на груди">${esc(o.note || '')}</textarea></label>
    </div>`;
  return `<div class="cp-tools">
    <button type="button" class="btn-ghost" data-cp-move="${slot}" data-d="-1" aria-label="Выше"${slot === 0 ? ' disabled' : ''}>↑</button>
    <button type="button" class="btn-ghost" data-cp-move="${slot}" data-d="1" aria-label="Ниже"${slot >= n - 1 ? ' disabled' : ''}>↓</button>
    <button type="button" class="btn-ghost${r.edited ? ' cp-edited' : ''}" data-cp-edit="${slot}" aria-expanded="${open}">Подходы, вес, заметка${r.edited ? '<i class="cp-dot" aria-label="изменено"></i>' : ''}</button>
    <button type="button" class="btn-ghost cp-rm" data-cp-rm="${slot}">Убрать</button>
  </div>${open ? `<div class="cp-edit">${edit}${extra}</div>` : ''}`;
}
/* «В паре со следующим» (формат «Суперсеты», Дмитрий 15) — у первого упражнения пары и у отдельного, за которым есть ещё
   упражнение: снятая галочка делает упражнение отдельным, со своими подходами и отдыхом (customPairs) */
function cpPairHtml(it) {
  if (S.format !== 'superset' || !plan || !plan.blocks) return '';
  const bi = plan.blocks.findIndex(b => b.items.includes(it)), b = plan.blocks[bi];
  if (!b || b.items[0] !== it) return '';
  const on = b.items.length > 1, next = on ? b.items[1] : plan.blocks[bi + 1] && plan.blocks[bi + 1].items[0];
  if (!next) return '';
  return `<label class="cp-ss"><input type="checkbox" data-cp-ss="${it.slot}"${on ? ' checked' : ''}><span>${esc('Суперсет со следующим: {name}'.replace('{name}', next.name))}</span></label>`;
}
/* Вес по подходам — поле на подход с цифровой клавиатурой (Дмитрий 24, Руслан 13: «60 / 62,5 / 65» в одном поле требовало
   обычной клавиатуры, а «5000», «−20», «абв» молча оставляли прежний вес). Вписан только первый — тот же вес во всех
   подходах (в пустых полях он подсказкой); разные — пирамида. Вес — в выбранной единице (ku — она же). */
function cpKgFieldsHtml(it, kgLabel) {
  const r = it.rx, slot = it.slot, n = r.circ || r.static ? 1 : Math.max(1, Math.min(10, r.setsOwn ?? r.sets)), list = r.kgPlan ? planKgsHere(it) : null;
  const at = k => list ? list[Math.min(k, list.length - 1)] : null, one = !list || list.every(v => v === list[0]);
  const box = k => { const v = at(k), shown = list && (k === 0 || !one) ? fmtKg(v) : '';
    const ph = k === 0 ? (isLb() ? '135' : '60') : list ? fmtKg(at(k - 1 < 0 ? 0 : k - 1)) : '';
    return `<input type="text" inputmode="decimal" autocomplete="off" maxlength="7" data-cp-kg="${slot}" data-k="${k}" value="${esc(shown)}" placeholder="${esc(ph)}" aria-label="${esc(kgLabel)}, ${'подход'} ${k + 1}"${k ? ' aria-describedby="cp-kg-h-' + slot + '"' : ''}>`; };
  return `<div class="cp-f cp-kg" role="group" aria-labelledby="cp-kg-l-${slot}"><span id="cp-kg-l-${slot}">${kgLabel}${n > 1 ? ` · ${'по подходам'}` : ''}</span>`
    + `<div class="cp-kgs">${Array.from({length:n}, (_, k) => box(k)).join('')}</div>`
    + (n > 1 ? `<small class="cp-kg-h" id="cp-kg-h-${slot}">${'Пустое поле — тот же вес, что в подходе перед ним.'}</small>` : '')
    + `<p class="cp-err" id="cp-kg-e-${slot}" role="alert" hidden></p></div>`;
}
/* замена с другим снарядом (sameLoadGear): поля веса правили бы вес исходного упражнения — вместо них сказано, чей это вес */
function cpKgSwapHtml(o) {
  return `<p class="f-note cp-kg-swap">${esc('Вес в плане задан для «{name}». У замены другой снаряд — её вес подберите в тренировке.'.replace('{name}', exNameHere(EXI[o.id])))}</p>`;
}
/* поля веса карточки → {kg:[…] в кг} | {clear:true} | {bad, msg}; пустое поле подхода — вес подхода выше */
function cpKgRead(slot) {
  const ins = [...document.querySelectorAll(`[data-cp-kg="${slot}"]`)].sort((a, b) => a.dataset.k - b.dataset.k);
  /* потолок — одно правило с журналом (kgMaxOf, 13-log.js): 500 кг, у жима ногами и гакк-машины — 1000 */
  const it = plan && plan.items && plan.items.find(x => x.slot === slot), lt = it ? loadType(it.ex) : 'kg', max = it ? kgMaxShown(it) : isLb() ? Math.floor(500 / LB_KG / 100) * 100 : 500;
  if (ins.every(i => i.value.trim() === '')) return {clear:true};
  const out = [];
  for (const inp of ins) {
    const raw = inp.value.trim();
    if (raw === '') { if (!out.length) return {bad:inp, msg:'Впишите вес первого подхода.'}; out.push(out[out.length - 1]); continue; }
    const v = strictNum(raw);
    if (v === null) return {bad:inp, msg:/^[−–-]\s*\d/.test(raw) ? 'Вес не может быть меньше нуля.' : 'Введите вес числом, например 62,5.'};
    if (v > max) return {bad:inp, msg:`${'Вес не принят: в плане — до'} ${max} ${wUnitN(max, 'g')}.`};
    if (lt === 'kg' && v <= 0) return {bad:inp, msg:'Укажите вес больше нуля.'};
    out.push(fromU(v));
  }
  return {kg:out.every(v => v === out[0]) ? [out[0]] : out};
}
function customEmptyHtml() {
  return `<div class="empty cp-empty"><h2>План пока пустой</h2><p>Добавьте упражнения из избранного или из списка по выбранным мышцам. Подходы, повторы и отдых подставятся по цели и формату — их можно поправить в карточке.</p><p><button type="button" class="btn btn-2" data-cp-import="1">${ICON.load}<span>Загрузить план из файла</span></button></p></div>`;
}
/* под названием своего плана: программа, для кого, от кого и заметка */
function customHeadHtml() {
  /* название программы само может содержать «·», поэтому части разделены отступом, а значения выделены; место и неделя
     цикла — свои у плана (4.111): у ученика видно, где и в какой неделе он задуман */
  const c = customOf(), wk = c.week ? WEEKS[c.week - 1] : null;
  const sub = [`<span>место: <b>${esc(placeOf().name)}</b></span>`, wk ? `<span>неделя цикла: <b>${c.week} · ${esc(wk.name.toLowerCase())}</b></span>` : '',
    c.group ? `<span>программа: <b>${esc(c.group)}</b></span>` : '', c.for ? `<span>для: <b>${esc(c.for)}</b></span>` : '', c.from ? `<span>от: <b>${esc(c.from)}</b></span>` : ''].filter(Boolean);
  return (sub.length ? `<p class="cp-sub">${sub.join('')}</p>` : '') + (c.note ? `<p class="c-note cp-pn">${esc(c.note)}</p>` : '');
}

/* ---------- сохранить собранный план как свой ----------
   Обычная тренировка и неделя пересобираются при любой смене настроек; сохранение фиксирует состав, порядок
   и дозировку, какими они видны сейчас. Неделя — несколько планов с общим названием программы. */
function uniquePlanName(name, taken = S.customs.map(c => c.name)) {
  const base = cleanText(name, CUSTOM_NAME - 4) || 'Мой план';
  if (!taken.includes(base)) return base;
  for (let k = 2; ; k++) { const v = `${base} (${k})`; if (!taken.includes(v)) return v; }
}
/* Темп сохраняется, когда в своём плане он вышел бы другим (4.116, Майк 10: ягодичный мост 3 × 6–8 в «Силе» — «подъём за
   1 с», в своём плане — «быстрый подъём»). Генератор даёт второму тяжёлому упражнению тренировки дозировку
   вспомогательного (heavyDemote, 11-planner.js) — и его темп; свой план считает каждое упражнение отдельно, тяжёлым. Темп,
   совпадающий с темпом по цели, не сохраняется: «Как по цели» и текст плана — как раньше */
function freezeTempo(it, r) {
  if (r.static || it.ex.kind || !r.tempo || !CUSTOM_TEMPO.test(String(r.tempo))) return null;
  const own = prescribe(it.ex, null, effEquip(S.equip)).tempo;
  return own === r.tempo ? null : r.tempo;
}
function freezePlan(p) {
  return p.blocks.flatMap(b => b.items).map(it => {
    const r = it.rx, o = {id:it.ex.id};
    if (!r.static) {
      if (!r.circ) { o.sets = r.sets; o.rest = r.rest; }
      if (!it.ex.kind && cleanReps(String(r.reps))) o.reps = cleanReps(String(r.reps));
      const tempo = freezeTempo(it, r); if (tempo) o.tempo = tempo;
    }
    return cleanCustomItem(o);
  }).filter(Boolean).slice(0, CUSTOM_MAX);
}
/* собранная тренировка или неделя — своими планами, как их видно сейчас (без кодов): для «Сохранить как свой план» и для
   ссылки и текста (11m-plan-link.js). Вместе с планом — мышцы, место и неделя цикла (4.111, Марина 3: в программе
   «4 в запасе, ≈55–60 %», в сохранённом плане — «почти до отказа, ≈55–65 %») */
function frozenPlans(taken = S.customs.map(c => c.name)) {
  const set = Object.fromEntries(PLAN_KEYS.map(k => [k, S[k]])), out = [], names = () => taken.concat(out.map(c => c.name));
  if (S.mode === 'program' && prog) {
    /* имена и программа — с ключами (11a-names.js): в другом языке они пишутся на нём */
    const gauto = `split:${prog.split}:${S.week}`, group = cleanText(autoName(gauto) || `${SPLITS[prog.split].name} · неделя ${S.week}`, CUSTOM_TEXT);
    for (const d of prog.days) if (d.plan.items) out.push({...namedPlan(`${WD[d.wd]} · ${d.name}`, `day:${d.wd}:${d.tid}${d.li ? ':' + d.li : ''}`, names()), group, gauto, ...set,
      groups:DAY_T[d.tid].g.slice(), place:S.place, week:S.week, items:freezePlan(d.plan)});
  } else if (plan && plan.items) out.push({...namedPlan(titleFor(), S.mode === 'custom' ? customOf().auto : S.groups.length ? 'groups:' + S.groups.join(',') : null, names()), ...set,
    groups:S.groups.slice(), place:S.place, items:freezePlan(plan)});
  return out;
}
function savePlansFrom() {
  const added = frozenPlans(keptPlanNames()).map(c => ({id:newPlanId(), ...c}));
  S.customs.push(...added);
  /* сохранённый — открытым своим планом: «Свой план» в параметрах откроет его, а не пустую заготовку (Кира 11) */
  if (added.length) { S.custom = added[0].id; dropEmptyMy(); }
  saveSettings();
  return added;
}

/* добавили из атласа или разбора: если в открытый свой план, а под окном — его страница, она перерисуется при закрытии
   окна (cpFlush) — окно не закрывается и не прыгает */
function cpAfterAdd(r) { if (r && r.added && S.mode === 'custom' && S.view === 'plan' && r.plan.id === S.custom) cpStale = true; }
function cpFlush() {
  if (!cpStale) return; cpStale = false;
  if (S.mode !== 'custom' || S.view !== 'plan') return;
  /* фокус после перерисовки — на той же кнопке («Увеличить» карточки, название в «Добавить упражнение»), если она была в плане */
  const a = typeof document !== 'undefined' ? document.activeElement : null, d = a && a.dataset;
  customRerender(a && a.id ? '#' + a.id : d && d.cpOpen ? `[data-cp-open="${d.cpOpen}"]` : d && d.fig !== undefined ? `[data-fig="${d.fig}"]` : null);
}

/* ---------- события ---------- */
/* раскрыть (open = true) или свернуть список планов под кнопкой «+ В свой план»; раскрытый — фокус на первом пункте */
function cpPickToggle(btn, open = btn.getAttribute('aria-expanded') !== 'true') {
  const box = btn.parentElement.querySelector('.cp-pick');
  if (!box) return;
  btn.setAttribute('aria-expanded', String(open));
  if (!open) { box.hidden = true; box.replaceChildren(); return; }
  const m = btn.parentElement.querySelector('.cp-msg'); if (m) m.hidden = true;
  box.innerHTML = cpPickHtml(btn.dataset.cpAdd, box.id); box.hidden = false;
  box.querySelector('.cp-pick-i').focus();
}
function customRerender(focusSel) {
  const y = window.scrollY; saveSettings(); renderSetup(); renderPlan(); window.scrollTo(0, y);
  if (focusSel) { const el = document.querySelector(focusSel); if (el) el.focus(); }
}
document.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.fav) { toggleFav(t.dataset.fav); return; }
  if (t.dataset.cpAdd) {
    /* «+ В план» в «Добавить упражнение» своего плана — сразу в открытый план; «+ В свой план» в атласе и разборе — список планов */
    if (t.classList.contains('cp-addb')) { customAdd(t.dataset.cpAdd); return customRerender(cpQ.trim() ? '#cp-q' : `[data-cp-tab="${cpTab || (S.fav.length ? 'fav' : 'groups')}"]`); }
    return cpPickToggle(t);
  }
  if (t.dataset.cpQ !== undefined) { cpQ = t.dataset.cpQ; const q = $('#cp-q'); if (q) { q.value = cpQ; q.focus(); } $('#cp-list').innerHTML = customListHtml(); return; }
  if (t.dataset.cpTo !== undefined && t.closest('.cp-pick')) {
    const box = t.closest('.cp-pick'), btn = box.parentElement.querySelector('[data-cp-add]'), r = customAddTo(btn.dataset.cpAdd, t.dataset.cpTo || null);
    cpAfterAdd(r); cpPickToggle(btn, false); btn.focus();
    const m = box.parentElement.querySelector('.cp-msg');
    if (r && m) { m.hidden = false; m.querySelector('span').textContent = customAddMsg(r); const go = m.querySelector('[data-cp-go]'); go.dataset.cpGo = r.plan.id; cpGoLabel(go, r.created); }
    return;
  }
  /* «Оставить 100» в переспросе о повторах (cpRepsCheck) */
  if (t.dataset.cpRepsYes !== undefined) {
    const inp = document.querySelector(`[data-cp-reps="${t.dataset.cpRepsYes}"]`);
    if (inp) { inp.dataset.sure = inp.value.trim(); inp.dispatchEvent(new Event('change', {bubbles:true})); }
    return;
  }
  if (t.id === 'save-plan') {
    /* второе касание двойного нажатия не сохраняет план ещё раз («Всё тело (2)», Артём 6; 00b-tap-guard.js) */
    if (typeof TapGuard !== 'undefined') TapGuard.mark();
    const added = savePlansFrom(), msg = $('#save-msg');
    if (msg && added.length) msg.innerHTML = `Сохранено в свои планы: ${esc(added.map(c => c.name).join(', '))}. <button type="button" class="link" data-cp-go="${added[0].id}">Открыть →</button>`;
    return;
  }
  if (t.dataset.cpGo !== undefined) {
    const name = t.dataset.cpName === '1' && S.customs.some(c => c.id === t.dataset.cpGo);
    if (document.querySelector('#motion-view')?.open) closeMotion(); openCustom(S.customs.some(c => c.id === t.dataset.cpGo) ? t.dataset.cpGo : null);
    if (name && S.fold) S.fold.setup = false; /* поле имени — в параметрах: на телефоне они свёрнуты */
    regen(); window.scrollTo({top:0});
    if (name) { const inp = $('#cp-name'); if (inp) { inp.scrollIntoView({block:'center'}); inp.focus(); inp.select(); } }
    return;
  }
  if (t.dataset.cpOpen) { openMotionItem(previewItem(t.dataset.cpOpen)); return; }
  if (t.dataset.cpMore) { for (const li of document.querySelectorAll(`[data-cp-g="${t.dataset.cpMore}"]`)) li.hidden = false; t.closest('li').remove(); return; }
  if (t.dataset.cpTab) { cpTab = t.dataset.cpTab; cpQ = ''; const q = $('#cp-q'); if (q) q.value = ''; for (const b of document.querySelectorAll('[data-cp-tab]')) { const on = b === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); } $('#cp-list').innerHTML = customListHtml(); return; }
  if (t.dataset.cpPlan) { openCustom(t.dataset.cpPlan); return regen(); }
  if (t.dataset.cpNew !== undefined) {
    const c = newCustomPlan();
    S.customs.push(c); openCustom(c.id); regen();
    const inp = $('#cp-name'); if (inp) { inp.focus(); inp.select(); }
    return;
  }
  if (t.dataset.cpCopy !== undefined) {
    const c = customOf(), copy = JSON.parse(JSON.stringify(c)); copy.id = newPlanId(); delete copy.auto;
    Object.assign(copy, namedPlan(c.name + ' — копия', c.auto ? c.auto + '+copy' : null));
    S.customs.splice(S.customs.indexOf(c) + 1, 0, copy); openCustom(copy.id); regen();
    const inp = $('#cp-name'); if (inp) { inp.focus(); inp.select(); }
    return;
  }
  /* 4.122 (Вера 12): «Точно удалить?» — с «Отмена»; фокус остаётся на кнопке удаления */
  if (t.dataset.cpDelNo !== undefined) { cpDel = false; renderSetup(); const b = $('[data-cp-del]'); if (b) b.focus(); return; }
  if (t.dataset.cpDel !== undefined) {
    if (!cpDel) { cpDel = true; renderSetup(); const b = $('[data-cp-del]'); if (b) b.focus(); return; }
    S.customs = S.customs.filter(c => c.id !== S.custom); ensureCustoms(S); openCustom(S.customs[0].id); return regen();
  }
  if (S.mode !== 'custom' || S.view !== 'plan') return;
  if (t.dataset.cpMove !== undefined) { const s = +t.dataset.cpMove, d = +t.dataset.d; customMove(s, d); return customRerender(`[data-cp-move="${s + d}"][data-d="${d}"]`); }
  if (t.dataset.cpRm !== undefined) return planRemove(+t.dataset.cpRm, t);
  if (t.dataset.cpEdit !== undefined) {
    const s = +t.dataset.cpEdit, inp = document.querySelector(`[data-cp-reps="${s}"]`);
    /* невписанные повторы с сообщением — панель не сворачивается, фокус в поле (cpRepsPend) */
    if (cpOpen.has(s) && inp && cpRepsPending(s)) { inp.focus(); return; }
    cpOpen.has(s) ? cpOpen.delete(s) : cpOpen.add(s); return customRerender(`[data-cp-edit="${s}"]`);
  }
  if (t.dataset.cpStep !== undefined) {
    const s = +t.dataset.cpStep, it = plan.items.find(x => x.slot === s);
    customSet(s, 'sets', Math.max(1, Math.min(10, (it.rx.setsOwn ?? it.rx.sets) + +t.dataset.d)));
    return customRerender(`[data-cp-step="${s}"][data-d="${t.dataset.d}"]`);
  }
  if (t.dataset.cpReset !== undefined) { const s = +t.dataset.cpReset; delete cpRepsPend[s]; for (const k of ['sets', 'reps', 'rest', 'tempo']) customSet(s, k, null); return customRerender(`[data-cp-edit="${s}"]`); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (['cp-group', 'cp-for', 'cp-pnote'].includes(t.id)) {
    const c = customOf(), k = {'cp-group':'group', 'cp-for':'for', 'cp-pnote':'note'}[t.id], v = k === 'note' ? cleanText(t.value, CUSTOM_NOTE, true) : cleanText(t.value, CUSTOM_TEXT);
    if (v) c[k] = v; else delete c[k];
    if (k === 'group' && v !== (c.gauto && autoName(c.gauto))) delete c.gauto; /* программу переименовали — имя её, а не по умолчанию */
    saveSettings(); cpAfterTap(cpSetupPatch); return;
  }
  /* название — через cleanText, как у плана из файла (без управляющих символов и знаков направления текста: Ксения 9) */
  if (t.id === 'cp-name') { const v = cleanText(t.value, CUSTOM_NAME), c = customOf(); if (v && v !== c.name) { c.name = v; delete c.auto; } if (t.value !== c.name) t.value = c.name; saveSettings(); cpAfterTap(cpSetupPatch); return; }
  if (t.dataset.cpReps !== undefined) {
    /* 4.114 (Руслан 11): на 0, буквы и минус — сообщение под полем, как у веса; на 100 — переспрос «Оставить 100?» */
    const s = +t.dataset.cpReps, err = document.getElementById('cp-reps-e-' + s), c = cpRepsCheck(s, t.value), cur = customOf(), pin = {plan:cur.id, id:cur.items[s] && cur.items[s].id, text:t.value};
    t.removeAttribute('aria-invalid'); if (err) { err.hidden = true; err.replaceChildren(); }
    if (c && c.msg) { cpRepsPend[s] = {...pin, msg:c.msg}; t.setAttribute('aria-invalid', 'true'); if (err) { err.innerHTML = cpRepsErrHtml(s, cpRepsPend[s]); err.hidden = false; } return; }
    if (c && c.ask && t.dataset.sure !== t.value.trim()) {
      cpRepsPend[s] = {...pin, ask:c.ask};
      if (err) { err.innerHTML = cpRepsErrHtml(s, cpRepsPend[s]); err.hidden = false; }
      return;
    }
    delete t.dataset.sure; delete cpRepsPend[s];
    if (!customSetReps(s, t.value)) { t.value = plan.items.find(x => x.slot === s)?.rx.reps || ''; return; }
    return customRerender(`[data-cp-reps="${s}"]`);
  }
  if (t.dataset.cpRest !== undefined) { const s = +t.dataset.cpRest; customSet(s, 'rest', +t.value); return customRerender(`[data-cp-rest="${s}"]`); }
  if (t.dataset.cpKg !== undefined) {
    const s = +t.dataset.cpKg, r = cpKgRead(s), err = document.getElementById('cp-kg-e-' + s);
    document.querySelectorAll(`[data-cp-kg="${s}"]`).forEach(i => i.removeAttribute('aria-invalid'));
    if (r.bad) { r.bad.setAttribute('aria-invalid', 'true'); if (err) { err.textContent = r.msg; err.hidden = false; } return; }
    const items = customOf().items, cur = items[s]; if (!cur) return;
    const next = {...cur}; if (r.clear) { delete next.kg; delete next.ku; } else { next.kg = r.kg.map(v => Math.round(v * 1e5) / 1e5); next.ku = wu(); }
    const ok = cleanCustomItem(next); if (!ok) return;
    items[s] = ok; planUndo = null;
    /* вес плана вписан последним — он и в полях экрана тренировки (4.122, 14-workout-mode.js: workoutPlanKgSet) */
    if (typeof workoutPlanKgSet === 'function') { const pi = plan && plan.items && plan.items.find(x => x.slot === s); workoutPlanKgSet(pi ? pi.ex.id : ok.id); }
    return customRerender(`[data-cp-kg="${s}"][data-k="${t.dataset.k || 0}"]`);
  }
  if (t.dataset.cpSs !== undefined) { const s = +t.dataset.cpSs; customSet(s, 'ss', t.checked ? null : false); return customRerender(`[data-cp-ss="${s}"]`); }
  if (t.dataset.cpTempo !== undefined) {
    const s = +t.dataset.cpTempo, v = t.value.trim().toUpperCase().replace(/[–—]/g, '-');
    if (v && !CUSTOM_TEMPO.test(v)) { t.setAttribute('aria-invalid', 'true'); return; }
    customSet(s, 'tempo', v || null); return customRerender(`[data-cp-tempo="${s}"]`);
  }
  if (t.dataset.cpNote !== undefined) { const s = +t.dataset.cpNote; customSet(s, 'note', cleanText(t.value, ITEM_NOTE, true) || null); return customRerender(`[data-cp-note="${s}"]`); }
});
/* поиск в «Добавить упражнение»: список перерисовывается на месте, поле и фокус остаются */
document.addEventListener('input', e => {
  if (e.target.id !== 'cp-q') return;
  cpQ = e.target.value; const list = $('#cp-list'); if (list) list.innerHTML = customListHtml();
});
/* Escape в списке планов (или на его кнопке) сворачивает список и возвращает фокус на кнопку; разбор движения при этом
   не закрывается — preventDefault отменяет у окна запрос на закрытие */
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !e.target.closest) return;
  const at = e.target.closest('.cp-pick, [data-cp-add]'), btn = at && at.parentElement.querySelector('[data-cp-add][aria-expanded="true"]');
  if (!btn) return;
  e.preventDefault(); e.stopPropagation(); cpPickToggle(btn, false); btn.focus();
});
