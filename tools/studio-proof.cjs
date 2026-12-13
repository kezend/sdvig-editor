'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
require('../tests/runtime.cjs');
globalThis.PDFLib=require('pdf-lib');
globalThis.fflate=require('../vendor/zip.js');
const html=fs.readFileSync('Sdvig.html','utf8');
const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
vm.runInThisContext(js.slice(0,js.indexOf('const $=s=>document.querySelector(')));
const buildName=html.match(/<title>([^—]+?)\s*—/)[1].trim();
// Compiled from the live scene, with clickable vector overviews.
const pad=i=>String(i).padStart(2,'0');
async function plate(doc,group,k){
 const W=1720,margin=42,gap=24,top=142,caption=54;
 const {start,count,cols,title,note,names}=group;
 const pages=doc.getPages().slice(4+start,4+start+count);
 const faces=await doc.embedPages(pages);
 const wide=(W-margin*2-gap*(cols-1))/cols,high=wide*faces[0].height/faces[0].width;
 const H=top+Math.ceil(count/cols)*(high+caption)+5;
 const front=doc.insertPage(k,[W,H]);doc.removePage(k+1);
 const type=onestVectorLayer(doc),items=[],black='#17171c',grey='#585860',ink='#6046ee';
 const bar=(x,y,w,h,color)=>items.push({type:'rect',x:x/W,y:y/H,w:w/W,h:h/H,color});
 function label(text,x,baseline,size,weight=500,color=black,right=false){
  const width=copyMeasure('Onest',weight,0)(text)*size;
  items.push({type:'text',x:(right?x-width:x)/W,baseline:baseline/H,px:size/H,w:width/W,weight,font:'Onest',color,text});
  return width
 }
 front.drawRectangle({x:0,y:0,width:W,height:H,color:PDFLib.rgb(.947,.947,.963)});
 for(let j=0;j<4;j++)bar(margin+13-j*4.3,37+j*9.5,33,7,ink);
 bar(margin+13,75,21,7,ink);
 label(title,margin+68,80,55);
 label(note,margin+68,116,22,400,grey);
 label('Сдвиг 10.0     /     '+pad(k+1)+'    —    04',W-margin,55,23,500,black,true);
 label('Нажми на разворот, чтобы увеличить',W-margin,104,21,400,grey,true);
 for(const [i,face] of faces.entries()){
  const x=margin+i%cols*(wide+gap),y=top+Math.floor(i/cols)*(high+caption),b=y+high;
  front.drawPage(face,{x,y:H-b,width:wide,height:high});
  label(pad(i+1),x,b+29,20,500,ink);
  const n=label(names[i],x+42,b+29,21,500);
  assert(n+42<=wide,names[i]);
  if(k===1)bar(x,b-1,wide*evolutionSteps[i][2]/100,4,ink);
  const ann=doc.context.register(doc.context.obj({Type:'Annot',Subtype:'Link',Rect:[x,H-b-32,x+wide,H-y],Border:[0,0,0],Dest:[pages[i].ref,'Fit']}));
  front.node.addAnnot(ann)
 }
 await type.drawScene(front,{w:W,h:H,items},0,W);
 assert.equal(front.node.Annots().size(),count)
}
(async()=>{
 const bytes=fs.readFileSync('vendor/Montage.pdf'),pdf=await PDFEngine.open(bytes);
 docs=[{name:'Montage.pdf',bytes,pdf}];index=1;
 const {width:w,height:h}=await pdf.size(0);
 units=[7,1,2,6,4,0].map((i,j)=>({part:{d:0,i,w,h},spread:true,s:{...exampleStyle(i),power:[0,27,44,62,80,100][j]}}));
 const head={font:'Onest',weight:700,track:-2,width:91},body={font:'Onest',weight:400,align:'left',optical:60};
 publication=readPublication({evolution:{1:evolutionProfile({lanes:[[0,10],[6,25],[9,40],[0,55],[0,70],[12,85],[75,95],[85,100]]})},typeShelf:[{mode:'para',name:'Заголовок главы',style:head},{mode:'para',name:'Основная колонка',style:body}]});
 const tree={batches:[],active:0,last:0,stars:[],options:treeMask()};
 treeGrow(tree,0,treeMask(),random32(348));
 treeGrow(tree,4,[true,true,true,false,true,true,false],random32(723));
 tree.last=1;tree.stars=[4,8,13];tree.active=4;
 units[1].tree=readTree(tree);units[1].alt=treeNode(tree,4);
 units[2].smart=readSmart({mode:'columns',min:9,columns:2,margin:10,gutter:6});
 units[2].proType=readProType({rules:[{role:'head',style:head},{role:'body',style:body}]});
 const film=stockLeaf({width:168,height:264,kind:'fold',flap:40,paper:'vellum',show:43,holes:'ellipse',x:46,y:66,holeW:65,holeH:65});
 units[2].stock=[null,film];units[3].stock=[stockReverse(film),null];
 pubRefreshIndex();
 const state={version:1,editableType:true,files:['Montage.pdf'],units,saved:[],index:1,publication,jacketProfile:null,pressProfile:pressSettings(),seriesCurve:null};
 const file=fflate.zipSync({'book.json':fflate.strToU8(JSON.stringify(state)),'0.pdf':bytes},{level:0});
 assert.equal(JSON.parse(fflate.strFromU8(fflate.unzipSync(file)['book.json'])).units[1].tree.batches.length,2);
 fs.writeFileSync('Sdvig-Studio.sdvig',file);
 console.log('Project saved',units.map(u=>[u.s.edition,seriesLabel(u.s),u.s.power]));
 if(process.argv.includes('--project'))return pdf.close();
 const jobs=[
  ...Array.from({length:12},(_,j)=>({u:{...units[1],alt:treeNode(tree,j+1)},i:1})),
  ...evolutionSteps.map(([,a,b])=>({u:{...units[5],s:{...units[5].s,power:b}},i:5})),
  ...units.map((u,i)=>({u,i}))];
 const res=await exportArt(jobs,'pdf',88,false,()=>{},{lossless:false});
 const doc=await PDFLib.PDFDocument.load(new Uint8Array(await res.blob.arrayBuffer()));
 assert.equal(doc.getPageCount(),26);
 const screens=[
  {title:'12 вариантов при 27%',note:'Пресет «'+seriesLabel(units[1].s)+'». В проекте у четвёртого варианта есть ещё 12 ответвлений.',names:Array.from({length:12},(_,j)=>j===3?'С него начата новая серия':j===7?'В избранном':''),start:0,count:12,cols:4},
  {title:'Как растёт «Разлом»',note:'Один разворот на восьми этапах. Открой в проекте последний разворот и выбери «Этапы смелости».',names:evolutionSteps.map(([t,a,b])=>b+'%    '+t),start:12,count:8,cols:4},
  {title:'Ритм книги',note:'Шесть разворотов проекта. Чтобы увидеть кальку и высечку на третьем, открой «Книга → Макет книги».',names:units.map(u=>u.s.power+'%    '+(u.s.power?seriesLabel(u.s):'Оригинал')),start:20,count:6,cols:3}
 ];
 for(let k=0;k<4;k++)doc.insertPage(0,[50,50]);
 for(const [k,screen] of screens.entries())await plate(doc,screen,k);
 await materialPlate(doc);
 doc.setTitle('Сдвиг 10.0 · Варианты, этапы и ритм книги');doc.setCreator(buildName);
 const out=await doc.save();fs.writeFileSync('Sdvig-Studio.pdf',out);
 console.log('PDF',out.length);
 const copy=await PDFEngine.open(out.slice());assert.equal(copy.count,30);
 for(let i=0;i<copy.count;i++){
  const rd=await copy.render(i,560);
  assert(rd.lines.length>0,'no live text on '+(i+1));
 }
 await copy.close();await pdf.close();console.log('Verified all 30 pages.')
})().catch(e=>{console.error(String(e.stack).slice(-1200));process.exitCode=1})

