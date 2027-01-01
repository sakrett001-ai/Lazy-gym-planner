/* ===================== «ЗАМЕНИТЬ» И «ВЕРНУТЬ» =====================
   «Заменить» в карточке раскрывает прямо под кнопкой короткий список на выбор (как список планов у «+ В свой план»,
   11d-custom.js): до пяти ближайших замен по смыслу — то же движение, те же мышцы (analogScore, 11b-analogs.js) — и одной
   строкой, что меняется. В списке нет того, что уже стоит в этом плане и (в программе на неделю) в других днях недели,
   и хватов той же карточки (они — в переключателе «Хват», 11h-variants.js); подбор — по тем же правилам, что план:
   инвентарь места, уровень, статодинамика, «Беречь суставы» и бережный режим (swapFits, 11g-gentle.js).
   Близких замен нет — так и сказано, и, если есть, одно-два упражнения на те же мышцы другим движением.
   Под коротким списком — «Показать все: N»: все остальные подходящие замены (swapRest).
   После выбора в карточке строка «Заменено: … → …» с кнопкой «Вернуть»; «Убрать» в своём плане оставляет на месте
   карточки «Убрано: … Вернуть». Одно нажатие возвращает прежнее; строка держится до следующего изменения плана
   или перезагрузки (planUndo, 11-planner.js). Страница не прыгает: нажатая кнопка остаётся на том же месте экрана. */
const SWAP_LIMIT = 5, SWAP_FAR = 2;
/* то же движение — близкая замена, если похоже не меньше чем на SWAP_CLOSE_MIN; другое движение — от SWAP_FAR_MIN */
const SWAP_CLOSE_MIN = .45, SWAP_FAR_MIN = .3;

/* что уже занято: этот план, свой план целиком (и то, что в нём заменено из-за места или суставов), другие дни недели */
function swapTaken(p) {
  const ids = new Set((p.items || []).map(it => it.ex.id));
  if (S.mode === 'custom') for (const it of customOf().items) ids.add(it.id);
  if (S.mode === 'program' && prog) for (const d of prog.days) for (const it of d.plan.items || []) ids.add(it.ex.id);
  return ids;
}
/* 4.121 (Игорь 5): в списке — сначала то же движение. Рисунок движения (PATTERN) кое-где шире вида: в «ягодичном мосте» и
   отведение ноги назад на блоке, в «наклоне» — махи, взятие и рывок гири и гиперэкстензия, в «подъёме рук» — подъём перед собой
   и гало, в «горизонтальном жиме» — брусья. Было: для ягодичного моста со штангой первыми шли отведение ноги назад на блоке и
   на нижнем блоке, для становой — махи гирей, для махов гантелями — подъём перед собой и гало. Вид (swapKind) — рисунок движения,
   уточнённый для этих упражнений; порядок списка (swapTier): 0 — тот же вид; 1 — разгибание бедра другим видом (мост ↔ наклон)
   на ту же группу мышц и того же типа — многосуставное к многосуставному (тяга бедром → протяжка на блоке, становая с гирей);
   2 — тот же рисунок, другой вид (мост → отведение ноги назад, становая → махи гирей); внутри — по близости (analogScore).
   Порядок — наш (замечание тренера-методиста), источника не искали: это о названиях движений, а не о нагрузке */
const SWAP_KIND = {};
[['kickback', 'glutekick cablekickback'], ['swing', 'kbswing kbswing1 kbclean kbsnatch'], ['backext', 'hyper'], ['frontraise', 'frontraise'],
 ['halo', 'kbhalo'], ['dip', 'dip assistdip']].forEach(([k, ids]) => ids.split(' ').forEach(id => SWAP_KIND[id] = k));
const swapKind = ex => SWAP_KIND[ex.id] || PATTERN[ex.id] || null;
const HIP_EXT = new Set(['bridge', 'hinge']);
function swapTier(cur, ex) {
  const kc = swapKind(cur), kx = swapKind(ex);
  if (kc && kc === kx) return 0;
  if (HIP_EXT.has(kc) && HIP_EXT.has(kx) && ex.g === cur.g && ex.type === cur.type) return 1;
  return PATTERN[cur.id] && PATTERN[cur.id] === PATTERN[ex.id] ? 2 : 3;
}
/* все допустимые по инвентарю, уровню и формату — сначала то же движение (swapTier), внутри — от самых похожих; суставы
   проверяются позже (расчёт дорогой) */
