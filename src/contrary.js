// Compositions on uncoated solid stock. Every glyph keeps its native aspect.
(()=>{
  const clamp=(x,l,r)=>Math.max(l,Math.min(r,x)),cache=new WeakMap();
  function proof(src){
    if(cache.has(src))return cache.get(src);
    const c=document.createElement('canvas'),s=Math.min(1,1400/Math.max(src.width,src.height));
    c.width=Math.max(1,Math.round(src.width*s));c.height=Math.max(1,Math.round(src.height*s));
    const g=c.getContext('2d',{willReadFrequently:true});
    g.drawImage(src,0,0,c.width,c.height);
    const d=g.getImageData(0,0,c.width,c.height),a=d.data;
    let state=671031;
    for(let y=0,k=0;y<c.height;y++)for(let x=0;x<c.width;x++,k+=4){
      state^=state<<13;state^=state>>>17;state^=state<<5;
      let v=(a[k]*.31+a[k+1]*.59+a[k+2]*.1)/255;
      const noise=((state&65535)/65535-.5)*.52;
      const dot=.074*(Math.sin((x+y*.5)*1.5)+Math.cos((y-x*.5)*1.5));
      v=clamp((v-.46+noise+dot)*6+.5,0,1);
      const m=11+Math.round(234*v);
      a[k]=m;a[k+1]=m;a[k+2]=m
    }
    g.putImageData(d,0,0);
    cache.set(src,c);
    return c
  }
  window.contrary=function(g,src,lines=[],images=[],variant=0,seed=347,opts={}){
    const acid=!!variant,ink=opts.color||(acid?'#171814':'#ffffff'),paper=acid?'#cbff12':'#2015cb';
    const spread=src.width/src.height>1.06,H=1000,W=H*src.width/src.height,T=spread?1400:700,X=W/T;
    const density=clamp(opts.density||1,.5,1.5),shift=clamp(opts.offset||0,-.3,.3),size=clamp(opts.scale||1,.5,1.5);
    const body=lines.filter(l=>l.text?.trim()).map(l=>({...l,text:l.text.trim()}));
    const words=row=>row.text.match(/[\p{L}\p{N}]+/gu)||[];
    const tokens=body.flatMap(words);
    const caps=body.slice().sort((a,b)=>b.h-a.h).flatMap(words);
    const hero=opts.word||caps.slice(0,14).find(v=>v.length>=6&&v.length<=9&&/^\p{Lu}/u.test(v))||caps.find(v=>v.length>=7&&v.length<=9)||caps.find(v=>v.length>=4&&v.length<=11)||caps[0]||'';
    const pages=body.filter(r=>r.y>.80&&/^\d{1,4}$/.test(r.text)).map(r=>r.text);
    const stamp=opts.word||pages[0]||tokens.find(t=>/^\d{1,3}$/.test(t))||caps.find(t=>t.length>1&&t.length<=4)||hero;
    const pictures=images.filter(r=>r.w>.015&&r.h>.015).sort((a,b)=>b.w*b.h-a.w*a.h);
    if(!pictures.length)pictures.push({x:0,y:0,w:1,h:1});
    const face=(pt,w=900)=>{g.font=w+' '+pt+'px Onest, Arial, sans-serif'};
    const save=f=>{g.save();try{f()}finally{g.restore()}};
    const turn=(x,y,t,f)=>save(()=>{g.translate(x,y);g.rotate(t);f()});
    const note=(text,x,y,w,sz=12,angle=0,bold=false)=>{
      if(!text)return;
      turn(x*X,y,angle,()=>{
        face(sz,bold?900:400);g.fillStyle=ink;
        const limit=w*(angle===0?X:1);
        if(g.measureText(text).width>limit)face(sz*limit/g.measureText(text).width,bold?900:400);
        g.fillText(text,0,0)
      })
    };
    const bit=(k,n)=>(tokens.length?tokens.slice(k%tokens.length,k%tokens.length+n).join(' '):'');
    function photo(i,x,y,w,h,z=1,px=.5,py=.5,negative=false){
      const plate=proof(src),r=pictures[i%pictures.length];
      const sw=r.w*plate.width,sh=r.h*plate.height;
      const k=Math.min(sw/(w*X),sh/h)/z;
      save(()=>{
        if(negative)g.filter='invert(1)';
        g.drawImage(plate,r.x*plate.width+(sw-w*X*k)*px,r.y*plate.height+(sh-h*k)*py,w*X*k,h*k,x*X,y,w*X,h)
      })
    }
    function peripheral(){
      const head=body.slice().sort((a,b)=>b.h-a.h)[0]?.text;
      note(head?.toUpperCase(),43,31,286,13,0,true);
      note(bit(13,3),357,31,179,11);
      note(pages[0]||tokens[0],14,31,29,11);
      if(spread){
        note(bit(19,7),T-346,976,288,12);
        note(pages[1]||tokens.at(-1),T-42,976,38,11,0,true)
      }
      note(bit(22,6).toUpperCase(),21,571,244,11,-Math.PI/2);
      note(bit(36,4).toUpperCase(),T-22,spread?512:743,201,11,Math.PI/2)
    }
    function blue(){
      peripheral();
      if(!hero){
        turn(W/2,500,spread?-.53:-.15,()=>photo(0,-T*.54,-126,T*1.08,252,1.3));
        return
      }
      const points=Array.from(hero.toUpperCase()).slice(0,13),n=points.length;
      const tilt=spread?935:172;
      // Parameterize by arc length instead of projecting a row onto a slant.
      const path=t=>[
        W*(.5+(t-.5)*(spread?1.018:1.04)),
        500+shift*76+tilt*(.5-t)+(spread?42:36)*Math.sin((t-.5)*Math.PI*4.3)*density
      ];
      const nodes=[{dist:0,t:0,p:path(0)}];
      let dist=0;
      for(let i=1;i<=250;i++){
        const p=path(i/250),prev=nodes[i-1].p;
        dist+=Math.hypot(p[0]-prev[0],p[1]-prev[1]);nodes.push({dist,p,t:i/250})
      }
      const forms=points.map((a,i)=>{
        face(160);let m=g.measureText(a);
        const scale=(.9+.185*Math.cos(i*1.36+seed*.0014));
        return {a,scale,w:m.width/160*scale}
      });
      const gap=.117+.04*(density-1);
      const sum=forms.reduce((s,a)=>s+a.w-gap,0)+gap;
      const pt=Math.min(dist/sum,spread?358:240);
      let cursor=(dist-pt*sum)/2;
      const placements=forms.map((u,i)=>{
        const pos=cursor+u.w*pt*.5;
        let node=nodes.find(k=>k.dist>=pos)||nodes.at(-1);
        let [x,y]=node.p;
        const p=path(node.t-.012),q=path(node.t+.012);
        const angle=Math.atan2(q[1]-p[1],q[0]-p[0])*.86+Math.sin(i*1.63+seed)*.12;
        cursor+=pt*(u.w-gap);
        const fs=pt*u.scale*size;
        face(fs);
        const m=g.measureText(u.a);
        return {a:u.a,fs,w:m.width,base:fs*.356,x,y,angle}
      });
      g.lineJoin='round';
      placements.forEach(({a,fs,w,base,x,y,angle})=>{
        turn(x,y,angle,()=>{
          face(fs);
          g.strokeStyle=paper;g.lineWidth=Math.min(8,fs*.024);
          g.strokeText(a,-w/2,base);g.fillStyle=ink;g.fillText(a,-w/2,base);
        });
      });
      if(spread){
        note(bit(24,4).toUpperCase(),408,926,206,12,0,true);
        note(bit(28,5),408,943,206,12);
        note(bit(54,3).toUpperCase(),808,75,211,12,0,true);
        note(bit(61,5),808,92,211,12);
        note(bit(7,4),638,763,205,12,Math.PI/2);
        note(bit(34,4).toUpperCase(),756,256,188,11,-Math.PI/2,true)
      }else{
        note(bit(24,4),462,679,179,12,0,true)
      }
      if(opts.reading===false){
        for(let i=0;i<9;i++){
          note(bit(4+i*4,4).toUpperCase(),47,101+34*i,368,28,0,true);
          if(spread)note(bit(31+i*4,4).toUpperCase(),990,608+i*36,336,29,0,true)
        }
      }
    }
    function acidPress(){
      note(body.slice().sort((a,b)=>b.h-a.h)[0]?.text.toUpperCase(),45,39,460,17,0,true);
      note(bit(4,4),522,39,128,12);
      const s=stamp.toUpperCase();
      const run=(x,y,span,h,count,dx,dy,angle)=>{
        if(!s){
          for(let i=count-1;i>=0;i--){
            const z=1-Math.pow(1-i/(count-1),2);
            photo(0,x+dx*z,y-h+dy*z,span*.8,h,1.1+z*.22,.64,.64,i%3===1)
          }
          return
        }
        face(180);let pt=Math.min(h/.72,span*X*180/g.measureText(s).width)*size;
        turn(x*X,y,angle,()=>{
          face(pt);
          for(let i=count-1;i>=0;i--){
            const z=i/(count-1),u=1-Math.pow(1-z,2.22),off=Math.sin(i*3.7+seed)*z;
            const xx=X*(u*dx+off*5),yy=u*dy+off*3;
            g.fillStyle=ink;g.strokeStyle=paper;
            g.lineWidth=clamp(pt*.009,1.25,5);
            g.strokeText(s,xx,yy);g.fillText(s,xx,yy)
          }
        })
      };
      if(spread){
        photo(0,734,0,484,347,1.07,.52,.48);
        photo(0,1196,56,204,284,1.38,.77,.52,true);
        photo(0,723,152,129,281,1.63,.12,.78,true);
        photo(1,624,358,158,166,1.26,.48,.77);
        photo(0,785,349,191,126,2.21,.45,.74);
        photo(0,979,293,158,83,1.36,.59,.76,true);
        photo(1,1181,252,138,113,1.4,.32,.81);
        photo(0,547,501,179,187,2.33,.28,.71,true);
        photo(1,519,663,197,128,1.33,.55,.23);
        run(-31,953,604,286,Math.round(18*density),176+shift*140,-64,-.013);
        note(bit(10,5).toUpperCase(),675,331,264,12,-Math.PI/2,true);
        note(bit(22,5),460,989,195,11);
        note(bit(19,8).toUpperCase(),1028,392,330,14,0,true);
        note(bit(43,9),1046,970,292,12);
        note(pages[1],1350,970,46,14,0,true);
        note(bit(7,3),753,806,157,12,Math.PI/2,true);
        if(opts.reading===false){
          run(48,260,304,164,9,75,113,0);
          run(1090,918,266,147,7,30,-108,0)
        }
      }else{
        photo(0,301,529,375,257,1.04,.56,.46);
        photo(0,453,682,278,239,1.2,.71,.57,true);
        photo(1,254,609,117,155,1.4,.5,.73,true);
        photo(0,462,887,125,113,2.26,.61,.66);
        run(-23,959,470,272,Math.round(17*density),122+shift*150,-81,-.043);
        note(bit(13,6).toUpperCase(),43,561,227,12,0,true);
        note(bit(37,5),485,995,192,10);
        if(opts.reading===false)run(110,251,403,138,9,39,146,0)
      }
    }
    save(()=>{
      g.globalAlpha=1;g.globalCompositeOperation='source-over';
      g.scale(src.height/H,src.height/H);
      g.fillStyle=paper;g.fillRect(0,0,W,H);
      g.textAlign='left';g.textBaseline='alphabetic';
      if(acid)acidPress();else blue()
    })
  }
})();
