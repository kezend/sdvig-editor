'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
require('../tests/runtime.cjs');
globalThis.PDFLib=require('pdf-lib');
globalThis.fflate=require('../vendor/zip.js');
const html=fs.readFileSync('Sdvig.html','utf8'),js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
vm.runInThisContext(js.slice(0,js.indexOf('const $=s=>document.querySelector(')));
const first=41,choices=process.argv.slice(2).map(Number);
const test=!!choices.length,styles=test?choices:[-1,41,46,51,24,57];
const size=test?620:1640;
(async()=>{
 const bytes=fs.readFileSync(process.env.BOOK||'../output/pdf/Generative-Design-Research-125-RU.pdf');
 const pdf=await PDFEngine.open(bytes);docs=[{pdf,bytes,name:'book.pdf'}];
 const part=async i=>{const {width:w,height:h}=await pdf.size(i);return {d:0,i,w,h}};
 const u={part:await part(first),right:await part(first+1),spread:true,s:fresh()};
 u.prev=[{part:u.part,s:fresh()},{part:u.right,s:fresh()}];
 units=[u];index=0;
 const buf=await prepare(u,0,size),frame=buf.input.canvas,w=frame.width,h=frame.height;
 const col=test?3:2,rows=Math.ceil(styles.length/col);
 const pad=test?10:84,gap=test?18:76,header=test?0:153,caption=test?40:96,rowgap=test?12:36;
 const W=2*pad+col*w+(col-1)*gap,H=pad+header+rows*(h+caption)+(rows-1)*rowgap+pad;
 const out=canvas(W,H),g=out.getContext('2d');
 const ink='#1b1a20',indigo='#6540e7',muted='#616068';
 const label=(str,x,y,pt,weight,color=ink,align='left')=>{
  g.textAlign=align;g.textBaseline='alphabetic';g.font=fontCSS(faceFor('Onest',weight),pt);g.fillStyle=color;g.fillText(str,x,y)
 };
 g.fillStyle='white';g.fillRect(0,0,W,H);
 if(!test){
  g.fillStyle=indigo;
  for(let i=0;i<4;i++)g.fillRect(pad+22-i*7,pad+6+i*16,51,13);
  label('Сдвиг',pad+97,pad+66,76,700);
  label('Вёрстка по пресетам',pad+390,pad+65,66,500);
  label('Разворот 42–43',W-pad,pad+65,49,500,muted,'right');
  g.fillStyle='#e3e1e7';g.fillRect(pad,pad+115,W-pad*2,2)
 }
 for(const [i,n] of styles.entries()){
  const s=n<0?fresh():{...recipe(n),flow:'preset',keep:true};
  const item={...u,s};
  if(n>=0)assert(usesFrames(s),'Preset flow is disabled for '+n);
  const name=n<0?'Оригинал':COLLECTION[n][0];
  const c=material(buf,item,size,null,n<0);
  assert.equal(c.width,w);assert.equal(c.height,h);
  const x=pad+(i%col)*(w+gap),y=pad+header+Math.floor(i/col)*(h+caption+rowgap),z=y+caption;
  const number=String(i).padStart(2,'0');
  label(test?String(n):number,x,y+(test?29:66),test?21:45,500,indigo);
  label(name,x+(test?45:89),y+(test?29:66),test?23:51,600);
  g.drawImage(c,x,z);
  g.lineWidth=test?1:2;g.strokeStyle='#d8d6db';g.strokeRect(x-.5,z-.5,w+1,h+1);
  g.beginPath();g.moveTo(x+w*gutter(u),z);g.lineTo(x+w*gutter(u),z+h);g.strokeStyle='rgba(49,43,63,.16)';g.lineWidth=test?.7:1.5;g.stroke();
  console.log(name,w,h);
  c.width=c.height=1
 }
 const file=test?'build/proof7-test.jpg':'Sdvig-Flow.jpg';
 fs.writeFileSync(file,out.toBuffer('image/jpeg',test?91:96));
 console.log(file,W,H);await pdf.close()
})().catch(e=>{console.error(e.stack.slice(0,1600));process.exit(1)})

