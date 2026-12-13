#!/usr/bin/env python3
"""Bind the eight exported spreads at their actual size, with a clickable index and type specimen."""
import argparse
import io
import json
from pathlib import Path
import re

from reportlab import rl_config
rl_config.useA85 = 0
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
from pypdf import PdfReader, PdfWriter, Transformation

project=Path(__file__).resolve().parents[1]
cli=argparse.ArgumentParser()
cli.add_argument('--input',type=Path,default=project/'build/typeproof')
cli.add_argument('--output',type=Path,default=project/'Sdvig-Type.pdf')
cli.add_argument('--proofs',type=Path,help='Optional directory for proof renders')
args=cli.parse_args()
src=args.input
items=json.loads((src/'notes.json').read_text())
art=PdfReader(src/'rendered.pdf')
assert len(items)==len(art.pages)==8, 'Expected eight spreads'
for pg in art.pages:
    assert abs(pg.mediabox.width-1136)<.01 and abs(pg.mediabox.height-804)<.01
vendor=project/'vendor'
ff=vendor/'fonts'
faces=json.loads((ff/'list.json').read_text())
registry={r['id']:r for r in faces}
for f in faces: fm.registerFont(TTFont(f['id'],str(ff/f['file'])))
for w,style in [(400,'Regular'),(500,'Medium')]:
    name=f'Onest-{w}'
    registry[name]={'family':'Onest','weight':w}
    fm.registerFont(TTFont(name,str(vendor/f'Onest-{style}.ttf')))
aliases={'Onest-R':'Onest-400','Onest-M':'Onest-500'}
W,H=1200,920
LEFT,RIGHT=32,W-32
INK='#151515'
BLUE='#273dca'
MUTED='#66666a'
HAIR='#c9cac9'
PAPER='#f5f5f3'
REG='Onest-400'
MED='Onest-500'
BOLD='Onest-600'
shell=io.BytesIO()
c=Canvas(shell,pagesize=(W,H),pageCompression=1,invariant=True)
c.setTitle('Сдвиг  /  Типографика')
c.setAuthor('Сдвиг')
c.setSubject('Пресеты 33–40 и образцы 13 кириллических гарнитур')

def measure(text,font,size,tracking=0):
    return fm.stringWidth(text,font,size)+max(0,len(text)-1)*size*tracking

def draw(x,y,text,size=16,font=REG,color=INK,align='left',tracking=0,limit=None):
    text=str(text)
    width=measure(text,font,size,tracking)
    if limit and width>limit:
        size*=limit/width
        width=limit
    if align=='right': x-=width
    if align=='center': x-=width*.5
    assert -.1<=x and x+width<=W+.1,(x,text,width)
    c.setFont(font,size)
    c.setFillColor(HexColor(color))
    c.drawString(x,H-y,text,charSpace=tracking*size)
    return width

def hair(x,y,end,color=HAIR):
    c.setStrokeColor(HexColor(color)); c.setLineWidth(.65)
    c.line(x,H-y,end,H-y)

def jump(x,y,w,h,target):
    c.linkAbsolute('',target,Rect=(x,H-y-h,x+w,H-y),thickness=0)

def arrow(x,y,size=14,back=False):
    c.saveState()
    c.translate(x,H-y)
    if back: c.rotate(180)
    c.scale(size/15,size/15)
    c.setLineWidth(1.5);c.setStrokeColor(HexColor(BLUE))
    c.line(-7,0,7,0);c.line(.8,6,7,0);c.line(.8,-6,7,0)
    c.restoreState()

def brand():
    x,y,z=LEFT,24,24
    c.setFillColor(HexColor(BLUE))
    for j,(a,b) in enumerate([(10,30),(7,27),(3,24),(0,21),(9,23)]):
        c.rect(x+a*z/30,H-y-(j*6+4.8)*z/30,(b-a)*z/30,4.8*z/30,fill=1,stroke=0)
    draw(x+33,44,'Сдвиг',25,BOLD,tracking=-.045)

def back():
    arrow(RIGHT-124,36,16,True)
    draw(RIGHT,42,'Все пресеты',17,MED,BLUE,'right',-.018)
    jump(RIGHT-151,11,151,49,'index')

def begin(key,title):
    c.bookmarkPage(key); c.addOutlineEntry(title,key,level=0,closed=False)
    c.setFillColor(HexColor(PAPER)); c.rect(0,0,W,H,fill=1,stroke=0)

def font_title(v):
    if isinstance(v,dict): v=v.get('id') or v.get('family')
    if not isinstance(v,str): return ''
    v=aliases.get(v,v)
    return registry[v]['family'] if v in registry else re.sub(r'[-_](?:[1-9]00|R|M|B)$','',v)

