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
