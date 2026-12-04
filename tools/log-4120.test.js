'use strict';
/* Выпуск 4.120, часть А «Запись подхода, фунты, экран подхода» (план qa-plan-4.118.md, раздел 4.120; замечания четвёртого
   прогона: Руслан — пауэрлифтер, Майк — фунты, Артём — новичок, Галина Ивановна). Модель приложения на языке сборки —
   tools/lang-model.js; экран — tools/ui-check-4120a.mjs. */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {loadApp} = require('./lang-model');
const day = n => { const x = new Date(); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - n); const p = v => String(v).padStart(2, '0'); return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`; };
const sp = v => String(v).replace(/ /g, ' ');
const item = (id, eq, rx) => `({...previewItem('${id}'),eqIds:${JSON.stringify(eq)}${rx ? `,rx:{...previewItem('${id}').rx,...${JSON.stringify(rx)}}` : ''}})`;
const lbApp = () => { const a = loadApp({lang:'ru'}); a.get(`S.units='lb'`); return a; };

/* ---------- п.1: «Блинами такой вес не набрать» в фунтах (Руслан 1, Майк 1) ---------- */
test('the plate note: weights typed in pounds are checked in pounds with the storage rounding; kilograms as before', () => {
  const a = lbApp(), bb = item('squat', ['bb', 'rack']);
  const note = lb => a.get(`kgPlateNote(${bb}, parseKg('${lb}'))`);
  /* веса тестеров и обычные веса в фунтах — подсказки нет */
  for (const lb of ['225', '315', '355', '440', '455', '135', '45', '227.5', '226', '226,5', '1.5']) assert.equal(note(lb), '', lb + ' lb is loadable');
  /* дробнее 0,5 фунта — подсказка, со склонением */
  for (const lb of ['225.25', '225.3', '100.1']) assert.match(note(lb), /^Блинами такой вес не набрать: на штанге вес меняется хотя бы на 0,5 фунта\. Записано как есть/, lb);
  /* в килограммах — как было */
  const k = loadApp({lang:'ru'}), nk = kg => k.get(`kgPlateNote(${bb}, ${kg})`);
  for (const kg of [200.25, 201.3]) assert.match(nk(kg), /на штанге вес меняется хотя бы на 0,5 кг\./, String(kg));
  for (const kg of [200, 200.5, 201, 62.5, 202]) assert.equal(nk(kg), '', String(kg));
  /* единица записи, а не выбранная: вес, вписанный в фунтах, в килограммах не проверяется килограммовым шагом */
  assert.equal(k.get(`kgPlateNote(${bb}, Math.round(225 * LB_KG * 1e5) / 1e5, 'lb')`), '');
  /* гантели и тренажёры — без подсказки */
  assert.equal(a.get(`kgPlateNote(${item('dbbench', ['db', 'bench'])}, parseKg('22.3'))`), '');
  const en = loadApp({lang:'en', nav:['en-US']});
  assert.match(en.get(`kgPlateNote(${bb}, parseKg('225.3'))`), /0\.5 lb\./);
  assert.equal(en.get(`kgPlateNote(${bb}, parseKg('225'))`), '');
});

/* ---------- п.9: склонение «фунт», «дюйм», «ярд» после числа (Руслан 5) ---------- */
test('pounds after a number are declined by number and case; field captions and the chart sign stay «фунт»', () => {
  const a = lbApp();
  assert.deepEqual(a.json(`[1, 2, 5, 11, 21, 22, 25, 440, 0.5, 102.5].map(v => fmtW(fromU(v)))`),
    ['1 фунт', '2 фунта', '5 фунтов', '11 фунтов', '21 фунт', '22 фунта', '25 фунтов', '440 фунтов', '0,5 фунта', '102,5 фунта']);
  assert.deepEqual(a.json(`[1, 21, 2, 5, 2.5].map(v => fmtW(fromU(v), 'g'))`), ['1 фунта', '21 фунта', '2 фунтов', '5 фунтов', '2,5 фунта'], 'genitive: «до», «около», «тяжелее»');
  assert.deepEqual(a.json(`[1, 225, 2.5].map(v => fmtW(fromU(v), 'd'))`), ['1 фунту', '225 фунтам', '2,5 фунта'], 'dative: «к»');
  assert.deepEqual(a.json(`[21, 275].map(v => fmtW(fromU(v), 'i'))`), ['21 фунтом', '275 фунтами'], 'instrumental: «с»');
  assert.equal(a.get(`withW(fmtTon(fromU(1365)))`), '1 365 фунтов', 'thousands with a no-break space');
  assert.equal(a.get(`withW('200 / 202,5')`), '200 / 202,5 фунта', 'a list — by the last number');
  assert.deepEqual(a.json(`[wUnit(), lUnit(), lUnitN(32), lUnitN(31), lUnitN(34.5)]`), ['фунт', 'дюйм', 'дюйма', 'дюйм', 'дюйма']);
  a.get(`S.units='kg'`);
  assert.deepEqual(a.json(`[fmtW(1), fmtW(22), fmtW(62.5, 'g'), fmtW(200, 'i')]`), ['1 кг', '22 кг', '62,5 кг', '200 кг']);
  /* английская версия — «lb» при любом числе */
  const en = loadApp({lang:'en', nav:['en-US']});
  assert.deepEqual(en.json(`[1, 2, 5, 0.5].map(v => fmtW(fromU(v), 'g'))`), ['1 lb', '2 lb', '5 lb', '0.5 lb']);
});

test('phrases with a number: suggestions, warm-up, the rest note, the plan button, the log value and «25 yards»', () => {
  const a = lbApp(), L = lb => `Math.round(${lb} * LB_KG * 1e5) / 1e5`;
  a.get(`Object.assign(S,{mode:'single',goal:'mass'});LOG.data={bbbench:[{d:'${day(3)}',u:'lb',target:4,s:[[${L(135)},12],[${L(135)},12],[${L(135)},12],[${L(135)},12]]}],
    squat:[{d:'${day(3)}',u:'lb',target:3,s:[[${L(225)},8],[${L(275)},5],[${L(275)},5]]}]}`);
  assert.match(sp(a.get(`suggest(${item('bbbench', ['bb', 'bench'])}).text`)), /^Прибавьте до 140 фунтов \(\+5\)/);
  assert.match(sp(a.get(`suggest(${item('squat', ['bb', 'rack'])}).text`)), /^Подходы с 275 фунтами: 5, 5/);
  assert.match(sp(a.get(`warmupHtml(${item('squat', ['bb', 'rack'])}, ${L(225)})`)), /Разминка к 225 фунтам/);
  assert.match(sp(a.get(`warmupHtml(${item('squat', ['bb', 'rack'])}, ${L(225)})`)), /Гриф 45 фунтов, блины/);
  assert.match(sp(a.get(`readSetInput('5000','3',EXI.squat).msg`)), /^Вес не принят: в журнале — до 1102 фунтов\.$/);
  /* значение в журнале: дистанция в ярдах — «25 ярдов» (было «25 ярд»), вес — «фунтов» */
  a.get(`LOG.data.farmer=[{d:'${day(2)}',u:'lb',eq:'db',s:[[${L(100)},ydToM(25)]]}]`);
  assert.match(sp(a.get(`journalVal(EXI.farmer, LOG.data.farmer)`)), /25<small>ярдов<\/small>/);
  assert.match(sp(a.get(`journalVal(EXI.bbbench, LOG.data.bbbench)`)), /135<small>фунтов<\/small> × 12/);
  assert.equal(a.get(`metricOf(EXI.farmer).unit`), 'ярд', 'the chart sign — as before');
});

/* ---------- п.9: «Прогулка фермера» в журнале в килограммах (Руслан 4) ---------- */
test('the farmer’s walk logged as 100 lb × 25 yd reads «46×22,9» and «вписано: 100 фунтов × 25 ярдов» in kilograms', () => {
  const a = loadApp({lang:'ru'});
  a.get(`S.units='kg';LOG.data={farmer:[{d:'${day(2)}',u:'lb',eq:'db',s:[[Math.round(100*LB_KG*1e5)/1e5, ydToM(25)]]}]}`);
  const h = sp(a.get(`histSets(EXI.farmer, LOG.data.farmer[0]).replace(/<[^>]+>/g, ' | ')`));
  assert.match(h, /^46×22,9 \| /);
  assert.match(h, /вписано: 100 фунтов × 25 ярдов/);
  assert.doesNotMatch(h, /22\.86|\d\.\d\d/);
  /* в фунтах — как вписали */
  a.get(`S.units='lb'`);
  assert.equal(sp(a.get(`histSets(EXI.farmer, LOG.data.farmer[0]).replace(/<[^>]+>/g, '')`)), '100×25');
  /* повторы и секунды — целыми, как были */
  a.get(`S.units='kg'`);
  assert.equal(a.get(`pairText([20, 10])`), '20×10');
  assert.equal(a.get(`pairText([null, 30.5])`), '30,5');
});

/* ---------- п.2: опечатка вниз в первой тренировке (Майк 2) ---------- */
test('no history: a barbell weight under the empty bar is asked; confirmed today — not asked again; dumbbells, Smith and a plan weight — as before', () => {
  const a = lbApp(), hip = item('hipthrust', ['bb', 'bench']);
  a.get(`LOG.data={}`);
  assert.match(sp(a.get(`kgDoubt(${hip},[parseKg('27')],1).text`)), /^Это меньше, чем весит пустой гриф \(45 фунтов\)\. Записать 27 фунтов\?$/);
  assert.equal(a.get(`kgDoubt(${hip},[parseKg('27')],1).down`), true);
  assert.equal(a.get(`kgDoubt(${hip},[parseKg('45')],0)`), null, 'the empty bar itself');
  assert.equal(a.get(`kgDoubt(${hip},[parseKg('275')],0)`), null);
  /* сегодня 27 уже подтвердили («Записать») — следующий подход не переспрашивается */
  a.get(`LOG.data={hipthrust:[{d:todayKey(),u:'lb',s:[[parseKg('27'),10]]}]}`);
  assert.equal(a.get(`kgDoubt(${hip},[parseKg('27')],1)`), null);
  /* гриф из настройки: 15 кг — 15 не спрашивается, 12 — спрашивается */
  const k = loadApp({lang:'ru'}); k.get(`LOG.data={}`);
  const sq = item('squat', ['bb', 'rack']);
  assert.match(sp(k.get(`kgDoubt(${sq},[15],0).text`)), /пустой гриф \(20 кг\)\. Записать 15 кг\?/);
  k.get(`GEAR_UNITS.kg.bar = 15`);
  assert.equal(k.get(`kgDoubt(${sq},[15],0)`), null);
  assert.match(sp(k.get(`kgDoubt(${sq},[12],0).text`)), /пустой гриф \(15 кг\)/);
  k.get(`GEAR_UNITS.kg.bar = 20`);
  assert.equal(k.get(`kgDoubt(${item('dbcurl', ['db'])},[8],0)`), null, 'dumbbells');
  assert.equal(k.get(`kgDoubt(${item('smithsquat', ['smith'])},[10],0)`), null, 'Smith');
  assert.equal(k.get(`kgDoubt(${item('squat', ['bb', 'rack'], {kgPlan:[15], kgU:'kg'})},[15],0)`), null, 'the plan’s own weight');
});

test('a slip in the last workout (27 among 275) is not a pyramid step: not «as last time», not the reference of the question', () => {
  const a = lbApp(), hip = item('hipthrust', ['bb', 'bench']), L = lb => `Math.round(${lb} * LB_KG * 1e5) / 1e5`;
  a.get(`Object.assign(S,{mode:'single',goal:'mass'});LOG.data={hipthrust:[{d:'${day(3)}',u:'lb',target:3,s:[[${L(275)},10],[${L(275)},10],[${L(27)},10]]}]}`);
  const sg = a.json(`(()=>{const s=suggest(${hip});return {kgs:s.kgs||null,text:s.text,kg:fmtKg(s.kg)};})()`);
  assert.equal(sg.kgs, null, 'not a pyramid');
  assert.equal(sg.kg, '275');
  assert.doesNotMatch(sg.text, /как в прошлый раз\./);
  assert.equal(a.get(`(()=>{const it=${hip},sg=suggest(it);return ownKgs(it,sg.prev.s.filter(Boolean),sg)(2);})()`), null, 'set 3 has no «own» weight of 27');
  assert.match(sp(a.get(`kgDoubt(${hip},[${L(27)}],2).text`)), /^Это намного меньше, чем в прошлый раз \(275 фунтов\)\. Записать 27 фунтов\?$/);
  /* настоящая пирамида с пустым грифом — пирамида */
  const k = loadApp({lang:'ru'}); k.get(`Object.assign(S,{mode:'single',goal:'mass'});LOG.data={bbbench:[{d:'${day(3)}',target:3,s:[[20,10],[60,8],[100,5]]}]}`);
  assert.deepEqual(k.json(`suggest(${item('bbbench', ['bb', 'bench'])}).kgs`).slice(0, 2), [20, 60]);
  /* опечатка не тянет «после перерыва» по подходам */
  k.get(`LOG.data={hipthrust:[{d:'${day(40)}',u:'kg',target:3,s:[[120,10],[120,10],[12,10]]}]}`);
  assert.equal(k.json(`suggest(${item('hipthrust', ['bb', 'bench'])}).kgs || null`), null);
});

/* ---------- п.3: свой план после перерыва (Руслан 3) ---------- */
test('after a break of 4+ weeks a custom plan has half the sets in the workout; the plan itself and its editor keep 5', () => {
  const a = loadApp({lang:'ru'});
  a.get(`S.customs=[{id:'s',name:'Сила',items:[{id:'squat',sets:5,reps:'3',kg:[200]},{id:'deadlift',sets:3,reps:'3',kg:[230]}]}];S.custom='s';ensureCustoms(S);openCustom('s');S.mode='custom';
    LOG.data={squat:[{d:'${day(35)}',s:[[200,3],[200,3],[200,3],[200,3],[200,3]]}]};plan=buildPlan()`);
  assert.deepEqual(a.json(`plan.items.map(it => [it.rx.sets, it.rx.setsOwn])`), [[3, 5], [2, 3]]);
  assert.equal(a.get(`workoutQueue(plan).length`), 5, '«0 из 5», «Подход 1 из 3»');
  assert.match(a.get(`layoffCheck().text`), /Подходов в ней вдвое меньше обычного\./);
  assert.deepEqual(a.json(`customOf().items.map(o => o.sets)`), [5, 3], 'the plan is not changed');
  const ed = sp(a.get(`(()=>{cpOpen.add(0);return customToolsHtml(plan.items[0]);})()`));
  assert.match(ed, /<output>5<\/output>/, 'the editor shows the plan’s 5');
  assert.match(ed, /После перерыва в этой тренировке подходов вдвое меньше — 3\. В плане их по-прежнему 5\./);
  assert.equal(a.get(`customToolsHtml(plan.items[0]).match(/data-cp-kg=/g).length`), 5, 'five per-set weight fields');
  /* перерыв меньше 4 недель — подходы прежние (вес ниже — как было) */
  a.get(`LOG.data={squat:[{d:'${day(20)}',s:[[200,3]]}]};plan=buildPlan()`);
  assert.deepEqual(a.json(`plan.items.map(it => [it.rx.sets, it.rx.setsOwn ?? null])`), [[5, null], [3, null]]);
  /* без перерыва — как задано */
  a.get(`LOG.data={squat:[{d:'${day(3)}',s:[[200,3]]}]};plan=buildPlan()`);
  assert.deepEqual(a.json(`plan.items.map(it => it.rx.sets)`), [5, 3]);
});

/* ---------- п.4: свой план на «Дом» (Руслан 2) ---------- */
test('a custom plan at a place without a barbell: the swap with other equipment does not get the barbell weight', () => {
  const a = loadApp({lang:'ru'});
  a.get(`S.customs=[{id:'s',name:'Сила',items:[{id:'squat',sets:5,reps:'3',kg:[200]},{id:'deadlift',sets:3,reps:'3',kg:[230]}]}];S.custom='s';ensureCustoms(S);openCustom('s');S.mode='custom';LOG.data={};
    const home=S.places.find(p=>p.auto==='home');S.place=home.id;ensurePlaces(S);storePlanSetting('place');plan=buildPlan()`);
  const its = a.json(`plan.items.map(it => ({id:it.ex.id, kg:it.rx.kgPlan || null, sug:suggest(it).text}))`);
  assert.ok(its.every(x => x.id !== 'squat' && x.id !== 'deadlift'), JSON.stringify(its));
  assert.ok(its.every(x => x.kg === null), 'no 200 kg on a dumbbell');
  assert.ok(its.every(x => /^Первая запись\. Подберите вес/.test(x.sug)), JSON.stringify(its.map(x => x.sug)));
  assert.match(sp(a.get(`(()=>{cpOpen.add(0);return customToolsHtml(plan.items[0]);})()`)), /Вес в плане задан для «Приседания со штангой»\. У замены другой снаряд/);
  assert.deepEqual(a.json(`customOf().items.map(o => o.kg)`), [[200], [230]], 'the plan keeps its weights for the gym');
  /* в зале — снова со своим весом */
  a.get(`S.place=S.places.find(p=>p.auto==='gym').id;ensurePlaces(S);storePlanSetting('place');plan=buildPlan()`);
  assert.deepEqual(a.json(`plan.items.map(it => [it.ex.id, it.rx.kgPlan])`), [['squat', [200]], ['deadlift', [230]]]);
  /* тот же снаряд — вес переносится */
  assert.equal(a.get(`sameLoadGear('squat', EXI.squat, ['bb', 'rack'])`), true);
  assert.equal(a.get(`sameLoadGear('deadlift', EXI.rdl, ['bb'])`), true, 'a barbell swap keeps the barbell weight');
  assert.equal(a.get(`sameLoadGear('deadlift', EXI.rdl, ['db'])`), false, 'the same move with dumbbells does not');
  assert.equal(a.get(`sameLoadGear('squat', EXI.goblet, ['db'])`), false);
  assert.equal(a.get(`sameLoadGear('squat', EXI.smithsquat, ['smith'])`), false, 'a Smith bar weighs differently');
});

/* ---------- п.5: смена единиц посреди тренировки (Майк 4) ---------- */
test('a draft typed in kilograms becomes pounds when the units change before the workout is reopened', () => {
  const a = loadApp({lang:'ru'});
  a.get(`S.customs=[{id:'s',name:'Жим',items:[{id:'bbbench',sets:4,reps:'8'},{id:'farmer',sets:2,reps:'20 м'}]}];S.custom='s';ensureCustoms(S);openCustom('s');S.mode='custom';LOG.data={};plan=buildPlan();
    workout={queue:workoutQueue(plan),drafts:{'bbbench:2':{kg:'105',reps:'8',kl:'105',rl:'8',kr:'',rr:''},'farmer:1':{kg:'40',reps:'20'}}};S.units='lb';workoutDraftUnits('kg')`);
  assert.deepEqual(a.json(`workout.drafts['bbbench:2']`), {kg:'230', reps:'8', kl:'230', rl:'8', kr:'', rr:''});
  assert.equal(a.get(`workout.drafts['farmer:1'].reps`), '21,9', 'metres to yards');
  assert.equal(a.get(`workout.du`), 'lb');
  /* обратно — в килограммы */
  a.get(`S.units='kg';workoutDraftUnits('lb')`);
  assert.equal(a.get(`workout.drafts['bbbench:2'].kg`), '105');
  /* черновик прежней версии (без единицы) — как есть */
  a.get(`workout.drafts['bbbench:2'].kg='105';S.units='lb';workoutDraftUnits(undefined)`);
  assert.equal(a.get(`workout.drafts['bbbench:2'].kg`), '105');
});

/* ---------- п.8: время тренировки (Артём 3, 4; Руслан 6) ---------- */
test('the workout time: from start to end on the summary and the card, stopped at the end; several days or over 4 hours — screen time', () => {
  const a = loadApp({lang:'ru'}), now = Date.now();
  a.get(`workout={started:${now - 40 * 60e3},spent:${8 * 60e3},openAt:0,days:[todayKey()],ended:false}`);
  assert.equal(a.get(`Math.round(workoutDuration(${now}) / 60e3)`), 40, '40 minutes with a trip to the plan, not 8');
  assert.equal(a.get(`workoutMinutes(${now})`), 8, 'while going on — screen time, as before');
  a.get(`workout.ended=true;workout.dur=workoutDuration(${now})`);
  assert.equal(a.get(`workoutMinutes(${now + 20 * 60e3})`), 40, 'the summary does not keep counting');
  a.get(`workout={started:${now - 9 * 3600e3},spent:${50 * 60e3},openAt:0,days:[todayKey()]}`);
  assert.equal(a.get(`Math.round(workoutDuration(${now}) / 60e3)`), 50, 'opened in the morning, finished in the evening — screen time');
  a.get(`workout={started:${now - 30 * 60e3},spent:${20 * 60e3},openAt:0,days:['${day(1)}',todayKey()]}`);
  assert.equal(a.get(`Math.round(workoutDuration(${now}) / 60e3)`), 20, 'continued the next day — screen time');
});

/* ---------- п.9: «Записать в план» — один рабочий вес (Руслан 7) ---------- */
test('«Записать в план»: a one-weight plan gets one weight — the one held in every set', () => {
  const a = loadApp({lang:'ru'});
  const up = sets => { a.get(`S.customs=[{id:'s',name:'S',items:[{id:'squat',sets:5,reps:'3',kg:[200]}]}];S.custom='s';ensureCustoms(S);openCustom('s');S.mode='custom';
    LOG.data={squat:[{d:'${day(3)}',s:${JSON.stringify(sets)}}]};plan=buildPlan()`); return a.json(`planUpOf(plan.items[0], suggest(plan.items[0]))`); };
  assert.equal(up([[200, 3], [200, 3], [205, 3], [202.5, 3], [202.5, 3]]), null, 'not «200 / 200 / 205 / 202,5 / 202,5»: 200 is held in every set — nothing to offer');
  assert.deepEqual(up([[205, 3], [205, 3], [207.5, 3], [205, 3], [205, 3]]), [205]);
  assert.deepEqual(up([[215, 3], [215, 3], [215, 3], [215, 3], [215, 3]]), [215]);
  assert.match(sp(a.get(`planUpHtml(plan.items[0], suggest(plan.items[0]))`)), /Записать в план 215 кг</);
});
