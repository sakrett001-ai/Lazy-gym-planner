'use strict';
/* 4.125, часть Б — безопасность (замечания пятого прогона тестеров к сборке 4.124.0: Елена Н1–Н10, Галина Ивановна Н1–Н2,
   Михаил Аркадьевич Н4; решения владельца 09.12.2026): после «Больно» — не то же движение тяжелее; «Больно» посреди тренировки;
   план по ссылке после «Нет» — нагрузка «Бережно»; кнопки вопроса «Врач разрешил?»; «Что беречь» по ссылке — предложением;
   реабилитация (тяга эспандера сидя при грыже, подъём на носки с гантелями, заголовок дня после операции на колене, «✓ В плане»).
   Экран (плашка «Больно», диктор, окно ссылки) — tools/ui-check-4125b.mjs. */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {loadApp} = require('./lang-model');
const {loadModel} = require('./biomechanics-audit');

const model = () => {
  const m = loadModel({fullApp:true, storage:{}});
  Object.assign(m.get('globalThis'), {CompressionStream, DecompressionStream, Blob, TextEncoder, TextDecoder});
  m.get('renderSetup=()=>{}; renderPlan=()=>{}; logRefresh=()=>{}; LOG.mode="local";');
  m.json = e => JSON.parse(m.get(`JSON.stringify(${e})`));
  return m;
};
/* дом: снаряды — equip; отметки Елены по умолчанию (колени после операции, грыжа диска) */
const setup = (m, {equip = ['db', 'band', 'abwheel'], place = 'home', goal = 'gentle', level = 'beg', groups = ['glutes', 'hams', 'chest', 'back'], protect = ['knees', 'kneeOp', 'lumbar', 'disc'],
  health = [], mode = 'single', seed = 7, pain = null, extra = ''} = {}) =>
  m.get(`S.places = PLACE_DEFAULTS.map(p => ({...p, equip:p.equip.slice()})); S.places.find(p => p.id === 'home').equip = ${JSON.stringify(equip)};
    S.place = ${JSON.stringify(place)}; S.adapt = null; ensurePlaces(S);
    Object.assign(S, {mode:${JSON.stringify(mode)}, goal:${JSON.stringify(goal)}, format:'classic', level:${JSON.stringify(level)}, count:6, days:3, split:'full', week:1, day:0,
      groups:${JSON.stringify(groups)}, protect:${JSON.stringify(protect)}, health:${JSON.stringify(health)}, medOk:${JSON.stringify(health.join(','))}, customs:[], custom:null, gen:null,
      pain:${JSON.stringify(pain)}, seed:${seed}, swaps:{}});
    swaps = S.swaps; rerollMsg = null; ensureProtect(S); ensurePain(S); ensureHealth(S); ensureCustoms(S); ${extra}`);
const pained = id => ({off:[id], log:[{d:'2026-12-09', id, how:'removed'}], pend:[]});
/* замены на экране тренировки после «Больно» (workout.painFrom) и обычной «Заменить» */
const swapIds = (m, id, pain) => m.json(`(() => { workout = ${pain ? `{painFrom:${JSON.stringify(id)}}` : 'null'}; const o = swapOptions(EXI[${JSON.stringify(id)}], {items:[], E:effEquip(S.equip)}); workout = null; return o.close.concat(o.far).map(r => r.ex.id); })()`);

