/* Two ink experiments. Glyphs are set at natural width. The paper coordinates
   for X and Y are independent, but the type matrix is always isotropic. */
(()=>{
  'use strict';
  const negatives=new WeakMap();
  const limit=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
  function print(src,color,screen){
    const key=color+screen,prev=negatives.get(src);
    if(prev?.key===key)return prev.plate;
    const plate=document.createElement('canvas'),k=Math.min(1,3000/Math.max(src.width,src.height));
    const w=plate.width=Math.max(1,Math.round(k*src.width)),h=plate.height=Math.max(1,Math.round(k*src.height));
    const c=plate.getContext('2d',{willReadFrequently:true});
    c.fillStyle=color;c.fillRect(0,0,1,1);
    const [r,g,b]=c.getImageData(0,0,1,1).data;
    c.fillStyle='#fff';c.fillRect(0,0,w,h);c.drawImage(src,0,0,w,h);
    const strip=c.getImageData(0,0,w,h),d=strip.data;
    // Rotated dot screen sampled in print space, not at the preview's dpi.
    const step=2*Math.PI/(h*.0068);
    let salt=874;
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
      salt^=salt<<13;salt^=salt>>>17;salt^=salt<<5;
      const n=(salt&255)/255-.5;
      let lum=limit((d[i]*.262+d[i+1]*.626+d[i+2]*.112)/255);
      if(screen){
        const grid=(Math.sin(step*(x*.94-y*.342))+Math.cos(step*(x*.342+y*.94)))*.225;
        const p=14+230*limit(6.5*(lum+grid+n*.09-.5)+.5)+n*16;
        d[i]=d[i+1]=d[i+2]=p;
      }else{
        // Dark ink, vermilion midtones and dry paper highlights.
        const t=limit(Math.sqrt(lum)*1.73+.12+n*.26),white=limit((lum-.78)*4.44+n*.23);
        d[i]=11+(r-11)*t+(255-r)*white;
        d[i+1]=10+(g-10)*t+(248-g)*white;
        d[i+2]=9+(b-9)*t+(239-b)*white
      }
    }
    c.putImageData(strip,0,0);negatives.set(src,{key,plate});return plate
  }
  window.knockout=function(g,src,lines=[],images=[],variant=0,seed=1,opts={}){
    const pink=!!variant,ink=pink?'#121113':'#10100f',paper=pink?'#f8ccd9':'#faf8f1';
    const spot=opts.color||(pink?'#182ac9':'#ff3613'),reading=opts.reading!==false;
    const spread=src.width>src.height,W=spread?1400:700,r=spread?700:0;
    const unit=src.height/1000,X=x=>x*src.width/unit/W;
    const scale=limit(opts.scale||1,.5,1.5),axis=limit(opts.offset||0,-.3,.3),density=limit(opts.density||1,.5,1.5);
    let state=seed>>>0;
    const rand=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
    const rows=lines.map(l=>({...l,text:l.text?.trim().replace(/\s+/gu,' ')})).filter(l=>l.text);
    const folios=rows.filter(l=>l.y>.89&&/^\d{1,4}$/.test(l.text)).sort((a,b)=>a.x-b.x);
    const heads=rows.filter(l=>!folios.includes(l)).sort((a,b)=>b.h-a.h);
    const names=heads.map(l=>l.text).join(' ').match(/[\p{L}\p{M}]{3,}/gu)||[];
    const short=names.filter(a=>a.length>3);
    const word=i=>short[i%short.length]||names[i%names.length]||heads[0]?.text?.slice(0,8)||'';
    const title=(!pink&&opts.word)||word(0),second=(pink&&opts.word)||word(1),caption=i=>heads[i%heads.length]?.text||'';
    const photos=images.filter(b=>b.w>.03&&b.h>.032).sort((a,b)=>b.w*b.h-a.w*a.h);
    if(!photos.length)photos.push({x:0,y:0,w:1,h:1});
    const source=print(src,spot,pink),saved=f=>{g.save();try{f()}finally{g.restore()}};
    const clip=(x,y,w,h,f)=>saved(()=>{g.beginPath();g.rect(X(x),y,X(w),h);g.clip();f()});
    function at(x,y,angle,f){saved(()=>{g.translate(X(x),y);g.rotate(angle*Math.PI/180);f()})}
    function rule(x,y,to,th=.85,c=ink){g.fillStyle=c;g.fillRect(X(x),y,X(to-x),th)}
    function picture(n,x,y,w,h,z=1,u=.5,v=.5){
      const p=photos[n%photos.length],iw=source.width,ih=source.height;
      const a=p.w*iw,b=p.h*ih,k=Math.min(a/X(w),b/h)/Math.max(1,z);
      const sw=X(w)*k,sh=h*k;
      g.drawImage(source,p.x*iw+(a-sw)*u,p.y*ih+(b-sh)*v,sw,sh,X(x),y,X(w),h)
    }
    function font(size,bold){g.font=(bold?'900 ':'400 ')+size+'px Onest'}
    function type(t,x,y,size,color=ink,bold=false,tracking=0){
      if(!t)return;
      font(size,bold);g.fillStyle=color;
      if(!tracking){g.fillText(t,X(x),y);return}
      const letters=Array.from(t);
      let a=X(x);
      for(const s of letters){
        g.fillText(s,a,y);
        a+=g.measureText(s).width+size*tracking
      }
    }
    function note(t,x,y,w,size=12,color=ink,bold=false){
      font(size,bold);
      const a=fitCaption(g,t,X(w),125);
      type(a,x,y,size,color,bold)
    }
    const words=rows.map(l=>l.text).join(' ').split(/\s+/u).filter(Boolean);
    let ptr=0;
    function small(x,y,w,h,size=14){
      if(reading||!words.length)return;
      font(size,false);
      for(let a=size;a<h;a+=size*1.09){
        let t=words[ptr++%words.length];
        for(let k=0;k<50;k++){
          const s=t+' '+words[ptr%words.length];
          if(g.measureText(s).width>X(w))break;
          t=s;ptr++
        }
        type(t,x,y+a,size)
      }
    }
    function bottom(){
      if(spread)type(folios[0]?.text,38,981,17,ink,true);
      type(folios.at(-1)?.text,W-77,981,17,ink,true)
    }
    function black(){
      const dx=axis*330+(rand()-.5)*43,size=(spread?659:606)*(.58+.42*scale);
      const baseline=408+(scale-1)*45;
      const cap=title.charAt(0).toUpperCase()+title.slice(1).toLowerCase();
      const face=(color,slip=0)=>type(cap,-93+dx*.37+slip,baseline,size,color,true,-.066);
      const edge=spread?1010:700;
      const px=(spread?395:296)+dx,py=127+rand()*61;
      const pw=(spread?462:329)*(.76+.24*density),ph=482-py;
      // Overprint the headline, then knock out its intersecting counters.
      clip(0,0,edge,493,()=>{
        if(!cap)picture(0,0,0,edge,415,1.8,.33,.19);
        face(ink);
        picture(0,px,py,pw,ph,1.04,.61,.47);
        clip(px,py,pw,ph,()=>{
          g.globalCompositeOperation='screen';
          g.globalAlpha=.88;face(spot);
          g.globalCompositeOperation='source-over';
          g.globalAlpha=1;
          clip(px,py,pw*.52,ph,()=>face(paper));
          clip(px+pw*.52,py+ph*.65,pw*.48,ph*.35,()=>face(ink,5))
        });
        if(density>.78)clip(0,114,px,18,()=>face(spot,25));
      });
      if(spread){
        const column=711+axis*38;
        clip(705,0,306,996,()=>{
          picture(0,column,418,294,607,1.18,.57,.36);
          if(density>.81)picture(1,700,763,151,119,1.2,.4,.55);
          const fall=c=>at(926,1011,-90,()=>type(second,0,0,203*scale,c,true,-.061));
          fall(ink);
          clip(843,405,109,494,()=>fall(paper));
          if(density>1.16)clip(847,569,153,54,()=>fall(spot))
        });
        note(folios.length>1?'['+folios[0].text+'—'+folios.at(-1).text+']':second,1034,77,319,52,ink,true);
        rule(1034,94,1362,2);
        note(word(4),1034,21,312,11);
      }
      clip(0,0,695,509,()=>{
        type(second,31,483,64*(.74+.26*scale),spot,true,-.045);
        clip(px,420,pw,62,()=>type(second,31,483,64*(.74+.26*scale),ink,true,-.045));
        note(word(2),39,502,490,10.4);
        note(word(3),572,502,85,11,ink,true)
      });
      small(38,548,364,299,19);small(465,544,193,198,12);
      if(spread)small(1034,123,315,512,15);
      bottom()
    }
    function curve(){
      const pick=Array.from((word(0)+word(1)+word(2)).toLowerCase());
      const letter=pick.find(t=>/[офбдвюаярэсеoepdbqags]/iu.test(t))||pick[0];
      const numeral=folios.at(-1)?.text||rows.find(l=>/\d/.test(l.text))?.text.match(/\d+/)?.[0];
      const other=numeral?.slice(-1)||Array.from(second)[0];
      const dx=axis*154+(rand()-.5)*32,sz=(spread?1008:737)*(.58+.42*scale);
      const x=(spread?334:0)+dx;
      const angle=-16+(rand()-.5)*6;
      const mark=c=>at(x,spread?519:433,-12,()=>type(letter,0,0,sz,c));
      const digit=c=>at(r+310+dx,336,9,()=>type(other,0,0,554*(.7+.3*scale),c));
      const pieces=()=>{
        if(!letter)picture(0,x,0,spread?575:431,377,2.15,.34,.16);
        mark(ink);digit(ink);
        at(r+(spread?-286:43)+dx,spread?394:224,angle,()=>{
          const w=spread?302:242,h=spread?448:268;
          picture(0,0,0,w,h,1.1,.56,.34);
          rule(0,-7,w,1.4);
          note(caption(2),0,h+17,w,12);
          if(density>.74)picture(1,w-21,-44,154,127,1.21,.47,.54);
          if(density>1.2)picture(2,67,h-55,127,112,1.45,.32,.64)
        });
        // An open, light numeral on the paste-up shares the photo baseline.
        at(r+(spread?-187:7),spread?865:635,-5,()=>type(other,0,0,(spread?524:367)*scale,ink));
        if(spread){
          at(401,956,-90,()=>note(caption(4),0,0,408,13));
          type(folios[0]?.text,510,977,99,ink,false,-.06)
        }
        at(r+(spread?-248:23)+dx,spread?654:470,spread?-35:-32,()=>{
          if(!second){
            // On a scan, lift a strip from the actual page instead of
            // inventing a headline that is not in the source material.
            const span=spread?937:603;
            picture(0,0,-86,span,86,1.42,.32,.22);
            saved(()=>{g.globalCompositeOperation='screen';rule(0,-86,span,86,spot)})
          }
          type(second,0,0,(spread?152:106)*(.68+.32*scale),spot,true,-.044);
          note(caption(1),8,24,343,15,ink)
        });
        if(spread)at(679,115,-90,()=>note(word(3),0,0,94,13,paper))
      };
      // The right-hand text has a stepped optical margin. Clip each strip
      // against the identical collage without resetting the source geometry.
      const start=spread?386:0;
      clip(start,0,W-start,370,pieces);
      clip(start,370,r+206-start,287,pieces);
      clip(start,657,r+54-start,343,pieces);
      if(spread){
        note(caption(0),38,37,313,14,ink,true);rule(38,47,359,1);
        small(38,76,319,593,18);small(159,735,191,168,12)
      }
      rule(r+225,371,W-39,1.1);
      note(caption(5),r+225,362,375,12);
      small(r+224,404,432,231,15);small(r+76,708,423,149,18);
      bottom()
    }
    saved(()=>{
      g.setTransform(unit,0,0,unit,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';
      g.fillStyle=paper;g.fillRect(0,0,X(W),1000);
      g.textAlign='left';g.textBaseline='alphabetic';
      if(pink)curve();else black()
    })
  }
})();
