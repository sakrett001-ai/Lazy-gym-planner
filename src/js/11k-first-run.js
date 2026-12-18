/* ===================== ПЕРВЫЙ ЗАПУСК: НЕСКОЛЬКО ВОПРОСОВ =====================
   Отчёт тестеров 4.94.0 («Первый запуск»: Ольга п. 5–6, Alex п. 15 и 26, Марина, Виктор): при первом входе — «стена
   параметров», по умолчанию «Зал, Масса, Средний», план на три экрана ниже, цели без пояснений, время тренировки
   задать нельзя, «Беречь суставы» — после 17 кнопок мышц. Теперь самый первый запуск (FIRST_RUN, 11-planner.js) —
   окно с вопросами, по одному на экран:
     1. где тренируетесь — места тренировок (11b-analogs.js);
     2. что есть под рукой — инвентарь этого места; в зале всё есть, шага нет;
     3. цель — с пояснением простыми словами (GOALS.about), без выбора по умолчанию;
     4. время на тренировку (11j-duration.js), опыт, необязательные отметки «что беречь» (11g-gentle.js) и необязательный
        вопрос о здоровье по образцу PAR-Q+ (11l-health.js): при любом «да» — цель «Бережно» и плашка «Здоровье» над планом.
   Вопрос с одним ответом ведёт дальше сразу по нажатию. «Назад» — кнопкой, системной «Назад» телефона (запись в истории
   на каждый шаг, 12d-back.js) и Esc — на предыдущий шаг; с первого шага системная «Назад» уводит, как и раньше.
   «Пропустить» — на оставшиеся вопросы ответы по умолчанию для новичка (FIRST_DEFAULTS). Потом — план сверху,
   параметры на телефоне свёрнуты; всё меняется в параметрах. Ответы → параметры — firstRunApply
   (проверка — tools/first-run.test.js, в браузере — tools/ui-check.mjs). */
/* По умолчанию — для новичка, без «Массы»: «Бережно» (лёгкий вес, 12–15 повторов, 3–4 в запасе, без прыжков и рывков —
   Garber et al., MSSE 2011, 43(7):1334–1359, см. 11g-gentle.js), уровень «Новичок», около 45 минут, всё тело.
   Место по умолчанию — первое в списке (зал). */
const FIRST_DEFAULTS = {goal:'gentle', level:'beg', dur:'mid', protect:[]};
/* инвентарь, о котором спрашиваем дома и на улице, — из оборудования мест; то, что уже есть в месте, добавляется */
const FIRST_EQUIP = ['db', 'kb', 'band', 'pullup', 'dipbars', 'bench', 'incline', 'bb', 'abwheel'];
/* короткие пояснения на шаге «Что есть под рукой?»: какие резинки считаются и что регулируемая скамья даёт и горизонтальную */
const FIRST_EQUIP_HINT = {band:'трубка с рукоятями, петли, крепление на дверь', incline:'со спинкой под наклоном; годится и как горизонтальная'};
/* суставы: чаще всего берегут колени, поясницу и плечи — они первыми */
const FIRST_PROTECT = ['knees', 'kneeOp', 'lumbar', 'disc', 'shoulders', 'neck', 'elbows', 'wrists', 'achilles', 'hams'];
const FIRST_GROUPS = () => GROUP_PRESETS.find(p => p.id === 'full').g.slice();

/* все снаряды места — «как в зале»: спрашивать не о чем */
function placeHasAll(p) { return !!p && EQUIP.every(e => p.equip.includes(e.id)); }
function firstEquipList(place) { const own = place ? place.equip : []; return FIRST_EQUIP.concat(own.filter(id => !FIRST_EQUIP.includes(id))).filter(id => EQN[id]); }
/* что выставить по ответам: невыбранное — по умолчанию; инвентарь — только если его спрашивали для этого места */
function firstRunApply(A = {}, s = S) {
  const place = s.places.some(p => p.id === A.place) ? A.place : s.place;
  s.place = place; s.adapt = null; ensurePlaces(s);
  if (Array.isArray(A.equip) && A.equipFor === place && !placeHasAll(placeOf(s, place))) {
    const list = EQUIP.map(e => e.id).filter(id => A.equip.includes(id));
    placeOf(s, place).equip = list.slice(); s.equip = list.slice();
  }
  /* здоровье: хоть одно «да» — «Бережно», даже если выбрана другая цель (её можно сменить; плашка над планом это говорит).
     Так же строгие отметки «После операции на колене» и «Грыжа диска» (4.113, Елена 3: с целью «Сила» — жим ногами 4 × 6–8
     через 4 месяца после пластики, а с ответом «Недавняя операция» — «Бережно»); сменить цель потом — через переспрос */
  const health = Array.isArray(A.health) ? A.health.filter(id => HEALTH_BY[id]) : [];
  const strict = Array.isArray(A.protect) && A.protect.some(id => PROTECT_BY[id] && PROTECT_BY[id].base);
  const goal = health.length || strict ? 'gentle' : GOALS[A.goal] ? A.goal : FIRST_DEFAULTS.goal, level = LEVELS[A.level] ? A.level : FIRST_DEFAULTS.level;
  Object.assign(s, {mode:'single', view:'plan', goal, level, format:'classic', dur:DURATIONS[A.dur] ? A.dur : FIRST_DEFAULTS.dur,
    protect:Array.isArray(A.protect) ? A.protect.slice() : FIRST_DEFAULTS.protect.slice(), health, groups:FIRST_GROUPS(), focus:null, day:0});
  s.gen = {...(s.gen || {}), goal, format:'classic', level, groups:s.groups.slice(), place:s.place};
  ensureProtect(s); ensureDur(s); ensureHealth(s);
  /* ответы о здоровье заново — «Врач разрешил тренировки» снимается, если они изменились (11l-health.js: medHold) */
  if (s.medOk !== undefined && s.medOk !== s.health.join(',')) delete s.medOk;
  /* 4.125: возраст и предел пульса от врача из первых вопросов (frHrHtml) — в настройки пульса (одно значение с параметрами) */
  if (typeof Heart !== 'undefined' && (A.age !== undefined || A.lim !== undefined))
    Heart.setPrefs({...(A.age !== undefined ? {age:A.age} : {}), ...(A.lim !== undefined ? {lim:A.lim} : {})});
  return s;
}

