/* ===================== БЕРЕЖНЫЙ РЕЖИМ =====================
   Две независимые настройки:
   • «Беречь суставы» (S.protect) — с любой целью: упражнения с пиковой нагрузкой на отмеченные суставы не
     подбираются, в своём плане и при переносе программы заменяются похожими без неё. Пиковая нагрузка — те же
     правила, что красные метки на манекене (09f-joint-stress.js); пороги здесь не меняются.
   • Цель «Бережно» (GOALS.gentle) — для тех, у кого болят суставы или идёт восстановление: 12–15 повторов лёгким
     весом с запасом 3–4 повтора, медленно; без прыжков, рывковых и сложных (третьего уровня) упражнений;
     при подборе предпочтение упражнениям без пиковой нагрузки на суставы.
     Основание дозировки: Garber C.E. et al. ACSM Position Stand, MSSE 2011, 43(7):1334–1359 — 10–15 повторов
     и 40–50% от 1ПМ для начинающих и старших, 60–70% для новичков; одна-две серии.
     Это рекомендации для практически здоровых взрослых («apparently healthy adults»): при хронических болезнях — только
     после осмотра и совета специалиста (из аннотации). Поэтому в пояснении цели и в плашке: после травмы или операции —
     сначала к врачу; нагрузка — словами («лёгкий вес, все повторы спокойно»), а не в процентах от максимума на 1 повтор,
     которого человек после травмы не знает и проверять не должен (замечание кардиолога, Михаил п. 8).
   • Правило боли — модель контроля боли: Silbernagel K.G., Thomeé R., Eriksson B.I., Karlsson J., Am J Sports Med 2007,
     35(6):897–906 — РКИ на 38 больных тендинопатией ахиллова сухожилия (аннотация, PEDro); правила в пересказе
     (physicaltherapyfirst.com): во время нагрузки боль ниже 5 из 10, после — до 5, к утру проходит, боль и скованность
     от недели к неделе не нарастают. Проверено на ахилле — в плашке это сказано прямо.
   • Стоп-сигналы сердца: при боли или давлении в груди, боли в шее, челюсти или руке, одышке, необычной усталости,
     перебоях в сердце, головокружении «прекратите занятие и сразу обратитесь к врачу» — памятка ACSM «Who needs a stress
     test before exercising» (acsm.org; источник в ней — Riebe et al., MSSE 2015, 47(11):2473–2479); при боли в груди,
     которая не проходит, — скорая (NHS, «Chest pain»). Текст — HEART_STOP ниже.
   • Тяжёлая база со штангой (HEAVY_SPINE: присед, становая, наклоны и тяги в наклоне со штангой) в «Бережно» не
     подбирается (отчёт Mike, п. 8: «Бережно» + колени — первой стояла становая 2 × 12–15). Наклон с весом нагружает диски
     поясницы сильнее всего: давление в диске стоя 0,5 МПа, подъём 20 кг с согнутой спиной — 2,3 МПа, с согнутыми коленями —
     1,7 МПа (Wilke et al. 1999, Spine 24(8):755–762), а в долгом подходе 12–15 повторов разгибатели спины устают и хуже её
     защищают (McGill S., Low Back Disorders, 3-е изд., 2016 — см. HEAVY_SPINE, 11-planner.js). */
/* acc — «нагрузка на что»: шею, поясницу, заднюю поверхность бедра */
/* Строгие отметки (решение владельца 15.11.2026, отчёт Елены п. 13): «После операции на колене» и «Грыжа диска» включают
   обычные «Колени» и «Поясницу» (base) и добавляют свои правила (STRICT ниже); собственных меток у них нет — rules пустой.
   В файле состояния — тот же список S.protect: прежние версии незнакомые отметки отбрасывают, а base в списке остаётся. */
const PROTECT = [
  {id:'neck', name:'Шея', acc:'шею', part:'шея'},
  {id:'shoulders', name:'Плечи', acc:'плечи', part:'плечи'},
  {id:'elbows', name:'Локти', acc:'локти', part:'локти'},
  {id:'wrists', name:'Запястья', acc:'запястья', part:'запястья'},
  {id:'lumbar', name:'Поясница', acc:'поясницу', part:'поясница'},
  {id:'disc', name:'Грыжа диска (поясница)', acc:'поясницу с грыжей диска', part:'поясница', base:'lumbar'},
  {id:'knees', name:'Колени', acc:'колени', part:'колени'},
  {id:'kneeOp', name:'После операции на колене', acc:'колено после операции', part:'колени', base:'knees'},
  {id:'achilles', name:'Ахилловы сухожилия', acc:'ахилловы сухожилия', part:'ахилловы сухожилия'},
  {id:'hams', name:'Задняя поверхность бедра', acc:'заднюю поверхность бедра', part:'задняя поверхность бедра'}
].map(p => ({...p, rules:p.base ? [] : STRESS_RULES.filter(r => r.parts.includes(p.part)).map(r => r.id)}));
/* без прототипа: отметка «constructor» из копии или хранилища — неизвестная (4.118, Ксения 4; 11-planner.js) */
const PROTECT_BY = Object.assign(Object.create(null), Object.fromEntries(PROTECT.map(p => [p.id, p])));
/* ударные и рывковые движения: пиковая нагрузка на суставы в несколько раз больше веса тела */
const GENTLE_SKIP_PATTERNS = new Set(['jump', 'burpee', 'climb']), GENTLE_SKIP = new Set(['kbswing', 'kbswing1', 'kbclean', 'kbsnatch']);
/* Строже обычных отметок — правила, которых нет в метках (метка видна всем, а это — только для отмеченного):
   · kneeOp — без поворота корпуса на опорной ноге (stressPivot ≥ STRESS_PIVOT, 09f-joint-stress.js: Markolf et al. 1995 —
     внутренний поворот голени вместе с силой вперёд даёт наибольшую силу на ПКС; Aspetar, руководство по реабилитации после
     пластики ПКС: смена направления и повороты — после критериев). Разгибание в открытой цепи до прямой ноги, прыжки,
     быстрая смена ног, боковая нагрузка, упор на колени и глубокий сгиб стоя — уже в «Коленях»;
   · disc — без ударной нагрузки (метка «приземление»: прыжки): давление в диске L4–5 при беге трусцой — до 0,95 МПа против
     0,5 стоя (Wilke et al. 1999, Spine 24(8):755–762). Сгибание, скручивание, разгибание корпуса на весу, длинный рычаг
     и осевая нагрузка стоя — уже в «Пояснице». На беговой дорожке при обеих отметках — шаг без бега (treadmillWalk). */
