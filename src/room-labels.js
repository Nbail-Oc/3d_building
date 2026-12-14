import {
  Box3, CanvasTexture, DoubleSide, Group, LinearFilter, LinearMipmapLinearFilter,
  Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3,
} from 'three';
import { formatRoomArea } from './plan.js';

const CANVAS_WIDTH = 1024;
const CANVAS_HEIGHT = 576;
const ASPECT = CANVAS_HEIGHT / CANVAS_WIDTH;

function getMeasureBounds(room) {
  if (room.measure?.length) {
    const box = new Box3();
    for (const point of room.measure) box.expandByPoint(point);
    return box;
  }
  return room.bound.clone();
}

function getPlaneSize(room, size) {
  const minReadableWidth = room.kind === 'dining' ? 1.32 : 1.18;
  const maxByWidth = Math.max(size.x * 0.92, minReadableWidth);
  const maxByDepth = Math.max(size.z * 0.92, 0.68) / ASPECT;
  const planeWidth = Math.min(maxByWidth, maxByDepth, 3.0);
  return [planeWidth, planeWidth * ASPECT];
}

function drawLabelCanvas(title, dimensionText, areaText, scaleBoost) {
  const width = CANVAS_WIDTH;
  const height = CANVAS_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Elliptical soft light halo that fades completely inside the canvas (no hard rectangle edges).
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(1, ASPECT);
  const scrim = ctx.createRadialGradient(0, 0, width * 0.08, 0, 0, width * 0.46);
  scrim.addColorStop(0, 'rgba(250, 249, 244, 0.9)');
  scrim.addColorStop(0.56, 'rgba(250, 249, 244, 0.56)');
  scrim.addColorStop(1, 'rgba(250, 249, 244, 0)');
  ctx.fillStyle = scrim;
  ctx.beginPath();
  ctx.arc(0, 0, width * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const fontStack = '"Segoe UI", system-ui, sans-serif';
  const titleText = title.toUpperCase();
  const dimsText = (dimensionText || '').toUpperCase();

  let titleSize = Math.round(158 * scaleBoost);
  ctx.font = `800 ${titleSize}px ${fontStack}`;
  while (ctx.measureText(titleText).width > width * 0.86 && titleSize > 68) {
    titleSize -= 4;
    ctx.font = `800 ${titleSize}px ${fontStack}`;
  }

  const titleY = areaText ? height * .29 : dimsText ? height * .36 : height * .5;
  ctx.fillStyle = '#0f1512';
  ctx.fillText(titleText, width / 2, titleY);

  if (dimsText) {
    let dimsSize = Math.round((areaText ? 105 : 130) * scaleBoost);
    ctx.font = `800 ${dimsSize}px ${fontStack}`;
    while (ctx.measureText(dimsText).width > width * 0.88 && dimsSize > 54) {
      dimsSize -= 4;
      ctx.font = `800 ${dimsSize}px ${fontStack}`;
    }
    const dimsY = height * (areaText ? .56 : .67);
    ctx.fillStyle = '#18211c';
    ctx.fillText(dimsText, width / 2, dimsY);
  }
  if (areaText) {
    let size = 77;
    ctx.font = `700 ${size}px ${fontStack}`;
    while (ctx.measureText(areaText).width > width * .85 && size > 45) {
      size -= 4;
      ctx.font = `700 ${size}px ${fontStack}`;
    }
    ctx.fillStyle = '#263b2c';
    ctx.fillText(areaText, width / 2, height * .76);
  }

  return canvas;
}

export function makeRoomLabels(scene, renderer, index) {
  const group = new Group();
  group.name = 'room-labels';
  group.visible = false;
  scene.add(group);

  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() || 1);
  const center = new Vector3();
  const size = new Vector3();
  const materialCache = new Map();
  const geometryCache = new Map();
  const labelMeshes = [];
  const disposables = [];
  let activeUnit = null;

  for (const room of index.rooms) {
    // Skip internal unlabeled circulation corridors; label every space with printed plan dimensions.
    if (!room.printed) continue;

    const measureBox = getMeasureBounds(room);
    measureBox.getCenter(center);
    measureBox.getSize(size);

    const [planeWidth, planeHeight] = getPlaneSize(room, size);
    const scaleBoost = Math.max(1, Math.min(1.32, 2.35 / planeWidth));
    const boostBucket = Math.round(scaleBoost * 20) / 20;
    const areaText = formatRoomArea(room);
    const materialKey = `${room.name}|${room.printed}|${areaText}|${boostBucket}`;

    let material = materialCache.get(materialKey);
    if (!material) {
      const canvas = drawLabelCanvas(room.name, room.printed, areaText, boostBucket);
      const texture = new CanvasTexture(canvas);
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = maxAnisotropy;
      texture.minFilter = LinearMipmapLinearFilter;
      texture.magFilter = LinearFilter;
      texture.needsUpdate = true;

      material = new MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        side: DoubleSide,
      });
      materialCache.set(materialKey, material);
      disposables.push(texture, material);
    }

    const sizeKey = `${planeWidth.toFixed(2)}x${planeHeight.toFixed(2)}`;
    let geometry = geometryCache.get(sizeKey);
    if (!geometry) {
      geometry = new PlaneGeometry(planeWidth, planeHeight);
      geometryCache.set(sizeKey, geometry);
      disposables.push(geometry);
    }

    const mesh = new Mesh(geometry, material);
    mesh.name = `label--${room.id}`;
    mesh.userData.unitId = (room.id.match(/^(unit-\d+)--/) || [])[1] || 'common';
    mesh.position.set(center.x, room.bound.max.y + 1.1, center.z);
    mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = 10;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    // Never intercept floor hover/click raycasts.
    mesh.raycast = () => {};

    group.add(mesh);
    labelMeshes.push(mesh);
  }

  function syncUnitFilter() {
    for (const mesh of labelMeshes) {
      mesh.visible = !activeUnit || mesh.userData.unitId === activeUnit;
    }
  }

  return {
    setVisible(visible) {
      group.visible = Boolean(visible);
    },
    setUnitFilter(unitId) {
      activeUnit = unitId || null;
      syncUnitFilter();
    },
    dispose() {
      group.removeFromParent();
      for (const item of disposables) item.dispose();
    },
  };
}
