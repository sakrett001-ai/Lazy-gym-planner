/* Режим тренировки использует тот же журнал, что и карточки плана. */
let workout=null,workoutTimer=0,workoutReturn=null,workoutReplanning=false;
const WORKOUT_STORE='podhod.workout.v3';
/* Экран не гаснет, пока открыт режим тренировки (Screen Wake Lock: Chrome; Safari с 16.4; приложение с экрана «Домой» на
   iPhone — с iOS 18.4). Уходя с экрана, страница теряет блокировку — при возвращении она берётся снова. Без поддержки всё
   работает как раньше: экран гаснет по настройкам телефона. */
const ScreenAwake=(()=>{
  let want=false,lock=null,asking=false;
  const free=l=>{try{const p=l.release();if(p&&p.catch)p.catch(()=>{});}catch(e){}};
  async function take(){
    const wl=typeof navigator!=='undefined'&&navigator.wakeLock;
    if(!want||lock||asking||!wl||typeof wl.request!=='function'||document.visibilityState==='hidden')return;
    asking=true;
    try{const l=await wl.request('screen');if(!want){free(l);return;}lock=l;if(l&&l.addEventListener)l.addEventListener('release',()=>{if(lock===l)lock=null;});}
    catch(e){}finally{asking=false;}
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)take();});
  return{on(){want=true;return take();},off(){want=false;const l=lock;lock=null;if(l)free(l);},state:()=>({want,held:!!lock})};
})();
/* удержания с таймером — упражнения на время, кроме кардио (беговая дорожка, прыжки — не удержание) */
const isHold=ex=>ex.kind==='time'&&ex.g!=='cardio';
/* 4.125 (Михаил Аркадьевич Н9): кардио одним отрезком на время, которое карточка плана пишет в минутах («1 × 10 мин»,
   repsShown), — и на экране тренировки в минутах: задание, подход, «Прошлый раз», поле «Минуты» (можно «12,5» и «12:30»),
   «Далее» на отдыхе. В журнал — секунды, как раньше (13-log.js: readSetInput). Интервалы «30–45 с» — в секундах */
const cardioMin=(it,k=0)=>it.ex.kind==='time'&&it.ex.g==='cardio'&&repsShown(planReps(it.rx,k))!==planReps(it.rx,k);
/* задание подхода словами: «10 мин» у кардио в минутах, иначе — как раньше (дистанция при фунтах — с ярдами) */
const stepDose=(it,k)=>cardioMin(it,k)?repsShown(planReps(it.rx,k)):distDose(planReps(it.rx,k));
/* секунды → «10» или «10:30» (поле и «Прошлый раз»); «10», «12,5», «12:30» → секунды, неверное — null */
function minText(sec){const v=Math.round(Number(sec));if(!(v>0))return '';const m=Math.floor(v/60),r=v%60;return r?`${m}:${String(r).padStart(2,'0')}`:String(m);}
function minSec(t){const v=String(t).trim().replace(',','.');let m=/^(\d+):([0-5]\d)$/.exec(v);if(m)return +m[1]*60+ +m[2];return /^\d+(\.\d+)?$/.test(v)?Math.round(parseFloat(v)*60):null;}
/* Подпись подхода. «Классика» перед номером ничего не говорит (4.118, Галина 9: «Классика · подход 1 из 2»): у обычных подходов —
   «Подход 1 из 2»; у суперсета, круговой и статодинамики — их слова, как раньше. Слово формата хранится и в начатой тренировке
   (на языке, где её начали), поэтому — регулярным выражением на обоих языках */
const CLASSIC_PHASE=/^(?:Классика|Straight sets)$/;
function setLabel(s){return s.phase&&!CLASSIC_PHASE.test(s.phase)?`${s.phase} · подход ${s.k+1} из ${s.n}`:`Подход ${s.k+1} из ${s.n}`;}
function workoutQueue(p){
  const q=[];
  for(const b of p.blocks){
    if(b.kind==='list')for(const it of b.items)for(let k=0;k<it.rx.sets;k++)q.push({it,k,n:it.rx.sets,rest:restAfter(it.rx,k),phase:it.rx.static?`Статодинамика · серия ${Math.floor(k/3)+1} из ${it.rx.series}`:'Классика'});
    if(b.kind==='pair')for(let k=0;k<Math.max(b.sets,...b.items.map(it=>it.rx.sets));k++){
      const active=b.items.filter(it=>k<it.rx.sets);active.forEach((it,j)=>q.push({it,k,n:it.rx.sets,rest:j===active.length-1?b.rest:0,phase:`Суперсет ${b.letter} · круг ${k+1}`}));
    }
    if(b.kind==='circuit'){
      const rounds=Math.max(b.rounds,...b.items.map(it=>it.rounds||b.rounds));
      for(let k=0;k<rounds;k++){const active=b.items.filter(it=>k<(it.rounds||b.rounds));active.forEach((it,j)=>q.push({it,k,n:it.rounds||b.rounds,rest:j===active.length-1?b.roundRest:b.rest,phase:`Круг ${k+1} из ${rounds}`}));}
    }
  }
  return q;
}
/* план тренировки без даты: день — отдельно (workout.days), чтобы тренировку можно было продолжить и на следующий день
   (14a-workout-flow.js) */
function workoutStamp(q){return JSON.stringify([S.mode,S.day,S.week,S.format,S.goal,q.map(x=>[x.it.ex.id,x.k,x.n,x.rest,x.it.rx.reps])]);}
/* дни журнала этой тренировки и сегодняшний */
function workoutDays(){return wkDaysWith(workout?.days||[],todayKey());}
/* записанный подход: в любом дне тренировки (вчерашние подходы продолженной тренировки — сделаны) */
function workoutValue(step){return wkSet(LOG.data,step.it.ex.id,step.k,workoutDays());}
/* запись дня, где лежит подход (правка вчерашнего подхода — во вчерашней записи), или сегодняшняя для нового */
function workoutSession(step,create){return wkSession(LOG.data,step.it.ex.id,step.k,workoutDays())||todaySession(step.it.ex.id,!!create);}
/* подходы упражнения во всех днях тренировки по номерам (сегодняшние — поверх вчерашних): как запись дня в карточке */
/* it — в выбранной единице (hereSet, 13-log.js: подход, вписанный вчера в фунтах, сегодня в килограммах — шагом снаряда) */
function workoutSetsOf(id,it){const days=workoutDays(),out=[];for(let i=days.length-1;i>=0;i--){const x=(LOG.data[id]||[]).find(v=>v.d===days[i]);if(x)x.s.forEach((v,k)=>{if(v&&!out[k])out[k]=it?hereSet(v,x.u,it):v;});}return out;}
function workoutFirstOpen(q,after=-1){return wkFirstOpen(q,after,workoutValue,workout?.skipped);}
function workoutCount(){return workout?wkCount(workout.queue,workoutValue,workout,(id,k)=>wkSet(LOG.data,id,k,workoutDays())):{done:0,total:0};}
function workoutDraftKey(step){return step.it.ex.id+':'+step.k;}
/* время на экране тренировки, мс (до этого открытия и с момента открытия) */
function workoutSpent(now=Date.now()){return workout.spent+(workout.openAt?Math.max(0,now-workout.openAt):0);}
/* 4.120 (Артём 3, 4; Руслан 6): время тренировки на итоге и на картинке итога — от начала до конца. Было время открытого экрана
   тренировки: «8 минут» за 40 минут с выходом к плану, а на экране итога минуты шли и после конца (1 → 6 → 26). Начало —
   первое открытие этой тренировки (started), конец — первый показ итога (endAt); dur — длительность, мс, после конца не растёт.
   Тренировка шла в разные дни или дольше 4 часов (открыли утром, закончили вечером) — время на экране тренировки, как раньше:
   «сутки» и «9 часов» — не время тренировки. Записали новый подход после итога — тренировка продолжилась, конец посчитается
   снова (commitWorkout) */
const WK_DUR_MAX=4*3600e3;
function workoutDuration(now){
  const wall=now-workout.started,spent=workoutSpent(now);
  return workout.days.length===1&&Number.isFinite(workout.started)&&wall>=0&&wall<=WK_DUR_MAX?Math.max(wall,spent):spent;
}
/* минуты на экране тренировки: идущей — время на экране, законченной — её длительность */
function workoutMinutes(now=Date.now()){return workout.ended&&Number.isFinite(workout.dur)?Math.floor(workout.dur/60000):wkMinutes(workout.spent,workout.openAt,now);}
function saveWorkout(){
  if(!workout)return;
  const now=Date.now(),c=workoutCount();workout.savedAt=now;
  Keep.set(WORKOUT_STORE,JSON.stringify({savedAt:now,stamp:workout.stamp,day:workout.days[0],days:workout.days,index:workout.index,started:workout.started,spent:workoutSpent(now),restUntil:workout.restUntil,restTotal:workout.restTotal,restFrom:workout.restFrom,restPaused:workout.restPaused,next:workout.next,last:workout.last,drafts:workout.drafts,du:workout.du,endAt:workout.endAt,dur:workout.dur,skipped:workout.skipped,later:workout.later,gone:workout.gone,ended:workout.ended,done:c.done,total:c.total,snap:workoutSnap(workout.queue)}));
}
function workoutLoad(){let o=null;try{o=JSON.parse(localStorage.getItem(WORKOUT_STORE)||'null');}catch(e){}return wkNormalize(o,Date.now(),todayKey());}
/* план: «Начать тренировку →», «Продолжить тренировку →» со сделанным или вопрос о тренировке прошлого дня */
function workoutPlanState(){
  if(!plan?.items?.length)return{kind:'start'};
  const saved=workoutLoad(),q=workoutQueueNow(saved);
  const w=wkPlanState(saved,{today:todayKey(),queue:q,data:LOG.data});
  /* тренировка продолжается по своему списку, а карточки показывают уже новый план (решение владельца по 4.107, вопрос 7) */
  if(w.kind==='continue'&&workoutStamp(q)!==workoutStamp(workoutQueue(plan)||[]))w.own=true;
  /* 4.114 (Ксения 2): начатая сегодня тренировка по нынешнему плану не продолжается (формат, которого больше нет, —
     «Бережно · статодинамика» из 4.105, или план собран иначе), а её подходы в журнале — сказать честно, а не молча
     показать «Начать тренировку» */
  if(w.kind==='start'&&saved&&!saved.ended&&saved.days[saved.days.length-1]===todayKey()&&saved.done>0&&saved.done<(saved.total||Infinity))
    return{kind:'lost',done:saved.done,total:saved.total,fmt:workoutSavedStatic(saved)};
  /* сегодня тренировка по этому плану сделана целиком — кнопка не зовёт «Начать тренировку» (4.114, Галина 13): она
     открывает итог, где можно посмотреть и исправить записи */
  if(w.kind==='start'&&saved&&saved.ended&&saved.days[saved.days.length-1]===todayKey()){
    const days=wkDaysWith(saved.days,todayKey()),c=wkCount(q,s=>wkSet(LOG.data,s.it.ex.id,s.k,days),saved,(id,k)=>wkSet(LOG.data,id,k,days));
    if(c.total>0&&c.done>=c.total)return{kind:'done',...c};
    /* 4.122 (владелец, п. 3): закончена раньше — «Тренировка завершена ✓ · 7 из 10 подходов», кнопка открывает её итог */
    if(c.done>0)return{kind:'done',part:true,...c};
  }
  /* 4.122 (владелец, п. 2): тренировку не открывали, а подходы записаны в карточках плана — она идёт: «Продолжить тренировку →
     3 из 10» (или «сделана», если записано всё) */
  if(w.kind==='start'){const po=wkPlanOnly(q,LOG.data,todayKey());if(po)return po;}
  return w;
}
/* сохранённая тренировка шла статодинамикой: в её списке (4.107+) или в отметке плана прежних версий */
function workoutSavedStatic(o){
  if(o.snap)return o.snap.items.some(it=>it.rx&&it.rx.static);
  try{const a=JSON.parse(o.stamp);return Array.isArray(a)&&a[3]==='static';}catch(e){return false;}
}
function yesterdayKey(){const d=new Date();d.setDate(d.getDate()-1);return dayKey(d);}
const doneOfText=(n,total)=>`${n} ${'из'} ${total} ${plural(total,'подхода','подходов','подходов')}`;
/* 4.123 (Тимур 2): подпись — одной строкой при 360–390 px, «→» и «✓» неразрывно со словом (при шрифте 200 % строка может
   перенестись, но стрелка одна на строке не остаётся); число подходов — второй строкой мелко (49-ui-4123b.css). Было:
   «Сегодня тренировка сделана ✓ · итог и записи →» и «Продолжить тренировку →» — в две строки, стрелка одна на второй */
function workoutStartHtml(w=workoutPlanState()){
  const t=s=>`<span class="wip-t">${s}</span>`;
  /* 4.126 (Вера Н1): в программе на неделю кнопка называет день — «Начать: Ср — Всё тело Б» (11n-week-days.js) */
  const day=w.kind==='start'&&typeof weekStartLabel==='function'?weekStartLabel():null;
  if(day)return t(`${day}&nbsp;→`);
  return w.kind==='continue'?`${t(`${'Продолжить тренировку'}&nbsp;→`)}<small class="wip-n">${doneOfText(w.done,w.total)}</small>`
    :w.kind==='done'&&w.part?`${t(`${'Тренировка завершена'}&nbsp;✓ · ${'итог'}&nbsp;→`)}<small class="wip-n">${doneOfText(w.done,w.total)}</small>`
    :w.kind==='done'?t(`${'Тренировка сделана'}&nbsp;✓ · ${'итог'}&nbsp;→`):t(`${'Начать тренировку'}&nbsp;→`);
}
/* 4.122 (владелец, п. 3): тренировка идёт — под кнопкой тихая строка «Завершить тренировку»; касание — переспрос «Сделано 3 из 10.
   Завершить тренировку?» с «Завершить» и «Отмена» (новая кнопка — потому что закончить раньше, чем сделаны все подходы,
   раньше было нельзя: итог появлялся только при 100 %) */
function workoutEndPlanHtml(w=workoutPlanState(),ask=false){
  if(w.kind!=='continue')return '';
  return `<div class="wip-end" id="wip-end">${ask?`<div class="wv-ask" role="group" aria-labelledby="wip-end-t"><p class="wv-ask-t" id="wip-end-t">${esc(workoutEndAsk(w.done,w.total))}</p><div class="wv-ask-b"><button type="button" class="wv-ask-yes" data-wip="endyes">${'Завершить'}</button><button type="button" class="wv-ask-fix" data-wip="endno">${'Отмена'}</button></div></div>`
    :`<button type="button" class="link" data-wip="endask">${'Завершить тренировку'}</button>`}</div>`;
}
const workoutEndAsk=(done,total)=>'Сделано {n} из {m}. Завершить тренировку?'.replace('{n}',done).replace('{m}',total);
/* вопрос в плане: тренировка прошлого дня не закончена — её подходы уже в журнале */
function workoutAskHtml(w=workoutPlanState()){
  /* 4.126 (Вера Н2): после «Другой вариант» — честно («её упражнений в нём нет» было неправдой, когда часть упражнений осталась)
     и с «Вернуть»: прежний вариант возвращает и начатую тренировку (12c-swap.js: rerollBack, переживает перезагрузку) */
  const back=w.kind==='lost'&&!w.fmt&&typeof rerollHist==='function'&&rerollHist().length>0;
  if(w.kind==='lost')return `<section class="wip-ask" id="wip-ask" aria-labelledby="wip-ask-h"><h2 id="wip-ask-h">${'Начатая тренировка не продолжится'}</h2><p>${w.fmt?'Она шла в формате «Статодинамика», а в бережном режиме его больше нет.':back?'Собран другой вариант — по нему её не продолжить.':'План с тех пор собран иначе — по нему её не продолжить.'} ${doneOfText(w.done,w.total)} ${back?'— они уже в журнале. «Вернуть» вернёт прежний вариант, и её можно будет продолжить.':'— они уже в журнале. «Начать тренировку» начнёт новую по плану ниже.'}</p>`
    +`<div class="wip-ask-b">${back?`<button type="button" class="btn" data-reroll-undo="1">${'Вернуть'}</button>`:''}<button type="button" class="btn btn-2" data-wip="ok">${'Понятно'}</button></div></section>`;
  if(w.kind!=='ask')return '';
  const y=yesterdayKey()===w.day,when=y?'Вчерашняя тренировка не закончена':`${'Тренировка'} ${fmtDay(w.day,true)} ${'не закончена'}`;
  return `<section class="wip-ask" id="wip-ask" aria-labelledby="wip-ask-h"><h2 id="wip-ask-h">${when}</h2><p>${doneOfText(w.done,w.total)} ${'— они уже в журнале.'}${w.can?'':` ${'В нынешнем плане этих упражнений нет — продолжить её здесь нельзя.'}`}</p>`
    +`<div class="wip-ask-b">${w.can?`<button type="button" class="btn" data-wip="go">${y?'Продолжить вчерашнюю':'Продолжить её'}</button>`:''}<button type="button" class="btn btn-2" data-wip="end">${'Закончить её'}</button></div></section>`;
}
/* после выхода из тренировки и ответа на вопрос: кнопка и вопрос в плане — без пересборки плана (фокус и прокрутка на месте) */
function paintStartButtons(){
  const w=workoutPlanState(),b=$('#start-workout');if(!b)return;
  const html=workoutStartHtml(w);if(b.innerHTML!==html)b.innerHTML=html;
  const ask=$('#wip-ask'),want=workoutAskHtml(w);
  if(ask&&!want)ask.remove();else if(!ask&&want)b.closest('.p-btns')?.insertAdjacentHTML('beforebegin',want);
  /* «Завершить тренировку» под кнопкой — пока тренировка идёт; открытый переспрос остаётся открытым (числа — новые) */
  const end=$('#wip-end'),endWant=workoutEndPlanHtml(w,!!end?.querySelector('.wv-ask'));
  if(end&&!endWant)end.remove();else if(end&&end.outerHTML!==endWant)end.outerHTML=endWant;else if(!end&&endWant)b.closest('.p-btns')?.insertAdjacentHTML('afterend',endWant);
  /* 4.126: строка над кнопкой и вид кнопки — по новому состоянию (тренировка закончена — «Следующая — …») */
  if(typeof weekLine==='function'&&!(typeof medHold==='function'&&medHold())){
    const L=weekLine(w),line=$('#wk-line'),calm=!!(L&&L.calm&&w.kind==='start');
    if(line&&!L)line.remove();else if(line&&line.outerHTML!==L.html)line.outerHTML=L.html;else if(!line&&L)b.closest('.p-btns')?.insertAdjacentHTML('beforebegin',L.html);
    b.classList.toggle('wk-calm',calm);
    const d=(b.getAttribute('aria-describedby')||'').split(' ').filter(x=>x&&x!=='wk-line').concat(calm?['wk-line']:[]).join(' ');
    if(d)b.setAttribute('aria-describedby',d);else b.removeAttribute('aria-describedby');
  }
  if(typeof rerollAskPaint==='function')rerollAskPaint(w);
  /* первая запись в журнале — строка «Это тренировка на один день» над планом больше не нужна (11n-week-days.js: weekOfferHtml) */
  if($('#wk-offer')&&typeof weekOfferHtml==='function'&&!weekOfferHtml())$('#wk-offer').remove();
}
/* «Закончить её»: тренировка прошлого дня закрыта, её подходы остаются в журнале */
function workoutEndSaved(){
  const o=workoutLoad();if(!o)return;o.ended=true;
  Keep.set(WORKOUT_STORE,JSON.stringify(o));
}
/* введённое в полях подхода: общее (kg, reps) и по сторонам (kl, rl — левая, kr, rr — правая) */
function workoutInputs(){return{kg:$('#wv-kg').value,reps:$('#wv-reps').value,kl:$('#wv-kg-l').value,rl:$('#wv-reps-l').value,kr:$('#wv-kg-r').value,rr:$('#wv-reps-r').value};}
/* 4.122 (владелец, п. 1: «заполнил весами план, нажал «Начать тренировку» — все проставленные веса пропали»). Черновик подхода —
   только то, что человек вписал сам (поле за полем), а не всё, что стояло в полях: уходя с подхода или закрывая экран, его
   поля раньше записывались целиком, и подставленный вес оставался «вписанным» — вес, поправленный потом в своём плане, на экран
   тренировки уже не попадал. Теперь поле попадает в черновик при вводе (или из таблицы карточки — workoutCardIn), уходя —
   обновляются только такие поля; остальное подставляется заново по плану, журналу и подсказке (workoutDefaults) */
