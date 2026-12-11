'use strict';
/* Выпуск 4.127, часть Б (пятый прогон тестеров, сборка 4.124.0; решения владельца 11.12.2026):
   1. QR-код плана на телефоне с меню «Поделиться» (Кира Н1) — в браузере, tools/ui-check-4127b.mjs;
   2. ссылка с прилипшими «)», «…», «...», «.», «,», кавычками (Ксения Н5): знаки в конце отбрасываются, проверка — та же строгая;
   3. окно «План по ссылке» (Кира Н6, Н7, Н9, Н10): время у планки, заметка автора, место «Дом», а не «Дом (2)», строка «План по
      ссылке не добавлен» после «Закрыть»;
   4. фунты ↔ килограммы по ссылке (Руслан Н2): вес — шагом снаряда, а не «102,06 кг»;
   5. картинка итога: «лучший:», если подходы разные (Кира Н8);
   6. картинка предпросмотра ссылки без красных меток (Кира, Тимур Н13): src/og-image.png;
   7. текст плана: «Нагрузка в подходе» без «вариант полегче или посложнее:» и без двух двоеточий (Кира, п. 2);
   8. «В календарь» и у программы по ссылке (вопрос 4 страницы 4.126 А);
   9. календарь — с текущей недели цикла (вопрос 5 страницы 4.126 А);
   10. ✓ в таблице карточки с пустыми повторами — вопрос, как на экране тренировки (вопрос 2 страницы 4.126 Б). */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { JSDOM } = require('jsdom');
const { loadModel } = require('./biomechanics-audit');
const { loadApp } = require('./lang-model');
const root = path.resolve(__dirname, '..');
const plain = x => JSON.parse(JSON.stringify(x));
const sp = s => String(s).replace(/[  ]/g, ' ');
const LB = 0.45359237, lbKg = v => Math.round(v * LB * 1e5) / 1e5;

function app() {
  const m = loadModel({ fullApp: true });
  Object.assign(m.get('globalThis'), { CompressionStream, DecompressionStream, Blob, TextEncoder, TextDecoder });
  m.get('renderSetup=()=>{}; logRefresh=()=>{}; startRest=()=>{}; LOG.mode="local";');
  const a = m.get(`({S,EXI,LOG,WEEKS,buildPlan,ensureCustoms,customOf,openCustom,switchModeSettings,loadPlanSettings,frozenPlans,planFileObject,readPlanFile,readPlanLink,
    planLinkUrl,planLinkEncode,currentLinkObject,addPlans,PLACE_DEFAULTS,ensurePlaces,placeOf,planText,planCodeClean,denseFromFile,denseToFile,planInItems,planInSetup,planInHtml,
    planInKgText,planSamePlace,placeForIn,planInClosed,planLaterHtml,planLaterSet,cardBest,cardBestLine,icsText,icsOn,icsWeek0,tailButtons,logBlock,tickSet,kgYes,kgFix,todaySession})`);
  a.S.places = a.PLACE_DEFAULTS.map(p => ({ ...p, auto: p.id, equip: p.equip.slice() })); a.S.place = 'gym'; a.S.adapt = null; a.ensurePlaces(a.S);
  Object.assign(a.S, { mode: 'single', format: 'classic', goal: 'mass', level: 'mid', count: 5, groups: ['chest', 'back', 'shoulders'], fav: [], customs: [], custom: null, gen: null, seed: 7, protect: [], units: 'kg' });
  a.ensureCustoms(a.S);
  a.m = m;
  a.setMode = mode => { const prev = a.S.mode; a.S.mode = mode; a.switchModeSettings(prev); };
  a.own = (c, place) => {
    a.S.customs = [c]; a.S.custom = c.id; a.ensureCustoms(a.S);
    if (place) { a.S.place = place; a.ensurePlaces(a.S); }
    a.setMode('custom'); a.openCustom(c.id); a.m.get('plan = buildPlan({})');
  };
  a.link = async () => { const url = await a.planLinkUrl(a.currentLinkObject()); return url.slice(url.indexOf('#plan=') + 6); };
  return a;
}
/* свой план Киры: «Дом» только с гантелями, заметка, планка */
function kira() {
  const a = app();
  a.S.places.find(p => p.id === 'home').equip = ['db'];
  a.own({ id: 'k1', name: 'Попа и пресс дома', goal: 'cut', format: 'classic', level: 'beg', place: 'home', note: '3 раза в неделю, Пн/Ср/Пт. Разминка обязательно!',
    items: [{ id: 'glutebridge1' }, { id: 'bridge' }, { id: 'revlunge' }, { id: 'rdl' }, { id: 'crunch' }, { id: 'plank' }] }, 'home');
  return a;
}

