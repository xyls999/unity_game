/**
 * FpvIsoCamera.ts
 * 2.5D Isometric Tilt View & First-Person Perspective (FPV) Camera Controller.
 * Handles toggleable [V] key view switching, smooth transitions, mouse look,
 * head bobbing, screen trauma shake, FOV punch, and FPV raycast projection.
 */

import * as THREE from "three";
import { MAP_BOUNDS } from "@echoes/shared";

export type ViewMode = "isometric" | "fpv";

export interface FpvCameraConfig {
  isoHeight?: number;
  isoDepthOffset?: number;
  isoSideOffset?: number;
  isoFov?: number;
  fpvFov?: number;
  fpvEyeHeight?: number;
  mouseSensitivity?: number;
  transitionDurationSec?: number;
}

export class FpvIsoCamera {
  private mode: ViewMode = "isometric";
  private previousMode: ViewMode = "isometric";

  // Transition state
  private transitionT = 1.0; // 1.0 = fully settled
  private transitionDuration = 0.32; // ~320ms smooth fly-in/fly-out

  // Isometric configuration
  private readonly isoHeight: number;
  private readonly isoDepthOffset: number;
  private readonly isoSideOffset: number;
  private readonly isoFov: number;

  // FPV configuration
  private readonly fpvFov: number;
  private readonly fpvEyeHeight: number;
  private mouseSensitivity: number;

  // FPV Orientation
  private yaw = 0; // Horizontal look angle (radians)
  private pitch = 0; // Vertical look angle (radians)
  private readonly minPitch = -1.18; // ~-68 degrees (look down)
  private readonly maxPitch = 1.05; // ~+60 degrees (look up)

  // Head bobbing
  private headBobPhase = 0;
  private headBobAmount = 0;

  // Pointer lock state
  private isPointerLocked = false;
  private domElement: HTMLElement;

  // Cached math structures
  private readonly currentPos = new THREE.Vector3();
  private readonly targetPos = new THREE.Vector3();
  private readonly currentLookAt = new THREE.Vector3();
  private readonly targetLookAt = new THREE.Vector3();
  private readonly raycaster = new THREE.Raycaster();
  private readonly forwardDir = new THREE.Vector3();

  // Mouse delta tracking for viewmodel sway
  private lastDeltaX = 0;
  private lastDeltaY = 0;

  constructor(
    private camera: THREE.PerspectiveCamera,
    domElement: HTMLElement,
    config: FpvCameraConfig = {}
  ) {
    this.domElement = domElement;

    this.isoHeight = config.isoHeight ?? 310;
    this.isoDepthOffset = config.isoDepthOffset ?? 318;
    this.isoSideOffset = config.isoSideOffset ?? 50;
    this.isoFov = config.isoFov ?? 44;

    this.fpvFov = config.fpvFov ?? 75;
    this.fpvEyeHeight = config.fpvEyeHeight ?? 26;
    this.mouseSensitivity = config.mouseSensitivity ?? 0.0022;
    this.transitionDuration = config.transitionDurationSec ?? 0.32;

    this.bindPointerEvents();
  }

  private bindPointerEvents(): void {
    document.addEventListener("pointerlockchange", () => {
      this.isPointerLocked = document.pointerLockElement === this.domElement;
    });

    window.addEventListener("mousemove", (e: MouseEvent) => {
      if (this.mode !== "fpv") return;

      let dx = 0;
      let dy = 0;

      if (this.isPointerLocked) {
        dx = e.movementX || 0;
        dy = e.movementY || 0;
      } else if (e.buttons === 1 || e.buttons === 2) {
        // Fallback: mouse drag aims if pointer lock was declined
        dx = e.movementX || 0;
        dy = e.movementY || 0;
      }

      if (dx !== 0 || dy !== 0) {
        this.applyMouseDelta(dx, dy);
      }
    });
  }

  requestPointerLock(): void {
    if (this.mode === "fpv" && !this.isPointerLocked && this.domElement.requestPointerLock) {
      this.domElement.requestPointerLock();
    }
  }

  exitPointerLock(): void {
    if (document.pointerLockElement && document.exitPointerLock) {
      document.exitPointerLock();
    }
  }

  getMode(): ViewMode {
    return this.mode;
  }

  isFpv(): boolean {
    return this.mode === "fpv";
  }

  setMode(mode: ViewMode): void {
    if (this.mode === mode) return;
    this.previousMode = this.mode;
    this.mode = mode;
    this.transitionT = 0;

    if (mode === "fpv") {
      this.requestPointerLock();
    } else {
      this.exitPointerLock();
    }
  }

  toggleMode(): ViewMode {
    const next = this.mode === "isometric" ? "fpv" : "isometric";
    this.setMode(next);
    return next;
  }

