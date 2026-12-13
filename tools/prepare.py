from pathlib import Path
import os
import subprocess
from pypdf import PdfReader, PdfWriter
base=Path(__file__).resolve().parents[1]
D=base/'node_modules'
V=base/'vendor'
if not os.environ.get('MONTAGE_DIR'):
    raise SystemExit('MONTAGE_DIR must point to Montage.pdf and the Document fonts directory.')
montage=Path(os.environ['MONTAGE_DIR'])
F=montage/'Document fonts'
subprocess.run([D/'.bin/esbuild',D/'pdf-lib/es/index.js','--bundle','--global-name=PDFLib','--platform=browser','--minify',f'--outfile={V}/pdf-lib.js'],check=True)
(V/'zip.js').write_bytes((D/'fflate/umd/index.js').read_bytes())
for f in F.glob('Onest*.ttf'):(V/f.name).write_bytes(f.read_bytes())
def license_file(dir):
 return next(dir.glob('LICENSE*')).read_text()
(V/'LICENSES.txt').write_text('\n\n'.join([a+'\n'+license_file(D/a) for a in ['pdf-lib','pako','tslib','@pdf-lib/upng','@pdf-lib/standard-fonts']]+['fflate\n'+license_file(D/'fflate'),'Onest\n'+(F/'OFL.txt').read_text()]))
r=PdfReader(montage/'Montage.pdf')
w=PdfWriter()
for n in [57,30,26,53,56,39,20,5]:w.add_page(r.pages[n])
w.compress_identical_objects()
w.write(V/'Montage.pdf')
