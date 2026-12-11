'use strict';
/* 4.127, часть А — данные (пятый прогон тестеров, сборка 4.124.0: Ксения Н1–Н4, Н6, Н7; Вера Н4, Н5; Олег — политика;
   решения владельца 09.12.2026 и 11.12.2026). Расчёты без браузера; экран — tools/ui-check-4127a.mjs.
   1. обрезанные настройки: плашка называет, что не прочиталось (обрезка 55, 90, 98 % и по всей длине);
   2. «Приложение не загрузилось»: файл данных без кода приложения (сценарий из src/body.html) принимает «Восстановить из
      копии»; причина — сеть, только если её нет или файл не скачался;
   3. «Удалить все данные с этого устройства»: всё podhod.* и кеши приложения; чужое не трогается; без сети оболочка остаётся;
   5. день копии — по местному времени (Москва, Лондон, Нью-Йорк);
   6. «Загрузить план»: чужой JSON — «не файл плана», пустой план не добавляется, без «?»;
   7. своя таблица для Excel в «Восстановить из копии»;
   8. политика конфиденциальности и «Написать автору»;
   10. отметка «Диабет»: строки о сахаре — только при ней; везде, где остальные отметки;
   11. вис при беременности и обмороках: не подбирается; спина в неделе остаётся; без отметок — как раньше. */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), {execFileSync} = require('node:child_process');
