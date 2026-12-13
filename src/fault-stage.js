// A type-only cover has almost no matter to cut out of a photograph. Treat
// its own glyphs as the printing plates. Measure runs *before* separating
// words, so that at rest every word still sits on its original baseline.
window.stageFault=function(ctx,input,s,level){
 const g=typeContext(ctx,s,true),src=input.canvas,H=1400,W=H*src.width/src.height;
 const black='#181817',red=/^#[a-f0-9]{6}$/i.test(s.spot)?s.spot:'#d22619',white='#fff';
 const clamp=x=>Math.min(1,Math.max(x,0)),lerp=(a,b,p)=>a+(b-a)*p;
 const smooth=x=>clamp(x)**2*(3-2*clamp(x));
 const phase=(a,b,p=level)=>smooth((p-a)/(b-a));
 const t=clamp(level),u=clamp(level-1),flow=t*(1.60-.60*t);
 const list=input.lines.filter(l=>l.h>0&&l.w>0&&l.text?.trim()).slice().sort((a,b)=>a.y-b.y||a.x-b.x);
 if(!list.length)return;
 const maxH=Math.max(...list.map(l=>l.h)),heads=list.filter(l=>l.h>=.78*maxH).slice(0,6);
 const rest=list.filter(l=>!heads.includes(l)),material=(rest.length?rest:heads).map(l=>l.text.trim());
 const weight=400+100*Math.round(4*t);
 const count=.5+clamp(.5+(s.density||0)/100),scale=.5+clamp(.5+(s.headline||0)/100);
 const shift=.54*Math.min(.3,Math.max(-.3,(s.axis||0)/100));
 const matter=material.join(' '),title=heads.map(l=>l.text).join(' ');
 const lead=s.headWord||title.split(/\s+/)[0];
 const ink=(a,b,p)=>{
  let r='#';for(let i=1;i<6;i+=2)r+=Math.round(lerp(parseInt(a.slice(i,i+2),16),parseInt(b.slice(i,i+2),16),clamp(p))).toString(16).padStart(2,'0');
  return r
 };
 function cut(x,y,w,h,fn){
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip();fn();g.restore()
 }
 function run(text,x,y,w,em,color,bold=400,body=false,trim=0,outline=false,knockout=0){
  if(!text||w<=0||em<=0)return;
  g.save();g.translate(x,y);
  if(body){
   ctx.font=fontCSS(faceFor(s.bodyFamily,s.bodyWeight||400),100);
   if('letterSpacing'in ctx)ctx.letterSpacing='0px'
  }else{
   g.font=bold+' 100px Onest';
   if(trim&&'letterSpacing'in g)g.letterSpacing=(trim+(s.headTrack||0)/10)+'px'
  }
  const c=body?ctx:g,advance=c.measureText(text).width;
  c.scale(w/Math.max(advance,1),em/100);
  if(outline){c.lineWidth=.48;c.strokeStyle=color;c.strokeText(text,0,0)}
  else{
   if(knockout){c.lineWidth=knockout;c.strokeStyle=white;c.lineJoin='round';c.strokeText(text,0,0)}
   c.fillStyle=color;c.fillText(text,0,0)
  }
  g.restore()
 }
 g.save();g.scale(src.height/H,src.height/H);
 try{
  g.textAlign='left';g.textBaseline='alphabetic';
  // Group a long title into at most six moving phrases, preserving each
  // original line. The destination uses two large words and a falling tail.
  let phrases=[];
  const groups=heads.map(l=>[...l.text.matchAll(/\S+/gu)]);
  const slots=groups.map(()=>1);
  for(let i=heads.length;i<6;i++){
   const ratios=groups.map((a,j)=>a.length>slots[j]?a.length/slots[j]:0);
   const k=ratios.indexOf(Math.max(...ratios));if(!ratios[k])break;
   slots[k]++
  }
  ctx.font=fontCSS(faceFor('Onest',400),100);
  if('letterSpacing'in ctx)ctx.letterSpacing='0px';
  for(let i=0;i<heads.length;i++){
   const l=heads[i],a=groups[i],n=slots[i],f=l.w*W/Math.max(1,ctx.measureText(l.text).width);
   for(let j=0;j<n;j++){
    const start=a[Math.floor(j*a.length/n)].index,end=a[Math.floor((j+1)*a.length/n)]?.index;
    const text=l.text.slice(start,end).trimEnd(),x=l.x*W+ctx.measureText(l.text.slice(0,start)).width*f;
    phrases.push({text,x,y:(l.y+.776*l.h)*H,w:ctx.measureText(text).width*f,em:l.h*H*.93,row:i})
   }
  }
  let seed=(s.seed||347)>>>0;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Tiny strips of reset copy. Each plate is built one line at a time
  // from a moving cutting edge; no copy of the finished cover is composited.
  function column(x,y,w,h,size,color,p,solid,copy=matter){
   if(p<=0)return;
   g.save();g.translate(x,y);
   const step=size*1.02,rows=Math.ceil(h/step),n=Math.ceil(w/(size*.5));
   const roll=(copy+' ').repeat(Math.ceil((rows*n+n)/(copy.length+1)));
   ctx.font=fontCSS(faceFor(s.bodyFamily,solid?500:s.bodyWeight||400),size);
   if('letterSpacing'in ctx)ctx.letterSpacing='0px';
   let start=0;
   for(let j=0;j<rows;j++){
    const print=clamp(p*rows-j);if(print<=0)break;
    const end=roll.lastIndexOf(' ',start+n),line=roll.slice(start,end>start?end:start+n);
    start+=line.length+1;
    const width=w*(1-.10*Math.sin(j*2.74)**2)*print;
    if(solid){ctx.fillStyle=solid;ctx.fillRect(0,j*step,width,step+.45)}
    ctx.fillStyle=color;ctx.fillText(line,0,j*step+size*.82,width)
   }
   g.restore()
  }
  // Engraved type fragments climb the diagonal like offset xerox proofs.
  // Coordinates and the noise sequence are stable while scrubbing.
  const frames=[
   [.10,1135,.22,249,.44],[.27,850,.24,354,.21],[.37,605,.22,354,.10],
   [.56,340,.24,399,.07],[.72,84,.17,380,.30]
  ];
  for(const [i,[tx,ty,tw,th,on]] of frames.entries()){
   const p=phase(on,Math.min(1,on+.55)),z=p*(1+.45*u);
   const x=W*(tx+shift+(random()-.5)*.043+.05*(1-p)),y=ty+121*(1-p);
   const w=W*tw*(.28+.72*z),h=th*z;
   const key=(i%2===0?lead:phrases[i%phrases.length].text).slice(0,6);
   const luma=['#dededc','#b9b9b6','#cececa','#bcbcb9','#e4e4e0'][i];
   const pieces=12;
   for(let k=0;k<pieces;k++){
    const d=(random()-.5)*.19*w+(k<5?(5-k)*.023*w:0),sw=w*(.76+.22*random());
    const b=h/pieces,top=y+k*b;
    if(!z)continue;
    cut(x+d,top,sw,b+.7,()=>{
     g.fillStyle=luma;g.fillRect(x+d,top,sw,b+.7);
     run(key,x-.22*w+d*.45,y+h*.78,w*2.14,h*1.06,i%2?'#888887':'#adadaa',800);
     run(key,x-.70*w+d,y+h*.68,w*3.2,h*.83,white,400,false,0,true)
    })
   }
   if(z){
    column(x+w*.51,y+w*.1,w*.51,h*.66,7.2,'#393938',p,null,title);
    column(x-w*.062,y+h*.47,w*.64,h*.42,13.5,white,p,'#969694',title)
   }
  }
  column((.77+shift)*W,71+(1-t)*230,.21*W,224*count,17,red,phase(.15,.9));
  column(.025*W,635-80*(1-t),.208*W,136*count,11,black,phase(.09,.78));
  column(.768*W,816,.20*W,163*count,10,black,phase(.46,1));
  column((.43+shift)*W,505+80*(1-t),.079*W,264*count,7,black,phase(.24,.91));
  column((.53+shift)*W,387+105*(1-t),.18*W,123*count,11,white,phase(.12,.76),black);
  column((.274+shift)*W,699+52*(1-t),.209*W,119*count,12,white,phase(.15,.79),black);
  g.save();g.translate(W*.031,1381);g.rotate(-Math.PI/2);column(0,0,395,15,7,black,phase(.36,.86));g.restore();
  const dest=[
   [.012,182,.733,211],[.069,444,.566,286],[.662,698,.248,143],
   [.122,882,.858,129],[.036,1053,.698,128],[.106,1186,.859,147]
  ];
  const palette=[red,red,red,black,red,red];
  const positions=[];
  for(const [i,a] of phrases.entries()){
   let [x,y,w,em]=dest[i];
   const aspect=a.w/Math.max(1,a.em);
   w=Math.min(w*W,em*aspect*1.48);em=Math.min(em,w/Math.max(.52*aspect,.6));
   const dy=lerp(a.y,y,flow)+[0,1,0,1,.35,1.75][i]*26*phase(.01,.18)*(1-phase(.2,.6));
   let dx=lerp(a.x,x*W,phase(i%2?.105:0,1)),dw=lerp(a.w,w*scale,t);
   const dh=lerp(a.em,em*scale,t);
   // Maintain the original word space until two words sharing a
   // baseline have enough vertical clearance to travel independently.
   const prev=positions.at(-1);
   if(prev&&prev.row===a.row){
    const gap=Math.max(0,a.x-prev.end);
    const p=Math.max(phase(.58,1.01,(dy-prev.y)/Math.max(dh,prev.em)),phase(.28,.58));
    dx=lerp(Math.max(prev.x+prev.w+gap,dx),dx,p);
    dw=Math.min(dw,Math.max(a.w,W*.97-dx))
   }
   positions.push({x:dx,y:dy,w:dw,em:dh,row:a.row,end:a.x+a.w});
   const color=ink(black,palette[i],1-(1-t)**2.6);
   // Beyond the edition proof, the individual letterpress blocks move
   // past the trim and expose a second register under the ink.
   if(u){
    cut(dx,dy-u*dh,dw*u,dh*1.6,()=>{
     run(a.text,dx+8*u,dy-20*u,dw*(1+u*.22),dh*(1+u*.1),i===3?red:black,weight)
    })
   }
   run(a.text,dx-W*.07*u,dy+u*(i%2?1:-1)*24,dw*(1+.48*u),dh*(1+.32*u),color,weight,false,-3*t,false,(i===3?3.8:.85)*phase(.10,.50))
  }
  // Marginalia travel as whole, readable lines.
  const top=rest.filter(l=>l.y<.5);
  const bot=rest.filter(l=>l.y>=.5);
  for(const [j,l] of top.entries()){
   const v=top.length===2&&j===1,x=v?.934:.77,y=v?59:37+j*(56/Math.max(1,top.length));
   const em=Math.min(18,56/Math.max(1,top.length)),w=Math.min(.213*W,l.w*W*em/(l.h*H*.93));
   run(l.text,lerp(l.x,x,flow)*W,lerp((l.y+.776*l.h)*H,y,t),lerp(l.w*W,w,t),lerp(l.h*H*.93,em,t),ink(black,red,t),400,true)
  }
  for(const [j,l] of bot.entries()){
   const em=Math.min(23,131/bot.length),w=Math.min(.52*W,l.w*W*em/(l.h*H*.93));
   run(l.text,lerp(l.x,.44,t)*W,lerp((l.y+.776*l.h)*H,1257+em*j*1.09,t),lerp(l.w*W,w,t),lerp(l.h*H*.93,em,t),ink('#8c3931',red,t),400,true)
  }
  // Unspool the freehand fissure through the paper, always from the same
  // centre point. Let the leading edge progressively branch at both ends.
  function score(x0,y0,x1,y1,width,p,color,shake){
   g.beginPath();g.strokeStyle=color;g.lineWidth=width;
   const pts=167;let dx=0,dy=0;
   for(let k=0;k<=pts;k++){
    const f=k/pts;
    dx=.87*dx+(random()-.5)*shake;dy=.90*dy+(random()-.5)*shake;
    if(Math.abs(f-.5)<=.5*p)g.lineTo(lerp(x0,x1,f)+dx,lerp(y0,y1,f)+dy)
   }
   g.stroke()
  }
  score(W*(.064+shift),1345,W*(.922+shift),147,1.95,phase(.09,1),black,11);
  score(W*(.354+shift),1005,W*(.543+shift),627,1.1,phase(.38,.97),red,4);
  score(W*(.56+shift),602,W*(.9+shift),357,1.2,phase(.61,1),black,5.6)
 }finally{g.restore()}
};

