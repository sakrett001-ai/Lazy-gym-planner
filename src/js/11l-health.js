/* ===================== ЗДОРОВЬЕ: КОРОТКИЙ ВОПРОС И ОГОВОРКИ =====================
   Решение владельца 15.11.2026 («Согласен»; замечания кардиолога, Михаил п. 3, 10): необязательный вопрос о здоровье
   в первом запуске — по образцу PAR-Q+ (Warburton D.E.R., Jamnik V.K., Bredin S.S.D., Gledhill N. on behalf of the PAR-Q+
   Collaboration; бланк «2024 PAR-Q+», версия 01-11-2024, проверено по тексту бланка). Семь общих вопросов PAR-Q+: 1) врач
   говорил о болезни сердца или повышенном давлении; 2) боль в груди в покое, в быту или при нагрузке; 3) потеря равновесия
   от головокружения или потеря сознания за последние 12 месяцев; 4) другая хроническая болезнь; 5) лекарства от хронической
   болезни; 6) проблема с костями, суставами, мышцами, связками или сухожилиями сейчас или за 12 месяцев, которую нагрузка
   может ухудшить; 7) врач говорил заниматься только под наблюдением. При беременности — посоветоваться с врачом.
   Здесь — восемь пунктов: шесть, о которых договорились с владельцем (давление и сердце, боль в груди, головокружения и
   обмороки, беременность, недавняя операция или травма, врач ограничил нагрузку), и вопросы 4–5 бланка — другая хроническая
   болезнь и лекарства от неё (решение владельца по 4.106, вопрос 5), одним необязательным вопросом в последнем шаге
   первого запуска (лишнего шага нет) и в параметрах — для тех, кто уже пользуется приложением. При любом «да» — спокойное
   «сначала посоветуйтесь с врачом», цель «Бережно» и оговорки о дыхании и пульсе. Без диагнозов и запретов. Ответы — только
   в параметрах на устройстве (S.health); в аккаунт и копию параметров попадают так же, как отметки «Что беречь». */
const HEALTH = [
  {id:'heart', name:'Повышенное давление или болезни сердца'},
  {id:'chest', name:'Боль в груди при нагрузке или в покое'},
  {id:'dizzy', name:'Головокружения или обмороки за последний год'},
  {id:'chronic', name:'Другая хроническая болезнь'},
  {id:'meds', name:'Лекарства от хронической болезни'},
  {id:'pregnant', name:'Беременность'},
  {id:'surgery', name:'Недавняя операция или травма'},
  {id:'doctor', name:'Врач ограничил нагрузку'}
];
const HEALTH_BY = Object.assign(Object.create(null), Object.fromEntries(HEALTH.map(h => [h.id, h])));
function ensureHealth(s) { s.health = Array.isArray(s.health) ? HEALTH.map(h => h.id).filter(id => s.health.includes(id)) : []; return s.health; }
ensureHealth(S);

/* ---------- оговорка о дыхании ----------
   У тяжёлой базы (schemeOf: heavy), там, где советуют задержку дыхания, у жимов над головой и у упражнений вниз головой —
   одна и та же строка (замечания кардиолога, Михаил п. 2, 7, 11):
   · натуживание с задержкой дыхания — часть очень высокого давления при тяжёлом подходе: жим ногами до отказа — в среднем
     320/250 мм рт. ст., у одного из пяти — выше 480/350 (MacDougall J.D., Tuxen D., Sale D.G., Moroz J.R., Sutton J.R.,
     J Appl Physiol 1985, 58(3):785–790, аннотация);
   · рекомендация Американской кардиологической ассоциации — выдыхать на усилии, вдыхать при расслаблении, не задерживать
     дыхание и не натуживаться (Williams M.A. et al., Circulation 2007, 116:572–584 — по пересказу Reuters Health в Rehab
     Management, 20.07.2007; текст заявления не открылся);
   · глаза: жим лёжа с задержкой дыхания поднимал давление в глазу у 90 % (в среднем на 4,3 мм рт. ст.), с обычным дыханием —
     у 62 % (на 2,2) — Vieira G.M. et al., Arch Ophthalmol 2006, 124:1251–1254 (по пресс-релизу журнала, EurekAlert);
     положение вниз головой — давление в глазу за минуту с 17 до 28–29 мм рт. ст. и у больных глаукомой, и у здоровых —
     Jasien J.V., Jonas J.B., de Moraes C.G., Ritch R., PLoS ONE 2015, 10(12):e0144505 (аннотация);
   · беременность: при головокружении от натуживания — не задерживать дыхание; если лёжа на спине нехорошо — сменить
     положение — 2019 Canadian Guideline for Physical Activity throughout Pregnancy (Mottola M.F. et al., J Obstet Gynaecol
     Can 2018, 40(11):1549–1559).
   Вниз головой — голова ниже и плеч, и таза больше чем на 5 см в каком-то положении повторения (по позе манекена):
   гиперэкстензия, упор углом и упор углом с ногами на скамье, жим на скамье с обратным наклоном, отжимания с ногами на скамье,
   скручивания на скамье с обратным наклоном. */
const BREATH_MED = 'При повышенном давлении, болезнях сердца, глаукоме и при беременности не задерживайте дыхание: выдыхайте на усилии.';
const HEAD_DOWN_MED = 'Голова ниже сердца поднимает давление в голове и глазах: при глаукоме, повышенном давлении и болезнях сердца выберите упражнение без положения вниз головой.';
const HEAD_DOWN = new Map();
function headDown(ex) {
  if (HEAD_DOWN.has(ex.id)) return HEAD_DOWN.get(ex.id);
  let low = -Infinity;
  const rig = ex.anim && ex.anim.catalogRig;
  if (rig && typeof CATALOG_POSES !== 'undefined' && CATALOG_POSES[ex.id]) for (let i = 0; i <= 20; i++) {
    const R = rig(i / 20); if (!R.frames || !R.head) break;
    low = Math.max(low, Math.min(R.head[1] - (R.shL[1] + R.shR[1]) / 2, R.head[1] - R.hip[1]));
  }
  const v = low > 5; HEAD_DOWN.set(ex.id, v); return v;
}
function breathCaveat(ex) {
  const hold = /вдох[^.]*задержк/i.test(ex.breath || ''), heavy = typeof schemeOf === 'function' && schemeOf(ex) === 'heavy';
  const over = typeof PATTERN !== 'undefined' && PATTERN[ex.id] === 'vpush', down = headDown(ex);
  if (!hold && !heavy && !over && !down) return '';
  return down ? BREATH_MED + ' ' + HEAD_DOWN_MED : BREATH_MED;
}

