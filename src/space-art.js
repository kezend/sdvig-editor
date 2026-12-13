window.spaceArt=function(g,W,H,o={},mode=0,input={}){
 const {sin,cos,PI,min,max,abs}=Math,cap=(a,b=1)=>min(b,max(0,a));
 const L=cap(o.level??1,2),d=cap(o.density??1,2),grid=cap(o.grid??1,2),r=cap(o.route??1,2),s=cap(o.scale??1,2);
 const w=(o.spread??(W>H*1.1))?1420:710,h=1000,dx=cap(o.x??.5)-.5,dy=cap(o.y??.5)-.5;
 const n=o.number??1,folio=String(n).padStart(2,'0'),seed=((o.seed??347)+n*2269)>>>0;
 const noise=i=>{let a=Math.imul(i+seed,0x45d9f3b);a=Math.imul(a^(a>>>16),0x45d9f3b);return ((a^(a>>>16))>>>0)/4294967296};
 const [ink,spot]=[['#161713','#ff4516'],['#202cbd','#fb5050'],['#3922ad','#ddff28'],['#073391','#a4ffda'],['#191322','#ff4896']][mode].map((c,i)=>(i?o.accent:o.color)||c);
 const t=cap(L),extra=cap(L-1),paper='#fff',src=input.canvas;
 const lines=(input.lines||[]).filter(a=>a.text&&String(a.text).trim());
 const photos=(input.images||[]).filter(a=>a.w>.03&&a.h>.03);
 // Give display lines priority over marginal numbers, even on caption pages.
 let word='',best=-1;
 for(const a of lines){
  const v=String(a.text).slice(0,160).match(/[\p{L}\p{M}]{3,}/gu);
  if(!v)continue;
  for(let j=0;j<min(5,v.length);j++){
   const score=(a.h||.021)*(1-.36*(a.y||0))*(v[j].length>=5?1:.65)/(1+j*.1);
   if(score>best){word=v[j].toUpperCase();best=score}
  }
 }
 word=String(o.title||o.headWord||word||folio).trim().slice(0,22)||folio;
 const sample=i=>String(lines[i%lines.length]?.text||folio).replace(/\s+/gu,' ').trim().slice(0,84);
 function box(x,y,b,a,c,alpha=1){
  if(!b||!a)return;
  g.globalAlpha=cap(alpha);g.fillStyle=c;g.fillRect(x,y,b,a)
 }
 function pen(c,k,alpha=1){if(k>0){g.globalAlpha=cap(alpha);g.strokeStyle=c;g.lineWidth=k;g.stroke()}}
 function line(x,y,X,Y,c,k,alpha){g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);pen(c,k,alpha)}
 function path(points,c,alpha=1){
  g.beginPath();for(const [x,y] of points)g.lineTo(x,y);g.closePath();
  if(c){g.globalAlpha=cap(alpha);g.fillStyle=c;g.fill()}
 }
 function disc(x,y,a,c,alpha=1){
  if(a<=0)return;
  g.beginPath();g.arc(x,y,a,0,2*PI);g.globalAlpha=cap(alpha);g.fillStyle=c;g.fill()
 }
 function note(v,x,y,width,c=ink,size=10,alpha=1){
  if(width<1||size<1)return;
  g.font='500 '+size+'px Onest, sans-serif';g.fillStyle=c;g.globalAlpha=cap(alpha);g.fillText(v,x,y,width)
 }
 // Fit the visible outlines, not a nominal em box. The same cuts align on
 // the preview and the high resolution printing canvas.
 function type(v,x,y,b,a,c,weight=900,stroke=0,alpha=1){
  if(b<.2||a<.2)return;
  g.save();g.font=weight+' 100px SvOnest'+weight+', Onest, sans-serif';
  if('letterSpacing' in g)g.letterSpacing=weight>700?'-5px':'-3px';
  const m=g.measureText(v),l=m.actualBoundingBoxLeft||0,z=m.actualBoundingBoxAscent||70;
  g.translate(x,y);g.scale(b/max(1,l+(m.actualBoundingBoxRight||m.width)),a/max(z,z+(m.actualBoundingBoxDescent||0)));
  g.globalAlpha=cap(alpha);
  if(stroke){g.strokeStyle=c;g.lineWidth=stroke;g.strokeText(v,l,z)}
  else{g.fillStyle=c;g.fillText(v,l,z)}
  g.restore()
 }
 function crop(i,x,y,b,a,alpha=1){
  if(!src||!src.width||b<=0||a<=0)return;
  const p=photos[i%photos.length]||{x:.06+.2*noise(i+13),y:.36*noise(i+27),w:.56,h:.59};
  const B=src.width*p.w,A=src.height*p.h,k=max(b/B,a/A);
  g.globalAlpha=cap(alpha);
  g.drawImage(src,p.x*src.width+(B-b/k)/2,p.y*src.height+(A-a/k)/2,b/k,a/k,x,y,b,a)
 }
 // Scaffold. Stencil cuts sit behind the ties of a two-depth braced frame.
 function frame(){
  const bay=w>800?157:138,origin=w*(.42+dx*.31)+noise(6)*16,step=94+dy*36;
  const rise=cap(L*grid,2),cross=d*L,slab=336+dy*88+extra*54;
  for(let k=-8;k<=8;k++){
   const x=origin+bay*k;
   if(x<-bay||x>w+bay)continue;
   const out=x<w*.08||x>w*.89||abs(x-w*.5)<w*.045;
   const end=cap(rise*(.88+noise(k)*.28))*(out?1050:slab+140*noise(k+3));
   if(rise){
    line(x+10,0,x+10,end,ink,.7+.28*rise,.7);
    line(x,0,x,end,ink,1.45+rise*.92,1);
   }
   for(let j=0;j<11;j++){
    const y=step*(.54+j),v=cap((end-y)/step);
    if(y<end){
     line(x-8,y,x+bay*v,y,ink,1.55,.88);
     if(y<slab||out){
      const u=v*cap(cross*(1+noise(k*79+j)));
      line(x,y,x+bay*u,y+step*u,ink,1.34);
      if((k+j)%2===0||cross>1)line(x+bay,y,x+bay*(1-u),y+step*u,ink,.8,.7)
     }
    }
   }
  }
  if(d){
   const b=bay*1.02*cap(L*d),a=(176+extra*83)*cap(L*d);
   const x=origin-bay*1.02,y=slab*.72-a*.46;
   crop(3,x,y,b,a);box(x,y,b,a,spot,.18)
  }
  const T=cap(s*L,2),a=(185+40*T+dy*48)*T**.64,b=w*(.86+.082*T)*T**.36;
  const x=(w-b)*.46+dx*w*.07,y=slab*.43-a*.47;
  type(word,x,y,b,a,ink);
  if(T){
   g.save();g.beginPath();g.rect(0,y+a*.59,w,a*.096);g.clip();
   box(0,y+a*.59,w,a*.096,paper);
   type(word,x+24*L,y-5*L,b,a,spot);g.restore()
  }
  const flow=L*r;
  if(flow){
   const z=cap(flow),start=slab*.93;
   for(let k=0;k<2+extra*2;k++){
    const len=w*cap(flow-.29*k),Y=start+23*k;
    line(0,Y,len,Y-len*.105,spot,max(1,14-4*k)*z)
   }
   g.save();g.translate(17,start-14);g.rotate(-.105);
   note(sample(0).toUpperCase(),0,0,w*.63*z,ink,12*z);g.restore();
   for(let j=0;j<5;j++){
    const x=origin+bay*(j-2),y=start-x*.105;
    if(x>w*z)continue;
    disc(x,y,8*z,ink);disc(x,y,3.5*z,paper);
    line(x,y,x,y+(61+81*noise(j))*z,spot,2);
    note(folio+'.'+(j+1),x+3,y+17,54,ink,10*z)
   }
   for(let j=0;j<24*flow;j++)line(8+j*6,990,16+j*6,976,spot,3*z)
  }
 }
 // Glass. A circular fan of panes, offset circular inlays and a clear
 // typographic aperture. The outside pieces fall away down the margins.
 function glass(){
  const cx=w*(.33+dx*.27),cy=132+dy*190,rad=(w>800?451:336)*(1+.2*extra);
  const colors=[ink,'#f9bbcf','#f2c726',spot,'#4fc093','#8e84ea','#ff9060',ink];
  const dark='#151317',power=cap(d*L,2),angle=.25*noise(2)+dx*.64;
  const a=cap(power)**.76,b=cap(grid*L,2),R=cap(L*r,2);
  function pane(x,y,r0,r1,j,k,count){
   const phase=angle+(k%2?.14:0),from=(j/count)*PI*2+phase,to=((j+1)/count)*PI*2+phase;
   const gap=(1-a)*.41,x0=x+gap*r1*cos((from+to)/2),y0=y+gap*r1*sin((from+to)/2);
   g.beginPath();g.arc(x0,y0,r1,from,to);g.arc(x0,y0,r0,to,from,true);g.closePath();
   g.globalAlpha=1;g.fillStyle=colors[Math.floor(noise(j+37*k)*8)];g.fill();
   if(photos.length&&k===1&&j%6===1){
    g.save();g.clip();crop(j,x0-r1,y0-r1,r1*2,r1*2,.78);g.restore()
   }
   pen(dark,1.3*b)
  }
  if(power){
   const count=14,split=rad*(.51+power*.07)*a;
   for(let j=0;j<count;j++){
    pane(cx,cy,split,rad*(.93+.04*power)*a,j,1,count);
    pane(cx,cy,0,split,j,2,count)
   }
   disc(cx,cy,rad*.143*a,'#f7d634');disc(cx,cy,rad*.069*a,dark)
  }
  const X=w*(.842+dx*.12),Y=144-40*dy;
  if(R){
   const A=cap(R)**.74;
   g.save();g.translate(X,Y);g.rotate(.37);
   const z=(w>800?365:198)*A;
   disc(0,0,z,ink);disc(-z*.23,-z*.21,z*.85,'#ffb9d0');
   disc(-z*.38,-z*.26,z*.59,spot);
   g.beginPath();g.arc(0,0,z,0,2*PI);g.clip();
   for(let j=-3;j<3;j++){
    const u=j*z*.4;
    if(j%2===0)box(u,-z,z*.2,z*2,'#ffd123',.76);
    line(u,-z,u,z,dark,b*2)
   }
   g.restore()
  }
  if(b){
   for(let j=0;j<9;j++){
    const a=j/9*PI*2+.24,x=cx+cos(a)*rad*.55,y=cy+sin(a)*rad*.55;
    line(x,y,x+cos(a)*rad*.86*b,y+sin(a)*rad*.86*b,dark,1+.46*b)
   }
   for(let j=0;j<4+3*extra;j++){
    const z=cap(b*2-j*.24),x=(j%2?0:w)+(j%2?1:-1)*noise(9*j+2)*34,y=310+j*123;
    disc(x,y,(47+noise(j+23)*69)*z,colors[j+1],.88);
    if(j%2===0)line(x-54,y,x+55,y-27,dark,b)
   }
  }
  if(s){
   const z=(s*L)**.62,A=(w>800?253:236)*z,B=w*(.95+.14*extra)*min(z,1.14);
   const x=.5*(w-B)+dx*32,y=166+dy*46-A*.52;
   g.save();g.globalCompositeOperation='difference';
   type(word,x,y,B,A,paper,900);g.restore();
   type(word,x,y,B,A,dark,900,.44);
   const label=sample(0);
   g.save();g.translate(cx,cy);g.rotate(PI*.29);
   const len=min(52,label.length),q=rad*.89*min(1,z);
   for(let i=0;i<len;i++){
    g.rotate(.038);note(label[i],0,q,15,paper,14*min(1,z))
   }
   g.restore()
  }
 }
 // Staircase. One continuous headline is folded along alternate treads
 // and risers. A common image-space edge avoids seams between the faces.
 function stairs(){
  const count=w>800?12:8,z=cap(d*L,2),m=cap(grid*L,2),v=cap(r*L,2);
  const rise=(174+extra*106+dy*138)*t**.71,span=w*(.91+.06*extra)*t**.38;
  const B=span/count,A=rise/count,D=(158+61*extra)*t**.81;
  const x0=(w-span)*.42+dx*w*.09-31,y0=rise+32+dy*48;
  const skew=.37+.09*dx,R=D*skew;
  function step(j){return [x0+j*B,y0-j*A]}
  if(m){
   for(let j=0;j<=count;j++){
    const [x,y]=step(j),end=j%count===0?930:234+noise(j+2)*156;
    line(x+R,y+D,x+R,y+D+end*cap(m),ink,.91,.44);
    if(j%2===0)line(x+R-4,y+D+7,x+R+3,y+D+7,ink,2)
   }
  }
  const T=cap(s*L,2),width=span*(.92+.08*T);
  function folded(j,vertical){
   const [x,y]=step(j);
   g.save();
   if(vertical)g.transform(0,-A/B,skew,1,x+B,y);
   else g.transform(1,0,skew,1,x,y);
   g.beginPath();g.rect(0,0,B+.45,D+.32);g.clip();
   if(z){
    box(0,0,B+.44,D+.32,vertical?ink:j%4===2?'#c3b8ff':spot,cap(z*2));
    if((j===1||j===count-2)&&!vertical&&photos.length)crop(j,0,0,B,D,.78)
   }
   const p=(j*2+(vertical?1:0))*B;
   if(T){
    const X=(span-width)-p,Y=.5*D*(1-T);
    type(word,X,Y,width*2,D*T,vertical?paper:ink,900);
    if(T>1)type(word,X+9*(T-1),Y+9*(T-1),width*2,D*T,vertical?spot:paper,900,.43)
   }
   g.restore()
  }
  if(B>.001)for(let j=0;j<count;j++){
   folded(j,false);folded(j,true);
   const [x,y]=step(j);
   if(m){
    line(x,y,x+R,y+D,ink,1.13*m);line(x,y,x+B,y,ink,1.17*m);
    note(String(j+1).padStart(2,'0'),x+1,y-4,B-6,ink,9*cap(m))
   }
  }
  if(v){
   const b=cap(v),x=w*(.973+dx*.03);
   g.beginPath();g.moveTo(x,966);
   for(let j=0;j<min(13,9*v);j++){g.lineTo(x-j*9,966-j*17);g.lineTo(x-j*9-9,966-j*17)}
   pen(ink,1.4+v);
   const path=[[0,y0+116],[x0+4,y0+36],[x0+span+9,y0-rise+34],[w,y0-rise+21]];
   g.beginPath();for(const [x,y] of path)g.lineTo(b*x,y);pen('#ff4a10',2*v);
   for(let j=0;j<5*v;j++)disc((x0+B*j*2)*b,y0+35-A*j*2,3*v,ink);
   g.save();g.translate(x0+R+18,y0+D+25);g.rotate(-Math.atan2(rise,span));
   note(sample(0).toUpperCase(),0,0,span*.67,ink,10*cap(v));g.restore()
  }
 }
 // Drawing. Elevation, construction axes, and a stack of projected
 // sections through a giant initial, printed in a cyanotype register.
 function drawing(){
  const a=cap(d*L,2),m=cap(grid*L,2),v=cap(r*L,2),T=cap(s*L,2);
  const B=(336+extra*67+dy*120)*cap(L)**.73;
  const cx=w*(.35+dx*.22),cy=B*.48,x2=w*(.81+dx*.16);
  if(a){
   box(0,0,w,B*cap(a)**.55,ink);
   const q=(w>800?90:62)*cap(a);
   box(w-q,B,q,(325-B)*.3+161*a,ink);box(0,B,18*a,559*a,ink);
   if(photos.length){
    const R=min(w*.112,B*.33);
    g.save();g.beginPath();g.arc(x2,cy,R,0,PI*2);g.clip();
    crop(1,x2-R,cy-R,R*2,R*2,.48);g.restore()
   }
  }
  if(m){
   const step=26+8*noise(1),height=B+42*m;
   for(let i=0;i<w/step;i++)line(i*step,0,i*step,height,spot,i%5===0?.94:.5,.44*m);
   for(let y=0;y<height;y+=step)line(0,y,w,y,spot,.56,.4*m);
   for(let j=0;j<2;j++){
    const x=j?x2:cx;
    for(let i=1;i<5*m;i++){
     g.beginPath();g.arc(x,cy,(13+25*i)*min(1,m),-PI*.5,-PI*.5+PI*2*cap(m*1.7-i*.08));
     pen(paper,i===3?1.5:.6,.75)
    }
    for(let i=0;i<60*m;i++){
     const theta=i*PI/30,u=138*min(m,1),v=u+(i%5===0?9:3);
     line(x+u*cos(theta),cy+u*sin(theta),x+v*cos(theta),cy+v*sin(theta),spot,.84)
    }
   }
  }
  if(T){
   const b=w*.525*T**.43,A=B*.645*T**.49,x=cx-b*.55,y=cy-A*.47;
   const letter=word.slice(0,w>800?3:2),step=2.9+.9*T;
   for(let j=0;j<16*T;j++){
    const c=T*16-j;
    type(letter,x+step*c,y-step*c*.455,b,A,spot,700,.31,cap(.18+.68*(1-c/(16*T))))
   }
   type(letter,x,y,b,A,paper,700,.72);
   const z=min(1,T),bx=w*.582;
   g.save();g.beginPath();g.rect(x,cy-.11*A,b,.13*A);g.clip();
   type(letter,x+7*T,y,b,A,spot,700);g.restore();
   type(word,bx,cy+B*.27,w*.38,B*.1*z,paper,300);
   type(folio,x2-w*.052,cy-B*.094,w*.104,B*.17*z,paper,300)
  }
  if(v){
   const k=cap(v),length=w*(.72+.2*v),p=B+24,y=988;
   g.save();g.setLineDash([13,3,2,3]);
   line(0,cy,w*k,cy,spot,1.4*v);line(x2,0,x2,p,spot,1.25*v);
   line(cx,p,cx,p+635*k,ink,.73*v,.39);
   line(x2,p,x2,p+635*k,ink,.76*v,.4);g.restore();
   for(const [x0,x1,Y] of [[22,length*.44,p],[length*.45,w-24,p],[cx,x2,y]]){
    const x=x0+(x1-x0)*k;
    line(x0,Y,x,Y,ink,.86);line(x0,Y-13,x0,Y+8,ink,.8);
    line(x,Y-18,x,Y+9,ink,.8);
    path([[x,Y],[x-11,Y-2],[x-11,Y+2]],ink);
    path([[x0,Y],[x0+11,Y-2],[x0+11,Y+2]],ink);
    const value=String(Math.round(abs(x-x0)*10)/10);
    box((x0+x)*.5-18,Y-6,36,12,paper);note(value,(x0+x)*.5-14,Y+3,28,ink,10*k)
   }
   note(sample(1),24,B-13,w*.43,paper,10*k);
   g.save();g.translate(w-13,B+12);g.rotate(PI*.5);
   note(sample(0),0,0,126*v,paper,10*k);g.restore()
  }
 }
 // City. Sample the photographic material as a set of individual
 // facades. The letters advance along the skyline instead of the baseline.
 function city(){
  const m=cap(grid*L,2),v=cap(r*L,2),D=cap(d*L,2),T=cap(s*L,2);
  const B=(344+86*extra+dy*98)*t**.86,cx=w*(.68+dx*.35);
  const b=B*.96*(1+.37*extra);
  if(v){
   disc(cx,B*.763,b*.736*cap(v)**.64,spot);
   for(let i=0;i<6*v;i++){
    const y=B*(.08+i*.028);
    line(0,y,w,y,paper,1+v*.82)
   }
  }
  const glyphs=[...word],N=max(w>800?12:7,min(17,glyphs.length)),z=w/N;
  for(let i=0;i<N;i++){
   const x=z*i,deck=B-(noise(i+52)*.05)*B;
   const high=(.43+.52*noise(i+23))*B,mid=deck-high;
   const slant=(x-w*.5)*.094+dx*24;
   g.save();g.transform(1,0,-slant/max(1,high),1,x+slant,mid);
   if(D){
    box(0,0,z+.6,high*cap(D*1.57),ink);
    if(i%3!==1){
     crop(i,0,0,z,high*cap(D*1.57),.77);
     box(0,0,z,high*cap(D*1.57),i%4===0?spot:ink,i%4===0?.27:.18)
    }
   }
   if(m){
    const rows=16*m,step=high/max(1,rows);
    for(let j=0;j<rows;j++){
     const y=step*j+1;
     if(i%3===1&&lines.length)note(sample(i*7+j),3,y+6,z-6,paper,6*min(1,m),.86);
     else for(let k=0;k<5;k++)if(noise(76*i+6*j+k)>.54)box((k+.1)*z*.2,y,z*.088,min(step*.37,4),paper,.87)
    }
    line(z*.66,0,z*.66,-.067*B*m,ink,.74*m);
    disc(z*.66,-.067*B*m,2.13*m,spot)
   }
   if(T){
    const l=glyphs[i%glyphs.length],y=i%3===1?.08:i%3===0?.19:.05;
    const height=high*(.68+.19*noise(i+65))*T**.59;
    type(l,z*.039,high*y,z*.922,height,i%3===1?spot:paper,900);
    if(i%4===0||T>1.2)type(l,z*.057,high*y-1.8,z*.922,height,ink,900,.76)
   }
   g.restore()
  }
  if(v){
   const end=cap(v)*w;
   box(0,B-12,end,17*cap(v),ink);
   note(sample(0).toUpperCase(),15,B,end*.63,paper,11*cap(v));
   note(folio,end-36,B,34,spot,11*cap(v));
   const k=.45+v*.55;
   for(let i=0;i<4*v;i++){
    const y=B+13+i*4;
    line(0,y,end,y+44*v,spot,k)
   }
  }
  if(m){
   const h1=min(590,412*m),q=23+21*extra;
   for(let i=0;i<3;i++){
    const x=i===0?0:i===1?w-q:w*.5-.5*q;
    box(x,1000-h1*(.3+.25*i),q,h1,ink);
    for(let j=0;j<28*m;j++)box(x+4,991-j*8,q-8,1.8,j%3?spot:paper)
   }
  }
 }
 g.save();
 try{
  g.scale(W/w,H/h);g.textBaseline='alphabetic';g.textAlign='left';g.lineJoin='round';g.lineCap='butt';
  box(0,0,w,h,paper);
  if(L&&(d||s||r||grid))[frame,glass,stairs,drawing,city][mode]()
 }finally{g.restore()}
};

