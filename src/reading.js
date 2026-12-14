// Layout is solved in PDF points. Changing preview/export resolution does not
// change a paragraph break. Areas are in leaf coordinates and cannot cross a fold.
const FLOW_AREAS=[
 ['#f4f1df','#143d30',[[.07,.625,.86,.305]],[[.12,.425,.79,.505]],1],
 ['#f2e965','#1e2119',[[.07,.62,.82,.31]],[[.35,.14,.57,.46],[.14,.60,.78,.33]],1],
 ['#d9dbde','#1d1f23',[[.08,.095,.43,.39],[.08,.485,.62,.18],[.08,.665,.82,.26]],[[.39,.10,.54,.26],[.28,.36,.65,.30],[.12,.66,.81,.265]],1],
 ['#fffefb','#141416',[[.205,.163,.59,.764]],[[.105,.523,.79,.4]],0],
 ['#f6efdf','#705392',[[.094,.385,.54,.17],[.094,.566,.76,.36]],[[.13,.10,.78,.31],[.315,.422,.595,.17],[.51,.605,.4,.163]],0],
 ['#211513','#f5e7bf',[[.083,.367,.765,.332],[.083,.71,.511,.21]],[[.174,.078,.742,.453],[.335,.54,.581,.144]],0],
 ['#eeeee6','#222b26',[[.075,.32,.645,.55]],[[.262,.32,.664,.55]],0],
 ['#ffffff','#151719',[[.085,.536,.69,.415]],[[.23,.064,.654,.605]],0],
 ['#2835ae','#ffffff',[[.052,.048,.72,.231],[.052,.279,.415,.464],[.052,.743,.72,.21]],[[.228,.048,.72,.231],[.533,.279,.415,.464],[.228,.743,.72,.21]],[[.057,.05,.886,.222],[.057,.73,.886,.222]]],
 ['#faf8f1','#10100f',[[.055,.515,.89,.43]],[[.475,.115,.47,.83]],0],
 ['#f8ccd9','#121113',[[.055,.065,.47,.87]],[[.32,.39,.625,.285],[.105,.675,.84,.26]],1],
 ['#2015cb','#ffffff',[[.066,.059,.86,.266],[.066,.333,.57,.166],[.066,.507,.29,.128]],[[.644,.365,.29,.128],[.364,.501,.57,.166],[.074,.675,.86,.266]],[[.06,.058,.88,.23],[.06,.712,.88,.23]]],
 ['#cbff12','#171814',[[.065,.07,.85,.404],[.065,.48,.445,.102]],[[.426,.413,.509,.123],[.085,.542,.85,.388]],[[.065,.065,.87,.427]]],
 ['#ff4819','#10100d',[[.047,.449,.565,.497],[.649,.729,.291,.22]],[[.192,.446,.763,.518]],[[.055,.512,.89,.435]]],
 ['#101011','#f4f5ef',[[.049,.10,.431,.845]],[[.532,.10,.42,.845]],[[.055,.55,.89,.404]]],
 ['#f6f3ee','#121114',[[.051,.065,.474,.735],[.051,.80,.63,.133]],[[.47,.06,.479,.883]],[[.05,.065,.501,.877]]],
 ['#ffda79','#10100c',[[.05,.41,.49,.22],[.05,.63,.90,.32]],[[.05,.045,.90,.29],[.52,.335,.43,.285]],0]
];
const readingOn=s=>s.read==='on'||(s.read!=='off'&&!pathShare(s)&&((s.a>=22&&s.mix<100)||(s.b>=22&&s.mix>0)||s.edition>=16));
const readKeys=['read','bodyPt','lead','placement','syncSize','readLast','readSides','noPaperBands'];
function flowId(s,side){
 const share=s.mix/100;
 return share>=(s.method==='seam'?(side===0?.75:.25):.5)?s.b:s.a
}
function bodyArea(s,side){
 const id=flowId(s,side),data=FLOW_AREAS[id-22],outer=side===1?.325:.06;
 let paper=data?.[0]||'#fffefa',ink=data?.[1]||'#17171a';
 let boxes=side===null?(data?.[4] instanceof Array?data[4]:data?.[2+data?.[4]]):data?.[side+2];
 if(!data&&id===15){paper='#19191b';ink='#f5f4ec'}
 if(!data&&id===4)ink='#5c447d';
 if(!data&&id===1){
  ink='#aa211a';paper='#fff';
  boxes=side===1?[[.077,.07,.847,.415]]:[[.067,.718,.86,.236]]
 }
 if(!boxes)boxes=side===1?[[.27,.19,.665,.72]]:[[.058,.54,.826,.397]];
 switch(s.placement){
  case 'outside':boxes=[[outer,.085,.61,.83]];break;
  case 'below':boxes=[[.067,.522,.866,.42]];break;
  case 'two':boxes=[[.058,.372,.42,.57],[.522,.372,.42,.57]];break;
  case 'center':boxes=[[.107,.213,.786,.574]];break;
 }
 return {paper,ink,boxes}
}
const bodyCache=new WeakMap();
function getStories(input,u){
 const count=u.spread&&(!u.part.cut||u.right)?2:1,cut=count===2?gutter(u):1;
 const key=String(cut);
 let cached=bodyCache.get(input);
 if(!cached||cached.key!==key){
  const pages=Array.from({length:count},()=>[]),canvas=input.canvas;
  for(let l of input.lines||[]){
   const index=count===2&&l.x+l.w*.5>=cut?1:0,x=index?cut:0,w=index?1-cut:cut;
   pages[index].push({...l,x:(l.x-x)/w,w:l.w/w})
  }
  const blocks=pages.map((ls,j)=>window.extractFlow(ls,(j?1-cut:cut)*canvas.width/canvas.height));
  cached={blocks,key,pages};bodyCache.set(input,cached)
 }
 return cached.blocks.map((paragraphs,j)=>{
  const page=u.prev?.[j]||u,slot=page===u?j:0;
  const own=page.story?.[slot]??(u.prev?u.story?.[j]:null);
  const source=paragraphs.map(p=>p.text).join('\n\n');
  return {page,slot,source,lines:cached.pages[j],custom:typeof own==='string',paragraphs:typeof own==='string'?own.split(/\n+/u).map(text=>({text:text.trim()})).filter(p=>p.text):paragraphs}
 })
}
const measureRun=(()=>{
 let ctx;const cache=new Map();
 return (str,face)=>{
  const key=face.id+'/'+str;
  if(!ctx)ctx=canvas(8,8).getContext('2d');
  let n=cache.get(key);
  if(n==null){ctx.font=fontCSS(face,100);n=ctx.measureText(str).width/100;if(cache.size>25000)cache.clear();cache.set(key,n)}
  return n
 }
})();
function storyWords(text,enabled){
 const words=text.replace(/\u00ad/g,'').trim().split(/\s+/u).filter(Boolean);
 return typeof glueWords==='function'?glueWords(words,enabled):words
}
function flowLayout(paragraphs,s,spec,W,H){
 const desired=s.explicitPoint13?clamp(s.bodyPt,1,96):clamp(s.bodyPt||13,8,30),leading=clamp(s.lead||124,50,360)/100;

 const blocks=paragraphs.map(p=>{
  const words=storyWords(p.text,s.glue);
  const face=faceFor(s.bodyFamily,p.heading?Math.max(700,s.bodyWeight||400):s.bodyWeight||400);
  return {face,words:words.map(v=>[v,measureRun(v,face)]),ratio:p.heading?1.27:p.note?.92:1}
 });
 function solve(boxes,pt,advance=1){
  const frames=boxes.map(([x,y,w,h])=>({x:x*W,y:y*H,w:w*W,h:h*H,rows:[]}));
  let box=0,y=0;
  for(let q=0;q<blocks.length;q++){
   const {words,ratio,face}=blocks[q],measureWord=t=>measureRun(t,face),space=measureWord(" ");if(!words.length)continue;
   const size=pt*ratio,lineHeight=size*leading;
   if(y>0)y+=pt*.48;
   let i=0,rem='',segment=0,passed=false;
   const minLines=s.lockedLines??(typeof publication!=='undefined'?publication.widows||1:1);
   while(i<words.length){
    let frame=frames[box];
    if(!frame)return null;
    if(y+(leading<1?1.06*size:lineHeight)>frame.h+.00001){if(segment)passed=true;box++;y=0;segment=0;continue}
    if(minLines>1&&box+1<frames.length&&y>0&&!segment&&y+minLines*lineHeight>frame.h+.00001){
     const w=words.slice(i).reduce((a,v,j)=>a+v[1]+(j?space:0),0);
     if(w*size>frame.w||paragraphs[q].heading){box++;y=0;continue}
    }
    const max=frame.w/(size*advance);
    let line='',width=0;
    while(i<words.length){
     const word=rem||words[i][0],advance=rem?measureWord(word):words[i][1];
     if(width+(line?space:0)+advance>max){
      if(line)break;
      // When even a fresh column is narrower than the phrase, compress
      // this one line to the column width instead of stranding a preposition.
      if(word.includes(' ')||/^[\p{L}\p{M}‐-]+[.,!?…]?$/u.test(word)){line=word;width=max;rem='';i++;break}
      // Keep an unbroken URL or long word in full, even in a narrow step.
      let chars=Array.from(word),count=0;
      while(count<chars.length&&width+measureWord(chars[count])<=max){width+=measureWord(chars[count]);count++}
      if(!count)return null;
      line=chars.slice(0,count).join('');rem=chars.slice(count).join('');if(!rem)i++;
      break
     }
     if(line&&i<words.length-1){
      const next=words[i+1][1],pair=advance+space+next;
      // Avoid an isolated short last word if both units fit together.
      if(i===words.length-2&&next<max*.24&&width>max*.38&&width+space+pair>max&&pair<=max)break
     }
     width+=advance+(line?space:0);line+=(line?' ':'')+word;i++;rem=''
    }
    frame.rows.push({text:line,x:frame.x,y:frame.y+y+Math.max(0,leading-1)*size*.45+.84*size,w:Math.min(frame.w,width*size*advance),size,q,font:face.id});
    y+=lineHeight;frame.used=y;segment++;
   }
   if(minLines>1&&passed&&segment<minLines)return null
  }
  return {frames:frames.filter(f=>f.rows.length),pt,glue:s.glue}
 }
 // Only a pasted continuous story may be repacked. Preserve the printed
 // point size, starting baseline and leading even if the frame is full.
 if(s.fitWidth17){
  let best=solve(spec.boxes,desired);
  if(best)return best;
  let lo=0,hi=1;
  for(let k=0;k<12;k++){
   const ratio=(lo+hi)/2,candidate=solve(spec.boxes,desired,ratio);
   if(candidate){lo=ratio;best=candidate}else hi=ratio
  }
  if(best)best.condensed=true;
  return best
 }
 function fit(boxes){
  let a=solve(boxes,desired);if(a)return a;
  let lo=.01,hi=desired;
  for(let k=0;k<12;k++){
   const mid=(lo+hi)*.5,trial=solve(boxes,mid);
   if(!trial)hi=mid;else{lo=mid;a=trial}
  }
  return a
 }
 let answer=fit(spec.boxes);
 const target=s.explicitPoint13?desired:Math.min(desired,9.2);
 if(!answer||answer.pt<target){
  // More paper before any more reduction of the body.
  for(const boxes of [[[.058,.304,.884,.634]],[[.054,.116,.431,.823],[.515,.116,.431,.823]],[[.052,.056,.896,.887]]]){
   let trial=fit(boxes);
   if(trial&&(!answer||trial.pt>answer.pt))answer={...trial,expanded:true};
   if(answer?.pt>=target)break
  }
 }
 return answer
}
// Match the extracted story to source lines in reading order. PDF object
// order is unreliable on facing pages, tables of contents and marginalia.
const storyAnchors=new WeakMap();
function sourceRuns(story){
 if(storyAnchors.has(story.paragraphs))return storyAnchors.get(story.paragraphs);
 const key=s=>s.replace(/[\s\u00ad‐-]+/gu,'');
 const candidates=new Map(),source=[];
 for(const l of story.lines||[]){
  const name=key(l.text||'');
  if(!name||!l.h||!l.w||l.h>l.w*2&&name.length>2)continue;
  const row={...l,name};
  if(!candidates.has(name[0]))candidates.set(name[0],[]);
  candidates.get(name[0]).push(row);source.push(row)
 }
 for(const list of candidates.values())list.sort((a,b)=>b.name.length-a.name.length);
 const result=story.paragraphs.map(p=>{
  const name=key(p.text),rows=[];
  let start=0;
  while(start<name.length){
   const next=candidates.get(name[start])?.find(a=>!a.used&&name.startsWith(a.name,start));
   if(!next)break;
   next.used=true;start+=next.name.length;
   rows.push({...next,end:start/name.length})
  }
  return start===name.length?rows:[]
 });
 const matched={result,source};
 storyAnchors.set(story.paragraphs,matched);
 return matched
}
const interpolateReading=(a,b,t)=>a+(b-a)*t;

