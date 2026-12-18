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
   tools/share-4116.test.js и tools/ui-check.mjs.
   4.122 (владелец, 07.12.2026, Android: «Картинка сохранена…», а в сохранённых её нет; «если это требует разрешения, приложение
   должно его запросить»). Разрешения «сохранить в галерею» у веб-приложения нет — запросить нечего: скачанное браузер кладёт
   в «Загрузки», а в галерею картинка попадает через системное «Поделиться» (там «Сохранить», Telegram и т. п.) или долгим
   нажатием на картинку. Узнать, скачал ли браузер файл, страница не может (у ссылки download нет ни ответа, ни ошибки), —
   поэтому «сохранена» больше не пишется. Теперь:
   · где можно отдать файл системному меню (navigator.canShare({files})) — кнопка «Сохранить или отправить картинку» открывает
     его с картинкой; проверка — при каждом показе итога и при нажатии: появится разрешение web-share у рамки сайта Floot —
     кнопка станет такой сама;
   · где нельзя (компьютер; браузер без отправки файлов; меню отказало не по отмене) — скачивание, честный текст, где искать
     файл, и картинка крупно под текстом: долгое нажатие на неё (на компьютере — правая кнопка мыши) сохраняет её или отправляет
     средствами самого браузера, и в рамке без разрешения тоже;
   · ссылка на картинку живёт до следующего итога, а не 1,5 с: скачивание по ссылке, которую уже отозвали, срывается молча
     (FileSaver.js по той же причине держит ссылку 40 с);
   · где меню нет, картинка с подсказкой «нажмите и подержите» видна сразу, как только нарисована, а не только после нажатия
     (координатор, 07.12.2026: у владельца — сайт Floot на Android, кнопка была «Сохранить картинку итога», то есть меню в рамке
     не было; надёжно узнать, скачал ли телефон файл из рамки, нельзя — поэтому запасной путь — сразу).
   Что прочитано — в review/notes.md выпуска 4.122: спецификация Permissions Policy и Intent to Ship «web-share permission
   policy» (Chromium, M110: список по умолчанию — 'self', в чужих рамках share() — NotAllowedError), MDN «web-share», статья
   Chrome «New requirements for the Web Share API in third-party iframes», WebKit 275288 (iPhone: в приложении с главного
   экрана скачивание не идёт и ничего не показывает). Проверки — tools/clarity-4122.test.js, tools/ui-check-4122b.mjs. */
const CARD_W = 1080, CARD_H = 1350;
const CARD_MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const CARD_SITE = 'sakrett001-ai.github.io/Lazy-gym-planner';
let shareSum = null, shareBlob = null, shareMaking = null, shareUrl = null;
/* итог для картинки: {day, title, min, rows:[{name, n, ton, skip, best}], n, worked, total} — из workoutFinish (14-workout-mode.js) */
function shareSummarySet(sum) {
  shareSum = sum && sum.n > 0 ? sum : null; shareBlob = null; shareMaking = null; shareUrlDrop();
  /* 4.118 (Кира 8): ссылка на план этой тренировки — для QR-кода на картинке (14d-qr.js); готовится вместе с картинкой */
  if (shareSum && shareSum.link === undefined) { const obj = typeof dayLinkObject === 'function' ? dayLinkObject() : null; shareSum.link = obj ? planLinkUrl(obj).catch(() => null) : null; }
  paintShareButton();
  if (shareSum) { const mine = shareSum; shareMaking = shareCardBlob(mine).then(b => { shareReady(mine, b); return b; }, () => null); }
}
/* картинка нарисована: без системного меню — сразу крупно, с подсказкой, как сохранить (запасной путь — не после нажатия) */
function shareReady(sum, b) {
  if (shareSum !== sum) return;
  shareBlob = b;
  if (b && !canShareFiles()) shareImgShow(shareUrlOf(b));
}
function canShareFiles() {
  try { return typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && typeof File === 'function' && navigator.canShare({files:[new File([''], 'lazy-gym.png', {type:'image/png'})]}); }
  catch (e) { return false; }
}
/* надпись кнопки: системное меню с картинкой — «Сохранить или отправить», без него — скачивание */
const shareButtonText = can => can ? 'Сохранить или отправить картинку' : 'Сохранить картинку итога';
function paintShareButton() {
  const b = $('#wv-share'), m = $('#wv-share-msg'); if (!b) return;
  b.hidden = !shareSum; b.textContent = shareButtonText(canShareFiles());
  if (m) m.textContent = '';
  shareImgShow(null);
}
/* ссылка на картинку итога — одна на итог: для скачивания и для показа крупно; отзывается, когда итог сменился */
function shareUrlOf(blob) { if (!shareUrl) try { shareUrl = URL.createObjectURL(blob); } catch (e) { shareUrl = null; } return shareUrl; }
function shareUrlDrop() { if (shareUrl) try { URL.revokeObjectURL(shareUrl); } catch (e) {} shareUrl = null; }
/* картинка крупно под кнопкой и над ней подсказка (запасной путь: долгое нажатие — «сохранить» или «поделиться» самого
   браузера; на компьютере — правая кнопка мыши); null — убрать */
