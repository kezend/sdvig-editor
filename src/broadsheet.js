/* Concrete poem in two voices. A word descends from the top edge,
   crosses its photographic negative, and reappears on the facing leaf. */
(()=>{
  'use strict';
  const cache=new WeakMap();
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function copy(src){
    const old=cache.get(src);if(old)return old;
    const canvas=document.createElement('canvas'),s=Math.min(1,2400/Math.max(src.width,src.height));
    const w=canvas.width=Math.max(1,Math.round(s*src.width)),h=canvas.height=Math.max(1,Math.round(s*src.height));
    const g=canvas.getContext('2d',{willReadFrequently:true});
    g.drawImage(src,0,0,w,h);
    const data=g.getImageData(0,0,w,h),a=data.data;
    let seed=113;
    for(let i=0;i<a.length;i+=4){
      seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
      const l=(a[i]*.26+a[i+1]*.65+a[i+2]*.09)/255;
      const screen=((seed&255)/255-.5)*.24;
      const p=clamp((Math.pow(l,.64)-.43+screen)*1.64+.43,0,1);
      a[i]=15+240*p;a[i+1]=15+237*p;a[i+2]=10+222*p
    }
    g.putImageData(data,0,0);cache.set(src,canvas);return canvas
  }
  window.broadsheet=function(g,src,lines=[],images=[],variant=0,seed=347,opts={}){
    const spread=src.width>src.height*1.06,width=spread?1400:700;
    const unit=src.height/1000,X=src.width/unit/width,ink=opts.color||'#10100c',paper='#ffda79';
    const scale=clamp(opts.scale||1,.5,1.5),density=clamp(opts.density||1,.5,1.5),axis=clamp(opts.offset||0,-.3,.3);
    let state=seed>>>0;
    const rnd=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
    const rows=lines.filter(l=>l.text?.trim()).map(l=>({...l,text:l.text.trim().replace(/\s+/gu,' ')}));
    const top=rows.slice().sort((a,b)=>b.h-a.h);
    const tokens=top.flatMap(l=>l.text.match(/[\p{L}\p{M}]+/gu)||[]);
    const first=opts.word||tokens.find(s=>s.length>=4&&s.length<=6)||tokens.find(s=>s.length>=3)||tokens[0]||'';
    const second=tokens.find(s=>s.length>=4&&s.length<=8&&!s.toLowerCase().startsWith(first.toLowerCase()))||tokens[1]||first;
    const folios=rows.filter(l=>l.y>.88&&/^\d{1,4}$/.test(l.text)).sort((a,b)=>a.x-b.x);
    const a=first.toUpperCase(),b=second.toUpperCase();
    const photos=images.filter(r=>r.w>.025&&r.h>.04).sort((a,b)=>b.w*b.h-a.w*a.h);
    if(!photos.length)photos.push({x:0,y:0,w:1,h:1});
    const plate=copy(src);
    const saved=f=>{g.save();try{f()}finally{g.restore()}};
    const clip=(x,y,w,h,f)=>saved(()=>{g.beginPath();g.rect(x*X,y,w*X,h);g.clip();f()});
    function photo(index,x,y,w,h,z=1,u=.5,v=.5,reverse=false){
      const p=photos[index%photos.length],A=plate.width,B=plate.height;
      const s=Math.min(p.w*A/(w*X),p.h*B/h)/z,sw=w*X*s,sh=h*s;
      saved(()=>{
        if(reverse)g.filter='invert(1)';
        g.drawImage(plate,p.x*A+(p.w*A-sw)*u,p.y*B+(p.h*B-sh)*v,sw,sh,x*X,y,w*X,h)
      })
    }
    function font(weight,size){g.font=weight+' '+size+'px Onest'}
    function type(t,x,y,size,weight=900,c=ink,gap=0){
      if(!t)return;
      font(weight,size);g.fillStyle=c;
      if(!gap){g.fillText(t,x*X,y);return}
      let u=x*X;
      for(let l of t){g.fillText(l,u,y);u+=g.measureText(l).width+gap*size}
    }
    function note(t,x,y,w,size=12,weight=400){
      if(!t)return;
      font(weight,size);const s=fitCaption(g,t,w*X,105);
      type(s,x,y,size,weight)
    }
    function column(x,y,w,h,pt,i){
      if(opts.reading!==false)return;
      for(let k=0;k<Math.floor(h/(pt*1.12));k++)note(rows[(k+i)%rows.length]?.text,x,y+pt*(k+1)*1.12,w,pt)
    }
    const dx=axis*247+(rnd()-.5)*25,slip=36+26*rnd();
    // A line of metal type keeps its pitch. Moving the carriage by a
    // fraction of an em lets a cropped fragment run into the next line.
    const carriage=(x,y,t,size,thin=false,c=ink,slant=0)=>{
      const z=size*(.66+.34*scale);
      if(!t){photo(0,x,y-z*.71,513,z*.7,1.32,.5,y/1000);return}
      type(t,x+slant,y,z,thin?100:900,c,thin?-.064:-.062)
    };
    function head(){
      clip(0,0,698,398,()=>{
        const step=95*density,dx0=dx-79;
        carriage(dx0,81,a,157);
        carriage(dx0+step,185,a,157);
        carriage(dx0+2*step,289,a,157);
        carriage(dx0+3*step,393,a,157);
        // Peel back one letter at the junction between rows.
        clip(0,206,700,28,()=>{
          g.fillStyle=paper;g.fillRect(0,206,700*X,28);
          carriage(dx0+2*step,289,a,157,false,ink,slip)
        });
        clip(23,281,197,120,()=>{
          carriage(dx0+3*step,393,a,157,true,ink,-221)
        });
        if(density>1.14)clip(0,117,470,9,()=>carriage(dx0+step,185,a,157,true,paper,-32))
      });
      note(top[2]?.text,22,305,159,10,400)
    }
    function join(){
      const x=spread?411:409,w=spread?605:306;
      const u=.59+axis*.4,v=.24+.11*rnd();
      clip(x,344,w,271,()=>{
        // Three sections of the same negative have slipped out of register.
        photo(0,x,344,w,271,1.02,u,v);
        clip(x,461,w,49,()=>photo(0,x-73,344,w+79,271,1.02,u,v,true));
        if(density>.76)clip(x+w*.72,344,w*.28,271,()=>photo(0,x,341,w,286,1.19,u+.16,v-.23,true));
        type(b,x-62+dx,500,192*scale,100,paper,-.077);
        clip(x,461,w,49,()=>type(b,x-43+dx,500,192*scale,900,ink,-.057));
        if(density>1.15)type(a,x-40,596,95,100,paper,-.05)
      });
      if(spread){
        saved(()=>{
          g.translate(1043*X,612);g.rotate(-Math.PI/2);
          note(top[3]?.text,0,0,257,14,900)
        })
      }
    }
    function finish(){
      clip(686,630,714,370,()=>{
        const step=93*density;
        const start=631+dx;
        carriage(start,719,b,141,true);
        carriage(start+step,811,b,141,true);
        carriage(start+2*step,903,b,141);
        carriage(start+3*step,995,b,141);
        clip(680,871,720,21,()=>{
          g.fillStyle=paper;g.fillRect(680*X,871,720*X,21);
          carriage(start+2*step,903,b,141,false,ink,-slip);
        });
        if(density>1.19)clip(684,643,724,7,()=>carriage(start,719,b,141,false,ink,slip))
      })
    }
    saved(()=>{
      g.setTransform(unit,0,0,unit,0,0);g.textAlign='left';g.textBaseline='alphabetic';
      g.globalAlpha=1;g.globalCompositeOperation='source-over';
      g.fillStyle=paper;g.fillRect(0,0,width*X,1000);
      head();join();if(spread)finish();
      note(folios[0]?.text,34,982,51,15,900);note(top[0]?.text,111,982,384,13,900);
      if(spread){
        note(folios.at(-1)?.text,1316,28,49,15,900);
        note(top[1]?.text,733,28,461,13,900)
      }
      column(36,412,332,202,14,4);column(36,633,582,274,20,17);
      if(spread){column(733,45,623,266,21,0);column(1066,346,301,257,13,14)}
    })
  }
})();
