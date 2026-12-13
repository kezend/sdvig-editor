const vm=require('vm'),fs=require('fs'),assert=require('assert'),crypto=require('crypto');
const napi=require('../tests/runtime.cjs');globalThis.PDFLib=require('pdf-lib');globalThis.fflate=require('../vendor/zip.js');
const html=fs.readFileSync('Sdvig.html','utf8'),js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];vm.runInThisContext(js.slice(0,js.indexOf('const $=s=>document.querySelector(')));
(async()=>{const bytes=fs.readFileSync(process.env.BOOK||'../output/pdf/Generative-Design-Research-125-RU.pdf');const pdf=await PDFEngine.open(bytes);docs=[{pdf,bytes,name:'book.pdf'}];
const part=async i=>{const {width:w,height:h}=await pdf.size(i);return {d:0,i,w,h}};
const prep=async (i,edge,single=false)=>{const u={part:await part(i),...((!single&&i)?{right:await part(i+1),spread:true}:{spread:false}),s:fresh()};units=[u];const buf=await prepare(u,0,edge);console.log('book',i,buf.input.lines.length,buf.input.images.length,buf.input.canvas.width,buf.input.canvas.height);return [u,buf]};

const dir='build/stages/';fs.mkdirSync(dir,{recursive:true});
const list=[];
const cover=await prep(0,900),toc=await prep(1,820),photos=await prep(41,820);
function add(pair,style,title,subtitle,levels=[0,20,50,75,100,150]){
 const [u,buf]=pair,cache={...buf,cache:new Map()};
 const index=list.length,files=[];
 for(const power of levels){
  const v={...u,s:{...style,power}};
  const c=material(cache,v,pair===cover?900:820);
  const f=dir+index+'-'+power+'.jpg';fs.writeFileSync(f,c.toBuffer('image/jpeg',85));files.push([power,f]);
 }
 list.push({title,subtitle,portrait:pair===cover,files});
 console.log(index,title);
}
add(cover,{...fresh(),a:0,b:12,mix:50},'Разлом','Обложка     /     Оригинал 50%     +     Разлом 50%',[0,20.3,50,100,150,200]);
add(cover,{...fresh(),a:0,b:12,mix:100},'Разлом','Обложка     /     Разлом 100%',[0,20.3,50,75,100,150]);
add(toc,{...fresh(),a:6},'Орбита','Страницы 2–3     /     Орбита 100%');
for(let i=0;i<COLLECTION.length;i++){
 const s=recipe(i),pair=[0,1,2,4,5,8,9,11,13,14,15,18,19,20,23,28,30,32,33,38,39].includes(i)?toc:photos;
 const title=COLLECTION[i][0],chosen=s.mix?REFS[s.a][0]+' '+(100-s.mix)+'%     +     '+REFS[s.b][0]+' '+s.mix+'%':REFS[s.a][0]+' 100%';
 add(pair,s,title,'Страницы '+(pair===toc?'2–3':'42–43')+'     /     '+chosen);
}
fs.writeFileSync(dir+'list.json',JSON.stringify(list));
await pdf.close()})().catch(e=>{console.error(e.stack.slice(0,1400));process.exit(1)})
