/* Свободная камера сцены разбора и экрана тренировки: математика без three.js и без DOM (проверки — tools/orbit.test.js;
   жесты — controls.mjs, камера фигуры — main.mjs).
   Камера вращается вокруг середины рамки всего движения C — центра коробки, охватывающей тело и инвентарь во всех фазах
   повторения, а не текущую позу: человек не уходит из кадра ни в одной фазе. Положение камеры:
     камера = C + d·B + ox·R + oy·U,  взгляд — вдоль −B,
   где R, U, B — оси «вправо», «вверх», «к зрителю» по углам yaw (вокруг вертикали) и pitch (над горизонтом),
   d — расстояние до плоскости через C, (ox, oy) — сдвиг кадра в этой плоскости. Поворот меняет только оси: точка C
   остаётся на том же месте экрана. Приближение — угол обзора (zoom), а не наезд камеры: тело не режется ближней
   плоскостью, перспектива не искажается, а приближение к точке под пальцем или курсором точное.
   Отдаление дальше предустановки (zoom < 1, 4.124) — камера отъезжает назад вдоль B на d/zoom при прежнем угле обзора:
   кадр в плоскости через C тот же, что дало бы расширение угла (точка под курсором — та же), но перспектива не растягивается
   в «рыбий глаз», а тренажёр, который больше кадра по телу и снаряду (разбор и экран тренировки, frame.all), помещается
   целиком — камера не остаётся внутри него. Камера при этом не опускается под пол (zoomView поднимает наклон).
   Предустановки (above, angle, side, front, back, rear) — те же углы, что у ортографических камер карточек (scene.mjs).
   Кадр предустановки подбирается по точкам всех фаз, как ортографический (поля FRAME_PAD), но с перспективой: для точки
   в осях предустановки (x, y; z — к зрителю) и камеры в (cx, cy, D) условие «в кадре» — |x − cx| ≤ (D − z)·t, где t —
   тангенс половины угла обзора, делённый на поля. Отсюда D·t ≥ (A + B)/2 и cx = (A − B)/2 при A(t) = max(x + t·z),
   B(t) = max(−x + t·z) по всем точкам (так же по вертикали). A и B выпуклы по t, поэтому их значения на сетке FIT_GRID
   с линейной интерполяцией между узлами — с запасом: все точки остаются в кадре. Сетка нужна по горизонтали (тангенс
   зависит от пропорций сцены); по вертикали угол обзора постоянный — одно значение. */
/* вертикальный угол обзора интерактивных сцен, градусы. 0 — прежний «чертёжный» ортографический вид (одна константа) */
export const PERSPECTIVE_FOV=28;
/* поля кадра — как у ортографических камер разбора (scene.resize) */
export const FRAME_PAD=1.13;
/* крупный план — до ×4 к кадру предустановки; отдаление — до «всё движение в кадре при любом повороте», не меньше ZOOM_FLOOR */
export const ZOOM_MAX=4,ZOOM_FLOOR=.3;
/* наклон камеры, градусы: не ниже 8° под горизонтом и не выше почти отвесного взгляда сверху; камера не ближе FLOOR_CLEAR м к полу */
export const PITCH_MIN=-8,PITCH_MAX=85,FLOOR_CLEAR=.25;
/* тангенс по горизонтали — в долях вертикального: пропорции сцены от 0,6 до 3,4 (шире — с запасом по последнему узлу) */
export const FIT_GRID=[.6,.8,1,1.25,1.6,2,2.6,3.4];
/* переход к предустановке, мс; поворот и приближение клавишами — короткий переход */
export const PRESET_MS=400,KEY_MS=160;
/* шаги клавиатуры: поворот и наклон (градусы), приближение (раз) */
export const KEY_YAW=15,KEY_PITCH=10,KEY_ZOOM=1.25;
const D2R=Math.PI/180,ORTHO_DIST=12,MIN_DIST=.3;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
/* угол в [−π, π) */
export const wrapAngle=a=>{a=(a+Math.PI)%(2*Math.PI);if(a<0)a+=2*Math.PI;return a-Math.PI;};
export const viewOptions=(o={})=>({fov:o.fov??PERSPECTIVE_FOV,pad:o.pad??FRAME_PAD,settings:o.settings});

