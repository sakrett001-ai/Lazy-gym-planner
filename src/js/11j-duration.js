/* ===================== ВРЕМЯ НА ТРЕНИРОВКУ =====================
   S.dur — сколько времени у человека на тренировку: 'short' (20–30 мин), 'mid' (около 45), 'long' (час и больше) или
   null — не задано: тогда число упражнений — из «Упражнений» (S.count), как раньше (сохранённые настройки прежних версий
   поля не знают и работают по-старому). Время задано — генератор сам подбирает число упражнений под коридор времени,
   а если и трёх упражнений слишком много (сила: 5 подходов, отдых по 3 минуты) — убирает подходы; если и восьми мало —
   добавляет подходы (в круговой — круги, в статодинамике — серии).
   Порядок уступок: сначала число упражнений при обычной дозировке, затем подходы. Отдых под время не подгоняется (4.121,
   Игорь 1): он задан целью и ролью упражнения (GOALS в 11-planner.js — основные многосуставные с тяжёлым весом дольше,
   вспомогательные и прицельные короче; ACSM 2009). Было: под короткую тренировку отдых сжимался на пятую часть, под длинную —
   растягивался на четверть (новичку — в полтора раза), и у вспомогательных в «Силе» выходило 2,5 мин, у новичка — 4,5 мин
   у основных. При нехватке времени меньше упражнений, а в коротких тренировках — больше базовых (Iversen et al., «No Time to
   Lift?», Sports Med 2021; 51(10):2079–2095).
   Время — та же оценка, что «время ≈N мин» в шапке плана: подходы, отдых и переходы, без разминки и заминки.
   Подбор идёт по обычной неделе: в разгрузочную неделю, при «Облегчить тренировку» и для восстанавливающихся мышц
   тренировка та же, но короче; в неделях нагрузки и пика (+1 подход в базовых) — немного длиннее. Упражнения от недели
   к неделе не меняются: по ним идёт прогрессия. Проверка — tools/duration.test.js. */
const DURATIONS = {
  short:{name:'20–30', hint:'мин', lo:20, hi:30, target:25, say:'20–30 мин'},
  mid:{name:'45', hint:'мин', lo:40, hi:50, target:45, say:'45 мин'},
  long:{name:'60+', hint:'мин', lo:60, hi:80, target:65, say:'60 мин и больше'}
};
/* без прототипа: время «constructor» из копии — неизвестное (4.118, Ксения 4; 11-planner.js) */
Object.setPrototypeOf(DURATIONS, null);
const DOSE_MIN_SETS = 2, DOSE_MAX_SETS = 6, DOSE_MAX_ROUNDS = 6, DOSE_MAX_SERIES = 4, DOSE_COUNTS = [3, 4, 5, 6, 7, 8, 9, 10];
/* новичку — не больше 8 упражнений: за одну тренировку не больше новых названий, остальное время добирается подходами
   (решение владельца 14.11.2026: «Рельеф» на 45 минут давал новичку 10 упражнений по 2 подхода) */
const DOSE_BEG_MAX = 8;
/* С 4.115 — и тем, кто уже тренируется: подбор по времени не больше 8 упражнений (Игорь 3, 10: «Верх» из 9–10 упражнений по 2
   подхода, пять из них на руки). Время добирается подходами (до потолка упражнения, EX_TOP в 11-planner.js), а не девятым и
   десятым упражнением по два подхода; не хватает — под планом сказано почему (durationWarn). Своё число «Упражнений» (до 10)
   — как раньше. Число наше, то же, что у новичка */
const doseCounts = () => DOSE_COUNTS.filter(c => c <= DOSE_BEG_MAX);
/* уступки по порядку: короче — на подход, два, три меньше; длиннее — на подход, два больше. Новичку — не больше одного
   подхода сверх обычного (в круговой — двух кругов): объём растёт постепенно, лишнее время — на разминку и заминку (под планом
   сказано, durationWarn: 'beg'). Отдыха в уступках нет (см. выше) */
