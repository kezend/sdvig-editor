// Physical edition. Measurements are in mm. Keep print geometry separate from
// the editable artboard so unequal facing pages never stretch one another.
function stockLeaf(v={}){
 const n=(key,f,a,b)=>Number.isFinite(v[key])?clamp(v[key],a,b):f;
 const choice=(key,all)=>all.includes(v[key])?v[key]:all[0];
 const width=n('width',148,10,3000),height=n('height',210,10,3000);
 const kind=choice('kind',['sheet','insert','fold']);
 const flap=n('flap',Math.min(55,width*.5),3,width);
 const w=width+(kind==='fold'?flap:0);
 const holeW=n('holeW',Math.min(55,width*.45),2,w-2);
 const holeH=n('holeH',Math.min(55,height*.42),2,height-2);
 return {width,height,kind,flap,
  paper:choice('paper',['original','white','cream','vellum','color']),
  tone:/^#[0-9a-f]{6}$/i.test(v.tone)?v.tone:'#e7dfc7',show:n('show',36,0,100),
  holes:choice('holes',['none','rect','ellipse']),holeW,holeH,
  x:n('x',(w-holeW)/2,1,w-holeW-1),y:n('y',(height-holeH)/2,1,height-holeH-1),
  under:choice('under',['stack','next','previous']),
  fit:choice('fit',['contain','cover']),align:choice('align',['middle','top','bottom']),
  loss:n('loss',5,0,Math.min(80,width*.45))}
}
function readStock(raw){
 if(!Array.isArray(raw))return null;
 const sides=[0,1].map(i=>raw[i]&&typeof raw[i]==='object'?stockLeaf(raw[i]):null);
 return sides.some(Boolean)?sides:null
}
function stockActive(u){
 return !!u?.stock?.some(Boolean)||!!u?.prev?.some(q=>q.stock?.[0])
}
function stockPages(book=units,profile=pressProfile){
 const pages=[],spreads=[];
 function add(u,i,j,pair,side,group){
  const leaf=u.prev?.[j]||u;
  const size=dimensions(u),mid=pair?(u.right&&!u.s.size?gutter(u):.5):1;
  const left=j?mid:0,right=j?1:mid;
  const width=mm((right-left)*size.w),height=mm(size.h);
  const base=leaf!==u&&leaf.s.paper!=='white'?leaf.s:u.s;
  const raw=u.stock?.[j]||(u!==leaf&&leaf.stock?.[0]);
  const def=stockLeaf({width,height,show:base.show,tone:base.tone,loss:5,
   ...(base.paper==='vellum'?{paper:'vellum'}:{})});
  const rec={u,leaf,i,j,pair,left,right,side,group,idx:pages.length,
    width,height,def,c:raw?stockLeaf(raw):{...def},custom:!!raw};
  pages.push(rec);group[side]=rec
 }
 let last=null;
 for(const [i,u] of book.entries()){
  if(u.spread||u.prev){
   const group=[null,null];spreads.push(group);
   for(const j of [0,1])add(u,i,j,true,j,group);
   last=null;continue
  }
  if(last){add(u,i,0,false,1,last);last=null;continue}
  const solo=!pages.length&&profile.firstRight!==false;
  const group=[null,null];spreads.push(group);
  add(u,i,0,false,solo?1:0,group);if(!solo)last=group
 }
 for(const [i,group] of spreads.entries())for(const f of group)if(f){
  f.turn=i;f.below=spreads[i+(f.side?1:-1)]?.[f.side]||null;
  f.back=spreads[i+(f.side?1:-1)]?.[f.side?0:1]||null
 }
 return {pages,spreads}
}
function stockWidth(c){return c.width+(c.kind==='fold'?c.flap:0)}
function stockReverse(c){return stockLeaf({...c,x:stockWidth(c)-c.x-c.holeW})}
function stockWarning(f){
 const c=f.c,m=[];
 if(c.holes!=='none'){
  const x=stockWidth(c),l=c.x,r=x-c.x-c.holeW;
  if(Math.min(l,r,c.y,c.height-c.holeH)<3)m.push('До высечки меньше 3 мм от края.');
  if((f.side?l:r)<c.loss)m.push('Часть окна скрыта в корешке.');
  const hinge=f.side?c.width:c.flap;
  if(c.kind==='fold'&&hinge>c.x-1&&hinge<c.x+c.holeW+1)m.push('Окно пересекает сгиб.')
 }
 const back=f.back?.c;
 if(back){
  const approx=(a,b)=>Math.abs(a-b)<.05;
  const rev=stockReverse(c);
  if(!approx(back.width,c.width)||!approx(back.height,c.height)||!approx(stockWidth(c),stockWidth(back)))m.push('Размер оборота отличается.');
  if(back.holes!==c.holes||c.holes!=='none'&&['x','y','holeH','holeW'].some(k=>!approx(back[k],rev[k])))m.push('Высечка не совпадает с оборотом.');
  if(back.paper!==c.paper||c.paper==='color'&&back.tone!==c.tone)m.push('У оборота другая бумага.')
 }
 return m
}
function stockPaper(c){
 return c.paper==='cream'?'#f4edd9':c.paper==='color'?c.tone:c.paper==='vellum'?'#f6f5ed':'#ffffff'
}
function stockFaceScene(scene,f,preview=false){
 const c=f.c,W=pts(stockWidth(c)),H=pts(c.height);
 const sw=scene.w*(f.right-f.left),sh=scene.h;
 const [x,y,w,h]=containBox(sw,sh,W,H,c.fit);
 const sx=w/sw*scene.w/W,sy=h/H,dx=x/W-f.left*sx,dy=y/H;
 const items=[];
 if(preview||c.paper==='original')items.push({type:'rect',background:true,x:0,y:0,w:1,h:1,color:stockPaper(c)});
 for(const q of scene.items){
  if(!q||q.opacity===0)continue;
  if(q.background&&q.type==='rect'&&c.paper!=='original')continue;
  const v=liveSideClip(q,f.left,f.right);if(!v)continue;
  const a=livePlace(v,dx,dy,sx,sy);
  const [cx,cy,cw,ch]=a.clip;
  const minX=Math.max(0,cx),maxX=Math.min(1,cx+cw);
  const minY=Math.max(0,cy),maxY=Math.min(1,cy+ch);
  if(minX>=maxX||minY>=maxY)continue;
  a.clip=[minX,minY,maxX-minX,maxY-minY];
  if(a.type==='text'&&liveCropBox(a,W/H).w<=1e-7)continue;
  items.push(a)
 }
 return {w:W,h:H,items}
}
function stockDamage(f,scene){
 const c=f.c,W=stockWidth(c),H=c.height,aspect=W/H;
 const hinge=f.side?c.width:c.flap;
 let text=0,photos=0,foot=0;
 for(const q of scene.items){
  if(q.background||q.opacity===0||q.role==='accent'||!['text','image'].includes(q.type))continue;
  const b=liveCropBox(q,aspect);
  if(b.w<=0||b.h<=0)continue;
  const l=W*b.x,r=W*(b.x+b.w),t=H*b.y,d=H*(b.y+b.h);
  if(c.holes!=='none'&&l<c.x+c.holeW&&r>c.x&&t<c.y+c.holeH&&d>c.y){
   const a=c.holeW*.5,e=c.holeH*.5,X=c.x+a,Y=c.y+e;
   if(c.holes==='rect'||Math.hypot((clamp(X,l,r)-X)/a,(clamp(Y,t,d)-Y)/e)<1){
    if(q.type==='text')text++;else photos++
   }
  }
  if(c.kind==='fold'&&q.type==='text'&&l<hinge&&r>hinge)foot++
 }
 const list=[];
 if(text)list.push('Строк под высечкой · '+text+'.');
 if(photos)list.push('Фото под высечкой · '+photos+'.');
 if(foot)list.push('Строк на сгибе · '+foot+'.');
 return list
}
async function stockArtwork(f,high=false,protect=false){
 const i=f.i;
 function source(a){
  return {...a,s:{...a.s,protectPhotos:true},prev:a.prev?.map(source),halves:a.halves?.map(source)}
 }
 const u=protect?source(f.u):f.u;
 const d=dimensions(u),edge=high?clamp(Math.ceil(Math.max(d.w,d.h)*300/72),100,5200):1250;
 const buf=await prepare(u,i,edge,high,{lossless:high});
 const scene=liveScene(u,buf,true);
 if(scene)return scene;
 const bitmap=material(buf,u,edge,null,false,true);
 return {...d,flat:true,items:[{type:'image',x:0,y:0,w:1,h:1,bitmap}]}
}
function stockDieline(pdf,box,f){
 const W=box.width,H=box.height,c=f.c;
 const page=pdf.addPage([W,H]);
 const magenta=PDFLib.cmyk(0,1,0,0),cyan=PDFLib.cmyk(1,0,0,0);
 const cut={borderColor:magenta,borderWidth:.25};
 if(c.holes!=='none'){
  const x=pts(c.x),y=H-pts(c.y+c.holeH),w=pts(c.holeW),h=pts(c.holeH);
  if(c.holes==='rect')page.drawRectangle({...cut,x,y,width:w,height:h});
  else page.drawEllipse({...cut,x:x+w/2,y:y+h/2,xScale:w/2,yScale:h/2})
 }
 if(c.kind==='fold'){
  const x=pts(f.side?c.width:c.flap);
  page.drawLine({start:{x,y:0},end:{x,y:H},thickness:.25,color:cyan})
 }
 pressWrap(pdf,page,box)
}
async function stockPackage(faces,profile,step=()=>true){
 const cfg=pressSettings(profile);
 if(cfg.colourMode)printColourProfile(cfg);
 const main=await PDFLib.PDFDocument.create(),guide=await PDFLib.PDFDocument.create();
 const writer=onestVectorLayer(main,{lossless:true,blackType:cfg.black,strictMetrics:!!cfg.colourMode});
 main.setCreator('Сдвиг');guide.setCreator('Сдвиг');
 main.setTitle('Книжный блок');guide.setTitle('Высечки и сгибы');
 const report=['Сдвиг · Книжный блок','Все размеры указаны в миллиметрах после обрезки. Раскладушки выведены полностью открытыми.',
  'Порядок полос в обоих PDF совпадает. Пустая полоса в шаблоне означает отсутствие высечек и сгибов.',
  'Пурпурный контур обозначает высечку. Голубой обозначает сгиб. Это отдельный технический шаблон без плашечных красок.',
  'При выборе материала в макете оттенок бумаги, просвечивание и тени остаются только в просмотре. Фон исходного оформления сохраняется в режиме «Как в редакторе».',
  'Типография должна проверить шаблон, цвет, совмещение сторон, вылеты и способ крепления.',
  'Вылеты · верх '+cfg.top+', низ '+cfg.bottom+', внутри '+cfg.inner+', снаружи '+cfg.outer+'.',
  printColourLabel(cfg),''];
 const names={original:'как в редакторе',white:'белая',cream:'кремовая',vellum:'калька',color:'цветная'};
 let previous=-1,scene;
 for(const [i,f] of faces.entries()){
  if(await step(i,faces.length)===false)throw Error('Подготовка остановлена');
  if(previous!==f.i){scene=null;scene=await stockArtwork(f,true,cfg.protect);previous=f.i}
  const face=stockFaceScene(scene,f);
  const c=f.c,W=face.w,H=face.h,box=pressBox(W,H,0,f.side,cfg);
  const p=main.addPage([W,H]);
  const fill=cfg.fill&&Object.values(box.bleed).some(x=>x>0);
  const display=fill?pressExtend(face,box):face;
  // No neighbouring text is allowed to reappear in the inner bleed.
  if(fill&&f.pair)for(const q of display.items){
   if(q.type!=='text')continue;
   const [x,y,w,h]=q.clip||[0,0,1,1];
   const left=f.side?Math.max(x,box.bleed.left/box.bw):x;
   const right=f.side?x+w:Math.min(x+w,1-box.bleed.right/box.bw);
   q.clip=[left,y,Math.max(0,right-left),h]
  }
  await writer.drawScene(p,display,0,display.w);
  pressWrap(main,p,box,fill);
  stockDieline(guide,box,f);
  report.push('Полоса '+(f.idx+1)+' · '+stockWidth(c).toFixed(2)+' × '+c.height+' · '+names[c.paper]+(c.paper==='color'?' '+c.tone:'')+
   (c.kind==='fold'?' · клапан '+c.flap+' мм '+(f.side?'справа':'слева'):c.kind==='insert'?' · вклейка':''));
  if(c.holes!=='none')report.push('Окно '+(c.holes==='rect'?'прямоугольное':'овальное')+' · '+c.holeW+' × '+c.holeH+' · от левого верхнего угла '+c.x+', '+c.y);
  if(scene.flat)report.push('Растровая основа. Проверь набор и разрешение вручную.');
  report.push(...stockWarning(f),...stockDamage(f,face),...pressInspect(face,box,cfg).map(n=>n.message),'')
 }
 if(await step(faces.length,faces.length)===false)throw Error('Подготовка остановлена');
 const blob=new Blob([await main.save()],{type:'application/pdf'});
 const colour=cfg.colourMode?await printColourPDF(blob,cfg):blob;
 const archive=fflate.zipSync({'Book.pdf':new Uint8Array(await colour.arrayBuffer()),'Dielines.pdf':await guide.save(),
   'Notes.txt':fflate.strToU8(report.join('\n'))},{level:0});
 return new Blob([archive],{type:'application/zip'})
}

