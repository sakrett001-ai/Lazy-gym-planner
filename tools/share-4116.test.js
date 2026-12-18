'use strict';
/* Выпуск 4.116 «Первый вход и «Поделиться»» (qa/qa-plan-4.112.md, раздел 4.116; решения владельца — вопросы 5 и 7): четвёртый
   шаг вопросов, «Поделиться планом» наверху, окно плана по ссылке, картинка итога, свой план, мелочи. Каждая проверка —
   замечание тестера третьего прогона (testers3: Кира — блогер, Галина Ивановна, Михаил Аркадьевич, Руслан, Ксения, Елена,
   Майк, Артём). Модель приложения на языке сборки — tools/lang-model.js; экран — tools/ui-check.mjs. */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {loadApp} = require('./lang-model');
const root = path.resolve(__dirname, '..');
const BASE = {goal:'mass', format:'classic', level:'mid', count:6, groups:['chest', 'back'], seed:7, mode:'single', days:3, split:'full', week:1, day:0, view:'plan',
  protect:[], customs:[], custom:null, fav:[], places:[{id:'gym', name:'Зал', auto:'gym', equip:['bb', 'db', 'bench', 'rack', 'cable', 'pullup']}], place:'gym', placesV:1, groupsV:1};
const app = (storage = {}, lang = 'ru') => {
  const a = loadApp({lang, storage:storage instanceof Map ? storage : new Map(Object.entries(storage))});
  /* сжатие ссылки — потоки браузера; в Node они те же */
  Object.assign(a.context, {CompressionStream, DecompressionStream, Blob, TextEncoder, TextDecoder});
  return a;
};
const used = s => app({'podhod.settings.v1':JSON.stringify({...BASE, ...s})});
const sp = v => String(v).replace(/ /g, ' ');

/* ---------- 1. четвёртый шаг: «Что беречь» и «Здоровье» свёрнуты (вопрос 7; Кира 3, Галина 17, Михаил Аркадьевич 10) ---------- */
test('шаг 4: «Что беречь» и «Здоровье» — две свёрнутые кнопки, на кнопке — что отмечено и что план бережный', () => {
  const a = app();
  const body = a.get('(FR.A = {}, FR.fold = {}, FR_STEP.more.body())');
  assert(body.includes('id="fr-q-dur"') && body.includes('id="fr-q-lvl"'), 'время и опыт — как были');
  assert.match(body, /data-fr-fold="joint" aria-expanded="false" aria-controls="fr-fp-joint"/);
  assert.match(body, /data-fr-fold="health" aria-expanded="false" aria-controls="fr-fp-health"/);
  assert.match(body, /id="fr-fp-joint" hidden/); assert.match(body, /id="fr-fp-health" hidden/);
  assert.match(body, /aria-labelledby="fr-q-joint"[^]*id="fr-q-joint">Что беречь\?</, 'группа названа заголовком, как раньше');
  assert.equal((body.match(/Ничего не отмечено/g) || []).length, 2);
  assert.equal((body.match(/data-fr-protect=/g) || []).length, 10, 'все десять отметок — в свёрнутом блоке, не потеряны');
  /* 4.127: девятая отметка — «Диабет» (решение владельца 11.12.2026) */
  assert.equal((body.match(/data-fr-health=/g) || []).length, 9);
  /* свернуть — не спрятать */
  assert.equal(a.get(`frMarksSum('joint', {protect:['knees', 'lumbar']})`), 'Отмечено: колени, поясница');
  assert.equal(a.get(`frMarksSum('joint', {protect:['kneeOp', 'knees']})`), 'Отмечено: колени, после операции на колене. План будет бережным.');
  assert.equal(a.get(`frMarksSum('health', {health:['pregnant', 'heart']})`), 'Отмечено: повышенное давление или болезни сердца, беременность. План будет бережным.');
  assert.match(a.get(`frMarksHtml({protect:['knees']}, {joint:true})`), /aria-expanded="true" aria-controls="fr-fp-joint"[^]*id="fr-fp-joint">/, 'раскрытый — без hidden');
  /* английская версия: те же слова на английском */
  const en = app({}, 'en');
  assert.equal(en.get(`frMarksSum('joint', {})`), 'Nothing selected');
  assert.equal(en.get(`frMarksSum('health', {health:['heart']})`), 'Selected: high blood pressure or a heart condition. The plan will be in Easy mode.');
});