// Place each line on the interpolated baseline. As columns pass one another,
// settle lines vertically where their horizontal extents actually intersect.
function clearReadingRows(rows,W,H){
 const ordered=rows.slice().sort((a,b)=>a.y-b.y||a.x-b.x);
 let bottom=0;
 for(let i=0;i<ordered.length;i++){
  const a=ordered[i];
  a.y=Math.max(a.y,a.size*.89);
  let y=a.y;
  for(let j=i-1;j>=0&&j>=i-160;j--){
   const b=ordered[j];
   if(a.x<b.x+b.w+.45&&a.x+a.w+.45>b.x)y=Math.max(y,b.y+b.size*.25+a.size*.83)
  }
  a.y=y;bottom=Math.max(bottom,y+a.size*.26)
 }
 const scale=Math.min(1,(H*.995)/bottom);
 for(const r of rows){
  r.size*=scale;r.y*=scale;
  r.w=Math.min(W,r.w,measureRun(r.text,lookupFace(r.font))*r.size);
  r.x=clamp(r.x,0,W-r.w)
 }
}

function movingStory(story,plan,t,W,H,side,sourceBox=[0,0,W,H]){
 if(!plan||t===1)return plan;
 const final=plan.frames.flatMap((f,column)=>f.rows.map(r=>({...r,column})));
 const frames=[],rows=[],lerp=(a,b)=>interpolateReading(a,b,t);
 if(t>1){
  // Push the existing lines towards the outer edge in a travelling wave.
  // Keep their order, common size and placements inside their own leaf.
  for(const row of final){
   const drift=(t-1)*(.026+.024*Math.sin(15*row.y/H+row.q*.34)),scale=1-.052*(t-1);
   const x=scale*row.x+W*(side===1?drift:1-scale-drift);
   rows.push({...row,x,y:row.y+(H*.5-row.y)*.052*(t-1),size:row.size*scale,w:row.w*scale})
  }
 }else{
  const [ox,oy,sw,sh]=sourceBox;
  const {result,source}=sourceRuns(story),groups=story.paragraphs.map(()=>[]);
  for(const row of final)groups[row.q].push(row);
  const extents=source.reduce((r,l)=>[Math.min(r[0],l.x),Math.min(r[1],l.y),Math.max(r[2],l.x+l.w),Math.max(r[3],l.y+l.h)],[1,1,0,0]);
  const [left,top,right,base]=source.length?extents:[.07,.075,.93,.925];
  let total=0;
  for(let q=0;q<groups.length;q++){
   const target=groups[q],from=result[q];
   if(!target.length)continue;
   // A manual story or an ambiguous extraction has no reliable one-to-one
   // correspondence. Give it the bounds of the original reading area.
   if(!from.length){
    for(const r of target){
     const i=total++,x=lerp(ox+left*sw,r.x),y=lerp(oy+(top+(base-top)*(i+.79)/final.length)*sh,r.y);
     const w=lerp((right-left)*sw,r.w),size=lerp(Math.min((base-top)*sh/final.length*.85,r.size*1.3),r.size);
     rows.push({...r,x,y,w:Math.min(size*measureRun(r.text,lookupFace(r.font)),w),size})
    }
    continue
   }
   total+=target.length;
   const paragraph=story.paragraphs[q],text=paragraph.text.replace(/\u00ad/gu,'').trim().replace(/\s+/gu,' ');
   const words=storyWords(text,plan.glue),face=lookupFace(target[0].font);
   const weight=s=>s.replace(/[\s‐-]+/gu,'').length;
   let sum=0;
   const ends=words.map(s=>sum+=weight(s)||1);
   const length=sum;sum=0;
   const to=target.map(r=>({...r,end:(sum+=weight(r.text))/length}));
   const count=Math.max(1,Math.min(words.length,Math.round(lerp(from.length,to.length))));
   function position(lines,f){
    const u=clamp(f*lines.length-.5,0,lines.length-1),j=Math.floor(u),a=lines[j],b=lines[j+1]||a;
    const at=k=>interpolateReading(a[k],b[k],u-j);
    return {x:at('x'),y:at('y'),w:at('w'),size:at('size')}
   }
   function boundary(lines,f){
    const u=clamp(f*lines.length,0,lines.length),i=Math.floor(u);
    return interpolateReading(lines[i-1]?.end||0,lines[i]?.end||1,u-i)
   }
   const origin=from.map(a=>({...a,x:ox+a.x*sw,w:a.w*sw,y:oy+(a.y+a.h*.79)*sh,size:a.h*sh/1.07}));
   let previous=0;
   for(let j=0;j<count;j++){
    const f=(j+.5)/count,z=(j+1)/count,a=position(origin,f),b=position(to,f);
    const limit=lerp(boundary(origin,z),boundary(to,z))*length;
    let end=previous+1;
    while(end<words.length-(count-j-1)&&Math.abs(ends[end]-limit)<Math.abs(ends[end-1]-limit))end++;
    if(j===count-1)end=words.length;
    const value=words.slice(previous,end).join(' ');previous=end;
    const size=lerp(a.size,b.size),x=lerp(a.x,b.x),y=lerp(a.y,b.y);
    const distance=lerp(a.w,b.w),natural=measureRun(value,face)*size;
    const w=Math.min(W*.998,Math.max(distance,natural*(.85+.15*t)),natural);
    rows.push({x:clamp(x,0,W-w),y,size,w,font:face.id,text:value,q,column:to[Math.floor(f*to.length)].column})
   }
  }
  clearReadingRows(rows,W,H)
 }
 for(const row of rows)frames.push({x:row.x,y:row.y-row.size*.84,w:row.w,h:row.size*1.1,used:row.size*1.1,rows:[row]});
 // Quote the body size, excluding display text and the smaller note faces.
 const sizes=rows.filter(r=>!story.paragraphs[r.q].heading&&!story.paragraphs[r.q].note).map(r=>r.size).sort((a,b)=>a-b);
 return {...plan,frames,pt:t>1?plan.pt*(1-.052*(t-1)):sizes[Math.floor(sizes.length/2)]||plan.pt}
}

