/**
 * FpvCrosshair.ts
 * Retro-gothic dynamic HUD crosshair for First-Person Perspective (FPV) mode.
 * Features dynamic bloom spread, enemy lock-on highlight, and critical hit markers.
 */

export class FpvCrosshair {
  private container: HTMLDivElement;
  private reticleRoot: HTMLDivElement;
  private centerDot: HTMLDivElement;
  private topTick: HTMLDivElement;
  private bottomTick: HTMLDivElement;
  private leftTick: HTMLDivElement;
  private rightTick: HTMLDivElement;
  private targetPip: HTMLDivElement;
  private hitmarker: HTMLDivElement;

  private visible = false;
  private spread = 12; // Base spread in pixels
  private targetSpread = 12;
  private isTargetingEnemy = false;
  private hitUntil = 0;
  private isCritHit = false;

  constructor(parent: HTMLElement) {
    this.container = document.createElement("div");
    this.container.style.cssText = `
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      pointer-events: none;
      z-index: 12;
      opacity: 0;
      transition: opacity 0.22s ease-out;
      width: 80px;
      height: 80px;
      display: flex;
      align-items: center;
      justify-content: center;
    `;

    this.reticleRoot = document.createElement("div");
    this.reticleRoot.style.cssText = `
      position: relative;
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
    `;

    // Center precision pip (3x3px bone white / brass)
    this.centerDot = document.createElement("div");
    this.centerDot.style.cssText = `
      position: absolute;
      width: 4px;
      height: 4px;
      background: #f0e5d0;
      border: 1px solid #090e14;
      border-radius: 50%;
      box-shadow: 0 0 4px rgba(196, 163, 114, 0.6);
      transition: background 0.15s, transform 0.15s;
    `;

    // 4 directional brackets / ticks
    const tickStyle = `
      position: absolute;
      background: #c4a372;
      box-shadow: 0 0 3px rgba(0,0,0,0.8), 0 0 6px rgba(196, 163, 114, 0.4);
      transition: background 0.15s, box-shadow 0.15s;
    `;

    this.topTick = document.createElement("div");
    this.topTick.style.cssText = tickStyle + "width: 2px; height: 7px; top: 22px; left: calc(50% - 1px);";

    this.bottomTick = document.createElement("div");
    this.bottomTick.style.cssText = tickStyle + "width: 2px; height: 7px; bottom: 22px; left: calc(50% - 1px);";

    this.leftTick = document.createElement("div");
    this.leftTick.style.cssText = tickStyle + "width: 7px; height: 2px; left: 22px; top: calc(50% - 1px);";

    this.rightTick = document.createElement("div");
    this.rightTick.style.cssText = tickStyle + "width: 7px; height: 2px; right: 22px; top: calc(50% - 1px);";

    // Target lock indicator pip (appears when aiming directly at an enemy)
    this.targetPip = document.createElement("div");
    this.targetPip.style.cssText = `
      position: absolute;
      width: 14px;
      height: 14px;
      border: 1px solid #e76a58;
      transform: rotate(45deg) scale(0);
      opacity: 0;
      transition: transform 0.18s cubic-bezier(0.18, 0.89, 0.32, 1.28), opacity 0.18s;
      box-shadow: 0 0 8px rgba(231, 106, 88, 0.6);
    `;

    // Hit marker (4 diagonal ticks forming an X)
    this.hitmarker = document.createElement("div");
    this.hitmarker.style.cssText = `
      position: absolute;
      width: 20px;
      height: 20px;
      opacity: 0;
      pointer-events: none;
      transform: scale(0.85);
      transition: opacity 0.12s ease-out, transform 0.12s cubic-bezier(0.18, 0.89, 0.32, 1.28);
    `;
    this.hitmarker.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 20 20" style="display:block;">
        <line x1="4" y1="4" x2="8" y2="8" stroke="#ffffff" stroke-width="2" stroke-linecap="round" />
        <line x1="16" y1="4" x2="12" y2="8" stroke="#ffffff" stroke-width="2" stroke-linecap="round" />
        <line x1="4" y1="16" x2="8" y2="12" stroke="#ffffff" stroke-width="2" stroke-linecap="round" />
        <line x1="16" y1="16" x2="12" y2="12" stroke="#ffffff" stroke-width="2" stroke-linecap="round" />
      </svg>
    `;

    this.reticleRoot.append(
      this.centerDot,
      this.topTick,
      this.bottomTick,
      this.leftTick,
      this.rightTick,
      this.targetPip,
      this.hitmarker
    );
    this.container.appendChild(this.reticleRoot);
    parent.appendChild(this.container);
  }

  setVisible(show: boolean): void {
    this.visible = show;
    this.container.style.opacity = show ? "1" : "0";
  }

  isVisible(): boolean {
    return this.visible;
  }

  setTargeting(isTargeting: boolean, isBoss = false): void {
    if (this.isTargetingEnemy === isTargeting) return;
    this.isTargetingEnemy = isTargeting;

    const accentColor = isTargeting ? (isBoss ? "#f6b356" : "#e76a58") : "#c4a372";
    const dotColor = isTargeting ? "#ff4d42" : "#f0e5d0";

    this.topTick.style.background = accentColor;
    this.bottomTick.style.background = accentColor;
    this.leftTick.style.background = accentColor;
    this.rightTick.style.background = accentColor;

    this.centerDot.style.background = dotColor;
    this.centerDot.style.boxShadow = isTargeting
      ? `0 0 6px ${accentColor}`
      : "0 0 4px rgba(196, 163, 114, 0.6)";

    if (isTargeting) {
      this.targetPip.style.borderColor = accentColor;
      this.targetPip.style.boxShadow = `0 0 8px ${accentColor}`;
      this.targetPip.style.opacity = "1";
      this.targetPip.style.transform = "rotate(45deg) scale(1)";
    } else {
      this.targetPip.style.opacity = "0";
      this.targetPip.style.transform = "rotate(45deg) scale(0)";
    }
  }

  triggerRecoil(intensity = 1.0): void {
    this.spread = Math.min(36, this.spread + 14 * intensity);
  }

  triggerHit(crit = false): void {
    this.hitUntil = performance.now() + 160;
    this.isCritHit = crit;

    const strokeCol = crit ? "#f6b356" : "#ffffff";
    const lines = this.hitmarker.querySelectorAll("line");
    lines.forEach((l) => l.setAttribute("stroke", strokeCol));

    this.hitmarker.style.opacity = "1";
    this.hitmarker.style.transform = crit ? "scale(1.25)" : "scale(1.05)";
  }

  update(dtSec: number, isMoving: boolean, isAttacking: boolean): void {
    if (!this.visible) return;

    // Determine target spread
    if (isAttacking) {
      this.targetSpread = 24;
    } else if (isMoving) {
      this.targetSpread = 18;
    } else if (this.isTargetingEnemy) {
      this.targetSpread = 9; // Focus lock tightens reticle
    } else {
      this.targetSpread = 12; // Base resting spread
    }

    // Smoothly interpolate current spread
    this.spread += (this.targetSpread - this.spread) * Math.min(1, dtSec * 16);

    // Apply offset to ticks
    const s = Math.round(this.spread);
    this.topTick.style.top = `${40 - s - 7}px`;
    this.bottomTick.style.bottom = `${40 - s - 7}px`;
    this.leftTick.style.left = `${40 - s - 7}px`;
    this.rightTick.style.right = `${40 - s - 7}px`;

    // Hitmarker timer
    if (this.hitUntil > 0 && performance.now() > this.hitUntil) {
      this.hitUntil = 0;
      this.hitmarker.style.opacity = "0";
      this.hitmarker.style.transform = "scale(0.85)";
    }
  }

  destroy(): void {
    this.container.remove();
  }
}