/* 4.125 (Елена Н7): «Тяга эспандера к поясу сидя» — совет при грыже «сядьте на возвышение или согните колени» (DISC_TIPS ниже),
   а фигура и «Как начать» — сидя на полу с прямыми ногами («Сядьте на пол, ноги прямые»); позу не меняем, поэтому при отметке
   «Грыжа диска» её не подбираем: замена на те же мышцы — «Тяга полотенца у двери» стоя. Основание: давление в диске L4–5 сидя
   с наклоном вперёд — 0,83 МПа против 0,46 сидя спокойно и 0,5 стоя (Wilke et al. 1999, Spine 24(8):755–762; читал текст:
   «sitting with maximum flexion» 0,83, «relaxed sitting without backrest» 0,46, «relaxed standing» 0,5); сидя на полу
   с прямыми ногами задняя поверхность бедра тянет таз назад и поясница сгибается — замечание врача ЛФК (Елена Н7), прямого
   исследования этого положения не нашёл. Показать безопасный вариант можно только новой позой — её здесь не делали */
const DISC_SKIP = {bandrow:'сидя на полу с прямыми ногами'}, DISC_ALT = {bandrow:'towelrow'};
/* похожее упражнение, которое при грыже подходит, — для разбора в атласе (stressLead, stressNoneText в 11-planner.js) */
function discAltLine(ex) {
  const alt = DISC_ALT[ex.id] && EXI[DISC_ALT[ex.id]];
  return alt && strictHit(ex) === 'disc' && fitsBody(alt) ? 'Похожее упражнение стоя — «{name}».'.replace('{name}', exNameHere(alt)) : '';
}
const STRICT = {
  /* 4.113 (Елена 5): и без опоры коленом о коврик или скамью — хирург запрещает упор на колено (stressKneeSupport) */
  kneeOp:{why:ex => typeof stressKneeSupport === 'function' && stressKneeSupport(ex) ? 'опора коленом' : 'поворот корпуса на опорной ноге',
    test:ex => (typeof stressPivot === 'function' && stressPivot(ex) >= STRESS_PIVOT) || (typeof stressKneeSupport === 'function' && stressKneeSupport(ex))},
  disc:{why:ex => DISC_SKIP[ex.id] || 'ударная нагрузка на позвоночник', test:ex => !!DISC_SKIP[ex.id] || stressIdsOf(ex).includes('landing')}
};

/* известные отметки в порядке списка; строгая отметка включает обычную */
function protectNorm(list) {
  const on = new Set((Array.isArray(list) ? list : []).filter(id => PROTECT_BY[id])); for (const id of [...on]) if (PROTECT_BY[id].base) on.add(PROTECT_BY[id].base);
  return PROTECT.map(p => p.id).filter(id => on.has(id));
}
function ensureProtect(s) { s.protect = protectNorm(s.protect); return s.protect; }
/* Что бережём сейчас: свои отметки человека (S.protect, для всех планов) и, в своём плане, — отметки, с которыми план пришёл
   из файла (c.protect: тренер берёг колени ученика — у ученика без отметок план тот же, Марина 2, перепроверка Ксении).
   Свои отметки действуют всегда: план из файла или по ссылке им подчиняется */
function protectOn(s = S) {
  const own = ensureProtect(s), c = s.mode === 'custom' && Array.isArray(s.customs) && typeof customOf === 'function' ? customOf(s) : null;
  return c && c.protect && c.protect.length ? protectNorm(own.concat(c.protect)) : own;
}
/* отметки, которые пришли с открытым своим планом, а у человека их нет */
function protectFromPlan(s = S) { const own = new Set(ensureProtect(s)); return protectOn(s).filter(id => !own.has(id)); }
/* что показать словами: строгая отметка вместо своей обычной («колено после операции», а не «колени и колено…») */
function protectShown(list = protectOn(S)) { const strict = new Set(list.map(id => PROTECT_BY[id].base).filter(Boolean)); return list.filter(id => !strict.has(id)).map(id => PROTECT_BY[id]); }

/* ---------- «Пропустить → больно» (14-workout-mode.js): упражнение не возвращается в план само ----------
   S.pain = {off: [id] — убраны из подбора и замен до «Вернуть», log: [{d, id, how: 'removed' | 'swapped', to}] — пометки
   в журнале (последние 200), pend: [id] — отмечены посреди тренировки: в подбор не идут только после её закрытия, чтобы
   оставшиеся упражнения открытой тренировки не пересобрались (painFlush)}. Хранится в параметрах — значит, и в копии. */
