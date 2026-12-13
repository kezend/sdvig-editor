/* Object picking for the source and the reference layouts. Replay only the
   composition callbacks on a private 2D context; never patch a live canvas. */
const traceObjects=(()=>{
  const page={x:0,y:0,w:1,h:1};
  const overlap=(a,b)=>{
    const x=Math.max(a.x,b.x),y=Math.max(a.y,b.y);
    const w=Math.min(a.x+a.w,b.x+b.w)-x,h=Math.min(a.y+a.h,b.y+b.h)-y;
    return w>1e-7&&h>1e-7?{x,y,w,h}:null;
  };
  const area=r=>r?r.w*r.h:0;
  const hex=(r,g,b)=>'#'+[r,g,b].map(n=>Math.round(Math.min(255,Math.max(n,0))).toString(16).padStart(2,'0')).join('');
  const rgb=str=>{
    const c=String(str||'').trim().toLowerCase();
    if(/^#[a-f0-9]{6,8}$/.test(c))return [1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
    if(/^#[a-f0-9]{3,4}$/.test(c))return [1,2,3].map(i=>parseInt(c[i]+c[i],16));
    if(/^rgba?\(/.test(c))return c.match(/[\d.]+/g).slice(0,3).map(Number);
    return c==='white'?[255,255,255]:[0,0,0];
  };
  function screen(ink,base) {
    const c=rgb(base),t=rgb(ink);
    return hex(...c.map((a,i)=>a+(255-a)*t[i]/255));
  }
  const sourceCache=new WeakMap();
  function original(input) {
    const {canvas:src,lines=[],images=[]}=input;
    const cached=sourceCache.get(input);
    if(cached&&cached.src===src&&cached.lines===lines&&cached.images===images)return cached.result;
    const z=Math.min(1,1550/Math.max(src.width,src.height)),sample=canvas(src.width*z,src.height*z);
    const w=sample.width,h=sample.height,g=sample.getContext('2d',{willReadFrequently:true});
    g.drawImage(src,0,0,w,h);
    const data=g.getImageData(0,0,w,h).data;
    sample.width=sample.height=1;
    // Estimate paper polarity within the line itself; the two leaves of a
    // spread may use opposite colours. Avoid reading back for each glyph.
    function ink(q) {
      const l=Math.max(0,Math.floor(q.x*w)),t=Math.max(0,Math.floor(q.y*h)),
        r=Math.min(w,Math.ceil((q.x+q.w)*w)),b=Math.min(h,Math.ceil((q.y+q.h)*h));
      const step=Math.max(1,Math.floor(Math.sqrt((r-l)*(b-t)/3500)));
      const bins=new Uint32Array(16);
      let min=999,max=-1,lo=0,hi=0;
      for(let y=t;y<b;y+=step)for(let x=l;x<r;x+=step) {
        const i=(y*w+x)*4,v=(data[i]*3+data[i+1]*6+data[i+2])*.1;
        bins[v>>4]++;
        if(v<min){min=v;lo=i}
        if(v>max){max=v;hi=i}
      }
      const dark=bins.indexOf(Math.max(...bins))<8;
      const i=dark?hi:lo;
      if(max-min<15)return dark?'#ffffff':'#000000';
      const parts=[data[i],data[i+1],data[i+2]];
      return Math.max(...parts)-Math.min(...parts)<12?(dark?'#ffffff':'#000000'):hex(...parts);
    }
    const result=images.map(a=>({...a,type:'image',crop:{x:a.x,y:a.y,w:a.w,h:a.h},angle:0}));
    for(const q of lines){
      if(!q.text?.trim()||!(q.w>0&&q.h>0))continue;
      const vert=q.text.length>2&&q.h*h>q.w*w*1.64;
      result.push({...q,type:'text',font:q.font||'sans',bold:!!q.bold,
        color:q.color||ink(q),angle:q.angle??(vert?-90:0),fontSize:q.fontSize||(vert?q.w*w/h:q.h)/1.07});
    }
    if(!result.length)result.push({...page,type:'image',angle:0,crop:{...page}});
    sourceCache.set(input,{result,src,lines,images});return result;
  }
  function replay(input,p,seed) {
    const scale=Math.min(1,1080/Math.max(input.canvas.width,input.canvas.height));
    const src=canvas(input.canvas.width*scale,input.canvas.height*scale);
    const W=src.width,H=src.height;
    src.getContext('2d').drawImage(input.canvas,0,0,W,H);
    const mock=canvas(W,H),ctx=mock.getContext('2d',{willReadFrequently:true});
    let clip=page,path=null;
    const stack=[],out=[];
    function box(x,y,w,h){
      const m=ctx.getTransform();
      const X=(x*m.a+y*m.c+m.e)/W,Y=(x*m.b+y*m.d+m.f)/H;
      const a=w*m.a/W,b=w*m.b/H,c=h*m.c/W,d=h*m.d/H;
      return {x:X+Math.min(0,a)+Math.min(0,c),y:Y+Math.min(0,b)+Math.min(0,d),
        w:Math.abs(a)+Math.abs(c),h:Math.abs(b)+Math.abs(d),
        angle:Math.atan2(m.b,m.a)*180/Math.PI,uw:Math.abs(w)*Math.hypot(m.a,m.b)/W,
        uh:Math.abs(h)*Math.hypot(m.c,m.d)/H};
    }
    function capture(r,info){
      if(!clip||!Number.isFinite(r.x+r.y+r.w+r.h))return;
      const bounds=overlap(r,clip);
      if(!bounds||bounds.w*W<.2||bounds.h*H<.2)return;
      out.push({...r,...bounds,...info});
    }
    function text(stroke,s,x,y,maxWidth) {
      if(!String(s).trim())return;
      const m=ctx.measureText(s),font=ctx.font,
        sz=parseFloat(font.match(/([\d.]+)px/)?.[1])||10,
        ratio=maxWidth?Math.min(1,maxWidth/Math.max(m.width,.001)):1;
      const left=m.actualBoundingBoxLeft??0;
      const right=m.actualBoundingBoxRight??m.width;
      const ascent=m.actualBoundingBoxAscent||sz*.75,descent=m.actualBoundingBoxDescent??sz*.18;
      const r=box(x-left*ratio,y-ascent,Math.max(.05,right+left)*ratio,Math.max(.05,ascent+descent));
      const mat=ctx.getTransform();
      capture(r,{type:'text',text:String(s),fontSize:sz*Math.hypot(mat.c,mat.d)/H,
        font:typeFiles.find(f=>font.includes(f.alias)&&f.alias!=='Onest')?.family||'sans',
        bold:/\b(?:[5-9]00|bold)\b/i.test(font),color:hex(...rgb(stroke?ctx.strokeStyle:ctx.fillStyle)),
        ...(stroke?{stroke:true}:{})});
    }
    // The outline's right-hand glyph consists of an off-screen column
    // clipped by a letter. Reproduce its word wrap, then intersect each
    // row with the ink surviving the mask. Do not select the whole overlay.
    function maskedRows(c){
      const words=(input.lines||[]).map(l=>l.text||'').join(' ').trim().split(/\s+/u).filter(Boolean);
      if(!words.length)return;
      const data=c.getContext('2d').getImageData(0,0,W,H).data;
      const span=1000*W/H,spread=span>1130,F=span/(spread?2:1),len=F*(spread?.916:.59)+12;
      const lineH=6.2+3.9*(1-p.outline),em=lineH*.91;
      let index=3;
      ctx.save();ctx.font='400 100px Onest, "Helvetica Neue", Arial, sans-serif';
      const cache=new Map();
      function measure(s){
        if(!cache.has(s))cache.set(s,ctx.measureText(s).width/100);
        return cache.get(s);
      }
      const gap=measure(' ');
      for(let j=0;j<Math.ceil(1000/lineH);j++){
        let row='',total=0;
        while(row.length<350) {
          const word=words[index%words.length],width=total+(row?gap:0)+measure(word);
          if(row&&width>len/em)break;
          row+=(row?' ':'')+word;total=width;index++;
        }
        let x0=W,x1=-1;
        const y0=Math.floor(H*j*lineH/1000),y1=Math.min(H,Math.ceil(H*(j+1)*lineH/1000));
        for(let y=y0;y<y1;y++)for(let x=0;x<W;x++){
          if(data[(y*W+x)*4+3]>23){x0=Math.min(x0,x);x1=Math.max(x1,x)}
        }
        if(x1>x0)capture(box(x0*span/W,y0*1000/H,(x1-x0+1)*span/W,(y1-y0)*1000/H),
          {type:'text',text:row,fontSize:em/1000,font:'sans',bold:false,color:'#141418'});
      }
      ctx.restore();
    }
    function image(c,...a){
      const v=a.length===8?a.slice(4):a.length===4?a:[...a,c.width,c.height];
      const r=box(...v);
      // Exclude page-size texture plates and intermediate compositing layers.
      if(c!==src&&p.outline&&ctx.globalAlpha===1&&c.width===W&&c.height===H&&a.length===4){maskedRows(c);return}
      if(c!==src&&r.w>.89&&r.h>.89){
        if(p.outline&&ctx.globalAlpha===1&&c.width===W&&c.height===H&&Math.abs(r.x)<.0001&&Math.abs(r.y)<.0001)maskedRows(c);
        return;
      }
      const crop=a.length===8?{x:a[0]/c.width,y:a[1]/c.height,w:a[2]/c.width,h:a[3]/c.height}:{...page};
      capture(r,{type:'image',crop});
    }
    const hooks={
      save(){stack.push(clip);ctx.save()},restore(){if(stack.length)clip=stack.pop();ctx.restore()},
      beginPath(){path=null},rect(...a){path=box(...a)},clip(){if(path&&clip)clip=overlap(path,clip)},
      fillText:(...a)=>text(false,...a),strokeText:(...a)=>text(true,...a),
      drawImage:image,fillRect(){},strokeRect(){},stroke(){},fill(){}
    };
    const dry=new Proxy(ctx,{
      get(g,k){if(Object.hasOwn(hooks,k))return hooks[k];const f=g[k];return typeof f==='function'?f.bind(g):f},
      set(g,key,val){g[key]=val;return true}
    });
    const lines=input.lines||[],images=(input.images||[]).filter(o=>o.w>.013&&o.h>.013).slice().sort((a,b)=>area(b)-area(a));
    const run=(fn,mode)=>{dry.save();try{fn(typeContext(dry,p._settings),src,lines,images,mode,seed)}finally{dry.restore()}};
    try {
      if(p._stage!=null){
        const s=p._settings;
        if(p._stage==='move')movePlans(dry,{canvas:src,lines,images},s,stageAmount(s));
        else renderStageTo(dry,{canvas:src,lines,images},s,p._stage,stageAmount(s));
      }else if(Number.isInteger(p.plateId))makePrint(dry,src,lines,images,p.plateId,seed,p._settings);
      if(p.radial||p.press||p.margin||p.path)run(window.editorial,p);
      if(p.chain||p.play||p.sleep)run(window.collage,{...p,hand:0});
      // Stacked specimen modes are normally painted on separate full-size
      // layers. Replay each on the private context to retain its text data.
      for(const key of ['specimen','outline','wrap'])if(p[key])run(window.specimen,{[key]:p[key]});
      const photos=['lens','cascade','tiles','splice','fan'].filter(k=>p[k]);
      if(photos.length){
        const state=fresh(Object.fromEntries(photos.map(k=>[k,p[k]*100])),seed);
        paint({canvas:src,lines,images},state,{width:W,height:H,getContext:()=>dry});
      }
    } finally{mock.width=mock.height=src.width=src.height=1}
    return out;
  }
  // Capture the same A/B cells as mixBase. For split lines use the largest
  // visible contiguous fragment as the handle, retaining its original text.
  function fragments(items,cells) {
    const result=[];
    for(const o of items) {
      const parts=[];
      for(const c of cells){
        const b=overlap(o,c);if(!b)continue;
        b.x+=c.dx;
        const sibling=parts.find(a=>Math.abs(a.dx-c.dx)<1e-6&&
          ((Math.abs(a.y-b.y)<1e-6&&Math.abs(a.h-b.h)<1e-6&&Math.abs(a.x+a.w-b.x)<1e-5)||
           (Math.abs(a.x-b.x)<1e-6&&Math.abs(a.w-b.w)<1e-6&&Math.abs(a.y+a.h-b.y)<1e-5)));
        if(sibling){
          sibling.w=Math.max(sibling.w,b.x+b.w-sibling.x);sibling.h=Math.max(sibling.h,b.y+b.h-sibling.y);
        }else parts.push({...b,dx:c.dx});
      }
      const best=parts.sort((a,b)=>area(b)-area(a))[0];
      if(best&&area(best)>area(o)*.028){
        const {x,y,w,h}=best;result.push({...o,x,y,w,h});
      }
    }
    return result;
  }
  function mix(a,b,s,W,H) {
    const z=s.mix/100;
    if(s.method==='seam')return [...fragments(a,[{x:0,y:0,w:1-z,h:1,dx:0}]),...fragments(b,[{x:1-z,y:0,w:z,h:1,dx:0}])];
    if(s.method==='fade')return z<.5?[...b,...a]:[...a,...b];
    const r=random32(s.seed+74),cols=5,rows=13,A=[],B=[];
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const x=i/cols,y=j/rows,w=1/cols,h=1/rows,k=clamp((z-r()*.67)/.33);
      if(k<1)A.push({x:x+w*k,y,w:w*(1-k),h,dx:0});
      if(k>0)B.push({x,y,w:w*k,h,dx:0})
    }
    return [...fragments(a,A),...fragments(b,B)];
  }
  return function traceObjects(input,s) {
    const W=input.canvas.width,H=input.canvas.height;
    const seed=s.seed>>>0||1;
    const setup=layoutSettings(s);
    if(s!==setup)s={...setup,power:Math.min(200,s.power*setup.layoutLevel)};
    const p=effectLevels(s);
    p.protect=readingOn(s);const raw=()=>original(input);
    function fromRef(id){
      if(!id||!REFS[id])return raw();
      if(id===7)return raw();
      const ink=REFS[id][2];
      const a=replay(input,{_stage:id,_settings:s,outline:id===10?.87:0},seed);
      return ink?a.map(o=>o.color?{...o,color:screen(stageInk('#000000',ink,clamp(stageAmount(s))),o.color)}:o):a
    }
    let objects=[];
    if(!s.power)objects=raw();
    else if(!s.mix||s.a===s.b)objects=fromRef(s.a);
    else if(s.mix>=100)objects=fromRef(s.b);
    else if(!s.a||!s.b)objects=fromRef(s.a||s.b);
    else if(s.method==='move'){
      if(s.a===7||s.b===7){
        const first=s.a===7;
        s={...s,power:s.power*(first?s.mix/100:1-s.mix/100)};
        objects=fromRef(first?s.b:s.a)
      }else objects=replay(input,{_stage:'move',_settings:s},seed)
    }else objects=mix(fromRef(s.a),fromRef(s.b),s,W,H);
    if(p.lens||p.cascade||p.tiles||p.splice||p.fan)objects=[...objects,...replay(input,p,seed)];
    const angle=p.angle*1.2,z=(1-p.air*.83)*(1+p.zoom*1.95),co=Math.cos(angle),si=Math.sin(angle);
    const a=co*z,b=si*z,c=(co*p.skew*.93-si)*z,d=(si*p.skew*.93+co)*z;
    const dx=W*(.5+p.offsetX*.84),dy=H*(.5+p.offsetY*.84);
    const fw=s.size?.[0]||W,fh=s.size?.[1]||H;
    const [tx,ty,tw,th]=containBox(W,H,fw,fh,s.fit||'contain');
    const fx=tw/fw,fy=th/fh;
    const out=[];
    function project(o,original=false){
      let {x,y,w,h}=o;
      const A=original?1:a,B=original?0:b,C=original?0:c,D=original?1:d;
      let colScale=1;
      if(!original&&(p.columns||p.seam)){
        const n=p.columns?2+Math.ceil(p.columns*8):2;
        const i=Math.min(n-1,Math.floor((x+w*.5)*n)),r=random32(seed+Math.imul(12,198491317));
        for(let j=0;j<i;j++)r();
        colScale=1-.36*Math.abs(p.seam);
        x+=(i<n/2?-1:1)*p.seam*.18;
        y=y*colScale+(r()-.5)*p.columns*.93+(1-colScale)*.5;h*=colScale;
      }
      const X=(x-.5)*W,Y=(y-.5)*H;
      const left=((original?W*.5:dx)+A*X+C*Y+Math.min(0,A*w*W)+Math.min(0,C*h*H))/W;
      const top=((original?H*.5:dy)+B*X+D*Y+Math.min(0,B*w*W)+Math.min(0,D*h*H))/H;
      let hit=overlap({x:left,y:top,w:Math.abs(A*w)+Math.abs(C*h*H/W),h:Math.abs(B*w*W/H)+Math.abs(D*h)},page);
      if(!hit)return;
      if(s.mask){
        const centerInside=hit.x+hit.w/2>=s.mask.x&&hit.x+hit.w/2<=s.mask.x+s.mask.w&&hit.y+hit.h/2>=s.mask.y&&hit.y+hit.h/2<=s.mask.y+s.mask.h;
        if((centerInside===(s.mask.mode==='inside'))===original)return;
      }
      const r=overlap({x:tx/fw+hit.x*fx,y:ty/fh+hit.y*fy,w:hit.w*fx,h:hit.h*fy},page);
      if(!r)return;
      const theta=(o.angle||0)*Math.PI/180,sn=Math.sin(theta),cs=Math.cos(theta);
      const ux=(A*cs+C*sn*colScale)*tw/W,uy=(B*cs+D*sn*colScale)*th/H;
      const vx=(-A*sn+C*cs*colScale)*tw/W,vy=(-B*sn+D*cs*colScale)*th/H;
      const magX=Math.hypot(ux,uy),magY=Math.hypot(vx,vy);
      const result={...o,...r,angle:Math.atan2(uy,ux)*180/Math.PI,
        uw:(o.uw?o.uw*W:Math.abs(cs)>.7?o.w*W:o.h*H)*magX/fw,
        uh:(o.uh?o.uh*H:Math.abs(cs)>.7?o.h*H:o.w*W)*magY/fh};
      if(o.type==='text'){
        result.fontSize=o.fontSize*H*magY/fh;
        let color=o.color;
        if(!original&&p.negative)color=hex(...rgb(color).map(u=>u+(255-2*u)*p.negative));
        result.color=s.ink?screen(s.ink,color):color;
      }
      out.push(result);
    }
    for(const o of objects)project(o);
    if(s.mask)for(const o of raw())project(o,true);
    return out;
  };
})();
window.traceObjects=traceObjects;
