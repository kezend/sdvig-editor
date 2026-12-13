// Coordinates of the visible PDF.js page. CropBox is allowed to start away
// from zero, and some files use a CropBox larger than the physical MediaBox.
function pressOriginalBox(page){
 const ordered=({x,y,width,height})=>[
  Math.min(x,x+width),Math.min(y,y+height),Math.max(x,x+width),Math.max(y,y+height)
 ];
 const m=ordered(page.getMediaBox()),c=ordered(page.getCropBox());
 let x=Math.max(m[0],c[0]),y=Math.max(m[1],c[1]),r=Math.min(m[2],c[2]),t=Math.min(m[3],c[3]);
 if(!(x<r&&y<t))[x,y,r,t]=m;
 const value=page.node.lookup(PDFLib.PDFName.of('UserUnit'))?.asNumber?.();
 const unit=Number.isFinite(value)&&value>0?value:1;
 const angle=page.getRotation().angle,rotation=angle%90===0?(angle%360+360)%360:0;
 const width=(rotation%180?t-y:r-x)*unit,height=(rotation%180?r-x:t-y)*unit;
 if(!(width>0&&height>0&&Number.isFinite(width+height)))throw Error('Не удалось определить видимый размер полосы PDF.');
 return {x,y,r,t,unit,rotation,width,height}
}

function pressOriginalIssues(pdf,page){
 const issues=[],key=PDFLib.PDFName.of;
 const report=(code,message,severity='warn')=>issues.push({code,message,severity});
 const read=(o,k)=>o?.lookup?.(key(k));
 const box=pressOriginalBox(page);
 const trims=read(page.node,'TrimBox');
 if(trims?.asRectangle){
  const {x,y,width,height}=trims.asRectangle();
  if([x-box.x,y-box.y,x+width-box.r,y+height-box.t].some(v=>Math.abs(v*box.unit)>.1))
   report('sourceTrim','В PDF уже есть своя линия реза. За формат взята видимая область. Проверь, не попадут ли в неё старые метки и вылеты.')
 }
 const annotations=read(page.node,'Annots');
 if(annotations?.size?.()>0)report('annotations','Аннотации, интерактивные ссылки и поля формы не переносятся в печатную копию.','info');
 // Font dictionaries may be shared by a whole book. Treat these as resource
 // risks, not evidence that any particular span has been substituted.
 const visited=new Set(),names=new Set();
 const embedded=font=>{
  if(String(read(font,'Subtype'))==='/Type3')return !!read(font,'CharProcs');
  const desc=read(font,'FontDescriptor');
  return ['FontFile','FontFile2','FontFile3'].some(k=>read(desc,k) instanceof PDFLib.PDFStream)
 };
 function scan(resources){
  if(!(resources instanceof PDFLib.PDFDict)||visited.has(resources))return;
  visited.add(resources);
  const fonts=read(resources,'Font');
  if(fonts instanceof PDFLib.PDFDict)for(const [name,ref] of fonts.entries()){
   const font=pdf.context.lookup(ref);
   if(!(font instanceof PDFLib.PDFDict))continue;
   const children=read(font,'DescendantFonts');
   const faces=children instanceof PDFLib.PDFArray?children.asArray().map(v=>pdf.context.lookup(v)):[font];
   if(!faces.length||faces.some(f=>!embedded(f))){
    const base=read(font,'BaseFont');
    names.add((base?.decodeText?.()||name.decodeText()).replace(/^[A-Z]{6}\+/,'').slice(0,62))
   }
  }
  for(const group of ['XObject','Pattern']){
   const list=read(resources,group);
   if(!(list instanceof PDFLib.PDFDict))continue;
   for(const [,ref] of list.entries()){
    const obj=pdf.context.lookup(ref);
    if(obj instanceof PDFLib.PDFStream)scan(read(obj.dict,'Resources'))
   }
  }
 }
 try{
  scan(page.node.Resources());
  if(names.size)report('fontEmbed','В ресурсах PDF есть невстроенные шрифты ('+[...names].slice(0,3).join(', ')+(names.size>3?' и ещё '+(names.size-3):'')+'). Проверь подстановку перед печатью.')
 }catch{report('fontCheck','Не удалось проверить встраивание шрифтов в исходном PDF.')}
 return issues
}

function pressNormalizeOriginal(pdf,page){
 const box=pressOriginalBox(page);
 const {x,y,r,t,unit,rotation,width,height}=box;
 const node=page.node,ctx=pdf.context,key=PDFLib.PDFName.of;
 const transform={
  0:[1,0,0,1,-x,-y],90:[0,-1,1,0,-y,r],
  180:[-1,0,0,-1,r,t],270:[0,1,-1,0,t,-x]
 }[rotation].map(v=>PDFLib.PDFNumber.of(v*unit).toString()).join(' ');
 const dim=n=>PDFLib.PDFNumber.of(n).toString();
 const stream=ops=>ctx.register(ctx.stream(ops));
 // Copy only the containers modified by pdf-lib when appending new art.
 // Both Contents and Resources can be shared by multiple copied leaves.
 const resources=node.Resources()?.clone(ctx)||ctx.obj({});
 for(const group of ['Font','XObject','ExtGState']){
  const nested=resources.lookup(key(group));
  if(nested instanceof PDFLib.PDFDict)resources.set(key(group),nested.clone(ctx))
 }
 node.set(key('Resources'),resources);
 const contents=node.Contents(),refs=contents instanceof PDFLib.PDFArray?contents.asArray():contents?[node.get(key('Contents'))]:[];
 // Clip in target points, before applying the source transformation. Merely
 // enlarging the page boxes would expose previously cropped artwork.
 node.set(key('Contents'),ctx.obj([
  stream('q\n0 0 '+dim(width)+' '+dim(height)+' re W n\n'+transform+' cm\n'),
  ...refs,stream('\nQ\n')
 ]));
 for(const name of ['UserUnit','ArtBox','TrimBox','BleedBox','Annots','AA','PresSteps','Trans','Dur','VP','B','PieceInfo'])node.delete(key(name));
 page.setRotation(PDFLib.degrees(0));
 page.setMediaBox(0,0,width,height);
 page.setCropBox(0,0,width,height);
 return box
}
