'use strict';
// Run via node tests/custom-fonts.cjs or set CFF to a local OpenType file.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {GlobalFonts,PDFEngine}=require('./runtime.cjs');
globalThis.PDFLib=require('pdf-lib');
globalThis.fflate=require('../vendor/zip.js');
globalThis.FontFace=class{
 constructor(alias,bytes,opts){this.alias=alias;this.bytes=bytes;this.weight=opts.weight}
 async load(){assert(GlobalFonts.register(Buffer.from(this.bytes),this.alias));return this}
};
document.fonts={add:f=>assert(f.weight&&f.alias)};
const program=['fonts','vector','custom-fonts'].map(fn=>fs.readFileSync('src/'+fn+'.js','utf8')).join(';\n');
vm.runInThisContext(program);
const file=(name,bytes=fs.readFileSync(name))=>({name,arrayBuffer:async()=>new Uint8Array(bytes).buffer});
const fetchFile=name=>importCustomFont(file(name));
const src='vendor/Onest-Regular.ttf';
async function pdfCheck(face,txt){
 const doc=await PDFLib.PDFDocument.create(),layer=onestVectorLayer(doc),page=doc.addPage([400,150]);
 assert(layer.accepts(txt,face.id));
 const item={type:'text',x:.04,y:.2,w:.92,h:.5,baseline:.64,color:'#171717',font:face.family,weight:face.weight,text:txt,px:.29};
 await layer.drawScene(page,{w:400,h:150,items:[item]},0,400);
 const data=await doc.save(),font=page.node.Resources().lookup(PDFLib.PDFName.of('Font'));
 assert.equal(font.entries().length,1);
 const type=font.lookup(font.entries()[0][0]);
 const descendant=type.lookup(PDFLib.PDFName.of('DescendantFonts')).lookup(0);
 const desc=descendant.lookup(PDFLib.PDFName.of('FontDescriptor'));
 assert(desc.has(PDFLib.PDFName.of(face.format==='OTF'?'FontFile3':'FontFile2')));
 if(process.env.FONT_PROOF)fs.writeFileSync(process.env.FONT_PROOF+face.format+'.pdf',data);
 const pdf=await PDFEngine.open(data);
 const rendered=await pdf.render(0,800);
 assert.equal(rendered.lines.map(q=>q.text).join('').replace(/\s+/g,''),txt.replace(/\s+/g,''));
 assert.equal(rendered.images.length,0);
 const pixels=rendered.canvas.getContext('2d').getImageData(0,0,800,300).data;
 let black=0;
 for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]>128&&pixels[i]<128)black++;
 assert(black>600,'No glyphs rendered');
 await pdf.close()
}
(async()=>{
 const n=typeFiles.length;
 await assert.rejects(()=>importCustomFont(file('bad.ttf',new Uint8Array(300))),/TTF/);
 assert.equal(n,typeFiles.length);
 const regular=await fetchFile(src);
 assert.equal(regular.weight,400);
 assert.equal(regular.hasCyrillic,true);
 assert.notEqual(regular.family,'Onest');
 assert.equal((await fetchFile(src)).id,regular.id);
 assert.equal(typeFiles.length,n+1);
 const black=await fetchFile('vendor/fonts/Onest-900.ttf');
 assert.equal(regular.family,black.family);
 assert.equal(faceFor(black.family,900).id,black.id);
 assert.equal(customFamilies().length,1);
 assert(sdvigFontBytes(regular.id).every((v,i)=>v===localFaceBytes.get(regular.id)[i]));
 const o={s:{headFamily:black.family,bodyFamily:regular.family},textEdits:[{font:regular.family,text:regular.family}]};
 const state={units:[o],saved:[]},entries={};
 packCustomFonts(state,entries);
 assert.equal(state.fonts.length,2);
 // Same family and weight but a different release.
 const bytes=fs.readFileSync(src);bytes[bytes.length-1]^=1;
 const collision=await importCustomFont(file('alt.ttf',bytes));
 assert.notEqual(regular.family,collision.family);
 const str=JSON.stringify(state);
 entries['book.json']=fflate.strToU8(str);
 const restored=fflate.unzipSync(fflate.zipSync(entries,{level:0})),obj=JSON.parse(fflate.strFromU8(restored['book.json']));
 // Fresh process, no pre-existing custom faces. Resolve file metadata
 // before the editor validates its state and restores object overrides.
 const fresh=vm.createContext({FontFace,document,TextDecoder,window:{fontManifest},Uint8Array,DataView});
 vm.runInContext(program,fresh);
 await vm.runInContext('restoreCustomFonts',fresh)(JSON.parse(str),restored);
 assert.equal(vm.runInContext('customFamilies().length',fresh),1);
 assert.equal(vm.runInContext('faceFor(customFamilies()[0],900).id',fresh),black.id);
 assert.deepEqual(fresh.sdvigFontBytes(black.id),entries[black.id+'.font']);
 await restoreCustomFonts(obj,restored);
 assert.deepEqual(obj,state);
 await assert.rejects(()=>restoreCustomFonts(obj,{}));
 const alias='Another name';
 for(const f of obj.fonts)f.family=alias;
 obj.units[0].s.headFamily=alias;
 obj.units[0].textEdits[0].text=alias;
 await restoreCustomFonts(obj,restored);
 assert.equal(obj.units[0].s.headFamily,regular.family);
 assert.equal(obj.units[0].textEdits[0].text,alias);
 await pdfCheck(regular,'Сдвиг 123 АБВ');
 await pdfCheck(black,'Заголовок');
 console.log('Local TTF · metadata, weights, name collisions, project and PDF OK');
 const cff=process.env.CFF||'/System/Library/Fonts/Supplemental/STIXGeneral.otf';
 if(fs.existsSync(cff)){
  const face=await fetchFile(cff);
  assert.equal(face.format,'OTF');
  await pdfCheck(face,face.hasCyrillic?'Сдвиг A 123 АБВ':'Type 123 ABC');
  console.log('OpenType/CFF · embedded text and Unicode OK',face.family,face.hasCyrillic)
 }
})().catch(e=>{console.error(String(e.stack).slice(-650));process.exitCode=1})
