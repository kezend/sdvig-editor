// The upper half of the unsigned key space is reserved for the new plates.
// A multiple of 12 keeps every saved grid index intact (including split leaves).
const faultSheetBase=12*Math.ceil(0x80000000/12);
const faultSheetKey=key=>key>faultSheetBase&&key<=0xffffffff;

// Alternate horizontal titles, vertical runs, oblique cuts and low bases.
// Shuffle the families and the three compositions in each family separately.
// A project key alone determines the remaining draws, including after undo.
function faultOrder(seed){
 const rnd=random32(seed^0x23bf7413);
 function shuffle(a){
  for(let i=a.length-1;i>0;i--){
   const j=Math.floor(rnd()*(i+1));
   [a[i],a[j]]=[a[j],a[i]]
  }
  return a
 }
 const rows=shuffle([0,1,2,3]).map(i=>shuffle([i,i+4,i+8]));
 return [0,1,2].flatMap(k=>rows.map(a=>a[k]))
}
function nextFaultSheet(previous,last,restart=false){
 const old=previous||last,slot=old?(old-1)%12:-1;
 const count=Math.floor((0xffffffff-faultSheetBase)/12);
 const emit=(seed,i)=>faultSheetBase+seed*12+i+1;
 const free=i=>!last||i!==(last-1)%12;
 if(!restart&&faultSheetKey(old)){
  const seed=Math.floor((old-faultSheetBase-1)/12);
  const order=faultOrder(seed),next=order[order.indexOf(slot)+1];
  if(next!=null&&free(next))return emit(seed,next)
 }
 let seed=Math.floor(Math.random()*count);
 for(let i=0;i<64;i++,seed=(seed+1)%count){
  const first=faultOrder(seed)[0];
  if(free(first)&&first%4!==(slot<0?0:slot%4))return emit(seed,first)
 }
 return emit(seed,(slot+1+(free((slot+1)%12)?0:1))%12)
}

// Physical directions for the overprint. Units are percentages of the sheet.
// A word uses [centre, centre, length, em, angle]. Upright lengths follow
// the height of the sheet. All other rectangles use [left, top, width, height].
// The two columns of real copy always stay on their own side of the fold.
const faultSheets=[
 // The title spans the upper trim. A broad image balances the lower right cut.
 {words:[[48,16,111,46,0],[71,83,75,31,0]],strip:[52,43,48,17],red:[4,38,39,32],
  tears:[[62,24,24,81],[0,57,51,35]],photos:[[0,48,48,51],[52,8,21,34]],
  text:[[6,8,13,42],[81,37,15,52]],rule:[77,37]},
 // Upright words on either side of an open photographic well.
 {words:[[33,51,111,36,-90],[91,49,102,22,90]],strip:[0,28,27,27],red:[47,64,38,32],
  tears:[[2,54,24,48],[42,7,39,31]],photos:[[5,60,20,34],[50,0,34,60]],
  text:[[6,6,16,60],[69,52,15,40]],rule:[55,13]},
 // A rising diagonal passes through two short, displaced forms.
 {words:[[54,42,99,39,-23],[31,86,79,20,0]],strip:[0,1,50,16],red:[58,64,40,31],
  tears:[[39,0,20,75],[64,50,35,33]],photos:[[0,19,43,56],[77,38,23,49]],
  text:[[17,28,15,60],[58,11,19,55]],rule:[26,75]},
 // A full lower baseline with a tall counterweight at the outside edge.
 {words:[[41,83,98,45,0],[92,42,88,24,-90]],strip:[36,38,45,21],red:[6,16,40,38],
  tears:[[6,-3,45,43],[55,23,19,82]],photos:[[0,0,49,32],[58,7,27,49]],
  text:[[31,11,15,57],[54,40,21,48]],rule:[60,25]},
 // Offset blocks run out from the gutter into opposite corners.
 {words:[[23,23,60,53,0],[74,65,64,36,0]],strip:[1,65,39,26],red:[66,3,33,34],
  tears:[[40,16,22,90],[0,41,39,29]],photos:[[25,46,25,48],[53,6,47,44]],
  text:[[4,37,18,54],[74,8,18,60]],rule:[46,85]},
 // Large reversed title in a dark field along the far edge.
 {words:[[83,50,105,41,90],[31,78,75,33,0]],strip:[0,2,38,17],red:[18,28,42,35],
  tears:[[3,11,17,98],[27,-3,35,54]],photos:[[0,16,44,59],[52,52,22,44]],
  text:[[26,47,15,43],[54,9,11,69]],rule:[71,30],negative:[66,0,34,100]},
 // Falling type and parallel cut, anchored on a low horizontal knockout.
 {words:[[49,38,106,37,16],[63,15,76,23,16]],strip:[32,79,66,20],red:[0,51,42,42],
  tears:[[70,25,28,61],[3,13,24,94]],photos:[[6,30,29,63],[50,10,46,64]],
  text:[[13,29,18,61],[73,11,13,53]],rule:[25,62]},
 // Two baselines facing away from a flat central break.
 {words:[[71,80,68,50,0],[34,18,82,32,0]],strip:[64,6,36,21],red:[4,52,35,44],
  tears:[[18,26,55,36],[81,-4,20,109]],photos:[[0,22,28,60],[51,34,49,28]],
  text:[[26,9,13,76],[53,4,14,51]],rule:[50,34]},
 // A reversed upper panel and a long vertical caption at the fold.
 {words:[[32,19,70,40,0],[57,61,87,21,-90]],strip:[71,47,29,28],red:[5,52,45,38],
  tears:[[68,4,24,101],[5,72,40,32]],photos:[[0,39,48,35],[68,0,32,45]],
  text:[[28,44,19,47],[79,23,16,63]],rule:[39,84],negative:[0,0,67,39]},
 // The tall initial leads into a wide horizontal lower image.
 {words:[[11,50,105,32,-90],[66,30,84,30,0]],strip:[23,44,42,19],red:[37,67,52,29],
  tears:[[75,-3,19,95],[24,9,30,50]],photos:[[22,7,26,37],[50,47,50,53]],
  text:[[25,14,14,77],[61,6,18,49]],rule:[63,18]},
 // A steep counter-diagonal kept clear of the black corner.
 {words:[[40,45,77,44,-39],[70,75,74,24,-12]],strip:[65,7,35,29],red:[0,0,33,40],
  tears:[[15,18,18,86],[31,42,45,45]],photos:[[17,0,33,46],[54,36,36,54]],
  text:[[32,35,14,55],[59,32,16,57]],rule:[85,40]},
 // Low reversed word. The narrow negative slit above it carries the subhead.
 {words:[[54,80,95,41,0],[27,27,69,32,0]],strip:[40,43,39,15],red:[67,0,32,37],
  tears:[[47,-5,17,74],[1,3,29,55]],photos:[[0,6,38,53],[52,1,47,40]],
  text:[[4,5,15,52],[80,5,15,50]],rule:[26,56],negative:[0,59,100,41]}
];

