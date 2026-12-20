/* Anatomical parts and teaching regions are deliberately distinct. Deep muscles
   have an entry but no patch painted on top of the skin. Colour curves are authored
   illustrations; identical head profiles do not pretend to measure head-specific EMG. */
/* Названия частей — по Международной анатомической терминологии в русском переводе, в одной форме «часть/головка + мышца в
   родительном падеже» (4.110, замечание анатома 9): части большой грудной — ключичная, грудино-рёберная, брюшная; части
   трапециевидной — нисходящая, поперечная, восходящая (в скобках — привычное «верхняя / средняя / нижняя»); части дельтовидной —
   ключичная, акромиальная, остистая; «боковая ягодичная область» — средняя и малая ягодичные мышцы, «медиальная область
   заднего бедра» — полусухожильная и полуперепончатая мышцы. Подостная и малая круглая лежат на задней поверхности лопатки
   (StatPearls — Miniato и др., 2023, NBK536933: «Posterior scapula, inferior to the scapular spine/Infraspinous fossa»), по
   краям их прикрывают трапециевидная и задняя часть дельтовидной (Gray's Anatomy, 20-е изд., 1918, «Deltoideus»: «Its
   posterior border rests on the Infraspinatus and Triceps») — видимая область, а не «глубже» (замечание анатома 4) */
const MUSCLE_REGIONS={
 chest:[['pec_clavicular','Ключичная часть большой грудной мышцы','anatomical'],['pec_sternal','Грудино-рёберная часть большой грудной мышцы','anatomical'],['pec_costal','Брюшная часть большой грудной мышцы','anatomical'],['pec_minor','Малая грудная мышца · глубже','deep']],
 triceps:[['tri_long','Длинная головка трёхглавой мышцы плеча','anatomical'],['tri_lateral','Латеральная головка трёхглавой мышцы плеча','anatomical'],['tri_medial','Медиальная головка трёхглавой мышцы плеча · глубже','deep']],
 biceps:[['bi_long','Длинная головка двуглавой мышцы плеча','anatomical'],['bi_short','Короткая головка двуглавой мышцы плеча','anatomical'],['brachialis','Плечевая мышца · глубже','deep']],
 delt_f:[['delt_f','Передняя (ключичная) часть дельтовидной мышцы','anatomical']],delt_s:[['delt_s','Средняя (акромиальная) часть дельтовидной мышцы','anatomical']],delt_r:[['delt_r','Задняя (остистая) часть дельтовидной мышцы','anatomical']],
 quads:[['quad_rectus','Прямая мышца бедра','anatomical'],['quad_lateral','Латеральная широкая мышца бедра','anatomical'],['quad_medial','Медиальная широкая мышца бедра','anatomical'],['quad_deep','Промежуточная широкая мышца бедра · глубже','deep']],
 hams:[['ham_lateral','Длинная головка двуглавой мышцы бедра','anatomical'],['ham_medial','Полусухожильная и полуперепончатая мышцы','anatomical'],['ham_short','Короткая головка двуглавой мышцы бедра · глубже','deep']],
 calves:[['calf_medial','Медиальная головка икроножной мышцы','anatomical'],['calf_lateral','Латеральная головка икроножной мышцы','anatomical'],['soleus','Камбаловидная мышца · глубже','deep']],
 glutes:[['glute_max','Большая ягодичная мышца','anatomical'],['glute_lateral','Средняя и малая ягодичные мышцы','anatomical']],
 traps:[['trap_upper','Нисходящая (верхняя) часть трапециевидной мышцы','anatomical'],['trap_mid','Поперечная (средняя) часть трапециевидной мышцы','anatomical'],['trap_lower','Восходящая (нижняя) часть трапециевидной мышцы','anatomical'],['lev_scap','Мышца, поднимающая лопатку · глубже','deep']],
 lats:[['lats','Широчайшая мышца спины · общий профиль','group']],midback:[['midback','Межлопаточная область: ромбовидные мышцы под трапециевидной · общий профиль','group']],
 lowback:[['lowback','Разгибатели спины · общий профиль','group']],abs:[['abs','Прямая мышца живота','anatomical']],
 obliques:[['obl_ext','Наружная косая мышца живота','anatomical'],['obl_int','Внутренняя косая мышца живота · глубже','deep']],
 forearms:[['forearm_flex','Сгибатели запястья и пальцев','anatomical'],['forearm_ext','Разгибатели запястья и пальцев','anatomical'],['brachiorad','Плечелучевая мышца','anatomical']],
 adductors:[['adductors','Приводящие мышцы бедра · общий профиль','group']],hipflex:[['hipflex','Подвздошно-поясничная мышца · глубже','deep']],
 serratus:[['serratus','Передняя зубчатая мышца','anatomical']],
 cuff:[['cuff_ext','Подостная и малая круглая мышцы','anatomical'],['cuff_int','Подлопаточная мышца · глубже','deep'],['cuff_sup','Надостная мышца · глубже','deep']]
};
const REGION_ANATOMY_SOURCES=[['Анатомия мышц плечевого пояса — OpenStax','https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs'],['Анатомия мышц ног — OpenStax','https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs']];
function motionProfile(anim){return anim.catalogProfile||anim.muscleProfile;}
/* ключичная часть большой грудной сгибает плечо — ярче в наклонных жимах и подъёме перед собой; в тягах сверху
   (плечо разгибается и приводится) работают грудинно-рёберные части, ключичная почти молчит */