/* При отмеченных давлении или сердце, боли в груди, головокружениях и беременности упражнения вниз головой не подбираются
   (давление в глазу в положении вниз головой — с 17 до 28–29 мм рт. ст., Jasien et al. 2015; при головокружении — риск
   упасть, вставая): в подборе, в заменах и в своём плане — как с отметками «Что беречь?». То же с целью «Бережно» без
   отметок: вопрос о здоровье необязательный, о давлении человек может не сказать (решение владельца по 4.106, вопрос 3). */
const HEALTH_NO_HEAD_DOWN = ['heart', 'chest', 'dizzy', 'pregnant'];
/* Беременность (решение владельца 29.11.2026, вопрос 2): ни при какой цели и формате — без упражнений лёжа на животе,
   прыжков и упражнений на равновесие с весом (признаки — 09f-joint-stress.js: stressProne, stressJump, stressBalanceLoaded;
   основание и что прочитано — там же). 4.119 (решение владельца 03.12.2026, вопрос 2; Михаил Аркадьевич 1): и без
   взрывных движений гирей у живота — махов, взятия на грудь, рывка (stressBallistic) — и без упражнений, где падают вперёд
   на руки, — скандинавских сгибаний (stressFallCatch): по Канадскому руководству 2019 — без занятий с опасностью падения,
   в примерах — тяжелоатлетические упражнения. Отдельного подтверждения врача при беременности нет (то же решение).
   Головокружения и обмороки (4.119, Михаил Аркадьевич 5): без равновесия с весом и без падения вперёд на руки — как при
   беременности. Руководство ESC 2018 по обморокам (Brignole M. et al., Eur Heart J 2018, 39(21):1883; читал текст,
   PDF репозитория boris.unibe.ch): лечение нужно, когда обморок без предвестников или с очень коротким грозит травмой
   и когда он случается при занятии с высоким риском (вождение, работа с машинами, полёт, спортивные соревнования); при
   предвестниках — сразу сесть или лечь и напрячь мышцы ног (раздел 5.2.1). Прямо о силовых упражнениях на одной ноге там
   ничего нет: правило по аналогии с уже убранными упражнениями вниз головой (чтобы не упасть, вставая): с весом в руках
   на одной ноге быстро сесть нельзя, а падение со снарядом — травма. Почему не подходит — словами, для замен и списков. */
function healthWhy(ex) {
  const h = ensureHealth(S);
  if ((S.goal === 'gentle' || h.some(id => HEALTH_NO_HEAD_DOWN.includes(id))) && headDown(ex)) return 'положение вниз головой';
  if (typeof stressProne !== 'function') return '';
  if (h.includes('pregnant')) {
    if (stressProne(ex)) return 'беременность: лёжа на животе';
    if (stressJump(ex)) return 'беременность: прыжки';
    if (stressBalanceLoaded(ex)) return 'беременность: равновесие с весом';
    if (stressBallistic(ex)) return 'беременность: гиря разгоняется у живота';
    if (stressFallCatch(ex)) return 'беременность: можно упасть вперёд';
  }
  if (h.includes('dizzy')) {
    if (stressBalanceLoaded(ex)) return 'головокружения: равновесие с весом';
    if (stressFallCatch(ex)) return 'головокружения: можно упасть вперёд';
  }
  return '';
}
function healthOk(ex) { return !healthWhy(ex); }

/* цель не «Бережно» при отметках — строка в плашке (решение владельца, вопрос 3) */
function goalOverLine() {
  /* свой план (от тренера, по ссылке, из файла): упражнения подчиняются отметкам, а нагрузка — автора плана (Елена 11) */
  if (S.mode === 'custom') return 'Нагрузка этого плана — как задал его автор (цель «{goal}»): только если врач разрешил такую нагрузку. Если не уверены, выберите «Бережно» в параметрах плана.'.replace('{goal}', GOALS[S.goal].name);
  return 'Выбрана цель «{goal}» — только если врач разрешил такую нагрузку. Если не уверены, верните «Бережно».'.replace('{goal}', GOALS[S.goal].name);
}
/* ---------- плашка в плане при отмеченном здоровье ---------- */
/* Беременность: стоп-сигналы — 2019 Canadian Guideline (Mottola et al., Box 2, читал текст): одышка, которая не проходит
   в покое; сильная боль в груди; регулярные болезненные схватки; кровотечение; подтекание вод; головокружение или
   дурнота, которые не проходят в покое. ACOG (Committee Opinion 804 — по пересказу Lamaze для пациентов; сам текст не
   открылся) добавляет головную боль, мышечную слабость, мешающую держать равновесие, боль или отёк в икре. Нагрузку —
   с врачом, который ведёт беременность (там же: при противопоказаниях занятия меняют или не начинают). Срок не
   спрашиваем (решение владельца). */
/* что не подбирается — одной строкой (4.119: добавлены гиря у живота и падение вперёд) */
const PREG_OUT = 'Не подбираются упражнения лёжа на животе, прыжки, упражнения на равновесие с весом, махи, взятие и рывок гири и упражнения, в которых можно упасть вперёд.';
/* головокружения и обмороки (4.119; основание — у healthWhy): что не подбирается и что делать при дурноте — ESC 2018, раздел 5.2.1 */
/* 4.122: две строки — что делать при дурноте (на виду, healthKeep) и что не подбирается (в «Подробнее»): строка о сахаре на виду
   (решение координатора) отодвинула при шрифте 200 % первую карточку за 7 экранов (7,5) — слова те же, ничего не убрано */
