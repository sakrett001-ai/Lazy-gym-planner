/* ===================== ПЛАНИРОВЩИК ===================== */
/* load — нагрузка в строке карточки (c — процент от максимума на 1 повтор у базовых с весом, который можно взвесить, —
   его дописывает pctText; i — начало строки у изолирующих); запас повторов к ней дописывает reserveOf (rir — запас по цели
   без цикла; null — без числа: «до последнего чистого повтора», «до сильного жжения в мышце»).
   about — пояснение цели простыми словами: под переключателем в параметрах и на шаге «Цель» первого запуска (11k-first-run.js).
   Схемы по типу упражнения (schemeOf): mod — многосуставные без тяжёлого максимума в «Силе» (в остальных целях — как
   многосуставные); ctrl — повторы для подвижности и стабилизации; ball — повторы махов гирей */
const GOALS = {
  strength:{name:'Сила', hint:'3–6 повт.', about:'Стать сильнее: тяжёлый вес, 3–6 повторов, долгий отдых.', reps:{c:'3–5', i:'8–10'}, sets:{c:5, i:3}, rest:{c:180, i:90}, tempo:'2-0-X-0',
    load:{c:'≈ 80–90%', i:''}, rir:[1, 2], rep:3, time:'20–30 с', dist:'20 м',
    circ:{rounds:4, reps:'6–8', work:20, rest:30, roundRest:180}, ss:{rest:150},
    mod:{sets:3, reps:'6–8', rest:120}, ctrl:'12–15' /* 4.128: было 5–8 (Игорь Н2; STRENGTH_LIGHT_REPS) */, ball:'6–8'},
  mass:{name:'Масса', hint:'6–12 повт.', about:'Нарастить мышцы: средний вес, 6–12 повторов.', reps:{c:'6–10', i:'10–12'}, sets:{c:4, i:3}, rest:{c:120, i:75}, tempo:'3-0-1-0',
    load:{c:'≈ 70–80%', i:''}, rir:[1, 2], rep:4, time:'30–45 с', dist:'30 м',
    circ:{rounds:3, reps:'10–12', work:30, rest:20, roundRest:120}, ss:{rest:90}, ctrl:'8–12', ball:'8–10'},
  cut:{name:'Рельеф', hint:'12–20 повт.', about:'Подтянуть тело и выносливость: лёгкий вес, 12–20 повторов, короткий отдых.', reps:{c:'12–15', i:'15–20'}, sets:{c:3, i:3}, rest:{c:60, i:40}, tempo:'2-0-1-0',
    load:{c:'≈ 55–65%', i:'до сильного жжения в мышце'}, rir:null, rep:3, time:'45–60 с', dist:'40 м',
    circ:{rounds:4, reps:'15–20', work:40, rest:15, roundRest:90}, ss:{rest:60}, ctrl:'10–15', ball:'10–15'},
  /* бережно: суставы болят или идёт восстановление (11g-gentle.js) — Garber et al., MSSE 2011, 43(7):1334–1359 (рекомендации
     для практически здоровых взрослых); нагрузка — словами, без процента от максимума на 1 повтор (load.c — как у прицельных) */
  gentle:{name:'Бережно', hint:'12–15 повт.', about:'Если болят суставы или после долгого перерыва: лёгкий вес, медленно, без прыжков и рывков. После травмы или операции — сначала к врачу.', reps:{c:'12–15', i:'12–15'}, sets:{c:2, i:2}, rest:{c:90, i:60}, tempo:'3-0-2-0',
    load:{c:'лёгкий вес: все повторы спокойно', i:'лёгкий вес: все повторы спокойно'}, rir:[3, 4], rep:5, time:'20–30 с', dist:'20 м',
    circ:{rounds:2, reps:'12–15', work:30, rest:30, roundRest:120}, ss:{rest:90}, ctrl:'8–12', ball:'8–10'}
};
/* Запас повторов (повторы в запасе) — один источник для строки нагрузки в карточке, подсказки первой записи в журнале,
   описания недели цикла и плашки «Бережно»: число нигде больше не пишется. Без цикла — по цели (GOALS.rir), новичку
   в силе и массе на повтор больше (2–3); в цикле — по неделе (WEEKS.rir), в «Бережно» не меньше 3, новичку +1.
   null — без числа: рельеф («до последнего чистого повтора») и разгрузка («не до предела»). */
function reserveOf(week, goal = S.goal, level = S.level) {
  if (week) {
    if (week.deload) return null;
    const n = (goal === 'gentle' ? Math.max(3, week.rir) : week.rir) + (level === 'beg' ? 1 : 0);
    return {lo:n, hi:n};
  }
  const r = GOALS[goal] && GOALS[goal].rir; if (!r) return null;
  const add = level === 'beg' && goal !== 'gentle' ? 1 : 0;
  return {lo:r[0] + add, hi:r[1] + add};
}
/* «1–2» или «3» */
const reserveNum = r => r.lo === r.hi ? String(r.lo) : `${r.lo}–${r.hi}`;
/* «1–2 повтора» */
const reserveReps = r => `${reserveNum(r)} ${plural(r.hi, 'повтор', 'повтора', 'повторов')}`;
/* Слова нагрузки — простые, без расшифровки внизу страницы (замечания тестеров к 4.94.0: «1ПМ», «почти до отказа»,
   «темп 2-0-1-0», «до выраженного жжения» новичку непонятны, «отказ» пугает). Числа те же, меняются только слова:
   · запас повторов — «силы ещё на 1–2 повтора» («оставляйте силы ещё на 1–2 повтора»);
   · «почти до отказа» — «до последнего чистого повтора», «без отказа» — «не до предела»;
   · процент от 1ПМ — «от максимума на 1 повтор» (1ПМ назван в расшифровке LEGEND под планом);
   · темп — tempoWords: «усилие 1 с, возврат 3 с», запись числами — в подсказке строки и в поле «Темп» своего плана.
   Фразы с {n} переводятся целиком (i18n/en.json): в английском число стоит в другом месте фразы. */
/* «силы ещё на 1–2 повтора» */
const reserveText = r => 'силы ещё на {n}'.replace('{n}', reserveReps(r));
/* «оставляйте силы ещё на 1–2 повтора» — строка нагрузки и описание пиковой недели */
const reserveDo = r => 'оставляйте силы ещё на {n}'.replace('{n}', reserveReps(r));
const NEAR_LIMIT = 'до последнего чистого повтора', NOT_LIMIT = 'не до предела';
/* «≈ 70–80% от максимума на 1 повтор» */
const pctText = p => '{p} от максимума на 1 повтор'.replace('{p}', p);
/* Процент от максимума на 1 повтор — по самим повторам и запасу, той же формулой Эпли, что расчётный максимум в журнале
   (e1rm, 13-log.js): подход «N повторов и ещё R в запасе» — это N + R повторов до предела, вес ≈ максимум / (1 + (N + R) / 30).
   Было: проценты задавались отдельно от повторов и спорили с ними — неделя «Вход» в «Силе»: 3–5 повторов с запасом 3 — это
   6–8 повторов до предела, ≈79–83%, а писалось 75–80% (Руслан 14); «Сила» в круговой — 6–8 повторов с запасом 1–2 при
   «≈80–90%», на деле ≈75–81% (Игорь 9). «До последнего чистого повтора» — запас 0–1. Разгрузка — на 10–15% ниже первой
   недели цикла (WEEKS[3].note; DELOAD_PCT). */
const epleyPct = n => 100 / (1 + n / 30);
function repRange(r) {
  const s = String(r);
  /* пирамида своего плана «8/5/3/1» — от меньшего до большего */
  if (s.includes('/')) { const l = s.split('/').map(Number).filter(v => v > 0); if (l.length) return [Math.min(...l), Math.max(...l)]; }
  const m = s.match(/(\d+)\D+(\d+)/); if (m) return [+m[1], +m[2]]; const n = parseInt(s, 10) || 0; return [n, n];
}
/* [нижний, верхний] процент: больше повторов и запаса — меньше процент */
function pctNums(reps, rir) { const [lo, hi] = repRange(reps), r = rir || {lo:0, hi:1}; return [Math.round(epleyPct(hi + r.hi)), Math.round(epleyPct(lo + r.lo))]; }
const pctStr = ([a, b]) => a === b ? `≈ ${a}%` : `≈ ${a}–${b}%`;
const DELOAD_PCT = [0.85, 0.9];
/* Таблица Прилепина — пересказ: Hristov H., «Prilepin's chart», 2005 (elitefts.com): таблица составлена по дневникам
   тренировок тяжелоатлетов; первоисточник (А. С. Прилепин, 1970-е) не нашёл. При 70–79% от максимума — 3–6 повторов
   в подходе и 12–24 за упражнение, при 80–89% — 2–4 и 10–20, от 90% — 1–2 и 4–10. У тяжёлой базы подходов столько, чтобы
   верхняя граница повторов × подходы не выходила за верх зоны (было: «Сила», опытный — три жима по 6×3–5 при 80–90%,
   до 30 повторов в каждом, Игорь 5). Таблица — о подходах до 6 повторов: у «Массы» (6–10 повторов) не применяется. */
const PRILEPIN = [{from:90, max:10}, {from:80, max:20}, {from:70, max:24}];
function prilepinSets(reps, pct) {
  const hi = repRange(reps)[1]; if (!hi || hi > 6) return null;
  const z = PRILEPIN.find(z => (pct[0] + pct[1]) / 2 >= z.from);
  return z ? Math.max(1, Math.floor(z.max / hi)) : null;
}
/* тяжёлое упражнение тренировки — при 80% от максимума и выше (середина диапазона) */
const HEAVY_PCT = 80;
/* «3-0-1-0» (опускание – пауза – подъём – пауза, секунды; X — быстро) → «усилие 1 с, возврат 3 с». Усилие — подъём
   веса (или тяга, жим), возврат — опускание: так верно для любого упражнения, и для тяги сверху тоже. Паузы — если не 0 */
function tempoWords(code) {
  const p = String(code || '').toUpperCase().split('-');
  if (p.length !== 4) return String(code || '');
  const [ecc, low, con, high] = p, sec = (f, v) => f.replace('{t}', v), pause = v => v !== 'X' && +v > 0 ? sec('пауза {t} с', +v) : '';
  return [con === 'X' ? 'быстрое усилие' : sec('усилие {t} с', +con), pause(high), ecc === 'X' ? 'быстрый возврат' : sec('возврат {t} с', +ecc), pause(low)].filter(Boolean).join(', ');
}
const FORMATS = {classic:{name:'Классика', hint:'по подходам'}, superset:{name:'Суперсеты', hint:'пары без отдыха'}, circuit:{name:'Круговая', hint:'круги подряд'},
  static:{name:'Статодинамика', hint:'без расслабления'}};
/* ask и about — вопрос «Ваш опыт» первого запуска (11k-first-run.js): там уровень называется словами человека */
const LEVELS = {beg:{name:'Новичок', ask:'Новичок', about:'Только начинаю или после долгого перерыва'},
  mid:{name:'Уже тренируюсь', ask:'Уже тренируюсь', about:'Занимаюсь регулярно, знаю основные упражнения'},
  adv:{name:'Опытный', ask:'Опытный', about:'Тренируюсь больше года, уверенная техника'}};
const GROUP_W = {chest:1.3, back:1.5, shoulders:1, biceps:0.8, triceps:0.8, forearms:0.5, abs:0.8, glutes:1, quads:1.3, adductors:0.3, hams:1, calves:0.6, cardio:0.9};
const GROUP_ORDER = {quads:0, glutes:0, hams:1, adductors:1, back:2, chest:3, shoulders:4, triceps:5, biceps:5, forearms:6, calves:7, cardio:7.5, abs:8};
const REGION = {quads:'low', glutes:'low', hams:'low', adductors:'low', calves:'low', chest:'push', shoulders:'push', triceps:'push', back:'pull', biceps:'pull', forearms:'pull', abs:'core', cardio:'cardio'};
const ANTAGONIST = {chest:'back', back:'chest', biceps:'triceps', triceps:'biceps', quads:'hams', hams:'quads', shoulders:'back', glutes:'abs', abs:'glutes'};
const PATTERN = {};
[['squat', 'squat goblet airsquat smithsquat legpress legpresshigh legpresslow'], ['hinge', 'deadlift rdl kbswing hyper goodmorning sllift nordic'],
 ['hpush', 'pushup bbbench dbbench dip diamond closegrip wallpush inclinepush kneepush widepush archer'], ['ipush', 'dbincline smithincline inclinebb'], ['dpush', 'declinebb declinepush'],
 ['fly', 'dbfly cablefly pecdeck'], ['pullover', 'pullover straightpull'], ['vpull', 'pullup chinup latpull latpullv latpulluh'], ['hrow', 'bbrow dbrow dbrowst cablerow cablerowwide bandrow invrow towelrow tablerow'],
 ['vpush', 'dbpress ohp pikepush arnold declinepike'], ['raise', 'latraise bandlatraise cablelat'], ['rear', 'facepull bandfacepull reversefly ytw reversesnow superman'],
 ['curl', 'bbcurl dbcurl hammer cablecurl ropecurl bandcurl preacher inclinecurl concentration towelcurl'], ['ext', 'skull pushdown ropepushdown bandpushdown ohext benchdip kickback chairdip'],
 ['lunge', 'lunge bulgarian stepup revlunge sidelunge pistolbox'], ['bridge', 'hipthrust bridge glutekick glutebridge1'], ['flex', 'crunch cablecrunch lyinglegraise legraise declinecrunch captainraise hangknee bicycle'],
 ['hold', 'plank sideplank rollout hollow plankup deadbug birddog wallsit'], ['side', 'sidebend'], ['calf', 'calfraise lpcalf calf1'], ['grip', 'farmer hang wristcurl'],
 ['jump', 'jumpingjack jumpsquat'], ['burpee', 'burpee thruster'], ['climb', 'mountain'],
 /* тренажёры и кардио (04b) */
 ['squat', 'hacksquat'], ['hpush', 'chestpressm smithbench assistdip'], ['fly', 'cablelowfly'], ['hrow', 'leverrowm tbarrow chestrowdb'], ['vpull', 'assistpull'], ['vpush', 'shoulderpressm smithohp'],
 ['ext', 'cableohext'], ['side', 'cablewood'], ['hinge', 'pullthrough'], ['bridge', 'cablekickback'], ['abduct', 'abduction'], ['adduct', 'adduction cableadduct copenhagen copenhagenknee'], ['calf', 'seatedcalf standcalf'],
 ['run', 'treadmill stairs'], ['ride', 'bike elliptical'], ['row', 'rower'],
 /* прицельно на манжету: вращение плеча наружу */
 ['extrot', 'cableextrot bandextrot'],
 /* дома с эспандером: двойники тяги верхнего блока, сведения и отведения ног, мостика, жима лёжа и кроссовера */
 ['vpull', 'bandlatpull'], ['adduct', 'bandadduct'], ['abduct', 'bandabduct'], ['bridge', 'bandbridge'], ['hpush', 'bandfloorpress'], ['fly', 'bandfly'],
 /* гиря */
 ['hinge', 'kbdeadlift kbswing1 kbclean kbsnatch kbsllift'], ['side', 'kbwindmill kbtgu'], ['raise', 'kbhalo'], ['vpush', 'kbpress'], ['squat', 'kbfrontsquat'], ['hrow', 'kbrow'], ['hpush', 'kbfloorpress']].forEach(([p, ids]) => ids.split(' ').forEach(id => PATTERN[id] = p));
/* желательность упражнения при равных условиях: вспомогательные и упрощённые варианты ниже */
const EX_W = {wallpush:0.5, kneepush:0.7, inclinepush:0.8, towelcurl:0.6, towelrow:0.75, tablerow:0.8, chairdip:0.75, wallsit:0.7, superman:0.8, bicycle:0.9, deadbug:0.85, birddog:0.85, sidelunge:0.85, revlunge:0.9, calf1:0.9, sidebend:0.8, concentration:0.85, kickback:0.85, declinepush:0.9, goodmorning:0.8, jumpingjack:0.9, hangknee:0.95, shrug:0.55, hyper:0.75, frontraise:0.75, wristcurl:0.6, hang:0.65, farmer:0.8, lpcalf:0.9, pikepush:0.8, benchdip:0.85, bandlatraise:0.9,
  bridge:0.85, airsquat:0.8, lyinglegraise:0.9, sideplank:0.9, stepup:0.9, smithsquat:0.85, smithincline:0.9, diamond:0.85, bandcurl:0.9, bandpushdown:0.9, bandrow:0.95,
  /* прицельные на приводящие и манжету — вспомогательные: в обычный план попадают реже, с акцентом из атласа — в первую очередь */
  cableadduct:0.9, copenhagen:0.85, copenhagenknee:0.8, cableextrot:0.8, bandextrot:0.75,
  /* гиря: баллистика и односторонние варианты — после базовых движений со штангой и гантелями */
  kbdeadlift:0.9, kbswing1:0.85, kbclean:0.8, kbpress:0.9, kbfrontsquat:0.85, kbrow:0.9, kbfloorpress:0.8, kbsnatch:0.75, kbsllift:0.85, kbwindmill:0.7, kbhalo:0.6, kbtgu:0.6,
  /* дома с эспандером: тяга сверху — почти как тяга сверху на блоке, прицельные на бёдра — вспомогательные */
  bandlatpull:0.9, bandadduct:0.85, bandbridge:0.9, bandabduct:0.8, bandlegext:0.85, bandfloorpress:0.9, bandfly:0.9,
  /* сисси-присед: прицельно на разгибатели колена, без снаряда — вспомогательное */
  sissysquat:0.8};
const EXI = Object.fromEntries(EX.map(e => [e.id, e]));
const EQN = Object.fromEntries(EQUIP.map(e => [e.id, e.name]));
const GN = Object.fromEntries(GROUPS.map(g => [g.id, g.name]));

/* ---------- генератор как у тренера (отчёт тестеров 4.94.0: Марина п. 11–16, Дмитрий, Alex п. 25) ---------- */
/* Жимы и тяги — горизонтальные и вертикальные. В тренировке, где есть и спина, и грудь или плечи, подходов на тяги
   не меньше, чем на жимы (было: «4 жима, 16 подходов, против 2 тяг, 8», приложение само писало «жимов заметно больше»).
   Основание — правило методики: баланс мышц-антагонистов при выборе упражнений и чередование жимов и тяг — NSCA, Haff &
   Triplett, Essentials of Strength Training and Conditioning, 4-е изд., 2016, гл. 17. Исследования именно о том, что
   жимов больше, чем тяг, — причина боли в плече, не нашёл (11.2026). Близкое — обзор Kolber M.J. et al., J Strength Cond
   Res 2010; 24(6):1696–1704: у тех, кто тренируется с отягощениями, программы перегружены крупными мышцами (грудные,
   дельты, верх трапеций), а вращатели плеча и мышцы лопатки забыты; найден перекос «дельты — наружные вращатели» и «верх —
   низ трапеции» (с. 1698). Перекос «жимы — тяги» в обзоре так не называется. */
const PUSH_P = new Set(['hpush', 'ipush', 'dpush', 'vpush']), PULL_P = new Set(['hrow', 'vpull']);
const sideOf = ex => PUSH_P.has(PATTERN[ex.id]) ? 'push' : PULL_P.has(PATTERN[ex.id]) ? 'pull' : null;
/* Тяжёлая база с нагрузкой на позвоночник: присед со штангой, в Смите и в гакк-машине, становая и румынская тяги,
   наклоны со штангой, тяга штанги и Т-грифа в наклоне. В одной тренировке — не больше двух (новичку и в «Бережно» —
   одна), из них не больше одной тяги с пола или наклона (было: «присед, становая и тяга в наклоне по 5×3–5 в одной
   тренировке, ≈102 мин»). Основания: это «структурные» упражнения, они нагружают позвоночник и требуют свежих
   разгибателей спины (NSCA Essentials, 2016, гл. 17: структурные упражнения — первыми, на свежую голову); утомление
   разгибателей спины снижает их защитную роль (McGill S., Low Back Disorders, 3-е изд., Human Kinetics, 2016); в
   программах для новичков второе такое упражнение дня — одним-двумя подходами (Rippetoe M., Starting Strength, 3-е изд.,
   2011: присед 3×5 и становая 1×5). */
const HEAVY_SPINE = new Set(['squat', 'smithsquat', 'hacksquat', 'deadlift', 'rdl', 'goodmorning', 'bbrow', 'tbarrow']);
const spineCap = () => S.level === 'beg' || S.goal === 'gentle' ? 1 : 2;
/* можно ли взвесить снаряд: свободные веса, тренажёры, блок, машина Смита (а не лента, турник, скамья, гравитрон) */
const WEIGHABLE = new Set(['db', 'bb', 'kb', 'cable', 'smith']);
const MACH_EQ = new Set(EQUIP.filter(e => e.cat === 'mach').map(e => e.id));
const weighId = id => id !== 'gravitron' && (WEIGHABLE.has(id) || MACH_EQ.has(id));
/* Схема подходов по типу упражнения (было: гало с гирей и обратные отжимания 6×3–5 «≈80–90% от максимума», ролик для
   пресса 5×3–5 с быстрым усилием). Правило:
   · heavy — тяжёлая база: многосуставное, обеими руками или ногами, со штангой, гантелями, на тренажёре, блоке или в Смите
     (обязательный снаряд взвешивается, а не только «гантели по желанию»). Только у неё процент от максимума на 1 повтор,
     и только у неё в «Силе» 3–5 повторов: тяжёлый диапазон и процент — для основных (core) упражнений, вспомогательным —
     меньшая нагрузка (NSCA Essentials, 2016, гл. 17; ACSM, Ratamess et al., MSSE 2009; 41(3):687–708 — 1–6 повторов при
     80–100% от максимума для многосуставных);
   · mod — многосуставное без тяжёлого максимума: вес тела, лента, противовес, одна рука или нога, гиря одной рукой,
     и dose:'mod' в каталоге — гоблет (вес держат руки), становая с гирей, наклоны со штангой, жим Арнольда, протяжка на
     блоке. Без процента; в «Силе» — как вспомогательное: 3×6–8, отдых 2 мин (ACSM 2009: 1–2 мин между подходами
     вспомогательных упражнений), без быстрого усилия;
   · ballistic — махи, взятие и рывок гири (dose:'ballistic'): взрывно от бёдер, без процента, подход заканчивается, пока
     скорость не упала (ACSM 2009, тренировка мощности: лёгкая и средняя нагрузка, не до отказа; Tsatsouline P.,
     Kettlebell Simple & Sinister, 2-е изд., 2019 — махи по 10 повторов в подходе);
   · ctrl — подвижность и стабилизация (dose:'ctrl'): гало, турецкий подъём, мельница, ролик для пресса, «мёртвый жук»,
     «птица-собака», Y-T-W, лодочка, копенгагенская планка, вращение плеча. Медленно и под контролем, не до предела,
     без процента и без быстрого усилия: задача — удержать положение позвоночника и плеча, а не сдвинуть вес
     (McGill S., Strength Cond J 2010; 32(3):33–46). doseReps — свои повторы при любой цели: турецкий подъём — 1–3
     на сторону, каждый повтор ≈25 с (repSec; Tsatsouline 2019 — по одному, медленно), мельница — 3–5;
   · iso — прицельные (type 'i') — как раньше; упражнения на время и дистанцию — по времени и дистанции. */
/* · ecc — уступающее движение на пределе силы: скандинавские сгибания (ECC ниже) — мало повторов при любой цели. */
function schemeOf(ex) {
  if (ex.kind) return ex.kind;
  if (ex.g === 'cardio') return 'cardio';
  if (ECC[ex.id]) return 'ecc';
  if (ex.dose) return ex.dose;
  if (ex.type !== 'c') return 'iso';
  return !ex.uni && !ex.assist && ex.eq.some(g => g.every(weighId)) ? 'heavy' : 'mod';
}
/* Новичку в подборе — ступени, с которых начинают (PROG_BEG_HARD, 10-progressions.js). Где есть веса и тренажёры,
   многосуставные без веса (вес тела, лента) уступают им (было: «зал, средний уровень: гравитрон и отжимания 4×6–10 при
   полном зале»): отжимания, тяги собственного веса, упор углом, обратные отжимания, выпады без веса — если в этом месте
   есть то же движение с весом (PATTERN); противовес гравитрона — если есть тяга сверху или жим без него (новичку
   гравитрон уместен). Подтягивания и брусья — не облегчение, они остаются.
   Нагрузку легче дозировать весом, чем вариантом упражнения: ACSM 2009 (нагрузка подбирается под диапазон повторов). */
const BAR_STAPLE = new Set(['pullup', 'chinup', 'dip']);
/* жимы лёжа, на наклонной и с обратным наклоном — одно движение для выбора «с весом или без» */
const famOf = p => p === 'ipush' || p === 'dpush' ? 'hpush' : p;
/* Подъём гантелей перед собой — не в день жимов: передняя дельта и так много работает в жиме лёжа и над головой
   (Barnett C., Kippers V., Turner P., J Strength Cond Res 1995; 9(4):222–227); для плеч — махи в стороны (Марина п. 16) */
const FRONT_RAISE = new Set(['frontraise']);
/* Шкала «мало / в норме / много» подходов на группу за неделю — по уровню (один расчёт для недели в плане и журнала):
   · новичок и «Бережно»: 4–12 — ACSM, Garber et al., MSSE 2011; 43(7):1334–1359: каждая крупная группа 2–3 раза
     в неделю по 2–4 подхода (у новичков прирост даёт и один подход);
   · уже тренируюсь и опытный: 10–20 — Schoenfeld, Ogborn, Krieger, J Sports Sci 2017; 35(11):1073–1082: прирост мышц растёт
     с числом подходов в неделю (≈0,37 % на подход — по пересказу в диссертации Heaselgrave, Univ. Birmingham 2018); различие
     групп «до 5», «5–9» и «10 и больше» статистически незначимо (Михаил Аркадьевич 16; сам текст не открывал); Baz-Valle et al., J Hum Kinet 2022; 81:199–210: у тренированных 12–20 (больше 20 для
     квадрицепса и бицепса прибавки не дало, для трицепса — дало).
   Программа на неделю сама попадает в эту шкалу (buildProgram): цель недели — 40% коридора от нижней границы
   (10–20 → 14, 4–12 → 7), выше «много» — штраф в подборе. */
function volScale(level = S.level, goal = S.goal) { return level === 'beg' || goal === 'gentle' ? {lo:4, hi:12} : {lo:10, hi:20}; }
/* Приводящие — малая группа (решение владельца 29.11.2026 по вопросу 6 плана 4.112, Игорь 6, 21): своя шкала, одно упражнение
   за тренировку, без отдельной станции в круговой. Шкала — наше число, не из исследования (по объёму именно для приводящих
   ничего не нашли): нижняя граница вдвое ниже обычной (10 → 5, новичку и в «Бережно» 4 → 2), верхняя — как у всех. Причина:
   большая приводящая работает разгибателем бедра в приседе, выпаде и наклоне — это и есть основная её работа (в счёте недели
   — половина подхода, groupShare); отдельное упражнение лишь добирает. Цель недели для неё — нижняя граница (buildProgram),
   выше «много» подходы срезаются только у упражнений на неё саму (weekTrim). Было: «Приводящие 13» наравне с квадрицепсом,
   «Приводящие 8,5 — мало», два упражнения на них новичку, отдельная станция в круговой.
   Предплечья — так же (шкала, цель, одно упражнение; станции в круговой это не касается) — сверх решения, вопрос владельцу в
   заметках 4.115: они работают в каждой тяге и сгибании, а в «жим / тяга / ноги» день «Тяга» — их единственный день, и цель
   недели целиком (14) набиралась сгибаниями запястий и прогулкой фермера — предплечьям больше, чем спине (Игорь 22). */
const SMALL_G = new Set(['adductors', 'forearms']);
function volScaleOf(g, level = S.level, goal = S.goal) { const sc = volScale(level, goal); return SMALL_G.has(g) ? {lo:sc.lo / 2, hi:sc.hi, small:true} : sc; }

function effEquip(list) { const E = new Set(list); for (const id of list) for (const x of EQUIP_IMPLIES[id] || []) E.add(x); return E; }
/* как назвать оборудование в карточке: если горизонтальная скамья «получена» из регулируемой — так и пишем */
function eqName(id) {
  if (S.equip.includes(id)) return EQN[id];
  for (const [src, list] of Object.entries(EQUIP_IMPLIES)) if (list.includes(id) && S.equip.includes(src)) return EQN[src];
  return EQN[id];
}
/* ---------- недельная программа ---------- */
const MODES = {single:{name:'Тренировку', hint:'на один день'}, program:{name:'Программу', hint:'на неделю'}, custom:{name:'Свой план', hint:'из избранного'}};
const DAY_T = {
  fa:{name:'Всё тело', g:['quads', 'chest', 'back', 'shoulders', 'biceps', 'abs']},
  fb:{name:'Всё тело', g:['hams', 'glutes', 'back', 'chest', 'triceps', 'abs']},
  fc:{name:'Всё тело', g:['quads', 'glutes', 'back', 'shoulders', 'chest', 'calves']},
  up:{name:'Верх', g:['chest', 'back', 'shoulders', 'biceps', 'triceps']},
  lo:{name:'Низ', g:['quads', 'adductors', 'hams', 'glutes', 'calves', 'abs']},
  push:{name:'Жим', g:['chest', 'shoulders', 'triceps']},
  pull:{name:'Тяга', g:['back', 'biceps', 'forearms']},
  legs:{name:'Ноги', g:['quads', 'adductors', 'hams', 'glutes', 'calves', 'abs']}
};
/* Приводящие в днях «Низ» и «Ноги» — группа дня с целью недели (решение владельца 18.11.2026 по вопросу 7 ревью 4.109):
   одно упражнение на них в день (pickExercises), потолок подходов и отметки суставов — общие. Где своего упражнения на
   приводящие нет (нет тренажёра, блока, ленты, скамьи — или всё, что есть, не подходит отметкам), они остаются попутной
   группой без оценки «мало»: программа их и не может нагрузить отдельно */
function dayTargets(tid) {
  const g = DAY_T[tid].g;
  if (!g.includes('adductors')) return g;
  const E = effEquip(programEquip() || S.equip), lvlMax = S.level === 'beg' ? 2 : 3;
  return EX.some(ex => ex.g === 'adductors' && available(ex, E) && ex.lvl <= lvlMax && fitsBody(ex)) ? g : g.filter(x => x !== 'adductors');
}
const SPLITS = {
  full:{name:'Всё тело', hint:'всё за раз', note:'Каждая тренировка нагружает всё тело, упражнения меняются от дня ко дню. Лучший вариант для новичков и при 2–3 тренировках.',
    days:{2:['fa', 'fb'], 3:['fa', 'fb', 'fc'], 4:['fa', 'fb', 'fc', 'fa']}},
  ul:{name:'Верх / низ', hint:'чередование', note:'Дни верха и низа чередуются, каждая мышца работает дважды в неделю.',
    days:{2:['up', 'lo'], 4:['up', 'lo', 'up', 'lo'], 5:['up', 'lo', 'up', 'lo', 'fa']}},
  ppl:{name:'Жим / тяга / ноги', hint:'три направления', note:'Толкающие мышцы, тянущие мышцы и ноги — в разные дни. При 5 тренировках добавляются дни верха и низа.',
    days:{3:['push', 'pull', 'legs'], 5:['push', 'pull', 'legs', 'up', 'lo']}}
};
const DEFAULT_SPLIT = {2:'full', 3:'full', 4:'ul', 5:'ppl'};
/* 4.128 (Кира Н2: «ягодицы и пресс 3 раза в неделю» — программе на неделю мышцы не задать). «Больше подходов» в параметрах недели:
   до трёх групп мышц; у каждой — своё упражнение в нескольких днях недели (до WK_GROUPS_TIMES, где эта группа есть в дне) и цель недели
   выше обычной (WK_GROUPS_AIM — доля коридора шкалы, у остальных 0,4), но не выше «много»; дни остаются ровными (buildProgram).
   Основание частоты: Schoenfeld B.J., Ogborn D., Krieger J.W., Sports Med 2016; 46:1689–1697 (аннотация, PubMed 27102172): две
   тренировки группы в неделю дают больший рост, чем одна, — «основные группы мышц — хотя бы дважды в неделю»; лучше ли три, чем две, —
   не установлено. Три раза — то, что просят (Кира); где в неделе только два дня с этой группой («верх / низ» для ягодиц) — два.
   Поле необязательное (S.wkGroups; в настройках прежних версий его нет) */
const WK_GROUPS_MAX = 3, WK_GROUPS_TIMES = 3, WK_GROUPS_AIM = 0.75;
const WK_GROUPS_NOTE = 'Выбранным мышцам — больше подходов: своё упражнение в 2–3 днях недели. До трёх групп; ничего не выбрано — обычная неделя.';
function wkGroupsOf(s = S) { return Array.isArray(s.wkGroups) ? s.wkGroups.filter(g => GN[g] && g !== 'cardio').slice(0, WK_GROUPS_MAX) : []; }
/* строка над неделей: какие мышцы с упором, и кнопка «Убрать» */
function wkGroupsHtml() {
  const w = wkGroupsOf(); if (!w.length) return '';
  return `<p class="focus-chip"><span>${'Больше подходов:'} <b>${esc(w.map(g => GN[g].toLowerCase()).join(', '))}</b></span><button type="button" data-wkg-clear="1">${'Убрать'}</button></p>`;
}
/* «Жим / тяга / ноги» на три дня: у каждой группы — одна тренировка в неделю (решение владельца по ревью 4.115, вопрос 3).
   Метаанализ Schoenfeld, Ogborn, Krieger 2016 (Sports Med 46:1689–1697; 10 исследований, равный объём; читал аннотацию):
   две тренировки мышцы в неделю дают больший рост, чем одна; основные группы авторы советуют тренировать хотя бы дважды
   в неделю. Строка — под переключателем сплита, только при этом выборе; «3» — как «При 5 тренировках» в описании сплита,
   «Всё тело» — с неразрывным пробелом, чтобы кавычки не расходились по строкам */
function splitNote(sp, days) { return SPLITS[sp].note + (sp === 'ppl' && days === 3 ? ' ' + 'При 3 тренировках каждая мышца работает раз в неделю — для роста лучше «Всё\u00a0тело».' : ''); }
const SCHEDULE = {2:[0, 3], 3:[0, 2, 4], 4:[0, 1, 3, 4], 5:[0, 1, 2, 4, 5]};
const WD = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const WD_FULL = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
/* мезоцикл: 4 недели с ростом нагрузки и разгрузкой; запас повторов в описании недели — тот же, что в строке нагрузки
   (reserveOf: цель и уровень открытого плана) */
const WEEKS = [
  /* проценты недель — по повторам и запасу недели (pctNums): у «Силы» 3–5 повторов с запасом 3, 2 и 1 — ≈79–83, 81–86
     и 83–88% (было: 75–80, 80–85, 85–90 — не по повторам, Руслан 14) */
  {name:'Вход', rir:3, add:0,
    get note() { return `Подберите рабочие веса так, чтобы в каждом подходе оставались ${reserveText(reserveOf(this))}. Записывайте вес и повторы: от них строится прогресс следующих недель.`; }},
  {name:'Нагрузка', rir:2, add:1,
    /* двойная прогрессия — простыми словами: сначала повторы до верхней границы, потом вес. Подход добавляется всем
       упражнениям на несколько мышц, кроме своей дозы (скандинавские сгибания, подвижность, махи); у тяжёлой базы «Силы»
       первая неделя на подход короче, чтобы со второй уложиться в таблицу Прилепина (prescribe) */
    get note() { return `В упражнениях на несколько мышц добавляется подход — до пяти в упражнении. Сначала доводите повторы до верхней границы, потом прибавляйте вес; ${reserveDo(reserveOf(this))}.`; }},
  {name:'Пик', rir:1, add:1,
    /* в «Бережно» — без «самой тяжёлой недели» (Игорь 18): нагрузка та же лёгкая, запас не меньше 3 (reserveOf) */
    get note() { return S.goal === 'gentle' ? `В бережном режиме нагрузка остаётся лёгкой: ${reserveDo(reserveOf(this))}, без боли. Если сон и самочувствие плохие, оставайтесь на нагрузке второй недели.`
      : `Самая тяжёлая неделя цикла: ${reserveDo(reserveOf(this))}, техника без срывов. Если сон и самочувствие плохие, оставайтесь на нагрузке второй недели.`; }},
  /* разгрузка: подходов — 60% от первой недели (deloadSets, buildPlanAt), процент — на 10–15% ниже первой недели
     (было: «на 40% меньше», а выходило от 0 до 50%, в «Бережно» — без изменений; Игорь 18) */
  {name:'Разгрузка', rir:4, deload:true,
    note:'Подходов примерно на 40% меньше, чем в первую неделю, вес на 10–15% ниже. Это восстановление перед новым циклом, а не пропуск: мышцы растут, когда успевают восстановиться.'}
];

/* Неделя цикла переключается сама (Руслан 15: «всё ещё 1 из 4 — переключается только руками»): S.weekFrom — понедельник первой
   недели цикла, каждый понедельник — следующая неделя, после разгрузки — снова «Вход». Неделю выбрали руками — счёт пойдёт от
   неё (weekPick). Настройки прежних версий (weekFrom нет) — открытая неделя считается этой. Даты — ключи 'YYYY-MM-DD'
   (todayKey, 13-log.js), без часовых поясов */
function mondayKey(key) { const [y, m, d] = key.split('-').map(Number), t = new Date(Date.UTC(y, m - 1, d)); t.setUTCDate(t.getUTCDate() - (t.getUTCDay() + 6) % 7); return t.toISOString().slice(0, 10); }
function shiftKey(key, days) { const [y, m, d] = key.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10); }
/* 4.126 (Олег, Кира Н5): неделя цикла растёт не по календарю, а по сделанным неделям — weekSync и weekPick в 11n-week-days.js
   (S.cyc); weekFrom — у настроек прежних версий, по нему неделя считается один раз при переходе */

const DEFAULTS = {goal:'mass', format:'classic', level:'mid', count:6, groups:['chest', 'back', 'shoulders'], equip:EQUIP.map(e => e.id), seed:7,
  mode:'single', days:3, split:'full', week:1, day:0, view:'plan', atlasM:'chest', focus:null, fav:[], customs:[], custom:null, gen:null, author:'', fold:null, protect:[],
  cpLast:null /* свой план, куда последним добавляли из атласа или разбора (11d-custom.js) */,
  lr:{} /* «Л/П отдельно» по упражнениям: {exId:true} (13a-sets.js) */,
  units:null /* единицы веса: 'kg' | 'lb'; null — по языку и региону браузера (13-log.js: wu) */,
  dur:null /* время на тренировку: 'short' | 'mid' | 'long' (11j-duration.js); null — число упражнений из «Упражнений» (count) */,
  weekFrom:null /* понедельник первой недели цикла 'YYYY-MM-DD' — до 4.126 неделя цикла шла по календарю (теперь S.cyc) */,
  cyc:null /* 4.126: счёт недель цикла по сделанным неделям {from, w, at, brk} (11n-week-days.js: weekSync) */,
  dayPick:null /* 4.126: день программы выбран сегодня {d, p} — сам по журналу или руками (11n-week-days.js: weekLead) */,
  groupsV:1 /* версия списка групп: 1 — с 4.109, есть группа «Приводящие» (cleanSettings) */,
  healthV:1 /* версия отметок «Здоровье»: 1 — с 4.127, есть «Диабет» (cleanSettings: dmAsk) */};
const STORE = 'podhod.settings.v1';
/* Самый первый запуск: в этом браузере ещё нет ни настроек, ни журнала, ни начатой тренировки, ни отметки «план показан»
   (11f-fold.js). Тогда вместо параметров — короткий мастер из нескольких вопросов (11k-first-run.js). Проверяется до того,
   как приложение что-либо запишет; хранилище недоступно — мастера нет. Отметка «план показан» в первый запуск
   пишется, только когда мастер пройден или пропущен: закрытая на середине вкладка откроет мастер снова. */
const FIRST_RUN = (() => {
  try { return !['podhod.settings.v1', 'podhod.log.v1', 'podhod.workout.v3', 'podhod.planSeen.v1'].some(k => localStorage.getItem(k) != null); } catch (e) { return false; }
})();
/* Настройки из хранилища или резервной копии — с проверкой типа каждого поля (Ксения 1, 9, 15): строка вместо списка мышц
   («groups»: "chest»), строка вместо «Беречь суставы», мусор в местах и планах роняли приложение («groups.map is not a function»)
   навсегда. Неверное поле — значение по умолчанию, и его имя попадает в bad (сообщение человеку). Здесь — только то, что можно
   проверить до остального кода (цели, форматы, уровни, мышцы, инвентарь, упражнения); состав планов, мест, суставов, сворачивания —
   ensureCustoms, ensurePlaces, ensureProtect, ensureFold (они вызываются при запуске и после восстановления). Неизвестные
   поля (из новых версий) остаются как есть. */
const SETTINGS_LABEL = {goal:'цель', format:'формат', level:'уровень', count:'число упражнений', groups:'мышцы', equip:'инвентарь',
  seed:'вариант подбора', mode:'что собрать', days:'тренировок в неделю', split:'сплит', week:'неделя цикла', day:'день недели',
  view:'раздел', atlasM:'мышца в атласе', focus:'акцент', fav:'избранное', customs:'свои планы', custom:'открытый свой план',
  gen:'параметры обычных планов', author:'имя автора планов', fold:'свёрнутые блоки', protect:'«Беречь суставы»', cpLast:'последний свой план',
  lr:'«Левая и правая отдельно»', units:'единицы веса', dur:'время на тренировку', weekFrom:'начало цикла', cyc:'начало цикла', dayPick:'день недели', groupsV:'мышцы', healthV:'«Здоровье»', wkGroups:'«Больше подходов»', dmAsk:'подсказка об отметке «Диабет»', places:'места', place:'место', placesV:'места', adapt:'«как в другом месте»',
  swaps:'замены упражнений', logPick:'тренировка по журналу', health:'«Здоровье»', pain:'упражнения с пометкой «больно»', medOk:'«Врач разрешил тренировки»'};
/* «Бережно» — без статодинамики (решение владельца 18.11.2026 по вопросу 3 ревью 4.109), а с 4.113 — и при отметке
   «Повышенное давление или болезни сердца» или «Боль в груди» при любой цели (Михаил Аркадьевич 2: с целью «Сила» человеку
   с давлением подбиралась статодинамика). Основание — осторожность, а не доказанный вред:
   · у людей с повышенным давлением при статическом напряжении мышц давление растёт сильнее, чем у здоровых; один из главных
     вкладов — мышечный метаборефлекс (накопление продуктов обмена в напряжённой мышце) — обзор Greaney J.L., Wenner M.M.,
     Farquhar W.B., Auton Neurosci 2015, 188:51–57 (аннотация). В статодинамике мышца не расслабляется и «горит» — это тот же
     метаборефлекс; но она не изометрия, прямых замеров у больных мы не нашли;
   · прежняя фраза «поднимает давление сильнее обычных подходов» источником не подтверждается (Михаил Аркадьевич 16): у 16
     здоровых молодых мужчин в одном упражнении — разгибании ног в тренажёре, 6 подходов по 8 повторов — при медленных
     подходах (50 % 1ПМ, 3 с вверх, 3 с вниз, без расслабления) систолическое давление за подходы было в среднем ниже, чем при
     обычных тяжёлых (80 % 1ПМ): 131,7 против 138,3 мм рт. ст. — Dora K. et al., J Physiol Sci 2021, 71:22 (текст статьи,
     перечитал в 4.119 — Михаил Аркадьевич 8: было «14», и не сказано, что упражнение одно; давление мерили ртутным
     манометром в каждом подходе, а не непрерывно; главная тема работы — внимание и торможение после нагрузки, давление —
     попутный замер).
   Поэтому человеку — без сравнения с обычными подходами. В выборе формата кнопка недоступна, под ней — причина (renderSetup);
   сохранённое так (настройки, копия, свой план, файл плана) — формат «Классика», и один раз об этом сказано под планом
   (S.fmtNote, warnHtml; снимается первым же действием — regen). */
const GENTLE_NO_STATIC = 'Статодинамики нет в бережном режиме и при отмеченном давлении, болезнях сердца или боли в груди: в ней мышца долго напряжена без расслабления, а при повышенном давлении от такого напряжения давление растёт сильнее, чем у здоровых.';
const GENTLE_STATIC_FIXED = 'Формат заменён на «Классику»: статодинамики нет в бережном режиме и при отмеченном давлении, болезнях сердца или боли в груди — в ней мышца долго напряжена без расслабления.';
/* Статодинамика: подход — 30–40 с, три подхода — одна серия, и ориентир для неё — одно упражнение на группу мышц (STATIC_ONE,
   sessionCap), а не 11 подходов: у опытного три серии по три подхода, и полоса группы с жимом и разгибанием рук выходит за 11
   (Игорь 23: «трицепс 13,5 — выше потолка 11»). Серии — по уровню (Селуянов, 11c-static.js), под полосами — почему */
const STATIC_BARS = 'В статодинамике подход короче (30–40 с) и идёт сериями по три — ориентир здесь не 11 подходов на группу, а одно упражнение на группу.';
/* отметки «Здоровье», при которых статодинамики нет при любой цели (11l-health.js) */
const HEALTH_NO_STATIC = ['heart', 'chest'];
/* статодинамика закрыта: цель «Бережно» или отметка о давлении, сердце, боли в груди */
function staticClosed(s = S) { return s.goal === 'gentle' || (Array.isArray(s.health) && s.health.some(id => HEALTH_NO_STATIC.includes(id))); }
let fmtNoteFresh = false;
function gentleNoStatic(s = S) {
  if (!staticClosed(s) || s.format !== 'static') return false;
  s.format = 'classic'; s.fmtNote = true; fmtNoteFresh = true;
  if (s === S && typeof storePlanSetting === 'function') storePlanSetting('format');
  return true;
}
/* 4.118 (Ксения 4): словари, по которым проверяются коды и значения из хранилища, копии, файла и ссылки на план, — без
   прототипа. В обычном объекте есть и унаследованные «constructor», «toString», «valueOf», «__proto__»: код упражнения
   «constructor» в ссылке считался известным упражнением (окно плана падало), такой ключ журнала в копии ронял
   «Восстановить из копии», в хранилище — запуск приложения, а цель «constructor» проходила проверку настроек. Без прототипа
   такие коды — просто неизвестные (как любой чужой код); остальные словари — 11g-gentle.js (PROTECT_BY), 11j-duration.js
   (DURATIONS). Проверка — tools/data-4118.test.js */
for (const t of [MUSCLE_NAMES, GOALS, FORMATS, LEVELS, MODES, SPLITS, EXI, EQN, GN]) Object.setPrototypeOf(t, null);
/* подпись отметок «Здоровье» для dmAsk: известные коды (KEEP_MARKS, 00a-keep.js — список совпадает с HEALTH), по алфавиту */
function healthSig(list) { return Array.isArray(list) ? [...new Set(list.filter(x => KEEP_MARKS.health.includes(x)))].sort().join(',') : ''; }
function cleanSettings(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? {...raw} : {}, bad = new Set();
  /* ключ «__proto__» из JSON — своё поле объекта; Object.assign ниже сделал бы его прототипом настроек */
  if (Object.prototype.hasOwnProperty.call(s, '__proto__')) { delete s.__proto__; bad.add('*'); }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) bad.add('*');
  const obj = v => v && typeof v === 'object' && !Array.isArray(v);
  const fix = (k, ok, def = DEFAULTS[k]) => { if (!(k in s)) return; if (!ok(s[k])) { bad.add(k); if (def === undefined) delete s[k]; else s[k] = Array.isArray(def) ? def.slice() : obj(def) ? {...def} : def; } };
  const int = (lo, hi) => v => Number.isInteger(v) && v >= lo && v <= hi;
  const ids = (k, list) => { if (!(k in s)) return; if (!Array.isArray(s[k])) { fix(k, () => false); return; }
    const ok = new Set(list), v = [...new Set(s[k].filter(x => typeof x === 'string' && ok.has(x)))]; if (v.length !== s[k].length) bad.add(k); s[k] = v; };
  const strOrNull = max => v => v === null || (typeof v === 'string' && v.length <= max);
  fix('goal', v => typeof v === 'string' && !!GOALS[v]); fix('format', v => typeof v === 'string' && !!FORMATS[v]); fix('level', v => typeof v === 'string' && !!LEVELS[v]);
  fix('count', int(3, 10)); fix('seed', v => Number.isInteger(v) && Math.abs(v) < 2 ** 31);
  fix('mode', v => typeof v === 'string' && !!MODES[v]); fix('days', int(2, 5)); fix('split', v => typeof v === 'string' && !!SPLITS[v]);
  fix('week', int(1, WEEKS.length)); fix('day', int(0, 6)); fix('view', v => ['plan', 'atlas', 'journal'].includes(v));
  fix('atlasM', v => typeof v === 'string' && v.length <= 40); fix('focus', v => v === null || (typeof v === 'string' && !!MUSCLE_NAMES[v]));
  ids('groups', GROUPS.map(g => g.id)); ids('equip', EQUIP.map(e => e.id));
  /* 4.128: мышцы с упором недели (WK_GROUPS_MAX) — поля может не быть (настройки прежних версий) */
  ids('wkGroups', GROUPS.map(g => g.id).filter(g => g !== 'cardio')); if (Array.isArray(s.wkGroups) && s.wkGroups.length > WK_GROUPS_MAX) { s.wkGroups = s.wkGroups.slice(0, WK_GROUPS_MAX); bad.add('wkGroups'); }
  /* настройки прежних версий (без groupsV): упражнения на приводящие были в группе «Квадрицепс» — выбран квадрицепс, выбраны
     и приводящие, чтобы тренировки не поменялись молча (решение владельца 15.11.2026). Так же — в резервной копии
     (restoreSettingsPlan) и в настройках другой вкладки прежней версии (settingsMerge) */
  fix('groupsV', int(0, 99));
  if (!(s.groupsV >= 1)) {
    if (Array.isArray(s.groups) && s.groups.includes('quads') && !s.groups.includes('adductors'))
      s.groups = s.groups.concat('adductors').sort((a, b) => GROUPS.findIndex(x => x.id === a) - GROUPS.findIndex(x => x.id === b));
    s.groupsV = 1;
  }
  /* 4.127 (решение координатора перед слиянием): до 4.127 строки о низком сахаре видел каждый с отметкой «Лекарства»; теперь
     они — при «Диабете». Чтобы у человека на инсулине с одной отметкой «Лекарства» они не пропали молча, в настройках прежней
     версии (без healthV) с «Лекарствами» и без «Диабета» запоминается подсказка dmAsk — отметки «Здоровье» в этот момент
     (их подпись, как у medOk). Строка в плашке — пока отметки те же (11l-health.js: dmAskOn); новые настройки и записанные
     4.127 — без неё (healthV из DEFAULTS) */
  fix('healthV', int(0, 99)); fix('dmAsk', v => typeof v === 'string' && v.length <= 200);
  if (!(s.healthV >= 1)) {
    if (Array.isArray(s.health) && s.health.includes('meds') && !s.health.includes('diabetes') && s.dmAsk === undefined) s.dmAsk = healthSig(s.health);
    s.healthV = 1;
  }
  fix('fav', Array.isArray); fix('customs', Array.isArray); fix('custom', strOrNull(40)); fix('gen', v => v === null || obj(v));
  fix('author', v => typeof v === 'string'); fix('fold', v => v === null || obj(v)); fix('protect', v => Array.isArray(v) && v.every(x => typeof x === 'string'));
  /* 4.106: ответы о здоровье и пометки «больно» (11l-health.js, 11g-gentle.js — ensureHealth, ensurePain дочищают по спискам) */
  fix('health', v => Array.isArray(v) && v.every(x => typeof x === 'string')); fix('pain', v => v === null || obj(v));
  /* 4.113: «Врач осмотрел и разрешил тренировки» — отметки «Здоровье» на момент нажатия (11l-health.js: medHold) */
  fix('medOk', v => v === null || (typeof v === 'string' && v.length <= 200));
  /* 4.113: первые вопросы пропущены — строка «Вы пропустили вопросы, поэтому план бережный» (11k-first-run.js) */
  if ('frSkipped' in s && s.frSkipped !== true) delete s.frSkipped;
  fix('cpLast', strOrNull(40)); fix('lr', obj); fix('units', v => v === null || v === 'kg' || v === 'lb'); fix('dur', strOrNull(12));
  fix('weekFrom', v => v === null || (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v)));
  /* 4.126: счёт недель цикла и выбранный сегодня день программы (11n-week-days.js) */
  fix('cyc', v => v === null || (obj(v) && /^\d{4}-\d\d-\d\d$/.test(v.from) && Number.isInteger(v.w) && v.w >= 1 && v.w <= WEEKS.length));
  fix('dayPick', v => v === null || (obj(v) && /^\d{4}-\d\d-\d\d$/.test(v.d) && typeof v.p === 'string' && v.p.length <= 80 && (v.k === undefined || Number.isInteger(v.k) || (typeof v.k === 'string' && v.k.length <= 40))));
  /* «Бережно» со статодинамикой из прежних версий — «Классика», с пометкой для сообщения (gentleNoStatic); то же в
     параметрах обычных планов (gen) */
  if ('fmtNote' in s && s.fmtNote !== true) delete s.fmtNote;
  if (staticClosed(s) && s.format === 'static') { s.format = 'classic'; s.fmtNote = true; }
  if (obj(s.gen) && staticClosed({goal:s.gen.goal, health:s.health}) && s.gen.format === 'static') { s.gen = {...s.gen, format:'classic'}; s.fmtNote = true; }
  fix('places', Array.isArray); fix('place', v => typeof v === 'string' && v.length <= 40);
  fix('placesV', v => Number.isInteger(v) && v >= 0 && v < 1000); fix('adapt', strOrNull(40));
  fix('swaps', v => obj(v) && Object.values(v).every(x => obj(x) || Array.isArray(x))); fix('logPick', v => v === null || obj(v));
  /* элементы списков, которые потом чистят ensure*: не объекты — мимо, и это отмечается */
  if (Array.isArray(s.customs) && s.customs.some(c => !obj(c) || typeof c.id !== 'string')) { s.customs = s.customs.filter(c => obj(c) && typeof c.id === 'string'); bad.add('customs'); }
  if (Array.isArray(s.fav) && s.fav.some(id => typeof id !== 'string' || !EXI[id])) { s.fav = s.fav.filter(id => typeof id === 'string' && EXI[id]); bad.add('fav'); }
  if (Array.isArray(s.places) && s.places.some(p => !obj(p) || typeof p.id !== 'string')) { s.places = s.places.filter(p => obj(p) && typeof p.id === 'string'); bad.add('places'); }
  if (Array.isArray(s.places) && !s.places.length) delete s.places;
  return {s:Object.assign({}, DEFAULTS, s), bad:[...bad]};
}
/* названия испорченных полей для сообщения: «мышцы, места» */
function settingsBadText(bad) { return [...new Set(bad.map(k => SETTINGS_LABEL[k] || 'прочие настройки'))].join(', '); }
/* Две вкладки (или приложение с экрана «Домой» и вкладка браузера): у каждой свои настройки в памяти. settingsBase — текст
   настроек в хранилище, каким эта вкладка видела его последним. Перед записью и по событию storage (18a-data-keep.js)
   поле, которое другая вкладка изменила, а эта — нет, берётся из хранилища; изменённое здесь остаётся своим.
   Вернёт список полей, взятых из хранилища. */
let settingsBase = null;
function settingsMerge(diskText = Keep.get(STORE)) {
  if (diskText == null || diskText === settingsBase) return [];
  let d = null, b = null;
  try { d = JSON.parse(diskText); } catch (e) { return []; }
  /* настроек не было, когда эта вкладка открылась (первый запуск) — основа — обычные */
  try { b = settingsBase == null ? null : JSON.parse(settingsBase); } catch (e) {}
  const theirs = cleanSettings(d).s, base = cleanSettings(b).s, took = [];
  for (const k of new Set([...Object.keys(theirs), ...Object.keys(base)])) {
    const was = JSON.stringify(base[k]), t = JSON.stringify(theirs[k]);
    if (t !== was && JSON.stringify(S[k]) === was) { if (theirs[k] === undefined) delete S[k]; else S[k] = theirs[k]; took.push(k); }
  }
  settingsBase = diskText;
  return took;
}
function loadSettings() {
  const raw = Keep.get(STORE);
  settingsBase = raw;
  if (raw == null) return Object.assign({}, DEFAULTS);
  let o = null, cut = null;
  try { o = JSON.parse(raw); } catch (e) { const r = repairJson(raw, KEEP_SETTINGS_DEPTH); if (r) { o = r.value; cut = r; } }
  const {s, bad} = cleanSettings(o);
  if (cut || bad.length) {
    /* исходное — в отложенные, до того как на его место запишется исправленное (aside — отложено в хранилище; raw — что
       лежит в памяти браузера: «Понятно» заменит его исправленным, 18a-data-keep.js: keepSettingsFix) */
    const aside = Keep.quarantine(STORE, raw, cut ? 'settings: cut' : 'settings: ' + bad.join(','));
    /* whole — это не настройки вовсе: пусто, не читается, массив или число (4.118, Ксения 8: у массива «[1,2,3]» список полей
       был пуст — «заменена обычными: .»). lost — что не прочиталось из обрезанных (settingsLost; 4.127, Ксения Н1: было
       «заменена обычными: прочие настройки», а сброшены «Беречь суставы», «Здоровье» и места) */
    const whole = !o || typeof o !== 'object' || Array.isArray(o);
    Keep.note('settings', {fields:bad.filter(k => k !== '*'), lost:cut && !whole ? settingsLost(o, cut.open) : null, whole, empty:!raw.trim(), aside, raw});
  }
  return s;
}
/* Обрезанные настройки (4.127, Ксения Н1): что из них не прочиталось. Поля в записи идут всегда в одном порядке — сначала
   DEFAULTS, потом то, что дописывают ensurePlaces, ensureHealth, ensurePain и замены (S.swaps) при каждом запуске; обрезана
   запись с конца. Значит, поле, которое пишется всегда, а в уцелевшем его нет, — потеряно с обрезанным концом (missing);
   обрезка внутри значения последнего уцелевшего поля (open — «{[», repairJson) — оно прочитано не целиком (part: места до
   обрыва, свои планы до обрыва). Поля, которые пишутся не всегда («Врач разрешил тренировки», «Вы пропустили вопросы»), не
   называем: были ли они, не узнать. Поле DEFAULTS, которого нет, но оно стоит в DEFAULTS раньше последнего уцелевшего, —
   не потеряно, а не было в записи вовсе: её сделала прежняя версия, где его ещё не было (cyc, dayPick — с 4.126). */
const SETTINGS_ALWAYS = () => Object.keys(DEFAULTS).concat('places', 'place', 'placesV', 'health', 'pain', 'swaps');
function settingsLost(o, open) {
  const keys = Object.keys(o), last = keys[keys.length - 1], D = Object.keys(DEFAULTS), at = D.indexOf(last);
  const after = k => !D.includes(k) || (at >= 0 && D.indexOf(k) > at);
  return {missing:SETTINGS_ALWAYS().filter(k => !Object.prototype.hasOwnProperty.call(o, k) && after(k)), part:typeof open === 'string' && open.length > 1 && last ? last : null};
}
/* запись поверх того, что в хранилище сейчас: поля, изменённые здесь, — отсюда, остальные — из хранилища (settingsMerge) */
function saveSettings() {
  if (settingsMerge().includes('swaps')) try { swaps = S.swaps && typeof S.swaps === 'object' && !Array.isArray(S.swaps) ? S.swaps : (S.swaps = {}); } catch (e) {}
  const text = JSON.stringify(S);
  if (Keep.set(STORE, text)) settingsBase = text;
}

const S = loadSettings();
/* замены и порядок упражнений (кнопки «Заменить» и ↑ ↓) хранятся с настройками: после перезапуска приложения
   план тот же; любая смена параметров собирает план заново и сбрасывает их (regen) */
let swaps = S.swaps && typeof S.swaps === 'object' && !Array.isArray(S.swaps) ? S.swaps : (S.swaps = {});
let eqOpen = false;
let placeDel = false;
let done = {};
let plan = null, prog = null;
/* последнее изменение плана, которое возвращается одним нажатием «Вернуть»: замена или «Убрать» в своём плане (12c-swap.js).
   Не сохраняется: держится до следующего изменения плана или перезагрузки */
let planUndo = null;

/* ---------- утилиты ---------- */
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));
const fmtRest = s => s >= 60 ? (s % 60 ? `${Math.floor(s / 60)} мин ${s % 60} с` : `${s / 60} мин`) : `${s} с`;
/* середина повторов: «8–12» → 10; по подходам «10/8/6/5» — среднее */
const midOf = r => { const s = String(r); if (s.includes('/')) { const l = s.split('/').map(Number).filter(v => v > 0); if (l.length) return l.reduce((a, b) => a + b, 0) / l.length; } const m = s.match(/(\d+)\D+(\d+)/); if (m) return (+m[1] + +m[2]) / 2; const n = parseFloat(r); return isNaN(n) ? 10 : n; };
/* Правила языка сборки (build.js → PODHOD_LOCALE в начале app.js): десятичный разделитель, множественное число, даты,
   единицы веса по умолчанию. Читаются при загрузке модулей, поэтому уже первая отрисовка — по правилам языка. Вне сборки
   (проверки, исходники) — русские правила */
function localeOf() { return (typeof window !== 'undefined' && window.PODHOD_LOCALE) || {}; }
/* язык для Intl: первый язык браузера с языком страницы (en-US, en-GB), иначе язык страницы */
function localeTag() {
  const lang = (typeof window !== 'undefined' && window.PODHOD_LANG) || 'ru', nav = typeof navigator === 'undefined' ? [] : navigator.languages && navigator.languages.length ? [...navigator.languages] : [navigator.language];
  return nav.find(t => typeof t === 'string' && t.toLowerCase().split(/[-_]/)[0] === lang) || lang;
}
/* множественное число: русское — три формы (1 подход, 2 подхода, 5 подходов); 'one' — форма a для 1, иначе c */
function plural(n, a, b, c) { if (localeOf().plural === 'one') return n === 1 ? a : c; const m10 = n % 10, m100 = n % 100; if (m10 === 1 && m100 !== 11) return a; if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return b; return c; }
/* поиск по названиям упражнений — 11i-search.js */
const fmtNum = v => Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', DEC); /* DEC — 13-log.js: в английской сборке точка */

/* можно ли взвесить отягощение: свободные веса, тренажёры, блок, машина Смита (а не лента, турник, скамья или вес тела;
   weighId — выше, у схем подходов) */
function weighable(ex, E) {
  /* необязательные гантели считаются, только если они есть в этом месте */
  return ex.eq.some(g => g.every(weighId)) || (ex.opt || []).some(id => weighId(id) && (!E || E.has(id)));
}
function available(ex, E) { return ex.eq.every(grp => grp.some(id => E.has(id))); }
/* Вариант для тех, кому основное упражнение не подходит (ex.alt — id основного; 4.117: тяга гантели в разножке вместо тяги
   с коленом на скамье при «Колени»): в подбор плана он идёт, только когда основное есть в инвентаре, но не подходит по
   отметкам. Так планы без отметок не меняются; заменой («Заменить», свой план) и в атласе вариант доступен всегда */
function altOff(ex, E) { const base = ex.alt && EXI[ex.alt]; return !!base && !(available(base, E) && !fitsBody(base)); }
function chosenEquip(ex, E) {
  const ch = [];
  for (const grp of ex.eq) { const f = grp.find(id => E.has(id)); if (f) ch.push(f); }
  return ch;
}
function exName(ex, E) {
  if (ex.nameV) for (const id of chosenEquip(ex, E)) if (ex.nameV[id]) return ex.nameV[id];
  return ex.name;
}
/* название вне плана — как на плитке атласа: с инвентарём этого места, а если здесь упражнения нет — с полным инвентарём
   («Румынская тяга со штангой» и в списке, и в переключателе разбора, и в подписях кнопок, и в файле плана) */
function exNameHere(ex) { const E = effEquip(S.equip); return exName(ex, available(ex, E) ? E : effEquip(EQUIP.map(e => e.id))); }
function propHas(ex, E) {
  const ch = new Set(chosenEquip(ex, E));
  return id => ch.has(id) || ((ex.opt || []).includes(id) && E.has(id));
}
/* Подручные предметы, без которых упражнение без снаряжения не сделать, — в строке инвентаря карточки, а не «Без снаряжения»
   (Галина 20: в плане «Без снаряжения» — «Тяга полотенца у двери»). Отдельного «своего инвентаря» (стул, бутылки) нет —
   решение владельца 8: отложить */
const HOUSEHOLD = {towelrow:'полотенце и закрытая дверь', towelcurl:'полотенце', tablerow:'прочный стол', chairdip:'устойчивый стул',
  sissysquat:'дверной косяк для опоры', nordic:'опора для стоп или помощник'};
/* Кардиотренажёр — само упражнение: «Беговая дорожка» под названием «Беговая дорожка» не повторяется (4.124, Майк 10:
   в атласе и карточке было «Treadmill» и под ним «Treadmill»). В строке «нужно: …» (чего нет в этом месте) тренажёр
   называется, как раньше: all — полный список. Пустая строка — инвентарь назван в названии. */
const eqNamed = (ex, id) => ex.g === 'cardio' && (EQUIP.find(e => e.id === id) || {}).cat === 'cardio';
function equipLine(ex, E, all = false) {
  const ids = chosenEquip(ex, E), shown = all ? ids : ids.filter(id => !eqNamed(ex, id));
  const ch = [...new Set(shown.map(eqName))];
  const opt = (ex.opt || []).filter(id => E.has(id)).map(id => eqName(id).toLowerCase() + ' по желанию');
  if (!ids.length) return [HOUSEHOLD[ex.id] ? 'Нужно: {what}'.replace('{what}', HOUSEHOLD[ex.id]) : 'Без снаряжения'].concat(opt).join(' · ');
  return ch.concat(opt).join(' · ');
}
/* группы упражнения: целевая и группы основных мышц (только для чтения: множество общее, считается один раз) */
const GROUPS_OF = new Map();
function groupsOf(ex) { let s = GROUPS_OF.get(ex); if (!s) { s = new Set([ex.g]); for (const m of ex.pri) s.add(MUSCLE_GROUP[m]); GROUPS_OF.set(ex, s); } return s; }
/* дробный учёт одного подхода: целевая группа упражнения — полный подход, остальные работающие (основные и вспомогательные
   мышцы других групп) — половина; кардио своей группе подходов не даёт. Pelland et al., Sports Med 2026; 56(2):481–505:
   косвенный подход как 0,5 лучше всего предсказывает прирост. Общее правило графика «Подходов на группу за неделю» и
   загрузки мышц по журналу (13d-muscle-load.js) */
const SHARE = new Map();
function groupShare(ex) {
  let c = SHARE.get(ex); if (c) return {...c};
  c = groupShareOf(ex); SHARE.set(ex, c); return {...c};
}
function groupShareOf(ex) {
  const w = {};
  for (const m of ex.pri.concat(ex.sec)) { const g = MUSCLE_GROUP[m]; w[g] = Math.max(w[g] || 0, 0.5); }
  if (ex.g !== 'cardio') w[ex.g] = 1;
  else for (const m of ex.pri) w[MUSCLE_GROUP[m]] = Math.max(w[MUSCLE_GROUP[m]], 0.5);
  return w;
}
function splitFor(days) { return SPLITS[S.split] && SPLITS[S.split].days[days] ? S.split : DEFAULT_SPLIT[days]; }

/* ---------- подбор ---------- */
/* opt — только для подбора по журналу (13d-muscle-load.js): weights — доли групп вместо GROUP_W,
   rest — группы, которым нужен отдых (упражнения, где они основные, отодвигаются). Без opt подбор прежний. */
/* opt.vol — подбор дня недельной программы (buildProgram): have — подходы групп за прошлые дни, aim — сколько у группы
   должно быть после этого дня, hi — верх шкалы «много», sets(ex) — подходов упражнения в этот день. Упражнение тем
   желаннее, чем больше закрывает недобора до aim, и уступает, если вывело бы группу (и вспомогательной работой) выше
   «много». opt.pp — жимы и тяги прошлых дней: день тяги без груди и плеч добирает тяги за день жима. */
/* opt.need — виды движения, которые этот день недели должен закрыть (квота недели, buildProgram); в отдельной тренировке —
   свои (singleNeeds). opt.chain — ступени цепочек прогрессии (PROG_CHAIN), уже стоящие в прошлых днях недели новичка. */
function pickExercises(E, rand, groups, count, avoid, opt) {
  const G = new Set(groups);
  const lvlMax = S.level === 'beg' ? 2 : 3;
  /* в круговой — без медленных навыков со своими повторами (турецкий подъём, мельница, скандинавские сгибания): в круге они
     превращаются в 15–20 повторов */
  /* приводящие в круговой — без своей станции, если в круге есть другие мышцы ног: малая группа добирает своё в приседах и
     выпадах (решение владельца по вопросу 6, SMALL_G); только приводящие — станция на них остаётся */
  const addOff = S.format === 'circuit' && ['quads', 'glutes', 'hams'].some(g => G.has(g));
  /* переноска на дистанцию (прогулка фермера, 20–40 м) — где есть тренажёры: дома 30 м с гантелями не пройти (Игорь 22) */
  const roomy = EX.some(ex => ex.eq.length > 0 && available(ex, E) && machineLike(ex));
  const pool = EX.filter(ex => available(ex, E) && ex.lvl <= lvlMax && (ex.g !== 'cardio' || G.has('cardio')) && (S.format !== 'static' || staticOk(ex)) && (S.format !== 'circuit' || (!ex.doseReps && !ECC[ex.id])) && !(addOff && ex.g === 'adductors') && (ex.kind !== 'dist' || roomy) && fitsBody(ex) && !altOff(ex, E));
  /* что новичку и в «Бережно» не подбирается (begOff) — мимо при выборе, а не из пула: случайные добавки (jitter) идут по пулу,
     и без этого у новичка менялись бы все планы, а не только те, где стояли сисси-присед или наклон на одной ноге с весом */
  const offNow = new Set(pool.filter(ex => begOff(ex, E)));
  const beg = S.level === 'beg', PB = typeof PROG_BEG_HARD !== 'undefined' ? PROG_BEG_HARD : null;
  /* Тренированным в полном зале (есть штанга или блок и тренажёры) — штанга, гантели, блок и тренажёр раньше гири и резины
     (Игорь 3, 19, 20: «становая с гирей», «гоблет», «тяга гири одной рукой», «сведение рук с эспандером у двери» при блоке и
     тренажёрах). ACSM 2009 (Ratamess et al., с. 692): опытным — упор на свободные веса, тренажёры дополняют; вес штанги, гантели,
     блока и тренажёра меняется мелким шагом, у гири — ступенями по 4 кг, натяжение резины не взвесить; гиря и гантель у груди
     упираются в хват и вес снаряда раньше, чем устанут ноги. Дома, на улице, новичку и в круговой — как раньше */
  /* 4.121 (Игорь 6): и в круговой — гиря и резина уступают гантелям, блоку и тренажёру того же движения (gymSoft; было: в зале
     у тренированного в круговой жим гири, румынская тяга на одной ноге с гирей, гало с гирей — раньше гантелей, блока и
     тренажёров; 25 из 120 круговых). Гиря, которую человек поставил сам («Заменить», свой план), остаётся: это не подбор.
     Гоблет и выпады с гантелями в круге — как раньше: штанги в круговой нет, а гантели под рукой (CIRC_MOVE) */
  const gymSoft = !beg && (E.has('bb') || E.has('cable')) && pool.some(machineLike), gymFull = gymSoft && S.format !== 'circuit';
  const bandOnlyEx = ex => ex.eq.length > 0 && ex.eq.every(g => g.every(id => id === 'band'));
  const kbOnlyEx = ex => /^kb/.test(ex.id) || (ex.eq.length > 0 && ex.eq.every(g => g.every(id => id === 'kb')));
  /* движения, у которых здесь есть вариант на штанге, гантелях, блоке или тренажёре (не гиря и не резина) */
  const solid = gymSoft ? new Set(pool.filter(ex => !ex.assist && !bandOnlyEx(ex) && !kbOnlyEx(ex) && weighable(ex, E) && PATTERN[ex.id]).map(ex => famOf(PATTERN[ex.id]))) : null;
  const softAlt = ex => gymSoft && !!PATTERN[ex.id] && solid.has(famOf(PATTERN[ex.id])) && (bandOnlyEx(ex) || kbOnlyEx(ex) || (gymFull && ex.dose === 'mod' && LEG_P.has(PATTERN[ex.id]) && ex.eq.length > 0 && ex.eq.every(g => g.every(id => id === 'db' || id === 'kb'))));
  /* движения, для которых здесь есть вариант с весом: облегчённые без веса им уступают */
  /* 4.128: в «Бережно» — только варианты с весом без меток пиковой нагрузки: гоблет-присед (метка колена) там не ставится, и присед без
     веса ему не уступает (решение владельца 11.12.2026) */
  const loaded = new Set(pool.filter(ex => !ex.assist && weighable(ex, E) && PATTERN[ex.id] && !(S.goal === 'gentle' && typeof stressIdsOf === 'function' && stressIdsOf(ex).length)).map(ex => famOf(PATTERN[ex.id])));
  /* подтягивания и брусья — не облегчение, но новичку они тяжелы: при тяге сверху или жиме с весом уступают и они */
  const lightOf = new Map(), lightAlt = ex => {
    let v = lightOf.get(ex);
    if (v === undefined) lightOf.set(ex, v = ex.assist ? !beg && loaded.has(famOf(PATTERN[ex.id])) : (beg || !BAR_STAPLE.has(ex.id)) && ex.type === 'c' && !ex.kind && ex.g !== 'cardio' && !weighable(ex, E) && loaded.has(famOf(PATTERN[ex.id])));
    return v;
  };
  /* жимы и тяги: подходов на тяги не меньше, чем на жимы, — если в тренировке есть спина и грудь или плечи (или день тяги
     добирает за день жима); счёт — по подходам (opt.sets: подходы упражнения в этой тренировке; в «Силе» у тяжёлой
     базы их больше, чем у подтягиваний) */
  const setsOf = opt && opt.sets || (ex => prescribe(ex, null, E).sets), maxS = Math.max(...pool.filter(ex => sideOf(ex)).map(setsOf), 1);
  const pushDay = G.has('chest') || G.has('shoulders'), carry = opt && opt.pp && !pushDay ? Math.max(0, opt.pp.push - opt.pp.pull) : 0;
  const legDay = [...G].some(g => LEG_G.has(g));
  /* 4.128: в суперсетах и в отдельной тренировке «Жим» — не больше двух жимов: два многосуставных жима в одну пару не встают (Игорь Н3,
     pairSupersets), и третий шёл бы отдельно со своим отдыхом, вытесняя махи и разгибания рук — пары к жимам */
  const ppOn = G.has('back') && (pushDay || carry > 0), pressCap = pushDay && !G.has('back') ? ((opt && opt.vol) || S.format === 'superset' ? 2 : 3) : 0;
  const cap = spineCap();
  /* объём недели: подходы групп с прошлых дней и подобранных сегодня (proj) */
  const vol = opt && opt.vol, shareOf = new Map(), shareSum = new Map(), shareList = ex => { let l = shareOf.get(ex); if (!l) { shareOf.set(ex, l = Object.entries(groupShare(ex))); shareSum.set(ex, l.reduce((t, x) => t + x[1], 0)); } return l; };
  let pushN, pullN, pressN, spineN, hingeN, proj, quota, picked, usedPat;
  /* [закрытый недобор, выход за «много», перебор сверх цели дня больше чем на 2 подхода] в подходах: перебор в первые дни
     недели не оставляет места последним */
  const volGain = ex => {
    const sh = shareList(ex), s = vol.sets(ex), hi = vol.hi, aims = vol.aim; let o = 0, f = 0, e = 0;
    for (let i = 0; i < sh.length; i++) {
      const g = sh[i][0], v = proj[g] || 0, add = sh[i][1] * s, aim = aims[g];
      o += Math.max(0, v + add - hi) - Math.max(0, v - hi);
      if (aim !== undefined) { f += Math.min(add, Math.max(0, aim - v)); e += Math.max(0, v + add - aim - 2) - Math.max(0, v - aim - 2); }
    }
    return [f, o, e];
  };
  /* бережно: при прочих равных — упражнения без пиковой нагрузки на суставы */
  const strain = S.goal === 'gentle' ? new Map(pool.map(ex => [ex, stressIdsOf(ex).length])) : null;
  /* 4.125 (Игорь Н6: «Бережно», новичок, «Дома с эспандером», неделя на 2 дня — во второй день отжимания от стула с пиковой
     нагрузкой на плечи, хотя разгибание рук с эспандером без метки здесь есть): упражнение с меткой уступает (GENTLE_MARK_YIELD),
     если в этом месте есть вариант без меток той же целевой группы и того же вида движения (cleanKey: группа и famOf) — сильнее,
     чем «при прочих равных» (strain), и сильнее минуса за повтор того же упражнения в другой день недели (avoid, −1,1): лучше
     то же разгибание с эспандером второй раз, чем отжимания от стула. Вариант без метки не считается, если это облегчённый
     вариант без веса там, где есть с весом (lightAlt: гоблет-присед не уступает приседу без веса — иначе дома при «Бережно»
     задняя поверхность бедра уходила в «мало», tools/generator.test.js). Если такого варианта здесь нет — как раньше. Вид
     движения, которого дню не хватает (+10), важнее: тягу сверху метку «упор на колени» не отменяет. Пороги и правила меток не
     меняются (09f-joint-stress.js). Проверка — tools/safety-4125a.test.js */
  const cleanKey = ex => ex.g + '|' + (PATTERN[ex.id] ? famOf(PATTERN[ex.id]) : 'solo:' + ex.id);
  const cleanG = strain ? new Set(pool.filter(ex => !strain.get(ex) && !lightAlt(ex)).map(cleanKey)) : null;
  /* 4.128 — решения владельца 11.12.2026 по «Бережно» (Игорь Н6, Елена): метка пиковой нагрузки учитывается и без отметки сустава,
     и строже, чем выше: упражнение с меткой не ставится, если (а) в тренировке уже есть упражнение на эту группу — второе на группу с
     меткой не добавляется; (б) здесь есть вариант без меток той же группы и того же движения — и облегчённый без веса тоже: гоблет-присед
     (метка колена) уступает приседу без веса («по коленям надо максимально застраховаться»), отжимания от стула (метка плеча) —
     разгибанию рук с эспандером. Без такого варианта (румынская тяга дома — других упражнений на заднюю поверхность бедра нет) — как
     раньше. Пороги меток не меняются (09f-joint-stress.js) */
  const cleanAny = strain ? new Set(pool.filter(ex => !strain.get(ex) && !offNow.has(ex)).map(cleanKey)) : null;
  /* и многосуставное с меткой колена — многосуставному без меток на ту же группу (выпады — приседу без веса): «по коленям надо
     максимально застраховаться»; другие метки — только варианту того же движения (иначе в зале пропадал наклон: протяжка и румынская
     тяга с меткой поясницы уступали бы ягодичному мосту) */
  const cleanC = strain ? new Set(pool.filter(ex => !strain.get(ex) && !offNow.has(ex) && ex.type === 'c').map(ex => ex.g)) : null;
  const GW = opt && opt.weights || GROUP_W, rest = opt && opt.rest && opt.rest.size ? opt.rest : null;
  const totalW = groups.reduce((a, g) => a + GW[g], 0) || 1;
  /* короткая тренировка (20–30 мин, 11j-duration.js) — базовым упражнениям чуть больше веса: в малое время они нагружают
     больше мышц (Iversen et al., Sports Med 2021; 51(10):2079–2095) */
  const compBonus = {strength:0.7, mass:0.35, cut:0.05, gentle:0.1}[S.goal] + (S.dur === 'short' && S.mode !== 'custom' ? 0.3 : 0);
  /* акцент из атласа: если группа мышцы есть в этой тренировке, треть упражнений нагружают её как основную
     (в недельной программе — одно на каждые 5 упражнений дня, объём набирается за неделю);
     сверх этого — небольшой плюс, а где мышца помогает — ещё меньший */
  const focus = S.focus && MUSCLE_NAMES[S.focus] ? S.focus : null;
  const focusNeed = focus && G.has(MUSCLE_GROUP[focus]) ? (S.mode === 'program' ? Math.max(1, Math.round(count / 5)) : Math.ceil(count / 3)) : 0;
  const jitter = pool.map(() => rand());
  /* потолок подходов на группу за тренировку (sessionCap; дробный счёт groupShare): упражнение, которое вывело бы свою
     целевую группу выше потолка больше чем на 2 подхода, не берётся — лишние подходы срезает capTrim (buildPlanAt); за
     вспомогательную работу сверх потолка — минус. В статодинамике — одно упражнение на группу мышц (STATIC_ONE) */
  const sCap = sessionCap(), staticOne = S.format === 'static';
  /* виды движения: в программе — квота недели этого дня (opt.need), в отдельной тренировке — свои (singleNeeds) */
  const needs = (opt && opt.need ? opt.need : !vol && !(opt && opt.weights) ? singleNeeds(G, count, pool, E) : []).filter(k => pool.some(KIND_TEST[k]));
  const again = opt && opt.again && opt.again.size ? opt.again : null, soft = opt && opt.soft && opt.soft.size ? opt.soft : null;
  /* 4.128: главные движения «Силы» (strengthMains): в программе — по расписанию недели (opt.mains.on — сегодня, off — в другие дни:
     в них не ставятся), в отдельной тренировке — любые, но не больше двух; плюс — пока открыт их вид движения */
  const mainsAll = strengthMainsOn() ? (opt && opt.mains ? opt.mains.all : new Set(strengthMains(E).values())) : null;
  const mainsOn = mainsAll && opt && opt.mains ? opt.mains.on : mainsAll, mainsOff = mainsAll && opt && opt.mains ? opt.mains.off : null;
  /* в программе: главные движения дня по расписанию — место тяжёлой базы за ними (mainsRes), и плюс их вида — только им (mainsK) */
  const mainsRes = mainsAll && opt && opt.mains ? opt.mains.on : null;
  const mainsK = mainsRes ? new Set(Object.keys(KIND_TEST).filter(k => [...mainsRes].some(m => KIND_TEST[k](m)) && KINDS[k])) : null;
  let mainsN = 0;
  /* день со спиной и грудью или плечами от 4 упражнений — хотя бы одна тяга и один жим, даже когда группа за неделю уже
     набрала своё (было: дом, опытный, 5 дней — день «Верх» без жима и тяги, одни прицельные) */
  if (ppOn && count >= 3) for (const k of ['pull', 'push']) if (!needs.includes(k) && pool.some(KIND_TEST[k])) needs.push(k);
  /* вспомогательные группы дней «Жим» и «Тяга» (dayExtra) — и в отдельной тренировке, и в дне программы (у него и доли групп,
     и объём недели); по журналу («Собрать тренировку на сегодня»: доли групп без объёма недели) — нет */
  const extra = !(opt && opt.weights && !opt.vol) ? dayExtra(G, count).filter(k => pool.some(KIND_TEST[k])) : [];
  for (const k of extra) if (!needs.includes(k)) needs.push(k);
  /* мимо потолка подходов на группу (лишнее срежет capTrim) — вспомогательные группы дня и базовые движения дня ног без верха
     (singleNeeds): было — у новичка в суперсетах при уступке по времени выпад (4 подхода) не проходил потолок квадрицепса, а
     разгибание ног (3) проходило; в «Ногах» оставались жим ногами, протяжка и тренажёры */
  const legsOnly = [...G].some(g => LEG_G.has(g)) && ![...G].some(g => UPPER_G.has(g));
  /* вспомогательные группы дня — с весом, где есть вариант с весом (было: в зале у тренированного «снежные ангелы» лёжа вместо тяги
     каната к лицу) */
  const extraLoaded = new Set(extra.filter(k => pool.some(ex => KIND_TEST[k](ex) && weighable(ex, E))));
  const capFree = staticOne ? [] : extra.concat(legsOnly && !vol ? needs.filter(k => ['squat', 'hingeB', 'hinge2', 'lunge'].includes(k)) : []);
  /* тяги разного рисунка: вторая тяга того же рисунка (две тяги сверху) уступает, если есть другая (Игорь 20) */
  const pullPats = new Set(pool.filter(ex => sideOf(ex) === 'pull' && !lightAlt(ex)).map(ex => PATTERN[ex.id]));
  /* новичку там, где есть тренажёры: тренажёры и блок — раньше, гиря, штанга второго уровня и стойка на одной ноге с весом
     уступают (ACSM, Ratamess et al., MSSE 2009; 41(3):687–708, с. 691: тренажёры «считаются безопаснее и легче в
     освоении»; новичку — и свободные веса, и тренажёры). Было: «Зал / Масса / Новичок» — фронтальный присед с гирей,
     румынская тяга на одной ноге с гирей, тяга Т-грифа, жим штанги на наклонной (Артём 5) */
  const begGym = beg && pool.some(machineLike);
  /* новичку в неделе — одна ступень цепочки (отжимания с колен во все дни, а не «с колен» в среду и «широкие» в пятницу:
     Марина 16) */
  const chainUsed = beg && opt && opt.chain ? opt.chain : null;
  /* новичку: движения, у которых здесь есть ступень полегче, — тяжёлая ступень (брусья, отжимания от пола) только после неё:
     при потолке подходов в тренировку входит одно упражнение на группу, и это должна быть ступень полегче */
  const easyFam = new Set(beg && PB ? pool.filter(ex => !PB.has(ex.id) && PATTERN[ex.id]).map(ex => famOf(PATTERN[ex.id])) : []);
  /* weekSkip — упражнение не взято, потому что вывело бы группу выше «много» за неделю (ниже): день короче — «больше подходов за неделю
     не нужно» (fitDuration, 'week'), а не «не хватает упражнений» */
  let capSkip = false, weekSkip = false;
  /* сколько дало бы упражнение, урезанное до двух подходов (capTrim не режет ниже): если и так какая-то из выбранных групп
     выше потолка больше чем на полподхода — упражнение не берётся (вспомогательная работа многих упражнений) */
  const minSets = ex => Math.min(2, setsOf(ex));
  /* strict — второй проход, если жимов вышло больше тяг (тяга так и не нашлась, например спина уже «много»): тогда жим —
     только после тяги */
  const run = strict => {
  pushN = carry; pullN = 0; pressN = 0; spineN = 0; hingeN = 0; proj = vol ? {...vol.have} : null; picked = []; usedPat = {}; quota = {}; mainsN = 0;
  /* tight — группы, куда упражнение уже вошло мимо потолка (capFree): запас сверх потолка у них израсходован, следующее
     упражнение на эту группу — только в пределах потолка (общая сборка 4.121: новичку «Ноги» 60+ — жим ногами, выпад мимо потолка
     и ещё разгибание ног в запас — квадрицепс 7 при потолке 6, а срезать нечего: у новичка всё на двух подходах; «Жим» в суперсетах
     — разгибание рук мимо потолка и ещё одно в запас — трицепс 11,5) */
  const sess = {}, sessMin = {}, met = new Set(), pullUsed = new Set(), tight = new Set(); capSkip = false; weekSkip = false;
  for (const g of groups) quota[g] = count * GW[g] / totalW;
  while (picked.length < count) {
    let best = null, bestScore = -1e9;
    const focusShort = !!focus && picked.filter(p => p.pri.includes(focus)).length < focusNeed;
    /* весь недобор до целей дня — верхняя граница плюса за объём у любого упражнения */
    let defTot = 0; if (vol) for (const g in vol.aim) defTot += Math.max(0, vol.aim[g] - (proj[g] || 0));
    const open = needs.filter(k => !met.has(k)), freeOpen = capFree.filter(k => !met.has(k));
    let skipNow = false, inG = false;
    pool.forEach((ex, i) => {
      if (picked.includes(ex) || offNow.has(ex)) return;
      /* вспомогательная группа дня «Жим» или «Тяга» или базовое движение дня ног, которых ещё нет (capFree), — мимо потолка */
      const extraNow = freeOpen.length > 0 && freeOpen.some(k => KIND_TEST[k](ex));
      /* тяжёлая база с нагрузкой на позвоночник — не больше cap за тренировку, тяга с пола или наклон — одна */
      if (HEAVY_SPINE.has(ex.id) && (spineN >= cap || (PATTERN[ex.id] === 'hinge' && hingeN >= 1))) return;
      /* 4.128: место под главные движения дня по расписанию (присед, становая) — другая тяжёлая база его не занимает */
      if (mainsRes && HEAVY_SPINE.has(ex.id) && !mainsRes.has(ex)) {
        const res = [...mainsRes].filter(m => HEAVY_SPINE.has(m.id) && !picked.includes(m));
        if (spineN + res.length >= cap || (PATTERN[ex.id] === 'hinge' && res.some(m => PATTERN[m.id] === 'hinge'))) return;
      }
      /* одно упражнение на приводящие за тренировку — и в программе, и в отдельной тренировке (малая группа, SMALL_G; было:
         новичку «ноги» — сведение в тренажёре и сведение на блоке, Игорь 6) */
      /* акцент из атласа на эту группу — выбор человека: тогда упражнений на неё больше */
      const accent = !!focus && MUSCLE_GROUP[focus] === ex.g;
      if (SMALL_G.has(ex.g) && G.size > 1 && !accent && picked.some(p => p.g === ex.g)) return;
      if (strain && strain.get(ex) && (picked.some(p => p.g === ex.g) || cleanAny.has(cleanKey(ex)) || (ex.type === 'c' && cleanC.has(ex.g) && stressIdsOf(ex).some(id => /^knee/.test(id))))) return;
      /* подъём на носки — один за тренировку, если в ней не одни икры (Игорь 6, 11: два и три упражнения на икры в одном дне,
         «на икры четыре упражнения в неделю»): второй подъём на носки — тот же рисунок движения, избыточный стимул (Kassiano et
         al., 2022 — см. EX_TOP) */
      /* 4.128 (Игорь Н7: «Подъём на носки стоя в тренажёре 4×» и «в тренажёре для жима ногами 3×» в одном «Низе Б»): и в программе
         второй подъём на носки не ставится — было «второй, если икры за неделю иначе не добрать»; недобор недели теперь добирают
         подходы первого (weekFill, до пяти подходов — EX_TOP) */
      if (PATTERN[ex.id] === 'calf' && G.size > 2 && !accent && picked.some(p => PATTERN[p.id] === 'calf')) return;
      /* 4.128 (Игорь Н7: два разгибания рук над головой, два сгибания на блоке в одном дне): так же — любое второе прицельное
         упражнение того же рисунка движения на ту же группу (сгибания, разгибания, отведения, сведения, удержания корпуса) в
         тренировке на три группы и больше. Объём группы добирают подходы первого (до потолка упражнения, EX_TOP) и многосуставные.
         Кроме тяги, пока тяг не больше, чем жимов (баланс жимов и тяг, ниже). Многосуставное того же движения — не запрет, а минус
         (DUP_MOVE): дома и на улице другого движения на группу часто нет (тяга к столу и тяга полотенца, брусья и отжимания) */
      if (ex.type === 'i' && PATTERN[ex.id] && G.size > 2 && !accent && !(ppOn && sideOf(ex) === 'pull' && pullN <= pushN)
        && picked.some(p => PATTERN[p.id] === PATTERN[ex.id] && p.g === ex.g)) return;
      /* запас сверх потолка — то, что потом срежет capTrim: в классике по подходу у двух упражнений, в паре суперсета — один
         (подходы пары общие), в круговой — нисколько (круги одни на все станции) */
      if (!extraNow && (staticOne ? picked.some(p => p.g === ex.g) : G.has(ex.g) && (sess[ex.g] || 0) + setsOf(ex) > sCap + (tight.has(ex.g) ? 0 : {circuit:0, superset:1}[S.format] ?? 2))) { capSkip = skipNow = true; return; }
      /* попутные группы: в классике и суперсетах — по наименьшему числу подходов (лишнее срежет capTrim), в круговой — по
         кругам (они одни на все станции и не срезаются) */
      if (!staticOne && !extraNow && shareList(ex).some(([g, x]) => G.has(g) && (S.format === 'circuit' ? (sess[g] || 0) + x * setsOf(ex) : (sessMin[g] || 0) + x * minSets(ex)) > sCap + 0.5)) { capSkip = skipNow = true; return; }
      /* 4.128 (Игорь Н8): в программе — не упражнение, которое вывело бы свою группу (в счёте недели) выше «много», если оно не закрывает
         вид движения дня: подрезка недели (weekTrim) не опускает упражнение ниже двух подходов, и лишнее упражнение на полную группу
         (шраги, лодочка, пуловер на блоке при спине 20) так и оставалось «много» */
      if (vol && !extraNow) { const tg = ex.g, v0 = proj[tg] || 0, add = (groupShare(ex)[tg] || 0) * Math.min(2, vol.sets(ex));
        /* тяга, пока тяг не больше, чем жимов, — берётся: баланс жимов и тяг важнее (правило выше) */
        if (tg !== 'cardio' && v0 + add > vol.hi + 0.25 && !open.some(k => KIND_TEST[k](ex)) && !(ppOn && sideOf(ex) === 'pull' && pullN <= pushN)) { weekSkip = true; return; } }
      const gs = groupsOf(ex);
      let gain = 0;
      /* плюс выбранной группе и после её доли; у малой группы (вес ниже 0,5 — приводящие) — меньше: в «Всём теле» сведение
         ног не вытесняет упражнение на большие группы */
      if (G.has(ex.g)) gain += Math.max(quota[ex.g], 0) * 1.6 + 0.4 * Math.min(1, GW[ex.g] / 0.5);
      for (const g of gs) if (g !== ex.g && G.has(g)) gain += Math.max(quota[g], 0) * 0.5;
      if (gain <= 0 && !extraNow) return;
      /* новичку начальные ступени цепочек — без скидки желательности, ступени выше уступают (отжимания с колен — раньше,
         чем от пола и на брусьях) */
      const ew = beg && PB && PROG_BEG_START.has(ex.id) ? 1 : EX_W[ex.id] ?? 1;
      let sc = gain + (ex.type === 'c' ? compBonus : 0) + jitter[i] * 0.5 + (ew - 1) * 1.4;
      /* новичку ступень цепочки выше той, что уже стоит в этой тренировке или неделе, — нет (было: дома без инвентаря в одном
         дне отжимания с колен и широкие, Марина 16) */
      if (beg && PB && PB.has(ex.id) && typeof PROG_CHAIN !== 'undefined' && PROG_CHAIN[ex.id] !== undefined
        && (picked.some(p => PROG_CHAIN[p.id] === PROG_CHAIN[ex.id] && !PB.has(p.id)) || (chainUsed && chainUsed.has(PROG_CHAIN[ex.id]) && !PB.has(chainUsed.get(PROG_CHAIN[ex.id]))))) return;
      /* есть ступень полегче того же движения — тяжёлая ступень новичку не подбирается (дальше поведёт подсказка «Следующая
         ступень» под карточкой) */
      if (beg && PB && PB.has(ex.id) && easyFam.has(famOf(PATTERN[ex.id]))) return;
      if (beg && PB && PB.has(ex.id)) sc -= 0.9;
      if (lightAlt(ex)) sc -= ex.assist ? 1.5 : 1.2;
      /* тренированному на турнике и брусьях без тяги сверху и жима с весом — подтягивания и брусья раньше облегчённых (Игорь 15:
         опытный на улице, «Сила» — австралийские подтягивания вместо подтягиваний) */
      if (!beg && BAR_STAPLE.has(ex.id) && !loaded.has(famOf(PATTERN[ex.id]))) sc += 0.6;
      if (FRONT_RAISE.has(ex.id) && picked.some(p => sideOf(p) === 'push')) sc -= 1;
      /* наклон (становая, наклоны со штангой, гиперэкстензия) — в день ног или всего тела, а не в «Тягу» и «Верх»: он нагружает
         заднюю поверхность бедра и поясницу перед тягами в наклоне (Игорь 8; McGill, 2016 — см. HEAVY_SPINE) */
      if (PATTERN[ex.id] === 'hinge' && !legDay) sc -= 3;
      const side = ppOn ? sideOf(ex) : null;
      /* жим — только если после него остаётся место, чтобы тяг стало не меньше; тяга, пока их меньше, — с большим плюсом;
         когда тяг уже больше, ещё одна — с минусом (поровну, а не вдвое) */
      /* второй проход: жим, после которого тяг станет меньше, — только если больше нечего; в статодинамике (одно упражнение на
         группу, тяг мало) не берётся вовсе — лучше упражнением меньше */
      /* главное движение дня по расписанию (4.128) — и при перевесе жимов: подходы выровняет ppBalance */
      const mainNow = !!(mainsRes && mainsRes.has(ex));
      /* в «Бережно» (4.128) — тоже лучше упражнением меньше: его правила меток убирают часть тяг (подтягивания с меткой), и жим «на
         всякий случай» оставлял день с перевесом жимов */
      if (side === 'push' && strict && pushN + setsOf(ex) > pullN && !mainNow) { if (staticOne || S.goal === 'gentle') return; sc -= 50; }
      if (side === 'push' && !strict && pushN + setsOf(ex) - pullN > (count - picked.length - 1) * maxS && !mainNow) sc -= 3;
      if (side === 'pull') sc += pullN < pushN ? 1 + 0.5 * Math.min(3, (pushN - pullN) / maxS) : pullN > pushN && pushDay ? -0.8 : 0;
      /* в тренировке со спиной и грудью или плечами от 4 упражнений — хотя бы одна тяга и один жим (основа тренировки всего
         тела и верха: ноги, жим, тяга — NSCA Essentials, 2016, гл. 17), а не только прицельные на мелкие группы */
      if (pushDay && count >= 4 && side && !(side === 'pull' ? pullN : pushN) && (side === 'pull' || pullN)) sc += 2.5;
      /* день жима без спины: в программе (жим / тяга / ноги) — не больше двух жимов, дальше — разводки, махи, трицепс, иначе
         день тяги не успевает их уравновесить; в отдельной тренировке «Жим» — не больше трёх */
      if (pressCap && sideOf(ex) === 'push' && pressN >= pressCap) sc -= 2.5;
      /* тяга в наклоне со штангой или Т-грифом — после приседа или становой лучше на блоке или тренажёре: место тяжёлой
         базы с нагрузкой на позвоночник — ногам */
      if (spineN && HEAVY_SPINE.has(ex.id) && PATTERN[ex.id] === 'hrow') sc -= 0.6;
      if (ex.eq.length) sc += 0.25;
      if (strain) sc -= 0.5 * strain.get(ex) + (strain.get(ex) && cleanG.has(cleanKey(ex)) ? GENTLE_MARK_YIELD : 0);
      if (S.goal === 'strength' && ex.eq.some(g => g.includes('bb'))) sc += 0.3;
      for (const m of ex.pri) if (!G.has(MUSCLE_GROUP[m])) sc -= 0.3;
      if (rest) for (const g of new Set(ex.pri.map(m => MUSCLE_GROUP[m]))) if (rest.has(g)) sc -= 0.8;
      const pat = PATTERN[ex.id] || 'solo:' + ex.id;
      if (usedPat[pat]) sc -= 0.7 * usedPat[pat] + (picked.some(p => PATTERN[p.id] === pat && p.g === ex.g) ? 0.4 : 0);
      /* 4.128 (Игорь Н7): одно движение — один раз за тренировку. Второе упражнение того же рисунка движения на ту же группу (два
         разгибания рук над головой, два сгибания на блоке, два разгибания на верхнем блоке, присед и жим ногами, два мостика) — только
         если больше нечего поставить: минус больше любого плюса, кроме вида движения, которого дню не хватает. Освободившееся место
         занимает другое движение (было: в «Верхе» два разгибания на блоке — и ни тяги к поясу, ни жима над головой). Исключения:
         тренировка на одну-две группы (только бицепс — сгибания разными хватами), акцент из атласа на эту группу. Основание — то же, что
         у потолка подходов упражнения (EX_TOP): объём сверх него — другим упражнением под другим углом (Kassiano et al. 2022), а
         не тем же движением на другом тренажёре */
      /* и тяга, пока тяг не больше, чем жимов: вторая тяга того же рисунка лучше, чем перевес жимов (баланс — правило выше) */
      if (G.size > 2 && !accent && PATTERN[ex.id] && !(ppOn && sideOf(ex) === 'pull' && pullN <= pushN)
        && picked.some(p => PATTERN[p.id] === PATTERN[ex.id] && p.g === ex.g)) sc -= DUP_MOVE;
      if (!G.has(ex.g)) sc -= 0.6;
      const chain = typeof PROG_CHAIN !== 'undefined' ? PROG_CHAIN[ex.id] : undefined, sameStep = chainUsed && chain !== undefined && chainUsed.get(chain) === ex.id;
      /* главное движение по расписанию — то же упражнение, что в прошлый раз (4.128: присед и жим лёжа дважды тем же упражнением) */
      const mainToday = !!(mainsOn && mainsOn.has(ex));
      if (avoid && avoid.has(ex.id) && !sameStep && !mainToday) sc -= 1.1;
      if (chainUsed && chain !== undefined && chainUsed.has(chain) && !sameStep) sc -= 1.5;
      if (focus) sc += ex.pri.includes(focus) ? (focusShort ? 3 : 0.6) + (ex.pri[0] === focus ? 0.3 : 0) : ex.sec.includes(focus) ? 0.35 : 0;
      if (chain !== undefined && picked.some(p => PROG_CHAIN[p.id] === chain)) sc -= 1.5;
      /* вид движения, которого дню ещё не хватает, — с большим плюсом за каждый (тяга к поясу закрывает и «тягу», и «тягу к
         поясу» — она раньше тяги сверху) */
      /* «жим» и «тяга» вообще — не в зачёт, пока открыт свой вид той же стороны, а упражнение его не закрывает: иначе брусья
         (просто жим) шли наравне с жимом над головой, которого дню не хватает (было: «Верх Б» без жима над головой) */
      /* вспомогательная группа дня (dayExtra) — плюс меньше: сначала жимы и тяги дня, потом махи, задняя дельта и руки (было бы: в
         круговой махи вставали раньше жима над головой, и потолок плеч его уже не пускал) */
      /* второй раз вида за неделю (opt.again, TWICE_KINDS) — с весом и не упражнением прошлого дня: нужен другой вариант того же
         движения, а не отжимания от скамьи вместо жима (квота и в первый раз — только там, где есть вариант с весом, weekKinds) */
      /* второй раз — с меньшим плюсом, чем первый: сначала каждый вид хотя бы раз */
      if (open.length) for (const k of open) if (KIND_TEST[k](ex) && !(SIDE_KINDS[k] && SIDE_KINDS[k].some(s => open.includes(s) && !KIND_TEST[s](ex))) && !(mainsK && mainsK.has(k) && !mainToday))
        sc += again && again.has(k) && !mainToday && ((avoid && avoid.has(ex.id)) || !weighable(ex, E) || softAlt(ex)) ? 0 : (soft && soft.has(k)) || extra.includes(k) ? 6 : 10;
      if (mainsAll && mainsAll.has(ex)) {
        if ((mainsOff && mainsOff.has(ex)) || mainsN >= 2) sc -= 20;
        else if (open.some(k => KIND_TEST[k](ex))) sc += 4;
      }
      /* «Сила», не новичок: наклон дня — становая тяга со штангой, если она здесь есть (Игорь 7, Руслан 8: становой в неделе не было,
         наклон закрывала румынская тяга); одно из трёх основных упражнений силовой программы. В днях со спиной (её целевая группа в
         каталоге — разгибатели спины): в дне «Низ» без спины ногам она дала бы полподхода вместо подхода румынской тяги, и неделя
         опытного «верх / низ» уходила в «мало» по ногам */
      if (S.goal === 'strength' && !beg && ex.id === 'deadlift' && legDay && G.has('back') && open.includes('hinge2')) sc += 1.5;
      /* день программы от 5 упражнений, где приводящие — группа дня («Низ», «Ноги»): одно упражнение на них входит наверняка,
         после главных многосуставных (в коротком дне из 3–4 упражнений они остаются попутными). Решения владельца 18.11.2026 (вопрос
         7 ревью 4.109) и 29.11.2026 (вопрос 6 плана 4.112): одно упражнение; с 4.115 цель недели — нижняя граница их шкалы
         (volScaleOf), и подходов у него столько, сколько не добрали приседы и выпады */
      if (vol && ex.g === 'adductors' && G.has('adductors') && count >= 5 && picked.length >= 3 && !picked.some(p => p.g === 'adductors')) sc += 10;
      if (sideOf(ex) === 'pull' && pullUsed.has(PATTERN[ex.id]) && [...pullPats].some(p => !pullUsed.has(p))) sc -= 2;
      if (extraNow && !weighable(ex, E) && freeOpen.some(k => extraLoaded.has(k) && KIND_TEST[k](ex))) sc -= 1.5;
      if (begGym) sc += begHard(ex) ? -1.2 : machineLike(ex) ? 0.5 : 0;
      /* новичку в зале — без пиковой нагрузки на поясницу, если есть чем заменить (Артём 5: румынская тяга со штангой и
         «Дровосек» — «Пиковая нагрузка: поясница»): ACSM 2009 (с. 691) — тренажёры новичку безопаснее и легче в освоении */
      if (begGym && begLumbar(ex)) sc -= 0.8;
      /* тренированным в полном зале — гиря, резина, гоблет уступают штанге, гантелям, блоку и тренажёру того же движения */
      /* в «Бережно» — сильнее (4.128): там упражнение с меткой не встаёт вторым на группу, и становая с гирей (одна метка) иначе
         обходила протяжку на блоке (две) и вставала первой */
      if (softAlt(ex)) sc -= strain ? 1.8 : 1.2;
      else if (gymFull && ex.type === 'c' && schemeOf(ex) === 'heavy' && !picked.some(p => p.g === ex.g && p.type === 'c')) sc += 0.3 + (S.level === 'adv' && chosenEquip(ex, E).some(id => id === 'bb' || id === 'db') ? 0.25 : 0);
      /* сверх потолка подходов группы за тренировку — вспомогательной работой */
      { const s0 = setsOf(ex); let o = 0; for (const [g, x] of shareList(ex)) { const v = sess[g] || 0; o += Math.max(0, v + x * s0 - sCap) - Math.max(0, v - sCap); } sc -= 0.4 * o; }
      /* объём недели — последним: плюс за недобор не больше 0,25 × подходы × доли групп, и если даже с ним упражнение
         не лучше уже найденного, считать не нужно */
      if (vol) {
        shareList(ex);
        if (sc + 0.25 * Math.min(defTot, vol.sets(ex) * shareSum.get(ex)) <= bestScore) return;
        const [f, o, e] = volGain(ex); sc += 0.25 * f - 0.6 * o - 0.5 * e;
      }
      if (G.has(ex.g)) inG = true;
      if (sc > bestScore) { bestScore = sc; best = ex; }
    });
    if (!best) break;
    /* выбранные мышцы упёрлись в потолок — упражнением на другую группу место не добирается (было: новичку в круговой
       «Верх» — планка с подъёмом на руки и прогулка фермера) */
    if (skipNow && !inG && !G.has(best.g) && !capFree.some(k => !met.has(k) && KIND_TEST[k](best))) break;
    if (capFree.some(k => !met.has(k) && KIND_TEST[k](best))) tight.add(best.g);
    picked.push(best);
    { const s0 = setsOf(best), m0 = minSets(best); for (const [g, x] of shareList(best)) { sess[g] = (sess[g] || 0) + x * s0; sessMin[g] = (sessMin[g] || 0) + x * m0; } }
    for (const k of needs) if (KIND_TEST[k](best)) met.add(k);
    /* 4.128 (решение владельца): в «Бережно» к приседу — упражнение на заднюю поверхность бедра, если оно здесь есть: присед без веса
       вместо гоблета и мышцы-сгибатели колена, которые его стабилизируют. От четырёх упражнений: в «всём теле» из трёх — ноги, жим и тяга
       (было при слиянии с 4.128 Б: улица, новичок, три упражнения — австралийские подтягивания, присед, мостик и ни одного жима) */
    if (strain && count >= 4 && PATTERN[best.id] === 'squat' && G.has('hams') && !needs.includes('hamsAny') && !picked.some(KIND_TEST.hamsAny) && pool.some(ex => KIND_TEST.hamsAny(ex) && !offNow.has(ex))) needs.push('hamsAny');
    const bs = sideOf(best); if (ppOn && bs === 'push') pushN += setsOf(best); else if (ppOn && bs === 'pull') pullN += setsOf(best);
    if (bs === 'pull') pullUsed.add(PATTERN[best.id]);
    if (bs === 'push') pressN++;
    if (HEAVY_SPINE.has(best.id)) { spineN++; if (PATTERN[best.id] === 'hinge') hingeN++; }
    if (mainsAll && mainsAll.has(best)) mainsN++;
    if (vol) { const s = vol.sets(best); for (const [g, x] of shareList(best)) proj[g] = (proj[g] || 0) + x * s; }
    const bp = PATTERN[best.id] || 'solo:' + best.id; usedPat[bp] = (usedPat[bp] || 0) + 1;
    if (quota[best.g] !== undefined) quota[best.g] -= 1;
    for (const g of groupsOf(best)) if (g !== best.g && quota[g] !== undefined) quota[g] -= 0.45;
  }
  };
  run(false);
  /* жимов вышло больше, чем тяг: в классике небольшой перевес выравнивают подходы (ppBalance, buildPlanAt), большой — второй
     проход; в суперсетах, круговой и статодинамике подходы общие для пар и кругов — второй проход всегда */
  if (ppOn && pushN > pullN && (!pullN || pushN > pullN * 1.5 || S.format !== 'classic')) run(true);
  /* меньше упражнений, чем просили, из-за потолка подходов на группу — причина в предупреждении (warnHtml) */
  return {picked, pool, capped:capSkip && picked.length < count, weekFull:weekSkip && picked.length < count};
}
/* Потолок подходов на группу мышц за одну тренировку — дробным счётом, как неделя (groupShare):
   · уже тренируюсь и опытный — 11: Remmert J.F., Pelland J.C., Robinson Z.P., Hinson S.R., Zourdos M.C., «Is There Too
     Much of a Good Thing? Meta-Regressions of the Effect of Per-Session Volume on Hypertrophy and Strength», SportRxiv
     2025, doi 10.51224/SRXIV.537 (препринт, аннотация): для роста мышц после ≈11 «дробных» подходов за тренировку прибавка
     уже не отличима; данных о больших объёмах мало;
   · новичок и «Бережно» — 6: верх недели 12 (volScale; Garber et al., MSSE 2011 — 2–4 подхода на группу 2–3 раза в
     неделю) на две тренировки;
   · статодинамика — одно упражнение на группу мышц: Tanimoto M. et al., J Strength Cond Res 2008; 22(6):1926–1938 —
     пять упражнений на всё тело, по одному на группу, 3 подхода, 2 раза в неделю.
   Было: статодинамика «грудь + трицепс» — 54 подхода, грудные 45; новичку «ноги» — 22 подхода, ягодичные 16; суперсеты
   «Тяга» опытному — широчайшие 22,5 (Игорь 4, 6, 14). Своего плана потолок не касается. */
function sessionCap(level = S.level, goal = S.goal) { return level === 'beg' || goal === 'gentle' ? 6 : 11; }
/* «Бережно»: насколько упражнение с меткой пиковой нагрузки уступает варианту без метки той же группы и того же вида движения
   (cleanG в подборе) — больше минуса за повтор упражнения в неделе (1,1), меньше плюса за недостающий вид движения (6–10) */
const GENTLE_MARK_YIELD = 2;
/* 4.128: насколько уступает второе упражнение того же движения на ту же группу в одной тренировке (pickExercises, Игорь Н7) —
   больше любого плюса, кроме вида движения дня (6–10): ставится, только если больше нечего */
const DUP_MOVE = 8;
/* 4.128: ровные дни недели новичка и «Бережно» (buildProgram). EVEN_MIN — насколько дни могут отличаться по времени: около одного
   упражнения на 3 подхода (у новичка подход с отдыхом — 2–2,5 мин, плюс минута на переход), то есть «близкие» дни отличаются не больше
   чем одним упражнением. CAP_SLACK — на сколько подходов дню до последнего можно выйти за свою долю потолка недели */
const EVEN_MIN = 10, CAP_SLACK = 1, CAP_RES = 1;
/* тренажёр или блок: всё обязательное — тренажёры (EQUIP.cat 'mach') или блок */
const machineLike = ex => ex.eq.length > 0 && ex.eq.every(g => g.every(id => MACH_EQ.has(id) || id === 'cable'));
/* новичку тяжело: второй уровень, гиря, наклон на одной ноге с весом */
const begHard = ex => ex.lvl >= 2 || /^kb/.test(ex.id) || (!!ex.uni && PATTERN[ex.id] === 'hinge' && (ex.eq.length > 0 || (ex.opt || []).length > 0));
/* метка пиковой нагрузки на поясницу (09f-joint-stress.js): наклон с весом, скручивание, сгибание под весом, осевая нагрузка */
const begLumbar = ex => typeof stressIdsOf === 'function' && stressIdsOf(ex).some(id => /^lumbar|^axial$/.test(id));
/* 4.121 (Игорь 11, 14): что новичку и в «Бережно» не подбирается и не предлагается заменой (swapPool, 12c-swap.js) ни в каком
   месте:
   · сисси-присед — колено сгибается до 95°, голени далеко впереди стоп, корпус отклонён назад: метка колена горит на кадрах
     32–40 (правило колена — Fry et al. 2003, 09f-joint-stress.js), а весь вес тела держат разгибатели колена. Момент на колене
     и сила в суставе надколенника растут с глубиной приседа; авторы советуют начинать с неглубоких приседаний без веса и
     только потом углублять и добавлять вес — Cotter J.A. et al., J Strength Cond Res 2013; 27(7):1765–1774 (текст статьи,
     PMC4064719). Для новичка — жим ногами, разгибание ног, присед без веса. И в «Бережно» — с отметками и без (решение
     владельца 05.12.2026 по вопросу 2 ревью 4.121 А, «по коленям надо максимально застраховаться»): цель для тех, у кого
     болят суставы или идёт восстановление (было на 4.120.0: в «Бережно» у уже тренирующегося и опытного — 38 из 240 тренировок
     «Ноги» и «Всё тело», на улице, без снаряжения и дома; метка колена лишь уводила его вниз);
   · новичку и в «Бережно» — наклон на одной ноге с весом в руке (румынская тяга на одной ноге с гантелью, с гирей): равновесие
     на одной ноге в наклоне со снарядом (stressBalanceLoaded) и пиковая нагрузка на поясницу и заднюю поверхность бедра. Было:
     дома с гантелями в «Бережно» новичку в «Ногах» — румынская тяга на одной ноге с гантелью 2 × 12–15, хотя румынская тяга
     двумя ногами там не подбирается (тяжёлая база на поясницу, HEAVY_SPINE). Новичку — сначала простые движения (ACSM, Ratamess
     et al., MSSE 2009; 41(3):687–708 — тренажёры «безопаснее и легче в освоении», с. 691; NSCA Essentials, гл. 17 — от простого
     к сложному; см. PROG_BEG_HARD). Без снаряда (улица, дом без гантелей) — как раньше: ступень цепочки, если нет полегче. Свой
     план, атлас и замена в нём — выбор человека */
const BEG_OFF = new Set(['sissysquat']);
function begOff(ex, E) {
  if ((S.level === 'beg' || S.goal === 'gentle') && BEG_OFF.has(ex.id)) return true;
  if (S.level !== 'beg' && S.goal !== 'gentle') return false;
  return PATTERN[ex.id] === 'hinge' && typeof stressBalanceLoaded === 'function' && stressBalanceLoaded(ex) && (ex.eq.length > 0 || (ex.opt || []).some(id => !E || E.has(id)));
}
/* Виды движения (квота недели — Игорь 1–3, 13, 20; Марина 12, 18): горизонтальная тяга, жим над головой, жим лёжа (на грудь,
   со скамьёй или тренажёром), присед или жим ногами, наклон с прямой спиной двумя ногами (румынская и становая тяга,
   наклоны со штангой, становая с гирей, протяжка на блоке, гиперэкстензия). NSCA, Haff & Triplett, Essentials of Strength
   Training and Conditioning, 4-е изд., 2016, гл. 17: упражнения подбирают по рисунку движения, жимы уравновешивают тягами.
   g — группы дня, в которые вид движения встаёт. Счёт видов в замере сетки — тот же (g109-work/scripts/grid.js) */
const KINDS = {
  hrow:{name:'горизонтальная тяга', g:['back']},
  vpush:{name:'жим над головой', g:['shoulders']},
  bench:{name:'жим лёжа', g:['chest']},
  squat:{name:'присед или жим ногами', g:['quads']},
  hinge2:{name:'наклон с прямой спиной', g:['hams', 'glutes']}
};
/* 4.121 (Игорь 7; Руслан 8): «Сила», опытный — основные движения (присед, наклон — становая или румынская тяга, жим лёжа, жим над
   головой) дважды в неделю, если в неделе для каждого есть два дня с его мышцами (было: каждое — один раз, становой не было
   вовсе). Второй раз — тем же движением, но другим упражнением (следующие дни недели обходят подобранное — buildProgram): у
   одного и того же упражнения в разные дни была бы разная дозировка, и подсказка веса по журналу брала бы вес тяжёлого дня
   для лёгкого. Основания: ACSM, Ratamess et al., MSSE 2009; 41(3):687–708 (раздел «Frequency», читал текст): тренированным —
   3–4 тренировки в неделю, каждая крупная группа мышц дважды; у опытных по метаанализу больше всего прироста при двух
   тренировках группы в неделю; Grgic J., Schoenfeld B.J. et al., Sports Med 2018; 48:1207–1220 (аннотация): частота влияет на
   прирост максимума в многосуставных упражнениях (p < 0,001), в основном через объём. Число «два» — нижняя граница этих
   рекомендаций; новичку — как раньше, «Уже тренируюсь» — с 4.122 (strengthTwice ниже) */
const TWICE_KINDS = new Set(['squat', 'hinge2', 'bench', 'vpush']);
/* при 20–30 минутах на тренировку — один раз: в день входит три упражнения, и второй раз одного вида вытеснял первый раз другого
   (было бы: «Сила», 4 дня, 20–30 мин — неделя без жима лёжа) */
/* 4.122 (решение владельца по ревью 4.121): и «Уже тренируюсь» — в неделе тренировок всего тела. ACSM 2009, раздел «Frequency»,
   с. 693 (читал текст, категория B): «for progression to intermediate training, a frequency of 3–4 d·wk−1 be used (3 d if using a
   total-body workout, 4 d if using a split routine thereby training each major muscle group twice)»; новичку — «train the entire
   body 2–3 d·wk−1» (категория A), ему — как раньше. В неделе «Верх / низ» и «Жим / тяга / ноги» у «Уже тренируюсь» — как раньше:
   каждая группа там и так работает дважды (сам сплит), а второй раз движения другим упражнением сдвигал объём недели — на общей
   сетке недель две группы-недели уходили ниже шкалы («ноги» 9 из 10, приводящие 4,5 из 5 в «Верх / низ» ×4; generator.test.js,
   число только убывает). tmpl — дни недели (buildProgram); без него — «есть ли такая неделя у этого уровня» */
const strengthTwiceAt = () => S.goal === 'strength' && (S.format === 'classic' || S.format === 'superset') && S.dur !== 'short';
const strengthTwice = tmpl => strengthTwiceAt() && (S.level === 'adv' || (S.level === 'mid' && (!tmpl || tmpl.every(t => DAY_T[t] && DAY_T[t].name === 'Всё тело'))));
/* 4.128 (Игорь 7 и Н2, Руслан 8 — пятый прогон: «нет» в 4.124). Главные движения «Силы» — присед, жим лёжа, становая тяга и жим
   стоя — и только они в тяжёлом диапазоне 3–5 повторов; остальные многосуставные — вспомогательные (3 × 6–8, prescribe opts.assist),
   прицельные — 8–10, профилактика плеча, корпус и мелкие мышцы — 12–15 (STRENGTH_LIGHT ниже). Было: 3–5 давались по месту в дне
   (два первых тяжёлых упражнения): «румынская тяга 3 × 3–5», «тяга штанги в наклоне 3 × 3–5», «ягодичный мост со штангой 3 × 3–5»,
   «жим ногами 3 × 3–5» — а «жим штанги лёжа 3 × 6–8»; вращение плеча и лодочка — «2 × 5–8».
   Основания (читал): NSCA, Haff G.G., Triplett N.T. (ред.), Essentials of Strength Training and Conditioning, 4-е изд., 2016,
   гл. 17 (Sheppard, Triplett) — по пересказу главы с цитатами (medium.com, «NSCA CSCS Chapter 17»): основные (core) упражнения
   нагружают крупные мышцы и идут первыми, для силы — не легче 85 % от максимума; самый тяжёлый вес вспомогательного упражнения —
   8ПМ; выносливость мышц — 12 повторов и больше; NSCA, Foundations of Fitness Programming, 2015 (nsca.com, текст): в силовой фазе
   нагрузку силы получают главные многосуставные упражнения, вспомогательные — легче и с большим числом повторов (пример — 3 × 8–12).
   Главное движение — своё у каждого места (MAIN_LIFTS: первое, что здесь есть и подходит отметкам): в зале — штанга; где штанги нет —
   тренажёр или гантели (гакк-присед, жим гантелей лёжа, жим гантелей сидя). Дома с гантелями и на улице тяжёлой базы нет (ноги с
   гантелями и вес тела дозируются как вспомогательные, prescribe: dbLegs) — 3–5 там не бывает; главные движения дома — гоблет-присед
   и румынская тяга с гантелями (квота недели, weekKinds), на улице — подтягивания и брусья (BAR_STAPLE). Новичку — как раньше:
   тяжёлая база 6–8 (BEG_STRENGTH), без расписания главных движений. */
const MAIN_LIFTS = {squat:['squat', 'hacksquat', 'smithsquat', 'legpress', 'goblet'], bench:['bbbench', 'dbbench', 'smithbench', 'chestpressm'],
  hinge2:['deadlift', 'rdl'], vpush:['ohp', 'dbpress', 'smithohp', 'shoulderpressm']};
const strengthMainsOn = () => S.goal === 'strength' && S.level !== 'beg' && (S.format === 'classic' || S.format === 'superset');
/* главное упражнение вида движения здесь: первое из MAIN_LIFTS, которое есть в этом месте, по уровню и подходит отметкам */
function mainLiftOf(k, E) {
  const lvlMax = S.level === 'beg' ? 2 : 3;
  for (const id of MAIN_LIFTS[k] || []) { const ex = EXI[id]; if (ex && available(ex, E) && ex.lvl <= lvlMax && fitsBody(ex) && !begOff(ex, E)) return ex; }
  return null;
}
/* главные движения места: {вид: упражнение} — только в «Силе» не новичку, в классике и суперсетах */
function strengthMains(E) {
  const out = new Map(); if (!strengthMainsOn()) return out;
  for (const k of Object.keys(MAIN_LIFTS)) { const ex = mainLiftOf(k, E); if (ex) out.set(k, ex); }
  return out;
}
/* 4.128: сколько раз в неделю главное движение (Игорь 7, Руслан 8: «присед и жим — дважды, становая — раз»). Присед и жим лёжа —
   дважды тем же упражнением и в том же диапазоне (подсказка веса по журналу идёт по прошлому разу этого упражнения — у одного
   упражнения в разные дни одна дозировка), становая и жим стоя — раз. Основания: ACSM, Ratamess et al., MSSE 2009; 41(3):687–708, с. 693–694 (читал
   текст): переход к среднему уровню — 3–4 тренировки в неделю, сплит на 4 дня — каждая крупная группа дважды; у опытных больше
   всего прироста при двух тренировках группы в неделю; Schoenfeld B.J., Ogborn D., Krieger J.W., Sports Med 2016; 46:1689–1697
   (аннотация): две тренировки группы в неделю лучше одной. Становая — раз: она самая утомительная для разгибателей спины (McGill,
   2016 — см. HEAVY_SPINE); в программе Starting Strength присед 3 × 5 в каждой тренировке, становая после него 1 × 5 (Sims N., «How
   to squat 405 in 12 weeks», startingstrength.com, 2017 — таблица программы, читал). «Уже тренируюсь» — и в неделях «Верх / низ» и
   «Жим / тяга / ноги»: решение владельца 4.122 («второй раз другим упражнением сдвигал объём») касалось другого упражнения, а здесь
   то же самое (вопрос владельцу в заметках 4.128). Второй раз наклона и жима над головой у опытного (4.121, другим упражнением) — там,
   где главные движения по расписанию, убран (weekKinds) */
const MAIN_TIMES = {squat:2, bench:2, hinge2:1, vpush:1};
/* при 20–30 минутах на тренировку — каждое главное движение раз в неделю: в день входит три упражнения (как TWICE_KINDS выше) */
const mainTimes = k => S.dur === 'short' ? 1 : MAIN_TIMES[k] || 1;
const mainsWeekOn = () => strengthMainsOn();
/* Расписание главных движений недели: в какой день какое (до двух в день, одно и то же — в разные дни, лучше не подряд; присед и
   становая в одном дне — только если иначе нельзя: тогда становая после приседа и в два подхода, buildPlanAt). Перебор вариантов —
   их мало (до шести постановок на пять дней). elig(k) — дни с мышцами вида; own(d, k) — 0, если день назван по этому движению
   («Жим» — жимы, «Ноги» — присед и наклон); wd — дни недели (48 ч между тренировками одной группы — ACSM, Garber et al. 2011, как
   во второй раз вида ниже) */
const MAINS_PLAN = new Map();
function mainsSchedule(tmpl, elig, own, wd, kinds) {
  const key = tmpl.join(',') + '|' + kinds.join(',') + '|' + kinds.map(k => elig(k).join('.') + ':' + mainTimes(k)).join(';');
  if (MAINS_PLAN.has(key)) return MAINS_PLAN.get(key);
  /* что ставить: присед, становая, жим лёжа, жим стоя, второй жим лёжа, второй присед — с конца выпадает лишнее, если в днях не
     хватает места (два дня «всё тело»: присед и жим стоя, становая и жим лёжа — каждое движение недели есть хотя бы раз) */
  const PRI = [['squat', 1], ['hinge2', 1], ['bench', 1], ['vpush', 1], ['bench', 2], ['squat', 2]];
  const list = PRI.filter(([k, n]) => kinds.includes(k) && n <= Math.min(mainTimes(k), elig(k).length));
  let want = [], best = null, bestS = Infinity;
  const at = [], cnt = tmpl.map(() => 0);
  const go = n => {
    if (n === want.length) {
      let s = 0;
      for (let d = 0; d < tmpl.length; d++) {
        const ks = want.filter((k, j) => at[j] === d);
        if (ks.includes('squat') && ks.includes('hinge2')) s += 3;
        s += cnt[d] * cnt[d] * 0.5;
      }
      want.forEach((k, j) => { s += own(at[j], k) * 0.6; for (let i = 0; i < j; i++) if (want[i] === k && wd && Math.abs(wd[at[i]] - wd[at[j]]) < 2) s += 2; });
      if (s < bestS - 1e-9) { bestS = s; best = at.slice(); }
      return;
    }
    const k = want[n];
    for (const d of elig(k)) {
      if (cnt[d] >= 2) continue;
      if (want.some((x, j) => j < n && x === k && at[j] === d)) continue;
      /* второй раз того же — в день после первого по порядку недели (иначе перебор считал бы одно и то же дважды) */
      if (n > 0 && want[n - 1] === k && d < at[n - 1]) continue;
      at[n] = d; cnt[d]++; go(n + 1); cnt[d]--;
    }
  };
  /* одно и то же движение — рядом в списке (второй раз ищется после первого) */
  for (let m = list.length; m > 0 && !best; m--) { want = Object.keys(MAIN_TIMES).flatMap(k => list.slice(0, m).filter(x => x[0] === k).map(x => x[0])); go(0); }
  const out = tmpl.map(() => []);
  if (best) want.forEach((k, j) => out[best[j]].push(k));
  MAINS_PLAN.set(key, out);
  return out;
}
/* свои виды движения у «жима» и «тяги» вообще (pickExercises: квота дня) */
const SIDE_KINDS = {push:['vpush', 'bench'], pull:['hrow', 'vpull']};
const KIND_TEST = {
  hrow:ex => PATTERN[ex.id] === 'hrow',
  vpush:ex => PATTERN[ex.id] === 'vpush',
  /* жим лёжа — на горизонтальной скамье или в тренажёре от груди (наклонная скамья — свой вид, «жим под углом»; Игорь 20:
     «обычного жима лёжа нет, только узким хватом») */
  bench:ex => PATTERN[ex.id] === 'hpush' && ex.g === 'chest' && ex.eq.length > 0 && !ex.eq.some(g => g.includes('dipbars') || g.includes('gravitron')),
  squat:ex => PATTERN[ex.id] === 'squat',
  /* наклон — многосуставный: гиперэкстензия (прицельное на разгибатели спины) — добивочное, вида не закрывает (Игорь 2: «наклон
     с прямой спиной» за неделю — гиперэкстензия 2 × 10–12) */
  hinge2:ex => PATTERN[ex.id] === 'hinge' && ex.type === 'c' && !ex.uni && !['ballistic', 'ecc'].includes(schemeOf(ex)),
  /* вертикальная тяга — в дне «Тяга» вместе с тягой к поясу (Игорь 1: в дне «Тяга» у опытного одна тяга гири); в квоту недели
     не входит */
  vpull:ex => PATTERN[ex.id] === 'vpull',
  /* стороны тренировки всего тела */
  leg:ex => ex.type === 'c' && (LEG_G.has(ex.g) || LEG_P.has(PATTERN[ex.id])),
  push:ex => sideOf(ex) === 'push',
  pull:ex => sideOf(ex) === 'pull',
  /* 4.121 (Игорь 2): день ног новичку — наклон двумя ногами, в том числе гиперэкстензия (новичку она и есть наклон с весом
     тела); выпад или зашагивание — на одной ноге, без подъёма на носки и бокового выпада (singleNeeds) */
  hingeB:ex => PATTERN[ex.id] === 'hinge' && !ex.uni && !['ballistic', 'ecc'].includes(schemeOf(ex)),
  lunge:ex => PATTERN[ex.id] === 'lunge' && ex.id !== 'sidelunge',
  /* 4.121 (Игорь 3): вспомогательные группы дней «Жим» и «Тяга» (DAY_EXTRA) — махи в стороны (средняя дельта; не подъём перед
     собой и не гало), разгибание рук в одном суставе, задняя дельта (тяга к лицу, обратные разведения, «снежные ангелы»,
     вращение плеча наружу; Y-T-W — упражнение группы «спина», в зале уступало бы тяге к лицу), сгибание рук */
  side:ex => PATTERN[ex.id] === 'raise' && ex.pri.includes('delt_s') && schemeOf(ex) === 'iso',
  triIso:ex => ex.g === 'triceps' && ex.type === 'i',
  rear:ex => ex.g === 'shoulders' && ((PATTERN[ex.id] === 'rear' && ex.pri.includes('delt_r')) || PATTERN[ex.id] === 'extrot'),
  biIso:ex => ex.g === 'biceps' && ex.type === 'i'
};
/* 4.128: «упражнение на группу мышц» — вид для квоты дня: задняя поверхность бедра к приседу в «Бережно», мышцы с упором недели
   (S.wkGroups, buildProgram) */
for (const g of GROUPS) if (g.id !== 'cardio') KIND_TEST['g:' + g.id] = ex => ex.g === g.id;
/* упражнение на заднюю поверхность бедра — своё (сгибание ног, наклоны) или мостик, где она работает (в «Бережно» дома других нет:
   румынская тяга — тяжёлая база на поясницу, скандинавские сгибания — сложный вариант, тяга на одной ноге при гантелях под рукой —
   наклон на одной ноге с весом, begOff) */
KIND_TEST.hamsAny = ex => ex.g === 'hams' || ex.pri.includes('hams') || (PATTERN[ex.id] === 'bridge' && ex.sec.includes('hams'));
/* 4.121 (Игорь 3): дни «Жим» и «Тяга» — вспомогательные группы, ради которых день так назван, не вытесняет потолок подходов
   на группу (sessionCap). Было: «Жим» опытного — жим лёжа, жим стоя и жим узким хватом по 5 подходов, без махов в стороны и
   без отдельного упражнения на трицепс; «Тяга» — без задней дельты почти всегда (46 из 48 тренировок, 36 из 36 дней
   программы). Средняя дельта: у 13 тренированных мужчин при 60% от максимума на 1 повтор жим лёжа нагружал её на ≈5% от
   максимального произвольного сокращения, а махи в стороны — на 30% (жим сидя — 28%); заднюю дельту из четырёх упражнений
   сильнее всех нагружали махи (24%) — Campos Y.A.C. et al., J Hum Kinet 2020; 75:5–14 (текст статьи, PMC7706677). Подходы
   жимов в счёте группы «плечи» (дробный счёт: жим лёжа — половина подхода) — в основном передняя дельта. Трицепс: разгибание
   рук над головой 12 недель дало длинной головке в 1,5 раза больший прирост объёма, чем разгибание с рукой вдоль тела —
   Maeo S. et al., Eur J Sport Sci 2023, doi 10.1080/17461391.2022.2100279 (аннотация). Задняя поверхность плеча: у тех, кто
   тренируется с отягощениями, программы перегружены грудными, дельтами и верхом трапеций, наружные вращатели и мышцы лопатки
   слабы; авторы советуют добавлять упражнения на низ трапеции и наружные вращатели — разведения лёжа в плоскости лопатки и
   вращение наружу с сопротивлением (Kolber M.J. et al., J Strength Cond Res 2010; 24(6):1696–1704, с. 1699, 1702–1703; текст
   статьи). Правило: в дне жима без спины и ног от 4 упражнений — махи в стороны, от 5 — и разгибание рук в одном суставе;
   в дне тяги без груди, плеч и ног от 4 — задняя дельта, от 5 — и сгибание рук. Они идут мимо потолка подходов на группу, и
   подходов на них не меньше трёх, пока потолок срезает другие (capTrim, keep). Только уже тренирующемуся и опытному: у новичка
   и в «Бережно» потолок 6 подходов на группу (шкала недели 4–12, Garber et al. 2011 — см. volScale), каждое упражнение уже на
   двух подходах и срезать нечего — им хватает базовых жимов и тяг (было бы: «Тяга» новичка в суперсетах — спина 8,5 при
   потолке 6). Статодинамики не касается: там одно упражнение на группу (STATIC_ONE). */
const UPPER_G = new Set(['chest', 'back', 'shoulders', 'biceps', 'triceps']);
/* Неделя «Силы» опытного, где основные движения стоят дважды (strengthTwice, TWICE_KINDS; часть Б 4.121): вспомогательные группы
   дня — на упражнение позже (махи и задняя дельта от 5, руки от 6). Второй раз жима лёжа, жима над головой, приседа и наклона в
   «Силе» важнее: частота тренировки влияет на прирост максимума в многосуставных упражнениях (p < 0,001), но не в односуставных;
   чаще — больше прирост в многосуставных на верх тела; по авторам, эффект в основном от объёма (Grgic J. et al., Sports Med 2018;
   48:1207–1220, аннотация, link.springer.com). Махи и задняя дельта — вспомогательные (NSCA, гл. 17, в коде выше). Было на общей сборке: махи в дне «Жим» из 4 упражнений сдвигали объём недели к плечам, и второй жим над головой в дне
   «Верх» уступал брусьям — «дважды» 99 из 144 при пороге 100 */
function dayExtra(G, count) {
  if (S.format === 'static' || isoLow() || [...G].some(g => LEG_G.has(g))) return [];
  const push = (G.has('chest') || G.has('shoulders')) && !G.has('back'), pull = G.has('back') && !G.has('chest') && !G.has('shoulders');
  /* дни «Жим» и «Тяга» бывают только в сплите — там «дважды» только у опытного (strengthTwice) */
  const out = [], at = S.mode === 'program' && typeof strengthTwiceAt === 'function' && strengthTwiceAt() && S.level === 'adv' ? 1 : 0;
  if (push && G.has('shoulders') && count >= 4 + at) out.push('side');
  if (push && G.has('triceps') && count >= 5 + at) out.push('triIso');
  if (pull && count >= 4 + at) out.push('rear');
  if (pull && G.has('biceps') && count >= 5 + at) out.push('biIso');
  return out;
}
/* Отдельная тренировка: всё тело от 3 упражнений — ноги, жим и тяга (NSCA Essentials, 2016, гл. 17; было: «Масса», дом без
   инвентаря, 20–30 мин — две ноги и тяга без жима, Игорь 10); где есть жим лёжа и тяга к поясу с весом — они (было: «Верх»
   в зале — тяга сверху и подтягивания обратным хватом без тяги к поясу, жим только узким хватом, Игорь 20) */
/* 4.121 (Игорь 2): день ног без верха — присед или жим ногами и наклон, новичку от 5 упражнений — и выпад или зашагивание;
   остальное — тренажёры (их новичку в зале подбор и так ставит раньше: begGym). Было: новичку «Ноги» в зале — жим ногами и
   пять тренажёров (сгибание и разгибание ног, икры, отведение, сведение). ACSM, Ratamess et al., MSSE 2009; 41(3):687–708
   (текст, с. 691): упражнения в одном и нескольких суставах, на одну и две конечности — новичку, среднему и опытному, с упором
   на многосуставные (категория доказательности A); новичку — и свободные веса, и тренажёры. Выпад — опытному не обязателен:
   у него на третьем месте и так многосуставное (ягодичный мост со штангой, выпад). Какие упражнения доступны — решает пул
   подбора: «Что беречь», «Здоровье», «больно», бережный режим и беременность отсекают их раньше (fitsBody); так, с «Коленями»
   выпадов и приседов с меткой колена нет, и правило их не возвращает */
function singleNeeds(G, count, pool, E) {
  const out = [], weighted = k => pool.some(ex => KIND_TEST[k](ex) && weighable(ex, E));
  const full = [...LEG_G].some(g => G.has(g)) && G.has('back') && (G.has('chest') || G.has('shoulders'));
  if (full && count >= 3) out.push('leg', 'pull', 'push');
  if (G.has('chest') && count >= 3 && weighted('bench')) out.push('bench');
  if (G.has('back') && count >= 3 && weighted('hrow')) out.push('hrow');
  /* 4.121: день жима без спины — и жим над головой: махи в стороны (dayExtra) забирают часть доли плеч, и без этого его место
     занимал второй жим лёжа (было бы: «Жим» — жим лёжа, махи, жим узким хватом и жим на наклонной, без жима над головой) */
  if (G.has('shoulders') && !G.has('back') && count >= 3 && !isoLow() && weighted('vpush')) out.push('vpush');
  /* то же для дня тяги без груди и плеч: тяга сверху (было бы: «Тяга» в суперсетах — тяга к поясу, тяга к лицу, пуловер, без
     тяги сверху и подтягиваний). Оба — там же, где dayExtra: не новичку и не в «Бережно» (у них махов и задней дельты в дне нет,
     а лишний жим над головой выводил трицепс выше потолка 6: «Бережно», опытный, «Жим», 60+ — трицепс 7) */
  if (G.has('back') && !G.has('chest') && !G.has('shoulders') && count >= 3 && !isoLow() && weighted('vpull')) out.push('vpull');
  const legsOnly = [...LEG_G].some(g => G.has(g)) && ![...G].some(g => UPPER_G.has(g)), beg = S.level === 'beg';
  if (legsOnly && count >= 3) {
    if (G.has('quads')) out.push('squat');
    if (G.has('hams') || G.has('glutes')) out.push(beg ? 'hingeB' : 'hinge2');
    if (beg && count >= 5 && (G.has('quads') || G.has('glutes'))) out.push('lunge');
  }
  return out;
}
/* Порядок: многосуставные раньше прицельных, пресс — в конце; ноги и тяга с пола — первыми; жимы и тяги верха
   чередуются, первым — более сложное из них (тяжёлая база, выше уровень), при равенстве — тяга; внутри группы мышц
   сложное — раньше. NSCA Essentials, 2016, гл. 17: сначала основные упражнения на крупные мышцы, затем
   вспомогательные; чередование жимов и тяг. Было: подтягивания обратным хватом (группа «бицепс») стояли после всех
   жимов (Марина п. 12). */
/* скандинавские сгибания (своя доза, ECC) — после остальных многосуставных на ноги: они вспомогательные */
const demandOf = ex => schemeOf(ex) === 'ecc' ? -1 : (schemeOf(ex) === 'heavy' ? 2 : 0) + ex.lvl;
/* dem — тяжёлая база, которая в этот день вспомогательная (heavyDemote): присед или наклон с нагрузкой на позвоночник — после
   тяжёлого (4.121: было «румынская тяга 3 × 6–8» перед «приседом 3 × 3–5»; ACSM 2009, с. 692 — более интенсивные раньше) */
function orderClassic(list, dem = null) {
  /* многосуставные на ноги (и тяга с пола) — одним рядом, первым — тяжёлое; жимы и тяги верха — следующим рядом. Наклон без
     тяжёлого максимума (наклоны со штангой, становая с гирей, протяжка) при тяжёлой тяге в наклоне — после жимов и тяг верха:
     тяге нужны свежие разгибатели спины (Игорь 8: наклоны со штангой первыми, тяга штанги 4 × 3–5 второй; McGill, Low Back
     Disorders, 2016 — утомление разгибателей снижает их защиту; ACSM 2009, с. 692 — более интенсивные упражнения раньше) */
  const bentRow = list.some(ex => HEAVY_SPINE.has(ex.id) && PATTERN[ex.id] === 'hrow');
  const rank = ex => ex.type !== 'c' ? GROUP_ORDER[ex.g] : sideOf(ex) ? 2.5 : bentRow && PATTERN[ex.id] === 'hinge' && schemeOf(ex) !== 'heavy' ? 2.6
    : LEG_G.has(ex.g) || LEG_P.has(PATTERN[ex.id]) ? 0 : GROUP_ORDER[ex.g];
  const out = list.slice().sort((a, b) => {
    const ca = a.g === 'abs' ? 1 : 0, cb = b.g === 'abs' ? 1 : 0;
    if (ca !== cb) return ca - cb;
    const ta = a.type === 'c' ? 0 : 1, tb = b.type === 'c' ? 0 : 1;
    if (ta !== tb) return ta - tb;
    const dmd = ex => demandOf(ex) - (dem && dem.has(ex) && HEAVY_SPINE.has(ex.id) ? 2 : 0);
    /* 4.128: присед и тяга с пола тяжёлыми в одном дне — сначала присед, становая после него (spineSecond) */
    const sp = ex => HEAVY_SPINE.has(ex.id) && schemeOf(ex) === 'heavy' && !(dem && dem.has(ex)) ? {squat:0, hinge:1}[PATTERN[ex.id]] : undefined;
    const spo = sp(a) !== undefined && sp(b) !== undefined ? sp(a) - sp(b) : 0;
    return rank(a) - rank(b) || (ta ? 0 : dmd(b) - dmd(a) || spo);
  });
  /* жимы и тяги верха — на своих местах в списке, но по очереди */
  const at = out.map((ex, i) => ex.type === 'c' && ex.g !== 'abs' && sideOf(ex) ? i : -1).filter(i => i >= 0);
  const push = at.map(i => out[i]).filter(ex => sideOf(ex) === 'push'), pull = at.map(i => out[i]).filter(ex => sideOf(ex) === 'pull');
  let turn = push.length && (!pull.length || demandOf(push[0]) > demandOf(pull[0])) ? 'push' : 'pull';
  for (const i of at) {
    const q = turn === 'push' ? (push.length ? push : pull) : (pull.length ? pull : push);
    out[i] = q.shift(); turn = turn === 'push' ? 'pull' : 'push';
  }
  return out;
}
/* Суперсет — не одно движение дважды (было: тяга верхнего блока обратным хватом и сразу подтягивания обратным хватом) и в
   тренировке, где есть не только ноги, — не «нога + нога» (было в «всё тело»: румынская тяга на одной ноге и гоблет подряд,
   Игорь 6): пары — из мышц-антагонистов или верх + низ (NSCA Essentials, 2016, гл. 17: суперсет — два упражнения на
   противоположные группы мышц) */
/* 4.121 (Игорь 4). Тяжёлый присед и тяга с пола или наклон со штангой (HEAVY_SPINE, рисунки «присед» и «наклон») при нагрузке
   от 70% от максимума на 1 повтор (середина диапазона карточки; «Сила» и «Масса», не вспомогательные) — без пары: отдельный
   подход и свой отдых (2–3 мин в «Силе», 2 мин в «Массе»). Основания: ACSM, Ratamess et al., MSSE 2009; 41(3):687–708 (раздел
   «Rest Periods», читал текст, sfu.ca): основным упражнениям с тяжёлым весом — отдых не меньше 2–3 мин; Zhang X., Weakley J.,
   Li H., Li Z., García-Ramos A., Sports Med 2025 (систематический обзор суперсетов, читал аннотацию и выводы): суперсеты
   повышают внутреннюю нагрузку и ощущение тяжести, а единственная работа о максимальной силе — с лёгким весом (≈55%), то есть
   данных о суперсетах с тяжёлой базой нет; McGill, 2016 (см. HEAVY_SPINE) — утомлённые разгибатели спины хуже её защищают.
   Было: «Сила» — присед 4 × 3–5 в паре с тягой штанги в наклоне 4 × 3–5, «Масса» — присед в паре с разводкой гантелей */
const ssSolo = it => !!it && HEAVY_SPINE.has(it.ex.id) && ['squat', 'hinge'].includes(PATTERN[it.ex.id]) && it.rx.scheme === 'heavy' && !it.rx.assist
  && !!it.rx.pctN && (it.rx.pctN[0] + it.rx.pctN[1]) / 2 >= 70;
/* solo(ex) — упражнение без пары (ssSolo по дозировке плана). Прицельное — не в паре с многосуставным на ту же группу и не
   раньше него (Игорь 4: разводка гантелей в паре A, жим в Смите — в паре B; ACSM 2009, с. 692 — многосуставные раньше
   односуставных; Zhang et al. 2025 — суперсет двух упражнений на одни мышцы уменьшает поднятый объём) */
function pairSupersets(list, solo = () => false, dem = null) {
  const ord = orderClassic(list, dem), n = ord.length;
  const legOf = ex => LEG_G.has(ex.g) || LEG_P.has(PATTERN[ex.id]), mixed = list.some(ex => !legOf(ex) && ex.g !== 'abs');
  /* жим и тяга в одной тренировке — тогда «жим + не тяга» сбивает их баланс (подходы пары общие) */
  const both = list.some(ex => sideOf(ex) === 'push') && list.some(ex => sideOf(ex) === 'pull');
  /* оценка пары i < j (по порядку тренировки): антагонисты и «жим + тяга» — плюс, одно движение и «нога + нога» — большой
     минус, общие группы мышц — минус, дальние по порядку — чуть хуже */
  const score = (i, j) => {
    const a = ord[i], b = ord[j]; let s = 0;
    if (PATTERN[a.id] && PATTERN[a.id] === PATTERN[b.id]) s -= 14;
    /* «нога + нога» во всём теле — без плюса антагонистам (выпад и скандинавские сгибания — квадрицепс и бицепс бедра, а пара
       всё равно ножная) */
    if (mixed && legOf(a) && legOf(b)) s -= 12;
    else if (ANTAGONIST[a.g] === b.g || ANTAGONIST[b.g] === a.g) s += 3;
    if (b.g !== a.g) s += 1;
    /* жим — в пару с тягой: в паре подходов поровну (по большему), так баланс жимов и тяг не сбивается */
    const sa = sideOf(a), sb = sideOf(b);
    if (sa && sb && sa !== sb) s += 2; else if (both && sa !== sb && (sa || sb)) s -= legOf(sa ? b : a) ? 2 : 4;
    /* 4.128 (Игорь Н3: «A1 Жим штанги лёжа 5 × 6–10 → A2 Жим штанги стоя 5 × 6–10»): два многосуставных жима — или две многосуставные
       тяги — не в одной паре: второе идёт без отдыха на тех же утомлённых мышцах (у жимов — передняя дельта и трицепс), вес падает,
       техника срывается. Пара — антагонисты (жим + тяга) или многосуставное + прицельное на другую группу; иначе — отдельно со своим
       отдыхом. Так и главные движения «Силы» (жим лёжа и жим стоя) не встают в одну пару. Основание: Zhang et al., Sports Med 2025 (см.
       ssSolo) — суперсет двух упражнений на одни мышцы уменьшает поднятый объём; NSCA Essentials, гл. 17 — суперсет из упражнений на
       противоположные группы мышц */
    if (a.type === 'c' && b.type === 'c' && sa && sa === sb) s -= 100;
    const ga = groupsOf(a); for (const g of groupsOf(b)) if (ga.has(g)) s -= 1.2;
    /* прицельное — не раньше многосуставного на ту же группу: пара встаёт на место первого упражнения (Игорь 14: разводка
       гантелей в паре A, жим гантелей лёжа — в последней паре; ACSM 2009, с. 692 — многосуставные раньше односуставных).
       С 4.121 — запрет, а не минус (Игорь 4: минус перевешивали другие плюсы), и прицельное — не в паре с многосуставным на
       свою группу: в паре они чередуются, и разводка шла бы перед вторым подходом жима */
    for (const [x, at] of [[a, i], [b, i]]) if (x.type !== 'c' && ord.some((c, k) => k > at && c !== a && c !== b && c.type === 'c' && c.g === x.g)) s -= 100;
    if ((a.type === 'c') !== (b.type === 'c') && a.g === b.g) s -= 100;
    /* два упражнения с нагрузкой на позвоночник (HEAVY_SPINE: присед, тяги с пола и в наклоне) — не в одной паре и при лёгком
       весе: в паре они идут без отдыха, а утомлённые разгибатели спины хуже её защищают (McGill, 2016; было: «Рельеф» — присед
       и тяга штанги в наклоне в паре) */
    if (HEAVY_SPINE.has(a.id) && HEAVY_SPINE.has(b.id)) s -= 100;
    return s - (j - i - 1) * 0.15;
  };
  /* лучшее разбиение на пары целиком (до 10 упражнений — перебором): жадный выбор оставлял в конце пару из двух сгибаний на
     бицепс или двух подъёмов на носки, хотя их можно было развести по разным парам */
  let best = null, bestS = -1e9;
  /* тяжёлая база без пары (solo) — сразу отдельно; пары — из остальных */
  const alone = ord.map((ex, i) => solo(ex) ? i : -1).filter(i => i >= 0), free = ord.map((_, i) => i).filter(i => !alone.includes(i)), m = free.length;
  const go = (left, acc, s) => {
    if (!left.length) { if (s > bestS) { bestS = s; best = acc.slice(); } return; }
    const [i, ...rest] = left;
    /* нечётное число — одно упражнение без пары, при прочих равных последним (как раньше). Ещё одно без пары — за 4,5 очка:
       дешевле, чем пара из одного движения или «нога + нога» во всём теле, но дороже любой обычной пары (было: дома без
       инвентаря «грудь + трицепс» — четыре вида отжиманий, и два из них в одной паре) */
    const odd = m % 2 && acc.every(p => p.length === 2);
    acc.push([i]); go(rest, acc, s - (odd ? 0 : 4.5) - 0.3 * rest.length); acc.pop();
    if (!rest.length) return;
    rest.forEach((j, k) => { acc.push([i, j]); go(rest.filter((_, x) => x !== k), acc, s + score(i, j)); acc.pop(); });
  };
  if (m <= 10) go(free, [], 0);
  else { best = []; for (let i = 0; i < m; i += 2) best.push(i + 1 < m ? [free[i], free[i + 1]] : [free[i]]); }
  best = best.concat(alone.map(i => [i]));
  /* порядок пар — по первому упражнению, но пара с главным многосуставным верха — не позже второй (Игорь 14: главные жим и тяга
     шли последними, после четырёх упражнений на ноги; NSCA Essentials, гл. 17 — основные упражнения раньше вспомогательных) */
  const mains = mainCompounds(list), out = best.sort((x, y) => x[0] - y[0]);
  const up = out.findIndex(p => p.some(i => mains.has(ord[i]) && sideOf(ord[i])));
  if (up > 1) out.splice(1, 0, out.splice(up, 1)[0]);
  /* пара с прицельным — после пар с многосуставными на его группу (и после переноса пары с главным жимом или тягой) */
  const after = (p, q) => p.some(i => ord[i].type !== 'c' && q.some(k => ord[k].type === 'c' && ord[k].g === ord[i].g));
  for (let n2 = 0; n2 < out.length * out.length; n2++) {
    let moved = false;
    for (let x = 0; x < out.length && !moved; x++) for (let y = out.length - 1; y > x; y--) if (after(out[x], out[y])) { out.splice(y, 0, out.splice(x, 1)[0]); moved = true; break; }
    if (!moved) break;
  }
  return out.map(p => p.map(i => ord[i]));
}
function orderCircuit(list) {
  const by = {low:[], push:[], pull:[], core:[], cardio:[]};
  for (const ex of orderClassic(list)) by[REGION[ex.g]].push(ex);
  const keys = ['low', 'push', 'pull', 'cardio', 'core'].sort((a, b) => by[b].length - by[a].length);
  const out = [];
  while (out.length < list.length) {
    for (const k of keys) if (by[k].length) { if (out.length && REGION[out[out.length - 1].g] === k && keys.some(o => o !== k && by[o].length)) continue; out.push(by[k].shift()); }
    if (keys.every(k => !by[k].length)) break;
  }
  return out;
}

/* ---------- дозировка ---------- */
/* новичку удержания (планка, стульчик у стены) — 20–30 с при любой цели (было: планка 45–60 с, Марина п. 16): форма
   держится до конца, время растёт постепенно; короткие удержания с повторами — McGill S., Strength Cond J 2010;
   32(3):33–46 */
const BEG_HOLD = '20–30 с';
/* кардио-тренажёр в «Бережно» — одним отрезком (prescribe); в журнале — секунды, на карточке — минуты (repsShown) */
const CARDIO_GENTLE = '600 с';
/* «600 с» → «10 мин», «300–600 с» → «5–10 мин»: время от двух минут, кратное минуте, — в минутах */
function repsShown(r) {
  const m = String(r).match(/^(\d+)(?:[–-](\d+))?\s*(с|s)$/); if (!m) return r;
  const a = +m[1], b = m[2] ? +m[2] : null;
  if (a < 120 || a % 60 || (b !== null && b % 60)) return r;
  return `${a / 60}${b !== null ? '–' + b / 60 : ''} ${'мин'}`;
}
/* Новичку в «Силе» тяжёлая база — 6–8 повторов при ≈70–80% от максимума (запас — как у новичка, 2–3 повтора), а не 3–5:
   ACSM, Ratamess N.A. et al., MSSE 2009; 41(3):687–708 — новичкам 60–70% и 8–12 повторов, к тяжёлым 80–100% и 1–6 — постепенно,
   с опытом. В цикле — проценты недель «Массы» (65–70 → 75–80%). Прицельные и остальные схемы — как у всех в «Силе» */
const BEG_STRENGTH = {reps:'6–8'};
const begStrength = sch => S.goal === 'strength' && S.level === 'beg' && sch === 'heavy';
const CTRL_LOAD = 'медленно и под контролем, без рывков, не до предела', BALL_LOAD = 'взрывно, от бёдер, спина ровная; подход заканчивайте, пока мах не замедлился';
/* Скандинавские сгибания — уступающее движение на пределе силы задней поверхности бедра: мало повторов при любой цели
   (было: «Рельеф» 4×12–15 «до последнего чистого повтора», Игорь 8). Mjølsnes R., Arnason A., Østhagen T., Raastad T.,
   Bahr R., Scand J Med Sci Sports 2004; 14(5):311–317 (аннотация, перечитал в 4.113): хорошо тренированные футболисты
   постепенно шли от 2 подходов по 6 повторов к 3 по 8–12 за 4 недели, затем 6 недель росла нагрузка. В таблице протокола
   (по пересказу — тезисы тех же авторов и BMC Res Notes 2017; Михаил Аркадьевич 16) первая неделя — 2 × 5, вторая — 2 × 6. В плане без истории — начало: 2 подхода (опытному 3) по 4–6, повтор ≈5 с */
const ECC = {nordic:{sets:2, reps:'4–6', rest:120, sec:5}};
const ECC_LOAD = 'опускайтесь как можно медленнее; когда уже не удерживаете — подхватите себя руками, не до предела';
/* Прицельные с длинным рычагом у плеча — разведения, сведения, пуловер, махи — в «Силе» не в тяжёлом диапазоне: 10–12
   повторов умеренным весом, как в «Массе» (было: разводка, пуловер и сведение в кроссовере 6–8 «тяжело», Игорь 17).
   Длинный рычаг в разведениях — нагрузка на плечо: Fees M. et al., Am J Sports Med 1998; 26(5):732–742 — то же основание,
   что у красной метки «плечи» (09f-joint-stress.js). Остальные прицельные в «Силе» — 8–10 повторов с запасом, без «тяжело»
   (GOALS.strength.reps.i; было 6–8 «тяжело» у тяги к лицу, сведения ноги, икр и скручиваний — Игорь 16): вспомогательные — не
   тяжелее 8ПМ (NSCA Essentials, гл. 17 — по пересказу учебника CSCS, как пример для гипертрофии); 8–10 с запасом 1–2 — это
   9–12ПМ. */
const LEVER_ISO = new Set(['fly', 'pullover', 'raise']);
/* 4.128 (Игорь Н2): в «Силе» профилактика плеча и лопатки (вращение плеча наружу, тяга к лицу, обратные разведения, Y-T-W, «снежные
   ангелы», лодочка), корпус (пресс) и мелкие мышцы (предплечья) — 12–15 повторов лёгким весом, без «тяжело». Было: «Вращение плеча
   наружу на блоке 2 × 5–8» с подсказкой «подберите вес, с которым 5–8 повторов получаются», лодочка и планка с подъёмом на руки
   2 × 5–8 — меньше повторов, чем в любой другой цели. Основания: NSCA Essentials, 2016, гл. 17 (по пересказу с цитатами, см.
   MAIN_LIFTS): выносливость мышц — 12 повторов и больше, вспомогательные — не тяжелее 8ПМ; манжета плеча — небольшие мышцы, берут
   лёгкий вес на 12–20 повторов (так уже сказано в карточке вращения плеча). Подвижность и стабилизация (схема ctrl) в «Силе» — те же
   12–15 (GOALS.strength.ctrl), свои повторы турецкого подъёма и мельницы (doseReps) — как раньше */
const STRENGTH_LIGHT_REPS = '12–15', STRENGTH_LIGHT_P = new Set(['rear', 'extrot']);
const strengthLight = ex => S.goal === 'strength' && !ex.kind && ex.g !== 'cardio' && !ex.doseReps && (STRENGTH_LIGHT_P.has(PATTERN[ex.id]) || ex.g === 'abs' || ex.g === 'forearms');
/* Не больше пяти подходов одного упражнения (решение владельца по плану 4.112, п. 4.115-3: «не больше четырёх-пяти»;
   Игорь 4, 5: «жим стоя 6, брусья 6, тяга гири 6», обратные отжимания 6 × 6–10, день рук из четырёх упражнений по 5–6
   подходов). Объём сверх этого — вторым упражнением под другим углом, а не шестым подходом того же: Kassiano W. et al.,
   J Strength Cond Res 2022; 36(6):1753–1762 (аннотация) — плановая смена упражнений улучшает прирост отдельных частей мышцы;
   ACSM 2009 (Ratamess et al., с. 694) — опытным 3–6 подходов на упражнение, NSCA Essentials, гл. 17 (по пересказу учебника
   CSCS) — 3–6 для гипертрофии: 5 — внутри этих рамок, число — наше. В программе на неделю обычная неделя у многосуставных — на
   подход ниже (4), прибавка недель «Нагрузка» и «Пик» — до пяти (так и сказано в тексте недели) */
/* переноска (прогулка фермера) — не больше трёх заходов: упражнение на хват и корпус, а не на рост мышц; больше — и в дне «Тяга»
   предплечья набирали больше спины (Игорь 22: 5 × 30 м). Число — наше */
const EX_TOP = {c:5, i:5, dist:3};
/* потолок подходов строки: таблица Прилепина (setsMax) и потолок упражнения (setsTop) */
const topOf = rx => Math.min(rx.setsMax || 99, rx.setsTop || 99, 6);
/* extra — подходов сверх обычного или меньше (доводка объёма недели, volTopUp): до недели цикла, не меньше 2 и не выше потолка
   упражнения (EX_TOP).
   opts.assist — тяжёлая база сверх двух за тренировку (heavyKeep, buildPlanAt): дозируется как вспомогательное
   многосуставное «Силы» — 3×6–8, отдых 2 мин, процент по своим повторам (≈75–81%, ниже 80%). */
function prescribe(ex, week, E, extra = 0, opts = {}) {
  const G = GOALS[S.goal];
  /* схема по типу упражнения (schemeOf): тяжёлая база, махи и многосуставные вне «Силы» дозируются как многосуставные,
     подвижность и стабилизация, прицельные и многосуставные без тяжёлого максимума в «Силе» — как вспомогательные */
  /* ноги только с гантелями или гирей — не тяжёлая база: вес держат руки, и набор гантелей ограничен — 3–5 повторов при 80–88%
     ими не набрать (Игорь 12: дома «румынская тяга с гантелями» 4 × 3–5 при 81–88%). Дозировка — как у многосуставных без
     тяжёлого максимума (гоблет): в «Силе» 6–8, без процента. Правило наше, источника не искали — это о снаряде, а не о методике */
  const dbLegs = schemeOf(ex) === 'heavy' && !!E && (LEG_G.has(ex.g) || LEG_P.has(PATTERN[ex.id])) && chosenEquip(ex, E).length > 0 && chosenEquip(ex, E).every(id => id === 'db' || id === 'kb');
  const sch0 = dbLegs ? 'mod' : schemeOf(ex), assist = !!opts.assist && sch0 === 'heavy' && !!G.mod && !begStrength(sch0);
  const sch = assist ? 'mod' : sch0, strongMod = sch === 'mod' && !!G.mod, ecc = sch === 'ecc' ? ECC[ex.id] : null;
  const t = ex.kind || ex.g === 'cardio' ? ex.type : sch === 'heavy' || sch === 'ballistic' || (sch === 'mod' && !strongMod) ? 'c' : 'i';
  let sets = ecc ? ecc.sets : strongMod ? G.mod.sets : G.sets[t];
  /* потолок подходов упражнения (EX_TOP): удержания и дистанция — как прицельные */
  const top = ex.kind === 'dist' ? EX_TOP.dist : EX_TOP[ex.kind ? 'i' : t] || EX_TOP.i, addable = (t === 'c' || strongMod) && !ecc;
  if (S.level === 'beg') sets = Math.max(2, sets - 1);
  if (S.level === 'adv' && (t === 'c' || ecc)) sets = Math.min(top, sets + 1);
  if (extra) sets = Math.max(2, Math.min(top, sets + extra));
  /* в программе на неделю — обычная неделя на подход ниже потолка: в неделях «Нагрузка» и «Пик» есть куда прибавить подход */
  sets = Math.min(S.mode === 'program' && addable ? top - 1 : top, sets);
  const bs = begStrength(sch), lever = S.goal === 'strength' && t === 'i' && sch === 'iso' && LEVER_ISO.has(PATTERN[ex.id]);
  const light = t === 'i' && sch === 'iso' && strengthLight(ex);
  let reps = ecc ? ecc.reps : sch === 'ctrl' ? ex.doseReps || G.ctrl : sch === 'ballistic' ? G.ball : strongMod ? G.mod.reps : bs ? BEG_STRENGTH.reps : lever ? GOALS.mass.reps.i : light ? STRENGTH_LIGHT_REPS : G.reps[t], unit = 'повт.';
  if (ex.kind === 'time') { reps = S.level === 'beg' && ex.g !== 'cardio' ? BEG_HOLD : G.time; unit = ''; }
  /* «Бережно»: кардио-тренажёр — одним отрезком 10 минут в ровном темпе, а не 2–3 × 20–30 с с отдыхом по две минуты
     (Елена 6: «20 секунд шага и две минуты стоять», а техника той же карточки — «начните с 2–3 минут ходьбы»). ACSM: аэробную
     нагрузку можно делать одним отрезком или несколькими по 10 минут и больше (Garber et al., MSSE 2011, табл. 1 — по
     пересказу Kravitz L., unm.edu; сам текст не открылся). В круговой — по-прежнему время станции. */
  /* 4.119 (Елена 7): и при отметках, при которых темп кардио — умеренный (calm ниже: давление и сердце, боль в груди, обмороки,
     после операции на колене, грыжа диска), при любой цели — интервалы 4 × 20–30 с с отдыхом 3 мин задуманы для высокого темпа,
     а 20 с спокойных педалей и 3 мин стоя — не кардио. Как в «Бережно»: одним отрезком в ровном умеренном темпе (то же
     основание — Garber et al. 2011) */
  const heartOn = typeof ensureHealth === 'function' && ensureHealth(S).some(id => ['heart', 'chest', 'dizzy'].includes(id));
  const calm = S.goal === 'gentle' || heartOn || (typeof protectOn === 'function' && protectOn(S).some(id => id === 'kneeOp' || id === 'disc'));
  const cardioRun = ex.g === 'cardio' && ex.kind === 'time' && ex.eq.length && calm && S.format !== 'circuit';
  if (cardioRun) { sets = 1; reps = CARDIO_GENTLE; }
  if (ex.kind === 'dist') { reps = G.dist; unit = ''; }
  const bodyweight = !ex.eq.length && !(ex.opt || []).length;
  /* процент от 1ПМ — только у тяжёлой базы (schemeOf: heavy): штанга, гантели, тренажёр, блок обеими руками или ногами.
     Для резины, противовеса, собственного веса, гири одной рукой и подвижности — запас повторов без процента:
     подбирается натяжение ленты, противовес, вариант упражнения или вес, с которым держится техника. */
  const pct = sch0 === 'heavy' && S.goal !== 'gentle';
  const band = ex.eq.length && ex.eq.every(g => g.every(id => id === 'band')), assisted = ex.eq.some(g => g.includes('gravitron'));
  const how = band ? 'натяжение ленты: ' : assisted ? 'противовес: ' : weighable(ex, E) ? '' : 'вариант полегче или посложнее: ';
  const easy = band ? 'натяжение ленты: слабее обычного, не до предела' : assisted ? 'противовес: больше обычного, не до предела' : weighable(ex, E) ? 'лёгкий вес, не до предела' : 'вариант полегче, не до предела';
  /* запас повторов — из reserveOf (он же в подсказке первой записи и в описании недели); rir — в дозировку.
     Простое правило — первым, процент от максимума на 1 повтор — в скобках, для тех, кто его знает */
  const rir = reserveOf(week);
  const tail = rir ? reserveDo(rir) + (S.goal === 'gentle' ? ', без боли' : '') : NEAR_LIMIT;
  const withPct = (s, p) => `${s} (${pctText(p)})`;
  const fixed = ecc ? ECC_LOAD : sch === 'ctrl' ? CTRL_LOAD + (S.goal === 'gentle' ? ', без боли' : '') : sch === 'ballistic' ? BALL_LOAD : '';
  /* процент — по повторам и запасу (pctNums); в разгрузку — на 10–15% ниже первой недели */
  const pctFor = r => week && week.deload ? (n => [Math.round(n[0] * DELOAD_PCT[0]), Math.round(n[1] * DELOAD_PCT[1])])(pctNums(r, reserveOf(WEEKS[0]))) : pctNums(r, rir);
  const pctN = pct ? pctFor(reps) : null;
  let load = fixed || (pct ? withPct(tail, pctStr(pctN)) : sch === 'mod' ? how + tail : lever ? (rir ? `умеренный вес, ${tail}` : 'умеренный вес, ' + NEAR_LIMIT) : light ? 'лёгкий вес, ' + tail : !G.rir ? G.load.i : G.load.i ? `${G.load.i}, ${tail}` : tail);
  /* таблица Прилепина: в цикле первая неделя на подход короче — со второй прибавляется подход, и он тоже в границах */
  const prMax = pct && sch === 'heavy' ? prilepinSets(reps, pctN) : null;
  if (prMax) sets = Math.min(sets, prMax - (week && !week.deload ? 1 : 0));
  if (week) {
    const reserve = rir ? reserveDo(rir) : '';
    /* подходы разгрузки одного упражнения — 60% (в тренировке их делит deloadSets от первой недели) */
    if (week.deload) { sets = Math.max(1, Math.round(sets * 0.6)); if (!fixed) load = pct ? withPct('лёгкий вес, не до предела', pctStr(pctN)) : sch === 'mod' ? easy : 'лёгкий вес, не до предела'; }
    else {
      if (week.add && addable) sets = Math.min(prMax || top, top, sets + week.add);
      if (!fixed) load = pct ? withPct(reserve, pctStr(pctN)) : sch === 'mod' ? how + reserve : lever ? 'умеренный вес, ' + reserve : light ? 'лёгкий вес, ' + reserve : reserve;
    }
  }
  /* кардио ровно, а не «высокий темп» — и при отметках, а не только в «Бережно» (Елена 6: «После операции на колене» темп не
     смягчала; Михаил Аркадьевич 15: интервалы с высокой нагрузкой при отметке о сердце без оговорки). ACSM («Who needs a
     stress test before exercising», читал текст памятки): при болезни сердца без симптомов — умеренная нагрузка, к высокой —
     после разрешения врача */
  if (cardioRun) sets = 1; /* одним отрезком и на неделях цикла с добавочным подходом */
  /* 4.128: становая после приседа в том же дне (spineSecond) — два подхода во все недели цикла, в разгрузку — один */
  const spine2 = !!opts.spine2 && sch === 'heavy';
  if (spine2) sets = Math.min(sets, week && week.deload ? 1 : 2);
  if (ex.kind === 'time') load = ex.g === 'cardio' ? (calm ? 'умеренный темп: можно говорить, не задыхаясь' : 'высокий темп без потери техники') : S.goal === 'strength' ? 'с дополнительным весом или в усложнённом варианте' : 'ровно, без потери формы';
  else if (ex.g === 'cardio') load = calm ? 'плавно, в ровном темпе' : 'взрывно и в ровном темпе';
  /* дорожка при «Коленях» и «Грыже диска» — шаг без бега (treadmillWalk, 11g-gentle.js) */
  if (typeof treadmillWalk === 'function' && treadmillWalk(ex)) load = 'быстрым шагом, без бега: можно говорить, не задыхаясь';
  if (ex.kind === 'dist') load = S.goal === 'strength' ? 'максимально тяжёлые снаряды' : S.goal === 'gentle' ? 'умеренный вес, ровным шагом' : 'тяжёлые снаряды, без остановок';
  const notes = [];
  if (bodyweight && sch === 'mod' && S.goal === 'strength') notes.push('Если диапазон даётся легко, добавьте вес (например, рюкзак) или опускайтесь медленнее — за 4 с.');
  if (ex.g === 'cardio' && heartOn) notes.push('Вы отметили давление, болезни сердца, боль в груди или обмороки: ровный умеренный темп, без интервалов с высокой нагрузкой, пока их не разрешил врач.');
  /* дорожка шагом (Елена 10): техника карточки — общая, «быстро» в интервалах здесь — быстрый шаг */
  if (typeof treadmillWalk === 'function' && treadmillWalk(ex)) notes.push('При ваших отметках — только шаг: и разминка, и интервалы — быстрым и спокойным шагом, без бега.');
  /* грыжа диска — советы по технике там же (discTip, 11g-gentle.js) */
  if (typeof discTip === 'function' && discTip(ex)) notes.push(discTip(ex));
  /* махи гирей — отдых не дольше 2 мин: вес средний, подход короткий */
  const rest = ecc ? Math.max(ecc.rest, G.rest.i) : strongMod ? G.mod.rest : sch === 'ballistic' ? Math.min(120, G.rest[t]) : G.rest[t];
  /* время подхода: повтор махов ≈2 с, турецкого подъёма ≈25 с (repSec в каталоге), скандинавских — ≈5 с, остальное — по цели */
  const work = ex.kind === 'time' ? midOf(reps) : ex.kind === 'dist' ? 30 : midOf(reps) * (ex.repSec || (ecc ? ecc.sec : sch === 'ballistic' ? 2 : G.rep)) * (ex.uni ? 2 : 1);
  /* темп: у подвижности, махов, уступающих и кардио его нет (медленно и под контролем; мах и прыжок — одним движением);
     быстрое усилие «Силы» — только у тяжёлой базы, у остальных (разводка, махи в стороны, отжимания) — подъём за 1 с */
  const tempo = ex.kind || ecc || sch === 'ctrl' || sch === 'ballistic' || sch === 'cardio' ? null : sch !== 'heavy' && /X/.test(G.tempo) ? '2-0-1-0' : G.tempo;
  /* pctN — процент этой строки нагрузки; loadAt(r) — та же строка для других повторов (круговая: свои повторы, buildPlanAt);
     setsMax — потолок подходов по таблице Прилепина (уступка по времени и пары суперсета его не превышают) */
  const loadAt = pct && !fixed && ex.kind !== 'time' && ex.kind !== 'dist' ? r => withPct(week && week.deload ? 'лёгкий вес, не до предела' : week ? (rir ? reserveDo(rir) : NEAR_LIMIT) : tail, pctStr(pctFor(r))) : null;
  /* потолок для уступок по времени (applyDose): в программе у многосуставных в обычной неделе и «Входе» — на подход ниже */
  const setsTop = spine2 ? 2 : S.mode === 'program' && addable && !(week && week.add) ? top - 1 : top;
  /* run — кардио одним отрезком: «отдых» после единственного отрезка не пишется (4.119, Михаил Аркадьевич 6) */
  const rx = {sets, reps, unit, rest, load, rir, tempo, notes, work, uni:!!ex.uni, scheme:sch, pctN, loadAt, setsMax:prMax || null, setsTop, assist, ...(cardioRun ? {run:true} : {}), ...(spine2 ? {spine2:true} : {}), ...(addable && !spine2 ? {wkAdd:true} : {})};
  return S.format === 'static' && staticOk(ex) ? staticRx(rx, ex, week, E) : rx;
}

/* Порядок, заданный человеком кнопками ↑ ↓ (swaps.__order): список номеров упражнений (slot). Кого в списке нет
   (новое после замены или подбора), остаются на своих местах по правилам после упорядоченных. */
function byOrder(units, order, slotOf) {
  if (!Array.isArray(order) || !order.length) return units;
  const pos = new Map(order.map((s, i) => [s, i])), rank = u => { const r = slotOf(u).map(s => pos.get(s)).filter(v => v !== undefined); return r.length ? Math.min(...r) : Infinity; };
  return units.map((u, i) => [u, rank(u), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0]);
}

/* круговая без штанги: тот же инвентарь места без неё */
function noBarbell(E) { const o = new Set(E); o.delete('bb'); return o; }
/* снаряды, к которым в круге нужно перейти: скамьи, турник и стойки, тренажёры (EQUIP.cat); свободные веса — под рукой */
const FIXED_EQ = new Set(EQUIP.filter(e => e.cat !== 'free').map(e => e.id)), CIRC_MOVE = 30;
/* подходов упражнения для счёта недели — обычная неделя (без нагрузки, пика и разгрузки), с уступкой по времени; в круговой —
   круги (как в gvol) */
function volSets(ex, E, dose, extra = 0, assist = false, spine2 = false) {
  if (S.format === 'circuit') { const c = GOALS[S.goal].circ; let r = c.rounds + (S.level === 'beg' ? -1 : S.level === 'adv' ? 1 : 0); r = doseRounds(r, dose); return Math.max(2, r); }
  return applyDose(prescribe(ex, null, E, extra, {assist, spine2}), dose).sets;
}
/* Доводка объёма дня недельной программы подходами — как у методиста:
   · главное многосуставное дня — первое тяжёлое на ноги и первое тяжёлое на верх в порядке тренировки (если тяжёлого
     нет — первое многосуставное) — не опускается ниже трёх подходов (у кого обычных меньше трёх — не урезается);
   · недобор: прицельным и упражнениям на ноги групп, которым до цели дня (aim) не хватает подхода, — +1 подход, если ни
     одна их группа не выйдет выше «много»; если у главного многосуставного меньше трёх подходов — прицельному не больше,
     чем у него;
   · перебор (группа выше «много»): подход меньше сначала у прицельных и вспомогательных, потом у второго многосуставного,
     и только потом у главного — до трёх; внутри одного ряда — у того, что больше нагружает группу; не меньше двух
     подходов и не больше двух снятых; если так тяг стало меньше жимов — подход меньше и у жима;
   · прибавка прицельному отменяется, если у главного меньше трёх подходов и стало меньше, чем у прицельного.
   Жимы и тяги верха в недоборе не трогаются: их баланс подобран по подходам. В классике и суперсетах; в круговой одно
   число кругов на все станции, в статодинамике серии заданы методом. Счёт — по подбору до замен, обычной недели: в неделях
   цикла доводка та же. Было (4.104.0, «верх / низ» ×4, «Низ Б»): приседания со штангой и румынская на одной ноге 2×6–10 при
   икрах 4×10–12. */
const LEG_G = new Set(['quads', 'glutes', 'hams', 'adductors', 'calves']), LEG_P = new Set(['squat', 'hinge', 'lunge', 'bridge']);
const isCompound = ex => ex.type === 'c' && ex.g !== 'abs' && ex.g !== 'cardio' && !ex.kind && !['ctrl', 'ballistic', 'ecc'].includes(schemeOf(ex));
/* новичку и в «Бережно» прицельное — не больше подходов, чем у главного многосуставного дня, всегда (Игорь 23: новичку «Дровосек»
   4 подхода при приседе 3; ACSM 2009, с. 691 — новичку 1–3 подхода на упражнение) */
const isoLow = () => S.level === 'beg' || S.goal === 'gentle';
/* главные многосуставные дня: первое тяжёлое на ноги и первое тяжёлое на верх в порядке тренировки */
function mainCompounds(list) {
  const order = orderClassic(list).filter(isCompound), lower = ex => LEG_G.has(ex.g) || LEG_P.has(PATTERN[ex.id]);
  const first = test => order.find(ex => test(ex) && schemeOf(ex) === 'heavy') || order.find(test);
  return new Set([first(lower), first(ex => !lower(ex))].filter(Boolean));
}
/* keep — упражнения, которые закрывают вид движения недели этого дня (квота, KINDS): у них, как у главного, не меньше трёх
   подходов — вид движения засчитывается рабочей работой, а не одним-двумя подходами (Игорь 2) */
function volTopUp(list, vol, E, dose, asg = new Set(), keep = new Set(), sp2 = null) {
  const add = list.map(() => 0);
  if (!vol || S.format === 'circuit' || S.format === 'static') return add;
  const memo = list.map(() => ({})), sets = (ex, k) => memo[k][add[k]] ?? (memo[k][add[k]] = volSets(ex, E, dose, add[k], asg.has(ex), ex === sp2)), share = list.map(groupShare), proj = {...vol.have};
  list.forEach((ex, k) => { for (const [g, x] of Object.entries(share[k])) proj[g] = (proj[g] || 0) + x * sets(ex, k); });
  const mains = mainCompounds(list), isMain = k => mains.has(list[k]) || keep.has(list[k]);
  /* ниже скольких подходов не урезать: главное — 3 (или обычное, если оно меньше), остальные — 2 */
  /* у тяжёлой базы «Силы» первая неделя цикла на подход короче (таблица Прилепина, setsMax) — у главного порог на подход выше,
     чтобы и в неделе «Вход» было три подхода (как capTrim и weekTrim) */
  const prl = list.map(ex => S.format === 'classic' || S.format === 'superset' ? (prescribe(ex, null, E, 0, {assist:asg.has(ex), spine2:ex === sp2}).setsMax ? 1 : 0) : 0);
  const base = list.map((ex, k) => volSets(ex, E, dose, 0, asg.has(ex), ex === sp2)), floor = k => isMain(k) ? Math.min(3 + prl[k], base[k]) : 2;
  const mainMin = () => mains.size ? Math.min(...list.map((ex, k) => isMain(k) ? sets(ex, k) : Infinity)) : Infinity;
  const step = (k, d) => { const s0 = sets(list[k], k); add[k] += d; const s1 = sets(list[k], k); for (const [h, x] of Object.entries(share[k])) proj[h] = (proj[h] || 0) + x * (s1 - s0); return s1 !== s0; };
  const free = ex => !sideOf(ex) && !ex.kind && ex.g !== 'cardio';
  list.forEach((ex, k) => {
    if (!free(ex)) return;
    const g = ex.g, s0 = sets(ex, k);
    if ((proj[g] || 0) > vol.hi && s0 > floor(k)) step(k, -1);
    else if (vol.aim[g] !== undefined && (proj[g] || 0) <= vol.aim[g] - 1 && s0 < (EX_TOP[ex.type === 'c' && !ex.kind ? 'c' : 'i']) && (ex.type !== 'i' || (mainMin() >= 3 && !isoLow()) || s0 + 1 <= mainMin())
      && Object.entries(share[k]).every(([h, x]) => (proj[h] || 0) + x <= vol.hi)) step(k, 1);
  });
  /* перебор: прицельные и вспомогательные → второе многосуставное → главное */
  const tier = k => !isCompound(list[k]) ? 0 : isMain(k) ? 2 : 1;
  const sideSets = sd => list.reduce((a, ex, k) => a + (sideOf(ex) === sd ? sets(ex, k) : 0), 0);
  const cut = k => !list[k].kind && list[k].g !== 'cardio' && add[k] > -2 && sets(list[k], k) > floor(k);
  for (let n = 0; n < 8; n++) {
    const g = Object.keys(proj).filter(h => proj[h] > vol.hi).sort((a, b) => proj[b] - proj[a])[0]; if (!g) break;
    const pushes = sideSets('push');
    const k = list.map((ex, i) => i).filter(i => share[i][g] && cut(i) && (pushes || sideOf(list[i]) !== 'pull'))
      .sort((a, b) => tier(a) - tier(b) || share[b][g] - share[a][g] || sets(list[b], b) - sets(list[a], a))[0];
    if (k === undefined || !step(k, -1)) break;
    if (sideOf(list[k]) === 'pull' && sideSets('pull') < sideSets('push')) {
      const p = list.map((ex, i) => i).filter(i => sideOf(list[i]) === 'push' && cut(i)).sort((a, b) => tier(a) - tier(b) || sets(list[b], b) - sets(list[a], a))[0];
      if (p === undefined) { step(k, 1); break; }
      step(p, -1);
    }
  }
  /* у главного меньше трёх подходов — прицельному прибавка не больше, чем у него */
  const mm = mainMin();
  if (mm < 3) list.forEach((ex, k) => { if (ex.type === 'i' && add[k] > 0 && sets(ex, k) > mm) step(k, -add[k]); });
  return add;
}
/* ---------- сборка одной тренировки ----------
   buildPlan (11j-duration.js) — с учётом времени на тренировку: подбирает число упражнений и дозировку и собирает план
   здесь. ctx.dose — уступка по времени: s — подходов (кругов, серий) больше или меньше (отдых не меняется, 4.121);
   ctx.fitBase — оценка для подбора по времени: без облегчений (разгрузочная неделя, «облегчить тренировку», мышцы
   восстанавливаются) — они уменьшают уже подобранную тренировку, а не добавляют в неё упражнения */
function buildPlanAt(ctx = {}) {
  /* свой план: упражнения и порядок задал человек; мышцы — только подсказка для подбора */
  const custom = S.mode === 'custom' && !ctx.groups ? customOf() : null;
  /* тренировка на сегодня по журналу: группы уже в S.groups, отсюда — доли групп, отдых и облегчение (13d-muscle-load.js) */
  const lp = !custom && !ctx.groups && S.mode === 'single' ? logPickCtx() : null;
  const base = !!ctx.fitBase, dose = ctx.dose || null;
  /* неделя цикла своего плана — та, из которой он сохранён (Марина 3): запас и процент в строке нагрузки — как в программе */
  const groups = ctx.groups || S.groups, count = custom ? custom.items.length : ctx.count || (lp ? lp.count : S.count), week = base ? null : ctx.week || (custom && custom.week ? WEEKS[custom.week - 1] || null : null);
  const sw = custom ? {} : ctx.swaps || {};
  /* круговая (кроме своего плана) — без штанги: становая, присед и жим штанги «до последнего чистого повтора» с 15 с на
     переход — техника разваливается от усталости, а страховать некому (Марина п. 15). В круг — тренажёры, гантели, гиря,
     лента, вес тела: ACSM, Ratamess et al., MSSE 2009; 41(3):687–708 — круговая для выносливости мышц с лёгкой и средней
     нагрузкой; NSCA Essentials, 2016, гл. 17 — в круговой станции с коротким отдыхом, тяжёлые основные упражнения —
     отдельно и со свежими силами. Румынская тяга в круге — с гантелями */
  const noBar = S.format === 'circuit' && !custom, E = noBar ? noBarbell(effEquip(S.equip)) : effEquip(S.equip);
  /* приводящие (своя группа с 4.109) в зерно не входят: у настроек прежних версий, к которым они прибавлены (cleanSettings),
     тот же вариант подбора */
  const rand = rng((ctx.seed ?? S.seed) * 9973 + count * 31 + groups.filter(g => g !== 'adductors').length * 7);
  if (custom && !custom.items.length) return {empty:'custom', groups};
  if (!groups.length && !custom) return {empty:'groups'};
  /* программа другого места: подбор под его инвентарь, затем недоступное здесь заменяется аналогами;
     в своём плане так же заменяется то, чего нет в этом месте */
  const ref = custom ? null : programEquip(), PE = ref ? (noBar ? noBarbell(effEquip(ref)) : effEquip(ref)) : E;
  /* подбор дня недельной программы: объём недели и жимы/тяги прошлых дней (buildProgram) */
  const vsets = new Map(), vs = ex => { let n = vsets.get(ex); if (n === undefined) vsets.set(ex, n = volSets(ex, PE, dose)); return n; };
  const wk = ctx.vol ? {weights:ctx.vol.weights, vol:{have:ctx.vol.have, aim:ctx.vol.aim, hi:ctx.vol.hi, sets:vs}, pp:ctx.pp} : ctx.pp ? {pp:ctx.pp} : null;
  const pk = custom ? null : pickExercises(PE, rand, groups, count, ctx.avoid, {...(lp || wk || {}), sets:vs, need:ctx.need, again:ctx.again, soft:ctx.soft, chain:ctx.chain, mains:ctx.mains});
  let picked = custom ? custom.items.map(it => EXI[it.id]) : pk.picked;
  /* «можно здесь»: есть инвентарь, и упражнение не нагружает суставы, которые бережём (11g-gentle.js) */
  const usable = ex => available(ex, E) && fitsBody(ex);
  const pool = EX.filter(usable);
  const subs = new Map(), lost = [];
  let slots = picked.map((_, i) => i);
  if (ref || custom) {
    const lvlMax = custom ? 3 : S.level === 'beg' ? 2 : 3, used = new Set(picked.filter(usable).map(ex => ex.id));
    const keep = [], fit0 = custom ? swapFits : b => swapFits(b) && !begOff(b, E), ok = S.format === 'static' ? b => staticOk(b) && fit0(b) : fit0;
    picked = picked.map((ex, i) => {
      if (usable(ex)) { keep.push(i); return ex; }
      const alt = analogsFor(ex, E, {exclude:used, lvlMax, limit:1, ok})[0];
      if (!alt) { lost.push(ex); return null; }
      const why = available(ex, E) ? unfitWhy(ex) : '';
      used.add(alt.ex.id); subs.set(alt.ex, {from:ex, note:[why, alt.note].filter(Boolean).join(' · ')}); keep.push(i); return alt.ex;
    }).filter(Boolean);
    slots = keep;
  }
  /* подбор до замен: по нему неделя обходит повторы (buildProgram), и замена в одном дне не меняет другие дни */
  const picks = picked.map(ex => ex.id), demPick = custom ? new Set() : heavyDemote(picked, PE);
  /* становая после приседа в том же дне — два подхода (spineSecond, 4.128); по подбору до замен */
  const sp2Pick = custom || !ctx.spine2 ? null : spineSecond(picked, demPick);
  /* по одному многосуставному на каждый вид движения, который этот день закрывает (квота недели, buildProgram) — рабочие подходы */
  const kindEx = new Set();
  if (!custom) for (const k of ctx.need || []) { const ex = picked.find(x => KIND_TEST[k] && KIND_TEST[k](x) && isCompound(x)); if (ex) kindEx.add(ex); }
  /* и вспомогательные группы дней «Жим» и «Тяга» (dayExtra): у них, как у главного, не меньше трёх подходов, пока потолок
     тренировки срезает другие (было: махи в стороны первыми урезались до двух подходов при пяти подходах жима стоя) */
  /* в суперсетах — нет: подходы пары общие, и пара «махи + разгибание рук» с полом в три подхода не срезалась — трицепс 11,5 и
     спина 12–13 при потолке 11 (общая сборка 4.121) */
  const keepEx = new Set(kindEx);
  if (!custom && !lp && S.format !== 'superset') for (const k of dayExtra(new Set(groups), count)) { const ex = picked.find(x => KIND_TEST[k](x)); if (ex) keepEx.add(ex); }
  /* доводка объёма недели подходами — по номеру упражнения (после замены та же) */
  const extra = !custom && ctx.vol ? volTopUp(picked, ctx.vol, PE, dose, demPick, keepEx, sp2Pick) : picked.map(() => 0);
  /* замены записаны по номеру упражнения (slot): в программе другого места часть упражнений может не войти в план */
  const swappedK = new Set();
  for (const [i, id] of Object.entries(sw)) {
    const ex = EXI[id], k = slots.indexOf(+i);
    if (k >= 0 && picked[k] && ex && usable(ex) && !picked.includes(ex)) { picked[k] = ex; swappedK.add(k); }
  }
  /* «Заменить» в классике: у остальных упражнений подходы те же, что в плане до замены (без неё — тот же подбор); потолок
     тренировки срезает только у замены. Было: тягу заменили приседом с гирей — и у жима лёжа стало 2 подхода вместо 4
     (баланс жимов и тяг считался заново) */
  const base0 = !custom && swappedK.size && S.format === 'classic' && !ctx.noSwapBase ? buildPlanAt({...ctx, swaps:{}, noSwapBase:true}) : null;
  if (!picked.length) return {empty:'none', pool, groups, lost};
  const G = GOALS[S.goal];
  /* не больше двух тяжёлых упражнений за тренировку (heavyDemote); разгрузка — 60% подходов первой недели (deloadSets).
     После «Заменить» тяжёлые — те же, что до замены (heavySwap) */
  const dem = custom ? new Set() : heavySwap(picked, picks.map(id => EXI[id]), demPick);
  /* после «Заменить» — по тому, что в плане: замена приседа снимает и правило двух подходов становой */
  const sp2 = custom || !ctx.spine2 ? null : spineSecond(picked, dem);
  const dlNorm = week && week.deload && !custom && S.format !== 'circuit' && S.format !== 'static'
    ? picked.map((ex, k) => applyDose(prescribe(ex, WEEKS[0], E, extra[k], {assist:dem.has(ex), spine2:ex === sp2}), dose).sets) : null, dl = dlNorm && deloadSets(dlNorm);
  /* после перерыва — подходов меньше и без процента от прежнего максимума (15-autoreg.js: layoffRx); в своём плане — тоже
     (4.120), поверх его подходов */
  const layNow = !base && typeof layoffInfo === 'function' ? layoffInfo() : null;
  const items = picked.map((ex, k) => {
    const slot = slots[k]; let dosed = applyDose(prescribe(ex, week, E, extra[k], {assist:dem.has(ex), spine2:ex === sp2}), dose);
    /* sets0 — подходы обычной недели (без нагрузки, пика и разгрузки): по ним потолок тренировки и недели (capTrim, weekTrim,
       weekFill) — правка одна на все недели цикла, и неделя 2 так и прибавляет подход */
    const sets0 = week && !dosed.static ? applyDose(prescribe(ex, null, E, extra[k], {assist:dem.has(ex), spine2:ex === sp2}), dose).sets : dosed.sets;
    /* setsW1 — подходы первой недели: правки потолка и недели (setsStep) идут и по ним, и разгрузка пересчитывается от них
       (deloadRefit) */
    if (dl && !dosed.static) dosed = {...dosed, sets:dl[k], setsW1:dlNorm[k]};
    dosed = {...dosed, sets0};
    const rx = base ? dosed : custom ? applyLight(dosed, ex) : layoffRx(applyLight(dosed, ex), layNow);
    if (lp && lp.light.has(ex.g) && !base) easeRx(rx);
    const eqIds = chosenEquip(ex, E);
    return {ex, slot, rx:custom ? layoffRx(customRx(rx, custom.items[slot], ex, eqIds, custom), layNow) : rx, name:exName(ex, E), eqLine:equipLine(ex, E), eqIds, has:propHas(ex, E), sub:subs.get(ex) || null};
  });
  const bySlot = new Map(items.map(it => [it.ex, it]));
  let blocks = [], minutes = 0, totalSets = 0, trimmed = false;
  if (S.format === 'classic' || S.format === 'static') {
    const ord = byOrder((custom ? picked : orderClassic(picked, dem)).map(ex => bySlot.get(ex)), custom ? null : ctx.order, it => [it.slot]);
    ord.forEach((it, i) => { it.label = String(i + 1); });
    blocks = [{kind:'list', items:ord}];
    if (!custom && S.format === 'classic' && base0 && base0.items) {
      const by = new Map(base0.items.map(it => [it.slot, it])), same = it => by.get(it.slot) && by.get(it.slot).ex === it.ex;
      for (const it of ord) if (same(it)) { const b = by.get(it.slot).rx; it.rx.sets = b.sets; it.rx.sets0 = b.sets0; if (b.setsW1 != null) it.rx.setsW1 = b.setsW1; }
      const us = ord.map(it => ({items:[it]}));
      trimmed = capTrim(us, groups, new Set(us.filter(u => !same(u.items[0]))), keepEx);
    } else if (!custom && S.format === 'classic') { const us = ord.map(it => ({items:[it]})); trimmed = capTrim(us, groups, null, keepEx); ppBalance(us, groups); }
    if (dl && !base0) deloadRefit(blocks);
    for (const it of ord) { minutes += it.rx.static ? staticSeconds(it.rx) : it.rx.sets * (it.rx.work + it.rx.rest) + 60; totalSets += it.rx.sets; }
  } else if (S.format === 'superset') {
    /* в своём плане пары — соседние упражнения по порядку человека; «не в паре со следующим» (ss: false) — отдельное
       упражнение со своим отдыхом (customPairs, 11d-custom.js); подходов у каждого — свои (было: в паре с тягой на 5
       подходов жим «8/5/3/1» становился «5 × 8/5/3/1» с лишним синглом, Руслан 6); в подобранном — поровну, по большему,
       но не выше потолка таблицы Прилепина у тяжёлой базы (setsMax) */
    const pairs = custom ? customPairs(picked, k => custom.items[slots[k]]) : byOrder(pairSupersets(picked, ex => ssSolo(bySlot.get(ex)), dem), ctx.order, pr => pr.map(ex => bySlot.get(ex).slot));
    pairs.forEach((pr, pi) => {
      const L = String.fromCharCode(65 + pi);
      const its = pr.map((ex, j) => { const it = bySlot.get(ex); it.label = pr.length > 1 ? L + (j + 1) : L; return it; });
      const most = Math.max(...its.map(it => it.rx.sets)), sets = custom ? most : Math.min(most, ...its.map(it => Math.min(it.rx.setsMax || most, it.rx.setsTop || most)));
      const most0 = Math.max(...its.map(it => it.rx.sets0)), sets0 = Math.min(most0, ...its.map(it => Math.min(it.rx.setsMax || most0, it.rx.setsTop || most0)));
      const rest = pr.length > 1 ? G.ss.rest : its[0].rx.rest;
      const w1 = its.every(it => it.rx.setsW1 != null) ? Math.min(Math.max(...its.map(it => it.rx.setsW1)), ...its.map(it => Math.min(it.rx.setsMax || 99, it.rx.setsTop || 99))) : null;
      its.forEach(it => { if (!custom) { it.rx.sets = sets; it.rx.sets0 = sets0; if (w1 != null) it.rx.setsW1 = w1; } it.rx.restShown = pr.length > 1 ? (it === its[its.length - 1] ? rest : 0) : rest; });
      blocks.push({kind:'pair', letter:L, items:its, sets, rest});
    });
    if (!custom) { const us = blocks.map(b => ({items:b.items, block:b})); trimmed = capTrim(us, groups, null, keepEx); ppBalance(us, groups); }
    if (dl) deloadRefit(blocks);
    for (const b of blocks) {
      for (let k = 0; k < b.sets; k++) { const on = b.items.filter(it => k < it.rx.sets); minutes += on.reduce((a, it) => a + it.rx.work, 0) + 15 + b.rest; }
      minutes += 60; totalSets += b.items.reduce((a, it) => a + Math.min(it.rx.sets, b.sets), 0);
    }
  } else {
    const ord = byOrder((custom ? picked : orderCircuit(picked)).map(ex => bySlot.get(ex)), custom ? null : ctx.order, it => [it.slot]);
    const c = {...G.circ};
    /* переход между станциями — реалистичный: если в круге есть тренажёр, блок, скамья или турник, до них нужно дойти
       и выставить вес — не меньше 30 с (Alcaraz P.E. et al., J Strength Cond Res 2011; 25(9):2519–2527: круговая из
       жима лёжа, разгибания ног и подъёма на носки — 35 с между подходами); гантели, гиря, лента, вес тела — под рукой,
       по цели */
    if (ord.some(it => it.eqIds.some(id => FIXED_EQ.has(id)))) c.rest = Math.max(c.rest, CIRC_MOVE);
    let rounds = c.rounds + (S.level === 'beg' ? -1 : S.level === 'adv' ? 1 : 0);
    /* время на тренировку: кругов больше или меньше (не меньше двух и не больше шести) */
    rounds = doseRounds(rounds, dose); /* новичку — до четырёх кругов (4.122, 11j-duration.js) */
    /* разгрузка — 60% кругов (как подходов в классике: «примерно на 40% меньше») */
    if (week && week.deload) rounds = Math.round(rounds * 0.6);
    rounds = Math.max(2, rounds);
    if (AR.light && S.mode !== 'program' && !base) rounds = Math.max(1, Math.round(rounds * .6));
    ord.forEach((it, i) => {
      it.label = String(i + 1);
      it.rounds = rounds;
      /* подвижность и стабилизация в круге — со своими повторами (ролик для пресса — не 15–20) */
      if (!it.ex.kind && it.rx.scheme !== 'ctrl' && !(custom && custom.items[it.slot]?.reps)) it.rx.reps = c.reps;
      /* процент — по повторам круга (было: «Сила» в круговой — 6–8 повторов при «≈80–90%», Игорь 9) */
      if (it.rx.loadAt) it.rx.load = it.rx.loadAt(it.rx.reps);
      it.rx.circ = true;
      it.rx.work = it.ex.kind === 'time' ? c.work : it.ex.kind === 'dist' ? 30 : midOf(it.rx.reps) * (it.ex.repSec || G.rep) * (it.ex.uni ? 2 : 1);
    });
    blocks = [{kind:'circuit', items:ord, rounds, rest:c.rest, roundRest:c.roundRest}];
    minutes = rounds * (ord.reduce((a, it) => a + it.rx.work, 0) + c.rest * (ord.length - 1)) + (rounds - 1) * c.roundRest;
    totalSets = rounds * ord.length;
  }
  const missing = groups.filter(g => !pool.some(ex => groupsOf(ex).has(g)));
  const load = {}, gvol = {}, gvolBase = {};
  for (const it of items) {
    const k = S.format === 'circuit' ? blocks[0].rounds : it.rx.sets;
    for (const m of it.ex.pri) load[m] = (load[m] || 0) + k;
    for (const m of it.ex.sec) load[m] = (load[m] || 0) + k * 0.5;
    /* дробный учёт: целевая группа — полный подход, остальные работающие — половина */
    for (const [g, x] of Object.entries(groupShare(it.ex))) gvol[g] = (gvol[g] || 0) + k * x;
  }
  /* объём подбора до замен, обычной недели (без нагрузки, пика и разгрузки): по нему следующие дни программы добирают
     объём — упражнения не меняются ни от недели к неделе, ни от замены в другом дне */
  const ppBase = {push:0, pull:0};
  for (const [k, id] of picks.entries()) {
    const ex = EXI[id], kb = volSets(ex, E, dose, extra[k], demPick.has(ex), ex === sp2Pick), sd = sideOf(ex);
    for (const [g, x] of Object.entries(groupShare(ex))) gvolBase[g] = (gvolBase[g] || 0) + kb * x;
    /* 4.128: жимы и тяги для баланса недели (день «Тяга» добирает за день «Жим») — в подходах недели «Вход» (setsInWeek): у тяжёлой
       базы «Силы» с потолком таблицы Прилепина в ней на подход меньше обычного, в «Нагрузке» тяги и так прибавляют подход */
    if (sd) ppBase[sd] += S.mode === 'program' && S.format !== 'circuit' && S.format !== 'static' && kb > 1 && prescribe(ex, null, E, extra[k], {assist:demPick.has(ex), spine2:ex === sp2Pick}).setsMax ? kb - 1 : kb;
  }
  return {blocks, items, minutes:Math.round(minutes / 60), totalSets, missing:custom ? [] : missing, load, gvol, gvolBase, ppBase, pool, E, groups, count, lost, custom:!!custom, byLog:!!lp, picks,
    capped:!!(pk && pk.capped), weekFull:!!(pk && pk.weekFull), trimmed, heavyAssist:items.filter(it => it.rx.assist).map(it => it.ex.id), kindEx};
}
/* Не больше двух тяжёлых упражнений (≥80% от максимума) за тренировку — на любые мышцы, не только на позвоночник: в «Силе»
   тяжёлая база сверх двух первых по порядку тренировки дозируется как вспомогательная (prescribe, opts.assist: 3×6–8,
   ≈75–81%). Основания: NSCA Essentials, 2016, гл. 17 — основные упражнения дня тяжёлые, остальные вспомогательные с меньшей
   нагрузкой; таблица Прилепина (PRILEPIN) — в зоне 80–89% 10–20 повторов на упражнение. Было: «Сила», опытный, «Жим» —
   жим на наклонной, узким хватом и стоя, все 6×3–5 при 80–90% (Игорь 5); присед, тяга в наклоне и жим на наклонной 5×3–5
   (Марина 13). Новичку в «Силе» 6–8 повторов (≈73–79%), в круговой и статодинамике — свои повторы: там тяжёлых нет. */
/* legHeavy ('squat' | 'hinge') — неделя с двумя днями ног и больше (buildProgram): тяжёлый присед со штангой и тяжёлая тяга с пола
   или наклон (HEAVY_SPINE) в одном дне — не оба тяжёлые; тяжёлое — legHeavy, второе — вспомогательное (3 × 6–8). 4.121 (Игорь 7):
   было «Низ А: присед 3 × 3–5, румынская тяга 3 × 3–5» подряд. Обычная схема силовых программ — тяжёлое движение дня и лёгкий
   вариант второго; основание — тот же предел тяжёлых упражнений за тренировку (NSCA, Прилепин) и утомление разгибателей спины
   (McGill, 2016). Один день ног в неделе — оба тяжёлые, как раньше: второго дня для них нет */
/* 4.128: тяжёлыми остаются только главные движения места (strengthMains: присед, жим лёжа, становая, жим стоя — или то, что их
   заменяет там, где штанги нет), не больше двух за тренировку — первые по порядку; остальная тяжёлая база — вспомогательная
   (3 × 6–8). Было (4.121): тяжёлыми оставались первое тяжёлое на ноги и первое на верх, какими бы они ни были (румынская тяга,
   тяга в наклоне, ягодичный мост, жим ногами — 3–5, а жим лёжа — 6–8; Игорь Н2), а в неделе с двумя днями ног присед и тяга с пола
   тяжёлыми шли по очереди (legHeavy) — теперь румынская тяга и наклоны не главные и тяжёлыми не бывают, а присед и становая в одном
   дне — становая в два подхода (spine2, buildPlanAt). E — инвентарь подбора */
function heavyDemote(list, E = null) {
  const out = new Set();
  if (S.goal !== 'strength' || S.level === 'beg' || S.format === 'circuit' || S.format === 'static') return out;
  const mains = new Set(strengthMains(E || effEquip(S.equip)).values());
  const heavy = orderClassic(list).filter(ex => schemeOf(ex) === 'heavy'), keep = new Set();
  for (const ex of heavy) if (mains.has(ex) && keep.size < 2) keep.add(ex);
  for (const ex of heavy) if (!keep.has(ex)) out.add(ex);
  return out;
}
/* присед и становая тяжёлыми в одном дне (главные движения, mainsSchedule) в неделе с двумя днями ног и больше: второе по порядку —
   становая после приседа — в два подхода (Starting Strength: присед 3 × 5, становая после него 1 × 5; Sims, startingstrength.com,
   2017); в программе — ctx.spine2 (buildProgram). Вернёт её или null */
function spineSecond(list, dem) {
  const heavy = orderClassic(list, dem).filter(ex => HEAVY_SPINE.has(ex.id) && ['squat', 'hinge'].includes(PATTERN[ex.id]) && schemeOf(ex) === 'heavy' && !dem.has(ex));
  return S.goal === 'strength' && S.level !== 'beg' && heavy.length >= 2 ? heavy[1] : null;
}
/* «Заменить» меняет одно упражнение: у остальных роль та же, что до замены (тяжёлое остаётся тяжёлым, вспомогательное —
   вспомогательным); новое тяжёлое — тяжёлым на месте тяжёлого и пока их не больше двух. Было: замена приседа на гоблет
   делала тяжёлым ягодичный мост (3 × 6–8 → 4 × 3–5) */
function heavySwap(list, before, demBefore) {
  const out = new Set();
  if (S.goal !== 'strength' || S.level === 'beg' || S.format === 'circuit' || S.format === 'static') return out;
  let kept = 0;
  list.forEach((ex, k) => { if (ex === before[k]) { if (demBefore.has(ex)) out.add(ex); else if (schemeOf(ex) === 'heavy') kept++; } });
  list.forEach((ex, k) => { if (ex !== before[k] && schemeOf(ex) === 'heavy') { if (demBefore.has(before[k]) || kept >= 2) out.add(ex); else kept++; } });
  return out;
}
/* подходы разгрузки: 60% от первой недели на всю тренировку (не меньше подхода на упражнение), остаток — тем, у кого
   больше дробная часть (так «примерно на 40% меньше» и выходит; было: от 0 до 50%, в «Бережно» по 2 подхода — без изменений) */
function deloadSets(norm) {
  const want = norm.map(n => n * 0.6), out = want.map(w => Math.max(1, Math.floor(w)));
  let left = Math.round(norm.reduce((a, b) => a + b, 0) * 0.6) - out.reduce((a, b) => a + b, 0);
  for (const k of want.map((w, k) => k).sort((a, b) => (want[b] - out[b]) - (want[a] - out[a]))) { if (left <= 0) break; if (out[k] < norm[k]) { out[k]++; left--; } }
  return out;
}
/* Разгрузка после правок потолка тренировки и недели (capTrim, weekTrim, weekFill): 60% подходов первой недели с теми же
   правками (setsW1), по упражнению или паре суперсета; было: разгрузка считалась от первой недели до правок, и где неделя
   добирала подходы, разгрузка выходила больше чем на 40% меньше (новичок, «Сила», 3 дня: 19 из 39) */
function deloadRefit(blocks) {
  const units = blocks.flatMap(b => b.kind === 'pair' ? [b.items] : b.items.map(it => [it])).filter(u => u.every(it => it.rx.setsW1 != null));
  if (!units.length) return;
  const dl = deloadSets(units.map(u => u[0].rx.setsW1));
  units.forEach((u, k) => { for (const it of u) it.rx.sets = dl[k]; });
  for (const b of blocks) if (b.kind === 'pair') b.sets = Math.max(...b.items.map(it => it.rx.sets));
}
/* Потолок подходов на группу за тренировку (sessionCap): пока какая-то группа выше — подход меньше у упражнения (или пары
   суперсета), которое её нагружает: сначала то, где она целевая, среди них прицельные, потом больше подходов; не меньше двух
   подходов; если так тяг стало меньше, чем жимов, — подход меньше и у жима. Счёт — по подходам обычной недели (sets0), правка
   та же во всех неделях цикла. Вернёт true, если потолок что-то срезал или упёрся (тогда под планом — почему). */
function capTrim(units, groups, only = null, keep = null) {
  const cap = sessionCap(), sets = u => u.items[0].rx.sets0, gv = () => { const v = {}; for (const u of units) for (const it of u.items) for (const [g, x] of Object.entries(groupShare(it.ex))) if (g !== 'cardio') v[g] = (v[g] || 0) + x * it.rx.sets0; return v; };
  const G = new Set(groups), pp = G.has('back') && (G.has('chest') || G.has('shoulders'));
  const iso = u => u.items.every(it => it.ex.type !== 'c');
  /* у главного многосуставного дня (mainCompounds) меньше трёх подходов — прицельным не больше, чем у него (как volTopUp);
     само главное — не меньше трёх (у тяжёлой базы «Силы» первая неделя на подход короче, setsMax) */
  const mains = mainCompounds(units.flatMap(u => u.items.map(it => it.ex)));
  const can = u => u.items.every(it => !it.rx.static && it.ex.g !== 'cardio' && it.rx.sets0 - (it.rx.setsMax ? 1 : 0) > (mains.has(it.ex) || (keep && keep.has(it.ex)) ? 3 : 2));
  let cut = false; const stuck = new Set(), blocked = new Set();
  for (let n = 0; n < 60; n++) {
    const v = gv(), g = Object.keys(v).filter(h => v[h] > cap + 0.01 && !stuck.has(h)).sort((a, b) => v[b] - v[a])[0]; if (!g) break;
    const sh = u => Math.max(...u.items.map(it => groupShare(it.ex)[g] || 0));
    /* сначала те, у кого это целевая группа, среди них — прицельные, потом больше подходов */
    const u = units.filter(x => sh(x) > 0 && can(x) && !blocked.has(x) && (!only || only.has(x))).sort((a, b) => ((sh(b) >= 1) - (sh(a) >= 1)) || (iso(b) - iso(a)) || sets(b) - sets(a))[0];
    if (!u) { stuck.add(g); continue; }
    setsStep(u, -1); cut = true;
    if (pp && !only && ppGap(units.flatMap(x => x.items)) < 0) {
      const pushOnly = x => x.items.some(it => sideOf(it.ex) === 'push') && !x.items.some(it => sideOf(it.ex) === 'pull');
      const p = units.filter(x => x !== u && can(x) && pushOnly(x)).sort((a, b) => iso(b) - iso(a) || sets(b) - sets(a))[0];
      if (!p) { setsStep(u, 1); blocked.add(u); continue; }
      setsStep(p, -1);
    }
  }
  if (cut && !only) {
    const mm = Math.min(...units.filter(u => u.items.some(it => mains.has(it.ex))).map(sets));
    if (mm < 3) for (const u of units) if (iso(u) && sets(u) > mm) setsStep(u, mm - sets(u));
  }
  return cut || stuck.size > 0;
}
/* Тяг не меньше, чем жимов (в тренировке со спиной и грудью или плечами): небольшой перевес жимов после подбора — подход тягам
   (до 6, не выше потолка тренировки и таблицы Прилепина), иначе подход меньше у жимов (не меньше двух). Было: второй проход
   подбора выбрасывал жим целиком, если у тяжёлой тяги на подход меньше, — день без жима над головой (4.109, квота недели) */
/* 4.128: тяг не меньше, чем жимов, — в каждой неделе цикла, а не только по подходам обычной недели (sets0): в программе у тяжёлой базы
   «Силы» с потолком таблицы Прилепина (setsMax) в неделе «Вход» на подход меньше обычного, а в «Нагрузке» прибавки нет, у остальных
   многосуставных — наоборот (prescribe). Было: два главных жима дня (жим лёжа и жим стоя, по 4 подхода обычной недели) требовали восьми
   подходов тяг, хотя в «Входе» жимов 6, а в «Нагрузке» тяги и так прибавляют по подходу, — спина недели уходила выше «много» (Игорь Н8).
   setsInWeek — подходы строки в неделе w (1 — «Вход», 2 — «Нагрузка»; вне программы — sets0); ppGap — тяги минус жимы в худшей из
   этих недель */
function setsInWeek(rx, w) {
  if (S.mode !== 'program' || rx.static) return rx.sets0;
  const w1 = rx.setsMax ? Math.max(1, Math.min(rx.sets0, rx.setsMax - 1)) : rx.sets0;
  return w === 1 ? w1 : rx.wkAdd ? Math.min(rx.setsMax || EX_TOP.c, EX_TOP.c, w1 + 1) : w1;
}
function ppGap(items) {
  const at = (sd, w) => items.reduce((a, it) => a + (sideOf(it.ex) === sd ? setsInWeek(it.rx, w) : 0), 0);
  return S.mode !== 'program' ? at('pull', 0) - at('push', 0) : Math.min(at('pull', 1) - at('push', 1), at('pull', 2) - at('push', 2));
}
function ppBalance(units, groups) {
  const G = new Set(groups); if (!G.has('back') || !(G.has('chest') || G.has('shoulders'))) return;
  const all = units.flatMap(u => u.items);
  const only = (u, sd) => u.items.some(it => sideOf(it.ex) === sd) && !u.items.some(it => sideOf(it.ex) && sideOf(it.ex) !== sd);
  const cap = sessionCap(), gv = g => units.reduce((a, u) => a + u.items.reduce((b, it) => b + (groupShare(it.ex)[g] || 0) * it.rx.sets0, 0), 0);
  const mains = mainCompounds(units.flatMap(u => u.items.map(it => it.ex)));
  for (let n = 0; n < 12 && ppGap(all) < 0; n++) {
    const up = units.filter(u => only(u, 'pull') && u.items.every(it => it.rx.sets0 < topOf(it.rx) && it.rx.sets < topOf(it.rx) && !it.rx.static)
      && u.items.every(it => Object.entries(groupShare(it.ex)).every(([g, x]) => gv(g) + x <= cap + 0.01))).sort((a, b) => a.items[0].rx.sets0 - b.items[0].rx.sets0)[0];
    if (up) { setsStep(up, 1); continue; }
    /* подход меньше — сначала у второстепенного жима; главное многосуставное дня — не ниже трёх подходов в неделю «Вход» */
    const mainU = u => u.items.some(it => mains.has(it.ex)), floorOk = u => u.items.every(it => it.rx.sets0 - (mainU(u) && it.rx.setsMax ? 1 : 0) > (mainU(u) ? 3 : 2));
    const dn = units.filter(u => only(u, 'push') && floorOk(u) && u.items.every(it => !it.rx.static)).sort((a, b) => mainU(a) - mainU(b) || b.items[0].rx.sets0 - a.items[0].rx.sets0)[0];
    if (!dn) break;
    setsStep(dn, -1);
  }
}
/* подходы упражнения или пары на d: обычной недели (sets0), первой (setsW1 — в разгрузку) и этой (не меньше одного) */
function setsStep(u, d) {
  for (const it of u.items) { it.rx.sets0 += d; it.rx.sets = Math.max(1, it.rx.sets + d); if (it.rx.setsW1 != null) it.rx.setsW1 = Math.max(1, it.rx.setsW1 + d); }
  if (u.block) u.block.sets = Math.max(...u.block.items.map(it => it.rx.sets));
}

/* ---------- сборка недели ---------- */
function buildProgram() {
  const days = S.days, split = splitFor(days);
  const tmpl = SPLITS[split].days[days];
  const week = WEEKS[S.week - 1];
  let avoid = new Set(), seen = {};
  /* день «всё тело» включает мышцу акцента, даже если по шаблону её группы в этот день нет */
  const fg = S.focus && MUSCLE_GROUP[S.focus];
  const dayGroups = tid => { const g = dayTargets(tid); return DAY_T[tid].name === 'Всё тело' && fg && !g.includes(fg) ? g.concat(fg) : g; };
  /* Объём недели попадает в шкалу «мало / в норме / много» по уровню (volScale; Alex п. 25: в своей же программе «Спина 28
     и Плечи 25,5 — много, Икры 1,5 — мало»). Цель группы на неделю — 40% коридора от нижней границы; каждый день
     добирает свою долю того, что осталось до цели, поровну на оставшиеся дни с этой группой; доли групп дня — корень из веса
     группы (GROUP_W: крупные мышцы получают и вспомогательную работу) × недобор к средней доле. Выше «много» — штраф в подборе (в том числе за вспомогательную работу: жимы
     нагружают плечи и трицепс, тяги — плечи и бицепс). Счёт — по обычной неделе с уступкой по времени (gvolBase):
     в неделях нагрузки и пика упражнения те же. */
  /* цель малой группы (приводящие) — нижняя граница её шкалы: остальное она добирает в приседах и выпадах (volScaleOf) */
  /* мышцы с упором недели (WK_GROUPS_*): те, что есть хотя бы в одном дне */
  const wkG = wkGroupsOf().filter(x => tmpl.some(t => dayGroups(t).includes(x) || (DAY_T[t].name === 'Всё тело')));
  const sc = volScale(), aimOf = g => wkG.includes(g) ? volScaleOf(g).lo + (volScaleOf(g).hi - volScaleOf(g).lo) * WK_GROUPS_AIM : SMALL_G.has(g) ? volScaleOf(g).lo : sc.lo + (sc.hi - sc.lo) * 0.4;
  let have = {}, pp = {push:0, pull:0};
  /* в днях «всё тело» подбор идёт по всем группам этих дней, а группы шаблона дня — с упором: иначе икры (только в дне В)
     или бицепс (только в дне А) набирали бы недельный объём за одну тренировку */
  const fullT = t => DAY_T[t].name === 'Всё тело', fullAll = [...new Set(tmpl.filter(fullT).flatMap(dayGroups))];
  const pickGroups = t => fullT(t) ? dayGroups(t).concat(fullAll.filter(x => !dayGroups(t).includes(x)), wkG.filter(x => !dayGroups(t).includes(x) && !fullAll.includes(x))) : dayGroups(t);
  /* дни, где у мышцы с упором своё упражнение: сначала дни с ней в шаблоне, затем остальные, где она в подборе; не подряд, если можно */
  const wkDays = Object.fromEntries(wkG.map(x => {
    const el = tmpl.map((t, i) => i).filter(i => pickGroups(tmpl[i]).includes(x)), wd = SCHEDULE[days];
    const pick = [];
    for (const i of el.slice().sort((a, b) => (dayGroups(tmpl[a]).includes(x) ? 0 : 1) - (dayGroups(tmpl[b]).includes(x) ? 0 : 1) || a - b)) {
      if (pick.length >= WK_GROUPS_TIMES) break;
      if (pick.some(j => Math.abs(wd[j] - wd[i]) < 2) && el.length - pick.length > WK_GROUPS_TIMES - pick.length) continue;
      pick.push(i);
    }
    for (const i of el) if (pick.length < Math.min(WK_GROUPS_TIMES, el.length) && !pick.includes(i)) pick.push(i);
    return [x, new Set(pick)];
  }));
  /* квота видов движения недели (weekKinds): день, куда вид движения назначен, — и последний подходящий день, если он так
     и не встал раньше */
  const twice = strengthTwice(tmpl) ? TWICE_KINDS : null;
  const kinds = weekKinds(tmpl, dayGroups, twice, SCHEDULE[days]);
  let metN = {}, metO = {}, chain = new Map();
  /* сколько раз вид должен встать за неделю: основные движения «Силы» у опытного — дважды, если для них есть два дня (strengthTwice) */
  const tgtOf = k => kinds.twice && kinds.twice.has(k) ? 2 : 1;
  /* 4.128: главные движения «Силы» по дням (weekKinds: mains) — в подбор дня: сегодняшние и все (остальные в этот день не ставятся).
     Было (4.121): тяжёлые присед и тяга с пола по очереди (legHeavy) — теперь тяжёлые только главные (heavyDemote) */
  const mainsAll = new Set(kinds.mainsEx ? kinds.mainsEx.values() : []);
  /* дней с приседом или наклоном: при двух и больше становая в одном дне с приседом — в два подхода (spineSecond), при одном — оба
     тяжёлые полностью, как в 4.121: второго дня для них нет */
  const legDays = tmpl.filter(t => ['squat', 'hinge2'].some(k => KINDS[k].g.some(x => dayGroups(t).includes(x)))).length;
  /* потолок недели новичка и «Бережно» (ниже) — при заданном времени */
  const capOn = (S.level === 'beg' || S.goal === 'gentle') && !!durationOf();
  /* 4.128: ровные дни (ниже) — в неделях «всё тело» и «верх / низ» на 4 дня, в классике и суперсетах: в «жим / тяга / ноги» дни разные
     по составу (в «Тяге» три группы мышц, в «Ногах» — шесть), и ровнять их по самому короткому — терять подходы недели; в круговой
     дни ровняет число кругов (circuitEven) */
  const evenOn = capOn && (S.format === 'classic' || S.format === 'superset') && tmpl.every(t => fullT(t) || t === 'up' || t === 'lo') && (split !== 'ul' || days === 4);
  /* дни недели; ceil — верх времени дня в минутах (ровные дни, ниже) */
  /* inc — попутные подходы дней прошлой сборки этой недели (ровные дни, ниже): {группа: подходов} на день, для групп не своего дня */
  const runDays = (ceil, inc = null) => { avoid = new Set(); seen = {}; have = {}; pp = {push:0, pull:0}; metN = {}; metO = {}; chain = new Map(); return tmpl.map((tid, i) => {
    /* вид нужен в этот день, если назначен сюда (assign, assign2) или дальше дней для него меньше, чем недостаёт раз */
    const left = k => kinds.elig(k).filter(d => d >= i).length;
    /* 4.128: главное движение по расписанию — в этот день всегда (его второй раз не закрывает жим ногами прошлого дня) */
    const mainsDay = kinds.mains ? kinds.mains[i] : [];
    const need = [...new Set(kinds.assign[i].concat(kinds.assign2 ? kinds.assign2[i] : [], kinds.on.filter(k => kinds.elig(k).includes(i) && left(k) <= tgtOf(k) - (metN[k] || 0))))].filter(k => (metN[k] || 0) < tgtOf(k) || mainsDay.includes(k));
    /* второй раз — другим упражнением того же движения (TWICE_KINDS): упражнения прошлых дней плюса квоты не получают.
       soft — необязательное в этот день: второй раз или первый, у которого впереди ещё есть свой день (assign); он не вытесняет
       обязательное и не урезает подходы (fitDuration) */
    const again = new Set(need.filter(k => (metN[k] || 0) >= 1));
    /* главное движение по расписанию — обязательное и во второй раз (оно и есть второй раз приседа или жима лёжа) */
    const soft = new Set(need.filter(k => !mainsDay.includes(k) && (again.has(k) || (!kinds.assign[i].includes(k) && left(k) > 1))));
    const mainsOnDay = new Set(mainsDay.map(k => kinds.mainsEx.get(k)).filter(Boolean)), mains = mainsAll.size ? {all:mainsAll, on:mainsOnDay, off:new Set([...mainsAll].filter(ex => !mainsOnDay.has(ex)))} : null;
    /* день «Тяга» — и тяга к поясу, и вертикальная тяга (Игорь 1) */
    if (tid === 'pull') need.push('vpull');
    /* мышцы с упором недели — своё упражнение в их дни (wkDays) */
    for (const x of wkG) if (wkDays[x].has(i)) need.push('g:' + x);
    seen[tid] = (seen[tid] || 0) + 1;
    const own = dayGroups(tid), g = pickGroups(tid);
    const share = {};
    for (const x of g) { const left = tmpl.slice(i).filter(t => pickGroups(t).includes(x)).length || 1; share[x] = Math.max(0, aimOf(x) - (have[x] || 0)) / left; }
    const avg = g.reduce((a, x) => a + share[x], 0) / (g.length || 1) || 1;
    const weights = Object.fromEntries(g.map(x => [x, Math.sqrt(GROUP_W[x] || 1) * (own.includes(x) || wkG.includes(x) ? 1 : 0.8) * Math.min(2.5, Math.max(0.15, share[x] / avg))]));
    /* время на тренировку задано — число упражнений каждого дня подбирается под него (11j-duration.js) */
    const aimDay = Object.fromEntries(g.map(x => [x, (have[x] || 0) + share[x]]));
    /* новичку с заданным временем — потолок недели: после этого дня у группы не больше её доли верхней границы шкалы
       (поровну на дни с этой группой; fitDuration, 11j-duration.js) */
    /* с 4.115 — и в «Бережно»: у него та же шкала 4–12 (volScale; было — 8 упражнений по 2 подхода на 45 минут, и спина и
       плечи выходили за «много», Игорь 10) */
    /* 4.128 (Игорь Н1: «Пн ≈23 мин, 8 подходов, Пт ≈67 мин, 26 подходов»): в днях до последнего — на подход больше доли (CAP_SLACK):
       первый день упирался в долю у групп, которые набирают подходы попутно (спина и плечи — от всех тяг и жимов), и выходил вдвое
       короче, а последний добирал всё, что первые не взяли. Последний день — ровно до верха шкалы, как раньше */
    /* 4.128: и у групп, чьи дни уже прошли, — верх шкалы: в «верх / низ» попутные подходы дня ног (планка — плечам) выводили плечи за 12
       после того, как дни верха их уже закрыли */
    const cap = capOn ? Object.fromEntries([...new Set(tmpl.flatMap(t => pickGroups(t)))].filter(x => x !== 'cardio' && (g.includes(x) || !tmpl.slice(i).some(t => pickGroups(t).includes(x)))).map(x => {
      const all = tmpl.filter(t => pickGroups(t).includes(x)).length || 1, done = tmpl.slice(0, i + 1).filter(t => pickGroups(t).includes(x)).length;
      /* запас — в неделях «всё тело»: там все группы в подборе каждого дня; в «верх / низ» попутные подходы дня ног (спина от наклонов)
         идут группам, у которых в этот день потолка нет, и запас выводил их за верх шкалы */
      /* последний свой день группы, а дальше ещё дни без неё — на подход ниже верха (CAP_RES): попутные подходы тех дней (спина от
         наклона, плечи от планки) ложатся в этот запас, а не закрывают день ног целиком (было: «верх / низ» новичка — день «Низ Б»
         из трёх упражнений на 17 мин, потому что спина уже 12 после двух дней верха) */
      /* только в неделях с ровными днями (evenOn): в «жим / тяга / ноги + верх / низ» плечи к «Верху» уже почти у верха после «Жима»,
         и запас укорачивал «Верх» */
      const res = evenOn && done === all && g.includes(x) && i < tmpl.length - 1 ? CAP_RES : 0;
      /* пересборка ровных дней (inc): попутные подходы чужих дней, замеренные в прошлой сборке, — из верха вперёд, своим дням — поровну
         остальное (было: «Сила», новичок, «верх / низ», 60+ — румынская тяга «Низа А» давала спине 3 подхода, и «Верх Б» оставался
         днём на 17 мин, а за ним по ровности — вся неделя по 27 мин) */
      if (inc) {
        const incAt = j => (!pickGroups(tmpl[j]).includes(x) && inc[j] && inc[j][x]) || 0;
        let incAll = 0, incTo = 0; tmpl.forEach((t, j) => { incAll += incAt(j); if (j <= i) incTo += incAt(j); });
        return [x, done === all ? sc.hi - (incAll - incTo) : Math.min(sc.hi, (sc.hi - incAll) * done / all + incTo + (tmpl.every(fullT) ? CAP_SLACK : 0))];
      }
      return [x, done === all ? sc.hi - res : Math.min(sc.hi, sc.hi * done / all + (evenOn && tmpl.every(fullT) ? CAP_SLACK : 0))];
    })) : null;
    const p = buildPlan({groups:g, count:durationOf() ? undefined : S.count, seed:S.seed * 131 + i * 977 + 13, avoid:new Set(avoid), week, swaps:swaps['d' + i] || {}, order:swaps.__order?.['d' + i],
      vol:{have:{...have}, aim:aimDay, hi:sc.hi, weights, cap}, pp:{...pp}, need, again, soft, chain:new Map(chain), mains, ceil, spine2:legDays >= 2});
    /* следующие дни обходят подобранное (до замен): замена в одном дне не меняет остальные; повторить упражнение другого
       дня замена и так не даёт — его нет в списке «Чем заменить» (swapTaken, 12c-swap.js) */
    if (p.items) {
      p.picks.forEach(id => avoid.add(id));
      /* вид движения засчитан, если в дне есть его многосуставное с рабочими подходами (от 3, новичку и в «Бережно» — от 2);
         одно-два «попутных» подхода вида не закрывают — он остаётся в квоте следующих дней (Игорь 2: «есть» за два подхода).
         Такое упражнение — главное для подрезки недели (kindEx, weekTrim) */
      const kFloor = S.level === 'beg' || S.goal === 'gentle' || S.format === 'circuit' || S.format === 'static' ? 2 : 3, today = new Set();
      p.picks.forEach((id, k) => {
        const ex = EXI[id], it = p.items[k];
        for (const kk of kinds.on) if (!today.has(kk) && (metN[kk] || 0) < tgtOf(kk) && KIND_TEST[kk](ex) && isCompound(ex) && it && (it.rx.sets0 >= kFloor || it.rx.spine2)) {
          /* 4.128: вид с главным движением по расписанию засчитывается главным упражнением, а другим — только сверх его раз (второй
             раз наклона и жима над головой у опытного); иначе жим ногами в среду закрывал второй присед недели */
          const mEx = kinds.mainsEx && kinds.mainsEx.get(kk), mT = mEx ? kinds.mains.filter(l => l.includes(kk)).length : 0;
          if (mEx && ex !== mEx && (metO[kk] || 0) >= tgtOf(kk) - mT) continue;
          if (mEx && ex !== mEx) metO[kk] = (metO[kk] || 0) + 1;
          today.add(kk); metN[kk] = (metN[kk] || 0) + 1; if (it.ex === ex) p.kindEx.add(ex);
        }
        if (PROG_CHAIN[id] !== undefined && !chain.has(PROG_CHAIN[id])) chain.set(PROG_CHAIN[id], id);
      });
      for (const [x, v] of Object.entries(p.gvolBase)) have[x] = (have[x] || 0) + v;
      pp.push += p.ppBase.push; pp.pull += p.ppBase.pull;
    }
    return {tid, i, wd:SCHEDULE[days][i], plan:p};
  }); };
  let out = runDays(null);
  /* 4.128 (Игорь Н1, Елена Н5): ровные дни новичка и «Бережно» — тренировки одной недели отличаются по времени не больше чем на
     EVEN_MIN минут. Иначе неделя собирается заново с верхом времени дня = самый короткий день + EVEN_MIN: длинный день отдаёт подходы,
     которые ему оставили короткие (потолок недели — 12 подходов на группу). Почему так — строка под планом (durationWarn: 'evenDays') */
  /* время дня — обычной недели (baseMin): в разгрузку и в неделях нагрузки дни те же, что в первую */
  /* Варианты недели: первая сборка; пересборка с попутными подходами первой (inc: короткий день часто короткий из-за них); от каждой —
     до двух пересборок с верхом времени дня (самый короткий день + EVEN_MIN). Берётся ровная неделя с наибольшим числом подходов;
     ровной нет — наименее неровная. Ровность стоит подходов: у новичка на 4 дня за неделю их до половины меньше, чем в 4.127.0 (дом,
     «Рельеф», «всё тело», 45 мин: 63 → 32, дни 17–20 мин вместо 22–43), но у групп — в пределах шкалы 4–12 (ACSM, Garber et al.
     2011 — 2–4 подхода на группу 2–3 раза в неделю); вопрос владельцу — в заметках ревью 4.128 */
  if (evenOn) {
    const spread = o => { const ms = o.filter(d => d.plan.items).map(d => Math.round(baseMin(d.plan))); return ms.length > 1 ? Math.max(...ms) - Math.min(...ms) : 0; };
    const shortest = o => Math.min(...o.filter(d => d.plan.items).map(d => Math.round(baseMin(d.plan))));
    const incOf = o => o.map(d => { const v = {}, own = pickGroups(d.tid); if (d.plan.items) for (const [x, y] of Object.entries(d.plan.gvolBase)) if (!own.includes(x)) v[x] = y; return v; });
    const setsOf0 = o => o.reduce((a, d) => a + (d.plan.items ? d.plan.items.reduce((b, it) => b + it.rx.sets0, 0) : 0), 0);
    if (spread(out) > EVEN_MIN) {
      const first = out, cands = [first], inc0 = incOf(first), withInc = runDays(null, inc0);
      cands.push(withInc);
      for (const [base, inc] of [[first, null], [withInc, inc0]]) {
        let o = base, ceil = Infinity;
        for (let k = 0; k < 2 && spread(o) > EVEN_MIN; k++) { ceil = Math.min(ceil, shortest(o) + EVEN_MIN); o = runDays(ceil, inc); cands.push(o); }
      }
      out = cands.filter(o => spread(o) <= EVEN_MIN).sort((a, b) => setsOf0(b) - setsOf0(a))[0] || cands.sort((a, b) => spread(a) - spread(b) || setsOf0(b) - setsOf0(a))[0];
    }
  }
  for (const d of out) {
    const same = tmpl.filter(t => t === d.tid).length;
    const k = tmpl.slice(0, d.i + 1).filter(t => t === d.tid).length;
    const letters = DAY_T[d.tid].name === 'Всё тело' ? 'АБВГ' : 'АБ';
    const isFull = DAY_T[d.tid].name === 'Всё тело';
    const fullIdx = isFull ? tmpl.slice(0, d.i + 1).filter(t => DAY_T[t].name === 'Всё тело').length : 0;
    const fullTotal = tmpl.filter(t => DAY_T[t].name === 'Всё тело').length;
    d.li = isFull ? (fullTotal > 1 ? fullIdx : 0) : (same > 1 ? k : 0); /* номер буквы дня — для ключа имени сохранённого плана (11a-names.js) */
    d.name = DAY_T[d.tid].name + (d.li ? ' ' + letters[d.li - 1] : '');
  }
  /* неделя не выше «много» по шкале самого приложения (weekTrim; Марина 10: опытный, 5 дней — спина и плечи 23,5) */
  /* и в разгрузку: правки — по подходам обычной недели, а разгрузка — 60% первой недели после них (deloadRefit) */
  if (S.format === 'circuit') circuitEven(out);
  if (S.format === 'classic' || S.format === 'superset') {
    weekTrim(out, sc.hi); weekFill(out, sc);
    if (week.deload) { for (const d of out) if (d.plan.items && !d.plan.custom) { deloadRefit(d.plan.blocks); planTotals(d.plan); } }
    else if (week.add) weekAddTrim(out, sc.hi);
  }
  const gvol = {}, load = {};
  let minutes = 0, sets = 0;
  for (const d of out) {
    if (!d.plan.items) continue;
    minutes += d.plan.minutes; sets += d.plan.totalSets;
    for (const [g, v] of Object.entries(d.plan.gvol)) gvol[g] = (gvol[g] || 0) + v;
    for (const [m, v] of Object.entries(d.plan.load)) load[m] = (load[m] || 0) + v;
  }
  /* виды движения недели — по тому, что в плане (после замен): чего нет, видно под полосами (kindsHtml). «Есть» — многосуставное
     вида с рабочими подходами (как в квоте: от 3, новичку и в «Бережно» — от 2, по обычной неделе); меньше — «мало» (Игорь 2).
     Всех пяти видов — и тех, что вне квоты (дома и на улице снаряда с весом нет, Игорь 13): есть, мало или нечем */
  const kF = S.level === 'beg' || S.goal === 'gentle' || S.format === 'circuit' || S.format === 'static' ? 2 : 3;
  const inWeek = new Set(), weak = new Set();
  for (const d of out) for (const it of d.plan.items || []) for (const k of Object.keys(KINDS)) if (KIND_TEST[k](it.ex)) {
    /* становая после приседа (spine2) — два рабочих подхода тяжёлой базы: вид есть (4.128) */
    if (isCompound(it.ex) && (it.rx.sets0 >= kF || it.rx.spine2)) inWeek.add(k); else weak.add(k);
  }
  for (const k of inWeek) weak.delete(k);
  /* виды, для которых в неделе есть день с их мышцами */
  const dayKinds = Object.keys(KINDS).filter(k => kinds.elig(k).length);
  return {days:out, split, week, gvol, load, minutes, sets, kinds:{on:kinds.on, off:kinds.off, have:inWeek, weak, all:dayKinds, can:kinds.can}};
}
/* Неделя выше «много» (верх шкалы volScale) — подходов меньше там, где группа набирает больше всего: сначала у упражнений,
   где она целевая, среди них — у прицельных, затем в дне, где её больше; не меньше двух подходов, у главного многосуставного
   дня — не меньше трёх; если в дне со спиной и грудью или плечами тяг стало меньше, чем жимов, — подход меньше и у жима,
   а нельзя — эта группа остаётся как есть. Подбор недели (volGain, volTopUp) видит прошлые дни, а вспомогательную работу
   следующих — нет: так спина у опытного на 5 днях набирала 23,5 (Марина 10). Время и счёт дня пересчитываются. */
function weekTrim(days, hi) {
  const units = [];
  for (const d of days) {
    const p = d.plan; if (!p.items || p.custom) continue;
    const mains = mainCompounds(p.items.map(it => it.ex));
    for (const b of p.blocks) {
      /* главное — и упражнение, закрывающее вид движения недели (p.kindEx) */
      const isMain = it => mains.has(it.ex) || (p.kindEx && p.kindEx.has(it.ex));
      if (b.kind === 'pair') units.push({d, p, items:b.items, block:b, main:b.items.some(isMain)});
      else if (b.kind === 'list') for (const it of b.items) units.push({d, p, items:[it], main:isMain(it)});
    }
  }
  /* счёт — по подходам обычной недели (sets0): правка одна на все недели цикла */
  const setsU = u => u.items[0].rx.sets0, gv = () => { const v = {}; for (const u of units) for (const it of u.items) for (const [g, x] of Object.entries(groupShare(it.ex))) if (g !== 'cardio') v[g] = (v[g] || 0) + x * it.rx.sets0; return v; };
  const dayG = (p, g) => p.items.reduce((a, it) => a + (groupShare(it.ex)[g] || 0) * it.rx.sets0, 0);
  /* у тяжёлой базы «Силы» первая неделя цикла на подход короче обычной (setsMax, таблица Прилепина) — порог и для неё;
     новичку и в «Бережно» главное многосуставное — до двух подходов (ACSM 2009: новичку 1–3 подхода на упражнение) */
  const mainFloor = S.level === 'beg' || S.goal === 'gentle' ? 2 : 3;
  const can = u => u.items.every(it => !it.rx.static && it.ex.g !== 'cardio' && it.rx.sets0 - (it.rx.setsMax ? 1 : 0) > (u.main ? mainFloor : 2));
  const iso = u => u.items.every(it => it.ex.type !== 'c');
  const both = p => { const G = new Set(p.groups || []); return G.has('back') && (G.has('chest') || G.has('shoulders')); };
  const stuck = new Set(), blocked = new Set();
  for (let n = 0; n < 80; n++) {
    const v = gv(), g = Object.keys(v).filter(h => Math.round(v[h] * 2) / 2 > hi && !stuck.has(h)).sort((a, b) => v[b] - v[a])[0]; if (!g) break;
    const sh = u => Math.max(...u.items.map(it => groupShare(it.ex)[g] || 0));
    /* заданное время дня: сначала там, где день и после этого остаётся в своём коридоре */
    const keepsTime = x => !x.p.fit || !DURATIONS[x.p.fit.dur] || baseMin(x.p) - stepSec(x) / 60 >= DURATIONS[x.p.fit.dur].lo;
    /* малая группа (приводящие) — только у упражнений на неё саму: приседы и выпады ради неё не урезаются */
    const u = units.filter(x => (SMALL_G.has(g) ? sh(x) >= 1 : sh(x) > 0) && can(x) && !blocked.has(x)).sort((a, b) => (keepsTime(b) - keepsTime(a)) || ((sh(b) >= 1) - (sh(a) >= 1)) || (iso(b) - iso(a)) || dayG(b.p, g) - dayG(a.p, g) || setsU(b) - setsU(a))[0];
    if (!u) { stuck.add(g); continue; }
    /* жимы и тяги: в дне со спиной и грудью или плечами — тяг не меньше; за неделю перевес жимов не растёт */
    const gap0 = ppGap(days.flatMap(d => d.plan.items || []));
    setsStep(u, -1); u.p.wtrim = true;
    /* и по подходам этой недели: у тяжёлой базы «Силы» в первую неделю на подход меньше (setsMax), и тяга в наклоне 3 из 4 при
       снятом подходе подтягиваний давала день 6 : 5 (4.121, «Сила», опытный, всё тело ×3) */
    const now = (p, sd) => p.items.reduce((a, it) => a + (sideOf(it.ex) === sd ? it.rx.sets : 0), 0);
    const dayBad = both(u.p) && (ppGap(u.p.items) < 0 || now(u.p, 'pull') < now(u.p, 'push')), weekBad = ppGap(days.flatMap(d => d.plan.items || [])) < Math.min(0, gap0);
    if (dayBad || weekBad) {
      const pushOnly = x => (!dayBad || x.p === u.p) && x !== u && can(x) && x.items.some(it => sideOf(it.ex) === 'push') && !x.items.some(it => sideOf(it.ex) === 'pull');
      const q = units.filter(pushOnly).sort((a, b) => iso(b) - iso(a) || setsU(b) - setsU(a))[0];
      /* жим урезать нельзя — это упражнение остаётся, пробуем другое */
      if (q) { setsStep(q, -1); q.p.wtrim = true; } else { setsStep(u, 1); blocked.add(u); }
    }
  }
  /* у главного меньше трёх подходов — прицельным дня не больше, чем у него (как volTopUp, capTrim) */
  for (const d of days) if (d.plan.wtrim) {
    const us = units.filter(u => u.p === d.plan), mm = Math.min(...us.filter(u => u.main).map(setsU));
    if (mm < 3) for (const u of us) if (iso(u) && setsU(u) > mm) setsStep(u, mm - setsU(u));
    planTotals(d.plan);
  }
}
/* сколько секунд даёт один подход (круг пары) упражнения или пары; минуты дня по подходам обычной недели */
const stepSec = u => u.block ? u.items.reduce((a, it) => a + it.rx.work, 0) + 15 + u.block.rest : u.items.reduce((a, it) => a + it.rx.work + it.rx.rest, 0);
function baseMin(p) {
  let sec = 0;
  for (const b of p.blocks) {
    if (b.kind === 'list') for (const it of b.items) sec += it.rx.sets0 * (it.rx.work + it.rx.rest) + 60;
    else if (b.kind === 'pair') { const n = Math.max(...b.items.map(it => it.rx.sets0)); for (let k = 0; k < n; k++) sec += b.items.filter(it => k < it.rx.sets0).reduce((a, it) => a + it.rx.work, 0) + 15 + b.rest; sec += 60; }
  }
  return sec / 60;
}
/* Неделя ниже «мало» у группы, у которой в неделе есть своё прицельное или многосуставное без жима и тяги (икры, пресс, бицепс,
   ягодицы) — по подходу ему, пока группа не дотянет до нижней границы: не больше 6 подходов, не выше потолка тренировки
   (sessionCap) и верха недели ни у одной группы, не за верх заданного времени дня; прицельному — не больше, чем у главного
   многосуставного дня, если у того меньше трёх. Жимы и тяги не трогаются (их баланс подобран по подходам), пары суперсетов —
   тоже. Счёт — по подходам обычной недели (sets0). Было: квота видов движения занимает места прицельных в коротких днях, и
   «всё тело» ×3 оставляло икры на 7,5 подхода. */
function weekFill(days, sc) {
  const units = [];
  for (const d of days) {
    const p = d.plan; if (!p.items || p.custom) continue;
    const mains = mainCompounds(p.items.map(it => it.ex)), mm = () => Math.min(...p.items.filter(it => mains.has(it.ex)).map(it => it.rx.sets0));
    /* своя доза — махи и взятия гири, подвижность, скандинавские сгибания — не добирается подходами */
    for (const b of p.blocks) if (b.kind === 'list') for (const it of b.items) if (!sideOf(it.ex) && !it.rx.static && it.ex.g !== 'cardio' && !mains.has(it.ex) && !['ecc', 'ctrl', 'ballistic'].includes(schemeOf(it.ex))) units.push({p, items:[it], it, mm});
  }
  const cap = sessionCap(), wk = () => { const v = {}; for (const d of days) for (const it of d.plan.items || []) for (const [g, x] of Object.entries(groupShare(it.ex))) v[g] = (v[g] || 0) + x * it.rx.sets0; return v; };
  const dayG = (p, g) => p.items.reduce((a, it) => a + (groupShare(it.ex)[g] || 0) * it.rx.sets0, 0), stuck = new Set();
  const targets = new Set(days.flatMap(d => dayTargets(d.tid)));
  for (let n = 0; n < 40; n++) {
    const v = wk(), g = [...targets].filter(h => h !== 'cardio' && (v[h] || 0) < volScaleOf(h).lo && !stuck.has(h)).sort((a, b) => (v[a] || 0) - (v[b] || 0))[0]; if (!g) break;
    const ok = u => u.it.ex.g === g && u.it.rx.sets0 < topOf(u.it.rx) && u.it.rx.sets < topOf(u.it.rx) && dayG(u.p, g) + 1 <= cap && (u.it.ex.type !== 'i' || (u.mm() >= 3 && !isoLow()) || u.it.rx.sets0 + 1 <= u.mm())
      && Object.entries(groupShare(u.it.ex)).every(([h, x]) => (v[h] || 0) + x <= sc.hi);
    /* заданное время дня — подход не выводит день за верх коридора */
    /* и не выше верха ровного дня (ceil, 4.128) */
    const fits = x => !x.p.fit || !DURATIONS[x.p.fit.dur] || baseMin(x.p) + (x.it.rx.work + x.it.rx.rest) / 60 <= Math.min(DURATIONS[x.p.fit.dur].hi, x.p.fit.ceil || Infinity);
    const u = units.filter(x => ok(x) && fits(x)).sort((a, b) => a.it.rx.sets0 - b.it.rx.sets0 || dayG(a.p, g) - dayG(b.p, g))[0];
    if (!u) { stuck.add(g); continue; }
    setsStep(u, 1); u.p.wtrim = true;
  }
  for (const d of days) if (d.plan.wtrim) planTotals(d.plan);
}
/* Круговая на неделю — дни с одинаковым числом кругов (Игорь 7: «Рельеф», новичок, 45 мин — Пн 2 круга ≈17 мин, Ср 2 круга
   ≈23 мин, Пт 4 круга ≈41 мин). Неравенство — от потолка недели новичка (11j-duration.js: доля верхней границы шкалы по дням):
   в первый день группа, которую нагружают две станции, упирается в долю уже на втором круге, а последнему дню достаётся
   остаток. Круги дней выравниваются к среднему: за неделю подходов на группу почти столько же. Вышло выше «много» у какой-то
   группы — круги прежние. Время и подходы дня пересчитываются, под планом — почему короче заданного (durationWarn) */
function circuitEven(days) {
  const ds = days.filter(d => d.plan.items && !d.plan.custom && d.plan.blocks[0] && d.plan.blocks[0].kind === 'circuit');
  if (ds.length < 2) return;
  const r0 = ds.map(d => d.plan.blocks[0].rounds); if (Math.max(...r0) - Math.min(...r0) < 1) return;
  const gv = rs => { const v = {}; ds.forEach((d, k) => { for (const it of d.plan.items) for (const [g, x] of Object.entries(groupShare(it.ex))) if (g !== 'cardio') v[g] = (v[g] || 0) + x * rs[k]; }); return v; };
  const before = gv(r0), mean = r0.reduce((a, b) => a + b, 0) / r0.length, clamp = t => Math.max(2, Math.min(DOSE_MAX_ROUNDS, t));
  const fits = t => !Object.entries(gv(ds.map(() => t))).some(([g, v]) => Math.round(v * 2) / 2 > volScaleOf(g).hi && v > (before[g] || 0) + 0.01);
  /* к среднему, а если так выше «много» — к среднему с округлением вниз (тогда подходов за неделю только меньше), а если и так —
     ниже, до кругов самого короткого дня (4.121: «Бережно», опытный, 2 дня по 60+ мин — день А 4 круга, день Б 6, при 5 спина
     12,5 выше «много» 12 — и дни оставались 4 и 6) */
  const cand = [clamp(Math.round(mean))]; for (let t = clamp(Math.floor(mean)); t >= clamp(Math.min(...r0)); t--) cand.push(t);
  const T = cand.find(fits); if (T === undefined) return;
  for (const d of ds) {
    const p = d.plan, b = p.blocks[0], moved = b.rounds !== T;
    b.rounds = T; for (const it of b.items) it.rounds = T;
    p.minutes = Math.round((T * (b.items.reduce((a, it) => a + it.rx.work, 0) + b.rest * (b.items.length - 1)) + (T - 1) * b.roundRest) / 60);
    p.totalSets = T * b.items.length;
    const load = {}, gvol = {};
    for (const it of p.items) {
      for (const m of it.ex.pri) load[m] = (load[m] || 0) + T;
      for (const m of it.ex.sec) load[m] = (load[m] || 0) + T * 0.5;
      for (const [g, x] of Object.entries(groupShare(it.ex))) gvol[g] = (gvol[g] || 0) + T * x;
    }
    p.load = load; p.gvol = gvol;
    /* причина — выравнивание кругов (4.121, Игорь 10: было «не хватает упражнений» при 7 станциях и «короче не получается: в
       каждом упражнении наименьшее число подходов» при 8 станциях — неправда: время дню задали круги соседних дней) */
    if (p.fit && DURATIONS[p.fit.dur]) { const D = DURATIONS[p.fit.dur]; p.fit.ok = p.minutes >= D.lo && p.minutes <= D.hi; if (!p.fit.ok && moved) { p.fit.why = 'even'; p.fit.rounds = T; } }
  }
}
/* Недели «Нагрузка» и «Пик» не выше «много» по шкале самого приложения (Игорь 10: «Сила», опытный, 4 дня — на неделях 2 и 3
   спина 22,5, плечи 22, бицепс 21 «много»; «Бережно», неделя 2 — спина 13). Неделю подрезают по подходам обычной недели
   (weekTrim), а прибавка недели (+1 подход многосуставным) приходит потом. Здесь — прибавка снимается у тех, кто выводит группу
   выше «много»: сначала там, где группа целевая, потом где больше подходов. Только подходы этой недели: обычная неделя и
   разгрузка не меняются. Прибавка остаётся у остальных — неделя всё равно тяжелее первой. */
function weekAddTrim(days, hi) {
  /* новичку и в «Бережно» на 4–5 днях шкала 4–12 недостижима и в первую неделю (по 2 подхода на упражнение) — там вместо этого
     предупреждение «обычно хватает 2–3 тренировок» (begDaysHtml), прибавка недели остаётся */
  if ((S.level === 'beg' || S.goal === 'gentle') && days.length > 3) return;
  const items = [];
  for (const d of days) {
    const p = d.plan; if (!p.items || p.custom) continue;
    for (const b of p.blocks) for (const it of b.items) if (!it.rx.static) items.push({p, b, it});
  }
  const gv = () => { const v = {}; for (const x of items) for (const [g, s] of Object.entries(groupShare(x.it.ex))) if (g !== 'cardio') v[g] = (v[g] || 0) + s * x.it.rx.sets; return v; };
  const touched = new Set();
  for (let n = 0; n < 60; n++) {
    /* как на полосе: выше «много» — то, что после округления до полуподхода больше верхней границы; последняя прибавка недели
       остаётся (неделя «Нагрузка» тяжелее «Входа») */
    const v = gv(), g = Object.keys(v).filter(h => Math.round(v[h] * 2) / 2 > volScaleOf(h).hi).sort((a, b) => v[b] - v[a])[0]; if (!g) break;
    const sh = x => groupShare(x.it.ex)[g] || 0, added = items.filter(y => y.it.rx.sets > y.it.rx.sets0);
    const x = added.filter(y => sh(y) > 0 && (!SMALL_G.has(g) || sh(y) >= 1)).sort((a, b) => sh(b) - sh(a) || b.it.rx.sets - a.it.rx.sets)[0];
    /* прибавка пары суперсета — одна на пару */
    if (!x || new Set(added.map(y => y.b.kind === 'pair' ? y.b : y.it)).size <= 1) break;
    x.it.rx.sets--; touched.add(x.p);
    /* пара суперсета: подходов поровну — снимается и у партнёра, если у него тоже прибавка */
    if (x.b.kind === 'pair') { for (const it of x.b.items) if (it !== x.it && it.rx.sets > x.it.rx.sets && it.rx.sets > it.rx.sets0) it.rx.sets--; x.b.sets = Math.max(...x.b.items.map(it => it.rx.sets)); }
  }
  for (const p of touched) planTotals(p);
}
/* время, подходы и нагрузка дня после правки подходов (классика и суперсеты — как в buildPlanAt) */
function planTotals(p) {
  let minutes = 0, totalSets = 0;
  for (const b of p.blocks) {
    if (b.kind === 'list') for (const it of b.items) { minutes += it.rx.sets * (it.rx.work + it.rx.rest) + 60; totalSets += it.rx.sets; }
    else if (b.kind === 'pair') {
      b.sets = Math.max(...b.items.map(it => it.rx.sets));
      for (let k = 0; k < b.sets; k++) { const on = b.items.filter(it => k < it.rx.sets); minutes += on.reduce((a, it) => a + it.rx.work, 0) + 15 + b.rest; }
      minutes += 60; totalSets += b.items.reduce((a, it) => a + it.rx.sets, 0);
    }
  }
  const load = {}, gvol = {};
  for (const it of p.items) {
    for (const m of it.ex.pri) load[m] = (load[m] || 0) + it.rx.sets;
    for (const m of it.ex.sec) load[m] = (load[m] || 0) + it.rx.sets * 0.5;
    for (const [g, x] of Object.entries(groupShare(it.ex))) gvol[g] = (gvol[g] || 0) + it.rx.sets * x;
  }
  Object.assign(p, {minutes:Math.round(minutes / 60), totalSets, load, gvol});
  /* заданное время: подрезка недели сделала день короче коридора — под планом сказано почему (durationWarn, 'week') */
  if (p.fit && DURATIONS[p.fit.dur]) { const D = DURATIONS[p.fit.dur], m0 = Math.round(baseMin(p)), was = p.fit.ok; p.fit.ok = m0 >= D.lo && m0 <= D.hi; if (!p.fit.ok && m0 < D.lo && (was || !p.fit.why)) p.fit.why = 'week'; }
}
/* Квота видов движения недели (KINDS): действует, где для вида движения есть упражнение с весом (зал, дом с гантелями и
   скамьёй) — как в зале у тренера. Нет инвентаря — квоты нет. Есть, но всё нагружает суставы, которые бережём, или не подходит
   бережному режиму, — квота при этой отметке не действует, и под полосами сказано почему (off; запрещённое не возвращается).
   Каждый вид — в день, где есть его группа мышц (KINDS.g), начиная с видов, у которых таких дней меньше, в день с меньшим
   числом назначенных. dayG(t) — группы шаблона дня. Было: «Масса» и «Сила» в зале на 2–4 дня — ни одной горизонтальной тяги
   за неделю, жима над головой нет, у опытного на 5 днях из ног — гоблет и тяга на одной ноге (Игорь 1–3, 13; Марина 12) */
function weekKinds(tmpl, dayG, twice = null, wd = null) {
  const ref = programEquip(), E0 = effEquip(ref || S.equip), E = S.format === 'circuit' ? noBarbell(E0) : E0, lvlMax = S.level === 'beg' ? 2 : 3;
  const fmtOk = ex => (S.format !== 'static' || staticOk(ex)) && (S.format !== 'circuit' || (!ex.doseReps && !ECC[ex.id]));
  const elig = k => tmpl.map((t, i) => i).filter(i => KINDS[k].g.some(g => dayG(tmpl[i]).includes(g)));
  const on = [], off = [], can = new Set();
  for (const k of Object.keys(KINDS)) {
    /* можно ли здесь вообще (и без веса) — для строки под полосами: «не хватило места» или «нечем» */
    if (EX.some(ex => KIND_TEST[k](ex) && isCompound(ex) && available(ex, E) && ex.lvl <= lvlMax && fmtOk(ex) && fitsBody(ex)
      && !(S.level === 'beg' && typeof PROG_BEG_HARD !== 'undefined' && PROG_BEG_HARD.has(ex.id)))) can.add(k);
    const byEq = EX.filter(ex => KIND_TEST[k](ex) && available(ex, E) && weighable(ex, E) && ex.lvl <= lvlMax && fmtOk(ex));
    if (!byEq.length || !elig(k).length) continue;
    if (!byEq.some(fitsBody)) { off.push({k, why:unfitWhy(byEq[0])}); continue; }
    on.push(k);
  }
  /* жимы (жим лёжа, над головой) — по разным дням, если можно: два жима в одном дне требуют двух тяг, и короткий день теряет
     один из них (было: «всё тело» ×2 у новичка без жима над головой). Это — для дней, где есть и спина: в дне «Жим» тяг нет,
     и два жима в нём — его основа. Свой день у вида — первым: жимы — в день «Жим», тяга — в «Тягу», присед и наклон — в «Ноги»
     (Игорь 1: опытный, 5 дней — в дне «Жим» не было жима лёжа, он стоял в «Верхе» тремя подходами в Смите) */
  const SIDE = {hrow:'pull', vpush:'push', bench:'push'}, OWN = {push:['vpush', 'bench'], pull:['hrow'], legs:['squat', 'hinge2']};
  const load = tmpl.map(() => 0), assign = tmpl.map(() => []);
  const both = d => { const g = dayG(tmpl[d]); return g.includes('back') && (g.includes('chest') || g.includes('shoulders')); };
  const same = (d, k) => both(d) ? assign[d].filter(x => SIDE[x] && SIDE[x] === SIDE[k]).length : 0;
  const own = (d, k) => (OWN[tmpl[d]] || []).includes(k) ? 0 : 1;
  /* 4.128: главные движения «Силы» — по расписанию недели (mainsSchedule): первый и второй раз — в его дни */
  const mainsK = mainsWeekOn() ? on.filter(k => MAIN_TIMES[k] && mainLiftOf(k, E)) : [];
  const sched = mainsK.length ? mainsSchedule(tmpl, elig, own, wd, mainsK) : null;
  const schedAt = (k, n) => { if (!sched) return -1; let c = 0; for (let d = 0; d < sched.length; d++) if (sched[d].includes(k) && ++c === n) return d; return -1; };
  for (const k of on.slice().sort((a, b) => elig(a).length - elig(b).length)) {
    const s1 = schedAt(k, 1);
    const d = s1 >= 0 ? s1 : elig(k).sort((a, b) => own(a, k) - own(b, k) || same(a, k) - same(b, k) || load[a] - load[b] || a - b)[0]; assign[d].push(k); load[d]++;
  }
  /* второй раз (strengthTwice) — в другой подходящий день, лучше не на следующий день после первого: одной группе мышц — 48 ч
     между тренировками (ACSM, Garber et al., MSSE 2011; 43(7):1334–1359 — по пересказу Kravitz L., «From 1998 to 2011: ACSM
     Publishes Updated Exercise Guidelines», unm.edu, табл. 2: «2–3 дня в неделю, 48 ч отдыха между тренировками группы»; сам
     текст статьи не открылся) */
  /* 4.128: вид с главным движением по расписанию — столько раз, сколько в расписании (MAIN_TIMES): становая и жим стоя — раз в
     неделю. Было (4.121): у опытного второй раз наклона и жима над головой другим упражнением (румынская тяга, жим Арнольда) — с
     главными жимами лёжа дважды он требовал ещё подходов тяг для баланса, и спина недели уходила выше «много» (Игорь Н8) */
  const twK = new Set(twice ? on.filter(k => twice.has(k) && elig(k).length >= 2 && !mainsK.includes(k)) : []);
  for (const k of mainsK) if (schedAt(k, 2) >= 0) twK.add(k);
  const tw = twK.size ? twK : null, assign2 = tw ? tmpl.map(() => []) : null;
  if (tw) for (const k of [...tw].sort((a, b) => elig(a).length - elig(b).length)) {
    const s2 = schedAt(k, 2); if (s2 >= 0) { assign2[s2].push(k); load[s2]++; continue; }
    const d1 = assign.findIndex(l => l.includes(k)), near = d => wd && d1 >= 0 && Math.abs(wd[d] - wd[d1]) < 2 ? 1 : 0;
    const d = elig(k).filter(x => x !== d1).sort((a, b) => near(a) - near(b) || own(a, k) - own(b, k) || load[a] - load[b] || a - b)[0]; assign2[d].push(k); load[d]++;
  }
  /* mains — главные движения по дням (виды), mainsEx — главное упражнение вида здесь */
  return {on, off, assign, assign2, twice:tw, elig, can, mains:sched, mainsEx:new Map(mainsK.map(k => [k, mainLiftOf(k, E)]))};
}

/* ---------- отрисовка ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
/* 4.123 (Тимур 15): одна толщина линии у значков поля 20 × 20 — 1,8 (было 1,7, 1,8 и 2) */
const ICON = {
  swap:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 7h10l-3-3M16 13H6l3 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  dice:'<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="3" width="14" height="14" rx="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="7.2" cy="7.2" r="1.3" fill="currentColor"/><circle cx="12.8" cy="12.8" r="1.3" fill="currentColor"/><circle cx="10" cy="10" r="1.3" fill="currentColor"/></svg>',
  copy:'<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M13 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  loop:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M15.5 8.5A6 6 0 1 0 15 13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M16 3.5v5h-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chart:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 16h14M5 13l3.5-4 3 2.5L16 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  cal:'<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4" width="14" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 8h14M7 2.5v3M13 2.5v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  save:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3h8l3 3v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M7 3v4h6V3M7 17v-5h6v5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  share:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 13V3M6.5 6.5 10 3l3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 10v6h10v-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  load:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v10M6.5 9.5 10 13l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 12v4h10v-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  check:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};

/* место в списке: до трёх снарядов — названиями («гантели, эспандер-лента, ролик для пресса»), больше — числом. Было
   «Дом · 3 снаряда» рядом с «Дома с эспандером · 1 снаряд»: чем места отличаются, не видно (Ольга 19) */
function placeGearText(p) {
  const n = p.equip.length;
  if (!n) return 'без снаряжения';
  if (n <= 3) { const names = EQUIP.filter(e => p.equip.includes(e.id)).map(e => e.name.toLowerCase()); if (names.length === n) return names.join(', '); }
  return n + ' ' + plural(n, 'снаряд', 'снаряда', 'снарядов');
}
/* кнопка карточки начинает (или продолжает) тренировку с этого упражнения — так и подписана: было семь одинаковых
   «Начать тренировку →», и на идущей тренировке тоже (Ольга 17) */
function cardStartHtml(it, going = typeof workoutPlanState === 'function' && workoutPlanState().kind === 'continue') {
  return `${going ? 'Продолжить отсюда' : 'Начать отсюда'}<span class="vh">${going ? ' — продолжить тренировку с упражнения' : ' — начать тренировку с упражнения'}: ${esc(it.name)}</span> <span aria-hidden="true">→</span>`;
}
/* после выхода из тренировки карточки не пересобираются — подписи кнопок обновляются на месте */
function paintCardStarts() {
  if (typeof plan === 'undefined' || !plan || !plan.items) return;
  const going = typeof workoutPlanState === 'function' && workoutPlanState().kind === 'continue';
  for (const b of document.querySelectorAll('.card [data-workout]')) {
    const it = plan.items.find(x => x.ex.id === b.dataset.workout); if (!it) continue;
    const html = cardStartHtml(it, going); if (b.innerHTML !== html) b.innerHTML = html;
  }
}
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('close', e => { if (e.target && e.target.id === 'workout-view') paintCardStarts(); }, true);

function renderSetup() {
  const seg = (name, dict, cur) => Object.entries(dict).map(([k, v]) =>
    `<button type="button" class="seg-b${k === cur ? ' on' : ''}" data-set="${name}" data-v="${k}" aria-pressed="${k === cur}"><b>${v.name}</b>${v.hint ? `<small>${v.hint}</small>` : ''}</button>`).join('');
  const prog = S.mode === 'program', custom = S.mode === 'custom';
  /* вкладки пересобираются: фокус был на вкладке (выбрали «Журнал» с клавиатуры) — он на выбранной вкладке, а не на всей
     странице (4.118, Галина 8: дальше Tab шёл с шапки) */
  const tabFocus = !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('#views'));
  $('#views').innerHTML = viewTabs();
  if (tabFocus) { const f = $('#views button[aria-selected="true"]'); if (f) f.focus({preventScroll:true}); }
  const jv = S.view === 'journal' || S.view === 'atlas';
  $('.setup').hidden = jv; $('.layout').classList.toggle('solo', jv);
  renderSetupFold();
  $('#f-mode').innerHTML = seg('mode', MODES, S.mode);
  { const fu = $('#f-units-seg'); if (fu && typeof unitsHtml === 'function') fu.innerHTML = unitsHtml(); }
  $('#f-prog').hidden = !prog;
  $('#f-custom').hidden = !custom;
  if (custom) $('#f-custom-body').innerHTML = customSetupHtml();
  $('#f-muscles').hidden = prog;
  $('#g-note').hidden = !custom;
  $('#count-l').closest('.field').hidden = custom;
  $('#count-l').textContent = prog ? 'Упражнений в тренировке' : 'Упражнений';
  if (prog) {
    $('#f-days').innerHTML = [2, 3, 4, 5].map(d => `<button type="button" class="seg-b${d === S.days ? ' on' : ''}" data-days="${d}" aria-pressed="${d === S.days}"><b>${d}</b><small>${SCHEDULE[d].map(i => WD[i]).join(' ')}</small></button>`).join('');
    const sp = splitFor(S.days);
    const opts = Object.entries(SPLITS).filter(([, v]) => v.days[S.days]);
    $('#f-split').style.setProperty('--seg-n', opts.length); /* столбцов — по числу сплитов; при крупном тексте меньше (39-big-text.css) */
    $('#f-split').innerHTML = opts.map(([k, v]) => `<button type="button" class="seg-b${k === sp ? ' on' : ''}" data-split="${k}" aria-pressed="${k === sp}"><b>${v.name}</b><small>${v.hint}</small></button>`).join('');
    $('#split-note').textContent = splitNote(sp, S.days);
    /* 4.128 (Кира Н2): мышцы с упором недели — касанием, до трёх */
    const wg = wkGroupsOf();
    $('#f-wkg').innerHTML = GROUPS.filter(g => g.id !== 'cardio').map(g => `<button type="button" class="chip${wg.includes(g.id) ? ' on' : ''}" data-wkg="${g.id}" aria-pressed="${wg.includes(g.id)}"${!wg.includes(g.id) && wg.length >= WK_GROUPS_MAX ? ' disabled' : ''}>${ICON.check}<span>${g.name}</span></button>`).join('');
    $('#wkg-note').textContent = WK_GROUPS_NOTE;
  }
  $('#f-goal').innerHTML = seg('goal', GOALS, S.goal);
  if (typeof renderGoalAsk === 'function') renderGoalAsk();
  $('#goal-note').textContent = GOALS[S.goal].about;
  $('#f-format').innerHTML = seg('format', FORMATS, S.format);
  { /* «Бережно», давление или сердце, боль в груди: статодинамика недоступна, причина — под переключателем */
    const off = staticClosed(S), b = $('#f-format [data-v="static"]'), n = $('#fmt-note');
    if (b) { b.disabled = off; b.classList.toggle('off', off); if (off) b.setAttribute('aria-describedby', 'fmt-note'); }
    if (n) { n.hidden = !off; n.textContent = off ? GENTLE_NO_STATIC : ''; }
  }
  $('#f-level').innerHTML = seg('level', LEVELS, S.level);
  renderProtect();
  if (typeof renderHealth === 'function') renderHealth();
  /* время на тренировку (11j-duration.js): в своём плане упражнения и подходы задал человек — поля нет */
  $('#f-dur').hidden = custom;
  const dur = S.dur || '';
  $('#f-dur-seg').innerHTML = Object.entries(DURATIONS).concat([['', {name:'Не задано'}]]).map(([k, v]) =>
    `<button type="button" class="seg-b${k === dur ? ' on' : ''}" data-dur="${k}" aria-pressed="${k === dur}"><b>${v.name}</b>${v.hint ? `<small>${v.hint}</small>` : ''}</button>`).join('');
  renderCount();
  const gs = new Set(S.groups);
  $('#g-presets').innerHTML = GROUP_PRESETS.map(p => {
    const on = p.g.length === gs.size && p.g.every(g => gs.has(g));
    return `<button type="button" class="pre${on ? ' on' : ''}" data-gp="${p.id}">${p.name}</button>`;
  }).join('') + logPresetHtml();
  const lpMsg = $('#lp-msg'); if (lpMsg) lpMsg.hidden = true;
  $('#g-chips').innerHTML = GROUPS.map(g => `<button type="button" class="chip${gs.has(g.id) ? ' on' : ''}" data-g="${g.id}" aria-pressed="${gs.has(g.id)}">${ICON.check}<span>${g.name}</span></button>`).join('');
  const cur = placeOf();
  $('#e-places').innerHTML = S.places.map(p => `<button type="button" class="place${p.id === S.place ? ' on' : ''}" data-place="${p.id}" aria-pressed="${p.id === S.place}"><b>${esc(p.name)}</b><small>${placeGearText(p)}</small></button>`).join('')
    + `<button type="button" class="place place-add" data-place-add="1">+ Место</button>`;
  const others = S.places.filter(p => p.id !== S.place);
  $('#e-place-tools').innerHTML = `<label class="place-name">Название<input id="place-name" type="text" maxlength="24" value="${esc(cur.name)}" autocomplete="off"></label>`
    + (S.places.length > 1 ? `<button type="button" class="place-del${placeDel ? ' armed' : ''}" data-place-del="1">${placeDel ? 'Точно удалить?' : 'Удалить место'}</button>${placeDel ? `<button type="button" class="place-del del-no" data-place-del-no="1">${'Отмена'}</button>` : ''}` : '')
    + (others.length ? `<label class="place-adapt">Упражнения для этого места<select id="place-adapt"><option value="">Свои — под это место</option>${others.map(p => `<option value="${p.id}"${S.adapt === p.id ? ' selected' : ''}>Те же, что в «${esc(p.name)}», с заменами</option>`).join('')}</select></label>
      <p class="f-note">${S.adapt ? `Упражнения подобраны под «${esc(placeOf(S, S.adapt).name)}»; то, чего здесь нет, заменено ближайшим аналогом — по тому же движению и тем же мышцам.` : 'Упражнения подбираются из того, что есть в этом месте. Можно взять те же, что в другом месте: чего здесь нет, заменится похожим.'}</p>` : '')
    /* место своего плана — его собственное (4.111): выбранное здесь запоминается у открытого плана */
    + (custom ? `<p class="f-note">${'Свой план открывается в своём месте: выбранное здесь запоминается у этого плана.'}</p>` : '')
    + (typeof placeWeightsHtml === 'function' ? placeWeightsHtml(cur) : '');
  const es = new Set(S.equip);
  $('#e-presets').innerHTML = '<span class="pres-l">Заполнить:</span>' + EQUIP_PRESETS.map(p => {
    const on = p.eq.length === es.size && p.eq.every(e => es.has(e));
    return `<button type="button" class="pre${on ? ' on' : ''}" data-ep="${p.id}">${p.name}</button>`;
  }).join('');
  $('#e-chips').innerHTML = EQUIP_CATS.map(c => `<div class="e-cat"><h3>${c.name}</h3><div class="chips">${EQUIP.filter(e => e.cat === c.id).map(e =>
    `<button type="button" class="chip${es.has(e.id) ? ' on' : ''}" data-e="${e.id}" aria-pressed="${es.has(e.id)}"${e.hint ? ` title="${esc(e.hint)}"` : ''}>${ICON.check}<span>${e.name}</span></button>`).join('')}</div></div>`).join('');
  $('#e-count').textContent = es.size ? `${es.size} из ${EQUIP.length}` : 'только вес тела';
  /* список оборудования сворачивается всегда — и для своего набора, не совпадающего с заготовкой;
     кнопка вверху видна без прокрутки, внизу раскрытого списка — ещё одна «Свернуть» */
  const open = eqOpen, names = EQUIP.filter(e => es.has(e.id)).map(e => e.name);
  $('#e-chips').hidden = !open;
  $('#e-sum').hidden = open;
  $('#e-sum').textContent = es.size === EQUIP.length ? 'Всё оборудование зала.' : !names.length ? 'Только вес тела.'
    : names.length > 10 ? names.slice(0, 10).join(', ') + ` и ещё ${names.length - 10}.` : names.join(', ') + '.';
  $('#e-toggle').hidden = !open;
  $('#e-toggle-top').textContent = open ? 'Свернуть' : 'Изменить список';
  for (const b of [$('#e-toggle'), $('#e-toggle-top')]) b.setAttribute('aria-expanded', String(open));
}

/* «Упражнений»: при заданном времени — сколько подобрано (после сборки плана число уточняется), «−» и «+» задают своё
   число вместо времени */
function renderCount() {
  const n = shownCount(), D = durationOf();
  $('#count-v').textContent = n;
  $('#count-minus').disabled = n <= 3; $('#count-plus').disabled = n >= 10;
  $('#count-hint').textContent = D ? `подобрано под ${D.say}; «−» и «+» — своё число` : 'от 3 до 10 в одной тренировке';
}

function titleFor() {
  if (S.mode === 'custom') return customOf().name;
  return groupsTitle(S.groups);
}
/* название тренировки по группам мышц: заготовка («Верх тела») или список («Грудь, спина и плечи»); оно же — имя плана,
   сохранённого из тренировки (ключ groups:…, 11a-names.js) */
const GROUPS_AND = ' и ';
function groupsTitle(groups) {
  const gs = new Set(groups);
  /* ключ прежних версий (до 4.109 группы «Приводящие» не было): «Ноги» и «Всё тело» без неё — те же заготовки */
  const same = list => list.length === gs.size && list.every(g => gs.has(g));
  const p = GROUP_PRESETS.find(p => same(p.g) || (!gs.has('adductors') && same(p.g.filter(g => g !== 'adductors'))));
  if (p) return p.id === 'full' ? 'Всё тело' : p.id === 'legs' ? 'Ноги и ягодицы' : p.id === 'push' ? 'Грудь, плечи, трицепс' : p.id === 'pull' ? 'Спина, бицепс, хват' : 'Верх тела';
  const names = groups.map(g => GN[g].toLowerCase());
  const s = names.length > 1 ? names.slice(0, -1).join(', ') + GROUPS_AND + names[names.length - 1] : names[0] || '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/* Подходы тренировки на группу — тот же счёт, что у недели в плане и у журнала (groupShare: целевая группа — подход целиком,
   остальные работающие — половина). Раньше здесь были подходы на мышцу (основные — целиком, вспомогательные — половина),
   и одна тренировка давала три числа: «Ягодичные 12» в плане, «8» и «12 подходов» в журнале (Mike 4, Дмитрий 10) */
function groupBars(gvol) {
  const rows = Object.entries(gvol).filter(([g, v]) => g !== 'cardio' && v > 0).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const max = rows.length ? rows[0][1] : 1;
  return rows.map(([g, v]) => `<li><span class="lb-n">${GN[g]}</span><span class="lb-t"><i style="width:${Math.max(6, v / max * 100).toFixed(0)}%"></i></span><span class="lb-v">${fmtNum(Math.round(v * 2) / 2)}</span></li>`).join('');
}
function loadBars(load) {
  const rows = Object.entries(load).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const max = rows.length ? rows[0][1] : 1;
  return rows.map(([m, v]) => `<li><span class="lb-n">${MUSCLE_NAMES[m]}</span><span class="lb-t"><i style="width:${Math.max(6, v / max * 100).toFixed(0)}%"></i></span><span class="lb-v">${fmtNum(v)}</span></li>`).join('');
}
/* недельный объём по группам с ориентиром 10–20 подходов */
/* Группы, которых нет ни в одном дне программы (предплечья во «Всё тело»), работают попутно: у них нет оценки «мало» —
   программа их и не нагружает, а «много» показывается и им */
/* deload — разгрузочная неделя (WEEKS[3]): подходов на 40% меньше задумано, ниже ориентира — не «мало», а «разгрузка» (4.121,
   Игорь 12: в разгрузку почти все полосы «мало», как будто программа недодаёт) */
function volBars(gvol, groups, deload = false) {
  const ids = GROUPS.map(g => g.id).filter(g => g !== 'cardio' && (groups.has(g) || (gvol[g] || 0) >= 1));
  const max = Math.max(volScale().hi + 2, ...ids.map(g => gvol[g] || 0));
  return ids.map(g => volRow(g, gvol[g] || 0, max, '', '', groups.has(g), false, deload)).join('');
}
/* строка полосы «подходов на группу»: коридор по уровню (volScale), «мало / в норме / много», не цель программы —
   «попутно»; extra — добавка под полосой (статус восстановления в журнале, 13d-muscle-load.js) */
/* soft — журнал за 7 скользящих дней: ниже ориентира не «мало», а сколько осталось до его нижней границы — после первой
   или неполной тренировки недели почти всё ниже, и это не ошибка (Ольга 12, Артём: «почти всё мало») */
function volRow(g, val, max, extra = '', cls = '', target = true, soft = false, deload = false) {
  /* коридор полосы — по группе: у малой (приводящие) нижняя граница своя (volScaleOf) */
  const pct = v => (v / max * 100).toFixed(1), sc = volScaleOf(g);
  const v = Math.round(val * 2) / 2;
  const st = v > sc.hi ? 'hi' : !target ? 'side' : v < sc.lo ? 'lo' : 'ok';
  const lab = st === 'lo' ? (soft ? 'ещё {n}'.replace('{n}', fmtNum(Math.round((sc.lo - v) * 2) / 2)) : deload ? 'разгрузка' : 'мало') : st === 'hi' ? 'много' : st === 'side' ? 'попутно' : 'в норме';
  return `<li class="${st}${cls ? ' ' + cls : ''}"${cls ? ` data-lg="${g}"` : ''}><span class="vb-n">${GN[g]}</span><span class="vb-v">${fmtNum(v)}<em>${lab}</em></span><span class="vb-t"><b style="left:${pct(sc.lo)}%;width:${pct(sc.hi - sc.lo)}%"></b><i style="width:${Math.max(1.5, +pct(v))}%"></i></span>${extra}</li>`;
}
/* «Полоса — ориентир …: 10–20 подходов в неделю» — по уровню; новичку и в «Бережно» — с пояснением */
/* малые группы, у которых нижняя граница своя (volScaleOf), — строкой под полосами, если в программе они группа дня */
const SMALL_NOTE = {adductors:'У приводящих нижняя граница — {lo}: они работают и в приседаниях, выпадах и наклонах.',
  forearms:'У предплечий нижняя граница — {lo}: они работают в каждой тяге и в сгибаниях рук.'};
function volScaleText(small = []) {
  const sc = volScale(), low = sc.lo < 10;
  return 'Полоса — ориентир для роста мышц: {lo}–{hi} подходов в неделю.'.replace('{lo}', sc.lo).replace('{hi}', sc.hi)
    + (!low ? '' : S.goal === 'gentle' ? ' В бережном режиме ориентир ниже, чем для тех, кто уже тренируется: 2–4 подхода на группу 2–3 раза в неделю.'
      : ' Новичку ориентир ниже, чем тем, кто уже тренируется: 2–4 подхода на группу 2–3 раза в неделю.')
    + small.filter(g => SMALL_NOTE[g]).map(g => ' ' + SMALL_NOTE[g].replace('{lo}', fmtNum(volScaleOf(g).lo))).join('');
}

/* вес по плану (свой план или план тренера) — рядом с подходами */
function rxKgHtml(it) {
  const r = it.rx; if (!r.kgPlan || typeof loadType !== 'function') return '';
  const lt = loadType(it.ex); if (lt === 'none') return '';
  return `<span class="rx-kg">${lt === 'assist' ? 'противовес ' : lt === 'extra' ? '+' : ''}${withW(planKgText(planKgsHere(it)))}</span>`;
}
function rxHtml(it) {
  const r = it.rx;
  const unit = r.unit ? ` <small>${r.unit}</small>` : '';
  const side = r.uni ? '<small> на сторону</small>' : '';
  if (r.static) return `<div class="rx"><span class="rx-big">${r.series} × 3 × ${r.reps}${unit}${side}</span><span class="rx-rest">${r.series} ${plural(r.series, 'серия', 'серии', 'серий')} по 3 подхода · отдых ${fmtRest(r.rest)}${r.series > 1 ? `, между сериями ${fmtRest(r.seriesRest)}` : ''}</span>${rxKgHtml(it)}${r.light ? '<span class="rx-light">облегчено</span>' : ''}${easedTag(r)}</div>`;
  /* дистанция плана при фунтах: крупно — метры плана, рядом мелко — ярды (4.118, 13-log.js: distAltHtml) */
  const yd = typeof distAltHtml === 'function' ? distAltHtml(r.reps) : '';
  if (r.circ) return `<div class="rx"><span class="rx-big">${r.reps}${unit}${yd}${side}</span>${rxKgHtml(it)}</div>`;
  const rest = r.run && r.sets === 1 ? '' : r.restShown !== undefined ? (r.restShown ? `отдых ${fmtRest(r.restShown)}` : 'сразу к следующему') : `отдых ${fmtRest(r.rest)}`;
  return `<div class="rx"><span class="rx-big">${r.sets} × ${repsShown(r.reps)}${unit}${yd}${side}</span>${rest ? `<span class="rx-rest">${rest}</span>` : ''}${rxKgHtml(it)}${r.light ? '<span class="rx-light">облегчено</span>' : ''}${easedTag(r)}</div>`;
}

/* суставы под пиковой нагрузкой — короткая строка в карточке. Пояснение раскрывается нажатием на строку (касанием и
   с клавиатуры, а не только в подсказке мыши): тот же текст, что в панели «Нагрузка на суставы» внизу разбора движения */
const PEAK_OPEN = new Set();
/* пояснение к меткам: «напоминание, а не запрет» — только тем, кто суставы не отмечал (Елена, п. 5); отмеченным — правда
   про это упражнение и их суставы */
const STRESS_LEAD = 'Красная метка на манекене — момент пиковой нагрузки на сустав, связки или сухожилие. Это напоминание держать технику, а не запрет.';
function stressLead(ex) {
  const prot = typeof protectShown === 'function' ? protectShown() : [];
  if (!prot.length) return STRESS_LEAD;
  const hits = protectHits(ex), strict = strictHit(ex);
  const head = 'Красная метка на манекене — момент пиковой нагрузки на сустав, связки или сухожилие.';
  if (hits.length || strict) return head + ' ' + (hits.length ? 'Вы бережёте {what}: это упражнение их нагружает.'.replace('{what}', hitsText(hits)) : upFirst(`${strictWhy(strict, ex)} — ${PROTECT_BY[strict].name.toLowerCase()}.`)) + ' ' + 'В план оно не подбирается, в своём плане его заменит похожее.'
    + (typeof discAltLine === 'function' && discAltLine(ex) ? ' ' + discAltLine(ex) : '');
  return head + ' ' + 'То, что вы бережёте ({what}), здесь пиково не нагружено; метки — на других суставах, держите технику.'.replace('{what}', hitsText(prot));
}
/* меток пиковой нагрузки нет, а упражнение человеку не подходит (4.119, Елена 5: «Копенгагенская планка с опорой коленом» после
   операции на колене — в разборе было только «меток нет», и это читалось как «можно»): сказать почему, как у упражнений с метками */
function stressNoneText(ex) {
  const none = 'В этом упражнении меток нагрузки на суставы нет.';
  const why = typeof fitsBody === 'function' && !fitsBody(ex) && typeof unfitWhy === 'function' ? unfitWhy(ex) : '';
  return why ? none + ' ' + 'Но вам оно не подходит: {why}.'.replace('{why}', why) + ' ' + 'В план оно не подбирается, в своём плане его заменит похожее.' + (typeof discAltLine === 'function' && discAltLine(ex) ? ' ' + discAltLine(ex) : '') : none;
}
function jointsLine(ex, idx) {
  const zones = typeof stressZones === 'function' ? stressZones(ex) : [];
  if (!zones.length) return '';
  const on = typeof motionPrefs === 'undefined' || motionPrefs.stress !== false, open = PEAK_OPEN.has(ex.id);
  const rules = typeof jointStress === 'function' ? jointStress(ex).rules : [];
  const lead = stressLead(ex);
  return `<div class="c-joints"${on ? '' : ' hidden'}><button type="button" class="c-joints-b" data-peak="${ex.id}" aria-expanded="${open}" aria-controls="peak-${idx}"><span class="stress-dot" aria-hidden="true"></span><span>Пиковая нагрузка: ${esc(zones.join(', '))}</span><i class="cg-chev" aria-hidden="true"></i></button>`
    + `<div class="c-joints-x" id="peak-${idx}"${open ? '' : ' hidden'}><p class="stress-explanation">${esc(lead)}</p><ul class="stress-list">${rules.map(r => `<li><span class="stress-dot" aria-hidden="true"></span><span><b>${esc(r.zone)}.</b> ${esc(r.what)} <em>${esc(typeof stressTipHere === 'function' ? stressTipHere(r) : r.tip)}</em></span></li>`).join('')}</ul></div></div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-peak]'); if (!b) return;
  const open = b.getAttribute('aria-expanded') !== 'true', box = document.getElementById(b.getAttribute('aria-controls'));
  b.setAttribute('aria-expanded', String(open)); if (box) box.hidden = !open;
  if (open) PEAK_OPEN.add(b.dataset.peak); else PEAK_OPEN.delete(b.dataset.peak);
});
/* мышцы, уже названные в карточках плана выше: сбрасывается перед отрисовкой плана (renderPlanView) */
let cardSeen = new Set();
function cardHtml(it, idx) {
  const ex = it.ex, r = it.rx;
  /* совет при грыже и «Пояснице» меняет первый шаг техники — он и стоит первым, до шагов (4.119, Елена 6: был последней строкой,
     после «Частых ошибок» и «Дыхания», а первым шагом — «Сядьте на пол, ноги прямые») */
  const tipFirst = typeof discTip === 'function' ? discTip(ex) : '';
  const lvl = {};
  for (const m of ex.pri) lvl[m] = 1;
  for (const m of ex.sec) if (!lvl[m]) lvl[m] = 0.38;
  /* названия мышц — простыми словами, с пояснением при первом упоминании в плане (cardSeen; 00-engine.js: muscleCardHtml).
     Строка свёрнутой карточки и список раскрытой — одно упоминание: пояснения в них одинаковые */
  const seenRow = new Set(cardSeen), seenList = new Set(cardSeen);
  const mus = ex.pri.map(m => `<li class="p">${muscleCardHtml(m, ex, seenList)}</li>`).join('') + ex.sec.map(m => `<li class="s">${muscleCardHtml(m, ex, seenList)}</li>`).join('');
  const musHead = musFoldHead(ex, seenRow);
  for (const m of seenList) cardSeen.add(m);
  /* темп — словами (запись числами — в подсказке, опытным), за ним нагрузка — как и раньше, в одной строке */
  const meta = [];
  if (r.tempo) meta.push(`<span title="${esc(r.tempo)}: опускание – пауза – подъём – пауза, секунды; X — быстро">темп: ${tempoWords(r.tempo).replace(/(\d) /g, '$1\u00a0')}</span>`); /* число и «с» не разрываются (Артём 10) */
  if (r.load) meta.push(`<span>${r.load}</span>`);
  /* подпись миниатюры: что даст нажатие. «Изометрия» в фитнесе — статика (замечание тестера); «3D-вид · 5 ракурсов» — слова
     для знающих (4.118, Галина 10, Кира 12) */
  const view = 'Крупно, со всех сторон';
  /* 4.122: «Подробнее» — мышцы, метки, «История», «↑ ↓» (11f-fold.js: cardMoreHtml) */
  const joints = jointsLine(ex, idx), moves = S.mode === 'custom' ? '' : moveButtons(it);
  return `<li class="card${cardFoldClass(ex.id)}" data-ex="${ex.id}" data-slot="${it.slot}">
  <div class="c-top">
    <div class="motion-tile"><button type="button" class="illus" data-fig="${idx}" aria-haspopup="dialog" aria-controls="motion-view" aria-label="Увеличить: ${esc(it.name)}, разбор движения — ${view}"><span class="illus-v">${view}</span><span class="illus-zoom" aria-hidden="true">Увеличить ↗</span></button><div class="motion-bar"><span class="motion-caption">Исходное положение</span><button type="button" data-motion-pause="${idx}" aria-label="Пауза: ${esc(it.name)}">Пауза</button></div></div>
    <div class="c-info">
      <div class="c-head"><span class="c-idx">${it.label}</span><span class="c-type">${ex.type === 'c' ? 'много мышц' : 'прицельное'}</span>${favButton(ex.id)}</div>
      <h3 class="c-name">${esc(it.name)}</h3>
      ${it.eqLine ? `<p class="c-eq">${esc(it.eqLine)}</p>` : ''}
      ${it.sub ? `<p class="c-sub"><b>Вместо: ${esc(exName(it.sub.from, effEquip(programEquip() || S.equip)))}</b>${it.sub.note ? ` · ${esc(it.sub.note)}` : ''}</p>` : ''}
      ${rxHtml(it)}
      ${meta.length ? `<p class="c-meta">${meta.join('<i>\u00a0·</i> ')}</p>` : ''}
      ${r.coachNote ? `<p class="c-note"><b>Заметка:</b> ${esc(r.coachNote)}</p>` : ''}
    </div>
  </div>
  ${variantRowHtml(it)}
  <div class="c-mus">
    ${musHead}
    <div class="c-map">${muscleMapSvg(lvl, {aria:'Работающие мышцы: ' + ex.pri.map(m => muscleLabel(m, ex, true)).join(', ')})}</div>
    <ul class="mus">${mus}</ul>
  </div>
  ${joints}
  ${logBlock(it)}
  <div class="c-hist" hidden></div>
  <div class="c-warm">${warmupHtml(it, workWeightOf(it, null))}</div>
  <div class="c-prog">${progressionHint(it)}</div>
  <div class="c-act">
    <button type="button" class="btn-ghost" data-workout="${ex.id}" aria-haspopup="dialog" aria-controls="workout-view">${cardStartHtml(it)}</button>
    <span class="c-act-r">${moves}<button type="button" class="btn-ghost" data-swap="${it.slot}" aria-expanded="false" aria-controls="sw-pick-${it.slot}">${ICON.swap}<span>Заменить</span><span class="vh">: ${esc(it.name)}</span></button></span>
    <div class="cp-pick sw-pick" id="sw-pick-${it.slot}" role="group" aria-labelledby="sw-pick-${it.slot}-h" hidden></div>
    ${swapDoneHtml(it)}
  </div>
  ${cardMoreHtml(it, !!joints, !!moves)}
  ${S.mode === 'custom' ? customToolsHtml(it) : ''}
  <details class="tech">
    <summary>Техника выполнения</summary>
    ${tipFirst ? `<p class="t-tip">${esc(tipFirst)}</p>` : ''}<ol class="t-steps">${ex.tech.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    <div class="t-cols">
      <div><h4>Частые ошибки</h4><ul class="t-err">${ex.err.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>
      <div><h4>Дыхание</h4><p>${esc(ex.breath)}</p>${breathCaveat(ex) ? `<p class="t-tip t-med">${esc(breathCaveat(ex))}</p>` : ''}${ex.note ? `<h4>Важно</h4><p>${esc(ex.note)}</p>` : ''}${r.notes.filter(n => n !== tipFirst).map(n => `<p class="t-tip">${esc(n)}</p>`).join('')}</div>
    </div>
  </details>
</li>`;
}

/* единицы порядка плана: упражнение (классика, круг) или пара суперсета — их и двигают кнопки ↑ ↓ */
function planUnits(p) { return p.blocks.flatMap(b => b.kind === 'pair' ? [b.items.map(it => it.slot)] : b.items.map(it => [it.slot])); }
let MOVE_UNITS = [];
function moveButtons(it) {
  const n = MOVE_UNITS.length, i = MOVE_UNITS.findIndex(u => u.includes(it.slot));
  if (n < 2 || i < 0) return '';
  const pair = MOVE_UNITS[i].length > 1, up = pair ? 'Пару выше' : 'Упражнение выше', down = pair ? 'Пару ниже' : 'Упражнение ниже';
  return `<span class="c-move" role="group" aria-label="Порядок в тренировке"><button type="button" class="btn-ghost" data-move="${it.slot}" data-d="-1" aria-label="${up}" title="${up}"${i === 0 ? ' disabled' : ''}>↑</button><button type="button" class="btn-ghost" data-move="${it.slot}" data-d="1" aria-label="${down}" title="${down}"${i === n - 1 ? ' disabled' : ''}>↓</button></span>`;
}
/* сдвиг упражнения (или пары) на одно место: новый порядок — в swaps.__order того же ключа, что и замены */
function movePlanItem(slot, d) {
  const units = planUnits(plan), i = units.findIndex(u => u.includes(slot)), j = i + d;
  if (i < 0 || j < 0 || j >= units.length) return false;
  [units[i], units[j]] = [units[j], units[i]];
  swaps.__order = swaps.__order || {}; swaps.__order[swapKey()] = units.flat();
  return true;
}
/* в паре своего плана подходов у упражнений может быть разное число (Руслан 6): « · A1 — 4 подхода» */
function pairShort(b) {
  const short = b.items.filter(it => it.rx.sets < b.sets);
  return short.map(it => ' · {label} — {n}'.replace('{label}', it.label).replace('{n}', `${it.rx.sets} ${plural(it.rx.sets, 'подход', 'подхода', 'подходов')}`)).join('');
}
function blocksHtml(p) {
  MOVE_UNITS = S.mode === 'custom' ? [] : planUnits(p);
  let html = `<p class="phase"><b>Разминка, 8–10 мин.</b> Лёгкое кардио до тёплого пота, суставная гимнастика, затем 1–2 разминочных подхода с лёгким весом в первом упражнении.</p>`;
  html += cardsViewHtml();
  /* в «Бережно» — тот же счёт, что в карточках (staticRx: одна серия, лёгкий вес, без сильного жжения) */
  if (S.format === 'static') html += S.goal === 'gentle'
    ? `<p class="phase phase-static"><b>Статодинамика.</b> Лёгкий вес. Медленно: 3 с вниз и 3 с вверх, без пауз; не выпрямляйтесь до конца и не расслабляйтесь внизу. К концу подхода (30–40 с) мышца слегка горит, а не сильно; все повторы даются спокойно, без боли. Три подхода с отдыхом 30 с — одна серия, в бережном режиме она одна.</p>`
    : `<p class="phase phase-static"><b>Статодинамика.</b> Вес — около половины от максимума на 1 повтор. Медленно: 3 с вниз и 3 с вверх, без пауз; не выпрямляйтесь до конца и не расслабляйтесь внизу — мышца всё время напряжена. К концу подхода (30–40 с) мышца сильно горит, но повторы ещё получаются. Три подхода с отдыхом 30 с — одна серия.</p>`;
  let idx = 0;
  cardSeen = new Set();
  /* «Убрано: … Вернуть» — на месте убранной карточки своего плана (12c-swap.js) */
  let gone = rmGoneHtml();
  const card = it => { let pre = ''; if (gone && it.slot >= planUndo.slot) { pre = gone; gone = ''; } return pre + cardHtml(it, idx++); };
  for (const b of p.blocks) {
    if (b.kind === 'list') {
      html += `<ol class="cards">${b.items.map(card).join('')}</ol>`;
    } else if (b.kind === 'pair') {
      const many = b.items.length > 1;
      html += `<section class="block">
        <header class="b-head"><h2><span class="b-letter">${b.letter}</span>${many ? 'Суперсет' : 'Отдельное упражнение'}</h2>
        <p>${many ? `${b.sets} ${plural(b.sets, 'круг', 'круга', 'кругов')}: ${b.items.map(it => it.label).join(' → ')} без паузы, затем отдых ${fmtRest(b.rest)}${pairShort(b)}` : `${b.sets} ${plural(b.sets, 'подход', 'подхода', 'подходов')}, отдых ${fmtRest(b.rest)}`}</p></header>
        <ol class="cards">${b.items.map(card).join('')}</ol></section>`;
    } else {
      const rd = done.__rounds || 0;
      html += `<section class="block block-c">
        <header class="b-head"><h2><span class="b-letter">${ICON.loop}</span>Круг × ${b.rounds}</h2>
        <p>Выполняйте станции подряд: ${fmtRest(b.rest)} на переход между упражнениями, ${fmtRest(b.roundRest)} отдыха после круга.</p>
        ${S.mode !== 'custom' && effEquip(S.equip).has('bb') ? '<p class="b-note">Штанга в круговую не входит: становая, присед и жим штанги — в обычных подходах, на свежие силы.</p>' : ''}
        <div class="sets rounds" role="group" aria-label="Отметить пройденные круги">${Array.from({length:b.rounds}, (_, k) => `<button type="button" class="set${rd > k ? ' done' : ''}" data-round="${k}" aria-label="Круг ${k + 1}">${k + 1}</button>`).join('')}<span class="rounds-l">круги</span></div></header>
        <ol class="cards">${b.items.map(card).join('')}</ol></section>`;
    }
  }
  /* убрано последнее упражнение — строка после последней карточки */
  if (gone) { const k = html.lastIndexOf('</ol>'); html = html.slice(0, k) + gone + html.slice(k); }
  html += `<p class="phase"><b>Заминка, 5 мин.</b> Спокойная ходьба и растяжка мышц, которые работали: по 20–30 секунд на каждую.</p>`;
  return html;
}
/* расшифровка для тех, кто знает обозначения: на карточках они уже сказаны словами */
/* «Не заменяет врача» — всем, под каждым планом, одной спокойной строкой (замечание кардиолога, Михаил п. 3) */
const DOCTOR_LINE = 'Приложение не заменяет врача. При болезнях сердца, повышенном давлении, после травмы или операции, при беременности — сначала посоветуйтесь с врачом.';
const LEGEND = `<p class="legend">Максимум на 1 повтор (1ПМ) — вес, который вы можете поднять только один раз. Темп: усилие — подъём веса, возврат — опускание, в секундах. В поле «Темп» своего плана — четыре числа: опускание, пауза внизу, подъём, пауза вверху; X — быстрый подъём.</p><p class="legend legend-med">${DOCTOR_LINE}</p>`;
function warnHtml(p) {
  const warn = [];
  const gentle = S.goal === 'gentle' || protectOn(S).length > 0;
  /* меньше упражнений из-за потолка подходов на группу за тренировку (sessionCap) — так и сказано */
  if (p.items.length < p.count) warn.push(`Подобрано ${p.items.length} ${plural(p.items.length, 'упражнение', 'упражнения', 'упражнений')} из ${p.count}: ${p.capped ? (S.format === 'static' ? 'в статодинамике — одно упражнение на группу мышц.' : sessionCap() < 11 ? 'новичку и в бережном режиме — до 6 подходов на группу мышц за тренировку.' : 'ориентир — до 11 подходов на группу мышц за тренировку: дальше прибавка в росте мышц уже малозаметна.') : gentle ? 'других вариантов для этих мышц и оборудования в бережном режиме нет.' : 'других вариантов для этих мышц и оборудования нет.'}`);
  if (p.lost && p.lost.length) warn.push(`Здесь нечем заменить: ${p.lost.map(ex => ex.name).join(', ')}. ${p.lost.length > 1 ? 'Их' : 'Его'} можно сделать здесь: ${placeOf(S, S.adapt).name}.`);
  /* мышца без упражнений: не хватает инвентаря — или всё, что есть, нагружает суставы, которые бережём */
  /* группа без своего упражнения здесь, но с работой попутно в этом плане (от подхода и больше, дробный счёт) — не «без
     упражнений»: приводящие в «Всём теле» на улице работают в выпадах и приседаниях (4.109, своя группа) */
  const miss = p.missing.filter(g => (p.gvol[g] || 0) < 1);
  const byBody = miss.filter(g => EX.some(ex => available(ex, p.E) && groupsOf(ex).has(g))), byEq = miss.filter(g => !byBody.includes(g));
  /* 4.118 (Галина 9: «Без упражнений осталось: приводящие»): группа — с пояснением «где это», как в карточке (MUSCLE_WHERE) */
  const gw = g => GN[g].toLowerCase() + (MUSCLE_WHERE[g] ? ` (${MUSCLE_WHERE[g]})` : '');
  if (byEq.length) warn.push(`Здесь нечем нагрузить: ${byEq.map(gw).join(', ')}. Для этого нужно другое оборудование.`);
  /* после операции на колене квадрицепсу нечем — что делать, а не только «нечем» (4.125, Елена Н5: слабость квадрицепса — главная
     задача реабилитации после пластики ПКС; упражнения и амплитуду назначает реабилитолог) */
  const quadsRehab = kneeOpQuadsIdle(p), body = byBody.filter(g => !(quadsRehab && g === 'quads'));
  if (body.length) warn.push(`В бережном режиме нечем нагрузить: ${body.map(gw).join(', ')}. Каждое подходящее упражнение нагружает то, что вы бережёте.`);
  if (quadsRehab) warn.push(KNEE_OP_QUADS);
  if (S.fmtNote) warn.unshift(GENTLE_STATIC_FIXED);
  const dw = durationWarn(p); if (dw) warn.push(dw);
  if (S.goal === 'strength' && S.level === 'beg' && p.items.some(it => begStrength(schemeOf(it.ex)))) warn.push('Новичку в «Силе» — 6–8 повторов с запасом: к тяжёлым 3–5 переходите, когда техника устоится, — выберите уровень «Уже тренируюсь».');
  return warn.length ? `<div class="warn">${warn.map(w => `<p>${esc(w)}</p>`).join('')}</div>` : '';
}
/* 4.125 (Елена Н5): заголовок дня — только мышцы, которые в этот день нагружены: своё упражнение или работа попутно от подхода
   и больше (как в «нечем нагрузить» выше). Было: «Понедельник — Всё тело А: квадрицепс, …», а на квадрицепс — ни одного
   упражнения. После операции на колене квадрицепс в заголовке — только при своём упражнении на него (у ягодичного моста
   квадрицепс работает попутно, но это не тренировка бедра после пластики ПКС) */
const KNEE_OP_QUADS = 'Квадрицепс после операции — по программе реабилитолога.';
const groupHit = (p, g) => (p.items || []).some(it => groupsOf(it.ex).has(g));
function kneeOpQuadsIdle(p) { return !!p && (p.groups || []).includes('quads') && protectOn(S).includes('kneeOp') && !groupHit(p, 'quads'); }
function dayLoadedGroups(p, all) {
  if (!p || !p.items) return all;
  return all.filter(g => g === 'quads' && protectOn(S).includes('kneeOp') ? groupHit(p, g) : groupHit(p, g) || (p.gvol[g] || 0) >= 1);
}
function headButtons() {
  /* начатая и не законченная тренировка: «Продолжить тренировку →»; прошлого дня — вопрос над кнопками (14-workout-mode.js).
     Под «Начать тренировку» — «Другой вариант» и «Поделиться планом»; «Сохранить», «Выгрузить», «В календарь» — под карточками
     (tailButtons): на телефоне три строки кнопок отодвигали первую карточку с фигурой за первый экран (4.112, вопрос 3, Кира 5).
     «Поделиться планом» — наверху (решение владельца 29.11.2026, вопрос 5; Кира 5: «Скопировать план» был в самом низу,
     на 5787 px из 6189, и слова «ссылка» на нём не было): текст плана и ссылка — меню «Поделиться» телефона, где его нет —
     копированием (11m-plan-link.js: planShare) */
  const w = workoutPlanState();
  /* боль в груди, обмороки — сверху «До осмотра врача не тренируйтесь», тренировка — после подтверждения (11l-health.js) */
  const hold = typeof medHold === 'function' && medHold();
  /* 4.126 (Артём Н3, Вера Н1): строка над кнопкой — «Сегодня лучше отдых… Следующая — Ср, Всё тело Б», «Все тренировки недели
     сделаны», «Следующая — …»; при отдыхе кнопка не синяя (calm) и описана строкой (11n-week-days.js: weekLine) */
  const line = weekLine(hold ? null : w), calm = !!(line && line.calm && w.kind === 'start');
  const desc = [hold ? 'med-hold-h' : '', calm ? 'wk-line' : ''].filter(Boolean).join(' ');
  return `${hold ? medHoldHtml() : ''}${workoutAskHtml(w)}${line ? line.html : ''}<div class="p-btns">
        <button type="button" class="btn${calm ? ' wk-calm' : ''}" id="start-workout" aria-haspopup="dialog" aria-controls="workout-view"${desc ? ` aria-describedby="${desc}"` : ''}>${workoutStartHtml(w)}</button>
        ${S.mode === 'custom' ? '' : `<button type="button" class="btn btn-2" id="reroll">${ICON.dice}<span>Другой вариант</span></button>`}
        <button type="button" class="btn btn-2" id="plan-share">${ICON.share}<span>${'Поделиться планом'}</span></button>
      </div>${typeof workoutEndPlanHtml === 'function' ? workoutEndPlanHtml(w) : ''}
      ${typeof planLaterHtml === 'function' ? planLaterHtml() /* 4.127: план по ссылке не добавлен (11m-plan-link.js) */ : ''}
      <p class="p-hint" id="copy-msg" role="status"></p>
      <div class="plan-qr" id="plan-qr" hidden></div>
      ${w.own ? `<p class="p-hint wk-own">${'Тренировка идёт по списку, с которого её начали.'}</p>` : ''}
      ${typeof rerollAskHtml === 'function' ? rerollAskHtml() : ''}
      ${typeof rerollHtml === 'function' ? rerollHtml() : ''}`;
}
/* что сделать с планом целиком — под карточками (в своём плане — сразу под ними, выше «Добавить упражнение»: Руслан 8, Кира 5) */
function tailButtons() {
  return `<div class="p-btns p-tail">
        ${S.mode === 'program' || (typeof icsOn === 'function' && icsOn()) /* 4.127: и программа по ссылке (16-ics.js) */ ? `<button type="button" class="btn btn-2" id="ics-open">${ICON.cal}<span>В календарь</span></button>` : ''}
        ${S.mode === 'custom' ? `<button type="button" class="btn btn-2" id="plan-export">${ICON.save}<span>Выгрузить</span></button>`
          : `<button type="button" class="btn btn-2" id="save-plan">${ICON.save}<span>${S.mode === 'program' ? 'Сохранить неделю' : 'Сохранить как свой план'}</span></button>`}
      </div>
      <p class="p-hint" id="save-msg" role="status"></p>`;
}
/* акцент, выбранный в атласе мышц */
function focusHtml() {
  if (!S.focus || !MUSCLE_NAMES[S.focus]) return '';
  return `<p class="focus-chip"><span>Акцент: <b>${esc(MUSCLE_NAMES[S.focus])}</b></span><button type="button" data-focus-clear="1">Убрать акцент</button></p>`;
}
function norm(load) { const mx = Math.max(1, ...Object.values(load)); const o = {}; for (const [m, v] of Object.entries(load)) o[m] = v / mx; return o; }

/* диктор: #plan не живая область (весь план зачитывался при каждом нажатии, отчёт тестера п. 10) — после пересборки
   коротко: «План обновлён: 6 упражнений, ≈33 мин» (#plan-status, role="status"); при первом показе — молча */
let planSaid = null;
/* planNote — что сказать вместо «План обновлён» один раз («Другой вариант: A → B», 12c-swap.js) */
let planNote = '';
function announcePlan() {
  const box = $('#plan-status'); if (!box || S.view !== 'plan') return;
  const n = plan && plan.items ? plan.items.length : 0, empty = $('#plan .empty h2');
  const text = planNote || (n ? `План обновлён: ${n} ${plural(n, 'упражнение', 'упражнения', 'упражнений')}, ≈${plan.minutes} мин` : empty ? empty.textContent : '');
  planNote = '';
  if (planSaid === null) { planSaid = text; return; }
  planSaid = text; box.textContent = ''; /* то же сообщение подряд тоже объявляется: сначала очистить, затем вписать */
  clearTimeout(announcePlan.t); announcePlan.t = setTimeout(() => { box.textContent = text; }, 80);
}
function renderPlan() { renderPlanView(); if ($('#count-v')) renderCount(); announcePlan(); }
/* пустой план: настоящая причина (отчёт Елены, п. 10) — бережный режим, а не оборудование, если без него упражнения нашлись бы */
function emptyBodyGroups(groups = S.groups) {
  const E = effEquip(S.equip), lvl = S.level === 'beg' ? 2 : 3;
  /* те же условия формата, что и в подборе (buildPlan): в статодинамике нет удержаний и кардио, в круговой — упражнений на дозу */
  const here = EX.filter(ex => available(ex, E) && ex.lvl <= lvl && (S.format !== 'static' || staticOk(ex)) && (S.format !== 'circuit' || !ex.doseReps)
    && groups.some(g => ex.g === g || (g !== 'cardio' && ex.pri.some(m => MUSCLE_GROUP[m] === g))));
  return here.length && !here.some(fitsBody) ? groups.filter(g => here.some(ex => ex.g === g)) : null;
}
function emptyWhyHtml() {
  const body = emptyBodyGroups();
  if (body) {
    const prot = typeof protectShown === 'function' ? protectShown() : [];
    const what = [S.format === 'static' ? 'в статодинамике' : '', S.goal === 'gentle' ? 'в бережном режиме' : '', prot.length ? 'при отметках: {list}'.replace('{list}', prot.map(p => p.name.toLowerCase()).join(', ')) : ''].filter(Boolean).join(GROUPS_AND);
    const why = 'Для этих мышц ({g}) {what} подходящих упражнений с этим оборудованием нет: все дают нагрузку, которую вы бережёте.'.replace('{g}', body.map(g => GN[g].toLowerCase()).join(', ')).replace('{what}', what);
    return `<div class="empty"><h2>Не из чего собрать тренировку</h2><p>${esc(why)}</p><p>Выберите другие мышцы или другое место; отметки можно поменять в параметрах.</p></div>`;
  }
  return `<div class="empty"><h2>Не из чего собрать тренировку</h2><p>Для выбранных мышц нет упражнений с этим оборудованием и уровнем. Добавьте оборудование или выберите другие группы мышц.</p></div>`;
}
function renderPlanView() {
  stopFigures();
  if (S.view === 'journal') { prog = null; plan = null; return renderJournal(); }
  if (S.view === 'atlas') { prog = null; plan = null; return renderAtlas(); }
  if (S.mode === 'program') return renderProgram();
  prog = null;
  /* 4.126 (Кира Н5): свои планы программы — день и неделя цикла по журналу (11n-week-days.js) */
  weekLeadCustom();
  plan = buildPlan({swaps:swaps.s || {}, order:swaps.__order?.s});
  const root = $('#plan');
  if (plan.empty === 'groups') {
    root.innerHTML = `<div class="empty"><h2>Выберите мышцы</h2><p>Отметьте хотя бы одну группу мышц в параметрах — план соберётся сразу.</p></div>`;
    return;
  }
  if (plan.empty === 'custom') {
    root.innerHTML = `<header class="p-head p-head-c"><div class="p-sum"><p class="eyebrow">Свой план · ${GOALS[S.goal].name} · ${FORMATS[S.format].name}</p><h1 class="p-title">${esc(titleFor())}</h1>${customHeadHtml()}</div></header>` + rmGoneHtml('div') + customEmptyHtml() + customAddHtml();
    return;
  }
  if (plan.empty === 'none') {
    root.innerHTML = S.mode === 'custom'
      ? rmGoneHtml('div') + `<div class="empty"><h2>Здесь нечем выполнить этот план</h2>${lostMessages(plan.lost, effEquip(S.equip)).map(m => `<p>${esc(m)}</p>`).join('')}<p>Выберите другое место или добавьте упражнения.</p></div>` + customAddHtml()
      : emptyWhyHtml();
    return;
  }
  const G = GOALS[S.goal];
  const setsWord = S.format === 'circuit' ? plural(plan.totalSets, 'подход', 'подхода', 'подходов') + ' за круги' : plural(plan.totalSets, 'подход', 'подхода', 'подходов');
  const lf = ensureFold(S).load, loadRows = Object.entries(plan.gvol).filter(([g, v]) => g !== 'cardio' && v > 0).sort((a, b) => b[1] - a[1]).map(([g, v]) => [GN[g], Math.round(v * 2) / 2]);
  let html = (typeof frSkippedHtml === 'function' ? frSkippedHtml() : '') + weekOfferHtml() + `<header class="p-head${lf ? ' load-folded' : ''}">
    <div class="p-sum">
      <p class="eyebrow">${plan.custom ? 'Свой план · ' : plan.byLog ? 'По журналу · ' : ''}${G.name} · ${FORMATS[S.format].name} · ${LEVELS[S.level].name.toLowerCase()}</p>
      <h1 class="p-title">${esc(titleFor())}</h1>
      ${plan.custom ? customHeadHtml() : focusHtml()}
      <dl class="stats">
        <div><dt>время</dt><dd>≈${plan.minutes}<small>мин</small></dd></div>
        <div><dt>${setsWord}</dt><dd>${plan.totalSets}</dd></div>
        <div><dt>${plural(plan.items.length, 'упражнение', 'упражнения', 'упражнений')}</dt><dd>${plan.items.length}</dd></div>
      </dl>
      ${headButtons()}
    </div>
    <figure class="p-load${lf ? ' folded' : ''}">
      <div class="p-map">${muscleMapSvg(norm(plan.load), {labels:true, aria:'Карта нагрузки тренировки'})}</div>
      <figcaption>
        ${loadFoldHead('Подходов на группу мышц', loadTop(loadRows))}
        <ul class="lbars">${groupBars(plan.gvol)}</ul>
        <p class="lb-note">${'Подход засчитывается целиком целевой группе упражнения и наполовину остальным работающим — так же считают журнал и неделя.'}${S.format === 'static' ? ' ' + STATIC_BARS : ''}</p>
      </figcaption>
    </figure>
  </header>`;
  if (plan.custom) {
    const hints = customHints(plan), lost = lostMessages(plan.lost, plan.E);
    html += cpDaysHtml() + restTodayHtml(plan) + autoregHtml() + healthHtml() + gentleHtml() + (lost.length ? `<div class="warn">${lost.map(w => `<p>${esc(w)}</p>`).join('')}</div>` : '')
      + (hints.length ? `<div class="cp-hints">${hints.map(w => `<p>${esc(w)}</p>`).join('')}</div>` : '') + blocksHtml(plan) + tailButtons() + customAddHtml() + LEGEND;
  } else html += logPickHtml(plan) + restTodayHtml(plan) + autoregHtml() + healthHtml() + gentleHtml() + warnHtml(plan) + blocksHtml(plan) + tailButtons() + LEGEND;
  root.innerHTML = html;
  mountFigures();
}

/* Виды движения за неделю — под полосами подходов (Игорь 1: счётчик «в норме» не видел, что горизонтальной тяги нет):
   что есть, чего нет и почему квота не действует (weekKinds.off — отметки суставов, бережный режим) */
/* 4.121 (Игорь 8, 9, 10: строки говорили неправду). «Не хватило места» — только о видах в квоте недели (k.on: здесь есть вариант с
   весом, и квота его ставит): было и о тех, что здесь есть лишь со своим весом или с лентой (присед на улице, жим над головой и
   жим лёжа дома с гантелями без скамьи), — их квота не ставит вовсе, и «добавьте упражнение или ещё один день» не помогало.
   При заданном времени упражнение не добавить — совет про время. «Мало» — о подходах в упражнении, а не за неделю: «вид есть»
   засчитывается от трёх рабочих подходов в одном упражнении (новичку, в «Бережно», круговой и статодинамике — от двух), а за
   неделю их бывало и четыре (две тяги по два подхода) */
function kindsHtml(k) {
  if (!k) return '';
  const all = k.all || k.on, offK = new Set(k.off.map(o => o.k)), weakS = k.weak || new Set();
  if (!all.length && !k.off.length) return '';
  const name = id => KINDS[id].name, has = id => k.have.has(id);
  const have = all.filter(has), weak = all.filter(id => !has(id) && weakS.has(id) && !offK.has(id));
  const canS = k.can || new Set(k.on), lack = all.filter(id => !offK.has(id) && !has(id) && !weakS.has(id));
  const miss = lack.filter(id => k.on.includes(id)), light = lack.filter(id => !miss.includes(id) && canS.has(id)), none = lack.filter(id => !miss.includes(id) && !light.includes(id));
  const kF = S.level === 'beg' || S.goal === 'gentle' || S.format === 'circuit' || S.format === 'static' ? 2 : 3;
  const parts = [];
  if (have.length) parts.push('За неделю есть: {list}.'.replace('{list}', have.map(name).join(', ')));
  if (weak.length) parts.push((kF > 2 ? 'Мало: {list} — по одному-два подхода в упражнении, а рабочих нужно от трёх.' : 'Мало: {list} — по одному подходу в упражнении, а рабочих нужно от двух.').replace('{list}', weak.map(name).join(', ')));
  if (miss.length) parts.push((durationOf() ? 'Нет: {list} — не хватило места в тренировках; выберите время побольше или ещё один день.' : 'Нет: {list} — не хватило места в тренировках; добавьте упражнение или ещё один день.').replace('{list}', miss.map(name).join(', ')));
  if (light.length) parts.push('Нет: {list} — здесь для этого нет снаряда с весом, а варианты со своим весом или с лентой в неделю ставятся не обязательно.'.replace('{list}', light.map(name).join(', ')));
  if (none.length) parts.push('Нет: {list} — здесь для этого нет снаряда.'.replace('{list}', none.map(name).join(', ')));
  for (const o of k.off) parts.push('{kind} не подбирается: {why}.'.replace('{kind}', name(o.k).charAt(0).toUpperCase() + name(o.k).slice(1)).replace('{why}', o.why || 'не подходит бережному режиму'));
  return `<p class="lb-note kinds-note${miss.length || weak.length ? ' kinds-miss' : ''}">${esc(parts.join(' '))}</p>`;
}
/* Новичку больше трёх тренировок в неделю — с предупреждением (Игорь 19): ACSM, Ratamess et al., MSSE 2009; 41(3):687–708
   (аннотация и с. 693) — новичкам 2–3 тренировки в неделю на всё тело */
/* то же в «Бережно»: каждой крупной группе мышц — 2–3 раза в неделю по 2–4 подхода (Garber et al., MSSE 2011; 43(7):1334–1359) */
function begDaysHtml() {
  if ((S.level !== 'beg' && S.goal !== 'gentle') || S.days <= 3) return '';
  const t = S.level === 'beg' ? 'Новичку обычно хватает 2–3 тренировок в неделю на всё тело: мышцам и суставам нужно время привыкнуть к нагрузке. При {n} тренировках следите за самочувствием, а если устаёте — выберите 3 дня.'
    : 'В бережном режиме обычно хватает 2–3 тренировок в неделю: каждой группе мышц — 2–3 раза по 2–4 подхода. При {n} тренировках следите за самочувствием, а если устаёте — выберите 3 дня.';
  return `<div class="warn"><p>${esc(t.replace('{n}', S.days))}</p></div>`;
}
function renderProgram() {
  if (weekSync()) saveSettings();
  prog = buildProgram();
  if (S.day >= prog.days.length) S.day = 0;
  /* 4.126 (Вера Н1): день — по журналу, один раз за день (11n-week-days.js) */
  weekLead();
  const day = prog.days[S.day];
  plan = day.plan;
  const G = GOALS[S.goal], wk = prog.week;
  const allGroups = new Set(prog.days.flatMap(d => dayTargets(d.tid)));
  const sp = SPLITS[prog.split];
  const lf = ensureFold(S).load, volRows = Object.entries(prog.gvol).filter(([g, v]) => g !== 'cardio' && v >= 1).sort((a, b) => b[1] - a[1]).map(([g, v]) => [GN[g], Math.round(v * 2) / 2]);
  let html = (typeof frSkippedHtml === 'function' ? frSkippedHtml() : '') + `<header class="p-head${lf ? ' load-folded' : ''}">
    <div class="p-sum">
      <p class="eyebrow">${G.name} · ${FORMATS[S.format].name} · ${LEVELS[S.level].name.toLowerCase()}</p>
      <h1 class="p-title">${esc(sp.name)}, ${S.days} ${plural(S.days, 'тренировка', 'тренировки', 'тренировок')} в неделю</h1>
      ${focusHtml()}${wkGroupsHtml()}
      <dl class="stats">
        <div><dt>в неделю</dt><dd>≈${prog.minutes}<small>мин</small></dd></div>
        <div><dt>${plural(prog.sets, 'подход', 'подхода', 'подходов')} в неделю</dt><dd>${prog.sets}</dd></div>
        <div><dt>неделя цикла</dt><dd>${S.week}<small>из 4</small></dd></div>
      </dl>
      ${headButtons()}
    </div>
    <figure class="p-load${lf ? ' folded' : ''}">
      <div class="p-map">${muscleMapSvg(norm(prog.load), {labels:true, aria:'Карта недельной нагрузки'})}</div>
      <figcaption>
        ${loadFoldHead('Подходов на группу за неделю', loadTop(volRows))}
        <ul class="vbars">${volBars(prog.gvol, allGroups, !!wk.deload)}</ul>
        ${kindsHtml(prog.kinds)}
        <p class="lb-note">${wk.deload ? 'Разгрузочная неделя: подходов примерно на 40% меньше обычного, поэтому полосы ниже ориентира — так и задумано. ' : ''}${volScaleText([...SMALL_G].filter(g => allGroups.has(g)))} Подход засчитывается целиком целевой группе и наполовину остальным работающим. ${S.goal === 'strength' ? 'В силовом цикле объём ниже — это нормально.' : S.goal === 'gentle' ? 'Сначала суставы и техника.' : ''}</p>
      </figcaption>
    </figure>
  </header>
  <section class="weeks" aria-label="Неделя цикла">
    <h2>Цикл из 4 недель</h2>
    <div class="wk" role="group" aria-label="Неделя цикла">${WEEKS.map((w, i) => `<button type="button" class="${i + 1 === S.week ? 'on' : ''}" data-week="${i + 1}" aria-pressed="${i + 1 === S.week}"><b>${i + 1}</b><small>${w.name}</small></button>`).join('')}</div>
    <p class="wk-note"><b>${wk.name}.</b> ${esc(wk.note)}</p>
    <p class="wk-auto">${weekAutoText()}</p>
    <details class="rule"><summary>Как добавлять вес</summary><p>Работайте в диапазоне повторов из карточки. Когда во всех подходах сделали верхнюю границу, в следующий раз добавьте вес — ${unitRange([1, 2.5], [2.5, 5])} для верха тела, ${unitRange([2.5, 5], [5, 10])} для ног — и начните с нижней границы. Если записывать подходы в карточках, планировщик сам подскажет, когда прибавлять. После разгрузки повторите цикл с новыми весами.</p></details>
  </section>
  ${begDaysHtml()}
  ${weekTabsHtml(prog)}
  <div class="day-head"><h2>${WD_FULL[day.wd]} — ${esc(day.name)}</h2>
    <p>${dayLoadedGroups(plan, plan.groups || DAY_T[day.tid].g).map(g => GN[g].toLowerCase()).join(', ')}${plan.items ? ` · ≈${plan.minutes} мин · ${plan.totalSets} ${plural(plan.totalSets, 'подход', 'подхода', 'подходов')}` : ''}</p></div>`;
  const bodyDay = !plan.items && emptyBodyGroups(plan.groups || DAY_T[day.tid].g);
  if (!plan.items) html += bodyDay ? `<div class="empty"><h2>Для этого дня нет упражнений</h2><p>${esc('Для этих мышц ({g}) {what} подходящих упражнений с этим оборудованием нет: все дают нагрузку, которую вы бережёте.'.replace('{g}', bodyDay.map(g => GN[g].toLowerCase()).join(', ')).replace('{what}', 'в бережном режиме'))}</p><p>Выберите другой сплит или место; отметки можно поменять в параметрах.</p></div>${gentleHtml()}`
    : `<div class="empty"><h2>Для этого дня нет упражнений</h2><p>С выбранным оборудованием нечем нагрузить эти мышцы. Добавьте оборудование или выберите другой сплит.</p></div>`;
  else html += restTodayHtml(plan) + autoregHtml() + healthHtml() + gentleHtml() + warnHtml(plan) + blocksHtml(plan);
  html += tailButtons() + LEGEND;
  $('#plan').innerHTML = html;
  if (plan.items) mountFigures();
}
