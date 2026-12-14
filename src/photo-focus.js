// A reversible, page-sized photographic plate. All layout decisions are made
// in print points, before independent raster previews or PDF clipping.
// A pair is two independent compositions. Never use a requested location
// as a destination for an image or a continuation frame for a paragraph.
const photoForms19=['Врезка','По краю','Панорама','Ступени','Колонки','Лента'];
function photoPage19(value={}){
 return {key:typeof value.key==='string'?value.key.slice(0,400):'',end:!!value.end,
  used:Number.isInteger(value.used)?value.used&63:0,
  form:Number.isInteger(value.form)&&photoForms19[value.form]?value.form:null,
  contain:!!value.contain,montage:!value.contain&&value.montage===true,
  pan:Number.isFinite(value.pan)?clamp(value.pan,0,100):50}
}
function photoSettings19(value={}){
 if(!Array.isArray(value.pages))return photoPage19(value);
 return {pages:[0,1].map(j=>value.pages[j]?photoPage19(value.pages[j]):null)}
}
function photoPages19(u,plates){
 const mode=u.photoFocus;
 if(mode?.pages)return mode.pages;
 const pages=[null,null];
 // In 12.17 'end' sent a picture to the opposite leaf. In old projects
 // follow the source of the chosen picture, retaining its crop and pan.
 if(mode){
  const found=plates.find(p=>p.key===mode.key);
  const j=found?.side??plates.find(p=>p.side===+mode.end)?.side??plates[0]?.side??0;
  pages[j]=photoPage19({...mode,end:!u.spread&&mode.end})
 }
 return pages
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
 const images=new Map(),copy=new Map(),homes=new Map(),split=gutter(u);
 // A joined pair has per-leaf IDs. On a single wide PDF all the runs
 // can say side=0, including the ones extracted from its right half.
 function source(leaf,data,j){
  const id=partKey(leaf.part),home=b=>j??+(u.spread&&b.x+b.w*.5>=split);
  for(const [i,p] of (data.images||[]).entries()){
   const key=id+'@photo.'+(p.sourceIndex??p.from??i);
   images.set(key,{raw:p,side:home(p)})
  }
  for(const [order,b] of collateSources(leaf,data).entries())
   copy.set(id+'@text.'+b.key+'.',{order,text:b.text,side:home(b)})
 }
 if(u.prev)u.prev.forEach((leaf,j)=>source(leaf,leafBuffer(buf,u,j).input,j));
 else{
  source(u,buf.input,null);
  u.halves?.forEach((leaf,j)=>{if(leaf.local)source(leaf,leafBuffer(buf,u,j).input,j)})
 }
 const fold=scene.spine13||scene.fold||split;
 const plates=[],paper=[],seen=new Set();
 for(const q of scene.items){
  if(q.background||q.bookFurniture||q.opacity===0||!['image','text'].includes(q.type)||q.role==='accent')continue;
  const entry=images.get(q.uid),raw=entry?.raw;
  const base=q.type==='text'?copy.get(pinKey(q.uid)):entry;
  const placed=pointLeaf13(u,q,fold,scene.w/scene.h);
  // For a single wide canvas the two pages are the *visible* halves.
  // Some presets, notably the fault, have already put an entire story
  // on one half. Anchoring to the raw PDF would take it back across.
  const side=!u.spread?0:(!u.prev||q.manual||q.detached||q.shifted15)?placed:
   base?.side??q.side??placed;
  homes.set(q,side);
  if(q.type!=='image'||!q.bitmap)continue;
  const key=photoKey19(q);
  if(!key||seen.has(key)&&!q.manual)continue;
  seen.add(key);
  if(!q.manual&&photoPaper19(raw)){
   if(!u.spread||u.prev)paper.push({q,bitmap:raw.bitmap});
   continue
  }
  // An illustration already printed across the fold belongs to both
  // halves. Leave it on the plate instead of moving it into either list.
  if(u.spread&&!u.prev){
   const b=liveCropBox(q,scene.w/scene.h);
   if(b.x<fold-.001&&b.x+b.w>fold+.001)continue
  }
  const bitmap=q.manual?q.bitmap:(raw?.bitmap||q.sourceBitmap||q.bitmap);
  const w=bitmap.naturalWidth||bitmap.width,h=bitmap.naturalHeight||bitmap.height;
  if(!w||!h)continue;
  const area=raw?(raw.w>=.97&&raw.h>=.97?.000001:raw.w*raw.h):q.w*q.h;
  plates.push({q,key,source:bitmap,side,ratio:w/h,area})
 }
 return {plates,paper,copy,homes}
}
function photoFurniture19(q){
 return q.bookFurniture||q.type==='text'&&(q.y>.85||q.y+q.h<.12)&&(q.role==='folio'||q.sourceRole==='folio'||
  q.role!=='head'&&q.sourceFolio&&/^(?:стр\.?\s*)?[0-9IVXLCDM.\s–-]{1,9}$/iu.test(q.text.trim()))
}
function photoBlocks19(u,buf,scene,copy,homes){
 const custom=u.story?.some(t=>typeof t==='string')||u.prev?.some(p=>p.story?.some(t=>typeof t==='string'));
 const groups=new Map(),stories=custom?getStories(buf.input,u):[];
 const sizes=(buf.input.lines||[]).filter(r=>r.h>.011&&r.h<.022&&r.text?.length>28).map(r=>r.h).sort((a,b)=>a-b);
 const nativePt=clamp((sizes[Math.floor(sizes.length/2)]||0)*scene.h/1.07,13,17);
 for(const q of scene.items){
  if(q.type!=='text'||q.role==='accent'||photoFurniture19(q)||!q.text?.trim()||q.opacity===0)continue;
  const key=pinKey(q.uid),src=copy.get(key);
  const side=homes.get(q)??src?.side??0;
  if(stories[src?.side??side]?.custom&&key.includes('@text.'))continue;
  const group=q.join17||q.manualLead17||key||q.layerId16;
  const id=group?side+'/'+group:q;
  if(!groups.has(id))groups.set(id,{key,side,src,rows:[],order:src?.order??groups.size+100000});
  groups.get(id).rows.push(q)
 }
 for(const [side,story] of stories.entries())if(story.custom){
  for(const [order,p] of story.paragraphs.entries()){
   const s=readingStyle(u,side);
   const q={type:'text',text:p.text,manual:true,role:'body',side,uid:'story19-'+side+'-'+order,font:s.bodyFamily,weight:s.bodyWeight,color:s.inkBody};
   groups.set(q,{side,key:'',order,rows:[q]})
  }
 }
 const compact=t=>t.replace(/[\s\u00ad\u200b\u2060\ufeff]/gu,'');
 const blocks=[];
 for(const group of groups.values()){
  const {rows,side,src}=group;
  rows.sort((a,b)=>(a.order17??a.rowNo??0)-(b.order17??b.rowNo??0));
  const q=rows[0],s=readingStyle(u,side),role=q.sourceRole||q.role;
  const head=role==='head',note=role==='note',hard=q.titleLine17!=null||q.manualLead17||q.detached;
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
  const value=explicit&&q.px?q.px*scene.h:head?basePt*1.55:note?basePt*.86:
   isBody14(q)&&pagePoint(u,side)||basePt;
  const requested=leadPercent17(u,q,side),lead=requested||s.lead||124;
  blocks.push({...group,head,note,font,weight,tracking,measure,lines,explicit,pt:value,
   length:original.length,autoLead:!requested&&s.lead===124,lead:head?1.12:clamp(lead/100,1.1,3.6)})
 }
 // A paragraph already broken across a wide sheet has two independent
 // fragments. Give continuation rows disjoint identities without changing
 // the key of either paragraph or renumbering the untouched face.
 const ids=new Map();
 for(const b of blocks)if(b.key?.endsWith('.')){
  if(!ids.has(b.key))ids.set(b.key,[]);
  ids.get(b.key).push(b)
 }
 for(const parts of ids.values())if(parts.length>1){
  for(const [k,b] of parts.entries())b.fragment=k+1
 }
 return blocks.sort((a,b)=>a.side-b.side||(a.src?.side??a.side)-(b.src?.side??b.side)||a.order-b.order)
}
// Fit entire paragraphs, never a truncated list of visible rows. Keep
// consecutive display headings above the columns and bind a heading to copy.
function photoTypeset19(blocks,box,grid,shrink=true){
 if(!blocks.length)return {rows:[],height:0,scale:1};
 const length=blocks.reduce((v,b)=>v+b.length,0);
 let titles=0;
 while(titles<Math.min(2,blocks.length)&&blocks[titles].head&&blocks[titles].length<68)titles++;
 const dense=length>6500,tight=length>12000;
 const gap=box.w*(tight?.021:.036);
 const maxColumns=tight&&box.w>550?4:box.w>470&&length>8500?3:box.w>300&&length>850?2:1;
 const preferred=clamp(grid.columns,1,Math.min(length>260&&box.w>315?3:1,Math.floor(box.w/150)||1));
 const options=[...new Set([preferred,...Array.from({length:maxColumns},(_,i)=>maxColumns-i)])];
 function compose(scale,count,balance=false){
  const span=(box.w-gap*(count-1))/count;
  const inset=span*grid.step,col=span-inset,top=[],chunks=[];
  const stagger=count>1?grid.stagger*box.h:0;
  let y=0;
  for(const [k,d] of blocks.entries()){
   const display=k<titles,width=display?box.w:col;
   let pt=d.pt;
   if(display&&!d.explicit)pt=Math.max(pt,Math.min(width*.119,box.h*.138,pt*(length>1100?1.52:3.2)));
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
  function place(limit){
   // The only frames here are columns of this very leaf.
   const frames=Array.from({length:count},(_,i)=>{
    const dy=(grid.mirror?count-1-i:i)*stagger/Math.max(1,count-1);
    return {x:i*(span+gap),y:y+dy,h:limit-dy}
   });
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
     if(used+step>room||pair&&column+1<frames.length&&2*step<=frames[column+1].h){
      if(++column>=frames.length||step>frames[column].h)return;
      used=0
     }
     const frame=frames[column];
     const beat=Math.floor((index*1.6+i/3))%5;
     const shift=[0,.45,1,.62,.23][beat];
     out.push({...row,x:frame.x+inset*(grid.mirror?1-shift:shift),y:frame.y+used,col:column});
     used+=step;height=Math.max(height,frame.y-y+used)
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
 if(!best&&shrink)for(let i=0;i<14;i++){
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
  clip:[x/scene.w,y/scene.h,w/scene.w,h/scene.h],photoHero19:hero,home15:pic.side,side:pic.side}
}
function photoForm19(p,j,montage){
 // Avoid treating a long film still as a portrait by default.
 if(montage&&photoSeam19(p))return j?3:0;
 return p.ratio>1.65?2:p.ratio<.56?1:j?3:0
}
function photoPlan19(page,blocks,other,config,form,power,main){
 const {x,y,w,h,side}=page,amount=clamp(power/100,0,1.3);
 const edge=config.end,flip=!!side!==edge;
 if(main&&config.montage&&!config.contain)
  return photoMontagePlan19(page,blocks,main,other,config,form,power);
 // Column width, lateral axis, vertical anchor, columns, step, stagger.
 // A change of form moves both the frame and the text's point of entry.
 const [measure,ax,ay,columns,step,stagger]=[
  [.62,.98,.98,1,.09,0], [.31,.02,.22,1,0,0],
  [.94,.5,1,2,0,.045], [.53,.04,.03,1,.26,0],
  [.80,.02,.02,2,.05,.14], [.88,.95,.66,3,0,.08]
 ][form];
 const rail=form===1||form===3;
 const east=flip?1-ax:ax,south=edge?1-ay:ay;
 const flipRail=rail&&east>.5;
 const gutter=Math.min(w,h)*.019;
 const full=config.contain,hasCopy=blocks.length>0;
 // Even the densest page keeps its own illustrations. They share an
 // edge with the composition instead of joining a spread-wide gallery.
 const vertical=other.length>0&&(rail||form===0)&&other.length<=5;
 const inset=other.length?(vertical?clamp(.19-(other.length-1)*.012,.12,.19):other.length===1?.14:.112):0;
 const gx=vertical&&east<.5?1-inset:0,gy=!vertical&&south<.5?1-inset:0;
 const gallery=!other.length?null:vertical?
  {x:x+gx*w,y:y+h*(form===0?.12:.035),w:w*inset,h:h*(form===0?.85:.93)}:
  {x:x+w*(flip?.015:.125),y:y+gy*h,w:w*.86,h:h*inset};
 const a={x:x+(vertical&&!gx?inset*w+gutter:0),y:y+(!vertical&&gallery&&!gy?inset*h+gutter:0),
  w:w-(vertical?inset*w+gutter:0),h:h-(!vertical&&gallery?inset*h+gutter:0)};
 let plan,box;
 // Open up the measure before reducing type. Tune each page separately.
 for(const grow of [0,.45,1]){
  const width=rail?(full?.49:.58):.96;
  const fraction=Math.min(width,measure+(.98-measure)*grow);
  // Reserve an uninterrupted image area even with thousands of characters.
  const height=rail?.95:full?.58:form===5?.49:.56;
  box={w:a.w*fraction,h:a.h*height};
  box.x=a.x+(a.w-box.w)*east;
  const grid={columns,mirror:flip,step:step*amount*(1-.82*grow),stagger:stagger*amount*(1-.67*grow)};
  plan=photoTypeset19(blocks,box,grid,grow===1);
  if(plan)break
 }
 if(!plan)return;
 box.y=a.y+(a.h-plan.height)*south;
 const dock=hasCopy?(south>.5?1:0):0;
 const fw=hasCopy?box.w:0;
 const frame={x:a.x,y:a.y,w:a.w,h:a.h};
 if(full){
  // "Whole" always reserves a separate, unobstructed image rectangle.
  if(hasCopy&&rail){
   frame.w=a.w-fw-gutter;
   if(!flipRail)frame.x+=fw+gutter
  }else if(hasCopy){
   frame.h=a.h-plan.height-gutter;
   box.y=dock?a.y+a.h-plan.height:a.y;
   if(!dock)frame.y+=plan.height+gutter
  }
  if(hasCopy&&rail)box.x=flipRail?a.x+a.w-box.w:a.x;
  if(!hasCopy){
   frame.w*=1-[.05,.17,0,.08,.19,.02][form];
   frame.h*=1-[.05,0,.22,.12,.04,.16][form];
   frame.x+=(a.w-frame.w)*east;frame.y+=(a.h-frame.h)*south
  }
 }else{
  const loss=amount*.095;
  const top=(t,size)=>{frame.h=a.h*size;frame.y=a.y+(a.h-frame.h)*(edge?1-t:t)};
  const left=(t,size)=>{frame.w=a.w*size;frame.x=a.x+(a.w-frame.w)*(flip?1-t:t)};
  if(form===0){left(.94,1-loss);top(.28,.95-loss)}
  if(form===1){left(1,1-loss*2.35);top(.74,.97)}
  if(form===2){left(0,1);top(.22,hasCopy?.79-loss:.92)}
  if(form===3){left(1,.96-loss);top(.98,.89-loss)}
  if(form===4){left(0,.92-loss*.65);top(1,.90-loss)}
  if(form===5){left(.55,.99);top(.48,.965-loss)}
 }
 return {box,plan,frame,gallery,vertical,flip,form}
}
function photoGallery19(scene,other,layout){
 const {gallery:g,vertical,flip}=layout;
 if(!g)return [];
 // Alternate short and long cuts along the contact strip. The images
 // remain uncropped and keep their original sequence and proportions.
 const count=other.length;
 const weights=other.map((p,i)=>clamp(vertical?1/p.ratio:p.ratio,.55,2.4)*(i===0?1.26:1));
 const total=weights.reduce((a,b)=>a+b,0);
 const extent=vertical?g.h:g.w,pad=Math.min(extent*.014,extent/(count*8));
 let start=0;
 return other.map((p,i)=>{
  const length=(extent-pad*(count-1))*weights[i]/total,offset=(i%2===0)!==flip?.18:0;
  const cell=vertical?{x:g.x+g.w*offset,y:g.y+start,w:g.w*(1-offset),h:length}:
   {x:g.x+start,y:g.y+g.h*offset,w:length,h:g.h*(1-offset)};
  start+=length+pad;
  return photoPlacement19(p,cell,scene)
 })
}
function photoLines19(scene,u,page,layout){
 const {box,plan,form}=layout,{side,color}=page;
 const s=readingStyle(u,side),W=scene.w,H=scene.h;
 const rows=[],bands=[],clip=page.clip;
 const contrast=(a,b)=>{
  const l=graphicLight(a),r=graphicLight(b);
  return (Math.max(l,r)+.05)/(Math.min(l,r)+.05)>=4.5
 };
 const reverse=(form===1||form===5)&&s.power>0;
 const fg=graphicLight(color)>.18?'#101012':'#ffffff';
 for(const r of plan.rows){
  const d=r.d,q=d.rows[Math.min(r.i,d.rows.length-1)];
  const index=d.fragment?(d.rows[r.i]?.rowNo??(d.fragment*100000+r.i)):r.i;
  const uid=d.key?.endsWith('.')?d.key+index:q.uid;
  const style=backingStyle12(u,uid);
  const dark=layout.montage?r.reverse:reverse&&!d.head;
  const paper=dark?fg:color;
  const preferred=d.head?s.inkHead||q.color:s.inkBody||q.color;
  const ink=q.customInk||contrast(preferred,paper)?preferred:graphicLight(paper)>.18?'#101012':'#ffffff';
  const line=layoutTextLine(r.text,{font:d.font,weight:d.weight,color:ink,size:r.size,tracking:d.tracking},
   scene,(box.x+r.x)/W,(box.y+r.y+(r.step-r.size)*.36)/H,r.width/W,true,d.measure);
  const row={...q,...line,uid,rowNo:r.i,frameNo:r.col,colX:line.frameX,colW:line.frameW,
   printLeading:r.step/r.size*100,home15:side,side,clip,angle:0,gaps:null,stroke:0,outline:null,opacity:1,
   spaced17:false,shifted15:false,photoRow19:true};
  if(d.fragment){
   const first=d.rows[0].rowNo??0;
   row.photoOrder19=first+r.i/(1+r.i)
  }
  rows.push(row);
  // Preserve the actual contour of the rag and the user's own backings.
  if(!s.noPaperBands&&!u.s.noPaperBands&&(!style||style.mode==='fill')){
   const pad=Math.min(r.size*.27,page.w*.009);
   bands.push({type:'rect',paperBand:true,bandRows:[uid],side,clip,color:paper,
    x:line.x-pad/W,y:(box.y+r.y-r.size*.06)/H,w:line.w+2*pad/W,h:(r.step+r.size*.12)/H})
  }
 }
 return {rows,bands}
}
function photoScene19(u,buf,scene){
 const {plates,copy,homes,paper}=photoSources19(u,buf,scene);
 const pages=photoPages19(u,plates),W=scene.w,H=scene.h;
 const forms=new Set(),back=[],over=[];
 const report={pages:[],plates:plates.map(p=>({key:p.key,side:p.side,source:p.source}))};
 const blocks=photoBlocks19(u,buf,scene,copy,homes);
 const furniture=scene.items.filter(photoFurniture19);
 const fold=u.spread?(u.right&&!u.s.size?gutter(u):.5):1;
 const focused=new Set(),heroes=[],newItems=[],selected=new Set(),foreground=new Map();
 const custom=u.story?.some(t=>typeof t==='string')||u.prev?.some(p=>p.story?.some(t=>typeof t==='string'));
 const stories=custom?getStories(buf.input,u):[];
 for(const j of u.spread?[0,1]:[0]){
  const f=filter21(u,j),form21=f.form;
  const config=form21?{...pages[j],pan:pages[j]?.pan??[50,32,63,18,81,45][(f.turn||0)%6],montage:false,contain:false}:pages[j],photos=plates.filter(p=>p.side===j),local=blocks.filter(d=>d.side===j);
  const status=report.pages[j]={count:photos.length};
  const left=j?fold:0,right=j?1:fold,clip=[left,0,right-left,1];
  const belongs=q=>homes.get(q)===j||!homes.has(q)&&(q.side??pointLeaf13(u,q,fold,W/H))===j;
  if(u.special==='toc'||u.prev?.[j]?.special==='toc')status.reason='У оглавления свой макет.';
  else if(scene.items.some(q=>(q.pinned||q.locked||q.timelineAnchor)&&belongs(q)))
   status.reason='На этой странице есть закреплённые элементы. Их положение сохранено.';
  else if(form21&&form21!=='bleed'&&!photos.length&&!local.length)status.reason='На странице нет отдельных текстов или фото.';
  else if(!photos.length&&(!form21||form21==='bleed')){
   status.reason='На этой странице нет отдельных фото. Добавь снимок.';status.canAdd=true
  }
  if((!config||status.reason)&&!stories[j]?.custom)continue;
  const active=config&&!status.reason&&(!form21||form21==='bleed');
  const main=active&&(photos.find(p=>p.key===config.key)||photos.reduce((a,b)=>a.area>=b.area?a:b));
  const other=active?photos.filter(p=>p!==main):form21?photos:[];
  const form=active?config.form??photoForm19(main,j,config.montage):0;
  const s=pageStyle(u,j),color=pageColor(u,j)||livePaper(s);
  let top=.018,bottom=.982;
  for(const q of furniture){
   if(q.x>=right||q.x+q.w<=left)continue;
   if(q.y+q.h<.26)top=Math.max(top,q.y+q.h+.014);
   if(q.y>.74)bottom=Math.min(bottom,q.y-.014)
  }
  const width=(right-left)*W;
  const page={side:j,x:left*W+.018*width,y:top*H,w:.964*width,h:(bottom-top)*H,color,clip};
  const layout=form21&&!status.reason?faultPlan21(u,scene,page,local,other):
   photoPlan19(page,local,other,config||{},form,s.power,main);
  if(!layout){status.reason='Текст не помещается. Проверь формат страницы.';continue}
  const {plan,frame}=layout;
  if(layout.filter21){
   forms.add(j);back.push(...layout.extra);over.push(...layout.front);
   status.form21=form21;
   if(active){
    heroes.push(photoPlacement19(main,frame,scene,true,config.pan,true));
    status.key=main.key
   }
   newItems.push(...photoGallery19(scene,other,layout));
   for(const p of photos)selected.add(p.q)
  }else if(active){
   const hero=layout.montage?photoMontageHero19(main,layout,scene,config):
    photoPlacement19(main,frame,scene,!config.contain,config.pan,true);
   heroes.push(hero);
   newItems.push(...photoGallery19(scene,other,layout));
   if(!config.contain&&s.power>0)foreground.set(j,{form,montage:layout.montage,rail:layout.montage&&!layout.seam&&main.ratio>=.48&&main.ratio<1.95&&s.power>=45});
   for(const p of photos)selected.add(p.q);
   Object.assign(status,{key:main.key,form,panX:hero.w*W>frame.w*(layout.cuts?.xFactor||1)+.01,paired:!!layout.seam,
    fixed:!!layout.cuts&&Math.abs(hero.w*W-frame.w*layout.cuts.xFactor)<.01&&Math.abs(hero.h*H-frame.h*layout.cuts.yFactor)<.01});
  }
  const {rows,bands}=photoLines19(scene,u,page,layout);
  newItems.push(...bands,...rows);
  const sizes=rows.filter(isBody14).map(r=>r.px*H);
  const pt=Math.min(...(sizes.length?sizes:rows.map(r=>r.px*H)));
  Object.assign(status,{scale:plan.scale,pt:Number.isFinite(pt)?pt:null,lines:rows.length,columns:plan.count});
  focused.add(j)
 }
 if(!focused.size)return {...scene,photoReport19:report};
 // Retain every existing art layer in place, including the shared native
 // fault, grain and ink. Only the local text and photo runs are replaced.
 const retired=new Set();
 for(const [q,side] of homes)if(focused.has(side)&&q.type==='text'&&!photoFurniture19(q)){
  selected.add(q);if(q.uid)retired.add(q.uid)
 }
 const art=[],layers=[];
 for(const {q,bitmap} of paper){
  const j=homes.get(q);
  if(!focused.has(j))continue;
  const left=j?fold:0,width=j?1-fold:fold;
  selected.add(q);
  layers.push({...q,x:left,y:0,w:width,h:1,bitmap,angle:0,opacity:pageColor(u,j)?.035:.45,
   clip:[left,0,width,1],background:true,photoPaper19:true})
 }
 // A few of the preset's existing display runs and hand-drawn strokes
 // can pass in front of the plate. Do not copy words, introduce new
 // ornaments or change the stacking order on the other side of the fold.
 const raised=photoFrontInk19(scene,foreground,fold);
 const preserve=scene.items.filter(q=>{
  if(selected.has(q))return false;
  if(q.bandFor&&retired.has(q.bandFor))return false;
  if((q.readPaper||q.paperBand)&&q.bandRows?.some(k=>retired.has(k)))return false;
  if(q.background||q.manual||q.pinned||q.locked||!foreground.size)return true;
  if(raised.has(q)){art.push(q);return false}
  const pen=q.type==='line'&&q.points?.length>5&&q.stroke<.004;
  const title=q.role==='accent'&&q.px>.08;
  if(!pen&&!title)return true;
  const box=title?liveCropBox(q,W/H):null;
  const j=+(u.spread&&(title?box.x+box.w*.5:q.points[0][0])>=fold),front=foreground.get(j);
  if(!front)return true;
  const {form,montage}=front;
  if(!montage&&(form===2||form===5))return true;
  if(montage&&title)return true;
  if(title&&!(form===0&&q.liveName?.endsWith('-title')||
   form===4&&q.liveName?.endsWith('-sub')||form===3&&q.liveName?.endsWith('-foot')))return true;
  if(u.spread){
   const spans=title?box.x<fold&&box.x+box.w>fold:
    q.points.some(([x])=>j?x-q.stroke<fold:x+q.stroke>fold);
   if(spans)return true
  }
  art.push(q);return false
 });
 const source=baseSize(u);
 const [x,y,w,h]=containBox(source.w,source.h,W,H,u.s.fit==='cover'?'contain':u.s.fit);
 const toStock=q=>livePlace(q,-x/w,-y/h,W/w,H/h);
 const additions=heroes.concat(newItems);
 const native={...scene,items:additions,stock:additions.map(toStock)};
 const edited=typeBandScene12(u,native);
 if(layers.length)preserve.splice(preserve.findLastIndex(q=>q.background)+1,0,...layers);
 const items=cutFault21(preserve,forms,fold).concat(back,edited.items.filter(q=>q.photoHero19),
  cutFault21(art,forms,fold),over,edited.items.filter(q=>!q.photoHero19));
 const keepIds=new Set([...retired,...[...selected].map(q=>q.uid).filter(Boolean)]);
 const stock=cutFault21(scene.stock.filter(q=>!keepIds.has(q.uid)&&!keepIds.has(q.bandFor)&&!q.bandRows?.some(k=>keepIds.has(k))),forms,
   u.spread?gutter(u):1).concat(edited.stock);
 const result={...scene,items,stock,readReport:scene.readReport?.filter(r=>!focused.has(r.side))||[],
  readFrames16:null,pointReport13:null,photoReport19:report};
 if(u.s.noPaperBands||[...focused].some(j=>pageStyle(u,j).noPaperBands))
  return exposedText12(result,items,stock,q=>q.photoRow19&&(u.s.noPaperBands||pageStyle(u,q.side).noPaperBands)&&!backingStyle12(u,q.uid));
 return result
}