const DOSE_LESS = [{s:-1}, {s:-2}, {s:-3}];
function doseMore() {
  const n = (S.level === 'beg' ? 1 : 2) + (S.format === 'circuit' ? 1 : 0);
  return [1, 2, 3].slice(0, n).map(s => ({s}));
}
function ensureDur(s) { if (!DURATIONS[s.dur]) s.dur = null; return s.dur; }
ensureDur(S);
/* время учитывается в собранной тренировке и неделе; в своём плане упражнения и подходы задал человек */
function durationOf() { return S.mode !== 'custom' && DURATIONS[S.dur] ? DURATIONS[S.dur] : null; }
/* подходы с уступкой: не меньше двух (и не больше, чем было, если было меньше), не больше шести; отдых — как был */
/* 4.122 (решение владельца по ревью 4.121): новичку подбор по времени прибавлял подходы до пяти на упражнение (обычные четыре у
   тяжёлой базы «Силы» и подход сверху; в круговой — пять кругов). ACSM, Ratamess et al., MSSE 2009; 41(3):687–708, с. 691
   (читал текст, категория доказательности A): «It is recommended that one to three sets per exercise be used by novice individuals
   initially». Решение владельца — «ограничить прибавку 3–4 подходами»: прибавка новичку — не выше четырёх подходов (кругов) на
   упражнение; где обычных уже четыре (тяжёлая база «Силы»), прибавки нет. Пятый подход новичку больше не прибавляется ни в
   классике, ни в суперсетах, ни кругом в круговой. Лишнее время — упражнением больше (до восьми, DOSE_BEG_MAX) или честной
   строкой под планом «Новичку больше подходов не прибавляем: тренировка ≈N мин» (durationWarn: 'beg') */
const BEG_DOSE_TOP = 4;
const doseTop = (n, dose) => dose && dose.s > 0 && S.level === 'beg' ? Math.max(n, BEG_DOSE_TOP) : Infinity;
/* круги круговой с уступкой по времени: не меньше двух и не больше шести; новичку прибавка — до четырёх кругов (BEG_DOSE_TOP) */
function doseRounds(r, dose) { return dose && dose.s ? Math.max(Math.min(2, r), Math.min(DOSE_MAX_ROUNDS, doseTop(r, dose), r + dose.s)) : r; }
function applyDose(rx, dose) {
  if (!dose || !dose.s) return rx;
  if (rx.static) {
    const series = Math.max(Math.min(1, rx.series), Math.min(DOSE_MAX_SERIES, rx.series + dose.s));
    return {...rx, series, sets:series * STATIC.perSeries};
  }
  /* у тяжёлой базы — не выше потолка таблицы Прилепина (setsMax), у всех — не выше потолка упражнения (setsTop, 11-planner.js:
     пять подходов многосуставного, четыре прицельного); новичку прибавка — до четырёх (BEG_DOSE_TOP) */
  return {...rx, sets:Math.max(Math.min(DOSE_MIN_SETS, rx.sets), Math.min(DOSE_MAX_SETS, rx.setsMax || DOSE_MAX_SETS, rx.setsTop || DOSE_MAX_SETS, doseTop(rx.sets, dose), rx.sets + dose.s))};
}

