/* ===================== АВТОРЕГУЛИРОВКА ===================== */
/* Решения принимаются по журналу. Правила:
   1. Застой: 3 последние тренировки по упражнению без роста расчётного максимума (±1%) и без выхода на верх диапазона → заменить упражнение или поработать в другом диапазоне.
   2. Недобор: 2 последние тренировки подряд ниже нижней границы повторов → снизить вес (это уже делает подсказка) — здесь только отмечаем.
   3. Усталость: за последние 10 дней не меньше 4 тренировок (дней с записями), и в половине из них недобор — хотя бы в половине
      упражнений тренировки есть подход ниже нижней границы → внеплановая разгрузка. Одна тренировка с недобором — мягкий совет
      (underCheck). Основание и почему по тренировкам — у fatigueCheck.
   4. Пропуск: последняя запись старше 14 дней при наличии истории → мягкий возврат по ступенчатой шкале (LAYOFF_STEPS):
      чем дольше перерыв, тем ниже вес; одно и то же число — в плашке, в подсказке карточки, в разминке и в поле веса на экране
      тренировки (suggestBase, 13-log.js). */
/* Шкала после перерыва (замечание кардиолога, Михаил п. 1: было «на 10 % ниже» и после 14, и после 200 дней, а подставлялся
   прежний вес). Что найдено (11.2026):
   · Bosquet L. et al., Scand J Med Sci Sports 2013, 23(3):e140–e149 (метаанализ, аннотация): прекращение силовых тренировок
     снижает все виды силы; эффект растёт с длительностью перерыва, больше — у старших 65 лет и у малоактивных. По пересказу
     (Stronger by Science, «Detraining»): до 28 дней максимальная сила почти не меняется, после — потери ускоряются.
   · Encarnação I.G.A. et al., Muscles 2022, 1(1):1–15 (систематический обзор, текст): после 3 недель — минимальные изменения;
     через 24 недели сила ниже на 4–12 % (Häkkinen и др.) и на 17 % (в другой работе); к 32–48 неделям — возвращается
     к уровню до тренировок.
   Ступени — потеря силы за этот срок плюс запас на первую тренировку (связки и сухожилия отвыкли от веса, техника): 14–27 дней —
   10 %, 4–12 недель — 15 %, 12–24 недели — 20 %, больше 24 недель — 30 % (сила могла вернуться к исходной — начать как
   с новичка, «подберите вес заново»).
   С 65 лет (если возраст указан в настройке отдыха) — ступенью выше: у старших сила за перерыв уходит больше (Bosquet 2013,
   см. выше; решение владельца по 4.106, вопрос 4). */
/* 4.113 (Михаил Аркадьевич 12): с 65 лет после полугода — своя ступень, 40 % (раньше ступени выше 30 % не было, и в 67 лет
   после 204 дней снижение было как у молодого). Число собственное, как и остальные ступени: у старших потеря силы больше
   (Bosquet 2013), а 30 % у молодых — уже «сила могла вернуться к исходной». */
const LAYOFF_STEPS = [{from:14, pct:10}, {from:28, pct:15}, {from:84, pct:20}, {from:168, pct:30}], LAYOFF_OLD = 65, LAYOFF_OLD_LONG = 40;
function layoffPct(gap, age = null) {
  let i = -1;
  LAYOFF_STEPS.forEach((s, j) => { if (gap >= s.from) i = j; });
  if (i < 0) return 0;
  if (Number.isInteger(age) && age >= LAYOFF_OLD) { if (i === LAYOFF_STEPS.length - 1) return LAYOFF_OLD_LONG; i++; }
  return LAYOFF_STEPS[i].pct;
}
/* После перерыва от 4 недель — и подходов вдвое меньше (Михаил Аркадьевич 12: через 204 дня вес снижен, а подходов те же 4).
   Консенсус CSCCa и NSCA о возвращении к тренировкам после бездействия: объём в первую неделю — минимум на 50 % меньше,
   во вторую — на 30 % (Caterisano A. et al., Strength Cond J 2019, 41(3); читал текст, правило 50/30/20/10 — о кондиционной
   работе, для силовой там же — ограничение объёма по интенсивности, FIT). До 4 недель сила почти не меняется (Bosquet 2013,
   см. выше) — подходы прежние. Процент от максимума на 1 повтор рядом со сниженным весом не пишется: прежнего максимума
   уже нет (подсказка карточки говорит вес словами). */
