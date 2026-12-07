"""Cycles UV1 bake for the receivers described by prepare-lightmap.mjs."""
import json, math, sys
from pathlib import Path
import bpy, bmesh, numpy as np
from mathutils import Vector

base=Path.cwd()
argv=sys.argv[sys.argv.index('--')+1:]
raw_bakes=Path(argv[2]).resolve() if len(argv)>2 else base/'quality-review/raw-bakes'
raw_bakes.mkdir(parents=True,exist_ok=True)
spec=json.loads(Path(argv[0]).read_text())
plan=json.loads((base/'public/floor/plan.json').read_text(encoding='utf-8-sig'))
bpy.ops.wm.read_factory_settings(use_empty=True)
source=Path(argv[1]).resolve() if len(argv)>1 else base/'public/floor/shell_final.glb'
bpy.ops.import_scene.gltf(filepath=str(source))
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=96 if spec['room']=='all' else 384
scene.cycles.max_bounces=7
scene.cycles.diffuse_bounces=5
try:
    pref=bpy.context.preferences.addons['cycles'].preferences
    pref.compute_device_type='OPTIX'
    pref.refresh_devices()
    for device in pref.devices: device.use=device.type=='OPTIX'
    if any(device.use for device in pref.devices): scene.cycles.device='GPU'
except Exception as error:
    print('CPU fallback',error,flush=True)
print('BAKE DEVICE',scene.cycles.device,flush=True)
bake=scene.render.bake
bake.margin=5
bake.use_pass_color=False
bake.use_pass_direct=True
bake.use_pass_indirect=True
sky=bpy.data.worlds.new('Review sky')
sky.use_nodes=True
scene.world=sky
background=sky.node_tree.nodes.get('Background')

def color(k):
    t=k/100
    rgb=[255 if t<=66 else 329.6987*(t-60)**-.1332,
         99.47*math.log(t)-161.1196 if t<=66 else 288.1222*(t-60)**-.0755,
         255 if t>=66 else 0 if t<=19 else 138.5177*math.log(t-10)-305.0448]
    clamped=[min(1.,max(0.,x/255)) for x in rgb]
    return [x/12.92 if x<.04045 else ((x+.055)/1.055)**2.4 for x in clamped]
def signature(positions):
    return tuple(sorted(tuple(round(float(x),4) for x in p) for p in positions))
for obj in bpy.data.objects:
    if obj.get('collision'): obj.hide_render=True
for mat in list(bpy.data.materials):
    if not mat.name.startswith('glass-') or not mat.node_tree: continue
    nodes=mat.node_tree.nodes
    links=mat.node_tree.links
    out=next(n for n in nodes if n.type=='OUTPUT_MATERIAL').inputs['Surface']
    original=out.links[0].from_socket
    light=nodes.new('ShaderNodeLightPath')
    clear=nodes.new('ShaderNodeBsdfTransparent')
    mix=nodes.new('ShaderNodeMixShader')
    links.new(light.outputs['Is Shadow Ray'],mix.inputs[0])
    links.new(original,mix.inputs[1])
    links.new(clear.outputs[0],mix.inputs[2])
    links.new(mix.outputs[0],out)

vertices,faces,tex0,tex1,mats,indices=[],[],[],[],[],[]
remove={}
for r in spec['receivers']:
    keys=remove.setdefault(r['mesh'],set())
    slot=len(mats)
    mats.append(bpy.data.materials[r['material']].copy())
    remap={}
    for start in range(0,len(r['triangles']),3):
        face=[]
        for i in r['triangles'][start:start+3]:
            if i not in remap:
                remap[i]=len(vertices)
                x,y,z=r['positions'][3*i:3*i+3]
                vertices.append((x,-z,y))
                for output,name in ((tex0,'uv0'),(tex1,'uv1')):
                    a,b=r[name][2*i:2*i+2]
                    output.append((a,1-b))
            face.append(remap[i])
        keys.add(signature(vertices[i] for i in face))
        faces.append(face);indices.append(slot)
for name,keys in remove.items():
    root=bpy.data.objects[name]
    found=set()
    for obj in [root,*root.children_recursive]:
        if obj.type!='MESH':continue
        bm=bmesh.new();bm.from_mesh(obj.data)
        matches=[]
        for f in bm.faces:
            key=signature(obj.matrix_world @ v.co for v in f.verts)
            if key in keys: matches.append(f);found.add(key)
        if matches:
            bmesh.ops.delete(bm,geom=matches,context='FACES')
            bm.to_mesh(obj.data)
        bm.free()
    if found!=keys: raise RuntimeError(f'{name} receiving triangle match {len(found)}/{len(keys)}')

