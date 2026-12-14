function paragraphWarning14(scene,o){
 if(!scene)return '';
 const key=proKey({uid:o.liveId});
 const runs=scene.items.filter(q=>q.type==='text'&&proKey(q)===key&&(q.pointSized13||q.shifted15||q.spaced17));
 if(!runs.length)return '';
 for(const q of runs){
  const b=liveBox(q,scene.w/scene.h),[x,y,w,h]=q.clip||[0,0,1,1];
  if(b.x<x-.0001||b.x+b.w>x+w+.0001||b.y<y-.0001||b.y+b.h>y+h+.0001)return 'Часть текста выходит за границу'
 }
 return issueOverlap11(scene).some(v=>v.code==='textOverlap'&&v.extra.split('|').includes(key))?'Проверь наложение строк':''
}
function inspectStyle14(u,o,spec,edit){
 const q={uid:o.liveId,role:o.liveRole},rule=proRule11(u,q);
 const scene=liveScene(u,buffer),row=scene?.items.find(a=>a.uid===o.liveId&&a.type==='text');
 if(row){
  spec.size=row.px*scene.h;
  const shown={font:row.font,weight:row.weight,color:inkHex(row.color),leading:row.printLeading,tracking:row.tracking,align:row.align};
  for(const [key,v] of Object.entries(shown))if(v!=null&&v!==''&&edit?.[key]==null)spec[key]=v
 }
 spec.leading=displayedLeading17(scene,o.liveId,spec.leading);
 if(!rule?.direct14)return;
 const s=rule.style;
 Object.assign(spec,{font:s.font||spec.font,weight:s.weight||spec.weight,color:s.ink||spec.color,
  tracking:s.track,align:s.align||spec.align});
 return rule
}
function editStyle14(u,rule,changes){
 const {font,weight,color,leading,tracking,align,size}=changes;
 if([font,weight,color,leading,tracking,align,size].every(v=>v==null))return false;
 const s=rule.style;
 rule.style=proStyle({...s,font:font??s.font,weight:weight??s.weight,ink:color??s.ink,
  leading:leading??s.leading,track:tracking??s.track,align:align??s.align,pt:size??s.pt});
 if(size!=null){rule.leadOrder17??=rule.direct14;rule.direct14=nextPointOrder13(u)}
 return true
}
function currentTextStyle14(o){
 const r=o.rows12?.[0]||o;
 const pick=(a,b)=>$(a)?.value||$(b)?.value;
 const font=pick('#ipFont11','#font');
 const align=pick('#ipAlign11','#align');
 return proStyle({font:font==='sans'?'Onest':font,
  weight:+$('#ipWeight11')?.value||r.weight14||(r.bold?700:400),
  pt:+pick('#ip11_size','#linePt13'),leading:+pick('#ip11_leading','#o-leading'),
  track:+pick('#ip11_tracking','#o-tracking'),ink:pick('#ipColor11','#objColor'),
  align:align==='keep'?r.align||'left':align})
}
// Free text and manually joined rows are ordinary movable objects. Materialise
// the values on them so ungrouping retains their appearance and individual IDs.
function applyFreeStyle14(u,o,s){
 persistRows12();
 const rows=o.rows12||[o],H=baseSize(u).h,order=nextPointOrder13(u);
 for(const [i,r] of rows.entries()){
  textMode(r);
  const id=rowUid12(r)||(r.lockId='manual@'+Date.now()+'-'+objects().indexOf(r));
  if(s.pt){r.fit=false;r.size=s.pt/H;setTypePoint13(u,id,s.pt,order)}
  if(s.font)r.font=s.font;
  if(s.weight){r.weight14=s.weight;r.bold=s.weight>=600}
  if(s.leading){
   r.leading=s.leading/100;
   if(!i&&(o.joined12||r.text?.includes('\n')))setTypeLead17(u,o.joined12||id,s.leading)
  }
  if(s.ink){r.color=s.ink;r.customInk=true}
  if(s.align)r.align=s.align;
  r.tracking=s.track/100;
  fitLoose12(r);
  if(i&&s.leading)r.y=rows[i-1].y+rows[i-1].size*r.leading
 }
 if(o.rows12){
  const w=Math.max(...rows.map(r=>r.w));
  if(s.align)for(const r of rows)r.x=o.x+(w-r.w)*(s.align==='right'?1:s.align==='center'?.5:0);
  Object.assign(o,blockEnvelope(rows))
 }
}
function textStyles14(o,root){
 if(!o||lockedObject(o))return;
 const u=current(),shelf=publication.typeShelf,options=shelf.filter(t=>t.mode==='para');
 const rule=o.para11&&proRule11(u,{uid:o.liveId,role:o.liveRole});
 const panel=document.createElement('section');
 panel.className='styles14';
 panel.setAttribute('aria-label','Стили текста');
 panel.innerHTML='<div class="row"><strong>Стили текста</strong><button type="button" class="link" id="styleNew14">'+icon('plus',14)+'Создать стиль</button></div>'+
  '<div id="styleForm14" hidden><input id="styleName14" type="text" autocomplete="off" maxlength="72" aria-label="Название стиля" placeholder="Название стиля">'+
  '<button type="button" id="styleSave14" class="accent">Сохранить</button><button id="styleCancel14" type="button" aria-label="Отмена" class="link">×</button>'+
  '<small id="styleError14" role="alert"></small></div>'+
  (options.length?'<div class="stylesList14"></div>':'');
 root.insertBefore(panel,root.querySelector('.textPanel12')||root.firstChild);
 const form=$('#styleForm14'),name=$('#styleName14'),issue=$('#styleError14'),create=$('#styleNew14');
 function apply(master,isNew=false){
  if(current()!==u||selection!==o||lockedObject(o))return;
  record();
  if(isNew)shelf.push(master);
  if(o.para11){
   setTypeLead17(u,o.liveId,null);
   const style=clone(master.style);
   const target={role:'keys',keys:[proKey({uid:o.liveId})],word:'',styleId:master.id,style};
   if(simpleStyle14(style))
    target.direct14=nextPointOrder13(u);
   proSet(u,target)
  }else applyFreeStyle14(u,o,master.style);
  markEdit11(o);delete buffer.frozen;focusHash=focusSignature(st());
  renderProps();requestPaint();
  $('#properties').scrollTop=0;
  notify((isNew?'Сохранён стиль «':'Применён стиль «')+master.name+'»')
 }
 const list=panel.querySelector('.stylesList14');
 for(const t of options){
  const b=document.createElement('button'),s=t.style;
  b.type='button';b.dataset.textStyle=t.id;
  b.setAttribute('aria-label','Применить стиль «'+t.name+'»');
  b.setAttribute('aria-pressed',String(t.id===rule?.styleId));
  const desc=[s.font,s.pt?s.pt+' пт':'',s.leading?s.leading+'%':''].filter(Boolean).join(' · ')||'Как в макете';
  b.title='Применить «'+t.name+'» · '+desc;
  b.innerHTML='<span aria-hidden="true">Аа</span><div><b>'+escapeText(t.name)+'</b><small>'+escapeText(desc)+'</small></div>'+
   (t.id===rule?.styleId?'<i aria-hidden="true">✓</i>':'');
  const sample=b.firstElementChild;
  if(s.font)sample.style.fontFamily=s.font;
  if(s.weight)sample.style.fontWeight=s.weight;
  b.onclick=()=>apply(t);list.appendChild(b);
  if(t.id===rule?.styleId)list.scrollTop=Math.max(0,b.offsetTop-list.offsetTop)
 }
 const cancel=()=>{form.hidden=true;create.setAttribute('aria-expanded','false');create.focus()};
 create.setAttribute('aria-expanded','false');create.setAttribute('aria-controls','styleForm14');
 create.onclick=()=>{
  if(!form.hidden){cancel();return}
  const s=currentTextStyle14(o);
  const base=(o.liveRole==='head'?'Заголовок':'Текст')+' '+s.pt+' / '+s.leading;
  let next=base,i=2;
  while(options.some(t=>t.name===next))next=base+' · '+i++;
  issue.textContent='';name.value=next;form.hidden=false;create.setAttribute('aria-expanded','true');
  name.focus();name.select?.()
 };
 function save(){
  const title=name.value.trim().slice(0,72),style=currentTextStyle14(o);
  const error=msg=>{issue.textContent=msg;name.focus()};
  if(!title)return error('Введи название стиля');
  if(shelf.length>=96)return error('В проекте уже 96 стилей');
  if(options.some(t=>t.name.trim().toLowerCase()===title.toLowerCase()))return error('Такое имя уже занято. Выбери другое.');
  if(!style.pt||!style.leading)return error('Укажи кегль и интерлиньяж');
  apply({id:newStyleId11(),name:title,mode:'para',style},true)
 }
 name.oninput=()=>issue.textContent='';
 name.onkeydown=e=>{
  e.stopPropagation();
  if(e.isComposing)return;
  if(e.key==='Enter'){e.preventDefault();save()}
  if(e.key==='Escape'){e.preventDefault();cancel()}
 };
 $('#styleSave14').onclick=save;
 $('#styleCancel14').onclick=cancel
}
