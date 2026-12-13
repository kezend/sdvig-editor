'use strict';
// Produce the overview from the final PDF pages, including embedded fonts.
const fs=require('node:fs'),vm=require('node:vm');
const {createCanvas,GlobalFonts}=require('../tests/runtime.cjs');
GlobalFonts.registerFromPath('vendor/Onest-Medium.ttf','OnestPreview');
globalThis.PDFLib=require('pdf-lib');globalThis.fflate=require('../vendor/zip.js');
const html=fs.readFileSync('Sdvig.html','utf8');
const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
vm.runInThisContext(js.slice(0,js.indexOf('const $=s=>document.querySelector(')));
(async()=>{
 const stem=process.env.REMIX_OUTPUT||'Sdvig-Remix';
 const pdf=await PDFEngine.open(fs.readFileSync(stem+'.pdf'));
 const first=10,cm=await pdf.size(first);
 const w=740,h=Math.round(w*cm.height/cm.width),gap=26,edge=38,head=68;
 const c=createCanvas(4*w+gap*3+2*edge,(h+head)*2+gap+edge+12),g=c.getContext('2d');
 g.fillStyle='#111112';g.fillRect(0,0,c.width,c.height);
 for(let i=0;i<8;i++){
  const render=await pdf.render(first+i,w*1.5),x=edge+i%4*(w+gap),y=12+Math.floor(i/4)*(head+h+gap);
  g.fillStyle='#f4f4f2';g.font='36px OnestPreview';g.fillText(COLLECTION[61+i][0],x,y+46);
  g.fillStyle='#aaa9a9';g.textAlign='right';g.font='28px OnestPreview';g.fillText('0'+(1+i),x+w,y+46);g.textAlign='left';
  g.drawImage(render.canvas,x,y+head,w,h);
 }
 await pdf.close();
 fs.writeFileSync(stem+'.jpg',c.toBuffer('image/jpeg',96));
})().catch(e=>{console.error(e.stack?.slice(-500));process.exitCode=1});