/* ---------- 2. прилипшие знаки ---------- */
test('ссылка: «)», «…», «...», «.», «,», кавычки и пробел в конце отбрасываются; обрезанная и испорченная — по-прежнему «повреждена»', async () => {
  const a = kira(), code = await a.link();
  const bad = 'Ссылка на план повреждена: возможно, её обрезали при пересылке. Попросите прислать её ещё раз — целиком или файлом.';
  for (const tail of [')', '…', '...', '.', ',', '»', '"', '%22', '%E2%80%A6', '%C2%BB', ').', ' ', '%20', '…)', '!', '%E2%80']) {
    assert.equal(a.planCodeClean(code + tail), code, `хвост ${JSON.stringify(tail)}`);
    const r = await a.readPlanLink(code + tail);
    assert(!r.error && r.plans[0].name === 'Попа и пресс дома', `с «${tail}» план открывается: ${r.error || ''}`);
  }
  /* внутри кода ничего не чинится */
  assert.equal((await a.readPlanLink(code.slice(0, -10))).error, bad, 'обрезанная');
  assert.equal((await a.readPlanLink(code.slice(0, 40) + ')' + code.slice(40))).error, bad, '«)» внутри');
  const swapped = code.slice(0, 30) + (code[30] === 'A' ? 'B' : 'A') + code.slice(31);
  assert((await a.readPlanLink(swapped)).error, 'заменён один знак');
  assert.equal((await a.readPlanLink('abc')).error.slice(0, 22), 'Эта ссылка — не план L');
  assert.equal((await a.readPlanLink(')')).error, bad, 'одни знаки — пустой код');
  assert.equal((await a.readPlanLink('')).error, bad);
});

/* ---------- 4. фунты ↔ кг ---------- */
test('план в фунтах по ссылке: у получателя в кг — шагом снаряда (102,5 / 142,5 / 182,5 / 200 / 225), и обратно — кг в фунтах', async () => {
  const a = app(); a.S.units = 'lb';
  a.own({ id: 'r1', name: 'Пт тяга', goal: 'strength', format: 'classic', level: 'adv', place: 'gym',
    items: [{ id: 'deadlift', sets: 5, reps: '5/3/1/1/3', kg: [225, 315, 405, 440, 495].map(lbKg), ku: 'lb' }, { id: 'dbcurl', sets: 3, reps: '10', kg: [lbKg(25)], ku: 'lb' }] }, 'gym');
  const code = await a.link();
  /* файл и плотная ссылка несут единицу */
  const file = plain(a.planFileObject([a.customOf()], '', { link: true }));
  assert.equal(file.plans[0].items[0].ku, 'lb');
  assert.equal(plain(a.denseToFile(a.denseFromFile(file))).plans[0].items[0].ku, 'lb', 'плотная ссылка: девятое место — «lb»');
  const s = app(), r = await s.readPlanLink(code);
  assert.equal(r.plans[0].items[0].ku, 'lb');
  assert.equal(sp(s.planInKgText(r.plans[0].items[0])), ' · 102,5 / 142,5 / 182,5 / 200 / 225 кг', 'окно «План по ссылке» (было 102,06 / 142,88 / 183,71 / 199,58 / 224,53)');
  assert.equal(sp(s.planInKgText(r.plans[0].items[1])), ' · 12 кг', 'гантель — шагом гантелей (25 фунтов = 11,34 кг)');
  const [c] = s.addPlans(r.plans); s.setMode('custom'); s.openCustom(c.id); s.m.get('plan = buildPlan({})');
  assert.match(sp(s.planText()), /Становая тяга — 5 × 5\/3\/1\/1\/3 повт\., 102,5 \/ 142,5 \/ 182,5 \/ 200 \/ 225 кг/, 'после «Добавить» — те же веса в плане');
  /* у самого автора в фунтах — как вписал */
  assert.match(sp(a.planText()), /225 \/ 315 \/ 405 \/ 440 \/ 495 фунтов/);
  /* ссылка прежних версий (без единицы): вес — точный перевод фунтов, кратный 0,25 фунта, — читается как фунты */
  const old = plain(file); delete old.plans[0].items[0].ku; delete old.plans[0].items[1].ku;
  const z = await s.m.get('planLinkEncode')(old), r2 = await s.readPlanLink(z);
  assert.equal(sp(s.planInKgText(r2.plans[0].items[0])), ' · 102,5 / 142,5 / 182,5 / 200 / 225 кг', 'старая ссылка — тоже шагом');
  /* и обратно: кг у того, кто в фунтах */
  const k = app();
  k.own({ id: 'r2', name: 'Тяга кг', goal: 'strength', format: 'classic', level: 'adv', place: 'gym', items: [{ id: 'deadlift', sets: 3, reps: '5', kg: [100, 140, 182.5], ku: 'kg' }] }, 'gym');
  const kc = await k.link(), l = app(); l.S.units = 'lb';
  const r3 = await l.readPlanLink(kc);
  assert.equal(r3.plans[0].items[0].ku, undefined, 'в кг единица не пишется');
  assert.equal(sp(l.planInKgText(r3.plans[0].items[0])), ' · 220 / 310 / 400 фунтов');
  /* целые кг (100, 140) не похожи на фунты — не считаются фунтами */
  assert.equal(sp(app().planInKgText(r3.plans[0].items[0])), ' · 100 / 140 / 182,5 кг');
});