const PAIN_LOG_MAX = 200;
function ensurePain(s) {
  const p = s.pain && typeof s.pain === 'object' ? s.pain : {};
  const off = Array.isArray(p.off) ? [...new Set(p.off.filter(id => typeof id === 'string' && EXI[id]))] : [];
  const log = Array.isArray(p.log) ? p.log.filter(x => x && typeof x.id === 'string' && /^\d{4}-\d\d-\d\d$/.test(x.d || '') && ['removed', 'swapped'].includes(x.how))
    .map(x => ({d:x.d, id:x.id, how:x.how, ...(typeof x.to === 'string' && EXI[x.to] ? {to:x.to} : {})})).slice(-PAIN_LOG_MAX) : [];
  const pend = Array.isArray(p.pend) ? [...new Set(p.pend.filter(id => typeof id === 'string' && EXI[id] && !off.includes(id)))] : [];
  s.pain = {off, log, pend};
  return s.pain;
}
/* Двойники — одно и то же движение под двумя названиями (Елена 4: «больно» в «Отведении ноги назад на блоке», а через два
   дня в плане «Отведение ноги назад на нижнем блоке»). Полное объединение дублей — отдельная задача; здесь «больно»
   убирает и двойника. 4.119 (Елена 3: «больно» на мостике — а мостик с мини-петлёй первым в плане): и то же движение с другим
   снарядом, хватом или постановкой — по позе манекена (09f-joint-stress.js: stressSameMove; что уходит и что остаётся —
   там же и в tools/health-4119.test.js). */
const PAIN_TWINS = [['cablekickback', 'glutekick']];
const painTwins = id => PAIN_TWINS.filter(p => p.includes(id)).flat().filter(x => x !== id);
/* то же движение с другим снарядом, хватом или постановкой: двойники и варианты по позе манекена (без него самого) */
function painLike(id) {
  const ex = EXI[id], same = ex && typeof stressSameMove === 'function' ? stressSameMove(ex) : [];
  return [...new Set(painTwins(id).concat(same))].filter(x => x !== id && EXI[x]);
}
/* 4.125 (Елена Н1, Галина Ивановна Н1 — «опасно»; решение владельца 09.12.2026): после «Больно» в «Ягодичном мостике с
   мини-петлёй» единственной заменой и первым упражнением нового плана был «Ягодичный мостик на одной ноге», после «Отжиманий
   от стены» — отжимания от пола. Теперь вместе с упражнением не подбираются и не предлагаются варианты того же вида движения
   той же целевой группы, если они тяжелее: «тяжелее» — по данным каталога, без новых порогов:
   · дальше по лестнице сложности того же движения (PROGRESSIONS, 10-progressions.js: от лёгкого к тяжёлому — отжимания от
     стены → с руками на возвышении → с колен → от пола; мостик → на одной ноге → со штангой; основание лестниц — ACSM, Ratamess
     et al. 2009, и NSCA, 2016, см. там же): больше плечо рычага или вес;
   · выше уровень сложности каталога (lvl);
   · на одной ноге или руке без снаряда вместо упражнения двумя (вес тела не уменьшить — нагрузка на одну сторону вдвое). Для
     мостика на одной ноге — Lehecka B.J. et al., Int J Sports Phys Ther 2017, 12(4):543–549 (читал текст, PMC5534144):
     в обычном мостике на одной ноге (колено 90°) двуглавая мышца бедра — 75 % максимального произвольного сокращения,
     большая ягодичная — 51 %. С гирей или гантелью в одной руке вес выбирают сами — это не «тяжелее».
   Вид движения — swapKind (12c-swap.js: рисунок движения, уточнённый для мостов, махов, наклонов), или та же лестница сложности.
   Легче (раньше по лестнице, ниже уровнем) и другое движение на те же мышцы — можно. Это меняет решение 4.119: мостик на
   одной ноге и ягодичный мост со штангой после «Больно» в мостике больше не «другое движение». */
