// Alternate printing forms for Разлом. Geometry is solved in points on one
// face only. Existing pictures stay native and the same text measurer feeds
// print, picking and the editor. Nothing here changes the base recipe.
function faultPlan21(u,scene,page,blocks,pics){
 const {side:j,clip,color}=page,cfg=filter21(u,j),s=pageStyle(u,j);
 const W=scene.w,H=scene.h,X=clip[0]*W,A=clip[2]*W;
 const power=clamp(s.power/100,0,2),v=cfg.form==='shift'?0:(cfg.turn||0)%6;
 const reverse=!!(v%2),right=!!j!==reverse,group=Math.floor(v/2);
 const ink=graphicLight(color)>.18?'#131315':'#ffffff';
 const hot=cfg.violet?'#5838ef':s.inkArt||s.inkHead||'#df2018';
 const text=blocks.map(b=>b.rows.map(r=>r.text).join(' ')).join(' ');
 const title=blocks.find(b=>b.head&&/\p{L}/u.test(b.rows[0].text))?.rows[0].text||text;
 const word=title.match(/\p{L}{3,16}/u)?.[0]||title.match(/\p{L}+/u)?.[0]||'';
 const margin=cfg.axis?.056:.041,full=1-margin*2;
 // In system mode the same six tracks set text measures, picture
 // shelves and column breaks. The offset of the moving anchor stays exact.
 const measure=w=>cfg.axis?full*clamp(Math.round(6*w/full),1,6)/6:w;
 const top=Math.max(page.y/H,.054),bottom=Math.min((page.y+page.h)/H,.946);
 const extra=[],front=[],height=bottom-top;
 const box=(x,y,w,h)=>({x:X+x*A,y:y*H,w:w*A,h:h*H});
 const cut=(x,y,w,h)=>[(X+x*A)/W,y,w*A/W,h];
 function strip(x,y,w,h,paint=hot,onTop=false){
  if(graphicMask(s)&2)return;
  (onTop?front:extra).push({type:'rect',generated:'shapes',side:j,clip,color:paint,display21:true,x:(X+x*A)/W,y,w:w*A/W,h})
 }
 function display(t,x,y,width,px,paint,window,outline=false){
  if(!t||cfg.form!=='glyph'&&(s.hideAccents||s.noDup||u.s.hideAccents||u.s.noDup))return;
  const font=s.headFamily||'Onest',weight=s.applyHead?s.headWeight:800;
  const face=layoutTextLine(t,{font,size:H*px,color:paint,weight,tracking:-2},scene,(X+x*A)/W,y,width*A/W);
  const sx=face.sx*width*A/W/Math.max(.00001,face.w);
  const rect=window?cut(...window):clip;
  extra.push({...face,type:'text',role:'accent',side:j,home15:j,display21:true,generated:true,clip:rect,
   sx,w:width*A/W,stroke:outline?.0016:0})
 }
 const grid=(cols=1,step=0,stagger=0)=>({columns:cols,step,stagger,mirror:right});
 // Enlarge a block into the quiet area if necessary. Only then try a
 // smaller point size. A turn varies the composition without a new seed.
 function pack(options){
  for(const [i,[b,g,gravity=0]] of options.entries()){
   const plan=photoTypeset19(blocks,b,g,i===options.length-1);
   if(plan)return {plan,box:{...b,y:b.y+gravity*(b.h-plan.height)}}
  }
 }
 let flow,gallery,frame,vertical=false;
 const has=pics.length;
 if(cfg.form==='pause'){
  const high=group===1,gh=has?(blocks.length?.205:.36):0;
  const rail=high?top:bottom-gh;
  const y=high&&has?top+gh+.028:top,h=height-(has?gh+.028:0);
  const k=clamp([.55,.44,.62][group]+.12*(1-power),.39,.7);
  const gravity=group===2?.52:high?1:0;
  flow=pack([k,.72,full].map(measure).map((w,i)=>[box(right?1-margin-w:margin,y,w,h),grid(i===2?2:1),gravity]));
  if(has)gallery=box(right?margin:1-margin-measure(.58),rail,measure(.58),gh);
  // A single, displaced fragment at the opposite edge.
  const length=.12+.21*power;
  strip(right?0:1-length,high?top+.31:bottom-.29,length,.0045);
  strip(right?length-.018:1-length,high?top+.31:bottom-.29,.018,.026,ink)
 }else if(cfg.form==='bleed'){
  frame=box(0,0,1,1);
  const shelf=has?.143:0;
  if(has)gallery=box(margin,reverse?bottom-shelf:top,full,shelf);
  const h=height-shelf-(has?.024:0),y=top+(has&&!reverse?shelf+.024:0);
  const w=[.45,.78,.53][group],gravity=reverse?0:1;
  flow=pack([w,Math.max(w,.69),full].map(measure).map((a,i)=>[
   box(right?1-margin-a:margin,y,a,h*(i===0?.73:1)),grid(a>.72?2:1,group===2?.105*power:0,.085),gravity]));
  if(!reverse&&flow)flow.box.y=(y+h)*H-flow.plan.height;
  const dy=reverse?.76:.21;
  strip(right?.76:0,dy,.24,.009,hot,true);
  strip(right?.73:.21,dy+.009,.06,.024,ink,true)
 }else if(cfg.form==='columns'){
  const gh=has?.215:0,high=group!==1;
  const y=top+(has&&high?gh+.021:0),h=height-(has?gh+.021:0);
  if(has)gallery=box(margin,high?top:bottom-gh,full,gh);
  const b=box(margin,y,full,h),small=clamp([.285,.36,.225][group]+.12*(1-power),.19,.41);
  const ratio=measure(small*full)/full,split=right?1-ratio:ratio,stagger=Math.min(.32,.23*power);
  flow=unequalColumns21(blocks,b,split,stagger,right);
  if(!flow)flow=pack([[b,grid(2,0,stagger)]]);
  const dy=high?top:bottom-.235;
  const line=margin+full*split;
  display(word,group===2?-.23:-.05,dy-.052,1.27,.28,hot,[0,dy-.04,1,.22]);
  strip(line-.004,top,.008,height,hot);
  strip(line-.034,y+(flow?.offset??stagger)*h,.068,.011,ink)
 }else if(cfg.form==='glyph'){
  const chars=Array.from(word.toUpperCase());
  const letter=cfg.letter||chars[group%chars.length]||text.match(/[\p{L}\p{N}]/u)?.[0]||'А';
  const width=1.07+.36*power,px=1.23+.46*power,dx=right?-.09:1-width+.09;
  const y=.5-px*.46+(group-1)*.059,gy=[.46,.32,.69][group];
  display(letter,dx+(right?-.055:.055),y-.025,width,px,ink,null,true);
  display(letter,dx,y,width,px,hot,[0,0,1,gy]);
  display(letter,dx+(right?-.105:.105)*power,y,width,px,hot,[0,gy,1,1-gy]);
  const gh=has?.211:0;
  if(has)gallery=box(right?margin:1-margin-measure(.56),reverse?bottom-gh:top,measure(.56),gh);
  const h=height-gh-(has?.024:0),ty=top+(has&&!reverse?gh+.024:0);
  flow=pack([[measure(.49),1],[measure(.67),1],[full,2]].map(([w,c])=>[box(right?1-margin-w:margin,ty,w,h),grid(c,.075*power,.14),reverse?0:1]));
  strip(right?.78:0,gy,.22,.006,ink)
 }else{
  // The anchor moves by a physical millimetre. At the centre line the
  // surrounding type changes its entry point, keeping the anchor recognisable.
  const delta=shiftPosition21(cfg),dx=pts(delta)/A,after=delta>0;
  const x=.5+dx,gh=has?.26:.063,rail=top+.045;
  if(has)gallery=box(x-measure(.61)/2,rail,measure(.61),gh);
  const y=rail+gh+.034,h=bottom-y;
  const w=measure(after?.79:.685);
  flow=pack([[box((after?1-margin-w:margin)+dx,y,w,h),grid(after?2:1,0,after?.09*power:0)],
   [box(margin,y,full,h),grid(2)]]);
  strip(x-.002,0,.004,rail+gh+.012,hot);
  strip(x-.029,rail+gh+.012,.058,.012,ink);
  if(!has)display(word,x-.285,rail-.019,.57,.105,hot);
  if(has)strip(after?x:0,rail+gh*.51,after?1-x:x,.0035,hot)
 }
 if(!flow)return;
 return {...flow,frame,gallery,vertical,flip:false,form:0,extra,front,filter21:cfg.form}
}

