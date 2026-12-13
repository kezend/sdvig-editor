// A command, never a font family. ':' cannot occur in an imported family.
const fontUploadAction=':upload-font:';
function bulkFontChoices(){
 const local=new Set(customFamilies());
 return [[fontUploadAction,'＋ Загрузить свой шрифт…'],['','Оставить'],
  ...[...local,...families.filter(f=>!local.has(f))].map(f=>[f,f])]
}

// Loading a file makes it available in this offline editor. References to it
// are committed with the surrounding dialog, in the same undo step as size.
function fontPickerMarkup(id,title='Загрузить шрифт'){
 return '<div class="fontImport"><button type="button" class="soft" id="'+id+'" title="Выбрать файл или перетащить сюда TTF или OTF">'+icon('open',15)+'<span>'+title+'</span><small>TTF · OTF</small></button>'+
  '<input id="'+id+'File" aria-label="'+escapeText(title)+'" type="file" accept=".ttf,.otf,font/ttf,font/otf" multiple hidden>'+
  '<p id="'+id+'Status" role="status" aria-live="polite" hidden></p></div>'
}
function bindFontPicker(id,role,onLoad,busy=()=>{}){
 const button=$('#'+id),input=$('#'+id+'File'),message=$('#'+id+'Status');
 const say=(txt,warning)=>{
  message.textContent=txt;message.hidden=!txt;message.classList.toggle('warning',!!warning)
 };
 const active=()=>button.isConnected&&modal.open;
 function pick(){
  if(button.disabled||!active())return;
  input.value='';
  // Keep this synchronous. Some browsers consume activation in their native
  // select menu. In that case reveal an actual file field for a direct click.
  try{
   if(typeof input.showPicker==='function')input.showPicker();
   else if(globalThis.navigator?.userActivation?.isActive===false)throw Error();
   else input.click()
  }catch{
   input.hidden=false;
   say('Выбери файл здесь или перетащи его на поле шрифта.');
   input.scrollIntoView({block:'nearest'});input.focus()
  }
 }
 async function read(list){
  const files=Array.from(list||[]);
  if(!files.length||button.disabled||!active())return;
  const target=role(),loaded=[],notes=[];
  button.disabled=input.disabled=true;input.hidden=true;busy(true);
  try{
   for(const [i,file] of files.entries()){
    if(!active())return;
    say('Загружаю шрифты · '+(i+1)+' / '+files.length);
    try{
     const face=await importCustomFont(file);
     loaded.push(face);
     if(!face.hasCyrillic)notes.push(face.family+' содержит не все русские буквы.');
     if(face.variable)notes.push('Для '+face.family+' оси доступны через «Книга → Типографика».')
    }catch(err){notes.push(file.name+' — '+err.message)}
   }
   if(!active())return;
   const face=loaded[0];
   if(face){
    onLoad(face,target);
    const who=target==='head'?'Заголовки':'Основной текст';
    const label=who+' · '+face.family+(loaded.length>1?' · Загружено '+loaded.length:'');
    say([label,...new Set(notes)].join(' '),notes.length>0)
   }else say(notes.join(' '),true)
  }finally{
   button.disabled=input.disabled=false;input.value='';
   if(active())busy(false)
  }
 }
 function dropOn(el){
  el.addEventListener('dragover',e=>{
   e.preventDefault();e.stopPropagation();
   if(e.dataTransfer)e.dataTransfer.dropEffect=button.disabled?'none':'copy';
   if(!button.disabled)el.classList.add('fontDrop')
  });
  el.addEventListener('dragleave',e=>{
   if(!el.contains(e.relatedTarget))el.classList.remove('fontDrop')
  });
  el.addEventListener('drop',e=>{
   e.preventDefault();e.stopPropagation();el.classList.remove('fontDrop');
   read(e.dataTransfer?.files)
  })
 }
 button.onclick=pick;
 input.onchange=e=>read(e.target.files);
 dropOn(button.closest('.fontImport'));
 return {pick,dropOn,clear:()=>{input.hidden=true;say('')}}
}
function fontWeightName(face){
 const names=['','Thin','ExtraLight','Light','Regular','Medium','SemiBold','Bold','ExtraBold','Black'];
 const label=face.styleLabel||names[face.weight/100];
 return face.weight+(label?' · '+label:'')
}
