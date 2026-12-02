/* Проверки выпуска 4.118, часть Б («слова, английская версия, тексты о здоровье, мелочи из ревью 4.117») в браузере
   (план qa-plan-4.112.md, раздел 4.118 и решения 6, 7, 8). Вызывается из tools/ui-check.mjs: run({browser, open, check,
   fakeFigures, file, errors}). Телефон 390 × 844 с касаниями, офлайн-файл. */
import fs from 'node:fs';
const tick = ms => new Promise(r => setTimeout(r, ms));

export default async function run({ browser, open, check, fakeFigures, file, errors }) {
  /* ---------- запоздавшее событие close окна атласа (п. 5 плана: проверка английской версии под нагрузкой) ----------
     close у <dialog> приходит отдельной задачей после закрытия. Закрыли разбор и в той же задаче открыли витрину — событие
     приходит, когда окно уже открыто снова: витрина не должна «выключаться», а «+» на плитке — терять список планов.
     На 4.117.0 здесь gallery.on = false и список закрыт. */
  {
    const p = await open(390, 844);
    await p.evaluate(() => { openMotionItem(previewItem('squat')); });
    await tick(150);
    await p.evaluate(() => { closeMotion(); openGallery(); });
    await tick(400);
    const a = await p.evaluate(() => ({ open: $('#motion-view').open, on: gallery.on, mode: $('#motion-view').classList.contains('mv-mode-gallery'), motionOpen: document.documentElement.classList.contains('motion-open') }));
    check(a.open && a.on && a.mode && a.motionOpen, `атлас: разбор закрыт и витрина сразу открыта — запоздавшее «close» её не гасит (${JSON.stringify(a)})`);
    await p.evaluate(() => { gallery.q = 'squat'; renderGallery(); document.querySelector('#mv-gallery [data-gadd]').click(); });
    /* то же событие, пришедшее ещё позже — когда список планов уже открыт */
    await p.evaluate(() => $('#motion-view').dispatchEvent(new Event('close')));
    await tick(200);
    const b = await p.evaluate(() => ({ pick: gallery.pick, rows: document.querySelectorAll('#mv-gpick [data-cp-to]').length, hidden: $('#mv-gpick').hidden, on: gallery.on }));
    check(b.pick && b.rows > 0 && !b.hidden && b.on, `атлас: «+» на плитке — список «В какой план добавить» не закрывается запоздавшим «close» (${JSON.stringify(b)})`);
    /* разбор, открытый сразу после закрытия прежнего, не пропадает */
    await p.evaluate(() => { closeMotion(); openMotionItem(previewItem('bbbench')); });
    await tick(400);
    const c = await p.evaluate(() => ({ open: $('#motion-view').open, detail: !!(typeof detailMotion !== 'undefined' && detailMotion), id: typeof detailMotion !== 'undefined' && detailMotion ? detailMotion.it.ex.id : null }));
    check(c.open && c.detail && c.id === 'bbbench', `разбор, открытый сразу после закрытия прежнего, остаётся (${JSON.stringify(c)})`);
    await p.evaluate(() => closeMotion());
    await p.close();
  }

  /* ---------- слова на экране тренировки (Галина 9) ----------
     «Классика · подход 1 из 2» → «Подход 1 из 2»; быстрая запись подхода без веса — диктору «12 повторов», без «12 повт..» */
  {
    const p = await open(390, 844);
    await p.evaluate(() => { S.customs = [{ id: 't1', name: 'Проверка', items: [{ id: 'pushup' }, { id: 'plank' }] }]; S.custom = 't1'; ensureCustoms(S); Object.assign(S, { mode: 'custom', goal: 'mass', level: 'mid', format: 'classic' }); LOG.data = {}; regen(); });
    await p.click('#start-workout'); await tick(200);
    const label = await p.evaluate(() => $('#wv-set-label').textContent);
    await p.evaluate(() => { $('#wv-reps').value = '12'; $('#wv-done').click(); }); await tick(1700);
    const next = await p.evaluate(() => $('#wv-next-detail').textContent);
    await p.evaluate(() => $('#wv-quick').click()); await tick(150);
    const said = await p.evaluate(() => $('#wv-say').textContent), btn = await p.evaluate(() => $('#wv-quick').textContent);
    check(/^Подход 1 из \d+$/.test(label) && /^Подход 2 из \d+ · /.test(next) && /^Записан следующий подход: 12 повторов\. Отдых /.test(said) && !/\.\./.test(said) && /12 повт\.$/.test(btn),
      `тренировка: «Подход 1 из N» без «Классика», диктору «12 повторов» без двух точек, на кнопке — «12 повт.» (${JSON.stringify({ label, next, said, btn })})`);
    await p.evaluate(() => closeWorkout());
    await p.close();
  }

  /* ---------- восемь экранов до первого упражнения при шрифте 200 % (Галина 10) ----------
     План Галины Ивановны: дом без снаряжения, «Бережно», 20–30 мин, новичок, колени и поясница, давление. На 4.117.0 при шрифте
     200 % на 412 px первая карточка — на 8-м экране (6735 px). Теперь при крупном тексте «Бережный режим» сначала свёрнут
     (раскрывается касанием, выбор запоминается), «Здоровье» раскрыто */
  {
    const p = await open(412, 839, { isMobile: true, hasTouch: true });
    const setup = () => p.evaluate(() => { firstRunApply({ place: 'home', equip: [], equipFor: 'home', goal: 'gentle', dur: 'short', level: 'beg', protect: ['knees', 'lumbar'], health: ['heart'] }); S.fold = null; ensureFold(S).setup = true; S.fold.load = true; regen(); scrollTo(0, 0); });
    await setup();
    const normal = await p.evaluate(() => ({ gentle: document.querySelector('.gentle-box').open, health: document.querySelector('.health-box').open }));
    await p.addStyleTag({ content: 'html{font-size:200%}' }); await setup(); await tick(150);
    const big = await p.evaluate(() => ({ gentle: document.querySelector('.gentle-box').open, health: document.querySelector('.health-box').open, summary: document.querySelector('.gentle-box summary').textContent, screens: +((document.querySelector('#plan .card').getBoundingClientRect().top + scrollY) / innerHeight).toFixed(1), stored: S.fold.gentle }));
    await p.evaluate(() => { const s = document.querySelector('.gentle-box summary'); s.scrollIntoView({ block: 'center' }); s.click(); }); await tick(150);
    await p.evaluate(() => regen()); await tick(100);
    const reopened = await p.evaluate(() => ({ open: document.querySelector('.gentle-box').open, stored: S.fold.gentle }));
    check(normal.gentle && normal.health && !big.gentle && big.health && big.stored === false && big.screens < 7 && /^Как заниматься бережно и когда остановиться$/.test(big.summary.trim()) && reopened.open && reopened.stored === 'open',
      `шрифт 200 %: «Бережный режим» сначала свёрнут, «Здоровье» раскрыто, первая карточка ближе (было 8 экранов); раскрытый касанием — запоминается (${JSON.stringify({ normal, big, reopened })})`);
    await p.close();
  }

  /* ---------- карточка: значок типа и подпись миниатюры (список слов 4.112: «МНОГО МЫШЦ», «3D-вид · 5 ракурсов») ---------- */
  {
    const p = await open(390, 844);
    const c = await p.evaluate(() => { const t = document.querySelector('#plan .card .c-type'), cs = getComputedStyle(t); return { text: t.textContent, shown: t.innerText, tt: cs.textTransform, v: document.querySelector('#plan .card .illus-v').textContent }; });
    check(['много мышц', 'прицельное'].includes(c.text) && c.shown === c.text && c.tt === 'none' && c.v === 'Крупно, со всех сторон', `карточка: значок «много мышц» обычными буквами, подпись миниатюры «Крупно, со всех сторон» (${JSON.stringify(c)})`);
    await p.close();
  }

  /* ---------- перенос длинных слов в атласе на узком экране (решение по ревью 4.117, часть Б, вопрос 1) ----------
     Плитки в две колонки (обычный шрифт, 320 px): перенос по слогам с дефисом для слов длиннее 12 букв, по языку страницы.
     При шрифте 200 % (витрина в один столбец), в карточках плана и на компьютере — как было: браузер переносит и слова, которые
     поместились бы на следующей строке, а проверка слов a11y-check (п. 9) это запрещает */
  {
    const st = sel => { const e = document.querySelector(sel), c = getComputedStyle(e); return [c.hyphens || c.webkitHyphens, String(c.hyphenateLimitChars).replace(/\s+/g, ' ')]; };
    const p = await open(320, 640, { isMobile: true, hasTouch: true });
    await p.evaluate(() => { openGallery(); }); await tick(200);
    const narrow = await p.evaluate(new Function(`const st = ${st.toString()}; return { lang: document.documentElement.lang, tile: st('#mv-gallery .mv-tname'), sub: st('#mv-gallery .mv-tsub'), card: st('#plan .c-name'), cols: getComputedStyle(document.querySelector('#mv-gallery .mv-ggrid')).gridTemplateColumns.split(' ').length, scroll: document.documentElement.scrollWidth <= innerWidth };`));
    await p.addStyleTag({ content: 'html{font-size:200%}' }); await tick(200);
    const big = await p.evaluate(new Function(`const st = ${st.toString()}; return { tile: st('#mv-gallery .mv-tname'), cols: getComputedStyle(document.querySelector('#mv-gallery .mv-ggrid')).gridTemplateColumns.split(' ').length };`));
    await p.evaluate(() => closeMotion());
    await p.close();
    const d = await open(1280, 800);
    await d.evaluate(() => { openGallery(); }); await tick(200);
    const wide = await d.evaluate(new Function(`const st = ${st.toString()}; return st('#mv-gallery .mv-tname')[0];`));
    await d.close();
    const en = (fs.readFileSync(file.replace(/-ru\.html$/, '-en.html'), 'utf8').match(/<html[^>]*lang="([^"]+)"/) || [])[1];
    check(narrow && narrow.lang === 'ru' && en === 'en' && narrow.cols === 2 && narrow.tile[0] === 'auto' && narrow.tile[1] === '13 4 4' && narrow.sub[0] === 'auto' && narrow.card[0] === 'manual' && narrow.scroll
      && big.cols === 1 && big.tile[0] === 'manual' && wide === 'manual',
      `перенос в атласе: на 320 px в двух колонках — по слогам с дефисом от 13 букв; карточки, шрифт 200 % (один столбец) и компьютер — как было; lang у русской и английской версий (${JSON.stringify({ narrow, big, wide, en })})`);
  }

  /* ---------- «Мышцы по фазам»: точка глубокой части — по участию (ревью 4.117) ----------
     «Камбаловидная мышца · глубже» в подъёме на носки сидя и «Плечевая мышца · глубже» в «молоте» — «Сильное участие», а точка
     была бледной (opacity .3) и читалась как «почти не работает». Глубину говорит слово в названии */
  {
    const p = await open(390, 844);
    for (const [id, deep, near] of [['seatedcalf', 'soleus', 'calves'], ['hammer', 'brachialis', 'biceps']]) {
      await p.evaluate(id => { motionPrefs.muscles = true; openMotionItem(previewItem(id)); document.querySelector('[data-mv-pose="middle"]').click(); }, id);
      await tick(200);
      const r = await p.evaluate(([deep, near]) => {
        const row = k => document.querySelector(`#mv-muscle-list [data-muscle-row="${k}"]`), sw = k => getComputedStyle(row(k).querySelector('.muscle-swatch'));
        return { label: row(deep).innerText.replace(/\s+/g, ' '), level: row(deep).querySelector('.muscle-level').textContent, nearLevel: row(near).querySelector('.muscle-level').textContent,
          op: sw(deep).opacity, color: sw(deep).backgroundColor, nearColor: sw(near).backgroundColor };
      }, [deep, near]);
      check(/глубже/.test(r.label) && r.op === '1' && (r.level !== r.nearLevel || r.color === r.nearColor), `«Мышцы по фазам», ${id}: точка «${r.label}» по участию — без бледности, глубина словом (${JSON.stringify(r)})`);
      await p.evaluate(() => closeMotion());
    }
    await p.close();
  }

  /* ---------- разбор на телефоне: у прилипшей сцены виден нижний край (ревью 4.117) ----------
     «Положение в повторении», уходя под прилипшую сцену, казалось просвечивающим под подсказкой: края у сцены не было */
  {
    const p = await open(390, 844);
    await p.evaluate(() => openMotionItem(previewItem('dbbench')));
    await tick(300);
    const at = async top => { await p.evaluate(top => { const v = $('#motion-view'); v.scrollTop = top; }, top); await tick(200);
      return p.evaluate(() => { const pr = $('#mv-projections'), lab = document.querySelector('.mv-range-label').getBoundingClientRect(), b = pr.getBoundingClientRect();
        return { stuck: pr.classList.contains('stuck'), pos: getComputedStyle(pr).position, shadow: getComputedStyle(pr).boxShadow, under: lab.top < b.bottom }; }); };
    const rest = await at(0);
    /* сначала — сцена прилипла (до этого она едет вместе со страницей), потом подпись — на 12 px под её нижним краем */
    await at(400);
    const down = await p.evaluate(() => { const v = $('#motion-view'), lab = document.querySelector('.mv-range-label'), pr = $('#mv-projections'); return v.scrollTop + lab.getBoundingClientRect().top - pr.getBoundingClientRect().bottom + 12; });
    const under = await at(down);
    /* закрыли прокрученный разбор и открыли снова — край не остаётся от прошлого раза */
    await p.evaluate(() => { closeMotion(); openMotionItem(previewItem('squat')); }); await tick(200);
    const again = await p.evaluate(() => ({ stuck: $('#mv-projections').classList.contains('stuck'), top: $('#motion-view').scrollTop }));
    check(rest.pos === 'sticky' && !rest.stuck && rest.shadow === 'none' && under.stuck && under.under && under.shadow !== 'none' && !again.stuck, `разбор: прилипшая сцена с нижним краем, пока под неё уходит «Положение в повторении»; в начале и после повторного открытия — без края (${JSON.stringify({ rest, under, again })})`);
    await p.evaluate(() => closeMotion());
    await p.close();
  }
}
