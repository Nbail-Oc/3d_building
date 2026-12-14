"""Make small room-strip previews from the existing tour panoramas."""
import json
from pathlib import Path

from PIL import Image

root = Path(__file__).resolve().parents[1] / "public" / "tour-panoramas"
destination = root / "thumbs"
destination.mkdir(exist_ok=True)
scenes = json.loads((root / "scenes.json").read_text(encoding="utf-8"))
for scene_id, scene in scenes.items():
    with Image.open(root / Path(scene["panorama"]).name) as source:
        width, height = source.size
        crop_width = round(width * .235)
        crop_height = round(height * .275)
        center = (.5 + scene.get("yaw", 0) / 360) % 1
        left = round(width * center - crop_width / 2) % width
        top = round((height - crop_height) / 2)
        pixels = Image.new("RGB", (crop_width, crop_height))
        split = min(crop_width, width - left)
        pixels.paste(source.crop((left, top, left + split, top + crop_height)), (0, 0))
        if split < crop_width:
            pixels.paste(source.crop((0, top, crop_width - split, top + crop_height)), (split, 0))
        pixels.resize((208, 112), Image.Resampling.LANCZOS).save(
            destination / f"{scene_id}.webp", quality=73, method=5
        )