/* ---------- п. 1: после «Больно» — не то же движение тяжелее ---------- */
test('«Больно»: тяжёлые варианты того же движения — по лестнице сложности, уровню и одной ноге без снаряда; лёгкие и другое движение остаются', () => {
  const m = model(), heavy = id => m.json(`painHeavy(${JSON.stringify(id)})`).sort(), same = id => m.json(`painSame(${JSON.stringify(id)})`);
  /* мостик (Елена Н1): на одной ноге и со штангой — тяжелее; мостик с мини-петлёй — то же движение (4.119) */
  assert.deepEqual(heavy('bandbridge'), ['glutebridge1', 'hipthrust']);
  assert.deepEqual(heavy('bridge'), ['glutebridge1', 'hipthrust']);
  assert(same('bandbridge').includes('bridge') && same('bandbridge').includes('glutebridge1'));
  /* отжимания от стены (Галина Ивановна Н1): все ступени выше по лестнице, широкие (уровень) и узкие (та же лестница, хоть и на трицепс) */
  for (const id of ['inclinepush', 'kneepush', 'pushup', 'widepush', 'diamond', 'archer']) assert(same('wallpush').includes(id), 'wallpush → ' + id);
  /* обратно — легче: после «Больно» в отжиманиях от пола остаются с колен, с руками на возвышении, от стены */
  for (const id of ['wallpush', 'inclinepush', 'kneepush']) assert(!same('pushup').includes(id), 'pushup → ' + id);
  /* ещё пары из каталога: подъём на носки → на одной ноге; тяга полотенца → австралийские подтягивания и подтягивания;
     присед без веса → выпады и присед со штангой; жим ногами → присед со штангой и гакк-присед */
  assert.deepEqual(heavy('calfraise'), ['calf1']); assert.deepEqual(heavy('calf1'), []);
  for (const id of ['invrow', 'tablerow', 'pullup']) assert(heavy('towelrow').includes(id), 'towelrow → ' + id);
  assert(!same('invrow').includes('towelrow'), 'австралийские → тяга полотенца — легче');
  for (const id of ['lunge', 'squat']) assert(heavy('airsquat').includes(id), 'airsquat → ' + id);
  assert(!heavy('airsquat').includes('goblet'), 'гоблет-присед — тот же уровень, вес выбирают сами');
  for (const id of ['squat', 'hacksquat']) assert(heavy('legpress').includes(id), 'legpress → ' + id);
  /* с гирей в одной руке — не «тяжелее»: вес выбирают сами; другое движение на те же мышцы — не трогаем */
  assert(!heavy('dbbench').includes('kbfloorpress'));
  for (const id of ['bandabduct', 'cablekickback', 'glutekick'].filter(id => m.get(`!!EXI.${id}`))) assert(!same('bridge').includes(id), 'bridge → ' + id);
  assert.deepEqual(heavy('latraise'), []);
});

test('«Больно» → «Заменить»: ни мостика на одной ноге, ни отжиманий от пола; обычная «Заменить» — как раньше; нечем — пусто (тогда «Убрать»)', () => {
  const m = model();
  setup(m);
  for (const id of ['bandbridge', 'bridge']) {
    assert(swapIds(m, id, false).includes('glutebridge1'), 'обычная замена мостика — с мостиком на одной ноге: ' + swapIds(m, id, false));
    assert.deepEqual(swapIds(m, id, true).filter(x => ['bridge', 'bandbridge', 'glutebridge1', 'hipthrust'].includes(x)), [], id);
  }
  /* Галина Ивановна: дом, гантели, «Колени» */
  setup(m, {equip:['db'], protect:['knees'], groups:['chest', 'back', 'glutes']});
  assert(swapIds(m, 'wallpush', false).includes('pushup'));
  assert.deepEqual(swapIds(m, 'wallpush', true).filter(x => ['pushup', 'widepush', 'diamond', 'kneepush', 'inclinepush', 'archer'].includes(x)), []);
  /* лёгкий вариант после «Больно» — можно: в отжиманиях от пола остаются с колен и от стены */
  setup(m, {equip:['db', 'bench'], protect:[], goal:'mass', level:'mid', groups:['chest']});
  const after = swapIds(m, 'pushup', true);
  assert(after.includes('kneepush') || after.includes('wallpush') || after.includes('inclinepush'), after.join());
  assert(!after.includes('widepush') && !after.includes('diamond') && !after.includes('archer'), after.join());
  /* текст списка, когда после «Больно» заменить нечем */
  setup(m);
  const html = m.get(`(() => { plan = buildPlan({}); workout = {painFrom:'bandbridge'}; const s = swapPickHtml({ex:EXI.bandbridge, slot:0, name:'x'}); workout = null; return s; })()`);
  assert.match(html, /После «Больно» замены нет: другие варианты этого движения тяжелее, уже в плане или здесь недоступны\. Уберите упражнение из плана\./);
});

