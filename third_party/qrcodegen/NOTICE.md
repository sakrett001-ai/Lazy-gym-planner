# QR Code generator library (Project Nayuki)

Источник: https://github.com/nayuki/QR-Code-generator, тег `v1.8.0`, файл `typescript-javascript/qrcodegen.ts` —
лежит здесь без изменений. Лицензия MIT — `LICENSE` (текст из Readme библиотеки; он же в начале `qrcodegen.ts`).

В приложении — QR-код ссылки на план: окно «Поделиться планом» на компьютере и картинка итога тренировки
(`src/js/14d-qr.js`). Код без сервера и внешних сервисов: картинка рисуется на месте.

Сборка: `node tools/qr-build.js` переводит `qrcodegen.ts` в JavaScript (esbuild) и пишет `src/js/00c-qrcodegen.js`.
Тот файл **генерируется** — руками не править; `tools/qr.test.js` сверяет его с `qrcodegen.ts`.
