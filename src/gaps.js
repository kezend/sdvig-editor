// Local letter spacing. The changes live in a draft until the user applies
// them, so the full document takes one undo step regardless of drag count.
function openGapEditor(o,words){
 const draft=clone(o);textMode(draft);
 const initial=window.gapValues(o.text,o.gaps);
 draft.gaps={...initial};
 const start=window.gapPlan(draft),letters=start.letters;
 const spans=[];
 let offset=0;
 for(let i=0;i<letters.length;i++){
  if(i&&letters[i-1]!=='\n'&&letters[i]!=='\n')spans.push({i,offset});
  offset+=letters[i].length
 }
 if(!spans.length){notify('Нужно хотя бы два знака в одной строке');words.focus();return}
 const caret=words.selectionStart||0;
 let active=spans.reduce((a,b)=>Math.abs(b.offset-caret)<Math.abs(a.offset-caret)?b:a).i;
 const choices=spans.map(q=>q.i);
 const rows=start.rows.filter(row=>row.items.length>1);
 const rowOf=new Map();
 rows.forEach((row,k)=>row.items.forEach(({i})=>rowOf.set(i,k)));
 const clean=c=>/^\s+$/u.test(c)?'␣':c;
 const pair=i=>clean(letters[i-1])+'  '+clean(letters[i]);
 const number=x=>String(+(x/10).toFixed(1));
 const initialCount=Object.keys(initial).length;
 showDialog('Между буквами',
  '<div id="gapBox"><div class="gapTop"><p>Потяни маркер между знаками. Стрелки ← и → сдвигают его точнее.</p>'+
  (rows.length>1?'<select id="gapLine" aria-label="Строка">'+rows.map(({items},k)=>'<option value="'+k+'">'+(k+1)+' · '+escapeText(items.slice(0,24).map(c=>c.ch).join(''))+(items.length>24?'…':'')+'</option>').join('')+'</select>':'')+'</div>'+
  '<div id="gapScroller"><div id="gapStage"></div></div>'+
  '<div class="gapTools"><div class="gapNav"><button id="gapPrev" aria-label="Предыдущий промежуток">'+icon('left')+'</button><strong id="gapPair" aria-live="polite"></strong><button id="gapNext" aria-label="Следующий промежуток">'+icon('right')+'</button></div>'+
  '<input id="gapSlide" type="range" min="-100" max="400" step="0.1" aria-label="Дополнительное расстояние в процентах кегля">'+
  '<label class="gapAmount"><input id="gapNumber" type="number" step="0.1" min="-100" max="400" aria-label="Сдвиг пары в процентах кегля"><span>% кегля</span></label>'+
  '<button id="gapZero" class="soft" title="Сбросить выбранный промежуток" aria-label="Сбросить выбранный промежуток">'+icon('reset',16)+'</button></div>'+
  '<div class="gapBottom"><button id="gapClear" class="link">Сбросить все</button><span id="gapChanged"></span><button id="gapCancel" class="soft">Отмена</button><button id="gapApply" class="accent">Применить</button></div></div>',true);
 modal.classList.add('gapDialog');
 const box=$('#gapBox'),list=$('#gapLine'),strip=$('#gapStage'),scroller=$('#gapScroller');
 const range=$('#gapSlide'),field=$('#gapNumber'),pairs=$('#gapPair');
 const px=92;
 let drag=null,shown=-1,nodes=[],row,fromX,scrollX;
 function focusGap(){
  const n=nodes.find(q=>q.c.i===active);
  if(!n?.b)return;
  n.b.focus({preventScroll:true});
  const x=parseFloat(n.b.style.left),pos=scroller.scrollLeft||0,w=scroller.clientWidth||520;
  if(x<pos+60||x>pos+w-60)scroller.scrollLeft=Math.max(0,x-w*.5);
 }
 function render(reveal=false,keepNumber=false){
  const j=rowOf.get(active);
  if(j!==shown){
   shown=j;row=rows[j];
   if(list)list.value=String(j);
   strip.replaceChildren();nodes=[];
   row.items.forEach((c,k)=>{
    const a=document.createElement('span');
    a.className='gapLetter';a.textContent=clean(c.ch);a.style.font=window.gapFont(draft,px);a.style.lineHeight='1.25';
    if(c.space)a.classList.add('gapSpace');
    a.setAttribute('aria-hidden','true');strip.appendChild(a);
    let b=null;
    if(k){
     b=document.createElement('button');b.type='button';
     b.className='gapGrip';b.dataset.gap=String(c.i);
     b.innerHTML='<i></i>';
     b.onpointerdown=e=>{
      if(e.button!==0)return;
      e.preventDefault();active=c.i;
      drag={id:e.pointerId,start:e.clientX,value:draft.gaps[c.i]||0};
      b.setPointerCapture?.(e.pointerId);
      b.focus({preventScroll:true});render();fromX=parseFloat(b.style.left);scrollX=scroller.scrollLeft||0;
     };
     b.onpointermove=e=>{
      if(!drag||drag.id!==e.pointerId||active!==c.i)return;
      const dx=e.clientX-drag.start;
      set(drag.value+dx*1000/px);
      const x=parseFloat(b.style.left);
      scroller.scrollLeft=Math.max(0,scrollX+x-fromX-dx)
     };
     b.onpointerup=b.onlostpointercapture=b.onpointercancel=()=>{if(drag){drag=null;focusGap()}};
     b.onclick=()=>{active=c.i;render(true)};
     b.onkeydown=e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
       e.preventDefault();
       set((draft.gaps[c.i]||0)+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?100:1));
       focusGap()
      }
      if(e.key==='Backspace'||e.key==='Delete'){e.preventDefault();set(0)}
     };
     strip.appendChild(b)
    }
    nodes.push({a,b,c})
   });
  }
  let shift=0,left=0,right=0;
  for(const q of nodes){
   const c=q.c;
   shift+=((draft.gaps[c.i]||0)-(initial[c.i]||0))/10;
   q.x=(c.x+shift)*px/100;
   left=Math.min(left,q.x+c.m.L*px/100);
   right=Math.max(right,q.x+Math.max(c.m.w,c.m.R)*px/100)
  }
  const pad=48;
  strip.style.width=Math.ceil(right-left+pad*2)+'px';
  for(const {c,a,b,x} of nodes){
   a.style.left=(pad-left+x)+'px';
   a.classList.toggle('near',c.i===active||c.i+1===active);
   if(!b)continue;
   const v=draft.gaps[c.i]||0;
   b.style.left=(pad-left+x-2)+'px';
   b.classList.toggle('selected',c.i===active);b.classList.toggle('adjusted',!!v);
   b.setAttribute('aria-pressed',String(c.i===active));
   const title=pair(c.i)+' · '+number(v)+'%';
   b.title=title;b.setAttribute('aria-label',title);
  }
  const value=number(draft.gaps[active]||0);
  if(!keepNumber)field.value=value;
  range.value=value;rangeFill(range);pairs.textContent=pair(active);
  $('#gapPrev').disabled=active===choices[0];$('#gapNext').disabled=active===choices.at(-1);
  const count=Object.keys(draft.gaps).length;
  $('#gapChanged').textContent=count?'Изменено · '+count:'';
  $('#gapZero').disabled=!draft.gaps[active];$('#gapClear').disabled=!count;
  if(reveal)focusGap()
 }
 function set(n,keepNumber=false){
  const v=clamp(Math.round(n),-1000,4000);
  if(v)draft.gaps[active]=v;else delete draft.gaps[active];
  render(false,keepNumber)
 }
 function step(d){active=choices[clamp(choices.indexOf(active)+d,0,choices.length-1)];render(true)}
 click('#gapPrev',()=>step(-1));click('#gapNext',()=>step(1));
 if(list)list.onchange=()=>{active=rows[+list.value].items[1].i;render(true)};
 range.oninput=()=>set(+range.value*10);
 field.oninput=()=>{if(field.value!==''&&Number.isFinite(+field.value))set(+field.value*10,true)};
 field.onchange=()=>render();
 click('#gapZero',()=>{set(0);focusGap()});
 click('#gapClear',()=>{draft.gaps={};render(true)});
 click('#gapCancel',()=>modal.close());
 click('#gapApply',()=>{
  const count=Object.keys(draft.gaps).length;
  modal.close();
  if(initialCount===count&&Object.keys(initial).every(k=>initial[k]===draft.gaps[k]))return;
  const next=window.gapPlan(draft);
  // Leave neighbouring glyphs untouched by letting a fitted frame grow
  // with its measured run. Clamp to the trim before falling back to fit.
  if(draft.fit&&draft.x>=0&&draft.x+draft.w<=1&&Math.abs(draft.angle)<.001){
   const anchor=draft.align==='right'?1:draft.align==='center'?.5:0;
   const w=clamp(draft.w*next.span/start.span,.003,1);
   draft.x=clamp(draft.x+(draft.w-w)*anchor,0,1-w);draft.w=w
  }
  changeElement(target=>{Object.assign(target,draft);if(!count)delete target.gaps},true)
 });
 box.onkeydown=e=>{
  if(e.key==='Enter'&&(e.target===field||e.target===range)){e.preventDefault();$('#gapApply').click()}
 };
 render(true)
}