/* оси камеры: R — вправо, U — вверх, B — к зрителю (камера смотрит вдоль −B), как у lookAt three.js с верхом по оси Y */
export function axes(yaw,pitch){
 const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
 return{right:[cy,0,sy],up:[sy*sp,cp,-cy*sp],back:[-sy*cp,sp,cy*cp]};
}
/* углы предустановки (scene.mjs: [yaw, elev] в градусах, elev < 0 — сверху) — в радианы; pitch > 0 — камера выше */
export function presetAngles(settings,id){const s=settings[id];return{yaw:wrapAngle(s[0]*D2R),pitch:-s[1]*D2R};}
export const boxCenter=b=>[(b[0]+b[3])/2,(b[1]+b[4])/2,(b[2]+b[5])/2];
const boxHalf=b=>[(b[3]-b[0])/2,(b[4]-b[1])/2,(b[5]-b[2])/2];
export const boxRadius=b=>Math.hypot(...boxHalf(b));
/* радиус шара с центром C, охватывающего коробку b (b может быть шире коробки, по которой выбран C) */
export const reachRadius=(C,b)=>Math.hypot(...[0,1,2].map(k=>Math.max(Math.abs(b[k]-C[k]),Math.abs(b[k+3]-C[k]))));
/* коробка всей сцены (frame.all, 4.124): кадр может быть выбран по телу и снаряду, а отдалить можно до всего тренажёра */
const sceneBox=f=>Array.isArray(f.all)&&f.all.length===6?f.all:f.box;

/* Сбор рамки по точкам всех фаз (scene.includeBounds передаёт каждую точку): коробка в мире и по каждой предустановке —
   прямоугольник на экране (r) и значения A, B на сетке (x — по горизонтали, y — по вертикали). Округление — наружу
   (на 0,1 мм): кадр остаётся с запасом.
   extend — точка сцены вне кадра (4.124: рама тренажёра, когда кадр — по телу и снаряду): только коробка всей сцены all;
   по ней — предел отдаления и ближняя плоскость камеры (viewLimits, cameraPose). */
export function frameCollector(settings,o={}){
 const{fov,pad}=viewOptions(o),ty=fov>0?Math.tan(fov*D2R/2)/pad:0,grid=ty?FIT_GRID.map(k=>k*ty):[],n=grid.length;
 const cams=Object.keys(settings).map(id=>{const p=presetAngles(settings,id),a=axes(p.yaw,p.pitch);return{id,R:a.right,U:a.up,B:a.back,r:[Infinity,-Infinity,Infinity,-Infinity],x:new Array(2*n).fill(-Infinity),y:ty?[-Infinity,-Infinity]:[]};});
 const box=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity],all=box.slice();let count=0;
 const grow=(b,px,py,pz)=>{if(px<b[0])b[0]=px;if(py<b[1])b[1]=py;if(pz<b[2])b[2]=pz;if(px>b[3])b[3]=px;if(py>b[4])b[4]=py;if(pz>b[5])b[5]=pz;};
 function extend(px,py,pz){if(Number.isFinite(px)&&Number.isFinite(py)&&Number.isFinite(pz))grow(all,px,py,pz);}
 function add(px,py,pz){
  if(!Number.isFinite(px)||!Number.isFinite(py)||!Number.isFinite(pz))return;
  count++;grow(box,px,py,pz);grow(all,px,py,pz);
  for(const c of cams){
   const x=c.R[0]*px+c.R[2]*pz,y=c.U[0]*px+c.U[1]*py+c.U[2]*pz,z=c.B[0]*px+c.B[1]*py+c.B[2]*pz,r=c.r;
   if(x<r[0])r[0]=x;if(x>r[1])r[1]=x;if(y<r[2])r[2]=y;if(y>r[3])r[3]=y;
   for(let i=0;i<n;i++){const t=grid[i],a=x+t*z,b=t*z-x;if(a>c.x[i])c.x[i]=a;if(b>c.x[n+i])c.x[n+i]=b;}
   if(ty){const a=y+ty*z,b=ty*z-y;if(a>c.y[0])c.y[0]=a;if(b>c.y[1])c.y[1]=b;}
  }
 }
 function data(){
  if(!count)return null;
  const up=v=>Math.ceil(v*1e4)/1e4,down=v=>Math.floor(v*1e4)/1e4;
  return{fov,pad,box:[...box.slice(0,3).map(down),...box.slice(3).map(up)],all:[...all.slice(0,3).map(down),...all.slice(3).map(up)],
   cams:Object.fromEntries(cams.map(c=>[c.id,{r:[down(c.r[0]),up(c.r[1]),down(c.r[2]),up(c.r[3])],x:c.x.map(up),y:c.y.map(up)}]))};
 }
 return{add,extend,data,get count(){return count;}};
}
/* рамка из памяти годится: тот же угол обзора и поля, все предустановки, конечные числа */
export function validFrame(f,o={}){
 const{fov,pad,settings}=viewOptions(o),n=fov>0?FIT_GRID.length:0,fin=a=>Array.isArray(a)&&a.every(Number.isFinite);
 if(!f||typeof f!=='object'||f.fov!==fov||f.pad!==pad||!fin(f.box)||f.box.length!==6||!f.cams)return false;
 if(f.all!==undefined&&!(fin(f.all)&&f.all.length===6))return false;
 return Object.keys(settings).every(id=>{const c=f.cams[id];return c&&fin(c.r)&&c.r.length===4&&fin(c.x)&&c.x.length===2*n&&fin(c.y)&&c.y.length===(n?2:0);});
}
/* A и B по горизонтали при тангенсе t: линейно между узлами сетки (с запасом — функции выпуклые); ниже первого узла —
   между t = 0 (прямоугольник r) и первым узлом; выше последнего — последний узел (более широкий кадр тем более вмещает) */
