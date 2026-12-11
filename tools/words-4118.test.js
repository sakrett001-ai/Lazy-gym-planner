'use strict';
/* 4.118, часть Б: слова и тексты о здоровье (план qa-plan-4.112.md, раздел 4.118 и решения 6.4.113.3, 6.4.113.5, 7.4.115.3).
   Экраны в браузере — tools/ui-check-4118b.mjs. Модель приложения — tools/lang-model.js (русская и английская сборки). */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./lang-model');

/* ---------- строка под «Жим / тяга / ноги» на три дня (решение 7.4.115.3) ---------- */
test('split note: push / pull / legs on three days says each muscle works once a week, Full body is better for growth', () => {
  const ru = loadApp({ lang: 'ru' }), en = loadApp({ lang: 'en' });
  const r = ru.json(`[splitNote('ppl',3),splitNote('ppl',5),splitNote('full',3),splitNote('ul',4)]`);
  /* «3», как «При 5 тренировках» в описании сплита; «Всё тело» — с неразрывным пробелом (кавычки не расходятся по строкам) */
  assert.match(r[0], /^Толкающие мышцы.*При 5 тренировках.* При 3 тренировках каждая мышца работает раз в неделю — для роста лучше «Всё\u00a0тело»\.$/);
  for (const t of r.slice(1)) assert.doesNotMatch(t, /При 3 тренировках/);
  const e = en.json(`[splitNote('ppl',3),splitNote('ppl',5)]`);
  assert.match(e[0], /With 5 workouts.* With 3 workouts, each muscle gets trained only once a week — to build muscle, Full\u00a0body works better\.$/);
  assert.doesNotMatch(e[1], /only once/);
  assert.doesNotMatch(e.join(' '), /[А-Яа-яЁё]/);
});

/* ---------- грыжа диска и поясница — советы по технике (решение 6.4.113.3; 4.118 — решение по вопросу 2) ----------
   Там же, где совет «на дорожке — только шаг» при отметке: в «Технике выполнения» карточки (rx.notes). Без замены упражнения
   и без утверждений о вреде. «Грыжа диска» — вариант «При грыже диска: …»; одна «Поясница» — «Бережём поясницу: …»; обе —
   один совет, вариант грыжи; без этих отметок совета нет */
test('herniated disc and lower back: technique tips for the seated band row and the high-foot leg press', () => {
  const TIP = /грыже диска|herniated disc|Бережём поясницу|Protecting your lower back/;
  for (const lang of ['ru', 'en']) {
    const a = loadApp({ lang });
    const tips = mark => a.json(`(()=>{S.protect=${JSON.stringify(mark)};ensureProtect(S);return ['bandrow','legpresshigh','legpress','squat'].map(id=>previewItem(id).rx.notes.filter(n=>${TIP}.test(n)));})()`);
    const disc = tips(['disc']), back = tips(['lumbar']), both = tips(['lumbar', 'disc']);
    for (const [name, got] of [['disc', disc], ['lumbar', back], ['both', both]]) assert.deepEqual(got.map(n => n.length), [1, 1, 0, 0], `${lang} ${name}: ровно один совет`);
    assert.deepEqual(both, disc, `${lang}: при обеих отметках — вариант грыжи`);
    if (lang === 'ru') {
      assert.deepEqual(disc.flat(), ['При грыже диска: сядьте на возвышение или согните колени, поясница ровная.', 'При грыже диска: опускайте платформу, пока таз не отрывается от спинки.']);
      assert.deepEqual(back.flat(), ['Бережём поясницу: сядьте на возвышение или согните колени, поясница ровная.', 'Бережём поясницу: опускайте платформу, пока таз не отрывается от спинки.']);
    } else {
      assert(disc.flat().every(t => t.startsWith('With a herniated disc: ')) && back.flat().every(t => t.startsWith('Protecting your lower back: ')));
      assert.doesNotMatch(disc.concat(back).flat().join(' '), /[А-Яа-яЁё]/);
    }
    for (const mark of [[], ['knees'], ['shoulders', 'neck']]) assert.deepEqual(tips(mark).flat(), [], `${lang}: ${mark}`);
    /* в карточке — в «Технике выполнения», как совет про дорожку */
    const card = a.get(`(()=>{S.protect=['disc'];ensureProtect(S);const it=previewItem('bandrow');return cardHtml({...it,slot:0,label:'1',eqLine:'',name:it.ex.name},0);})()`);
    assert.match(card, lang === 'ru' ? /<details class="tech">[\s\S]*<p class="t-tip">При грыже диска: сядьте на возвышение/ : /<details class="tech">[\s\S]*<p class="t-tip">With a herniated disc: sit on/);
  }
});

/* ---------- лекарства: сахароснижающие, мочегонные, от давления (решение 6.4.113.5; 4.118 — по вопросу 3) ----------
   Строки — в плашке «Здоровье» при отметке «Лекарства от хронической болезни» (источники — 11l-health.js: ADA 2026, раздел 5;
   IHS; позиция ACSM 2004 «Exercise and Hypertension»); без неё — нет */
