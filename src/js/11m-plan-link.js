/* ===================== ССЫЛКА НА ПЛАН И ТЕКСТ ПЛАНА =====================
   Решение владельца 15.11.2026 (решение 3; Кира 1, 2, 4; Марина 7): ссылка на план без сервера — план целиком в адресе
   ссылки, после «#plan=». Эта часть адреса остаётся в браузере и не уходит на сервер (ни GitHub Pages, ни Floot её не
   получают), поэтому сервер не нужен и ничего не хранит.
   · В ссылке — только план: упражнения с подходами, повторами, отдыхом, темпом, весом по плану и заметками, имя, цель,
     формат, уровень, мышцы, место с инвентарём и неделя цикла, «для кого» и «от кого», если их вписали. Ответов о здоровье,
     пульса, возраста, журнала и веса тела в ней нет: упражнения в ссылке — те, что видит отправитель, уже с заменами под его
     отметки (exportPlan, 11e-plan-files.js). Файл .json, наоборот, несёт и отметки. С 4.125 (Елена Н3; решение владельца
     09.12.2026) ссылка несёт отметки «Что беречь» автора — предложением: в окне «Автор плана отметил: … Отметить и у вас?»,
     само ничего не отмечается (linkOffer); «Здоровье» в ссылку не попадает (приватность) — окно напоминает его отметить.
   · Формат: «z» и base64url (буквы, цифры, «-» и «_» — без экранирования в мессенджерах) сжатого deflate-raw JSON файла плана
     без названий упражнений; где браузер не умеет сжимать (CompressionStream: Chrome 103+, Safari 16.4+, Firefox 113+),
     «j» и тот же JSON без сжатия. Читается тем же readPlanFile, что и файл, — те же проверки и пределы; распакованный
     текст — не больше предела файла плана (PLAN_FILE_MAX), ссылка — не длиннее PLAN_LINK_MAX знаков.
   · Открыли ссылку — то же окно, что у загрузки файла: что в плане, «Добавить в свои планы»; планы добавляются новыми,
     свои планы и журнал не меняются, свои отметки «Что беречь» действуют и в пришедшем плане (protectOn). Адрес сразу
     очищается от плана (перезагрузка не спросит снова). Самый первый запуск — сначала план, в его окне «Что беречь» и
     «Здоровье» (4.116, Кира 6, Елена 13; было: сначала вопросы); окно закрыли без плана — вопросы. Битая, обрезанная или
     чужая ссылка — понятное сообщение.
   · «Поделиться планом» над планом (4.116, решение владельца — вопрос 5) — текст плана и ссылка через меню «Поделиться»
     телефона, где его нет — копированием; «Выгрузить» → «Скопировать текст» и «Поделиться» — то же для своих планов. Текст
     целиком (или одна ссылка) вставляется в «Загрузить план» (readPlanAny). Тесты — tools/plan-link.test.js,
     tools/share-4116.test.js, в браузере — tools/ui-check.mjs. */
const SITE_URL = 'https://sakrett001-ai.github.io/Lazy-gym-planner/';
const PLAN_HASH = '#plan=', PLAN_LINK_MAX = 100000;
const LINK_BAD = 'Ссылка на план повреждена: возможно, её обрезали при пересылке. Попросите прислать её ещё раз — целиком или файлом.';
const LINK_NOT_PLAN = 'Эта ссылка — не план Lazy Gym Planner.';

/* ---------- base64url ---------- */
const B64U = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function b64uEncode(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = bytes[i] << 16 | (bytes[i + 1] || 0) << 8 | (bytes[i + 2] || 0), k = Math.min(3, bytes.length - i);
    out += B64U[n >> 18 & 63] + B64U[n >> 12 & 63] + (k > 1 ? B64U[n >> 6 & 63] : '') + (k > 2 ? B64U[n & 63] : '');
  }
  return out;
}
/* неверный знак или длина — null */
function b64uDecode(str) {
  if (typeof str !== 'string' || str.length % 4 === 1) return null;
  const out = new Uint8Array(Math.floor(str.length * 3 / 4));
  let j = 0;
  for (let i = 0; i < str.length; i += 4) {
    let n = 0, k = 0;
    for (; k < 4 && i + k < str.length; k++) { const v = B64U.indexOf(str[i + k]); if (v < 0) return null; n |= v << 18 - 6 * k; }
    out[j++] = n >> 16 & 255; if (k > 2) out[j++] = n >> 8 & 255; if (k > 3) out[j++] = n & 255;
  }
  return out.slice(0, j);
}

/* ---------- сжатие ---------- */
async function streamBytes(stream, max) {
  const rd = stream.getReader(), parts = []; let n = 0;
  for (;;) {
    const {done, value} = await rd.read(); if (done) break;
    n += value.length; if (n > max) { try { rd.cancel(); } catch (e) {} return {big:true}; }
    parts.push(value);
  }
  const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; }
  return {bytes:out};
}
async function deflateBytes(bytes) {
  const CS = globalThis.CompressionStream; if (typeof CS !== 'function' || typeof Blob !== 'function') return null;
  try { return (await streamBytes(new Blob([bytes]).stream().pipeThrough(new CS('deflate-raw')), Infinity)).bytes; } catch (e) { return null; }
}
async function inflateBytes(bytes, max) {
  const DS = globalThis.DecompressionStream; if (typeof DS !== 'function' || typeof Blob !== 'function') return {old:true};
  try { return await streamBytes(new Blob([bytes]).stream().pipeThrough(new DS('deflate-raw')), max); } catch (e) { return {bad:true}; }
}