function fitAt(c,t,ty){
 const g=FIT_GRID.map(k=>k*ty),n=g.length,A=i=>c.x[i],B=i=>c.x[n+i];
 if(t>=g[n-1])return[A(n-1),B(n-1),g[n-1]];
 if(t<=g[0]){const u=t/g[0];return[c.r[1]+(A(0)-c.r[1])*u,-c.r[0]+(B(0)+c.r[0])*u,t];}
 let i=0;while(t>g[i+1])i++;
 const u=(t-g[i])/(g[i+1]-g[i]);return[A(i)+(A(i+1)-A(i))*u,B(i)+(B(i+1)-B(i))*u,t];
}
/* Кадр предустановки id для сцены с пропорциями aspect (ширина/высота): положение камеры в виде {yaw, pitch, d, s, ox, oy,
   zoom}; s — половина высоты кадра в плоскости C без приближения; px, py — сдвиг кадра самой предустановки (граница
   сдвига его не обрезает). Ортографический вид (fov 0) — прежняя рамка scene.resize. */
export function presetView(frame,id,aspect,o={}){
 const{fov,pad,settings}=viewOptions(o),{yaw,pitch}=presetAngles(settings,id),a=axes(yaw,pitch),c=frame.cams[id],C=boxCenter(frame.box);
 aspect=aspect>0?aspect:1;
 let cx,cy,d,s;
 if(fov>0){
  const th=Math.tan(fov*D2R/2),ty=th/pad,[Ax,Bx,tx]=fitAt(c,ty*aspect,ty);
  const D=Math.max((Ax+Bx)/(2*tx),(c.y[0]+c.y[1])/(2*ty));
  cx=(Ax-Bx)/2;cy=(c.y[0]-c.y[1])/2;d=Math.max(MIN_DIST,D-dot(a.back,C));s=d*th;
 }else{
  const r=c.r;cx=(r[0]+r[1])/2;cy=(r[2]+r[3])/2;let w=Math.max(1e-3,(r[1]-r[0])*pad),h=Math.max(1e-3,(r[3]-r[2])*pad);
  if(w/h<aspect)w=h*aspect;else h=w/aspect;s=h/2;d=ORTHO_DIST+boxRadius(frame.box);
 }
 const ox=cx-dot(a.right,C),oy=cy-dot(a.up,C);
 return{yaw,pitch,d,s,ox,oy,zoom:1,px:ox,py:oy};
}
/* расстояние камеры до плоскости через C и приближение объектива: у перспективы отдаление (zoom < 1) — отъезд камеры */
export const eyeDistance=(v,fov=PERSPECTIVE_FOV)=>fov>0?v.d/Math.min(1,v.zoom):v.d;
const lensZoom=(v,fov)=>fov>0?Math.max(1,v.zoom):v.zoom;
/* камера в мире: положение, оси, проекция (перспектива — угол и zoom; ортографическая — половины кадра) */
export function cameraPose(frame,v,aspect,o={}){
 const{fov}=viewOptions(o),a=axes(v.yaw,v.pitch),C=boxCenter(frame.box),r=reachRadius(C,sceneBox(frame)),d=eyeDistance(v,fov);
 const position=[0,1,2].map(i=>C[i]+d*a.back[i]+v.ox*a.right[i]+v.oy*a.up[i]);
 const pose={...a,position,zoom:lensZoom(v,fov),far:d+r+20};
 /* ближняя плоскость — не дальше 1 м: отъехавшая при отдалении камера иначе срезала пол перед собой полосой внизу кадра */
 if(fov>0)return{...pose,fov,near:Math.max(.05,Math.min(1,(d-r)*.5))};
 return{...pose,half:[v.s*aspect,v.s],near:.01};
}
/* точка мира — в доли половины кадра (−1…1 — в кадре) и глубину; для проверок и подписей */
export function projectPoint(frame,v,aspect,p,o={}){
 const pose=cameraPose(frame,v,aspect,o),q=[p[0]-pose.position[0],p[1]-pose.position[1],p[2]-pose.position[2]];
 const x=dot(pose.right,q),y=dot(pose.up,q),depth=-dot(pose.back,q);
 if(pose.fov){const th=Math.tan(pose.fov*D2R/2)/pose.zoom;return[x/(depth*th*aspect),y/(depth*th),depth];}
 return[x*v.zoom/pose.half[0],y*v.zoom/pose.half[1],depth];
}
/* Границы для положения v: приближение (zMin — всё движение в кадре при любом повороте: шар вокруг коробки движения;
   с 4.124 — шар с тем же центром вокруг всей сцены frame.all: кадр разбора и экрана тренировки — по телу и снаряду, а
   отдалить можно до всего тренажёра), наклон (не под пол), полуразмеры коробки по осям экрана (ex, ey — для границы сдвига) */