const PAIN_HEAVY = new Map();
function painHeavier(a, b) {
  if (!a || !b || a === b) return false;
  /* та же лестница — то же движение, даже если целевая группа другая (узкие отжимания — трицепс) */
  const chains = PROGRESSIONS.filter(c => c.includes(a.id) && c.includes(b.id));
  if (chains.some(c => c.indexOf(b.id) > c.indexOf(a.id))) return true;
  const ka = typeof swapKind === 'function' ? swapKind(a) : PATTERN[a.id], kb = typeof swapKind === 'function' ? swapKind(b) : PATTERN[b.id];
  if (a.g !== b.g || !(chains.length || (ka && ka === kb))) return false;
  return (b.lvl || 1) > (a.lvl || 1) || (!!b.uni && !a.uni && !(b.eq || []).length);
}
/* тяжёлые варианты того же движения, что id (и его вариантов с другим снарядом) */
function painHeavy(id) {
  if (PAIN_HEAVY.has(id)) return PAIN_HEAVY.get(id);
  const like = painLike(id), from = [id].concat(like).map(x => EXI[x]).filter(Boolean);
  const out = EX.filter(b => b.id !== id && !like.includes(b.id) && from.some(a => painHeavier(a, b))).map(b => b.id);
  PAIN_HEAVY.set(id, out); return out;
}
/* то же движение, что id: с другим снарядом, хватом или постановкой — и его тяжёлые варианты (без него самого) */
function painSame(id) { return [...new Set(painLike(id).concat(EXI[id] ? painHeavy(id) : []))]; }
/* какое из отмеченных «больно» убирает ex: оно само или упражнение того же движения; null — не убрано */
function painBy(ex) { const off = ensurePain(S).off; return off.includes(ex.id) ? ex.id : off.find(id => painSame(id).includes(ex.id)) || null; }
function painOff(ex) { return !!painBy(ex); }
/* отметить «больно»: убрать из подбора (посреди тренировки — после её закрытия), записать в журнал дня d */
function painMark(id, how, d, to, pending = false) {
  const p = ensurePain(S);
  if (!EXI[id]) return;
  if (pending) { if (!p.off.includes(id) && !p.pend.includes(id)) p.pend.push(id); }
  else if (!p.off.includes(id)) p.off.push(id);
  p.log = p.log.filter(x => !(x.d === d && x.id === id)).concat({d, id, how, ...(to && EXI[to] ? {to} : {})}).slice(-PAIN_LOG_MAX);
  saveSettings();
  /* 4.125 (Елена Н6): список «Убраны, потому что было больно» в параметрах — сразу, а не после перезагрузки страницы */
  if (typeof document !== 'undefined' && typeof $ === 'function' && $('#j-pain')) renderProtect();
}
function painReturn(id) { const p = ensurePain(S); p.off = p.off.filter(x => x !== id); p.pend = p.pend.filter(x => x !== id); saveSettings(); }
function painFlush() { const p = ensurePain(S); if (!p.pend.length) return false; p.off = [...new Set(p.off.concat(p.pend))]; p.pend = []; saveSettings(); return true; }
/* пометка в журнале за день (13-log.js) */
function painDayHtml(d) {
  const marks = ensurePain(S).log.filter(x => x.d === d && EXI[x.id]);
  if (!marks.length) return '';
  return marks.map(x => `<p class="j-pain"><b>${'Больно:'}</b> ${esc(exNameHere(EXI[x.id]))} — ${x.how === 'swapped' && x.to ? `${'заменено на'} ${esc(exNameHere(EXI[x.to]))}` : 'убрано из плана'}</p>`).join('');
}
ensureProtect(S); ensurePain(S);
/* отметки своих планов, прочитанные до этого файла (11d-custom.js: cleanPlanProtect), — только известные */
for (const c of S.customs) if (c.protect) { c.protect = protectNorm(c.protect); if (!c.protect.length) delete c.protect; }
/* отмеченное посреди прошлой тренировки, если приложение закрыли, не закрыв её */
if (S.pain.pend.length) { S.pain.off = [...new Set(S.pain.off.concat(S.pain.pend))]; S.pain.pend = []; }

/* ---------- какие суставы нагружает упражнение: считается по 41 положению манекена один раз за сборку ---------- */
const STRESS_IDS = new Map(), STRESS_IDS_KEY = 'podhod.stress.v1';
let stressIdsLoaded = false, stressIdsSave = 0;
function stressIdsBuild() { return typeof window !== 'undefined' && window.PODHOD_BUILD || null; }
function stressIdsOf(ex) {
  if (!stressIdsLoaded) {
    stressIdsLoaded = true;
    try {
      const saved = JSON.parse(localStorage.getItem(STRESS_IDS_KEY) || 'null');
      if (saved && saved.build && saved.build === stressIdsBuild())
        for (const [id, v] of Object.entries(saved.ids || {})) if (EXI[id] && Array.isArray(v) && v.every(r => STRESS_RULE[r])) STRESS_IDS.set(id, v);
    } catch (e) {}
  }
  let v = STRESS_IDS.get(ex.id);
  if (!v) { v = jointStress(ex).rules.map(r => r.id); STRESS_IDS.set(ex.id, v); stressIdsSchedule(); }
  return v;
}
function stressIdsSchedule() {
  if (!stressIdsBuild() || stressIdsSave) return;
  stressIdsSave = setTimeout(() => {
    stressIdsSave = 0;
    try { localStorage.setItem(STRESS_IDS_KEY, JSON.stringify({build:stressIdsBuild(), ids:Object.fromEntries(STRESS_IDS)})); } catch (e) {}
  }, 1500);
}
/* досчитать заранее, в простое: тогда переключение суставов и цели не ждёт расчёта */
function prefetchStressIds() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const queue = EX.filter(ex => !STRESS_IDS.has(ex.id));
  const idle = window.requestIdleCallback ? cb => requestIdleCallback(cb, {timeout:1500}) : cb => setTimeout(() => { const end = performance.now() + 8; cb({timeRemaining:() => Math.max(0, end - performance.now())}); }, 60);
  const work = deadline => {
    do { const ex = queue.shift(); if (!ex) return; try { stressIdsOf(ex); } catch (e) {} } while (deadline.timeRemaining() > 10);
    idle(work);
  };
  idle(work);
}

/* ---------- подходит ли упражнение при выбранных суставах и цели ---------- */
function protectRules() { const set = new Set(); for (const id of protectOn(S)) for (const r of PROTECT_BY[id].rules) set.add(r); return set; }
function protectHits(ex) {
  const on = protectOn(S);
  if (!on.length) return [];
  const ids = stressIdsOf(ex);
  return on.map(id => PROTECT_BY[id]).filter(p => p.rules.some(r => ids.includes(r)));
}
/* строгая отметка, правило которой нарушает упражнение (первая) */
function strictHit(ex) { for (const id of protectOn(S)) if (STRICT[id] && STRICT[id].test(ex)) return id; return null; }
/* почему строгая отметка id не пускает ex — словами (у «После операции на колене» и «Грыжи диска» причина зависит от упражнения) */
const strictWhy = (id, ex) => typeof STRICT[id].why === 'function' ? STRICT[id].why(ex) : STRICT[id].why;
function jointOk(ex) { return !protectHits(ex).length && !strictHit(ex); }
/* в «Бережно» — и без болгарских выпадов: задняя нога на скамье, равновесие на передней ноге и пик на её колено (Игорь 18;
   в шапке плашки — «сложные упражнения не подбираются») */
