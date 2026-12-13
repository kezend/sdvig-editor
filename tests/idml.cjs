'use strict';
// Actual sample project, full XML and binary link audit, no external service.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {DOMParser}=require('linkedom');
require('../tests/runtime.cjs');
globalThis.PDFLib=require('pdf-lib');globalThis.fflate=require('../vendor/zip.js');
const html=fs.readFileSync(process.env.IDML_HTML||'Sdvig.html','utf8');
const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
vm.runInThisContext(js.slice(0,js.indexOf('const $=s=>document.querySelector(')));
const license=fs.readFileSync('vendor/LICENSES.txt','utf8')+'\n'+fs.readFileSync('vendor/fonts/license.txt','utf8');
const unzip=fflate.unzipSync;
const xml=b=>new DOMParser().parseFromString(fflate.strFromU8(b),'application/xml');
const mime='application/vnd.adobe.indesign-idml-package';
async function audit(r){
 const bytes=new Uint8Array(await r.blob.arrayBuffer()),bundle=unzip(bytes),idml=bundle['Sdvig.idml'];
 assert(bundle['Readme.txt']);assert(idml);
 const pkg=unzip(idml);assert.equal(Object.keys(pkg)[0],'mimetype');
 assert.equal(fflate.strFromU8(pkg.mimetype),mime);
 assert.equal(idml[8],0,'Stored MIME first');
 const dm=xml(pkg['designmap.xml']).documentElement;
 for(const d of dm.children)if(d.hasAttribute('src'))assert(pkg[d.getAttribute('src')]);
 const known=new Set(),references=[],linked=new Set(),used=new Set();
 let stories=0,frames=0,pages=0,images=0;
 for(const [path,data] of Object.entries(pkg)){
  if(!path.endsWith('.xml'))continue;
  const doc=xml(data);
  assert.equal(doc.querySelector('parsererror'),null,path);
  for(const a of doc.querySelectorAll('[Self]')){
   const key=a.getAttribute('Self');
   assert(!known.has(key),'Repeated ID '+key);known.add(key);
   for(const key of ['AppliedObjectStyle','AppliedParagraphStyle','AppliedCharacterStyle','ItemLayer','ParentStory','FillColor','StrokeColor','PageStart','AppliedMaster','ActiveLayer']){
    const v=a.getAttribute(key);if(v&&v!=='n')references.push(v)
   }
   if(a.tagName==='Story'){stories++;used.add(key)}
   if(a.tagName==='TextFrame'){frames++;linked.add(a.getAttribute('ParentStory'))}
   if(a.tagName==='Page'&&path.startsWith('Spreads/'))pages++;
   if(a.tagName==='Link'){
    images++;
    const key=a.getAttribute('LinkResourceURI').slice(5);
    assert(bundle[key]&&bundle[key][0]===137&&key.startsWith('Links/'))
   }
  }
 }
 for(const value of references)assert(known.has(value),'Unknown ID '+value);
 assert.equal(stories,frames);assert.equal(r.stats.frames,frames);
 assert.equal(pages,r.stats.pages);assert.equal(images,r.stats.images);
 assert.deepEqual(linked,used);
 if(stories)assert.deepEqual(used,new Set(dm.getAttribute('StoryList').split(' ')));
 return {bytes,bundle,pkg}
}
(async()=>{
 const studio=process.argv.includes('--studio');
 const src=studio?unzip(fs.readFileSync('Sdvig-Studio.sdvig')):process.argv.includes('--sample')?unzip(fs.readFileSync('Sdvig-Book.sdvig')):null;
 const bytes=src?src['0.pdf']:fs.readFileSync('vendor/Montage.pdf');
 const pdf=await PDFEngine.open(bytes);docs=[{name:'Montage.pdf',bytes,pdf}];
 if(src){
  const state=JSON.parse(fflate.strFromU8(src['book.json']));
  units=state.units;publication=state.publication;pressProfile=pressSettings(state.pressProfile)
 }else{
  const {width:w,height:h}=await pdf.size(0);
  units=[{part:{d:0,i:0,w,h},s:{...fresh(),keep:true},spread:true},{part:{d:0,i:1,w,h},s:exampleStyle(1),spread:true}];
  publication=readPublication({numbers:true})
 }
 const jobs=units.map((u,i)=>({u,i}));
 const r=await exportIdml(jobs,{license,dpi:src?220:100});
 const data=await audit(r);
 assert(r.stats.frames>10);assert(r.stats.images>0);assert(r.stats.fonts>0);
 assert(data.bundle['Document fonts/Licenses.txt']);
 assert(r.stats.joined>0,'uniform rows should be merged');
 const pref=fflate.strFromU8(data.pkg['Resources/Preferences.xml']);
 assert(pref.includes('DocumentBleedTopOffset="8.503937"'));
 if(src){
  fs.writeFileSync('build/Sdvig-InDesign.zip',data.bytes);assert.equal(r.stats.pages,studio?12:13)
 }else{
  const one=await exportIdml([{...jobs[0],side:1}],{dpi:100,photos:false,fonts:false,paragraphs:false});
  await audit(one);assert.equal(one.stats.images,0);assert.equal(one.stats.pages,1);assert.equal(one.stats.joined,0);
  await assert.rejects(()=>exportIdml(jobs,{dpi:100},()=>{throw Error('Cancelled')}),/Cancelled/)
 }
 console.log('Editable IDML structure OK.',JSON.stringify(r.stats),'Notes',r.notes.length,'archive bytes',data.bytes.length);
 process.exit(0)
})().catch(e=>{console.error(e.stack?.split('\n').map(t=>t.slice(0,230)).join('\n'));process.exit(1)})

