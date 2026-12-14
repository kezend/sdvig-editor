// Publication state lives outside the recipe. Masters and folios are drawn
// once at the final physical size. Source text is never used as a backdrop.
function pubID(){return 'pg'+Date.now().toString(36)+Math.random().toString(36).slice(2,10)}
function pubMaster(a={},id='base'){
 const text=(t,v='',n=144)=>typeof t==='string'?t.slice(0,n):v;
 const valid=t=>/^#[a-f0-9]{6}$/i.test(t);
 const number=(v,d,l,h)=>Number.isFinite(v)?clamp(v,l,h):d;
 return {id:/^[a-z0-9]+$/.test(a.id)?a.id:id,name:text(a.name,'Основной',50),font:families.includes(a.font)?a.font:'Onest',
  top:text(a.top),bottom:text(a.bottom),color:valid(a.color)?a.color:'#222225',rule:!!a.rule,
  size:number(a.size,10,5,60),inset:number(a.inset,11,2,80),slot:['outside','middle','inside'].includes(a.slot)?a.slot:'outside',
  atTop:!!a.atTop,bar:number(a.bar,0,0,40),accent:valid(a.accent)?a.accent:'#6046ee',folio:a.folio!==false,
  logo:/^img[a-z0-9]+$/.test(a.logo)?a.logo:'',logoSize:number(a.logoSize,14,3,85)}
}
// Standalone numbering can override a master without changing its rules,
// running heads or logo. Null keeps the original master/PDF behaviour.
function readFolioLayout(a){
 if(!a||typeof a!=='object')return null;
 const {slot,atTop,inset,size,color,font}=pubMaster(a);
 return {slot,atTop,inset,size,color,font,vertical:Number.isFinite(a.vertical)?clamp(a.vertical,2,80):inset,
  hidden:!!a.hidden,autoInk:a.autoInk!==false}
}
function pubPartsActive(u){
 return !!(typeof publication!=='undefined'&&(publication.folioLayout||u.lockBook?.faces?.some(f=>f.folioLayout)))
}
function withoutFolio(txt){
 return txt.replace(/\s*(?:[·|/–—]\s*)?\{номер\}/g,'').replace(/^\s*[·|/–—]\s*/,'').trim()
}
function readPublication(o){
 o=o&&typeof o==='object'?o:{};
 const templates=Array.isArray(o.templates)?o.templates.filter(t=>t&&typeof t==='object').slice(0,48).map((t,i)=>pubMaster(t,'master'+i)):[];
 if(!templates.length)templates.push(pubMaster(),pubMaster({id:'lines',name:'Колонтитулы',top:'{глава}',rule:true}),pubMaster({id:'band',name:'Цветной край',top:'{книга}',bar:3.5,color:'#3028a5',size:13,inset:14}));
 const toc=Array.isArray(o.toc)?o.toc.filter(t=>t&&typeof t.key==='string'&&typeof t.title==='string').map(t=>({
  key:t.key.slice(0,110),title:t.title.slice(0,420),manual:!!t.manual,level:t.level===2?2:1,
  parts:Array.isArray(t.parts)?t.parts.filter(t=>typeof t==='string').map(t=>t.slice(0,1024)):[],
  rows:Array.isArray(t.rows)?t.rows.filter(k=>Number.isInteger(k)&&k>=0):[]
 })):[];
 const int=(v,d,l,h)=>Number.isFinite(v)?clamp(Math.round(v),l,h):d;
 return {templates,toc,evolution:typeof readEvolution==='function'?readEvolution(o.evolution):{},typeShelf:typeof readTypeShelf==='function'?readTypeShelf(o.typeShelf):[],first:int(o.first,1,1,99999),start:int(o.start,1,1,99999),numbers:!!o.numbers,folioLayout:readFolioLayout(o.folioLayout),
  name:typeof o.name==='string'?o.name.slice(0,144):'',replace:o.replace!==false,skipBlank:o.skipBlank!==false,
  style:['01','001','roman'].includes(o.style)?o.style:'1',widows:int(o.widows,1,1,4),
  tocSize:int(o.tocSize,13,7,32),tocName:typeof o.tocName==='string'?o.tocName.slice(0,68):'Содержание',
  perPage:int(o.perPage,12,3,28),tocFont:families.includes(o.tocFont)?o.tocFont:'Onest',
  master:templates.some(t=>t.id===o.master)?o.master:'',excludeLocked:o.excludeLocked!==false}
}
let publication=readPublication(),pubBookMap=null;
function readPublicationLeaf(u,x){
 if(x.part?.special&&u.part.special&&['blank','toc'].includes(x.special)&&!u.right){
  u.special=x.special;u.spread=false;u.tocIndex=Math.max(0,Math.min(99999,x.tocIndex|0))
 }
 if(typeof x.masterId==='string'&&/^[a-z0-9]{0,60}$/.test(x.masterId))u.masterId=x.masterId;
 if(x.sideMasters&&u.spread&&!u.prev){
  for(const j of [0,1])if(typeof x.sideMasters[j]==='string'&&/^[a-z0-9]{1,60}$/.test(x.sideMasters[j]))(u.sideMasters??={})[j]=x.sideMasters[j]
 }
 if(u.locked&&Array.isArray(x.lockBook?.faces))u.lockBook=pubLockedData(x.lockBook);
 if(typeof x.pubRef==='string'&&/^pg[a-z0-9]+$/.test(x.pubRef))u.pubRef=x.pubRef
}
// A user canvas has its own empty source but behaves like an ordinary
// editable page. Only the generated contents and spacers use u.special.
function created18(u){
 return !!(u?.part?.special&&!u.special&&(!u.right||u.prev?.every(c=>c.part.special&&!c.special)))
}
function pubLabel(u){
 if(created18(u))return u.spread?'Свой разворот':'Своя страница';
 return u.special==='blank'?'Пустая полоса':u.special==='toc'?publication.tocName:docs[u.part.d]?.name||'Книга'
}
function pubSpecial(kind,base,idx=0,format){
 const {w,h}=format||dimensions(base);
 const width=format?w:base.spread?(base.right&&!base.s.size?base.part.w:w/2):w;
 return {part:{d:base.part.d,i:base.part.i,w:width,h,special:pubID()},special:kind,tocIndex:idx,spread:false,s:{...fresh(),keep:true}}
}
function pubKey(u,j=0){return (u.pubRef||partKey(u.part))+(j?'~right':'')}
function pubRefreshIndex(){
 const faces=[],byKey=new Map(),byObject=new WeakMap(),starts=new Map();
 for(const [i,u] of units.entries()){
  const children=u.prev||[u],pair=!!(u.prev||u.spread);
  const first=faces.length;
  for(let j=0;j<(pair?2:1);j++){
   const leaf=children[j]||u,idx=faces.length+1;
   // Several spreads may share one PDF source in a saved comparison.
   // An occurrence needs its own destination, stable across reordering.
   if((!j||u.prev)&&byKey.has(pubKey(leaf))&&byKey.get(pubKey(leaf)).leaf!==leaf)leaf.pubRef=pubID();
   const key=pubKey(leaf,!u.prev&&j);
   const rec={idx,key,leaf,u,i,j,pair};faces.push(rec);
   if(!j||u.prev)byObject.set(leaf,rec);
   if(!byKey.has(key))byKey.set(key,rec)
  }
  byObject.set(u,faces[first]);starts.set(originKey(u),first)
 }
 pubBookMap={units,faces,byKey,byObject,starts,len:units.length};
 return pubBookMap
}
function pubIndex(){return pubBookMap&&pubBookMap.units===units&&pubBookMap.len===units.length?pubBookMap:pubRefreshIndex()}
function pubPosition(u){
 const book=pubIndex();
 return book.byObject.get(u)||book.faces[book.starts.get(originKey(u))]||book.byKey.get(pubKey(u))
}
function pubLockedData(state){
 return {evolution:typeof readEvolution==='function'?readEvolution(state.evolution):{},folio:clamp(state.folio|0,1,999999),widows:clamp(state.widows|0,1,4),replace:!!state.replace,
  faces:state.faces.slice(0,2).filter(Boolean).map(f=>({use:!!f.use,right:!!f.right,number:!!f.number,
    folioLayout:readFolioLayout(f.folioLayout),master:pubMaster(f.master||{}),printed:String(f.printed||'').slice(0,32)}))}
}
function pubFreeze(u){
 const rows=pubContents(),o=publication;
 const faces=pubParts(u).map(({master,use,idx,number,right,folioLayout})=>{
  const chapter=rows.findLast(e=>e.idx<=idx)?.title||'';
  const expand=t=>t.replace(/\{(книга|глава|номер|всего)\}/g,(_,v)=>({книга:o.name,глава:chapter,номер:pubPage(idx),всего:pubIndex().faces.length})[v]);
  const printSlot=master.atTop?master.top:master.bottom;
  const freeze=t=>expand(folioLayout?withoutFolio(t):t);
  return {master:{...master,top:freeze(master.top),bottom:freeze(master.bottom)},use,number,right,folioLayout,
    printed:!folioLayout&&use&&printSlot.includes('{номер}')?'':pubPage(idx)}
 });
 return pubLockedData({faces,evolution:o.evolution,widows:o.widows,folio:pubNumber(u),replace:!!o.folioLayout||o.numbers&&o.replace})
}
function pubNumber(u){
 if(u.locked&&u.lockBook)return u.lockBook.folio;
 if(!publication.numbers)return u.part.i+1;
 const n=pubPosition(u)?.idx;
 return n&&n>=publication.start?n-publication.start+publication.first:u.part.i+1
}
function pubPage(n,o=publication,ref=false){
 if(n<o.start)return ref?'('+n+')':'';
 const v=n-o.start+o.first;
 if(o.style==='roman'&&v<4000){
  let t=v,out='';
  for(const [k,a] of [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV']]){
   while(t>=k){out+=a;t-=k}
  }
  return out
 }
 return String(v).padStart(o.style==='roman'?1:o.style.length,'0')
}
function pubLiveTitle(entry,leaf){
 if(!leaf||entry.manual||!entry.rows?.length)return entry.title;
 const title=leaf.titleLines17?.[entry.rows[0]];
 if(title)return title.replace(/\s*\n\s*/gu,' ');
 const edit=leaf.textEdits?.find(e=>e.rows?.[0]===entry.rows[0]);
 if(edit?.lineCopy||edit?.text)return edit.lineCopy||edit.text;
 const texts=entry.rows.map((k,i)=>({text:edit?.lines?.[i]?.text??leaf.titles?.[k]??entry.parts?.[i]}));
 return texts.every(q=>typeof q.text==='string')?joinBlockText(texts):entry.title
}
function pubContents(o=publication){
 const bk=pubIndex();
 return o.toc.map(entry=>{
  const face=bk.byKey.get(entry.key);
  return {...entry,idx:face?.idx??0,title:pubLiveTitle(entry,face?.leaf)}
 }).filter(v=>v.idx).sort((a,b)=>a.idx-b.idx)
}
function pubRelevant(u,o=publication){
 return !!(hasFilters21(u,'running')||hasFilters21(u,'folio')||u.part?.special||u.right?.special||o.folioLayout||u.lockBook?.faces?.some(f=>f.number||f.use||f.folioLayout)||u.prev?.some(q=>q.special)||o.numbers||o.master||u.masterId||u.sideMasters||u.prev?.some(q=>q.masterId))
}
function pubParts(u,o=publication){
 const heads=pubPosition(u),all=pubIndex().faces;
 const count=u.spread?2:1,fold=u.right&&!u.s.size?gutter(u):.5;
 const out=[];
 for(let j=0;j<count;j++){
  const idx=(heads?.idx||1)+j;
  const leaf=u.prev?.[j]||u;
  const left=j===0?0:fold,width=count===2?(j?1-fold:fold):1;
  const key=(!u.prev&&u.spread?u.sideMasters?.[j]:null)??leaf.masterId??u.masterId??o.master;
  const t=o.templates.find(v=>v.id===key);
  const fixed=o.excludeLocked&&u.locked&&u.lockBook?.faces[j];
  if(fixed){
   out.push({...fixed,idx,j,leaf,x:left,w:width,face:all[idx-1]});continue
  }
  const skip=!!(leaf.special==='blank'&&o.skipBlank)||!!(o.excludeLocked&&(u.locked||leaf.locked));
  out.push({idx,leaf,j,x:left,w:width,master:t||o.templates[0],use:!skip&&!!t,
   folioLayout:skip?null:o.folioLayout,
   number:!skip&&o.numbers&&idx>=o.start&&(o.folioLayout?!o.folioLayout.hidden:(!t||t.folio)&&key!=='none'),right:count===2?j===1:!!(idx%2),
   face:all[idx-1]});
  if(!skip)furniture21(out.at(-1),filter21(u,j),o)
 }
 return out
}
// All measurements used by this compositor are absolute points. The same
// output is used for SVG, canvas, print, PDF and the designer preview.
function pubFurnish(u,size,o=publication,faces=null){
 const {w:W,h:H}=size,items=[],rows=pubContents(o),parts=faces||pubParts(u,o);
 for(const part of parts){
  const {idx,leaf,master:m,right}=part,X=part.x*W,A=part.w*W;
  const settings=filter21(u,part.j);
  const flag={generated:true,bookFurniture:true,side:part.j,clip:[part.x,0,part.w,1]};
  const rect=(x,y,w,h,color)=>items.push({...flag,type:'rect',x:(X+x)/W,y:y/H,w:w/W,h:h/H,color});
  function text(str,x,y,max,pt,font,color,align='left',weight=400,extra={}){
   if(!str||max<=0)return;
   const s=String(str).replace(/\s+/g,' ').trim(),em=copyMeasure(font,weight,0)(s);
   if(em<=0)return;
   const scale=Math.min(pt,max/em),w=em*scale;
   items.push({...flag,type:'text',text:s,role:'folio',x:(X+x+(align==='right'?max-w:align==='center'?(max-w)/2:0))/W,y:(y-scale*.82)/H,
    w:w/W,h:1.08*scale/H,baseline:y/H,px:scale/H,font,weight,color,sx:1,tracking:0,...extra})
  }
  if(leaf.special==='toc'){
   const a=Math.min(A*.085,pts(21)),heading=Math.min(H*.061,A*.09,44);
   const ink='#18181d',accent=m.accent;
   const start=leaf.tocIndex*o.perPage;
   const r=rows.slice(start,start+o.perPage),f=o.tocFont;
   text(o.tocName,a,H*.116,A-2*a,heading,f,ink,'left',600,{role:'head'});
   const span=H*.72/o.perPage;
   for(const [j,v] of r.entries()){
    const y=H*.18+j*span,pt=Math.min(o.tocSize,span*.38);
    const indent=v.level===2?Math.min(pts(9),A*.055):0,limit=A*.80-a-indent;
    const measure=copyMeasure(f,v.level===2?400:500,0),title=v.title.trim();
    const info={role:'toc',pubTo:v.key};
    let lines=[title];
    if(measure(title)*pt>limit){
     let best=Infinity;
     const words=title.split(/\s+/g);
     for(let n=1;n<words.length;n++){
      const left=words.slice(0,n).join(' '),right=words.slice(n).join(' '),diff=Math.abs(measure(left)-measure(right));
      if(diff<best){best=diff;lines=[left,right]}
     }
    }
    const actual=Math.min(pt,limit/Math.max(.01,...lines.map(measure)));
    rect(a,y,A-2*a,Math.min(.65,H*.0012),'#d2d2d9');
    lines.forEach((t,k)=>text(t,a+indent,y+pt*1.15+k*actual*1.09,limit,actual,f,ink,'left',v.level===2?400:500,info));
    text(pubPage(v.idx,o,true),A*.81,y+pt*1.15,A*.19-a,pt,f,accent,'right',600,info)
   }
  }
  if(!part.use&&!part.number)continue;
  const margin=Math.min(A*.2,H*.17,pts(m.inset)),fs=Math.min(m.size,A*.09,H*.045);
  const top=settings.running?Math.min(H*.17,pts(8))+.82*fs:margin+.65*fs,bottom=H-margin;
  const f=part.folioLayout,place=f||m;
  const align=place.slot==='middle'?'center':(place.slot==='inside'?right:!right)?'left':'right';
  const num=part.number?(part.printed??pubPage(idx,o)):'';
  if(part.use){
   const chapter=rows.findLast(v=>v.idx<=idx)?.title||'';
   const expand=t=>t.replace(/\{(книга|глава|номер|всего)\}/g,(_,v)=>({книга:o.name,глава:chapter,номер:pubPage(idx,o),всего:pubIndex().faces.length})[v]);
   const pad=Math.min(pts(m.bar),A*.12);
   if(pad)rect(right?A-pad:0,0,pad,H,m.accent);
   if(m.rule)rect(margin,top+fs*.75,A-2*margin,.55,m.accent);
   const im=m.logo&&typeof assets!=='undefined'?assets[m.logo]:null;
   let logoW=0;
   if(im){
    const aw=im.naturalWidth||im.width,ah=im.naturalHeight||im.height,k=Math.min(pts(m.logoSize)/aw,fs*1.45/ah,.22*A/aw);
    logoW=aw*k;
    items.push({...flag,type:'image',bitmap:im,x:(X+(right?margin:A-margin-logoW))/W,y:(top-fs*.98)/H,w:logoW/W,h:ah*k/H});
    logoW+=fs
   }
   for(const [txt,y,up] of [[m.top,top,true],[m.bottom,bottom,false]]){
    let l=margin+(right&&up?logoW:0),r=A-margin-(!right&&up?logoW:0);
    const free=!!num&&place.atTop===up&&(f||!txt.includes('{номер}'));
    if(free&&align==='center'){if(right)r=A*.44;else l=A*.56}
    if(free&&align==='left')l+=Math.min(.26*A,fs*4);
    if(free&&align==='right')r-=Math.min(.26*A,fs*4);
    const running=up&&settings.running;
    const label=expand(f?withoutFolio(txt):txt);
    let name=label;
    if(running&&r>l){
     const measure=copyMeasure(m.font,500,0);
     if(measure(label)*fs>r-l){
      while(name.length&&measure(name+'…')*fs>r-l)name=name.slice(0,-1);
      name=name.trimEnd()+'…'
     }
    }
    text(name,l,y,r-l,fs,m.font,m.color,running?(right?'right':'left'):(right?'left':'right'),500,running?{navigation21:'title'}:{})
   }
  }
  if(num&&f){
   const pt=Math.min(f.size,H*.1,A*.18),x=Math.min(A*.42,pts(f.inset)),y=Math.min(H*.42,pts(f.vertical));
   text(num,x,f.atTop?y+.82*pt:H-y-.26*pt,A-2*x,pt,f.font,f.color,align,600,{pageNumber:true,customInk:!f.autoInk,...(settings.folio?{navigation21:'number'}:{})})
  }else if(num&&!(part.use&&(m.atTop?m.top:m.bottom).includes('{номер}')))text(num,margin,m.atTop?top:bottom,A-2*margin,fs,m.font,m.color,align,600)
 }
 return frameInk21(u,items)
}
function publicationScene(u,buf,scene,clear){
 if(!pubRelevant(u))return scene;
 const size=dimensions(u),parts=pubParts(u);
 if(!scene&&u.special){
  const list=liveApplyEdits([],u.objects||[],size,u);
  const bg=clear&&u.s.paper==='vellum'?[]:[{type:'rect',x:0,y:0,w:1,h:1,color:livePaper(u.s),background:true}];
  scene={...size,stock:list,items:bg.concat(list),fold:0}
 }
 if(!scene)return null;
 let items=scene.items;
 const replacedFolios=[];
 const globalReplace=(publication.excludeLocked&&u.locked&&u.lockBook)?u.lockBook.replace:publication.folioLayout||publication.numbers&&publication.replace;
 if(globalReplace||hasFilters21(u,'folio')){
  items=items.filter(q=>{
   if(q.type!=='text'||q.manual||q.generated||q.pinned||q.locked||q.timelineAnchor)return true;
   const n=q.text?.trim()||'';
   if(!/^(?:стр\.?\s*)?[–—(\[]?\s*(?:[0-9]{1,5}|[ivxlcdm]{1,8})\s*[)\]–—]?$/iu.test(n)||q.px>.06)return true;
   const part=parts.find(p=>q.x+q.w/2>=p.x&&q.x+q.w/2<p.x+p.w);
   if(!globalReplace&&(!part||!filter21(u,part.j).folio))return true;
   if(part?.folioLayout){
    // A section index can also be a short number. Check the source margin
    // before shuffle moved it, and favour an actual footer on the same leaf.
    if(q.role==='head'||q.role==='accent'||q.sourceFolio===false)return true;
    if(!q.sourceFolio&&!(q.y>.89||q.y+q.h<.115&&q.px<.033))return true
   }else if(!part?.number||!(q.y+q.h<.115||q.y>.89||q.role==='folio'))return true;
   if(typeof isPinnedUid==='function'&&!!q.uid&&isPinnedUid(u,q.uid))return true;
   if(q.uid)replacedFolios.push(q.uid);
   return false
  })
 }
 const stock=replacedFolios.length&&scene.stock?scene.stock.filter(q=>!replacedFolios.includes(q.uid)):scene.stock;
 return {...scene,stock,replacedFolios,items:items.concat(pubFurnish(u,size,publication,parts))}
}
function pubPaintFallback(u,im,buf){
 if(!pubRelevant(u))return;
 const size=dimensions(u),items=pubFurnish(u,size);
 if(!items.length)return;
 const layer={...size,items};
 if(buf.pubExport){buf.pubLayer=layer;return}
 const overlay=renderLiveScene(layer,Math.max(im.width,im.height));
 const g=im.getContext('2d');g.drawImage(overlay,0,0,im.width,im.height);overlay.width=overlay.height=1
}
function pubBindDestinations(pdf,jobs,format,links){
 if(!links.length)return;
 const map=new Map();let i=0;
 for(const job of jobs){
  const u=job.u;
  const sides=job.side!=null?[job.side]:u.spread&&format==='split'?[0,1]:[null];
  for(const side of sides){
   const dest=pdf.getPage(i++).ref;
   if(side==null||side===0)map.set(pubKey(u.prev?.[0]||u),dest);
   if(u.spread&&(side==null||side===1))map.set(pubKey(u.prev?.[1]||u,u.prev?0:1),dest)
  }
 }
 for(const {page,rect,key} of links){
  const target=map.get(key);if(!target)continue;
  page.node.addAnnot(pdf.context.register(pdf.context.obj({Type:'Annot',Subtype:'Link',Rect:rect,Border:[0,0,0],Dest:[target,'Fit']})))
 }
}