// These mockups simulate paper. All 26 flat layouts remain separate PDF pages.
async function materialPlate(doc){
 const book=stockPages(units,pressSettings()),films=new Map(),cache=new Map();
 for(const f of book.pages){
  if(f.turn===0||f.turn===5)continue;
  if(!cache.has(f.i))cache.set(f.i,await stockArtwork(f));
  films.set(f,renderLiveScene(stockFaceScene(cache.get(f.i),f,true),1220))
 }
 const W=1720,H=882,items=[],type=onestVectorLayer(doc);
 const pg=doc.insertPage(3,[W,H]);doc.removePage(4);
 const label=(text,x,baseline,size,color='#17171c',weight=500)=>{
  const width=copyMeasure('Onest',weight,0)(text)*size;
  assert(x+width<=W-26,text);
  items.push({type:'text',x:x/W,baseline:baseline/H,px:size/H,w:width/W,weight,font:'Onest',color,text})
 };
 pg.drawRectangle({x:0,y:0,width:W,height:H,color:PDFLib.rgb(.914,.914,.929)});
 label('Калька и высечка',44,82,55);label('Сдвиг 10.0     /     04    —    04',1370,69,23);
 label('Третий разворот. Правая полоса из кальки, клапан 40 мм, круглое окно диаметром 65 мм.',46,120,23,'#585860',400);
 for(let i=0;i<2;i++){
  const out=stockPreview(book.spreads[2],book.pages,films,!!i,!!i).out;
  const jpg=await doc.embedJpg(out.toDataURL('image/jpeg',.95).split(',')[1]);
  const width=828,height=width*out.height/out.width,x=20+i*850;
  pg.drawImage(jpg,{x,y:H-156-height,width,height});
  label(pad(i+1),x+25,794,25,'#6046ee');
  label(i?'Клапан раскрыт':'Клапан сложен',x+80,794,27);
  label(i?'Направляющие видны только в макете.':'Сквозь окно видна следующая полоса.',x+80,833,22,'#585860',400)
 }
 await type.drawScene(pg,{w:W,h:H,items},0,W)
}
