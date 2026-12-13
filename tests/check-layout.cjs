const vm=require('vm'),fs=require('fs'),assert=require('assert'),crypto=require('crypto');
const napi=require('../tests/runtime.cjs');globalThis.PDFLib=require('pdf-lib');globalThis.fflate=require('../vendor/zip.js');
const html=fs.readFileSync('Sdvig.html','utf8'),js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];vm.runInThisContext(js.slice(0,js.indexOf('const $=s=>document.querySelector(')));
(async()=>{const bytes=fs.readFileSync(process.env.BOOK||'build/research-125.pdf');const pdf=await PDFEngine.open(bytes);docs=[{pdf,bytes,name:'book.pdf'}];
const part=async i=>{const {width:w,height:h}=await pdf.size(i);return {d:0,i,w,h}};
const prep=async (i,edge,single=false)=>{const u={part:await part(i),...((!single&&i)?{right:await part(i+1),spread:true}:{spread:false}),s:fresh()};units=[u];const buf=await prepare(u,0,edge);console.log('book',i,buf.input.lines.length,buf.input.images.length,buf.input.canvas.width,buf.input.canvas.height);return [u,buf]};

const comp=t=>t.replace(/[\s\u00ad]/gu,'');
let stats=[0,0,0,0],bad=[],changed=0;
for(let i=0;i<125;i++){
 const u={part:await part(i),s:{...recipe(40+i%21),flow:'preset',keep:true}};units=[u];
 const buf=await prepare(u,0,550,true),a=buf.input,b=sourceEdition(u,buf).input,blocks=detectTextBlocks(a);
 stats[0]+=a.lines.length;stats[1]+=b.lines.length;stats[2]+=a.images.length;stats[3]+=b.images.length;
 if(!b.flow&&a.lines.length>1)bad.push([i+1,'no flow']);
 if(b.images.length!==a.images.length)bad.push([i+1,'images']);
 for(const bl of blocks){
 const rows=b.lines.filter(l=>l.blockId===bl.rows[0]),t=comp(joinBlockText(bl.rows.map(k=>a.lines[k]))),q=comp(rows.map(l=>l.text).join(''));
 if(t!==q)bad.push([i+1,'text',t.length,q.length]);
 if(rows.length!==bl.rows.length)changed++
 }
 if(b.lines.some(l=>l.y+l.h>1.001||l.x+l.w>1.001||l.x<-.001||l.y<-.001))bad.push([i+1,'box']);
 if(i%10===0){console.log(i,stats,changed,bad.length);global.gc?.()}
}
console.log('FINAL',stats,changed,bad.length,JSON.stringify(bad.slice(0,20)));
const [u,buf]=await prep(2,840,true),a=buf.input,bs=detectTextBlocks(a),bl=bs.find(b=>b.rows[0]===2),raw=bl.rows.map(k=>a.lines[k]),src=raw[3].text,fix='ТЕКСТ КОРРЕКТУРЫ';
const lineCopy=joinBlockText(raw.map((q,i)=>i===3?{text:fix}:q));
const extra=[];
const check=(b,kind,id,content)=>{
 const rows=b.lines.filter(q=>q.blockId===2),txt=comp(rows.map(l=>l.text).join(''));
 if(txt!==comp(content))extra.push([kind,id,'wrong text',txt.length,content.length]);
 if(rows.some(q=>b.lines.some(p=>p.blockId!==2&&p.x<q.x+q.w&&q.x<p.x+p.w&&p.y+.8*p.h>q.y+.2*q.h&&q.y+.8*q.h>p.y+.2*p.h)))extra.push([kind,id,'overlap']);
 if(rows.some(q=>q.y+q.h>1.001||q.x+q.w>1.001||q.x<-.001||q.y<-.001))extra.push([kind,id,'bounds']);
};
for(let id=1;id<=59;id++){
 const s={...fresh(),a:id,keep:true,flow:'preset'};
 let b=sourceEdition({...u,s,textEdits:[{rows:bl.rows,lines:{3:{text:fix,sourceText:src}},lineCopy}]},buf).input;
 check(b,'line',id,lineCopy);
 b=sourceEdition({...u,s,textEdits:[{rows:bl.rows,text:lineCopy,leading:135,size:16}]},buf).input;
 check(b,'para',id,lineCopy);
 b=sourceEdition({...u,s:fresh(),comps:[{rows:bl.rows,id,amount:100}]},buf).input;
 check(b,'comp',id,joinBlockText(raw));
 if(id%8===0)global.gc?.()
}
console.log('CASES 177',extra.length,JSON.stringify(extra.slice(0,15)));
if(extra.length||bad.length)process.exitCode=1;
await pdf.close()})().catch(e=>{console.error(e.stack.slice(0,1400));process.exit(1)})
