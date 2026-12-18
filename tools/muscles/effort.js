'use strict';
/* Относительное усилие по фазе упражнения (только сборка): внешний момент в главном суставе, делённый на кривую силы
   «угол — момент» этого сустава (tools/mannequin/strength-curves.js, источники там же). По нему ставятся узлы яркости мышц
   в src/js/09b-muscle-profiles.js (4.129, замечание анатома Н1): яркость показывает, где мышце труднее, а не общий шаблон.
     node tools/muscles/effort.js            — таблица по упражнениям и фазам
   Внешний момент:
   * свободный вес и вес тела — сила тяжести сегментов тела (массы de Leva, Mannequin.MASS) и снаряда на горизонтальном плече
     до оси сустава, по запечённым позам;
   * рычажные тренажёры с кулачком (разгибание и сгибание ног, сведение и разведение ног) — момент тренажёра по плечу кулачка
     против той же кривой силы (tools/mannequin/cam-design.js, cable-audit.js; проверка tools/lever-stacks.test.js).
   Масса тела 80 кг — только для соотношения веса руки и гантели; форма кривой от неё почти не зависит. */
const path = require('node:path'), root = path.resolve(__dirname, '../..');
const EQ = require(path.join(root, 'src/js/09bn-equipment.js')), M = require(path.join(root, 'src/js/09bm-mannequin.js'));
const CURVES = require(path.join(root, 'tools/mannequin/strength-curves.js'));
const { bakeAll } = require(path.join(root, 'tools/mannequin/author.js'));
const V = M.V, BODY = 80, FR = 41;
const horiz = (p, o) => Math.hypot(p[0] - o[0], p[2] - o[2]);
/* [точка, масса] сегментов руки стороны s и гантели в кисти (кг) */
const arm = (R, s, db) => [[V.mix(R['sh' + s], R['el' + s], .5772), M.MASS.ua * BODY], [V.mix(R['el' + s], R['wr' + s], .4574), M.MASS.fa * BODY],
  [V.mix(R['wr' + s], R['hand' + s], .79), M.MASS.hand * BODY], [R['grip' + s], db]];
/* верх тела над тазобедренными суставами */
const upper = R => { const all = M.centerOfMass(R), k = all.mass; let m = 0, sum = [0, 0, 0];
  for (const s of M.SIDES) for (const [p, f] of [[V.mix(R['hip' + s], R['kn' + s], .4095), M.MASS.th], [V.mix(R['kn' + s], R['an' + s], .4459), M.MASS.sk], [V.mix(R['heel' + s], R['toe' + s], .4415), M.MASS.foot]]) { m += f * k; sum = V.add(sum, p, f * k); }
  return [V.scale(V.sub(V.scale(all.c, all.mass), sum), 1 / (all.mass - m)), (all.mass - m) / all.mass * BODY]; };
/* плечо линии ленты или троса у кисти стороны s до плечевого сустава и растяжение ленты λ (у троса — null) */
const lineAt = (R, s) => { let best = null;
  for (const p of R.props.filter(q => q.pts && (q.band || q.kind === 'cable'))) for (const [a, c] of [[p.pts[0], p.pts[1]], [p.pts[p.pts.length - 1], p.pts[p.pts.length - 2]]]) {
    const d = V.dist(a, R['grip' + s]); if (!best || d < best.d) best = { d, lever: V.len(V.cross(V.sub(a, R['sh' + s]), V.unit(V.sub(c, a)))), lam: null }; }
  const b = R.props.find(q => q.band); if (b) best.lam = Math.max(...b.band.pieces.filter(x => x.loaded).map(x => x.lam));
  return best; };
