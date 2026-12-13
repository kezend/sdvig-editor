'use strict';
// Build an editable six-spread exercise and export the book with linked contents.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
require('../tests/runtime.cjs');
globalThis.PDFLib=require('pdf-lib');globalThis.fflate=require('../vendor/zip.js');
const html=fs.readFileSync('Sdvig.html','utf8');
const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
vm.runInThisContext(js.slice(0,js.indexOf('const $=s=>document.querySelector(')));
(async()=>{
 const bytes=fs.readFileSync('vendor/Montage.pdf'),pdf=await PDFEngine.open(bytes);
 docs=[{name:'Montage.pdf',pdf,bytes}];
 const order=[7,6,2,1,4,0];
 const names=['Целое и деталь','Внешние данные и форма','Варианты одного цветка','Связи внутри буквы','Как автор выбирает вариант','Поле и контур'];
 const cfg=readTimeline({from:2,to:7,
  layers:[{edition:40,weight:[[0,100],[.4,69],[.8,19],[1,0]],power:[[0,0],[.2,26],[.55,69],[1,98]]},
          {edition:1,weight:[[0,0],[.4,31],[.8,81],[1,100]],power:[[0,0],[.2,7],[.55,50],[.8,84],[1,100]]}],
  grain:[[0,0],[.4,5],[1,27]],
  anchor:{kind:'quote',width:60,size:16,x:[[0,93],[1,7]],y:[[0,94],[1,94]],text:'Одно смещение',color:'#3323d1'}});
 for(const [j,i] of order.entries()){
  const {width:w,height:h}=await pdf.size(i);
  const u={part:{d:0,i,w,h},spread:true,s:{...fresh(),keep:true,protectPhotos:true}};
  units.push(timelineUnit(u,cfg,j/(order.length-1)))
 }
 const book='Генеративный дизайн';
 publication=readPublication({name:book,numbers:true,style:'01',master:'base',widows:2,perPage:6,tocSize:21,
   templates:[pubMaster({size:11,inset:6,name:'Номер полосы',color:'#3323d1'}),pubMaster({id:'lines',name:'Колонтитулы',top:'{глава}',rule:true}),pubMaster({id:'band',name:'Цветной край',bar:3.5,accent:'#3323d1'})],
   toc:units.map((u,i)=>({key:pubKey(u),title:names[i],manual:true}))});
 const toc=pubSpecial('toc',units[0],0);toc.part.special='pgcontents';
 units.unshift(toc);index=1;pubRefreshIndex();
 const profile=pressSettings({marks:true,outer:3,top:3,bottom:3,inner:3,margin:5,black:true});
 const j=jacketDefaults(units[0],docs[0].name,profile);
 Object.assign(j,{left:60,right:60,spine:10,margin:12,folds:true,marks:true,tint:'#3323d1',paper:'#f6f5ee',spineInk:'#3323d1'});
 j.text.front.text='Генеративный дизайн';j.text.front.size=66;j.text.frontNote.size=22;
 j.text.back.text='От одной детали к целой композиции. На каждом развороте фраза «Одно смещение» движется чуть левее, а вёрстка вокруг неё меняется.';j.text.back.size=20;j.text.back.width=62;
 j.text.left.text='01 — 06';j.text.right.text='Итерации';j.text.left.size=20;j.text.right.size=20;
 j.text.backNote.text='Сдвиг    /    09';j.text.spine.text='Генеративный дизайн';j.text.spine.size=14;
 jacketProfile=jacketSettings(j);
 const state={version:1,editableType:true,files:[docs[0].name],index,units,saved:[],seriesCurve:null,publication,jacketProfile,pressProfile:profile};
 const file=fflate.zipSync({'book.json':fflate.strToU8(JSON.stringify(state)),'0.pdf':bytes},{level:0});
 fs.writeFileSync('Sdvig-Book.sdvig',file);
 const cover=await jacketPDF(jacketProfile,{},profile);
 fs.writeFileSync('Sdvig-Cover.pdf',new Uint8Array(await cover.arrayBuffer()));
 const jobs=units.map((u,i)=>({u,i}));
 const art=await exportArt(jobs,'pdf',144,false,n=>console.log('Export',n),{lossless:true});
 const out=new Uint8Array(await art.blob.arrayBuffer()),check=await PDFLib.PDFDocument.load(out);
 assert.equal(check.getPageCount(),7);
 assert.equal(check.getPage(0).node.Annots().size(),12);
 const parsed=await PDFEngine.open(out);
 for(let i=1;i<=6;i++)assert((await parsed.lines(i)).map(q=>q.text).join(' ').includes('смещение'),'Missing anchor on '+i);
 fs.writeFileSync('Sdvig-Book.pdf',out);
 console.log('OK',out.length,file.length);
 process.exit(0)
})().catch(e=>{console.error(e);process.exit(1)})

