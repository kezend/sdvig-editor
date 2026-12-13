// Each physical page gets one sequence of frames and a single line breaker.
// Other presets alter the edges of those frames and the two insets of each
// line, before words and photos enter the sequence.
function mixFrameOptions(s,env){
 const parts=s.mixLayers.filter(m=>m.share>0&&m.s.power>0).map(m=>({
  share:m.share,opt:frameOptions(m.s,env)
 }));
 if(!parts.length)return frameOptions({...s,mixLayers:null,power:0},env);
 const lead=parts[0].opt;
 if(parts.length===1)return lead;
 const sum=parts.reduce((n,t)=>n+t.share,0);
 for(const p of parts)p.share/=sum;
 const blend=key=>parts.reduce((n,t)=>n+t.share*t.opt[key],0);
 const mixed={...lead};
 // Colour pairs, alignment, stage and font style remain paired with the
 // strongest layout. In particular a negative never fades to grey on grey.
 for(const key of ['leading','indent','headScale','gap','level','ratio'])mixed[key]=blend(key);
 mixed.mixRhythms=parts.map(({opt,share})=>({
  share,id:opt.id,amount:100*opt.ratio,
  form:opt.form,formAmount:opt.formAmount,formSeed:opt.formSeed,mirrorForm:opt.mirrorForm
 }));
 // If the user explicitly set a body position, use it without shifting
 // the columns into the margins. Still combine the rhythm and size.
 if(s.placement&&s.placement!=='auto')return mixed;
 const base=lead.frames;
 const fits=layers=>{
  if(lead.stage||layers.some(t=>t.opt.frames.length!==base.length))return false;
  // A positive linear combination preserves a separating axis if every
  // contributor has the same order along that axis.
  for(let i=0;i<base.length;i++)for(let j=i+1;j<base.length;j++){
   const before=(a,b,k)=>layers.every(t=>{
    const f=t.opt.frames;
    return f[a][k]+f[a][k+2]+.001<=f[b][k]
   });
   if(!before(i,j,0)&&!before(i,j,1)&&!before(j,i,0)&&!before(j,i,1))return false
  }
  return !env.wide||base.every((f,i)=>layers.every(({opt})=>(f[0]<.5)===(opt.frames[i][0]<.5)))
 };
 // Preset frames start at their final positions even for the first
 // percentage point. Scale the transfer of their geometry by the amount
 // actually applied. Typography already follows each preset's own power.
 const equal=fits(parts);
 const area=parts.reduce((n,t)=>n+t.share*clamp(t.opt.level),0);
 if(!area)return mixed;
 const geometry=t=>t.share*clamp(t.opt.level)/area;
 const target=base.map(row=>row.map(n=>n*geometry(parts[0])));
 const maps=equal?null:[0,1].map(axis=>mixFrameAxis(base,axis,env.wide,lead.stage));
 for(const layer of parts.slice(1)){
  const opt=layer.opt,share=geometry(layer);
  const x=equal?null:maps[0](opt.frames),y=equal?null:maps[1](opt.frames);
  for(let i=0;i<base.length;i++){
   const f=base[i],out=target[i];
   if(equal){
    for(let j=0;j<4;j++)out[j]+=opt.frames[i][j]*share
   }else{
    const left=x(f[0]),top=y(f[1]);
    const other=[left,top,x(f[0]+f[2])-left,y(f[1]+f[3])-top];
    for(let j=0;j<4;j++)out[j]+=stageLerp(f[j],other[j],.82)*share
   }
  }
 }
 mixed.frames=target;
 return mixed
}

// A tall single column, two narrow facing columns and a stepped passage
// do not have one-to-one corners. Transfer their respective distributions
// of whitespace instead: find the proportion of the occupied surface up
// to each edge, then locate that proportion in the other layout. Positive
// density in the gaps keeps the mapping strictly ordered. Pin the fold and
// the primary display area so neither can be crossed during interpolation.
function mixFrameAxis(frames,axis,wide,stage){
 const pins=[0,1];
 if(axis===0&&wide)pins.push(.5);
 if(stage)pins.push(stage[axis],stage[axis]+stage[axis+2]);
 const stops=[...new Set(pins)].sort((a,b)=>a-b);
 function build(rows,a,b){
  const edges=[a,b];
  for(const r of rows){
   const l=r[axis],h=l+r[axis+2];
   if(l>a&&l<b)edges.push(l);
   if(h>a&&h<b)edges.push(h)
  }
  edges.sort((x,y)=>x-y);
  const area=[0];
  for(let i=1;i<edges.length;i++){
   const x=edges[i-1],y=edges[i],mid=(x+y)/2;
   let d=.17;
   for(const f of rows)if(f[axis]<=mid&&mid<f[axis]+f[axis+2])d+=f[3-axis];
   area.push(area[i-1]+(y-x)*d)
  }
  const total=area.at(-1);
  return {edges,area:area.map(n=>n/total)}
 }
 const original=stops.slice(1).map((end,i)=>build(frames,stops[i],end));
 function project(value,x,y){
  if(value<=x[0])return y[0];
  for(let i=1;i<x.length;i++)if(value<=x[i])return stageLerp(y[i-1],y[i],(value-x[i-1])/(x[i]-x[i-1]));
  return y.at(-1)
 }
 return rows=>{
  const dest=stops.slice(1).map((end,i)=>build(rows,stops[i],end));
  return value=>{
   const k=stops.findIndex((t,i)=>i>0&&value<=t)-1;
   if(k<0)return value;
   const A=original[k],B=dest[k];
   return project(project(value,A.edges,A.area),B.area,B.edges)
  }
 }
}
function mixFrameInsets(opt,frame,fi,offset,advance,i,approx,serial,j){
 let left=0,right=0;
 for(const r of opt.mixRhythms){
  const [a,b]=r.form!=null?formInsets(r,frame,fi,offset,advance):copyShape(r,i%approx,approx,serial,j,approx);
  left+=r.share*a;right+=r.share*b
 }
 return [left,right]
}