function shareImgShow(url) {
  const img = $('#wv-share-img'), tip = $('#wv-share-tip'); if (!img) return false;
  if (tip) { tip.hidden = !url; tip.textContent = url ? shareTipText(shareTouch()) : ''; }
  if (!url) { img.hidden = true; img.removeAttribute('src'); return false; }
  img.src = url; img.hidden = false; return true;
}
const shareTipText = touch => touch ? 'Нажмите на картинку и подержите — телефон предложит сохранить её или отправить.' : 'Сохранить картинку можно и так: щёлкните по ней правой кнопкой мыши.';
/* касания (телефон, планшет) или мышь — от этого зависит, как сохранить показанную картинку */
const shareTouch = () => { try { return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } };
/* Текст после скачивания: что браузер скачал, страница не знает — «если скачал, то там»; где искать на Android; что делать,
   если файла нет. r — 'ok' (ссылка нажата) или 'fail' (нажать не удалось); shown — картинка показана крупно */
function shareSavedText(r, name, shown, touch) {
  const keep = !shown ? '' : ' ' + (touch ? 'Не нашли — сохраните картинку ниже долгим нажатием.' : 'Не нашли — сохраните картинку ниже правой кнопкой мыши.');
  if (r !== 'ok') return (shown ? 'Скачать картинку не получилось.' : 'Сохранить картинку не получилось.') + keep;
  return 'Если браузер скачал картинку ({name}), она в папке «Загрузки» (на Android — «Мои файлы» или «Файлы» → «Загрузки»).'.replace('{name}', name) + keep;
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
/* 4.127 (Кира Н8): same — все подходы такие же, как лучший (тогда «2 подхода · 6 кг × 13» — правда); иначе на картинке
   «лучший:» (cardRowsFit), а не «2 подхода · 20 повт.» при подходах 20 и 9 */
function cardBest(ex, sets) {
  if (!ex || ex.kind === 'dist') return null;
  const assist = loadType(ex) === 'assist';
  let best = null; const all = [];
  for (const v of sets || []) {
    if (!Array.isArray(v)) continue;
    const kg = assist ? 0 : +v[0] > 0 ? +v[0] : 0, reps = +v[1] > 0 ? +v[1] : 0;
    if (!kg && !reps) continue;
    all.push([kg, reps]);
    if (!best || kg > best.kg || (kg === best.kg && reps > best.reps)) best = {kg, reps};
  }
  if (best) best.same = all.every(([kg, reps]) => kg === best.kg && reps === best.reps);
  return best;
}
/* «100 кг × 5», с отягощением к весу тела — «+10 кг × 8», без веса — «15 повт.», удержание — «45 с» */
function cardBestText(b, ex) {
  if (!b) return '';
  const rp = ex && ex.kind === 'time' ? `${b.reps} ${'с'}` : `${b.reps} ${'повт.'}`;
  if (!b.kg) return b.reps ? rp : '';
  const w = `${ex && loadType(ex) === 'extra' ? '+' : ''}${withW(fmtKg(b.kg))}`;
  return b.reps ? `${w} × ${b.reps}` : w;
}
/* «2 подхода · лучший: 20 повт.» — подходы разные; «1 подход · 20 повт.» и «2 подхода · 6 кг × 13», если все такие же */
function cardBestLine(r) {
  const sets = cardSetsText(r.n, r.of), best = cardBestText(r.best, r.ex);
  if (!best) return sets;
  return r.n <= 1 || (r.best && r.best.same) ? `${sets} · ${best}` : `${sets} · ${'лучший:'} ${best}`;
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
  /* 4.127 (Кира Н8): в узкой строке рядом с кодом и в мелком размере «лучший:» пропадал — «2 подхода · 20 повт.» читалось как «2 по
     20». Теперь «лучший:» везде, где подходы разные; один подход или все одинаковые — без него (cardBestLine) */
  const texts = rows.map(r => { const line = cardBestLine(r); return {name:cardClean(r.name), right:line, det:line}; });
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
/* 4.122 (координатор: часть А добавила «Завершить тренировку» раньше): сделано не всё — «7 из 10 подходов», как в итоге на
   экране («Выполнено 7 из 10 подходов…»), и у упражнения — «2 из 4 подходов». of — сколько было в плане (из workoutFinish:
   итог — of, строки — r.of); нет его или сделано всё — как раньше, «7 подходов» */
function cardSetsText(n, of) { return of > n ? doneOfText(n, of) : `${n} ${plural(n, 'подход', 'подхода', 'подходов')}`; }
/* плитки итога: время, подходы («7» и «из 10 подходов», если сделано не всё), упражнения, объём */
function cardTiles(sum) {
  const tiles = [];
  if (sum.min > 0) tiles.push([String(sum.min), plural(sum.min, 'минута', 'минуты', 'минут')]);
  tiles.push([String(sum.n), sum.of > sum.n ? `${'из'} ${sum.of} ${plural(sum.of, 'подхода', 'подходов', 'подходов')}` : plural(sum.n, 'подход', 'подхода', 'подходов')], [String(sum.worked), plural(sum.worked, 'упражнение', 'упражнения', 'упражнений')]);
  /* 4.130: объём в фунтах на картинке — до целых («12 345,68 фунт» в плитке мельчил число) */
  if (sum.total > 0) tiles.push([fmtTon(typeof isLb === 'function' && isLb() ? Math.round(toU(sum.total)) * LB_KG : sum.total), `${'объём'}, ${wUnit()}`]);
  return tiles;
}
async function cardFonts() {
  if (typeof document === 'undefined' || !document.fonts || !document.fonts.load) return;
  const sample = 'Тренировка Lazy Gym 0123456789';
  try { await Promise.all(["400 60px 'Russo One'", "700 60px 'JetBrains Mono'", "600 40px 'Golos Text'", "500 36px 'Golos Text'", "500 28px 'Golos Text'"].map(f => document.fonts.load(f, sample))); } catch (e) {}
}
async function shareCardBlob(sum) {
  await cardFonts();
  const cv = document.createElement('canvas'); cv.width = CARD_W; cv.height = CARD_H;
  const g = cv.getContext('2d'); if (!g) return null;
  const C = {bg:'#ECEFF3', card:'#FFFFFF', ink:'#141A23', muted:'#5B6574', line:'#DCE1E8', cat:'#B24B00', accent:'#2347C8', good:'#1B7749', soft:'#E2F4EA'};
  const DISP = "'Russo One', 'Arial Black', sans-serif", BODY = "'Golos Text', system-ui, sans-serif",
    /* 4.130 (Тимур Н13): числа плиток итога — тем же шрифтом, что числа в приложении (JetBrains Mono 700, .stats dd) */
    NUM = "'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace";
  const X = 72, W = CARD_W - 2 * X;
  g.fillStyle = C.bg; g.fillRect(0, 0, CARD_W, CARD_H);
  /* карточка */
  const round = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  g.fillStyle = C.card; round(40, 40, CARD_W - 80, CARD_H - 80, 36); g.fill();
  g.textBaseline = 'alphabetic';
  /* логотип: Lazy Gym Planner, «Gym» — оранжевым кота, как в шапке приложения (4.123, решение 9: красный — только опасное) */
  g.font = `400 52px ${DISP}`; let x = X;
  for (const [t, c] of [['Lazy', C.ink], ['Gym', C.cat], ['Planner', C.ink]]) { g.fillStyle = c; g.fillText(t, x, 136); x += g.measureText(t).width + 2; }
  g.fillStyle = C.muted; g.font = `500 36px ${BODY}`; g.fillText(cardDate(sum.day), X, 214);
  g.fillStyle = C.ink; g.font = `400 64px ${DISP}`; g.fillText(cardFit(g, 'Тренировка завершена', W), X, 316);
  const title = cardClean(sum.title).trim();
  if (title) { g.fillStyle = C.muted; g.font = `600 40px ${BODY}`; g.fillText(cardFit(g, title, W), X, 378); }
  /* итог: время, подходы, упражнения, объём — число целиком, размер — по ширине плитки (Майк 1) */
  const tiles = cardTiles(sum);
  const gap = 20, tw = (W - gap * (tiles.length - 1)) / tiles.length, ty = 430, th = 170, pad = tiles.length > 3 ? 20 : 24;
  /* числа плиток — одним размером: самым крупным, при котором помещается каждое */
  const vpx = Math.min(...tiles.map(([v]) => cardSize(g, v, tw - 2 * pad, `700 {px}px ${NUM}`, 84, 36)));
  tiles.forEach(([v, l], i) => {
    const tx = X + i * (tw + gap);
    g.fillStyle = C.soft; round(tx, ty, tw, th, 24); g.fill();
    g.fillStyle = C.good; g.font = `700 ${vpx}px ${NUM}`; g.fillText(v, tx + pad, ty + 100);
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
  /* адрес сайта — основным шрифтом: моноширинный — только для чисел (4.123, Тимур 9) */
  g.fillStyle = C.muted; g.font = `500 28px ${BODY}`; if (qp) cardSize(g, CARD_SITE, W - qp.size - 32, `500 {px}px ${BODY}`, 28, 16); g.fillText(CARD_SITE, X, CARD_H - 92);
  return await new Promise(res => { try { cv.toBlob(b => res(b), 'image/png'); } catch (e) { res(null); } });
}
/* скачать картинку файлом: ссылка с download. 'ok' значит только «ссылка нажата»: скачал ли браузер, страница не узнает.
   url — ссылка итога (живёт до следующего итога); без неё — своя, отзывается через минуту, а не через 1,5 с */
function saveBlob(name, blob, url) {
  try {
    const a = document.createElement('a'), own = !url; a.href = url || URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { if (own) URL.revokeObjectURL(a.href); a.remove(); }, own ? 60000 : 1500);
    return 'ok';
  } catch (e) { return 'fail'; }
}
async function shareCard() {
  const msg = $('#wv-share-msg'), sum = shareSum; if (!sum) return;
  const blob = shareBlob || await shareMaking;
  if (!blob) { if (msg) msg.textContent = 'Картинку нарисовать не получилось.'; return; }
  const name = `lazy-gym-${sum.day}.png`, file = typeof File === 'function' ? new File([blob], name, {type:'image/png'}) : null;
  if (file && canShareFiles()) {
    /* системное меню: «Сохранить», Telegram и т. п.; закрыли меню (AbortError) — ничего не делаем */
    try { await navigator.share({files:[file], title:'Тренировка завершена'}); if (msg) msg.textContent = ''; shareImgShow(null); return; }
    catch (e) { if (e && e.name === 'AbortError') return; /* меню не открылось (нет разрешения, истекло нажатие) — скачиваем */ }
  }
  const url = shareUrlOf(blob), r = saveBlob(name, blob, url), shown = shareImgShow(url);
  /* где искать (Галина 12) — честно: «если скачал»; не нашли — картинка крупно, долгое нажатие (владелец, 07.12.2026) */
  if (msg) msg.textContent = shareSavedText(r, name, shown, shareTouch());
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('#wv-share'); if (t) shareCard(); });
