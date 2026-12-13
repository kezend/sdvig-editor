// Layouts derived entirely from PDF fragments. Layout metrics are independent
// of raster size, so the printed page retains the thumbnail's composition.
(() => {
  const create=(w,h)=>{
    const c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c;
  };
  const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
  const family='Onest, "Helvetica Neue", Arial, sans-serif';
  const font=(g,z,weight=400)=>{g.font=weight+' '+z+'px '+family};
  const protect=(g,fn)=>{g.save();try{fn()}finally{g.restore()}};
  function clip(g,x,y,w,h){g.beginPath();g.rect(x,y,w,h);g.clip()}
  const plateCache=new WeakMap();
  function plates(src){
    if(plateCache.has(src))return plateCache.get(src);
    // Copy dark ink to a transparent plate. This layer can be laid over
    // different paper colours, including non-white, without opaque boxes.
    const scale=Math.min(1,2400/Math.max(src.width,src.height));
    const plate=create(src.width*scale,src.height*scale);
    const g=plate.getContext('2d',{willReadFrequently:true});
    g.drawImage(src,0,0,plate.width,plate.height);
    const img=g.getImageData(0,0,plate.width,plate.height),d=img.data;
    for(let i=0;i<d.length;i+=4) {
      const alpha=clamp((235-(d[i]*.28+d[i+1]*.62+d[i+2]*.1))*1.35,0,255);
      d[i]=35;d[i+1]=35;d[i+2]=38;d[i+3]=alpha;
    }
    g.putImageData(img,0,0);plateCache.set(src,plate);return plate;
  }
  function imageCrop(g,c,a,x,y,w,h,cover){
    if(!(w>0&&h>0&&a.w>0&&a.h>0))return;
    const sw=a.w*c.width,sh=a.h*c.height,
      ratio=(cover?Math.max:Math.min)(w/sw,h/sh),dw=sw*ratio,dh=sh*ratio;
    protect(g,()=>{
      clip(g,x,y,w,h);
      g.drawImage(c,a.x*c.width,a.y*c.height,sw,sh,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
    });
  }
  function typeFit(g,text,x,y,w,h,ink,stroke=0,weight=400){
    if(!text||w<1||h<1)return;
    protect(g,()=>{
      font(g,100,weight);g.textAlign='left';g.textBaseline='alphabetic';
      const m=g.measureText(text),l=m.actualBoundingBoxLeft||0,
        r=m.actualBoundingBoxRight||m.width,a=m.actualBoundingBoxAscent||72,d=m.actualBoundingBoxDescent||0;
      const sx=w/Math.max(1,l+r),sy=h/Math.max(1,a+d);
      g.translate(x+l*sx,y+a*sy);g.scale(sx,sy);
      if(stroke){g.strokeStyle=ink;g.lineWidth=stroke/Math.sqrt(sx*sy);g.lineJoin='round';g.strokeText(text,0,0)}
      else{g.fillStyle=ink;g.fillText(text,0,0)}
    })
  }
  function rule(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
  window.specimen=function(ctx,src,lines,images,p,seed){
    if(!p.wrap&&!p.specimen&&!p.outline)return;
    const w=src.width,h=src.height,H=1000,W=H*w/h,spread=W>1130,cols=spread?2:1,F=W/cols;
    const words=lines.map(l=>l.text||'').join(' ').trim().split(/\s+/u).filter(Boolean);
    const raw=words.join(' '),numerals=raw.match(/\d{2,4}/g)||[];
    const chars=Array.from(new Set((raw.toUpperCase().match(/[\p{L}\d]/gu)||[])));
    const digits=numerals.find(n=>n.length===4)||numerals.find(n=>n[0]!=='0')||numerals[0]||chars.slice(0,4).join('');
    const pick=(i)=>chars[(i+Math.abs(seed)%Math.min(chars.length,6))%chars.length]||'';
    const pair=[digits?.charAt(0)||pick(0),digits?.charAt(1)||pick(1)];
    const img=images.filter(a=>a.w>=.032&&a.h>=.04).sort((a,b)=>b.w*b.h-a.w*a.h);
    const source=img.length?img:[{x:.035,y:.055,w:.44,h:.49},{x:.53,y:.045,w:.421,h:.72},{x:.09,y:.51,w:.55,h:.41}];
    const photo=(i)=>source[(i+Math.abs(seed)%Math.min(3,source.length))%source.length];
    // Stable words-per-line calculation shared by the step-wrapped text
    // column and the narrow specimen index.
    const widths=new Map();
    const metrics=create(1,1).getContext('2d');font(metrics,100);
    const width=(word)=>{
      if(!widths.has(word))widths.set(word,metrics.measureText(word).width/100);
      return widths.get(word);
    };
    function textFlow(g,start=0){
      let index=start;
      return (x,y,len,size,color,stretch=.98)=>{
        if(!words.length){
          const sw=Math.max(.05,Math.min(.97,len/W*1.3)),sh=Math.min(.055,1.5*size/H);
          g.drawImage(plates(src),0,((index++*17)%86)/100*plates(src).height,sw*plates(src).width,sh*plates(src).height,x,y-size*.8,len,size);
          return;
        }
        let row='',total=0,space=width(' '),maxLen=len/size;
        while(row.length<350) {
          const word=words[index%words.length];
          const target=total+(row?space:0)+width(word);
          if(row&&target>maxLen)break;
          row+=(row?' ':'')+word;total=target;index++;
        }
        font(g,size);g.textBaseline='alphabetic';g.fillStyle=color;
        protect(g,()=>{
          const factor=Math.min(len/Math.max(total*size,.1),1.29);
          g.translate(x,y);g.scale((1-stretch)+stretch*factor,1);
          g.fillText(row,0,0,len/((1-stretch)+stretch*factor));
        })
      }
    }
    function doWrap(g,t){
      rule(g,0,0,W,H,'#bfc0c1');
      const plate=plates(src),flow=textFlow(g);
      const k=.48+.6*t;
      for(let col=0;col<cols;col++){
        const o=F*col;
        const parts=col?[[0,.086,.265],[.086,.36,.444],[.36,.81,.584],[.81,1,.239]]
                       :[[0,.055,.374],[.055,.245,.227],[.245,.49,.409],[.49,.875,.59],[.875,1,.225]];
        const lh=clamp(17.75*(F/716)**.36*(1.23-.32*t),13.5,23),fs=lh*.897;
        const nLines=Math.floor(H/lh),lineH=H/nLines;
        for(let j=0;j<parts.length;j++){
          const [y0,y1,coef]=parts[j],
                y=Math.round(y0*nLines),end=Math.round(y1*nLines),
                margin=F*(.117+(coef-.117)*k),left=o+margin,blockW=F-margin;
          rule(g,left,y*lineH,blockW,(end-y)*lineH+.44,'#fbfbfa');
          const yy=y*lineH,hh=(end-y)*lineH,pad=Math.min(F*.036,hh*.09);
          const im=photo(3*col+j);
          const useLetter=words.length&&((col===0&&j===1)||(col===1&&j===1));
          if(useLetter) {
            typeFit(g,pick(col+4),o+margin*.19,yy+pad,margin*.76,hh-2*pad,'#272829',0,500)
          } else {
            protect(g,()=>{
              g.globalAlpha=.92;
              const f=col===0&&j===3;
              if(f){g.translate(o+margin*.54,yy+hh*.49);g.rotate(-.12*t);
                imageCrop(g,plate,im,-margin*.43,-hh*.45,margin*.86,hh*.9,false)}
              else imageCrop(g,plate,im,o+pad,yy+pad,margin-2*pad,hh-2*pad,j===0);
            });
          }
          for(let l=y;l<end;l++){
            const inset=clamp(.011*F,5,14);
            flow(left+inset,l*lineH+lineH*.799,blockW-2*inset,fs,'#19191b',.85)
          }
        }
      }
    }
    function doOutline(g,t){
      rule(g,0,0,W,H,'#fafaf8');
      const pipe=plates(src),plateTarget=spread?F:W*.82;
      protect(g,()=>{
        g.globalAlpha=.095+t*.084;g.drawImage(pipe,W*.015,H*.017,W*.97,H*.961);
        g.globalAlpha=.17+t*.15;g.translate(.49*W,H*.47);g.rotate(-.729);
        rule(g,-.65*W,-.090*H,1.3*W,(.056+.084*t)*H,'#2c2c2e');
      });
      if(words.length){
        protect(g,()=>{g.translate(W*.775,H*.235);g.rotate(.55+t*.23);typeFit(g,pick(6),-F*.24,-H*.32,F*.48,H*.65,'rgba(20,20,24,.21)')});
        protect(g,()=>{g.translate(W*.755,H*.22);g.rotate(.66+t*.53);typeFit(g,pick(2),-F*.56,-H*.09,F*1.12,H*.18,'rgba(20,20,24,.24)')});
      }
      const n=12+Math.floor(t*15),z=H*.96/n;
      for(let j=0;j<n;j++){
        let u=j/n,y=H*.02+z*j,
            x=plateTarget*(.04+.71*Math.abs(.46-u)),bw=plateTarget*(.84-.35*Math.sin(2.8*u)+.09*t);
        if(j>n*.63)x+=plateTarget*(j-n*.63)*.062;
        let strength=.12+(.16+.37*t)*(.5-.5*Math.cos(u*Math.PI*2));
        rule(g,x,y,bw,z*.958,'rgba(25,24,28,'+strength+')');
        if(words.length){
          const v=words.length,unit=words[(j*2+1)%v]+' '+words[(j*2+2)%v]+' '+words[(j*2+3)%v];
          typeFit(g,unit,x+2,y+.1*z,bw-4,z*.74,'rgba(255,255,255,.85)',.5+.58*t)
        }else imageCrop(g,pipe,photo(j),x,y,bw,z*.9,true);
      }
      const L=spread?F*1.018:W*.404,T=H*(.072-.05*t),R=F*(spread?.916:.59),B=H-2*T;
      if(words.length){
        const layer=create(w,h),c=layer.getContext('2d');c.scale(w/W,h/H);
        const f=textFlow(c,3),lineH=6.2+3.9*(1-t);
        for(let j=0;j<Math.ceil(H/lineH);j++)f(L-6,lineH*(j+.83),R+12,lineH*.91,'#141418',1);
        c.globalCompositeOperation='destination-in';
        // Mask the full line field, including interiors of letters and counters.
        typeFit(c,pair[1],L,T,R,B,'black',0,500);
        // Retained by the motion plan for as long as this template is active.
        g.drawImage(layer,0,0,W,H);
        typeFit(g,pair[0],F*.066,H*.026,F*(spread?1.24:.86),H*.945,'#19191b',.88+2.35*t);
        protect(g,()=>{
          g.translate(W*.026,H*.69);g.rotate(-Math.PI/2);
          const f=textFlow(g);
          for(let n=0;n<4;n++){
            rule(g,0,n*11,H*.673,10.35,'#171718');
            f(2,n*11+8.18,H*.667,8.65,'#fcfcfb');
          }
        });
      }else{
        protect(g,()=>{
          g.beginPath();g.ellipse(L+R/2,T+B/2,.48*R,.46*B,0,0,Math.PI*2);g.clip();g.drawImage(pipe,L,T,R,B);
        });
        g.beginPath();g.moveTo(W*.02,H*.78);g.lineTo(W*.53,H*.04);g.lineTo(W*.69,H*.83);g.closePath();
        g.lineWidth=2.4;g.strokeStyle='#222';g.stroke();
      }
    }
    function doSpecimen(g,t){
      rule(g,0,0,W,H,'#f7f7ef');
      const plate=plates(src);
      protect(g,()=>{
        g.globalAlpha=.072+.18*t;g.translate(W,0);g.scale(-1,1);
        g.drawImage(plate,0,0,W,H);
      });
      const flow=textFlow(g);
      let offset=0;
      for(let col=0;col<cols;col++){
        const x=col*F,left=col?x+F*.049:x+F*.065,indexW=F*(.14+t*.102);
        const head=F*.878-indexW-left+x,fy=H*.069;
        if(words.length){
          protect(g,()=>{
            clip(g,left,fy,head,H*.62);
            let j=0;
            const linesCount=5+Math.floor(5*t),a=H*.61/linesCount;
            for(let i=0;i<linesCount;i++){
              const k=offset+j,actual=words[k%words.length];
              let line=actual;
              j++;
              while(line.length<10&&j<100){line+=' '+words[(offset+j)%words.length];j++}
              typeFit(g,line,left,fy+a*i,head*.985,a*(.87+.117*t),i===3&&!col?'#86867d':'#171818')
            }
            offset+=j;
          });
          const nr=digits.length>=4?(col?digits.slice(-2):digits.slice(0,2)):digits;
          typeFit(g,nr,x+F*.006,H*(.80-.13*t),F*.987,H*(.222+.19*t),'rgba(16,16,15,.93)');
        }else {
          imageCrop(g,plate,photo(col+3),left,fy,head*.985,H*.613,true);
          imageCrop(g,plate,photo(col+1),x,H*.696,F,H*.31,true);
        }
        const indexX=F+x-indexW-F*.031;
        protect(g,()=>{
          g.translate(indexX,H*.956);g.rotate(-Math.PI/2);
          const sz=clamp(indexW/22,5.1,8.6),n=Math.floor(indexW/sz)-1;
          for(let i=0;i<n;i++)flow(1,(i+.9)*sz,H*.905,sz*.86,'#151513',1);
        });
        protect(g,()=>{
          g.translate(indexX-F*.074,H*.675);g.rotate(-Math.PI/2);
          if(words.length){
            const heading=(words[(col*4+1)%words.length]+' '+words[(col*4+2)%words.length]);
            typeFit(g,heading,0,0,H*.605,F*.057,'#1b1b1a');
          }
        });
        const grey='rgba(39,39,35,.65)';
        rule(g,left,H*.045,F*.893,1,grey);rule(g,left,H*.687,F*.889,1,grey);
        rule(g,indexX-4,H*.045,1,H*.914,grey);rule(g,x+F*.964,H*.045,1,H*.916,grey);
        for(const xx of [x+F*.033,x+F*.965])for(const yy of [H*.045,H*.956]){
          rule(g,xx-7,yy,14,1,grey);rule(g,xx,yy-7,1,14,grey);
        }
      }
    }
    const modes=[[p.specimen,doSpecimen],[p.outline,doOutline],[p.wrap,doWrap]].filter(it=>it[0]>0);
    const other=p.radial||p.path||p.margin||p.press||p.sleep||p.play||p.chain;
    let strength=other ? .95 : 0;
    for(const [v,render] of modes){
      let layer=strength?create(w,h):null;
      const g=layer?(typeof typeContext==='function'?typeContext(layer.getContext('2d'),ctx.typeOptions):layer.getContext('2d')):ctx;
      protect(g,()=>{
        g.scale(w/W,h/H);g.textAlign='left';g.globalAlpha=1;g.globalCompositeOperation='source-over';
        render(g,v);
      });
      if(layer){
        protect(ctx,()=>{ctx.globalAlpha=v/(strength+v);ctx.drawImage(layer,0,0)});
        layer.width=layer.height=1;
      }
      strength+=v;
    }
    metrics.canvas.width=metrics.canvas.height=1;
  }
})();
