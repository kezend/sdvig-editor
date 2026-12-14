// Decoded pixels belong to the preview. Save only page-local choices.
let photoDrag19=null,photoFileUnit19=null,photoFileSide19=0;
const photoTabs19=new WeakMap();
function photoState19(){
 const u=current(),report=buffer?.photoReport19;
 const pages=photoPages19(u,report?.plates||[]).slice();
 const tab=photoTabs19.get(u);
 const first=pages.findIndex((mode,k)=>mode&&!filter21(u,k).form&&report?.pages[k]?.key);
 const j=!u.spread?0:focusSide??(pages[tab]&&!filter21(u,tab).form?tab:first>=0?first:pages[0]&&!filter21(u,0).form?0:1);
 return {pages,j,report}
}
function setPhoto19(pages,save=true,replace=[]){
 const u=current();
 if(!buffer||!u||isUnitLocked(u))return;
 if(save)record();
 for(const j of replace)if(filter21(u,j).form)setFilter21(u,j,{...filter21(u,j),form:null});
 if(pages.some(Boolean))u.photoFocus=photoSettings19({pages});
 else delete u.photoFocus;
 if(objectMode)activateObjects(false);
 if(compare){compare=false;drawCompare()}
 syncShuffleScope(u);requestPaint()
}
function adjustPhoto19(patch,j=photoState19().j,save=true){
 const {pages}=photoState19();
 pages[j]=photoPage19({...pages[j],...patch});
 photoTabs19.set(current(),j);setPhoto19(pages,save,[j])
}
function startPhoto19(object){
 const u=current();
 if(!buffer||!u||isUnitLocked(u))return;
 const {pages}=photoState19(),replace=[];
 if(object){
  const key=photoKey19(object);
  const seen=buffer.photoReport19?.plates.find(p=>p.key===key);
  const scene=!seen&&liveScene({...u,photoFocus:{pages:[null,null]}},buffer);
  const found=seen||scene?.photoReport19?.plates.find(p=>p.key===key);
  if(!found)return notify('Выбери отдельную фотографию на странице.');
  photoTabs19.set(u,found.side);replace.push(found.side);
  pages[found.side]=photoPage19({montage:true,...pages[found.side],key,pan:50})
 }else{
  const scope=u.spread&&focusSide==null?[0,1]:[focusSide??0];
  const off=scope.some(j=>pages[j]&&!filter21(u,j).form);
  if(!off)replace.push(...scope);
  for(const j of scope){
   if(off&&filter21(u,j).form)continue;
   pages[j]=off?null:pages[j]||photoPage19({montage:true})
  }
  photoTabs19.delete(u)
 }
 setPhoto19(pages,true,replace);
 pane12('mix');$('#scroll12').scrollTop=0
}
function insertPhoto19(asset,im){
 const u=current();
 if(!u||u!==photoFileUnit19||!buffer||isUnitLocked(u)){
  notify('Макет изменился. Выбери фото ещё раз.');return
 }
 const j=photoFileSide19,cut=u.spread?gutter(u):1,span=j?1-cut:cut;
 const ratio=(im.naturalWidth||im.width)/(im.naturalHeight||im.height)*buffer.input.canvas.height/buffer.input.canvas.width;
 const w=Math.min(span*.72,.54*ratio),h=w/ratio;
 const o=elementOf({type:'image',...objectRect((j?cut:0)+(span-w)/2,.5-h*.5,w,h)},false);
 record();
 o.asset=asset;o.lockId='manual@'+Date.now()+'-'+(u.objects?.length||0);
 (u.objects??=[]).push(o);
 adjustPhoto19({key:o.lockId,pan:50},j,false)
}
$('#photoFocus').onclick=()=>startPhoto19();
$('#photoAdd19').onclick=()=>{photoFileUnit19=current();photoFileSide19=photoState19().j;imagePick('focus19')};
for(const [i,id] of ['Left','Right'].entries()){
 $('#photo'+id+'19').onclick=()=>{photoTabs19.set(current(),i);syncPhotoFocus19()}
}
for(const id of ['Montage','Whole','Fill']){
 $('#photo'+id+'19').onclick=()=>adjustPhoto19({contain:id==='Whole',montage:id==='Montage'})
}
$('#photoFlip19').onclick=()=>{
 const {pages,j}=photoState19();
 if(pages[j])adjustPhoto19({end:!pages[j].end})
};
$('#photoPosition19').oninput=e=>{
 const u=current(),{pages,j}=photoState19();
 if(!pages[j]||isUnitLocked(u))return;
 if(photoDrag19!==u){record();photoDrag19=u}
 adjustPhoto19({pan:+e.target.value},j,false);rangeFill(e.target)
};
$('#photoPosition19').onchange=$('#photoPosition19').onblur=()=>{photoDrag19=null};
// Tiny silhouettes show the actual frame, measure and entry direction.
const photoIcons19=[
 ['5 3 26 29','14 20h19m-17 4h15m-20 4h16'],
 ['10 2 22 32','2 8h13M2 12h10M2 16h12M2 20h10'],
 ['1 5 34 21','2 27h15m2 0h15M2 31h12m5 0h10'],
 ['7 9 27 25','3 4h16M6 8h16m-12 4h16m-13 4h13'],
 ['2 9 28 25','2 3h13m2 5h14M2 7h13m2 5h11M2 11h10m5 5h14'],
 ['2 2 32 32','1 19h9m2 0h10m2 0h11M1 23h7m4 0h9m3 0h9']
];
function photoSilhouette19(i,x,y,w,h){
 const {vertical,steps,xFactor,yFactor,a}=photoEdgesFor19(i,1.35,0);
 const W=vertical?h:w,H=vertical?w:h;
 const step=(row,k)=>{
  const start=k?steps[k-1][0]:0;
  const dx=W*row[1]*a,dy=H*start;
  const full=W*(vertical?yFactor:xFactor),slice=H*(row[0]-start);
  return vertical?'M'+(x+dy)+' '+(y+dx)+'h'+slice+'v'+full+'h-'+slice+'Z':
   'M'+(x+dx)+' '+(y+dy)+'h'+full+'v'+slice+'h-'+full+'Z'
 };
 return steps.map(step).join('')
}
$('#photoForms19').innerHTML=photoForms19.map((title,i)=>{
 const [x,y,w,h]=photoIcons19[i][0].split(' ').map(Number);
 return '<button type="button" data-form19="'+i+'" title="'+title+'" aria-label="'+title+'"><svg viewBox="0 0 36 36" aria-hidden="true">'+
  '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="currentColor" opacity=".25"/>'+
  '<path class="cut19" d="'+photoSilhouette19(i,x,y,w,h)+'" fill="currentColor" opacity=".36"/>'+
  '<path d="M'+photoIcons19[i][1]+'" fill="none" stroke="currentColor" stroke-width="2.4"/></svg></button>'
}).join('');
for(const b of $$('[data-form19]'))b.onclick=()=>adjustPhoto19({form:+b.dataset.form19,used:0});
function inPhoto19(u,side){
 return !!u?.photoFocus&&!formSides21(u,side).length&&(side==null||!u.photoFocus.pages||!!u.photoFocus.pages[side])
}
function photoChanged19(u,side){
 return !!u.photoFocus?.pages?.some((p,j)=>(side==null||side===j)&&(p?.form!=null||p?.end))
}
function photoDraw19(mode,form,reset=false){
 if(reset)return {...mode,form:null,end:false,used:0};
 if(rollMode==='blocks')return {...mode,end:!mode.end};
 // Visit every composition before reusing one. A new deck still excludes
 // the current silhouette, including after saving and reopening a project.
 const all=(1<<photoForms19.length)-1,here=1<<form;
 let used=(mode.used||0)|here;
 if(used===all)used=here;
 const choices=photoForms19.map((_,i)=>i).filter(i=>!(used&(1<<i)));
 const next=choices[Math.floor(Math.random()*choices.length)];
 return {...mode,form:next,end:Math.random()<.5,used}
}
function photoRoll19(reset=false){
 const u=current();
 if(!inPhoto19(u,focusSide)||!buffer||isUnitLocked(u))return false;
 const {pages,report}=photoState19();
 let changes=0;
 for(const j of focusSide==null?[0,1]:[focusSide]){
  const mode=pages[j],page=report?.pages[j];
  if(!mode||!page?.key||!reset&&!pageStyle(u,j).power)continue;
  const form=mode.form??page.form;
  pages[j]=photoDraw19(mode,form,reset);
  changes++
 }
 if(changes)setPhoto19(pages);
 else notify('Выбери страницу с фотографией и смелостью выше 0%.');
 return true
}
const smallPhoto19=new WeakMap();
function photoThumb19(img){
 if(smallPhoto19.has(img))return smallPhoto19.get(img);
 const w=img.naturalWidth||img.width,h=img.naturalHeight||img.height,s=132/Math.max(w,h);
 const c=canvas(Math.max(1,Math.round(w*s)),Math.max(1,Math.round(h*s)));
 c.getContext('2d').drawImage(img,0,0,c.width,c.height);
 const url=c.toDataURL('image/png');
 smallPhoto19.set(img,url);return url
}
function syncPhotoFocus19(){
 const u=current(),{pages,j,report}=photoState19(),mode=filter21(u,j).form?null:pages[j],page=report?.pages[j];
 const button=$('#photoFocus'),panel=$('#photoOptions19'),list=$('#photoList19');
 const locked=isUnitLocked(u);
 button.disabled=locked||!buffer;
 button.setAttribute('aria-pressed',String(!!mode));
 button.setAttribute('aria-expanded',String(!!mode));
 panel.hidden=!mode;
 if(!mode){list.replaceChildren();return}
 const choose=(b,on)=>{
  b.disabled=locked;b.classList.toggle('chosen',on);b.setAttribute('aria-pressed',String(on))
 };
 $('#photoSides19').hidden=!(u.spread&&focusSide==null&&pages.every((p,k)=>p&&!filter21(u,k).form));
 for(const [i,id] of ['Left','Right'].entries()){
  const b=$('#photo'+id+'19'),n=report?.pages[i]?.count||0;
  b.textContent=(i?'Правая':'Левая')+' · '+n;
  b.title='Настроить '+(i?'правую':'левую')+' страницу';choose(b,i===j)
 }
 const status=$('#photoStatus19'),plates=(report?.plates||[]).filter(p=>p.side===j);
 $('#photoFit19').hidden=!page?.key;list.hidden=plates.length<2||!page?.key;
 $('#photoLabel19').textContent=u.spread&&$('#photoSides19').hidden?'Фото '+(j?'справа':'слева'):'Главное фото';
 $('#photoAdd19').disabled=locked;
 $('#photoAdd19').hidden=!!page?.reason&&!page.canAdd;
 status.classList.toggle('small19',!!page?.reason||!!page?.pt&&page.pt<8);
 if(!page?.key){
  list.replaceChildren();
  status.textContent=page?.reason||'На странице нет отдельного фото. Добавь снимок.';
  return
 }
 if(plates.length>1){
  const urls=plates.map(p=>photoThumb19(p.source));
  const stale=plates.length!==list.children.length||plates.some((p,i)=>list.children[i].dataset.key!==p.key||
    list.children[i].firstChild.getAttribute('src')!==urls[i]);
  if(stale){
   list.replaceChildren();
   plates.forEach((p,i)=>{
    const b=document.createElement('button'),im=document.createElement('img');
    b.type='button';b.dataset.key=p.key;b.title='Фото '+(i+1);b.setAttribute('aria-label',b.title);
    im.alt='';im.src=urls[i];b.appendChild(im);
    b.onclick=()=>adjustPhoto19({key:p.key,pan:50},j);
    list.appendChild(b)
   })
  }
  for(const b of list.children)choose(b,b.dataset.key===page.key)
 }
 $('#photoForms19').classList.toggle('montage19',mode.montage);
 for(const b of $$('[data-form19]'))choose(b,+b.dataset.form19===page.form);
 $('#photoFlip19').disabled=locked;
 $('#photoFormName19').textContent=photoForms19[page.form];
 choose($('#photoMontage19'),mode.montage);
 choose($('#photoWhole19'),mode.contain);choose($('#photoFill19'),!mode.contain&&!mode.montage);
 const pan=$('#photoPosition19');pan.value=mode.pan;pan.disabled=locked;
 $('#photoPan19').hidden=mode.contain||page.paired||page.fixed;
 $('#photoPan19 span').textContent=page.panX?'Кадр по X':'Кадр по Y';rangeFill(pan);
 status.textContent=!page.lines?'Без основного текста':(page.scale<.9999?'Текст подогнан':'Текст помещается')+
  ' · '+readingPt(page.pt)+(page.pt<8?' · Мелкий кегль для печати':'');
 if(page.paired)status.textContent+=' · Два кадра'
}
