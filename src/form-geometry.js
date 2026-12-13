// A form is a complete edition of the same story. Its number is fixed by
// the roll, not by the power slider or the number of breaks in a paragraph.
const randomFormNames=['Арка','Ступени','Песочные часы','Клин','Веер','Колоннада',
 'Волна','Орбита','Разрез','Раструб','Складки','Спираль'];
function randomFormName(s){
 if(nativeFaultRoll(s))return 'Разлом · '+String((secondFaultDeck(s)?13:1)+(s.variant-1)%12).padStart(2,'0');
 if(bookRoll(s)){
  const i=(s.variant-1)%bookPatterns.length;
  if(s.shapeMode==='blocks'&&(i===2||i===9))return i===2?'Широкая полоса':'Правый край';
  return bookPatterns[i]
 }
 return s?.shapeMode==='form'&&s.variant>0?randomFormNames[(s.variant-1)%randomFormNames.length]:''
}
function formSettings(src,s,env,id,level,between){
 const k=(s.variant-1)%12,wide=!!env.wide,safe=s.read==='on';
 const depth=Math.min(1,level),extra=Math.min(1,Math.max(0,level-1));
 const explicit=s.placement&&s.placement!=='auto',fault=+id===12;
 const flipped=!!(Math.floor(s.variant/12)%2)^!!(env.spread&&env.side);
 const opt={...src,form:k,mirrorForm:flipped,formSeed:between(.1,.9)};
 const energy=(.23+.68*depth+.09*extra)*(safe?.32:1);
 opt.formAmount=energy;
 // A field is either a display form or a story pocket. Subdivide full-width
 // pockets before flowing the text of a spread. Only display type may bridge
 // the centre of a file whose two leaves are supplied on one sheet.
 if(fault&&!explicit){
  const g=.031,cut=between(-.026,.026),size=.24+.165*depth+.038*extra+cut;
  const card=(x,y,w,h)=>[x,y,w,h];
  const top=h=>[card(0,0,1,h),card(0,h+g,1,1-h-g)];
  const bottom=h=>[card(0,1-h,1,h),card(0,0,1,1-h-g)];
  const inline=(w,h)=>[card(0,0,w,h),card(w+g,0,1-w-g,h),card(0,h+g,1,1-h-g)];
  const inner=(w,h)=>[card((1-w)/2,(1-h)/2,w,h),
   card(0,0,1,(1-h)/2-g),card(0,(1+h)/2+g,1,(1-h)/2-g)];
  const spine=w=>[card((1-w)/2,0,w,1),
   card(0,0,.5-w/2-g,1),card(.5+w/2+g,0,.5-w/2-g,1)];
  const columns=(f,n,drop=0)=>{
   const [x,y,w,h]=f,gap=wide?.018:.028,col=(w-(n-1)*gap)/n;
   return Array.from({length:n},(_,i)=>{
    const off=drop*((i+k)%n)/(n-1);
    return card(x+i*(col+gap),y+off,col,h-off)
   })
  };
  let plan;
  switch(k){
   case 0:plan=top(size+.043);break;
   case 1:plan=inline(wide?.48:.37+cut,.57+size*.22);break;
   case 2:plan=inner(.96,size*.79);break;
   case 3:plan=wide?spine(.215+size*.24):[card(0,0,.334+cut,1),card(.367+cut,0,.633-cut,1)];break;
   case 4:plan=inline(wide?.48:.529+cut,.524+size*.21);break;
   case 5:{
    const [a,b]=top(size*.895);plan=[a,...columns(b,wide?4:safe?2:3,.113*energy)];break
   }
   case 6:plan=bottom(size-.025);break;
   case 7:plan=inner(wide?.434:.87,size+.03);break;
   case 8:plan=spine(wide?.134+cut:.151+size*.24);break;
   case 9:{
    const [a,b]=bottom(size+.041);plan=[a,...columns(b,2,.128*energy)];break
   }
   case 10:plan=top(size*.76);break;
   case 11:{
    const w=wide?.482:.39+size*.245;
    plan=[card(1-w,0,w,1),card(0,0,1-w-g,1)];break
   }
  }
  const map=([x,y,w,h])=>[.04+.92*(flipped?1-x-w:x),.057+y*.867,.92*w,h*.867];
  opt.stage=map(plan[0]);
  opt.frames=plan.slice(1).flatMap(f=>wide&&f[2]>.55?columns(f,2):[f]).map(map);
  if(flipped)opt.frames.sort((a,b)=>Math.abs(a[1]-b[1])<.14?a[0]-b[0]:a[1]-b[1])
 }else if(!explicit){
  // Outside Разлом preserve each preset's drawing space. Split only a
  // generous field, and use a varying inset in the other fields.
  opt.frames=src.frames.flatMap(([x,y,w,h],i)=>{
   const cols=(k+i)%6;
   if((cols===1||cols===3||cols===5)&&w*(wide?2:1)>.69&&h>.23){
    const split=w*between(.386,.57),gap=w*.052,offset=.164*h*energy;
    return [[x,y,split-gap/2,h-offset],[x+split+gap/2,y+offset,w-split-gap/2,h-offset]]
   }
   const pad=between(.01,.121)*energy;
   return [[x+(i+k)%2*pad*w,y,w*(1-pad),h]]
  })
 }
 opt.align=safe?src.align:['center','left','center','left','left','justify','left','justify','left','right','left','center'][k];
 opt.headAlign=['center','left','center','right','left','left','right','center','left','right','center','center'][k];
 opt.headScale*=1+([1.21,1.37,.85,1.48,1.26,.79,1.36,1.19,1.54,1.68,1.13,.96][k]-1)*energy;
 if(!safe&&(!s.lead||s.lead===124))opt.leading=Math.max(112,Math.min(143,src.leading+between(-7,12)*energy));
 opt.indent*=1-.73*energy;
 opt.gap*=1+between(-.26,.47)*energy;
 return opt
}