function swapPool(cur, p) {
  const taken = swapTaken(p), lvlMax = S.level === 'beg' || S.goal === 'gentle' ? 2 : 3, pat = PATTERN[cur.id];
  for (const x of variantsFor(cur, p.E, taken)) taken.add(x.ex.id);
  taken.add(cur.id);
  /* уже тренирующемуся и опытному облегчённые варианты (гравитрон, отжимания и тяги без веса там, где есть то же движение
     с весом) — после вариантов с весом, как в подборе плана (lightAlt, 11-planner.js). Было: для тяги верхнего блока V первым
     стоял гравитрон, для жима узким — брусья в гравитроне (Игорь 15) */
  const lightLast = S.level !== 'beg' ? swapLight(p.E) : () => false;
  /* что новичку и в «Бережно» не подбирается (begOff, 11-planner.js: сисси-присед, наклон на одной ноге с весом) — и не предлагается */
  return EX.filter(ex => !taken.has(ex.id) && available(ex, p.E) && ex.lvl <= lvlMax && (ex.g === cur.g || (!!pat && PATTERN[ex.id] === pat)) && (S.format !== 'static' || staticOk(ex)) && !begOff(ex, p.E))
    /* на одной ноге или руке вместо упражнения двумя — дальше (Марина 18: для румынской тяги — гиперэкстензия и наклоны, а не
       только тяга на одной ноге) */
    .map(ex => ({ex, tier:swapTier(cur, ex), score:analogScore(cur, ex) - (lightLast(ex) ? 0.25 : 0) - (!cur.uni && ex.uni ? 0.08 : 0)})).sort((a, b) => a.tier - b.tier || b.score - a.score);
}
/* облегчённое там, где есть то же движение с весом: противовес гравитрона, многосуставное без веса */
function swapLight(E) {
  const loaded = new Set(EX.filter(ex => !ex.assist && available(ex, E) && weighable(ex, E) && PATTERN[ex.id]).map(ex => famOf(PATTERN[ex.id])));
  return ex => !!PATTERN[ex.id] && loaded.has(famOf(PATTERN[ex.id])) && (ex.assist || (ex.type === 'c' && !ex.kind && ex.g !== 'cardio' && !weighable(ex, E) && !BAR_STAPLE.has(ex.id)));
}
/* все замены, которые можно предложить, от самых похожих (проверка бережного режима — tools/gentle.test.js) */
function swapCandidates(cur, p) { return swapPool(cur, p).filter(r => swapFits(r.ex)).map(r => r.ex); }
/* что меняется: как у аналогов (analogNote); где мышцы те же и вид сопротивления тот же — какая мышца становится
   основной или какой снаряд в руках */
function swapNote(a, b, E) {
  const n = analogNote(a, b, E), parts = n ? n.split('; ') : [];
  /* новая основная мышца уже работала в прежнем упражнении — analogNote о ней молчит («добавляется» — только о новых) */
  if (b.pri[0] !== a.pri[0] && a.pri.concat(a.sec).includes(b.pri[0])) {
    const other = PATTERN[b.id] && PATTERN[a.id] !== PATTERN[b.id] ? 1 : 0;   /* «другое движение» analogNote ставит первым */
    parts.splice(other, 0, 'основная мышца: ' + MUSCLE_NAMES[b.pri[0]].toLowerCase());
  }
  if (parts.length) return parts.slice(0, 3).join('; ');
  const had = new Set(chosenEquip(a, E)), eq = id => EQUIP.find(e => e.id === id) || {}, name = id => { const v = eq(id).name || ''; return v.charAt(0).toLowerCase() + v.slice(1); };
  const now = chosenEquip(b, E).filter(id => !had.has(id) && eq(id).name);
  if (!now.length) return 'то же движение и те же мышцы';
  return (now.every(id => eq(id).cat === 'mach') ? 'другой тренажёр: ' : 'другой снаряд: ') + now.slice(0, 2).map(name).join(', ');
}
/* то же движение: тот же вид, разгибание бедра другим видом или тот же рисунок (swapTier); без рисунка — та же группа мышц */
const swapSame = (cur, r) => PATTERN[cur.id] ? r.tier <= 2 : r.ex.g === cur.g;
/* идёт замена после «Больно» на тренировке этого упражнения (14-workout-mode.js: workoutPainSwap) */
const swapPain = cur => typeof workout !== 'undefined' && !!workout && workout.painFrom === cur.id;
/* список на выбор: close — то же движение, до SWAP_LIMIT; far — другое движение на те же мышцы, только когда близких нет */
function swapOptions(cur, p) {
  const close = [], far = [];
  /* замена после «Больно» на тренировке (14-workout-mode.js: workoutPainSwap): то же движение с другим снарядом не предлагается
     (4.119, Елена 3: вместо мостика — мостик с мини-петлёй), и его тяжёлые варианты — тоже (4.125: painSame, 11g-gentle.js) */
  const painNo = swapPain(cur) && typeof painSame === 'function' ? new Set(painSame(cur.id)) : null;
  for (const r of swapPool(cur, p)) {
    if (painNo && painNo.has(r.ex.id)) continue;
    if (swapSame(cur, r)) {
      if (r.score < SWAP_CLOSE_MIN || !swapFits(r.ex)) continue;
      close.push({...r, note:swapNote(cur, r.ex, p.E)});
      if (close.length >= SWAP_LIMIT) break;
    } else if (!close.length && far.length < SWAP_FAR && r.score >= SWAP_FAR_MIN && swapFits(r.ex)) far.push({...r, note:swapNote(cur, r.ex, p.E)});
  }
  return {close, far:close.length ? [] : far};
}
/* «Показать все»: остальные замены, которые здесь можно поставить, — сверх короткого списка shown, в порядке подбора: same — то же
   движение, other — другие упражнения на те же мышцы. Было: из двадцати с лишним подходящих в зале человек видел пять и выбрать
   остальные не мог (владелец, 01.01.2027). После «Больно» полного списка нет: там — только осторожные замены (4.125) */
