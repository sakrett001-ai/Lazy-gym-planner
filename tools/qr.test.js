'use strict';
/* 4.118, часть А — QR-код ссылки на план (Кира 8; решение владельца 7.4.116.1). Кодировщик — QR Code generator library
   (Project Nayuki, MIT): third_party/qrcodegen/qrcodegen.ts → src/js/00c-qrcodegen.js (tools/qr-build.js); рисование —
   src/js/14d-qr.js. Здесь: сборка совпадает с исходником библиотеки; известные образцы — ёмкость версий по таблице стандарта
   (ISO/IEC 18004, байтовый режим, уровень L), служебные узоры и формат-информация с проверкой кода БЧХ; матрицы образцов
   (tools/fixtures/qr-samples.json) расшифрованы OpenCV (cv2.QRCodeDetector) — заметки ревью 4.118; размер кода на картинке итога. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { loadApp } = require('./lang-model');
const root = path.resolve(__dirname, '..');
const a = loadApp({ storage: new Map() });
const enc = (t, ecl = 'LOW') => a.get(`qrcodegen.QrCode.encodeText(${JSON.stringify(t)}, qrcodegen.QrCode.Ecc.${ecl})`);
const matrix = q => Array.from({ length: q.size }, (_, y) => Array.from({ length: q.size }, (_, x) => q.getModule(x, y) ? '1' : '0').join(''));

test('кодировщик в сборке — библиотека из third_party без правок (node tools/qr-build.js)', () => {
  const { build } = require('./qr-build');
  assert.equal(fs.readFileSync(path.join(root, 'src/js/00c-qrcodegen.js'), 'utf8'), build(), 'src/js/00c-qrcodegen.js правлен руками или устарел');
  const ts = fs.readFileSync(path.join(root, 'third_party/qrcodegen/qrcodegen.ts'), 'utf8');
  assert.match(ts, /Copyright \(c\) Project Nayuki\. \(MIT License\)/); assert.match(fs.readFileSync(path.join(root, 'third_party/qrcodegen/LICENSE'), 'utf8'), /MIT License/);
  assert.match(fs.readFileSync(path.join(root, 'src/js/00c-qrcodegen.js'), 'utf8'), /^\/\*[\s\S]*Permission is hereby granted/, 'лицензия — в начале файла сборки');
});

test('ёмкость версий — по таблице стандарта (байтовый режим, уровень L): 17, 32, 53, 78, 106 байт', () => {
  /* строчные буквы — байтовый режим (цифры и заглавные пошли бы своими, более плотными режимами) */
  for (const [v, cap] of [[1, 17], [2, 32], [3, 53], [4, 78], [5, 106]]) {
    assert.equal(enc('a'.repeat(cap)).version, v, `${cap} байт — версия ${v}`);
    assert.equal(enc('a'.repeat(cap + 1)).version, v + 1, `${cap + 1} байт — версия ${v + 1}`);
    assert.equal(enc('a'.repeat(cap)).size, 17 + 4 * v);
  }
});

test('служебные узоры и формат-информация (код БЧХ 15,5, маска 101010000010010) — как в стандарте', () => {
  /* формат: 2 бита уровня (L = 01, M = 00, Q = 11, H = 10) + 3 бита маски, 10 бит БЧХ (порождающий 10100110111), XOR с маской */
  const bch = d => { let r = d << 10; for (let i = 14; i >= 10; i--) if ((r >> i) & 1) r ^= 0b10100110111 << (i - 10); return ((d << 10) | r) ^ 0b101010000010010; };
  const ECC_BITS = [1, 0, 3, 2];
  for (const t of ['lazy gym planner', 'https://sakrett001-ai.github.io/Lazy-gym-planner/#plan=yAbC', 'Жим лёжа 5×5']) {
    const q = enc(t), m = matrix(q), n = q.size, at = (x, y) => m[y][x] === '1';
    /* три поиска: тёмная рамка 7×7, светлая 5×5, тёмный центр 3×3 */
    for (const [ox, oy] of [[0, 0], [n - 7, 0], [0, n - 7]]) for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
      const ring = Math.max(Math.abs(x - 3), Math.abs(y - 3));
      assert.equal(at(ox + x, oy + y), ring !== 2, `${t}: узор поиска (${ox + x}, ${oy + y})`);
    }
    /* узоры синхронизации: строка 6 и столбец 6 — через один */
    for (let i = 8; i < n - 8; i++) { assert.equal(at(i, 6), i % 2 === 0, `${t}: синхронизация x=${i}`); assert.equal(at(6, i), i % 2 === 0, `${t}: синхронизация y=${i}`); }
    /* формат-информация у левого верхнего узора (биты 0–14) и тёмный модуль (8, n − 8) */
    const bits = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
    const f = bits.reduce((acc, [x, y], i) => acc | ((at(x, y) ? 1 : 0) << i), 0);
    assert.equal(f, bch((ECC_BITS[q.errorCorrectionLevel.ordinal] << 3) | q.mask), `${t}: формат-информация`);
    assert.equal(at(8, n - 8), true, `${t}: тёмный модуль`);
  }
});

