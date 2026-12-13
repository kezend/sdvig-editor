// A draw changes the reading grid, never the contents of the press plate.
// Keep old form/move keys replayable in projects made before this mode.
const bookPatterns=['Общий край','Широкий ввод','Две колонки','Сдвиг середины','Широкое основание','Боковое поле',
 'Общая ось','Узкий ввод','Два поля','Заголовок на поле','Широкий финал','Смена ширины'];
function bookRoll(s){
 return !!(s?.variant&&s.power&&(s.shapeMode==='book'||s.shapeMode==='blocks'))
}
function bookOptions(s,env){
 const level=clamp(s.power/100,0,2),safe=s.read==='on';
 const strength=level*(safe?.34:.5);
 const explicit=!!s.placement&&s.placement!=='auto';
 let frames=explicit?bodyArea(s,env.side).boxes:[[.065,.075,.87,.85]];
 // Respect a chosen reading area, but keep the measure and alignment
 // responsive to both controls inside those boundaries.
 if(explicit)frames=frames.map(([x,y,w,h],i)=>{
  const r=random32((s.variant+i)^(s.seed||1));
  const inset=w*(.07+.22*r())*strength;
  return [x+inset*r(),y,w-inset,h]
 });
 if(env.wide)frames=[0,1].flatMap(j=>frames.map(([x,y,w,h])=>[(j+x)*.5,y,w*.5,h]));
 const ink=s.inkBody||'#191919',paper=livePaper(s);
 const accent=s.bookPalette?.[env.side||0]||ink;
 const headInk=s.inkHead||s.ink||safeInk12(stageInk('#191919',accent,clamp(level*1.35)),paper);
 return {book:true,id:0,level,strength,explicit,frames,ink,headInk,paper,align:'left',headAlign:'left',
  weight:s.bodyWeight||400,leading:s.lead||124,ratio:0,indent:explicit?.09*strength:0,gap:.48+.95*strength,headScale:(1.24+2.8*strength)*(s.headScale||100)/100}
}