// True asymmetric measures. Re-break the remaining tokens when the column
// changes, including in the middle of one long paragraph. Balance by height.
function unequalColumns21(blocks,box,ratio,stagger,mirror){
 if(!blocks.length)return;
 const length=blocks.reduce((n,d)=>n+d.length,0);
 const dense=length>3400;
 const gap=box.w*(dense?.034:.043),cut=box.w*ratio;
 const cols=[{x:0,w:cut-gap/2,y:0},{x:cut+gap/2,w:box.w-cut-gap/2,y:0}];
 let scale=1,offset=stagger;
 function set(limit){
  cols[mirror?0:1].y=offset*box.h;
  const rows=[];let col=0,y=cols[0].y;
  for(const d of blocks){
   let i=0;
   for(const tokens of d.lines){
    let n=0;
    while(n<tokens.length){
     const f=cols[col];
     let size=d.pt*(d.explicit?1:scale);
     if(!dense&&!i&&d.head&&!d.explicit&&d.length<85){
      const longest=Math.max(1,...d.lines.flat().map(t=>d.measure(t)));
      size=Math.max(size,Math.min(f.w/longest,f.w*.145,size*(length<880?2.45:1.55)))
     }
     if(i&&d.head)size=rows.at(-1).size;
     const step=size*d.lead;
     const space=i||y===f.y?0:size*(dense?.19:d.head?.9:.58);
     // Keep a short title on one side of the rule. In particular,
     // balancing must not move its last word to the other column.
     let lines=1;
     if(!i&&d.head&&d.length<140){
      lines=0;
      for(const row of d.lines){
       for(let at=0;at<row.length;lines++)at=breakWords(row,at,f.w/size,d.measure).next
      }
     }
     if(y+space+step*lines>limit){
      if(col||!rows.length)return;
      col++;y=cols[col].y;continue
     }
     const next=breakWords(tokens,n,f.w/size,d.measure);
     if(next.next<=n)return;
     y+=space;
     rows.push({d,text:next.text,i:i++,x:f.x,y,size,step,width:f.w,col});
     n=next.next;y+=step
    }
   }
  }
  return {rows,scale,count:col+1,height:Math.max(...rows.map(q=>q.y+q.step))}
 }
 // Keep both measures even on bibliography pages. Recover vertical
 // room before changing automatic text sizes. Fixed sizes stay fixed.
 let lo=0,hi=box.h,plan;
 for(const factor of [1,.62,.3,.12]){
  offset=stagger*factor;plan=set(hi);
  if(plan)break
 }
 if(!plan&&blocks.some(d=>!d.explicit)){
  const min=Math.min(...blocks.filter(d=>!d.explicit).map(d=>d.pt));
  let a=Math.max(.78,8/min),b=1;
  if(a<1){
   scale=a;plan=set(hi);
   if(plan){
    for(let i=0;i<9;i++){
     scale=(a+b)/2;
     const p=set(hi);
     if(p){plan=p;a=scale}else b=scale
    }
    scale=plan.scale
   }
  }
 }
 if(!plan)return;
 for(let i=0;i<10;i++){
  const mid=(lo+hi)/2,p=set(mid);
  if(p){plan=p;hi=mid}else lo=mid
 }
 return {box,plan,offset}
}

// Retire only the active face's decorative plate. A shared line, word or
// texture keeps its exact original clip on the other side of the spine.
function cutFault21(items,active,fold){
 if(!active.size)return items;
 return items.flatMap(q=>{
  if(q.bookFurniture||q.manual||q.pinned||q.locked||q.timelineAnchor||q.bandFor||q.bandRows||
   q.background&&!q.generated||q.type==='image'&&q.uid||q.type==='text'&&q.role!=='accent')return q;
  if(q.generated==='texture'&&q.background&&!q.separateArt)return q;
  if(active.size===2||fold===1)return [];
  return liveSideClip(q,active.has(0)?fold:0,active.has(0)?1:fold)||[]
 })
}
