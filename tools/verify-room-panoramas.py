"""Validate the full room inventory and publish the viewer's photo index."""

import argparse
import json
from pathlib import Path
from statistics import mean

from PIL import Image, ImageOps


def mean_rgb_gap(left, right):
    return mean(abs(a - b) for p, q in zip(left, right, strict=True) for a, b in zip(p, q, strict=True))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--partial', action='store_true')
    args = parser.parse_args()
    work = Path('panorama-work')
    destination = Path('public/panoramas')
    rooms = json.loads((work / 'rooms.json').read_text(encoding='utf-8'))
    output = destination / 'manifest.json'
    previous = json.loads(output.read_text(encoding='utf-8'))['rooms'] if output.exists() else {}
    manifest, report = {}, {}
    for item in rooms:
        room = item['id']
        image_path = destination / f'{room}.jpg'
        references = [work / room / f'{direction}.png' for direction in ('north', 'east', 'south', 'west')]
        if any(not path.is_file() for path in references):
            raise ValueError(f'{room}: missing a cardinal reference')
        if previous.get(room, {}).get('file') not in (None, image_path.name):
            manifest[room] = previous[room]
            continue
        if not image_path.exists() and args.partial:
            continue
        with Image.open(image_path) as image:
            if image.size != (4096, 2048):
                raise ValueError(f'{room}: expected a 4096 × 2048 panorama, got {image.size}')
            left = list(image.crop((0, 0, 1, image.height)).getdata())
            right = list(image.crop((image.width - 1, 0, image.width, image.height)).getdata())
            seam = mean_rgb_gap(left, right)
            if seam > 15:
                raise ValueError(f'{room}: visible wrap discontinuity, mean RGB error {seam:.1f}')
            if max(channel[1] for channel in image.getextrema()) < 60:
                raise ValueError(f'{room}: image is effectively black')
            thumbnail = destination / f'{room}-preview.webp'
            if not thumbnail.exists():
                crop = image.crop((int(image.width*.37), int(image.height*.27), int(image.width*.63), int(image.height*.69)))
                ImageOps.fit(crop, (320, 192)).save(thumbnail, quality=88)
        manifest[room] = {'file': image_path.name, 'origin': item['origin'], 'name': item['name']}
        if thumbnail.exists():
            manifest[room]['preview'] = thumbnail.name
        report[room] = {'edge_mean_rgb_error': round(seam, 3), 'references': len(references)}
    temp = output.with_suffix('.tmp')
    temp.write_text(json.dumps({'projection': 'equirectangular-north-centered', 'size': [4096, 2048], 'rooms': manifest}, indent=2) + '\n', encoding='utf-8')
    temp.replace(output)
    (work / 'validation.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    print(f'Validated {len(report)}/{len(rooms)} panoramas, 2:1 projection and four references per room.')


if __name__ == '__main__':
    main()
