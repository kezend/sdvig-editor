// Do not insert NBSP characters into the user's copy. A bound expression
// is one line-breaking unit, so editing, search and PDF copy keep spaces.
const glueDash=w=>/^[—–―]$/u.test(w);
const glueLead=(()=>{
 const small=new Set(('в во на по с со у к ко от ото за над надо под подо перед передо пред до без безо из изо из-за из-под об о обо при для '+
  'про по-за по-над сквозь через чрез между меж вдоль кроме близ ради среди вне мимо после около вокруг против '+
  'а и но не ни или да как the to of a an').split(' '));
 return raw=>{
  const word=raw.replace(/^[«„“"‘‹([{]+/u,'').replace(/[‐‑]/gu,'-');
  // Pronouns, conjunctions and other one- or two-letter words share
  // their following word. Preserve initials and normal punctuation.
  return small.has(word.toLowerCase())||/^(?:[A-ZА-ЯЁ]\.){1,3}$/u.test(word)||
   /^[\p{L}]{1,2}[,:;]?$/u.test(word.normalize('NFC'))||glueDash(word)
 }
})();
function glueWords(words,enabled){
 if(enabled===false||words.length<2)return words;
 const result=[];
 let before='';
 for(const word of words){
  // Bind a spaced dash on both sides; an opening dialogue dash only
  // belongs to the sentence following it. Ranges and URLs are untouched.
  if(glueDash(word)&&!before&&result.length)before=result.pop()+' ';
  if(glueLead(word)){before+=word+' ';continue}
  result.push(before+word);before=''
 }
 // A lone preposition at paragraph end has no next word. Preserve it.
 if(before){
  const tail=before.slice(0,-1);
  if(result.length)result[result.length-1]+=' '+tail;
  else result.push(tail)
 }
 return result
}

// Existing PDF rows and single-line overrides can be tied without reflowing
// a neighbouring paragraph. Move only the hanging tail. Keep row identity,
// baseline, font and colour. Never cross a hard paragraph/column boundary.
function glueRowText(values){
 const out=values.slice();
 for(let i=0;i+1<out.length;i++){
  const text=out[i],next=out[i+1];
  if(!text||!next||!next.trim())continue;
  const words=Array.from(text.trimEnd().matchAll(/[^\t \u2002\u2003\u2009]+/gu));
  if(!words.length)continue;
  let n=words.length;
  while(n&&glueLead(words[n-1][0]))n--;
  const dashNext=/^[—–―](?:\s|$)/u.test(next.trimStart());
  if(n===words.length&&!dashNext)continue;
  if(n>0&&(dashNext||glueDash(words[n]?.[0]))){
   // A whole-line transfer would erase an existing short row. Leave
   // that explicit break in place for the preflight warning instead.
   let at=n-1;
   while(at&&glueLead(words[at-1][0]))at--;
   if(at>0)n=at
  }
  if(n===words.length)continue;
  const start=words[n].index;
  out[i]=text.slice(0,start).trimEnd();
  out[i+1]=text.slice(start).trimEnd()+' '+next.trimStart()
 }
 return out
}
function glueChangedLines(rows,page,s,role){
 if(s?.glue===false||rows.length<2)return [];
 const text=glueRowText(rows.map(q=>q.text)),changes=[];
 const right=Math.max(...rows.map(q=>q.x+q.w));
 for(const [i,value] of text.entries()){
  const q=rows[i];
  if(q.text===value)continue;
  const run=liveRun({...q,role:q.role||role},s,page,q.role||role);
  const measure=copyMeasure(run.font,run.weight,run.tracking);
  const em=run.px*page.h/page.w,ratio=measure(value)/Math.max(.00001,measure(run.text));
  const left=run.frameX??run.x;
  const space=run.frameW??Math.max(run.w,Math.min(right-left,run.w*1.25));
  const w=Math.max(0,Math.min(space,run.w*ratio));
  const justify=run.justify&&value.includes(' ');
  const width=justify?space:w;
  const x=left+(space-width)*(run.align==='right'?1:run.align==='center'?.5:0);
  const sx=justify?run.sx:width/Math.max(.00001,em*measure(value));
  changes.push([i,{...run,text:value,x,w:width,sx,justify,glueMoved:true}])
 }
 return changes
}

function glueSourceRows(input,blocks,page,s){
 if(s.glue!==true||input.lines.length<2)return input;
 const index=new Map(),erase=[],paint=[],lines=input.lines.slice();
 lines.forEach((q,i)=>{
  if(q.blockId==null)return;
  if(!index.has(q.blockId))index.set(q.blockId,[]);
  index.get(q.blockId).push(i)
 });
 for(const block of blocks){
  const ids=index.get(block.rows[0]);
  if(!ids||ids.length<2||block.role==='folio')continue;
  const rows=ids.map(i=>lines[i]);
  if(rows.some(q=>q.angle||q.sourceAngle||!q.w||!q.h))continue;
  const edits=glueChangedLines(rows,page,s,block.role);
  for(const [i,q] of edits){
   erase.push(ids[i]);paint.push(q);lines[ids[i]]=q
  }
 }
 if(!erase.length)return input;
 return {...input,lines,canvas:drawBlockEdits(input,[{erase,paint}])}
}