test('после «Больно → Убрать»: тяжёлые варианты не подбираются ни в плане, ни в «Другом варианте», ни в программе; причина — словами; в параметрах — что именно', () => {
  const m = model(), banned = ['bandbridge', 'bridge', 'glutebridge1', 'hipthrust'];
  const ids = () => m.json('(buildPlan().items || []).map(it => it.ex.id)');
  /* без «больно» мостик на одной ноге в плане бывает — проверка не пустая */
  const seen = new Set();
  for (const seed of [1, 7, 23, 51]) { setup(m, {protect:[], groups:['glutes', 'hams'], equip:['db', 'band', 'bb', 'bench'], seed}); for (const id of ids()) seen.add(id); }
  assert(seen.has('glutebridge1') || seen.has('hipthrust'), [...seen].join());
  for (const seed of [1, 7, 23, 51]) {
    setup(m, {protect:[], groups:['glutes', 'hams'], equip:['db', 'band', 'bb', 'bench'], seed, pain:pained('bandbridge')});
    assert.deepEqual(ids().filter(id => banned.includes(id)), [], 'seed ' + seed);
    for (let k = 0; k < 3; k++) { m.get('rerollPlan()'); assert.deepEqual(ids().filter(id => banned.includes(id)), [], `seed ${seed}, «Другой вариант» ${k + 1}`); }
  }
  setup(m, {protect:[], groups:['glutes', 'hams'], equip:['db', 'band', 'bb', 'bench'], mode:'program', pain:pained('bandbridge')});
  assert.deepEqual(m.json('buildProgram().days.flatMap(d => (d.plan.items || []).map(it => it.ex.id))').filter(id => banned.includes(id)), [], 'неделя (Елена Н1: мостик на одной ноге в среду и пятницу)');
  setup(m, {pain:pained('bandbridge')});
  assert.equal(m.get('unfitWhy(EXI.glutebridge1)'), 'то же движение, что «Ягодичный мостик с мини-петлёй», но тяжелее: вы отметили «больно»');
  assert.equal(m.get('unfitWhy(EXI.bridge)'), 'то же движение, что «Ягодичный мостик с мини-петлёй»: вы отметили «больно»');
  assert.equal(m.get(`painSameLine('bandbridge')`), 'То же движение тоже не подбирается: Ягодичный мостик. Более тяжёлые варианты этого движения — тоже: Ягодичный мост со штангой, Ягодичный мостик на одной ноге.');
  const list = m.get('painListHtml()');
  assert.match(list, /Вместе с ними не подбирается то же движение с другим снарядом или хватом: Ягодичный мостик\./);
  assert.match(list, /И не подбираются более тяжёлые варианты того же движения: Ягодичный мост со штангой, Ягодичный мостик на одной ноге\./);
  /* «Вернуть» в параметрах снимает и тяжёлые варианты */
  m.get(`painReturn('bandbridge')`);
  assert.equal(m.get('painOff(EXI.glutebridge1)'), false);
  /* английский — без кириллицы */
  const en = loadApp({lang:'en'});
  en.get(`S.pain = {off:['bandbridge'], log:[], pend:[]}; ensurePain(S);`);
  assert.doesNotMatch(en.get(`painSameLine('bandbridge') + unfitWhy(EXI.glutebridge1)`), /[А-Яа-яЁё]/);
});