const FR = {A:{}, i:0, done:false, closing:false, again:false, at:0, fold:{}};
/* шаги для текущих ответов: в зале вопроса об инвентаре нет */
function frSteps() {
  const p = FR.A.place ? placeOf(S, FR.A.place) : null;
  return ['place'].concat(!p || !placeHasAll(p) ? ['equip'] : [], ['goal', 'more']);
}
/* Счётчик шагов (Игорь 21, Руслан 18, Артём 8, Mike 10, Кира 10): вопросов всегда четыре, у каждого свой номер. В зале вопрос
   об инвентаре не нужен — после «Шаг 1 из 4» идёт «Шаг 3 из 4», и на нём сказано, почему. Раньше число шагов менялось на
   ходу: «1 из 4 → 2 из 3». */
const FR_ORDER = ['place', 'equip', 'goal', 'more'];
/* Двойное касание (Артём 1, 2): второе касание попадало уже в следующий вопрос — выбирало цель или снимало галочку
   инвентаря. Нажатия в первые FR_GUARD мс после смены вопроса не считаются (у Артёма — до 250 мс между касаниями). */
const FR_GUARD = 500;
/* Незаконченные вопросы (Артём 11): ответы и шаг — в хранилище; закрыли вкладку — продолжение с того же вопроса.
   Пройдено или пропущено — запись стирается. */
