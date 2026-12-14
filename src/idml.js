// IDML is assembled from the final display list, not from a PDF of each page.
// Positions are points. InDesign spreads use the spine and vertical centre as origin.
async function exportIdml(jobs,options={},progress=()=>{}){
 if(!jobs?.length)throw Error('Нет макетов для переноса.');
 const profile=pressSettings(options.press||pressProfile);
 const px=Math.max(72,Math.min(500,Number(options.dpi)||220));
 if(typeof pubRefreshIndex==='function')pubRefreshIndex();
 const pkg='http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging';
 const mime='application/vnd.adobe.indesign-idml-package';
 const version='20.0',header='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
 const aid='<?aid style="50" type="document" readerVersion="6.0" featureSet="257" product="20.0(32)"?>\n';
 const xml=t=>String(t).replace(/[^\x09\x0a\x0d\x20-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const name=t=>String(t).replace(/[\\/:\t\n]/g,' · ').slice(0,120);
 function fmt(n){
  if(!Number.isFinite(n))throw Error('Не удалось определить геометрию объекта IDML.');
  return String(+n.toFixed(6))
 }
 const vec=(...ns)=>ns.map(fmt).join(' '),zero='1 0 0 1 0 0',none='Swatch/None';
 const matrix=(x,y,a=0)=>{const r=a*Math.PI/180,c=Math.cos(r),s=Math.sin(r);return vec(c,s,-s,c,x,y)};
 let serial=256;
 const uid=()=>'u'+(serial++).toString(16);
 const layer=uid(),master=uid(),book={},output={},stories=[],spreads=[],notes=[];
 const txt=s=>fflate.strToU8(s);
 const stats={pages:0,spreads:0,frames:0,lines:0,images:0,links:0,paths:0,fonts:0,joined:0};
 const colors=new Map(),fonts=new Map(),pstyles=new Map(),cstyles=new Map(),ostyles=new Map(),images=new WeakMap();
 const shape=(tag,attrs={},body='')=>{
  let t='<'+tag;
  for(const [k,v] of Object.entries(attrs))if(v!=null)t+=' '+k+'="'+xml(typeof v==='number'?fmt(v):v)+'"';
  return body?t+'>'+body+'</'+tag+'>':t+'/>'
 };
 const prop=(k,v,t='object')=>shape(k,{type:t},xml(typeof v==='number'?fmt(v):v));
 const props=s=>shape('Properties',{},s);
 const part=(type,file,content)=>{
  book[file]=txt(header+shape('idPkg:'+type,{'xmlns:idPkg':pkg,DOMVersion:version},content));
  return shape('idPkg:'+type,{src:file})
 };
 
 const label=q=>q.timelineAnchor?'Якорь':q.background?'Фон':q.type==='image'?'Изображение':q.type==='line'?'Линия':
   q.type==='rect'||q.type==='ellipse'?'Фигура':({body:'Основной текст',head:'Заголовок',folio:'Колонцифра',accent:'Акцент',toc:'Оглавление',note:'Подпись',manual:'Ручной набор',anchor:'Якорь'})[q.role]||'Текст';
 const colorTest=canvas(1,1).getContext('2d');
 function ink(raw){
  let v=String(raw||'#16161a').toLowerCase();
  if(!/^#[\da-f]{6}$/.test(v)){
   colorTest.clearRect(0,0,1,1);colorTest.fillStyle='#16161a';colorTest.fillStyle=v;colorTest.fillRect(0,0,1,1);
   const pixel=colorTest.getImageData(0,0,1,1).data;
   v='#'+Array.from(pixel.slice(0,3),n=>n.toString(16).padStart(2,'0')).join('')
  }
  if(v==='#000000')return 'Color/Black';
  if(v==='#ffffff')return 'Color/Paper';
  const key='Сдвиг '+v.toUpperCase();
  if(!colors.has(key))colors.set(key,v.slice(1).match(/../g).map(t=>parseInt(t,16)).join(' '));
  return 'Color/'+key
 }
 // Real family, style and PostScript names. The browser's private alias must
 // never leak into InDesign, particularly for imported display typefaces.
 function fontInfo(q){
  const face=faceFor(q.font,q.weight||400);
  if(fonts.has(face.id))return fonts.get(face.id);
  const bytes=globalThis.sdvigFontBytes?.(face.id),info={},rank={};
  if(bytes)try{
   const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
   const short=n=>dv.getUint16(n),long=n=>dv.getUint32(n);
   for(let i=0;i<short(4);i++){
    const a=12+16*i;if(long(a)!==0x6e616d65)continue;
    const start=long(a+8),base=start+short(start+4);
    for(let j=0;j<short(start+2);j++){
     const b=start+6+12*j,id=short(b+6),platform=short(b);
     if(![1,2,4,6,16,17].includes(id)||![0,3].includes(platform))continue;
     const priority=+(platform===3)+2*(short(b+4)===0x409);
     if((rank[id]??-1)>=priority)continue;
     const x=base+short(b+10),n=short(b+8);
     const s=new TextDecoder('utf-16be').decode(bytes.subarray(x,x+n)).replace(/\0/g,'').trim();
     if(s){info[id]=s;rank[id]=priority}
    }
    break
   }
  }catch{}
  const family=info[16]||info[1]||face.family;
  const style=info[17]||info[2]||face.styleLabel||({400:'Regular',500:'Medium',600:'SemiBold',700:'Bold',800:'ExtraBold',900:'Black'})[face.weight]||'Regular';
  const ps=info[6]||(family+'-'+style).replace(/[^\w-]/g,'');
  const result={family,style,ps,full:info[4]||family+' '+style,custom:!!face.custom,bytes,otf:face.format==='OTF'};
  fonts.set(face.id,result);return result
 }
 const defaults={Character:'$ID/[No character style]',Paragraph:'$ID/[No paragraph style]',Object:'$ID/[None]'};
 function style(group,kind,signature,title,attrs,more=''){
  if(group.has(signature))return group.get(signature).id;
  const n=String(group.size+1).padStart(2,'0')+'  '+name(title),id=kind+'Style/'+n;
  group.set(signature,{id,xml:shape(kind+'Style',{Self:id,Name:n,...attrs},props(prop('BasedOn',kind+'Style/'+defaults[kind])+more))});
  return id
 }
 function styleBook(){
  return [['Character',cstyles],['Paragraph',pstyles],['Object',ostyles]].map(([kind,m])=>{
   const base=defaults[kind];
   return shape('Root'+kind+'StyleGroup',{Self:uid()},shape(kind+'Style',{Self:kind+'Style/'+base,Name:base})+[...m.values()].map(s=>s.xml).join(''))
  }).join('')
 }
 function palette(){
  const process=(n,v,rgb)=>shape('Color',{Self:'Color/'+n,Name:n,Model:'Process',Space:rgb?'RGB':'CMYK',ColorValue:v,Visible:true,ColorEditable:true,ColorRemovable:!!rgb});
  return shape('Swatch',{Self:none,Name:'None',Visible:true})+process('Black','0 0 0 100')+process('Paper','0 0 0 0')+[...colors].map(([n,v])=>process(n,v,true)).join('')
 }
 function fontBook(){
  const group=new Map(),used=new Set();
  for(const {family,style,full,ps,otf} of fonts.values()){
   if(used.has(ps))continue;used.add(ps);
   group.set(family,(group.get(family)||'')+shape('Font',{Self:uid(),FontFamily:family,Name:family+' '+style,FullName:full,FullNameNative:full,FontStyleName:style,PostScriptName:ps,FontType:otf?'OpenTypeCFF':'OpenTypeTT',Status:'Installed',WritingScript:0}))
  }
  return [...group].map(([n,s])=>shape('FontFamily',{Self:uid(),Name:n},s)).join('')
 }
 // Use a real paragraph for consecutive rows of the same source block.
 // Separate frames are retained for turns, large indents and path lettering.
 function groupRows(items,W,H){
  const result=[],bySource=new Map();
  const key=q=>String(q.uid||'').replace(/(@text\.\d+)\.\d+$/,'$1');
  for(const q of items){
   if(q.type!=='text'){result.push({q});bySource.clear();continue}
   if(!q.text||!q.px)continue;
   // PDF content operators often alternate between adjacent columns.
   // Pair by block identity, then confirm equal baselines and margins.
   const prev=bySource.get(key(q)),a=prev?.q,b=prev?.rows?.at(-1);
   const lead=b?(q.baseline-b.baseline)*H:0;
   const same=options.paragraphs!==false&&b&&!b.angle&&!q.angle&&q.uid&&key(q)===key(a)&&
    a.font===q.font&&a.color===q.color&&a.weight===q.weight&&a.role===q.role&&q.role!=='accent'&&
    a.opacity===q.opacity&&a.side===q.side&&a.locked===q.locked&&Math.abs(q.x-a.x)*W<.8&&Math.abs(q.px-a.px)*H<.04&&
    lead>q.px*H*.7&&lead<q.px*H*2.35&&(!prev.lead||Math.abs(prev.lead-lead)<.24);
   if(same){prev.lead=(q.baseline-a.baseline)*H/prev.rows.length;prev.rows.push(q);stats.joined++}
   else{const fresh={q,rows:[q]};result.push(fresh);bySource.set(key(q),fresh)}
  }
  return result
 }
 function makeStory({q,rows,lead},W,H){
  const id=uid(),f=fontInfo(q),size=Math.max(.15,Math.min(1296,q.px*H)),leading=lead||size*1.2;
  const color=ink(q.color),pkey=[label(q),f.ps,size.toFixed(2),leading.toFixed(2),color].join('|');
  const family=prop('AppliedFont',f.family,'string');
  const parStyle=style(pstyles,'Paragraph',pkey,label(q)+' · '+(+size.toFixed(2))+' пт',{
   FontStyle:f.style,PointSize:size,FillColor:color,Hyphenation:false,Ligatures:false,
   Justification:'LeftAlign',SpaceBefore:0,SpaceAfter:0,FirstLineIndent:0,LeftIndent:0,RightIndent:0,
   AlignToBaseline:false,KeepAllLinesTogether:false,KeepLinesTogether:false,KeepWithNext:0
  },family+prop('Leading',leading,'unit'));
  const chStyle=style(cstyles,'Character',f.ps,f.family+' '+f.style,{FontStyle:f.style,Ligatures:false},family);
  let content='';
  for(const [i,row] of rows.entries()){
   const text=String(row.text).replace(/\r\n?|\n/g,'\u2028');
   const em=copyMeasure(row.font,row.weight,row.tracking||0)(text)+Object.values(row.gaps||{}).reduce((s,v)=>s+v/1000,0);
   const sx=clamp(row.w*W/Math.max(.001,size*em)*100,1,1000);
   const span=(text,gap=0)=>shape('CharacterStyleRange',{
    AppliedCharacterStyle:chStyle,HorizontalScale:sx,Tracking:clamp(Math.round((row.tracking||0)*10+gap),-1000,10000),
    ...(row.stroke?{FillColor:none,StrokeColor:color,StrokeWeight:row.stroke*H}:{})
   },shape('Content',{},xml(text)));
   if(row.gaps&&Object.keys(row.gaps).length){
    const chars=typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter('ru',{granularity:'grapheme'}).segment(text),s=>s.segment):Array.from(text);
    let buf='';
    chars.forEach((ch,k)=>{buf+=ch;if(row.gaps[k+1]){content+=span(buf,row.gaps[k+1]);buf=''}});
    if(buf)content+=span(buf)
   }else content+=span(text);
   if(i<rows.length-1)content+=span('\u2028')
  }
  stats.frames++;stats.lines+=rows.length;
  const story=shape('Story',{Self:id,AppliedTOCStyle:'n',TrackChanges:false},
   shape('StoryPreference',{OpticalMarginAlignment:false,StoryOrientation:'Horizontal',StoryDirection:'LeftToRightDirection'})+
   shape('ParagraphStyleRange',{AppliedParagraphStyle:parStyle},content));
  stories.push({id,ref:part('Story','Stories/Story_'+id+'.xml',story)});
  return {id,size,leading}
 }
 function transparency(value){
  return value<1?shape('TransparencySetting',{},shape('BlendingSetting',{Opacity:clamp(value)*100})):''
 }
 const geom=(pts,open=false)=>props(shape('PathGeometry',{},shape('GeometryPathType',{PathOpen:open},
  shape('PathPointArray',{},pts.map(([x,y,lx=x,ly=y,rx=x,ry=y])=>shape('PathPointType',{Anchor:vec(x,y),LeftDirection:vec(lx,ly),RightDirection:vec(rx,ry)})).join('')))));
 const rect=(w,h)=>geom([[0,0],[0,h],[w,h],[w,0]]);
 function oval(w,h){
  const a=w/2,b=h/2,s=.55228475;
  return geom([[0,b,0,b-b*s,0,b+b*s],[a,h,a-a*s,h,a+a*s,h],[w,b,w,b+b*s,w,b-b*s],[a,0,a+a*s,0,a-a*s,0]])
 }
 async function picture(bitmap){
  if(images.has(bitmap))return images.get(bitmap);
  let c=bitmap;
  if(typeof c.toBlob!=='function'&&typeof c.convertToBlob!=='function'){
   c=canvas(bitmap.naturalWidth||bitmap.width,bitmap.naturalHeight||bitmap.height);c.getContext('2d').drawImage(bitmap,0,0)
  }
  const blob=c.convertToBlob?await c.convertToBlob({type:'image/png'}):await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('Не удалось сохранить PNG.')),'image/png'));
  const data=new Uint8Array(await blob.arrayBuffer());
  const path='Links/Sdvig-'+String(++stats.links).padStart(5,'0')+'.png';
  // PNG canvas encoders may tag a different PPI. Set 72 ppi so the graphic
  // bounds in points correspond to its original pixel grid after relinking.
  let cursor=8,info=null;
  while(cursor+12<data.length){
   const size=new DataView(data.buffer,data.byteOffset+cursor,4).getUint32(0);
   if(String.fromCharCode(...data.subarray(cursor+4,cursor+8))==='pHYs'){info=cursor;break}
   if(String.fromCharCode(...data.subarray(cursor+4,cursor+8))==='IDAT')break;
   cursor+=12+size
  }
  if(info!=null&&info+21<=data.length){
   const dv=new DataView(data.buffer,data.byteOffset+info,21);
   dv.setUint32(8,2835);dv.setUint32(12,2835);dv.setUint8(16,1);
   let crc=-1;
   for(let j=4;j<17;j++){crc^=dv.getUint8(j);for(let k=0;k<8;k++)crc=crc>>>1^(crc&1?0xedb88320:0)}
   dv.setUint32(17,(crc^-1)>>>0)
  }
  output[path]=[data,{level:0}];
  const pic={path,w:c.width,h:c.height};
  if(c!==bitmap)c.width=c.height=1;
  images.set(bitmap,pic);return pic
 }
 function link(im,w,h,x,y){
  const type='$ID/Portable Network Graphics (PNG)';
  return shape('FrameFittingOption',{FittingAlignment:'CenterAnchor',AutoFit:false})+
   shape('Image',{Self:uid(),ItemTransform:vec(w/im.w,0,0,h/im.h,x,y),ImageTypeName:type,Space:'$ID/RGB',Visible:true},
    props(shape('GraphicBounds',{Left:0,Top:0,Right:im.w,Bottom:im.h}))+shape('Link',{
    Self:uid(),LinkResourceURI:'file:'+im.path,LinkResourceFormat:type,StoredState:'Normal',LinkClassID:35906,LinkClientID:257,ShowInUI:true,CanPackage:true,CanEmbed:true,Needed:true,LinkResourceModified:false,LinkObjectModified:false
   }))
 }

 let firstPage=null,count=0,firstSize=null,firstNumber=1;
 function page(x,w,h,isMaster=false){
  const id=uid();
  if(!isMaster){
   if(!firstPage)firstPage=id;
   stats.pages++
  }
  const margin=Math.min(w/5,h/5,pts(profile.margin));
  return shape('Page',{Self:id,Name:isMaster?'A':String(++count),AppliedMaster:isMaster?'n':master,
   GeometricBounds:vec(0,0,h,w),ItemTransform:matrix(x,-h/2),MasterPageTransform:zero},
   shape('MarginPreference',{Top:margin,Bottom:margin,Left:margin,Right:margin,ColumnCount:1,ColumnGutter:12}))
 }
 function preferences(w,h){
  const edges=[profile.top,profile.bottom,profile.inner,profile.outer];
  return shape('DocumentPreference',{PageWidth:w,PageHeight:h,FacingPages:true,StartPageNumber:firstNumber,AllowPageShuffle:false,
    PageBinding:'LeftToRight',PageOrientation:w<h?'Portrait':'Landscape',DocumentBleedUniformSize:new Set(edges).size===1,
    DocumentBleedTopOffset:pts(edges[0]),DocumentBleedBottomOffset:pts(edges[1]),DocumentBleedInsideOrLeftOffset:pts(edges[2]),DocumentBleedOutsideOrRightOffset:pts(edges[3])})+
   shape('ViewPreference',{HorizontalMeasurementUnits:'Millimeters',VerticalMeasurementUnits:'Millimeters',RulerOrigin:'SpreadOrigin'})
 }
 const issues=new Set();
 function warn(i,msg){issues.add('Макет '+(i+1)+' — '+msg)}
 async function spread(scene,job){
  const {w:W,h:H}=scene,{u,i,side}=job;
  const seam=W*(u.right&&!u.s.size?gutter(u):.5);
  const start=side===1?seam:0,end=side===0?seam:W;
  const pair=!!(u.spread&&side==null),spine=pair?seam:start;
  if(!firstSize){
   firstSize=[pair?seam:end-start,H];
   firstNumber=pair?2:1;count=firstNumber-1
  }
  const id=uid(),n=pair?2:1;
  let data=pair?page(-seam,seam,H)+page(0,W-seam,H):page(0,end-start,H);
  const rows=groupRows(photoPaint19(scene.items).filter(q=>{
   if(!q||q.opacity===0||q.type==='image'&&options.photos===false)return false;
   if(q.type==='line')return q.points?.length>1;
   const b=liveCropBox(q,W/H);
   return b.w>0&&b.h>0&&b.x*W<end&&b.x*W+b.w*W>start&&b.y<1&&b.y+b.h>0
  }),W,H);
  for(const row of rows){
   const q=row.q,typ=q.type,stroke=!!q.stroke||typ==='line',fill=typ==='rect'||typ==='ellipse';
   const labelText=label(q),styleRef=style(ostyles,'Object',labelText,labelText,{EnableFill:true,EnableStroke:true,FillColor:none,StrokeColor:none,StrokeWeight:0});
   const attrs={Self:uid(),ItemLayer:layer,Name:labelText,Visible:true,Locked:!!q.locked,AppliedObjectStyle:styleRef,FillColor:none,StrokeColor:none,StrokeWeight:0};
   const alpha=transparency(q.opacity);
   let x=q.x*W,y=q.y*H,w=q.w*W,h=q.h*H;
   const [cx,cy,cw,ch]=q.clip||[0,0,1,1];
   const left=Math.max(cx*W,start),right=Math.min((cx+cw)*W,end),top=Math.max(cy*H,0),bottom=Math.min((cy+ch)*H,H);
   if(left>=right||top>=bottom)continue;
   if(typ==='text'){
    const story=makeStory(row,W,H);
    const base=story.size*.91,baseline=(q.baseline??(q.y+.82*q.px))*H;
    const rad=(q.angle||0)*Math.PI/180;
    const ww=Math.max(...row.rows.map(r=>r.w*W));
    if((q.clip||side!=null)&&!q.angle&&(x<left-.6||x+ww>right+.6||baseline<top||baseline>bottom))warn(i,'проверь маски у текста и границы колонок');
    w=ww+Math.max(1.2,ww*.037);
    h=base+story.leading*(row.rows.length-1)+story.size*.58+1.2;
    const transform=matrix(x-spine+Math.sin(rad)*base,baseline-H/2-Math.cos(rad)*base,q.angle);
    const pref=shape('TextFramePreference',{TextColumnCount:1,UseFixedColumnWidth:false,TextColumnGutter:0,FirstBaselineOffset:'FixedHeight',MinimumFirstBaselineOffset:base,VerticalJustification:'TopAlign',IgnoreWrap:true},
      props(prop('InsetSpacing',0,'unit')));
    data+=shape('TextFrame',{...attrs,ContentType:'TextType',ItemTransform:transform,ParentStory:story.id,PreviousTextFrame:'n',NextTextFrame:'n'},rect(w,h)+pref+alpha);
    continue
   }
   if(stroke){attrs.StrokeColor=ink(q.color);attrs.StrokeWeight=(q.stroke||.001)*H}
   else if(fill)attrs.FillColor=ink(q.color);
   if(typ==='line'){
    // Open paths can cross the gutter. Intersect each segment with the
    // current physical side so a selected half contains no hidden sibling.
    const pieces=[];let chain;
    for(let k=1;k<q.points.length;k++){
     const [ax,ay]=q.points[k-1],[bx,by]=q.points[k];
     const a=ax*W,b=ay*H,dx=(bx-ax)*W,dy=(by-ay)*H;
     let lo=0,hi=1;
     for(const [p,d] of [[-dx,a-left],[dx,right-a],[-dy,b-top],[dy,bottom-b]]){
      if(!p){if(d<0){hi=-1;break}}
      else if(p<0)lo=Math.max(lo,d/p);else hi=Math.min(hi,d/p)
     }
     if(hi<=lo||!dx&&!dy){chain=null;continue}
     if(!chain||lo>0){chain=[[a+dx*lo-spine,b+dy*lo-H/2]];pieces.push(chain)}
     chain.push([a+dx*hi-spine,b+dy*hi-H/2]);
     if(hi<1)chain=null
    }
    for(const points of pieces){data+=shape('GraphicLine',{...attrs,Self:uid(),ItemTransform:zero},geom(points,true)+alpha);stats.paths++}
    continue
   }
   if(typ!=='image'&&!fill)continue;
   let linkXml='';
   const x0=x,y0=y,w0=w,h0=h;
   if(!q.angle&&!stroke&&typ!=='ellipse'){
    x=Math.max(x0,left);y=Math.max(y0,top);
    w=Math.min(right,x0+w0)-x;h=Math.min(bottom,y0+h0)-y
   }
   if(!(w>0&&h>0))continue;
   if(typ==='image'){
    if(!q.bitmap?.width||!q.bitmap?.height){warn(i,'изображение недоступно');continue}
    const img=await picture(q.bitmap);
    linkXml=link(img,w0,h0,x0-x,y0-y);
    stats.images++
   }else stats.paths++;
   const a=(q.angle||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
   const transform=matrix(x-spine+(w-w*c+h*s)/2,y-H/2+(h-h*c-w*s)/2,q.angle);
   data+=shape(typ==='ellipse'?'Oval':'Rectangle',{...attrs,ContentType:typ==='image'?'GraphicType':'Unassigned',ItemTransform:transform},
    (typ==='ellipse'?oval(w,h):rect(w,h))+linkXml+alpha)
  }
  stats.spreads++;
  spreads.push(part('Spread','Spreads/Spread_'+id+'.xml',shape('Spread',{Self:id,PageCount:n,BindingLocation:n-1,ShowMasterItems:true,AllowPageShuffle:false,ItemTransform:zero},data)))
 }
 function release(buf){
  const free=c=>{if(c?.getContext)c.width=c.height=1};
  for(const b of [buf,...Object.values(buf.sides||{})]){
   for(const a of [b.input,b.under]){
    if(!a)continue;
    free(a.canvas);free(a.artwork);
    for(const im of a.images||[])if(im.sourceIndex!=null)free(im.bitmap)
   }
  }
 }
 // Old projects can contain an independent handwritten reading story. Use
 // its actual copy and layout lines. Never put a flattened PDF under the text.
 function fallback(u,buf,i){
  const noStory=c=>({...c,s:{...c.s,keep:true},story:undefined,prev:c.prev?.map(noStory),halves:c.halves?.map(noStory)});
  const clean=noStory(u),size=dimensions(u);
  let source=liveScene(clean,buf,true);
  if(!source){
   const art=buf.input.artwork;
   const items=art?[{type:'image',x:0,y:0,w:1,h:1,bitmap:art,background:true}]:[];
   if(!u.special)warn(i,'нет извлечённых текстовых блоков или фотографий. Проверь полосу');
   const manual=liveApplyEdits([],u.objects||[],size,u);
   source={...size,items:items.concat(manual),stock:manual};
   if(typeof publicationScene==='function')source=publicationScene(u,buf,source,true)
  }
  const custom=!!(u.story?.some(a=>typeof a==='string')||u.prev?.some(c=>c.story?.some(t=>typeof t==='string')));
  if(!custom)return source;
  const draft={...buf,vector:[]};draft.vector.accepts=()=>true;
  const tmp=canvas(740,740),g=tmp.getContext('2d');
  placeStories(draft,u,g,tmp.width,tmp.height);tmp.width=tmp.height=1;
  if(!draft.vector.length||draft.readReport?.some(r=>r.error))throw Error('Макет '+(i+1)+' содержит свободный набор. Включи перевёрстку текста перед экспортом.');
  warn(i,'свободный набор. Проверь расположение фотографий и ручных строк');
  const customSides=new Set(draft.readReport.filter(t=>!t.empty&&!t.error).map(t=>t.side));
  source.items=source.items.filter(q=>q.type!=='text'||q.manual||q.generated||q.role==='accent'||(!customSides.has(null)&&!customSides.has(q.side)));
  for(const row of draft.vector){
   const f=lookupFace(row.font);
   source.items.push({type:'text',role:'body',text:row.text,font:f.family,weight:f.weight,x:row.x,y:row.y-row.size*.82,baseline:row.y,px:row.size,w:row.w,h:row.size*1.08,color:row.color})
  }
  return source
 }
 await progress(0,jobs.length);
 for(const [k,job] of jobs.entries()){
  const {u,i}=job,size=dimensions(u);
  const buf=await prepare(u,i,clamp(Math.round(Math.max(size.w,size.h)*px/72),2,5200),true,{lossless:true});
  try{
   if(buf.input.images?.some(p=>!p.bitmap))warn(i,'не удалось извлечь все изображения');
   const scene=liveScene(u,buf,true)||fallback(u,buf,i);
   await spread(scene,job)
  }finally{release(buf)}
  await progress(k+1,jobs.length)
 }
 const [w,h]=firstSize;
 const front=part('Graphic','Resources/Graphic.xml',palette())+part('Fonts','Resources/Fonts.xml',fontBook())+
  part('Styles','Resources/Styles.xml',styleBook())+part('Preferences','Resources/Preferences.xml',preferences(w,h));
 const layerTag=shape('Layer',{Self:layer,Name:'Сдвиг',Visible:true,Locked:false,Printable:true,ShowGuides:true,LockGuides:false,IgnoreWrap:false});
 const masterTag=part('MasterSpread','MasterSpreads/MasterSpread_'+master+'.xml',
  shape('MasterSpread',{Self:master,Name:'A-Основа',NamePrefix:'A',BaseName:'Основа',PageCount:2,BindingLocation:1,ItemTransform:zero},
   page(-w,w,h,true)+page(0,w,h,true)));
 const section=shape('Section',{Self:'Section/'+uid(),Name:'',Length:stats.pages,PageStart:firstPage,PageNumberStart:firstNumber,ContinueNumbering:false,IncludeSectionPrefix:false,SectionPrefix:'',Marker:''},props(prop('PageNumberStyle','Arabic','enumeration')));
 const design=shape('Document',{'xmlns:idPkg':pkg,DOMVersion:version,Self:'d',StoryList:stories.map(s=>s.id).join(' '),Name:'Sdvig.indd',RGBProfile:'sRGB IEC61966-2.1',ActiveLayer:layer},
  front+layerTag+masterTag+spreads.join('')+section+stories.map(s=>s.ref).join(''));
 const container=shape('container',{version:'1.0',xmlns:'urn:oasis:names:tc:opendocument:xmlns:container'},shape('rootfiles',{},shape('rootfile',{'full-path':'designmap.xml','media-type':'text/xml'})));
 // Avoid a single long compression pause with books of thousands of frames.
 const archive={mimetype:[txt(mime),{level:0}],'META-INF/container.xml':txt(header+container),'designmap.xml':txt(header+aid+design),...book};
 const asZip=files=>typeof fflate.zip==='function'&&typeof Worker!=='undefined'?new Promise((resolve,reject)=>{
   try{fflate.zip(files,{level:5},(error,bytes)=>error?reject(error):resolve(bytes))}
   catch(error){reject(error)}
  }).catch(()=>fflate.zipSync(files,{level:5})):fflate.zipSync(files,{level:5});
 const bytes=await asZip(archive);
 output['Sdvig.idml']=[bytes,{level:0}];
 const license=options.license||Array.from(globalThis.document?.body?.childNodes||[]).find(n=>n.nodeType===8&&n.textContent.includes('SIL OPEN FONT LICENSE'))?.textContent;
 const names=new Set();
 for(const [id,f] of fonts){
  names.add(f.family+' · '+f.style);
  if(options.fonts!==false&&license&&f.bytes&&!f.custom&&typeFiles.some(t=>t.id===id&&!t.custom)){
   output['Document fonts/'+id.replace(/[^\w-]/g,'_')+'.ttf']=f.bytes;stats.fonts++
  }
 }
 if(stats.fonts)output['Document fonts/Licenses.txt']=txt(license);
 notes.push(...issues);
 const guide=['Сдвиг  ·  Перенос в InDesign','',
  'Распакуй весь архив, затем открой Sdvig.idml и сохрани его как .indd.',
  'Оставь папку Links рядом с документом. Если InDesign запросит связи, укажи папку Links в панели «Связи».',
  'Проверь шрифты, переносы строк, маски, наложения и переполнение фреймов. Сверь результат с PDF из редактора.',
  options.paragraphs===false?'Каждая строка находится в отдельном текстовом фрейме.':'Абзацы с одинаковым ритмом строк собраны во фреймы. Сложные надписи и наклонные строки остаются отдельными.',
  'Вылеты перенесены как настройки документа. Проверь продолжение иллюстраций за обрез.',
  'Колонцифры и оглавление перенесены в виде редактируемых надписей. Они не пересчитываются после добавления полос в InDesign.',
  options.photos===false?'По твоему выбору фотографии и растровая графика исключены из пакета.':'Изображения находятся в папке Links. Цветовое пространство PNG — RGB.',
  '',stats.pages+' полос, '+stats.frames+' текстовых фреймов, '+stats.images+' изображений.','',
  'Гарнитуры и начертания',...Array.from(names).sort(),
  'Пользовательские шрифты нужно установить отдельно. Встроенных шрифтов в пакете — '+stats.fonts+'.',
  ...(notes.length?['','Что дополнительно проверить',...notes]:[])];
 output['Readme.txt']=txt(guide.join('\n'));
 await progress(jobs.length,jobs.length);
 const zipped=fflate.zipSync(output,{level:0});
 return {blob:new Blob([zipped],{type:'application/zip'}),stats,notes}
}

