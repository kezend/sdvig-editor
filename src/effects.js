// Sdvig · coordinates for layouts and their masks are in page units.
const GROUPS=[
 ['Книжная вёрстка','book',[
 ['chain','Цепочка кадров',76],['play','Афиша',78],['radial','Вокруг пустоты',74],['press','Слои набора',78],['path','Текст по маршруту',73],['sleep','Узкий набор',78],['margin','Поля и сноски',74],['hand','От руки',62],['outline','Контур из текста',82],['wrap','Ступенчатое обтекание',81],['specimen','Шрифтовой образец',80]]],
 ['Композиция','grid',[
 ['air','Воздух',29],['offsetX','Сдвиг по горизонтали',17,1],['offsetY','Сдвиг по вертикали',14,1],
 ['zoom','За обрез',24],['seam','Разрыв у корешка',34,1],['columns','Сбой колонок',43],['angle','Поворот листа',9,1],['skew','Скос',27,1]]],
 ['Типографика','type',[
 ['typeScale','Заголовок за обрез',45],['letter','Буква в упор',64],['tracking','Разрыв букв',48],['baseline','Скачки строк',44],['leading','Слипание строк',54],['overprint','Текст на фото',69],['stutter','Заикание',56],['redact','Вымарки',38]]],
 ['Изображения','photo',[
 ['lens','Крупный фрагмент',61],['cascade','Каскад кадров',49],['tiles','Контактный лист',48],['splice','Фотомонтаж',41],['mirror','Отражение',42],['fan','Веер',39],['loops','Кадр в кадре',60]]],
 ['Искажения','tear',[
 ['rip','Разрыв бумаги',51],['slip','Сдвиг полос',53],['stretch','Растяжение сканера',42],['stripes','Штрихкод',53],['fold','Складка',47],['shards','Осколки',43],['echo','Двойная экспозиция',39],['blocks','Битые блоки',46],['erase','Выпадение строк',43]]],
 ['Печать и фактура','dots',[
 ['grain','Зерно',39],['dust','Пыль и царапины',33],['dot','Газетный растр',48],['dither','Дизеринг',58],['xerox','Ксерокс',56],['pixel','Пикселизация',28],['misreg','Несовмещение красок',38],['ink','Растекание краски',37],['bw','Чёрно-белое',100],['negative','Негатив',100]]],
 ['Вторичная графика','lines',[
 ['rays','Линии связи',51],['cross','Метки приводки',36],['border','Рамки фрагментов',52],['bar','Чёрные линейки',38],['circles','Обводка деталей',51],['matrix','Модульная сетка',41]]]
];
const PARAMS=Object.fromEntries(GROUPS.flatMap(g=>g[2].map(a=>[a[0],a])));
const PRESETS=[
 ['Афиша',{play:84,grain:16}],
 ['Орбита',{radial:81,grain:19}],
 ['Атлас',{press:89,grain:25}],
 ['Кадры',{chain:85,grain:18}],
 ['Маршрут',{path:74,grain:25}],
 ['На полях',{margin:80,grain:13}],
 ['Бессонница',{sleep:78,grain:16}],
 ['Пометки',{hand:89,grain:27}],
 ['Сдвиг',{air:9,columns:26,slip:38,stretch:32,grain:28}],
 ['Разрыв',{rip:76,stutter:45,stretch:41,grain:42,dust:30}],
 ['В упор',{letter:88,overprint:66,tracking:45,negative:100,grain:17}],
 ['Тишина',{air:75,offsetX:-25,offsetY:20,rays:23,cross:33,grain:18}],
 ['Запинка',{leading:69,baseline:41,stutter:78,redact:29,slip:29,grain:27}],
 ['Монтаж',{lens:57,splice:63,cascade:50,overprint:59,cross:50,grain:23}],
 ['Множество',{air:21,tiles:77,fan:49,bar:30,grain:29}],
 ['Газета',{zoom:11,seam:17,dot:49,bw:100,ink:22,dust:34,grain:30}],
 ['Перегрев',{skew:-12,typeScale:47,stripes:56,stretch:78,misreg:35,grain:53}],
 ['Архив',{loops:83,offsetX:9,echo:40,dither:60,dust:42,cross:62}],
 ['Оттиск',{typeScale:41,tracking:40,mirror:43,xerox:83,grain:51,dust:24,ink:45}],
 ['Обвал',{typeScale:74,letter:55,stutter:49,cascade:61,slip:64,rip:67,blocks:64,shards:47,grain:48}]
];
function canvas(w,h){
 let c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c;
}
function random32(seed){return ()=>{let t=seed+=0x6D2B79F5;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}}
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
// An effect is evaluated at its current strength, not blended with a still
// of its final result. Keep signed transformations and the two-stop range.
const layoutKeys=new Set(GROUPS[0][2].map(row=>row[0]));
function effectLevels(state){
 const power=clamp(state.power??100,0,200)/100;
 const values={};
 for(const k in PARAMS){
  const signed=!!PARAMS[k][3];
  let n=state.on?.[k]?clamp((state.v?.[k]||0)*power/100,signed?-2:0,2):0;
  if(layoutKeys.has(k)&&k!=='hand')n=clamp(n);
  if(k==='air'&&n>1)n=1+(n-1)*.145;
  if((k==='offsetX'||k==='offsetY')&&Math.abs(n)>1)n=Math.sign(n)*(1+(Math.abs(n)-1)*.105);
  values[k]=n
 }
 return values
}
function paint(input,state,output){
 const src=input.canvas, W=src.width,H=src.height,M=Math.max(W,H),S=Math.min(W,H);
 const seed=state.seed>>>0||1;
 const p=effectLevels(state);
 const dest=output||canvas(W,H);
 if(dest.width!==W)dest.width=W;if(dest.height!==H)dest.height=H;
 const nativeCtx=dest.getContext('2d',{willReadFrequently:true});
 const ctx=typeof typeContext==='function'?typeContext(nativeCtx,state):nativeCtx;
 ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.fillStyle='white';ctx.fillRect(0,0,W,H);ctx.drawImage(src,0,0);
 if(!Object.values(p).some(Boolean))return dest;
 const images=[...(input.images||[])].filter(i=>i.w>.013&&i.h>.013).sort((a,b)=>b.w*b.h-a.w*a.h);
 const lines=input.lines||[];
 const boxes=images.length?images:[...lines].filter(l=>l.w>.09).sort((a,b)=>b.h-a.h).slice(0,10).map(l=>({...l,h:Math.max(.12,l.h)}));
 if(!boxes.length)boxes.push({x:.12,y:.18,w:.7,h:.6});
 function box(n){let a=boxes[n%boxes.length],w=Math.min(a.w,1-a.x),h=Math.min(a.h,1-a.y);return [a.x*W,a.y*H,w*W,h*H]}
 const rng=id=>random32(seed+Math.imul(id,198491317));
 let tmp;
 function snap(){if(!tmp)tmp=canvas(W,H);let t=tmp.getContext('2d');t.drawImage(dest,0,0);return tmp}
 function fill(col='#fff'){ctx.fillStyle=col;ctx.fillRect(0,0,W,H)}
 function withCtx(f){ctx.save();f();ctx.restore()}
 function poly(pts){ctx.beginPath();for(const pt of pts)ctx.lineTo(...pt);ctx.closePath()}
 function drawTile(i,x,y,w,h,r=0,crop=.92){
   if(!(w>.01&&h>.01))return;
   let [a,b,m,n]=box(i), k=Math.min(m/w,n/h)*clamp(crop,.045,1);
   if(!(k>0))return;
   withCtx(()=>{ctx.translate(x,y);ctx.rotate(r);ctx.drawImage(src,a+(m-k*w)*.5,b+(n-k*h)*.5,k*w,k*h,-w/2,-h/2,w,h)})
 }
 if(p.radial||p.press||p.margin||p.path)withCtx(()=>window.editorial(ctx,src,lines,images,p,seed));
 if(p.chain||p.play||p.sleep)withCtx(()=>window.collage(ctx,src,lines,images,{...p,hand:0,protect:state.protect},seed));
 if(p.outline||p.wrap||p.specimen)withCtx(()=>window.specimen(ctx,src,lines,images,p,seed));
 if(p.hand)withCtx(()=>window.collage(ctx,src,lines,images,{hand:p.hand},seed));
 if(GROUPS[2][2].some(([k])=>p[k]))withCtx(()=>window.typeEffects(ctx,src,lines,images,p,seed));
 // Anchor the first crop at its actual source rectangle, then move and
 // resize it. Every subsequent piece unfolds independently from its centre.
 function travel(i,k,x,y,w,h,r,crop){
  const [a,b,sw,sh]=box(i),q=clamp(k),u=1-q;
  drawTile(i,(a+sw*.5)*u+x*q,(b+sh*.5)*u+y*q,sw*u+w*q,sh*u+h*q,r*q,1+(crop-1)*q)
 }
 if(p.lens){
  const t=p.lens,r=rng(31),i=Math.floor(r()*Math.min(3,boxes.length));
  const [x,y,w,h]=box(i),q=clamp(t),u=1-q;
  const cx=(x+w/2)*u+W*(.23+.54*r())*q,cy=(y+h/2)*u+H*(.24+.52*r())*q;
  // The field of view contracts inside the selected image as the lens grows.
  drawTile(i,cx,cy,w*u+W*(.71*q+.26*(t-q)),h*u+H*(.79*q+.22*(t-q)),0,1/(1+6.7*t*t))
 }
 if(p.cascade){
  const t=p.cascade,r=rng(32),count=t*14,x=(.1+r()*.35)*W,y=(.11+r()*.35)*H;
  travel(0,t*2.5,x,y,W*.28,H*.23,0,.97);
  for(let i=1;i<=Math.ceil(count);i++){
   const u=i/15,v=u>1?2-u:u,q=clamp(count+1-i);
   drawTile(i>15?1:0,x+v*W*.43,y+Math.min(u,1)*H*.52-Math.max(0,u-1)*H*.32,W*(.28-.13*v)*q,H*(.23-.08*v)*q,u*t*.76,.97-v*.6)
  }
 }
 if(p.tiles){
  const t=p.tiles,r=rng(33),n=1+9*t,m=1+3*t;
  const dx=W*(.42+.54*clamp(t))/n,dy=Math.min(H*.81/m,dx*.89),x=r()*(W-dx*n),y=r()*(H-dy*m);
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
   const q=clamp(n-i)*clamp(m-j);
   if(!i&&!j)travel(0,clamp(t*4),x+dx*.5,y+dy*.5,dx*.967,dy*.967,0,1);
   else drawTile(i+j*10,x+(i+.5)*dx,y+(j+.5)*dy,dx*.967*q,dy*.967*q,0,1-(i+j*n)*.77/(n*m))
  }
 }
 if(p.splice){const t=p.splice,r=rng(34);
  for(let i=0;i<13*t;i++){const q=clamp(t*13-i),w=W*(.07+r()*.32)*q,h=H*(.035+r()*.31)*q;
   drawTile(i,W*(.07+r()*.86),H*(.09+r()*.82),w,h,(r()-.5)*t*.7,.26+r()*.72)}}
 if(p.mirror)withCtx(()=>{const t=p.mirror,w=W*(t<=1?.81*t:.81+.19*(t-1)),x=clamp(.65*W-w*.5,0,W-w);
   const a=snap();ctx.translate(2*x+w,0);ctx.scale(-1,1);ctx.drawImage(a,x,0,w,H,x,0,w,H)});
 if(p.fan){const t=p.fan,r=rng(36),x=(.2+r()*.52)*W,y=(.3+r()*.41)*H;
  travel(0,t*3,x+S*.24,y,S*.25,S*.37,0,.73);
  for(let i=1;i<=Math.ceil(17*t);i++){const q=clamp(17*t-i+1),theta=(i-1+q)*.2;
   drawTile(i,x+Math.cos(theta)*S*.24,y+Math.sin(theta)*S*.24,S*.25*q,S*.37*q,theta,.73)}}
 if(p.loops){const t=p.loops,r=rng(37),d=.54+.32*clamp(t)+.07*Math.max(0,t-1),x=r(),y=r();
  const a=snap();for(let i=0;i<11*t;i++){let z=d**(i+1)*clamp(11*t-i);ctx.drawImage(a,W*(1-z)*x,H*(1-z)*y,W*z,H*z)}}
 if(p.columns||p.seam){const a=snap(),r=rng(12),n=p.columns?2+Math.ceil(p.columns*8):2;
  fill();for(let i=0;i<n;i++){const x=i/n*W,w=W/n, y=(r()-.5)*H*p.columns*.93,k=1-.36*Math.abs(p.seam);
   const u=x+(i<n/2?-1:1)*W*p.seam*.18, h=H*k;
   ctx.drawImage(a,x,0,w,H,u,y+H*(1-k)*.5,w+.2,h)}}
 if(p.air||p.zoom||p.offsetX||p.offsetY||p.angle||p.skew)withCtx(()=>{
  const a=snap(),z=(1-p.air*.83)*(1+p.zoom*1.95);fill();
  ctx.translate(W*(.5+p.offsetX*.84),H*(.5+p.offsetY*.84));ctx.rotate(p.angle*1.2);
  ctx.transform(z,0,p.skew*z*.93,z,0,0);ctx.drawImage(a,-W/2,-H/2)});
 if(p.rip){let t=p.rip,r=rng(41),a=snap(),x=W*(.25+.47*r()),q=(r()-.5)*W*.48;
   let points=[];for(let i=0;i<=240;i++){let u=i/240;points.push([x+q*(u-.5)+S*t*((r()-.5)*.023+.015*Math.sin(19*u)+.009*Math.sin(52*u)),u*H])}
   withCtx(()=>{poly([...points,[W,H],[W,0]]);ctx.clip();fill();ctx.translate(S*t*.035,-H*t*.16);ctx.rotate(.14*t);ctx.drawImage(a,0,0)})}
 if(p.slip){const t=p.slip,r=rng(42),a=snap();for(let i=0;i<Math.ceil(t*28);i++){
  const h=H*(.003+.094*r()**2),y=r()*(H-h),x=(r()-.5)*W*t*.91*clamp(t*28-i);
  ctx.drawImage(a,0,y,W,h,x,y,W,h);ctx.drawImage(a,0,y,W,h,x+(x<0?W:-W),y,W,h)}}
 if(p.stretch){const t=p.stretch,r=rng(43),a=snap();for(let i=0;i<Math.ceil(3*t);i++){
   const x=(.11+.66*r())*W,y=(.1+.55*r())*H,w=W*(.25+.67*r()),h=H*(.13+.66*r()),q=t*clamp(t*3-i);
   if(i%2)ctx.drawImage(a,x,y,Math.min(w,W-x),Math.max(1,H*.002),x,y,Math.min(w,W-x),h*q);
   else ctx.drawImage(a,x,y,Math.max(1,W*.003),h,x,y,w*q,h)}}
 if(p.stripes){let t=p.stripes,r=rng(44),a=snap(),x=W*r()*.46,y=H*r()*.52,h=H*(.13+t*.43);
   for(let i=0;i<Math.ceil(85*t);i++){let w=W*(.001+.012*r());if(x>=W)x=r()*W*.35;ctx.drawImage(a,r()*(W-w),y,w,h,x,y,w,h*clamp(85*t-i));x+=w*(1+r())}}
 if(p.fold){const t=p.fold,r=rng(45),x=(.22+r()*.43)*W,a=snap(),w=W*.325*t;
  withCtx(()=>{ctx.translate(x,0);ctx.transform(-.8,t*.42,0,1,0,0);ctx.drawImage(a,x,0,w,H,-w,0,w,H);
   const g=ctx.createLinearGradient(-w,0,0,0);g.addColorStop(0,'#fff0');g.addColorStop(.83,'#fff6');g.addColorStop(1,'#0008');ctx.fillStyle=g;ctx.fillRect(-w,0,w,H)})}
 if(p.shards){let t=p.shards,r=rng(46),a=snap();for(let i=0;i<Math.ceil(14*t);i++)withCtx(()=>{
   let x=W*r(),y=H*r(),d=S*(.08+.41*r());ctx.translate(x,y);
   poly([[-d*.6,0],[d*.7,-d*r()],[d*.35,d*.7]]);ctx.clip();ctx.rotate((r()-.5)*t*3*clamp(14*t-i));ctx.drawImage(a,-x,-y)})}
 if(p.echo)withCtx(()=>{
  const t=p.echo,a=snap(),meter=canvas(1,1),g=meter.getContext('2d');
  g.drawImage(a,0,0,1,1);
  const sample=g.getImageData(0,0,1,1).data;
  // Displace ink only. At zero displacement min(a,a) and max(a,a) equal a.
  ctx.globalCompositeOperation=sample[0]+sample[1]+sample[2]>382?'darken':'lighten';
  ctx.drawImage(a,W*t*.18,-H*t*.1)
 });
 if(p.blocks){let t=p.blocks,r=rng(47),a=snap();for(let i=0;i<Math.ceil(105*t);i++){
   const m=S/35,w=(1+Math.floor(6*r()))*m,h=(1+Math.floor(4*r()))*m;
   ctx.drawImage(a,r()*(W-w),r()*(H-h),w,h,Math.floor(r()*W/m)*m,Math.floor(r()*H/m)*m,w*clamp(105*t-i),h)}}
 if(p.erase){let t=p.erase,r=rng(48);ctx.fillStyle='#fff';for(let i=0;i<Math.ceil(52*t);i++)ctx.fillRect(r()*W*.8,r()*H,W*(.13+.72*r())*clamp(52*t-i),H*(.001+t*.034*r()**3))}
 withCtx(()=>{
  ctx.globalCompositeOperation='difference';ctx.fillStyle=ctx.strokeStyle='white';ctx.lineWidth=Math.max(S*.00115,.65);
  if(p.rays){let t=p.rays,r=rng(51),x=W*r(),y=H*r();ctx.lineWidth=Math.max(S*.00054,.4);ctx.beginPath();
   for(let i=0;i<Math.ceil(70*t);i++){const f=clamp(70*t-i);ctx.moveTo(x,y);ctx.lineTo(x+((i%2?W:0)-x)*f,y+(r()*H-y)*f)}ctx.stroke()}
  if(p.cross){let t=p.cross,r=rng(52),d=S*(.008+t*.018);for(let i=0;i<Math.ceil(t*19);i++){
   const [u,v,w,h]=box(i);let x=i<boxes.length?u+w*.5:r()*W,y=i<boxes.length?v+h*.5:r()*H;
   const arm=d*clamp(19*t-i);ctx.beginPath();ctx.arc(x,y,arm*.7,0,Math.PI*2);ctx.moveTo(x-arm,y);ctx.lineTo(x+arm,y);ctx.moveTo(x,y-arm);ctx.lineTo(x,y+arm);ctx.stroke()}}
  if(p.border){let t=p.border,count=t*Math.min(13,boxes.length+2);for(let i=0;i<Math.min(19,count);i++){
   let [x,y,w,h]=box(i),d=S*t*(i+1)*.009;
   const perimeter=(w+h+4*d)*2;
   if(perimeter<=0)continue;
   ctx.setLineDash([perimeter*clamp(count-i),perimeter+1]);ctx.strokeRect(x-d,y-d,w+2*d,h+2*d)
  }ctx.setLineDash([])}
  if(p.circles){let t=p.circles,r=rng(54);ctx.lineWidth=S*(.001+.004*t);
   for(let i=0;i<Math.ceil(12*t);i++){let [x,y,w,h]=box(i);ctx.beginPath();ctx.ellipse(x+w*r(),y+h*r(),S*(.025+.13*r()),S*(.02+.14*r()),r(),0,Math.PI*2*clamp(12*t-i));ctx.stroke()}}
  if(p.matrix){let n=3+p.matrix*21,q=clamp(p.matrix*8);ctx.lineWidth=Math.max(.5,S*.0007);ctx.beginPath();for(let i=1;i<n;i++){ctx.moveTo(i*W/n,0);ctx.lineTo(i*W/n,H*q);ctx.moveTo(0,i*H/n);ctx.lineTo(W*q,i*H/n)}ctx.stroke()}
  if(p.bar){const r=rng(53),t=p.bar;ctx.globalCompositeOperation='source-over';ctx.fillStyle='#090909';
   for(let i=0;i<Math.ceil(t*8);i++)ctx.fillRect(W*r()*.6,H*r(),W*(.22+.63*r())*clamp(t*8-i),S*(.003+.056*t*r()))}
 });
 finishPrint(ctx,p,seed,src,snap);
 if(state.mask){let {x,y,w,h,mode}=state.mask;withCtx(()=>{
  ctx.beginPath();if(mode==='inside')ctx.rect(0,0,W,H);ctx.rect(x*W,y*H,w*W,h*H);ctx.clip('evenodd');ctx.drawImage(src,0,0)})}
 if(tmp){tmp.width=tmp.height=1}
 return dest;
}

