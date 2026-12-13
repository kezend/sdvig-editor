'use strict';
const {assert,run,sel,tap,input,ready,frame,err,bad}=require('./editor-fixture.cjs');
const scope=j=>'[data-preset-side="'+j+'"]';
const pixels=()=>{
 const c=run('renderLiveScene(liveScene(current(),buffer),736)'),w=Math.floor(c.width/2);
 return [0,1].map(j=>Buffer.from(c.getContext('2d').getImageData(j*w+2,0,w-4,c.height).data))
};
const compare=(a,b,j)=>{
 for(let k=0;k<2;k++)assert.equal(a[k].equals(b[k]),k!==j,'Changed side '+j+', check '+k)
};
const full=()=>run('JSON.stringify(current().s)');
const choose=(j,i)=>{tap('#allstyles');tap(scope(j));tap('[data-edition="'+i+'"]')};
(async()=>{
 await ready();
 const snapshot=run('snapshot()');
 for(const id of ['#allstyles','#addPreset']){
  tap(id);assert.equal(sel(scope('both')).getAttribute('aria-pressed'),'true');
  tap(scope(1));tap(scope(0));tap('#dismiss');
  assert(run('snapshot()')===snapshot);assert.equal(run('focusSide'),null)
 }
 input('#sizePt0',11);input('#sizePt1',17);await frame();
 const before=pixels(),init=full();
 choose(1,61);await frame();
 const right=pixels();compare(before,right,1);assert.equal(full(),init);
 assert.equal(run('focusSide'),1);assert.equal(run('st().edition'),61);
 assert.deepEqual(run('[0,1].map(i=>pagePoint(current(),i))'),[11,17]);
 tap('#undo');await ready();const undone=pixels();
 assert(undone.every((p,j)=>p.equals(before[j])));
 tap('#redo');await ready();assert(pixels().every((p,j)=>p.equals(right[j])));
 choose(0,64);await frame();
 const both=pixels();compare(right,both,0);assert.equal(full(),init);
 tap('#addPreset');assert.equal(sel(scope(0)).getAttribute('aria-pressed'),'true');
 input('#mixFind',64);tap(scope(1));assert.equal(sel('#mixFind').value,'64');
 tap('[data-add-edition="63"]');await frame();
 const mixed=pixels();compare(both,mixed,1);assert.equal(full(),init);
 assert.deepEqual(run('presetRows(st()).map(r=>r.edition)'),[61,63]);
 input('[data-layer="1"] [data-adjust="weight"]',100);await frame();
 const changed=pixels();compare(mixed,changed,1);
 tap('[data-layer="1"] [data-action="change"]');tap('[data-add-edition="40"]');
 assert.deepEqual(run('presetRows(st()).map(r=>r.edition)'),[61,40]);compare(changed,pixels(),1);
 const proof=pixels();
 run('globalThis.sidesProject13=projectData()');
 await run("loadFiles([{name:'Half.sdvig',arrayBuffer:async()=>new Uint8Array(sidesProject13).buffer}],false,false,true)");
 await ready();
 assert.deepEqual(run('spreadParts(current()).map(c=>c.local&&c.s.edition)'),[64,61]);
 assert(pixels().every((p,j)=>p.equals(proof[j])),'Reloaded preview differs');
 choose('both',63);await frame();
 assert.equal(run('current().s.edition'),63);assert(run('spreadParts(current()).every(c=>!c.local)'));
 assert.equal(run('focusSide'),null);
 assert.deepEqual(bad,[]);console.log('Preset scope, virtual halves, untouched pixels, local mixtures, undo and reload verified');process.exit(0)
})().catch(e=>{err(e.stack.slice(0,720));process.exit(1)});
