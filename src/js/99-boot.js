/* ---------- запуск ----------
   Ошибка при запуске (испорченные данные, которые не поймала проверка) — безопасный запуск (00a-keep.js: bootFailed):
   перезапуск с обычными настройками, журнал на месте; не помогло — экран спасения. */
try {
  logLoadLocal();
  setupMotionViewer();
  setupGallery();
  setupWorkout();
  setupMotionCameras();
  setupFirstRun();
  /* новый запуск — на плане, а не на «Журнале», где закрыли вчера (11k-first-run.js: startView) */
  startView();
  renderSetup();
  renderPlan();
} catch (e) { bootFailed(e); }
if (!BOOT.failed) {
  BOOT.phase = 'done';
  /* прошлый запуск не удался и прошёл с обычными настройками — сказать об этом (настройки отложены, их можно скачать) */
  /* и открыто без сохранённых данных с экрана спасения — сказать, как их вернуть (18a-data-keep.js) */
  keepBootNotes();
  Keep.probe(); keepPaint();
  keepPersistRead();
  prefetchStressIds();
  logInit();
  /* самый первый запуск — несколько вопросов вместо параметров (11k-first-run.js); по ссылке на план — сначала план
     (4.116, Кира 6), вопросы — если окно плана закрыли, не добавив его (11m-plan-link.js) */
  if (FIRST_RUN && !planHashPeek()) openFirstRun();
  /* открыли ссылку на план (11m-plan-link.js): окно с планом — сразу */
  planHashOpen();
  /* запуск закончен — заставка загрузки уходит (00a-keep.js) */
  bootSplashOff();
}
