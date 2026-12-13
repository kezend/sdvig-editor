// Lay out the full reading order in a chain of type frames. Each leaf
// solves independently, so no part of an article can jump across the spine.
function reflowId(s,side=0){
 const z=s.mix/100;
 if(s.method==='seam'&&s.a&&s.b)return z>(side?.25:.75)?s.b:s.a;
 if(!s.a)return z>0?s.b:0;
 if(!s.b)return z<1?s.a:0;
 return z>=.5?s.b:s.a
}
function usesFrames(s){
 return !!(s?.power&&s.flow!=='warp'&&(s.variant||(keepSource(s)||!readingOn(s))&&(reflowId(s)||reflowId(layoutSettings(s)))))
}
function frameOptions(s,env){
 if(bookRoll(s))return bookOptions(s,env);
 if(s.channels12)return componentFrames12(s,env,s.mixLayers);
 if(s.customRefs12&&s.method==='move'&&s.a&&s.b&&s.a!==s.b&&s.mix>0&&s.mix<100)return mixedReferences12(s,env);
 if(s.mixLayers?.length>1)return mixFrameOptions(s,env);
 const id=reflowId(s,env.side),level=stageAmount(s),depth=clamp(level);
 const src=window.presetFrames(id,env.side,env.spread,env.folio,s.seed);
 const other=s.a&&s.b&&s.a!==s.b&&s.method==='move'?(s.a===id?s.b:s.a):null;
 const z=other?Math.min(s.mix,100-s.mix)/100:0;
 if(z){
  const alt=window.presetFrames(other,env.side,env.spread,env.folio,s.seed);
  for(const k of ['indent','leading','gap','headScale'])src[k]=stageLerp(src[k],alt[k],z);
  // Only blend coordinates if the reading frames keep the same topology.
  if(alt.frames.length===src.frames.length){
   const trial=src.frames.map((a,i)=>a.map((v,j)=>stageLerp(v,alt.frames[i][j],z)));
   const overlap=trial.some(([x,y,w,h],i)=>trial.slice(i+1).some(([a,b,c,d])=>x<a+c+.005&&x+w+.005>a&&y<b+d+.005&&y+h+.005>b));
   if(!overlap)src.frames=trial
  }
 }
 const extra=clamp(level-1),mx=env.page.w;
 src.frames=src.frames.map(([x,y,w,h],i)=>{
  const margin=(.009*extra+.033*extra*((i+id)%3))*w;
  return [x+(i%2?0:margin),y,w-margin,h]
 });
 if(s.placement&&s.placement!=='auto')src.frames=bodyArea(s,env.side).boxes;
 if(id===12)faultReadingFrames(s,src,env);
 if(env.wide)src.frames=[0,1].flatMap(i=>src.frames.map(([x,y,w,h])=>[i*.5+x*.5,y,w*.5,h]));
 src.headScale=clamp(1.18+(src.headScale-1.18)*depth+.42*extra,1.12,4.4)*(s.headScale||100)/100;
 src.leading=s.lead&&s.lead!==124?s.lead:stageLerp(125,src.leading,depth);
 src.gap=stageLerp(.42,src.gap,depth)+extra*.16;
 src.indent*=depth;
 src.ink=s.inkBody||src.ink;
 const light=t=>parseInt(t.slice(1,3),16)*.3+parseInt(t.slice(3,5),16)*.59+parseInt(t.slice(5),16)*.11;
 if(Math.abs(light(src.paper)-light(src.ink))<80)src.paper=light(src.ink)<130?'#ffffff':'#151515';
 const cycles=s.read==='on'?0:(s.mapType??100)/100;
 src.ratio=Math.min(.76,(.26*depth+.32*extra)*cycles);
 src.id=id;src.level=level;
 return varyFrames(src,s,env,id,level)
}
function presetPlan(input,blocks,s,env){
 // Only the source paragraphs use the shuffled grid. Preserve the native
 // display layer, inks and power curve independently of fitting the copy.
 if(s.faultKey)s={...s,variant:s.faultKey,shapeMode:['faultBlocks','faultExtraBlocks'].includes(s.shapeMode)?'blocks':'book'};
 const page=env.page,rawOptions=frameOptions(s,env),opt=!rawOptions.book&&s.treeFlow&&typeof treeFrames==='function'?treeFrames(rawOptions,s,env):rawOptions,frames=opt.frames,marks=[];
 const seq=flowSequence(input,blocks.map(b=>({...b}))).filter(b=>{
  if(b.role==='folio'){marks.push(b);return false}
  return true
 });
 const originalSizes=[],blocksById=new Map(),datas=seq.map(b=>{
  if(b.role==='image')return b;
  const lines=b.rows.map(i=>input.lines[i]);
  if(b.role==='body')originalSizes.push(...lines.map(q=>q.h*page.h/1.07));
  const edit=s.textEdits?.find(e=>e.rows[0]===b.rows[0])||{};
  const text=edit.text??joinBlockText(lines);
  const head=b.role==='head',note=b.role==='note';
  const comp=s.comps?.find(c=>c.rows.includes(b.rows[0]));
  const style={font:(head?s.headFamily:s.bodyFamily)||'Onest',
   weight:head?s.headWeight||(opt.form==null?700:[500,800,400,800,500,700,400,500,900,700,500,600][opt.form]):s.applyBody?s.bodyWeight||400:note?400:opt.weight,
   tracking:head?(s.headSpace||0)+(s.headTrack||0)/10+
    (opt.form==null||s.headSpace||s.headTrack||s.applyHead?0:[-4,-5,4,-6,1,3,-3,0,-5,-2,2,-4][opt.form]*opt.formAmount):0,
   color:head?s.inkHead||opt.headInk||opt.ink:opt.ink,
   align:head?opt.headAlign:note?'left':opt.align};
  for(const k of ['font','weight','tracking','color','align'])if(edit[k]!=null)style[k]=edit[k];
  const plan={...b,edit,measure:copyMeasure(style.font,style.weight,style.tracking),style,head,note,comp,text,tokens:takeWords(text,s.glue)};
  blocksById.set(b.rows[0],plan);return plan
 });
 originalSizes.sort((a,b)=>a-b);
 const typical=originalSizes[Math.floor(originalSizes.length/2)]||page.h*.018;
 const preferred=Math.max(4,Math.min(page.h*.043,s.read==='on'?s.bodyPt||typical:typical*(1+(opt.book?.32*opt.strength:.17*clamp(opt.level)))));
 if(opt.book&&!opt.explicit){
  const edition=bookPlan({input,datas,s,env,opt,marks,blocksById});
  if(edition){
   if(s.faultKey){
    edition.opt.id=12;
    for(const q of edition.lines)edition.bands.push({x:q.frameX,w:q.frameW,y:q.y,h:q.h,paper:opt.paper})
   }
   return edition
  }
 }
 if(!opt.shared12&&opt.id>=60&&(!s.placement||s.placement==='auto')){
  const book=folioPlan({input,datas,s,env,opt,marks,blocksById,preferred,typical});
  if(book)return book
 }
 const onlyHeading=datas.length<=5&&datas.some(q=>q.head)&&!datas.some(q=>q.role==='body'&&q.text.length>100);
 const countPic=datas.filter(q=>q.role==='image').length;
 let shrinkManual=false;
 function trySize(size,write){
  let fi=0,offset=0;
  const lines=[],images=[],bands=[];
  function fit(h,pre=0){
   while(fi<frames.length){
    const f=frames[fi];
    if(offset+(offset?pre:0)+h<=f[3]+.000001){
     if(offset)offset+=pre;
     return f
    }
    fi++;offset=0
   }
   return null
  }
  for(const [order,b] of datas.entries()){
   const space=opt.gap*size/page.h;
   if(b.role==='image'){
    if(fi>=frames.length)return;
    const next=datas[order+1],aspect=b.w/b.h;
    const captionRoom=f=>{
     if(!next?.note)return 0;
     const em=size*.76,wide=f[2]*page.w/em;
     let k=0,n=0;
     while(k<next.tokens.length&&n<5){k=breakWords(next.tokens,k,wide,next.measure).next;n++}
     return (n*1.14*em+size*(opt.gap*.42+.10))/page.h
    };
    const factor=Math.min(1,Math.max(.01,size/preferred));
    const maxH=Math.min(.58, .59/Math.sqrt(countPic),.34+size/page.h*3);
    let frame=frames[fi],remain=frame[3]-offset-(offset?space:0)-captionRoom(frame);
    const placement=mixedPhoto12(opt,order,env.side);
    const target=Math.min(frame[2]/aspect,Math.min(maxH,Math.max(.135,b.h*1.24))*placement.size)*factor;
    if(remain<target*.58&&fi+1<frames.length&&frames[fi+1][3]>=Math.min(.9*target,remain+target*.3)){
     fi++;offset=0;frame=frames[fi];remain=frame[3]-captionRoom(frame)
    }
    if(remain<target*.30)return;
    const h=Math.min(target,remain,frame[2]/aspect);
    if(!(h>0)||!fit(h,space))return;
    const w=h*aspect;
    const align=placement.align;
    images.push({...input.images[b.image],from:b.image,x:frame[0]+align*(frame[2]-w),y:frame[1]+offset,w,h});
    offset+=h;continue
   }
   const {head,note,tokens,measure}=b;
   const edit=b.edit;
   const pt=edit.size?(shrinkManual?Math.min(edit.size,size*edit.size/Math.max(1,preferred)):edit.size):size*(head?opt.headScale:note?.76:1);
   const em=pt/page.h,advance=em*Math.max(.5,edit.leading?edit.leading/100:head?(opt.book?1.07:1.04):note?1.14:opt.leading/100);
   const st={...b.style,size:pt};
   let cursor=0,i=0,serial=0,j=0;
   const approx=Math.max(1,Math.round(b.rows.length*typical/size));
   const gap=note&&datas[order-1]?.role==='image'?space*.42:space*(head?1.22:1);
   let band;
   const minLines=Math.max(1,s.widows||1),rowHeight=Math.max(em*1.055,advance);
   let lastFrame=-1,segment=0;
   do{
    const frame=fit(Math.max(em*1.055,advance),i?0:gap);
    if(!frame)return;
    const rhythm=b.comp??(head||note?null:{id:opt.id,amount:100*opt.ratio});
    const [l,r]=opt.mixRhythms&&!b.comp&&!head&&!note&&!edit.width?
     mixFrameInsets(opt,frame,fi,offset,advance,i,approx,serial,j):opt.form!=null&&!b.comp&&!head&&!note&&!edit.width?
     formInsets(opt,frame,fi,offset,advance):copyShape(rhythm,i%approx,approx,serial,j,approx);
    const indent=!i?edit.indent??(!note&&!head?opt.indent:0):0;
    const col=edit.width?Math.min(edit.width,frame[2]):frame[2];
    const left=Math.min(.82,l+indent);
    const x=frame[0]+left*col+(edit.dx||0),w=col*Math.max(.1,1-left-r);
    const line=breakWords(tokens,cursor,w*page.w/pt,measure);
    if(fi!==lastFrame){lastFrame=fi;segment=0}
    if(minLines>1&&!note){
     const remaining=frame[3]-offset;
     const after=datas[order+1];
     const protectHead=head&&after&&!after.head&&line.next===tokens.length&&remaining<rowHeight+2.4*size/page.h;
     // Move a short first fragment to a fresh column instead of leaving
     // a lone line at its foot. The next column can have a different width.
     if(fi+1<frames.length&&offset>0&&segment===0&&
        (protectHead||line.next<tokens.length&&remaining<rowHeight+advance*(minLines-1)-.000001)){
      fi++;offset=0;continue
     }
     if(!head&&fi+1<frames.length&&line.next<tokens.length&&remaining<rowHeight+advance*minLines-.000001&&remaining>=rowHeight+advance*(minLines-1)-.000001){
      let k=line.next;
      for(let n=0;n<minLines-1&&k<tokens.length;n++)k=breakWords(tokens,k,w*page.w/pt,measure).next;
      if(k<tokens.length){
       const nextWidth=frames[fi+1][2]*page.w/pt;
       let probe=k;
       for(let n=0;n<minLines-1&&probe<tokens.length;n++)probe=breakWords(tokens,probe,nextWidth,measure).next;
       if(probe>=tokens.length&&segment>=minLines){fi++;offset=0;continue}
      }
     }
    }
    segment++;
    if(write){
     const t=layoutTextLine(line.text,st,page,x,frame[1]+offset+(edit.dy||0),w,line.last,measure);
     t.blockId=b.rows[0];t.rowNo=i;t.frameNo=fi;t.role=b.role;
     t.colX=frame[0];t.colW=col;t.printLeading=advance/em*100;
     lines.push(t);
     if(!band||band.frame!==fi){
      band={frame:fi,x:frame[0],w:frame[2],y:t.y,h:t.h,paper:opt.paper};bands.push(band)
     }else band.h=t.y+t.h-band.y
    }
    cursor=line.next;offset+=advance;i++;j++;
    if(/[.!?…][»"]?(?:\s|$)/u.test(line.text)){serial++;j=0}
   }while(cursor<tokens.length)
   if(minLines>1&&!note&&!head&&i>segment&&segment<minLines)return
  }
  return {lines,images,bands,size,frames,marks,blocksById,opt}
 }
 // Search for one body size for the whole physical page. No tail is cut off
 // when a block has to continue into the following column.
 let high=onlyHeading?preferred*1.75:preferred,low=0;
 if(s.textEdits?.some(q=>q.size)&&!trySize(.65*preferred,false))shrinkManual=true;
 if(trySize(high,false))low=high;
 else for(let n=0;n<10;n++){
  const mid=(low+high)*.5;
  if(trySize(mid,false))low=mid;else high=mid
 }
 return low>0?trySize(low,true):null
}
function printFlowRows(g,lines,w,h){
 g.save();g.textAlign='left';g.textBaseline='alphabetic';
 for(const q of lines){
  if(!q.text||!q.px)continue;
  g.save();g.translate(q.x*w,q.baseline*h);g.scale(q.px*h*q.sx/100,q.px*h/100);
  g.font=fontCSS(faceFor(q.font,q.weight),100);g.fillStyle=q.color;
  if('letterSpacing' in g)g.letterSpacing=(q.tracking||0)+'px';
  if(q.justify){
   const words=q.text.split(' '),widths=words.map(t=>g.measureText(t).width);
   const pad=(q.w*w*100/(q.px*h*q.sx)-widths.reduce((a,b)=>a+b,0))/(words.length-1);
   let pos=0;words.forEach((word,j)=>{g.fillText(word,pos,0);pos+=widths[j]+pad})
  }else g.fillText(q.text,0,0);
  g.restore()
 }
 g.restore()
}
const barePaper=new WeakMap();
// Keep the PDF's running heads and page numbers on their own page.
// Search only when a new column or a print has taken the old position.
function clearFolio(q,plan,wide){
 if(q.angle||q.y>.13&&q.y+q.h<.87)return;
 const obstacles=plan.lines.concat(plan.images),step=wide?.5:1;
 const x0=wide&&q.x+q.w*.5>=.5?.5:0;
 const free=(x,y)=>!obstacles.some(r=>x+q.w+.002>r.x&&x<r.x+r.w+.002&&y+q.h+.002>r.y&&y<r.y+r.h+.002);
 if(free(q.x,q.y))return;
 const top=q.y<.5,L=x0+.014*step,R=x0+step-.014*step-q.w;
 if(L>R)return;
 const keepX=clamp(q.x,L,R);
 const baseline=top?.011:1-q.h-.011;
 for(let j=0;j<12;j++){
  const y=baseline+(top?1:-1)*.005*j;
  for(const x of [keepX,L,R,(L+R)/2]){
   if(!free(x,y))continue;
   q.baseline+=y-q.y;q.y=y;q.x=x;return
  }
 }
}
function composePresetPage(input,source,blocks,s,env){
 let plan=presetPlan(input,blocks,s,env);if(!plan)return identifyRows(input,blocks);
 // Keep a corrected line fixed while the layout matches. If a frame changes
 // the breaks, carry its wording into the story before solving the frames.
 const joined=new Set();
 for(let pass=0;pass<(s.textEdits?.length||0);pass++){
  let repeat=false;
  for(const edit of s.textEdits){
   if(!edit.lines||joined.has(edit.rows[0]))continue;
   if(needsRejoin(edit,plan.lines.filter(q=>q.blockId===edit.rows[0]))){joined.add(edit.rows[0]);repeat=true}
  }
  if(!repeat)break;
  const edits=s.textEdits.map(e=>joined.has(e.rows[0])?{...e,lines:{},text:e.lineCopy}:e);
  const next=presetPlan(input,blocks,{...s,textEdits:edits},env);if(!next)return identifyRows(input,blocks);
  plan=next
 }
 for(const q of plan.lines){
  if(joined.has(q.blockId)){q.rejoined=true;continue}
  const patch=plan.blocksById.get(q.blockId)?.edit?.lines?.[q.rowNo];
  if(!patch)continue;
  const style={...q,size:q.px*env.page.h,...patch};
  const text=String(patch.text??q.text).replace(/[\r\n]+/gu,' ');
  Object.assign(q,layoutTextLine(text,style,env.page,q.frameX+(patch.dx||0),q.y+(patch.dy||0),patch.width??q.frameW,!q.justify))
 }
 if(s.glue!==false)for(const edit of s.textEdits||[]){
  if(!Object.values(edit.lines||{}).some(p=>p?.text!=null))continue;
  const rows=plan.lines.filter(q=>q.blockId===edit.rows[0]);
  for(const [i,line] of glueChangedLines(rows,env.page,s,edit.role))Object.assign(rows[i],line)
 }
 const im=input.canvas,w=im.width,h=im.height;
 const out=canvas(w,h),g=out.getContext('2d');
 g.fillStyle=plan.opt.paper;g.fillRect(0,0,w,h);
 for(const q of s.noPaperBands?[]:plan.bands){
  g.fillStyle=q.paper;
  const l=Math.floor((q.x-.003)*w),t=Math.floor((q.y-.002)*h);
  g.fillRect(l,t,Math.ceil((q.x+q.w+.003)*w)-l,Math.ceil((q.y+q.h+.002)*h)-t)
 }
 for(const q of plan.images){
  if(q.bitmap)g.drawImage(q.bitmap,q.x*w,q.y*h,q.w*w,q.h*h)
 }
 printFlowRows(g,plan.lines,w,h);
 for(const b of plan.marks)for(const i of b.rows){
  const q=liveRun(input.lines[i],s,env.page,'folio');
  if(plan.opt.book||plan.opt.id>=60&&plan.opt.level>.10)clearFolio(q,plan,env.wide);
  q.color=s.inkBody||plan.opt.ink;
  printFlowRows(g,[q],w,h);
  plan.lines.push({...q,role:'folio',blockId:b.rows[0],rowNo:b.rows.indexOf(i)})
 }
 const result={canvas:out,lines:plan.lines,images:plan.images,bands:plan.bands,flow:true,options:plan.opt};
 const marks=s.textEdits?.filter(e=>plan.marks.some(b=>b.rows[0]===e.rows[0]));
 return marks?.length?placeEditedBlocks(result,source,marks,env.page,s):result
}
