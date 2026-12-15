'use strict';
/* Выпуск 4.128, часть Б (пятый прогон тестеров, сборка 4.124.0; решения владельца по вопросам 4.126 Б 4, 5, 4.127 А 1, 4.127 Б 4).
   Расчёты без браузера; экран — tools/ui-check-4128b.mjs.
   1. дом с гантелями без скамьи: строка «Нет: …» — «нет скамьи», а не «нет снаряда с весом» (Игорь Н4, п. 9);
   2. улица: без двери, стула и стола; строка «Нет: …» называет упражнения со своим весом, которые в неделе есть (Игорь Н5, п. 8);
   3. мышцы: «Всё тело» + касание мышцы — только она (Кира Н4); «Добавить упражнение» — ягодицы дома (Кира Н3); кардио (Майк Н1);
      свёрнутая строка «Подходов на группу» (Майк Н4, Вера Н9);
   4. фунты и блины (Руслан Н1, Н4–Н7, пп. 4, 5);
   5. тренажёры с блинами — «Вес блинов», «Вес платформы не считайте»;
   6. гриф Смита в «Гриф и блины»;
   7. политика — один источник с отдельной страницей;
   8. календарь — с понедельника этой недели. */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {loadApp} = require('./lang-model');
const root = path.resolve(__dirname, '..');
const app = (lang = 'ru', storage = {}) => { const a = loadApp({lang, storage:new Map(Object.entries(storage))}); a.get(`S.view = 'plan'; S.units = 'kg'; S.protect = []; S.health = []; S.focus = null;`); return a; };
const plain = html => String(html).replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const LB = 0.45359237;

/* недельная программа в месте */
const week = (a, o) => a.json(`(() => { Object.assign(S, {mode:'program', format:'classic', split:'full', week:1, seed:7, adapt:null, dur:'mid', days:3}, ${JSON.stringify(o)}); ensurePlaces(S);
  const p = buildProgram(); return {ids:p.days.flatMap(d => (d.plan.items || []).map(it => it.ex.id)), lines:p.days.flatMap(d => (d.plan.items || []).map(it => it.eqLine)),
    kinds:kindsHtml(p.kinds, p.days.flatMap(d => d.plan.items || [])).replace(/<[^>]+>/g, '')}; })()`);

/* ---------- 1. дом с гантелями ---------- */
test('дом с гантелями без скамьи: «Нет с весом … только на скамье, а её здесь нет», а не «нет снаряда с весом»; со скамьёй — жимы гантелей есть', () => {
  const a = app();
  /* в каталоге жимов гантелей без скамьи нет (жим стоя и лёжа на полу — отдельная задача): поэтому и строка */
  assert.deepEqual(a.json(`EX.filter(ex => ['hpush', 'vpush', 'ipush'].includes(PATTERN[ex.id]) && ex.eq.some(g => g.includes('db'))).map(ex => [ex.id, ex.eq.every(g => g.includes('db') || g.some(id => ['bench', 'incline'].includes(id)))])`).sort(),
    [['arnold', true], ['dbbench', true], ['dbincline', true], ['dbpress', true]]);
  for (const level of ['mid', 'adv']) {
    const w = week(a, {place:'home', goal:'mass', level});
    assert.match(w.kinds, /Нет с весом: жим над головой, жим лёжа — с гантелями в приложении это делается только на скамье, а её здесь нет\./, level);
    assert.doesNotMatch(w.kinds, /нет снаряда с весом/, `${level}: гантели — снаряд с весом`);
    /* отжимания недели названы */
    assert.match(w.kinds, /Вместо этого в неделе — со своим весом: [^.]*отжимания/, level);
  }
  /* где молчит: со скамьёй жимы гантелей встают в неделю — строки «нет скамьи» нет */
  a.get(`S.places.find(p => p.id === 'home').equip = ['db', 'band', 'abwheel', 'bench']`);
  const b = week(a, {place:'home', goal:'mass', level:'mid'});
  assert.doesNotMatch(b.kinds, /скамь/); assert(b.ids.some(id => ['dbbench', 'dbpress'].includes(id)), 'жим гантелей на скамье в неделе');
  /* в зале — как раньше: строки «Нет …» нет */
  assert.doesNotMatch(week(a, {place:'gym', goal:'mass', level:'mid'}).kinds, /Нет|Без снаряда/);
});

