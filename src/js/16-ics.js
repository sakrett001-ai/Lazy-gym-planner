/* ===================== ЭКСПОРТ В КАЛЕНДАРЬ ===================== */
const ICS_KEY = 'podhod.ics.v1';
const ICS = {time:'19:00', weeks:4, alarm:60};
/* из хранилища и копии — только верные поля (строка вместо времени роняла бы окно календаря) */
function icsClean(o) {
  const x = {}; if (!o || typeof o !== 'object') return x;
  if (typeof o.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(o.time)) x.time = o.time;
  if (Number.isInteger(o.weeks) && o.weeks >= 1 && o.weeks <= 52) x.weeks = o.weeks;
  if (Number.isInteger(o.alarm) && o.alarm >= 0 && o.alarm <= 1440) x.alarm = o.alarm;
  return x;
}
try { Object.assign(ICS, icsClean(JSON.parse(localStorage.getItem(ICS_KEY) || '{}'))); } catch (e) {}
/* напоминание: «Тренировка через 1 час: Всё тело А» (порядок слов — из перевода целой строки с {t} и {name}) */
function icsAlarmText(min, name) {
  const h = min / 60, t = min >= 60 && Number.isInteger(h) ? `${h} ${plural(h, 'час', 'часа', 'часов')}` : `${min} мин`;
  return 'Тренировка через {t}: {name}'.replace('{t}', t).replace('{name}', name);
}
/* 4.128 (решение владельца по вопросу 4 страницы 4.127 Б): дата начала по умолчанию — понедельник этой недели, а не ближайший
   (было: в среду файл начинался со следующего понедельника, а первая неделя в нём — текущая неделя цикла, и номер недели в
   календаре отставал от приложения на неделю). Прошедшие дни этой недели остаются в файле на своих датах — в прошлом */
function weekMonday(now = new Date()) { const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; }
const pad2 = n => String(n).padStart(2, '0');
const icsDate = d => `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}T${pad2(d.getHours())}${pad2(d.getMinutes())}00`;
const icsEsc = s => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
function icsFold(line) { const out = []; let b = ''; for (const ch of line) { const t = new TextEncoder().encode(b + ch).length; if (t > 72) { out.push(b); b = ' ' + ch; } else b += ch; } out.push(b); return out.join('\r\n'); }
/* 4.127 (решения владельца 11.12.2026 по вопросам 4 и 5 страницы 4.126 А):
   · календарь — и у программы, пришедшей по ссылке (свои планы одной программы, 11n-week-days.js: cpWeekList): её дни недели,
     названия её дней и подходы её недели цикла (неделя своих планов — c.week, подходы — по ней: cycSetsDelta);
   · недели цикла в файле — с текущей (у своей программы — S.week, у программы по ссылке — c.week), дальше по кругу: после 4-й —
     1-я. Было: всегда с 1-й. */
