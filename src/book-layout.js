// A draw changes the reading grid, never the contents of the press plate.
// Keep old form/move keys replayable in projects made before this mode.
const bookPatterns=['Общий край','Широкий ввод','Две колонки','Сдвиг середины','Широкое основание','Боковое поле',
 'Общая ось','Узкий ввод','Два поля','Заголовок на поле','Широкий финал','Смена ширины'];
function bookRoll(s){
 return !!(s?.variant&&s.power&&(s.shapeMode==='book'||s.shapeMode==='blocks'))
}
function bookOptions(s,env){
 const level=clamp(s.power/100,0,2),safe=s.read==='on';
 const strength=(safe?.70:1)*(.22+.64*Math.min(1,level)+.14*Math.max(0,level-1));
 const explicit=!!s.placement&&s.placement!=='auto';
 let frames=explicit?bodyArea(s,env.side).boxes:[[.065,.075,.87,.85]];
 if(env.wide)frames=[0,1].flatMap(j=>frames.map(([x,y,w,h])=>[(j+x)*.5,y,w*.5,h]));
 const ink=s.inkBody||'#191919';
 return {book:true,id:0,level,strength,explicit,frames,ink,paper:livePaper(s),align:'left',headAlign:'left',
  weight:s.bodyWeight||400,leading:s.lead||124,ratio:0,indent:0,gap:.76,headScale:(1.18+.45*strength)*(s.headScale||100)/100}
}

function bookPlan({input,datas,s,env,opt,marks,blocksById}){
 const frames=[],lines=[],images=[];
 const result={marks,blocksById,lines,images,frames,opt:{...opt,frames},bands:[]};
 const wide=env.wide;
 // One wide PDF page can already contain two physical pages. Keep IDs in
 // the sheet's coordinate system, and never send copy through the fold.
 if(wide&&datas.some(b=>b.x<.495&&b.x+b.w>.505))return;
 for(const side of wide?[0,1]:[env.side||0]){
  const copy=wide?datas.filter(b=>+(b.x+b.w/2>=.5)===side):datas;
  if(!copy.length)continue;
  const page=wide?{...env.page,w:env.page.w/2}:env.page;
  const plan=bookLeaf(copy,input,s,opt,page,side,wide);
  if(!plan)return;
  const offset=wide?side*.5:0,scale=wide?.5:1;
  for(const row of plan.lines){
   const q=wide?livePlace({...row,type:'text'},offset,0,scale,1):row;
   q.frameNo+=frames.length;q.colX=q.frameX;q.colW=q.frameW;
   lines.push(q)
  }
  for(const p of plan.images)images.push({...p,x:offset+p.x*scale,w:p.w*scale});
  for(const [x,y,w,h] of plan.frames)frames.push([offset+x*scale,y,w*scale,h]);
  result.size=Math.min(result.size??Infinity,plan.size)
 }
 return lines.length||images.length?result:null
}

// Keep a long URL searchable without crushing it horizontally or adding
// punctuation. Break at a path boundary when one is available.
function bookTokens(tokens,limit,measure){
 const link=/(?:https?:\/\/|www\.)/i;
 if(!tokens.some(w=>link.test(w)&&measure(w)>limit))return tokens;
 const result=[];
 for(let word of tokens){
  if(!link.test(word)){result.push(word);continue}
  while(word.length>1&&measure(word)>limit){
   let low=1,high=word.length;
   while(low+1<high){
    const middle=(low+high)>>1;
    if(measure(word.slice(0,middle))<=limit)low=middle;else high=middle
   }
   const stop=word.slice(0,low).search(/[\/_.?&=-][^\/_.?&=-]*$/u)+1;
   const cut=stop>=low*.65?stop:low;
   result.push(word.slice(0,cut),'\n');
   word=word.slice(cut)
  }
  result.push(word)
 }
 return result
}

