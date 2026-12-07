"""Build the matched-eye-height approval sheet from captured PNGs."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
root=Path('quality-review')
width,height=440,332
modes=[('iDaylight','Directional daylight'),('iDay','Soft daylight'),('iEvening','Evening')]
image=Image.new('RGB',(3*width,42+len(modes)*height),'#f4f1eb')
draw=ImageDraw.Draw(image)
title=ImageFont.load_default(size=19)
small=ImageFont.load_default(size=15)
for i,label in enumerate(('Blender target','Browser before','Browser after')):
    draw.text((i*width+9,10),label,font=title,fill='#243129')
for j,(mode,label) in enumerate(modes):
    target=Path('../floor-shell/renders')/f'final-eye-bedroom-primary-{mode}.png'
    for i,p in enumerate((target,root/f'before-{mode}.png',root/f'after-{mode}.png')):
        with Image.open(p) as panel:
            panel.thumbnail((width-12,height-34))
            image.paste(panel,(i*width+6,42+j*height))
    draw.text((9,42+j*height+height-24),label,fill='#29342e',font=small)
image.save(root/'comparison.jpg',quality=93,optimize=True)