  applyMouseDelta(dx: number, dy: number): void {
    this.lastDeltaX = dx;
    this.lastDeltaY = dy;

    this.yaw -= dx * this.mouseSensitivity;
    // Normalize yaw between -PI and PI
    this.yaw = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw));

    this.pitch -= dy * this.mouseSensitivity;
    this.pitch = THREE.MathUtils.clamp(this.pitch, this.minPitch, this.maxPitch);
  }

  consumeMouseDelta(): { dx: number; dy: number } {
    const res = { dx: this.lastDeltaX, dy: this.lastDeltaY };
    this.lastDeltaX = 0;
    this.lastDeltaY = 0;
    return res;
  }

  getYaw(): number {
    return this.yaw;
  }

  getPitch(): number {
    return this.pitch;
  }

  /**
   * Sets the camera yaw towards a specific world facing direction vector.
   */
  setFacing(facingX: number, facingZ: number): void {
    if (Math.hypot(facingX, facingZ) > 0.05) {
      this.yaw = Math.atan2(facingX, -facingZ);
    }
  }

  /**
   * Transforms WASD input (screen/grid space) to world movement relative to camera yaw.
   */
  getMovementVector(inputX: number, inputZ: number): { x: number; z: number } {
    if (this.mode === "isometric" || Math.hypot(inputX, inputZ) < 0.001) {
      return { x: inputX, z: inputZ };
    }

    // In FPV: W moves in forward direction (cos(pitch)*sin(yaw), -cos(pitch)*cos(yaw))
    // A strafes left, D strafes right
    const forwardX = Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = Math.sin(this.yaw);

    // inputZ: -1 is forward (KeyW), +1 is backward (KeyS)
    // inputX: -1 is left (KeyA), +1 is right (KeyD)
    const worldX = -inputZ * forwardX + inputX * rightX;
    const worldZ = -inputZ * forwardZ + inputX * rightZ;

    const len = Math.hypot(worldX, worldZ);
    if (len > 0.001) {
      return { x: worldX / len, z: worldZ / len };
    }
    return { x: 0, z: 0 };
  }

  /**
   * Computes ray and forward look vector from camera.
   */
  getForwardVector(): THREE.Vector3 {
    this.camera.getWorldDirection(this.forwardDir);
    return this.forwardDir;
  }

  /**
   * Projects an aim ray from camera through screen center (crosshair) or mouse cursor.
   * If aiming at an entity, returns the entity's location.
   * Otherwise projects onto ground plane y=0.
   */
  projectAimPoint(
    cursorNdc: THREE.Vector2 | null,
    entities: { id: string; x: number; z: number; radius: number; kind: string }[] = [],
    defaultRange = 320
  ): { x: number; y: number; hitEntityId?: string } {
    const ndc = cursorNdc ?? new THREE.Vector2(0, 0);
    this.raycaster.setFromCamera(ndc, this.camera);
    const ray = this.raycaster.ray;

    // 1. In FPV, test direct ray collision against enemies within view
    if (this.mode === "fpv") {
      let closestHitDist = Infinity;
      let closestHitEntity: { id: string; x: number; z: number } | null = null;

      for (const ent of entities) {
        if (ent.kind === "hero") continue; // Don't target friendly heroes

        // Ray to sphere intersection test
        const center = new THREE.Vector3(ent.x, 20, ent.z);
        const radius = Math.max(18, ent.radius * 1.15);
        const oc = center.clone().sub(ray.origin);
        const proj = oc.dot(ray.direction);

        if (proj > 0) {
          const perpSq = oc.lengthSq() - proj * proj;
          if (perpSq <= radius * radius) {
            const hitDist = proj - Math.sqrt(radius * radius - perpSq);
            if (hitDist > 0 && hitDist < closestHitDist) {
              closestHitDist = hitDist;
              closestHitEntity = ent;
            }
          }
        }
      }

      if (closestHitEntity) {
        return {
          x: Math.round(closestHitEntity.x),
          y: Math.round(closestHitEntity.z),
          hitEntityId: closestHitEntity.id,
        };
      }
    }

    // 2. Intersect with ground plane y=0
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const intersect = ray.intersectPlane(groundPlane, new THREE.Vector3());

    if (intersect && ray.direction.y < -0.01) {
      return {
        x: Math.round(intersect.x),
        y: Math.round(intersect.z),
      };
    }

    // 3. Horizon / looking upward fallback: project forward along ground plane
    const camPos = this.camera.position;
    const horizLen = Math.hypot(ray.direction.x, ray.direction.z) || 1;
    const dirX = ray.direction.x / horizLen;
    const dirZ = ray.direction.z / horizLen;

    return {
      x: Math.round(camPos.x + dirX * defaultRange),
      y: Math.round(camPos.z + dirZ * defaultRange),
    };
  }

  /**
   * Main per-frame camera update.
   */
  update(
    dtSec: number,
    tSec: number,
    heroPos: { x: number; z: number } | undefined,
    isMoving: boolean,
    moveSpeed: number,
    trauma: number,
    fovPunch: number
  ): void {
    const targetHeroX = heroPos ? heroPos.x : 1280;
    const targetHeroZ = heroPos ? heroPos.z : 800;

    // Clamp hero focus inside arena map bounds
    const clampedX = THREE.MathUtils.clamp(
      targetHeroX,
      MAP_BOUNDS.minX + 120,
      MAP_BOUNDS.maxX - 120
    );
    const clampedZ = THREE.MathUtils.clamp(
      targetHeroZ,
      MAP_BOUNDS.minY + 100,
      MAP_BOUNDS.maxY - 80
    );

    // Update transition progress (smooth cubic ease)
    if (this.transitionT < 1.0) {
      this.transitionT = Math.min(1.0, this.transitionT + dtSec / this.transitionDuration);
    }
    const smoothT = THREE.MathUtils.smoothstep(this.transitionT, 0, 1);

    // Screenshake trauma
    const shakeMag = trauma * trauma * 18;
    const sx = (Math.random() - 0.5) * shakeMag;
    const sy = (Math.random() - 0.5) * shakeMag * 0.7;
    const sz = (Math.random() - 0.5) * shakeMag;

    // Head bobbing (in FPV)
    const targetBobAmount = this.mode === "fpv" && isMoving ? Math.min(1.2, moveSpeed) : 0;
    this.headBobAmount += (targetBobAmount - this.headBobAmount) * Math.min(1, dtSec * 10);
    if (this.headBobAmount > 0.01) {
      this.headBobPhase += dtSec * 12 * this.headBobAmount;
    }
    const headBobX = Math.cos(this.headBobPhase * 0.5) * 1.2 * this.headBobAmount;
    const headBobY = Math.abs(Math.sin(this.headBobPhase)) * 1.8 * this.headBobAmount;

    // 1. Calculate 2.5D Isometric target transform
    const isoCamX = clampedX + this.isoSideOffset;
    const isoCamY = this.isoHeight;
    const isoCamZ = clampedZ + this.isoDepthOffset;
    const isoLookX = clampedX;
    const isoLookY = 18;
    const isoLookZ = clampedZ - 12;

    // 2. Calculate FPV target transform
    const fpvCamX = clampedX + headBobX;
    const fpvCamY = this.fpvEyeHeight + headBobY;
    const fpvCamZ = clampedZ;

    // FPV look target (forward look vector from yaw and pitch)
    const cosPitch = Math.cos(this.pitch);
    const sinPitch = Math.sin(this.pitch);
    const sinYaw = Math.sin(this.yaw);
    const cosYaw = Math.cos(this.yaw);

    const lookDist = 120;
    const fpvLookX = fpvCamX + sinYaw * cosPitch * lookDist;
    const fpvLookY = fpvCamY + sinPitch * lookDist;
    const fpvLookZ = fpvCamZ - cosYaw * cosPitch * lookDist;

    // 3. Interpolate between Isometric and FPV based on current mode & transition
    let wantPosX: number, wantPosY: number, wantPosZ: number;
    let wantLookX: number, wantLookY: number, wantLookZ: number;
    let wantFov: number;

    if (this.mode === "fpv") {
      wantPosX = THREE.MathUtils.lerp(isoCamX, fpvCamX, smoothT);
      wantPosY = THREE.MathUtils.lerp(isoCamY, fpvCamY, smoothT);
      wantPosZ = THREE.MathUtils.lerp(isoCamZ, fpvCamZ, smoothT);

      wantLookX = THREE.MathUtils.lerp(isoLookX, fpvLookX, smoothT);
      wantLookY = THREE.MathUtils.lerp(isoLookY, fpvLookY, smoothT);
      wantLookZ = THREE.MathUtils.lerp(isoLookZ, fpvLookZ, smoothT);

      wantFov = THREE.MathUtils.lerp(this.isoFov, this.fpvFov, smoothT);
    } else {
      wantPosX = THREE.MathUtils.lerp(fpvCamX, isoCamX, smoothT);
      wantPosY = THREE.MathUtils.lerp(fpvCamY, isoCamY, smoothT);
      wantPosZ = THREE.MathUtils.lerp(fpvCamZ, isoCamZ, smoothT);

      wantLookX = THREE.MathUtils.lerp(fpvLookX, isoLookX, smoothT);
      wantLookY = THREE.MathUtils.lerp(fpvLookY, isoLookY, smoothT);
      wantLookZ = THREE.MathUtils.lerp(fpvLookZ, isoLookZ, smoothT);

      wantFov = THREE.MathUtils.lerp(this.fpvFov, this.isoFov, smoothT);
    }

    // Apply trauma shake
    wantPosX += sx;
    wantPosY += sy;
    wantPosZ += sz;

    // Apply FOV punch
    const targetFov = wantFov - fovPunch;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 0.28);
      this.camera.updateProjectionMatrix();
    }

    // Set camera position & lookAt
    this.camera.position.set(wantPosX, wantPosY, wantPosZ);
    this.camera.lookAt(wantLookX, wantLookY, wantLookZ);
  }

  destroy(): void {
    this.exitPointerLock();
  }
}