const INCLINE_CHEST=new Set(['dbincline','smithincline','inclinebb','declinepush','cablelowfly','frontraise']);
const PULL_CHEST=new Set(['latpull','latpullv','latpulluh','bandlatpull','assistpull','pullup','chinup','pullover']);
const LOWER_CHEST=new Set(['declinebb','dip','assistdip']);
/* Стороны упражнений на одну сторону: upper — руки и плечевой пояс, lower — ноги, regions — отдельные области корпуса
   (косые мышцы: наклон в сторону — одна сторона целиком, поворот — наружная косая одной стороны с внутренней другой).
   Этап А аудита анатомии 4.53.0 (стороны — по длинам мышц в позе, tools/muscles/phase.js):
   - копенгагенская планка: рабочая — верхняя нога на скамье (левая; её приводящие укорачиваются, когда таз поднимается,
     и держат тело — Serner и др., 2014; Ishøi и др., 2016); у нижней ноги в позе манекена бедро при подъёме отводится
     (к скамье она не подтягивается — поза на ревью), её приводящие удлиняются — цвет покоя;
   - наклон в сторону: гантель в правой руке, работают косые левой стороны — сдерживают наклон и возвращают корпус
     (OpenStax A&P 2e, 11.4: наклон корпуса в сторону — косые своей стороны);
   - «дровосек» сверху вниз: корпус поворачивается вправо — наружная косая левой стороны и внутренняя правой (Gray's
     Anatomy; OpenStax A&P 2e, 11.4: наружная косая поворачивает корпус в противоположную сторону, внутренняя — в свою);
   - «мельница» с гирей в левой руке: внизу грудь развёрнута влево, к гире; на подъёме корпус разворачивается вправо —
     наружная косая левой стороны и внутренняя правой (то же правило; по длинам мышц они укорачиваются). */
const CATALOG_LATERALITY={dbrow:{upper:'L',support:'upper'},dbrowst:{upper:'L',support:'upper'},kbsnatch:{upper:'L'},kbsllift:{lower:'L'},kbwindmill:{upper:'L',regions:{obl_ext:'L',obl_int:'R'}},kbswing1:{upper:'L',both:['lats']},kbclean:{upper:'L'},kbpress:{upper:'L'},kbrow:{upper:'L'},kbfloorpress:{upper:'L'},cablelat:{upper:'R'},concentration:{upper:'L'},kickback:{upper:'L',support:'upper'},archer:{upper:'R',support:'upper'},bulgarian:{lower:'L',support:'lower'},stepup:{lower:'L',support:'lower'},lunge:{lower:'L',support:'lower'},revlunge:{lower:'L',support:'lower'},sidelunge:{lower:'R',support:'lower'},pistolbox:{lower:'L'},sllift:{lower:'L'},glutebridge1:{lower:'L'},glutekick:{lower:'L',support:'lower'},cablekickback:{lower:'L',support:'lower'},calf1:{lower:'L'},cableadduct:{lower:'L',support:'lower'},bandadduct:{lower:'L',support:'lower'},bandlegext:{lower:'L'},cableextrot:{upper:'R'},bandextrot:{upper:'R'},
 copenhagen:{lower:'L'},copenhagenknee:{lower:'L'},sidebend:{regions:{obl_ext:'L',obl_int:'L'}},cablewood:{regions:{obl_ext:'L',obl_int:'R'}}};
/* Нерабочая сторона (4.110, замечание анатома 1: «цветом выделена только рабочая сторона, свободная рука нейтральная»):
   - свободная рука или нога (висит, лежит, поднята над полом) — в покое, как мышцы вне упражнения: значение IDLE_SIDE, цвет
     покоя (muscleTint, кожа «Манекена»);
   - вторая рука или нога держит вес тела (support — опора в позе: ладонь и колено на скамье в тяге гантели и разгибании в
     наклоне, прямая рука в отжиманиях «лучник», вторая нога на полу или скамье в выпадах, зашагиваниях, отведении и сведении
     ноги стоя) — слабое участие SUPPORT_SIDE: по механике мышцы опорной конечности держат вес, но не делают движения
     упражнения (опора проверяется по контактам позы — tools/muscle-phase.test.js);
   - both — группы, которые работают с обеих сторон: в махе гирей одной рукой широчайшая противоположной стороны работает
     сильнее, чем своей (ЭМГ — McGill и Marshall, 2012, JSCR 26(1):16–27, табл. 1: мах правой рукой — правая 17 %, левая
     56 % MVC). */
/* Трапециевидная — мышца плечевого пояса своей стороны (4.117, замечание анатома 10): верхняя часть поднимает лопатку и
   поворачивает её вверх при отведении плеча (Radiopaedia, «Trapezius muscle»), поэтому в жиме гири одной рукой и отведении
   руки на блоке работает трапециевидная рабочей стороны; на свободной стороне она — как остальные мышцы свободной руки (покой
   или опора). Делятся по сторонам руки, ноги и плечевой пояс; мышцы корпуса (пресс, косые — кроме regions, разгибатели спины)
   работают с обеих сторон. */
