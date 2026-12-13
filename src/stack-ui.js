// A spread mix is local even when the gallery has a multi-page selection.
let pendingStack=null,refExpanded=false,rollingShares=null,lastMixUnit=null;
const stackFavorites=new Set();
try{
 const a=typeof location==='undefined'?[]:JSON.parse(localStorage.getItem('sdvig-favorite-presets')||'[]');
 if(Array.isArray(a))for(const i of a)if(catalogEditions.includes(i))stackFavorites.add(i)
}catch{}
function stackCard(i,u){
 const label='Добавить пресет · '+leafLabel(i);
 const lock=typeof lockGlyph!=='function'||u.special?'':'<button type="button" class="icon cardLock" data-lock-page="'+i+'" aria-pressed="'+isUnitLocked(u)+'" title="'+lockLabel(u)+' · '+leafLabel(i)+'" aria-label="'+lockLabel(u)+' · '+leafLabel(i)+'">'+lockGlyph(isUnitLocked(u))+'</button>';
 return lock+'<button type="button" data-stack-page="'+i+'" class="icon addOnCard" title="'+label+'" aria-label="'+label+'">'+icon('plus',16)+'</button>'
}
function bindStackCards(){
 $$('[data-lock-page]').forEach(el=>el.onclick=()=>{
  const u=units[+el.dataset.lockPage];setSheetLocks([u],!isUnitLocked(u))
 });
 $$('[data-stack-page]').forEach(el=>el.onclick=()=>{
  const i=+el.dataset.stackPage;
  if(typeof isUnitLocked==='function'&&isUnitLocked(units[i]))return notify('Сначала сними защиту листа');
  onlyPicked=false;picking=false;pendingStack=units[i];index=i;changeView('edit')
 })
}
function openPendingStack(i){
 if(!pendingStack)return;
 const open=units[i]===pendingStack;pendingStack=null;
 if(open&&view==='edit')stackPicker()
}
function refreshStack(){
 focusHash=focusSignature(st());
 sideUI();renderControls();mixStrip();requestPaint()
}
function updateStack(fn,side=focusSide){
 if(typeof isUnitLocked==='function'&&isUnitLocked(current()))return;
 if(!buffer||objectMode)return;
 const target=beginPreset13(side);fn(target.s);refreshStack()
}
click('#addPreset',()=>stackPicker());
click('#showGraphics',()=>updateStack(s=>{s.graphics=s.graphics===false}));
click('#alone',()=>updateStack(s=>{
 const power=s.basePower12??s.power;clearStack(s);s.power=power;openParts12.clear()
}));
click('#baseRefs',()=>{refExpanded=!refExpanded;syncStackUI()});
click('#graphicSettings',()=>{
 const el=$('#graphicPanel');el.hidden=!el.hidden;
 $('#graphicSettings').setAttribute('aria-expanded',String(!el.hidden))
});
$('#graphicPanel').innerHTML=[['hideMarks','Линии и сетки'],['hideShapes','Плашки и фигуры'],['hideTexture','Зерно и фактура'],['hideAccents','Акцентный текст']].map(([key,name])=>'<label><input type="checkbox" data-decor="'+key+'">'+name+'</label>').join('');
for(const el of $$('[data-decor]'))el.onchange=()=>updateStack(s=>{s[el.dataset.decor]=!el.checked});