const SPEC = {
  /* махи с эспандером: сила ленты ∝ λ − 1 (латекс до 200 % удлинения почти линеен — модель ленты, 09bo-band.js) на плече
     линии ленты до сустава; вес руки добавляет момент той же растущей формы и здесь не учтён (жёсткость ленты не задана) */
  bandlatraise: { joint: 'плечо', curve: 'shoulderElevation', moment: R => M.SIDES.reduce((a, s) => { const l = lineAt(R, s); return a + (l.lam - 1) * l.lever; }, 0) / 2 },
  /* отведение руки на нижнем блоке: сила троса постоянна (вес плит), меняется плечо линии троса до сустава */
  cablelat: { joint: 'плечо', curve: 'shoulderElevation', side: 'R', moment: R => lineAt(R, 'R').lever },
  /* махи гантелями в стороны: момент в плечевом суставе, кривая подъёма плеча (Timmons 2005) */
  latraise: { joint: 'плечо', curve: 'shoulderElevation', moment: R => M.SIDES.reduce((a, s) => a + arm(R, s, 6).reduce((x, [p, m]) => x + m * horiz(p, R['sh' + s]), 0), 0) / 2 },
  /* подъём на носки: вес тела на плече от голеностопа до опоры на плюсне, кривая подошвенного сгибания (Maganaris 1998) */
  calfraise: { joint: 'голеностоп', curve: 'plantarFlexion', moment: R => M.SIDES.reduce((a, s) => a + BODY / 2 * horiz(R['ball' + s], R['an' + s]), 0) / 2 },
  standcalf: { joint: 'голеностоп', curve: 'plantarFlexion', moment: R => M.SIDES.reduce((a, s) => a + BODY / 2 * horiz(R['ball' + s], R['an' + s]), 0) / 2 },
  /* рычажные тренажёры с кулачком: момент тренажёра ÷ кривая силы — из аудита передачи (cable-audit.js, auditLever) */
  legext: { joint: 'колено', cam: true }, legcurl: { joint: 'колено', cam: true }, abduction: { joint: 'таз', cam: true }, adduction: { joint: 'таз', cam: true },
  /* гиперэкстензия: вес верха тела на плече до тазобедренных суставов; кривой силы разгибания корпуса в таблице нет */
  hyper: { joint: 'таз', curve: null, moment: R => { const [c, m] = upper(R), h = V.mix(R.hipL, R.hipR, .5); return m * horiz(c, h); } }
};
function run(ids = Object.keys(SPEC)) {
  const en = bakeAll({ only: ids.filter(id => !SPEC[id].cam) }), out = {};
  for (const id of ids) {
    const sp = SPEC[id];
    if (sp.cam) {
      const fr = require(path.join(root, 'tools/mannequin/cable-audit.js')).auditLever(id, require(path.join(root, 'src/js/09bp-poses.js'))[id])[0].frames, e = fr.map(f => f.norm / f.target), me = Math.max(...e);
      out[id] = fr.map((f, i) => ({ t: f.t, th: f.knee, moment: f.norm, strength: f.target, effort: e[i] / me }));
      continue;
    }
    const ev = EQ.variantEntry(en[id]), rig = EQ.rig(ev), c = sp.curve && CURVES[sp.curve], rows = [];
    for (let i = 0; i < FR; i++) { const t = i / (FR - 1), R = rig(t), mo = sp.moment(R), th = c ? (sp.side ? M.jointAngles(R)[sp.side].elevation : CURVES.angleOf(c, R)) : null, f = c ? c.f(th) : 1; rows.push({ t, th, mo, f, e: mo / f }); }
    const mm = Math.max(...rows.map(r => r.mo)), me = Math.max(...rows.map(r => r.e));
    out[id] = rows.map(r => ({ t: r.t, th: r.th, moment: r.mo / mm, strength: r.f, effort: r.e / me }));
  }
  return out;
}
/* узлы яркости t = 0, .5, 1 по усилию e: основная мышца — LO + SPAN·e (пик 0,86 — «сильное участие»), уступающая фаза —
   середина ×ECC (как в общем шаблоне: 0,62 / 0,83); края общие с рабочей фазой */
const LO = .22, SPAN = .64, SPAN_S = .40, ECC = .75;
const nodes = (rows, span = SPAN) => { const e = [0, 20, 40].map(i => rows[i].effort), r = v => +(LO + span * v).toFixed(2); return { concentric: e.map(r), eccentric: [r(e[0]), r(e[1] * ECC), r(e[2])] }; };
if (require.main === module) {
  const out = run();
  for (const [id, rows] of Object.entries(out)) {
    console.log(`${id} (${SPEC[id].joint}${SPEC[id].curve ? ', ' + CURVES[SPEC[id].curve].name : SPEC[id].cam ? ', кулачок против кривой силы' : ''})`);
    for (const r of rows.filter((_, i) => i % 5 === 0)) console.log(`  t ${r.t.toFixed(3)}  угол ${r.th == null ? '  —  ' : r.th.toFixed(1).padStart(6)}°  момент ${r.moment.toFixed(2)}  сила ${r.strength.toFixed(2)}  усилие ${r.effort.toFixed(2)}`);
    console.log('  узлы основной: ' + JSON.stringify(nodes(rows)) + '  вспомогательной: ' + JSON.stringify(nodes(rows, SPAN_S)));
  }
}
module.exports = { run, SPEC, nodes, LO, SPAN, SPAN_S, ECC };
