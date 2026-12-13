// Overlay film, a photographic spread and an annular type composition.
// All copy, marks and pictures are sampled from the open document.
(()=>{
  'use strict';
  const faces=['Onest, Arial, sans-serif','"Times New Roman", Georgia, serif','Menlo, monospace'];
  const bounds=(n,l,h)=>Math.min(h,Math.max(n,l));
  const filmCache=new WeakMap();
  function monochrome(c){
    if(filmCache.has(c))return filmCache.get(c);
    const q=document.createElement('canvas'),r=Math.min(1,2800/Math.max(c.width,c.height));
    q.width=Math.max(1,Math.round(c.width*r));q.height=Math.max(1,Math.round(c.height*r));
    const ctx=q.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(c,0,0,q.width,q.height);
    const img=ctx.getImageData(0,0,q.width,q.height),d=img.data;
    for(let i=0;i<d.length;i+=4){
      const k=(d[i]*.299+d[i+1]*.587+d[i+2]*.114);
      d[i]=d[i+1]=d[i+2]=bounds((k-111)*1.21+111,14,246);
    }
    ctx.putImageData(img,0,0);filmCache.set(c,q);return q;
  }
  window.tracing=function(g,src,lines=[],images=[],variant=0,seed=347,opts={}){
    const W=src.width,H=src.height,spread=W/H>=1,N=spread?2:1,F=1000*W/H/N,w=N*F;
    const mode=Math.abs(variant|0)%3,reading=!!opts.reading,
      spot=opts.color||['#617466','#254dd6','#2835ae'][mode],
      scale=bounds(opts.scale||1,.5,1.5),density=bounds(opts.density||1,.45,1.6),
      off=bounds(opts.offset||0,-.32,.32);
    let rnd=seed|0;
    const random=()=>((rnd=Math.imul(rnd,1664525)+1013904223>>>0)/4294967296);
    const input=lines.filter(l=>l.text?.trim()),raw=input.map(a=>a.text.trim()).join(' '),
      copy=raw.split(/\s+/u).filter(Boolean);
    const headings=input.filter(l=>l.text.length>2&&l.h<l.w*W/H*1.1).sort((a,b)=>b.h-a.h).slice(0,3);
    const words=headings.map(l=>l.text).join(' ').split(/\s+/u).filter(t=>t.length>1);
    if(!words.length)words.push(...copy.slice(0,6));
    const labels=words.filter(t=>/[\p{L}\p{N}]/u.test(t)).slice(0,10);
    const folios=input.filter(l=>l.y>.86&&/^\d{1,4}$/.test(l.text)).map(l=>l.text);
    const figures=raw.match(/\d{2,4}/g)||[],chars=raw.replace(/[^\p{L}\p{N}]/gu,'').toUpperCase();
    const name=n=>labels[n%labels.length]||'';
    const digit=n=>folios[n]||figures[n%figures.length]||chars.slice(n*2,n*2+2)||name(0).slice(0,2);
    const photos=images.filter(a=>a.w>.035&&a.h>.035).sort((a,b)=>b.w*b.h-a.w*a.h);
    if(!photos.length)photos.push({x:0,y:0,w:1,h:1});
    function layer(f){g.save();try{f()}finally{g.restore()}}
    function rect(x,y,a,b,c){g.fillStyle=c;g.fillRect(x,y,a,b)}
    function clip(x,y,a,b,f){layer(()=>{g.beginPath();g.rect(x,y,a,b);g.clip();f()})}
    function rot(x,y,t,f){layer(()=>{g.translate(x,y);g.rotate(t);f()})}
    function alpha(a,f){layer(()=>{g.globalAlpha*=a;f()})}
    function picture(id,x,y,a,b,z=1,u=.5,v=.5){
      let c=monochrome(src),im=id<0?{x:0,y:0,w:1,h:1}:photos[id%photos.length];
      const cw=c.width*im.w,ch=c.height*im.h,k=Math.min(cw/a,ch/b)/z,sw=a*k,sh=b*k;
      g.drawImage(c,im.x*c.width+(cw-sw)*u,im.y*c.height+(ch-sh)*v,sw,sh,x,y,a,b)
    }
    // Fit the ink itself, not its baseline or advance box.
    function type(s,x,y,a,b,col,face=0,stroke=0,weight=400){
      if(!s){picture(-1,x,y,a,b,1.12,.25,random());return}
      layer(()=>{
        g.font=weight+' 100px '+faces[face];
        const m=g.measureText(s),left=m.actualBoundingBoxLeft||0,as=m.actualBoundingBoxAscent||74,
         sx=a/Math.max(1,(m.actualBoundingBoxRight||m.width)+left),sy=b/Math.max(1,as+(m.actualBoundingBoxDescent||0));
        g.translate(x+left*sx,y+as*sy);g.scale(sx,sy);
        if(stroke){g.strokeStyle=col;g.lineWidth=stroke/Math.sqrt(sx*sy);g.lineJoin='round';g.strokeText(s,0,0)}
        else{g.fillStyle=col;g.fillText(s,0,0)}
      })
    }
    function cross(x,y,size,c){rect(x-size,y-.48,size*2,.96,c);rect(x-.48,y-size,.96,size*2,c)}
    let pos=0;
    function detail(x,y,a,b,em,c,face=0){
      if(reading||a<2||b<2)return;
      const step=em*1.06,n=Math.floor(b/step);
      g.font=em+'px '+faces[face];g.fillStyle=c;
      const memo=new Map(),measure=s=>{if(!memo.has(s))memo.set(s,g.measureText(s).width);return memo.get(s)};
      for(let j=0;j<n;j++){
        if(!copy.length){picture(-1,x,y+j*step,a,em*.8,1.3,.2,j/n);continue}
        let row='',len=0;
        for(let k=0;k<80;k++){
          const word=copy[pos%copy.length],inc=measure(word)+(row?measure(' '):0);
          if(row&&len+inc>a)break;
          row+=(row?' ':'')+word;len+=inc;pos++;
        }
        g.fillText(row,x,y+j*step+em*.81,a)
      }
    }
    function translucent(){
      const paper='#eeeee6',ink='#222b26';
      rect(0,0,w,1000,paper);
      // Reverse side(s) stay soft against the dark, sharply printed face.
      layer(()=>{
        g.translate(w,0);g.scale(-1,1);g.globalCompositeOperation='multiply';
        alpha(reading?.055:.145,()=>picture(-1,0,0,w,1000,1.035,.41,.52));
        alpha(reading?.046:.122,()=>{
          for(let n=0;n<N;n++){
            const x=n*F;
            for(let j=0;j<4;j++)type(name(j+n),x+F*.09,255+j*150,F*.91,137,spot);
          }
        })
      });
      for(let n=0;n<N;n++)layer(()=>{
        const O=n*F,A=F*(n?.266:.068),b=F*.664,
          axis=F*(n?.189:.771)+F*off*.111;
        g.translate(O,0);
        clip(0,0,F,1000,()=>{
          const high=reading?238:274;
          // The first pass sits backwards beneath two slightly shifted masks.
          layer(()=>{
            g.translate(F,0);g.scale(-1,1);g.globalCompositeOperation='multiply';
            alpha(.16,()=>type(digit(1-n),-F*.08,-71,F*1.05,399*scale,spot));
          });
          alpha(.12,()=>type(digit(n),-F*.23,595,F*1.35,530*scale,spot));
          type(name(n),A,43,b*scale,high*.585,ink);
          type(name(n+2),A,53+high*.585,b,high*.361,spot);
          rect(A,28,b,1.2,ink);rect(A,68+high*.945,b,1.2,ink);
          // Slim rotated specimen rail. Both leaves face the spine.
          const railW=F*.074;
          rot(axis,955,-Math.PI*.5,()=>{
            type(name(n+1),0,0,920,F*.061,ink);
            rect(0,-6,927,1,ink);rect(0,railW,927,1,ink);
          });
          const edge=n?F*.029:F*.863;
          if(reading){
            alpha(.55,()=>{
              for(let k=0;k<4;k++)type(digit(k%2),edge,48+k*198,F*.104,186,spot,0,.79);
            });
          }else{
            rot(edge,954,-Math.PI/2,()=>detail(0,0,920,F*.108,6.3/density,ink,2));
            detail(A,342,b*.475,432,12.2/density,ink);
            detail(A+b*.526,342,b*.474,205,11.7/density,ink);
            picture(n,A+b*.525,570,b*.475,167,1.03);
          }
          // One weightless hairline, one solid crop, continuing at the fore-edge.
          const z=reading?.98:1.33;
          type(digit(n),F*(-.089+off*.22),reading?884:756,F*1.16*scale,266*z,ink,0,1.7);
          type(digit(n),F*(n?.032:.864),883,F*.106,80,ink);
          cross(A,28,7,ink);cross(A+b,68+high*.945,7,ink);
          if(!reading)type(digit(1-n),F*.45,678,F*.72,365,spot,0,.95);
        });
      });
    }
    function swiss(){
      const black='#151719',a=F*(.77+.125*scale),h=reading?463:497;
      rect(0,0,w,1000,'#ffffff');
      // Pick a robust source, rather than an enlarged tiny thumbnail.
      const focus=photos.length>1 && photos[1].w*photos[1].h>=photos[0].w*photos[0].h*.68 ? (seed&1) : 0;
      picture(focus,0,0,a,h,1.32+.71*scale,bounds(.63+off,.06,.95),.43);
      // Fine baseline and edge identifiers.
      rect(0,h+8,a,.84,black);
      rot(F*.024,936,-Math.PI*.5,()=>type(name(0),0,0,218,10,black,2));
      rot(F*.93,425,-Math.PI*.5,()=>type(name(2),0,0,318,12,black));
      type(digit(0),F*.789,h+19,F*.1,17,black);
      cross(a,h+8,8,black);
      const x=spread?F*1.08:F*.823;
      if(spread){
        rot(x,527,-Math.PI*.5,()=>type(name(1),0,0,464,16,black));
        type(digit(1),F*1.916,68,F*.052,15,black,2);
        picture(focus+2,F*1.75,774,F*.25,226,1.15,.19,.7);
        picture(focus+3,F*1.653,775,F*.091,74,1.2,.71,.13);
        picture(focus+4,F*1.653,855,F*.091,74,1.3,.25,.79);
        type(name(3),F*1.651,937,F*.093,12,black);
        cross(F*1.75,767,7,black);
      } else {
        picture(focus+2,F*.83,803,F*.17,130,1.23);
        picture(focus+1,F*.83,936,F*.080,64);
        picture(focus+3,F*.913,936,F*.087,64,1.5);
      }
      if(!reading){
        detail(F*.086,549,F*.295,133,11.21/density,black,1);
        detail(F*.52,868,F*.224,83,9/density,black);
        if(spread){
          type(name(1),F*1.22,61,F*.64,72,black);
          detail(F*1.231,182,F*.155,287,9/density,black,2);
          detail(F*1.427,182,F*.454,412,14.2/density,black,1);
        }
      }
      layer(()=>{
        g.strokeStyle=spot;g.lineWidth=1.65*scale;g.beginPath();
        g.moveTo(F*.135,h-24);
        g.bezierCurveTo(F*.21,h-127,F*.803,h-255,F*.859,535);
        if(spread){
          g.bezierCurveTo(F*.898,714,F*1.018,680,F*1.058,480);
          g.bezierCurveTo(F*1.168,78,F*1.139,799,F*1.41,739);
          g.bezierCurveTo(F*1.69,643,F*1.92,713,F*1.871,824);
          g.bezierCurveTo(F*1.857,862,F*1.744,851,F*1.732,780);
        }else{
          g.bezierCurveTo(F*.89,730,F*.927,806,F*.989,795);
          g.bezierCurveTo(F*1.025,739,F*.81,664,F*.80,821);
        }
        g.stroke();
        g.beginPath();g.arc(F*.135,h-24,3.8*scale,0,2*Math.PI);g.fillStyle=spot;g.fill();
      });
    }
    function vortex(){
      const paper=spot,white='#ffffff',pale='#babcfb',leaf=.50*w;
      rect(0,0,w,1000,paper);
      const cx=leaf+off*F*.10,cy=506;
      const axial=F/707,rx=(spread?305:304)*axial,ry=reading?(spread?209:213):364;
      const labelsCount=Math.max(4,Math.round((reading?10:15)*density));
      const arc=2*Math.PI;
      const hole=reading?(spread?.415:.411):.383;
      layer(()=>{
        g.translate(cx,cy);g.scale(rx/300,ry/300);
        g.rotate(off*.14);
        // A cut-out eye straddles two otherwise solid blue leaves.
        g.fillStyle=white;g.beginPath();g.arc(0,0,300*hole,0,arc);g.fill();
        g.strokeStyle=pale;g.lineWidth=1.6;g.beginPath();g.arc(0,0,300*hole+7,0,arc);g.stroke();
        const total=Math.round((reading?31:46)*density);
        for(let i=0;i<total;i++){
          const t=i/total,phase=t*arc-.18,run=arc/total;
          const inner=300*hole+14,outer=278+random()*32;
          const lean=-(.18+scale*.2),wide=(i%6===1||i%7===4);
          const color=i%4===0?pale:white;
          const tag=labels.length?(i%5===0?digit(i%2):name(i)):''; 
          for(let j=0;j<(wide?1:2);j++){
            const a=phase+j*run*.41;
            const x1=Math.cos(a)*inner,y1=Math.sin(a)*inner,x2=Math.cos(a+lean)*outer,y2=Math.sin(a+lean)*outer;
            const len=Math.hypot(x2-x1,y2-y1),em=(wide?1:.414)*run*inner*.814;
            rot(x1,y1,Math.atan2(y2-y1,x2-x1),()=>{
              const s=j===1?name(i+2):tag;
              type(s,0,0,len,em,color,0,0,wide?500:400);
            })
          }
        }
        // Splayed groups are set at slightly different radii, like type on film.
        for(let j=0;j<labelsCount;j++){
          const phase=j/labelsCount*arc,inner=300*hole-5;
          const x=Math.cos(phase)*inner,y=Math.sin(phase)*inner;
          rot(x,y,phase,()=>rect(-7,0,7,.93,paper));
        }
      });
      if(!reading){
        // Four corners radiate inward in differing directions.
        for(let a=0;a<4;a++){
          const side=a%2,flip=a>1,X=side?w-24:24,Y=flip?965:36;
          const s=side?-1:1,v=flip?-1:1;
          for(let j=0;j<7;j++){
            const length=F*(.21+.04*j+.07*random()),height=15+14*random();
            const posX=X+s*(16+F*.017*j),posY=Y+v*(j*29);
            rot(posX,posY,s*v*(.01+.032*j),()=>{
              type(name(a+j),side?-length:0,flip?-height:0,length,height,j%3===1?pale:white,j%4===0?1:0)
            })
          }
        }
        if(spread){
          rot(F*.089,685,-Math.PI/2,()=>detail(0,0,347,F*.175,10.45/density,white));
          rot(F*1.903,308,Math.PI/2,()=>detail(0,0,353,F*.16,10.45/density,white));
        }
      }
      // Thin calligraphic sweeps mark the transitions into the surrounding copy.
      for(let j=0;j<(spread?2:1);j++){
        const s=j===0?-1:1;
        if(spread){
          rot(cx,cy,j===0?0:Math.PI,()=>{
            g.strokeStyle=pale;g.lineWidth=1.4;
            g.beginPath();g.moveTo(-.12*F,-111);
            g.bezierCurveTo(-.39*F,-158,-.13*F,-227,-.07*F,-347);
            g.bezierCurveTo(.02*F,-512,.164*F,-442,.085*F,-382);
            g.bezierCurveTo(.034*F,-341,-.12*F,-433,.109*F,-506);
            g.stroke();
          });
        }
        const x=spread?cx+s*F*.164:F*.019;
        rot(x,spread?(j?971:29):718,spread?(j?-Math.PI/2:Math.PI/2):-Math.PI/2,()=>{
          type(digit(j),0,0,spread?167:129,F*.058,pale)
        })
      }
    }
    layer(()=>{
      g.setTransform(H/1000,0,0,H/1000,0,0);
      g.textAlign='left';g.textBaseline='alphabetic';g.globalAlpha=1;g.globalCompositeOperation='source-over';
      [translucent,swiss,vortex][mode]();
    });
  };
})();
