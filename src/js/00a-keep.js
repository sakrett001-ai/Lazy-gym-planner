/* ===================== ДАННЫЕ БЕЗ ТИХИХ ПОТЕРЬ: хранилище браузера =====================
   Главное правило: записи человека не пропадают молча. Либо сохраняем, либо ясно говорим, что не сохранилось, и даём выход.
   · Keep.get / Keep.set — чтение и запись localStorage. Запись, которую браузер не принял, не теряется молча: Keep.state()
     становится 'off' (браузер запретил сайту хранить данные) или 'full' (хранилище переполнено), и приложение показывает
     заметное предупреждение (18a-data-keep.js). При переполнении сначала освобождается место от служебных копий, которые
     приложение умеет пересчитать (кадры фигур, суставы упражнений), и запись повторяется.
   · Keep.quarantine — испорченное значение из хранилища не затирается: до того как приложение запишет на его место исправленное,
     исходный текст откладывается в podhod.broken.v1 (у каждого ключа до 3 последних, одинаковые — один раз). Отложенное можно
     скачать файлом в журнале.
   · repairJson — обрезанный текст JSON (копия, переданная не до конца; журнал, записанный наполовину): всё, что уцелело до
     места обрыва.
   · Безопасный запуск: если при запуске что-то падает (BOOT), приложение один раз перезапускается с обычными настройками —
     журнал, замеры и пульс на месте, отметки «Что беречь», «Здоровье» и «больно» действуют (с 4.120), остальные прежние
     настройки отложены; если падает и так — экран спасения без кода приложения:
     «Сохранить все данные в файл» и «Открыть без сохранённых данных» (данные остаются отложенными, их можно восстановить из
     файла в журнале).
   · Keep.watch — изменения из другой вкладки (событие storage): журнал и настройки сливаются, а не затираются (13-log.js,
     18a-data-keep.js).
   Проверки — tools/data-keep.test.js, в браузере — tools/ui-check.mjs. */
const KEEP_BROKEN = 'podhod.broken.v1', KEEP_SAFE = 'podhod.safe', KEEP_RESCUED = 'podhod.rescued', KEEP_BROKEN_MAX = 3;
/* обрезанные настройки читаются целыми элементами списков (repairJson, 4.127) */
const KEEP_SETTINGS_DEPTH = 2;
/* служебные копии, которые приложение пересчитает само: при переполнении хранилища удаляются первыми */
const KEEP_CACHES = ['podhod.frames.v1', 'podhod.stress.v1'];
/* ключи данных человека: их отражает экран спасения и файл «все данные» */
const KEEP_DATA = ['podhod.settings.v1', 'podhod.log.v1', 'podhod.body.v1', 'podhod.heart.v1', 'podhod.heart.prefs.v1', 'podhod.workout.v3',
  'podhod.gear.v1', 'podhod.autoreg.v1', 'podhod.ics.v1', 'podhod.motion.v2', 'podhod.planSeen.v1', 'podhod.active.v1'];