const IDLE_SIDE=0,SUPPORT_SIDE=.28;
function catalogSideValues(profile,values){
 const sides={L:{...values},R:{...values}},lower=new Set(['quads','hams','calves','glutes','adductors','hipflex']),lat=profile.laterality||{},both=new Set(lat.both||[]);
 for(const[part,active]of Object.entries(lat))if(part==='upper'||part==='lower')for(const[id,r]of Object.entries(profile.regions)){
  const applies=part==='lower'?lower.has(r.parent):!lower.has(r.parent)&&!['abs','obliques','lowback'].includes(r.parent);
  if(applies&&!both.has(r.parent))sides[active==='L'?'R':'L'][id]=lat.support===part?SUPPORT_SIDE:IDLE_SIDE;
 }
 for(const[id,active]of Object.entries(lat.regions||{}))if(profile.regions[id])sides[active==='L'?'R':'L'][id]=IDLE_SIDE;
 return sides;
}
/* Учебные акценты частей мышц (этап А аудита анатомии 4.53.0: цвет по фазам против длины мышц — tools/muscles/phase.js,
   проверка — tools/muscle-phase.test.js): доля значения группы у области в упражнении; без записи — 1. */
const SQUAT_LIKE=new Set('squat goblet airsquat smithsquat hacksquat legpress legpresshigh legpresslow lunge revlunge bulgarian stepup pistolbox sidelunge wallsit jumpsquat thruster kbfrontsquat'.split(' '));
const PULL_DOWN=new Set(['latpull','latpullv','latpulluh','bandlatpull','assistpull','pullup','chinup']);
const EXT_ROT=new Set(['cableextrot','bandextrot']);
/* тяга к лицу — разведение плеч назад с поворотом наружу при руках на уровне плеч (4.110, замечание анатома 2): средняя часть
   трапециевидной работает сильнее всего в горизонтальном разгибании плеча с наружной ротацией (ЭМГ — Ekstrom и др., 2003,
   JOSPT 33(5):247–258, реферат, перечитал в 4.113; там же наравне — подъём руки над головой лёжа по линии нижней части).
   Нижняя часть сильнее всего работает в подъёме руки над головой лёжа на животе (Ekstrom 2003, реферат), а не в повороте
   наружу; в повороте наружу лёжа при отведении 90° она тоже работает (79 % MVIC — Ekstrom и др., 2003; так их цитирует введение
   McCabe и др., 2007, NAJSPT 2(1):34–43 — читал текст в 4.119; сами McCabe это упражнение не испытывали — Михаил Аркадьевич 9;
   саму работу Ekstrom в 4.119 не открывал); верхняя в повороте наружу лёжа при отведении 90° работает вдвое слабее средней (там же:
   отношение верхней части к средней 0,44 — Schory и др., 2016, IJSPT 11(3):321–336, табл. 3). Средняя и нижняя части — доля
   1, верхняя — 0,44; лопатку здесь не поднимают (подсказка «плечи не поднимать») */
