"""Build Sdvig Ribbon Regular/Bold. Requires Python 3.10+ and fontTools.

Adaptation of Mark Simonson's Anonymous Pro, licensed under the
SIL Open Font License 1.1. See vendor/fonts/license.txt.
The 1118-unit cell and original Unicode mappings stay untouched.
"""
import math
import random
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
from fontTools.pens.ttGlyphPen import TTGlyphPen

OUT = Path(__file__).resolve().parents[1] / "vendor" / "fonts"
OFL = (OUT / "license.txt").read_text().split("SIL OPEN FONT LICENSE Version 1.1",1)[1].split("\nSdvig Ribbon (Regular, Bold)",1)[0].rstrip()

def coord(p):
    return complex(*p)

def xy(p):
    return (round(p.real),round(p.imag))

class Outline(BasePen):
    """Walk the original ink edge by arc length, including components."""
    def __init__(self, glyphs, stride):
        super().__init__(glyphs)
        self.stride = stride
        self.paths = []
    def _moveTo(self, p):
        self.segment = [coord(p)]
    def _lineTo(self, p):
        a, b = self.segment[-1],coord(p)
        count = max(1,round(abs(b-a)/self.stride))
        self.segment.extend(a+(b-a)*i/count for i in range(1,count+1))
    def _qCurveToOne(self, p, q):
        a,b,c = self.segment[-1],coord(p),coord(q)
        count = max(1,round((abs(a-b)+abs(b-c))*.87/self.stride))
        for i in range(1,count+1):
            t = i/count
            self.segment.append((1-t)**2*a+2*t*(1-t)*b+t*t*c)
    def _closePath(self):
        self._lineTo(xy(self.segment[0]))
        path = [p for j,p in enumerate(self.segment[:-1]) if abs(p-self.segment[j-1 if j else -2])>=1]
        if len(path)>2:
            self.paths.append(path)
    _endPath = _closePath

def inside(p, paths):
    hits = False
    for path in paths:
        for a,b in zip(path,path[1:]+path[:1]):
            if (a.imag>p.imag)!=(b.imag>p.imag):
                hits ^= (p.real < a.real + (p.imag-a.imag)*(b.real-a.real)/(b.imag-a.imag))
    return hits

def strike(source, name, bold):
    glyph = TTGlyphPen(None)
    rng = random.Random('Ribbon-'+name)
    paths = Outline(source, 48 if bold else 51)
    source[name].draw(paths)
    # Typebars sit a little high or low in their basket. Keep stamps for
    # rules and line-drawing characters aligned across adjacent cells.
    pressure = (25 if bold else 20) + rng.uniform(-6,8)
    tilt = rng.uniform(-.017,.017)
    drop = rng.uniform(-33,33)
    shift = rng.uniform(-15,15)+72
    turn = complex(math.cos(tilt),math.sin(tilt))
    def strike_point(z):
        z = complex(475+(z.real-475)*.953,z.imag*1.046)
        return (z-(475+465j))*turn+(475+465j)+complex(shift,drop)
    strikes = []
    for path in paths.paths:
        points = []
        for j,c in enumerate(path):
            u,v = c-path[j-1],path[(j+1)%len(path)]-c
            if not abs(u*v):
                continue
            normal = 1j*(u/abs(u)+v/abs(v))
            normal /= max(1,abs(normal))
            burn = pressure + rng.uniform(-15,18)
            if rng.random()<.06:
                burn -= rng.uniform(18,40)
            points.append(strike_point(c + normal*burn))
        if len(points)<3:
            continue
        strikes.append(points)
        glyph.moveTo(xy(points[0]))
        for c in points[1:]:
            glyph.lineTo(xy(c))
        glyph.closePath()
    # A few uninked fibres stay in the middle of wider strokes. Small closed
    # contours preserve the actual letter, no separate speckle layer or copy.
    holes = []
    for points in strikes:
        for _ in range(len(points)//20):
            i = rng.randrange(len(points))
            u = points[(i+1)%len(points)]-points[i-1]
            if not abs(u):
                continue
            c = points[i] - 1j*u/abs(u)*rng.uniform(42,107 if bold else 84)
            if any(abs(c-p)<50 for p in holes):
                continue
            radius = rng.uniform(10,26)
            contour = [c + radius*rng.uniform(.7,1.23)*p for p in (1,.84j,-1.4,-1j)]
            if not all(inside(p,strikes) for p in contour):
                continue
            holes.append(c)
            glyph.moveTo(xy(contour[0]))
            for p in contour[1:]:
                glyph.lineTo(xy(p))
            glyph.closePath()
    return glyph.glyph()

def generate(weight):
    base = OUT/f'AnonymousPro-{weight}.ttf'
    font = TTFont(base,recalcTimestamp=False)
    glyphs = font.getGlyphSet()
    # Build everything before overwriting any base glyph used by accents.
    keep = {name for cp,name in font.getBestCmap().items() if 0x2500<=cp<=0x259f}
    changed = {name:strike(glyphs,name,weight==700) for name in font.getGlyphOrder() if name not in keep}
    for key,glyph in changed.items():
        font['glyf'][key] = glyph
        glyph.recalcBounds(font['glyf'])
        font['hmtx'][key] = (1118,getattr(glyph,'xMin',0))
    for tag in ['EBDT','EBLC','EBSC','LTSH','VDMX','hdmx','cvt ','fpgm','prep']:
        if tag in font: del font[tag]
    for name in keep: font['glyf'][name].removeHinting()
    font['head'].flags &= ~0x1c
    font['head'].fontRevision = 1.0
    font['head'].created = font['head'].modified = 3869424000
    os = font['OS/2']
    os.usWeightClass = weight
    os.sxHeight,os.sCapHeight = 975,1364
    os.achVendID = 'SDVG'
    os.usWinAscent = max(os.usWinAscent,max(getattr(g,'yMax',0) for g in changed.values()))
    os.usWinDescent = max(os.usWinDescent,-min(getattr(g,'yMin',0) for g in changed.values()))
    family = 'Sdvig Ribbon'
    style = 'Regular' if weight==400 else 'Bold'
    ps = 'SdvigRibbon-'+style
    copyright = ('Copyright (c) Mark Simonson 2009-2010. All rights reserved.\n'
        'Copyright (c) 2009, Mark Simonson (http://www.ms-studio.com, mark@marksimonson.com), with Reserved Font Name Anonymous Pro.\n'
        'Modifications copyright 2026 The Sdvig Ribbon Project Authors.')
    names = {0:copyright,1:family,2:style,3:'1.000;SDVG;'+ps,4:family+' '+style,
        5:'Version 1.000',6:ps,9:'The Sdvig Ribbon Project Authors, based on outlines by Mark Simonson',
        13:'SIL OPEN FONT LICENSE Version 1.1'+OFL,14:'https://openfontlicense.org/',
        16:family,17:style,18:family+' '+style}
    font['name'].names.clear()
    for nid,text in names.items():
        font['name'].setName(text,nid,3,1,0x409)
        font['name'].setName(text,nid,1,0,0)
    target = OUT / f'SdvigRibbon-{weight}.ttf'
    font.save(target)
    loaded = TTFont(target)
    assert loaded.getBestCmap()==TTFont(base).getBestCmap()
    assert all(width==1118 for width,bearing in loaded['hmtx'].metrics.values())
    print(target.name,target.stat().st_size)

if __name__=='__main__':
    for weight in (400,700):
        generate(weight)
