// Keep legacy book/blocks rolls reproducible in saved projects. A new draw
// on Разлом uses the actual preset, including its 80–100% sequence.
function nativeFaultRoll(s){
 return !!s?.variant&&['fault','faultBlocks','faultExtra','faultExtraBlocks'].includes(s.shapeMode)
}
function rollShape(s,mode){
 if(s.flow==='warp'||reflowId(s)!==12||!(faultShare(s)>0))return mode;
 if(s.edition!==1&&s.edition>=0&&faultShare(s)<1)return mode;
 return mode==='blocks'?'faultBlocks':'fault'
}

// Work with whole source blocks, independent of how a particular draw
// wrapped the lines. A caption number, URL or repeated running head should
// never take the two display positions away from the actual words.
function faultWords(story,half,override){
 const groups=new Map();
 for(const q of story){
  const side=half(q),id=side+':'+q.blockId;
  if(!groups.has(id))groups.set(id,{side,role:q.role,rows:[]});
  groups.get(id).rows.push(q.text)
 }
 const blocks=[...groups.values()];
 for(const b of blocks){
  const raw=b.rows.join(' ').replace(/(?:https?:\/\/|www\.)\S+/giu,' ');
  const t=raw.replace(/^(?:рис(?:унок)?|илл?|табл(?:ица)?|fig(?:ure)?|и)\.?\s*\d[\d.а-яa-z]*\s*/iu,'');
  if(raw!==t)b.work=t.match(/(?:^|\.\s+)(\p{Lu}[\p{L}\p{M}-]{2,})[^.,]{0,50},\s*(?:19|20)\d\d/u)?.[1];
  b.words=(t.match(/\p{L}[\p{L}\p{M}\d]*(?:[‐‑-][\p{L}\p{M}\d]+)*/gu)||[])
   .filter(w=>w.length>1&&!/^(?:рис|рисунок|табл|fig|figure|url|http|https|www)$/iu.test(w))
 }
 function candidates(j){
  const list=blocks.filter(b=>b.side===j);
  const words=role=>list.filter(b=>b.role===role).flatMap(b=>b.words);
  const text=words('body'),notes=words('note');
  const fit=w=>w.length>=4&&w.length<=17&&!/^(?:этот|этого|этом|здесь|только|после|когда|однако|котор\p{L}*|между|также|если|слева|справа)$/iu.test(w);
  return [...words('head'),...list.map(b=>b.work).filter(Boolean),...text.filter(fit),...notes.filter(fit),...text,...notes]
 }
 const a=candidates(0),b=candidates(1);
 const title=override?.trim()||a[0]||b[0]||'';
 const same=w=>w?.toLowerCase()===title.toLowerCase();
 const next=same(b[0])?[...a,...b]:[...b,...a];
 return [title,next.find(w=>!same(w))||'']
}
function hasSplitFaultRoll(u){
 if(!nativeFaultRoll(u.s)&&!u.prev.some(c=>nativeFaultRoll(c.s)))return false;
 return u.prev.some(c=>sideVisible(u,c)||c.s.variant!=null&&
  (c.s.variant!==(u.s.variant||0)||c.s.variant&&c.s.shapeMode!==u.s.shapeMode))
}
function splitFaultStock(u,buf){
 const cut=gutter(u),out=[],size=baseSize(u),ids=new Set();
 const siblings=u.prev.map(c=>({...c,local:false,s:{...c.s,variant:undefined,shapeMode:undefined}}));
 for(const [j,c] of u.prev.entries()){
  const x=j?cut:0,w=j?1-cut:cut;
  const local=sideVisible(u,c);
  // The neighbouring leaf still contributes its original content to a
  // two-page plate, even when the other half was edited in isolation.
  const state=c.s.variant==null?u.s:{...u.s,variant:c.s.variant,shapeMode:c.s.shapeMode};
  const leaf=local?c:{...u,prev:siblings,s:state};
  const input=local?leafBuffer(buf,u,j):{input:buf.input,under:buf.under,sides:buf.sides};
  const stock=liveStock(leaf,input,sourceEdition(leaf,input));
  for(const q of stock){
   if(!local&&q.side!=null&&q.side!==j)continue;
   const p=liveSideClip(local?livePlace(q,x,0,w,1):q,x,x+w);
   if(!p)continue;
   if(local)p.side=j;
   if(p.role==='accent'){
    const box=liveCropBox(p,size.w/size.h);
    if(!box.w||!box.h)continue;
    if(ids.has(p.uid))p.uid+='~right';
    ids.add(p.uid)
   }
   out.push(p)
  }
 }
 return out
}

