/* Проверки выпуска 4.118, часть Б («слова, английская версия, тексты о здоровье, мелочи из ревью 4.117») в браузере
   (план qa-plan-4.112.md, раздел 4.118 и решения 6, 7, 8). Вызывается из tools/ui-check.mjs: run({browser, open, check,
   fakeFigures, file, errors}). Телефон 390 × 844 с касаниями, офлайн-файл. */
const tick = ms => new Promise(r => setTimeout(r, ms));

export default async function run({ browser, open, check, fakeFigures, file, errors }) {
  /* ---------- запоздавшее событие close окна атласа (п. 5 плана: проверка английской версии под нагрузкой) ----------
     close у <dialog> приходит отдельной задачей после закрытия. Закрыли разбор и в той же задаче открыли витрину — событие
     приходит, когда окно уже открыто снова: витрина не должна «выключаться», а «+» на плитке — терять список планов.
     На 4.117.0 здесь gallery.on = false и список закрыт. */
  {
    const p = await open(390, 844);
    await p.evaluate(() => { openMotionItem(previewItem('squat')); });
    await tick(150);
    await p.evaluate(() => { closeMotion(); openGallery(); });
    await tick(400);
    const a = await p.evaluate(() => ({ open: $('#motion-view').open, on: gallery.on, mode: $('#motion-view').classList.contains('mv-mode-gallery'), motionOpen: document.documentElement.classList.contains('motion-open') }));
    check(a.open && a.on && a.mode && a.motionOpen, `атлас: разбор закрыт и витрина сразу открыта — запоздавшее «close» её не гасит (${JSON.stringify(a)})`);
    await p.evaluate(() => { gallery.q = 'squat'; renderGallery(); document.querySelector('#mv-gallery [data-gadd]').click(); });
    /* то же событие, пришедшее ещё позже — когда список планов уже открыт */
    await p.evaluate(() => $('#motion-view').dispatchEvent(new Event('close')));
    await tick(200);
    const b = await p.evaluate(() => ({ pick: gallery.pick, rows: document.querySelectorAll('#mv-gpick [data-cp-to]').length, hidden: $('#mv-gpick').hidden, on: gallery.on }));
    check(b.pick && b.rows > 0 && !b.hidden && b.on, `атлас: «+» на плитке — список «В какой план добавить» не закрывается запоздавшим «close» (${JSON.stringify(b)})`);
    /* разбор, открытый сразу после закрытия прежнего, не пропадает */
    await p.evaluate(() => { closeMotion(); openMotionItem(previewItem('bbbench')); });
    await tick(400);
    const c = await p.evaluate(() => ({ open: $('#motion-view').open, detail: !!(typeof detailMotion !== 'undefined' && detailMotion), id: typeof detailMotion !== 'undefined' && detailMotion ? detailMotion.it.ex.id : null }));
    check(c.open && c.detail && c.id === 'bbbench', `разбор, открытый сразу после закрытия прежнего, остаётся (${JSON.stringify(c)})`);
    await p.evaluate(() => closeMotion());
    await p.close();
  }
}