const FACE_PULL=new Set(['facepull','bandfacepull']);
const REGION_FACTORS={
 /* прямая бедра в приседаниях, выпадах и жиме ногами работает слабее широких: двусуставная, в разгибании колена с
    разгибанием бедра длина почти не меняется (ЭМГ: Escamilla и др., 1998) */
 quad_rectus:id=>SQUAT_LIKE.has(id)?.65:1,
 /* короткая головка двуглавой бедра — односуставной сгибатель колена: разгибание бедра её не нагружает (фМРТ: Bourne и др.,
    2017), в приседаниях и тягах она удлиняется */
 ham_short:id=>id==='legcurl'||id==='seatlegcurl'||id==='nordic'?1:.3,
 /* шраги поднимают лопатку верхняя часть трапециевидной и поднимающая лопатку, нижняя часть — опускатель (Neumann, 2017;
    ЭМГ — Pizzari и др., 2014); в тягах сверху и подтягиваниях лопатку опускает нижняя часть (ЭМГ — Youdas и др., 2010),
    верхняя при этом удлиняется */
 trap_upper:id=>PULL_DOWN.has(id)?.35:FACE_PULL.has(id)?.44:1,
 trap_mid:id=>id==='shrug'?.6:PULL_DOWN.has(id)?.8:1,
 trap_lower:id=>id==='shrug'?.25:1,
 lev_scap:id=>id==='shrug'?1:.5,
 /* предплечье: сгибание запястий — сгибатели, разгибатели растягиваются, плечелучевая запястье не пересекает (OpenStax A&P 2e,
    11.5); «молот» — плечелучевая сгибает локоть (ЭМГ — Boland и др., 2008), мышцы кисти держат рукоять */
 forearm_flex:id=>id==='hammer'?.6:1,
 /* группа «Бицепс» на манекене — сгибатели локтя плеча: двуглавая и под ней плечевая (часть BRA данных мышц, tools/muscles/pack.js).
    Плечевая сгибает локоть при любом положении предплечья (ЭМГ — Basmajian и Latif, 1957) — её доля 1 во всех упражнениях;
    в нейтральном хвате («молот») двуглавая работает слабее, чем в хвате снизу, а плечелучевая — сильнее (ЭМГ — Kleiber и др.,
    2015): у головок двуглавой в «молоте» — 0,8 */
 bi_long:id=>id==='hammer'?.8:1,
 bi_short:id=>id==='hammer'?.8:1,
 forearm_ext:id=>id==='wristcurl'?.3:id==='hammer'?.6:1,
 brachiorad:id=>id==='wristcurl'?.3:1,
 /* манжета: наружу плечо поворачивают подостная и малая круглая, надостная помогает (ЭМГ — Reinold и др., 2004),
    подлопаточная — внутренний ротатор (OpenStax A&P 2e, 11.5; Gray's Anatomy, 20-е изд., 1918: «The Subscapularis rotates
    the head of the humerus medially»; StatPearls — Aguirre и др., 2023, NBK513344: «The subscapularis is the only rotator
    cuff muscle that has this function») и растягивается — в наружном вращении не двигатель (4.110, замечание анатома 4):
    доля 0, цвет покоя */
 cuff_int:id=>EXT_ROT.has(id)?0:id==='ytw'?.3:1,
 cuff_sup:id=>EXT_ROT.has(id)?.6:id==='ytw'?.9:1,
 /* подъём на носки сидя: колено согнуто, икроножная укорочена и работает слабее, камбаловидная — как всегда (Cresswell и др.,
    1995; Arampatzis и др., 2006 — по аннотациям, чисел ЭМГ в них нет; профиль и источники — 09b-muscle-profiles.js) */
 calf_medial:id=>id==='seatedcalf'?.5:1,
 calf_lateral:id=>id==='seatedcalf'?.5:1,
 /* малая грудная плечо не сгибает — опускает и выводит вперёд лопатку (OpenStax A&P 2e, 11.5): в подъёме рук вперёд
    лопатка поворачивается вверх и малая грудная растягивается; руку поднимает ключичная часть большой грудной */
 pec_minor:id=>id==='frontraise'?.3:1
};
/* Источники акцентов — к источникам упражнения в разборе (тем, чьи области меняются) */
const REGION_SOURCES={
 rectus:['Широкие и прямая мышцы бедра в приседаниях и жиме ногами: замеры активности мышц — Escamilla и др., 1998','https://doi.org/10.1097/00005768-199804000-00014'],
 hamShort:['Короткая головка двуглавой бедра в разгибании бедра: фМРТ — Bourne и др., 2017','https://doi.org/10.1136/bjsports-2015-095739'],
 shrug:['Трапециевидная в шрагах: замеры активности мышц — Pizzari и др., 2014','https://doi.org/10.1016/j.clinbiomech.2013.11.011'],
 pull:['Нижняя часть трапециевидной в подтягиваниях: замеры активности мышц — Youdas и др., 2010','https://doi.org/10.1519/JSC.0b013e3181f1598c'],
 brd:['Плечелучевая в сгибании локтя: замеры активности мышц — Boland и др., 2008','https://doi.org/10.1016/j.jhsa.2008.07.019'],
 bra:['Плечевая мышца сгибает локоть при любом положении предплечья: замеры активности мышц — Basmajian и Latif, 1957','https://pubmed.ncbi.nlm.nih.gov/13475410/'],
 grip:['Двуглавая и плечелучевая при хвате снизу, нейтральном и сверху: замеры активности мышц — Kleiber и др., 2015','https://doi.org/10.3389/fphys.2015.00215'],
 cuff:['Мышцы манжеты и дельтовидная в упражнениях на наружную ротацию: замеры активности мышц — Reinold и др., 2004','https://doi.org/10.2519/jospt.2004.34.7.385'],
 subsc:['Подлопаточная мышца — внутренний ротатор плеча: StatPearls, Aguirre и др., 2023','https://www.ncbi.nlm.nih.gov/books/NBK513344/'],
 trap:['Части трапециевидной и передняя зубчатая в упражнениях для лопатки: замеры активности мышц — Ekstrom и др., 2003','https://doi.org/10.2519/jospt.2003.33.5.247'],
 trapRatio:['Отношения частей трапециевидной в упражнениях для лопатки: обзор — Schory и др., 2016','https://pmc.ncbi.nlm.nih.gov/articles/PMC4886800/']
};
const regionSources=(id,muscles)=>[
 ...(SQUAT_LIKE.has(id)&&muscles.quads?[REGION_SOURCES.rectus]:[]),...(muscles.hams&&id!=='legcurl'&&id!=='seatlegcurl'&&id!=='nordic'?[REGION_SOURCES.hamShort]:[]),
 ...(id==='shrug'?[REGION_SOURCES.shrug]:[]),...(PULL_DOWN.has(id)?[REGION_SOURCES.pull]:[]),...(id==='hammer'?[REGION_SOURCES.brd,REGION_SOURCES.bra,REGION_SOURCES.grip]:[]),
 ...(EXT_ROT.has(id)||id==='ytw'?[REGION_SOURCES.cuff]:[]),...(EXT_ROT.has(id)?[REGION_SOURCES.subsc]:[]),
 ...(FACE_PULL.has(id)?[REGION_SOURCES.trap,REGION_SOURCES.trapRatio]:[])];
/* Подписи фаз повторения — одни для подписи над рисунком (12-motion-player.js: motionFrame), кнопки положения в разборе
   и пояснения в «Мышцах по фазам» (4.124, замечание анатома 5: у становой наверху подпись «Верхняя точка», а пояснение
   и кнопка — «Конечная точка»). labels — [фаза t 0→1, точка t = 1, фаза t 1→0, точка t = 0]; end, start, ecc — пояснения
   у точки t = 1, у точки t = 0 и в уступающей фазе (у своих профилей 09b-muscle-profiles.js — их собственные, с теми же словами
   точек). Направление (вверх или вниз) сверено с позами по всему каталогу — tools/atlas-4124b.test.js.
   - down — начинаются с опускания (eccFirst: приседания, жимы лёжа);
   - work — остальные: слова без направления;
   - lift — становая тяга со штангой и гирей: подъём с пола, исходное положение — внизу, конечная точка — вверху;
   - up — подъём из нижней точки, она же исходное положение: скандинавские сгибания, подъём на носки сидя, копенгагенская
     планка (у их профилей пояснения точек — «Верхняя точка» и «Нижняя точка»);
   - махи, рывок, взятие, турецкий подъём, гало — по ходу движения гири; у махов точка t = 0 — «Замах», как у рывка и взятия
     и в пояснении профиля (было «Исходное положение» над рисунком и «Замах: …» в «Мышцах по фазам»). */
