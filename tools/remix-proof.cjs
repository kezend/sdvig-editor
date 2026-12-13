'use strict';
// Run after build.py at the project root. The baseline is the original
// Sdvig-Folios.pdf plus the 10.1 bundle (for the extra pair of facing pages).
// With no previous release the comparison uses the unaltered PDF instead.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const previousJob=process.argv[2]==='--previous';
const previous=process.env.SDVIG_PREVIOUS||'build/old101.html';
const archivePath=process.env.SDVIG_FOLIOS||'Sdvig-Folios.pdf';
const archived=fs.existsSync(archivePath)&&process.env.SDVIG_PREVIOUS!=='source';
const compare=process.env.SDVIG_PREVIOUS!=='source'&&(!!process.env.SDVIG_PREVIOUS||fs.existsSync(previous));
const sources=['4','0','3','7','6','2','5','1','2+4'];
const pageNumbers=[114,60,52,106,112,78,40,10];
const levels=[27,60,100],curves=[2,8];
const captions=[
 'Вопросы и ответы чередуются в двух колонках',
 'Два росчерка обрамляют ряд иллюстраций',
 'Заголовки пересекают зелёный шов между афишами',
 'Слово охватывает фотографию и колонки текста',
 'Фотографии в ряд, колонки растут снизу вверх',
 'Курсив идёт поверх снимка, метки уходят на поля',
 'Линия связывает детали на полях с текстом',
 'Отступы меняются с шагом в один знак',
 'Сборный разворот из страниц 52 и 113'
];
const oldPDF=!previousJob&&compare?execFileSync(process.execPath,[__filename,'--previous'],{maxBuffer:64*1024*1024}):null;
require('../tests/runtime.cjs');
globalThis.PDFLib=require('pdf-lib');
globalThis.fflate=require('../vendor/zip.js');
const html=fs.readFileSync(previousJob?previous:'Sdvig.html','utf8');
const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
vm.runInThisContext(js.slice(0,js.indexOf('const $=s=>document.querySelector(')));
const buildName=html.match(/<title>([^—]+?)\s*—/)[1].trim();
const pad=i=>String(i).padStart(2,'0');
const preset=i=>61+Math.min(i,7);
const name=i=>COLLECTION[preset(i)][0];
const original=i=>!compare&&!(archived&&i<8);
const pageLabel=i=>{
 const [left,right]=sources[i].split('+').map(Number);
 return right!==undefined?'Сборный разворот    /    с. '+pageNumbers[left]+' + '+(pageNumbers[right]+1):
        'С. '+pageNumbers[left]+'–'+(pageNumbers[left]+1)
};
function makeSpread(n,w,h,power=100){
 const [a,b]=sources[n].split('+').map(Number);
 const s={...recipe(preset(n)),keep:true,power};
 if(b===undefined)return {part:{d:0,i:a,w,h},spread:true,s};
 const leaf=(i,cut)=>({part:{d:0,i,w:w/2,h,cut},spread:false,s:{...fresh(),keep:true}});
 const prev=[leaf(a,'L'),leaf(b,'R')];
 return {part:prev[0].part,right:prev[1].part,prev,spread:true,s}
}
function project(bytes){
 const state={version:1,editableType:true,files:[docs[0].name],units,saved:[],index:0,publication,jacketProfile:null,pressProfile:pressSettings(),seriesCurve:null};
 const file=fflate.zipSync({'book.json':fflate.strToU8(JSON.stringify(state)),'0.pdf':bytes},{level:0});
 const check=fflate.unzipSync(file);
 assert.deepEqual(JSON.parse(fflate.strFromU8(check['book.json'])),JSON.parse(JSON.stringify(state)));
 assert(Buffer.from(check['0.pdf']).equals(bytes));
 return file
}
function destination(doc,page,target,x,y,w,h){
 const box=doc.context.obj({Type:'Annot',Subtype:'Link',Rect:[x,page.getHeight()-y-h,x+w,page.getHeight()-y],Border:[0,0,0],Dest:[target.ref,'Fit']});
 page.node.addAnnot(doc.context.register(box))
}
function bookmarks(doc,toc){
 const c=doc.context,parent=c.nextRef(),refs=toc.map(()=>c.nextRef());
 for(const [i,[title,page]] of toc.entries()){
  c.assign(refs[i],c.obj({Title:PDFLib.PDFHexString.fromText(title),Parent:parent,Dest:[page.ref,'Fit'],
   ...(i?{Prev:refs[i-1]}:{}),...(i+1<toc.length?{Next:refs[i+1]}:{})}))
 }
 c.assign(parent,c.obj({Type:'Outlines',Count:refs.length,First:refs[0],Last:refs.at(-1)}));
 doc.catalog.set(PDFLib.PDFName.of('Outlines'),parent);
 doc.catalog.set(PDFLib.PDFName.of('PageLayout'),PDFLib.PDFName.of('SinglePage'))
}
async function guides(doc,baseline,labels){
 const details=doc.getPages(),symbols=await doc.embedPages(details);
 const old=[];
 // Vector forms reuse the exact glyphs and image objects of each exported
 // layout. Strip links from a previous guide before importing its pages.
 for(const group of baseline){
  for(const p of group)p.node.delete(PDFLib.PDFName.of('Annots'));
  old.push(...await doc.embedPages(group))
 }
 assert.equal(old.length,sources.length);
 const type=onestVectorLayer(doc);
 const W=1776,edge=42,gap=24,ratio=symbols[0].height/symbols[0].width;
 const titles=sources.map((s,i)=>name(i)+(s.includes('+')?' · Сборный разворот':'')).concat('Смелость');
 const last=titles.length-1;
 const bright='#f8f8f5',muted='#a5a6a7',bg=PDFLib.rgb(.052,.052,.056);
 const guides=titles.map((title,n)=>{
  const stages=n===last,cols=stages?3:2;
  const w=(W-2*edge-(cols-1)*gap)/cols,h=w*ratio;
  const top=stages?158:166,H=top+h+(stages?h+gap:0)+edge;
  return {page:doc.insertPage(n,[W,H]),w,h,H,top,title}
 });
 for(const [n,{page,w,h,H,top,title}] of guides.entries()){
  const items=[];
  const typeLine=(s,x,y,px,color=bright,mono=false,max=W-edge-x,right=false)=>{
   const font=mono?'JetBrains Mono':'Onest',weight=mono?400:500;
   const tw=copyMeasure(font,weight,0)(s)*px;
   assert(tw<=max+1&&y+px*.22<=H,'Caption overflow '+s);
   const left=right?x-tw:x;
   items.push({type:'text',text:s,font,weight,px:px/H,baseline:y/H,x:left/W,w:tw/W,color});
   return tw
  };
  function place(symbol,x,y,link){
   page.drawPage(symbol,{x,y:H-y-h,width:w,height:h});
   // A single hairline stands for the physical gutter on the contact sheet.
   // The full-size layouts below have no extraneous marks.
   page.drawRectangle({x:x+w/2-.55,y:H-y-h,width:1.1,height:h,color:bg,opacity:.12});
   if(link)destination(doc,page,link,x,y,w,h)
  }
  page.drawRectangle({x:0,y:0,width:W,height:H,color:bg});
  const stage=n===last;
  const labelW=typeLine(stage?title:name(n),edge,78,54);
  const explanation=stage?'Нажми на разворот, чтобы увеличить его':captions[n];
  const navStart=W-edge-9*59-30;
  const available=navStart-edge-labelW-50;
  typeLine(explanation,edge+labelW+30,75,Math.min(24,available/copyMeasure('Onest',500,0)(explanation)),muted,false,available);
  for(const [j,g] of guides.entries()){
   const label=pad(j+1),x=navStart+j*59;
   const tw=typeLine(label,x,74,24,j===n?bright:muted,true,52);
   if(j!==n)destination(doc,page,g.page,x-10,42,tw+20,48);
   else page.drawRectangle({x,y:H-85,width:tw,height:2,color:PDFLib.rgb(.98,.98,.96)})
  }
  if(!stage){
   for(const j of [0,1]){
    const x=edge+j*(w+gap);
    const tw=typeLine(j?buildName:original(n)?'Оригинал':'Сдвиг 10.1',x,top-20,25,!j?muted:bright,true,w/2);
    if(j){
     const arrow=(points)=>items.push({type:'line',points:points.map(([a,b])=>[(x+tw+18+a)/W,(top-34+b)/H]),stroke:2.2/H,color:bright});
     arrow([[0,14],[14,0]]);arrow([[2,0],[14,0],[14,12]]);
     destination(doc,page,details[n],x,top-47,tw+46,46)
    }
    typeLine(!j&&original(n)?'0%':'100%',x+w,top-20,25,!j?muted:bright,true,w/2,true);
    place(j?symbols[n]:old[n],x,top,j?details[n]:null)
   }
  }else{
   for(const [col,p] of levels.entries()){
    const x=edge+col*(w+gap);
    typeLine(p+'%',x,top-20,27,bright,true,w);
    for(const [row,id] of curves.entries()){
     const i=p===100?id:sources.length+2*row+col;
     place(symbols[i],x,top+row*(h+gap),details[i])
    }
   }
  }
  await type.drawScene(page,{w:W,h:H,items},0,W);
  assert.equal(page.node.Annots().size(),last+(stage?6:2))
 }
 const toc=guides.map((g,n)=>[pad(n+1)+'   '+g.title,g.page]);
 for(const [i,d] of details.entries()){
  toc.push([labels[i],d]);
  destination(doc,d,guides[i<last?i:last].page,0,0,.08*d.getWidth(),.075*d.getHeight())
 }
 bookmarks(doc,toc);
 return toc
}
async function render(jobs){
 const res=await exportArt(jobs,'pdf',98,false,()=>{},{lossless:false});
 return new Uint8Array(await res.blob.arrayBuffer())
}
async function main(){
 const bytes=fs.readFileSync('vendor/Montage.pdf'),pdf=await PDFEngine.open(bytes);
 docs=[{name:'Montage.pdf',bytes,pdf}];index=0;
 publication=readPublication({});
 const {width:w,height:h}=await pdf.size(0);
 units=sources.map((s,i)=>makeSpread(i,w,h));pubRefreshIndex();
 const jobs=units.map((u,i)=>({u,i}));
 if(previousJob){
  const data=await render(jobs.slice(archived?8:0));await pdf.close();
  process.stdout.write(data);return
 }
 const file=project(bytes);
 for(const i of curves)for(const power of levels.slice(0,-1)){
  const from=units[i];
  jobs.push({u:{...from,s:{...from.s,power}},i})
 }
 const labels=jobs.map(({u,i})=>name(i)+'   /   '+pageLabel(i)+'   /   '+u.s.power+'%');
 const simplify=s=>s.normalize('NFKC').replace(/[\s\u00AD\u200B\u2060\uFEFF]/gu,'');
 const textRuns=[];
 for(const {u,i} of jobs){
  const buf=await prepare(u,i,Math.round(w*98/72),true);
  const scene=liveScene(u,buf),report=collateInspect(u,buf,scene);
  assert.equal(report.unchecked,0);assert.deepEqual(report.issues,[]);
  assert(report.photos>0&&report.blocks>0);
  assert(!scene.items.some(q=>q.bitmap&&q.bitmap===buf.input.canvas));
  textRuns.push(scene.items.filter(q=>q.type==='text'&&q.uid?.includes('@text.')).map(q=>simplify(q.text)).filter(s=>s.length>=6));
  console.log(name(i),sources[i],u.s.power+'%',report.blocks,'blocks',report.photos,'photos')
 }
 const baseline=[];
 if(archived){
  const source=await PDFLib.PDFDocument.load(fs.readFileSync(archivePath));
  assert.equal(source.getPageCount(),15);
  baseline.push(source.getPages().slice(3,11))
 }
 const fallback=oldPDF||await render(units.map((u,i)=>({i,u:makeSpread(i,w,h,0)})).slice(archived?8:0));
 baseline.push((await PDFLib.PDFDocument.load(fallback)).getPages());
 const doc=await PDFLib.PDFDocument.load(await render(jobs));
 assert.equal(doc.getPageCount(),jobs.length);
 const toc=await guides(doc,baseline,labels);
 doc.setTitle(buildName+' · Восемь пресетов. До и после');
 doc.setCreator(buildName);
 const out=await doc.save();assert(out.length<50e6);
 const review=await PDFLib.PDFDocument.load(out),pages=review.getPages();
 const refs=new Set(pages.map(p=>String(p.ref)));
 let links=0;
 for(const page of pages){
  const annots=page.node.Annots();
  for(let j=0;j<annots.size();j++){
   const dest=review.context.lookup(annots.get(j)).get(PDFLib.PDFName.of('Dest'));
   assert(refs.has(String(dest.get(0))),'Broken PDF destination');
   links++
  }
 }
 console.log(links,'internal links');
 const proof=await PDFEngine.open(out.slice());assert.equal(proof.count,toc.length);
 const hashes=new Set();
 for(let i=0;i<proof.count;i++){
  const rd=await proof.render(i,process.env.REMIX_PREVIEW?1360:660);
  assert(rd.lines.length>4,'Missing text layer on page '+(i+1));
  const runs=textRuns[i-1-sources.length];
  if(runs){
   const printed=simplify(rd.lines.map(q=>q.text).join(''));
   const missing=runs.filter(s=>!printed.includes(s));
   assert.deepEqual(missing,[],'Unselectable text on page '+(i+1)+' '+missing.slice(0,3).join(' / '))
  }
  const hash=require('node:crypto').createHash('sha256').update(rd.canvas.toBuffer('image/png')).digest('hex');
  assert(!hashes.has(hash),'Duplicate layout on page '+(i+1));hashes.add(hash);
  if(process.env.REMIX_PREVIEW)fs.writeFileSync('build/typroof'+(i+1)+'.png',rd.canvas.toBuffer('image/png'));
  console.log(i+1,toc[i][0],rd.lines.length,'live lines')
 }
 await proof.close();await pdf.close();
 const stem=process.env.REMIX_OUTPUT||'Sdvig-Remix';
 fs.writeFileSync(stem+'.pdf',out);fs.writeFileSync(stem+'.sdvig',file);
 console.log('PDF',out.length,'project',file.length)
}
main().catch(e=>{console.error(String(e.stack).slice(-1600));process.exitCode=1})