const DIZZY_ACT = 'Если закружилась голова или потемнело в глазах — сразу положите снаряд и сядьте или лягте.';
const DIZZY_OUT = 'Упражнения вниз головой, на равновесие с весом и упражнения, в которых можно упасть вперёд, не подбираются.';
/* 4.120 (решение владельца по 4.119): расхождение прямых мышц живота — 2019 Canadian Guideline for Physical Activity throughout
   Pregnancy (Mottola M.F. et al., Br J Sports Med 2018, 52(21):1339–1346; читал текст статьи на bjsm.bmj.com, раздел
   «Safety precautions»): «During pregnancy, some women will experience a visible separation of their abdominal muscles, called
   diastasis recti. Those women are counselled to seek physiotherapy advice and avoid abdominal strengthening exercises (eg,
   abdominal curls) as this may worsen the condition, increasing the likelihood of requiring postnatal repair. However,
   continuing aerobic exercise such as walking is associated with decreased odds of developing diastasis recti». Совет — тем,
   у кого расхождение есть, а не всем беременным: скручивания из подбора при беременности не убираются (вопрос владельцу —
   в заметках ревью 4.120). «Physiotherapy» — не «физиотерапевт» (в России это врач лечения током, теплом, светом), а
   специалист по восстановлению движения — реабилитолог; так же — в строке об операции и травме (HEALTH_TIPS.surgery). */
const PREG_DR = 'Если мышцы живота заметно разошлись по средней линии (диастаз), не делайте упражнений на пресс, например скручиваний, и покажитесь реабилитологу.';
/* Стоп-сигналы при беременности — одним абзацем с общими (HEART_STOP, 11g-gentle.js), а не двумя подряд (4.120): при шрифте
   200 % плашка беременности отодвигала первую карточку за 7 экранов (tools/ui-check-4120b.mjs; Галина 10 — 4.118). Признаки —
   все из обоих: беременности (Box 2 руководства и ACOG, см. выше) и сердца (памятка ACSM); где они расходятся — строже:
   одышка и головокружение — «необычная» и любое (ACSM), а не только «не проходят в покое»; боль или давление в груди — любые,
   а не только «сильная боль». Скорая при боли в груди, которая не проходит, — как в HEART_STOP. */
const PREG_STOP = 'Сразу прекратите занятие и обратитесь к врачу, если появились кровянистые выделения, подтекание вод, регулярные болезненные схватки, боль или давление в груди, боль в шее, челюсти или руке, необычная одышка, необычная усталость, перебои в сердце, головокружение или ощущение, что вот-вот потеряете сознание, головная боль, мышечная слабость, из-за которой трудно держать равновесие, боль или отёк в икре. Если боль или давление в груди не проходят, когда вы остановились, — сразу вызывайте скорую.';
/* Лекарства (решение владельца по ревью 4.113, вопрос 5: добавить, только когда прочитан источник; 4.118; 4.119):
   · сахароснижающие — ADA, Standards of Care in Diabetes—2026, раздел 5 «Facilitating Positive Health Behaviors…», подраздел
     «Hypoglycemia» в физической активности (Diabetes Care 2026, 49(Suppl 1):S89–S131; читал текст раздела, PDF, 4.118 и
     снова 4.119): у тех, кто получает инсулин и/или стимуляторы его выделения (insulin secretagogues), занятие может
     вызвать гипогликемию, если не поменять дозу или углеводы; при сахаре перед занятием ниже 90 мг/дл может понадобиться
     съесть углеводы; низкий сахар бывает и через несколько часов после занятия. 4.119 (Михаил Аркадьевич 3): круг
     лекарств — как в источнике, а не «любые таблетки, которые снижают сахар» (метформин и другие сами по себе сахар
     слишком низко не роняют); какие таблетки «усиливают выделение инсулина», человек сам не знает — спросить врача.
     Держать под рукой быстрые углеводы — Indian Health Service, Diabetes Standards of Care, «Physical Activity» (читал
     страницу в 4.118; она ссылается на ADA 2025 и консенсус ACSM 2022);
   · мочегонные — позиция ACSM «Exercise and Hypertension» (Pescatello et al., Med Sci Sports Exerc 2004, 36(3):533–553; читал
     текст): бета-блокаторы и мочегонные ухудшают способность регулировать температуру тела; знать признаки перегрева, пить
     воду, в жару и при высокой влажности снижать интенсивность или длительность. 4.119 (Михаил Аркадьевич 2): мочегонные
     часто у людей с сердечной недостаточностью, а им питьё ограничивают — 2021 ESC Guidelines for heart failure (McDonagh T.A.
     et al., Eur Heart J 2021, 42:3599–3726; читал текст, PDF на heartfailurematters.org, таблица 12 «Patient education and
     self-care»): избегать больших объёмов жидкости; при тяжёлой сердечной недостаточности или низком натрии можно
     ограничить питьё до 1,5–2 л в сутки; где питьё ограничено — в жару и влажность пить больше, чтобы не обезводиться;
     питьё подстраивать под вес, жару и влажность. Поэтому «пейте воду» — с оговоркой «если питьё ограничено — спросите врача,
     сколько пить». В 4.119 ради места при шрифте 200 % строка была короче; 4.122 (плашка короче — второстепенные строки по
     «Подробнее», решение владельца по вопросу 5 плана 4.118) — снова полная, как решили по ревью 4.119. Перечитано в 4.122:
     ACSM «Exercise and Hypertension» (PDF, univr.it) — «beta blockers and diuretics impair the ability to regulate body
     temperature during exercise», «the role of adequate hydration», «decreasing the exercise dosage (time and intensity) during
     periods of increased heat or humidity»; «до, во время и после» — позиция ACSM «Exercise and Fluid Replacement» (MSSE 2007,
     английское резюме в документе VSG, sportgeneeskunde.com): «The goal of prehydrating is to start the activity euhydrated»,
     «The goal of drinking during exercise is to prevent excessive … dehydration», «After exercise, the goal is to replace any
     fluid electrolyte deficit»; при ограничении питья — British Heart Foundation, «Fluid restriction for heart failure in hot
     weather»: в жару и влажность «increase your fluid intake to prevent dehydration», «check with your healthcare team»,
     «Never change your fluid limit on your own»;
   · лекарства от давления — та же позиция ACSM «Exercise and Hypertension» (Pescatello et al., MSSE 2004; читал текст):
     альфа-блокаторы, блокаторы кальциевых каналов и сосудорасширяющие могут вызвать резкое падение давления, если занятие
     оборвать сразу, — заминку удлинить (4.118, решение владельца по вопросу 3 ревью части Б).
   Строки — при отметке «Лекарства от хронической болезни»; строки о воде и о заминке — и при отметке «давление или болезни
   сердца» (решение владельца 03.12.2026, вопрос 3: многие с давлением отметят только её — таблетки от давления для них
   сами собой разумеются); строка о сахаре — только при «Лекарствах». Дозы и еду — с врачом */