const PHASE_TEXT={
 down:{labels:['Опускание','Нижняя точка','Подъём','Верхняя точка'],end:'Нижняя точка: сохраняйте контроль и опору.',start:'Верхняя точка: подготовьтесь к следующему повторению.',ecc:'Мышцы контролируют опускание.'},
 work:{labels:['Рабочая фаза','Конечная точка','Возврат','Исходное положение'],end:'Конечная точка: сохраняйте контроль и опору.',start:'Исходное положение: подготовьтесь к следующему повторению.',ecc:'Мышцы контролируют возврат.'},
 lift:{labels:['Подъём','Верхняя точка','Опускание','Исходное положение'],end:'Верхняя точка: сохраняйте контроль и опору.',start:'Исходное положение: подготовьтесь к следующему повторению.',ecc:'Мышцы контролируют опускание.'},
 up:{labels:['Подъём','Верхняя точка','Опускание','Нижняя точка'],end:'Верхняя точка: сохраняйте контроль и опору.',start:'Нижняя точка: подготовьтесь к следующему повторению.',ecc:'Мышцы контролируют опускание.'},
 swing:{labels:['Мах вперёд','Верхняя точка','Замах назад','Замах']},
 snatch:{labels:['Рывок','Фиксация над головой','Сброс в замах','Замах']},
 clean:{labels:['Взятие на грудь','Стойка','Сброс в замах','Замах']},
 tgu:{labels:['Подъём с пола','Стоя','Опускание на пол','Лёжа'],end:'Стоя: сохраняйте контроль и опору.',start:'Лёжа: подготовьтесь к следующему повторению.',ecc:'Мышцы контролируют опускание.'},
 /* гало — замкнутый круг (loop): крайних точек и уступающей фазы у него нет, пояснения — общие */
 halo:{labels:['Вокруг головы вправо','За головой','Вокруг головы влево','Перед грудью']},
 /* 4.129 (замечание анатома Н5 пятого прогона): у замкнутых циклов и боковых выпадов — свои слова вместо «Рабочая фаза» и «Возврат».
    У цикла подпись над рисунком — первая или вторая половина круга (labels[0], labels[2]); точки (labels[1], labels[3]) — кнопки
    положения в разборе, пустая строка — кнопки нет (шаг, педали: у круга нет крайних точек). Слова сверены с позами по кадрам
    0, ¼, ½, ¾ круга (tools/atlas-4129.test.js) */
 step:{labels:['Шаг одной ногой','','Шаг другой ногой','']},
 pedal:{labels:['Нажим одной ногой','','Нажим другой ногой','']},
 knee:{labels:['Колено к груди','','Другое колено к груди','']},
 sides:{labels:['Одна сторона','','Другая сторона','']},
 jack:{labels:['Прыжок: ноги врозь','Руки над головой','Прыжок: ноги вместе','Стойка']},
 jump:{labels:['Выпрыгивание','В воздухе','Приземление и присед','Присед']},
 thruster:{labels:['Присед','Подъём из приседа','Жим над головой','Гантели у плеч']},
 plankup:{labels:['Подъём на руки','Упор на руках','Опускание на предплечья','Планка на предплечьях'],ecc:'Мышцы контролируют опускание.'},
 /* боковые выпады: поза t = 0 — внизу в выпаде, рабочая фаза — выталкивание в стойку */
 sidelunge:{labels:['Возврат в стойку','Стоя прямо','Выпад в сторону','Нижняя точка'],end:'Стоя прямо: подготовьтесь к следующему повторению.',start:'Нижняя точка: сохраняйте контроль и опору.',ecc:'Мышцы контролируют выпад в сторону.'}
};
const PHASE_OF={farmer:'step',treadmill:'step',elliptical:'step',stairs:'step',bike:'pedal',mountain:'knee',deadbug:'sides',birddog:'sides',bicycle:'sides',jumpingjack:'jack',jumpsquat:'jump',thruster:'thruster',plankup:'plankup',sidelunge:'sidelunge',kbswing:'swing',kbswing1:'swing',nordic:'up',seatedcalf:'up',copenhagen:'up',copenhagenknee:'up',kbsnatch:'snatch',kbclean:'clean',kbtgu:'tgu',kbhalo:'halo',deadlift:'lift',kbdeadlift:'lift'};
function phaseText(ex){return{...PHASE_TEXT.work,...PHASE_TEXT[PHASE_OF[ex.id]||(ex.anim&&ex.anim.eccFirst?'down':'work')]};}
/* «Мышцы по фазам» и «Работающие мышцы» — один список (4.124, замечание анатома 2: у тяг сверху и подтягиваний трапециевидная
   горела в «Мышцах по фазам», а в «Работающих мышцах» её не было; у тяги верхнего блока — ещё и прямая мышца живота). Профиль
   строится из состава упражнения (pri, sec) и долей своего профиля (09b-muscle-profiles.js) и не добавляет групп сверх состава
   (прежняя добавка PROFILE_EXTRA убрана): трапециевидная теперь в составе тяг сверху и подтягиваний как вспомогательная —
   по ЭМГ она в них работает: нижняя часть опускает лопатку (Youdas и др., 2010 — прежняя ссылка, в 4.124 открыть не удалось;
   в подтягиваниях обратным хватом и тяге верхнего блока нижняя часть работает сильнее верхней — Pozzi и др., J Electromyogr
   Kinesiol 62:102306, PMC8240816, читал текст в 4.124), средняя часть работает в тяге верхнего блока при любом хвате (Lusk
   и др., 2010, JSCR 24(7):1895–1900, аннотация: мерили широчайшую, среднюю часть трапециевидной и двуглавую; Andersen и др.,
   2014, PubMed 24662157, аннотация: мерили широчайшую, трапециевидную, подостную и двуглавую; первые три работают одинаково
   при разной ширине хвата; Lehman и др., 2004, Dyn Med 3:4, табл. 1: средняя часть трапециевидной и ромбовидные — 22,7 % MVC в тяге к груди,
   широчайшая — 26,2 %). Прямой мышцы живота в составе нет и не стало: из этих работ её мерили только Doma и др., 2013
   (Sports Biomech 12(3), doi 10.1080/14763141.2012.760204, аннотация) — чисел участия в аннотации нет, сказано лишь, что
   широчайшая работает сильнее неё. Проверка — tools/atlas-4124b.test.js */