const Keep = (() => {
  const failed = new Map(); /* ключ → 'off' | 'full': запись, которую браузер не принял */
  const listeners = new Set(), notes = new Map(), watchers = new Map();
  let lostInMemory = []; /* отложенное, которое не удалось записать в хранилище (оно полно): только до перезагрузки */
  const ls = () => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch (e) { return null; } };
  /* QuotaExceededError (Chrome, Safari), NS_ERROR_DOM_QUOTA_REACHED (Firefox), коды 22 и 1014 */
  const kindOf = e => e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014) ? 'full' : 'off';
  const emit = () => { for (const f of listeners) try { f(); } catch (e) {} };
  function state() {
    if (!ls()) return 'off';
    let s = 'ok'; for (const v of failed.values()) if (v === 'off' || s === 'ok') s = v;
    return s;
  }
  function get(k) {
    const st = ls(); if (!st) return null;
    try { return st.getItem(k); } catch (e) { return null; }
  }
  /* запись; при переполнении — служебные копии вон и ещё раз. Вернёт true, если браузер принял запись */
  function set(k, v) {
    const st = ls(), before = state();
    if (!st) { failed.set(k, 'off'); if (before !== 'off') emit(); return false; }
    try { st.setItem(k, v); }
    catch (e) {
      let kind = kindOf(e), ok = false;
      if (kind === 'full') { for (const c of KEEP_CACHES) if (c !== k) try { st.removeItem(c); } catch (er) {} try { st.setItem(k, v); ok = true; } catch (er) { kind = kindOf(er); } }
      if (!ok) { failed.set(k, kind); if (state() !== before) emit(); return false; }
    }
    /* запись прошла: этот ключ и пробная запись при запуске — снова в порядке */
    const was = failed.delete(k), probed = failed.delete('podhod.probe');
    if ((was || probed) && state() !== before) emit();
    return true;
  }
  function remove(k) { const st = ls(); if (st) try { st.removeItem(k); } catch (e) {} failed.delete(k); }
  /* отложенные испорченные значения: [{key, at, why, raw}] — самые свежие в конце */
  function broken() {
    let list = [];
    try { const v = JSON.parse(get(KEEP_BROKEN) || '[]'); if (Array.isArray(v)) list = v.filter(x => x && typeof x.key === 'string' && typeof x.raw === 'string'); } catch (e) {}
    return list.concat(lostInMemory);
  }
  function quarantine(key, raw, why) {
    if (typeof raw !== 'string' || !raw) return true;
    const list = broken().filter(x => !lostInMemory.includes(x));
    if (list.some(x => x.key === key && x.raw === raw)) return true;
    const item = {key, at:new Date().toISOString(), why:String(why || ''), raw};
    list.push(item);
    /* у каждого ключа — не больше KEEP_BROKEN_MAX последних */
    for (let n = list.filter(x => x.key === key).length; n > KEEP_BROKEN_MAX; n--) list.splice(list.findIndex(x => x.key === key), 1);
    const st = ls();
    try { if (!st) throw new Error('no storage'); st.setItem(KEEP_BROKEN, JSON.stringify(list)); return true; }
    catch (e) { lostInMemory.push(item); return false; }
  }
  function clearBroken() { remove(KEEP_BROKEN); lostInMemory = []; }
  /* сообщения о спасённых данных: id → {…}; рисует их 18a-data-keep.js */
  function note(id, data) { if (data) notes.set(id, data); else notes.delete(id); emit(); }
  /* объём данных приложения в хранилище, символы (браузеры дают около 5 млн символов на сайт) */
  function usage() {
    const st = ls(); let n = 0; if (!st || typeof st.length !== 'number') return 0;
    try { for (let i = 0; i < st.length; i++) { const k = st.key(i); if (k && k.startsWith('podhod.')) n += k.length + (st.getItem(k) || '').length; } } catch (e) {}
    return n;
  }
  /* другая вкладка изменила ключ: fn(новое значение) */
  function watch(key, fn) { if (!watchers.has(key)) watchers.set(key, new Set()); watchers.get(key).add(fn); }
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('storage', e => {
    if (!e || (e.storageArea && e.storageArea !== ls())) return;
    const keys = e.key == null ? [...watchers.keys()] : [e.key];
    for (const k of keys) for (const fn of watchers.get(k) || []) try { fn(e.key == null ? get(k) : e.newValue); } catch (er) {}
  });
  /* при запуске: принимает ли браузер записи вообще (Safari в приватном окне прежних версий, запрет данных сайтов) */
  function probe() { if (set('podhod.probe', '1')) remove('podhod.probe'); return state(); }
  /* ключи приложения в хранилище (podhod.…) */
  function keys() {
    const st = ls(), out = []; if (!st || typeof st.length !== 'number') return out;
    try { for (let i = 0; i < st.length; i++) { const k = st.key(i); if (k && k.startsWith('podhod.')) out.push(k); } } catch (e) {}
    return out;
  }
  return {get, set, remove, state, broken, quarantine, clearBroken, note, notes:() => notes, usage, watch, on:f => listeners.add(f), kindOf, probe, keys};
})();

/* Обрезанный JSON: проход со стеком скобок; после каждого законченного элемента массива или поля объекта запоминается место
   обрезки (последние 64); с самого позднего — текст до этого места и закрывающие скобки. Вернёт {value, cut, open} (cut — текст
   читался не целиком; open — скобки, открытые в месте обрезки: «{» — обрезано между полями верхнего уровня, «{[» — внутри
   значения последнего поля) или null, если уцелевшего нет.
   depth (4.127, Ксения Н1) — резать не глубже этого уровня скобок. У настроек — 2: место, обрезанное посередине («Дома с эс…»),
   раньше становилось безымянным «Место · без снаряжения»; теперь из списка берутся только целые элементы. */
