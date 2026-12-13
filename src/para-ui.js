// Hit-test the printed lines. Their block IDs still refer to the source PDF.
function openTextAt(x,y,force=false,text='',mode='block',uid=null){
 if(!buffer||modal.open)return;
 if(!force&&x>=0&&pickLiveAt(x,y,uid))return;
 const u=current(),groups=textLeaves(u,buffer);
 const all=groups.flatMap(entry=>entry.blocks.map(block=>({entry,block})));
 if(!all.length){if(force)notify('Нужен PDF с текстовым слоем. На скане можно выделить фрагмент рамкой.');return}
 let first=-1,dist=1,row=0;
 if(uid){
  const hit=liveScene(u,buffer)?.stock.find(q=>q.uid===uid);
  if(hit?.blockId!=null){
   const k=all.findIndex(({entry,block})=>entry.i===(hit.side||0)&&block.rows[0]===hit.blockId);
   if(k>=0){openBlockEditor(u,groups,all,k,hit.rowNo||0,mode);return}
  }
 }
 const [fx,fy]=sourceUnder(u,x,y);
 if(x>=0&&y>=0)for(const [i,{entry:a,block}] of all.entries()){
  const local=a.leaf!==u&&sideVisible(u,a.leaf);
  const [mx,my]=local?sourceUnder(a.leaf,(x-a.offset)/a.scale,y):[(fx-a.offset)/a.scale,fy];
  const ids=blockRowIds(a.print,block);
  for(const [j,k] of ids.entries()){
   const q=a.print.lines[k];if(!q)continue;
   const dx=Math.max(0,q.x-mx,mx-q.x-q.w),dy=Math.abs(my-q.y-.5*q.h);
   const match=text&&q.text===text;
   if(!match&&(dx>.009||dy>q.h*.5+.004))continue;
   const d=dy+dx-(match?1:0);
   if(d<dist){first=i;row=j;dist=d}
  }
 }
 if(first<0&&x>=0&&eff(u.s)&&!keepSource(u.s)){
  const q=spreadTargets().filter(q=>q.type==='text'&&x>=q.x&&x<=q.x+q.w&&y>=q.y&&y<=q.y+q.h).sort((a,b)=>a.h-b.h)[0];
  if(q?.text?.length>=5)first=all.findIndex(({entry,block})=>block.rows.some(k=>entry.input.lines[k].text.includes(q.text.slice(0,20))))
 }
 if(first<0&&force){
  first=all.findIndex(a=>a.block.role==='body'&&a.block.rows.length>1&&(focusSide==null||a.entry.i===focusSide));
  if(first<0)first=Math.max(0,all.findIndex(a=>a.entry.i===focusSide))
 }
 if(first>=0)openBlockEditor(u,groups,all,first,row,mode)
}
function sampleComposition(a,b,id){
 const src=a.input.canvas,W=src.width,H=src.height;
 const rows=b.rows.map(i=>a.input.lines[i]);
 let target=rows;
 if(id){
  const comp={rows:b.rows,id,amount:100},page=baseSize(a.leaf);
  const edit=fitComposition(a.input,comp,page,a.leaf.s);
  target=blockPlan(a.input,b,edit,page,a.leaf.s,comp).output
 }
 const w=380,h=266,out=canvas(w,h),g=out.getContext('2d');
 g.fillStyle='#fff';g.fillRect(0,0,w,h);
 const scale=Math.min((w*.92)/(b.w*W),(h*.91)/(b.h*H));
 const left=(w-b.w*W*scale)/2,top=(h-b.h*H*scale)/2;
 if(id){
  g.save();g.translate(left-b.x*W*scale,top-b.y*H*scale);g.scale(scale,scale);
  printFlowRows(g,target.map(q=>({...q,color:'#161619'})),W,H);g.restore()
 }else for(const r of rows)g.drawImage(src,r.x*W,r.y*H,r.w*W,r.h*H,left+(r.x-b.x)*W*scale,top+(r.y-b.y)*H*scale,r.w*W*scale,r.h*H*scale);
 return out.toDataURL('image/jpeg',.9)
}
click('#textLayouts',()=>openTextAt(-1,-1,true));
click('#allHeadings',()=>batchEdits(true));
$$('[data-flow]').forEach(b=>b.onclick=()=>{
 const s=st();
 if(s.flow===b.dataset.flow)return;
 record();s.flow=b.dataset.flow;s.keep=true;
 if(sideTarget())sideTarget().local=true;
 else spreadParts(current())?.forEach(c=>c.local=false);
 focusHash=focusSignature(s);sideUI();renderControls();mixStrip();requestPaint()
});
