/* ===================== 4.127, часть А: данные — удалить всё, политика конфиденциальности, «Написать автору»,
   восстановление с первого экрана =====================
   · «Удалить все данные с этого устройства» (Вера Н4: удалить можно было только запись одного дня или место; «для данных
     о здоровье такую функцию ждут») — одно действие в «Журнал» → «Резервная копия и выгрузка», рядом с «Полной копией».
     Подтверждение — на месте, под кнопками: что удалится, совет сначала сохранить полную копию (кнопка копии — тут же),
     главная кнопка — «Отмена», удаление — второй. Удаляется всё приложения в этом браузере (keepWipeAll): ключи podhod.* в
     localStorage и sessionStorage, кеши приложения (Cache Storage: оболочка, отметки языков, кадры витрины). Без сети оболочка
     текущей версии остаётся — иначе приложение не открылось бы вовсе; в ней только файлы самого приложения. Другие открытые
     вкладки приложения узнают об удалении (ключ podhod.wipe, событие storage) и перезагружаются, не записав своё. После —
     приложение как при первом запуске (первые вопросы), язык страницы прежний (?lang=).
   · Политика конфиденциальности (принято владельцем 09.12.2026, предложение Олега, шаг 1) — коротко и только то, что код
     делает: где хранится, что уходит в сеть, что несёт ссылка на план, файл копии, как удалить. Раскрывается в том же блоке
     журнала; рядом — «Написать автору» (Telegram, канал выбрал владелец).
   · «Уже пользовались? Восстановить из копии» на первом шаге первых вопросов (Вера Н5, Ксения Н6) — тот же путь, что в журнале:
     файл проверяется (readBackupText, 18-measures.js); не годится — ответ здесь же, вопросы на месте; годится — вопросы
     закрываются как «Пропустить» (план бережный, пока копия не восстановлена), открывается журнал с карточкой «Восстановить
     из копии от …» (restoreRead, 13-log.js).
   Проверки — tools/data-4127a.test.js, в браузере — tools/ui-check-4127a.mjs. */
const WIPE_PING = 'podhod.wipe', WIPE_MARK = 'podhod.wiped';
const AUTHOR_URL = 'https://t.me/Sakrett', AUTHOR_NICK = '@Sakrett';
let wipeOpen = false;
/* удаление было: строка на первом шаге вопросов (читается один раз, при запуске) */
const WIPED = (() => { try { const v = sessionStorage.getItem(WIPE_MARK); sessionStorage.removeItem(WIPE_MARK); return !!v; } catch (e) { return false; } })();

/* ---------- удалить всё ---------- */
/* ключи приложения в хранилище (localStorage или sessionStorage) */
function wipeKeys(st) {
  const out = []; if (!st || typeof st.length !== 'number') return out;
  try { for (let i = 0; i < st.length; i++) { const k = st.key(i); if (k && k.startsWith('podhod.')) out.push(k); } } catch (e) {}
  return out;
}
function wipeStores() {
  let ls = null, ss = null;
  try { ls = typeof localStorage === 'undefined' ? null : localStorage; } catch (e) {}
  try { ss = typeof sessionStorage === 'undefined' ? null : sessionStorage; } catch (e) {}
  return [ls, ss];
}
/* хранилище: всё podhod.* (отметка удаления для первого экрана — только в этой вкладке и только после) */
function wipeLocal() { for (const st of wipeStores()) for (const k of wipeKeys(st)) if (k !== WIPE_MARK) try { st.removeItem(k); } catch (e) {} }
/* кеши приложения; без сети оболочка текущей версии остаётся (иначе после перезагрузки приложение не откроется) */
async function wipeCaches(offline) {
  if (typeof caches === 'undefined' || !caches || typeof caches.keys !== 'function') return [];
  const gone = [];
  try {
    for (const k of await caches.keys()) {
      if (!/^podhod/.test(k) || (offline && /^podhod@/.test(k))) continue;
      if (await caches.delete(k)) gone.push(k);
    }
  } catch (e) {}
  return gone;
}
/* адрес после удаления: та же страница; у страниц сайта — с языком страницы (src/lang.js иначе мог бы увести корень на
   язык браузера: выбор языка удалён вместе со всем). Страница сайта — та, где выбор языка есть (PodhodLang, src/lang.js); в
   офлайн-файле и на Floot его нет — просто перезагрузка */
