'use strict';
// Paired leaves, including a continuation from a previous source column,
// an image, a caption and folios. No private manuscript needed for CI.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {createCanvas}=require('./runtime.cjs');
globalThis.fflate=require('../vendor/zip.js');
globalThis.PDFLib=require('pdf-lib');
const js=[...fs.readFileSync('Sdvig.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
vm.runInThisContext(js.slice(0,js.indexOf('const $=s=>document.querySelector(')));
const leaf=i=>({part:{d:0,i,w:800,h:1120},s:fresh()});
const left=leaf(3),right=leaf(4),base={part:left.part,right:right.part,prev:[left,right],spread:true};
const input={canvas:createCanvas(800,560),lines:[],images:[]};
const words='Каждый абзац сохраняет своё место в порядке чтения. ';
for(const j of [0,1]){
 const line=(y,h,text,x=.07,w=.8)=>input.lines.push({x:(j+x)/2,y,w:w/2,h,text,sourceSize:h/1.07});
 line(.07,.031,j?'Материал и структура':'Связь между вариантами');
 for(let n=0;n<(j?2:4);n++)for(let i=0;i<8;i++)line(.16+n*.19+i*.018,.015,words+(i===0?n+1+'.':''));
 if(j){
  input.images.push({x:.55,y:.59,w:.32,h:.24,bitmap:createCanvas(64,35)});
  line(.84,.010,'Рис. 1. Изображение и подпись.')
 }
 line(.96,.017,String(4+j),j?.90:.065,.018)
}
const buf={input,cache:new Map()};
const norm=s=>s.replace(/\s/gu,'');
const stamp=a=>JSON.stringify(a.map(q=>[q.uid,q.x,q.y,q.w,q.h,q.text]));
const read=j=>{
 const raw=leafBuffer(buf,base,j).input;
 return norm(flowSequence(raw,detectTextBlocks(raw)).filter(b=>b.role!=='image').map(b=>joinBlockText(b.rows.map(k=>raw.lines[k]))).join(''))
};
const expected=[read(0),read(1)];
function verify(u){
 units=[u];index=0;
 const scene=liveScene(u,buf),stock=scene.stock;
 assert(!stock.some(q=>q.role==='accent'||q.generated||q.type==='line'||q.type==='ellipse'||q.angle));
 assert.equal(stock.filter(q=>q.type==='image').length,1);
 const pic=stock.find(q=>q.type==='image'),note=stock.find(q=>q.text?.startsWith('Рис.'));
 assert(note.y>=pic.y+pic.h&&note.y<pic.y+pic.h+.018);
 for(const side of [0,1]){
  const text=stock.filter(q=>q.side===side&&q.type==='text');
  assert.equal(norm(text.map(q=>q.text).join('')),expected[side]);
  assert.equal(text.filter(q=>q.role==='folio').length,1);
  for(const q of text)assert(q.x>=side*.5&&q.x+q.w<=(side+1)*.5&&q.y>=0&&q.y+q.h<=1)
 }
 for(const [i,q] of stock.entries()){
  for(const r of stock.slice(i+1)){
   const dx=Math.min(q.x+q.w,r.x+r.w)-Math.max(q.x,r.x);
   const dy=Math.min(q.y+q.h,r.y+r.h)-Math.max(q.y,r.y);
   assert(dx<.0001||dy<.0001,'collision '+q.uid+' / '+r.uid)
  }
 }
 return stock
}
for(const power of [3,27,100,200]){
 const layouts=new Set(),measures=new Set();
 for(let variant=1;variant<=12;variant++){
  const s={...recipe(1),keep:true,shapeMode:'book',variant,power},u={...base,s};
  const rows=verify(u);
  const shape=stamp(rows);
  assert.equal(shape,stamp(verify(clone(u))));
  layouts.add(shape);measures.add(rows.filter(q=>q.role==='body').map(q=>q.text).join('|'));
  const blocks=verify({...u,s:{...s,shapeMode:'blocks'}});
  for(const q of blocks.filter(q=>q.role==='body')){
   assert(blocks.every(r=>r.side!==q.side||r.blockId!==q.blockId||r.frameNo===q.frameNo))
  }
 }
 assert.equal(layouts.size,12);assert(measures.size>=6)
}
for(const id of [0,1,29,40,61,68])verify({...base,s:{...recipe(id),power:67,shapeMode:'book',variant:2}});
const one={...base,s:{...recipe(1),power:5,keep:true}};
const rightBefore=stamp(liveScene(one,buf).stock.filter(q=>q.side===1));
const half=clone(one);Object.assign(half.prev[0].s,{variant:4,shapeMode:'book'});
const halfStock=liveScene(half,buf).stock;
assert.equal(stamp(halfStock.filter(q=>q.side===1)),rightBefore);
assert(!halfStock.some(q=>q.side===0&&q.role==='accent'));
assert(!bookRoll({...one.s,variant:1,shapeMode:'book',power:0}));
const url='https://example.org/research/sources/averylongpathfortestingwordwrap';
assert.equal(bookTokens([url],15,s=>s.length).join('').replace(/\n/g,''),url);
console.log('12 book layouts at 3/27/100/200%, paragraphs, caption, folios, stable leaf, no generated artwork or collisions');
