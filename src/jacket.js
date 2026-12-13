// Flat outside of a paperback jacket. Profile dimensions are in millimetres.
// The cover is separate from the page sequence so folios and imposition stay intact.
let jacketProfile=null;
const jacketPanels=[['left','Левый клапан'],['back','Оборот'],['spine','Корешок'],['front','Лицо'],['right','Правый клапан']];
const jacketLabels={front:'Название',frontNote:'Подзаголовок',back:'Текст на обороте',backNote:'Подпись на обороте',spine:'Корешок',left:'Левый клапан',right:'Правый клапан'};
function jacketBookSize(u){
 if(!u)return [148,210];
 const {w,h}=dimensions(u);
 const fraction=u.spread?(u.right&&!u.s.size?gutter(u):.5):1;
 return [mm(w*fraction),mm(h)]
}
function jacketDefaults(u,source='',profile={}){
 const [width,height]=jacketBookSize(u),demoBook=/^Montage\.pdf$/i.test(source);
 const title=demoBook?'Генеративный дизайн':String(source).replace(/\.pdf$/i,'').replace(/_/g,' ').trim().slice(0,256);
 const base={text:'',font:'Onest',weight:400,ink:'#17171a',size:12,leading:121,tracking:0,x:0,y:0,width:100,align:'left'};
 const scale=clamp(width/180,.5,3);
 return {width,height,spine:10,left:0,right:0,bleed:profile.outer??3,margin:profile.margin??5,
   marks:!!profile.marks,folds:false,reverse:false,continuous:false,paper:'#f7f5ed',spineInk:'#16161a',tint:'#2c42dc',
   motif:'route',density:32,photos:{},
   text:{
    front:{...base,text:title,size:Math.round(57*scale),weight:700,leading:97,tracking:-3},
    frontNote:{...base,text:demoBook?'как проектирование пространства возможностей':'',size:Math.round(17*scale),width:78,y:100},
    back:{...base,width:73,size:Math.round(15*scale)},
    backNote:{...base,y:100},
    spine:{...base,ink:'#ffffff',weight:500,text:title,size:13,align:'center',y:50},
    left:{...base},right:{...base}
   }}
}
function jacketSettings(value){
 if(!value||typeof value!=='object')return null;
 const o=jacketDefaults();
 const num=(n,min,max,f)=>Number.isFinite(n)?clamp(n,min,max):f;
 const color=(s,f)=>typeof s==='string'&&/^#[0-9a-f]{6}$/i.test(s)?s:f;
 for(const [key,a,b] of [['width',20,1200],['height',20,1500],['spine',0,250],['left',0,700],['right',0,700],['margin',0,150],['bleed',0,30],['density',4,96]])o[key]=num(value[key],a,b,o[key]);
 for(const k of ['marks','folds','reverse','continuous'])o[k]=!!value[k];
 for(const k of ['paper','spineInk','tint'])o[k]=color(value[k],o[k]);
 if(['off','route','pleat'].includes(value.motif))o.motif=value.motif;
 for(const [k,s] of Object.entries(o.text)){
  const v=value.text?.[k];if(!v)continue;
  if(typeof v.text==='string')s.text=v.text.slice(0,10000);
  if(families.includes(v.font))s.font=v.font;
  if(['left','center','right'].includes(v.align))s.align=v.align;
  s.ink=color(v.ink,s.ink);
  for(const [p,a,b] of [['weight',100,900],['size',2,700],['leading',65,300],['tracking',-12,80],['x',0,100],['y',0,100],['width',5,100]])s[p]=num(v[p],a,b,s[p]);
 }
 for(const part of ['wrap',...jacketPanels.map(row=>row[0])]){
  const v=value.photos?.[part];
  if(typeof v?.asset!=='string'||!/^img[a-z0-9]{1,70}$/.test(v.asset))continue;
  o.photos[part]={asset:v.asset,fit:v.fit==='inside'?'inside':'cover',x:num(v.x,0,100,50),y:num(v.y,0,100,50),zoom:num(v.zoom,100,450,100)}
 }
 return o
}
function jacketPlan(s){
 const width=pts(s.left+s.width*2+s.spine+s.right),height=pts(s.height),bleed=pts(s.bleed);
 const cfg=pressSettings({outer:s.bleed,top:s.bleed,bottom:s.bleed,inner:s.bleed,marks:s.marks||s.folds,margin:s.margin});
 const box=pressBox(width,height,0,null,cfg),parts=[],folds=[];
 if(!s.marks)box.marks=[];
 let x=bleed;
 for(const [key,name] of jacketPanels){
  const w=pts(key==='front'||key==='back'?s.width:s[key]);
  if(!w)continue;
  if(parts.length)folds.push(x);
  const pad=key==='spine'?Math.min(pts(s.margin),w*.16):pts(s.margin);
  parts.push({key,name,x,y:bleed,w,h:height,pad,vertical:pts(s.margin)});
  x+=w
 }
 if(s.folds)for(const x of folds){
  const a=x+box.gap;
  box.marks.push([a,pts(3),a,pts(7)],[a,box.mh-pts(3),a,box.mh-pts(7)])
 }
 return {box,parts,folds,bleed}
}
function jacketPattern(s,W,H){
 if(s.motif==='off')return [];
 const items=[],count=Math.round(s.density);
 for(let n=0;n<count;n++){
  const a=n/(count-1),points=[];
  const pleat=s.motif==='pleat';
  for(let i=0;i<=(pleat?20:118);i++){
   const x=i/(pleat?20:118),k=2*Math.PI;
   const y=pleat?.48+.23*a+(i%2?.12:-.08)*Math.cos(x*k*.97+a*2):
    .58+.11*Math.sin(k*(1.67*x+.67*a))+.09*Math.sin(k*(.83*x-.19*a))+.18*(a-.5);
   points.push([x,y])
  }
  items.push({type:'line',points,color:s.tint,stroke:Math.max(.45,H*.00145)*36/count/H})
 }
 return items
}
// Text is fitted by rewrapping at a smaller size. Keep manual hard breaks,
// including empty lines. Never squeeze glyphs or substitute an image.
function jacketLines(v,r,reverse){
 const spine=r.key==='spine',angle=spine?(reverse?-90:90):0;
 const aw=spine?r.h-r.vertical*2:r.w-r.pad*2,ah=spine?r.w-r.pad*2:r.h-r.vertical*2;
 if(aw<.1||ah<.1)return null;
 const width=aw*v.width/100,measure=copyMeasure(v.font,v.weight,v.tracking);
 const tokens=takeWords(v.text.trim(),true);
 if(!tokens.length)return {lines:[],size:v.size};
 function layout(size){
  const lines=[],leading=size*v.leading/100;
  const max=Math.floor((ah-size*1.14)/leading+.00001)+1;
  if(max<1)return null;
  if(spine){
   const text=tokens.join(' ').replace(/\s+/g,' ').trim();
   const w=measure(text)*size;if(w>width+.001)return null;
   lines.push({text,w})
  }else{
   for(let p=0;p<tokens.length;){
    if(lines.length>=max)return null;
    const row=breakWords(tokens,p,width/size,measure);
    p=row.next;
    const w=measure(row.text)*size;
    if(w>width+.001)return null;
    lines.push({text:row.text,w})
   }
  }
  const h=size*1.14+(lines.length-1)*leading;
  const top=(ah-h)*v.y/100;
  for(const [i,q] of lines.entries()){
   const start=(aw-width)*v.x/100+(width-q.w)*(v.align==='center'?.5:v.align==='right'?1:0);
   const baseline=top+i*leading+size*.87;
   q.x=spine?(reverse?r.x+r.pad+baseline:r.x+r.w-r.pad-baseline):r.x+r.pad+start;
   q.baseline=spine?(reverse?r.y+r.h-r.vertical-start:r.y+r.vertical+start):r.y+r.vertical+baseline;
   q.angle=angle
  }
  return {size,lines,area:spine?null:{left:r.x+r.pad+(aw-width)*v.x/100,right:r.x+r.pad+(aw-width)*v.x/100+width,top:r.y+r.vertical+top,bottom:r.y+r.vertical+top+h}}
 }
 let result=layout(v.size);
 if(result)return result;
 let low=2,high=v.size;
 result=layout(low);if(!result)return null;
 for(let n=0;n<15;n++){
  const mid=(low+high)/2,attempt=layout(mid);
  if(attempt){low=mid;result=attempt}else high=mid
 }
 return result
}
function jacketScene(input,images={},profile={}){
 const s=jacketSettings(input);
 if(!s)throw Error('Нет параметров обложки.');
 const plan=jacketPlan(s),{box,parts,bleed}=plan,W=box.bw,H=box.bh;
 const items=[],warnings=[],errors=[],sizeMap={};
 function rect(x,y,w,h,color){items.push({type:'rect',x:x/W,y:y/H,w:w/W,h:h/H,color})}
 function photo(key,label,x,y,w,h){
  const p=s.photos[key];if(!p)return;
  const bitmap=images[p.asset];
  const iw=bitmap?.naturalWidth||bitmap?.width,ih=bitmap?.naturalHeight||bitmap?.height;
  if(!iw||!ih){errors.push(label+' · загрузи фотографию заново.');return}
  const scale=(p.fit==='inside'?Math.min(w/iw,h/ih):Math.max(w/iw,h/ih))*p.zoom/100;
  const ww=iw*scale,hh=ih*scale;
  const visiblePPI=72/scale;
  if(visiblePPI<(profile.minPpi||300)-.1)warnings.push(label+' · фото '+Math.round(visiblePPI)+' ppi, ниже порога '+(profile.minPpi||300)+' ppi.');
  items.push({type:'image',x:(x+(w-ww)*p.x/100)/W,y:(y+(h-hh)*p.y/100)/H,w:ww/W,h:hh/H,bitmap,clip:[x/W,y/H,w/W,h/H]})
 }
 if(s.left>s.width||s.right>s.width)errors.push('Клапан шире одной стороны обложки.');
 if(s.margin*2>=Math.min(s.width,s.height))errors.push('Уменьши безопасное поле.');
 if(s.spine&&s.continuous&&!s.photos.wrap&&!s.photos.spine&&s.text.spine.text.trim()&&s.text.spine.ink.toLowerCase()===s.paper.toLowerCase())warnings.push('Корешок · цвет текста совпадает с бумагой.');
 if(s.bleed===0)warnings.push('Вылеты отключены.');
 rect(0,0,W,H,s.paper);photo('wrap','Вся обложка',0,0,W,H);
 for(const [i,r] of parts.entries()){
  const x=!i?0:r.x,edge=i===parts.length-1?W:r.x+r.w;
  if(r.key!=='spine')photo(r.key,r.name,x,0,edge-x,H)
 }
 items.push(...jacketPattern(s,W,H));
 const spine=parts.find(r=>r.key==='spine');
 if(spine){if(!s.continuous)rect(spine.x,0,spine.w,H,s.spineInk);photo('spine','Корешок',spine.x,0,spine.w,H)}
 for(const r of parts){
  let primary;
  for(const k of [r.key,r.key+'Note']){
   const v=s.text[k];if(!v?.text.trim())continue;
   const layout=jacketLines(v,r,s.reverse);
   if(!layout){errors.push(jacketLabels[k]+' · текст не помещается. Сократи его или уменьши поля.');continue}
   const {lines,size,area}=layout;
   sizeMap[k]=size;
   if(size<v.size-.05)warnings.push(jacketLabels[k]+' · кегль уменьшен до '+(Math.floor(size*10)/10).toLocaleString('ru-RU')+' пт.');
   if(size<(profile.minPt||8)-.01)warnings.push(jacketLabels[k]+' · мелкий текст, проверь на бумаге.');
   if(area&&primary&&area.right>primary.left&&area.left<primary.right&&area.top<primary.bottom&&area.bottom>primary.top)
     warnings.push(r.name+' · текстовые рамки пересекаются.');
   primary=area;
   for(const line of lines)if(line.text){
    items.push({type:'text',role:k==='front'?'head':'body',jacketKey:k,font:v.font,weight:v.weight,tracking:v.tracking,color:v.ink,
     x:line.x/W,y:(line.baseline-size*.87)/H,baseline:line.baseline/H,w:line.w/W,h:size*1.14/H,px:size/H,text:line.text,angle:line.angle})
   }
  }
 }
 return {s,plan,errors,warnings,sizeMap,scene:{items,w:W,h:H}}
}
async function jacketPDF(input,images,profile={}){
 const result=jacketScene(input,images,profile);
 if(result.errors.length)throw Error(result.errors[0]);
 const {box}=result.plan;
 const pdf=await PDFLib.PDFDocument.create(),page=pdf.addPage([box.bw,box.bh]);
 const pen=onestVectorLayer(pdf,{lossless:true,blackType:!!profile.black,strictMetrics:!!profile.colourMode});
 await pen.drawScene(page,result.scene,0,box.bw);
 pressWrap(pdf,page,box,true);
 pdf.setTitle((result.s.text.front.text.trim().replace(/\s+/g,' ').slice(0,128)||'Книга')+' · Обложка');
 pdf.setCreator('Сдвиг');
 const blob=new Blob([await pdf.save()],{type:'application/pdf'});
 return typeof printColourPDF==='function'?await printColourPDF(blob,profile):blob
}
