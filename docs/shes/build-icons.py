"""Rasterize the transparent 1024 master with Inkscape and Pillow."""
import io
import subprocess
import tempfile
from pathlib import Path
from PIL import Image
from xml.etree import ElementTree as ET

icons = Path('icons')
master = (icons/'icon.svg').read_text()
inner = master[master.index('>')+1:master.rindex('</svg>')]
mask = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="#102342"/><circle cx="512" cy="520" r="350" fill="#162e51"/><g transform="translate(194 194) scale(.62)">'+inner+'</g></svg>'
ET.fromstring(mask)
(icons/'maskable.svg').write_text(mask+'\n')

def render(svg):
    with tempfile.TemporaryDirectory() as directory:
        source = Path(directory)/'icon.svg'
        source.write_text(svg)
        png = subprocess.check_output(['inkscape',str(source),'--export-type=png','--export-width=1024','--export-filename=-'])
        return Image.open(io.BytesIO(png)).convert('RGBA')

regular = render(master)
for size in (192,512):
    regular.resize((size,size),Image.Resampling.LANCZOS).save(icons/f'icon-{size}.png',optimize=True)
opaque = render(mask)
for name,size in [('icon-maskable-512.png',512),('apple-touch-icon.png',180)]:
    opaque.resize((size,size),Image.Resampling.LANCZOS).convert('RGB').save(icons/name,optimize=True)