for(const ex of EX){
 const base=ex.anim.muscleProfile,hold=ex.anim.hold,cyclic=ex.g==='cardio'||!!ex.kind,muscles=base?JSON.parse(JSON.stringify(base.muscles)):{};
 for(const[id,role]of [...ex.pri.map(id=>[id,'primary']),...ex.sec.filter(id=>!ex.pri.includes(id)).map(id=>[id,'support'])])if(!muscles[id]){
  const stabilizer=['abs','obliques','lowback','forearms','cuff'].includes(id)&&role!=='primary';
  const start=role==='primary'?.42:.30,end=role==='primary'?.62:.44;
  const c=hold?[.58,.58,.58]:stabilizer?[.34,.37,.34]:[start,role==='primary'?.83:.60,end];
  muscles[id]={role:stabilizer?'stabilizer':role,concentric:c,eccentric:hold?[...c]:stabilizer?[...c]:[start,role==='primary'?.62:.46,end]};
 }
 const regions={};
 for(const[parent,m]of Object.entries(muscles)){
  const factors=MUSCLE_REGIONS[parent].map(([id])=>REGION_FACTORS[id]?REGION_FACTORS[id](ex.id):parent==='chest'?(INCLINE_CHEST.has(ex.id)?{pec_clavicular:1,pec_sternal:.80,pec_costal:.68}[id]:LOWER_CHEST.has(ex.id)?{pec_clavicular:.70,pec_sternal:.90,pec_costal:1}[id]:PULL_CHEST.has(ex.id)?{pec_clavicular:.35,pec_sternal:.90,pec_costal:1}[id]:{pec_clavicular:.80,pec_sternal:1,pec_costal:.88}[id]):1);
  /* области группы с разной долей — учебный региональный акцент, иначе общий профиль группы */
  const basis=factors.some(f=>f!==factors[0])?'illustrative-regional':'shared-group';
  MUSCLE_REGIONS[parent].forEach(([id,label,kind],i)=>{regions[id]={parent,label,kind,role:m.role,factor:factors[i],visible:kind!=='deep',profileBasis:basis};});
 }
 /* «Квадрицепс участвует», «Грудные, трицепс участвуют» (4.110, замечание анатома 14): число глагола — по числу групп и по
    самому названию (у групп во множественном числе — «Грудные», «Широчайшие», «Икры» — «участвуют») */
 /* 4.117 (замечание анатома 13): заглавная — только у первого названия («Задняя дельта, ромбовидные и середина спины
    участвуют…»), названия — те же, что в «Работающих мышцах» (muscleLabel: «Бицепс и плечевая» у «молота», замечание 9) */
 const names=ex.pri.map((id,i)=>{const n=muscleLabel(id,ex);return i?n.charAt(0).toLowerCase()+n.slice(1):n;}).join(', '),many=ex.pri.length>1||MUSCLE_PLURAL.has(ex.pri[0]);
 /* у упражнений, которые начинаются с опускания (eccFirst: приседания, жимы), уступающая фаза — опускание, а не возврат,
    крайние точки — нижняя и верхняя, как подписи фаз (12-motion-player.js; прошлое замечание анатома 13: «Мышцы контролируют
    возврат» стояло на опускании и в верхней точке приседа). 4.124: пояснение берёт слова той же подписи фазы (PHASE_TEXT) —
    у становой наверху было «Верхняя точка» над рисунком и «Конечная точка: …» в «Мышцах по фазам» */
 const P=phaseText(ex);
 const notes=base&&base.notes?base.notes:{concentric:hold?'Удержание: мышцы сохраняют положение.':cyclic?'Движение по кругу: цвет примерно показывает, какие мышцы работают сильнее.':names+(many?' участвуют в рабочей фазе.':' участвует в рабочей фазе.'),eccentric:cyclic?'Дальше по кругу: участие мышц меняется плавно.':P.ecc,end:P.end,start:P.start};
 ex.anim.catalogProfile={curveBasis:'illustrative',muscles,regions,notes,pair:ex.pri.some(id=>['lats','midback','lowback','glutes','hams','traps'].includes(id))?'back':'above',sources:[...(base?.sources||[]),...regionSources(ex.id,muscles),...REGION_ANATOMY_SOURCES],cyclic,hold,laterality:CATALOG_LATERALITY[ex.id]};
}
/* Мышечные зоны на манекене: те же учебные области, но на поверхности нового тела.
   Корпус: h — высота вдоль оси корпуса от середины тазобедренных суставов, угол от передней линии к боку и спине.
   Конечности: t — доля сегмента, угол от передней поверхности к латеральной. Дельты лежат на «шапке» плеча. */