const {loadApp} = require('./lang-model');
const root = path.resolve(__dirname, '..');
const app = (storage = {}, lang = 'ru') => loadApp({lang, storage:new Map(Object.entries(storage))});
const plain = html => String(html).replace(/<[^>]+>/g, ' ').replace(/&#39;|&rsquo;/g, '’').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const day = n => { const x = new Date(); x.setDate(x.getDate() - n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

/* профиль, как у Ксении: «Беречь» — поясница и колени, «Здоровье» — лекарства, места с «Дачей», два своих плана; настройки
   записаны самим приложением (порядок полей — как в хранилище) */
function profile() {
  const a = app();
  a.get(`S.protect = ['lumbar', 'knees']; S.health = ['meds']; ensureHealth(S); ensureProtect(S);
    S.places.push({id:'pdacha', name:'Дача', equip:['db', 'band', 'abwheel']}); S.goal = 'gentle';
    S.customs = [{id:'c1', name:'Мой план', items:[{id:'legpress'}, {id:'hipthrust'}]}, {id:'c2', name:'Верх тела', items:[{id:'bbbench'}, {id:'latpull'}, {id:'dbrow'}]}]; ensureCustoms(S);
    S.pain = {off:['bbrow'], log:[{d:'2026-12-01', id:'bbrow', how:'removed'}], pend:[]}; ensurePain(S); saveSettings();`);
  return a.storage.get('podhod.settings.v1');
}
const WATCH = {health:'«Здоровье»', protect:'«Беречь суставы»', places:'места', customs:'свои планы', goal:'цель', pain:'«больно»'};
const view = a => a.json(`({health:S.health, protect:S.protect, places:S.places.map(p => [p.name, p.equip.length]), customs:S.customs.map(c => [c.name, c.items.length]), goal:S.goal, pain:S.pain.off})`);

/* ---------- 1. обрезанные настройки (Ксения Н1) ---------- */
test('обрезанные настройки: плашка называет то, что сбросилось (55, 90, 98 %), а не «прочие настройки»; безымянного места нет', () => {
  const full = profile(), whole = view(app({'podhod.settings.v1':full}));
  const note = text => { const a = app({'podhod.settings.v1':text}); return {a, t:plain(a.get('keepNoteHtml()')), lost:a.json('Keep.notes().get("settings").lost'), v:view(a)}; };
  /* обрезка 55, 90 и 98 %: всё, что на деле сбросилось, названо (места, «Беречь суставы», «больно»…); «Здоровье» в конце записи —
     не прочиталось во всех трёх */
  for (const f of [0.55, 0.9, 0.98]) {
    const r = note(full.slice(0, Math.floor(full.length * f)));
    assert.match(r.t, /^Настройки в памяти браузера были записаны не до конца\./, f);
    assert.doesNotMatch(r.t, /прочие настройки\./, f + ': не «прочие настройки»');
    assert(r.t.includes('«Здоровье»'), `${f}: ${r.t}`);
    for (const [k, label] of Object.entries(WATCH)) if (JSON.stringify(r.v[k]) !== JSON.stringify(whole[k])) assert(r.t.includes(label), `${f}: сбросилось «${k}» — ${r.t}`);
    /* «Здоровье» не прочиталось — совет отметить заново */
    assert.match(r.t, /Если вы отмечали «Здоровье»/, f);
    assert.match(r.t, /Испорченное не стёрто/, f);
  }
  /* по всей длине: что на деле сбросилось (сравнение с целыми настройками) — названо; безымянного «Места» без снаряжения нет */
  let named = 0;
  for (let n = 40; n < full.length - 1; n += 23) {
    const r = note(full.slice(0, n));
    if (!r.lost) continue;
    for (const [k, label] of Object.entries(WATCH)) {
      if (JSON.stringify(r.v[k]) === JSON.stringify(whole[k])) continue;
      named++;
      assert(r.t.includes(label), `обрезка ${n}: сбросилось «${k}», плашка: ${r.t}`);
    }
    /* безымянного «Места» нет; места, прочитанные не все, — только целые из записи (не прочитались вовсе — места по умолчанию) */
    assert(r.v.places.every(([name]) => name !== 'Место'), `обрезка ${n}: ${JSON.stringify(r.v.places)}`);
    if (r.lost.part === 'places') assert(r.v.places.every(([name, eq]) => whole.places.some(([n2, e2]) => n2 === name && e2 === eq)), `обрезка ${n}: места — только целые из записи ${JSON.stringify(r.v.places)}`);
  }
  assert(named > 30, 'проверка не пустая: ' + named);
  /* где молчит: целые настройки — плашки нет; неверный тип без обрезки — прежняя строка «заменена обычными: …» */
  assert.equal(app({'podhod.settings.v1':full}).get('keepNoteHtml()'), '');
  const wrong = plain(app({'podhod.settings.v1':JSON.stringify({...JSON.parse(full), protect:'knees'})}).get('keepNoteHtml()'));
  assert.match(wrong, /Часть сохранённых настроек была испорчена и заменена обычными: «Беречь суставы»\./);
  /* запись прежней версии без полей 4.126 (cyc, dayPick), обрезанная в конце: их не называем — их и не было */
  const old = JSON.parse(full); delete old.cyc; delete old.dayPick; const o = JSON.stringify(old);
  const r = note(o.slice(0, o.length - 3));
  assert.doesNotMatch(r.t, /начало цикла|день недели/, r.t);
  /* английская версия — без кириллицы */
  assert.doesNotMatch(plain(app({'podhod.settings.v1':full.slice(0, full.length * .55 | 0)}, 'en').get('keepNoteHtml()')), /[А-Яа-яЁё]/);
});

/* ---------- 2. «Приложение не загрузилось» (Ксения Н2) ---------- */
/* сценарий заставки из src/body.html — в песочнице с поддельной страницей */
function loader({storage = {}, online = true} = {}) {
  const body = fs.readFileSync(path.join(root, 'src/body.html'), 'utf8');
  const code = body.match(/<script>(;\(function\(\)\{var d=document,w=window[\s\S]*?)<\/script>/)[1].replace(/__VERSION__/g, '9.9.9');
  const els = {}, el = id => els[id] || (els[id] = {id, hidden:true, className:'', attrs:{}, setAttribute(k, v) { this.attrs[k] = v; }, focus() { ctx.focused = id; },
    parentNode:{insertBefore(a, b) { ctx.order = [a.id, b.id]; }}});
  for (const id of ['boot-splash', 'bs-fail', 'bs-text', 'bs-slow', 'bs-long', 'bs-why-off', 'bs-why-net', 'bs-why-run', 'bs-keep', 'bs-save', 'bs-reload', 'bs-saved']) el(id);
  els['bs-text'].hidden = false;
  const map = new Map(Object.entries(storage)), timers = [], on = {}, downloads = [];
  const ctx = {focused:null, order:null, downloads, timers, on};
  const win = {
    document:{getElementById:id => els[id] || null, querySelector:() => ({hidden:false}), createElement:() => ({click() { downloads.push(this); }}), body:{appendChild() {}}},
    navigator:{onLine:online},
    localStorage:{get length() { return map.size; }, key:i => [...map.keys()][i] ?? null, getItem:k => map.get(k) ?? null},
    setTimeout:(f, ms) => timers.push([ms, f]), addEventListener:(t, f) => { (on[t] = on[t] || []).push(f); },
    URL:{createObjectURL:b => 'blob:' + b.parts[0], revokeObjectURL() {}}, Blob:function (parts) { this.parts = parts; }, JSON, Date, Object, String, RegExp
  };
  win.window = win; vm.createContext(win); vm.runInContext(code, win);
  ctx.els = els; ctx.win = win;
  ctx.fail = () => { for (const f of on.load || []) f(); for (const [ms, f] of timers) if (ms === 1500) f(); };
  ctx.error = e => { for (const f of on.error || []) f(e); };
  return ctx;
}
test('«Приложение не загрузилось»: файл без кода приложения — тот же вид, что «Полная копия», его принимает «Восстановить из копии»', () => {
  const src = app();
  src.get(`S.goal = 'strength'; S.protect = ['knees']; S.health = ['heart', 'diabetes']; ensureHealth(S); ensureProtect(S); S.customs = [{id:'c1', name:'Ноги', items:[{id:'squat'}]}]; ensureCustoms(S); saveSettings();
    LOG.data = {squat:[{d:'${day(3)}', s:[[80, 5], [80, 5]]}]}; logSaveLocal(); BODY.rows = [{d:'${day(2)}', kg:81}]; bodyTouch(false);`);
  const storage = Object.fromEntries([...src.storage].concat([['podhod.frames.v1', '{"big":1}'], ['other.app', 'x']]));
  const L = loader({storage});
  const file = JSON.stringify(L.win.__lgpLoaderBackup());
  const o = JSON.parse(file);
  assert.equal(o.app, 'podhod'); assert.equal(o.v, 2); assert.equal(o.version, '9.9.9'); assert.match(o.day, /^\d{4}-\d\d-\d\d$/);
  assert.equal(o.settings.goal, 'strength'); assert.deepEqual(o.log.squat[0].s, [[80, 5], [80, 5]]); assert.equal(o.body[0].kg, 81);
  assert(!('podhod.frames.v1' in o.raw) && !('other.app' in o.raw), 'служебные кадры и чужие ключи — не в файле');
  /* новое устройство: «Восстановить из копии» принимает файл и возвращает всё */
  const fresh = app();
  const r = fresh.json(`(() => { const r = readBackupText(${JSON.stringify(file)}); if (r.error) return r; const out = restoreBackup(r.obj, {settings:'copy'}); return {added:out.added, goal:S.goal, protect:S.protect, health:S.health, plans:S.customs.map(c => c.name), body:BODY.rows.length}; })()`);
  assert.deepEqual(r, {added:1, goal:'strength', protect:['knees'], health:['heart', 'diabetes'], plans:['Ноги'], body:1});
  /* кнопка: скачивание файла lazy-gym-backup-<день>.json */
  L.fail(); assert.equal(L.els['bs-save'].hidden, false); L.els['bs-save'].onclick();
  assert.equal(L.downloads.length, 1); assert.match(L.downloads[0].download, /^lazy-gym-backup-\d{4}-\d\d-\d\d\.json$/); assert.equal(L.els['bs-saved'].hidden, false);
});
test('«Приложение не загрузилось»: о сети — только без сети или когда файл не скачался; иначе «не запустилось в этом браузере»', () => {
  const data = {'podhod.log.v1':'{"squat":[{"d":"2026-12-01","s":[[80,5]]}]}'};
  const why = L => ['off', 'net', 'run'].filter(k => !L.els['bs-why-' + k].hidden);
  /* ошибка синтаксиса и исключение в коде — сеть в порядке */
  for (const message of ['Uncaught SyntaxError: Unexpected token \';\'', 'Uncaught Error: boom at start']) {
    const L = loader({storage:data}); L.error({message, target:L.win}); L.fail();
    assert.deepEqual(why(L), ['run'], message); assert.equal(L.els['bs-fail'].attrs['data-why'], 'run');
    assert.equal(L.els['bs-save'].hidden, false); assert.deepEqual(L.order, ['bs-save', 'bs-reload'], 'сохранить — первой кнопкой'); assert.equal(L.focused, 'bs-save');
  }
  /* файл не скачался (404, обрыв): ошибка загрузки у тега script */
  const L404 = loader({storage:data}); L404.error({target:{tagName:'SCRIPT', getAttribute:() => 'app.js?v=1'}}); L404.fail();
  assert.deepEqual(why(L404), ['net']); assert.equal(L404.order, null, 'обновить — первой'); assert.equal(L404.focused, 'bs-reload');
  /* файл пришёл не целиком — код обрывается */
  const Lcut = loader({storage:data}); Lcut.error({message:'Uncaught SyntaxError: Unexpected end of input', target:Lcut.win}); Lcut.fail();
  assert.deepEqual(why(Lcut), ['net']);
  /* сети нет */
  const Loff = loader({storage:data, online:false}); Loff.fail(); assert.deepEqual(why(Loff), ['off']);
  /* данных нет — кнопки сохранения нет; приложение запустилось (заставки нет) — экрана нет */
  const Lnone = loader(); Lnone.error({message:'x', target:Lnone.win}); Lnone.fail(); assert.equal(Lnone.els['bs-save'].hidden, true); assert.equal(Lnone.els['bs-keep'].hidden, true);
  const Lok = loader({storage:data}); delete Lok.els['boot-splash']; Lok.fail(); assert.equal(Lok.els['bs-fail'].hidden, true);
  /* сценарий — без новшеств языка: его должен разобрать и старый браузер, который не разобрал приложение */
  const code = fs.readFileSync(path.join(root, 'src/body.html'), 'utf8').match(/<script>(;\(function\(\)\{var d=document,w=window[\s\S]*?)<\/script>/)[1];
  assert.doesNotMatch(code, /=>|`|\blet\b|\bconst\b|\.\.\.|\?\.|\?\?/, 'ES5');
  assert.doesNotMatch(code, /[А-Яа-яЁё]/, 'тексты — в разметке (их переводит сборка)');
});

/* ---------- 3. удалить все данные (Вера Н4) ---------- */
test('«Удалить все данные с этого устройства»: всё podhod.* в обоих хранилищах и кеши приложения; чужое остаётся; без сети оболочка остаётся', async () => {
  for (const offline of [false, true]) {
    const a = app({'podhod.settings.v1':profile(), 'podhod.log.v1':'{}', 'podhod.broken.v1':'[]', 'podhod.frames.v1':'{}', 'podhod.lang':'ru', 'other.site':'keep'});
    const ss = new Map([['podhod.started.v1', '1'], ['podhod.safe', '{}'], ['x', 'keep']]), cache = new Set(['podhod@https://s/:4.126.0-a', 'podhod-thumbs2@https://s/', 'podhod-langs@https://s/', 'podhod-thumbs@https://s/:old', 'someone-else']);
    let went = null;
    Object.assign(a.context, {sessionStorage:{get length() { return ss.size; }, key:i => [...ss.keys()][i] ?? null, getItem:k => ss.get(k) ?? null, setItem:(k, v) => ss.set(k, String(v)), removeItem:k => ss.delete(k)},
      caches:{keys:async () => [...cache], delete:async k => cache.delete(k)}, addEventListener() {}});
    a.context.navigator.onLine = !offline;
    a.context.location.reload = () => { went = 'reload'; }; a.context.location.replace = u => { went = u; };
    await a.get('keepWipeAll()');
    assert.deepEqual([...a.storage.keys()], ['other.site'], 'localStorage: только чужое');
    assert.deepEqual([...ss.keys()].sort(), ['podhod.wiped', 'x'], 'sessionStorage: чужое и отметка для первого экрана');
    assert.deepEqual([...cache].sort(), offline ? ['podhod@https://s/:4.126.0-a', 'someone-else'] : ['someone-else'], 'кеши');
    assert.equal(went, 'reload', 'перезагрузка (офлайн-файл и проверки — без выбора языка)');
  }
  /* страница сайта: язык страницы сохраняется (?lang=) */
  const b = app({}, 'en'); Object.assign(b.context, {PodhodLang:{KEY:'podhod.lang'}});
  assert.equal(b.get(`wipeUrl({protocol:'https:', pathname:'/Lazy-gym-planner/en/'})`), '/Lazy-gym-planner/en/?lang=en');
  assert.equal(b.get(`wipeUrl({protocol:'file:', pathname:'/x.html'})`), null);
  /* офлайн-файл и Floot — без выбора языка: в их коде нет и имени PODHOD_LANGS (проверка ui-check.mjs «офлайн-файлы без переадресации языка») */
  assert.equal(app({}, 'en').get(`wipeUrl({protocol:'https:', pathname:'/x/'})`), null);
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'src/js/18e-data-4127a.js'), 'utf8'), /PODHOD_LANGS/);
  /* подтверждение: «Отмена» — первой (главной), удаление — второй; совет сначала сохранить копию и кнопка копии — тут же */
  const c = app({'podhod.settings.v1':profile()}); c.get('wipeOpen = true');
  const html = c.get('wipePanelHtml()'), btns = [...html.matchAll(/<button[^>]*id="(jw-[a-z]+)"[^>]*class|<button[^>]*class="([^"]+)"[^>]*id="(jw-[a-z]+)"/g)].map(m => m[3] || m[1]);
  assert.deepEqual(btns, ['jw-backup', 'jw-cancel', 'jw-go']);
  assert.match(html, /class="btn" id="jw-cancel"/); assert.match(html, /class="btn btn-2 armed j-wipe-go" id="jw-go"/);
  assert.match(plain(html), /Сейчас здесь: .*2 своих плана, 5 мест, 3 отметки «Что беречь» и «Здоровье»\./);
  assert.match(plain(html), /сначала сохраните полную копию/);
  /* в аккаунте (облако) действия нет: там журнал не только на этом устройстве */
  assert.equal(c.get(`(LOG.mode = 'cloud', wipeButtonHtml() + wipePanelHtml())`), '');
});

/* ---------- 5. день копии (Ксения Н3) ---------- */
test('день копии — по местному времени, как в имени файла: Москва, Лондон, Нью-Йорк', () => {
  const run = (tz, code) => execFileSync(process.execPath, ['-e', `const {loadApp} = require(${JSON.stringify(path.join(__dirname, 'lang-model'))}); const a = loadApp(); console.log(JSON.stringify(a.json(${JSON.stringify(code)})));`], {env:{...process.env, TZ:tz}, encoding:'utf8'});
  /* копия 10 дек 02:59 по Москве (23:59 9 дек по Гринвичу): файл …-2026-12-10.json — и карточка «от 10 дек» */
  const at = '2026-12-09T23:59:00.000Z';
  const made = JSON.parse(run('Europe/Moscow', `(() => { const D = Date; globalThis.Date = class extends D { constructor(...x) { super(...(x.length ? x : ['${at}'])); } static now() { return D.parse('${at}'); } }; const o = backupObject(); return {day:o.day, name:backupStem() + '-' + todayKey() + '.json'}; })()`));
  assert.deepEqual(made, {day:'2026-12-10', name:'lazy-gym-backup-2026-12-10.json'});
  for (const tz of ['Europe/Moscow', 'Europe/London', 'America/New_York']) {
    /* копия с днём (4.127) — день из неё, где бы её ни восстанавливали */
    assert.equal(JSON.parse(run(tz, `backupDay({exported:'${at}', day:'2026-12-10'})`)), '2026-12-10', tz);
  }
  /* копия прежней версии (без day) — по часам этого устройства: в Москве 10-е, в Лондоне и Нью-Йорке 9-е (а не всегда по Гринвичу) */
  assert.equal(JSON.parse(run('Europe/Moscow', `backupDay({exported:'${at}'})`)), '2026-12-10');
  assert.equal(JSON.parse(run('Europe/London', `backupDay({exported:'${at}'})`)), '2026-12-09');
  assert.equal(JSON.parse(run('America/New_York', `backupDay({exported:'2026-12-10T03:30:00.000Z'})`)), '2026-12-09');
  assert.equal(JSON.parse(run('Europe/Moscow', `backupDay({exported:'не дата'})`)), '');
  /* карточка восстановления — этот день */
  const a = app();
  a.get(`restorePending = {obj:{app:'podhod', v:2, exported:'${at}', day:'2026-12-10', log:{}}, log:{added:0, joined:0, same:0, drops:{}, foreign:[]}, body:{added:0, dropped:0}, settings:null, marks:null, heart:0}`);
  assert.match(a.get('restorePanelHtml()'), /Восстановить из копии от (10 дек|сегодня)/);
});

/* ---------- 6. чужой JSON в «Загрузить план» (Ксения Н4) ---------- */
test('«Загрузить план»: чужой JSON — «Это не файл плана Lazy Gym Planner.»; пустой план не добавляется; «?» не пишется', () => {
  const a = app(), read = o => a.json(`(r => ({error:r.error || null, plans:r.plans ? r.plans.map(p => [p.name, p.items.length]) : null, unknown:r.unknown || null, empty:r.empty || null}))(readPlanFile(${JSON.stringify(JSON.stringify(o))}))`);
  for (const o of [{name:'Hello', items:[1, 2]}, {name:'my-app', version:'1.0.0', items:['react', 'vue']}, {title:'Список покупок', items:[{id:1, text:'молоко'}]}, {name:'Чужое', items:[{id:'abc'}]}, {items:[]}])
    assert.deepEqual(read(o), {error:'Это не файл плана Lazy Gym Planner.', plans:null, unknown:null, empty:null}, JSON.stringify(o));
  /* свой план без обёртки — как раньше */
  assert.deepEqual(read({name:'Один', items:[{id:'squat'}]}).plans, [['Один', 1]]);
  /* файл плана: пустой план и план только из незнакомых упражнений — не добавляются, названы; незнакомые — по имени, без «?» */
  const r = read({format:'lazy-gym-planner/plans', version:1, plans:[{name:'A', items:[{id:'teleport', name:'Телепорт'}, 7, null, {x:1}]}, {name:'B', items:[]}, {name:'C', items:[{id:'squat'}, {id:'zzz'}]}]});
  assert.deepEqual(r.plans, [['C', 1]]); assert.deepEqual(r.unknown, ['Телепорт', 'zzz']); assert.deepEqual(r.empty, ['A', 'B']);
  a.get(`planIn = readPlanFile(${JSON.stringify(JSON.stringify({format:'lazy-gym-planner/plans', version:1, plans:[{name:'B', items:[]}, {name:'C', items:[{id:'squat'}]}]}))})`);
  assert.match(plain(a.get('planInHtml()')), /В файле есть планы без упражнений — они не добавятся: «B»\./);
  assert.equal(read({format:'lazy-gym-planner/plans', version:1, plans:[{name:'B', items:[]}]}).error, 'В файле нет упражнений — добавлять нечего.');
  assert.equal(read({format:'lazy-gym-planner/plans', version:2, plans:[{name:'N', items:[{id:'newEx', name:'Новое'}]}]}).error, 'В файле нет упражнений, которые знает эта версия приложения: Новое. Обновите приложение.');
  /* «Добавить» не добавляет пустой план: в своих планах его нет */
  const b = app(); b.get(`addPlans(readPlanFile(${JSON.stringify(JSON.stringify({format:'lazy-gym-planner/plans', version:1, plans:[{name:'B', items:[]}, {name:'C', items:[{id:'squat'}]}]}))}).plans)`);
  assert.deepEqual(b.json('S.customs.map(c => c.name)'), ['C']);
  /* английская версия — без кириллицы */
  assert.doesNotMatch(app({}, 'en').get(`readPlanFile(${JSON.stringify(JSON.stringify({format:'lazy-gym-planner/plans', version:1, plans:[{name:'B', items:[]}]}))}).error`), /[А-Яа-яЁё]/);
});

/* ---------- 7. «Журнал для Excel» в «Восстановить из копии» (Ксения Н7) ---------- */
test('своя таблица для Excel в «Восстановить из копии» — «Это выгрузка для Excel… нужна «Полная копия»» (журнал и замеры, ru и en)', () => {
  for (const lang of ['ru', 'en']) {
    const a = app({}, lang);
    a.get(`LOG.data = {squat:[{d:'${day(1)}', s:[[80, 5]]}]}; BODY.rows = [{d:'${day(1)}', kg:80}];`);
    const log = a.get(`readBackupText(csvText()).error`), body = a.get(`readBackupText(bodyCsv()).error`);
    if (lang === 'ru') {
      assert.equal(log, 'Это выгрузка журнала для Excel — из неё журнал не восстановить, нужна «Полная копия» (файл lazy-gym-backup-….json). Её сохраняют в «Журнале»: «Полная копия».');
      assert.match(body, /^Это выгрузка замеров для Excel — из неё замеры не восстановить, нужна «Полная копия»/);
    } else { assert.match(log, /^This is the log export for Excel/); assert.match(body, /^This is the measurements export for Excel/); }
    /* и таблица другой версии (en ↔ ru) */
    const other = app({}, lang === 'ru' ? 'en' : 'ru'); other.get(`LOG.data = {squat:[{d:'${day(1)}', s:[[80, 5]]}]};`);
    assert.equal(a.get(`ownCsvKind(${JSON.stringify(other.get('csvText()'))})`), 'log', lang);
  }
  /* где молчит: чужой текст и картинка — прежний ответ */
  const a = app();
  assert.match(a.get(`readBackupText('Дата;Сумма\\n1;2').error`), /^Это не резервная копия Lazy Gym Planner: файл не читается/);
  assert.match(a.get(`readBackupText('\\x89PNG...').error`), /^Это не резервная копия/);
});

/* ---------- 8. политика конфиденциальности и «Написать автору» ---------- */
test('политика конфиденциальности: где хранится, что уходит в сеть, ссылка на план, файл копии, как удалить; «Написать автору» — Telegram', () => {
  const a = app(), html = a.get('legalHtml()'), t = plain(html);
  for (const w of [/хранится только в браузере этого устройства/, /не отправляет ваши данные/, /нет аналитики, рекламы/, /cookie оно не ставит/, /GitHub Pages или Floot/,
    /Ответов «Здоровье», возраста, журнала, замеров и пульса в ссылке нет/, /«Что беречь» уходят предложением/, /открытый файл без пароля/, /Удалить все данные с этого устройства/,
    /Написать автору можно в Telegram: @Sakrett ?\. Приложение при этом ничего не передаёт/])
    assert.match(t, w);
  /* одна ссылка на автора — рядом с политикой (в тексте политики ник — текстом), Telegram владельца, в новой вкладке */
  assert.equal((html.match(/href="https:\/\/t\.me\/Sakrett" target="_blank" rel="noopener noreferrer"/g) || []).length, 1);
  assert.match(html, /<a class="j-author" id="j-author" href="https:\/\/t\.me\/Sakrett"[^>]*>Написать автору<span class="vh"> \(Telegram, откроется в новой вкладке\)<\/span><\/a>/);
  assert.match(html, /<details class="j-policy" id="j-policy"><summary>Политика конфиденциальности<\/summary>/);
  /* ссылка на план и правда не несёт «Здоровье», возраст, журнал: проверка по самой ссылке */
  a.get(`S.health = ['heart', 'diabetes']; ensureHealth(S); S.protect = ['knees']; ensureProtect(S); S.customs = [{id:'c1', name:'План', items:[{id:'squat'}]}]; ensureCustoms(S); S.mode = 'custom'; S.custom = 'c1'; LOG.data = {squat:[{d:'${day(1)}', s:[[80, 5]]}]}; plan = buildPlan()`);
  const link = a.get('JSON.stringify(currentLinkObject())');
  assert.doesNotMatch(link, /"health"|"heart"|"diabetes"|"age"|"log"|"body"/); assert.match(link, /"offer":\{"protect":\["knees"\]\}/);
  /* английская версия: «Contact the author», без кириллицы */
  const en = plain(app({}, 'en').get('legalHtml()'));
  assert.match(en, /Privacy policy/); assert.match(en, /Contact the author/); assert.doesNotMatch(en, /[А-Яа-яЁё]/);
  /* в журнале — под строкой о личных данных, рядом с копией */
  assert.match(fs.readFileSync(path.join(root, 'src/js/13-log.js'), 'utf8'), /\$\{privacyHtml\(\)\}\$\{typeof legalHtml === 'function' \? legalHtml\(\) : ''\}\$\{versionHtml\(\)\}/);
});

/* ---------- 10. отметка «Диабет» (решение владельца 11.12.2026) ---------- */
test('«Диабет»: строки о низком сахаре — только при ней; отметка везде, где остальные: вопросы, параметры, проверка настроек, копия, перезапуск', () => {
  const a = app();
  assert.equal(a.get(`HEALTH_BY.diabetes.name`), 'Диабет (инсулин или таблетки, снижающие сахар)');
  assert.equal(app({}, 'en').get(`HEALTH_BY.diabetes.name`), 'Diabetes (on insulin or glucose-lowering pills)');
  const box = h => a.get(`(() => { S.goal = 'gentle'; S.medOk = undefined; S.health = ${JSON.stringify(h)}; ensureHealth(S); return healthHtml(); })()`);
  const SUGAR = a.get('MEDS_SUGAR'), HYPO = a.get('MEDS_HYPO');
  for (const h of [['diabetes'], ['meds', 'diabetes'], ['heart', 'diabetes']]) assert(box(h).includes(SUGAR) && box(h).includes(HYPO), String(h));
  /* где молчит: лекарства без диабета (таблетки от давления), другая хроническая болезнь, давление */
  for (const h of [['meds'], ['chronic', 'meds'], ['heart', 'meds'], ['heart'], []]) assert(!box(h).includes(SUGAR) && !box(h).includes(HYPO), String(h));
  /* первые вопросы и параметры — та же кнопка, что у остальных; «Здоровье» → «Бережно» */
  assert.match(a.get(`frMarksHtml({health:['diabetes']}, {health:true})`), /data-fr-health="diabetes" aria-pressed="true"/);
  assert.equal(a.get(`firstRunApply({place:'gym', goal:'mass', health:['diabetes']}, S).goal`), 'gentle');
  /* проверка настроек: сохраняется, порядок — по списку */
  const b = app({'podhod.settings.v1':JSON.stringify({goal:'gentle', health:['diabetes', 'meds', 'чужое']})});
  assert.deepEqual(b.json('S.health'), ['meds', 'diabetes']);
  /* безопасный перезапуск сохраняет отметку (00a-keep.js: keepMarks) */
  assert.deepEqual(a.json(`keepMarks(JSON.stringify({goal:'mass', health:['diabetes']})).s`), {health:['diabetes'], goal:'gentle'});
  /* копия и восстановление: отметка добавляется из копии и называется */
  const src = app(); src.get(`S.health = ['diabetes']; ensureHealth(S); saveSettings();`);
  const copy = src.get('JSON.stringify(backupObject())'), fresh = app();
  const r = fresh.json(`(() => { const r = readBackupText(${JSON.stringify(copy)}); const out = restoreBackup(r.obj, {settings:'mine'}); return {health:S.health, add:out.marks.health}; })()`);
  assert.deepEqual(r, {health:['diabetes'], add:['diabetes']});
  /* плашка испорченных настроек: обрезано на ответах «Здоровье» — названо «Здоровье» */
  const full = JSON.stringify({...JSON.parse(profile()), health:['diabetes']}), cut = full.slice(0, full.indexOf('"health"') + 5);
  assert.match(plain(app({'podhod.settings.v1':cut}).get('keepNoteHtml()')), /«Здоровье»/);
});

/* ---------- 11. вис при беременности и обмороках (решение владельца 11.12.2026) ---------- */
test('вис: при беременности и головокружениях — ни подтягиваний, ни виса, ни подъёма ног в висе (зал, дом, улица × все цели); спина в неделе есть; без отметок — как раньше', () => {
  const a = app(), HANG = ['pullup', 'chinup', 'hang', 'legraise', 'hangknee'];
  /* признак позы ловит весь вис каталога; австралийские подтягивания (ноги на полу) и гравитрон — не вис */
  assert.deepEqual(a.json('Object.values(EXI).filter(e => stressHang(e)).map(e => e.id).sort()'), [...HANG].sort());
  for (const id of ['invrow', 'assistpull', 'captainraise', 'latpull']) assert.equal(a.get(`stressHang(EXI.${id})`), false, id);
  const ALL = ['chest', 'back', 'shoulders', 'biceps', 'forearms', 'quads', 'hams', 'glutes', 'abs'], PULL = ['back', 'forearms', 'abs'];
  const setup = (place, goal, health, mode, seed = 7, groups = ALL) => a.get(`S.places = PLACE_DEFAULTS.map(p => ({...p, equip:p.equip.slice()})); S.place = ${JSON.stringify(place)}; S.adapt = null; ensurePlaces(S);
    Object.assign(S, {mode:${JSON.stringify(mode)}, goal:${JSON.stringify(goal)}, format:'classic', level:'mid', dur:'mid', count:6, days:3, split:'full', week:1, day:0,
      groups:${JSON.stringify(groups)}, protect:[], health:${JSON.stringify(health)}, medOk:${JSON.stringify(health.join(','))}, customs:[], custom:null, gen:null, pain:null, seed:${seed}, swaps:{}});
    swaps = S.swaps; rerollMsg = null; ensureProtect(S); ensurePain(S); ensureHealth(S); ensureDur(S);`);
  const seen = new Set();
  for (const place of ['gym', 'home', 'street']) for (const goal of ['gentle', 'strength', 'mass', 'cut']) {
    for (const health of [['pregnant'], ['dizzy']]) {
      setup(place, goal, health, 'program');
      const days = a.json('buildProgram().days.map(d => (d.plan.items || []).map(it => [it.ex.id, it.ex.g]))');
      assert.deepEqual(days.flat().filter(([id]) => HANG.includes(id)), [], `${place} ${goal} ${health}: неделя`);
      assert(days.every(d => d.some(([, g]) => g === 'back')), `${place} ${goal} ${health}: спина в каждом дне — ${JSON.stringify(days)}`);
      /* обычный план: все мышцы и «тяга» (спина, предплечья, пресс — там, где вис подбирается чаще всего) */
      for (const groups of [ALL, PULL]) { setup(place, goal, health, 'single', 7, groups);
      for (let k = 0; k < 3; k++) {
        const ids = a.json('(p => p.items.map(it => it.ex.id).concat(p.items.flatMap(it => swapCandidates(it.ex, p).map(ex => ex.id))))(buildPlan())');
        assert.deepEqual(ids.filter(id => HANG.includes(id)), [], `${place} ${goal} ${health}: план и «Заменить» ${k}`);
        a.get('rerollPlan()');
      } }
      for (const id of HANG) assert.match(a.get(`unfitWhy(EXI.${id})`), /вис на перекладине$/, `${health} ${id}`);
    }
    /* без отметок — вис подбирается, как раньше */
    for (const [mode, groups] of [['program', ALL], ['single', ALL], ['single', PULL]]) { setup(place, goal, [], mode, 7, groups); for (const id of a.json(mode === 'program' ? 'buildProgram().days.flatMap(d => (d.plan.items || []).map(it => it.ex.id))' : '(p => p.items.map(it => it.ex.id).concat(p.items.flatMap(it => swapCandidates(it.ex, p).map(ex => ex.id))))(buildPlan())')) seen.add(id); }
  }
  assert.deepEqual(HANG.filter(id => !seen.has(id)), [], 'без отметок все упражнения виса подбираются или предлагаются заменой');
  /* свой план от тренера: вис не попадает в тренировку, причина — словами */
  setup('gym', 'mass', ['pregnant'], 'custom'); a.get(`S.customs = [{id:'c1', name:'Тренер', items:[{id:'pullup'}, {id:'latpull'}, {id:'hang'}]}]; S.custom = 'c1'; ensureCustoms(S);`);
  assert.deepEqual(a.json('(buildPlan().items || []).map(it => it.ex.id)').filter(id => HANG.includes(id)), []);
  /* плашка честно называет вис: при беременности и при головокружениях (ru; en — без кириллицы) */
  for (const lang of ['ru', 'en']) {
    const b = app({}, lang), boxOf = h => plain(b.get(`(() => { S.health = ${JSON.stringify(h)}; ensureHealth(S); return healthHtml(); })()`));
    const hang = lang === 'ru' ? /Вис на перекладине \(подтягивания, подъём ног и коленей в висе\)/ : /Hanging from a bar \(pull-ups, hanging leg and knee raises\)/;
    assert.match(boxOf(['pregnant']), hang); assert.match(boxOf(['dizzy']), lang === 'ru' ? /вис на перекладине \(подтягивания, подъём ног и коленей в висе\)/ : /hanging from a bar \(pull-ups, hanging leg and knee raises\)/);
    if (lang === 'en') { assert.doesNotMatch(boxOf(['pregnant']), /[А-Яа-яЁё]/); assert.doesNotMatch(boxOf(['dizzy']), /[А-Яа-яЁё]/); }
  }
});

/* ---------- 10а. обновились с прежней версии с «Лекарствами» (решение координатора перед слиянием) ---------- */
test('«Лекарства» до 4.127 без «Диабета»: на виду строка о новой отметке — пока отметки те же; новым, с «Диабетом» и после правки отметок — нет', () => {
  const btn = data => { const b = {dataset:data}; b.closest = sel => /^button/.test(sel) ? b : null; return b; };
  const OLD = {goal:'gentle', groupsV:1, health:['heart', 'meds']}, line = a => a.get('DM_ASK'), shown = a => { const h = a.get('healthHtml()'), i = h.indexOf('<details class="hb-more"'); return {keep:h.slice(0, i).includes(line(a)), all:h.includes(line(a))}; };
  /* прежние настройки (без healthV) с «Лекарствами» — строка на виду; после записи и повторного запуска — тоже */
  const a = app({'podhod.settings.v1':JSON.stringify(OLD)});
  assert.equal(a.get('DM_ASK'), 'Появилась отметка «Диабет»: если вы принимаете инсулин или таблетки, снижающие сахар, отметьте её в параметрах, в «Здоровье», — здесь появятся советы о низком сахаре на занятиях.');
  assert.deepEqual(shown(a), {keep:true, all:true});
  assert.equal(a.get('S.dmAsk'), 'heart,meds'); assert.equal(a.get('S.healthV'), 1);
  a.get('saveSettings()');
  const again = app({'podhod.settings.v1':a.storage.get('podhod.settings.v1')});
  assert.deepEqual(shown(again), {keep:true, all:true}, 'после записи настроек 4.127');
  /* та же строка при обмороках (до осмотра врача) — на виду; плашка на английском — без кириллицы */
  const hold = app({'podhod.settings.v1':JSON.stringify({...OLD, health:['heart', 'meds', 'dizzy']})}); assert.deepEqual(shown(hold), {keep:true, all:true});
  assert.doesNotMatch(plain(app({'podhod.settings.v1':JSON.stringify(OLD)}, 'en').get('healthHtml()')), /[А-Яа-яЁё]/);
  assert.match(plain(app({'podhod.settings.v1':JSON.stringify(OLD)}, 'en').get('healthHtml()')), /There’s a new “Diabetes” mark/);
  /* изменил отметки — строки нет и после возврата прежних (подсказка забыта): параметры */
  a.fire('click', btn({health:'dizzy'})); assert.deepEqual(shown(a), {keep:false, all:false}, 'отметка добавлена в параметрах');
  a.fire('click', btn({health:'dizzy'})); assert.deepEqual(shown(a), {keep:false, all:false}, 'и снята обратно');
  /* отметил «Диабет» — строки нет, а строки о сахаре есть */
  const d = app({'podhod.settings.v1':JSON.stringify(OLD)}); d.fire('click', btn({health:'diabetes'}));
  assert.deepEqual(shown(d), {keep:false, all:false}); assert(d.get('healthHtml()').includes(d.get('MEDS_SUGAR')));
  /* первые вопросы заново */
  const f = app({'podhod.settings.v1':JSON.stringify(OLD)}); f.get(`firstRunApply({place:'gym', goal:'gentle', health:['meds', 'chronic']}, S)`); assert.deepEqual(shown(f), {keep:false, all:false});
  /* где молчит: новый пользователь с «Лекарствами» (настройки 4.127), прежние настройки с «Диабетом» или без «Лекарств» */
  const n = app(); n.fire('click', btn({health:'meds'})); assert.deepEqual(shown(n), {keep:false, all:false}, 'новый пользователь');
  assert.equal(n.get('S.dmAsk'), undefined);
  assert.deepEqual(shown(app({'podhod.settings.v1':JSON.stringify({...OLD, health:['meds', 'diabetes']})})), {keep:false, all:false});
  assert.deepEqual(shown(app({'podhod.settings.v1':JSON.stringify({...OLD, health:['heart']})})), {keep:false, all:false});
  assert.deepEqual(shown(app({'podhod.settings.v1':JSON.stringify({...OLD, healthV:1, health:['heart', 'meds']})})), {keep:false, all:false}, 'записано в 4.127');
  /* восстановление копии: копия прежней версии с «Лекарствами» — строка есть; копия, которая меняет отметки, — снимает её */
  const oldCopy = JSON.stringify({app:'podhod', v:2, exported:'2026-12-01T10:00:00Z', version:'4.126.0', settings:{goal:'gentle', health:['meds']}});
  const r1 = app(); r1.get(`restoreBackup(readBackupText(${JSON.stringify(oldCopy)}).obj, {settings:'mine'})`); assert.deepEqual(shown(r1), {keep:true, all:true}, 'копия прежней версии');
  const newCopy = JSON.stringify({app:'podhod', v:2, exported:'2026-12-11T10:00:00Z', version:'4.127.0', settings:{goal:'gentle', healthV:1, health:['surgery']}});
  const r2 = app({'podhod.settings.v1':JSON.stringify(OLD)}); r2.get(`restoreBackup(readBackupText(${JSON.stringify(newCopy)}).obj, {settings:'mine'})`);
  assert.deepEqual(shown(r2), {keep:false, all:false}, 'копия добавила отметку — отметки изменились');
  /* испорченное поле — прежняя проверка настроек, плашка его называет своими словами */
  assert.match(plain(app({'podhod.settings.v1':JSON.stringify({...OLD, healthV:1, dmAsk:5})}).get('keepNoteHtml()')), /подсказка об отметке «Диабет»/);
});

test('строка о сахаре: «в следующие часы, даже ночью» (Colberg 2016: 6−15 ч, до 48 ч, ночью) — ru и en', () => {
  assert.match(app().get('MEDS_SUGAR'), /сахар может упасть во время занятия и в следующие часы, даже ночью: /);
  assert.match(app({}, 'en').get('MEDS_SUGAR'), /during a workout and for hours afterward, even overnight: /);
});
