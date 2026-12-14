// Book settings are millimetres. Geometry below this boundary is PDF points.
const pressDefaults=Object.freeze({top:3,bottom:3,outer:3,inner:3,margin:5,spine:10,marks:false,
  fill:true,black:false,split:true,wide:true,show:false,clear:true,protect:false,minPt:8,minPpi:300,firstRight:true});
function pressSettings(raw={}){
 const a={...pressDefaults};
 for(const [k,v] of Object.entries(a)){
  const n=raw?.[k];
  if(typeof v==='boolean'){if(typeof n==='boolean')a[k]=n;continue}
  if(Number.isFinite(n))a[k]=k==='minPpi'?clamp(Math.round(n),50,1200):
    Math.round(10*clamp(n,k==='minPt'?1:0,k==='minPt'?30:['margin','spine'].includes(k)?100:30))/10
 }
 if(['rgb','cmyk'].includes(raw?.colourMode))a.colourMode=raw.colourMode;
 if(/^icc[a-f0-9]{24}$/.test(raw?.icc)){
  a.icc=raw.icc;
  a.iccName=typeof raw.iccName==='string'?raw.iccName.replace(/[\x00-\x1f]/g,' ').slice(0,120):'CMYK'
 }
 return a
}
let pressProfile=pressSettings();
const pressMM=v=>String(mm(v)).replace('.',',');
function pressSize(w,h){return pressMM(w)+' × '+pressMM(h)+' мм'}
function pressSides({u,side},cfg){
 if(side===0||side===1)return [side];
 return u.spread&&cfg.split&&(u.prev||u.right||cfg.wide)?[0,1]:[null]
}
function pressBox(width,height,offset,side,cfg){
 const gap=cfg.marks?pts(8):0;
 const pad=(m,b)=>({top:pts(m),bottom:pts(m),left:pts(side===1?b:m),right:pts(side===0?b:m)});
 const safe=pad(cfg.margin,cfg.spine),bleed={...pad(cfg.outer,cfg.inner),top:pts(cfg.top),bottom:pts(cfg.bottom)};
 const bw=width+bleed.left+bleed.right,bh=height+bleed.top+bleed.bottom;
 const x=gap+bleed.left,y=gap+bleed.bottom;
 const marks=[];
 if(cfg.marks){
  for(const a of [x,x+width])for(const j of [0,1])marks.push([a,pts(1)+j*(bh+gap),a,pts(7)+j*(bh+gap)]);
  for(const b of [y,y+height])for(const j of [0,1])marks.push([pts(1)+j*(bw+gap),b,pts(7)+j*(bw+gap),b])
 }
 return {offset,width,height,side,safe,bleed,gap,x,y,bw,bh,mw:bw+gap*2,mh:bh+gap*2,marks}
}
// Work out binding edges in full book order before filtering a range.
function pressPlan(jobs,cfg,book=units){
 let serial=0;
 const spread=u=>u.spread&&(u.right||u.prev||cfg.wide||!cfg.split);
 const numbers=book.map(u=>{const n=serial;serial+=spread(u)?2:1;return n});
 const output=[];
 for(const [job,{u,i,side}] of jobs.entries()){
  const {w,h}=dimensions(u),fraction=u.right&&!u.s.size?gutter(u):.5;
  const sides=pressSides({u,side},cfg);
  for(const j of sides){
   const binding=j??(spread(u)?null:(((numbers[i]??i)+(cfg.firstRight?1:0))%2));
   const width=j===null?w:j===0?w*fraction:w*(1-fraction),offset=j===1?w*fraction:0;
   const box=pressBox(width,h,offset,binding,cfg);
   const wide=!!(u.spread&&!u.right&&!u.prev);
   const fold=j===null&&spread(u)?w*fraction:0;
   output.push({job,i,part:j,wide,fold,box,n:output.length+1})
  }
 }
 return output
}
function pressNotes(plan,cfg){
 const a=[],note=(code,message,severity='warn',part)=>a.push({code,message,severity,n:part?.n,i:part?.i});
 const shapes=new Set(plan.map(p=>[p.box.width,p.box.height].map(v=>Math.round(mm(v)*10)).join('/')));
 if(shapes.size>1)note('format','В файле несколько обрезных форматов ('+shapes.size+'). Проверь размеры всех полос.');
 const wide=new Set(plan.filter(p=>p.wide&&p.part!=null).map(p=>p.job));
 if(wide.size)note('wide','Широких листов с делением по центру — '+wide.size+'. Если это одиночные страницы, отключи «Делить широкие листы».');
 if(plan.some(p=>p.fold))note('fold','Есть целые развороты. Уточни, принимает ли их типография.','info');
 if(!cfg.fill&&cfg.top+cfg.bottom+cfg.outer+cfg.inner>0)note('empty','Вылеты оставлены пустыми. Для печати в край включи заполнение.');
 if(!cfg.top||!cfg.bottom||!cfg.outer)note('none','На одной из внешних сторон нет вылета.');
 for(const p of plan){
  const b=p.box,s=b.safe;
  if(s.left+s.right>=b.width||s.top+s.bottom>=b.height||p.fold&&Math.min(p.fold,b.width-p.fold)<=s.left+pts(cfg.spine))note('safeSize','Поля не оставляют места для текста. Уменьши их.','error',p)
 }
 return a
}
function pressSceneIssues(scene,p,cfg){
 const {box,fold}=p;
 if(!fold)return pressInspect(scene,box,cfg);
 const halves=[pressBox(fold,box.height,0,0,cfg),pressBox(box.width-fold,box.height,fold,1,cfg)];
 return halves.flatMap((b,i)=>pressInspect(scene,b,cfg).map(v=>({...v,message:(i?'Справа. ':'Слева. ')+v.message})))
}
// Extend only objects that actually touch this face. Text from the adjacent
// leaf never becomes a second text layer in the inner bleed.
function pressExtend(scene,b){
 const W=scene.w,H=scene.h,L=b.offset,R=L+b.width,B=b.bleed;
 const out=[],same=(a,t)=>Math.abs(a-t)<.003;
 const tx=(B.left-L)/b.bw,ty=B.top/b.bh,sx=W/b.bw,sy=H/b.bh;
 for(const source of photoPaint19(scene.items)){
  if(!source||source.opacity===0)continue;
  const q={...source};
  const [cx,cy,cw,ch]=q.clip||[0,0,1,1];
  const l=Math.max(cx*W,L),t=Math.max(cy*H,0),r=Math.min((cx+cw)*W,R),d=Math.min((cy+ch)*H,H);
  if(l>=r-.0001||t>=d-.0001)continue;
  const clip=[same(l,L)?l-B.left:l,same(t,0)?-B.top:t,same(r,R)?r+B.right:r,same(d,H)?H+B.bottom:d];
  if(q.type==='text'){
   // A run at a spine is clipped to its own side. Exterior oversize titles
   // can print right through the outer cut.
   if(L>0)clip[0]=l;
   if(R<W-.001)clip[2]=r
  }
  if(q.type==='line'&&q.points?.length){
   const xs=q.points.map(a=>a[0]*W),pad=(q.stroke||.001)*H/2;
   if(Math.max(...xs)+pad<=l||Math.min(...xs)-pad>=r)continue
  }
  const x=q.x*W,y=q.y*H,w=q.w*W,h=q.h*H;
  if(['rect','ellipse','image'].includes(q.type)&&!q.angle&&(x>=r-.0001||x+w<=l+.0001||y>=d-.0001||y+h<=t+.0001))continue;
  if(q.type==='rect'&&!q.stroke&&!q.angle&&!q.bandFor){
   const ax=same(x,L)?B.left:0,ay=same(y,0)?B.top:0;
   q.x=(x-ax)/W;q.w=(w+ax+(same(x+w,R)?B.right:0))/W;
   q.y=(y-ay)/H;q.h=(h+ay+(same(y+h,H)?B.bottom:0))/H
  }
  function add(v,box){
   if(box[2]<=box[0]||box[3]<=box[1])return;
   v.clip=[box[0]/W,box[1]/H,(box[2]-box[0])/W,(box[3]-box[1])/H];
   out.push(livePlace(v,tx,ty,sx,sy))
  }
  add(q,clip);
  // Use the same embedded image object for the reflected fringe. Preserve
  // the central image at the exact source scale and honour its clipping path.
  if(q.type==='image'&&q.bitmap&&w>0&&h>0&&!q.angle){
   const ax=[0],ay=[0];
   if(x<=L+.001&&x>clip[0]+.001)ax.push(-1);
   if(x+w>=R-.001&&x+w<clip[2]-.001)ax.push(1);
   if(y<=.001&&y>clip[1]+.001)ay.push(-1);
   if(y+h>=H-.001&&y+h<clip[3]-.001)ay.push(1);
   for(const dx of ax)for(const dy of ay)if(dx||dy){
    add({...q,x:(x+dx*w)/W,y:(y+dy*h)/H,flipPressX:!!dx,flipPressY:!!dy},clip)
   }
  }
 }
 return {items:out,w:b.bw,h:b.bh}
}
function pressWrap(pdf,page,b,extended=false,offset=0){
 const ctx=pdf.context,stream=s=>ctx.register(ctx.flateStream(s+'\n'));
 const fmt=n=>String(+n.toFixed(6)),nums=a=>a.map(fmt).join(' ');
 const rect=extended?[b.gap,b.gap,b.bw,b.bh]:[b.x,b.y,b.width,b.height];
 const pre='q\n'+nums(rect)+' re W n\n1 0 0 1 '+nums([rect[0]-offset,rect[1]])+' cm';
 const post=['Q'];
 if(b.marks.length){
  post.push('q 0 0 0 1 K 0.25 w 0 J');
  for(const m of b.marks)post.push(nums(m.slice(0,2))+' m '+nums(m.slice(2))+' l S');
  post.push('Q')
 }
 page.node.normalize();
 page.node.wrapContentStreams(stream(pre),stream(post.join('\n')));
 page.setMediaBox(0,0,b.mw,b.mh);page.setCropBox(0,0,b.mw,b.mh);
 page.setBleedBox(b.gap,b.gap,b.bw,b.bh);page.setTrimBox(b.x,b.y,b.width,b.height)
}
// A copied PDF or a flattened collage has no editable objects past its cut.
// Only the outside strips are sampled, never the content of the trimmed page.
async function pressFringe(page,bodyFont,b,bitmap,lo=0,hi=1){
 const W=bitmap.width,H=bitmap.height;
 const x=Math.round(W*lo),w=Math.max(1,Math.round(W*hi)-x);
 const spans=(size,low,high,px)=>[[0,size,0,px,0],[-low,low,0,Math.min(px,Math.max(1,Math.round(px*low/size))),1],[size,high,Math.max(0,px-Math.max(1,Math.round(px*high/size))),Math.min(px,Math.max(1,Math.round(px*high/size))),1]];
 const X=spans(b.width,b.bleed.left,b.bleed.right,w),Y=spans(b.height,b.bleed.top,b.bleed.bottom,H);
 const items=[];
 try{
  for(const [a,ww,sx,sw,fx] of X)for(const [d,hh,sy,sh,fy] of Y){
   if(!(fx||fy)||!ww||!hh)continue;
   const strip=canvas(sw,sh);
   strip.getContext('2d').drawImage(bitmap,x+sx,sy,sw,sh,0,0,sw,sh);
   items.push({type:'image',bitmap:strip,x:(a+b.x)/b.mw,y:(d+b.bleed.top+b.gap)/b.mh,w:ww/b.mw,h:hh/b.mh,flipPressX:fx,flipPressY:fy})
  }
  await bodyFont.drawScene(page,{w:b.mw,h:b.mh,items},0,b.mw)
 }finally{for(const q of items)q.bitmap.width=q.bitmap.height=1}
}
function pressReport(p){
 const c=p.cfg;
 return ['Сдвиг · Проверка перед печатью','Листов PDF — '+p.plan.length,
  'Вылеты, мм · сверху '+c.top+' / снизу '+c.bottom+' / снаружи '+c.outer+' / внутри '+c.inner,
  'Метки реза · '+(c.marks?'да':'нет')+'    Поля, мм · '+c.margin+' / у корешка '+c.spine,
  'Порог проверки · '+c.minPpi+' ppi и '+c.minPt+' пт',
  (c.colourMode?printColourLabel(c)+' · проверь соответствие PDF/X перед тиражом.':'Стандартный PDF без профиля печати.')+(c.black?' Тёмный текст редактора в одну краску K.':''),
  ...(p.audit?['','Проверка итогового файла',pressProofSummary(p.audit),'Проверены MediaBox, TrimBox, BleedBox и ресурсы шрифтов.']:[]),
  '','Форматы после обрезки и с вылетами',...p.plan.map(v=>[v.n,pressSize(v.box.width,v.box.height),pressSize(v.box.bw,v.box.bh)].join('  ·  ')),
  '','Замечания · '+p.issues.length,...p.issues.map(v=>(v.n?'Лист '+v.n:'Книга')+'  ·  '+({error:'Ошибка',warn:'Проверить',info:'Справка'}[v.severity]||'')+'  ·  '+v.message)].join('\n')
}
function pressSession(pdf,writer,jobs,cfg,dpi,clear){
 const plan=pressPlan(jobs,cfg),issues=pressNotes(plan,cfg);
 let n=0,raw=null;
 pdf.setCreator('Сдвиг 12.19');pdf.setTitle('Сдвиг · Печать');
 function add(p,notes){
  for(const v of notes)issues.push({...v,n:p.n,i:p.i})
 }
 function take(width,height){
  const p=plan[n++];
  if(!p||Math.abs(p.box.width-width)>.05||Math.abs(p.box.height-height)>.05)
    throw Error('Не совпал формат листа '+n+'. Проверь размеры разворота и полос.');
  return p
 }
 function finish(){
  if(n!==plan.length)throw Error('Число полос отличается от разметки книги.');
  const rank={error:0,warn:1,info:2};
  return {cfg,plan,issues:issues.sort((a,b)=>rank[a.severity]-rank[b.severity]||(a.n||0)-(b.n||0))}
 }
 const hasBleed=b=>cfg.fill&&Object.values(b.bleed).some(v=>v>0);
 async function live(page,scene,offset,width){
  const p=take(width,scene.h),b=p.box;
  const box={...p,box:{...b,offset}};
  add(p,pressSceneIssues(scene,box,cfg));
  if(hasBleed(b)){
   const full=pressExtend(scene,box.box);
   await writer.drawScene(page,full,0,full.w);
   pressWrap(pdf,page,b,true)
  }else{
   await writer.drawScene(page,scene,offset,width);
   pressWrap(pdf,page,b)
  }
 }
 async function flat(page,bitmap,w,h){
  const p=take(w,h),b=p.box,ppi=Math.min(bitmap.width*72/w,bitmap.height*72/h);
  add(p,[{code:'raster',severity:ppi<cfg.minPpi-.5?'warn':'info',message:'Растровая основа · '+Math.round(ppi)+' ppi. Набор, попавший в растр, и отдельные фото не проверены.'}]);
  pressWrap(pdf,page,b);
  if(hasBleed(b))await pressFringe(page,writer,b,bitmap)
 }
 async function original(page,item){
  const notes=pressOriginalIssues(pdf,page);
  const {width,height}=pressNormalizeOriginal(pdf,page);
  const half=item.pressHalf!=null,frac=half?.5:1,lo=item.pressHalf===1?.5:0;
  const p=take(width*frac,height),b=p.box,{d,i}=item.u.part;
  add(p,notes);
  pressWrap(pdf,page,b,false,lo*width);
  if(!raw||raw.d!==d||raw.i!==i){
   if(raw)raw.canvas.width=raw.canvas.height=1;
   raw=null;
   const edge=Math.min(5200,Math.ceil(Math.max(width,height)*dpi/72));
   const source=docs[d].pdf;
   let data;
   try{data=await source.render(i,edge,{lossless:true})}
   catch{
    data=await source.render(i,edge,{previewOnly:true});
    data.lines=await source.lines(i);data.incomplete=true
   }
   const items=data.lines.map(q=>({...q,type:'text',baseline:q.sourceBaseline,px:q.sourceSize||q.fontSize,w:Math.abs(Math.sin((q.sourceAngle||0)*Math.PI/180))>.999?q.h*height/width:q.w,angle:q.sourceAngle||0}));
   for(const q of data.images||[])if(q.bitmap)items.push({...q,type:'image',bitmap:{width:q.bitmap.width,height:q.bitmap.height}});
   for(const q of data.images||[])if(q.bitmap?.getContext&&q.bitmap!==data.canvas)q.bitmap.width=q.bitmap.height=1;
   if(data.artwork&&data.artwork!==data.canvas)data.artwork.width=data.artwork.height=1;
   raw={d,i,canvas:data.canvas,incomplete:data.incomplete,scene:{w:width,h:height,items}}
  }
  const area={...p,box:{...b,offset:width*lo}};
  add(p,pressSceneIssues(raw.scene,area,cfg).filter(q=>q.code!=='glyph'));
  if(raw.incomplete)add(p,[{severity:'warn',code:'unknown',message:'Не удалось проверить разрешение всех исходных фото.'}]);
  if(hasBleed(b))await pressFringe(page,writer,b,raw.canvas,lo,lo+frac);
  if(!half||item.pressHalf===1){raw.canvas.width=raw.canvas.height=1;raw=null}
 }
 return {cfg,live,original,flat,finish}
}