function placeStories(buf,u,g,W,H){
 if(buf.skipStories)return;
 const {w:ptW,h:ptH}=dimensions(u),split=u.s.size&&u.right?0.5:gutter(u);
 buf.readReport=[];
 if(!readingOn(u.s)&&!spreadParts(u)?.some(c=>sideVisible(u,c)&&readingOn(c.s)))return;
 const stories=getStories(buf.input,u);
 const sourceSize=baseSize(u);
 const [ox,oy,sw,sh]=containBox(sourceSize.w,sourceSize.h,ptW,ptH,u.s.fit==='stretch'?'stretch':'contain');
 const layouts=stories.map((story,i)=>{
  const side=stories.length===2?i:null,override=sideVisible(u,spreadParts(u)?.[i]);
  const s=override?spreadParts(u)[i].s:u.s;
  const x=i?split:0,w=side==null?1:i?1-split:split;
  const level=typeof stageAmount==='function'?stageAmount(s):clamp((s.power??100)/100,0,2);
  const style=typeof stageReadState==='function'?stageReadState(s):s;
  const spec=bodyArea(style,override?null:side),width=w*ptW;
  const bodyOnly=story.custom&&story.paragraphs.every(p=>!p.heading&&!p.note);
  const explicit=bodyOnly?pagePoint(u,i):null;
  const plan=(!keepSource(s)||story.custom)&&story.paragraphs.length&&level>0&&readingOn(s)?flowLayout(story.paragraphs,{...s,bodyPt:explicit??s.bodyPt,explicitPoint13:!!explicit,lockedLines:u.lockBook?.widows},spec,width,ptH):null;
  const cut=side==null?1:gutter(u);
  const sourceBox=[ox+(i?cut*sw:0)-x*ptW,oy,sw*(i?1-cut:cut),sh];
  return {spec,plan,w,x,override,side,s,level,sourceBox,explicit}
 });
 const sync=!layouts.some(l=>l.explicit)&&u.s.syncSize!==false&&layouts.length===2&&layouts.every(l=>l.plan&&!l.override&&l.plan.pt>=8);
 if(sync){
  const common=Math.min(...layouts.map(l=>l.plan.pt));
  for(let i=0;i<2;i++){
   const layout=layouts[i];
   if(layout.plan.pt<=common)continue;
   const solution=flowLayout(stories[i].paragraphs,{...u.s,bodyPt:common,lockedLines:u.lockBook?.widows},layout.spec,layout.w*ptW,ptH);
   if(solution)layout.plan=solution
  }
 }
 for(const [i,l] of layouts.entries())l.plan=movingStory(stories[i],l.plan,l.level,l.w*ptW,ptH,l.side,l.sourceBox);
 if(sync&&layouts[0].level<1){
  // Start at the exact PDF sizes, then bring differing columns to a common
  // body size as they move. Only shrink, keeping all solved lines separated.
  const common=Math.min(...layouts.map(l=>l.plan.pt));
  for(const {plan,level} of layouts){
   const factor=interpolateReading(1,common/plan.pt,clamp(level*3));
   if(factor===1)continue;
   for(const f of plan.frames)for(const r of f.rows){r.size*=factor;r.w*=factor}
   plan.pt*=factor
  }
 }
 buf.pointReport13=uniformStories(u,stories,layouts);
 storyLeading17(u,stories,layouts,ptH,buf.pointReport13);
 if(hasMoves15(u))for(const [j,layout] of layouts.entries()){
  for(const f of layout.plan?.frames||[])for(const row of f.rows){
   const p=stories[j].paragraphs[row.q],role=p?.heading?'head':p?.note?'note':'body';
   const [x,y]=groupDelta15(u,j,{role});
   row.x+=pts(x);row.y+=pts(y)
  }
 }
 if(typeof hasEdgeFit20==='function'&&hasEdgeFit20(u)){
  buf.edgeReport20??=edgeReport20();
  edgeStories20(u,layouts,ptW,ptH,buf.edgeReport20);
  for(const [j,l] of layouts.entries())if(l.plan&&edgeFit20(u,j))buf.pointReport13[j].overflow=false
 }
 // Sample the actual artwork to catch intrusions caused by an extreme type
 // setting, a photo, a mix or a custom page ratio without whitening clean grain.
 const z=Math.min(1,1080/Math.max(W,H)),test=canvas(W*z,H*z),probe=test.getContext('2d');
 probe.drawImage(g.canvas,0,0,test.width,test.height);
 const pixels=probe.getImageData(0,0,test.width,test.height).data;
 function needsPaper(x,y,w,h,color){
  const rgb=Number.parseInt(color.slice(1),16),r=rgb>>>16,q=rgb>>8&255,b=rgb&255;
  const l=Math.max(0,Math.floor(x*test.width/ptW)),right=Math.min(test.width,Math.ceil((x+w)*test.width/ptW));
  const top=Math.max(0,Math.floor(y*test.height/ptH)),end=Math.min(test.height,Math.ceil((y+h)*test.height/ptH));
  for(let cy=top;cy<end;cy++)for(let cx=l;cx<right;cx++){
   const j=4*(cy*test.width+cx);
   if(Math.abs(pixels[j]-r)+Math.abs(pixels[j+1]-q)+Math.abs(pixels[j+2]-b)>129)return true
  }
  return false
 }
 // At intermediate positions the type may cross both light and dark ink.
 // Adapt each line to its local plate without laying a block over the art.
 function crossingInk(row,x,y,w,h,ink){
  const cols=clamp(Math.ceil(2*w/h),2,80);
  let sum=0,lo=255,hi=0;
  for(let i=0;i<cols;i++)for(let j=0;j<5;j++){
   const cx=clamp(Math.floor((x+w*(i+.5)/cols)*test.width/ptW),0,test.width-1);
   const cy=clamp(Math.floor((y+h*(j+.5)/5)*test.height/ptH),0,test.height-1);
   const p=4*(cy*test.width+cx),l=pixels[p]*.213+pixels[p+1]*.715+pixels[p+2]*.072;
   lo=Math.min(l,lo);hi=Math.max(l,hi);sum+=l
  }
  const light=sum>=cols*5*140,rgb=parseInt(ink.slice(1),16);
  const tone=(rgb>>>16)*.213+(rgb>>8&255)*.715+(rgb&255)*.072;
  row.ink=light?(tone<95?ink:'#141419'):(tone>190?ink:'#fffefa');
  if(!u.s.noPaperBands&&(light?lo<110:hi>180)){
   g.strokeStyle=light?'#fffefa':'#141419';g.lineJoin='round';g.lineWidth=row.size*.19;
   g.font=fontCSS(lookupFace(row.font),row.size);
   g.strokeText(row.text,x+(w-row.w)*.5,row.y,row.w)
  }
 }
 for(let i=0;i<stories.length;i++){
  const part=stories[i],{spec,w,x,override,side,s,level,plan}=layouts[i];
  if(!readingOn(s)||level<=0||keepSource(s)&&!part.custom)continue;
  const paragraphs=part.paragraphs,report={side,override,areas:[],words:0};
  buf.readReport.push(report);
  if(!paragraphs.length){report.empty=true;continue}
  if(!plan){report.error=true;continue}
  report.font=faceFor(s.bodyFamily,s.bodyWeight).id;report.pt=plan.pt;report.expanded=!!plan.expanded;
  report.words=paragraphs.reduce((sum,p)=>sum+p.text.trim().split(/\s+/gu).length,0);
  const hx=W/ptW,hy=H/ptH;g.save();
  g.setTransform(hx,0,0,hy,0,0);g.globalCompositeOperation='source-over';g.globalAlpha=1;
  g.textAlign='left';g.textBaseline='alphabetic';
  // Draw all backing papers before typesetting. No grain, strip displacement,
  // accidental cut or second plate can overwrite a reading line.
  g.fillStyle=spec.paper;
  for(const f of plan.frames){
   let pad=Math.min(9,plan.pt*.57,ptW*w*.02);
   const xx=x*ptW+f.x-pad,yy=f.y-pad,ww=f.w+2*pad,hh=f.used+2*pad;
   // Knock out the contours of the lines only where other ink crosses them.
   for(const row of f.rows){
    const edge=Math.min(pad,row.size*.29),rect=[x*ptW+row.x-edge,row.y-row.size*1.02,row.w+2*edge,row.size*1.38];
    if(needsPaper(...rect,spec.paper)){
     crossingInk(row,...rect,spec.ink)
    }
   }
   report.areas.push({x:xx/ptW,y:yy/ptH,w:ww/ptW,h:hh/ptH})
  }
  for(const f of plan.frames)for(const row of f.rows){
   const x0=x*ptW+row.x,color=s.inkBody||row.ink||spec.ink;
   if(buf.vector&&buf.vector.accepts(row.text,row.font)){
    buf.vector.push({font:row.font,text:row.text,x:x0/ptW,y:row.y/ptH,w:row.w/ptW,size:row.size/ptH,color})
   }else{
    g.fillStyle=color;
    g.font=fontCSS(lookupFace(row.font),row.size);
    g.fillText(row.text,x0,row.y,row.pointSized13?row.w:Math.min(f.w,row.w+.15))
   }
  }
  g.restore()
 }
 test.width=test.height=1
}

