'use strict';
// A sheet of references is useful only if it matches the editable project.
// All three guides reuse complete exported PDF page objects as vector forms.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
require('../tests/runtime.cjs');
globalThis.PDFLib=require('pdf-lib');
globalThis.fflate=require('../vendor/zip.js');
const html=fs.readFileSync('Sdvig.html','utf8');
const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
vm.runInThisContext(js.slice(0,js.indexOf('const $=s=>document.querySelector(')));
const buildName=html.match(/<title>([^—]+?)\s*—/)[1].trim();
const references=[
 [4,'Карандашная линия отделяет крупную реплику от колонок.'],
 [0,'Росчерк заголовка связывает два яруса мелкого текста.'],
 [3,'Абзацы занимают просвет между двумя рядами афиш.'],
 [7,'Слово из заголовка делится надвое и заполняет цветное поле.'],
 [6,'Кадры выстроены в ряд. Подписи растут от нижнего края.'],
 [2,'Кадры с метками идут вдоль полей и проступают под текстом.'],
 [5,'Тонкая линия через пустое поле ведёт от детали к сноске.'],
 [1,'Кадр задаёт ширину колонки. Отступы дробят её края.']
];
const trajectories=[1,4],levels=[27,60,100];
const titles=['Текст как изображение','Кадр и подпись','Как меняется разворот'];
const pad=n=>String(n).padStart(2,'0');
const ink='#1e1d23',accent='#583dea',muted='#565761';
const color=s=>PDFLib.rgb(...[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255));
const legend=(n,p=100)=>COLLECTION[61+n][0]+'    /    '+p+'%';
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
 doc.catalog.set(PDFLib.PDFName.of('Outlines'),parent)
}
const W=1700,outer=54,gutter=34;
async function guides(doc,details,labels){
 const symbols=await doc.embedPages(details);
 const ratio=symbols[0].height/symbols[0].width;
 const type=onestVectorLayer(doc);
 const guidePages=titles.map((title,n)=>{
  const isCurve=n===2,cols=isCurve?3:2,wide=(W-2*outer-(cols-1)*gutter)/cols;
  const top=isCurve?239:185,cap=isCurve?80:138,high=wide*ratio;
  const height=top+2*(high+cap)+(isCurve?-29:0);
  return {pg:doc.insertPage(n,[W,height]),top,cap,height,wide,high,title}
 });
 for(const [n,{pg,top,cap,height:H,wide,high,title}] of guidePages.entries()){
  const items=[];
  function text(t,x,y,px,weight=400,shade=ink,max=W-outer-x){
   const w=copyMeasure('Onest',weight,0)(t)*px;
   assert(w<=max+.1&&y+px*.24<=H,'Guide overflow '+t+' '+w+' > '+max);
   items.push({type:'text',text:t,font:'Onest',weight,px:px/H,baseline:y/H,x:x/W,w:w/W,color:shade});
   return w
  }
  const bar=(x,y,w,h,fill)=>items.push({type:'rect',x:x/W,y:y/H,w:w/W,h:h/H,color:fill});
  const line=(points,stroke=2,fill=accent)=>items.push({type:'line',points:points.map(([x,y])=>[x/W,y/H]),stroke:stroke/H,color:fill});
  const tile=(i,x,y,ext)=>{
   pg.drawPage(symbols[i],{x,y:H-y-high,width:wide,height:high});
   destination(doc,pg,details[i],x,y,wide,high+ext)
  };
  pg.drawRectangle({x:0,y:0,width:W,height:H,color:color('#efeff2')});
  // The sloping book mark mirrors the generator's icon.
  for(let k=0;k<4;k++)bar(outer+11-k*3.75,38+k*7.7,27,5.5,accent);
  bar(outer+10,69,17,5.5,accent);
  text(buildName,outer+54,69,27,500);
  for(const [i,t] of ['Текст','Фото','Смелость'].entries()){
   const x=W-outer-516+i*172;
   const w=text('0'+(i+1)+'   '+t,x,67,23,500,i===n?accent:muted,165);
   if(i===n)bar(x,78,w,2.7,accent);
   else destination(doc,pg,guidePages[i].pg,x-4,33,w+12,48)
  }
  text(title,outer,148,61,500,ink,1030);
  const msg=n!==2?'Нажми на разворот, чтобы рассмотреть его ближе.':'Один и тот же материал при разной смелости.';
  text(msg,W-outer-586,145,23,400,muted,586);
  if(n!==2){
   for(let j=0;j<4;j++){
    const i=4*n+j,x=outer+(j%2)*(wide+gutter),y=top+Math.floor(j/2)*(high+cap);
    tile(i,x,y,95);
    const b=y+high;
    text(pad(i+1),x,b+47,30,500,accent);
    text(COLLECTION[61+i][0],x+61,b+47,36,500,ink,wide-107);
    const tip=x+wide-6;
    line([[tip-22,b+48],[tip,b+26]],3);
    line([[tip-19,b+26],[tip,b+26],[tip,b+45]],3);
    text(references[i][1],x,b+87,22,400,muted,wide);
   }
  }else{
   for(const [j,p] of levels.entries()){
    const x=outer+j*(wide+gutter);
    text(p+'%',x,top-22,31,500,accent,wide);
    bar(x+104,top-37,wide-104,4,'#d5d2e4');
    bar(x+104,top-37,(wide-104)*p/100,4,accent)
   }
   for(const [r,i] of trajectories.entries()){
    const y=top+r*(high+cap);
    const w=text(pad(i+1),outer,y+high+36,24,500,accent);
    text(COLLECTION[61+i][0],outer+w+15,y+high+36,25,500);
    for(let j=0;j<3;j++)tile(j===2?i:8+2*r+j,outer+j*(wide+gutter),y,0)
   }
  }
  await type.drawScene(pg,{w:W,h:H,items},0,W);
  assert.equal(pg.node.Annots().size(),n===2?8:6);
 }
 const outline=guidePages.map(g=>[g.title,g.pg]);
 for(const [i,d] of details.entries()){
  const section=i<8?Math.floor(i/4):2;
  outline.push([labels[i],d]);
  // Keep the centre free for text selection. A small corner links back.
  destination(doc,d,guidePages[section].pg,0,0,0.07*d.getWidth(),0.08*d.getHeight())
 }
 bookmarks(doc,outline)
}
function project(bytes){
 const state={version:1,editableType:true,files:[docs[0].name],units,saved:[],index:0,publication,jacketProfile:null,pressProfile:pressSettings(),seriesCurve:null};
 const file=fflate.zipSync({'book.json':fflate.strToU8(JSON.stringify(state)),'0.pdf':bytes},{level:0});
 const check=fflate.unzipSync(file);
 assert.deepEqual(JSON.parse(fflate.strFromU8(check['book.json'])),JSON.parse(JSON.stringify(state)));
 assert(Buffer.from(check['0.pdf']).equals(bytes));
 return file
}
(async()=>{
 const bytes=fs.readFileSync('vendor/Montage.pdf'),pdf=await PDFEngine.open(bytes);
 docs=[{name:'Montage.pdf',bytes,pdf}];index=0;
 publication=readPublication({});
 const {width:w,height:h}=await pdf.size(0);
 units=references.map(([i],j)=>({part:{d:0,i,w,h},spread:true,s:{...recipe(61+j),keep:true,power:100}}));
 pubRefreshIndex();
 const file=project(bytes),jobs=units.map((u,i)=>({u,i})),labels=units.map((u,i)=>legend(i));
 for(const i of trajectories)for(const power of levels.slice(0,-1)){
  const from=units[i];
  jobs.push({u:{...from,s:{...from.s,power}},i});labels.push(legend(i,power))
 }
 const res=await exportArt(jobs,'pdf',98,false,()=>{},{lossless:false});
 const doc=await PDFLib.PDFDocument.load(new Uint8Array(await res.blob.arrayBuffer()));
 const details=doc.getPages();
 assert.equal(details.length,12);
 await guides(doc,details,labels);
 doc.setTitle('Сдвиг · Восемь способов связать текст и изображение');
 doc.setCreator(buildName);
 const out=await doc.save();
 assert(out.length<35e6,'Proof file is too large');
 const proof=await PDFEngine.open(out.slice());assert.equal(proof.count,15);
 const seen=new Set();
 for(let i=0;i<proof.count;i++){
  const rd=await proof.render(i,660);
  assert(rd.lines.length>0,'Missing live text on page '+(i+1));
  const hash=require('node:crypto').createHash('sha256').update(rd.canvas.toBuffer('image/png')).digest('hex');
  assert(!seen.has(hash),'Duplicate layout on page '+(i+1));seen.add(hash);
  console.log(i+1,(titles[i]||labels[i-3]),rd.lines.length,'live lines')
 }
 await proof.close();await pdf.close();
 fs.writeFileSync('Sdvig-Folios.pdf',out);
 fs.writeFileSync('Sdvig-Folios.sdvig',file);
 console.log('PDF',out.length,'project',file.length);
})().catch(e=>{console.error(String(e.stack).slice(-1200));process.exitCode=1})