/* ---------- п. 4, 5: план по ссылке после «Нет» — нагрузка «Бережно»; кнопки вопроса о враче ---------- */
test('план по ссылке, «Нет — добавить как «Бережно»»: подходы, повторы, отдых, темп и вес автора сняты, уровень — получателя; в плане — 12–15', () => {
  const m = model();
  setup(m, {place:'gym', protect:['knees', 'kneeOp', 'lumbar', 'disc'], health:['surgery'], level:'beg'});
  /* план знакомой: «Сила», «Опытный» (Елена Н2) */
  const file = {format:'lazy-gym-planner/plans', version:1, plans:[{name:'Сила', goal:'strength', format:'classic', level:'adv', week:3,
    items:[{id:'rdl', sets:4, reps:'3–5', rest:180, kg:100}, {id:'legpresshigh', sets:3, reps:'6–8', rest:120, tempo:'2-0-1-0'}, {id:'bbrow', sets:4, reps:'3–5', rest:180}, {id:'bbbench', sets:3, reps:'6–8', rest:120}]}]};
  m.get(`globalThis.__r = readPlanFile(${JSON.stringify(JSON.stringify(file))})`);
  assert.deepEqual(m.json('planInGoalNeed(__r.plans, null).goals'), ['strength']);
  const p = m.json(`planInGoalApply(__r.plans, 'gentle')[0]`);
  assert.equal(p.goal, 'gentle'); assert.equal(p.level, 'beg'); assert.equal(p.week, undefined);
  for (const it of p.items) for (const k of ['sets', 'reps', 'rest', 'tempo', 'kg']) assert.equal(it[k], undefined, `${it.id}.${k}`);
  /* добавили и открыли: нагрузка «Бережно» — 12–15 повторов, отдых не больше 1,5 мин, уровень получателя */
  m.get(`(() => { const [c] = addPlans(__r.plans); const prev = S.mode; S.mode = 'custom'; switchModeSettings(prev); openCustom(c.id); plan = buildPlan({}); })()`);
  const rx = m.json(`plan.items.map(it => [it.ex.id, it.rx.reps, it.rx.rest, it.rx.tempo || ''])`);
  assert(rx.length >= 2, JSON.stringify(rx));
  for (const [id, reps, rest] of rx) { assert.equal(reps, '12–15', id); assert(rest <= 90, `${id}: отдых ${rest}`); }
  assert.deepEqual(m.json('[S.goal, S.level]'), ['gentle', 'beg']);
  /* «Да, врач разрешил» — как у автора */
  m.get(`globalThis.__r = readPlanFile(${JSON.stringify(JSON.stringify(file))})`);
  const ok = m.json(`planInGoalApply(__r.plans, 'ok')[0]`);
  assert.deepEqual([ok.goal, ok.level, ok.items[0].sets, ok.items[0].reps], ['strength', 'adv', 4, '3–5']);
});

test('вопрос «Врач разрешил такую нагрузку?»: главная — «Нет — …», «Да, врач разрешил» — рамкой; слова под новые кнопки (ru, en)', () => {
  for (const lang of ['ru', 'en']) {
    const a = loadApp({lang});
    a.get(`S.goal = 'gentle'; S.protect = ['kneeOp']; ensureProtect(S); goalAsk = {to:'strength'}`);
    const params = a.get('goalAskHtml()'), btns = [...params.matchAll(/<button type="button" class="(btn[^"]*)" ([^>]*)>([^<]*)<\/button>/g)].map(x => [x[1], x[2].split(' ')[0], x[3]]);
    const link = a.get(`askBlockHtml('pi-goal-ask', ['strength'], goalAskMarks(), ASK_GENTLE_PLAN, 'data-pi-goal="ok"', 'data-pi-goal="gentle"', ASK_NO_PLAN)`);
    const copy = a.get(`askBlockHtml('jr-goal-ask', ['mass'], goalAskMarks(), ASK_GENTLE_COPY, 'data-jr-goal="ok"', 'data-jr-goal="gentle"', ASK_NO_COPY)`);
    const first = h => (h.match(/<button type="button" class="(btn[^"]*)" ([^ >]*)/) || []).slice(1);
    assert.deepEqual(btns.map(b => b.slice(0, 2)), [['btn', 'data-goal-no="1"'], ['btn btn-2', 'data-goal-ok="strength"']], lang);
    assert.deepEqual(first(link), ['btn', 'data-pi-goal="gentle"']); assert.deepEqual(first(copy), ['btn', 'data-jr-goal="gentle"']);
    if (lang === 'ru') {
      assert.deepEqual(btns.map(b => b[2]), ['Нет — оставить «Бережно»', 'Да, врач разрешил — «Сила»']);
      assert.match(link, />Нет — добавить как «Бережно»<\/button><button type="button" class="btn btn-2" data-pi-goal="ok"[^>]*>Да, врач разрешил — «Сила»</);
      assert.match(copy, />Нет — восстановить с «Бережно»</);
      assert.match(link, /Если врач не разрешал или вы не уверены — «Нет»: план добавится с нагрузкой «Бережно» \(лёгкий вес, 12–15 повторов\) и вашим уровнем\./);
      assert.doesNotMatch(link + copy + params, /«Отмена»|>Отмена</);
      /* смена между целями не «Бережно»: «Нет» оставляет ту, что выбрана сейчас */
      a.get(`S.goal = 'mass'; goalAsk = {to:'strength'}`);
      assert.match(a.get('goalAskHtml()'), />Нет — оставить «Масса»</);
    } else assert.doesNotMatch((params + link + copy).replace(/<[^>]+>/g, ' '), /[А-Яа-яЁё]/, lang);
  }
});