/* ---------- 2. улица ---------- */
test('улица: ни двери, ни стула, ни стола — во всех целях, уровнях и днях; дома они по-прежнему есть', () => {
  const a = app(), HOUSE = ['towelrow', 'tablerow', 'chairdip'];
  for (const goal of ['mass', 'cut', 'strength', 'gentle']) for (const level of ['beg', 'mid', 'adv']) for (const days of [2, 3, 4]) {
    const w = week(a, {place:'street', goal, level, days, dur:days === 2 ? 'long' : 'mid'});
    assert(!w.ids.some(id => HOUSE.includes(id)), `${goal} ${level} ${days}: ${w.ids.filter(id => HOUSE.includes(id))}`);
    assert(!w.lines.some(l => /дверь|стул|стол/.test(l)), `${goal} ${level} ${days}: ${w.lines.filter(l => /дверь|стул|стол/.test(l))}`);
  }
  /* тяга на улице — австралийские подтягивания (было: тяга полотенца у двери) */
  assert(week(a, {place:'street', goal:'cut', level:'beg', dur:'short'}).ids.includes('invrow'));
  /* на площадке — то, что там есть: опора для руки и для стоп */
  assert.equal(a.get(`(S.place = 'street', ensurePlaces(S), equipLine(EXI.sissysquat, effEquip(S.equip)))`), 'Нужно: опора для руки — стойка турника или брусьев');
  assert.equal(a.get(`equipLine(EXI.nordic, effEquip(S.equip))`), 'Нужно: опора для стоп — нижняя перекладина или помощник');
  /* атлас на улице: чего не хватает — дверь */
  assert.deepEqual(a.json(`atlasNeed(EXI.towelrow, effEquip(S.equip))`), ['полотенце и закрытая дверь']);
  /* где молчит: дом и «Дома с эспандером» — с дверью и стулом; переименованная «Улица» — по-прежнему улица; своё место — дом */
  for (const place of ['home', 'homeband']) assert(a.get(`(S.place = '${place}', ensurePlaces(S), ${JSON.stringify(HOUSE)}.every(id => available(EXI[id], effEquip(S.equip))))`), place);
  assert.equal(a.get(`(S.place = 'home', ensurePlaces(S), equipLine(EXI.sissysquat, effEquip(S.equip)))`), 'Нужно: дверной косяк для опоры');
  assert.equal(a.get(`(S.places.find(p => p.id === 'street').name = 'Площадка у дома', S.place = 'street', ensurePlaces(S), available(EXI.towelrow, effEquip(S.equip)))`), false, 'переименованная улица');
  assert.equal(a.get(`(S.places.push({id:'p9', name:'Турник дома', equip:['pullup']}), S.place = 'p9', ensurePlaces(S), available(EXI.towelrow, effEquip(S.equip)))`), true, 'своё место — с дверью');
  /* «как в другом месте» и атлас по местам: улица узнаётся и по списку инвентаря места */
  assert.equal(a.get(`available(EXI.chairdip, effEquip(S.places.find(p => p.id === 'street').equip))`), false);
  assert.equal(a.get(`available(EXI.chairdip, effEquip(S.places.find(p => p.id === 'home').equip))`), true);
});
test('улица: на площадке лавка — обратные отжимания от неё вместо отжиманий от стула, опытному — болгарские выпады и «пистолет» на лавку (Игорь Н5, Н10)', () => {
  const a = app();
  assert.deepEqual(a.json(`PLACE_DEFAULTS.find(p => p.id === 'street').equip`), ['pullup', 'dipbars', 'bench']);
  /* в карточке на улице — «Лавка», в зале — скамья */
  assert.equal(a.get(`(S.place = 'street', ensurePlaces(S), equipLine(EXI.benchdip, effEquip(S.equip)))`), 'Лавка');
  assert.equal(a.get(`(S.place = 'gym', ensurePlaces(S), equipLine(EXI.benchdip, effEquip(S.equip)))`), 'Горизонтальная скамья');
  const beg = week(a, {place:'street', goal:'mass', level:'beg'}), adv = week(a, {place:'street', goal:'mass', level:'adv', days:3, dur:'long'});
  assert(beg.ids.includes('benchdip'), beg.ids.join(' '));
  assert(adv.ids.some(id => ['bulgarian', 'pistolbox'].includes(id)), adv.ids.join(' '));
  /* сохранённая «Улица» без изменений (турник и брусья) получает лавку один раз; изменённая — нет; убранная лавка не возвращается */
  const saved = equip => app('ru', {'podhod.settings.v1':JSON.stringify({places:[{id:'gym', name:'Зал', auto:'gym', equip:['bb']}, {id:'street', name:'Улица', auto:'street', equip}], place:'street', placesV:1})});
  assert.deepEqual(saved(['pullup', 'dipbars']).json(`S.places.find(p => p.id === 'street').equip`), ['pullup', 'dipbars', 'bench']);
  assert.deepEqual(saved(['pullup']).json(`S.places.find(p => p.id === 'street').equip`), ['pullup']);
  const b = saved(['pullup', 'dipbars']); b.get(`S.places.find(p => p.id === 'street').equip = ['pullup', 'dipbars']; ensurePlaces(S)`);
  assert.deepEqual(b.json(`S.places.find(p => p.id === 'street').equip`), ['pullup', 'dipbars'], 'убранная лавка не возвращается');
  assert.equal(b.get('S.placesV'), 2);
});
test('улица: строка «Нет: …» называет упражнения со своим весом, которые в неделе есть (Игорь, п. 8)', () => {
  const a = app(), w = week(a, {place:'street', goal:'mass', level:'beg', dur:'mid'});
  /* в неделе каждый день отжимания с колен и румынская тяга на одной ноге — «жим лёжа» и «наклон» не «нет», а «со своим весом» */
  assert.match(w.kinds, /Без снаряда с весом: жим лёжа, наклон с прямой спиной — в неделе со своим весом или с лентой: отжимания с колен, румынская тяга на одной ноге\./);
  assert.doesNotMatch(w.kinds, /Нет: [^.]*жим лёжа/);
  /* вид, которого в неделе и правда нет, — «нет снаряда», как раньше */
  assert.match(w.kinds, /Нет: жим над головой — здесь для этого нет снаряда\./);
});

