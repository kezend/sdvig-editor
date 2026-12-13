const plateKeys=['inkHead','inkBody','inkArt','headSpace'];
function roleColour(value,tone){
 if(!tone||typeof value!=='string')return value;
 const c=value.toLowerCase().trim();
 if(c==='white'||c==='transparent'||c==='#fff'||c==='#ffffff')return value;
 let rgb,alpha=1;
 if(/^#[a-f\d]{3}$/i.test(c))rgb=[...c.slice(1)].map(ch=>parseInt(ch+ch,16));
 if(/^#[a-f\d]{6}([a-f\d]{2})?$/i.test(c)){rgb=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));if(c.length===9)alpha=parseInt(c.slice(7),16)/255}
 if(c.startsWith('rgb')){rgb=(c.match(/[\d.]+/g)||[]).map(Number);alpha=rgb[3]??1}
 if(!rgb?.length)return tone;
 const white=Math.min(rgb[0],rgb[1],rgb[2])/255;
 if(white>.965)return value;
 const shade=white<.18?0:(white-.18)/.82;
 return 'rgba('+[1,3,5].map(i=>Math.round(255*shade+(1-shade)*parseInt(tone.slice(i,i+2),16))).join(',')+','+alpha+')'
}
// Recolour drawing operations. In particular, leave drawImage and its
// samples alone: a red car and a red letter are different kinds of content.
function roleContext(g,s){
 if(!s.inkHead&&!s.inkBody&&!s.inkArt)return g;
 return new Proxy(g,{
  get(ctx,k){
   const prop=ctx[k];if(typeof prop!=='function')return prop;
   if(['strokeText','fillText','fillRect','strokeRect','fill','stroke'].includes(k))return function(...args){
    const key=k.startsWith('stroke')?'strokeStyle':'fillStyle';
    const text=k.endsWith('Text'),size=Number(ctx.font.match(/([\d.]+)px/)?.[1])||0;
    const ink=text?(size>=24?s.inkHead:s.inkBody):s.inkArt;
    if(!ink)return prop.apply(ctx,args);
    const before=ctx[key];ctx[key]=roleColour(before,ink);
    try{return prop.apply(ctx,args)}finally{ctx[key]=before}
   };
   return prop.bind(ctx)
  },set(ctx,k,v){ctx[k]=v;return true}
 })
}
function recolourMarks(input,tone){
 if(!tone||!input.lines?.length)return input;
 const {width:w,height:h}=input.canvas,c=canvas(w,h),g=c.getContext('2d');
 g.drawImage(input.canvas,0,0);
 const im=g.getImageData(0,0,w,h),d=im.data,ink=[1,3,5].map(i=>parseInt(tone.slice(i,i+2),16));
 for(let i=0;i<d.length;i+=4){
  const a=Math.min(d[i],d[i+1],d[i+2]);
  if(a>=243)continue;
  const m=1-a/255;
  for(let j=0;j<3;j++)d[i+j]=a+ink[j]*m
 }
 g.putImageData(im,0,0);
 g.beginPath();
 for(const r of [...input.lines,...(input.images||[])])g.rect(Math.floor(w*r.x-2),Math.floor(h*r.y-2),Math.ceil(w*r.w+5),Math.ceil(h*r.h+5));
 g.clip();g.drawImage(input.canvas,0,0);return {...input,canvas:c}
}

// Composite the actual printed photographs back over coloured stock. Their
// perimeter follows the same leaf map as the ink, including the inner gutter.
function restoreStockPhotos(input,u,g,sheet,pos){
 const s=u.s,cut=gutter(u),warp=keepSource(s)&&!usesFrames(s)?pageField(s,cut,!!u.spread):null;
 const [ox,oy,w,h]=pos;
 g.save();g.globalCompositeOperation='source-over';g.beginPath();
 for(const r of input.images){
  const side=+(!!u.spread&&r.x+r.w*.5>=cut);
  if(sideVisible(u,spreadParts(u)?.[side]))continue;
  if(!warp){g.rect(ox+r.x*w,oy+r.y*h,r.w*w,r.h*h);continue}
  const coords=[[0,0],[1,0],[1,1],[0,1],[0,0]];
  for(let i=0;i<4;i++){
   const a=coords[i],b=coords[i+1];
   for(let j=0;j<64;j++){
    const t=j/64,[x,y]=warp.point(r.x+r.w*(a[0]*(1-t)+b[0]*t),r.y+r.h*(a[1]*(1-t)+b[1]*t),side);
    if(i+j===0)g.moveTo(ox+x*w,oy+y*h);else g.lineTo(ox+x*w,oy+y*h)
   }
  }
  g.closePath()
 }
 g.clip();g.drawImage(sheet,...pos);g.restore()
}
