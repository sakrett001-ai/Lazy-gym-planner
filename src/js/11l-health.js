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
   основание и что прочитано — там же). Почему не подходит — словами, для замен и списков. */
function healthWhy(ex) {
  const h = ensureHealth(S);
  if ((S.goal === 'gentle' || h.some(id => HEALTH_NO_HEAD_DOWN.includes(id))) && headDown(ex)) return 'положение вниз головой';
  if (h.includes('pregnant') && typeof stressProne === 'function') {
    if (stressProne(ex)) return 'беременность: лёжа на животе';
    if (stressJump(ex)) return 'беременность: прыжки';
    if (stressBalanceLoaded(ex)) return 'беременность: равновесие с весом';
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
const PREG_STOP = 'При беременности прекратите занятие и обратитесь к врачу, если появились кровянистые выделения, подтекание вод, регулярные болезненные схватки, одышка или головокружение, которые не проходят в покое, сильная боль в груди, головная боль, мышечная слабость, из-за которой трудно держать равновесие, боль или отёк в икре.';
/* Лекарства (решение владельца по ревью 4.113, вопрос 5: добавить, только когда прочитан источник; 4.118):
   · сахароснижающие — ADA, Standards of Care in Diabetes—2026, раздел 5 «Facilitating Positive Health Behaviors…», подраздел
     «Hypoglycemia» в физической активности (читал текст раздела, PDF): у тех, кто получает инсулин и/или стимуляторы его
     выделения, занятие может вызвать гипогликемию, если не поменять дозу или углеводы; при сахаре перед занятием ниже
     90 мг/дл может понадобиться съесть углеводы; подход — индивидуальный. Держать под рукой быстрые углеводы и что падение
     бывает и через часы после занятия — Indian Health Service, Diabetes Standards of Care, «Physical Activity» (читал страницу;
     она ссылается на ADA 2025 и консенсус ACSM 2022);
   · мочегонные — позиция ACSM «Exercise and Hypertension» (Pescatello et al., Med Sci Sports Exerc 2004, 36(3):533–553; читал
     текст): бета-блокаторы и мочегонные ухудшают способность регулировать температуру тела; знать признаки перегрева, пить
     воду, в жару и при высокой влажности снижать интенсивность или длительность;
   · лекарства от давления — та же позиция ACSM «Exercise and Hypertension» (Pescatello et al., MSSE 2004; читал текст):
     альфа-блокаторы, блокаторы кальциевых каналов и сосудорасширяющие могут вызвать резкое падение давления, если занятие
     оборвать сразу, — заминку удлинить (4.118, решение владельца по вопросу 3 ревью части Б).
   Строки — при отметке «Лекарства от хронической болезни»; дозы и еду — с врачом */
const MEDS_SUGAR = 'Если вы принимаете инсулин или таблетки, которые снижают сахар, сахар может упасть во время занятия и в ближайшие часы после него: держите под рукой быстрые углеводы (сок, сахар, глюкозу в таблетках) и спросите врача, нужно ли менять дозу или еду в дни тренировок.';
const MEDS_HEAT = 'Мочегонные и бета-блокаторы мешают телу охлаждаться: пейте воду до, во время и после занятия, а в жару и духоту занимайтесь легче и короче.';
const MEDS_BP = 'Если вы принимаете лекарства от давления, заканчивайте занятие постепенно — несколько минут спокойного шага.';
const HEALTH_TIPS = {
  meds:[MEDS_SUGAR, MEDS_HEAT, MEDS_BP],
  pregnant:['Нагрузку согласуйте с врачом, который ведёт беременность.', 'Упражнения лёжа на животе, прыжки и упражнения на равновесие с весом не подбираются.',
    'Если лёжа на спине становится нехорошо, выполняйте упражнение сидя или на боку.', PREG_STOP],
  surgery:'После операции или травмы нагрузку и сроки согласуйте с врачом или реабилитологом; в «Что беречь?» отметьте, что восстанавливается.'
};
function healthHtml() {
  const list = ensureHealth(S);
  if (!list.length) return '';
  const tips = [BREATH_MED, 'Если вы принимаете лекарства, которые снижают пульс (например, бета-блокаторы), пульс с часов не показывает нагрузку — ориентируйтесь на дыхание и самочувствие.']
    .concat(list.filter(id => HEALTH_TIPS[id]).flatMap(id => HEALTH_TIPS[id]), HEART_STOP);
  return `<details class="health-box"${ensureFold(S).health ? '' : ' open'}><summary>Здоровье: сначала посоветуйтесь с врачом</summary>
    <p><b>Вы отметили:</b> ${esc(list.map(id => HEALTH_BY[id].name.toLowerCase()).join('; '))}. ${medHold() ? 'До осмотра врача не тренируйтесь.' : 'Спросите врача, какая нагрузка вам подходит.'}${S.goal === 'gentle' ? ' Пока выбрана цель «Бережно» — лёгкий вес, медленно.' : ' ' + goalOverLine()}</p>
    ${medHoldIds().length && !medHold() ? `<p>${esc(MED_OK_LINE)}</p>` : ''}${healthAgeAsk() ? `<p class="health-age">${esc(AGE_ASK_LINE)}</p>` : ''}
    <ul>${tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    <p class="gentle-warn">Ответы хранятся только на этом устройстве. Изменить их можно в параметрах, в разделе «Здоровье».</p></details>`;
}

/* ---------- смена цели при отметке о здоровье или строгой отметке: один переспрос ----------
   Решение владельца 29.11.2026 (вопрос 3 плана 4.112; Михаил Аркадьевич 3, Елена 3, Игорь 12): одно касание по цели
   снимало «Бережно» у человека с давлением или после операции на колене — и сразу 4 × 3–5 при 81–88 %. Не запрещать:
   один переспрос «Врач разрешил такую нагрузку?» на каждую смену цели кнопкой в параметрах (с «Бережно» или между
   другими целями) и строка в плашке «Здоровье» (healthHtml) или «Бережный режим» (gentleHtml), пока цель не «Бережно».
   Переспрос — в параметрах под кнопками цели: фокус на «Да, врач разрешил», вопрос — его описание (aria-describedby),
   Esc и «Отмена» — цель прежняя, фокус на её кнопке. Цель, пришедшая со своим планом, копией или ссылкой, переспроса
   не вызывает — о ней говорит строка в плашке. */
let goalAsk = null; /* {to: цель, которую выбрали} */
/* что отмечено — для переспроса: «давление или болезни сердца; после операции на колене» */
function goalAskMarks() {
  const strict = protectOn(S).filter(id => PROTECT_BY[id].base).map(id => PROTECT_BY[id].name.toLowerCase());
  return ensureHealth(S).map(id => HEALTH_BY[id].name.toLowerCase()).concat(strict);
}
function goalNeedsAsk(to) { return to !== 'gentle' && to !== S.goal && GOALS[to] && goalAskMarks().length > 0; }
function goalAskHtml() {
  if (!goalAsk || !GOALS[goalAsk.to]) return '';
  const G = GOALS[goalAsk.to];
  return `<p id="goal-ask-q"><b>${'Врач разрешил такую нагрузку?'}</b> ${esc('Цель «{goal}»: {about} Вы отметили: {marks}.'.replace('{goal}', G.name).replace('{about}', G.about).replace('{marks}', goalAskMarks().join('; ')))}</p>
    <div class="goal-ask-b"><button type="button" class="btn" data-goal-ok="${goalAsk.to}" aria-describedby="goal-ask-q">${esc('Да, врач разрешил — «{goal}»'.replace('{goal}', G.name))}</button><button type="button" class="btn btn-2" data-goal-no="1">${'Отмена'}</button></div>`;
}
function renderGoalAsk() {
  const box = $('#goal-ask'); if (!box) return;
  box.innerHTML = goalAskHtml(); box.hidden = !goalAsk;
}
function goalAskOpen(to) { goalAsk = {to}; renderGoalAsk(); const b = $('#goal-ask [data-goal-ok]'); if (b) b.focus(); }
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
  if (!e.target.classList || !e.target.classList.contains('health-box')) return;
  ensureFold(S).health = !e.target.open; saveSettings();
}, true);