/* ---------- 3. мышцы ---------- */
test('«Всё тело» + касание отмеченной мышцы — только она (Кира Н4); дальше касания добавляют и снимают, как раньше', () => {
  const a = app(), full = a.json(`GROUP_PRESETS.find(p => p.id === 'full').g`), tap = (gs, g) => a.json(`groupsOnlyTap(${JSON.stringify(gs)}, '${g}')`);
  assert.deepEqual(tap(full, 'glutes'), ['glutes']);
  assert.deepEqual(tap(full.concat('cardio'), 'glutes'), ['glutes', 'cardio'], 'добавленное сверх заготовки остаётся');
  /* где молчит: не отмеченная мышца (кардио к «Всему телу» — Майк Н1), не «Всё тело», уже выбранная одна мышца */
  for (const [gs, g] of [[full, 'cardio'], [full, 'biceps'], [['chest', 'shoulders', 'triceps'], 'chest'], [['glutes'], 'abs'], [['glutes', 'abs'], 'glutes'], [full.filter(g => g !== 'abs'), 'glutes']])
    assert.equal(tap(gs, g), null, `${gs} + ${g}`);
  /* «Ягодицы», затем «Пресс» — ягодицы и пресс (касания в браузере — tools/ui-check-4128b.mjs) */
  const one = tap(full, 'glutes'), two = tap(one, 'abs');
  assert.equal(two, null, 'второе касание — обычное: добавляет');
});
test('«Добавить упражнение» по мышцам: дома под «Ягодицы» — выпады, тяги, приседания, а не только два мостика (Кира Н3)', () => {
  const a = app();
  a.get(`S.places.find(p => p.id === 'home').equip = ['db']; S.place = 'home'; ensurePlaces(S); S.level = 'beg'`);
  const home = a.json(`cpGroupList('glutes', effEquip(S.equip)).map(ex => ex.id)`);
  assert(home.length >= 6, home.join(' '));
  for (const id of ['revlunge', 'rdl', 'bridge', 'glutebridge1']) assert(home.includes(id), id);
  /* своя целевая группа — первой: мостики раньше выпадов */
  assert.deepEqual(home.slice(0, 2).sort(), ['bridge', 'glutebridge1']);
  /* где молчит: кардио — только своё; в зале ягодичные упражнения — первыми */
  assert(a.json(`cpGroupList('cardio', effEquip(EQUIP.map(e => e.id))).every(ex => ex.g === 'cardio')`));
  assert(a.json(`(() => { const l = cpGroupList('glutes', effEquip(EQUIP.map(e => e.id))); const k = l.findIndex(ex => ex.g !== 'glutes'); return k > 0 && l.slice(k).every(ex => ex.g !== 'glutes' || !fitsBody(ex)); })()`));
});
test('кардио, отмеченное к «Всему телу»: в тренировке на 45 и 60 мин — кардиотренажёр, название «Всё тело и кардио» (Майк Н1)', () => {
  for (const lang of ['ru', 'en']) {
    const a = app(lang);
    for (const [dur, level] of [['mid', 'adv'], ['mid', 'mid'], ['long', 'adv'], ['mid', 'beg']]) {
      const p = a.json(`(() => { Object.assign(S, {mode:'single', format:'classic', goal:'mass', level:'${level}', dur:'${dur}', place:'gym', seed:7, groups:GROUP_PRESETS.find(p => p.id === 'full').g.concat('cardio')}); ensurePlaces(S);
        const p = buildPlan({}); return {ids:p.items.map(it => it.ex.id), cat:p.items.filter(it => it.ex.g === 'cardio').map(it => it.ex.eq.flat()), title:titleFor(), warn:warnHtml(p)}; })()`);
      assert.equal(p.cat.length, 1, `${lang} ${dur} ${level}: ${p.ids}`);
      assert(a.json(`${JSON.stringify(p.cat[0])}.every(id => EQUIP.find(e => e.id === id).cat === 'cardio')`), `${dur} ${level}: тренажёр, а не трастеры`);
      assert.equal(p.title, lang === 'ru' ? 'Всё тело и кардио' : 'Full body and cardio');
      assert.doesNotMatch(p.warn, /Кардио|cardio/i);
    }
    /* где молчит: без кардио — как раньше; группы без заготовки — список */
    assert.equal(a.get(`groupsTitle(['chest', 'back', 'cardio'])`), lang === 'ru' ? 'Грудь, спина и кардио' : 'Chest, back and cardio');
    assert.equal(a.get(`groupsTitle(GROUP_PRESETS.find(p => p.id === 'full').g)`), lang === 'ru' ? 'Всё тело' : 'Full body');
  }
  /* не вошло — сказано почему (статодинамика) */
  const a = app();
  const w = plain(a.get(`(() => { Object.assign(S, {mode:'single', format:'static', goal:'mass', level:'mid', dur:'mid', place:'gym', groups:['chest', 'back', 'cardio']}); return warnHtml(buildPlan({})); })()`));
  assert.match(w, /Кардио в этой тренировке нет: в статодинамике его не ставим\./);
});
test('свёрнутая строка «Подходов на группу»: три группы и «и ещё N»; при равенстве — группа со своим упражнением (Майк Н4, Вера Н9)', () => {
  const a = app();
  assert.equal(a.get(`loadTop([['Спина', 6], ['Задняя поверхность бедра', 6], ['Грудь', 4], ['Плечи', 4], ['Квадрицепс', 4], ['Ягодицы', 4]], true)`), 'Спина 6, задняя поверхность бедра 6, грудь 4 и ещё 3');
  /* где молчит: три группы и меньше — без «и ещё»; прежний вызов — как раньше */
  assert.equal(a.get(`loadTop([['Грудь', 4], ['Плечи', 2]], true)`), 'Грудь 4, плечи 2');
  assert.equal(a.get(`loadTop([['Спина', 6], ['Грудь', 4], ['Плечи', 4], ['Бицепс', 2]])`), 'Спина 6, грудь 4, плечи 4');
  /* порядок: плечи 4 из половинок жима и тяги — после груди 4 с жимом лёжа */
  const rows = a.json(`loadRowsOf({shoulders:4, chest:4, back:6, quads:4}, [{ex:EXI.dbbench}, {ex:EXI.legpress}, {ex:EXI.cablerow}], 0)`);
  assert.deepEqual(rows.map(r => r[0]), ['Спина', 'Грудь', 'Квадрицепс', 'Плечи']);
  assert.equal(app('en').get(`loadTop([['Back', 6], ['Chest', 4], ['Quads', 4], ['Shoulders', 4]], true)`), 'Back 6, chest 4, quads 4 and 1 more');
});