const WV_FIELD={'wv-kg':'kg','wv-reps':'reps','wv-kg-l':'kl','wv-reps-l':'rl','wv-kg-r':'kr','wv-reps-r':'rr'};
function workoutCapture(){
  if(!workout||$('#wv-active').hidden)return;
  const step=workout.queue[workout.index];if(!step)return;
  const d=workout.drafts[workoutDraftKey(step)];if(!d||typeof d!=='object')return;
  const now=workoutInputs();for(const f of Object.keys(d))if(f in now)d[f]=now[f];saveWorkout();
}
/* поле таблицы карточки → поле черновика: вес и повторы, у «Л/П отдельно» — по сторонам */
const cardDraftField=inp=>inp.dataset.side?(inp.dataset.f==='kg'?'k':'r')+inp.dataset.side:inp.dataset.f==='kg'?'kg':'reps';
/* вписанное, но не отмеченное в таблицах карточек плана — черновиком в поля экрана тренировки. Вписанное в карточке — последнее,
   что человек видел перед «Начать тренировку», поэтому главнее черновика; пустое поле карточки черновик не стирает */
function workoutCardIn(){
  for(const box of document.querySelectorAll('.c-log[data-log]')){
    const id=box.dataset.log;
    for(const row of box.querySelectorAll('.lt-r:not(.done)')){
      const k=+row.dataset.k,step=workout.queue.find(s=>s.it.ex.id===id&&s.k===k);if(!step||workoutValue(step))continue;
      for(const inp of row.querySelectorAll('.lt-in')){
        const v=inp.value.trim();if(!v)continue;
        const key=workoutDraftKey(step);(workout.drafts[key]&&typeof workout.drafts[key]==='object'?workout.drafts[key]:(workout.drafts[key]={}))[cardDraftField(inp)]=v;
      }
    }
  }
}
/* и обратно: вернулись к плану — вписанное на экране тренировки и не записанное стоит в таблицах карточек (как и вписанное там
   до тренировки); записанное — отмеченными строками, как раньше */
function workoutCardOut(){
  if(!workout)return;
  const boxes=new Set();
  for(const [key,d] of Object.entries(workout.drafts)){
    if(!d||typeof d!=='object')continue;
    const i=key.lastIndexOf(':'),id=key.slice(0,i),box=[...document.querySelectorAll('.c-log[data-log]')].find(b=>b.dataset.log===id);
    const row=box&&box.querySelector(`.lt-r[data-k="${Number(key.slice(i+1))}"]`);if(!row||row.classList.contains('done'))continue;
    for(const inp of row.querySelectorAll('.lt-in')){const f=cardDraftField(inp);if(typeof d[f]==='string'&&inp.value!==d[f]){inp.value=d[f];boxes.add(box);}}
  }
  for(const box of boxes){carryKgBox(box);const kg=box.querySelector('.lt-in[data-f="kg"]');if(kg)updatePairTotal(kg);}
}
/* вес упражнения в своём плане поправили — вписанный раньше вес его подходов (черновик) уступает новому весу плана: последним
   вписан он (11d-custom.js) */
function workoutPlanKgSet(id){
  const drop=drafts=>{let n=0;for(const [key,d] of Object.entries(drafts||{}))if(key.slice(0,key.lastIndexOf(':'))===id&&d&&typeof d==='object')for(const f of ['kg','kl','kr'])if(f in d){delete d[f];n++;}return n;};
  if(workout&&$('#workout-view')?.open){drop(workout.drafts);return;}
  let o=null;try{o=JSON.parse(Keep.get(WORKOUT_STORE)||'null');}catch(e){}
  if(o&&typeof o==='object'&&o.drafts&&drop(o.drafts))Keep.set(WORKOUT_STORE,JSON.stringify(o));
  if(workout)drop(workout.drafts);
}
/* 4.122 (п. 2): последним записали подход в карточке плана (planTick — tickSet, 13-log.js) — уже после того, как экран тренировки
   закрыли, или его не открывали: вход к следующему несделанному после него; отдых, который идёт внизу плана (T, 12-motion-player.js),
   продолжается на экране тренировки — с тем же концом и сигналом, «Далее» — этот подход */
function workoutFromPlan(old,now){
  const t=typeof planTick==='object'&&planTick;if(!t||!(t.at>(Number(old&&old.savedAt)||0)))return;
  const q=workout.queue,last=q.findIndex(s=>s.it.ex.id===t.id&&s.k===t.k);if(last<0||!workoutValue(q[last]))return;
  const next=workoutFirstOpen(q,last);if(next<0)return;
  Object.assign(workout,{index:next,last,restUntil:0,restTotal:0,restFrom:0,restPaused:0,next:-1});
  if(typeof T==='object'&&$('#timer')&&!$('#timer').hidden&&T.end>now)Object.assign(workout,{next,restUntil:T.end,restTotal:T.total,restFrom:T.from});
}
/* 4.120 (Майк 4: два подхода по 105 кг, переключил на фунты — в поле 105 фунтов вместо 230). Черновики полей (введённое, но
   не записанное — workoutCapture) — в единице du; единицу меняют, пока тренировка закрыта (переключатель — в параметрах
   плана), и при следующем открытии числа веса в черновиках пересчитываются к шагу снаряда в новой единице (hereKg, 13-log.js:
   105 кг → 230 фунтов), дистанция — в ярды или метры. Черновики прежних версий (без du) — как есть */
function workoutDraftUnits(du){
  const u=wu();workout.du=u;if(!du||du===u)return;
  const itOf=key=>{const id=key.slice(0,key.lastIndexOf(':')),s=workout.queue.find(x=>x.it.ex.id===id);return s?s.it:EXI[id]?{ex:EXI[id]}:null;};
  for(const [key,d] of Object.entries(workout.drafts)){
    const it=itOf(key);if(!it||!d||typeof d!=='object')continue;
    const kg=t=>{const n=strictNum(t);return n>0?fmtKg(hereKg(du==='lb'?Math.round(n*LB_KG*1e5)/1e5:n,du,it)):t;};
    const dist=t=>{const n=strictNum(t);return n>0&&isDist(it.ex)?fmtU1(u==='lb'?n/YD_M:n*YD_M):t;};
    workout.drafts[key]={...d,kg:kg(d.kg),kl:kg(d.kl),kr:kg(d.kr),reps:dist(d.reps),rl:dist(d.rl),rr:dist(d.rr)};
  }
}
/* opts.cont — «Продолжить вчерашнюю» в вопросе плана: тренировка прошлого дня продолжается, новые подходы — сегодняшним днём */
function startWorkout(id,opts={}){
  if(!plan?.items?.length)return;
  /* боль в груди, обмороки: до подтверждения «Врач разрешил» тренировка не открывается (11l-health.js: medHold) */
  if(typeof medHold==='function'&&medHold()){medHoldStop();return;}
  workoutReturn=document.activeElement;
  /* начатая тренировка идёт по своему списку упражнений, даже если план с тех пор собрался иначе (новая версия приложения):
     workoutQueueNow, 18a-data-keep.js (Ксения 12) */
  const old=workoutLoad(),queue=workoutQueueNow(old,{cont:!!opts.cont}),stamp=workoutStamp(queue),today=todayKey(),now=Date.now();
  const oldDays=old?wkDaysWith(old.days,today):[today],done=old?wkCount(queue,s=>wkSet(LOG.data,s.it.ex.id,s.k,oldDays),old).done:0;
  /* 4.122 (владелец, п. 3): тренировка сегодня закончена — в том числе раньше, чем сделано всё, — кнопка плана открывает её итог
     с тем же временем, пропущенным и заменённым (раньше — только когда сделаны все подходы; иначе начиналась новая). Записали
     подход после итога — тренировка снова идёт (commitWorkout) */
  const view=!id&&!opts.cont&&!!old&&old.ended&&old.days[old.days.length-1]===today&&done>0;
  const how=wkResume(old,{today,stamp,cont:!!opts.cont,done}),keep=how!=='new'||view,same=how==='same'&&old.stamp===stamp;
  workout={queue,stamp,index:0,days:keep?oldDays:[today],started:keep&&Number.isFinite(old.started)?old.started:now,spent:keep?old.spent:0,openAt:now,
    drafts:keep&&old.drafts&&typeof old.drafts==='object'?old.drafts:{},skipped:keep?old.skipped:[],later:keep&&Array.isArray(old.later)?old.later.filter(x=>typeof x==='string'):[],gone:keep?old.gone:[],ended:view,
    restUntil:0,restTotal:0,restFrom:0,restPaused:0,next:-1,last:-1,motion:null,hold:null,restOver:null,sideNote:'',skipUndo:null,opening:true};
  workoutDraftUnits(keep?old.du:null);
  const first=workoutFirstOpen(queue);
  /* «Сегодня тренировка сделана ✓ · итог и записи»: итог — с её временем (4.120, Артём 4: картинка была без времени) */
  if(view&&Number.isFinite(old.dur)){workout.dur=old.dur;workout.endAt=Number(old.endAt)||0;}
  /* 4.122 (п. 2): подходы записаны в карточках плана, а тренировку не открывали — начало тренировки — когда начато первое из
     этих упражнений сегодня (session.at), а не когда открыли экран */
  if(!keep){const ats=queue.map(s=>(LOG.data[s.it.ex.id]||[]).find(x=>x.d===today&&x.s.some(Boolean))).filter(x=>x&&Number.isFinite(x.at)&&x.at<=now).map(x=>x.at);if(ats.length)workout.started=Math.min(...ats);}
  if(same){workout.index=Math.max(0,Math.min(queue.length-1,Math.trunc(old.index)||0));workout.restUntil=Number(old.restUntil)||0;workout.restTotal=Number(old.restTotal)||0;workout.restFrom=Number(old.restFrom)||0;workout.restPaused=old.restPaused;workout.next=Number.isInteger(old.next)?old.next:-1;workout.last=Number.isInteger(old.last)?old.last:-1;}
  /* 4.122 (п. 2): «Продолжить тренировку» — в текущее упражнение, а не в первое (wkCurrent, 14a-workout-flow.js) */
  else workout.index=Math.max(0,first<0?first:wkCurrent(queue,LOG.data,workoutDays(),workoutValue,workout.skipped).index);
  /* «Далее» отдыха записан в карточке плана, пока тренировка была закрыта, — «Далее» — следующий несделанный */
  if(same&&workout.restUntil&&workout.next>=0&&workout.queue[workout.next]&&workoutValue(queue[workout.next])){const n=workoutFirstOpen(queue,workout.next);if(n>=0)workout.next=n;else{workout.restUntil=0;workout.next=-1;}}
  /* открыли снова на уже записанном подходе (исправляли запись, Руслан 1) — «Продолжить тренировку» ведёт к следующему
     несделанному; отдых, который шёл, — как был */
  if(same&&!(workout.restUntil&&workout.next>=0)&&first>=0&&workoutValue(queue[workout.index]))workout.index=Math.max(0,workoutFirstOpen(queue,workout.index));
  /* 4.122 (п. 2): после экрана тренировки последним записали подход в карточке плана — входим к следующему после него, и отдых,
     который идёт внизу плана, продолжается на экране тренировки (с тем же концом и сигналом) */
  if(!id&&!view&&first>=0)workoutFromPlan(old,now);
  if(id){const i=queue.findIndex(x=>x.it.ex.id===id&&!workoutValue(x));workout.index=i>=0?i:Math.max(0,queue.findIndex(x=>x.it.ex.id===id));workout.restUntil=0;workout.restPaused=0;}
  /* 4.122 (владелец, п. 1): вписанное в поля записи подходов в карточках плана — в полях экрана тренировки */
  workoutCardIn();
  /* каждое открытие тренировки — новая попытка показать кости и мышцы (и загрузить их, если прошлая не удалась) */
  workoutFigure.slow=false;workoutFigure.failed=false;workoutFigure.pace.reset();
  const d=$('#workout-view');if(!d.open)d.showModal();document.documentElement.classList.add('workout-open');stopRest();ScreenAwake.on();
  /* системная «Назад» закрывает тренировку, а не приложение (12d-back.js) */
  OverlayBack.open('workout',()=>closeWorkout(true));
  Heart.open(); /* пульсометр: 14b-heart.js */
  /* 4.126 (Руслан Н9): свой план — его название (при нескольких своих планах видно, какой идёт; цель и формат — в его параметрах) */
  $('#wv-context').textContent=S.mode==='program'?`${WD_FULL[prog.days[S.day].wd]} · ${prog.days[S.day].name}`:S.mode==='custom'&&typeof customOf==='function'&&customOf()?.name?customOf().name:`${GOALS[S.goal].name} · ${FORMATS[S.format].name}`;
  workoutOptions();
  if((first<0||view||opts.end)&&!id)workoutFinish();
  else if(workout.restUntil&&workout.next>=0&&workout.next<queue.length){RestAlarm.unlock();if(!workout.restPaused)RestAlarm.arm(workout.restUntil,{from:workout.restFrom||undefined});workoutShowRest();}
  else workoutShow(workout.index);
  clearInterval(workoutTimer);workoutTimer=setInterval(workoutTick,250);workoutTick();saveWorkout();workoutOpenSay(keep);scheduleMotionLoop();
}
/* 4.118 (Галина 7): открыли тренировку — фокус не на «К плану», а там, где дело: на названии упражнения (на отдыхе — «Перейти
   к подходу», на итоге — «Тренировка завершена», их ставят workoutShowRest и workoutFinish); диктору — что началось и задание
   первого подхода. Раньше первым звучало «Запись появится в общем журнале», а задание — только после «Перейти к подходу» */
/* 4.120 (Галина Ивановна 5): «Продолжить тренировку», когда отдых давно кончился, — две фразы: «Можно продолжать» (смена фазы
   отдыха, paintRestPhase) и «…Отдых. Далее: …». Пока окно открывается (workout.opening), смена фазы молчит, а здесь — одна
   фраза: отдых кончился — «Отдых окончен, можно продолжать. Далее: …», идёт — «Отдых. Далее: …» */
function workoutOpenSay(cont){
  workout.opening=false;
  const lead=cont?'Тренировка продолжается.':'Тренировка началась.';
  if(!$('#wv-active').hidden){const s=workout.queue[workout.index];workoutToTitle();wvSay(`${lead} ${stepSay(s)}. ${'Задание:'} ${$('#wv-target').textContent}.`);}
  else if(!$('#wv-rest').hidden&&workout.queue[workout.next])wvSay(`${lead} ${workout.restOver?'Отдых окончен, можно продолжать. Далее:':'Отдых. Далее:'} ${stepSay(workout.queue[workout.next])}.`);
}
/* список упражнений в выборе: пропущенные — с пометкой */
function workoutOptions(){
  const its=[...new Map(workout.queue.map(x=>[x.it.ex.id,x.it])).values()],skip=new Set(workout.skipped);
  $('#wv-exercise').innerHTML=its.map(it=>`<option value="${it.ex.id}">${esc(it.label+'. '+it.name)}${skip.has(it.ex.id)?' · '+'пропущено':''}</option>`).join('');
}
/* fromBack — закрыто системной «Назад»: запись истории уже снята */
function closeWorkout(fromBack){
  if(!workout)return;holdStop();workoutCapture();if(workout.openAt){workout.spent=workoutSpent();workout.openAt=0;}saveWorkout();disposeMotion(workout.motion);clearInterval(workoutTimer);workoutTimer=0;ScreenAwake.off();
  Heart.close();
  const d=$('#workout-view');if(d.open)d.close();document.documentElement.classList.remove('workout-open');d.classList.remove('rest-over');workout.restOver=null;
  if(fromBack!==true)OverlayBack.closed('workout');
  /* кнопка, с которой открыли, могла пересобраться вместе с планом (замена в тренировке) — тогда фокус на «Продолжить тренировку» */
  /* «Больно» посреди тренировки — теперь вне подбора: план пересобирается без этих упражнений */
  if(painFlush())renderPlan();
  logRefresh(null);workoutCardOut();paintStartButtons();if(typeof installPaint==='function')installPaint(); /* подсказка «Установить» — после тренировки */
  (workoutReturn?.isConnected?workoutReturn:$('#start-workout'))?.focus();workoutReturn=null;
  /* вид фигуры мог смениться на экране тренировки — карточки плана берут его же */
  if(figs.some(F=>F.card))applyCardsView();
}
/* ---------- диктор (Галина 1, 2, 17) ----------
   Объявления экрана тренировки — в одной живой области внутри окна (#wv-say): то, что вне модального окна, диктору
   недоступно, а область, скрытая вместе с экраном отдыха, молчит. Текст ставится с короткой задержкой после очистки: одинаковая
   фраза подряд («Подход записан…») тоже звучит. Настоящий звук — дело диктора; здесь только слова. */
let wvSayT=0;
function wvSay(text){const el=$('#wv-say');if(!el)return;clearTimeout(wvSayT);el.textContent='';wvSayT=setTimeout(()=>{el.textContent=text;},60);}
/* Строка под «Подход выполнен» — что записано или изменено. С 4.118 (Галина 7, 8) она не живая область: одно и то же звучало
   дважды («Изменения сохранены» строкой и в #wv-say, «Записано: …» и «Подход записан…»), а подсказка «Запись появится в общем
   журнале» — первой фразой каждой тренировки. say — объявить строку через #wv-say (там, где своего объявления нет) */
function wvStatus(text,say){$('#wv-save-status').textContent=text;if(say)wvSay(text);}
/* имя окна — заголовок того, что на экране: подход, отдых или итог (Галина 7: на «Тренировка завершена» окно называлось по
   последнему упражнению) */
/* стрелки «←» и «→»: фокус остаётся на стрелке, а экран сменился — диктору, какой это подход и записан ли он (раньше об этом
   говорила живая строка «Этот подход уже записан.») */
function workoutMovedSay(){const s=workout&&workout.queue[workout.index];if(!s||$('#wv-active').hidden)return;wvSay(`${stepSay(s)}. ${workoutValue(s)?'Этот подход уже записан.':`${'Задание:'} ${$('#wv-target').textContent}.`}`);}
function wvName(id){const d=$('#workout-view');if(d&&d.getAttribute('aria-labelledby')!==id)d.setAttribute('aria-labelledby',id);}
const stepSay=s=>`${s.it.name}, ${'подход'} ${s.k+1} ${'из'} ${s.n}`;
/* перешли к подходу (после отдыха, с экрана итога): экран — с начала, фокус — на название упражнения, диктору — «Следующее: …»
   и задание. stay — подход без отдыха (первое упражнение суперсета): экран и фокус остаются у полей (название следующего
   упражнения — прямо над ними), диктору — «Подход записан. Следующее: …» */
function workoutAnnounceStep(stay,lead=''){
  if(!workout||$('#wv-active').hidden)return;
  const s=workout.queue[workout.index];
  if(!stay)workoutToTitle();
  wvSay(`${lead}${stay?'Подход записан'+'. ':''}${'Следующее:'} ${stepSay(s)}. ${'Задание:'} ${$('#wv-target').textContent}.`);
}
/* экран подхода — с начала (фигура над полями), фокус — на названии. Название за нижним краем (крупный шрифт, Галина 2:
   две прокрутки на каждом подходе, а фокус — на невидимом) — экран открывается от строки «подход N из M» над названием */
/* 4.126: снизу экран закрывают поля и «Подход выполнен», прилипшие к низу (workoutFit), — название должно быть видно над ними;
   у удержания экран открывается от строки «Подход N из M» и тогда, когда так к низу прилипает и таймер */