/* ---------- 3. окно «План по ссылке» ---------- */
test('окно ссылки: у планки — «2 × 20–30 с», заметка автора над списком; место — её «Дом», а не «Дом (2)»', async () => {
  const a = kira(), code = await a.link();
  const s = app(), r = await s.readPlanLink(code);
  const items = s.planInItems(r.plans[0]);
  assert.match(sp(items), /Планка на предплечьях <small>2 × 20–30 с<\/small>/, 'было «2 подхода»');
  assert.match(sp(items), /Ягодичный мостик <small>2 × 12–15<\/small>/);
  s.m.get(`planIn = ${JSON.stringify({ ...r, link: true })}`);
  const html = sp(s.planInHtml());
  assert.match(html, /<p class="c-note pi-note"><b>Заметка:<\/b> 3 раза в неделю, Пн\/Ср\/Пт\. Разминка обязательно!<\/p>/);
  assert(html.indexOf('pi-note') < html.indexOf('Планы по ссылке'), 'заметка — над списком');
  /* место: у подписчицы «Дом» по умолчанию (гантели, лента, ролик) — тот же план, что в «Доме» Киры (только гантели) */
  assert.match(html, /место: Дом[,<]/); assert.doesNotMatch(html, /новое место/);
  const [c] = s.addPlans(r.plans);
  assert.equal(s.S.places.find(p => p.id === c.place).name, 'Дом');
  assert.deepEqual(plain(s.S.places.map(p => p.name)), ['Зал', 'Дом', 'Улица', 'Дома с эспандером'], 'нового места нет');
  s.setMode('custom'); s.openCustom(c.id); s.m.get('plan = buildPlan({})');
  assert.deepEqual(plain(s.m.get('plan.items.map(it => [it.ex.id, it.name])')), plain(a.m.get('plan.items.map(it => [it.ex.id, it.name])')), 'у подписчицы — те же упражнения и названия');
  /* её «Дом» без гантелей — план в нём другой: новое место, и окно называет его тем именем, которое оно получит */
  const t = app(); t.S.places.find(p => p.id === 'home').equip = ['band'];
  t.m.get(`planIn = ${JSON.stringify({ ...r, link: true })}`);
  assert.match(sp(t.planInSetup(r.plans[0])), /новое место: Дом \(2\)/);
  const [d] = t.addPlans(r.plans);
  assert.equal(t.S.places.find(p => p.id === d.place).name, 'Дом (2)');
  /* недельная программа: одно место на все планы */
  const w = app(); w.S.places.find(p => p.id === 'home').equip = ['db']; w.S.place = 'home'; w.ensurePlaces(w.S);
  Object.assign(w.S, { goal: 'cut', level: 'beg' }); w.setMode('program'); w.S.days = 3; w.S.split = 'full'; w.m.get('prog = buildProgram()');
  const wc = await w.link(), x = app(), rw = await x.readPlanLink(wc), added = x.addPlans(rw.plans);
  assert.equal(new Set(added.map(c => c.place)).size, 1); assert.equal(x.S.places.find(p => p.id === added[0].place).name, 'Дом');
});