/* ---------- 4. фунты и блины ---------- */
test('свои блины через запятую без пробелов: «25,20,15,10,5,2,5,1,25» — семь блинов, а не один «25,2» (Руслан Н1)', () => {
  const a = app(), P = s => a.json(`parsePlates(${JSON.stringify(s)})`);
  assert.deepEqual(P('25,20,15,10,5,2,5,1,25').list, [25, 20, 15, 10, 5, 2.5, 1.25]);
  assert.deepEqual(P('55,45,25,10,5,2,5').list, [55, 45, 25, 10, 5, 2.5]);
  assert.deepEqual(P('25, 20, 15, 10, 5, 2,5, 1,25').list, [25, 20, 15, 10, 5, 2.5, 1.25], 'с пробелами — как раньше');
  assert.deepEqual(P('20;10;2,5;1,25').list, [20, 10, 2.5, 1.25]);
  assert.deepEqual(P('2.5 1.25 0,5').list, [2.5, 1.25, 0.5]);
  assert.deepEqual(P('1,25,2,5,5,10').list, [10, 5, 2.5, 1.25], 'по возрастанию');
  /* где молчит: целые без дробных — каждое число блин (2 и 1 — не «2,1»); не число и слишком тяжёлое — ошибка */
  assert.deepEqual(P('20,10,5,2,1').list, [20, 10, 5, 2, 1]);
  assert.deepEqual(P('25,20').list, [25, 20], '«25,20» — не 25,2');
  assert.equal(P('абв').bad, 'абв'); assert.equal(P('25,,20').bad, '25,,20'); assert.equal(P('500').bad, '500'); assert.deepEqual(P('').list, []);
  /* как прочитано — под полем, до сохранения */
  assert.equal(a.get(`platesReadText(parsePlates('25,20,15,10,5,2,5,1,25'))`), 'Блины: 25 · 20 · 15 · 10 · 5 · 2,5 · 1,25 кг');
  assert.match(a.get(`platesReadText(parsePlates('абв'))`), /^Не получилось прочитать «абв»\. Впишите блины числами через запятую или пробел/);
  /* в английской версии запятая — только между блинами, дробная часть — через точку */
  const e = app('en');
  assert.deepEqual(e.json(`parsePlates('45,35,25,10,5,2.5').list`), [45, 35, 25, 10, 5, 2.5]);
  assert.deepEqual(e.json(`parsePlates('2,5').list`), [5, 2]);
  assert.equal(e.get(`(S.units = 'lb', platesReadText(parsePlates('45,35,2.5')))`), 'Plates: 45 · 35 · 2.5 lb');
});
test('единицы тела — отдельно от единиц снаряда: штанга в фунтах, вес тела и обхваты в кг и см (Руслан Н4)', () => {
  const a = app();
  a.get(`S.units = 'lb'; S.bodyUnits = 'kg'`);
  assert.deepEqual(a.json(`[bodyUnit(BODY_FIELDS[0]), bodyUnit(BODY_FIELDS[1]), bodyToU(BODY_FIELDS[0], 80), bodyToU(BODY_FIELDS[1], 90), bodyFromU(BODY_FIELDS[0], 82.5)]`), ['кг', 'см', 80, 90, 82.5]);
  assert.equal(a.get('wUnit()'), 'фунт', 'снаряд — в фунтах');
  /* и наоборот: снаряд в кг, тело в фунтах и дюймах */
  a.get(`S.units = 'kg'; S.bodyUnits = 'lb'`);
  assert.deepEqual(a.json(`[bodyUnit(BODY_FIELDS[0]), bodyUnit(BODY_FIELDS[1]), Math.round(bodyToU(BODY_FIELDS[0], 80) * 10) / 10, Math.round(bodyToU(BODY_FIELDS[1], 2.54 * 32) * 10) / 10, bodyUnitN(BODY_FIELDS[1], 32)]`), ['фунт', 'дюйм', 176.4, 32, 'дюйма']);
  /* где молчит: не выбирали — как единицы снаряда (у тех, кто уже в фунтах и дюймах, ничего не меняется) */
  a.get(`S.units = 'lb'; S.bodyUnits = null`);
  assert.deepEqual(a.json(`[bodyUnit(BODY_FIELDS[0]), bodyUnit(BODY_FIELDS[1])]`), ['фунт', 'дюйм']);
  /* переключатель в «Вес и замеры»: нажата та, в которой показано */
  assert.match(a.get('bodyUnitsHtml()'), /data-body-units="lb" aria-pressed="true"/);
  /* настройки: неверное значение — по умолчанию; копия переносит */
  const b = app('ru', {'podhod.settings.v1':JSON.stringify({units:'lb', bodyUnits:'stone'})});
  assert.equal(b.get('S.bodyUnits'), null);
  assert(b.json('RESTORE_KEYS').includes('bodyUnits'));
  const c = app('ru', {'podhod.settings.v1':JSON.stringify({units:'lb', bodyUnits:'kg'})});
  assert.equal(c.get('S.bodyUnits'), 'kg');
  /* английский: «Body units», «kg, cm» / «lb, in» */
  assert.match(plain(app('en').get('bodyUnitsHtml()')), /Body units kg, cm lb, in/);
});
test('фунты: «шагом 5 фунтов» и примеры в фунтах в параметрах места; разминка — «135 фунтов» одним куском и «настроить» без точки отдельно (Руслан п. 5, Н6)', () => {
  const a = app();
  a.get(`S.units = 'lb'; S.place = 'home'; ensurePlaces(S)`);
  const h = plain(a.get('placeWeightsHtml(placeOf())'));
  assert.match(h, /Через пробел: 25 — одна пара; 10 15 20 25; или ряд: 5–50 через 5\./); assert.match(h, /Пусто — любые, шагом 5 фунтов\./);
  assert.doesNotMatch(h, /фунт\.|4 6 8 10|2–30 через 2/);
  /* где молчит: в кг — как было, «шагом 2 кг» */
  a.get(`S.units = 'kg'`);
  const k = plain(a.get('placeWeightsHtml(placeOf())'));
  assert.match(k, /Через пробел: 5 — одна пара; 4 6 8 10; или ряд: 2–30 через 2\./); assert.match(k, /шагом 2 кг\./);
  /* разминка в фунтах: таблица шире (wu-lb), «настроить» — последнее слово, без «.» после кнопки */
  a.get(`S.units = 'lb'`);
  const w = a.get(`warmupHtml({ex:EXI.deadlift, rx:{reps:'5'}, eqIds:['bb']}, 225 * ${LB})`);
  assert.match(w, /class="wu-list wu-bb wu-lb"/); assert.match(w, /<small>фунтов<\/small>/);
  assert.match(w, /data-gear="1">настроить<\/button><\/p>/);
  a.get(`S.units = 'kg'`);
  assert.doesNotMatch(a.get(`warmupHtml({ex:EXI.deadlift, rx:{reps:'5'}, eqIds:['bb']}, 180)`), /wu-lb/);
});
test('после перерыва в заголовке карточки — столько повторов и весов пирамиды, сколько подходов сегодня: «3 × 5/3/1» (Руслан Н5)', () => {
  const a = app();
  const r = {sets:3, setsOwn:5, reps:'5/3/1/1/3', layoff:true};
  assert.equal(a.get(`rxRepsNow(${JSON.stringify(r)})`), '5/3/1');
  assert.deepEqual(a.json(`rxCut(${JSON.stringify(r)}, [100, 120, 140, 160, 180])`), [100, 120, 140]);
  /* где молчит: подходов как в плане; не пирамида; подходов больше, чем чисел */
  for (const x of [{sets:5, reps:'5/3/1/1/3'}, {sets:3, setsOwn:5, reps:'6–8'}, {sets:6, setsOwn:5, reps:'5/3/1'}]) assert.equal(a.get(`rxRepsNow(${JSON.stringify(x)})`), x.reps);
});
test('журнал: день с прогулкой фермера с гантелями — «с весом», а не «свой вес»; без веса — «свой вес» (Руслан Н7)', () => {
  const a = app(), d = '2026-12-08';
  a.get(`LOG.data = {farmer:[{d:'${d}', s:[[32, 20]]}]}`);
  assert(a.json(`[...kgDays()]`).includes(d));
  assert.match(a.get(`daysHtml()`), /<small>с весом<\/small>/); assert.doesNotMatch(a.get('daysHtml()'), /свой вес/);
  a.get(`LOG.data = {pushup:[{d:'${d}', s:[[null, 12], [null, 10]]}]}`);
  assert.match(a.get(`daysHtml()`), /<small>свой вес<\/small>/);
  a.get(`LOG.data = {bbbench:[{d:'${d}', s:[[60, 8]]}]}`);
  assert.doesNotMatch(a.get(`daysHtml()`), /свой вес|с весом/);
});

