/* White-space studies. Work in short-side units, so the same phrase,
   scale, clipping and line breaks can be rendered at print resolution. */
(() => {
  const scans=new WeakMap();
  function cropBands(src) {
    if(scans.has(src))return scans.get(src);
    const w=350,h=Math.max(40,Math.min(570,Math.round(w*src.height/src.width)));
    const buf=document.createElement('canvas'); buf.width=w;buf.height=h;
    const g=buf.getContext('2d',{willReadFrequently:true});g.drawImage(src,0,0,w,h);
    const data=g.getImageData(0,0,w,h).data, rows=[];
    for(let y=0;y<h;y+=5){
      let left=w,right=-1,runs=0;
      for(let x=1;x<w;x++) {
        const pos=(y*w+x)*4;
        if(Math.abs(data[pos]-data[pos-4])>19){left=Math.min(x,left);right=x;runs++;}
      }
      if(right-left>=9&&runs>=3)rows.push({x:left/w,y:Math.max(0,y-3)/h,w:(right-left)/w,h:Math.min(7,h-y)/h});
    }
    if(!rows.length)rows.push({x:0,y:0,w:1,h:1});
    buf.width=buf.height=1;
    scans.set(src,rows);return rows;
  }
  const sans='400 64px Onest, Arial, sans-serif', serif='400 64px Georgia, serif',
    display='bold 64px "Times New Roman", Times, serif';
  const gen=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  window.editorial=function(g,src,lines=[],images=[],p={},seed=1) {
    const {radial:R=0,path:P=0,press:B=0,margin:M=0}=p;
    if(!(R||P||B||M))return;
    const sw=src.width,sh=src.height,k=Math.min(sw,sh)/800,W=sw/k,H=sh/k;
    const rng=n=>gen(Math.imul(seed+39,1103515245)^Math.imul(n,131069));
    const clean=lines.filter(o=>o.text&&o.text.trim()).slice(0,3000);
    const rank=o=>o.h*(o.text.length>3?1:.3)*(o.w*W<o.h*H*o.text.length*.15?.09:1);
    const bySize=clean.slice().sort((a,b)=>rank(b)-rank(a));
    // PDF extraction interlaces the two pages by baseline. Reconnect
    // neighbours at the same left edge before flowing words into new columns.
    const groups=[];
    for(const o of clean) {
      let found=false;
      for(let i=groups.length-1;i>=0&&i>=groups.length-36;i--){
        const group=groups[i],prev=group[group.length-1];
        if(Math.abs(o.x-group[0].x)<.012 && o.y-prev.y>0 &&
           o.y-prev.y<Math.max(prev.h,o.h)*2.8 && o.h<prev.h*1.8 && o.h>.58*prev.h){
          group.push(o);found=true;break;
        }
      }
      if(!found)groups.push([o]);
    }
    const order=o=>(W>H&&o.x>.49?5:0)+o.y+Math.floor(o.x*6)*.022;
    const reading=groups.sort((a,b)=>order(a[0])-order(b[0])).flat();
    const all=reading.map(o=>o.text.trim()).join(' ').replace(/- (\p{Ll})/gu,'$1').replace(/\s+/g,' ');
    const words=all.split(' ').filter(Boolean),count=words.length;
    const numbers=all.match(/[\d]+(?:[.,]\d+)*/g)||[];
    const photos=images.filter(a=>a.w>.033&&a.h>.034).sort((a,b)=>b.w*b.h-a.w*a.h);
    const bands=count?null:cropBands(src);
    let cursor=0, locator=0;
    const word=i=>count?words[(i%count+count)%count]:'';
    const rowText=i=>clean.length?clean[i%clean.length].text.trim():'';
    const next=(n=1)=>Array.from({length:n},()=>word(cursor++)).join(' ');
    const widths=new Map();
    function width(s,face=sans){
      const id=face+s;
      if(!widths.has(id)){g.font=face;widths.set(id,g.measureText(s).width/64);}
      return widths.get(id);
    }
    function paintCrop(o,x,y,w,h) {
      g.drawImage(src,o.x*sw,o.y*sh,o.w*sw,o.h*sh,x,y,w,h);
    }
    function line(s,x,y,z,face=sans,limit=Infinity,align='left',force=false) {
      if(z<=0||limit<=0)return;
      if(!count){
        const a=bands[locator++%bands.length];
        const len=Math.min(limit,z*(3+(locator*23%10)));
        paintCrop(a,x-(align==='right'?len:align==='center'?len*.5:0),y-z*.76,len,z*.77);
        return;
      }
      if(!s)return;
      const natural=Math.max(.001,width(s,face)*z);
      const extent=force?limit:Math.min(natural,limit);
      g.save();
      g.translate(x-(align==='right'?extent:align==='center'?extent*.5:0),y);
      g.scale((z/64)*(extent/natural),z/64);
      g.font=face;g.fillText(s,0,0);g.restore();
    }
    // Ordinary stacks consume real words in source order. Do not rebuild a
    // long paragraph by looping a single short caption over and over.
    function stack(x,y,w,h,size,lead=1.22,face=sans,align='left',rag=.99,cap=Infinity){
      const rows=Math.min(cap,Math.floor(h/(lead*size)),180);
      const origin=cursor;
      let total=0;
      for(let i=0;i<rows;i++) {
        if(count&&cursor-origin>=count)break;
        const target=w*(1-(1-rag)*((i*71+13)%97)/97);
        let s='',n=0;
        while(count&&n<48&&cursor-origin<count){
          const o=word(cursor),a=s?s+' '+o:o;
          if(n&&width(a,face)*size>target)break;
          s=a;cursor++;n++;
        }
        line(s,x,y+size*(.8+i*lead),size,face,w,align);
        total++;
      }
      return total*lead*size;
    }
    function place(x,y,a,f){
      g.save();g.translate(x,y);g.rotate(a);
      try{f();}finally{g.restore();}
    }
    function region(x,y,w,h,f) {
      if(w<1||h<1)return;
      g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.translate(x,y);
      try{f(w,h);}finally{g.restore();}
    }
    function imageTile(j,x,y,w,h,zoom=1) {
      const a=photos.length?photos[j%photos.length]:{x:0,y:0,w:1,h:1};
      const scale=Math.min(a.w*sw/w,a.h*sh/h)*zoom;
      const dw=scale*w/sw,dh=scale*h/sh;
      const q=rng(j+79);
      const sx=a.x+(.19+.62*q())*(a.w-dw);
      const sy=a.y+(.19+.62*q())*(a.h-dh);
      paintCrop({x:sx,y:sy,w:dw,h:dh},x,y,w,h);
    }
    function rosette(w,h){
      const u=Math.min(w,h),r=rng(11);
      const cx=w*(.445+(r()-.5)*.096*R),cy=h*(.47+(r()-.5)*.14*R);
      const n=Math.round(12+25*R), first=-Math.PI*.92+.11*r();
      cursor=Math.floor(count*r()*.2);
      // Equal angular stations meet a rectangular perimeter. Each fragment
      // reads along a radius, with an irregular unprinted area in between.
      for(let i=0;i<n;i++){
        const a=first+2*Math.PI*(i+r()*.22)/n,dx=Math.cos(a),dy=Math.sin(a);
        const outer=Math.min((dx>0?w-cx:-cx)/dx,(dy>0?h-cy:-cy)/dy);
        const near=(.14+.12*r()+.04*R)*u;
        const far=outer-(.063+.044*r())*u;
        const depth=far-near;
        if(depth<u*.065)continue;
        const size=u*(.0133+.004*r()+R*.003+(i%7===0?.007:0));
        const thick=Math.min((2*Math.PI*near/n)*1.26,u*(.055+r()*.115));
        const rows=Math.max(1,Math.floor(thick/(size*1.03)));
        const up=dx<0, delta=(r()-.5)*R*.068;
        place(cx,cy,a+(up?Math.PI:0)+delta,()=>{
          const start=up?-far:far;
          stack(start,-rows*size*.5,depth,rows*size*1.06,size,1.02,sans,up?'left':'right',.61,rows);
        });
      }
      // One tiny counterweight inside the unprinted centre.
      place(cx+.012*u,cy-.023*u,(r()-.6)*1.6*R,()=>{
        const z=u*.0107;
        stack(-u*.084,-u*.055,u*.172,u*.15,z,1.005,sans,'left',.98,12);
      });
    }
    function itinerary(w,h){
      const u=Math.min(w,h),r=rng(12);
      const points=[[.08,.105],[.53,.086],[.46,.325],[.115,.405],[.21,.67],[.66,.54],[.59,.827]];
      const z=u*(.0155+.006*P), size=z*(2.7+P*1.57);
      const shift=Math.floor(r()*Math.max(1,numbers.length));
      // Side labels are the same size as the steps, rotated as a block.
      cursor=Math.floor(count*.52);
      place(w*.035,h*.71,-Math.PI/2,()=>stack(0,0,h*.245,z*3.3,z,1.04,sans,'left',.77,3));
      place(w*.95,h*.183,Math.PI/2,()=>stack(0,0,h*.241,z*2.2,z,1.04,sans,'left',.75,2));
      cursor=0;
      for(let i=0;i<points.length;i++){
        const x=w*(points[i][0]+(r()-.5)*P*.065), y=h*(points[i][1]+(r()-.5)*P*.051);
        const label=numbers.length?numbers[(i+shift)%numbers.length]:next();
        const markerW=Math.min(.122*w,Math.max(.64,width(label)*.95)*size);
        line(label,x,y+size*.78,size,sans,markerW);
        const col=Math.min(w*.252,w*.95-x-markerW);
        const top=y+z*.12, left=x+markerW+z*.22;
        stack(left,top,col,Math.min(.128*h,h*.96-top),z,1.05,sans,'left',.8,3+Math.round(P*2));
        if(i===6)break;
        const q=points[i+1],tx=q[0]*w,ty=q[1]*h;
        const ax=x+(tx>x?markerW+col*.84:markerW*.5),ay=y+(ty>y?.125*h:.05*h);
        const vx=tx-ax,vy=ty-ay, dist=Math.hypot(vx,vy);
        if(dist<.06*u)continue;
        if(i===2||i===4){
          // A stepped diagonal is assembled from individual source glyphs.
          const phrase=next(2),chars=Array.from(phrase),k=Math.min(chars.length||12,Math.max(2,Math.floor(dist/z*1.12)));
          for(let j=0;j<k;j++){
            let t=(j+.45)/k;if(vx<0)t=1-t;
            const yStep=vy*(t*(1-P*.68)+P*.68*Math.round(t*9)/9);
            line(chars[j]||'',ax+vx*t,ay+yStep,z,sans,z);
          }
        }else{
          const reverse=vx<0;
          const a=Math.atan2(vy,vx)+(reverse?Math.PI:0);
          place(ax+vx*.52,ay+vy*.55,a,()=>{
            const pos=-dist*.39;
            stack(pos,-z,dist*.78,z*2.3,z*.88,1.05,sans,'left',.86,2);
          });
        }
      }
    }
    function specimens(w,h){
      const u=Math.min(w,h),m=.057*w,gw=(w-2*m)*.5,gh=(h-.19*h)*.5;
      const glyphs=Array.from(all.replace(/[^\p{L}\p{N}]/gu,''));
      cursor=Math.floor(count*.57);
      for(let i=0;i<4;i++){
        const x=m+(i%2)*gw,y=.095*h+Math.floor(i/2)*gh;
        const inset=.03*u;
        g.lineWidth=Math.max(.37,.00108*u);g.strokeRect(x,y,gw,gh);
        const tw=gw-inset*2,th=gh-inset*2;
        const z=.018*u;
        line(rowText(i*7+1),x+inset,y+inset+z,z,serif,tw);
        if(photos.length||!count){
          imageTile(i,x+inset,y+inset+z*2.1,tw,th*.72,.97-(i>=photos.length?.53:0)*B);
        }else{
          const s=glyphs.length?glyphs[(i*13+seed%19)%glyphs.length]:rowText(i);
          const cap=Math.min(th*.8,tw*1.12);
          line(s,x+gw*.5,y+gh*.48+.33*cap,cap,i%2?display:sans,tw,'center');
        }
        stack(x+inset,y+gh-inset-z*3.65,tw,z*3.65,z,1.08,serif,'left',.87,3);
      }
    }
    function noteImage(w,h) {
      const u=Math.min(w,h),x=.093*w,y=.088*h;
      const bw=w*(.58-.25*M),bh=Math.min(.31*h,bw*(.70+.27*M));
      imageTile(0,x,y,bw,bh,1-.47*M);
      cursor=Math.floor(count*.18);
      stack(x,y+bh+.012*u,bw,.14*h,.014*u,1.14,sans,'left',.68,3);
    }
    function annotations(w,h){
      const r=rng(34),z=Math.min(.0123*H,.074*w);
      cursor=Math.floor(.34*count);
      let y=.083*h;
      for(let i=0;i<8&&y<.89*h;i++){
        const dy=stack(.03*w,y,.88*w,h*.935-y,z,1.08,sans,'left',.76,2+Math.floor(r()*7));
        y+=dy+.013*h+M*h*(i%2?.103:.034)*(.6+.57*r());
      }
    }
    function textPage(w,h){
      const u=Math.min(w,h),r=rng(21), pad=Math.min(.086*w,.054*h);
      const content=w-pad*2;
      const columns=B?(w/h>.65?3:2):1;
      const gap=.036*w,col=(content-(columns-1)*gap)/columns;
      const z=Math.min(col*(B?.06:.037),h*(B?.015:.022));
      cursor=0;
      if(!B){
        const title=bySize[0]?.text||'';
        line(title,pad,pad+z*1.13,z*1.24,serif,content);
      }
      for(let i=0;i<columns;i++){
        const x=pad+i*(gap+col);
        cursor=Math.floor(i*count/columns);
        const start=cursor;
        let y=B?h*.086:pad+z*3.53;
        for(let j=0;j<7&&y<h*.92;j++){
          const nextBlock=4+Math.floor((B?17:10)*r());
          const dy=stack(x,y,col,h*.93-y,z,B?1.08:1.205,serif,'left',.991,nextBlock);
          if(!dy)break;
          y+=dy+z*(.8+r()*(B?.73:1.54));
          if(count&&cursor-start>=count)break;
        }
      }
      if(B){
        // Four to six tightly set lines deliberately cross the index.
        const chosen=new Set(bySize.slice(0,9));
        const large=reading.filter(a=>chosen.has(a)).flatMap(a=>a.text.split(/\s+/)).filter(a=>a.length);
        const n=Math.round(4+2*B), size=Math.min(h*(.12+B*.065),w*(.23+.11*B));
        const step=size*(.93-.34*B),top=(h-(n-1)*step-size*.72)*(.29+r()*.22);
        let j=0;
        for(let i=0;i<n;i++){
          let s=large.length?large[j++%large.length]:word(i);
          if(large.length&&s.length<4)s+=' '+large[j++%large.length];
          const widthRatio=i%3===1?.85:1;
          const ww=(content+pad*(.56+1.22*B))*widthRatio;
          const x=(i%3===1?w-ww-pad*.45:(w-ww)*.5);
          line(s.toUpperCase(),x,top+i*step+.73*size,size,display,ww,'left',true);
        }
      }
    }
    g.save();
    try{
      g.scale(k,k); g.globalCompositeOperation='source-over';g.globalAlpha=1;
      g.fillStyle='white';g.fillRect(0,0,W,H);g.fillStyle='black';g.strokeStyle='black';
      g.textBaseline='alphabetic';g.textAlign='left';
      function both(w,h){
        if(R&&P){
          if(w>=h){region(0,0,.50*w,h,rosette);region(.50*w,0,.50*w,h,itinerary);}
          else{region(0,0,w,.50*h,rosette);region(0,.50*h,w,.50*h,itinerary);}
        }else if(R)rosette(w,h);
        else if(P)itinerary(w,h);
      }
      if(B||M){
        const spine=W*(B?.48:.49-.084*M),notes=M?W*(.115+.033*M):0;
        if(M)region(spine,0,notes,H,annotations);
        const gap=B?0:M*W*.041;
        region(spine+notes+gap,0,W-spine-notes-gap,H,textPage);
        const split=(R||P)?(B?.46:.24):1;
        region(0,0,spine,H*split,B?specimens:noteImage);
        if(R||P)region(0,H*split,spine,H*(1-split),both);
      }else both(W,H);
    } finally {g.restore();}
  };
})();