function workoutToTitle(){
  const v=$('#workout-view'),t=$('#wv-title'),h=$('.wv-headline')||t;v.scrollTop=0;t.focus({preventScroll:true});
  const vr=v.getBoundingClientRect(),tb=t.getBoundingClientRect().bottom,vh=Math.min(vr.bottom,wvInnerH()),top=Math.max(0,h.getBoundingClientRect().top-vr.top-8);
  if(!(workout&&workout.pin)){if(tb>vh)v.scrollTop=top;return;}
  /* телефон (workoutFit): из положений «с начала», «от строки «Подход N из M»» (и чуть выше — чтобы поле не легло под кнопку
     краем), «кнопка на своём месте внизу» — первое, где видна кнопка и она не лежит на полях (обязательно), видно название
     (важнее), у удержания виден «Старт» таймера и видны поля (если получится) */
  const end=$('#wv-pin-end'),fit=end?Math.max(0,Math.ceil(end.getBoundingClientRect().top-vr.top+WV_PIN_B-(vh-vr.top))):0;
  const cands=[0,top,fit];let best=null;
  for(let i=0;i<cands.length;i++){
    const s=cands[i];if(cands.indexOf(s)<i)continue;
    v.scrollTop=s;wvStuckPaint();const o=wvViewOK(),score=(o.done&&o.fields?16:0)+(o.title?8:0)+(o.hold?4:0)+(o.seen?2:0)+(o.done?1:0);
    if(!best||score>best.score)best={s,score};if(score>=31)break;
    /* от названия кнопка легла на край поля — то же, но поле целиком ниже края */
    if(i===1&&o.under>0&&s>0)cands.splice(2,0,Math.max(0,s-Math.ceil(o.under)-1));
  }
  v.scrollTop=best.s;wvStuckPaint();
}
/* что видно сейчас: название (не под прилипшим блоком), кнопка (или вопрос на её месте) — не на полях, поля целиком (seen);
   under — на сколько поле заходит под прилипший блок */
function wvViewOK(){
  const v=$('#workout-view'),vt=Math.max(0,v.getBoundingClientRect().top),vb=wvViewBottom(),cover=wvPinCover(),t=$('#wv-title').getBoundingClientRect();
  const act=[$('#wv-kg-ask'),$('#wv-done')].find(wvShown),a=act?act.getBoundingClientRect():null;
  const ins=[...document.querySelectorAll('#wv-kg, #wv-reps, #wv-kg-l, #wv-reps-l, #wv-kg-r, #wv-reps-r')].filter(wvShown).map(e=>({p:!!e.closest('.wv-pinned'),r:e.getBoundingClientRect()}));
  /* у прилипшей кнопки — полоса фона WV_PIN_B вокруг (54-workout-4126b.css): поле под ней тоже закрыто */
  let under=0;const band=cover>0?WV_PIN_B:0;
  const fields=ins.every(({p,r})=>{const lie=(a&&r.bottom>a.top-band+1&&r.top<a.bottom-1)||(!p&&cover>0&&r.bottom>vb-cover+1&&r.top<vb-1);if(lie)under=Math.max(under,vb-r.top);return !lie;});
  const seen=fields&&ins.every(({r})=>r.top>=vt-1&&r.bottom<=vb+1);
  const go=$('#wv-hold-go'),hr=wvShown(go)?go.getBoundingClientRect():null,hp=!!go&&!!go.closest('.wv-pinned');
  const hold=!hr||(hr.top>=vt-1&&(hp?hr.bottom<=vb+1:hr.bottom<=vb-cover+1));
  return{title:t.top>=vt-1&&t.bottom<=vb-cover+1,done:!!a&&a.top>=vt-1&&a.bottom<=vb+1,fields,seen,hold,under};
}
/* ---------- 4.126: «Подход выполнен» на первом экране (Артём п. 2 и Н6, Галина Ивановна п. 2, Майк Н7) ----------
   4.120 подогнала сцену под высоту окна одной формулой (всё остальное — около 516 px), и кнопка уходила под край, как только
   экран был выше расчёта: двухэтажная шапка, название в две строки, «Выполните обе стороны…», сообщение об ошибке, таймер
   удержания, шрифт 200 %. Теперь на телефоне:
   · сцена — остаток по факту: экран подхода измеряется, и сцена уменьшается ровно на столько, на сколько кнопка ниже края, но
     не ниже 150 px (4.120);
   · не хватило и этого — поля «Вес», «Повторы» и кнопка прилипают к низу экрана одним блоком (position: sticky; с ними —
     строка блинов, сообщение об ошибке и вопрос на месте кнопки; у удержания — и таймер, если блок не выше места под
     названием). Поля в блоке, поэтому кнопка их не закрывает; остальное (подходы, «Прошлый раз») уходит под блок и видно
     прокруткой; при прокрутке до конца блок встаёт на своё место. Название над блоком видно: экран открывается от строки
     «Подход N из M», если иначе название под блоком (workoutToTitle);
   · фокус с клавиатуры и диктора не прячется под блоком: прокрутка окна оставляет снизу место на его высоту.
   Строка «Пропущено …», разминка, подсказка о весе и «Левая и правая отдельно» с пояснением о сторонах — под кнопкой
   (54-workout-4126b.css). Проверка — tools/ui-check-4126b.mjs: окна 360 × 740, 390 × 700, 360 × 640 и 360 × 780, шрифт 100 и
   200 %, все упражнения каталога. */
const WV_STAGE_MIN=150,WV_PIN_B=8;
const wvShown=e=>!!e&&!e.hidden&&e.getClientRects().length>0;
/* блок, который прилипает к низу: сверху вниз (удержание — таймер, поля, блины, ошибка, вопрос или кнопка) */
function wvPinList(){
  const L=[$('#wv-hold'),$('#wv-one'),$('#wv-lr-fields'),$('#wv-plates'),$('#wv-error'),$('#wv-kg-ask'),$('#wv-done')];
  return L.filter(e=>wvShown(e)&&!(e.id==='wv-error'&&!e.textContent));
}
/* нижняя граница окна, видимая на экране */
/* высота окна (без окна — проверки без страницы, tools/*.test.js — без ограничения) */
const wvInnerH=()=>typeof innerHeight==='number'?innerHeight:Infinity;
function wvViewBottom(){const v=$('#workout-view');return Math.min(v.getBoundingClientRect().bottom,wvInnerH());}
/* Части блока (workout.pin, сверху вниз): элемент, его смещение от низа (bottom, по естественному положению — блок уходит на
   место весь сразу), расстояние от его верха до низа блока (h) и верхний отступ (mt). Прилипнуть часть может, только если её
   верх с отступом при этом не выше начала раздела подхода (.wv-record — граница sticky: выше неё часть не поднимется и легла
   бы на нижние); прилипают нижние части подряд — кнопка всегда, над ней — что
   помещается. Кнопка без полей не должна лечь на поля — положение экрана выбирает workoutToTitle (wvViewOK) */
const wvPinAll=()=>workout&&workout.pin?workout.pin.list.length:0;
/* сколько снизу закрывает прилипший блок (0 — блок на своём месте) */
function wvPinCover(){
  const r=$('.wv-record');if(!r||!r.classList.contains('wv-stuck'))return 0;
  const top=r.querySelector('.wv-pin-top');return top?Math.max(0,wvViewBottom()-top.getBoundingClientRect().top+WV_PIN_B):0;
}
/* какие части прилипают при этой прокрутке; тень и фон — только когда блок не на своём месте; прокрутке окна — место снизу.
   Возвращает, сколько частей прилипает */
function wvStuckPaint(){
  const r=$('.wv-record'),v=$('#workout-view'),P=workout&&workout.pin;if(!r||!v)return 0;
  let n=0;
  if(P&&!$('#wv-active').hidden){
    const vb=wvViewBottom(),cb=r.getBoundingClientRect().top;
    const ok=P.list.map(x=>vb-WV_PIN_B-x.h-x.mt>=cb-.5),from=ok.indexOf(true);n=from<0?0:P.list.length-from;
    P.list.forEach((x,i)=>{const on=n>0&&i>=from;x.el.classList.toggle('wv-pinned',on);x.el.classList.toggle('wv-pin-top',on&&i===from);});
  }
  const end=$('#wv-pin-end'),stuck=n>0&&!!end&&end.getBoundingClientRect().top>wvViewBottom()+.5;
  r.classList.toggle('wv-pin',n>0);r.classList.toggle('wv-stuck',stuck);
  const pad=stuck?Math.round(wvPinCover())+'px':'';if(v.style.scrollPaddingBottom!==pad)v.style.scrollPaddingBottom=pad;
  return n;
}
function workoutFit(){
  const r=$('.wv-record'),st=$('#wv-stage'),v=$('#workout-view');if(!r||!st||!v||!workout)return;
  for(const e of r.querySelectorAll('.wv-pinned, [data-wv-pin]')){e.classList.remove('wv-pinned','wv-pin-top');e.style.bottom='';e.removeAttribute('data-wv-pin');}
  r.classList.remove('wv-pin','wv-stuck');v.style.scrollPaddingBottom='';workout.pin=null;
  const phone=typeof matchMedia==='function'&&matchMedia('(max-width:700px)').matches;
  if(!phone||$('#wv-active').hidden||!v.open){st.style.removeProperty('--wv-h');return;}
  /* сцена: остаток по факту (только там, где её высота задана переменной, — телефон с касанием, 47-fit-4120.css) */
  const keep=v.scrollTop;st.style.removeProperty('--wv-h');
  const end=$('#wv-pin-end'),vb=wvViewBottom();
  if(getComputedStyle(st).getPropertyValue('--wv-h').trim()){
    v.scrollTop=0;
    const h0=st.getBoundingClientRect().height,over=end.getBoundingClientRect().top+WV_PIN_B-vb;
    if(over>0&&h0>WV_STAGE_MIN)st.style.setProperty('--wv-h',Math.round(Math.max(WV_STAGE_MIN,h0-over))+'px');
  }
  const L=wvPinList(),last=L[L.length-1];
  if(last){
    const b=last.getBoundingClientRect().bottom;
    workout.pin={list:L.map(e=>{const x={el:e,bottom:Math.round(WV_PIN_B+b-e.getBoundingClientRect().bottom),h:b-e.getBoundingClientRect().top,mt:parseFloat(getComputedStyle(e).marginTop)||0};e.style.bottom=x.bottom+'px';e.setAttribute('data-wv-pin','');return x;})};
  }
  v.scrollTop=keep;wvStuckPaint();
}
function workoutShow(index){
  if(!workout)return;
  workout.index=Math.max(0,Math.min(workout.queue.length-1,index));workout.restUntil=0;workout.restFrom=0;workout.restPaused=0;workout.next=-1;workout.sideNote='';workout.holdPair=null;RestAlarm.cancel();paintRestPhase(false);workoutAskHide();
  /* ушли с исправляемого подхода — возвращаться некуда; прошлое объявление диктору («Исправление записи: …», «Следующее: …»
     про пропущенное) не остаётся в живой области (Руслан 1, Елена 12) */
  if(workout.fix&&workout.fix.index!==workout.index)workout.fix=null;
  clearTimeout(wvSayT);if($('#wv-say').textContent)$('#wv-say').textContent='';$('#wv-undo-set').hidden=true;
  TapGuard.mark();
  const s=workout.queue[workout.index],it=s.it,ex=it.ex,stored=workoutValue(s),sg=suggest(it),hold=isHold(ex);
  workout.shown=JSON.stringify(stored||null); /* что было записано у подхода, когда его показали (запись из другой вкладки — workoutTaken) */
  const prev=sg.prev?.s[s.k]||sg.prev?.s.filter(Boolean).slice(-1)[0];
  $('#wv-active').hidden=false;$('#wv-rest').hidden=true;$('#wv-finish').hidden=true;wvName('wv-title');
  $('#wv-title').textContent=it.name;$('#wv-exercise').value=ex.id;paintExerciseTools();
  $('#wv-set-label').textContent=setLabel(s);
  $('#wv-equipment').textContent=it.eqLine;$('#wv-equipment').hidden=!it.eqLine;
  /* совет при грыже и «Пояснице» — там, где делают упражнение, под названием (4.119, Елена 6; 11g-gentle.js: discTip) */
  /* 4.125 (Михаил Аркадьевич Н2): при давлении, сердце, беременности — дыхание без задержки там же, на виду (11l-health.js: breathHere) */
  const br=typeof breathHere==='function'?breathHere(ex):{cue:ex.breath,tip:''};
  const tip=[typeof discTip==='function'?discTip(ex):'',br.tip].filter(Boolean).join(' ');$('#wv-tip').textContent=tip;$('#wv-tip').hidden=!tip;
  /* цель подхода: у пирамиды повторов своего плана — число этого подхода */
  /* дистанция при фунтах — «20 м (22 ярда)» (4.118, 13-log.js: distDose) */
  $('#wv-target').textContent=stepDose(it,s.k)+(ex.kind?'':' '+repsWord(planReps(it.rx,s.k)));
  /* на телефоне задание — в строке над названием (как «Далее» на экране отдыха), блок «Задание» скрыт (43-stage-first.css) */
  $('#wv-set-aim').textContent=' · '+$('#wv-target').textContent;
  const cmin=cardioMin(it,s.k),unit=cmin?'мин':ex.kind==='time'?'с':ex.kind==='dist'?distUnit(prev?.[1]):'повт.',psd=prev&&setSides(prev,ex);
  /* прошлых тренировок нет: «Первая запись», пока в тренировке ничего не записано, потом — «—» */
  const todayN=workoutSetsOf(ex.id).filter(Boolean).length;
  $('#wv-previous').textContent=psd?`${setText(prev,ex)} ${unit}`:prev?`${prev[0]!=null?fmtW(prev[0])+' × ':''}${isDist(ex)?fmtU(prev[1]):cmin?minText(prev[1]):prev[1]} ${unit}`:todayN?'—':'Первая запись';
  $('#wv-previous-date').textContent=sg.prev?fmtDay(sg.prev.d,true):'';
  /* «Прошлый раз —» с прочерком места не занимает (4.120, Артём 2: экран подхода — на первом экране; 47-fit-4120.css) */
  $('.wv-target').classList.toggle('wv-no-prev',$('#wv-previous').textContent==='—');
  $('#wv-set-chips').innerHTML=workout.queue.map((x,i)=>x.it.ex.id===ex.id?`<button type="button" data-wv-index="${i}" class="${workoutValue(x)?'is-done ':''}${i===workout.index?'is-current':''}" aria-label="Подход ${x.k+1}${workoutValue(x)?', выполнен':''}" aria-current="${i===workout.index?'step':'false'}">${workoutValue(x)?'✓ ':''}${x.k+1}</button>`:'').join('');
  workoutFill(s,sg,prev);
  $('#wv-done').textContent=stored?'Сохранить изменения':'Подход выполнен';$('#wv-save-status').textContent=stored?'Этот подход уже записан.':'Запись появится в общем журнале.';
  /* кардио в минутах: первая запись — «сколько минут» (в карточке плана таблица в секундах — там «секунд», 13-log.js: suggest) */
  $('#wv-suggestion').textContent=cmin&&!sg.prev?'Первая запись. Отметьте, сколько минут получилось.':sg.text;
  holdSetup(s,sg);
  const cue=MOTION_FOCUS[ex.id];$('#wv-setup').textContent=cue?.setup||ex.tech[0];$('#wv-control').textContent=cue?.control||ex.tech[1];$('#wv-breath').textContent=br.cue;
  /* поля и кнопка — на первом экране (4.126): сцена — по месту, до того как в неё встанет фигура */
  workoutFit();
  disposeMotion(workout.motion);workout.motion={it,f:null,clock:0,paused:reduceMotion,durations:motionDurations(it)};$('#wv-angle').textContent=CAMERA3[motionCamera(ex)].label;
  wvToolPaint($('#wv-motion'),reduceMotion?'Воспроизвести':'Пауза',reduceMotion?'play':'pause');mountWorkoutCameras();
  $('#wv-prev').disabled=workout.index===0;$('#wv-next').disabled=workout.index===workout.queue.length-1;
  Heart.set(s);paintWorkoutEnd();
  saveWorkout();workoutTick();
}
/* поля подхода: подписи (вес одной гантели, повторы на каждую сторону), общий ввод или Л/П, подстановка веса */
function workoutFill(s,sg,prev){
  const it=s.it,ex=it.ex,stored=workoutValue(s),lt=loadType(ex),hold=isHold(ex),wl=weightLabel(it),lr=lrOn(ex),side=perSide(ex);
  $('#wv-unilateral').hidden=!side;$('#wv-unilateral').textContent=hold?'Обе стороны — в одном подходе: левая, пауза 10 с, правая. Записываются обе стороны, прогресс — по времени слабой стороны.'
    :lr?'Запишите результат каждой стороны. Прогресс и подсказки — по слабой стороне.':sidesOf(ex)==='alt'?'Чередуйте стороны. Запишите количество повторов для одной стороны.':'Выполните обе стороны. Запишите количество повторов для одной стороны.';
  $('#wv-lr-bar').hidden=!side;$('#wv-lr').setAttribute('aria-pressed',String(lr));$('#wv-one').hidden=lr;$('#wv-lr-fields').hidden=!lr;
  const cmin=cardioMin(it,s.k);
  $('#wv-weight-label').hidden=lt==='none';$('#wv-weight-caption').textContent=wl?wl.full:`Вес, ${wUnit()}`;$('#wv-rep-caption').textContent=side&&!ex.kind?'Повторы на каждую сторону':cmin?'Минуты':repLabel(ex);
  $('#wv-lr-fields').classList.toggle('wv-lr-nokg',lt==='none');$('#wv-lr-kg-cap').textContent=wl?wl.full:`Вес, ${wUnit()}`;$('#wv-lr-rep-cap').textContent=repLabel(ex);
  for(const id of ['wv-reps','wv-reps-l','wv-reps-r'])$('#'+id).setAttribute('inputmode',ex.kind==='dist'||cmin?'decimal':'numeric');
  /* что стоит в полях — workoutDefaults (те же числа — у «Подход выполнен» на экране отдыха) */
  const D=workoutDefaults(s,sg,prev),from=D.from;
  $('#wv-kg').value=D.kg;$('#wv-reps').value=D.reps;$('#wv-reps').placeholder=D.goal;
  /* подставленный вес — с короткой подписью под полем, откуда он (4.126; вписали своё — подпись уходит, workoutKgFrom) */
  workout.kgFrom={v:String(D.kg),text:lt==='none'?'':wvKgFromText(from)};
  for(const k of ['l','r']){$('#wv-kg-'+k).value=D[k].kg;$('#wv-reps-'+k).value=D[k].reps;$('#wv-reps-'+k).placeholder=D.goal;}
  workout.rFollow=$('#wv-kg-r').value===$('#wv-kg-l').value;
  workoutPairTotal();
  $('#wv-input-hint').textContent=hold?(lt==='extra'?'Дополнительный вес можно оставить пустым. ':'')+'«Стоп» запишет секунды и начнёт отдых. Секунды можно ввести и вручную.'
    :lt==='extra'?(wl.impl==='db'?'Без гантелей оставьте вес пустым. Введите фактический результат.':'Дополнительный вес можно оставить пустым. Введите фактический результат.'):cmin?'Впишите, сколько минут получилось, например 10 или 12,5.':lt==='none'?'Укажите фактический результат подхода.':(wl&&wl.plat?wl.plat+' ':'')+workoutKgHint(from,it,sg,prev,s.k);
  workoutWarmup(s,from==='stored'||from==='draft'&&stored?null:workoutWarmKg(s));
  $('#wv-error').textContent='';for(const id of ['wv-kg','wv-reps','wv-kg-l','wv-reps-l','wv-kg-r','wv-reps-r'])$('#'+id).removeAttribute('aria-invalid');
}
/* что подставить в поля подхода: вес и повторы общие (kg, reps) и по сторонам (l, r), откуда вес (from), подсказка-цель (goal).
   Строки — как в полях. Нужны и форме подхода (workoutFill), и «Подход выполнен» на экране отдыха (workoutQuick) */
