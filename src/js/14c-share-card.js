/* ===================== КАРТИНКА ИТОГА ТРЕНИРОВКИ =====================
   Решение владельца 15.11.2026 (решение 4 — «скромно»; Кира 3: «после тренировки нечем похвастаться»): на экране
   «Тренировка завершена» — одна кнопка. Она отдаёт картинку итога системному «Поделиться» (Web Share с файлом: телефоны
   на Android и iPhone), а где его нет (компьютер, встроенное окно без разрешения) — сохраняет картинку файлом. Новых экранов
   нет. На картинке — дата, название тренировки, упражнения с подходами и объёмом, итог: подходы, упражнения, объём (как
   на экране итога). Пульса и веса тела нет — человек этого не выбирал. Похвалы и даты следующей тренировки нет: решение 11
   владелец не утверждал. В списке — сделанные упражнения. Картинка рисуется сразу, когда показан итог: «Поделиться» потом вызывается в том же нажатии, без
   ожидания (Safari отпускает его только сразу после нажатия). Размер — 1080 × 1350 (4:5): целиком видна и в ленте,
   и в историях. Проверки — tools/ui-check.mjs.
   4.116 (Майк 1, Кира 7, Руслан 21, Галина 12, Ксения 9): плитки — время тренировки, подходы, упражнения, объём; число в
   плитке целиком (размер шрифта — по ширине плитки: в фунтах объём пятизначный, было «23,8…»); у упражнения — лучший подход
   (cardBest); строки крупнее, когда упражнений мало, и занимают свободное место (было ≈11 px на экране телефона и пустая
   нижняя половина); невидимые символы направления текста из названий убраны (cardClean: «‮» разворачивал название задом
   наперёд); после сохранения сказано, где картинка. Кота нет — это открытое решение владельца. Проверки —
   tools/share-4116.test.js и tools/ui-check.mjs. */
const CARD_W = 1080, CARD_H = 1350;
const CARD_MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const CARD_SITE = 'sakrett001-ai.github.io/Lazy-gym-planner';
let shareSum = null, shareBlob = null, shareMaking = null;
/* итог для картинки: {day, title, min, rows:[{name, n, ton, skip, best}], n, worked, total} — из workoutFinish (14-workout-mode.js) */
function shareSummarySet(sum) {
  shareSum = sum && sum.n > 0 ? sum : null; shareBlob = null; shareMaking = null;
  /* 4.118 (Кира 8): ссылка на план этой тренировки — для QR-кода на картинке (14d-qr.js); готовится вместе с картинкой */
  if (shareSum && shareSum.link === undefined) { const obj = typeof dayLinkObject === 'function' ? dayLinkObject() : null; shareSum.link = obj ? planLinkUrl(obj).catch(() => null) : null; }
  paintShareButton();
  if (shareSum) { const mine = shareSum; shareMaking = shareCardBlob(mine).then(b => { if (shareSum === mine) shareBlob = b; return b; }, () => null); }
}
function canShareFiles() {
  try { return typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && typeof File === 'function' && navigator.canShare({files:[new File([''], 'lazy-gym.png', {type:'image/png'})]}); }
  catch (e) { return false; }
}
function paintShareButton() {
  const b = $('#wv-share'), m = $('#wv-share-msg'); if (!b) return;
  b.hidden = !shareSum; b.textContent = canShareFiles() ? 'Поделиться итогом' : 'Сохранить картинку итога';
  if (m) m.textContent = '';
}
/* «18 ноября 2026»; в английской сборке — по языку браузера («November 18, 2026») */
function cardDate(k) {
  const [y, m, d] = k.split('-').map(Number);
  if (localeOf().dates === 'intl' && typeof Intl !== 'undefined') { try { return new Intl.DateTimeFormat(localeTag(), {day:'numeric', month:'long', year:'numeric'}).format(new Date(y, m - 1, d, 12)); } catch (e) {} }
  return `${d} ${CARD_MONTHS[m - 1]} ${y}`;
}
/* строка, обрезанная по ширине с многоточием */
function cardFit(g, text, w) {
  if (g.measureText(text).width <= w) return text;
  let s = text; while (s.length > 1 && g.measureText(s + '…').width > w) s = s.slice(0, -1);
  return s.trimEnd() + '…';
}
/* размер шрифта, при котором строка помещается целиком: от max вниз до min (font — шаблон с «{px}») */
function cardSize(g, text, w, font, max, min) {
  let px = max; for (; px > min; px -= 2) { g.font = font.replace('{px}', px); if (g.measureText(text).width <= w) break; }
  g.font = font.replace('{px}', px); return px;
}
/* символы направления текста (встраивание, замена направления, изоляция: U+202A–202E, U+2066–2069) — без них: на картинке
   «‮» в названии разворачивал его задом наперёд (Ксения 9). Обычный текст справа налево (иврит, арабский) — как есть */
