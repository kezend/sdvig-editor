/* Three cut-paper arrangements built from the printed page. */
(()=>{
  'use strict';
  const stocks=new WeakMap();
  const bound=(x,a,b)=>Math.max(a,Math.min(b,x));
  const mono='Menlo, Consolas, monospace',sans='Onest, Arial, sans-serif',ser='Georgia, "Times New Roman", serif';
  function paper(src){
    if(stocks.has(src))return stocks.get(src);
    const a=document.createElement('canvas'),scale=Math.min(1,2400/Math.max(src.width,src.height));
    a.width=Math.max(1,Math.round(src.width*scale));a.height=Math.max(1,Math.round(src.height*scale));
    const c=a.getContext('2d',{willReadFrequently:true});
    c.drawImage(src,0,0,a.width,a.height);
    const pixels=c.getImageData(0,0,a.width,a.height),data=pixels.data;
    let hash=71413;
    for(let j=0;j<data.length;j+=4){
      let tone=(data[j]*.27+data[j+1]*.62+data[j+2]*.11)/255;
      hash^=hash<<13;hash^=hash>>>17;hash^=hash<<5;
      const grey=26+216*Math.pow(tone,.8)+((hash&255)-128)*.15;
      data[j]=data[j+1]=data[j+2]=grey;
    }
    c.putImageData(pixels,0,0);stocks.set(src,a);return a;
  }
  function parse(lines,images,ar){
    const list=lines.filter(l=>l.w>0&&l.h>0&&l.text?.trim()).map(l=>({...l,text:l.text.trim().replace(/\s+/gu,' ')}));
    const pages=list.filter(l=>l.y>.89&&/^\d{1,4}$/.test(l.text));
    const horiz=list.filter(l=>l.w*ar>l.h*.98&&!pages.includes(l)).sort((a,b)=>b.h-a.h);
    const pool=horiz.length?horiz:list,median=pool[pool.length>>1]?.h||0;
    const head=pool.filter(l=>l.h>median*1.28&&!/^[\d.]+$/.test(l.text));
    const titleRows=head.length?head.filter(l=>l.h>=head[0].h*.61).slice(0,6):pool.slice(0,3);
    titleRows.sort((a,b)=>Math.abs(a.y-b.y)<.017?a.x-b.x:a.y-b.y);
    const words=titleRows.map(l=>l.text).join(' ').replace(/(\p{L})-\s*(\p{Ll})/gu,'$1$2')
      .replace(/^\d+(\.\d+)*\s+/,'').split(/\s+/gu).filter(Boolean);
    const accents=words.filter(t=>t.replace(/[^a-zа-яё0-9]/gi,'').length>2).slice(0,6);
    const read=pool.slice().sort((a,b)=>a.x-b.x);
    const cols=[];for(const q of read){
      let col=cols.at(-1);if(!col||q.x-col.x>.055){col={x:q.x,list:[]};cols.push(col)}
      col.list.push(q)
    }
    const flowing=cols.flatMap(z=>z.list.sort((a,b)=>a.y-b.y||a.x-b.x));
    const body=flowing.filter(a=>!titleRows.includes(a));
    const tokens=(body.length?body:flowing).map(l=>l.text).join(' ').replace(/(\p{Ll})- (\p{Ll})/gu,'$1$2').split(/\s+/gu).filter(Boolean);
    let pics=images.filter(i=>i.w>.036&&i.h>.045).slice().sort((a,b)=>b.w*b.h-a.w*a.h);
    if(!pics.length)pics=[{x:0,y:0,w:1,h:1}];
    return {pics,pages,tokens,words,terms:accents.length?accents:words};
  }
  window.newPlates=function(ctx,src,lines=[],images=[],variant=0,seed=347,opts={}){
    const index=Math.abs(variant|0)%3,W=src.width,H=src.height,ar=W/H,portrait=ar<1;
    const red=opts.color||['#c82a1e','#2c3da0','#d12822'][index],black='#131313';
    const mult=bound(opts.scale||1,.5,1.5),count=bound(opts.density||1,.5,1.5),offset=bound(opts.offset||0,-.3,.3);
    const {pics,pages,tokens,words,terms}=parse(lines,images,ar);
    let state=(seed|0)+6271*index,ptr=0;
    const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
    const pick=k=>terms.length?terms[k%terms.length]:'';
    const grey=paper(src);
    const withState=f=>{ctx.save();try{return f()}finally{ctx.restore()}};
    const rect=(x,y,w,h,color=black)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
    const clip=(x,y,w,h,f)=>withState(()=>{ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();f()});
    function raster(id,x,y,w,h,zoom=1,u=.5,v=.5,alpha=1,raw=false,mode='source-over'){
      const b=id===-1?{x:0,y:0,w:1,h:1}:pics[id%pics.length],img=raw?src:grey;
      let sw=b.w*img.width,sh=b.h*img.height;
      const z=Math.min(sw/(w*ar),sh/h)/Math.max(1,zoom),cw=z*w*ar,ch=z*h;
      withState(()=>{
        ctx.globalCompositeOperation=mode;ctx.globalAlpha*=alpha;
        ctx.drawImage(img,b.x*img.width+(sw-cw)*u,b.y*img.height+(sh-ch)*v,cw,ch,x,y,w,h)
      })
    }
    function line(t,x,y,w,h,color=black,font=ser,outline=0){
      if(!(w>0&&h>0))return;
      if(!t){
        // Preserve the ink control for scans without a selectable text layer.
        raster(-1,x,y,w,h,1.25,.24,rand(),.88);
        if(color===red)withState(()=>{ctx.globalCompositeOperation='screen';rect(x,y,w,h,color)});
        return
      }
      ctx.font='100px '+font;
      const m=ctx.measureText(t),asc=m.actualBoundingBoxAscent||70,desc=m.actualBoundingBoxDescent||0;
      const L=m.actualBoundingBoxLeft||0,R=m.actualBoundingBoxRight||m.width;
      withState(()=>{
        ctx.translate(x,y);ctx.scale(w/(L+R||1),h/(asc+desc||1));
        if(outline){ctx.strokeStyle=color;ctx.lineWidth=outline;ctx.strokeText(t,L,asc)}
        else{ctx.fillStyle=color;ctx.fillText(t,L,asc)}
      })
    }
    function copy(x,y,w,h,em=11,color=black,face=sans,ld=1.03,shape=null,reverse=null){
      const size=em*(portrait?.83:1),lead=ld*size;
      let n=Math.max(1,Math.floor(h/lead));
      const widthFactor=ar*(portrait?1.23:1);
      ctx.font='100px '+face;
      const lengths=new Map(),measure=s=>{
        if(!lengths.has(s))lengths.set(s,ctx.measureText(s).width*size/100/widthFactor);
        return lengths.get(s)
      };
      const gap=measure(' ');
      for(let i=0;i<n;i++){
        const [dx,limit]=shape?shape(i,n):[0,w],px=x+dx,py=y+i*lead;
        if(limit<1)continue;
        if(!tokens.length){raster(-1,px,py,limit,lead*.73,1.4,.2,(i+.5)/n,.72);continue}
        let t='',m=0;
        for(let j=0;j<70;j++){
          const word=tokens[ptr%tokens.length],a=measure(word)+(t?gap:0);
          if(t&&m+a>limit)break;
          t+=t?' '+word:word;m+=a;ptr++;
        }
        if(reverse)rect(px-1.8,py-1,Math.min(limit,m)+3.6,lead+.5,reverse);
        const actual=m>limit*.83&&i!==n-1?limit:Math.min(m,limit);
        withState(()=>{
          ctx.translate(px,py+.78*size);ctx.scale(actual*size/(100*widthFactor*(m||1)),size/100);
          ctx.fillStyle=color;ctx.fillText(t,0,0)
        })
      }
    }
    function pen(x,y,X,Y,amp=30,width=1.2,color=black){
      const p=rand()*5,dx=X-x,dy=Y-y,d=Math.hypot(dx,dy)||1;
      let old;
      for(let i=0;i<=144;i++){
        const t=i/144,f=amp*(.045*rand()+.32*Math.sin(12*t+p)+.43*Math.sin(4*t)+.21*Math.cos(29*t+p)+.14*Math.sin(80*t+p))*Math.sin(Math.PI*t);
        const x1=x+dx*t-dy/d*f,y1=y+dy*t+dx/d*f;
        if(old){
          ctx.lineWidth=width*(.54+rand()*.92+.18*Math.sin(18*t));ctx.strokeStyle=color;
          ctx.beginPath();ctx.moveTo(...old);ctx.lineTo(x1,y1);ctx.stroke()
        }
        old=[x1,y1]
      }
    }
    function torn(id,x,y,w,h,zoom,u,v,opacity=1){
      const strips=9+Math.round(13*count);
      let j=0;
      while(j<strips){
        const size=Math.min(strips-j,1+Math.floor(rand()*4)),z=j/strips*2-1;
        const shift=(Math.round(rand()*4)-2)*w*.023+z*w*.046;
        clip(x+shift,y+h*j/strips,w,h*size/strips+.03,()=>raster(id,x+shift,y,w,h,zoom,u,v,opacity));
        j+=size
      }
    }
    function rotate(x,y,r,f){withState(()=>{ctx.translate(x,y);ctx.rotate(r);f()})}
    function band(x,y,w,h,alpha=.95){
      const n=7+Math.round(8*count),dh=h/n;
      for(let i=0;i<n;i++){
        const off=Math.round(rand()*3)*w*.05,sw=w*(.68+.29*rand());
        const a=words.length?Array.from({length:4},(_,j)=>words[(i+j)%words.length]).join(' '):'';
        rect(x+off,y+dh*i,sw,dh*.966,'rgba(14,14,16,'+alpha+')');
        line(a,x+off+2,y+dh*i+dh*.09,sw-4,dh*.74,'#f5f4ef',sans,.82);
      }
    }
    function footer(){
      pages.slice(0,2).forEach((q,i)=>line(q.text,i?952:32,962,6+q.text.length*5.5,10,red,sans));
    }
    function fault(){
      const dx=offset*550+rand()*37-20;
      const ha=190*mult;
      const a=pick(0),b=pick(1),c=pick(2);
      copy(635,37,338,Math.min(285,220*count),21,red,ser,.98);
      copy(32,519,196,114,10,black,sans,1);
      line(a,-26,14,588*mult,ha,red);
      line(b,16,ha+33,500*mult,ha*.94,red);
      copy(692,855,255,88,14,red,ser,1.01);
      rotate(54,960,-Math.PI/2,()=>copy(0,0,257,17,7,black,mono,1));
      // A chain of four offset proofs climbs the seam. The text disappears
      // under alternate sheets and reappears as white ink over the next one.
      const frames=[[94,670,283,191,2.1],[302,496,231,264,1.02],[448,354,230,239,1.32],[600,212,200,203,1.1],[775,170,97,152,1.6]];
      withState(()=>{
        ctx.translate(dx,0);
        frames.forEach(([x,y,w,h,z],i)=>{
          const u=.34+rand()*.29,v=.27+rand()*.51;
          torn(i,x,y,w,h,z,u,v,i%2?.97:.83);
          if(i===1||i===3){
            copy(x-10,y-12,w*.62,h*.39,9,'#fff',sans,1.05,null,'#141414');
            raster(i,x+w*.62,y+h*.58,w*.49,h*.28,z+1,u,v,.89,true)
          }
          if(i===2)band(x+123,y-56,w*.56,285,.36)
        });
        line(c,185,627,523*mult,159*mult,'#fbfbf8',ser);
        clip(88,670,221,191,()=>line(c,179,627,523*mult,159*mult,red,ser));
        line(a,440,363,362,133,black,sans,.46);
        copy(389,251,77,325,6.8,black,mono,.98);
        copy(678,489,134,137*count,9.25,black,sans,.99);
        pen(55,925,807,166,45,1.52);
        pen(580,363,844,213,15,1);
        pen(436,612,343,759,18,.88,red);
        copy(269,865,194,88,11,black,sans,1.04)
      });
      clip(12,247,411,18,()=>line(b,-23,ha+31,500*mult,ha*.94,red));
      footer()
    }
    function tape(){
      const x=322+offset*615+(rand()-.5)*52;
      const a=pick(0),b=pick(1),c=pick(2);
      const h=324*mult;
      line((a+' '+b).trim(),-45,-45,1123,h,red,ser);
      line(c,24,h-15,625*mult,h*.55,red,ser);
      clip(169,88,825,22,()=>{rect(169,88,825,22,'white');line((a+' '+b).trim(),0,-44,1123,h,red,ser)});
      clip(0,212,1000,45,()=>{rect(0,212,1000,45,'white');line((a+' '+b).trim(),-85,-39,1123,h,red,ser)});
      // Wide top edge and a narrow descending xerographic spine.
      copy(793,273,174,257*count,11.3,black,sans,1);
      copy(41,618,147,283*count,13.1,red,ser,.97);
      copy(768,895,177,51,11,red,ser,.98);
      withState(()=>{
        ctx.translate(x-322,0);
        torn(0,216,134,126,710,1.3,.53,.43,.67);
        band(179,0,123,493,.51);
        torn(-1,372,28,114,920,1.2,.29,.43,.44);
        copy(415,49,82,833,6.3,black,mono,1.035);
        clip(257,375,363,204,()=>raster(0,257,355,373,260,1.18,.52,.6,.94));
        copy(314,320,236,158*count,16.1,'white',sans,1.03,null,black);
        torn(1,282,556,116,166,1,.54,.47,.98);
        raster(0,225,699,220,111,1.12,.51,.48,.91,true);
        copy(337,780,116,127,9.4,'white',sans,1.1,null,black);
        rotate(357,995,-Math.PI*.5,()=>line(b,0,0,919,66,black,sans,.97));
        pen(430,848,528,438,28,1.63);
        pen(534,438,500,546,24,1.14,red);
        pen(450,813,394,968,22,1.03);
        copy(493,577,164,62,10.3,black,ser,1);
      });
      line(a,963,582,193,129,red,ser);
      footer()
    }
    function negative(){
      const a=pick(0),b=pick(1),q=(b.match(/[a-zа-яё]/iu)?.[0]||a.slice(0,1)).toUpperCase();
      const x=410+offset*580+(rand()-.5)*52;
      const d=mult;
      // Large open counters expose sharply cropped rows underneath the ink.
      copy(23,24,202,98,12,black,mono,.99);
      copy(238,24,142,166,10.3,black,sans,1);
      copy(838,23,141,98,12,red,ser,1);
      raster(0,0,278,441,550,1.1,.56,.41,.91);
      raster(1,62,173,251,219,1.5,.5,.55,.57);
      rect(87,480,260,367,black);
      copy(94,487,246,353,13,'#fff',sans,.95);
      withState(()=>{
        ctx.translate(x-410,0);
        line(q,303,78,639*d,1107*d,red,ser);
        line(q,325,40,642*d,1144*d,black,ser,.21);
        clip(295,266,695,69,()=>{
          rect(295,266,695,69,'#fff');
          line(q,241,52,705*d,1107*d,red,ser);
          copy(529,262,334,87,7.3,black,mono,.99)
        });
        torn(-1,488,267,146,659,1.5,.38,.57,.58);
        band(531,606,145,279,.63);
        copy(407,78,97,753*count,7.2,black,sans,.975);
        copy(688,422,163,224*count,14,black,ser,.92);
        pen(381,162,594,824,65,.98);
      });
      line(a,-31,144,481*d,166*d,red,ser);
      line(b,-38,717,548*d,184*d,'white',ser);
      clip(0,828,442,134,()=>line(b,-48,707,548*d,184*d,red,ser));
      copy(92,922,303,50,10,black,sans,.97);
      pen(266,498,550,330,28,1);
      footer()
    }
    withState(()=>{
      ctx.setTransform(W/1000,0,0,H/1000,0,0);
      ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
      ctx.textAlign='left';ctx.textBaseline='alphabetic';
      rect(0,0,1000,1000,'#fff');
      [fault,tape,negative][index]();
    });
  }
})();