export function viewLimits(frame,v,aspect,o={}){
 const{fov,pad}=viewOptions(o),C=boxCenter(frame.box),h=boxHalf(frame.box),r=Math.max(1e-3,reachRadius(C,sceneBox(frame))),a=axes(v.yaw,v.pitch),narrow=Math.min(1,aspect>0?aspect:1);
 const ex=Math.abs(a.right[0])*h[0]+Math.abs(a.right[2])*h[2],ey=Math.abs(a.up[0])*h[0]+Math.abs(a.up[1])*h[1]+Math.abs(a.up[2])*h[2];
 let fit,floor=0;
 if(fov>0){
  /* шар радиуса r виден целиком (с полями), когда камера отъехала на d/zoom ≥ r·√(1 + (pad / tg·narrow)²) */
  const th=Math.tan(fov*D2R/2);fit=v.d/(r*Math.sqrt(1+(pad/(th*narrow))**2));
  /* высота камеры ≈ C.y + d·sin(pitch) + oy (d — с отъездом при отдалении) */
  floor=floorPitch(C,v,eyeDistance(v,fov));
 }else fit=v.s*narrow/(pad*r);
 /* наклон, ниже которого камера уйдёт под пол при приближении z и сдвиге oy (отъезд при отдалении) */
 const floorAt=fov>0?(z,oy)=>floorPitch(C,{oy},v.d/Math.min(1,z)):null;
 return{zMin:Math.min(1,Math.max(ZOOM_FLOOR,fit)),zMax:ZOOM_MAX,ex,ey,pitchMin:Math.max(PITCH_MIN*D2R,floor),pitchMax:PITCH_MAX*D2R,floorAt};
}
/* наименьший наклон, при котором камера на расстоянии d не ниже FLOOR_CLEAR над полом */
const floorPitch=(C,v,d)=>Math.asin(clamp((FLOOR_CLEAR-C[1]-v.oy)/d,-1,1));
/* граница сдвига: в кадре остаётся часть коробки движения; чем крупнее план, тем дальше можно сдвинуть (до края коробки) */
export const panReach=zoom=>Math.max(.3,1-.7/zoom);
/* Сдвиг не уводит дальше границы L, но и не прыгает назад, если уже за ней (граница сменилась поворотом); shrink < 1 —
   отдаление: допуск сжимается вместе с масштабом, кадр плавно возвращается к фигуре */
