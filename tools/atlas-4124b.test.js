'use strict';
/* Выпуск 4.124, часть Б «Атлас» (план qa-plan-4.118.md, раздел 4.124; замечания анатома Андрея Викторовича и Майка, четвёртый
   прогон тестеров; отчёты не сохранились — описание из задания координатора): мышцы тяг сверху в двух блоках разбора, советы
   меток нагрузки у «бабочки», подъёма на носки стоя и прогулки фермера, подписи фаз (становая и весь каталог), английский атлас
   (кардио без повтора, снаряд в названиях, поиск «inner thigh»), токен рамки полей. Экран — tools/ui-check-4124b.mjs,
   рамка полей в браузере — tools/a11y-check.mjs (п. 10). */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {loadApp} = require('./lang-model');
const {sourceNames} = require('../i18n/search-data');
const root = path.resolve(__dirname, '..');

const ru = loadApp(), en = loadApp({lang:'en'});
for (const a of [ru, en]) { a.context.performance = performance; a.get('if(typeof renderSetup!=="function")renderSetup=()=>{};'); }
const EX = ru.get('EX'), EXI = ru.get('EXI');
const plain = x => JSON.parse(JSON.stringify(x));

/* ---------- 1. Тяги сверху: «Мышцы по фазам» и «Работающие мышцы» — один список ---------- */
const PULL_DOWN = ['latpull', 'latpullv', 'latpulluh', 'bandlatpull', 'assistpull', 'pullup', 'chinup'];
test('vertical pulls: the phase colours and the working muscles list the same groups; traps work, the rectus abdominis does not (anatomist 2)', () => {
  for (const id of PULL_DOWN) {
    const ex = EXI[id], p = ex.anim.catalogProfile, list = [...new Set([...ex.pri, ...ex.sec])];
    assert.deepEqual(Object.keys(p.muscles).sort(), list.sort(), id + ': «Мышцы по фазам» = «Работающие мышцы»');
    assert(ex.sec.includes('traps'), id + ': трапециевидная — вспомогательная в составе (ЭМГ: Lusk 2010, Andersen 2014, Pozzi, Lehman 2004)');
    assert.equal(p.muscles.traps.role, 'support', id);
    assert(!ex.pri.includes('abs') && !ex.sec.includes('abs') && !p.muscles.abs, id + ': прямой мышцы живота нет ни в одном блоке');
    /* части трапециевидной — прежние доли: верхняя молчит (растягивается), нижняя и средняя работают */
    assert.equal(p.regions.trap_upper.factor, .35, id); assert.equal(p.regions.trap_mid.factor, .8, id); assert.equal(p.regions.trap_lower.factor, 1, id);
  }
  /* и во всём каталоге профиль не добавляет групп сверх состава и не теряет их */
  const bad = [...EX].filter(ex => { const p = ex.anim.catalogProfile; return p && Object.keys(p.muscles).sort().join() !== [...new Set([...ex.pri, ...ex.sec])].sort().join(); }).map(ex => ex.id);
  assert.deepEqual(bad, [], 'расхождение блоков разбора');
  assert.equal(ru.get('typeof PROFILE_EXTRA'), 'undefined', 'добавки групп сверх состава больше нет');
  /* английская версия — те же группы в «Working muscles» */
  assert(en.json('EXI.latpull.sec').includes('traps'));
});