/* ---------- 5. тренажёры с блинами ---------- */
test('тренажёры с блинами на платформе или рычаге — «Вес блинов» и «Вес платформы не считайте»; стек — «Вес» (решение владельца, 4.126 Б, вопрос 4)', () => {
  const a = app(), wl = id => a.json(`weightLabel({ex:EXI.${id}, eqIds:EXI.${id}.eq.map(g => g[0])})`);
  for (const [id, note] of [['legpress', 'Вес платформы не считайте.'], ['legpresshigh', 'Вес платформы не считайте.'], ['lpcalf', 'Вес платформы не считайте.'],
    ['hacksquat', 'Вес платформы не считайте.'], ['seatedcalf', 'Вес рычага не считайте.'], ['tbarrow', 'Вес грифа не считайте.']]) {
    const w = wl(id); assert.equal(w.full, 'Вес блинов, кг', id); assert.equal(w.short, 'Блины, кг', id); assert.equal(w.plat, note, id);
  }
  /* где молчит: стек и блоки, штанга, гантели */
  for (const id of ['standcalf', 'legext', 'cablerow', 'squat', 'smithsquat']) { const w = wl(id); assert.equal(w.full, 'Вес, кг', id); assert.equal(w.plat, undefined, id); }
  assert.equal(wl('dbbench').full, 'Вес одной гантели, кг');
  /* в фунтах — «Вес блинов, фунт»; английский — Plate weight, Don’t count the sled */
  a.get(`S.units = 'lb'`); assert.equal(wl('legpress').full, 'Вес блинов, фунт');
  const e = app('en'); e.get(`S.units = 'lb'`);
  const we = e.json(`weightLabel({ex:EXI.legpress, eqIds:['legpress']})`); assert.equal(we.full, 'Plate weight, lb'); assert.equal(we.plat, 'Don’t count the sled.');
  /* карточка: строка под таблицей подходов */
  assert.match(a.get(`(S.units = 'kg', logRows({ex:EXI.legpress, eqIds:['legpress'], rx:{sets:3, reps:'8–12', rest:120}, has:() => false}).html)`), /<span class="lt-plat">Вес платформы не считайте\.<\/span>/);
  /* разминка: у тренажёра с блинами — не «шаг стека» */
  assert.match(a.get(`warmupHtml({ex:EXI.legpress, rx:{reps:'10'}, eqIds:['legpress']}, 140)`), /Шаг принят 5 кг\./);
  assert.match(a.get(`warmupHtml({ex:EXI.legext, rx:{reps:'10'}, eqIds:['legext']}, 60)`), /Шаг стека принят 5 кг\./);
});

