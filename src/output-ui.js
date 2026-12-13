// Compress a single original or a local file without touching the active book.
// Each dialog owns its own result. Closing it invalidates pending work.
click('#squeeze',()=>{
 const size=n=>{
  const scale=n<1000?0:n<1000000?1:n<1e9?2:3;
  return (n/1000**scale).toLocaleString('ru-RU',{maximumFractionDigits:scale?2:0})+' '+['Б','КБ','МБ','ГБ'][scale]
 };
 const originals=docs.map((d,i)=>[String(i),d.name]);
 const initial=String(current()?.part.d??0);
 showDialog('Сжать PDF',
  '<section id="compactBox" class="form">'+
  '<div id="compactTabs" role="group" aria-label="Режим сжатия">'+
  '<button type="button" data-pack="lossless" aria-pressed="true">Без потерь</button>'+
  '<button type="button" data-pack="paper" aria-pressed="false">Фактура</button>'+
  '<button type="button" data-pack="screen" aria-pressed="false">Для экрана</button></div>'+
  '<p id="compactModeInfo"></p>'+
  '<div id="compactPhoto" hidden><label for="compactQuality">Качество JPEG <output id="compactQualityText">87%</output></label>'+
  '<input id="compactQuality" type="range" min="52" max="98" value="87" step="1">'+
  '<label for="compactEdge">Длинная сторона</label>'+
  '<select id="compactEdge"><option value="1440">1 440 px</option><option value="2048" selected>2 048 px</option><option value="3000">3 000 px</option><option value="4096">4 096 px</option></select></div>'+
  '<div id="compactPick"><label for="compactSource">Исходный файл</label>'+
  '<select id="compactSource">'+opts(originals,initial)+'</select>'+
  '<input id="compactFile" type="file" accept=".pdf,application/pdf" hidden>'+
  '<button type="button" id="compactBrowse" class="soft">'+icon('open',16)+'Выбрать другой PDF</button></div>'+
  '<div id="compactStats"><div><span>До</span><b id="compactBefore">—</b></div>'+icon('right',17)+
  '<div><span>После</span><b id="compactAfter">—</b></div></div>'+
  '<progress hidden id="compactProgress" aria-label="Ход сжатия" max="100" value="0"></progress>'+
  '<p hidden id="compactInfo" role="status" aria-live="polite"></p>'+
  '<button id="compactRun" class="accent" type="button">Сжать без потерь</button>'+
  '<button id="compactCancel" hidden class="soft" type="button">Отменить</button>'+
  '<button id="compactSave" hidden class="accent" type="button">'+icon('down',17)+'Скачать PDF</button>'+
  '<p id="compactHint">Файл обрабатывается на устройстве. Для вёрстки с правками открой <button type="button" id="compactExport">«Экспорт»</button>.</p>'+
  '</section>');
 const root=$('#compactBox'),source=$('#compactSource'),browse=$('#compactBrowse'),picker=$('#compactFile');
 const before=$('#compactBefore'),after=$('#compactAfter'),info=$('#compactInfo'),bar=$('#compactProgress');
 const run=$('#compactRun'),stop=$('#compactCancel'),save=$('#compactSave'),edited=$('#compactExport');
 let file=null,output=null,token=0,busy=false,mode='lossless';
 const tabs=[...root.querySelectorAll('[data-pack]')],tune=$('#compactPhoto'),quality=$('#compactQuality'),edge=$('#compactEdge');
 const notes={
  lossless:'Сохраняет все пиксели, цвета и текст. Если в книге много зерна, размер может измениться совсем немного.',
  paper:'Сжимает с потерями светлые фоновые слои «Сдвига» на весь лист. Зерно станет мягче. Встроенные подписи и иллюстрации внутри таких слоёв тоже изменятся.',
  screen:'Сжимает подходящие растры в JPEG с потерями. Текст и вектор остаются в PDF. Для просмотра и отправки, не для печати.'
 };
 function setMode(next){
  if(busy)return;
  mode=next;
  for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.pack===mode));
  $('#compactModeInfo').textContent=notes[mode];tune.hidden=mode==='lossless';
  run.textContent=mode==='paper'?'Сжать фактуру':mode==='screen'?'Сделать экранную копию':'Сжать без потерь';
  reset()
 }
 for(const tab of tabs)tab.onclick=()=>setMode(tab.dataset.pack);
 quality.oninput=()=>{$('#compactQualityText').textContent=quality.value+'%';reset()};
 edge.onchange=()=>reset();
 const local=()=>source.value==='file';
 const selected=()=>local()?file:source.value?docs[Number(source.value)]:null;
 function status(message=''){
  info.textContent=message;info.hidden=!message
 }
 function setBusy(value){
  busy=value;
  const available=!!selected();
  source.disabled=value||!available;
  browse.disabled=edited.disabled=quality.disabled=edge.disabled=value;
  for(const tab of tabs)tab.disabled=value;
  root.setAttribute('aria-busy',String(value));
  stop.hidden=bar.hidden=!value;
  run.hidden=value||!!output;run.disabled=!available;
  save.hidden=value||!output
 }
 function reset(message=''){
  token++;output=null;
  const original=selected();
  before.textContent=original?size(local()?original.size:original.bytes.byteLength):'—';
  after.textContent='—';bar.value=0;
  status(message);setBusy(false)
 }
 function choose(f){
  if(!f||busy)return;
  if(!/\.pdf$/i.test(f.name)&&f.type!=='application/pdf'){reset('Выбери файл в формате PDF.');return}
  file=f;source.innerHTML=opts([...originals,['file',file.name+' · с устройства']],'file');
  reset()
 }
 source.onchange=()=>reset();
 browse.onclick=()=>{picker.value='';picker.click()};
 picker.onchange=()=>choose(picker.files?.[0]);
 root.ondragover=e=>e.preventDefault();
 root.ondrop=e=>{e.preventDefault();e.stopPropagation();choose(e.dataTransfer?.files?.[0])};
 stop.onclick=()=>reset('Сжатие отменено.');
 edited.onclick=()=>{modal.close();$('#export').click()};
 modal.addEventListener('close',function onClose(){
  if(modal.open&&root.isConnected)return;
  modal.removeEventListener('close',onClose);
  token++;output=null;file=null;save.onclick=null
 });
 run.onclick=async()=>{
  const original=selected();
  if(!original||busy)return;
  const id=++token;
  const active=()=>token===id&&modal.open&&root.isConnected;
  setBusy(true);status('Проверяем PDF…');
  try{
   await new Promise(resolve=>setTimeout(resolve,0));
   if(!active())return;
   const data=local()?new Uint8Array(await original.arrayBuffer()):original.bytes;
   if(!active())return;
   const result=await compactPDF(data,(n,total)=>{
    if(!active())throw Error('cancelled');
    bar.value=Math.round(n*100/total);
    if(n>0)status('Сжимаем PDF · '+bar.value+'%')
   },{mode,quality:+quality.value,edge:+edge.value});
   if(!active())return;
   if(!result.changed){
    const notes={
     signed:'Подписанный PDF оставлен без изменений, чтобы сохранить подпись.',
     encrypted:'Для сжатия нужен PDF без пароля и шифрования.',
     unsafe:'Не удалось безопасно перепаковать этот PDF. Исходник сохранён.',
     optimal:mode==='lossless'?'Без потерь уменьшить файл не удалось. Для просмотра попробуй «Для экрана».':'С этими настройками файл не уменьшается. Можно снизить качество или выбрать другой режим.'
    };
    status(notes[result.reason]||notes.unsafe);
    after.textContent=before.textContent;
    return
   }
   output=result.bytes;after.textContent=size(result.size);
   const percent=(100*result.saved/result.originalSize).toLocaleString('ru-RU',{maximumFractionDigits:2});
   let summary='Экономия '+size(result.saved)+' · '+(percent==='0'?'< 0,01':percent)+'%';
   if(result.converted)summary+=' · JPEG с потерями, слоёв — '+result.converted;
   else if(mode!=='lossless')summary+='. Подходящих для JPEG слоёв не найдено. Выполнено сжатие без потерь.';
   else if(result.saved/result.originalSize<.05)summary+='. Для меньшего файла попробуй «Для экрана».';
   status(summary);
   save.onclick=()=>{
    if(!output||!active())return;
    const name=original.name.replace(/\.pdf$/i,'')+(mode==='lossless'?'-compact.pdf':mode==='screen'?'-screen.pdf':'-paper.pdf');
    download(new Blob([output],{type:'application/pdf'}),name)
   }
  }catch(error){
   if(active())status('Не получилось прочитать PDF. Попробуй другой файл.')
  }finally{
   if(active())setBusy(false)
  }
 };
 setMode('lossless')
});