function workoutDefaults(s,sg,prev){
  const it=s.it,ex=it.ex,stored=workoutValue(s);
  /* подходы упражнения в этой тренировке (продолженной — и вчерашние), в выбранной единице: по ним вес на следующие подходы */
  /* черновик — поле за полем (4.122, workoutCapture): вписанное поле — как вписано, остальные — по плану, журналу и подсказке */
  const d0=workout.drafts[workoutDraftKey(s)],has=f=>!!d0&&typeof d0==='object'&&d0[f]!==undefined;
  const today=workoutSetsOf(ex.id,it),ses=stored?workoutSession(s):null,here=stored?hereSet(stored,ses&&ses.u,it):null;
  /* вес: записанный сегодня в подходе выше (carriedKg — то же правило, что в карточке: свой вес подхода по плану или
     по пирамиде прошлого раза не перетирается), иначе свой вес подхода, иначе вес подсказки — тот же, что в «Подсказке по
     нагрузке» и в таблице карточки (Дмитрий 11, Ольга 1: «Прибавьте до 12 кг», а в поле было 10), иначе из прошлой тренировки */
  const own=ownKgs(it,sg.prev?sg.prev.s.filter(Boolean):[],sg),planned=own(s.k),kgText=v=>v!=null?fmtKg(v):'',carried=carriedKg(it,today,s.k,null,own);
  const tip=sg.kg!=null&&sg.kg>0?sg.kg:null;
  /* откуда вес в поле — о том и подпись под ним (workoutKgHint): Руслан 16 — «из последней записи», а подставлен вес плана */
  const from=has('kg')?'draft':here?'stored':carried!=null?'carried':planned!=null?(it.rx.kgPlan?(sg.layoff?'deload':'plan'):['deload','up','down'].includes(sg.tone)?sg.tone:'pyramid'):tip!=null?sg.tone:prev?.[0]!=null?'same':'none';
  const kg=has('kg')?d0.kg:here?kgText(here[0]):carried!=null?fmtKg(carried):planned!=null?fmtKg(planned):tip!=null?fmtKg(tip):prev?.[0]!=null?fmtKg(prev[0]):'';
  /* подсказка повторов — цель подхода со словом «цель»: серое «12–15» без него выглядело введённым. Цель — одно число (задание
     своего плана, пирамида, цель подсказки «на 1 повтор больше») — она и в поле (Руслан 9: 5×3 по 200 — «3» вписывать каждый раз);
     диапазон без истории — поле пустое: впишите, сколько сделали. Удержание — секунды пишет таймер */
  /* 4.114 (решение владельца): со второго подхода — повторы последнего записанного сегодня подхода, если ступень плана та
     же (carriedReps, 13-log.js); у пирамиды плана — число подхода, как раньше */
  /* кардио в минутах (cardioMin): цель и записанное — в минутах; черновик — как вписан */
  /* дистанция — числом языка, до десятых (4.128, Руслан п. 4: после смены фунтов на кг посреди тренировки в поле «Метры» было
     «22.86» — с точкой и двумя знаками) */
  const cmin=cardioMin(it,s.k),rs=v=>cmin?minText(v):isDist(ex)&&typeof v==='number'?fmtU1(v):String(v);
  /* 4.126 (Артём Н7, Вера Н3 — «мешает»): повторы в поле — только вписанные (черновик) или уже записанные. Цель подхода — серой
     подсказкой («цель 10», у диапазона без одной цели — «цель 6–10»), а не значением: одно касание «Подход выполнен» записывало
     цель как сделанное, и по несделанным повторам рос вес. Пустое поле не записывается молча — вопрос «Записать цель подхода —
     10 повторов?» (workoutAimAsk); число подхода выше (carry — 4.114, Руслан 7) — у «Записать следующий подход» на экране
     отдыха: там оно написано на кнопке */
  const aim=workoutRepsAim(it,sg,s.k),cr=isHold(ex)?null:carriedReps(it,today,s.k,null,own);
  const goal='цель '+(cmin?repsShown(planReps(it.rx,s.k)):aim||distDose(planReps(it.rx,s.k),true));
  const out={from,goal,aim,kg,reps:has('reps')?d0.reps:here?rs(here[1]):'',carry:cr!=null?rs(cr):'',offer:ex.kind?null:aim?{v:aim,from:'aim'}:cr!=null?{v:String(cr),from:'carried'}:null};
  /* Л/П: записанные стороны, иначе — общий вес; вес стороны по умолчанию — из подхода выше по своей стороне, из прошлых
     сторон, если они были; правая сторона идёт за левой, пока её не правили (workout.rFollow — Руслан 2: одна гантель
     записалась как Л 52,5 / П 50) */
  const ssd=here&&setSides(here,ex),psd=prev&&setSides(prev,ex);
  for(const k of ['l','r']){
    const ck=carriedKg(it,today,s.k,k,own),kgDef=ck!=null?fmtKg(ck):planned!=null?fmtKg(planned):psd?kgText(psd[k][0]):tip!=null?fmtKg(tip):prev?.[0]!=null?fmtKg(prev[0]):'';
    const cs=isHold(ex)?null:carriedReps(it,today,s.k,k,own);
    out[k]={kg:has('k'+k)?d0['k'+k]:ssd?kgText(ssd[k][0]):here?kgText(here[0]):kgDef,reps:has('r'+k)?d0['r'+k]:ssd?String(ssd[k][1]):here?String(here[1]):'',carry:cs!=null?String(cs):''};
  }
  return out;
}
/* повторы в поле: цель подхода, если это одно число — цель подсказки (sg.reps), у пирамиды и задания своего плана — число
   подхода; диапазон без истории, удержание, секунды и метры — пусто */
function workoutRepsAim(it,sg,k){
  if(it.ex.kind)return '';
  const r=sg.reps&&sg.reps.length?sg.reps[Math.min(k,sg.reps.length-1)]:null;
  if(Number.isInteger(r)&&r>0)return String(r);
  const p=planReps(it.rx,k);return /^\d+$/.test(p)?p:'';
}
/* подпись под весом — откуда он в поле (Руслан 16): по плану, как в прошлом подходе, с прибавкой по подсказке, снижен после
   перерыва (как в 4.107), как в прошлый раз; прошлая запись в другой единице — сказано, что вес пересчитан */
function workoutKgHint(from,it,sg,prev,k=-1){
  /* откуда вес — первым предложением, пояснения (план, другая единица) — за ним, «Уточните…» — в конце */
  const tail=' '+'Уточните его и введите результат.',notes=[];
  /* в своём плане вес задан, а в прошлый раз работали тяжелее — где его обновить (Руслан 10) */
  /* только у подхода, где в прошлый раз было тяжелее плана (4.114, Руслан 18: в пирамиде 60 при плане 60 — «было тяжелее») */
  if(from==='plan'&&typeof planUpOf==='function'&&planUpOf(it,sg)&&prev&&prev[0]>0&&k>=0&&prev[0]>planKgsHere(it)[Math.min(k,it.rx.kgPlan.length-1)]+1e-6)notes.push('В прошлый раз было тяжелее плана — вес плана можно обновить в карточке упражнения.');
  if(sg.prev&&sg.prev.conv&&!['stored','draft','carried'].includes(from))notes.push(isLb()?'Прошлая запись — в килограммах: вес пересчитан в фунты до шага снаряда.':'Прошлая запись — в фунтах: вес пересчитан в килограммы до шага снаряда.');
  const add=notes.length?' '+notes.join(' '):'';
  if(from==='stored')return 'Подход уже записан: исправьте вес или повторы и сохраните.';
  if(from==='draft')return 'Уточните вес и введите результат.'+add;
  /* после перерыва и облегчение — прежние фразы 4.107, целиком */
  if(from==='deload')return (typeof layoffInfo==='function'&&layoffInfo()?'Вес снижен после перерыва. Уточните его и введите результат.':'Вес снижен по подсказке выше. Уточните его и введите результат.')+add;
  const head=from==='carried'?'Вес — как в прошлом подходе.'
    :from==='up'?'Вес прибавлен: в прошлый раз все подходы были на верхней границе.'
    :from==='down'?'Вес снижен: две тренировки подряд не хватило повторов.'
    :from==='pyramid'?'Вес подхода — как в прошлый раз.'
    :from==='plan'?'Вес — по плану.'
    :from==='same'||from==='today'?(sg.noHeavier?'Вес — как в прошлый раз: тяжелее здесь нет, прибавляйте повторы.':'Вес — как в прошлый раз.')
    :'';
  /* 4.122 (план, п. 5 — Вера 8): прошлой записи нет и веса подставить не из чего — «Подберите вес…» здесь, под полями, где его
     вписывают (была только в карточке плана и в свёрнутой «Подсказке по нагрузке»); фраза — та же, что в карточке (suggestBase) */
  if(!head)return (sg.tone==='new'&&sg.text?sg.text+' '+'Впишите его и результат.':'Впишите вес, с которым делаете подход, и результат.')+add;
  return head+add+(sg.noHeavier&&(from==='same'||from==='today')?'':tail);
}
/* разминка и на экране тренировки (Руслан 21): перед первым подходом упражнения — та же лесенка, что в карточке (17-warmup.js),
   к весу в поле; вписали другой вес — лесенка пересчитывается */
function workoutWarmup(s,work){
  const box=$('#wv-warm');if(!box)return;
  const html=s&&s.k===0&&work>0&&typeof warmupHtml==='function'?warmupHtml(s.it,work):'';
  const open=!!box.querySelector('details[open]');
  box.innerHTML=html;box.hidden=!html;
  if(open&&html){const d=box.querySelector('details');if(d)d.open=true;}
}
/* вес для разминки из поля: только верный и правдоподобный — на «1e308» разминка не считается, на «5000» разминки нет, пока
   не ответили на вопрос о весе (Ксения 10) */
function workoutWarmKg(st){
  const r=readSetInput($('#wv-kg').value,'1',st.it.ex);
  return r.bad||!(r.kg>0)||kgDoubt(st.it,[r.kg],st.k)?null:r.kg;
}
/* «×2 = 40 кг» под весом одной гантели, когда их две */
function workoutPairTotal(){
  const step=workout?.queue[workout.index];if(!step)return;
  const wl=weightLabel(step.it),v=parseKg($('#wv-kg').value),pair=!!wl&&wl.n>1&&!lrOn(step.it.ex),t=pair?pairTotalText(wl.n,v):'';
  if($('#wv-kg-total').textContent!==t)$('#wv-kg-total').textContent=t;
  /* строка «×2 = …» — только у двух гантелей или гирь (у штанги её место пустовало и сдвигало «Подход выполнен» вниз, 4.120) */
  $('#wv-kg-total').hidden=!pair;
  workoutKgFrom();workoutPlates();
}
/* 4.126 (Артём Н7, Вера Н3): откуда вес в поле — коротко под полем («как в прошлый раз», «по плану»…), пока в поле он и стоит;
   подробно — подсказка под «Подход выполнен» (workoutKgHint). Вписанное и записанное — без подписи */
function wvKgFromText(from){
  if(from==='same'||from==='today'||from==='pyramid')return 'как в прошлый раз';
  if(from==='carried')return 'как в прошлом подходе';
  if(from==='plan')return 'по плану';
  if(from==='up')return 'прибавлен по журналу';
  if(from==='down')return 'снижен по журналу';
  if(from==='deload')return typeof layoffInfo==='function'&&layoffInfo()?'снижен после перерыва':'снижен по подсказке';
  return '';
}
function workoutKgFrom(){
  const el=$('#wv-kg-from');if(!el||!workout)return;
  const f=workout.kgFrom,t=f&&f.v.trim()&&$('#wv-kg').value===f.v?f.text:'';
  if(el.textContent!==t)el.textContent=t;el.hidden=!t;
}
/* 4.126 (Руслан Н3): блины на сторону — у каждого подхода со штангой, к весу в поле, а не только в разминке перед первым: в
   пирамиде блины перевешивают каждый подход, и тяжелее всего — в последних. Раскладка — та же, что в разминке (platesHtml,
   plateSplit — 17-warmup.js: гриф и блины из «Гриф и блины», в выбранных единицах; не собрать — «= 225, не хватает 1»).
   Вес легче грифа, выше потолка или неверный — строки нет. Диктору — числами, а не цветными плашками подряд */
function wvPlatesHtml(it,kgText){
  if(!it||typeof implementOf!=='function'||implementOf(it)!=='bb'||typeof plateSplit!=='function')return '';
  /* у машины Смита — её гриф (4.128: gearFor, 17-warmup.js) */
  const kg=parseKg(String(kgText||'').trim()),g=typeof gearFor==='function'?gearFor(it):gearU(),bar=fromU(g.bar);
  if(!(kg>0)||kg<bar-1e-6||kg>kgMaxOf(it))return '';
  const s=plateSplit(kg,g),u=wUnitN;
  const say=(s.side.length?`${s.side.map(fmtU).join(', ')} ${u(s.side[s.side.length-1])}`:`${'пустой гриф'} ${fmtU(g.bar)} ${u(g.bar)}`)+(s.diff>.01?` (= ${fmtKg(s.total)}, ${'не хватает'} ${fmtKg(s.diff)})`:'');
  return `<span class="wv-pl-t">${'На сторону:'}</span><span class="wv-pl-c" aria-hidden="true">${platesHtml(kg,it)}</span><span class="vh">${esc(say)}</span>`;
}
function workoutPlates(){
  const box=$('#wv-plates'),step=workout?.queue[workout.index];if(!box||!step)return;
  const ex=step.it.ex,h=lrOn(ex)||loadType(ex)==='none'?'':wvPlatesHtml(step.it,$('#wv-kg').value);
  if(box.innerHTML===h&&box.hidden===!h)return;
  box.innerHTML=h;box.hidden=!h;workoutFitSoon();
}
/* блины к весу следующего подхода — на экране отдыха, под «Далее» (там их и перевешивают) */
function workoutNextPlates(next){
  const el=$('#wv-next-plates');if(!el)return;
  let h='';
  if(next&&!lrOn(next.it.ex)&&typeof implementOf==='function'&&implementOf(next.it)==='bb'){
    const sg=suggest(next.it),prev=sg.prev?.s[next.k]||sg.prev?.s.filter(Boolean).slice(-1)[0],kg=String(workoutDefaults(next,sg,prev).kg).trim(),p=kg?wvPlatesHtml(next.it,kg):'';
    if(p)h=`<span class="wv-pl-t">${esc(withW(kg))}</span>${p}`;
  }
  if(el.innerHTML!==h)el.innerHTML=h;el.hidden=!h;
}
/* после смены высоты частей экрана подхода (блины, ошибка, шрифт, поворот) — подогнать заново, один раз за кадр */
function workoutFitSoon(){
  if(!workout||workout.fitT)return;
  workout.fitT=requestAnimationFrame(()=>{if(workout){workout.fitT=0;if(!$('#wv-active').hidden)workoutFit();}});
}
/* «Л/П отдельно»: включили — введённое общее значение в обе стороны (вес — всегда, повторы — в пустые поля сторон);
   выключили — слабая сторона (если обе заполнены), иначе левая */
function workoutLrToggle(){
  const step=workout.queue[workout.index],ex=step.it.ex,on=!lrOn(ex),d=workoutInputs();
  if(on){if(d.kg.trim())d.kl=d.kr=d.kg;if(d.reps.trim()){if(!d.rl.trim())d.rl=d.reps;if(!d.rr.trim())d.rr=d.reps;}}
  else{
    const L=[parseNum(d.kl),parseNum(d.rl)],R=[parseNum(d.kr),parseNum(d.rr)];
    if(L[1]>0&&R[1]>0){const w=weakSide(L,R,ex)==='l';d.kg=w?d.kl:d.kr;d.reps=w?d.rl:d.rr;}else if(d.kl||d.rl){d.kg=d.kl||d.kg;d.reps=d.rl||d.reps;}
  }
  workout.drafts[workoutDraftKey(step)]=d;lrSet(ex,on);saveWorkout();
  const sg=suggest(step.it);workoutFill(step,sg,sg.prev?.s[step.k]||sg.prev?.s.filter(Boolean).slice(-1)[0]);
  $('#wv-lr').focus();
}
/* в «Анатомии» фаза — по сетке кадров карточек (cardClock, отличие от точного времени ≤17 мс): со второго круга матрицы костей
   фаз берутся из памяти фигуры (memoBones в src/volume/main.mjs) */
function paintWorkoutMotion(){if(!workout?.motion)return;const F=workout.motion,m=motionFrame(F,workoutAnatomyLive()?cardClock(F):F.clock);F.f.at(m.t,m);if($('#wv-cue').textContent!==m.cue)$('#wv-cue').textContent=m.cue;paintMusclePanel('wv',F,m);paintStressPanel('wv',F,m);}
/* вопрос о весе под полями подхода: «Записать» записывает как есть, «Исправить» (и Esc) — фокус в поле веса; пока вопрос
   открыт, «Подход выполнен» скрыта — ответ один из двух; правка веса закрывает вопрос */
/* 4.126: вопрос встаёт на место «Подход выполнен» — второе касание двойного нажатия не попадает в его кнопки (та же защита, что
   у «Записать следующий подход»). q.f — 'kg' | 'reps' (сомнение в числе, setDoubt) | 'aim' (повторы не вписаны, workoutAimAsk);
   q.yes, q.fix — подписи кнопок */
function workoutAsk(q,side){const b=$('#wv-kg-ask'),w=$('#wv-warm');if(w&&q.f!=='reps'&&q.f!=='aim'){w.hidden=true;w.replaceChildren();}$('#wv-kg-ask-t').textContent=q.text;b.dataset.side=side||'';b.dataset.f=q.f==='reps'||q.f==='aim'?q.f:'kg';b.dataset.v=q.v||'';$('#wv-kg-yes').textContent=q.yes||'Записать';$('#wv-kg-fix').textContent=q.fix||'Исправить';b.hidden=false;$('#wv-done').hidden=true;TapGuard.mark(undefined,WV_QUICK_GUARD);workoutFit();wvFocusSeen($('#wv-kg-fix'));}
/* фокус без прокрутки, если элемент уже на экране (вопрос и поля прилипли к низу — workoutFit), иначе — с прокруткой к нему */
function wvFocusSeen(e){if(!e)return;const r=e.getBoundingClientRect(),v=$('#workout-view').getBoundingClientRect();e.focus({preventScroll:r.top>=Math.max(0,v.top)&&r.bottom<=Math.min(v.bottom,wvInnerH())});}
function workoutAskHide(){const b=$('#wv-kg-ask');if(!b||b.hidden)return false;b.hidden=true;$('#wv-done').hidden=false;workoutFit();return true;}
function workoutAskFix(){const b=$('#wv-kg-ask'),side=b.dataset.side,f=b.dataset.f==='kg'?'kg':'reps';workoutAskHide();const inp=$(side?`#wv-${f}-${side}`:`#wv-${f}`);inp.focus();inp.select();}
/* 4.126 (Артём Н7, Вера Н3): «Подход выполнен» с пустыми повторами — не запись цели как сделанного, а вопрос под полями:
   «Повторы не вписаны. Записать цель подхода — 10 повторов?» (у диапазона без одной цели — число прошлого подхода этой
   тренировки: «Записать 8 повторов, как в прошлом подходе?»). «Записать» вписывает это число в поле и записывает подход,
   «Вписать» — курсор в поле. Предложить нечего (первый подход с целью «6–10», удержание, секунды, метры) — ошибка, как раньше.
   Выбор вопроса, а не молчаливой подстановки с пометкой: в журнал попадает только число, которое человек видел и подтвердил, —
   по нему считается прибавка (suggestBase, 13-log.js); отметка «не вписано» в записи подхода не нужна */