export function limitOffset(prev,next,L,shrink=1){const cap=Math.max(L,Math.abs(prev)*shrink);return Math.abs(next)<=cap?next:Math.sign(next)*cap;}
/* поворот на dyaw, наклон на dpitch (радианы); наклон — в границах (уже вышедший за них не прыгает назад) */
export function rotateView(v,dyaw,dpitch,lim){
 const lo=Math.min(lim.pitchMin,v.pitch),hi=Math.max(lim.pitchMax,v.pitch);
 return{...v,yaw:wrapAngle(v.yaw+dyaw),pitch:clamp(v.pitch+dpitch,lo,hi)};
}
/* сдвиг кадра на (nx, ny) долей половины кадра (вправо, вверх): точка под пальцем идёт за пальцем */
export function panView(v,nx,ny,aspect,lim){
 const k=panReach(v.zoom),hw=v.s*aspect/v.zoom,hh=v.s/v.zoom;
 return{...v,ox:limitOffset(v.ox,v.ox-nx*hw,Math.max(lim.ex*k,Math.abs(v.px))),oy:limitOffset(v.oy,v.oy-ny*hh,Math.max(lim.ey*k,Math.abs(v.py)))};
}
/* приближение в factor раз к точке (nx, ny) кадра: она остаётся под курсором (точно — в плоскости C). Отъезжающая при
   отдалении камера не уходит под пол: наклон поднимается ровно настолько, насколько нужно (lim.floorAt) */
export function zoomView(v,factor,nx,ny,aspect,lim){
 const z=clamp(v.zoom*factor,Math.min(lim.zMin,v.zoom),Math.max(lim.zMax,v.zoom));
 if(Math.abs(z-v.zoom)<1e-9)return v;
 const q=1/v.zoom-1/z,k=panReach(z),shrink=Math.min(1,z/v.zoom);
 const ox=limitOffset(v.ox,v.ox+nx*v.s*aspect*q,Math.max(lim.ex*k,Math.abs(v.px)),shrink),oy=limitOffset(v.oy,v.oy+ny*v.s*q,Math.max(lim.ey*k,Math.abs(v.py)),shrink);
 const floor=z<v.zoom&&z<1&&lim.floorAt?lim.floorAt(z,oy):-Infinity;
 return{...v,zoom:z,ox,oy,pitch:Math.max(v.pitch,Math.min(floor,PITCH_MAX*D2R))};
}
/* Кадр предустановки без ключевых точек под кнопками поверх сцены (4.124, Андрей Викторович 3: на низком экране подхода
   «Анатомия · Скелет · Манекен», «Пауза» и «Разобрать технику» лежат поверх углов рисунка — с 4.120 сцена там теряет поля, —
   и закрывали стопы на платформе жима ногами, стопы под валиком сгибания ног, рукояти кроссовера и голову).
   keys — ключевые точки движения [x, y, z, r] (мир, м; r — радиус: стопа, кисть с рукоятью, голова — не точка), rects —
   прямоугольники кнопок в долях половины кадра [x0, y0, x1, y1] (−1…1, y вверх). Ищется наибольшее приближение z ≤ 1 (шаг
   CLEAR_STEP, не меньше CLEAR_MIN) и наименьший сдвиг кадра, при которых каждая точка с радиусом — в кадре и мимо кнопок;
   при z < 1 камера отъезжает (как при отдалении), всё движение остаётся в кадре. Нет кнопок над точками — предустановка та же.
   Не нашлось — кадр, где под кнопками меньше всего точек. */