const MEDS_SUGAR = 'Если вы принимаете инсулин или таблетки, которые усиливают выделение инсулина, сахар может упасть во время занятия и в ближайшие часы после него: держите под рукой быстрые углеводы (сок, сахар, глюкозу в таблетках). Спросите врача, относятся ли ваши таблетки к таким и нужно ли менять дозу или еду в дни тренировок.';
const MEDS_HEAT = 'Мочегонные и бета-блокаторы мешают телу охлаждаться: в жару и духоту занимайтесь легче и короче, пейте воду до, во время и после занятия; если питьё ограничено — спросите врача, сколько пить в дни тренировок и в жару.';
const MEDS_BP = 'Лекарства от давления: заканчивайте занятие постепенно — несколько минут спокойного шага.';
const HEALTH_TIPS = {
  heart:[MEDS_HEAT, MEDS_BP],
  meds:[MEDS_SUGAR, MEDS_HEAT, MEDS_BP],
  pregnant:[PREG_OUT, 'Если лёжа на спине становится нехорошо, выполняйте упражнение сидя или на боку.', PREG_DR],
  dizzy:[DIZZY_ACT, DIZZY_OUT],
  surgery:'После операции или травмы нагрузку и сроки согласуйте с врачом или реабилитологом; в «Что беречь?» отметьте, что восстанавливается.'
};
/* Плашка беременности короче (4.120): при шрифте 200 % с новой строкой о диастазе первая карточка уходила за 7 экранов (было
   7,6 и на 4.119). Без потерь для неё: «Нагрузку согласуйте с врачом, который ведёт беременность» — вместо общей «Спросите
   врача…», а не второй строкой; о дыхании — только про беременность (общая строка BREATH_MED называет давление, сердце и
   глаукому — при отметке «давление» она остаётся целиком); строка о лекарствах, снижающих пульс (бета-блокаторы), — при
   любой отметке, кроме одной беременности (беременная с повышенным давлением, которой назначили бета-блокатор, отмечает
   и «давление» — строка вернётся; при остальных отметках — как раньше). Стоп-сигналы — одним абзацем (PREG_STOP). */
const PULSE_MED = 'Если вы принимаете лекарства, которые снижают пульс (например, бета-блокаторы), пульс с часов не показывает нагрузку — ориентируйтесь на дыхание и самочувствие.';
const PULSE_MED_MARKS = ['heart', 'chest', 'dizzy', 'chronic', 'meds', 'doctor', 'surgery'];
const PREG_BREATH = 'При беременности не задерживайте дыхание: выдыхайте на усилии.';
const PREG_DOC = 'Нагрузку согласуйте с врачом, который ведёт беременность.';
/* 4.122 (Вера 4, Михаил Аркадьевич 10; решение владельца по вопросу 5 плана 4.118): плашка короче. Всегда видны «посоветуйтесь
   с врачом» и стоп-сигналы: что отмечено и строка о враче (до осмотра — «не тренируйтесь»), «врач разрешил — если признаки
   повторятся, прекратите», врач, который ведёт беременность, после операции или травмы — согласовать с врачом или
   реабилитологом (владелец: «по коленям надо максимально застраховаться»), при головокружениях — что делать при дурноте,
   при лекарствах — строка о сахаре (инсулин и таблетки, усиливающие выделение инсулина: решение координатора по ревью 4.122 —
   падение сахара на занятии — острый риск того же рода, что головокружение), стоп-сигналы одним абзацем; цель не «Бережно» —
   строка «только если врач разрешил». Строка «Пока выбрана цель «Бережно»…» — первой в «Подробнее» (это не о безопасности;
   с ней и строкой о сахаре на виду при шрифте 200 % первая карточка уходила за 7 экранов). Остальное — по касанию «Подробнее: …» (на кнопке — о чём там: дыхание, пульс, лекарства,
   беременность, возраст): те же строки в том же порядке, ничего не убрано. Плашка, как и раньше, раскрыта (решение 4.118),
   «Подробнее» помнится до перезагрузки страницы (healthMore). Проверки — tools/clarity-4122.test.js, tools/ui-check-4122b.mjs */
let healthMore = false;
/* о чём второстепенная строка — для надписи «Подробнее: …» */
function healthTopic(t) {
  if (t === BREATH_MED || t === PREG_BREATH) return 'дыхание';
  if (t === PULSE_MED) return 'пульс';
  if (t === MEDS_SUGAR || t === MEDS_HEAT || t === MEDS_BP) return 'лекарства';
  return HEALTH_TIPS.pregnant.includes(t) ? 'беременность' : '';
}
/* строки, которые видны всегда: стоп-сигналы, «согласуйте с врачом», что делать при дурноте и при падении сахара */
const healthKeep = t => t === HEART_STOP || t === PREG_STOP || t === PREG_DOC || t === HEALTH_TIPS.surgery || t === DIZZY_ACT || t === MEDS_SUGAR;
/* 4.123 (Тимур 5; решение по плану 4.118): стоп-сигналы — первым абзацем сразу под заголовком плашки, до «Вы отметили…»; затем
   отмеченное и «спросите врача», остальное, что на виду, и «Подробнее». Слова прежние — меняется только порядок. Плашка — на жёлтых
   токенах --warn-bg / --warn-ink, абзац стоп-сигналов — с красной чертой слева (красный — только опасное: 29-gentle.css) */