function swapRest(cur, p, shown) {
  const same = [], other = [];
  if (swapPain(cur)) return {same, other};
  const had = new Set(shown.map(r => r.ex.id));
  for (const r of swapPool(cur, p)) if (!had.has(r.ex.id) && swapFits(r.ex)) (swapSame(cur, r) ? same : other).push({...r, note:swapNote(cur, r.ex, p.E)});
  return {same, other};
}

/* ---------- отрисовка ---------- */
/* суставы под пиковой нагрузкой у замены — как строка в карточке (jointsLine): по ней видно, уходит ли метка */
function swapJoints(ex) {
  if (typeof motionPrefs !== 'undefined' && motionPrefs.stress === false) return '';
  const zones = [...new Set(stressIdsOf(ex).flatMap(id => STRESS_RULE[id] ? STRESS_RULE[id].parts : []))];
  const label = 'Пиковая нагрузка:';
  return zones.length ? `<small class="sw-j"><span class="stress-dot" aria-hidden="true"></span>${label} ${esc(zones.join(', '))}</small>` : '';
}
/* attr — атрибут кнопки выбора, hid — id заголовка списка (экран тренировки: data-wv-swap, 14-workout-mode.js) */
function swapPickHtml(it, {attr = 'data-swap-to', hid = `sw-pick-${it.slot}-h`} = {}) {
  const {close, far} = swapOptions(it.ex, plan), list = close.length ? close : far;
  const row = r => `<button type="button" class="place cp-pick-i" ${attr}="${r.ex.id}"><span class="cp-pick-n"><b>${esc(exName(r.ex, plan.E))}</b><small>${esc(r.note)}</small>${swapJoints(r.ex)}</span></button>`;
  const gentle = S.goal === 'gentle' || ensureProtect(S).length > 0;
  /* 4.125 (решение владельца 09.12.2026): после «Больно» — только облегчённый вариант или другое движение на те же мышцы; нет
     их — так и сказано, и на экране тренировки под строкой — «Убрать из плана» (workoutSwapToggle, 14-workout-mode.js) */
  const pain = swapPain(it.ex);
  const none = close.length ? '' : `<p class="sw-none">${far.length ? 'Близких замен нет. На те же мышцы — другое движение:'
    : pain ? 'После «Больно» замены нет: другие варианты этого движения тяжелее, уже в плане или здесь недоступны. Уберите упражнение из плана.'
    : gentle ? 'Близких замен нет: другие упражнения на эти мышцы уже в плане, здесь недоступны или не подходят бережному режиму.'
    : 'Близких замен нет: другие упражнения на эти мышцы уже в плане или здесь недоступны.'}</p>`;
  const head = 'Чем заменить';
  const {same, other} = swapRest(it.ex, plan, list), n = list.length + same.length + other.length, all = hid + '-all';
  const part = (title, rows, id) => rows.length ? `<div class="sw-part" role="group" aria-labelledby="${id}"><p class="cp-pick-h" id="${id}">${title}</p>${rows.map(row).join('')}</div>` : '';
  const more = n > list.length ? `<button type="button" class="sw-more" data-swap-all="${all}">${'Показать все: {n}'.replace('{n}', n)}</button>`
    + `<template id="${all}"><div class="sw-rest">${part('То же движение — ещё', same, all + '-s')}${part('Другие упражнения на те же мышцы', other, all + '-o')}</div></template>` : '';
  return `<p class="cp-pick-h" id="${hid}">${head}</p>${none}${list.map(row).join('')}${more}`;
}
/* «Показать все» — ставит остальное (до нажатия оно в <template>, на странице его нет) на место кнопки; фокус — на первом добавленном упражнении */
function swapShowAll(btn) {
  const tpl = document.getElementById(btn.dataset.swapAll); if (!tpl) return;
  const box = tpl.content.firstElementChild;
  tpl.replaceWith(box); btn.remove();
  /* под пальцем теперь строка списка — второе касание двойного нажатия её не выбирает (00b-tap-guard.js) */
  if (typeof TapGuard !== 'undefined') TapGuard.mark('moved');
  const first = box.querySelector('button'); if (first) first.focus({preventScroll:true});
}
/* «Вернуть»: подпись кнопки — строка рядом (aria-describedby) */
const undoBtn = (attr, desc) => { const label = 'Вернуть'; return `<button type="button" class="sw-undo" ${attr} aria-describedby="${desc}">${label}</button>`; };
const undoKey = () => S.mode === 'custom' ? 'c:' + customOf().id : swapKey();
/* замена ещё в силе: тот же план (день, свой план), на месте — то, что поставили */
function swapUndoLive(u) {
  if (!u || u.kind !== 'swap' || u.key !== undoKey()) return false;
  return S.mode === 'custom' ? customOf().items[u.slot]?.id === u.to : (swaps[u.key] || {})[u.slot] === u.to;
}
/* строка в карточке после замены (cardHtml, 11-planner.js) */
function swapDoneHtml(it) {
  const u = planUndo;
  if (!swapUndoLive(u) || u.slot !== it.slot || it.ex.id !== u.to) return '';
  const line = `Заменено: ${esc(u.fromName)} → ${esc(it.name)}.`;
  return `<p class="sw-done"><span id="sw-done-${it.slot}">${line}</span>${undoBtn('data-swap-undo="1"', 'sw-done-' + it.slot)}</p>`;
}
/* на месте убранной карточки своего плана (blocksHtml, 11-planner.js); tag — 'li' в списке карточек */
function rmGoneHtml(tag = 'li') {
  const u = planUndo;
  if (!u || u.kind !== 'rm' || S.mode !== 'custom' || u.key !== undoKey()) return '';
  const line = `Убрано: ${esc(u.name)}.`;
  return `<${tag} class="sw-gone"><span id="sw-gone-t">${line}</span>${undoBtn('data-rm-undo="1"', 'sw-gone-t')}</${tag}>`;
}

