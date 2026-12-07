# Viewer notes

- This is a fresh project. The bundled GLB and JSON are copies of the floor-shell deliverables. Runtime highlights, visibility, lighting, and collision boundaries are viewer state.
- The overview fits from the GLB bounds. Room hit testing uses the indexed floor meshes. A room without a printed size uses its floor bounds, and a room without a plan polygon can derive area from its top-facing mesh triangles.
- Walk mode uses the supplied colliders and a fixed-step capsule with gravity and wall sliding. The sight ray rejects a starting view if a nearby partition blocks the doorway. In a replacement asset without collision nodes, the viewer builds a position-only BVH from visible architecture.
- Both stairs are deliberately blocked because this is a one-storey walkthrough. The stair, lift, and duct footprints keep visitors out of drops or inaccessible levels. Hinged door openings and kitchen openings remain traversable. Glazed balcony sliders are closed and block walking. Balconies are available as direct entries from the overview.
- Ceiling meshes are hidden from the walk camera by default. Their shadow contribution remains active. Use the **Ceiling** control to see a covered interior, or set `viewer.first_person_ceiling: true` in the plan to make that the initial state. Cutaway-only nodes are hidden in walk mode.
- The runtime uses one directional sun shadow map in daylight. Evening activates a maximum of four local lights on desktop and two on touch devices, with at most one shadow-casting light. Local activation follows the current room and rooms connected through open doorways. The browser lighting approximates the Blender review looks from the same data.
- Frustum culling stays enabled. Pixel ratio and transmission resolution are capped. The renderer skips unchanged frames at rest, and light shadow maps update on layout or lighting changes. The automated browser runs use software WebGL. Hardware 60 fps remains a target to benchmark on the intended laptop and phone.
- Existing thin dark seams at some balcony guard joins remain visible. The shipped model contains unobstructed door and window recesses, early-stage assumed dimensions, and open vertical cores. The viewer uses the exported geometry and explicit safety boundaries without altering the source GLB.
 
## Lighting quality pilot

The one-room pilot is Unit 01's primary bedroom. Open `/?quality=preview` and select the first bedroom under Unit 01. The standard route keeps the existing real-time renderer. The pilot shares the same geometry, picking IDs and collision meshes, with a second UV channel on only the room's wall, floor and ceiling primitives. The pilot opens with the ceiling visible to match the Blender views.

### Why the baseline looked flat

| Area | Baseline browser setting and effect |
| --- | --- |
| Color and tone mapping | `SRGBColorSpace` output is appropriate. GLTFLoader decodes base color as sRGB and treats normal and packed maps as data. The browser used ACES filmic at exposure 0.98 in overview, 1.03 in daytime walk mode, and 1.14 in evening walk mode. Blender uses AgX, per-preset exposure and white balance. |
| Environment and GI | A synthetic `RoomEnvironment` was prefiltered for reflections. A hemisphere light adds broad fill regardless of wall or ceiling occlusion. Cycles traces window visibility, color bounce and shadowing. The baseline GLB has no second UV set or irradiance bake. |
| Shadows and AO | A single PCF sun map covers the floor in daylight. Evening can use one shadow-casting local light. Material AO comes from the surface's repeating texture maps and gives fine texture detail. It lacks room-scale contact shadowing between ceilings, walls and floors. |
| Finish and glass | Fine plaster and oak have textured roughness and normals. The palest porcelain uses a low-contrast cream base, so tile variation is subtle. Clear glass used 0.96 transmission, 1.46 IOR and 0.11 roughness. The flat exterior color and studio reflections made it read more opaque than in Blender. |
| Ceiling visibility | The baseline walkthrough hides the ceilings by default. That exposes the background wherever the camera can see above the walls. The matched before and after renders both use visible ceilings so the lighting comparison is fair. |

### What changed in the pilot

Cycles baked linear diffuse direct and indirect light plus a 22% blend of geometric AO. All three presets have separate 1024 px atlases using 384 samples. The atlas occupies UV1 in Three.js, or `TEXCOORD_1` in glTF. Lossless WebP stores square-root-encoded radiance and the shader decodes it in linear space. The shader uses the bake for diffuse lighting and retains restrained live specular. A 1K Poly Haven overcast HDR environment provides reflections. AgX tone mapping and per-preset grading bring the pilot closer to the Blender images. Window roughness is 0.065 in this room and the blue tint is softened. The textured oak and plaster albedos remain in the original GLB payload. The pilot uses baked AO without a screen-space AO pass.

The viewer title reads `meta.title` first, which now contains **Wing D & F**. The scanned source label remains under `meta.source.title`.

### Artifact check

The Unit 04 Dining mark disappears when the directional sun is switched off. The matching camera's ray from the spot toward the sun intersects the balcony slider glass and finds no opaque blocker. This identifies a narrow direct-light patch passing through the opening. The audit images and ray result are in `quality-review/`. No wall faces were removed from the export. The previously reported dark seams at some balcony guard joins remain.

### Review and rebuild

The matched camera comparison is `quality-review/comparison.jpg`. The pilot GLB is **8.17 MB**. The three atlases add **0.39 MB**, and the shared HDRI adds **1.17 MB**, for **9.74 MB** of model and lighting assets before app code. Validation reported zero glTF errors and warnings. All 391 original nodes and the original binary mesh data are preserved. On this laptop, Chrome and ANGLE on Intel UHD rendered the directional bedroom camera sweep at about **101 fps** after the bake treatment and **147 fps** before, at **880 × 605** over 120 animation frames. This measures submitted display frames in the sample camera sweep. Floorwide and mobile performance remain unmeasured for the new lighting approach.

To regenerate the pilot, install the npm dependencies and Python NumPy, Pillow and OpenEXR. Run these commands from the viewer directory.

```powershell
node tools/prepare-lightmap.mjs public/floor/shell_final.glb public/quality-review/shell-lightmap-preview.glb quality-review/bake-spec.json unit-01--bedroom-primary
& 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe' -b --factory-startup --python-exit-code 1 --python tools/bake_lightmap.py -- quality-review/bake-spec.json
python tools/pack-lightmaps.py
node tools/capture-quality.mjs
python tools/make-comparison.py
```

The capture script uses the local Vite dev server. Raw EXRs live outside `public`. The lighting environment asset is CC0. [Poly Haven Kloofendal Overcast Pure Sky](https://polyhaven.com/a/kloofendal_overcast_puresky) · [Poly Haven license](https://polyhaven.com/license)