test('образцы, расшифрованные OpenCV, — те же матрицы (кодировщик не менялся)', () => {
  const samples = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/qr-samples.json'), 'utf8'));
  assert(samples.length >= 4);
  for (const s of samples) {
    const q = a.get(`qrMake(${JSON.stringify(s.text)})`);
    assert.deepEqual([q.version, q.errorCorrectionLevel.ordinal, q.mask], [s.version, s.ecc, s.mask], s.text);
    assert.deepEqual(matrix(q), s.rows, s.text);
  }
});

test('SVG кода — 3 точки на модуль, белое поле 4 модуля; на картинке итога — только читаемый (модуль от 4 точек)', () => {
  const url = 'https://sakrett001-ai.github.io/Lazy-gym-planner/#plan=y' + 'A'.repeat(200), q = a.get(`qrMake(${JSON.stringify(url)})`);
  const svg = a.get(`qrSvg(${JSON.stringify(url)}, 'QR')`), N = q.size + 8;
  assert.match(svg, new RegExp(`viewBox="0 0 ${N} ${N}" width="${N * 3}" height="${N * 3}" role="img" aria-label="QR"`));
  assert.match(svg, /<rect width="\d+" height="\d+" fill="#fff"\/><path d="M\d/);
  assert.deepEqual(JSON.parse(JSON.stringify(a.get(`qrCardPlace(qrMake(${JSON.stringify(url)}))`))), { px: Math.floor(372 / q.size), size: Math.floor(372 / q.size) * q.size });
  /* длинная ссылка (≈ 900 знаков: прежняя «z» на неделю) — код версии 20 и больше, модуль мельче 4 точек: на картинке его нет */
  assert(a.get(`qrMake(${JSON.stringify('https://x.io/#plan=y' + 'a'.repeat(880))}).size`) > 85);
  assert.equal(a.get(`qrCardPlace(qrMake(${JSON.stringify('https://x.io/#plan=y' + 'a'.repeat(880))}))`), null);
  assert.equal(a.get('qrSvg("")') !== '', true, 'пустая строка — тоже код');
});

test('картинка итога: название не режется посередине — до двух строк, «…» только в конце второй; рядом с кодом строка уже', () => {
  /* ширина текста — по числу знаков (как в share-4116.test.js) */
  a.context.__g = { font: '500 34px X', measureText(t) { return { width: t.length * parseInt(this.font.split(' ')[1]) * 0.55 }; } };
  const wrap = (t, w) => JSON.parse(JSON.stringify(a.get(`cardWrap(__g, ${JSON.stringify(t)}, ${w}, 2)`)));
  assert.deepEqual(wrap('Жим сидя в тренажёре', 600), ['Жим сидя в тренажёре'], 'помещается — одной строкой');
  assert.deepEqual(wrap('Разгибание рук на верхнем блоке с канатом', 500), ['Разгибание рук на верхнем', 'блоке с канатом']);
  const long = wrap('Отжимания в упоре углом с ногами на возвышении и с паузой внизу на каждом повторе', 400);
  assert.equal(long.length, 2); assert(!long[0].endsWith('…') && long[1].endsWith('…'), JSON.stringify(long));
  assert(long.every(l => l.length * 34 * 0.55 <= 400), 'каждая строка — в ширину');
  /* строки: выше кода — во всю ширину, рядом с кодом — уже; название рядом с кодом — целиком в две строки */
  const rows = ['Тяга гантели одной рукой', 'Жим лёжа', 'Разгибание рук на верхнем блоке с канатом', 'Пуловер на блоке', 'Жим сидя в тренажёре'].map((name, i) => `{name:${JSON.stringify(name)}, ex:EXI.squat, n:${2 + i % 2}, best:{kg:20, reps:8}}`);
  const lay = JSON.parse(JSON.stringify(a.get(`cardRowsFit(__g, [${rows.join(',')}], {top:640, bottom:1174, W:936, narrow:538, qrTop:912, font:'X'})`)));
  assert.equal(lay.more, 0);
  for (const it of lay.items) {
    assert.equal(it.w, it.y + it.h > 912 - 24 ? 538 : 936, `ширина строки на высоте ${it.y}`);
    assert(it.lines.every(l => !l.endsWith('…')), `название целиком: ${it.lines.join(' / ')}`);
    if (it.one) assert(it.lines.length === 1);
  }
  assert(lay.items.some(it => it.w === 538 && !it.one), 'рядом с кодом — название и под ним подходы');
});