export const CLEAR_STEP=.04,CLEAR_MIN=.64,CLEAR_SHIFT=.03;
export function clearView(frame,v,aspect,keys,rects,o={}){
 if(!keys?.length||!rects?.length)return v;
 const{fov}=viewOptions(o);
 /* попадания точек при положении w: число точек под кнопками или за краем кадра */
 const misses=w=>{
  const p=cameraPose(frame,w,aspect,o),th=fov>0?Math.tan(p.fov*D2R/2)/p.zoom:0;let n=0;
  for(const k of keys){
   const q=[k[0]-p.position[0],k[1]-p.position[1],k[2]-p.position[2]],x=dot(p.right,q),y=dot(p.up,q),depth=-dot(p.back,q);
   let qx,qy,ry;
   if(fov>0){if(depth<=.05){n++;continue;}qx=x/(depth*th*aspect);qy=y/(depth*th);ry=k[3]/(depth*th);}
   else{qx=x*w.zoom/p.half[0];qy=y*w.zoom/p.half[1];ry=k[3]*w.zoom/p.half[1];}
   const rx=ry/aspect;
   if(Math.abs(qx)+rx>1||Math.abs(qy)+ry>1){n++;continue;}
   for(const r of rects)if(qx+rx>r[0]&&qx-rx<r[2]&&qy+ry>r[1]&&qy-ry<r[3]){n++;break;}
  }
  return n;
 };
 if(!misses(v))return v;
 let best=v,bestN=Infinity;
 for(let z=1;z>=CLEAR_MIN-1e-9;z-=CLEAR_STEP){
  const room=1-z,hw=v.s*aspect/z,hh=v.s/z,steps=Math.floor(room/CLEAR_SHIFT+1e-9),cands=[];
  for(let i=-steps;i<=steps;i++)for(let j=-steps;j<=steps;j++)cands.push([i*CLEAR_SHIFT,j*CLEAR_SHIFT]);
  cands.sort((a,b)=>Math.hypot(...a)-Math.hypot(...b));
  for(const[dx,dy]of cands){
   const w={...v,zoom:z,ox:v.ox+dx*hw,oy:v.oy+dy*hh},n=misses(w);
   if(!n)return{...w,px:w.ox,py:w.oy};
   if(n<bestN){bestN=n;best={...w,px:w.ox,py:w.oy};}
  }
 }
 return best;
}
/* плавный переход a → b, u — доля времени 0…1 (ускорение и замедление): поворот — коротким путём, приближение — по логарифму */
export const ease=u=>u<.5?4*u*u*u:1-Math.pow(2-2*u,3)/2;
export function blendView(a,b,u){
 if(u>=1)return b;if(u<=0)return a;
 const e=ease(u),l=(x,y)=>x+(y-x)*e;
 return{yaw:wrapAngle(a.yaw+wrapAngle(b.yaw-a.yaw)*e),pitch:l(a.pitch,b.pitch),d:l(a.d,b.d),s:l(a.s,b.s),ox:l(a.ox,b.ox),oy:l(a.oy,b.oy),
  zoom:Math.exp(l(Math.log(a.zoom),Math.log(b.zoom))),px:b.px,py:b.py};
}
/* тот же ракурс (углы), тот же вид целиком */
export const sameAngles=(a,b,eps=1e-4)=>Math.abs(wrapAngle(a.yaw-b.yaw))<eps&&Math.abs(a.pitch-b.pitch)<eps;
export const sameView=(a,b,eps=1e-6)=>sameAngles(a,b,eps)&&['d','s','ox','oy','zoom'].every(k=>Math.abs(a[k]-b[k])<eps);
/* перетаскивание на px точек — угол поворота (полоборота на ширину сцены, но не быстрее, чем на 320 точек) */
export const dragAngle=(px,size)=>px*Math.PI/Math.max(320,size||0);
