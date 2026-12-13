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
import json,re
from pypdf import PdfWriter, Transformation
root=Path('build/reader')
data=json.loads((root/'notes.json').read_text())
for n,f in [('r','Regular'),('m','Medium')]:fm.registerFont(TTFont(n,'vendor/Onest-'+f+'.ttf'))
out=str(root/'shell.pdf')
c=Canvas(out,pageCompression=1)
c.setTitle('Сдвиг   /   16 новых пресетов с читаемым текстом');c.setAuthor('Сдвиг')
names=[a['title'] for a in data[:16]]
red='#293cbc';black='#18181a';muted='#626266';bg='#f3f3f1'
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
start('index','Новая серия',1200,1094)
logo(32,31,36);text(80,62,'Сдвиг',39,'m')
text(226,62,'16 новых пресетов',25,'r',black)
text(1168,59,'Выбери разворот, чтобы посмотреть его крупно',15,'r',muted,True)
w=(1200-64-3*17)/4
for i,name in enumerate(names):
 x=32+i%4*(w+17);y=94+(i//4)*232
 h=img('tile'+str(i),x,y,w)
 text(x,y+h+21,str(i+17),15,'m',red);text(x+29,y+h+21,name,15,'m');link(x,y,w,h+29,'item'+str(i))
rule(32,H-70,1168,H-70)
text(32,H-32,'«Красная правка»',18,'m')
text(224,H-32,'Один разворот в двух режимах',15,'r',muted)
text(722,H-32,'18    /    Без защиты',16,'m',red);link(717,H-64,190,55,'item16')
text(951,H-32,'19    /    Читаемый текст',16,'m',red);link(944,H-64,228,55,'item17')
c.showPage()
descriptions=[
 'Круглые вырезки, каталожная сетка и заголовок поверх изображения',
 'Кадры идут вдоль кривой, текст обходит их по краю',
 'Крупная буква задаёт ширину строк по обе стороны корешка',
 'Узкая колонка, лучи и большие незапечатанные поля',
 'Фотокопии и подписи образуют лестницу',
 'Тёплая бумага, рукописные пометки и подчёркивания',
 'Зеркальный набор просвечивает сквозь крупные буквы',
 'Фотография у обреза, заметки на полях и тонкая линия',
 'Строки расходятся вокруг круглого просвета',
 '«Гербарий» и «Полдень» встречаются на корешке',
 '«Послесловие» слева, «Инструкция» справа',
 '«Траектория» и «Кадры» перемешаны фрагментами',
 'Слои кальки смещаются относительно сетки атласа',
 'Через снимок проступает контур из микротекста',
 'Узкий чёрный набор переходит в синюю орбиту',
 'Ступени и заметки на полях дополнены рукописными штрихами',
 'Обычный режим   /   Искажения затрагивают весь набор',
 'Читаемый текст   /   Абзацы набраны поверх композиции'
]
for i,a in enumerate(data):
 name=a['title']
 title=(str(i+17)+'   '+name if i<16 else name+(' без защиты' if i==16 else ' с защитой'))
 start('item'+str(i),title,1200,928)
 text(32,49,str(i+17) if i<16 else '01',27,'m',red)
 text(87,49,name,30,'m')
 text(W-32,47,descriptions[i],17,'r',muted,True,maxw=738)
 if i==16:line='Исходный пресет № 01. Перейди на следующую страницу для сравнения.'
 elif i==17:line='Включи «Читаемый текст» в настройках. Нажми на кегль, чтобы изменить текст и расположение колонок.'
 else:
  pts=' и '.join(f"{q['pt']:.1f}".replace('.',',') for q in a['report'])
  line='Основной текст   /   Onest, '+pts+' пт     ·     Интерлиньяж 124%     ·     Смелость 100%'
 footer(i+2,line)
 c.showPage()
c.save()
shell=PdfReader(out)
images=PdfReader(str(root/'rendered.pdf'))
writer=PdfWriter(clone_from=shell)
for i,pg in enumerate(images.pages):
 writer.pages[i+1].merge_transformed_page(pg,Transformation().translate(32,51),over=True)
target='Sdvig-Reading.pdf'
writer.write(target)
r=PdfReader(target)
def norm(a):return re.sub(r'\s','',a)
for i,p in enumerate(r.pages):
 dest=[r.get_page_number(l.get_object()['/Dest'][0].get_object()) for l in p['/Annots']]
 assert dest==(list(range(1,19)) if not i else [0])
 if i and i!=17:
  body=norm(''.join(''.join(z) for z in data[i-1]['paragraphs']))
  assert body in norm(p.extract_text()),(i,len(body))
print(len(r.pages),'pages,',len(r.outline),'bookmarks, all links + all protected paragraphs verified')
pdf=engine.PdfDocument(target)
for n in [0,5,6,18]:
 pdf[n].render(scale=.95).to_pil().save(str(root/('proof%d.jpg'%n)),quality=94)
