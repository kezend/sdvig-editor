// Make a real, reusable static TrueType instance for the canvas, SVG and
// embedded PDF. No variable font data has to leave this browser.
const proAxes=(()=>{
 const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
 function tables(bytes){
  const d=view(bytes),map=new Map();
  for(let k=0;k<d.getUint16(4);k++){
   const p=12+16*k,t=String.fromCharCode(...bytes.subarray(p,p+4)),a=d.getUint32(p+8),n=d.getUint32(p+12);
   if(a+n>bytes.length)throw Error('Повреждена таблица '+t);
   map.set(t,bytes.subarray(a,a+n))
  }
  return map
 }
 const empty=()=>new Uint8Array();
 const fail=()=>{throw Error('Не удалось собрать начертание. Выбери другой вариативный TTF или статический шрифт.')};
 function axes(bytes){
  if(!bytes)return [];
  const f=tables(bytes).get('fvar');if(!f)return [];
  const d=view(f),out=[];
  for(let i=0;i<d.getUint16(8);i++){
   const p=d.getUint16(4)+i*d.getUint16(10);
   const tag=String.fromCharCode(...f.subarray(p,p+4));
   if(!/^[\x20-\x7e]{4}$/.test(tag))fail();
   out.push({tag,min:d.getInt32(p+4)/65536,def:d.getInt32(p+8)/65536,max:d.getInt32(p+12)/65536})
  }
  return out
 }
 function normal(map,ax,values){
  const av=map.get('avar'),a=av&&view(av);
  if(a&&a.getUint16(0)>1)fail();
  let p=8;
  return ax.map(({tag,min,max,def})=>{
   const v=clamp(values[tag]??def,min,max);
   let n=v===def?0:(v-def)/(v<def?def-min:max-def);
   if(a){
    const pairs=a.getUint16(p);p+=2;
    let x=-1,y=-1,done=false;
    for(let j=0;j<pairs;j++){
     const l=a.getInt16(p)/16384,r=a.getInt16(p+2)/16384;p+=4;
     if(!done&&n<=l){n=l===x?r:y+(n-x)*(r-y)/(l-x);done=true}
     x=l;y=r
    }
   }
   return Math.round(n*16384)/16384
  })
 }
 function readGlyph(bytes){
  if(bytes.length<10)return {x:[],y:[],ends:[],raw:bytes};
  const d=view(bytes),n=d.getInt16(0),x=[],y=[],ends=[],flags=[],components=[];
  let p=10;
  if(n<0){
   let f;
   do{
    f=d.getUint16(p);const gid=d.getUint16(p+2);p+=4;
    const word=!!(f&1),xy=!!(f&2),step=word?2:1;
    const val=j=>word?(xy?d.getInt16(j):d.getUint16(j)):(xy?d.getInt8(j):d.getUint8(j));
    x.push(val(p));y.push(val(p+step));p+=2*step;
    const size=f&8?2:f&64?4:f&128?8:0;
    components.push({f,gid,xy,t:bytes.slice(p,p+size)});p+=size
   }while(f&32);
   return {x,y,ends,components,raw:bytes}
  }
  if(!n)return {x,y,ends,raw:bytes};
  for(let j=0;j<n;j++){ends.push(d.getUint16(p));p+=2}
  p+=d.getUint16(p)+2;
  const count=ends.at(-1)+1;
  while(flags.length<count){
   const f=d.getUint8(p++),run=f&8?d.getUint8(p++)+1:1;
   for(let j=0;j<run;j++)flags.push(f)
  }
  if(flags.length!==count)fail();
  for(const [target,bit] of [[x,2],[y,4]]){
   let total=0;
   for(const f of flags){
    const plus=f&(bit*8);
    if(f&bit)total+=d.getUint8(p++)*(plus?1:-1);
    else if(!plus){total+=d.getInt16(p);p+=2}
    target.push(total)
   }
  }
  return {x,y,ends,flags,raw:bytes}
 }
 function interpolate(ds,coords,inds,ends){
  let first=0,at=0;
  for(const last of ends){
   const begin=at;
   while(at<inds.length&&inds[at]<=last)at++;
   for(let j=begin;j<at;j++){
    const l=inds[j],r=inds[j+1<at?j+1:begin];
    let a=coords[l],b=coords[r],da=ds[l],db=ds[r];
    if(a>b){[a,b]=[b,a];[da,db]=[db,da]}
    for(let k=l===last?first:l+1;k!==r;k=k===last?first:k+1){
     const v=coords[k];
     ds[k]=a===b?(da===db?da:0):v<=a?da:v>=b?db:da+(db-da)*(v-a)/(b-a)
    }
   }
   first=last+1
  }
 }
 function reader(arr,pos){
  const d=view(arr),byte=()=>d.getUint8(pos++),word=()=>{pos+=2;return d.getUint16(pos-2)};
  function points(){
   let count=byte();if(!count)return null;
   if(count&128)count=(count&127)*256+byte();
   const out=[];let sum=0;
   while(out.length<count){
    const r=byte(),len=(r&127)+1;
    for(let i=0;i<len;i++){const n=r&128?word():byte();sum+=n;out.push(sum)}
   }
   if(out.length!==count)fail();
   return out
  }
  function deltas(count){
   const out=new Float64Array(count);let j=0;
   while(j<count){
    const r=byte(),len=(r&63)+1;
    if(r&128)j+=len;
    else for(let k=0;k<len;k++){
     if(r&64){out[j++]=d.getInt16(pos);pos+=2}else out[j++]=d.getInt8(pos++)
    }
   }
   if(j!==count)fail();
   return out
  }
  return {points,deltas,offset:()=>pos}
 }
 function variation(data,location){
  const g=view(data),cnt=location.length,base=g.getUint32(16),wide=g.getUint16(14)&1;
  if(cnt!==g.getUint16(4))fail();
  const coord=p=>location.map((_,j)=>g.getInt16(p+2*j)/16384);
  const shared=Array.from({length:g.getUint16(6)},(_,i)=>coord(g.getUint32(8)+i*cnt*2));
  const offset=i=>base+(wide?g.getUint32(20+4*i):g.getUint16(20+i*2)*2);
  function scale(peak,lo,hi){
   let f=1;
   for(let j=0;j<cnt;j++){
    const p=peak[j],n=location[j];if(!p||p===n)continue;
    const l=lo?lo[j]:Math.min(0,p),r=hi?hi[j]:Math.max(0,p);
    if(l>p||p>r||l<0&&r>0)continue;
    if(n<=l||n>=r)return 0;
    f*=n<p?(n-l)/(p-l):(r-n)/(r-p)
   }
   return f
  }
  return (i,q)=>{
   const origin=offset(i),len=q.x.length+4,dx=new Float64Array(len),dy=new Float64Array(len);
   if(origin===offset(i+1))return [dx,dy];
   const flags=g.getUint16(origin),num=flags&4095;
   let dp=origin+g.getUint16(origin+2),h=origin+4,common=null;
   if(flags&32768){const c=reader(data,dp);common=c.points();dp=c.offset()}
   for(let j=0;j<num;j++){
    const size=g.getUint16(h),tag=g.getUint16(h+2),s=dp;h+=4;dp+=size;
    const get=()=>{const c=coord(h);h+=2*cnt;return c};
    const peak=tag&32768?get():shared[tag&4095];
    const k=tag&16384?scale(peak,get(),get()):scale(peak);
    if(!k)continue;
    const d=reader(data,s),idx=tag&8192?d.points():common;
    if(idx&&(idx.at(-1)>=len||idx.some((v,n)=>n&&v<=idx[n-1])))fail();
    for(const [sum,coords] of [[dx,q.x],[dy,q.y]]){
     const vals=d.deltas(idx?idx.length:len);
     if(idx){
      const add=new Float64Array(len);
      for(let j=0;j<idx.length;j++)add[idx[j]]=vals[j];
      if(q.ends.length)interpolate(add,coords,idx,q.ends);
      for(let j=0;j<len;j++)sum[j]+=add[j]*k
     }else for(let j=0;j<len;j++)sum[j]+=vals[j]*k
    }
   }
   return [dx,dy]
  }
 }
 const pad=n=>(n+3)&~3;
 function encode(q,head){
  const {x,y,raw,flags,components,ends}=q;
  if(!x.length)return empty();
  const bytes=new Uint8Array(16+ends.length*2+x.length*(components?16:5)),d=view(bytes);
  bytes.set(raw.subarray(0,10));let p=10;
  const put=v=>{d.setInt16(p,v);p+=2};
  if(components){
   components.forEach(({f,gid,t},i)=>{
    put((f|1)&~256);put(gid);put(x[i]);put(y[i]);bytes.set(t,p);p+=t.length
   })
  }else{
   let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
   for(let i=0;i<x.length;i++){x0=Math.min(x0,x[i]);x1=Math.max(x1,x[i]);y0=Math.min(y0,y[i]);y1=Math.max(y1,y[i])}
   [x0,y0,x1,y1].forEach((v,j)=>{d.setInt16(2+j*2,v);head[j]=j<2?Math.min(head[j],v):Math.max(head[j],v)});
   ends.forEach(put);put(0);
   for(const f of flags)bytes[p++]=f&65;
   for(const vals of [x,y]){let last=0;for(const v of vals){put(v-last);last=v}}
  }
  return bytes.subarray(0,p)
 }
 function names(label,post){
  const rows=[ [1,label],[2,'Regular'],[3,post],[4,label],[5,'Version 1.0'],[6,post],[16,label],[17,'Regular'] ];
  const p=6+rows.length*12,b=new Uint8Array(p+rows.reduce((n,v)=>n+2*v[1].length,0)),d=view(b);
  d.setUint16(2,rows.length);d.setUint16(4,p);let loc=p;
  for(const [i,[id,text]] of rows.entries()){
   [3,1,1033,id,text.length*2,loc-p].forEach((x,k)=>d.setUint16(6+12*i+2*k,x));
   for(let j=0;j<text.length;j++){d.setUint16(loc,text.charCodeAt(j));loc+=2}
  }
  return b
 }
 function pack(map){
  const tags=[...map.keys()].sort(),n=tags.length,e=Math.floor(Math.log2(n));
  const b=new Uint8Array(12+16*n+tags.reduce((s,t)=>s+pad(map.get(t).length),0)),d=view(b);
  d.setUint32(0,0x10000);[n,16<<e,e,n*16-(16<<e)].forEach((v,i)=>d.setUint16(4+2*i,v));
  const checksum=(off,size)=>{let v=0;for(let j=0;j<size;j+=4)v=(v+d.getUint32(off+j))>>>0;return v};
  let off=12+16*n,head;
  for(const [i,t] of tags.entries()){
   const start=12+16*i,arr=map.get(t);
   for(let j=0;j<4;j++)b[start+j]=t.charCodeAt(j);
   b.set(arr,off);
   if(t==='head'){head=off;d.setUint32(head+8,0)}
   d.setUint32(start+4,checksum(off,arr.length));d.setUint32(start+8,off);d.setUint32(start+12,arr.length);
   off+=pad(arr.length)
  }
  d.setUint32(head+8,0xb1b0afba-checksum(0,b.length));
  return b
 }
 function instance(bytes,settings,base='Шрифт'){
  const map=tables(bytes),ax=axes(bytes);
  if(!ax.length||!map.has('gvar')||!map.has('glyf'))fail();
  const location=normal(map,ax,settings),apply=variation(map.get('gvar'),location);
  const change=name=>{const a=Uint8Array.from(map.get(name));map.set(name,a);return view(a)};
  const head=change('head'),hhea=change('hhea'),old=view(map.get('loca')),glyf=map.get('glyf'),hmtx=view(map.get('hmtx'));
  const count=view(map.get('maxp')).getUint16(4),hm=hhea.getUint16(34),long=head.getInt16(50)===1;
  const off=i=>long?old.getUint32(4*i):2*old.getUint16(2*i);
  const loca=new Uint8Array(4*(count+1)),ld=view(loca),metrics=new Uint8Array(count*4),md=view(metrics);
  let total=0,max=0;const glyphs=[],box=[0,0,0,0];
  for(let i=0;i<count;i++){
   const raw=glyf.subarray(off(i),off(i+1)),q=readGlyph(raw),n=q.x.length;
   const [dx,dy]=apply(i,q);
   for(let j=0;j<n;j++)if(!q.components||q.components[j].xy){q.x[j]+=Math.round(dx[j]);q.y[j]+=Math.round(dy[j])}
   const advance=hmtx.getUint16(Math.min(i,hm-1)*4),bearing=hmtx.getInt16(i<hm?i*4+2:hm*4+2*(i-hm));
   const v=encode(q,box);
   const w=clamp(advance+Math.round(dx[n+1]-dx[n]),0,65535);
   const diff=v.length?view(v).getInt16(2)-view(raw).getInt16(2):0;
   md.setUint16(i*4,w);md.setInt16(i*4+2,bearing+diff-Math.round(dx[n]));
   ld.setUint32(4*i,total);glyphs.push(v);total+=pad(v.length);max=Math.max(max,w);
   if(total>192000000)fail()
  }
  const outlines=new Uint8Array(total);glyphs.forEach((v,i)=>outlines.set(v,ld.getUint32(i*4)));
  ld.setUint32(4*count,total);head.setInt16(50,1);hhea.setUint16(34,count);hhea.setUint16(10,max);
  box.forEach((v,i)=>{const p=36+i*2;head.setInt16(p,i<2?Math.min(v,head.getInt16(p)):Math.max(v,head.getInt16(p)))});
  const label=ax.filter(a=>settings[a.tag]!=null&&settings[a.tag]!==a.def).map(a=>a.tag+Number(settings[a.tag].toFixed(2))).join(' ');
  let code=2166136261;for(const t of base+label)code=Math.imul(code^t.charCodeAt(0),16777619);
  const post='SVInstance'+(code>>>0).toString(16);
  map.set('name',names(base.slice(0,35)+' · '+(label||'Обычный'),post));
  if(map.has('OS/2')&&settings.wght!=null)change('OS/2').setUint16(4,clamp(Math.round(settings.wght),1,1000));
  map.set('glyf',outlines);map.set('loca',loca);map.set('hmtx',metrics);
  for(const t of ['gvar','fvar','avar','HVAR','MVAR','VVAR','STAT','cvar','cvt ','fpgm','prep','DSIG','hdmx','LTSH','VDMX','GDEF','GPOS','GSUB','BASE','JSTF','VARC','morx','kerx','meta','Feat','trak','AAT ','feat','ankr','vhea','vmtx','opbd','prop'])map.delete(t);
  return pack(map)
 }
 return {axes,instance}
})();

