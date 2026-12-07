"""Encode the linear HDR bake as small WebP atlases with reversible square-root scaling."""
from pathlib import Path
import argparse
import json
import numpy as np
import OpenEXR
from PIL import Image, ImageFilter
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--raw',type=Path,default=Path('quality-review/raw-bakes'))
parser.add_argument('--output',type=Path,default=Path('public/quality-review'))
parser.add_argument('--spec',type=Path,default=Path('quality-review/bake-spec.json'))
parser.add_argument('--environment',default='overcast-1k.hdr')
args=parser.parse_args()
out=args.output
spec=json.loads(args.spec.read_text())
maps={}
manifest=out/'manifest.json'
previous=json.loads(manifest.read_text()) if manifest.is_file() else {}
for file in sorted(args.raw.glob('*.exr')):
    channels=OpenEXR.File(str(file)).channels()
    color=channels.get('RGB') or channels.get('RGBA')
    raw=np.asarray(color.pixels[:,:,:3],dtype=np.float32)
    scale=float(max(1.,np.ceil(np.quantile(raw,.9999))))
    encoded=np.round(255*np.sqrt(np.clip(raw/scale,0,1))).astype(np.uint8)
    path=out/(file.stem+'.webp')
    image=Image.fromarray(encoded).filter(ImageFilter.GaussianBlur(2.2))
    image.save(path,lossless=True,method=6)
    maps[file.stem]={'file':path.name,'linear_range':scale,'bytes':path.stat().st_size}
    grade=previous.get('profiles',{}).get(file.stem,{}).get('grade')
    if grade:
        maps[file.stem]['grade']=grade
    print(path.name,raw.max(),scale,path.stat().st_size)
manifest.write_text(json.dumps({'room':spec['room'],'environment':args.environment,'profiles':maps},indent=2)+'\n')

