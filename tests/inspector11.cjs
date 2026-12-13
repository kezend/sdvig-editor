const {assert,run,sel,tap,input,ready,frame,err,bad}=require('./editor-fixture.cjs');
(async()=>{
 await ready();
 tap('#allstyles');tap('[data-edition="61"]');await frame();
 const target=run("spreadTargets().find(t=>t.liveId?.includes('@text.')&&t.role==='body'&&t.w>.08)");
 assert(target,'no paragraph');
 const enter=q=>run('inspectAt11('+(q.x+q.w/2)+','+(q.y+q.h/2)+','+JSON.stringify(q.liveId)+')');
 enter(target);await frame();
 assert(sel('#ipCopy11'));assert(!sel('#modal').open);
 const old=sel('#ipCopy11').value;
 input('#ipCopy11','Проверяем вёрстку. '+old);
 input('#ip11_tracking',1.2);input('#ipFont11','Literata');await frame();
 assert(run("liveScene(current(),buffer).stock.some(v=>v.text?.includes('Проверяем'))"));
 assert.equal(run("paragraphInfo11(selection).edit.tracking"),1.2);
 assert.equal(run("paragraphInfo11(selection).edit.font"),'Literata');
 tap('#ipLine11');assert(sel('#words'));tap('#doneObj');
 enter(target);
 sel('#ipAuto11').onchange({target:{checked:true}});
 input('#ipColor11','#cc5544');await frame();
 tap('#doneObj');
 assert(run("isPinnedUid(current(),"+JSON.stringify(target.liveId)+")"));
 enter(target);assert(sel('#unpinObject'));tap('#unpinObject');
 assert(!run("isPinnedUid(current(),"+JSON.stringify(target.liveId)+")"));
 const photo=run("spreadTargets().find(t=>t.type==='image'&&t.liveId)");
 assert(photo,'no photo');
 enter(photo);assert(sel('#imgReplace'));
 const snap=run(`(()=>{const d={orig:{x:.2,y:.2,w:.1,h:.1},geo:sheetGeometry11(),guides:{xs:[.5],ys:[.6],other:[]}};
 const p={x:.402,y:.598,w:.1,h:.1};snap11({},d,p);return p})()`);
 assert(Math.abs(snap.x-.4)<.0001&&Math.abs(snap.y-.6)<.0001);
 assert(sel('#ipGuides11').textContent.includes('мм'));
 run('inspectAt11(-.5,-.5,null,true)');
 assert(!run('objectMode'));assert(!sel('#inspector').hidden);
 const art=run(`(()=>{const scene=liveScene(current(),buffer);
 for(const {q} of artList11(current(),scene)){
  const pt=q.points?.[1]||[q.x+q.w*.5,q.y+q.h*.5];
  if(pt[0]>.01&&pt[1]>.01&&pt[0]<.99&&pt[1]<.99){
   const o=pickArt11(...pt);if(o)return o
  }
 }
 })()`);
 assert(art,'no graphic detected');
 globalThis.artFixture11=art;
 run("activateObjects(true,true);selection=artFixture11;renderProps()");
 assert(sel('#ipArtColor11'));
 const shape=()=>run("artList11(current(),liveScene(current(),buffer)).find(f=>f.key===selection.art11).q");
 const source=shape();
 input('#itemPower',0);
 assert.notDeepStrictEqual(shape(),source);
 assert.strictEqual(run('readWork11(current().work11).art[selection.art11].power'),0);
 tap('#itemInherit');assert.deepStrictEqual(shape(),source);
 input('#ipArtColor11','#773377');input('#o-opacity11',44);await frame();
 assert(run("artList11(current(),liveScene(current(),buffer)).some(f=>f.q.color==='#773377'&&f.q.opacity===.44)"));
 assert(run("readWork11(current().work11).art[selection.art11].opacity===.44"));
 tap('#ipArtUndo11');await frame();
 assert(!run("artList11(current(),liveScene(current(),buffer)).some(f=>f.q.color==='#773377')"));
 assert.deepStrictEqual(bad,[]);
 console.log('Context editing, guides, manual protection and native paragraph checks passed.');
 process.exit(0)
})().catch(e=>{err(String(e.stack).slice(-900));process.exit(1)});