function wipeUrl(loc = location) {
  const picker = typeof window !== 'undefined' && window.PodhodLang, lang = typeof window !== 'undefined' && window.PODHOD_LANG;
  if (!picker || !lang || !/^https?:$/.test(loc.protocol)) return null;
  return loc.pathname + '?lang=' + encodeURIComponent(lang);
}
async function keepWipeAll() {
  /* другие вкладки: перезагрузиться, ничего не записав (keepWipeHeard) */
  try { localStorage.setItem(WIPE_PING, String(Date.now())); } catch (e) {}
  wipeLocal();
  if (typeof Keep === 'object') { Keep.clearBroken(); for (const id of KEEP_NOTE_IDS) Keep.notes().delete(id); }
  await wipeCaches(typeof navigator !== 'undefined' && navigator.onLine === false);
  /* то, что страница успела записать за это время, и то, что запишет, уходя (кадры фигур при pagehide), — тоже */
  wipeLocal();
  addEventListener('pagehide', wipeLocal);
  try { sessionStorage.setItem(WIPE_MARK, '1'); } catch (e) {}
  const url = wipeUrl();
  if (url) location.replace(url); else location.reload();
}
/* другая вкладка удалила всё: перезагрузиться (первый запуск), не записав своё из памяти */
function keepWipeHeard(v) {
  if (v == null) return;
  wipeLocal(); addEventListener('pagehide', wipeLocal);
  location.reload();
}
if (typeof Keep === 'object') Keep.watch(WIPE_PING, keepWipeHeard);

function wipeButtonHtml() {
  if (LOG.mode === 'cloud') return '';
  return `<button type="button" class="btn btn-2 j-wipe-open" id="jw-open" aria-expanded="${wipeOpen}" aria-controls="jw-panel">${'Удалить все данные с этого устройства'}</button>`;
}
/* что сейчас есть — числами: человек видит, что именно потеряет */
function wipeHaveText() {
  const days = journalDays(), body = BODY.rows.length, plans = S.customs.filter(c => c.items.length).length, places = S.places.length;
  const marks = ensureProtect(S).length + ensureHealth(S).length;
  return [days ? `${days} ${plural(days, 'тренировка', 'тренировки', 'тренировок')} ${'в журнале'}` : '', body ? `${body} ${plural(body, 'замер', 'замера', 'замеров')}` : '',
    plans ? `${plans} ${plural(plans, 'свой план', 'своих плана', 'своих планов')}` : '', `${places} ${plural(places, 'место', 'места', 'мест')}`,
    marks ? `${marks} ${plural(marks, 'отметка', 'отметки', 'отметок')} ${'«Что беречь» и «Здоровье»'}` : ''].filter(Boolean).join(', ');
}
function wipePanelHtml() {
  if (!wipeOpen || LOG.mode === 'cloud') return '';
  return `<section class="j-wipe" id="jw-panel" role="group" aria-labelledby="jw-h"><h2 id="jw-h" tabindex="-1">${'Удалить все данные с этого устройства?'}</h2>
    <p>${'Удалится всё, что приложение хранит в этом браузере: настройки, свои планы, места, отметки «Что беречь» и «Здоровье», возраст, журнал, замеры, пульс, начатая тренировка, испорченные данные, отложенные отдельно, и кеш приложения.'} ${esc(`${'Сейчас здесь:'} ${wipeHaveText()}.`)} ${'Вернуть их можно будет только из файла полной копии.'}</p>
    <p class="j-wipe-copy">${'Если записи ещё понадобятся, сначала сохраните полную копию.'} <button type="button" class="btn btn-2" id="jw-backup">${'Сохранить полную копию'}</button></p>
    <div class="j-wipe-b"><button type="button" class="btn" id="jw-cancel">${'Отмена'}</button><button type="button" class="btn btn-2 armed j-wipe-go" id="jw-go">${'Удалить всё'}</button></div></section>`;
}

/* ---------- политика конфиденциальности и «Написать автору» ---------- */
/* Текст — по коду и по сети сборки 4.127 (заметки ревью): запросы — только к сайту, откуда открыто приложение (его файлы,
   шрифты, данные костей, мышц и кожи); аналитики, рекламы, cookie нет; ссылка на план — 11e-plan-files.js: exportPlan с
   opts.link (без «Что беречь» — оно предложением, offer; без «Здоровье»). Обещаний, которых код не выполняет, нет. */