function bookPlan({input,datas,s,env,opt,marks,blocksById}){
 const frames=[],lines=[],images=[];
 const result={marks,blocksById,lines,images,frames,opt:{...opt,frames},bands:[]};
 const wide=env.wide;
 // One wide PDF page can already contain two physical pages. Keep IDs in
 // the sheet's coordinate system, and never send copy through the fold.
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

// Keep continuations of a sentence and captioned photographs together.
// A display line retains the ID of the actual source paragraph.
function bookLeaf(copy,input,s,opt,page,side,wide){
 const {w:W,h:H}=page,t=opt.strength,keys=s.treeFlow?.keys;
 const rand=i=>random32((keys?.[i]||s.variant)^(s.seed||1)^Math.imul(0x9e3779b9,i))();
 const seed=rand(1),air=rand(4),type=rand(2);
 const shifted=s.shapeMode==='blocks';
 const series=(keys?.[0]||s.variant)-1;
 // Facing pages share axes, not a mirrored diagonal. The roll picks the
 // grid. Only its proportions change as the reader adjusts the power.
 const paired=[5,7,10,0,6,8,4,1,11,3,2,9];
 const scheme=side?paired[series%12]:series%12;
 const gutter=.032+.035*t,margin=.073-.043*t,live=1-2*margin;
 const push=clamp((opt.level-.22)/.78);
 const top=.078-.043*push,bottom=.925;
 const groups=[],sizes=[];
 const photos=copy.filter(q=>q.role==='image').length;
 const justPhotos=photos===copy.length;
 const number=copy[0].head&&copy[1]?.head&&/^\d+(?:\.\d+)*\.?$/u.test(copy[0].text.trim())?copy[0]:null;
 const hero=number?copy[1]:copy[0].head?copy[0]:null;
 // Long reference lists have a running heading and very small body copy.
 // Their identity comes from the repeated title, not from the size of a URL.
 const register=hero&&!number&&!photos&&copy.filter(b=>/(?:https?:\/\/|www\.)/i.test(b.text)).length>=2;
 const opening=!copy.some(b=>b.head)&&copy.find(b=>b.role==='body'&&b.text.length>70);
 for(const [i,b] of copy.entries()){
  const prev=copy[i-1];
  if(b.role==='body')for(const k of b.rows){
   const q=input.lines[k];sizes.push(q.sourceSize||q.h/1.07)
  }
  if(b===hero||b===number)continue;
  const continued=b.role==='body'&&prev?.role==='body'&&/^[\p{Ll},.;:]/u.test(b.text)&&!/[.!?…][»”)]?$/u.test(prev.text);
  // In a plate with labels above the pictures, the next label must not
  // become the caption of the previous image in the reading sequence.
  const next=copy[i+1];
  const above=b.note&&next?.role==='image'&&b.y+b.h<=next.y+.01&&
   b.x<next.x+next.w&&b.x+b.w>next.x;
  const label=prev?.note&&b.role==='image'&&groups.at(-1).every(q=>q.note);
  const caption=prev?.role==='image'&&(b.note||b.role==='body'&&b.text.length<60);
  if(!groups.length||above||!(prev.head||caption||label||continued||b.note&&prev.note))groups.push([]);
  groups.at(-1).push(b)
 }
 sizes.sort((a,b)=>a-b);
 const typical=sizes[Math.floor(sizes.length/2)]||.015;
 const body=s.read==='on'?s.bodyPt||typical*H:Math.min(.022*H,typical*H);
 const target=body*(s.read==='on'?1:1+.28*t);
 const leading=s.lead&&s.lead!==124?s.lead:(groups.length>12?119:124)+(air-.5)*12*t;
 const factor=(s.headScale||100)/100;
 const display=hero&&hero.text.length<16;
 // Give an existing title its own measure. A short display word can fill
 // the line. A long heading wraps at words, never by squeezing glyphs.
 const titles=[0,.5,0,1,0,1,0,1,.5,0,1,0];
 const edge=titles[scheme];
 const titleWidth=live*(1-(1-push)*(1-t)*(display?.13:.19)*(1-.5*seed));
 const titleX=margin+(live-titleWidth)*edge;
 const sections=[];
 if(hero){
  const style=hero.style;
  if(!s.applyHead&&!s.headWeight&&hero.edit.weight==null)style.weight=t>.74?900:t>.36?800:650;
  if(!s.applyHead&&!s.headSpace&&!s.headTrack&&hero.edit.tracking==null)style.tracking=-Math.round(40*t)/10;
  if(!hero.edit.align)style.align=edge===1?'right':edge?'center':'left';
  hero.measure=copyMeasure(style.font,style.weight,style.tracking);
  if(number){
   const w=live*(.13+seed*.09+.053*t);
   const rest=live-w-gutter;
   const right=edge===1;
   if(!number.edit.align)number.style.align=right?'right':'left';
   sections.push({lanes:[
    {items:[number],left:right?1-margin-w:margin,width:w},
    {items:[hero],left:right?margin:margin+w+gutter,width:rest}
   ]})
  }else sections.push({items:[hero],left:titleX,width:titleWidth})
 }
 // Without a heading the opening sentence is the lead. Its lines still
 // belong to the source paragraph, with one continuous row number.
 if(opening&&!opening.edit.size){
  let end=0;
  while(end<opening.tokens.length){
   if(/[.!?…][»”)]?$/u.test(opening.tokens[end++]))break
  }
  opening.lead=end;
  const chars=opening.tokens.slice(0,end).join(' ').length;
  opening.leadScale=1+clamp(220/Math.max(1,chars),.78,2.35)*t*(1+.75*push);
  const style={...opening.style};
  if(!s.applyBody&&opening.edit.weight==null)style.weight=t>.73?750:t>.36?600:400;
  opening.leadStyle=style;
  opening.leadMeasure=copyMeasure(style.font,style.weight,style.tracking)
 }
 const units=groups.length;
 const intro=units>1?1:0,tail=units>1?units-1:0,mid=units>1?Math.ceil(units/2):0;
 // Short measures open up more white space as the wide ones approach
 // the trim. One setting can never flatten the other end of the scale.
 function zone(start,end,x,span,cols=false,drop=0){
  if(start>=end)return;
  const items=groups.slice(start,end).flat();
  const dual=cols&&!shifted&&items.some(q=>q.role==='body')&&!items.some(q=>q.role==='image'||q.lead)&&
   items.reduce((a,q)=>a+(q.text?.length||0),0)>420;
  const narrow=(span-8)*.102,drift=(seed-.5)*(.067+.10*t);
  const lead=items.some(b=>b.lead);
  const width=justPhotos?live*(.53+.47*t):
   dual?live:clamp(.752+narrow*(.48+1.18*t)+drift+(lead?.105*t:0),lead?.64:.48,live);
  const align=justPhotos?edge:span===10?0:x/(10-span);
  const left=margin+(live-width)*align;
  sections.push({items,left,width,dual,drop:drop*t})
 }
 // Group adjacent photographs on the same baseline. A large original
 // and its smaller studies get separate columns, captions stay attached.
 const picture=g=>g.find(b=>b.role==='image');
 if(photos>1){
  for(let i=0;i<units;){
   let j=i+1;
   const photo=picture(groups[i]);
   while(j<units&&!!picture(groups[j])===!!photo)j++;
   if(photo&&j>i+1){
    const pile=groups.slice(i,j);
    const main=photo.h*photo.w>2*Math.max(...pile.slice(1).map(g=>picture(g).h*picture(g).w));
    const columns=main?[pile[0],pile.slice(1).flat()]:[];
    if(!main){
     const perLane=Math.ceil(pile.length/3);
     for(let k=0;k<pile.length;k+=perLane)columns.push(pile.slice(k,k+perLane).flat())
    }
    const laneGap=.028+.023*t;
    const free=live-laneGap*(columns.length-1);
    const share=main?.49+(.15+.12*rand(3))*t:(1+.46*t)/columns.length;
    const right=edge===1;
    let offset=margin;
    const lanes=columns.map((items,k)=>{
     const width=free*(k?(1-share)/(columns.length-1):share);
     const left=right?1-offset-width:offset;
     const count=items.filter(q=>q.role==='image').length;
     const lane={items,left,width,limit:(.275+.22*t)/count};
     offset+=width+laneGap;
     return lane
    });
    sections.push({lanes})
   }else if(photo&&j<units&&photo.h>.22&&photo.w*(wide?2:1)<photo.h){
    // A portrait followed by its commentary can share a horizontal band.
    // This leaves the following figure and article at a readable size.
    const w=live*(.24+(.10+seed*.12)*t);
    const lanes=[{items:groups[i],left:margin,width:w,limit:.41},
     {items:groups[j],left:margin+w+gutter,width:live-w-gutter}];
    sections.push({lanes});j++
   }else zone(i,j,edge?0:2,8);
   i=j
  }
 }else switch(scheme){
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
 const lift=keys?.[5] ? .62*rand(5) : scheme===4||scheme===7 ? .62 : scheme===8 ? .28 : .05;
 const minimum=Math.max(2,s.widows||1);
 // Set a measure for display type independently of the body fitting pass.
 // At the upper end the longest word can almost span the trim. The line
 // budget caps long titles, and small or manually sized titles still fit.
 const titleScale=1.38+(5.6+1.3*type)*t;
 let displayPt=0;
 if(hero&&!number&&!display&&!hero.edit.size&&push){
  const width=Math.min(hero.edit.width||titleWidth,titleWidth)*W;
  const limit=width/Math.max(1,...hero.tokens.map(w=>hero.measure(w)));
  const ratio=register?.79+.205*clamp(opt.level-1):.68+.30*clamp(opt.level-1);
  let trial=Math.min(H*(.076+.019*type+.038*clamp(opt.level-1)),limit*ratio);
  const room=H*(register?.245+.06*clamp(opt.level-1):.25+.095*clamp(opt.level-1));
  for(let n=0;n<6;n++){
   let count=0,k=0;
   while(k<hero.tokens.length){count++;k=breakWords(hero.tokens,k,width/trial,hero.measure).next}
   if(trial*count*(hero.edit.leading||107)/100<=room)break;
   trial*=.84
  }
  displayPt=trial*push
 }
 function rows(items,width,size,limit){
  const list=[];
  for(const [i,b] of items.entries()){
   const prev=items[i-1];
   if(b.role==='image'){
    const ratio=b.w*(wide?2:1)/b.h;
    const maxHeight=limit??Math.min(.78,Math.max(.17,b.h)*(.68+(.76+rand(3)*.42)*t)/Math.sqrt(photos));
    const height=Math.min(width/ratio,justPhotos?.39+.42*t:maxHeight)*Math.min(1,size/target);
    const dx=(width-height*ratio)*(limit?.5:edge);
    list.push({b,height,width:ratio*height,dx,gap:prev?smallGap*size/H:0});
    continue
   }
   const {edit,head,note}=b;
   const width1=Math.min(edit.width||width,width);
   const secondary=head?1.12+(b.text.length<60?1.25:.64)*t:note ? .76 : 1;
   let gap=smallGap;
   if(!prev||b.role==='body'&&prev.role==='body'&&/^\p{Ll}/u.test(b.text))gap=0;
   else if(prev.head)gap=.41;
   else if((note||limit)&&prev.role==='image')gap=.29;
   let n=0;
   const start=list.length;
   const parts=b.lead&&b.lead<b.tokens.length?[b.tokens.slice(0,b.lead),b.tokens.slice(b.lead)]:[b.tokens];
   for(const [p,words] of parts.entries()){
    const lead=p===0&&b.lead;
    const style=lead?b.leadStyle:b.style,measure=lead?b.leadMeasure:b.measure;
    const measurePt=width1*W*(1-(n?0:edit.indent||0));
    let pt=size*(lead?b.leadScale:secondary)*(head?factor:1);
    if(b===number){
     pt=measurePt/Math.max(1,measure(b.text))*(.4+.60*t)*Math.sqrt(Math.min(1,size/target))*factor
    }else if(b===hero){
     pt=Math.max(size*titleScale,displayPt*Math.min(1,size/(body*.56)))*factor;
     if(display){
      const full=measurePt/Math.max(1,measure(b.text));
      pt=Math.max(pt,Math.min(H*.30,full)*(.25+.75*t*(1.36-.36*t))*Math.sqrt(Math.min(1,size/target))*factor)
     }
    }
    if((head||lead)&&!edit.size){
     const longest=words.reduce((m,w)=>Math.max(m,measure(w)),.01);
     pt=Math.min(pt,measurePt/longest)
    }
    pt=edit.size||pt;
    const step=edit.leading||(head?107:note?118:lead&&(!s.lead||s.lead===124)?111:leading);
    const advance=pt/H*step/100;
    const tokens=bookTokens(words,width1*W/pt,measure);
    let cursor=0;
    do{
     const indent=n?0:edit.indent||0;
     const line=breakWords(tokens,cursor,width1*(1-indent)*W/pt,measure);
     const space=n?(cursor?0:.62*t):gap;
     list.push({b,style,measure,pt,step,height:advance,gap:space*size/H,text:line.text,last:line.last,n:n++,width:width1*(1-indent),dx:width1*indent});
     cursor=line.next
    }while(cursor<tokens.length)
   }
   // Reserve descenders at the end without changing the baseline interval.
   const last=list.at(-1);
   last.height=Math.max(last.height,last.pt*1.055/H);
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
   let lanes;
   if(section.lanes){
    lanes=section.lanes.map(({items,left,width,limit})=>({left,width,list:rows(items,width,size,limit)}))
   }else{
    const {items,dual,drop}=section;
    // Before reducing the reading size, spend the unused outer measure.
    const recover=clamp((.89-size/body)*3.2,0,.92);
    const width=stageLerp(section.width,live,recover*(1-.46*push));
    const left=stageLerp(section.left,margin,recover*(1-.46*push));
    const column=(width-gutter)/2;
    const a=rows(items,dual?column:width,size);
    const cut=dual&&divide(a,drop);
    if(cut){
     const b=a.splice(cut);
     lanes=[{left,width:column,list:a},{left:left+column+gutter,width:column,list:b,drop}]
    }else lanes=[{left,width,list:dual?rows(items,width,size):a}]
   }
   const h=Math.max(...lanes.map(q=>span(q.list)+(q.drop||0)));
   const gap=i?size/H*(.85+t*(1.1+air)):0;
   strips.push({lanes,h,gap});height+=gap+h
  }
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
     images.push({...input.images[from],from,x:x+r.dx,y,w:r.width,h:r.height})
    }else{
     const style={...r.style,size:r.pt};
     if(b===hero&&r.n&&r.count===2&&push>.65&&!b.edit.align&&[1,3,5,7,8,11].includes(scheme)){
      style.align=edge===1?'left':'right'
     }
     const q=layoutTextLine(r.text,style,page,x+r.dx+(b.edit.dx||0),y+(b.edit.dy||0),r.width,r.last,r.measure);
     Object.assign(q,{blockId:b.rows[0],rowNo:r.n,frameNo:fi,role:b.role,printLeading:r.step});
     lines.push(q)
    }
    y+=r.height
   }
  }
  // A repeated register heading can sit between two groups or at the
  // foot. Paint in reading order, retaining source IDs and PDF extraction.
  const order=strips.map((_,i)=>i);
  if(register&&push>.6&&strips.length>1){
   const slot=[0,1,0,2,0,1,2,0,1,1,0,2][scheme];
   if(slot){
    const heading=order.shift();
    order.splice(slot===1?1:order.length,0,heading)
   }
  }
  const gaps=strips.slice(1).map(strip=>strip.gap+pads);
  for(const [j,i] of order.entries()){
   if(j)y+=gaps[j-1];
   strips[i].y=y;y+=strips[i].h
  }
  for(const strip of strips){
   y=strip.y;
   for(const lane of strip.lanes)place(lane.list,lane.left,y+(lane.drop||0),lane.width);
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
