'use strict';
/* 4.119, часть А «Здоровье» (план qa/qa-plan-4.118.md, раздел 4.119; отчёты Михаила Аркадьевича и Елены к сборке 4.118.0;
   решения владельца 03.12.2026 — вопросы 2, 3, 4). Экран (плашка «Больно» на последнем упражнении, переспрос при плане по
   ссылке) — tools/ui-check.mjs. */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {loadApp} = require('./lang-model');
const {loadModel} = require('./biomechanics-audit');

const model = () => {
  const m = loadModel({fullApp:true});
  m.get('renderSetup=()=>{}; renderPlan=()=>{}; logRefresh=()=>{}; LOG.mode="local";');
  m.json = e => JSON.parse(m.get(`JSON.stringify(${e})`));
  return m;
};
/* место: зал (все снаряды) или дом с гирей, гантелями и скамьёй */
const setup = (m, {place = 'gym', goal = 'mass', format = 'classic', level = 'adv', groups = ['quads', 'hams', 'glutes', 'back', 'abs'], health = [], protect = [], mode = 'single', seed = 7, extra = ''} = {}) =>
  m.get(`S.places = PLACE_DEFAULTS.map(p => ({...p, equip:p.equip.slice()})); S.places.find(p => p.id === 'home').equip = ['db', 'kb', 'band', 'abwheel', 'bench'];
    S.place = ${JSON.stringify(place)}; S.adapt = null; ensurePlaces(S);
    Object.assign(S, {mode:${JSON.stringify(mode)}, goal:${JSON.stringify(goal)}, format:${JSON.stringify(format)}, level:${JSON.stringify(level)}, count:8, days:4, split:'full', week:1, day:0,
      groups:${JSON.stringify(groups)}, protect:${JSON.stringify(protect)}, health:${JSON.stringify(health)}, medOk:${JSON.stringify(health.join(','))}, customs:[], custom:null, gen:null, pain:null, seed:${seed}, swaps:{}});
    swaps = S.swaps; rerollMsg = null; ensureProtect(S); ensurePain(S); ensureHealth(S); ${extra}`);
const planIds = m => m.json('(buildPlan().items || []).map(it => it.ex.id)');

/* ---------- 1. беременность: без махов, взятия и рывка гири и без падения вперёд на руки ---------- */
test('беременность: признаки «гиря разгоняется у живота» и «падение вперёд на руки» — где срабатывают и где молчат', () => {
  const m = model(), has = id => m.get(`!!EXI[${JSON.stringify(id)}]`), f = (fn, id) => m.get(`${fn}(EXI[${JSON.stringify(id)}])`);
  /* взрывное движение снарядом: схема каталога «взрывно, от бёдер» и гиря в руках */
  for (const id of ['kbswing', 'kbswing1', 'kbclean', 'kbsnatch']) assert.equal(f('stressBallistic', id), true, id);
  for (const id of ['kbdeadlift', 'goblet', 'kbpress', 'kbfrontsquat', 'thruster', 'kbhalo', 'farmer', 'kbrow', 'kbwindmill', 'kbtgu'].filter(has))
    assert.equal(f('stressBallistic', id), false, id);
  /* падение вперёд на руки: наклон к полу без опоры рук — и ладони на полу в другой части повторения */
  for (const id of ['nordic', 'burpee']) assert.equal(f('stressFallCatch', id), true, id);
  for (const id of ['plankup', 'birddog', 'superman', 'pushup', 'plank', 'rollout', 'airsquat', 'sidelunge', 'pistolbox', 'hyper', 'crunch', 'bridge', 'kbswing', 'deadlift'].filter(has))
    assert.equal(f('stressFallCatch', id), false, id);
  /* полный список по каталогу: правило не задело ничего лишнего (новое упражнение — осознанно сюда) */
  assert.deepEqual(m.json('EX.filter(e => stressFallCatch(e)).map(e => e.id).sort()'), ['burpee', 'nordic']);
  assert.deepEqual(m.json('EX.filter(e => stressBallistic(e)).map(e => e.id).sort()'), ['kbclean', 'kbsnatch', 'kbswing', 'kbswing1']);
});

