/* Проверки выпуска 4.125, часть А «Безопасность: медицина» в браузере (телефон 390 × 844; замечания Михаила Аркадьевича Н1–Н3,
   Н5, Н9 к сборке 4.124.0). Правила без браузера — tools/safety-4125a.test.js; здесь — то, что видно на экране:
   · экран тренировки при отметке «давление или сердце»: у приседа и жима штанги — строка «Выдох на усилии, без задержки дыхания.»
     под названием, в «Как начать и что контролировать» — без «Вдох и задержка…»; без отметок — как раньше;
   · итог тренировки при давлении — строка о заминке; без отметок — нет;
   · пульс: предел от врача — предупреждение по нему; пульс 5 минут не ниже порога на отдыхе — «На сегодня закончите», отдых
     сам не кончается; без предела и возраста при 185 — как раньше (без предупреждения, просьба указать возраст);
   · первые вопросы: при отметке «давление» — поля «Возраст» и «Предел пульса от врача», ответы — в настройки и в параметры;
   · кардио одним отрезком: «10 мин», поле «Минуты», «12:30» → 750 с в журнале;
   · беременность, «Сила», дом: в плане нет ролика.
   Пульсометр — подменённый navigator.bluetooth (сценарий до кода страницы подменяет только его, хранилище не трогает).
   Вызывается из tools/ui-check.mjs: run({browser, open, check, fakeFigures, file, errors}). */
const fakeBt = () => {
  const ev = o => { const l = {}; o.addEventListener = (t, f) => { (l[t] = l[t] || []).includes(f) || l[t].push(f); }; o.removeEventListener = (t, f) => { l[t] = (l[t] || []).filter(x => x !== f); }; o.fire = (t, e) => (l[t] || []).slice().forEach(f => f(e)); return o; };
  const s = { connected: false };
  const chr = ev({ value: null, async startNotifications() {}, async stopNotifications() {} });
  const server = { async getPrimaryService(n) { if (n === 'heart_rate') return { async getCharacteristic() { return chr; } }; throw Object.assign(new Error('No Services matching UUID'), { name: 'NotFoundError' }); } };
  const dev = ev({ name: 'Датчик', gatt: { get connected() { return s.connected; }, async connect() { s.connected = true; return server; }, disconnect() { s.connected = false; } } });
  Object.defineProperty(navigator, 'bluetooth', { configurable: true, get: () => ({ async requestDevice() { return dev; }, async getAvailability() { return true; } }) });
  window.__hr = { push(bpm) { chr.value = new DataView(Uint8Array.of(0x16, bpm, 0, 3).buffer); chr.fire('characteristicvaluechanged', { target: chr }); } };
};
/* план из одного-двух упражнений (свой план) с отметками «Здоровье» и целью */
const plan = (p, { items, health = [], goal = 'strength' }) => p.evaluate(({ items, health, goal }) => {
  try { closeWorkout(); } catch (e) {}
  S.health = health; ensureHealth(S); S.medOk = health.join(',');
  S.customs = [{ id: 'm5', name: 'Проверка', goal, items: items.map(id => ({ id })) }]; S.custom = 'm5'; S.mode = 'custom'; ensureCustoms(S); openCustom('m5'); S.goal = goal; LOG.data = {}; regen();
}, { items, health, goal });

