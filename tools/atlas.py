from pathlib import Path
from reportlab import rl_config
rl_config.useA85=0
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
from pypdf import PdfReader
import pypdfium2 as engine
from PIL import Image
root=Path('build/guide')
for n,f in [('r','Regular'),('m','Medium')]:fm.registerFont(TTFont(n,'vendor/Onest-'+f+'.ttf'))
out='Sdvig-Preview.pdf'
c=Canvas(out,pageCompression=1)
c.setTitle('Сдвиг   /   16 пресетов, развороты и серии');c.setAuthor('Сдвиг')
names=Path('build/names.txt').read_text().split('|')
red='#c6251b';black='#18181a';muted='#626266';bg='#f3f3f1'
def text(x,t,s,z=14,f='r',col=black,right=False,maxw=None):
 s=s.replace(' · ','  /  ')
 c.setFillColor(HexColor(col))
 if maxw:z=min(z,z*maxw/fm.stringWidth(s,f,z))
 c.setFont(f,z)
 (c.drawRightString if right else c.drawString)(x,H-t,s)
def rule(x,t,x2,t2,col='#d3d3d3'):
 c.setStrokeColor(HexColor(col));c.setLineWidth(.68);c.line(x,H-t,x2,H-t2)
def img(name,x,t,w):
 h=w*804/1136
 c.drawImage(str(root/(name+'.jpg')),x,H-t-h,w,h,mask=None)
 c.setLineWidth(.5);c.setStrokeColor(HexColor('#dfdfdc'));c.rect(x,H-t-h,w,h,fill=0,stroke=1)
 return h
def link(x,y,w,h,to):
 c.linkAbsolute('',to,Rect=(x,H-y-h,x+w,H-y),thickness=0)
def start(id,title,w=1200,h=950):
 global W,H
 W,H=w,h;c.setPageSize((w,h));c.bookmarkPage(id);c.addOutlineEntry(title,id,0,closed=False)
 c.setFillColor(HexColor(bg));c.rect(0,0,W,H,fill=1,stroke=0)
def footer(n,line):
 text(32,H-22,line,13,'r',muted,maxw=W-220)
 text(W-32,H-22,'К обзору     /     '+str(n).zfill(2),13,'m',red,True)
 link(W-190,H-45,160,42,'index')
def logo(x,y,z):
 c.setFillColor(HexColor(red))
 for i,(a,b) in enumerate([(10,30),(7,27),(3,24),(0,21),(9,23)]):
  c.rect(x+a*z/30,H-y-(i*6+4.8)*z/30,(b-a)*z/30,4.8*z/30,fill=1,stroke=0)