const gentleRear = ex => typeof stressRearFoot === 'function' && stressRearFoot(ex);
function gentleOk(ex) { return S.goal !== 'gentle' || (ex.lvl <= 2 && !GENTLE_SKIP.has(ex.id) && !GENTLE_SKIP_PATTERNS.has(PATTERN[ex.id]) && !HEAVY_SPINE.has(ex.id) && !gentleRear(ex)); }
/* «Беречь колени»: кроме меток — никакого приседа и выпада стоя глубже порога правила колен (85°, на одной ноге 80°;
   Fry et al. 2003, Lorenzetti et al. 2012 — 09f-joint-stress.js), даже с весом тела и с коленями за носками: ни в подборе,
   ни в замене, ни в своём плане. Решение владельца 12.11.2026: «по коленям надо максимально застраховаться от того, что
   человек травмирует колено по нашей рекомендации». Гоблет-присед → присед без веса снимает лишь гантель, сгиб остаётся
   тем же (stressKneeDepth); подходят меньший сгиб или упражнения без опоры на стопы (мостик, сгибания ног) */
function kneeDeepBlocked(ex) { return protectOn(S).includes('knees') && typeof stressKneeDeep === 'function' && stressKneeDeep(ex); }
function fitsBody(ex) { return gentleOk(ex) && jointOk(ex) && !kneeDeepBlocked(ex) && !painOff(ex) && (typeof healthOk !== 'function' || healthOk(ex)); }
/* замена (в своём плане, в программе другого места, кнопкой «Заменить») — по тем же правилам, что подбор */
function swapFits(ex) { return fitsBody(ex); }
const joinNames = list => list.length > 1 ? list.slice(0, -1).join(', ') + ' и ' + list[list.length - 1] : list[0] || '';
function hitsText(hits) {
  /* строгая отметка вместо своей обычной: «колено после операции», а не «колени и колено после операции» */
  const strict = new Set(hits.filter(p => p.base).map(p => p.base));
  return joinNames(hits.filter(p => !strict.has(p.id)).map(p => p.acc));
}
/* почему упражнение не подходит — для замены и для списка «нечем заменить» */
function unfitWhy(ex) {
  const hits = protectHits(ex);
  if (hits.length) return `нагружает ${hitsText(hits)}`;
  const strict = strictHit(ex);
  if (strict) return `${strictWhy(strict, ex)} — ${PROTECT_BY[strict].name.toLowerCase()}`;
  if (kneeDeepBlocked(ex)) return 'глубокий сгиб колена';
  const pain = painBy(ex);
  if (pain) return pain === ex.id ? 'вы отметили «больно»' : painLike(pain).includes(ex.id) ? 'то же движение, что «{name}»: вы отметили «больно»'.replace('{name}', exNameHere(EXI[pain]))
    : 'то же движение, что «{name}», но тяжелее: вы отметили «больно»'.replace('{name}', exNameHere(EXI[pain]));
  if (typeof healthWhy === 'function' && healthWhy(ex)) return healthWhy(ex);
  if (!gentleOk(ex)) return ex.lvl > 2 ? 'сложный вариант' : HEAVY_SPINE.has(ex.id) ? 'тяжёлая штанга на спину и поясницу' : gentleRear(ex) ? 'равновесие: задняя нога на скамье' : 'ударная или рывковая нагрузка';
  return '';
}

/* Совет метки — для этого человека (Елена 8): «птица-собака» в советах «Поясницы» — упор на колени; если она при отметках не
   подбирается, совет называет то, что подходит (планка, боковая планка). */
const STRESS_TIP_NO_BIRDDOG = {
  lumbarExt:'При боли в спине — планка или боковая планка: корпус ровный, поясница не прогибается.',
  lumbarFlex:'При боли в спине или грыже диска — планка или боковая планка: корпус ровный, поясница не прогибается.'
};
function stressTipHere(r) {
  const t = r && r.tip || '';
  if (!r || !STRESS_TIP_NO_BIRDDOG[r.id] || typeof EXI === 'undefined' || !EXI.birddog || fitsBody(EXI.birddog)) return t;
  return STRESS_TIP_NO_BIRDDOG[r.id];
}
/* пометка в списках атласа и «Добавить упражнение»: чем упражнение не подходит бережному режиму */
function unfitHtml(ex, willSwap = false) {
  const why = unfitWhy(ex);
  return why ? ` · <span class="unfit">${esc(why)}${willSwap ? ' — в плане будет замена' : ''}</span>` : '';
}
/* что не вошло в свой план или перенесённую программу и почему */
function lostMessages(lost, E) {
  const eq = lost.filter(ex => !available(ex, E)), body = lost.filter(ex => available(ex, E)), out = [];
  if (eq.length) out.push(`Здесь нечем выполнить и нечем заменить: ${eq.map(ex => ex.name).join(', ')}. В другом месте ${eq.length > 1 ? 'они вернутся' : 'оно вернётся'} в план.`);
  if (body.length) out.push(`${body.length > 1 ? 'Бережный режим: нечем заменить, в план не вошли' : 'Бережный режим: нечем заменить, в план не вошло'}: ${body.map(ex => `${ex.name} (${unfitWhy(ex)})`).join(', ')}.`);
  return out;
}