test('окно ссылки: заметки разных планов — у своего плана; одинаковая — один раз над списком', () => {
  const s = app();
  const r = { link: true, plans: [{ name: 'А', note: 'Разминка!', items: [{ id: 'squat' }] }, { name: 'Б', note: 'Растяжка', items: [{ id: 'bbbench' }] }], unknown: [], from: '' };
  s.m.get(`planIn = ${JSON.stringify(r)}`);
  const html = s.planInHtml();
  assert.doesNotMatch(html, /pi-note"/); assert.match(html, /<small class="pi-row-note">Заметка: Разминка!<\/small>/); assert.match(html, /pi-row-note">Заметка: Растяжка/);
  r.plans[1].note = 'Разминка!'; s.m.get(`planIn = ${JSON.stringify(r)}`);
  const one = s.planInHtml();
  assert.equal(one.match(/Разминка!/g).length, 1); assert.doesNotMatch(one, /pi-row-note/);
});

test('«Закрыть» не теряет план: строка «Вам прислали план «…» — он ещё не добавлен» с «Посмотреть» и «Не нужно»; файл — без строки', async () => {
  const a = kira(), code = await a.link(), s = app(), r = await s.readPlanLink(code);
  s.m.get(`planIn = ${JSON.stringify({ ...r, link: true, code })}`); s.planInClosed();
  const h = sp(s.planLaterHtml());
  assert.match(h, /^<p class="pl-later" id="pl-later"><span>Вам прислали план «Попа и пресс дома» — он ещё не добавлен\.<\/span>/);
  assert.match(h, /data-pl-later="open" aria-haspopup="dialog">Посмотреть<\/button><button type="button" class="fr-again" data-pl-later="no">Не нужно<\/button>/);
  s.planLaterSet(null); assert.equal(s.planLaterHtml(), '');
  /* окно файла или битая ссылка — строки нет */
  s.m.get(`planIn = ${JSON.stringify({ ...r, code })}`); s.planInClosed(); assert.equal(s.planLaterHtml(), '');
  s.m.get(`planIn = ${JSON.stringify({ error: 'x', link: true, code })}`); s.planInClosed(); assert.equal(s.planLaterHtml(), '');
  /* программа — её названием */
  const w = app(); w.S.place = 'home'; w.ensurePlaces(w.S); w.setMode('program'); w.S.days = 3; w.m.get('prog = buildProgram()');
  const wc = await w.link(), rw = await s.readPlanLink(wc);
  s.m.get(`planIn = ${JSON.stringify({ ...rw, link: true, code: wc })}`); s.planInClosed();
  assert.match(sp(s.planLaterHtml()), /Вам прислали план «Всё тело · неделя 1» — он ещё не добавлен\./);
  /* английская версия */
  const en = loadApp({ lang: 'en' });
  Object.assign(en.context, { CompressionStream, DecompressionStream, Blob, TextEncoder, TextDecoder });
  const re = await en.get(`readPlanLink(${JSON.stringify(code)})`);
  en.get(`planIn = ${JSON.stringify({ ...re, link: true, code })}; planInClosed()`);
  assert.match(en.get('planLaterHtml()'), /You were sent the plan “.+”\. It hasn’t been added yet\.<\/span>.*>View<\/button>.*>Dismiss<\/button>/);
});

