/* ===================== ЖУРНАЛ ===================== */
/* Хранилище: в опубликованной версии — аккаунт (db, личный раздел пользователя),
   в офлайн-файле — браузер. Формат: LOG.data[exId] = [{d:'2026-10-05', wk?:1, eq?:'db', s:[[кг|null, повторы, отдых?, стороны?] | null, …]}, …].
   Третье поле подхода — необязательное: фактический отдых после подхода, целые секунды (пишет режим тренировки). Старые
   записи без него читаются как раньше, прежние версии приложения его просто не видят. Четвёртое — левая и правая
   сторона отдельно {l:[кг, повторы], r:[кг, повторы]} (переключатель «Л/П отдельно»); тогда отдых может быть пустым
   (null), а основные поля — слабая сторона. eq — снаряд (гантели, гиря, штанга) у упражнений с гантелями или гирей:
   по нему считается общий вес. Подробно — 13a-sets.js. */
const LOG_KEY = 'podhod.log.v1';
/* foreign — записи упражнений, которых нет в этой версии: хранятся и уходят в копию, не показываются (13a-sets.js: checkLog) */
const LOG = {mode:'connecting', data:{}, foreign:{}, col:null, pending:{}, writing:{}, again:{}, timers:{}, err:'', dl:null, canExport:false, undo:null};
const WEIGHTED = new Set(['db', 'bb', 'kb', 'cable', 'smith', 'legpress', 'legext', 'legcurl', 'pecdeck', 'hack', 'chestpress', 'shoulderpress', 'leverrow', 'tbar', 'abductor', 'calfseat', 'calfstand']);
const LOWER_G = new Set(['quads', 'adductors', 'hams', 'glutes', 'calves']);
const MACHINE = new Set(['cable', 'smith', 'legext', 'legcurl', 'pecdeck', 'chestpress', 'shoulderpress', 'leverrow', 'abductor', 'calfseat', 'calfstand', 'gravitron', 'hack', 'tbar']);
const MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

function dayKey(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
/* «Сегодня» журнала (Ксения 13, 14). Обычно — дата на часах телефона. Но тренировка, начатая в 23:50 и законченная в 00:10,
   — одна тренировка (и через Новый год тоже), а после перелёта Москва → Нью-Йорк подход, записанный 5 минут назад, не
   «завтрашний». Поэтому день идущей тренировки помнится (podhod.active.v1: день и время последнего подхода, время — по
   абсолютным часам Date.now, они не зависят от часового пояса): если последний подход был не больше 3 часов назад, а дата
   на часах ушла на день вперёд или назад, «сегодня» — день тренировки. Часы, переведённые назад сильнее, — обычная дата:
   записи «из будущего» не теряются, в журнале идут после сегодняшних (recentKey), «прошлым разом» считаются (pastSessions). */
const ACTIVE_KEY = 'podhod.active.v1', ACTIVE_GAP = 3 * 3600e3;
let activeMem;
function activeRead(text) { try { const a = JSON.parse(text || 'null'); return a && typeof a.d === 'string' && /^\d{4}-\d\d-\d\d$/.test(a.d) && Number.isFinite(a.at) ? {d:a.d, at:a.at} : null; } catch (e) { return null; } }
function activeDay(now = Date.now()) {
  if (activeMem === undefined) { activeMem = activeRead(Keep.get(ACTIVE_KEY)); Keep.watch(ACTIVE_KEY, v => { activeMem = activeRead(v); }); }
  const a = activeMem; if (!a) return null;
  const gap = now - a.at; if (!(gap >= 0 && gap <= ACTIVE_GAP)) return null;
  const local = dayKey(new Date(now)); if (a.d === local) return null;
  const ut = k => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.abs(Math.round((ut(a.d) - ut(local)) / 864e5)) === 1 ? a.d : null;
}
const todayKey = () => activeDay() || dayKey(new Date());
/* подход записан: день тренировки и время */
function markActive(d = todayKey()) { activeMem = {d, at:Date.now()}; Keep.set(ACTIVE_KEY, JSON.stringify(activeMem)); if (typeof keepPersistAsk === 'function') keepPersistAsk(); }
/* порядок «по свежести»: сегодняшние записи — первыми, потом записи «из будущего» (часы переведены назад), потом прошлые */
function recentKey(d, today = todayKey()) { return (d === today ? '2' : d > today ? '1' : '0') + d; }
function byRecent(ss, today = todayKey()) {
  return ss.map(s => [recentKey(s.d, today), s]).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0).map(x => x[1]);
}
/* день записи: «сегодня», «9 ноя», «9 ноя 2025»; в сборке с датами через Intl (английская) — по языку браузера:
   en-US «Nov 9», en-GB «9 Nov» */
function fmtDay(k, withYear) {
  if (k === todayKey()) return 'сегодня';
  const [y, m, d] = k.split('-').map(Number), year = withYear && y !== new Date().getFullYear();
  if (localeOf().dates === 'intl' && typeof Intl !== 'undefined') {
    try { return new Intl.DateTimeFormat(localeTag(), {day:'numeric', month:'short', ...(year ? {year:'numeric'} : {})}).format(new Date(y, m - 1, d, 12)); } catch (e) {}
  }
  return `${d} ${MONTHS[m - 1]}${year ? ' ' + y : ''}`;
}
let DEC = localeOf().dec || ','; /* десятичный разделитель языка сборки (в английской — точка) */
const parseNum = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; };
/* ---------- единицы веса ----------
   Хранится всё в килограммах (журнал, планы, вес тела, кг-инвентарь) и в сантиметрах (обхваты), показывается и вводится —
   в выбранных единицах. S.units — 'kg' | 'lb' (переключатель «Единицы» в журнале); не выбирали — по языку сборки:
   PODHOD_LOCALE.units 'kg' или 'region' — фунты, если регион в navigator.language — США, Либерия или Мьянма. В фунтах обхваты —
   в дюймах. Шаги прибавки, гантели, стек, гриф и блины в фунтах — свои, а не пересчёт килограммовых (stepFor, 17-warmup.js):
   вес, вписанный в фунтах, хранится в килограммах с запасом точности и показывается тем же числом фунтов. */
const LB_KG = 0.45359237, IN_CM = 2.54, LB_REGIONS = new Set(['US', 'LR', 'MM']);
function unitsDefault() {
  if (localeOf().units !== 'region') return 'kg';
  const tag = typeof navigator === 'undefined' ? '' : navigator.language || (navigator.languages || [])[0] || '';
  const m = /^[a-z]{2,3}(?:[-_][a-z]{4})?[-_]([a-z]{2}|\d{3})(?:$|[-_])/i.exec(String(tag));
  return m && LB_REGIONS.has(m[1].toUpperCase()) ? 'lb' : 'kg';
}
function wu() { const u = typeof S === 'undefined' ? null : S.units; return u === 'kg' || u === 'lb' ? u : unitsDefault(); }
const isLb = () => wu() === 'lb';
/* килограммы ↔ выбранные единицы; введённое в фунтах — в килограммы с точностью 0,00001 кг */
const toU = kg => isLb() ? kg / LB_KG : kg;
const fromU = v => isLb() ? Math.round(v * LB_KG * 1e5) / 1e5 : v;
/* подписи: «кг» / «фунт» (в английской сборке — kg / lb), обхваты — «см» / «дюйм» (cm / in). 4.112 (Галина 10): было
   «фнт» — так фунт не сокращают; русское обозначение единицы — «фунт», международное — lb */
const wUnit = () => isLb() ? 'фунт' : 'кг';
const lUnit = () => isLb() ? 'дюйм' : 'см';
/* 4.120 (Руслан 5): после числа фунт склоняется — «440 фунтов», «на 0,5 фунта», «1 365 фунтов», а не «440 фунт». «Фунт» —
   слово, не знак, и падеж у него от предлога: c — 'n' (именительный и винительный: «объём 675 фунтов», «Записать 27 фунтов?»),
   'g' (родительный: «до 1102 фунтов», «около 21 фунта», «тяжелее 52 фунтов»), 'd' (дательный: «Разминка к 225 фунтам»),
   'i' (творительный: «Подходы с 275 фунтами»). Дробное — «фунта» в любом падеже («2,5 фунта», «с 102,5 фунта»). Знак у
   графика и подписи полей («Вес, фунт») — wUnit(), как было; «кг» не склоняется. v — число в выбранных единицах или его
   текст («1 365», «200 / 202,5» — по последнему числу). Проверка — tools/log-4120.test.js */
const UNIT_FORMS = {lb:{n:['фунт', 'фунта', 'фунтов'], g:['фунта', 'фунтов', 'фунтов'], d:['фунту', 'фунтам', 'фунтам'], i:['фунтом', 'фунтами', 'фунтами'], frac:'фунта'},
  in:{n:['дюйм', 'дюйма', 'дюймов'], g:['дюйма', 'дюймов', 'дюймов'], d:['дюйму', 'дюймам', 'дюймам'], i:['дюймом', 'дюймами', 'дюймами'], frac:'дюйма'}};
function lastNum(v) {
  if (typeof v === 'number') return v;
  const all = String(v ?? '').replace(/(\d)[\s  ](?=\d{3}(?!\d))/g, '$1').match(/\d+(?:[.,]\d+)?/g);
  return all ? parseFloat(all[all.length - 1].replace(',', '.')) : NaN;
}
function unitWord(f, v, c = 'n') {
  const n = lastNum(v), w = f[c] || f.n;
  return Number.isFinite(n) && !Number.isInteger(n) ? f.frac : plural(Number.isFinite(n) ? n : 5, w[0], w[1], w[2]);
}
const wUnitN = (v, c) => isLb() ? unitWord(UNIT_FORMS.lb, v, c) : 'кг';
const lUnitN = (v, c) => isLb() ? unitWord(UNIT_FORMS.in, v, c) : 'см';
/* число в единицах показа: до сотых, без лишних нулей; fmtU1 — до десятых */
const fmtU = v => (Math.round(v * 100) / 100).toString().replace('.', DEC);
const fmtU1 = v => (Math.round(v * 10) / 10).toString().replace('.', DEC);
/* вес из хранилища (кг) — числом в выбранных единицах; fmtKgR — округлённый до шага в них (расчётный максимум: 0,5 кг или 1 фнт).
   В фунтах вес, вписанный в килограммах (кратный 50 г: 60, 62,5, 13,75), — с одной цифрой после точки: 60 кг — «132.3»,
   а не «132.28»; вписанный в фунтах хранится с запасом точности (fromU, не кратно 50 г) и показывается тем же числом, до сотых
   (1.25, 137.5). Целые — без точки */
const kgEntered = v => Math.abs(v * 20 - Math.round(v * 20)) < 1e-6;
/* в килограммах вес, вписанный в фунтах и не переведённый к шагу снаряда (hereKg), — до 0,5 кг, а не «102,06» */
const fmtKg = v => isLb() ? (kgEntered(v) ? fmtU1(toU(v)) : fmtU(toU(v))) : lbLike(v) ? fmtU(Math.round(v * 2) / 2) : fmtU(v);
/* число как есть, до сотых, в выбранных единицах — для таблицы Excel (данные, а не показ) */
const fmtKgRaw = v => fmtU(toU(v));
const fmtKgR = (v, st = isLb() ? 1 : .5) => fmtU(Math.round(toU(v) / st) * st);
/* вес с подписью: «62,5 кг», «135 lb» */
/* текст числа с единицей в нужном падеже: «200 / 202,5 кг», «до 1102 фунтов»; sep — неразрывный пробел там, где он был */
const withW = (t, c, sep = ' ') => t + sep + wUnitN(t, c);
const fmtW = (v, c, sep) => withW(fmtKg(v), c, sep);
/* вписанный вес (в выбранных единицах) — в килограммах */
const parseKg = v => { const n = parseNum(v); return n == null ? null : fromU(n); };
/* «1–2,5 кг» или «2,5–5 фнт»: пара чисел для килограммов и для фунтов */
const unitRange = (kg, lb) => { const [a, b] = isLb() ? lb : kg; return `${fmtU(a)}–${fmtU(b)} ${wUnitN(b)}`; };

/* ---------- дистанция при фунтах (4.118, Майк 7; решение владельца 6.4.2) ----------
   Хранится в метрах, как раньше. При фунтах: дистанция плана (задана в метрах) — «20 м (22 ярда)», в английской версии —
   «20 m (22 yd)»; свои записи вписываются и показываются в ярдах — как вес в фунтах (hereSet, readSetInput); журнал, график,
   таблица для Excel и свой план — теми же числами. 1 ярд = 0,9144 м ровно (международный ярд, соглашение 1959 года).
   Проверка — tools/yards.test.js */
const YD_M = 0.9144;
const isDist = ex => !!ex && ex.kind === 'dist';
/* «ярд, ярда, ярдов»; дробное — «22,5 ярда» */
const ydWord = v => Number.isInteger(v) ? plural(v, 'ярд', 'ярда', 'ярдов') : plural(2, 'ярд', 'ярда', 'ярдов');
const distYd = m => Math.round(m / YD_M * 10) / 10;
/* вписанное в ярдах — в метры (с запасом точности: 22 ярда остаются 22) */
const ydToM = v => Math.round(v * YD_M * 1e4) / 1e4;
/* слово единицы после числа v в выбранных единицах: «м» или «22 ярда» */
const distUnit = v => isLb() ? ydWord(v) : 'м';
/* число метров плана в тексте («20 м», «20–30 м») — с ярдами в скобках при фунтах; only — вместо скобок только ярды (поле
   ввода). Между числом и словом — неразрывный пробел: «(22 ярда)» не рвётся на две строки */
const DIST_RE = /(\d+(?:[.,]\d+)?)(?:\s*[–-]\s*(\d+(?:[.,]\d+)?))?\s*[мm](?![\p{L}\d])/u;
function distYdText(t) {
  const m = DIST_RE.exec(String(t)); if (!m) return '';
  const y = v => Math.round(parseFloat(v.replace(',', '.')) / YD_M), ya = y(m[1]), yb = m[2] ? y(m[2]) : null;
  return `${ya}${yb != null ? '–' + yb : ''}\u00a0${ydWord(yb ?? ya)}`;
}
function distDose(t, only = false) {
  if (!isLb()) return t;
  return String(t).replace(DIST_RE, all => only ? distYdText(all) : `${all} (${distYdText(all)})`);
}
/* карточка плана: крупно — «3 × 20 м», рядом мелко — «22 ярда» (как подпись «повт.»), одним куском */
function distAltHtml(t) {
  if (!isLb() || !DIST_RE.test(String(t))) return '';
  return ` <small class="rx-yd">${esc(distYdText(t))}</small>`;
}

/* ---------- единица ввода веса (замечания 4.108: Руслан 3, Mike 1 и 13) ----------
   Журнал и планы хранят килограммы, как прежние версии. У записи дня — u: в какой единице вписаны веса ('kg', 'lb'; 'mix' —
   в один день вписывали и в той, и в другой); у веса в своём плане — ku. Вес, вписанный в другой единице, показывается
   и подставляется в выбранной — ближайшим настоящим шагом снаряда (convStep): штанга, Смит, тренажёры и блоки — 2,5 кг
   или 5 фнт (пара самых мелких обычных блинов: 1,25 кг или 2,5 фнт на сторону), гантели — набор места (availKg) или шаг
   гантелей 2 кг / 5 фнт, гири — 2 кг / 1 фнт (гири через 2 кг; американские подписаны в фунтах: 16 кг — 35, 24 кг — 53),
   доп. вес и прочее — 0,5 кг / 1 фнт. 225 фнт в килограммах — 102,5, а не 102,06; 105 кг в фунтах — 230, а не 231,5.
   Записанное не меняется: вернули единицу — снова 225. Запись без u (прежние версии) читается как килограммы; вес,
   вписанный в ней в фунтах (4.99–4.107 хранили его с точностью 0,00001 кг), узнаётся по числу: в фунтах он кратен 0,25
   (lbLike; из весов через 0,05 кг до 200 кг на это не похож ни один). */
const lbLike = v => v > 0 && Math.abs(v / LB_KG * 4 - Math.round(v / LB_KG * 4)) < 6e-5;
const UNITS = ['kg', 'lb'];
/* единица, в которой вписан вес v записи с единицей u */
function unitOfKg(v, u) { return UNITS.includes(u) ? u : lbLike(v) ? 'lb' : 'kg'; }
/* шаг выбранной единицы для веса, вписанного в другой; it — {ex, eqIds} карточки или {ex, impl} записи журнала */
function convStep(it) {
  const lb = isLb(), ex = it && it.ex; if (!ex) return lb ? 1 : .5;
  const lt = loadType(ex), ids = Array.isArray(it.eqIds) ? it.eqIds : null, impl = it.impl !== undefined ? it.impl : itemImpl(it);
  if (lt === 'assist') return lb ? 5 : 2.5;
  if (impl === 'db') return lb ? 5 : 2;
  if (impl === 'kb') return lb ? 1 : 2;
  if (impl === 'bb' || (ids ? ids.some(i => i === 'smith' || i === 'legpress' || MACHINE.has(i)) : lt === 'kg')) return lb ? 5 : 2.5;
  return lb ? 1 : .5;
}
/* вес из журнала или плана (кг) — в выбранной единице: вписанный в ней — как есть, в другой — ближайший шаг снаряда */
function hereKg(v, u, it) {
  if (!(v > 0) || unitOfKg(v, u) === wu()) return v;
  const av = it && it.ex && typeof availKg === 'function' ? availKg(it) : null;
  if (av) return av.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
  const st = convStep(it);
  return fromU(Math.max(st, Math.round(toU(v) / st) * st));
}
/* подход записи с единицей u — в выбранной единице (основные поля и стороны одинаково: слабая сторона остаётся слабой) */
function hereSet(x, u, it) {
  if (!Array.isArray(x)) return x;
  const c = x.slice(); if (x[0] != null) c[0] = hereKg(x[0], u, it);
  /* дистанция — в ярдах при фунтах (4.118) */
  if (isLb() && isDist(it && it.ex) && typeof x[1] === 'number') c[1] = u === 'lb' ? distYd(x[1]) : Math.round(x[1] / YD_M); /* вписанное в метрах — целыми ярдами, как дистанция плана */
  const sd = x[3]; if (sd && typeof sd === 'object' && Array.isArray(sd.l) && Array.isArray(sd.r)) c[3] = {l:[sd.l[0] == null ? null : hereKg(sd.l[0], u, it), sd.l[1]], r:[sd.r[0] == null ? null : hereKg(sd.r[0], u, it), sd.r[1]]};
  return c;
}
/* запись дня — в выбранной единице; ничего не меняется — та же запись */
function hereSession(s, it) {
  if (!s || !Array.isArray(s.s)) return s;
  const ctx = it && it.ex ? (Array.isArray(it.eqIds) ? it : {ex:it.ex, impl:sessionImpl(it.ex, s)}) : it, out = s.s.map(x => x && hereSet(x, s.u, ctx));
  if (out.every((x, k) => JSON.stringify(x) === JSON.stringify(s.s[k]))) return s;
  /* conv — пересчитан вес (подпись «прошлая запись в килограммах»); метры в ярды — не пересчёт записи, а показ */
  return {...s, s:out, conv:out.some((x, k) => x && (x[0] !== s.s[k][0] || JSON.stringify(x[3]) !== JSON.stringify(s.s[k][3])))};
}
/* что было в плане и в каких единицах вписано — в запись дня (rp, u: 15-autoreg.js, hereKg); k — номер записанного подхода */
function markSession(s, it, n, k) {
  s.target = Math.max(s.target || 0, n);
  if (it.rx.static) s.fmt = 'static';
  markImpl(s, it);
  const rp = it.rx.reps != null ? String(it.rx.reps) : '';
  if (!it.ex.kind && typeof cleanReps === 'function' && cleanReps(rp) === rp) s.rp = rp; else delete s.rp;
  markUnit(s, k);
}
/* единица записи: первый подход — выбранная; дописали подход к уже записанным в другой единице (или в записи прежней
   версии, без u) — 'mix', тогда единица каждого веса — по числу (unitOfKg) */
function markUnit(s, k) {
  const u = wu(), others = s.s.some((v, i) => v && i !== k);
  s.u = !others || s.u === u ? u : 'mix';
}

function validSessions(ss) {
  return Array.isArray(ss) && ss.every(x => x && typeof x.d === 'string' && /^\d{4}-\d\d-\d\d$/.test(x.d) && Array.isArray(x.s));
}
/* Журнал в хранилище — текст; logBase — каким эта вкладка видела его последним (для слияния вкладок, logMergeDisk).
   Испорченный журнал не затирается (Ксения 15): исходный текст — в отложенные (Keep.quarantine), уцелевшее читается
   (обрезанный JSON — repairJson, неверные записи — мимо, checkLog), человек видит сообщение (18a-data-keep.js). */
let logBase = null;
function logParse(text) {
  if (text == null) return {data:{}, foreign:{}, r:logDrops(), cut:false, whole:false};
  let o = null, cut = false;
  try { o = JSON.parse(text); } catch (e) { const rep = repairJson(text); if (rep) { o = rep.value; cut = true; } }
  const c = checkLog(o);
  return {...c, cut, whole:c.whole || o === null};
}
/* 4.118 (Ксения 1): исходный текст отложен — на его место сразу записывается исправленный журнал. Раньше исправленный
   записывался только с новым подходом: до него плашка «Журнал был обрезан» и испорченное в отложенных возвращались при каждом
   запуске, даже после «Удалить». Не удалось отложить (хранилище полно) — хранилище не трогаем */
function logLoadLocal() {
  const raw = Keep.get(LOG_KEY); logBase = raw;
  if (raw == null) return;
  const p = logParse(raw);
  LOG.data = p.data; LOG.foreign = p.foreign;
  if (p.cut || p.whole || p.r.sets || p.r.sessions) {
    const kept = Keep.quarantine(LOG_KEY, raw, p.cut ? 'log: cut' : 'log: ' + JSON.stringify(p.r.why));
    Keep.note('log', {cut:p.cut, whole:p.whole && !Object.keys(p.data).length, empty:!raw.trim(), drops:p.r, kept:Object.values(p.data).reduce((a, ss) => a + ss.length, 0)});
    if (kept) { const text = JSON.stringify(logStoreObject()); if (Keep.set(LOG_KEY, text)) logBase = text; }
  }
}
const logStoreObject = () => ({...LOG.foreign, ...LOG.data});
/* Запись журнала. Перед ней — что сейчас в хранилище: другая вкладка (или приложение с экрана «Домой») могла записать свои
   подходы (Ксения 3, Артём 3) — они сливаются с нашими, а не затираются */
function logSaveLocal() {
  const disk = Keep.get(LOG_KEY);
  if (disk != null && disk !== logBase) logMergeDisk(disk);
  const text = JSON.stringify(logStoreObject());
  if (Keep.set(LOG_KEY, text)) logBase = text;
}
/* Слияние трёх версий: base — что эта вкладка видела, mine — что у неё сейчас, theirs — что в хранилище. По упражнениям,
   записям дня и номерам подходов: изменённое одной стороной — от неё; обе добавили разный подход под одним номером — оба
   остаются (наш — следующим номером); обе правили один подход — наш (последняя правка). Пустое хранилище (очистили
   данные сайта) не стирает записи вкладки — они запишутся обратно. Вернёт упражнения, которые изменились. */
