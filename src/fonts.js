// Each weight has an immutable ID shared by preview, measurement and PDF.
// Session-local families are appended after the bundled font manifest.
const typeFiles=[{id:'Onest-400',family:'Onest',weight:400,group:'sans'},{id:'Onest-500',family:'Onest',weight:500,group:'sans'},...(window.fontManifest||[])].map((f,i)=>({...f,alias:i<2?'Onest':'Sv'+f.id.replace(/-/g,'')}));
const families=[...new Set(typeFiles.map(f=>f.family))];
const typeDefaults={headFamily:'Onest',headWord:'',headWeight:0,headScale:100,headTrack:0,headTilt:0,headCase:'keep',bodyFamily:'Onest',bodyWeight:400};
const typeKeys=Object.keys(typeDefaults);
const typeSettings=s=>Object.fromEntries(typeKeys.map(k=>[k,s?.[k]??typeDefaults[k]]));
function loadType(a,s){
 for(let k of ['headFamily','bodyFamily'])if(families.includes(s[k]))a[k]=s[k];
 for(let [k,min,max] of [['headWeight',0,900],['bodyWeight',100,900],['headScale',50,240],['headTrack',-160,300],['headTilt',-55,55]])if(Number.isFinite(s[k]))a[k]=clamp(s[k],min,max);
 if(typeof s.headWord==='string')a.headWord=s.headWord.trim().slice(0,24);
 if(['keep','upper','lower'].includes(s.headCase))a.headCase=s.headCase;
 return a
}
function faceFor(family='Onest',weight=400){
 const fs=typeFiles.filter(f=>f.family===family);
 return fs.reduce((best,f)=>!best||Math.abs(f.weight-weight)<Math.abs(best.weight-weight)?f:best,null)||typeFiles[0]
}
const lookupFace=id=>typeFiles.find(f=>f.id===id)||typeFiles[0];
const fontCSS=(face,size)=>face.weight+' '+size+'px '+face.alias+', Onest, sans-serif';
const localFaceBytes=new Map();
if(!globalThis.sdvigFontBytes){
 let enc,cache=new Map();
 globalThis.sdvigFontBytes=id=>{
  if(localFaceBytes.has(id))return localFaceBytes.get(id);
  if(cache.has(id))return cache.get(id);
  const n=id==='Onest-R'?0:typeFiles.findIndex(f=>f.id===id);
  if(n<0)return;
  enc??=Array.from(document.querySelector('style').textContent.matchAll(/data:font\/ttf;base64,([A-Za-z0-9+/=]+)/g),m=>m[1]);
  const bytes=Uint8Array.from(atob(enc[n]),c=>c.charCodeAt(0));
  cache.set(id,bytes);return bytes
 }
}
else{
 // Embedders can provide a custom resolver for the bundled typefaces.
 const originalBytes=globalThis.sdvigFontBytes;
 globalThis.sdvigFontBytes=id=>localFaceBytes.get(id)||originalBytes(id)
}
function typeContext(ctx,settings={},modern=false){
 const s=typeSettings(settings),scale=s.headScale/100,tilt=Math.tan(s.headTilt*Math.PI/180);
 let big=false,history=[];
 function adjust(t){return !big||s.headCase==='keep'?t:s.headCase==='lower'?String(t).toLowerCase():String(t).toUpperCase()}
 return new Proxy(ctx,{
  get(g,k){
   if(k==='typeOptions')return s;
   if(k==='save')return ()=>{history.push(big);g.save()};
   if(k==='restore')return ()=>{if(history.length)big=history.pop();g.restore()};
   if(k==='measureText')return t=>g.measureText(adjust(t));
   if(k==='fillText'||k==='strokeText')return (t,x,y,...opt)=>{
    t=adjust(t);
    if(!big||scale===1&&!tilt)return g[k](t,x,y,...opt);
    g.save();g.translate(x,y);g.transform(scale,0,-tilt*scale,scale,0,0);g[k](t,0,0,...opt);g.restore()
   };
   const v=g[k];return typeof v==='function'?v.bind(g):v
  },
  set(g,k,v){
   if(k==='font'){
    const m=String(v).match(/([\d.]+)px/);
    if(m){
     const size=+m[1],weight=Number(String(v).slice(0,m.index).match(/\b[1-9]00\b/)?.[0])||(/bold/.test(v)?700:400);
     big=size>=24;
     v=fontCSS(big?faceFor(s.headFamily,s.headWeight||(!modern&&weight===400?600:weight)):faceFor(settings?.applyBody?s.bodyFamily:'Onest',settings?.applyBody?(s.bodyWeight||weight):weight),size);
     if('letterSpacing' in g)g.letterSpacing=(big?size*(s.headTrack/1000+(settings?.headSpace||0)/100):0)+'px'
    }
   }
   g[k]=v;return true
  }
 })
}
const typePairs=[
 ['Onest',900,'Onest',400],
 ['Unbounded',800,'Onest',400],
 ['Poiret One',400,'Golos Text',400],
 ['Geologica Auto',900,'Manrope',400],
 ['JetBrains Mono',800,'Anonymous Pro',400],
 ['Literata',600,'Onest',400]
].map(([headFamily,headWeight,bodyFamily,bodyWeight])=>({headFamily,headWeight,bodyFamily,bodyWeight}));

// Shorten only the decorative label. The content used by the reading layer
// remains intact. Search prefix lengths, so even zero-width glyphs, a slice
// ending in whitespace and a single long word cannot stall the compositor.
function fitCaption(ctx,text,maxWidth,maxChars=160){
 if(!text||!(maxWidth>0))return '';
 const letters=[];
 for(const ch of String(text)){
  if(letters.length>=maxChars)break;
  letters.push(ch)
 }
 const full=letters.join('').trimEnd();
 if(ctx.measureText(full).width<=maxWidth)return full;
 let lo=0,hi=letters.length;
 while(lo<hi){
  const n=Math.ceil((lo+hi)/2),candidate=letters.slice(0,n).join('').trimEnd();
  if(ctx.measureText(candidate).width<=maxWidth)lo=n;
  else hi=n-1
 }
 const prefix=letters.slice(0,lo).join('').trimEnd();
 if(!prefix||lo===letters.length||/\s/u.test(letters[lo])||/\s/u.test(letters[lo-1]))return prefix;
 const lastSpace=prefix.search(/\s+\S+$/u);
 return lastSpace>0?prefix.slice(0,lastSpace).trimEnd():prefix
}