function repairJson(text, depth = Infinity) {
  if (typeof text !== 'string' || !text.trim()) return null;
  try { return {value:JSON.parse(text), cut:false, open:''}; } catch (e) {}
  const st = [], cuts = [];
  let str = false, bs = false;
  const mark = at => { if (st.length > depth) return; cuts.push([at, st.join('')]); if (cuts.length > 64) cuts.shift(); };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (str) { if (bs) bs = false; else if (c === '\\') bs = true; else if (c === '"') str = false; continue; }
    if (c === '"') str = true;
    else if (c === '{' || c === '[') st.push(c);
    else if (c === '}' || c === ']') { st.pop(); if (st.length) mark(i + 1); else { try { return {value:JSON.parse(text.slice(0, i + 1)), cut:true, open:''}; } catch (e) {} } }
    else if (c === ',' && st.length) mark(i);
  }
  for (let j = cuts.length - 1; j >= 0; j--) {
    const [at, open] = cuts[j], tail = [...open].reverse().map(b => b === '{' ? '}' : ']').join('');
    try { return {value:JSON.parse(text.slice(0, at) + tail), cut:true, open}; } catch (e) {}
  }
  return null;
}

/* ---------- безопасный запуск ----------
   BOOT.phase 'loading' — с начала app.js до конца 99-boot.js. Скрипт выполняется подряд, поэтому ошибка, пойманная в это время,
   — ошибка запуска самого приложения. Первая — отложить настройки и начатую тренировку и перезапуститься (sessionStorage
   помнит, что попытка была); вторая — экран спасения. */
const BOOT = {phase:'loading', failed:false};
/* ---------- отметки о здоровье при безопасном перезапуске (4.120, решение владельца по 4.119) ----------
   Раньше перезапуск откладывал настройки целиком: «Что беречь», «Здоровье» и «больно» не действовали, пока человек не вернёт
   их файлом, — план для больных коленей собирался с приседом и разгибанием ног. Теперь из отложенных настроек берутся только
   эти отметки и пишутся новыми настройками; цель, свои планы, места и прочее отложены, как раньше. Читаются строго: коды —
   только из списков ниже (неизвестное отбрасывается), упражнения «больно» — по виду кода (а при загрузке — ещё и по каталогу:
   ensurePain, 11g-gentle.js), журнал пометок — только записи правильного вида. Код этих мест не зависит от остального
   приложения: падение могло случиться до того, как загрузились его словари. Списки совпадают с PROTECT (11g-gentle.js)
   и HEALTH (11l-health.js) — проверка tools/marks-4120.test.js.
   Цель — «Бережно», если была она, есть отметка «Здоровье» или строгая отметка («После операции на колене», «Грыжа диска»):
   так же решает первый запуск (11k-first-run.js: firstRunApply) — при сомнении осторожнее («по коленям надо максимально
   застраховаться», владелец). «Врач разрешил тренировки» (medOk) не переносится: после сбоя — снова вопрос о враче.
   Падает и с отметками — экран спасения, как раньше: перезапуск один. */
const KEEP_MARKS = {protect:['neck', 'shoulders', 'elbows', 'wrists', 'lumbar', 'disc', 'knees', 'kneeOp', 'achilles', 'hams'],
  health:['heart', 'chest', 'dizzy', 'chronic', 'meds', 'diabetes', 'pregnant', 'surgery', 'doctor'], strict:['disc', 'kneeOp'], painMax:200};
