'use strict';
// Repeat a single input to compare the geometry, independent of subject
// matter, and export using the actual selectable text and image renderer.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
require('../tests/runtime.cjs');
globalThis.PDFLib=require('pdf-lib');
globalThis.fflate=require('../vendor/zip.js');
const js=[...fs.readFileSync('Sdvig.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
vm.runInThisContext(js.slice(0,js.indexOf('const $=s=>document.querySelector(')));
(async()=>{
 const bytes=fs.readFileSync('vendor/Montage.pdf'),pdf=await PDFEngine.open(bytes);
 docs=[{pdf,bytes,name:'Montage.pdf'}];index=0;
 const {width:w,height:h}=await pdf.size(0);
 const names=randomFormNames,levels=names.map((n,i)=>i+1);
 units=levels.map(variant=>({part:{d:0,i:0,w,h},spread:true,s:{...recipe(1,{...fresh(),keep:true}),power:100,shapeMode:'form',variant,protectPhotos:true}}));
 const job=await exportArt(units.map((u,i)=>({u,i})),'pdf',96,false,()=>{},{lossless:true});
 const raw=new Uint8Array(await job.blob.arrayBuffer());
 const doc=await PDFLib.PDFDocument.load(raw);
 const children=doc.getPages();
 const pieces=await doc.embedPages(children);
 const W=1740,gap=22,margin=38,wide=(W-2*margin-3*gap)/4,high=wide*h/w;
 const top=115,H=top+high*3+211;
 const front=doc.insertPage(0,[W,H]),type=onestVectorLayer(doc);
 const items=[];
 function label(text,x,baseline,size,weight=500,color='#17171a',right=false){
   const width=copyMeasure('Onest',weight,0)(text)*size;
   items.push({type:'text',x:(right?x-width:x)/W,baseline:baseline/H,px:size/H,w:width/W,weight,font:'Onest',color,text});
 }
 front.drawRectangle({x:0,y:0,width:W,height:H,color:PDFLib.rgb(.935,.935,.94)});
 label('Разлом   /   12 форм',margin-1,71,46,500);
 label('Смелость 100%',margin+505,71,32,400,'#67666d');
 label('Поле / Контур',W-margin,47,20,500,'#151517',true);
 label('Сдвиг 8.4',W-margin,73,18,400,'#64646b',true);
 for(const [i,page] of pieces.entries()){
   const x=margin+i%4*(wide+gap),y=top+Math.floor(i/4)*(high+68);
   front.drawPage(page,{x,y:H-y-high,width:wide,height:high});
   label(String(levels[i]).padStart(2,'0'),x,y+high+31,21,500);
   label(names[i],x+wide,y+high+31,21,400,'#515056',true);
   const ann=doc.context.register(doc.context.obj({Type:'Annot',Subtype:'Link',Rect:[x,H-y-high-38,x+wide,H-y],Border:[0,0,0],Dest:[children[i].ref,'Fit']}));
   front.node.addAnnot(ann)
 }
 await type.drawScene(front,{w:W,h:H,items},0,W);
 doc.setTitle('Разлом · 12 форм');doc.setSubject('Один разворот при смелости 100%');doc.setCreator('Сдвиг 8.4');
 const out=await doc.save();
 const copy=await PDFEngine.open(out.slice());
 assert.equal(copy.count,13);
 const buf=await prepare(units[0],0,Math.round(Math.max(w,h)*96/72),true,{lossless:true});
 const plain=a=>a.replace(/\s/gu,'');
 for(const [i,u] of units.entries()){
  const scene=liveScene(u,buf),page=await copy.render(i+1,740);
  const words=scene.items.filter(q=>q.type==='text'&&q.role!=='accent').map(q=>q.text);
  const letters=plain(page.lines.map(q=>q.text).join(''));
  const missing=words.filter(t=>!letters.includes(plain(t)));
  console.log(names[i],words.length,'live rows,',page.images.length,'images,',missing.length,'missing');
  assert.deepEqual(missing,[]);
 }
 fs.writeFileSync('Sdvig-Forms.pdf',out);
 await copy.close();await pdf.close()
})().catch(e=>{console.error(String(e.stack).slice(-920));process.exitCode=1})