const FR_DRAFT = 'podhod.firstRun.v1';
function frDraftSave() { if (FR.again) return; try { localStorage.setItem(FR_DRAFT, JSON.stringify({A:FR.A, step:frSteps()[FR.i]})); } catch (e) {} }
function frDraftClear() { try { localStorage.removeItem(FR_DRAFT); } catch (e) {} }
function frDraftLoad() {
  let o = null; try { o = JSON.parse(localStorage.getItem(FR_DRAFT) || 'null'); } catch (e) {}
  if (!o || typeof o !== 'object' || !o.A || typeof o.A !== 'object') return false;
  const A = {}, a = o.A, list = v => Array.isArray(v) ? v.filter(x => typeof x === 'string') : null;
  if (S.places.some(p => p.id === a.place)) A.place = a.place;
  if (A.place && a.equipFor === A.place && list(a.equip)) { A.equipFor = A.place; A.equip = list(a.equip).filter(id => EQN[id]); }
  if (GOALS[a.goal]) A.goal = a.goal;
  if (DURATIONS[a.dur]) A.dur = a.dur;
  if (LEVELS[a.level]) A.level = a.level;
  if (list(a.protect)) A.protect = list(a.protect).filter(id => PROTECT_BY[id]);
  if (list(a.health)) A.health = list(a.health).filter(id => HEALTH_BY[id]);
  /* возраст и предел пульса (4.125) — числа в своих пределах или null (поле очищено) */
  for (const [k, R] of [['age', HR_AGE], ['lim', HR_LIM]]) if (a[k] === null || (Number.isInteger(a[k]) && a[k] >= R.min && a[k] <= R.max)) A[k] = a[k];
  FR.A = A;
  /* шаг — не дальше первого вопроса без ответа */
  const steps = frSteps(), want = steps.indexOf(o.step), open = !A.place ? 0 : !A.goal ? steps.indexOf('goal') : steps.length - 1;
  FR.i = Math.max(0, Math.min(want < 0 ? 0 : want, open));
  return true;
}
const frPressed = on => ` aria-pressed="${on}"${on ? ' class="on"' : ''}`;
function frOpt(attr, on, title, about) {
  return `<button type="button" class="fr-opt${on ? ' on' : ''}" ${attr} aria-pressed="${on}"><span class="fr-opt-t"><b>${esc(title)}</b>${about ? `<small>${esc(about)}</small>` : ''}</span>${ICON.check}</button>`;
}
function frPlaceAbout(p) {
  if (placeHasAll(p)) return 'Всё оборудование зала';
  if (!p.equip.length) return 'Только вес тела';
  const names = EQUIP.filter(e => p.equip.includes(e.id)).map(e => lowFirst(e.name));
  return names.length > 3 ? names.slice(0, 3).join(', ') + ` +${names.length - 3}` : names.join(', ');
}
const FR_STEP = {
  place:{title:'Где вы будете тренироваться?', lead:'Несколько коротких вопросов — и план готов. Всё можно поменять потом в параметрах.',
    /* 4.127 (Вера Н5, Ксения Н6): «Уже пользовались? Восстановить из копии» и строка после удаления данных — 18e-data-4127a.js */
    body:() => `${typeof frRestoreHtml === 'function' ? frRestoreHtml('top') : ''}<div class="fr-opts">${S.places.map(p => frOpt(`data-fr-place="${esc(p.id)}"`, FR.A.place === p.id, p.name, frPlaceAbout(p))).join('')}</div>${typeof frRestoreHtml === 'function' ? frRestoreHtml() : ''}`},
  equip:{title:'Что есть под рукой?', lead:'Отметьте всё, что есть. Упражнения с весом тела доступны всегда.', next:'Дальше',
    body:() => {
      const p = placeOf(S, FR.A.place), have = new Set(FR.A.equipFor === p.id ? FR.A.equip : p.equip);
      return `<div class="fr-opts fr-list" role="group" aria-labelledby="fr-title">${firstEquipList(p).map(id => frOpt(`data-fr-eq="${id}"`, have.has(id), EQN[id], FIRST_EQUIP_HINT[id] || '')).join('')}</div><p class="fr-note" id="fr-eq-note">${have.size ? '' : 'Ничего не отмечено — план из упражнений с весом тела.'}</p>`;
    }},
  goal:{title:'Какая у вас цель?', lead:'Её можно сменить в любой момент.',
    body:() => `<div class="fr-opts">${Object.entries(GOALS).map(([k, g]) => frOpt(`data-fr-goal="${k}"`, FR.A.goal === k, g.name, g.about)).join('')}</div>`},
  more:{title:'Время и опыт', lead:'', next:'Показать план',
    body:() => {
      /* время и опыт: ничего не выбрано — отмечено то, с чем соберётся план (Артём 9: план собирался на «45 мин · Новичок»,
         а на экране ничего не было выделено) */
      const dur = FR.A.dur || FIRST_DEFAULTS.dur, level = FR.A.level || FIRST_DEFAULTS.level;
      return frQ('fr-q-dur', 'Сколько времени на одну тренировку?',
          `<div class="fr-seg">${Object.entries(DURATIONS).map(([k, d]) => `<button type="button" data-fr-dur="${k}"${frPressed(dur === k)}><b>${d.name}</b><small>${d.hint}</small></button>`).join('')}</div>`,
          'Без разминки и заминки — на них ещё 10–15 минут.')
        + frQ('fr-q-lvl', 'Ваш опыт', `<div class="fr-opts">${Object.entries(LEVELS).map(([k, l]) => frOpt(`data-fr-level="${k}"`, level === k, l.ask, l.about)).join('')}</div>`)
        + frMarksHtml(FR.A, FR.fold, '', true);
    }}
};
/* вопрос последнего шага: заголовок, варианты, пояснение под ними */
const frQ = (id, title, inner, note = '') => `<section class="fr-q" role="group" aria-labelledby="${id}"><h3 id="${id}">${title}</h3>${inner}${note ? `<p class="fr-note">${note}</p>` : ''}</section>`;

/* «Что беречь» и «Здоровье» — две кнопки, раскрываются по касанию (решение владельца 29.11.2026, вопрос 7; Кира 3, Галина 17,
   Михаил Аркадьевич 10: на четвёртом шаге было 26 кнопок, «Показать план» — на 1473 px, ниже вопросов о боли в груди и
   обмороках). Свернуть — не спрятать: на кнопке видно, что отмечено, и что план будет бережным. Те же две кнопки — в окне
   плана по ссылке при первом запуске (11e-plan-files.js: Елена 13 — чужой план открывался без вопроса «Что беречь?»).
   Отметки работают как прежде (4.113): строгая держит обычную (protectHolder), «Здоровье» — «Бережно» (firstRunApply).
   A — ответы ({protect, health}), open — раскрытые ({joint, health}) */
const FR_MARKS = {joint:{q:'fr-q-joint', title:'Что беречь?'}, health:{q:'fr-q-health', title:'Здоровье'}};
/* over — в окне плана по ссылке: цели присланных планов, которые не «Бережно» (««Масса»»). Тогда «План будет бережным» неправда
   (4.119, Елена 2: окно так писало, а добавлялся план «Масса») — сказано, что перед добавлением спросим о враче (11l-health.js:
   planInGoalAsk) */
