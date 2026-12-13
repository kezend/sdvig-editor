window.cineArt=function(g,W,H,o={},mode=0,input={}){
 const clamp=(n,up=1)=>Math.max(0,Math.min(up,n)),L=clamp(o.level??1,2);
 if(!(W>0&&H>0))return;
 g.save();g.fillStyle='#fff';g.fillRect(0,0,W,H);g.restore();
 if(!L)return;
 const sides=o.spread??W/H>1.11,w=1000*W/H,f=sides?w/2:w;
 const PI=Math.PI,TAU=2*PI,{sin,cos}=Math;
 const grid=clamp(o.grid??1,2),den=clamp(o.density??1,2),route=clamp(o.route??1,2),size=clamp(o.scale??1,2);
 const x=clamp(o.x??.5),y=clamp(o.y??.5),dx=x-.5,dy=y-.5;
 const phase=(start,end)=>{const t=clamp((L-start)/(end-start));return t*t*(3-2*t)};
 const u=phase(0,1),z=phase(.88,2),a=phase(0,.45);
 const folio=String(o.number??1).padStart(2,'0'),seed=+o.seed||347;
 const palette=[['#171612','#ffd624','#f6f3e9'],['#008d9d','#ff3666','#fff6fd'],['#151b23','#ff6717','#f2efe8'],['#651735','#ff8165','#fff2db'],['#4c16ce','#d5ff30','#f0ebff']][mode]||[];
 const ink=o.color||palette[0],spot=o.accent||palette[1],paper=palette[2],src=input.canvas;
 const photos=(input.images||[]).filter(r=>r.w>.02&&r.h>.02&&r.x<1&&r.y<1).sort((a,b)=>b.w*b.h-a.w*a.h);
 const lines=(input.lines||[]).filter(t=>t.text?.trim()&&t.w>0&&t.h>0).sort((a,b)=>b.h-a.h);
 const tokens=lines.slice(0,64).flatMap(r=>r.text.match(/[\p{L}][\p{L}\p{M}-]{2,}/gu)||[]).slice(0,128);
 const words=[...new Set(tokens.filter(c=>c.length<16).map(c=>c.toUpperCase()))];
 const title=String(o.title||o.headWord||'').trim().slice(0,24);
 const ix=words.findIndex(s=>s.length>=5);
 if(ix>0)words.splice(0,ix);
 if(title)words.unshift(title);
 const word=n=>words[n%words.length]||folio;
 const linesForPrint=lines.filter(t=>t.text.trim().length>3);
 const line=n=>linesForPrint[n%linesForPrint.length]?.text.trim().slice(0,42)||title||folio;
 const box=(x,y,w,h,c,b=1)=>{if(!(w&&h&&b>0))return;g.fillStyle=c;g.globalAlpha=clamp(b);g.fillRect(x,y,w,h)};
 const stroke=(c,t,b=1)=>{if(t<=0||b<=0)return;g.lineWidth=t;g.strokeStyle=c;g.globalAlpha=clamp(b);g.stroke()};
 const fill=(c,b=1)=>{if(b<=0)return;g.fillStyle=c;g.globalAlpha=clamp(b);g.fill()};
 const curve=(x1,y1,x2,y2,c,t,b=1)=>{g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);stroke(c,t,b)};
 const circle=(cx,cy,r)=>{g.beginPath();g.arc(cx,cy,Math.max(.01,r),0,TAU)};
 const text=(s,x,y,d,h,c,b=1,weight=800,outline=0)=>{
  if(!s||!(d>.001&&h>.001&&b>0))return;
  g.save();g.translate(x,y);
  g.font=weight+' 100px '+(weight>=600?'SvOnest'+weight+', ':'')+'Onest, sans-serif';
  if('letterSpacing'in g)g.letterSpacing=(weight>600?-5:-1)+'px';
  const m=g.measureText(s),l=m.actualBoundingBoxLeft||0,r=m.actualBoundingBoxRight||m.width,up=m.actualBoundingBoxAscent||73;
  g.scale(d/Math.max(1,l+r),h/Math.max(1,up+(m.actualBoundingBoxDescent||0)));
  g.globalAlpha=clamp(b);
  if(outline){g.strokeStyle=c;g.lineWidth=outline;g.strokeText(s,l,up)}
  else {g.fillStyle=c;g.fillText(s,l,up)}
  g.restore()
 };
 function photo(n,X,Y,D,B,zoom=1,tint='',strength=.5,b=1,mirror=false,slices=0){
  if(!src?.width||!src.height||D<.2||B<.2||b<=0)return;
  const pic=photos[n%photos.length]||{x:0,y:0,w:1,h:1};
  const x0=clamp(pic.x)*src.width,y0=clamp(pic.y)*src.height;
  const iw=Math.min(pic.w*src.width,src.width-x0),ih=Math.min(pic.h*src.height,src.height-y0);
  const k=Math.min(iw/D,ih/B)/Math.max(1,zoom),sw=D*k,sh=B*k;
  if(!(sw>0&&sh>0))return;
  const left=x0+(iw-sw)*clamp(x+.32*sin(n*1.46)),top=y0+(ih-sh)*clamp(y+.27*cos(n));
  g.save();g.translate(X+(mirror?D:0),Y);if(mirror)g.scale(-1,1);g.globalAlpha=clamp(b);
  if(slices){
   const dh=B/slices,ih=sh/slices;
   for(let j=0;j<slices;j++){
    const shift=route*D*(.025+.046*z)*sin(2.2*j+.09*seed);
    g.drawImage(src,left,top+j*ih,sw,ih,-shift,j*dh,D,dh+.35)
   }
   g.globalCompositeOperation='multiply';
   box(0,0,D,B,tint,strength*b);
   for(let j=0;j<slices;j+=2)box(0,j*dh,D,dh,tint,.29*b)
  }else{
   g.drawImage(src,left,top,sw,sh,0,0,D,B);
   if(tint){g.globalCompositeOperation='multiply';box(0,0,D,B,tint,strength*b)}
  }
  g.restore()
 }
 function edge(){
  if(grid<=0)return;
  const len=grid*(8+u*12+z*6);
  for(const sx of [-1,1]){
   const px=sx<0?17:w-17;
   const col=sx<0?ink:spot;
   g.beginPath();
   for(let i=0;i<26;i++){
    const at=19+i*23;
    g.moveTo(px,at);g.lineTo(px-sx*len*(i%5===0?1:.35),at)
   }
   stroke(col,1.25,grid*a*.68);
   g.save();g.translate(px-sx*len,614);g.rotate(-PI/2);
   text(folio,0,0,37,13,col,grid*a,700);
   text(line(1),51,0,Math.min(305,7*line(1).length),10,col,grid*a*.82,400);
   g.restore()
  }
 }
 g.save();
 try{
  g.scale(H/1000,H/1000);g.textBaseline='alphabetic';g.textAlign='left';
  g.globalCompositeOperation='source-over';g.lineJoin='round';
  box(0,0,w,1000,paper,.83*u);edge();
  if(mode===0){
   // Frames unspool from a single still. Their zoom and crop follow the
   // moving marker, like a series of takes of the same passage.
   const ribbon=clamp(.22+den*.78,1.56),band=(82+135*u+38*z)*ribbon;
   const yy=806+dy*73;
   if(size){
    const d=.32*w*Math.pow(size,.65)*(.14+.86*u+.48*z);
    text(folio,w-d+17,yy-274,d,241+z*98,ink,a,900);
    text(word(0),w*.018,yy-184,w*.53*size*(.45+.55*u),83+56*z,ink,a,800,1.2)
   }
   if(route){
    const r=route*phase(.19,.91);
    box(.03*w,yy-200,Math.min(w*.12,147)*r,26,spot,a);
    text(folio,.043*w,yy-196,29*r,17,ink,r,800)
   }
   const fw=f*(.336-.047*z)*ribbon,count=Math.ceil(w/Math.max(1,fw)/2)+2;
   g.save();g.translate(w*(.5+dx*.15),yy);g.rotate((-.027-.071*u+.028*z)*route);
   for(let n=-count;n<=count;n++){
    const factor=phase(Math.abs(n)*.048,.48+Math.abs(n)*.094);
    if(factor<.005)continue;
    const sy=sin(.98*n+.3*seed),off=sy*route*(11*u+53*z);
    const X=n*fw;
    g.save();g.translate(X,off);g.scale(factor,factor);g.translate(-fw*.5,-band*.5);
    box(-.4,0,fw+.8,band,ink,a);
    const h=band*.7;
    photo(n+count,4,band*.14,fw-8,h,1+.1*Math.abs(n)+.47*u+.61*z,'',0,a);
    if(grid){
     for(let j=0;j<8;j++){
      const xx=fw*(.025+j*.125),bw=Math.max(1,fw*.063);
      box(xx,band*.034,bw,band*.047,paper,a*grid);
      box(xx,band*.909,bw,band*.047,paper,a*grid)
     }
     text(String(n+count).padStart(2,'0'),5,.852*band,18,band*.043,spot,a*grid,700)
    }
    if(n===0&&route){
     g.beginPath();g.rect(3,band*.132,fw-6,h+band*.016);stroke(spot,4.2*route,a);
     const d=fw*.18*route;
     box(4,band*.54,d,band*.30,spot,a);
     text(folio,7,band*.56,d*.86,band*.247,ink,a,900)
    }
    g.restore()
   }
   g.restore();
   const k=phase(.23,1.07);
   if(k&&grid){
    text(line(0),w*.03,968,w*.29*k,11,ink,grid*k,500);
    curve(.356*w,973,w*.756,973,ink,.95,grid*k);
    text(word(1),w*.782,964,w*.18*k,17,ink,k*grid,700)
   }
  }else if(mode===1){
   // Two displaced colour impressions, crossing one another at the fold.
   const q=dx*.18,yy=808+dy*80,bw=w*(.31+.115*u+.12*z),bh=(129+157*u+87*z)*Math.sqrt(den);
   const delta=(.02+.145*u+.097*z)*w*route;
   for(const side of [-1,1]){
    const X=w*(.5+q)+delta*side,Y=yy+(24*u+49*z)*side;
    const c=side===1?spot:ink;
    g.save();g.globalCompositeOperation='multiply';g.translate(X,Y);g.rotate(side*(-.08-.155*u-.13*z)*route);
    if(den){
     g.beginPath();g.ellipse(0,0,bw*.54,bh*.58,0,0,TAU);g.clip();
     box(-bw,-bh,bw*2,bh*2,c,a*.36);
     photo(side===1?1:0,-bw*.57,-bh*.59,bw*1.14,bh*1.18,1.04+.54*u,c,.69,.69*a,side>0);
    }
    g.restore()
   }
   const d=w*.85*Math.pow(size,.59)*(.28+.72*u+.29*z),h=235*Math.sqrt(size)*(.27+.73*u+.38*z);
   g.save();g.globalCompositeOperation='multiply';
   for(const side of [-1,1]){
    const shift=(3+19*u+45*z)*route*side;
    text(word(0),(w-d)*.5+shift,yy-h*.44+shift*.46,d,h,side>0?spot:ink,a,900)
   }
   g.restore();
   if(grid){
    for(const side of [-1,1]){
     const X=w*(.5+q)+delta*side,Y=yy+side*25;
     circle(X,Y,bh*.545+21*grid);stroke(side<0?ink:spot,1.22,a*grid);
     for(let j=0;j<8;j++){
      const angle=j*TAU/8,r=bh*.545+21*grid;
      curve(X+cos(angle)*(r-9),Y+sin(angle)*(r-9),X+cos(angle)*(r+9),Y+sin(angle)*(r+9),side<0?ink:spot,1.3,a*grid)
     }
    }
    const d=Math.min(187,w*.21);
    box(w*.073,929,d,29,paper,a*grid);
    text(line(1),w*.08,938,d*.91,11,ink,grid*a,500);
    text(folio,w*.895,897,w*.081,63,spot,grid*a,700)
   }
  }else if(mode===2){
   // A real iris silhouette built from the tangent edges of ten blades.
   const X=w*(.5+dx*.34),Y=834+dy*82,rad=Math.min(w*.46,313)*(.15+.85*u+.37*z);
   const r=rad*(.51-.135*u+.087*z),count=10;
   const turn=(u*1.22+z*1.71+x*.28)*route;
   g.save();g.translate(X,Y);g.rotate(turn);
   if(den){
    circle(0,0,rad);fill(ink,a);
    g.save();circle(0,0,rad);g.clip();
    const phi=Math.acos(clamp(r/rad));
    for(let j=0;j<count;j++){
     const p=j*TAU/count,Q=(j+1)*TAU/count;
     g.beginPath();g.moveTo(r*cos(p),r*sin(p));
     g.lineTo(rad*cos(p+phi),rad*sin(p+phi));g.arc(0,0,rad,p+phi,Q+phi);
     g.lineTo(r*cos(Q),r*sin(Q));g.closePath();fill(paper,a*(.025+.038*(j%5))*den);
     stroke(paper,1.1,a*.64);
     if(den>1||z){
      for(let k=1;k<=6;k++){
       const d=p+(Q-p)*k/7;
       curve(r*cos(d),r*sin(d),rad*cos(d+phi),rad*sin(d+phi),paper,.67,.66*(den-1+z))
      }
     }
    }
    g.restore();
    g.save();circle(0,0,r*1.008);g.clip();g.rotate(-turn);box(-r,-r,2*r,2*r,spot,a);
    photo(0,-r,-r,r*2,r*2,1+u*1.14,spot,.65,a);g.restore()
   }
   if(grid){
    for(let j=0;j<3;j++){circle(0,0,rad+7+j*6);stroke(ink,.75+.35*j,a*grid)}
    g.beginPath();
    for(let j=0;j<120;j++){
     const t=j*TAU/120,b=rad+25,e=b+(j%10===0?18:5)*grid;
     g.moveTo(b*cos(t),b*sin(t));g.lineTo(e*cos(t),e*sin(t))
    }
    stroke(ink,1.15,a*grid)
   }
   g.restore();
   if(route){
    const ex=rad*(.64+.23*route);
    curve(X-ex,Y,X+ex,Y,spot,1.7*route,a);curve(X,Y-ex,X,Y+ex,spot,1.7*route,a);
    circle(X,Y,.34*r);stroke(spot,2.2*route,a);
    circle(X,Y,4*route);fill(spot,a)
   }
   if(size){
    const d=w*.221*Math.pow(size,.65),w1=word(0),w2=word(1);
    text(w1,.018*w,724,d,107*Math.sqrt(size)*(a+.5*z),ink,a,800);
    text(w2,w-d-.015*w,807,d,92*Math.sqrt(size)*(a+.5*z),spot,a,800);
    text(folio,w-d-.014*w,688,d,102,ink,a,700,.93)
   }
  }else if(mode===3){
   // A rising end-title curtain and two steep reading directions.
   const Y=1000-325*Math.pow(u,.66)-91*z;
   box(0,Y,w,1000-Y,ink,a);
   const X=w*(.62+dx*.25),r=Y+20;
   if(size){
    const q=Math.pow(size,.65);
    const d=X*.85*q;
    text(word(0),w*.026,r,d,Math.min(207,Math.max(.02,(1000-r)*.52))*q,paper,a,900);
    const b=word(1),small=word(2);
    text(b,w*.028,r+(1000-r)*.57,d*.53,(1000-r)*.29*q,spot,a,800);
    text(small,w*.028+d*.575,r+(1000-r)*.62,d*.37,(1000-r)*.18*q,paper,a,500)
   }
   if(den){
    const count=Math.ceil(14*den*(.6+.4*u+.5*z));
    const gap=(w-X-22)/count;
    for(let j=0;j<count;j++){
     const start=r+((1000-r)*(.051+.098*sin(j*.73+.1*seed)))*(1+z);
     g.save();g.translate(X+j*gap,start);g.rotate(PI/2-.082*route*(u+.6*z));
     const c=j%4?paper:spot;
     text(line(j),0,0,(1000-r)*(.73+.15*sin(j*.865)),gap*(j%4?.50:.86),c,a, j%4?400:800);g.restore()
    }
   }
   if(grid){
    curve(w*.026,Y-37,w*.968,Y-37,ink,1.5,a*grid);
    text(line(0),w*.026,Y-27,w*.28,13,ink,grid*a,500);
    text(line(1),w*.48,Y-27,w*.24,13,ink,grid*a,500);
    text(folio,w*.82,Y-114,w*.157,97,spot,grid*a,600);
    if(route){
     const x0=X-w*.027;
     curve(x0,Y-60,x0,1000,spot,1.4*route,a);
     circle(x0,Y+10,5*route);fill(spot,a)
    }
   }
  }else{
   // Reverse transport. Repeating arrow apertures reveal increasingly
   // displaced, reversed crops of an original photograph or printed page.
   const Y=813+dy*63,step=w*(.205-.021*z),height=(87+102*u+38*z)*Math.sqrt(den);
   const cx=w*(.75+dx*.18),count=sides?5:4;
   if(size){
    const d=w*(.36+.61*u+.24*z)*Math.pow(size,.65);
    g.save();g.translate(w*.48,Y);g.transform(1,0,-.23*route,1,0,0);
    text(word(0),-d/2,-139,d,272*Math.sqrt(size),ink,a,900);g.restore()
   }
   if(den)for(let i=0;i<count;i++){
    const k=phase(i*.067,.42+i*.18),d=step*k*(1.02+.25*z);
    if(!d)continue;
    const px=cx-i*step+19*sin(i+seed)*route,py=Y+route*(i-count*.5)*(9+14*z);
    const h=height*k;
    g.save();g.translate(px,py);
    g.beginPath();g.moveTo(d*.55,-h);g.lineTo(-d*.6,0);g.lineTo(d*.55,h);g.closePath();
    fill(i%2?ink:spot,a);g.clip();
    if(i%2){
     const cuts=4+Math.ceil(6*u+9*z);
     photo(i,-d*.78,-h,d*1.57,h*2,1+i*.23,ink,.12,a,true,cuts)
    }else{
     text(folio,-d*.79,-h*.56,d*1.37,h*1.26,ink,a,900,.72);
     if(grid){
      g.beginPath();
      for(let j=0;j<26;j++){
       const yy=-h+j*2*h/26;
       g.moveTo(-d,yy);g.lineTo(d,yy)
      }
      stroke(ink,.79,a*grid*.74)
     }
    }
    g.restore()
   }
   if(route&&grid){
    const ty=628-44*z;
    for(let j=0;j<49;j++){
     const x0=w*(.029+.0193*j),h=(j%7===0?33:5+13*Math.abs(sin(j*j+.033*seed)))*u;
     box(x0,ty-h,w*.014,h,j%7===0?spot:ink,grid*a)
    }
    text(line(0),.03*w,959,w*.28,17,ink,a,500)
   }
  }
 }finally{g.restore()}
};