function logMergeDisk(diskText) {
  const changed = [];
  if (diskText == null) return changed;
  const theirs = logParse(diskText), base = logParse(logBase);
  logBase = diskText;
  const J = v => JSON.stringify(v ?? null);
  for (const id of new Set([...Object.keys(LOG.data), ...Object.keys(theirs.data), ...Object.keys(base.data)])) {
    const mine = LOG.data[id] || [], was = base.data[id] || [], th = theirs.data[id] || [];
    let out;
    if (J(mine) === J(was)) out = th;
    else if (J(th) === J(was) || J(th) === J(mine)) out = mine;
    else out = mergeThree(mine, was, th);
    if (J(out) !== J(LOG.data[id] || [])) { changed.push(id); if (out.length) LOG.data[id] = out; else delete LOG.data[id]; }
  }
  for (const [id, ss] of Object.entries(theirs.foreign)) if (!Object.prototype.hasOwnProperty.call(LOG.foreign, id)) LOG.foreign[id] = ss;
  return changed;
}
function mergeThree(mine, was, th) {
  const J = v => JSON.stringify(v ?? null), at = (ss, d) => ss.find(x => x.d === d), out = [];
  for (const d of new Set([...mine, ...was, ...th].map(x => x.d))) {
    const m = at(mine, d), w = at(was, d), t = at(th, d);
    if (J(m) === J(w)) { if (t) out.push(t); continue; }
    if (J(t) === J(w) || J(t) === J(m)) { if (m) out.push(m); continue; }
    if (!m || !t) { out.push(m || t); continue; } /* одна сторона удалила запись, другая дописала — остаётся дописанное */
    const s = [], extra = [], wk = k => w && w.s[k] || null;
    for (let k = 0; k < Math.max(m.s.length, t.s.length); k++) {
      const a = m.s[k] || null, b = t.s[k] || null, o = wk(k);
      if (J(a) === J(o)) s[k] = b; else if (J(b) === J(o) || J(a) === J(b)) s[k] = a;
      else if (!o && a && b) { s[k] = b; extra.push(a); } /* обе вкладки записали подход под этим номером */
      else s[k] = a;
    }
    while (s.length && !s[s.length - 1]) s.pop();
    s.push(...extra);
    const o = {...t, ...m, s:s.map(v => v || null)};
    if (m.target || t.target) o.target = Math.max(m.target || 0, t.target || 0);
    if (m.at || t.at) o.at = Math.min(...[m.at, t.at].filter(Number.isFinite));
    if ((m.u || t.u) && m.u !== t.u) o.u = 'mix'; /* вкладки вписывали в разных единицах — единица каждого веса по числу */
    out.push(o);
  }
  return out.filter(x => x && x.s.some(Boolean)).sort((p, q) => p.d < q.d ? -1 : 1);
}

/* Объединение двух историй (аккаунт и браузер, копия и журнал): по дате; запись одного дня — подходы по номерам: где у одной
   пусто, берётся другая; где обе записаны и различаются — первая (a). Предела числа записей нет (Ксения 5): раньше хранились
   только 150 последних занятий упражнения, старые молча удалялись — годовой журнал жима занимает ~10 КБ из ~5 МБ хранилища. */
function mergeSessions(a, b) {
  const by = new Map();
  for (const x of a || []) by.set(x.d, x);
  for (const x of b || []) { const cur = by.get(x.d); by.set(x.d, cur ? unionSession(cur, x) : x); }
  return [...by.values()].sort((p, q) => p.d < q.d ? -1 : 1);
}

async function logInit() {
  const c = window.claude;
  if (!c || typeof c.use !== 'function') { LOG.mode = 'local'; LOG.canExport = true; logRefresh(null); return; }
  let db = null, user = null;
  try { [db, user, LOG.dl] = await Promise.all([c.use('db'), c.use('user'), c.use('downloads')]); } catch (e) {}
  LOG.canExport = !!LOG.dl;
  const uid = user ? await user.id() : null;
  if (!db || !uid) { LOG.mode = 'local'; logRefresh(null); return; }
  try { LOG.col = db.collection('data/users/' + uid); } catch (e) { LOG.mode = 'local'; logRefresh(null); return; }
  LOG.mode = 'cloud';
  const before = JSON.parse(JSON.stringify(LOG.data));
  let first = true;
  LOG.col.onSnapshot(snap => {
    const remote = {};
    let bodyDoc = null, heartDoc = null;
    for (const d of snap.docs) { const b = d.data(); if (d.id === '_body') bodyDoc = b; else if (d.id === '_heart') heartDoc = b; else if (b && EXI[d.id] && validSessions(b.sessions)) remote[d.id] = b.sessions; }
    const changed = [], wasFirst = first;
    if (first) {
      first = false;
      /* записи, сделанные в этом браузере до подключения, переносим в аккаунт */
      for (const id of new Set([...Object.keys(remote), ...Object.keys(before)])) {
        const merged = mergeSessions(remote[id], before[id]);
        if (JSON.stringify(merged) !== JSON.stringify(remote[id] || [])) { LOG.data[id] = merged; logTouch(id, true); }
        else LOG.data[id] = remote[id];
        changed.push(id);
      }
    } else {
      for (const id of new Set([...Object.keys(remote), ...Object.keys(LOG.data)])) {
        if (LOG.pending[id]) continue;
        const r = remote[id] || [];
        if (JSON.stringify(r) === JSON.stringify(LOG.data[id] || [])) continue;
        if (r.length) LOG.data[id] = r; else delete LOG.data[id];
        changed.push(id);
      }
    }
    logSaveLocal();
    bodyRemote(bodyDoc, wasFirst);
    heartRemote(heartDoc, wasFirst); /* пульс: 14b-heart.js */
    logRefresh(changed);
  }, err => {
    if (err && err.code === 'unavailable') return;
    LOG.mode = 'local'; LOG.err = 'Связь с аккаунтом потеряна — новые записи сохраняются в этом браузере.'; logRefresh(null);
  });
  logRefresh(null);
}

function logTouch(id, now) {
  logSaveLocal();
  if (LOG.mode !== 'cloud') return;
  LOG.pending[id] = true;
  clearTimeout(LOG.timers[id]);
  LOG.timers[id] = setTimeout(() => logFlush(id), now ? 0 : 800);
}
async function logFlush(id, retried) {
  if (LOG.writing[id]) { LOG.again[id] = true; return; }
  LOG.writing[id] = true;
  try {
    const ss = (LOG.data[id] || []).filter(x => x.s.some(Boolean));
    if (ss.length) await LOG.col.doc(id).set({ex:id, sessions:ss});
    else await LOG.col.doc(id).delete();
  } catch (e) {
    const code = e && e.code;
    if (code === 'unavailable' && !retried) { LOG.writing[id] = false; setTimeout(() => logFlush(id, true), 600 + Math.random() * 900); return; }
    if (code === 'quota_exceeded') LOG.err = 'Хранилище журнала заполнено. Удалите старые записи или сделайте резервную копию.';
    else { LOG.mode = 'local'; LOG.err = 'Сохранить в аккаунт не получилось — записи сохраняются в этом браузере.'; }
    logRefresh(null);
  } finally {
    LOG.writing[id] = false;
    if (LOG.again[id]) { LOG.again[id] = false; logFlush(id); } else LOG.pending[id] = false;
  }
}

function todaySession(id, create) {
  let ss = LOG.data[id];
  if (!ss) { if (!create) return null; ss = LOG.data[id] = []; }
  const d = todayKey();
  let s = ss.find(x => x.d === d);
  if (!s && create) {
    /* at — когда начато упражнение: порядок выполнения внутри дня (выгрузка для Excel) */
    s = {d, s:[], at:Date.now()};
    /* неделя цикла: программы или своего плана, сохранённого из недели (planWeekNo, 11d-custom.js) */
    const wk = typeof planWeekNo === 'function' ? planWeekNo() : S.mode === 'program' ? S.week : null; if (wk) s.wk = wk;
    /* 4.126: день программы — по нему отмечаются сделанные дни и считаются недели цикла (11n-week-days.js: weekDayTag) */
    const pd = typeof weekDayTag === 'function' ? weekDayTag() : null; if (pd) s.pd = pd;
    ss.push(s); ss.sort((a, b) => a.d < b.d ? -1 : 1);
  }
  return s;
}
/* прошлые записи упражнения — все, кроме сегодняшней: запись «из будущего» (часы переведены назад) — тоже прошлый раз */
function pastSessions(id) { const d = todayKey(); return byRecent((LOG.data[id] || []).filter(x => x.d !== d && x.s.some(Boolean)), d); }
function cleanToday(id) {
  const ss = LOG.data[id]; if (!ss) return;
  const s = ss.find(x => x.d === todayKey()); if (!s) return;
  while (s.s.length && !s.s[s.s.length - 1]) s.s.pop();
  if (!s.s.length) ss.splice(ss.indexOf(s), 1);
  if (!ss.length) delete LOG.data[id];
}

/* ---------- что записываем ---------- */
function loadType(ex) {
  if (ex.assist) return 'assist'; /* гравитрон: записываем противовес, меньше — тяжелее */
  if (ex.eq.some(g => g.every(id => WEIGHTED.has(id)))) return 'kg';
  if (ex.g === 'cardio' || ex.eq.some(g => g.includes('band') || g.includes('abwheel'))) return 'none';
  return 'extra';
}
function repLabel(ex) { return ex.kind === 'time' ? 'Секунды' : ex.kind === 'dist' ? (isLb() ? 'Ярды' : 'Метры') : 'Повторы'; }
/* шаг прибавки, кг. В фунтах — свои шаги (блины 2,5 и 5 фнт, гантели через 5 фнт): штанга и тренажёры +5 фнт на верх тела,
   +10 на ноги, жим ногами +20, гантели и гири +5; в килограммах они хранятся точно — показываются целыми фунтами */
function stepFor(it) {
  const ids = it.eqIds || [], lower = LOWER_G.has(it.ex.g), lb = isLb();
  const st = ids.includes('legpress') || ids.includes('hack') ? (lb ? 20 : 10)
    : ids.includes('bb') || ids.includes('smith') || ids.some(i => MACHINE.has(i)) ? (lb ? (lower ? 10 : 5) : (lower ? 5 : 2.5))
    : ids.includes('db') ? (lb ? 5 : 2) : ids.includes('kb') ? (lb ? 5 : 4) : (lb ? 5 : 2.5);
  return lb ? st * LB_KG : st;
}
const roundTo = (v, st) => Math.max(0, Math.round(v / st) * st);
/* сетка весов в фунтах (кг): гантели и гири — через 5 фнт, штанга, тренажёры и стек — через 2,5 фнт */
function gridFor(it) { const ids = it.eqIds || []; return (ids.includes('db') || ids.includes('kb') ? 5 : 2.5) * LB_KG; }
/* следующий вес вверх и вниз на шаг st; в фунтах — с округлением до сетки g: вес, записанный в килограммах, в фунтах
   не круглый (60 кг = 132,28 фнт → 137,5, а не 137,28). В килограммах — как раньше, ± шаг от записанного */
function stepUp(w, st, g) {
  if (!isLb() || !g) return w + st;
  let v = Math.round((w + st) / g) * g; if (v <= w + 1e-6) v += g; return v;
}
function stepDown(w, st, g) {
  if (!isLb() || !g) return Math.max(0, w - st);
  let v = Math.round((w - st) / g) * g; if (v >= w - 1e-6) v -= g; return Math.max(0, v);
}
/* повторы плана по подходам (пирамида своего плана, 11d-custom.js: cleanReps): «10/8/6/5» → [10, 8, 6, 5];
   диапазон или одно число — null */
function repsPlanOf(r) { const s = String(r ?? ''); if (!s.includes('/')) return null; const l = s.split('/').map(Number); return l.length > 1 && l.every(v => v > 0) ? l : null; }
/* цель подхода k (с нуля): у пирамиды — своё число (подходов больше списка — последнее), иначе диапазон как есть */
/* слово к числу повторов задания: «3 повтора», «5 повторов», «1 повтор»; диапазон («8–12») и прочее — «повторов»
   (Руслан 19: было «Задание 3 повторов») */
function repsWord(r) { const s = String(r).trim(); return /^\d+$/.test(s) ? plural(+s, 'повтор', 'повтора', 'повторов') : 'повторов'; }
function planReps(rx, k) { const l = repsPlanOf(rx.reps); return l ? String(l[Math.min(k, l.length - 1)]) : String(rx.reps); }
/* границы повторов: «8–12» → [8, 12]; у пирамиды — от меньшего до большего */
function parseRange(r) { const l = repsPlanOf(r); if (l) return [Math.min(...l), Math.max(...l)]; const m = String(r).match(/(\d+)\D+(\d+)/); if (m) return [+m[1], +m[2]]; const n = parseInt(r, 10); return [n || 0, n || 0]; }
/* расчётный максимум по Эпли: вес × (1 + повторы / 30), повторы сверх 12 не в счёт. Подход в один повтор — это и есть
   максимум того дня: сам вес, без +3 % формулы (Руслан 7: сингл 160 давал «165,5») */
const e1rm = (kg, reps) => reps <= 1 ? kg : kg * (1 + Math.min(reps, 12) / 30);
/* следующий вес вверх (Руслан 8, Ольга 1): у гантелей и гирь с набором места (availKg, 17-warmup.js) — следующий из набора,
   а тяжелее нет — null (прогресс повторами); без набора — шаг прибавки, но гантели в килограммах, кратные 2,5 и не кратные 2
   (12,5, 52,5), — через 2,5: в таком ряду гантелей 54,5 нет */
function nextUp(it, w, step) {
  const av = typeof availKg === 'function' ? availKg(it) : null;
  if (av) { const n = av.find(v => v > w + 1e-6); return n == null ? null : n; }
  if (!isLb() && itemImpl(it) === 'db' && Math.abs(w / 2.5 - Math.round(w / 2.5)) < 1e-6 && Math.abs(w / 2 - Math.round(w / 2)) > 1e-6) return w + 2.5;
  return stepUp(w, step, gridFor(it));
}
/* повторов в подходе с весом, до которых ведёт прогресс повторами, когда тяжелее гантелей нет: 30 — в пределах лёгких весов,
   с которыми мышцы растут при подходах до отказа (Schoenfeld et al., J Strength Cond Res 2015; 29(10):2954–2963: лёгкая
   группа — 25–35 повторов в подходе) */
const REPS_CAP = 30;

/* ---------- подсказка по двойной прогрессии ---------- */
/* прогрессия — по основным полям подхода (у Л/П это слабая сторона); если в прошлый раз одна сторона отставала —
   короткая строка об этом */
function suggest(it) {
  const res = suggestBase(it), last = res.prev || pastSessions(it.ex.id).slice(-1)[0], note = weakSideNote(it.ex, last);
  if (note) res.text += ' ' + note;
  return res;
}
function suggestBase(it) {
  /* статодинамика и обычные подходы ведутся раздельно: вес в них отличается примерно вдвое */
  /* прошлые записи — в выбранной единице (hereSession): вписанное в другой — к шагу снаряда, и подсказка, и прибавка в ней */
  const ex = it.ex, lt = loadType(ex), all = pastSessions(ex.id).map(s => hereSession(s, it)), past = all.filter(s => (s.fmt === 'static') === !!it.rx.static);
  const [lo, hi] = parseRange(it.rx.reps), rp = repsPlanOf(it.rx.reps);
  /* цель подхода k (с нуля): [нижняя, верхняя]; у пирамиды повторов — своё число подхода */
  const tgt = k => { if (!rp) return [lo, hi]; const v = rp[Math.min(k, rp.length - 1)]; return [v, v]; };
  const unit = ex.kind === 'time' ? ' с' : ex.kind === 'dist' ? ' м' : '';
  const week = typeof planWeek === 'function' ? planWeek() : S.mode === 'program' ? WEEKS[S.week - 1] : null;
  const step = stepFor(it);
  const res = {tone:'new', kg:null, reps:[], text:'', prev:null};
  /* вес по плану (свой план, план тренера) — цель вместо подсказки по прогрессии */
  if (it.rx.kgPlan && lt !== 'none') {
    const prev = past[past.length - 1] || null, ps = prev ? prev.s.filter(Boolean) : [], plan = planKgsHere(it);
    /* в тексте — не больше весов, чем подходов (4.114, Руслан 13: «4 × 3–5», а в подсказке пять весов из своего плана);
       весов меньше, чем подходов, — последний повторяется, как и в плане */
    const nSets = Math.max(1, it.rx.sets || 1), fitN = l => l.length > nSets ? l.slice(0, nSets) : l;
    res.tone = 'plan'; res.kgs = plan; res.kg = plan[0]; res.prev = prev;
    const what = lt === 'assist' ? 'Противовес по плану' : lt === 'extra' ? 'Дополнительный вес по плану' : 'Вес по плану';
    res.text = `${what}: ${withW(planKgText(fitN(plan)))}.` + (rp ? ` Повторы по плану: ${rp.join(' / ')}.` : '') + (ps.length ? ` В прошлый раз: ${ps.map(x => (x[0] ? fmtKg(x[0]) + '×' : '') + x[1]).join(', ')}.` : '');
    /* после перерыва — и вес по плану ниже, на то же число (layoffInfo, 15-autoreg.js); противовес — не трогаем */
    const lay = past.length && lt === 'kg' && typeof layoffInfo === 'function' ? layoffInfo() : null;
    if (lay) {
      const fine = isLb() ? 5 * LB_KG : (it.eqIds || []).includes('kb') ? 4 : (it.eqIds || []).includes('db') ? 2 : 2.5;
      res.tone = 'deload'; res.layoff = true; res.kgs = plan.map(v => roundTo(v * (1 - lay.pct / 100), fine)); res.kg = res.kgs[0];
      res.text = 'После перерыва в {g}: {kg} вместо {was} по плану (примерно на {p}% меньше), не до предела.'.replace(/\{(\w+)\}/g, (_, k) => ({g:`${lay.gap} ${plural(lay.gap, 'день', 'дня', 'дней')}`, kg:withW(planKgText(fitN(res.kgs))), was:planKgText(fitN(plan)), p:lay.pct})[k]);
    }
    return res;
  }
  /* прошлых тренировок нет, а сегодня подходы уже записаны — не «Первая запись», а сколько сделано и что дальше */
  const today = !past.length && todayNote(it, lt);
  if (today) { res.tone = 'today'; res.text = today; return res; }
  if (it.rx.static && !past.length) {
    const last = all[all.length - 1], kgs = last ? last.s.filter(Boolean).map(x => x[0]).filter(v => v > 0) : [];
    if (lt === 'kg' && kgs.length) {
      const w = Math.max(...kgs); res.kg = roundTo(w * .6, step);
      res.text = `Статодинамика: около ${fmtW(res.kg, 'g')} — примерно 60% от прошлого рабочего веса (${fmtW(w)}). К концу подхода мышца сильно горит, но повторы ещё получаются.`;
    } else res.text = lt === 'kg' ? 'Первая запись в статодинамике. Возьмите около половины обычного рабочего веса: к концу подхода мышца сильно горит, но повторы ещё получаются.'
      : lt === 'assist' ? 'Первая запись в статодинамике. Подберите противовес, при котором к концу подхода мышца сильно горит, но повторы ещё получаются.'
      : 'Первая запись в статодинамике. Отметьте, сколько медленных повторов получилось в каждом подходе.';
    return res;
  }
  if (!past.length) {
    /* запас — тот же, что в строке нагрузки карточки (rx.rir из prescribe, reserveOf в 11-planner.js) */
    const rir = it.rx.rir !== undefined ? it.rx.rir : reserveOf(week);
    /* простыми словами (11-planner.js): запас — «остаются силы ещё на 2», «почти до отказа» — «получаются чисто, а больше —
       уже нет», «без отказа» — «не до предела»; фразы с {r} и {n} переводятся целиком */
    const range = rp ? rp.join(' / ') : lo === hi ? String(lo) : lo + '–' + hi, r = range + (unit || ' ' + plural(hi, 'повтор', 'повтора', 'повторов'));
    const say = (f, n) => f.replace('{r}', r).replace('{n}', n || '');
    const nr = week && week.deload ? 'deload' : ex.type === 'i' && S.goal === 'cut' ? 'burn' : 'near';
    res.text = lt === 'assist' ? (rir ? say('Первая запись. Подберите противовес, с которым {r} получаются и остаются силы ещё на {n}.', reserveNum(rir))
        : nr === 'deload' ? say('Первая запись. Подберите противовес, с которым {r} даются не до предела.')
        : nr === 'burn' ? say('Первая запись. Подберите противовес, с которым {r} доводят мышцу до сильного жжения.')
        : say('Первая запись. Подберите противовес, с которым {r} получаются чисто, а больше — уже нет.'))
      : lt === 'kg'
      ? (ex.kind === 'dist' ? 'Первая запись. Возьмите тяжёлые снаряды, с которыми проходите дистанцию без остановок.'
        : rir ? say('Первая запись. Подберите вес, с которым {r} получаются и остаются силы ещё на {n}.', reserveNum(rir))
        : nr === 'deload' ? say('Первая запись. Подберите вес, с которым {r} даются не до предела.')
        : nr === 'burn' ? say('Первая запись. Подберите вес, с которым {r} доводят мышцу до сильного жжения.')
        : say('Первая запись. Подберите вес, с которым {r} получаются чисто, а больше — уже нет.'))
      /* кардио одним отрезком (11-planner.js: rx.run) — без «в каждом подходе» (4.119, Михаил Аркадьевич 6) */
      : it.rx.run && it.rx.sets === 1 ? 'Первая запись. Отметьте, сколько секунд получилось.'
      : `Первая запись. Отметьте, сколько ${ex.kind === 'time' ? 'секунд' : ex.kind === 'dist' ? 'метров' : 'повторов'} получилось в каждом подходе.`;
    return res;
  }
  const prev = past[past.length - 1];
  res.prev = prev;
  const sets = prev.s.filter(Boolean);
  const kgs = sets.map(x => x[0]).filter(v => v > 0);
  const work = kgs.length ? Math.max(...kgs) : null;
  const prevList = sets.map(x => (x[0] ? fmtKg(x[0]) + '×' : '') + x[1]).join(', ');
  if (ex.kind === 'dist') { res.tone = 'same'; res.kg = work; res.text = work ? `В прошлый раз — ${fmtW(work)}. Попробуйте пройти дальше или взять тяжелее.` : `В прошлый раз: ${prevList} м.`; return res; }
  /* после перерыва (layoffInfo, 15-autoreg.js): вес ниже прежнего по шкале — то же число, что в плашке «По вашему журналу»;
     у пирамиды — каждый подход; у противовеса — больше; без веса — повторы по нижней границе, не до предела */
  const lay = typeof layoffInfo === 'function' ? layoffInfo() : null;
  if (lay && !ex.kind) {
    /* шаг округления — мельче шага прибавки (у жима ногами прибавка 10 кг, а сбросить на 10 % от 60 — до 55): блины 2,5 кг
       (гантели 2, гири 4; в фунтах — 5) — тогда число на экране близко к проценту шкалы */
    const ids = it.eqIds || [], fine = isLb() ? 5 * LB_KG : ids.includes('kb') ? 4 : ids.includes('db') ? 2 : 2.5;
    const f = 1 - lay.pct / 100, pk = sets.map(x => x[0]), mixed = (lt === 'kg' || lt === 'extra') && pk.length > 1 && pk.every(v => v > 0) && !pk.every(v => v === pk[0]) && !hasSlip(it, pk);
    /* фразы с {g} (перерыв), {kg}, {was}, {p} переводятся целиком: в английском слова стоят в другом порядке */
    const say = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? ''), g = `${lay.gap} ${plural(lay.gap, 'день', 'дня', 'дней')}`;
    res.tone = 'deload'; res.reps = sets.map((x, i) => tgt(i)[0]);
    if (lt === 'kg' && work) {
      if (mixed) { res.kgs = pk.map(v => roundTo(v * f, fine)); res.kg = res.kgs[0]; res.text = say('После перерыва в {g}: веса примерно на {p}% меньше прошлых — {kg}, не до предела.', {g, p:lay.pct, kg:withW(res.kgs.map(fmtKg).join(' / '))}); }
      else { res.kg = roundTo(work * f, fine); res.text = say('После перерыва в {g}: {kg} вместо {was} (примерно на {p}% меньше), не до предела.', {g, p:lay.pct, kg:fmtW(res.kg), was:fmtKg(work)}); }
      return res;
    }
    if (lt === 'assist' && work) {
      res.kg = Math.max((Math.floor(work / step) + 1) * step, roundTo(work / f, fine));
      res.text = say('После перерыва в {g}: противовес {kg} вместо {was}, не до предела.', {g, kg:fmtW(res.kg), was:fmtKg(work)});
      return res;
    }
    res.kg = work; res.text = say('После перерыва в {g}: повторы по нижней границе плана, не до предела. В прошлый раз: {prev}.', {g, prev:prevList});
    return res;
  }
  /* пирамида или сброс (веса подходов в прошлый раз разные): совет — по верхнему подходу, подсказки — по каждому подходу */
  const pyr = !ex.kind && (lt === 'kg' || lt === 'extra') && pyramidAdvice(it, res, sets, past, tgt, step, week, rp);
  if (pyr) return pyr;
  if (!week && AR.light && work && (lt === 'kg' || lt === 'assist')) {
    res.tone = 'deload'; res.kg = lt === 'assist' ? Math.max((Math.floor(work / step) + 1) * step, roundTo(work * 1.1, step)) : roundTo(work * .9, step); res.reps = sets.map((x, i) => tgt(i)[0]);
    res.text = lt === 'assist' ? `Облегчённый режим: противовес ${fmtW(res.kg)} вместо ${fmtKg(work)}, не до предела.` : `Облегчённый режим: ${fmtW(res.kg)} вместо ${fmtKg(work)}, не до предела.`;
    return res;
  }
  if (week && week.deload && work) {
    res.tone = 'deload'; res.kg = lt === 'assist' ? Math.max((Math.floor(work / step) + 1) * step, roundTo(work * 1.15, step)) : roundTo(work * .85, step);
    res.reps = sets.map((x, i) => tgt(i)[0]);
    res.text = lt === 'assist' ? `Разгрузка: противовес ${fmtW(res.kg)} вместо ${fmtKg(work)}, не до предела.` : `Разгрузка: ${fmtW(res.kg)} вместо ${fmtKg(work)}, не до предела.`;
    return res;
  }
  const required=prev.target || (it.rx.circ ? it.rounds : it.rx.sets) || 1;
  const allTop=prev.s.length>=required && Array.from({length:required},(_,k)=>prev.s[k]).every((v,k)=>v && v[1]>=tgt(k)[1] && (!work || v[0]===work));
  const anyLow = sets.some((x, i) => (!work || x[0] === work) && x[1] < tgt(i)[0]);
  /* тяжелее гантелей или гирь в этом месте нет — прогресс повторами (Руслан 8, Ольга 1): тот же вес, на повтор больше,
     до REPS_CAP; дальше — медленнее опускание или ступень тяжелее */
  const up = allTop && lt === 'kg' && work ? nextUp(it, work, step) : undefined;
  if (allTop && lt === 'kg' && work && up == null) {
    const name = itemImpl(it) === 'kb' ? 'гирь' : 'гантелей', place = typeof placeOf === 'function' ? placeOf().name : '';
    res.tone = 'same'; res.kg = work; res.noHeavier = true;
    const capped = sets.every(x => x[1] >= REPS_CAP);
    res.reps = sets.map(x => Math.min(REPS_CAP, x[1] + 1));
    res.text = (capped ? 'В месте «{place}» нет {what} тяжелее {w}, а повторов уже {n}: замедлите опускание до 3–4 с или возьмите упражнение тяжелее.'
      : 'В месте «{place}» нет {what} тяжелее {w} — прибавляйте повторы: в следующий раз на 1 больше в каждом подходе. В прошлый раз: {prev}.')
      .replace(/\{(\w+)\}/g, (_, k) => ({w:fmtW(work, 'g'), what:name, place, n:REPS_CAP, prev:prevList})[k]);
    return res;
  }
  if (allTop) {
    if (lt === 'kg' && work) {
      res.tone = 'up'; res.kg = up; res.reps = sets.map((x, i) => tgt(i)[0]);
      if (weekReserve(it, res, past, step, week, prevList)) return res;
      res.text = rp ? `Прибавьте до ${fmtW(res.kg, 'g')} (+${fmtKg(res.kg - work)}). В прошлый раз все подходы по плану: ${prevList}.` : `Прибавьте до ${fmtW(res.kg, 'g')} (+${fmtKg(res.kg - work)}). В прошлый раз все подходы на верхней границе: ${prevList}.`;
    } else if (lt === 'assist' && work) {
      res.tone = 'up'; res.kg = stepDown(work, step, gridFor(it)); res.reps = sets.map((x, i) => tgt(i)[0]);
      res.text = rp ? `Уменьшите противовес до ${fmtW(res.kg, 'g')} (−${fmtKg(work - res.kg)}). В прошлый раз все подходы по плану: ${prevList}.` : `Уменьшите противовес до ${fmtW(res.kg, 'g')} (−${fmtKg(work - res.kg)}). В прошлый раз все подходы на верхней границе: ${prevList}.`;
    } else if (ex.kind === 'time') {
      res.tone = 'up'; res.kg = work; res.reps = sets.map(() => hi + 10);
      res.text = `Все подходы на верхней границе. Держите на 10 с дольше${lt === 'extra' ? ' или добавьте вес (например, рюкзак)' : ''}.`;
    } else {
      res.tone = 'up'; res.kg = work; res.reps = sets.map((x, k) => x[1] + 1);
      res.text = lt === 'extra' ? `Все подходы на верхней границе (${prevList}). Добавьте вес (например, рюкзак) или опускайтесь медленнее — за 4 с.` : `Все подходы на верхней границе (${prevList}). Возьмите ленту потуже.`;
    }
    return res;
  }
  if (anyLow) {
    const before = past.length > 1 ? past[past.length - 2].s.filter(Boolean) : [];
    const bWork = before.length ? Math.max(0, ...before.map(x => x[0] || 0)) : 0;
    const lowAgain = work && bWork === work && before.some((x, i) => x[0] === work && x[1] < tgt(i)[0]);
    if (lt === 'kg' && work && lowAgain) {
      res.tone = 'down'; res.kg = roundTo(work * 0.9, step); res.reps = sets.map((x, i) => tgt(i)[0]);
      res.text = rp ? `Две тренировки подряд меньше плана — снизьте до ${fmtW(res.kg, 'g')} и наберите повторы.` : `Две тренировки подряд меньше ${lo}${unit} — снизьте до ${fmtW(res.kg, 'g')} и наберите повторы.`;
    } else if (lt === 'assist' && work != null && lowAgain) {
      res.tone = 'down'; res.kg = stepUp(work, step, gridFor(it)); res.reps = sets.map((x, i) => tgt(i)[0]);
      res.text = rp ? `Две тренировки подряд меньше плана — увеличьте противовес до ${fmtW(res.kg, 'g')} и наберите повторы.` : `Две тренировки подряд меньше ${lo} — увеличьте противовес до ${fmtW(res.kg, 'g')} и наберите повторы.`;
    } else {
      res.tone = 'same'; res.kg = work; res.reps = sets.map((x, i) => Math.max(tgt(i)[0], x[1]));
      const keep = work ? `Оставьте ${fmtW(work)}` : 'Тот же вариант';
      res.text = rp ? `${keep} и доберите до плана: ${rp.join(' / ')}. В прошлый раз: ${prevList}.` : `${keep} и доберите до ${lo}${unit} в каждом подходе. В прошлый раз: ${prevList}.`;
    }
    return res;
  }
  res.tone = 'same'; res.kg = work; res.reps = sets.map((x, i) => Math.min(tgt(i)[1], x[1] + 1));
  res.text = `${work ? `${lt === 'assist' ? 'Тот же противовес' : 'Тот же вес'} — ${fmtW(work)}` : 'Тот же вариант'}, цель — на 1${unit || ' повтор'} больше: в прошлый раз ${prevList}.`;
  if (lt === 'kg' && work) weekReserve(it, res, past, step, week, prevList);
  return res;
}
/* Неделя «Вход» (первая неделя цикла, запас повторов WEEKS[0].rir): совет «тот же вес, на повтор больше» или «прибавьте» не
   должен требовать больше,
   чем даёт расчётный максимум по журналу (Руслан 11: неделя «Вход», в прошлый раз 200×3 — «тот же вес, цель 4» — это 200×4 и
   ещё 3 в запасе, 7 повторов до предела, ≈247 кг расчётного максимума при его 225). Тогда — вес от лучшего расчётного
   максимума (e1rm, Эпли), чтобы нижняя граница повторов оставляла запас недели: максимум / (1 + (повторы + запас) / 30) — та же
   формула, что процент в карточке (pctNums, 11-planner.js). Допуск — 3%. Только в «Вход»: с него веса подбираются заново, а в
   неделях нагрузки и пика двойная прогрессия идёт от весов «Входа» (расчётный максимум по подходам с запасом занижен).
   Вернёт true, если совет заменён. */