// Work on complete paragraphs. Adjacent fragments of a sentence from the
// original PDF, an opening title and its text, a photo and its caption all
// travel together. The row IDs remain the IDs of the actual source blocks.
function bookLeaf(copy,input,s,opt,page,side,wide){
 const {w:W,h:H}=page,t=opt.strength,keys=s.treeFlow?.keys;
 const rand=k=>(Math.imul((k||s.variant)^(s.seed||1),2654435761)>>>0)/4294967296;
 const seed=rand(keys?.[1]),air=rand(keys?.[4]),type=rand(keys?.[2]);
 const shifted=s.shapeMode==='blocks';
 const series=(keys?.[0]||s.variant)-1;
 // Facing leaves share axes and a baseline, with different proportions.
 // Lateral offsets are never a function of the vertical coordinate.
 const paired=[5,7,10,0,6,8,4,1,11,3,2,9];
 const scheme=side?paired[series%12]:series%12;
 const gutter=.043+.012*t,margin=.064,live=1-2*margin;
 const top=.076,bottom=.925;
 const groups=[];
 const sizes=[];
 for(const [i,b] of copy.entries()){
  const prev=copy[i-1];
  const continued=b.role==='body'&&prev?.role==='body'&&/^[\p{Ll},.;:]/u.test(b.text)&&!/[.!?…][»”)]?$/u.test(prev.text);
  if(!prev||!(prev.head||b.note&&prev.role==='image'||continued||b.note&&prev.note))groups.push([]);
  groups.at(-1).push(b);
  if(b.role==='body')for(const k of b.rows){
   const q=input.lines[k];sizes.push(q.sourceSize||q.h/1.07)
  }
 }
 sizes.sort((a,b)=>a-b);
 const typical=sizes[Math.floor(sizes.length/2)]||.015;
 const body=s.read==='on'?s.bodyPt||typical*H:Math.min(.021*H,typical*H);
 const hasText=copy.some(q=>q.role==='body'),photos=copy.filter(q=>q.role==='image').length;
 const target=hasText?body:Math.min(.04*H,Math.max(body,typical*H*1.35));
 const leading=s.lead&&s.lead!==124?s.lead:(groups.length>12?119:123)+(air-.5)*8*t;
 const titleScale=(1.15+t*(.43+.49*type))*(s.headScale||100)/100;
 // Size the margin to its longest glued phrase. A long heading stays
 // above the article when the rail would crowd the reading column.
 const first=copy[0];
 const rail=scheme===9&&first.head&&groups[0].length>1&&!shifted?
  Math.max(.21,...first.tokens.map(word=>first.measure(word)*(first.edit.size||target*titleScale)/W)) : Infinity;
 const title=rail<=.31?groups[0].shift():null;
 const units=groups.length;
 const intro=units>1?1:0,tail=units>1?units-1:0,mid=units>1?Math.ceil(units/2):0;
 const sections=[];
 // Each row occupies a span of the same 10-module grid. At small powers
 // the measures stay close together. Pairs of columns get the full width.
 function zone(start,end,x,span,cols=false,drop=0){
  if(start>=end)return;
  const items=groups.slice(start,end).flat();
  const dual=cols&&!shifted&&items.some(q=>q.role==='body')&&!items.some(q=>q.role==='image')&&
   items.reduce((a,q)=>a+(q.text?.length||0),0)>420;
  const width=dual?live:clamp(stageLerp(.715,live*span/10,.4+.60*t)+(seed-.5)*t*.105,.50,live);
  const edge=span===10?0:x/(10-span);
  const left=margin+(live-width)*edge;
  if(title)sections.push({items,left:margin+rail+gutter,width:live-rail-gutter,dual:false,drop:0});
  else sections.push({items,left,width,dual,drop:drop*t})
 }
 switch(scheme){
  case 0:zone(0,mid,0,7);zone(mid,units,0,9);break;
  case 1:zone(0,intro,0,9);zone(intro,units,2,8,true);break;
  case 2:zone(0,units,0,10,true,.047);break;
  case 3:zone(0,intro,0,9);zone(intro,tail,3,7);zone(tail,units,0,8);break;
  case 4:zone(0,mid,2,7);zone(mid,units,0,10);break;
  case 5:zone(0,mid,3,7);zone(mid,units,1,9);break;
  case 6:zone(0,intro,0,7);zone(intro,tail,0,9);zone(tail,units,2,7);break;
  case 7:zone(0,intro,3,6);zone(intro,units,0,9);break;
  case 8:zone(0,mid,0,7);zone(mid,units,3,7);break;
  case 9:zone(0,units,3,7);break;
  case 10:zone(0,tail,0,9,true);zone(tail,units,1,8);break;
  case 11:zone(0,intro,2,8);zone(intro,tail,0,7);zone(tail,units,2,8);break
 }
 const smallGap=groups.length>12?.36:.55+.47*air*t;
 const lift=keys?.[5] ? .62*rand(keys[5]) : scheme===4||scheme===7 ? .62 : scheme===8 ? .28 : .05;
 const minimum=Math.max(2,s.widows||1);
 function rows(items,width,size){
  const list=[];
  for(const [i,b] of items.entries()){
   const prev=items[i-1];
   if(b.role==='image'){
    const ratio=b.w*(wide?2:1)/b.h;
    const photoScale=keys?.[3] ? .77+.52*rand(keys[3]) : .93+.25*t;
    const height=Math.min(width/ratio,.51/Math.sqrt(photos),Math.max(.165,b.h*photoScale))*Math.min(1,size/target);
    list.push({b,height,width:ratio*height,gap:prev?smallGap*size/H:0});
    continue
   }
   const {edit,head,note,measure}=b;
   const pt=edit.size||size*(head?titleScale:note?.78:1);
   const advance=pt/H*Math.max(1.065,(edit.leading||(head?110:note?118:leading))/100);
   const width1=Math.min(edit.width||width,width);
   const tokens=bookTokens(b.tokens,width1*W/pt,measure);
   let gap=smallGap;
   if(!prev||b.role==='body'&&prev.role==='body'&&/^\p{Ll}/u.test(b.text))gap=0;
   else if(prev.head)gap=.41;
   else if(note&&prev.role==='image')gap=.29;
   let cursor=0,n=0;
   const start=list.length;
   do{
    const indent=n?0:edit.indent||0;
    const line=breakWords(tokens,cursor,width1*(1-indent)*W/pt,measure);
    list.push({b,pt,height:advance,gap:n?0:gap*size/H,text:line.text,last:line.last,n:n++,width:width1*(1-indent),dx:width1*indent});
    cursor=line.next
   }while(cursor<tokens.length);
   for(let j=start;j<list.length;j++)list[j].count=n
  }
  return list
 }
 const span=rows=>rows.reduce((h,q,i)=>h+q.height+(i?q.gap:0),0);
 // Choose a column break by actual height after typesetting, preferring a
 // paragraph boundary. Never detach a title or leave an isolated line.
 function divide(list,drop){
  const total=span(list);
  let height=0,score=Infinity,cut=0;
  for(let i=1;i<list.length;i++){
   const a=list[i-1],b=list[i];
   height+=a.height+(i>1?a.gap:0);
   if(a.b.head||a.b.role==='image'||b.b.note||b.n&&(b.n<minimum||b.count-b.n<minimum))continue;
   const cost=Math.abs(height-(total-height-b.gap+drop))+(b.n?2.6*b.height:0);
   if(cost<score){score=cost;cut=i}
  }
  return cut
 }
 function layout(size,write){
  const strips=[],frames=[],lines=[],images=[];
  let height=0;
  for(const [i,section] of sections.entries()){
   const {items,dual,left,width,drop}=section;
   let width1=dual?(width-gutter)/2:width;
   let a=rows(items,width1,size),b=[];
   if(dual){
    const cut=divide(a,drop);
    if(cut)b=a.splice(cut);
    else{width1=width;a=rows(items,width1,size)}
   }
   const h=Math.max(span(a),b.length?span(b)+drop:0);
   const gap=i?size/H*(.95+t*(1.3+air)):0;
   strips.push({left,width:width1,a,b,h,gap,drop});height+=gap+h
  }
  const sideTitle=title?rows([title],strips[0].left-margin-gutter,size):null;
  if(sideTitle)height=Math.max(height,span(sideTitle));
  const extra=bottom-top-height;
  if(extra<0)return;
  if(!write)return true;
  const pads=Math.min(.108,extra*(.56+.28*t)/Math.max(1,strips.length-1));
  const rest=extra-pads*(strips.length-1);
  let y=top+rest*(lift+seed*.11*t);
  function place(list,x,y,width){
   const fi=frames.length;
   frames.push([x,y,width,span(list)]);
   for(const [i,r] of list.entries()){
    if(i)y+=r.gap;
    const b=r.b;
    if(b.role==='image'){
     const from=b.image;
     images.push({...input.images[from],from,x,y,w:r.width,h:r.height})
    }else{
     const q=layoutTextLine(r.text,{...b.style,size:r.pt},page,x+r.dx+(b.edit.dx||0),y+(b.edit.dy||0),r.width,r.last,b.measure);
     Object.assign(q,{blockId:b.rows[0],rowNo:r.n,frameNo:fi,role:b.role,printLeading:r.height*H*100/r.pt});
     lines.push(q)
    }
    y+=r.height
   }
  }
  if(sideTitle)place(sideTitle,margin,y,strips[0].left-margin-gutter);
  for(const [i,strip] of strips.entries()){
   const {a,b,left,width,drop,gap,h}=strip;
   y+=gap+(i?pads:0);
   place(a,left,y,width);
   if(b.length)place(b,left+width+gutter,y+drop,width);
   y+=h
  }
  return {frames,lines,images,size}
 }
 let lo=0,hi=target;
 if(layout(hi,false))lo=hi;
 else for(let j=0;j<10;j++){
  const mid=(lo+hi)/2;
  if(layout(mid,false))lo=mid;else hi=mid
 }
 return lo?layout(lo,true):null
}
