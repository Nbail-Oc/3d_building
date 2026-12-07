"""Encode the furnished GLB's embedded images as mipmapped Basis textures.

The original GLB remains the reference export. Update the runtime manifest
only after the complete compressed copy is available.
"""

import argparse
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
import json
from pathlib import Path
import struct
import subprocess
from tempfile import TemporaryDirectory

from PIL import Image


def read_glb(path):
    data = path.read_bytes()
    magic, version, _, json_size, kind = struct.unpack_from("<4sIIII", data)
    if (magic, version, kind) != (b"glTF", 2, 0x4E4F534A):
        raise ValueError("Expected a glTF 2.0 binary")
    doc = json.loads(data[20:20 + json_size])
    return doc, data[28 + json_size:]


def write_glb(path, doc, blob):
    metadata = json.dumps(doc, separators=(",", ":")).encode()
    metadata += b" " * (-len(metadata) % 4)
    blob += b"\0" * (-len(blob) % 4)
    path.write_bytes(
        struct.pack("<4sIIII", b"glTF", 2, 28 + len(metadata) + len(blob), len(metadata), 0x4E4F534A)
        + metadata + struct.pack("<II", len(blob), 0x004E4942) + blob
    )


def encode(basisu, directory, file_id, source, srgb, normal):
    source_path = directory / f"{file_id}.png"
    target_path = directory / f"{file_id}.ktx2"
    with Image.open(BytesIO(source)) as image:
        image.save(source_path)
    command = [
        str(basisu), "-file", str(source_path), "-output_file", str(target_path),
        "-ktx2", "-mipmap", "-no_multithreading",
    ]
    if normal:
        command.extend(["-uastc", "-uastc_level", "1", "-uastc_rdo_l", "2.5"])
    else:
        command.extend(["-q", "175", "-comp_level", "1"])
    if not srgb:
        command.append("-linear")
    subprocess.run(command, check=True, capture_output=True)
    return target_path.read_bytes()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--basisu", type=Path, required=True)
    parser.add_argument("--directory", type=Path, default=Path("public/furnished"))
    args = parser.parse_args()
    directory = args.directory
    doc, blob = read_glb(directory / "shell_furnished.glb")
    views = doc["bufferViews"]
    color_slots = ("baseColorTexture", "emissiveTexture", "specularColorTexture")
    color_textures = set()
    for material in doc["materials"]:
        slots = [material, material.get("pbrMetallicRoughness", {})]
        slots.extend(material.get("extensions", {}).values())
        color_textures.update(slot[key]["index"] for slot in slots for key in color_slots if key in slot)
    color_images = {doc["textures"][index]["source"] for index in color_textures}
    normal_images = {
        doc["textures"][material["normalTexture"]["index"]]["source"]
        for material in doc["materials"] if "normalTexture" in material
    }

    def content(view):
        offset = view.get("byteOffset", 0)
        return blob[offset:offset + view["byteLength"]]

    with TemporaryDirectory(prefix="floor-gpu-") as temporary, ThreadPoolExecutor(max_workers=6) as pool:
        scratch = Path(temporary)
        jobs = {
            image["bufferView"]: pool.submit(encode, args.basisu, scratch, i, content(views[image["bufferView"]]),
                                             i in color_images, i in normal_images)
            for i, image in enumerate(doc["images"])
        }
        packed = {view: job.result() for view, job in jobs.items()}
    rebuilt = bytearray()
    for i, view in enumerate(views):
        data = packed[i] if i in packed else content(view)
        rebuilt.extend(b"\0" * (-len(rebuilt) % 4))
        view.update(byteOffset=len(rebuilt), byteLength=len(data))
        rebuilt.extend(data)
    doc["buffers"][0]["byteLength"] = len(rebuilt)
    for image in doc["images"]:
        image["mimeType"] = "image/ktx2"
    for texture in doc["textures"]:
        texture.setdefault("extensions", {})["KHR_texture_basisu"] = {"source": texture.pop("source")}
    for key in ("extensionsUsed", "extensionsRequired"):
        doc.setdefault(key, []).append("KHR_texture_basisu")
    output = directory / "shell_furnished_gpu.glb"
    building = output.with_suffix(".tmp")
    write_glb(building, doc, rebuilt)
    building.replace(output)
    manifest_path = directory / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest["gpu_model"] = output.name
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Encoded {len(packed)} textures. {output.name}: {output.stat().st_size:,} bytes.")


if __name__ == "__main__":
    main()