function finishPrint(ctx,p,seed,src,snap){
 const W=src.width,H=src.height,S=Math.min(W,H),M=Math.max(W,H);
 if(p.pixel){
  const res=Math.min(M,1400/(1+105*p.pixel**2)),c=canvas(res*W/M,res*H/M);
  c.getContext('2d').drawImage(ctx.canvas,0,0,c.width,c.height);
  ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(c,0,0,W,H);ctx.restore();c.width=c.height=1
 }
 if(p.ink){let a=snap(),s=p.ink*S*.0038;
  ctx.save();ctx.globalCompositeOperation='darken';
  for(let i=0;i<6;i++)ctx.drawImage(a,Math.cos(i*Math.PI/3)*s,Math.sin(i*Math.PI/3)*s);
  ctx.restore()}
 if(p.bw||p.negative||p.dot||p.dither||p.xerox||p.grain||p.misreg){
  const G=p.grain*137,B=p.bw,N=p.negative,D=p.dot,I=p.dither,X=p.xerox,T=p.misreg;
  const a=ctx.getImageData(0,0,W,H),o=a.data,s=T?o.slice():o;
  const step=Math.round(S*.026*T)*4,period=Math.max(2.6,(.003+.017*D)*S),U=6.2831853/period;
  const dx=new Float32Array(W),dy=new Float32Array(W),m=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5],scale=1200/M/(1+I*2);
  const color=(1-clamp(B))*(1-clamp(X))*(1-clamp(I))*(1-.65*clamp(D));
  const solar=clamp(N),shadows=1+Math.max(0,B-1)*3+Math.max(0,N-1)*2;
  const contrast=1+18*X**3,screenGain=D*8,ditherGain=I*I*(5+25*I);
  let rnd=seed|1;
  if(D)for(let x=0;x<W;x++){dx[x]=Math.sin(U*x);dy[x]=Math.cos(U*x)}
  for(let y=0,k=0;y<H;y++){
   // Roll the negative across the stock. An opacity ramp would wipe
   // out all tonal detail at 50%. Here each exposed pixel is inverted.
   const strip=Math.floor(y/H*29);
   const reveal=N?W*(solar+solar*(1-solar)*.76*Math.sin(strip*2.49+seed*.13)):0;
   const yd=(Math.floor(y*scale)%4)*4,sy=D?Math.sin(y*U):0,cy=D?Math.cos(y*U):0;
   for(let x=0;x<W;x++,k+=4){
    let R=s[(x*4>=step?k-step:k)],g=s[k+1],b=s[(x*4+step<W*4?k+step:k)+2];
    let l=R*.27+g*.63+b*.10, v=(l-128)*shadows+128, mul=color;
    if(X)v=clamp((v-128+X*7)*contrast+128,0,255);
    if(D){let threshold=127+62*(dx[x]*cy+dy[x]*sy);
      v=clamp(v+(v-threshold)*screenGain,0,255)}
    if(I){const h=16*m[yd+Math.floor(x*scale)%4]+8;v=clamp(v+(v-h)*ditherGain,0,255)}
    if(x<reveal){v=255-v;mul=-mul}
    if(G){rnd^=rnd<<13;rnd^=rnd>>>17;rnd^=rnd<<5;v+=((rnd&255)+(rnd>>>8&255)+(rnd>>>16&255)-383)*G/360}
    o[k]=v+(R-l)*mul;o[k+1]=v+(g-l)*mul;o[k+2]=v+(b-l)*mul
   }
  }
  ctx.putImageData(a,0,0)
 }
 if(p.dust){let t=p.dust,r=random32(seed+156893);ctx.save();ctx.globalCompositeOperation='difference';ctx.fillStyle='white';
  for(let i=0;i<t*4300;i++){let d=S*(.00045+.003*r()**7);ctx.globalAlpha=.3+.7*r();ctx.fillRect(r()*W,r()*H,d,i%117===0?S*t*.22*r():d)}ctx.restore()}
}
