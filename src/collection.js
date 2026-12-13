// The first 12 IDs are stable so projects from the original release reopen.
const PRINTS=[
 ['Разлом',newPlates,0,'#ca271c'],
 ['Протяжка',newPlates,1,'#273eb1'],
 ['Просвет',newPlates,2,'#d02720'],
 ['Ночной оттиск',newImprint,0,'#c83423'],
 ['Веер',newImprint,1,'#c83423'],
 ['Палимпсест',newArchive,0,'#d12b21'],
 ['Лигатура',newArchive,1,'#d32a1c'],
 ['Гармошка',newArchive,2,'#c82219'],
 ['Указатель',newArchive,3,'#283399'],
 ['Срез',newArchive,4,'#cf2b1b'],
 ['Гербарий',botanical,0,'#143d30'],
 ['Траектория',botanical,1,'#1e2119'],
 ['Инициал',botanical,2,'#1d1f23'],
 ['Полдень',nocturne,0,'#141416'],
 ['Инструкция',nocturne,1,'#705392'],
 ['Послесловие',nocturne,2,'#f5e7bf'],
 ['Калька',tracing,0,'#617466'],
 ['Архитектура',tracing,1,'#254dd6'],
 ['Водоворот',tracing,2,'#2835ae'],
 ['Натиск',knockout,0,'#ff3613'],
 ['Косая',knockout,1,'#182ac9'],
 ['Вираж',contrary,0,'#ffffff'],
 ['Копия',contrary,1,'#171814'],
 ['Пережог',impact,0,'#ff4819'],
 ['Негатив',impact,1,'#f4f5ef'],
 ['Регистр',impact,2,'#6334ff'],
 ['Ступень',broadsheet,0,'#10100c']
];
for(let n=0;n<PRINTS.length;n++)REFS.push([PRINTS[n][0],{plateId:n}]);
function makePrint(g,src,lines,images,n,seed,s){
 const [,fn,variant,color]=PRINTS[n];g=typeContext(g,s,n>=19);
 g.save();
 try{g.fillStyle='white';g.fillRect(0,0,src.width,src.height);
  fn(g,src,lines,images,variant,seed,{word:s?.headWord||'',reading:!!s&&readingOn(s),color:s?.spot||color,density:1+(s?.density||0)/100,scale:1+(s?.headline||0)/100,offset:(s?.axis||0)/100})
 }finally{g.restore()}
}
REFS.push(['Изолинии',{}]);
// name, layouts, share B, mixing method, selected effects, stable seed.
const COLLECTION=[
 ['Красная правка',1,10,41,'move',{slip:14,grain:27,hand:30},347],
 ['Разлом',12,17,0,'move',{grain:27,dust:6,bw:100},839],
 ['Палимпсест',17,10,0,'move',{grain:19,slip:6},347],
 ['Ночной оттиск',15,10,0,'cut',{grain:27,dust:9},347],
 ['Протяжка',13,11,0,'cut',{grain:26,slip:6},593],
 ['Лигатура',18,9,0,'fade',{grain:21,hand:24},470],
 ['Гармошка',19,5,0,'move',{grain:24},347],
 ['Просвет',14,1,0,'move',{grain:25,slip:9},839],
 ['Веер',16,7,0,'fade',{grain:24},839],
 ['Указатель',20,3,0,'move',{grain:22},347],
 ['Срез',21,9,0,'move',{grain:27,dust:8},347],
 ['Двойная печать',17,20,48,'move',{grain:29,hand:37},467],
 ['Рваный край',12,10,39,'cut',{grain:27,slip:11},468],
 ['Контрформа',18,15,34,'move',{grain:32,slip:12},347],
 ['Перебивка',1,13,46,'move',{grain:20,hand:47},347],
 ['На просвет',9,16,41,'fade',{grain:25,hand:52},849],
 ['Гербарий',22,5,0,'seam',{grain:22},459],
 ['Траектория',23,28,0,'move',{grain:24},671],
 ['Инициал',24,11,0,'seam',{grain:20},356],
 ['Полдень',25,6,0,'cut',{grain:13},319],
 ['Инструкция',26,4,0,'move',{grain:21},418],
 ['Послесловие',27,7,0,'seam',{grain:26},608],
 ['Калька',28,9,0,'fade',{grain:19},903],
 ['Архитектура',29,8,0,'move',{grain:12},576],
 ['Водоворот',30,6,0,'move',{grain:14},711],
 ['Лунный атлас',22,25,50,'seam',{grain:28},347],
 ['Два голоса',27,26,50,'seam',{grain:20},347],
 ['Диафильм',23,5,29,'cut',{grain:22,slip:7},553],
 ['Картотека',28,3,32,'move',{grain:19},527],
 ['Светокопия',29,10,23,'fade',{grain:18},431],
 ['Затмение',25,30,50,'seam',{grain:23},735],
 ['Маргиналии',26,8,39,'move',{grain:18,hand:14},346],
 ['Натиск',31,32,0,'move',{grain:14},347],
 ['Косая',32,35,0,'cut',{grain:19},444],
 ['Вираж',33,31,0,'seam',{grain:12},347],
 ['Копия',34,38,0,'cut',{grain:17},347],
 ['Пережог',35,34,0,'cut',{grain:23},144],
 ['Негатив',36,35,0,'fade',{grain:22},634],
 ['Регистр',37,33,0,'move',{grain:22},575],
 ['Ступень',38,36,0,'seam',{grain:15},347],
 ['Изолинии',39,0,0,'move',{},627]
];
for(let j=1;j<paths.length;j++){
 const id=39+j;REFS.push([paths[j][0],{}]);
 COLLECTION.push([paths[j][0],id,0,0,'move',{},627+j*83])
}
// Catalogue numbers and saved IDs are stable. In particular card 62 must
// continue to open «Разговор» after cards 42–61 have been removed.
const catalogEditions=Array.from(COLLECTION.keys()).filter(i=>!retiredReference(COLLECTION[i][1]));
const catalogReferences=Array.from(REFS.keys()).filter(id=>!retiredReference(id));
function recipe(n,original=null){
 const [,a,b,mix,method,fx,seed]=COLLECTION[n];
 const s={...fresh(fx,seed),a,b,mix,method,edition:n,series:true};
 if(original)for(const k of [...graphicsKeys,'mask','size','fit','tone','ink','paper','back','show','keep','glue','noDup','noPaperBands','protectPhotos','swaps','applyHead','applyBody',...plateKeys,...typeKeys,...readKeys])s[k]=clone(original[k]??s[k]);
 if(original?.keep)s.flow='preset';
 if(n>=MAP_PRESET){s.keep=true;Object.assign(s,mapDefaults);
  if(n>MAP_PRESET){s.mapInk='';s.mapDot=''}
  return s
 }
 if(n>=32&&(!original||original.edition<32&&original.bodyPt===13))s.bodyPt=18;
 if(n===36&&(!original||original.lead===124))s.lead=115;
 return s
}
// The example book is art-directed separately. User PDFs supply their own words.
const exampleSeries=[[1,''],[40,'Связи'],[62,'Цветок'],[63,''],[68,'Алфавит'],[64,'Точка'],[38,'Сигнал'],[61,'Язык']];
function exampleStyle(i){
 const [n,headWord]=exampleSeries[i];
 return {...recipe(n),headWord,keep:true}
}
function seriesLabel(s){
 return COLLECTION[s.edition]?.[0]||((s.a||s.mix||countOn(s))?'Свои настройки':'Оригинал')
}
