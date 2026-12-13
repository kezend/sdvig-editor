'use strict';
// Native PDF lines, edited paragraphs and generated preset frames share the same
// line-break units. Validate copied text, not only the resulting number of lines.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
require('./runtime.cjs');globalThis.PDFLib=require('pdf-lib');globalThis.fflate=require('../vendor/zip.js');
const html=fs.readFileSync(process.env.APP_HTML||'Sdvig.html','utf8');
const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
vm.runInThisContext(js.slice(0,js.indexOf('const $=s=>document.querySelector(')));
function check(rows,original){
 const written=rows.map(q=>q.text).join(' ').trim();
 assert.equal(written.replace(/\s/gu,''),original.replace(/\s/gu,''),'source copy changed');
 for(const line of rows.slice(0,-1))assert(!glueLead(line.text.trim().split(/\s+/gu).pop()),'stranded '+line.text)
}
assert.deepEqual(takeWords('Слово и в «этой книге» к О. Б. Шмидту.'),['Слово','и в «этой','книге»','к О. Б. Шмидту.']);
assert.deepEqual(takeWords('Слово из-за ветра подо льдом без света'),['Слово','из-за ветра','подо льдом','без света']);
assert.deepEqual(takeWords('В книгу из бумаги',false),['В','книгу','из','бумаги']);
assert.deepEqual(takeWords('Из\u00a0бумаги\nВ книгу',false),['Из\u00a0бумаги','\n','В','книгу']);
assert.deepEqual(takeWords('Из\u00a0бумаги\nВ книгу'),['Из\u00a0бумаги','\n','В книгу']);
assert.deepEqual(glueRowText(['Текст и в','этой книге от','начала до','конца']),['Текст','и в этой книге','от начала','до конца']);
assert.deepEqual(glueRowText(['Текст, где «и»','и новый абзац.']),['Текст, где «и»','и новый абзац.']);
const sample='Страница из книги и в ней рисунок по контуру блока. За новым поворотом снова к началу.';
const rows=[{text:'Страница из',x:.07,y:.12,w:.36,h:.027},{text:'книги и в',x:.07,y:.15,w:.36,h:.027},{text:'ней рисунок.',x:.07,y:.18,w:.36,h:.027}];
const input={canvas:canvas(720,1020),lines:rows,images:[]};
const page={w:360,h:510};
const block={rows:[0,1,2],role:'body',x:.07,y:.12,w:.36,h:.087};
const typed=identifyRows(input,[block]);
assert.equal(glueSourceRows(typed,[block],page,{}),typed);
assert.equal(glueSourceRows(typed,[block],page,{glue:false}),typed);
const corrected=glueSourceRows(typed,[block],page,{glue:true});
assert.deepEqual(corrected.lines.map(q=>q.text),['Страница','из книги','и в ней рисунок.']);
assert.deepEqual(corrected.lines.map(q=>q.rowNo),[0,1,2]);
assert.deepEqual(typed.lines.map(q=>q.text),rows.map(q=>q.text));
for(const width of [.015,.07,.24,.5]){
 const b=blockPlan(typed,block,{text:sample,size:12,width},page,{});
 check(b.output,sample);
 assert(b.output.every(q=>q.w<=width+.000001))
}
const patched=blockPlan(typed,block,{lines:{0:{text:'Книга и на'}}},page,{});
check(patched.output,'Книга и на книги и в ней рисунок.');
for(const strength of [1,27,100,165]){
 const s={...recipe(1),keep:true,power:strength,glue:true,textEdits:[{rows:[0,1,2],text:sample}]};
 const preset=composePresetPage(input,input,[block],s,{page,side:0,spread:false,folio:1});
 assert(preset.flow);check(preset.lines,sample);
 const paragraphs=[{text:sample}],spec={boxes:[[.05,.04,.12,.91]]};
 const plan=flowLayout(paragraphs,s,spec,page.w,page.h);
 assert(plan);check(plan.frames.flatMap(f=>f.rows),sample);
 const intermediate=movingStory({paragraphs,lines:rows},plan,strength/100,page.w,page.h,0);
 check(intermediate.frames.flatMap(f=>f.rows),sample)
}
console.log('glue OK — paragraphs, captions, hard breaks, narrow frames, line edits and original rows');

// Optional full manuscript check. Set GLUE_BOOK to the local source PDF.
if(process.env.GLUE_BOOK)(async()=>{
 const bytes=fs.readFileSync(process.env.GLUE_BOOK);
 const pdf=await PDFEngine.open(bytes);docs=[{pdf,bytes,name:'research.pdf'}];
 const norm=s=>s.replace(/[\s\u00ad]/gu,'');
 const bad=rows=>rows.slice(0,-1).filter(q=>glueLead(q.text.trim().split(/\s+/u).at(-1))).length;
 let n=0,diff=0,noNative=0,noFlow=0,withNative=0,withFlow=0,total=0;
 for(const i of Array.from({length:pdf.count},(_,i)=>i)){
  const {width:w,height:h}=await pdf.size(i);
  const page={part:{d:0,i,w,h},s:{...fresh(),power:0,keep:true,glue:true}};
  units=[page];
  const buf=await prepare(page,0,540,true),input=buf.input;
  const blocks=detectTextBlocks(input),native=sourceEdition(page,buf).input;
  for(const glue of [false,true]){
   const a={...page,s:{...recipe(1),keep:true,flow:'preset',glue,power:100}};
   const prepared=sourceEdition(a,buf).input;
   for(const b of blocks){
    const src=b.rows.map(i=>input.lines[i]),output=prepared.lines.filter(q=>q.blockId===b.rows[0]);
    const nat=b.rows.map(i=>native.lines[i]);
    if(glue){
     total+=src.length;noNative+=bad(src);withNative+=bad(nat);withFlow+=bad(output);
     if(norm(src.map(q=>q.text).join(''))!==norm(nat.map(q=>q.text).join('')))diff++;
     if(norm(joinBlockText(src))!==norm(output.map(q=>q.text).join('')))diff++;
    }else noFlow+=bad(output);
   }
  }
  n++;if(n%10===0)global.gc?.()
 }
 console.log({n,diff,total,noNative,withNative,noFlow,withFlow});
 assert.equal(diff,0);assert.equal(withNative,0);assert.equal(withFlow,0);
 await pdf.close()
})().catch(e=>{console.error(e.stack?.slice(0,500));process.exitCode=1})
