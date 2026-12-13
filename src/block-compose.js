// Paragraphs have stable source line ids. The line array below is the result
// of typesetting, never a collection of independently scaled PDF crops.
const copyMeasure=(()=>{
 let ctx;
 const memo=new Map();
 return (font,weight,tracking=0)=>{
  ctx??=canvas(8,8).getContext('2d');
  const face=faceFor(font||'Onest',weight||400),key=face.id+'#'+tracking;
  if(!memo.has(key)){
   if(memo.size>70)memo.clear();
   memo.set(key,new Map())
  }
  const measures=memo.get(key);
  return text=>{
   if(measures.has(text))return measures.get(text);
   if(measures.size>6500)measures.clear();
   ctx.font=fontCSS(face,100);
   if('letterSpacing'in ctx)ctx.letterSpacing=tracking+'px';
   let size=ctx.measureText(text).width;
   if(!('letterSpacing'in ctx))size+=tracking*[...text].length;
   const value=Math.max(0,size)/100;
   measures.set(text,value);return value
  }
 }
})();
function normalizedEditor(edit){
 if(!edit||!Array.isArray(edit.rows)||edit.rows.length<1||!edit.rows.every(k=>Number.isInteger(k)&&k>=0&&k<1e6))return;
 function params(e){
  const v={};
  if(typeof e.text==='string')v.text=e.text;
  if(typeof e.sourceText==='string')v.sourceText=e.sourceText;
  for(const [key,a,b] of [['size',1,640],['leading',50,360],['weight',100,900],['tracking',-18,130],['width',.01,1],['dx',-1,1],['dy',-1,1],['indent',0,.6]])if(Number.isFinite(e[key]))v[key]=clamp(e[key],a,b);
  if(families.includes(e.font))v.font=e.font;
  if(/^#[0-9a-f]{6}$/i.test(e.color))v.color=e.color;
  if(['left','center','right','justify'].includes(e.align))v.align=e.align;
  return v
 }
 const result={rows:[...new Set(edit.rows)],...params(edit)};
 if(['head','body','note'].includes(edit.role))result.role=edit.role;
 if(edit.heading===true)result.heading=true;
 if(typeof edit.lineCopy==='string')result.lineCopy=edit.lineCopy;
 if(edit.lines&&typeof edit.lines==='object')result.lines=Object.fromEntries(Object.entries(edit.lines).filter(([k,v])=>v&&/^\d{1,6}$/.test(k)).map(([k,v])=>[k,params(v)]));
 return result
}
function blockEnvelope(rows){
 const x=Math.min(...rows.map(r=>r.x)),y=Math.min(...rows.map(r=>r.y));
 return {x,y,w:Math.max(...rows.map(r=>r.x+r.w))-x,h:Math.max(...rows.map(r=>r.y+r.h))-y}
}
function textMetrics(lines,role,page,s={}){
 const first=lines[0],head=role==='head',frame=blockEnvelope(lines);
 const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)];
 const size=median(lines.map(q=>q.px||q.h/1.07))*page.h;
 const steps=lines.slice(1).map((q,i)=>(q.y-lines[i].y)*page.h/size*100).filter(n=>n>=49.999&&n<270);
 const pt=n=>Math.round(n*10)/10;
 return {size:pt(size),leading:Math.round(first.printLeading|| (steps.length?median(steps):head?107:124)),weight:first.weight||(first.bold?700:head?600:400),font:families.includes(first.font)?first.font:(head?s.headFamily:s.bodyFamily)||'Onest',
  tracking:first.tracking??(head?s.headSpace||0:0),color:first.color||((head?s.inkHead:s.inkBody)||'#171719'),align:first.align||'left',indent:0,
  width:first.colW||first.frameW||frame.w,dx:0,dy:0}
}
function takeWords(text,enabled){
 const tokens=[];
 for(const [i,part] of text.replace(/\r\n?/g,'\n').split('\n').entries()){
  if(i)tokens.push('\n');
  tokens.push(...glueWords(part.match(/[^\t \u2002\u2003\u2009]+/gu)||[],enabled))
 }
 return tokens
}
function breakWords(tokens,idx,limit,measure){
 const start=idx;
 let last=false,w=0,words=[],space=measure(' ');
 while(idx<tokens.length){
  const word=tokens[idx];
  if(word==='\n'){idx++;last=true;break}
  const next=w+(words.length?space:0)+measure(word);
  if(words.length&&next>limit+.0001)break;
  w=next;words.push(word);idx++
 }
 if(idx===start&&idx<tokens.length)words.push(tokens[idx++]);
 return {text:words.join(' '),next:idx,last:last||idx===tokens.length,span:w}
}
function layoutTextLine(txt,s,page,x,y,width,last=true,measure){
 const weight=s.weight||400,font=s.font||'Onest',tracking=s.tracking||0;
 const em=s.size/page.h,ex=s.size/page.w;
 const adv=(measure||copyMeasure(font,weight,tracking))(txt)*ex;
 const sx=Math.min(1,width/Math.max(adv,.0000001));
 const w=adv*sx,align=s.align||'left',justify=align==='justify'&&!last&&txt.includes(' ')&&adv>.7*width;
 const start=x+(align==='right'?width-w:align==='center'?(width-w)/2:0);
 return {text:txt,x:start,y,w:justify?width:w,h:em*1.055,px:em,baseline:y+.82*em,sx,font,weight,tracking,color:s.color||'#171719',align,
  bold:weight>=600,fontSize:em,justify,frameX:x,frameW:width}
}
function blockRowIds(input,block){
 const found=[];
 input.lines.forEach((q,i)=>{if(q.blockId===block.rows[0])found.push(i)});
 return found.length?found:block.rows.filter(i=>input.lines[i])
}
function copyShape(c,i,n,sn,j,k){
 if(!c?.amount||!c.id)return [0,0];
 const [a,b]=window.lineRhythm(c.id,i,n,sn,j,k);
 const m=Math.min(c.amount/100,.7/Math.max(.001,a+b));
 return [a*m,b*m]
}
function blockPlan(input,block,edit,page,style,shape){
 const indices=blockRowIds(input,block),rows=indices.map(i=>input.lines[i]);
 if(!rows.length)return;
 const key=block.rows[0],frame=blockEnvelope(rows);
 const base=textMetrics(rows,block.role,page,style),s={...base,...edit};
 const overrides=edit.lines||{};
 const whole=Object.keys(edit).some(k=>!['rows','lines','lineCopy','role','heading'].includes(k));
 const output=[],erase=[],paint=[];
 const srcText=joinBlockText(rows);
 if(whole){
  const tokens=takeWords(edit.text??srcText,style?.glue),measure=copyMeasure(s.font,s.weight,s.tracking);
  const x=(rows[0].colX??rows[0].frameX??frame.x)+s.dx,y=frame.y+s.dy;
  let i=0,pos=0,sentence=0,inSentence=0;
  do{
   const [a,b]=copyShape(shape,i,Math.max(rows.length,i+1),sentence,inSentence,rows.length);
   const inset=a*s.width+(!i?s.indent*s.width:0);
   const available=Math.max(s.width*.12,s.width*(1-b)-inset);
   const part=breakWords(tokens,pos,available*page.w/s.size,measure);
   output.push(layoutTextLine(part.text,s,page,x+inset,y+i*s.leading*s.size/(100*page.h),available,part.last,measure));
   pos=part.next;i++;inSentence++;
   if(/[.!?…][»"]?(?:\s|$)/u.test(part.text)){sentence++;inSentence=0}
  }while(pos<tokens.length);
  erase.push(...indices)
 }else output.push(...rows.map(r=>({...r})));
 if(needsRejoin(edit,output)){
  const plan=blockPlan(input,block,{...edit,lines:{},text:edit.lineCopy},page,style,shape);
  for(const q of plan.output)q.rejoined=true;
  return plan
 }
 for(const [number,extra] of Object.entries(overrides)){
  const i=+number,prev=output[i];if(!prev)continue;
  const m={...s,...textMetrics([prev],block.role,page,style),...extra};
  const x=(prev.frameX??prev.x)+(extra.dx||0);
  const end=Math.max(rows[0].frameX!=null?rows[0].frameX+base.width:frame.x+frame.w,prev.x+prev.w);
  const width=extra.width??prev.frameW??Math.max(.01,end-x);
  const y=prev.y+(extra.dy||0);
  output[i]=layoutTextLine((extra.text??prev.text).replace(/\s*\n\s*/gu,' '),m,page,x,y,width);
  if(!whole)erase.push(indices[i])
 }
 const corrected=new Set();
 if(Object.values(overrides).some(p=>p?.text!=null)){
  for(const [i,line] of glueChangedLines(output,page,style,block.role)){
   output[i]=line;corrected.add(i);
   if(!whole&&!overrides[i])erase.push(indices[i])
  }
 }
 for(let i=0;i<output.length;i++){
  const q=output[i];q.blockId=key;q.rowNo=i;q.role=block.role;
  if(whole||overrides[i]||corrected.has(i))paint.push(q)
 }
 const rect=blockEnvelope(output);
 const exceeded=rect.y<-.0001||rect.x<-.0001||rect.x+rect.w>1.0001||rect.y+rect.h>1.0001;
 return {indices,erase,paint,output,rect,exceeded,whole,base}
}
function placeEditedBlocks(input,source,edits,page,s){
 if(!edits?.length)return input;
 const plans=[],skip=new Set(),entries=new Map();
 const roles=classifyLeaf(source);
 for(const edit of edits){
  if(edit.rows.some(i=>!source.lines[i]))continue;
  const block={rows:edit.rows,role:edit.role||roles[edit.rows[0]]};
  const shape=s.comps?.find(c=>c.rows.includes(edit.rows[0]));
  let plan=blockPlan(input,block,edit,page,s,shape);
  if(!plan)continue;
  if(edit.heading&&edit.text!=null&&!edit.size){
   const frame=blockEnvelope(plan.indices.map(k=>input.lines[k]));
   const trySize=size=>blockPlan(input,block,{...edit,size},page,s,shape);
   let lo=.1,hi=plan.base.size;
   if(plan.rect.h>frame.h+.0001){
    for(let step=0;step<11;step++){
     const mid=(lo+hi)*.5,trial=trySize(mid);
     if(trial.rect.h<=frame.h+.0001)lo=mid;else hi=mid
    }
    plan=trySize(lo)
   }
  }
  plans.push(plan);
  if(plan.whole){
   entries.set(plan.indices[0],plan.output);
   plan.indices.forEach(k=>skip.add(k))
  }else plan.indices.forEach((k,i)=>entries.set(k,[plan.output[i]]))
 }
 const lines=input.lines.flatMap((q,i)=>entries.get(i)||(skip.has(i)?[]:[{...q,blockId:q.blockId??source.lines[i]?.blockId}]));
 return {...input,canvas:drawBlockEdits(input,plans),lines}
}
function identifyRows(input,blocks){
 const lines=input.lines.slice();
 for(const b of blocks)b.rows.forEach((k,i)=>{if(lines[k])lines[k]={...lines[k],role:b.role,blockId:b.rows[0],rowNo:i}});
 return {...input,lines}
}

function needsRejoin(edit,lines){
 if(typeof edit.lineCopy!=='string')return false;
 return Object.entries(edit.lines||{}).some(([n,v])=>v.text!=null&&v.sourceText!=null&&v.sourceText!==lines[n]?.text)
}
// A local composition is set again within the original paragraph rectangle.
// Find the largest point size that leaves its neighbours undisturbed.
function fitComposition(input,comp,page,style={}){
 const source=blockRowIds(input,comp).map(i=>input.lines[i]);
 if(!source.length)return {};
 const frame=blockEnvelope(source),base=textMetrics(source,'body',page,style);
 const ref=window.presetFrames(comp.id,0,false,1,347);
 const t=clamp(comp.amount/100);
 const candidate={width:frame.w,leading:stageLerp(base.leading,ref.leading,t),align:t>.1?ref.align:base.align,
  indent:ref.indent*t};
 const block={rows:comp.rows,role:'body'};
 let hi=base.size*1.1,lo=0;
 for(let i=0;i<10;i++){
  const size=(hi+lo)/2;
  const plan=blockPlan(input,block,{...candidate,size},page,style,comp);
  if(plan.rect.h<=frame.h+.00005)lo=size;else hi=size
 }
 return {...candidate,size:Math.max(.1,Math.floor(lo*100)/100)}
}
