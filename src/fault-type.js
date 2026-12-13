// A narrow setting for the title in the break between frames. The slip of
// the baseline, the printer's proofs and the fracture are separate objects.
// All measurements below are physical points until the final placement.
function faultType(s,env,opt,lines){
 const items=[],stage=opt.stage,level=opt.level;
 if(!stage||!(level>0)||!lines.length)return items;
 const {w:W,h:H}=env.page;
 const [x,y,w,h]=stage,landscape=w*W>=h*H;
 const L=landscape?w*W:h*H,D=landscape?h*H:w*W;
 if(Math.min(L,D)<2)return items;
 const clamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v));
 const t=clamp(level),over=clamp(level-1),pace=clamp(level*1.4),side=env.side||0;
 const smooth=(lo,hi)=>{const v=clamp((level-lo)/(hi-lo));return v*v*(3-2*v)};
 const use=s.variant||s.seed||839;
 let state=(Math.imul(use^Math.imul(env.folio||1,0x9e3779b9),0x5bd1e995)+side*97)>>>0||3;
 const rnd=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296};
 const ax=clamp((s.axis||0)/100,-1,1);
 rnd();rnd();
 const flip=rnd()>.5,below=rnd()>.48;
 const alternate=!!s.variant,style=alternate?((s.variant>>>0)+side)%4:0;
 const sideInk=flip?1:-1,drift=below?1:-1;
 const red=s.inkHead||s.spot||'#cb231b',black=s.inkArt||'#131314';
 const grey=s.inkArt||'#4a4949',white='#fffefd';
 const setCase=v=>s.headCase==='upper'?v.toUpperCase():s.headCase==='lower'?v.toLowerCase():v;
 const family=s.headFamily||'Onest',body=s.bodyFamily||'Onest';
 const bold=s.headWeight||([500,600,700][Math.floor(rnd()*3)]);
 const tracking=clamp((s.headSpace||0)+(s.headTrack||0)/10-(s.headSpace||s.headTrack?0:5),-11,90);
 // Prefer an actual heading or a two-word phrase in the copy. Join soft
 // wraps before choosing words; a column change must not cut an accent.
 const plain=role=>joinBlockText(lines.filter(r=>role?r.role===role:r.role!=='folio')).replace(/https?:\/\/\S+/gu,' ');
 const heading=plain('head'),matter=plain('body')||plain(null);
 const token=/\p{L}[\p{L}\p{M}\d]*[‐‑-]?[\p{L}\p{M}\d]*/gu;
 const words=(heading||matter).match(token)||[];
 const samples=(matter.match(token)||words);
 const weak=q=>/^(?:таких|такие|такая|такой|этой|этот|этого|того|своего|своей|этих|только|после|одной|одном|одних|другой|других|одинаково|более|менее|между|однако|чтобы|когда|потому|какие|почему|котор[а-яё]*|можно|достаточно|оста[её]тся|должн[а-яё]*|прич[её]м|сразу|хотя|если|даже|тогда|вместо|несколько|вместе|здесь|кажд[а-яё]*|будет|будут)$/iu.test(q);
 const allowed=q=>q&&q.length>=4&&q.length<=16&&!weak(q);
 let phrases=[];
 if(s.headWord?.trim())phrases=[s.headWord.trim()];
 else{
  const fallback=words.find(allowed)||words.find(q=>q.length>1)||words[0];
  if(!fallback)return items;
  const pair=words.slice(0,40).findIndex((q,i)=>allowed(q)&&allowed(words[i+1])&&q.length+words[i+1].length<=20&&!/[еюуя]т(?:ся)?$/iu.test(words[i+1])&&
   (heading||!/^\p{Lu}/u.test(words[i+1]))&&
   /(?:ый|ий|ой|ые|ие|ая|яя|ое|ее|ых|их|ого|его|ую|юю|ом|ем|ей|ым|им|ыми|ими)$/iu.test(q));
  if(heading&&pair<0){
   const a=words.indexOf(fallback),n=words[a+1];
   phrases=allowed(n)&&n.length+fallback.length<=20?[fallback,n]:[fallback]
  }else phrases=pair>=0?[words[pair],words[pair+1]]:[fallback]
 }
 if(opt.form!=null&&!s.headWord?.trim()&&heading){
  // A short title is a better anchor than a long adjectival pair in
  // a later caption. Answer the facing title with its final word.
  const title=words.slice(0,7).filter(q=>q.length>2);
  if(title.length){
   if(env.spread)phrases=[env.side?title.at(-1):title[0]];
   else phrases=title.slice(0,title[0].length+(title[1]?.length||0)<=17?2:1)
  }
 }
 phrases=phrases.map(setCase);
 if(opt.form!=null)return faultPoster(s,env,opt,phrases,samples,rnd);
 const read=(value,font=family,weight=bold,tr=tracking)=>Math.max(.15,copyMeasure(font,weight,tr)(value));
 // Coordinate system along the longer side of the free frame. Set vertical
 // marginalia from bottom to top without rasterising any glyphs.
 const point=(a,b)=>landscape?[x+a/W,y+b/H]:[x+b/W,y+h-a/H];
 function box(a,b,ww,hh,color,opacity=1){
  const [px,py]=point(landscape?a:a+ww,b);
  items.push({type:'rect',x:px,y:py,w:(landscape?ww:hh)/W,h:(landscape?hh:ww)/H,color,opacity,clip:stage})
 }
 function run(liveName,value,a,base,width,size,color,style={}){
  if(!value||!(width>.15&&size>.1))return;
  const font=style.font||family,weight=style.weight||bold,tr=style.tr??tracking;
  const [px,baseline]=point(a,base);
  items.push({type:'text',role:'accent',liveName,text:value,x:px,y:baseline-.82*size/H,
   baseline,w:width/W,h:1.055*size/H,px:size/H,font,weight,tracking:tr,
   sx:width/(read(value,font,weight,tr)*size),color,justify:false,angle:landscape?0:-90,clip:stage,
   ...(style.stroke?{stroke:style.stroke/H}:{}),...(style.opacity!=null?{opacity:style.opacity}:{})})
 }
 const wide=L/D,press=clamp(.35+(s.headScale||100)*.0065,.68,1.25);
 // Move whole words around the seam. Keep each editable as one string.
 const noise=clamp(1+(s.density||0)/120,.3,1.85);
 const stamps=smooth(.055,.30);
 const stampWidth=L*(.172+.044*rnd()+.045*t),stampX=(flip?.98*L-stampWidth:.02*L);
 const spread=clamp(.38+.25*pace+.32*t+.04*over+(style===1?.20:style===2?-.052:.00),.41,.96);
 const offset=clamp(.05+.17*rnd()+.06*ax,.018,.29);
 const double=phrases.length>1&&wide<(style===1?3.35:5.8)&&D>44;
 const cap=(double?.49:.78)*(.61+.39*pace);
 const total=phrases.join(' ');
 const longest=Math.max(...phrases.map(q=>read(q)));
 const scaled=Math.min(cap*D,L*spread/(double?longest:read(total))/.60)*press;
 const em=Math.min(D*(double?.495:.88),scaled),height=em*.70;
 const xy=clamp((flip?.62:.38)+.18*ax+.17*(rnd()-.5),.16,.84);
 const strokePos=(.4+.19*rnd())*L;
 const word=phrases[phrases.length-1];
 const symbols=Array.from(word.replace(/\s/gu,''));
 const symbol=symbols[Math.floor(symbols.length*.47)];
 // Fine proof letter behind the type, followed by offset greyscale swatches.
 if(level>.36&&symbol){
  const sz=1.08*D,ww=Math.min(L*.42,sz*read(symbol)*1.22);
  const pos=clamp(strokePos-ww*(.5+.33*sideInk),L*.015,L*.985-ww);
  run('fault-outline',symbol,pos,.83*D,ww,sz,grey,{opacity:.90*smooth(.23,.85),stroke:Math.max(.5,D*.004)})
 }
 const small=clamp(Math.min(D*.10,L*.025),8,19);
 const omitted=new Set(phrases.map(q=>q.toLowerCase()));
 // Preserve small glue words in a quotation. Never build a sequence by
 // taking random words from unrelated sentences.
 const sheetWords=[];
 for(let j=0;j<samples.length;j++){
  let q=samples[j];
  while(q.length<=3&&j+1<samples.length)q+=' '+samples[++j];
  if(q.length>2&&q.length<=17)sheetWords.push(q)
 }
 const sampleStart=Math.floor(rnd()*Math.max(1,sheetWords.length-9));
 const proof=j=>sheetWords[j]||'';
 const odd=sheetWords.map((q,i)=>i).filter(i=>sheetWords[i].length<=12&&!omitted.has(sheetWords[i].toLowerCase()));
 const unshared=odd.filter(i=>i+4<=sampleStart||i>sampleStart+8);
 const strong=odd.filter(i=>allowed(sheetWords[i])&&!/\s/u.test(sheetWords[i])&&!/[еюуя]т(?:ся)?$/iu.test(sheetWords[i]));
 const nouns=strong.filter(i=>/^(?:форм[аыоу]|ритм|модел|контур|текст|строк|знак|букв|штрих|изображен|слово|цвет|точк|свет|алфавит|данн|пиксел|письмо|набор|стиль|метод|код$|узор|систем|рисунок|шрифт|шаг|кадр|птиц|лиц[ао]|портрет|фрагмент|экран|модул)/iu.test(sheetWords[i]));
 const choices=(t<.36?[nouns,strong,odd]:[strong.filter(i=>unshared.includes(i)),strong,unshared,odd]).find(q=>q.length)||[];
 if(level>.29&&small/D<.17&&sheetWords.length){
  const p=smooth(.29,.94),steps=Math.max(1,Math.min(sheetWords.length-sampleStart,9,Math.floor(D*.84/8),Math.ceil((9*p+3*over)*noise)));
  const row=Math.min(D*.87/steps,small*1.16);
  const start=D*(.03+.06*rnd());
  const from=strokePos-((flip?1:.2)*stampWidth);
  for(let j=0;j<steps;j++){
   const value=proof(sampleStart+j);
   const size=Math.min(row*.91,small);
   const ww=Math.min(stampWidth*1.04,read(value,body,500,0)*size*1.3);
   const xx=clamp(from+sideInk*(j/steps-.5)*D*.36+.06*D*rnd(),.02*L,L*.98-ww-size*.42);
   const yy=start+j*row;
   if(size<6||ww<1)continue;
   box(xx,yy,ww+size*.42,row,grey,p*(.32+.48*rnd()));
   run('fault-proof-'+j,value,xx+size*.17,yy+row*.8,ww,size,white,{font:body,weight:500,tr:0,opacity:p*.93})
  }
 }
 const longTitle=phrases.length===2&&!double;
 const baseFrac=L*.044*ax;
 const oneLine=clamp(D*xy+height*.49,.77*em,D-.23*em);
 const twoBase=clamp((D-em*1.49)*(.5+drift*.11)+em*.71,.77*em,D-1.02*em);
 function title(value,j){
  let width=Math.min(L*.963,L*(spread+(double?(j?.025:-.04):0)),read(value)*em*(1+.15*pace));
  const shift=clamp(.035+.17*t+.12*over+(style===2?.21:style===3?.10:0),0,.43);
  let left=clamp((L-width)*(flip?offset:1-offset)+sideInk*(j?shift:-.02)*L+baseFrac,.018*L,L*.982-width);
  let base=double?twoBase+em*(.865-.102*t-.072*over)*j:oneLine;
  if(longTitle){
   const parts=phrases.map(a=>read(a));
   const advance=parts[0]+parts[1]+.29+.15*t;
   const scale=Math.min(spread*L/advance,em*1.08);
   left=(L-scale*advance)*(flip?offset:1-offset)+(j?(advance-parts[1])*scale:0);
   width=parts[j]*scale;base+=em*(.075+.21*t)*(j?1:-1)*drift;
  }
  const weight=s.headWeight||(style===2?j?700:400:style===3?j?400:700:bold);
  run('fault-head-'+j,value,left,clamp(base,.77*em,D-.23*em),width,em,red,{weight})
 }
 phrases.forEach(title);
 // Small overprint made from live words on individual knock-out plates.
 if(stamps>0&&choices.length&&D>small*2.1&&stampWidth>small*2.5){
  const ink=choices[Math.floor(rnd()*choices.length)];
  const count=Math.max(1,Math.min(sheetWords.length-ink,4,Math.floor(D*.77/(small*1.16)),1+Math.floor(3.15*t+.7*over)));
  const step=small*1.16,top=below?D*.96-count*step:D*.042;
  for(let j=0;j<count;j++){
   const value=proof(ink+j);
   const ww=Math.min(stampWidth,read(value,body,500,0)*small+.67*small);
   const a=stampX+(flip?stampWidth-ww:0)-(j%2)*sideInk*small*1.28*t;
   const b=top+step*j;
   box(a,b,ww,step+.2,black,stamps);
   run('fault-stamp-'+j,value,a+small*.31,b+step*.77,ww-small*.63,small,white,{font:body,weight:500,tr:0,opacity:stamps})
  }
 }
 // A scratch, interrupted at the fault. It is a polyline in the PDF.
 if(level>.045){
  const points=[],n=96,amplitude=(.012+.056*t+.024*over)*D;
  const a=clamp(strokePos/L-.16,.05,.52),span=Math.min(1-a-.03,.32+.19*t+.12*over);
  for(let i=0;i<=n;i++){
   const p=i/n,impact=Math.exp(-Math.pow((p-.58)/.22,2));
   const shift=(.10+.80*p+.060*Math.sin(p*10))*D;
   const b=clamp((flip?D-shift:shift)+amplitude*(.16+impact)*(Math.sin(49*p)+.45*Math.sin(94*p)+.56*rnd()-.24),D*.02,D*.98);
   const xx=L*(a+p*span)+amplitude*(.35*Math.sin(63*p)+.26*rnd())*(.26+impact);
   points.push(point(xx,b))
  }
  items.push({type:'line',points,stroke:clamp(D*.0047,.50,1.5)/H,color:black,opacity:.9*smooth(.045,.32),clip:stage})
 }
 return items
}

