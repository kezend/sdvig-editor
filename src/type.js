/* Source-only typography. All layout calculations use dimensions of the input
   canvas. Measuring a single analysis raster keeps cuts stable across scales. */
(() => {
  const cache = new WeakMap();
  const make = (w,h) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  };
  const clamp = (v,m,M) => Math.max(m,Math.min(M,v));
  const rng = n => () => {
    n = (Math.imul(n,1664525) + 1013904223) >>> 0;
    return n/4294967296;
  };
  function measure(src,lines) {
    const W=src.width, H=src.height;
    const S=1200/Math.max(W,H), buf=make(W*S,H*S), w=buf.width, h=buf.height;
    const g=buf.getContext('2d',{willReadFrequently:true});
    g.drawImage(src,0,0,w,h);
    const data=g.getImageData(0,0,w,h).data, val=new Uint8Array(w*h);
    for(let i=0;i<val.length;i++) {
      const j=i*4;
      val[i]=(data[j]*3+data[j+1]*6+data[j+2])*.1;
    }
    buf.width=buf.height=1;
    // A scan without selectable type: read recurring horizontal runs separated
    // by low-contrast gutters, then split columns at persistent paper gaps.
    function scan() {
      const out=[];
      const count=new Uint16Array(h);
      for(let y=0;y<h;y++) {
        for(let i=y*w+1; i<y*w+w;i++) if(Math.abs(val[i]-val[i-1])>37)count[y]++;
      }
      for(let y=0;y<h;){
        if(count[y]<4){y++;continue;}
        const a=y++;
        while(y<h&&count[y]>=4)y++;
        const dy=y-a;
        if(dy<3||dy>.23*h)continue;
        let left=-1,right=-1;
        for(let x=1;x<=w;x++){
          let edge=false;
          if(x<w)for(let j=a;j<y;j++){
            const i=j*w+x;
            if(Math.abs(val[i]-val[i-1])>38){edge=true;break;}
          }
          if(edge){ if(left<0)left=x;right=x; }
          if(left>=0&&(x===w||x-right>Math.max(dy*1.8,w*.025))){
            if(right-left>dy*.9)out.push({x:(left-1)/w,y:a/h,w:(right-left+2)/w,h:dy/h});
            left=-1;
          }
        }
      }
      // For a full-bleed photo with no discrete text bands, sample its
      // strongest contours as a sequence of type-height strips.
      if(!out.length){
        let a=0;
        for(let i=0;i<h;i++)if(count[i]>count[a])a=i;
        for(let i=0;i<6;i++)out.push({x:.085,y:clamp(a/h-.21,0,.58)+i*.07,w:.83,h:.067});
      }
      return out;
    }
    const valid = r => r && r.w>0 && r.h>0 && r.x<1 && r.y<1 && r.x+r.w>0 && r.y+r.h>0;
    let base = lines.filter(r=>valid(r)&&r.w*W>r.h*H*.42&&r.h<.7&&(!r.text||r.text.trim()));
    // A rotated caption's bounding box can be much taller than the actual
    // title. Reject envelopes whose proportions do not match their text.
    const flat=base.filter(o=>!o.text || o.w*W>=o.h*H*.17*o.text.replace(/\s/g,'').length);
    if(flat.length)base=flat;
    if(!base.length)base=scan();
    const list=base.map(o=>{
      const x=clamp(o.x,0,1)*W, y=clamp(o.y,0,1)*H;
      return {x,y,w:Math.min(o.w*W,W-x),h:Math.min(o.h*H,H-y),text:o.text||''};
    }).filter(r=>r.w>0&&r.h>0);
    const rank=o=>Math.round(Math.min(o.h/H*5,o.w/W*(w/h))*10000);
    const heads=list.slice().sort((a,b)=>rank(b)-rank(a));
    const cols=[];
    for(const r of list.slice().sort((a,b)=>a.y-b.y||a.x-b.x)) {
      let match;
      for(let k=cols.length-1;k>=0&&k>=cols.length-64;k--){
        const c=cols[k];
        const last=c[c.length-1];
        if(Math.abs(c[0].x-r.x)<Math.max(.02*W,.6*r.h)&&
           r.y-last.y>.42*r.h && r.y-last.y<2.45*r.h &&
           r.h/last.h>.64 && r.h/last.h<1.55){match=c;break;}
      }
      if(match) match.push(r); else cols.push([r]);
    }
    cols.sort((a,b)=>b.length-a.length);
    // Determine paper value independently for each line. A dark recto and a
    // light verso may coexist in one PDF page.
    function inspect(r) {
      if(r.measured)return r;
      const x=clamp(Math.floor(r.x/W*w),0,w-1),y=clamp(Math.floor(r.y/H*h),0,h-1);
      const nw=clamp(Math.round(r.w/W*w),1,w-x),nh=clamp(Math.round(r.h/H*h),1,h-y);
      const hist=new Uint32Array(16),reds=new Uint32Array(16),greens=new Uint32Array(16),blues=new Uint32Array(16);
      for(let j=0;j<nh;j++)for(let i=0;i<nw;i++){
        const pos=(j+y)*w+i+x,bin=val[pos]>>4;
        hist[bin]++;reds[bin]+=data[pos*4];greens[bin]+=data[pos*4+1];blues[bin]+=data[pos*4+2]
      }
      const bin=hist.indexOf(Math.max(...hist)),bg=bin*17;
      r.paper='rgb('+[reds,greens,blues].map(c=>Math.round(c[bin]/hist[bin])).join(',')+')';
      const runs=[];
      let left=-1,prev=-1,top=nh,bottom=0;
      for(let i=0;i<=nw;i++) {
        let n=0;
        if(i<nw)for(let j=0;j<nh;j++) {
          if(Math.abs(val[(j+y)*w+i+x]-bg)>70){n++;top=Math.min(j,top);bottom=Math.max(j,bottom);}
        }
        if(n>=Math.max(1,nh*.04)){ if(left<0)left=i;prev=i; }
        else if(left>=0){
          if(prev-left+1>nh*.058)runs.push([left,prev+1]);
          left=-1;
        }
      }
      const fit=r.w/nw;
      let tiles=[];
      for(let [a,b] of runs) {
        const k=(b-a)/nh>1.08 ? Math.max(1,Math.round((b-a)/nh/.56)):1;
        for(let i=0;i<k;i++)tiles.push([a+(b-a)*i/k,a+(b-a)*(i+1)/k]);
      }
      if(!tiles.length)tiles=[[0,nw]];
      r.bg=bg; r.measured=true;
      r.tiles=tiles.map(([a,b])=>({x:r.x+a*fit,w:(b-a)*fit,y:r.y,h:r.h,bg}));
      r.hasInk=top<=bottom;
      return r;
    }
    return {list,heads,cols,inspect,lines,W,H};
  }
  window.typeEffects = function(ctx,src,lines=[],images=[],p={},seed=1) {
    const {typeScale:T=0,tracking:K=0,baseline:B=0,leading:L=0,letter:G=0,stutter:S=0,overprint:O=0,redact:R=0}=p;
    if(!(T||K||B||L||G||S||O||R))return;
    let model=cache.get(src);
    if(!model||model.lines!==lines||model.W!==src.width||model.H!==src.height){
      model=measure(src,lines);cache.set(src,model);
    }
    const {W,H,heads,cols,list,inspect}=model;
    if(!heads.length)return;
    const random=id=>rng(Math.imul((seed|0)+7,1103515245)^Math.imul(id,2246822519));
    const pick=(a,r)=>a[Math.floor(r()*a.length)];
    const headPool=heads.slice(0,5).filter(o=>o.h>=heads[0].h*.67);
    const selected=inspect(pick(headPool,random(1))||heads[0]);
    const head=selected.hasInk?selected:headPool.find(o=>inspect(o).hasInk)||selected;
    const body=cols.filter(c=>c.length>=Math.max(2,cols[0].length*.53));
    const group=pick(body,random(2))||heads.slice(0,7).sort((a,b)=>a.y-b.y);
    // Convert the crop into an ink-only plate. Difference with white ink
    // reverses the underlying colour without leaving opaque rectangular mats.
    const memo=new Map();
    function plate(r) {
      if(memo.has(r))return memo.get(r);
      if(r.bg==null)inspect(r);
      const c=make(r.w,r.h),g=c.getContext('2d',{willReadFrequently:true});
      g.drawImage(src,r.x,r.y,r.w,r.h,0,0,c.width,c.height);
      const pixels=g.getImageData(0,0,c.width,c.height),d=pixels.data;
      for(let i=0;i<d.length;i+=4) {
        const tone=(d[i]+d[i+1]*2+d[i+2])*.25;
        d[i+3]=Math.max(0,Math.abs(tone-r.bg)-5)*1.065;
        d[i]=d[i+1]=d[i+2]=255;
      }
      g.putImageData(pixels,0,0);
      memo.set(r,c); return c;
    }
    function stamp(r,x,y,w,h) {
      if(x>=W||y>=H||x+w<=0||y+h<=0||w<=0||h<=0)return;
      ctx.drawImage(plate(r),x,y,w,h);
    }
    // Move the original ink instead of leaving a second, stationary
    // heading behind. Sample each line's own paper including coloured stock.
    function lift(r){
      if(!r.paper)inspect(r);
      ctx.save();
      ctx.globalCompositeOperation='source-over';
      ctx.fillStyle=r.paper;
      ctx.fillRect(r.x,r.y,r.w,r.h);
      ctx.restore()
    }
    // Sharpen only the visible part after enlargement. The threshold
    // restores a hard edge even when working on a medium-res book preview.
    function blowUp(r,x,y,w,h){
      if(h<r.h*2.2 || r.h<3) return stamp(r,x,y,w,h);
      const left=Math.max(0,x), top=Math.max(0,y);
      const dw=Math.min(W,x+w)-left, dh=Math.min(H,y+h)-top;
      if(dw<=0||dh<=0)return;
      const m=Math.min(1,Math.sqrt(2600000/(dw*dh)));
      const c=make(dw*m,dh*m), g=c.getContext('2d',{willReadFrequently:true});
      g.drawImage(plate(r),(x-left)*m,(y-top)*m,w*m,h*m);
      const px=g.getImageData(0,0,c.width,c.height),d=px.data;
      let peak=0;
      for(let i=3;i<d.length;i+=4)peak=Math.max(peak,d[i]);
      const mid=peak*.47,pass=Math.max(Math.min(10,h/r.h),peak?274/peak:1);
      for(let i=3;i<d.length;i+=4)d[i]=Math.max(0,(d[i]-mid)*pass+127);
      g.putImageData(px,0,0);
      if(peak)ctx.drawImage(c,left,top,dw,dh);
      c.width=c.height=1;
    }
    ctx.save();
    ctx.globalCompositeOperation='difference';
    ctx.imageSmoothingEnabled=true;
    try {
      if(L||B) {
        const r=random(3),sign=r()<.5?1:-1;
        const rows=group.slice(0,Math.min(group.length,40));
        const anchor=rows[Math.floor(rows.length*.44)].y;
        const dx=(o,i)=>B*sign*((i%6)-2.5)*Math.min(W*.064,o.w*.24);
        // Lifting the original ink first leaves the negative space intact.
        for(const o of rows)lift(o);
        rows.forEach((o,i)=>{
          const ax=o.x+dx(o,i);
          const ay=o.y+L*(rows.length===1?(o.y>H*.5?-.42:.42)*o.h:(anchor-o.y)*1.17) + B*(((i*7+2)%5)-2)*o.h*.89;
          stamp(o,clamp(ax,-o.w*.31,W-o.w*.52),clamp(ay,-o.h*.3,H-.54*o.h),o.w,o.h*(1+.21*L));
        });
      }
      if(K) {
        const rr=random(4), sign=rr()<.5?-1:1;
        const rows=heads.filter(o=>o.h>=head.h*.67).slice(0,3);
        if(!rows.includes(head))rows.push(head);
        rows.forEach((o,i)=>{
          const tiles=inspect(o).tiles;
          const d=sign*(i%2?-1:1), pad=K*Math.min(o.h*1.17,W/tiles.length*1.2);
          const origin=o.x+o.w*.5<W*.5?.13:.87;
          lift(o);
          const ink=plate(o);
          for(let j=0;j<tiles.length;j++){
            const t=tiles[j], tx=t.x+(j-(tiles.length-1)*origin)*pad*(d<0?-.38:1);
            const offset=tiles.length===1?K*o.w*.25:0;
            ctx.drawImage(ink,(t.x-o.x)/o.w*ink.width,0,t.w/o.w*ink.width,ink.height,tx+offset,t.y,t.w,t.h);
          }
        });
      }
      if(T) {
        const rr=random(5), focus=.2+rr()*.6;
        const h=head.h+H*T*(.15+.40*Math.min(1,T));
        const w=Math.max(head.w+W*T*1.55,Math.min(W*(1+2*T),head.w*h/head.h*.8));
        const x=clamp((head.x+head.w*focus)-w*focus,Math.min(0,W-w),Math.max(0,W-w));
        let y=head.y-(h-head.h)*(head.y>H*.5?.72:.26);
        if(!K&&!B&&!L)lift(head);
        blowUp(head,x,y,w,h);
      }
      if(G) {
        const rr=random(6);
        const glyphs=head.tiles.filter(o=>o.w>o.h*.27&&o.w<o.h*.99);
        const aim=head.x+head.w*(.12+rr()*.76);
        const dist=q=>Math.abs(aim-q.x-q.w/2);
        const t=(glyphs.length?glyphs:head.tiles).reduce((a,b)=>dist(a)<dist(b)?a:b);
        const q=clamp(G*2,0,1);
        const h=t.h+H*G*(.51+.95*Math.min(1,G)),w=Math.min(W*(1.25+.25*G),h*t.w/t.h*(1+.24*q));
        const right=rr()<.5;
        const x=right?W*(.90-.11*G)-w*.64:W*(.10+.11*G)-w*.36;
        const y=(H-h)*(.23+.55*rr());
        if(!T&&!K&&!B&&!L)lift({...t,paper:head.paper});
        blowUp(t,t.x*(1-q)+q*x,t.y*(1-q)+q*y,w,h);
      }
      if(O) {
        const rr=random(7);
        const photos=images.filter(o=>o.w>.04&&o.h>.05&&o.x<1&&o.y<1&&o.x+o.w>0&&o.y+o.h>0).sort((a,b)=>b.w*b.h-a.w*a.h);
        const target=pick(photos.slice(0,2),rr)||{x:.19,y:.19,w:.66,h:.62};
        const x=clamp(target.x,0,.92)*W, y=clamp(target.y,0,.88)*H;
        const w=Math.min(W-x,target.w*W),h=Math.min(H-y,target.h*H);
        // Keep a stable reading order. Rows move independently from
        // their baselines onto the photo as the slider reaches them.
        const at=Math.floor(rr()*Math.max(1,group.length-14));
        const rows=group.slice(at,at+29);
        const fractions=rows.map((o,i)=>clamp(O*15-i,0,1));
        const extent=rows.reduce((sum,o,i)=>sum+o.h*fractions[i],0);
        const s=Math.min((w*(1+.64*O)+W*.16)/Math.max(...rows.map(q=>q.w)),(h+H*.21)/Math.max(rows[0].h,extent));
        let dy=clamp(y+h*.74-s*extent*.52,0,H-rows[0].h*s);
        const dx=clamp(x-.26*O*w-W*.04,-W*.12,W*.88);
        if(!L&&!B&&!K&&!T&&!G)rows.forEach((o,i)=>{if(fractions[i]>0)lift(o)});
        rows.forEach((o,i)=>{
          const q=fractions[i];if(q<=0)return;
          const factor=1+(s-1)*q;
          stamp(o,o.x+(dx-o.x)*q,o.y+(dy-o.y)*q,o.w*factor,o.h*factor);
          dy+=o.h*s*(1.07-.26*O)
        });
      }
      if(S){
        const rr=random(8), count=20*S;
        const w=Math.min(head.w,Math.max(head.h*.83,head.w*(.16+rr()*.24)));
        const anchor=head.x+rr()*(head.w-w)+w*.5;
        const dist=o=>Math.abs(o.x+o.w*.5-anchor);
        const nearest=head.tiles.reduce((a,b)=>dist(a)<=dist(b)?a:b);
        const center=nearest.x+nearest.w*.5;
        const piece={x:clamp(center-w*.5,head.x,head.x+head.w-w),y:head.y,w,h:head.h,bg:head.bg};
        const flip=piece.x+w*.5>W*.5?-1:1, direction=piece.y>H*.5?-1:1;
        const dh=Math.max(head.h,H*.042)*(1+.61*S),dw=w*dh/head.h;
        const x=clamp(piece.x,0,Math.max(0,W-dw)), y=clamp(piece.y,0,Math.max(0,H-dh));
        for(let i=0;i<count;i++){
          const q=clamp(count-i,0,1),u=(i+1)/Math.max(1,count);
          stamp(piece,x+flip*u*W*(.06+.32*S),y+direction*u*H*(.11+.46*S),dw*(1+u*S*.5)*q,dh*q);
        }
      }
      if(R) {
        const rr=random(9);
        ctx.globalCompositeOperation='source-over';
        for(let i=0;i<23*R;i++){
          const o=i===0?head:inspect(pick(list,rr));
          const w=o.w*clamp(23*R-i,0,1)*Math.min(1,.09+R*(.19+.56*rr()));
          const h=o.h*(.14+.84*R);
          ctx.fillStyle=o.bg>127?'#000':'#fff';
          ctx.fillRect(o.x+(o.w-w)*rr(),o.y+(o.h-h)*rr(),w,h);
        }
      }
    } finally {
      ctx.restore();
      for(const ink of memo.values())ink.width=ink.height=1;
    }
  };
})();