/* ---------- 6. гриф Смита ---------- */
test('гриф Смита: по умолчанию — как обычный; вписан — блины и разминка у Смита по нему, у штанги — по обычному (решение владельца, 4.126 Б, вопрос 5)', () => {
  const a = app(), smith = {ex:'EXI.smithsquat', eqIds:['smith']}, bb = {ex:'EXI.squat', eqIds:['bb']};
  const it = o => `({ex:${o.ex}, eqIds:${JSON.stringify(o.eqIds)}, rx:{reps:'5'}})`;
  assert.equal(a.get(`gearU().smith`), null);
  assert.equal(a.get(`gearFor(${it(smith)}).bar`), 20, 'по умолчанию — как обычный гриф');
  a.get(`gearU().smith = 7`);
  assert.equal(a.get(`gearFor(${it(smith)}).bar`), 7); assert.equal(a.get(`gearFor(${it(bb)}).bar`), 20);
  /* 57 кг в Смите с грифом 7: по 25 на сторону; у штанги 57 — не собрать */
  assert.deepEqual(a.json(`plateSplit(57, gearFor(${it(smith)})).side`), [25]);
  assert.match(a.get(`platesHtml(57, ${it(smith)})`), /pl-25/); assert.doesNotMatch(a.get(`platesHtml(57, ${it(smith)})`), /не хватает/);
  assert.match(a.get(`warmupHtml(${it(smith)}, 100)`), /Гриф Смита 7 кг/);
  assert.match(a.get(`warmupHtml(${it(bb)}, 100)`), /Гриф 20 кг/);
  /* хранится вместе с грифом и блинами; в фунтах — свой */
  assert.deepEqual(a.json('gearObject()').smith, 7); assert.equal(a.json('gearObject()').lb.smith, null);
  const b = app('ru', {'podhod.gear.v1':JSON.stringify({bar:20, smith:15, plates:[20, 10], lb:{bar:45, smith:null, plates:[45]}})});
  assert.equal(b.get('GEAR_UNITS.kg.smith'), 15); assert.equal(b.get('GEAR_UNITS.lb.smith'), null);
  /* окно: поле «Гриф Смита», пусто — подсказка весом обычного грифа; диапазон моделей — по единицам */
  const h = b.get('gearDialogHtml()');
  assert.match(h, /<label>Гриф Смита, кг<input id="gear-smith"[^>]*value="15" placeholder="20"/);
  assert.match(plain(h), /у разных моделей — от 3 до 14 кг/);
  b.get(`S.units = 'lb'`); assert.match(b.get('gearDialogHtml()'), /value="" placeholder="45"/); assert.match(plain(b.get('gearDialogHtml()')), /от 6 до 30 фунтов/);
});