// Keep the cut and its contents together. Work in sheet coordinates so
// preview, vector export and the two halves of a spread use the same geometry.
function composeFaultSheet(s,ratio,cut){
 const {i,settle:t}=cut,extra=secondFaultDeck(s),plate=faultSheets[i];
 const rng=random32(s.faultKey^s.seed^0x7be19621),dice=()=>rng()-.5;
 const over=clamp(s.power/100-1);
 const axis=k=>s.treeFlow?.keys[k]?(treePattern(s.treeFlow.keys[k])+treePhase(s.treeFlow.keys[k]))/12-.5:0;
 const dx=dice()*.072+axis(5)*.075,dy=dice()*.085+axis(4)*.11;
 const blend=(a,b)=>a.map((v,k)=>stageLerp(v,b[k],t));
 const units=a=>a.map(v=>v/100);
 const mirror=([x,y,w,h])=>[1-x-w,y,w,h];
 const cell=a=>extra?mirror(units(a)):units(a);
 const onSide=(set,j)=>cell(set[extra?1-j:j]);
 const wordScale=1+.14*dice()+.21*axis(2);
 const measure=1+.27*axis(1)+.16*dice();
 const photoScale=1+.31*dice()+.4*axis(3)+.11*over;
 const within=(box,a=0,b=1)=>{
  const w=clamp(box[2],.006,b-a),h=clamp(box[3],.006,1);
  return [clamp(box[0],a,b-w),clamp(box[1],0,1-h),w,h]
 };
 const words=plate.words.map(([x,y,length,size,degrees],j)=>{
  const vertical=Math.abs(degrees)===90;
  const angle=degrees+(vertical||!degrees?0:dice()*6);
  const em=Math.max(j?.17:.27,size*.01*wordScale)*(1+.27*over);
  const portion=vertical?1/ratio:1;
  const run=Math.max(j?.27:.53,length*.01*portion*(1+.17*dice()+.23*over+.17*axis(2)));
  return [(extra?1-x*.01:x*.01)+dx*(vertical?.4:1),
   y*.01+(j?-dy:dy),run,em,extra?-angle:angle]
 });
 const [sx,sy,sw,sh,sa]=words[1],radians=sa*Math.PI/180;
 const a=Math.abs(Math.cos(radians)),b=Math.abs(Math.sin(radians));
 const ww=(sw*a+sh*b/ratio)*.98,hh=(sw*b*ratio+sh*a)*.975;
 const mask=[sx-ww*.5,sy-hh*.5,ww,hh];
 const steps=plate.tears.map(p=>{
  const [x,y,w,h]=cell(p);
  return [x+dx*.75,y+dy*.67,w*(1+.22*dice()+.13*over),h*(1+.19*dice()+.12*over)]
 });
 const columns=plate.text.map((_,j)=>{
  const [x,y,w,h]=onSide(plate.text,j);
  return within([x-dx,y+dy,w*measure,h*(1+.19*dice())],j*.5+.015,j*.5+.475)
 });
 const photos=plate.photos.map((_,j)=>{
  const [x,y,w,h]=onSide(plate.photos,j);
  return within([x+dx+w*(1-photoScale)*.5,y-dy+h*(1-photoScale)*.5,w*photoScale,h*photoScale],j*.5,j*.5+.5)
 });
 const [bx,by,bw,bh]=cell(plate.strip),[px,py,pw,ph]=cell(plate.red);
 const band=within([bx+dx,by+dy,bw*(1+.13*dice()),bh*(1+.18*dice())]);
 const prose=within([px-dx,py+dy,pw*(1+.24*dice()),ph*(1+.25*dice())]);
 const negative=!s.noDup&&plate.negative?cell(plate.negative):null;
 const strips=plate.rule.map((_,j)=>plate.rule[extra?1-j:j]*.01+dy);
 const kick=dice()*.087,drift=(i%2?1:-1)*(.04+.07*rng()+over*.04);
 function picture(q,j,n,count){
  const start=j*.5,end=start+.5;
  let [x,y,w,h]=photos[j];
  if(n){
   // The smaller frames follow the long edge of the main image.
   // Leave each linked source in place, including on photo-heavy pages.
   const vertical=(i+j)%2===1,cols=Math.min(4,count-1),rows=Math.ceil((count-1)/cols);
   const a=(n-1)%cols,b=Math.floor((n-1)/cols);
   const size=vertical?.51:.41,tall=vertical?.144:.17;
   const cw=vertical?tall/rows:size/cols,ch=vertical?size/cols:tall/rows;
   const left=vertical?(x+w*.5>start+.25?start+.022:end-tall-.022):start+.045;
   const top=vertical?clamp(y+h*.5-size*.5,.015,.98-size):y+h*.5>.5?.034:.795;
   const aspect=q.bitmap.width/q.bitmap.height/ratio;
   w=.97*Math.min(cw,ch*aspect);h=w/aspect;
   x=left+(vertical?b:a)*cw+(cw-w)*.5;y=top+(vertical?a:b)*ch+(ch-h)*.5
  }
  const [X,Y,W,H]=blend([q.x,q.y,q.w,q.h],[x,y,w,h]);
  Object.assign(q,{x:X,y:Y,w:W,h:H,angle:stageLerp(q.angle||0,0,t)})
 }
 function freeMark([x,y]){
  // Both long rules and the hand-drawn arrow had fixed positions on every
  // sheet. Move them with the new edges without detaching their cyan hits.
  const side=+(x>=.5);
  if(y<.39)return [x,y+strips[side]-(side?.274:.343)+kick*(x-side*.5-.25)];
  return [x+(extra?-dx:dx)+.13*(i%3-1),y+(.51-sy)*.51]
 }
 return {...cut,sheet:true,negative,freeMark,
  frame:(src,j)=>blend(cut.frame(src,j),steps[j]),
  column:(src,j)=>blend(cut.column(src,j),columns[j]),
  display:(src,second)=>blend(cut.display(src,second),words[+second]),
  clip:(src,angle)=>blend(cut.clip(src,angle),mask),
  band:src=>s.noDup?cut.band(src):blend(cut.band(src),band),
  prose:src=>blend(cut.prose(src),prose),
  photo:(q,j,n,axis,count)=>{cut.photo(q,j,n,axis);picture(q,j,n,count)},
  // The cut widens into a staircase, an arch or a displaced middle.
  shift:(row,j)=>drift*[(row-12)/12,Math.sin(row*.21),row>=7&&row<=18?1:-.22,
   Math.floor(row/6)%2?-.54:.54][(i+2*j)%4]*t,
  foreground:!!negative||[0,2,3,6,9].includes(i),
  notes:[[.03,.93,.43,.052],[.546,.915,.418,.057]].map(([x,y,w,h],j)=>
    [x+dx*.6,(strips[j]>.54?.032:y)-dy*.25,w,h])
 }
}
