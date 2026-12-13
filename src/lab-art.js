// Five original margin plates. All geometric units refer to one 700×1000 leaf.
// The centre stays light for the book layer assembled by the compositor.
window.labArt=function(g,W,H,o={},mode=0,input={}){
 const clip=(v,m=1)=>Math.max(0,Math.min(m,v)),L=clip(o.level??1,2);
 if(!(W>0&&H>0))return;
 const {PI,sin,cos,abs,sqrt,floor}=Math,tau=2*PI;
 const spread=o.spread??W>H,split=spread?clip(o.split||.5):1;
 const [paper,ink,spot]=[
  ['#f3eed8','#103e30','#ef820e'],['#e9eeff','#1632c8','#ff510e'],
  ['#ffedf0','#5b0e38','#ab83fb'],['#edf0e7','#161d1c','#caff16'],
  ['#fff7f1','#ed2a19','#9a89f4']
 ][mode].map((v,i)=>i===1?o.color||v:i===2?o.accent||v:v);
 const D=clip(o.density??1,2),G=clip(o.grid??1,2),R=clip(o.route??1,2),S=clip(o.scale??1,2);
 const xBias=(clip(o.x??.55)-.55)*86,yBias=(clip(o.y??.46)-.46)*225;
 const opacity=clip(L*1.95),develop=clip((L-.23)*1.6),late=clip(L-1);
 const z=(.55+.45*sqrt(L))*(.48+.52*S);
 const src=input.canvas;
 const save=fn=>{g.save();try{fn()}finally{g.restore()}};
 const rect=(x,y,w,h,c,a=1)=>{g.fillStyle=c;g.globalAlpha=clip(a);g.fillRect(x,y,w,h)};
 const line=(c,t=1,a=1)=>{g.strokeStyle=c;g.lineWidth=t;g.globalAlpha=clip(a);g.stroke()};
 const fill=(c,a=1)=>{g.fillStyle=c;g.globalAlpha=clip(a);g.fill()};
 const disk=(x,y,r)=>{g.beginPath();g.arc(x,y,r,0,tau)};
 const rule=(x,y,X,Y,c,t,a)=>{g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);line(c,t,a)};
 save(()=>{
  rect(0,0,W,H,'#fff');
  if(!L)return;
  rect(0,0,W,H,paper,clip(L*1.15));
  for(let page=0;page<1+Number(spread);page++)save(()=>{
   const f=Number(o.number||1)+page,folio=String(f).padStart(2,'0');
   const right=spread?page===1:o.side===1||o.side==='right'||(o.side==null&&f%2===1);
   const l=page?split:0,w=page?1-split:split;
   const runs=(input.lines||[]).filter(p=>p.x+p.w/2>=l&&p.x+p.w/2<l+w&&p.text?.trim());
   const images=(input.images||[]).filter(p=>p.x+p.w/2>=l&&p.x+p.w/2<l+w&&p.w>.018&&p.h>.018);
   const lead=runs.filter(p=>/\p{L}/u.test(p.text)).sort((a,b)=>b.h-a.h);
   const words=lead.slice(0,12).map(p=>p.text).join(' ').match(/[\p{L}\p{M}]{3,}/gu)||[];
   const term=i=>(words[i%words.length]||folio).toUpperCase();
   const glyph=i=>term(i)[0]||folio[0];
   const body=runs.map(p=>p.text.trim()).join(' ').slice(0,900)||folio;
   const motes=body.replace(/\s+/gu,'')||folio;
   let seed=((o.seed??1297)^Math.imul(f+7,138467357)^Math.imul(mode+1,16777619))>>>0;
   const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   const phase=tau*rnd();
   g.translate(W*l,0);g.scale(W*w/700,H/1000);
   g.beginPath();g.rect(0,0,700,1000);g.clip();
   // Local x is distance from fore-edge. Only geometry is reflected.
   if(right){g.translate(700,0);g.scale(-1,1)}
   g.translate(xBias*.32-128*(1-clip(L*1.5)),yBias*.18);
   g.lineJoin='round';g.textAlign='left';g.textBaseline='alphabetic';
   function label(t,x,y,size,c=ink,angle=0,weight=500,width=0,a=1,outline=0){
    if(!t||size<=0||a<=0)return;
    save(()=>{
     g.translate(x,y);g.rotate(angle);g.font=weight+' '+size+'px Onest, sans-serif';
     g.globalAlpha=clip(a*opacity);
     const actual=width||right?g.measureText(t).width:0;
     if(width&&actual>0)g.scale(width/actual,1);
     if(right){g.translate(actual,0);g.scale(-1,1)}
     if(outline){g.strokeStyle=c;g.lineWidth=outline;g.strokeText(t,0,0)}
     else{g.fillStyle=c;g.fillText(t,0,0)}
    })
   }
   function crop(j,x,y,b,h,zoom=1,tint=null){
    const q=images[j%images.length]||lead[j%lead.length]||{x:l,y:0,w,h:1};
    if(!src||!(q.w>0&&q.h>0&&b>0&&h>0))return;
    const a=q.w*src.width,c=q.h*src.height,k=Math.min(a/b,c/h)/zoom;
    const sx=q.x*src.width+(a-b*k)*(.48+.33*sin(j+phase));
    const sy=q.y*src.height+(c-h*k)*(.5+.35*cos(j+phase));
    save(()=>{
     if(right){g.translate(2*x+b,0);g.scale(-1,1)}
     g.globalAlpha=opacity;
     g.drawImage(src,sx,sy,k*b,k*h,x,y,b,h);
     if(tint){g.globalCompositeOperation='multiply';rect(x,y,b,h,tint,.84*opacity)}
    })
   }
   if(mode===0){
    // Pressed flowers. Tapered leaflets with oblique ribs, seed spirals and
    // individual dry-point hatching, all growing out of one curved stalk.
    const X=104+24*sin(phase)+xBias,Y=(right?389:248)+yBias+280*(1-clip(L));
    const t=clip(.35+.65*L,1.4),n=9+floor(6*rnd());
    const flower=(cx,cy,size,twist)=>save(()=>{
     g.translate(cx,cy);g.rotate(twist);g.scale(size,size);
     for(let j=0;j<n;j++)save(()=>{
      g.rotate(j*tau/n+.084*sin(j+phase));
      const h=91+31*sin(j*7+phase),b=17+8*cos(j*7+phase);
      g.beginPath();g.moveTo(0,-9);g.bezierCurveTo(-b,-30,-b*1.8,-h-7,-3,-h);
      g.bezierCurveTo(b*.6,-h-12,b*1.85,-h+5,0,-9);g.closePath();
      fill(paper,opacity);line(ink,1.22,opacity);
      g.beginPath();
      const m=floor(4+8*D*L);
      for(let i=0;i<m;i++){
       const u=(i/m-.5)*1.4;
       g.moveTo(0,-13);g.quadraticCurveTo(u*b*2,-h*.64,u*b*.72,-h*(.72+.21*cos(i*7)**2))
      }
      line(ink,.65,opacity*G*.82)
     });
     disk(0,0,24);fill(spot,opacity*R);
     g.globalAlpha=opacity;g.fillStyle=ink;
     for(let j=0;j<175*t*D;j++){
      const a=j*2.39996,r=1.85*sqrt(j),x=r*cos(a),y=r*sin(a);
      g.fillRect(x-.96,y-.96,1.92,1.92)
     }
    });
    label(glyph(0),-32,right?324:557,458*z,spot,-.06,900,271*z,.97*R);
    label(term(1),12,977,83*z,ink,0,800,298*z);
    label(lead[0]?.text?.slice(0,58),20,34,13,ink,0,500,Math.min(397,(lead[0]?.text.length||0)*6.4));
    const foot=900+37*sin(phase);
    g.beginPath();g.moveTo(155,foot);g.bezierCurveTo(-29,foot-172,222,Y+251,X,Y);line(ink,3.4,opacity);
    g.beginPath();g.moveTo(159,foot);g.bezierCurveTo(-21,foot-172,226,Y+251,X+5,Y);line(ink,1,opacity);
    for(let j=0;j<5+floor(3*late);j++)save(()=>{
     const u=.17+.135*j,A=1-u;
     const x=X*A**3+3*222*u*A**2-3*29*A*u*u+155*u**3;
     const y=Y*A**3+3*(Y+251)*u*A**2+3*(foot-172)*A*u*u+foot*u**3;
     g.translate(x,y);g.rotate((j%2?-1:1)*(.53+.51*rnd()));
     const len=(90+94*rnd())*z*(.68+.32*develop),b=len*(.105+.09*rnd());
     g.beginPath();g.moveTo(0,0);g.bezierCurveTo(-b,-.22*len,-1.5*b,-.4*len,-3,-len);
     g.bezierCurveTo(2*b,-.4*len,.95*b,-.19*len,0,0);g.closePath();
     fill(j%2?ink:paper,opacity);line(ink,1.15,opacity);
     g.clip();g.beginPath();g.moveTo(0,0);g.lineTo(-3,-len);
     for(let k=0;k<22*D*t;k++){
      const v=k/(22*D*t);
      for(const s of [-1,1]){g.moveTo(-3*v,-v*len);g.lineTo(s*b,-v*len-len*.19)}
     }
     line(j%2?paper:ink,.73,opacity*G)
    });
    flower(X,Y,1.24*z,phase+.13*L);
    if(L>.5){
     const r=clip(L-.5,1.2);
     rule(105,797,171,672,ink,1.8,develop);
     flower(171,672,.69*r,phase+1)
    }
    rule(11,891,208,891,ink,.8,G*develop);
    label('('+folio+')',13,887,25,ink);
    label(term(2),74,884,12,ink,0,500,126,develop)
   }
   if(mode===1){
    // Eccentric optical apertures sample one image at different scales.
    const y0=(right?631:348)+yBias,x0=78+xBias,r0=(141+14*sin(phase))*z;
    const cross=(x,y,r,c,t)=>{rule(x-r,y,x+r,y,c,t,R*opacity);rule(x,y-r,x,y+r,c,t,R*opacity)};
    rect(-182,-35,229+late*54,1070,ink,opacity);
    label(term(0),65,975,168*z,ink,-PI/2,800,930,1,1.6);
    function lens(j,x,y,r,k){
     if(r<1)return;
     save(()=>{
      disk(x,y,r);fill(ink,opacity);g.clip();
      crop(j,x-r,y-r,r*2,r*2,k,'#849fff');
      if(!images.length)save(()=>{
       g.globalCompositeOperation='multiply';
       label(glyph(j),x-r*1.22,y+r*.92,2.86*r,ink,-.12,900,r*2.21,.92)
      });
      const s=r*.45/(.65+D*.35);
      g.beginPath();
      for(let i=-r;i<=r;i+=s){
       g.moveTo(x+i,y-r);g.lineTo(x+i,y+r);
       g.moveTo(x-r,y+i);g.lineTo(x+r,y+i)
      }
      line('#fff',1.05,opacity*G*.54);
      cross(x,y,r*.32,spot,2.7)
     });
     disk(x,y,r);line(ink,3.7,opacity);
     disk(x,y,r+8);line(ink,.88,opacity*G);
     const count=60+floor(90*D*L);
     g.beginPath();
     for(let i=0;i<count;i++){
      const a=tau*i/count,l=i%10===0?20:i%5===0?13:5;
      g.moveTo(x+(r+8)*cos(a),y+(r+8)*sin(a));
      g.lineTo(x+(r+8+l)*cos(a),y+(r+8+l)*sin(a))
     }
     line(ink,.88,opacity*G);
     disk(x+r*cos(phase),y+r*sin(phase),5.5);fill(spot,R*develop);
     label('×'+Math.round(k*10)/10,x+r*.42,y+r*.54,25,spot,0,700,0,R)
    }
    if(L>.24)lens(0,131+xBias,(right?211:786)+yBias*.28,74*z*clip(1.84*L),2.3+L);
    if(L>.78)lens(1,62,(right?371:601),47*clip((L-.78)*2.4),4+2*L);
    lens(0,x0,y0,r0,1.05+.45*L);
    rule(-50,y0+2,361,y0+2,spot,.95,develop*R);
    cross(337,y0+2,12,spot,1.5);
    label(folio,55,right?108:967,111*z,ink,0,800,148*z);
    label(body.slice(0,54),28,948,13,'#fff',-PI/2,500,385);
    label(term(1),68,right?938:91,27,spot,0,700,166,R);
    if(late){lens(2,190,right?904:87,48*late,3);cross(245,right?904:87,8,spot,2)}
   }
   if(mode===2){
    // The entire plume follows a winding current. The seed index is stable
    // while the slider expands its orbit and releases the next particles.
    const y0=(right?276:740)+yBias,x0=96+xBias;
    const drift=t=>x0+46*sin(t*9+phase)*L+16*cos(t*13);
    const rise=t=>y0+(right?1:-1)*t*(240+424*sqrt(L));
    label(glyph(0).toLowerCase(),-83,right?896:378,508*z,spot,.11,900,374*z,.68*R);
    const layers=[[],[],[],[]],N=floor(420+1020*L*D);
    for(let i=0;i<N;i++){
     const t=rnd(),a=tau*rnd(),r=rnd()**1.65*(31+58*t+54*sin(t*9+phase)**2)*z;
     const x=drift(t)+cos(a)*r,y=rise(t)+sin(a)*r*.81,rad=.4+3.4*rnd()**5*z;
     layers[i%4].push([x,y,rad])
    }
    for(const [j,pts] of layers.entries()){
     g.fillStyle=j===3?spot:ink;
     g.globalAlpha=clip(opacity*D*[.92,.55,.3,.98][j]);
     for(const [x,y,r] of pts){
      if(r<1.8)g.fillRect(x-r,y-r,2*r,2*r);
      else{disk(x,y,r);g.fill()}
     }
    }
    // Fluted, hollow spore walls with unequal pores.
    function cell(x,y,r,j){
     if(r<1)return;
     const a0=j*1.6+phase;
     const p=(a,k)=>{const q=r*k*(1+.1*sin(3*a+a0)+.11*cos(5*a+2*a0)+.026*sin(13*a));return [x+q*cos(a),y+q*sin(a)]};
     g.beginPath();
     for(let i=0;i<96;i++)g.lineTo(...p(tau*i/96,1));
     g.closePath();fill(j%2?paper:ink,opacity);line(ink,1.1,opacity);
     g.beginPath();
     const n=36+floor(78*D*L);
     for(let i=0;i<n;i++){
      const a=i*tau/n;
      g.moveTo(...p(a,.43+.13*cos(9*a)));g.lineTo(...p(a+.16,.92))
     }
     line(j%2?ink:paper,.74,G*opacity);
     disk(x,y,.33*r);fill(spot,R*opacity);
     label(motes[j%motes.length],x-.19*r,y+.2*r,.53*r,ink,-.08,700,r*.36)
    }
    for(let j=0;j<11;j++){
     const t=j/12;
     cell(drift(t)+65*cos(phase+j*3),rise(t),z*(9+(j%3?14:33))*clip(L*1.5-t),j)
    }
    cell(x0,y0,82*z,0);
    const rad=109*z,A=term(1)+'   /   '+term(2)+'   /   '+folio;
    for(let i=0;i<A.length;i++){
     const a=tau*i/A.length+phase+.62*L;
     label(A[right?A.length-1-i:i],x0+rad*cos(a),y0+rad*sin(a),Math.min(31,rad*4/A.length),ink,a+PI/2,600)
    }
    label(term(0).toLowerCase(),8,right?973:76,75*z,ink,0,700,331*z);
    label(body.slice(0,49),12,right?993:96,11,ink,0,500,264,develop)
   }
   if(mode===3){
    // A typographic electrophoresis strip. The actual text controls every
    // rung, the gaps and the relative positions of the two strands.
    const X=99+xBias,freq=2.2+1.14*L,y0=phase-yBias/100;
    const point=(t,k)=>X+k*cos(t*freq*PI+y0)*(55+23*L)*z;
    rect(-160,-34,367+late*38,1068,ink,opacity);
    const n=32+floor(34*D);
    const step=982/n;
    for(let i=0;i<n;i++){
     const t=i/n,y=step*i+8;
     const s=motes.charCodeAt(i%motes.length),u=point(t,1),v=point(t,-1);
     const l=Math.min(u,v),r=Math.max(u,v),delta=r-l;
     const front=u>v,light=s%7===0||s%13===0;
     rect(l,y,delta,step*(.13+(s%6)*.102),light?spot:paper,opacity*(light?R:.64*D));
     if(delta>39)label(motes.slice(i,i+Math.max(1,floor((delta-10)/7))),l+4,y+step*.64,11,ink,0,700,delta-9,develop);
     const a=front?spot:paper;
     rect(5,y,3+(s%16),1.4,a,opacity*G);
     rect(186,y,6+(s%12),1.6,a,opacity*G);
     if(i%5===0)label(String(i+1).padStart(2,'0'),217,y+8,11,ink,0,600,0,G);
     if(i%4===0)label(motes[i%motes.length],u-9,y+9,27,spot,0,900,18,R)
    }
    for(const k of [-1,1]){
     g.beginPath();
     for(let i=0;i<=144;i++)g.lineTo(point(i/144,k),i*6.82+8);
     line(k<0?spot:paper,k<0?3.7:1.5,opacity*G)
    }
    save(()=>{
     g.translate(0,(right?204:649)+yBias*.55);
     g.rotate((right?1:-1)*.029*L);
     rect(-15,0,263+25*late,142*z,spot,opacity*R);
     label(glyph(0)+glyph(1),-12,128*z,171*z,ink,0,900,246+30*late);
     label(term(2),13,158*z,14,paper,0,600,156)
    });
    label(term(0),243,957,37*z,ink,-PI/2,900,435*z,.85*G);
    label(folio,210,right?975:96,91*z,ink,0,900,107*z)
   }
   if(mode===4){
    // A split graft: two independently scaled cut faces, a borrowed strip
    // of the original photograph and a hand-sutured oblique seam.
    const seam=t=>102+xBias+72*sin(phase+t*5)*sqrt(L)+13*sin(t*15+phase);
    const edge=Array.from({length:81},(_,i)=>[seam(i/80)+(rnd()-.5)*12*L,i*13-20]);
    const flank=(j,draw)=>save(()=>{
     g.beginPath();g.moveTo(j?368:-170,-20);
     for(const [x,y] of edge)g.lineTo(x,y);
     g.lineTo(j?368:-170,1020);g.closePath();g.clip();
     rect(-100,-30,413,1060,j?paper:spot,opacity*(j?1:R));
     if(!j)crop(0,-27,165+yBias,238,416,1+.18*L,'#decaff');
     draw()
    });
    const A=term(0).slice(0,7),B=term(1).slice(0,7);
    for(let j=0;j<2;j++)flank(j,()=>{
     const x=j?41:-43,y=j?252:273,t=j?1:-1;
     label(A,x,y,287*z,ink,t*.052*L,900,302*z);
     label(glyph(2),x-67,717+64*t*L,571*z,j?ink:paper,-.04*t*L,900,324*z);
     label(B,x,972-31*t*L,282*z,j?spot:ink,-.07*t,900,272*z,R);
     if(j){
      crop(1,106,432+yBias*.48,136*z,130*z,1.6);
      label(folio,164,570+yBias*.48,94*z,ink,0,800,102*z)
     }
    });
    const at=(right?654:338)+yBias;
    save(()=>{
     g.translate(-25,at);g.rotate((right?.14:-.12)*L);
     rect(0,0,304*z,57,ink,opacity);
     label(term(2),19,45,51,paper,0,700,268*z);
     label(body.slice(0,37),45,71,11,ink,0,500,198*z)
    });
    g.beginPath();
    for(const [x,y] of edge)g.lineTo(x,y);
    line('#181410',1.8,opacity*G);
    const n=13+floor(18*D*L);
    for(let i=0;i<n;i++){
     const y=(i+.45)*1000/n,x=seam(y/1000),a=(10+rnd()*15)*z;
     const h=(rnd()-.5)*29;
     g.beginPath();g.moveTo(x-a,y-h);g.quadraticCurveTo(x+3,y-11*L,x+a,y+h);
     line('#161311',2.8,opacity*G);
     for(const j of [-1,1]){disk(x+j*a,y+j*h,3);fill('#161311',opacity*G)}
    }
    if(late)label(glyph(1),-51,724,634,ink,-.058,900,411,late,2)
   }
  })
 })
}
