/**
 * DepthSortedBillboard.ts
 * Manages depth-sorted billboard sprites for 2.5D Isometric tilt and First-Person (FPV) views.
 * Supports both Cylindrical (axial) billboarding (upright standing actors/loot)
 * and Spherical billboarding (particles/motes), with dynamic back-to-front depth sorting
 * to eliminate transparency z-fighting and alpha clipping.
 */

import * as THREE from "three";

export type BillboardMode = "cylindrical" | "spherical";

export interface BillboardItem {
  id: string;
  mesh: THREE.Object3D;
  mode: BillboardMode;
  baseYOffset?: number;
  customSortOffset?: number;
}

export class DepthSortedBillboardSystem {
  private items = new Map<string, BillboardItem>();
  private sortedList: { item: BillboardItem; distSq: number }[] = [];

  register(
    id: string,
    mesh: THREE.Object3D,
    mode: BillboardMode = "cylindrical",
    customSortOffset = 0
  ): void {
    this.items.set(id, { id, mesh, mode, customSortOffset });
  }

  unregister(id: string): void {
    this.items.delete(id);
  }

  has(id: string): boolean {
    return this.items.has(id);
  }

  clear(): void {
    this.items.clear();
    this.sortedList = [];
  }

  /**
   * Updates orientations and assigns depth-sorted renderOrder for all active billboards.
   */
  update(camera: THREE.PerspectiveCamera): void {
    if (this.items.size === 0) return;

    const camPos = camera.position;
    this.sortedList.length = 0;

    // 1. Orient billboards towards camera
    for (const item of this.items.values()) {
      const obj = item.mesh;
      if (!obj.parent || !obj.visible) continue;

      const objPos = obj.position;
      const dx = camPos.x - objPos.x;
      const dz = camPos.z - objPos.z;
      const distSq = dx * dx + dz * dz + (camPos.y - objPos.y) * (camPos.y - objPos.y);

      if (item.mode === "cylindrical") {
        // Cylindrical (axial) billboarding: rotate around Y axis only
        // Preserves vertical orientation in both isometric and FPV pitch
        const yaw = Math.atan2(dx, dz);
        obj.rotation.set(0, yaw, 0);
      } else {
        // Spherical billboarding: full camera face alignment
        obj.quaternion.copy(camera.quaternion);
      }

      this.sortedList.push({ item, distSq });
    }

    // 2. Depth sort back-to-front (furthest rendered first, nearest on top)
    this.sortedList.sort((a, b) => b.distSq - a.distSq);

    // 3. Assign dynamic renderOrder
    // Range: 200 - 800 reserved for billboard sprites
    const count = this.sortedList.length;
    for (let i = 0; i < count; i++) {
      const entry = this.sortedList[i];
      // Closer objects get higher renderOrder
      const order = 200 + Math.floor((i / Math.max(1, count - 1)) * 500) + entry.item.customSortOffset;
      entry.item.mesh.renderOrder = order;

      // Ensure any child meshes also inherit the renderOrder
      entry.item.mesh.traverse((node) => {
        if ((node as THREE.Mesh).isMesh) {
          node.renderOrder = order;
        }
      });
    }
  }

  /**
   * Helper factory to create a crisp pixel billboard mesh with optimal material settings.
   */
  static createBillboardQuad(
    texture: THREE.Texture,
    width: number,
    height: number,
    color = 0xffffff
  ): THREE.Mesh {
    const geo = new THREE.PlaneGeometry(width, height);
    const mat = new THREE.MeshBasicMaterial({
      map: texture,
      color,
      transparent: true,
      alphaTest: 0.08,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    return mesh;
  }
}