const LAYOFF_SETS_FROM = 28;
/* 4.120 (Руслан 3: после 35 дней «Подходов в ней вдвое меньше обычного», а в своём плане те же 5 × 3): и в своём плане —
   вдвое меньше. Из двух исправлений (сделать, как написано, или написать честно «в своём плане — как задано») выбрано
   безопасное: совет консенсуса о первой неделе после перерыва — объём минимум вдвое меньше (Caterisano 2019, см. выше), а вес
   своего плана после перерыва и так снижен (13-log.js: suggestBase). Свой план при этом не меняется: rx.setsOwn — подходы
   по плану, их показывает и правит редактор (11d-custom.js) */
function layoffRx(rx, lay) {
  if (!lay || rx.circ) return rx;
  /* подходы в плане (setsOwn) — те, что в плане; у своих планов программы их уже отделила неделя цикла (4.126, customRx) */
  if (lay.gap >= LAYOFF_SETS_FROM && !rx.static) { const n = Math.max(1, Math.round(rx.sets / 2)); if (n !== rx.sets) rx.setsOwn = rx.setsOwn ?? rx.sets; rx.sets = n; }
  if (rx.pctN) { rx.load = String(rx.load).replace(/\s*\(≈[^()]*\)\s*$/, ''); rx.pctN = null; rx.loadAt = null; }
  rx.layoff = true;
  return rx;
}
const AR = {dismissed:{}, light:false};
try { Object.assign(AR, JSON.parse(localStorage.getItem('podhod.autoreg.v1') || '{}')); } catch (e) {}
function arSave() { Keep.set('podhod.autoreg.v1', JSON.stringify({dismissed:AR.dismissed, light:AR.light})); }
function daysBetween(a, b) { return Math.round((new Date(b) - new Date(a)) / 86400000); }

function exerciseStall(it) {
  const ex = it.ex, past = pastSessions(ex.id);
  if (past.length < 3 || ex.kind || loadType(ex) !== 'kg') return null;
  const m = metricOf(ex), [lo, hi] = parseRange(it.rx.reps);
  const last3 = past.slice(-3), vals = last3.map(m.f);
  if (vals.some(v => v == null)) return null;
  const grew = vals[2] > vals[0] * 1.01 || vals[2] > vals[1] * 1.01;
  const topReached = last3.some(s => { const sets = s.s.filter(Boolean); const w = Math.max(...sets.map(x => x[0] || 0)); return sets.filter(x => x[0] === w).every(x => x[1] >= hi); });
  if (grew || topReached) return null;
  return {kind:'stall', ex, since:last3[0].d, text:`${ex.name}: три тренировки подряд без роста (${fmtDay(last3[0].d, true)} — ${fmtDay(last3[2].d, true)}). Смените упражнение на 3–4 недели или поработайте в диапазоне ${hi + 2}–${hi + 5} повторов с меньшим весом.`};
}
/* «Недобор» — по плану того дня, а не по нынешней программе (Руслан 1: синглы и двойки своего плана сравнивались с 3–5
   программы; Mike 2: подходы по 5 силовой недели — с 12–15 после смены цели на «Бережно»). У записи дня — rp, повторы плана,
   по которому её делали (13-log.js: markSession): подход k недобран, если повторов меньше нижней границы своего подхода
   (у пирамиды «8/5/3/1» — своё число, сингл по плану — не недобор). Записи без rp (прежние версии) не считаются вовсе: с чем
   их сравнивать, неизвестно, — через 10 дней после обновления в окне останутся только новые. */
