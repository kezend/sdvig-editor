// Frame coordinates are percentages of ONE physical leaf. The order is
// the thread order: a wide opening can feed two columns, and a narrow
// column can reopen below a picture. No shape crosses the binding.
window.presetFrames=function presetFrames(id,side,spread,folio=1,seed=347){
 const verso=spread&&side===0,recto=spread&&side===1;
 const right=spread?recto:(folio%2===1);
 const dark='#19191b',white='#ffffff';
 // Mirror the negative space, never the order of columns within one tier.
 const mirror=rows=>rows.map(([x,y,w,h])=>[100-x-w,y,w,h]);
 const outside=rows=>right?mirror(rows):rows;
 const across=rows=>recto?mirror(rows):rows;
 const stagger=(Math.imul((seed|0)^((folio|0)*31),0x9e3779b1)>>>30)-1;
 // Text alignment, leading (%), first-line indent (%), paragraph gap (em),
 // display/body ratio, body weight and the two print colours.
 function page(frames,align,leading,indent,gap,headScale,weight,ink=dark,paper=white,headAlign=align==='justify'?'left':align){
  return {frames:frames.map(row=>row.map(n=>n/100)),align,leading,indent:indent/100,gap,headScale,weight,ink,paper,headAlign}
 }
 switch(Number(id)){
  // The twelve original plates.
  case 1: // Афиша • the opening stage on the left, credits below
   return recto
    ?page([[8,7,84,21],[21,30,71,34],[14,74,72,18]],'left',118,0,.57,2.42,500,'#ac281e','#fffefd','center')
    :page([[7,33,86,35],[12,72,76,21]],'center',116,0,.88,3.47,500,'#af261e','#fffefd');
  case 2: // Бессонница • tall, tightly set monologue and its reply
   return page(recto?[[20,13,60,76]]:[[17,7,66,86]],'center',111,0,.29,2.94,600);
  case 3: // Атлас • four specimen cells on the left, a broad rubric on the right
   return page(verso?[[6,10,42,37],[52,10,41,37],[6,51,42,39],[52,51,41,39]]:
    [[7,8,85,24],[7,36,40,53],[51,36,41,53]],'left',120,0,.7,2.61,500,'#171713','#f5f2e9');
  case 4: // Маршрут • three linked stations leave alternating side pockets
   return page(across([[7,9,67,22],[24,35,69,27],[12,67,74,24]]),'left',132,0,.8,2.2,500,'#5a407c','#fbf7eb');
  case 5: // Кадры • reserve a strip for the sequence along the binding
   return page(across([[6,8,76,21],[6,32,53,37],[6,73,81,19]]),'left',123,3,.48,2.31,400);
  case 6: // Орбита • broad shoulders with a middle cut around a disc
   return page(across([[7,6,86,22],[7,31,45,38],[7,72,86,22]]),'justify',122,4,.29,2.07,400,dark,white,'center');
  case 7: // От руки • wide proof margin for manuscript marks
   return page(outside([[22,8,69,52],[13,64,78,26]]),'left',135,4,.68,2.18,400,'#292221','#fffdfa');
  case 8: // На полях • marginal column and long reading measure
   return page(outside([[31,6,62,87]]),'justify',127,5,.22,1.91,400,'#242321','#fffef9');
  case 9: // Образец • a specimen row above paired measures, open foot for numerals
   return page([[6,7,88,20],[6,30,41,43],[51,30,43,43]],'left',114,0,.42,2.85,500,'#161714','#f0f1e9');
  case 10: // Контур • inset field bounded by two slim ledges
   return page(across([[7,8,82,16],[23,26,66,48],[7,76,82,16]]),'justify',116,3,.31,2.06,400,'#29292b','#f9f9f7');
  case 11: // Обтекание • the image projects farthest into the middle tier
   return page([[17,6,77,17],[32,25,62,23],[46,50,48,26],[14,78,80,16]],
    'left',117,0,.4,1.96,500,'#1b1b1d','#fbfbfa');

  // Cut paper, prints and overprinting.
  case 12: // Разлом • two offset pieces on either side of the diagonal tear
   return page(across([[34,8,59,25],[23,37,70,22],[6,64,70,29]]),
    'left',117,0,.52,2.93,500,'#25201e','#fffefa');
  case 13: // Протяжка • two running bands separated by a register break
   return page([[7,21,81,24],[14,53,80,38]],'justify',116,3,.36,2.74,500,'#223785','#fdfdfd','right');
  case 14: // Просвет • an initial enters at the gutter
   return page(across([[6,9,56,48],[6,59,84,32]]),'left',123,0,.55,3.27,500,'#251d1b','#fffefa');
  case 15: // Ночной оттиск • white on black, followed by the positive print
   return recto
    ?page([[12,25,80,31],[12,61,66,32]],'left',125,3,.65,2.18,500,'#18191c','#f8f7f4')
    :page([[7,9,60,27],[7,43,39,49],[51,43,42,49]],'left',126,0,.81,2.48,500,'#f7f5ed','#171719');
  case 16: // Веер • reserve the top outside corner for the fan
   return page(outside([[38,9,55,20],[24,31,69,24],[7,58,86,34]]),'left',128,0,.65,2.27,400,'#92271e','#fffdf8');
  case 17: // Палимпсест • layers tighten towards the foot
   return page(across([[8,8,71,29],[17,41,74,26],[8,69,83,22]]),'justify',121,5,.33,2.37,400,'#301b18','#f9f6ef');
  case 18: // Лигатура • a single heading connects two parallel columns
   return page([[9,11,82,21],[9,36,39,51],[52,36,39,51]],'left',119,0,.56,3.08,500,'#1b1615','#fffefa','center');
  case 19: // Гармошка • unequal folds swap widths across the spine
   return page(recto?[[7,12,36,71],[48,19,46,71]]:[[6,19,46,71],[57,12,36,71]],
    'left',123,0,.58,2.07,400,'#99261c','#fffdf8');
  case 20: // Указатель • a hanging index and a full-width conclusion
   return page(outside([[28,7,65,58],[8,70,85,21]]),'left',118,0,.38,1.92,500,'#25318b','#fafafd');
  case 21: // Срез • reserve a hard horizontal cut across the whole spread
   return page([[6,7,72,31],[17,50,76,42]],'justify',120,3,.46,2.57,500,'#181617','#fffcf9',recto?'right':'left');

  // Specimen leaves. Stock and ink follow the original screen prints.
  case 22: // Гербарий • paired labels expand below the specimen tray
   return page(verso?[[7,36,40,56],[51,36,42,56]]:
    [[11,31,78,26],[7,60,86,32]],'left',124,0,.82,1.98,400,'#143d30','#f4f1df');
  case 23: // Траектория • the opening column hands off to the base
   return page(across([[35,12,57,39],[12,54,80,38]]),'left',121,0,.58,2.38,500,'#1e2119','#f2e965');
  case 24: // Инициал • wrap around a monumental cap
   return page(recto?[[39,10,54,26],[28,38,65,24],[12,64,81,27]]:
    [[8,9,44,37],[8,48,62,18],[8,68,82,24]],'justify',118,2,.32,2.32,400,'#1d1f23','#d9dbde');
  case 25: // Полдень • a tall meridian facing a lower panorama
   return page(recto?[[10,33,80,58]]:[[19,14,62,77]],'center',120,0,.76,2.69,400,'#141416','#fffefb');
  case 26: // Инструкция • consecutive steps in a narrowing measure
   return page(recto?[[8,8,84,22],[23,34,69,24],[37,62,55,28]]:
    [[9,19,55,25],[9,46,76,23],[22,71,70,21]],'left',126,0,.93,1.86,500,'#705392','#f6efdf');
  case 27: // Послесловие • a conversational opening and two shorter replies
   return page(recto?[[15,9,77,47],[32,61,60,20]]:
    [[8,23,76,38],[8,65,61,27]],'left',125,3,.71,2.48,500,'#f5e7bf','#211513','center');
  case 28: // Калька • leave the inner axis clear for the mirrored impression
   return page(across([[7,24,68,67]]),'justify',118,3,.3,2.25,400,'#222b26','#eeeee6');
  case 29: // Архитектура • high right wall and low left wall
   return page(recto?[[24,6,67,69]]:[[8,35,78,59]],'left',120,0,.56,2.65,500,'#151719',white);
  case 30: // Водоворот • three shelves beside a central vortex
   return page(spread?across([[6,6,75,21],[6,29,44,41],[6,72,75,22]]):
    [[6,6,88,26],[6,68,88,26]],'justify',120,3,.43,2.05,500,white,'#2835ae');
  case 31: // Натиск • a reading wall opposite a high-impact field
   return page(recto?[[38,10,55,83]]:[[6,39,88,53]],'left',113,0,.38,3.12,600,'#10100f','#faf8f1');
  case 32: // Косая • shift the second block along the cut
   return page(recto?[[31,26,62,35],[10,64,83,29]]:[[6,7,54,85]],
    'left',123,0,.69,2.5,500,'#121113','#f8ccd9',recto?'right':'left');
  case 33: // Вираж • opposing stairs in reverse ink
   return page(recto?[[48,14,45,17],[28,34,65,24],[7,61,86,32]]:
    [[7,7,86,32],[7,42,65,24],[7,69,45,17]],'left',116,0,.51,2.29,500,white,'#2015cb');
  case 34: // Копия • two partial impressions with a shared axis
   return page(recto?[[38,27,55,20],[7,50,86,42]]:[[7,8,86,42],[7,53,55,20]],
    'justify',118,3,.42,2.22,500,'#171814','#cbff12');
  case 35: // Пережог • the lower print breaks into a long and a short column
   return page(recto?[[11,37,82,57]]:[[6,30,52,63],[62,50,32,43]],
    'left',116,0,.58,2.62,600,'#10100d','#ff4819');
  case 36: // Негатив • opposite the black photographic centre
   return page(across([[5,8,56,84]]),'justify',126,4,.49,2.26,500,'#f4f5ef','#101011');
  case 37: // Регистр • adjacent colour separations stop at different heights
   return page(across([[6,8,51,61],[6,71,69,22]]),'left',119,0,.38,2.28,500,'#121114','#f6f3ee');
  case 38: // Ступень • a broad base receives the short landing
   return page(recto?[[6,6,88,34],[41,42,53,31]]:[[6,27,53,31],[6,60,88,34]],
    'left',115,0,.52,2.44,500,'#10100c','#ffda79');

  case 39: // Изолинии • follow the dry land between the two contours
   return page([[7,8,66,22],[24+stagger,32,68,31],[14,66,64,25]],
    'left',124,3,.56,2.43,500,'#1d318b',white);

  // Musical scores keep the upper and lower systems open.
  case 40: // Партитура • score, alternating entries, final cadence
   return page([[7,21,86,15],[7,39,41,40],[52,39,41,40]],
    'left',119,0,.55,2.06,500,'#19181b','#fffdf6');
  case 41: // Резонанс • typed echoes between the two concentric prints
   return page([[21,20,73,27],[6,51,73,28],[6,80,55,11]],
    'left',123,3,.53,2.39,500,'#2133c1','#f6f8ff');
  case 42: // Синкопа • one beat early, the next delayed
   return page(recto?[[7,25,41,54],[52,20,41,58]]:[[7,20,41,58],[52,25,41,54]],
    'left',117,0,.57,2.17,600,'#211c24','#f7f4fa');
  case 43: // Хор • the two side voices border a central unison
   return page([[15,17,70,66]],'center',122,0,.78,2.26,500,'#005242','#fff9fd');
  case 44: // Пауза • an open interval between statement and answer
   return page([[11,17,78,29],[11,54,78,29]],'justify',131,4,.68,2.36,400,'#211c25','#fff9e7','center');

  // The botanical specimens grow inward from each leaf's fore-edge.
  case 45: // Ботанический сад
   return page(outside([[36,8,57,84]]),'left',128,3,.55,2.11,400,'#103e30','#f3eed8');
  case 46: // Микроскоп • bend around the lens, reopen under the glass
   return page(outside([[31,7,62,19],[41,28,52,40],[25,70,68,23]]),
    'justify',118,3,.32,2.27,500,'#1632c8','#e9eeff');
  case 47: // Споры • three separate colonies with the same spine axis
   return page(outside([[33,7,60,25],[39+stagger,36,53,24],[26,64,67,28]]),
    'left',128,0,.72,2.18,400,'#5b0e38','#ffedf0');
  case 48: // Геном • paired sequences, breaks at the same loci
   return page(outside([[35,6,58,41],[35,52,58,41]]),
    'justify',117,3,.36,1.92,500,'#161d1c','#edf0e7');
  case 49: // Прививка • a broad stem narrows where the scion enters
   return page(outside([[31,7,62,33],[40,42,53,19],[28,63,65,30]]),
    'left',123,0,.52,2.43,500,'#992015','#fff7f1');

  // Cinema: the lower third contains the film strip, lens or captions.
  case 50: // Раскадровка • establishing shot and two reverse angles
   return page([[6,6,88,16],[6,25,42,39],[52,25,42,39]],
    'left',116,0,.49,2.07,500,'#171612','#f6f3e9');
  case 51: // Двойная экспозиция • two offset exposures
   return page([[6,6,78,29],[16,37,78,29]],'justify',122,4,.35,2.29,400,'#09636f','#fff6fd');
  case 52: // Диафрагма • two shoulders above a tightly cropped lens
   return page([[7,6,86,35],[17,43,66,23]],'left',120,0,.62,2.73,500,'#151b23','#f2efe8','center');
  case 53: // Титры • a central roll, kept clear of the end title
   return page([[11,5,78,59]],'center',126,0,.86,2.35,500,'#651735','#fff2db');
  case 54: // Перемотка • reverse the sequence of the opening shot
   return page([[6,6,42,40],[52,6,42,40],[6,49,88,15]],
    'left',116,0,.46,1.97,500,'#4c16ce','#f0ebff','right');

  // Architecture leaves the upper third to the structure.
  case 55: // Леса • reading columns hang from a shared lintel
   return page([[6,36,42,57],[52,36,42,57]],'justify',119,3,.38,2.05,500,'#161713',white);
  case 56: // Витраж • one narrow pane beside a larger field
   return page(recto?[[6,38,36,55],[46,32,48,61]]:[[6,32,48,61],[58,38,36,55]],
    'left',121,0,.61,2.11,500,'#202cbd',white);
  case 57: // Лестница • widen the measure at each landing
   return page([[7,27,57,18],[7,47,72,20],[7,69,86,25]],
    'left',120,0,.55,2.29,500,'#3922ad',white);
  case 58: // Чертёж • an inset drawing and a ruled caption zone
   return page([[10,33,80,41],[10,77,80,16]],'justify',118,4,.31,1.98,400,'#073391',white);
  case 59: // Мегаполис • the skyline determines the height of each column
   return page(recto?[[6,41,41,53],[51,29,43,65]]:[[6,29,43,65],[53,41,41,53]],
    'left',114,0,.41,2.36,600,'#191322',white);
  case 60:return page(recto?[[6,5,88,34],[6,47,88,43]]:[[6,6,42,86],[52,6,42,86]],'left',112,0,.64,2.55,400,'#f8ebd7','#1c0e0d','center');
  case 61:return page([[5,5,90,27],[17,43,66,15],[5,72,90,22]],'left',112,0,.45,3,400,'#fff9e8','#271f13','center');
  case 62:return page([[5,6,43,33],[52,6,43,33],[5,44,90,14],[5,65,43,29],[52,65,43,29]],'left',115,0,.5,2.8,400,'#101d16','#86ef73','center');
  case 63:return page([[6,5,88,33],[6,46,88,48]],'center',111,0,.74,3.12,400,'#1a222a','#e7eef9','center');
  case 64:return page([[4,38,29,55],[35,34,29,59],[66,43,29,50]],'left',123,0,.87,1.65,400,'#1e1d18','#fbfaf5');
  case 65:return page(outside([[26,12,32,48],[61,12,32,48],[12,65,70,28]]),'left',121,0,.55,1.6,400,'#252723','#fffef5');
  case 66:return page(outside([[48,6,45,54],[7,77,86,17]]),'left',117,0,.44,2,400,'#383935','#f7f7f4');
  case 67:return page([[23,12,54,77]],'left',119,0,.62,1.85,400,'#28282a','#fdfdfb');
  default:
   return page([[9,8,82,84]],'left',125,3,.55,2.3,400)
 }
};

