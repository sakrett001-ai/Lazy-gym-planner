'use strict';
/* 4.125, часть А — безопасность: медицина (пятый прогон тестеров, сборка 4.124.0: Михаил Аркадьевич Н1–Н3, Н5–Н9, Игорь Н6;
   решения владельца 09.12.2026). Экран (строка дыхания и заминки, поля пульса, «пульс не снижается», кардио в минутах) —
   tools/ui-check-4125a.mjs. */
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
/* место: зал (всё), дом по умолчанию (гантели, эспандер, ролик) или дом с турником и штангой; medOk — «Врач разрешил» нажато */
const setup = (m, {place = 'gym', home = null, goal = 'mass', format = 'classic', level = 'mid', groups = ['quads', 'hams', 'glutes', 'abs'], health = [], mode = 'single', seed = 7, days = 3} = {}) =>
  m.get(`S.places = PLACE_DEFAULTS.map(p => ({...p, equip:p.equip.slice()})); ${home ? `S.places.find(p => p.id === 'home').equip = ${JSON.stringify(home)};` : ''}
    S.place = ${JSON.stringify(place)}; S.adapt = null; ensurePlaces(S);
    Object.assign(S, {mode:${JSON.stringify(mode)}, goal:${JSON.stringify(goal)}, format:${JSON.stringify(format)}, level:${JSON.stringify(level)}, dur:'mid', count:6, days:${days}, split:'full', week:1, day:0,
      groups:${JSON.stringify(groups)}, protect:[], health:${JSON.stringify(health)}, medOk:${JSON.stringify(health.join(','))}, customs:[], custom:null, gen:null, pain:null, seed:${seed}, swaps:{}});
    swaps = S.swaps; rerollMsg = null; ensureProtect(S); ensurePain(S); ensureHealth(S); ensureDur(S);`);