const frGoalAskLine = over => (over.includes(',') ? 'Цели планов — {goals}: перед добавлением спросим, разрешил ли врач такую нагрузку.' : 'Цель плана — {goals}: перед добавлением спросим, разрешил ли врач такую нагрузку.').replace('{goals}', over);
function frMarksSum(kind, A, over = '') {
  const ids = kind === 'joint' ? FIRST_PROTECT.filter(id => (A.protect || []).includes(id)) : HEALTH.map(h => h.id).filter(id => (A.health || []).includes(id));
  if (!ids.length) return 'Ничего не отмечено';
  const names = ids.map(id => lowFirst(kind === 'joint' ? PROTECT_BY[id].name : HEALTH_BY[id].name)).join(', ');
  const gentle = kind === 'health' || ids.some(id => PROTECT_BY[id].base);
  return `${'Отмечено:'} ${names}${gentle ? '. ' + (over ? frGoalAskLine(over) : 'План будет бережным.') : ''}`;
}
/* 4.125 (Михаил Аркадьевич Н3; решение владельца 09.12.2026): при отметке «давление или сердце» или «боль в груди» (HEALTH_AGE_ASK)
   в первых вопросах — сразу возраст и предел пульса от врача: без возраста при пульсе 185 предупреждения не было (порог для
   любого взрослого — 195), а поле возраста было только в развёрнутых параметрах. Оба поля по желанию, те же значения, что в
   параметрах и в настройке отдыха (firstRunApply → Heart.setPrefs). Только в окне первых вопросов (hr), не в окне плана по ссылке */
const frHrOn = A => (A.health || []).some(id => typeof HEALTH_AGE_ASK !== 'undefined' && HEALTH_AGE_ASK.includes(id));
function frHrHtml(A) {
  const v = k => A[k] !== undefined ? A[k] : typeof Heart !== 'undefined' ? (k === 'age' ? Heart.age() : Heart.lim()) : null;
  const field = (id, label, unit, val, note) => `<label class="h-age" for="${id}"><span>${label}</span><input id="${id}" type="text" inputmode="numeric" autocomplete="off" maxlength="3" aria-describedby="${note}" value="${val ? String(val) : ''}"><span>${unit}</span></label>`;
  return `<div class="fr-hr" id="fr-hr"${frHrOn(A) ? '' : ' hidden'}>${field('fr-age', 'Возраст', 'лет', v('age'), 'fr-hr-note')}${field('fr-lim', 'Предел пульса от врача', 'уд/мин', v('lim'), 'fr-hr-note')}`
    + `<p class="fr-note" id="fr-hr-note">${'Вы отметили давление, болезни сердца или боль в груди. Возраст — тогда предупреждение о слишком высоком пульсе будет по вашему возрасту. Если врач назвал верхний предел пульса, впишите и его: предупреждение будет по нему. Оба поля — по желанию.'}</p></div>`;
}
/* ввод в поля возраста и предела: число в пределах — в ответы, пусто — null (снять), иначе — пометка ошибки, ответ прежний */
function frHrInput(inp, A) {
  const k = inp.id === 'fr-age' ? 'age' : inp.id === 'fr-lim' ? 'lim' : null; if (!k) return false;
  const R = k === 'age' ? HR_AGE : HR_LIM, s = inp.value.trim(), n = Number(s);
  if (!s) { A[k] = null; inp.removeAttribute('aria-invalid'); }
  else if (Number.isInteger(n) && n >= R.min && n <= R.max) { A[k] = n; inp.removeAttribute('aria-invalid'); }
  else inp.setAttribute('aria-invalid', 'true');
  return true;
}
function frMarksHtml(A = {}, open = {}, over = '', hr = false) {
  const on = new Set(A.protect || []), hl = new Set(A.health || []);
  const fold = (kind, inner, note) => { const m = FR_MARKS[kind], o = !!open[kind];
    return `<section class="fr-q fr-fq" role="group" aria-labelledby="${m.q}"><h3 class="fr-fh"><button type="button" class="fr-fold" data-fr-fold="${kind}" aria-expanded="${o}" aria-controls="fr-fp-${kind}"><span class="fr-fold-t"><span id="${m.q}">${m.title}</span> <em>${'Необязательно'}</em></span><small class="fr-fold-s${(kind === 'joint' ? (A.protect || []) : (A.health || [])).length ? '' : ' fr-none'}" id="fr-fs-${kind}">${esc(frMarksSum(kind, A, over))}</small>${chev}</button></h3>`
      + `<div class="fr-fp" id="fr-fp-${kind}"${o ? '' : ' hidden'}>${inner}<p class="fr-note">${note}</p></div></section>`; };
  return `<div class="fr-marks">` + fold('joint', `<div class="chips">${FIRST_PROTECT.map(id => PROTECT_BY[id]).map(p => `<button type="button" class="chip${on.has(p.id) ? ' on' : ''}" data-fr-protect="${p.id}" aria-pressed="${on.has(p.id)}">${ICON.check}<span>${p.name}</span></button>`).join('')}</div>`,
      (over ? 'Отметьте, что болит или восстанавливается: в план не попадут упражнения с сильной нагрузкой на эти места. После операции на колене и при грыже диска перед добавлением спросим, разрешил ли врач нагрузку этого плана.'
        : 'Отметьте, что болит или восстанавливается: в план не попадут упражнения с сильной нагрузкой на эти места. После операции на колене и при грыже диска план будет бережным.') + '<span class="fr-held" id="fr-held" role="status"></span>')
    + fold('health', `<div class="chips">${HEALTH.map(h => `<button type="button" class="chip${hl.has(h.id) ? ' on' : ''}" data-fr-health="${h.id}" aria-pressed="${hl.has(h.id)}">${ICON.check}<span>${esc(h.name)}</span></button>`).join('')}</div>${hr ? frHrHtml(A) : ''}`,
      over ? 'Если что-то из этого про вас — сначала посоветуйтесь с врачом. Перед добавлением спросим, разрешил ли врач нагрузку этого плана; над планом — что важно. Ответы остаются только на этом устройстве.'
        : 'Если что-то из этого про вас — сначала посоветуйтесь с врачом. План будет бережным, а над ним — что важно. Ответы остаются только на этом устройстве.') + `</div>`;
}
/* касание в блоке отметок (root — окно вопросов или окно плана по ссылке): раскрыть или свернуть, отметить сустав или ответ
   о здоровье. Вернёт true, если касание было о них */