test('шаг 4: отметки работают как в 4.113 — строгая держит обычную, подпись на кнопке обновляется', () => {
  const a = app();
  /* окно вопросов без браузера: кнопки — объекты с dataset, корень находит их по селекторам */
  a.get(`(() => {
    const mk = (attr, id) => ({dataset:{[attr]:id}, cls:new Set(), classList:{toggle(c, on) {}}, setAttribute(k, v) { this[k] = v; }});
    const joints = FIRST_PROTECT.map(id => mk('frProtect', id)), el = {'#fr-held':{textContent:''}, '#fr-fs-joint':{textContent:'', classList:{toggle() {}}}, '#fr-fs-health':{textContent:'', classList:{toggle() {}}}, '#fr-fp-joint':{hidden:true}};
    globalThis.__root = {querySelector:s => el[s] || null, querySelectorAll:s => s === '[data-fr-protect]' ? joints : []};
    globalThis.__btn = id => joints.find(b => b.dataset.frProtect === id); globalThis.__el = el; globalThis.__A = {}; globalThis.__open = {};
  })()`);
  const fold = {dataset:{frFold:'joint'}, setAttribute(k, v) { this[k] = v; }};
  a.context.__fold = fold;
  assert.equal(a.get('frMarksTap(__fold, __A, __open, __root)'), true);
  assert.equal(a.get('__open.joint'), true); assert.equal(fold['aria-expanded'], 'true'); assert.equal(a.get(`__el['#fr-fp-joint'].hidden`), false);
  a.get(`frMarksTap(__btn('disc'), __A, __open, __root)`);
  assert.deepEqual(a.json('__A.protect'), ['disc', 'lumbar'], '«Грыжа диска» включает «Поясницу»');
  assert.equal(a.get(`__el['#fr-fs-joint'].textContent`), 'Отмечено: поясница, грыжа диска (поясница). План будет бережным.');
  a.get(`frMarksTap(__btn('lumbar'), __A, __open, __root)`);
  assert.deepEqual(a.json('__A.protect'), ['disc', 'lumbar'], 'касание «Поясницы» при грыже её не снимает');
  assert.match(a.get(`__el['#fr-held'].textContent`), /пока отмечено «Грыжа диска \(поясница\)»/);
});

/* ---------- 2. «Поделиться планом» наверху (вопрос 5; Кира 5, Руслан 8) ---------- */
test('«Поделиться планом» — третьей кнопкой наверху; внизу — только сохранить, выгрузить, календарь', () => {
  const a = used({});
  a.get('plan = buildPlan({})');
  const head = a.get('headButtons()'), tail = a.get('tailButtons()');
  assert.match(head, /id="start-workout"[^]*id="reroll"[^]*id="plan-share"[^]*<span>Поделиться планом<\/span>/);
  assert.match(head, /id="copy-msg" role="status"/, 'сообщение о копировании — под кнопками наверху');
  assert.doesNotMatch(tail, /id="copy"|Скопировать/); assert.match(tail, /id="save-plan"/);
  a.get(`S.mode = 'program'; prog = buildProgram(); plan = prog.days[0].plan`);
  assert.match(a.get('tailButtons()'), /id="ics-open"[^]*id="save-plan"/, 'неделя: «В календарь» и «Сохранить неделю» — внизу');
  assert.match(a.get('headButtons()'), /id="plan-share"/);
  /* свой план: кнопки под карточками — выше списка «Добавить упражнение» (Руслан 8: было на ≈5 500 точек ниже) */
  const src = fs.readFileSync(path.join(root, 'src/js/11-planner.js'), 'utf8');
  assert.match(src, /blocksHtml\(plan\) \+ tailButtons\(\) \+ customAddHtml\(\)/);
  const en = app({'podhod.settings.v1':JSON.stringify(BASE)}, 'en'); en.get('plan = buildPlan({})');
  assert.match(en.get('headButtons()'), /<span>Share plan<\/span>/);
});