// Vary both margins before line breaking. Narrow positions receive fewer
// words, never a compressed raster copy of the preceding full line.
function formInsets(opt,frame,fi,offset,height){
 const {sin,cos,abs,max,min,sqrt,floor,PI}=Math;
 const p=max(0,min(1,(offset+height*.5)/frame[3])),k=opt.form;
 const x=2*p-1,d=abs(x),arch=sqrt(max(0,1-x*x)),t=p*2*PI;
 const flip=!!opt.mirrorForm!==!!(fi%2),amp=opt.formAmount*(frame[2]<.29?.64:1);
 const a=opt.formSeed,step=min(5,floor(6*p))/5;
 let l=0,r=0;
 switch(k){
  case 0:l=r=.34*(1-sqrt(max(0,1-(max(0,1-1.55*p))**2)));break;
  case 1:l=.46*step;r=.12*(1-step);break;
  case 2:l=r=.29*(1-d);break;
  case 3:l=.59*p;r=.02;break;
  case 4:l=.35*(1-p)**2;r=.47*p**2;break;
  case 5:l=.16*(fi%2);r=.13*(1-fi%2)+.07*floor(p*3);break;
  case 6:l=.19+.19*sin(t*1.37+a);r=.19-.19*sin(t*1.37+a);break;
  case 7:l=0;r=.56*sqrt(max(0,1-((p-.51)/.395)**2));break;
  case 8:l=p<.43?.02:.351;r=p<.43?.351:.02;break;
  case 9:l=.5*(1-p)**1.74;r=.092*(1-p);break;
  case 10:l=.37*abs(2*(p*2.6%1)-1);r=.38-l;break;
  case 11:l=.257*(1-arch)+.197*(1+cos(2*t+a))*.5;r=.22*(1-arch)+.144*(1+sin(2*t+a))*.5;break
 }
 return flip?[r*amp,l*amp]:[l*amp,r*amp]
}
