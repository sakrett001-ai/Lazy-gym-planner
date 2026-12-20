'use strict';
/* Выпуск 4.122, часть Б «Ясность» (план qa-plan-4.118.md, раздел 4.122; отчёты тестеров четвёртого прогона не сохранились —
   описание замечаний из задания координатора): картинка итога (замечание владельца 07.12.2026), плашка «Здоровье» короче,
   карточка «Компактно», журнал, одно название одного действия, «Поделиться», мелочи. Модель приложения на языке сборки —
   tools/lang-model.js; экран — tools/ui-check-4122b.mjs. */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {loadApp} = require('./lang-model');
const root = path.resolve(__dirname, '..');
const plain = h => String(h).replace(/<[^>]+>/g, ' ').replace(/&#39;|&rsquo;/g, '’').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

/* ---------- 1. картинка итога: системное меню, где можно отправить файл; иначе — скачивание и честный текст ---------- */
/* приложение с поддельными элементами итога, ссылкой download и navigator.share; share — функция или null */
function shareApp(lang, share) {
  const a = loadApp({lang});
  const el = {};
  for (const id of ['#wv-share', '#wv-share-msg', '#wv-share-img', '#wv-share-tip']) el[id] = {textContent:'', hidden:true, src:'', removeAttribute(k) { if (k === 'src') this.src = ''; }};
  const clicks = [], timers = [], made = [], revoked = [], shared = [];
  Object.assign(a.context.document, {querySelector:s => el[s] || null, body:{appendChild() {}},
    createElement:tag => ({tag, style:{}, click() { clicks.push({href:this.href, download:this.download}); }, remove() {}, setAttribute() {}, addEventListener() {}})});
  Object.assign(a.context, {File, Blob, setTimeout:(f, ms) => { timers.push(ms); return 0; },
    URL:{createObjectURL:() => { const u = `blob:test/${made.length + 1}`; made.push(u); return u; }, revokeObjectURL:u => revoked.push(u)}});
  if (share) Object.assign(a.context.navigator, {canShare:d => !!(d && d.files && d.files.length), share:async d => { shared.push(d); return share(d); }});
  /* итог тренировки без рисования картинки: картинка — готовый PNG-блоб */
  a.get(`shareSummarySet = (orig => sum => { shareSum = sum; shareBlob = null; shareMaking = null; shareUrlDrop(); paintShareButton(); })(shareSummarySet)`);
  a.get(`shareSummarySet({day:'2026-12-07', title:'Масса · Классика', n:16, worked:4, total:4559, min:19, rows:[]}); shareBlob = new Blob(['png'], {type:'image/png'});`);
  return {a, el, clicks, timers, made, revoked, shared};
}

test('картинка итога: где можно отправить файл — «Сохранить или отправить картинку» открывает системное меню с картинкой, без скачивания', async () => {
  const t = shareApp('ru', () => undefined);
  assert.equal(t.el['#wv-share'].textContent, 'Сохранить или отправить картинку');
  assert.equal(t.el['#wv-share'].hidden, false);
  await t.a.get('shareCard()');
  assert.equal(t.shared.length, 1, 'вызвано системное «Поделиться»');
  const f = t.shared[0].files[0];
  assert.equal(f.name, 'lazy-gym-2026-12-07.png'); assert.equal(f.type, 'image/png'); assert.equal(t.shared[0].title, 'Тренировка завершена');
  assert.equal(t.clicks.length, 0, 'файл не скачивается'); assert.equal(t.el['#wv-share-msg'].textContent, ''); assert.equal(t.el['#wv-share-img'].hidden, true);
  /* английская версия */
  const en = shareApp('en', () => undefined);
  assert.equal(en.el['#wv-share'].textContent, 'Save or send the picture');
});

test('картинка итога: меню закрыли — ничего не скачивается и не пишется; меню не открылось (нет разрешения) — скачивание и картинка крупно', async () => {
  const cancel = shareApp('ru', () => { throw Object.assign(new Error('cancel'), {name:'AbortError'}); });
  await cancel.a.get('shareCard()');
  assert.equal(cancel.shared.length, 1); assert.equal(cancel.clicks.length, 0); assert.equal(cancel.el['#wv-share-msg'].textContent, ''); assert.equal(cancel.el['#wv-share-img'].hidden, true);
  /* рамка без разрешения web-share: share() — NotAllowedError (статья Chrome о Web Share в рамках) */
  const denied = shareApp('ru', () => { throw Object.assign(new Error('Permission denied'), {name:'NotAllowedError'}); });
  await denied.a.get('shareCard()');
  assert.equal(denied.clicks.length, 1, 'скачивание'); assert.equal(denied.clicks[0].download, 'lazy-gym-2026-12-07.png');
  assert.equal(denied.el['#wv-share-img'].hidden, false); assert.equal(denied.el['#wv-share-img'].src, denied.clicks[0].href, 'показана та же картинка');
  assert.doesNotMatch(denied.el['#wv-share-msg'].textContent, /сохранена/);
});

test('картинка итога: без отправки файлов — «Сохранить картинку итога», скачивание, честный текст: «если скачал — в «Загрузках»», не нашли — долгое нажатие', async () => {
  for (const touch of [true, false]) {
    const t = shareApp('ru', null);
    t.a.context.matchMedia = q => ({matches:touch && /coarse/.test(q)});
    assert.equal(t.el['#wv-share'].textContent, 'Сохранить картинку итога');
    await t.a.get('shareCard()');
    assert.equal(t.clicks.length, 1); assert.equal(t.clicks[0].download, 'lazy-gym-2026-12-07.png');
    const msg = t.el['#wv-share-msg'].textContent;
    /* владелец: не писать «сохранена», если не знаем */
    assert.doesNotMatch(msg, /сохранена/i);
    assert.equal(msg, 'Если браузер скачал картинку (lazy-gym-2026-12-07.png), она в папке «Загрузки» (на Android — «Мои файлы» или «Файлы» → «Загрузки»). '
      + (touch ? 'Не нашли — сохраните картинку ниже долгим нажатием.' : 'Не нашли — сохраните картинку ниже правой кнопкой мыши.'));
    assert.equal(t.el['#wv-share-img'].hidden, false);
    assert.equal(t.el['#wv-share-tip'].textContent, touch ? 'Нажмите на картинку и подержите — телефон предложит сохранить её или отправить.' : 'Сохранить картинку можно и так: щёлкните по ней правой кнопкой мыши.');
    /* ссылка не отзывается сразу после нажатия (отозванная ссылка срывает скачивание молча); новый итог — отзывается */
    assert.deepEqual(t.revoked, []);
    t.a.get(`shareSummarySet({day:'2026-12-08', n:1, worked:1, total:0, rows:[]})`);
    assert.deepEqual(t.revoked, [t.clicks[0].href]); assert.equal(t.el['#wv-share-img'].hidden, true, 'новый итог — картинка прошлого убрана');
  }
  /* английская версия — без кириллицы */
  const en = shareApp('en', null);
  en.a.context.matchMedia = () => ({matches:true});
  await en.a.get('shareCard()');
  assert.equal(en.el['#wv-share-msg'].textContent, 'If your browser downloaded the picture (lazy-gym-2026-12-07.png), it’s in your Downloads folder (on Android: Files or My Files → Downloads). Can’t find it? Save the picture below with a long press.');
  assert.equal(en.el['#wv-share-tip'].textContent, 'Press and hold the picture — your phone will offer to save or send it.');
  assert.equal(en.el['#wv-share'].textContent, 'Save the summary picture');
});

test('картинка итога: без системного меню картинка с подсказкой видна сразу, как только нарисована, — до нажатия; с меню — нет', () => {
  for (const [share, shown] of [[null, true], [() => undefined, false]]) {
    const t = shareApp('ru', share);
    t.a.context.matchMedia = () => ({matches:true});
    t.a.get(`(() => { const b = shareBlob; shareBlob = null; shareReady(shareSum, b); })()`);
    assert.equal(t.el['#wv-share-img'].hidden, !shown, share ? 'с меню' : 'без меню');
    assert.equal(t.el['#wv-share-tip'].hidden, !shown);
    if (shown) { assert.match(t.el['#wv-share-img'].src, /^blob:test\//); assert.equal(t.el['#wv-share-tip'].textContent, 'Нажмите на картинку и подержите — телефон предложит сохранить её или отправить.'); assert.equal(t.clicks.length, 0, 'ничего не скачано без нажатия'); }
    /* картинка прошлого итога (итог сменился, пока рисовалась) — не показывается */
    const u = shareApp('ru', null); u.a.get(`(() => { const b = shareBlob, old = shareSum; shareSummarySet({day:'2026-12-08', n:1, worked:1, total:0, rows:[]}); shareReady(old, b); })()`);
    assert.equal(u.el['#wv-share-img'].hidden, true);
  }
});

test('картинка итога: разрешение появилось потом (рамка Floot с web-share) — кнопка становится «Сохранить или отправить» сама, при следующем итоге', () => {
  const t = shareApp('ru', null);
  assert.equal(t.el['#wv-share'].textContent, 'Сохранить картинку итога');
  Object.assign(t.a.context.navigator, {canShare:() => true, share:async () => {}});
  t.a.get(`shareSummarySet({day:'2026-12-08', n:2, worked:1, total:0, rows:[]})`);
  assert.equal(t.el['#wv-share'].textContent, 'Сохранить или отправить картинку');
  /* canShare есть, но файл не принимает — скачивание */
  t.a.context.navigator.canShare = () => false;
  assert.equal(t.a.get('canShareFiles()'), false);
});

test('картинка итога: тренировку завершили раньше — «7 из 10 подходов» на плитке и «2 из 4 подходов» у упражнения; сделано всё — как раньше', () => {
  const sp = x => JSON.parse(JSON.stringify(x).replace(/\u00a0|\u202f/g, ' '));
  const a = loadApp();
  assert.deepEqual(sp(a.json(`cardTiles({min:19, n:7, of:10, worked:3, total:2100})`)), [['19', 'минут'], ['7', 'из 10 подходов'], ['3', 'упражнения'], ['2 100', 'объём, кг']]);
  assert.deepEqual(a.json(`cardTiles({min:19, n:16, of:16, worked:4, total:0})`), [['19', 'минут'], ['16', 'подходов'], ['4', 'упражнения']]);
  assert.deepEqual(a.json(`cardTiles({n:16, worked:4, total:0})`), [['16', 'подходов'], ['4', 'упражнения']], 'без числа из плана — как раньше');
  assert.equal(a.get(`cardTiles({n:1, of:21, worked:1, total:0})[0][1]`), 'из 21 подхода');
  assert.equal(a.get('cardSetsText(2, 4)'), '2 из 4 подходов'); assert.equal(a.get('cardSetsText(4, 4)'), '4 подхода'); assert.equal(a.get('cardSetsText(3)'), '3 подхода');
  const en = loadApp({lang:'en'});
  assert.equal(en.get(`cardTiles({n:7, of:10, worked:3, total:0})[0][1]`), 'of 10 sets'); assert.equal(en.get('cardSetsText(2, 4)'), '2 of 4 sets');
});

test('картинка итога: на экране итога есть место для картинки крупно (alt — для диктора)', () => {
  const body = fs.readFileSync(path.join(root, 'src/body.html'), 'utf8');
  assert.match(body, /id="wv-share-msg" class="wv-muted" role="status"><\/p><p id="wv-share-tip" class="wv-muted wv-share-tip" hidden><\/p><img id="wv-share-img" class="wv-share-img" alt="Картинка итога тренировки"[^>]* hidden>/);
  const css = fs.readdirSync(path.join(root, 'src/css')).map(f => fs.readFileSync(path.join(root, 'src/css', f), 'utf8')).join('\n');
  assert.match(css, /\.wv-share-img \{[^}]*-webkit-touch-callout:default/, 'долгое нажатие не отключено');
});

/* ---------- 2. плашка «Здоровье»: врач и стоп-сигналы — всегда, остальное — «Подробнее» ---------- */
const healthBox = (a, health, extra = '') => a.get(`(() => { S.goal = 'gentle'; S.medOk = undefined; ${extra} S.health = ${JSON.stringify(health)}; ensureHealth(S); return healthHtml(); })()`);
const split = html => { const i = html.indexOf('<details class="hb-more"'); return {keep:html.slice(0, i), more:html.slice(i)}; };
const lis = html => [...html.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(m => m[1].replace(/&#39;|&rsquo;/g, '’'));
/* абзац стоп-сигналов (4.123: первым абзацем плашки) */
const stopP = html => { const m = html.match(/<summary>[^<]*<\/summary>\s*<p class="hb-stop">([\s\S]*?)<\/p>/); return m ? m[1].replace(/&#39;|&rsquo;/g, '’') : null; };

test('«Здоровье»: всегда видны «посоветуйтесь с врачом» и стоп-сигналы; после операции, при беременности, головокружениях и лекарствах — их строки о враче, дурноте и сахаре', () => {
  const a = loadApp();
  const HEART_STOP = a.get('HEART_STOP'), PREG_STOP = a.get('PREG_STOP'), SUGAR = a.get('MEDS_SUGAR');
  const cases = [
    [['heart'], 'Спросите врача, какая нагрузка вам подходит.', HEART_STOP, []],
    /* решение координатора по ревью 4.122: строка о сахаре — на виду (острый риск, как головокружение); с 4.127 (решение владельца
       11.12.2026) — при отметке «Диабет», а не при «Лекарствах» */
    [['heart', 'diabetes'], 'Спросите врача, какая нагрузка вам подходит.', HEART_STOP, [SUGAR]],
    [['diabetes'], 'Спросите врача, какая нагрузка вам подходит.', HEART_STOP, [SUGAR]],
    [['meds'], 'Спросите врача, какая нагрузка вам подходит.', HEART_STOP, []],
    [['chronic'], 'Спросите врача, какая нагрузка вам подходит.', HEART_STOP, []],
    [['surgery'], 'Спросите врача, какая нагрузка вам подходит.', HEART_STOP, ['После операции или травмы нагрузку и сроки согласуйте с врачом или реабилитологом; в «Что беречь?» отметьте, что восстанавливается.']],
    [['dizzy'], 'До осмотра врача не тренируйтесь.', HEART_STOP, [a.get('DIZZY_ACT')]],
    [['chest', 'pregnant'], 'До осмотра врача не тренируйтесь.', PREG_STOP, ['Нагрузку согласуйте с врачом, который ведёт беременность.']],
    [['pregnant'], 'Нагрузку согласуйте с врачом, который ведёт беременность.', PREG_STOP, []]
  ];
  for (const [h, doctor, stop, keepAlso] of cases) {
    const html = healthBox(a, h), {keep, more} = split(html);
    assert(plain(keep).includes(doctor), h + ': врач — на виду');
    /* 4.123 (Тимур 5, решение по плану 4.118): стоп-сигналы — первым абзацем под заголовком (было — последним пунктом видимого) */
    assert.equal(stopP(keep), stop, h + ': стоп-сигналы — первым абзацем под заголовком');
    assert(keep.indexOf('class="hb-stop"') < keep.indexOf('<p><b>'), h + ': стоп-сигналы — до «Вы отметили»');
    assert.equal(html.split(stop).length, 2, h + ': стоп-сигналы — один раз');
    for (const t of keepAlso) assert(lis(keep).includes(t), h + ': на виду — ' + t);
    if (!h.includes('diabetes')) assert(!html.includes(SUGAR), h + ': строки о сахаре нет');
    /* второстепенное — в «Подробнее» и не на виду */
    for (const t of lis(more)) assert(!keep.includes(t), h + ': не повторено');
    assert(more.includes('Ответы хранятся только на этом устройстве'), h);
  }
  /* «врач осмотрел и разрешил» — на виду (в ней — «прекратите и снова к врачу») */
  const ok = a.get(`(() => { S.health = ['chest']; ensureHealth(S); S.medOk = medSig(); return healthHtml(); })()`);
  assert.match(plain(split(ok).keep), /врач осмотрел вас и разрешил тренировки\. Если боль в груди, головокружение или обморок повторятся или станут сильнее — прекратите занятия и снова обратитесь к врачу/);
});

test('«Здоровье»: ничего не потеряно — все прежние строки на месте, по одному разу; дыхание, пульс, лекарства, беременность, возраст — в «Подробнее»', () => {
  const a = loadApp();
  const get = n => a.get(n);
  const all = {heart:[get('BREATH_MED'), get('PULSE_MED'), get('MEDS_HEAT'), get('MEDS_BP'), get('HEART_STOP')],
    meds:[get('BREATH_MED'), get('PULSE_MED'), get('MEDS_HEAT'), get('MEDS_BP'), get('HEART_STOP')],
    diabetes:[get('BREATH_MED'), get('PULSE_MED'), get('MEDS_SUGAR'), get('HEART_STOP')],
    pregnant:[get('PREG_BREATH'), get('PREG_OUT'), 'Если лёжа на спине становится нехорошо, выполняйте упражнение сидя или на боку.', get('PREG_DR'), get('PREG_STOP')]};
  for (const [h, want] of Object.entries(all)) {
    const html = healthBox(a, [h]), got = lis(html).concat(stopP(html) || []);
    for (const t of want) assert.equal(got.filter(x => x === t).length, 1, `${h}: ${t.slice(0, 50)}`);
  }
  const {more} = split(healthBox(a, ['heart']));
  /* 4.125 (Михаил Аркадьевич Н6): при «давлении» в «Подробнее» — и строка о том, в какой день без тяжёлых нагрузок (тема «давление») */
  assert.match(more, /<summary>Подробнее: дыхание, пульс, лекарства, давление, возраст<\/summary>/);
  /* при «Лекарствах» в «Подробнее» — вода и заминка, тема «лекарства» на кнопке остаётся; строк о сахаре нет (4.127) */
  const m = split(healthBox(a, ['meds']));
  assert(!(m.keep + m.more).includes(get('MEDS_SUGAR')) && !(m.keep + m.more).includes(get('MEDS_HYPO')) && m.more.includes(get('MEDS_HEAT')) && m.more.includes(get('MEDS_BP')));
  assert.match(m.more, /<summary>Подробнее: дыхание, пульс, лекарства<\/summary>/);
  /* при «Диабете» строки о сахаре — на виду, вода и заминка — не его (4.127) */
  const dm = split(healthBox(a, ['diabetes']));
  assert(dm.keep.includes(get('MEDS_SUGAR')) && dm.keep.includes(get('MEDS_HYPO')) && !(dm.keep + dm.more).includes(get('MEDS_HEAT')) && !(dm.keep + dm.more).includes(get('MEDS_BP')));
  assert(more.includes(get('AGE_ASK_LINE')), 'просьба указать возраст — в «Подробнее»');
  assert.match(split(healthBox(a, ['pregnant'])).more, /<summary>Подробнее: дыхание, беременность<\/summary>/);
  /* «Подробнее» помнится до перезагрузки страницы */
  a.get('healthMore = true');
  assert.match(healthBox(a, ['heart']), /<details class="hb-more" open>/);
});

test('«Здоровье»: полная строка о воде при мочегонных (решение по ревью 4.119) — ru и en; английская плашка без кириллицы', () => {
  const ru = loadApp(), en = loadApp({lang:'en'});
  assert.equal(ru.get('MEDS_HEAT'), 'Мочегонные и бета-блокаторы мешают телу охлаждаться: в жару и духоту занимайтесь легче и короче, пейте воду до, во время и после занятия; если питьё ограничено — спросите врача, сколько пить в дни тренировок и в жару.');
  assert.equal(en.get('MEDS_HEAT'), 'Diuretics and beta-blockers make it harder for your body to cool down: go lighter and shorter when it’s hot or humid, and drink water before, during and after your workout; if your fluids are limited, ask your doctor how much to drink on training days and in hot weather.');
  for (const h of [['heart'], ['heart', 'meds', 'dizzy'], ['pregnant', 'surgery'], ['chest', 'pregnant']]) {
    const html = healthBox(en, h);
    assert.doesNotMatch(plain(html), /[А-Яа-яЁё]/, h + ': ' + plain(html));
    assert.match(html, /<summary>Details(: [a-z ,]+)?<\/summary>/);
  }
});

/* ---------- 3. карточка «Компактно» ---------- */
test('карточка: «Подробнее» — мышцы, метки, история, порядок; в «Компактно» свёрнута, в «Подробно» раскрыта; стили прячут их только в свёрнутой', () => {
  const a = loadApp();
  const card = cards => a.get(`(() => { Object.assign(S, {mode:'single', goal:'mass', groups:['chest', 'back'], count:4, seed:3, fold:{cards:'${cards}'}}); ensureFold(S); cardFold.clear(); const p = buildPlan(); return {html:cardHtml(p.items[0], 0), cls:cardFoldClass(p.items[0].ex.id)}; })()`);
  const c = card('compact'), f = card('full');
  /* 4.131: в «Компактно» на телефоне темп и запас повторов — тоже в «Подробнее» (60-dense-4131.css) */
  assert.match(c.html, /<button type="button" class="cg-h c-more" data-cfold="more" aria-expanded="false"><span class="cg-x"><span class="cg-t">Подробнее<\/span><span class="cg-s">(темп и вес, )?мышцы(, нагрузка на суставы)?, история(, порядок)?<\/span>/);
  assert.doesNotMatch(c.cls, /open-more/); assert.match(f.cls, /open-more/); assert.match(f.html, /data-cfold="more" aria-expanded="true"/);
  /* «Заменить» и «Начать отсюда» — в карточке всегда; мышцы и запись — на месте (раскрываются) */
  for (const s of ['data-swap=', 'data-workout=', 'class="c-mus"', 'data-cfold="log"', 'data-hist=']) assert(c.html.includes(s), s);
  const css = fs.readFileSync(path.join(root, 'src/css/48-clarity-4122b.css'), 'utf8');
  assert.match(css, /\.card:not\(\.open-more\) \.c-mus, \.card:not\(\.open-more\) \.c-joints, \.card:not\(\.open-more\) \.c-move \{ display:none; \}/);
  assert.match(css, /\.card:not\(\.open-more\):not\(\.open-log\) \.lt-bar \[data-hist\] \{ display:none; \}/);
  /* английская версия */
  const en = loadApp({lang:'en'});
  const e = en.get(`(() => { Object.assign(S, {mode:'single', goal:'mass', groups:['chest'], count:3, seed:3, fold:{cards:'compact'}}); ensureFold(S); return cardHtml(buildPlan().items[0], 0); })()`);
  assert.match(e, /<span class="cg-t">Details<\/span><span class="cg-s">(tempo and load, )?muscles(, joint load)?, history(, order)?<\/span>/);
});

/* ---------- 4. журнал: тренировка раскрывается, «Ещё 5», копия — под тренировками ---------- */
const seedLog = (a, n) => a.get(`(() => { LOG.data = {}; const d = k => dayKey(new Date(Date.now() - k * 864e5));
  for (let i = 0; i < ${n}; i++) { (LOG.data.bbbench = LOG.data.bbbench || []).push({d:d(i * 2 + 1), s:[[40, 10], [40, 8]]}); if (i % 2) (LOG.data.dbrow = LOG.data.dbrow || []).push({d:d(i * 2 + 1), s:[[20, 10]]}); }
  for (const k in LOG.data) LOG.data[k].sort((x, y) => x.d < y.d ? -1 : 1); jdaysShown = JDAYS_STEP; JDAY_OPEN.clear(); })()`);
test('журнал: тренировка раскрывается — упражнения дня с подходами и объёмом; под списком «Ещё 5»; подпись — «объём»', () => {
  const a = loadApp();
  seedLog(a, 12);
  const sp = x => x.replace(/[\u00a0\u202f]/g, ' ');
  let h = sp(a.get('daysHtml()'));
  assert.match(h, /<p class="lb-h">Последние тренировки · объём<\/p>/); assert.doesNotMatch(h, /всего поднято/);
  assert.equal((h.match(/<li class="j-dli"><details class="j-day" data-jday="[\d-]+"><summary>/g) || []).length, 5, 'пять тренировок, каждая раскрывается');
  /* второй сверху день — жим и тяга: названия, подходы, объём */
  const day2 = h.split('<li class="j-dli">')[2];
  assert.match(day2, /<span class="j-dn">2 упражнения · 3 подхода<\/span><b class="j-dt">1 120<small>кг<\/small><\/b><\/summary><ul class="j-dex"><li><span class="j-dex-n">Жим штанги лёжа<\/span><span class="h-s">40×10 · 40×8<small class="h-ton">объём 720 кг<\/small><\/span><\/li><li><span class="j-dex-n">Тяга гантели одной рукой<\/span>/);
  assert.match(h, /<button type="button" class="btn-ghost j-more" data-jmore="1">Ещё 5<\/button>/);
  /* «Ещё 5» — ещё пять; дальше — сколько осталось; всё показано — кнопки нет */
  a.get('jdaysShown += JDAYS_STEP'); h = sp(a.get('daysHtml()'));
  assert.equal((h.match(/class="j-day"/g) || []).length, 10); assert.match(h, />Ещё 2<\/button>/);
  a.get('jdaysShown += JDAYS_STEP'); h = a.get('daysHtml()');
  assert.equal((h.match(/class="j-day"/g) || []).length, 12); assert.doesNotMatch(h, /data-jmore/);
  /* раскрытый день остаётся раскрытым после перерисовки */
  const d0 = h.match(/data-jday="([\d-]+)"/)[1];
  a.get(`JDAY_OPEN.add('${d0}')`); assert.match(a.get('daysHtml()'), new RegExp(`data-jday="${d0}" open>`));
  /* английская версия */
  const en = loadApp({lang:'en'}); seedLog(en, 7);
  const e = en.get('daysHtml()');
  assert.match(e, /<p class="lb-h">Recent workouts · volume<\/p>/); assert.match(e, />2 more<\/button>/); assert.doesNotMatch(plain(e), /[А-Яа-яЁё]/);
});

test('журнал: блок резервной копии и выгрузки — отдельным разделом под тренировками; при сбое хранилища строка о нём — наверху', () => {
  const src = fs.readFileSync(path.join(root, 'src/js/13-log.js'), 'utf8');
  const start = src.indexOf('let html = `<header class="p-head j-head">'), tpl = src.slice(start, start + 3000);
  const i = k => tpl.indexOf(k);
  assert(i('${daysHtml(byDays)}') > 0 && i('<section class="j-keep"') > i('${daysHtml(byDays)}'), 'копия — после тренировок');
  assert(i('${tools}') > i('<section class="j-keep"'), 'кнопки копии — в этом разделе');
  assert(i('${storeBad ? status : \'\'}') < i('<figure class="j-heat">'), 'сбой хранилища — наверху');
  assert(i('${storeBad ? \'\' : status}') > i('<section class="j-keep"'), 'обычная строка «где хранятся записи» — в разделе копии');
});

/* ---------- 5. одно название одного действия ---------- */
test('«Точно удалить?» — с «Отмена»: место, свой план, запись журнала, замер, испорченные данные', () => {
  const a = loadApp();
  /* место и свой план — разметка параметров */
  const planner = fs.readFileSync(path.join(root, 'src/js/11-planner.js'), 'utf8'), custom = fs.readFileSync(path.join(root, 'src/js/11d-custom.js'), 'utf8');
  assert.match(planner, /\$\{placeDel \? 'Точно удалить\?' : 'Удалить место'\}<\/button>\$\{placeDel \? `<button type="button" class="place-del del-no" data-place-del-no="1">\$\{'Отмена'\}<\/button>` : ''\}/);
  assert.match(custom, /\$\{cpDel \? 'Точно удалить\?' : 'Удалить план'\}<\/button>\$\{cpDel \? `<button type="button" class="place-del del-no" data-cp-del-no="1">\$\{'Отмена'\}<\/button>` : ''\}/);
  /* armDelete (запись журнала, замер, испорченные данные): рядом с переспросом — «Отмена»; она снимает переспрос */
  const made = [];
  const mk = (tag = 'button') => { const el = {tag, className:'', textContent:'', attrs:{}, classList:null, listeners:{}, isConnected:true, nextElementSibling:null,
    setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; }, addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }, remove() { this.isConnected = false; }, focus() { a.context.document.activeElement = this; },
    after(n) { this.nextElementSibling = n; n.isConnected = true; } };
    const cls = new Set(); el.classList = {add:c => { cls.add(c); el.className = [...cls].join(' '); }, remove:c => { cls.delete(c); el.className = [...cls].join(' '); }, contains:c => cls.has(c)}; made.push(el); return el; };
  a.context.document.createElement = tag => mk(tag);
  const timers = []; a.context.setTimeout = (f, ms) => { timers.push([f, ms]); return timers.length; };
  const btn = mk(); btn.classList.add('h-del'); btn.textContent = 'Удалить';
  a.context.__btn = btn;
  a.get(`armDelete(__btn, 'Точно удалить запись за 5 дек?', 'Удалить запись за 5 дек')`);
  const no = btn.nextElementSibling;
  assert.equal(btn.textContent, 'Точно удалить?'); assert(no && no.isConnected && no.textContent === 'Отмена' && /\bdel-no\b/.test(no.className) && /\bh-del\b/.test(no.className));
  no.onclick();
  assert.equal(btn.textContent, 'Удалить'); assert.equal(btn.classList.contains('armed'), false); assert.equal(no.isConnected, false, '«Отмена» ушла'); assert.equal(a.context.document.activeElement, btn, 'фокус — снова на «Удалить»');
  /* без ответа — переспрос снимается сам через 4 с вместе с «Отмена» */
  a.get(`armDelete(__btn, 'Точно удалить запись за 5 дек?', 'Удалить запись за 5 дек')`); a.context.document.activeElement = null;
  const no2 = btn.nextElementSibling; timers.at(-1)[0]();
  assert.equal(btn.textContent, 'Удалить'); assert.equal(no2.isConnected, false);
  /* английская версия */
  const en = fs.readFileSync(path.join(root, 'i18n/en.json'), 'utf8');
  assert.match(en, /"Отмена": "Cancel"/);
});

/* ---------- 6. «Поделиться»: нагрузка одной строкой над списком; от кого — в окне плана по ссылке ---------- */
test('текст плана: «Нагрузка в подходе» — одной строкой над списком, у упражнения — его процент в скобках; своё правило — своей строкой', () => {
  for (const lang of ['ru', 'en']) {
    const a = loadApp({lang});
    const t = a.get(`(() => { Object.assign(S, {mode:'single', goal:'strength', level:'mid', format:'classic', groups:['chest', 'back', 'biceps'], count:5, seed:3, fold:null}); plan = buildPlan(); return planText(); })()`);
    const lines = t.split('\n'), head = lines.findIndex(l => l === ''), loadL = lang === 'ru' ? 'Нагрузка в подходе: ' : 'Effort: ';
    const top = lines.slice(0, head).filter(l => l.startsWith(loadL));
    assert.equal(top.length, 1, t);
    assert.equal(top[0], lang === 'ru' ? 'Нагрузка в подходе: оставляйте силы ещё на 1–2 повтора; в скобках у упражнения — % от максимума на 1 повтор'
      : 'Effort: leave 1–2 reps in the tank; in parentheses after each exercise: % of your one-rep max');
    const ex = lines.slice(head + 1).filter(l => /^\d+\. /.test(l));
    assert(ex.filter(l => /\(≈ \d+(–\d+)?%\)$/.test(l)).length >= 3, ex.join('\n'));
    /* под упражнением — только своё правило (не общее) */
    for (const l of lines.slice(head + 1).filter(l => l.trim().startsWith(loadL))) assert(!l.includes(top[0].slice(loadL.length, top[0].indexOf(';'))) || l.includes(lang === 'ru' ? 'вариант' : 'variation'), l);
    if (lang === 'en') assert.doesNotMatch(t, /[А-Яа-яЁё]/);
  }
  /* программа на неделю: строка одна — под описанием недели */
  const a = loadApp();
  const p = a.get(`(() => { Object.assign(S, {mode:'program', goal:'mass', level:'mid', days:3, split:'full', week:1}); prog = buildProgram(); return planText(); })()`);
  assert.equal(p.split('\n').filter(l => l.startsWith('Нагрузка в подходе: ')).length, 1, p);
});

test('окно «План по ссылке»: от кого и для кого — первой строкой под заголовком, теми же словами, что в тексте плана', () => {
  const a = loadApp();
  a.get(`planIn = {link:true, from:'Кира', note:'', newer:false, unknown:[], cut:false, plans:[{name:'Ягодицы', for:'подписчицы', items:[{id:'squat', sets:4, reps:'8–10'}]}]}`);
  const h = a.get('planInHtml()');
  assert.match(h, /<h2>План по ссылке<\/h2><p class="pi-who">От кого: <b>Кира<\/b> · Для кого: <b>подписчицы<\/b><\/p>/);
  assert.doesNotMatch(h, /от: <b>/, 'мелкой строки «от: …» больше нет');
  const en = loadApp({lang:'en'});
  en.get(`planIn = {link:true, from:'Kira', note:'', newer:false, unknown:[], cut:false, plans:[{name:'Glutes', for:'followers', items:[{id:'squat', sets:4, reps:'8–10'}]}]}`);
  assert.match(en.get('planInHtml()'), /<p class="pi-who">From: <b>Kira<\/b> · For: <b>followers<\/b><\/p>/);
});

/* ---------- 7. мелочи ---------- */
test('свёрнутая нагрузка по мышцам: дробное число — с пояснением; без дробных — без него', () => {
  const a = loadApp();
  assert.match(a.get(`loadFoldHead('Подходов на группу мышц', 'Плечи 10,5, грудь 10,5, спина 9,5')`), /<\/button><p class="lb-half">Дробное число — подход засчитан наполовину: в упражнении эта мышца помогает\.<\/p>$/);
  assert.doesNotMatch(a.get(`loadFoldHead('Подходов на группу мышц', 'Плечи 10, грудь 9, спина 8')`), /lb-half/);
  const en = loadApp({lang:'en'});
  assert.match(en.get(`loadFoldHead('x', 'Shoulders 10.5, chest 9')`), /<p class="lb-half">A half means the set counts as half: this muscle assists in the exercise\.<\/p>/);
  const css = fs.readFileSync(path.join(root, 'src/css/48-clarity-4122b.css'), 'utf8');
  assert.match(css, /\.lb-half \{ display:none; \}\n\.p-load\.folded \.lb-half \{ display:block;/);
});

test('английская версия: кнопка уровня «Intermediate» не рвётся посередине; переключатель языка — в окне первых вопросов', () => {
  const css = fs.readFileSync(path.join(root, 'src/css/48-clarity-4122b.css'), 'utf8');
  assert.match(css, /html\[lang="en"\] \.seg-b \{ padding-inline:2px; \}/);
  assert.match(css, /html\[lang="en"\] \.seg-b b \{ -webkit-hyphens:auto; hyphens:auto; hyphenate-limit-chars:10 4 4; \}/);
  const body = fs.readFileSync(path.join(root, 'src/body.html'), 'utf8');
  assert.match(body, /<button type="button" id="fr-back" class="fr-link" hidden>.*?<\/button><button type="button" id="fr-lang" class="fr-link" hidden><\/button>/);
  const fr = fs.readFileSync(path.join(root, 'src/js/11k-first-run.js'), 'utf8');
  assert.match(fr, /if \(t\.id === 'fr-lang'\) \{ const ln = \$\('a\.lang'\); if \(ln\) ln\.click\(\); return; \}/, 'нажатие — та же ссылка, что в шапке (на Floot её перехватывает рамка)');
});
