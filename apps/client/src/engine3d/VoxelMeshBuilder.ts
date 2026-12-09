import * as THREE from "three";

const geoCache = new Map<string, Promise<THREE.BufferGeometry>>();
const imgCache = new Map<string, Promise<HTMLImageElement>>();

export const VOXEL_SHARED_MAT = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.58,
  metalness: 0.14,
});

function loadImg(url: string): Promise<HTMLImageElement> {
  const cached = imgCache.get(url);
  if (cached) return cached;
  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load voxel sprite ${url}`));
    img.src = url;
  });
  imgCache.set(url, p);
  return p;
}

/**
 * Converts a small crisp pixel sprite PNG into a true 3D extruded voxel mesh
 * geometry, emitting only exposed exterior faces with subtle cube-face shading.
 */
export function getVoxelGeometry(url: string, tintHex = 0xffffff, depthLayers = 4): Promise<THREE.BufferGeometry> {
  const key = `${url}|${tintHex.toString(16)}|${depthLayers}`;
  const hit = geoCache.get(key);
  if (hit) return hit;

  const task = loadImg(url)
    .then((img) => buildVoxelGeoFromImage(img, tintHex, depthLayers))
    .catch(() => {
      const box = new THREE.BoxGeometry(12, 16, 8);
      const count = box.attributes.position.count;
      const cols = new Float32Array(count * 3);
      const c = new THREE.Color(tintHex);
      for (let i = 0; i < count; i++) {
        cols[i * 3] = c.r;
        cols[i * 3 + 1] = c.g;
        cols[i * 3 + 2] = c.b;
      }
      box.setAttribute("color", new THREE.BufferAttribute(cols, 3));
      return box;
    });

  geoCache.set(key, task);
  return task;
}

function buildVoxelGeoFromImage(img: HTMLImageElement, tintHex: number, depthLayers: number): THREE.BufferGeometry {
  const w = img.width;
  const h = img.height;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.BoxGeometry(10, 14, 6);
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, w, h).data;

  const tint = new THREE.Color(tintHex);
  const solid = (x: number, y: number): boolean => {
    if (x < 0 || x >= w || y < 0 || y >= h) return false;
    return data[(y * w + x) * 4 + 3] > 60;
  };

  // Find lowest non-transparent pixel so mesh sits cleanly at y = 0 on dungeon floor
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (solid(x, y)) maxY = Math.max(maxY, y);
    }
  }

  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let vertOffset = 0;

  const pushQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    nx: number,
    ny: number,
    nz: number,
    r: number,
    g: number,
    b: number,
    shade: number,
  ): void => {
    positions.push(...p0, ...p1, ...p2, ...p3);
    for (let i = 0; i < 4; i++) {
      normals.push(nx, ny, nz);
      colors.push(r * shade, g * shade, b * shade);
    }
    indices.push(vertOffset, vertOffset + 1, vertOffset + 2, vertOffset, vertOffset + 2, vertOffset + 3);
    vertOffset += 4;
  };

  const cx = w * 0.5;
  const bottomY = maxY + 1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!solid(x, y)) continue;
      const idx = (y * w + x) * 4;
      const r = (data[idx] / 255) * tint.r;
      const g = (data[idx + 1] / 255) * tint.g;
      const b = (data[idx + 2] / 255) * tint.b;

      const isEdge = !solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1);
      const halfZ = isEdge ? Math.max(1.2, depthLayers * 0.36) : depthLayers * 0.5;

      const x0 = x - cx;
      const x1 = x0 + 1;
      const y1 = bottomY - y;
      const y0 = y1 - 1;
      const z0 = -halfZ;
      const z1 = halfZ;

      // Front (+Z) & Back (-Z)
      pushQuad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, r, g, b, 0.96);
      pushQuad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, r, g, b, 0.65);

      // Left (-X)
      if (!solid(x - 1, y)) {
        pushQuad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, r, g, b, 0.8);
      }
      // Right (+X)
      if (!solid(x + 1, y)) {
        pushQuad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, r, g, b, 0.8);
      }
      // Top (+Y)
      if (!solid(x, y - 1)) {
        pushQuad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0, 1, 0, r, g, b, 1.05);
      }
      // Bottom (-Y)
      if (!solid(x, y + 1)) {
        pushQuad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0, -1, 0, r, g, b, 0.55);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}
