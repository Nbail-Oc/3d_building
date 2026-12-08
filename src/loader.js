import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

const defaults = new URL(import.meta.env.BASE_URL, document.baseURI);
const config = new URLSearchParams(location.search);
const asset = (parameter, file) => new URL(config.get(parameter) || file, defaults);

export async function loadFloor(renderer, status) {
  const planUrl = asset('plan', 'floor/plan.json');
  const response = await fetch(planUrl);
  if (!response.ok) throw new Error(`Plan request failed (${response.status})`);
  const plan = await response.json();
  const bundled = !config.has('plan') && !config.has('model');
  const furnished = bundled && config.get('furnished') !== 'off' && plan.furniture?.status === 'full';
  const glbUrl = furnished
    ? new URL(config.get('textures') === 'original' ? 'furnished/shell_furnished.glb' : 'furnished/shell_furnished_gpu.glb', defaults)
    : asset('model', 'floor/shell_final.glb');

  const loader = new GLTFLoader();
  const draco = new DRACOLoader().setDecoderPath(new URL('decoders/draco/', defaults).href).setWorkerLimit(3);
  const textureWorkers = Math.min(4, Math.max(2, Math.floor((navigator.hardwareConcurrency || 4) / 2)));
  const basis = new KTX2Loader().setTranscoderPath(new URL('decoders/basis/', defaults).href)
    .setWorkerLimit(textureWorkers).detectSupport(renderer);
  loader.setDRACOLoader(draco).setKTX2Loader(basis);

  try {
    const load = url => loader.loadAsync(url.href, e => status(
      e.total ? 100 * e.loaded / e.total : undefined,
      e.total && e.loaded >= e.total ? 'Decoding geometry and textures' : 'Downloading the 3D model'
    ));
    const gltf = furnished && config.get('textures') !== 'original'
      ? await load(glbUrl).catch(error => {
          console.warn('Could not load the GPU texture variant, using the original model', error);
          return load(new URL('furnished/shell_furnished.glb', defaults));
        })
      : await load(glbUrl);
    return { plan, model: gltf.scene };
  } finally {
    draco.dispose();
    basis.dispose();
  }
}