/* ---------- действия ---------- */
/* после перерисовки el встаёт туда, где на экране было y0 (верх нажатой кнопки), и получает фокус */
function keepAt(el, y0) {
  if (!el) return;
  const dy = el.getBoundingClientRect().top - y0;
  if (Math.abs(dy) > 1) window.scrollBy(0, dy);
  el.focus({preventScroll:true});
}
/* раскрыть (open = true) или свернуть список под кнопкой «Заменить»; открытый список в другой карточке сворачивается */
function swapToggle(btn, open = btn.getAttribute('aria-expanded') !== 'true') {
  const box = document.getElementById(btn.getAttribute('aria-controls'));
  if (!box || !plan || !plan.items) return;
  if (open) for (const b of document.querySelectorAll('[data-swap][aria-expanded="true"]')) if (b !== btn) swapToggle(b, false);
  btn.setAttribute('aria-expanded', String(open));
  if (!open) { box.hidden = true; box.replaceChildren(); return; }
  const it = plan.items.find(x => x.slot === +btn.dataset.swap); if (!it) return;
  box.innerHTML = swapPickHtml(it); box.hidden = false;
  /* список подъезжает под палец плавной прокруткой — второе касание двойного нажатия строку не выбирает (4.114, Артём 5;
     00b-tap-guard.js) */
  if (typeof TapGuard !== 'undefined') TapGuard.mark('moved');
  const first = box.querySelector('[data-swap-to], [data-swap-all]');
  if (first) first.focus({preventScroll:true});
  box.scrollIntoView({block:'nearest', behavior:reduceMotion ? 'auto' : 'smooth'});
}
/* Правка плана — отдельно от экрана (проверки — tools/swap-list.test.js): возвращают true, если план изменился */
/* замена упражнения в карточке slot открытого плана на nextId; запоминает, что вернуть */
function swapSet(slot, nextId) {
  const it = plan && plan.items && plan.items.find(x => x.slot === slot), next = EXI[nextId];
  if (!it || !next || it.ex === next) return false;
  if (S.mode === 'custom') {
    /* в своём плане замена записывается в сам план; подходы, вес и заметка остаются */
    const items = customOf().items, item = items[slot];
    if (!item || items.some(x => x.id === next.id)) return false;
    planUndo = {kind:'swap', key:undoKey(), slot, from:item.id, to:next.id, fromName:it.name};
    item.id = next.id;
  } else {
    const k = swapKey(); swaps[k] = swaps[k] || {}; delete swaps.__tried; /* перебор по кругу прежних версий */
    planUndo = {kind:'swap', key:k, slot, prev:swaps[k][slot], to:next.id, fromName:it.name};
    swaps[k][slot] = next.id;
  }
  done = {}; saveSettings();
  return true;
}
function swapBack() {
  const u = planUndo; if (!swapUndoLive(u)) return false;
  if (S.mode === 'custom') customOf().items[u.slot].id = u.from;
  else if (u.prev === undefined) delete swaps[u.key][u.slot]; else swaps[u.key][u.slot] = u.prev;
  planUndo = null; done = {}; saveSettings();
  return true;
}
/* «Убрать» в своём плане: сразу, без подтверждения; на месте карточки — «Убрано: … Вернуть» */
function rmItem(slot) {
  const item = customOf().items[slot]; if (!item) return false;
  const it = plan && plan.items && plan.items.find(x => x.slot === slot);
  customRemove(slot);
  planUndo = {kind:'rm', key:undoKey(), slot, item, name:it ? it.name : EXI[item.id].name};
  saveSettings();
  return true;
}
/* возвращает убранное на прежнее место; план полон или упражнение снова в нём (добавлено из атласа) — некуда */
function rmBack() {
  const u = planUndo;
  if (!u || u.kind !== 'rm' || S.mode !== 'custom' || u.key !== undoKey()) return -1;
  const items = customOf().items; planUndo = null;
  if (items.length >= CUSTOM_MAX || items.some(x => x.id === u.item.id)) return -1;
  const at = Math.min(u.slot, items.length);
  items.splice(at, 0, u.item);
  cpOpen = new Set([...cpOpen].map(i => i >= at ? i + 1 : i));
  saveSettings();
  return at;
}