function workoutAimAsk(step,lr){
  const sg=suggest(step.it),prev=sg.prev?.s[step.k]||sg.prev?.s.filter(Boolean).slice(-1)[0],o=workoutDefaults(step,sg,prev).offer;
  if(!o||!/^\d+$/.test(o.v))return false;
  const n=`${o.v} ${repsWord(o.v)}`,side=lr?(!$('#wv-reps-l').value.trim()?'l':'r'):'';
  workoutAsk({f:'aim',v:o.v,text:(o.from==='aim'?'Повторы не вписаны. Записать цель подхода — {n}?':'Повторы не вписаны. Записать {n}, как в прошлом подходе?').replace('{n}',n),yes:'Записать',fix:'Вписать'},side);
  return true;
}
/* «Записать» в вопросе о пустых повторах: число — в пустые поля повторов, дальше — как «Подход выполнен» */
function workoutAimYes(){
  const b=$('#wv-kg-ask'),v=b.dataset.v||'';if(!workout||!v)return;
  const lr=lrOn(workout.queue[workout.index].it.ex);
  for(const id of lr?['wv-reps-l','wv-reps-r']:['wv-reps'])if(!$('#'+id).value.trim())$('#'+id).value=v;
  workoutAskHide();commitWorkout();
}
function strictWorkoutNumber(value){const s=String(value).trim().replace(',','.');return /^\d+(\.\d+)?$/.test(s)?Number(s):null;}
/* sure — вес уже подтвердили («Записать» в вопросе о весе) */
function commitWorkout(e,sure){
  if(e)e.preventDefault();if(!workout||$('#wv-active').hidden)return;
  const step=workout.queue[workout.index],ex=step.it.ex,lt=loadType(ex),lr=lrOn(ex);
  /* одна пара «вес × повторы» или две — левая и правая */
  /* те же правила, что у таблицы в карточке (readSetInput, 13-log.js): вписано в выбранных единицах, хранится в килограммах */
  /* кардио в минутах (cardioMin): вписанные минуты — в секунды журнала */
  const cmin=cardioMin(step.it,step.k);
  const read=(kgEl,repsEl)=>{
    if(cmin&&String(repsEl.value).trim()){const sec=minSec(repsEl.value);if(sec==null||!(sec>0))return{bad:repsEl,msg:'Впишите минуты числом, например 10, 12,5 или 12:30.'};const r=readSetInput('',String(sec),ex);return r.bad?{bad:repsEl,msg:r.msg}:r;}
    const r=readSetInput(lt==='none'?'':kgEl.value,repsEl.value,ex);return r.bad?{bad:r.bad==='kg'?kgEl:repsEl,msg:r.msg}:r;};
  const got=lr?[read($('#wv-kg-l'),$('#wv-reps-l')),read($('#wv-kg-r'),$('#wv-reps-r'))]:[read($('#wv-kg'),$('#wv-reps'))],bad=got.find(g=>g.bad),pair=workout.holdPair;
  workout.holdPair=null;
  /* повторы не вписаны (а вес в порядке) — вопрос, записать ли цель подхода (4.126: workoutAimAsk) */
  if(bad&&/^wv-reps/.test(bad.bad.id)&&!String(bad.bad.value).trim()&&!workoutValue(step)&&!isHold(ex)&&workoutAimAsk(step,lr)){$('#wv-error').textContent='';return;}
  if(bad){$('#wv-error').textContent=bad.msg;bad.bad.setAttribute('aria-invalid','true');workoutFit();wvFocusSeen(bad.bad);return;}
  /* неправдоподобный вес («5000» вместо «50») или повторы («1000») — не записывать, переспросить под полями:
     «Записать» / «Исправить» (setDoubt, 13-log.js) */
  const q=!sure&&setDoubt(step.it,got.map(g=>g.kg),got.map(g=>g.reps),step.k);
  if(q){workout.holdPair=pair;workoutAsk(q,lr?(q.f==='reps'?(got[1].reps>got[0].reps?'r':'l'):(q.down?got[1].kg<got[0].kg:got[1].kg>got[0].kg)?'r':'l'):'');return;}
  workoutAskHide();
  /* отдых, уже записанный у этого подхода (третье поле), при исправлении сохраняется; правка подхода — в его же дне журнала,
     новый подход — сегодняшним днём */
  /* подход под этим номером записала другая вкладка, пока здесь он был пустым (Артём 3, Ксения 3): здешний — следующим номером,
     ни один не затирается (workoutTaken, 18a-data-keep.js) */
  const taken=workoutTaken(step);
  if(taken)return workoutCommitTaken(step,got,taken);
  const already=!!workoutValue(step),session=workoutSession(step,true),rest=already?restField(session.s[step.k][2]):null;
  if(!already&&!workout.days.includes(session.d))workout.days.push(session.d);
  /* новый подход после итога (и после «Завершить тренировку») — тренировка снова идёт: конец и время посчитаются заново */
  if(!already){markActive(session.d);workout.dur=null;workout.endAt=0;workout.ended=false;}
  /* записали пропущенное упражнение — оно снова в тренировке */
  if(workout.skipped.includes(ex.id)){workout.skipped=workout.skipped.filter(x=>x!==ex.id);workoutOptions();}
  while(session.s.length<step.k)session.s.push(null);
  let rec;
  if(lr)rec=makeSidedSet([got[0].kg,got[0].reps],[got[1].kg,got[1].reps],ex,rest);
  else if(pair)rec=makeSidedSet([got[0].kg,pair[0]],[got[0].kg,pair[1]],ex,rest); /* таймер боковой планки: обе стороны, основное — слабая */
  if(!rec){rec=[got[0].kg,got[0].reps];if(rest)rec.push(rest);}
  session.s[step.k]=rec;markSession(session,step.it,step.n,step.k);delete workout.drafts[workoutDraftKey(step)];
  logTouch(ex.id);logRefresh([ex.id]);workout.last=workout.index;
  /* вес, который не набрать блинами, — подсказка после записи, не запрет (Руслан 10) */
  const plateNote=got.map(g=>kgPlateNote(step.it,g.kg)).find(Boolean)||'';
  if(plateNote&&!already)workout.sideNote=(workout.sideNote||restNote())+' '+plateNote;
  if(already){
    /* «Исправить последнюю запись» → «Сохранить изменения»: туда, откуда пришли — на отдых с тем же таймером или к подходу
       (Руслан 1, Артём 4); правка подхода, открытого стрелками или номером, — остаётся на нём */
    const f=workout.fix;workout.fix=null;
    if(f&&f.index===workout.index&&workoutFixBack(f))return;
    workoutShow(workout.index);wvStatus('Изменения сохранены.'+(plateNote?' '+plateNote:''),true);return;
  }
  Heart.setDone(step);
  const next=workoutFirstOpen(workout.queue,workout.index);
  if(next<0){workoutFinish();return;}
  if(step.rest>0){const now=Date.now();workout.next=next;workout.restTotal=step.rest;workout.restFrom=now;workout.restUntil=now+step.rest*1000;workout.restPaused=0;RestAlarm.unlock();RestAlarm.arm(workout.restUntil,{from:now});workoutShowRest({recorded:true,quick:workout.quick});}
  /* без отдыха (первое упражнение суперсета) — сразу следующий подход: диктору — что записано и что дальше; на экране —
     что записано и «Исправить последнюю запись» (Руслан 16: после быстрой записи A1 сразу открывается A2) */
  else{workout.sideNote='';workoutShow(next);TapGuard.mark(undefined,WV_QUICK_GUARD);workoutAnnounceStep(true);workoutJustSaved(step,plateNote);}
  saveWorkout();
}
/* подход записан без отдыха — строка «Записано: …» и «Исправить последнюю запись» на экране следующего подхода */
function workoutJustSaved(step,note=''){
  const x=workoutValue(step);if(!x)return;
  $('#wv-save-status').textContent=`${'Записано:'} ${step.it.name} — ${setText(hereSet(x,workoutSession(step)?.u,step.it),step.it.ex)}.`+(note?' '+note:'');
  $('#wv-undo-set').hidden=false;
}
/* «Исправить последнюю запись»: back — откуда пришли (отдых с его таймером или подход) */
function workoutUndo(fromSet){
  if(!(workout.last>=0)||!workout.queue[workout.last])return;
  const back=fromSet?{at:workout.index}:{rest:{next:workout.next,until:workout.restUntil,total:workout.restTotal,from:workout.restFrom,paused:workout.restPaused}};
  workoutShow(workout.last);workout.fix={...back,index:workout.index};
  workoutToTitle();wvSay(`${'Исправление записи:'} ${stepSay(workout.queue[workout.index])}.`);
}
/* после «Сохранить изменения»: отдых идёт дальше с того же места (сигналы — по прежнему концу), иначе — подход, с которого
   пришли, или следующий несделанный. false — вернуться некуда */
function workoutFixBack(f){
  const r=f.rest;
  if(r&&r.next>=0&&r.next<workout.queue.length&&!workoutValue(workout.queue[r.next])&&r.until>0){
    Object.assign(workout,{next:r.next,restUntil:r.until,restTotal:r.total,restFrom:r.from,restPaused:r.paused||0});
    if(!workout.restPaused)RestAlarm.arm(workout.restUntil,{from:workout.restFrom||undefined});
    workout.sideNote=restNote(true);workoutShowRest();wvSay('Изменения сохранены. Отдых продолжается.');saveWorkout();return true;
  }
  const at=Number.isInteger(f.at)&&workout.queue[f.at]&&!workoutValue(workout.queue[f.at])?f.at:workoutFirstOpen(workout.queue,workout.index);
  if(at<0){workoutFinish();return true;}
  workoutShow(at);$('#wv-save-status').textContent='Изменения сохранены.';workoutAnnounceStep(false,'Изменения сохранены. ');saveWorkout();return true;
}
/* фактический отдых — от записи подхода до «Перейти к подходу» — третьим полем в запись подхода, после которого отдыхали */
function workoutRestTaken(){
  Heart.restDone();
  const sec=restActual(workout.restFrom,Date.now()),step=workout.queue[workout.last];workout.restFrom=0;workout.restPaused=0;
  if(!sec||!step)return;
  const v=workoutValue(step);
  if(Array.isArray(v)){v[2]=sec;logTouch(step.it.ex.id);}
}
/* o.recorded — только что записан подход: диктору «Подход записан. Отдых 1 мин 30 с. Далее: …»; o.quick — записан кнопкой
   экрана отдыха: фокус остаётся на ней */
function workoutShowRest(o={}){
  /* 4.126 (Артём Н1): после последнего подхода упражнения «Записать следующий подход» нет, и под пальцем — «Перейти к подходу»,
     «Исправить последнюю запись», «Завершить тренировку»: второе касание двойного нажатия — та же защита, что у неё */
  holdStop();TapGuard.mark(undefined,WV_QUICK_GUARD);$('#wv-active').hidden=true;$('#wv-rest').hidden=false;$('#wv-finish').hidden=true;wvName('wv-rest-heading');RestAlarm.paintButton($('#wv-sound'));RestAlarm.paintPrefs();
  const next=workout.queue[workout.next];
  $('#wv-next-name').textContent=next.it.name;$('#wv-next-detail').textContent=`${setLabel(next)} · ${stepDose(next.it,next.k)}${next.it.ex.kind?'':' '+repsWord(planReps(next.it.rx,next.k))}`;
  workoutNextPlates(next);
  $('#wv-rest-note').textContent=workout.sideNote||restNote();workout.sideNote='';workout.restOver=null;paintRestPause();workoutTick();
  const w=workout;w.restAt=Infinity;afterPaint(()=>{if(workout===w&&w.restAt===Infinity)w.restAt=Date.now();}); /* WV_SOUND_GUARD */
  /* экран отдыха — с начала, фокус на «Перейти к подходу»; при крупном масштабе кнопка докручивается в окно, а таймер
     остаётся сверху (.wv-rest-clock прилипает к верху — 40-workout-flow.css) */
  paintQuick();paintWorkoutEnd();
  /* крупный шрифт (Галина 3): «Записать следующий подход» тоже докручивается в окно — она сразу под «Перейти к подходу» */
  $('#workout-view').scrollTop=0;const quick=$('#wv-quick'),hasQuick=quick&&!quick.hidden,go=o.quick&&hasQuick?quick:$('#wv-continue');go.focus({preventScroll:true});
  (hasQuick?quick:go).scrollIntoView({block:'nearest'});if(go!==quick)go.scrollIntoView({block:'nearest'});
  if(o.recorded){
    wvSay(`${typeof o.quick==='string'?'Записан следующий подход: '+o.quick:'Подход записан'}. ${'Отдых'} ${fmtRest(workout.restTotal)}. ${'Далее:'} ${stepSay(next)}.`);
  }
}
/* ---------- «Подход выполнен» прямо на экране отдыха (Руслан 9) ----------
   После 4.108 подход по заданию — два нажатия: «Подход выполнен» и после отдыха «Перейти к подходу». Теперь следующий подход
   того же веса и повторов записывается с экрана отдыха одним нажатием: кнопка «Подход выполнен: 200 кг × 3» под «Перейти к
   подходу». Она есть, только когда числа известны и уже подтверждены в этой тренировке: у упражнения сегодня записан хотя бы
   один подход, вес и повторы следующего стоят в полях без вопросов (не удержание, не «Л/П отдельно», нет сомнений в весе).
   Первый подход упражнения — всегда через его экран: там разминка, техника и подсказка по весу. Нажатие — то же, что
   «Перейти к подходу» и «Подход выполнен» подряд: любая заминка (другая вкладка записала подход, вопрос о весе) оставляет
   человека на экране подхода с объяснением. Нажатие в первые 1,5 с отдыха не считается — двойное касание не запишет подход,
   которого не было.
   4.114 (решение владельца по вопросу 4 плана qa-plan-4.112.md; Елена 7, Руслан 5, 7, 15, 16, Артём 3, 16, Майк 2, 5,
   Галина 3, Кира 2): кнопка — «Записать следующий подход: 40 кг × 9», а не «Подход выполнен» (те же слова, что человек
   только что нажал, звали нажать ещё раз). Числа — последнего записанного подхода этого упражнения в этой тренировке
   (повторы переносятся так же, как вес: carriedReps); у плана с разным весом или повторами по подходам (пирамида
   60 / 100 / 140 / 160) — следующая ступень плана. Повторы переносятся и в поля, поэтому кнопка есть и в первой тренировке,
   со второго подхода упражнения. Отдых после неё пишется в журнал: от записи прошлого подхода до нажатия (столько и
   прошло между подходами). Первые 1,5 с кнопка видно выключена (aria-disabled): нажатие тогда не записывает подход.
   Автопереход по концу отдыха не выбран: он уводил бы экран из-под рук и у диктора, а фактический отдых (журнал 4.108)
   считается до нажатия «Перейти к подходу» — без нажатия он стал бы равен плановому. */
const WV_QUICK_GUARD=1500;
function workoutQuickSet(){
  if(!workout||!(workout.next>=0))return null;
  const s=workout.queue[workout.next];if(!s||workoutValue(s))return null;
  const it=s.it,ex=it.ex;
  if(isHold(ex)||cardioMin(it,s.k)||lrOn(ex)||!workoutSetsOf(ex.id).filter(Boolean).length)return null;
  const sg=suggest(it),prev=sg.prev?.s[s.k]||sg.prev?.s.filter(Boolean).slice(-1)[0],D=workoutDefaults(s,sg,prev);
  /* 4.126: в полях подхода повторов больше нет (только вписанные), а здесь — как раньше: вписанное, иначе число прошлого
     подхода, иначе ступень плана; оно написано на кнопке */
  const reps=String(D.reps).trim()||D.carry||D.aim;
  if(!String(reps).trim())return null;
  const r=readSetInput(loadType(ex)==='none'?'':D.kg,reps,ex);
  if(r.bad||setDoubt(it,[r.kg],[r.reps],s.k))return null;
  /* числа — как в полях подхода (вес — в выбранной единице) */
  /* say — для диктора: «14 повторов», а не «14 повт.» с точкой перед точкой фразы (Галина 9: «14 повт.. Отдых») */
  return{s,kg:String(D.kg).trim(),reps,text:r.kg!=null?`${withW(String(D.kg).trim())} × ${reps}${isDist(ex)?' '+distUnit(parseNum(reps)):''}`:`${reps} ${ex.kind==='time'?'с':ex.kind==='dist'?distUnit(parseNum(reps)):'повт.'}`,say:r.kg==null&&!ex.kind?`${reps} ${repsWord(reps)}`:null};
}
function paintQuick(){
  const b=$('#wv-quick'),note=$('#wv-quick-note');if(!b)return;
  const q=workoutQuickSet();b.hidden=!q;if(note)note.hidden=!q;
  if(q){const t=`${'Записать следующий подход:'} ${q.text}`;if(b.textContent!==t)b.textContent=t;}
  workout.quickText=q?(q.say||q.text):'';
  /* защита считается от показа экрана отдыха (после перерисовки, Артём 1): до этого — выключена */
  const w=workout,mark=w.quickMark=(w.quickMark||0)+1;w.quickAt=Infinity;b.setAttribute('aria-disabled','true');clearTimeout(w.quickT);
  afterPaint(()=>{if(workout!==w||w.quickMark!==mark)return;w.quickAt=Date.now();w.quickT=setTimeout(()=>{if(workout===w&&w.quickMark===mark)b.removeAttribute('aria-disabled');},WV_QUICK_GUARD);});
}
/* 4.120 (Галина 1): при шрифте 200 % второе касание двойного «Подход выполнен» (через ~0,9 с) попадало в «Звук таймеров»
   уже открытого экрана отдыха — звук выключался, сигнала и слов в конце отдыха не было. Защита TapGuard (0,5 с) к тому времени
   кончалась. Как у «Записать следующий подход»: первые 1,5 с после показа отдыха (от перерисовки) нажатие на переключатель
   звука не считается. Остальные кнопки отдыха — как были (TapGuard) */
const WV_SOUND_GUARD=1500;
document.addEventListener('click',e=>{
  const b=e.target&&e.target.closest?e.target.closest('#wv-sound'):null;
  if(!b||!workout||$('#wv-rest').hidden||!(Date.now()-(workout.restAt||0)<WV_SOUND_GUARD))return;
  e.preventDefault();e.stopImmediatePropagation();
},true);
function workoutQuick(){
  const q=workout&&Date.now()-(workout.quickAt||0)>=WV_QUICK_GUARD?workoutQuickSet():null;if(!q)return;
  /* как «Перейти к подходу» (отдых — в запись прошлого подхода) и «Подход выполнен» подряд */
  const said=workout.quickText;
  workoutRestTaken();
  /* числа с кнопки — в поля (повторы в поле сами не подставляются с 4.126) */
  workoutShow(workout.next);workout.quick=said||true;if(loadType(q.s.it.ex)!=='none')$('#wv-kg').value=q.kg;$('#wv-reps').value=q.reps;
  try{commitWorkout();}finally{workout.quick=false;}
  /* запись не прошла (вопрос, ошибка) — человек на экране подхода: фокус уже на вопросе или поле; иначе — на названии */
  if(!$('#wv-active').hidden&&$('#wv-kg-ask').hidden&&!$('#wv-error').textContent)workoutAnnounceStep();
}
/* подход «Далее» уже записан другой вкладкой (Артём 13) — следующий несделанный после него; -1 — несделанных нет */
function workoutNextOpen(){
  const n=workout.next;if(n>=0&&workout.queue[n]&&!workoutValue(workout.queue[n]))return n;
  return workoutFirstOpen(workout.queue,n>=0?n:workout.index);
}
/* журнал изменила другая вкладка, а здесь — отдых: «Далее» и быстрая кнопка — по журналу (18a-data-keep.js: workoutOtherTab) */
function workoutRestOther(){
  if(!workout||$('#wv-rest').hidden||!(workout.next>=0))return;
  const n=workoutNextOpen();if(n===workout.next)return;
  if(n<0){workoutFinish();return;}
  const was=workout.queue[workout.next];workout.next=n;const next=workout.queue[n];
  $('#wv-next-name').textContent=next.it.name;$('#wv-next-detail').textContent=`${setLabel(next)} · ${stepDose(next.it,next.k)}${next.it.ex.kind?'':' '+repsWord(planReps(next.it.rx,next.k))}`;
  $('#wv-rest-note').textContent=`${'Подход'} ${was.k+1} ${'записан в другой вкладке.'} ${'Далее:'} ${stepSay(next)}.`;workoutNextPlates(next);
  paintQuick();saveWorkout();
}
/* после подхода: общий вес подхода, если он считается (внешний вес), и слабая сторона, если стороны отличались.
   fixed — запись исправили и вернулись на отдых: «Изменения сохранены: объём …», а не «Изменения сохранены. Результат
   сохранён: …» (два «сохранено» подряд, в английской версии — «Changes saved. Saved · …») */
function restNote(fixed){
  const step=workout.queue[workout.last],x=step&&workoutValue(step);
  if(!x)return fixed?'Изменения сохранены. Переходите дальше, когда будете готовы.':'Результат сохранён. Переходите дальше, когда будете готовы.';
  /* объём — по числам, что на экране (вписанное в другой единице — шагом снаряда в выбранной, Руслан 2) */
  const ex=step.it.ex,ses=workoutSession(step),impl=sessionImpl(ex,ses),t=setTonnage(ex,hereSet(x,ses&&ses.u,{ex,impl}),impl),w=weakSideNote(ex,{s:[x]});
  return (t>0?`${fixed?'Изменения сохранены: объём подхода':'Результат сохранён: объём подхода'} ${withW(fmtTon(t))}.`:fixed?'Изменения сохранены.':'Результат сохранён.')+(w?' '+w:'')+' Переходите дальше, когда будете готовы.';
}
/* общий вес упражнения за тренировку (продолженной — за все её дни) */
function workoutTonnage(ex){return workoutDays().reduce((a,d)=>a+sessionTonnage(ex,(LOG.data[ex.id]||[]).find(x=>x.d===d)),0);}
/* Отдых закончился — спокойно: без смены цвета экрана, заголовок «Можно продолжать», рядом с ним нейтральная отметка
   «Отдых окончен · +0:25» (время считает вверх), диктору — один раз «Можно продолжать» */