/* ---------- 5. картинка итога ---------- */
test('картинка итога: «лучший:», если подходы разные; один подход или все одинаковые — без него', () => {
  const a = app(), E = a.EXI;
  const line = (id, sets) => sp(a.cardBestLine({ ex: E[id], n: sets.length, of: 0, best: a.cardBest(E[id], sets) }));
  assert.equal(line('bicycle', [[null, 20], [null, 9]]), '2 подхода · лучший: 20 повт.', 'Кира: «Велосипед» 20 и 9');
  assert.equal(line('rdl', [[6, 13], [6, 10]]), '2 подхода · лучший: 6 кг × 13');
  assert.equal(line('rdl', [[6, 13], [6, 13]]), '2 подхода · 6 кг × 13', 'все одинаковые — правда без «лучший»');
  assert.equal(line('rdl', [[6, 13]]), '1 подход · 6 кг × 13');
  assert.equal(line('plank', [[null, 30], [null, 45]]), '2 подхода · лучший: 45 с');
  /* узкая строка рядом с QR и мелкий размер — тот же текст (было: «2 подхода · 20 повт.») */
  const src = fs.readFileSync(path.join(root, 'src/js/14c-share-card.js'), 'utf8');
  assert.match(src, /return \{name:cardClean\(r\.name\), right:line, det:line\}/);
});

/* ---------- 6. картинка предпросмотра ---------- */
function pngRgb(file) {
  const b = fs.readFileSync(file); let i = 8, w, h, type, pal; const idat = [];
  while (i < b.length) { const n = b.readUInt32BE(i), t = b.toString('ascii', i + 4, i + 8), d = b.subarray(i + 8, i + 8 + n); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); type = d[9]; } else if (t === 'PLTE') pal = d; else if (t === 'IDAT') idat.push(d); i += 12 + n; }
  assert.equal(type, 3, 'PNG с палитрой');
  const raw = zlib.inflateSync(Buffer.concat(idat)); let prev = Buffer.alloc(w); const px = [];
  for (let y = 0; y < h; y++) {
    const f = raw[y * (w + 1)], row = Buffer.from(raw.subarray(y * (w + 1) + 1, (y + 1) * (w + 1)));
    for (let x = 0; x < w; x++) { const a = x ? row[x - 1] : 0, up = prev[x], c = x ? prev[x - 1] : 0; row[x] = (row[x] + (f === 1 ? a : f === 2 ? up : f === 3 ? (a + up) >> 1 : f === 4 ? (() => { const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? up : c; })() : 0)) & 255; }
    px.push(row); prev = row;
  }
  return { w, h, at: (x, y) => { const k = px[y][x]; return [pal[k * 3], pal[k * 3 + 1], pal[k * 3 + 2]]; } };
}
test('картинка предпросмотра ссылки (og-image.png): в трёх панелях с фигурами нет красных меток нагрузки', () => {
  const im = pngRgb(path.join(root, 'src/og-image.png'));
  assert.deepEqual([im.w, im.h], [1200, 630]);
  for (const [x0, x1] of [[30, 570], [590, 870], [890, 1170]]) {
    let red = 0;
    for (let y = 186; y < 600; y++) for (let x = x0; x < x1; x++) { const [r, g, b] = im.at(x, y); if (r > 200 && g < 110 && b < 100) red++; }
    assert.equal(red, 0, `панель ${x0}–${x1}: красных точек ${red} (в 4.126 у отжиманий — 577)`);
  }
  assert.ok(fs.readFileSync(path.join(root, 'tools/og-image.mjs'), 'utf8').includes("motionPrefs.stress = false"), 'картинку перерисовывает сценарий — без меток');
});