/* Тренировка с учётом времени. Не задано, свой план или число упражнений передано явно — как раньше. */
function buildPlan(ctx = {}) {
  const D0 = durationOf();
  if (!D0 || ctx.count) return buildPlanAt(ctx);
  /* 4.128: верх времени дня — ровные дни недели новичка и «Бережно» (ctx.ceil, buildProgram в 11-planner.js): коридор подбора
     сдвигается под него, а «уложились ли» — по заданному человеком времени */
  const D = ctx.ceil && ctx.ceil < D0.hi ? {...D0, hi:ctx.ceil, lo:Math.min(D0.lo, ctx.ceil - EVEN_MIN), target:Math.min(D0.target, ctx.ceil - EVEN_MIN / 2)} : D0;
  const fit = fitDuration(ctx, D);
  if (!fit) return buildPlanAt(ctx);
  const p = buildPlanAt({...ctx, count:fit.c, dose:fit.dose});
  /* «Подобрано N из M» не к месту: число упражнений выбрал подбор, а не человек */
  if (p.items) { p.count = p.items.length; p.fit = {dur:S.dur, lo:D0.lo, hi:D0.hi, ceil:D !== D0 ? D.hi : null, est:fit.m, ok:fit.m >= D0.lo && fit.m <= D0.hi, dose:fit.dose, why:(D !== D0 && fit.m < D0.lo ? 'evenDays' : fit.why) || null, alt:fit.alt ?? null, held:!!fit.held}; }
  return p;
}
/* Новичку неделя не выходит за шкалу 4–12 подходов на группу (volScale): при 4–5 тренировках по 45–60 мин подходов
   набирается больше, чем нужно новичку (ACSM, Garber et al., MSSE 2011; 43(7):1334–1359 — 2–4 подхода на группу 2–3 раза
   в неделю). buildProgram передаёт ctx.vol.cap — сколько подходов может быть у группы после этого дня (её доля верхней
   границы недели); из вариантов «число упражнений × подходы» берутся только те, что в неё укладываются. Не дотянули до
   коридора времени — под планом сказано почему (durationWarn: 'begvol'), как и для «60+». */
function volOver(p, vol) {
  if (!vol || !vol.cap) return 0;
  let o = 0; for (const [g, c] of Object.entries(vol.cap)) o += Math.max(0, (vol.have[g] || 0) + (p.gvolBase[g] || 0) - c);
  return o;
}
/* перебор: число упражнений при обычной дозировке; не вышло — с уступками. Из попавших в коридор — ближе к середине,
   при равенстве — больше упражнений; не попал никто — ближайший к коридору. С потолком объёма недели (новичок) —
   только варианты в его пределах: в коридоре — как обычно, иначе самый длинный из них */