mesh=bpy.data.meshes.new('Bake geometry')
mesh.from_pydata(vertices,[],faces)
mesh.update()
obj=bpy.data.objects.new(mesh.name,mesh);scene.collection.objects.link(obj)
for mat in mats: mesh.materials.append(mat)
for f,i in zip(mesh.polygons,indices):f.material_index=i
for name,uvs in [('UVMap',tex0),('Lightmap',tex1)]:
    layer=mesh.uv_layers.new(name=name)
    for loop in mesh.loops: layer.uv[loop.index].vector=uvs[loop.vertex_index]
mesh.uv_layers.active=mesh.uv_layers['Lightmap']
mesh.uv_layers['UVMap'].active_render=True
bpy.ops.object.select_all(action='DESELECT')
obj.select_set(True);bpy.context.view_layer.objects.active=obj
size=spec['size']
atlas=bpy.data.images.new('Linear bake',width=size,height=size,alpha=True,float_buffer=True)
atlas.colorspace_settings.name='Linear Rec.709'
for mat in mats:
    node=mat.node_tree.nodes.new('ShaderNodeTexImage');node.image=atlas
    mat.node_tree.nodes.active=node

sun=bpy.data.lights.new('Directional sun','SUN')
s=bpy.data.objects.new(sun.name,sun);scene.collection.objects.link(s)
lights=[]
for r in plan['lighting']['placements']:
    local=r['type']=='point'
    if not local and (r['type']!='daylight-aperture' or (spec['room']!='all' and r['room_id']!=spec['room'])):continue
    lamp=bpy.data.lights.new(r['id'],'AREA')
    o=bpy.data.objects.new(lamp.name,lamp);scene.collection.objects.link(o)
    o.location=r['position_m']
    if local:
        lamp.shape='DISK'
        lamp.size=plan['lighting']['fixture_style']['diameter_m']
        lamp.color=color(r['color_temperature_k'])
    else:
        normal=Vector(r['normal_into_room'])
        lamp.shape='RECTANGLE'
        lamp.size=max(.05,r['width_m']-.14)
        lamp.size_y=max(.05,r['height_m']-.15)
        o.location=Vector(r['position_m'])-normal*.025
        o.rotation_euler=normal.to_track_quat('-Z','Y').to_euler()
    lights.append((o,r,local))

def pixels():
    a=np.zeros((size*size,4),dtype=np.float32)
    atlas.pixels.foreach_get(a.reshape(-1))
    return a
print('Bake AO',flush=True)
bpy.ops.object.bake(type='AO',uv_layer='Lightmap')
occlusion=pixels()
ao=np.where(occlusion[:,3]>.5,.78+.22*np.clip(occlusion[:,0],0,1),1)
for name,p in plan['lighting']['profiles'].items():
    day=p['daylight']
    s.hide_render=not day
    if day:
        s.rotation_euler=Vector(p['sun_direction_plan']).to_track_quat('-Z','Y').to_euler()
        sun.angle=p['sun_angular_size_rad'];sun.color=color(p['sun_kelvin']);sun.energy=p['review_sun_energy']
    background.inputs[0].default_value=(*p['review_environment_rgb'],1)
    background.inputs[1].default_value=p['review_environment_strength']
    for o,r,local in lights:
        if local:
            scale=r.get('profile_intensity_scale',{}).get(name,0)
            o.hide_render=scale<=0
            o.data.energy=r['intensity_cd']*scale*p.get('review_watts_per_cd',0)
        else:
            fill=p.get('review_window_fill_by_room_kind',{}).get(
                r.get('room_kind'),p.get('review_window_fill_w_per_m2',0))
            o.hide_render=not day or fill<=0
            if not o.hide_render:
                o.data.energy=o.data.size*o.data.size_y*fill
                o.data.color=color(r['profile_parameters'][name]['color_temperature_k'])
    print('Bake',name,flush=True)
    bpy.ops.object.bake(type='DIFFUSE',uv_layer='Lightmap')
    values=pixels()
    values[:,:3]*=ao[:,None]
    print('Irradiance median and 95th percentile',np.quantile(values[values[:,3]>.5,:3],[.5,.95]),flush=True)
    image=bpy.data.images.new(name,width=size,height=size,alpha=False,float_buffer=True)
    image.colorspace_settings.name='Linear Rec.709'
    image.pixels.foreach_set(values.reshape(-1))
    image.filepath_raw=str(raw_bakes/f'{name}.exr')
    image.file_format='OPEN_EXR'
    image.save()
    bpy.data.images.remove(image)