/* ---------- 2. Советы меток нагрузки — про это упражнение, а не общий текст правила ---------- */
test('stress tips of the pec deck, standing calf raise and farmer’s carry are about the exercise; marks are not quieter (anatomist 4)', () => {
  const rules = (a, id) => a.json(`jointStress(EXI.${id}).rules.map(r=>({id:r.id,what:r.what,tip:r.tip,on:r.f.filter(k=>k.length).length}))`);
  const base = (a, id) => a.json(`(({what,tip})=>({what,tip}))(STRESS_RULE.${id})`);
  /* правила и число кадров с меткой — как в 4.123.0 (метки не тише и не реже) */
  const want = {pecdeck:{shPress:17}, standcalf:{axial:41, achilles:17}, farmer:{axial:41}};
  const tips = new Set();
  for (const [id, need] of Object.entries(want)) for (const a of [ru, en]) {
    const R = rules(a, id);
    assert.deepEqual(R.map(r => r.id), Object.keys(need), `${id}: те же правила`);
    for (const r of R) {
      assert(r.on >= need[r.id], `${id} ${r.id}: метка горит ${r.on} кадров из 41, было ${need[r.id]}`);
      const b = base(a, r.id);
      assert.notEqual(r.tip, b.tip, `${id} ${r.id}: свой совет, а не общий текст правила`);
      assert.notEqual(r.what, b.what, `${id} ${r.id}: своё пояснение`);
      assert(!tips.has(r.tip), `${id} ${r.id}: совет не повторяет другой`); tips.add(r.tip);
    }
  }
  const t = id => Object.fromEntries(rules(ru, id).map(r => [r.id, r.what + ' ' + r.tip]));
  /* про что совет: «бабочка» — локти не за спину, сиденье и плавный возврат; не про опускание в жиме */
  assert.match(t('pecdeck').shPress, /локти не уходили за спину/); assert.match(t('pecdeck').shPress, /сиденье/); assert.doesNotMatch(t('pecdeck').shPress, /Опускайтесь/);
  /* подъём на носки стоя: поясница — валики на плечах, замена — в тренажёре для жима ногами или сидя; ахилл — не ниже носков */
  assert.match(t('standcalf').axial, /Валики тренажёра лежат на плечах/); assert.match(t('standcalf').axial, /жима ногами или сидя/);
  assert.doesNotMatch(t('standcalf').axial, /сидя с опорой спины или лёжа/);
  assert.match(t('standcalf').achilles, /только до уровня носков/);
  /* прогулка фермера: снаряды в опущенных руках, подъём с пола приседая, короткие шаги, со скамьи */
  assert.match(t('farmer').axial, /приседая/); assert.match(t('farmer').axial, /короткими частыми шагами/); assert.match(t('farmer').axial, /со скамьи/);
  assert.doesNotMatch(t('farmer').axial, /сидя с опорой спины/);
  /* у других упражнений с теми же правилами — прежний общий текст */
  /* 4.129: у приседа со штангой совет осевой нагрузки свой (жим ногами вместо «сидя с опорой спины») — общий сверяется на жиме стоя */
  for (const [id, rule] of [['bbbench', 'shPress'], ['ohp', 'axial'], ['calfraise', 'achilles']]) {
    const r = rules(ru, id).find(x => x.id === rule); if (id === 'ohp') assert(r, 'ohp: axial mark'); if (r) assert.equal(r.tip, base(ru, rule).tip, `${id} ${rule}: общий совет`);
  }
});