/* экран: после перерисовки нажатая кнопка (или то, что встало на её место) — там же, где была, и с фокусом */
function swapApply(t) {
  const card = t.closest('.card'), slot = card ? +card.dataset.slot : -1;
  /* выбор в конце полного списка: «Заменить» ушла вверх за экран — тогда карточка встаёт кнопкой на середину экрана */
  const top = card ? card.querySelector('[data-swap]').getBoundingClientRect().top : 0, y0 = top < 80 ? Math.round(innerHeight / 2) : top;
  if (!swapSet(slot, t.dataset.swapTo)) return;
  renderPlan();
  const c = document.querySelector(`.card[data-slot="${slot}"]`); if (!c) return;
  c.classList.add('flash');
  keepAt(c.querySelector('[data-swap]'), y0);
  (c.querySelector('[data-swap-undo]') || c.querySelector('[data-swap]')).focus({preventScroll:true});
}
function swapRevert(t) {
  const card = t.closest('.card'), u = planUndo; if (!card) return;
  const y0 = card.querySelector('[data-swap]').getBoundingClientRect().top;
  if (!swapBack()) return;
  renderPlan();
  keepAt(document.querySelector(`.card[data-slot="${u.slot}"] [data-swap]`), y0);
}
function planRemove(slot, btn) {
  const y0 = btn.getBoundingClientRect().top;
  if (!rmItem(slot)) return;
  renderSetup(); renderPlan();
  keepAt(document.querySelector('[data-rm-undo]'), y0);
}
function rmRevert(t) {
  const y0 = t.getBoundingClientRect().top, at = rmBack();
  renderSetup(); renderPlan();
  if (at >= 0) keepAt(document.querySelector(`.card[data-slot="${at}"] [data-cp-rm]`), y0);
}

