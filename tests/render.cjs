const fs=require('fs'), vm=require('node:vm'); const {createCanvas,PDFEngine}=require('./runtime.cjs');
for (const file of ['type','editorial','collage','specimen','effects'])vm.runInThisContext(fs.readFileSync('src/'+file+'.js','utf-8'));
(async()=>{
const pdf=await PDFEngine.open(fs.readFileSync('vendor/Montage.pdf'));
let sh=createCanvas(1440,6*262),cc=sh.getContext('2d');cc.fillStyle='#ccc';cc.fillRect(0,0,sh.width,sh.height);
for(let i=0;i<24;i++){
 let page=i<12?0:Math.floor((i-12)*.58)+1,inp=await pdf.render(page,620);
 let [name,v]=PRESETS[i%12],state={seed:347+page*123,power:100,v,on:{...v}};
 let o=paint(inp,state);
 cc.drawImage(o,i%4*360+3,Math.floor(i/4)*262+3,354,251);
 if(i===0){let a=await pdf.render(0,1580);fs.writeFileSync('build/main.jpg',paint(a,state).toBuffer('image/jpeg',90))}
}
fs.writeFileSync('build/styles.jpg',sh.toBuffer('image/jpeg',92));
let inp=await pdf.render(0,600);
let orig=inp.canvas.toBuffer('image/png');
for(let [id,dat] of Object.entries(PARAMS)){
 const state={seed:347,power:100,v:{[id]:dat[2]},on:{[id]:true}};
 let first=paint(inp,state).toBuffer('image/png');let second=paint(inp,state).toBuffer('image/png');
 if(first.equals(orig)||!first.equals(second)) console.log('Issue',id,first.equals(orig),first.equals(second));
}
console.log('Checked',Object.keys(PARAMS).length,'effects.');
await pdf.close();
})().catch(e=>{console.error(String(e),e.stack?.slice(0,600));process.exitCode=1})