/* ---------- 7. текст плана ---------- */
test('текст плана: «Нагрузка в подходе» без «вариант полегче или посложнее:» и без двух двоеточий; лента и противовес — что подбирать', async () => {
  const a = kira(), t = a.planText();
  assert.doesNotMatch(t, /вариант полегче или посложнее/);
  for (const l of t.split('\n').filter(l => /Нагрузка в подходе/.test(l))) assert.equal((l.match(/:/g) || []).length, 1, l);
  assert.match(t, /^Нагрузка в подходе: до последнего чистого повтора$/m, 'общее правило — без приставки');
  /* неделя: «оставляйте силы ещё на 4 повтора» одной строкой над списком, у упражнений без веса своей строки нет */
  const w = app(); w.S.places.find(p => p.id === 'home').equip = ['db']; w.S.place = 'home'; w.ensurePlaces(w.S);
  Object.assign(w.S, { goal: 'cut', level: 'beg' }); w.setMode('program'); w.S.days = 3; w.m.get('prog = buildProgram()');
  const wt = w.planText();
  assert.doesNotMatch(wt, /вариант полегче или посложнее/);
  assert.match(wt, /^Нагрузка в подходе: оставляйте силы ещё на 4 повтора$/m);
  assert.doesNotMatch(wt, /^ {3}Нагрузка в подходе: оставляйте силы ещё на 4 повтора$/m, 'то же правило у упражнения — не повторяется');
  /* лента: своя строка — «Натяжение ленты: …» */
  const b = app(); b.S.place = 'homeband'; b.ensurePlaces(b.S);
  b.own({ id: 'b1', name: 'Лента', goal: 'mass', format: 'classic', level: 'mid', place: 'homeband', items: [{ id: 'bandrow' }, { id: 'pushup' }] }, 'homeband');
  const bt = b.planText();
  assert.match(bt, /^ {3}Натяжение ленты: /m, bt);
  assert.doesNotMatch(bt, /Нагрузка в подходе: натяжение ленты:/);
  /* английская версия — то же */
  const en = loadApp({ lang: 'en' });
  en.get(`S.places.find(p => p.id === 'home').equip = ['db']; S.place = 'home'; ensurePlaces(S); Object.assign(S, {goal:'cut', level:'beg', mode:'program', days:3, split:'full'}); prog = buildProgram()`);
  const et = en.get('planText()');
  assert.doesNotMatch(et, /easier or harder variation:/); assert.match(et, /^Effort: /m);
  for (const l of et.split('\n').filter(l => /^\s*Effort/.test(l))) assert.equal((l.match(/:/g) || []).length, 1, l);
});

/* ---------- 8, 9. календарь ---------- */
const summaries = ics => [...ics.matchAll(/SUMMARY:([^\r]*(?:\r\n [^\r]*)*)/g)].map(m => m[1].replace(/\r\n /g, ''));
const starts = ics => [...ics.matchAll(/DTSTART:(\d{8})/g)].map(m => m[1]);
test('календарь: недели цикла — с текущей (неделя 3 → 3, 4, 1, 2), дальше по кругу', () => {
  const a = app(); a.setMode('program'); a.S.days = 3; a.S.split = 'full'; a.S.week = 3;
  const ics = a.icsText(new Date('2026-12-14T12:00:00'), '19:00', 8), s = summaries(ics);
  assert.equal(s.length, 24);
  assert.deepEqual(s.map(x => +x.match(/неделя (\d)/)[1]), [3, 3, 3, 4, 4, 4, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 1, 1, 1, 2, 2, 2]);
  assert.match(s[0], /^Тренировка: Всё тело А · неделя 3 \(пик\)$/);
  assert.equal(a.S.week, 3, 'неделя программы не тронута');
  assert.equal(a.icsWeek0(), 3);
});

test('календарь и у программы по ссылке: её дни, названия и неделя цикла (c.week); кнопка — под планом, где у своей программы', async () => {
  const w = app(); w.setMode('program'); w.S.days = 3; w.S.split = 'full'; w.S.week = 1; w.m.get('prog = buildProgram()');
  const code = await w.link(), s = app(), r = await s.readPlanLink(code), added = s.addPlans(r.plans);
  for (const c of added) c.week = 2;
  s.setMode('custom'); s.openCustom(added[0].id); s.m.get('plan = buildPlan({})');
  assert.equal(s.icsOn(), true); assert.match(s.tailButtons(), /id="ics-open"/);
  const ics = s.icsText(new Date('2026-12-14T12:00:00'), '19:00', 4), sm = summaries(ics);
  assert.deepEqual(sm.slice(0, 3), ['Тренировка: Всё тело А · неделя 2 (нагрузка)', 'Тренировка: Всё тело Б · неделя 2 (нагрузка)', 'Тренировка: Всё тело В · неделя 2 (нагрузка)']);
  assert.deepEqual(sm.map(x => +x.match(/неделя (\d)/)[1]), [2, 2, 2, 3, 3, 3, 4, 4, 4, 1, 1, 1]);
  assert.deepEqual(starts(ics).slice(0, 3), ['20261214', '20261216', '20261218'], 'Пн, Ср, Пт');
  assert.deepEqual(plain(added.map(c => c.week)), [2, 2, 2], 'неделя планов не тронута');
  const flat = ics.replace(/\r\n /g, ''), desc = n => (flat.split('BEGIN:VEVENT').find(e => e.includes(`неделя ${n} (`)) || '').match(/DESCRIPTION:([^\r]*)/)[1].replace(/\\n/g, '\n');
  assert.match(desc(2), /^1\. .+ — \d × /m, 'в описании — упражнения с подходами');
  assert.match(desc(2), /Неделя|нагрузк|повтор/i);
  /* один свой план — не программа: кнопки нет */
  const o = app(); o.own({ id: 'x', name: 'Один', items: [{ id: 'squat' }] });
  assert.equal(o.icsOn(), false); assert.doesNotMatch(o.tailButtons(), /ics-open/);
});