/* ---------- 3. Подписи фаз: по направлению движения и одними словами над рисунком, в пояснении и на кнопке ---------- */
/* точка, которая движется больше всех по вертикали (таз, середина хвата, середина щиколоток, голова): + — вверх к t = 1 */
const mid = (a, b) => a && b ? a.map((v, i) => (v + b[i]) / 2) : null;
function rise(id) {
  return ru.json(`(()=>{const rig=EXI.${id}.anim.catalogRig,A=rig(0),B=rig(1),m=(a,b)=>a&&b?a.map((v,i)=>(v+b[i])/2):null;
    const P={hip:[A.hip,B.hip],grip:[m(A.gripL,A.gripR),m(B.gripL,B.gripR)],ankle:[m(A.anL,A.anR),m(B.anL,B.anR)],head:[A.head,B.head]};
    let best=0;for(const[a,b]of Object.values(P))if(a&&b){const d=a[1]-b[1];if(Math.abs(d)>Math.abs(best))best=d;}return best;})()`);
}
const UP = /^(Подъём|Верхняя точка|Мах вперёд|Рывок|Фиксация над головой|Взятие на грудь|Стоя)/, DOWN = /^(Опускание|Нижняя точка)/;
const POINTS = /^(Верхняя точка|Нижняя точка|Конечная точка|Исходное положение|Стоя|Лёжа|Стойка|Замах|За головой|Перед грудью|Фиксация)(?=:)/;
test('phase labels follow the movement in the whole catalogue; the note and the pose button use the same words (anatomist 5)', () => {
  const checked = [];
  for (const ex of EX) {
    const a = ex.anim; if (!a.catalogRig || a.hold || a.loop) continue;
    const L = ru.json(`phaseText(EXI.${ex.id}).labels`), n = a.catalogProfile.notes, d = rise(ex.id);
    /* направление: что подписано «вверх» к t = 1 — действительно вверх, и наоборот (больше 3 см) */
    const say = [[L[0], 1], [L[1], 1], [L[2], -1], [L[3], -1]];
    for (const [label, dir] of say) {
      if (UP.test(label)) assert(dir * d > 3, `${ex.id}: «${label}» — движение ${d > 0 ? 'вверх' : 'вниз'} на ${Math.abs(d).toFixed(0)} см`);
      if (DOWN.test(label)) assert(dir * d < -3, `${ex.id}: «${label}» — движение ${d > 0 ? 'вверх' : 'вниз'} на ${Math.abs(d).toFixed(0)} см`);
    }
    /* пояснения в «Мышцах по фазам» у точек разворота — словами подписи этой точки */
    const cyclic = ex.g === 'cardio' || !!ex.kind;
    if (!cyclic) {
      for (const [note, label] of [[n.end, L[1]], [n.start, L[3]]]) { const m = note.match(POINTS); if (m) assert(label.startsWith(m[1]), `${ex.id}: пояснение «${note}» у точки «${label}»`); }
      const eccLabel = L[a.eccFirst ? 0 : 2];
      if (/^Мышцы контролируют/.test(n.eccentric)) assert.equal(/опускание/.test(n.eccentric), /^Опускание/.test(eccLabel), `${ex.id}: «${n.eccentric}» в фазе «${eccLabel}»`);
    }
    checked.push(ex.id);
  }
  assert(checked.length > 140, 'весь каталог: ' + checked.length);
  /* становая: исходное — внизу, вверху — «Верхняя точка» и над рисунком, и в пояснении */
  for (const id of ['deadlift', 'kbdeadlift']) {
    assert(rise(id) > 40, id + ': подъём снизу вверх');
    assert.deepEqual(ru.json(`phaseText(EXI.${id}).labels`), ['Подъём', 'Верхняя точка', 'Опускание', 'Исходное положение']);
    const n = EXI[id].anim.catalogProfile.notes;
    assert.equal(n.end, 'Верхняя точка: сохраняйте контроль и опору.'); assert.equal(n.eccentric, 'Мышцы контролируют опускание.'); assert.match(n.start, /^Исходное положение:/);
    /* кадр проигрывателя наверху: подпись и пояснение «Мышц по фазам» — одними словами (ru и en) */
    for (const a of [ru, en]) {
      const f = a.json(`(()=>{const it={ex:EXI.${id},rx:{}},d=motionDurations(it),F={it,durations:d};const m=motionFrame(F,d[0]+d[1]*.5);return {label:m.label,note:muscleFrame(EXI.${id}.anim,m.t,m.turn).note};})()`);
      assert(f.note.startsWith(f.label + ':'), `${id}: «${f.label}» и «${f.note}»`);
    }
  }
  /* в английской версии подпись и пояснение точки тоже совпадают («End position», а не «End» и «End position:») */
  for (const id of ['bbcurl', 'squat', 'kbtgu', 'nordic', 'seatedcalf', 'copenhagen']) {
    const f = en.json(`(()=>{const it={ex:EXI.${id},rx:{}},d=motionDurations(it),F={it,durations:d};return [1,3].map(i=>{const m=motionFrame(F,i===1?d[0]+d[1]*.5:d[0]+d[1]+d[2]+d[3]*.5-1e-3);return {label:m.label,note:muscleFrame(EXI.${id}.anim,m.t,m.turn).note};});})()`);
    for (const x of f) assert(x.note.startsWith(x.label + ':'), `${id} (en): «${x.label}» и «${x.note}»`);
  }
});