// A cut describes a pair of stepped columns, two separate display runs,
// a reverse band and the red text area. All are measurements on the same
// plate, in fractions of the spread. No new graphic layer is introduced.
// [left x,w, right x,w, title cx,cy,w,em, sub cx,cy,w, band x,y,w, prose x,y,w].
const faultCuts=[
 [.165,.29,.710,.19, .319,.150,.712,.284, .277,.493,.79, .015,.669,.412, .536,.058,.441],
 [.024,.26,.563,.26, .266,.330,.663,.322, .515,.724,.935,.062,.052,.419, .535,.334,.440],
 [.226,.21,.568,.225, .355,.174,.796,.337, .353,.465,.912,.00,.635,.387, .477,.472,.342],
 [.046,.338,.751,.186,.263,.170,.616,.305, .651,.746,.84, .01,.384,.421, .514,.038,.445],
 [.257,.188,.555,.229,.342,.438,.708,.363, .241,.734,.734,.04,.023,.420, .564,.090,.406],
 [.138,.186,.646,.306,.390,.186,.844,.334, .329,.750,.888,.00,.404,.451, .594,.375,.389],
 [.043,.200,.634,.222,.139,.472,.524,.367, .456,.231,.831,.018,.718,.381, .589,.056,.396],
 [.218,.24,.706,.262,.343,.274,.823,.404, .568,.786,.96, .04,.508,.418, .514,.025,.394],
 [.063,.312,.547,.205,.288,.197,.638,.315, .668,.541,.801,.00,.639,.45, .576,.065,.402],
 [.274,.195,.735,.188,.314,.667,.745,.343, .252,.178,.849,.00,.338,.418, .504,.249,.476],
 [.114,.243,.585,.332,.317,.205,.693,.392, .349,.565,.843,.022,.763,.444, .558,.076,.425],
 [.197,.224,.655,.185,.371,.439,.748,.312, .604,.747,.937,.037,.082,.453, .529,.021,.445]
];
// A second deck with different poster axes, column weights, reverse
// zones and photographic positions. Keep legacy project keys unchanged.
const secondFaultDeck=s=>s.shapeMode==='faultExtra'||s.shapeMode==='faultExtraBlocks';
const faultExtraCuts=[
 [.037,.235,.559,.324, .457,.729,.912,.395, .253,.156,.675, .128,.314,.351, .577,.061,.373],
 [.275,.151,.662,.279, .412,.248,.823,.305, .301,.717,.825, .007,.659,.415, .494,.165,.398],
 [.114,.335,.515,.183, .665,.423,.794,.329, .462,.698,.966, .026,.049,.357, .661,.338,.304],
 [.216,.204,.711,.265, .508,.167,.955,.323, .267,.527,.618, .076,.721,.406, .552,.538,.431],
 [.056,.314,.639,.161, .392,.536,.716,.412, .657,.122,.805, .019,.207,.376, .498,.377,.454],
 [.144,.255,.772,.196, .515,.804,.922,.283, .544,.426,.978, .091,.483,.369, .534,.082,.328],
 [.301,.173,.511,.349, .456,.278,.907,.359, .24,.809,.698, .004,.545,.313, .664,.324,.306],
 [.084,.182,.724,.221, .488,.585,.974,.365, .318,.253,.661, .059,.036,.41, .552,.483,.425],
 [.191,.265,.553,.209, .629,.179,.797,.346, .392,.446,.943, .081,.325,.348, .512,.543,.485],
 [.061,.213,.515,.305, .471,.473,.976,.427, .593,.823,.753, .035,.173,.372, .576,.061,.395],
 [.247,.178,.619,.295, .529,.248,.861,.365, .357,.575,.804, .00,.763,.473, .599,.369,.336],
 [.033,.371,.776,.175, .382,.768,.792,.366, .562,.338,.984, .031,.514,.423, .502,.047,.424]
];
function faultCut(s,score,ratio){
 const key=s.faultKey,i=(key-1)%faultCuts.length,extra=secondFaultDeck(s);
 const [lx,lw,rx,rw,tx,ty,tw,th,sx,sy,sw,bx,by,bw,px,py,pw]=(extra?faultExtraCuts:faultCuts)[i];
 const rng=random32(key^s.seed);
 const over=clamp(s.power/100-1);
 const keys=s.treeFlow?.keys;
 const axis=k=>keys?.[k]?(treePattern(keys[k])+treePhase(keys[k]))/12-.5:0;
 const drift=(rng()-.5)*.036+axis(5)*.047,slide=(rng()-.5)*.042+axis(4)*.078;
 const measure=1+.31*axis(1),headline=1+.29*axis(2),picture=1+.48*axis(3);
 // At the five special stops keep the native gesture (vertical title,
 // negative, staircase, etc.). Never use a lower stop as a random draw.
 const amount=score?score.at(1,.39,.44,.24,.32,.46):1;
 const lerp=(src,dst,k=amount)=>src.map((v,j)=>stageLerp(v,dst[j],k));
 const zoom=(1+.23*over)*headline,dy=(i%2?-1:1)*.024*over;
 // Keep all five intermediate poses. The turn of the last display run
 // happens only as the split columns return from the last stop.
 const settle=score?score.at(1,0,0,0,0,0):1;
 const upright=extra?i===1||i===10:i===7,edge=extra?i===3||i===6||i===8:i===2||i===6;
 const spine=extra?[.088,.884,.495][i===3?0:i===6?1:2]:i===6?.495:.925;
 const frame=(src,side)=>{
  const x=side?rx:lx,w=(side?rw:lw)*measure;
  const step=side?-drift:drift;
  const shift=((side?i+3:i)+(extra?2:0))%6;
  const top=[0,.19,-.13,.045,.24,-.035][shift];
  const height=[1,.83,1.18,.765,.78,.96][shift];
  return lerp(src,[x+step-w*over*.05,stageLerp(src[1],top,settle),
   w*(1+.10*over),stageLerp(src[3],height,settle)])
 };
 function display(src,second){
  // Keep an in-flight rotation intact. These dimensions refer to the
  // display run's centre, so the word can rotate around its own baseline.
  const rect=second?[sx-drift,sy+slide-dy,sw*zoom,(.214+.017*(i%4))*zoom,src[4]]:
    [tx+drift,ty+slide+dy,tw*zoom,th*zoom,src[4]];
  const run=lerp(src,rect,amount*(1-Math.abs(Math.sin(src[4]*Math.PI/180))));
  if(second?edge:upright){
   const dir=extra?(i===3||i===10?-90:90):second&&i===2?90:-90;
   const length=second&&i===2?.974:1.065;
   return lerp(run,[second?spine:extra?(i===1?.485:.912):.083,.493,length*zoom/ratio,(second?.251:.325)*zoom,dir],settle)
  }
  return run
 }
 function column(src,side){
  const x=side?rx+rw*.21:lx+lw*.59;
  const w=(side?rw*.65:lw*.361)*measure;
  const y=side?.102+.047*(i%5):.145+.052*((i+1)%4);
  return lerp(src,[x+(side?-drift:drift),y+axis(5)*.07,w,side?.64:.50])
 }
 const band=src=>lerp(src,[bx,by,bw,.169+.014*(i%3)]);
 const prose=src=>lerp(src,[px-drift,py,pw,.33+.04*(i%3)]);
 function clip(src,angle){
  const mask=lerp(src,[Math.max(0,sx-sw*.437),sy+slide-dy-.115*zoom,
   Math.min(.92,sw*.854),(.197+.017*(i%3))*zoom],amount*(1-Math.abs(Math.sin(angle*Math.PI/180))));
  return edge?lerp(mask,[spine-.103*zoom,0,.206*zoom,1],settle):mask
 }
 // Open up the photographs on the side of the cut that has more room.
 // The narrow side of each picture still disappears behind the type.
 function photo(q,j,index,axis){
  if(index>=(j?1:2))return;
  const start=j*.5,end=start+.5;
  const before=axis[0]-start> end-axis[0]-axis[2];
  const right=extra?(index?!before:before):(index?before:!before);
  const width=(index?.107:j?.19:.338)*picture,height=(index?.147:j?.241:.195)*picture;
  const x=right?end-width-.006:start+.006;
  const y=j?[.505,.049,.253,.457,.592,.058][i%6]:
    index?.287:[.313,.517,.41,.628,.705,.347][i%6];
  const k=settle*.94;
  q.w=stageLerp(q.w,width,k);q.h=stageLerp(q.h,height,k);
  q.x=stageLerp(q.x,x,k);q.y=stageLerp(q.y,extra?1-y-height:y,k)
 }
 return {frame,display,column,band,prose,clip,photo,amount,i,settle,markShift:axis(6)*.16,
  step:amount*(.013+.007*(i%4)+over*.049),sign:i%2?-1:1}
}