document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.swap !== undefined) return swapToggle(t);
  if (t.dataset.swapTo) return swapApply(t);
  if (t.dataset.swapAll) return swapShowAll(t);
  if (t.dataset.swapUndo !== undefined) return swapRevert(t);
  if (t.dataset.rmUndo !== undefined) return rmRevert(t);
});
/* Esc в списке замен (или на его кнопке) сворачивает список и возвращает фокус на «Заменить» */
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !e.target.closest || !e.target.closest('.sw-pick, [data-swap]')) return;
  const card = e.target.closest('.card'), btn = card && card.querySelector('[data-swap][aria-expanded="true"]');
  if (!btn) return;
  e.preventDefault(); swapToggle(btn, false); btn.focus();
});

/* ---------- «Другой вариант» (Елена 11, Галина 4, Виктор 22) ----------
   Новый вариант подбора — до 8 попыток, пока не поменяется набор упражнений (в программе — хотя бы в одном дне). Не поменялся —
   «Других вариантов нет», подбор остаётся прежним (порядок не перемешивается, замены не теряются). Поменялся — строка над
   планом «Другой вариант: A → B» и «Вернуть» (прежний подбор с прежними заменами); диктору — то же. Строка держится до
   следующего изменения плана (regen) или перезагрузки. Было: «Другой вариант» менял порядок тех же упражнений или молча менял
   планку на «снежных ангелов», вернуть было нечем, диктор слышал «План обновлён: 4 упражнения». */
/* «Вернуть» — на несколько шагов (Игорь 24: после двух «Другой вариант» исходный план было не вернуть): прежние варианты
   лежат в rerollMsg.hist (зерно подбора и замены), каждое «Вернуть» снимает один; до REROLL_KEEP шагов. Число упражнений
   поменялось — строка говорит почему (Галина 16: было 5, стало 4 без объяснения; при заданном времени число упражнений
   подбирается под него, 11j-duration.js) */
let rerollMsg = null;
const REROLL_TRIES = 8, REROLL_KEEP = 10;
/* 4.126 (Вера Н2): «Вернуть» переживает перезагрузку — строка и прежние варианты хранятся до конца дня (REROLL_STORE), пока
   открыт тот же подбор (зерно и режим, rerollHist). Любая другая пересборка плана (regen) их снимает */