const healthStop = t => t === HEART_STOP || t === PREG_STOP;
function healthHtml() {
  const list = ensureHealth(S);
  if (!list.length) return '';
  /* до осмотра врача (боль в груди, обмороки) наверху — «не тренируйтесь»: о враче беременности — строкой, как раньше */
  const preg = list.includes('pregnant'), hold = medHold();
  /* стоп-сигналы (последний элемент tips) — первым абзацем плашки (4.123); при беременности — общий абзац с её признаками (PREG_STOP) */
  const tips = [preg && !list.includes('heart') ? PREG_BREATH : BREATH_MED].concat(list.some(id => PULSE_MED_MARKS.includes(id)) ? [PULSE_MED] : [], preg && hold ? [PREG_DOC] : [],
    [...new Set(list.filter(id => HEALTH_TIPS[id]).flatMap(id => HEALTH_TIPS[id]))], preg ? PREG_STOP : HEART_STOP);
  const stop = tips.find(healthStop), keep = tips.filter(t => healthKeep(t) && !healthStop(t)), more = tips.filter(t => !healthKeep(t)), age = healthAgeAsk();
  const topics = [...new Set(more.map(healthTopic).filter(Boolean).concat(age ? ['возраст'] : []))];
  return `<details class="health-box"${ensureFold(S).health ? '' : ' open'}><summary>Здоровье: сначала посоветуйтесь с врачом</summary>
    <p class="hb-stop">${esc(stop)}</p>
    <p><b>Вы отметили:</b> ${esc(list.map(id => HEALTH_BY[id].name.toLowerCase()).join('; '))}. ${hold ? 'До осмотра врача не тренируйтесь.' : preg ? PREG_DOC : 'Спросите врача, какая нагрузка вам подходит.'}${S.goal === 'gentle' ? '' : ' ' + goalOverLine()}</p>
    ${medHoldIds().length && !medHold() ? `<p>${esc(MED_OK_LINE)}</p>` : ''}
    ${keep.length ? `<ul class="hb-keep">${keep.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    <details class="hb-more"${healthMore ? ' open' : ''}><summary>${topics.length ? 'Подробнее: {what}'.replace('{what}', topics.join(', ')) : 'Подробнее'}</summary>
    ${S.goal === 'gentle' ? `<p>${'Пока выбрана цель «Бережно» — лёгкий вес, медленно.'}</p>` : ''}${age ? `<p class="health-age">${esc(AGE_ASK_LINE)}</p>` : ''}${more.length ? `<ul>${more.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    <p class="gentle-warn">Ответы хранятся только на этом устройстве. Изменить их можно в параметрах, в разделе «Здоровье».</p></details></details>`;
}

/* ---------- смена цели при отметке о здоровье или строгой отметке: один переспрос ----------
   Решение владельца 29.11.2026 (вопрос 3 плана 4.112; Михаил Аркадьевич 3, Елена 3, Игорь 12): одно касание по цели
   снимало «Бережно» у человека с давлением или после операции на колене — и сразу 4 × 3–5 при 81–88 %. Не запрещать:
   один переспрос «Врач разрешил такую нагрузку?» на каждую смену цели кнопкой в параметрах (с «Бережно» или между
   другими целями) и строка в плашке «Здоровье» (healthHtml) или «Бережный режим» (gentleHtml), пока цель не «Бережно».
   Переспрос — в параметрах под кнопками цели: фокус на «Нет — оставить …» (4.125: она главная, «Да, врач разрешил» — рамкой),
   вопрос — описание обеих кнопок (aria-describedby), Esc и «Нет» — цель прежняя, фокус на её кнопке. Цель, пришедшая со своим планом, копией или ссылкой, переспроса
   не вызывает — о ней говорит строка в плашке. */
let goalAsk = null; /* {to: цель, которую выбрали} */
/* что отмечено — для переспроса: «давление или болезни сердца; после операции на колене». add — отметки, которых ещё нет
   в параметрах: из окна плана по ссылке при первом запуске, из копии при восстановлении ({protect, health}) */
function goalAskMarks(add = null) {
  const protect = protectNorm(protectOn(S).concat(add && add.protect || [])), hl = ensureHealth(S).concat(add && add.health || []);
  const strict = protect.filter(id => PROTECT_BY[id] && PROTECT_BY[id].base).map(id => PROTECT_BY[id].name.toLowerCase());
  return HEALTH.filter(h => hl.includes(h.id)).map(h => h.name.toLowerCase()).concat(strict);
}
function goalNeedsAsk(to) { return to !== 'gentle' && to !== S.goal && GOALS[to] && goalAskMarks().length > 0; }
/* текст вопроса: «Цель «Сила» — стать сильнее: тяжёлый вес…» (4.119, Михаил Аркадьевич 7: было «Цель «Сила»: Стать сильнее:» —
   два двоеточия и прописная после двоеточия). Несколько целей (планы по ссылке) — списком */
function goalAskText(goals, marks) {
  const G = goals.map(g => GOALS[g]).filter(Boolean);
  const head = G.length === 1 ? 'Цель «{goal}» — {about}'.replace('{goal}', G[0].name).replace('{about}', lowFirst(G[0].about)) : 'Цели планов: {goals}.'.replace('{goals}', G.map(g => `«${g.name}»`).join(', '));
  return head + ' ' + 'Вы отметили: {marks}.'.replace('{marks}', marks.join('; '));
}
/* 4.125 (Михаил Аркадьевич Н4, вопрос 4.123 Б; решение владельца 09.12.2026): главная кнопка — безопасный ответ «Нет — оставить
   «Бережно»» (или ту цель, что выбрана сейчас), на ней фокус; «Да, врач разрешил — «…»» — рамкой. Было: крупная синяя «Да» и
   маленькая «Отмена» — «нажми и иди дальше», а пожилые нажимают главную кнопку не читая */
const askNoLabel = goal => 'Нет — оставить «{goal}»'.replace('{goal}', GOALS[goal] ? GOALS[goal].name : GOALS.gentle.name);
function goalAskHtml() {
  if (!goalAsk || !GOALS[goalAsk.to]) return '';
  const G = GOALS[goalAsk.to];
  return `<p id="goal-ask-q"><b>${'Врач разрешил такую нагрузку?'}</b> ${esc(goalAskText([goalAsk.to], goalAskMarks()))}</p>
    <div class="goal-ask-b"><button type="button" class="btn" data-goal-no="1" aria-describedby="goal-ask-q">${esc(askNoLabel(S.goal))}</button><button type="button" class="btn btn-2" data-goal-ok="${goalAsk.to}" aria-describedby="goal-ask-q">${esc('Да, врач разрешил — «{goal}»'.replace('{goal}', G.name))}</button></div>`;
}
function renderGoalAsk() {
  const box = $('#goal-ask'); if (!box) return;
  box.innerHTML = goalAskHtml(); box.hidden = !goalAsk;
}
function goalAskOpen(to) { goalAsk = {to}; renderGoalAsk(); const b = $('#goal-ask [data-goal-no]'); if (b) b.focus(); }
function goalAskClose(focusGoal = true) {
  goalAsk = null; renderGoalAsk();
  if (focusGoal) { const b = $(`#f-goal [data-v="${S.goal}"]`); if (b) b.focus(); }
}
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('button'); if (!t) return;
    if (t.dataset.goalNo) return goalAskClose();
    if (!t.dataset.goalOk || !goalAsk || goalAsk.to !== t.dataset.goalOk) return;
    const to = goalAsk.to; goalAsk = null;
    S.goal = to; delete S.frSkipped; storePlanSetting('goal'); gentleNoStatic(); regen();
    const b = $(`#f-goal [data-v="${to}"]`); if (b) b.focus();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && goalAsk && e.target.closest && e.target.closest('#goal-ask')) { e.preventDefault(); goalAskClose(); } });
}