test('беременность: ни махов, ни взятия и рывка гири, ни скандинавских сгибаний — дома с гирей и в зале, при любой цели и формате, с «Другим вариантом», в программе, заменах и своём плане', () => {
  const m = model();
  const banned = 'stressProne(ex) || stressJump(ex) || stressBalanceLoaded(ex) || stressBallistic(ex) || stressFallCatch(ex)';
  const bad = () => m.get(`(buildPlan().items || []).filter(it => { const ex = it.ex; return ${banned}; }).map(it => it.ex.id).join()`);
  for (const place of ['home', 'gym']) for (const goal of ['gentle', 'cut', 'mass', 'strength']) for (const format of ['classic', 'circuit']) for (const seed of [1, 23]) {
    setup(m, {place, goal, format, seed, groups:['glutes', 'hams', 'quads', 'abs'], health:['pregnant']});
    assert.equal(bad(), '', `${place} ${goal} ${format} ${seed}`);
    /* «Другой вариант» несколько раз подряд */
    for (let k = 0; k < 3; k++) { m.get('rerollPlan()'); assert.equal(bad(), '', `${place} ${goal} ${format} ${seed}: «Другой вариант» ${k + 1}`); }
  }
  /* без отметки те же условия дают махи и скандинавские сгибания — значит, проверка выше не пустая */
  const seen = new Set();
  for (const seed of [1, 7, 23, 51, 77]) { setup(m, {place:'home', goal:'cut', seed, groups:['glutes', 'hams']}); for (const id of planIds(m)) seen.add(id); }
  assert(seen.has('nordic') && ['kbswing', 'kbswing1', 'kbclean', 'kbsnatch'].some(id => seen.has(id)), [...seen].join());
  /* программа на неделю: все дни */
  for (const goal of ['gentle', 'mass']) {
    setup(m, {place:'home', goal, mode:'program', health:['pregnant']});
    const ids = m.json('buildProgram().days.flatMap(d => (d.plan.items || []).map(it => it.ex.id))');
    assert.deepEqual(ids.filter(id => ['kbswing', 'kbswing1', 'kbclean', 'kbsnatch', 'nordic', 'burpee'].includes(id)), [], goal);
  }
  /* замены: ни одна карточка не предлагает запретного */
  setup(m, {place:'home', goal:'mass', groups:['glutes', 'hams', 'quads'], health:['pregnant']});
  const offered = m.json(`(p => p.items.flatMap(it => swapCandidates(it.ex, p).filter(ex => ${banned}).map(ex => it.ex.id + '→' + ex.id)))(buildPlan())`);
  assert.deepEqual(offered, []);
  /* свой план (от тренера): махи и скандинавские сгибания не попадают в тренировку, причина — словами */
  setup(m, {place:'home', goal:'mass', mode:'custom', health:['pregnant'], extra:`S.customs = [{id:'c1', name:'Тренер', items:[{id:'kbswing'}, {id:'nordic'}, {id:'kbclean'}, {id:'goblet'}]}]; S.custom = 'c1'; ensureCustoms(S);`});
  assert.deepEqual(planIds(m).filter(id => ['kbswing', 'nordic', 'kbclean'].includes(id)), []);
  assert.equal(m.get('unfitWhy(EXI.kbswing)'), 'беременность: гиря разгоняется у живота');
  assert.equal(m.get('unfitWhy(EXI.kbsnatch)'), 'беременность: гиря разгоняется у живота');
  assert.equal(m.get('unfitWhy(EXI.nordic)'), 'беременность: можно упасть вперёд');
  /* без отметки — подбираются, как раньше */
  setup(m, {place:'home', goal:'mass'});
  assert.equal(m.get('healthOk(EXI.kbswing) && healthOk(EXI.kbclean) && healthOk(EXI.nordic)'), true);
});

