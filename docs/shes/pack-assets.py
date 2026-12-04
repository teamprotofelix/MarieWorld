"""Convert the fixed-camera Blender renders to distributable WebP assets."""
import json
from pathlib import Path
import sys
from PIL import Image, ImageOps, ImageFilter, ImageDraw

source = Path(sys.argv[1])
target = Path('assets/shes')
metadata = {}
for renders in sorted(source.iterdir()):
    assets = target / renders.name
    assets.mkdir(parents=True, exist_ok=True)
    loop = Image.new('RGB',(3072,2304))
    for frame in range(12):
        image = Image.open(renders / f'frame-{frame:02}.png').convert('RGB')
        loop.paste(image,(frame%4*768,frame//4*768))
        if frame == 0:
            image.save(assets/'core-standby.webp',quality=83)
    loop.save(assets/'core-loop.webp',quality=77,method=4)
    room = Image.open(renders/'room.png').convert('RGB')
    room.save(assets/('control-room.webp' if renders.name=='hecc' else 'engine-room.webp'),quality=88)
    room.resize((640,360),Image.Resampling.LANCZOS).save(assets/'thumbnail.webp',quality=83)
    edges = Image.open(renders/'schematic.png').convert('L').resize((1280,720))
    edges = edges.filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.GaussianBlur(.7))
    edges = edges.filter(ImageFilter.FIND_EDGES).crop((2,2,1278,718))
    edges = edges.point(lambda n: max(0,min(255,(n-8)*11))).resize((2554,1434))
    blueprint = Image.new('RGB',(2560,1440),'#0a1b31')
    draw = ImageDraw.Draw(blueprint)
    for x in range(40,2560,40):
        draw.line((x,40,x,1400),fill='#162e48')
    for y in range(40,1440,40):
        draw.line((40,y,2520,y),fill='#162e48')
    draw.rectangle((40,40,2520,1400),outline='#387499',width=3)
    blueprint.paste('#a5e7ff',(3,3,2557,1437),edges)
    blueprint.save(assets/'blueprint.webp',quality=79,method=5)
    for path in sorted(assets.glob('*.webp')):
        with Image.open(path) as image:
            assert image.format == 'WEBP'
            metadata[str(path)] = {'width':image.width,'height':image.height,'bytes':path.stat().st_size,
                'frames':12 if path.stem=='core-loop' else 1,
                'source':'Original Blender 4.3 render', 'method':'Fixed camera orbit sequence' if path.stem=='core-loop' else 'Procedural scene render'}
        if path.stem=='core-loop':
            metadata[str(path)].update(frameWidth=768,frameHeight=768,columns=4)
for path in sorted(Path('assets/sae-01').glob('*.webp')):
    with Image.open(path) as image:
        metadata[str(path)] = {'width':image.width,'height':image.height,'bytes':path.stat().st_size,
            'frames':12 if path.stem=='core-loop' else 1,'source':'Existing SAE-01 assets','method':'Reused in place'}
    if path.stem=='core-loop':
        metadata[str(path)].update(frameWidth=768,frameHeight=768,columns=4)
(target/'manifest.json').write_text(json.dumps(metadata,indent=2)+'\n')
