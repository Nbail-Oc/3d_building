const locationSelect = document.querySelector('#location');
const destinations = document.querySelector('#destinations');
const status = document.querySelector('#status');
const walk = document.querySelector('#walk');
const query = new URLSearchParams(window.location.search);

async function openTour() {
  const response = await fetch('scenes.json');
  if (!response.ok) throw new Error('Tour data unavailable');
  const scenes = await response.json();
  const requested = query.get('room');
  const firstScene = Object.hasOwn(scenes, requested) ? requested : 'unit-01--living';
  const groups = new Map();
  for (const [id, scene] of Object.entries(scenes)) {
    const unit = id.match(/^unit-(\d+)/)?.[1];
    const label = unit ? `Unit ${unit}` : 'Shared spaces';
    if (!groups.has(label)) {
      const group = document.createElement('optgroup');
      group.label = label;
      groups.set(label, group);
      locationSelect.append(group);
    }
    groups.get(label).append(new Option(unit ? scene.title.split(' · ')[1] : scene.title, id));
  }
  const viewer = window.pannellum.viewer('panorama', {
    default: {
      firstScene, autoLoad: true, sceneFadeDuration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 250,
      hfov: 102, pitch: -7, minHfov: 55, maxHfov: 115, showZoomCtrl: false, showControls: true,
    },
    scenes,
  });
  const walkBack = query.get('detail') === '0' ? '0' : '1';
  function update(id) {
    locationSelect.value = id;
    walk.href = `../?baked=1&detail=${walkBack}&room=${encodeURIComponent(id)}`;
    const url = new URL(window.location.href);
    url.searchParams.set('room', id);
    history.replaceState(null, '', url);
    destinations.replaceChildren();
    for (const spot of scenes[id].hotSpots) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = spot.text;
      button.addEventListener('click', () => viewer.loadScene(spot.sceneId));
      destinations.append(button);
    }
    destinations.hidden = !destinations.childElementCount;
  }
  locationSelect.addEventListener('change', () => viewer.loadScene(locationSelect.value));
  viewer.on('scenechange', update);
  viewer.on('load', () => { status.hidden = true; });
  viewer.on('error', () => {
    status.hidden = false;
    status.textContent = 'Choose another location to continue.';
  });
  locationSelect.disabled = false;
  update(firstScene);
}

openTour().catch(error => {
  console.error(error);
  status.textContent = 'The floor tour could not be opened.';
});
