// The editor presents the actual glyph runs. No raster type is placed behind them.
let visibleScene=null;
const liveSources=new WeakMap();
function liveURL(bitmap){
 if(bitmap.src&&bitmap.src.startsWith('data:'))return bitmap.src;
 if(liveSources.has(bitmap))return liveSources.get(bitmap);
 let img=bitmap;
 if(!img.toDataURL){
  img=canvas(bitmap.naturalWidth||bitmap.width,bitmap.naturalHeight||bitmap.height);
  img.getContext('2d').drawImage(bitmap,0,0)
 }
 const url=img.toDataURL('image/png');
 liveSources.set(bitmap,url);return url
}
function mountLive(scene){
 visibleScene=scene;
 let root=$('#liveSheet');
 if(!scene){root?.remove();return}
 const ns='http://www.w3.org/2000/svg';
 function elem(tag,attrs,parent){
  const n=document.createElementNS(ns,tag);
  for(const [k,v] of Object.entries(attrs))if(v!=null)n.setAttribute(k,String(v));
  if(parent)parent.appendChild(n);
  return n
 }
 if(!root){
  root=elem('svg',{id:'liveSheet',preserveAspectRatio:'none','aria-label':'Текст и фотографии разворота',lang:'ru'});
  holder.insertBefore(root,$('#before'))
 }
 const H=1600,W=H*scene.w/scene.h;
 root.setAttribute('viewBox','0 0 '+W+' '+H);
 const group=elem('g',{}),defs=elem('defs',{},group),clips=new Map();
 for(const q of photoPaint19(scene.items)){
  if(q.background||q.opacity===0)continue;
  const x=q.x*W,y=q.y*H,width=q.w*W,height=q.h*H,fill=q.color||'#171718';
  const meta={'data-unit':q.layerId16||q.uid,opacity:q.opacity??1};
  let g=group;
  if(q.clip){
   const key=q.clip.join(',');
   if(!clips.has(key)){
    const id='run-clip-'+clips.size,[l,t,w,h]=q.clip;
    elem('rect',{x:l*W,y:t*H,width:w*W,height:h*H},elem('clipPath',{id},defs));
    clips.set(key,id)
   }
   g=elem('g',{'clip-path':'url(#'+clips.get(key)+')'},group)
  }
  if(q.type==='text'&&q.text){
   const face=faceFor(q.font,q.weight),size=q.px*H;
   const attrs={...meta,'data-role':q.role,transform:'translate('+x+' '+q.baseline*H+') rotate('+(q.angle||0)+')',
     'font-family':face.alias+',Onest,sans-serif','font-size':size,'font-weight':face.weight,
     'letter-spacing':size*(q.tracking||0)/100,'text-anchor':'start',
     textLength:Math.max(.01,width),lengthAdjust:'spacingAndGlyphs',fill:q.stroke?'none':fill,
     stroke:q.stroke?fill:null,'stroke-width':q.stroke?q.stroke*H:null};
   if(q.outline)Object.assign(attrs,{stroke:q.outline,'stroke-width':.15*size,'stroke-linejoin':'round','paint-order':'stroke fill'});
   if(q.gaps&&Object.keys(q.gaps).length)
    attrs.dx=Array.from(q.text,(_,i)=>(q.gaps[i]||0)*size/1000).join(' ');
   if(q.justify&&q.text.includes(' ')){
    const spaces=q.text.split(' ').length-1;
    const natural=copyMeasure(q.font,q.weight,q.tracking||0)(q.text)*size;
    attrs['word-spacing']=(width/Math.max(.01,q.sx||1)-natural)/spaces
   }
   elem('text',attrs,g).textContent=q.text
  }else if(q.type==='image'&&q.bitmap){
   const transform=q.angle?'rotate('+q.angle+' '+(x+width/2)+' '+(y+height/2)+')':null;
   elem('image',{...meta,x,y,width,height,transform,href:liveURL(q.bitmap),preserveAspectRatio:'none'},g)
  }else if(q.type==='rect')elem('rect',{...meta,'data-unit':q.bandFor||q.bandRows?.find(Boolean)||q.uid,'data-band':q.bandFor||q.bandRows?.find(Boolean),'data-band-word':q.bandWord,x,y,width,height,fill,
   transform:q.angle?'rotate('+q.angle+' '+(x+width/2)+' '+(y+height/2)+')':null},g);
  else if(q.type==='line')elem('polyline',{...meta,points:q.points.map(([a,b])=>a*W+','+b*H).join(' '),fill:'none',stroke:fill,'stroke-width':q.stroke*H,'stroke-linecap':'round','stroke-linejoin':'round'},g);
  else if(q.type==='ellipse')elem('ellipse',{...meta,cx:x+width/2,cy:y+height/2,rx:width/2,ry:height/2,fill},g)
 }
 root.replaceChildren(group)
}
// Use the source block ID even when the preset put the type in another column.
function pickLiveAt(x,y,uid){
 const u=current(),scene=liveScene(u,buffer);
 if(!scene)return false;
 const inside=r=>x>=r.x-.001&&x<=r.x+r.w+.001&&y>=r.y-.001&&y<=r.y+r.h+.001;
 const size=baseSize(u),aspect=size.w/size.h;
 const target=scene.stock.slice().reverse().find(q=>q.uid&&(uid?q.uid===uid:inside(liveCropBox(q,aspect))));
 const changed=u.objects?.length?projectEdits(buffer,u):[];
 const n=changed.findLastIndex(o=>!o.hide&&(uid?o.liveId===uid:inside(o)));
 if(n<0&&(!target||target.type==='text'&&target.role!=='accent'))return false;
 activateObjects(true);
 selection=n>=0?objects()[n]:elementOf(liveTarget(target,aspect));
 renderProps();$('#words')?.focus();return true
}
function liveWordEdit(o,txt){
 if(o.liveBlock==null||o.liveRole==='accent'||o.kind!=='text'||!o.liveId||o.erase==='none')return;
 const entry=textLeaves(current(),buffer)[o.liveSide||0];
 const block=entry?.blocks.find(b=>b.rows[0]===o.liveBlock);
 if(!block)return;
 const lines=blockRowIds(entry.print,block).map(i=>entry.print.lines[i]);
 const row=o.liveRow||0;
 if(!lines[row])return;
 const edits=entry.leaf.textEdits??=[];
 let edit=edits.find(e=>e.rows.includes(o.liveBlock));
 if(!edit){edit={rows:block.rows.slice(),role:block.role};edits.push(edit)}
 if(lines.some(l=>l.rejoined)&&edit.lineCopy!=null){edit.text=edit.lineCopy;delete edit.lines}
 const line=(edit.lines??={})[row]??={};
 line.sourceText??=lines[row].text;line.text=txt.replace(/\s*\n\s*/gu,' ');
 edit.lineCopy=joinBlockText(lines.map((l,i)=>({text:edit.lines[i]?.text??l.text})));
 o.directText=true
}
