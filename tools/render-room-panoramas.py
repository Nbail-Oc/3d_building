"""Render geometry-registered panoramas with Blender's native spherical camera."""

import argparse
import json
import math
from pathlib import Path
import sys
import time

import bpy
from mathutils import Vector


def to_blender(point):
    x, y, z = point
    return (x, -z, y)


def kelvin(k):
    t = k / 100
    components = [255 if t <= 66 else 329.6987 * (t - 60) ** -.1332,
                  99.470 * math.log(t) - 161.120 if t <= 66 else 288.123 * (t - 60) ** -.0755,
                  255 if t >= 66 else 0 if t <= 19 else 138.518 * math.log(t - 10) - 305.045]
    srgb = [min(1, max(0, v / 255)) for v in components]
    return tuple(v / 12.92 if v < .04045 else ((v + .055) / 1.055) ** 2.4 for v in srgb)


def material(name, color, roughness, metallic=0):
    result = bpy.data.materials.new(name)
    result.use_nodes = True
    node = result.node_tree.nodes.get('Principled BSDF')
    node.inputs['Base Color'].default_value = (*color, 1)
    node.inputs['Metallic'].default_value = metallic
    node.inputs['Roughness'].default_value = roughness
    return result


def box(name, center, axis, size, surface):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    obj = bpy.context.object
    obj.name = name
    obj.rotation_euler.z = math.atan2(axis.y, axis.x)
    obj.dimensions = size
    obj.data.materials.append(surface)
    return obj


def fit_door_leaves(rooms, plan):
    oak = material('Smoked oak door leaf', (.27, .148, .081), .47)
    panel = material('Smoked oak inset', (.30, .179, .103), .52)
    brass = material('Brushed bronze hardware', (.52, .34, .16), .3, .78)
    face = plan['opening_assemblies']['profiles']['door']['face_m']
    done = set()
    for room in rooms:
        for op in room['openings']:
            if op['kind'] != 'door' or op['id'] in done or not op.get('axis'):
                continue
            done.add(op['id'])
            point = Vector(to_blender(op['point']))
            axis = Vector(to_blender(op['axis']))
            normal = Vector((-axis.y, axis.x, 0))
            width, height = op['width'] - 2 * face - .016, op['height'] - face - .022
            center = point + Vector((0, 0, height / 2 + .017))
            box(op['id'] + ' leaf', center, axis, (width, .044, height), oak)
            for side in (-1, 1):
                for offset in (-.43, .43):
                    box('Door panel', center + normal * .024 * side + Vector((0, 0, offset)),
                        axis, (width - .17, .005, .76), panel)
                box('Bronze lever', point + axis * (width / 2 - .09) + normal * .04 * side + Vector((0, 0, 1.01)),
                    axis, (.118, .054, .022), brass)


