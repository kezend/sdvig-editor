const {assert,run,sel,tap,input,submit,ready,frame,until,err,bad}=require('./editor-fixture.cjs');
const enter=q=>run('inspectAt11('+(q.x+q.w/2)+','+(q.y+q.h/2)+','+JSON.stringify(q.liveId)+')');
const scene=()=>run('liveScene(current(),buffer)');
const texts=()=>scene().items.filter(q=>q.type==='text');
const key=run('pinKey');
const swatch=(side,hex)=>{tap('[data-bg-side="'+side+'"]');input('#bgHex',hex)};
(async()=>{
 await ready();
 // The opening demo has a grain plate above both paper colours.
 const paper=run(`(()=>{
  const u=clone(current());setPageColor(u,0,'#ede24b');setPageColor(u,1,'#e6eef8');
  const c=material(buffer,u,740);
  return [0,.5].map(x=>[...c.getContext('2d').getImageData(x*c.width+2,2,1,1).data])
 })()`);
 for(const [j,rgb] of [[0,[237,226,75]],[1,[230,238,248]]]){
  assert(rgb.every((n,i)=>Math.abs(n-paper[j][i])<16))
 }
 tap('#shuffleLayout');await frame();
 const roll=run('st().variant');
 assert(roll&&run('st().power')===100);
 // In Разлом the full-size title is the display run. Its source copy
 // deliberately travels in a narrow text column at the last stop.
 const peak=()=>Math.max(...texts().filter(q=>q.role==='head'||q.liveName==='orn-12-end-title').map(q=>q.px));
 const measure=peak();
 input('#power',25);assert(measure>peak()*1.45);
 input('#input12',200);await frame();
 assert(peak()>measure*1.2);
 tap('[data-at12="0"]');assert.equal(run('st().power'),0);
 tap('[data-at12="100"]');await frame();
 assert.equal(roll,run('st().variant'));assert.equal(peak(),measure);
 tap('#restoreLayout');await frame();
 tap('#allstyles');tap('[data-edition="61"]');await frame();
 const target=run("spreadTargets().find(t=>t.liveId?.includes('@text.')&&t.role==='body'&&t.w>.08)");
 const id=target.liveId,group=key(id);
 const rows=()=>texts().filter(q=>key(q.uid)===group);
 const other=()=>texts().filter(q=>key(q.uid)!==group);
 const original=rows(),neighbours=other(),master=run('st().power');
 assert(original.length&&neighbours.length);
 enter(target);
 assert(sel('#ipCopy11'));
 assert.equal(+sel('#itemPower').value,master);
 const before=run('historyBack.length');
 for(const n of [70,26,0]){sel('#itemPower').value=n;sel('#itemPower').oninput()}
 sel('#itemPower').onchange();await frame();
 assert.equal(run('historyBack.length'),before+1);
 assert.deepStrictEqual(other(),neighbours);
 assert.deepStrictEqual(rows().map(q=>q.text),original.map(q=>q.text));
 assert.notDeepStrictEqual(rows(),original);
 assert.equal(run('st().power'),master);
 assert(!run('current().objects?.length'));
 tap('#ipLine11');assert.equal(+sel('#itemPower').value,0);
 const paragraph=rows();
 input('#itemNumber',161.5);await frame();
 assert.equal(+sel('#itemPower').value,161.5);
 assert.deepStrictEqual(rows().filter(q=>q.uid!==id),paragraph.filter(q=>q.uid!==id));
 assert.notDeepStrictEqual(rows(),paragraph);
 tap('#itemInherit');assert.deepStrictEqual(rows(),paragraph);
 tap('#ipBack11');tap('#itemInherit');assert.deepStrictEqual(rows(),original);
 input('#itemPower',0);tap('#doneObj');await frame();
 const photo=run("spreadTargets().find(t=>t.type==='image'&&t.liveId)");
 assert(photo);enter(photo);
 const image=()=>scene().items.find(q=>q.uid===photo.liveId);
 const initial=image();input('#itemPower',200);
 assert(image().w>initial.w&&image().clip);
 tap('#itemInherit');assert.deepStrictEqual(image(),initial);
 input('#itemPower',12);tap('#doneObj');await frame();
 run('activateObjects(true)');tap('#textAdd');
 input('#itemPower',178);assert.equal(run('selection.itemPower'),178);
 tap('#copyObj');input('#itemPower',5);
 assert.deepStrictEqual(run('current().objects.map(o=>o.itemPower)'),[178,5]);
 tap('#doneObj');await frame();
 assert(run('current().spread'));
 const state=run('snapshot()');
 tap('#pageBg');swatch(0,'abc');swatch(1,'#113344');
 assert.equal(state,run('snapshot()'),'preview mutated book');
 tap('#dismiss');assert.equal(state,run('snapshot()'));
 tap('#pageBg');swatch(0,'#f2debc');swatch(1,'#113344');
 input('#bgHex','zzzz');assert(sel('#modal button[type=submit]').disabled);
 input('#bgHex','113344');await frame();
 await until(()=>sel('#bgSample').src.length>100);
 await submit();await frame();
 assert.equal(run('pageColor(current(),0)'),'#f2debc');
 assert.equal(run('pageColor(current(),1)'),'#113344');
 const leaves=await run('physicalHalves(current())');
 assert.deepStrictEqual(leaves.map(c=>run('pageColor')(c)),['#f2debc','#113344']);
 assert(leaves.some(c=>Object.entries(c.itemPower||{}).some(([k,p])=>k.includes('@text.')&&p.level===0)));
 assert.equal(run('st().paper'),'white');
 assert.deepStrictEqual(rows().map(q=>q.text),original.map(q=>q.text));
 tap('#undo');await ready();assert(!run('pageColor(current(),0)'));
 tap('#redo');await ready();assert.equal(run('pageColor(current(),1)'),'#113344');
 await run("dirty=false;openDocs([{name:'Personal.sdvig',arrayBuffer:async()=>new Uint8Array(projectData()).buffer}])");
 await ready();
 assert.equal(run('pageColor(current(),0)'),'#f2debc');
 assert.equal(run('pageColor(current(),1)'),'#113344');
 assert.deepStrictEqual(run('current().objects.map(o=>o.itemPower)'),[178,5]);
 enter(target);assert.equal(+sel('#itemPower').value,0);
 tap('#doneObj');await frame();
 enter(photo);assert.equal(+sel('#itemNumber').value,12);tap('#doneObj');
 // Render the exported pages, exercising the vector path and the split.
 run("current().s={...fresh(),keep:true};current().objects=[]");
 const pdf=await run("(async()=>PDFEngine.open(new Uint8Array(await (await exportArt([{u:current(),i:index}],'split',96,false)).blob.arrayBuffer())))()");
 try{
  assert.equal(pdf.count,2);
  for(const [j,expected] of [[0,[242,222,188]],[1,[17,51,68]]]){
   const {canvas}=await pdf.render(j,560,{previewOnly:true});
   const got=canvas.getContext('2d').getImageData(3,3,1,1).data;
   assert(expected.every((n,i)=>Math.abs(n-got[i])<=2),'PDF background '+j+': '+got)
  }
 }finally{await pdf.close()}
 tap('#pageBg');tap('[data-bg-side="0"]');tap('#bgClear');await submit();
 assert(!run('pageColor(current(),0)'));assert.equal(run('pageColor(current(),1)'),'#113344');
 run("units[1].locked=true;units[0].picked=units[1].picked=true;changeView('gallery')");
 tap('#bookBg');assert.equal(sel('#bgScope').value,'pick');
 input('#bgHex','fca');await submit();
 assert.equal(run("pageColor(units[0],1)"),'#ffccaa');
 assert(!run('pageColor(units[1])||pageColor(units[2])'));
 run("const pairTest=joinUnits(makeUnit(units[0].part),makeUnit(units[1].part));setPageColor(pairTest,1,'#998877')");
 assert(run("!pageColor(pairTest,0)&&pageColor(pairTest.prev[1])==='#998877'&&changed(pairTest)"));
 assert.deepStrictEqual(bad,[]);
 console.log('Local strength, ink isolation, preview, page colour, project and PDF checks passed.');
 process.exit(0)
})().catch(e=>{err(String(e.stack).slice(-1100));process.exit(1)});