function weekReserve(it, res, all, step, week, prevList) {
  const rir = it.rx.rir;
  if (!week || week !== WEEKS[0] || !rir || !res.kg || it.rx.static || it.ex.kind) return false;
  const best = Math.max(0, ...all.flatMap(s => s.s.filter(x => x && x[0] > 0 && x[1] > 0).map(x => e1rm(x[0], x[1]))));
  const reps = Math.max(0, ...res.reps.filter(v => v > 0)), [lo, hi] = parseRange(it.rx.reps);
  if (!best || !reps || e1rm(res.kg, reps + rir.lo) <= best * 1.03) return false;
  const kg = Math.floor(best / (1 + (lo + rir.lo) / 30) / step + 1e-9) * step;
  if (!(kg > 0) || kg >= res.kg) return false;
  res.tone = 'same'; res.kg = kg; res.reps = res.reps.map(() => lo);
  const r = lo === hi ? String(lo) : lo + '–' + hi;
  res.text = 'Неделя «{w}»: {kg} — с этим весом {r} повторов оставят силы ещё на {n} (расчётный максимум по журналу ≈{max}). В прошлый раз: {prev}.'
    .replace(/\{(\w+)\}/g, (_, k) => ({w:week.name, kg:fmtW(kg), r, n:reserveNum(rir), max:fmtW(Math.round(best / step) * step), prev:prevList})[k] ?? '');
  return true;
}
/* Пирамида или сброс в прошлый раз: веса подходов разные (все записаны с весом). Совет — по верхнему подходу (самый
   тяжёлый вес; таких подходов может быть несколько), остальные подходы — как в прошлый раз; не «оставьте верхний вес
   в каждом подходе». res.kgs — вес каждого подхода (подсказки в таблице и в режиме тренировки, ownKgs), res.reps —
   повторы. Иначе null — один вес на все подходы, обычная двойная прогрессия. */
function pyramidAdvice(it, res, sets, past, tgt, step, week, rp) {
  const pk = sets.map(x => x[0]);
  if (pk.length < 2 || pk.some(v => !(v > 0)) || pk.every(v => v === pk[0]) || hasSlip(it, pk)) return null;
  const W = Math.max(...pk), top = pk.map((v, i) => i).filter(i => pk[i] === W), one = top.length === 1;
  res.kgs = pk.slice(); res.reps = sets.map((x, i) => rp ? tgt(i)[0] : x[1]);
  const topText = one ? `Верхний подход: ${fmtW(W)} × ${sets[top[0]][1]}` : `Подходы с ${fmtW(W, 'i')}: ${top.map(i => sets[i][1]).join(', ')}`;
  const rest = 'Остальные подходы — как в прошлый раз.';
  const ease = !week && AR.light ? .9 : week && week.deload ? .85 : 0;
  if (ease) {
    res.tone = 'deload'; res.kgs = pk.map(v => roundTo(v * ease, step)); res.reps = sets.map((x, i) => tgt(i)[0]); res.kg = res.kgs[0];
    res.text = `${ease === .9 ? 'Облегчённый режим' : 'Разгрузка'}: веса на ${Math.round((1 - ease) * 100)}% меньше прошлых — ${withW(res.kgs.map(fmtKg).join(' / '))}, не до предела.`;
    return res;
  }
  const nw = top.every(i => sets[i][1] >= tgt(i)[1]) ? nextUp(it, W, step) : null; /* тяжелее нет — повторы, как ниже */
  if (nw != null) {
    for (const i of top) { res.kgs[i] = nw; res.reps[i] = tgt(i)[0]; }
    res.tone = 'up'; res.kg = res.kgs[0];
    res.text = `${topText} — ${one ? 'на верхней границе. В следующий раз в нём' : 'все на верхней границе. В следующий раз в них'} ${fmtW(nw)} (+${fmtKg(nw - W)}). ${rest}`;
    return res;
  }
  /* верхний подход второй раз подряд ниже нижней границы при том же весе — снизить его */
  const before = past.length > 1 ? past[past.length - 2].s.filter(Boolean) : [];
  const bW = before.length ? Math.max(0, ...before.map(x => x[0] || 0)) : 0;
  const lowAgain = bW === W && top.some(i => sets[i][1] < tgt(i)[0]) && before.some((x, i) => x[0] === W && x[1] < tgt(i)[0]);
  if (lowAgain) {
    const nw = roundTo(W * .9, step);
    for (const i of top) { res.kgs[i] = nw; res.reps[i] = tgt(i)[0]; }
    res.tone = 'down'; res.kg = res.kgs[0];
    res.text = one ? `Две тренировки подряд в верхнем подходе не хватило повторов — в следующий раз возьмите в нём ${fmtW(nw)} и наберите повторы. ${rest}`
      : `Две тренировки подряд в подходах с ${fmtW(W, 'i')} не хватило повторов — в следующий раз возьмите в них ${fmtW(nw)} и наберите повторы. ${rest}`;
    return res;
  }
  /* неделя с запасом повторов («Вход»): не «доберите до 4» — это спорило бы с «оставляйте силы ещё на 3» (Руслан, прошлое 11):
     верхний подход — как в прошлый раз, с запасом */
  if (week && week === WEEKS[0] && it.rx.rir && !it.ex.kind) {
    for (const i of top) res.reps[i] = Math.max(tgt(i)[0], Math.min(sets[i][1], tgt(i)[1]));
    res.tone = 'same'; res.kg = res.kgs[0];
    res.text = (one ? '{top} — в неделю «{w}» повторите его, оставляя силы ещё на {n}. {rest}' : '{top} — в неделю «{w}» повторите их, оставляя силы ещё на {n}. {rest}')
      .replace(/\{(\w+)\}/g, (_, k) => ({top:topText, w:week.name, n:reserveReps(it.rx.rir), rest})[k] ?? '');
    return res;
  }
  const goal = top.map(i => { const [a, b] = tgt(i), r = sets[i][1]; return r < a ? a : Math.min(r >= b ? REPS_CAP : b, r + 1); });
  top.forEach((i, j) => { res.reps[i] = goal[j]; });
  const same = goal.every(v => v === goal[0]);
  res.tone = 'same'; res.kg = res.kgs[0];
  res.text = `${topText} — в следующий раз доберите до ${same ? goal[0] : goal.join(', ')}${one || !same ? '' : ' в каждом из них'}. ${rest}`;
  return res;
}
/* Сегодня уже записаны подходы, а прошлых тренировок нет: «Сегодня: 3 из 4. Следующий — с тем же весом (50 кг).»;
   все подходы сделаны — «упражнение выполнено». Нет записей сегодня — '' (подсказка первой записи) */
function todayNote(it, lt) {
  const t = hereSession(todaySession(it.ex.id, false), it), done = t ? t.s.filter(Boolean) : [];
  if (!done.length) return '';
  const total = Math.max(it.rx.circ ? (it.rounds || it.rx.sets) : it.rx.sets, done.length), n = done.length;
  const head = `Сегодня: ${n} из ${total}.`;
  if (n >= total) return `${head} Упражнение выполнено — в следующий раз здесь будет подсказка, что изменить.`;
  const kgs = done.map(x => x[0]);
  if (lt !== 'none' && kgs[0] > 0 && kgs.every(v => v === kgs[0])) return `${head} Следующий — ${lt === 'assist' ? 'с тем же противовесом' : 'с тем же весом'} (${fmtW(kgs[0])}).`;
  return head;
}

/* ---------- блок записи в карточке ---------- */
const SUG_ICON = {up:'↑', same:'→', down:'↓', deload:'↓', new:'+', plan:'≡', today:'✓'};
/* строк в таблице: по плану (у круговой — кругов), но не меньше, чем уже записано сегодня */
function logRowCount(it) {
  const today = todaySession(it.ex.id, false);
  return Math.max(it.rx.circ ? (it.rounds || it.rx.sets) : it.rx.sets, today ? today.s.length : 0);
}
/* «− N подходов +» под таблицей: убрать можно только последний подход; заполненный — после подтверждения в его строке.
   setArm[упражнение] — номер строки, в которой ждёт подтверждение (переживает перерисовку записи) */
const setArm = {};
function setWords(it) { return it.rx.circ ? ['круг', 'круга', 'кругов'] : ['подход', 'подхода', 'подходов']; }
function setStepHtml(it, n) {
  const id = it.ex.id, circ = it.rx.circ;
  return `<div class="lt-sets" role="group" aria-label="${circ ? 'Число кругов' : 'Число подходов'}">`
    + `<button type="button" class="lt-st" data-delset="${id}" aria-label="${circ ? 'Убрать круг' : 'Убрать подход'} ${n}"${n <= 1 ? ' disabled' : ''}>−</button>`
    + `<span class="lt-sn">${n} ${plural(n, ...setWords(it))}</span>`
    + `<button type="button" class="lt-st" data-addset="${id}" aria-label="${circ ? 'Добавить круг' : 'Добавить подход'}">+</button></div>`;
}
function setArmHtml(it, n, done) {
  const id = it.ex.id;
  return `<div class="lt-cf" role="group" aria-labelledby="lt-cf-${id}"><span class="lt-cft" id="lt-cf-${id}">${it.rx.circ ? 'Круг' : 'Подход'} ${n} ${done ? 'записан. Убрать вместе с записью?' : 'заполнен. Убрать его?'}</span>`
    + `<button type="button" class="lt-cfy" data-delyes="${id}">${'Убрать'}</button><button type="button" class="lt-cfn" data-delno="${id}">${'Оставить'}</button></div>`;
}
function logRows(it) {
  const ex = it.ex, lt = loadType(ex), sg = suggest(it), wl = weightLabel(it), lr = lrOn(ex);
  const today = todaySession(ex.id, false);
  const tset = today ? hereSession(today, it).s : []; /* сегодняшние подходы — в выбранной единице (сменили её посреди дня) */
  const n = logRowCount(it);
  if (setArm[ex.id] !== n - 1 || n <= 1) delete setArm[ex.id];
  /* вопрос о весе переживает перерисовку, пока строка не отмечена; вопрос о правке отмеченной — нет (в поле снова записанное) */
  const kq = kgAsk[ex.id];
  if (kq && (kq.edit || kq.k >= n || tset[kq.k])) delete kgAsk[ex.id];
  const prevSets = sg.prev ? sg.prev.s.filter(Boolean) : [], own = ownKgs(it, prevSets, sg);
  let [lo, hi] = parseRange(it.rx.reps); const rp = repsPlanOf(it.rx.reps);
  /* дистанция плана (метры) — подсказкой в поле в ярдах при фунтах (4.118) */
  if (isLb() && isDist(ex)) [lo, hi] = [lo, hi].map(v => Math.round(v / YD_M));
  const SIDE = {l:'левая', r:'правая'};
  /* поле веса и повторов; side — 'l' | 'r' в режиме Л/П. Подсказка веса — вес последнего записанного сегодня подхода
     выше (carriedKg), иначе свой вес подхода (план, пирамида прошлого раза) или прогрессия; data-ph — она же без переноса
     (к ней поле возвращается, когда вписанный выше вес стёрт — carryKgBox) */
  const fields = (k, side, val, phKg, phR) => `${lt === 'none' ? '' : `<input class="lt-in" id="kg-${ex.id}-${k}${side ? '-' + side : ''}" data-f="kg"${side ? ` data-side="${side}"` : ''} type="text" inputmode="decimal" autocomplete="off" aria-label="${wl.full}${side ? ', ' + SIDE[side] : ''}, подход ${k + 1}" placeholder="${carryPh(carriedKg(it, tset, k, side, own), phKg)}" data-ph="${phKg}" value="${val && val[0] != null ? fmtKg(val[0]) : ''}">`}
      <input class="lt-in" id="rp-${ex.id}-${k}${side ? '-' + side : ''}" data-f="reps"${side ? ` data-side="${side}"` : ''} type="text" inputmode="numeric" autocomplete="off" aria-label="${repLabel(ex)}${side ? ', ' + SIDE[side] : ''}, подход ${k + 1}" placeholder="${carriedReps(it, tset, k, side, own) ?? phR}" data-ph="${phR}" value="${val ? val[1] : ''}">`;
  const prevText = p => (p[0] ? fmtKg(p[0]) + ' × ' : '') + p[1];
  const sideTag = side => `<b class="lt-sd" aria-hidden="true">${side === 'l' ? 'лев.' : 'прав.'}</b><span class="vh">${side === 'l' ? 'Левая:' : 'Правая:'}</span>`;
  let rows = '';
  for (let k = 0; k < n; k++) {
    const v = tset[k];
    const p = prevSets[k] || prevSets[prevSets.length - 1];
    const pk = own(k), phKg = pk != null ? fmtKg(pk) : sg.kg != null ? fmtKg(sg.kg) : (lt === 'kg' ? '' : '—');
    /* повторы: по прогрессии, у пирамиды плана — число подхода, иначе диапазон плана */
    const phR = sg.reps[k] ?? (rp ? planReps(it.rx, k) : sg.reps[sg.reps.length - 1] ?? (lo === hi ? String(lo) : `${lo}–${hi}`));
    const ask = kgAsk[ex.id] && kgAsk[ex.id].k === k, arm = !ask && setArm[ex.id] === k, cf = arm ? setArmHtml(it, n, !!v) : ask ? kgAskHtml(ex.id, kgAsk[ex.id]) : '';
    const done = !!v, cls = `lt-r${done ? ' done' : ''}${lr ? ' lt-lr' : ''}${it.rx.static && k > 0 && k % 3 === 0 ? ' lt-series' : ''}${arm || ask ? ' lt-arm' : ''}`;
    const ownAt = pk != null && lt !== 'none' ? ` data-own="${pk}"` : ''; /* свой вес подхода — для переноса при вводе (carryKgBox) */
    const ok = `<button type="button" class="lt-ok" data-tick="${ex.id}" data-k="${k}" aria-pressed="${done}" aria-label="Подход ${k + 1} выполнен">${ICON.check}</button>`;
    if (lr) {
      /* Л/П: две строки в одном подходе; прошлый раз — по сторонам, если они были записаны, иначе общее значение */
      const sd = v && setSides(v, ex), psd = p && setSides(p, ex);
      const val = side => v ? (sd ? sd[side] : [v[0], v[1]]) : null, pv = side => p ? prevText(psd ? psd[side] : p) : '—';
      rows += `<div class="${cls}" data-k="${k}"${ownAt}>
      <span class="lt-n">${k + 1}</span><span class="lt-p">${sideTag('l')} ${pv('l')}</span>
      ${fields(k, 'l', val('l'), phKg, phR)}
      ${ok}
      <span class="lt-p">${sideTag('r')} ${pv('r')}</span>
      ${fields(k, 'r', val('r'), phKg, phR)}${cf}
    </div>`;
    } else rows += `<div class="${cls}" data-k="${k}"${ownAt}>
      <span class="lt-n">${k + 1}</span><span class="lt-p">${p ? prevText(p) : '—'}</span>
      ${fields(k, null, done ? v : null, phKg, phR)}
      ${ok}${cf}
    </div>`;
  }
  const doneN = tset.slice(0, n).filter(Boolean).length;
  /* вес одной гантели: подсказка «×2 = 40 кг» — по первому заполненному полю (пока не вводили — по подсказке) */
  const x2 = wl && wl.n > 1 && !lr ? `<span class="lt-x2" data-n="${wl.n}">${wl.impl === 'kb' ? 'вес — одной гири' : 'вес — одной гантели'}<b>${pairTotalText(wl.n, firstKg(tset, sg, own))}</b></span>` : '';
  const lrBtn = perSide(ex) ? `<button type="button" class="lt-lrb" data-lr="${ex.id}" aria-pressed="${lr}">${'Левая и правая отдельно'}</button>` : '';
  const perSideNote = perSide(ex) ? `<span>${ex.kind === 'time' ? 'секунды — на каждую сторону' : 'повторы — на каждую сторону'}</span>` : '';
  /* тренажёр с блинами (4.128, 13a-sets.js: weightLabel) — «Вес платформы не считайте» */
  const platNote = wl && wl.plat ? `<span class="lt-plat">${wl.plat}</span>` : '';
  return {sg, html:`<p class="sug sug-${sg.tone}"><b aria-hidden="true">${SUG_ICON[sg.tone]}</b><span>${esc(sg.text)}</span></p>${planUpHtml(it, sg)}
    ${logFoldBar(it, n, doneN)}
    <div class="lt-fold" id="lt-${ex.id}"><div class="lt${lt === 'none' ? ' lt-nokg' : ''}" role="group" aria-label="Запись подходов">
      <div class="lt-h"><span>№</span><span>Прошлый раз</span>${lt === 'none' ? '' : `<span title="${wl.full}">${wl.short}</span>`}<span>${repLabel(ex)}</span><span></span></div>
      ${rows}
    </div>
    <div class="lt-foot">${setStepHtml(it, n)}${lrBtn}${perSideNote}${platNote}${x2}${it.rx.circ ? '<span>строка — один круг</span>' : ''}</div></div>`};
}
/* ---------- вес плана по журналу (Руслан 10: «4 недели прибавлял: присед 215, а в плане навсегда 200») ----------
   В своём плане вес задан, а в прошлый раз в этом упражнении работали тяжелее: в каждом записанном подходе не легче плана,
   хотя бы в одном — тяжелее. Тогда под подсказкой — «Записать в план 215 кг»: по подходам — вес прошлого раза, где он
   тяжелее плана. Легче плана не предлагаем — разгрузку и возврат после перерыва делают нарочно. Возвращает список весов
   для плана (кг, в выбранной единице) или null. */
