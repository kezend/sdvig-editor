// The 2026 guide exports each example as one JPEG. For this exact edition
// only, its source pages still ship with the app. Never infer an identity
// from a filename or replace another user's similarly named PDF.
async function isPreviewGuide(file){
 const length=29891251;
 if(!file||!globalThis.crypto?.subtle)return false;
 const bytes=file.data??file;
 const n=bytes.size??bytes.byteLength;
 if(n!==undefined&&n!==length)return false;
 try{
  const data=ArrayBuffer.isView(bytes)||bytes instanceof ArrayBuffer?bytes:await bytes.arrayBuffer();
  if(data.byteLength!==length)return false;
  const digest=new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',data));
  return Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('')===
   '9c334e81aadc58333b7813c0f2f640f7799a68a88fd0fe07b44cb15460d22f93'
 }catch{return false}
}

function restoreGuideUnits(freshPages){
 // Source order in tools/proofs.cjs, tools/guide.cjs and tools/atlas.py.
 // Keep the complete source on every page and independent edit state for
 // each instance. Neither the guide's screenshots nor its captions enter
 // the composition.
 const source=[0,4,0,0,2,0,4,0,4,1,4,0,4,0,0,4];
 if(!source.every(i=>freshPages[i]?.part?.i===i))throw Error('Не найдены исходные развороты примеров.');
 const setting=n=>n<0?{...fresh(),keep:true}:recipe(n,{...fresh(),keep:true});
 const example=(i,n,power=100)=>({part:{...freshPages[i].part},spread:true,s:{...setting(n),power}});
 const out=source.map((page,n)=>example(page,n));
 // The index consists of thumbnails. On pages 18–20 every panel represents
 // a distinct editable variant. Preserve their order including originals.
 for(const power of [0,1,25,50,75,100,125,150,200])out.push(example(0,0,power));
 const split=(a,b,shared=false)=>{
  const part=freshPages[0].part;
  const prev=[a,b].map((n,j)=>({part:{...part,cut:j?'R':'L',w:part.w/2},
   local:!shared,spread:false,s:setting(n)}));
  return {part:prev[0].part,right:prev[1].part,prev,spread:true,s:setting(shared?0:-1)}
 };
 out.push(example(0,0,0),split(2,-1),split(-1,3),split(2,3),split(0,0),split(0,0,true));
 return out
}
