// The same colour control edits text backings and free-standing rectangles.
// Only a completed colour goes into the document. A drag is one undo step.
function platePicker12(id,hexId,color){
 const palette=[['#ffffff','Белый'],['#000000','Чёрный'],['#ff0000','Красный'],['#ffdb39','Жёлтый'],
  ['#a6f542','Лаймовый'],['#4edbea','Бирюзовый'],['#6347ed','Фиолетовый'],['#ff80bf','Розовый']];
 const value=inkHex(color)||'#ffffff';
 return '<div class="platePicker12"><label for="'+id+'">Фон плашки</label>'+
  '<div class="plateInput12"><input type="color" id="'+id+'" value="'+value+'" title="Выбрать свой цвет плашки">'+
  '<label><span>HEX</span><input type="text" id="'+hexId+'" aria-label="Фон плашки в HEX" value="'+value.toUpperCase()+'" autocomplete="off" spellcheck="false"></label></div>'+
  '<div class="plateChips12" role="group" aria-label="Готовые цвета плашки">'+palette.map(([hex,label])=>
   '<button type="button" data-plate-color="'+hex+'" aria-label="'+label+'" title="'+label+' · '+hex.toUpperCase()+'" style="background-color:'+hex+'"></button>').join('')+'</div></div>'
}
function bindPlatePicker12(id,hexId,change,end){
 const picker=$('#'+id),hex=$('#'+hexId),buttons=picker.closest('.platePicker12').querySelectorAll('[data-plate-color]');
 let value=picker.value,start=value,typed=false;
 function show(next,editing=false){
  value=next;picker.value=next;
  if(!editing)hex.value=next.toUpperCase();
  for(const button of buttons)button.setAttribute('aria-pressed',String(next===button.dataset.plateColor))
 }
 function apply(next,source){
  if(!next)return;
  show(next,source===hex);change(next,source)
 }
 for(const b of buttons)b.onclick=()=>{apply(b.dataset.plateColor,null);end()};
 picker.oninput=()=>apply(picker.value,picker);
 picker.onchange=()=>{if(value!==picker.value)apply(picker.value,picker);end()};
 picker.onblur=end;
 hex.onfocus=()=>{start=value;hex.select()};
 hex.oninput=()=>{typed=true;if(/^#?[\da-f]{6}$/i.test(hex.value.trim()))apply(paperHex(hex.value),hex)};
 hex.onchange=hex.onblur=()=>{
  const next=paperHex(hex.value);
  if(next&&(next!==value||typed&&hex.value.replace('#','').trim().length===3))apply(next,hex);
  typed=false;show(value);end()
 };
 hex.onkeydown=e=>{
  if(e.key==='Escape'||e.key==='Enter'){
   e.preventDefault();e.stopPropagation();
   if(e.key==='Escape'){if(start!==value)apply(start,hex);show(start)}
   hex.blur()
  }
 };
 show(value);
 return show
}
function choosePlateWord12(word,band){
 if(band&&$('#plateFields20')){
  const wrap=$('#plateFields20');
  wrap.open=true;wrap.scrollIntoView?.({block:'nearest'})
 }
 const menu=$('#bandWord12');
 if(word==null||!menu||menu.hidden||!menu.querySelector('option[value="'+word+'"]'))return;
 menu.value=word;menu.onchange()
}