/* ---------- п. 6: «Что беречь» по ссылке — предложением ---------- */
test('ссылка несёт «Что беречь» автора предложением (версия 2), «Здоровье» — нет; старые ссылки без отметок — как раньше', async () => {
  const m = model();
  setup(m, {place:'home', protect:['knees', 'kneeOp', 'lumbar', 'disc'], health:['surgery', 'doctor']});
  m.get('plan = buildPlan({})');
  const obj = m.json('currentLinkObject()');
  assert.deepEqual(obj.offer, {protect:['lumbar', 'disc', 'knees', 'kneeOp']});
  assert(obj.plans.every(p => !p.protect), 'у самих планов отметок нет — только предложение');
  const code = await m.get('planLinkEncode')(obj);
  const zlib = require('node:zlib'), dense = JSON.parse(zlib.inflateRawSync(Buffer.from(code.slice(1).replace(/-/g, '+').replace(/_/g, '/'), 'base64')).toString('utf8'));
  assert.equal(dense[0], 2, 'с отметками — версия 2'); assert.deepEqual(dense[3], ['lumbar', 'disc', 'knees', 'kneeOp']);
  assert.doesNotMatch(JSON.stringify(dense), /surgery|doctor|health/, 'ответов «Здоровье» в ссылке нет');
  const r = JSON.parse(JSON.stringify(await m.get('readPlanLink')(code)));
  assert.equal(r.error, undefined); assert.equal(r.newer, false); assert.deepEqual(r.offer, ['lumbar', 'disc', 'knees', 'kneeOp']);
  /* без отметок — версия 1 и без предложения: прежние версии приложения читают её без предупреждения */
  setup(m, {place:'home', protect:[]}); m.get('plan = buildPlan({})');
  const plainObj = m.json('currentLinkObject()'); assert.equal(plainObj.offer, undefined);
  const code1 = await m.get('planLinkEncode')(plainObj), d1 = JSON.parse(zlib.inflateRawSync(Buffer.from(code1.slice(1).replace(/-/g, '+').replace(/_/g, '/'), 'base64')).toString('utf8'));
  assert.equal(d1[0], 1); assert.equal(d1.length <= 3, true);
  const r1 = JSON.parse(JSON.stringify(await m.get('readPlanLink')(code1))); assert.equal(r1.error, undefined); assert.equal(r1.offer, undefined); assert.equal(r1.newer, false);
  /* «j» (браузер без сжатия) — то же предложение в файле плана; незнакомые отметки — мимо */
  const j = 'j' + m.get('b64uEncode')(Buffer.from(JSON.stringify({...obj, offer:{protect:['kneeOp', 'constructor', 'xx']}})));
  assert.deepEqual(JSON.parse(JSON.stringify(await m.get('readPlanLink')(j))).offer, ['knees', 'kneeOp']);
  /* «Поделиться» своих планов — то же предложение (отметки планов и свои) */
  setup(m, {place:'home', protect:['lumbar'], extra:`S.customs = [{id:'c1', name:'Пациент', items:[{id:'bridge'}], protect:['kneeOp']}]; S.custom = 'c1'; ensureCustoms(S);`});
  const share = await m.get('plansShareText')(m.get('S.customs'), '');
  const dense2 = JSON.parse(zlib.inflateRawSync(Buffer.from(share.url.split('#plan=')[1].slice(1).replace(/-/g, '+').replace(/_/g, '/'), 'base64')).toString('utf8'));
  assert.deepEqual(dense2[3], ['lumbar', 'knees', 'kneeOp']);
  assert.match(share.text, /Открыть план в Lazy Gym Planner: https:\/\/\S+#plan=y[A-Za-z0-9_-]+$/, 'текст «Поделиться» — со ссылкой в конце');
});

test('окно «План по ссылке»: «Автор плана отметил: … Отметить и у вас?» — то, чего у получателя нет; само не отмечается; напоминание о «Здоровье»', () => {
  const m = model();
  /* не первый запуск: отметки получателя — в параметрах (первый запуск — в окне, tools/ui-check-4125b.mjs) */
  m.get('FR.done = true');
  setup(m, {protect:['lumbar'], health:[]});
  m.get(`planIn = {link:true, plans:[{name:'П', items:[{id:'bridge'}]}], offer:['lumbar', 'disc', 'knees', 'kneeOp'], unknown:[]}`);
  assert.deepEqual(m.json('linkOffer()'), ['disc', 'knees', 'kneeOp'], 'то, что уже отмечено, не предлагается');
  const html = m.get('planInMarksHtml(planIn)');
  assert.match(html, /Автор плана отметил в «Что беречь»: грыжа диска \(поясница\), после операции на колене\. Отметить и у вас\?/);
  assert.match(html, /data-pi-offer="yes"[^>]*>Да, отметить у меня<\/button><button type="button" class="btn btn-2" data-pi-offer="no"[^>]*>Нет</);
  assert.match(html, /Если есть ограничения по здоровью — отметьте «Здоровье» в параметрах\./);
  assert.deepEqual(m.json('S.protect'), ['lumbar'], 'окно само ничего не отмечает');
  /* всё уже отмечено, «Здоровье» отмечено — ни предложения, ни напоминания */
  setup(m, {protect:['knees', 'kneeOp', 'lumbar', 'disc'], health:['surgery']});
  assert.equal(m.get(`planInMarksHtml({link:true, plans:[{name:'П', items:[]}], offer:['disc', 'kneeOp'], unknown:[]})`), '');
  /* файл, а не ссылка: напоминания о «Здоровье» нет (файл несёт отметки сам) */
  setup(m, {protect:[], health:[]});
  assert.doesNotMatch(m.get(`planInMarksHtml({plans:[{name:'П', items:[]}], unknown:[]})`), /Здоровье/);
  const en = loadApp({lang:'en'});
  en.get(`FR.done = true; planIn = {link:true, plans:[{name:'P', items:[]}], offer:['kneeOp', 'knees'], unknown:[]}`);
  assert.doesNotMatch(en.get('planInMarksHtml(planIn)').replace(/<[^>]+>/g, ' '), /[А-Яа-яЁё]/);
});

/* ---------- п. 7: реабилитация ---------- */
test('грыжа диска: тяга эспандера к поясу сидя не подбирается (в атласе — почему и чем заменить); при одной «Пояснице» — как раньше', () => {
  const m = model();
  setup(m, {protect:['lumbar', 'disc'], groups:['back'], equip:['db', 'band']});
  assert.equal(m.get('fitsBody(EXI.bandrow)'), false);
  assert.equal(m.get('unfitWhy(EXI.bandrow)'), 'сидя на полу с прямыми ногами — грыжа диска (поясница)');
  assert.match(m.get('stressLead(EXI.bandrow) + stressNoneText(EXI.bandrow)'), /Похожее упражнение стоя — «Тяга полотенца у двери»\./);
  for (const seed of [1, 7, 23, 51]) { m.get(`S.seed = ${seed}`); assert(!m.json('(buildPlan().items || []).map(it => it.ex.id)').includes('bandrow'), 'seed ' + seed); }
  setup(m, {protect:['lumbar', 'disc'], groups:['back', 'chest'], equip:['db', 'band'], mode:'program'});
  assert(!m.json('buildProgram().days.flatMap(d => (d.plan.items || []).map(it => it.ex.id))').includes('bandrow'));
  /* свой план с ней — замена (тяга полотенца у двери) */
  setup(m, {protect:['lumbar', 'disc'], equip:['db', 'band'], mode:'custom', extra:`S.customs = [{id:'c1', name:'Т', items:[{id:'bandrow'}]}]; S.custom = 'c1'; ensureCustoms(S); openCustom('c1');`});
  assert.deepEqual(m.json('buildPlan({}).items.map(it => it.ex.id)'), ['towelrow']);
  /* одна «Поясница» или без отметок — подбирается, совет техники остаётся */
  setup(m, {protect:['lumbar'], groups:['back'], equip:['db', 'band']});
  assert.equal(m.get('fitsBody(EXI.bandrow)'), true);
  assert.equal(m.get('discTip(EXI.bandrow)'), 'Бережём поясницу: сядьте на возвышение или согните колени, поясница ровная.');
});

test('подъём на носки стоя с гантелями при грыже и «Пояснице» — совет в карточке «без гантелей или сидя»; меток и порогов не меняли', () => {
  for (const lang of ['ru', 'en']) {
    const a = loadApp({lang});
    const tip = mark => a.json(`(() => { S.protect = ${JSON.stringify(mark)}; ensureProtect(S); return previewItem('calfraise').rx.notes; })()`);
    if (lang === 'ru') {
      assert(tip(['disc']).includes('При грыже диска: без гантелей или сидя — вес в руках давит на позвоночник сверху.'));
      assert(tip(['lumbar']).includes('Бережём поясницу: без гантелей или сидя — вес в руках давит на позвоночник сверху.'));
      assert(!tip(['knees']).some(n => /гантел/.test(n)) && !tip([]).some(n => /гантелей или сидя/.test(n)));
    } else assert.doesNotMatch(tip(['disc']).join(' '), /[А-Яа-яЁё]/);
    /* метка нагрузки у подъёма на носки — как была (порог не трогали) */
    assert.equal(a.get(`(() => { S.protect = ['disc']; ensureProtect(S); return protectHits(EXI.calfraise).length; })()`), 0);
  }
});

test('после операции на колене: заголовок дня — только нагруженные мышцы; квадрицепсу нечем — «Квадрицепс после операции — по программе реабилитолога»', () => {
  const m = model();
  setup(m, {mode:'program', groups:['quads', 'chest', 'back', 'shoulders', 'biceps', 'abs', 'hams', 'glutes', 'triceps', 'calves'], equip:['db', 'band', 'abwheel']});
  const days = m.json(`buildProgram().days.map(d => ({all:d.plan.groups || [], shown:dayLoadedGroups(d.plan, d.plan.groups || DAY_T[d.tid].g), quads:(d.plan.items || []).some(it => groupsOf(it.ex).has('quads')), warn:d.plan.items ? warnHtml(d.plan) : ''}))`);
  assert(days.some(d => d.all.includes('quads')), 'в дне есть квадрицепс по плану');
  for (const d of days) {
    if (!d.all.includes('quads')) continue;
    assert.equal(d.shown.includes('quads'), d.quads, JSON.stringify(d.shown));
    if (!d.quads) { assert.match(d.warn, /Квадрицепс после операции — по программе реабилитолога\./); assert.doesNotMatch(d.warn, /нечем нагрузить: [^.<]*квадрицепс/); }
  }
  /* без операции — заголовок прежний там, где мышцы нагружены, строки о реабилитации нет */
  setup(m, {mode:'program', protect:[], groups:['quads', 'chest', 'back'], equip:['db', 'band']});
  const d0 = m.json(`(d => ({shown:dayLoadedGroups(d.plan, d.plan.groups), warn:warnHtml(d.plan)}))(buildProgram().days[0])`);
  assert(d0.shown.includes('quads')); assert.doesNotMatch(d0.warn, /реабилитолога/);
});

test('«Добавить упражнение» своего плана: в плане, но не вошло («нечем заменить») — не «✓ В плане», а как есть', () => {
  const m = model();
  setup(m, {protect:['knees'], mode:'custom', equip:['db'], extra:`S.customs = [{id:'c1', name:'П', items:[{id:'airsquat'}, {id:'dbbench'}]}]; S.custom = 'c1'; ensureCustoms(S); openCustom('c1'); plan = buildPlan({});`});
  assert(m.json('plan.lost.map(ex => ex.id)').includes('airsquat'), m.json('plan.lost.map(ex => ex.id)').join());
  const row = id => m.get(`customRowHtml(EXI.${id}, effEquip(S.equip))`);
  assert.match(row('airsquat'), />Не вошло: нечем заменить<\/button>/); assert.doesNotMatch(row('airsquat'), /✓ В плане/);
  assert.match(row('dbbench'), />✓ В плане<\/button>/);
});
