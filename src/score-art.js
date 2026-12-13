// Five scores conducted by the source page. All measurements are relative
// to a 1000-unit trim. The compositor adds the complete original afterwards.
window.scoreArt=function(g,W,H,o={},mode=0,input={}){
 const limit=(n,m=1)=>Math.max(0,Math.min(m,n)),L=limit(o.level??1,2);
 const w=1000*W/H,h=1000,spread=o.spread??w>1100;
 const density=limit(o.density??1,2),grid=limit(o.grid??1,2),route=limit(o.route??1,2),scale=limit(o.scale??1,2);
 const {sin,cos,PI}=Math,tau=PI*2,X=limit(o.x??.5),Y=limit(o.y??.5),f=String(o.number??1).padStart(2,'0');
 const z=L**.74,extra=Math.max(0,L-1),full=limit(L),A=limit(L*1.7);
 let seed=(o.seed??347)>>>0;
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const lines=(input.lines||[]).filter(q=>q.text?.trim()&&q.w>0&&q.h>0);
 const clean=lines.filter(q=>/\p{L}/u.test(q.text));
 const heads=clean.slice().sort((a,b)=>b.h-a.h).slice(0,6);
 const words=heads.map(q=>q.text).join(' ').match(/[\p{L}\p{M}]{3,}/gu)||[];
 const word=o.title?.trim()||words.find(q=>q.length>4&&q.length<14)||words[0]||f;
 const second=words.find(q=>q!==word&&q.length>3)||word;
 const phrase=i=>clean.length?clean[i%clean.length].text.trim().slice(0,86):f;
 const photos=(input.images||[]).filter(q=>q.w>.025&&q.h>.028).sort((a,b)=>b.w*b.h-a.w*a.h);
 const [tone,spot,stock]=[
  ['#19181b','#eb351f','#fffdf6'],['#2133c1','#ebff38','#f6f8ff'],
  ['#211c24','#ff7138','#f7f4fa'],['#005242','#e42785','#fff9fd'],['#211c25','#aa3036','#fff9e7']
 ][mode]||[];
 const ink=o.color||tone,hot=o.accent||spot,paper=stock||'#fff';
 const draw=fn=>{g.save();try{fn()}finally{g.restore()}};
 function box(x,y,b,d,c){g.fillStyle=c;g.fillRect(x,y,b,d)}
 function clip(x,y,b,d,fn){draw(()=>{g.beginPath();g.rect(x,y,b,d);g.clip();fn()})}
 function stroke(c,t){g.strokeStyle=c;g.lineWidth=t;g.stroke()}
 function disk(x,y,r,c){g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=c;g.fill()}
 function line(x,y,b,d,c,t){g.beginPath();g.moveTo(x,y);g.lineTo(b,d);stroke(c,t)}
 function font(s,k=400){
  g.font=k+' '+s+'px '+(k===400||k===500?'Onest':'SvOnest'+k)+', Onest, sans-serif'
 }
 function label(t,x,y,size,c,m=w,k=500){
  font(size,k);g.fillStyle=c;g.fillText(t,x,y,m)
 }
 function type(t,x,y,b,em,c,k=700,outline=0){
  if(!t||!(b>0&&em>0))return;
  draw(()=>{
   font(100,k);if('letterSpacing'in g)g.letterSpacing='-3.5px';
   const tw=g.measureText(t).width;
   g.translate(x,y);g.scale(Math.min(b/Math.max(tw,1),em*(.015+.016*full)),em*.01);
   if(outline){g.lineWidth=outline;g.strokeStyle=c;g.strokeText(t,0,0)}
   else{g.fillStyle=c;g.fillText(t,0,0)}
  })
 }
 // A close crop stays inside the actual image, or the display type when
 // the PDF has no images. No external illustrations or invented titles.
 function sample(i,x,y,b,d,u=.5,v=.5,zoom=1){
  if(!(b>0&&d>0))return;
  const src=input.canvas,r=photos[i%photos.length];
  if(!src||!r){
   // Keep small caption glyphs sharp even when the PDF is a thumbnail.
   const letters=Array.from(word.toUpperCase()),letter=letters[i%letters.length];
   const dark=i%3!==1;
   clip(x,y,b,d,()=>{
    box(x,y,b,d,dark?ink:paper);
    type(letter,x-b*.21,y+d*.96,b*1.48,d*1.44,dark?paper:ink,i%2?500:900)
   });
   return
  }
  const rw=r.w*src.width,rh=r.h*src.height,fit=Math.min(rw/b,rh/d)/zoom;
  const sw=b*fit,sh=d*fit;
  g.drawImage(src,r.x*src.width+(rw-sw)*u,r.y*src.height+(rh-sh)*v,sw,sh,x,y,b,d)
 }
 function staff(){
  // Durations come from the real line lengths. Picture notes have stems
  // reaching other voices and sometimes break out into a small chord.
  const head=word.toUpperCase(),foot=second.toUpperCase(),size=z*scale;
  const tx=w*(.014-.092*extra),ty=55+120*full+(Y-.5)*53;
  type(head,tx,ty,w*(.55+.39*size),211*size,hot,500);
  type(foot,w*(.06+.18*(1-X)),983,w*(.76+.16*extra),185*size,ink,700);
  for(let band=0;band<2;band++){
   const top=band===0,sy=top?34:817;
   const shape=t=>sy+z*((top?38:29)*sin(6*t+(top?.2:2.1)+X)+(top?61:44)*t+9*cos(11*t));
   if(grid)for(let k=0;k<5;k++){
    g.beginPath();
    for(let j=0;j<=56;j++){const t=j/56;g.lineTo(t*w,shape(t)+k*12*z)}
    stroke(top?ink:hot,(.65+.38*z)*grid)
   }
   const n=Math.ceil((spread?19:12)*density*(.15+.85*z));
   for(let j=0;j<n;j++){
    const q=lines[(j+band*13)%lines.length],ratio=q?.w||(.4+.3*sin(j*1.8));
    const t=(j+.2+rand()*.42)/n,x=t*w,y=shape(t)+Math.round(ratio*10)*6*z;
    const tall=(22+ratio*84)*z,asc=j%4===2?-1:1,mark=j%4===band?hot:ink;
    if(j%4===1){
     const b=(w/n)*(.63+ratio*.77)*z,d=(43+ratio*61)*z;
     sample(j,x-b*.7,y-d*.5,b,d,rand(),.34,1.32);
     box(x-b*.7,y+d*.5,b,4*z,mark)
    }else{
     draw(()=>{g.translate(x,y);g.rotate(-.35);g.scale(1.48,1);disk(0,0,6.7*z,mark)});
     line(x+7*z,y,x+7*z,y+tall*asc,mark,1.65*z);
     if(j%3===0)box(x+7*z,y+tall*asc,w*ratio*.10,6*z,mark)
    }
   }
   if(route){
    const x=w*(top?.034:.958);
    draw(()=>{g.translate(x,top?198:805);g.rotate(top?PI/2:-PI/2);
     label(phrase(band+1),12,0,12*z,ink,328);
     line(0,8,411*full,8,ink,.8*route);disk(411*full,8,3.1*z*route,hot)
    })
   }
  }
 }
 function resonance(){
  // A photograph is sampled at successive focal lengths. One edge of
  // each circular wave carries a sliver of the preceding exposure.
  const ring=(x,y,R,dir,id)=>{
   const r=R*z,sign=dir>0?1:-1;
   draw(()=>{
    g.translate(x,y);g.scale(spread?1.32:1,1);
    if(grid){
     const n=9+Math.ceil(density*L*12);
     for(let i=n;i>=1;i--){
      const t=i/n,rho=r*(.47+t**1.32*.88);
      g.beginPath();g.arc(r*t*.17*sign,t*r*.14,rho,0,tau);
      stroke(ink,grid*(i%5?1.18:4.2)*z)
     }
    }
    disk(0,0,.76*r,ink);
    const count=5+Math.floor(3*density);
    if(density)for(let i=0;i<count;i++)draw(()=>{
     const t=1-i/count,rr=.63*r*t;
     g.beginPath();g.arc(0,0,rr,0,tau);g.clip();
     sample(id,-rr,-rr,rr*2,rr*2,.34+.27*t,.68-.41*t,1+1.5*(1-t));
     if(i%2===1){g.globalCompositeOperation='multiply';disk(0,0,rr,ink)}
    });
    disk(0,0,.13*r,hot);disk(0,0,.028*r,ink);
    if(route){
     g.rotate(dir*.32);
     line(-r*1.43,0,r*1.43,0,hot,route*(3+z*2));
     disk(r*1.43,0,route*12*z,hot)
    }
   })
  };
  ring(w*(.16+.17*X),14,207,1,0);ring(w*(.65+.23*X),991,244,-1,1);
  const out=word.toUpperCase(),size=scale*z;
  for(let j=0;j<2;j++){
   const x=j?w*.013:w*.48,y=j?968:42+116*full,em=172*size;
   const str=j?f:out,b=j?w*.37:w*.50;
   for(let k=Math.floor(7*density*L);k>0;k--)
    type(str,x+(j?1:-1)*k*8*z,y+(!j?1:-1)*k*5*z,b,em,ink,900,.47);
   type(str,x,y,b,em,ink,900)
  }
 }
 function syncopation(){
  // Displaced bars share one baseline, but quarter notes arrive late.
  const lilac='#bba6ff',n=spread?12:8;
  for(let band=0;band<2;band++){
   const top=!band,beat=top?[1,.31,.7,1.42,.32,1.06,.41,.82]:[.5,.92,.35,1,.55,1.27,.63,1.05];
   const step=w/n,move=top?1:-1;
   for(let j=0;j<n;j++){
    const q=beat[j%8],lag=(j%2===0?6:42)*z,x=j*step,y=top?lag:1000-lag;
    const d=(72+86*q)*z,b=step*(.55+.43*full);
    if(j%3===band&&density){
     sample(j,x,y-(top?0:d),b,d,limit((j+.4)/n),Y,1.4+density*.22);
     box(x,y+(top?d:-d),b,move*11*z,hot)
    }else if(density)box(x,y,b,d*move,j%2===band?lilac:ink);
    if(grid)box(x,y+move*(d+11*z),step*.38,move*6*grid*z,ink);
   }
   const str=(top?word:second).toUpperCase();
   const base=top?50+107*full:971;
   for(let j=0;j<4;j++){
    const left=w*j*.25,offset=(j%2===0?-12:33)*z;
    clip(left,top?0:715,w*.25,285,()=>{
     const x=w*(.008-.074*extra),em=155*scale*z;
     const b=w*(.984+.18*extra);
     type(str,x,base+offset,b,em,hot,900);
     if(j%2===band&&density)clip(left,top?0:1000-z*157,w*.25,z*157,()=>{
      type(str,x,base+offset,b,em,paper,900)
     })
    })
   }
  }
  if(route)for(let j=0;j<2;j++){
   const b=(j?63:43)*z*route,x=j?w-b:0,t=j?236:517;
   box(x,t,b,181*z,j?hot:lilac);
   draw(()=>{g.translate(x+b*.85,t);g.rotate(PI*.5);type(f,0,0,166*z,b,ink,800)})
  }
 }
 function choir(){
  // Text from different lines keeps distinct entries and line lengths.
  // Each voice sings outwards from a different point on the same arch.
  const fan=(x,y,sgn,R,id)=>{
   const r=R*z,n=Math.ceil((spread?58:35)*density*(.5+L*.5));
   draw(()=>{
    g.translate(x,y);g.scale(spread?1.75:1,1);
    if(grid)for(let k=0;k<3;k++){
     g.beginPath();g.arc(0,0,r*(.41+k*.12),0,tau);stroke(ink,grid*(k===2?1.4:.55))
    }
    for(let j=0;j<n;j++){
     const a=(j+.5)/n*PI*sgn;
     const lead=r*(.45+.14*sin(j*.67)),len=r*(.49+.42*rand());
     draw(()=>{
      g.rotate(a);if(cos(a)<0){g.translate(lead+len,0);g.rotate(PI)}
      else g.translate(lead,0);
      label(phrase(id+j),0,0,(j%5?9:16)*z,j%4?ink:hot,len,j%5?500:800)
     })
    }
    if(route){
     for(let j=0;j<7;j++){
      const a=(j+.5)/7*PI*sgn;
      disk(cos(a)*r*.25,sin(a)*r*.25,route*r*.043,j%3===0?hot:ink)
     }
    }
   })
  };
  fan(w*(.46+.09*X),-7,1,191,0);fan(w*(.43+.12*X),1007,-1,192,14);
  for(let j=0;j<2;j++)draw(()=>{
   g.translate(j?w*.989:w*.013,j?789:213);g.rotate(j?-PI/2:PI/2);
   const t=(j?word:second).toUpperCase();
   const em=scale*z*(spread?144:101);
   type(t,0,-.04*em,576,em,ink,800);
   type(t,0,-.44*em,576,em,hot,800,1.3)
  });
  if(scale){
   type(f,w*.035,113,w*.126,105*scale*z,hot,600);
   type(f,w*.839,963,w*.126,105*scale*z,hot,600)
  }
 }
 function pause(){
  // The rests are empty. Two dark brackets hold a pair of silent frames.
  const size=scale*z,em=288*size,edge=Math.min(w*.109,87)*size;
  const width=spread?.29:.39;
  for(let side=0;side<2;side++){
   draw(()=>{
    g.translate(side?w:0,side?1000:0);if(side)g.rotate(PI);
    if(grid){
     const b=w*width*limit(grid*z,1.32),r=Math.min(edge,b*.64);
     g.beginPath();g.moveTo(0,0);g.lineTo(b,0);
     g.lineTo(b,17*z);g.lineTo(r,17*z);
     g.quadraticCurveTo(r*.42,17*z,r*.42,135*z);
     g.lineTo(r*.42,371*z);g.lineTo(0,371*z);g.closePath();
     g.fillStyle=ink;g.fill()
    }
    if(route){
     const x=w*(.22+.07*X),y=113*z;
     g.beginPath();g.arc(x,y,route*44*z,PI,2*PI);stroke(hot,9*z);
     disk(x,y,13*z,hot)
    }
    const p=w*(.65+.08*X),gap=w*.018,b=w*.069*size,d=168*z;
    if(density){
     sample(side,p,0,b,d,.35,Y,1+density);
     sample(side,p+b+gap,0,b,d,.65,Y,1+density)
    }
    if(scale)draw(()=>{
     g.translate(w*.952,19*z);g.rotate(PI/2);type(f,0,0,112*z,57*size,ink,400)
    })
   })
  }
  const a=word.toLowerCase(),b=second.toLowerCase();
  type(a,w*.347,967,w*.344,em*.39,ink,300);
  type(b,w*.285,48+126*full,w*.349,em*.34,ink,300);
  if(grid)line(w*.5,215,w*.5,785,hot,.6*grid*z)
 }
 g.save();
 try{
  g.scale(H/1000,H/1000);g.textAlign='left';g.textBaseline='alphabetic';
  if('letterSpacing'in g)g.letterSpacing='0px';
  box(0,0,w,h,'#fff');if(!L)return;
  g.globalAlpha=A;box(0,0,w,h,paper);g.globalAlpha=limit(9*L);
  [staff,resonance,syncopation,choir,pause][mode]?.()
 }finally{g.restore()}
};