def prepare_lighting(scene, plan):
    world = bpy.data.worlds.new('Evening exterior')
    world.use_nodes = True
    scene.world = world
    nodes = world.node_tree.nodes
    links = world.node_tree.links
    output = nodes.get('World Output')
    reflected = nodes.get('Background')
    environment = nodes.new('ShaderNodeTexEnvironment')
    environment.image = bpy.data.images.load(str(Path('public/quality-review/overcast-1k.hdr').resolve()))
    links.new(environment.outputs['Color'], reflected.inputs['Color'])
    reflected.inputs['Strength'].default_value = .21
    direction = nodes.new('ShaderNodeTexCoord')
    separate = nodes.new('ShaderNodeSeparateXYZ')
    ramp = nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (.25, .30, .39, 1)
    ramp.color_ramp.elements[1].color = (.043, .085, .17, 1)
    links.new(direction.outputs['Normal'], separate.inputs[0])
    links.new(separate.outputs['Z'], ramp.inputs[0])
    camera = nodes.new('ShaderNodeBackground')
    links.new(ramp.outputs['Color'], camera.inputs['Color'])
    paths = nodes.new('ShaderNodeLightPath')
    mixed = nodes.new('ShaderNodeMixShader')
    links.new(paths.outputs['Is Camera Ray'], mixed.inputs[0])
    links.new(reflected.outputs[0], mixed.inputs[1])
    links.new(camera.outputs[0], mixed.inputs[2])
    links.new(mixed.outputs[0], output.inputs['Surface'])
    profile = plan['lighting']['profiles']['iEvening']
    for fixture in plan['lighting']['placements']:
        if fixture['type'] != 'point':
            continue
        data = bpy.data.lights.new(fixture['id'], 'AREA')
        data.shape = 'DISK'
        data.size = max(.22, plan['lighting']['fixture_style']['diameter_m'])
        data.color = kelvin(max(2950, fixture['color_temperature_k']))
        data.energy = fixture['intensity_cd'] * fixture.get('profile_intensity_scale', {}).get('iEvening', 1) * profile.get('review_watts_per_cd', .3) * 1.35
        data.diffuse_factor = 1
        lamp = bpy.data.objects.new(data.name, data)
        scene.collection.objects.link(lamp)
        lamp.location = fixture['position_m']
        lamp.location.z -= .045


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--rooms', type=Path, default=Path('panorama-work/rooms.json'))
    parser.add_argument('--source', type=Path, default=Path('../floor-shell/furnishing/shell_furnished.glb'))
    parser.add_argument('--output', type=Path, default=Path('public/panoramas'))
    parser.add_argument('--width', type=int, default=4096)
    parser.add_argument('--samples', type=int, default=24)
    parser.add_argument('--filter', default='')
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    rooms = json.loads(args.rooms.read_text(encoding='utf-8'))
    plan = json.loads(Path('public/floor/plan.json').read_text(encoding='utf-8-sig'))
    args.output.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(args.source.resolve()))
    scene = bpy.context.scene
    for obj in scene.objects:
        if obj.get('collision') or obj.get('kind') == 'cutaway' or obj.name.startswith('collision--'):
            obj.hide_render = True
    fit_door_leaves(rooms, plan)
    prepare_lighting(scene, plan)
    scene.render.engine = 'CYCLES'
    scene.render.use_persistent_data = True
    scene.cycles.samples = args.samples
    scene.cycles.use_denoising = True
    scene.cycles.adaptive_threshold = .075
    scene.cycles.max_bounces = 7
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 3
    scene.cycles.transmission_bounces = 5
    try:
        preferences = bpy.context.preferences.addons['cycles'].preferences
        preferences.compute_device_type = 'OPTIX'
        preferences.refresh_devices()
        for device in preferences.devices:
            device.use = device.type == 'OPTIX'
        if any(device.use for device in preferences.devices):
            scene.cycles.device = 'GPU'
    except Exception as error:
        print(f'OptiX unavailable: {error}', flush=True)
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = .95
    scene.render.resolution_x, scene.render.resolution_y = args.width, args.width // 2
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'JPEG'
    scene.render.image_settings.quality = 92
    camera = bpy.data.cameras.new('Surveyed panoramic eye point')
    camera.type = 'PANO'
    camera.panorama_type = 'EQUIRECTANGULAR'
    camera.clip_start = .024
    rig = bpy.data.objects.new(camera.name, camera)
    scene.collection.objects.link(rig)
    scene.camera = rig
    rig.rotation_euler = Vector((0, 1, 0)).to_track_quat('-Z', 'Y').to_euler()
    print(f'PANORAMA DEVICE {scene.cycles.device}', flush=True)
    rooms.sort(key=lambda room: (room['id'] != 'unit-01--living', room['id']))
    for room in rooms:
        if args.filter and args.filter not in room['id']:
            continue
        target = args.output / f"{room['id']}.jpg"
        if target.exists():
            continue
        started = time.perf_counter()
        rig.location = to_blender(room['origin'])
        scene.render.filepath = str(target.with_stem(target.stem + '.partial').resolve())
        bpy.ops.render.render(write_still=True)
        target.with_stem(target.stem + '.partial').replace(target)
        print(f"PANORAMA {room['id']} {time.perf_counter() - started:.1f}s", flush=True)


if __name__ == '__main__':
    main()
