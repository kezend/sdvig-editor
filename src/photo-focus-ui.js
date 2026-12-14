// Keep the choice of photograph in the project. Decoded pixels and
// measurements only live in the current preview buffer.
let photoDrag19=null,photoFileUnit19=null;
function setPhoto19(next,save=true){
 const u=current();
 if(!buffer||!u||isUnitLocked(u))return;
 if(save)record();
 if(next)u.photoFocus=photoSettings19(next);
 else delete u.photoFocus;
 delete buffer.photoReport19;
 if(objectMode)activateObjects(false);
 if(next&&focusSide!=null)wholeForTool();
 if(compare){compare=false;drawCompare()}
 requestPaint()
}
function startPhoto19(object){
 const u=current();
 if(!buffer||!u||isUnitLocked(u))return;
 const key=object?photoKey19(object):'';
 setPhoto19({end:focusSide===1,...u.photoFocus,key,pan:50});
 pane12('mix');$('#scroll12').scrollTop=0
}
function insertPhoto19(asset,im){
 const u=current();
 if(!u||u!==photoFileUnit19||!buffer||isUnitLocked(u)){
  notify('Макет изменился. Выбери фото ещё раз.');return
 }
 const ratio=(im.naturalWidth||im.width)/(im.naturalHeight||im.height)*buffer.input.canvas.height/buffer.input.canvas.width;
 const w=Math.min(.48,.54*ratio),h=w/ratio;
 const o=elementOf({type:'image',...objectRect(.5-w*.5,.5-h*.5,w,h)},false);
 record();
 o.asset=asset;o.lockId='manual@'+Date.now()+'-'+(u.objects?.length||0);
 (u.objects??=[]).push(o);
 setPhoto19({...u.photoFocus,key:o.lockId,pan:50},false)
}
$('#photoFocus').onclick=()=>current()?.photoFocus?setPhoto19(null):startPhoto19();
$('#photoAdd19').onclick=()=>{photoFileUnit19=current();imagePick('focus19')};
for(const [id,options] of [['First',{end:false}],['Last',{end:true}],['Whole',{contain:true}],['Fill',{contain:false}]]){
 $('#photo'+id+'19').onclick=()=>setPhoto19({...current().photoFocus,...options})
}
$('#photoPosition19').oninput=e=>{
 const u=current();
 if(!u?.photoFocus||isUnitLocked(u))return;
 if(photoDrag19!==u){record();photoDrag19=u}
 u.photoFocus.pan=+e.target.value;rangeFill(e.target);requestPaint()
};
$('#photoPosition19').onchange=$('#photoPosition19').onblur=()=>{photoDrag19=null};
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
 const u=current(),mode=u?.photoFocus,report=buffer?.photoReport19;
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
 const status=$('#photoStatus19'),plates=report?.plates||[];
 $('#photoFit19').hidden=!plates.length;list.hidden=plates.length<2;
 $('#photoLabel19').textContent=plates.length>1?'Главное фото · '+plates.length:'Главное фото';
 $('#photoAdd19').disabled=locked;
 $('#photoAdd19').hidden=!!report?.reason&&!report.canAdd;
 status.classList.toggle('small19',!!report?.reason||!!report?.pt&&report.pt<8);
 if(!plates.length){
  list.replaceChildren();
  status.textContent=report?.reason||'На странице нет отдельного снимка. Добавь фотографию.';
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
    b.onclick=()=>setPhoto19({...current().photoFocus,key:p.key,pan:50});
    list.appendChild(b)
   })
  }
  for(const b of list.children)choose(b,b.dataset.key===report.key)
 }
 const first=$('#photoFirst19'),last=$('#photoLast19');
 first.textContent=u.spread?'Фото слева':'Фото сверху';last.textContent=u.spread?'Фото справа':'Фото снизу';
 choose(first,!mode.end);choose(last,mode.end);choose($('#photoWhole19'),mode.contain);choose($('#photoFill19'),!mode.contain);
 const pan=$('#photoPosition19');pan.value=mode.pan;pan.disabled=locked;
 $('#photoPan19').hidden=mode.contain;
 $('#photoPan19 span').textContent=report.panX?'Кадр по X':'Кадр по Y';rangeFill(pan);
 status.textContent=!report.lines?'На макете только изображения':(report.scale<.9999?'Текст подогнан':'Текст помещается')+
  ' · '+readingPt(report.pt)+(report.pt<8?' · Мелкий кегль для печати':'')+
  (report.continued?'. Часть текста под фото.':'')
}