/* ---------- тот же переспрос, когда цель не «Бережно» приходит планом по ссылке или из файла и через «Взять из копии» ----------
   4.119 (Елена 2, 4): в окне плана по ссылке при первом запуске отметили «После операции на колене» и «Грыжа диска», окно
   писало «План будет бережным», а добавлялся план тренера с целью «Масса» (3 × 6–10) — без вопроса о враче, который задают
   в параметрах; из копии с целью «Масса» цель приходила так же молча. Теперь при строгих отметках («После операции на колене»,
   «Грыжа диска») и при отметках «Здоровье» — здешних, из окна плана или из копии — сначала тот же вопрос: «Да, врач
   разрешил» — цель как в плане или копии, «Отмена» — цель «Бережно» (план добавится, планы и настройки возьмутся из копии).
   Окно ссылки — без «План будет бережным», пока это не так (11k-first-run.js: frMarksSum, frMarksHtml). */
/* 4.125 (п. 5): слова — под новые кнопки; «Нет» по ссылке — план с нагрузкой «Бережно» (planInGoalApply), а не только надпись */
const ASK_GENTLE_PLAN = 'Если врач не разрешал или вы не уверены — «Нет»: план добавится с нагрузкой «Бережно» (лёгкий вес, 12–15 повторов) и вашим уровнем.';
const ASK_GENTLE_COPY = 'Если врач не разрешал или вы не уверены — «Нет»: планы и настройки возьмутся из копии, а цель будет «Бережно».';
const ASK_NO_PLAN = 'Нет — добавить как «Бережно»', ASK_NO_COPY = 'Нет — восстановить с «Бережно»';
function askBlockHtml(id, goals, marks, note, okAttr, noAttr, noLabel) {
  const G = goals.map(g => GOALS[g]).filter(Boolean);
  const ok = G.length === 1 ? 'Да, врач разрешил — «{goal}»'.replace('{goal}', G[0].name) : 'Да, врач разрешил';
  return `<div class="goal-ask" id="${id}" role="group" aria-labelledby="${id}-h"><p id="${id}-q"><b id="${id}-h">${'Врач разрешил такую нагрузку?'}</b> ${esc(goalAskText(goals, marks))} ${esc(note)}</p>
    <div class="goal-ask-b"><button type="button" class="btn" ${noAttr} aria-describedby="${id}-q">${esc(noLabel)}</button><button type="button" class="btn btn-2" ${okAttr} aria-describedby="${id}-q">${esc(ok)}</button></div></div>`;
}
/* план по ссылке или из файла: цели выбранных планов, которые не «Бережно» (план без цели берёт цель параметров — её
   человек уже выбрал сам) и отметки — здешние и отмеченные в окне при первом запуске */
const planInFirstMarks = () => typeof planInFirst === 'function' && planInFirst() && typeof FR !== 'undefined' ? FR.A : null;
function planInGoalNeed(pick, marksAdd = planInFirstMarks()) {
  const goals = [...new Set(pick.map(p => p.goal).filter(g => g && g !== 'gentle' && GOALS[g]))];
  const marks = goals.length ? goalAskMarks(marksAdd) : [];
  return goals.length && marks.length ? {goals, marks} : null;
}
/* ответ: 'gentle' — у этих планов цель «Бережно»; 'ok' — как в плане.
   4.125 (Елена Н2 — «опасно»): «Отмена» меняла только цель — в карточках оставались «4 × 3–5, отдых 3 мин» и «3 × 6–8, темп 1/2 с»
   под «БЕРЕЖНО» и уровень автора («ОПЫТНЫЙ»): подходы, повторы, отдых и темп в ссылке записаны явно (exportItem, 11e-plan-files.js),
   а свой план берёт их поверх цели (customRx). Теперь «Нет» пересобирает нагрузку под «Бережно», как «Взять из копии» с «Нет»
   (там план собирается заново по цели): у упражнений снимаются подходы, повторы, отдых, темп и вес по плану (вес автора — для его
   повторов), уровень — получателя, неделя цикла — его же. Упражнения, заметки и пары суперсета — как у автора */
const PLAN_DOSE = ['sets', 'reps', 'rest', 'tempo', 'kg', 'ku'];
function planInGoalApply(pick, answer, level = planInLevel()) {
  if (answer !== 'gentle') return pick;
  for (const p of pick) {
    if (!p.goal || p.goal === 'gentle') continue;
    p.goal = 'gentle'; p.level = level; delete p.week;
    for (const list of [p.items, p.all]) if (Array.isArray(list)) for (const it of list) for (const k of PLAN_DOSE) delete it[k];
  }
  return pick;
}
/* уровень получателя: свой, в обычном плане (пока открыт свой план — тот, что для обычных планов, S.gen); первый запуск по ссылке —
   уровень, с которым его примут первые вопросы (firstRunApply: «Новичок») */
