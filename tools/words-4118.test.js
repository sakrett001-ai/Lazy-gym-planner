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
  assert.match(r[0], /^Толкающие мышцы.*При трёх тренировках каждая мышца работает раз в неделю — для роста лучше «Всё тело»\.$/);
  for (const t of r.slice(1)) assert.doesNotMatch(t, /При трёх тренировках/);
  const e = en.json(`[splitNote('ppl',3),splitNote('ppl',5)]`);
  assert.match(e[0], /each muscle gets trained only once — to build muscle, Full body works better\.$/);
  assert.doesNotMatch(e[1], /only once/);
  assert.doesNotMatch(e.join(' '), /[А-Яа-яЁё]/);
});

/* ---------- грыжа диска — советы по технике (решение 6.4.113.3) ----------
   Там же, где совет «на дорожке — только шаг» при отметке: в «Технике выполнения» карточки (rx.notes). Без замены упражнения
   и без утверждений о вреде; без отметки «Грыжа диска» (и при одной «Пояснице») совета нет */
test('herniated disc: technique tips for the seated band row and the high-foot leg press, only with the disc mark', () => {
  for (const lang of ['ru', 'en']) {
    const a = loadApp({ lang });
    const tips = mark => a.json(`(()=>{S.protect=${JSON.stringify(mark)};ensureProtect(S);return ['bandrow','legpresshigh','legpress','squat'].map(id=>previewItem(id).rx.notes.filter(n=>/грыже диска|herniated disc/.test(n)));})()`);
    const on = tips(['disc']);
    assert.deepEqual(on.map(n => n.length), [1, 1, 0, 0], lang);
    if (lang === 'ru') {
      assert.equal(on[0][0], 'При грыже диска: сядьте на возвышение или согните колени, поясница ровная.');
      assert.equal(on[1][0], 'При грыже диска: опускайте платформу, пока таз не отрывается от спинки.');
    } else assert.doesNotMatch(on.flat().join(' '), /[А-Яа-яЁё]/);
    for (const mark of [[], ['lumbar'], ['knees']]) assert.deepEqual(tips(mark).flat(), [], `${lang}: ${mark}`);
    /* в карточке — в «Технике выполнения», как совет про дорожку */
    const card = a.get(`(()=>{S.protect=['disc'];ensureProtect(S);const it=previewItem('bandrow');return cardHtml({...it,slot:0,label:'1',eqLine:'',name:it.ex.name},0);})()`);
    assert.match(card, lang === 'ru' ? /<details class="tech">[\s\S]*<p class="t-tip">При грыже диска: сядьте на возвышение/ : /<details class="tech">[\s\S]*<p class="t-tip">With a herniated disc: sit on/);
  }
});

/* ---------- лекарства: сахароснижающие и мочегонные (решение 6.4.113.5) ----------
   Строки — в плашке «Здоровье» при отметке «Лекарства от хронической болезни» (источники — 11l-health.js: ADA 2026, раздел 5;
   IHS; позиция ACSM 2004 «Exercise and Hypertension»); без неё — нет */
test('medications: blood sugar and diuretics lines in the Health box only with the medications mark', () => {
  for (const lang of ['ru', 'en']) {
    const a = loadApp({ lang });
    const box = h => a.get(`(()=>{S.health=${JSON.stringify(h)};ensureHealth(S);return healthHtml();})()`);
    const sugar = lang === 'ru' ? /инсулин или таблетки, которые снижают сахар/ : /insulin or pills that lower blood sugar/;
    const heat = lang === 'ru' ? /Мочегонные и бета-блокаторы мешают телу охлаждаться/ : /Diuretics and beta-blockers make it harder for your body to cool down/;
    const on = box(['meds']);
    assert.match(on, sugar); assert.match(on, heat);
    for (const h of [['heart'], ['chronic'], ['pregnant', 'surgery']]) { const t = box(h); assert.doesNotMatch(t, sugar, `${lang} ${h}`); assert.doesNotMatch(t, heat, `${lang} ${h}`); }
    if (lang === 'en') assert.doesNotMatch(on.replace(/<[^>]+>/g, ' '), /[А-Яа-яЁё]/);
  }
});
