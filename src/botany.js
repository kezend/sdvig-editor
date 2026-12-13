/* Plate, sequence and counterform. The two leaves have their own
   co-ordinates so that each art direction also fits one portrait page. */
(()=>{
  'use strict';
  const papers=['#f4f1df','#f2e965','#d9dbde'],inks=['#143d30','#1e2119','#1d1f23'];
  const serif='Georgia, "Times New Roman", serif',sans='Onest, Arial, sans-serif',mono='Menlo, monospace';
  const cache=new WeakMap();
  const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
  // A translucent one-ink separation. The lightest highlights reveal stock.
  function separation(src,ink,v){
    const k=ink+v,old=cache.get(src);
    if(old?.k===k)return old.canvas;
    const z=Math.min(1,2300/Math.max(src.width,src.height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(z*src.width));canvas.height=Math.max(1,Math.round(z*src.height));
    const c=canvas.getContext('2d',{willReadFrequently:true});
    c.fillStyle=ink;c.fillRect(0,0,1,1);
    const [r,g,b]=c.getImageData(0,0,1,1).data;
    c.drawImage(src,0,0,canvas.width,canvas.height);
    const slab=c.getImageData(0,0,canvas.width,canvas.height),a=slab.data;
    let state=87113;
    for(let i=0;i<a.length;i+=4){
      const lum=(.24*a[i]+.66*a[i+1]+.10*a[i+2])/255;
      state^=state<<13;state^=state>>>17;state^=state<<5;
      const grain=((state&255)/255-.5)*(v===0?.21:.11);
      a[i]=r;a[i+1]=g;a[i+2]=b;a[i+3]*=clamp((v===0?1.10:1.04)-Math.pow(lum,.77)*(v===0?1.25:1.06)+grain);
    }
    c.putImageData(slab,0,0);cache.set(src,{canvas,k});return canvas
  }
  window.botanical=function(g,src,lines=[],images=[],variant=0,seed=71,opts={}){
    const v=Math.abs(variant|0)%3,spread=src.width>src.height,W=spread?1400:700,R=W-700;
    const ink=opts.color||inks[v],paper=papers[v],reading=!!opts.reading;
    let state=seed>>>0;
    const rnd=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
    const scale=clamp(opts.scale||1,.5,1.5),density=clamp(opts.density||1,.5,1.5),shift=clamp(opts.offset||0,-.3,.3);
    const clean=lines.map(l=>({...l,text:(l.text||'').trim().replace(/\s+/gu,' ')})).filter(l=>l.text);
    const folios=clean.filter(l=>l.y>.89&&/^\d{1,4}$/.test(l.text));
    const text=clean.filter(l=>!folios.includes(l));
    const terms=text.slice().sort((a,b)=>b.h-a.h).map(l=>l.text).join(' ').match(/[\p{L}\p{M}]+/gu)||[];
    const names=terms.filter(t=>t.length>=4);
    const word=i=>names.length?names[i%names.length]:terms[i%terms.length]||'';
    const label=i=>text[i%text.length]?.text||'';
    const body=text.map(l=>l.text).join(' ').replace(/(\p{Ll})- (\p{Ll})/gu,'$1$2').split(' ').filter(Boolean);
    const photos=images.filter(a=>a.w>.03&&a.h>.04).sort((a,b)=>b.w*b.h-a.w*a.h);
    if(!photos.length)photos.push({x:0,y:0,w:1,h:1});
    const scan=v===1?src:separation(src,ink,v);
    const saved=f=>{g.save();try{f()}finally{g.restore()}};
    const rect=(x,y,w,h,c=ink)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
    function path(fn,th=.75,c=ink){
      g.beginPath();fn();g.lineWidth=th;g.strokeStyle=c;g.stroke()
    }
    function rule(x,y,X,Y,th,c){path(()=>{g.moveTo(x,y);g.lineTo(X,Y)},th,c)}
    function cross(x,y,r=8){rule(x-r,y,x+r,y,.95);rule(x,y-r,x,y+r,.95)}
    function picture(n,x,y,w,h,z=1,u=.5,t=.5,opacity=1,reverse=false){
      const p=photos[n%photos.length],a=scan.width,b=scan.height;
      const f=Math.min(p.w*a/w,p.h*b/h)/Math.max(z,1),sw=f*w,sh=f*h;
      rect(x,y,w,h,reverse?ink:paper);
      saved(()=>{
        g.globalAlpha=opacity;
        if(reverse)g.globalCompositeOperation='screen';
        g.drawImage(scan,p.x*a+(p.w*a-sw)*u,p.y*b+(p.h*b-sh)*t,sw,sh,x,y,w,h)
      });
    }
    function type(s,x,y,w,h,font=sans,color=ink,outline=0,bold=false){
      if(!s||w<=0||h<=0)return;
      saved(()=>{
        g.font=(bold?'bold ':'')+'100px '+font;
        const m=g.measureText(s),l=m.actualBoundingBoxLeft||0,r=m.actualBoundingBoxRight||m.width;
        const a=m.actualBoundingBoxAscent||72,d=m.actualBoundingBoxDescent||0;
        g.translate(x,y);g.scale(w/(l+r||1),h/(a+d||1));
        if(outline){g.strokeStyle=color;g.lineWidth=outline;g.strokeText(s,l,a)}
        else{g.fillStyle=color;g.fillText(s,l,a)}
      })
    }
    function note(s,x,y,w,size=11,font=mono,color=ink){
      if(!s||w<=0)return;
      g.font=size+'px '+font;g.fillStyle=color;
      const t=fitCaption(g,s,w,Math.ceil(3*w/size));
      g.fillText(t,x,y+size*.79)
    }
    const num=n=>String(n).padStart(2,'0');
    let pos=0;
    function small(x,y,w,h,size=13,font=serif){
      if(reading||!body.length)return;
      g.font=size+'px '+font;g.fillStyle=ink;
      for(let dy=size*.8;dy<h;dy+=size*1.02){
        let row=body[pos++%body.length];
        for(let n=0;n<40;n++){
          const t=row+' '+body[pos%body.length];
          if(g.measureText(t).width>w)break;
          row=t;pos++
        }
        g.fillText(row,x,y+dy,w)
      }
    }
    function ends(){
      if(spread&&folios.length)note(folios[0].text,47,960,62,14);
      if(folios.length)note(folios.at(-1).text,W-74,960,58,14);
    }
    function atlas(){
      const outer=43;
      for(const x of spread?[0,700]:[0]){
        cross(x+outer,42);cross(x+700-outer,42);
        cross(x+outer,945,5);cross(x+700-outer,945,5);
        rule(x+60,42,x+640,42,.55);
        note(label(x?1:0),x+62,22,368,11);
        note(word(x?5:4),x+497,22,139,11);
      }
      if(spread){
        const n=density<.82?2:density>1.22?4:3,delta=610/n;
        for(let j=0;j<2;j++)for(let i=0;i<n;i++){
          const k=i+j*n,x=45+i*delta,y=75+j*264;
          const px=x+8,py=y+18,w=delta-16,h=195;
          if(k%2===0){
            saved(()=>{
              g.beginPath();g.ellipse(px+w/2,py+h/2,w*.495,h*.495,0,0,Math.PI*2);g.clip();
              picture(k,px,py,w,h,1+k*.33,.25+.48*rnd(),.12+.72*rnd())
            });
            path(()=>g.ellipse(px+w/2,py+h/2,w*.495,h*.495,0,0,Math.PI*2),.6)
          }else picture(k,px,py,w,h,1.10+.27*k,.16+.7*rnd(),.2+.66*rnd());
          rule(x+4,y+225,x+delta-5,y+225);
          note('('+num(k+1)+')',x+6,y+231,43,12,serif);
          note(word(k+2),x+42,y+231,delta-52,12,serif);
          cross(x+4,y+4,4);
        }
        small(49,627,240,286,15);small(365,717,278,198,12,mono);
      }
      const diameter=330,px=R+286+shift*270+24*(rnd()-.5),py=63;
      saved(()=>{
        g.beginPath();g.arc(px+165,py+165,165,0,Math.PI*2);g.clip();
        picture(0,px,py,diameter,diameter,1.34+(.14*rnd()),.64,.38,.65);
        rule(px,py+165,px+330,py+165,.75);rule(px+165,py,px+165,py+330,.75)
      });
      path(()=>g.arc(px+165,py+165,165,0,Math.PI*2),.85);
      const factor=.57+.43*scale,t=word(0).toUpperCase(),b=word(1).toUpperCase();
      type(t,R+23,103,613*factor,111*factor,serif);
      type(b,R+114,228,555*factor,101*factor,serif);
      if(!spread){
        for(let j=0;j<3;j++){
          picture(j+1,19,448+j*144,49,102,1.2+j*.8,rnd(),rnd());
          note(num(j+1),19,555+j*144,36,11)
        }
      }
      rule(R+83,406,R+637,406);
      note(label(5),R+85,380,310,12,serif);
      small(R+84,445,190,433,11,mono);small(R+313,448,324,232,18);
      small(R+440,811,195,109,12);ends()
    }
    function sequence(){
      const dx=shift*128;
      note(label(0),46,36,267,13,sans);
      note(word(2),W-211,37,188,13,sans);
      const top=103+(rnd()-.5)*24,base=R+121+dx;
      const pt=t=>{
        const a=t*4.65-2;
        return [base+Math.cos(a)*94-t*98,336+Math.sin(a)*200+t*74]
      };
      const start=pt(0);
      path(()=>{
        if(spread){
          g.moveTo(50,573);
          g.bezierCurveTo(271,578,372,519,420,340);
          g.bezierCurveTo(461,124,607,97,...start)
        }else g.moveTo(...start);
        for(let j=1;j<=160;j++)g.lineTo(...pt(j/160))
      },1.3);
      if(spread){
        const w=Math.min(386,304*scale),h=391;
        picture(0,55+dx,top,w,h,1.04,.61,.41);
        note(num(1),56+dx,top+h+9,36,14,sans);
        note(label(2),101+dx,top+h+10,w-48,12,sans);
        type(word(0),323,208,352*scale,67*scale);
        type(word(1),393,289,248*scale,62*scale);
        small(52,630,298,275,15,sans);small(490,678,132,127,10,sans)
      }else type(word(0),33,66,578*(.8+.2*scale),52);
      const N=Math.round(5*density)+1;
      for(let j=0;j<N;j++){
        const t=j/(N-1),[x,y]=pt(t),k=spread?j+2:j+1;
        const s=(j===0?(spread?117:152):36+rnd()*43)*(.72+.28*scale);
        const tx=clamp(x-s*.5,R+4,R+230-s),ty=clamp(y-s*.5,spread?65:133,581-s);
        picture(j+1,tx,ty,s,s*.93,1+.47*j,rnd()*.6+.2,rnd()*.62+.2);
        note(num(k),tx+s+2,ty,30,10,sans)
      }
      if(spread)type(word(3),R+276,67,285,49);
      small(R+302,155,301,93,14,sans);small(R+252,361,163,168,11,sans);
      small(R+118,727,451,148,23,sans);
      ends()
    }
    function silhouette(){
      const q=(word(0)[0]||label(0)[0]||'').toUpperCase();
      const dx=shift*62;
      const step=(x,y,w,h,n)=>{
        picture(n,x,y,w,h,1+n*.4,.38+rnd()*.3,.2+rnd()*.53);
        if(density>.8){
          rect(x,y,w,19);
          note(label(n+3),x+4,y+3,w-10,11,sans,paper)
        }
      };
      if(spread){
        step(390,23,295,142,0);step(469,165,216,119,1);
        step(366,284,319,189,2);step(500,473,185,180,3);
        type(word(1),50,29,326,46,sans);
        small(56,114,264,341,18,sans);small(56,480,421,173,17,sans);
        small(187,690,413,191,14,sans)
      }
      note(label(1),R+303,39,325,14,sans);
      const dw=spread?462:236,base=spread?R-237:R+11;
      rect(base,67,dw,281,paper);
      type(q,base+dx,58,dw,Math.min(reading?295:345,289*(.74+.26*scale)),serif,ink,0,true);
      if(!q)picture(0,base,67,dw,281,1.2);
      const b=R+(spread?-110:12);
      step(b,346,R+180-b,124,0);
      step(R+27,470,153,175,1);
      if(spread)step(R-61,645,105,166,2);
      const N=Math.round(density*5)+1;
      for(let n=0;n<N;n++){
        const y=527+n*107/N,x=R+25-n*27/N;
        rect(x,y,156,106/N,ink);
        type(word(n),x+5,y+2,140,97/N-3,sans,paper)
      }
      saved(()=>{
        g.translate(R+24,918);g.rotate(-Math.PI*.5);
        type(word(2),0,0,spread?244:238,35,sans)
      });
      small(R+276,106,364,222,16,sans);
      small(R+198,376,435,238,20,sans);
      small(R+98,707,238,189,13,sans);
      ends()
    }
    saved(()=>{
      g.setTransform(src.width/W,0,0,src.height/1000,0,0);
      g.textAlign='left';g.textBaseline='alphabetic';g.globalAlpha=1;g.globalCompositeOperation='source-over';
      rect(0,0,W,1000,paper);
      [atlas,sequence,silhouette][v]();
    })
  }
})();