/* текст настроек → {s — что записать (пусто — отметок не было), read — настройки читались} */
function keepMarks(text) {
  let o; try { o = JSON.parse(text); } catch (e) { const r = repairJson(text, KEEP_SETTINGS_DEPTH); o = r ? r.value : undefined; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return {s:{}, read:false};
  const codes = (v, list) => Array.isArray(v) ? list.filter(id => v.includes(id)) : [];
  let known = null; try { known = typeof EXI === 'object' && EXI ? EXI : null; } catch (e) {}
  const exId = x => typeof x === 'string' && /^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(x) && (!known || Object.prototype.hasOwnProperty.call(known, x));
  const ids = v => Array.isArray(v) ? v.filter(exId) : [];
  const protect = codes(o.protect, KEEP_MARKS.protect), health = codes(o.health, KEEP_MARKS.health);
  const p = o.pain && typeof o.pain === 'object' && !Array.isArray(o.pain) ? o.pain : {};
  /* отмеченное посреди тренировки (pend) — сразу вне подбора: начатая тренировка тоже отложена */
  const off = [...new Set(ids(p.off).concat(ids(p.pend)))];
  const log = (Array.isArray(p.log) ? p.log : []).filter(x => x && typeof x === 'object' && exId(x.id) && typeof x.d === 'string' && /^\d{4}-\d\d-\d\d$/.test(x.d) && (x.how === 'removed' || x.how === 'swapped'))
    .map(x => ({d:x.d, id:x.id, how:x.how, ...(exId(x.to) ? {to:x.to} : {})})).slice(-KEEP_MARKS.painMax);
  const s = {};
  if (protect.length) s.protect = protect;
  if (health.length) s.health = health;
  if (off.length || log.length) s.pain = {off, log, pend:[]};
  if (o.goal === 'gentle' || health.length || protect.some(id => KEEP_MARKS.strict.includes(id))) s.goal = 'gentle';
  return {s, read:true};
}
function bootFailed(err) {
  if (BOOT.failed) return; BOOT.failed = true;
  const msg = String(err && (err.message || err) || '').slice(0, 300);
  let tried = true;
  try { tried = !!sessionStorage.getItem(KEEP_SAFE); } catch (e) {}
  if (!tried) {
    /* keys — что отложено: если не поможет и будет экран спасения, файл «все данные» возьмёт их из отложенного (rescueObject).
       marks — отметки, записанные вместо настроек: read — отложенные настройки читались, text — что записано (null — нечего
       или запись не прошла: отметки не действуют) */
    const keys = [], marks = {read:false, text:null};
    for (const k of ['podhod.settings.v1', 'podhod.workout.v3']) {
      const v = Keep.get(k); if (v == null || !Keep.quarantine(k, v, 'boot: ' + msg)) continue;
      Keep.remove(k); keys.push(k);
      if (k !== 'podhod.settings.v1') continue;
      const m = keepMarks(v), text = JSON.stringify(m.s);
      marks.read = m.read;
      if (Object.keys(m.s).length && Keep.set(k, text)) marks.text = text;
    }
    try { sessionStorage.setItem(KEEP_SAFE, JSON.stringify({at:Date.now(), err:msg, keys, marks})); location.reload(); return; } catch (e) {}
  }
  const show = () => rescueScreen(msg);
  if (typeof document !== 'undefined' && document.body) show(); else if (typeof addEventListener === 'function') addEventListener('DOMContentLoaded', show);
}
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('error', e => { if (BOOT.phase === 'loading') bootFailed(e && (e.error || e.message)); });
/* ---------- разделы резервной копии из исходных текстов хранилища (4.119, Ксения 1, 2) ----------
   Файл «все данные» с экрана спасения и файл отложенного («Скачать испорченное») — тот же вид, что у полной копии:
   настройки (цель, свои планы, места, «Что беречь», «Здоровье», «больно»), журнал, замеры, пульс и его настройки, гриф и
   блины, облегчённый режим, календарь, настройки атласа. Здесь — только форма (объект; строки замеров; дни пульса), значения
   проверяет восстановление (18-measures.js: restoreBackup — checkLog, cleanSettings, cleanBodyRow…). Код — без функций
   приложения: экран спасения работает, даже если они не загрузились. Проверки — tools/rescue-4119.test.js */
const KEEP_SECTIONS = [['podhod.settings.v1', 'settings'], ['podhod.log.v1', 'log'], ['podhod.body.v1', 'body'], ['podhod.heart.v1', 'heart'],
  ['podhod.heart.prefs.v1', 'heartPrefs'], ['podhod.gear.v1', 'gear'], ['podhod.autoreg.v1', 'autoreg'], ['podhod.ics.v1', 'ics'], ['podhod.motion.v2', 'motion']];
/* служебное, что приложение пересчитает само, и сам список отложенного (он идёт в файл отдельно) — не в «исходные тексты» */
const KEEP_RECOMPUTE = KEEP_CACHES.concat('podhod.volume-bounds.v1', KEEP_BROKEN, 'podhod.probe');
/* depth — как в repairJson: настройки режутся не глубже второго уровня (целые места и планы, 4.127) */
function keepParse(text, depth = Infinity) {
  if (typeof text !== 'string' || !text.trim()) return undefined;
  try { return JSON.parse(text); } catch (e) { const r = repairJson(text, depth); return r ? r.value : undefined; }
}
function keepSection(name, v) {
  const obj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  if (name === 'body') return obj(v) && Array.isArray(v.rows) ? v.rows : undefined;
  if (name === 'heart') return obj(v) && obj(v.days) ? v.days : undefined;
  return obj(v) ? v : undefined;
}
/* texts(ключ) — тексты этого ключа по порядку предпочтения (здешний, отложенный — свежий первым): раздел берётся из первого,
   который читается. Вернёт {sec — разделы копии, bad — ключи, у которых текст есть, но не читается ни один} */
function keepSectionsFrom(texts) {
  const sec = {}, bad = [];
  for (const [k, name] of KEEP_SECTIONS) {
    const list = texts(k).filter(t => typeof t === 'string' && t.trim() && t !== 'null');
    let v; for (const t of list) { v = keepSection(name, keepParse(t, name === 'settings' ? KEEP_SETTINGS_DEPTH : Infinity)); if (v !== undefined) break; }
    if (v !== undefined) sec[name] = v; else if (list.length) bad.push(k);
  }
  if (sec.heart || sec.heartPrefs) sec.heart = {days:sec.heart || {}, ...(sec.heartPrefs ? {prefs:sec.heartPrefs} : {})};
  delete sec.heartPrefs;
  return {sec, bad};
}
/* сегодняшний день по часам устройства 'ГГГГ-ММ-ДД' — без функций приложения (как todayKey, 13-log.js): день копии (day) */
function keepLocalDay(d = new Date()) { const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; }
/* отложенное этого ключа, свежее — первым */
const keepAsideOf = (list, key) => (Array.isArray(list) ? list : []).filter(x => x && x.key === key && typeof x.raw === 'string').reverse();
/* Все данные приложения одним файлом в формате резервной копии (её можно восстановить в журнале), с исходными текстами
   всех ключей (raw) и отложенным (broken). Раньше разделы брались только из того, что лежит в хранилище, а безопасный
   перезапуск ещё до экрана спасения откладывал настройки — в файл они попадали только сырым текстом, и восстановление
   возвращало один журнал и замеры (4.119, Ксения 1). Теперь раздел ключа, отложенного перезапуском в этой вкладке
   (KEEP_SAFE.keys), — из отложенного (на его место перезапуск мог записать обычные настройки); остальных — из хранилища,
   а нет там или не читается — из отложенного. */
function rescueObject() {
  let aside = [];
  try { const f = JSON.parse(sessionStorage.getItem(KEEP_SAFE) || 'null'); if (f && Array.isArray(f.keys)) aside = f.keys; } catch (e) {}
  const broken = Keep.broken();
  const texts = k => {
    const old = keepAsideOf(broken, k).map(x => x.raw), here = Keep.get(k);
    return aside.includes(k) ? keepAsideOf(broken, k).filter(x => /^boot:/.test(x.why || '')).map(x => x.raw).concat(here, old) : [here].concat(old);
  };
  const raw = {};
  for (const k of Keep.keys()) if (!KEEP_RECOMPUTE.includes(k)) { const v = Keep.get(k); if (v != null) raw[k] = v; }
  return {app:'podhod', v:2, rescue:true, exported:new Date().toISOString(), day:keepLocalDay(), version:(typeof window !== 'undefined' && window.PODHOD_VERSION) || '',
    ...keepSectionsFrom(texts).sec, raw, broken};
}
/* «Открыть без сохранённых данных»: данные откладываются, а не стираются — файл «все данные» уже можно было сохранить,
   отложенное видно в журнале и скачивается файлом, который принимает «Восстановить из копии». 4.119 (Ксения 1: после этого
   не было ни слова) — над планом плашка «как вернуть данные» (KEEP_RESCUED; 18a-data-keep.js: keepBootNotes). Первые вопросы
   остаются: пока данные не вернули, отметки «Что беречь» и «Здоровье» не действуют, а вопросы спрашивают о них (пропущены —
   план бережный) */
function rescueClean() {
  /* отметки, которые перезапуск записал вместо настроек (KEEP_SAFE.marks), — копия части отложенных настроек: их не
     откладываем ещё раз, иначе файл «Скачать испорченное» взял бы настройки из них (свежее — первым), а не из настоящих */
  let marks = null;
  try { const f = JSON.parse(sessionStorage.getItem(KEEP_SAFE) || 'null'); if (f && f.marks && typeof f.marks.text === 'string') marks = f.marks.text; } catch (e) {}
  for (const k of KEEP_DATA) {
    const v = Keep.get(k); if (v == null) continue;
    if (k === 'podhod.settings.v1' && v === marks) { Keep.remove(k); continue; }
    if (Keep.quarantine(k, v, 'rescue')) Keep.remove(k);
  }
  try { sessionStorage.removeItem(KEEP_SAFE); sessionStorage.setItem(KEEP_RESCUED, '1'); } catch (er) {}
}
function rescueDownload(name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(rescueObject())], {type:'application/json'}));
  a.download = name || 'lazy-gym-rescue.json'; document.body.appendChild(a); a.click();
  /* ссылка живёт минуту, а не 1,5 с (4.123, как у копии журнала: 13-log.js, saveFile) */
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
}
/* экран спасения: без функций приложения (они могли не загрузиться) */
/* Заставка загрузки (Артём 7, Кира 8, Виктор 11): пока код приложения грузится и запускается, вместо полупустого каркаса с
   кнопками, которые не работают, — заставка «Загружаем приложение…» (разметка и короткий сценарий — в начале src/body.html:
   через 8 с — «Сеть медленная…», код так и не пришёл — «Приложение не загрузилось» и «Обновить страницу»). Каркас под ней
   недоступен ни пальцу, ни клавиатуре, ни диктору (inert). Запуск закончен (99-boot.js) или показан экран спасения — заставка
   убирается. */
