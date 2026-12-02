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
    ru:{sugar:'Если вы принимаете инсулин или таблетки, которые усиливают выделение инсулина, сахар может упасть во время занятия и в ближайшие часы после него: держите под рукой быстрые углеводы (сок, сахар, глюкозу в таблетках). Спросите врача, относятся ли ваши таблетки к таким и нужно ли менять дозу или еду в дни тренировок.',
      heat:'Мочегонные и бета-блокаторы мешают телу охлаждаться: пейте воду до, во время и после занятия, если врач не ограничил вам питьё, а в жару и духоту занимайтесь легче и короче. Если питьё ограничено, спросите врача, сколько пить в дни тренировок и в жару.',
      bp:'Если вы принимаете лекарства от давления, заканчивайте занятие постепенно — несколько минут спокойного шага.'},
    en:{sugar:'If you take insulin or pills that make your body release more insulin, your blood sugar can drop during a workout and for hours afterward: keep fast-acting carbs on hand (juice, sugar, glucose tablets). Ask your doctor whether your pills are one of these and whether to adjust your dose or meals on training days.',
      heat:'Diuretics and beta-blockers make it harder for your body to cool down: drink water before, during and after your workout unless your doctor has told you to limit fluids, and go lighter and shorter when it’s hot or humid. If your fluids are limited, ask your doctor how much to drink on training days and in hot weather.',
      bp:'If you take blood pressure medication, end your workout gradually — finish with a few minutes of easy walking.'}
  };
  for (const lang of ['ru', 'en']) {
    const a = loadApp({lang}), t = T[lang];
    const box = h => a.get(`(() => { S.health = ${JSON.stringify(h)}; ensureHealth(S); return healthHtml(); })()`).replace(/&#39;|&rsquo;/g, '’');
    const n = (s, w) => s.split(w).length - 1;
    /* «Лекарства» — все три строки */
    const meds = box(['meds']); for (const k of ['sugar', 'heat', 'bp']) assert.equal(n(meds, t[k]), 1, `${lang} meds ${k}`);
    /* одно «давление» — вода и заминка, без сахара (решение владельца, вопрос 3) */
    const heart = box(['heart']); assert.equal(n(heart, t.heat), 1); assert.equal(n(heart, t.bp), 1); assert.equal(n(heart, t.sugar), 0, lang);
    /* обе отметки — каждая строка один раз */
    const both = box(['heart', 'meds']); for (const k of ['sugar', 'heat', 'bp']) assert.equal(n(both, t[k]), 1, `${lang} both ${k}`);
    /* без этих отметок — нет */
    for (const h of [['chronic'], ['pregnant', 'surgery'], ['chest'], ['dizzy']]) { const s = box(h); for (const k of ['sugar', 'heat', 'bp']) assert.equal(n(s, t[k]), 0, `${lang} ${h} ${k}`); }
    /* прежние формулировки ушли */
    assert.doesNotMatch(meds, lang === 'ru' ? /таблетки, которые снижают сахар/ : /pills that lower blood sugar/);
  }
});
