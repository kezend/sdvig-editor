from pathlib import Path
from base64 import b64encode
import re,json
root=Path(__file__).resolve().parent
src=root/'src'
ven=root/'vendor'
def b64(p):
 return b64encode((ven/p).read_bytes()).decode('ascii')
def js(code):
 return re.sub(r'</script',r'<\\/script',code,flags=re.I)
studio11=['workspace11','copy11','reader11','bulk11','inspector11','mount11','desk11','errors11']
fonts=json.loads((ven/'fonts/list.json').read_text())
data={
 'FONTLIST':json.dumps(fonts,ensure_ascii=False),'FACES':'\n'.join('@font-face{font-family:Sv'+f['id'].replace('-','')+';src:url(data:font/ttf;base64,'+b64('fonts/'+f['file'])+');font-weight:'+str(f['weight'])+'}' for f in fonts),
 'REG':b64('Onest-Regular.ttf'),'MED':b64('Onest-Medium.ttf'),'CSS':(src/'style.css').read_text()+''.join((src/f).read_text() for f in ['series.css','gaps.css','font-scope.css','batch-edit.css','branch-ui.css','block-ui.css','variant-ui.css','live-ui.css','layer-list.css','output-ui.css','tools84.css','stack-ui.css','press.css','locks.css','versions.css','timeline.css','collate.css','jacket.css','print-profile.css','publication.css','insert-pages.css','photo-focus.css','smart.css','evolution.css','tree.css','direction.css','stock.css','idml.css','protype.css']+[f+'.css' for f in studio11 if f!='copy11']+['mix12.css','workspace20.css','page-filters.css']),
 'PDFJS':js((ven/'pdf_engine.js').read_text()),'PDFLIB':js((ven/'pdf-lib.js').read_text()),'ZIP':js((ven/'zip.js').read_text()),'DEMO':b64('Montage.pdf'),
 'TYPE':js(';\n'.join((src/(f+'.js')).read_text() for f in ['fonts','custom-fonts','type','editorial','collage','specimen'])),
 'EFFECTS':js((src/'effects.js').read_text()),
 'APP':js(';\n'.join((src/(f+'.js')).read_text() for f in ['render','plates','imprint','archive','botany','nocturne','tracing','flow-source','glue','reading','text-roll','read-layout','photo-montage','photo-focus','page-filters','fault-filters','contrary','knockout','impact','broadsheet','branches','score-art','lab-art','cine-art','space-art','collection','progress','fault-stage','cartography','ink','retouch','warp','rhythms','paragraph','block-detect','block-ink','block-paper','block-compose','flow-frames','page-sequence','form-geometry','book-layout','variants','mix-frames','preset-flow','typewriter','folios','map','fault-type','ornaments','fault-pen','fault-composition','fault-roll','fault-movement','fault-finale','color-swap','graphic-filter','mix12','preset-stack','live-scene','locks','timeline','axis','smart','evolution','tree','direction','stock','idml','protype','publication','collate','vector','print-profile','jacket','press-original','preflight','press','press-proof','export','objects','trace','pdf-compact','guide-restore','art11','personal','leading','title-lines','text-move','edge-fit','layer-order','plate-color','line-tools','row-groups','app','elements','gaps','book','series','read-ui','font-import-ui','font-ui','batch-edit','branch-ui','para-ui','block-ui','variant-ui','live-ui','layer-list','ink-ui','output-ui','stack-ui','press-ui','locks-ui','versions','timeline-ui','collate-ui','jacket-ui','publication-ui','insert-pages','photo-focus-ui','smart-ui','evolution-ui','tree-ui','direction-ui','stock-ui','idml-ui','protype-ui','text-styles','text-move-ui','layer-order-ui']+[f for f in studio11]+['mix-ui12','personal-ui','workspace20','page-filters-ui'])),
 'LICENSES':((ven/'LICENSES.txt').read_text()+'\n'+(ven/'fonts/license.txt').read_text()).replace('-->','-- >')
}
source=(src/'index.html').read_text()
html=re.sub(r'\{\{([A-Z]+)\}\}',lambda m:data[m[1]],source)
out=root/'Sdvig.html'
out.write_text(html)
print(out,len(html))


# Serve the very same standalone editor from the GitHub Pages root.
(root / 'index.html').write_bytes(out.read_bytes())