/* ---------- 4. Английский атлас ---------- */
test('cardio machines do not repeat their name in the equipment line; the missing-equipment line still names them (Mike 10)', () => {
  for (const a of [ru, en]) {
    const r = a.json(`EX.map(ex=>{const E=effEquip(EQUIP.map(e=>e.id));return {id:ex.id,g:ex.g,name:exName(ex,E),line:equipLine(ex,E),need:equipLine(ex,E,true)};})`);
    for (const x of r) {
      const words = x.line.toLowerCase().split(' · ');
      assert(!words.includes(x.name.toLowerCase()), `${x.id}: «${x.name}» и под ним «${x.line}»`);
    }
    for (const id of ['treadmill', 'bike', 'rower', 'elliptical', 'stairs']) {
      const x = r.find(y => y.id === id);
      assert.equal(x.line, '', `${id}: тренажёр — само упражнение`); assert(x.need.length > 2, `${id}: «нужно: …» называет тренажёр`);
    }
    /* у остальных строка прежняя: турник у подтягиваний, «без снаряжения» у бёрпи */
    assert.notEqual(r.find(y => y.id === 'pullup').line, ''); assert.notEqual(r.find(y => y.id === 'burpee').line, '');
  }
  /* в карточке плана пустая строка инвентаря не рисуется, у остальных — как была */
  const card = id => ru.get(`(()=>{const ex=EXI.${id},E=effEquip(EQUIP.map(e=>e.id));return cardHtml({ex,slot:0,label:'1',name:exName(ex,E),eqLine:equipLine(ex,E),eqIds:chosenEquip(ex,E),has:propHas(ex,E),rx:prescribe(ex,null,E)},0);})()`);
  assert.doesNotMatch(card('treadmill'), /class="c-eq"/); assert.match(card('pullup'), /class="c-eq"/);
});
test('equipment named in English exercise names exactly when the Russian name names it (Mike 14)', () => {
  const js = fs.readdirSync(path.join(root, 'src/js')).filter(f => /^\d.*\.js$/.test(f)).sort().map(f => fs.readFileSync(path.join(root, 'src/js', f), 'utf8')).join('\n');
  const dict = JSON.parse(fs.readFileSync(path.join(root, 'i18n/en.json'), 'utf8'));
  const RULES = [['штанга', /штанг/i, /barbell/i], ['гантели', /гантел/i, /dumbbell/i], ['гиря', /(?:^|[^а-яё])гир(?:я|и|е|ю|ей|ями|ям|ях)(?![а-яё])/i, /kettlebell/i],
    ['эспандер', /эспандер|мини-петл/i, /\bband\b|mini-band/i], ['машина Смита', /Смита/, /Smith/]];
  const bad = [];
  for (const [id, names] of Object.entries(sourceNames(js).ex)) for (const r of names) {
    const e = dict[r]; assert(e, `${id}: нет перевода «${r}»`);
    for (const [what, inRu, inEn] of RULES) if (inRu.test(r) !== inEn.test(e)) bad.push(`${id}: «${r}» → «${e}» (${what})`);
  }
  assert.deepEqual(bad, []);
  assert.equal(dict['Тяга штанги в наклоне'], 'Barbell bent-over row'); assert.equal(dict['Жим штанги стоя'], 'Barbell overhead press');
  assert.equal(dict['Сгибание рук на наклонной скамье'], 'Incline bench curl');
});
test('search finds the adductor exercises by “inner thigh”, “adductor”, “hip adduction” (Mike, earlier 13)', () => {
  const find = (a, q) => a.json(`(()=>{searchMemo=null;return searchExercises(${JSON.stringify(q)}).list.map(e=>e.id);})()`);
  const ADD = EX.filter(ex => ex.pri.includes('adductors')).map(ex => ex.id);
  assert(ADD.length >= 4);
  for (const [a, qs] of [[en, ['inner thigh', 'inner thighs', 'Inner thigh exercises', 'adductor', 'adductors']], [ru, ['внутренняя поверхность бедра', 'inner thigh', 'приводящие']]]) for (const q of qs) {
    const ids = find(a, q);
    assert.deepEqual([...ids].sort(), [...ADD].sort(), `«${q}»: ${ids.join(', ')}`);
  }
  /* «hip adduction» — упражнения со сведением бедра в названии; машина и блок — первыми трёх */
  const hip = find(en, 'hip adduction');
  for (const id of ['adduction', 'cableadduct', 'bandadduct']) assert(hip.slice(0, 3).includes(id), `hip adduction: ${hip.join(', ')}`);
  /* прежнее английское название наклонного сгибания по-прежнему находится */
  assert.equal(find(en, 'incline dumbbell curl')[0], 'inclinecurl');
});

/* ---------- 6. Токен рамки полей: не ниже 3 : 1 к соседним цветам в обеих темах (WCAG 2.2, 1.4.11) ---------- */
test('field border token has 3:1 against the field and the backgrounds around it, in light and dark themes (review 4.123 B, question 5)', () => {
  const base = fs.readFileSync(path.join(root, 'src/css/10-base.css'), 'utf8'), mine = fs.readFileSync(path.join(root, 'src/css/50-ui-4124b.css'), 'utf8');
  const tok = (src, name) => [...src.matchAll(new RegExp(`--${name}:(#[0-9A-Fa-f]{6})`, 'g'))].map(m => m[1]);
  const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const [light, dark, dark2] = tok(mine, 'field-line');
  assert(light && dark && dark2 === dark, 'токен в светлой теме и одинаковый в обеих записях тёмной');
  for (const [field, theme] of [[light, 0], [dark, 1]]) for (const bg of ['surface', 'surface-2', 'bg', 'accent-soft']) {
    const c = tok(base, bg)[theme]; const r = ratio(field, c);
    assert(r >= 3, `${theme ? 'тёмная' : 'светлая'}: рамка ${field} к --${bg} ${c} — ${r.toFixed(2)} : 1`);
  }
  /* прежняя --line — ниже 3 : 1: рамки карточек и разделители остаются ею, поля — нет */
  assert(ratio(tok(base, 'line')[0], tok(base, 'surface')[0]) < 1.5);
  assert.match(mine, /input:not\(\[type="checkbox"\][^{]*\{ border-color:var\(--field-line\); \}/);
});
