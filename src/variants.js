// A seed picks a cutting pattern. Power changes only the lengths of its cuts.
// All rectangles are in reading order and relative to one physical leaf.
function varyFrames(src,s,env,id,level){
 const count=Number(s.variant)>>>0,fault=+id===12;
 // Never substitute the dice layout while scrubbing the original preset.
 if(!count)return src;
 const clamp01=x=>Math.max(0,Math.min(1,x));
 const amount=Math.min(2,Math.max(0,Number(level)||0));
 const safe=s.read==='on',wide=!!env.wide,explicit=s.placement&&s.placement!=='auto';
 const depth=clamp01(amount),extra=clamp01(amount-1);
 const strength=(.19+.61*depth+.2*extra)*(safe?.62:1);
 const mix=n=>{
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return (n^(n>>>16))>>>0
 };
 const side=env.spread?+!!env.side:0;
 const folio=Number(env.folio)||1;
 const book=mix((s.seed|0)^Math.imul(folio-side,0x9e3779b1)^Math.imul(id,0x1b873593));
 const turn=mix(book^Math.imul(count,0x85ebca6b));
 let serial=0;
 const r=()=>mix(turn+Math.imul(side,0x27d4eb2d)+Math.imul(++serial,0x9e3779b9))/4294967296;
 const between=(a,b)=>a+(b-a)*r();
 const base=(book%120+count%120+side*7)%120;
 if(s.shapeMode==='form'&&!explicit)return formSettings(src,s,env,id,level,between);
 const result=s.shapeMode==='form'?formSettings(src,s,env,id,level,between):{...src};
 // The slots reserve real empty paper. Nothing will need to be covered up
 // with a white rectangle after the words and pictures have been placed.
 function slot(place,cut){
  const left=.047+between(0,.035)*strength,right=.956-between(0,.032)*strength;
  const top=.061,bottom=.926;
  const sequence=fault&&faultScore(s);
  const height=.132+.122*depth+.045*extra+between(-.014,.018)*(safe?.65:1)+(sequence?sequence.at(0,-.062,.068,-.091,.094,.024)*(safe?.68:1):0);
  if(sequence)cut=stageLerp(cut,sequence.at(cut,.56,.33,.64,.40,.59),.84);
  const air=.017+.012*strength;
  const mid=top+(bottom-top-height)*cut;
  const y=place===0?top:place===1?bottom-height:mid;
  const stage=[.039,y,.922,height],pockets=[];
  if(place!==0)pockets.push([left,top,right-left,y-top-air]);
  if(place!==1)pockets.push([left,y+height+air,right-left,bottom-y-height-air]);
  return {stage,pockets}
 }
 // A single ragged opening, two unequal columns, or a stepped measure.
 // Coordinates are clipped by construction to the slot they subdivide.
 function rag(f,mode,edge,weight){
  const [x,y,w,h]=f;
  const cut=weight*w,shave=between(.01,.05)*strength*h;
  const space=w-cut;
  return [x+cut*(mode===0?edge:1-edge),y+shave,space,h-shave]
 }
 function columns(f,edge){
  const [x,y,w,h]=f;
  const gutter=Math.min(.044,w*(.044+.03*strength)),total=w-gutter;
  const split=.5+(edge?1:-1)*between(.055,.135)*(.7+.52*strength);
  const step=h*between(.07,.31)*strength,tail=h*between(.025,.12)*strength;
  const lead=edge?step:0,lag=edge?0:step;
  return [[x,y+lead,total*split,h-lead-(edge?0:tail)],
   [x+total*split+gutter,y+lag,total*(1-split),h-lag-(edge?tail:0)]]
 }
 function shelves(f,edge,n){
  const [x,y,w,h]=f;
  const space=Math.min(.022,h*.05),size=h-(n-1)*space;
  const stops=n===3?[0,between(.36,.44),between(.66,.73),1]:[0,between(.43,.59),1];
  return stops.slice(0,n).map((k,i)=>{
   const inset=between(.09,.22)*(.52+strength);
   return rag([x,y+size*k+i*space,w,size*(stops[i+1]-k)],i%2,edge,inset)
  })
 }
 function split(f,style,edge){
  const [x,y,w,h]=f;
  if(style===0)return [rag(f,0,edge,between(.039,.19)*(.48+strength))];
  if(style===1||style===2)return columns(f,style===1?edge:1-edge);
  if(style===3)return shelves(f,edge,2);
  if(style===4)return shelves(f,edge,3);
  const gap=.021,top=(h-gap)*between(.41,.55);
  const a=[x,y,w,top],b=[x,y+top+gap,w,h-top-gap];
  const pad=between(.01,.16)*(.4+strength);
  return style===5?[rag(a,0,edge,pad),...columns(b,1-edge)]:
   [...columns(a,edge),rag(b,1,edge,pad)]
 }
 if(fault&&!explicit){
  // Verso and recto answer one another. A continuous stage across both
  // halves is reserved only for PDFs supplied as a single wide sheet.
  const positions=[0,2,1,0,1,2,0,1,2,1,0,2];
  const place=positions[base%positions.length];
  const {stage,pockets}=slot(place,between(.408,.598));
  const compose=half=>{
   const edge=(base+half)%2;
   if(place===2){
    const order=(base+half)%4;
    const two=order===2||order===3;
    return [...split(pockets[0],order===2?1:0,edge),...split(pockets[1],two?0:2,1-edge)]
   }
   const pattern=[5,3,1,6,5,4,2,3,6,1,5,2];
   const shape=pattern[(Math.floor(base/3)+base+half*5)%pattern.length];
   return split(pockets[0],safe&&shape===4?3:shape,edge)
  };
  result.frames=wide?[0,1].flatMap(j=>compose(j).map(([x,y,w,h])=>[(x+j)/2,y,w/2,h])):compose(0);
  result.stage=stage
 }else{
  // Preserve the art-specific voids of every other preset. Subdividing a
  // roomy frame changes the number of columns without intruding on an
  // illustration. An explicit placement keeps its chosen column count.
  result.frames=src.frames.flatMap((f,i)=>{
   const n=(base+i*5)%7,edge=(base+i)%2,w=f[2]*(wide?2:1),h=f[3];
   if(!explicit&&w>.69&&h>.48)return split(f,n,edge);
   if(!explicit&&w>.70&&h>.29&&n%3===0)return columns(f,edge);
   if(!explicit&&h>.54&&n%2===1)return shelves(f,edge,n===3?3:2);
   const cut=between(.04,.18)*(.49+strength);
   const q=rag(f,0,edge,cut);
   const offset=q[3]*between(.04,.12)*(.30+strength);
   return [ [q[0],q[1]+(n%2?offset:0),q[2],q[3]-offset] ]
  });
  if(fault){
   // Find the largest unoccupied rectangle for explicit layouts, including
   // an outside margin. Inspect only frame boundaries, never sample pixels.
   let best=0;
   const starts=[.035,...result.frames.map(f=>f[0]+f[2]+.012)];
   const ends=[.965,...result.frames.map(f=>f[0]-.012)];
   const rows=[...result.frames].sort((a,b)=>a[1]-b[1]);
   for(const x of starts)for(const end of ends){
    const w=end-x;if(w<.12)continue;
    let y=.054;
    for(const [a,b,c,d] of [...rows,[0,.948,1,0]]){
     if(a+c<x+.001||a>end-.001)continue;
     const h=b-.012-y;
     if(h>.072&&h*w>best){best=h*w;result.stage=[x,y,w,h]}
     y=Math.max(y,b+d+.012)
    }
   }
   if(!result.stage){
    result.frames=result.frames.map(([x,y,w,h])=>[x,.18+y*.8,w,.8*h]);
    result.stage=[.04,.048,.92,.12]
   }
  }
 }
 result.headScale*=1+between(-.16,.22)*strength;
 if(!safe){
  result.gap*=1+between(-.17,.4)*strength;
  if(!s.lead||s.lead===124)result.leading=Math.max(112,Math.min(147,src.leading+strength*between(-9,14)));
  result.indent=Math.min(.17,src.indent+strength*between(0,.094));
  result.ratio=Math.min(.76,src.ratio*between(.78,1.17));
  if((fault||!id)&&!explicit){
   result.align=base%4===1?'justify':'left';
   result.headAlign=['left','right','center','left'][base%4]
  }
 }
 return result
}