function planUpOf(it, sg) {
  if (S.mode !== 'custom' || !it.rx.kgPlan || loadType(it.ex) !== 'kg' || it.rx.static || !sg || !sg.prev || sg.layoff || typeof customOf !== 'function') return null;
  const o = customOf().items[it.slot]; if (!o || o.id !== it.ex.id || !o.kg) return null;
  const plan = planKgsHere(it), sets = sg.prev.s.filter(Boolean), n = Math.min(10, Math.max(1, it.rx.sets)), at = (l, k) => l[Math.min(k, l.length - 1)];
  if (!sets.length || sets.some(x => !(x[0] > 0))) return null;
  if (sets.some((x, k) => k < n && x[0] < at(plan, k) - 1e-6)) return null;
  /* подход, где задание сорвано (повторов меньше нижней границы плана), вес плана не поднимает (4.114, Руслан 6: 205×2
     при задании 3) */
  const held = k => sets[k][1] >= parseRange(planReps(it.rx, k))[0];
  const next = Array.from({length:n}, (_, k) => k < sets.length && held(k) ? Math.max(at(plan, k), sets[k][0]) : at(plan, k));
  if (!next.some((v, k) => v > at(plan, k) + 1e-6)) return null;
  /* 4.120 (Руслан 7: «Записать в план 200 / 200 / 205 / 202,5 / 202,5 кг» после исправленной записи): в плане один рабочий
     вес на все подходы — и предложение одно: вес, который выдержан во всех подходах (самый лёгкий из них). Не тяжелее плана —
     предлагать нечего. Пирамиду из одного веса план не делает */
  if (plan.every(v => Math.abs(v - plan[0]) < 1e-6)) { const w = Math.min(...next); return w > plan[0] + 1e-6 ? [w] : null; }
  return next.every(v => v === next[0]) ? [next[0]] : next;
}
function planUpHtml(it, sg) {
  const next = planUpOf(it, sg); if (!next) return '';
  return `<p class="sug sug-planup"><b aria-hidden="true">≡</b><span>${'В прошлый раз — тяжелее, чем в плане:'} ${withW(planKgText(next))} ${'вместо'} ${planKgText(planKgsHere(it))}.</span>`
    + `<button type="button" class="lk" data-kgplan="${it.ex.id}">${'Записать в план'} ${withW(planKgText(next))}</button></p>`;
}
/* «Записать в план»: вес своего плана — как в прошлый раз (в выбранной единице, ku — она же) */
function planUpApply(id) {
  const it = plan && plan.items && plan.items.find(x => x.ex.id === id); if (!it) return;
  const next = planUpOf(it, suggest(it)); if (!next) return;
  const c = customOf(), o = c.items[it.slot]; if (!o) return;
  o.kg = next.map(v => Math.round(v * 1e5) / 1e5); o.ku = wu();
  customRerender(`.card[data-ex="${id}"] [data-hist]`);
  /* веса — в строке «Вес по плану: …» над этой; здесь — только что сделано (4.114, Руслан 18: две строки с одними числами) */
  const m = document.querySelector(`.card[data-ex="${id}"] .sug`); if (m) m.insertAdjacentHTML('afterend', `<p class="p-hint" role="status">${esc('Записано в план.')}</p>`);
}
/* вес для подсказки «×2»: записанный или введённый в первом подходе, иначе подсказка по весу первого подхода */
function firstKg(tset, sg, own) {
  const v = tset.find(x => x && x[0] > 0);
  if (v) return v[0];
  const pk = own(0);
  return pk != null ? pk : sg.kg;
}

/* ---------- вес на следующие подходы ---------- */
/* Вписали вес в подход или отметили его — следующие неотмеченные подходы с пустым полем берут этот вес подсказкой,
   и отметка без ввода записывает его; другой вес вписывается как раньше. Переносится вес ближайшего подхода выше,
   у Л/П — по своей стороне, а вписанный в левую сторону — ещё и в пустую правую того же подхода. С 4.114 так же
   переносятся и повторы (carriedReps), если ступень плана та же. Свой вес подхода (ownKgs: по плану; без плана — пирамида или сброс прошлого раза)
   не перетирается: свои веса обоих подходов заданы и различаются — переноса нет. То же правило — в режиме тренировки
   (workoutFill в 14-workout-mode.js). */
/* свой вес подхода k: по плану; без плана — вес подхода k прошлой тренировки (подходов меньше — последний), если веса
   подходов в ней разные (пирамида, сброс); иначе null — один вес на все подходы (подсказка — по прогрессии, sg.kg).
   prevSets — записанные подходы прошлой тренировки */
function ownKgs(it, prevSets, sg) {
  /* вес по плану; после перерыва — сниженный (suggestBase: sg.layoff) */
  if (it.rx.kgPlan) { const l = sg && Array.isArray(sg.kgs) && sg.kgs.length ? sg.kgs : planKgsHere(it); return k => l[Math.min(k, l.length - 1)]; }
  /* пирамида прошлого раза с советом по верхнему подходу (pyramidAdvice): вес каждого подхода — из совета */
  if (sg && Array.isArray(sg.kgs) && sg.kgs.length) return k => sg.kgs[Math.min(k, sg.kgs.length - 1)];
  const kgs = prevSets.map(x => x[0]);
  if (kgs.length < 2 || kgs.some(v => v == null) || kgs.every(v => v === kgs[0]) || hasSlip(it, kgs)) return () => null;
  return k => kgs[Math.min(k, kgs.length - 1)];
}
function kgCarries(own, i, k) { const a = own(i), b = own(k); return a == null || b == null || a === b; }
/* вес из последнего записанного сегодня подхода до k (tset — подходы дня; side — 'l' | 'r' в режиме Л/П; own — ownKgs)
   или null: выше ничего не записано, у записанного нет веса или у подхода k свой вес */
function carriedKg(it, tset, k, side, own) {
  for (let i = Math.min(k, tset.length) - 1; i >= 0; i--) {
    const v = tset[i]; if (!v) continue;
    const sd = side ? setSides(v, it.ex) : null, kg = sd ? sd[side][0] : v[0];
    return kg != null && kg >= 0 && kgCarries(own, i, k) ? kg : null;
  }
  return null;
}
/* 4.114 (решение владельца, Руслан 7, Майк 5, Кира 2): повторы (секунды, метры) следующего подхода — как в последнем
   записанном сегодня подходе выше, если у подхода k та же ступень: вес переносится (kgCarries — свой вес подхода по плану
   или пирамиде прошлого раза тот же) и задание повторов то же (у пирамиды плана «8/5/3/1» у каждого подхода своё число).
   Иначе null — повторы по плану и подсказке, как раньше. Удержания — по таймеру, без переноса. */
function carriedReps(it, tset, k, side, own) {
  if (it.ex.kind === 'time' && it.ex.g !== 'cardio') return null;
  for (let i = Math.min(k, tset.length) - 1; i >= 0; i--) {
    const v = tset[i]; if (!v) continue;
    const sd = side ? setSides(v, it.ex) : null, r = sd ? sd[side][1] : v[1];
    return r > 0 && kgCarries(own, i, k) && planReps(it.rx, i) === planReps(it.rx, k) ? r : null;
  }
  return null;
}
const carryPh = (kg, ph) => kg != null ? fmtKg(kg) : ph;
/* подсказки веса в таблице карточки по введённому сейчас: неотмеченное пустое поле берёт вес ближайшего выше подхода,
   где вес вписан или подход отмечен (отмеченный без веса — переноса нет), иначе прежнюю подсказку (data-ph). У Л/П левая
   сторона — по левой; правая — по правой, а вписанный в левую сторону вес подхода становится и подсказкой его пустой
   правой стороны и дальше идёт по правой. Свой вес подхода — data-own строки. Вписанное и отмеченное не меняется */
function carryKgBox(box) {
  const rows = box ? [...box.querySelectorAll('.lt-r')] : []; if (!rows.length) return;
  const ownBy = new Map(rows.map(r => [+r.dataset.k, r.dataset.own != null ? parseNum(r.dataset.own) : null]));
  const own = k => ownBy.get(k) ?? null, lr = rows[0].classList.contains('lt-lr');
  /* вписанный, но не отмеченный неправдоподобный вес («5000», kgDoubt) дальше подсказкой не идёт — сначала ответ на вопрос о нём */
  const it = plan && plan.items && plan.items.find(x => x.ex.id === box.dataset.log);
  const filled = (row, inp) => {
    const done = row.classList.contains('done'); if (!done && inp.value.trim() === '') return null;
    const v = parseKg(inp.value), odd = !done && v > 0 && it && kgDoubt(it, [v], +row.dataset.k);
    return {kg:v != null && v >= 0 && !odd ? v : null};
  };
  const hint = (inp, src, k) => { const ph = carryPh(src && kgCarries(own, src.k, k) ? src.kg : null, inp.dataset.ph ?? inp.placeholder); if (inp.placeholder !== ph) inp.placeholder = ph; };
  /* повторы (4.114, Руслан 7): так же, по своей стороне — вписанные или отмеченные выше, если ступень плана та же (carriedReps) */
  const hold = !it || (it.ex.kind === 'time' && it.ex.g !== 'cardio');
  const filledR = (row, inp) => { const t = inp.value.trim(); if (!row.classList.contains('done') && t === '') return null; const n = strictNum(t); return {k:+row.dataset.k, t:n > 0 ? t : null}; };
  const hintR = (inp, src, k) => { const ok = !hold && src && src.t && kgCarries(own, src.k, k) && planReps(it.rx, src.k) === planReps(it.rx, k); const ph = ok ? src.t : inp.dataset.ph ?? inp.placeholder; if (inp.placeholder !== ph) inp.placeholder = ph; };
  const repsBy = {l:null, r:null};
  for (const row of rows) for (const side of lr ? ['l', 'r'] : [null]) {
    const inp = rowFields(row, side).rIn; if (!inp) continue;
    const f = filledR(row, inp), key = side || 'l';
    if (f) repsBy[key] = f; else hintR(inp, repsBy[key], +row.dataset.k);
  }
  let srcL = null, srcR = null;
  for (const row of rows) {
    const k = +row.dataset.k, L = rowFields(row, lr ? 'l' : null).kgIn; if (!L) return; /* без поля веса */
    const fl = filled(row, L);
    if (fl) srcL = {k, kg:fl.kg}; else hint(L, srcL, k);
    if (!lr) continue;
    const R = rowFields(row, 'r').kgIn, fr = filled(row, R);
    if (fr) { srcR = {k, kg:fr.kg}; continue; }
    if (fl) srcR = {k, kg:fl.kg}; /* левая вписана, правая пуста — правая берёт левую */
    hint(R, srcR, k);
  }
}
/* ввод веса в таблице: подсказки следующих подходов, затем «×2 = …» — по вписанному или перенесённому весу */
function logKgInput(inp) {
  const box = inp.closest('.c-log'); if (!box) return;
  /* вес исправляют — вопрос о нём больше не нужен */
  const a = kgAsk[box.dataset.log], row = inp.closest('.lt-r');
  if (a && row && +row.dataset.k === a.k) dropKgAsk(box.dataset.log, box);
  carryKgBox(box); updatePairTotal(inp);
}
/* подсказка над таблицей после отметки: «Первая запись…» сменяется на «Сегодня: 1 из 4…» */
function refreshSug(box, it) {
  const p = box && box.querySelector('.sug'); if (!p) return;
  const sg = suggest(it), b = p.querySelector('b'), t = p.querySelector('span');
  p.className = `sug sug-${sg.tone}`; if (b) b.textContent = SUG_ICON[sg.tone]; if (t && t.textContent !== sg.text) t.textContent = sg.text;
}
function logBlock(it) { return `<div class="c-log" data-log="${it.ex.id}">${logRows(it).html}</div>`; }

/* ---------- неправдоподобный вес: переспросить в строке подхода ---------- */
/* «5000» вместо «50» не записывается молча: от записанного считаются разминка, прогрессия, рекорды и общий вес. Вес —
   одного снаряда, как он записывается. С историей — вписанный вес в 2 раза и больше прошлого (самый тяжёлый подход
   последней тренировки с весом; без прошлых — сегодняшних подходов) и больше него хотя бы на 5 кг: шаг гантелей
   2 → 4 кг — обычная прибавка, а не опечатка. Без истории — больше предела снаряда. Пределы — с большим запасом над
   рекордами и самым тяжёлым инвентарём, чтобы не мешать сильным людям, но ловить лишний ноль:
   гантель или гиря — 100 кг (самые тяжёлые серийные гантели и гири — около 90–100 кг);
   штанга и Смит — 500 кг (рекорды в приседе и становой тяге — около 500 кг; столько же допускает вес в своём плане);
   жим ногами и гакк-машина — 1000 кг (платформа с грузом у сильных людей — несколько сотен килограммов);
   остальные тренажёры и блоки — 300 кг (стеки — обычно 100–150 кг, рычажные с блинами — до 250–300 кг);
   доп. вес к собственному (пояс, жилет) — 200 кг (рекордные отягощения в подтягиваниях и на брусьях — 100–150 кг);
   противовес гравитрона — 150 кг (стек — около 100 кг, противовес больше веса тела не нужен). */
const KG_LIMIT = {db:100, kb:100, bb:500, press:1000, machine:300, extra:200, assist:150};
const KG_LIMIT_NOTE = {db:'Для одной гантели это необычно много.', kb:'Для одной гири это необычно много.', bb:'Для штанги это необычно много.',
  press:'Для тренажёра это необычно много.', machine:'Для тренажёра это необычно много.', extra:'Для дополнительного веса это необычно много.', assist:'Для противовеса это необычно много.'};
function kgLimitOf(it) {
  const lt = loadType(it.ex), ids = it.eqIds || [];
  if (lt === 'assist') return 'assist';
  if (ids.includes('legpress') || ids.includes('hack')) return 'press';
  if (ids.includes('bb') || ids.includes('smith')) return 'bb';
  if (ids.some(i => MACHINE.has(i))) return 'machine';
  const impl = typeof itemImpl === 'function' ? itemImpl(it) : null;
  if (impl === 'db' || impl === 'kb') return impl;
  return lt === 'extra' ? 'extra' : 'bb';
}
/* 4.114 (Руслан 4, Ксения 10): потолок веса — одно правило для журнала (таблица карточки и экран тренировки) и для веса
   в своём плане: 500 кг — около рекордов в приседе и становой (столько же было в редакторе плана), у жима ногами и
   гакк-машины — 1000 кг (KG_LIMIT.press: платформа с грузом у сильных людей — несколько сотен килограммов). Тяжелее —
   не записывается («Вес не принят»); легче потолка, но больше обычного — переспрос (kgDoubt). it — {ex, eqIds} или ex */
function kgMaxOf(it) {
  const ex = it && it.ex ? it.ex : it, ids = it && Array.isArray(it.eqIds) ? it.eqIds : ((ex && ex.eq) || []).flat();
  return ids.some(i => i === 'legpress' || i === 'hack') ? 1000 : 500;
}
/* потолок в выбранной единице, целым числом (500 кг — 1102 фунта) */
/* 4.130 (Майк Н8): предел в фунтах — круглый, до сотни вниз («до 1100 фунтов», а не «до 1102»: 500 кг ÷ 0,4536) */
const kgMaxShown = it => isLb() ? Math.floor(kgMaxOf(it) / LB_KG / 100) * 100 : kgMaxOf(it);
/* 4.114 (Руслан 10): вес на штанге, который не набрать блинами («200,25»), — подсказка, не запрет. Гриф и блины дают шаг
   2,5 кг (5 фунтов), с маленькими блинами по 0,25 на сторону — 0,5; дробнее не набрать. Гантели, тренажёры, доп. вес —
   без подсказки (у них свой шаг).
   4.120 (Руслан 1, Майк 1: «не набрать» после 225, 315, 355, 440, 455 фунтов). Проверка — в единице, в которой вес вписан
   (u, по умолчанию — выбранная), с допуском округления: вписанное в фунтах хранится в килограммах до 0,00001 кг (fromU) —
   225 фунтов это 102,05828 кг, обратно 224,99999… фунта, и прежний допуск 1e-6 ловил эту разницу почти у каждого веса.
   Шаг — по самым мелким блинам своей системы: в килограммах 0,25 кг на сторону — 0,5 на штанге, как было; в фунтах — свои
   дробные блины по 0,25 фунта (Rogue LB Fractional Plates: 0,25, 0,5, 0,75 и 1 фунт, продаются парами), то есть 0,5 фунта
   на штанге, а не пересчёт 0,5 кг. Обычные блины в фунтах (2,5 фунта, в наборе «С мелкими» — 1,25; 17-warmup.js) дают шаг
   5 и 2,5 фунта — с дробными блинами вес мельче этого набирают, и подсказка о «не набрать» на 226 фунтах была бы неправдой */
const PLATE_STEP = {kg:.5, lb:.5};
function kgPlateNote(it, kg, u = wu()) {
  if (!(kg > 0) || !it || !it.ex) return '';
  const ids = Array.isArray(it.eqIds) ? it.eqIds : [], bar = ids.includes('bb') || (!ids.length && typeof itemImpl === 'function' && itemImpl(it) === 'bb');
  if (!bar) return '';
  const lb = u === 'lb', q = (lb ? kg / LB_KG : kg) / PLATE_STEP[lb ? 'lb' : 'kg'];
  if (Math.abs(q - Math.round(q)) < (lb ? 1e-3 : 1e-6)) return '';
  return `${'Блинами такой вес не набрать: на штанге вес меняется хотя бы на 0,5'} ${lb ? unitWord(UNIT_FORMS.lb, .5) : 'кг'}. ${'Записано как есть — исправьте, если это опечатка.'}`;
}
/* 4.120 (Майк 2): пустой гриф штанги — из настройки «Гриф и блины» (17-warmup.js: обычно 20 кг, в фунтах — 45), в кг.
   Не штанга (гантели, гири, Смит, тренажёры) — 0 */
function barFloorKg(it) {
  if (!it || !it.ex || (it.eqIds || []).includes('smith') || typeof gearU !== 'function') return 0;
  const ids = Array.isArray(it.eqIds) ? it.eqIds : [], bar = ids.includes('bb') || (!ids.length && typeof itemImpl === 'function' && itemImpl(it) === 'bb');
  const b = bar ? +gearU().bar : 0;
  return b > 0 ? fromU(b) : 0;
}
/* Опечатка вниз в записи (Майк 2: «27» среди «275» на ягодичном мосте со штангой): на штанге легче пустого грифа и меньше
   половины самого тяжёлого подхода той же записи (и хотя бы на 5 кг). Такой вес не берётся образцом — ни ступенью пирамиды
   (pyramidAdvice, ownKgs, после перерыва — тоже), ни весом подхода в прошлый раз (kgDoubt): иначе во второй тренировке
   «как в прошлый раз» и «Записать следующий подход» предлагали 27. В пирамиде 20 → 60 → 100 пустой гриф опечаткой не считается */
