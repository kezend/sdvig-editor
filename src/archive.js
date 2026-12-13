// Plate compositions are specified on a 1000-unit high sheet.
// Type and photographic fragments come from the selected PDF page.
(()=>{
const face='Georgia,"Times New Roman",serif',sans='Onest,Arial,sans-serif',mono='Menlo,"Courier New",monospace';
window.newArchive=function(g,src,lines,images,variant,seed,opts){
 const k=src.height/1000,W=src.width/k,H=1000,P=W<1050,L=P?W:W/2,R=random32(seed+variant*7199);
 const red=opts.color,black='#171614',gray='#aaa9a5',paper='#fffefa',d=opts.density,z=opts.scale;
 const x=n=>n*W,off=opts.offset*W,source=lines.filter(l=>l.text?.trim()).map(q=>({...q,text:q.text.replace(/\s+/g,' ').trim()}));
 const clean=source.filter(l=>l.w*W>l.h*H*.93&&!/^\s*\d+[.)]?\s*$/.test(l.text));
 const ordered=clean.length?clean:source;
 const heading=ordered.slice().sort((a,b)=>b.h-a.h).slice(0,4).sort((a,b)=>Math.abs(a.y-b.y)<.035?a.x-b.x:a.y-b.y);
 const words=ordered.flatMap(o=>o.text.split(/\s+/)).filter(Boolean);
 const titles=heading.flatMap(l=>l.text.split(/\s+/)).map(s=>s.replace(/^[^\p{L}]+|[^\p{L}]+$/gu,'')).filter(t=>t.length>=3&&t.length<17);
 const list=titles.length?titles:words,word=i=>list.length?list[(i+Math.floor(R()*Math.min(2,list.length)))%list.length]:'';
 const primary=word(0),secondary=list.find(t=>t!==primary&&t.length>=4)||word(1),tertiary=word(3);
 const glyph=s=>Array.from(s).find(a=>/[\p{L}]/u.test(a))||s[0]||'';
 const A=glyph(primary),B=glyph(secondary),numbers=source.flatMap(o=>o.text.match(/\d{1,4}/gu)||[]).filter(n=>n.length>1);
 const first=numbers[0]||A,second=numbers[1]||B;
 const frames=images.filter(a=>a.w>.02&&a.h>.022).slice().sort((a,b)=>b.w*b.h-a.w*a.h);
 if(!frames.length)frames.push({x:.03,y:.04,w:.94,h:.92});
 let ptr=0;
 const wrap=f=>{g.save();try{f()}finally{g.restore()}};
 function clip(x,y,w,h,f){wrap(()=>{g.beginPath();g.rect(x,y,w,h);g.clip();f()})}
 function block(X,Y,w,h,col){g.fillStyle=col;g.fillRect(X,Y,w,h)}
 function rule(x,y,x2,y2,col=black,t=1){g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.lineWidth=t;g.strokeStyle=col;g.stroke()}
 function photo(i,X,Y,w,h,zoom=1,alpha=1,tone='mono',px=.5,py=.5){
  const b=frames[i%frames.length],sw=src.width*b.w,sh=src.height*b.h,m=Math.min(sw/w,sh/h)/zoom;
  const u=src.width*b.x+(sw-m*w)*px,v=src.height*b.y+(sh-m*h)*py;
  wrap(()=>{
   g.globalAlpha*=alpha;
   if(tone!=='raw'&&'filter'in g)g.filter=tone==='mono'?'grayscale(1) contrast(1.2)':tone==='hard'?'grayscale(1) contrast(3.5)':'grayscale(1) contrast(1.6) invert(1)';
   g.drawImage(src,u,v,w*m,h*m,X,Y,w,h);
   if(tone==='red'){g.filter='none';g.globalCompositeOperation='screen';block(X,Y,w,h,red)}
  })
 }
 function fit(s,X,Y,w,h,c=black,f=face,outline=0,weight=400){
  if(!s){photo(0,X,Y,w,h,2.2,.75,'hard');return}
  wrap(()=>{
   g.font=weight+' 100px '+f;
   const m=g.measureText(s),l=m.actualBoundingBoxLeft||0,t=m.actualBoundingBoxAscent||72,b=m.actualBoundingBoxDescent||0;
   g.translate(X,Y);g.scale(w/Math.max(1,l+(m.actualBoundingBoxRight||m.width)),h/(t+b));g.fillStyle=g.strokeStyle=c;
   if(outline){g.lineWidth=outline*(t+b)/h;g.strokeText(s,l,t)}else g.fillText(s,l,t)
  })
 }
 function paragraph(X,Y,w,h,fs=18,color=black,f=face,leading=1,rag=0,background='',loop=true){
  if(!words.length){photo(0,X,Y,w,h,1.05,.64,'hard');return}
  wrap(()=>{
   const n=Math.max(1,Math.floor(h/(fs*leading)));g.font='400 100px '+f;
   const widths=new Map(),gap=g.measureText(' ').width*fs/100;
   const measure=w=>{if(!widths.has(w))widths.set(w,g.measureText(w).width*fs/100);return widths.get(w)};
   const base=ptr;
   for(let j=0;j<n;j++){
    let left=typeof rag==='function'?rag(j,n):rag*Math.sin(.5*j),limit=Math.max(fs*2,w-left),s='',total=0;
    while(s.length<220&&(loop||ptr-base<words.length)){
     const tok=words[ptr%words.length],m=measure(tok)+(s?gap:0);
     if(s&&total+m>limit)break;
     ptr++;total+=m;s+=(s?' ':'')+tok
    }
    if(!s)break;
    const yy=Y+j*fs*leading,xx=X+left;
    const target=Math.min(limit,total<limit*.78?total:limit);
    if(background)block(xx-3,yy-1,target+7,fs*leading+2,background);
    wrap(()=>{g.translate(xx,yy+fs*.8);g.scale(fs/100*target/total,fs/100);g.fillStyle=color;g.fillText(s,0,0)})
   }
  })
 }
 function tape(X,Y,w,h,size=12,ink=paper,bg=black,angle=0){
  wrap(()=>{g.translate(X,Y);g.rotate(angle);paragraph(0,0,w,h,size,ink,mono,1.08,(j,n)=>w*(.05+.11*R()+.09*Math.cos(8*j/n)),bg)})
 }
 function scrawl(X,Y,w,h,col=black,phase=0){
  wrap(()=>{
   g.strokeStyle=col;g.lineWidth=1.35;g.beginPath();g.moveTo(X,Y);
   for(let n=0;n<150;n++){let t=n/149,u=t*7+phase;g.lineTo(X+w*t+Math.sin(u*9)*h*.047+R(),Y+h*(t+.09*Math.sin(u*3)+Math.sin(u*9)*.031+(R()-.5)*.013))}
   g.stroke();rule(X+w,Y+h,X+w*.963,Y+h*.898,col,1.6)
  })
 }
 function microscopic(X,Y,w,h,size=9,alpha=.82,ink=black){
  wrap(()=>{g.globalAlpha*=alpha;paragraph(X,Y,w,h,size,ink,sans,.99,(j,n)=>w*(.14+.09*Math.sin(j*.36)+.08*Math.cos(j*.14)))})
 }
 g.save();g.scale(k,k);g.textBaseline='alphabetic';g.textAlign='left';block(0,0,W,H,'#fff');
 const size=P?.8:1;
 if(variant===0){
  // A red proof over two tipped-in columns. Keep the bottom right open.
  let spine=x(.575)+off*.47;
  paragraph(x(.617),43,x(.335),255,20*size,red,face,.98,0,'',false);
  paragraph(x(.697),843,x(.258),106,15*size,red,face,.98,0,'',false);
  const xx=x(.144)+off*.28;
  photo(0,xx,272,x(.29),384,1.05,1,'mono');
  let w=x(.556)*z;
  fit(primary,-x(.025),40,w,169*z,red);
  fit(secondary,x(.071),201,w*.91,146*z,red);
  fit(tertiary,-x(.035),370,w,155*z,red);
  wrap(()=>{g.globalAlpha=.35;fit(B,spine-10,75,x(.31),583,gray,sans)});
  microscopic(spine+x(.054),133,x(.132),548,7.4*size,.75);
  wrap(()=>{g.globalCompositeOperation='multiply';photo(1,spine-x(.03),296,x(.19),197,1.5,.72,'hard')});
  tape(x(.36)+off,698,x(.465),53,10,paper,'#181818',-Math.PI/2);
  const x1=x(.235)+off*.62;
  for(let j=0;j<17*d;j++){
   const y=109+j*35.6,w=x(.117+.078*R()),q=x1+Math.round(Math.sin(j/2)*4)*x(.012);
   clip(q,y,w,36,()=>{photo(0,x1-x(.082),82,x(.31),681,2,.75,'mono');fit(A,x1-x(.059),100,x(.271),653,paper,face,2)});
  }
  tape(-x(.04),525,x(.303),94,21*size,paper,black);
  scrawl(x(.342),758,x(.277),-225,black);
  paragraph(x(.047),818,x(.276),107,17*size,red,face,.98);
  rule(x(.723),340,x(.953),340,red,1.1)
 }else if(variant===1){
  // A pair of giant, imperfectly registered letters tied by a proof mark.
  wrap(()=>{g.globalCompositeOperation='multiply';fit(A,-x(.084),-78,x(.634)*z,940*z,black,face);fit(B,x(.357)+off*.37,177,x(.68)*z,925,red,face)});
  const a=x(.37)+off*.38;
  block(a,0,x(.085),H,'white');
  microscopic(a-3,-2,x(.09),1000,8*size,.83);
  for(let j=0;j<4;j++)photo(j,x(.549)+j*x(.045),387+j*74,x(.131),84,1+j*.2,1,j%2?'hard':'raw');
  fit(primary,x(.27),432,x(.557),179,'#fff',face,1.4);
  clip(0,397,W,20,()=>fit(primary,-x(.06),280,x(1.22),260,'#f3eee4',sans));
  block(x(.724),35,x(.276),151,'white');paragraph(x(.757),38,x(.218),131,15*size,black,face,.99);
  tape(x(.12),694,x(.354),113*d,14,black,'white',-.07);
  fit(secondary,x(.058),804,x(.414),106,red,sans,1.15);
  paragraph(x(.06),934,x(.246),48,12*size);
  scrawl(x(.077),489,x(.718),-180,red,2)
 }else if(variant===2){
  // Pleated photographic leaves. Each fold carries a differently scaled cut.
  const edge=x(.247)+off*.37;
  fit(primary,x(.028),36,x(.90),174*z,red,sans,0,500);
  fit(secondary,x(.209),755,x(.857),211*z,black,face);
  let cur=edge;
  for(let i=0;i<7;i++){
   const w=x([.084,.043,.147,.052,.118,.073,.119][i]),j=i%2;
   const rise=(j?-1:1)*(i===2?126:84);
   wrap(()=>{g.translate(cur,112-(j?0:84)+(i<2?59:101));g.transform(1,rise/w,0,1,0,0);
    clip(0,0,w,595,()=>{
     block(0,0,w,595,j?'#d5d4d1':'#eeeeca');
     photo(i,0,0,w,595,1.06,j?.55:.88,i===4?'raw':'mono',i/7);
     if(i===1||i===2||i===6){block(0,0,w,595,'#f1f0ec');paragraph(3,8,w-6,590,(i===2?11.7:8)*size,black,sans,1.04)}
     if(j)fit(primary,-i*x(.09),152,x(.7),335,'#fff',face);
     if(i===3)fit(A,0,-12,w,616,red,sans);
     rule(0,0,0,595,'#47433e',1.6)
    })
   });cur+=w-.5
  }
  paragraph(x(.014),325,x(.168),297,14*size,black,face,1.02);
  tape(x(.014),662,x(.266),81*d,13,red,'#fff');
  scrawl(x(.04),285,x(.345),157,red);
  photo(1,x(.846),678,x(.11),121,1.15,1,'hard')
 }else if(variant===3){
  // Diagonal index: type runs along a varying negative edge.
  fit(first,-x(.029),-104,x(.62)*z,700*z,red,face,1.8);
  fit(secondary,x(.402),755,x(.67)*z,175,red,face);
  paragraph(x(.594),52,x(.365),180,22*size,black,sans,.99,0,'',false);
  const n=16;
  for(let j=0;j<n;j++){
   let t=j/(n-1),X=x(.15+.595*t)+off*.46,Y=123+t*597;
   const a=x(.151+.055*Math.cos(j*.7))*d;
   clip(X,Y,a,68,()=>{photo(j%3,X,Y-27,a,128,1.05+t*.74,1,j%5?'mono':'raw',.1+t*.75,.49);fit(A,X-3,Y-25,a*.93,115,'#fff',sans,.85)});
   if(j%2===0)paragraph(X+a+5,Y+6,x(.156),42,8.7*size,black,mono,.98);
   if(j>3)paragraph(X-x(.20),Y+4,x(.194),35,11*size,black,sans,.97,(i)=>i*7,'#fff')
  }
  fit(primary,-x(.05),407,x(.53),211,black,face);
  tape(x(.153),393,x(.355),32,13,'white',black);
  wrap(()=>{g.translate(x(.027),958);g.rotate(-Math.PI/2);paragraph(0,0,266,29,11,red,sans)});
  paragraph(x(.119),815,x(.24),103,17*size,red,face,.96);
  scrawl(x(.122),744,x(.355),-41,black)
 }else{
  // A title broken into physical, re-registered ink strips.
  const head=primary.toUpperCase(),tail=secondary.toUpperCase();
  const cut=x(.63)+off*.41;
  paragraph(x(.026),22,x(.38),86,13.3*size,black,sans,1);
  paragraph(x(.677),21,x(.292),121,18*size,red,face,1);
  const n=Math.floor(23*d);
  for(let i=0;i<n;i++){
   let t=i/n,h=630/n+.75,y=137+t*630,step=Math.floor(Math.sin(8*t)*3)*.025,shift=x(step+(R()-.5)*.048);
   clip(0,y,W,h,()=>{
    const c=i===8||i===13?black:red;
    fit(head,-x(.033)+shift,100,x(1.058)*z,312,c,face,0,700);
    fit(tail,x(.045)-shift,403,x(.973)*z,328,c,face,0,700);
   })
  }
  block(cut,116,x(.091),658,'white');microscopic(cut-x(.008),99,x(.098),694,8.7*size,.87);
  wrap(()=>{g.globalCompositeOperation='multiply';photo(0,x(.26),222,x(.222),580,1.4,.88,'mono')});
  photo(1,cut+x(.024),364,x(.172),166,1.05,1,'mono');
  tape(x(.285),484,x(.364),81,16*size,'#fff',black,-.033);
  paragraph(x(.099),802,x(.222),128,18*size,black,face,1.03);
  paragraph(x(.35),802,x(.227),138,18*size,black,face,1.03);
  fit(second,x(.863),822,x(.093),86,red,sans,1.3);
  scrawl(x(.682),910,x(.138),-199,black,1)
 }
 g.restore()
};
})();