function fitDuration(ctx, D) {
  const all = [], capped = !!(ctx.vol && ctx.vol.cap), baseN = new Map(), baseM = new Map();
  let lostStations = false, begHeld = false;
  const run = dose => {
    const got = [];
    for (const c of doseCounts()) {
      /* подбор по времени — без замен и своего порядка: «Заменить» меняет одно упражнение, а не число упражнений и подходы
         всего плана (было: замена приседа на гоблет в «Сила · 60+» перестроила план из 5 упражнений в 6, Игорь 12) */
      const p = buildPlanAt({...ctx, swaps:{}, order:null, count:c, dose, fitBase:true});
      if (!p.items) return null;
      /* упражнений меньше, чем просили (всё доступное уже в плане), — та же тренировка, что при меньшем числе */
      /* закрывает ли вариант виды движения, которые день должен закрыть (квота недели, 11-planner.js: KINDS) */
      /* второй раз вида за неделю (ctx.again, 11-planner.js: TWICE_KINDS) — другим упражнением, не тем, что в прошлых днях */
      /* 4.128: главное движение «Силы» по расписанию (ctx.mains.on) — то же упражнение, что в прошлый раз (присед и жим лёжа дважды) */
      const fresh = (k, ex) => !(ctx.again && ctx.again.has(k) && ctx.avoid && ctx.avoid.has(ex.id)) || !!(ctx.mains && ctx.mains.on.has(ex));
      const has = k => !KIND_TEST[k] || !p.pool.some(KIND_TEST[k]) || p.items.some(it => KIND_TEST[k](it.ex) && fresh(k, it.ex));
      /* 2 — все виды дня, 1 — все обязательные (необязательные — ctx.soft: второй раз вида или первый, у которого впереди свой
         день), 0 — нет обязательного */
      const needs = ctx.need || [], soft = k => !!(ctx.soft && ctx.soft.has(k));
      const needOk = needs.every(has) ? 2 : needs.filter(k => !soft(k)).every(has) ? 1 : 0;
      /* mm — меньше всего подходов у главного многосуставного дня (mainCompounds, 11-planner.js); у тяжёлой базы «Силы» в первую
         неделю цикла — на подход меньше (таблица Прилепина, setsMax) */
      const mains = mainCompounds(p.items.map(it => it.ex)), mm = Math.min(99, ...p.items.filter(it => mains.has(it.ex)).map(it => it.rx.sets - (it.rx.setsMax ? 1 : 0)));
      const r = {c, dose, m:p.minutes, n:p.items.length, t:p.totalSets, mm, over:capped ? volOver(p, ctx.vol) : 0, cap:p.capped || p.trimmed, wk:p.weekFull, needOk};
      if (!dose.s) { baseN.set(c, r.n); baseM.set(c, r.m); }
      /* прибавку новичку не дал потолок четырёх подходов (BEG_DOSE_TOP): тот же вариант не длиннее, чем без прибавки */
      else if (dose.s > 0 && S.level === 'beg' && baseM.has(c) && r.m <= baseM.get(c)) begHeld = true;
      /* круговая: лишний круг не ценой станций — при потолке подходов за тренировку (sessionCap, 11-planner.js) каждый круг
         добавляет подход всем группам, и вместо круга из четырёх станций выходили две станции по шесть кругов */
      if (S.format === 'circuit' && dose.s > 0 && r.n < (baseN.get(c) ?? 0)) { lostStations = true; if (p.items.length < c) break; continue; }
      all.push(r); got.push(r);
      if (p.items.length < c) break;
    }
    return got;
  };
  const inside = r => r.m >= D.lo && r.m <= D.hi && !(r.over > 0.2);
  /* вариант, который закрывает виды движения дня, — раньше остальных (было: «Верх Б» из 8 упражнений без жима над головой, хотя
     при 6 он был: при большем числе упражнений жим уступал балансу жимов и тяг) */
  const best = list => list.filter(inside).sort((a, b) => (b.needOk - a.needOk) || Math.abs(a.m - D.target) - Math.abs(b.m - D.target) || b.n - a.n)[0] || null;
  const first = run({s:0});
  if (!first) return null;
  /* в коридоре, но без вида движения дня — запасной: сначала ищем с уступками тот, что закрывает (needOk) */
  /* обязательное есть при обычной дозировке — берём: ради необязательного (ctx.soft) подходов не убавляем */
  let hit = best(first), spare = hit && !hit.needOk ? hit : null;
  /* 4.121 (Майк 7: «Опытный · 45 мин» давал меньше, чем «Уже тренируюсь · 45 мин» — 3 упражнения и 15 подходов за 41 мин против
     4 и 16 за 45): у опытного в многосуставных на подход больше, и шаг между вариантами крупнее. Попал в коридор далеко от
     середины — пробуем на подход меньше (подходы «Уже тренируюсь») и берём его, если он ближе к заданному времени, подходов в нём
     не меньше, а у главных многосуставных дня — не меньше трёх */
  if (hit && hit.needOk && S.level === 'adv' && Math.abs(hit.m - D.target) >= 3) {
    const alt = best(run({s:-1}) || []);
    if (alt && alt.needOk >= hit.needOk && Math.abs(alt.m - D.target) < Math.abs(hit.m - D.target) && alt.t >= hit.t && alt.mm >= Math.min(3, hit.mm)) return alt;
  }
  if (hit && hit.needOk) return hit;
  const take = got => { const h = got && best(got); if (h && !h.needOk) spare = spare || h; return h && h.needOk ? h : null; };
  if (capped && first.some(r => r.over > 0.2)) {
    for (const dose of DOSE_LESS) if ((hit = take(run(dose)))) return hit;
    if (spare) return spare;
    const fits = all.filter(r => !(r.over > 0.2)).sort((a, b) => b.m - a.m || b.n - a.n);
    const pick = fits.find(r => r.m <= D.hi) || fits[fits.length - 1] || all.slice().sort((a, b) => a.over - b.over || a.m - b.m)[0];
    return {...pick, why:pick.m < D.lo ? 'begvol' : null};
  }
  const under = first.every(r => r.m < D.lo), over = first.every(r => r.m > D.hi);
  for (const dose of under ? doseMore() : over ? DOSE_LESS : DOSE_LESS.concat(doseMore())) if ((hit = take(run(dose)))) return hit;
  if (spare) return spare;
  /* в коридор не попал никто — ближайший к нему; дольше заданного — вдвое хуже, чем короче, и при равенстве короче (4.121: время — предел, а разминка
     и заминка в оценку не входят; без растяжки и сжатия отдыха шаг между вариантами больше — «Бережно», новичок, суперсеты,
     45 мин: 38 или 51 мин) */
  const gap = r => r.m < D.lo ? D.lo - r.m : r.m > D.hi ? 2 * (r.m - D.hi) + 0.5 : 0;
  /* с потолком объёма недели — только варианты в его пределах (если такие есть) */
  const ok = capped ? all.filter(r => !(r.over > 0.2)) : [], from = ok.length ? ok : all;
  const near = from.sort((a, b) => (b.needOk - a.needOk) || gap(a) - gap(b) || Math.abs(a.dose.s) - Math.abs(b.dose.s) || b.n - a.n)[0];
  /* почему не уложились (4.121, Игорь 10 — строка должна говорить правду): длиннее — короче не получается вовсе ('long') или
     короче выходит намного меньше коридора ('over'); короче — объём недели новичка, потолок подходов, новичку больше не
     прибавляем, кончились упражнения ('few') или следующий вариант уже длиннее коридора ('step'). alt — минуты того варианта */
  const counts = doseCounts(), most = counts[counts.length - 1], peers = from.filter(r => r.needOk >= near.needOk);
  const shorter = peers.filter(r => r.m < D.lo).sort((a, b) => b.m - a.m)[0], longer = peers.filter(r => r.m > D.hi).sort((a, b) => a.m - b.m)[0];
  const volCut = capped && near.m < D.lo && all.some(r => r.over > 0.2 && r.m > near.m);
  /* кончились упражнения: подбор дал меньше, чем просили, или уже наибольшее число упражнений */
  const ranOut = all.some(r => r.n < r.c) || near.n >= most;
  const begTop = S.level === 'beg' && (near.n >= most || near.dose.s >= 1 || begHeld);
  /* потолок подходов на группу за тренировку (sessionCap, 11-planner.js): упражнений и подходов больше не прибавляем */
  if (near.m > D.hi) return shorter ? {...near, why:'over', alt:shorter.m} : {...near, why:'long'};
  /* 4.128: упражнения есть, но каждое следующее вывело бы свою группу выше «много» за неделю (pickExercises: weekFull) — 'week' */
  return {...near, why:volCut ? 'begvol' : near.cap || lostStations || all.some(r => r.cap) ? 'cap' : begTop ? 'beg' : !ranOut && longer ? 'step' : near.wk || all.some(r => r.wk) ? 'week' : 'few', alt:longer ? longer.m : null, held:begHeld};
}
/* сколько упражнений показать в «Упражнений»: при заданном времени — сколько подобрано в открытой тренировке */
function shownCount() {
  if (!durationOf()) return S.count;
  const p = S.mode === 'program' && prog ? prog.days[S.day] && prog.days[S.day].plan : plan;
  return p && p.items ? p.items.length : S.count;
}
/* потолок подходов на группу (sessionCap): почему тренировка короче заданного времени или упражнений меньше. Фразы с {n}
   переводятся целиком (i18n/en.json) */
