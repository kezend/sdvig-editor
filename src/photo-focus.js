// A reversible, page-sized photographic plate. All layout decisions are made
// in print points, before independent raster previews or PDF clipping.
function photoSettings19(value={}){
 return {key:typeof value.key==='string'?value.key.slice(0,400):'',end:!!value.end,
  contain:!!value.contain,pan:Number.isFinite(value.pan)?clamp(value.pan,0,100):50}
}
function photoKey19(q){
 return q.layerId16||q.uid||q.liveId||q.lockId||q.asset19||q.asset||''
}
// A previously exported book can have one or two scans of paper under the
// whole spread. Keep those scans on the paper and out of the photo picker.
const photoPapers19=new WeakMap();
function photoPaper19(raw){
 if(!raw?.bitmap||raw.w<.97||raw.h<.97||raw.x>.02||raw.y>.02)return false;
 if(photoPapers19.has(raw.bitmap))return photoPapers19.get(raw.bitmap);
 const g=canvas(32,32).getContext('2d');
 g.fillStyle='white';g.fillRect(0,0,32,32);g.drawImage(raw.bitmap,0,0,32,32);
 const pixels=g.getImageData(0,0,32,32).data;
 let flat=0;
 for(let i=0;i<pixels.length;i+=4)if(Math.min(pixels[i],pixels[i+1],pixels[i+2])>225)flat++;
 const paper=flat>989;
 photoPapers19.set(raw.bitmap,paper);return paper
}
function photoSources19(u,buf,scene){
 const images=new Map(),copy=new Map();
 for(const [j,leaf] of (u.prev||[u]).entries()){
  const data=u.prev?leafBuffer(buf,u,j).input:buf.input,id=partKey(leaf.part);
  for(const [i,p] of (data.images||[]).entries())images.set(id+'@photo.'+(p.sourceIndex??p.from??i),p);
  for(const [order,b] of collateSources(leaf,data).entries()){
   const side=u.prev?j:+(u.spread&&b.x+b.w/2>=gutter(u));
   copy.set(id+'@text.'+b.key+'.',{order,text:b.text,side})
  }
 }
 const plates=[],paper=[],seen=new Set();
 for(const q of scene.items){
  if(q.type!=='image'||!q.bitmap||q.background||q.bookFurniture||q.opacity===0)continue;
  const key=photoKey19(q),raw=images.get(q.uid);
  if(!key||seen.has(key)&&!q.manual)continue;
  seen.add(key);
  if(!q.manual&&photoPaper19(raw)){
   const j=u.prev?q.side||0:0,cut=u.prev?(scene.fold||gutter(u)):1;
   paper.push({...q,bitmap:raw.bitmap,x:j?cut:0,y:0,w:j?1-cut:cut,h:1,opacity:1,clip:null,angle:0,background:true,photoPaper19:true});
   continue
  }
  const source=q.manual?(q.asset19&&assets[q.asset19]||q.bitmap):(raw?.bitmap||q.sourceBitmap||q.bitmap);
  const w=source.naturalWidth||source.width,h=source.naturalHeight||source.height;
  if(!w||!h)continue;
  // Prefer a separate illustration over a full-sheet graphics layer.
  const area=raw?(raw.w>=.97&&raw.h>=.97?.000001:raw.w*raw.h):q.w*q.h;
  plates.push({q,key,source,ratio:w/h,area})
 }
 return {plates,paper,copy}
}
function photoFurniture19(q){
 return q.bookFurniture||q.type==='text'&&(q.y>.85||q.y+q.h<.12)&&(q.role==='folio'||q.sourceRole==='folio'||
  q.role!=='head'&&q.sourceFolio&&/^(?:стр\.?\s*)?[0-9IVXLCDM.\s–-]{1,9}$/iu.test(q.text.trim()))
}
function photoBlocks19(u,buf,scene,copy){
 const custom=u.story?.some(t=>typeof t==='string')||u.prev?.some(p=>p.story?.some(t=>typeof t==='string'));
 const groups=new Map(),stories=custom?getStories(buf.input,u):[];
 const sizes=(buf.input.lines||[]).filter(r=>r.h>.011&&r.h<.022&&r.text?.length>28).map(r=>r.h).sort((a,b)=>a-b);
 const nativePt=clamp((sizes[Math.floor(sizes.length/2)]||0)*scene.h/1.07,13,17);
 for(const q of scene.items){
  if(q.type!=='text'||q.role==='accent'||photoFurniture19(q)||!q.text?.trim()||q.opacity===0)continue;
  const key=pinKey(q.uid),src=copy.get(key);
  const side=src?.side??(u.prev?q.side??0:+(u.spread&&q.x+q.w/2>=gutter(u)));
  if(stories[side]?.custom&&key.includes('@text.'))continue;
  const id=q.join17||q.manualLead17||key||q.layerId16||q;
  if(!groups.has(id))groups.set(id,{key,side,src,rows:[],order:src?.order??groups.size+100000});
  groups.get(id).rows.push(q)
 }
 for(const [side,story] of stories.entries())if(story.custom){
  for(const [order,p] of story.paragraphs.entries()){
   const s=readingStyle(u,side);
   const q={type:'text',text:p.text,manual:true,role:'body',side,font:s.bodyFamily,weight:s.bodyWeight,color:s.inkBody};
   groups.set(q,{side,key:'',order,rows:[q]})
  }
 }
 const compact=t=>t.replace(/[\s\u00ad\u200b\u2060\ufeff]/gu,'');
 const blocks=[];
 for(const group of groups.values()){
  const {rows,side,src}=group;
  rows.sort((a,b)=>(a.order17??a.rowNo??0)-(b.order17??b.rowNo??0));
  const q=rows[0],s=readingStyle(u,side),role=q.sourceRole||q.role;
  const head=role==='head',note=role==='note',hard=q.titleLine17!=null||q.manualLead17;
  const joined=rows.map(q=>q.text).join(' ');
  const original=src&&(compact(src.text)===compact(joined)||compact(src.text)===compact(joinBlockText(rows)))?src.text:joined;
  const parts=hard?rows.map(q=>q.text):[original];
  const lines=parts.map(str=>storyWords(str,s.glue)).filter(words=>words.length);
  if(!lines.length)continue;
  const font=q.font||(head?s.headFamily:s.bodyFamily)||'Onest',weight=q.weight||(head?650:400);
  const tracking=clamp(q.tracking||0,-2,3),measure=copyMeasure(font,weight,tracking);
  const explicit=q.pointSized13||q.manual&&q.px||typePoint13(u,q.uid)||uniformMode(u,side)&&isBody14(q);
  const native=!s.a&&!s.mix&&s.read==='auto'&&s.bodyPt===13&&!s.applyBody;
  const basePt=native?nativePt:s.bodyPt||13;
  const value=explicit&&q.px?q.px*scene.h:head?basePt*1.55:note?basePt*.86:basePt;
  const requested=leadPercent17(u,q,side),lead=requested||s.lead||124;
  blocks.push({...group,head,note,font,weight,tracking,measure,lines,explicit,pt:value,
   length:original.length,autoLead:!requested&&s.lead===124,lead:head?1.12:clamp(lead/100,1.1,3.6)})
 }
 return blocks.sort((a,b)=>a.side-b.side||a.order-b.order)
}
// Fit entire paragraphs, never a truncated list of visible rows. Keep
// consecutive display headings above the columns and bind a heading to copy.
function photoTypeset19(blocks,box,extra){
 if(!blocks.length)return {rows:[],height:0,scale:1};
 const length=blocks.reduce((v,b)=>v+b.length,0);
 let titles=0;
 while(!extra&&titles<Math.min(3,blocks.length)&&blocks[titles].head&&blocks[titles].length<180)titles++;
 const dense=length>6500,tight=length>12000;
 const gap=box.w*(tight?.021:.036);
 const maxColumns=tight&&box.w>550?4:box.w>470&&length>8500?3:box.w>300&&length>850?2:1;
 const options=Array.from({length:maxColumns},(_,i)=>maxColumns-i);
 function compose(scale,count,balance=false){
  const col=(box.w-gap*(count-1))/count,top=[],chunks=[];
  let y=0;
  for(const [k,d] of blocks.entries()){
   const display=k<titles,width=display?box.w:col;
   let pt=d.pt;
   if(display&&!d.explicit)pt=Math.max(pt,Math.min(width*.078,box.h*.095,pt*2.45));
   if(d.head){
    // A re-imported PDF often has many fragments tagged as headings.
    if(dense&&!display&&!d.explicit)pt/=1.38;
    const longest=d.lines.flat().reduce((m,word)=>Math.max(m,d.measure(word)),1);
    pt=Math.min(pt,width/longest)
   }
   const size=pt*scale,step=size*(tight&&d.autoLead?1.105:d.lead);
   const texts=d.lines.flatMap(words=>readingLines({words,measure:d.measure},width,size));
   const rows=texts.map((text,i)=>({d,text,i,size,width,step}));
   if(display){
    for(const row of rows){top.push({...row,x:0,y,col:0});y+=step}
   }else chunks.push({rows,head:d.head,gap:size*(tight?.11:dense?.23:d.head?.85:d.note?.4:.55)})
  }
  if(top.length&&chunks.length)y+=Math.min(box.w*.04,top.at(-1).size*.6);
  if(y>box.h)return;
  // A narrow continuation below the picture can precede or follow the
  // text page. Keep the same measure so a paragraph crosses intact.
  const shortCount=extra?Math.floor((extra.w+gap)/(col+gap)):0;
  const short=Array.from({length:shortCount},(_,i)=>({x:extra.x-box.x+i*(col+gap),y:extra.y-box.y,h:extra.h,under:true}));
  function place(limit){
   const long=Array.from({length:count},(_,i)=>({x:i*(col+gap),y,h:limit}));
   const frames=extra?.first?short.concat(long):long.concat(short);
   let column=0,used=0,height=0;
   const out=[];
   for(const [index,chunk] of chunks.entries()){
    const {rows,head,gap:space}=chunk;
    const step=rows[0].step,total=rows.length*step;
    const next=chunks[index+1]?.rows;
    const keep=head&&next?total+chunks[index+1].gap+next[0].step*Math.min(next.length,2):Math.min(rows.length,2)*step;
    if(used){
     if(used+space+keep>frames[column].h&&column+1<frames.length){
      column++;used=0
     }else used+=space
    }
    for(const [i,row] of rows.entries()){
     const room=frames[column].h;
     const pair=i>0&&i===rows.length-2&&rows.length>2&&used+2*step>room&&2*step<=room;
     if(used+step>room||pair&&column+1<frames.length){
      if(++column>=frames.length||step>frames[column].h)return;
      used=0
     }
     const frame=frames[column];
     out.push({...row,x:frame.x,y:frame.y+used,col:column,under:frame.under});
     used+=step;height=Math.max(height,used)
    }
   }
   return {rows:top.concat(out),height:y+height,scale,count}
  }
  let hi=box.h-y,lo=0,best=place(hi);
  if(balance&&best&&count>1)for(let k=0;k<12;k++){
   const mid=(hi+lo)/2,attempt=place(mid);
   if(attempt){hi=mid;best=attempt}else lo=mid
  }
  return best
 }
 // Try the requested point size first. Only reduce it if no column
 // arrangement can hold the complete copy, then re-balance the last column.
 function attempt(scale){
  for(const count of options){
   const trial=compose(scale,count);
   if(trial)return trial
  }
 }
 let best=attempt(1),lo=0,hi=1;
 if(!best)for(let i=0;i<15;i++){
  const mid=(hi+lo)/2,trial=attempt(mid);
  if(trial){best=trial;lo=mid}else hi=mid
 }
 return best&&compose(best.scale,best.count,true)
}
function photoPlacement19(pic,frame,scene,cover=false,pan=50,hero=false){
 const {x,y,w,h}=frame;
 const width=(cover?Math.max:Math.min)(w,h*pic.ratio),height=width/pic.ratio;
 const pos=cover?pan/100:.5;
 return {...pic.q,bitmap:pic.source,sourceBitmap:pic.source,angle:0,opacity:1,
  x:(x+(w-width)*pos)/scene.w,y:(y+(h-height)*pos)/scene.h,w:width/scene.w,h:height/scene.h,
  clip:[x/scene.w,y/scene.h,w/scene.w,h/scene.h],photoHero19:hero}
}
function photoScene19(u,buf,scene,clear){
 const config=u.photoFocus;
 const stop=(reason,canAdd=false)=>({...scene,photoReport19:{reason,canAdd}});
 if(u.special==='toc'||u.prev?.some(q=>q.special==='toc'))return stop('Для оглавления действует свой макет.');
 if(scene.items.some(q=>q.pinned||q.locked||q.timelineAnchor))
  return stop('Сначала открепи элементы на этом макете. Их положение защищено.');
 const {plates,paper,copy}=photoSources19(u,buf,scene);
 if(!plates.length)return stop('На этом макете нет отдельных фотографий. Добавь снимок, чтобы включить режим.',true);
 const main=plates.find(p=>p.key===config.key)||plates.reduce((a,b)=>a.area>=b.area?a:b);
 const other=plates.filter(p=>p!==main);
 const blocks=photoBlocks19(u,buf,scene,copy);
 const W=scene.w,H=scene.h,fold=u.spread?(u.right&&!u.s.size?gutter(u):.5):1;
 const furniture=scene.items.filter(photoFurniture19);
 const bg=[],placed=[];
 function page(j){
  const left=j?fold:0,right=j?1:fold,x=left*W,w=(right-left)*W;
  const color=pageColor(u,j)||livePaper(pageStyle(u,j));
  if(!(clear&&u.s.paper==='vellum'&&!pageColor(u,j)))
   bg.push({type:'rect',background:true,x:left,y:0,w:w/W,h:1,color});
  let top=.022,bottom=.975;
  for(const q of furniture){
   if(q.x>=right||q.x+q.w<=left)continue;
   if(q.y+q.h<.26)top=Math.max(top,q.y+q.h+.014);
   if(q.y>.74)bottom=Math.min(bottom,q.y-.014)
  }
  return {x:x+.028*w,y:top*H,w:.944*w,h:(bottom-top)*H,color}
 }
 const pages=u.spread?[page(0),page(1)]:[page(0)];
 const j=u.spread&&config.end?1:0,side=u.spread?1-j:0;
 const mainFrame={...pages[j]},textPage=pages[side];
 const length=blocks.reduce((n,b)=>n+b.length,0);
 const full=u.spread&&length>12000,continued=full&&length>15500;
 const margin=textPage.w*(full?.009:.025),gap=Math.min(textPage.h*(full?.012:.021),textPage.w*.04);
 const box={x:textPage.x+margin,y:textPage.y+gap,w:textPage.w-2*margin,h:textPage.h-2*gap};
 const single=!u.spread&&!!(blocks.length||other.length);
 const pictureHeight=single?mainFrame.h*.58:0;
 if(single)box.h-=pictureHeight+gap;
 // Secondary images stay visible in the original proportions, in a strip
 // below the copy. A plate with no text can use the entire facing page.
 const cols=Math.min(other.length,single?5:4),bands=cols?Math.ceil(other.length/cols):0;
 const strip=continued?mainFrame.h*.16:!bands?0:full?Math.min(mainFrame.h*.105,bands*H*.083):
  blocks.length?Math.min(box.h*.33,H*(single?.085:.16)*bands):box.h;
 const separation=strip&&blocks.length?gap:0;
 // Move the small plates below the main image on exceptionally dense
 // spreads. Leave the entire opposite page for the text.
 if(full)mainFrame.h-=strip+separation;
 else box.h-=strip+separation;
 const gallery=continued&&bands?mainFrame.w*.235:0;
 const extra=continued?{x:mainFrame.x,y:mainFrame.y+mainFrame.h+gap,
  w:mainFrame.w-gallery-(gallery?gap:0),h:strip,first:j===0}:null;
 const plan=photoTypeset19(blocks,box,extra);
 if(!plan)return stop('Текст не помещается. Проверь поля и формат страницы.');
 if(single){
  mainFrame.h=pictureHeight+box.h-plan.height;box.h=plan.height;
  if(config.end)mainFrame.y+=textPage.h-mainFrame.h;
  else box.y+=mainFrame.h+gap
 }
 const hero=photoPlacement19(main,mainFrame,scene,!config.contain,config.pan,true);
 placed.push(hero);
 for(const [i,p] of other.entries()){
  const row=Math.floor(i/cols),n=Math.min(cols,other.length-row*cols),g=Math.min(gap,strip/bands*.12);
  const frame=gallery?{...mainFrame,x:mainFrame.x+mainFrame.w-gallery,w:gallery}:full?mainFrame:box;
  const w=(frame.w-(n-1)*g)/n,h=(strip-(bands-1)*g)/bands;
  const x=frame.x+(i%cols)*(w+g),y=frame.y+frame.h+separation+row*(h+g);
  placed.push(photoPlacement19(p,{x,y,w,h},scene))
 }
 const lights=pages.map(p=>graphicLight(p.color));
 function ink(color,page){
  const v=graphicLight(color),light=lights[page];
  if((Math.max(v,light)+.05)/(Math.min(v,light)+.05)>=4.5)return color;
  return light>.18?'#111113':'#ffffff'
 }
 const rows=[];
 for(const r of plan.rows){
  const d=r.d,q=d.rows[Math.min(r.i,d.rows.length-1)],home=r.under?j:side;
  const line=layoutTextLine(r.text,{font:d.font,weight:d.weight,color:ink(q.color,home),size:r.size,tracking:d.tracking},
   scene,(box.x+r.x)/W,(box.y+r.y+(r.step-r.size)*.36)/H,r.width/W,true,d.measure);
  const uid=d.key.endsWith('.')?d.key+r.i:q.uid;
  rows.push({...q,...line,uid,rowNo:r.i,frameNo:r.col,colX:line.frameX,colW:line.frameW,
   printLeading:r.step/r.size*100,home15:home,clip:null,angle:0,gaps:null,stroke:0,outline:null,opacity:1,
   spaced17:false,shifted15:false,photoRow19:true})
 }
 const sizes=rows.filter(isBody14).map(r=>r.px*H);
 const pt=Math.min(...(sizes.length?sizes:rows.map(r=>r.px*H)));
 const report={key:main.key,plates:plates.map(p=>({key:p.key,source:p.source})),scale:plan.scale,
  pt:Number.isFinite(pt)?pt:null,lines:rows.length,continued:plan.rows.some(q=>q.under),count:plan.count,panX:hero.w*W>mainFrame.w+.01};
 const source=baseSize(u);
 const [x,y,w,h]=containBox(source.w,source.h,W,H,u.s.fit==='cover'?'contain':u.s.fit);
 const stock=placed.concat(rows,furniture).filter(q=>q.uid).map(q=>livePlace(q,-x/w,-y/h,W/w,H/h));
 const texture=paper.map(q=>({...q,opacity:pages.every(p=>p.color.toLowerCase()==='#ffffff')?.45:.035}));
 return {...scene,items:bg.concat(texture,placed,rows,furniture),stock,readReport:[],readFrames16:null,pointReport13:null,
  photoReport19:report}
}
