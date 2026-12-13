'use strict';
const {assert,run,tap,input,ready,frame,bad,err,sel}=require('./editor-fixture.cjs');
const scene=()=>run('liveScene(current(),buffer)');
const pressKey=(id,shiftKey)=>{
 const e=new (require('linkedom').Event)('keydown',{bubbles:true,cancelable:true});
 Object.assign(e,{code:'KeyG',key:'п',metaKey:true,shiftKey});
 sel(id).dispatchEvent(e);assert(e.defaultPrevented)
};
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' differs from '+b);
const geometry=q=>[q.uid,q.text,q.x,q.y,q.w,q.h,q.angle,q.px];
const art=s=>s.items.filter(q=>q.role==='accent'||q.type==='image'||q.type==='line').map(geometry);
const fixed=(before,after,points)=>{
 assert.equal(before.items.length,after.items.length);
 const touched=[0,0];
 before.items.forEach((q,i)=>{
  const r=after.items[i],j=+(q.x+q.w*.5>=.5);
  if(q.type!=='text')return;
  assert.equal(q.text,r.text);assert.equal(q.uid,r.uid);assert.equal(q.readForm,r.readForm);
  if(!points[j]||!['body','note'].includes(q.role)){assert.deepStrictEqual(geometry(r),geometry(q));return}
  close(r.px*after.h,points[j]);close(q.baseline,r.baseline);assert.equal(q.angle,r.angle);
  if(q.align==='left')close(q.x,r.x);
  touched[j]++
 });
 return touched
};
const inspect=id=>run("inspectAt11(0,0,"+JSON.stringify(id)+")");
(async()=>{
 await ready();
 // The body-only option preserves display lettering and the graphic layers.
 const display=sel('#allType13');display.checked=false;display.onchange({target:display});
 const keys=[],angles=[],places=[],crops=[];
 for(let i=0;i<12;i++){
  tap('#shuffleLayout');
  const s=scene(),title=s.items.find(q=>q.liveName==='orn-12-end-title');
  keys.push(run('(st().variant-1)%12'));
  angles.push(Math.round(title.angle||0));places.push(Math.round(title.baseline*10));
  crops.push(Math.round(Math.max(0,...s.items.filter(q=>q.type==='image'&&q.uid).map(q=>q.w*q.h))*100));
  assert.equal(run('st().power'),100);assert(run('faultSheetKey(st().variant)'));
  const peak=run("liveScene({...current(),s:{...st(),power:200}},buffer).items.find(q=>q.liveName==='orn-12-end-title').px");
  assert(peak>1.2*title.px)
 }
 assert.equal(new Set(keys).size,12);assert(keys.every((k,i)=>!i||k%4!==keys[i-1]%4));
 assert(new Set(angles).size>=4);assert(new Set(places).size>=4);
 if(Math.max(...crops))assert(new Set(crops).size>=3);
 assert(!run('faultSheetKey(2147483647)'));
 run("current().s.read='off';syncReadUI()");
 const base=scene();
 input('#sizePt0',9);
 assert.equal(run('st().read'),'off');assert(!sel('#readToggle').checked);
 fixed(base,scene(),[9,null]);
 assert(!scene().items.some(q=>q.readForm||q.readPaper));
 input('#sizePt1',11.5);
 const both=scene();
 assert(fixed(base,both,[9,11.5]).some(Boolean));
 assert.deepEqual(art(both),art(base));
 input('#sizePt1',96);await frame();
 fixed(base,scene(),[9,96]);assert(sel('#sizeNote12').classList.contains('sizeAlert'));
 input('#sizePt1',11.5);
 input('#sizePt0',9);tap('[data-read="steps"]');await frame();
 const original=scene(),row=original.stock.find(q=>q.readForm&&q.rowNo===1&&q.w>.03);
 const id=row.uid,key=run('pinKey')(id),group=s=>s.items.filter(q=>q.uid?.startsWith(key));
 const bands=s=>s.items.filter(q=>q.bandFor===id);
 const initial=group(original);
 assert(initial.length>=2);inspect(id);assert(sel('#ipCopy11'));
 tap('[data-band-mode="line"]');input('#bandColor12','#233fed');input('#bandX12',4);input('#bandY12',2);
 const plate=scene(),target=plate.items.find(q=>q.uid===id),rect=bands(plate)[0];
 assert(!plate.items.some(q=>q.readPaper&&q.bandRows?.includes(id)));
 assert.equal(bands(plate).length,1);assert.equal(rect.color,'#233fed');
 close((rect.w-target.w)*plate.w,8);close((rect.h-target.px*1.02)*plate.h,4);
 pressKey('#ipCopy11',true);
 assert(sel('#joinLines12'));assert.equal(run('objects().filter(o=>o.freeLine).length'),initial.length);
 const pos=group(scene());
 assert.deepEqual(pos.map(q=>q.text),initial.map(q=>q.text));
 pos.forEach((q,i)=>{close(q.x,initial[i].x);close(q.baseline,initial[i].baseline);close(q.w,initial[i].w)});
 run("objectKey({key:'ArrowRight',shiftKey:true})");
 const now=group(scene()),first=now.find(q=>q.uid!==id);
 assert(now.find(q=>q.uid===id).x>target.x);
 assert.deepEqual(geometry(first),geometry(initial.find(q=>q.uid===first.uid)));
 tap('[data-band-mode="word"]');input('#words','Три новых слова');
 assert.equal(bands(scene()).length,3);
 input('#bandX12',1.25);input('#bandY12',.75);input('#bandOpacity12',76);
 assert.equal(bands(scene())[0].opacity,.76);
 tap('[data-band-mode="off"]');assert.equal(bands(scene()).length,0);
 tap('#resetBand12');assert.equal(bands(scene()).length,1);
 tap('[data-band-mode="word"]');input('#bandColor12','#13ddaf');input('#o-angle',18);
 const proof=scene();assert.equal(bands(proof)[0].angle,18);
 const layout=group(proof).map(geometry);
 tap('#doneObj');tap('#shuffleLayout');await frame();
 assert.deepEqual(group(scene()).map(geometry),layout);
 assert.equal(run('st().power'),100);
 run('globalThis.issued=projectData()');
 await run("loadFiles([{name:'Spread.sdvig',arrayBuffer:async()=>new Uint8Array(issued).buffer}],false,false,true)");await ready();
 assert.deepEqual(run('[pagePoint(current(),0),pagePoint(current(),1)]'),[9,11.5]);
 const back=scene();
 assert.deepEqual(group(back).map(geometry),layout);
 assert.equal(bands(back).length,3);assert.equal(bands(back)[0].color,'#13ddaf');
 const out=await run("exportArt([{u:current(),i:index}],'pdf',96,false,()=>{},{lossless:true})");
 const pdf=await run('PDFEngine').open(new Uint8Array(await out.blob.arrayBuffer()));
 const copy=(await pdf.lines(0)).map(t=>t.text).join(' ').replace(/\s/g,'');
 assert.equal(copy.split('Триновыхслова').length,2);
 inspect(id);pressKey('#words',false);await frame();
 assert(!run('current().objects?.some(q=>q.freeLine)'));
 assert(sel('#ipCopy11').value.includes('Три новых слова'));
 tap('#splitLines12');assert(sel('#joinLines12'));tap('#undo');await frame();
 assert(!run('current().objects?.some(q=>q.freeLine)'));
 run("activateObjects(true)");tap('#textAdd');input('#words','Первая строка\nВторая строка');
 tap('[data-band-mode="line"]');tap('#splitLines12');
 assert.equal(run('objects().filter(o=>o.lineSet).length'),2);
 input('#words','Своя строка');tap('#joinLines12');
 assert.equal(sel('#words').value,'Своя строка\nВторая строка');
 assert.equal(scene().items.filter(q=>q.bandFor?.startsWith('manual@')).length,2);
 assert.deepEqual(bad,[]);
 console.log('Independent page size, 12 varying plates, line editing, bands, portable project, vector PDF and undo OK');
 process.exit(0)
})().catch(e=>{err(e.stack.slice(0,930));process.exit(1)})