function bootSplashOff() {
  try {
    const s = document.getElementById('boot-splash'); if (s) s.remove();
    const w = document.querySelector('.wrap'); if (w) w.removeAttribute('inert');
  } catch (e) {}
}
/* 4.118 (Ксения 11): текст ошибки браузера («Cannot read properties of undefined…») — по-английски и человеку ничего не
   говорит: он свёрнут в «Подробности для разработчика». Приложение под экраном спасения (шапка, вкладки) скрыто — его кнопки
   всё равно не работают */
function rescueScreen(msg) {
  bootSplashOff();
  try {
    const box = document.createElement('section');
    box.className = 'rescue'; box.setAttribute('role', 'alert');
    box.innerHTML = `<h1>${'Приложение не открылось'}</h1>
      <p>${'Что-то в сохранённых данных приложение не смогло прочитать.'} ${'Сохранённые данные на этом устройстве не стёрты. Сначала сохраните их в файл — потом откройте приложение без них и восстановите файл в разделе «Журнал» → «Восстановить из копии».'}</p>
      <div class="rescue-b"><button type="button" class="btn" data-rescue="save">${'Сохранить все данные в файл'}</button>
      <button type="button" class="btn btn-2" data-rescue="clean">${'Открыть без сохранённых данных'}</button></div>
      <details class="rescue-err" hidden><summary>${'Подробности для разработчика'}</summary><p></p></details>`;
    if (msg) { const d = box.querySelector('.rescue-err'); d.hidden = false; d.querySelector('p').textContent = msg; }
    const wrap = document.querySelector('.wrap'); if (wrap) { wrap.hidden = true; wrap.setAttribute('inert', ''); }
    box.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-rescue]'); if (!b) return;
      if (b.dataset.rescue === 'save') { rescueDownload('lazy-gym-rescue-' + keepLocalDay() + '.json'); return; }
      rescueClean();
      location.reload();
    });
    document.body.prepend(box);
    const f = box.querySelector('button'); if (f) f.focus();
  } catch (e) {}
}
