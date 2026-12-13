// Read back the actual output bytes, including any conversion to CMYK.
// This is an independent geometry and resource check, not a PDF/X validator.
async function pressProof(bytes,review){
 const {plan,cfg,issues}=review;
 const file=await PDFLib.PDFDocument.load(bytes,{updateMetadata:false});
 const pages=file.getPages(),key=PDFLib.PDFName.of;
 const add=(item,code,message,severity='error')=>{
  if(!issues.some(v=>v.code===code&&v.n===item?.n))issues.push({n:item?.n,i:item?.i,code,severity,message})
 };
 const audit={count:pages.length,expected:plan.length,boxes:0,fonts:0,profile:null,empty:0};
 if(pages.length!==plan.length)add(null,'pageCount','В PDF '+pages.length+' полос вместо '+plan.length+'. Проверь состав выпуска.');
 if(cfg.colourMode){
  const intents=file.catalog.lookup(key('OutputIntents'));
  const intent=intents?.size?.()>0&&intents.lookup(0);
  const profile=intent&&intent.lookup(key('DestOutputProfile'));
  audit.profile=profile instanceof PDFLib.PDFStream;
  if(!audit.profile)add(null,'outputIntent','В итоговом PDF отсутствует встроенный профиль вывода. Проверь настройки цвета.')
 }
 for(const [ix,p] of pages.entries()){
  const item=plan[ix];if(!item)continue;
  const b=item.box;
  let valid=true;
  for(const [name,rect,target] of [
   ['MediaBox',p.getMediaBox(),[0,0,b.mw,b.mh]],
   ['TrimBox',p.getTrimBox(),[b.x,b.y,b.width,b.height]],
   ['BleedBox',p.getBleedBox(),[b.gap,b.gap,b.bw,b.bh]]]){
   if(!p.node.lookup(key(name))||[rect.x,rect.y,rect.width,rect.height].some((v,k)=>!Number.isFinite(v)||Math.abs(v-target[k])>.05)){
    add(item,'proof'+name,name+' расходится с планом. Ожидаемый размер '+pressSize(target[2],target[3])+'.');valid=false
   }
  }
  if(valid)audit.boxes++;
  const stream=p.node.Contents();
  if(!stream||stream instanceof PDFLib.PDFArray&&!stream.size()){
   audit.empty++;add(item,'noContent','Полоса без содержимого. Проверь, запланирована ли пустая страница.','warn')
  }
  const fonts=pressOriginalIssues(file,p).filter(v=>v.code==='fontEmbed'||v.code==='fontCheck');
  if(!fonts.length)audit.fonts++;
  for(const warning of fonts)add(item,warning.code,warning.message.replace('в исходном','в итоговом'),warning.severity)
 }
 const rank={error:0,warn:1,info:2};
 issues.sort((a,b)=>rank[a.severity]-rank[b.severity]||(a.n||0)-(b.n||0));
 review.audit=audit;
 return audit
}
function pressProofSummary(a){
 return 'Полос в PDF '+a.count+' из '+a.expected+' · размеры совпали на '+a.boxes+' из '+a.expected+
  ' · без замечаний по шрифтам '+a.fonts+' из '+a.expected+
  (a.profile==null?'':a.profile?' · профиль вывода встроен':' · профиль вывода отсутствует')
}