test('medications: blood sugar, diuretics and blood pressure lines in the Health box with the medications mark; water and cool-down also with blood pressure', () => {
  for (const lang of ['ru', 'en']) {
    const a = loadApp({ lang });
    const box = h => a.get(`(()=>{S.health=${JSON.stringify(h)};ensureHealth(S);return healthHtml();})()`);
    /* 4.119 (Михаил Аркадьевич 3): круг лекарств — как в ADA 2026, раздел 5: инсулин и таблетки, усиливающие выделение инсулина */
    const sugar = lang === 'ru' ? /инсулин или таблетки, которые усиливают выделение инсулина/ : /insulin or pills that make your body release more insulin/;
    const heat = lang === 'ru' ? /Мочегонные и бета-блокаторы мешают телу охлаждаться/ : /Diuretics and beta-blockers make it harder for your body to cool down/;
    /* 4.118 (решение по вопросу 3): лекарства от давления — заканчивать постепенно (ACSM 2004, Pescatello et al.) */
    /* 4.119: короче — место в плашке при шрифте 200 % (11l-health.js) */
    const bp = lang === 'ru' ? /Лекарства от давления: заканчивайте занятие постепенно — несколько минут спокойного шага\./ : /Blood pressure medication: end your workout gradually — finish with a few minutes of easy walking\./;
    /* 4.127 (решение владельца 11.12.2026): строка о сахаре — при отметке «Диабет», а не при «Лекарствах» */
    const on = box(['meds', 'diabetes']);
    assert.match(on, sugar); assert.match(on, heat); assert.match(on, bp);
    assert.doesNotMatch(box(['meds']), sugar, lang + ': «Лекарства» без «Диабета» — без строки о сахаре'); assert.match(box(['diabetes']), sugar);
    /* 4.119 (решение владельца 03.12.2026, вопрос 3): вода и заминка — и при одном «давлении»; сахар — только при «Лекарствах».
       Было: при одном «давлении» ни одной из трёх строк (подробно — tools/health-4119.test.js) */
    const heart = box(['heart']); assert.match(heart, heat); assert.match(heart, bp); assert.doesNotMatch(heart, sugar);
    for (const h of [['chronic'], ['pregnant', 'surgery']]) { const t = box(h); for (const r of [sugar, heat, bp]) assert.doesNotMatch(t, r, `${lang} ${h}`); }
    if (lang === 'en') assert.doesNotMatch(on.replace(/<[^>]+>/g, ' '), /[А-Яа-яЁё]/);
  }
});

/* ---------- слова (п. 2 плана 4.118: Галина 9, 10; тон — Кира; список 4.112) ---------- */
test('words: set label without «Классика», hold seconds with a unit, plain warnings and hints', () => {
  const ru = loadApp({ lang: 'ru' }), en = loadApp({ lang: 'en' });
  /* «Классика · подход 1 из 2» → «Подход 1 из 2»; у суперсета, круговой и статодинамики — их слова */
  assert.deepEqual(ru.json(`[setLabel({phase:'Классика',k:0,n:2}),setLabel({phase:'Статодинамика · серия 1 из 2',k:1,n:6}),setLabel({phase:'Круг 2 из 3',k:1,n:3})]`),
    ['Подход 1 из 2', 'Статодинамика · серия 1 из 2 · подход 2 из 6', 'Круг 2 из 3 · подход 2 из 3']);
  assert.equal(en.json(`setLabel({phase:workoutQueue(buildPlan())[0].phase,k:0,n:2})`), 'Set 1 of 2');
  assert.equal(en.json(`setLabel({phase:'Классика',k:0,n:2})`), 'Set 1 of 2', 'тренировка, начатая в русской версии');
  assert.equal(ru.json(`workoutQueue(buildPlan())[0].phase`), 'Классика', 'в сохранённой тренировке формат прежний');
  /* удержание в журнале: «20 с · 20 с», а не «20 · 20» (Галина 10); подходы с повторами — как были */
  const strip = s => s.replace(/<[^>]+>/g, '').replace(/ /g, ' ');
  assert.equal(strip(ru.json(`setsText([[0,20],null,[0,25]],EXI.plank)`)), '20 с · 25 с');
  assert.equal(strip(en.json(`setsText([[0,20],[0,25]],EXI.plank)`)), '20 s · 25 s');
  assert.equal(strip(ru.json(`setsText([[0,12],[0,10]],EXI.pushup)`)), '12 · 10');
  /* «Без упражнений осталось: приводящие» → с пояснением «где это» */
  ru.get(`S.places=PLACE_DEFAULTS.map(p=>({...p,equip:p.equip.slice()}));S.places.push({id:'none',name:'Пусто',equip:[]});S.place='none';S.adapt=null;ensurePlaces(S);Object.assign(S,{mode:'single',format:'classic',goal:'mass',level:'mid',groups:['chest','adductors'],count:6,seed:7,protect:[],dur:null});LOG.data={};`);
  assert.match(ru.json(`warnHtml(buildPlan())`), /Здесь нечем нагрузить: приводящие \(внутренняя поверхность бедра\)\. Для этого нужно другое оборудование\./);
  /* «отягощение», «подсказка по прогрессии», «3D-вид · 5 ракурсов», «Цвет — учебная схема» — нигде в коде интерфейса */
  const fs = require('node:fs'), path = require('node:path'), dir = path.join(__dirname, '../src/js');
  const src = fs.readdirSync(dir).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  /* 4.122 (Вера 9, 10; план 4.122): одно название — «объём» везде, как на экране итога и в истории («Объём — 4 559 кг»);
     «всего поднято» (4.118) было вторым словом для того же. Что такое объём — в пояснении под журналом (tools/clarity-4122.test.js) */
  for (const w of ['добавьте отягощение', 'Добавьте отягощение', 'с отягощением', 'подсказка по прогрессии', '3D-вид · 5 ракурсов', 'Цвет — учебная схема', 'Бережный режим: правило боли', 'всего поднято'])
    assert(!src.includes(w), w);
});

