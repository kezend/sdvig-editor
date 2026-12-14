// Export in book order. Physical PDF sizes stay in points, independent of DPI.
async function exportArt(jobs, format, dpi, clear, progress = () => {}, options = {}) {
  if (!jobs.length) throw new Error('Нет страниц для экспорта');
  if (!['pdf','png','split'].includes(format)) throw new Error('Неизвестный формат');
  dpi = Number(dpi);
  if (!(dpi>0 && Number.isFinite(dpi))) throw new Error('Проверь разрешение');
  const png = format === 'png';
  const profile=options.press&&!png?pressSettings(options.press):null;
  const lossless = (!!profile||!!options.lossless) && !png;
  const pdf = png ? null : await PDFLib.PDFDocument.create();
  const bodyFont = pdf && typeof onestVectorLayer==='function' ? onestVectorLayer(pdf,{lossless,blackType:profile?.black,strictMetrics:!!profile?.colourMode}) : null;
  const press=profile?pressSession(pdf,bodyFont,jobs,profile,dpi,clear):null;
  const total = jobs.length;
  const files = {},bookLinks=[],checks=[];
  if(typeof pubRefreshIndex==='function')pubRefreshIndex();
  const overlays=u=>typeof pubRelevant==='function'&&pubRelevant(u);
  let single;

  // Keep a job as one progress step, even when it yields several PDF pages.
  // A selected side always takes precedence over "split all spreads".
  function sections({u,i,side}) {
    const sides=press?pressSides({u,side},profile).filter(j=>j!=null):side===0 || side===1 ? [side] : format==='split' && u.spread ? [0,1] : [];
    if (!sides.length) return [{u,i}];
    // Fit the composed spread before cropping. If the PDF is untouched,
    // a checkbox alone must not replace its original vectors with a bitmap.
    const fitSpread=typeof hasEdgeFit20==='function'&&hasEdgeFit20(u)&&(changed(u)||u.prev?.some(changed));
    if(overlays(u)||hasPersonalDesign(u)||fitSpread)return [{u,i,sides}];
    if(press&&!u.right&&!changed(u)&&!u.part.cut)return sides.map(j=>({u,i,pressHalf:j}));
    const pair=u.right && u.prev?.length===2 && !u.objects?.length &&
      !u.s.size && u.s.paper==='white' && !u.s.ink &&
      Math.abs(u.part.h-u.right.h)<.0001 &&
      u.prev.every(child=>child && !child.right && !child.s.size && child.s.paper!=='vellum');
    if (pair) {
      // A recto can have different frames, wraps and line overrides from
      // the same page laid out alone. Crop that side from the actual spread.
      // Keep independent, untouched siblings eligible for vector copying.
      const facing=leaf=>hasSourceEdits(leaf)||usesFrames(leaf.s);
      if (facing({...u,prev:null})) return [{u,i,sides}];
      const separate=sides.every(j=>!u.s.series&&!eff(u.s) || u.prev[j].local || !eff(u.s)&&!changed(u.prev[j]));
      const direct=j=>(separate||u.prev[j].local)&&!facing(u.prev[j]);
      if (sides.some(direct)&&(!press||sides.every(direct))) return sides.map(j=>direct(j) ? {u:u.prev[j],i} : {u,i,sides:[j]});
    }
    return [{u,i,sides}];
  }
  const batches=jobs.map(sections);

  // Copy unchanged pages from each source in one pass so embedded fonts and
  // other shared PDF objects are transferred only once per source document.
  const vectorGroups = new Map(), originals = new Map();
  if (pdf) batches.flat().forEach(item => {
    const {u}=item;
    if (changed(u) || overlays(u) || u.part.cut || u.right || item.sides) return;
    const id=u.part.d;
    if (!vectorGroups.has(id)) vectorGroups.set(id,[]);
    vectorGroups.get(id).push(item);
  });
  async function copySource(id) {
    const group=vectorGroups.get(id);
    if (!group) return;
    vectorGroups.delete(id);
    try {
      const source = await PDFLib.PDFDocument.load(docs[id].bytes,{updateMetadata:false});
      const pages = await pdf.copyPages(source,group.map(item=>item.u.part.i));
      group.forEach((item,j)=>originals.set(item,pages[j]));
    } catch {
      // A valid PDF.js input can still use features pdf-lib cannot copy.
      // The regular rendering path below preserves its visible appearance.
    }
  }

  function encode(c, type) {
    return new Promise((resolve,reject) => c.toBlob(
      b=>b ? resolve(b) : reject(new Error('Не удалось сохранить изображение')),
      type, .967
    ));
  }
  // Canvas encoders default to 96 dpi. Write actual pixels per metre for
  // layout apps, including cases where the long edge reached its safety cap.
  async function printPNG(c,w,h) {
    const bytes = new Uint8Array(await (await encode(c,'image/png')).arrayBuffer());
    const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const chunk = new Uint8Array(21);
    const t = new DataView(chunk.buffer);
    t.setUint32(0,9);
    t.setUint32(4,0x70485973); // pHYs
    t.setUint32(8,Math.round(c.width*72/(w*.0254)));
    t.setUint32(12,Math.round(c.height*72/(h*.0254)));
    chunk[16]=1;
    let crc=0xffffffff;
    for(let n=4;n<=16;n++) {
      crc^=chunk[n];
      for(let i=0;i<8;i++) crc=(crc>>>1)^((crc&1)?0xedb88320:0);
    }
    t.setUint32(17,crc^0xffffffff);
    for(let p=8;p+12<=bytes.length;){
      const length=view.getUint32(p)+12, type=view.getUint32(p+4);
      if (type===0x70485973 && length===chunk.length) {
        bytes.set(chunk,p);
        return bytes;
      }
      if (type===0x49444154) break;
      p+=length;
    }
    const result=new Uint8Array(bytes.length+chunk.length);
    result.set(bytes.subarray(0,33));
    result.set(chunk,33);
    result.set(bytes.subarray(33),54);
    return result;
  }

  async function addRaster(c,w,h,alpha,drawBody,offset,overlay) {
    if(lossless&&bodyFont?.drawScene){
      // The free collage is raster by design; preserve its rendered samples
      // too, while keeping any separately typeset reading layer selectable.
      const dest=pdf.addPage([w,h]);
      await bodyFont.drawScene(dest,{w,h,items:[{type:'image',x:0,y:0,w:1,h:1,bitmap:c}]},0,w);
      if(drawBody)drawBody(dest,offset,w);
      if(overlay)await bodyFont.drawScene(dest,overlay,offset,w);
      if(press)await press.flat(dest,c,w,h);
      return;
    }
    const b=await encode(c,alpha||lossless?'image/png':'image/jpeg');
    const data=await b.arrayBuffer();
    const image=b.type==='image/png' ? await pdf.embedPng(data) : await pdf.embedJpg(data);
    const dest=pdf.addPage([w,h]);
    dest.drawImage(image,{x:0,y:0,width:w,height:h});
    if (drawBody) drawBody(dest,offset,w);
    if(overlay)await bodyFont.drawScene(dest,overlay,offset,w);
    // Compress PNG masks now instead of retaining every decoded RGBA buffer.
    await image.embed();
  }
  function release(c) {
    if (c?.getContext) c.width=c.height=1;
  }
  // prepare(...,true) owns these page surfaces. Release them immediately
  // after encoding a spread, independently of garbage collection. Only
  // extracted source photographs are included, never replacement assets.
  function releaseInputs(buf) {
    const seen=new Set();
    function free(input) {
      if(!input||seen.has(input))return;
      seen.add(input);release(input.canvas);release(input.artwork);
      for(const q of input.images||[])if(q.sourceIndex!=null&&q.bitmap&&!seen.has(q.bitmap)){
        seen.add(q.bitmap);release(q.bitmap)
      }
    }
    free(buf.input);free(buf.under);
    for(const side of Object.values(buf.sides||{})){free(side.input);free(side.under)}
  }
  async function renderSection(item,n){
    const {u,i,sides}=item;
    if (pdf) {
      await copySource(u.part.d);
      if(press&&originals.has(item)){
        const page=pdf.addPage(originals.get(item));
        originals.delete(item);
        await press.original(page,item);
        return
      }
      if(press&&item.pressHalf!=null)throw Error('Не удалось перенести исходный разворот. Проверь PDF.');
      if (originals.has(item)) {
        try {
          pdf.addPage(originals.get(item));
          originals.delete(item);
          return;
        } catch { originals.delete(item); }
      }
    }
    const {w,h}=dimensions(u);
    const edge=Math.min(5200,Math.max(2,Math.round(Math.max(w,h)*dpi/72)));
    const buf=await prepare(u,i,edge,true,{lossless});
    let c,drawBody;
    if(bodyFont?.drawScene)buf.pubExport=true;
    if (bodyFont && !clear) {
      buf.vector=[];
      buf.vector.accepts=bodyFont.accepts;
    }
    try {
      if(bodyFont?.drawScene&&typeof liveScene==='function'){
        const scene=liveScene(u,buf,!!clear);
        if(scene){
          if(press&&typeof collateInspect==='function'&&!u.special){
            const m=pdf.getPageCount();
            const report=collateInspect(u,buf,scene,sides?.length===1?sides[0]:null);
            for(const warning of report.issues){
             const k=warning.side==null||!sides?0:Math.max(0,sides.indexOf(warning.side));
             checks.push({...warning,n:m+1+k,i})
            }
          }
          const split=u.right&&!u.s.size?u.part.w/baseSize(u).w:.5;
          const left=scene.w*split;
          for(const j of sides||[null]){
            const offset=j===1?left:0;
            const width=j===0?left:scene.w-offset;
            const target=pdf.addPage([width,scene.h]);
            if(press)await press.live(target,scene,offset,width);
            else{
             await bodyFont.drawScene(target,scene,offset,width);
             for(const q of scene.items)if(q.pubTo){
              const x=q.x*scene.w-offset;
              if(x<0||x>=width)continue;
              bookLinks.push({page:target,rect:[x,(1-q.y-q.h)*scene.h,Math.min(width,x+q.w*scene.w),(1-q.y)*scene.h],key:q.pubTo})
             }
            }
          }
          return
        }
      }
      c=material(buf,u,edge,null,false,clear);
      if (buf.vector?.length) {
        try { drawBody=bodyFont.prepareLines(buf.vector,w,h); }
        catch {
          // Any unsupported run must still appear in the exported document.
          release(c);
          delete buf.vector;
          delete buf.frozen;
          c=material(buf,u,edge,null,false,clear);
        }
      }
    } finally {
      releaseInputs(buf);
      if (buf.cache) {
        for (const layer of buf.cache.values()) release(layer);
        buf.cache.clear();
      }
    }
    async function emit(page,width,offset=0) {
      if (!png) return addRaster(page,width,h,clear && u.s.paper==='vellum',drawBody,offset,buf.pubLayer);
      const data=await printPNG(page,width,h);
      if (total===1) single=data;
      else files['Sdvig-'+String(n+1).padStart(Math.max(3,String(total).length),'0')+'.png']=data;
    }
    try {
      if (!sides) {
        await emit(c,w);
        return;
      }
      const ratio=u.right && !u.s.size ? u.part.w/baseSize(u).w : .5;
      const left=w*ratio;
      // Use the same integer seam as raw(). The two pixel crops neither
      // overlap nor drop a column, even on an odd-width canvas.
      const seam=c.width>1 ? Math.max(1,Math.min(c.width-1,Math.round(c.width*ratio))) : .5;
      const leaf=document.createElement('canvas');
      try {
        for (const j of sides){
          const x=j?seam:0, px=j?c.width-seam:seam;
          leaf.width=Math.max(1,Math.round(px));
          leaf.height=c.height;
          leaf.getContext('2d').drawImage(c,x,0,px,c.height,0,0,leaf.width,leaf.height);
          await emit(leaf,j?w-left:left,j?left:0);
        }
      } finally { release(leaf); }
    } finally { release(c); }
  }
  for (let n=0;n<total;n++) {
    await progress(n,total);
    for (const item of batches[n]) await renderSection(item,n);
  }
  await progress(total,total);
  if(pdf&&bookLinks.length)pubBindDestinations(pdf,jobs,format,bookLinks);
  const review=press?.finish();
  if(review&&checks.length)review.issues.push(...checks);
  if (pdf) return {...(press?{press:review}:{}),blob:new Blob([await pdf.save({addDefaultPage:false})],{type:'application/pdf'}),ext:'pdf'};
  if (single) return {blob:new Blob([single],{type:'image/png'}),ext:'png'};
  const archive=fflate.zipSync(files,{level:0});
  return {blob:new Blob([archive],{type:'application/zip'}),ext:'zip'};
}