/* ---------- настройки: «Беречь суставы» ---------- */
function renderProtect() {
  /* в своём плане отмечены и отметки, с которыми план пришёл: снять их можно той же кнопкой (снимается и в плане) */
  const list = protectOn(S), on = new Set(list), fromPlan = protectShown(protectFromPlan(S));
  $('#j-chips').innerHTML = PROTECT.map(p => `<button type="button" class="chip${p.base ? ' chip-strict' : ''}${on.has(p.id) ? ' on' : ''}" data-protect="${p.id}" aria-pressed="${on.has(p.id)}">${ICON.check}<span>${p.name}</span></button>`).join('');
  const strict = [...on].filter(id => PROTECT_BY[id].base);
  $('#j-note').textContent = on.size
    ? `Упражнения с пиковой нагрузкой на ${hitsText(list.map(id => PROTECT_BY[id]))} не подбираются, в своём плане заменяются похожими.`
      + (strict.length ? ' ' + strict.map(id => STRICT_NOTE[id]).join(' ') : '')
      + (fromPlan.length ? ' ' + 'Отметки пришли вместе с этим планом: {list}.'.replace('{list}', fromPlan.map(p => '«' + p.name + '»').join(', ')) : '')
    : 'Отметьте суставы, которые болят или восстанавливаются: план обойдёт упражнения с пиковой нагрузкой на них — по тем же правилам, что красные метки на манекене.';
  const box = $('#j-pain'); if (box) box.innerHTML = painListHtml();
  const held = $('#j-held'); if (held) { held.textContent = ''; held.hidden = true; }
}
/* строгая отметка, которая держит обычную id (в списке list), — или null */
function protectHolder(list, id) { return list.find(x => PROTECT_BY[x] && PROTECT_BY[x].base === id) || null; }
function protectHeldText(id, holder) {
  return 'Отметка «{base}» остаётся, пока отмечено «{strict}». Чтобы снять её, сначала снимите «{strict}».'.replace('{base}', PROTECT_BY[id].name).replace(/\{strict\}/g, PROTECT_BY[holder].name);
}
/* сказать в строке состояния (role="status": диктор прочтёт), кнопка и фокус остаются на месте */
function protectHeldSay(el, id, holder) { if (!el) return; el.textContent = protectHeldText(id, holder); el.hidden = false; }
/* что добавляют строгие отметки — простыми словами */
const STRICT_NOTE = {
  kneeOp:'После операции на колене — ещё и без поворотов корпуса на опорной ноге; на дорожке — шагом, без бега. Нагрузку и сроки согласуйте с врачом или реабилитологом.',
  disc:'При грыже диска — ещё и без прыжков и без тяги сидя на полу с прямыми ногами; на дорожке — шагом, без бега. Нагрузку согласуйте с врачом.'
};
/* убранные «Пропустить → больно»: вернуть в подбор */
function painListHtml() {
  const off = [...ensurePain(S).off, ...S.pain.pend].filter(id => EXI[id]);
  if (!off.length) return '';
  /* вместе с ними не подбирается то же движение с другим снарядом (4.119) и его тяжёлые варианты (4.125) — сказано, что именно */
  const like = [...new Set(off.flatMap(painLike))].filter(id => !off.includes(id)), heavy = [...new Set(off.flatMap(painHeavy))].filter(id => !off.includes(id) && !like.includes(id));
  const names = list => list.map(id => exNameHere(EXI[id])).join(', ');
  return `<p class="f-note">${'Убраны, потому что было больно:'}</p><div class="chips">${off.map(id => `<button type="button" class="chip on" data-pain-back="${id}" aria-label="${esc('Вернуть в подбор: ' + exNameHere(EXI[id]))}">${esc(exNameHere(EXI[id]))} <span aria-hidden="true">×</span></button>`).join('')}</div>`
    + (like.length ? `<p class="f-note">${esc('Вместе с ними не подбирается то же движение с другим снарядом или хватом: {names}.'.replace('{names}', names(like)))}</p>` : '')
    + (heavy.length ? `<p class="f-note">${esc('И не подбираются более тяжёлые варианты того же движения: {names}.'.replace('{names}', names(heavy)))}</p>` : '');
}
/* строка после «Больно → Убрать из плана»: что ещё не будет подбираться (14-workout-mode.js) */
function painSameLine(id) {
  const like = painLike(id), heavy = painHeavy(id).filter(x => !like.includes(x)), names = list => list.map(x => exNameHere(EXI[x])).join(', ');
  return [like.length ? 'То же движение тоже не подбирается: {names}.'.replace('{names}', names(like)) : '',
    heavy.length ? 'Более тяжёлые варианты этого движения — тоже: {names}.'.replace('{names}', names(heavy)) : ''].filter(Boolean).join(' ');
}

/* ---------- плашка в плане: дозировка, правило боли, стоп-сигналы, когда к врачу ---------- */
/* Стоп-сигналы сердца — одна строка для плашек, настройки отдыха и строки пульса. 4.113 (Михаил Аркадьевич 9): вернули
   срочность и пропущенное по памятке ACSM «Who needs a stress test before exercising» (Riebe et al., MSSE 2015; читал текст
   памятки): боль или давление в груди; боль в шее, челюсти или руке; одышка; необычная усталость; перебои в сердце;
   головокружение или ощущение, что вот-вот потеряете сознание — «discontinue exercise and seek a doctor's clearance right
   away». Отёк лодыжек и одышка ночью из той же памятки — не сигнал остановить подход, их здесь нет. Скорая: NHS, «Chest
   pain» (nhs.uk, проверено 08.08.2023; читал страницу) — боль или давление в груди, которые не проходят, отдают в руку,
   шею, челюсть, живот или спину, с потом, тошнотой, дурнотой или одышкой — «Call 999 straight away»: возможен инфаркт. */