test('«Поделиться планом»: меню «Поделиться» телефона — текст плана и ссылка; отменили — так и сказано; нет меню — копирование', async () => {
  const a = used({});
  a.get('plan = buildPlan({})');
  assert.equal(a.get('canSharePlan()'), false, 'в проверке меню «Поделиться» нет');
  let got = null;
  a.context.navigator.share = async d => { got = d; };
  assert.equal(a.get('canSharePlan()'), true);
  const msg = {textContent:'x'}; a.context.document.querySelector = s => s === '#copy-msg' ? msg : null;
  await a.get('planShare()');
  assert(got && got.title && /#plan=y/.test(got.url) && got.text === a.get('planText()'), JSON.stringify(got && {title:got.title, url:got.url.slice(0, 60)}));
  assert.equal(msg.textContent, '');
  a.context.navigator.share = async () => { throw Object.assign(new Error('cancel'), {name:'AbortError'}); };
  await a.get('planShare()');
  assert.equal(msg.textContent, 'Отправка отменена.');
  /* ссылка начинает готовиться при касании кнопки — до click (Safari открывает меню только сразу после нажатия) */
  a.context.navigator.share = async d => { got = d; };
  const w = a.get('planShareWarm()'); assert.equal(a.get('planShareWarm()'), w, 'тот же план — та же подготовленная ссылка');
});

/* ---------- 3. окно плана по ссылке ---------- */
const PLAN = {format:'lazy-gym-planner/plans', version:1, plans:[{name:'Всё тело', goal:'strength', format:'classic', level:'mid',
  items:[{id:'squat', sets:5, reps:'3', kg:[100]}, {id:'bbbench', sets:4, reps:'8/5/3/1', kg:[60, 70, 80, 90]}, {id:'latpull', sets:3, reps:'10'}]}]};
test('окно плана по ссылке: веса по плану (Руслан 20); обрезанная ссылка — только сообщение (Кира 12); «Ваши отметки» — только если они есть (Елена 13)', () => {
  const a = used({});
  a.get(`planIn = {...readPlanFile(${JSON.stringify(JSON.stringify(PLAN))}), link:true}`);
  let h = sp(a.get('planInHtml()'));
  assert.match(h, /5 × 3 · 100 кг/); assert.match(h, /4 × 8\/5\/3\/1 · 60 \/ 70 \/ 80 \/ 90 кг/); assert.match(h, /3 × 10<\/small>/, 'без веса — как раньше');
  assert.match(h, /Вам прислали план\. Он добавится к вашим планам: ваши планы и журнал не изменятся\.</);
  assert.doesNotMatch(h, /Ваши отметки/, 'отметок нет — о них не сказано');
  a.get(`S.protect = ['knees']`);
  assert.match(a.get('planInHtml()'), /Ваши отметки «Что беречь» действуют и в нём\./);
  a.get('planIn = {error:LINK_BAD, link:true}');
  h = a.get('planInHtml()');
  assert.match(h, /повреждена/); assert.doesNotMatch(h, /Вам прислали план/, 'над ошибкой нет «Вам прислали план…»');
  assert.doesNotMatch(h, /id="pi-add"/);
  /* в фунтах — в фунтах */
  const lb = used({units:'lb'}); lb.get(`planIn = {...readPlanFile(${JSON.stringify(JSON.stringify(PLAN))}), link:true}`);
  assert.match(sp(lb.get('planInHtml()')), /5 × 3 · 220 фунт/);
});

test('тот же план второй раз — не копия: сказано, что он уже есть, флажок снят, кнопка открывает свой (Кира 11, Ксения 15)', () => {
  const a = used({});
  const read = () => a.get(`planIn = {...readPlanFile(${JSON.stringify(JSON.stringify(PLAN))}), link:true}`);
  read();
  assert.equal(a.get('planHave(planIn.plans[0])'), null);
  assert.match(a.get('planInHtml()'), /data-pi="0" checked[^]*id="pi-add">Добавить в свои планы</);
  const [c] = a.json('addPlans(planIn.plans)');
  read();
  assert.equal(a.get('planHave(planIn.plans[0]).id'), c.id);
  const h = a.get('planInHtml()');
  assert.match(h, /data-pi="0">/, 'флажок снят'); assert.match(h, /Такой план у вас уже есть: «Всё тело»/); assert.match(h, /id="pi-add">Открыть мой план</);
  /* имя у своего плана другое — это всё равно он; изменил подходы — уже другой план */
  a.get(`S.customs.find(x => x.id === '${c.id}').name = 'Мой фулбади'`);
  assert.match(a.get('planInHtml()'), /Такой план у вас уже есть: «Мой фулбади»/);
  a.get(`S.customs.find(x => x.id === '${c.id}').items[0].sets = 4`);
  assert.equal(a.get('planHave(planIn.plans[0])'), null);
});

test('первый запуск по ссылке: окно плана с «Что беречь» и «Здоровье»; добавил — вопросы не нужны, отметки — в параметрах (Кира 6, Елена 13)', () => {
  const a = app();
  assert.equal(a.get('FIRST_RUN'), true);
  a.context.location.hash = '#plan=zAbc'; assert.equal(a.get('planHashPeek()'), true, 'ссылка видна до чтения — вопросы не открываются');
  a.context.location.hash = ''; assert.equal(a.get('planHashPeek()'), false);
  a.get(`planIn = {...readPlanFile(${JSON.stringify(JSON.stringify(PLAN))}), link:true}`);
  let h = a.get('planInHtml()');
  assert.match(h, /Вам прислали план\. Добавьте его — и можно начинать тренировку\./);
  assert.doesNotMatch(h, /Ваши отметки/, 'отметок ещё нет — и не сказано, что они действуют');
  assert.match(h, /data-fr-fold="joint"[^]*data-fr-fold="health"/, 'в окне — «Что беречь» и «Здоровье»');
  assert.doesNotMatch(h, /нужна замена/);
  a.get(`FR.A.protect = ['knees']`);
  assert.match(a.get('planInHtml()'), /нужна замена/, 'отметил колени — у приседа «нужна замена»');
  a.get(`FR.A.health = ['heart']`);
  assert.equal(a.get('firstRunFromLink()'), true);
  const s = a.json('({done:FR.done, skipped:S.frSkipped, goal:S.goal, protect:S.protect, health:S.health, first:planInFirst()})');
  assert.deepEqual(s, {done:true, skipped:true, goal:'gentle', protect:['knees'], health:['heart'], first:false});
  assert.equal(a.storage.get('podhod.planSeen.v1'), '1');
  assert.equal(a.get('firstRunFromLink()'), false, 'второй раз — ничего');
  /* после первого запуска окно — обычное */
  assert.doesNotMatch(a.get('planInHtml()'), /data-fr-fold/);
});

/* ---------- 5. картинка итога (Майк 1, Кира 7, Руслан 21, Галина 12, Ксения 9) ---------- */
test('картинка итога: лучший подход, время, строки по месту; символы направления текста убраны', () => {
  const a = used({});
  assert.equal(a.get(`cardClean('\\u202Eol.elosnoc=rorreno x=crs gmi> שלום')`), 'ol.elosnoc=rorreno x=crs gmi> שלום');
  assert.equal(a.get(`cleanText('\\u202Eabc \\u2066x\\u2069  שלום', 40)`), 'abc x שלום', 'и в названии своего плана');
  /* лучший: тяжелее, при равном весе — больше повторов; гравитрон — повторы; без веса — повторы */
  assert.deepEqual(a.json(`cardBest(EXI.squat, [[100, 5], [110, 3], [110, 4], null, [90, 8]])`), {kg:110, reps:4, same:false}); /* 4.127: same — все подходы как лучший */
  assert.equal(sp(a.get(`cardBestText(cardBest(EXI.squat, [[100, 5], [110, 3]]), EXI.squat)`)), '110 кг × 3');
  const extra = a.get(`EX.find(e => !e.kind && loadType(e) === 'extra').id`), assist = a.get(`(EX.find(e => loadType(e) === 'assist') || {}).id`);
  assert.equal(sp(a.get(`cardBestText(cardBest(EXI.${extra}, [[10, 8], [0, 12]]), EXI.${extra})`)), '+10 кг × 8');
  assert.equal(sp(a.get(`cardBestText(cardBest(EXI.${extra}, [[null, 12], [null, 15]]), EXI.${extra})`)), '15 повт.');
  if (assist) assert.equal(sp(a.get(`cardBestText(cardBest(EXI.${assist}, [[40, 6], [20, 5]]), EXI.${assist})`)), '6 повт.', 'противовес не «лучший вес»');
  const hold = a.get(`EX.find(e => e.kind === 'time' && e.g !== 'cardio').id`);
  assert.equal(sp(a.get(`cardBestText(cardBest(EXI.${hold}, [[null, 30], [null, 45]]), EXI.${hold})`)), '45 с');
  /* строки: мало — крупно (Галина 12: названия ≈11 px на экране), много — мельче и в одну строку */
  const L = n => a.json(`cardRowsLayout(${n}, 560)`);
  assert.equal(L(3).name, 48); assert.equal(L(5).name, 42); assert.equal(L(6).name, 38); assert(L(6).det > 0, 'шесть упражнений — ещё в две строки'); assert.equal(L(8).det, 0);
  /* размер числа — по ширине: «23,850» в фунтах целиком (Майк 1) */
  const g = {font:'', measureText(t) { return {width:t.length * parseInt(this.font.split(' ')[1]) * 0.62}; }};
  a.context.__g = g;
  const px = a.get(`cardSize(__g, '23,850', 179, '400 {px}px X', 84, 36)`);
  assert(px < 84 && 6 * px * 0.62 <= 179, `размер ${px}`);
});

test('картинка итога: время и лучший подход попадают в итог тренировки (14-workout-mode.js)', () => {
  const src = fs.readFileSync(path.join(root, 'src/js/14-workout-mode.js'), 'utf8');
  /* 4.120 (Артём 3, 4; Руслан 6): минуты — workoutMinutes(): у законченной тренировки — от начала до конца (tools/log-4120.test.js) */
  assert.match(src, /shareSummarySet\(\{[^)]*min:workoutMinutes\(\)/);
  assert.match(src, /best:r\.n\?cardBest\(r\.ex,workoutSetsOf\(r\.ex\.id,\{ex:r\.ex\}\)\):null/);
});

/* ---------- 6. свой план (Майк 10) ---------- */
test('«Сохранить как свой план»: темп тот же, что в плане (Майк 10: «подъём за 1 с» становился «быстрым подъёмом»)', () => {
  for (const groups of [['glutes', 'hams', 'quads'], ['chest', 'back', 'shoulders', 'quads', 'hams', 'glutes']]) {
    const a = used({goal:'strength', level:'mid', groups, count:6, seed:3});
    a.get('ensureCustoms(S); plan = buildPlan({})');
    const before = a.json('plan.items.map(it => [it.ex.id, it.rx.tempo])').sort();
    const frozen = a.json('frozenPlans()[0].items');
    const saved = a.json('savePlansFrom()')[0];
    a.get(`(() => { const prev = S.mode; S.mode = 'custom'; switchModeSettings(prev); openCustom('${saved.id}'); plan = buildPlan({}); })()`);
    const after = a.json('plan.items.map(it => [it.ex.id, it.rx.tempo])').sort();
    assert.deepEqual(after, before, groups.join() + ': темп в своём плане — как в плане, из которого сохранили');
    /* темп сохраняется только там, где он отличается от темпа по цели */
    for (const it of frozen) if (it.tempo) assert.notEqual(it.tempo, a.get(`prescribe(EXI.${it.id}, null, effEquip(S.equip)).tempo`), it.id);
  }
});

/* ---------- 7. мелочи: открытие на «Журнале» (Артём 15) ---------- */
test('новый запуск — на плане, перезагрузка вкладки — там же, где был (Артём 15)', () => {
  const a = used({view:'journal'});
  const ss = new Map(); a.context.__ss = {getItem:k => ss.get(k) ?? null, setItem:(k, v) => ss.set(k, String(v))};
  assert.equal(a.get('startView(S, __ss)'), true); assert.equal(a.get('S.view'), 'plan');
  a.get(`S.view = 'journal'`);
  assert.equal(a.get('startView(S, __ss)'), false, 'та же вкладка (перезагрузка, обновление версии) — раздел тот же'); assert.equal(a.get('S.view'), 'journal');
  const b = used({view:'atlas'}); b.context.__bad = {getItem() { throw new Error('denied'); }, setItem() {}};
  assert.equal(b.get('startView(S, __bad)'), false); assert.equal(b.get('S.view'), 'atlas', 'хранилище недоступно — как раньше');
});

/* ---------- 4. загрузка: заставка ---------- */
test('заставка: через 30 с без ответа — «Обновить страницу» (Артём 9); логотип не тонким запасным шрифтом (Кира 13)', () => {
  const body = fs.readFileSync(path.join(root, 'src/body.html'), 'utf8'), css = fs.readFileSync(path.join(root, 'src/css/42-keep.css'), 'utf8'), build = fs.readFileSync(path.join(root, 'build.js'), 'utf8');
  assert.match(body, /<div id="bs-long"[^>]*role="status" hidden><p>Загрузка идёт дольше обычного\.[^<]*<\/p><button[^>]*onclick="location\.reload\(\)">Обновить страницу<\/button>/);
  assert.match(body, /setTimeout\(function\(\)\{if\(g\('boot-splash'\)&&g\('bs-fail'\)\.hidden\)\{g\('bs-slow'\)\.hidden=true;g\('bs-long'\)\.hidden=false\}\},30000\)/);
  assert.doesNotMatch(body, /осталось немного/, 'не обещать «осталось немного» (Артём 9: оно висело 43 с)');
  assert.match(css, /\.bs-logo \{[^}]*font:800 [^}]*font-synthesis:none/);
  assert.match(build, /rel="preload" href="\$\{up\}fonts\/russo-one-latin-400\.woff2" as="font" type="font\/woff2" crossorigin/);
});