const REROLL_STORE = 'podhod.reroll.v1';
let rerollSaved = null;
/* день по часам телефона (dayKey из 13-log.js при загрузке этого модуля ещё недоступен) */
const rerollDay = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
function rerollKeep() {
  const text = rerollMsg ? JSON.stringify({d:rerollDay(), m:rerollMsg}) : null;
  if (text === rerollSaved) return;
  rerollSaved = text;
  if (text) Keep.set(REROLL_STORE, text); else Keep.remove(REROLL_STORE);
}
(function rerollRestore() {
  let o = null; try { o = JSON.parse(Keep.get(REROLL_STORE) || 'null'); } catch (e) {}
  const m = o && o.m;
  if (o && o.d === rerollDay() && m && typeof m === 'object' && m.now === S.seed && m.mode === S.mode && Array.isArray(m.hist)
    && m.hist.every(h => h && Number.isInteger(h.seed) && h.swaps && typeof h.swaps === 'object')) { rerollMsg = m; rerollSaved = JSON.stringify(o); }
  else if (o) Keep.remove(REROLL_STORE);
})();
/* составы дней (в отдельной тренировке — один) и то, что объясняет число упражнений открытого дня */
function rerollIds() {
  const day = S.mode === 'program' ? S.day : 0, meta = p => ({n:(p.items || []).length, fit:!!p.fit, capped:!!(p.capped || (p.fit && p.fit.why === 'cap'))});
  if (S.mode === 'program') { const days = buildProgram().days; return {ids:days.map(d => (d.plan.items || []).map(it => it.ex.id)), cur:days[day] ? meta(days[day].plan) : null}; }
  const p = buildPlan({swaps:swaps.s || {}, order:swaps.__order?.s});
  return {ids:[(p.items || []).map(it => it.ex.id)], cur:meta(p)};
}
function rerollDiff(a, b) {
  const out = [];
  a.forEach((ids, d) => { const now = b[d] || [], gone = ids.filter(id => !now.includes(id)), came = now.filter(id => !ids.includes(id)); if (gone.length || came.length) out.push({d, gone, came}); });
  return out.length ? out : null;
}
/* прежние варианты — пока открыт тот же подбор (зерно и режим те же) */
const rerollHist = () => rerollMsg && rerollMsg.now === S.seed && rerollMsg.mode === S.mode && Array.isArray(rerollMsg.hist) ? rerollMsg.hist : [];
/* вернёт true, если подбор поменялся */
function rerollPlan() {
  const hist = rerollHist(), b0 = rerollIds(), before = b0.ids, seed0 = S.seed, sw0 = JSON.parse(JSON.stringify(swaps || {}));
  let diff = null, after = null;
  for (let i = 0; i < REROLL_TRIES && !diff; i++) {
    S.seed = (S.seed * 48271 + 11) % 2147483647; swaps = S.swaps = {};
    after = rerollIds(); diff = rerollDiff(before, after.ids);
  }
  if (!diff) { S.seed = seed0; swaps = S.swaps = sw0; }
  rerollMsg = diff ? {diff, after:after.ids, n0:b0.cur && b0.cur.n, cur:after.cur, now:S.seed, mode:S.mode, hist:hist.concat([{seed:seed0, swaps:sw0}]).slice(-REROLL_KEEP)}
    : {none:true, now:S.seed, mode:S.mode, hist};
  done = {}; planUndo = null; rerollAsk = false; saveSettings(); rerollKeep(); renderSetup();
  planNote = rerollText(); renderPlan();
  return !!diff;
}
/* шаг назад: прежний вариант; если были и более ранние — строка и «Вернуть» остаются */
function rerollBack() {
  const hist = rerollHist(); if (!hist.length) return false;
  const prev = hist[hist.length - 1], left = hist.slice(0, -1);
  S.seed = prev.seed; swaps = S.swaps = prev.swaps;
  rerollMsg = left.length ? {back:true, now:S.seed, mode:S.mode, hist:left} : null;
  done = {}; planUndo = null; saveSettings(); rerollKeep(); renderSetup();
  planNote = left.length ? rerollText() : 'Вернули прежний вариант.'; renderPlan();
  return true;
}
const rerollName = id => EXI[id] ? exNameHere(EXI[id]) : id;
/* почему упражнений стало больше или меньше: время на тренировку, потолок подходов на группу или больше нечего */
function rerollCountWhy(u) {
  const c = u.cur; if (!c || u.n0 == null || c.n === u.n0) return '';
  const D = typeof durationOf === 'function' ? durationOf() : null;
  const why = c.fit && D ? 'под {t} подбирается столько упражнений, сколько укладывается по времени.'.replace('{t}', D.say)
    : c.capped ? (sessionCap() < 11 ? 'новичку и в бережном режиме — до 6 подходов на группу мышц за тренировку.' : 'ориентир — до 11 подходов на группу мышц за тренировку.')
    : 'других подходящих упражнений здесь нет.';
  return ' ' + 'Упражнений теперь {n}, было {m}: {why}'.replace('{n}', c.n).replace('{m}', u.n0).replace('{why}', why);
}
/* «Другой вариант: Планка на предплечьях → Обратные «снежные ангелы».» — по дню, открытому сейчас; в программе — и сколько
   поменялось в других днях */
function rerollText() {
  const u = rerollMsg; if (!u || u.now !== S.seed || u.mode !== S.mode) return '';
  if (u.none) return 'Других вариантов нет: для этих мышц, места и отметок подбираются те же упражнения.';
  if (u.back) return 'Вернули прежний вариант. До него было ещё {n} — снова «Вернуть».'.replace('{n}', `${u.hist.length} ${plural(u.hist.length, 'вариант', 'варианта', 'вариантов')}`);
  const day = S.mode === 'program' ? S.day : 0, here = u.diff.find(x => x.d === day), other = u.diff.filter(x => x.d !== day).length;
  /* одно-два — «было → стало», больше — сколько новых и какие (длинная строка «A, B, C, D → E, F, G, H» не читается) */
  const total = (u.after && u.after[day] || []).length;
  const first = !here ? 'Другой вариант: в этом дне упражнения те же.'
    : here.gone.length <= 2 ? 'Другой вариант: {list}.'.replace('{list}', `${here.gone.map(rerollName).join(', ') || '—'} → ${here.came.map(rerollName).join(', ') || '—'}`)
    : 'Другой вариант: новых упражнений {n} из {m} — {list}.'.replace('{n}', here.came.length).replace('{m}', total || here.came.length).replace('{list}', here.came.map(rerollName).join(', '));
  return first + (here ? rerollCountWhy(u) : '') + (other ? ' ' + 'Поменялись и другие дни недели: {n}.'.replace('{n}', other) : '')
    /* подбор меняет план сам; одно упражнение на выбор — другая кнопка (владелец, 01.01.2027) */
    + ' ' + 'Выбрать одно упражнение самому — «Заменить» в его карточке.';
}
function rerollHtml() {
  const t = rerollText(); if (!t) return '';
  const back = rerollHist().length ? `<button type="button" class="sw-undo" data-reroll-undo="1" aria-describedby="reroll-t">${'Вернуть'}</button>` : '';
  return `<p class="p-hint reroll-msg"><span id="reroll-t">${esc(t)}</span>${back}</p>`;
}
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t || t.dataset.rerollUndo === undefined) return;
  if (rerollBack()) { const b = document.getElementById('reroll'); if (b) b.focus({preventScroll:true}); }
});

