'use strict';
// Build both deliverables from the same six models. Run from the project root
// after building Sdvig.html. The index embeds vector pages, never thumbnails.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
require('../tests/runtime.cjs');
globalThis.PDFLib=require('pdf-lib');
globalThis.fflate=require('../vendor/zip.js');
const html=fs.readFileSync('Sdvig.html','utf8');
const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
vm.runInThisContext(js.slice(0,js.indexOf('const $=s=>document.querySelector(')));
const buildName=html.match(/<title>([^—]+?)\s*—/)[1].trim();
const dry=process.argv.includes('--check');
const plain=t=>t.replace(/[\s\u00ad]+/gu,'');
function makeSettings(rows,graphics=true){
 const [[edition,power,baseWeight],...extra]=rows;
 assert.equal(rows.reduce((n,r)=>n+r[2],0),100);
 const s={...recipe(edition,{...fresh(),keep:true}),power};
 if(!graphics)s.graphics=false;
 if(extra.length){
  s.baseWeight=baseWeight;
  s.stack=extra.map(([edition,power,weight])=>({edition,power,weight}))
 }
 return s
}
function entries(s){
 return [{edition:s.edition,power:s.power,weight:s.baseWeight??100},...s.stack||[]]
}
function saveBook(data){
 const state={version:1,editableType:true,files:[docs[0].name],index:2,units,saved:[],seriesCurve:null};
 const file=fflate.zipSync({'book.json':fflate.strToU8(JSON.stringify(state)),'0.pdf':data},{level:0});
 const unpacked=fflate.unzipSync(file);
 assert.deepEqual(JSON.parse(fflate.strFromU8(unpacked['book.json'])),JSON.parse(JSON.stringify(state)));
 assert(Buffer.from(unpacked['0.pdf']).equals(data));
 if(!dry)fs.writeFileSync('Sdvig-Mix.sdvig',file)
}
async function makeIndex(doc,w,h){
 const pages=doc.getPages(),embedded=await doc.embedPages(pages);
 const W=1600,margin=40,gap=25,wide=(W-2*margin-2*gap)/3,high=wide*h/w;
 const top=122,cap=170,H=top+2*(high+cap)-5;
 const front=doc.insertPage(0,[W,H]),type=onestVectorLayer(doc);
 const items=[],purple='#6046ee',dim='#686775',dark='#17171c',tints=[purple,'#9284ff','#c6bfff'];
 function label(text,x,baseline,size,weight=500,color=dark,right=false,limit=Infinity){
  const width=copyMeasure('Onest',weight,0)(text)*size;
  assert(width<=limit,'Index label overflows '+text);
  items.push({type:'text',x:(right?x-width:x)/W,baseline:baseline/H,px:size/H,w:width/W,weight,font:'Onest',color,text});
  return width
 }
 function bar(x,y,w,h,color){items.push({type:'rect',x:x/W,y:y/H,w:w/W,h:h/H,color})}
 front.drawRectangle({x:0,y:0,width:W,height:H,color:PDFLib.rgb(.945,.945,.959)});
 for(let j=0;j<4;j++)bar(margin+13-j*4.3,35+j*9.5,33,7,purple);
 bar(margin+13,73,21,7,purple);
 label('Микшер пресетов',margin+66,78,51);
 label('Нажми на миниатюру, чтобы открыть разворот',W-margin,77,19,400,dim,true);
 label(buildName+'     /     Поле и контур',W-margin,47,20,500,dark,true);
 for(const [i,page] of embedded.entries()){
  const x=margin+i%3*(wide+gap),y=top+Math.floor(i/3)*(high+cap),b=y+high;
  const s=units[i].s,layers=entries(s);
  front.drawPage(page,{x,y:H-y-high,width:wide,height:high});
  let left=x;
  for(const [j,m] of layers.entries()){
   const width=wide*m.weight/100;
   bar(left+(j?2:0),b+13,width-(j?2:0),4,tints[j]);
   left+=width
  }
  label(String(i+1).padStart(2,'0'),x,b+46,18,500,purple);
  label(s.graphics===false?'Без графики':'С графикой',x+37,b+46,18,500);
  label('Доля',x+wide-131,b+46,16,400,dim,true);
  label('Смелость',x+wide,b+46,16,400,dim,true);
  for(const [j,m] of layers.entries()){
   const row=b+76+j*26;
   bar(x+6,row-12,10,10,tints[j]);
   label(COLLECTION[m.edition][0],x+37,row,21,500,dark,false,wide-242);
   label(m.weight+'%',x+wide-131,row,20,500,dark,true);
   label(m.power+'%',x+wide,row,20,400,dark,true)
  }
  const ann=doc.context.register(doc.context.obj({Type:'Annot',Subtype:'Link',Rect:[x,H-b-cap+27,x+wide,H-y],Border:[0,0,0],Dest:[pages[i].ref,'Fit']}));
  front.node.addAnnot(ann)
 }
 await type.drawScene(front,{w:W,h:H,items},0,W);
 assert.equal(front.node.Annots().size(),6);
 doc.setTitle('Микшер пресетов · 6 разворотов');
 doc.setSubject('Графика, смелость и доля каждого пресета на одном исходном развороте');
 doc.setCreator(buildName)
}
(async()=>{
 const bytes=fs.readFileSync('vendor/Montage.pdf'),pdf=await PDFEngine.open(bytes);
 docs=[{pdf,bytes,name:'Montage.pdf'}];index=0;
 const {width:w,height:h}=await pdf.size(0);
 const settings=[
  makeSettings([[1,100,100]]),
  makeSettings([[1,100,100]],false),
  makeSettings([[1,100,70],[40,90,30]]),
  makeSettings([[1,100,30],[40,90,70]]),
  makeSettings([[20,85,60],[44,95,40]]),
  makeSettings([[40,72,45],[1,95,35],[41,80,20]])
 ];
 units=settings.map(s=>({part:{d:0,i:0,w,h},spread:true,s}));
 const dpi=108,job=await exportArt(units.map((u,i)=>({u,i})),'pdf',dpi,false,()=>{},{lossless:true});
 const doc=await PDFLib.PDFDocument.load(new Uint8Array(await job.blob.arrayBuffer()));
 assert.equal(doc.getPageCount(),6);
 await makeIndex(doc,w,h);
 const out=await doc.save(),copy=await PDFEngine.open(out.slice());
 assert.equal(copy.count,7);
 const buf=await prepare(units[0],0,Math.round(Math.max(w,h)*dpi/72),true,{lossless:true});
 const hashes=new Set();
 for(const [i,u] of units.entries()){
  const scene=liveScene(u,buf),page=await copy.render(i+1,810);
  const words=scene.items.filter(q=>q.type==='text'&&q.role!=='accent').map(q=>q.text);
  assert(words.length>0);
  const letters=plain(page.lines.map(q=>q.text).join(''));
  const missing=words.filter(t=>!letters.includes(plain(t)));
  assert.deepEqual(missing,[],'Missing text in spread '+(i+1)+' '+missing.join(' / '));
  hashes.add(require('node:crypto').createHash('sha256').update(page.canvas.toBuffer('image/png')).digest('hex'));
  console.log(i+1,entries(u.s).map(m=>COLLECTION[m.edition][0]).join(' + '),words.length,'selectable source rows')
 }
 await copy.close();await pdf.close();
 if(!dry)assert.equal(hashes.size,6,'The six rendered spreads should all be distinct.');
 if(!dry)fs.writeFileSync('Sdvig-Mix.pdf',out);
 saveBook(bytes)
})().catch(e=>{console.error(String(e.stack).slice(-1200));process.exitCode=1})