function policyHtml() {
  const p = t => `<p>${t}</p>`;
  return `<details class="j-policy" id="j-policy"><summary>${'Политика конфиденциальности'}</summary>`
    + p(`<b>${'Где ваши данные.'}</b> ${'Всё, что вы вводите, — параметры, свои планы, места, отметки «Что беречь» и «Здоровье», возраст и предел пульса, журнал, замеры, пульс, начатая тренировка — хранится только в браузере этого устройства. Аккаунтов и регистрации нет.'}`)
    + p(`<b>${'Что уходит в сеть.'}</b> ${'Приложение не отправляет ваши данные ни автору, ни кому-либо ещё. В нём нет аналитики, рекламы и счётчиков посещений, cookie оно не ставит. Из сети приходят только файлы самого приложения — с сайта, где вы его открыли (GitHub Pages или Floot). Сайт, как любой, получает обычные сведения о загрузке страниц (адрес IP, браузер) по своим правилам; ваши записи он не получает.'}`)
    + p(`<b>${'Ссылка на план и QR-код'}</b> ${'несут сам план: упражнения, подходы, повторы и веса по плану, название и заметки, место с инвентарём, имена «Для кого» и «От кого», если вы их вписали. Ваши отметки «Что беречь» уходят предложением — получатель решит сам. Ответов «Здоровье», возраста, журнала, замеров и пульса в ссылке нет. Ссылку отправляете вы сами: её видят тот, кому вы её отправили, и мессенджер или почта, через которые отправили.'}`)
    + p(`<b>${'Файл полной копии'}</b> ${'— обычный открытый файл без пароля: в нём всё, включая ответы «Здоровье», журнал и замеры. Храните его как личный документ.'}`)
    + p(`<b>${'Как удалить данные.'}</b> ${'«Удалить все данные с этого устройства» в этом блоке или очистка данных сайта в настройках браузера. Браузер может стереть их и сам: при нехватке места, а Safari на iPhone и iPad — если приложение не открывать 7 дней.'}`)
    /* ник — текстом: ссылка «Написать автору» — рядом, одна (цель нажатия в строке текста была бы меньше 44 px — a11y-check) */
    + p(`<b>${'Написать автору'}</b> ${'можно в Telegram:'} ${AUTHOR_NICK}. ${'Приложение при этом ничего не передаёт — пишете вы сами.'}`)
    + `</details>`;
}
/* строка под «Резервной копией»: политика (раскрывается) и «Написать автору» — одной ссылкой, без новой кнопки */
function legalHtml() {
  return `<div class="j-legal">${policyHtml()}<a class="j-author" id="j-author" href="${AUTHOR_URL}" target="_blank" rel="noopener noreferrer">${'Написать автору'}<span class="vh"> ${'(Telegram, откроется в новой вкладке)'}</span></a> <span class="j-author-via" aria-hidden="true">${'Telegram'}</span></div>`;
}

/* ---------- первый экран: «Уже пользовались? Восстановить из копии» ---------- */
function frRestoreHtml(where) {
  if (FR.again) return '';
  if (where === 'top') return WIPED ? `<p class="fr-wiped" role="status">${'Все данные с этого устройства удалены. Приложение открыто как в первый раз.'}</p>` : '';
  return `<p class="fr-restore"><span>${'Уже пользовались?'}</span> <button type="button" class="fr-link fr-restore-b" data-file-pick="fr-imp-file" aria-describedby="fr-restore-msg">${'Восстановить из копии'}</button></p>`
    + `<input type="file" id="fr-imp-file" accept=".json,application/json" hidden tabindex="-1" aria-hidden="true"><p class="fr-note fr-restore-msg" id="fr-restore-msg" role="status"></p>`;
}
/* файл выбран: не копия — ответ здесь же; копия — вопросы закрываются как «Пропустить», журнал с карточкой восстановления */
function frRestoreText(text) {
  const r = readBackupText(text), msg = $('#fr-restore-msg');
  if (r.error) { if (msg) msg.textContent = r.error; return false; }
  frFinish(true);
  if (typeof OverlayBack === 'object' && OverlayBack.view) OverlayBack.view(S.view, 'journal');
  showView('journal');
  restoreRead(text);
  return true;
}

/* ---------- нажатия ---------- */
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('button'); if (!t) return;
    if (t.id === 'jw-open') { wipeOpen = !wipeOpen; renderJournalKeep(wipeOpen ? '#jw-cancel' : '#jw-open'); return; }
    if (t.id === 'jw-cancel') { wipeOpen = false; LOG.msg = 'Удаление отменено — ничего не изменилось.'; renderJournalKeep('#jw-open'); return; }
    if (t.id === 'jw-backup') { exportLog('json'); return; }
    if (t.id === 'jw-go') { t.disabled = true; keepSay('Удаляем все данные…'); keepWipeAll(); }
  });
  document.addEventListener('change', e => {
    if (e.target.id !== 'fr-imp-file' || !e.target.files || !e.target.files[0]) return;
    const f = e.target.files[0], rd = new FileReader(); e.target.value = '';
    rd.onload = () => frRestoreText(String(rd.result || ''));
    rd.onerror = () => { const m = $('#fr-restore-msg'); if (m) m.textContent = 'Файл не читается.'; };
    rd.readAsText(f);
  });
}