export default async function run({ browser, open, check, fakeFigures, file, errors }) {
  /* ---------- дыхание на экране тренировки и заминка на итоге ---------- */
  {
    const p = await open(390, 844);
    try {
      const wv = () => p.evaluate(() => ({ tip: $('#wv-tip').hidden ? '' : $('#wv-tip').textContent, tipShown: !!$('#wv-tip').checkVisibility && $('#wv-tip').checkVisibility(), breath: $('#wv-breath').textContent, ex: workout.queue[workout.index].it.ex.id }));
      await plan(p, { items: ['squat', 'bbbench'], health: ['heart'] });
      await p.evaluate(() => startWorkout('squat'));
      let a = await wv();
      check(a.ex === 'squat' && a.tip === 'Выдох на усилии, без задержки дыхания.' && a.tipShown && !/задержк/i.test(a.breath) && /Не задерживайте дыхание/.test(a.breath),
        `давление: присед — строка дыхания без задержки на виду, в подсказке нет «задержки» (${JSON.stringify(a)})`);
      await p.evaluate(() => workoutShow(workout.queue.findIndex(s => s.it.ex.id === 'bbbench')));
      a = await wv();
      check(a.ex === 'bbbench' && a.tip === 'Выдох на усилии, без задержки дыхания.' && !/задержк/i.test(a.breath), `давление: жим лёжа — так же (${JSON.stringify(a)})`);
      /* итог: строка о заминке */
      await p.evaluate(() => workoutFinish());
      const fin = await p.evaluate(() => ({ t: $('#wv-finish-cool').textContent, shown: $('#wv-finish-cool').checkVisibility() }));
      check(fin.shown && fin.t === 'Лекарства от давления: заканчивайте занятие постепенно — несколько минут спокойного шага.', `итог при давлении — строка о заминке (${JSON.stringify(fin)})`);
      /* без отметок — как раньше */
      await plan(p, { items: ['squat'], health: [] });
      await p.evaluate(() => startWorkout('squat'));
      a = await wv();
      check(a.tip === '' && /задержк/.test(a.breath), `без отметок — своя строка о дыхании, строки на виду нет (${JSON.stringify(a)})`);
      await p.evaluate(() => workoutFinish());
      check(await p.evaluate(() => $('#wv-finish-cool').hidden), 'без отметок на итоге строки о заминке нет');
      /* кардио одним отрезком в минутах */
      await plan(p, { items: ['bike'], health: [], goal: 'gentle' });
      await p.evaluate(() => startWorkout('bike'));
      const c = await p.evaluate(() => ({ target: $('#wv-target').textContent, aim: $('#wv-set-aim').textContent, cap: $('#wv-rep-caption').textContent, ph: $('#wv-reps').placeholder, sug: $('#wv-suggestion').textContent }));
      check(c.target === '10 мин' && /10 мин$/.test(c.aim) && c.cap === 'Минуты' && c.ph === 'цель 10 мин' && /сколько минут/.test(c.sug), `кардио: задание «10 мин», поле «Минуты» (${JSON.stringify(c)})`);
      await p.fill('#wv-reps', '12:30'); await p.click('#wv-done');
      const logged = await p.evaluate(() => (LOG.data.bike || []).flatMap(d => d.s.filter(Boolean).map(x => x[1])));
      check(JSON.stringify(logged) === '[750]', `кардио: «12:30» записано в журнал как 750 с (${JSON.stringify(logged)})`);
      await p.evaluate(() => closeWorkout());
      /* беременность, «Сила», дом с роликом: ролика в плане нет */
      const rolled = await p.evaluate(() => { S.mode = 'single'; S.place = 'home'; S.adapt = null; ensurePlaces(S); S.health = ['pregnant']; ensureHealth(S); S.goal = 'strength'; S.groups = ['quads', 'glutes', 'hams', 'abs', 'chest', 'back'];
        const out = []; for (const seed of [1, 7, 23]) { S.seed = seed; regen(); out.push(...buildPlan().items.map(it => it.ex.id)); } return { ids: out, text: document.querySelector('#plan').textContent }; });
      check(rolled.ids.length > 10 && !rolled.ids.includes('rollout') && !rolled.text.includes('Выкатывание ролика'), `беременность, «Сила», дом: ролика в плане нет (${rolled.ids.join(',')})`);
    } finally { await p.close(); }
  }

  /* ---------- пульс: предел от врача, «пульс не снижается» ---------- */
  {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await c.addInitScript(fakeBt);
    const p = await c.newPage(); p.on('pageerror', e => errors.push(String(e)));
    try {
      await p.goto('file://' + file); await p.waitForFunction(() => typeof firstRunClose === 'function', null, { timeout: 60000 }); await fakeFigures(p);
      await p.evaluate(() => { firstRunClose(); const base = Date.now(); window.__dt = 0; Date.now = () => base + window.__dt; HEART.days = {}; Heart.setPrefs({ rest: 'time', thr: null, age: null, lim: null }); });
      await plan(p, { items: ['squat', 'legpress'], health: ['heart'], goal: 'gentle' });
      await p.evaluate(() => startWorkout('squat'));
      await p.click('#wv-hr-btn');
      await p.waitForFunction(() => Heart.state().client && Heart.state().client.state === 'waiting', null, { timeout: 10000, polling: 50 });
      const push = bpm => p.evaluate(b => { window.__dt += 1000; window.__hr.push(b); workoutTick(); Heart.paint(); }, bpm);
      const warn = () => p.evaluate(() => ({ warn: $('#wv-hr-warn').hidden ? '' : $('#wv-hr-warn').textContent, ask: !$('#wv-hr-ask').hidden }));
      /* без возраста и предела: 185 — как раньше (предупреждения нет, просьба указать возраст) */
      await push(185);
      let w = await warn();
      check(w.warn === '' && w.ask, `без возраста и предела при 185 — как раньше: без предупреждения, просьба указать возраст (${JSON.stringify(w)})`);
      /* предел от врача 130 (поле в настройке отдыха) — предупреждение по нему */
      await p.evaluate(() => { const i = $('#wv-hr-lim'); i.value = '130'; i.dispatchEvent(new Event('input', { bubbles: true })); });
      await push(131);
      w = await warn();
      check(w.warn === 'Пульс выше предела, который назвал врач (130). Снизьте темп и отдохните; если стало плохо — остановитесь.' && !w.ask && await p.evaluate(() => Heart.lim() === 130),
        `предел от врача 130: при 131 — предупреждение по нему (${JSON.stringify(w)})`);
      await push(128); w = await warn();
      check(w.warn === '', `ниже предела — без предупреждения (${JSON.stringify(w)})`);
      /* отдых «по пульсу», порог 110, пульс 150 — через 5 минут «на сегодня закончите», без продления */
      await p.fill('#wv-kg', '40'); await p.fill('#wv-reps', '12'); await p.click('#wv-done');
      await p.click('[data-hr-rest="hr"]'); await p.fill('#wv-hr-thr', '110');
      const stuck = async () => p.evaluate(() => ({ s: $('#wv-hr-stuck').hidden ? '' : $('#wv-hr-stuck').textContent, note: $('#wv-hr-rest-note').textContent, until: workout.restUntil - Date.now() }));
      /* по секунде, как пульсометр: продление по 15 с идёт, пока не прошло 5 минут */
      const beats = n => p.evaluate(n => { for (let i = 0; i < n; i++) { window.__dt += 1000; window.__hr.push(150); workoutTick(); } }, n);
      await beats(295);
      let s = await stuck();
      check(s.s === '' && /продлён на 15 с/.test(s.note), `4 мин 55 с — ещё отдых, продлевается (${JSON.stringify(s)})`);
      await beats(8);
      s = await stuck();
      check(s.s === 'Пульс не снижается — на сегодня закончите. При перебоях в сердце, боли в груди, необычной одышке — к врачу.' && /^Пульс 5 минут не опускается ниже 110/.test(s.note) && await p.evaluate(() => $('#wv-hr-stuck').checkVisibility()),
        `5 минут пульс выше порога — «на сегодня закончите» (${JSON.stringify(s)})`);
      await beats(60);
      const r = await p.evaluate(() => ({ h: $('#wv-rest-heading').textContent, over: $('#workout-view').classList.contains('rest-over'), safe: !$('#wv-hr-safe').hidden, s: !$('#wv-hr-stuck').hidden }));
      check(r.h === 'Отдых' && !r.over && !r.safe && r.s, `и дальше — отдых не кончается сам («Можно продолжать» не зовёт), строки «нет предупреждения» нет (${JSON.stringify(r)})`);
      await p.evaluate(() => { closeWorkout(); Heart.setPrefs({ rest: 'time', thr: null, lim: null }); });
    } finally { await c.close(); }
  }

  /* ---------- первые вопросы: возраст и предел пульса при отметке «давление» ---------- */
  {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, firstRun: true });
    const p = await c.newPage(); p.on('pageerror', e => errors.push(String(e)));
    try {
      await p.goto('file://' + file);
      await p.waitForFunction(() => document.querySelector('#first-run')?.open && document.querySelector('[data-fr-place]'), null, { timeout: 60000 });
      const tap = async sel => { await p.waitForTimeout(550); await p.click(sel); };
      await tap('[data-fr-place="home"]'); await tap('#fr-next'); await tap('[data-fr-goal="mass"]');
      await p.waitForFunction(() => document.querySelector('#first-run').dataset.step === 'more');
      await tap('[data-fr-fold="health"]');
      const hidden0 = await p.evaluate(() => document.querySelector('#fr-hr').hidden);
      await tap('[data-fr-health="heart"]');
      const shown1 = await p.evaluate(() => !document.querySelector('#fr-hr').hidden && document.querySelector('#fr-age').checkVisibility());
      check(hidden0 && shown1, `первые вопросы: поля возраста и предела появляются при отметке «давление» (${JSON.stringify({ hidden0, shown1 })})`);
      await p.fill('#fr-age', '62'); await p.fill('#fr-lim', '125');
      await tap('#fr-next');
      await p.waitForFunction(() => !document.querySelector('#first-run').open);
      const r = await p.evaluate(() => { const box = $('#h-lim-box'); return { age: Heart.age(), lim: Heart.lim(), goal: S.goal, limBox: !!box && !box.hidden, limVal: $('#h-lim')?.value, ageVal: $('#h-age')?.value }; });
      check(r.age === 62 && r.lim === 125 && r.goal === 'gentle' && r.limBox && r.limVal === '125' && r.ageVal === '62', `ответы — в настройки пульса и в параметры («Здоровье») (${JSON.stringify(r)})`);
    } finally { await c.close(); }
  }
}