function paintRestPhase(over){
  if(!workout)return;workout.restOver=over;
  $('#wv-rest').classList.toggle('is-done',over);$('#wv-rest-done').hidden=!over;
  $('#wv-rest-say').textContent=over&&!workout.opening?'Можно продолжать':'';$('#wv-rest-minus').disabled=over;paintRestPause();
}
/* ⏸ — пауза отдыха: время стоит, сигналов нет; ▶ — дальше с того же места. После нуля паузы нет. Имя кнопки одно —
   «Пауза отдыха», нажата — отдых на паузе (как 🔔 «Звук таймеров») */
function paintRestPause(){
  if(!workout)return;
  const p=!!workout.restPaused,over=!!workout.restOver,b=$('#wv-rest-pause');
  $('#wv-rest-heading').textContent=over?'Можно продолжать':p?'Отдых на паузе':'Отдых';
  $('#wv-rest-over').textContent=p?'Время стоит — ▶ продолжит отдых':'';$('#wv-rest').classList.toggle('is-paused',p);
  if(b){b.setAttribute('aria-pressed',String(p));b.innerHTML=uiIcon(p?'play':'pause');b.disabled=over&&!p;}
}
function workoutRestPause(){
  const now=Date.now(),r=restPauseToggle(workout.restUntil,workout.restPaused,now);
  if(r.end===workout.restUntil&&r.paused===workout.restPaused)return;
  workout.restUntil=r.end;workout.restPaused=r.paused;
  if(r.paused)RestAlarm.cancel();else RestAlarm.arm(r.end,{from:workout.restFrom||undefined});
  $('#wv-rest-say').textContent=r.paused?'Отдых на паузе':'Отдых продолжается';
  paintRestPause();saveWorkout();workoutTick();
}
/* ---------- «Завершить тренировку» раньше, чем сделаны все подходы (4.122, владелец, п. 3) ----------
   Итог появлялся только при 100 %: закончить раньше можно было, лишь пропустив по очереди все оставшиеся упражнения. Теперь
   под «Исправить последнюю запись» на экране подхода и на экране отдыха — тихая строка «Завершить тренировку» (есть, когда
   записан хотя бы один подход и сделано не всё; ничего не записано — хватает «К плану»). Касание — переспрос на месте строки
   «Сделано 7 из 10. Завершить тренировку?» с «Завершить» и «Отмена» (второе касание двойного нажатия попадает в текст вопроса,
   а не в кнопку); «Завершить» — итог «Выполнено 7 из 10 подходов…», в плане — «Тренировка завершена ✓ · 7 из 10 подходов». */
function paintWorkoutEnd(){
  if(!workout)return;
  const c=workoutCount(),on=c.done>0&&c.done<c.total;
  for(const box of document.querySelectorAll('.wv-end')){box.hidden=!on;box.querySelector('[data-wv-end="ask"]').hidden=false;box.querySelector('.wv-ask').hidden=true;}
}
function workoutEndTap(t){
  const box=t.closest('.wv-end'),how=t.dataset.wvEnd;if(!box)return;
  if(how==='ask'){
    const c=workoutCount();if(!(c.done<c.total)){workoutFinish();return;}
    box.querySelector('.wv-ask-t').textContent=workoutEndAsk(c.done,c.total);t.hidden=true;box.querySelector('.wv-ask').hidden=false;
    TapGuard.mark('moved');box.querySelector('[data-wv-end="no"]').focus();box.querySelector('.wv-ask').scrollIntoView({block:'nearest'});wvSay(workoutEndAsk(c.done,c.total));return;
  }
  if(how==='no'){paintWorkoutEnd();box.querySelector('[data-wv-end="ask"]').focus();return;}
  if(how==='yes'){holdStop();workoutCapture();workoutFinish();}
}
/* открыт ли переспрос «Завершить тренировку?» — Esc закрывает его, а не экран тренировки */
function workoutEndOpen(){const a=[...document.querySelectorAll('.wv-end .wv-ask')].find(x=>!x.hidden);return a?a.closest('.wv-end'):null;}
function workoutFinish(){
  TapGuard.mark(undefined,WV_QUICK_GUARD);if(!Number.isFinite(workout.dur)){const now=Date.now();workout.endAt=now;workout.dur=workoutDuration(now);}
  workout.restUntil=0;workout.restFrom=0;workout.restPaused=0;workout.next=-1;workout.ended=true;RestAlarm.cancel();holdStop();paintRestPhase(false);$('#wv-active').hidden=true;$('#wv-rest').hidden=true;$('#wv-finish').hidden=false;wvName('wv-finish-heading');
  const skip=new Set(workout.skipped),its=[...new Map(workout.queue.map(s=>[s.it.ex.id,s.it])).values()],doneOf=id=>workout.queue.filter(s=>s.it.ex.id===id&&workoutValue(s)).length;
  /* заменённые в тренировке упражнения с записанными подходами — тоже в итогах */
  const inQ=new Set(its.map(it=>it.ex.id)),days=workoutDays(),gone=workout.gone.filter(g=>!inQ.has(g.id)&&EXI[g.id]).map(g=>({ex:EXI[g.id],name:g.name||EXI[g.id].name,n:g.ks.filter(k=>wkSet(LOG.data,g.id,k,days)).length})).filter(g=>g.n);
  const rows=its.map(it=>({ex:it.ex,name:it.name,n:doneOf(it.ex.id),skip:skip.has(it.ex.id)})).concat(gone.map(g=>({...g,swapped:true})));
  const n=rows.reduce((a,r)=>a+r.n,0),worked=rows.filter(r=>r.n).length,tons=rows.map(r=>r.n?workoutTonnage(r.ex):0),total=tons.reduce((a,b)=>a+b,0);
  /* закончили раньше («Завершить тренировку», 4.122) — итог честно: «Выполнено 7 из 10 подходов…», у упражнения — «2 из 4» */
  const cnt=workoutCount(),part=cnt.done<cnt.total,planned=id=>workout.queue.filter(s=>s.it.ex.id===id).length;
  $('#wv-finish-text').textContent=(part?`Выполнено ${doneOfText(n,cnt.total)} в ${worked} ${plural(worked,'упражнении','упражнениях','упражнениях')}.`:`Выполнено ${n} ${plural(n,'подход','подхода','подходов')} в ${worked} ${plural(worked,'упражнении','упражнениях','упражнениях')}.`)+(total>0?` Объём — ${withW(fmtTon(total))}.`:'');
  /* 4.125 (Михаил Аркадьевич Н5): при лекарствах от давления — строка о заминке здесь, когда человек заканчивает (11l-health.js) */
  {const c=typeof finishCoolLine==='function'?finishCoolLine():'';$('#wv-finish-cool').textContent=c;$('#wv-finish-cool').hidden=!c;}
  Heart.finish();
  $('#wv-summary').innerHTML=rows.map((r,i)=>`<p><span>${esc(r.name)}${r.swapped?` <small>${'заменено'}</small>`:''}</span><strong>${tons[i]>0?`<small>${withW(fmtTon(tons[i]))}</small>`:''}${!r.n&&r.skip?`<small>${'пропущено'}</small>`:part&&!r.swapped&&!r.skip&&r.n<planned(r.ex.id)?`<small>${r.n} ${'из'} ${planned(r.ex.id)}</small>`:r.n+' ✓'}</strong></p>`).join('');saveWorkout();workoutTick();
  /* картинка итога для «Поделиться» (14c-share-card.js): дата, название, упражнения, подходы, объём — без пульса и веса тела */
  const wd=workout.days.length?workout.days[workout.days.length-1]:todayKey(),title=S.mode==='program'&&prog&&prog.days[S.day]?prog.days[S.day].name:titleFor();
  /* 4.116 (Кира 7, Руслан 21): и время тренировки, и лучший подход упражнения (14c-share-card.js: cardBest) */
  /* картинка итога (часть Б, cardTiles и cardSetsText в 14c-share-card.js): завершили раньше — «7 из 10 подходов», у упражнения —
     «2 из 4», как в итоге на экране; заменённое и пропущенное — без «из» */
  shareSummarySet({day:wd,title,n,worked,total,min:workoutMinutes(),of:part?cnt.total:0,rows:rows.map((r,i)=>({name:r.name,ex:r.ex,n:r.n,of:part&&!r.swapped&&!r.skip?planned(r.ex.id):0,ton:tons[i],skip:!r.n&&!!r.skip,best:r.n?cardBest(r.ex,workoutSetsOf(r.ex.id,{ex:r.ex})):null}))});
  /* диктор (Галина 2): фокус — на «Тренировка завершена», итог — вслух */
  /* 4.126 (Олег, Вера Н1): в программе на неделю — «Следующая: Ср · Всё тело Б» и «В календарь» (11n-week-days.js) */
  if(typeof weekFinishLine==='function')weekFinishLine();
  /* 4.126 (Артём Н5): пропущенное «Пропустить» и не сделанное — в конце вопрос «Пропущено: … Сделать сейчас?» (finishSkipLine);
     закончили раньше кнопкой «Завершить тренировку» — без вопроса: так решили сами */
  const offer=finishSkipLine(!part);
  $('#workout-view').scrollTop=0;$('#wv-finish-heading').focus({preventScroll:true});wvSay(`${'Тренировка завершена.'} ${$('#wv-finish-text').textContent}`+(offer?' '+offer:''));
}
/* 4.119 (Елена 1, решение владельца 03.12.2026, вопрос 4): «Пропустить» на последнем упражнении — та же строка «Пропущено: …
   Вернуть / Больно», что на следующем упражнении, только на экране итога над списком упражнений: тренировка закрывается, а
   отметить «Больно» (заменить или убрать из плана) или вернуть упражнение ещё можно. Новых кнопок нет: строка и выбор после
   «Больно» — те же элементы, их переносят на экран итога и обратно (workoutShow → paintExerciseTools → skipLineHome) */
function skipLineHome(){
  const line=$('#wv-skip-line'),box=$('#wv-pain-box'),skip=$('#wv-skip'),pick=$('#wv-swap-pick'),same=$('#wv-same-line');
  if(line&&skip&&line.previousElementSibling!==skip)skip.after(line);
  if(same&&line&&line.nextElementSibling!==same)line.after(same);
  if(box&&pick&&box.nextElementSibling!==pick)pick.before(box);
}
/* 4.126 (Артём Н5: «тренажёр занят — сделать позже»): упражнения, пропущенные кнопкой «Пропустить» (workout.later), не
   отмеченные «Больно» и с несделанными подходами, — в конце тренировки та же строка на экране итога с вопросом: «Пропущено:
   Жим ногами. Сделать сейчас?» и кнопкой «Сделать сейчас» (это «Вернуть»: упражнение снова в тренировке, на экране — его
   подход). Второй кнопки рядом с «Пропустить» нет: «Пропустить» и есть «сделать позже» — в конце спросим; не нужно —
   «Вернуться к плану». Несколько пропущенных — одним вопросом, «Сделать сейчас» возвращает все (по порядку тренировки) */
function workoutLaterOpen(){
  if(!workout)return [];
  const marked=new Set(ensurePain(S).log.filter(x=>x.d===todayKey()).map(x=>x.id)),first=id=>workout.queue.findIndex(s=>s.it.ex.id===id);
  return [...new Set(workout.later||[])].filter(id=>workout.skipped.includes(id)&&!marked.has(id)&&workout.queue.some(s=>s.it.ex.id===id&&!workoutValue(s))).sort((a,b)=>first(a)-first(b));
}
/* строка на экране итога; ask — спросить о пропущенных (тренировка дошла до конца). Возвращает вопрос для диктора или '' */
function finishSkipLine(ask){
  const f=workout.finSkip,line=$('#wv-skip-line'),later=ask?workoutLaterOpen():[];
  const fOn=!!f&&workout.skipped.includes(f.id),painF=fOn&&ensurePain(S).log.some(x=>x.id===f.id&&x.d===todayKey());
  if(!line||(!fOn&&!later.length)){workout.finSkip=null;skipLineHome();if(line&&$('#wv-active').hidden)line.hidden=true;return '';}
  painBoxToggle(false);
  $('#wv-summary').before(line,$('#wv-pain-box'));if($('#wv-same-line'))line.after($('#wv-same-line'));
  const un=$('#wv-unskip');un.removeAttribute('data-ids');
  if(fOn&&(painF||!later.length)){
    $('#wv-skip-t').textContent=`${'Пропущено:'} ${f.name}.`;un.textContent='Вернуть';un.dataset.id=f.id;$('#wv-pain').dataset.id=f.id;$('#wv-pain').hidden=painF;line.hidden=false;return '';
  }
  const names=later.map(painName),q=`${'Пропущено:'} ${names.join(', ')}. ${'Сделать сейчас?'}`;
  $('#wv-skip-t').textContent=q;un.textContent='Сделать сейчас';un.dataset.id=later[0];if(later.length>1)un.dataset.ids=later.join(' ');
  $('#wv-pain').dataset.id=later[0];$('#wv-pain').hidden=later.length>1;line.hidden=false;
  return q;
}
function workoutTick(){
  if(!workout)return;
  const now=Date.now(),c=workoutCount();$('#wv-progress').max=Math.max(1,c.total);$('#wv-progress').value=c.done;$('#wv-progress-label').textContent=doneOfText(c.done,c.total);
  /* время тренировки — сколько открыт её экран (14a-workout-flow.js): в плане и между днями не идёт */
  /* «в тренировке» на узкой шапке не показывается (4.126, Артём Н6: шапка в две строки — 54-workout-4126b.css) */
  const elapsed=workoutMinutes(now),elT=elapsed?`${elapsed} ${'мин'}<span class="wv-el-x"> ${'в тренировке'}</span>`:'';if($('#wv-elapsed').innerHTML!==elT)$('#wv-elapsed').innerHTML=elT;
  if(!$('#wv-rest').hidden){
    /* отдых «до пульса» может сдвинуть workout.restUntil; на паузе отдых стоит — пульс только показывается (Heart.paint) */
    if(!workout.restPaused)Heart.restTick(now);
    const v=restView(workout.restUntil,restClock(workout.restPaused,now));RestAlarm.poll(now);
    if($('#wv-rest-time').textContent!==v.text)$('#wv-rest-time').textContent=v.text;
    if(v.over!==workout.restOver)paintRestPhase(v.over);
  }
  if(workout.hold&&!$('#wv-active').hidden)paintHold(now);
  /* время на экране — в хранилище и без нажатий (страницу могут выгрузить в фоне) */
  if(workout.openAt&&now-(workout.savedAt||0)>15000)saveWorkout();
}

/* ---------- таймер удержания (планка, боковая планка, «стульчик», вис, «лодочка») ----------
   «Старт» → 3-2-1 → отсчёт до цели со звуком на нуле → счёт вверх «+7 с»; «Стоп» пишет секунды в поле и отмечает подход,
   как «Подход выполнен». Боковая планка — левая, пауза 10 с, правая в одном подходе; записывается слабая сторона.
   Фазы и времена — по меткам нажатий (holdState в 12a-set-timers.js). */
function holdSetup(s,sg){
  const it=s.it,ex=it.ex;RestAlarm.hush();
  if(!isHold(ex)){workout.hold=null;$('#wv-hold').hidden=true;$('#wv-done').classList.remove('wv-secondary');$('#wv-done').disabled=false;return;}
  const sug=sg.reps[s.k]??sg.reps[sg.reps.length-1],T=holdTarget(it.rx.reps,sug);
  workout.hold={target:T,sides:ex.uni?2:1,h:null,last:null};
  $('#wv-hold').hidden=false;$('#wv-done').classList.add('wv-secondary');RestAlarm.paintButton($('#wv-hold-sound'));
  $('#wv-hold-goal').textContent=T.from==='log'?`Цель ${holdText(T.sec)} — по журналу (план ${it.rx.reps})`:`Цель ${holdText(T.sec)} — нижняя граница плана ${it.rx.reps}`;
  paintHold();
}
function paintHold(now=Date.now()){
  const H=workout?.hold;if(!H)return;
  const st=H.h?holdState(H.h,now):null,two=H.sides===2,sideName=i=>i?'Правая':'Левая';
  let mode,time,btn,cls='';
  if(!st){mode=two?'Левая, затем правая':'Таймер удержания';time=holdText(H.target.sec);btn='Старт';}
  else if(st.phase==='lead'){mode='Приготовьтесь';time=String(st.count);btn='Отмена';cls='is-lead';}
  else if(st.phase==='switch'){mode='Смена стороны';time=String(st.count);btn='Правая — сейчас';cls='is-lead';}
  else if(st.phase==='hold'){mode=(two?sideName(st.side)+' · ':'')+(st.mode==='to'?(two?'до цели':'До цели'):(two?'сверх цели':'Сверх цели'));time=st.mode==='to'?holdText(st.left):holdText(st.over,true);btn='Стоп';cls=st.mode==='over'?'is-over':'is-run';}
  else{mode='Записано';time=holdText(st.value);btn='Старт заново';}
  let sides='';
  if(two&&st){
    const r=st.results;
    sides=st.phase==='done'?`Левая ${holdText(r[0])}, правая ${holdText(r[1])} — записывается слабая сторона: ${holdText(st.value)}`
      :st.phase==='switch'?`Левая ${holdText(r[0])} · правая — через ${st.count} с`:r.length?`Левая ${holdText(r[0])} · правая идёт`:'';
  }
  const box=$('#wv-hold');box.className='wv-hold'+(cls?' '+cls:'');
  if($('#wv-hold-mode').textContent!==mode)$('#wv-hold-mode').textContent=mode;
  /* единица «с» — мельче числа и не моноширинная, иначе «30  с» расползается */
  const tEl=$('#wv-hold-time');if(tEl.textContent!==time){const i=time.lastIndexOf(' ');if(i>0){const u=document.createElement('span');u.className='wv-hold-unit';u.textContent=time.slice(i);tEl.replaceChildren(time.slice(0,i),u);}else tEl.textContent=time;}
  if($('#wv-hold-sides').textContent!==sides){$('#wv-hold-sides').textContent=sides;$('#wv-hold-sides').hidden=!sides;}
  const go=$('#wv-hold-go');if(go.textContent!==btn)go.textContent=btn;
  const running=!!st&&st.phase!=='done';go.classList.toggle('is-stop',running);$('#wv-hold-reset').hidden=!running||st.phase==='lead';$('#wv-done').disabled=running;
  /* вибрация (Android) на «пошли» и на достижении цели — по смене фазы */
  const key=st?st.phase+(st.mode||'')+st.side:'idle';
  if(H.last!==key){
    if(st?.phase==='hold'&&(st.mode==='over'?H.last===`holdto${st.side}`:/^(lead|switch)/.test(H.last||''))){
      RestAlarm.buzz(st.mode==='over'?'end':'go');
      /* диктор (Галина 17): отсчёт и конец удержания — словами, не только сигналом */
      wvSay(st.mode==='over'?`${'Цель достигнута:'} ${holdText(H.target.sec)}. ${'«Стоп» запишет подход.'}`:(two?sideName(st.side)+'. ':'')+'Удержание началось.');
    }
    else if(st?.phase==='switch'&&H.last!==key)wvSay('Смена стороны.');
    H.last=key;
  }
}
function holdGo(){
  const H=workout?.hold;if(!H)return;
  const now=Date.now();
  if(!H.h||holdState(H.h,now).phase==='done'){RestAlarm.unlock();H.h=holdNew(now,H.target.sec,H.sides);H.last=null;RestAlarm.cue(holdCues(H.h));$('#wv-error').textContent='';paintHold(now);return;}
  const r=holdPress(H.h,now);
  if(r.action==='cancel'){H.h=null;RestAlarm.hush();}
  else if(r.action==='done'){H.h=r.h;RestAlarm.hush();holdCommit();return;}
  else if(r.h){H.h=r.h;RestAlarm.cue(holdCues(H.h));}
  paintHold(now);
}
/* «Стоп» последней стороны: секунды — в поле подхода, дальше — как «Подход выполнен» */
function holdCommit(){
  const H=workout.hold,st=holdState(H.h,Date.now());paintHold();
  if(!(st.value>0)){H.h=null;paintHold();$('#wv-error').textContent='Таймер остановлен в первую секунду — подход не записан.';return;}
  /* обе стороны — в поле сторон подхода (основное — слабая); при «Л/П отдельно» — в поля левой и правой */
  if(H.sides===2&&lrOn(workout.queue[workout.index].it.ex)){$('#wv-reps-l').value=String(st.results[0]);$('#wv-reps-r').value=String(st.results[1]);}
  else{$('#wv-reps').value=String(st.value);$('#wv-reps').removeAttribute('aria-invalid');workout.holdPair=H.sides===2?[st.results[0],st.results[1]]:null;}
  workout.sideNote=H.sides===2?`Записано ${holdText(st.value)} — время слабой стороны (левая ${holdText(st.results[0])}, правая ${holdText(st.results[1])}).`:'';
  commitWorkout();
}
function holdStop(){if(workout?.hold){workout.hold.h=null;workout.hold.last=null;}RestAlarm.hush();}
/* ---------- «Заменить» и «Пропустить» под выбором упражнения ----------
   «Пропустить» — к следующему упражнению; пропущенное помечено в выборе и в итогах, в журнал ничего не пишется; на следующем
   упражнении строка «Пропущено: … Вернуть». Записанный подход пропущенного упражнения возвращает его в тренировку.
   «Заменить» — тот же список замен, что в карточке плана (swapOptions, 12c-swap.js): выбор меняет упражнение в плане
   (в карточке — «Заменено: … Вернуть») и в тренировке; записанные подходы прежнего упражнения остаются в журнале и
   считаются в прогрессе и итогах тренировки (workout.gone). */