function frMarksTap(t, A, open, root) {
  if (t.dataset.frFold) {
    const k = t.dataset.frFold, o = !open[k]; open[k] = o;
    t.setAttribute('aria-expanded', String(o)); const p = root.querySelector('#fr-fp-' + k); if (p) p.hidden = !o;
    /* 4.122 (план, п. 7 — Артём 6): двойное касание раскрывало и тут же сворачивало — второе касание на том же месте в первые
       0,5 с не считается (TapGuard, 00b-tap-guard.js); клавиатура и диктор не задеты */
    if (typeof TapGuard === 'object') TapGuard.mark();
    return true;
  }
  if (t.dataset.frProtect) {
    const id = t.dataset.frProtect, list = A.protect || [], on = !list.includes(id);
    /* строгая отметка включает обычную и держит её: касание обычной при строгой не снимает ни одну, а говорит, как снять
       (как в параметрах, 11g-gentle.js; Елена 1) */
    const base = PROTECT_BY[id].base, holder = on ? null : protectHolder(list, id);
    if (holder) { protectHeldSay(root.querySelector('#fr-held'), id, holder); return true; }
    A.protect = on ? [...new Set(list.concat(id, base ? [base] : []))] : list.filter(x => x !== id);
    const held = root.querySelector('#fr-held'); if (held) held.textContent = '';
    root.querySelectorAll('[data-fr-protect]').forEach(b => { const v = A.protect.includes(b.dataset.frProtect); b.classList.toggle('on', v); b.setAttribute('aria-pressed', String(v)); });
  } else if (t.dataset.frHealth) {
    const id = t.dataset.frHealth, list = A.health || [], on = !list.includes(id);
    A.health = on ? list.concat(id) : list.filter(x => x !== id);
    t.classList.toggle('on', on); t.setAttribute('aria-pressed', String(on));
    /* возраст и предел пульса — при давлении, сердце, боли в груди (только в первых вопросах: там есть #fr-hr) */
    const hr = root.querySelector('#fr-hr'); if (hr) hr.hidden = !frHrOn(A);
  } else return false;
  const over = root && root.id === 'plan-in' && typeof planInGoalNames === 'function' ? planInGoalNames() : '';
  for (const k of Object.keys(FR_MARKS)) { const s = root.querySelector('#fr-fs-' + k); if (s) { s.textContent = frMarksSum(k, A, over); s.classList.toggle('fr-none', !(k === 'joint' ? (A.protect || []) : (A.health || [])).length); } }
  return true;
}

