// Keep the original entry point. Each physical reading face is embedded once
// per PDF and referenced only by pages containing visible runs in that face.
function onestVectorLayer(pdf,{lossless=false,blackType=false,strictMetrics=false}={}) {
  if (!pdf) return null;
  const context=pdf.context, faces=new Map();
  const losslessImage=lossless?pdfLosslessEncoder(context):null;
  const hex=n=>n.toString(16).padStart(4,'0');
  const number=n=>String(+n.toFixed(6));
  const literal=s=>PDFLib.PDFString.of(s);
  const object=record=>context.register(context.obj(record));
  const stream=(content,options)=>context.register(context.flateStream(content,options));
  const unicode=cp=>cp<=65535 ? hex(cp) :
    hex(0xd800+((cp-65536)>>>10))+hex(0xdc00+(cp&1023));

  function getData(id) {
    let data;
    try { data=globalThis.sdvigFontBytes?.(id); } catch {}
    if (data || id!=='Onest-R') return data;
    if (globalThis.onestPdfBytes) return globalThis.onestPdfBytes;
    const css=globalThis.document?.querySelector?.('style')?.textContent || '';
    const encoded=css.match(/@font-face\s*\{[^}]*?data:font\/ttf;base64,([A-Za-z0-9+/=]+)/i)?.[1];
    if (!encoded) return null;
    return typeof Uint8Array.fromBase64==='function' ? Uint8Array.fromBase64(encoded)
      : Uint8Array.from(atob(encoded), c=>c.charCodeAt(0));
  }

  function parseFace(id,data,resource) {
    if (!data) return null;
    const bytes=new Uint8Array(data), view=new DataView(bytes.buffer);
    const u=p=>view.getUint16(p), signed=p=>view.getInt16(p), long=p=>view.getUint32(p);
    // Static OpenType/CFF and TrueType share the sfnt metrics and cmap.
    // Encoding, descriptors and outlines differ between the two formats.
    const cff=long(0)===0x4f54544f;
    if (!cff && long(0)!==0x00010000 && long(0)!==0x74727565) return null;
    const t=Object.create(null);
    for (let j=0;j<u(4);j++) {
      const p=12+j*16, offset=long(p+8);
      if (offset+long(p+12)>bytes.length) return null;
      t[String.fromCharCode(...bytes.subarray(p,p+4))]=offset;
    }
    if (cff ? !t['CFF '] : !t.glyf || !t.loca) return null;
    if (!t.cmap || !t.head || !t.hhea || !t.hmtx || !t.maxp) return null;
    const count=u(t.maxp+4), metrics=u(t.hhea+34), em=u(t.head+18);
    if (!count || !metrics || metrics>count || !em) return null;
    const norm=a=>Math.round(a*1000/em);
    const widths=Array.from({length:count},(_,j)=>norm(u(t.hmtx+Math.min(j,metrics-1)*4)));

    // Prefer the font's actual PostScript name (name ID 6). Never use a
    // user-supplied name as an unescaped PDF content-stream resource key.
    let name='';
    if (t.name) for (let j=0;j<u(t.name+2);j++) {
      const p=t.name+6+j*12;
      if (u(p+6)!==6 || ![0,1,3].includes(u(p))) continue;
      const start=t.name+u(t.name+4)+u(p+10), end=start+u(p+8);
      let candidate='';
      for (let k=start;k<end;k+=u(p)===1?1:2) {
        candidate+=String.fromCharCode(u(p)===1?bytes[k]:u(k));
      }
      candidate=candidate.replace(/[^A-Za-z0-9_.-]/g,'').slice(0,100);
      if (candidate) name=candidate;
      if (name && u(p)===3) break;
    }
    name ||= id.replace(/[^A-Za-z0-9_.-]/g,'').slice(0,80) || resource;
    const tables=new Map();
    for (let j=0;j<u(t.cmap+2);j++) {
      const rec=t.cmap+4+j*8, p=t.cmap+long(rec+4);
      if (u(rec)!==0 && !(u(rec)===3 && [1,10].includes(u(rec+2)))) continue;
      if (u(p)===4 || u(p)===12) tables.set(u(p),p);
    }
    // Usually CID = glyph index. Fonts can reuse one glyph for e.g. a space
    // and a nonbreaking space. Allocate alias CIDs to preserve copied text.
    const cids=new Map(), reverse=new Map(), aliases=[];
    function add(cp,gid) {
      if (cp<32 || cp>=0xd800 && cp<=0xdfff || cp>0x10ffff || !gid || gid>=count) return;
      const ch=String.fromCodePoint(cp);
      if (cids.has(ch)) return;
      let cid=gid;
      if (reverse.has(cid)) {
        if (widths.length>=65536) return;
        cid=widths.length;
        aliases.push(gid);
        widths.push(widths[gid]);
      }
      cids.set(ch,cid);
      reverse.set(cid,cp);
    }
    const cm12=tables.get(12);
    if (cm12) {
      const groups=long(cm12+12);
      if (groups>0x110000 || 16+groups*12>long(cm12+4)) return null;
      let prev=-1;
      for (let j=0;j<groups;j++) {
        const p=cm12+16+12*j, start=long(p), end=long(p+4), first=long(p+8);
        if (end>0x10ffff || start<=prev || start>end) return null;
        for (let cp=start;cp<=end;cp++) add(cp,first+cp-start);
        prev=end;
      }
    }
    const cm=tables.get(4);
    if (cm) {
      const segs=u(cm+6)/2;
      if (!Number.isInteger(segs) || 16+8*segs>u(cm+2)) return null;
      let prev=-1;
      for (let j=0;j<segs;j++) {
        const end=cm+14+j*2, start=u(end+segs*2+2), last=u(end);
        if (start>last || start<=prev) return null;
        const delta=signed(end+segs*4+2), address=end+segs*6+2, range=u(address);
        for (let cp=start;cp<=last && cp<65535;cp++) {
          const raw=range ? u(address+range+2*(cp-start)) : cp;
          if (!range || raw) add(cp,(raw+delta)&65535);
        }
        prev=last;
      }
    }
    if (!cids.size) return null;
    const os=t['OS/2'];
    const angle=t.post ? view.getInt32(t.post+4)/65536 : 0;
    const flags=32 | (angle ? 64 : 0) | (t.post && long(t.post+12) ? 1 : 0);
    // Very open tracking often makes PDF viewers invent spaces when
    // copying a heading. A second CID with the same glyph and Unicode
    // but a different advance keeps such spacing part of the letter.
    const advances=new Map();
    let ref,descriptor,descendant,cidMap,unicodeMap,dirty=false;
    function spaced(cid,delta){
      // PDF/X requires each CID width to match the embedded glyph. emitText
      // will put all extra tracking into explicit TJ offsets instead.
      if(strictMetrics)return cid;
      const extra=Math.round(delta);
      if(cff||Math.abs(extra)<78||widths[cid]+extra<1)return cid;
      const key=cid+'#'+extra;
      if(advances.has(key))return advances.get(key);
      if(widths.length>=65536)return cid;
      const code=widths.length;
      aliases.push(cid<count?cid:aliases[cid-count]);
      reverse.set(code,reverse.get(cid));widths.push(widths[cid]+extra);
      dirty=true;advances.set(key,code);return code
    }
    function embed() {
      if (ref&&!dirty) return ref;
      dirty=false;
      let toGid='Identity';
      if (aliases.length && !cff) {
        const map=new Uint8Array(widths.length*2), dv=new DataView(map.buffer);
        for (let i=0;i<widths.length;i++) dv.setUint16(i*2,i<count?i:aliases[i-count]);
        if(cidMap)context.assign(cidMap,context.flateStream(map));
        else cidMap=stream(map);
        toGid=cidMap;
      }
      descriptor??=object({
        Type:'FontDescriptor', FontName:name, Flags:flags, ItalicAngle:angle,
        FontBBox:[36,38,40,42].map(offset=>norm(signed(t.head+offset))),
        Ascent:norm(signed(t.hhea+4)), Descent:norm(signed(t.hhea+6)),
        CapHeight:os && u(os)>=2 ? norm(signed(os+88)) : 707,
        StemV:80, ...(cff?{FontFile3:stream(bytes,{Subtype:'OpenType'})}:{FontFile2:stream(bytes,{Length1:bytes.length})})
      });
      const descendantData={
        Type:'Font', Subtype:cff?'CIDFontType0':'CIDFontType2', BaseFont:name,
        CIDSystemInfo:{Registry:literal('Adobe'),Ordering:literal('Identity'),Supplement:0},
        FontDescriptor:descriptor, ...(cff?{}:{CIDToGIDMap:toGid}), DW:1000, W:[0,widths]
      };
      if(descendant)context.assign(descendant,context.obj(descendantData));
      else descendant=object(descendantData);
      const map=[
        '/CIDInit /ProcSet findresource begin','12 dict begin','begincmap',
        '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
        '/CMapName /'+name+'-UCS def','/CMapType 2 def',
        '1 begincodespacerange','<0000> <FFFF>','endcodespacerange'
      ];
      const codes=[...reverse].sort((a,b)=>a[0]-b[0]);
      for (let i=0;i<codes.length;i+=100) {
        const block=codes.slice(i,i+100);
        map.push(block.length+' beginbfchar',...block.map(([cid,cp])=>'<'+hex(cid)+'> <'+unicode(cp)+'>'),'endbfchar');
      }
      map.push('endcmap','CMapName currentdict /CMap defineresource pop','end','end','');
      if(unicodeMap)context.assign(unicodeMap,context.flateStream(map.join('\n')));
      else unicodeMap=stream(map.join('\n'));
      let encoding='Identity-H';
      if(cff&&aliases.length){
        // CFF has no CIDToGIDMap. Distinct character codes that use one
        // outline (e.g. Cyrillic А and Latin A) map to its CID here.
        const custom=[
          '/CIDInit /ProcSet findresource begin','12 dict begin','begincmap',
          '/CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> def',
          '/CMapName /'+resource+'-H def','/CMapType 1 def','/WMode 0 def',
          '1 begincodespacerange','<0000> <FFFF>','endcodespacerange',
          '1 begincidrange','<0000> <'+hex(count-1)+'> 0','endcidrange'
        ];
        for(let j=0;j<aliases.length;j+=100){
          const row=aliases.slice(j,j+100);
          custom.push(row.length+' begincidchar',...row.map((gid,i)=>'<'+hex(count+j+i)+'> '+gid),'endcidchar')
        }
        custom.push('endcmap','CMapName currentdict /CMap defineresource pop','end','end','');
        encoding=stream(custom.join('\n'),{Type:'CMap',CMapName:resource+'-H',WMode:0,
          CIDSystemInfo:{Registry:literal('Adobe'),Ordering:literal('Identity'),Supplement:0}})
      }
      ref??=object({
        Type:'Font', Subtype:'Type0', BaseFont:name, Encoding:encoding,
        DescendantFonts:[descendant], ToUnicode:unicodeMap
      });
      return ref;
    }
    return {id,cids,widths,embed,resource,spaced};
  }

  function face(id) {
    id ||= 'Onest-R';
    if (!faces.has(id)) {
      let result=null;
      try { result=parseFace(id,getData(id),'Body'+faces.size); } catch {}
      faces.set(id,result);
    }
    return faces.get(id);
  }
  function accepts(text,font) {
    const f=face(font);
    if (!f || typeof text!=='string') return false;
    for (const ch of text) if (!f.cids.has(ch)) return false;
    return true;
  }
  function prepareLines(records,W,H) {
    const rows=[];
    for (const {x,y,w,size,text,color,font} of records) {
      if (!text) continue;
      if (!accepts(text,font) || ![x,y,w,size].every(Number.isFinite) || !(w>0 && size>0) ||
          !/^#[0-9a-f]{6}$/i.test(color)) throw Error('Unsupported text run');
      const f=face(font), glyphs=Array.from(text,ch=>f.cids.get(ch));
      const advance=glyphs.reduce((sum,cid)=>sum+f.widths[cid],0);
      if (!advance) throw Error('Empty advance');
      rows.push({
        x:x*W, y:(1-y)*H, width:w*W, size:size*H, glyphs, unit:w*W/advance,
        f, ink:textColor(color)
      });
    }
    if (!rows.length) return null;
    for (const f of new Set(rows.map(r=>r.f))) f.embed();
    return function draw(page,offset,width) {
      // Keep only the glyphs intersecting this side of a cropped spread.
      const lines=[], used=new Set();
      for (const r of rows) {
        if (r.x>=offset+width || r.x+r.width<=offset) continue;
        let cursor=r.x, start, codes='';
        for (const cid of r.glyphs) {
          const right=cursor+r.f.widths[cid]*r.unit;
          if (right>offset && cursor<offset+width) {
            start??=cursor;
            codes+=hex(cid);
          }
          cursor=right;
        }
        if (!codes) continue;
        used.add(r.f);
        // Keep the compositor's advance, baseline, font size and colour.
        const mx=r.unit*1000/r.size;
        lines.push(r.ink,number(mx)+' 0 0 1 '+number(start-offset)+' '+number(r.y)+' Tm',
          '/'+r.f.resource+' '+number(r.size)+' Tf','<'+codes+'> Tj');
      }
      if (!lines.length) return;
      for (const f of used) page.node.setFontDictionary(PDFLib.PDFName.of(f.resource),f.embed());
      page.node.addContentStream(context.register(context.flateStream(
        ['q','BT','0 Tr',...lines,'ET','Q',''].join('\n')
      )));
    };
  }
  // The live compositor describes text, photographs and marks in page space.
  // Draw visible glyphs as actual PDF text operators in the original paint
  // order. The bitmap of the preview never enters this branch.
  const states=new Map(),pictures=new WeakMap(),fallbacks=new Map();
  let serial=0, pen;
  const pdfName=s=>PDFLib.PDFName.of(s);
  function alphaState(opacity) {
    const a=Math.max(0,Math.min(1,Math.round(opacity*10000)/10000));
    if(!states.has(a))states.set(a,{
      key:'Alpha'+states.size,ref:object({Type:'ExtGState',ca:a,CA:a})
    });
    return states.get(a)
  }
  function textColor(color,stroke=false){
    if(blackType&&/^#[0-9a-f]{6}$/i.test(color)){
      const c=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
      if(Math.max(...c)<=40&&Math.max(...c)-Math.min(...c)<=7)return '0 0 0 1 '+(stroke?'K':'k')
    }
    return paintColor(color,stroke)
  }
  function paintColor(color,stroke=false){
    let code=String(color||'#19191b').replace(/^#/,'');
    if(/^[\da-f]{3}$/i.test(code))code=code.replace(/./g,c=>c+c);
    if(!/^[\da-f]{6}/i.test(code))code='19191b';
    return [0,2,4].map(i=>number(parseInt(code.slice(i,i+2),16)/255)).join(' ')+(stroke?' RG':' rg')
  }
  // A pasted symbol can lie outside the bundled Latin/Cyrillic faces.
  // Give just that symbol a tiny Type 3 glyph with a Unicode mapping. A
  // mask uses the run's ink and keeps the entire line searchable.
  const symbols=new Map();
  function missingFace(ch){
    if(symbols.has(ch))return symbols.get(ch);
    const resource='Symbol'+symbols.size;
    const c=document.createElement('canvas');c.width=400;c.height=300;
    const g=c.getContext('2d');g.font='200px sans-serif';g.textBaseline='alphabetic';
    g.fillText(ch,40,210);
    const width=Math.round(g.measureText(ch).width*5);
    const pixels=g.getImageData(0,0,c.width,c.height).data,data=new Uint8Array(c.width*c.height>>3);
    data.fill(255);
    for(let i=0;i<data.length*8;i++)if(pixels[4*i+3]>=100)data[i>>3]&=~(128>>(i&7));
    const mask=stream(data,{Type:'XObject',Subtype:'Image',ImageMask:true,Width:c.width,Height:c.height,BitsPerComponent:1});
    const draw=stream(width+' 0 -200 -450 1800 1050 d1\nq 2000 0 0 1500 -200 -450 cm /Mask Do Q\n');
    const toUnicode=stream([
      '/CIDInit /ProcSet findresource begin','12 dict begin','begincmap',
      '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
      '/CMapName /'+resource+'-UCS def','/CMapType 2 def',
      '1 begincodespacerange','<00> <FF>','endcodespacerange',
      '1 beginbfchar','<01> <'+unicode(ch.codePointAt(0))+'>','endbfchar',
      'endcmap','CMapName currentdict /CMap defineresource pop','end','end',''
    ].join('\n'));
    const ref=object({Type:'Font',Subtype:'Type3',Name:resource,FontBBox:[-200,-450,1800,1050],
      FontMatrix:[.001,0,0,.001,0,0],FirstChar:1,LastChar:1,Widths:[width],
      Encoding:{Type:'Encoding',Differences:[1,'char']},Resources:{XObject:{Mask:mask}},
      CharProcs:{char:draw},ToUnicode:toUnicode});
    const f={cids:new Map([[ch,1]]),widths:[0,width],resource,embed:()=>ref,simple:true};
    symbols.set(ch,f);c.width=c.height=1;return f
  }
  function glyphFace(preferred,ch) {
    if(preferred?.cids.has(ch))return preferred;
    if(!fallbacks.has(ch)){
      let alt;
      for(const item of typeFiles){
        const candidate=face(item.id);
        if(candidate?.cids.has(ch)){alt=candidate;break}
      }
      fallbacks.set(ch,alt)
    }
    return fallbacks.get(ch)
  }
  // Standard PDF text has no automatic optical kerning. Measure a pair just
  // once per face and apply its adjustment to the TJ array. All units in a
  // run are 1/1000 em. The final advance is pinned to the compositor's width.
  function kern(f,a,b){
    if(!f||!a||!b||a===' '||b===' ')return 0;
    f.pairs??=new Map();f.singles??=new Map();
    const pair=a+b;
    if(f.pairs.has(pair))return f.pairs.get(pair);
    if(!pen)pen=document.createElement('canvas').getContext('2d');
    const font=fontCSS(lookupFace(f.id),100);
    if(pen.font!==font)pen.font=font;
    for(const ch of [a,b])if(!f.singles.has(ch))f.singles.set(ch,pen.measureText(ch).width);
    const shift=Math.round(10*(pen.measureText(pair).width-f.singles.get(a)-f.singles.get(b)));
    const result=Math.abs(shift)<=230?shift:0;
    if(f.pairs.size<18000)f.pairs.set(pair,result);
    return result
  }
  function layoutRun(q,W,H){
    const size=(q.px||q.fontSize||q.h/1.055)*H;
    const text=String(q.text??'').replace(/[\n\r\t]/g,' ');
    if(!(size>0)||!text)return;
    const base=face(faceFor(q.font,q.weight||400).id),chars=[...text];
    const tracking=10*(Number(q.tracking)||0),glyphs=[];
    const gaps=new Map();
    if(q.gaps){
      const segments=typeof Intl.Segmenter==='function'?
        [...new Intl.Segmenter('ru',{granularity:'grapheme'}).segment(text)].map(x=>x.segment):chars;
      let cp=0;
      segments.forEach((s,i)=>{
        if(i&&Number.isFinite(q.gaps[i]))gaps.set(cp-1,Math.max(-1000,Math.min(4000,q.gaps[i])));
        cp+=[...s].length
      })
    }
    let advance=0,spaces=0;
    for(const [i,ch] of chars.entries()){
      const f=glyphFace(base,ch)||missingFace(ch);
      const cid=f.cids.get(ch),width=f.widths[cid];
      const kernValue=f===base&&base.cids.has(chars[i+1])?kern(f,ch,chars[i+1]):0;
      const step=width+tracking+kernValue+(gaps.get(i)||0);
      if(ch===' ')spaces++;
      glyphs.push({f,ch,cid,width,step});advance+=step
    }
    const target=q.w*W*1000/size;
    let sx=q.sx||1;
    if(q.justify&&spaces&&target>0){
      const extra=(target/sx-advance)/spaces;
      for(const g of glyphs)if(g.ch===' ')g.step+=extra
    }else if(target>0&&advance>0)sx=target/advance;
    const rad=(q.angle||0)*Math.PI/180;
    return {glyphs,size,sx,cs:Math.cos(rad),sn:Math.sin(rad),x:q.x*W,
      y:H*(q.baseline??q.y+.82*size/H)};
  }
  function emitText(used,ops,q,W,H,offset,clip){
    const run=layoutRun(q,W,H);
    if(!run)return;
    const {glyphs,size,sx,cs,sn,x,y}=run;
    const unit=sx*size/1000, [l,t,r,b]=clip;
    // Tm uses a bottom-left origin. In screen space a positive rotation
    // points the baseline down and to the right.
    const asc=.85*size,desc=.22*size;
    const minX=Math.min(asc*sn,-desc*sn),maxX=Math.max(asc*sn,-desc*sn);
    const minY=Math.min(-asc*cs,desc*cs),maxY=Math.max(-asc*cs,desc*cs);
    const visible=[];
    let dist=0;
    for(const g of glyphs){
      const xx=x+dist*cs,yy=y+dist*sn;
      const right=xx+g.width*unit*cs,bottom=yy+g.width*unit*sn;
      const inside=Math.min(xx,right)+minX<r-.00001&&Math.max(xx,right)+maxX>l+.00001&&
         Math.min(yy,bottom)+minY<b-.00001&&Math.max(yy,bottom)+maxY>t+.00001;
      if(inside)visible.push({...g,xx,yy,dist});
      dist+=g.step*unit
    }
    if(!visible.length)return;
    const stroke=q.stroke>0;
    ops.push(textColor(q.color,stroke));
    if(stroke)ops.push(number(q.stroke*H)+' w 1 j');
    // Stroke the outside edge first. Mode 5 adds the live glyphs to the
    // clip at ET, allowing a clean fill without a second copy of the text.
    if(q.outline)ops.push(textColor(q.outline,true),number(.15*size)+' w 1 j');
    ops.push('BT',q.outline?'5 Tr':stroke?'1 Tr':'0 Tr');
    // An explicit font switch retains the visible character and its original
    // Unicode even if the selected display typeface lacks one accent or sign.
    for(let a=0;a<visible.length;){
      const {f,xx,yy}=visible[a];
      used.add(f);
      ops.push('/'+f.resource+' '+number(size)+' Tf',
       [cs*sx,-sn*sx,sn,cs,xx-offset,H-yy].map(number).join(' ')+' Tm');
      const arr=[];
      let codes='';
      while(a<visible.length&&visible[a].f===f){
        const g=visible[a++];
        const cid=f.spaced&&g.ch!==' '?f.spaced(g.cid,g.step-g.width):g.cid;
        codes+=f.simple?hex(cid).slice(2):hex(cid);
        if(visible[a]?.f===f){
          const gap=f.widths[cid]-(visible[a].dist-g.dist)/unit;
          if(Math.abs(gap)>.00005){
            arr.push('<'+codes+'>',number(gap));codes=''
          }
        }
      }
      if(codes)arr.push('<'+codes+'>');
      ops.push(arr.length===1?arr[0]+' Tj':'['+arr.join(' ')+'] TJ')
    }
    ops.push('ET');
    if(q.outline)ops.push(textColor(q.color,false),[l-offset,H-b,r-l,b-t].map(number).join(' ')+' re f')
  }
  function alphaPixels(c){
    const g=c.getContext('2d');
    if(g.getContextAttributes?.().alpha===false)return false;
    for(let y=0;y<c.height;y+=128){
      const pixels=g.getImageData(0,y,c.width,Math.min(128,c.height-y)).data;
      for(let j=3;j<pixels.length;j+=4)if(pixels[j]!==255)return true
    }
    return false
  }
  // Each photo is its own XObject. Split spreads can share that same
  // embedded object without a second encoding of a crossing photograph.
  async function picture(bitmap){
    if(pictures.has(bitmap))return pictures.get(bitmap);
    if(losslessImage){
      const ref=await losslessImage(bitmap);
      const item={name:'Photo'+(++serial),ref};
      pictures.set(bitmap,item);
      return item
    }
    let c=bitmap;
    if(typeof c.toBlob!=='function'){
      c=document.createElement('canvas');c.width=bitmap.width;c.height=bitmap.height;
      c.getContext('2d').drawImage(bitmap,0,0)
    }
    let data;
    try{
      const mime=c.width*c.height<112000||alphaPixels(c)?'image/png':'image/jpeg';
      data=await new Promise((ok,fail)=>c.toBlob(b=>b?ok(b):fail(Error('Не удалось сохранить фотографию PDF')),mime,.974))
    }finally{
      if(c!==bitmap)c.width=c.height=1
    }
    const raw=await data.arrayBuffer();
    const im=data.type==='image/png'?await pdf.embedPng(raw):await pdf.embedJpg(raw);
    await im.embed();
    const item={name:'Photo'+(++serial),ref:im.ref};
    pictures.set(bitmap,item);return item
  }
  async function drawScene(page,scene,offset,width){
    const W=scene.w,H=scene.h,ops=[],used=new Set(),right=offset+width;
    const point=(x,y)=>number(x-offset)+' '+number(H-y);
    const rectangle=(x,y,w,h)=>point(x,y+h)+' '+number(w)+' '+number(h)+' re';
    const items=typeof photoPaint19==='function'?photoPaint19(scene.items):scene.items;
    for(const q of items){
      if(!q||q.opacity===0)continue;
      let l=offset,t=0,r=right,b=H;
      if(q.clip){
        const [x,y,w,h]=q.clip;
        l=Math.max(l,x*W);r=Math.min(r,(x+w)*W);
        t=Math.max(t,y*H);b=Math.min(b,(y+h)*H)
      }
      if(!(l<r-1e-5&&t<b-1e-5))continue;
      const x=q.x*W,y=q.y*H,w=q.w*W,h=q.h*H;
      const rad=(q.angle||0)*Math.PI/180,cs=Math.cos(rad),sn=Math.sin(rad);
      const cx=x+w/2,cy=y+h/2;
      if(q.type==='image'||q.type==='rect'||q.type==='ellipse'){
        const dx=(Math.abs(w*cs)+Math.abs(h*sn))/2,dy=(Math.abs(w*sn)+Math.abs(h*cs))/2;
        if(cx-dx>=r-1e-5||cx+dx<=l+1e-5||cy-dy>=b-1e-5||cy+dy<=t+1e-5)continue
      }
      ops.push('q');
      if(q.clip)ops.push(rectangle(l,t,r-l,b-t)+' W n');
      if(Number.isFinite(q.opacity)&&q.opacity<1){
        const st=alphaState(q.opacity);page.node.setExtGState(pdfName(st.key),st.ref);
        ops.push('/'+st.key+' gs')
      }
      if(q.type==='text')emitText(used,ops,q,W,H,offset,[l,t,r,b]);
      else if(q.type==='image'&&q.bitmap?.width&&q.bitmap?.height){
        const pic=await picture(q.bitmap);
        page.node.setXObject(pdfName(pic.name),pic.ref);
        // PDF images are anchored at bottom left, with a y-up axis.
        const vx=q.flipPressX?-w:w,vy=q.flipPressY?-h:h;
        const a=cs*vx,c=sn*vy,bb=-sn*vx,d=cs*vy;
        ops.push([a,bb,c,d,cx-offset-(a+c)*.5,H-cy-(bb+d)*.5].map(number).join(' ')+' cm','/'+pic.name+' Do')
      }else if(q.type==='line'&&q.points?.length>=2){
        ops.push(paintColor(q.color,true),number((q.stroke||.001)*H)+' w 1 J 1 j');
        q.points.forEach(([xx,yy],i)=>ops.push(point(xx*W,yy*H)+(i?' l':' m')));
        ops.push('S')
      }else if(q.type==='rect'||q.type==='ellipse'){
        const stroke=q.stroke>0;
        ops.push(paintColor(q.color,stroke));
        if(stroke)ops.push(number(q.stroke*H)+' w');
        if(q.type==='rect'&&q.angle){
          [[-w,-h],[w,-h],[w,h],[-w,h]].forEach(([dx,dy],i)=>
           ops.push(point(cx+(dx*cs-dy*sn)/2,cy+(dx*sn+dy*cs)/2)+(i?' l':' m')));
          ops.push('h')
        }else if(q.type==='rect')ops.push(rectangle(x,y,w,h));
        else{
          const rx=w*.276142375,ry=h*.276142375;
          ops.push(point(x+w,cy)+' m',
           [point(x+w,cy+ry),point(cx+rx,y+h),point(cx,y+h),'c'].join(' '),
           [point(cx-rx,y+h),point(x,cy+ry),point(x,cy),'c'].join(' '),
           [point(x,cy-ry),point(cx-rx,y),point(cx,y),'c'].join(' '),
           [point(cx+rx,y),point(x+w,cy-ry),point(x+w,cy),'c'].join(' '),'h')
        }
        ops.push(stroke?'S':'f')
      }
      ops.push('Q')
    }
    for(const f of used)page.node.setFontDictionary(pdfName(f.resource),f.embed());
    if(ops.length)page.node.addContentStream(stream(ops.join('\n')+'\n'))
  }
  return {accepts,prepareLines,drawScene,inspectFont:data=>parseFace('User',data,'User')?.cids};
}

// Encode a decoded photo once per document. Keep native dimensions unrelated
// to print DPI. Never send its samples through a JPEG or a page-sized canvas.
function pdfLosslessEncoder(context){
  const buckets=new Map();
  async function deflate(samples){
    // The native stream keeps large encodes off the UI thread. fflate is
    // bundled for browsers which do not expose CompressionStream on files.
    if(typeof CompressionStream==='function'&&typeof Response==='function'){
      const compressor=new CompressionStream('deflate');
      const writer=compressor.writable.getWriter();
      const compressed=new Response(compressor.readable).arrayBuffer();
      for(let offset=0;offset<samples.length;offset+=1048576){
        await writer.write(samples.subarray(offset,offset+1048576))
      }
      await writer.close();
      return new Uint8Array(await compressed)
    }
    return fflate.zlibSync(samples,{level:6})
  }
  // TIFF predictor 2 stores channel differences modulo 256. Only apply it
  // to spatially correlated photos; it tends to inflate paper grain.
  function predict(bytes,width,channels){
    if(width<32)return false;
    const pitch=width*channels, n=Math.max(1,Math.floor(bytes.length/pitch/36));
    let near=0,far=0;
    for(let row=0;row<bytes.length;row+=pitch*n){
      for(let k=row+29*channels;k<row+pitch;k+=17*channels){
        near+=Math.abs(bytes[k]-bytes[k-channels]);
        far+=Math.abs(bytes[k]-bytes[k-29*channels])
      }
    }
    if(near*2>=far)return false;
    for(let row=0;row<bytes.length;row+=pitch){
      for(let k=row+pitch-1;k>=row+channels;k--)bytes[k]-=bytes[k-channels]
    }
    return true
  }
  async function plane(width,height,samples,channels,mask){
    const delta=predict(samples,width,channels);
    const bytes=await deflate(samples);
    // Compare all bytes on a checksum match; a hash collision must never
    // cause one photograph (or its alpha mask) to replace another.
    const checksum=new DataView(bytes.buffer,bytes.byteOffset+bytes.length-4,4).getUint32(0);
    const key=[width,height,channels,delta,mask||'',bytes.length,checksum].join(':');
    let bucket=buckets.get(key);
    if(!bucket)buckets.set(key,bucket=[]);
    for(const candidate of bucket){
      const previous=context.lookup(candidate).getContents();
      let i=0;while(i<bytes.length&&previous[i]===bytes[i])i++;
      if(i===bytes.length)return candidate
    }
    const dict={Type:'XObject',Subtype:'Image',Width:width,Height:height,
      ColorSpace:channels===1?'DeviceGray':'DeviceRGB',BitsPerComponent:8,Filter:'FlateDecode'};
    if(delta)dict.DecodeParms={Predictor:2,Columns:width,Colors:channels,BitsPerComponent:8};
    if(mask)dict.SMask=mask;
    const ref=context.register(context.stream(bytes,dict));
    bucket.push(ref);
    return ref
  }
  return async function embed(bitmap){
    const w=bitmap.naturalWidth||bitmap.width,h=bitmap.naturalHeight||bitmap.height;
    const native=bitmap.originalPixels?.length===w*h*4?bitmap.originalPixels:null;
    const rgb=new Uint8Array(w*h*3);
    let alpha,gray=true,ctx,copy;
    if(!native){
      if(bitmap.getContext)ctx=bitmap.getContext('2d');
      else{
        copy=document.createElement('canvas');copy.width=w;copy.height=h;
        ctx=copy.getContext('2d',{willReadFrequently:true});
        ctx.drawImage(bitmap,0,0)
      }
    }
    try{
      for(let y=0;y<h;y+=128){
        const end=Math.min(h,y+128);
        // An unpremultiplied source buffer retains RGB under translucent
        // and transparent pixels that a canvas round trip could otherwise lose.
        const rgba=native?native.subarray(y*w*4,end*w*4):ctx.getImageData(0,y,w,end-y).data;
        for(let j=0,pos=y*w,k=pos*3;j<rgba.length;j+=4,pos++){
          const r=rgba[j],g=rgba[j+1],b=rgba[j+2],a=rgba[j+3];
          rgb[k++]=r;rgb[k++]=g;rgb[k++]=b;
          if(gray&&(r!==g||g!==b))gray=false;
          if(a!==255){
            if(!alpha)alpha=new Uint8Array(w*h).fill(255);
            alpha[pos]=a
          }
        }
      }
    }finally{
      if(copy)copy.width=copy.height=1
    }
    if(gray)for(let i=0;i<w*h;i++)rgb[i]=rgb[i*3];
    const mask=alpha?await plane(w,h,alpha,1):null;
    return plane(w,h,gray?rgb.subarray(0,w*h):rgb,gray?1:3,mask)
  }
}
