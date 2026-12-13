// Compose the same source paragraph at every zoom and export resolution.
// Paragraph defs (selector) survive line reflow. A pair edit is tied to an
// actual line and its wording rather than an arbitrary ordinal in the PDF.
function proStyle(raw={}){
 const num=(k,a,b,f)=>Number.isFinite(raw[k])?clamp(raw[k],a,b):f;
 const font=k=>families.includes(raw[k])?raw[k]:'';
 const axes={};for(const [k,v] of Object.entries(raw.axes||{}))if(/^[ -~]{4}$/.test(k)&&Number.isFinite(v))axes[k]=v;
 return {font:font('font'),sourceFont:font('sourceFont'),axes,weight:num('weight',0,1000,0),pt:num('pt',0,640,0),
  ink:/^#[0-9a-f]{6}$/i.test(raw.ink)?raw.ink:'',width:num('width',15,320,100),height:num('height',15,320,100),
  leading:num('leading',0,360,0),track:num('track',-40,150,0),grid:num('grid',0,120,0),
  optical:num('optical',0,160,0),indent:num('indent',-120,120,0),hyphen:!!raw.hyphen,caption:!!raw.caption,
  align:['left','right','center','justify'].includes(raw.align)?raw.align:''}
}
// Rules carry a stable reference AND their last applied values. A historical
// version, a locked spread and a variant therefore remain self-contained.
function validStyleId11(id){return typeof id==='string'&&/^st[a-z0-9]{1,58}$/i.test(id)}
function newStyleId11(){return 'st'+Date.now().toString(36)+Math.random().toString(36).slice(2,11)}
function readTypeShelf(raw){
 const seen=new Set();
 function id(x){
  const value=validStyleId11(x)&&!seen.has(x)?x:newStyleId11();
  seen.add(value);return value
 }
 return !Array.isArray(raw)?[]:raw.filter(t=>t&&typeof t.name==='string'&&t.style).slice(-96).map(t=>({
  id:id(t.id),name:t.name.slice(0,72),mode:t.mode==='char'?'char':'para',style:proStyle(t.style)}))
}
function readProType(a){
 if(!a||typeof a!=='object')return null;
 const rules=[],pairs={};
 for(const t of Array.isArray(a.rules)?a.rules.slice(-256):[]){
  if(!t||!t.style)continue;
  const keys=Array.isArray(t.keys)?t.keys.filter(k=>typeof k==='string').map(k=>k.slice(0,200)):null;
  const role=['all','body','head','note','accent','keys'].includes(t.role)?t.role:'keys';
  if(role==='keys'&&!keys?.length)continue;
  rules.push({role,keys,style:proStyle(t.style),
   ...(Number.isSafeInteger(t.direct14)&&t.direct14>0&&t.direct14<1e12?{direct14:t.direct14}:{}),...(validStyleId11(t.styleId)?{styleId:t.styleId}:t.detached?{detached:true}:{}),word:typeof t.word==='string'?t.word.slice(0,140):''})
 }
 for(const [k,v] of Object.entries(a.pairs||{})){
  if(!v?.text||typeof v.text!=='string'||k.length>200||!k.includes('@')&&!k.includes('#'))continue;
  const gaps={};
  for(const [j,n] of Object.entries(v.gaps||{}))if(+j>0&&+j<v.text.length&&Number.isFinite(n))gaps[+j]=clamp(n,-1000,4000);
  if(Object.keys(gaps).length)pairs[k]={text:v.text,gaps}
 }
 return rules.length||Object.keys(pairs).length?{rules,pairs}:null
}
const proKey=q=>(q.uid||'').replace(/(@text\.\d+)\.\d+$/u,'$1');
const proMember=(q,t)=>t.role==='keys'?t.keys?.includes(proKey(q)):t.role==='all'||(t.role==='body'?(!q.role||q.role==='body'||q.role==='text'):t.role===q.role);
// A local difference is determined against the previous master. Updating
// a named style does not overwrite distinct values set on a paragraph.
function styleDiff11(applied,master){
 const out={};
 for(const k of Object.keys(proStyle())){
  if(k==='font'&&applied.sourceFont&&applied.sourceFont===master.sourceFont)continue;
  if(JSON.stringify(applied[k])!==JSON.stringify(master[k]))out[k]=applied[k]
 }
 if('sourceFont' in out||'axes' in out){
  // A variable instance is one font resource, not a mix of unrelated axes.
  for(const k of ['font','sourceFont','axes','weight'])out[k]=applied[k]
 }
 return out
}
function styleNodes11(u){return [u,...(u.prev||u.halves||[])]}
function linkedUsage11(id,book=units){
 const active=[],locked=[];let links=0;
 for(const [i,u] of book.entries()){
  let n=0;
  for(const leaf of styleNodes11(u))for(const t of leaf.proType?.rules||[]){
   if(t.styleId===id)n+=t.keys?.length||1
  }
  if(n){(isUnitLocked(u)?locked:active).push(i);links+=n}
 }
 return {active,locked,links}
}
function rebaseStyle11(u,master,next){
 if(!master||isUnitLocked(u))return;
 for(const node of styleNodes11(u)){
  const p=node.proType;
  if(!p?.rules.some(r=>r.styleId===master.id))continue;
  node.proType={...p,rules:p.rules.map(t=>{
   if(t.styleId!==master.id)return t;
   const rule={...t,style:proStyle({...next,...styleDiff11(t.style,master.style)})};
   if(rule.direct14&&!simpleStyle14(rule.style))delete rule.direct14;
   return rule
  })}
 }
}
// Split a multi-paragraph selector when only part of it is reassigned.
// This keeps the remaining paragraphs connected and avoids stale links.
function proWithout11(list,rule){
 const keys=rule.role==='keys'?new Set(rule.keys):null;
 return list.flatMap(t=>{
  if(t.role!==rule.role||t.word!==rule.word)return [t];
  if(!keys)return [];
  const rest=t.keys.filter(k=>!keys.has(k));
  return rest.length?[{...t,keys:rest}]:[]
 })
}
function proSet(u,rule,remove=false){
 const a=u.proType||{rules:[],pairs:{}};
 // A spread-level assignment can replace an old role on either leaf.
 for(const child of u.prev||[]){
  if(!child.proType?.rules.length)continue;
  const next=readProType({rules:proWithout11(child.proType.rules,rule),pairs:child.proType.pairs});
  if(next)child.proType=next;else delete child.proType
 }
 const rows=proWithout11(a.rules,rule);
 if(!remove)rows.push(rule);
 const result=readProType({rules:rows,pairs:a.pairs});
 if(result){if(!rule.direct14)u.s.keep=true;u.proType=result}else delete u.proType
}
function proOwn(u,q){
 if(!u.prev)return u.proType;
 const leaf=u.prev.find(l=>l?.part&&q.uid?.startsWith(partKey(l.part)+'@'))||u.prev[q.side];
 const page=leaf?.proType;
 if(!page||!u.proType)return page||u.proType;
 return {rules:[...u.proType.rules,...page.rules],pairs:{...page.pairs,...u.proType.pairs}}
}
function proRule11(u,q,word=''){
 const rules=proOwn(u,q)?.rules||[];
 // A targeted paragraph is more specific than a blanket named style.
 // Preserve the old last-rule-wins policy for unlinked legacy recipes.
 const last=rules.findLast(t=>t.word===word&&proMember(q,t));
 if(!(last?.styleId||last?.detached)||last.role==='keys')return last;
 const specific=rules.findLast(t=>t.word===word&&t.role==='keys'&&proMember(q,t));
 return specific||last
}
function proEffective11(u,q,t){
 if(!(t?.styleId||t?.detached)||q.blockId==null)return t?.style;
 const leaf=u.prev?.find(a=>q.uid.startsWith(partKey(a.part)+'@'))||u;
 if(!leaf.textEdits?.length)return t.style;
 const edit=leaf.textEdits.find(e=>e.rows[0]===q.blockId);
 if(!edit)return t.style;
 const changes={...edit,...edit.lines?.[q.rowNo]},result={...t.style};
 // Editorial overrides have already been applied during line breaking.
 // Neutralise only the corresponding attributes in the finishing pass.
 for(const [k,key,neutral] of [['color','ink',''],['font','font',''],['size','pt',0],
  ['weight','weight',0],['tracking','track',0],['leading','leading',0],['align','align',''],
  ['indent','indent',0],['width','width',100]]){
  if(changes[k]!=null)result[key]=neutral
 }
 return result
}
function proMatch(u,q){
 if(q.type!=='text'||q.locked||q.bookFurniture||q.timelineAnchor||!q.uid||!q.text||!q.px)return null;
 const rule=proRule11(u,q);
 return rule?.direct14?null:proEffective11(u,q,rule)
}
function proHyphens(word){
 // Conservative syllable boundaries. Keep acronyms, digits, URLs and
 // compound names intact, and never leave a one-character fragment.
 const m=word.match(/^([«„“(]*)([А-Яа-яЁё]{6,})([».!?,;:…)”]*)$/u);
 if(!m||/^[А-ЯЁ]{2}/u.test(m[2]))return [];
 const t=m[2].toLowerCase(),vowels=/[ауоыиэяюёе]/u,places=[];
 let prev=-1;
 for(let i=0;i<t.length;i++)if(vowels.test(t[i])){
  if(prev>=0){
   const between=t.slice(prev+1,i);
   let j=prev+1;
   if(/^[йьъ]/u.test(between))j++;
   else if(between.length>1)j=i-1;
   if(/[ьъ]/u.test(t[j]))j++;
   if(j>=2&&j<=t.length-2&&!/[ьъй]/u.test(t[j]))places.push(j+m[1].length)
  }
  prev=i
 }
 return [...new Set(places)]
}
function proWrapped(rows,scale){
 if(rows.length<2||rows.some(r=>r.angle||r.manual||r.role==='accent'||r.gaps||r.proSplit))return null;
 const txt=joinBlockText(rows),tokens=takeWords(txt,true);
 let k=0;const output=[];
 for(const [i,r] of rows.entries()){
  const measure=copyMeasure(r.font,r.weight||400,r.tracking||0);
  const limit=Math.max(r.frameW||r.colW||0,r.w)/(r.px*(r.sx||1)*scale);
  if(i===rows.length-1){
   const last=tokens.slice(k).join(' ');
   if(!last||measure(last)>limit*1.08)return null;
   output.push(last);break
  }
  const line=breakWords(tokens,k,limit,measure);
  if(line.last)return null;
  let s=line.text;k=line.next;
  const next=tokens[k];
  if(next&&measure(s)<limit*.95){
   for(const j of proHyphens(next).reverse()){
    const t=s+' '+next.slice(0,j)+'-';
    if(measure(t)<=limit){s=t;tokens[k]=next.slice(j);break}
   }
  }
  output.push(s)
 }
 return output.length===rows.length&&output.some(q=>q.endsWith('-'))?output:null
}
function needsProLayout14(u){
 return styleNodes11(u).some(node=>node.proType&&(
  node.proType.rules.some(t=>!t.direct14)||Object.keys(node.proType.pairs).length))
}
function proScene(u,buf,scene){
 if(!scene||!needsProLayout14(u))return scene;
 const updated=new Map(),H=scene.h,W=scene.w;
 const items=scene.items.map(q=>{
  const s=proMatch(u,q);if(!s)return q;
  const font=s.font||q.font,weight=s.weight||q.weight||400,tracking=s.track+(q.tracking||0);
  const target=(s.pt||q.px*H)/H;
  const px=target*s.height/100;
  const old=copyMeasure(q.font,q.weight||400,q.tracking||0)(q.text);
  const width=copyMeasure(font,weight,tracking)(q.text);
  const w=q.w*(width/Math.max(old,.001))*(target/q.px)*s.width/100;
  const v={...q,px,w,font,weight,tracking,h:q.h*px/q.px,baseline:q.y+(q.baseline-q.y)*px/q.px,
   sx:w*W/Math.max(width*px*H,.001),color:s.ink||q.color,justify:s.align?s.align==='justify':q.justify,
   align:s.align||q.align,proApplied:true};
  updated.set(q.uid,v);return v
 });
 return {...scene,items}
}
function proFinish(u,buf,scene){
 if(!scene||!needsProLayout14(u))return scene;
 const W=scene.w,H=scene.h,byKey=new Map(),byUID=new Map(),split=scene.fold||.5;
 const objects=scene.items.map(q=>{
  if(q.locked||q.background||q.timelineAnchor||q.bookFurniture||!q.uid||!proOwn(u,q))return q;
  if(q.type!=='text'||!q.text)return q;
  const v={...q},key=proKey(q);
  if(!byKey.has(key))byKey.set(key,[]);
  byKey.get(key).push(v);byUID.set(q.uid,v);
  return v
 });
 const photos=objects.filter(q=>q.type==='image'&&q.uid&&!q.background&&!q.generated);
 const links=[],used=new Set();let hyphens=0;
 for(const unsorted of byKey.values()){
  const rows=unsorted.sort((a,b)=>(a.rowNo||0)-(b.rowNo||0));
  const first=rows[0],s=proMatch(u,first);
  if(!s)continue;
  const wrap=s.hyphen?proWrapped(rows,H/W):null;
  let last=null,lastY=0;
  for(const [i,q] of rows.entries()){
   const sy=q.px*H,oldY=q.y;
   const aligned=!q.angle&&q.role!=='accent';
   let width=q.w;
   if(wrap){
    q.text=wrap[i];q.proSplit=q.text.endsWith('-');
    if(q.proSplit)hyphens++;
    width=copyMeasure(q.font,q.weight,q.tracking||0)(q.text)*sy/W*(q.sx||1)
   }
   const x=q.frameX??q.colX??q.x,span=q.frameW??q.colW??q.w;
   if(aligned){
    if(s.align==='right')q.x=x+span-width;
    if(s.align==='center')q.x=x+(span-width)/2;
    if(s.align==='justify'&&i<rows.length-1&&q.text.includes(' ')){width=span;q.justify=true}
    if(!i&&s.indent)q.x+=pts(s.indent)/W;
    if(s.optical){
     if(/^[«„““(‹"’—–…]/u.test(q.text))q.x-=sy/W*s.optical*.005;
     if(/[»”’.,;:!?…)]$/u.test(q.text)&&(q.justify||q.align==='right'))width+=sy/W*s.optical*.003
    }
    let b=q.baseline;
    if(last&&last.frameNo===q.frameNo&&oldY>lastY&&oldY-lastY<q.px*4&&s.leading)b=last.baseline+s.leading/100*q.px;
    if(s.grid){
     const grid=s.grid/H;
     b=Math.round(b/grid)*grid;
     if(last&&last.frameNo===q.frameNo&&oldY>lastY)b=Math.max(b,last.baseline+grid)
    }
    q.y+=b-q.baseline;q.baseline=b
   }
   q.w=width;last=q;lastY=oldY
  }
  if(first.role==='note'&&s.caption&&photos.length){
   const box=blockEnvelope(rows);
   const candidates=photos.filter(p=>!used.has(p)&&(!u.spread||((p.x+p.w/2>=split)===(box.x+box.w/2>=split))));
   function distance(p){return Math.abs(p.x+p.w/2-box.x-box.w/2)+Math.abs(p.y+p.h-box.y)}
   const photo=candidates.sort((a,b)=>distance(a)-distance(b))[0];
   if(photo){
    used.add(photo);
    const start=photo.y+photo.h+pts(1.6)/H;
    const Y=start+box.h<.99?start:Math.max(.005,photo.y-box.h-pts(1.6)/H);
    const k=Math.min(1,photo.w/box.w);
    for(const q of rows){q.x=photo.x+(q.x-box.x)*k;q.w*=k;q.sx=(q.sx||1)*k;q.y+=Y-box.y;q.baseline+=Y-box.y}
    links.push({photo:photo.uid,caption:first.uid})
   }
  }
 }
 function styleRuns(q){
  if(!byUID.has(q.uid))return [q];
  const opts=proOwn(u,q),pair=opts.pairs?.[q.uid];
  if(pair?.text===q.text){
   const dx=Object.entries(pair.gaps).reduce((n,[i,v])=>n+v-(q.gaps?.[i]||0),0);
   q.w=Math.max(.0005,q.w+dx/1000*q.px*H/W*(q.sx||1));
   q.gaps={...q.gaps,...pair.gaps};q.justify=false
  }
  if(q.angle)return [q];
  const runs=opts.rules.filter(t=>t.word&&proMember(q,t)&&q.text.includes(t.word));
  if(!runs.length)return [q];
  const pieces=[];let x=q.x,i=0;
  while(i<q.text.length){
   let next=q.text.length,rule;
   for(const t of runs){
    const n=q.text.indexOf(t.word,i);
    if(n>=0&&n<=next){next=n;rule=t}
   }
   const s=next===i?proEffective11(u,q,proRule11(u,q,rule.word)):null,end=s?i+rule.word.length:next;
   const text=q.text.slice(i,end);
   const font=s?.font||q.font,weight=s?.weight||q.weight||400,px=s?(s.pt/H||q.px)*s.height/100:q.px;
   const tracking=(q.tracking||0)+(s?.track||0);
   const sx=(q.sx||1)*(s?s.width/s.height:1);
   const w=copyMeasure(font,weight,tracking)(text)*sx*px*H/W;
   pieces.push({...q,text,font,weight,tracking,sx,x,w,px,justify:false,h:q.h*px/q.px,
    y:q.baseline-.82*px,color:s?.ink||q.color,gaps:null,proPiece:true});
   i=end;x+=w
  }
  return pieces
 }
 const items=objects.flatMap(styleRuns);
 const base=baseSize(u),[dx,dy,w,h]=containBox(base.w,base.h,W,H,u.s.fit==='cover'?'contain':u.s.fit);
 const stock=(scene.stock||[]).map(q=>{
  const p=byUID.get(q.uid);
  return p?livePlace(p,-dx/w,-dy/h,W/w,H/h):q
 });
 return {...scene,items,stock,proReport:{links,hyphens}}
}


// Keep paragraph styles on the same shelf as the advanced type editor. An
// inspector assignment runs after the composition, exactly like a point edit.
// Thus a later page command only overrides the size, never the rest of a style.
function simpleStyle14(style){
 return !style.hyphen&&!style.caption&&!style.optical&&!style.grid&&!style.indent&&style.height===100
}
function hasDirect14(u){
 return styleNodes11(u).some(node=>node.proType?.rules.some(t=>t.direct14))
}
function directRows14(u,list){
 if(!hasDirect14(u))return;
 const groups=new Map(),result=new Map();
 for(const q of list){
  if(q.type!=='text'||!q.uid||q.detached||!pointEligible13(u,q))continue;
  const t=proRule11(u,q);
  if(!t?.direct14)continue;
  const k=[proKey(q),q.frameNo??'',q.side??''].join('/');
  if(!groups.has(k))groups.set(k,{style:t.style,order:t.direct14,rows:[]});
  groups.get(k).rows.push(q)
 }
 for(const {rows,style,order} of groups.values()){
  rows.sort((a,b)=>(a.rowNo||0)-(b.rowNo||0));
  let first,idx=0,previous;
  for(const [i,q] of rows.entries()){
   if(!previous||q.angle||previous.angle||q.baseline<previous.baseline||
     q.baseline===previous.baseline&&q.uid!==previous.uid){first=q;idx=0}
   else if(q.uid!==previous.uid)idx++;
   result.set(q,{style,order,first,idx,last:i===rows.length-1});
   previous=q
  }
 }
 return result
}
function styledRun14(q,{style:s,first,idx,last},px,aspect){
 const font=s.font||q.font,weight=s.weight||q.weight||400,tracking=s.track;
 const gap=Object.values(q.gaps||{}).reduce((n,v)=>n+v/1000,0);
 const sx=s.width/100,measure=copyMeasure(font,weight,tracking);
 const advance=Math.max(.00001,(measure(q.text)+gap)*px*sx/aspect);
 const align=s.align||q.align||'left',anchor=a=>a==='right'?1:a==='center'?.5:0;
 const span=q.frameW??q.colW??q.w;
 const justify=align==='justify'&&!last&&q.text.includes(' ')&&span>advance;
 const w=justify?span:advance;
 // Establish the alignment point in the destination, never in the source.
 const move=align!==(q.align||'left')&&!q.angle;
 const shift=move?(q.frameX??q.colX??q.x)-q.x+(span-w)*anchor(align):(q.w-w)*anchor(align);
 const theta=(q.angle||0)*Math.PI/180;
 const baseline=(s.leading?first.baseline+idx*px*s.leading/100:q.baseline)+shift*Math.sin(theta)*aspect;
 return {...q,font,weight,bold:weight>=600,tracking,align,justify,color:s.ink||q.color,customInk:!!s.ink||q.customInk,
  px,fontSize:px,sx,w,h:1.06*px,baseline,y:baseline-.82*px,x:q.x+shift*Math.cos(theta),
  printLeading:s.leading||q.printLeading,pointSized13:true}
}
