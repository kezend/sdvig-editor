/* Recover a reading stream from one leaf. Distances use page height as a
   common unit on both axes. Never deduplicate words or repeated paragraphs. */
(()=>{
  const median=xs=>xs.length?xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)]:.016;
  const caption=/^(?:рис\.?\s*\d|ил(?:л|люстрация)?\.?\s*\d|фиг\.?\s*\d|табл\.?\s*\d|fig(?:ure)?\.?\s*\d|plate\s+\d|(?:деталь|фрагменты?|источник|фото|примечание|source|note|credit|photo)\s*[:.])/iu;
  const ended=s=>/[.!?…][»”’"'\])]*$/u.test(s);
  function join(a,b) {
    if(!a)return b;
    if(a.endsWith('\u00ad'))return a.slice(0,-1)+b;
    if(/[\p{L}][-‐]$/u.test(a)&&/^\p{Ll}/u.test(b)){
      // Retain lexical hyphens where alignment alone would be ambiguous.
      const l=(a.match(/([\p{L}]+)[-‐]$/u)||[])[1]?.toLowerCase();
      const r=b.match(/^\p{L}+/u)?.[0]||'';
      const fixed=/^(?:кое|вице|северо|юго|научно|социально|non|well|self|full|real|high|low|cross|open|long|short|state)$/u.test(l)||
        (l==='по'&&/(?:ому|ему|ски|цки|ьи|прежнему|разному|моему)$/u.test(r))||
        (l==='из'&&/^(за|под)$/u.test(r))||
        (/^(?:как|зачем|почему|когда|кто|что|кем|кого|чем|где|куда|какие|какой|какого|какое|какая|сколько|чего|откуда)$/u.test(l)&&/^(?:нибудь|либо|то)$/u.test(r))||
        /^(?:таки|based|wide|specific|free|of|time|term)$/u.test(r);
      return (fixed?a:a.slice(0,-1))+b;
    }
    return a+(/^[,.!?:;%…»”\])]/u.test(b)||/[«“(\[]$/u.test(a)?'':' ')+b;
  }
  function orderBlocks(items,em,depth=0){
    if(items.length<2)return items;
    const fallback=()=>items.slice().sort((a,b)=>a.y-b.y||a.x-b.x||a.order-b.order);
    if(depth>24)return fallback();
    // Prefer a continuous gutter whenever blocks actually stand side by
    // side. A spanning heading or a full-width passage forms its own band.
    for(const key of ['x','y']) {
      const end=key==='x'?'r':'b',sorted=items.slice().sort((a,b)=>a[key]-b[key]||a.order-b.order);
      const parts=[];let far=-Infinity;
      for(const q of sorted){
        if(q[key]>=far-(key==='x'?.13:.18)*em)parts.push([]);
        parts.at(-1).push(q);far=Math.max(far,q[end]);
      }
      if(parts.length===1)continue;
      if(key==='x'){
        const spans=parts.map(chunk=>[Math.min(...chunk.map(q=>q.y)),Math.max(...chunk.map(q=>q.b))]);
        if(!spans.some(([top,bottom],i)=>i&&Math.min(bottom,spans[i-1][1])-Math.max(top,spans[i-1][0])>.28*em))continue;
      }
      return parts.flatMap(part=>orderBlocks(part,em,depth+1));
    }
    return fallback();
  }
  window.extractFlow=function extractFlow(lines,aspect=.7071) {
    const rows=[],vertical=[];
    for(const [i,q] of (lines||[]).entries()){
      if(!q?.text)continue;
      const s=String(q.text).trim().replace(/\s+/gu,' ');
      if(!s)continue;
      const x=(q.x||0)*aspect,w=Math.max(.0001,(q.w||0)*aspect),
        y=q.y||0,h=Math.max(.0001,q.h||.015);
      if(/^\d{1,4}$/u.test(s)&&h<.033&&(y>.943||y+h<.044))continue;
      const v=h>1.65*w&&s.length>=3;
      (v?vertical:rows).push({x,y,w,h,s,r:x+w,b:y+h,order:Number.isFinite(q.order)?q.order:i});
    }
    const groups=[];
    rows.sort((a,b)=>a.y-b.y||a.x-b.x||a.order-b.order);
    // Reconnect adjacent baselines before ordering regions. PDF object
    // order is only a tiebreaker: many files interleave parallel columns.
    for(const row of rows){
      let best=null,cost=Infinity;
      for(let i=groups.length-1;i>=0&&i>=groups.length-96;i--){
        const g=groups[i],tail=g.rows.at(-1),em=g.rows[0].h;
        const dy=(row.y-tail.y)/tail.h,dx=Math.abs(row.x-g.x)/em;
        if(dy<.42||dy>2.1||row.h/em<.81||row.h/em>1.22)continue;
        const align=Math.abs(row.x+row.r-tail.x-tail.r)/(2*em);
        if(dx>1.55&&align>.74)continue;
        if(Math.min(row.r,g.r)<=Math.max(row.x,g.x))continue;
        const score=Math.min(dx,.54+align)+Math.abs(dy-1.12);
        if(score<cost) {best=g;cost=score}
      }
      if(!best)groups.push({...row,rows:[row]});
      else{
        best.rows.push(row);
        best.x=Math.min(best.x,row.x);best.r=Math.max(best.r,row.r);
        best.b=Math.max(best.b,row.b);
      }
    }
    for(const g of groups){
      g.em=median(g.rows.map(q=>q.h));g.cap=caption.test(g.s);
      g.len=g.rows.reduce((n,q)=>n+q.s.length,0);
    }
    const probable=groups.filter(g=>g.rows.length>=4&&!g.cap);
    const basis=probable.length?probable:groups.filter(g=>!g.cap);
    const body=median(basis.flatMap(g=>g.rows.map(q=>q.h)));
    for(const g of groups){
      g.note=g.cap||g.em<body*.826||
        (g.rows.length===1&&g.len>7&&g.len*g.em>(g.r-g.x)*4.1);
      g.heading=!g.note&&((g.em>=body*1.3&&(g.rows.length<=4||g.em>body*1.85))||
        (g.em>body*1.08&&g.rows.length<=2&&g.len<88&&!ended(g.s)&&!/[,:;]$/u.test(g.s))||
        (/^\d+(?:\.\d+)+\s+\p{Lu}/u.test(g.s)&&g.rows.length<=3&&!ended(g.rows.at(-1).s)));
    }
    const front=[],rear=[];
    for(const q of vertical.sort((a,b)=>a.x-b.x||b.y-a.y||a.order-b.order)){
      const title=q.w>body*1.12&&!caption.test(q.s);
      const bucket=title?front:rear,prev=bucket.at(-1);
      if(prev&&q.x-prev.x<prev.width*1.7&&Math.abs(q.b-prev.bottom)<.1){
        prev.text=join(prev.text,q.s);prev.x=q.x;
      }else bucket.push({text:q.s,heading:title,note:!title,x:q.x,width:q.w,bottom:q.b});
    }
    const result=front.slice();
    for(const notes of [false,true]){
      const ordered=orderBlocks(groups.filter(g=>g.note===notes),body);
      for(const g of ordered){
        const a=g.rows,ws=a.map(q=>q.w),width=Math.max(...ws);
        const steps=a.slice(1).map((q,i)=>(q.y-a[i].y)/a[i].h);
        const regular=steps.length?Math.min(1.34,median(steps)):1.15;
        let s='';
        function flush(){
          if(!s)return;
          const prev=result.at(-1);
          const continuation=prev&&!notes&&!g.heading&&!prev.note&&!prev.heading&&!ended(prev.text)&&
            (/^(?:\p{Ll}|[,;:»—)])/u.test(s)||/[\u00ad‐-]$/u.test(prev.text));
          if(continuation)prev.text=join(prev.text,s);
          else result.push({text:s,heading:g.heading,note:g.note});
          s='';
        }
        for(let i=0;i<a.length;i++){
          const q=a[i],prev=a[i-1];
          if(prev&&!g.heading){
            const gap=steps[i-1]>regular*1.28;
            const indent=q.x-g.x>g.em*.74&&prev.x-g.x<g.em*.4;
            const short=prev.w<width*.72&&ended(prev.s)&&/^[«“(\p{Lu}]/u.test(q.s);
            if(gap||indent||short||/^[•▪◦]\s/u.test(q.s)||caption.test(q.s))flush();
          }
          s=join(s,q.s);
        }
        flush();
      }
    }
    return [...result,...rear].map(({text,heading,note})=>({text:text.replace(/\u00ad/g,''),heading:!!heading,note:!!note}));
  };
})();
