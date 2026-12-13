'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {parseHTML}=require('linkedom');
const {document,window}=parseHTML('<button id="squeeze"></button><button id="export"></button><dialog id="modal"></dialog>');
Object.defineProperty(window.HTMLSelectElement.prototype,'value',{
 get(){return this.querySelector('[selected]')?.value??this.querySelector('option')?.value??''},
 set(v){for(const opt of this.querySelectorAll('option'))opt.toggleAttribute('selected',opt.value===v)}
});
const $=s=>document.querySelector(s),modal=$('#modal');
modal.close=()=>{modal.open=false;modal.dispatchEvent(new window.Event('close'))};
const docs=[],downloads=[];let exportsOpened=0;
Object.assign(globalThis,{document,$,modal,docs,fflate:require('../vendor/zip.js'),
 current:()=>({part:{d:1}}),click:(s,fn)=>$(s).onclick=fn,
 opts:(a,v)=>a.map(([n,t])=>'<option value="'+n+'" '+(v===n?'selected':'')+'>'+t+'</option>').join(''),
 icon:()=>'',showDialog:(title,markup)=>{modal.innerHTML=markup;modal.open=true},
 download:(data,name)=>downloads.push({data,name})});
$('#export').onclick=()=>exportsOpened++;
for(const file of ['vendor/pdf-lib.js','src/pdf-compact.js','src/output-ui.js'])vm.runInThisContext(fs.readFileSync(file,'utf8'));
(async()=>{
 const pdf=await PDFLib.PDFDocument.create();
 const page=pdf.addPage();
 page.node.set(PDFLib.PDFName.of('Contents'),pdf.context.register(pdf.context.stream('q Q\n'.repeat(4000))));
 const bytes=await pdf.save(),snap=bytes.slice();
 docs.push({bytes,name:'a.pdf'},{bytes,name:'b.pdf'});
 $('#squeeze').click();assert.equal($('#compactSource').value,'1');
 const pending=$('#compactRun').onclick();
 assert(!$('#compactCancel').hidden);$('#compactCancel').click();await pending;
 assert($('#compactSave').hidden);assert($('#compactInfo').textContent.includes('отменено'));
 $('#compactSource').value='0';$('#compactSource').onchange();
 await $('#compactRun').onclick();
 assert(!$('#compactSave').hidden);$('#compactSave').click();
 assert.equal(downloads[0].name,'a-compact.pdf');assert(downloads[0].data.size<bytes.length);
 $('#compactFile').files=[{name:'local.PDF',size:bytes.length,arrayBuffer:async()=>bytes.buffer}];
 $('#compactFile').onchange();assert($('#compactSave').hidden);
 await $('#compactRun').onclick();$('#compactSave').click();
 assert.equal(downloads[1].name,'local-compact.pdf');
 assert.deepEqual(snap,bytes);
 $('#compactExport').click();assert.equal(exportsOpened,1);
 $('#squeeze').click();const stop=$('#compactRun').onclick();modal.close();await stop;
 assert.equal(downloads.length,2);
 console.log('Compact dialog OK · original choice, local upload, cancellation, two downloads, export shortcut')
})().catch(e=>{console.error(e.stack?.slice(0,700));process.exitCode=1});