const cardClean = s => String(s == null ? '' : s).replace(/[\u202A-\u202E\u2066-\u2069]/g, '');
/* лучший подход упражнения в этой тренировке: самый тяжёлый, при равном весе — больше повторов; у гравитрона (противовес:
   меньше — тяжелее) и без веса — больше повторов. sets — подходы в единице человека (workoutSetsOf) */
function cardBest(ex, sets) {
  if (!ex || ex.kind === 'dist') return null;
  const assist = loadType(ex) === 'assist';
  let best = null;
  for (const v of sets || []) {
    if (!Array.isArray(v)) continue;
    const kg = assist ? 0 : +v[0] > 0 ? +v[0] : 0, reps = +v[1] > 0 ? +v[1] : 0;
    if (!kg && !reps) continue;
    if (!best || kg > best.kg || (kg === best.kg && reps > best.reps)) best = {kg, reps};
  }
  return best;
}
/* «100 кг × 5», с отягощением к весу тела — «+10 кг × 8», без веса — «15 повт.», удержание — «45 с» */
function cardBestText(b, ex) {
  if (!b) return '';
  const rp = ex && ex.kind === 'time' ? `${b.reps} ${'с'}` : `${b.reps} ${'повт.'}`;
  if (!b.kg) return b.reps ? rp : '';
  const w = `${ex && loadType(ex) === 'extra' ? '+' : ''}${fmtKg(b.kg)} ${wUnit()}`;
  return b.reps ? `${w} × ${b.reps}` : w;
}
/* строки упражнений: крупнее, когда их мало (Галина 12); не помещаются — меньше, потом в одну строку и «и ещё N» */
const CARD_ROWS = [{rh:128, name:48, det:34}, {rh:108, name:42, det:31}, {rh:92, name:38, det:28}, {rh:74, name:34, det:0}];
function cardRowsLayout(n, avail) { return CARD_ROWS.find(L => n * L.rh <= avail) || CARD_ROWS[CARD_ROWS.length - 1]; }
/* текст — в строки по ширине w (по словам; слово длиннее строки — по буквам), не больше max строк; не поместилось — «…» только
   в конце последней (4.118) */
function cardWrap(g, text, w, max = 2) {
  const out = []; let cur = '';
  for (let word of String(text).split(/\s+/).filter(Boolean)) {
    const t = cur ? `${cur} ${word}` : word;
    if (g.measureText(t).width <= w) { cur = t; continue; }
    if (cur) out.push(cur);
    while (word.length > 1 && g.measureText(word).width > w) { let k = word.length - 1; while (k > 1 && g.measureText(word.slice(0, k)).width > w) k--; out.push(word.slice(0, k)); word = word.slice(k); }
    cur = word;
  }
  if (cur) out.push(cur);
  return out.length <= max ? out : out.slice(0, max - 1).concat(cardFit(g, out.slice(max - 1).join(' '), w));
}
/* Строки упражнений картинки итога (4.118): размер — самый крупный из CARD_ROWS, при котором помещаются все; строка — название
   (до двух строк) и под ним «2 подхода · лучший: 20 кг × 8»; в самом мелком размере — в одну строку, если и название, и цифры
   помещаются целиком. Строка, которая заходит на высоту QR-кода (qrTop), — уже (narrow). Не помещаются все и в мелком — сколько
   влезло и «и ещё N». Вернёт {L, items:[{y, h, w, one, lines, right, det, dpx}], more, end} */
