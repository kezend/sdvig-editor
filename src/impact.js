// Three offset plates. The cuts move parts of one genuine letterform.
(()=>{
 const plates=new WeakMap();
 function screen(src){
  if(plates.has(src))return plates.get(src);
  const f=Math.min(1,2350/Math.max(src.width,src.height));
  const c=canvas(Math.round(src.width*f),Math.round(src.height*f)),g=c.getContext('2d');
  g.drawImage(src,0,0,c.width,c.height);
  const d=g.getImageData(0,0,c.width,c.height),a=d.data;
  for(let y=0,j=0;y<c.height;y++)for(let x=0;x<c.width;x++,j+=4){
   let t=.29*a[j]+.57*a[j+1]+.14*a[j+2];
   const m=18*(Math.cos((x+y*.43)*1.7)+Math.sin((x*.45-y)*1.6));
   a[j]=a[j+1]=a[j+2]=Math.max(4,Math.min(252,1.41*(t-120)+123+m))
  }
  g.putImageData(d,0,0);plates.set(src,c);return c
 }
 window.impact=function(g,src,lines=[],images=[],variant,seed,opts={}){
  const W=src.width*1000/src.height,both=W>1000,ink='#10100d',spot=opts.color;
  const layer=screen(src),rng=random32(seed),scale=opts.scale||1,offset=(opts.offset||0)*100,density=opts.density||1;
  const txt=lines.map(l=>({...l,text:l.text?.replace(/\s+/gu,' ').trim()})).filter(l=>l.text).sort((a,b)=>b.h-a.h);
  const words=(txt.map(t=>t.text).join(' ').match(/[\p{L}\p{M}]{3,}/gu)||[]).filter((s,i,a)=>a.indexOf(s)===i);
  const title=opts.word||words.find(a=>a.length>=4&&a.length<=8)||words[0]||'';
  const other=words.filter(t=>t.toLowerCase()!==title.toLowerCase()&&t.length>3);
  const codes=txt.filter(l=>/^\d{1,4}$/.test(l.text)&&l.y>.72).sort((a,b)=>a.x-b.x).map(t=>t.text);
  const folio=codes.join('')||('0'+(seed%97+1)).slice(-2);
  const word=n=>other[n%other.length]||title||folio;
  const imgs=images.filter(o=>o.w>.035&&o.h>.048).sort((a,b)=>b.w*b.h-a.w*a.h);
  if(!imgs.length)imgs.push({x:0,y:0,w:1,h:1});
  const saved=f=>{g.save();try{f()}finally{g.restore()}};
  const at=(x,y,a,f)=>saved(()=>{g.translate(x,y);g.rotate(a*Math.PI/180);f()});
  const zone=(x,y,w,h,f)=>saved(()=>{g.beginPath();g.rect(x,y,w,h);g.clip();f()});
  const block=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  function pic(n,x,y,w,h,zoom=1,ax=.5,ay=.5){
   const p=imgs[n%imgs.length],iw=layer.width,ih=layer.height;
   const a=p.w*iw,b=p.h*ih,k=Math.min(a/w,b/h)/zoom;
   g.drawImage(layer,iw*p.x+(a-w*k)*ax,ih*p.y+(b-h*k)*ay,w*k,h*k,x,y,w,h)
  }
  const set=(s,w)=>{g.font=w+' '+s+'px Onest'};
  function text(t,x,y,s,w,c,align='left',stroke=0){
   set(s,w);g.textAlign=align;
   if(stroke){g.strokeStyle=c;g.lineWidth=stroke;g.strokeText(t,x,y)}
   else {g.fillStyle=c;g.fillText(t,x,y)}
  }
  function width(t,s,w){set(s,w);return g.measureText(t).width}
  const size=(t,w,weight)=>w*100/Math.max(1,width(t,100,weight));
  function mark(x,y,s,col){
   block(x-s,y-.58,s*2,1.16,col);block(x-.58,y-s,1.16,2*s,col)
  }
  g.scale(src.height/1000,src.height/1000);g.textBaseline='alphabetic';
  if(variant===0){
   block(0,0,W,1000,spot);
   const h=both?418:477,t=(title||folio).toLowerCase(),big=t.slice(0,both?6:3);
   const pt=Math.min(820,size(big,W*1.064,900))*scale,baseline=h*.93,shift=offset+W*.493;
   zone(0,0,W,h,()=>{
    const run=(y,d,dx,dy)=>zone(0,y,W,d,()=>text(t,shift+dx,baseline+dy,pt,900,ink,'center'));
    run(0,145,0,0);run(145,35,-.035*W,0);
    run(180,82,.095*W,3);
    run(262,h-262,-.02*W,0);
    for(let i=0;i<9*density;i++)run(176+i*1.3,1.5,-.07*W+rng()*W*.11,0);
    text(word(0).toUpperCase(),.485*W,330,Math.min(310,size(word(0).toUpperCase(),W*.98,200)),200,'#faf5e9','center',2.1)
   });
   const mid=W*.5,card=both?W*.185:W*.235;
   zone(0,0,W,both?1000:h,()=>{
    const x0=both?mid-card*.18:mid-card*.2;
    at(x0,167,-6,()=>{pic(0,-card*.5,0,card,441,1.05);block(-card*.5,220,card,4,spot);
     text((title||folio).toUpperCase(),-card*.5+5,428,Math.min(79,size(title||folio,card*.8,700)),700,'white')});
    if(both){
     pic(0,W*.432,364,W*.145,353,1.8,.68,.32);
     pic(0,W*.432,535,W*.147,19,1.3,.34,.22);
     at(W*.488,704,90,()=>text(folio.slice(-2),0,0,140,900,ink));
     mark(.585*W,508,11,ink);
    }
   });
   block(0,h+7,W,.9,ink);
   text(word(1).toUpperCase(),W*.5,989,16,700,ink,'center');
   text('('+folio.slice(0,2)+')',W*.023,989,16,400,ink);
   if(both)text('('+folio.slice(-2)+')',W*.975,989,16,400,ink,'right')
  }else if(variant===1){
   const c='#101011';block(0,0,W,1000,c);
   const outer=both?W*.253:0,span=W-2*outer,H=both?1000:535;
   zone(outer,0,span,H,()=>{
    const mid=W*.5;
    pic(0,outer,0,span,H,1.06);
    saved(()=>{g.globalCompositeOperation='multiply';block(outer,0,span,H,'#b3b4b6')});
    const t=(title||folio).slice(0,2).toUpperCase();
    const pt=Math.min(size(t,span*1.20,100),H*1.18)*scale;
    const cx=mid+offset;
    const run=(y,h,x)=>zone(outer,y,span,h,()=>text(t,cx+x,H*.82,pt,100,spot,'center'));
    run(0,H*.583,0);run(H*.583,H*.065,span*.09);run(H*.648,H*.36,0);
    const amount=Math.max(6,Math.round(21*density));
    for(let i=0;i<amount;i++){
     const f=i/amount,dx=(f*f-.51)*span*.14;
     const y=H*(.18+.19*f),ht=H/amount*.191;
     zone(outer+span*.13,y,span*.74,ht+.8,()=>{
      pic(0,outer+dx,y-span*.15,span,span*.54,1.7,.33+f*.27,.36);
      text(t,cx-dx,H*.82,pt,100,spot,'center')
     })
    }
    const wild=(opts.word||word(0)).toUpperCase();
    at(outer+span*.07,H*.94,-21,()=>text(wild,0,0,Math.min(212,size(wild,span*.91,800)),800,spot));
    mark(mid,46,11,spot);mark(mid,H-42,11,spot);
   });
   const n=both?outer:W*.5;
   if(both){
    text((title||folio).toUpperCase(),W*.0245,58,Math.min(44,size(title||folio,n*.65,700)),700,spot);
    text(folio.slice(0,2),outer-17,58,45,100,spot,'right');
    text(folio.slice(-2),W-outer+18,58,45,100,spot);
    const z=word(1).toUpperCase();text(z,W*.975,58,Math.min(44,size(z,n*.67,700)),700,spot,'right')
   }
   for(let j=0;j<(both?2:1);j++){
    const x=j?W-outer+18:W*.025;
    for(let i=0;i<75;i++)if(rng()>.41)block(x+i*2.3,965,1+rng(),16,spot);
    text(folio,x+n*.7,980,14,400,spot)
   }
  }else{
   const paper='#f6f3ee',x0=both?W*.28:W*.57,x1=both?W*.72:W;
   block(0,0,W,1000,paper);
   zone(x0,0,x1-x0,1000,()=>{
    const mid=(x0+x1)/2+offset,t=(title||folio).toUpperCase(),t2=word(0).toLowerCase();
    const pt=Math.min(441,size(t,1240,900))*scale;
    const vertical=(x,y,a,c,s,dy=0)=>at(x,y,a,()=>text(t,dy,0,s,900,c,'center'));
    const q=both?mid-10:mid+65;
    for(let i=0;i<8*density;i++)vertical(q-24+i*3,484+3*i,-90,spot,pt);
    vertical(q,506,-90,ink,pt);
    if(both)at(mid+40,462,90,()=>text(t2,0,0,Math.min(487,size(t2,1190,900))*scale,900,spot,'center'));
    const fw=(x1-x0)*.69,fh=both?253:196;
    at(mid,417,9,()=>{
     pic(0,-fw*.5,-fh*.5,fw,fh);
     pic(0,-fw*.61,-fh*.12,fw,fh*.24,1.19,.5,.55);
     const title2=word(1).toUpperCase();
     const ts=Math.min(110,size(title2,fw*.91,700));block(-fw*.485,fh*.35-ts*.88,fw*.97,ts*1.03,ink);
     text(title2,0,fh*.35,ts,700,'white','center')
    });
    for(let i=0;i<6;i++)zone(x0,718+i*9,x1-x0,7,()=>vertical(q+42-Math.sin(i)*77,506,-90,spot,pt));
    if(both)at(mid+88,542,90,()=>text(t,0,0,Math.min(380,size(t,1050,200)),200,'white','center',1.8));
    if(both)block(x0,793,W*.07,207,paper)
   });
   text('['+folio.slice(0,2)+']',W*.025,979,31,700,spot);
   if(both)text('['+folio.slice(-2)+']',W*.975,979,31,700,spot,'right')
  }
  if(!opts.reading&&lines.length){
   const cols=both?[.026,.73]:[.045],w=W*(both?.218:.41);
   for(let k=0;k<cols.length;k++)zone(cols[k]*W,75,w,853,()=>{
    let y=94;for(let i=k;i<txt.length&&y<925;i+=cols.length){text(txt[i].text,cols[k]*W,y,17,500,variant===1?spot:ink);y+=17.6}
   })
  }
 }
})();
