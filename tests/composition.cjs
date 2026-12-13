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
// Change the master on the same roll. The high end must still move the
// actual glyph sizes, measures and line breaks, not just the percentage.
for(const shapeMode of ['book','blocks'])for(let variant=1;variant<=12;variant++){
 const u={...base,s:{...recipe(1),keep:true,shapeMode,variant}};
 const at=power=>{u.s.power=power;return verify(u)};
 const low=at(25),mid=at(100),high=at(200);
 const title=rows=>Math.max(...rows.filter(q=>q.role==='head').map(q=>q.px));
 assert(title(mid)>title(low)*1.42);
 assert(title(high)>title(mid)*1.13);
 const body=rows=>rows.filter(q=>q.role==='body').map(q=>q.text);
 assert.notDeepEqual(body(mid),body(high));
 assert.equal(stamp(mid),stamp(at(100)));
}
const bare={...left,s:{...recipe(1),shapeMode:'book',variant:7,keep:true}};
const textOnly={input:{canvas:createCanvas(800,1120),images:[],lines:[]},cache:new Map()};
for(let i=0;i<7;i++)textOnly.input.lines.push({text:words,x:.08,y:.09+i*.02,w:.73,h:.017});
const justPhoto={input:{...textOnly.input,lines:[],images:[{...input.images[0],x:.1,w:.8,h:.44}]},cache:new Map()};
function compose(buf,power){
 bare.s.power=power;
 return sourceEdition(bare,buf).leaves[0]
}
const lead=compose(textOnly,100),strong=compose(textOnly,200);
assert.equal(norm(lead.lines.map(q=>q.text).join('')),norm(words.repeat(7)));
assert(strong.lines[0].px>lead.lines[0].px*1.25);
assert(compose(justPhoto,200).images[0].w>compose(justPhoto,100).images[0].w*1.1);
// Numbered headings and labels above a series of photos stay in
// separate frames. Each label must follow its image across a new roll.
const plates={input:{canvas:createCanvas(800,1120),lines:[],images:[]},cache:new Map()};
for(const [x,y,w,h,text] of [[.06,.06,.1,.08,'01'],[.30,.08,.53,.05,'Поле'],
 [.06,.26,.34,.011,'Рис. 1. Первая работа'],[.55,.26,.34,.011,'Рис. 2. Вторая работа']]){
 plates.input.lines.push({x,y,w,h,text})
}
for(const x of [.06,.55])plates.input.images.push({x,y:.32,w:.36,h:.27,bitmap:createCanvas(20,20)});
const plate=compose(plates,150);
assert.equal(plate.lines.length,4);
assert.equal(plate.lines[0].y,plate.lines[1].y);
for(const [i,pic] of plate.images.entries()){
 const label=plate.lines.find(q=>q.text.startsWith('Рис. '+(i+1)));
 assert(label.y+label.h<=pic.y&&label.frameX<=pic.x&&label.frameX+label.frameW>=pic.x+pic.w-1e-6)
}
bare.s.placement='below';
assert.notEqual(compose(textOnly,200).lines[0].frameW,compose(textOnly,100).lines[0].frameW);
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
// A visible percentage is not sufficient. Test the distance between
// baseline coordinates with raw text and every book grid.
for(const variant of [0,1,2,3,4,5,6,7,8,9,10,11,12]){
 const u=clone({...base,s:{...recipe(1),keep:true,power:variant?100:0,shapeMode:'book',variant,lead:85}});
 units=[u];index=0;
 for(const leading of [85,80,50,99]){
  if(leading!==85)u.prev[0].textEdits=[{rows:[1],role:'body',leading}];
  const a=liveScene(u,buf).items.filter(q=>q.role==='body'&&q.blockId===1&&q.side===0);
  assert(a.length>=2);
  const actual=(a[1].baseline-a[0].baseline)*100/a[0].px;
  assert(Math.abs(actual-leading)<.001,'wrong baseline '+variant+' '+actual+' vs '+leading)
 }
}
// A dense list with many links used to shrink the heading to fit the body.
const references=clone({...base,s:{...recipe(1),keep:true,shapeMode:'book'}});
const register={input:{canvas:createCanvas(800,560),lines:[],images:[]},cache:new Map()};
for(let j=0;j<2;j++){
 const add=(y,h,text,w=.77)=>register.input.lines.push({x:(j+.085)/2,y,w:w/2,h,text,sourceSize:h/1.07});
 add(.05,.032,'Источники изображений');
 for(let n=0;n<9;n++)for(let i=0;i<6;i++)
  add(.137+n*.088+i*.012,.01,i===5?'https://example.com/article/'+n+'/illustrations/edition-2026/figure.pdf':words+'Публикация '+n+'.');
 add(.956,.012,String(124+j),.04)
}
units=[references];index=0;
for(let variant=1;variant<=12;variant++){
 const at=power=>{
  Object.assign(references.s,{power,variant});
  const a=liveScene(references,register).items.filter(q=>q.type==='text');
  const peak=[];
  for(let j=0;j<2;j++){
   const rows=a.filter(q=>q.side===j),head=rows.filter(q=>q.role==='head');
   assert.equal(norm(head.map(q=>q.text).join('')),norm('Источники изображений'));
   assert.equal((norm(rows.map(q=>q.text).join('')).match(/example\.com/g)||[]).length,9);
   assert(rows.every(q=>q.y>=0&&q.y+q.h<=1&&q.x>=j*.5-.0001&&q.x+q.w<=(j+1)*.5+.0001));
   if(power>=100)assert(head[0].color==='#e20d0b');
   peak.push(head[0].px)
  }
  return Math.min(...peak)
 };
 const low=at(30),medium=at(100),high=at(200);
 assert(medium>.07&&medium>low*1.6&&high>medium*1.12,[variant,low,medium,high].join('/'))
}
console.log('Exact compact baselines and high-contrast register rolls verified.');
