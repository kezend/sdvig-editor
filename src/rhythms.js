(()=>{
 // Indexes follow REFS so saved books keep their line shapes when a new
 // reference is appended. All distances are fractions of the text column.
 const names=[
  'Без сдвига',
  'Плакатный ромб','Узкая колонка','Поля атласа','Серпантин','Кинопетля','Орбита',
  'Росчерк','Боковая сноска','Шкала кеглей','Два овала','Обход блока',
  'Линия разлома','Растяжка','Световая щель','Чёрные полосы','Веер','Слои письма',
  'Сцепка','Складки','Указатель','Косой срез','Пары листьев','Дуга полёта',
  'Буквица','Солнечный диск','Нумерация','Кода','Сдвинутые листы','Арка','Воронка',
  'Клин','Наклон','Разворот','Повтор пары','Вспышки','Обратный силуэт','Три регистра',
  'Уступы','Рельеф',
  'Пять линеек','Затухание','Слабая доля','Голоса','Цезура',
  'Ветвление','Поле зрения','Рассеивание','Двойная спираль','Сращение',
  'Монтаж','Двоение','Лепестки','Финальные строки','Обратный ход',
  'Распорки','Грани','Марш','Выносные линии','Силуэт города',
  'Реплики','Взмах пера','В простенке','Линза','Нижний край','Поля дневника','Обход сноски','Каретка'
 ];
 window.rhythmName=id=>names[id]??names[0];
 const {sin,cos,PI,abs,max,min,floor,sqrt}=Math;
 const tau=2*PI,clamp=t=>max(0,min(1,t));
 function arc(t,c,r){
  const x=(t-c)/r;
  return sqrt(max(0,1-x*x))
 }
 // Fraction of empty space and its distribution between left and right.
 // Keep 38% even at a cusp, including a small allowance for float rounding.
 function gap(size,side=.5){
  const a=max(0,min(.619999999,size)),b=a*clamp(side);
  return [b,a-b]
 }
 function edges(left,right){
  const l=max(0,left),r=max(0,right);
  return l+r>.62?gap(l+r,l/(l+r)):[l,r]
 }
 const press=[.08,.18,.18,.35,.35,.08,.08,.28];
 const signs=[.06,.71,.28,.92,.28,.71,.06];
 const levels=[0,1,2,2,1,0];
 const pulse=[.06,.17,.88,.14,.56,.86,.09,.81];
 const forks=[.5,.16,.84,.32,.68,.5];
 const spores=[.08,.62,.23,.88,.43,.94,.29,.37,.72,.17,.51];
 const buildings=[.11,.46,.26,.55,.07,.33,.19,.41,.03];
 window.lineRhythm=function(id,i=0,n=1,sentence=0,j=i,k=n){
  if(!id)return [0,0];
  // p follows the paragraph, q starts over at every sentence. A one-line
  // passage sits at the centre, but still has a first and a last line.
  const p=n>1?clamp(i/(n-1)):.5,q=k>1?clamp(j/(k-1)):.5;
  const s=max(0,sentence|0),side=s%2,first=j===0,last=j===k-1;
  const mid=abs(2*p-1),local=abs(2*q-1);
  let a,b;
  switch(+id){
   case 1: // Billboard. A wide central statement, narrower cap and foot.
    return gap(.04+.49*mid**1.35+(first?.05:0));
   case 2:
    return gap(.49+.068*cos(i*2.51)+.04*local,.5+.115*sin(i*3.6+s*.3));
   case 3:
    a=press[(i+3*s)%8];
    return edges(a,(i+s)%4<2?.035:.19);
   case 4:
    return gap(.435+.115*sin(PI*q),.5+.46*sin(tau*(1.38*p+.23*s)-1.19));
   case 5:
    a=floor(i/2)+s;
    return gap(.41+.14*(a%2),signs[a%7]);
   case 6: // Orbit around a blank disc.
    a=arc(p,.5,.48);
    return gap(.135+.48*a,.5+.48*cos(tau*p+s*PI));
   case 7:
    return edges(.06+.2*q+.059*sin(i*2.1+s),.07+.13*local+.069*cos(5.2*i+.5));
   case 8:
    return gap(first?.06:last?.56:.345+.05*q,side?.065:.94);
   case 9:
    a=(i+s*2)%6;
    return edges(.024+.041*a,.025+.185*(a%2)+.11*(a===5));
   case 10:
    a=max(arc(p,.238,.229),arc(p,.748,.254));
    return gap(.56-.47*a,.56+.13*cos(PI*p));
   case 11:
    a=p<.16?.07:p<.4?.32:p<.72?.53:p<.89?.25:.04;
    return gap(a,side);
   case 12:
    a=p<.49?.93:.07;
    return gap(.16+.31*(1-mid)+.105*sin(12*i+1.1),a-.09*cos(4.4*i));
   case 13:
    return edges(.455*(1-q)**3,.122+.386*q**5);
   case 14:
    a=arc(p,.47,.265);
    return edges(.02+.29*a,.045+.258*a);
   case 15:
    a=(i+2*s)%7;
    return gap(a<3?.54:a===3?.065:.45,a<3?.1:.94);
   case 16:
    return gap(.06+.55*q,side?.95-.39*q:.05+.39*q);
   case 17:
    a=.09+.065*(i%3),b=.068+.26*(1-local);
    return side?edges(b,a):edges(a,b);
   case 18:
    return edges(.03+.45*arc(p,.23,.34),.03+.45*arc(p,.77,.34));
   case 19:
    a=abs((i+2*s)%8-4)/4;
    return gap(.34+.17*a,a);
   case 20:
    a=(s+floor(j/4))%4;
    return edges(first?.005:.14+.086*a,last?.212:.026);
   case 21:
    return edges(.56*max(0,1-p*1.82),.46*max(0,p*1.82-.82));
   case 22:
    a=arc(q,.5,.5);
    return gap(.15+.36*a,(floor(j/2)+s)%2?.875:.125);
   case 23:
    return gap(.46-.19*q,.07+.9*4*p*(1-p));
   case 24:
    a=max(0,1-j/3);
    return edges(j<2?.45:j===2?.235:.03,.05+.09*a+(last?.18:0));
   case 25:
    return edges(.035+.52*arc(p,.36,.32),.035+.132*p);
   case 26:
    a=levels[(s+floor(j/4))%6];
    return edges((j%4===0?.015:.16)+.124*a,.019+.157*(j%4===3));
   case 27:
    a=max(p,q);
    return gap(.045+.54*a**3,last?.21:.85);
   case 28:
    a=floor(i/3)+s;
    return gap(.245+.184*(a%2),.2+.62*(a%3)/2);
   case 29:
    a=arc(p,.16,.43);
    return gap(.088+.481*(1-a),.5+.12*side);
   case 30:
    a=(1-p)*(.5+.47*sin(PI*5.5*p+s))+.5*p;
    return gap(.514-.22*p+.081*sin(PI*4*p),a);
   case 31:
    return edges(.545*(1-mid),.027+.042*mid);
   case 32:
    return gap(.495,side?1-p:p);
   case 33:
    return gap(.41+.177*(1-mid),.5-.49*cos(PI*2*p));
   case 34:
    a=floor(i/2)%3;
    return gap(.223+.155*a,.16+.56*(a===1)+.106*(i%2));
   case 35:
    a=(i+3*s)%5;
    return gap(a===1?.58:a===2?.38:.051+.026*a,(i+s)%2);
   case 36:
    a=arc(p,.5,.53);
    return edges(.29*(1-a),.285*(1-a)+.043);
   case 37:
    a=(i+s)%3;
    return gap(a===1?.36:.51,.5*a);
   case 38:
    a=min(4,floor(p*5));
    return edges(.022+a*.121,.035+.042*(a%2));
   case 39:
    a=.5+.265*sin(9*p+s*.41)+.19*sin(21*p+.34);
    return gap(.324+.153*cos(8*p+.71)+.081*cos(18*p),a);
   // A five-line staff, damped wave, displaced accent, choir and rest.
   case 40:
    a=(j+2*s)%5;
    return gap(.265+.049*a,a/4);
   case 41:
    return gap(.12+.448*(1-q)**1.28,.5+.492*cos(tau*(2.45*q+.5*side)));
   case 42:
    a=pulse[(i+3*s)%8];
    return gap(a>.7?.548:.245+.087*(j%2),a);
   case 43:
    a=forks[(j+s)%6];
    return gap(.18+.412*sin(PI*p),a);
   case 44:
    a=abs(q-.55);
    return gap(first||last?.34:a<.074?.612:.018+.085*local,a<.074?.5:side);
   // Plant pairs, a magnified field, dispersal, helix and graft.
   case 45:
    a=arc(q,.63,.4);
    return gap(.095+.41*a+.077*p,(j+s)%2?.94:.06);
   case 46:
    a=arc(p,.5,.38);
    return gap(.599-.524*a,.14+.75*p**1.4);
   case 47:
    a=spores[(i+5*s)%11];
    return gap(.095+.33*p+.165*abs(2*a-1),a);
   case 48:
    a=cos(tau*(1.5*p+s*.18));
    return gap(.156+.392*abs(a),.5+(i%2?-.5:.5)*a);
   case 49:
    a=clamp((p-.23)/.54);
    return gap(.175+.359*mid,(j+s)%2?a:1-a);
   // Film strip, doubled image, aperture, credits and rewind.
   case 50:
    a=(floor(i/3)+s)%3;
    return gap(i%3===2?.531:.328,.5*a);
   case 51:
    a=.5+.23*sin(tau*p+.48);
    return gap(.415+.036*(i%2),a+(i%2?.238:-.238));
   case 52:
    a=abs(2*p-1);
    return gap(.19+.073*floor(5.99*a),.5+.365*sin(6*PI*p+.65));
   case 53:
    return gap(first?.113:last?.565:.275+.156*(j%2),.5);
   case 54:
    a=1-(j%5)/4;
    return gap(.247+.34*a,side?1-a:a);
   // Scaffold braces, glass facets, flight of stairs, dimensions, skyline.
   case 55:
    a=j%6;
    return gap(a===0?.06:.456,a<=3?a/3:(6-a)/3);
   case 56:
    a=abs(p-.34);b=abs(p-.71);
    return edges(.026+max(0,.49-2.03*a),.049+max(0,.46-1.6*b));
   case 57:
    a=floor(j/2)%5;
    return gap(.272+.072*a,side?a/4:1-a/4);
   case 58:
    a=(i+2*s)%7;
    return edges(a===0?.018:.185,a===6?.01:a===3?.413:.124);
   case 59:
    a=buildings[(floor(i/2)+3*s)%9];
    return gap(a+.043,(i+s)%2?.926:.99);
   case 60:return edges((floor(i/3)+s)%2?.19:0,first?.16:.018);
   case 61:return gap(.28+.19*sin(p*PI),.5+.46*sin(q*PI*2-1.3));
   case 62:return edges(i%4===0?.26:.01,i%4===2?.24:0);
   case 63:return gap(.043+.52*mid*mid,.5);
   case 64:return edges(.02,.04+.34*(1-p));
   case 65:return edges(first?.27:.028,(s%3===1?.16:0)+.06*(j%2));
   case 66:return edges(.42*arc(p,.35,.26),last?.235:0);
   case 67:return edges(.036*((i*5+s*3)%6),.047*((i*3+s)%5));
   default:return [0,0]
  }
 }
})();