function kgSlip(it, v, max) { const f = barFloorKg(it); return f > 0 && v > 0 && v < f - 1e-6 && v < max / 2 && max - v >= 5; }
const hasSlip = (it, kgs) => { const w = kgs.filter(v => v > 0); if (!w.length) return false; const mx = Math.max(...w); return w.some(v => kgSlip(it, v, mx)); };
/* вписанный вес подхода k (kgs — общий или левая и правая) неправдоподобен: {kg, text} — что спросить; иначе null */
function kgDoubt(it, kgs, k) {
  const ex = it.ex; if (loadType(ex) === 'none') return null;
  const vs = kgs.filter(v => v > 0); if (!vs.length) return null;
  const kg = Math.max(...vs);
  const weights = (s, skip = -1) => s ? s.s.flatMap((x, i) => { if (!x || i === skip) return []; const sd = setSides(x, ex); return sd ? [sd.l[0], sd.r[0]] : [x[0]]; }).filter(v => v > 0) : [];
  const last = pastSessions(ex.id).reverse().find(s => weights(s).length), today = weights(todaySession(ex.id, false), k);
  const ref = last ? Math.max(...weights(last)) : today.length ? Math.max(...today) : null;
  const ask = why => ({kg, f:'kg', text:`${why} Записать ${fmtW(kg, 'n', '\u00a0')}?`});
  /* вниз (4.114: Руслан 3, Ксения 5): «23» вместо «230», «2,5» на штанге, «0,0001». Меньше полкилограмма — так не весит
     ни одна гантель; на штанге меньше 5 кг — легче самого лёгкого грифа; меньше половины веса этого подхода по плану или
     в прошлый раз (и хотя бы на 5 кг) — пропущенная цифра, а не облегчение: разгрузка и возврат после перерыва — это
     −10…−20 %. Сравнение — с тем же подходом: в пирамиде 60 / 100 / 140 первый подход легче последнего нарочно */
  const low = Math.min(...vs), bar = kgLimitOf(it) === 'bb' && !(it.eqIds || []).includes('smith');
  /* «0,0001» — тем же числом, а не «0» */
  const lowText = low < .5 ? String(+toU(low).toPrecision(2)).replace('.', DEC) : fmtKg(low);
  const askLow = why => ({kg:low, f:'kg', down:true, text:`${why} Записать ${withW(lowText, 'n', '\u00a0')}?`});
  if (low < .5) return askLow('Это необычно маленький вес.');
  if (bar && low < 5) return askLow('Это меньше, чем весит гриф штанги.');
  const planned = it.rx && it.rx.kgPlan ? planKgsHere(it)[Math.min(k, it.rx.kgPlan.length - 1)] : null;
  /* 4.120 (Майк 2): без прошлой записи с весом и без веса в плане — легче пустого грифа (barFloorKg): «27» вместо «275»
     в первой тренировке проходило молча — сравнивать было не с чем. Сегодня такой вес уже подтвердили — не переспрашивать
     каждый подход: лёгкий гриф (EZ, технический) бывает */
  const floor = barFloorKg(it);
  if (floor && !last && !(planned > 0) && low < floor - 1e-6 && !today.some(v => v <= low + 1e-6)) return askLow(`${'Это меньше, чем весит пустой гриф'} (${fmtW(floor, 'n', '\u00a0')}).`);
  const lastW = last ? last.s.map(x => { if (!x) return null; const sd = setSides(x, ex); return sd ? Math.min(sd.l[0], sd.r[0]) : x[0]; }) : [];
  /* опечатка вниз прошлого раза (kgSlip) — не вес подхода «в прошлый раз» */
  const lastMax = Math.max(0, ...lastW.filter(v => v > 0)), lastOk = v => v > 0 && !kgSlip(it, v, lastMax);
  const lastAt = lastW.length ? (lastOk(lastW[k]) ? lastW[k] : lastW.filter(lastOk).slice(-1)[0]) : null;
  const refLow = planned > 0 ? planned : lastAt > 0 ? hereKg(lastAt, last.u, it) : null;
  if (refLow > 0 && low < refLow / 2 && refLow - low >= 5) return askLow(planned > 0 ? `Это намного меньше, чем в плане (${fmtW(planned, 'n', '\u00a0')}).` : `Это намного меньше, чем в прошлый раз (${fmtW(refLow, 'n', '\u00a0')}).`);
  /* с прошлой тренировкой — больше её веса на четверть (и хотя бы на 5 кг): ACSM советует прибавлять 2–10 % (Ratamess
     et al., Med Sci Sports Exerc 2009; 41(3):687–708), 300 вместо 202,5 — опечатка, а не прибавка (Руслан 4). Сегодняшние
     подходы — прежнее правило «вдвое»: в пирамиде 60 → 100 → 140 обычны */
  if (ref != null) return (last ? kg > 1.25 * ref : kg >= 2 * ref) && kg - ref >= 5 ? ask(last ? `Это намного больше, чем в прошлый раз (${fmtW(hereKg(ref, last.u, it), 'n', '\u00a0')}).` : `Это намного больше, чем сегодня в других подходах (${fmtW(ref, 'n', '\u00a0')}).`) : null;
  const kind = kgLimitOf(it);
  return kg > KG_LIMIT[kind] ? ask(KG_LIMIT_NOTE[kind]) : null;
}
/* Неправдоподобные повторы (Артём 6: 1000 повторов с 16 кг молча давали «общий вес 32 000 кг»). С прошлой записью — втрое
   больше её лучшего подхода и хотя бы на 15; без неё — больше предела: с весом — 50 (лёгкие веса до отказа — 25–35 повторов,
   Schoenfeld et al., J Strength Cond Res 2015; 29(10):2954–2963), без веса — 150, удержание — 900 с. Кардио и дистанция —
   без вопроса. Это защита от опечатки, а не правило тренировки: «Записать» записывает как есть. */
const REPS_LIMIT = {kg:50, none:150, hold:900};
function repsDoubt(it, reps, kgs) {
  const ex = it.ex, n = Math.max(0, ...reps.filter(v => v > 0)); if (!(n > 0) || ex.kind === 'dist' || ex.g === 'cardio') return null;
  const unit = '\u00a0' + (ex.kind === 'time' ? 'с' : plural(n, 'повтор', 'повтора', 'повторов')), say = why => ({reps:n, f:'reps', text:`${why} Записать ${n}${unit}?`});
  const best = s => s ? Math.max(0, ...s.s.filter(Boolean).flatMap(x => { const sd = setSides(x, ex); return sd ? [sd.l[1], sd.r[1]] : [x[1]]; })) : 0;
  const last = pastSessions(ex.id).reverse().find(s => best(s) > 0), r0 = best(last), heavy = kgs.some(v => v > 0);
  if (r0 > 0) return n >= 3 * r0 && n - r0 >= 15 ? say(`Это намного больше, чем в прошлый раз (лучший подход — ${r0}).`) : null;
  const lim = ex.kind === 'time' ? REPS_LIMIT.hold : heavy ? REPS_LIMIT.kg : REPS_LIMIT.none;
  return n > lim ? say(ex.kind === 'time' ? 'Для удержания это необычно долго.' : heavy ? 'Для подхода с весом это необычно много повторов.' : 'Это необычно много повторов для одного подхода.') : null;
}
/* вес, затем повторы: о чём переспросить перед записью подхода k */
function setDoubt(it, kgs, reps, k) { return kgDoubt(it, kgs, k) || repsDoubt(it, reps, kgs); }
/* kgAsk[упражнение] = {k, text, side, edit} — строка, где ждёт ответ «Записать / Исправить» (как подтверждение «Убрать»
   у подхода: строка подсвечена, вопрос и две кнопки под полями); edit — правка уже отмеченного подхода; f: 'aim' — повторы не
   вписаны (aimAskRow), v — число, которое запишет «Записать», кнопки — «Записать» и «Вписать» */
const kgAsk = {};
function kgAskHtml(id, a) {
  return `<div class="lt-kq" role="group" aria-labelledby="lt-kq-${id}"><span class="lt-cft" id="lt-kq-${id}">${esc(a.text)}</span>`
    + `<button type="button" class="lt-cfy" data-kgyes="${id}">${'Записать'}</button><button type="button" class="lt-cfn" data-kgfix="${id}">${a.f === 'aim' ? 'Вписать' : 'Исправить'}</button></div>`;
}
function askKg(row, it, k, q, extra = {}) {
  const id = it.ex.id, box = row.closest('.c-log');
  dropKgAsk(id, box);
  if (setArm[id] !== undefined) { delete setArm[id]; box.querySelectorAll('.lt-r.lt-arm').forEach(r => { r.classList.remove('lt-arm'); const c = r.querySelector('.lt-cf'); if (c) c.remove(); }); }
  kgAsk[id] = {k, text:q.text, side:extra.side || null, edit:!!extra.edit, f:q.f === 'reps' || q.f === 'aim' ? q.f : 'kg', ...(q.f === 'aim' ? {v:q.v} : {})};
  row.classList.add('lt-arm'); row.insertAdjacentHTML('beforeend', kgAskHtml(id, kgAsk[id]));
  row.querySelector('[data-kgfix]').focus();
}
function dropKgAsk(id, box) {
  delete kgAsk[id];
  if (box) box.querySelectorAll('.lt-kq').forEach(q => { const r = q.closest('.lt-r'); q.remove(); if (r && !r.querySelector('.lt-cf')) r.classList.remove('lt-arm'); });
}
/* поле веса, о котором спросили: сторона из вопроса, иначе общее */
function kgAskField(box, a) {
  const row = box && box.querySelector(`.lt-r[data-k="${a.k}"]`); if (!row) return {row:null, inp:null};
  const f = rowFields(row, row.classList.contains('lt-lr') ? a.side || 'l' : null);
  return {row, inp:a.f === 'reps' || a.f === 'aim' ? f.rIn : f.kgIn};
}
/* «Записать»: подход записывается с вписанным весом (правка отмеченного — правится) */
function kgYes(id, box) {
  const a = kgAsk[id]; if (!a || !box) return;
  const {row, inp} = kgAskField(box, a);
  dropKgAsk(id, box); if (!row) return;
  if (a.edit) { if (inp) { editSet(inp, true); inp.focus(); } return; }
  const tick = row.querySelector('[data-tick]');
  /* повторы не вписаны: число — в пустые поля повторов строки, дальше — как ✓ (вопрос о весе ещё может быть) */
  if (a.f === 'aim') { for (const side of row.classList.contains('lt-lr') ? ['l', 'r'] : [null]) { const f = rowFields(row, side); if (f.rIn && !f.rIn.value.trim()) f.rIn.value = a.v; } tickSet(tick); if (!kgAsk[id]) tick.focus(); return; }
  tickSet(tick, true); tick.focus();
}
/* «Исправить» или Esc: вопрос закрывается, фокус — в поле веса, вписанное выделено */
function kgFix(id, box) {
  const a = kgAsk[id]; if (!a || !box) return;
  const {inp} = kgAskField(box, a);
  dropKgAsk(id, box);
  if (inp) { inp.focus(); inp.select(); }
}

/* ---------- история упражнения ---------- */
function metricOf(ex) {
  /* расчётный максимум по медленным подходам без расслабления занижен — статодинамика в него не входит */
  /* по тем же числам, что на экране (hereSession: вписанное в другой единице — шагом снаряда в выбранной; Руслан 2: «160 кг × 1 —
     расч. максимум 161 кг») */
  if (loadType(ex) === 'kg' && ex.kind !== 'dist') return {name:'Расчётный максимум', unit:wUnit(), w:true, f:s => { if (s.fmt === 'static') return null; const v = hereSession(s, {ex}).s.filter(x => x && x[0] > 0).map(x => e1rm(x[0], x[1])); return v.length ? Math.max(...v) : null; }};
  if (ex.kind === 'time') return {name:'Лучший подход', unit:'с', f:s => { const v = s.s.filter(Boolean).map(x => x[1]); return v.length ? Math.max(...v) : null; }};
  /* в ярдах при фунтах (hereSession), подпись — как у веса: «Лучшая дистанция, ярд» (4.118) */
  if (ex.kind === 'dist') return {name:'Лучшая дистанция', unit:isLb() ? 'ярд' : 'м', yd:isLb(), f:s => { const v = hereSession(s, {ex}).s.filter(Boolean).map(x => x[1]); return v.length ? Math.max(...v) : null; }};
  return {name:'Лучший подход', unit:'повт.', f:s => { const v = s.s.filter(Boolean).map(x => x[1]); return v.length ? Math.max(...v) : null; }};
}
/* самый тяжёлый подход записи: вес и лучшие повторы с ним (статодинамика и записи без веса — null) */
function topSet(s) {
  if (!s || s.fmt === 'static') return null;
  const xs = s.s.filter(x => x && x[0] > 0); if (!xs.length) return null;
  const w = Math.max(...xs.map(x => x[0]));
  return {w, r:Math.max(...xs.filter(x => x[0] === w).map(x => x[1]))};
}
/* график истории: у упражнений с весом — расчётный максимум; если вес во всех записях один и тот же (одни гантели дома),
   максимум почти не меняется (повторы больше 12 в нём не считаются) — тогда график повторов с этим весом */
function histMetric(ex, ss) {
  const m = metricOf(ex), lt = loadType(ex);
  if (ex.kind || (lt !== 'kg' && !(lt === 'extra' && extraWeighted(ss)))) return m;
  const here = s => hereSession(s, {ex}), tops = ss.map(s => topSet(here(s))).filter(Boolean);
  /* доп. вес (болгарские с гантелями, Дмитрий 17): расчётного максимума нет — вес тела в нём не учтён; вес менялся — график веса */
  if (lt === 'extra' && !(tops.length >= 2 && tops.every(t => t.w === tops[0].w))) return {name:'Вес в лучшем подходе', unit:wUnit(), w:true, f:s => { const t = topSet(here(s)); return t ? t.w : null; }};
  if (tops.length < 2 || !tops.every(t => t.w === tops[0].w)) return m;
  const w = tops[0].w;
  return {name:`Повторы с ${fmtW(w, 'i')}`, unit:'повт.', bare:true, f:s => { const t = topSet(here(s)); return t && t.w === w ? t.r : null; }};
}
/* у упражнения с доп. весом есть записи с весом (гантели в болгарских, жилет в подтягиваниях) */
const extraWeighted = ss => ss.some(s => s.fmt !== 'static' && s.s.some(x => x && x[0] > 0));
/* Сводка упражнения в строке журнала. С весом: крупно — рабочий вес и лучшие повторы с ним в последней записи, мельче
   и с подписью — расчётный максимум; изменение с первой записи — по весу, а при том же весе — по повторам («+3 повт.»,
   а не «0 %»: с одними гантелями прогресс — это повторы). Без веса — как раньше: значение метрики и изменение в процентах. */
/* Доп. вес (болгарские с гантелями, подтягивания с поясом) — так же, рабочий вес и повторы, но без расчётного максимума: вес
   тела в нём не учтён (Дмитрий 17: было «9 повт.» без веса). Вес — в выбранной единице (hereSession). Изменения нет —
   «без изменений», а не «0 %» (Mike 16). */
