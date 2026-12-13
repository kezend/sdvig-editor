// Editable patches are stored in normalized, unrotated sheet coordinates.
// A source always refers to the immutable composited page, not a prior edit.
(()=>{
  'use strict';
  const bound=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const num=(value,fallback)=>Number.isFinite(value)?value:fallback;
  const make=(w,h)=>{
    const c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));
    return c;
  };
  function sourceRect(s,W,H){
    if(!s||!(s.w>0&&s.h>0&&Number.isFinite(s.x+s.y+s.w+s.h)))return null;
    const x=bound(Math.round(s.x*W),0,W),y=bound(Math.round(s.y*H),0,H);
    const w=bound(Math.round((s.x+s.w)*W),0,W)-x,h=bound(Math.round((s.y+s.h)*H),0,H)-y;
    return w>0&&h>0?{x,y,w,h}:null;
  }
  const rgb=c=>'rgb('+c[0]+','+c[1]+','+c[2]+')';
  const diff=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])+Math.abs(a[2]-b[2]);
  // Scan four narrow rings only. Estimate the predominant paper color
  // robustly instead of copying adjacent lines or stretching characters.
  function edgeColors(g,{x,y,w,h},W,H){
    const thick=bound(Math.round(Math.min(W,H)*.0028),1,10);
    const sides=[],buckets=new Map();
    function read(x0,y0,sw,sh,dir){
      if(sw<=0||sh<=0)return;
      const buf=g.getImageData(x0,y0,sw,sh).data;
      const len=dir?sh:sw,depth=dir?sw:sh,points=[];
      const inc=Math.max(1,Math.floor(len/1200));
      for(let i=0;i<len;i+=inc){
        const samples=[];
        for(let j=0;j<depth;j++){
          const k=4*(dir?i*sw+j:j*sw+i);
          samples.push([buf[k],buf[k+1],buf[k+2]]);
        }
        samples.sort((a,b)=>(a[0]+a[1]*2+a[2])-(b[0]+b[1]*2+b[2]));
        const c=samples[depth>>1],key=(c[0]>>4)*256+(c[1]>>4)*16+(c[2]>>4);
        const bin=buckets.get(key)||[0,0,0,0];
        for(let k=0;k<3;k++)bin[k]+=c[k];
        bin[3]++;buckets.set(key,bin);points.push(c);
      }
      sides.push({points,dir});
    }
    read(x,Math.max(0,y-thick),w,Math.min(y,thick),false);
    read(x,y+h,w,Math.min(H-y-h,thick),false);
    read(Math.max(0,x-thick),y,Math.min(x,thick),h,true);
    read(x+w,y,Math.min(W-x-w,thick),h,true);
    let top=[255,255,255,0],max=0;
    for(const bin of buckets.values())if(bin[3]>max){max=bin[3];top=bin}
    const bg=top.slice(0,3).map(v=>Math.round(v/(top[3]||1)));
    return {bg,sides};
  }
  function remove(g,input,rect,o,W,H){
    const {x,y,w,h}=rect;
    if(o.erase==='none')return;
    if(/^#[a-f\d]{6}$/i.test(o.erase)){
      g.fillStyle=o.erase;g.fillRect(x,y,w,h);return;
    }
    const {bg,sides}=edgeColors(input,rect,W,H);
    g.fillStyle=rgb(bg);g.fillRect(x,y,w,h);
    // On a seam, use a secondary color only where the opposite edges
    // agree over a sustained run. Remain strictly within the source box.
    for(const dir of [false,true]){
      const pair=sides.filter(s=>s.dir===dir);
      if(pair.length!==2)continue;
      const a=pair[0].points,b=pair[1].points,len=a.length;
      const minRun=Math.max(2,Math.ceil(len*(o.kind==='text'?.055:.098)));
      let from=0,sum=[0,0,0],n=0;
      for(let i=0;i<=len;i++){
        if(i<len&&diff(a[i],b[i])<48&&diff(a[i],bg)>65){
          if(!n)from=i;
          for(let k=0;k<3;k++)sum[k]+=a[i][k]+b[i][k];n++;
        }else{
          if(n>=minRun){
            g.fillStyle=rgb(sum.map(v=>Math.round(v/(n*2))));
            const start=Math.round(from*(dir?h:w)/len),end=Math.round(i*(dir?h:w)/len);
            if(dir)g.fillRect(x,y+start,w,end-start);else g.fillRect(x+start,y,end-start,h);
          }
          n=0;sum=[0,0,0];
        }
      }
    }
  }


  // Spacing offsets belong to grapheme boundaries, not to pairs of code
  // points. Identical letter combinations can thus be set independently.
  const splitter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('ru',{granularity:'grapheme'}):null;
  function graphemes(text){
    const s=String(text??'').replace(/\r\n?/g,'\n');
    return splitter?Array.from(splitter.segment(s),part=>part.segment):
      (s.match(/\P{M}\p{M}*|\p{M}+/gu)||[]);
  }
  const boundary=(letters,n)=>n>0&&n<letters.length&&letters[n-1]!=='\n'&&letters[n]!=='\n';
  function gapValues(text,raw){
    const out={};
    if(!raw||typeof raw!=='object')return out;
    const letters=graphemes(text);
    for(const [name,value] of Object.entries(raw)){
      const n=Number(name);
      if(Number.isInteger(n)&&boundary(letters,n)&&Number.isFinite(value)&&Math.round(value))
        out[n]=bound(Math.round(value),-1000,4000);
    }
    return out
  }
  // Retain offsets only when BOTH characters of the edited boundary survive.
  function remapGaps(oldText,newText,gaps){
    const a=graphemes(oldText),b=graphemes(newText),out={};
    let pre=0,post=0;
    while(pre<a.length&&pre<b.length&&a[pre]===b[pre])pre++;
    while(post<a.length-pre&&post<b.length-pre&&a[a.length-1-post]===b[b.length-1-post])post++;
    for(const [name,value] of Object.entries(gaps)){
      const n=+name;
      if(n<pre)out[n]=value;
      else if(n>a.length-post)out[n+b.length-a.length]=value;
    }
    return out
  }
  const charMeasure=new Map();
  let measureContext;
  function gapFont(o,px){
    const name=({sans:'Onest',mono:'JetBrains Mono',serif:'Literata'})[o.font]||o.font;
    return typeof faceFor==='function'?fontCSS(faceFor(name,o.bold?700:400),px):(o.bold?'700 ':'400 ')+px+'px Onest, sans-serif'
  }
  // Measure each advance and kerning correction at 100 px. A local movement
  // is added once, immediately before the right-hand glyph. Explicit and
  // automatic breaks never pass the adjustment to an unrelated next line.
  function gapPlan(o,maxW=Infinity){
    const letters=graphemes(o.text),font=gapFont(o,100);
    const g=measureContext??=make(1,1).getContext('2d');
    g.font=font;g.textBaseline='alphabetic';g.textAlign='left';
    if('fontKerning'in g)g.fontKerning='normal';
    if('letterSpacing'in g)g.letterSpacing='0px';
    const track=bound(num(o.tracking,0),-.49,4)*100;
    function measure(str){
      const key=font+'|'+str;
      if(!charMeasure.has(key)){
        if(charMeasure.size>12000)charMeasure.clear();
        const m=g.measureText(str);
        charMeasure.set(key,{w:m.width,L:-(m.actualBoundingBoxLeft||0),R:m.actualBoundingBoxRight??m.width,up:m.actualBoundingBoxAscent||0,down:m.actualBoundingBoxDescent||0})
      }
      return charMeasure.get(key)
    }
    const rows=[];let row;
    const begin=()=>{row={items:[],L:Infinity,R:-Infinity,up:0,down:0,span:0};rows.push(row)};
    begin();
    let chunk=[];
    function flush(){
      if(!chunk.length)return;
      const w=chunk.reduce((n,c)=>n+c.m.w+c.pre,0);
      if(row.items.length&&row.advance+w>maxW&&!chunk[0].space&&!chunk[0].delta)begin();
      for(const item of chunk){
        if(row.items.length&&row.advance+item.pre+item.m.w>maxW&&!item.space&&!item.delta)begin();
        item.x=row.items.length?row.advance+item.pre:0;
        row.advance=item.x+item.m.w;
        row.items.push(item);
      }
      chunk=[]
    }
    for(let i=0;i<letters.length;i++){
      const c=letters[i];
      if(c==='\n'){flush();begin();continue}
      const ch=c==='\t'?'    ':c,m=measure(ch),space=/^\s+$/u.test(ch);
      const prev=chunk.at(-1)||row.items.at(-1);
      if(space&&chunk.length&&!chunk.at(-1).space)flush();
      const kern=prev?measure(prev.ch+ch).w-prev.m.w-m.w:0;
      const delta=prev?bound(num(o.gaps?.[i],0),-1000,4000)/10:0;
      chunk.push({i,ch,m,space,delta,pre:prev?track+kern:0});
      if(space)flush();
    }
    flush();
    const leading=bound(num(o.leading,1.12),.04,8)*100;
    let span=1,top=Infinity,bottom=-Infinity;
    rows.forEach((line,j)=>{
      let offset=0;
      line.items.forEach((item,i)=>{
        if(i)offset+=item.delta;
        item.x+=offset;
        if(item.space)return;
        const m=item.m;
        line.L=Math.min(line.L,item.x+m.L);line.R=Math.max(line.R,item.x+m.R);
        line.up=Math.max(line.up,m.up);line.down=Math.max(line.down,m.down)
      });
      if(line.L===Infinity){line.L=line.R=0;line.up=73}
      line.span=line.R-line.L;
      span=Math.max(span,line.span);top=Math.min(top,j*leading-line.up);
      bottom=Math.max(bottom,j*leading+line.down)
    });
    return {letters,font,rows,span,top,height:Math.max(1,bottom-top),leading}
  }
  function spacedType(g,o,w,h,H){
    const scale=bound(num(o.size,.034),.0001,10)*H/100;
    const p=gapPlan(o,o.fit?Infinity:w/scale);
    let sx=.995*w/p.span,sy=.995*h/p.height;
    if(!o.fit||p.rows.length>1)sx=sy=Math.min(sx,sy,o.fit?Infinity:scale);
    const dx=o.align==='right'?1:o.align==='center'?.5:0;
    g.font=p.font;g.textAlign='left';g.textBaseline='alphabetic';
    if('letterSpacing'in g)g.letterSpacing='0px';
    g.fillStyle=/^#[a-f\d]{6}$/i.test(o.color)?o.color:'#111111';
    g.translate(0,o.fit?(h-sy*p.height)/2:0);g.scale(sx,sy);
    p.rows.forEach((line,j)=>{
      const x=dx*(w/sx-line.span)-line.L,y=j*p.leading-p.top;
      for(const c of line.items)if(!c.space)g.fillText(c.ch,c.x+x,y)
    })
  }
  Object.assign(window,{gapValues,gapPlan,gapFont,remapGaps});

  // Work at one fixed em for every preview and for high-resolution export.
  function typeset(g,o,w,h,H){
    if(o.gaps&&Object.keys(o.gaps).length)return spacedType(g,o,w,h,H);
    const str=String(o.text??'').replace(/\r\n?/g,'\n').replace(/\t/g,'    ');
    if(!str.trim())return;
    const family=o.font==='serif'?'Georgia, "Times New Roman", serif':
      o.font==='mono'?'Menlo, Consolas, monospace':'Onest, Arial, sans-serif';
    const EM=100,extra=bound(num(o.tracking,0),-.49,4)*EM;
    g.font=typeof faceFor==='function'?fontCSS(faceFor(({sans:'Onest',mono:'JetBrains Mono',serif:'Literata'})[o.font]||o.font,o.bold?700:400),EM):(o.bold?'700 ':'400 ')+EM+'px '+family;
    g.fillStyle=/^#[a-f\d]{6}$/i.test(o.color)?o.color:'#111111';
    g.textAlign='left';g.textBaseline='alphabetic';
    if('fontKerning' in g)g.fontKerning='normal';
    const manual=extra!==0&&!('letterSpacing' in g);
    if(!manual&&'letterSpacing' in g)g.letterSpacing=extra+'px';
    const width=s=>g.measureText(s).width+(manual?extra*Math.max(0,Array.from(s).length-1):0);
    const scale=bound(num(o.size,.034),.0001,10)*H/EM,fit=!!o.fit;
    const leading=bound(num(o.leading,1.12),.04,8)*EM;
    const rows=[],maxW=w/scale;
    for(const paragraph of str.split('\n')){
      if(fit||width(paragraph)<=maxW){rows.push(paragraph);continue}
      let line='';
      for(let token of paragraph.match(/\S+\s*|\s+/gu)||[]){
        if(line&&width((line+token).trimEnd())>maxW){rows.push(line.trimEnd());line=''}
        if(width(token.trimEnd())>maxW){
          for(const ch of token.trimEnd()){
            if(line&&width(line+ch)>maxW){rows.push(line);line=''}
            line+=ch;
          }
          token=token.slice(token.trimEnd().length);
        }
        line+=token;
        if(rows.length*leading>h/scale+2*EM)break;
      }
      rows.push(line.trimEnd());
      if(rows.length*leading>h/scale+2*EM)break;
    }
    const metrics=rows.map(s=>{
      const m=g.measureText(s);
      const L=-(m.actualBoundingBoxLeft||0);
      const R=(m.actualBoundingBoxRight||m.width)+(manual?extra*Math.max(0,Array.from(s).length-1):0);
      return {L,span:Math.max(0,R-L),up:m.actualBoundingBoxAscent||73,down:m.actualBoundingBoxDescent||0}
    });
    let widthMax=1,top=Infinity,base=-Infinity;
    metrics.forEach((m,i)=>{
      widthMax=Math.max(widthMax,m.span);
      top=Math.min(top,i*leading-m.up);base=Math.max(base,i*leading+m.down);
    });
    const height=Math.max(1,base-top);
    let sx=scale,sy=scale;
    if(fit){
      const inset=.995;
      sx=inset*w/widthMax;sy=inset*h/height;
      if(rows.length>1)sx=sy=Math.min(sx,sy);
    }
    const dx=o.align==='right'?1:o.align==='center'?.5:0;
    const dy=fit?(h-sy*height)/2:0;
    g.translate(0,dy);g.scale(sx,sy);
    rows.forEach((s,i)=>{
      if(!s)return;
      const m=metrics[i],x=dx*(w/sx-m.span)-m.L,y=i*leading-top;
      if(!manual){g.fillText(s,x,y);return}
      let pen=x,prev='';
      for(const c of s){
        if(prev)pen+=g.measureText(prev+c).width-g.measureText(c).width+extra;
        g.fillText(c,pen,y);prev=c;
      }
    });
  }
  function imagePatch(g,o,src,rect,w,h){
    const zoom=bound(num(o.crop,100),100,400)/100;
    let {x,y,w:sw,h:sh}=rect;
    if(o.asset||zoom>1||o.panX||o.panY){
      const k=Math.min(sw/w,sh/h)/zoom;
      x+=(sw-w*k)*(.5+bound(num(o.panX,0),-100,100)/200);
      y+=(sh-h*k)*(.5+bound(num(o.panY,0),-100,100)/200);
      sw=w*k;sh=h*k;
    }
    if(!hasFX(o)){
      g.drawImage(src,x,y,sw,sh,0,0,w,h);return;
    }
    withFX(g,o,w,h,(c,tw,th)=>c.drawImage(src,x,y,sw,sh,0,0,tw,th));
  }
  const hasFX=o=>num(o.contrast,100)!==100||!!o.gray||!!o.grain;
  // For type, filter the ink on an isolated transparent canvas. The alpha
  // channel remains untouched so the margins can never obscure other layers.
  function withFX(g,o,w,h,draw){
    const m=Math.min(1,8192/Math.max(w,h),Math.sqrt(25e6/(w*h)));
    const patch=make(w*m,h*m),c=patch.getContext('2d',{willReadFrequently:true});
    c.save();draw(c,patch.width,patch.height);c.restore();
    const contrast=bound(num(o.contrast,100),0,200)/100,gray=bound(num(o.gray,0),0,100)/100;
    const grain=bound(num(o.grain,0),0,100)/100;
    const raster=c.getImageData(0,0,patch.width,patch.height),d=raster.data;
    let hash=0x5749c3;
    for(let i=0;i<d.length;i+=4){
      let r=d[i],a=d[i+1],b=d[i+2],L=(r*.25+a*.65+b*.10)*gray;
      if(grain){hash^=hash<<13;hash^=hash>>>17;hash^=hash<<5}
      const noise=grain*((hash&255)+(hash>>>8&255)-255)*.35;
      d[i]=((1-gray)*r+L-127.5)*contrast+127.5+noise;
      d[i+1]=((1-gray)*a+L-127.5)*contrast+127.5+noise;
      d[i+2]=((1-gray)*b+L-127.5)*contrast+127.5+noise;
    }
    c.putImageData(raster,0,0);g.drawImage(patch,0,0,w,h);
    patch.width=patch.height=1;
  }
  window.drawObjects=function(sheet,objects=[],assets={}){
    const W=sheet.width,H=sheet.height,out=make(W,H),g=out.getContext('2d'),input=sheet.getContext('2d');
    g.drawImage(sheet,0,0);
    const list=[];
    for(const o of objects||[]){
      if(!o)continue;
      const rect=sourceRect(o.source,W,H);
      let asset=null;
      if(o.asset)asset=assets instanceof Map?assets.get(o.asset):assets?.[o.asset];
      if(asset&&(!(asset.naturalWidth??asset.width)||!(asset.naturalHeight??asset.height)))asset=null;
      if(!asset&&o.asset&&!o.hide)continue;
      if(rect)remove(g,input,rect,o,W,H);
      if(!o.hide&&o.alpha!==0)list.push({o,rect,asset});
    }
    for(const {o,rect,asset} of list){
      let x=o.x*W,y=o.y*H,w=o.w*W,h=o.h*H;
      if(!(w>0&&h>0&&Number.isFinite(x+y+w+h)))continue;
      const rewrite=o.kind==='text'&&(o.rewrite||!rect);
      if(rect&&!rewrite&&!asset&&!o.angle){
        if(Math.abs(o.w-o.source.w)<1e-8)w=rect.w;
        if(Math.abs(o.h-o.source.h)<1e-8)h=rect.h;
        x=Math.round(x);y=Math.round(y);
      }
      g.save();
      try{
        g.globalAlpha=bound(num(o.alpha,100)/100,0,1);
        if(o.angle){g.translate(x+w/2,y+h/2);g.rotate(num(o.angle,0)*Math.PI/180);g.translate(-w/2,-h/2)}
        else g.translate(x,y);
        g.beginPath();g.rect(0,0,w,h);g.clip();
        if(rewrite){
          if(hasFX(o))withFX(g,o,w,h,(c,tw,th)=>{c.scale(tw/w,th/h);typeset(c,o,w,h,H)});
          else typeset(g,o,w,h,H);
        }
        else if(asset)imagePatch(g,o,asset,{x:0,y:0,w:asset.naturalWidth??asset.width,h:asset.naturalHeight??asset.height},w,h);
        else if(rect)imagePatch(g,o,sheet,rect,w,h);
      }finally{g.restore()}
    }
    return out;
  }
})();