const planIds = m => m.json('(buildPlan().items || []).map(it => it.ex.id)');
const swapIds = m => m.json('(p => p.items.flatMap(it => swapCandidates(it.ex, p).map(ex => ex.id)))(buildPlan())');
const plain = html => String(html).replace(/<[^>]+>/g, ' ').replace(/&#39;|&rsquo;/g, '’').replace(/\s+/g, ' ').trim();

/* ---------- 1. ролик, вис с подъёмом ног, снаряд на животе (Михаил Аркадьевич Н1) ---------- */
test('признаки: ролик под руками, вис, снаряд на животе — где срабатывают и где молчат (весь каталог)', () => {
  const m = model();
  assert.deepEqual(m.json('EX.filter(e => stressRollFall(e)).map(e => e.id).sort()'), ['rollout']);
  assert.deepEqual(m.json('EX.filter(e => stressHang(e)).map(e => e.id).sort()'), ['chinup', 'hang', 'hangknee', 'legraise', 'pullup']);
  assert.deepEqual(m.json('EX.filter(e => stressBellyLoad(e)).map(e => e.id).sort()'), ['hipthrust']);
  /* молчат: брусья и гравитрон (кисти ниже плеч), «капитанский стул» (спина на опоре), планка, отжимания, мостики */
  for (const id of ['dip', 'assistdip', 'assistpull', 'captainraise', 'plank', 'pushup', 'bridge', 'bandbridge', 'glutebridge1', 'nordic', 'burpee', 'invrow'])
    assert.equal(m.get(`stressRollFall(EXI.${id}) || stressHang(EXI.${id}) || stressBellyLoad(EXI.${id})`), false, id);
  /* прежние признаки не менялись: падение вперёд на руки — только скандинавские сгибания и бёрпи */
  assert.deepEqual(m.json('EX.filter(e => stressFallCatch(e)).map(e => e.id).sort()'), ['burpee', 'nordic']);
});

/* 4.127 (решение владельца 11.12.2026): при беременности — весь вис (подтягивания, вис), не только подъём ног в висе */
const PREG_BAN = ['rollout', 'legraise', 'hangknee', 'hipthrust', 'pullup', 'chinup', 'hang'];
test('беременность: ни ролика, ни подъёма ног и коленей в висе, ни ягодичного моста со штангой — при любой цели, после «Врач разрешил», в «Другом варианте», «Заменить», программе и своём плане; без отметки — есть', () => {
  const m = model(), seen = new Set();
  for (const [place, home] of [['home', null], ['home', ['db', 'bb', 'band', 'abwheel', 'bench', 'pullup']], ['gym', null]])
    for (const goal of ['gentle', 'strength', 'mass', 'cut']) for (const format of ['classic', 'circuit']) for (const seed of [1, 23, 51]) {
      const tag = `${place}${home ? '+турник' : ''} ${goal} ${format} ${seed}`;
      setup(m, {place, home, goal, format, seed, health:['pregnant']});
      for (let k = 0; k < 3; k++) {
        assert.deepEqual(planIds(m).filter(id => PREG_BAN.includes(id)), [], `${tag}: план ${k}`);
        assert.deepEqual(swapIds(m).filter(id => PREG_BAN.includes(id)), [], `${tag}: «Заменить» ${k}`);
        m.get('rerollPlan()');
      }
      /* те же условия без отметки — для контроля, что проверка не пустая */
      setup(m, {place, home, goal, format, seed});
      for (let k = 0; k < 3; k++) { for (const id of planIds(m).concat(swapIds(m))) seen.add(id); m.get('rerollPlan()'); }
    }
  /* без отметки — подбираются (вис здесь не на что: мышц спины в этих планах нет; вис без отметок — tools/data-4127a.test.js) */
  assert.deepEqual(PREG_BAN.filter(id => !['pullup', 'chinup', 'hang'].includes(id) && !seen.has(id)), [], 'без отметки все подбираются или предлагаются заменой');
  /* программа на неделю — все дни */
  for (const goal of ['strength', 'mass']) {
    setup(m, {place:'gym', goal, mode:'program', health:['pregnant'], groups:['chest', 'back', 'shoulders', 'quads', 'adductors', 'hams', 'glutes', 'abs']});
    assert.deepEqual(m.json('buildProgram().days.flatMap(d => (d.plan.items || []).map(it => it.ex.id))').filter(id => PREG_BAN.includes(id)), [], goal);
  }
  /* свой план (от тренера): не попадают в тренировку, причина — словами */
  setup(m, {place:'gym', goal:'mass', mode:'custom', health:['pregnant']});
  m.get(`S.customs = [{id:'c1', name:'Тренер', items:[{id:'rollout'}, {id:'legraise'}, {id:'hipthrust'}, {id:'goblet'}]}]; S.custom = 'c1'; ensureCustoms(S);`);
  assert.deepEqual(planIds(m).filter(id => PREG_BAN.includes(id)), []);
  assert.equal(m.get('unfitWhy(EXI.rollout)'), 'беременность: можно упасть вперёд');
  for (const id of ['legraise', 'hangknee', 'pullup', 'chinup', 'hang']) assert.equal(m.get(`unfitWhy(EXI.${id})`), 'беременность: вис на перекладине', id);
  assert.equal(m.get('unfitWhy(EXI.hipthrust)'), 'беременность: снаряд лежит на животе');
  /* замены остаются: мостики, подъём ног лёжа, «мёртвый жук»; австралийские подтягивания — не вис (4.127: подтягивания и вис —
     не подбираются, решение владельца 11.12.2026) */
  assert.equal(m.get('healthOk(EXI.bridge) && healthOk(EXI.bandbridge) && healthOk(EXI.lyinglegraise) && healthOk(EXI.deadbug) && healthOk(EXI.invrow) && healthOk(EXI.latpull)'), true);
});

test('головокружения и обмороки: ролика нет при любой цели после «Врач осмотрел и разрешил»; правила беременности сюда не переносятся', () => {
  const m = model(), seen = new Set();
  for (const [place, home] of [['home', null], ['gym', null]]) for (const goal of ['gentle', 'strength', 'mass', 'cut']) for (const seed of [1, 7, 23]) {
    setup(m, {place, home, goal, seed, health:['dizzy']});
    assert.equal(m.get('medHold()'), false);
    for (let k = 0; k < 3; k++) {
      assert(!planIds(m).includes('rollout') && !swapIds(m).includes('rollout'), `${place} ${goal} ${seed} ${k}`);
      m.get('rerollPlan()');
    }
    setup(m, {place, home, goal, seed});
    for (const id of planIds(m).concat(swapIds(m))) seen.add(id);
  }
  assert(seen.has('rollout'), 'без отметки ролик подбирается');
  setup(m, {health:['dizzy']});
  assert.equal(m.get('unfitWhy(EXI.rollout)'), 'головокружения: можно упасть вперёд');
  /* 4.127: вис — и при головокружениях (решение владельца 11.12.2026); снаряд на животе — только беременность */
  assert.equal(m.get('healthOk(EXI.hipthrust) && healthOk(EXI.invrow)'), true);
  for (const id of ['legraise', 'hangknee', 'pullup', 'chinup', 'hang']) assert.equal(m.get(`unfitWhy(EXI.${id})`), 'головокружения: вис на перекладине', id);
});

test('беременность: плашка называет и вис с подъёмом ног, и мост со штангой (ru, en без кириллицы); прежняя строка — слово в слово', () => {
  for (const lang of ['ru', 'en']) {
    const a = loadApp({lang});
    const box = a.get(`(() => { S.health = ['pregnant']; ensureHealth(S); return healthHtml(); })()`);
    assert(box.includes(a.get('PREG_OUT')) && box.includes(a.get('PREG_OUT2')), lang);
    /* 4.127: вис — весь (подтягивания, подъём ног и коленей в висе) */
    if (lang === 'ru') assert.equal(a.get('PREG_OUT2'), 'Вис на перекладине (подтягивания, подъём ног и коленей в висе) и ягодичный мост со штангой тоже не подбираются: с перекладины можно сорваться, а гриф лежит на животе.');
    else assert.doesNotMatch(plain(box), /[А-Яа-яЁё]/);
  }
});

/* ---------- 2. дыхание: экран тренировки и плашка (Михаил Аркадьевич Н2) ---------- */
test('дыхание при давлении, сердце, беременности: на экране тренировки — без задержки (и строка на виду); без отметок и у упражнений без оговорки — своя строка', () => {
  const a = loadApp();
  const here = (health, id) => a.json(`(() => { S.health = ${JSON.stringify(health)}; ensureHealth(S); return breathHere(EXI.${id}); })()`);
  for (const id of ['squat', 'bbbench']) {
    assert.match(a.get(`EXI.${id}.breath`), /задержк/, id + ': своя строка советует задержку');
    for (const h of [['heart'], ['pregnant'], ['heart', 'pregnant', 'meds']]) {
      const b = here(h, id);
      assert.equal(b.tip, 'Выдох на усилии, без задержки дыхания.', `${id} ${h}`);
      assert.doesNotMatch(b.cue, /задержк/i); assert.match(b.cue, /Не задерживайте дыхание/); assert.match(b.cue, /Выдох на усилии/);
    }
    assert.match(here(['heart'], id).cue, /повышенное давление или болезни сердца/);
    /* без отметок и при других отметках — как раньше */
    for (const h of [[], ['dizzy'], ['surgery'], ['meds']]) assert.deepEqual(here(h, id), {cue:a.get(`EXI.${id}.breath`), tip:''}, `${id} ${h}`);
  }
  /* упражнение без оговорки (сгибания на бицепс) — своя строка и при давлении */
  assert.equal(a.get('breathCaveat(EXI.dbcurl)'), '');
  assert.deepEqual(here(['heart'], 'dbcurl'), {cue:a.get('EXI.dbcurl.breath'), tip:''});
});

test('дыхание в плашке «Здоровье»: в «Силе» и «Массе» при давлении или беременности — на виду, в «Бережно» и «Рельефе» — в «Подробнее», как раньше', () => {
  const a = loadApp();
  const box = (goal, health) => { const h = a.get(`(() => { S.goal = ${JSON.stringify(goal)}; S.medOk = undefined; S.health = ${JSON.stringify(health)}; ensureHealth(S); return healthHtml(); })()`), i = h.indexOf('<details class="hb-more"'); return {keep:h.slice(0, i), more:h.slice(i)}; };
  const BREATH = a.get('BREATH_MED'), PREG = a.get('PREG_BREATH');
  for (const goal of ['strength', 'mass']) {
    assert(box(goal, ['heart']).keep.includes(BREATH) && !box(goal, ['heart']).more.includes(BREATH), goal + ': давление');
    assert(box(goal, ['pregnant']).keep.includes(PREG) && !box(goal, ['pregnant']).more.includes(PREG), goal + ': беременность');
    /* другие отметки — дыхание в «Подробнее», как раньше */
    assert(box(goal, ['surgery']).more.includes(BREATH) && !box(goal, ['surgery']).keep.includes(BREATH), goal + ': операция');
  }
  for (const goal of ['gentle', 'cut']) assert(box(goal, ['heart']).more.includes(BREATH) && !box(goal, ['heart']).keep.includes(BREATH), goal);
});

/* ---------- 3. пульс (Михаил Аркадьевич Н3; решение владельца 09.12.2026) ---------- */
test('пульс: предел от врача — предупреждение по нему; без него — как раньше (100 % расчётного); настройки прежнего вида, пока предела нет', () => {
  const a = loadApp();
  assert.equal(a.get('hrOverLim(131, 130)'), true); assert.equal(a.get('hrOverLim(130, 130)'), false); assert.equal(a.get('hrOverLim(185, null)'), false);
  assert.equal(a.get('hrOverLim(185, 40)'), false, 'предел вне 60–220 — опечатка, не предел');
  /* без предела — прежний расчёт: 62 года — выше 165, без возраста — выше 195 */
  assert.equal(a.get('hrTooHigh(166, 62)'), true); assert.equal(a.get('hrTooHigh(165, 62)'), false); assert.equal(a.get('hrTooHigh(185, null)'), false);
  assert.deepEqual(a.json('Heart.prefs()'), {rest:'time', thr:null, age:null}, 'без предела — прежний вид настроек');
  a.get('Heart.setPrefs({lim:130, age:62})');
  assert.deepEqual(a.json('Heart.prefs()'), {rest:'time', thr:null, age:62, lim:130}); assert.equal(a.get('Heart.lim()'), 130);
  a.get('Heart.setPrefs({lim:500})'); assert.equal(a.get('Heart.lim()'), null, 'неверное не принимается');
  a.get('Heart.setPrefs({lim:120})'); a.get('Heart.setPrefs({lim:null})'); assert.equal(a.get('Heart.lim()'), null, 'очищено — снято');
  assert.deepEqual(a.json('heartBackup().prefs'), {rest:'time', thr:null, age:62});
});

test('пульс на отдыхе 5 минут не опускается ниже порога — «на сегодня закончите», отдых сам не кончается; ниже порога — счёт заново', () => {
  const a = loadApp();
  assert.equal(a.get('HR_STUCK'), 5 * 60 * 1000);
  const step = (st, o) => a.json(`hrRestStep(${JSON.stringify(st)}, ${JSON.stringify(o)})`);
  /* «по пульсу», порог 110, пульс 150: продление по 15 с; через 5 минут — stuck, а отдых по-прежнему продлевается (не «Можно продолжать») */
  const run = (mode, readings) => { const out = []; a.get('globalThis.__st = {}');
    for (const [now, bpm, until] of readings) out.push(a.json(`hrRestStep(__st, ${JSON.stringify({mode, thr:110, now, until, bpm, at:now})})`)); return out; };
  let r = run('hr', [[59500, 150, 60000], [74500, 150, 75000], [300000, 150, 300500], [359600, 150, 360000], [361000, 150, 361500]]);
  assert.equal(r[0].act, 'extend'); assert.equal(r[1].act, 'extend');
  assert.equal(r[3].why, 'stuck'); assert.equal(r[3].act, 'extend', 'после 5 минут — «на сегодня закончите», отдых не кончается сам');
  assert.equal(r[4].why, 'stuck', 'и дальше — «на сегодня закончите»');
  /* «пульс или время»: через 5 минут высокого пульса до конца плана — тоже продлевается, а не «Можно продолжать» */
  r = run('first', [[1000, 150, 400000], [302000, 150, 302500]]);
  assert.equal(r[1].why, 'stuck'); assert.equal(r[1].act, 'extend');
  /* пульс опустился ниже порога и отдых кончился по пульсу — «не снижается» уже не появится */
  r = run('first', [[1000, 105, 900000], [2000, 104, 900000], [400000, 150, 900000]]);
  assert.equal(r[1].act, 'end'); assert.equal(r[2].why, 'below');
  /* показание ниже порога в середине — счёт заново */
  r = run('hr', [[1000, 150, 60000], [200000, 105, 260000], [201000, 150, 260000], [400000, 150, 400500]]);
  assert.notEqual(r[3].why, 'stuck', '5 минут подряд не набралось');
  /* «пульс или время»: по плану отдых кончился, человек ещё отдыхает, пульс высокий — тоже */
  r = run('first', [[1000, 150, 90000], [90000, 150, 90000], [302000, 150, 90000]]);
  assert.equal(r[1].why, 'timeup'); assert.equal(r[2].why, 'stuck');
  /* по времени и без порога — правило не действует */
  assert.equal(step({}, {mode:'time', thr:110, now:400000, until:500000, bpm:150, at:1}).why, 'time');
  assert.equal(step({highAt:1}, {mode:'hr', thr:null, now:400000, until:500000, bpm:150, at:1}).why, 'nothr');
});

test('первые вопросы: при «давлении или сердце» и «боли в груди» — возраст и предел пульса от врача; в окне плана по ссылке их нет; ответы — в настройки пульса', () => {
  const a = loadApp();
  const html = (A, hr) => a.get(`frMarksHtml(${JSON.stringify(A)}, {health:true}, '', ${hr})`);
  for (const h of [['heart'], ['chest'], ['heart', 'meds']]) assert.match(html({health:h}, true), /<div class="fr-hr" id="fr-hr">/, String(h));
  for (const h of [[], ['dizzy'], ['pregnant']]) assert.match(html({health:h}, true), /<div class="fr-hr" id="fr-hr" hidden>/, String(h));
  assert.doesNotMatch(html({health:['heart']}, false), /fr-hr/, 'окно плана по ссылке — без полей');
  assert.match(html({health:['heart']}, true), /id="fr-age"[^>]*><span>лет/); assert.match(html({health:['heart']}, true), /Предел пульса от врача/);
  a.get(`firstRunApply({place:'home', goal:'mass', health:['heart'], age:62, lim:125})`);
  assert.equal(a.get('Heart.age()'), 62); assert.equal(a.get('Heart.lim()'), 125); assert.equal(a.get('S.goal'), 'gentle');
  a.get(`firstRunApply({place:'home', health:['heart'], age:null, lim:null})`);
  assert.equal(a.get('Heart.age()'), null); assert.equal(a.get('Heart.lim()'), null, 'очищенные поля снимают значения');
  /* ввод: число в пределах — в ответы, пусто — null, неверное — пометка, ответ прежний */
  const A = a.json(`(() => { const A = {age:50}; const inp = {id:'fr-age', value:'7', attrs:{}, setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; }};
    frHrInput(inp, A); const bad = inp.attrs['aria-invalid']; inp.value = ' 64 '; frHrInput(inp, A); const age = A.age; inp.id = 'fr-lim'; inp.value = ''; frHrInput(inp, A); return {bad, age, lim:A.lim}; })()`);
  assert.deepEqual(A, {bad:'true', age:64, lim:null});
});

/* ---------- 4. медицинские мелочи (Михаил Аркадьевич Н5–Н9) ---------- */
test('итог тренировки при давлении и лекарствах — строка о заминке (та же, что в плане); при других отметках — нет', () => {
  const a = loadApp();
  const cool = h => a.get(`(() => { S.health = ${JSON.stringify(h)}; ensureHealth(S); return finishCoolLine(); })()`);
  const BP = a.get('MEDS_BP');
  assert.equal(BP, 'Лекарства от давления: заканчивайте занятие постепенно — несколько минут спокойного шага.');
  for (const h of [['heart'], ['meds'], ['heart', 'meds'], ['pregnant', 'heart']]) assert.equal(cool(h), BP, String(h));
  for (const h of [[], ['pregnant'], ['dizzy'], ['surgery'], ['chronic']]) assert.equal(cool(h), '', String(h));
});

test('давление: в какой день без тяжёлых нагрузок (ESC 2020) — в «Подробнее»; лекарства: проверить сахар и признаки низкого сахара — на виду, с красной чертой (до осмотра врача — в «Подробнее»); стоп-сигналы — прежние слово в слово', () => {
  for (const lang of ['ru', 'en']) {
    const a = loadApp({lang});
    const box = (h, ok = false) => { const x = a.get(`(() => { S.goal = 'gentle'; S.health = ${JSON.stringify(h)}; ensureHealth(S); S.medOk = ${ok} ? medSig() : undefined; return healthHtml(); })()`), i = x.indexOf('<details class="hb-more"'); return {all:x, keep:x.slice(0, i), more:x.slice(i)}; };
    const BP_DAY = a.get('BP_DAY'), HYPO = a.get('MEDS_HYPO'), STOP = a.get('HEART_STOP');
    const heart = box(['heart']);
    assert(heart.more.includes(BP_DAY) && !heart.keep.includes(BP_DAY) && !box(['meds']).all.includes(BP_DAY), lang + ': строка о давлении — при отметке «давление», в «Подробнее»');
    assert.match(heart.more, lang === 'ru' ? /<summary>Подробнее: дыхание, пульс, лекарства, давление, возраст<\/summary>/ : /<summary>Details: [a-z ,]*blood pressure[a-z ,]*<\/summary>/, lang + ': тема на кнопке');
    const li = `<li class="hb-stop-li">${HYPO}</li>`;
    /* 4.127 (решение владельца 11.12.2026): строки о сахаре — при отметке «Диабет», а не при «Лекарствах» */
    for (const [h, ok] of [[['diabetes'], false], [['heart', 'meds', 'diabetes'], false], [['heart', 'diabetes', 'dizzy'], true]]) {
      const b = box(h, ok);
      assert(b.keep.includes(li) && !b.more.includes(HYPO), `${lang} ${h}${ok ? ' (врач разрешил)' : ''}: сахар — на виду, с чертой`);
      assert.equal((b.all.match(/<p class="hb-stop">([^<]*)<\/p>/) || [])[1].replace(/&#39;|&rsquo;/g, '’'), STOP, lang + ': абзац стоп-сигналов прежний');
    }
    /* до осмотра врача (обмороки, боль в груди) занятий нет — строка в «Подробнее», ничего не потеряно */
    const hold = box(['heart', 'diabetes', 'dizzy']);
    assert(!hold.keep.includes(HYPO) && hold.more.includes(HYPO), lang + ': до осмотра врача — в «Подробнее»');
    assert(!box(['heart']).all.includes(HYPO), lang + ': без «Диабета» — нет');
    assert(!box(['meds']).all.includes(HYPO) && !box(['heart', 'meds', 'chronic']).all.includes(HYPO), lang + ': с «Лекарствами» без «Диабета» — нет (4.127)');
    if (lang === 'ru') {
      assert.match(BP_DAY, /выше 160/); assert.match(BP_DAY, /не рекомендуются, пока врач не подберёт лечение/);
      for (const w of ['Проверьте сахар до занятия', 'Низкий сахар', 'дрожь', 'пот', 'сердцебиение', 'голод', 'спутанность', 'остановитесь', 'быстрые углеводы']) assert(HYPO.includes(w), w);
    } else for (const h of [['heart', 'meds', 'diabetes'], ['heart', 'diabetes', 'dizzy']]) assert.doesNotMatch(plain(box(h).all), /[А-Яа-яЁё]/);
  }
});

test('ахилл: совет «опускайте пятки только до уровня носков» — у всех подъёмов на носки с меткой, не только в тренажёре; правило и порог прежние', () => {
  const a = loadApp();
  for (const id of ['calfraise', 'calf1', 'standcalf', 'seatedcalf', 'lpcalf']) {
    const r = a.json(`jointStress(EXI.${id}).rules.filter(r => r.id === 'achilles').map(r => r.tip)`);
    assert.equal(r.length, 1, id + ': метка горит');
    assert.match(r[0], /только до уровня носков, не ниже/, id);
  }
  assert.equal(a.get('STRESS_DORSI'), 5);
});

test('кардио на время в минутах на экране тренировки: «10 мин», минуты ↔ секунды журнала; интервалы в секундах — как раньше', () => {
  const a = loadApp();
  const it = goal => `(() => { S.goal = ${JSON.stringify(goal)}; const rx = prescribe(EXI.bike, null, effEquip(EQUIP.map(e => e.id))); return {ex:EXI.bike, rx}; })()`;
  assert.equal(a.get(`cardioMin(${it('gentle')})`), true); assert.equal(a.get(`stepDose(${it('gentle')}, 0)`), '10 мин');
  assert.equal(a.get(`cardioMin(${it('mass')})`), false, 'интервалы 30–45 с — секундами');
  assert.equal(a.get(`cardioMin({ex:EXI.plank, rx:{reps:'600 с'}})`), false, 'удержание — не кардио');
  assert.deepEqual(a.json(`[minText(600), minText(630), minText(605), minText(0)]`), ['10', '10:30', '10:05', '']);
  assert.deepEqual(a.json(`[minSec('10'), minSec('12,5'), minSec('12.5'), minSec('12:30'), minSec(' 7 '), minSec('12:75'), minSec('десять'), minSec('')]`), [600, 750, 750, 750, 420, null, null, null]);
});

/* ---------- 5. «Бережно» и метки (Игорь Н6) ---------- */
test('«Бережно»: упражнение с меткой уступает варианту без метки той же группы и движения, если он здесь есть; если нет — как раньше', () => {
  const m = model();
  const FULL = ['chest', 'back', 'shoulders', 'quads', 'adductors', 'hams', 'glutes', 'abs'];
  /* Игорь Н6: «Дома с эспандером», новичок, неделя на 2 дня — во второй день отжимания от стула вместо разгибания с эспандером */
  for (const seed of [1, 7, 23, 51]) {
    setup(m, {place:'homeband', goal:'gentle', level:'beg', mode:'program', days:2, groups:FULL, seed});
    const days = m.json('buildProgram().days.map(d => (d.plan.items || []).map(it => it.ex.id))');
    assert(!days.flat().includes('chairdip'), `${seed}: ${JSON.stringify(days)}`);
  }
  /* сетка «Бережно»: дом, дом с эспандером, зал × новичок и «уже тренируюсь» × дни недели и отдельные тренировки — у упражнения с
     меткой нет неподобранного варианта без метки той же группы и того же вида движения (облегчённый без веса там, где есть с
     весом, не в счёт — как в подборе) */
  const fn = `(items => { const E = effEquip(S.equip), key = ex => ex.g + '|' + (PATTERN[ex.id] ? famOf(PATTERN[ex.id]) : 'solo:' + ex.id), ids = new Set(items.map(it => it.ex.id));
    return items.filter(it => stressIdsOf(it.ex).length).flatMap(it => EX.filter(e => e !== it.ex && !ids.has(e.id) && key(e) === key(it.ex) && available(e, E) && fitsBody(e)
      && !stressIdsOf(e).length && (weighable(e, E) || !weighable(it.ex, E))).map(e => it.ex.id + '→' + e.id)); })`;
  const bad = [];
  for (const place of ['home', 'homeband', 'gym']) for (const level of ['beg', 'mid']) for (const seed of [1, 7, 23]) {
    for (const groups of [['chest', 'shoulders', 'triceps'], ['back', 'biceps', 'forearms'], ['quads', 'adductors', 'hams', 'glutes', 'calves'], FULL]) {
      setup(m, {place, goal:'gentle', level, groups, seed});
      bad.push(...m.json(`${fn}(buildPlan().items || [])`).map(x => `${place} ${level} ${groups[0]} ${seed}: ${x}`));
    }
    setup(m, {place, goal:'gentle', level, mode:'program', days:2, groups:FULL, seed});
    bad.push(...m.json(`buildProgram().days.flatMap(d => ${fn}(d.plan.items || []))`).map(x => `${place} ${level} неделя ${seed}: ${x}`));
  }
  assert.deepEqual(bad, []);
  /* 4.128 — решение владельца 11.12.2026: второе упражнение той же группы с меткой не добавляется. Было здесь: «тяга сверху с упором на
     колени остаётся (её вида без метки здесь нет)» — теперь она не встаёт второй на спину после тяги к поясу без метки. Где по-прежнему
     не срабатывает: упражнение с меткой без варианта того же движения без метки, первое на свою группу, — румынская тяга на одной ноге
     (метка поясницы) дома с эспандером */
  let sl = 0;
  for (const seed of [1, 7, 23]) {
    setup(m, {place:'homeband', goal:'gentle', level:'beg', groups:['back', 'biceps', 'forearms'], seed});
    const items = m.json('buildPlan().items.map(it => [it.ex.id, it.ex.g, stressIdsOf(it.ex).length])');
    for (const [id, g, n] of items) if (n) assert.equal(items.filter(x => x[1] === g).length, 1, `${seed}: ${id} beside another ${g} — ${JSON.stringify(items)}`);
    setup(m, {place:'homeband', goal:'gentle', level:'beg', seed});
    if (planIds(m).includes('sllift')) sl++;
  }
  assert(sl === 3, 'упражнение с меткой без варианта без метки (румынская тяга на одной ноге) подбирается на свою группу первым — ноги и пресс дома с эспандером');
  /* и не в «Бережно» — как раньше: правило только для бережного режима */
  assert.equal(m.get('GENTLE_MARK_YIELD'), 2);
});