/* 4.120 (Кира 1): на следующий день после самой первой тренировки (6 упражнений, в 3 из них 8–9 повторов при плане 10–12 —
   вес подбирала) план писал «За 10 дней в 3 из 6 записей не дотянули… Похоже на накопленную усталость: возьмите разгрузочную
   неделю». Правило считало записи упражнений, и четырёх записей одного дня хватало. Накопленная усталость — это недобор
   из тренировки в тренировку, а не в одной: теперь счёт по тренировкам (дням).
   Не меньше 4 тренировок за 10 дней (то же число, что в правиле, но тренировок, а не записей). Основание: в первых занятиях
   сила новичка растёт от занятия к занятию — это обучение движению, а не усталость: Ritti-Dias R.M., Avelar A., Salvador E.P.,
   Cyrino E.S., J Strength Cond Res 2011 (PMID 21522076; читал аннотацию) — 1ПМ в жиме лёжа и приседе в 4 занятиях в разные
   дни: у тех, кто раньше не тренировался, максимум рос между занятиями (после 1-го — во всех следующих, в жиме на 3-м и 4-м
   выше, чем на 2-м), у тренированных — нет; «Subjects without experience in resistance training require more practice and
   familiarization». Недобор в первых тренировках — подбор веса; и у каждого упражнения своё правило — после двух тренировок
   подряд ниже нижней границы подсказка снижает вес (13-log.js: suggest) — разгрузка всей недели не раньше него.
   Тренировка с недобором — когда хотя бы в половине её упражнений есть подход ниже нижней границы (прежняя «половина» —
   внутри дня); разгрузка — когда таких тренировок половина или больше. */
const FATIGUE_DAYS = 10, FATIGUE_MIN = 4;
/* тренировки за 10 дней до сегодняшнего: [{d, n — упражнений с планом повторов, low — из них с недобором, short}], по дате */
function fatigueDays() {
  const today = todayKey(), cutoff = dayKey(new Date(Date.now() - FATIGUE_DAYS * 86400000)), by = new Map();
  for (const [id, ss] of Object.entries(LOG.data)) {
    const ex = EXI[id]; if (!ex || ex.kind) continue;
    for (const s of ss) {
      if (s.d < cutoff || s.d >= today || !s.s.some(Boolean) || typeof s.rp !== 'string' || cleanReps(s.rp) !== s.rp) continue;
      const day = by.get(s.d) || {d:s.d, n:0, low:0}; by.set(s.d, day);
      day.n++;
      if (s.s.some((x, k) => x && x[1] < parseRange(planReps({reps:s.rp}, k))[0])) day.low++;
    }
  }
  return [...by.values()].sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0).map(x => ({...x, short:x.low * 2 >= x.n}));
}
function fatigueCheck(items, days = fatigueDays()) {
  const n = days.length, low = days.filter(x => x.short).length;
  if (n < FATIGUE_MIN || low * 2 < n) return null;
  return {kind:'fatigue', n, low, text:`За 10 дней в ${low} из ${n} ${plural(n, 'тренировки', 'тренировок', 'тренировок')} не дотянули до нижней границы повторов — в половине упражнений или больше. Похоже на накопленную усталость: возьмите разгрузочную неделю — подходов на 40% меньше, веса на 10–15% ниже.`};
}
/* Одна тренировка с недобором (последняя, до сегодняшнего дня) — без разгрузки и без «Облегчить тренировку»: мягкий совет,
   который не спорит с подсказками карточек (13-log.js: suggest): недобор один раз — «Оставьте … и доберите до …», второй раз
   подряд — «…снизьте до …» (у упражнений без веса — «Вариант легче», 10-progressions.js). Скрыть — до следующей тренировки
   (ключ — её день) */
