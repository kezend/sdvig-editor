'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm');
const {parseHTML}=require('linkedom');
const {createCanvas}=require('./runtime.cjs');

// Evaluate the shipped app, keeping its asynchronous demo import on hold.
const html=fs.readFileSync('Sdvig.html','utf8');
const doc=parseHTML(html).document, create=doc.createElement.bind(doc);
doc.createElement=(tag,...args)=>tag==='canvas'?createCanvas(1,1):create(tag,...args);
doc.fonts={load:()=>new Promise(()=>{})};
Object.assign(globalThis,{document:doc,addEventListener(){},ResizeObserver:class{observe(){}}});
function run(js,filename){
  try{return vm.runInThisContext(js,{timeout:2000,filename})}
  catch(cause){throw new Error(filename+' failed',{cause})}
}
run([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1],'Sdvig.html');

// In reference 24 the sixth line maps to a 95-unit label in 11px type.
// The initial 26-character cut ends in a space. Previously the fit loop
// matched no last word, never shortened the string and locked the picker.
const trigger='1.1 Что проектируется при генерации';
assert.equal(trigger.slice(0,26),'1.1 Что проектируется при ');
const titles=['Содержание','Введение','3','Материал, источники и структура','5',trigger];
const lines=Array.from({length:84},(_,i)=>({
  x:i<42?.04:.54,y:.04+(i%42)*.021,w:.41,h:i%42===0?.018:.013,
  text:titles[i]??(i%3?'Раздел   '+i+'\t  Заголовок   ':'Слово '.repeat(27))
}));
const page=createCanvas(650,460),ctx=page.getContext('2d');
ctx.fillStyle='white';ctx.fillRect(0,0,page.width,page.height);
ctx.fillStyle='black';ctx.font='400 8px Onest';
for(const l of lines)ctx.fillText(l.text,l.x*650,l.y*460,l.w*650);
globalThis.captionFixture={input:{canvas:page,lines,images:[]},cache:new Map()};
const count=run('REFS.length','reference count');
assert.ok(count>=39);
for(let i=0;i<count;i++){
  const image=run(`(()=>{
    const s={...fresh(),a:${i}};
    const spread={part:{d:0,i:1,w:568,h:804},right:{d:0,i:2,w:568,h:804},spread:true,s};
    const c=s.a>=22?material(captionFixture,spread,650):reference(captionFixture,s.a,s.seed,s);
    return jpegThumb(c,370,243)
  })()`, 'reference '+i);
  assert.match(image,/^data:image\/jpeg;base64,.+/, 'reference '+i);
}

ctx.font='400 11px Onest';
globalThis.captionContext=ctx;
for(const [text,width,limit] of [
  [trigger,95,26],['Типографика    и   ритм     ',80,60],
  ['Я'.repeat(1024),56,125],['АБВ🌍ГД',150,4],['🌍'.repeat(40),48,27]
]){
  const result=run(`fitCaption(captionContext,${JSON.stringify(text)},${width},${limit})`,'fitCaption');
  assert.ok(result.length>0&&result.isWellFormed(),JSON.stringify(result));
  assert.ok(text.startsWith(result));
  assert.equal(result.trimEnd(),result);
  assert.ok([...result].length<=limit&&ctx.measureText(result).width<=width+.01,result);
}
assert.equal(run("fitCaption(captionContext,'   ',95,26)",'empty label'),'');
assert.equal(run("fitCaption(captionContext,'АБВ🌍ГД',150,4)",'code point cut'),'АБВ🌍');
console.log(count+' reference previews and bounded Unicode caption fitting passed');