/* ---------- плотная ссылка (4.118, Кира 8; решение владельца 7.4.116.1) ----------
   «y» и base64url сжатого JSON-массива: план тот же, что в «z», но по местам, без названий полей. Коды цели, формата, уровня —
   номерами, мышцы и инвентарь места — битовой маской по замороженным спискам (DENSE_*: порядок не меняется, новое — только
   в конец; код не из списка идёт строкой), имя плана и места не пишется, если есть ключ имени (получатель берёт имя по ключу на
   своём языке — cleanPlan, cleanPlaceIn). Типичный план на день — примерно втрое короче «z» (tools/plan-link-dense.test.js).
   Читается в обычный файл плана (denseToFile) и дальше — тем же readPlanFile: те же проверки и пределы. Личных данных в нём
   нет, как и в «z»: отметок «Что беречь», здоровья, журнала — нет и в самом плане ссылки (exportPlan, opts.link).
   Старые ссылки «z» и «j» читаются как раньше. */
/* 4.125: версия 2 — в конце массива отметки «Что беречь» автора (предложение получателю); ссылка без них пишется версией 1, как
   раньше: её прежние версии приложения читают без предупреждения, а версию 2 — с предупреждением «то, что эта версия не знает,
   будет пропущено» (отметки) */
const DENSE_V = 2;
const DENSE_GOALS = ['strength', 'mass', 'cut', 'gentle'], DENSE_FORMATS = ['classic', 'superset', 'circuit', 'static'], DENSE_LEVELS = ['beg', 'mid', 'adv'];
const DENSE_GROUPS = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs', 'glutes', 'quads', 'adductors', 'hams', 'calves', 'cardio'];
const DENSE_EQUIP = ['db', 'bb', 'kb', 'band', 'abwheel', 'bench', 'incline', 'decline', 'abbench', 'preacher', 'pullup', 'dipbars', 'captain', 'cable', 'smith',
  'legpress', 'legext', 'legcurl', 'pecdeck', 'hyper', 'hack', 'chestpress', 'shoulderpress', 'leverrow', 'tbar', 'gravitron', 'abductor', 'calfseat', 'calfstand',
  'treadmill', 'bike', 'rower', 'elliptical', 'stairs'];
/* хвостовые пустые места массива — долой */
const denseTrim = a => { while (a.length && a[a.length - 1] == null) a.pop(); return a; };
const denseCode = (list, v) => { const i = list.indexOf(v); return i >= 0 ? i : v == null ? null : v; };
const denseWord = (list, v) => Number.isInteger(v) ? list[v] : typeof v === 'string' ? v : undefined;
/* список кодов → маска (число до 2^53) и коды не из списка строками: [маска, 'новое', …] или одна маска */
function denseMask(ids, list) {
  let m = 0; const rest = [];
  for (const id of Array.isArray(ids) ? ids : []) { const i = list.indexOf(id); if (i >= 0) { if (!(Math.floor(m / 2 ** i) % 2)) m += 2 ** i; } else if (typeof id === 'string') rest.push(id); }
  return rest.length ? [m, ...rest] : m;
}
function denseUnmask(v, list) {
  const [m, ...rest] = Array.isArray(v) ? v : [v];
  if (!Number.isSafeInteger(m) || m < 0) return [];
  return list.filter((id, i) => Math.floor(m / 2 ** i) % 2).concat(rest.filter(x => typeof x === 'string'));
}
/* файл плана (planFileObject с link) → плотный массив */
function denseFromFile(o) {
  const place = p => p ? denseTrim([p.auto ? null : p.name, p.auto || null, denseMask(p.equip, DENSE_EQUIP), p.dw || null]) : null;
  /* 4.127: девятое место — единица веса, если он вписан в фунтах ('lb'); прежние версии его пропускают */
  const item = it => denseTrim([it.id, it.sets ?? null, it.rest ?? null, it.reps ?? null, it.tempo || null, it.kg ?? null, it.note || null, it.ss === false ? 0 : null, it.kg != null && it.ku === 'lb' ? 'lb' : null]);
  const offer = o.offer && Array.isArray(o.offer.protect) && o.offer.protect.length ? o.offer.protect.slice() : null;
  return denseTrim([offer ? 2 : 1, (o.plans || []).map(p => denseTrim([(p.items || []).map(item), p.auto ? null : p.name, p.auto || null, denseCode(DENSE_GOALS, p.goal), denseCode(DENSE_FORMATS, p.format),
    denseCode(DENSE_LEVELS, p.level), p.groups ? denseMask(p.groups, DENSE_GROUPS) : null, place(p.place), p.week || null, p.group || null, p.gauto || null, p.for || null, p.note || null])), o.from || null, offer]);
}
/* плотный массив → файл плана (как его пишет planFileObject); не массив — null */
function denseToFile(a) {
  if (!Array.isArray(a) || !Number.isInteger(a[0]) || !Array.isArray(a[1])) return null;
  const str = v => typeof v === 'string' ? v : undefined, put = (o, k, v) => { if (v !== undefined && v !== null) o[k] = v; return o; };
  const plans = a[1].filter(Array.isArray).map(p => {
    const o = {};
    put(o, 'name', str(p[1])); put(o, 'auto', str(p[2]));
    if (o.name === undefined && !o.auto) o.name = '';
    put(o, 'goal', denseWord(DENSE_GOALS, p[3])); put(o, 'format', denseWord(DENSE_FORMATS, p[4])); put(o, 'level', denseWord(DENSE_LEVELS, p[5]));
    if (p[6] != null) o.groups = denseUnmask(p[6], DENSE_GROUPS);
    if (Array.isArray(p[7])) { const q = p[7], pl = {}; put(pl, 'name', str(q[0])); put(pl, 'auto', str(q[1])); if (pl.name === undefined) pl.name = ''; pl.equip = denseUnmask(q[2], DENSE_EQUIP); if (q[3] && typeof q[3] === 'object') pl.dw = q[3]; o.place = pl; }
    put(o, 'week', Number.isInteger(p[8]) ? p[8] : undefined); put(o, 'group', str(p[9])); put(o, 'gauto', str(p[10])); put(o, 'for', str(p[11])); put(o, 'note', str(p[12]));
    o.items = (Array.isArray(p[0]) ? p[0] : []).filter(Array.isArray).map(it => {
      const x = {id:String(it[0] ?? '')};
      put(x, 'sets', it[1]); put(x, 'rest', it[2]); put(x, 'reps', it[3]); put(x, 'tempo', it[4]); put(x, 'kg', it[5]); put(x, 'note', it[6]); if (it[7] === 0) x.ss = false; if (it[8] === 'lb' || it[8] === 'kg') x.ku = it[8];
      return x;
    });
    return o;
  });
  const o = {format:PLAN_FILE, version:a[0] > DENSE_V ? PLAN_FILE_V + 1 : PLAN_FILE_V};
  if (typeof a[2] === 'string') o.from = a[2];
  o.plans = plans;
  if (Array.isArray(a[3])) { const pr = a[3].filter(x => typeof x === 'string'); if (pr.length) o.offer = {protect:pr}; }
  return o;
}