test('беременность: плашка называет, что не подбирается; отдельного подтверждения врача нет (решение владельца, вопрос 2)', () => {
  for (const lang of ['ru', 'en']) {
    const a = loadApp({lang});
    const box = a.get(`(() => { S.health = ['pregnant']; ensureHealth(S); return healthHtml(); })()`);
    if (lang === 'ru') {
      assert(box.includes('Не подбираются упражнения лёжа на животе, прыжки, упражнения на равновесие с весом, махи, взятие и рывок гири и упражнения, в которых можно упасть вперёд.'));
    } else {
      assert(box.includes('Left out: exercises lying face down, jumps, balance exercises with a weight, kettlebell swings, cleans and snatches, and exercises where you could fall forward.'));
      assert.doesNotMatch(box.replace(/<[^>]+>/g, ' '), /[А-Яа-яЁё]/);
    }
    assert.equal(a.get('medHold()'), false, lang + ': тренировка начинается без отдельного подтверждения');
  }
});

/* ---------- 6. головокружения и обмороки: без равновесия с весом и без падения вперёд на руки ---------- */
test('головокружения и обмороки: без зашагиваний, болгарских выпадов и тяги на одной ноге с весом — и после «Врач разрешил»; остальное — как раньше', () => {
  const m = model();
  const banned = 'stressBalanceLoaded(ex) || stressFallCatch(ex)';
  for (const place of ['gym', 'home']) for (const goal of ['gentle', 'mass', 'strength']) for (const seed of [1, 7, 23, 51]) {
    /* medOk — «Врач осмотрел и разрешил тренировки» уже нажато */
    setup(m, {place, goal, seed, groups:['quads', 'glutes', 'hams'], health:['dizzy']});
    assert.equal(m.get('medHold()'), false);
    assert.equal(m.get(`(buildPlan().items || []).filter(it => { const ex = it.ex; return ${banned}; }).map(it => it.ex.id).join()`), '', `${place} ${goal} ${seed}`);
  }
  setup(m, {health:['dizzy']});
  assert.equal(m.get('unfitWhy(EXI.stepup)'), 'головокружения: равновесие с весом');
  assert.equal(m.get('unfitWhy(EXI.bulgarian)'), 'головокружения: равновесие с весом');
  assert.equal(m.get('unfitWhy(EXI.nordic)'), 'головокружения: можно упасть вперёд');
  /* правила беременности сюда не переносятся: лёжа на животе и махи гирей — как раньше */
  assert.equal(m.get('healthOk(EXI.legcurl) && healthOk(EXI.kbswing) && healthOk(EXI.lunge)'), true);
  /* без отметки зашагивания подбираются (Михаил Аркадьевич 5: в 31 из 50 вариантов) */
  const seen = new Set();
  for (const seed of [1, 7, 23, 51]) { setup(m, {goal:'mass', seed, groups:['quads', 'glutes', 'hams']}); for (const id of planIds(m)) seen.add(id); }
  assert(['stepup', 'bulgarian', 'sllift'].some(id => seen.has(id)), [...seen].join());
  /* плашка: что не подбирается и что делать при дурноте (ESC 2018, раздел 5.2.1) */
  for (const lang of ['ru', 'en']) {
    const a = loadApp({lang}), box = a.get(`(() => { S.health = ['dizzy']; ensureHealth(S); return healthHtml(); })()`);
    assert(box.includes(lang === 'ru' ? 'Если закружилась голова или потемнело в глазах — сразу положите снаряд и сядьте или лягте.'
      : 'If you feel dizzy or your vision starts to go dark, put the weight down right away and sit or lie down.'), lang);
  }
});

