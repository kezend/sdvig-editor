// The two toolbar menus reuse the commands and keyboard shortcuts already
// attached to the editor. This is UI state, never part of a saved spread.
let openDrop20=null;
function closeDrop20(restoreFocus=false){
 if(!openDrop20)return;
 const {panel,button}=openDrop20;
 panel.hidden=true;button.setAttribute('aria-expanded','false');
 openDrop20=null;
 if(restoreFocus)button.focus()
}
for(const button of $$('#meta .drop20>button')){
 const panel=$('#'+button.getAttribute('aria-controls'));
 button.onclick=()=>{
  const was=openDrop20?.button===button;
  closeDrop20();
  if(was)return;
  if(panel.id==='pageTools20')syncBookFit20();
  panel.hidden=false;button.setAttribute('aria-expanded','true');
  openDrop20={panel,button}
 };
 button.onkeydown=e=>{
  if(e.key!=='ArrowDown')return;
  e.preventDefault();e.stopPropagation();
  if(panel.hidden)button.click();
  panel.querySelector('button:not([disabled]):not([hidden]),select')?.focus()
 };
 panel.addEventListener('click',e=>{
  if(e.target.closest('button'))closeDrop20()
 });
 panel.onkeydown=e=>{
  if(e.target.tagName==='SELECT'||!['ArrowDown','ArrowUp'].includes(e.key))return;
  const items=[...panel.querySelectorAll('button:not([disabled]):not([hidden]),input:not([disabled]),select')];
  e.stopPropagation();e.preventDefault();
  items[(items.indexOf(e.target)+items.length+(e.key==='ArrowDown'?1:-1))%items.length]?.focus()
 }
}
function outsideDrop20(e){
 if(openDrop20&&!openDrop20.button.parentElement.contains(e.target))closeDrop20()
}
document.addEventListener('pointerdown',outsideDrop20,true);
document.addEventListener('focusin',outsideDrop20,true);
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&openDrop20&&!modal.open){
  e.preventDefault();e.stopImmediatePropagation();closeDrop20(true)
 }
},true);
for(const [id,title] of Object.entries({Desk:'Холст',Mount:'Монтажный стол',Copy:'Копировать композицию',
 Note:'Заметки',Near:'Соседние развороты',Read:'Листать книгу',Errors:'Проверка вёрстки'})){
 $('#tool'+id+'11 span').textContent=title
}
for(const b of $$('#editTools20 button'))b.setAttribute('aria-label',b.textContent.trim());
function syncEdge20(u){
 const input=$('#edgeFit20'),label=$('#edgeLabel20');
 if(!u||!input)return;
 if(!$('#pageTools20').hidden)syncBookFit20();
 const sides=uniformSides(u),n=sides.filter(j=>edgeFit20(u,j)).length;
 input.disabled=isUnitLocked(u);
 input.checked=n===sides.length;input.indeterminate=n>0&&!input.checked;
 input.setAttribute('aria-checked',input.indeterminate?'mixed':String(input.checked));
 const scope=!u.spread?'страницы':sides.length===2?'обеих страниц':sides[0]?'правой страницы':'левой страницы';
 const report=sides.map(j=>buffer?.edgeReport20?.[j]).filter(Boolean);
 const sum=k=>report.reduce((a,r)=>a+r[k],0);
 const warnings=[];
 if(sum('narrow'))warnings.push('Слишком широкие строки подогнаны по ширине');
 if(sum('scaled'))warnings.push('Высота набора уменьшена до высоты страницы');
 if(sum('locked'))warnings.push('За краем остался закреплённый текст');
 label.title=input.disabled?'Сначала сними защиту листа':(input.checked?'Вернуть положение текста':'Сдвинуть текст внутрь '+scope+' с учётом сгиба')+
  (n&&sum('count')?' · Исправлено строк — '+sum('count'):'')+
  (n&&warnings.length?' · '+warnings.join('. '):'');
 label.classList.toggle('warn20',!!(n&&(sum('locked')||sum('scaled'))))
}
function targetsEdge20(book){
 if(!book)return isUnitLocked(current())?[]:uniformSides(current()).map(j=>[current(),j]);
 return units.flatMap(u=>isUnitLocked(u)?[]:(u.spread?[[u,0],[u,1]]:[[u,0]]))
}
function syncBookFit20(){
 const all=$('#edgeAll20'),pages=targetsEdge20(true);
 all.disabled=!pages.length;
 all.checked=!!pages.length&&pages.every(([u,j])=>edgeFit20(u,j));
 all.indeterminate=!all.checked&&pages.some(([u,j])=>edgeFit20(u,j))
}
function toggleEdge20(book){
 if(!current()||!buffer||opening){syncEdge20(current());return}
 const pages=targetsEdge20(book);
 if(!pages.length)return;
 const on=pages.some(([u,j])=>!edgeFit20(u,j));
 record();
 let n=0;
 for(const [u,j] of pages){
  if(edgeFit20(u,j)===on)continue;
  setEdgeFit20(u,j,on);n++
 }
 delete buffer.frozen;
 if(book){
  syncBookFit20();renderList();
  notify((on?'Включена подгонка текста':'Возвращено исходное положение текста')+' · Страниц — '+n)
 }
 syncEdge20(current());requestPaint();
 if(!book&&on){
  const active=current();
  requestAnimationFrame(()=>{
   if(current()!==active||!buffer)return;
   const reports=pages.map(([,j])=>buffer.edgeReport20?.[j]).filter(Boolean);
   const count=reports.reduce((n,r)=>n+r.count,0);
   const text=count?'Подогнано строк — '+count:'Текст уже в пределах страницы';
   if(reports.some(r=>r.locked))notify('За краем остался закреплённый текст. Сними закрепление, чтобы его подвинуть.');
   else if(reports.length)notify(text);
   else notify('Подгонка включена для редактируемого текста')
  })
 }
 if(objectMode){
  targets=spreadTargets().filter(t=>t.w>0&&t.h>0).sort((a,b)=>Number(a.role==='accent')-Number(b.role==='accent')||a.w*a.h-b.w*b.h);
  if(selection?.para11)refreshParagraph11(selection);
  else if(selection?.scope15)refreshMove15(selection)
 }
}
click('#edgeFit20',()=>toggleEdge20(false));
click('#edgeAll20',()=>toggleEdge20(true));

