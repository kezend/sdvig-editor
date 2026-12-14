// Every addition occupies one slot. Existing pairs stay together, even after
// a single-page insert. The publication index counts the actual paper faces.
function insertFormat18(base,pair,after){
 const {w,h}=dimensions(base),split=base.s.size ? .5 : gutter(base);
 const widths=base.spread?[w*split,w*(1-split)]:[w,w];
 return {widths:pair?widths:[widths[after?1:0]],h}
}
function newCanvas18(base,format,color){
 const pages=format.widths.map(w=>{
  // Retain the document reference for project compatibility. The unique
  // part.special key prevents raw() from ever reading that PDF sheet.
  const {part,s}=pubSpecial('blank',base,0,{w,h:format.h});
  return makeUnit(part,false,s)
 });
 const u=pages.length===2?joinUnits(...pages):pages[0];
 if(color!=='#ffffff')setPageColor(u,null,color);
 return u
}
function openInsert18(){
 if(opening||!units.length)return;
 const book=pubRefreshIndex(),anchors=units.slice();
 const controls=anchors.map((u,i)=>[i,leafLabel(i)+(i===index?' · сейчас':'')]);
 const choice=(kind,title,desc)=>'<button type="button" data-insert18="'+kind+'" aria-pressed="'+(kind==='page')+'"><i aria-hidden="true"></i><span>'+title+'<small>'+desc+'</small></span></button>';
 let pair=false;
 form('Добавить в книгу',
  '<div class="kinds18" role="group" aria-label="Тип вставки">'+choice('page','Страница','+1 страница')+choice('pair','Разворот','+2 страницы')+'</div>'+
  '<div class="place18">'+select('where18','Вставить',[['after','После'],['before','Перед']],'after')+
  select('anchor18','Страницы',controls,index)+
  field('count18','Сколько','<input type="number" value="1" required min="1" max="32" step="1" id="count18">')+
  field('color18','Фон','<input type="color" value="#ffffff" id="color18">')+'</div>'+
  '<div id="strip18" aria-live="polite" aria-atomic="true"></div>'+
  '<p id="hint18"></p><div class="actions18"><button type="button" class="soft" id="pdf18">'+icon('open',16)+'Добавить PDF</button></div>',
  'Создать',async()=>{
   const {u,at,count,format,color}=selection18();
   if(anchors.length!==units.length||anchors.some((v,i)=>v!==units[i]))throw Error('Порядок изменился. Открой создание страницы ещё раз.');
   const insert=Array.from({length:count},()=>newCanvas18(u,format,color));
   const next=anchors.slice();next.splice(at,0,...insert);
   await pubCommit(pair?'Новый разворот':'Новая страница',()=>{
    pubReorder(next,insert[0]);filterWork11='all';modifiedOnly=false;reveal11(at)
   });
   if(current()===insert[0]&&view==='edit'&&buffer&&!modal.open){
    activateObjects(true);
    notify((count===1?(pair?'Разворот ':'Страница ')+leafLabel(index):'Добавлено · '+count)+' · Добавь текст или фото')
   }
  });
 modal.classList.add('insert18');
 const submit=$('#modal form button[type=submit]');submit.id='create18';$('.actions18').append(submit);
 click('#pdf18',()=>{modal.close();openPicker(true)});
 function selection18(){
  const target=+$('#anchor18').value,u=anchors[target],after=$('#where18').value==='after';
  return {u,at:target+Number(after),count:clamp(Math.round(+$('#count18').value)||1,1,32),
   format:insertFormat18(u,pair,after),color:$('#color18').value}
 }
 function draw(){
  const {at,count,format,color}=selection18(),added=format.widths.length*count;
  const start=at===anchors.length?book.faces.length+1:book.byObject.get(anchors[at]).idx;
  const range=(n,len)=>num(n)+(len>1?'–'+num(n+len-1):'');
  const preview=$('#strip18');preview.replaceChildren();
  function tile(i,number,newSheet=false){
   const u=anchors[i],cell=document.createElement('div');
   cell.className='tile18';preview.append(cell);
   if(!newSheet&&!u){cell.setAttribute('aria-hidden','true');return}
   const size=newSheet?{w:format.widths.reduce((a,b)=>a+b,0),h:format.h}:dimensions(u);
   const ratio=clamp(size.w/size.h,.32,2.8);
   const sheet=document.createElement('div');sheet.className='paper18';
   sheet.style.width=Math.min(94,65*ratio)+'px';sheet.style.aspectRatio=String(ratio);
   const label=document.createElement('span');label.textContent=number;
   if(newSheet){
    cell.classList.add('inserted18');sheet.style.backgroundColor=color;
    const plus=document.createElement('b');plus.textContent=count===1?'+':'×'+count;sheet.append(plus)
   }else{
    const from=view==='grid'?$('#wall img[data-pos="'+i+'"]'):$('#mini-'+i);
    if(from?.getAttribute('src')){const img=document.createElement('img');img.alt='';img.src=from.src;sheet.append(img)}
    else sheet.classList.add('skeleton18')
   }
   if(newSheet?pair:u.spread)sheet.classList.add('fold18');
   cell.append(sheet,label)
  }
  tile(at-1,at?leafLabel(at-1):'');
  tile(-1,range(start,added),true);
  tile(at,range(start+added,anchors[at]?.spread?2:1));
  const mm18=n=>String(+mm(n).toFixed(1)).replace('.',',');
  const size=mm18(format.widths.reduce((a,b)=>a+b,0))+' × '+mm18(format.h)+' мм';
  $('#hint18').textContent=size+' · Всего '+(book.faces.length+added)+' стр. Пары останутся целыми.';
  submit.textContent=count>1?'Создать · '+count:pair?'Создать разворот':'Создать страницу'
 }
 for(const b of $$('[data-insert18]'))b.onclick=()=>{
  pair=b.dataset.insert18==='pair';
  for(const item of $$('[data-insert18]'))item.setAttribute('aria-pressed',String(item===b));
  draw()
 };
 for(const id of ['where18','anchor18','count18','color18'])$('#'+id).oninput=draw;
 draw()
}