function journalVal(ex, ss) {
  const m = metricOf(ex), lt = loadType(ex), weighted = !ex.kind && (lt === 'kg' || (lt === 'extra' && extraWeighted(ss)));
  const tops = weighted ? ss.map(s => topSet(hereSession(s, {ex}))).filter(Boolean) : [];
  const same = `<em class="j-same">${'без изменений'}</em>`;
  if (!tops.length) {
    const vals = ss.map(s => m.f(s)).filter(v => v != null), firstV = vals[0], lastV = vals[vals.length - 1];
    const ch = vals.length > 1 && firstV ? Math.round((lastV / firstV - 1) * 100) : null;
    /* число со словом единицы — склоняется («25 ярдов», «135 фунтов»; 4.120, Руслан 5), знак графика — m.unit, как был */
    const lv = lastV != null ? metricFmt(m)(lastV) : '—', lu = lastV == null ? m.unit : m.w ? wUnitN(lv) : m.yd ? ydWord(lastNum(lv)) : m.unit;
    return `<span class="j-val">${lv}<small>${lu}</small>${ch == null ? '' : ch === 0 ? same : `<em class="${ch > 0 ? 'pos' : 'neg'}">${ch > 0 ? '+' : ''}${ch}%</em>`}</span>`;
  }
  const a = tops[0], b = tops[tops.length - 1], e = lt === 'kg' ? [...ss].reverse().map(m.f).find(v => v != null) : null;
  const chip = (d, u, w) => `<em class="${d > 0 ? 'pos' : 'neg'}">${d > 0 ? '+' : '−'}${w ? fmtW(Math.abs(d)) : Math.abs(d) + ' ' + u}</em>`;
  const ch = tops.length < 2 ? '' : b.w !== a.w ? chip(b.w - a.w, wUnit(), true) : b.r !== a.r ? chip(b.r - a.r, 'повт.') : same;
  return `<span class="j-val j-wr"><span class="j-big"><span class="vh">${'Рабочий вес'} </span>${fmtKg(b.w)}<small>${wUnitN(fmtKg(b.w))}</small> × ${b.r}<span class="vh"> ${'повт.'}</span></span>`
    + `${e != null ? `<small class="j-e1">${'расч. максимум'} ${withW(fmtKgR(e))}</small>` : ''}${ch}</span>`;
}
/* число метрики: вес (кг из журнала) — в выбранных единицах до 0,5 кг или 1 фнт, остальное (повторы, секунды, метры) — до 0,5 */
const metricFmt = m => m.w ? v => fmtKgR(v) : v => fmtU(Math.round(v * 2) / 2);
/* fmt — подпись значения точки (метрика: metricFmt; вес тела — 18-measures.js) */
function sparkSvg(pts, unit, fmt = v => fmtU(Math.round(v * 2) / 2)) {
  if (!pts.length) return '';
  /* подписи значения и дат растут вместе со шрифтом (Галина 13): поля рисунка — в K раз больше */
  const K = fontK(), W = 300, L = 6, R = 40 * K, T = 12 * K, B = 14 * K, H = 48 + T + B;
  const vs = pts.map(p => p.v);
  let mn = Math.min(...vs), mx = Math.max(...vs);
  if (mx - mn < 1e-9) { mn -= 1; mx += 1; }
  const pad = (mx - mn) * 0.12; mn -= pad; mx += pad;
  const x = i => pts.length === 1 ? (L + W - R) / 2 : L + i * (W - L - R) / (pts.length - 1);
  const y = v => T + (1 - (v - mn) / (mx - mn)) * (H - T - B);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
  const area = pts.length > 1 ? `${line}L${x(pts.length - 1).toFixed(1)},${H - B}L${x(0).toFixed(1)},${H - B}Z` : '';
  const last = pts[pts.length - 1], first = pts[0];
  const fv = fmt;
  const data = esc(JSON.stringify(pts.map((p, i) => [x(i), y(p.v), `${fmtDay(p.d, true)} · ${fv(p.v)} ${unit}`])));
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="Динамика: от ${fv(first.v)} до ${fv(last.v)} ${unit}" data-pts="${data}">
    <line class="sp-base" x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}"/>
    ${area ? `<path class="sp-area" d="${area}"/>` : ''}
    ${pts.length > 1 ? `<path class="sp-line" d="${line}"/>` : ''}
    <circle class="sp-end" cx="${x(pts.length - 1).toFixed(1)}" cy="${y(last.v).toFixed(1)}" r="4"/>
    <text class="sp-lab"${svgFs(11, K)} x="${(x(pts.length - 1) + 8).toFixed(1)}" y="${(y(last.v) + 4).toFixed(1)}">${fv(last.v)}</text>
    ${pts.length > 1 ? `<text class="sp-d"${svgFs(9.5, K)} x="${L}" y="${H - 2}">${fmtDay(first.d, true)}</text><text class="sp-d"${svgFs(9.5, K)} x="${W - R}" y="${H - 2}" text-anchor="end">${fmtDay(last.d, true)}</text>` : ''}
    <line class="sp-x" x1="0" x2="0" y1="${T - 4}" y2="${H - B}" visibility="hidden"/><circle class="sp-dot" r="4" cx="0" cy="0" visibility="hidden"/>
  </svg>`;
}
/* подходы записи (в выбранной единице) и её объём второй строкой (если есть внешний вес); вписанное в другой единице —
   ещё строкой, теми числами, что вписали (Руслан 3: «мои круглые числа в той единице, в которой я их записал») */
function histSets(ex, s) {
  const t = sessionTonnage(ex, s);
  return `${setsText(hereSession(s, {ex}).s, ex)}${t > 0 ? `<small class="h-ton">${'объём ' + withW(fmtTon(t))}</small>` : ''}${origNote(ex, s)}`;
}
/* «вписано в фунтах: 225×5 · 225×5» — подходы записи, вписанные не в выбранной единице, в их собственной */
/* 4.120 (Руслан 4): у дистанции — с единицами, как вписали: «вписано: 100 фунтов × 25 ярдов», а не «вписано в фунтах:
   100×22.86» (метры, пересчитанные из ярдов, с точкой и сотыми) */
function origNote(ex, s) {
  const here = wu(), xs = s.s.filter(x => x && x[0] > 0 && unitOfKg(x[0], s.u) !== here); if (!xs.length) return '';
  const own = v => fmtU(Math.round((here === 'kg' ? v / LB_KG : v) * 100) / 100);
  if (isDist(ex)) {
    const dist = m => here === 'kg' ? `${fmtU1(distYd(m))}\u00a0${ydWord(distYd(m))}` : `${fmtU1(m)}\u00a0${'м'}`;
    const wt = v => { const t = own(v); return t + '\u00a0' + (here === 'kg' ? unitWord(UNIT_FORMS.lb, t) : 'кг'); };
    return `<small class="h-u">${'вписано:'} ${xs.map(x => `${wt(x[0])} × ${dist(x[1])}`).join(' · ')}</small>`;
  }
  const side = p => (p[0] > 0 ? own(p[0]) + '×' : '') + p[1];
  const text = xs.map(x => { const sd = setSides(x, ex); return sd ? `${'лев.'} ${side(sd.l)} · ${'прав.'} ${side(sd.r)}` : side(x); }).join(xs.some(x => setSides(x, ex)) ? '; ' : ' · ');
  return `<small class="h-u">${here === 'kg' ? 'вписано в фунтах:' : 'вписано в килограммах:'} ${text}</small>`;
}
/* записи упражнения «по свежести» и, пока не истекло время, место удалённой записи («Удалено · Вернуть») */
function histList(ex) {
  const ss = byRecent((LOG.data[ex.id] || []).filter(x => x.s.some(Boolean))), u = undoFor(ex.id);
  return {ss, list:u ? byRecent(ss.concat({d:u.s.d, s:[], gone:true})) : ss};
}
function histRowHtml(ex, s) {
  if (s.gone) return undoLineHtml(`Удалена запись за ${fmtDay(s.d, true)}.`, `data-hist-undo="${ex.id}"`, `h-gone-${ex.id}`);
  return `<li><span class="h-d">${fmtDay(s.d, true)}${s.wk ? `<small>нед. ${s.wk}</small>` : ''}${s.fmt === 'static' ? '<small>статодинамика</small>' : ''}</span>
    <span class="h-s">${histSets(ex, s)}</span>
    <button type="button" class="h-del" data-del="${ex.id}" data-d="${s.d}" aria-label="Удалить запись за ${fmtDay(s.d, true)}">Удалить</button></li>`;
}
function histHtml(ex) {
  const {ss, list} = histList(ex);
  if (!ss.length && list.length) return `<ul class="h-list">${list.map(s => histRowHtml(ex, s)).join('')}</ul>${variantHistNote(ex)}`;
  if (!ss.length) return `<p class="h-empty">Записей пока нет. Отметьте подходы выше — здесь появится история и график.</p>${variantHistNote(ex)}`;
  const m = histMetric(ex, ss);
  const pts = ss.map(s => ({d:s.d, v:m.f(s)})).filter(p => p.v != null).slice(-24);
  const best = pts.length ? Math.max(...pts.map(p => p.v)) : null;
  const rows = list.slice(-6).reverse().map(s => histRowHtml(ex, s)).join('');
  return `<div class="h-chart"><p class="h-cap">${m.name}${m.bare ? '' : ', ' + m.unit}${best != null ? ` · лучший ${metricFmt(m)(best)}` : ''}</p>${sparkSvg(pts, m.unit, metricFmt(m))}</div>
    <ul class="h-list">${rows}</ul>${ss.length > 6 ? `<p class="h-more">Всего записей: ${ss.length}. Полная история — в разделе «Журнал».</p>` : ''}${variantHistNote(ex)}`;
}
function histCount(id) { return (LOG.data[id] || []).filter(x => x.s.some(Boolean)).length; }

/* ---------- обновление на странице ---------- */
function refreshCard(card) {
  if (!plan || !plan.items) return;
  const it = plan.items.find(x => x.ex.id === card.dataset.ex);
  if (!it) return;
  const box = card.querySelector('.c-log');
  const ae = document.activeElement;
  if (box && !(box.contains(ae) && ae.tagName === 'INPUT')) {
    const refocus = !box.contains(ae) ? null : ae.dataset.k !== undefined ? `[data-${ae.dataset.tick ? 'tick' : 'addset'}][data-k="${ae.dataset.k}"]`
      : ae.dataset.cfold ? '[data-cfold]' : ae.dataset.hist ? '[data-hist]' : ae.dataset.lr ? '[data-lr]'
      : ['addset', 'delset', 'delyes', 'delno'].map(a => ae.dataset[a] ? `[data-${a}]` : '').find(Boolean) || null;
    renderLogBox(box, it);
    if (refocus) { const n = box.querySelector(refocus); if (n) n.focus(); }
  }
  refreshWarmup(card);
  const pg = card.querySelector('.c-prog'); if (pg) pg.innerHTML = progressionHint(it);
  const h = card.querySelector('.c-hist');
  if (h && !h.hidden) h.innerHTML = histHtml(it.ex);
  const hb = card.querySelector('[data-hist]');
  if (hb) { const n = histCount(it.ex.id); hb.querySelector('small').textContent = n ? n : ''; }
}
function logRefresh(ids) {
  const st = $('#log-status'); if (st) st.innerHTML = statusHtml();
  journalTabPaint();
  if (S.view === 'journal') { if (!$('#plan').contains(document.activeElement) || document.activeElement === document.body) renderJournal(); return; }
  document.querySelectorAll('.card').forEach(c => { if (!ids || ids.includes(c.dataset.ex)) refreshCard(c); });
}
/* где хранятся записи; хранилище не принимает записи — так и сказано (Ксения 6, 7); постоянное хранилище и iPhone —
   storageLineHtml (18a-data-keep.js) */
function statusHtml() {
  const m = LOG.mode, st = Keep.state();
  if (st !== 'ok' && m !== 'cloud') return `<span class="ls-dot ls-bad" aria-hidden="true"></span><span>${st === 'full' ? 'Записи не сохраняются: хранилище браузера переполнено.' : 'Записи не сохраняются на этом устройстве: браузер запретил сайту хранить данные.'} ${'Сохраните полную копию в файл, пока страница открыта.'}</span>`;
  const t = m === 'cloud' ? 'Записи сохраняются в вашем аккаунте и доступны на любом устройстве, где вы открываете эту страницу.'
    : m === 'connecting' ? 'Подключаю хранилище записей…'
    : 'Записи хранятся в этом браузере на этом устройстве.' + (typeof storageLineHtml === 'function' ? storageLineHtml() : '') + ' Делайте резервную копию, чтобы перенести журнал на другое устройство или не потерять его при очистке браузера.';
  return `<span class="ls-dot ls-${m}" aria-hidden="true"></span><span>${LOG.err ? esc(LOG.err) + ' Делайте резервную копию, чтобы не потерять записи.' : t}</span>`;
}
/* одна строка о личных данных (Михаил 12): что где хранится и что копия — открытый файл */
function privacyHtml() {
  return `<p class="p-hint j-private">${LOG.mode === 'cloud' ? 'Пульс и замеры хранятся в вашем аккаунте и на этом устройстве, отметки о суставах и ответы «Здоровье» — только на этом устройстве.' : 'Пульс, вес, отметки о суставах и ответы «Здоровье» хранятся только на этом устройстве — приложение их никуда не отправляет.'} ${'Резервная копия — обычный открытый файл: всё это в нём читается без пароля.'}</p>`;
}
function journalDays() { const s = new Set(); for (const ss of Object.values(LOG.data)) for (const x of ss) if (x.s.some(Boolean)) s.add(x.d); return s.size; }

/* ---------- экран «Журнал» ---------- */
/* тренировки по дням: упражнений, подходов и общий вес за день */
function trainingDays(data = LOG.data) {
  const by = {};
  for (const [id, ss] of Object.entries(data || {})) {
    const ex = EXI[id]; if (!ex || !Array.isArray(ss)) continue;
    for (const s of ss) {
      const n = s && Array.isArray(s.s) ? s.s.filter(Boolean).length : 0; if (!n) continue;
      const d = by[s.d] || (by[s.d] = {d:s.d, ex:0, sets:0, t:0});
      d.ex++; d.sets += n; d.t += sessionTonnage(ex, s);
    }
  }
  return by;
}
/* 4.128 (Руслан Н7): дни, где в подходах был вес (объём при этом может не считаться — прогулка фермера на метры, удержание с
   весом): у них в списке — «с весом», а не «свой вес» */
function kgDays(data = LOG.data) {
  const out = new Set();
  for (const ss of Object.values(data || {})) if (Array.isArray(ss)) for (const s of ss) if (s && Array.isArray(s.s) && s.s.some(x => x && x[0] > 0)) out.add(s.d);
  return out;
}
/* последние тренировки списком: дата, упражнений и подходов, объём за день.
   4.122 (Вера 6, 7): тренировка раскрывается касанием — упражнения дня с подходами и объёмом (как в истории упражнения); под
   списком — «Ещё 5» (сколько показано — до перезагрузки страницы: JDAYS); раскрытые дни остаются раскрытыми после перерисовки
   (JDAY_OPEN). Подпись — «объём», как на экране итога и в истории (было «всего поднято»: Вера 9, 10) */
const JDAYS_STEP = 5, JDAY_OPEN = new Set();
let jdaysShown = JDAYS_STEP;
/* упражнения дня d: название, подходы и объём — в порядке записи */
function dayExHtml(d) {
  const rows = [];
  for (const [id, ss] of Object.entries(LOG.data || {})) {
    const ex = EXI[id]; if (!ex || !Array.isArray(ss)) continue;
    const s = ss.find(x => x && x.d === d && Array.isArray(x.s) && x.s.some(Boolean)); if (s) rows.push([ex, s]);
  }
  return `<ul class="j-dex">${rows.map(([ex, s]) => `<li><span class="j-dex-n">${esc(typeof exNameHere === 'function' ? exNameHere(ex) : ex.name)}</span><span class="h-s">${histSets(ex, s)}</span></li>`).join('')}</ul>`;
}
function daysHtml(by = trainingDays(), limit = jdaysShown) {
  /* дни с пометкой «Больно» (11g-gentle.js: «Пропустить → больно» на экране тренировки) — и без записанных подходов */
  const pain = typeof painDayHtml === 'function' ? painDayHtml : () => '', all = {...by};
  if (typeof ensurePain === 'function') for (const x of ensurePain(S).log) if (!all[x.d]) all[x.d] = {d:x.d, ex:0, sets:0, t:0};
  const today = todayKey(), sorted = Object.values(all).sort((a, b) => recentKey(a.d, today) < recentKey(b.d, today) ? 1 : -1), days = sorted.slice(0, limit), kgD = kgDays();
  if (!days.length) return '';
  const row = x => `<span class="j-dd">${fmtDay(x.d, true)}</span><span class="j-dn">${x.sets ? `${x.ex} ${plural(x.ex, 'упражнение', 'упражнения', 'упражнений')} · ${x.sets} ${plural(x.sets, 'подход', 'подхода', 'подходов')}${heartDayHtml(x.d)}` : ''}${pain(x.d)}</span><b class="j-dt">${x.t > 0 ? fmtTon(x.t) + `<small>${wUnitN(fmtTon(x.t))}</small>` : x.sets && !kgD.has(x.d) ? `<small>${'свой вес'}</small>` : x.sets ? `<small>${'с весом'}</small>` : '—'}</b>`;
  const more = Math.min(JDAYS_STEP, sorted.length - days.length);
  return `<div class="j-days"><p class="lb-h">${'Последние тренировки · объём'}</p><ul>${days.map(x => x.sets
    ? `<li class="j-dli"><details class="j-day" data-jday="${x.d}"${JDAY_OPEN.has(x.d) ? ' open' : ''}><summary>${row(x)}</summary>${dayExHtml(x.d)}</details></li>`
    : `<li>${row(x)}</li>`).join('')}</ul>${more > 0 ? `<button type="button" class="btn-ghost j-more" data-jmore="1">${'Ещё {n}'.replace('{n}', more)}</button>` : ''}</div>`;
}
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('toggle', e => { const d = e.target && e.target.dataset && e.target.dataset.jday; if (d) { if (e.target.open) JDAY_OPEN.add(d); else JDAY_OPEN.delete(d); } }, true);
  /* «Ещё 5»: список длиннее, фокус — на первую из показанных тренировок */
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-jmore]'); if (!t) return;
    const from = jdaysShown; jdaysShown += JDAYS_STEP; renderJournal();
    const s = document.querySelectorAll('.j-days > ul > li')[from]; const f = s && (s.querySelector('summary') || s); if (f) { if (!f.hasAttribute('tabindex') && f.tagName !== 'SUMMARY') f.tabIndex = -1; f.focus(); }
  });
}
/* Неделя календаря активности начинается с воскресенья там, где так принято (Mike 18: en-US). Только в сборке с датами
   по языку браузера (английская; русская — всегда с понедельника): по региону из navigator.language — США, Канада,
   Мексика, Бразилия, Япония и др. (список — из CLDR, supplemental/weekData, firstDay = sun; Австралия, Великобритания и Европа — с понедельника). Без региона («en») — с понедельника, как раньше */
const SUNDAY_REGIONS = new Set(['US', 'CA', 'MX', 'BR', 'JP', 'KR', 'TW', 'HK', 'IL', 'IN', 'PH', 'ZA', 'CO', 'PE', 'VE', 'SA', 'TH', 'ID', 'SG', 'PK']);
function weekFromSunday() {
  if (localeOf().dates !== 'intl') return false;
  const tag = typeof navigator === 'undefined' ? '' : navigator.language || (navigator.languages || [])[0] || '';
  const m = /^[a-z]{2,3}(?:[-_][a-z]{4})?[-_]([a-z]{2})(?:$|[-_])/i.exec(String(tag));
  return !!m && SUNDAY_REGIONS.has(m[1].toUpperCase());
}
function heatmap(today = new Date(), by = trainingDays()) {
  const byDay = {};
  for (const x of Object.values(by)) byDay[x.d] = x.sets;
  /* подписи месяцев и дней растут вместе со шрифтом (Галина 13): им — место слева и сверху в K раз больше */
  const K = fontK(), W = 12, cell = 15, gap = 3, LX = 22 * K, TY = 16 * K;
  const now = new Date(today); now.setHours(12, 0, 0, 0);
  const sun = weekFromSunday(), dow = sun ? now.getDay() : (now.getDay() + 6) % 7;
  const start = new Date(now); start.setDate(now.getDate() - dow - (W - 1) * 7);
  let cells = '', lastM = -1;
  const marks = [];
  for (let w = 0; w < W; w++) for (let d = 0; d < 7; d++) {
    const dt = new Date(start); dt.setDate(start.getDate() + w * 7 + d);
    if (dt > now) continue;
    const k = dayKey(dt), n = byDay[k] || 0;
    const lv = n === 0 ? 0 : n < 10 ? 1 : n < 20 ? 2 : 3;
    const t = n && by[k] ? by[k].t : 0;
    cells += `<rect class="hm hm${lv}" x="${LX + w * (cell + gap)}" y="${TY + d * (cell + gap)}" width="${cell}" height="${cell}" rx="3" data-tip="${fmtDay(k, true)}: ${n ? n + ' ' + plural(n, 'подход', 'подхода', 'подходов') + (t > 0 ? ` · ${withW(fmtTon(t))}` : '') : 'без тренировки'}"/>`;
    if (d === 0 && dt.getMonth() !== lastM) { lastM = dt.getMonth(); marks.push([w, lastM]); }
  }
  /* подпись месяца — над его первой неделей; хвост прошлого месяца в первой колонке подписывается, только если до
     следующей подписи не меньше двух колонок (иначе подписи наезжают: «июлавг») */
  const months = marks.filter(([w], i) => i + 1 >= marks.length || marks[i + 1][0] - w >= 2)
    .map(([w, m]) => w < W - 1 ? `<text class="hm-l"${svgFs(9.5, K)} x="${LX + w * (cell + gap)}" y="${10 * K}">${MONTHS[m]}</text>`
      : `<text class="hm-l"${svgFs(9.5, K)} x="${LX + W * (cell + gap) - gap}" y="${10 * K}" text-anchor="end">${MONTHS[m]}</text>`).join(''); /* в последней колонке — по правому краю, не обрезается */
  const days = (sun ? ['', 'Пн', '', 'Ср', '', 'Пт', ''] : ['Пн', '', 'Ср', '', 'Пт', '', '']).map((t, i) => t ? `<text class="hm-l"${svgFs(9.5, K)} x="0" y="${TY + i * (cell + gap) + (K > 1 ? Math.min(cell + gap, 7.5 + 3.5 * K) : 11)}">${t}</text>` : '').join('');
  const w = LX + W * (cell + gap), h = TY + 7 * (cell + gap);
  return `<svg class="heat" viewBox="0 0 ${w} ${h}" role="img" aria-label="Тренировочные дни за 12 недель">${months}${days}${cells}</svg>
    <p class="hm-legend"><span>меньше</span><i class="hm0"></i><i class="hm1"></i><i class="hm2"></i><i class="hm3"></i><span>больше подходов за день</span></p>`;
}
function renderJournal() {
  stopFigures();
  /* записи — «по свежести» (byRecent): сегодняшние первыми, записи «из будущего» (часы переведены назад) — за ними */
  const today = todayKey();
  const entries = Object.entries(LOG.data).map(([id, ss]) => [id, byRecent(ss.filter(x => x.s.some(Boolean)), today)]).filter(([id, ss]) => EXI[id] && ss.length);
  const days = journalDays();
  const sets = entries.reduce((a, [, ss]) => a + ss.reduce((b, x) => b + x.s.filter(Boolean).length, 0), 0);
  const lastK = entries.reduce((m, [, ss]) => { const k = recentKey(ss[ss.length - 1].d, today); return k > m ? k : m; }, ''), last = lastK.slice(1);
  const byDays = trainingDays();
  entries.sort((a, b) => recentKey(a[1][a[1].length - 1].d, today) < recentKey(b[1][b[1].length - 1].d, today) ? 1 : -1);
  const broken = Keep.broken().length;
  /* 4.122 (Вера 7): резервная копия и выгрузка — отдельным блоком под тренировками (было — над календарём, первым на телефоне);
     строка «где хранятся записи» — в нём же, а если записи не сохраняются или хранилище с ошибкой — наверху, как раньше */
  const storeBad = (Keep.state() !== 'ok' && LOG.mode !== 'cloud') || !!LOG.err, status = `<p class="ls" id="log-status">${statusHtml()}</p>`;
  const tools = `<div class="j-tools">
      ${LOG.canExport ? `<button type="button" class="btn btn-2" id="exp-json">Полная копия</button><button type="button" class="btn btn-2" id="exp-csv">Журнал для Excel</button><button type="button" class="btn btn-2" id="exp-body">Замеры для Excel</button>` : ''}
      <button type="button" class="btn btn-2" data-file-pick="imp-file">Восстановить из копии</button><input type="file" id="imp-file" accept=".json,application/json" hidden tabindex="-1" aria-hidden="true">
      ${broken ? `<button type="button" class="btn btn-2" data-keep="broken">${'Испорченные данные'} (${broken})</button>` : ''}${typeof wipeButtonHtml === 'function' ? wipeButtonHtml() : ''}
    </div>${restorePanelHtml()}${typeof wipePanelHtml === 'function' ? wipePanelHtml() : ''}<p class="p-hint" id="j-msg" role="status" tabindex="-1">${esc(LOG.msg || '')}</p>
    <p class="p-hint">Полная копия — настройки, инвентарь, журнал и замеры одним файлом: перенесёт всё на другой телефон или вернёт после очистки браузера.</p>${privacyHtml()}${typeof legalHtml === 'function' ? legalHtml() : ''}${versionHtml()}`;
  LOG.msg = '';
  let html = `<header class="p-head j-head">
    <div class="p-sum">
      <p class="eyebrow">Журнал</p>
      <h1 class="p-title">Ваш прогресс</h1>
      <dl class="stats">
        <div><dt>${plural(days, 'тренировка', 'тренировки', 'тренировок')}</dt><dd>${days}</dd></div>
        <div><dt>${plural(sets, 'подход', 'подхода', 'подходов')}</dt><dd>${sets}</dd></div>
        <div><dt>${plural(entries.length, 'упражнение', 'упражнения', 'упражнений')}</dt><dd>${entries.length}</dd></div>
      </dl>
      ${storeBad ? status : ''}
    </div>
    <figure class="j-heat"><figcaption class="lb-h">Активность за 12 недель${last ? ` · последняя тренировка ${fmtDay(last, true)}` : ''}</figcaption>${heatmap(new Date(), byDays)}${daysHtml(byDays)}</figure>
  </header>
  <section class="j-keep" aria-labelledby="j-keep-h"><h2 class="lb-h" id="j-keep-h">${'Резервная копия и выгрузка'}</h2>${storeBad ? '' : status}${tools}</section>${entries.length ? muscleLoadHtml() : ''}${bodyHtml()}`;
  /* упражнение, у которого удалили последнюю запись, остаётся в списке, пока видно «Удалено · Вернуть» */
  const gone = undoLive(LOG.undo);
  if (gone && EXI[gone.id] && !entries.some(([id]) => id === gone.id)) entries.unshift([gone.id, []]);
  if (!entries.length) {
    html += `<div class="empty"><h2>Записей пока нет</h2><p>Откройте план и отмечайте подходы в карточках упражнений: вес и повторы сохранятся здесь, а планировщик начнёт подсказывать, когда прибавлять вес.</p><button type="button" class="btn" data-view="plan">Перейти к плану</button></div>`;
  } else {
    html += `<ul class="j-list">${entries.map(([id, ss]) => {
      const ex = EXI[id], list = histList(ex).list;
      const lastS = ss[ss.length - 1], open = LOG.openId === id;
      return `<li class="j-row">
        <details data-jex="${id}"${open ? ' open' : ''}>
          <summary>
            <span class="j-name">${esc(typeof exNameHere === 'function' ? exNameHere(ex) : ex.name) /* 4.130 (Вера Н7): то же название, что в списке по дням выше — «Румынская тяга со штангой», а не «Румынская тяга» */}<small>${GN[ex.g]} · ${ss.length} ${plural(ss.length, 'запись', 'записи', 'записей')}${lastS ? ' · ' + fmtDay(lastS.d, true) : ''}</small></span>
            ${ss.length ? journalVal(ex, ss) : ''}
          </summary>
          <div class="j-body">${histHtml(ex).replace(/<p class="h-more">.*?<\/p>/, '')}${list.length > 6 ? `<details class="j-all"${open && list.slice(0, -6).some(s => s.gone) ? ' open' : ''}><summary>Все записи (${ss.length})</summary><ul class="h-list">${list.slice(0, -6).reverse().map(s => histRowHtml(ex, s)).join('')}</ul></details>` : ''}</div>
        </details>
      </li>`;
    }).join('')}</ul>
    <p class="legend">Справа — рабочий вес и лучшие повторы с ним в последней тренировке, ниже — расчётный максимум и изменение с первой записи: по весу, а при том же весе — по повторам. У гантелей и гирь вес — одного снаряда.</p>
    <p class="legend">Расчётный максимум — оценка веса, который вы подняли бы один раз: вес × (1 + повторы / 30). Он растёт и когда прибавляете вес, и когда делаете больше повторов с тем же весом, но повторы сверх 12 в нём не учитываются. Подход в один повтор — это и есть максимум: сам вес. Если вес во всех записях один, график показывает повторы с ним.</p>
    <p class="legend">Объём — сумма «вес × повторы» по всем снарядам и сторонам: ${tonnageExample()}. Считается только внешний вес: гантели, гири, штанга, тренажёр, дополнительный вес; вес тела, противовес гравитрона, удержания на время и дистанция не входят. «Лев.» и «прав.» — подход, где левая и правая сторона записаны отдельно: прогресс и рекорды — по слабой стороне.</p>`;
  }
  LOG.openId = null;
  $('#plan').innerHTML = html;
}
/* единицы веса — общая настройка приложения (S.units). С 4.112 — в параметрах (#f-units, renderSetup), а не в журнале
   между кнопками копии: там её не находили (Mike 12) */
function unitsHtml() {
  const u = wu(), b = (v, label) => `<button type="button" class="seg-b${u === v ? ' on' : ''}" data-units="${v}" aria-pressed="${u === v}"><b>${label}</b></button>`;
  return b('kg', 'кг') + b('lb', 'фунты');
}
/* номер версии — в журнале, рядом с копией и выгрузкой (в заголовке атласа его больше нет: Галина 10, Кира 12) */
function versionHtml() {
  const v = typeof window !== 'undefined' && window.PODHOD_VERSION;
  return v ? `<p class="p-hint j-ver">${'Версия приложения:'} ${esc(v)}</p>` : '';
}
/* пример общего веса в пояснении журнала — в выбранных единицах: гантели 2 × 20 кг (2 × 45 фнт), тяга 30 кг (65 фнт) */
function tonnageExample() {
  const [a, b] = isLb() ? [45, 65] : [20, 30], u = wUnitN;
  return `жим гантелей 2 × ${a} ${u(a)} на 10 повторов — ${withW(fmtTon(fromU(a * 20)))}, тяга гантели одной рукой ${b} ${u(b)} по 10 на каждую сторону — ${withW(fmtTon(fromU(b * 20)))}`;
}
/* 4.120 (Галина Ивановна 7): вкладки — по шаблону Tabs из ARIA Authoring Practices (w3.org/WAI/ARIA/apg/patterns/tabs, читал
   раздел «Keyboard Interaction»): Tab приводит на выбранную вкладку (у остальных tabindex="-1") и уводит из ряда вкладок;
   стрелки влево и вправо — к соседней вкладке по кругу, Home и End — к первой и последней; Enter и пробел — открыть.
   Открывается не сразу при переходе стрелкой (ручная активация того же шаблона): «Мышцы» — витрина с объёмными фигурами,
   а шаблон советует открывать вкладку при фокусе, только если она показывается без заметной задержки */
function viewTabs() {
  const n = journalDays(), v = ['atlas', 'journal'].includes(S.view) ? S.view : 'plan';
  const tab = (id, label, extra = '', name = '') => `<button type="button" role="tab" data-view="${id}" aria-selected="${v === id}"${v === id ? '' : ' tabindex="-1"'}${name ? ` aria-label="${esc(name)}"` : ''} class="${v === id ? 'on' : ''}">${label}${extra}</button>`;
  return tab('plan', 'План') + tab('atlas', 'Мышцы') + tab('journal', 'Журнал', journalTabExtra(n), journalTabName(n));
}
document.addEventListener('keydown', e => {
  const t = e.target && e.target.closest && e.target.closest('#views [role="tab"]');
  if (!t || e.altKey || e.ctrlKey || e.metaKey || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
  const tabs = [...t.parentNode.querySelectorAll('[role="tab"]')], i = tabs.indexOf(t), n = tabs.length;
  const j = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + n) % n;
  e.preventDefault(); tabs[j].focus();
});
/* число тренировок у вкладки «Журнал»: цифра, всплывающая подпись и слова для диктора — одним куском (4.118, Галина 4: после
   нового подхода менялась только цифра, а диктору оставалось «Журнал, 1 тренировка» до перезагрузки) */
function journalTabExtra(n) {
  return n ? ` <small aria-hidden="true">${n}</small>` : ' <small></small>';
}
/* 4.130 (Галина Ивановна Н9): диктор читал вкладку «Журнал 1, 1 тренировка» — число дважды (счётчик со скрытым от диктора
   числом и подсказкой рядом со скрытой подписью). Имя вкладки для диктора — одно, целиком: «Журнал, 1 тренировка»
   (aria-label; видимое слово «Журнал» в нём — первым, для голосового управления) */
function journalTabName(n) { return n ? `${'Журнал'}, ${n} ${plural(n, 'тренировка', 'тренировки', 'тренировок')}` : ''; }
function journalTabPaint() {
  const b = document.querySelector('[data-view="journal"]'); if (!b) return;
  const label = b.firstChild && b.firstChild.nodeType === 3 ? b.firstChild.textContent.trim() : '', html = esc(label) + journalTabExtra(journalDays());
  if (b.innerHTML !== html) b.innerHTML = html;
  const name = journalTabName(journalDays()); if (name) b.setAttribute('aria-label', name); else b.removeAttribute('aria-label');
}

/* ---------- экспорт и восстановление ---------- */
/* Файл: 'ok' — сохранён (приложение внутри Claude: хранилище загрузок ответило), 'sent' — ссылка скачивания нажата, 'declined',
   'fail'. 4.123 (ревью 4.122 Б, вопрос 1 — принято): после 'sent' не пишем «сохранена» — скачал ли браузер файл, страница не
   узнает (у ссылки download нет ни ответа, ни ошибки); текст — как у картинки итога (14c-share-card.js): «если браузер скачал
   файл — он в «Загрузках»» (savedWhere). Ссылка на файл живёт минуту, а не 1,5 с: браузер, который спросил, куда сохранить
   (или «Скачать файл ещё раз?» — тот же файл в тот же день), начинал скачивание по уже отозванной ссылке и молча его срывал —
   так в 4.122 не сохранялась картинка итога на телефоне */
async function saveFile(name, text, mime) {
  if (LOG.dl) {
    try { await LOG.dl.save({filename:name, data:text}); return 'ok'; }
    catch (e) { return e && e.code === 'declined' ? 'declined' : 'fail'; }
  }
  if (!window.claude) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], {type:mime}));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
    return 'sent';
  }
  return 'fail';
}
/* где искать скачанный файл — тем же текстом, что у картинки итога */
const savedWhere = name => 'Если браузер скачал файл ({name}), он в папке «Загрузки» (на Android — «Мои файлы» или «Файлы» → «Загрузки»).'.replace('{name}', name);
/* Таблица для Excel: подход — строка. Вес — одного снаряда (как записан); «Левая» и «Правая» — у подходов с Л/П
   («12×10», у удержаний — секунды), основные вес и повторы тогда — слабая сторона; общий вес — последний столбец,
   у подходов без внешнего веса пусто. Разделитель — как ждёт Excel языка (Mike 3): где десятичная запятая (русская версия) —
   точка с запятой, где точка (английская) — запятая. Внутри дня — по порядку выполнения (Дмитрий 22): упражнения — по времени
   первого подхода (at записи дня), подходы — по номерам; записи прежних версий без времени — первыми, в порядке журнала. */
const csvSep = () => DEC === ',' ? ';' : ',';
function csvLine(r, sep = csvSep()) { return r.map(v => { const t = String(v); return t.includes(sep) || /["\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }).join(sep); }
function csvText() {
  /* вес и общий вес — в выбранных единицах, единица — в заголовке столбца */
  /* 4.114 (Руслан 2, Майк 9): вес, стороны и объём — теми же числами, что на экране (вписанное в другой единице — шагом
     снаряда в выбранной), а вписанное — в двух последних столбцах: в чём и каким числом (столбцы прежних версий на местах) */
  const rows = [['Дата', 'Упражнение', 'Группа мышц', 'Подход', `Вес, ${wUnit()}`, isLb() ? 'Повторы / секунды / ярды' : 'Повторы / секунды / метры', 'Неделя цикла', 'Отдых после подхода, с', 'Левая', 'Правая', `Объём за подход, ${wUnit()}`, 'Вес вписан в', 'Вписанный вес']];
  const all = [], side = p => (p[0] != null ? fmtKgRaw(p[0]) + '×' : '') + p[1];
  const own = (v, u) => { const uu = unitOfKg(v, u); return [uu === 'lb' ? 'фунт' : 'кг', fmtU(Math.round((uu === 'lb' ? v / LB_KG : v) * 100) / 100)]; };
  let order = 0;
  for (const [id, ss] of Object.entries(LOG.data)) {
    const ex = EXI[id]; order++; if (!ex) continue;
    for (const s of ss) {
      const impl = sessionImpl(ex, s), at = Number.isFinite(s.at) ? s.at : -Infinity;
      const shown = hereSession(s, {ex}).s;
      s.s.forEach((x0, k) => {
        if (!x0) return;
        const x = shown[k] || x0, sd = setSides(x, ex), t = setTonnage(ex, x, impl), o = x0[0] > 0 ? own(x0[0], s.u) : ['', ''];
        all.push({key:[s.d, at, order, k], row:[s.d, ex.name, GN[ex.g], k + 1, x[0] != null ? fmtKgRaw(x[0]) : '', isDist(ex) ? fmtU(x[1]) : x[1], s.wk || '', restField(x[2]) ?? '', sd ? side(sd.l) : '', sd ? side(sd.r) : '', t > 0 ? fmtKgRaw(t) : '', o[0], o[1]]});
      });
    }
  }
  all.sort((a, b) => { for (let i = 0; i < 4; i++) if (a.key[i] !== b.key[i]) return a.key[i] < b.key[i] ? -1 : 1; return 0; });
  const sep = csvSep();
  return '﻿' + rows.concat(all.map(x => x.row)).map(r => csvLine(r, sep)).join('\r\n');
}
/* имя файла копии: в английской версии — backup, в русской — как раньше (Mike 5) */
/* имя копии одно на обоих языках, латиницей, как остальные файлы lazy-gym-… (решение владельца по 4.107, вопрос 9) */
const backupStem = () => 'lazy-gym-backup';
async function exportLog(kind) {
  const msg = $('#j-msg'), d = todayKey(), csv = kind === 'csv', name = csv ? `lazy-gym-log-${d}.csv` : `${backupStem()}-${d}.json`;
  const r = csv ? await saveFile(name, csvText(), 'text/csv') : await saveFile(name, JSON.stringify(backupObject()), 'application/json');
  if (msg) msg.textContent = r === 'ok' ? (csv ? (csvSep() === ';' ? 'Таблица сохранена. Откройте её в Excel: столбцы разделены точкой с запятой.' : 'Таблица сохранена. Откройте её в Excel: столбцы разделены запятой.') : 'Полная копия сохранена. Восстановить из неё всё можно здесь же, на любом устройстве.')
    : r === 'sent' ? `${savedWhere(name)} ${csv ? exportCsvHow() : 'Восстановить из этой копии всё можно здесь же, на любом устройстве.'}`
    : r === 'declined' ? 'Сохранение отменено.' : 'Сохранить файл не удалось.';
}
/* таблица для Excel скачана: чем разделены столбцы (журнал и замеры) */
const exportCsvHow = () => csvSep() === ';' ? 'Откройте его в Excel: столбцы разделены точкой с запятой.' : 'Откройте его в Excel: столбцы разделены запятой.';
/* ---------- восстановление из копии: сначала — что будет, и выбор для планов и настроек (Ксения 4) ---------- */
let restorePending = null; /* {obj, cut, log, body, settings, heart, choice} */
function importLog(file) {
  const rd = new FileReader();
  rd.onload = () => restoreRead(String(rd.result || ''));
  rd.onerror = () => { const m = $('#j-msg'); if (m) m.textContent = 'Файл не читается.'; };
  rd.readAsText(file);
}
function restoreRead(text) {
  const r = readBackupText(text);
  restorePending = null;
  if (r.error) { LOG.msg = r.error; renderJournalKeep('#j-msg'); return; }
  const sp = restoreSettingsPlan(r.obj);
  restorePending = {obj:r.obj, cut:r.cut, log:restoreLogPlan(r.obj), body:restoreBodyPlan(r.obj), settings:sp, marks:restoreMarksPlan(sp),
    heart:r.obj.heart && typeof r.obj.heart === 'object' && r.obj.heart.days && typeof r.obj.heart.days === 'object' ? Object.keys(r.obj.heart.days).length : 0,
    /* файл с экрана спасения и файл отложенного нужны, чтобы вернуть отложенное, — по умолчанию «Взять из копии»; здешние
       настройки после безопасного перезапуска — обычные (4.119, Ксения 1, 2) */
    choice:sp && (sp.fresh || !sp.differs || r.obj.rescue === true || r.obj.broken === true) ? 'copy' : 'mine'};
  renderJournalKeep('#jr-h');
}
/* перерисовать журнал, сохранив прокрутку, и поставить фокус */
function renderJournalKeep(focusSel) {
  if (S.view !== 'journal') return;
  const y = window.scrollY; renderJournal(); window.scrollTo(0, y);
  const f = focusSel && $(focusSel); if (f) f.focus();
}
/* День копии для карточки восстановления (4.127, Ксения Н3): по местному времени, как в имени файла. С 4.127 копия несёт его сама
   (day — по часам устройства, где её сделали: в Нью-Йорке копия из Москвы — тоже «от 10 дек», как в имени файла); у копий
   прежних версий — день момента exported по часам этого устройства (было — первые 10 знаков exported, то есть день по
   Гринвичу: копия в 02:59 по Москве была «от 9 дек»). */
function backupDay(obj) {
  if (!obj || typeof obj !== 'object') return '';
  if (typeof obj.day === 'string' && realDay(obj.day)) return obj.day;
  const t = typeof obj.exported === 'string' ? Date.parse(obj.exported) : NaN;
  return Number.isFinite(t) ? dayKey(new Date(t)) : '';
}
function restorePanelHtml() {
  const p = restorePending; if (!p) return '';
  const L = p.log, made = backupDay(p.obj) ? fmtDay(backupDay(p.obj), true) : '';
  /* «планы и настройки» — когда из настроек копии есть что взять (4.119, Ксения 3: копия с одной незнакомой целью) */
  const inCopy = [L.added + L.joined + L.same ? `записей журнала — ${L.added + L.joined + L.same}` : '', p.body.added ? `замеров — ${p.body.added}` : '', p.heart ? `дней с пульсом — ${p.heart}` : '', p.settings && p.settings.present.length ? 'планы и настройки' : '',
    p.settings && Array.isArray(p.settings.s.health) && p.settings.s.health.length ? 'ответы «Здоровье»' : ''].filter(Boolean).join(', ');
  const warn = [], newer = backupNewer(p.obj);
  if (newer) warn.push('Копия сделана в более новой версии приложения: то, что эта версия не знает, будет пропущено. Обновите приложение.');
  if (p.cut) warn.push('Файл обрезан или повреждён (например, при пересылке): восстановится уцелевшая часть.');
  const drop = logDropText(L.drops); if (drop) warn.push(`Не годятся и будут пропущены: ${drop}.`);
  if (p.body.dropped) warn.push(`Пропущено значений замеров: ${p.body.dropped} — дата или число не годятся.`);
  if (L.foreign.length) warn.push(`Упражнений, которых нет в этой версии приложения: ${L.foreign.length}. Их записи сохранятся (и попадут в следующую копию), но показываться не будут.`);
  if (p.settings && p.settings.bad.length) warn.push(newer ? `${'В настройках копии есть непонятное этой версии:'} ${settingsBadText(p.settings.bad)} ${'— их не возьмём, останутся здешние.'}` : `В настройках копии испорчено: ${settingsBadText(p.settings.bad)} — их не возьмём, останутся здешние.`);
  /* файл спасения и файл отложенного: что не читается и что не вернётся (4.119, Ксения 1, 2) */
  warn.push(...restoreLostLines(p.obj.lost));
  const radio = (v, label, sum) => `<label class="po-opt"><input type="radio" name="jr-set" value="${v}"${p.choice === v ? ' checked' : ''}><span><b>${label}</b>${sum ? `<small>${esc(sum)}</small>` : ''}</span></label>`;
  /* что станет с отметками — в каждом варианте (4.113; Михаил 13, Елена 2): они объединяются, восстановление их не снимает */
  const M = p.marks, keepMarks = 'Отметки «Что беречь», «Здоровье» и «больно» восстановление не снимает: остаются здешние и добавляются из копии.';
  const choice = p.settings && p.settings.differs ? `<fieldset class="po-set"><legend>${'Планы и настройки'}</legend>${radio('mine', 'Оставить мои', settingsSummary(S, M))}${radio('copy', 'Взять из копии', settingsSummary(p.settings.s, M, p.settings.present))}<p class="f-note">${keepMarks}</p></fieldset>` : '';
  const add = M ? [M.add.protect.length ? `${'«Что беречь»:'} ${marksProtectText(M.add.protect)}` : '', M.add.health.length ? `${'«Здоровье»:'} ${marksHealthText(M.add.health)}` : '',
    M.add.pain.length ? `${'убранные, потому что было больно, —'} ${M.add.pain.length}` : ''].filter(Boolean) : [];
  const marksLine = add.length && !choice ? `<p>${esc(`${'Из копии добавятся отметки —'} ${add.join('; ')}. ${'Здешние отметки восстановление не снимает.'}`)}</p>` : '';
  return `<section class="j-restore" aria-labelledby="jr-h"><h2 id="jr-h" tabindex="-1">${made ? `${'Восстановить из копии от'} ${made}` : 'Восстановить из копии'}</h2>
    <p>${inCopy ? `В копии: ${inCopy}.` : 'В копии нет записей.'} ${'Журнал и замеры добавятся к записанным здесь — здешнее не сотрётся.'}</p>
    ${warn.map(w => `<p class="warn">${esc(w)}</p>`).join('')}${marksLine}${choice}
    <div class="j-restore-b"><button type="button" class="btn" id="jr-go">${'Восстановить'}</button><button type="button" class="btn btn-2" id="jr-cancel">${'Отмена'}</button></div></section>`;
}
function restoreApply() {
  const p = restorePending; if (!p) return;
  const pick = document.querySelector('input[name="jr-set"]:checked'), choice = pick ? pick.value : p.choice;
  /* 4.119 (Елена 4): цель из копии не «Бережно» при строгих отметках или «Здоровье» — сначала «Врач разрешил?» (11l-health.js) */
  if (typeof restoreGoalAsk === 'function' && restoreGoalAsk(p, choice)) return;
  restorePending = null;
  const r = restoreBackup(p.obj, {settings:choice});
  const parts = [];
  if (r.added) parts.push(`${'новых записей журнала —'} ${r.added}`);
  if (r.joined) parts.push(`${'записей, дополненных подходами из копии, —'} ${r.joined}`);
  if (r.body > 0) parts.push(`${'замеров —'} ${r.body}`);
  if (r.heart > 0) parts.push(`${'дней с пульсом —'} ${r.heart}`);
  /* что именно взято (4.119, Ксения 1): «цель — Сила, своих планов — 2, мест — 5» */
  if (r.settings) { const head = settingsHead(S, r.present); parts.push(`${'планы и настройки — из копии'}${head ? ` (${head})` : ''}`); }
  if (r.marks.protect.length) parts.push(`${'отметки «Что беречь» из копии —'} ${marksProtectText(r.marks.protect)}`);
  if (r.marks.health.length) parts.push(`${'отметки «Здоровье» из копии —'} ${marksHealthText(r.marks.health)}`);
  if (r.marks.pain.length) parts.push(`${'убранных, потому что было больно, —'} ${r.marks.pain.length}`);
  const notTaken = (choice !== 'mine' && p.settings && p.settings.bad.length) || restoreLostLines(p.obj.lost).length;
  let text = parts.length ? `${'Восстановлено:'} ${parts.join(', ')}.` : notTaken ? 'Из копии ничего не добавилось.' : 'Нового в копии нет — всё из неё уже есть.';
  if (p.goalAnswer === 'gentle' && r.settings && typeof restoreKeepGentle === 'function') text += ' ' + restoreKeepGentle();
  if (p.obj.v >= 2 && p.settings && choice === 'mine') text += ' ' + 'Планы и настройки — здешние.';
  if (r.same) text += ` ${'Уже были здесь, без изменений:'} ${r.same}.`;
  if (r.conflicts.length) text += ` ${'Подходы в копии отличались от записанных здесь'} (${r.conflicts.length} ${plural(r.conflicts.length, 'день', 'дня', 'дней')}: ${r.conflicts.slice(0, 5).map(d => fmtDay(d, true)).join(', ')}${r.conflicts.length > 5 ? '…' : ''}) ${'— оставлены здешние.'}`;
  const drop = logDropText(r.drops); if (drop) text += ` ${'Пропущено:'} ${drop}.`;
  if (r.bodyDropped) text += ` ${'Пропущено значений замеров:'} ${r.bodyDropped}.`;
  /* что не вернулось — и в итоге, а не только в панели до восстановления (4.119, Ксения 1, 3) */
  if (choice !== 'mine' && p.settings && p.settings.bad.length) text += ` ${backupNewer(p.obj) ? 'Не взято непонятное этой версии:' : 'Не взято испорченное:'} ${settingsBadText(p.settings.bad)}.`;
  for (const line of restoreLostLines(p.obj.lost)) text += ' ' + line;
  LOG.msg = text;
  renderJournalKeep('#j-msg');
}
/* ---------- всплывающая подсказка для графиков ---------- */
const tipEl = document.createElement('div'); tipEl.className = 'tip'; tipEl.hidden = true; document.body.appendChild(tipEl);
function showTip(text, cx, cy) {
  tipEl.textContent = text; tipEl.hidden = false;
  const r = tipEl.getBoundingClientRect();
  tipEl.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, cx - r.width / 2)) + 'px';
  tipEl.style.top = Math.max(8, cy - r.height - 12) + 'px';
}
document.addEventListener('pointermove', e => {
  const sp = e.target.closest && e.target.closest('.spark');
  if (sp) {
    const pts = JSON.parse(sp.dataset.pts || '[]'); if (!pts.length) return;
    const b = sp.getBoundingClientRect(), vb = sp.viewBox.baseVal, sx = b.width / vb.width;
    const px = (e.clientX - b.left) / sx;
    let bi = 0; pts.forEach((p, i) => { if (Math.abs(p[0] - px) < Math.abs(pts[bi][0] - px)) bi = i; });
    const p = pts[bi], xl = sp.querySelector('.sp-x'), dot = sp.querySelector('.sp-dot');
    xl.setAttribute('x1', p[0]); xl.setAttribute('x2', p[0]); xl.setAttribute('visibility', 'visible');
    dot.setAttribute('cx', p[0]); dot.setAttribute('cy', p[1]); dot.setAttribute('visibility', 'visible');
    showTip(p[2], b.left + p[0] * sx, b.top + p[1] * (b.height / vb.height));
    return;
  }
  const c = e.target.closest && e.target.closest('[data-tip]');
  if (c) { const b = c.getBoundingClientRect(); showTip(c.dataset.tip, b.left + b.width / 2, b.top); return; }
  if (!tipEl.hidden) { tipEl.hidden = true; document.querySelectorAll('.spark .sp-x, .spark .sp-dot').forEach(n => n.setAttribute('visibility', 'hidden')); }
}, {passive:true});
document.addEventListener('pointerleave', () => { tipEl.hidden = true; });

/* ---------- действия журнала ---------- */
/* снаряд — в запись дня (по нему считается общий вес: гантели, гиря или штанга у румынской тяги) */
function markImpl(s, it) { if (!hasFreeWeights(it.ex)) return; const impl = itemImpl(it); if (impl) s.eq = impl; else delete s.eq; }
/* поля подхода в строке карточки: side — 'l' | 'r' в режиме Л/П, иначе null */
function rowFields(row, side) {
  const q = f => row.querySelector(side ? `[data-f="${f}"][data-side="${side}"]` : `[data-f="${f}"]:not([data-side])`);
  return {kgIn:q('kg'), rIn:q('reps')};
}
/* Проверка вписанного подхода — одна для таблицы в карточке и для экрана тренировки (Руслан 5: в таблице «−20» уходило
   подходом без веса, «0» на штанге принимался, «2,5» повтора записывались, на «абв» кнопка молчала). Вес — число не меньше
   нуля («12,5» и «12.5»), у снаряда с весом — больше нуля, пустое у доп. веса — без веса; повторы — целое больше нуля,
   секунды и метры — число больше нуля. Вписано в выбранных единицах — в ответе килограммы. Неверное — {bad:'kg' | 'reps', msg}. */
const strictNum = v => { const s = String(v ?? '').trim().replace(',', '.'); return /^\d+(\.\d+)?$/.test(s) ? Number(s) : null; };
function readSetInput(kgRaw, repsRaw, ex) {
  const lt = loadType(ex), kRaw = String(kgRaw ?? '').trim(), reps = strictNum(repsRaw), kg = lt === 'none' || !kRaw ? null : strictNum(kRaw);
  if (lt !== 'none' && kRaw && kg === null) return {bad:'kg', msg:/^[−–-]\s*\d/.test(kRaw) ? 'Вес не может быть меньше нуля.' : 'Введите вес числом, например 12,5.'};
  if (lt === 'kg' && (kg === null || kg <= 0)) return {bad:'kg', msg:'Укажите фактический вес снаряда.'};
  /* потолок — одно правило с весом в своём плане (kgMaxOf): «5000» не записывается и после «Записать» (Руслан 4) */
  if (kg !== null && kg > kgMaxShown(ex)) return {bad:'kg', msg:`${'Вес не принят: в журнале — до'} ${kgMaxShown(ex)}\u00a0${wUnitN(kgMaxShown(ex), 'g')}.`};
  if (reps === null || reps <= 0 || (!ex.kind && !Number.isInteger(reps))) return {bad:'reps', msg:ex.kind ? 'Укажите фактический результат числом больше нуля.' : 'Укажите целое количество выполненных повторов.'};
  /* дистанция при фунтах вписана в ярдах — в журнал метрами (4.118) */
  return {kg:kg == null ? null : fromU(kg), reps:isLb() && isDist(ex) ? ydToM(reps) : Math.round(reps * 10) / 10};
}
/* значения полей строки: пустой вес — подсказка в поле, если в ней число; bad — поле с ошибкой, msg — что не так.
   4.127 (решение владельца по вопросу 2 страницы 4.126 Б): пустые повторы подсказкой не записываются (было: у «8–12» ✓ молча
   записывала 8) — пустое поле повторов — ошибка, а tickSet спрашивает, записать ли цель подхода (aimAskRow), как экран тренировки */
function readFields({kgIn, rIn}, ex) {
  const ph = el => { const t = el && el.placeholder || '', m = t.match(/^\s*(\d+)\s*[–-]\s*\d+\s*$/); return m ? m[1] : /\d/.test(t) ? t : ''; };
  const r = readSetInput(kgIn ? (kgIn.value !== '' ? kgIn.value : ph(kgIn)) : '', rIn.value, ex);
  return r.bad ? {bad:r.bad === 'kg' ? kgIn : rIn, msg:r.msg} : r;
}
/* сообщение о неверном вводе — под полями подхода, поле отмечено для диктора (aria-invalid и описание); ввод в поле его убирает */
function rowErr(row, inp, msg) {
  rowErrClear(row);
  const id = 'lt-err-' + inp.id;
  row.insertAdjacentHTML('beforeend', `<p class="lt-err" id="${id}" role="alert">${esc(msg)}</p>`);
  inp.setAttribute('aria-invalid', 'true'); inp.setAttribute('aria-describedby', id);
}
function rowErrClear(row) {
  if (!row) return;
  row.querySelectorAll('.lt-err, .lt-hint').forEach(p => p.remove());
  row.querySelectorAll('[aria-invalid]').forEach(i => { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); });
}
/* 4.127 (решение владельца 11.12.2026 по вопросу 2 страницы 4.126 Б): ✓ в таблице карточки с пустыми повторами — не запись
   подсказки как сделанного, а тот же вопрос, что на экране тренировки с 4.126 (14-workout-mode.js: workoutAimAsk): «Повторы не
   вписаны. Записать цель подхода — 10 повторов?» — цель подхода одним числом (workoutRepsAim: цель подсказки, пирамида или
   задание своего плана); у диапазона без одной цели — число подхода выше в этой тренировке, если у подхода та же ступень
   (carriedReps): «Записать 8 повторов, как в прошлом подходе?». «Записать» вписывает число в пустые поля повторов и отмечает
   подход, «Вписать» (и Esc) — курсор в поле повторов. Предложить нечего (первый подход с «8–12», удержание, секунды, метры) —
   ошибка «Укажите целое количество…», как раньше при неверном вводе. Вернёт true, если спросил */
function aimOffer(it, k, side) {
  if (!it || it.ex.kind) return null;
  const sg = suggest(it), aim = typeof workoutRepsAim === 'function' ? workoutRepsAim(it, sg, k) : '';
  if (/^\d+$/.test(aim)) return {v:aim, from:'aim'};
  const today = todaySession(it.ex.id, false), tset = today ? hereSession(today, it).s : [], own = ownKgs(it, sg.prev ? sg.prev.s.filter(Boolean) : [], sg);
  const cr = carriedReps(it, tset, k, side, own);
  return cr != null && Number.isInteger(cr) && cr > 0 ? {v:String(cr), from:'carried'} : null;
}
function aimAskRow(row, it, k, side) {
  const o = aimOffer(it, k, side); if (!o) return false;
  const n = `${o.v} ${repsWord(o.v)}`;
  askKg(row, it, k, {f:'aim', v:o.v, text:(o.from === 'aim' ? 'Повторы не вписаны. Записать цель подхода — {n}?' : 'Повторы не вписаны. Записать {n}, как в прошлом подходе?').replace('{n}', n)}, {side});
  return true;
}
/* последний подход, отмеченный в карточке ({id, k, at}): «Продолжить тренировку» входит к следующему после него, отдых внизу
   плана продолжается на экране тренировки (4.122, 14-workout-mode.js: workoutFromPlan) */
let planTick = null;
/* sure — вес уже подтвердили («Записать» в вопросе о весе) */
function tickSet(btn, sure) {
  const id = btn.dataset.tick, row = btn.closest('.lt-r');
  let k = +btn.dataset.k;
  const it = plan.items.find(x => x.ex.id === id);
  const lt = loadType(it.ex), lr = row.classList.contains('lt-lr');
  const F = (lr ? ['l', 'r'] : [null]).map(side => rowFields(row, side));
  const s = todaySession(id, true);
  /* строка пустая, а подход под этим номером уже записан — другой вкладкой (Ксения 3): не снимать его, а записать этот
     следующим номером */
  const other = s.s[k] && !row.classList.contains('done');
  if (other) { while (s.s[k]) k++; }
  if (s.s[k]) {
    if (kgAsk[id] && kgAsk[id].k === k) dropKgAsk(id, row.closest('.c-log'));
    s.s[k] = null; cleanToday(id);
    row.classList.remove('done'); btn.setAttribute('aria-pressed', 'false');
    for (const f of F) { if (f.kgIn) f.kgIn.value = ''; f.rIn.value = ''; }
    carryKgBox(row.closest('.c-log'));
    logTouch(id); refreshHist(id); refreshSug(row.closest('.c-log'), it);
    if (typeof paintStartButtons === 'function') paintStartButtons();
    return;
  }
  const got = F.map(f => readFields(f, it.ex)), bad = got.find(g => g.bad);
  /* повторы не вписаны (а вес в порядке) — вопрос «Записать цель подхода — 10 повторов?» (aimAskRow), как на экране тренировки */
  if (bad && bad.bad && bad.bad.dataset.f === 'reps' && !bad.bad.value.trim() && aimAskRow(row, it, k, bad.bad.dataset.side || null)) { cleanToday(id); rowErrClear(row); return; }
  if (bad) {
    cleanToday(id);
    rowErr(row, bad.bad, bad.msg);
    bad.bad.focus(); bad.bad.classList.add('need'); setTimeout(() => bad.bad.classList.remove('need'), 1600);
    return;
  }
  rowErrClear(row);
  /* неправдоподобный вес или повторы — не записывать, переспросить в строке */
  const q = !sure && setDoubt(it, got.map(g => g.kg), got.map(g => g.reps), k);
  if (q) { cleanToday(id); askKg(row, it, k, q, {side:lr ? (q.f === 'reps' ? (got[1].reps > got[0].reps ? 'r' : 'l') : (q.down ? got[1].kg < got[0].kg : got[1].kg > got[0].kg) ? 'r' : 'l') : null}); return; }
  dropKgAsk(id, row.closest('.c-log'));
  while (s.s.length < k) s.s.push(null);
  s.s[k] = lr ? makeSidedSet([got[0].kg, got[0].reps], [got[1].kg, got[1].reps], it.ex) : [got[0].kg, got[0].reps];
  markSession(s, it, it.rx.circ ? (it.rounds || it.rx.sets) : it.rx.sets, k); markActive(s.d);
  F.forEach((f, i) => { if (f.kgIn) f.kgIn.value = got[i].kg != null ? fmtKg(got[i].kg) : ''; f.rIn.value = got[i].reps; });
  row.classList.add('done'); btn.setAttribute('aria-pressed', 'true');
  /* вес, который не набрать блинами, — подсказка под строкой, запись остаётся (Руслан 10) */
  const pn = got.map(g => kgPlateNote(it, g.kg)).find(Boolean);
  if (pn) row.insertAdjacentHTML('beforeend', `<p class="lt-hint" role="status">${esc(pn)}</p>`);
  carryKgBox(row.closest('.c-log'));
  logTouch(id); refreshHist(id); refreshSug(row.closest('.c-log'), it);
  if (other) { const card = row.closest('.card'); if (card) refreshCard(card); }
  /* 4.122 (владелец, п. 2): подход записан в карточке — тренировка идёт: «Продолжить тренировку → 3 из 10», а не «Начать» */
  planTick = {id, k, at:Date.now()};
  if (typeof paintStartButtons === 'function') paintStartButtons();
  const total = it.rx.circ ? 0 : it.rx.sets;
  const doneN = s.s.filter(Boolean).length;
  if (!it.rx.circ) {
    const r = restAfter(it.rx, doneN - 1);
    if (r) startRest(r, doneN >= total ? 'Отдых перед следующим упражнением' : it.rx.static && doneN % 3 === 0 ? `Отдых после серии ${doneN / 3}` : `Отдых после подхода ${doneN}`);
  }
}
/* правка отмеченного подхода; sure — вес уже подтвердили */
function editSet(inp, sure) {
  const row = inp.closest('.lt-r'); if (!row || !row.classList.contains('done')) return;
  const box = inp.closest('.c-log'), id = box.dataset.log, k = +row.dataset.k, ex = EXI[id];
  const s = todaySession(id, false); if (!s || !s.s[k]) return;
  const x = s.s[k], side = inp.dataset.side, isKg = inp.dataset.f === 'kg';
  /* те же правила ввода, что у новой записи (readSetInput): неверное — запись прежняя, сообщение под полями */
  const chk = readSetInput(isKg ? inp.value : '1', isKg ? '1' : inp.value, ex);
  if (chk.bad) { rowErr(row, inp, chk.msg); return; }
  rowErrClear(row);
  const v = isKg ? chk.kg : chk.reps;
  /* неправдоподобный вес или повторы — запись прежняя, вопрос в строке */
  if (v > 0 && !sure) {
    const it = (plan && plan.items && plan.items.find(y => y.ex.id === id)) || {ex, rx:{}}, q = isKg ? kgDoubt(it, [v], k) : repsDoubt(it, [v], [x[0]]);
    if (q) { askKg(row, it, k, q, {side, edit:true}); return; }
  }
  if (kgAsk[id] && kgAsk[id].k === k) dropKgAsk(id, box);
  markUnit(s, k);
  if (side) {
    /* Л/П: правится одна сторона, основные поля — снова слабая сторона, отдых остаётся */
    const sd = setSides(x, ex), l = sd ? [...sd.l] : [x[0], x[1]], r = sd ? [...sd.r] : [x[0], x[1]], p = side === 'l' ? l : r;
    if (inp.dataset.f === 'kg') p[0] = v != null && v >= 0 ? v : null;
    else if (v != null && v > 0) p[1] = Math.round(v * 10) / 10; else return;
    const nx = makeSidedSet(l, r, ex, x[2]); if (!nx) return;
    s.s[k] = nx;
  } else {
    if (inp.dataset.f === 'kg') x[0] = v != null && v >= 0 ? v : null;
    else if (v != null && v > 0) x[1] = Math.round(v * 10) / 10; else return;
    /* одно значение на обе стороны: прежние стороны больше не верны */
    if (x.length > 3) x.length = restField(x[2]) ? 3 : 2;
  }
  logTouch(id); refreshHist(id);
}
/* перерисовать запись подходов, не теряя введённого в неотмеченных строках; drop — номер убранной строки */
function renderLogBox(box, it, drop = -1) {
  const typed = [...box.querySelectorAll('.lt-r:not(.done) .lt-in')].filter(i => i.value !== '' && +i.closest('.lt-r').dataset.k !== drop).map(i => [i.id, i.value]);
  box.innerHTML = logRows(it).html;
  let kg = null;
  for (const [id, v] of typed) {
    const inp = box.querySelector(`[id="${id}"]`);
    if (!inp || inp.closest('.lt-r').classList.contains('done')) continue;
    inp.value = v; if (!kg && inp.dataset.f === 'kg') kg = inp;
  }
  carryKgBox(box);
  if (kg) updatePairTotal(kg);
  const card = box.closest('.card'); if (card) syncCardLog(card);
}
/* подход в план тренировки (в памяти: при новой сборке плана число подходов снова по плану, записанное остаётся);
   возвращает номер новой строки */
function growSets(it) {
  const n = logRowCount(it);
  delete setArm[it.ex.id];
  it.extra = (it.extra || 0) + 1;
  it.rx.sets = Math.max(it.rx.sets, n + 1);
  if (it.rx.circ) it.rounds = Math.max(it.rounds || 0, n + 1);
  return n;
}
/* последний подход — из записи дня (и цель записи, число подходов по плану) и из плана тренировки; минимум один.
   Возвращает номер убранной строки (−1 — убирать нечего) и изменилась ли запись дня */
function dropLastSet(it) {
  const id = it.ex.id, n = logRowCount(it);
  delete setArm[id];
  if (n <= 1) return {k:-1, changed:false};
  const k = n - 1, s = todaySession(id, false);
  let changed = false;
  if (s) {
    if (s.s.length > k) { s.s.length = k; changed = true; }
    if (s.target > k) { s.target = k; changed = true; }
    cleanToday(id);
  }
  it.rx.sets = Math.max(1, Math.min(it.rx.sets, k));
  if (it.rx.circ && it.rounds) it.rounds = Math.max(1, Math.min(it.rounds, k));
  it.extra = Math.max(0, (it.extra || 0) - 1);
  return {k, changed};
}
/* «+»: новая строка, фокус на её первом поле */
function addSet(id, box) {
  const it = plan && plan.items && plan.items.find(x => x.ex.id === id); if (!it || !box) return;
  const n = growSets(it);
  renderLogBox(box, it);
  const inp = box.querySelector(`.lt-r[data-k="${n}"] .lt-in`); if (inp) inp.focus();
}
/* «−»: последний подход. Пустой убирается сразу; отмеченный или с цифрами — только после «Убрать» в его строке.
   Повторное нажатие «−» (двойное касание) ничего не убирает — фокус на «Оставить». */
function askRemoveSet(id, box) {
  const it = plan && plan.items && plan.items.find(x => x.ex.id === id); if (!it || !box) return;
  const n = logRowCount(it); if (n <= 1) return;
  if (kgAsk[id]) dropKgAsk(id, box);
  const row = box.querySelector(`.lt-r[data-k="${n - 1}"]`);
  const armed = row && row.querySelector('.lt-cf');
  if (armed) { armed.querySelector('[data-delno]').focus(); return; }
  const filled = row && (row.classList.contains('done') || [...row.querySelectorAll('.lt-in')].some(i => i.value.trim() !== ''));
  if (!filled) { removeSet(id, box); return; }
  setArm[id] = n - 1;
  row.classList.add('lt-arm'); row.insertAdjacentHTML('beforeend', setArmHtml(it, n, row.classList.contains('done')));
  row.querySelector('[data-delno]').focus();
}
/* «Убрать» (или «−» у пустой строки): строка уходит, фокус остаётся на «−» (у последнего подхода — на «+») */
function removeSet(id, box) {
  delete setArm[id];
  const it = plan && plan.items && plan.items.find(x => x.ex.id === id); if (!it || !box) return;
  const {k, changed} = dropLastSet(it); if (k < 0) return;
  renderLogBox(box, it, k);
  if (changed) logTouch(id, true);
  refreshHist(id);
  const f = box.querySelector('[data-delset]:not([disabled])') || box.querySelector('[data-addset]'); if (f) f.focus();
}
/* «Оставить» или Esc: подтверждение закрывается, введённое в строке остаётся */
function keepSet(id, box) {
  delete setArm[id];
  if (!box) return;
  box.querySelectorAll('.lt-r.lt-arm').forEach(r => { r.classList.remove('lt-arm'); const c = r.querySelector('.lt-cf'); if (c) c.remove(); });
  const b = box.querySelector('[data-delset]'); if (b) b.focus();
}
/* «Л/П отдельно» в карточке: запоминается для упражнения, таблица перерисовывается */
function toggleLr(btn) {
  const id = btn.dataset.lr, ex = EXI[id]; if (!ex) return;
  lrSet(ex, !lrOn(ex));
  const box = btn.closest('.c-log'), it = plan && plan.items && plan.items.find(x => x.ex.id === id);
  if (box && it) { box.innerHTML = logRows(it).html; const card = box.closest('.card'); if (card) syncCardLog(card); const b = box.querySelector(`[data-lr="${id}"]`); if (b) b.focus(); }
}
/* «×2 = 40 кг» под таблицей обновляется при вводе веса */
function updatePairTotal(inp) {
  const box = inp.closest('.c-log'), x2 = box && box.querySelector('.lt-x2 b'); if (!x2) return;
  const n = +box.querySelector('.lt-x2').dataset.n, v = parseKg(inp.value !== '' ? inp.value : inp.placeholder);
  x2.textContent = pairTotalText(n, v);
}
function refreshHist(id) {
  const card = document.querySelector(`.card[data-ex="${id}"]`); if (!card) return;
  const h = card.querySelector('.c-hist'); if (h && !h.hidden) h.innerHTML = histHtml(EXI[id]);
  const hb = card.querySelector('[data-hist] small'); if (hb) { const n = histCount(id); hb.textContent = n || ''; }
  logBarUpdate(card);
  journalTabPaint();
}
/* ---------- «Удалить запись» (Галина 3) ----------
   Первое нажатие — переспрос: надпись «Точно удалить?», имя кнопки для диктора — «Точно удалить запись за 16 ноя?», фокус на месте;
   через 4 с без ответа — снова «Удалить». Второе — удаляет, и на месте записи на 10 с — «Удалена запись за … · Вернуть»,
   фокус на «Вернуть». Время вышло — строка уходит, фокус — на заголовок упражнения (в журнале) или «История» (в карточке).
   Пока фокус на «Точно удалить?» или «Вернуть», время не идёт: отсчёт начинается заново, когда фокус уйдёт — диктору и
   клавиатуре нужно время (решение владельца по 4.107, вопрос 3). */
const UNDO_MS = 10000, ARM_MS = 4000;
const undoLive = u => u && u.until > Date.now() ? u : null;
function undoFor(id) { const u = undoLive(LOG.undo); return u && u.id === id ? u : null; }
function undoLineHtml(text, attr, id) { return `<li class="sw-gone h-gone"><span id="${id}">${text}</span>${undoBtn(attr, id)}</li>`; }
/* надпись — коротко («Точно удалить?»: длинная не помещается в строке истории), имя для диктора — весь вопрос с датой */
function whileFocused(sel, ms, fn, hold) {
  const tick = () => {
    const b = typeof sel === 'string' ? document.querySelector(sel) : sel;
    if (b && b.isConnected && document.activeElement === b) {
      if (hold) hold(Infinity);
      b.addEventListener('blur', () => { if (hold) hold(Date.now() + ms); setTimeout(tick, ms); }, {once:true});
      return;
    }
    fn();
  };
  setTimeout(tick, ms);
}
/* 4.122 (Вера 12): рядом с «Точно удалить?» — «Отмена» (как в переспросе цели и в окне снаряжения): переспрос снимается сразу,
   фокус — снова на «Удалить». Без ответа переспрос по-прежнему снимается сам через 4 с, пока фокус не на «Точно удалить?» или
   «Отмена»; подтверждение убирает «Отмена» вместе с переспросом */
function armDelete(btn, ask, label) {
  btn.classList.add('armed'); btn.textContent = 'Точно удалить?'; btn.setAttribute('aria-label', ask); keepSay(ask);
  const next = btn.nextElementSibling, no = next && next.classList.contains('del-no') ? next : document.createElement('button');
  if (no !== next) { no.type = 'button'; no.className = btn.className.replace(/\barmed\b/, '').trim() + ' del-no'; no.textContent = 'Отмена'; btn.after(no); }
  const disarm = () => {
    if (btn.isConnected && btn.classList.contains('armed')) { btn.classList.remove('armed'); btn.textContent = 'Удалить'; btn.setAttribute('aria-label', label); }
    if (no.isConnected) no.remove();
  };
  no.onclick = () => { disarm(); if (btn.isConnected) btn.focus(); };
  btn.addEventListener('click', () => { if (no.isConnected) no.remove(); }, {once:true});
  const wait = () => setTimeout(() => {
    if (!btn.isConnected || !btn.classList.contains('armed')) { if (no.isConnected) no.remove(); return; }
    const f = document.activeElement;
    if (f === btn || f === no) { f.addEventListener('blur', wait, {once:true}); return; }
    disarm();
  }, ARM_MS);
  wait();
}
function focusUndo(sel) { const b = document.querySelector(sel); if (b) b.focus(); }
function undoExpire(fn, sel, u) { whileFocused(sel, UNDO_MS + 50, fn, u ? t => { u.until = t; } : null); }
/* строка «Вернуть» уходит без перерисовки; фокус с неё — на fallback */
function undoRepaint(sel, fallbackSel) {
  const b = document.querySelector(sel); if (!b) return;
  const had = document.activeElement === b, li = b.closest('li'); if (li) li.remove();
  if (had) { const f = document.querySelector(fallbackSel); if (f) f.focus(); }
}
function deleteSession(btn) {
  const id = btn.dataset.del, d = btn.dataset.d, when = fmtDay(d, true);
  if (!btn.classList.contains('armed')) { armDelete(btn, `Точно удалить запись за ${when}?`, `Удалить запись за ${when}`); return; }
  const ss = LOG.data[id]; if (!ss) return;
  const i = ss.findIndex(x => x.d === d); if (i < 0) return;
  const s = ss[i];
  ss.splice(i, 1); if (!ss.length) delete LOG.data[id];
  LOG.undo = {id, s, until:Date.now() + UNDO_MS};
  logTouch(id, true);
  histRepaint(id);
  focusUndo(`[data-hist-undo="${id}"]`);
  /* 4.130 (Галина Ивановна Н7): диктор слышал только «Вернуть, кнопка» — что запись удалена, не говорилось */
  keepSay('Запись за {d} удалена. Кнопка «Вернуть» — 10 секунд.'.replace('{d}', when));
  undoExpire(() => { if (LOG.undo && LOG.undo.s === s) { LOG.undo = null; undoRepaint(`[data-hist-undo="${id}"]`, S.view === 'journal' ? `[data-jex="${id}"] > summary` : `.card[data-ex="${id}"] [data-hist]`); } }, `[data-hist-undo="${id}"]`, LOG.undo);
}
function histUndo(id) {
  const u = undoFor(id); if (!u) return;
  LOG.undo = null;
  LOG.data[id] = mergeSessions(LOG.data[id] || [], [u.s]);
  logTouch(id, true);
  histRepaint(id);
  focusUndo(`[data-del="${id}"][data-d="${u.s.d}"]`);
  const m = $('#j-msg'); if (m && S.view === 'journal') m.textContent = `Запись за ${fmtDay(u.s.d, true)} возвращена.`;
  else keepSay(`Запись за ${fmtDay(u.s.d, true)} возвращена.`); /* 4.130 (Галина Ивановна Н7): и в карточке плана, где строки #j-msg нет */
}
/* история упражнения после удаления или возврата: в журнале — с раскрытым упражнением, в карточке — открытая история.
   4.120 (Галина Ивановна 3): и число тренировок у вкладки «Журнал» — цифра и слова для диктора (удалили единственную запись
   дня — было «Журнал 2, 2 тренировки» при сводке «тренировка 1») */
function histRepaint(id) {
  journalTabPaint();
  if (S.view === 'journal') { LOG.openId = id; const y = window.scrollY; renderJournal(); window.scrollTo(0, y); return; }
  const card = document.querySelector(`.card[data-ex="${id}"]`); if (card) refreshCard(card);
}

/* вкладка «План / Мышцы / Журнал»: и по нажатию, и системной «Назад» (12d-back.js: OverlayBack.view, 4.122) */
function showView(v) {
  if (!['plan', 'atlas', 'journal'].includes(v)) return;
  S.view = v; saveSettings(); renderSetup(); renderPlan(); window.scrollTo({top:0});
}
document.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.tick) { tickSet(t); return; }
  if (t.dataset.lr) { toggleLr(t); return; }
  if (t.dataset.addset) { addSet(t.dataset.addset, t.closest('.c-log')); return; }
  if (t.dataset.delset) { askRemoveSet(t.dataset.delset, t.closest('.c-log')); return; }
  if (t.dataset.delyes) { removeSet(t.dataset.delyes, t.closest('.c-log')); return; }
  if (t.dataset.delno) { keepSet(t.dataset.delno, t.closest('.c-log')); return; }
  if (t.dataset.kgyes) { kgYes(t.dataset.kgyes, t.closest('.c-log')); return; }
  if (t.dataset.kgfix) { kgFix(t.dataset.kgfix, t.closest('.c-log')); return; }
  if (t.dataset.kgplan) { planUpApply(t.dataset.kgplan); return; }
  if (t.dataset.hist) {
    const card = t.closest('.card'), h = card.querySelector('.c-hist');
    h.hidden = !h.hidden; t.setAttribute('aria-expanded', String(!h.hidden));
    if (!h.hidden) h.innerHTML = histHtml(EXI[card.dataset.ex]);
    return;
  }
  if (t.dataset.del) { deleteSession(t); return; }
  if (t.dataset.histUndo) { histUndo(t.dataset.histUndo); return; }
  if (t.id === 'jr-go') { restoreApply(); return; }
  if (t.id === 'jr-cancel') { restorePending = null; LOG.msg = 'Восстановление отменено — ничего не изменилось.'; renderJournalKeep('#j-msg'); return; }
  if (t.dataset.view) { if (typeof OverlayBack === 'object' && OverlayBack.view) OverlayBack.view(S.view, t.dataset.view); showView(t.dataset.view); return; }
  if (t.dataset.units) { S.units = t.dataset.units === 'lb' ? 'lb' : 'kg'; saveSettings(); if (S.view === 'journal') renderJournal(); else { renderSetup(); renderPlan(); } const b = document.querySelector(`[data-units="${S.units}"]`); if (b) b.focus(); return; }
  if (t.id === 'exp-csv') { exportLog('csv'); return; }
  if (t.id === 'exp-json') { exportLog('json'); return; }
});
/* выбор файла — настоящей кнопкой (Галина 5): надпись <label> над скрытым полем Tab перескакивал, а диктор читал её как
   простой текст. Кнопка открывает то же поле; «Восстановить из копии» в журнале и «Выбрать файл» в окне плана */
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-file-pick]'); if (!t) return;
  const f = document.getElementById(t.dataset.filePick); if (f) f.click();
});
document.addEventListener('change', e => {
  if (e.target.id === 'imp-file' && e.target.files && e.target.files[0]) { importLog(e.target.files[0]); e.target.value = ''; }
  else if (e.target.classList && e.target.classList.contains('lt-in')) editSet(e.target);
});
document.addEventListener('input', e => {
  if (!e.target.classList || !e.target.classList.contains('lt-in')) return;
  if (e.target.getAttribute('aria-invalid')) rowErrClear(e.target.closest('.lt-r')); /* исправляют — сообщение об ошибке уходит */
  if (e.target.dataset.f === 'kg') logKgInput(e.target);
  else if (e.target.dataset.f === 'reps') {
    /* повторы вписывают — вопрос «Повторы не вписаны…» в этой строке больше не нужен */
    const box = e.target.closest('.c-log'), a = box && kgAsk[box.dataset.log], row = e.target.closest('.lt-r');
    if (a && a.f === 'aim' && row && +row.dataset.k === a.k) dropKgAsk(box.dataset.log, box);
    carryKgBox(box); /* повторы — подсказкой в подходы ниже */
  }
});
document.addEventListener('keydown', e => {
  const box = e.key === 'Escape' && e.target.closest && e.target.closest('.c-log');
  if (box && box.querySelector('.lt-kq')) { e.preventDefault(); kgFix(box.dataset.log, box); return; }
  if (box && box.querySelector('.lt-cf')) { e.preventDefault(); keepSet(box.dataset.log, box); return; }
  if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('lt-in')) {
    e.preventDefault();
    const row = e.target.closest('.lt-r');
    if (row.classList.contains('done')) { editSet(e.target); return; }
    const ins = [...row.querySelectorAll('.lt-in')];
    const i = ins.indexOf(e.target);
    if (i < ins.length - 1) ins[i + 1].focus(); else row.querySelector('.lt-ok').click();
  }
});
