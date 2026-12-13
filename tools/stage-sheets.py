from pathlib import Path
import json
import pypdfium2 as pdfium
from pypdf import PdfReader
from reportlab import rl_config
rl_config.useA85=0
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
for name,f in [('R','Onest-Regular'),('M','Onest-Medium'),('B','fonts/Onest-600'),('H','fonts/Onest-700')]:
    pdfmetrics.registerFont(TTFont(name,'vendor/'+f+'.ttf'))
root=Path('build/stages')
items=json.loads((root/'list.json').read_text())
assert len(items)==43
out='Sdvig-Stages.pdf'
W,H=1320,830
pdf=Canvas(out,pagesize=(W,H),pageCompression=1)
pdf.setTitle('Сдвиг 5.0 · Этапы перестройки')
pdf.setAuthor('Сдвиг')
ink='#1c1c21'
accent='#6046ee'
sub='#62626b'
def color(c):
    pdf.setFillColor(HexColor(c))
def label(x,y,text,sz=16,weight='R',c=ink,align='left'):
    color(c)
    pdf.setFont(weight,sz)
    fn={'left':pdf.drawString,'center':pdf.drawCentredString,'right':pdf.drawRightString}[align]
    fn(x,H-y,text)
def line(x,y,right):
    pdf.setStrokeColor(HexColor('#d6d6dc'))
    pdf.setLineWidth(.85)
    pdf.line(x,H-y,right,H-y)
def link(dest,x,y,w,h):
    pdf.linkRect('',dest,(x,H-y-h,x+w,H-y),relative=0,thickness=0)
def head(n,title,subtitle):
    tag='p'+str(n)
    pdf.bookmarkPage(tag)
    pdf.addOutlineEntry(str(n).zfill(2)+'    '+title,tag,level=0)
    color('#f1f1f4')
    pdf.rect(0,0,W,H,fill=1,stroke=0)
    label(36,51,title,40,'B')
    label(38,80,subtitle,16,'R',sub)
    color(accent)
    for j,x in enumerate([10,7,3,0,9]):
        pdf.rect(1010+x,H-30-6*j,21 if j<4 else 14,4.5 if j<4 else 4,stroke=0,fill=1)
    label(1051,50,'Сдвиг',27,'B')
    label(1140,50,'5.0',15,'M',sub)
    label(W-38,49,f'{n:02d}  /  43',17,'M',sub,'right')
    if n!=2:
        label(W-38,80,'К указателю пресетов',16,'M',accent,'right')
        link('p2',W-238,54,207,36)
    line(37,99,W-37)
def thumb(item,x,y,w,h):
    p,f=item
    pdf.drawImage(f,x,H-y-h,w,h,preserveAspectRatio=True,anchor='c')
    text=str(p).replace('.',',')+'%'
    label(x+w/2,y+h+24,text,17,'M',accent if p in (20.3,100) else ink,'center')
head(1,'Разлом','Страница 1     /     Смелость от 0 до 200%')
for k,desc in enumerate(['Оригинал 50%    +    Разлом 50%','Разлом 100%']):
    top=130+354*k
    label(37,top,desc,18,'M')
    label(W-38,top,'Настройки со скриншота' if not k else 'Полная сила референса',15,'R',sub,'right')
    w=(W-74-5*16)/6
    for j,item in enumerate(items[k]['files']):
        thumb(item,37+(w+16)*j,top+13,w,1.4*w)
pdf.showPage()
head(2,'Указатель','Выбери название, чтобы перейти к этапам. На каждом листе указана доля референсов в микшере.')
entries=[('Разлом · обложка',1)]+[(q['title'],n) for n,q in enumerate(items[2:],3)]
for j,(title,n) in enumerate(entries):
    col,row=divmod(j,14)
    x,y=37+423*col,124+48*row
    label(x,y+22,f'{n:02d}',16,'M',accent)
    label(x+45,y+22,title,20,'M')
    line(x,y+38,x+395)
    link('p'+str(n),x,y-4,396,42)
pdf.showPage()
for n,q in enumerate(items[2:],3):
    head(n,q['title'],q['subtitle'])
    w=(W-74-2*18)/3
    for i,item in enumerate(q['files']):
        x=37+(w+18)*(i%3)
        y=122+344*(i//3)
        thumb(item,x,y,w,.7*w)
    pdf.showPage()
pdf.save()
check=PdfReader(out)
assert len(check.pages)==43
assert len(check.outline)==43
assert len(check.pages[1]['/Annots'])==42
assert all('Сдвиг' in p.extract_text() for p in check.pages)
doc=pdfium.PdfDocument(out)
for i in range(len(doc)):
    page=doc[i]
    img=page.render(scale=1.65 if i==0 else .68 if i in (1,2,4,31,37) else .26).to_pil()
    img.save('build/stages/proof%02d.png'%i)
    if i==0:img.save('Sdvig-Stages.jpg',quality=94)
    page.close()
doc.close()
print('verified',len(check.pages),Path(out).stat().st_size)