function paintExerciseTools(){
  const s=workout.queue[workout.index],id=s.it.ex.id,self=workout.skipped.includes(id),u=workout.skipUndo;
  workout.skipUndo=null;workout.finSkip=null;skipLineHome();workoutSwapToggle(false);painBoxToggle(false);
  /* «Пропустить» — «сделать позже» (4.126): в строке сказано, что в конце о нём спросим (finishSkipLine) */
  const line=self?{id,text:'Упражнение пропущено.'}:u&&workout.skipped.includes(u.id)?{id:u.id,text:`${'Пропущено:'} ${u.name}. ${'В конце тренировки спросим, сделать ли его.'}`}:null;
  $('#wv-unskip').textContent='Вернуть';$('#wv-unskip').removeAttribute('data-ids');
  $('#wv-skip').hidden=self;$('#wv-skip-line').hidden=!line;
  /* «Больно» — у пропущенного, пока оно не отмечено (11g-gentle.js: painMark) */
  const marked=line&&ensurePain(S).log.some(x=>x.id===line.id&&x.d===todayKey());
  if(line){$('#wv-skip-t').textContent=line.text;$('#wv-unskip').dataset.id=line.id;$('#wv-pain').dataset.id=line.id;$('#wv-pain').hidden=!!marked;}
  /* «Пропущено и … — то же движение» после «Больно» (4.125) — на экране, который открылся сразу после него */
  const ps=workout.painSkip;workout.painSkip=null;paintSameLine(ps);
  /* название — заголовок #wv-title, выбор упражнения — прозрачный <select> поверх него (4.114: название один раз, Кира 2) */
}
/* «Пропустить» дважды подряд по ошибке (двойное касание, отчёт Артёма п. 4): второе нажатие в течение 0,7 с после первого
   не пропускает следующее упражнение — как «Подход выполнен», которое после записи сразу уводит на экран отдыха */
/* 4.126 (Артём Н5: через 600 мс пропущены два упражнения): защита — та же, что у «Записать следующий подход», и считается от
   перерисовки экрана следующего упражнения (на медленном телефоне сама смена экрана идёт 0,7–1 с), а касание в то же место
   не считается и по TapGuard */
const WV_SKIP_GUARD=1500;
function workoutSkip(){
  const now=Date.now();if(now-(workout.skipAt||0)<WV_SKIP_GUARD)return;
  const w=workout;w.skipAt=Infinity;afterPaint(()=>{if(w.skipAt===Infinity)w.skipAt=Date.now();});TapGuard.mark(undefined,WV_QUICK_GUARD);
  workoutCapture();
  const s=workout.queue[workout.index],id=s.it.ex.id;
  if(!workout.skipped.includes(id))workout.skipped.push(id);
  /* «сделать позже»: в конце тренировки — вопрос (4.126, finishSkipLine) */
  if(!workout.later.includes(id))workout.later.push(id);
  workoutOptions();
  const next=workoutFirstOpen(workout.queue,workout.index);
  /* последнее упражнение: итог и над ним «Пропущено: … Вернуть / Больно»; фокус и диктор — как у остальных упражнений
     («Пропущено: …», затем что теперь на экране) */
  if(next<0){workout.finSkip={id,name:s.it.name};workoutFinish();$('#wv-unskip').focus();wvSay(`${'Пропущено:'} ${s.it.name}. ${'Тренировка завершена.'} ${$('#wv-finish-text').textContent}`);return;}
  workout.skipUndo={id,name:s.it.name};workoutShow(next);$('#wv-unskip').focus();
  /* диктору — что пропущено и что теперь на экране (Елена 12: в живой области оставалось «Следующее: …» про пропущенное) */
  wvSay(`${'Пропущено:'} ${s.it.name}. ${'Следующее:'} ${stepSay(workout.queue[next])}.`);
}
/* «Пропустить → больно» (отчёт Елены п. 12): выбор «Заменить» или «Убрать из плана»; пометка в журнале дня, упражнение
   само в план не возвращается (S.pain, 11g-gentle.js), вернуть — в параметрах, «Беречь суставы» */
/* 4.125 (Елена Н4, Галина Ивановна Н2): выбор после «Больно» называет упражнение — он стоит под заголовком следующего, и «это
   упражнение» читалось как следующее; кнопки — с названием для диктора («Заменить: …», «Убрать из плана: …»: на экране уже есть
   «Заменить» текущего упражнения), а диктору — что больно и что можно сделать (раньше — тишина) */
const painName=id=>{const s=workout&&workout.queue.find(x=>x.it.ex.id===id);return s?s.it.name:EXI[id]?exNameHere(EXI[id]):'';};
function painBoxToggle(open,fromBack){
  const b=$('#wv-pain'),box=$('#wv-pain-box');if(!b||!box)return;
  if(open===undefined)open=b.getAttribute('aria-expanded')!=='true';
  const was=!box.hidden;b.setAttribute('aria-expanded',String(open));box.hidden=!open;
  /* «Назад» сворачивает выбор «Заменить / Убрать из плана», как список замен (4.122) */
  if(open&&!was)OverlayBack.open('wv-pain',()=>{painBoxToggle(false,true);$('#wv-pain')?.focus();});
  else if(!open&&was&&fromBack!==true)OverlayBack.closed('wv-pain');
  if(open){
    const id=b.dataset.id||'',name=painName(id);box.dataset.id=id;
    $('#wv-pain-h').innerHTML=`<b>${esc('Больно: {name} — не продолжайте это упражнение.'.replace('{name}',name))}</b> ${'Что с ним сделать?'}`;
    $('#wv-pain-swap').setAttribute('aria-label','Заменить: {name}'.replace('{name}',name));$('#wv-pain-off').setAttribute('aria-label','Убрать из плана: {name}'.replace('{name}',name));
    $('#wv-pain-swap').focus({preventScroll:true});box.scrollIntoView({block:'nearest',behavior:reduceMotion?'auto':'smooth'});
    if(!was)wvSay('Больно: {name} — не продолжайте. Заменить или убрать из плана?'.replace('{name}',name));
  }
}
/* 4.125 (Елена Н4 — «опасно»): «Больно» посреди тренировки — оставшиеся в ней упражнения того же движения и его тяжёлые варианты
   (painSame, 11g-gentle.js) пропускаются сразу, а не после её закрытия: следующим заданием шёл «Ягодичный мостик» сразу после
   «Больно» в «Ягодичном мостике с мини-петлёй». Записанные подходы остаются; «Вернуть» возвращает их в эту тренировку */
function workoutPainSkipSame(id){
  const same=new Set(typeof painSame==='function'?painSame(id):[]);
  const ids=[...new Set(workout.queue.filter(s=>same.has(s.it.ex.id)&&!workoutValue(s)&&!workout.skipped.includes(s.it.ex.id)).map(s=>s.it.ex.id))];
  if(!ids.length)return null;
  workout.skipped.push(...ids);workoutOptions();saveWorkout();
  return {id,ids,names:ids.map(painName)};
}
const sameLineText=ps=>(ps.ids.length>1?'Пропущены и {names} — то же движение.':'Пропущено и {names} — то же движение.').replace('{names}',ps.names.map(n=>`«${n}»`).join(', '));
function paintSameLine(ps){
  const line=$('#wv-same-line');if(!line)return;
  const live=ps&&ps.ids.some(x=>workout.skipped.includes(x));line.hidden=!live;
  if(live){$('#wv-same-t').textContent=sameLineText(ps);$('#wv-same-back').dataset.ids=ps.ids.join(' ');}
}
/* «Вернуть» у строки «Пропущено и …»: эти упражнения — снова в тренировке, на экране — первое из них */
function workoutSameBack(t){
  const ids=String(t.dataset.ids||'').split(' ').filter(Boolean);if(!ids.length)return;
  workout.skipped=workout.skipped.filter(x=>!ids.slice(1).includes(x));$('#wv-same-line').hidden=true;
  workoutUnskip(ids[0]);
}
/* куда после «Больно»: текущее упражнение пропущено вместе с тем же движением — к следующему несделанному, нечего — итог */
function workoutPainMove(ps,pained){
  const id=workout.queue[workout.index].it.ex.id,leave=(ps&&ps.ids.includes(id))||(id===pained&&workout.skipped.includes(id));
  if($('#wv-active').hidden||!leave){paintSameLine(ps);return;}
  const next=workoutFirstOpen(workout.queue,workout.index);
  if(next<0){workout.finSkip={id:pained,name:painName(pained)};workoutFinish();paintSameLine(ps);return;}
  workout.painSkip=ps;workoutShow(next);
}
function workoutPainOff(){
  const id=$('#wv-pain-box').dataset.id;if(!id||!EXI[id])return;
  painMark(id,'removed',todayKey(),null,true);painBoxToggle(false);$('#wv-pain').hidden=true;
  const same=typeof painSameLine==='function'?painSameLine(id):'';
  const msg='Убрано из плана: {name}. Само оно не вернётся; вернуть — в параметрах, «Беречь суставы».'.replace('{name}',exNameHere(EXI[id]))+(same?' '+same:'');
  /* то же движение, оставшееся в этой тренировке, — пропущено (4.125) */
  const ps=workoutPainSkipSame(id);workoutPainMove(ps,id);
  wvStatus(msg,false);wvSay(msg+(ps?' '+sameLineText(ps):''));
  /* на экране итога строки под «Подход выполнен» не видно — сказанное остаётся в строке «Пропущено: …» */
  if(!$('#wv-finish').hidden){$('#wv-skip-t').textContent=msg;$('#wv-pain').hidden=true;$('#wv-unskip').textContent='Вернуть';$('#wv-unskip').removeAttribute('data-ids');$('#wv-finish-close').focus();}
  else (ps&&!$('#wv-same-line').hidden?$('#wv-same-back'):$('#wv-skip')).focus();
}
function workoutPainSwap(){
  const id=$('#wv-pain-box').dataset.id;if(!id)return;
  const i=workout.queue.findIndex(x=>x.it.ex.id===id&&!workoutValue(x)),j=i>=0?i:workout.queue.findIndex(x=>x.it.ex.id===id);if(j<0)return;
  painBoxToggle(false);workout.painFrom=id;workout.ended=false;workoutShow(j);workoutSwapToggle(true);
  /* диктору — к какому упражнению открыта замена (4.125, Галина Ивановна Н2: заголовок менялся молча) */
  const n=$('#wv-swap-pick').querySelectorAll('[data-wv-swap]').length,name=painName(id);
  wvSay(n?'Замена для «{name}»: вариантов — {n}. Выберите один.'.replace('{name}',name).replace('{n}',n):'Замены для «{name}» нет: уберите его из плана.'.replace('{name}',name));
}
/* 4.120 (Галина Ивановна 4): «Вернуть» — фокус на «Пропустить» вернувшегося упражнения, и диктору — что оно вернулось
   и задание (раньше — тишина) */
function workoutUnskip(id){
  if(!id)return;
  workout.skipped=workout.skipped.filter(x=>x!==id);workout.ended=false;workoutOptions();
  const i=workout.queue.findIndex(x=>x.it.ex.id===id&&!workoutValue(x));
  workoutShow(i>=0?i:Math.max(0,workout.queue.findIndex(x=>x.it.ex.id===id)));$('#wv-skip').focus();
  const s=workout.queue[workout.index];wvSay(`${'Возвращено:'} ${stepSay(s)}. ${workoutValue(s)?'Этот подход уже записан.':`${'Задание:'} ${$('#wv-target').textContent}.`}`);
}
/* 4.122 (план, п. 4 — Вера 2): список «Чем заменить» и выбор после «Больно» — со своей записью в истории (12d-back.js): системная
   «Назад» сворачивает их, а не закрывает тренировку; свернули кнопкой, Esc или выбором — запись снимается. fromBack — свёрнуто
   «Назад»: запись уже снята */
function workoutSwapToggle(open,fromBack){
  const b=$('#wv-swap'),box=$('#wv-swap-pick');if(!b||!box)return;
  if(open===undefined)open=b.getAttribute('aria-expanded')!=='true';
  b.setAttribute('aria-expanded',String(open));
  if(!open){if(!box.hidden){box.hidden=true;box.replaceChildren();if(fromBack!==true)OverlayBack.closed('wv-swap');}return;}
  const cur=workout.queue[workout.index].it;
  box.innerHTML=swapPickHtml(cur,{attr:'data-wv-swap',hid:'wv-swap-pick-h'});box.hidden=false;TapGuard.mark('moved');
  /* после «Больно» замены нет — «Убрать из плана» прямо здесь (4.125, решение владельца: нет облегчённого или другого — «Убрать») */
  if(workout.painFrom===cur.ex.id&&!box.querySelector('[data-wv-swap]'))box.insertAdjacentHTML('beforeend',`<button type="button" class="place cp-pick-i" data-wv-pain-rm="${cur.ex.id}">${esc('Убрать из плана: {name}'.replace('{name}',cur.name))}</button>`);
  OverlayBack.open('wv-swap',()=>{workoutSwapToggle(false,true);$('#wv-swap').focus();});
  const first=box.querySelector('[data-wv-swap], [data-swap-all], [data-wv-pain-rm]');if(first)first.focus({preventScroll:true});
  box.scrollIntoView({block:'nearest',behavior:reduceMotion?'auto':'smooth'});
}
function workoutSwap(nextId){
  const it=workout.queue[workout.index].it,from=it.ex.id;
  workoutCapture();
  /* замена после «Больно»: пометка в журнале и прежнее упражнение — вне подбора */
  const pain=workout.painFrom===from;workout.painFrom=null;
  if(pain)painMark(from,'swapped',todayKey(),nextId,true);
  if(!swapSet(it.slot,nextId))return;
  /* план за окном тренировки: в карточке — «Заменено: … → … Вернуть»; тренировка при этом не закрывается (stopFigures) */
  workoutReplanning=true;try{renderPlan();}finally{workoutReplanning=false;}
  const queue=workoutQueue(plan),r=wkRequeue(workout.queue,queue,workout,{from,name:it.name,value:workoutValue});
  workout.queue=queue;workout.stamp=workoutStamp(queue);workout.last=r.last;workout.gone=wkAddGone(workout.gone,r.gone);
  workout.skipped=workout.skipped.filter(x=>x!==from);workoutOptions();
  const i=queue.findIndex(x=>x.it.ex.id===nextId&&!workoutValue(x)),j=Math.max(0,i>=0?i:queue.findIndex(x=>x.it.ex.id===nextId));
  /* после «Больно» — и то же движение, оставшееся в тренировке, пропущено (4.125) */
  const ps=pain?workoutPainSkipSame(from):null;
  workout.painSkip=ps;workoutShow(j);
  wvStatus(`${'Заменено:'} ${it.name} → ${queue[j].it.name}.`+(r.gone?` ${'Записанные подходы остаются в журнале.'}`:'')+(ps?' '+sameLineText(ps):''),true);
  $('#wv-swap').focus();
}
function setupWorkout(){
  $('#wv-form').addEventListener('submit',commitWorkout);
  /* 4.126: экран подхода подгоняется заново, когда меняется высота его частей (ошибка, блины, вопрос, шрифт) или окна; при
     прокрутке — какие части блока у нижнего края прилипают (workoutFit) */
  {const v=$('#workout-view'),again=()=>{if(workout&&v.open&&!$('#wv-active').hidden)workoutFitSoon();};
   v.addEventListener('scroll',()=>{if(workout&&workout.pin&&!$('#wv-active').hidden)wvStuckPaint();},{passive:true});
   addEventListener('resize',again);
   if(typeof ResizeObserver==='function'){const ro=new ResizeObserver(again);for(const id of ['wv-hold','wv-one','wv-lr-fields','wv-plates','wv-error','wv-kg-ask','wv-done','wv-title']){const e=$('#'+id);if(e)ro.observe(e);}}}
  /* строка «Пропущено и … — то же движение. Вернуть» (4.125) — рядом со строкой «Пропущено: …» */
  $('#wv-skip-line')?.insertAdjacentHTML('afterend',`<p id="wv-same-line" class="sw-done wv-skip-line" hidden><span id="wv-same-t"></span><button type="button" id="wv-same-back" class="sw-undo" aria-describedby="wv-same-t">${'Вернуть'}</button></p>`);
  /* 4.122 (п. 3): «Завершить тренировку» — под «Исправить последнюю запись» на экране подхода и на экране отдыха (paintWorkoutEnd) */
  for(const [at,sel] of [['set','#wv-undo-set'],['rest','#wv-undo']])$(sel)?.insertAdjacentHTML('afterend',`<div class="wv-end" id="wv-end-${at}" hidden><button type="button" class="wv-link wv-end-b" data-wv-end="ask">${'Завершить тренировку'}</button><div class="wv-ask" role="group" aria-labelledby="wv-end-${at}-t" hidden><p class="wv-ask-t" id="wv-end-${at}-t"></p><div class="wv-ask-b"><button type="button" class="wv-ask-yes" data-wv-end="yes">${'Завершить'}</button><button type="button" class="wv-ask-fix" data-wv-end="no">${'Отмена'}</button></div></div></div>`);
  for(const id of ['wv-kg','wv-reps','wv-kg-l','wv-reps-l','wv-kg-r','wv-reps-r'])$('#'+id).addEventListener('input',()=>{
    /* Л/П: одна гантель — вписали вес левой, правая (пока её не правили) берёт его же */
    if(id==='wv-kg-l'&&workout?.rFollow)$('#wv-kg-r').value=$('#wv-kg-l').value;
    if(id==='wv-kg-r')workout.rFollow=false;
    /* вписанное поле — в черновик подхода (4.122: только вписанное, workoutCapture) */
    const st=workout&&workout.queue[workout.index];
    if(st){const key=workoutDraftKey(st),dr=workout.drafts[key]&&typeof workout.drafts[key]==='object'?workout.drafts[key]:(workout.drafts[key]={});dr[WV_FIELD[id]]=$('#'+id).value;if(id==='wv-kg-l'&&workout.rFollow)dr.kr=$('#wv-kg-r').value;}
    workoutCapture();$('#wv-error').textContent='';$('#'+id).removeAttribute('aria-invalid');workoutAskHide();
    if(id==='wv-kg'){workoutPairTotal();clearTimeout(workout.warmT);workout.warmT=setTimeout(()=>{const st=workout?.queue[workout.index];if(st&&!workoutValue(st))workoutWarmup(st,workoutWarmKg(st));},400);}
  });
  $('#wv-exercise').addEventListener('change',e=>{workoutCapture();const i=workout.queue.findIndex(s=>s.it.ex.id===e.target.value&&!workoutValue(s));workoutShow(i>=0?i:workout.queue.findIndex(s=>s.it.ex.id===e.target.value));});
  /* Esc: открыт вопрос о весе — он закрывается («Исправить»), открыт список замен — сворачивается, тренировка остаётся */
  $('#workout-view').addEventListener('cancel',e=>{e.preventDefault();if(!$('#wv-kg-ask').hidden){workoutAskFix();return;}const eb=workoutEndOpen();if(eb){paintWorkoutEnd();eb.querySelector('[data-wv-end="ask"]').focus();return;}if($('#wv-swap').getAttribute('aria-expanded')==='true'){workoutSwapToggle(false);$('#wv-swap').focus();return;}closeWorkout();});
  /* вопрос в плане о тренировке прошлого дня */
  document.addEventListener('click',e=>{
    const t=e.target.closest&&e.target.closest('[data-wip]');if(!t)return;
    if(t.dataset.wip==='go'){startWorkout(null,{cont:true});return;}
    /* 4.122 (п. 3): «Завершить тренировку» под кнопкой плана — переспрос на месте строки, «Завершить» открывает итог */
    if(t.dataset.wip==='endask'||t.dataset.wip==='endno'){const w=workoutPlanState(),box=$('#wip-end');if(!box)return;const ask=t.dataset.wip==='endask';box.outerHTML=workoutEndPlanHtml(w,ask);TapGuard.mark('moved');$(ask?'#wip-end [data-wip="endno"]':'#wip-end [data-wip="endask"]')?.focus();if(ask)$('#wip-end .wv-ask')?.scrollIntoView({block:'nearest'});if(ask&&typeof keepSay==='function')keepSay(workoutEndAsk(w.done,w.total));return;}
    if(t.dataset.wip==='endyes'){startWorkout(null,{end:true});return;}
    if(t.dataset.wip==='ok'){TapGuard.mark('moved');workoutEndSaved();paintStartButtons();$('#start-workout')?.focus();return;}
    const w=workoutPlanState(),y=w.day&&yesterdayKey()===w.day;TapGuard.mark('moved');workoutEndSaved();paintStartButtons(); /* вопрос исчезает — под палец подъезжает план (Артём 8) */
    const msg=$('#save-msg');if(msg&&w.day)msg.textContent=(y?'Вчерашняя тренировка закончена.':`${'Тренировка'} ${fmtDay(w.day,true)} ${'закончена.'}`)+' '+'Её подходы — в журнале.';
    $('#start-workout')?.focus();
  });
  /* вернулись на экран: таймеры страницы в фоне редки — обновить отдых и удержание сразу */
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&workout&&$('#workout-view').open)workoutTick();});
  document.addEventListener('click',e=>{
    const t=e.target.closest('button');if(!t)return;
    if(t.id==='start-workout'||t.dataset.workout!==undefined){startWorkout(t.dataset.workout);return;}
    if(!workout||!$('#workout-view').open)return;
    if(t.id==='wv-close'||t.id==='wv-finish-close'){closeWorkout();return;}
    if(t.id==='wv-prev'||t.id==='wv-next'){workoutCapture();workoutShow(workout.index+(t.id==='wv-next'?1:-1));workoutMovedSay();return;}
    if(t.dataset.wvIndex!==undefined){workoutCapture();workoutShow(Number(t.dataset.wvIndex));$('#wv-set-chips [aria-current="step"]')?.focus();return;}
    if(t.id==='wv-review'){workoutShow(0);workoutAnnounceStep();return;}
    if(t.id==='wv-undo'||t.id==='wv-undo-set'){workoutUndo(t.id==='wv-undo-set');return;}
    if(t.id==='wv-continue'){workoutRestTaken();const n=workoutNextOpen();if(n<0){workoutFinish();return;}workoutShow(n);workoutAnnounceStep();return;}
    if(t.id==='wv-quick'){workoutQuick();return;}
    if(t.dataset.wvEnd){workoutEndTap(t);return;}
    if(t.id==='wv-lr'){workoutLrToggle();return;}
    if(t.id==='wv-kg-yes'){if($('#wv-kg-ask').dataset.f==='aim')workoutAimYes();else commitWorkout(null,true);return;}
    if(t.id==='wv-kg-fix'){workoutAskFix();return;}
    if(t.id==='wv-hold-go'){holdGo();return;}
    if(t.id==='wv-hold-reset'){holdStop();paintHold();return;}
    if(t.id==='wv-skip'){workoutSkip();return;}
    /* «Сделать сейчас» на экране итога — все пропущенные из вопроса снова в тренировке (4.126) */
    if(t.id==='wv-unskip'){const ids=String(t.dataset.ids||'').split(' ').filter(Boolean);if(ids.length>1)workout.skipped=workout.skipped.filter(x=>!ids.slice(1).includes(x));workoutUnskip(t.dataset.id);return;}
    if(t.id==='wv-pain'){painBoxToggle();return;}
    if(t.id==='wv-pain-off'){workoutPainOff();return;}
    if(t.id==='wv-pain-swap'){workoutPainSwap();return;}
    if(t.id==='wv-same-back'){workoutSameBack(t);return;}
    if(t.dataset.wvPainRm){workoutSwapToggle(false);$('#wv-pain-box').dataset.id=t.dataset.wvPainRm;workout.painFrom=null;workoutPainOff();return;}
    if(t.id==='wv-swap'){workoutSwapToggle();return;}
    if(t.dataset.wvSwap){workoutSwap(t.dataset.wvSwap);return;}
    if(t.id==='wv-rest-pause'){workoutRestPause();return;}
    /* ±15 с на паузе — от момента паузы (время стоит), сигнал — после «▶» */
    if(t.dataset.wvRest){const end=restAdjust(workout.restUntil,restClock(workout.restPaused,Date.now()),Number(t.dataset.wvRest));if(end!==workout.restUntil){workout.restUntil=end;if(!workout.restPaused)RestAlarm.arm(end,{from:workout.restFrom||undefined});saveWorkout();workoutTick();}return;}
    if(t.id==='wv-motion'){const m=workout.motion;m.paused=!m.paused;wvToolPaint(t,m.paused?'Воспроизвести':'Пауза',m.paused?'play':'pause');return;}
    if(t.id==='wv-technique'){workoutCapture();if(workout.motion)openMotionItem(workout.motion.it,workout.motion.clock);}
  });
}

