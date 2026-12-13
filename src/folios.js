// Eight editorial compositions. The input is a list of identified paragraphs
// and native pictures. Every object is consumed once, within its own leaf.
// All positions are relative to trim. All text measures use physical points.
function folioPalette(id){
 const [paper,ink,accent]=[
  ['#20110f','#ffefd8','#f4ca84'],['#292315','#fff9ec','#1cd4d2'],
  ['#86eb72','#14201a','#e8e8f0'],['#f5f6fa','#202630','#aac4e7'],
  ['#fbfaf7','#1c1d1b','#91866b'],['#fdfcf4','#27251e','#878374'],
  ['#f8f8f5','#242424','#949896'],['#fdfdfb','#202021','#65666b']
 ][id-60]||['#ffffff','#222222','#666666'];
 return {paper,ink,accent}
}
function folioPlate(g,w,h,s,id,level){
 const c=folioPalette(id);
 g.save();g.fillStyle=stageInk('#ffffff',c.paper,clamp(level));g.fillRect(0,0,w,h);
 g.restore()
}
function folioSupplement(id,base,s,env){
 const c=folioPalette(id),out=[];
 if(s.paper==='white')out.push({type:'rect',x:0,y:0,w:1,h:1,color:c.paper,background:true,generated:'shapes'});
 const imgs=base.images||[],lines=base.lines||[];
 const color=s.inkArt||s.mapDot||c.accent;
 for(const f of (imgs.length?imgs:lines.filter(l=>l.role==='head')).slice(0,12)){
  const x=f.x,y=Math.max(.005,f.y-.007);
  out.push({type:'line',points:[[x,y],[x+f.w,y]],stroke:.00085,color})
 }
 return out
}
function folioPlan({input,datas,s,env,opt,marks,blocksById,preferred,typical}){
 const id=opt.id,wide=env.wide,fw=wide?.5:1,level=clamp(opt.level,0,2);
 const leaf={w:env.page.w*fw,h:env.page.h},a=leaf.w/leaf.h,H=leaf.h;
 const override=(name,def)=>families.includes(name)?name:def;
 const serif='Literata',slant=override('Noto Serif Italic','Forum'),script=override('Sdvig Script','Forum'),mono='Anonymous Pro';
 const key=s.treeFlow?.keys||[],code=s.variant||0;
 const rnd=random32((code||key[0]||key[1]||key[4]||0)^Math.imul(0x4c725af,id+env.folio));
 const pick=k=>(key[k]||code||0)>>>0;
 const mix=opt.mixRhythms?.find(o=>o.id!==id);
 const blend=mix?.share??(s.a&&s.b&&s.a!==s.b?Math.min(s.mix,100-s.mix)/100:0);
 const mixid=mix?.id??(id===s.a?s.b:s.a);
 const safe=s.read==='on',over=clamp(level-1),base=clamp(level);
 const shift=(s.mapWarp??100)/100,beat=(s.mapType??100)/100;
 const axisX=((s.mapX??55)-55)/100,axisY=((s.mapY??46)-46)/100;
 const density=((s.mapDensity??100)-100)/100;
 const edge=((s.mapGrid??100)-100)/100;
 const photo=(s.mapScale??100)/100,route=(s.mapRoute??100)/100;
 const reach=clamp(base*(1.3-.3*base)*(1-.46*blend));
 const phase=clamp((reach-.11)/.89);
 const lineForce=clamp((.1+phase*.9)*beat*(safe?.44:1),0,1.7);
 const pale=folioPalette(id),dark=id<62,custom=s.paper&&s.paper!=='white';
 const paper=custom?livePaper(s):stageInk(dark?'#52463c':'#ffffff',pale.paper,base);
 const autoInk=custom?(graphicLight(paper)<.25?'#fffaf4':'#202020'):pale.ink;
 const ink=s.inkBody||s.mapInk||autoInk,color=s.inkHead||s.mapInk||autoInk;
 const accent=s.inkArt||s.mapDot||pale.accent;
 const display=s.inkHead||s.mapDot||(id===61?accent:color);
 const art=[],lines=[],images=[],frames=[];
 // The first tenth moves the original block grid as a unit. Preserve
 // all existing source rows until the first reflow.
 if(level<=.10&&!s.textEdits?.length&&!s.comps?.length&&!s.applyHead&&!s.applyBody&&!s.titles){
  const scale=1-.52*level;
  function place(q){
   const x=(wide?Math.floor(2*Math.min(.999,q.x+q.w*.5))*.5:0)+fw*(.44+axisX*.3);
   return livePlace(q,x*(1-scale),(.45+axisY*.3)*(1-scale),scale,scale)
  }
  for(const b of datas){
   if(b.role==='image'){images.push(place({...input.images[b.image],from:b.image}));continue}
   b.rows.forEach((i,rowNo)=>{
    const q=liveRun(input.lines[i],s,env.page,b.role);
    lines.push(place({...q,blockId:b.rows[0],rowNo}))
   })
  }
  return {lines,images,bands:[],frames,size:preferred,blocksById,marks,opt:{...opt,ink:'#181818',paper:livePaper(s),folioArt:[]}}
 }
 const perSide=wide?[0,1]:[env.side];
 const owner=b=>wide?+(b.x+b.w*.5>=.5):env.side;
 const countChars=blocks=>blocks.reduce((n,b)=>n+b.text.length,0);
 const amount=(q,p=1)=>clamp(q*p,0,1);
 const N=pick(0),K=pick(1),V=pick(2),O=key[5]||0;
 const allTxt=datas.filter(b=>b.role!=='image');
 const allPic=datas.filter(b=>b.role==='image');
 const article=allTxt.find(b=>b.head)?.text||allTxt[0]?.text||'';
 // preserve readability of the ink when an opaque background is disabled
 opt={...opt,paper,ink,folioArt:art};
 if(!custom)art.push({type:'rect',x:0,y:0,w:1,h:1,color:paper,generated:'shapes',background:true});
 for(const side of perSide){
  const startRows=lines.length,startPics=images.length,startArt=art.length,startFrames=frames.length;
  const left=wide?side*.5:0,recto=wide||env.spread?side===1:env.folio%2===1;
  const arr=datas.filter(b=>owner(b)===side);
  const pictures=arr.filter(b=>b.role==='image');
  const txt=arr.filter(b=>b.role!=='image'&&b.text.trim());
  if(O&&txt.length>1){
   const start=O%txt.length;
   txt.push(...txt.splice(0,start))
  }
  const room=clamp(.039+.023*edge+.034*(1-phase)-.009*over+(pick(4)?.014*(rnd()-.5):0),.014,.079);
  const axis=.5+axisX*.28,raise=axisY*.16+(1-phase)*.082*(recto?-1:1)+.036*(shift-1);
  const folio=Math.max(1,env.folio+(wide?side:0));
  const wideSlot=1-2*room;
  let serial=0;
  function decor(item){
   if(!(item.opacity>0))return;
   const q=livePlace(item,left,0,fw,1);
   if(!q.clip)q.clip=[left,0,fw,1];
   art.push(q)
  }
  const box=(x,y,w,h,paint,alpha=1)=>decor({type:'rect',x,y,w,h,color:paint,opacity:amount(alpha,Math.min(1,reach*1.35))});
  function pen(pts,w=.00074,c=accent,alpha=1){
   if(!route)return;
   decor({type:'line',points:pts,stroke:w*(.65+.35*route),color:c,opacity:amount(alpha,route*reach)})
  }
  function curve(points,width,c,alpha=1){
   const pts=[points[0]];
   for(let j=1;j+2<points.length;j+=3){
    const [p,q,r,t]=points.slice(j-1,j+3);
    for(let i=1;i<=22;i++){
     const z=i/22,v=1-z;
     pts.push([0,1].map(a=>v*v*v*p[a]+3*v*v*z*q[a]+3*v*z*z*r[a]+z*z*z*t[a]))
    }
   }
   pen(pts,width,c,alpha)
  }
  function label(text,x,y,w,h,font='Onest',paint=ink,align='left',alpha=1,weight=400,extra={}){
   if(s.noDup||s.hideAccents||!text||!w||h<=0)return;
   const t=layoutTextLine(String(text),{size:H*h,align,font,weight,color:paint},leaf,x,y,w);
   decor({...t,type:'text',opacity:amount(alpha,reach),...extra})
  }
  function rowBoxes(x,y,w,h,n,gap=.018){
   const col=(w-(n-1)*gap)/n;
   return Array.from({length:n},(_,i)=>[x+i*(col+gap),y,col,h])
  }
  function stackBoxes(x,y,w,h,n,gap=.016){
   const col=(h-(n-1)*gap)/n;
   return Array.from({length:n},(_,i)=>[x,y+i*(col+gap),w,col])
  }
  function grid(x,y,w,h,n,cols,gap=.012){
   if(!n)return [];
   const rows=Math.ceil(n/cols);
   return stackBoxes(x,y,w,h,rows,gap).flatMap((r,k)=>rowBoxes(...r,Math.min(n-k*cols,cols),gap))
  }
  function imageAt(b,f,v=.5,u=.5,alpha=1){
   if(!b||!f)return;
   const [x,y,w,h]=f;
   // Aspect ratios come from the placed PDF object, not a screenshot.
   const aspect=Math.max(.0001,b.w/fw/b.h);
   const k=clamp(.33+.67*photo-.22*(1-phase),.14,1)*(pick(3)?.78+.22*rnd():1);
   const dh=Math.min(h,w/aspect)*k,dw=dh*aspect;
   const ix=clamp(x+(w-dw)*clamp(u+axisX*.65),.002,Math.max(.002,.998-dw)),iy=clamp(y+(h-dh)*clamp(v+axisY*.63),.002,Math.max(.002,.998-dh));
   const p={...input.images[b.image],from:b.image,x:left+fw*ix,y:iy,w:fw*dw,h:dh,opacity:s.protectPhotos?1:alpha};
   images.push(p);
   return [ix,iy,dw,dh]
  }
  const cells=(list,boxes,v=.5,alpha=1)=>list.map((b,j)=>imageAt(b,boxes[j],v,.5,alpha));
  // Explicit manual corrections always win. Named font selections from the
  // typography panel apply to every matching run, including display titles.
  const measureBank=new Map();
  function fontFor(b,style){
   const head=b.head,edit=b.edit||{},customFace=head?s.applyHead||s.headFamily!=='Onest':s.applyBody||s.bodyFamily!=='Onest';
   const family=edit.font||(customFace?(head?s.headFamily:s.bodyFamily):style.font)||'Onest';
   const weight=edit.weight||(head?s.headWeight:s.applyBody&&s.bodyWeight)||style.weight||400;
   const tracking=edit.tracking??((style.track||0)+(head?(s.headSpace||0)+(s.headTrack||0)/10:0));
   const key=family+'$'+weight+'$'+tracking;
   if(!measureBank.has(key))measureBank.set(key,copyMeasure(family,weight,tracking));
   return {font:family,weight,tracking,align:edit.align||style.align||'left',color:edit.color||(head?s.inkHead:s.inkBody)||style.ink||(head?color:ink),measure:measureBank.get(key)}
  }
  // Solve one continuous story across as many frames as are available.
  // A failed trial is discarded whole. Nothing is clipped off the last frame.
  function set(blocks,slots,args={}){
   if(!blocks.length||!slots.length)return [];
   const {align='left',gravity=0,scale=1,face='Onest',line=1.16,space=.45,cap=.022,shape=0,headingRatio=1.28}=args;
   let ceiling=cap*(1-.17*density)*(1+over*.12)*(V?.83+(V%8)*.048:1);
   if(safe&&!args.show)ceiling=Math.min(ceiling,Math.max(.009,s.bodyPt/H));
   const info=blocks.map((b,j)=>{
    const spec=args.format?.(b,j)||{};
    const em=spec.ratio??(args.show?1:b.head?headingRatio:b.note?.83:1);
    const size=em*(b.head?(s.headScale||100)/100:1)*scale;
    const style=fontFor(b,{font:spec.font||face,weight:spec.weight||args.weight,align:spec.align||align,
     ink:spec.ink||args.ink,track:spec.track??args.track});
    const leading=(b.edit.leading?b.edit.leading/100:s.lead&&s.lead!==124&&!args.show?s.lead/100:spec.line||line);
    return {b,size,style,leading:Math.max(.72,leading*(1-.064*density)*(args.show||b.edit.leading||id===64?1:1+.065*(beat-1))),spec}
   });
   const start=serial;serial+=slots.length;
   // Interpolate actual frame boundaries before breaking any lines.
   const relief=(1-phase)*(.18+.065*shift);
   ceiling*=args.show?.49+.51*phase:.92+.08*phase;
   slots=slots.map(([x,y,w,h],j)=>{
    const squeeze=relief*(args.show?.28:.75)+Math.min(.175,Math.abs(shift-1)*.105);
    const alignX=clamp((j+side)%2?.83+axisX:.17+axisX);
    const v=(1-phase)*.084+Math.min(.11,Math.abs(axisY)*.14);
    return [x+w*squeeze*alignX,y+v*h*clamp(.5+axisY),w*(1-squeeze),h*(1-v)]
   });
   function trySet(size,write){
    const rows=[];let fi=0,o=0;
    for(const {b,size:em,style,leading,spec} of info){
     const edit=b.edit,px=edit.size?Math.min(edit.size/H,size*em*2.8):em*size;
     const step=px*leading;
     let j=0,cursor=0,sentence=0,sj=0;
     const span0=Math.max(1,Math.round((b.text.length*px*.51)/(a*slots[0][2])));
     let guard=0;
     while(cursor<b.tokens.length){
      if(++guard>b.tokens.length+1)return null;
      const pre=o&&!j?size*(spec.space??space):0;
      const f=slots[fi];
      if(!f)return null;
      if(o+pre+Math.max(step,px*1.02)>f[3]+1e-6){fi++;o=0;guard--;continue}
      const col=Math.min(f[2],edit.width?edit.width/fw:f[2]);
      let L=0,R=0;
      if(b.comp?.id){
       [L,R]=copyShape(b.comp,j%span0,span0,sentence,sj,span0)
      }else if(!args.show&&!edit.width){
       const k=K?((K%8)+60):id;
       const d=(shape+(K?.27:0))*lineForce;
       if(d>0)[L,R]=copyShape({id:k,amount:100*d},j%span0,span0,sentence,sj,span0);
       if(blend){
        const other=window.lineRhythm(mixid,j,span0,sentence,sj,span0);
        L=stageLerp(L,other[0],blend);R=stageLerp(R,other[1],blend)
       }
      }
      if(j===0)L+=edit.indent||0;
      const mx=1-Math.min(.77,Math.max(0,L+R)),lineWidth=col*mx;
      const result=breakWords(b.tokens,cursor,lineWidth*a/px,style.measure);
      if(write&&result.text.length){
       const ly=f[1]+o+pre+(edit.dy||0),lx=f[0]+Math.min(.7,L)*col+(edit.dx||0)/fw;
       const q=layoutTextLine(result.text,{...style,size:px*H},leaf,lx,ly,lineWidth,result.last,style.measure);
       Object.assign(q,{blockId:b.rows[0],chunk:b.chunk||0,rowNo:j,role:b.role,frameNo:start+fi,colX:f[0],colW:col,printLeading:100*leading});
       rows.push(q)
      }
      cursor=result.next;
      if(/[.!?…][»"]?$/u.test(result.text)){sj=0;sentence++}else sj++;
      o+=step+pre;j++
     }
    }
    return rows
   }
   let low=0,high=ceiling;
   if(trySet(high,false))low=high;
   else for(let i=0;i<12;i++){
    const p=(low+high)*.5;
    if(trySet(p,false))low=p;else high=p
   }
   if(!low)return [];
   const rows=trySet(low,true);
   for(const [i,f] of slots.entries()){
    frames.push([left+fw*f[0],f[1],fw*f[2],f[3]]);
    const part=rows.filter(q=>q.frameNo===start+i);if(!part.length)continue;
    const last=part.at(-1),dy=(f[1]+f[3]-last.y-last.h)*(Array.isArray(gravity)?gravity[i]||0:gravity);
    for(const q of part){
     q.y+=dy;q.baseline+=dy;
     lines.push({...q,x:left+q.x*fw,w:q.w*fw,frameX:left+q.frameX*fw,frameW:q.frameW*fw,colX:left+q.colX*fw,colW:q.colW*fw})
    }
   }
   return rows
  }
  function groups(blocks,n){
   if(n<=1)return [blocks];
   const parts=Array.from({length:n},()=>[]),cost=blocks.map(b=>b.text.length+36);
   let left=cost.reduce((a,b)=>a+b,0),k=0,sum=0;
   for(const [j,b] of blocks.entries()){
    const goal=left/(n-k);
    if(k<n-1&&sum>0&&(sum+cost[j]*.54>goal||blocks.length-j<=n-1-k)){left-=sum;k++;sum=0}
    parts[k].push(b);sum+=cost[j]
   }
   return parts
  }
  function columnGroups(blocks,slots,args){
   const grouped=groups(blocks,slots.length);
   return grouped.flatMap((p,i)=>set(p,[slots[i]],{...args,gravity:Array.isArray(args.gravity)?args.gravity[i]:args.gravity}))
  }
  const splitTitle=(items,split=false)=>{
   const head=items.find(b=>b.head)||items.find(b=>!b.note)||items[0];
   if(!head)return [[],[]];
   const rest=items.filter(b=>b!==head);
   if(!head.head&&head.tokens.length>12&&split){
    let n=head.tokens.findIndex((w,i)=>i>0&&i<11&&/[,.!?;:…]$/u.test(w))+1||2;
    const part=(a,b)=>({...head,chunk:a,tokens:head.tokens.slice(a,b),text:head.tokens.slice(a,b).join(' ')});
    rest.unshift(part(n));return [[part(0,n)],rest]
   }
   return [[head],rest]
  };
  const baseX=room+(.5-axis)*.16,run=1-room-baseX;
  const total=pictures.length,native=txt.length,justPhotos=total&&!native;
  const vary=pick(0)?[0,.045,-.038,.022][pick(0)%4]:0;
  const deck=clamp(.275+raise+vary+.095*(photo-1)-edge*.045+(1-phase)*.132,.135,.53);
  if(id===67){
   const opposite=wide?allPic.some(b=>owner(b)!==side):env.oppositePhotos;
   if(!typewriterLeaf({s,leaf,side,fw,left,recto,txt,pictures,phase,over,ink,accent,safe,axisX,axisY,
    shift,beat,edge,density,route,photo,blend,mixid,N,K,V,input,images,lines,frames,fontFor,decor,opposite}))return null;
   continue
  }
  if(justPhotos){
   const parts=[2,2,2,1,4,1,1,2][id-60];
   const cols=Math.min(total,Math.max(1,parts+Math.round(vary*18)));
   const h=[.78,.62,.92,.81,.38,.865,.47,.63][id-60];
   const start=[.106,.169,.034,.064,.042,.055,.043,.153][id-60];
   const w=wideSlot*[.94,.95,1,.88,1,.67,.56,.65][id-60],x=room+(wideSlot-w)*(id===66?.94:.5);
   if(id===63)box(room,.036,wideSlot*.53,.89,accent,.65);
   const placed=cells(pictures,grid(x,start,w,h,total,cols,Math.min(.016,.2/total)),id===64?0:.5);
   if(id===64||id===65)for(const [i,p] of placed.entries())label(String(i+1).padStart(2,'0'),p[0],p[1]+p[3]+.002,p[2],.0125,serif);
   if(id===66)curve([[x,start],[.041,start],[room,.89],[x,.901]],.00083,ink,.81)
  }
  else if(id===60){
   // Interview. The first page is an exchange of voices in unequal
   // columns. The second opens up into two statements and a large folio.
   const [lead,more]=splitTitle(txt,true);
   const asNum=marks.filter(b=>owner(b)===side).flatMap(b=>b.rows.map(i=>input.lines[i].text)).find(t=>/^\s*\d{1,4}\s*$/.test(t));
   const inner=clamp(room+.009+axisX*.026,.022,.098),W=1-inner*2;
   const full=!!(recto^(N%3===1)),L=clamp(.43+.09*vary*10+.065*axisX,.378,.49);
   const gap=.029+edge*.006,R=W-L-gap;
   const headline=more.filter(b=>b.head&&b.text.length<100);
   const second=headline.at(-1),kicker=headline.length>1?headline[0]:null;
   const rest=more.filter(b=>b!==second&&b!==kicker);
   const body=countChars(rest);
   const hstyle={face:serif,show:true,line:1.025,align:'center',track:-3.2,gravity:.45};
   const editorial={face:'Onest',line:1.13,space:.68,track:-.96,shape:.055,headingRatio:1.62,cap:.023,
    format:b=>b.head?{font:serif,track:-3.1,line:1.052,ratio:1.6}:b.note?{line:1.11,ratio:.94}:{}};
   function trace(row){
    if(!row||!route)return;
    const x=row.x-.004,y=row.baseline+.14*row.px,w=row.w+.008;
    curve([[x,y+.001],[x+w*.22,y-.004],[x+w*.52,y+.004],[x+w,y-.001]],.0014,ink,.86)
   }
   // The pen follows a gesture across a measured blank, never the body.
   function hand(x,y,w,h){
    if(!route||safe)return;
    const pts=[[0,.74],[.13,-.37],[.135,1.06],[.216,.504],[.245,.26],[.112,.165],[.157,.664],[.228,1.34],[.404,-.25],[.449,.486],[.465,.729],[.339,.679],[.404,.43],[.477,.162],[.577,.942],[.689,.386],[.792,-.128],[.657,-.046],[.698,.41],[.758,1.08],[.90,-.04],[1,.784]];
    curve(pts.map(([u,v])=>[x+u*w,y+v*h]),.00116,ink,.76)
   }
   const foot=.943;
   if(!full){
    const X=inner+L+gap;
    const top=.036+(kicker?.061:.008),hh=clamp(.145+.079*phase+vary*.68+(body<640?.053:0),.124,.287);
    if(kicker)set([kicker],[[inner+.004,.018,L-.025,.067]],{face:script,show:true,cap:.06,gravity:.58,line:1.01});
    const head=set(lead,[[inner,top,L,hh]],{...hstyle,cap:.091,gravity:.12,align:'left'});
    trace(head.at(-1));
    const start=Math.min(top+hh+.009,(head.at(-1)?.y+head.at(-1)?.h||top+hh)+.016);
    const qu=second?clamp(.175+.118*phase+vary-.044*edge,.137,.351):0;
    const ty=foot-qu-.057;
    if(second)set([second],[[inner,ty,L,qu]],{...hstyle,cap:.075,gravity:.82,align:'left'});
    const ih=total?clamp(.123+.036*phase+.061*(photo-1)+.016*Math.min(3,total-1),.091,.303):0;
    const slots=[[inner,start,L,ty-start-.017],[X,.042,R,foot-.045-ih-(total?.012:0)]];
    const passage=set(rest,slots,{...editorial,cap:.024});
    const note=passage.findLast(q=>q.colX===passage.at(-1).colX);
    if(note&&note.y+note.h<foot-ih-.018)trace(note);
    if(total){
     const n=Math.max(1,Math.min(3,Math.ceil(total/2)));
     const targets=total===2?rowBoxes(X,foot-ih,R,ih,2,.009):grid(X,foot-ih,R,ih,total,n,.012);
     if(total===2){
      const k=clamp(pictures[0].w/pictures[0].h/(pictures[0].w/pictures[0].h+pictures[1].w/pictures[1].h),.31,.69);
      targets[0][2]=(R-.009)*k;targets[1][0]=X+targets[0][2]+.009;targets[1][2]=R-.009-targets[0][2]
     }
     cells(pictures,targets,1)
    }
    hand(inner-.017,.886,L+.021,.061)
   }else{
    const punch=second||kicker;
    if(kicker&&second)rest.unshift(kicker);
    const h=clamp(.17+.075*phase+vary*.6+raise*.4,.135,.28),y=.028;
    const iw=total?clamp(.21+.047*Math.min(2,total-1)+.06*(photo-1),.16,.391):0;
    const head=set(lead,[[inner,y,W-iw-(total?.02:0),h]],{...hstyle,cap:.124,gravity:.15});
    if(total)cells(pictures,grid(1-iw-inner,y,iw,h,total,Math.max(1,Math.ceil(total/3)),.008),1);
    const mid=clamp(.44+.072*raise+.38*vary-.052*(1-phase),y+h+.09,.51);
    const h2=punch?clamp(.097+.048*phase,.081,.159):0;
    const down=clamp(.89-.143*phase+.019*edge+(body>2350?.055:0),.734,.914);
    const shy=body>1500?.031:.064;
    const prose=punch?[[inner,y+h+shy,W,mid-y-h-shy-.009],[inner,mid+h2+.012,W,down-mid-h2-.023]]:[[inner,y+h+shy,W,down-y-h-shy-.016]];
    if(punch)set([punch],[[inner+.023,mid,W-.046,h2]],{...hstyle,cap:.072,gravity:.5});
    const [a1,a2]=groups(rest,2);
    const ratio=countChars(a1)/(body||1);
    const opti={...editorial,cap:.023,gravity:.45,space:.36};
    if(punch&&ratio>.29&&ratio<.69&&a2.length){
     set(a1,[prose[0]],opti);set(a2,[prose[1]],opti)
    }else set(rest,prose,opti);
    hand(inner+.008,y+h-.001,W*.62,shy-.006);
    if(!safe&&route){
     const d=.95-down,S=inner+.048;
     box(S,down,W-.048,d,'#b09260',.12);
     const glyph=lead[0]?.text?.split(/\s+/u).find(t=>t.length>3&&t.length<14);
     if(glyph)label(glyph,S+.006,down-.01,W*.916,d*1.06,script,ink,'left',.63*route);
     curve([[S-.055,down+d*.86],[S+.09,down+d*1.31],[S+.166,down-.04],[S+.25,down+d*.16],[S+.34,down+d*.28],[S-.03,down+d*.86],[S+.3,down+d*.69],[S+.46,down+d*.61],[.749,down+d*.11],[.92,down+d*.47]],.002,ink,.68)
    }
    label(asNum||String(folio),.372,down+.009,.607,.95-down+.021,'Onest',accent,'right',1,300)
   }
   box(0,.962,1,.038,'#a08555',.135);
  }
  else if(id===61){
   // Let a real short title and the running section number take over
   // opposite ends of the cover. The material is still in the text layer.
   const num=txt.find(b=>/^\d{1,4}[.)]?$/u.test(b.text.trim()));
   const title=txt.find(b=>b!==num&&b.head&&b.text.length<=68)||txt.find(b=>b!==num&&!b.note)||txt[0];
   const rest=txt.filter(b=>b!==title&&b!==num);
   const part=(b,u,v)=>({...b,chunk:u,tokens:b.tokens.slice(u,v),text:b.tokens.slice(u,v).join(' ')});
   let lead=title;
   if(title.tokens.length>4&&title.text.length>28&&!title.edit.size){
    const cut=title.tokens[0].length<4?3:2;
    lead=part(title,0,cut);rest.unshift(part(title,cut))
   }
   const sub=rest.find(b=>b.head&&b.text.length<60)||rest.find(b=>b.text.length>12&&b.text.length<48)||rest[0];
   const sec=num&&num!==title?num:sub;
   let lower=sec;
   if(sec&&sec!==num&&sec.tokens.length>1&&!sec.edit.size){
    const j=sec.tokens[0].length<4&&!sec.tokens[0].endsWith(':')&&sec.tokens.length>2?2:1;
    lower=part(sec,0,j);
    rest.splice(rest.indexOf(sec),1);rest.splice(Math.max(1,rest.length-2),0,part(sec,j))
   }else if(sec&&rest.includes(sec))rest.splice(rest.indexOf(sec),1);
   const [top,bottom]=groups(rest,2);
   if(lower&&sec!==lower&&sec!==num){
    const suffix=rest.find(q=>q.rows===sec.rows);
    if(suffix){for(const p of [top,bottom])if(p.includes(suffix))p.splice(p.indexOf(suffix),1);bottom.unshift(suffix)}
   }
   const w=1-2*room,many=countChars(rest)>1040;
   const up=clamp(.162+raise*.3+.018*(N%3)+.058*(1-phase)+(many?.044:0),.135,.285);
   const down=clamp(.876+raise*.14-.029*edge-(many?.079:0),.764,.906);
   const ih=total?clamp(.118+.055*(1-phase)+.036*(photo-1)+.012*(total>5),.078,.204):0;
   const center=clamp((up+down)/2+.025+vary*.66+axisY*.052,up+ih*.5+.104,down-ih*.5-.095);
   const topY=center-ih*.5,bottomY=center+ih*.5;
   function textTier(list,y,h,gravity){
    set(list,rowBoxes(room+.01,y,w-.02,h,countChars(list)>742?2:1,.024),{face:'Onest',gravity,cap:.0172,
     line:1.099,track:-1.55,space:.17,shape:0,format:(b,k)=>({ratio:1,weight:400,align:k===0&&b.text.length<50?'center':'left'})})
   }
   const headMark=marks.filter(b=>owner(b)===side&&b.y<.1).reduce((y,b)=>Math.max(y,b.y+b.h+.007),.023);
   textTier(top,headMark,up-headMark,1);
   textTier(bottom,down,.961-down,0);
   function flourish(b,y,h,numeric=false){
    if(!b)return;
    const inset=.043-.021*phase;
    const w=1-2*inset;
    const short=numeric&&b.text.length<4;
    const tokenList=b.tokens.slice();
    if(tokenList.length>1&&/^\d+[.)]?$/u.test(tokenList[0]))tokenList.splice(0,2,tokenList.slice(0,2).join(' '));
    const rows=set([{...b,tokens:tokenList}],[[inset,y,w,h]],{show:true,cap:h*1.04,face:script,ink:display,gravity:.46,line:1.01,align:short?(recto?'right':'left'):'center'});
    if(!rows.length||b.edit.width||b.edit.font||b.edit.align||b.edit.dx||b.edit.size||s.applyHead||s.headFamily!=='Onest')return;
    const runs=lines.slice(-rows.length);
    const t=clamp((.38+.62*phase+.22*over)*route,0,1);
    // Account for script overhangs, even when a descending stroke
    // extends well outside the em. Keep side bearings at the fold.
    const g=canvas(2,2).getContext('2d');
    const ty=numeric?bottomY+.017:up+.012,by=numeric?down-.013:topY-.017;
    const slot=(by-ty)/runs.length;
    for(const [i,q] of runs.entries()){
     g.font=fontCSS(faceFor(q.font,q.weight),100);
     const m=g.measureText(q.text),last=g.measureText(Array.from(q.text).at(-1));
     // Mixed alphabets can report bounds for only one script run.
     const ll=m.actualBoundingBoxLeft||0,rr=Math.max(m.actualBoundingBoxRight||0,m.width,m.width-last.width+(last.actualBoundingBoxRight||0));
     const inkW=(ll+rr)/Math.max(1,m.width);
     const above=Math.max(.34,m.actualBoundingBoxAscent/100||.69);
     const below=Math.max(.022,m.actualBoundingBoxDescent/100||0);
     const size=Math.min(q.px,slot/(above+below));
     const extent=Math.min(.943/inkW,q.w/fw*(short?1.63:2.36))*(.75+.25*route);
     const reach=Math.min(.957,stageLerp(Math.min(q.w/fw,.943/inkW),extent,t));
     const xc=short?(recto?.93-reach*inkW*.5:.07+reach*inkW*.5):.5;
     const x=clamp(xc-reach*inkW*.5+ll*reach/Math.max(1,m.width),.014,Math.max(.014,.986-reach));
     q.baseline=ty+slot*(i+.5)+(above-below)*size*.5;
     // Store real ink bounds for selection, not the nominal em.
     q.y=q.baseline-above*size;q.px=q.fontSize=size;q.h=size*(above+below);
     q.x=left+fw*x;q.sx=reach*a/(size*m.width/100);q.w=reach*fw;q.frameX=q.x;q.frameW=q.w
    }
   }
   flourish(lead,up-.018,topY-up+.01);
   if(lower)flourish(lower,bottomY+.005,down-bottomY+.006,true);
   if(total){
    const inset=clamp(.105+.047*phase+.036*edge+.065*axisX,.047,.287);
    const cols=Math.min(total,Math.max(1,(N%2?3:5)));
    const ww=1-2*inset;
    cells(pictures,grid(inset,topY,ww,ih,total,cols,.007))
   }
   const edgeX=recto?.984:.005;
   box(edgeX,0,.011,center,'#ffe955',.97);
   pen([[edgeX+.005,center+.018],[edgeX+.005,.988]],.00092,ink,.78)
  }
  else if(id===62){
   // Each poster keeps its original aspect ratio. The empty space inside
   // a shorter row belongs to the caption and therefore remains green.
   const P=clamp(.028+.019*edge+.074*(1-phase),.017,.11);
   const W=1-P*2,slot=clamp(.021+.047*phase+.032*(shift-1)+.025*over,.014,.135);
   const slotX=clamp(.5+axisX*.28+vary,.35,.65);
   const split=(b,i,j=b.tokens.length)=>{
    const tokens=b.tokens.slice(i,j);
    return {...b,chunk:(b.chunk||0)+i,tokens,text:tokens.join(' ')}
   };
   const excerpt=(list,where,max=31)=>{
    const q=where?list.findLast(b=>!b.note)||list.at(-1):list.find(b=>b.head)||list.find(b=>!b.note)||list[0];
    if(!q)return [[],list];
    if(where&&!q.head&&q.tokens.length>6){
     let j=q.tokens.length-1;
     while(j>0&&q.tokens.slice(j-1).join(' ').length<=max+5){
      if(q.tokens.slice(j).join(' ').length>14&&/[,.!?;—…]$/u.test(q.tokens[j-1]))break;
      j--
     }
     if(j&&j+1<q.tokens.length)return [[split(q,j)],list.flatMap(b=>b===q?[split(q,0,j)]:[b])];
    }
    let k=1;
    if(q.head&&q.text.length<64)k=q.tokens.length;
    else while(k<q.tokens.length&&q.tokens.slice(0,k+1).join(' ').length<=max&&
     !(k>=2&&/[,!.?…]$/u.test(q.tokens[k-1])))k++;
    const body=list.flatMap(b=>b!==q?[b]:k===b.tokens.length?[]:[split(b,k)]);
    return [[split(q,0,k)],body]
   };
   const base=clamp(.055*axisY+vary*.25,-.047,.047),copy=countChars(txt);
   const gridPage=total&&(!recto&&total>=2||total>=4);
   const order=pictures.slice();if(N%2)order.reverse();
   // Sort taller works into the first pair. A pair of short horizontal
   // prints can hang one above the other within a single poster position.
   if(phase<.387){
    // The score starts as an open list. Only the first image row and
    // the title share the same line. The green gutter is still narrow.
    const [lead,story]=excerpt(txt,false,gridPage?30:49);
    const shelf=total?clamp(.18+.38*phase+.05*(photo-1),.15,.37):0;
    const y=.078+.095*phase,headH=clamp(.138+.23*phase+base,.095,.261);
    if(total)cells(order,grid(P,y,W,shelf,total,Math.min(total,4),.017),1);
    const top=y+shelf+.013;
    box(P,top,W,headH,s.mapDot||'#f3f3f5',clamp(.84*route));
    set(lead,[[P+.012,top+.004,W-.024,headH-.009]],{face:serif,show:true,line:1.02,track:-3.5,cap:.125,align:recto?'right':'left',gravity:.46});
    set(story,rowBoxes(P,top+headH+.016,W,.935-top-headH,copy>580?2:1,.021),{face:'Onest',cap:.023,line:1.128,shape:.06,space:.4})
   }else if(gridPage){
    const strip=total===2;
    const columns=strip?1:2;
    const tall=p=>p.h*fw/p.w;
    order.sort((a,b)=>tall(b)-tall(a));
    const count=columns*2,stacks=Array.from({length:count},()=>[]);
    for(const [i,b] of order.entries()){
     const pos=i<count?i:stacks.reduce((k,arr,j)=>arr.reduce((a,p)=>a+tall(p),0)<stacks[k].reduce((a,p)=>a+tall(p),0)?j:k,0);
     stacks[pos].push(b)
    }
    if(N%2)stacks.reverse();
    const headTake=excerpt(txt,false,30),head=headTake[0],body=headTake[1];
    const pull=clamp(.33-.000055*(copy-1050)+.031*(photo-1)-.049*(1-phase),.16,.36);
    const line1=.018+pull+base,line2=.954-pull+base;
    const posterRow=(r,y,h)=>{
     const pairs=rowBoxes(P,y,W,h,columns,slot);
     for(const [j,p] of pairs.entries()){
      const group=stacks[r*columns+j],sum=group.reduce((n,b)=>n+tall(b),0),gap=Math.min(.007,p[3]*.14/group.length);
      const z=Math.min((p[3]-gap*(group.length-1))/sum,p[2]);
      let yy=p[1]+(p[3]-z*sum-gap*(group.length-1))*(r?1:0);
      for(const b of group){
       imageAt(b,[p[0],yy,p[2],Math.max(.001,z*tall(b))],r,columns===1?.5:.28+.44*j);
       yy+=z*tall(b)+gap
      }
     }
    };
    posterRow(0,.018,line1-.018);posterRow(1,line2,.954-line2);
    const center=line2-line1;
    const titleH=head.length?clamp(center*(.32+.11*(route-1)),.064,.14):0;
    const centerY=line1+.008;
    const copyBand=center-titleH-.031;
    const [hi,lo]=groups(body,2);
    const note={face:'Onest',line:1.113,track:-.8,cap:.017,space:.32,shape:.05,headingRatio:1.2};
    if(hi.length&&lo.length&&Math.max(countChars(hi),countChars(lo))<1.82*Math.min(countChars(hi),countChars(lo))){
     const splitH=copyBand*countChars(hi)/Math.max(1,countChars(body));
     set(hi,rowBoxes(P,centerY,W,splitH,2,slot),{...note,gravity:0});
     set(head,[[P,centerY+splitH+.006,W,titleH]],{show:true,face:serif,cap:.079,gravity:.43,align:'center',line:1.01,track:-4.5});
     set(lo,rowBoxes(P,centerY+splitH+titleH+.014,W,copyBand-splitH,2,slot),{...note,gravity:1})
    }else{
     set(head,[[P,centerY,W,titleH]],{show:true,face:serif,cap:.084,gravity:.46,align:'center',line:1.01,track:-4.5});
     set(body,rowBoxes(P,centerY+titleH+.009,W,copyBand,2,slot),{...note,gravity:.5})
    }
   }else{
    // Two pieces of paper in each tier share a title across the bare seam.
    // Lift the actual opening phrase of a paragraph, retaining its row key.
    const opening=!total&&txt.length===2&&txt[0].head&&copy<250;
    const [upper,rest]=opening?[[txt[0]],[txt[1]]]:excerpt(txt,false,49),[lower,story]=opening?[rest,[]]:excerpt(rest,true,40);
    const masthead=marks.filter(b=>owner(b)===side&&b.y<.12);
    const reserve=masthead.reduce((n,b)=>Math.max(n,b.y+b.h+.014),.0);
    const need=clamp((copy-750)/2350);
    const top=clamp((opening?.495:.337)-.102*need+base-.046*(1-phase),.182,.52);
    const bottom=clamp((opening?.556:.648)+.128*need+base+.041*(1-phase),.543,.824);
    const white=s.mapDot||s.inkArt||'#f1f1f5',pad=Math.max(.015+.012*(1-phase),reserve);
    for(const [y,h] of [[pad,top-pad],[bottom,.985-bottom]]){
     box(P,y,slotX-P-slot*.5,h,white,clamp(route));
     box(slotX+.5*slot,y,1-P-slotX-slot*.5,h,white,1)
    }
    const poster={show:true,face:serif,line:1.008,align:'center',track:-4.2,cap:.114,gravity:.46};
    set(upper,[[P+.011,pad+.003,W-.022,top-pad-.011]],poster);
    set(lower,[[P+.011,bottom+.006,W-.022,.952-bottom]],{...poster,gravity:.53,face:opening?slant:serif});
    const rowH=bottom-top;
    const canFloat=total>0;
    const pictureH=canFloat?clamp(.122+.025*phase+.06*(photo-1)-.028*need,.075,rowH*.42):0;
    const x=P+.005,topY=top+.008,leadH=canFloat?pictureH:clamp(rowH*.22,.052,.127);
    const middleY=topY+leadH+.01;
    const segment=story.slice(),sub=[];
    for(const [j,b] of segment.entries()){
     if(b.note||b.tokens.length<5)continue;
     let k=1;
     while(k<b.tokens.length&&b.tokens.slice(0,k+1).join(' ').length<=65&&!(k>2&&/[.!?;…]$/u.test(b.tokens[k-1])))k++;
     sub.push(split(b,0,k));segment[j]=split(b,k);break
    }
    const pictureSpace=canFloat?(sub.length?clamp(.195*total,.22,.54):W):0;
    if(total){
     const v=grid(P,topY,pictureSpace,pictureH,total,total,.009);
     cells(order,v,.5)
    }
    if(sub.length){
     const xx=x+pictureSpace+(canFloat?.015:0),ww=1-xx-P;
     const shape={show:true,face:phase>.74?slant:serif,cap:.054,track:-2.5,line:1.024,align:'center',gravity:.5};
     set(sub,[[xx,topY,ww,leadH]],shape)
    }
    set(segment,rowBoxes(P,middleY,W,bottom-middleY-.009,copy>2650?3:2,Math.min(.04,slot)),{
     face:'Onest',line:1.103,cap:.019,track:-.65,shape:.06,space:.38,gravity:.46,headingRatio:1.2})
   }
  }
  else if(id===63){
   // The fold belongs to the paper, the giant two-storey title to the type.
   const mid=clamp(.5+axisX*.36+vary,.26,.74);
   const paleInk=s.mapDot||s.inkArt||'#aec9ef',under=recto?'#f4f5fa':'#e1e8f3';
   const shade=clamp(.55*route,0,1);
   const split=clamp(.44+raise*.46+vary,.34,.575);
   const paperEdge=clamp(.025+.019*edge+.062*(1-phase),.012,.101);
   const X=paperEdge,W=1-X*2;
   const feature=recto||!wide&&!env.spread&&total<2;
   const [lead,body]=splitTitle(txt,true);
   const copy=countChars(txt);
   const leadText=lead[0]?.text||article;
   const terms=text=>(text.match(/[\p{L}]{3,}/gu)||[]).filter(t=>!/^(для|или|чтобы|его|она|они|как|это|когда|чем|так|при|который|если|этот|эти|без|над|под|уже|the|and|not|for|from)$/iu.test(t));
   const candidates=terms(leadText),best=words=>words.sort((a,b)=>Math.abs(a.length-5)-Math.abs(b.length-5))[0];
   const term=s.headWord||best(candidates.filter(w=>w.length<=8))||best(terms(txt.map(b=>b.text).join(' ')))||best(candidates)||leadText.match(/[\p{L}\p{N}]+/u)?.[0]||'';
   const word=term.toLocaleUpperCase('ru').replace(/[^\p{L}\p{N}]/gu,'');
   const initial=article.match(/[\p{L}\p{N}]/u)?.[0]||'';
   const big=(str,x,y,w,h,weight,paint,opacity,font='Onest')=>{
    if(!str)return;
    const px=h/.712,nat=copyMeasure(font,weight,0)(str);
    label(str,x,y-.108*px,w,px,font,paint,'left',opacity,weight,{sx:w*a/Math.max(.001,nat*px),w})
   };
   box(0,0,1,1,under,.87);
   box(recto?.795:0,.001,recto?.205:mid,.998,paleInk,(recto?.23:.95)*shade);
   box(.003,.01,1-.006,.98,'#ffffff',.16*shade);
   box(mid-.026,0,.025,1,'#ffffff',.72*shade);
   box(mid+.003,0,.018,1,'#ffffff',.55*shade);
   pen([[mid,.006],[mid,.994]],.00121,paleInk,.54);
   if(phase<.46){
    const band=clamp(.105+.32*phase+.5*vary,.114,.311);
    const top=.064+(recto?.006:.041),shelf=total?.19:.001;
    if(feature&&word&&!s.noDup&&!s.hideAccents&&route){
     big(word,X,top,W,band,100,color,1,'Onest')
    }else set(lead,[[X,top,W,band]],{face:serif,track:-3.9,show:true,cap:.082,align:'center',gravity:.5,line:1.033});
    if(total)cells(pictures,grid(X,top+band+.016,W,shelf,total,Math.min(total,4),.01),.5);
    const y=top+band+shelf+.035;
    set(feature&&word&&!s.noDup&&!s.hideAccents&&route?txt:body,rowBoxes(X,y,W,.94-y,2,.026),{face:serif,cap:.022,line:1.16,space:.43,track:-1.6,
      format:(b,i)=>({font:i%2===1?slant:serif})})
   }else if(!feature){
    const bodyChars=countChars(body);
    const h=clamp(.224+raise*.45+.038*(1-phase)-.000039*bodyChars,.117,.309);
    const air=clamp(.162*phase+.042-.000037*bodyChars,.038,.203);
    big(initial.toUpperCase(),-.071,.032,.96,.84,800,'#ffffff',shade*.98);
    const leadOpts={show:true,face:serif,cap:.081,gravity:.07,line:1.005,align:'center',track:-4.2};
    set(lead,[[X,.022,W,h]],leadOpts);
    if(total){
     const ph=clamp(.22*photo,.095,.335);
     const top=h+.041;
     cells(pictures,grid(X,top,W,ph,total,Math.min(4,total),.009),.5);
     set(body,[[X,top+ph+.023,W,.918-top-ph]],{face:serif,cap:.034,align:'center',line:1.065,space:1.45,track:-2.9,
      format:(b,i)=>({font:i%2?slant:serif,ratio:1})})
    }else{
     const middle=h+air+.01,rest=[],outro=[];
     for(const b of body){
      let k=0;
      while(k<b.tokens.length){
       let end=k+1;while(end<b.tokens.length&&(end-k<3||!/[!.?…]$/u.test(b.tokens[end-1])))end++;
       const tokens=b.tokens.slice(k,end);
       const next={...b,chunk:(b.chunk||0)+k,tokens,text:tokens.join(' ')};
       if(b===body.at(-1)&&end===b.tokens.length&&k&&bodyChars>330)outro.push(next);
       else rest.push(next);
       k=end
      }
     }
     const footer=outro.length?clamp(.075+.00037*countChars(outro),.092,.171):0;
     const restW=W-.029;
     set(rest,[[X+.014,middle,restW,.961-middle-footer]],{face:serif,cap:.047,track:-3.2,align:'center',line:1.05,gravity:.44,
      format:(b,i)=>({font:i%3===1?slant:serif,ratio:i%4===2?1.11:1,space:!b.chunk?.95:0})});
     if(outro.length)set(outro,[[X,.974-footer,W,footer-.012]],{face:slant,cap:.041,track:-2.7,align:'center',line:1.04,gravity:.64})
    }
   }else{
    const crease=clamp(.499+raise*.41+vary+.22*(1-phase),.4,.632);
    const interval=clamp(.187+.000117*copy+.032*(1-phase),.182,.531);
    const top=crease-interval*.5,bottom=crease+interval*.5;
    const margin=.026+(1-phase)*.137,th=clamp(.98+.063*over,.76,1);
    const face=s.applyHead?s.headFamily:'Onest',weight=s.headWeight||100;
    const giant=word.length>=2&&!s.noDup&&!s.hideAccents&&!!route;
    if(giant){
     const cut=clamp(Math.ceil(word.length/2)+(phase<.766?1:0),1,word.length-1);
     big(word.slice(0,cut),margin,.006,1-2*margin,(top-.016)*th,weight,color,1,face);
     big(word.slice(cut),margin,bottom+.006,1-2*margin,(.974-bottom)*th,weight,color,1,face)
    }else{
     set(lead,[[X,.019,W,top-.028]],{show:true,face,weight,track:-4,cap:.14,align:'center',line:1.01,gravity:.5})
    }
    const contents=giant?txt:body;
    const pictureW=total?clamp((.271+total*.042)*(.68+.32*photo),.194,.445):0;
    const gap=pictureW?.022:0;
    const midW=W-pictureW-gap;
    const half=giant?interval-.015:.945-top;
    if(total){
     const right=N%2;
     const Ximg=right?X+W-pictureW:X;
     cells(pictures,grid(Ximg,top+.007,pictureW,half,total,Math.max(1,Math.ceil(total/3)),.009),.5)
    }
    const Xtype=X+(N%2?0:pictureW+gap);
    set(contents,rowBoxes(Xtype,top+.006,midW,half,countChars(contents)>880?2:1,.019),{
     face:serif,cap:.026,line:1.12,track:-1.55,space:.64,gravity:.5,shape:.05,
     format:(b,j)=>({font:b.head?'Onest':j%2?serif:slant,ratio:b.head?1.25:1,weight:b.head?500:400})})
   }
  }
  else if(id===64){
   // A shelf is dimensioned from the actual images. Equal heights rather
   // than equal widths give every print a natural edge, without cropping.
   const list=pictures.slice().sort((p,q)=>p.x-q.x||p.y-q.y);
   const factor=clamp(.5+.5*photo,.35,1.6);
   const pad=clamp(.014+.018*edge+.045*(1-phase),.005,.08);
   const belt=1-2*pad,foot=.945-.025*(1-phase),first=.009+.046*(1-phase);
   const prior=wide?allPic.filter(b=>owner(b)<side).length:env.spread&&side?(env.previousPhotos||0):0;
   const numberAt=(j,p)=>route&&label(String(j+1+prior).padStart(2,'0'),p[0],p[1]+p[3]+.006,p[2],.0182*clamp(.55+.45*route,.55,1.35),serif,ink,'left',clamp(route),500);
   const load=countChars(txt);
   if(total&&phase<.39){
    const rail=clamp((.211+axisX*.12+phase*.351)*factor,.131,.496);
    const rx=recto?1-pad-rail:pad,tx=recto?pad:pad+rail+.036;
    const w=belt-rail-.036;
    const photos=cells(list,grid(rx,.053,rail,.835,total,Math.max(1,Math.ceil(total/5)),Math.min(.038,.53/total)),.5);
    photos.forEach((p,j)=>numberAt(j,p));
    set(txt,rowBoxes(tx,.055,w,foot-.061,load>1830||N%2?2:1,.032),{face:serif,cap:.0185,line:1.19,shape:.05,gravity:phase,space:.79});
    continue
   }
   const layers=Math.max(Math.ceil(Math.sqrt(total/5)),total>1&&phase<.78?2:1);
   const n=Math.ceil(total/layers)||1, rowGap=Math.min(.042,.17/layers);
   let y=first,aligned=[];
   const maxHeight=clamp((.284+vary+axisY*.11+(1-phase)*.047+.047*(photo-1)-Math.max(0,load-2100)*.000046),
     .169,.395)+(layers>1?.118:0);
   for(let i=0;i<layers&&total;i++){
    const row=list.slice(i*n,(i+1)*n);
    if(!row.length)break;
    const gap=Math.min(.014,.004+.015*(1-phase),.18/row.length),ratios=row.map(b=>b.w/fw/b.h);
    const sum=ratios.reduce((a,b)=>a+b,0),reachH=(belt-gap*(row.length-1))/sum;
    const height=Math.min(reachH,maxHeight/layers);
    const w=sum*height+(row.length-1)*gap;
    let x=pad+(belt-w)*clamp((recto?0:1)+axisX*.68);
    for(const [j,b] of row.entries()){
     const dw=ratios[j]*height;
     const p=imageAt(b,[x,y,dw,height],0,0);
     if(i===0)aligned.push(p[0]);
     numberAt(j+i*n,p);x+=dw+gap
    }
    y+=height+rowGap
   }
   // The tallest columns live close to the gutter. Partition a continuous
   // manuscript near sentence boundaries, keeping original block IDs.
   const count=clamp((phase<.78?2:total>=3&&total<=4?total:load>680?3:load>300?2:1)+(N?N%3-1:0),1,Math.min(4,Math.max(1,Math.floor(load/129))));
   const gap=.025+.009*edge;
   const top=Math.min(.58,y+.041+(1-phase)*.035);
   const tracks=rowBoxes(.027+.008*edge,top,.946-.016*edge,foot-top,count,gap);
   if(aligned.length===count&&total===count&&phase>=.78){
    const anchors=tracks.map((q,i)=>i?clamp(aligned[i],q[0]-.017,q[0]+.017):q[0]);
    for(const [i,col] of tracks.entries()){
     col[0]=anchors[i];col[2]=(anchors[i+1]?anchors[i+1]-gap:1-anchors[0])-col[0]
    }
   }
   const rhythm=[[],[1],[.36,.64],[.252,.337,.411],[.106,.23,.298,.366]][count].slice();
   if(recto!==!!(N%2))rhythm.reverse();
   const pile=tracks.map(()=>[]);
   let used=0,k=0,target=0;
   const weights=rhythm.map((v,i)=>(1/count+(v-1/count)*clamp((phase-.25)*1.4*beat,0,1.11))*tracks[i][2]);
   const sum=weights.reduce((a,b)=>a+b,0);
   target=weights[0]*load/sum;
   for(const b of txt){
    for(let cursor=0;cursor<b.tokens.length;){
     const start=cursor,t=b.tokens;
     let best=t.length,score=Infinity,cost=0;
     if(k<count-1){
      for(let j=cursor;j<=t.length;j++){
       if(j>cursor)cost+=t[j-1].length+1;
       if(j===cursor&&!pile[k].length)continue;
       if(j>cursor&&j<t.length&&(b.head||b.note||j-cursor<4||t.length-j<5))continue;
       const premium=j===cursor||j===t.length?0:/[.?!…]$/u.test(t[j-1])?9:/[,;]$/u.test(t[j-1])?22:34;
       const match=Math.abs(used+cost-target)+premium;
       if(match<score){best=j;score=match}
       if(used+cost>target+100)break
      }
     }
     if(best>start){
      const part=t.slice(start,best),text=part.join(' ');
      pile[k].push({...b,chunk:start,tokens:part,text});
      used+=text.length+1;cursor=best
     }
     if(k<count-1&&(cursor<t.length||used>=target)){
      k++;target+=load*weights[k]/sum
     }
    }
   }
   // All columns use a single type size. If one trial overflows, reduce
   // the entire set and repeat without leaving a second copy of its lines.
   const loadMax=wide?Math.max(...[0,1].map(i=>countChars(allTxt.filter(b=>owner(b)===i)))):load;
   const limit=clamp(.01354-Math.max(0,loadMax-1450)*.00000140,.0108,.01354);
   let cap=limit+.003*(1-phase);
   const sync=(!s.headScale||s.headScale===100)&&txt.every(b=>!b.edit?.size);
   for(let trial=0;trial<2;trial++){
    const at=lines.length,nt=frames.length,ns=serial;
    const built=pile.flatMap((part,i)=>set(part,[tracks[i]],{face:serif,cap,gravity:clamp((phase-.39)*1.75),line:1.205,
     space:.838,shape:.024,format:b=>({ratio:1,weight:b.head||b.note?600:400,line:b.head?1.131:1.205})}));
    if(!sync||trial||!built.length)break;
    const lo=Math.min(...built.map(q=>q.px)),hi=Math.max(...built.map(q=>q.px));
    if(hi-lo<.00001)break;
    cap*=.999*lo/hi;
    lines.length=at;frames.length=nt;serial=ns
   }
  }
  else if(id===65){
   // One notebook leaf has an italic upper register, an index in the outer
   // margin, and longer observations beneath. Each print occurs only once.
   const inset=clamp(.049+.026*edge,.021,.079);
   const gap=clamp(.029+.009*edge,.019,.044);
   const full=1-2*inset,rail=clamp(.191+axisX*.102+vary*.45+.024*(photo-1),.152,.255);
   const outer=recto!==!!(N%2),x=outer?1-inset-rail:inset;
   const tx=outer?inset:inset+rail+gap;
   const w=full-rail-gap,noteHeight=.014;
   const float=total>0&&!s.protectPhotos&&!safe&&route>.01&&photo>0&&phase>.33;
   const wash=total>1&&float?1:0;
   const dry=total-wash;
   const cut=txt.length<=1?txt.length:Math.max(1,Math.floor(txt.length/2));
   const high=txt.slice(0,cut),low=txt.slice(cut);
   const part=countChars(high)/Math.max(1,countChars(txt));
   const mid=low.length?clamp(.362+.507*part+axisY*.17+vary+(1-phase)*.046,.44,.71):.934;
   const top=clamp(.147+axisY*.096+vary*.22-.074*(1-phase),.064,.193);
   const inset2=clamp(.112+.067*phase-.000116*Math.max(0,countChars(high)-570),.017,.211);
   const headWidth=w-inset2;
   const cx=tx+(outer?inset2:0);
   const ref=j=>'['+String.fromCharCode(65+((wide&&side?allPic.length-total:0)+j)%26)+']';

   const indexWidth=rail+.005;
   const registration=(q,j)=>{
    label(ref(j),q[0],q[1]+q[3]+.005,indexWidth,noteHeight,serif,ink,'left',.72)
   };
   // A single long portrait can tuck under the adjacent italic column.
   // In protected mode every original photo sits entirely in the rail.
   const main=total===1&&float;
   const larger=main?clamp(phaseAt(phase,.32,1)*.17,0,.18):0;
   const near=outer?x-larger:x;
   const bound=low.length&&dry<=3?mid-.041:.876;
   const slots=grid(near,.038,rail+larger,bound,dry,Math.max(1,Math.ceil(dry/4)),Math.min(.041,.22/Math.max(1,dry)));
   for(let j=0;j<dry;j++){
    const opacity=main?.32-.073*phaseAt(phase,.32,1):safe||s.protectPhotos?1:.83;
    const q=imageAt(pictures[j],slots[j],j===0?0:1,.5,opacity);
    registration(q,j)
   }
   const columns=rowBoxes(cx,top,headWidth,mid-top-.036,2,gap);
   const long=countChars(high)>970;
   const rows=set(high,columns,{face:slant,cap:long?.0168:.0192,shape:.058,line:1.158,space:.63,
    format:b=>({ratio:b.note?.942:1,font:slant})});
   // The negative remains a live, movable asset behind a measured run.
   if(wash){
    const col=columns[outer?0:1],start=clamp((rows[3]?.y||top+.08)+.016,top,mid-.145);
    const ww=Math.min(headWidth,col[2]*(1+.27*phase));
    imageAt(pictures.at(-1),[outer?col[0]:col[0]+col[2]-ww,start,ww,mid-start-.035],.47,.5,clamp(.26*route,.07,.31));
   }
   for(const [j,col] of columns.entries()){
    if(j>=total)continue;
    const txLabel=main?columns[outer?0:1][0]:col[0];
    label(ref(j),txLabel,.034,col[2],noteHeight,serif,accent,'left',.93);
    const original=pictures[j],mm=pt=>Math.round(pt*25.4/72);
    const size=mm(original.w*env.page.w)+' × '+mm(original.h*H)+' мм';
    label(size,txLabel+.039,.034,col[2]-.04,noteHeight,serif,accent,'left',.93);
   }
   if(low.length){
    const bodyX=tx+(!outer?.005:.038),bw=w-.043;
    const out=set(low,[[bodyX,mid+.011,bw,.943-mid]],{face:serif,line:1.178,shape:.021,space:1.11,cap:.0144,gravity:.09,
      format:b=>({ratio:b.head?1.06:1,weight:b.head?600:400})});
    const seen=new Set();
    for(const q of out)if(!seen.has(q.blockId)){
     seen.add(q.blockId);
     if(dry<=3&&seen.size<=total)label(ref(seen.size-1),x,q.y,indexWidth,.0142,serif,ink,outer?'right':'left',.92)
    }
   }
  }
  else if(id===66){
   // The upper excerpt, figure, reference and continuation share an
   // address. A single hairline carries the eye through the empty paper.
   const turn=!!(N%2),towards=turn?0:1,mirror=x=>turn?1-x:x;
   const margin=clamp(.047+.022*edge+.047*(1-phase),.027,.119);
   const blockW=1-2*margin;
   const cost=countChars(txt),dense=clamp((cost-950)/1750);
   const slot=clamp(.296+.129*dense+.19*(1-phase)+vary+.04*(shift-1),.26,.58);
   const primary=txt.find(b=>b.head&&!b.note)||txt.find((b,i)=>i>0&&!b.note)||txt[0];
   const bracket=txt.indexOf(primary);
   const upper=txt.slice(0,bracket),story=txt.slice(bracket+1);
   const segment=(b,m,n)=>({...b,chunk:m,text:b.tokens.slice(m,n).join(' '),tokens:b.tokens.slice(m,n)});
   let lead=primary;
   // Pull out one clause, in full. Its continuation stays directly below.
   if(!primary.head&&primary.text.length>55&&primary.tokens.length>4){
    const pos=primary.tokens.findIndex((v,j)=>j>=2&&/[,;:.!?…][»”)]?$/u.test(v));
    let cut=pos>=2&&pos<=15?pos+1:Math.min(7,primary.tokens.length);
    if(cut<primary.tokens.length){lead=segment(primary,0,cut);story.unshift(segment(primary,cut))}
   }
   if(!upper.length&&story.length>1){
    // Use a whole source block for the marginal quotation.
    upper.push(story.pop())
   }
   if(!upper.length&&story.length&&story[0].tokens.length>36){
    const b=story.at(-1);
    const k=b.tokens.findIndex((w,i)=>i>b.tokens.length*.52&&/[.!?…]$/u.test(w));
    if(k>1&&k<b.tokens.length-4){
     story[story.length-1]=segment(b,0,k+1);upper.push(segment(b,k+1))
    }
   }
   const number=marks.filter(b=>owner(b)===side).flatMap(b=>b.rows.map(i=>input.lines[i].text.trim())).find(t=>/^\d+$/.test(t));
   const ref=txt.map(b=>b.text.match(/^(?:Рис\.?|Fig\.?)\s*(\d+(?:\.\d+)*)/iu)?.[1]).find(Boolean)||number||folio;
   const amount=clamp(countChars(story)/1500),noteOnly=!story.length;
   const noteH=noteOnly?0:clamp(.062+.186*amount+.018*(1-phase),.055,.259);
   const titleH=clamp(.042+Math.min(115,lead.text.length)*.00121+.012*phase,.074,.185);
   const y=clamp(.952-titleH-noteH-.012+axisY*.049+Math.min(0,vary),.48,.839);
   const railX=turn?margin:1-margin-slot;
   const veil=total>=2&&!safe&&!s.protectPhotos&&route>0&&s.graphics!==false;
   const list=pictures.slice();
   let ghost=null;
   if(veil){
    const order=list.map((p,i)=>[i,p.w*p.h]).sort((a,b)=>b[1]-a[1]);
    const b=list.splice(order[0][0],1)[0];
    const w=clamp(.58+.142*phase-.15*dense,.42,.75);
    const space=[turn?1-margin-w:margin,.108,w,y-.158];
    ghost=imageAt(b,space,recto?.33:.75,turn?1:0,clamp(.38-.181*phase+.061*(route-1),.135,.499));
   }
   const z=list.length;
   const iw=clamp(slot+.142*phase+.147*(1-phase)+.078*(photo-1),.27,.622);
   const xx=turn?margin:1-margin-iw;
   const rh=z?clamp((y-.052)*(.346+.102*(photo-1)+.072*(1-phase))-.03*dense,.083,.258):0;
   const iy=.045+.016*(1-phase);
   let pBottom=iy,ip=[];
   if(z){
    // Fit a row by its true aspect ratios, no background panels.
    const rows=Math.ceil(z/3),rGap=Math.min(.007,rh/(rows*4)),h=(rh-(rows-1)*rGap)/rows;
    for(let r=0;r<rows;r++){
     const group=list.slice(r*3,r*3+3);
     const sum=group.reduce((v,b)=>v+b.w/fw/b.h,0);
     const dh=Math.min(h,(iw-(group.length-1)*rGap)/sum);
     let at=xx+(iw-sum*dh-(group.length-1)*rGap)*towards;
     for(const b of group){
      const w=b.w/fw/b.h*dh;
      const p=imageAt(b,[at,iy+r*(h+rGap),w,dh],0,.5);
      pBottom=Math.max(pBottom,p[1]+p[3]);at+=w+rGap;ip.push(p)
     }
    }
    const low=ip[0][0],high=ip.at(-1)[0]+ip.at(-1)[2];
    pen([[low,pBottom+.004],[high,pBottom+.005]],.00121,ink,.74);
    label('( fig. '+ref+' )',low,pBottom+.008,iw,.014,slant,ink,'left',.79);
   }
   const noteTop=pBottom+(z?.034:.012);
   const upperEnd=y-.067;
   const notes=set(upper,[[railX,noteTop,slot,upperEnd-noteTop]],{face:serif,line:1.104,cap:.0155,headingRatio:1.16,
     space:.67,align:'left',shape:.05,format:b=>({ratio:b.note?.89:1})});
   const back=notes.at(-1);
   const gapX=clamp(.059+.067*phase+.039*(shift-1),.05,.191);
   const headX=margin+gapX;
   const heading=set([lead],[[headX,y,blockW-gapX,titleH]],{face:'Forum',show:true,cap:.09,track:-2.52,gravity:.91,ink:s.inkHead||stageInk(ink,accent,.43*phase),line:1.01});
   const footY=y+titleH+.007;
   set(story,rowBoxes(margin,footY,blockW,.958-footY,countChars(story)>825?2:1,.027),{
    face:'Onest',cap:.0168,line:1.118,space:.36,headingRatio:1.12,track:-.95,gravity:0});
   const foot=heading[0],anchor=foot?foot.baseline-.23*foot.px:y+.03;
   const bend=.18+.12*phase+axisX*.085;
   const stroke=.00052+.00027*phase;
   const rowX=ip[0]?mirror(ip[0][0]):.73;
   // Work in mirrored coordinates until the final hook at the headword.
   const risePts=[[0,.31+axisY*.125],[bend*.52,.098],[rowX-.15,.092],[rowX+.013,iy+.027]];
   if(z)curve(risePts.map(([x,y])=>[mirror(x),y]),stroke,ink,.62);
   const tail=back?back.y+back.h+.009:noteTop+.007,xx0=back?back.x+back.w:railX+slot;
   const mid=y-.035;
   const rightWall=.986;
   curve([[xx0,tail],[rightWall,tail-.017],[1-(margin*.35),mid-.11],[.874,mid-.019],
    [.754,mid+.052],[.034,mid-.066],[.029,mid+.009],
    [.024,anchor-.003],[.044,anchor+.004],[headX-.012,anchor]],stroke,ink,.83);
   pen([[headX-.043,anchor-.013],[headX-.012,anchor],[headX-.039,anchor+.015]],stroke,ink,.9);
   if(route&&phase>.1){
    const yy=.3+(y-.42)*.61,xx=turn?.728:.226;
    const w=.128+.035*phase;
    if(!s.noDup&&!s.hideAccents){
     box(xx-w/2,yy,w,.026,ink,.72*route);
     label('('+ref+')',xx-w/2,yy+.001,w,.021,slant,paper,'center',1,500)
    }
   }
  }
  // On a dense leaf solve an alternate, more generous set of frames.
  // Accept it only when it increases the minimum body size and the whole
  // story and every photo still fit. No other leaf changes.
  const floor=rows=>rows.reduce((pt,q)=>q.role==='body'?Math.min(pt,q.px*H):pt,Infinity);
  const before=lines.slice(startRows),minimum=floor(before);
  if(minimum<Math.min(H>950?8.1:7.6,H*.014)&&!txt.some(b=>b.edit.size||b.edit.width)&&[60,61,62,63,65,66].includes(id)){
   const oldArt=art.splice(startArt),oldPics=images.splice(startPics),oldFrames=frames.splice(startFrames);
   lines.length=startRows;
   const pad=.052+edge*.011-.015*phase;
   const width=1-2*pad,deck=total?.158+.066*phase:0,head=txt.find(b=>b.head&&b.text.length<=104);
   const [title,body]=head?[[head],txt.filter(b=>b!==head)]:id===61?splitTitle(txt,true):[[],txt];
   const displayH=title.length?.076+.052*phase:0;
   const lower=id===66,footer=lower?.923-displayH:.924;
   const top=.057+(lower?0:displayH)+deck;
   const titleY=lower?footer+.01:.045;
   const dy=lower?.045:.048+displayH;
   if(id===63)box(.48,0,.49,1,accent,.37);
   if(id===62&&title.length){
    box(pad,titleY-.012,width*.48,displayH,accent,.94);
    box(.51,titleY-.012,width*.48,displayH,accent,.94)
   }
   if(id===61)box(recto?.983:.007,0,.01,.52,accent,.94);
   if(total)cells(pictures,grid(pad,dy,width,deck-.02,total,Math.min(total,6),.009));
   if(title.length)set(title,[[pad,titleY,width,displayH-.012]],{show:true,face:id===61?script:serif,
    cap:.081,gravity:.42,align:lower?'left':'center',line:1.06,ink:display});
   const rail=lower?.085+.125*phase:0;
   const x=pad+(recto?0:rail);
   const frames0=rowBoxes(x,top,width-rail,footer-top,countChars(body)>1900?2:1,.026);
   if(lower){
    const xx=recto?.973:.024;
    curve([[x+(recto?width-rail:0),top],[xx,top],[xx,.19],[xx,.46],[xx,.81],[xx,footer],[.45,footer],[.35,footer],[.031,footer-.03],[pad,footer+.022]],.00095,ink,.83)
   }
   set(body,frames0,{face:id===65?slant:id===63||lower?serif:'Onest',line:1.16,
     shape:.085,gravity:0,cap:.0196,space:.47,headingRatio:1.32});
   const next=lines.slice(startRows);
   if(floor(next)<=minimum||images.length-startPics!==oldPics.length||
      txt.some(b=>!next.some(q=>q.blockId===b.rows[0]))){
    lines.splice(startRows,Infinity,...before);art.splice(startArt,Infinity,...oldArt);
    images.splice(startPics,Infinity,...oldPics);frames.splice(startFrames,Infinity,...oldFrames)
   }
  }
 }
 // A chosen title may use the first words of a long paragraph. Merge its
 // fragments in the original reading order and keep every line id unique.
 const totalById=new Map(),done=new Map();
 for(const q of lines)totalById.set(q.blockId,(totalById.get(q.blockId)||0)+1);
 if(allTxt.some(b=>b.text.trim()&&!totalById.has(b.rows[0]))||images.length!==allPic.length)return null;
 const starts=allTxt.filter(b=>b.text.trim()).map(b=>b.rows[0]);
 const index=new Map(starts.map((k,i)=>[k,i]));
 lines.sort((p,q)=>index.get(p.blockId)-index.get(q.blockId)||(p.chunk||0)-(q.chunk||0));
 for(const q of lines){
  const k=q.blockId,j=done.get(k)||0;
  q.rowNo=j;done.set(k,j+1);
 }
 return {lines,images,bands:[],frames,size:preferred,blocksById,marks,opt}
}
