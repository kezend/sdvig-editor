'use strict';
// Node 24+, @napi-rs/canvas. A minimal in-memory DOM for render/FX tests.
// The PDF and worker modules come directly from the standalone browser bundle.
const {registerHooks} = require('node:module');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const canvas = require('@napi-rs/canvas');
const modules = new Map();
const moduleParts = new WeakMap();
const nativeURL = URL.createObjectURL.bind(URL);
const nativeRevoke = URL.revokeObjectURL.bind(URL);

globalThis.Blob = class extends Blob {
  constructor(parts, options) {
    super(parts, options);
    if (options?.type === 'text/javascript') {
      moduleParts.set(this, Buffer.concat(parts.map(part=>Buffer.from(part))));
    }
  }
};
let sequence = 0;
URL.createObjectURL = function(blob) {
  if (!moduleParts.has(blob)) return nativeURL(blob);
  // Provide a virtual file URL so PDF.js can call createRequire(import.meta.url).
  const url = pathToFileURL(path.join(__dirname, 'inline-module-' + sequence++ + '.mjs')).href;
  modules.set(url, moduleParts.get(blob));
  return url;
};
URL.revokeObjectURL = function(url) {
  if (!modules.delete(url)) nativeRevoke(url);
};
registerHooks({
  resolve(url, context, next) {
    return modules.has(url) ? {url,shortCircuit:true} : next(url,context);
  },
  load(url, context, next) {
    return modules.has(url) ? {source:modules.get(url),format:'module',shortCircuit:true} : next(url,context);
  }
});

Object.assign(globalThis,{
  window:globalThis,
  document:{
    createElement(tag) {
      if (tag !== 'canvas') throw Error('Canvas test runtime does not implement <'+tag+'>');
      const c = canvas.createCanvas(2,2);
      c.style = {};
      return c;
    }
  },
  requestAnimationFrame:callback=>setImmediate(()=>callback(performance.now())),
  cancelAnimationFrame:clearImmediate,
  DOMMatrix:canvas.DOMMatrix, DOMPoint:canvas.DOMPoint, DOMRect:canvas.DOMRect,
  Path2D:canvas.Path2D, Image:canvas.Image, ImageData:canvas.ImageData,
  HTMLImageElement:canvas.Image, HTMLCanvasElement:canvas.CanvasElement,
  CanvasRenderingContext2D:canvas.createCanvas(2,2).getContext('2d').constructor
});
require('../vendor/pdf_engine.js');
module.exports = {...canvas,PDFEngine:window.PDFEngine};
globalThis.fontManifest=require('../vendor/fonts/list.json');
for(const f of fontManifest)canvas.GlobalFonts.registerFromPath(path.join(__dirname,'../vendor/fonts',f.file),'Sv'+f.id.replace(/-/g,''));
for(const f of ['Regular','Medium'])canvas.GlobalFonts.registerFromPath(path.join(__dirname,'../vendor/Onest-'+f+'.ttf'),'Onest');
globalThis.sdvigFontBytes=id=>{
 const f=fontManifest.find(t=>t.id===id);
 const name=f?'fonts/'+f.file:id==='Onest-500'?'Onest-Medium.ttf':'Onest-Regular.ttf';
 return require('fs').readFileSync(path.join(__dirname,'../vendor/',name))
}