function cardRowsFit(g, rows, {top, bottom, W, narrow, qrTop, font}) {
  const texts = rows.map(r => { const best = cardBestText(r.best, r.ex), sets = `${r.n} ${plural(r.n, 'подход', 'подхода', 'подходов')}`;
    return {name:cardClean(r.name), right:best ? `${sets} · ${best}` : sets, det:best ? `${sets} · ${'лучший:'} ${best}` : sets}; });
  const make = (t, L, w) => {
    g.font = `500 ${L.name}px ${font}`;
    if (!L.det) {
      const nw = g.measureText(t.name).width; g.font = `500 30px ${font}`; const rw = g.measureText(t.right).width;
      if (nw + 32 + rw <= w) return {w, one:true, lines:[t.name], right:t.right, h:L.rh};
      g.font = `500 ${L.name}px ${font}`;
    }
    const lines = cardWrap(g, t.name, w, 2), dpx = L.det || 28;
    /* высота — как у прежних строк этого размера (rh), в мелком — название, подходы и 10 точек снизу; вторая строка названия —
       ещё одна строка */
    return {w, one:false, lines, det:L.det ? t.det : t.right, dpx, h:(L.det ? L.rh : L.name + dpx + 32) + (lines.length - 1) * Math.round(L.name * 1.18)};
  };
  const place = (L, lim) => {
    const items = []; let y = top;
    for (const t of texts) {
      let it = make(t, L, W); if (narrow < W && y + it.h > qrTop - 24) it = make(t, L, narrow);
      if (y + it.h > lim) break;
      items.push({...it, y}); y += it.h;
    }
    return {items, end:y};
  };
  for (const L of CARD_ROWS) { const p = place(L, bottom); if (p.items.length === texts.length) return {L, ...p, more:0}; }
  /* все не помещаются: самый мелкий размер, место под «и ещё N» */
  const L = CARD_ROWS[CARD_ROWS.length - 1], p = place(L, bottom - 46);
  return {L, ...p, more:texts.length - p.items.length};
}
async function cardFonts() {
  if (typeof document === 'undefined' || !document.fonts || !document.fonts.load) return;
  const sample = 'Тренировка Lazy Gym 0123456789';
  try { await Promise.all(["400 60px 'Russo One'", "600 40px 'Golos Text'", "500 36px 'Golos Text'", "500 30px 'JetBrains Mono'"].map(f => document.fonts.load(f, sample))); } catch (e) {}
}
async function shareCardBlob(sum) {
  await cardFonts();
  const cv = document.createElement('canvas'); cv.width = CARD_W; cv.height = CARD_H;
  const g = cv.getContext('2d'); if (!g) return null;
  const C = {bg:'#ECEFF3', card:'#FFFFFF', ink:'#141A23', muted:'#5B6574', line:'#DCE1E8', hot:'#C92723', accent:'#2347C8', good:'#1B7749', soft:'#E2F4EA'};
  const DISP = "'Russo One', 'Arial Black', sans-serif", BODY = "'Golos Text', system-ui, sans-serif", MONO = "'JetBrains Mono', ui-monospace, monospace";
  const X = 72, W = CARD_W - 2 * X;
  g.fillStyle = C.bg; g.fillRect(0, 0, CARD_W, CARD_H);
  /* карточка */
  const round = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  g.fillStyle = C.card; round(40, 40, CARD_W - 80, CARD_H - 80, 36); g.fill();
  g.textBaseline = 'alphabetic';
  /* логотип: Lazy Gym Planner, «Gym» — красным, как в шапке приложения */
  g.font = `400 52px ${DISP}`; let x = X;
  for (const [t, c] of [['Lazy', C.ink], ['Gym', C.hot], ['Planner', C.ink]]) { g.fillStyle = c; g.fillText(t, x, 136); x += g.measureText(t).width + 2; }
  g.fillStyle = C.muted; g.font = `500 36px ${BODY}`; g.fillText(cardDate(sum.day), X, 214);
  g.fillStyle = C.ink; g.font = `400 64px ${DISP}`; g.fillText(cardFit(g, 'Тренировка завершена', W), X, 316);
  const title = cardClean(sum.title).trim();
  if (title) { g.fillStyle = C.muted; g.font = `600 40px ${BODY}`; g.fillText(cardFit(g, title, W), X, 378); }
  /* итог: время, подходы, упражнения, объём — число целиком, размер — по ширине плитки (Майк 1) */
  const tiles = [];
  if (sum.min > 0) tiles.push([String(sum.min), plural(sum.min, 'минута', 'минуты', 'минут')]);
  tiles.push([String(sum.n), plural(sum.n, 'подход', 'подхода', 'подходов')], [String(sum.worked), plural(sum.worked, 'упражнение', 'упражнения', 'упражнений')]);
  if (sum.total > 0) tiles.push([fmtTon(sum.total), `${'объём'}, ${wUnit()}`]);
  const gap = 20, tw = (W - gap * (tiles.length - 1)) / tiles.length, ty = 430, th = 170, pad = tiles.length > 3 ? 20 : 24;
  /* числа плиток — одним размером: самым крупным, при котором помещается каждое */
  const vpx = Math.min(...tiles.map(([v]) => cardSize(g, v, tw - 2 * pad, `400 {px}px ${DISP}`, 84, 36)));
  tiles.forEach(([v, l], i) => {
    const tx = X + i * (tw + gap);
    g.fillStyle = C.soft; round(tx, ty, tw, th, 24); g.fill();
    g.fillStyle = C.good; g.font = `400 ${vpx}px ${DISP}`; g.fillText(v, tx + pad, ty + 100);
    g.fillStyle = C.ink; cardSize(g, l, tw - 2 * pad, `500 {px}px ${BODY}`, 30, 22); g.fillText(cardFit(g, l, tw - 2 * pad), tx + pad, ty + 146);
  });
  /* 4.118 (Кира 8): QR-код плана этой тренировки — в правом нижнем углу, если он читается (14d-qr.js: qrCardPlace); строки
     упражнений рядом с ним — уже, над подписью сайта — строка «Наведите камеру…» */
  const link = sum.link ? await sum.link : null, qr = link && typeof qrMake === 'function' ? qrMake(link) : null, qp = qr ? qrCardPlace(qr) : null;
  const qrTop = qp ? CARD_H - 72 - qp.size : CARD_H;
  /* упражнения — сделанные (на экране итога видны и пропущенные, на картинке — то, что сделано): название крупно, под ним —
     подходы и лучший подход (Руслан 21); строк много — мельче. 4.118: название не режется посередине («Жим сидя в тр…» рядом с
     кодом) — переносится до двух строк, «…» — только в конце второй; в одну строку — только если и название, и цифры
     помещаются целиком (cardRowsFit) */
  /* с кодом — до строки «Наведите камеру…» (её верх — около CARD_H − 172) */
  const rows = sum.rows.filter(r => r.n > 0), top = ty + th + 40, bottom = CARD_H - (qp ? 176 : 150);
  const lay = cardRowsFit(g, rows, {top, bottom, W, narrow:qp ? W - qp.size - 32 : W, qrTop, font:BODY}), L = lay.L;
  g.strokeStyle = C.line; g.lineWidth = 2;
  lay.items.forEach((it, i) => {
    const y = it.y;
    if (i) { g.beginPath(); g.moveTo(X, y); g.lineTo(X + (y < qrTop - 8 ? W : W - qp.size - 32), y); g.stroke(); }
    if (it.one) {
      g.font = `500 30px ${BODY}`; g.fillStyle = C.muted; g.textAlign = 'right'; g.fillText(it.right, X + it.w, y + 48); g.textAlign = 'left';
      g.font = `500 ${L.name}px ${BODY}`; g.fillStyle = C.ink; g.fillText(it.lines[0], X, y + 48);
      return;
    }
    const nlh = Math.round(L.name * 1.18), base = y + L.name + 10;
    g.font = `500 ${L.name}px ${BODY}`; g.fillStyle = C.ink; it.lines.forEach((t, k) => g.fillText(t, X, base + k * nlh));
    g.font = `500 ${it.dpx}px ${BODY}`; g.fillStyle = C.muted; g.fillText(cardFit(g, it.det, it.w), X, base + (it.lines.length - 1) * nlh + it.dpx + 12);
  });
  if (lay.more) { const y = lay.end; g.fillStyle = C.muted; g.font = `500 34px ${BODY}`; g.fillText('и ещё {n}'.replace('{n}', lay.more), X, y + 40); }
  if (qp) {
    qrCardDraw(g, qr, X + W - qp.size, qrTop, qp.px);
    const cap = 'Наведите камеру — откроется этот план'; g.fillStyle = C.muted; cardSize(g, cap, W - qp.size - 32, `500 {px}px ${BODY}`, 28, 18); g.fillText(cardFit(g, cap, W - qp.size - 32), X, CARD_H - 140);
  }
  /* адрес сайта рядом с кодом — мельче, чтобы не заходить на код (иначе код не читается) */
  g.fillStyle = C.muted; g.font = `500 28px ${MONO}`; if (qp) cardSize(g, CARD_SITE, W - qp.size - 32, `500 {px}px ${MONO}`, 28, 16); g.fillText(CARD_SITE, X, CARD_H - 92);
  return await new Promise(res => { try { cv.toBlob(b => res(b), 'image/png'); } catch (e) { res(null); } });
}
/* сохранить картинку файлом: ссылка с download (как журнал, 13-log.js: saveFile) */
function saveBlob(name, blob) {
  try {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    return 'ok';
  } catch (e) { return 'fail'; }
}
async function shareCard() {
  const msg = $('#wv-share-msg'), sum = shareSum; if (!sum) return;
  const blob = shareBlob || await shareMaking;
  if (!blob) { if (msg) msg.textContent = 'Картинку нарисовать не получилось.'; return; }
  const name = `lazy-gym-${sum.day}.png`, file = typeof File === 'function' ? new File([blob], name, {type:'image/png'}) : null;
  if (file && canShareFiles()) {
    try { await navigator.share({files:[file], title:'Тренировка завершена'}); if (msg) msg.textContent = ''; return; }
    catch (e) { if (e && e.name === 'AbortError') return; /* отправить не дали (встроенное окно) — сохраняем */ }
  }
  const r = saveBlob(name, blob);
  /* где искать (Галина 12): браузер сохраняет скачанное в «Загрузки», если человек не выбрал другую папку */
  if (msg) msg.textContent = r === 'ok' ? 'Картинка сохранена: {name}. Обычно она в папке «Загрузки» — оттуда её можно отправить или выложить.'.replace('{name}', name) : 'Сохранить картинку не получилось.';
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('#wv-share'); if (t) shareCard(); });