// Keep the text, point size and leading in the first screen of the
// inspector. Remember disclosure state when changing the selected row.
const openFields20=new Set();
function foldFields20(key,title){
 const wrap=document.createElement('details');
 wrap.id=key;wrap.className='fields20';
 wrap.innerHTML='<summary>'+title+'<small></small>'+icon('chev',14)+'</summary>';
 wrap.open=openFields20.has(key);
 wrap.ontoggle=()=>{
  if(wrap.open)openFields20.add(key);else openFields20.delete(key)
 };
 return wrap
}
function foldPlate20(area){
 const wrap=foldFields20('plateFields20','Подложка');
 const row=area.querySelector('.bandRow12');
 for(let el=row;el;){
  const next=el.nextElementSibling;
  wrap.appendChild(el);el=next
 }
 area.appendChild(wrap);
 const hint=area.querySelector('.rowHint12');
 if(hint&&area.querySelector('button')){
  area.querySelector('button').title=hint.textContent;
  hint.hidden=true
 }
 return wrap.querySelector('summary small')
}
function orderParagraph20(root){
 const move=root.querySelector('.move15'),bands=root.querySelector('.textPanel12');
 const styles=root.querySelector('.styles14'),tools=root.querySelector('#ipLayout11');
 const box=$('#ipCopy11'),title=root.querySelector('.titleActions17');
 if(title)box.after(title);
 if(styles)root.insertBefore(styles,tools);
 if(bands)root.insertBefore(bands,tools);
 if(move){
  const wrap=foldFields20('moveFields20','Сдвиг текста');
  wrap.appendChild(move);root.insertBefore(wrap,tools)
 }
 const power=$('#localLevel');
 if(power)root.insertBefore(power,tools)
}
