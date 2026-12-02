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

  /* ---------- перенос длинных слов на узком экране (решение по ревью 4.117, часть Б, вопрос 1) ----------
     На телефоне — перенос по слогам с дефисом для слов длиннее 12 букв, по языку страницы; на компьютере — как раньше.
     Словарей переносов в безголовом Chromium нет: здесь проверяются правило и язык страницы, сам перенос — на телефоне */
  {
    const p = await open(320, 640, { isMobile: true, hasTouch: true });
    await p.evaluate(() => { openGallery(); });
    await tick(200);
    const narrow = await p.evaluate(() => { const st = e => { const c = getComputedStyle(e); return [c.hyphens || c.webkitHyphens, c.hyphenateLimitChars]; };
      return { lang: document.documentElement.lang, tile: st(document.querySelector('#mv-gallery .mv-tname')), card: st(document.querySelector('#plan .c-name')), logo: st(document.querySelector('.logo')), scroll: document.documentElement.scrollWidth <= innerWidth }; });
    await p.evaluate(() => closeMotion());
    await p.close();
    const d = await open(1280, 800);
    const wide = await d.evaluate(() => { const c = getComputedStyle(document.querySelector('#plan .c-name')); return c.hyphens || c.webkitHyphens; });
    await d.close();
    const en = (fs.readFileSync(file.replace(/-ru\.html$/, '-en.html'), 'utf8').match(/<html[^>]*lang="([^"]+)"/) || [])[1];
    check(narrow.lang === 'ru' && en === 'en' && narrow.tile[0] === 'auto' && narrow.card[0] === 'auto' && String(narrow.tile[1]).replace(/\s+/g, ' ') === '13 4 4' && narrow.logo[0] === 'manual' && narrow.scroll && wide === 'manual',
      `перенос длинных слов: на 320 px — по слогам с дефисом от 13 букв, логотип — нет, на компьютере — нет; lang у русской и английской версий (${JSON.stringify({ narrow, wide, en })})`);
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
    check(rest.pos === 'sticky' && !rest.stuck && rest.shadow === 'none' && under.stuck && under.under && under.shadow !== 'none', `разбор: прилипшая сцена с нижним краем, пока под неё уходит «Положение в повторении»; в начале — без края (${JSON.stringify({ rest, under })})`);
    await p.evaluate(() => closeMotion());
    await p.close();
  }
}