function frRender(focus = true) {
  const steps = frSteps(); FR.i = Math.min(FR.i, steps.length - 1);
  const id = steps[FR.i], st = FR_STEP[id], last = FR.i === steps.length - 1;
  $('#fr-count').textContent = `Шаг ${FR_ORDER.indexOf(id) + 1} из ${FR_ORDER.length}`;
  $('#fr-title').textContent = st.title;
  /* прислали ссылку на план — в первом шаге сказано, что он откроется после вопросов (11m-plan-link.js) */
  const note = FR.i === 0 && typeof planLinkNote === 'function' && !FR.again ? planLinkNote() : '';
  /* «Пройти вопросы заново»: что изменят ответы; зал — почему нет вопроса об инвентаре */
  const lead = FR.again && FR.i === 0 ? 'Ответы заменят место, цель, время, опыт и мышцы в параметрах. Журнал и свои планы останутся.'
    : id === 'goal' && !steps.includes('equip') ? 'В зале есть всё оборудование — вопрос об инвентаре пропущен. Цель можно сменить в любой момент.' : st.lead;
  $('#fr-lead').textContent = lead + (note ? ' ' + note : ''); $('#fr-lead').hidden = !lead && !note;
  FR.fold = {}; /* «Что беречь» и «Здоровье» на новом шаге — свёрнуты */
  $('#fr-body').innerHTML = st.body();
  $('#fr-back').hidden = FR.i === 0; $('#fr-skip').hidden = last && !FR.again;
  /* 4.122 (Майк 12): переключатель языка — и в окне первых вопросов. Окно модальное, а «EN» в шапке — под ним: человек с английским
     браузером на сайте Floot (рамка без выбора языка при заходе) и в офлайн-файле проходил вопросы по-русски, прежде чем мог
     переключиться. Кнопка — на первом шаге, на месте «Назад»; надпись — как у ссылки шапки: в русской версии — её подпись
     «English version», в английской — «RU» с подписью «Русская версия» (в английской версии текста кириллицей нет, проверка
     tools/i18n-audit.mjs); нажатие — та же ссылка (на Floot её перехватывает рамка и открывает /en) */
  const ln = $('a.lang'), fl = $('#fr-lang');
  if (fl) { fl.hidden = FR.i !== 0 || !!FR.again || !ln; if (ln) { fl.textContent = ln.hreflang === 'en' ? ln.title || ln.textContent : ln.textContent; fl.title = ln.title || ''; fl.lang = ln.hreflang || ''; } } $('#fr-skip').textContent = FR.again ? 'Отмена' : 'Пропустить';
  FR.at = Date.now(); frDraftSave();
  $('#fr-next').hidden = !st.next; $('#fr-next').textContent = st.next || '';
  $('#first-run').dataset.step = id;
  /* диктор: заголовок шага (с «Шаг N из M» в описании) — сразу после смены шага; окно прокручено к началу */
  $('#first-run .fr-shell').scrollTop = 0; $('#first-run').scrollTop = 0;
  if (focus) $('#fr-title').focus({preventScroll:true});
}
/* вперёд: запись в истории на каждый шаг — системная «Назад» вернёт на предыдущий */
function frForward() {
  const steps = frSteps();
  if (FR.i >= steps.length - 1) return frFinish(false);
  FR.i++; OverlayBack.open('fr:' + FR.i, () => frBack(true)); frRender();
}
/* назад: fromHistory — запись уже снята системной «Назад»; иначе (кнопка, Esc) — снять её самим */
function frBack(fromHistory) {
  if (FR.i === 0 || FR.done) return;
  if (fromHistory !== true) OverlayBack.closed('fr:' + FR.i);
  FR.i--; frRender();
}
/* записи шагов в истории — убрать (вопросы закрыты): с нижней, вместе с теми, что над ней */
function frHistoryDrop() { for (let k = 0; k <= 3; k++) if (OverlayBack.has('fr:' + k)) { OverlayBack.closed('fr:' + k); break; } }
/* 4.116 (Артём 10б): вопросы открылись с середины (вкладку закрыли на шаге 4 — продолжение с него, frDraftLoad), а записей
   прежних шагов в истории нет — системная «Назад» уводила со страницы. Записи кладутся при первом касании в окне: браузер
   принимает их только от касания человека (OverlayBack), при открытии страницы — нет */