const HEART_STOP = 'Сразу прекратите занятие и обратитесь к врачу, если появились боль или давление в груди, боль в шее, челюсти или руке, необычная одышка, необычная усталость, перебои в сердце, головокружение или ощущение, что вот-вот потеряете сознание. Если боль или давление в груди не проходят, когда вы остановились, — сразу вызывайте скорую.';
function gentleHtml() {
  const gentle = S.goal === 'gentle', prot = protectShown();
  if (!gentle && !prot.length) return '';
  /* запас — тот же, что в строке нагрузки карточек (reserveOf: неделя цикла, уровень) */
  const rir = gentle ? reserveOf(planWeek()) : null;
  /* в статодинамике — её счёт (staticRx, 11c-static.js): одна серия из трёх подходов по 5–7 медленных повторов, а не 12–15
     (Игорь 7: в шапке «12–15 повторов», в карточках «2 × 3 × 5–7, сильно горит») */
  const stat = gentle && S.format === 'static';
  const lead = stat
    ? `<p><b>Бережно.</b> ${'Статодинамика: одна серия из трёх подходов по 5–7 медленных повторов лёгким весом; к концу подхода мышца слегка горит, а не сильно, все повторы даются спокойно.'} Прыжки, рывковые, сложные упражнения, тяжёлая штанга на спину и упражнения вниз головой не подбираются.${prot.length ? ` Без пиковой нагрузки на ${hitsText(prot)}.` : ''}</p>`
    : gentle
    ? `<p><b>Бережно.</b> 12–15 повторов лёгким весом — таким, с которым все повторы даются спокойно${rir ? ' и ' + 'остаются силы ещё на {n}'.replace('{n}', reserveReps(rir)) : `, ${NOT_LIMIT}`}; медленно и без рывков. Прыжки, рывковые, сложные упражнения, тяжёлая штанга на спину и упражнения вниз головой не подбираются.${prot.length ? ` Без пиковой нагрузки на ${hitsText(prot)}.` : ''}</p>`
    : `<p><b>Без пиковой нагрузки на ${hitsText(prot)}.</b> Такие упражнения не подбираются, а в своём плане заменяются похожими.</p>`;
  /* строгие отметки — что они добавляют и «согласуйте с врачом» прямо в плашке (Елена 3: с целью «Сила» и отметкой «После
     операции на колене» о враче не было ни слова); цель не «Бережно» — строка из переспроса (11l-health.js), если её
     не сказала плашка «Здоровье» */
  const strict = protectOn(S).filter(id => STRICT_NOTE[id]), health = typeof ensureHealth === 'function' && ensureHealth(S).length > 0;
  const strictHtml = strict.length ? `<p>${esc(strict.map(id => STRICT_NOTE[id]).join(' '))}${!gentle && !health && typeof goalOverLine === 'function' ? ' ' + esc(goalOverLine()) : ''}</p>` : '';
  /* стоп-сигналы — один раз: при отметке «Здоровье» они в её плашке прямо над этой (Михаил Аркадьевич 14) */
  /* 4.122 (по безопасности): плашка свёрнута (после «Пропустить» в первых вопросах или при крупном тексте) — стоп-сигналы сердца
     не прячутся вместе с ней: тот же абзац стоит сразу под её заголовком, вне свёрнутой части (gentle-stop-out); раскрыли —
     он внутри, на своём месте (gentleStopPlace), один раз. При отметке «Здоровье» они — в её плашке, как раньше */
  const shut = gentleShut(), stop = health ? '' : `<p class="gentle-stop">${HEART_STOP}</p>`;
  return `${stop ? '<div class="gentle-wrap">' : ''}<details class="gentle-box"${shut ? '' : ' open'}><summary>Как заниматься бережно и когда остановиться</summary>${lead}${strictHtml}
    <p><b>Боль в суставах во время упражнения</b> по шкале от 0 до 10: до 2 — продолжайте; 3–5 — можно, если к утру боль проходит и от недели к неделе не нарастает; больше 5 — остановитесь, уменьшите вес или амплитуду либо замените упражнение.</p>
    ${shut ? '' : stop}
    <p class="gentle-warn">Правило боли взято из лечения боли в ахилловом сухожилии, нагрузка — из рекомендаций для здоровых взрослых: это ориентир, а не лечение. После травмы или операции, при острой боли, отёке, онемении, ощущении нестабильности сустава — сначала к врачу или реабилитологу.</p></details>${shut ? stop.replace('class="gentle-stop"', 'class="gentle-stop gentle-stop-out"') : ''}${stop ? '</div>' : ''}`;
}
/* свёрнута ли плашка: выбор человека, при крупном тексте — свёрнута (foldShut). 4.122 (план, п. 6 — Кира 3): после «Пропустить»
   в первых вопросах она тоже свёрнута — над планом уже строка «Вы пропустили вопросы, поэтому план бережный» (frSkippedHtml),
   а раскрытая плашка (≈660 px на телефоне 390 × 844) отодвигала первую карточку на третий экран. Свёрнута — не спрятана: заголовок
   «Как заниматься бережно и когда остановиться» на виду, раскрыл — так и остаётся (f.gentle = 'open'). План и отбор упражнений
   не меняются: бережный режим, «Что беречь» и «Здоровье» — как были */
function gentleShut(f = ensureFold(S).gentle) {
  return foldShut(f) || (f !== 'open' && !!S.frSkipped && S.goal === 'gentle' && S.mode !== 'custom');
}
/* беговая дорожка при «Коленях» и «Грыже диска»: шаг без бега (отчёт Елены, п. 14) — у бега есть фаза полёта и удар стопы:
   давление в диске при беге трусцой до 0,95 МПа против 0,5 стоя (Wilke et al. 1999); после пластики ПКС бег — только после
   критериев (Aspetar, см. 09f-joint-stress.js). На дорожке скорость задаёт человек, поэтому упражнение остаётся — шагом */