const CAMERA_DEFAULT={sideplank:'front',sidelunge:'front',latraise:'front',bandlatraise:'front',cablelat:'front',bandabduct:'front',bandadduct:'front',cableadduct:'front',copenhagen:'front',copenhagenknee:'front',
 facepull:'angle',bandfacepull:'angle',pullup:'back',chinup:'back'};
function motionCamera(ex){
 const cameras=ex.anim.catalogCameras||[],saved=motionPrefs.views?.[ex.id];
 /* ракурс по умолчанию: «Сбоку» у новых установок с 4.112 (motionPrefs.side, 12-motion-player.js), иначе «Сверху под углом» */
 /* 4.129 (замечание анатома Н3): у движений во фронтальной плоскости «Сбоку» рабочего движения не видно — по умолчанию «Спереди»
    (боковая планка, боковые выпады, махи и отведения в стороны), у тяги к лицу — «Под углом», у подтягиваний — «Сзади» (сбоку фигура
    у края кадра, стойка рамы перед корпусом). Выбранный руками ракурс запоминается, как раньше */
 const own=CAMERA_DEFAULT[ex.id];
 return cameras.includes(saved)?saved:motionPrefs.side&&cameras.includes('side')?(cameras.includes(own)?own:'side'):'above';
}
function cameraButtons(ex,current){
 return (ex.anim.catalogCameras||[]).map(key=>`<button type="button" data-motion-camera="${key}" aria-pressed="${current===key}">${CAMERA3[key].label}</button>`).join('');
}
function rememberCamera(ex,key){
 if(!ex.anim.catalogCameras?.includes(key))return false;
 motionPrefs.views=Object.assign({},motionPrefs.views,{[ex.id]:key});saveMotionPrefs();return true;
}
function mountDetailCameras(){
 if(!detailMotion)return;
 const F=detailMotion,ex=F.it.ex,a=ex.anim,key=motionCamera(ex),cameras=a.catalogCameras||[];
 disposeMotion(F);
 /* кости и мышцы — с первого кадра фигуры, если уже загружены (иначе их покажет applyFigureView, когда придут); второй ракурс
    пары — та же сцена первой фигуры (share): без второго WebGL-контекста и второй сборки шейдеров */
 const m=motionFrame(F),layers=detailLayers(ex),make=(camera,share)=>{
  const f=createMotionFigure(a,{primary:ex.pri,has:F.it.has,ratio:1.15,t:m.t,label:F.it.name,camera,muscles:motionPrefs.muscles,interactive:true,onCamera:paintDetailCamera,onGesture:orbitGesture,layers,share});
  f.svg.classList.toggle('show-joints',!!motionPrefs.jointsMq);f.setTrace(!!motionPrefs.trace);f.setVectors(!!motionPrefs.vectors);return f;
 };
 F.f=make(key);$('#mv-stage').replaceChildren(F.f.svg);
 $('#mv-camera-controls').hidden=cameras.length<2;
 $('#mv-cameras').innerHTML=cameraButtons(ex,key);
 $('#mv-view').textContent=CAMERA3[key].label;
 $('#mv-camera-hint').textContent=a.cameraHints?.[key]||'';
 $('#mv-camera-hint').hidden=!a.cameraHints;
 const pair=cameras.length>1&&!!motionPrefs.dual;
 $('#mv-dual').checked=!!motionPrefs.dual;$('#mv-second').hidden=!pair;$('#mv-projections').classList.toggle('is-dual',pair);
 F.extra=null;
 if(pair){
  const other=pairCamera(a,key);F.extra=make(other,F.f);$('#mv-second-stage').replaceChildren(F.extra.svg);
  $('#mv-second-label').textContent=CAMERA3[other].label;$('#mv-second-hint').textContent=a.cameraHints?.[other]||'';
 }else $('#mv-second-stage').replaceChildren();
 configureMusclePanel('mv',F.it);configureStressPanel('mv',F);applyFigureView(F);paintMotion(F,true);paintOrbitHint(F);
}
/* вид разбора с первого кадра: кости и мышцы (как applyFigureView) или null — манекен либо данные ещё грузятся */
function detailLayers(ex){
 const view=figureView();if(view==='mannequin'||!Skeleton.data||(view==='anatomy'&&!Muscles.data))return null;
 return{bones:Skeleton.data,body:view==='anatomy'?{skeleton:Skeleton.data,muscles:Muscles.data,level:anatomyLevel(ex)}:null};
}
/* второй ракурс пары: из профиля мышц упражнения, иначе первый другой */
function pairCamera(a,key){const cameras=a.catalogCameras||[],preferred=motionProfile(a)?.pair;return preferred!==key&&cameras.includes(preferred)?preferred:cameras.find(c=>c!==key);}
/* Смена ракурса в разборе: объёмная фигура переключает камеру сама — без новой сцены и пересчёта позы (≈0,2 с на
   компьютере, втрое дольше на слабом телефоне). Плоская запасная схема и смена числа видов пересобирают окно. */
function switchDetailCamera(){
 const F=detailMotion,a=F.it.ex.anim,key=motionCamera(F.it.ex),pair=(a.catalogCameras||[]).length>1&&!!motionPrefs.dual,other=pair?pairCamera(a,key):null;
 /* второй ракурс пары, повёрнутый вручную, не сбрасывается, если его предустановка та же */
 if(!F.f?.setCamera||(pair?!F.extra?.setCamera:!!F.extra)||!F.f.setCamera(key)||(pair&&F.extra.camera!==other&&!F.extra.setCamera(other)))return mountDetailCameras();
 paintDetailCamera();
 $('#mv-camera-hint').textContent=a.cameraHints?.[key]||'';
 if(pair)$('#mv-second-hint').textContent=a.cameraHints?.[other]||'';
}
function switchWorkoutCamera(){
 const F=workout.motion,key=motionCamera(F.it.ex);
 if(!F.f?.setCamera||!F.f.setCamera(key))return mountWorkoutCameras();
 paintWorkoutCamera();
}
/* кнопки ракурсов не перерисовываются — фокус остаётся на нажатой; key = null — ни одна не нажата (свободный ракурс) */
function pressCamera(sel,key){for(const b of $(sel).querySelectorAll('[data-motion-camera]'))b.setAttribute('aria-pressed',String(b.dataset.motionCamera===key));}
/* Свободная камера сцены (src/volume/main.mjs, orbit.mjs): повернули вручную — подпись «Свободный ракурс», кнопки ракурсов
   без нажатой; кнопка или двойное касание возвращают предустановку. Запоминается по-прежнему последняя нажатая кнопка
   (motionPrefs.views): поворот её не меняет. Приближение и сдвиг без поворота ракурс не меняют. */
const FREE_VIEW_LABEL='Свободный ракурс';
function paintDetailCamera(){
 const F=detailMotion;if(!F?.f)return;
 const a=F.it.ex.anim,key=motionCamera(F.it.ex),free=!!F.f.free;
 pressCamera('#mv-cameras',free?null:key);
 $('#mv-view').textContent=free?FREE_VIEW_LABEL:CAMERA3[key].label;
 if(F.extra?.orbit)$('#mv-second-label').textContent=F.extra.free?FREE_VIEW_LABEL:CAMERA3[F.extra.camera]?.label||'';
}
function paintWorkoutCamera(){
 const F=workout?.motion;if(!F?.f)return;
 const ex=F.it.ex,key=motionCamera(ex),free=!!F.f.free;
 pressCamera('#wv-cameras',free?null:key);
 $('#wv-angle').textContent=free?FREE_VIEW_LABEL:CAMERA3[key].label;
}
/* Подсказка под сценой разбора — одна строка, пока человек ни разу не повернул и не приблизил сцену (флаг в localStorage;
   без хранилища — до конца сеанса). Первый жест на любой сцене её убирает. */
const ORBIT_HINT_STORE='podhod.orbit-hint.v1';
let orbitHintDone=null;
function orbitHintSeen(){if(orbitHintDone===null){try{orbitHintDone=localStorage.getItem(ORBIT_HINT_STORE)==='1';}catch(e){orbitHintDone=false;}}return orbitHintDone;}
function orbitGesture(){
 if(orbitHintSeen())return;orbitHintDone=true;
 try{localStorage.setItem(ORBIT_HINT_STORE,'1');}catch(e){}
 const el=$('#mv-orbit-hint');if(el)el.hidden=true;
}
function paintOrbitHint(F){
 const el=$('#mv-orbit-hint');if(!el)return;
 const on=!!F?.f?.orbit&&!orbitHintSeen();el.hidden=!on;
 if(on)el.textContent=coarsePointer()?'Потяните вбок — повернуть, щипок — приблизить':'Потяните — повернуть, колесо — приблизить, двойной щелчок — вернуть ракурс';
}
/* Кнопки поверх сцены экрана подхода (подпись ракурса, вид фигуры, «Пауза», «Разобрать технику»): на низком экране они лежат
   на углах рисунка (47-fit-4120.css), и кадр предустановки обходит их стопами, кистями и головой (4.124, src/volume/orbit.mjs
   clearView). Всё, что в рамке сцены поверх #wv-stage; у панели кнопок — сами кнопки */
function workoutOverlays(){
 return [...document.querySelectorAll('.wv-stage-wrap > :not(#wv-stage)')].flatMap(e=>e.classList.contains('wv-figure-tools')?[...e.children]:[e]);
}
function mountWorkoutCameras(){
 if(!workout?.motion)return;
 const F=workout.motion,ex=F.it.ex,key=motionCamera(ex),m=motionFrame(F);
 disposeMotion(F);F.f=createMotionFigure(ex.anim,{has:F.it.has,ratio:1.15,t:m.t,label:F.it.name,camera:key,muscles:motionPrefs.muscles,memoBones:true,interactive:true,fit:'held',overlays:workoutOverlays,onCamera:paintWorkoutCamera,onGesture:orbitGesture,layers:workoutLayers(F)});F.f.setVectors(!!motionPrefs.vectors);
 $('#wv-stage').replaceChildren(F.f.svg);$('#wv-cameras').innerHTML=cameraButtons(ex,key);$('#wv-cameras').hidden=!ex.anim.catalogCameras;
 $('#wv-angle').textContent=CAMERA3[key].label;configureMusclePanel('wv',F.it);configureStressPanel('wv',F);workoutFigure.pace.settle();applyWorkoutView(F);paintWorkoutMotion();
}
/* Вид фигуры на экране тренировки — тот же выбор, что в разборе (motionPrefs.view; по умолчанию с 4.112 — «Манекен», у прежних установок — «Анатомия»): кости и мышцы
   в почти невидимом силуэте кожи, цвет мышц по фазам. Переключатель «Анатомия · Скелет · Манекен» — маленький, в углу
   сцены. Пока кости и мышцы грузятся — манекен с подписью; ошибка загрузки — манекен с честной подписью; без объёмной
   графики (WebGL) — как раньше, плоская схема. Кости и мышцы обновляются с частотой ступени скорости (workoutFigure.pace:
   30, 15, 10 кадров в секунду, часы — каждый кадр); ниже — манекен с подписью «… не успевает — показан манекен»: выбор
   человека не сбрасывается, при следующем открытии тренировки — снова попытка. */
const workoutFigure={pace:anatomyPace(),slow:false,failed:false,view:'mannequin'};
const workoutAnatomyLive=()=>workoutFigure.view!=='mannequin'&&typeof workout?.motion?.f?.setLayers==='function';
function workoutPaceSample(ms,cold=false){if(workoutFigure.pace.sample(ms,1,cold)==='fallback'){workoutFigure.slow=true;applyWorkoutView();}}
/* вид экрана тренировки с первого кадра: кости и мышцы, если applyWorkoutView их и покажет (данные готовы, телефон успевает) */
function workoutLayers(F){
 const pref=figureView(),need=pref==='anatomy'?[Skeleton,Muscles]:[Skeleton],state=need.every(x=>x.data)?'ready':workoutFigure.failed?'error':'loading';
 const choice=figureViewFor(motionPrefs.view,{able:true,state,slow:workoutFigure.slow,coarse:coarsePointer()});
 if(choice.wait||choice.view==='mannequin')return null;
 return{bones:Skeleton.data,body:choice.view==='anatomy'?{skeleton:Skeleton.data,muscles:Muscles.data,level:anatomyLevel(F.it.ex)}:null};
}
function applyWorkoutView(F=workout?.motion){
 const group=$('#wv-figure'),note=$('#wv-figure-note');if(!group||!F?.f)return;
 const able=typeof F.f.setLayers==='function',pref=figureView(),need=pref==='anatomy'?[Skeleton,Muscles]:[Skeleton];
 const state=need.every(x=>x.data)?'ready':workoutFigure.failed?'error':'loading';
 const choice=figureViewFor(motionPrefs.view,{able,state,slow:workoutFigure.slow,coarse:coarsePointer()});workoutFigure.view=choice.view;
 /* нажата — то, что показано; пока грузится — выбранная (она и появится) */
 const shown=choice.wait?pref:choice.view;
 for(const b of group.querySelectorAll('[data-wv-figure]')){const off=!able&&b.dataset.wvFigure!=='mannequin';b.disabled=off;b.title=off?'Нужна объёмная графика (WebGL)':'';b.setAttribute('aria-pressed',String(b.dataset.wvFigure===shown));}
 group.toggleAttribute('aria-busy',choice.wait);
 if(note.textContent!==choice.note)note.textContent=choice.note;note.hidden=!choice.note;
 if(!able)return;
 if(choice.view==='mannequin'){
  F.f.setLayers(null,null);
  if(choice.wait)Promise.all(need.map(x=>x.load())).then(()=>{workoutFigure.failed=false;},()=>{workoutFigure.failed=true;}).then(()=>{if(workout?.motion===F&&figureView()===pref)applyWorkoutView(F);});
  return;
 }
 F.f.setLayers(Skeleton.data,choice.view==='anatomy'?{skeleton:Skeleton.data,muscles:Muscles.data,level:anatomyLevel(F.it.ex)}:null);
}
function setupMotionCameras(){
 $('#mv-cameras').addEventListener('click',e=>{const b=e.target.closest('[data-motion-camera]');if(b&&detailMotion&&rememberCamera(detailMotion.it.ex,b.dataset.motionCamera))switchDetailCamera();});
 $('#wv-cameras').addEventListener('click',e=>{const b=e.target.closest('[data-motion-camera]');if(b&&workout?.motion&&rememberCamera(workout.motion.it.ex,b.dataset.motionCamera))switchWorkoutCamera();});
 $('#wv-figure').addEventListener('click',e=>{
  const b=e.target.closest('[data-wv-figure]');if(!b||b.disabled||!workout?.motion)return;
  if(b.dataset.wvFigure===figureView()&&b.getAttribute('aria-pressed')==='true')return;
  motionPrefs.view=b.dataset.wvFigure;saveMotionPrefs();if(motionPrefs.view!=='mannequin'){retryAnatomyPace();workoutFigure.failed=false;}
  applyWorkoutView();paintWorkoutMotion();
 });
 $('#mv-dual').addEventListener('change',e=>{motionPrefs.dual=e.target.checked;saveMotionPrefs();mountDetailCameras();});
}