function frHistoryFill() {
  if (FR.again || FR.done || FR.i < 1 || OverlayBack.has('fr:' + FR.i)) return;
  for (let k = 1; k <= FR.i; k++) if (!OverlayBack.has('fr:' + k)) OverlayBack.open('fr:' + k, () => frBack(true));
}
function frFinish(skip) {
  if (FR.done) return;
  /* «Пройти вопросы заново» → «Отмена» (и Esc с первого вопроса): ничего не меняется */
  if (FR.again && skip) return frCancel();
  /* 4.126 (Артём Н4): место кнопки, которой закрыли вопросы, — под защитой от второго касания (frShowGuard) */
  frShowGuard($(skip ? '#fr-skip' : '#fr-next'));
  FR.done = true; frDraftClear();
  firstRunApply(FR.A);
  /* «Пропустить» (решение владельца 29.11.2026, вопрос 8; Руслан 9, Mike 4, Кира 4, Елена 13, Михаил Аркадьевич 10): план
     остаётся бережным, а сверху — почему и «Ответить на вопросы →» (frSkippedHtml). Строка уходит, когда вопросы пройдены
     или человек сам сменил цель (12-motion-player.js, 11l-health.js) */
  if (skip && !FR.again) S.frSkipped = true; else delete S.frSkipped;
  frHistoryDrop();
  try { localStorage.setItem(PLAN_SEEN, '1'); } catch (e) {}
  ensureFold(S).setup = setupFoldsHere();
  /* телефон: «Подходов на группу мышц» после первых вопросов свёрнуто — первая карточка с фигурой ближе к началу плана
     (Кира 5); раскрывается стрелкой, выбор запоминается */
  if (!FR.again && setupFoldsHere()) ensureFold(S).load = true;
  const d = $('#first-run'); FR.closing = true; if (d.open) d.close(); FR.closing = false;
  document.documentElement.classList.remove('first-run');
  regen(); scrollTo(0, 0);
  /* фокус — на название плана: диктор начинает с него */
  const h = $('#plan .p-title, #plan .empty h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({preventScroll:true}); }
  FR.skipped = !!skip;
  /* план по ссылке, открытой в первый запуск, — после вопросов */
  if (typeof planLinkShow === 'function') planLinkShow();
}
/* 4.126 (Артём Н4): двойное касание «Показать план» — второе касание попадало в «Другой вариант» (план, которого человек ещё не
   видел, менялся) или в «Поделиться планом». Общая защита (00b-tap-guard.js, 0,5 с) не успевала: план с фигурами на медленном
   телефоне рисуется 1–2 с, второе касание ждёт в очереди и обрабатывается, когда защита уже кончилась (замер на сборке 4.125.0 с
   замедлением процессора ×4: касания через 150 мс, второе обработано через 1,7 с после первого). Как у «Подход выполнен»
   (WV_QUICK_GUARD), защита считается от показа — 2 с после того, как план нарисован, а время касания берётся из самого события
   (timeStamp — когда палец коснулся, а не когда до него дошла очередь): касание в месте кнопки, которой закрыли вопросы (с
   запасом TAP_R), до конца защиты не срабатывает ни на чём. Клавиатура и диктор (click без касания, detail 0) — как раньше */
const FR_SHOW_GUARD = 2000;
let frShow = null;
function frShowGuard(btn) {
  const r = btn && btn.getBoundingClientRect ? btn.getBoundingClientRect() : null;
  if (!r || !r.width) { frShow = null; return; }
  const g = frShow = {l:r.left - TAP_R, t:r.top - TAP_R, r:r.right + TAP_R, b:r.bottom + TAP_R, until:Infinity};
  afterPaint(() => { if (frShow === g) g.until = performance.now() + FR_SHOW_GUARD; });
}
/* чистая часть (проверяется без браузера): касание {x, y, t} — в зоне и до конца защиты */
function frShowBlocked(g, at) { return !!g && !!at && at.t <= g.until && at.x >= g.l && at.x <= g.r && at.y >= g.t && at.y <= g.b; }
if (typeof addEventListener === 'function') addEventListener('click', e => {
  if (!frShow || !e.isTrusted || e.detail === 0) return;
  if (!(e.timeStamp <= frShow.until)) { frShow = null; return; }
  if (frShowBlocked(frShow, {x:e.clientX, y:e.clientY, t:e.timeStamp})) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);
/* Первый запуск по ссылке на план (4.116, Кира 6: подписчик сначала попадал в анкету): окно плана — сразу (99-boot.js), вопросы
   не нужны, когда план добавлен: место, цель и упражнения — у плана. Отметки «Что беречь» и «Здоровье» из окна плана — в
   параметры (firstRunApply: «Здоровье» и строгие отметки — «Бережно»); остальное — как после «Пропустить» (FIRST_DEFAULTS,
   у обычных планов строка «Вы пропустили вопросы…» с «Ответить на вопросы →»). Окно закрыли без плана — вопросы
   (11m-plan-link.js: planInClosed) */
function firstRunFromLink() {
  if (!FIRST_RUN || FR.done) return false;
  FR.done = true; frDraftClear();
  firstRunApply({protect:(FR.A.protect || []).slice(), health:(FR.A.health || []).slice()});
  S.frSkipped = true;
  try { localStorage.setItem(PLAN_SEEN, '1'); } catch (e) {}
  if (setupFoldsHere()) ensureFold(S).load = true;
  return true;
}
/* строка над планом после «Пропустить»: почему план бережный и кнопка, которая открывает вопросы заново */
function frSkippedHtml() {
  if (!S.frSkipped || S.goal !== 'gentle' || S.mode === 'custom') return '';
  return `<p class="fr-skipped" id="fr-skipped">${'Вы пропустили вопросы, поэтому план бережный.'} <button type="button" class="fr-again" data-fr-answer="1" aria-haspopup="dialog">${'Ответить на вопросы →'}</button></p>`;
}
/* «Отмена» повторных вопросов: окно закрывается, параметры прежние, фокус — на кнопку, с которой открыли */
function frCancel() {
  FR.done = true;
  frHistoryDrop();
  const d = $('#first-run'); FR.closing = true; if (d.open) d.close(); FR.closing = false;
  document.documentElement.classList.remove('first-run');
  if (S.view === 'plan') renderPlanView();
  /* план перерисован — кнопка «Ответить на вопросы →» над ним уже новая: фокус на неё, иначе — на «Пройти вопросы заново» */
  const back = FR.from && FR.from.isConnected ? FR.from : FR.from && FR.from.dataset && FR.from.dataset.frAnswer ? $('[data-fr-answer]') : null;
  (back || $('#fr-again'))?.focus(); FR.from = null;
}
/* «Пройти вопросы заново» в параметрах (Галина 6: после «Пропустить» вернуть вопросы было нечем): те же вопросы, отмечены
   нынешние ответы; «Отмена» ничего не меняет */
function firstRunAgain() {
  const d = $('#first-run'); if (!d || typeof d.showModal !== 'function' || d.open) return false;
  const p = placeOf(S, S.place);
  FR.A = {place:S.place, goal:S.goal, level:S.level, dur:S.dur || FIRST_DEFAULTS.dur, protect:(S.protect || []).slice(), health:(S.health || []).slice()};
  if (p) { FR.A.equipFor = p.id; FR.A.equip = p.equip.slice(); }
  FR.i = 0; FR.done = false; FR.again = true;
  stopFigures(); document.documentElement.classList.add('first-run');
  d.showModal(); frRender();
  /* 4.116 (Артём 10а): системная «Назад» на первом вопросе повторных вопросов — «Отмена», а не уход со страницы */
  OverlayBack.open('fr:0', () => frCancel());
  return true;
}
function openFirstRun() {
  const d = $('#first-run');
  if (!FIRST_RUN || FR.done || !d || typeof d.showModal !== 'function') return false;
  FR.A = {}; FR.i = 0; FR.again = false;
  frDraftLoad(); /* закрыли вкладку посреди вопросов — с того же вопроса */
  stopFigures(); /* фигуры плана под окном не крутятся */
  document.documentElement.classList.add('first-run');
  d.showModal(); frRender();
  return true;
}
/* для проверок: закрыть окно, ничего не меняя в параметрах, — приложение как при первом запуске прежних версий
   (план по умолчанию, его фигуры запущены, в хранилище — только отметка «план показан») */
function firstRunClose() {
  if (FR.done) return; FR.done = true; frDraftClear();
  try { localStorage.setItem(PLAN_SEEN, '1'); } catch (e) {}
  const d = $('#first-run'); FR.closing = true; if (d && d.open) d.close(); FR.closing = false;
  document.documentElement.classList.remove('first-run');
  if (S.view === 'plan') renderPlanView();
  if (typeof planLinkShow === 'function') planLinkShow();
}
/* 4.116 (Артём 15): новый запуск — на плане, даже если в прошлый раз приложение закрыли на «Журнале» или в атласе (на
   следующий день открывался журнал со статистикой и копиями). Перезагрузка той же вкладки (обновление версии, «Обновить») —
   там же, где был: отметка запуска — в sessionStorage, она живёт, пока открыта вкладка или окно установленного приложения.
   Хранилище недоступно — как раньше. Вернёт true, если раздел сменился (99-boot.js) */
const START_MARK = 'podhod.started.v1';
function startView(s = S, ss = typeof sessionStorage !== 'undefined' ? sessionStorage : null) {
  let fresh = false;
  try { fresh = !ss.getItem(START_MARK); ss.setItem(START_MARK, '1'); } catch (e) { return false; }
  if (!fresh || s.view === 'plan') return false;
  s.view = 'plan'; return true;
}
function setupFirstRun() {
  const d = $('#first-run'); if (!d) return;
  d.addEventListener('click', e => {
    frHistoryFill();
    const t = e.target.closest('button'); if (!t || !d.contains(t)) return;
    /* двойное касание: нажатие сразу после смены вопроса — не ответ на новый вопрос */
    if (Date.now() - FR.at < FR_GUARD) return;
    const A = FR.A;
    if (t.id === 'fr-back') return frBack();
    if (t.id === 'fr-lang') { const ln = $('a.lang'); if (ln) ln.click(); return; }
    if (t.id === 'fr-skip') return frFinish(true);
    if (t.id === 'fr-next') return frForward();
    if (t.dataset.frPlace) { if (A.place !== t.dataset.frPlace) { A.place = t.dataset.frPlace; delete A.equip; delete A.equipFor; } return frForward(); }
    if (t.dataset.frGoal) { A.goal = t.dataset.frGoal; return frForward(); }
    if (t.dataset.frEq) {
      const p = placeOf(S, A.place);
      if (A.equipFor !== p.id) { A.equipFor = p.id; A.equip = p.equip.slice(); }
      const id = t.dataset.frEq, on = !A.equip.includes(id);
      A.equip = on ? A.equip.concat(id) : A.equip.filter(x => x !== id);
      t.classList.toggle('on', on); t.setAttribute('aria-pressed', String(on));
      $('#fr-eq-note').textContent = A.equip.some(x => firstEquipList(p).includes(x)) ? '' : 'Ничего не отмечено — план из упражнений с весом тела.';
      frDraftSave(); return;
    }
    /* последний шаг: время и опыт — один ответ, суставы — сколько угодно */
    const one = (key, attr) => { A[key] = t.dataset[attr]; d.querySelectorAll(`[data-${attr.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}]`).forEach(b => { const on = b === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); };
    if (t.dataset.frDur) { one('dur', 'frDur'); return frDraftSave(); }
    if (t.dataset.frLevel) { one('level', 'frLevel'); return frDraftSave(); }
    /* «Что беречь» и «Здоровье»: раскрыть, отметить (frMarksTap) */
    if (frMarksTap(t, A, FR.fold, d)) frDraftSave();
  });
  /* возраст и предел пульса (4.125, frHrHtml) — по мере ввода */
  d.addEventListener('input', e => { if (e.target && frHrInput(e.target, FR.A)) frDraftSave(); });
  /* «Пройти вопросы заново» — внизу параметров */
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('#fr-again, [data-fr-answer]'); if (!t) return; FR.from = t; firstRunAgain(); });
  /* Esc и системная «Назад» там, где она закрывает окно (Chrome на Android), — на предыдущий шаг; с первого — пропустить */
  d.addEventListener('cancel', e => { e.preventDefault(); if (FR.i > 0) frBack(); else frFinish(true); });
  /* окно закрылось само (браузер не дал отменить закрытие) — как «Пропустить» */
  /* событие close приходит не сразу (12-motion-player.js, окно атласа): вопросы уже открыты снова — оно не про них */
  d.addEventListener('close', () => { if (!d.open && !FR.closing && !FR.done) frFinish(true); });
}
