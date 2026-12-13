// An atlas plate drawn in page coordinates. Only printed ink and marks
// are drawn here. The compositor owns the PDF, paper and reading layer.
window.cartography=function(g,W,H,o={}){
 const cap=(v,m=1)=>Math.min(m,Math.max(0,v));
 const L=cap(o.level??1,2),grid=L*cap(o.grid??1,2),d=L*cap(o.density??1,2),
  route=L*cap(o.route??1,2),scale=L*cap(o.scale??1,2);
 if(!L||(!grid&&!d&&!route&&!scale))return;
 const h=1000,w=W*h/H,spread=o.spread??(w>h),ax=cap(o.x??.5),ay=cap(o.y??.5),X=w*ax,Y=h*ay;
 const blue=o.color||'#223fc8',orange=o.accent||'#ff4825',folio=String(o.number??1).padStart(2,'0');
 const tau=2*Math.PI,{sin,cos}=Math;
 let seed=(o.seed??347)>>>0;
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const q=(rnd()-.5)*2,angle=-.23+q*.10;
 const pen=(width,c=blue,a=1)=>{g.lineWidth=width;g.strokeStyle=c;g.globalAlpha=cap(a);g.stroke()};
 function dot(x,y,r,c=blue,a=1){g.globalAlpha=cap(a);g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,tau);g.fill()}
 function plus(x,y,r){g.moveTo(x-r,y);g.lineTo(x+r,y);g.moveTo(x,y-r);g.lineTo(x,y+r)}
 function txt(value,x,y,size,c=blue){
  g.fillStyle=c;g.font='500 '+size+'px Onest, sans-serif';g.fillText(value,x,y)
 }
 g.save();
 try{
  g.scale(H/h,H/h);g.textBaseline='alphabetic';g.textAlign='left';
  g.lineCap='round';g.lineJoin='round';
  // The surveyed grid, rotated independently of the coast.
  if(grid){
   g.save();g.translate(X,Y);g.rotate(angle);
   const step=135/(.84+.16*grid),n=Math.ceil(Math.hypot(w,h)/step);
   g.beginPath();
   for(let i=-n;i<=n;i++){
    g.moveTo(i*step,-n*step);g.lineTo(i*step,n*step);
    g.moveTo(-n*step,i*step);g.lineTo(n*step,i*step)
   }
   pen(.54+.21*grid,blue,.33*grid**.68);
   g.beginPath();
   for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)plus(i*step,j*step,3.65*grid);
   pen(.84+.18*grid,blue,.94*grid);
   g.restore();
   // Registration ladder and fractional page positions
   g.beginPath();
   for(let i=0;i<=100;i++){
    const y=h*i/100,len=grid*(i%10===0?17:i%5===0?8:3.2);
    g.moveTo(w-8,y);g.lineTo(w-8-len,y);
    if(i%10===0){
     g.globalAlpha=cap(grid);txt((i/100).toFixed(1),w-32-len,Math.min(h-7,Math.max(12,y+3)),10)
    }
   }
   pen(.8,blue,grid)
  }
  if(d){
   // Each family of nested curves goes through two common shears.
   // This keeps the contour lines ordered around narrow passes.
   const ring=(cx,cy,rx,ry,theta,phase,band)=>{
    const N=64,A=cos(theta),B=sin(theta),Nline=band*d,bulge=.8+.2*L;
    const polar=[];
    for(let k=0;k<N;k++){
     const a=tau*k/N,v=1+bulge*(.16*sin(3*a+phase)+.057*sin(7*a-phase)+.026*cos(12*a-2*phase)+.012*sin(19*a));
     polar.push([v*cos(a),v*sin(a)])
    }
    for(let j=0;j<Nline;j++){
     const t=(j+1)/(Nline+1),alpha=cap(Nline-j)*cap(Math.sqrt(d)*1.58),r=t**.85*(.59+.39*L**.56);
     const pts=polar.map(([a,b])=>{
      let u=a*r,v=b*r;
      u+=.26*sin(3.8*v+phase)+.04*sin(10*v+phase);
      v+=.11*sin(u*5+phase)+.028*cos(u*15-phase);
      return [cx+A*u*rx-B*v*ry,cy+B*u*rx+A*v*ry]
     });
     const start=pts[N-1];
     g.beginPath();g.moveTo((start[0]+pts[0][0])/2,(start[1]+pts[0][1])/2);
     for(let k=0;k<N;k++){
      const [x,y]=pts[k],[a,b]=pts[(k+1)%N];
      g.quadraticCurveTo(x,y,(x+a)/2,(y+b)/2)
     }
     g.closePath();
     if(j===0||j===9||j===23){g.globalAlpha=alpha*(j?.043:.72);g.fillStyle=blue;g.fill()}
     pen(j%5===0?1.44+.32*L:.6+.12*L,blue,alpha*(j%5===0?.96:.64))
    }
   };
   ring(w*(.24+.27*(ax-.5)),625+(ay-.5)*300,spread?315:209,388,.44+q*.17,q*2.2,21);
   ring(w*(.86+.2*(ax-.5)),143+(ay-.5)*185,spread?313:152,232,-.77+q*.2,q+2,14)
  }
  // A large cut folio. An outlined letterpress impression bridges the
  // solid blue slices. Its path has no connection to the shape of the PDF.
  if(scale){
   g.save();
   const z=Math.pow(scale,.68),size=644*z;
   g.translate(w*(spread?.55:.59)+(X-w/2)*.15,617+(Y-500)*.29);
   g.rotate(angle+.04);g.font='900 100px SvOnest900, Onest, sans-serif';
   if('letterSpacing'in g)g.letterSpacing='-5.4px';
   const fw=g.measureText(folio).width;
   g.scale((spread?1.01:.85)*w*z/fw,size/100);
   g.translate(-fw*.5,34);
   g.globalAlpha=cap(1.32*Math.sqrt(scale));g.strokeStyle=blue;g.fillStyle=blue;
   g.lineWidth=.32/Math.max(.5,Math.min(z,1));g.strokeText(folio,0,0);
   const width=fw*cap(scale**.55*.63);
   g.save();g.beginPath();
   g.rect(-1,-15,width+1,17);
   g.rect(fw-width,-47,width,26);
   g.rect(-1,-72,fw*cap(scale-.68),25);
   g.clip();g.fillText(folio,0,0);g.restore();
   if(scale>.38){
    g.save();g.beginPath();g.rect(fw*.25,-24,fw*.97*cap((scale-.38)*2.56),6);
    g.clip();g.fillText(folio,5.7*scale,-.3);g.restore()
   }
   g.lineWidth=.13;
   for(let i=0;i<3*scale;i++){
    const p=(i+1)*2.6*scale;g.globalAlpha=cap(3*scale-i);
    g.strokeText(folio,p,-p*.9)
   }
   g.restore()
  }
  if(route){
   // One irregular survey traverse goes through the exact movable point.
   const z=cap(route),width=1.1+2.6*route,step=108;
   const mark=[];
   for(let i=-step;i<=step;i++){
    const t=i/step,p=Math.abs(t),end=t<0?-w*.085:1.085*w,b=t<0?919:81;
    const sway=sin(Math.PI*p)*(66*sin(13*t+q)+14*sin(47*t-q)+4*sin(162*t));
    const jitter=rnd()*2-1;
    const x=X+(end-X)*p+sway+jitter*2,y=Y+(b-Y)*p+sway*.5+sin(21*t)*14+jitter*2;
    if(Math.abs(t)<=z)mark.push(i?[x,y,i]:[X,Y,i])
   }
   g.beginPath();for(const [x,y] of mark)g.lineTo(x,y);
   pen(width+1.9,'#fff',route);pen(width,orange,Math.sqrt(route)*1.54);
   for(const [x,y,i] of mark)if(i%23===0)dot(x,y,3.9*route,orange);
   const r=16*route**.82;
   dot(X,Y,r+3*z,'white');dot(X,Y,r,orange);
   g.beginPath();g.arc(X,Y,r*1.7,0,tau);pen(1.06,orange,z);
   g.beginPath();plus(X,Y,r*.56);pen(1.6,'white',z);
   const label=ax.toFixed(3)+'  '+ay.toFixed(3);
   const right=w-X>Math.max(X*.62,2*r+7*15*route**.64);
   const fs=Math.min((Math.max((right?w-X:X)-r*2,1))/7,15*route**.64),dx=right?r*2:-r*2-fs*6.75;
   const turn=(Y<100&&right||Y>900&&!right)?-angle:angle;
   g.save();g.translate(X,Y);g.rotate(turn);g.globalAlpha=cap(route*2.54);
   g.fillStyle=orange;g.fillRect(dx,-fs*.95,fs*6.75,fs*1.36);
   txt(label,dx+fs*.26,fs*.07,fs,'#fff');g.restore()
  }
 }finally{g.restore()}
};
