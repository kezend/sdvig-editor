// Pen marks in the coordinate system of the 100% proof. Keep them as
// polylines, including the partial strokes seen between slider positions.
function faultPen(k,ink='#111111'){
 const t=Math.min(1,Math.max(0,k)),out=[];
 let penSide=0;
 if(!t)return out;
 // A stroke consists of a starting point, then straight or cubic segments.
 // Sampling before trimming keeps the nib on its path when the slider moves.
 function draw(path,width,alpha=1,rough=.32,color=ink,delay=0,end=1){
  const f=Math.min(1,Math.max(0,(t-delay)/(end-delay)));
  if(!f)return;
  let [x,y]=path[0],total=0,seed=(x*177+y*31)|0;
  const jitter=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296-.5)*rough;
  const vertices=[[x,y,0]];
  for(const p of path.slice(1)){
   const [a,b]=p.slice(-2),curve=p.length===6;
   const n=Math.max(curve?10:1,Math.ceil(Math.hypot(a-x,b-y)/(curve?3:8)));
   for(let i=1;i<=n;i++){
    const v=i/n,r=1-v,l=vertices[vertices.length-1];
    const xx=(curve?r*r*r*x+3*r*r*v*p[0]+3*r*v*v*p[2]+v*v*v*a:x*r+a*v)+jitter();
    const yy=(curve?r*r*r*y+3*r*r*v*p[1]+3*r*v*v*p[3]+v*v*v*b:y*r+b*v)+jitter();
    total+=Math.hypot(xx-l[0],yy-l[1]);vertices.push([xx,yy,total])
   }
   x=a;y=b
  }
  const points=[[path[0][0]/1894,path[0][1]/1334]],len=f*total;
  for(let i=1;i<vertices.length;i++){
   const [a,b,c]=vertices[i-1],[d,e,h]=vertices[i];
   const z=Math.min(1,(len-c)/(h-c||1));
   points.push([(a+(d-a)*z)/1894,(b+(e-b)*z)/1334]);
   if(h>=len)break
  }
  out.push({type:'line',points,stroke:width/1334,color,opacity:alpha,penSide})
 }

 // Broken contour. The breaks correspond to the steps in the grey towers.
 const edge=(p,w=3.1)=>draw(p,w,.94,.42);
 edge([[454,46],[504,61]]);
 edge([[422,328],[422,294,448,238,473,204]]);
 edge([[424,310],[472,310]]);
 edge([[475,217],[512,244],[525,257]]);
 edge([[607,564],[627,542]]);
 edge([[520,662],[558,629,587,599,622,566]]);
 edge([[475,693],[509,664],[503,665]],2.8);
 edge([[474,889],[632,784]]);
 edge([[474,1049],[326,1143],[332,1142],[290,1169],[290,1293]]);
 edge([[183,1297],[407,1297]]);
 penSide=1;
 edge([[1358,62],[1396,74],[1421,89]]);
 edge([[1358,257],[1371,270,1393,306,1399,329]]);
 edge([[1375,331],[1402,408,1368,498,1335,538]]);
 edge([[1292,783],[1420,671]]);
 edge([[1286,1156],[1420,1156]],2.35);
 edge([[1178,1297],[1314,1297]]);

 // Proofreader's flourish, with extra pressure on downward loops.
 penSide=0;
 draw([[524,100],[507,88,536,68,529,94],[520,115,490,135,513,132],
  [536,127,559,86,551,111],[545,130,535,142,570,125],[588,115,616,48,595,73],
  [580,114,574,115,560,141],[551,172,605,147,622,112],[639,74,617,53,621,109],
  [621,129,642,109,654,91],[667,78,671,92,650,120],[624,152,690,122,701,62],
  [699,103,657,158,678,137],[705,119,715,80,712,70],[720,88,699,127,676,140],
  [705,123,728,96,730,70]],1.95,.96,.9);
 draw([[524,101],[517,171]],1.1,.42);
 draw([[508,132],[548,128,560,137,600,125],[635,116,670,111,706,108],[749,109]],1.3,.98,1);
 draw([[573,124],[596,103,615,49,595,73],[580,114,574,115,561,140],
  [551,172,605,147,622,112],[637,79,619,47,621,109]],3.05,.98,1,ink,.24);
 draw([[619,117],[626,126,643,106,654,91],[667,78,671,92,650,120]],3.5,.94,.77,ink,.47);
 draw([[680,61],[682,44,688,40,690,59]],2.85,.97,.64,ink,.68);

 // The long freehand arrow crosses the open paper just below the fold.
 penSide=undefined;
 draw([[1330,579],[1310,594,1315,596,1283,593],[1253,594,1214,617,1255,642],
  [1234,636,1201,634,1181,630],[1160,632],[1159,662],[1162,642]],1.94,.95,1.37);
 draw([[1148,664],[1136,681,1141,681,1149,679],[1133,669,1027,683,1037,699],
  [1045,710,1106,719,1062,708],[1022,705,1000,753,965,754],[957,754,970,746,978,750],
  [947,753,922,760,909,775],[902,785],[873,797]],2.1,.99,1.34,ink,.35);
 draw([[1148,664],[1136,681,1141,681,1149,679],[1133,669,1027,683,1037,699],
  [1045,710,1106,719,1062,708],[1022,705,1000,753,965,754]],2.83,.88,1.14,ink,.37);
 draw([[891,779],[873,797],[899,797]],1.76,.95,.9,ink,.971);

 // Two coarse horizontal strokes. The short cyan hits are the places
 // where the black pen crossed wet red ink in the original impression.
 function rule(x,y,dx,dy,spots){
  const at=u=>[x+dx*u,y+dy*u+3.4*Math.sin(7*u)+1.68*Math.sin(11*u)];
  const path=(a,b)=>Array.from({length:Math.ceil((b-a)*93)+1},(_,i)=>at(Math.min(b,a+i/93)));
  draw(path(0,1),3.67,.92,1.38);
  draw(path(.06,.96),5.5,.86,1.51,ink,.06,.96);
  draw(path(.29,.75),7.54,.83,1.61,ink,.29,.75);
  for(const [a,b] of spots)if(t>a)draw(path(a,b),4.18,.8,1.5,'#00a9a8',a,b)
 }
 rule(19,457,874,-1,[[.008,.051],[.20,.212],[.696,.732],[.825,.888]]);
 rule(950,365,909,-6,[[.338,.369],[.799,.844],[.911,.931]]);
 return out
}