/* ---------- 10. ✓ в таблице карточки ---------- */
function table(a, id) {
  const d = new JSDOM('<!doctype html><body></body>').window.document;
  d.body.innerHTML = `<article class="card" data-ex="${id}">${a.logBlock(a.m.get('plan').items.find(x => x.ex.id === id))}</article>`;
  const box = d.querySelector('.c-log'), q = (k, f) => box.querySelector(`.lt-r[data-k="${k}"] [data-f="${f}"]:not([data-side])`);
  return { d, box, reps: k => q(k, 'reps'), kg: k => q(k, 'kg'), tick: k => a.tickSet(box.querySelector(`[data-tick][data-k="${k}"]`)),
    ask: () => { const e = box.querySelector('.lt-kq'); return e ? [e.querySelector('.lt-cft').textContent, ...[...e.querySelectorAll('button')].map(b => b.textContent)] : null; },
    err: () => (box.querySelector('.lt-err') || {}).textContent || '' };
}
test('✓ в карточке с пустыми повторами: вопрос «Записать цель подхода — 8 повторов?», «Записать» / «Вписать»; у диапазона — число подхода выше или ошибка', () => {
  const a = app();
  a.own({ id: 'c', name: 'Т', goal: 'mass', level: 'mid', items: [{ id: 'bbbench', sets: 3, reps: '8', kg: [60] }, { id: 'dbbench', sets: 3 }] }, 'gym');
  a.LOG.data = {};
  const t = table(a, 'bbbench');
  t.tick(0);
  assert.deepEqual(t.ask(), ['Повторы не вписаны. Записать цель подхода — 8 повторов?', 'Записать', 'Вписать']);
  assert.equal(a.todaySession('bbbench', false), null, 'до ответа ничего не записано (было: ✓ молча писал подсказку)');
  a.kgYes('bbbench', t.box);
  assert.deepEqual(plain(a.todaySession('bbbench', false).s[0]), [60, 8], '«Записать» — 60 кг × 8');
  assert.equal(t.reps(0).value, '8'); assert.equal(t.ask(), null);
  /* «Вписать» — курсор в поле повторов */
  t.tick(1); a.kgFix('bbbench', t.box);
  assert.equal(t.d.activeElement, t.reps(1)); assert.equal(t.ask(), null);
  assert.equal(a.todaySession('bbbench', false).s.filter(Boolean).length, 1);
  /* диапазон «8–12», первый подход — предложить нечего: ошибка, ничего не записано */
  const u = table(a, 'dbbench');
  u.kg(0).value = '20'; u.tick(0);
  assert.equal(u.ask(), null); assert.equal(u.err(), 'Укажите целое количество выполненных повторов.');
  assert.equal(a.todaySession('dbbench', false), null);
  /* второй подход после записанного 9 — «Записать 9 повторов, как в прошлом подходе?» */
  u.reps(0).value = '9'; u.tick(0);
  u.tick(1);
  assert.deepEqual(u.ask(), ['Повторы не вписаны. Записать 9 повторов, как в прошлом подходе?', 'Записать', 'Вписать']);
  a.kgYes('dbbench', u.box);
  assert.deepEqual(plain(a.todaySession('dbbench', false).s.map(x => x && x[1])), [9, 9]);
  /* вписанные повторы — без вопроса, как раньше */
  u.reps(2).value = '7'; u.tick(2);
  assert.equal(u.ask(), null); assert.equal(a.todaySession('dbbench', false).s[2][1], 7);
});