function underCheck(days = fatigueDays()) {
  const last = days[days.length - 1]; if (!last || !last.short) return null;
  const head = last.n > 1 ? `В прошлой тренировке в ${last.low} из ${last.n} ${plural(last.n, 'упражнения', 'упражнений', 'упражнений')} не дотянули до нижней границы повторов.` : 'В прошлой тренировке не дотянули до нижней границы повторов.';
  return {kind:'under', d:last.d, n:last.n, low:last.low, text:head + ' ' + 'Так бывает, пока подбираете вес, и в неудачный день: в следующий раз попробуйте добрать повторы с тем же весом — что менять дальше, подскажут карточки.'};
}
/* перерыв: дней с последней записи до сегодняшнего дня и снижение веса (%), null — перерыва нет */
function layoffInfo() {
  let last = '';
  for (const ss of Object.values(LOG.data)) for (const s of ss) if (Array.isArray(s.s) && s.s.some(Boolean) && s.d > last && s.d < todayKey()) last = s.d;
  if (!last) return null;
  const age = typeof Heart !== 'undefined' && typeof Heart.age === 'function' ? Heart.age() : null;
  const gap = daysBetween(last, todayKey()), pct = layoffPct(gap, age);
  return pct ? {last, gap, pct} : null;
}
function layoffCheck() {
  const L = layoffInfo(); if (!L) return null;
  const long = L.gap >= LAYOFF_STEPS[LAYOFF_STEPS.length - 1].from;
  const text = 'Последняя запись {d}, перерыв {g}. Первую тренировку проведите на весах на {p}% ниже прежних — они уже подставлены в карточки и на экран тренировки; дальше возвращайтесь по правилу прибавок.'
    .replace('{d}', fmtDay(L.last, true)).replace('{g}', `${L.gap} ${plural(L.gap, 'день', 'дня', 'дней')}`).replace('{p}', L.pct);
  return {kind:'layoff', gap:L.gap, pct:L.pct, text:text + (L.gap >= LAYOFF_SETS_FROM ? ' ' + 'Подходов в ней вдвое меньше обычного.' : '') + (long ? ' ' + 'После полугода сила могла вернуться к той, что была до тренировок: если и этот вес тяжёл, подберите его заново, как в первый раз.' : '')};
}
function autoreg() {
  if (!plan || !plan.items) return [];
  const out = [];
  const lay = layoffCheck(); if (lay) out.push(lay);
  const days = lay ? [] : fatigueDays();
  const fat = !lay && fatigueCheck(plan.items, days); if (fat) out.push(fat);
  const under = !lay && !fat && underCheck(days); if (under) out.push(under);
  if (!fat && !lay) for (const it of plan.items) { const st = exerciseStall(it); if (st) out.push(st); }
  return out.filter(r => !AR.dismissed[arKey(r)]);
}
function arKey(r) { return r.kind === 'stall' ? 'stall:' + r.ex.id + ':' + r.since : r.kind === 'under' ? 'under:' + r.d : r.kind + ':' + todayKey().slice(0, 7); }
function autoregHtml() {
  const recs = autoreg();
  const items = recs.map(r => {
    const key = arKey(r);
    let act = '';
    if (r.kind === 'stall') act = `<button type="button" class="btn-ghost" data-ar-swap="${r.ex.id}">${ICON.swap}<span>Заменить</span></button>`;
    else if (r.kind === 'fatigue') act = S.mode === 'program' ? `<button type="button" class="btn-ghost" data-ar-deload="1">Включить разгрузку</button>` : `<button type="button" class="btn-ghost" data-ar-light="1">${AR.light ? 'Вернуть обычный объём' : 'Облегчить тренировку'}</button>`;
    return `<li><span class="ar-i ar-${r.kind}" aria-hidden="true"></span><p>${esc(r.text)}</p><div class="ar-act">${act}<button type="button" class="lk" data-ar-dismiss="${esc(key)}">Скрыть</button></div></li>`;
  }).join('');
  if (!items && !AR.light) return '';
  const lightNote = AR.light ? `<li><span class="ar-i ar-fatigue" aria-hidden="true"></span><p>Облегчённый режим: подходов на 40% меньше, подсказки весов на 10% ниже. Действует, пока вы его не выключите.</p><div class="ar-act"><button type="button" class="btn-ghost" data-ar-light="1">Вернуть обычный объём</button></div></li>` : '';
  return `<section class="ar" aria-label="Рекомендации по нагрузке"><h2>По вашему журналу</h2><ul>${items}${lightNote}</ul></section>`;
}
/* облегчённый режим влияет на дозировку в одиночном режиме */
function applyLight(rx, ex) {
  if (!AR.light || S.mode === 'program') return rx;
  if (rx.static) { rx.series = Math.max(1, rx.series - 1); rx.sets = rx.series * 3; }
  else if (!rx.circ) rx.sets = Math.max(2, Math.ceil(rx.sets * 0.6));
  rx.light = true;
  return rx;
}
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.arDismiss) { AR.dismissed[t.dataset.arDismiss] = true; arSave(); renderPlan(); return; }
  if (t.dataset.arSwap) {
    const it = plan.items.find(x => x.ex.id === t.dataset.arSwap); if (!it) return;
    const btn = document.querySelector(`.card[data-ex="${it.ex.id}"] [data-swap]`); if (btn) btn.click();
    return;
  }
  if (t.dataset.arDeload) { S.week = 4; AR.dismissed['fatigue:' + todayKey().slice(0, 7)] = true; arSave(); saveSettings(); renderPlan(); return; }
  if (t.dataset.arLight) { AR.light = !AR.light; if (AR.light) AR.dismissed['fatigue:' + todayKey().slice(0, 7)] = true; arSave(); renderPlan(); return; }
});
