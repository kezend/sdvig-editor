// Four layouts sourced from the current sheet. All lettering is extracted
// from the PDF. On a scan the substitute is strips of the source, never OCR.
(() => {
  const TAU = 2*Math.PI;
  const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
  function rng(seed) {
    let n=seed>>>0;
    return ()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296};
  }
  window.collage = function(ctx,src,lines,images,p,seed){
    if(!(p.chain||p.play||p.sleep||p.hand))return;
    const w=src.width,h=src.height,U=Math.min(w,h)/1000,W=w/U,H=h/U,wide=W/H>=1.07;
    const ink='#181718',ons='Onest, Arial, sans-serif',ser='Georgia, "Times New Roman", serif';
    const frames=images.filter(i=>i.w>.025&&i.h>.025).slice().sort((a,b)=>b.w*b.h-a.w*a.h);
    if(!frames.length)frames.push({x:0,y:0,w:1,h:1});
    const list=lines.filter(l=>l.text&&l.text.trim()&&l.w>.001&&l.h>.001).map(l=>({...l,text:l.text.replace(/\s+/g,' ').trim()}));
    const nums=list.filter(l=>l.y>.87&&/^[0-9]+$/.test(l.text));
    const text=list.filter(l=>!nums.includes(l)&&l.w*W>l.h*H*.85);
    const sorted=text.filter(l=>l.text.length>1).sort((a,b)=>b.h-a.h);
    const median=sorted[sorted.length>>1]?.h||.01;
    const main=sorted.find(l=>l.h>median*1.35&&!/^\d+$/.test(l.text));
    // Keep the most prominent title together even when PDF runs from
    // opposite columns are interwoven in the content stream.
    const headlines=main?sorted.filter(l=>l.h>=main.h*.72&&!/^\d+$/.test(l.text)&&
      (main.h>.115||Math.abs(l.x-main.x)<.118)).slice(0,6)
      .sort((a,b)=>Math.abs(a.y-b.y)<.012?a.x-b.x:a.y-b.y):[];
    const reading=text.filter(l=>!/^\d+$/.test(l.text)).sort((a,b)=>a.x-b.x);
    const cols=[];
    for(const l of reading){
      const g=cols[cols.length-1];
      if(!g||l.x-g.x>.074)cols.push({x:l.x,items:[l]});else g.items.push(l);
    }
    const run=cols.flatMap(g=>g.items.sort((a,b)=>a.y-b.y)).filter(l=>!headlines.includes(l))
      .map(l=>l.text).join(' ').replace(/- (\p{Ll})/gu,'$1');
    const first=run.split(' ').slice(0,5);
    while(first.length>1&&first.at(-1).length<=2)first.pop();
    const title=headlines.map(l=>l.text).join(' ')||first.join(' ')||list[0]?.text||'';
    const titleWords=title.trim().split(/\s+/).filter(Boolean);
    const body=(headlines.length ? run : run.slice(title.length).trim())||run||title;
    const words=body.split(' ').filter(Boolean);
    const mark=[];
    const saved=f=>{ctx.save();try{f()}finally{ctx.restore()}};
    const font=(n,face=ons)=>{ctx.font=n+'px '+face};
    // Measure at the design size. Horizontal compression is deliberate.
    function label(s,x,y,size,width,face=ons,align='left',stretch=false,track=false){
      if(!s||!(width>0))return;
      font(size,face);
      const L=ctx.measureText(s).width;
      if(!(L>0))return;
      const wd=stretch?width:Math.min(L,width);
      const left=x-(align==='center'?wd/2:align==='right'?wd:0);
      saved(()=>{ctx.translate(left,y);ctx.scale(wd/L,1);ctx.fillText(s,0,0)});
      if(track)mark.push({x:left/W,y:(y-size*.79)/H,w:wd/W,h:size*.95/H});
    }
    function wrap(tokens,width,size,face,limit){
      font(size,face);
      let rows=[],s='',n=0;
      for(const word of tokens){
        const next=s?s+' '+word:word;
        if(s&&ctx.measureText(next).width>width){
          rows.push(s);s='';if(rows.length>=limit)break;
        }
        s=s?s+' '+word:word;n++;
      }
      if(s&&rows.length<limit)rows.push(s);
      return [rows,n];
    }
    function tile(box,x,y,dx,dy,mag=1,u=.5,v=.5){
      const sx=box.x*w,sy=box.y*h,sw=box.w*w,sh=box.h*h;
      const m=Math.min(sw/dx,sh/dy)/mag;
      ctx.drawImage(src,sx+(sw-m*dx)*u,sy+(sh-m*dy)*v,m*dx,m*dy,x,y,dx,dy);
    }
    function strips(x,y,dx,dy,n,step=.86){
      // Equal-height raster fragments retain letterforms and textures on scans.
      for(let i=0;i<n;i++){
        const row=dy*i/n,off=.04+.91*(i/n);
        ctx.drawImage(src,w*.052,h*off,w*.89,h*.91/n,x,y+row,dx,dy/n*step);
      }
    }
    function chain(t){
      const rand=rng(seed+719);
      const bodyTop=H*.055;
      if(titleWords.length){
        let headline=titleWords.slice(0,6);
        const n=Math.min(3,Math.ceil(headline.length/2));
        for(let i=0;i<n;i++){
          let piece=headline.slice(Math.floor(headline.length*i/n),Math.floor(headline.length*(i+1)/n)).join(' ').toUpperCase();
          label(piece,W*(.96-(n-1-i)*.176),bodyTop,16,.16*W,ons,'right',false,true);
        }
        let [rows,count]=wrap(words,W*.225,11.5,ons,3);
        rows.forEach((s,i)=>label(s,W*.043,bodyTop+12.5*i,11.5,W*.226,ons,'left',false,true));
        let [more]=wrap(words.slice(count),W*.186,10.5,ons,4);
        more.forEach((s,i)=>label(s,W*.043,H*.82+11.5*i,10.5,W*.19,ons,'left',false,true));
      }else strips(W*.043,H*.035,W*.205,40,3);
      nums.forEach((o,i)=>label(o.text,i?W*.96:W*.04,H*.507,16,W*.08,ons,i?'right':'left'));
      // Sample the frame perimeter at equal arc length, so tiles overlap
      // continuously along the corners and along the two indented sides.
      const count=15+Math.round(t*13),pts=[],lengths=[0];
      const cx=.52*W,cy=.506*H,rx=Math.min(W*(wide?.221:.305),H*.37),ry=Math.min(.339*H,.49*W);
      const skew=(rand()-.5)*.15;
      for(let j=0;j<=320;j++){
        let a=TAU*j/320,cs=Math.cos(a),sn=Math.sin(a);
        let k=1-t*.68*Math.exp(-sn*sn*6)+t*.18*Math.pow(Math.abs(sn),1.3);
        const X=cx+rx*(Math.sign(cs)*Math.abs(cs)**(.85-t*.19)*k+skew*sn);
        const Y=cy+ry*Math.sign(sn)*Math.abs(sn)**(.91-t*.12);
        if(j)lengths.push(lengths[j-1]+Math.hypot(X-pts[j-1][0],Y-pts[j-1][1]));
        pts.push([X,Y]);
      }
      const total=lengths.at(-1),pitch=total/count;
      let j=0;
      for(let i=0;i<count;i++){
        const target=i*pitch;
        while(j<319&&lengths[j+1]<=target)j++;
        const f=(target-lengths[j])/(lengths[j+1]-lengths[j]);
        const x=pts[j][0]*(1-f)+pts[j+1][0]*f,y=pts[j][1]*(1-f)+pts[j+1][1]*f;
        const dx=pitch*(1.21+.43*rand()),dy=pitch*(1.06+.25*rand());
        const box=frames[i%Math.min(frames.length,7)];
        tile(box,x-dx/2,y-dy/2,dx,dy,1+.45*t+rand()*t,.5+.48*Math.cos(TAU*i/count),.5+.48*Math.sin(TAU*i/count));
      }
    }
    function sleep(t){
      const r=rng(seed+510);
      const cx=(wide?.251:.5)*W,bw=Math.min(W*(wide?.408:.82),H*.76),top=H*.074;
      const bh=H*(wide?.845:.533);
      label(title.toUpperCase(),cx,top*.71,12,bw*.85,ons,'center');
      if(words.length){
        // Even line lengths give the compressed column its recognisable body.
        const target=clamp(Math.round(bh/bw*(6.2+t*6.7)),10,34);
        const rows=wrap(words.slice(0,320).map(x=>x.toUpperCase()),680-96*t,42,ons,target)[0];
        const lead=Math.min(bh/rows.length,bh/target*1.45);
        const y=top+(bh-rows.length*lead)*.5;
        const lens=rows.map(s=>ctx.measureText(s).width);
        const max=Math.max(...lens);
        rows.forEach((s,i)=>{
          const width=bw*lens[i]/(max||1);
          label(s,cx,y+(i+.86)*lead,lead*(1.12+.115*t),width,ons,'center',true,true);
        });
      }else strips(cx-bw*.5,top,bw,bh,13+Math.round(15*t));
      const X=wide?.756*W:.5*W,Y=wide?.496*H:.794*H;
      const radius=Math.min(W*(wide?.198:.385),H*(wide?.32:.147)),arms=10+2*Math.round(6*t);
      saved(()=>{
        ctx.strokeStyle=ink;ctx.lineWidth=1.93+t*1.16;
        ctx.translate(X,Y);
        const R=radius*(.079+.035*(1-t));
        for(let i=0;i<arms;i++){
          const dir=i*TAU/arms;
          const len=radius*(.23+.74*Math.pow(Math.abs(Math.cos(dir)),t*3.2+1))*(.9+r()*.21);
          const a=Math.sin(Math.PI/arms)*R*.8;
          const b=a*(1+.38*r());
          saved(()=>{
            ctx.rotate(dir);
            ctx.beginPath();ctx.moveTo(-a,-R);ctx.lineTo(-b,-len);ctx.lineTo(b,-len);ctx.lineTo(a,-R);
            ctx.arc(0,0,R,-Math.PI/2+Math.asin(a/R),-Math.PI/2+TAU/arms-Math.asin(a/R));
            ctx.stroke();
          });
        }
      });
      if(wide)label(words.slice(-3).join(' ').toUpperCase(),X,H*.051,11.8,W*.32,ons,'center');
      nums.forEach((o,i)=>saved(()=>{
        ctx.translate(W*(i?.97:.03),H*.5);ctx.rotate(i?Math.PI/2:-Math.PI/2);
        label(o.text,0,0,14,100,ons,'center');
        ctx.fillRect(-50,-5,30,1.3);ctx.fillRect(20,-5,30,1.3)
      }));
    }
    function play(t){
      const rand=rng(seed+359);
      const red=clamp((t-.50)*4,0,1);
      const col='rgb('+Math.round(26+red*198)+','+Math.round(20+red*28)+','+Math.round(19+red*21)+')';
      const pw=wide?W*.50:W,ph=wide?H:H*.6;
      const bw=pw*(.745+.153*t),cx=pw*.506;
      const picW=pw*(.33+.171*t),picH=ph*(.31+.117*t);
      const picY=ph*(.424-.098*t);
      saved(()=>{ctx.filter='grayscale(100%)';tile(frames[0],cx-picW/2,picY,picW,picH,1.04+.5*t,.32+rand()*.34,.43)});
      ctx.fillStyle=col;
      if(titleWords.length){
        const chunks=titleWords.slice(0,7),rows=[];
        for(let i=0;i<chunks.length;i++){
          let s=chunks[i];
          if(s.length<=4&&i<chunks.length-1&&(rows.length>0||s.length<4))s+=' '+chunks[++i];
          rows.push(s);
        }
        if(rows.length===1&&rows[0].includes(' '))rows.splice(0,1,...rows[0].split(' '));
        const lead=ph*(.29+.192*t)/rows.length;
        rows.forEach((s,i)=>{
          const size=Math.min(lead*(1.04+.13*t),pw*.366);
          const y=ph*.028+lead*(i+.914);
          font(size,ser);
          const length=ctx.measureText(s).width,width=Math.min(bw,Math.max(length,bw*.46));
          if(i===rows.length-2&&rows.length>=3&&s.includes(' ')){
            const gap=s.indexOf(' ');
            label(s.slice(0,gap),cx-bw/2,y,size,bw*.34,ser,'left',false,true);
            label(s.slice(gap+1),cx+bw/2,y,size,bw*.57,ser,'right',false,true);
          }else label(s,cx,y,size,width,ser,'center',true,true);
        });
      }else strips(pw*.067,.045*ph,bw,.41*ph,4,.815);
      const x=wide?.534*W:.064*W,y=wide?.059*H:.626*H;
      const textW=(wide?.416:.873)*W,textH=(wide?.575:.302)*H;
      const size=Math.min(textW*(wide?.043:.031),textH*.065);
      if(!p.protect&&words.length){
        const limit=wide&&words.length>30?Math.floor(words.length*.79):words.length;
        const [paragraph,n]=wrap(words.slice(0,limit),textW,size,ser,Math.floor(textH/(size*1.066)));
        paragraph.forEach((s,i)=>label(s,x,y+i*size*1.066,size,textW,ser,'left',false,true));
        if(wide){
          const [foot,a]=wrap(words.slice(n,n+Math.ceil((words.length-n)*.42)),pw*.67,size*.874,ser,3);
          foot.forEach((s,i)=>label(s,cx,ph*.852+i*size*.934,size*.874,pw*.67,ser,'center'));
          const [credits]=wrap(words.slice(n+a),textW*.96,size*.89,ser,5);
          credits.forEach((s,i)=>label(s,x+textW*.5,H*.77+i*size*.965,size*.89,textW*.96,ser,'center'));
        }
      }else if(!p.protect)strips(x,y,textW,textH,16);
      nums.forEach((n,i)=>label(n.text,wide?pw*(i?1.5:.5):W*(i?.90:.1),H*.962,17,80,ser,'center'));
    }
    function hand(t){
      const r=rng(seed+97);
      // When another recipe moved the text, align pen gestures to the
      // visible ink bands. A bounded analysis raster also serves scans.
      function bands(){
        const tmp=document.createElement('canvas');
        const d=720/Math.max(w,h),tw=tmp.width=Math.max(1,Math.round(w*d)),th=tmp.height=Math.max(1,Math.round(h*d));
        const g=tmp.getContext('2d',{willReadFrequently:true});
        g.drawImage(ctx.canvas,0,0,tw,th);
        const pix=g.getImageData(0,0,tw,th).data,result=[];
        tmp.width=tmp.height=1;
        for(let a=0;a<(wide?2:1);a++){
          const lo=Math.floor(a*tw*.5)+1,hi=wide?Math.floor((a+1)*tw*.5):tw;
          let left=hi,right=lo,top=-1;
          for(let y=0;y<=th;y++){
            let l=hi,r=lo,n=0;
            for(let i=lo;y<th&&i<hi;i++){
              const k=(y*tw+i)*4;
              if(Math.abs(pix[k+1]-pix[k-3])>68){l=Math.min(l,i);r=i;n++}
            }
            if(n>6){
              if(top<0)top=y;
              left=Math.min(left,l);right=Math.max(right,r);
            }else if(top>=0){
              if(y-top>=3&&y-top<th*.195&&right-left>tw*.084)result.push({x:left/tw,y:top/th,w:(right-left)/tw,h:(y-top)/th});
              top=-1;left=hi;right=lo;
            }
          }
        }
        return result;
      }
      let candidates=mark.length?mark:text;
      if(!mark.length&&(!text.length||p.radial||p.path||p.press||p.margin||p.specimen||p.wrap||p.outline)){
        const found=bands();if(found.length)candidates=found;
      }
      const inkLines=candidates.filter(l=>l.w>.075&&l.h<.32).sort((a,b)=>b.h-a.h||b.w-a.w);
      const rows=inkLines.length?inkLines:Array.from({length:9},(_,i)=>({x:.08+.21*r(),y:.043+i*.10,w:.24+.34*r(),h:.043}));
      ctx.globalCompositeOperation='difference';
      ctx.lineCap=ctx.lineJoin='round';
      ctx.fillStyle=ctx.strokeStyle='#fffdf6';
      let progress=1;
      function pen(fn,steps,weight,rough){
        const fraction=clamp(progress,0,1);
        if(!fraction)return;
        steps=Math.max(2,Math.round(steps*fraction));
        const original=fn;
        fn=u=>original(u*fraction);
        // A single filled outline keeps the joins smooth in difference mode.
        const jitter=rng(seed+177+Math.round(weight*2));
        const left=[],right=[],kick=jitter()*7+1;
        const pts=Array.from({length:steps+1},(_,i)=>{
          const q=fn(i/steps);
          return [q[0]+rough*(jitter()-.5),q[1]+rough*(jitter()-.5)]
        });
        for(let i=0;i<=steps;i++){
          const u=i/steps,[x,y]=pts[i],a=pts[Math.max(0,i-1)],b=pts[Math.min(steps,i+1)];
          const width=weight*(.21+.69*Math.sin(.24+u*2.69)+.12*Math.sin(u*37+kick)+.22*jitter());
          const off=width*.58/(Math.hypot(b[0]-a[0],b[1]-a[1])||1);
          const dx=(b[1]-a[1])*off,dy=(a[0]-b[0])*off;
          left.push([x-dx,y-dy]);right.push([x+dx,y+dy]);
        }
        ctx.beginPath();for(const [x,y] of [...left,...right.reverse()])ctx.lineTo(x,y);ctx.closePath();ctx.fill();
      }
      const n=Math.min(rows.length,Math.ceil(9*t));
      for(let i=0;i<n;i++){
        const r=rng(seed+97+761*i);
        progress=9*t-i;
        const l=rows[i],ox=r()*23-4,oy=r()*12-6;
        const pos=(l.y+l.h*.965)*H,thick=clamp(l.h*H*.068,1.95,5.3);
        const length=l.w*W+ox+6;
        pen(u=>[l.x*W-ox+length*u,pos+u*oy+Math.sin(u*7)*2.6+Math.sin(u*11)*1.3],Math.ceil(length/8),thick*(.8+.51*t),.95)
      }
      for(let k=0;k<Math.ceil(3*t);k++){
        const r=rng(seed+3921+k*73);
        progress=3*t-k;
        const l=rows[Math.floor(r()*Math.min(rows.length,12))];
        const a=(l.x+.54*l.w)*W,b=clamp((l.y+l.h)*H+16,30,H-35);
        const d=(a<W*.52?1:-1)*(.17+.16*r())*W,dy=(b<H*.61?1:-1)*(.053+.115*r())*H;
        const slope=Math.atan2(dy,d);
        const runs=2.8+2.7*r();
        pen(u=>{
          const q=u*TAU*runs,arc=Math.sin(u*Math.PI);
          return [a+u*d+arc*(22*Math.sin(q)+10*Math.cos(1.64*q)),b+u*dy+arc*(16*Math.sin(q*.91)+21*Math.cos(q))];
        },190,1.54+t,1.05);
        progress=(progress-.95)*20;
        for(let s of [-1,1])pen(u=>[a+d-u*19*Math.cos(slope+s*.39),b+dy-u*19*Math.sin(slope+s*.39)],6,1.19+t,.65);
      }
      const line=rows[0];
      const cx=clamp((line.x+line.w*.68)*W,W*.139,W*.852),cy=clamp(line.y*H-27,92,H-65);
      const sz=30+t*28;
      progress=(t-.12)*2.8;
      // Abstract marginal flourish. No additional words or glyphs.
      pen(u=>{
        const q=u*TAU*6.3,stroke=sz*(.11+.42*(.5+.5*Math.cos(q*.37)));
        return [cx+(u-.5)*sz*4.35+stroke*(Math.sin(q)+.37*Math.cos(2*q)),cy-u*17+stroke*(Math.cos(q*1.04)-Math.sin(q)*.95)];
      },230,1.95+t,.85);
      progress=(t-.42)*6;
      pen(u=>[cx+(u-.45)*sz*4.85,cy+sz*.23+Math.sin(u*6.2)*4-u*sz*.38],50,1.35+t,1);
    }
    saved(()=>{
      ctx.scale(U,U);ctx.fillStyle=ink;ctx.textAlign='left';ctx.textBaseline='alphabetic';
      const mixes=!!(p.radial||p.path||p.press||p.margin);
      if(p.chain||p.sleep||p.play){
        if(!mixes){ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.fillStyle=ink}
        for(const [fn,t] of [[sleep,p.sleep],[chain,p.chain],[play,p.play]])if(t)saved(()=>fn(t));
      }
      if(p.hand)saved(()=>hand(p.hand));
    });
  }
})();
