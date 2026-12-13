// Remove the movable content of one physical leaf. Leave any artwork which
// was printed directly on the page (rules, colour fields, vector drawings).
function cleanFlowPaper(input,keepImages=false){
 const {canvas:src,lines=[],images=[]}=input,W=src.width,H=src.height;
 const box=q=>({
  x:Math.max(0,Math.floor(q.x*W)),y:Math.max(0,Math.floor(q.y*H)),
  r:Math.min(W,Math.ceil((q.x+q.w)*W)),b:Math.min(H,Math.ceil((q.y+q.h)*H))
 });
 const overlaps=(a,b)=>a.x<b.r&&a.r>b.x&&a.y<b.b&&a.b>b.y;
 const photos=images.map(box),plain=[],onPhoto=[];
 for(let i=0;i<lines.length;i++){
  const p=box(lines[i]);
  p.retouched=!!lines[i].fontSize;
  if(p.x>=p.r||p.y>=p.b)continue;
  if(photos.some(q=>overlaps(p,q))){
   if(keepImages){onPhoto.push(i);continue}
   if(photos.some(q=>q.x<=p.x&&q.r>=p.r&&q.y<=p.y&&q.b>=p.b))continue
  }
  plain.push(p)
 }
 // Only rebuild the ink in a photographic background. The ordinary branch
 // handles flat stock directly without building a separate mask per glyph.
 const out=onPhoto.length?drawBlockEdits(input,[{erase:onPhoto}]):canvas(W,H);
 const g=out.getContext('2d',{willReadFrequently:true});
 if(!onPhoto.length)g.drawImage(src,0,0);
 if(!plain.length&&(keepImages||!photos.length))return out;
 const pixels=g.getImageData(0,0,W,H),data=pixels.data;
 const color=(x,y)=>{
  const k=(y*W+x)*4;
  return data[k]*65536+data[k+1]*256+data[k+2]
 };
 const white=0xffffff;
 function paper(c){
  const r=c>>16,b=c&255,g=(c>>8)&255,m=Math.min(r,g,b);
  return m>=246&&Math.max(r,g,b)-m<6?white:c
 }
 // A photo gives no information about the paper underneath it. Sample
 // immediately outside its trim; for text also sample the line's own rim.
 function rim(p,text,fallback){
  const {x,y,r,b}=p,n=new Map();
  let best=fallback,hits=0;
  function take(u,v,weight){
   if(u<0||v<0||u>=W||v>=H)return;
   const c=paper(color(u,v)),score=(n.get(c)||0)+weight;
   n.set(c,score);if(score>hits){hits=score;best=c}
  }
  const dx=Math.max(1,Math.floor((r-x)/96)),dy=Math.max(1,Math.floor((b-y)/96));
  for(let u=x;u<r;u+=dx){
   take(u,y-2,1);take(u,b+1,1);
   if(text){take(u,y,2);take(u,b-1,2)}
  }
  for(let v=y;v<b;v+=dy){
   take(x-2,v,1);take(r+1,v,1);
   if(text){take(x,v,2);take(r-1,v,2)}
  }
  return hits>2?best:fallback
 }
 const stock=rim({x:0,y:0,r:W,b:H},true,white);
 // A slightly grey scan or simulated white paper should not leave an
 // off-white rectangle against the pure white of the new layout.
 if(stock===white&&!(keepImages&&photos.length)){
  let near=0;
  for(let i=0;i<144;i++){
   const u=Math.floor((i%12+.5)*W/12),v=Math.floor((Math.floor(i/12)+.5)*H/12);
   const c=color(u,v);
   if(c!==white&&paper(c)===white)near++
  }
  if(near>32){
   for(let k=0;k<data.length;k+=4){
    const r=data[k],g=data[k+1],b=data[k+2],lo=Math.min(r,g,b);
    if(lo>=246&&Math.max(r,g,b)-lo<6)data[k]=data[k+1]=data[k+2]=255
   }
   g.putImageData(pixels,0,0)
  }
 }
 const css=c=>'#'+c.toString(16).padStart(6,'0');
 for(const p of plain){
  const c=rim(p,true,stock);
  const padded={x:Math.max(0,p.x-1),y:Math.max(0,p.y-1),r:Math.min(W,p.r+1),b:Math.min(H,p.b+1)};
  const {x,y,r,b}=keepImages&&photos.some(q=>overlaps(padded,q))?p:padded;
  g.fillStyle=css(c);g.fillRect(x,y,r-x,b-y);
  // Continue a straight printed separator across an otherwise empty run.
  // Three matching samples keep ascenders and descenders out of this test.
  if(y>0&&b<H)for(let u=x;u<r;u++){
   const a=color(u,y-1),d=color(u,b);
   if(paper(a)!==c&&a===d&&a===color(u,(y+b)>>1)){
    g.fillStyle=css(a);g.fillRect(u,y,1,b-y)
   }else{
    // Keep a divider that starts or ends partway through this run.
    if(paper(a)!==c&&y>2&&color(u,y-3)===a){
     let v=y;while(v<b&&color(u,v)===a)v++;
     if(v-y>2){g.fillStyle=css(a);g.fillRect(u,y,1,v-y)}
    }
    if(paper(d)!==c&&b+2<H&&color(u,b+2)===d){
     let v=b;while(v>y&&color(u,v-1)===d)v--;
     if(b-v>2){g.fillStyle=css(d);g.fillRect(u,v,1,b-v)}
    }
   }
  }
  if(x>0&&r<W)for(let v=y;v<b;v++){
   const a=color(x-1,v);
   if(paper(a)!==c&&a===color(r,v)&&a===color((x+r)>>1,v)){
    g.fillStyle=css(a);g.fillRect(x,v,r-x,1)
   }
  }
  // Replacing a face can shorten the PDF's box, leaving a single antialiased
  // punctuation pixel outside the new advance. Never touch a connected mark.
  if(p.retouched&&c===white&&!keepImages){
   const end=Math.min(W-1,r+2*(b-y));
   g.fillStyle='#fff';
   for(let v=Math.max(1,y);v<Math.min(H-1,b);v++)for(let u=r;u<end;u++){
    const a=color(u,v);
    if(a===white||a<0xb8b8b8||a%0x010101)continue;
    if(color(u-1,v)===white&&color(u+1,v)===white&&color(u,v-1)===white&&color(u,v+1)===white&&
       color(u-1,v-1)===white&&color(u+1,v-1)===white&&color(u-1,v+1)===white&&color(u+1,v+1)===white)g.fillRect(u,v,1,1)
   }
  }
 }
 if(!keepImages)for(const q of photos){
  if(!(q.r>q.x&&q.b>q.y))continue;
  g.fillStyle=css(rim(q,false,stock));g.fillRect(q.x-1,q.y-1,q.r-q.x+2,q.b-q.y+2)
 }
 return out
}
