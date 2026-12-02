/* ===================== QR-КОД ССЫЛКИ НА ПЛАН (4.118, Кира 8; решение владельца 7.4.116.1) =====================
   Без сервера и внешних сервисов: код рисует само приложение. Кодировщик — готовая библиотека QR Code generator library
   (Project Nayuki, MIT): third_party/qrcodegen, в сборке — src/js/00c-qrcodegen.js (генерируется tools/qr-build.js).
   · «Поделиться планом» там, где меню «Поделиться» нет (компьютер): текст со ссылкой копируется, а под сообщением — QR-код той
     же ссылки: навести камеру телефона — план откроется на нём (11m-plan-link.js: planCopy). То же — «Скопировать текст» в окне
     «Выгрузить план» (11e-plan-files.js).
   · Картинка итога тренировки — QR-код плана этой тренировки в правом нижнем углу, если код на ней читается: модуль не мельче
     QR_CARD_MIN точек картинки 1080 × 1350 (14c-share-card.js). Длинная ссылка (неделя) — без кода, как раньше.
   Код — с малым запасом на ошибки (LOW; библиотека поднимает запас, если он помещается в тот же размер): ссылку читают с экрана,
   а не с мятой бумаги, и чем меньше модулей, тем крупнее каждый. Проверки — tools/qr.test.js (образцы), в браузере —
   tools/ui-check-4118a.mjs; картинки расшифрованы OpenCV (заметки ревью 4.118). */
const QR_CARD_BOX = 340, QR_CARD_MIN = 4;
function qrMake(text) {
  try { return typeof qrcodegen === 'undefined' ? null : qrcodegen.QrCode.encodeText(String(text), qrcodegen.QrCode.Ecc.LOW); } catch (e) { return null; }
}
/* SVG: тёмные модули — один путь (подряд идущие в строке — одним прямоугольником), вокруг — белое поле в 4 модуля (тихая зона) */
function qrSvg(text, label = '') {
  const q = qrMake(text); if (!q) return '';
  const n = q.size, b = 4, N = n + 2 * b; let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (!q.getModule(x, y) || (x && q.getModule(x - 1, y))) continue;
    let r = 1; while (x + r < n && q.getModule(x + r, y)) r++;
    d += `M${x + b} ${y + b}h${r}v1h-${r}z`;
  }
  /* ровно 3 точки экрана на модуль: края модулей чёткие и при масштабе 100 % (камера читает код с экрана компьютера) */
  return `<svg class="qr" viewBox="0 0 ${N} ${N}" width="${N * 3}" height="${N * 3}" role="img" aria-label="${esc(label)}" shape-rendering="crispEdges"><rect width="${N}" height="${N}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
/* блок с кодом под сообщением о копировании: el — контейнер, url — ссылка; пустой url — убрать */
function qrShow(el, url) {
  if (!el) return;
  const svg = url ? qrSvg(url, 'QR-код ссылки на план') : '';
  el.hidden = !svg;
  el.innerHTML = svg ? `<figure class="qr-fig">${svg}<figcaption>${'Наведите камеру телефона на код — план откроется на нём.'}</figcaption></figure>` : '';
}
/* на холсте картинки итога: q — код (qrMake), правый нижний угол поля box; null — код не поместится читаемым */
function qrCardPlace(q, box = QR_CARD_BOX) {
  if (!q) return null;
  const px = Math.floor(box / q.size);
  return px >= QR_CARD_MIN ? {px, size:px * q.size} : null;
}
function qrCardDraw(g, q, x, y, px) {
  g.fillStyle = '#000';
  for (let r = 0; r < q.size; r++) for (let c = 0; c < q.size; c++) if (q.getModule(c, r)) g.fillRect(x + c * px, y + r * px, px, px);
}
/* ссылка на план тренировки дня: обычная тренировка и свой план — как «Поделиться планом»; день недели программы — только он */
function dayLinkObject() {
  try {
    if (S.mode !== 'program') return plan && plan.items ? currentLinkObject() : null;
    const d = prog && prog.days && prog.days[S.day]; if (!d || !d.plan || !d.plan.items) return null;
    const want = `day:${d.wd}:${d.tid}${d.li ? ':' + d.li : ''}`, c = frozenPlans([]).find(p => p.auto === want);
    return c ? planFileObject([c], S.author || '', {link:true}) : null;
  } catch (e) { return null; }
}
