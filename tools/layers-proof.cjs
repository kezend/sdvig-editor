'use strict';
// Run from the studio root with Node 24. Rebuild, save and reopen with the
// editor's own source functions. The guide's rendered images never enter it.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
require('../tests/runtime.cjs');
globalThis.PDFLib=require('pdf-lib');
globalThis.fflate=require('../vendor/zip.js');
const source=name=>fs.readFileSync('src/'+name+'.js','utf8');
const build=fs.readFileSync('build.py','utf8');
const order=key=>JSON.parse(build.split("'"+key+"':js(")[1].split('for f in ')[1].split(']')[0].replaceAll("'",'"')+']');
const appOrder=order('APP');
assert(appOrder.includes('app'));
const core=[...order('TYPE'),'effects',...appOrder.slice(0,appOrder.indexOf('app')),'guide-restore','form-geometry','color-swap'];
vm.runInThisContext([...new Set(core)].map(source).join('\n;\n'));
const app=source('app');
function section(start,end){
 const i=app.indexOf(start),j=app.indexOf(end,i);
 assert(i>=0&&j>i,'missing editor section '+start);
 return app.slice(i,j)
}
// Stub the terminal UI, but exercise the native import, state validation,
// project archive, PDF extraction, preset and scene code paths.
vm.runInThisContext([
 `let archive,view,dirty=false,historyBack=[],historyNext=[],modifiedOnly=false,onlyPicked=false,picking=false,lastPick=0,wallSize,assets={},assetData={};
 const pairStorage=new Map(),modal={close(){}},$=()=>({}),escapeText=String;
 function download(blob){archive=blob}
 function showDialog(title){if(title==='Файл не открылся')throw Error(title)}
 function changeView(v){view=v}
 function notify(){} function hButtons(){}`,
 source('series').split('function intervalValues(')[0],
 section('const makeUnit=', 'function download('),
 section('function saveProject(', "click('#saveFile'"),
 section('let appendFiles=', 'function openPicker('),
 section('function validatedState(', "$('#files').onchange=")
].join('\n;\n'));
(async()=>{
 const name='Sdvig-Layers.sdvig';
 const original=fs.readFileSync('vendor/Montage.pdf');
 guideSource=new Uint8Array(original);
 await loadFiles([{name:'Montage.pdf',data:guideSource,rebuild:true}],false,false,false);
 assert.equal(units.length,31);
 index=0;
 saved=randomFormNames.map((name,k)=>({i:0,u:{...clone(units[0]),s:{...recipe(1,{...fresh(),keep:true}),power:100,shapeMode:'form',variant:k+1,protectPhotos:true}}}));
 saveProject();
 const bytes=new Uint8Array(await archive.arrayBuffer());
 const file=new File([bytes],name);
 index=8;view='grid';
 await openDocs([file]);
 assert.equal(view,'edit');assert.equal(index,0);
 assert.equal(units.length,31);assert.equal(docs.length,1);
 assert.deepEqual(saved.map(item=>randomFormName(item.u.s)),randomFormNames);
 assert(Buffer.from(docs[0].bytes).equals(original));
 assert.deepEqual(units.slice(0,16).map(u=>u.s.edition),Array.from({length:16},(_,i)=>i));
 assert.deepEqual(units.slice(16,25).map(u=>u.s.power),[0,1,25,50,75,100,125,150,200]);
 assert.deepEqual(units.slice(-5).map(u=>u.prev.map(c=>c.local?c.s.edition:-2)),[[2,-1],[-1,3],[2,3],[0,0],[-2,-2]]);
 let rows=0,photos=0;
 for(const [i,u] of units.entries()){
  const buf=await prepare(u,i,515),scene=liveScene(u,buf);
  const text=scene.stock.filter(q=>q.type==='text'&&q.role!=='accent'&&q.uid&&q.text.trim());
  const images=scene.stock.filter(q=>q.type==='image'&&!q.background&&q.uid);
  assert(text.length&&images.length,'no source layers on spread '+(i+1));
  assert(scene.stock.every(q=>q.bitmap!==buf.input.canvas),'rasterized source on spread '+(i+1));
  rows+=text.length;photos+=images.length
 }
 await docs[0].pdf.close();
 fs.writeFileSync(name,bytes);
 console.log(name,bytes.length,'bytes, reopened on spread 1 of 31,',rows,'source rows,',photos,'photos')
})().catch(e=>{console.error(String(e.stack).slice(-900));process.exitCode=1});