/* ---------- 2. три строки о лекарствах ---------- */
test('лекарства: сахар — инсулин и таблетки, усиливающие выделение инсулина; вода — «если врач не ограничил питьё»; вода и заминка — и при одном «давлении»', () => {
  const T = {
    /* 4.127 (вопрос 3 ревью, решение координатора): «в следующие часы, даже ночью» — Colberg 2016: 6−15 ч, до 48 ч, ночью */
    ru:{sugar:'Если вы принимаете инсулин или таблетки, которые усиливают выделение инсулина, сахар может упасть во время занятия и в следующие часы, даже ночью: держите под рукой быстрые углеводы (сок, сахар, глюкозу в таблетках). Спросите врача, относятся ли ваши таблетки к таким и нужно ли менять дозу или еду в дни тренировок.',
      /* 4.122: строка о воде снова полная (решение по ревью 4.119): плашка короче за счёт «Подробнее» (11l-health.js) */
      heat:'Мочегонные и бета-блокаторы мешают телу охлаждаться: в жару и духоту занимайтесь легче и короче, пейте воду до, во время и после занятия; если питьё ограничено — спросите врача, сколько пить в дни тренировок и в жару.',
      bp:'Лекарства от давления: заканчивайте занятие постепенно — несколько минут спокойного шага.'},
    en:{sugar:'If you take insulin or pills that make your body release more insulin, your blood sugar can drop during a workout and for hours afterward, even overnight: keep fast-acting carbs on hand (juice, sugar, glucose tablets). Ask your doctor whether your pills are one of these and whether to adjust your dose or meals on training days.',
      heat:'Diuretics and beta-blockers make it harder for your body to cool down: go lighter and shorter when it’s hot or humid, and drink water before, during and after your workout; if your fluids are limited, ask your doctor how much to drink on training days and in hot weather.',
      bp:'Blood pressure medication: end your workout gradually — finish with a few minutes of easy walking.'}
  };
  for (const lang of ['ru', 'en']) {
    const a = loadApp({lang}), t = T[lang];
    const box = h => a.get(`(() => { S.health = ${JSON.stringify(h)}; ensureHealth(S); return healthHtml(); })()`).replace(/&#39;|&rsquo;/g, '’');
    const n = (s, w) => s.split(w).length - 1;
    /* «Лекарства» — вода и заминка; строка о сахаре с 4.127 — только при отметке «Диабет» (решение владельца 11.12.2026) */
    const meds = box(['meds']); for (const k of ['heat', 'bp']) assert.equal(n(meds, t[k]), 1, `${lang} meds ${k}`); assert.equal(n(meds, t.sugar), 0, `${lang} meds sugar`);
    const dm = box(['diabetes']); assert.equal(n(dm, t.sugar), 1, `${lang} diabetes sugar`); for (const k of ['heat', 'bp']) assert.equal(n(dm, t[k]), 0, `${lang} diabetes ${k}`);
    /* одно «давление» — вода и заминка, без сахара (решение владельца, вопрос 3) */
    const heart = box(['heart']); assert.equal(n(heart, t.heat), 1); assert.equal(n(heart, t.bp), 1); assert.equal(n(heart, t.sugar), 0, lang);
    /* обе отметки — каждая строка один раз */
    const both = box(['heart', 'meds', 'diabetes']); for (const k of ['sugar', 'heat', 'bp']) assert.equal(n(both, t[k]), 1, `${lang} both ${k}`);
    /* без этих отметок — нет */
    for (const h of [['chronic'], ['pregnant', 'surgery'], ['chest'], ['dizzy']]) { const s = box(h); for (const k of ['sugar', 'heat', 'bp']) assert.equal(n(s, t[k]), 0, `${lang} ${h} ${k}`); }
    /* прежние формулировки ушли */
    assert.doesNotMatch(meds, lang === 'ru' ? /таблетки, которые снижают сахар/ : /pills that lower blood sugar/);
  }
});

/* ---------- 5. «Больно» убирает движение, а не одно название ---------- */
test('«больно»: то же движение по позе манекена — что уходит вместе с упражнением и что остаётся', () => {
  const m = model();
  /* «то же движение» по всему каталогу: одна и та же группа (по связности), снаряд, хват и постановка не в счёт */
  const groups = m.json(`(() => { const seen = new Set(), out = []; for (const ex of EX) { if (seen.has(ex.id)) continue; const g = stressSameMove(ex); if (!g.length) continue; const all = [ex.id].concat(g).sort(); all.forEach(id => seen.add(id)); out.push(all.join(' ')); } return out.sort(); })()`);
  assert.deepEqual(groups, [
    'bandbridge bridge', 'bandcurl bbcurl cablecurl dbcurl hammer ropecurl', 'bandextrot cableextrot', 'bandfacepull facepull', 'bandlatraise latraise',
    'bandpushdown pushdown ropepushdown', 'bbbench dbbench smithbench', 'declinepike pikepush', 'dbincline inclinebb smithincline', 'invrow tablerow',
    'kbsllift sllift', 'legpress legpresshigh legpresslow', 'pushup widepush', 'smithsquat squat'].sort(), 'новое упражнение в группе — осознанно сюда');
  /* что остаётся: другое положение тела, другая целевая группа или движение заметно иначе */
  const same = (a, b) => m.get(`stressSameMove(EXI.${a}).includes(${JSON.stringify(b)})`);
  for (const [a, b] of [['bridge', 'glutebridge1'], ['bridge', 'hipthrust'], ['squat', 'goblet'], ['lunge', 'revlunge'], ['deadlift', 'rdl'], ['pushup', 'diamond'],
    ['pushup', 'inclinepush'], ['pushup', 'kneepush'], ['latraise', 'frontraise'], ['kbswing', 'kbdeadlift'], ['legext', 'bandlegext'], ['plank', 'plankup']])
    assert.equal(same(a, b), false, `${a} — ${b}`);
});

test('«больно» на мостике: мостик с мини-петлёй не подбирается ни в плане, ни в «Другом варианте», ни в замене после «Больно»; причина — словами', () => {
  const m = model();
  const home = (pain, seed) => setup(m, {place:'home', goal:'gentle', level:'beg', seed, groups:['glutes', 'hams'], extra:pain ? `S.pain = {off:['bridge'], log:[{d:'2026-12-01', id:'bridge', how:'removed'}], pend:[]}; ensurePain(S);` : ''});
  const seen = new Set();
  for (const seed of [1, 7, 23, 51]) { home(false, seed); for (const id of planIds(m)) seen.add(id); }
  assert(seen.has('bandbridge'), 'без «больно» мостик с мини-петлёй в плане бывает (Елена 3: первым во всех вариантах) — ' + [...seen].join());
  for (const seed of [1, 7, 23, 51]) {
    home(true, seed);
    assert.deepEqual(planIds(m).filter(id => ['bridge', 'bandbridge'].includes(id)), [], 'seed ' + seed);
    for (let k = 0; k < 3; k++) { m.get('rerollPlan()'); assert.deepEqual(planIds(m).filter(id => ['bridge', 'bandbridge'].includes(id)), [], `seed ${seed}, «Другой вариант» ${k + 1}`); }
  }
  home(true, 7);
  assert.equal(m.get('unfitWhy(EXI.bridge)'), 'вы отметили «больно»');
  assert.equal(m.get('unfitWhy(EXI.bandbridge)'), 'то же движение, что «Ягодичный мостик»: вы отметили «больно»');
  /* лишнего не убирает: другие упражнения на ягодицы остаются. Мостик на одной ноге — с 4.125 тоже убран: тот же мостик тяжелее
     (решение владельца 09.12.2026, Елена Н1; tools/safety-4125b.test.js) */
  for (const id of ['bandabduct', 'cablekickback'].filter(id => m.get(`!!EXI.${id}`))) assert.equal(m.get(`painOff(EXI.${id})`), false, id);
  assert.equal(m.get('painOff(EXI.glutebridge1)'), true, '4.125: мостик на одной ноге — тяжёлый вариант того же движения');
  /* в параметрах — что ещё не подбирается; на тренировке после «Убрать из плана» — то же */
  assert.match(m.get('painListHtml()'), /Вместе с ними не подбирается то же движение с другим снарядом или хватом: Ягодичный мостик с мини-петлёй\./);
  assert.equal(m.get(`painSameLine('bridge')`), 'То же движение тоже не подбирается: Ягодичный мостик с мини-петлёй. Более тяжёлые варианты этого движения — тоже: Ягодичный мост со штангой, Ягодичный мостик на одной ноге.', '4.125: и тяжёлые варианты');
  /* замена на тренировке после «Больно»: мостик с мини-петлёй не предлагается; обычная «Заменить» — как раньше */
  setup(m, {place:'home', goal:'gentle', level:'beg', mode:'custom', extra:`S.customs = [{id:'c1', name:'План', items:[{id:'bridge'}]}]; S.custom = 'c1'; ensureCustoms(S); openCustom('c1');`});
  const opts = painFrom => m.json(`(() => { workout = ${painFrom ? `{painFrom:'bridge'}` : 'null'}; const p = buildPlan(), o = swapOptions(EXI.bridge, p); workout = null; return o.close.concat(o.far).map(r => r.ex.id); })()`);
  assert(opts(false).includes('bandbridge'), 'обычная замена мостика — и мостик с мини-петлёй: ' + opts(false).join());
  assert(!opts(true).includes('bandbridge'), 'после «Больно» — без него: ' + opts(true).join());
  /* двойник 4.114 — по-прежнему */
  setup(m, {extra:`S.pain = {off:['cablekickback'], log:[], pend:[]}; ensurePain(S);`});
  assert.equal(m.get('painOff(EXI.glutekick)'), true);
});

/* ---------- 4. цель не «Бережно» по ссылке, из файла и из копии — тот же переспрос ---------- */
test('переспрос «Врач разрешил такую нагрузку?» для плана по ссылке или из файла и для «Взять из копии»; «Отмена» — «Бережно»', () => {
  const store = extra => ({'podhod.settings.v1':JSON.stringify({goal:'gentle', mode:'single', protect:[], health:[], customs:[], places:[{id:'gym', name:'Зал', auto:'gym', equip:['bb', 'db', 'bench']}], place:'gym', placesV:1, groupsV:1, ...extra})});
  /* план по ссылке: отметки в окне первого запуска (Елена 2) или здешние; план «Бережно» и без цели — без вопроса */
  const a = loadApp({storage:new Map(Object.entries(store({}))) });
  const plans = [{name:'Тренер', goal:'mass', items:[{id:'legpresshigh'}]}];
  assert.equal(a.json(`planInGoalNeed(${JSON.stringify(plans)}, null)`), null, 'без отметок — без вопроса');
  const need = a.json(`planInGoalNeed(${JSON.stringify(plans)}, {protect:['kneeOp', 'disc'], health:[]})`);
  assert.deepEqual(need.goals, ['mass']); assert.deepEqual(need.marks, a.json(`goalAskMarks({protect:['kneeOp', 'disc'], health:[]})`));
  assert.equal(need.marks.length, 2, JSON.stringify(need.marks));
  assert.equal(a.json(`planInGoalNeed([{name:'Б', goal:'gentle', items:[]}, {name:'Без цели', items:[]}], {protect:['kneeOp'], health:[]})`), null);
  assert.deepEqual(a.json(`planInGoalNeed(${JSON.stringify(plans)}, {protect:[], health:['heart']})`).goals, ['mass']);
  assert.deepEqual(a.json(`planInGoalNeed(${JSON.stringify(plans)}, {protect:['knees'], health:[]})`), null, 'обычные «Колени» — без вопроса, как в параметрах');
  /* «Отмена» — цель плана «Бережно»; «Да» — как в плане */
  assert.equal(a.json(`planInGoalApply(${JSON.stringify(plans)}, 'gentle')[0].goal`), 'gentle');
  assert.equal(a.json(`planInGoalApply(${JSON.stringify(plans)}, 'ok')[0].goal`), 'mass');
  /* текст вопроса: одно двоеточие (Михаил Аркадьевич 7) */
  const q = a.get(`goalAskText(['strength'], ['после операции на колене'])`);
  assert.equal(q, 'Цель «Сила» — стать сильнее: тяжёлый вес, 3–6 повторов, долгий отдых. Вы отметили: после операции на колене.');
  assert.doesNotMatch(q, /»: [А-ЯЁ]/);
  /* окно ссылки — правдивое: при плане «Масса» не «План будет бережным», а что спросим о враче (Елена 2) */
  assert.equal(a.get(`frMarksSum('joint', {protect:['knees', 'kneeOp']}, '«Масса»')`), 'Отмечено: колени, после операции на колене. Цель плана — «Масса»: перед добавлением спросим, разрешил ли врач такую нагрузку.');
  assert.equal(a.get(`frMarksSum('joint', {protect:['knees', 'kneeOp']})`), 'Отмечено: колени, после операции на колене. План будет бережным.', 'четвёртый шаг вопросов — как раньше');
  assert.doesNotMatch(a.get(`frMarksHtml({protect:['kneeOp'], health:['surgery']}, {}, '«Масса»')`), /[Пп]лан будет бережным/);
  assert.equal(a.get(`planInGoalNames({plans:[{goal:'mass'}, {goal:'gentle'}, {}]})`), '«Масса»');

  /* «Взять из копии» (Елена 4): копия с целью «Масса» у человека со строгими отметками */
  const b = loadApp({storage:new Map(Object.entries(store({protect:['knees', 'kneeOp', 'lumbar', 'disc'], health:['surgery']})))});
  const copy = loadApp({storage:new Map(Object.entries(store({goal:'mass'})))}).json('backupObject()');
  b.get(`S.view = 'plan'; restoreRead(${JSON.stringify(JSON.stringify(copy))})`);
  const rneed = b.json(`restoreGoalNeed(restorePending, 'copy')`);
  assert.deepEqual(rneed.goals, ['mass']); assert(rneed.marks.includes('после операции на колене') && rneed.marks.includes('недавняя операция или травма'));
  assert.equal(b.json(`restoreGoalNeed(restorePending, 'mine')`), null, '«Оставить мои» — цель здешняя, вопроса нет');
  /* «Отмена»: настройки из копии, цель — «Бережно» */
  b.get(`restoreBackup(restorePending.obj, {settings:'copy'})`);
  assert.equal(b.get('S.goal'), 'mass');
  assert.equal(b.get('restoreKeepGentle()'), 'Цель — «Бережно».');
  assert.equal(b.get('S.goal'), 'gentle');
  /* копия «Бережно» или та же цель, что здесь, — без вопроса */
  const c = loadApp({storage:new Map(Object.entries(store({goal:'mass', protect:['kneeOp']})))});
  c.get(`S.view = 'plan'; restoreRead(${JSON.stringify(JSON.stringify(copy))})`);
  assert.equal(c.json(`restoreGoalNeed(restorePending, 'copy')`), null);
  /* английский — без кириллицы */
  const en = loadApp({lang:'en'});
  assert.doesNotMatch(en.get(`goalAskText(['mass'], ['x']) + frMarksSum('joint', {protect:['kneeOp']}, '“Build muscle”') + ASK_GENTLE_PLAN + ASK_GENTLE_COPY + restoreKeepGentle()`), /[А-Яа-яЁё]/);
});

/* ---------- 7. мелочи ---------- */
test('мелочи: совет при грыже — первой строкой техники; копенгагенская планка с опорой коленом — почему не подходит; кардио одним отрезком при отметках; без «отдыха» после единственного отрезка', () => {
  const m = model();
  /* Елена 6: совет при грыже — до шагов техники, один раз */
  setup(m, {place:'home', goal:'gentle', protect:['lumbar', 'disc']});
  const card = m.get(`(() => { const it = previewItem('bandrow'); return cardHtml({...it, slot:0, label:'1', eqLine:'', name:it.ex.name}, 0); })()`);
  assert.match(card, /<details class="tech">\s*<summary>Техника выполнения<\/summary>\s*<p class="t-tip">При грыже диска: сядьте на возвышение или согните колени, поясница ровная\.<\/p><ol class="t-steps">/);
  assert.equal((card.match(/При грыже диска: сядьте/g) || []).length, 1, 'один раз');
  /* Елена 5: «Копенгагенская планка с опорой коленом» в разборе — меток нет, но после операции на колене она не подходит */
  setup(m, {protect:['kneeOp']});
  assert.equal(m.get('jointStress(EXI.copenhagenknee).rules.length'), 0);
  assert.equal(m.get('stressNoneText(EXI.copenhagenknee)'), 'В этом упражнении меток нагрузки на суставы нет. Но вам оно не подходит: опора коленом — после операции на колене. В план оно не подбирается, в своём плане его заменит похожее.');
  setup(m, {protect:[]}); assert.equal(m.get('stressNoneText(EXI.copenhagenknee)'), 'В этом упражнении меток нагрузки на суставы нет.', 'без отметок — как раньше');
  /* Елена 7: кардио при отметках, при которых темп умеренный, и цели не «Бережно» — одним отрезком 10 минут, а не 4 × 20–30 с */
  const E = 'effEquip(EQUIP.map(e => e.id))', rx = id => m.json(`(r => [r.sets, r.reps, r.load, !!r.run])(prescribe(EXI.${id}, null, ${E}))`);
  for (const [protect, health] of [[['kneeOp'], []], [['disc'], []], [[], ['heart']], [[], ['chest']], [[], ['dizzy']]]) for (const goal of ['mass', 'strength', 'cut']) {
    setup(m, {goal, protect, health});
    for (const id of ['bike', 'treadmill', 'elliptical', 'stairs', 'rower']) { const r = rx(id); assert.deepEqual([r[0], r[1], r[3]], [1, '600 с', true], `${protect}${health} ${goal} ${id}`); assert.match(r[2], /умеренный темп|без бега/); }
    assert.equal(m.get(`prescribe(EXI.bike, WEEKS[2], ${E}).sets`), 1, 'и в «Пик»');
  }
  /* без таких отметок (и при обычных «Коленях») — интервалы, как раньше; в круговой — время станции */
  for (const protect of [[], ['knees']]) { setup(m, {goal:'mass', protect}); assert.notEqual(rx('bike')[1], '600 с', String(protect)); assert.equal(rx('bike')[3], false); }
  setup(m, {goal:'mass', format:'circuit', health:['heart']}); assert.equal(m.get(`prescribe(EXI.bike, null, ${E}).run`), undefined);
  /* Михаил Аркадьевич 6: «1 × 10 мин» без «отдых …» и без «в каждом подходе» */
  setup(m, {goal:'gentle'});
  const html = m.get(`rxHtml({ex:EXI.bike, rx:prescribe(EXI.bike, null, ${E})})`);
  assert.match(html, /1 × 10 мин/); assert.doesNotMatch(html, /отдых/);
  assert.equal(m.get(`(LOG.data = {}, suggest({ex:EXI.bike, rx:prescribe(EXI.bike, null, ${E}), eqIds:['bike']}).text)`), 'Первая запись. Отметьте, сколько секунд получилось.');
  setup(m, {goal:'mass'});
  assert.match(m.get(`rxHtml({ex:EXI.bike, rx:prescribe(EXI.bike, null, ${E})})`), /отдых/, 'интервалы — с отдыхом, как раньше');
});

test('мелочи: комментарии к источникам (Dora 2021, Ekstrom 2003) и английские тексты о здоровье — живые', () => {
  const fs = require('node:fs'), path = require('node:path'), src = f => fs.readFileSync(path.join(__dirname, '../src/js', f), 'utf8');
  /* Михаил Аркадьевич 8, 9 */
  assert.match(src('11-planner.js'), /у 16\s+здоровых молодых мужчин в одном упражнении — разгибании ног в тренажёре, 6 подходов по 8 повторов/);
  assert.doesNotMatch(src('11-planner.js'), /у 14\s+здоровых/);
  assert.match(src('09d-catalog-muscles.js'), /79 % MVIC — Ekstrom и др\., 2003/);
  assert.doesNotMatch(src('09d-catalog-muscles.js'), /79 % MVIC — по McCabe/);
  /* Mike 8: скорая, перерыв, поворот на опорной ноге, отметки в плашке */
  const en = loadApp({lang:'en'});
  assert.match(en.get('HEART_STOP'), /call 911 \(or your local emergency number\) right away\.$/);
  assert.doesNotMatch(en.get('HEART_STOP'), /ambulance/);
  const dict = JSON.parse(fs.readFileSync(path.join(__dirname, '../i18n/en.json'), 'utf8')), vals = Object.values(dict).join('\n');
  for (const w of ['a {g} break', 'turning over the standing leg', 'No peak load on', 'lower back with a herniated disc', 'knee after surgery']) assert(!vals.includes(w), w);
  const sub = (k, o) => Object.entries(o).reduce((t, [a, b]) => t.replace('{' + a + '}', b), dict[k]);
  assert.equal(sub('Последняя запись {d}, перерыв {g}. Первую тренировку проведите на весах на {p}% ниже прежних — они уже подставлены в карточки и на экран тренировки; дальше возвращайтесь по правилу прибавок.', {d:'Dec 4', g:'39 days', p:15}).slice(0, 40), 'Your last workout was Dec 4 — 39 days ag');
  assert.equal(en.get(`(S.protect = ['disc', 'kneeOp'], ensureProtect(S), 'x' + hitsText(protectShown()))`), 'xlower back (herniated disc) and knee (after surgery)');
  assert.match(en.get(`STRICT_NOTE.kneeOp`), /^After knee surgery, also no pivoting on your planted leg;/);
});