function planInLevel() {
  if (typeof planInFirst === 'function' && planInFirst()) return LEVELS[FR.A.level] ? FR.A.level : FIRST_DEFAULTS.level;
  const v = S.mode === 'custom' && S.gen && LEVELS[S.gen.level] ? S.gen.level : S.level; return LEVELS[v] ? v : 'beg';
}
/* «Добавить в свои планы» (11e-plan-files.js): нужен вопрос — он появляется вместо кнопок окна, и добавления пока нет (true).
   Ответили — то же нажатие ещё раз, с ответом */
function planInGoalAsk(pick) {
  if (!planIn) return false;
  if (planIn.goalAnswer) { planInGoalApply(pick, planIn.goalAnswer); return false; }
  const need = planInGoalNeed(pick); if (!need) return false;
  const btns = document.querySelector('#plan-in .gear-btns'); if (!btns) return false;
  const old = document.querySelector('#pi-goal-ask'); if (old) old.remove();
  btns.hidden = true;
  btns.insertAdjacentHTML('beforebegin', askBlockHtml('pi-goal-ask', need.goals, need.marks, ASK_GENTLE_PLAN, 'data-pi-goal="ok"', 'data-pi-goal="gentle"', ASK_NO_PLAN));
  const b = document.querySelector('#pi-goal-ask [data-pi-goal="gentle"]'); if (b) b.focus();
  return true;
}
/* «Взять из копии» (13-log.js: restoreApply): цель копии — не «Бережно» и не здешняя, а отметки (здешние и из копии) — те,
   при которых спрашиваем */
function restoreGoalNeed(p, choice) {
  if (choice !== 'copy' || !p || !p.settings || !p.settings.s || !(p.settings.present || []).includes('goal')) return null;
  const to = p.settings.s.goal; if (!to || to === 'gentle' || !GOALS[to] || to === S.goal) return null;
  const marks = goalAskMarks(p.marks ? {protect:p.marks.protect, health:p.marks.health} : null);
  return marks.length ? {goals:[to], marks} : null;
}
function restoreGoalAsk(p, choice) {
  if (p.goalAnswer) return false;
  const need = restoreGoalNeed(p, choice); if (!need) return false;
  const btns = document.querySelector('.j-restore-b'); if (!btns) return false;
  const old = document.querySelector('#jr-goal-ask'); if (old) old.remove();
  p.choice = choice; btns.hidden = true;
  btns.insertAdjacentHTML('beforebegin', askBlockHtml('jr-goal-ask', need.goals, need.marks, ASK_GENTLE_COPY, 'data-jr-goal="ok"', 'data-jr-goal="gentle"', ASK_NO_COPY));
  const b = document.querySelector('#jr-goal-ask [data-jr-goal="gentle"]'); if (b) b.focus();
  return true;
}
/* «Отмена» при восстановлении: цель — «Бережно» и у открытого, и у обычной тренировки с неделей (S.gen) */
function restoreKeepGentle() {
  S.goal = 'gentle'; delete S.frSkipped; storePlanSetting('goal');
  if (S.gen && typeof S.gen === 'object' && S.gen.goal) S.gen.goal = 'gentle';
  if (gentleNoStatic()) { S.fmtNote = true; fmtNoteFresh = true; }
  saveSettings();
  return 'Цель — «Бережно».';
}
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('button'); if (!t) return;
  if (t.dataset.piGoal && planIn) {
    planIn.goalAnswer = t.dataset.piGoal === 'ok' ? 'ok' : 'gentle';
    const add = document.querySelector('#pi-add'); if (add) add.click();
    return;
  }
  if (t.dataset.jrGoal && typeof restorePending !== 'undefined' && restorePending) {
    restorePending.goalAnswer = t.dataset.jrGoal === 'ok' ? 'ok' : 'gentle';
    restoreApply();
  }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !e.target.closest) return;
  /* Esc в вопросе окна плана — к кнопкам окна, ничего не добавлено; в вопросе восстановления — к кнопкам восстановления */
  for (const [box, btns, focus] of [['#pi-goal-ask', '#plan-in .gear-btns', '#pi-add'], ['#jr-goal-ask', '.j-restore-b', '#jr-go']]) {
    if (!e.target.closest(box)) continue;
    e.preventDefault(); e.stopPropagation();
    const b = document.querySelector(box); if (b) b.remove();
    const g = document.querySelector(btns); if (g) g.hidden = false;
    const f = document.querySelector(focus); if (f) f.focus();
  }
}, true);

/* ---------- боль в груди, головокружения и обмороки: до осмотра врача — не тренироваться ----------
   Решение владельца 29.11.2026 (вопрос 1 плана 4.112; Михаил Аркадьевич 4): при этих отметках не «посоветуйтесь», а «до
   осмотра врача не тренируйтесь». Сверено с памяткой ACSM «Who needs a stress test before exercising» (Riebe et al., MSSE
   2015, 47(11):2473–2479; читал текст памятки): боль или давление в груди, головокружение или ощущение, что вот-вот
   потеряете сознание, — тому, кто ещё не занимается, — показаться врачу до начала занятий; тому, кто занимается, —
   прекратить и сразу получить разрешение врача. В бланке PAR-Q+ 2024 (версия 01-11-2024; читал текст бланка) это вопросы
   2 и 3; при «да» бланк ведёт к дополнительным вопросам и к специалисту, а «Delay becoming more active» — при изменении
   здоровья. План показывается (его можно показать врачу), сверху — «До осмотра врача не тренируйтесь», а тренировка
   начинается только после «Врач осмотрел и разрешил тренировки». Подтверждение хранится как список отметок «Здоровье»
   на момент нажатия (S.medOk) и снимается любым их изменением. */