function treadmillWalk(ex) { const on = protectOn(S); return (on.includes('knees') || on.includes('disc')) && typeof stressFlight === 'function' && stressFlight(ex); }
/* Грыжа диска и поясница — советы по технике в карточке («Техника выполнения», как совет про дорожку), без утверждений о
   вреде и без замены упражнения (решение владельца по ревью 4.113, вопрос 3; Елена 9 — тяга эспандера сидя с прямыми ногами,
   Игорь 9 — жим ногами с высокой постановкой стоп). Прямого исследования об этих двух положениях не нашёл (4.113 и 4.118) —
   это совет техники, а не правило подбора. 4.118 (решение владельца по вопросу 2 ревью части Б): и при одной «Пояснице» —
   те же советы с началом «Бережём поясницу»; при «Грыже диска» (она включает «Поясницу») — один совет, вариант грыжи */
const DISC_TIPS = {
  bandrow:{disc:'При грыже диска: сядьте на возвышение или согните колени, поясница ровная.', lumbar:'Бережём поясницу: сядьте на возвышение или согните колени, поясница ровная.'},
  legpresshigh:{disc:'При грыже диска: опускайте платформу, пока таз не отрывается от спинки.', lumbar:'Бережём поясницу: опускайте платформу, пока таз не отрывается от спинки.'},
  /* 4.125 (Елена Н9): «Подъём на носки стоя — гантели по желанию»: у шрагов и прогулки фермера гантели в опущенных руках —
     метка «осевая нагрузка», а здесь гантели не в позе манекена (по желанию), метки нет. Совет в карточке, а не новая метка:
     порогов меток не меняем. Основание: давление в диске L4–5 стоя — 0,5 МПа, с 20 кг в руках у тела — 1,1 МПа (Wilke et al. 1999,
     Spine 24(8):755–762; читал текст: «relaxed standing» 0,5, «holding 20 kg close to the body» 1,1) */
  calfraise:{disc:'При грыже диска: без гантелей или сидя — вес в руках давит на позвоночник сверху.', lumbar:'Бережём поясницу: без гантелей или сидя — вес в руках давит на позвоночник сверху.'},
  /* 4.128 — решение владельца 11.12.2026 (Елена Н10: при одной «Грыже диска» гребной тренажёр подбирается, а в разборе — «здесь пиково
     не нагружено»). Совет в карточке, метки не меняем. Основание: Wilson F., Gissane C., McGregor A., Br J Sports Med 2014; 48(21):1534–1537
     (аннотация, tara.tcd.ie): боль в пояснице у гребцов предсказывают прошлая травма поясницы и объём работы на гребном тренажёре; при
     правильной технике движение идёт поворотом таза в начале и в конце гребка, а не сгибанием и разгибанием поясницы, а с ростом
     нагрузки и длительности техника портится — для вернувшегося после травмы это добавочный риск */
  rower:{disc:'При грыже диска: наклон от таза, поясница ровная; боль в спине — остановитесь.', lumbar:'Бережём поясницу: наклон от таза, поясница ровная; боль в спине — остановитесь.'}
};
function discTip(ex) {
  const t = ex && DISC_TIPS[ex.id]; if (!t) return '';
  const on = protectOn(S); return on.includes('disc') ? t.disc : on.includes('lumbar') ? t.lumbar : '';
}

document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.painBack) { painReturn(t.dataset.painBack); regen(); return; }
  if (!t.dataset.protect) return;
  const id = t.dataset.protect; if (!PROTECT_BY[id]) return;
  /* Обычная отметка под строгой не снимается одним касанием (4.113, Елена 1 — единственное блокирующее): касание «Колени»
     при «После операции на колене» молча снимало обе, и в плане сразу появлялись приседания. Теперь строгая отметка держит
     свою обычную: касание оставляет обе и говорит, как снять (сначала — строгую, отдельным касанием). Снять строгую —
     обычная остаётся. Так же в первых вопросах (11k-first-run.js). */
  const holder = protectHolder(protectOn(S), id);
  if (holder) { protectHeldSay($('#j-held'), id, holder); return; }
  const drop = list => list.filter(x => x !== id);
  if (protectOn(S).includes(id)) {
    S.protect = drop(S.protect);
    const c = S.mode === 'custom' ? customOf() : null;
    if (c && c.protect) { c.protect = drop(c.protect); if (!c.protect.length) delete c.protect; }
  } else S.protect = S.protect.concat(id);
  ensureProtect(S); regen();
});
/* стоп-сигналы — там, где их видно: свёрнута плашка — сразу под ней, раскрыта — внутри перед оговоркой; абзац один и тот же */
function gentleStopPlace(box) {
  const next = box.nextElementSibling, out = next && next.classList.contains('gentle-stop') ? next : null, inn = box.querySelector('.gentle-stop');
  if (box.open && out) { out.classList.remove('gentle-stop-out'); box.insertBefore(out, box.querySelector('.gentle-warn')); }
  else if (!box.open && inn) { inn.classList.add('gentle-stop-out'); box.after(inn); }
}
document.addEventListener('toggle', e => {
  if (!e.target.classList || !e.target.classList.contains('gentle-box')) return;
  gentleStopPlace(e.target);
  /* запоминается только то, что сменил человек: событие toggle приходит и после отрисовки уже раскрытого блока */
  const shut = !e.target.open, f = ensureFold(S); if (shut === gentleShut(f.gentle)) return;
  f.gentle = shut ? true : 'open'; saveSettings();
}, true);