/* ---------- 7. политика ---------- */
test('политика: раздел в «Журнале» и отдельная страница — из одного файла (18f-policy.js); «Подробнее» ведёт на страницу; английский — весь', () => {
  const src = fs.readFileSync(path.join(root, 'src/js/18f-policy.js'), 'utf8');
  /* файл самодостаточный: выполняется отдельно от приложения (так его читает build.js) */
  const P = vm.runInNewContext(src + '\n;({POLICY_TITLE, POLICY_PAGE, parts:policyParts()})', {});
  assert.equal(P.parts.length, 6);
  const a = app(), html = a.get('policyHtml()');
  for (const [b, t] of P.parts) assert(html.includes(`<b>${b}</b> ${t.replace('{nick}', '@Sakrett')}`), b);
  /* фраза об удалении верна и на отдельной странице */
  assert(P.parts.every(([, t]) => !/в этом блоке/.test(t)));
  /* «Подробнее»: на сайте — рядом (своего языка), в офлайн-файле и на Floot — на сайте */
  assert.match(html, /<p class="j-policy-more"><a href="https:\/\/sakrett001-ai\.github\.io\/Lazy-gym-planner\/privacy\.html" target="_blank" rel="noopener">Подробнее<span class="vh">/);
  assert.equal(a.get(`(window.PodhodLang = {}, location.protocol = 'https:', policyUrl())`), 'privacy.html');
  assert.match(app('en').get('policyUrl()'), /Lazy-gym-planner\/en\/privacy\.html$/);
  /* английский: всё переведено (в странице не остаётся кириллицы) */
  const {translateJs} = require('../i18n/translate');
  const en = translateJs(src, JSON.parse(fs.readFileSync(path.join(root, 'i18n/en.json'), 'utf8')), null, {quotes:'“”'});
  const E = vm.runInNewContext(en + '\n;({POLICY_TITLE, POLICY_PAGE, parts:policyParts()})', {});
  assert.doesNotMatch(JSON.stringify(E), /[А-Яа-яЁё]/);
  assert.equal(E.POLICY_TITLE, 'Privacy policy');
  /* сервис-воркер держит страницу в оболочке языка */
  assert.match(fs.readFileSync(path.join(root, 'src/sw.js'), 'utf8'), /'\.\/' \+ dir \+ 'privacy\.html'\]/);
});

