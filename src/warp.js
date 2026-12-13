// Invert the two page-coordinate maps at each destination pixel centre.
// A single premultiplied bilinear sample keeps white cutouts transparent.
window.warpSheet=function(plate,art,field,spread){
 const W=plate.width,H=plate.height;
 const result=document.createElement('canvas');result.width=W;result.height=H;
 const out=result.getContext('2d');
 if(field.t===0){out.drawImage(art,0,0);out.drawImage(plate,0,0);return result}
 const src=plate.getContext('2d'),bg=art.getContext('2d');
 const ys=new Float64Array(W),yb=new Float64Array(W);
 for(let x=0;x<W;x++){
  const [p,q]=field.vertical((x+.5)/W);
  ys[x]=1/q;yb[x]=(.5-H*p)/q-.5
 }
 const xs=new Float64Array(H),xb=new Float64Array(H);
 // Avoid a second pair of full-page RGBA buffers on print-size sheets.
 const tiled=W*H>3600000,tile=tiled?768:Math.max(W,H);
 const all=tiled?null:src.getImageData(0,0,W,H).data;
 for(let side=0;side<(spread?2:1);side++){
  const [l,b]=field.part(side),left=Math.round(W*l),right=Math.round(W*(l+b)),width=right-left;
  if(width<=0)continue;
  for(let y=0;y<H;y++){
   const [p,q]=field.horizontal((y+.5)/H,side);
   xs[y]=1/q;xb[y]=left+(.5-left-width*p)/q-.5
  }
  for(let top=0;top<H;top+=tile)for(let start=left;start<right;start+=tile){
   const end=Math.min(start+tile,right),bottom=Math.min(top+tile,H);
   const target=bg.getImageData(start,top,end-start,bottom-top),dst=target.data;
   let ox=0,oy=0,pitch=W,pix=all;
   if(tiled){
    // Both transforms are monotone along their working axis, so only
    // the two endpoints per column/row are needed for the source bounds.
    let lo=H,hi=-1;
    for(let x=start;x<end;x++){
     lo=Math.min(lo,top*ys[x]+yb[x]);hi=Math.max(hi,(bottom-1)*ys[x]+yb[x])
    }
    oy=Math.max(0,Math.floor(lo)-1);
    const last=Math.min(H-1,Math.ceil(hi)+1);
    let a=right,b=left-1;
    for(let y=oy;y<=last;y++){
     a=Math.min(a,start*xs[y]+xb[y]);b=Math.max(b,(end-1)*xs[y]+xb[y])
    }
    ox=Math.max(left,Math.floor(a)-1);
    pitch=Math.min(right,Math.ceil(b)+2)-ox;
    if(last<oy||pitch<=0){out.putImageData(target,start,top);continue}
    pix=src.getImageData(ox,oy,pitch,last-oy+1).data
   }
   let off=0;
   for(let y=top;y<bottom;y++)for(let x=start;x<end;x++,off+=4){
    const v=y*ys[x]+yb[x];
    if(v<-.5||v>=H-.5)continue;
    const sy=Math.max(0,Math.min(H-1,v)),y0=sy|0,y1=Math.min(H-1,y0+1),fy=sy-y0;
    const u0=x*xs[y0]+xb[y0],u1=x*xs[y1]+xb[y1];
    const u=u0+(u1-u0)*fy;
    if(u<left-.5||u>=right-.5)continue;
    const sx=Math.max(left,Math.min(right-1,u)),x0=sx|0,fx=sx-x0;
    const i=((y0-oy)*pitch+x0-ox)*4,j=i+(x0<right-1?4:0);
    const k=i+(y1-y0)*pitch*4,m=k+(j-i);
    const a=pix[i+3],b=pix[j+3],c=pix[k+3],d=pix[m+3];
    if(!(a|b|c|d))continue;
    const p=(1-fx)*(1-fy),q=fx*(1-fy),r=(1-fx)*fy,s=fx*fy;
    if((a&b&c&d)===255){
     dst[off]=pix[i]*p+pix[j]*q+pix[k]*r+pix[m]*s;
     dst[off+1]=pix[i+1]*p+pix[j+1]*q+pix[k+1]*r+pix[m+1]*s;
     dst[off+2]=pix[i+2]*p+pix[j+2]*q+pix[k+2]*r+pix[m+2]*s;
     dst[off+3]=255;continue
    }
    const pa=p*a,qa=q*b,ra=r*c,sa=s*d,alpha=pa+qa+ra+sa;
    if(alpha<=0)continue;
    const back=(255-alpha)*dst[off+3]/255,total=alpha+back;
    for(let ch=0;ch<3;ch++)dst[off+ch]=(pix[i+ch]*pa+pix[j+ch]*qa+pix[k+ch]*ra+pix[m+ch]*sa+dst[off+ch]*back)/total;
    dst[off+3]=total
   }
   out.putImageData(target,start,top)
  }
 }
 return result
};