// A separate printing form for each silhouette. Every word is a live
// glyph run, and each rule, knockout or arc is a vector primitive. Work in
// physical points along the longer axis of the reserved display window.
function faultPoster(s,env,opt,phrases,samples,rnd){
 const clip=opt.stage,[x,y,w,h]=clip,{w:W,h:H}=env.page;
 const vertical=w*W<h*H,L=vertical?h*H:w*W,D=vertical?w*W:h*H;
 const {sin,cos,PI,min,max}=Math,tau=PI*2;
 const ink=s.inkArt||'#141414',red=s.inkHead||s.spot||'#d51812',paper=opt.paper||'#fffefa';
 const k=opt.form,items=[],reply=env.spread&&env.side===1;
 const strength=min(1,opt.level),excess=min(1,max(0,opt.level-1));
 const spread=.72+.28*strength+.13*excess;
 const force=clamp((s.headScale||100)/100,.5,2.4);
 const heft=s.headWeight||(reply?[800,400,600,400,800,400,700,800,500,500,800,400]:[500,800,400,800,500,700,400,500,900,700,500,600])[k];
 const tracking=(s.headSpace||0)+(s.headTrack||0)/10+
  (s.headSpace||s.headTrack||s.applyHead?0:[-4,-6,5,-6,-3,0,-4,3,-7,-5,-2,-3][k]);
 const point=(a,b)=>vertical?[x+b/W,y+h-a/H]:[x+a/W,y+b/H];
 const common={clip};
 const plate=(u,v,a,b,color,opacity=1,type='rect',stroke=0)=>{
  if(stroke&&type==='rect'){
   const points=[[u,v],[u+a,v],[u+a,v+b],[u,v+b],[u,v]].map(([px,py])=>point(L*px,D*py));
   items.push({...common,type:'line',points,color,opacity,stroke:stroke/H});return
  }
  const [left,top]=point((vertical?u+a:u)*L,v*D);
  items.push({...common,type,x:left,y:top,w:(vertical?b*D:a*L)/W,h:(vertical?a*L:b*D)/H,color,opacity,stroke:stroke/H})
 };
 const path=(curve,color=ink,stroke=.8,opacity=1,n=80)=>{
  const points=Array.from({length:n+1},(_,i)=>{const [a,b]=curve(i/n);return point(a*L,b*D)});
  items.push({...common,type:'line',points,color,stroke:stroke/H,opacity})
 };
 const line=(x1,y1,x2,y2,color=ink,stroke=.8,opacity=1)=>path(t=>[x1+t*(x2-x1),y1+t*(y2-y1)],color,stroke,opacity,1);
 const rule=max(.42,min(2.2,D*.0061)),weight=rule*(1+strength*1.25);
 const pos=.5+(rnd()-.5)*.127+clamp((s.axis||0)/100,-1,1)*.07;
 let n=0;
 function text(value,cx,cy,width,em,color,angle=0,style={}){
  if(!value||s.noDup||width<=0||em<=0)return;
  const font=style.body?s.bodyFamily||'Onest':s.headFamily||'Onest';
  const weight=style.body?s.bodyWeight||400:heft;
  const tr=style.body?0:tracking;
  const a=(angle+(style.body?0:(s.headTilt||0)))*PI/180;
  const size=em*D*(style.body?1:force*spread),len=width*L*(style.body?1:Math.sqrt(force));
  const [left,baseline]=point(cx*L-.5*len*cos(a)-size*.345*sin(a),cy*D-.5*len*sin(a)+size*.345*cos(a));
  const utterance=String(value);
  const id=style.name||'detail-'+n++;
  items.push({...common,type:'text',role:'accent',liveName:'fault-'+id,text:utterance,x:left,y:baseline-.82*size/H,
   baseline,w:len/W,h:1.055*size/H,px:size/H,font,weight,tracking:tr,color,justify:false,
   sx:len/(max(.02,copyMeasure(font,weight,tr)(utterance))*size),angle:a*180/PI-(vertical?90:0),
   ...(style.stroke?{stroke:style.stroke/H}:{}),opacity:style.opacity??1})
 }
 const phrase=phrases.join(' '),first=phrases[0],second=phrases[1];
 const tall=phrases.length>1&&L/D<2.75;
 const main=(...args)=>text(phrase,...args);
 const glyph=Array.from(first)[0];
 const extra=Array.from(first).at(-1);
 const terms=samples.length?samples:phrases;
 const start=Math.floor(rnd()*max(1,terms.length-14));
 // Marginalia take one contiguous passage from the source.
 function note(u,v,len,color=ink,angle=0,slot=0){
  const q=terms.slice(start+slot,start+slot+4).join(' ');
  const em=min(.084,len*L/D/max(1,copyMeasure(s.bodyFamily||'Onest',400,0)(q)));
  if(em*D>=3.4)text(q,u,v,len,em,color,angle,{body:true})
 }
 function crown(cx,cy,ww,hh,color,angle=0,outline=false){
  const opts={name:'head-0',stroke:outline||reply&&k%2===0?rule*1.6:0};
  if(reply){
   hh*=.78;
   angle*= -1
  }
  if(!tall){main(cx,cy,ww,hh,color,angle,opts);return}
  text(first,cx,cy-hh*.185,ww,hh*.5,color,angle,opts);
  text(second,cx,cy+hh*.206,ww*.925,hh*.51,color,angle,{...opts,name:'head-1'})
 }
 switch(k){
  case 0:{
   // The title sits across a succession of receding arches.
   for(let i=0;i<7;i++){
    const factor=1-i*.105;
    path(p=>[.5-.451*factor*cos(PI*p),1-.946*factor*sin(PI*p)],ink,i===4?weight*3:rule,.84)
   }
   crown(.5,.62,.969,.8,red,0);
   note(.5,.105,.25,ink);break
  }
  case 1:{
   const m=6;
   for(let i=0;i<m;i++){
    const top=i/m,inset=.016+i*.094;
    plate(inset,top,.99-inset,1/m+.001,ink);
    note(inset+.144,top+.083,.244,paper,0,i)
   }
   text(glyph,.22,.61,.465,.98,red,0,{stroke:rule});
   crown(.576,.51,.872,.828,red);break
  }
  case 2:{
   const neck=.06+rnd()*.04;
   for(let i=0;i<17;i++){
    const left=.045+i*.057;
    line(left,0,1-left,1,ink,i===8?rule*4:rule*.7)
   }
   plate(.006,.5-neck,.988,2*neck,ink);
   note(.51,.5,.34,paper);
   text(first,.5,.216,.93,.49,red,0,{name:'head-0'});
   text(second||first,.5,.785,.92,.5,red,0,{name:'head-1',stroke:rule*1.7});break
  }
  case 3:{
   const angle=-Math.atan2(.62*D,.92*L)*180/PI;
   for(let i=0;i<12;i++){
    const top=i/12;
    plate(0,top,.95*(1-top),1/12+.001,ink,.1+.049*i)
   }
   line(.001,.991,.971,.022,ink,weight*1.2);
   crown(.483,.484,.984,.676,red,angle);
   note(.744,.88,.402,ink);break
  }
  case 4:{
   const cx=.086,cy=.50;
   const rays=17;
   for(let i=0;i<rays;i++){
    const a=(i/(rays-1)-.5)*1.38;
    line(cx,cy,.051+.969*cos(a),.50+.797*sin(a),ink,i%4===0?weight:rule*.65,.85)
   }
   text(glyph,.104,.446,.204,.518,red);
   crown(.558,.486,.839,.675,red);
   note(.727,.877,.37,ink);break
  }
  case 5:{
   const m=5+Math.floor(rnd()*3);
   for(let i=0;i<m;i++){
    const top=i%2?.1:0;
    plate(i/m,top,.862/m,.9,ink);
    note((i+.43)/m,top+.06,.78/m,paper,0,i)
   }
   crown(.51,.51,1.022,.966,red);
   text(extra,.868,.497,.224,1.086,paper,0,{stroke:rule*1.3});break
  }
  case 6:{
   for(let i=0;i<11;i++)path(t=>[t,.316+i*.039+.209*sin(2*tau*t+i*.168)],ink,i===5?weight*2:rule*.72,.9,120);
   crown(.495,.51,.971,.903,red);
   note(.157,.121,.251);note(.814,.872,.286,ink,0,4);break
  }
  case 7:{
   const r=.437*D/L;
   plate(pos-r,.063,r*2,.874,ink,1,'ellipse');
   for(let i=1;i<4;i++){
    const a=(.434+.019*i)*D/L;
    plate(pos-a,.5-a*L/D,a*2,a*2*L/D,ink,1,'ellipse',rule*.72)
   }
   text(glyph,pos,.496,min(.56,r*1.55),.997,paper,0,{stroke:rule*1.7});
   crown(.5,.512,.942,.526,red,-8);
   note(.16,.91,.253);break
  }
  case 8:{
   plate(0,0,.505,1,ink);
   plate(.479,.451,.133,.549,ink);
   plate(.067,.091,.928,.069,red);
   text(first,.246,.525,.47,1.024,paper,0,{name:'head-0'});
   text(second||first,.754,.625,.501,.789,red,0,{name:'head-1'});
   line(.469,.974,.544,.013,red,weight);
   note(.752,.211,.363);break
  }
  case 9:{
   for(let i=0;i<9;i++){
    const scale=(i+1)/9;
    const size=scale*scale*.928;
    plate(.97-size,.02+(1-scale)*.465,size,.96*scale,ink,.88,'rect',i===7?weight*2:rule)
   }
   crown(.479,.509,.939,.963,red);
   note(.675,.921,.426);break
  }
  case 10:{
   const n=7;
   for(let i=0;i<n;i++){
    const u=(i+.5)/n;
    line(i/n,.982,u,.02,ink,rule*.82);
    line(u,.02,(i+1)/n,.982,ink,weight*(i%2?2:4.25))
   }
   text(first,.503,.259,.994,.599,red,0,{name:'head-0'});
   text(second||first,.508,.72,.927,.586,ink,0,{name:'head-1',stroke:rule*1.7});break
  }
  case 11:{
   for(let j=0;j<2;j++)path(q=>{
    const a=q*5.5*tau+j*PI,r=.49*q;
    return [pos+r*cos(a),.5+r*sin(a)]
   },ink,j?rule:.81*weight,.95,390);
   const ang=Math.atan2(D,L)*180/PI;
   crown(.5,.5,.979,.712,red,-ang*.8);
   note(.712,.942,.399);break
  }
 }
 return items
}
