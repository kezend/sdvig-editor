"""Build the annotated PDF using the same renderer as the standalone app."""
from pathlib import Path
from pypdf import PdfReader
import runpy
import subprocess
import os
os.chdir(Path(__file__).resolve().parents[1])
dest = Path('build/guide')
dest.mkdir(parents=True, exist_ok=True)
for command in ['tools/proofs.cjs','tools/guide.cjs']:
    subprocess.run(['node',command],check=True)
for i, page in enumerate(PdfReader('build/proof.pdf').pages):
    (dest / f'detail{i}.jpg').write_bytes(page.images[0].data)
runpy.run_path('tools/atlas.py',run_name='__main__')