start('index','Все пресеты',1200,1088)
logo(32,31,36)
text(80,62,'Сдвиг',39,'m')
text(226,62,'16 пресетов на одном развороте',25,'r',black)
text(1168,60,'Нажми на пример, чтобы открыть крупно',15,'r',muted,True)
w=(1200-64-3*17)/4
for i,name in enumerate(names):
 x=32+i%4*(w+17);y=94+(i//4)*232
 h=img('index'+str(i),x,y,w)
 text(x,y+h+21,f'{i+1:02d}',15,'m',red);text(x+29,y+h+21,name,15,'m')
 link(x,y,w,h+29,'item'+str(i))
rule(32,H-65,1168,H-65)
for i,(title,to) in enumerate([('18    /    Сила эффекта','power'),('19    /    Левая и правая полосы','sides'),('20    /    Общая композиция','joint')]):
 x=[32,403,824][i];text(x,H-30,title,16,'m',red)
 link(x,H-60,311,54,to)
c.showPage()
desc=[
 ('Афиша и Контур · перестройка 59 / 41','Сдвиг полос 14   ·   Зерно 27   ·   От руки 30'),
 ('Фотографии и фрагменты текста идут по диагонали','Зерно 27   ·   Пыль и царапины 6'),
 ('Сквозь крупный набор видны микротекст и полосы фотографий','Зерно 19   ·   Сдвиг полос 6'),
 ('Белые буквы пересекают корешок и меняют фон','Зерно 27   ·   Пыль и царапины 9'),
 ('Синий набор смещается относительно чёрного оттиска','Зерно 26   ·   Сдвиг полос 6'),
 ('Две крупные буквы связывает узкая колонка у корешка','Зерно 21   ·   От руки 24'),
 ('Текст и фотографии складываются гармошкой','Зерно 24'),
 ('Буква перекрывает несколько слоёв текста и фото','Зерно 25   ·   Сдвиг полос 9'),
 ('Строки расходятся веером от свободного поля','Зерно 24'),
 ('Лестница из фрагментов связывает две полосы','Зерно 22'),
 ('Каждый срез заголовка сдвинут относительно предыдущего','Зерно 27   ·   Пыль и царапины 8'),
 ('Палимпсест и Указатель · перестройка 52 / 48','Зерно 29   ·   От руки 37'),
 ('Разлом и Контур · монтаж 61 / 39','Зерно 27   ·   Сдвиг полос 11'),
 ('Лигатура и Ночной оттиск · перестройка 66 / 34','Зерно 32   ·   Сдвиг полос 12'),
 ('Афиша и Протяжка · перестройка 54 / 46','Зерно 20   ·   От руки 47'),
 ('Образец и Веер · наложение 59 / 41','Зерно 25   ·   От руки 52')
]
for i,name in enumerate(names):
 start('item'+str(i),f'{i+1:02d}   {name}',1200,927)
 text(32,49,f'{i+1:02d}',27,'m',red);text(87,49,name,30,'m')
 text(W-32,47,desc[i][0],17,'r',muted,True,maxw=717)
 img('detail'+str(i),32,73,1136)
 footer(i+2,'Смелость 100%     /     '+desc[i][1])
 c.showPage()
start('power','Сила эффекта',1200,1030)
text(32,51,'Как проявляется «Красная правка»',32,'m')
text(1168,50,'Один исходник   /   Смелость от 0 до 200%',16,'r',muted,True)
w=(1136-2*19)/3
for i,p in enumerate([0,1,25,50,75,100,125,150,200]):
 x=32+i%3*(w+19);y=83+(i//3)*302
 h=img('p'+str(p),x,y,w);text(x,y+h+21,f'{p}%',16,'m',red)
 if i in [0,1,5,8]:
  text(x+64,y+h+21,{0:'Оригинал',1:'Первый сдвиг',5:'Полный пресет',8:'Максимальный сдвиг'}[i],14,'r',muted)
footer(18,'Для серии с шагом +1 укажи 0 в поле «В начале» и 1 в поле «Прибавка». Значения выше 100% сдвигают и увеличивают фрагменты.')
c.showPage()
start('sides','Независимые полосы',1200,1020)
text(32,51,'Две страницы одного разворота',32,'m')
text(1168,49,'Один исходник   /   Разные пресеты',16,'r',muted,True)
for i,(a,b) in enumerate([('p0','Исходный разворот'),('left','«Палимпсест» слева'),('right','«Ночной оттиск» справа'),('both','Оба пресета вместе')]):
 x=32+i%2*578;y=85+(i//2)*452;h=img(a,x,y,558)
 text(x,y+h+25,f'0{i+1}',17,'m',red);text(x+35,y+h+25,b,17,'m')
footer(19,'Над холстом выбери «Левая» или «Правая». В режиме «Элементы» текст и изображения можно переносить через корешок.')
c.showPage()
start('joint','Весь разворот или каждая полоса',1200,820)
text(32,55,'Один пресет, два способа сборки',32,'m')
text(1168,54,'«Красная правка»   /   Смелость 100%',16,'r',muted,True)
for i,(a,b,d) in enumerate([('same','По страницам','У каждой полосы своя композиция.'),('shared','По разворотам','Общий набор проходит через корешок.')]):
 x=32+i*578;h=img(a,x,94,558);text(x,94+h+35,b,22,'m');text(x,94+h+61,d,16,'r',muted)
rule(32,589,1168,589)
text(32,632,'Первая слева',21,'m')
text(32,663,'В разделе «Развороты» задай номер первой левой страницы.',16,'r',muted)
text(32,688,'Например, если ввести 4, до первой пары останутся',16,'r',muted)
text(32,713,'три одиночные страницы.',16,'r',muted)
x=610
for block in [[1],[2],[3],[4,5],[6,7],[8,9]]:
 for k in block:
  c.setStrokeColor(HexColor('#c5c5c1'));c.setFillColor(HexColor('#ffffff' if k<4 else '#ffeeeb'))
  c.rect(x,H-707,47,74,stroke=1,fill=1)
  text(x+8,696,str(k),16,'m',black if k<4 else red)
  x+=47
 x+=16
footer(20,'Для выгрузки отдельными страницами выбери «Экспорт» и «PDF по полосам».')
c.showPage();c.save()
r=PdfReader(out);print(len(r.pages),len(r.outline),len(r.pages[0]['/Annots']),len(r.pages[-1]['/Annots']))
assert len(r.pages)==len(r.outline)==20 and len(r.pages[0]['/Annots'])==19
doc=engine.PdfDocument(out)
for n in [0,1,17,18,19]:
 im=doc[n].render(scale=1.25 if not n else .65).to_pil()
 im.save('build/guide/output%d.jpg'%n,quality=95)

