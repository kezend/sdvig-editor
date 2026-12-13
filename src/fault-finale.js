// The end plate is based on the old 59/41 poster/outline spread.  All
// measurements are in sheet coordinates. Never sample the PDF page canvas.
function faultDepth(s){
 if(s.variant||s.flow==='warp'||s.read==='on')return 0;
 const p=faultShare(s)*s.power/100;
 // Release the old diagonal before the first complete new form.
 const k=phaseAt(p,.49,1);
 return p>=.80?1:stageLerp(k,1,phaseAt(p,.72,.8))
}
function faultFinal(u,buf,state,list,k){
 const page=baseSize(u),ratio=page.w/page.h,joined=!!u.prev;
 const prefix=originKey(u),s=state,over=clamp(s.power/100-1);
 const photo=[],press=[],copy=[],finish=[],paper=livePaper(s);
 const ink=s.inkArt||'#121212',red=s.inkHead||'#ed0906',rust=s.inkBody||'#b82821';
 const score=faultScore(s),motion=(score||s.faultKey)&&faultMoves(score,ratio,ink,red,paper,s),marks={};
 const serif=s.applyHead||s.headFamily!=='Onest'?s.headFamily:'Literata';
 const roman=s.applyBody?s.bodyFamily:'Literata';
 const bodyFace=s.bodyFamily||'Onest';
 const lines=list.filter(q=>q.type==='text'&&q.role!=='accent'),images=list.filter(q=>q.uid&&q.type==='image');
 const raw=u.prev?u.prev.map((c,i)=>leafBuffer(buf,u,i).input):[buf.input];
 const source=q=>raw[q.side||0]?.lines[q.blockId]||q;
 const half=q=>joined?q.side:+(source(q).x>=.5);
 const folios=lines.filter(q=>q.role==='folio'&&source(q).y>.8);
 const story=lines.filter(q=>q.role!=='folio'&&q.text.trim());
 const section=j=>story.filter(q=>half(q)===j);
 const pick=j=>{
  const a=section(j).filter(q=>/\p{L}/u.test(q.text));
  return a.find(q=>q.role==='head'&&source(q).y<.32)||a[0]
 };
 const A=pick(0)||story[0],B=pick(1)||story.find(q=>q!==A);
 const first=q=>q?.text.trim().match(/[\p{L}\p{M}\p{N}–-]{2,}/u)?.[0]||q?.text.trim().split(/\s/)[0];
 const cap=t=>s.headCase==='upper'?t.toLocaleUpperCase():s.headCase==='lower'?t.toLocaleLowerCase():t;
 const words=s.faultKey?faultWords(story,half,s.headWord):null;
 const title=cap(words?.[0]||s.headWord||first(A)||'');
 const second=cap(words?.[1]??(first(B)||A?.text.split(' ')[1]||title));
 const all=story.map(l=>l.text.trim()).join(' '),keys=section(0).filter(q=>q!==A&&/\p{L}/u.test(q.text)),next=section(1).filter(q=>q!==B&&/\p{L}/u.test(q.text));
 const longest=arr=>arr.slice().sort((a,b)=>b.text.length-a.text.length)[0];
 const bodyRuns=a=>{
  const grouped=new Map();
  for(const q of a)grouped.set(q.blockId,((grouped.get(q.blockId)||'')+' '+q.text).trim());
  return Array.from(grouped.values()).sort((a,b)=>b.length-a.length);
 };
 const paragraphs=bodyRuns(keys.filter(q=>q.role!=='note'));
 const left=paragraphs[0]||longest(story)?.text||all;
 const small=keys.filter(q=>q.role==='note'),rightNote=next.filter(q=>q.role==='note');
 const front=[small[0]?.text,left,...small.slice(1).map(q=>q.text),...paragraphs.slice(1),
   ...next.filter(q=>q.role!=='note'&&q.text.length>17).map(q=>q.text)].filter(Boolean).join(' ')||all;
 const extra=rightNote.map(q=>q.text).join(' ')||next.map(q=>q.text).join(' ')||left;
 const tail=next.filter(q=>q.role==='body').map(q=>q.text).join(' ')||small.map(q=>q.text).join(' ')||all;
 function rect(x,y,w,h,color,opacity=1){
  press.push({type:'rect',x,y,w,h,color,opacity})
 }
 function run(name,text,x,baseline,w,px,color,props={}){
  if(!text?.trim()||!(w>0&&px>0))return;
  const liveName=(props.stroke?'tear-':'orn-12-')+'end-'+name;
  const q={type:'text',role:'accent',uid:prefix+'#'+liveName,liveName,text,x,baseline,w,px,color,
   font:'Onest',weight:400,tracking:0,angle:0,opacity:1,...props};
  q.h=px*1.06;q.y=baseline-px*.82;
  q.sx=w*ratio/Math.max(.0001,copyMeasure(q.font,q.weight,q.tracking)(text)*px);
  press.push(q)
 }
 function chunks(t,n){
  if(!t)return [];
  const out=[];let row='';
  for(const word of glueWords(t.trim().split(/\s+/u),s.glue)){
   if(row&&row.length+word.length>n){out.push(row);row=''}
   row+=(row?' ':'')+word
  }
  if(row)out.push(row);
  return out
 }
 const sample=(i,n=62)=>{
  if(!all)return '';
  const start=(i*31)%all.length;
  return all.repeat(2+Math.ceil(n/all.length)).slice(start,start+n)
 };
 // Change geometry during the last part of the slider. At 100 the cuts
 // coincide with the old layout. Past 100 they continue beyond the fold.
 const move=(a,b)=>stageLerp(a,b,k);
 function moveRun(q,target){
  const result={...q,...target,justify:false};
  for(const key of ['x','y','w','h','px','baseline','angle','opacity']){
   if(target[key]!=null)result[key]=move(q[key]??(key==='opacity'?1:0),target[key])
  }
  if(q.type==='text'){
   result.sx=result.w*ratio/Math.max(.0001,copyMeasure(result.font,result.weight,result.tracking)(q.text)*result.px)
  }
  return result
 }
 // Keep actual photo IDs in the display list. The live inspector uses
 // the original image when replacing, cropping or cancelling a filter.
 const bw=s.on.bw?clamp(s.v.bw/100)*k:0;
 for(let j=0;j<2;j++){
  const pics=images.filter(q=>joined?q.side===j:(q.x>=.5)===!!j);
  const isSquare=p=>-Math.abs(Math.log((p.bitmap.width||1)/(p.bitmap.height||1)));
  const weight=p=>p.bitmap.width;
  pics.sort((a,b)=>weight(b)-weight(a));
  if(!j&&pics.length>2){
   const index=pics.slice(1).reduce((m,p,i)=>isSquare(p)>isSquare(pics[m])?i+1:m,1);
   pics.splice(1,0,pics.splice(index,1)[0])
  }
  for(const [i,p] of pics.entries()){
   const lane=i%3,row=Math.floor(i/3),total=Math.max(1,Math.ceil(pics.length/3)),extraRows=Math.max(1,Math.ceil((pics.length-2)/2));
   const box=j?[.717+lane*.046,.345+row*.185/total,.045,.182/total]:
    i===0?[.001,.355,.355,.164]:i===1?[.349,.343,.104,.152]:
    [.002+.407*((i-2)%2),.519+Math.floor((i-2)/2)*.227/extraRows,.046,.227/extraRows];
   const [x,y,w,h]=box;
   const v=moveRun(p,{x,y,w,h,angle:!j&&i===1?11:0,opacity:j?.23:i>1?.78:1});
   motion?.picture(v,j,i,pics.length);
   const protectedPhoto=(spreadParts(u)?.[j]?.s.protectPhotos??s.protectPhotos);
   if(protectedPhoto){
    v.opacity=1;v.bitmap=p.sourceBitmap||p.bitmap;
    const aspect=(v.bitmap.width/v.bitmap.height)/ratio;
    const w2=Math.min(v.w,v.h*aspect),h2=w2/aspect;
    v.x+=(v.w-w2)*.5;v.y+=(v.h-h2)*.5;v.w=w2;v.h=h2
   }else if(bw){
    v.sourceBitmap=p.bitmap;v.photoGray=bw*100;
    v.photoRatio=(motion?v.w:w)*ratio/(motion?v.h:h);
    v.bitmap=livePhoto(p.bitmap,{w:motion?v.w:w,h:motion?v.h:h,crop:100,gray:bw*100,contrast:108,panX:0,panY:0},ratio)
   }
   photo.push(v)
  }
 }
 // Large display type, negative strip, and short rubrics.
 const zoom=(s.headScale||100)/100,display={font:serif,weight:s.headWeight||400,tracking:(s.headTrack||0)/10+(s.headSpace||0),angle:(s.headTilt||0)*.3};
 const indent=over*.088;
 rect(0,.545,.456,.173,ink);
 const reverse=chunks(left,30);
 for(let i=0;i<5;i++){
  let str=reverse[i%reverse.length]||'';
  if(str.length<19&&reverse.length>1)str+=' '+reverse[(i+1)%reverse.length];
  run('black-'+i,str,-.046,.575+i*.033,.502,.031,'#fff',{font:bodyFace,clip:[0,.545,.455,.173]})
 }
 marks.display=press.length;
 run('title',title,-.084-indent,.231,.586*zoom+indent*2,.26*zoom,red,display);
 run('sub',second?'['+cap(second.toLowerCase())+']':'',-.202-indent,.459,.877*zoom+indent*2,.227*zoom,red,
   {...display,clip:[0,.333,.508,.18]});
 const redRows=chunks(front,Math.max(36,Math.min(50,Math.ceil(front.length/13)+2)));
 redRows.slice(0,13).forEach((t,i)=>{
  const wid=i===redRows.length-1?Math.min(.538,.0114*t.length):.505+.028*Math.sin(i*2.1);
  run('prose-'+i,t,.499+(i%4===0?-.002:0),.055+.027*i,wid,.0245,rust,{font:roman,weight:s.bodyWeight||400})
 });
 for(const [i,t] of [extra,tail].entries()){
  const rows=chunks(t,Math.max(22,Math.min(60,Math.ceil(t.length/2)+1)));
  rows.slice(0,2).forEach((txt,r)=>{
   const width=Math.min(.545,.0131*txt.length);
   run('rubric-'+i+'-'+r,txt,(i?.75:.208)-width/2,(i?.77:.851)+r*.024,width,.0215,rust,{font:roman})
  })
 }
 // White cuts in the poster produce two independent, stepped silhouettes.
 marks.towers=press.length;
 const stops=[.013,.047,.247,.282,.423,.497,.575,.69,.75,.866,.97];
 const xs=[.172,.182,.126,.081,.08,.081,.096,.096,.132,.134];
 const xe=[.267,.279,.332,.332,.34,.333,.333,.346,.269,.273];
 const rs=[.704,.716,.704,.704,.711,.681,.694,.694,.674,.678];
 const re=[.815,.827,.874,.854,.861,.898,.894,.885,.811,.825];
 for(let i=0;i<xs.length;i++){
  const a=stops[i],h=stops[i+1]-a;
  const l=xs[i]+Math.sin(i*1.7)*indent,r=rs[i]+Math.sin(i*2.9)*indent;
  rect(l,a,xe[i]-l,h,paper);rect(l,a,xe[i]-l,h,ink,[.16,.15,.105,.073,.11,.12,.12,.124,.087,.078][i]);
  if(a<.422||a>.735)rect(r,a,re[i]-r,h,paper);
  rect(r,a,re[i]-r,h,ink,[.14,.13,.16,.11,.11,.095,.13,.11,.14,.08][i])
 }
 // Enlarged grey character fragments and diagonal chords.
 const stroke=(x,y,X,Y,w,alpha,clip)=>press.push({type:'line',points:[[x,y],[X,Y]],color:ink,stroke:w,opacity:alpha,clip});
 stroke(.09,1.04,.36,.742,.071,.18,[.055,.75,.213,.25]);
 stroke(.122,.64,.36,.337,.085,.18,[.13,.3,.202,.39]);
 stroke(.216,.642,.322,.515,.055,.115,[.14,.4,.193,.27]);
 stroke(.182,.857,.246,.857,.118,.045,[.13,.76,.127,.20]);
 stroke(.08,.979,.221,.979,.015,.29,[.064,.97,.18,.02]);
 stroke(.098,.973,.216,.973,.002,1);
 stroke(.623,.973,.694,.973,.002,1);
 run('loop',[...second,...title].find(c=>/[оОoO0]/u.test(c))||second[1]||title[0]||'0',.675,.241,.14,.564,ink,{weight:700,opacity:.16,clip:[.71,0,.111,.248]});
 run('foot',title[1]||second[0]||'4',.672,.967,.154,.629,ink,{weight:600,opacity:.1,angle:-7,clip:[.698,.583,.125,.387]});
 stroke(.71,.059,.863,.49,.05,.105,[.708,.03,.176,.49]);
 stroke(.764,.748,.811,.53,.05,.09,[.69,.476,.166,.391]);
 // Narrow, shifting strips of outline type. Keep all words as glyphs.
 for(let i=0;i<25;i++){
  const y=.016+i*.039;
  const x=i<6?.25:i<13?.186-(i-6)*.008:i<17?.135:Math.min(.247,.171+.019*(i-17));
  const width=Math.max(.022,Math.min(.255-x+.01*Math.cos(i*.9),.117));
  const op=i<6?.16:i<17?.52:.28;
  rect(x,y,width,.037,ink,op);
  run('echo-'+i,sample(27-i,11),x-.014,y+.03,.201,.037,'#ffffff',
   {weight:500,stroke:.00085,opacity:.97,clip:[x,y,width,.037]});
  if(i<5||i>=19){
   const right=i<5?.708:.677,wide=i<5?.043:.076;
   rect(right,y,wide,.037,ink,.11);
   run('reflection-'+i,sample(i+1,8),right-.015,y+.028,.137,.029,'#fff',{stroke:.00065,opacity:.81,clip:[right,y,wide,.037]})
  }
 }
 // White print on three stepped, vertically cut black strips.
 for(const [i,[x,top,bottom]] of [[.182,.013,.247],[.136,.247,.498],[.107,.498,.69]].entries()){
  rect(x,top,.031,bottom-top,ink,.99);
  for(let m=0;m<4;m++){
   const len=(bottom-top)/ratio;
   run('rail-'+i+'-'+m,sample(i*4+m,44),x+.0063+m*.00742,bottom,len,.0092,'#fff',
     {angle:-90,font:bodyFace,clip:[x,top,.031,bottom-top]})
  }
 }

 // Keep the complete reading order at the end of the display list. The
 // narrow right-hand column contains the source, not a picture of text.
 // For bound leaves the left story stays on the left, inside the grey cut.
 function column(set,x,w,y0,y1,count,n,side){
  const step=(y1-y0)/Math.max(count,set.length);
  const limit=Math.max(count,set.length);
  for(let i=0;i<limit;i++){
   const y=y0+step*i;
   const q=set[i],short=side===1&&y>.493&&y<.748;
   const tx=x+(side===1?.005*Math.floor(i/14)%.013:0)+(short?-.019:0);
   const width=w*(y<.247&&side===1?.57:1)+(short?.014:0);
   const str=q?.text||sample(i+1,n);
   if(!str)continue;
   const font=q?.font||bodyFace,weight=q?.weight||400,tracking=q?.tracking||0;
   const em=copyMeasure(font,weight,tracking)(str);
   const size=Math.min(.0074*(s.bodyPt||13)/13,step*.96,width*ratio*1.53/Math.max(em,.02));
   const len=Math.min(width,em*size*1.2/ratio);
   const color=s.inkBody||ink;
   if(q){
    const baseline=y+size*.84;
    const v=moveRun(q,{x:tx,y,w:len,h:size*1.06,px:size,baseline,angle:0,color:q.role==='head'&&s.inkHead||color,opacity:1});
    copy.push(motion?motion.column(v,side,i):v)
   }else if(short){
    run('index-a-'+side+i,str.slice(0,22),tx,y+step*.82,width*.4,step*.92,color,{font,opacity:.59});
    run('index-b-'+side+i,str.slice(22),tx+width*.57,y+step*.82,width*.43,step*.92,color,{font,opacity:.59})
   }else{
    run('index-'+side+'-'+i,str,tx,y+step*.82,width*(.9+.09*Math.sin(i*1.3)),step*.92,color,{font,opacity:.59})
   }
  }
 }
 marks.columns=press.length;
 const content=lines.filter(q=>!folios.includes(q));
 const leftRows=joined?content.filter(q=>!q.side):[];
 if(leftRows.length){
  rect(.251,.277,.081,.454,paper,.47);
  column(leftRows,.253,.074,.287,.724,Math.max(5,leftRows.length),45,0)
 }
 column(joined?content.filter(q=>q.side):content,.722,.13,.194,.799,88,57,1);
 for(const [j,q] of folios.entries()){
  const x=(joined?q.side:j%2)?.833:.114;
  copy.push(moveRun(q,{x,y:.954,baseline:.966,w:.016,h:.014,px:.013,angle:0,font:roman,color:rust,opacity:1}))
 }
 if(!images.length&&!lines.length)return list;
 // Deterministic grain is the only bitmap other than the extracted assets.
 // Reuse the same print-effect controls and white/coloured paper handling.
 const e=Math.min(2200,Math.max(buf.input.canvas.width,buf.input.canvas.height));
 const fx={...s,on:{...s.on,bw:false,hand:false},mask:null,protect:true};
 for(const g of [0,2])for(const [key] of GROUPS[g][2])fx.on[key]=false;
 const mask=graphicMask(s);
 const replay=faultPlateReplay(e,ratio,paper,fx);
 const {bitmap,generated}=replay(mask);
 rememberPlate(bitmap,mask,replay);
 const bg={type:'image',bitmap,generated,printBacking:true,separateArt:paper!=='#ffffff'&&paper!=='#fff',x:0,y:0,w:1,h:1,background:true,opacity:s.paper==='vellum'?.36:1};
 if(k<1){
  for(const q of list){
   if(q.uid&&q.role!=='accent')continue;
   finish.push({...q,opacity:(1-k)*(q.opacity??1)})
  }
  bg.opacity*=k
 }
 if(motion)motion.forms(press,marks);
 finish.push(bg,...(motion?.ground()||[]),...photo);
 for(const q of press){
  if(k<1){
   const l=q.x??q.points?.[0][0]??0;
   const t=l<.47?.216:.785;
   const scale=.16+.84*k;
   finish.push({...livePlace(q,t*(1-scale),.5*(1-scale),scale,scale),opacity:(q.opacity??1)*k})
  }else finish.push(q)
 }
 if(s.noDup){
  // Give the original lines the display and reading positions themselves.
  // Keep block IDs, photo objects and side ownership unchanged.
  copy.length=0;
  for(let j=0;j<2;j++){
   const head=j?B:A,indices=lines.filter(q=>half(q)===j);
   const body=indices.filter(q=>q!==head&&!folios.includes(q));
   const lane=joined?gutter(u):.5,l=j?lane:0,width=j?1-lane:lane;
   const put=(q,x,y,w,h,color,font=q.font,maxSize=.04,weight=q.weight)=>{
    const em=copyMeasure(font,weight,q.tracking||0)(q.text);
    const px=Math.min(h*.91,maxSize,w*ratio*1.23/Math.max(.01,em));
    const n=Math.min(w,px*em/ratio);
    copy.push(moveRun(q,{x,y,w:n,h:px*1.05,px,baseline:y+px*.81,color,angle:0,weight,font,opacity:1}))
   };
   if(head&&indices.includes(head)){
    const frame=[l+width*.022,.027,width*.953,.238];
    put(head,...(motion?motion.once(frame,j,'head',0,1):frame),!j&&motion?.invert?paper:red,serif,.223,s.headWeight||400)
   }
   const from=j?.284:.556,to=j?.923:.935;
   const darkCount=j?0:Math.ceil(body.length*.42);
   for(let i=0;i<body.length;i++){
    const q=body[i],inv=i<darkCount;
    const gap=j?(to-from)/body.length:inv?.15/darkCount:.17/(body.length-darkCount);
    const y=j?from+i*gap:inv?from+i*gap:.765+(i-darkCount)*gap;
    const col=inv?'#fff':!j&&motion?.invert?paper:q.role==='head'?red:rust;
    if(inv&&i===0){
     const [x,y,w,h]=motion?.band||[l,.542,width*.917,.177];
     finish.push({type:'rect',x,y,w,h,color:ink})
    }
    const frame=[l+width*.032,y,width*(inv?.849:.925),gap];
    const loc=motion?motion.once(frame,j,inv?'black':'body',inv?i:i-darkCount,inv?darkCount:body.length-darkCount):frame;
    put(q,...loc,col,q.font,Math.min(.04,1.5*(s.bodyPt||13)/page.h));
    // The type and the photographic plates move independently. Keep
    // single-copy text legible where a moving block of ink passes behind it.
    if(motion&&!inv){
     const v=copy.at(-1);
     finish.push({type:'rect',paperBand:true,bandRows:[v.uid],x:v.x-.001,y:v.y-.0004,w:v.w+.002,h:v.h+.0008,
      color:!j&&motion.invert?ink:paper,opacity:motion.guard})
    }
   }
   folios.filter(q=>half(q)===j).forEach((q,n)=>put(q,l+width*(.2+n*.14),.951,width*.113,.025,rust,roman,.015))
  }
 }
 const pen=faultPen(k,ink);
 if(s.inkArt)for(const q of pen)q.color=s.inkArt;
 if(s.faultKey&&!s.noDup&&k===1&&!(mask&2)){
  // Cut the small type out of the poster in steps, following the
  // line endings. Keep the large text and the paper as separate objects.
  const strength=score?score.at(1,0,0,0,0,0):1;
  if(strength){
   const rows=copy.filter(q=>q.role!=='folio');
   for(const j of [0,1]){
    const column=rows.filter(q=>q.side===j);
    for(let i=0;i<column.length;i+=7){
     const lines=column.slice(i,i+7);
     const x=Math.min(...lines.map(q=>q.x))-.003;
     const end=Math.max(...lines.map(q=>q.x+q.w))+.003;
     const y=lines[0].y-.002,nextRow=column[i+7];
     const bottom=nextRow?nextRow.y-.002:lines.at(-1).y+lines.at(-1).h+.002;
     finish.push({type:'rect',paperBand:true,bandRows:lines.map(q=>q.uid),x,y,w:end-x,h:bottom-y,color:paper,opacity:strength*((j||!joined) ? .84 : .55)})
    }
   }
  }
 }
 return finish.concat(motion?motion.pen(pen):pen,copy)
}

function faultPlateReplay(e,ratio,paper,fx){
 return mask=>{
  const stock=canvas(e*Math.min(1,ratio),e*Math.min(1,1/ratio)),ctx=stock.getContext('2d');
  ctx.fillStyle=fx.multiPlate12?'#fff':paper;ctx.fillRect(0,0,stock.width,stock.height);
  const settings=graphicEffects(fx,mask);
  const bitmap=mask!==7&&countOn(settings)?paint({canvas:stock,images:[],lines:[]},settings):stock;
  if(fx.multiPlate12)separatePaper12(bitmap);
  const shapes=settings.on.bar||[1,3,4].some(g=>GROUPS[g][2].some(([key])=>settings.on[key]));
  const marks=GROUPS[6][2].some(([key])=>key!=='bar'&&settings.on[key]);
  return {bitmap,generated:shapes?'shapes':marks?'marks':'texture'}
 }
}