const HEALTH_HOLD = ['chest', 'dizzy'];
function medSig() { return ensureHealth(S).join(','); }
function medHoldIds() { return ensureHealth(S).filter(id => HEALTH_HOLD.includes(id)); }
function medHold() { return medHoldIds().length > 0 && S.medOk !== medSig(); }
/* после подтверждения — признаки вернулись или стали сильнее: снова к врачу (та же памятка ACSM) */
const MED_OK_LINE = 'Вы отметили, что врач осмотрел вас и разрешил тренировки. Если боль в груди, головокружение или обморок повторятся или станут сильнее — прекратите занятия и снова обратитесь к врачу.';
function medHoldHtml() {
  if (!medHold()) return '';
  const marks = medHoldIds().map(id => HEALTH_BY[id].name.toLowerCase()).join('; ');
  return `<section class="med-hold" id="med-hold" aria-labelledby="med-hold-h"><h2 id="med-hold-h">${'До осмотра врача не тренируйтесь'}</h2>
    <p>${esc('Вы отметили: {marks}. С такими признаками сначала нужен осмотр врача: он скажет, можно ли вам заниматься и с какой нагрузкой. План можно посмотреть и показать врачу.'.replace('{marks}', marks))}</p>
    <button type="button" class="btn btn-2" data-med-ok="1">${'Врач осмотрел и разрешил тренировки'}</button><p class="med-msg" id="med-msg" role="status"></p></section>`;
}
/* «Начать тренировку» до подтверждения: тренировка не открывается, фокус — на кнопке подтверждения, сказано почему */
function medHoldStop() {
  const m = $('#med-msg'); if (m) m.textContent = 'Сначала — осмотр врача. Если врач разрешил тренировки, нажмите кнопку выше.';
  const b = $('#med-hold [data-med-ok]'); if (b) { b.focus(); if (b.scrollIntoView) b.scrollIntoView({block:'center'}); }
}
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('button'); if (!t || !t.dataset.medOk) return;
  S.medOk = medSig(); saveSettings(); renderPlan();
  const b = $('#start-workout'); if (b) b.focus();
});

/* ---------- возраст: в разделе «Здоровье» параметров и в настройке отдыха — одно значение (Heart.prefs().age) ----------
   4.113 (Михаил Аркадьевич 7, 8): поле было только в настройке «Конец отдыха», а она видна лишь с работающим пульсометром —
   на iPhone и в Firefox возраст не задать, и ступень снижения веса после перерыва с 65 лет (Bosquet et al. 2013, 15-autoreg.js)
   не включалась. При отметке о давлении, сердце или боли в груди без возраста — просьба указать его сразу: в плашке
   «Здоровье» и рядом с живым пульсом, а не после пульса выше 195. В первых вопросах возраст не спрашиваем. */
const HEALTH_AGE_ASK = ['heart', 'chest'];
const healthAge = () => typeof Heart !== 'undefined' && Heart.age ? Heart.age() : null;
function healthAgeAsk() { return !healthAge() && ensureHealth(S).some(id => HEALTH_AGE_ASK.includes(id)); }
const AGE_ASK_LINE = 'Укажите возраст в параметрах, в разделе «Здоровье»: тогда предупреждение о слишком высоком пульсе будет по вашему возрасту.';
function healthAgeInput(inp) {
  const s = inp.value.trim(), n = Number(s);
  if (!s) { Heart.setPrefs({age:null}); inp.removeAttribute('aria-invalid'); }
  else if (Number.isInteger(n) && n >= HR_AGE.min && n <= HR_AGE.max) { Heart.setPrefs({age:n}); inp.removeAttribute('aria-invalid'); }
  else { inp.setAttribute('aria-invalid', 'true'); return; }
  const note = $('#h-age-note'); if (note) note.textContent = healthAgeNote();
}
/* Под самим полем «в параметрах, в разделе «Здоровье»» не повторяем (человек уже здесь), а «по желанию» не спорит
   с просьбой: при отметке о сердце — просьба, без неё — «по желанию». */
function healthAgeNote() {
  return (healthAgeAsk() ? 'Вы отметили давление, болезни сердца или боль в груди — укажите возраст.' : 'По желанию.') + ' '
    + 'От возраста зависят предупреждение о слишком высоком пульсе (расчётный максимум 208 − 0,7 × возраст) и снижение веса после перерыва — с 65 лет сильнее. То же поле — в настройке отдыха на тренировке.';
}
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('input', e => { if (e.target && e.target.id === 'h-age' && typeof Heart !== 'undefined') healthAgeInput(e.target); });
  /* поле покинули — план с новым возрастом (строка о возрасте в плашке, снижение после перерыва) */
  document.addEventListener('change', e => { if (e.target && e.target.id === 'h-age' && typeof renderPlan === 'function') renderPlan(); });
}

/* ---------- параметры: «Здоровье» для тех, кто уже пользуется приложением ---------- */
function renderHealth() {
  const box = $('#h-chips'); if (!box) return;
  const age = $('#h-age'); if (age && document.activeElement !== age) { const v = healthAge(); age.value = v ? String(v) : ''; age.removeAttribute('aria-invalid'); }
  const an = $('#h-age-note'); if (an) an.textContent = healthAgeNote();
  const on = new Set(ensureHealth(S));
  box.innerHTML = HEALTH.map(h => `<button type="button" class="chip${on.has(h.id) ? ' on' : ''}" data-health="${h.id}" aria-pressed="${on.has(h.id)}">${ICON.check}<span>${esc(h.name)}</span></button>`).join('');
  $('#h-note').textContent = on.size ? 'Сначала посоветуйтесь с врачом. Над планом — что важно при отмеченном. Ответы хранятся только на этом устройстве.'
    : 'Необязательно. Если что-то из этого про вас — отметьте: план подскажет, что важно, и предложит бережный режим. Ответы хранятся только на этом устройстве.';
}
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t || !t.dataset.health || !HEALTH_BY[t.dataset.health]) return;
  const id = t.dataset.health, was = ensureHealth(S).length;
  S.health = S.health.includes(id) ? S.health.filter(x => x !== id) : S.health.concat(id);
  ensureHealth(S);
  /* любое изменение отметок снимает «Врач разрешил тренировки» (medHold) */
  delete S.medOk;
  /* первое «да» — бережная цель (её можно сменить); снятые отметки цель не трогают */
  if (!was && S.health.length && S.mode !== 'custom') S.goal = 'gentle';
  /* давление, сердце, боль в груди — без статодинамики при любой цели (11-planner.js: staticClosed); сказано под планом */
  gentleNoStatic();
  regen();
});
document.addEventListener('toggle', e => {
  if (!e.target.classList) return;
  /* «Подробнее» в плашке — до перезагрузки страницы, в настройки не пишется */
  if (e.target.classList.contains('hb-more')) { healthMore = e.target.open; return; }
  if (!e.target.classList.contains('health-box')) return;
  ensureFold(S).health = !e.target.open; saveSettings();
}, true);
