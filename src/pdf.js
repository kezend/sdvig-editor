// Inlined by tools/pdf_bundle.py. PDF.js, its module worker and all auxiliary
// resources are embedded. Keep the original input usable for subsequent saves.
function unpackPDFResource(name) {
  const s = Object.hasOwn(pdfAssets, name) && pdfAssets[name];
  if (!s) throw new Error('Не найден ресурс PDF ' + name);
  if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(s);
  const raw = atob(s);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

class LocalPDFData {
  async fetch({filename}) { return unpackPDFResource(filename); }
}

let pdfReady;
function loadPDFEngine() {
  if (pdfReady) return pdfReady;
  return pdfReady = (async () => {
    const moduleUrl = name => URL.createObjectURL(
      new Blob([unpackPDFResource(name)], {type:'text/javascript'})
    );
    const main = moduleUrl('pdf.min.mjs');
    try {
      const lib = await import(main);
      // One worker URL for the lifetime of this self-contained document.
      lib.GlobalWorkerOptions.workerSrc = moduleUrl('pdf.worker.min.mjs');
      return lib;
    } finally {
      URL.revokeObjectURL(main);
    }
  })();
}

function pdfBox(x0, y0, x1, y1) {
  const x = Math.max(0, x0), y = Math.max(0, y0);
  const w = Math.min(1, x1) - x, h = Math.min(1, y1) - y;
  if (w > 0 && h > 0 && Number.isFinite(w+h)) return {x,y,w,h};
  return null;
}

// PDF.js records three corners after transforms and clipping. A rotated
// parallelogram's fourth corner can be an extremum on either axis.
function imageRegions(coords) {
  const boxes = [];
  if (!coords) return boxes;
  for (let i=0; i+5 < coords.length; i+=6) {
    const a=coords[i], b=coords[i+1], c=coords[i+2], d=coords[i+3],
          e=coords[i+4], f=coords[i+5], g=c+e-a, h=d+f-b;
    const box = pdfBox(Math.min(a,c,e,g),Math.min(b,d,f,h),Math.max(a,c,e,g),Math.max(b,d,f,h));
    if (box) boxes.push(box);
  }
  return boxes;
}


// Resolve the actual image operators while PDF.js still owns their decoded
// buffers. A placed photograph has its own canvas, never a page crop.
// This small adapter targets the bundled PDF.js 5.6 renderer. No prototypes,
// operator arrays or reusable PDF.js data are changed.
function imageCollector(lib,canvas,captureInk=true) {
  const {OPS:op,Util}=lib,placements=[],groups=[],inks=[];
  let maskDepth=0,artwork=false;
  const mat=ctx=>{const m=ctx.getTransform();return [m.a,m.b,m.c,m.d,m.e,m.f]};
  const W=canvas.width,H=canvas.height;
  function capture(task,i) {
    const run=task?._internalRenderTask;
    if (!run?.gfx) return;
    const fn=run.operatorList.fnArray[i];
    if (fn===op.beginGroup) {
      const mask=!!run.operatorList.argsArray[i][0]?.smask;
      groups.push(mask); if(mask)maskDepth++;
      return;
    }
    if(fn===op.endGroup){if(groups.pop())maskDepth--;return}
    if (maskDepth)return;
    const g=run.gfx;
    if(captureInk&&g.contentVisible&&(fn===op.showText||fn===op.showSpacedText)){
      const state=g.current,mode=state.textRenderingMode&3,stroke=mode===1;
      const ink=stroke?state.strokeColor:state.fillColor;
      if(mode===3||!(stroke?state.strokeAlpha:state.fillAlpha)||typeof ink!=='string'||!/^#[0-9a-f]{6}$/i.test(ink))return;
      const glyphs=run.operatorList.argsArray[i]?.[0];
      let count=0;
      if(glyphs)for(const glyph of glyphs)if(glyph?.unicode?.trim())count++;
      if(!count)return;
      const base=mat(g.ctx);
      const tm=state.textMatrix?Util.transform(base,state.textMatrix):base;
      const x=state.x,y=state.y+state.textRise;
      const pos=[tm[0]*x+tm[2]*y+tm[4],tm[1]*x+tm[3]*y+tm[5]];
      for(let n=(g.groupStack?.length||0)-1;n>=0;n--)Util.applyTransform(pos,mat(g.groupStack[n]));
      inks.push({x:pos[0]/W,y:pos[1]/H,ink:ink.toLowerCase(),count});
      return;
    }
    if(!artwork&&g.contentVisible){
      // White stationery alone is not an illustration. Most text-heavy
      // books paint one white rectangle per page; these need no extra pass.
      const paint=fn===op.constructPath?run.operatorList.argsArray[i][0]:fn;
      if(paint===op.shadingFill||paint===op.rawFillPath)artwork=true;
      if(paint>=op.stroke&&paint<=op.closeEOFillStroke){
        const fill=paint!==op.stroke&&paint!==op.closeStroke;
        const stroke=paint!==op.fill&&paint!==op.eoFill;
        artwork=!!((fill&&g.current.fillAlpha&&g.current.fillColor!=='#ffffff')||
                     (stroke&&g.current.strokeAlpha&&g.current.strokeColor!=='#ffffff'));
      }
    }
    if (fn<op.paintImageMaskXObject||fn>op.paintSolidColorImageMask)return;
    if(!g.contentVisible)return;
    const args=run.operatorList.argsArray[i]||[];
    const transform=mat(g.ctx),clip=g.current.clipBox;
    // Transparency groups run in offset child canvases.
    let outer=[1,0,0,1,0,0];
    for(const parent of g.groupStack||[])outer=Util.transform(outer,mat(parent));
    const xOffset=outer[4],yOffset=outer[5];
    function add(local,raw,sub=-1,sourceW,sourceH){
      const place=local?Util.transform(transform,local):transform;
      const [a,b,c,d,x,y]=place;
      const l=x+Math.min(0,a)+Math.min(0,c),t=y+Math.min(0,b)+Math.min(0,d);
      const r=l+Math.abs(a)+Math.abs(c),bottom=t+Math.abs(b)+Math.abs(d);
      const x0=Math.max(0,Math.max(l,clip[0])+xOffset),x1=Math.min(W,Math.min(r,clip[2])+xOffset);
      const y0=Math.max(0,Math.max(t,clip[1])+yOffset),y1=Math.min(H,Math.min(bottom,clip[3])+yOffset);
      if(!(x1>x0&&y1>y0))return;
      const data=typeof raw==='string'?(raw.startsWith('g_')?g.commonObjs:g.objs).get(raw):raw;
      const sw=sourceW||data?.width||0,sh=sourceH||data?.height||0;
      const simple=!!data&&(fn===op.paintImageXObject||fn===op.paintInlineImageXObject||fn===op.paintImageXObjectRepeat)
        &&!groups.length&&!g.inSMaskMode&&!g.current.activeSMask&&g.current.fillAlpha===1
        &&g.current.transferMaps==='none'&&a>0&&d<0&&Math.abs(b)+Math.abs(c)<1e-5
        &&clip[0]<=0&&clip[1]<=0&&clip[2]>=W&&clip[3]>=H&&l>=-.001&&t>=-.001&&r<=W+.001&&bottom<=H+.001;
      placements.push({i,sub,fn,data,simple,sw,sh,x0,y0,w:x1-x0,h:y1-y0,px:Math.hypot(a,b),py:Math.hypot(c,d),a,b,c,d});
    }
    if(fn===op.paintImageXObjectRepeat||fn===op.paintImageMaskXObjectRepeat){
      const positions=args.at(-1);
      const m=fn===op.paintImageXObjectRepeat?[args[1],0,0,args[2]]:args.slice(1,5);
      for(let n=0;n<positions.length;n+=2)add([...m,positions[n],positions[n+1]],args[0],n);
    }else if(fn===op.paintInlineImageXObjectGroup){
      args[1].forEach((entry,n)=>add(entry.transform,args[0],n,entry.w,entry.h));
    }else if(fn===op.paintImageMaskXObjectGroup){
      args[0].forEach((entry,n)=>add(entry.transform,entry,n));
    }else add(null,args[0]);
  }
  return {placements,capture,inks,get artwork(){return artwork}};
}
function photoCanvas(w,h) {
  const out=document.createElement('canvas');
  out.width=Math.max(1,Math.round(w));out.height=Math.max(1,Math.round(h));
  return out
}
// Fast path for ordinary unrotated photos. Decode in short stripes to
// avoid keeping an extra, page-sized RGBA copy for RGB and 1-bit sources.
function originalBitmap(lib,p,width,height,lossless=false) {
  const source=p.data;
  if(!source||!source.width||!source.height)return;
  if(source.bitmap){
    const c=photoCanvas(width,height),ctx=c.getContext('2d');
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(source.bitmap,0,0,c.width,c.height);
    return c
  }
  const {data,kind}=source;
  if(!data||source.width!==width||source.height!==height)return;
  const kinds=lib.ImageKind||{GRAYSCALE_1BPP:1,RGB_24BPP:2,RGBA_32BPP:3};
  if(![kinds.RGB_24BPP,kinds.RGBA_32BPP,kinds.GRAYSCALE_1BPP].includes(kind))return;
  const c=photoCanvas(width,height),g=c.getContext('2d');
  const strip=g.createImageData(width,Math.min(height,64)),v=strip.data;
  // A canvas premultiplies alpha and discards RGB under zero alpha.
  // Retain the actual decoded RGBA for export until this page is released.
  if(lossless&&kind===kinds.RGBA_32BPP&&data.length===width*height*4){
    Object.defineProperty(c,'originalPixels',{value:new Uint8ClampedArray(data)});
  }
  const pitch=Math.ceil(width/8);
  for(let y=0;y<height;y+=strip.height){
    const n=Math.min(height-y,strip.height)*width;
    if(kind===kinds.RGBA_32BPP){
      v.set(data.subarray(y*width*4,(y*width+n)*4));
    }else if(kind===kinds.RGB_24BPP){
      for(let j=y*width*3,k=0;k<4*n;k+=4){
        v[k]=data[j++];v[k+1]=data[j++];v[k+2]=data[j++];v[k+3]=255
      }
    }else{
      for(let k=0;k<n;k++){
        const x=k%width,b=data[(y+Math.floor(k/width))*pitch+(x>>3)]&(128>>(x&7));
        v[k*4]=v[k*4+1]=v[k*4+2]=b?255:0;v[k*4+3]=255
      }
    }
    g.putImageData(strip,0,y)
  }
  return c
}
// Repaint ONLY the requested image placement, retaining its graphics
// state, clip path, transparent mask and transformation. This is used for
// rotated and clipped pictures, optimised inline groups and image masks.
async function isolatedBitmap(lib,page,viewport,placed,width,height,signal) {
  const {OPS:op}=lib,p=placed;
  const bitmap=photoCanvas(width,height),context=bitmap.getContext('2d',{alpha:true});
  const transform=p?[width*p.W/(p.w*viewport.width),0,0,height*p.H/(p.h*viewport.height),-p.x0*width/p.w,-p.y0*height/p.h]:
    [width/viewport.width,0,0,height/viewport.height,0,0];
  const groups=[];
  let masks=0,drawn=false;
  const job=page.render({canvas:bitmap,canvasContext:context,viewport,transform,background:'rgba(0,0,0,0)',
    operationsFilter(k){
      const {gfx,operatorList}=job._internalRenderTask;
      const fn=operatorList.fnArray[k],args=operatorList.argsArray[k]||[];
      if(fn===op.beginGroup){const m=!!args[0]?.smask;groups.push(m);if(m)masks++;return true}
      if(fn===op.endGroup){if(groups.pop())masks--;return true}
      if(masks)return true;
      if(p&&k===p.i&&fn===p.fn){
        drawn=true;
        if(p.sub<0)return true;
        if(fn===op.paintInlineImageXObjectGroup)gfx[fn](k,args[0],[args[1][p.sub]]);
        else if(fn===op.paintImageMaskXObjectGroup)gfx[fn](k,[args[0][p.sub]]);
        else gfx[fn](k,...args.slice(0,-1),args.at(-1).slice(p.sub,p.sub+2));
        return false
      }
      if(fn>=op.paintImageMaskXObject&&fn<=op.paintSolidColorImageMask)return false;
      if(fn>=op.beginText&&fn<=op.setCharWidthAndBounds)return false;
      // null placement is the decorative vector layer. Keep its fills,
      // paths and clips, after excluding all images and text above.
      if(!p)return true;
      if(fn===op.constructPath){
        if(args[0]===op.endPath)return true;
        if(gfx.pendingClip)gfx[fn](k,op.endPath,...args.slice(1));
        return false
      }
      if(fn>=op.stroke&&fn<=op.closeEOFillStroke)return false;
      return fn!==op.rawFillPath&&fn!==op.shadingFill
    }});
  const stop=()=>job.cancel();
  signal?.addEventListener('abort',stop,{once:true});
  try{await job.promise}finally{signal?.removeEventListener('abort',stop)}
  if(p&&!drawn)throw new Error('Нет команды изображения в слое PDF');
  return bitmap
}
// The editor has a display budget. For a lossless export, resolution
// follows the image operator instead of the preview canvas or print DPI.
// Axis-aligned source images keep their decoded width and height, even
// when the PDF places them in a tiny box or changes their aspect ratio.
function nativeDimensions(p){
  if(p.simple&&p.sw>0&&p.sh>0)return [p.sw,p.sh];
  const {a,b,c,d,sw,sh}=p,det=Math.abs(a*d-b*c);
  // Inverse placement maps a horizontal / vertical step to source pixels.
  // Take both components into account for rotated or skewed photographs.
  const dx=det&&sw&&sh?Math.hypot(sw*d,sh*b)/det:1;
  const dy=det&&sw&&sh?Math.hypot(sw*c,sh*a)/det:1;
  const pixels=v=>Math.max(1,Math.ceil(v-Math.max(.0001,1e-6*v)));
  return [pixels(p.w*dx),pixels(p.h*dy)]
}
async function extractBitmaps(lib,page,viewport,canvas,placements,signal,check,lossless=false) {
  const W=canvas.width,H=canvas.height,images=[],copies=new Map();
  const edge=Math.max(W,H);
  const budget=Math.max(1,placements.reduce((sum,p)=>sum+p.w*p.h,0));
  const factor=Math.min(edge<800?1:3.4, Math.sqrt(Math.min(12582912,3*W*H)/budget));
  for(const [sourceIndex,p] of placements.entries()){
    check();
    const scale=Math.min(factor,4096/Math.max(p.w,p.h),
      p.sw&&p.sh?Math.max(p.sw/p.px,p.sh/p.py):1);
    const [width,height]=lossless?nativeDimensions(p):
      [Math.max(1,Math.round(p.w*scale)),Math.max(1,Math.round(p.h*scale))];
    if(lossless&&(!Number.isSafeInteger(width*height)||width*height>268435456)){
      throw new Error('Изображение '+(sourceIndex+1)+' слишком велико для экспорта в исходном разрешении.')
    }
    const image={x:p.x0/W,y:p.y0/H,w:p.w/W,h:p.h/H,sourceIndex,sourceWidth:p.sw,sourceHeight:p.sh};
    if(lossless)image.native=true;
    let bitmap;
    if(p.simple){
      const found=copies.get(p.data);
      if(found&&found.width>=width&&found.height>=height)bitmap=found;
      if(!bitmap)try{bitmap=originalBitmap(lib,p,width,height,lossless)}catch{}
    }
    if(!bitmap)try{
      bitmap=await isolatedBitmap(lib,page,viewport,{...p,W,H},width,height,signal);
      check()
    }catch(e){
      check();
      if(e.name==='RenderingCancelledException')throw e;
      if(lossless)throw new Error('Не удалось извлечь изображение '+(sourceIndex+1)+' в исходном разрешении.',{cause:e});
      image.extractionError=true
    }
    if(bitmap){image.bitmap=bitmap;if(p.simple)copies.set(p.data,bitmap)}
    images.push(image)
  }
  return images
}


// Group adjacent runs by *their own* writing axis, baseline and em width.
// This keeps separate columns apart and supports rotated text and /Rotate.
const textSourceFont=Symbol('PDF font resource'),textStart=Symbol('PDF baseline');
// A text extraction item has no fill color. Match actual solid text draws
// to the closest baseline in that row, never to a photograph behind it.
// Use the dominant painted ink for mixed-color runs, keeping block IDs and
// line segmentation stable. Bucket y so glyph-by-glyph PDFs stay cheap.
function assignSourceInks(lines,draws,viewport){
  if(!draws.length||!lines.length)return;
  const aspect=viewport.width/viewport.height;
  const bins=new Map(),votes=new Map(),bin=v=>Math.floor(v*180);
  for(const l of lines){
    const d=.18*l.sourceSize;
    for(let i=bin(l.y-d);i<=bin(l.y+l.h+d);i++){
      if(!bins.has(i))bins.set(i,[]);
      bins.get(i).push(l)
    }
  }
  for(const {x,y,ink,count} of draws){
    let target=null,best=Infinity;
    for(const l of bins.get(bin(y))||[]){
      const em=l.sourceSize,pad=.25*em/aspect;
      if(x<l.x-pad||x>l.x+l.w+pad)continue;
      const [sx,ux,uy,length]=l[textStart];
      const dx=(x-sx)*aspect,dy=y-l.sourceBaseline;
      const along=dx*ux+dy*uy,distance=Math.abs(dx*uy-dy*ux);
      if(distance>.22*em||along<-.25*em||along>length+.15*em)continue;
      const score=(distance+.002*Math.abs(along))/em;
      if(score<best){target=l;best=score}
    }
    if(!target)continue;
    if(!votes.has(target))votes.set(target,new Map());
    const colors=votes.get(target);
    colors.set(ink,(colors.get(ink)||0)+count)
  }
  for(const [row,colors] of votes){
    let best=0;
    for(const [color,count] of colors)if(count>best){best=count;row.sourceInk=color}
  }
}
function regionalLines(page,lines){
  const names=new Map();
  return lines.map(q=>{
    const {[textSourceFont]:id,[textStart]:start,...line}=q;
    if(id){
      if(!names.has(id)){
        const font=page.commonObjs?.has(id)?page.commonObjs.get(id):null;
        let name=font?.cssFontInfo?.fontFamily||font?.name||q.sourceFamily||'';
        name=String(name).replace(/^[A-Z]{6}\+/u,'').replace(/-\d+$/u,'');
        names.set(id,name)
      }
      if(names.get(id))line.sourceFamily=names.get(id);
    }
    return line
  })
}
function textRegions(content, viewport, Util) {
  const {width,height,transform} = viewport;
  const scale = Math.hypot(transform[0], transform[1]);
  const groups = [];
  for (const item of content.items) {
    if (!item.str?.trim() || !item.transform) continue;
    const style = content.styles[item.fontName] || {};
    const [a,b,c,d,x,y] = Util.transform(transform, item.transform);
    const angle = Math.atan2(b,a) + (style.vertical ? Math.PI/2 : 0);
    const ux = Math.cos(angle), uy = Math.sin(angle);
    const em = Math.hypot(c,d);
    const length = Math.abs(style.vertical ? item.height : item.width) * scale;
    if (!(em>0 && length>0)) continue;
    const ascent = Number.isFinite(style.ascent) ? style.ascent : .8;
    const descent = Number.isFinite(style.descent) ? Math.abs(style.descent) : .2;
    const above = em*Math.max(.7,Math.min(.94,ascent / (ascent+descent || 1) + .05));
    const below = Math.max(.16*em, 1.07*em-above);
    const ax = x + uy*above, ay = y - ux*above;
    const bx = x - uy*below, by = y + ux*below;
    const dx = length*ux, dy = length*uy;
    const x0 = Math.min(ax,bx)+Math.min(0,dx), x1 = Math.max(ax,bx)+Math.max(0,dx);
    const y0 = Math.min(ay,by)+Math.min(0,dy), y1 = Math.max(ay,by)+Math.max(0,dy);
    if (!(x1>0 && y1>0 && x0<width && y0<height)) continue;
    let line;
    // Limit lookback to keep very fragmented, glyph-by-glyph PDFs responsive.
    for (let j=groups.length-1; j>=0 && j>=groups.length-24; j--) {
      const l = groups[j], spacing = Math.min(l.em,em);
      if (spacing < .55*Math.max(l.em,em) || ux*l.ux + uy*l.uy < .999) continue;
      const xx=x-l.x, yy=y-l.y;
      if (Math.abs(xx*l.uy - yy*l.ux) > spacing*.23) continue;
      const start = xx*l.ux + yy*l.uy;
      const gap = Math.max(start-l.end, l.start-(start+length));
      if (gap > spacing*1.05 || gap < -spacing*.35) continue;
      line = l;
      const space = gap > .13*spacing ? ' ' : '';
      const prepend = (start < l.start) !== (item.dir === 'rtl');
      l.text = prepend ? item.str+space+l.text : l.text+space+item.str;
      l.start = Math.min(l.start,start);
      l.end = Math.max(l.end,start+length);
      l.x0 = Math.min(l.x0,x0); l.y0 = Math.min(l.y0,y0);
      l.x1 = Math.max(l.x1,x1); l.y1 = Math.max(l.y1,y1);
      break;
    }
    if (!line) groups.push({x,y,ux,uy,em,start:0,end:length,x0,y0,x1,y1,text:item.str,
      family:style.fontFamily||'',resource:item.fontName,angle});
  }
  const lines = [];
  for (const {x0,y0,x1,y1,text,x,y,ux,uy,start,end,em,angle,family,resource} of groups) {
    const box = pdfBox(x0/width,y0/height,x1/width,y1/height);
    if (box) lines.push({...box,text:text.trim().replace(/\s+/g,' '),
      sourceSize:em/height,sourceBaseline:(y+uy*start)/height,
      [textStart]:[(x+ux*start)/width,ux,uy,(end-start)/height],sourceFamily:family,sourceAngle:Math.abs(angle)<1e-8?0:angle*180/Math.PI,[textSourceFont]:resource});
  }
  return lines.sort((a,b) => a.y-b.y || a.x-b.x);
}

async function openPDF(input) {
  const raw = input instanceof Uint8Array ? new Uint8Array(input) : new Uint8Array(input).slice();
  if (!raw.length) throw new Error('PDF пуст');
  const pdfjs = await loadPDFEngine();
  const task = pdfjs.getDocument({
    data:raw, useWorkerFetch:false, BinaryDataFactory:LocalPDFData,
    useSystemFonts:false, cMapPacked:true, isEvalSupported:false,
    verbosity:pdfjs.VerbosityLevel.ERRORS
  });
  let doc, closed = false;
  try {
    doc = await task.promise;
  } catch (e) {
    await task.destroy().catch(()=>{});
    if (e.name==='PasswordException') throw new Error('PDF защищён паролем. Открой копию без пароля.');
    throw e;
  }
  const textByPage = new Map(),inkPages=new Set();
  const pageAt = i => {
    if (closed) throw new Error('PDF уже закрыт');
    if (!Number.isInteger(i) || i<0 || i>=doc.numPages) throw new RangeError('Страница вне PDF');
    return doc.getPage(i+1);
  };
  return {
    count:doc.numPages,
    async size(i) {
      const {width,height} = (await pageAt(i)).getViewport({scale:1});
      return {width,height};
    },
    async lines(i) {
      const page=await pageAt(i);
      if(!textByPage.has(i))textByPage.set(i,page.getTextContent().then(data=>textRegions(data,page.getViewport({scale:1}),pdfjs.Util)).catch(()=>[]));
      return regionalLines(page,await textByPage.get(i))
    },
    async render(i,maxEdgePx=1600,{signal,previewOnly=false,lossless=false}={}) {
      const check=()=>{if(signal?.aborted)throw Object.assign(new Error('Просмотр отменён'),{name:'AbortError'})};
      check();
      if (!(maxEdgePx>=1 && Number.isFinite(maxEdgePx))) throw new Error('Некорректный размер страницы');
      const page = await pageAt(i);
      check();
      const base = page.getViewport({scale:1});
      const viewport = page.getViewport({scale:maxEdgePx/Math.max(base.width,base.height)});
      const canvas = document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(viewport.width));
      canvas.height=Math.max(1,Math.round(viewport.height));
      const transform = [canvas.width/viewport.width,0,0,canvas.height/viewport.height,0,0];
      if (!previewOnly&&!textByPage.has(i)) {
        textByPage.set(i,page.getTextContent().then(data=>textRegions(data,base,pdfjs.Util))
          .catch(()=>[])); // No text layer is valid for a scanned page.
      }
      try {
        let collector;
        const draw = async recordImages => {
          check();
          collector=!previewOnly?imageCollector(pdfjs,canvas,!inkPages.has(i)):null;
          const job=page.render({canvas,viewport,transform,recordImages,background:'#fff',
            operationsFilter:collector?idx=>{
              try{collector.capture(job,idx)}catch{}
              return true
            }:null});
          const stop=()=>job.cancel();signal?.addEventListener('abort',stop,{once:true});
          try{await job.promise;check()}finally{signal?.removeEventListener('abort',stop)}
        };
        try {
          await draw(!previewOnly);
        } catch (error) {
          if (previewOnly || closed || signal?.aborted || error.name==='RenderingCancelledException') throw error;
          // An unsupported image tracker operation should never block the page.
          await draw(false);
        }
        const lines = previewOnly?[]:await textByPage.get(i);
        check();
        if (closed) throw new Error('PDF уже закрыт');
        if(collector&&!inkPages.has(i)){
          assignSourceInks(lines,collector.inks,base);
          inkPages.add(i)
        }
        const placements=collector?.placements;
        const images=previewOnly?[]:placements?.length?
          await extractBitmaps(pdfjs,page,viewport,canvas,placements,signal,check,lossless):
          imageRegions(page.imageCoordinates).map((q,sourceIndex)=>({...q,sourceIndex,extractionError:true}));
        check();
        if(lossless&&images.some(q=>q.extractionError))throw new Error('Не все изображения на странице '+(i+1)+' доступны в исходном разрешении.');
        let artwork=null;
        if(collector?.artwork)try{
          artwork=await isolatedBitmap(pdfjs,page,viewport,null,canvas.width,canvas.height,signal);
          check()
        }catch(error){
          check();
          if(error.name==='RenderingCancelledException')throw error;
        }
        return {canvas,lines:regionalLines(page,lines),images,artwork};
      } catch (e) {
        canvas.width=canvas.height=1;
        throw e;
      } finally {
        // Release decoded PDF image buffers as each spread leaves the renderer.
        if (!closed) page.cleanup();
      }
    },
    async close() {
      if (closed) return;
      closed = true;
      textByPage.clear();inkPages.clear();
      await task.destroy();
    }
  };
}
window.PDFEngine = Object.freeze({open:openPDF});
