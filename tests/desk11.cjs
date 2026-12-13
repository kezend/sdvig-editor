'use strict';
// Exercise the detached window and blocked-popup path without a browser,
// making the layout busy enough to test viewport cancellation.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {parseHTML}=require('linkedom');
const css=fs.readFileSync('src/desk11.css','utf8'),js=fs.readFileSync('src/desk11.js','utf8');
const makeWindow=(css='')=>{
 const {document,EventTarget,HTMLSelectElement}=parseHTML('<html><head><style>'+css+'</style></head><body></body></html>');
 Object.defineProperty(HTMLSelectElement.prototype,'value',{configurable:true,get(){return this.getAttribute('value')},set(v){this.setAttribute('value',v)}});
 return Object.assign(new EventTarget(),{document,innerWidth:950,innerHeight:630,requestAnimationFrame:fn=>setTimeout(fn,0),cancelAnimationFrame:clearTimeout,closed:false,focus(){},close(){this.closed=true}})
};
const main=makeWindow(css),pop=makeWindow();
main.open=()=>pop;
const units=Array.from({length:28},(_,i)=>({id:i,s:{edition:1,power:60},prev:[{},{}]})),actions=[],seen=[];
const ctx=vm.createContext({
 document:main.document,window:main,units,docs:[{}],index:0,opening:false,modal:{open:false},view:'edit',buffer:{},objectMode:false,focusSide:null,
 setTimeout,clearTimeout,num:n=>('0'+n).slice(-2),icon:n=>n,dimensions:()=>({w:500,h:370}),editionOrder:()=>[0,1],COLLECTION:[['First'],['Next']],
 clamp:(x,a,b)=>Math.min(b,Math.max(a,x)),originKey:u=>u.id,isUnitLocked:u=>u.locked,spreadParts:u=>u.prev,sideVisible:(u,c)=>c.local,seriesLabel:s=>s.edition?'Next':'First',
 levelName:u=>u.s.power+'%',eff:s=>s.edition===1,recipe:edition=>({edition}),clearPresetVariation:()=>{},record:()=>actions.push('record'),
 renderList:()=>actions.push('list'),renderControls:()=>{},sideUI:()=>{},mixStrip:()=>{},requestPaint:()=>actions.push('paint'),miniKey:u=>JSON.stringify(u),
 async preview11(i,edge){seen.push([i,edge]);return 'data:image/jpeg;base64,'+i},
 goto11:i=>actions.push('open '+i)
});
vm.runInContext(js,ctx);
const pause=t=>new Promise(r=>setTimeout(r,t));
const emit=(el,type,props={})=>{
 const event=new el.ownerDocument.defaultView.Event(type,{bubbles:true,cancelable:true});
 Object.assign(event,{pointerId:1,pointerType:'mouse',button:0,clientX:400,clientY:300,...props});
 el.dispatchEvent(event)
};
(async()=>{
 const query=(name,doc=pop.document)=>doc.querySelector('[data-dk="'+name+'"]');
 ctx.openDesk11();await pause(90);
 assert(pop.document.head.textContent.includes('.sd11desk'));
 assert(query('view'));assert.equal(seen[0][0],0);
 ctx.openDesk11();assert.equal(pop.document.querySelectorAll('.sd11desk').length,1);
 query('zoom').click();await pause(55);assert.equal(query('zoom').textContent,'100%');
 assert(pop.document.querySelectorAll('.sd11tile').length<units.length);
 query('current').click();await pause(22);
 let card=query('view').querySelector('[data-tile="0"]');assert(card);
 emit(card,'pointerdown');emit(card,'pointermove',{clientX:482});emit(card,'pointerup');
 assert(units[0].work11.desk.x>0);assert.equal(units[0].id,0);
 let n=actions.length;
 query('power').value='89';query('power').oninput();assert.equal(units[0].s.power,60);query('power').onchange();
 assert.equal(units[0].s.power,89);assert.deepEqual(actions.slice(n),['record','paint']);
 query('next').click();query('preset').value='0';query('preset').onchange();assert.equal(units[1].s.edition,0);
 assert(query('control').hidden);assert.equal(units[0].s.edition,1);
 units[1].locked=true;ctx.refreshDesk11();await pause(112);assert(query('preset').hidden);
 query('power').value='100';query('power').onchange();assert.equal(units[1].s.power,60);
 query('edit').click();assert.equal(actions.at(-1),'open 1');
 ctx.index=2;ctx.refreshDesk11();await pause(110);assert.equal(query('current').textContent,'05–06');
 query('grid').click();assert(!units[0].work11.desk);
 query('close').click();assert(pop.closed);assert(!query('view'));
 main.open=()=>null;ctx.openDesk11();assert(query('view',main.document));
 query('edit',main.document).click();assert.equal(actions.at(-1),'open 2');assert(!query('view',main.document));
 ctx.closeDesk11();
 console.log('Sdvig desk · detached window, viewport, layout, two-way edits, locks and overlay fallback OK')
})().catch(e=>{ctx.closeDesk11();console.error(e);process.exitCode=1})