def details(item):
    labels=[]
    for report in item.get('report') or []:
        if not report or not report.get('pt'): continue
        face=font_title(report.get('font') or report.get('family') or item.get('font'))
        pt=('%0.1f'%report['pt']).replace('.',',').removesuffix(',0')
        labels.append((face+'  ' if face else '')+pt+' пт')
    return '      /      '.join(labels)

families=[
    ('Golos',400,800),('Manrope',400,800),('Montserrat',400,900),
    ('Geologica',400,900),('JetBrainsMono',400,800),('AnonymousPro',400,700),
    ('Literata',400,600),('Forum',400,400),('Alice',400,400),
    ('Unbounded',400,800),('PoiretOne',400,400),('YsabeauSC',800,800)
]
nums=[str(it['idx']+1).zfill(2) for it in items]
begin('index','Все пресеты')
brand()
draw(RIGHT,42,'Шрифтовые пары',17,MED,BLUE,'right',-.017)
jump(RIGHT-178,12,178,45,'pairs')
hair(LEFT,66,RIGHT)
draw(LEFT-3,161,'Типографика',93,MED,tracking=-.056)
draw(RIGHT,161,nums[0]+'–'+nums[-1],93,'Onest-300',BLUE,'right',-.062)
gap=18
tw=(RIGHT-LEFT-3*gap)/4
th=tw*804/1136
for n,it in enumerate(items):
    x=LEFT+(n%4)*(tw+gap)
    y=202+(n//4)*258
    c.drawImage(str(src/f'tile{n}.jpg'),x,H-y-th,tw,th)
    c.setLineWidth(.55);c.setStrokeColor(HexColor('#d9d9d6'))
    c.rect(x,H-y-th,tw,th,stroke=1,fill=0)
    draw(x,y+th+26,nums[n],18,MED,BLUE,tracking=-.02)
    draw(x+34,y+th+26,it['title'],18,MED,tracking=-.023,limit=tw-36)
    jump(x,y,tw,th+36,f'art{n}')
hair(LEFT,721,RIGHT)
draw(LEFT,785,'Шрифты',40,MED,tracking=-.043)
draw(LEFT,821,'13 гарнитур',18,REG,MUTED,tracking=-.02)
arrow(LEFT+131,815,19)
# Each glyph pair is set in the corresponding face on the last page.
preview=['Onest-400']+[f'{name}-{w}' for name,w,_ in families]
step=(RIGHT-247)/len(preview)
for j,fo in enumerate(preview):
    x=247+(j+.5)*step
    draw(x,816,'Аа',41,fo,BLUE,'center',-.037,step-5)
    draw(x,857,f'{j+1:02}',13,MED,MUTED,'center')
jump(LEFT,731,RIGHT-LEFT,158,'type')
c.showPage()

for n,it in enumerate(items):
    begin(f'art{n}',nums[n]+'   '+it['title'])
    draw(LEFT,44,nums[n],26,MED,BLUE,tracking=-.04)
    draw(LEFT+53,44,it['title'],27,MED,tracking=-.035,limit=870)
    back()
    c.setStrokeColor(HexColor('#d6d6d2')); c.setLineWidth(.6)
    c.rect(LEFT-.45,H-66-804-.45,1136.9,804.9,fill=0,stroke=1)
    info=details(it)
    if info:
        draw(LEFT,H-20,'Основной текст',14.5,REG,MUTED,tracking=-.018)
        draw(LEFT+135,H-20,info,14.5,MED,tracking=-.012,limit=680)
    draw(RIGHT-27,H-20,'Шрифты',15,MED,BLUE,'right',-.018)
    arrow(RIGHT-7,H-25,15)
    jump(RIGHT-117,H-44,117,42,'type')
    c.showPage()

begin('type','Шрифты')
brand()
draw(RIGHT-215,42,'Шрифтовые пары',17,MED,BLUE,'right',-.02)
jump(RIGHT-380,10,177,51,'pairs')
back()
hair(LEFT,66,RIGHT)
draw(LEFT-3,154,'Кириллица',85,MED,tracking=-.056)
draw(RIGHT,154,'13 гарнитур',64,'Onest-300',BLUE,'right',-.05)
hair(LEFT,196,RIGHT)
draw(LEFT,224,'01',16,MED,BLUE)
draw(LEFT+32,224,'Onest',17,MED,tracking=-.02)
draw(RIGHT,224,'9 начертаний',15,REG,MUTED,'right')
step=(RIGHT-LEFT)/9
for i in range(9):
    weight=(i+1)*100
    x=LEFT+(i+.5)*step
    draw(x,290,'Сдвиг',37,f'Onest-{weight}',INK,'center',-.037,step-8)
    draw(x,323,str(weight),15,MED,MUTED,'center')
gap=25
cw=(RIGHT-LEFT-2*gap)/3
for n,(name,a,b) in enumerate(families):
    x=LEFT+(n%3)*(cw+gap)
    y=368+133*(n//3)
    hair(x,y,x+cw)
    light,heavy=f'{name}-{a}',f'{name}-{b}'
    draw(x,y+27,f'{n+2:02}',15,MED,BLUE)
    draw(x+32,y+27,registry[light]['family'],16,MED,tracking=-.018,limit=cw-143)
    draw(x+cw,y+27,str(a) if a==b else f'{a}   /   {b}',14,REG,MUTED,'right')
    # Keep columns aligned and use both real weights in each specimen.
    size=42
    phrase=[('Форма и',light),('ритм',heavy)]
    space=fm.stringWidth(' ',light,size)
    advance=sum(measure(s,f,size) for s,f in phrase)+space
    size*=min(1,(cw-5)/advance)
    pos=x
    for word,face in phrase:
        pos+=draw(pos,y+94,word,size,face)+fm.stringWidth(' ',face,size)
c.showPage()

begin('pairs','Шрифтовые пары')
brand()
back()
hair(LEFT,66,RIGHT)
draw(LEFT-3,152,'Шрифтовые пары',77,MED,tracking=-.057)
draw(RIGHT,151,'01–06',75,'Onest-300',BLUE,'right',-.056)
draw(LEFT,194,'35    Вираж',19,MED,BLUE,tracking=-.026)
draw(RIGHT,194,'Заголовок  /  Основной текст',17,MED,MUTED,'right',-.023)
width=(RIGHT-LEFT-36)/3
height=width*804/1136
for n,info in enumerate(json.loads((src/'pairs.json').read_text())):
    x=LEFT+(n%3)*(width+18)
    y=220+(n//3)*340
    c.drawImage(str(src/f'pair{n}.jpg'),x,H-y-height,width,height)
    draw(x,y+height+27,f'{n+1:02}',16,MED,BLUE,tracking=-.015)
    draw(x+35,y+height+27,f"{info['headFamily']} {info['headWeight']}",17,MED,tracking=-.022)
    draw(x+35,y+height+49,f"{info['bodyFamily']} {info['bodyWeight']}",15,REG,MUTED,tracking=-.018)
    jump(x,y,width,height+51,'art2')
c.showPage()
c.save()
shell.seek(0)
frame=PdfReader(shell)
writer=PdfWriter(clone_from=frame)
for n,page in enumerate(art.pages):
    writer.pages[n+1].merge_transformed_page(page,Transformation().translate(LEFT,H-66-804),over=True)
writer.write(args.output)
check=PdfReader(args.output)
assert len(check.pages)==11 and len(check.outline)==11
def cleaned(s): return re.sub(r'\s+','',s)
for n,p in enumerate(check.pages):
    expected=[10,*range(1,10)] if n==0 else ([10,0] if n==9 else [0]+[3]*6 if n==10 else [0,9])
    targets=[check.get_page_number(link.get_object()['/Dest'][0].get_object()) for link in p['/Annots']]
    assert expected==targets,(n,targets)
    if 1<=n<=8:
        assert cleaned(art.pages[n-1].extract_text()) in cleaned(p.extract_text()),n
print(args.output, '· 11 pages · 11 bookmarks · 35 links · all source text preserved')
if args.proofs:
    import pypdfium2 as engine
    from PIL import ImageChops
    args.proofs.mkdir(parents=True,exist_ok=True)
    rendered=engine.PdfDocument(str(args.output))
    original=engine.PdfDocument(str(src/'rendered.pdf'))
    for n,pg in enumerate(rendered):
        im=pg.render(scale=1).to_pil().convert('RGB')
        if n in (0,1,9,10): im.save(args.proofs/f'proof{n}.jpg',quality=95)
        if n in range(1,9):
            before=original[n-1].render(scale=1).to_pil().convert('RGB')
            diff=ImageChops.difference(before,im.crop((LEFT,66,RIGHT,870)))
            # Allow only differences due to floating-point rasterization or
            # antialiasing when the translated reference page is painted.
            err=sum(i*v for i,v in enumerate(diff.convert('L').histogram()))/(1136*804)
            assert err<1.0,(n,err)
    print('Pixel comparison passed for all eight 1:1 spreads.')
