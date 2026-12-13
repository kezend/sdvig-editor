// Two compositions made from the text stream and printed areas of this page.
(()=>{
  const serif='Georgia, "Times New Roman", serif', sans='Onest, Arial, sans-serif', mono='Menlo, Consolas, monospace';
  const bound=(v,a,b)=>Math.max(a,Math.min(b,v));
  window.newImprint=function(g,src,lines,images,variant,seed,opts={}){
    let n=(seed^0x8ff98ca)>>>0;
    const rand=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
    const W=src.width,H=src.height,ar=W/H,ratio=bound(ar/1.4,.48,1.6);
    const d=bound(opts.density??1,.5,1.5),scale=bound(opts.scale??1,.5,1.5),move=bound(opts.offset||0,-.3,.3);
    const icol=opts.color||'#c83423',black='#171719',paper='#f8f7f4',ice='#d3e2f2';
    const clips=images.filter(a=>a.w>.015&&a.h>.012).sort((a,b)=>b.w*b.h-a.w*a.h);
    if(!clips.length)clips.push({x:0,y:0,w:1,h:1});
    const parts=lines.filter(a=>a.text?.trim()&&a.w>0&&a.h>0).map(a=>({...a,text:a.text.trim().replace(/\s+/g,' ')}));
    const pageNums=parts.filter(o=>o.y>.86&&/^\d+$/.test(o.text)).map(o=>o.text);
    let text=parts.filter(o=>o.text.length>1&&!/^\d+$/.test(o.text));
    if(!text.length)text=parts;
    const display=[...text].sort((a,b)=>b.h-a.h);
    // Preserve the line order of a title even on narrow or rotated originals.
    const titles=display.filter(a=>a.h>display[0].h*.67).sort((a,b)=>Math.abs(a.y-b.y)>.05?a.y-b.y:a.x-b.x);
    const columns=[...text].sort((a,b)=>Math.floor(a.x*8)-Math.floor(b.x*8)||a.y-b.y);
    const all=columns.map(a=>a.text).join(' ').replace(/- (\p{Ll})/gu,'$1').split(/\s+/).filter(Boolean);
    const tops=titles.flatMap(a=>a.text.split(' ')).map(a=>a.replace(/^[^А-яЁёA-Za-z0-9]+|[^А-яЁёA-Za-z0-9]+$/g,'')).filter(a=>a.length>=3);
    const words=tops.length?tops:all;
    const title1=words[0],title2=words.find((s,i)=>i&&s!==title1)||words[1]||title1;
    const big=(s)=>s?s.charAt(0).toUpperCase()+s.slice(1):'';
    const protect=fn=>{g.save();try{fn()}finally{g.restore()}};
    const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
    const windowed=(x,y,w,h,fn)=>protect(()=>{g.beginPath();g.rect(x,y,w,h);g.clip();fn()});
    const orient=(x,y,r,fn)=>protect(()=>{g.translate(x,y);g.rotate(r);fn()});
    const font=(z,face,b=false)=>g.font=(b?'500 ':'400 ')+z+'px '+face;
    function fillTitle(s,x,y,w,h,color,f=serif,edge=0){
      if(!s)return;
      font(160,f);const m=g.measureText(s);
      const mw=Math.max(1,(m.actualBoundingBoxRight||m.width)+(m.actualBoundingBoxLeft||0)),up=m.actualBoundingBoxAscent||118;
      protect(()=>{
        g.translate(x,y);g.scale(w/mw,h/Math.max(1,up+(m.actualBoundingBoxDescent||0)));
        const tx=m.actualBoundingBoxLeft||0;
        if(edge){g.strokeStyle=color;g.lineWidth=edge;g.strokeText(s,tx,up)}
        else{g.fillStyle=color;g.fillText(s,tx,up)}
      })
    }
    const slice=(a,count)=>Array.from({length:Math.min(count,all.length)},(_,i)=>all[(a+i)%all.length]).join(' ');
    function type(t,x,y,size,w,c,f=sans,stretch=false){
      if(!t||w<=0)return;
      font(size,f);const m=g.measureText(t).width;if(m<.1)return;
      protect(()=>{g.fillStyle=c;g.translate(x,y);g.scale(stretch?w/m:Math.min(w/m,1),1);g.fillText(t,0,0)})
    }
    function column(x,y,w,em,lead,count,start,c,f=sans,ragged=false){
      if(!all.length){scan(x,y,w,lead*count,count);return}
      font(em,f);
      let cursor=start;
      const space=g.measureText(' ').width,cache=new Map();
      for(let i=0;i<count;i++){
        let t='',len=0;
        for(let j=0;j<30;j++){
          let token=all[cursor%all.length];
          if(!cache.has(token))cache.set(token,g.measureText(token).width);
          let width=cache.get(token)+(t?space:0);
          if(t&&len+width>w)break;
          t+=t?' '+token:token;cursor++;len+=width;
        }
        type(t,x,y+i*lead,em,w,c,f,!ragged&&i<count-1&&len>w*.72)
      }
    }
    function crop(i,x,y,w,h,k=1,u=.5,v=.5,mode=1){
      const a=clips[i%clips.length],sx=a.x*W,sy=a.y*H,sw=a.w*W,sh=a.h*H;
      const z=Math.min(sw/(w*ratio),sh/h)/k,tw=w*ratio*z,th=h*z;
      if(!(z>0))return;
      protect(()=>{
        if(mode===1)g.filter='grayscale(1) contrast(1.32)';
        if(mode===2)g.filter='grayscale(1) invert(1) contrast(1.3)';
        if(mode===3)g.filter='grayscale(1) contrast(1.55) brightness(1.36)';
        g.drawImage(src,sx+(sw-tw)*u,sy+(sh-th)*v,tw,th,x,y,w,h)
      })
    }
    function scan(x,y,w,h,count){
      for(let j=0;j<count;j++)g.drawImage(src,.055*W,H*(.02+.94*j/count),.85*W,H*.86/count,x,y+h*j/count,w,h*.87/count)
    }
    function pencil(x,y,w,h,c,tilt=0){
      const radius=.056+rand()*.055;
      w*=.85+rand()*.22;h*=.85+.4*rand();
      orient(x,y,tilt,()=>{
        g.strokeStyle=c;g.lineWidth=1.6;g.lineJoin='round';g.beginPath();g.moveTo(0,0);
        const coords=[[.02,.1,-.03,-.1,.04,0],[.08,.1,.12,-.27,.19,-.29],[.28,-.36,.18,-.02,.21,.03],[.3,.19,.32,-.54,.38,-.45],[.41,-.39,.37,-.15,.29,-.2],[.35,-.55,.49,-.3,.56,-.18],[.64,.03,.76,-.75,.66,-.82],[.53,-.92,.63,.1,.73,-.19],[.83,-.42,.87,-1.04,.90,-.9],[.91,-.85,.77,-.61,.81,-.5],[.87,-.39,.98,-.76,1,-.79]];
        for(const v of coords)g.bezierCurveTo(...v.map((z,i)=>(z+(rand()-.5)*radius*(i%2?3:.54))*(i%2?h:w)));g.stroke();
        g.lineWidth=.76;g.beginPath();g.moveTo(w*.13,h*.13);g.quadraticCurveTo(w*.52,-h*.19,w*1.06,-h*.55);g.stroke()
      })
    }
    function press(){
      const slab='#151618',tint='#b6ccdf';
      const a=big(title1),b=big(title2);
      rect(0,0,1400,1000,paper);
      rect(0,0,1400,619,slab);
      const left=650+move*420+(rand()-.5)*121;
      const shiftY=(rand()-.5)*42,stretch=scale*(.88+rand()*.24);
      rect(-2,568,left,454,slab);
      rect(left-3,620,120,153,slab);
      const letters=(c,shift=0,yshift=0)=>{
        if(a){
          fillTitle(a,-53+shift,38+yshift,898*stretch,315+shiftY,c);
          fillTitle(b,219+shift,306+yshift+shiftY,1280*stretch,342-shiftY,c)
        }else{
          crop(0,-54+shift,39+yshift,940,290,1.4,.5,.4,2);
          crop(1,215+shift,269+yshift,1200,360,1.1,.5,.7,2)
        }
      };
      windowed(0,0,1400,618,()=>letters(paper));
      windowed(0,615,1400,50,()=>letters(black,-38));
      const burn=(x,y,w,h,c,o,dx,dy=0)=>windowed(x,y,w,h,()=>{rect(x,y,w,h,c);letters(o,dx,dy)});
      burn(0,98+rand()*125,1400,12+rand()*31,slab,tint,36+rand()*46,-5);
      burn(0,375+rand()*84,1400,5+rand()*12,paper,slab,-25-rand()*29);
      burn(0,580,1400,23,slab,paper,62);
      const hinge=left-56;
      burn(hinge,0,82+56*rand(),480,paper,slab,62,-64);
      burn(hinge+64,351,94,350,ice,slab,-29,45);
      burn(hinge-60,213,93,142,slab,paper,-67,-29);
      burn(hinge+105,496,105,138,paper,slab,110,43);
      // A negative of one printed frame reappears on a sliding strip of emulsion.
      let ix=893+move*165+rand()*53;
      crop(0,ix,46,164,218,1.16,.42,.44,2);
      crop(0,ix-20,97,147,100,2,.38,.61,0);
      crop(1,ix+97,205,78,78,1,.3,.55,1);
      column(1131,55,209,13.4,13.1,15,10,ice,serif);
      orient(1360,306,-Math.PI/2,()=>column(0,0,260,7.8,7.8,3,7,paper,mono));
      // A countable specimen repeated in reversed narrow ribbons.
      const text=slice(2,8);
      orient(hinge+21,555,-Math.PI/2,()=>{
        for(let i=0;i<4;i++){
          const y=i*11.3;
          rect(i*8,y-9,531-(i%2)*47,10.5,slab);
          type(slice(8*i,13)||text,i*8,y,9,513-(i%2)*48,paper,sans,true)
        }
      });
      const leftY=704;
      column(39,leftY,276,15,15.9,15,0,paper,serif,true);
      column(334,leftY,171,9.5,9.6,23,18,ice,sans);
      if(pageNums[0])type(pageNums[0],39,977,15,80,paper);
      // Vertical slices continue into the white counter, perforated by the halftone.
      const foot=left+106;
      crop(1,foot-184,654,225,164,1.13,.36,.4,1);
      crop(1,foot-124,752,153,92,1.82,.48,.6,0);
      crop(2,foot+29,821,52,77,1,.6,.2,1);
      let ry=873;
      const mid=slice(6,13);
      if(mid)type(mid,foot+127,ry,12,312,black,sans);
      column(foot+127,ry+19,173,9.3,9.4,6,25,black,sans,true);
      if(pageNums[1])type(pageNums[1],1331,965,15,50,black);
      pencil(810,766,472,95,black,-.083);
      pencil(116,600,325,86,paper,.068);
      const cut=854+move*259;
      orient(cut,1000,-Math.PI/2,()=>{
        for(let i=0;i<Math.round(7*d);i++){
          const width=300+62*Math.sin(i*.96)+5*rand();
          rect(0,i*7,width,7,'#c1c3c4');
          type(slice(i*4+2,10),0,6+i*7,7.1,width-7,black,sans,true)
        }
      });
      if(a)fillTitle(a,-21,273,759,231,ice,serif,.53);
      if(text.length)type(text,38,30,13,391,paper,sans)
    }
    function index(){
      const c=icol,a=big(title1),b=big(title2);
      rect(0,0,1400,1000,paper);
      const xr=976+move*317+rand()*46,yr=460+rand()*118;
      // An interrupted half-disc of actual text. Its inner edge is irregular.
      const rays=Math.round(75*d),arc=3.27+rand()*.72,phi=1.02+rand()*.5;
      for(let i=0;i<rays;i++){
        let t=i/(rays-1),theta=phi+arc*t;
        const radius=177+18*rand()+Math.cos(t*10)*38+(i%19===0?51:0);
        const host=220+94*Math.sin(t*9.3)+30*rand();
        const height=bound(25/d,14,44);
        const tx=slice(i*4,5+(i%7));
        const major=i%15===2;
        const len=major?host+82:host;
        orient(xr,yr,theta,()=>{
          if(major||i%15===3||i%15===4){
            rect(radius,-height*.75,len,height*.9,c);
            if(tx)type(tx,radius,0,height*.82,len,paper,serif,true);
            else crop(i,radius,-height*.75,len,height*.9,2,.5,.48,1)
          }else if(tx){
            type(tx,radius,0,height*.7,len,i%7===0?black:c,serif,true);
            if(i%9===1)type(slice(i*3,15),radius-96,10,7.3,len+45,black,sans,true)
          }else crop(i,radius,-height*.75,len,height*.8,1.7,.42,.23,3)
        })
      }
      // A tall word cut into fragments on top of a printed figure.
      const x=72+move*221+rand()*94;
      if(a)fillTitle(a,-54,43,689*scale,284,c);
      else crop(0,-15,43,667,284,1.15,.4,.22,1);
      crop(0,x,196,312,450,1.12,.35,.62,1);
      crop(0,x+112,625,169,116,2.1,.33,.49,2);
      crop(1,x-26,299,151,136,1.08,.35,.61,1);
      crop(2,x+259,549,166,87,1.1,.75,.33,2);
      windowed(x-14,155,369,395,()=>{
        if(a)fillTitle(a,-95,34,745*scale,299,c);
      });
      const sw=1+.48*(scale-1),C=c;
      const token=(x0,y0,color,edge=0)=>{
        if(b)fillTitle(b,x0,y0,739*sw,231,color,serif,edge);
        else crop(2,x0,y0,739*sw,231,1.3,.41,.37,3)
      };
      token(-47,467,C);
      windowed(0,549,589,49,()=>{
        rect(0,549,589,49,paper);token(33,462,C);
      });
      windowed(112,520,264,182,()=>token(38,456,paper,.89));
      windowed(0,613,339,48,()=>{rect(0,613,339,48,black);token(-89,475,paper)});
      orient(x+260,814,-Math.PI/2,()=>{
        const m=Math.round(7*d);
        for(let i=0;i<m;i++){
          const y=i*9.55,L=350+136*Math.sin(i*.64),dx=i*9+(i%3===2?32:0);
          rect(dx,y-8,L,9.25,i%5===4?C:black);
          type(slice(10+i*7,13),dx,y,8.6,L,paper,sans,true)
        }
      });
      // A staircase of tiny foil fragments follows the photographic edge.
      const count=Math.floor(9*d);
      for(let i=0;i<count;i++){
        const x0=x+331+i*4.1,y0=369+i*33;
        const w=50+99*Math.sin(Math.PI*i/count);
        protect(()=>{
          g.globalAlpha=.43;
          crop(i%3,x0,y0,w,32.8,1.6+i*.11,.54,.2+.55*i/count,3);
          g.globalAlpha=.66;
          type(slice(i*3+13,3),x0+3,y0+26,18,w-8,black,serif,true)
        })
      }
      const cols=[{x:28,w:157},{x:191,w:130}];
      cols.forEach(({x,w},i)=>column(x,845,w,10.4,10.7,11,34+i*55,black,sans,true));
      if(pageNums[0])type(pageNums[0],30,985,10,80,black);
      // The quiet page carries the title in a narrow paragraph, crossed by a pencil.
      column(1158,54,205,16.4,16.2,11,4,C,serif,true);
      column(1161,833,191,11.6,12,9,22,black,serif,true);
      if(pageNums[1])type(pageNums[1],1349,962,14,60,black);
      const x1=xr-81,y1=yr-55;
      rect(x1-9,y1-11,164,116,paper);
      if(a)fillTitle(a,x1,y1,151,47,black);
      else crop(0,x1,y1,151,53,1.36);
      column(x1,y1+59,150,8.05,8.1,6,51,black,sans);
      pencil(865,679,368,113,black,-.12);
      pencil(29,378,246,55,black,-.17);
      if(a)type(slice(8,14),1052,361,9.8,331,C,mono,true)
    }
    protect(()=>{
      g.scale(W/1400,H/1000);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.textAlign='left';g.textBaseline='alphabetic';
      if(variant===0)press();else index()
    })
  };
})();
