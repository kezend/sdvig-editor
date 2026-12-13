#!/usr/bin/env python3
"""Produce one inlineable offline PDF engine. No browser requests or npm installs."""
import base64
import json
import os
from pathlib import Path

root = Path(__file__).resolve().parents[1]
src = Path(os.environ.get('PDFJS_DIST', root / 'node_modules/pdfjs-dist'))
if not (src / 'legacy/build/pdf.min.mjs').is_file():
    raise SystemExit('Set PDFJS_DIST to the pdfjs-dist 5.6.205 package directory.')
version = json.loads((src / 'package.json').read_text())['version']
if version != '5.6.205':
    raise SystemExit('Expected pdfjs-dist 5.6.205, found ' + version)

def encoded(path):
    return base64.b64encode(path.read_bytes()).decode('ascii')

files = [src / 'legacy/build/pdf.min.mjs', src / 'legacy/build/pdf.worker.min.mjs']
for pattern in ['standard_fonts/*.ttf', 'standard_fonts/*.pfb', 'cmaps/*.bcmap', 'wasm/openjpeg.wasm', 'wasm/jbig2.wasm']:
    found = sorted(src.glob(pattern))
    if not found:
        raise SystemExit('Missing pdfjs resource: ' + pattern)
    files += found
notices = [src / 'LICENSE']
for subdir in ['cmaps', 'standard_fonts', 'wasm']:
    notices += sorted((src / subdir).glob('LICENSE*'))
header = ['PDF.js ' + version + ' © Mozilla Foundation. Bundled without modification.']
header += [str(p.relative_to(src)) + '\n' + p.read_text() for p in notices]
wrapper = '/*\n' + '\n\n'.join(header).replace('*/', '* /') + '\n*/\n'
payload = json.dumps({p.name: encoded(p) for p in files}, separators=(',', ':'))
out = wrapper + ';(() => {\nconst pdfAssets = ' + payload + ';\n' + (root / 'src/pdf.js').read_text() + '\n})();\n'
assert '</script' not in out.lower()
path = root / 'vendor/pdf_engine.js'
path.parent.mkdir(exist_ok=True)
path.write_text(out)
print('Built', path, path.stat().st_size, 'bytes,', len(files), 'embedded resources')