// Preview the opening. Pages below the selected face are themselves composed
// from the edited document, never read from the raw PDF raster.
function stockUnder(f,pages){
 return f.c.under==='next'?pages[f.idx+1]:f.c.under==='previous'?pages[f.idx-1]:f.below
}
function stockPreview(group,pages,films,opened=true,guides=false){
 const base=group.filter(Boolean),dims=f=>f&&[opened?stockWidth(f.c):f.c.width,f.c.height];
 const below=f=>stockUnder(f,pages);
 const ww=pages.reduce((w,p)=>Math.max(w,dims(p)[0]),1),hh=pages.reduce((h,p)=>Math.max(h,p.c.height),1);
 const scale=Math.min(870/ww,1160/hh),half=Math.ceil(ww*scale)+17,H=Math.ceil(hh*scale)+34;
 const out=canvas(half*2,H),g=out.getContext('2d');
 const color='#e9e9ed';g.fillStyle=color;g.fillRect(0,0,out.width,H);
 const boxes=[];
 function draw(f,side,rear){
  const im=films.get(f);if(!im)return;
  const c=f.c,w=stockWidth(c)*scale,h=c.height*scale,visibleW=dims(f)[0]*scale;
  const dx=side?half:half-visibleW,y=c.align==='top'?17:c.align==='bottom'?H-h-17:(H-h)/2;
  const x=side?half:half-w;
  const ox=x+c.x*scale,oy=y+c.y*scale,ow=c.holeW*scale,oh=c.holeH*scale;
  const path=()=>{
   if(c.holes==='ellipse')g.ellipse(ox+ow/2,oy+oh/2,ow/2,oh/2,0,0,Math.PI*2);
   else g.rect(ox,oy,ow,oh)
  };
  const blank=stockPaper(c);
  const alpha=c.paper==='vellum'?1-c.show/100:1;
  g.save();
  if(!rear&&c.holes==='none'&&c.paper!=='vellum'){
   g.shadowColor='#1818202b';g.shadowBlur=13;g.shadowOffsetY=4;g.fillStyle=blank;g.fillRect(dx,y,visibleW,h);g.shadowColor='transparent'
  }
  g.beginPath();g.rect(dx,y,visibleW,h);g.clip();
  if(!rear&&c.holes!=='none'){
   g.beginPath();g.rect(dx-1,y-1,visibleW+2,h+2);g.closePath();
   if(c.holes==='ellipse')g.moveTo(ox+ow,oy+oh/2);
   path();g.clip('evenodd')
  }
  if(c.paper==='vellum'&&!rear){
   g.globalAlpha=alpha;g.fillStyle=blank;g.fillRect(dx,y,visibleW,h);g.globalAlpha=1;
   g.globalCompositeOperation='multiply'
  }else{g.fillStyle=blank;g.fillRect(dx,y,visibleW,h)}
  g.drawImage(im,x,y,w,h);g.globalCompositeOperation='source-over';
  if(c.kind==='fold'){
   const fold=side?x+c.width*scale:x+c.flap*scale;
   if(!opened){
    const fw=c.flap*scale,fl=side?dx+visibleW-fw:dx;
    g.save();g.beginPath();g.rect(fl,y,fw,h);g.clip();g.fillStyle=blank;g.fillRect(fl,y,fw,h);
    const back=films.get(f.back);
    if(back&&f.back.c.kind==='fold'&&Math.abs(f.back.c.flap-c.flap)<.1){
     const sw=back.width*f.back.c.flap/stockWidth(f.back.c);
     g.drawImage(back,side?0:back.width-sw,0,sw,back.height,fl,y,fw,h)
    }
    const sh=g.createLinearGradient(fl,y,fl+fw,y);
    sh.addColorStop(0,'#12121818');sh.addColorStop(.18,'#20202502');sh.addColorStop(1,'#1212180d');
    g.fillStyle=sh;g.fillRect(fl,y,fw,h);g.restore();
    g.strokeStyle='#11111832';g.strokeRect(fl,y,fw,h)
   }else{
    const r=Math.min(16,w/25),sh=g.createLinearGradient(fold-r,y,fold+r,y);
    sh.addColorStop(0,'#15151c00');sh.addColorStop(.45,'#15151c1b');sh.addColorStop(.55,'#ffffff66');sh.addColorStop(1,'#ffffff00');
    g.fillStyle=sh;g.fillRect(fold-r,y,2*r,h);
    if(guides&&!rear){g.strokeStyle='#1183da';g.lineWidth=2;g.setLineDash([7,5]);g.beginPath();g.moveTo(fold,y);g.lineTo(fold,y+h);g.stroke();g.setLineDash([])}
   }
  }
  if(!rear){
   const L=c.loss*scale;
   if(L>0){
    const grad=g.createLinearGradient(half,y,half+(side?1:-1)*L*1.7,y);
    grad.addColorStop(0,'#131319ec');grad.addColorStop(.25,'#1e1e2388');grad.addColorStop(.58,'#1d1d2840');grad.addColorStop(1,'#13131900');
    g.fillStyle=grad;g.fillRect(half,y,(side?1:-1)*L*1.7,h);
    if(guides){
     g.lineWidth=1.5;g.strokeStyle='#e07f14';g.beginPath();g.moveTo(half+(side?L:-L),y);g.lineTo(half+(side?L:-L),y+h);g.stroke()
    }
   }
   boxes.push({f,dx,y,x,width:visibleW,h,scale})
  }
  g.restore();
  g.strokeStyle='#20202c26';g.lineWidth=1;g.strokeRect(dx,y,visibleW,h);
  if(!rear&&c.holes!=='none'){
   g.save();g.beginPath();g.rect(dx,y,visibleW,h);g.clip();g.beginPath();path();
   g.strokeStyle=guides?'#cf1689':'#1b1b2138';g.lineWidth=guides?2.5:2;g.stroke();g.restore()
  }
 }
 for(const f of base)if(below(f))draw(below(f),f.side,true);
 for(const f of base)draw(f,f.side,false);
 return {out,boxes}
}