/* нижняя область трапециевидной — между разгибателями спины (до 24) и межлопаточной областью (от 33), медиальнее
   широчайших: восходящая часть идёт от остистых отростков Th6–Th12 к основанию ости лопатки (OpenStax A&P 2e, 11.5) */
/* 4.110 (замечание анатома 15): части большой грудной — от средней линии (у грудины; адрес кожи Anny у грудины сжат — на
   3–5 см от средней линии угол сечения 0,03, и с началом 0,06 полоса у грудины и выемки по краю пятен оставались серыми);
   подостная и малая круглая — на лопатке ниже ости, латеральнее поперечной части трапециевидной и выше широчайшей
   (замечание анатома 4). Латеральный край области — не дальше 1,92: при руках над головой кожа у подмышки уходит с сечения
   корпуса, и участок там отрывался от процедурной кожи (tools/catalog-render-audit.mjs, тяги сверху и подтягивания); на коже
   Anny в области 6 вершин на сторону */
const MANNEQUIN_TORSO_PATCHES=[['pec_clavicular',43,51.8,.02,1.12],['pec_sternal',34,43,.02,1.22],['pec_costal',29,34,.02,1.02],['abs',3,29,.04,.5],['obl_ext',3,28,.56,1.36],
 ['lats',13,40.2,1.52,2.62],['serratus',28,39,1.24,1.5],['midback',33,51.8,2.62,3.1],['lowback',3,24,2.7,3.1],['glute_max',-5.3,4,1.72,3.1],['glute_lateral',-3.5,7,1.16,1.7],['trap_upper',50.8,59.8,2.05,3.1],['trap_mid',40.2,50.8,2.3,2.68],
 ['trap_lower',24,33,2.62,3.1],['cuff_ext',40.2,47.7,1.92,2.3]];
const MANNEQUIN_LIMB_PATCHES={
 /* дельтовидная на плече (4.110, замечание анатома 3): от «шапки» вниз до бугристости на середине латеральной поверхности
    плечевой кости (Gray's Anatomy, 20-е изд., 1918, «Deltoideus»: «inserted into the deltoid tuberosity on the lateral side
    of the shaft of the humerus»; бугристость — около середины плеча) — передняя и задняя части сходятся к средней клином. Без
    этого у кожи Anny боковая поверхность плеча оставалась без области (180 вершин на сторону), а средняя часть горела
    только у акромиона — «серпом у шеи» */
 ua:[['bi_long',.33,.84,.05,.8],['bi_short',.33,.84,-.8,-.05],['tri_long',.3,.86,2.5,3.9],['tri_lateral',.3,.85,1.7,2.45],
  ['delt_f',0,.3,-.5,.8],['delt_s',0,.45,.8,1.7],['delt_r',0,.3,1.7,2.6]],
 /* предплечье (угол 0 — ладонная сторона, +π/2 — лучевая, Mannequin.limbAxes): сгибатели — ладонная и локтевая стороны,
    плечелучевая — лучевая сторона верхних двух третей, разгибатели — тыльная сторона (OpenStax A&P 2e, 11.5) */
 fa:[['forearm_flex',.12,.76,-1.9,.7],['brachiorad',.05,.62,.75,1.65],['forearm_ext',.12,.76,1.7,4.35]],
 th:[['quad_rectus',.15,.8,-.44,.44],['quad_lateral',.12,.82,.48,1.48],['quad_medial',.44,.91,-1.38,-.48],['ham_lateral',.16,.82,1.67,2.71],['ham_medial',.18,.84,2.77,4.45],
  /* приводящие: внутренняя поверхность бедра — широко вверху (длинная, короткая, большая приводящие), узко ниже, до колена (тонкая, большая) */
  ['adductors',.04,.42,-1.8,-.5],['adductors',.42,.86,-1.8,-1.42]],
 sk:[['calf_lateral',.1,.56,2.05,3.12],['calf_medial',.1,.56,3.16,4.22]]
};
const MANNEQUIN_DELTS=[['delt_f',-.75,.75],['delt_s',.8,1.75],['delt_r',1.8,2.75]];
function mannequinMuscleSurfaces(R,profile,{coarse=false}={}){
 const faces=[],V=Mannequin.V,lift=.25;
 /* row(u) возвращает точку ряда (v, e): сечение ряда считается один раз — и для вершин, и для центров граней */
 const grid=(id,side,rows,cols,row)=>{
  if(!profile.regions[id]?.visible)return;
  const P=[];for(let r=0;r<=rows;r++){const at=row(r/rows);P.push([]);for(let c=0;c<=cols;c++)P[r].push(at(c/cols,lift));}
  for(let r=0;r<rows;r++){const at=row((r+.5)/rows);for(let c=0;c<cols;c++){
   const pts=[P[r][c],P[r][c+1],P[r+1][c+1],P[r+1][c]],mid=at((c+.5)/cols,0),out=at((c+.5)/cols,1);
   faces.push({id,parent:profile.regions[id].parent,side,points:pts,normal:V.unit(V.sub(out,mid)),anchor:mid});
  }}
 };
 const step=coarse?2:1;
 for(const side of ['L','R']){
  for(const[id,h0,h1,a0,a1]of MANNEQUIN_TORSO_PATCHES)grid(id,side,Math.max(1,Math.round((h1-h0)/(2.5*step))),Math.max(2,Math.round((a1-a0)/(.13*step))),u=>{const at=Mannequin.torsoRow(R,h0+(h1-h0)*u,side);return(v,e)=>at(a0+(a1-a0)*v,e);});
  for(const[kind,list]of Object.entries(MANNEQUIN_LIMB_PATCHES))for(const[id,t0,t1,a0,a1]of list)
   grid(id,side,Math.max(1,Math.round((t1-t0)/(.06*step))),Math.max(2,Math.round((a1-a0)/(.2*step))),u=>{const at=Mannequin.limbRow(R,kind,side,t0+(t1-t0)*u);return(v,e)=>at(a0+(a1-a0)*v,e);});
  /* дельтовидная: сектор «шапки» плечевого сустава, от верха вниз на ~95° */
  const ua=R.frames['ua'+side],g=side==='L'?1:-1,cap=V.add(V.add(R['sh'+side],ua.y,Mannequin.SH_CAP[0]),ua.x,g*Mannequin.SH_CAP[1]),lat=V.scale(ua.x,g),r=Mannequin.CAPS.sh;
  for(const[id,a0,a1]of MANNEQUIN_DELTS)grid(id,side,coarse?3:5,coarse?3:6,u=>(v,e)=>{
   const polar=(.18+.85*u)*Math.PI/2*1.05,az=a0+(a1-a0)*v,dir=V.add(V.add(V.scale(ua.y,Math.cos(polar)),ua.z,Math.sin(polar)*Math.cos(az)),lat,Math.sin(polar)*Math.sin(az));
   return V.add(cap,dir,r+e);
  });
 }
 return faces;
}
/* Область мышцы в точке процедурной кожи по её адресу — то же правило, что у областей манекена (mannequinMuscleSurfaces):
   part 'torso' (a1 — высота h, a2 — угол сечения), 'ua'/'fa'/'th'/'sk' (a1 — доля t, a2 — угол), 'delt' (a1 — полярный угол
   на «шапке» плеча, a2 — азимут). По нему кожа Anny (09bs-anny.js) красит свои вершины: адрес вершины — на процедурной коже
   стойки (tools/anny-look/build.py). Пустая строка — вне областей. */