/* ---------- 8. календарь ---------- */
test('календарь: дата начала по умолчанию — понедельник этой недели (в среду — позавчера), первая неделя файла — текущая неделя цикла', () => {
  const a = app(), mon = d => a.get(`dayKey(weekMonday(new Date('${d}')))`);
  a.context.TextEncoder = TextEncoder;
  assert.equal(mon('2026-12-09T15:00:00'), '2026-12-07', 'среда');
  assert.equal(mon('2026-12-13T23:30:00'), '2026-12-07', 'воскресенье');
  assert.equal(mon('2026-12-14T08:00:00'), '2026-12-14', 'понедельник');
  assert.equal(mon('2027-01-01T12:00:00'), '2026-12-28', 'через новый год');
  /* окно: поле даты — понедельник этой недели */
  a.get(`Object.assign(S, {mode:'program', days:3, split:'full', week:2, place:'gym', goal:'mass', level:'mid'})`);
  const today = new Date(); const m = a.get(`dayKey(weekMonday())`);
  assert.match(a.get('icsDialogHtml()'), new RegExp(`id="ics-start" type="date" value="${m}"`));
  assert(new Date(m + 'T12:00:00') <= today && (today - new Date(m + 'T00:00:00')) < 7 * 864e5, m);
  /* файл с этого понедельника: события Пн, Ср, Пт этой недели — неделя цикла 2 (как в приложении), прошедшие — на своих датах */
  const ics = a.get(`icsText(weekMonday(new Date('2026-12-09T15:00:00')), '19:00', 4)`);
  const starts = [...ics.matchAll(/DTSTART:(\d{8})/g)].map(x => x[1]);
  assert.deepEqual(starts.slice(0, 3), ['20261207', '20261209', '20261211']);
  assert.match(ics.replace(/\r\n /g, ''), /SUMMARY:Тренировка: [^\r]*неделя 2 \(/);
});
