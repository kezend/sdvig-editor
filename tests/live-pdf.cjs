'use strict';
// Run from iteration-studio with node tests/live-pdf.cjs.
// BOOK may point to another copy of the same 125-page research manuscript.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const file=process.env.BOOK||'build/research-125.pdf';
if(!fs.existsSync(file)){
 if(process.env.BOOK)throw Error('BOOK not found: '+file);
 console.log('live-pdf — локальный PDF не найден, проверка пропущена');process.exit(0)
}
require('./runtime.cjs');
globalThis.PDFLib=require('pdf-lib');
globalThis.fflate=require('../vendor/zip.js');
const html=fs.readFileSync('Sdvig.html','utf8');
const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
vm.runInThisContext(js.slice(0,js.indexOf('const $=s=>document.querySelector(')));
const key=PDFLib.PDFName.of;
const stream=s=>new TextDecoder().decode(PDFLib.decodePDFRawStream(s).decode());
const norm=s=>s.replace(/\s+/gu,' ').trim();

// Recover the painted characters independently from the CID mapping. A
// screenshot with an invisible text overlay must not satisfy this check.
function textOperators(page){
 const resources=page.node.Resources(),maps=new Map();
 for(const [name,ref] of resources.lookup(key('Font')).entries()){
  const font=page.doc.context.lookup(ref);
  const map=stream(font.lookup(key('ToUnicode')));
  const pairs=[...map.matchAll(/<([a-f0-9]{4})> <([a-f0-9]{4,8})>/gi)];
  maps.set(String(name),new Map(pairs.map(([,a,b])=>[a,new TextDecoder('utf-16be').decode(Buffer.from(b,'hex'))])))
 }
 const content=page.node.Contents().asArray().map(r=>stream(page.doc.context.lookup(r))).join('\n');
 assert(!/\b[37] Tr\b/.test(content),'Invisible PDF text');
 return [...content.matchAll(/BT\n([\s\S]*?)\nET/g)].map(([,run])=>{
  let map,text='';
  for(const line of run.split('\n')){
   if(line.endsWith(' Tf'))map=maps.get(line.split(' ')[0]);
   if(/ T[jJ]$/.test(line))for(const [,codes] of line.matchAll(/<([a-f0-9]+)>/gi)){
    for(const cid of codes.match(/..../g)){assert(map.has(cid));text+=map.get(cid)}
   }
  }
  return norm(text)
 })
}
(async()=>{
 const bytes=fs.readFileSync(file),pdf=await PDFEngine.open(bytes);
 docs=[{pdf,bytes,name:'book.pdf'}];units=[];index=0;
 const part=async i=>{const {width:w,height:h}=await pdf.size(i);return {d:0,i,w,h}};
 const expected=[];
 for(const [i,power,variant] of [[53,27,1],[41,27,624],[1,27,624],[53,27,0],[111,100,0],[123,160,0]]){
  const u={part:await part(i),right:await part(i+1),spread:true,
   s:{...recipe(1),flow:'preset',keep:true,power,variant}};
  u.prev=[{part:u.part,s:fresh()},{part:u.right,s:fresh()}];
  units.push(u);
  const b=await prepare(u,units.length-1,1600,true),scene=liveScene(u,b,false);
  assert(scene&&scene.items.some(q=>q.type==='text'&&q.role==='body'));
  assert.equal(scene.items.filter(q=>q.type==='image'&&!q.background).length,b.input.images.length);
  // The classic plate also carries one text-free grain/tear layer. Its
  // accent text is clipped across the seam. Check the full typeset story
  // separately from intentionally clipped display words.
  const bg=scene.items.filter(q=>q.type==='image'&&q.background).length;
  assert.equal(bg,variant?0:1);
  const accents=scene.items.filter(q=>q.role==='accent');
  if(!variant){
   assert(accents.length>0 && accents.every(q=>q.liveName.startsWith('orn-12-')||q.liveName.startsWith('tear-')));
   if(i===123)assert(accents.some(q=>q.liveName.startsWith('tear-')));
  }
  const items=scene.items.filter(q=>['image','text'].includes(q.type)&&q.opacity!==0&&!q.background&&(variant||q.role!=='accent'))
   .map(q=>({side:q.side??+(q.x>=.5),text:q.type==='text'?norm(q.text):null}));
  expected.push({items,bg})
 }
 for(const format of ['pdf','split']){
  const result=await exportArt(units.map((u,i)=>({u,i})),format,72,false);
  const data=new Uint8Array(await result.blob.arrayBuffer());
  const decoded=await PDFEngine.open(data),raw=await PDFLib.PDFDocument.load(data);
  const pages=format==='pdf'?expected:expected.flatMap(({items,bg})=>[0,1].map(side=>({items:items.filter(q=>q.side===side),bg})));
  assert.equal(decoded.count,pages.length);
  for(const [n,{items,bg}] of pages.entries()){
   const text=items.map(q=>q.text).filter(Boolean);
   const runs=textOperators(raw.getPage(n));
   if(bg&&format==='pdf')assert(runs.length>text.length,'Display type must remain live');
   assert.deepEqual(bg?runs.slice(-text.length):runs,text,format+' page '+n);
   const rendered=await decoded.render(n,850),copy=norm(rendered.lines.map(l=>l.text).join(' '));
   for(const line of text)assert(copy.includes(line),'PDF.js copy lost '+line);
   assert.equal(rendered.images.length,bg+items.filter(q=>q.text===null).length)
  }
  await decoded.close();
  console.log('live-pdf',format,pages.length,'pages, visible Unicode text and independent images OK')
 }
 await pdf.close()
})().catch(e=>{console.error(String(e.stack).slice(0,900));process.exitCode=1});