/* ---------- ссылка ---------- */
async function planLinkEncode(obj) {
  const dense = new TextEncoder().encode(JSON.stringify(denseFromFile(obj))), z = await deflateBytes(dense);
  /* сжатия нет (старый браузер) — прежний «j»: его читают и прежние версии приложения */
  return z ? 'y' + b64uEncode(z) : 'j' + b64uEncode(new TextEncoder().encode(JSON.stringify(obj)));
}
/* 4.127 (Ксения Н5): знаки, прилипшие к концу ссылки, — «)», «…», «...», «.», «,», кавычки, пробел. Мессенджер или человек
   пишет ссылку в скобках или с многоточием, и в адрес попадает «)» или «%E2%80%A6» («…»). В коде плана бывают только буквы
   латиницы, цифры, «-» и «_», поэтому всё прочее в самом конце отбрасывается. Внутри кода ничего не трогается: обрезанная,
   испорченная или с заменённым знаком ссылка по-прежнему «повреждена» (проверка — та же, readPlanLink) */
function planCodeClean(raw) {
  let s = typeof raw === 'string' ? raw : '';
  try { s = decodeURIComponent(s); } catch (e) { s = s.replace(/(%[0-9A-Fa-f]{0,2})+$/, ''); }
  return s.replace(/[^A-Za-z0-9_-]+$/, '');
}
/* код после «#plan=» → результат readPlanFile или {error} */
async function readPlanLink(code) {
  code = planCodeClean(code);
  if (typeof code !== 'string' || !code) return {error:LINK_BAD};
  if (code.length > PLAN_LINK_MAX) return {error:'Ссылка слишком длинная для плана.'};
  const kind = code[0];
  if (kind !== 'z' && kind !== 'j' && kind !== 'y') return {error:'Эта ссылка — не план Lazy Gym Planner или сделана в более новой версии приложения. Обновите приложение.'};
  const bytes = b64uDecode(code.slice(1)); if (!bytes || !bytes.length) return {error:LINK_BAD};
  let raw = bytes;
  if (kind === 'z' || kind === 'y') {
    const r = await inflateBytes(bytes, PLAN_FILE_MAX);
    if (r.old) return {error:'Этот браузер не открывает сжатые ссылки на план. Обновите браузер — или попросите прислать план файлом.'};
    if (r.big) return {error:'Ссылка слишком длинная для плана.'};
    if (!r.bytes) return {error:LINK_BAD};
    raw = r.bytes;
  }
  let text = '', o = null;
  try { text = new TextDecoder('utf-8', {fatal:true}).decode(raw); o = JSON.parse(text); } catch (e) { return {error:LINK_BAD}; }
  /* плотная: массив → обычный файл плана, дальше — те же проверки */
  if (kind === 'y') { o = denseToFile(o); if (!o) return {error:LINK_BAD}; text = JSON.stringify(o); if (text.length > PLAN_FILE_MAX) return {error:'Ссылка слишком длинная для плана.'}; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return {error:LINK_NOT_PLAN};
  const r = readPlanFile(text);
  if (r.error) return {error:/резервная копия/.test(r.error) ? r.error : /нет планов/.test(r.error) ? 'В ссылке нет планов.' : LINK_NOT_PLAN};
  linkUnits(r.plans);
  return {...r, fromLink:true};
}
/* 4.127 (Руслан Н2): вес, вписанный в фунтах, у получателя в килограммах был «102,06 / 142,88 кг» — ссылка не несла единицу.
   С 4.127 она её несёт (ku: 'lb', exportItem и плотная ссылка — denseFromFile), и получатель видит вес ближайшим настоящим шагом
   снаряда (13-log.js: hereKg) — 102,5 / 142,5 кг; 100 кг у того, кто в фунтах, — 220. Ссылки прежних версий единицы не несут: вес
   в них — перевод фунтов в килограммы, в плане — до тысячных кг (cleanKg). Такой вес узнаётся по числу: в фунтах он кратен 0,25
   (с точностью до округления до 0,001 кг — 0,0015 фунта), а в кг хоть один вес упражнения не кратен 0,05 (вписанные в кг — 12,5, 102,5, 2,25: из весов
   через 0,05 кг до 500 кг этому не отвечает ни один; 225 фунтов — 102,058 кг). Такой вес у получателя — вписанный в фунтах */
const lbNear = v => v > 0 && Math.abs(v / LB_KG * 4 - Math.round(v / LB_KG * 4)) <= 0.006, kgGrid = v => Math.round(v * 1000) % 50 === 0;
function linkUnits(plans) {
  for (const p of plans || []) for (const it of p.items || []) { const l = it.kg && !it.ku ? [].concat(it.kg) : []; if (l.length && l.every(lbNear) && !l.every(kgGrid)) it.ku = 'lb'; }
}
/* Адрес страницы, на которую ведёт ссылка: сайт, на котором человек сейчас (GitHub Pages и его сборка — своя страница;
   Floot — его страница: приложение там в окне srcdoc с тем же адресом сайта), а для офлайн-файла и встроенных копий —
   сайт на GitHub Pages; английская версия — её папка */
function linkBase() {
  const site = SITE_URL + (typeof window !== 'undefined' && window.PODHOD_LANG === 'en' ? 'en/' : '');
  const web = loc => { try { return loc && /^https?:$/.test(loc.protocol) && loc.host ? loc.origin + loc.pathname.replace(/index\.html$/, '') : null; } catch (e) { return null; } };
  if (typeof window === 'undefined' || typeof location === 'undefined') return site;
  /* страница сайта (PWA) — у неё есть манифест; у офлайн-файла и документа Floot его нет (в их коде не должно быть и
     упоминания списка языков: tools/build-floot-release.mjs) */
  if (document.querySelector && document.querySelector('link[rel="manifest"]')) return web(location) || site;
  try { if (window.parent && window.parent !== window && location.protocol === 'about:') return web(window.parent.location) || site; } catch (e) {}
  return site;
}
const LINK_CACHE = new Map();
async function planLinkUrl(obj) {
  const key = JSON.stringify(obj);
  if (!LINK_CACHE.has(key)) { if (LINK_CACHE.size > 20) LINK_CACHE.clear(); LINK_CACHE.set(key, await planLinkEncode(obj)); }
  return linkBase() + PLAN_HASH + LINK_CACHE.get(key);
}
const linkLine = url => `${'Открыть план в Lazy Gym Planner'}: ${url}`;

/* ---------- план, как его видно ---------- */
/* fn(p) над своим планом c, собранным с его целью, форматом, уровнем, мышцами, местом и отметками (как если бы его открыли);
   открытый сейчас — без пересборки. Параметры, план и место после — прежние */
/* fresh — собрать заново и открытый (календарь: другая неделя цикла того же плана, 16-ics.js) */
function withPlanView(c, fn, fresh = false) {
  if (!fresh && S.mode === 'custom' && customOf() === c && plan && plan.custom) return fn(plan);
  const keys = ['mode', 'custom', 'goal', 'format', 'level', 'groups', 'place', 'equip', 'adapt', 'gen'];
  const keep = Object.fromEntries(keys.map(k => [k, S[k]])), keepPlan = plan;
  try {
    S.gen = {...S.gen};
    if (S.mode !== 'custom') for (const k of PLAN_ALL) S.gen[k] = planVal(S[k]);
    S.mode = 'custom'; S.custom = c.id; loadPlanSettings();
    plan = buildPlan({});
    return fn(plan);
  } finally { Object.assign(S, keep); plan = keepPlan; }
}
/* упражнения своего плана, как их видно в p: с заменами (бережный режим, инвентарь места), без не вошедших; дозировка,
   вес, заметка и пара — от упражнения плана на этом месте */
function viewItems(c, p) {
  if (!p || !p.items) return [];
  return p.blocks.flatMap(b => b.items).map(it => { const o = {...(c.items[it.slot] || {}), id:it.ex.id}; delete o.all; return o; });
}
/* свои планы → читаемый текст, ссылка и текст со ссылкой */
async function plansShareText(plans, from) {
  const views = plans.map(c => withPlanView(c, p => ({lines:customPlanText(c, p), items:viewItems(c, p)})));
  const url = await planLinkUrl(planFileObject(plans, from, {link:true, items:views.map(v => v.items), offer:protectNorm(plans.flatMap(planProtect))}));
  const body = views.map(v => v.lines.join('\n')).join('\n\n');
  return {body, url, text:body + '\n\n' + linkLine(url)};
}
/* то, что открыто: свой план — он сам; тренировка и неделя — как при «Сохранить как свой план» (frozenPlans) */
/* отметки «Что беречь», под которые собран план, — предложением получателю (4.125) */
function currentLinkObject() {
  const offer = protectOn(S);
  if (S.mode === 'custom') { const c = customOf(); return planFileObject([c], c.from || S.author || '', {link:true, items:[viewItems(c, plan)], offer}); }
  return planFileObject(frozenPlans([]), S.author || '', {link:true, offer});
}

/* ---------- копирование ---------- */
/* Текст готовится не сразу (ссылка сжимается асинхронно): ClipboardItem с обещанием — так браузер (Safari) принимает запись,
   готовую после ожидания, в рамках того же нажатия; иначе — writeText по готовности. true — скопировано, иначе — текст */
async function clipText(made) {
  const cb = typeof navigator !== 'undefined' && navigator.clipboard;
  if (cb && typeof ClipboardItem === 'function' && typeof cb.write === 'function') {
    try { await cb.write([new ClipboardItem({'text/plain':made.then(t => new Blob([t], {type:'text/plain'}))})]); return true; } catch (e) {}
  }
  const text = await made;
  try { await cb.writeText(text); return true; } catch (e) { return text; }
}
function clipFallback(msg, text) {
  msg.innerHTML = 'Скопировать автоматически не удалось. Выделите текст:<textarea readonly rows="6"></textarea>';
  const ta = msg.querySelector('textarea'); ta.value = text; ta.focus(); ta.select();
}
/* копирование текста плана со ссылкой — «Поделиться планом» там, где нет меню «Поделиться» (компьютер) */
async function planCopy() {
  const msg = $('#copy-msg'); if (!plan && !prog) return;
  /* и QR-код той же ссылки — навести камеру телефона (4.118, Кира 8; 14d-qr.js) */
  let link = '';
  const text = planText(), r = await clipText(planLinkUrl(currentLinkObject()).then(url => { link = url; return text + '\n\n' + linkLine(url); }));
  if (r === true) msg.textContent = 'Скопировано: текст плана и ссылка на него. По ссылке план откроется сразу — можно вставить в заметки или мессенджер.';
  else clipFallback(msg, r);
  if (typeof qrShow === 'function') qrShow($('#plan-qr'), link);
}
/* «Поделиться планом» над планом: меню «Поделиться» телефона — текст плана и ссылка; нет меню — копирование (planCopy).
   Отказ меню (не отмена человеком) — тоже копирование. Ссылка сжимается асинхронно: её начинают готовить при касании
   кнопки (pointerdown — раньше click), чтобы меню открылось сразу после нажатия — Safari иначе его не открывает */
const canSharePlan = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function';
let shareWarm = null;
function planShareWarm() {
  if (!canSharePlan() || (!plan && !prog)) return null;
  const obj = currentLinkObject(), key = JSON.stringify(obj);
  if (!shareWarm || shareWarm.key !== key) shareWarm = {key, url:planLinkUrl(obj)};
  return shareWarm;
}
/* 4.127 (Кира Н1, «мешает»): на телефоне с меню «Поделиться» QR-кода плана не было — ни после отправки, ни после отмены; на
   компьютере код появляется под кнопкой сразу после копирования. Теперь одинаково: меню закрылось (отправили или отменили) —
   под кнопкой QR-код той же ссылки с той же подписью «Наведите камеру телефона на код…»: его показывают с экрана на встрече или
   снимают экран для историй. Новой кнопки нет */
async function planShare() {
  const msg = $('#copy-msg'); if (!plan && !prog) return;
  if (!canSharePlan()) return planCopy();
  const w = planShareWarm(), text = planText();
  const title = S.mode === 'program' && prog ? SPLITS[prog.split].name : titleFor();
  let url = '';
  try {
    url = await w.url;
    await navigator.share({title, text, url});
    if (msg) msg.textContent = '';
  } catch (e) {
    if (!(e && e.name === 'AbortError')) return planCopy();
    if (msg) msg.textContent = 'Отправка отменена.';
  }
  planQrAfterShare($('#plan-qr'), url);
}
function planQrAfterShare(el, url) {
  if (!url || !el || typeof qrShow !== 'function') return;
  qrShow(el, url);
  try { if (!el.hidden && el.scrollIntoView) el.scrollIntoView({block:'nearest', behavior:typeof reduceMotion !== 'undefined' && reduceMotion ? 'auto' : 'smooth'}); } catch (e) {}
}
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('pointerdown', e => { if (e.target && e.target.closest && e.target.closest('#plan-share')) planShareWarm(); }, true);

/* ---------- вставленный текст: файл .json, текст со ссылкой или одна ссылка ---------- */
/* file — текст выбранного файла, а не вставленный (4.119, Ксения 4: про файл с обычным текстом говорилось «В тексте нет
   ссылки на план. Скопируйте план заново…»): ссылка в файле читается так же, а нет её — сказано про файл */
async function readPlanAny(text, {file = false} = {}) {
  const t = typeof text === 'string' ? text.trim() : '';
  if (!t || t[0] === '{' || t[0] === '[') return readPlanFile(text);
  const m = t.match(/#plan=([A-Za-z0-9_-]+)/);
  if (m) return readPlanLink(m[1]);
  if (file) return {error:'Это не файл плана: в нём нет ни плана, ни ссылки на план. Выберите файл .json, который выгрузили из Lazy Gym Planner («Выгрузить» → «Сохранить файл»).'};
  return {error:'В тексте нет ссылки на план. Скопируйте план заново («Поделиться планом» или «Выгрузить» → «Скопировать текст»): в конце текста будет ссылка. Или выберите файл .json.'};
}

/* ---------- окно плана по ссылке и из файла (4.116) ----------
   Помощники для окна загрузки (11e-plan-files.js: planInHtml):
   · первый запуск по ссылке (Кира 6: подписчик сначала попадал в анкету) — окно плана сразу, а в нём «Что беречь» и
     «Здоровье» теми же двумя кнопками, что на четвёртом шаге вопросов (Елена 13: чужой план открывался без вопроса о суставах,
     а окно говорило «Ваши отметки действуют», хотя отметок не было). Добавил план — вопросы не нужны (firstRunFromLink,
     11k-first-run.js); закрыл окно — вопросы, отметки из окна остаются;
   · тот же план уже есть (Кира 11, Ксения 15: та же ссылка или файл второй раз давали «План (2)», «План (3)») — сказано, какой,
     флажок снят, кнопка открывает свой; добавить ещё раз — отметить флажок;
   · веса по плану — в списке упражнений (Руслан 20);
   · ссылка повреждена — только сообщение, без «Вам прислали план…» (Кира 12). */
const planInFirst = () => typeof FIRST_RUN !== 'undefined' && FIRST_RUN && typeof FR !== 'undefined' && !FR.done;
const PI_FOLD = {};
function planInHint(r, link) {
  if (link && r && r.error) return '';
  if (!link) return 'Выберите файл .json, который выгрузили из Lazy Gym Planner, — свой или от тренера, или вставьте текст плана со ссылкой. Планы добавятся к вашим, ничего не перезапишется.';
  if (planInFirst()) return 'Вам прислали план. Добавьте его — и можно начинать тренировку. Если что-то болит или врач ограничил нагрузку, отметьте ниже: упражнения, которые это нагружают, заменятся.';
  return 'Вам прислали план. Он добавится к вашим планам: ваши планы и журнал не изменятся.' + (ensureProtect(S).length ? ' ' + 'Ваши отметки «Что беречь» действуют и в нём.' : '');
}
/* отметки «Что беречь» из окна первого запуска — для пометки «нужна замена» (planInSwap) */
function planInMarks() { return planInFirst() ? (FR.A.protect || []) : []; }
/* 4.125 (Елена Н3 — «опасно»): врач собирает безопасный план, а у пациента по ссылке «Что беречь — Ничего не отмечено», и первая же
   «Заменить» или «Другой вариант» выходит за ограничения. Ссылка несёт отметки автора (r.offer); в окне — «Автор плана отметил: …
   Отметить и у вас?» с двумя кнопками, само не отмечается (решение владельца 09.12.2026). Предлагается то, чего у получателя ещё нет.
   «Здоровье» не передаётся — окно напоминает его отметить */
const offerHave = () => protectNorm(planInFirst() ? (FR.A.protect || []) : ensureProtect(S));
function linkOffer(r = planIn) { if (!r || !r.offer || !r.offer.length) return []; const have = new Set(offerHave()); return protectNorm(r.offer).filter(id => !have.has(id)); }
const offerNames = list => protectShown(list).map(p => lowFirst(p.name)).join(', ');
function planInOfferHtml(r) {
  const miss = linkOffer(r), done = r.offerDone || '';
  if (!miss.length && !done) return '';
  const q = miss.length && !done ? `<p id="pi-offer-q">${esc('Автор плана отметил в «Что беречь»: {list}. Отметить и у вас?'.replace('{list}', offerNames(miss)))}</p>
    <div class="goal-ask-b"><button type="button" class="btn btn-2" data-pi-offer="yes" aria-describedby="pi-offer-q">${'Да, отметить у меня'}</button><button type="button" class="btn btn-2" data-pi-offer="no" aria-describedby="pi-offer-q">${'Нет'}</button></div>` : '';
  return `<div class="goal-ask pi-offer" id="pi-offer">${q}<p class="p-hint" id="pi-offer-msg" role="status">${esc(done)}</p></div>`;
}
function planInHealthNote(r) {
  if (!r || !(r.link || r.fromLink) || (planInFirst() ? (FR.A.health || []).length : ensureHealth(S).length)) return '';
  return `<p class="gear-hint pi-health">${planInFirst() ? 'Если есть ограничения по здоровью — отметьте «Здоровье» ниже.' : 'Если есть ограничения по здоровью — отметьте «Здоровье» в параметрах.'}</p>`;
}
function planInMarksHtml(r) {
  if (!r || !r.plans) return '';
  return planInOfferHtml(r) + planInHealthNote(r) + (planInFirst() ? `<div class="pi-marks">${frMarksHtml(FR.A, PI_FOLD, planInGoalNames(r))}</div>` : '');
}
/* ответ на предложение: «Да» — отметки у получателя (первый запуск — в ответах вопросов, иначе — в параметрах), «Нет» — ничего */
function planInOfferAnswer(yes) {
  const r = planIn, miss = linkOffer(r), d = document.querySelector('#plan-in'); if (!r || !d) return;
  const first = planInFirst();
  if (yes && miss.length) {
    if (first) FR.A.protect = protectNorm((FR.A.protect || []).concat(miss));
    else { S.protect = protectNorm(ensureProtect(S).concat(miss)); saveSettings(); if (typeof regen === 'function') regen(); }
    r.offerDone = (first ? 'Отмечено: {list} — ниже, в «Что беречь?».' : 'Отмечено у вас: {list}. Снять можно в параметрах, «Беречь суставы».').replace('{list}', offerNames(miss));
  } else r.offerDone = first ? 'Не отмечено — отметить можно ниже, в «Что беречь?».' : 'Не отмечено — отметить можно в параметрах, «Беречь суставы».';
  /* блок предложения — строкой ответа; отметки первого запуска и пометки «нужна замена» — заново */
  const box = d.querySelector('#pi-offer'); if (box) { box.querySelector('#pi-offer-q')?.remove(); box.querySelector('.goal-ask-b')?.remove(); box.querySelector('#pi-offer-msg').textContent = r.offerDone; }
  const marks = d.querySelector('.pi-marks'); if (marks && first) marks.innerHTML = frMarksHtml(FR.A, PI_FOLD, planInGoalNames(r));
  d.querySelectorAll('.pi-row').forEach(row => { const b = row.querySelector('[data-pi]'), ol = row.querySelector('.pi-items ol'); if (b && ol) ol.innerHTML = planInItems(r.plans[+b.dataset.pi]); });
  const add = d.querySelector('#pi-add'); if (add) add.focus();
}
/* цели присланных планов, которые не «Бережно», — «Масса», «Сила» (4.119: строка под отметками говорит правду) */
function planInGoalNames(r = planIn) { return r && r.plans ? [...new Set(r.plans.map(p => p.goal).filter(g => g && g !== 'gentle' && GOALS[g]))].map(g => `«${GOALS[g].name}»`).join(', ') : ''; }
/* тот же план: упражнения с дозировкой, весом, темпом и заметками, цель, формат, уровень, неделя, программа, мышцы — имя и
   место не в счёт (имя у второго получило бы «(2)», место подбирается то же) */
/* 4.126: у своих планов программы неделя цикла растёт (11n-week-days.js: cpCycSync) — в счёт идёт неделя, с которой план пришёл
   (c.cyc.w), иначе та же ссылка, открытая снова через неделю, добавила бы программу второй раз */
function planKey(c) {
  return JSON.stringify([(c.items || []).map(cleanCustomItem).filter(Boolean), ...PLAN_KEYS.map(k => c[k] || ''), (c.cyc && c.cyc.w) || c.week || 0, c.group || '', (c.groups || []).slice().sort().join()]);
}
function planHave(p) { if (!p || p.all) return null; const k = planKey(p); return S.customs.find(c => c.items.length && planKey(c) === k) || null; }
function planInHaveHtml(have) { return have ? `<small class="pi-have">${esc('Такой план у вас уже есть: «{name}»'.replace('{name}', have.name))}</small>` : ''; }
/* кнопка окна: ничего не отмечено, а такой план уже есть — она открывает свой. live — по флажкам в окне, иначе — как окно
   откроется (флажки сняты у тех, что уже есть) */
function planInAddLabel(r = planIn, live = false) {
  const checked = live ? [...document.querySelectorAll('#plan-in [data-pi]')].some(x => x.checked) : r.plans.some(p => !planHave(p));
  return !checked && r.plans.some(planHave) ? 'Открыть мой план' : 'Добавить в свои планы';
}
/* вес по плану в списке упражнений: «· 100 кг», по подходам — «· 80 / 90 / 100 кг»; в единице человека (hereKg) */
function planInKgText(it) {
  if (!it.kg || !it.kg.length) return '';
  const ex = EXI[it.id], list = it.kg.map(v => typeof hereKg === 'function' ? hereKg(v, it.ku || 'kg', {ex}) : v);
  return ` · ${withW(planKgText(list))}`;
}
/* окно закрыто без «Добавить» в первый запуск — вопросы; отметки, сделанные в окне, остаются в ответах */
function planInClosed() {
  /* блок отметок закрытого окна — убрать: те же id у четвёртого шага вопросов */
  const marks = document.querySelector('#plan-in .pi-marks'); if (marks) marks.remove();
  /* 4.127 (Кира Н7): окно ссылки закрыли, не добавив план, — план не теряется: строка над планом (planLaterHtml) */
  if (planIn && planIn.link && planIn.code && planIn.plans && planIn.plans.length) planLaterSet({code:planIn.code, r:planIn});
  if (!planInFirst()) return;
  const m = {protect:(FR.A.protect || []).slice(), health:(FR.A.health || []).slice()};
  if (openFirstRun()) { if (m.protect.length) FR.A.protect = m.protect; if (m.health.length) FR.A.health = m.health; frDraftSave(); }
}
/* в окне: «Что беречь» и «Здоровье» первого запуска — пометки «нужна замена» пересчитываются; флажки планов — подпись кнопки */
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('click', e => {
    const t = e.target && e.target.closest ? e.target.closest('button') : null;
    if (t && t.dataset.piOffer && t.closest('#plan-in') && planIn) planInOfferAnswer(t.dataset.piOffer === 'yes');
  });
  document.addEventListener('click', e => {
    const t = e.target && e.target.closest ? e.target.closest('button') : null, d = t && t.closest('#plan-in');
    if (!d || !planIn || !planIn.plans || !planInFirst() || !frMarksTap(t, FR.A, PI_FOLD, d) || !t.dataset.frProtect) return;
    d.querySelectorAll('.pi-row').forEach(row => { const b = row.querySelector('[data-pi]'), ol = row.querySelector('.pi-items ol'); if (b && ol) ol.innerHTML = planInItems(planIn.plans[+b.dataset.pi]); });
  });
  document.addEventListener('change', e => {
    if (!e.target || !e.target.matches || !e.target.matches('#plan-in [data-pi]') || !planIn || !planIn.plans) return;
    const b = document.querySelector('#pi-add'); if (b) b.textContent = planInAddLabel(planIn, true);
  });
}
/* открыта ссылка на план (синхронно, до чтения): в первый запуск окно плана — вместо вопросов (99-boot.js) */
function planHashPeek() {
  const has = w => { try { return String(w.location.hash || '').startsWith(PLAN_HASH); } catch (e) { return false; } };
  if (typeof window === 'undefined') return false;
  if (has(window)) return true;
  try { return !!(window.parent && window.parent !== window && location.protocol === 'about:' && has(window.parent)); } catch (e) { return false; }
}

/* ---------- открыли ссылку ---------- */
/* код плана из адреса (или из адреса страницы Floot вокруг окна приложения); адрес — без плана */
function planHashTake() {
  const grab = w => { try { const h = w.location.hash || ''; return h.startsWith(PLAN_HASH) ? h.slice(PLAN_HASH.length) : null; } catch (e) { return null; } };
  let w = typeof window !== 'undefined' ? window : null, code = w ? grab(w) : null;
  if (code == null && w) try { if (w.parent && w.parent !== w && location.protocol === 'about:') { code = grab(w.parent); if (code != null) w = w.parent; } } catch (e) {}
  if (code == null) return null;
  try { w.history.replaceState(w.history.state, '', w.location.pathname + w.location.search); } catch (e) {}
  return planCodeClean(code);
}
let planLinkPending = null;
async function planHashOpen() {
  const code = planHashTake(); if (code == null) return false;
  const r = await readPlanLink(code);
  /* новая ссылка — прежняя строка «План по ссылке … не добавлен» не нужна: закроют и эту — строка будет про неё */
  planLaterSet(null);
  planLinkPending = {...r, link:true, ...(r.plans ? {code} : {})};
  /* первый запуск: вопросы первыми (11k-first-run.js: frFinish покажет план) */
  if (typeof FIRST_RUN !== 'undefined' && FIRST_RUN && typeof FR !== 'undefined' && !FR.done && document.documentElement.classList.contains('first-run')) { if (typeof frRender === 'function') frRender(false); return true; }
  planLinkShow();
  return true;
}
function planLinkShow() { const r = planLinkPending; planLinkPending = null; if (r) openPlanIn(r); }
/* строка в первом шаге вопросов: план по ссылке откроется после них */
function planLinkNote() {
  const r = planLinkPending; if (!r || !r.plans || !r.plans.length) return '';
  return 'После вопросов откроется план, который вам прислали: «{name}».'.replace('{name}', r.plans[0].name);
}
if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('hashchange', () => { if (String(location.hash).startsWith(PLAN_HASH)) planHashOpen(); });

/* ---------- 4.127: окно «План по ссылке» (Кира Н6, Н7, Н9, Н10) ---------- */
/* Упражнения всех присланных планов с тем же местом: место выбирается одно на всю программу (placeForIn) */
function pinItems(p, plans) {
  const k = JSON.stringify(p.placeIn || null), list = (Array.isArray(plans) ? plans : []).filter(q => q && JSON.stringify(q.placeIn || null) === k).flatMap(q => q.items || []);
  return list.length ? list : (p.items || []);
}
/* Своё место с тем же именем (или ключом имени: «Дом» — «Home»), в котором план выглядит так же, как в месте плана: в нём есть
   весь инвентарь места плана (и наборы гантелей и гирь, если они в плане есть), а у каждого упражнения — тот же снаряд, та же
   доступность и те же необязательные снаряды. Тогда план открывается в нём, нового места нет (Кира Н10: «Дом (2)» у подписчицы
   с чистым телефоном: её «Дом» по умолчанию — гантели, лента и ролик, план — «Дом» только с гантелями, упражнения те же). Иначе
   null — как раньше, новое место */
function planSamePlace(pin, items) {
  if (!pin || !Array.isArray(pin.equip) || !Array.isArray(items) || !items.length) return null;
  const Ep = effEquip(pin.equip), dw = JSON.stringify(pin.dw || null);
  const look = (ex, E) => JSON.stringify([available(ex, E), chosenEquip(ex, E), (ex.opt || []).filter(id => E.has(id))]);
  return S.places.find(p => (p.name === pin.name || (!!pin.auto && p.auto === pin.auto)) && pin.equip.every(id => p.equip.includes(id))
    && (!pin.dw || JSON.stringify(placeFile(p).dw || null) === dw)
    && items.every(it => { const ex = it && EXI[it.id]; return !ex || look(ex, effEquip(p.equip)) === look(ex, Ep); })) || null;
}
/* время удержания или дистанция упражнения, как её покажет план (цель и уровень плана); у остальных — '' */
function planInTime(ex, p, E) {
  if (!ex || !ex.kind) return '';
  try {
    const rx = withPlanSettings(p, () => prescribe(ex, null, E)), t = rx && rx.reps != null ? String(rx.reps) + (rx.unit ? ' ' + rx.unit : '') : '';
    return ex.kind === 'dist' && typeof distDose === 'function' ? distDose(t) : t;
  } catch (e) { return ''; }
}
/* заметка автора (Кира Н9: «Разминка обязательно!» подписчица видела только после «Добавить»): одна на все планы — над
   списком; у планов разные — в строке своего плана */
function planInNoteCommon(r) {
  const ps = r && r.plans || [], n = ps[0] && ps[0].note;
  return n && ps.every(p => p.note === n) ? n : '';
}
function planInNoteHtml(r) { const n = planInNoteCommon(r); return n ? `<p class="c-note pi-note"><b>${'Заметка'}:</b> ${esc(n)}</p>` : ''; }
function planInRowNoteHtml(p, r) { return p.note && !planInNoteCommon(r) ? `<small class="pi-row-note">${'Заметка'}: ${esc(p.note)}</small>` : ''; }

/* «Закрыть» не теряет план (Кира Н7: «подписчицы закрывают незнакомое окно, а потом пишут, что ссылка не работает»). Окно ссылки
   закрыли, не добавив план, — над планом строка «Вам прислали план «…» — он ещё не добавлен. Посмотреть · Не нужно»: «Посмотреть»
   открывает то же окно, «Не нужно» убирает строку. Строка живёт, пока открыта вкладка (и после её обновления: код ссылки — в
   sessionStorage этой вкладки), пока план не добавлен и пока не открыли другую ссылку. Новых экранов нет */
const PLAN_LATER_KEY = 'podhod.planLater.v1';
let planLater = null, planLaterGen = 0;
function planLaterName(r) {
  const ps = r && r.plans || [], groups = [...new Set(ps.map(p => p.group || ''))];
  return ps.length > 1 && groups.length === 1 && groups[0] ? groups[0] : ps[0] ? ps[0].name : '';
}
function planLaterHtml() {
  if (!planLater) return '';
  return `<p class="pl-later" id="pl-later"><span>${esc('Вам прислали план «{name}» — он ещё не добавлен.'.replace('{name}', planLaterName(planLater.r)))}</span>`
    + `<button type="button" class="fr-again" data-pl-later="open" aria-haspopup="dialog">${'Посмотреть'}</button><button type="button" class="fr-again" data-pl-later="no">${'Не нужно'}</button></p>`;
}
function planLaterPaint() {
  if (typeof document === 'undefined' || !document.querySelector) return;
  const old = document.querySelector('#pl-later'), html = planLaterHtml();
  if (old) { if (html) old.outerHTML = html; else old.remove(); return; }
  const at = document.querySelector('#copy-msg'); if (html && at) at.insertAdjacentHTML('beforebegin', html);
}
function planLaterSet(v) {
  planLater = v && v.code && v.r ? v : null; planLaterGen++;
  try { if (planLater) sessionStorage.setItem(PLAN_LATER_KEY, planLater.code); else sessionStorage.removeItem(PLAN_LATER_KEY); } catch (e) {}
  planLaterPaint();
}
/* вкладку обновили: строка — снова (ссылки в адресе нет; есть — она откроется сама, а строка не нужна) */
if (typeof window !== 'undefined' && typeof document !== 'undefined' && document.addEventListener) {
  let code = null; try { code = sessionStorage.getItem(PLAN_LATER_KEY); } catch (e) {}
  if (code && !planHashPeek()) { const gen = planLaterGen; readPlanLink(code).then(r => { if (gen === planLaterGen && r && r.plans && r.plans.length) planLaterSet({code, r:{...r, link:true, code}}); }).catch(() => {}); }
  else if (code) { try { sessionStorage.removeItem(PLAN_LATER_KEY); } catch (e) {} }
  document.addEventListener('click', e => {
    const t = e.target && e.target.closest ? e.target.closest('[data-pl-later]') : null; if (!t || !planLater) return;
    if (t.dataset.plLater === 'open') { openPlanIn({...planLater.r}); return; }
    planLaterSet(null);
    const f = document.querySelector('#plan-share') || document.querySelector('#start-workout'); if (f) f.focus({preventScroll:true});
  });
}

/* Окно ссылки открывается сверху (Кира Н6: неделя открывалась прокрученной к «Добавить в свои планы», заголовок срезан): фокус —
   на заголовке окна, а не на кнопке внизу. Так советует APG («Dialog (Modal)»: если первый элемент с фокусом уводит начало
   содержимого за край, фокус ставят на заголовок с tabindex="-1»). Диктор читает заголовок, Tab ведёт дальше по окну */
function planInFocusTop(d) {
  const h = d && d.querySelector('h2'); if (!h) return false;
  h.setAttribute('tabindex', '-1'); h.focus({preventScroll:true}); d.scrollTop = 0;
  return true;
}
/* Рамка фокуса у заголовка, на который фокус ставит само приложение (заголовок плана после «Добавить», заголовок окна ссылки), —
   только при работе с клавиатуры (Кира Н10: после касания «Добавить в свои планы» вокруг названия плана — толстая чёрная рамка;
   Chrome считает программный фокус «видимым», если перед ним фокус был поставлен программно). Признак — data-keys у <html>:
   ставит нажатие клавиши, снимает касание или мышь. Фокус и диктор — как раньше (56-links-4127b.css) */
if (typeof document !== 'undefined' && document.addEventListener && document.documentElement) {
  const root = document.documentElement;
  document.addEventListener('keydown', e => { if (!['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) root.setAttribute('data-keys', ''); }, true);
  document.addEventListener('pointerdown', () => root.removeAttribute('data-keys'), true);
}