/* ---------- «Другой вариант» при начатой тренировке (4.126: Артём Н2, Вера Н2) ----------
   Было: одно касание (в том числе промах мимо «Продолжить тренировку» прямо над ней) пересобирало план, и начатая тренировка
   не продолжалась. Теперь сначала вопрос под кнопками: «Тренировка начата (2 из 17). Собрать другой вариант? Начатая не
   продолжится» — главная кнопка «Нет» (на ней фокус), «Собрать другой» — второй. Выбран вопрос, а не выключенная кнопка: «Другой
   вариант» остаётся тем, чем был, и объясняет, почему не сразу; выключенная кнопка молчала бы о причине. Второе касание
   двойного нажатия попадает в ту же кнопку «Другой вариант» — вопрос остаётся открытым. Тренировка прошлого дня, которую можно
   продолжить (вопрос «Вчерашняя тренировка не закончена»), — тоже начатая */
let rerollAsk = false;
const rerollAskOn = (w = workoutPlanState()) => w.kind === 'continue' || (w.kind === 'ask' && w.can);
function rerollAskHtml(w = workoutPlanState()) {
  if (!rerollAsk || !rerollAskOn(w)) return '';
  const t = 'Тренировка начата ({n} из {m}). Собрать другой вариант? Начатая не продолжится.'.replace('{n}', w.done).replace('{m}', w.total);
  return `<section class="wip-ask rr-ask" id="rr-ask" role="group" aria-labelledby="rr-ask-t"><p class="rr-ask-t" id="rr-ask-t">${esc(t)}</p>`
    + `<div class="wip-ask-b"><button type="button" class="btn" data-rr="no" aria-describedby="rr-ask-t">${'Нет'}</button><button type="button" class="btn btn-2" data-rr="yes">${'Собрать другой'}</button></div></section>`;
}
/* после закрытия тренировки (paintStartButtons): тренировка закончилась — вопрос не нужен; числа — новые */
function rerollAskPaint(w) {
  const box = $('#rr-ask'); if (!box) return;
  const want = rerollAskHtml(w);
  if (!want) { rerollAsk = false; box.remove(); } else if (box.outerHTML !== want) box.outerHTML = want;
}
/* «Другой вариант»: true — вопрос показан, подбор не меняется (12-motion-player.js) */
function rerollAskFirst() {
  if (!rerollAskOn()) { rerollAsk = false; return false; }
  if (!rerollAsk) {
    rerollAsk = true;
    const head = $('#rr-ask'), html = rerollAskHtml(), anchor = $('#reroll')?.closest('.p-btns');
    /* сразу под кнопками (выше «Завершить тренировку») — у пальца, которым нажали */
    if (head) head.outerHTML = html; else if (anchor) anchor.insertAdjacentHTML('afterend', html);
    if (typeof TapGuard !== 'undefined') TapGuard.mark('moved');
  }
  const box = $('#rr-ask'), no = $('#rr-ask [data-rr="no"]');
  /* вопрос под кнопками мог оказаться ниже края экрана — показать его целиком */
  if (box && box.scrollIntoView) box.scrollIntoView({block:'nearest', behavior:typeof reduceMotion !== 'undefined' && !reduceMotion ? 'smooth' : 'auto'});
  if (no) no.focus({preventScroll:true});
  if (typeof keepSay === 'function') keepSay($('#rr-ask-t') ? $('#rr-ask-t').textContent : '');
  return true;
}
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-rr]'); if (!t) return;
  const box = $('#rr-ask');
  if (t.dataset.rr === 'no') { rerollAsk = false; if (box) box.remove(); $('#reroll')?.focus({preventScroll:true}); return; }
  rerollAsk = false; if (box) box.remove();
  rerollPlan(); $('#plan').scrollIntoView({block:'start'});
  const f = document.querySelector('#wip-ask [data-reroll-undo]') || document.querySelector('[data-reroll-undo]') || document.getElementById('reroll'); if (f) f.focus({preventScroll:true});
});
