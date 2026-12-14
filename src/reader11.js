// Side previews stay live while the centre is the normal editable sheet.
let near11=false,nearKey11='',nearRun11=0;
function toggleNeighbors11(){
 near11=!near11;nearKey11='';syncNeighbors11();requestAnimationFrame(fit)
}
function syncNeighbors11(){
 const box=$('#neighbors11'),button=$('#toolNear11');
 const show=near11&&view==='edit';
 button.classList.toggle('active',near11);button.setAttribute('aria-pressed',String(near11));
 box.hidden=!show;
 if(!show){nearKey11='';nearRun11++;return}
 const list=[index-1,index+1];
 const key=JSON.stringify([index,...list.map(i=>units[i]?miniKey(units[i],i):null)]);
 if(key===nearKey11)return;
 nearKey11=key;const run=++nearRun11;
 box.innerHTML='';
 for(const i of list){
  const prev=i<index;
  const b=document.createElement('button');b.className=prev?'prev11':'next11';
  b.title=prev?'Предыдущий макет':'Следующий макет';
  if(!units[i]){b.disabled=true;b.innerHTML='<span>'+(prev?'Начало':'Конец')+'</span>'}
  else{
   b.innerHTML='<img alt=""><span>'+icon(prev?'left':'right',14)+leafLabel(i)+'</span>';
   b.onclick=()=>goto11(i);
   preview11(i,640).then(url=>{if(run===nearRun11&&url)b.firstChild.src=url}).catch(()=>{b.title='Не удалось загрузить превью'})
  }
  box.appendChild(b)
 }
}
// Turn a physical leaf: its front is the outgoing page, the verso is an
// incoming page. Jobs are generation-checked when the reader skips ahead.
function reader11(){
 if(!units.length)return;
 if(objectMode)activateObjects(false);
 closeNotes11();
 let pos=index,serial=0,timer,playing=false,prior=null,gesture;
 showDialog('Просмотр книги','<div id="reading11">'+
  '<div id="readArea11"><button class="icon" id="rPrev11" aria-label="Предыдущий макет">'+icon('left',25)+'</button><div id="rStage11"></div><button class="icon" id="rNext11" aria-label="Следующий макет">'+icon('right',25)+'</button></div>'+
  '<div id="rTools11"><button class="icon" id="rAuto11" aria-label="Автолистание"></button>'+
  '<select id="rTime11" aria-label="Секунд на разворот">'+opts([[2,'2 с'],[4,'4 с'],[7,'7 с'],[12,'12 с']],4)+'</select>'+
  '<input type="range" id="rSeek11" aria-label="Перейти к макету" min="0" max="'+(units.length-1)+'" value="'+index+'">'+
  '<strong id="rCount11"></strong>'+check('rFold11','Сгиб',true)+
  '<button class="icon" id="rFull11" aria-label="На весь экран">'+icon('expand')+'</button>'+
  '<button class="soft" id="rGo11">В редактор</button></div></div>',true);
 modal.classList.add('readerModal11');
 const root=$('#reading11'),stage=$('#rStage11'),get=k=>$('#r'+k+'11');
 const alive=()=>root.isConnected&&modal.open;
 const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const stop=()=>{playing=false;clearTimeout(timer);get('Auto').innerHTML=icon('play11');get('Auto').setAttribute('aria-pressed','false')};
 const schedule=()=>{
  clearTimeout(timer);
  if(pos===units.length-1){stop();return}
  if(playing)timer=setTimeout(()=>jump(pos+1),1000*+get('Time').value)
 };
 function surface(url){
  const img=document.createElement('img');img.alt='';img.draggable=false;img.src=url;return img
 }
 function fit(){
  if(!alive()||!prior)return;
  const {w,h}=dimensions(units[prior.i]);
  const k=Math.min((stage.clientWidth||840)/w,(stage.clientHeight||580)/h);
  prior.book.style.width=Math.max(2,k*w)+'px';prior.book.style.height=Math.max(2,k*h)+'px'
 }
 async function jump(to){
  pos=clamp(to,0,units.length-1);const i=pos,ticket=++serial;
  clearTimeout(timer);get('Seek').value=String(i);rangeFill(get('Seek'));
  get('Prev').disabled=!i;get('Next').disabled=i===units.length-1;
  get('Count').textContent=leafLabel(i)+' / '+num(pubIndex().faces.length);
  stage.setAttribute('aria-busy','true');
  try{
   const url=await preview11(i,Math.max(1408,Math.min(2368,Math.max(stage.clientWidth||0,stage.clientHeight||0)*1.55)));
   if(!alive()||ticket!==serial)return;
   if(!url)throw Error('Нет страницы');
   const u=units[i],spread=!!u.spread,fold=spread?gutter(u):.5;
   const book=document.createElement('div');book.className='book11'+(spread?' spread11':'');
   const img=surface(url);img.alt='Страницы '+leafLabel(i);
   book.appendChild(img);book.style.setProperty('--fold11',100*fold+'%');
   if(img.decode)await img.decode().catch(()=>{});
   if(!alive()||ticket!==serial)return;
   const old=prior;
   prior={book,url,i,spread,fold};stage.replaceChildren(book);fit();
   if(!reduced&&old&&Math.abs(old.i-i)===1){
    const forward=i>old.i;
    if(spread&&old.spread&&Math.abs(old.fold-.5)<.02&&Math.abs(fold-.5)<.02){
     const fixed=document.createElement('div'),fly=document.createElement('div');
     fixed.className='readFixed11';fixed.append(surface(old.url));
     fly.className='readFly11';fly.append(surface(old.url),surface(url));
     book.classList.add(forward?'forward11':'backward11');book.append(fixed,fly);
     setTimeout(()=>{fixed.remove();fly.remove()},580)
    }else book.classList.add('fadeIn11')
   }
   stage.setAttribute('aria-busy','false');
   schedule();
   const next=i+(old&&i<old.i?-1:1);
   if(units[next])setTimeout(()=>{if(alive()&&ticket===serial)preview11(next,Math.max(1408,Math.min(2368,Math.max(stage.clientWidth||0,stage.clientHeight||0)*1.55))).catch(()=>{})},200)
  }catch(e){if(ticket===serial&&alive()){stop();stage.textContent='Не удалось открыть этот макет';stage.setAttribute('aria-busy','false')}}
 }
 const move=d=>{stop();jump(pos+d)};
 get('Prev').onclick=()=>move(-1);get('Next').onclick=()=>move(1);
 get('Seek').oninput=e=>{stop();pos=+e.target.value;rangeFill(e.target);get('Count').textContent=leafLabel(pos);clearTimeout(timer);serial++;timer=setTimeout(()=>jump(pos),115)};
 get('Fold').onchange=e=>root.classList.toggle('flat11',!e.target.checked);
 get('Go').onclick=()=>goto11(pos);
 get('Auto').onclick=()=>{
  if(playing)return stop();playing=true;
  icons.pause11='M9 5v14M15 5v14';get('Auto').innerHTML=icon('pause11');get('Auto').setAttribute('aria-pressed','true');
  if(pos===units.length-1)jump(0);else schedule()
 };
 get('Time').onchange=schedule;
 const full=get('Full');
 full.hidden=!document.fullscreenEnabled;
 full.onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{full.hidden=true}
 };
 root.tabIndex=0;
 modal.onkeydown=e=>{
  if(!alive()||e.target.localName==='select')return;
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1)}
  if(e.code==='Space'&&!e.target.matches('button,input')){e.preventDefault();get('Auto').click()}
 };
 stage.onpointerdown=e=>{gesture=e.clientX;stage.setPointerCapture?.(e.pointerId)};
 stage.onpointerup=e=>{if(gesture==null)return;const dx=e.clientX-gesture;gesture=null;const r=stage.getBoundingClientRect();move(Math.abs(dx)>25?(dx<0?1:-1):(e.clientX>r.left+r.width/2?1:-1))};
 const resize=new ResizeObserver(fit);resize.observe(stage);
 const originalFull=document.fullscreenElement;
 modal.addEventListener('close',()=>{
  serial++;clearTimeout(timer);resize.disconnect?.();modal.onkeydown=null;
  if(!originalFull&&document.fullscreenElement)document.exitFullscreen().catch(()=>{})
 },{once:true});
 stop();root.focus();jump(pos)
}
