function openIdml(requested){
 if(!units.length)return;
 const modes=[['all','Вся книга'],['current',current().spread?'Текущий разворот':'Текущий лист'],
  ...(pickedCount()?[['selected','Выбранные страницы · '+pickedCount()]]:[]),
  ...(sideTarget()?[['side',focusSide?'Правая полоса':'Левая полоса']]:[]),
  ...(units.some(changed)?[['edited','Только изменённые']]:[]),...(saved.length?[['saved','Сохранённые варианты']]:[])];
 const scope=modes.some(([key])=>requested===key)?requested:view==='saved'&&saved.length?'saved':view==='grid'&&pickedCount()?'selected':'all';
 showDialog('Перенос в InDesign','<div id="idmlPanel">'+
 '<div class="ixLead">'+icon('layers',26)+'<span><b>Sdvig.idml</b><small>ZIP с документом и папкой Links</small></span><strong id="ixSheets"></strong></div>'+
 '<fieldset id="ixOptions" class="form">'+select('ixScope','Диапазон',modes,scope)+
 select('ixLayout','Текстовые фреймы',[['p','Объединять строки в абзацы'],['l','Каждая строка отдельно']],'p')+
 '<p>Строки одного абзаца с одинаковым ритмом объединяются. Повороты, колонки и надписи остаются независимыми.</p>'+
 check('ixImages','Включить фотографии и растровую графику',true)+
 '<section id="ixImageOptions">'+select('ixDpi','Разрешение растровых эффектов',[['150','150 ppi'],['220','220 ppi'],['300','300 ppi']],'220')+
 check('ixProtect','Отключить цветовые фильтры на фото',false)+'</section>'+
 check('ixFonts','Вложить использованные встроенные шрифты',true)+
 '</fieldset><p>Распакуй ZIP целиком и открой .idml. Для недостающих связей укажи папку Links. Свои шрифты установи отдельно. Перед выпуском сверь переносы строк, маски и вылеты с PDF.</p>'+
 '<p id="ixStatus" role="status" aria-live="polite"></p><progress id="ixProgress" hidden></progress><div class="row">'+
 '<button id="ixClose" class="soft">Закрыть</button><button id="ixBuild" class="accent">Собрать ZIP</button></div></div>');
 modal.classList.add('idmlDialog');
 const panel=$('#idmlPanel'),build=$('#ixBuild'),info=$('#ixStatus'),bar=$('#ixProgress'),cfg=$('#ixOptions');
 const live=()=>modal.open&&panel.isConnected;
 const button=$('#ixClose');
 let ready,busy=false;
 for(const s of ['#ixImages','#ixFonts'])$(s).checked=true;
 const selected=()=>pressJobs($('#ixScope').value);
 function update(){
  ready=null;
  const count=selected().reduce((s,j)=>s+(j.u.spread&&j.side==null?2:1),0);
  $('#ixSheets').textContent='Полос · '+count;$('#ixImageOptions').hidden=!$('#ixImages').checked;
  build.disabled=!count;build.textContent='Собрать ZIP';info.textContent='';bar.hidden=true
 }
 for(const el of cfg.querySelectorAll('input,select'))el.onchange=update;
 button.onclick=()=>modal.close();
 build.onclick=async()=>{
  if(busy)return;
  if(ready){download(ready.blob,'Sdvig-InDesign.zip');return}
  busy=true;cfg.disabled=build.disabled=true;bar.hidden=false;bar.value=0;
  const images=$('#ixImages').checked;
  const jobs=pressProtected(selected(),images&&$('#ixProtect').checked);
  const settings={photos:images,dpi:+$('#ixDpi').value,paragraphs:$('#ixLayout').value==='p',fonts:$('#ixFonts').checked};
  button.textContent='Отменить';bar.max=jobs.length;
  try{
   const result=await exportIdml(jobs,settings,async(n,total)=>{
    if(!live())throw Error('Экспорт остановлен.');
    bar.value=n;info.textContent=n<total?'Собираю макет '+(n+1)+' из '+total:'Упаковываю IDML и связи…';
    await nextFrame()
   });
   if(!live())return;
   const {stats:s,notes}=result;
   ready=result;bar.hidden=true;
   info.textContent='Текстовых фреймов · '+s.frames+'   /   Изображений · '+s.images+(notes.length?'. Замечаний в Readme.txt · '+notes.length:'');
   build.textContent='Скачать ZIP · '+(result.blob.size/1048576).toFixed(1)+' МБ'
  }catch(e){
   if(live()){info.textContent=String(e.message||e).slice(0,320);bar.hidden=true}
  }finally{
   if(live()){button.textContent='Закрыть';cfg.disabled=build.disabled=busy=false}
  }
 };
 update()
}