const inArc=(a,a0,a1)=>{for(const k of [0,1,-1])if(a+k*2*Math.PI>=a0&&a+k*2*Math.PI<=a1)return true;return false;};
function mannequinRegionOf(part,side,a1,a2){
 if(part==='torso'){for(const[id,h0,h1,b0,b1]of MANNEQUIN_TORSO_PATCHES)if(a1>=h0&&a1<=h1&&a2>=b0&&a2<=b1)return id;return '';}
 if(part==='delt'){const polar=a1/(Math.PI/2*1.05),u=(polar-.18)/.85;if(u<0||u>1)return '';for(const[id,b0,b1]of MANNEQUIN_DELTS)if(inArc(a2,b0,b1))return id;return '';}
 for(const[id,t0,t1,b0,b1]of MANNEQUIN_LIMB_PATCHES[part]||[])if(a1>=t0&&a1<=t1&&inArc(a2,b0,b1))return id;
 return '';
}
/* анимация каталога под инвентарь показа: если хват зависит от необязательного снаряда (catalogVariants), берётся его поза —
   выбор тот же, что у видимости деталей (GymEquipment.variantOf); копия запоминается, чтобы кеши фигуры не путались */
function catalogAnimFor(anim,has){
 const vs=anim&&anim.catalogVariants;if(!vs)return anim;
 const v=Object.keys(vs).find(k=>!has||has(k));if(!v)return anim;
 const memo=anim.catalogVariantAnims||(anim.catalogVariantAnims={});
 return memo[v]||(memo[v]={...anim,catalogRig:vs[v],catalogVariants:null,catalogVariantAnims:null,catalogVariant:v});
}
function catalogFigureAnim(anim){
 return {...anim,rig3d:anim.catalogRig,muscleProfile:anim.catalogProfile,camera:'above',catalogRig:null};
}
/* lean — для вида «Анатомия»/«Скелет»: области манекена скрыты, их поверхности не нужны; phase и poseKey (функция позы — своя у
   каждого варианта инвентаря, catalogAnimFor) — память кожи по фазе в слое мышц (src/volume/muscles.mjs) */
/* сетка процедурной кожи (body) и области мышц на ней (surfaces) считаются по первому обращению: с кожей Anny (вид «Манекен»)
   сцена их не берёт (src/volume/scene.mjs) — кадр без них дешевле */
function catalogVolumeData(anim,t,index,has,coarse=false,lean=false){
 const R=anim.catalogRig(t),state=muscleFrame(anim,t,index),profile=motionProfile(anim);
 let body=null,surfaces=lean?[]:null;
 /* workSide — рабочая рука упражнения на одну сторону: ракурсы с боков смотрят с её стороны (src/volume/scene.mjs, cameraSettings) */
 return{exerciseId:anim.catalogId,workSide:profile?.laterality?.upper||null,phase:t,poseKey:anim.catalogRig,pose:R,get body(){return body||(body=Mannequin.bodyData(R));},stress:jointStressPoints(anim,R,t,index),get surfaces(){return surfaces||(surfaces=mannequinMuscleSurfaces(R,profile,{coarse}));},values:state.values,sideValues:catalogSideValues(profile,state.values),regions:profile.regions,props:R.props.filter(s=>GymEquipment.visible(s,has))};
}