/* своя программа или программа своих планов (список планов) — для календаря; иначе null */
const icsList = () => S.mode === 'custom' && typeof cpWeekList === 'function' ? cpWeekList() : null;
const icsOn = () => S.mode === 'program' || !!icsList();
/* текущая неделя цикла — первая в файле */
function icsWeek0() { const l = icsList(); if (!l) return S.week; const c = l.find(p => Number.isInteger(p.week)); return c ? c.week : 1; }
/* дни недели программы */
function icsWds() { const l = icsList(); return l ? l.map(c => cpDayOf(c).wd) : SCHEDULE[S.days].slice(); }
/* тренировки недели цикла n: [{wd, key, name, minutes, title, body}] */
function icsWeekEvents(n) {
  const wk = WEEKS[n - 1], out = [];
  const make = (p, name) => {
    /* 4.122 (Кира 2): нагрузка — строкой над списком, как в тексте плана (12-motion-player.js: loadCommon) */
    const L = loadCommon([p]);
    return {name, minutes:p.minutes, title:`Тренировка: ${name} · неделя ${n} (${wk.name.toLowerCase()})`,
      body:[`${GOALS[S.goal].name}, ${FORMATS[S.format].name.toLowerCase()}, ≈${p.minutes} мин`, wk.note, ...loadLine(L, [p]), ''].concat(blocksText(p, L)).join('\n')};
  };
  const list = icsList();
  if (!list) {
    const keep = {week:S.week, day:S.day}; S.week = n;
    try { for (const d of buildProgram().days) if (d.plan.items) out.push({wd:d.wd, key:d.tid, ...make(d.plan, d.name)}); }
    finally { S.week = keep.week; S.day = keep.day; }
    return out;
  }
  for (const c of list) {
    if (!c.items.length) continue;
    const d = cpDayOf(c), had = Object.prototype.hasOwnProperty.call(c, 'week'), keep = c.week, name = c.auto && WK_DAY_AUTO.test(c.auto) ? dayTitle(d.tid, d.li) : c.name;
    c.week = n;
    try { withPlanView(c, p => { if (p && p.items) out.push({wd:d.wd, key:'c-' + c.id, ...make(p, name)}); }, true); }
    finally { if (had) c.week = keep; else delete c.week; }
  }
  return out.sort((a, b) => a.wd - b.wd);
}
function icsText(start, time, weeksN) {
  const [hh, mm] = time.split(':').map(Number);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LazyGymPlanner//Workout planner//RU', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Lazy Gym Planner — тренировки'];
  const stamp = icsDate(new Date()).replace(/T.*/, 'T000000Z'), w0 = icsWeek0();
  for (let w = 0; w < weeksN; w++) {
    for (const d of icsWeekEvents((w0 - 1 + w) % WEEKS.length + 1)) {
      const dt = new Date(start); dt.setDate(start.getDate() + w * 7 + d.wd); dt.setHours(hh, mm, 0, 0);
      const end = new Date(dt.getTime() + Math.max(30, d.minutes + 15) * 60000);
      lines.push('BEGIN:VEVENT', `UID:podhod-${icsDate(dt)}-${d.key}@podhod`, `DTSTAMP:${stamp}`, `DTSTART:${icsDate(dt)}`, `DTEND:${icsDate(end)}`,
        icsFold(`SUMMARY:${icsEsc(d.title)}`), icsFold(`DESCRIPTION:${icsEsc(d.body)}`), 'CATEGORIES:Тренировка');
      if (ICS.alarm > 0) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', icsFold(`DESCRIPTION:${icsEsc(icsAlarmText(ICS.alarm, d.name))}`), `TRIGGER:-PT${ICS.alarm}M`, 'END:VALARM');
      lines.push('END:VEVENT');
    }
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
function icsDialogHtml() {
  const mon = weekMonday();
  const sched = icsWds().map(i => WD[i]).join(', '), w0 = icsWeek0();
  return `<form method="dialog" class="gear ics">${dlgX()}
    <h2>В календарь</h2>
    <p class="gear-hint">Файл .ics с тренировками по дням сплита (${sched}) на ${ICS.weeks} ${plural(ICS.weeks, 'неделю', 'недели', 'недель')} цикла. Откройте его в календаре телефона или компьютера — события добавятся с напоминанием и текстом тренировки.</p>
    <div class="ics-grid">
      <label>Первый понедельник<input id="ics-start" type="date" value="${dayKey(mon)}"></label>
      <label>Время начала<input id="ics-time" type="time" value="${ICS.time}"></label>
      <label>Недель<select id="ics-weeks">${[4, 8, 12].map(n => `<option value="${n}"${n === ICS.weeks ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      <label>Напоминание<select id="ics-alarm">${[[0, 'без'], [30, 'за 30 мин'], [60, 'за час'], [120, 'за 2 часа'], [720, 'за 12 часов']].map(([v, n]) => `<option value="${v}"${v === ICS.alarm ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
    </div>
    <p class="gear-hint">${esc('Тренировки ставятся на дни недели из сплита. Первая неделя в файле — текущая неделя цикла: {n} · {name}. После 4-й недели цикл повторяется с первой.'.replace('{n}', w0).replace('{name}', WEEKS[w0 - 1].name.toLowerCase()))}</p>
    <p class="p-hint" id="ics-msg" role="status"></p>
    <div class="gear-btns"><button type="button" class="btn btn-2" id="ics-cancel">Закрыть</button><button type="button" class="btn" id="ics-save">Сохранить файл</button></div>
  </form>`;
}
function openIcs() {
  let d = $('#ics-view');
  if (!d) { d = document.createElement('dialog'); d.id = 'ics-view'; d.className = 'gear-view'; document.body.appendChild(d); }
  d.innerHTML = icsDialogHtml(); d.showModal();
}
async function saveIcs() {
  const start = new Date($('#ics-start').value + 'T12:00:00');
  if (isNaN(start)) { $('#ics-msg').textContent = 'Укажите дату начала.'; return; }
  ICS.time = $('#ics-time').value || '19:00'; ICS.weeks = +$('#ics-weeks').value || 4; ICS.alarm = +$('#ics-alarm').value || 0;
  Keep.set(ICS_KEY, JSON.stringify(ICS));
  const txt = icsText(start, ICS.time, ICS.weeks);
  const name = `lazy-gym-workouts-${dayKey(start)}.ics`, r = await saveFile(name, txt, 'text/calendar');
  $('#ics-msg').textContent = r === 'ok' ? 'Файл сохранён. Откройте его — календарь предложит добавить события.' : r === 'sent' ? `${savedWhere(name)} ${'Откройте его — календарь предложит добавить события.'}` : r === 'declined' ? 'Сохранение отменено.' : 'Сохранить файл не удалось.';
}
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.id === 'ics-open') { openIcs(); return; }
  if (t.id === 'ics-cancel') { $('#ics-view').close(); return; }
  if (t.id === 'ics-save') { saveIcs(); return; }
});
