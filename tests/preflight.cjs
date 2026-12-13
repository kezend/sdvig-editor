'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=n=>fs.readFileSync('src/'+n+'.js','utf8');
const onest=new Uint8Array(fs.readFileSync('vendor/Onest-Regular.ttf'));
const inspect=vm.runInNewContext(read('fonts')+'\n'+read('vector')+'\n'+read('preflight')+'\npressInspect',{
 window:{},sdvigFontBytes:id=>id==='Onest-400'?onest:undefined
});
const left={offset:0,width:360,height:400,safe:{top:12,bottom:12,left:12,right:24}};
const right={...left,offset:360,safe:{top:12,bottom:12,left:24,right:12}};
const text={type:'text',role:'body',text:'Одна строка',uid:'abc',x:.1,y:.1,w:.25,h:.025,px:.025,baseline:.1205,font:'Onest'};
const photo={type:'image',w:.2,h:.18,x:.03,y:.1,uid:'img',bitmap:{width:600,height:300}};
const check=(items,box=left,cfg={minPt:7,minPpi:300})=>Array.from(inspect({items,w:720,h:400},box,cfg),q=>({...q}));
const codes=(items,...args)=>check(items,...args).map(q=>q.code);
assert.deepEqual(check([text,photo]),[]);
assert.deepEqual(check([text,photo],right),[]);
assert.deepEqual(check([text,{...text,role:'accent',px:.001,x:-.05,text:'𓇌'}, {...text,opacity:0,x:-.02},
 {...photo,background:true,bitmap:null}, {...photo,generated:true,bitmap:null}]),[]);
const small=check([{...text,px:.016},{...text,uid:'low',text:'Нижняя строка',px:.015}]);
assert.equal(small.length,1);
assert.equal(small[0].uid,'low');
assert.equal(small[0].code,'small');
assert.match(small[0].message,/6 пт.+строк 2.+Нижняя строка/);
assert.deepEqual(codes([{...text,px:.0175}]),[]);
assert.deepEqual(codes([{...text,x:.03}]),[]);
assert.deepEqual(codes([{...text,x:.22}]),['safe']);
const displaced={offset:288,width:432,height:400,safe:left.safe};
assert.deepEqual(codes([{...text,x:.43}],displaced),[]);
assert.deepEqual(codes([{...text,x:.41}],displaced),['safe']);
assert.deepEqual(codes([{...text,x:.39}],displaced),['trim']);
assert.deepEqual(codes([{...text,x:.51}],right),['safe']);
assert.deepEqual(codes([{...text,x:.51}],left),[]);
assert.deepEqual(codes([{...text,x:.4,clip:[0,0,.5,1]}],right),[]);
assert.deepEqual(codes([{...text,x:.4,clip:[0,0,.5,1]}]),['trim']);
assert.deepEqual(codes([{...text,x:.4}]),['trim']);
assert.deepEqual(codes([{...text,x:.4}],right),['trim']);
assert.deepEqual(codes([{...text,x:.4}],{...left,width:720}),[]);
assert.deepEqual(codes([{...text,x:-.3}]),['trim']);
assert.deepEqual(codes([{...text,x:-.3}],right),[]);
assert.deepEqual(codes([{...text,clip:[.11,0,.35,1]}]),['clip']);
assert.deepEqual(codes([{...text,angle:-90,x:.3,y:.5,baseline:.55}]),[]);
assert.deepEqual(codes([{...text,angle:-90,x:.3,y:.5,baseline:.46}]),['safe']);
assert.deepEqual(codes([{...text,angle:-90,x:.3,y:.5,baseline:.44}]),['trim']);
assert.deepEqual(codes([{...text,angle:90,x:.495,y:.5,baseline:.55}],right),['trim']);
assert.deepEqual(codes([{...text,angle:90,x:.495,y:.5,baseline:.55}],left),['trim']);
assert.deepEqual(codes([{...text,text:'А\u00ad\u00a0\uFE0FБ'}]),[]);
const bad=check([{...text,text:'Знак 𓇌𓇌.'}]);
assert.equal(bad.length,1);assert.equal(bad[0].code,'glyph');
assert.match(bad[0].message,/Onest.+«𓇌»/);
assert.deepEqual(codes([{...photo,bitmap:null}]),['image']);
assert.deepEqual(codes([{...photo,bitmap:{width:600,height:300},angle:25}]),[]);
const seam={...photo,x:.4,bitmap:{width:300,height:300}};
for(const page of [left,right]){
 const a=check([seam],page);
 assert.equal(a[0].code,'ppi');
 assert.match(a[0].message,/150 ppi/);
 assert.equal(a[0].uid,'img');
 assert.deepEqual(codes([seam],page,{minPpi:150}),[]);
 const b=check([{...seam,angle:90}],page);
 assert.match(b[0].message,/150 ppi/)
}
assert.deepEqual(codes([{...seam,clip:[0,0,.5,1]}],right),[]);
assert.deepEqual(codes([{...seam,bitmap:{width:300,height:300,naturalWidth:900,naturalHeight:450}}]),[]);
assert.equal(check([seam,{...text,x:.4}])[0].severity,'error');
console.log('Preflight · trim, safety margins, glyph coverage, physical text size and effective image resolution passed.');