function capWhy(minutes) {
  if (S.format === 'static') return 'В статодинамике — одно упражнение на группу мышц: тренировка ≈{n} мин.'.replace('{n}', minutes);
  return (sessionCap() < 11 ? 'Больше подходов на эти мышцы за одну тренировку не прибавляем: тренировка ≈{n} мин. Новичку и в бережном режиме — до 6 подходов на группу за раз, остальное время — на разминку и заминку.'
    : 'Больше подходов на эти мышцы за одну тренировку не прибавляем: тренировка ≈{n} мин. Ориентир — до 11 подходов на группу за раз: дальше прибавка уже малозаметна, лучше ещё одна тренировка в неделю.').replace('{n}', minutes);
}
/* строка под планом, если время не уложилось в коридор: не хватило упражнений или короче не получается */
function durationWarn(p) {
  const f = p && p.fit; if (!f || f.ok) return '';
  const D = DURATIONS[f.dur];
  /* 4.128: ровные дни недели (EVEN_MIN, 11-planner.js) */
  if (f.why === 'evenDays') return (S.level === 'beg' ? 'Новичку больше подходов не прибавляем: тренировка ≈{n} мин, дни недели — ровные, а за неделю мышцам выходит до 12 подходов. Остальное время — на разминку, заминку и спокойную ходьбу.'
    : 'В бережном режиме больше подходов не прибавляем: тренировка ≈{n} мин, дни недели — ровные, а за неделю мышцам выходит до 12 подходов. Остальное время — на разминку, заминку и спокойную ходьбу.').replace('{n}', p.minutes);
  return f.why === 'begvol' ? (S.level === 'beg' ? `Новичку больше подходов не прибавляем: тренировка ≈${p.minutes} мин, иначе за неделю мышцам выйдет больше 12 подходов. Остальное время — на разминку, заминку и спокойную ходьбу.`
      : 'В бережном режиме больше подходов не прибавляем: тренировка ≈{n} мин, иначе за неделю мышцам выйдет больше 12 подходов. Остальное время — на разминку, заминку и спокойную ходьбу.'.replace('{n}', p.minutes))
    : f.why === 'cap' ? capWhy(p.minutes)
    : f.why === 'week' ? 'Больше подходов за неделю этим мышцам не нужно: тренировка ≈{n} мин. Остальное время — на разминку и заминку.'.replace('{n}', p.minutes)
    : f.why === 'long' ? `Короче ≈${p.minutes} мин с этой целью не получается: в каждом упражнении уже наименьшее число подходов.`
    /* 4.121: короче — только намного меньше коридора; следующий вариант — уже длиннее коридора; круги дней недели выровнены */
    : f.why === 'over' && f.alt ? 'Тренировка ≈{n} мин — дольше {hi} мин: короче выходит только ≈{m} мин.'.replace('{n}', p.minutes).replace('{hi}', D.hi).replace('{m}', f.alt)
    : f.why === 'step' && f.alt ? 'Тренировка ≈{n} мин — короче {lo} мин: с ещё одним упражнением или подходом она заняла бы ≈{m} мин, это дольше {hi} мин. Остальное время — на разминку и заминку.'.replace('{n}', p.minutes).replace('{lo}', D.lo).replace('{m}', f.alt).replace('{hi}', D.hi)
    : f.why === 'even' ? 'Во все дни недели одинаково кругов, {r}: тренировка ≈{n} мин.'.replace('{r}', f.rounds).replace('{n}', p.minutes)
    : f.why === 'beg' ? `Новичку больше подходов не прибавляем: тренировка ≈${p.minutes} мин. Остальное время — на разминку, заминку и спокойную ходьбу.`
    : `Под ${D.say} не хватает упражнений с этим оборудованием и мышцами: тренировка ≈${p.minutes} мин.`;
}
