// Reference ids 39…59 are persistent. The first contains a spatial anchor,
// followed by four sets of five independent ways to interpret a page.
const branchGroups=['Карта','Музыка','Ботаника','Кино','Архитектура','Новые'];
const paths=[
 ['Изолинии','Точка ведёт маршрут. Строки и фотографии огибают её, на полях появляется рельеф.'],
 ['Партитура','Длина строки задаёт ритм. Текст даёт ноты, фотографии делят разворот на такты.'],
 ['Резонанс','От опорной точки расходятся волны. Эхо строки встречается с отражением снимка.'],
 ['Синкопа','Заголовок и кадры вступают в разное время, оставляя пропуски в ритме.'],
 ['Хор','Отдельные фразы собираются в голоса, разворачиваются веером и сходятся вновь.'],
 ['Пауза','Крупные скобки отодвигают набор и открывают узкие окна в фотографии.'],
 ['Ботанический сад','Фрагменты становятся образцами. На внешних полях собирается коллекция с подписями.'],
 ['Микроскоп','Часть изображения или строки увеличивается и обретает собственный масштаб.'],
 ['Споры','Небольшие фрагменты рассеиваются, образуя вокруг исходной полосы новые группы.'],
 ['Геном','Строки переходят в цепочки знаков. Интервалы и повторы задают код страницы.'],
 ['Прививка','Детали от разных частей разворота встречаются и срастаются в одно изображение.'],
 ['Раскадровка','Кадры из страницы образуют последовательность. Её можно читать слева направо.'],
 ['Двойная экспозиция','Две цветовые версии фотографии расходятся и открывают новый фрагмент на пересечении.'],
 ['Диафрагма','Объектив выделяет одну подробность. Вокруг неё разворачивается кольцо лепестков.'],
 ['Титры','Фразы получают второй порядок чтения и собираются в самостоятельный финал.'],
 ['Перемотка','Направление меняется. Фрагменты кадра показывают несколько моментов движения.'],
 ['Леса','Временная конструкция соединяет набор и фотографии, у неё появляются новые ярусы.'],
 ['Витраж','Границы делят изображение на цветные стёкла, каждое со своим фрагментом.'],
 ['Лестница','Слова и детали поднимаются ступенями. На каждом уровне открывается ещё один фрагмент.'],
 ['Чертёж','На полях проявляются оси и размеры. Страница показывает собственное устройство.'],
 ['Мегаполис','Набор растёт кварталами. Высота фрагментов складывается в силуэт города.'],
 ['Разговор','Крупная реплика прерывает две колонки. Фотографии входят в паузы, а пометки ведут к следующей мысли.'],
 ['Автограф','Рукописный заголовок занимает просвет между двумя полосами мелкого набора. Снимки ложатся на его ось.'],
 ['Вернисаж','Афиши и листы с заголовками висят на общей сетке. В просветах между ними остаются подписи и текст.'],
 ['Сквозной набор','На одном листе абзацы сужаются вокруг фотографий. На другом тонкие буквы проходят сквозь цветные поля.'],
 ['Инвентарь','Снимки выровнены по верхней полке. Описания растут от нижнего края. Номера связывают фото с колонками.'],
 ['Полевой дневник','Кадры идут вдоль полей. Буквенные метки связывают их с подписями, узкий набор переходит в широкие абзацы.'],
 ['Сноска','Между иллюстрацией и сноской оставлено чистое поле. Тонкая линия обходит набор и указывает место продолжения.'],
 ['Машинопись','Строки отступают от края фото. Нажим клавиш меняется, каретка срывается на середине фразы.']
];
const pathGroup=id=>id>=60?5:id===39?0:1+Math.floor((id-40)/5);
// Retired references still render when a saved project uses their original IDs.
// Only the active paths may be offered or generated for a new design.
const retiredReference=id=>id>=40&&id<=59;
const catalogPaths=paths.map((_,i)=>39+i).filter(id=>!retiredReference(id));
const pathIds=group=>catalogPaths.filter(id=>pathGroup(id)===group);
const pathWeights=s=>{
 const z=s.mix/100;
 return [[s.a,1-z],[s.b,z]].filter(([id,w])=>id>=39&&w>0)
};
const pathShare=s=>pathWeights(s).reduce((n,[,w])=>n+w,0);
const mainPath=s=>pathWeights(s).sort((a,b)=>b[1]-a[1])[0]?.[0]||0;
function pathPlate(g,input,s,level,id){
 const {width:W,height:H}=input.canvas,o=mapOptions(s,level,input.canvas);
 if(id>=60){folioPlate(g,W,H,s,id,level);return}
 if(id===39){mapPlate(g,input.canvas,s,level);return}
 o.color=s.mapInk||'';o.accent=s.mapDot||'';
 o.title=s.headWord||'';o.split=s.split||.5;
 const fn=[null,window.scoreArt,window.labArt,window.cineArt,window.spaceArt][pathGroup(id)];
 g.save();
 try{fn(g,W,H,o,(id-40)%5,input)}finally{g.restore()}
}
// Margins of each leaf are functions of its own content coordinates.
// Preserve a positive printable interval on both axes throughout the mix.
function branchField(s,split,spread,defaultField){
 const choices=pathWeights(s);
 if(!choices.some(([id])=>id>39))return defaultField;
 const sum=pathShare(s);
 const strength=clamp(stageAmount(s),0,2);
 const grow=(s.mapWarp??100)*.01;
 const v=Math.min(1.46,grow*strength),t=v*(1.38-.38*Math.min(1,v))*(s.read==='on'?.68:1);
 const X=(s.mapX??55)/100,Y=(s.mapY??46)/100,spreadX=spread?2:1;
 const {sin,cos,PI}=Math,tau=2*PI;
 function margins(id,p,side,vertical){
  const f=pathGroup(id),m=(id-40)%5;
  const q=vertical?(p-X)*spreadX:p-Y,offset=side?1:-1;
  const a=sin(tau*q),b=cos(tau*q),c=sin(tau*q*2);
  const amp=clamp((strength-.2)/.95)*(s.read==='on'?.18:1);
  let start=0,end=0;
  if(f===1){
   const voice=[q*.085,.064*c,.048*Math.tanh(6*a),.1*Math.abs(b)-.043,.021*a][m]*amp;
   if(vertical){start=.193+voice;end=.185-voice+[.015*b,.02*a,.034*c,.02*b,0][m]*amp}
   else{start=.046+amp*(.022*a+.012*c);end=.041+amp*(.013*b+.013*a)}
  }else if(f===2){
   const edge=.33+amp*[.016*a,.068*b,.034*c,.032*Math.sin(17*q),q*.117][m];
   const outer=spread?!side:X>.5;
   if(vertical){
    const shift=amp*[.011*q,.06*b,.035*sin(q*4.71),.022*c,.073*q*offset][m];
    start=.062+shift;end=.063+amp*[.012*q,.049*b,.018*c,-.022*c,-.073*q*offset][m]
   }
   else{start=outer?edge:.042;end=outer?.042:edge}
  }else if(f===3){
   const cut=amp*[.013*a,.076*q,.07*b,.027*Math.tanh(5*a),.037*c][m];
   if(vertical){start=.028+.017*amp*a;end=.348+cut}
   else{
    const h=amp*[.008*q,.067*(q+.13),-.045*b,.023*Math.tanh(q*10),-.043*a][m];
    start=.07+h;end=.07-h+.015*amp*b
   }
  }else{
   const rise=amp*[.028*q,.052*a,.027*Math.tanh(9*c)+.058*q,0,.038*cos(tau*3*q)][m];
   if(vertical){start=.352+rise;end=.032+.011*amp*a}
   else{
    const h=amp*[.037*q*offset,-.042*a,.055*q,0,.013*b][m];
    start=.054+h;end=.051-h
   }
  }
  return [t*clamp(start,.005,.43),t*clamp(end,.005,.43)]
 }
 function axis(p,side,vertical){
  let a=0,b=0;
  for(const [id,w] of choices){
   if(id===39){
    const [l,d]=vertical?defaultField.vertical(p):defaultField.horizontal(p,side);
    a+=l*w;b+=(1-l-d)*w
   }else{
    const [l,r]=margins(id,p,side,vertical);a+=l*w;b+=r*w
   }
  }
  if(!s.a||!s.b){a/=sum;b/=sum}
  else if(sum<1){
   const [l,d]=vertical?defaultField.vertical(p):defaultField.horizontal(p,side);
   a+=l*(1-sum);b+=(1-l-d)*(1-sum)
  }
  return [a,1-a-b]
 }
 const part=defaultField.part,horizontal=(y,side)=>axis(y,side,false),vertical=x=>axis(x,x>=split?1:0,true);
 function point(x,y,side=spread&&x>=split?1:0){
  const [l,w]=part(side),[a,b]=horizontal(y,side),u=l+w*a+(x-l)*b,[c,d]=vertical(u);
  return [u,c+d*y]
 }
 return {part,point,t,horizontal,vertical}
}
