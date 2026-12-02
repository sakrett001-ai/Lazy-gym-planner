#!/usr/bin/env node
/* QR-кодировщик для приложения: third_party/qrcodegen/qrcodegen.ts (Project Nayuki, MIT, без изменений) → src/js/00c-qrcodegen.js.
   node tools/qr-build.js; --check — только сверить (выход 1, если файл устарел или правлен руками). Сверяет и tools/qr.test.js. */
const fs = require('node:fs'), path = require('node:path');
const esbuild = require('esbuild');
const root = path.resolve(__dirname, '..');
const SRC = path.join(root, 'third_party/qrcodegen/qrcodegen.ts'), OUT = path.join(root, 'src/js/00c-qrcodegen.js');
function build() {
  const ts = fs.readFileSync(SRC, 'utf8');
  /* заголовок с лицензией — из исходника, как есть; es2019 — без полей классов (Safari до 14.1) */
  const head = ts.slice(0, ts.indexOf('*/') + 2);
  const js = esbuild.transformSync(ts, {loader:'ts', target:'es2019', legalComments:'none'}).code;
  return `${head}\n/* Генерируется: node tools/qr-build.js из third_party/qrcodegen/qrcodegen.ts (v1.8.0). Руками не править.\n   Глобально — qrcodegen.QrCode, qrcodegen.QrSegment; рисует QR-код src/js/14d-qr.js. */\n${js}`;
}
if (require.main === module) {
  const text = build();
  if (process.argv.includes('--check')) { const ok = fs.existsSync(OUT) && fs.readFileSync(OUT, 'utf8') === text; console.log(ok ? 'QR-кодировщик совпадает с исходником' : 'src/js/00c-qrcodegen.js устарел — node tools/qr-build.js'); process.exit(ok ? 0 : 1); }
  fs.writeFileSync(OUT, text); console.log('Записан', path.relative(root, OUT), Math.round(text.length / 1024), 'КБ');
}
module.exports = {build};