/* ---------- английская версия: апостроф между буквами — типографский (Mike 14) ----------
   «Safari erases a site's data if you don't open it» — прямые апострофы среди типографских. Сборка ставит ’ сама
   (i18n/translate.js) — и в строках, которые ещё появятся в словаре */
test('en: apostrophes between letters are typographic in every translated string', () => {
  const { translateJs } = require('../i18n/translate');
  const dict = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '../i18n/en.json'), 'utf8'));
  const keys = Object.keys(dict).filter(k => /[А-Яа-яЁё]/.test(k.trim()));
  const src = keys.map((k, i) => `v${i}=${JSON.stringify(k)};`).join('\n');
  const out = translateJs(src, dict, new Set(), { quotes: '“”' });
  const bad = out.split('\n').filter(l => /\p{L}'\p{L}/u.test(l.replace(/\\'/g, "'")));
  assert.deepEqual(bad.slice(0, 5), []);
  assert.match(out, /Safari erases a site’s data if you don’t open it/);
});

/* ---------- английская версия (Mike 6, 11, 12, 13, 16, 18; Кира 14) ---------- */
test('en: live American wording — rest over, gear names, primary / secondary, goals, constant tension, search', () => {
  const en = loadApp({ lang: 'en' });
  const fs = require('node:fs'), path = require('node:path');
  const dict = JSON.parse(fs.readFileSync(path.join(__dirname, '../i18n/en.json'), 'utf8')), vals = Object.values(dict).join('\n');
  /* кальки и слова, которые носитель не скажет (Mike 6, 12, 13; Кира 14) */
  for (const w of ['You can go on', 'volumetric', 'Static-dynamic', 'static-dynamic', 'Main mover', 'main mover', 'mainly works', 'main target', 'Hypertrophy', 'Muscular endurance', 'three focuses', 'in straight arms', 'to a line with', 'mass is going', 'girths', 'Hip adductors'])
    assert(!vals.includes(w), w);
  assert.equal(dict['Можно продолжать'], 'Ready for your next set');
  /* снаряжение не повторяет название упражнения (Mike 11: «Leg extension · Leg extension»); кардиотренажёр — сам упражнение */
  const dup = en.json(`EX.filter(e=>e.g!=='cardio').map(e=>[e.id,exNameHere(e),previewItem(e.id).eqLine]).filter(([id,n,l])=>l.split(/ · | or /).some(p=>p.trim().toLowerCase()===n.toLowerCase()))`);
  assert.deepEqual(dup, []);
  assert.equal(en.json(`previewItem('legext').eqLine`), 'Leg extension machine');
  assert.equal(en.json(`previewItem('hacksquat').eqLine`), 'Hack squat machine');
  /* группа и мышца — одно слово (Mike 11) */
  assert.equal(en.json(`GN.adductors`), 'Adductors'); assert.equal(en.json(`MUSCLE_NAMES.adductors`), 'Adductors');
  /* цели простыми словами (Кира 14) */
  assert.deepEqual(en.json(`[GOALS.strength.name,GOALS.mass.name,GOALS.cut.name,GOALS.gentle.name]`), ['Strength', 'Build muscle', 'Endurance', 'Easy']);
  /* поиск: «plank» — сначала обычная планка (Mike 18) */
  assert.equal(en.json(`searchExercises('plank').list[0].id`), 'plank');
  assert.equal(en.json(`searchExercises('plank up down').list[0].id`), 'plankup');
  /* в русской версии — без повторов «Жим ногами · Жим ногами» */
  const ru = loadApp({ lang: 'ru' });
  assert.equal(ru.json(`previewItem('legpress').eqLine`), 'Тренажёр для жима ногами');
  assert.equal(ru.json(`searchExercises('планка').list[0].id`), 'plank');
});
