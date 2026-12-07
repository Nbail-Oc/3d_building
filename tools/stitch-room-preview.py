"""Project six fixed, overlapping room-reference faces onto a 2:1 sphere."""
import math
from pathlib import Path
import sys

import numpy as np
from PIL import Image

room = sys.argv[1]
source = Path('panorama-work') / room
output = Path('public/panoramas')
output.mkdir(parents=True, exist_ok=True)
faces = {
    'north': ((0, 0, -1), (1, 0, 0), (0, 1, 0)),
    'east': ((1, 0, 0), (0, 0, 1), (0, 1, 0)),
    'south': ((0, 0, 1), (-1, 0, 0), (0, 1, 0)),
    'west': ((-1, 0, 0), (0, 0, -1), (0, 1, 0)),
    'up': ((0, 1, 0), (1, 0, 0), (0, 0, 1)),
    'down': ((0, -1, 0), (1, 0, 0), (0, 0, -1)),
}
images = {key: np.asarray(Image.open(source / f'{key}.png').convert('RGB')) for key in faces}
width, height = 4096, 2048
yaw = ((np.arange(width, dtype=np.float32) + .5) / width - .5) * (2 * math.pi)
result = np.empty((height, width, 3), np.uint8)
for start in range(0, height, 96):
    stop = min(height, start + 96)
    pitch = (.5 - (np.arange(start, stop, dtype=np.float32) + .5) / height)[:, None] * math.pi
    x = np.cos(pitch) * np.sin(yaw)
    z = -np.cos(pitch) * np.cos(yaw)
    y = np.broadcast_to(np.sin(pitch), x.shape)
    rays = np.stack((x, y, z), axis=-1)
    dominant = np.max(np.abs(rays), axis=-1)
    for key, (forward, right, upward) in faces.items():
        depth = rays @ forward
        selected = depth >= dominant - 1e-8
        samples = rays[selected]
        image = images[key]
        h, w = image.shape[:2]
        u = ((samples @ right) / depth[selected] * (17 / 18) + 1) * w / 2 - .5
        v = (1 - (samples @ upward) / depth[selected] * (17 / 18)) * h / 2 - .5
        a, b = u.astype(int), v.astype(int)
        du, dv = (u-a)[:, None], (v-b)[:, None]
        result[start:stop][selected] = (
            (image[b,a]*(1-du)+image[b,a+1]*du)*(1-dv)
            + (image[b+1,a]*(1-du)+image[b+1,a+1]*du)*dv
        ).round().astype(np.uint8)
image = Image.fromarray(result)
image.save(output / f'{room}.jpg', quality=93, subsampling=0)
from PIL import ImageOps
ImageOps.fit(Image.fromarray(images['north']), (320, 192)).save(output / f'{room}-preview.webp', quality=87)
