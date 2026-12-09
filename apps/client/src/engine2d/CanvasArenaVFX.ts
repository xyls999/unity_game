/**
 * CanvasArenaVFX.ts - Production 2D Canvas Visual Effects Engine for CanvasArena
 *
 * Implements high-performance procedural visual effects:
 * 1. Warrior: Massive golden crescent arc slash wave & heavy hammer ground shockwave with flying golden embers
 * 2. Assassin: Blazing neon-purple double X-slits with shadow afterimage trail & violet cross glint
 * 3. Ranger: Piercing supersonic sniper bolt with concentric sonic boom rings & wind cavitation lines
 * 4. Mage: Blazing arcane fire sphere with trailing embers & giant apocalyptic plasma fireball explosion
 * 5. Perfect Dodge: Exaggerated bullet time warp circle, bobbing '?' question mark & class stamina pips
 */

export const TAU = Math.PI * 2;

// --- Mathematical & Easing Utilities ---
export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeOutQuad(t: number): number {
  return 1 - (1 - t) * (1 - t);
}

export function easeInQuad(t: number): number {
  return t * t;
}

export function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

// Pseudo-random deterministic hash for reproducible procedural variations
export function vfxHash(n: number): number {
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

// Helper: draw regular polygon
export function drawPolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  sides: number,
  rot = 0
): void {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const angle = rot + (i * TAU) / sides;
    const px = cx + Math.cos(angle) * radius;
    const py = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

// Helper: draw 4-pointed star spark
export function drawSparkStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  rot = 0
): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = rot + (i * Math.PI) / 4;
    const r = i % 2 === 0 ? rOuter : rInner;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

// ============================================================================
// 1. ASSASSIN VISUAL EFFECTS
// ============================================================================

export interface PhantomGhost {
  x: number;
  y: number;
  face: number;
  age: number;
  maxAge: number;
}

/**
 * 1.1 Assassin Stealth Aura (Translucent Phantom Silhouette & Shadow Trail)
 * Draws:
 * - Trailing phantom silhouettes (motion afterimages) with chromatic void blur
 * - Shimmering void shadow pool at feet
 * - Orbiting ethereal abyssal smoke wisps
 * - Translucent silhouette aura with pulsing violet rim
 */
export function drawAssassinStealthAura(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  facing: number,
  t: number,
  ghosts: PhantomGhost[] = []
): void {
  ctx.save();

  // A. Trailing Phantom Silhouettes (Motion Afterimages)
  for (let idx = 0; idx < ghosts.length; idx++) {
    const g = ghosts[idx];
    const progress = g.age / g.maxAge;
    const gAlpha = Math.max(0, (1 - progress) * 0.55);
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.scale(g.face < 0 ? -1 : 1, 1);
    ctx.globalAlpha = gAlpha;

    // Chromatic shadow silhouette (Abyssal violet with hot magenta rim)
    ctx.fillStyle = idx % 2 === 0 ? '#3b0764' : '#581c87';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.5, w * (0.44 + progress * 0.1), h * (0.5 + progress * 0.08), 0, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 1.8 * (1 - progress);
    ctx.stroke();

    // Abyssal smoke puff trailing from ghost
    const puffA = progress * TAU + idx;
    ctx.fillStyle = 'rgba(192, 132, 252, 0.35)';
    ctx.beginPath();
    ctx.arc(Math.cos(puffA) * (w * 0.2), -h * 0.45 - progress * 16, 4 * (1 - progress), 0, TAU);
    ctx.fill();

    ctx.restore();
  }

  ctx.translate(x, y);

  // B. Ground Distortion Void Pool
  const poolPulse = 0.85 + 0.15 * Math.sin(t * 6);
  const grad = ctx.createRadialGradient(0, -2, 4, 0, -2, w * 0.72 * poolPulse);
  grad.addColorStop(0, 'rgba(88, 28, 135, 0.75)');
  grad.addColorStop(0.45, 'rgba(147, 51, 234, 0.4)');
  grad.addColorStop(0.8, 'rgba(30, 10, 60, 0.2)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, -2, w * 0.72 * poolPulse, h * 0.2 * poolPulse, 0, 0, TAU);
  ctx.fill();

  // C. Ethereal Rising Void Smoke Wisps (8 procedural particles)
  for (let i = 0; i < 8; i++) {
    const seed = i * 1.618;
    const wispLife = 0.85;
    const wispAge = (t * 0.95 + seed) % wispLife;
    const wk = wispAge / wispLife;
    const orbitAngle = seed * 3 + t * 4.2;
    const orbitRx = w * 0.4;
    const orbitRy = h * 0.15;
    const wx = Math.cos(orbitAngle) * orbitRx + Math.sin(t * 8 + i) * 3;
    const wy = -h * 0.35 + Math.sin(orbitAngle) * orbitRy - wk * (h * 0.6);

    const wispAlpha = Math.sin(wk * Math.PI) * 0.65;
    const wispSize = (5.0 - wk * 2.8);

    ctx.fillStyle = i % 2 === 0 ? `rgba(216, 180, 254, ${wispAlpha})` : `rgba(244, 114, 182, ${wispAlpha})`;
    ctx.beginPath();
    ctx.ellipse(wx, wy, wispSize, wispSize * 1.5, -0.2, 0, TAU);
    ctx.fill();
  }

  // D. Pulsing Void Silhouette Shimmer (Subtle outer contour)
  const auraPulse = 0.5 + 0.5 * Math.sin(t * 8);
  ctx.strokeStyle = `rgba(168, 85, 247, ${0.4 + 0.35 * auraPulse})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.5, w * 0.46 + auraPulse * 3, h * 0.52 + auraPulse * 2, 0, 0, TAU);
  ctx.stroke();

  ctx.restore();
}

/**
 * 1.2 Blazing Neon-Purple Double X-Slits with Shadow Afterimage Trail and Violet Cross Glint
 * High-speed dual-blade cross slash executed with maximum impact:
 * - Staggered curved razor slashes (Slash 1 & Slash 2) in electric neon-purple & hot magenta
 * - Trailing shadow phantom afterimages & sliced speed lines along blade trajectories
 * - Searing pure white razor edge with multi-tier glow
 * - Anamorphic violet cross glint with rotating star flare & central diamond core
 * - 16 high-speed ejected violet soul needles & crystal blood shards
 */
export function drawAssassinDaggerXSlits(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: number,
  len: number,
  age: number,
  life = 0.34
): void {
  const k = clamp(age / life, 0, 1);
  if (k >= 1) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(dir);

  const easeK = easeOutQuad(k);
  const strokeAlpha = Math.max(0, 1 - Math.pow(k, 1.35));
  const span = len * 0.62;
  const cx = len * 0.5;

  // Render a curved razor slash with shadow afterimages and multi-tier neon glow
  const drawSlashBlade = (
    x1: number, y1: number, x2: number, y2: number,
    ctrlX: number, ctrlY: number,
    alphaMult: number,
    isSecondSlash: boolean
  ) => {
    ctx.save();
    ctx.globalAlpha = strokeAlpha * alphaMult;

    // A. Shadow Afterimage Trail (3 ghost silhouettes lagging behind the cut)
    for (let g = 1; g <= 3; g++) {
      const gLag = g * 0.08;
      const gAlpha = Math.max(0, (1 - easeK) * (0.35 - g * 0.08));
      if (gAlpha <= 0) continue;

      const offsetDist = g * (isSecondSlash ? -7 : 7);
      ctx.save();
      ctx.globalAlpha = gAlpha * alphaMult;

      // Dark void shadow phantom ribbon
      ctx.strokeStyle = g === 1 ? '#581c87' : '#3b0764';
      ctx.lineWidth = (16 - g * 3) * (1 - easeK * 0.5);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1 + offsetDist * 0.5, y1 - offsetDist);
      ctx.quadraticCurveTo(ctrlX + offsetDist, ctrlY - offsetDist * 0.5, x2 + offsetDist * 0.5, y2 + offsetDist);
      ctx.stroke();

      // Trailing abyssal smoke wisps
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([8, 12]);
      ctx.beginPath();
      ctx.moveTo(x1 + offsetDist, y1);
      ctx.quadraticCurveTo(ctrlX + offsetDist * 1.5, ctrlY, x2 + offsetDist, y2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // B. Multi-Tier Blazing Neon-Purple & Violet Blade
    // 1. Outer Deep Abyssal Glow
    ctx.strokeStyle = '#7e22ce';
    ctx.lineWidth = 16 * (1 - easeK * 0.55);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(ctrlX, ctrlY, x2, y2);
    ctx.stroke();

    // 2. Electric Neon-Purple Body
    ctx.strokeStyle = '#c026d3';
    ctx.lineWidth = 8.5 * (1 - easeK * 0.45);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(ctrlX, ctrlY, x2, y2);
    ctx.stroke();

    // 3. Searing Hot Magenta Ribbon
    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = 4.2 * (1 - easeK * 0.4);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(ctrlX, ctrlY, x2, y2);
    ctx.stroke();

    // 4. Razor-Sharp Pure White Core
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.0 * (1 - easeK * 0.35);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(ctrlX, ctrlY, x2, y2);
    ctx.stroke();

    ctx.restore();
  };

  // Slash 1: Top-Left to Bottom-Right
  const s1Prog = clamp(k / 0.72, 0, 1);
  const x1Start = cx - span * 0.65;
  const y1Start = -span * 0.75;
  const x1End = cx + span * 0.65;
  const y1End = span * 0.75;
  const curX1 = mix(x1Start, x1End, s1Prog);
  const curY1 = mix(y1Start, y1End, s1Prog);
  drawSlashBlade(x1Start, y1Start, curX1, curY1, cx + 16, 0, 1.0, false);

  // Slash 2: Bottom-Left to Top-Right (Snappy staggered delay)
  if (k > 0.05) {
    const s2Prog = clamp((k - 0.05) / 0.72, 0, 1);
    const x2Start = cx - span * 0.65;
    const y2Start = span * 0.75;
    const x2End = cx + span * 0.65;
    const y2End = -span * 0.75;
    const curX2 = mix(x2Start, x2End, s2Prog);
    const curY2 = mix(y2Start, y2End, s2Prog);
    drawSlashBlade(x2Start, y2Start, curX2, curY2, cx - 16, 0, 0.96, true);
  }

  // C. Violet Cross Glint (Anamorphic Star Flare at Slash Intersection)
  if (k > 0.08 && k < 0.8) {
    const glintK = (k - 0.08) / 0.72;
    const glintAlpha = Math.sin(glintK * Math.PI);
    const baseR = 24 * (1 - glintK * 0.45);

    ctx.save();
    ctx.translate(cx, 0);
    ctx.globalAlpha = glintAlpha;

    // 1. Ultra-Wide Horizontal Anamorphic Spire
    const horizW = len * 1.8 * (1 - glintK * 0.3);
    const horizGrad = ctx.createLinearGradient(-horizW * 0.5, 0, horizW * 0.5, 0);
    horizGrad.addColorStop(0, 'rgba(232, 121, 249, 0)');
    horizGrad.addColorStop(0.3, 'rgba(216, 180, 254, 0.6)');
    horizGrad.addColorStop(0.5, '#ffffff');
    horizGrad.addColorStop(0.7, 'rgba(216, 180, 254, 0.6)');
    horizGrad.addColorStop(1, 'rgba(232, 121, 249, 0)');
    ctx.fillStyle = horizGrad;
    ctx.fillRect(-horizW * 0.5, -2.5, horizW, 5);

    // 2. Vertical Anamorphic Spire
    const vertH = len * 1.1 * (1 - glintK * 0.3);
    const vertGrad = ctx.createLinearGradient(0, -vertH * 0.5, 0, vertH * 0.5);
    vertGrad.addColorStop(0, 'rgba(232, 121, 249, 0)');
    vertGrad.addColorStop(0.3, 'rgba(216, 180, 254, 0.5)');
    vertGrad.addColorStop(0.5, '#ffffff');
    vertGrad.addColorStop(0.7, 'rgba(216, 180, 254, 0.5)');
    vertGrad.addColorStop(1, 'rgba(232, 121, 249, 0)');
    ctx.fillStyle = vertGrad;
    ctx.fillRect(-2, -vertH * 0.5, 4, vertH);

    // 3. 45-Degree Diagonal Rotating Diamond Spark Star
    ctx.fillStyle = '#ffffff';
    drawSparkStar(ctx, 0, 0, baseR, baseR * 0.25, Math.PI / 4 + k * 4);
    ctx.fill();

    ctx.fillStyle = '#e879f9';
    drawSparkStar(ctx, 0, 0, baseR * 1.5, baseR * 0.15, -k * 3);
    ctx.fill();

    // 4. Central Searing Corona Disc
    const coreGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, 14);
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.4, '#f0abfc');
    coreGrad.addColorStop(0.8, '#a855f7');
    coreGrad.addColorStop(1, 'rgba(126, 34, 206, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, TAU);
    ctx.fill();

    ctx.restore();
  }

  // D. Ejected Violet Soul Needles & Crystal Shards (16 high-speed flecks)
  for (let i = 0; i < 16; i++) {
    const seed = i * 1.93;
    const shardAngle = (i % 2 === 0 ? -1 : 1) * (0.65 + (i * 0.14)) + (i * 0.12);
    const throwDist = (len * 0.35) + easeK * (len * 0.65 + (i % 4) * 12);
    const sx = cx + Math.cos(shardAngle) * throwDist;
    const sy = Math.sin(shardAngle) * throwDist * 0.55;
    const sAlpha = Math.max(0, (1 - easeK) * 0.9);
    const sz = i % 3 === 0 ? 3.5 : 2.5;

    ctx.save();
    ctx.globalAlpha = sAlpha;
    ctx.fillStyle = i % 3 === 0 ? '#ffffff' : (i % 2 === 0 ? '#f0abfc' : '#c084fc');
    ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);

    // Fine directional speed streak for each shard
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - Math.cos(shardAngle) * 8, sy - Math.sin(shardAngle) * 5);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

// ============================================================================
// 2. RANGER VISUAL EFFECTS
// ============================================================================

/**
 * 2.1 Ranger Briar/Explosive Trap on the Ground
 * Handles both:
 * - Armed / Primed State: Floor-flattened bramble ring with barbed thorns and ticking runic core
 * - Triggered / Rupture State: Violent expanding thorny explosion, splinter shrapnel, and shockwave
 */
export function drawRangerBriarExplosiveTrap(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  isExplosive: boolean,
  isTriggered: boolean,
  age: number,
  life: number,
  t: number
): void {
  ctx.save();
  ctx.translate(x, y);

  // Isometric ground plane flattening ratio
  ctx.scale(1, 0.48);

  const k = clamp(age / life, 0, 1);

  if (!isTriggered) {
    // --- PRIMED / ARMED STATE ---
    // A. Soft Floor Grounding Shadow
    ctx.fillStyle = 'rgba(10, 15, 20, 0.5)';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.05, 0, TAU);
    ctx.fill();

    // B. Interlocking Thorny Bramble Ring (16 barbed thorns)
    ctx.strokeStyle = isExplosive ? '#b45309' : '#3f6212';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    const thorns = 16;
    for (let i = 0; i <= thorns; i++) {
      const a = (i * TAU) / thorns;
      const rMod = radius * (1.0 + (i % 2 === 0 ? 0.12 : -0.06));
      const px = Math.cos(a) * rMod;
      const py = Math.sin(a) * rMod;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    // Barbed Thorn Hooks
    ctx.fillStyle = isExplosive ? '#f59e0b' : '#65a30d';
    for (let i = 0; i < thorns; i++) {
      const a = (i * TAU) / thorns;
      const r1 = radius * 1.02;
      const r2 = radius * 1.25;
      const hookAngle = a + 0.35;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.lineTo(Math.cos(hookAngle) * r2, Math.sin(hookAngle) * r2);
      ctx.lineTo(Math.cos(a + 0.1) * (r1 * 0.95), Math.sin(a + 0.1) * (r1 * 0.95));
      ctx.fill();
    }

    // C. Spinning Inner Tripwire Rune Dial
    ctx.save();
    ctx.rotate(t * 0.75);
    ctx.strokeStyle = isExplosive ? '#f59e0b' : '#a3e635';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.65, 0, TAU);
    ctx.stroke();
    ctx.restore();

    // D. Central Explosive Core / Poison Spore Pod
    const corePulse = 0.6 + 0.4 * Math.sin(t * 7);
    const coreColor = isExplosive ? '#ef4444' : '#84cc16';
    const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, radius * 0.45);
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.35, coreColor);
    coreGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, radius * (0.35 + corePulse * 0.08), 0, TAU);
    ctx.fill();

    // Trigger Warning Peripheral Dots (8 perimeter trip-sensors)
    for (let i = 0; i < 8; i++) {
      const dotA = (i * TAU) / 8 + t * 0.5;
      const dotX = Math.cos(dotA) * (radius * 0.88);
      const dotY = Math.sin(dotA) * (radius * 0.88);
      ctx.fillStyle = isExplosive ? '#fbbf24' : '#bef264';
      ctx.fillRect(dotX - 1.5, dotY - 1.5, 3, 3);
    }
  } else {
    // --- TRIGGERED / EXPLOSION RUPTURE STATE ---
    const ruptureK = easeOutCubic(k);
    const fade = Math.max(0, 1 - k);

    // A. Expanding Blast Wave Shock Ring
    ctx.strokeStyle = isExplosive ? '#f59e0b' : '#84cc16';
    ctx.lineWidth = 6 * (1 - k);
    ctx.globalAlpha = fade;
    ctx.beginPath();
    ctx.arc(0, 0, radius * (0.4 + ruptureK * 1.3), 0, TAU);
    ctx.stroke();

    // B. Violent Erupting Thorn Spikes (12 radial spears)
    const spikeCount = 12;
    for (let i = 0; i < spikeCount; i++) {
      const sa = (i * TAU) / spikeCount + (i * 0.1);
      const innerR = radius * (0.2 + ruptureK * 0.4);
      const outerR = radius * (0.5 + ruptureK * 1.1 + (i % 3) * 0.2);
      ctx.strokeStyle = isExplosive ? '#ea580c' : '#4d7c0f';
      ctx.lineWidth = 3.5 * (1 - k * 0.8);
      ctx.beginPath();
      ctx.moveTo(Math.cos(sa) * innerR, Math.sin(sa) * innerR);
      ctx.lineTo(Math.cos(sa) * outerR, Math.sin(sa) * outerR);
      ctx.stroke();

      // Sharp arrowhead barb at spike tip
      ctx.fillStyle = isExplosive ? '#fef08a' : '#d9f99d';
      ctx.beginPath();
      ctx.arc(Math.cos(sa) * outerR, Math.sin(sa) * outerR, 3 * (1 - k * 0.5), 0, TAU);
      ctx.fill();
    }

    // C. Flying Wood Splinters / Shrapnel Debris (14 flying particles)
    for (let i = 0; i < 14; i++) {
      const partA = i * 2.4;
      const partDist = radius * ruptureK * (1.1 + (i % 4) * 0.25);
      const px = Math.cos(partA) * partDist;
      const py = Math.sin(partA) * partDist;
      ctx.fillStyle = isExplosive ? '#fbbf24' : '#bef264';
      ctx.fillRect(px - 2, py - 2, 4 * (1 - k * 0.5), 4 * (1 - k * 0.5));
    }
  }

  ctx.restore();
}

/**
 * 2.2 Ranger Piercing Supersonic Sniper Bolt with Concentric Sonic Boom Rings and Wind Cavitation Lines
 * Ultra-high-velocity piercing sniper bolt:
 * - Hyper-concentrated solar-gold / platinum-white needle core with high-intensity plasma wake
 * - Multiple Mach nodes with concentric sonic boom rings & expanding Mach cones
 * - Dual counter-twisting helical wind cavitation filaments & 6 parallel cavitation wake streaks
 * - Extreme puncture starburst at the needle head with piercing forward needle sparks
 */
export function drawRangerSniperBoltSonicBoom(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  dir: number,
  length: number,
  age: number,
  life = 0.42
): void {
  const k = clamp(age / life, 0, 1);
  if (k >= 1) return;

  ctx.save();
  ctx.translate(startX, startY);
  ctx.rotate(dir);

  const easeK = easeOutQuad(k);
  const boltHeadX = Math.min(length, easeK * length * 2.3);
  const fade = Math.max(0, 1 - Math.pow(k, 1.25));
  ctx.globalAlpha = fade;

  // 1. Concentrated Golden Tracer Beam & Radiant Halo
  const beamGrad = ctx.createLinearGradient(0, -14, 0, 14);
  beamGrad.addColorStop(0, 'rgba(245, 158, 11, 0)');
  beamGrad.addColorStop(0.3, 'rgba(251, 191, 36, 0.45)');
  beamGrad.addColorStop(0.5, 'rgba(254, 240, 138, 0.85)');
  beamGrad.addColorStop(0.7, 'rgba(251, 191, 36, 0.45)');
  beamGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = beamGrad;
  ctx.fillRect(0, -12, boltHeadX, 24);

  // Intense White Core Line with Aerodynamic Needle Apex
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4.0 * (1 - k * 0.45);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(boltHeadX, 0);
  ctx.stroke();

  // Secondary Platinum Ribbon
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(boltHeadX, 0);
  ctx.stroke();

  // 2. Concentric Sonic Boom Rings & Mach Cones along the Flight Path
  const conePositions = [0.22, 0.52, 0.82];
  for (let i = 0; i < conePositions.length; i++) {
    const coneApexX = length * conePositions[i];
    if (coneApexX > boltHeadX) continue;

    const nodeDist = boltHeadX - coneApexX;
    const coneAge = clamp(nodeDist / (length * 0.38), 0, 1);
    const nodeAlpha = Math.max(0, (1 - coneAge) * 0.95);

    ctx.save();
    ctx.translate(coneApexX, 0);
    ctx.globalAlpha = fade * nodeAlpha;

    // A. Concentric Sonic Boom Rings (3 transverse expanding elliptical pressure rings)
    for (let r = 1; r <= 3; r++) {
      const ringAge = clamp(coneAge * 1.2 - r * 0.12, 0, 1);
      if (ringAge <= 0) continue;

      const ringRx = (10 + ringAge * 32) * (r * 0.45 + 0.55);
      const ringRy = (22 + ringAge * 52) * (r * 0.45 + 0.55);

      // Expanding pressure wave stroke
      ctx.strokeStyle = r === 1 ? '#ffffff' : (r === 2 ? '#fbbf24' : '#fef08a');
      ctx.lineWidth = (3.2 - r * 0.7) * (1 - ringAge);
      ctx.beginPath();
      ctx.ellipse(0, 0, ringRx * 0.4, ringRy, 0, 0, TAU);
      ctx.stroke();

      // Atmospheric shock compression fill on inner disc
      if (r === 1) {
        const ringFill = ctx.createRadialGradient(0, 0, 0, 0, 0, ringRy);
        ringFill.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
        ringFill.addColorStop(0.6, 'rgba(251, 191, 36, 0.25)');
        ringFill.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = ringFill;
        ctx.beginPath();
        ctx.ellipse(0, 0, ringRx * 0.4, ringRy, 0, 0, TAU);
        ctx.fill();
      }
    }

    // B. Parabolic Mach Shockwave Wavefront
    const coneW = 32 + coneAge * 50;
    const coneLen = 36 + coneAge * 45;
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.6 * (1 - coneAge * 0.55);
    ctx.beginPath();
    ctx.moveTo(-coneLen, -coneW);
    ctx.quadraticCurveTo(10, 0, -coneLen, coneW);
    ctx.stroke();

    // Inner shock refraction fill
    const shockGrad = ctx.createLinearGradient(-coneLen, 0, 10, 0);
    shockGrad.addColorStop(0, 'rgba(254, 240, 138, 0)');
    shockGrad.addColorStop(0.7, 'rgba(251, 191, 36, 0.25)');
    shockGrad.addColorStop(1, 'rgba(255, 255, 255, 0.5)');
    ctx.fillStyle = shockGrad;
    ctx.beginPath();
    ctx.moveTo(-coneLen, -coneW);
    ctx.quadraticCurveTo(10, 0, -coneLen, coneW);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  // 3. Wind Cavitation Lines
  // A. Dual Counter-Twisting Helical Wind Cavitation Filaments
  const helixStep = 12;
  const helixLen = boltHeadX * 0.95;

  // Filament 1
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let px = 0; px <= helixLen; px += helixStep) {
    const waveY = Math.sin(px * 0.08 - k * 35) * (8 * (1 - (px / Math.max(1, helixLen)) * 0.3));
    if (px === 0) ctx.moveTo(px, waveY);
    else ctx.lineTo(px, waveY);
  }
  ctx.stroke();

  // Filament 2 (Counter-phase)
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let px = 0; px <= helixLen; px += helixStep) {
    const waveY = Math.sin(px * 0.08 - k * 35 + Math.PI) * (8 * (1 - (px / Math.max(1, helixLen)) * 0.3));
    if (px === 0) ctx.moveTo(px, waveY);
    else ctx.lineTo(px, waveY);
  }
  ctx.stroke();

  // B. Parallel Vacuum Cavitation Wake Streaks (6 offset lines with air displacement dashes)
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 1.2;
  const offsets = [-18, -11, -5, 5, 11, 18];
  for (let i = 0; i < offsets.length; i++) {
    const off = offsets[i];
    ctx.setLineDash(i % 2 === 0 ? [18, 12] : [10, 8]);
    ctx.beginPath();
    ctx.moveTo(0, off);
    ctx.lineTo(boltHeadX * 0.92, off);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // C. High-Velocity Air Shear Displacement Particles (12 flecks)
  for (let s = 0; s < 12; s++) {
    const spX = (s / 11) * boltHeadX;
    const spY = (s % 2 === 0 ? 1 : -1) * (10 + (s % 4) * 4);
    ctx.fillStyle = s % 2 === 0 ? '#ffffff' : '#fbbf24';
    ctx.fillRect(spX, spY, 2.5, 2.5);
  }

  // 4. Piercing Head Impact Starburst & Forward Needle Sparks
  if (boltHeadX >= length * 0.75) {
    const headProg = clamp((boltHeadX - length * 0.75) / (length * 0.25), 0, 1);
    const starR = 24 * (1 - k * 0.65) * headProg;

    // 8-Point Piercing Diamond Star
    ctx.fillStyle = '#ffffff';
    drawSparkStar(ctx, boltHeadX, 0, starR, starR * 0.25, k * 6);
    ctx.fill();

    ctx.fillStyle = '#fbbf24';
    drawSparkStar(ctx, boltHeadX, 0, starR * 1.7, starR * 0.12, -k * 4);
    ctx.fill();

    // Directional Forward Needle Sparks
    for (let p = 0; p < 8; p++) {
      const pAngle = -0.55 + p * (1.1 / 7);
      const pDist = starR * (0.8 + (p % 3) * 0.4);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(boltHeadX, 0);
      ctx.lineTo(boltHeadX + Math.cos(pAngle) * pDist, Math.sin(pAngle) * pDist);
      ctx.stroke();
    }
  }

  ctx.restore();
}

// ============================================================================
// 3. MAGE VISUAL EFFECTS
// ============================================================================

/**
 * 3.1 Mage Channeled Continuous Beam Laser
 * High-energy multi-tick laser stream:
 * - Soft diffuse outer light column
 * - Dual counter-oscillating sine-wave plasma ribbons
 * - Solid high-density white/blue core
 * - Staff tip emitter rings & suction motes
 * - Impact splash disc with perpendicular flare and bouncing sparks
 */
export function drawMageChanneledContinuousBeam(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  t: number,
  intensity = 1.0
): void {
  const dx = endX - startX;
  const dy = endY - startY;
  const len = Math.hypot(dx, dy) || 1;
  const dir = Math.atan2(dy, dx);

  ctx.save();
  ctx.translate(startX, startY);
  ctx.rotate(dir);

  // A. Soft Outer Ambient Light Column
  const outerGrad = ctx.createLinearGradient(0, -28, 0, 28);
  outerGrad.addColorStop(0, 'rgba(59, 130, 246, 0)');
  outerGrad.addColorStop(0.5, `rgba(96, 165, 250, ${0.35 * intensity})`);
  outerGrad.addColorStop(1, 'rgba(59, 130, 246, 0)');
  ctx.fillStyle = outerGrad;
  ctx.fillRect(0, -28, len, 56);

  // B. Dual Counter-Oscillating Sine Plasma Ribbons
  const step = 14;
  // Ribbon 1 (Cyan / Blue)
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 3.0 * intensity;
  ctx.beginPath();
  for (let x = 0; x <= len; x += step) {
    const wave = Math.sin(x * 0.05 - t * 18) * (8 * intensity);
    if (x === 0) ctx.moveTo(x, wave);
    else ctx.lineTo(x, wave);
  }
  ctx.stroke();

  // Ribbon 2 (Violet / Indigo)
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 2.4 * intensity;
  ctx.beginPath();
  for (let x = 0; x <= len; x += step) {
    const wave = Math.sin(x * 0.05 + t * 15 + Math.PI) * (7 * intensity);
    if (x === 0) ctx.moveTo(x, wave);
    else ctx.lineTo(x, wave);
  }
  ctx.stroke();

  // C. Core High-Density Laser
  const coreGrad = ctx.createLinearGradient(0, -6, 0, 6);
  coreGrad.addColorStop(0, 'rgba(147, 197, 253, 0.7)');
  coreGrad.addColorStop(0.5, '#ffffff');
  coreGrad.addColorStop(1, 'rgba(147, 197, 253, 0.7)');
  ctx.fillStyle = coreGrad;
  ctx.fillRect(0, -5 * intensity, len, 10 * intensity);

  // D. Emitter Focus Node (Staff Tip)
  for (let r = 1; r <= 3; r++) {
    const ringR = (r * 7 + (t * 12) % 7);
    ctx.strokeStyle = r % 2 === 0 ? '#93c5fd' : '#c084fc';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, TAU);
    ctx.stroke();
  }
  // Inward Suction Motes
  for (let p = 0; p < 6; p++) {
    const moteA = (p * TAU) / 6 + t * 3;
    const moteDist = 24 - ((t * 40 + p * 8) % 20);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.cos(moteA) * moteDist, Math.sin(moteA) * moteDist, 2.5, 2.5);
  }

  // E. Target Impact Ground Splash
  ctx.save();
  ctx.translate(len, 0);

  // Blinding Core Flash
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 9 * intensity, 0, TAU);
  ctx.fill();

  // Perpendicular Impact Shock Disc
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 24 * intensity, 0, 0, TAU);
  ctx.stroke();

  // Ricocheting Energy Sparks (8 sparks spraying backward)
  for (let s = 0; s < 8; s++) {
    const spAngle = Math.PI - 0.9 + (s * 0.25) + Math.sin(t * 10 + s) * 0.2;
    const spDist = 12 + ((t * 55 + s * 14) % 32);
    ctx.fillStyle = s % 2 === 0 ? '#ffffff' : '#67e8f9';
    ctx.fillRect(Math.cos(spAngle) * spDist, Math.sin(spAngle) * spDist, 3, 3);
  }

  ctx.restore();
  ctx.restore();
}

/**
 * 3.2 Glowing Magic Circles & Elemental Runes on the Floor
 * Ceremonial summoning/casting circle:
 * - Flattened ground perspective ellipse (scale 1, 0.46)
 * - Concentric astral dials with rotating tick marks
 * - Inscribed sacred hexagram (Seal of Solomon)
 * - 6 procedural vector-drawn elemental runes
 * - Central radial light well and vertical rising mana motes
 */
export function drawMageMagicCircleAndRunes(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  t: number,
  age: number,
  life: number
): void {
  const k = clamp(age / life, 0, 1);
  const alpha = Math.sin(k * Math.PI) * 0.95;
  if (alpha <= 0) return;

  ctx.save();
  ctx.translate(x, y);

  // Project onto floor plane
  ctx.scale(1, 0.46);
  ctx.globalAlpha = alpha;

  // 1. Central Floor Light Well
  const lightWell = ctx.createRadialGradient(0, 0, 4, 0, 0, radius);
  lightWell.addColorStop(0, 'rgba(129, 140, 248, 0.45)');
  lightWell.addColorStop(0.5, 'rgba(99, 102, 241, 0.25)');
  lightWell.addColorStop(1, 'rgba(30, 27, 75, 0)');
  ctx.fillStyle = lightWell;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TAU);
  ctx.fill();

  // 2. Concentric Outer Astral Dials
  // Dial A: Outer Solid Ring
  ctx.strokeStyle = '#818cf8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TAU);
  ctx.stroke();

  // Dial B: Counter-Rotating Dashed Celestial Ring
  ctx.save();
  ctx.rotate(-t * 0.4);
  ctx.strokeStyle = '#c7d2fe';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([5, 7]);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.88, 0, TAU);
  ctx.stroke();
  ctx.restore();

  // Dial C: Inner Solid Ring
  ctx.strokeStyle = '#6366f1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.76, 0, TAU);
  ctx.stroke();

  // 3. Inscribed Sacred Hexagram (Two Intersecting Equilateral Triangles)
  const hexR = radius * 0.72;
  ctx.save();
  ctx.rotate(t * 0.3);
  ctx.strokeStyle = '#a5b4fc';
  ctx.lineWidth = 2.2;
  // Triangle 1
  drawPolygon(ctx, 0, 0, hexR, 3, 0);
  ctx.stroke();
  // Triangle 2 (Rotated 60 degrees)
  drawPolygon(ctx, 0, 0, hexR, 3, Math.PI);
  ctx.stroke();

  // Inner Core Ring
  ctx.strokeStyle = '#e0e7ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, hexR * 0.52, 0, TAU);
  ctx.stroke();
  ctx.restore();

  // 4. Procedural Elemental Runes (6 Archetypes spaced around outer track)
  const runeTrackR = radius * 0.82;
  const runeRot = t * 0.25;
  for (let i = 0; i < 6; i++) {
    const runeAngle = runeRot + (i * TAU) / 6;
    const rx = Math.cos(runeAngle) * runeTrackR;
    const ry = Math.sin(runeAngle) * runeTrackR;

    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(runeAngle + Math.PI / 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;

    // Draw unique elemental glyph per index:
    ctx.beginPath();
    switch (i) {
      case 0: // Fire Rune (Upward triangle with crossbar)
        ctx.moveTo(0, -6); ctx.lineTo(-5, 5); ctx.lineTo(5, 5); ctx.closePath();
        ctx.moveTo(-4, 0); ctx.lineTo(4, 0);
        break;
      case 1: // Ice Rune (Diamond with inner cross)
        ctx.moveTo(0, -6); ctx.lineTo(5, 0); ctx.lineTo(0, 6); ctx.lineTo(-5, 0); ctx.closePath();
        ctx.moveTo(0, -6); ctx.lineTo(0, 6);
        break;
      case 2: // Storm Rune (Triskelion lightning zig-zag)
        ctx.moveTo(-4, -6); ctx.lineTo(1, -1); ctx.lineTo(-2, 1); ctx.lineTo(4, 6);
        break;
      case 3: // Arcane Rune (Crescent and central star dot)
        ctx.arc(0, 0, 5, -1.2, 1.2);
        ctx.rect(-1, -1, 2, 2);
        break;
      case 4: // Earth Rune (Square with diagonal cross)
        ctx.strokeRect(-4, -4, 8, 8);
        ctx.moveTo(-4, -4); ctx.lineTo(4, 4);
        break;
      case 5: // Void Rune (Inverted chevron with solar dot)
        ctx.moveTo(-5, -3); ctx.lineTo(0, 5); ctx.lineTo(5, -3);
        ctx.arc(0, -2, 1.5, 0, TAU);
        break;
    }
    ctx.stroke();
    ctx.restore();
  }

  // 5. Ascending Magic Motes (8 particles drifting vertically)
  for (let m = 0; m < 8; m++) {
    const motA = m * 1.8 + t * 0.4;
    const motDist = (radius * 0.5) * (0.3 + 0.7 * Math.sin(motA));
    const mx = Math.cos(motA) * motDist;
    const my = Math.sin(motA) * motDist - ((t * 40 + m * 12) % 35);
    ctx.fillStyle = '#e0e7ff';
    ctx.fillRect(mx - 1.5, my - 1.5, 3, 3);
  }

  ctx.restore();
}

/**
 * 3.3 Mage Blazing Arcane Fire Sphere with Trailing Embers
 * High-density celestial/arcane fire projectile:
 * - Multi-layer core: blinding white-blue core with solar gold and violet corona
 * - 3 counter-rotating churning plasma tendrils wrapping around the orb
 * - Pulsing solar corona with radial solar flares
 * - Streaming aerodynamic comet tail of 18 buoyant trailing embers fluttering backwards
 */
export function drawMageArcaneFireSphere(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: number,
  radius: number,
  age: number,
  t: number
): void {
  ctx.save();
  ctx.translate(x, y);

  // A. Trailing Aerodynamic Embers & Comet Tail (Streaming along -dir)
  const tailDirX = -Math.cos(dir);
  const tailDirY = -Math.sin(dir);
  const perpX = -tailDirY;
  const perpY = tailDirX;

  const emberCount = 18;
  for (let i = 0; i < emberCount; i++) {
    const seed = i * 2.718;
    const emberLife = 0.55;
    const emberAge = (age + seed * 0.15) % emberLife;
    const ek = emberAge / emberLife;
    const dist = radius * 0.6 + ek * (radius * 4.2 + (i % 4) * 8);

    // Harmonic wave flutter in aerodynamic slipstream
    const flutter = Math.sin(t * 18 + i * 2.3) * (radius * 0.45 * (0.3 + ek * 0.7));
    const ex = tailDirX * dist + perpX * flutter;
    const ey = tailDirY * dist + perpY * flutter;

    const emberAlpha = Math.max(0, (1 - ek) * 0.9);
    const sz = 4.5 - ek * 2.8;

    ctx.save();
    ctx.globalAlpha = emberAlpha;
    // Thermal cooling color transition: Cyan/Gold -> Hot Orange -> Arcane Violet
    ctx.fillStyle = i % 3 === 0 ? '#67e8f9' : (i % 2 === 0 ? '#fde047' : (ek > 0.6 ? '#c084fc' : '#f97316'));
    ctx.beginPath();
    ctx.arc(ex, ey, sz * 0.5, 0, TAU);
    ctx.fill();

    // Soft glowing halo around larger embers
    if (sz > 2.5) {
      ctx.fillStyle = 'rgba(249, 115, 22, 0.25)';
      ctx.beginPath();
      ctx.arc(ex, ey, sz * 1.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // B. Churning Arcane Solar Corona & Plasma Flares
  ctx.save();
  ctx.rotate(dir);

  // 1. Broad Outer Thermal Bloom
  const bloomGrad = ctx.createRadialGradient(0, 0, radius * 0.3, 0, 0, radius * 1.8);
  bloomGrad.addColorStop(0, 'rgba(254, 240, 138, 0.6)');
  bloomGrad.addColorStop(0.35, 'rgba(249, 115, 22, 0.4)');
  bloomGrad.addColorStop(0.7, 'rgba(168, 85, 247, 0.2)');
  bloomGrad.addColorStop(1, 'rgba(59, 130, 246, 0)');
  ctx.fillStyle = bloomGrad;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.8, 0, TAU);
  ctx.fill();

  // 2. Churning Counter-Rotating Plasma Tendrils (3 flame arms)
  for (let a = 0; a < 3; a++) {
    const rot = t * (a % 2 === 0 ? 8 : -10) + (a * TAU) / 3;
    ctx.save();
    ctx.rotate(rot);
    ctx.strokeStyle = a === 0 ? '#fde047' : (a === 1 ? '#f97316' : '#c084fc');
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.arc(0, 0, radius * (0.85 + 0.15 * Math.sin(t * 12 + a)), 0, 1.4);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Dense Inner Arcane Mantle
  const mantleGrad = ctx.createRadialGradient(0, 0, radius * 0.1, 0, 0, radius);
  mantleGrad.addColorStop(0, '#ffffff');
  mantleGrad.addColorStop(0.3, '#67e8f9');
  mantleGrad.addColorStop(0.65, '#f59e0b');
  mantleGrad.addColorStop(0.9, '#ef4444');
  mantleGrad.addColorStop(1, '#7e22ce');
  ctx.fillStyle = mantleGrad;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TAU);
  ctx.fill();

  // 4. Blinding White-Hot Celestial Core
  const coreR = radius * (0.42 + 0.08 * Math.sin(t * 15));
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, coreR, 0, TAU);
  ctx.fill();

  // 5. Specular Arcane Spark Star
  drawSparkStar(ctx, 0, 0, radius * 0.85, radius * 0.22, t * 5);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

/**
 * 3.4 Mage Giant Apocalyptic Plasma Fireball Explosion
 * Cataclysmic arcane fire detonation:
 * - Phase 1: Pre-blast blinding plasma implosion & white-hot starburst
 * - Phase 2: Giant expanding fiery plasma fireball dome with layered inferno gradients
 * - 8 billowing plasma prominence lobes with turbulent wobble
 * - Shattered concentric arcane rune rings & supersonic ground shockwaves
 * - Swarm of 32 buoyant golden-arcane flying embers & branching plasma lightning arcs
 */
export function drawMageApocalypticExplosion(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  age: number,
  life = 0.65,
  t = 0
): void {
  const k = clamp(age / life, 0, 1);
  if (k >= 1) return;

  ctx.save();
  ctx.translate(x, y);

  const easeK = easeOutQuad(k);
  const fade = Math.max(0, 1 - Math.pow(k, 1.4));
  ctx.globalAlpha = fade;

  // A. Phase 1: Initial Blinding Plasma Implosion / Core Flash (k < 0.25)
  if (k < 0.25) {
    const flashK = k / 0.25;
    const flashAlpha = Math.sin(flashK * Math.PI);
    const flashR = radius * (1.6 - flashK * 0.6);

    ctx.save();
    ctx.globalAlpha = flashAlpha;

    // Multi-color chromatic starburst
    ctx.fillStyle = '#ffffff';
    drawSparkStar(ctx, 0, 0, flashR * 1.4, flashR * 0.25, k * 4);
    ctx.fill();

    ctx.fillStyle = '#38bdf8';
    drawSparkStar(ctx, 0, 0, flashR * 1.8, flashR * 0.15, -k * 3);
    ctx.fill();

    ctx.fillStyle = '#f59e0b';
    drawSparkStar(ctx, 0, 0, flashR * 2.2, flashR * 0.08, k * 2);
    ctx.fill();
    ctx.restore();
  }

  // B. Concentric Supersonic Ground Shockwaves & Scorch Ring
  ctx.save();
  ctx.scale(1, 0.55); // Isometric ground flattening

  // Scorch ring
  const scorchR = radius * (0.8 + 0.4 * easeK);
  const scorchGrad = ctx.createRadialGradient(0, 0, scorchR * 0.4, 0, 0, scorchR);
  scorchGrad.addColorStop(0, 'rgba(15, 23, 42, 0.85)');
  scorchGrad.addColorStop(0.7, 'rgba(126, 34, 206, 0.35)');
  scorchGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = scorchGrad;
  ctx.beginPath();
  ctx.arc(0, 0, scorchR, 0, TAU);
  ctx.fill();

  // Shockwave Rings (2 expanding pressure fronts)
  for (let w = 0; w < 2; w++) {
    const waveK = clamp((k - w * 0.12) / 0.88, 0, 1);
    if (waveK <= 0) continue;
    const shockR = radius * (0.5 + waveK * 1.4);
    ctx.strokeStyle = w === 0 ? '#fde047' : '#c084fc';
    ctx.lineWidth = (4.5 - w * 1.5) * (1 - waveK);
    ctx.beginPath();
    ctx.arc(0, 0, shockR, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();

  // C. Giant Apocalyptic Plasma Fireball Dome
  const ballR = radius * (0.5 + easeK * 0.95);

  // 1. Billowing Outer Fireball Lobes (8 procedural plasma prominences)
  ctx.save();
  const lobeCount = 8;
  for (let i = 0; i < lobeCount; i++) {
    const lobeAngle = (i * TAU) / lobeCount + Math.sin(t * 6 + i) * 0.2;
    const lobeDist = ballR * (0.7 + (i % 3) * 0.12 + easeK * 0.2);
    const lx = Math.cos(lobeAngle) * lobeDist;
    const ly = Math.sin(lobeAngle) * lobeDist * 0.85; // slight 2.5D compression
    const lr = ballR * (0.45 - easeK * 0.18);

    const lobeGrad = ctx.createRadialGradient(lx, ly, lr * 0.1, lx, ly, lr);
    lobeGrad.addColorStop(0, i % 2 === 0 ? '#fde047' : '#f97316');
    lobeGrad.addColorStop(0.45, i % 2 === 0 ? '#ea580c' : '#c026d3');
    lobeGrad.addColorStop(0.85, '#581c87');
    lobeGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = lobeGrad;
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, TAU);
    ctx.fill();
  }

  // 2. Main Central Apocalyptic Plasma Sphere
  const mainGrad = ctx.createRadialGradient(0, 0, ballR * 0.08, 0, 0, ballR);
  mainGrad.addColorStop(0, '#ffffff');
  mainGrad.addColorStop(0.18, '#67e8f9');
  mainGrad.addColorStop(0.38, '#fde047');
  mainGrad.addColorStop(0.62, '#ea580c');
  mainGrad.addColorStop(0.85, '#7e22ce');
  mainGrad.addColorStop(1, 'rgba(30, 10, 60, 0)');
  ctx.fillStyle = mainGrad;
  ctx.beginPath();
  ctx.arc(0, 0, ballR, 0, TAU);
  ctx.fill();

  // 3. Crackling Plasma Lightning Arcs (4 violent branching discharge bolts)
  if (k < 0.6) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.0 * (1 - k * 1.4);
    for (let l = 0; l < 4; l++) {
      const boltAng = (l * TAU) / 4 + 0.3;
      let bx = 0, by = 0;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let s = 1; s <= 4; s++) {
        const segDist = (ballR * 0.95) * (s / 4);
        const jx = (vfxHash(l * 19 + s * 7 + Math.floor(t * 15)) - 0.5) * 26;
        const jy = (vfxHash(l * 23 + s * 11 + Math.floor(t * 15)) - 0.5) * 26;
        bx = Math.cos(boltAng) * segDist + jx;
        by = Math.sin(boltAng) * segDist + jy;
        ctx.lineTo(bx, by);
      }
      ctx.stroke();
    }
  }
  ctx.restore();

  // D. Swarm of 32 Buoyant Golden-Arcane Flying Embers
  for (let e = 0; e < 32; e++) {
    const seed = e * 3.14159;
    const emberProg = easeK;
    const throwAngle = (e * TAU) / 32 + (seed % 0.8);
    const throwDist = radius * 0.4 + emberProg * (radius * 1.5 + (e % 6) * 16);

    // Convective upward draft + harmonic turbulent sway
    const swayX = Math.sin(emberProg * 9 + e) * 18;
    const liftY = -emberProg * (radius * 0.9 + (e % 5) * 15);

    const ex = Math.cos(throwAngle) * throwDist * 0.9 + swayX;
    const ey = Math.sin(throwAngle) * throwDist * 0.55 + liftY;

    const emberAlpha = Math.max(0, (1 - emberProg) * 0.95);
    const emberSz = 4.5 - emberProg * 2.8;

    ctx.save();
    ctx.globalAlpha = emberAlpha;
    // Radiant color palette: White-Gold -> Flame Amber -> Arcane Purple
    ctx.fillStyle = e % 4 === 0 ? '#ffffff' : (e % 3 === 0 ? '#fde047' : (e % 2 === 0 ? '#f97316' : '#c084fc'));
    ctx.fillRect(ex - emberSz * 0.5, ey - emberSz * 0.5, emberSz, emberSz);

    // Glowing micro-halo on hot embers
    if (emberSz > 2.6) {
      ctx.fillStyle = 'rgba(251, 191, 36, 0.3)';
      ctx.beginPath();
      ctx.arc(ex, ey, emberSz * 1.5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}

// ============================================================================
// 4. WARRIOR VISUAL EFFECTS
// ============================================================================

/**
 * 4.1 Warrior Massive Golden Crescent Arc Slash Wave
 * High-impact sweeping golden crescent blade wave:
 * - Wide parabolic/crescent blade arc spanning 140° (175° when charged)
 * - Layered incandescent golden energy bloom with molten gold core
 * - Blinding white-hot leading razor edge with secondary platinum edge
 * - Trailing after-arc echo ribbon & golden shockwave refraction front
 * - Crackling golden electric discharge bolts (when charged)
 * - 16-24 directional spark needles, molten embers & origin starburst flash
 */
export function drawWarriorCrescentSlashWave(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: number,
  len: number,
  age: number,
  life = 0.32,
  charged = false,
  customColor?: string
): void {
  const k = clamp(age / life, 0, 1);
  if (k >= 1) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(dir);

  const easeK = easeOutQuad(k);
  const fade = Math.max(0, 1 - Math.pow(k, 1.25));
  ctx.globalAlpha = fade;

  const scaleMult = charged ? 1.85 : 1.15;
  const radius = len * (0.85 + 0.35 * easeK) * scaleMult;
  const arcSpan = (charged ? 1.45 : 1.2) * Math.PI; // ~216° to ~260° sweeping arc
  const halfArc = arcSpan * 0.5;
  const thickness = (charged ? 36 : 22) * (1 - easeK * 0.65);

  const outerR = radius;
  const innerR = Math.max(1, radius - thickness);

  // A. Outer Golden Incandescent Energy Bloom
  ctx.save();
  const bloomGrad = ctx.createRadialGradient(0, 0, innerR * 0.9, 0, 0, outerR * 1.25);
  bloomGrad.addColorStop(0, 'rgba(245, 158, 11, 0)');
  bloomGrad.addColorStop(0.5, customColor ? customColor : (charged ? 'rgba(254, 240, 138, 0.45)' : 'rgba(245, 158, 11, 0.35)'));
  bloomGrad.addColorStop(1, 'rgba(217, 119, 6, 0)');
  ctx.fillStyle = bloomGrad;
  ctx.beginPath();
  ctx.arc(0, 0, outerR * 1.25, -halfArc * 1.05, halfArc * 1.05);
  ctx.arc(0, 0, innerR * 0.85, halfArc * 1.05, -halfArc * 1.05, true);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // B. Massive Golden Crescent Blade Body (Outer arc -> Inner arc)
  ctx.save();
  const crescentGrad = ctx.createRadialGradient(0, 0, innerR, 0, 0, outerR);
  if (customColor) {
    crescentGrad.addColorStop(0, customColor);
    crescentGrad.addColorStop(0.5, '#ffffff');
    crescentGrad.addColorStop(1, customColor);
  } else if (charged) {
    crescentGrad.addColorStop(0, '#f59e0b');
    crescentGrad.addColorStop(0.4, '#fbbf24');
    crescentGrad.addColorStop(0.75, '#fef08a');
    crescentGrad.addColorStop(1, '#ffffff');
  } else {
    crescentGrad.addColorStop(0, '#d97706');
    crescentGrad.addColorStop(0.5, '#f59e0b');
    crescentGrad.addColorStop(0.85, '#fde047');
    crescentGrad.addColorStop(1, '#ffffff');
  }
  ctx.fillStyle = crescentGrad;

  ctx.beginPath();
  ctx.arc(0, 0, outerR, -halfArc, halfArc, false);
  ctx.arc(0, 0, innerR, halfArc, -halfArc, true);
  ctx.closePath();
  ctx.fill();

  // C. Blinding White-Hot Leading Razor Apex Edge
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = (charged ? 4.5 : 3.0) * (1 - easeK * 0.5);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, outerR, -halfArc * 0.95, halfArc * 0.95);
  ctx.stroke();

  // Secondary Radiant Edge
  ctx.strokeStyle = charged ? '#fef08a' : '#fde047';
  ctx.lineWidth = charged ? 2.5 : 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, outerR + 2, -halfArc * 0.85, halfArc * 0.85);
  ctx.stroke();

  // D. Trailing After-Arc Echo Ribbon
  ctx.strokeStyle = customColor || (charged ? 'rgba(251, 191, 36, 0.65)' : 'rgba(217, 119, 6, 0.5)');
  ctx.lineWidth = (charged ? 5 : 3) * (1 - easeK);
  ctx.beginPath();
  ctx.arc(0, 0, innerR - 8 * (1 - easeK), -halfArc * 0.75, halfArc * 0.75);
  ctx.stroke();

  // E. Crackling Golden Discharge Lightning Arcs (when charged)
  if (charged) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.0;
    for (let c = 0; c < 3; c++) {
      const aStart = -halfArc * 0.7 + c * (halfArc * 0.7);
      const arcR = outerR + (c % 2 === 0 ? 6 : -4);
      ctx.beginPath();
      ctx.moveTo(Math.cos(aStart) * arcR, Math.sin(aStart) * arcR);
      const midA = aStart + 0.2;
      const midR = arcR + (vfxHash(c * 13 + Math.floor(age * 20)) - 0.5) * 16;
      ctx.lineTo(Math.cos(midA) * midR, Math.sin(midA) * midR);
      const endA = aStart + 0.4;
      ctx.lineTo(Math.cos(endA) * arcR, Math.sin(endA) * arcR);
      ctx.stroke();
    }
  }

  // F. Directional Flying Sparks & Molten Embers
  const sparkCount = charged ? 20 : 12;
  for (let i = 0; i < sparkCount; i++) {
    const a = -halfArc * 0.9 + (i / (sparkCount - 1)) * (arcSpan * 0.9);
    const dist = outerR + easeK * (40 + (i % 5) * 16);
    const sx = Math.cos(a) * dist;
    const sy = Math.sin(a) * dist;
    const sparkSize = (charged ? 4.5 : 3.0) * (1 - easeK * 0.8);

    ctx.fillStyle = i % 3 === 0 ? '#ffffff' : (i % 2 === 0 ? '#fef08a' : '#f59e0b');
    ctx.fillRect(sx - sparkSize * 0.5, sy - sparkSize * 0.5, sparkSize, sparkSize);
  }

  // G. Origin Impact Star Flash (Initial burst)
  if (k < 0.35) {
    const flashK = k / 0.35;
    const flashR = (charged ? 32 : 20) * (1 - flashK);
    ctx.fillStyle = '#ffffff';
    drawSparkStar(ctx, 0, 0, flashR, flashR * 0.25, k * 4);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    drawSparkStar(ctx, 0, 0, flashR * 1.5, flashR * 0.15, -k * 3);
    ctx.fill();
  }

  ctx.restore();
  ctx.restore();
}

/**
 * 4.2 Warrior Heavy Hammer Ground Shockwave with Flying Golden Embers
 * Ground-shattering slam fracture:
 * - Heavy hammer impact epicenter crater with radial fracture teeth & starburst flash
 * - Concentric ground shockwave ripples with ground compression fill & leading wavefront
 * - Central jagged fault trunk with 6 secondary branching fissure veins & molten magma core
 * - 24 buoyant, flying golden incandescent embers drifting upward with turbulent harmonic sway
 * - 10 tumbling 3D rock debris stones with molten glowing faces on parabolic arcs
 */
export function drawWarriorSeismicHammerCrack(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: number,
  length: number,
  age: number,
  life = 0.58
): void {
  const k = clamp(age / life, 0, 1);
  if (k >= 1) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(dir);

  const easeK = easeOutQuad(k);
  const fade = Math.max(0, 1 - Math.pow(k, 1.4));
  ctx.globalAlpha = fade;

  // A. Heavy Ground Impact Epicenter (Downward slam crater)
  ctx.save();
  ctx.scale(1, 0.48); // Isometric ground flattening

  // 1. Crater Scorch Pit
  const craterR = 26 + easeK * 18;
  const craterGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, craterR);
  craterGrad.addColorStop(0, '#ffffff');
  craterGrad.addColorStop(0.25, '#fbbf24');
  craterGrad.addColorStop(0.65, '#ea580c');
  craterGrad.addColorStop(1, 'rgba(12, 10, 9, 0)');
  ctx.fillStyle = craterGrad;
  ctx.beginPath();
  ctx.arc(0, 0, craterR, 0, TAU);
  ctx.fill();

  // 2. Radial Impact Fracture Teeth (8 radial spikes from epicenter)
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2.5 * (1 - easeK * 0.7);
  for (let i = 0; i < 8; i++) {
    const spikeA = (i * TAU) / 8 + 0.15;
    const sLen = craterR * (1.1 + (i % 3) * 0.35);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(spikeA) * sLen, Math.sin(spikeA) * sLen);
    ctx.stroke();
  }

  // 3. Concentric Ground Shockwave Ripples (3 heavy expanding shock rings)
  for (let r = 0; r < 3; r++) {
    const waveK = clamp((k - r * 0.12) / 0.88, 0, 1);
    if (waveK <= 0) continue;
    const waveR = waveK * (length * 0.85);

    // Shockwave ring stroke
    ctx.strokeStyle = r === 0 ? '#ffffff' : (r === 1 ? '#fbbf24' : '#f59e0b');
    ctx.lineWidth = (4.0 - r * 0.9) * (1 - waveK);
    ctx.beginPath();
    ctx.ellipse(0, 0, waveR, waveR * 0.6, 0, 0, TAU);
    ctx.stroke();

    // Shockwave compression fill
    if (r === 0) {
      const compGrad = ctx.createRadialGradient(0, 0, waveR * 0.5, 0, 0, waveR);
      compGrad.addColorStop(0, 'rgba(254, 240, 138, 0)');
      compGrad.addColorStop(0.7, 'rgba(245, 158, 11, 0.22)');
      compGrad.addColorStop(1, 'rgba(255, 255, 255, 0.35)');
      ctx.fillStyle = compGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, waveR, waveR * 0.6, 0, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();

  // B. Procedural Main Fracture Trunk Vertices
  const segments = 12;
  const trunkPts: { x: number; y: number }[] = [{ x: 0, y: 0 }];
  for (let i = 1; i <= segments; i++) {
    const px = (i / segments) * length;
    const jitter = (vfxHash(i * 17) - 0.5) * 26 * (i / segments);
    trunkPts.push({ x: px, y: jitter });
  }

  const drawFissurePath = (pts: { x: number; y: number }[]) => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
  };

  // 1. Deep Void Chasm Underlayer
  ctx.strokeStyle = '#0c0a09';
  ctx.lineWidth = 12 * (1 - easeK * 0.45);
  ctx.lineCap = 'round';
  drawFissurePath(trunkPts);
  ctx.stroke();

  // 2. Molten Golden Magma Core
  ctx.strokeStyle = '#ea580c';
  ctx.lineWidth = 6 * (1 - easeK * 0.4);
  drawFissurePath(trunkPts);
  ctx.stroke();

  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3.2 * (1 - easeK * 0.35);
  drawFissurePath(trunkPts);
  ctx.stroke();

  // 3. Incandescent White Center Fissure Seam
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6 * (1 - easeK * 0.3);
  drawFissurePath(trunkPts);
  ctx.stroke();

  // C. Lateral Branching Veins (6 secondary fissure cracks)
  const branches = [
    { segIdx: 3, side: -1, len: 48, angle: -0.65 },
    { segIdx: 5, side: 1, len: 62, angle: 0.55 },
    { segIdx: 7, side: -1, len: 72, angle: -0.72 },
    { segIdx: 8, side: 1, len: 46, angle: 0.68 },
    { segIdx: 10, side: -1, len: 42, angle: -0.52 },
    { segIdx: 11, side: 1, len: 36, angle: 0.6 },
  ];

  for (const b of branches) {
    const basePt = trunkPts[b.segIdx];
    const bEndPt = {
      x: basePt.x + Math.cos(b.angle) * b.len,
      y: basePt.y + Math.sin(b.angle) * b.len,
    };
    const bMidPt = {
      x: mix(basePt.x, bEndPt.x, 0.5) + b.side * 7,
      y: mix(basePt.y, bEndPt.y, 0.5) + b.side * 9,
    };

    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3.5 * (1 - easeK * 0.55);
    ctx.beginPath();
    ctx.moveTo(basePt.x, basePt.y);
    ctx.lineTo(bMidPt.x, bMidPt.y);
    ctx.lineTo(bEndPt.x, bEndPt.y);
    ctx.stroke();

    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(basePt.x, basePt.y);
    ctx.lineTo(bMidPt.x, bMidPt.y);
    ctx.lineTo(bEndPt.x, bEndPt.y);
    ctx.stroke();
  }

  // D. Flying Golden Embers (24 buoyant, glowing molten embers)
  for (let e = 0; e < 24; e++) {
    const seed = e * 3.41;
    const emberProg = easeK;
    const launchSeg = (e % (trunkPts.length - 1)) + 1;
    const originPt = trunkPts[launchSeg];

    // Parabolic upward arc + turbulent harmonic drift
    const jumpH = 35 + (e % 6) * 12;
    const heightZ = -Math.sin(emberProg * Math.PI) * jumpH;
    const driftX = Math.cos(seed) * (emberProg * 35);
    const swayY = Math.sin(emberProg * 10 + e) * 14;

    const ex = originPt.x + driftX;
    const ey = originPt.y + swayY + heightZ;

    const emberAlpha = Math.max(0, (1 - emberProg) * 0.95);
    const sz = 4.8 - emberProg * 2.8;

    ctx.save();
    ctx.globalAlpha = emberAlpha;
    // Radiant thermal color progression: White-Gold -> Molten Gold -> Red-Orange -> Cooling Ruby
    ctx.fillStyle = e % 3 === 0 ? '#ffffff' : (e % 2 === 0 ? '#fde047' : (emberProg > 0.65 ? '#ea580c' : '#f59e0b'));
    ctx.fillRect(ex - sz * 0.5, ey - sz * 0.5, sz, sz);

    // Glowing ember micro-halo
    if (sz > 2.5) {
      ctx.fillStyle = 'rgba(251, 191, 36, 0.32)';
      ctx.beginPath();
      ctx.arc(ex, ey, sz * 1.5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // E. Flying 3D Rock Debris / Shards (10 stones on parabolic trajectories)
  for (let s = 0; s < 10; s++) {
    const rockProg = easeK;
    const throwDist = length * 0.3 + s * 16;
    const rockAngle = (s % 2 === 0 ? -1 : 1) * (0.35 + (s * 0.11));
    const rx = Math.cos(rockAngle) * throwDist;
    const ry = Math.sin(rockAngle) * throwDist * 0.5;
    const heightZ = -Math.sin(rockProg * Math.PI) * (46 - s * 2);

    ctx.save();
    ctx.translate(rx, ry + heightZ);
    ctx.rotate(rockProg * 8 + s);
    // Dark rock body
    ctx.fillStyle = '#44403c';
    ctx.fillRect(-4, -4, 8, 8);
    // Molten top face highlight
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-4, -4, 8, 3);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * 4.2 Warrior Shield Block Barrier (Aegis Hardlight Bulwark)
 * Frontal defensive aegis:
 * - Curved golden hardlight bulwark arc
 * - Hexagonal honeycomb energy matrix clipped inside shield
 * - Deflection ripple wave along rim
 * - Ricochet sparks spraying backward
 * - Embossed golden cross boss emblem
 */
export function drawWarriorShieldBarrier(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: number,
  radius: number,
  age: number,
  life = 0.35,
  isHit = false
): void {
  const k = clamp(age / life, 0, 1);
  if (k >= 1) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(dir);

  const fade = Math.max(0, 1 - k * 0.9);
  ctx.globalAlpha = fade;

  const arcSpan = 1.15; // ~65 degrees each side

  // A. Hexagonal Honeycomb Matrix (Clipped to barrier shape)
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius + 6, -arcSpan, arcSpan);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.clip();

  // Draw hex grid inside wedge
  const hexSize = 10;
  const hexH = hexSize * Math.sqrt(3);
  ctx.strokeStyle = isHit ? 'rgba(254, 240, 138, 0.65)' : 'rgba(245, 158, 11, 0.45)';
  ctx.lineWidth = 1.2;
  for (let qx = 10; qx <= radius + 10; qx += hexSize * 1.5) {
    for (let qy = -radius; qy <= radius; qy += hexH) {
      drawPolygon(ctx, qx, qy, hexSize * 0.85, 6, 0);
      ctx.stroke();
    }
  }
  ctx.restore();

  // B. Outer Hardlight Shield Rim
  ctx.strokeStyle = isHit ? '#ffffff' : '#fbbf24';
  ctx.lineWidth = 4.5 * (1 - k * 0.4);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, radius, -arcSpan, arcSpan);
  ctx.stroke();

  // Inner Reinforcement Rim
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(0, 0, radius - 8, -arcSpan * 0.85, arcSpan * 0.85);
  ctx.stroke();

  // C. Impact Dissipation Shock Wave
  if (isHit) {
    const waveK = easeOutQuad(k);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3 * (1 - waveK);
    ctx.beginPath();
    ctx.arc(0, 0, radius + waveK * 18, -arcSpan * (1 - waveK * 0.5), arcSpan * (1 - waveK * 0.5));
    ctx.stroke();
  }

  // D. Ricochet Sparks (10 metallic sparks spraying backward against attack)
  const sparkCount = isHit ? 12 : 6;
  for (let s = 0; s < sparkCount; s++) {
    const spAngle = Math.PI - 0.7 + (s * 0.12) + (s % 2 === 0 ? 0.2 : -0.2);
    const spDist = radius * 0.6 + k * 80 + (s * 6);
    ctx.fillStyle = s % 2 === 0 ? '#ffffff' : '#fde047';
    ctx.fillRect(Math.cos(spAngle) * spDist, Math.sin(spAngle) * spDist, 3, 3);
  }

  // E. Central Iron Boss Cross Crest
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.2;
  // Vertical bar
  ctx.fillRect(radius * 0.85 - 2, -10, 4, 20);
  ctx.strokeRect(radius * 0.85 - 2, -10, 4, 20);
  // Horizontal bar
  ctx.fillRect(radius * 0.85 - 7, -3, 14, 6);
  ctx.strokeRect(radius * 0.85 - 7, -3, 14, 6);

  ctx.restore();
}

// ============================================================================
// 5. PERFECT DODGE VISUAL EFFECTS
// ============================================================================

/**
 * 5.1 Exaggerated Bullet Time Warp Circle & Screen Desaturation
 * Instant zero-lag post-process desaturation & spacetime warping:
 * - Uses hardware-accelerated globalCompositeOperation = 'color'
 * - Exaggerated expanding spacetime warp circle centered on dodging hero
 * - Chromatic aberration shock rings (cyan/magenta/white spatial tearing)
 * - Concentric gravitational refraction ripple waves & luminous time-bubble interior
 * - Radial time-dilation vignette & 24 deceleration speed streaks
 */
export function drawBulletTimeScreenDesaturation(
  ctx: CanvasRenderingContext2D,
  screenWidth: number,
  screenHeight: number,
  heroScreenX: number,
  heroScreenY: number,
  age: number,
  life = 0.42
): void {
  const k = clamp(age / life, 0, 1);
  if (k >= 1) return;

  const intensity = Math.sin(k * Math.PI);
  if (intensity <= 0.01) return;

  ctx.save();

  // A. Zero-Lag Hardware Desaturation Pass via Composite 'color'
  ctx.globalCompositeOperation = 'color';
  ctx.fillStyle = `rgba(128, 128, 128, ${0.88 * intensity})`;
  ctx.fillRect(0, 0, screenWidth, screenHeight);

  // B. Radial Time-Dilation Vignette
  ctx.globalCompositeOperation = 'source-over';
  const diag = Math.hypot(screenWidth, screenHeight) * 0.55;
  const vigGrad = ctx.createRadialGradient(
    heroScreenX, heroScreenY, diag * 0.22,
    heroScreenX, heroScreenY, diag
  );
  vigGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vigGrad.addColorStop(0.62, `rgba(15, 23, 42, ${0.4 * intensity})`);
  vigGrad.addColorStop(1, `rgba(6, 9, 15, ${0.82 * intensity})`);
  ctx.fillStyle = vigGrad;
  ctx.fillRect(0, 0, screenWidth, screenHeight);

  // C. Exaggerated Spacetime Warp Circle (Expanding spatial distortion bubble)
  const easeWarp = easeOutCubic(k);
  const maxWarpR = diag * 1.35;
  const warpR = easeWarp * maxWarpR;
  const warpFade = Math.max(0, 1 - Math.pow(k, 1.4));

  ctx.save();
  ctx.globalAlpha = warpFade;

  // 1. Luminous Time-Bubble Interior
  const bubbleGrad = ctx.createRadialGradient(
    heroScreenX, heroScreenY, 0,
    heroScreenX, heroScreenY, warpR
  );
  bubbleGrad.addColorStop(0, `rgba(56, 189, 248, ${0.22 * intensity})`);
  bubbleGrad.addColorStop(0.7, `rgba(147, 51, 234, ${0.12 * intensity})`);
  bubbleGrad.addColorStop(0.95, `rgba(255, 255, 255, ${0.35 * intensity})`);
  bubbleGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = bubbleGrad;
  ctx.beginPath();
  ctx.arc(heroScreenX, heroScreenY, warpR, 0, TAU);
  ctx.fill();

  // 2. Chromatic Aberration Distortion Wavefronts (Cyan & Magenta split rings)
  // Outer Cyan Wavefront
  ctx.strokeStyle = `rgba(56, 189, 248, ${0.75 * intensity})`;
  ctx.lineWidth = 3.5 * (1 - easeWarp * 0.6);
  ctx.beginPath();
  ctx.arc(heroScreenX - 3, heroScreenY, warpR, 0, TAU);
  ctx.stroke();

  // Outer Magenta Wavefront
  ctx.strokeStyle = `rgba(244, 114, 182, ${0.75 * intensity})`;
  ctx.lineWidth = 3.5 * (1 - easeWarp * 0.6);
  ctx.beginPath();
  ctx.arc(heroScreenX + 3, heroScreenY, warpR, 0, TAU);
  ctx.stroke();

  // Blinding Pure-White Spacetime Shock Seam
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.95 * intensity})`;
  ctx.lineWidth = 2.0 * (1 - easeWarp * 0.5);
  ctx.beginPath();
  ctx.arc(heroScreenX, heroScreenY, warpR, 0, TAU);
  ctx.stroke();

  // 3. Concentric Spacetime Refraction Ripples (3 inner distortion rings)
  for (let r = 1; r <= 3; r++) {
    const ringLag = clamp((easeWarp - r * 0.14) / 0.86, 0, 1);
    if (ringLag <= 0) continue;
    const ripR = ringLag * maxWarpR;

    ctx.strokeStyle = r === 1 ? `rgba(254, 240, 138, ${0.6 * intensity})` : `rgba(192, 132, 252, ${0.45 * intensity})`;
    ctx.lineWidth = (2.8 - r * 0.6) * (1 - ringLag);
    ctx.beginPath();
    ctx.arc(heroScreenX, heroScreenY, ripR, 0, TAU);
    ctx.stroke();
  }

  // 4. Time-Freeze Origin Pulse Starburst (k < 0.28)
  if (k < 0.28) {
    const flashK = k / 0.28;
    const flashAlpha = Math.sin(flashK * Math.PI);
    const starR = 50 * (1 - flashK * 0.5);
    ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha * 0.85})`;
    drawSparkStar(ctx, heroScreenX, heroScreenY, starR, starR * 0.22, k * 5);
    ctx.fill();
  }
  ctx.restore();

  // D. Radial Deceleration Speed Streaks (24 streaks zooming outward from hero)
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 * intensity})`;
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 24; i++) {
    const a = (i * TAU) / 24 + (i * 0.04);
    const rStart = diag * 0.28 + ((age * 260 + i * 28) % 90);
    const rEnd = rStart + 65;
    ctx.beginPath();
    ctx.moveTo(heroScreenX + Math.cos(a) * rStart, heroScreenY + Math.sin(a) * rStart);
    ctx.lineTo(heroScreenX + Math.cos(a) * rEnd, heroScreenY + Math.sin(a) * rEnd);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * 5.2 Bobbing '?' Question Mark Above Stunned Monsters
 * Exaggerated comic-action stun detail triggered on whiff-punish:
 * - Spring-damped pop-in with exaggerated harmonic bobbing & wobble tilt
 * - Comic-style oversized golden '?' with heavy drop-shadow, black outline & glossy highlight
 * - Secondary companion mini '?' and '!' marks popping playfully
 * - 4 sparkling dizzy stars orbiting in a 3D tilted horizontal halo with fading star trails
 * - Cartoon dizzy sweat drops popping off the monster's head
 */
export function drawStunnedQuestionMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  headHeight: number,
  age: number,
  life = 0.85
): void {
  const k = clamp(age / life, 0, 1);
  if (k >= 1) return;

  ctx.save();

  // A. Spring pop-in & Harmonic Bobbing Curve
  const pop = easeOutBack(clamp(k * 3.8, 0, 1));
  const harmonicBob = Math.sin(age * 16) * 9; // Punchy cartoon bounce
  const wobbleTilt = Math.sin(age * 13) * 0.22; // Harmonic expressive tilt
  const squashX = 1 - Math.sin(age * 16) * 0.08;
  const squashY = 1 + Math.sin(age * 16) * 0.12;

  const riseY = -headHeight - 24 - Math.sin(k * Math.PI) * 16 + harmonicBob;

  ctx.translate(x, y + riseY);
  ctx.scale(pop * squashX, pop * squashY);
  ctx.rotate(wobbleTilt);

  const fade = Math.max(0, 1 - Math.pow(k, 3.2));
  ctx.globalAlpha = fade;

  // 1. Primary Comic Question Mark
  ctx.font = 'bold 28px "Impact", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Layer A: Dark Void Drop-Shadow (+3px, +4px)
  ctx.fillStyle = '#0f172a';
  ctx.fillText('?', 3, 4);

  // Layer B: Heavy Solid Black Comic Outline
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#020617';
  ctx.lineJoin = 'round';
  ctx.strokeText('?', 0, 0);

  // Layer C: Vibrant Golden Gradient Body
  const qGrad = ctx.createLinearGradient(0, -14, 0, 14);
  qGrad.addColorStop(0, '#ffffff');
  qGrad.addColorStop(0.3, '#fde047');
  qGrad.addColorStop(0.75, '#facc15');
  qGrad.addColorStop(1, '#f59e0b');
  ctx.fillStyle = qGrad;
  ctx.fillText('?', 0, 0);

  // Layer D: Inner Glossy Highlight Specular
  ctx.font = 'bold 26px "Impact", "Arial Black", sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.fillText('?', -1.5, -2);

  // 2. Secondary Companion Pop Marks (Mini '!' on left, mini '?' on right)
  // Left: Exclamation Mark '!'
  ctx.save();
  const leftBob = Math.sin(age * 16 + 1.6) * 5;
  ctx.translate(-16, -8 + leftBob);
  ctx.rotate(-0.25);
  ctx.font = 'bold 16px "Impact", "Arial Black", sans-serif';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#020617';
  ctx.strokeText('!', 0, 0);
  ctx.fillStyle = '#f87171';
  ctx.fillText('!', 0, 0);
  ctx.restore();

  // Right: Mini Question Mark '?'
  ctx.save();
  const rightBob = Math.sin(age * 16 - 1.2) * 5;
  ctx.translate(16, -10 + rightBob);
  ctx.rotate(0.3);
  ctx.font = 'bold 15px "Impact", "Arial Black", sans-serif';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#020617';
  ctx.strokeText('?', 0, 0);
  ctx.fillStyle = '#fde047';
  ctx.fillText('?', 0, 0);
  ctx.restore();

  ctx.restore();

  // B. Orbiting Dizzy Stars Halo (4 golden stars in tilted 3D elliptical orbit)
  ctx.save();
  ctx.translate(x, y - headHeight - 8);
  ctx.scale(1, 0.44); // 3D Horizontal perspective flattening
  ctx.globalAlpha = fade;

  const starCount = 4;
  for (let s = 0; s < starCount; s++) {
    const starA = (s * TAU) / starCount + age * 6.5;
    const starR = 24;
    const sx = Math.cos(starA) * starR;
    const sy = Math.sin(starA) * starR;

    // Faint trailing star wake
    const trailA = starA - 0.28;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
    drawSparkStar(ctx, Math.cos(trailA) * starR, Math.sin(trailA) * starR, 4, 1.5, age * 3);
    ctx.fill();

    // Primary sparkling star
    ctx.fillStyle = '#ffffff';
    drawSparkStar(ctx, sx, sy, 6.5, 2.4, age * 5 + s);
    ctx.fill();

    ctx.fillStyle = s % 2 === 0 ? '#fbbf24' : '#f59e0b';
    drawSparkStar(ctx, sx, sy, 5.0, 1.8, -age * 4);
    ctx.fill();
  }
  ctx.restore();

  // C. Whiff Sweat Drops / Impact Sparks (2 cartoon droplets flying outward)
  if (k < 0.5) {
    const sweatProg = k / 0.5;
    const sweatFade = 1 - sweatProg;
    ctx.save();
    ctx.globalAlpha = fade * sweatFade;
    ctx.fillStyle = '#38bdf8';
    for (const side of [-1, 1]) {
      const swX = x + side * (14 + sweatProg * 22);
      const swY = y - headHeight - 12 - sweatProg * 14 + (sweatProg * sweatProg * 20);
      ctx.beginPath();
      ctx.ellipse(swX, swY, 3, 5, side * 0.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

/**
 * 5.3 Stamina Charge UI Pips (Warrior 2, Mage 1, Ranger 3, Assassin 3)
 * Renders hero stamina resource pips:
 * - Warrior: 2 heavy hexagonal shield pips
 * - Mage: 1 large arcane rhombus crystal pip
 * - Ranger: 3 aerodynamic dual-chevron pips
 * - Assassin: 3 sleek curved kunai daggers
 * Handles Ready, Recharging (liquid fill meter), and Perfect Dodge Surge Flash states.
 */
export type HeroArchetype = 'warrior' | 'mage' | 'ranger' | 'assassin';

export function getStaminaCap(archetype: HeroArchetype): number {
  switch (archetype) {
    case 'warrior': return 2;
    case 'mage': return 1;
    case 'ranger': return 3;
    case 'assassin': return 3;
  }
}

export function drawStaminaChargeUIPips(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  archetype: HeroArchetype,
  currentCharges: number,
  rechargeRatio: number, // 0..1 progress toward next charge
  surgeTimer: number,    // > 0 when perfect dodge recently surged a pip
  t: number,
  isGuarding = false,
  guardBreakTimer = 0
): void {
  const maxCharges = getStaminaCap(archetype);
  ctx.save();
  const shakeAmt = guardBreakTimer > 0 ? guardBreakTimer * 7 : 0;
  ctx.translate(cx + (Math.random() - 0.5) * shakeAmt, cy + (Math.random() - 0.5) * shakeAmt);

  const pipSpacing = archetype === 'mage' ? 0 : archetype === 'warrior' ? 28 : 24;
  const totalW = (maxCharges - 1) * pipSpacing;
  const startX = -totalW * 0.5;

  if (isGuarding) {
    const drainPulse = 0.5 + 0.5 * Math.sin(t * 18);
    ctx.save();
    ctx.font = '900 9px "Impact", "Courier New", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = drainPulse > 0.4 ? '#f59e0b' : '#ef4444';
    ctx.shadowColor = '#000000';
    ctx.shadowBlur = 3;
    ctx.fillText('GUARD DRAIN', 0, -18);
    ctx.restore();
  }

  for (let i = 0; i < maxCharges; i++) {
    const px = startX + i * pipSpacing;
    const py = 0;
    const isFull = i < currentCharges;
    const isRecharging = i === currentCharges;
    const fillRatio = isFull ? 1 : isRecharging ? clamp(rechargeRatio, 0, 1) : 0;
    const isSurging = isFull && surgeTimer > 0 && i === currentCharges - 1;

    ctx.save();
    ctx.translate(px, py);

    // Guard drain or surge pulse animation
    if (isSurging) {
      const surgeScale = 1.0 + 0.35 * Math.sin(surgeTimer * 16);
      ctx.scale(surgeScale, surgeScale);
    } else if (isGuarding && isFull) {
      const gScale = 1.0 + 0.12 * Math.sin(t * 22 + i);
      ctx.scale(gScale, gScale);
    }

    // Archetype-Specific Geometry & Palettes:
    switch (archetype) {
      case 'warrior': {
        // 2 Heavy Hexagonal Shield Pips (width 22, height 18)
        const pw = 20, ph = 16;
        // Background Socket
        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.8;
        drawPolygon(ctx, 0, 0, ph * 0.65, 6, 0);
        ctx.fill();
        ctx.stroke();

        // Liquid Recharge Fill (Clipped Hexagon)
        if (fillRatio > 0) {
          ctx.save();
          drawPolygon(ctx, 0, 0, ph * 0.65, 6, 0);
          ctx.clip();
          ctx.fillStyle = isSurging ? '#ffffff' : '#f59e0b';
          const fillH = ph * fillRatio;
          ctx.fillRect(-pw * 0.5, ph * 0.5 - fillH, pw, fillH);
          ctx.restore();
        }

        if (isFull) {
          // Specular Core & Golden Rim
          ctx.strokeStyle = isSurging ? '#ffffff' : '#fbbf24';
          ctx.lineWidth = 2.0;
          drawPolygon(ctx, 0, 0, ph * 0.65, 6, 0);
          ctx.stroke();
          // Inner Cross
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-1, -4, 2, 8);
          ctx.fillRect(-4, -1, 8, 2);
        }
        break;
      }

      case 'mage': {
        // 1 Arcane Rhombus / Diamond Gem Pip (width 22, height 30)
        const pw = 18, ph = 28;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
        ctx.strokeStyle = '#4338ca';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(0, -ph * 0.5); ctx.lineTo(pw * 0.5, 0); ctx.lineTo(0, ph * 0.5); ctx.lineTo(-pw * 0.5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (fillRatio > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(0, -ph * 0.5); ctx.lineTo(pw * 0.5, 0); ctx.lineTo(0, ph * 0.5); ctx.lineTo(-pw * 0.5, 0);
          ctx.closePath();
          ctx.clip();
          ctx.fillStyle = isSurging ? '#ffffff' : '#38bdf8';
          const fillH = ph * fillRatio;
          ctx.fillRect(-pw * 0.5, ph * 0.5 - fillH, pw, fillH);
          ctx.restore();
        }

        if (isFull) {
          ctx.strokeStyle = isSurging ? '#ffffff' : '#818cf8';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(0, -ph * 0.5); ctx.lineTo(pw * 0.5, 0); ctx.lineTo(0, ph * 0.5); ctx.lineTo(-pw * 0.5, 0);
          ctx.closePath();
          ctx.stroke();
          // Ethereal Glow Pulse
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(0, 0, 3 + Math.sin(t * 8), 0, TAU);
          ctx.fill();
        }
        break;
      }

      case 'ranger': {
        // 3 Aerodynamic Dual-Chevron Pips (width 20, height 14)
        const pw = 18, ph = 12;
        const drawChevron = () => {
          ctx.beginPath();
          ctx.moveTo(-pw * 0.5, -ph * 0.5);
          ctx.lineTo(0, 0);
          ctx.lineTo(pw * 0.5, -ph * 0.5);
          ctx.lineTo(pw * 0.5, 0);
          ctx.lineTo(0, ph * 0.5);
          ctx.lineTo(-pw * 0.5, 0);
          ctx.closePath();
        };

        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.strokeStyle = '#1e3a5f';
        ctx.lineWidth = 1.6;
        drawChevron();
        ctx.fill();
        ctx.stroke();

        if (fillRatio > 0) {
          ctx.save();
          drawChevron();
          ctx.clip();
          ctx.fillStyle = isSurging ? '#ffffff' : '#10b981';
          const fillH = ph * fillRatio;
          ctx.fillRect(-pw * 0.5, ph * 0.5 - fillH, pw, fillH);
          ctx.restore();
        }

        if (isFull) {
          ctx.strokeStyle = isSurging ? '#ffffff' : '#34d399';
          ctx.lineWidth = 2.0;
          drawChevron();
          ctx.stroke();
        }
        break;
      }

      case 'assassin': {
        // 3 Sleek Curved Kunai Shadow-Blade Pips (width 20, height 12)
        const pw = 18, ph = 10;
        const drawKunai = () => {
          ctx.beginPath();
          ctx.moveTo(-pw * 0.5, 0);
          ctx.lineTo(-pw * 0.1, -ph * 0.5);
          ctx.lineTo(pw * 0.5, 0);
          ctx.lineTo(-pw * 0.1, ph * 0.5);
          ctx.closePath();
        };

        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.strokeStyle = '#4a044e';
        ctx.lineWidth = 1.6;
        drawKunai();
        ctx.fill();
        ctx.stroke();

        if (fillRatio > 0) {
          ctx.save();
          drawKunai();
          ctx.clip();
          ctx.fillStyle = isSurging ? '#ffffff' : '#ec4899';
          const fillW = pw * fillRatio;
          ctx.fillRect(-pw * 0.5, -ph * 0.5, fillW, ph);
          ctx.restore();
        }

        if (isFull) {
          ctx.strokeStyle = isSurging ? '#ffffff' : '#f472b6';
          ctx.lineWidth = 2.0;
          drawKunai();
          ctx.stroke();
        }
        break;
      }
    }

    ctx.restore();
  }

  ctx.restore();
}

/**
 * Class-Specific Dodge Action & Visual Effects:
 * - Warrior: Tactical Armored Roll (ground skid marks + dust puffs)
 * - Ranger: Gale Slide (low-profile speed lines + emerald leaves)
 * - Mage: Arcane Void Blink (entry & exit portal rings + electric sparks)
 * - Assassin: Shadow Phantom Step (3 fading dark purple silhouette clones)
 */
export function drawClassDodgeEffect(
  ctx: CanvasRenderingContext2D,
  heroType: string,
  dirX: number,
  dirY: number,
  length: number,
  age: number,
  life = 0.45
): void {
  const k = Math.max(0, Math.min(1, age / life));
  if (k >= 1) return;
  const dir = Math.atan2(dirY, dirX);
  const fade = Math.max(0, 1 - k * 1.2);

  ctx.save();
  ctx.rotate(dir);

  if (heroType.includes('warrior') || heroType.includes('paladin') || heroType.includes('berserker')) {
    // --- WARRIOR: CLEAN RETRO DUST ROLL ---
    ctx.globalAlpha = fade;
    ctx.fillStyle = '#94a3b8';
    for (let i = 0; i < 4; i++) {
      const px = (length * (i + 1)) / 5;
      const py = (i % 2 === 0 ? -1 : 1) * 8;
      ctx.beginPath();
      ctx.arc(px, py, 3 + (1 - k) * 3, 0, TAU);
      ctx.fill();
    }
  } else if (heroType.includes('ranger') || heroType.includes('windwalker')) {
    // --- RANGER: GALE SLIDE ---
    ctx.globalAlpha = fade;
    // Aerodynamic wind cavitation streaks
    const streakColor = heroType.includes('windwalker') ? '#34d399' : '#10b981';
    ctx.strokeStyle = streakColor;
    ctx.lineWidth = 2.0;
    for (let offset of [-12, -5, 5, 12]) {
      ctx.beginPath();
      ctx.moveTo(0, offset);
      ctx.lineTo(length * Math.min(1, k * 2.5), offset);
      ctx.stroke();
    }
    // Swirling emerald leaves kicked backwards
    ctx.fillStyle = '#6ee7b7';
    for (let i = 0; i < 7; i++) {
      const lx = length * (0.3 + i * 0.1) - k * 30;
      const ly = Math.sin(i * 1.5 + age * 8) * 16;
      ctx.fillRect(lx, ly, 3.5, 3.5);
    }
  } else if (heroType.includes('mage') || heroType.includes('archmage')) {
    // --- MAGE: ARCANE VOID BLINK ---
    ctx.globalAlpha = fade;
    const portalColor = heroType.includes('archmage') ? '#818cf8' : '#38bdf8';
    // Origin Portal Ring
    ctx.strokeStyle = portalColor;
    ctx.lineWidth = 3.0 * (1 - k);
    ctx.beginPath(); ctx.ellipse(0, 0, 10, 24, 0, 0, TAU); ctx.stroke();
    // Destination Portal Ring
    ctx.beginPath(); ctx.ellipse(length, 0, 12 * (0.5 + 0.5 * k), 28 * (0.5 + 0.5 * k), 0, 0, TAU); ctx.stroke();
    // Energy spark connection
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(length, 0); ctx.stroke();
  } else {
    // --- ASSASSIN: SHADOW PHANTOM STEP ---
    // 3 Dark Violet Shadow Silhouettes along trajectory
    for (let s = 1; s <= 3; s++) {
      const ratio = s / 4;
      const cloneX = length * ratio;
      const cloneAlpha = Math.max(0, (1 - k * 1.4) * (1 - ratio * 0.3));
      ctx.save();
      ctx.translate(cloneX, 0);
      ctx.globalAlpha = cloneAlpha;
      ctx.fillStyle = '#a855f7';
      ctx.beginPath();
      ctx.ellipse(0, -18, 14, 22, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore();
}

/**
 * Momentous Perfect Dodge Screen Feedback:
 * - Expanding golden shockwave ring on the floor
 * - Radiating sunburst rays
 * - Dramatic 'PERFECT EVASION' typography
 */
export function drawPerfectDodgeFeedback(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  age: number,
  life = 0.8
): void {
  const k = Math.max(0, Math.min(1, age / life));
  if (k >= 1) return;
  const easeK = easeOutCubic(k);
  const fade = Math.max(0, 1 - Math.pow(k, 1.4));

  ctx.save();
  ctx.translate(x, y);

  // 1. Expanding Golden Shockwave Ripple
  ctx.save();
  ctx.scale(1, 0.48); // Ground projection
  ctx.strokeStyle = '#f5c368';
  ctx.lineWidth = 6 * (1 - k);
  ctx.globalAlpha = fade;
  ctx.beginPath();
  ctx.arc(0, 0, 40 + easeK * 220, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5 * (1 - k);
  ctx.beginPath();
  ctx.arc(0, 0, 30 + easeK * 180, 0, TAU);
  ctx.stroke();
  ctx.restore();

  // 2. Radiating Golden Sunburst Rays
  ctx.save();
  ctx.globalAlpha = fade * 0.75;
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.0;
  for (let r = 0; r < 8; r++) {
    const rayA = (r * TAU) / 8 + k * 0.3;
    const rIn = 25 + easeK * 40;
    const rOut = 50 + easeK * 120;
    ctx.beginPath();
    ctx.moveTo(Math.cos(rayA) * rIn, Math.sin(rayA) * rIn);
    ctx.lineTo(Math.cos(rayA) * rOut, Math.sin(rayA) * rOut);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Floating 'PERFECT EVASION' Banner
  const bannerRise = -42 - easeK * 28;
  ctx.save();
  ctx.translate(0, bannerRise);
  ctx.globalAlpha = fade;
  ctx.font = '900 18px "Impact", "Courier New", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#020617';
  ctx.strokeText('PERFECT EVASION', 0, 0);
  ctx.fillStyle = '#f5c368';
  ctx.fillText('PERFECT EVASION', 0, 0);
  ctx.restore();

  ctx.restore();
}

// ============================================================================
// 6. TACTICAL COMBAT & HAZARD VISUAL EFFECTS
// ============================================================================

export interface LockOnReticleOptions {
  radius?: number;
  duration?: number;
  color?: string;
  lockedColor?: string;
  dialRadius?: number;
  startRadiusMul?: number;
  showOuterDial?: boolean;
  showBrackets?: boolean;
  showSweep?: boolean;
  showNotches?: boolean;
  showCrosshair?: boolean;
  isLocked?: boolean;
  criticalExecution?: boolean;
  label?: string;
}

/**
 * 6.1 Shrinking Lock-On Execution Reticle
 * - Outer dial: Segmented rotating dial ring with calibration ticks & indexing hash marks
 * - Cardinal brackets: 4 cardinal brackets (N, S, E, W) clamping inward with chevrons
 * - Countdown sweep: Radial clock sweep arc with incandescent needle line and spark tip
 * - Micro crosshair & warning HUD typography ('ACQUIRING...' -> 'LOCK ENGAGED' / 'CRITICAL EXECUTE')
 */
export function drawLockOnExecutionReticle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  age: number,
  duration = 1.0,
  options: LockOnReticleOptions = {}
): void {
  const k = clamp(age / duration, 0, 1.15);
  if (k >= 1.15) return;

  const easeK = easeOutCubic(clamp(k, 0, 1));
  const isLocked = options.isLocked ?? (k >= 0.85);
  const isCrit = options.criticalExecution ?? false;

  // Contracting radius: starts at 2.1x, contracts down to 1.0x with subtle vibration when locked
  const startMul = options.startRadiusMul ?? 2.1;
  let currentR = mix(radius * startMul, radius, easeK);
  if (isLocked) {
    currentR += Math.sin(age * 48) * (1 - Math.min(1, k)) * 1.5;
  }

  // Tactical HUD color palette
  const baseColor = options.color ?? '#f59e0b'; // Amber warning
  const lockedColor = options.lockedColor ?? (isCrit ? '#ff003c' : '#ef4444'); // Searing execution crimson
  const activeColor = isLocked ? lockedColor : baseColor;

  ctx.save();
  ctx.translate(cx, cy);

  // A. Outer Dial (Segmented rotating ring with calibration notches)
  if (options.showOuterDial !== false) {
    const dialAngle = age * 1.8 + easeK * Math.PI * 0.5;
    ctx.save();
    ctx.rotate(dialAngle);

    // 4 quadrant arcs with cardinal notch gaps
    ctx.strokeStyle = activeColor;
    ctx.lineWidth = isLocked ? 2.6 : 1.8;
    ctx.globalAlpha = 0.88;

    const gap = 0.22; // Gap in radians at cardinal axes
    for (let i = 0; i < 4; i++) {
      const startAngle = (i * Math.PI) / 2 + gap;
      const endAngle = ((i + 1) * Math.PI) / 2 - gap;
      ctx.beginPath();
      ctx.arc(0, 0, currentR, startAngle, endAngle);
      ctx.stroke();
    }

    // Outer indexing notch ticks (16 radial ticks)
    if (options.showNotches !== false) {
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 16; i++) {
        const a = (i * TAU) / 16;
        const isMajor = i % 4 === 0;
        const tickLen = isMajor ? 6.5 : 3.5;
        const r1 = currentR + 2;
        const r2 = currentR + 2 + tickLen;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
        ctx.stroke();
      }
    }

    // Secondary dashed interior indexing ring
    ctx.strokeStyle = activeColor;
    ctx.lineWidth = 1.0;
    ctx.globalAlpha = 0.45;
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, currentR * 0.78, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // B. Cardinal Brackets Clamping Inward [North, South, East, West]
  if (options.showBrackets !== false) {
    const bracketR = currentR * 1.08;
    const bracketArm = Math.max(8, currentR * 0.28);
    const bracketGlow = isLocked ? 3.2 : 2.0;

    ctx.save();
    ctx.strokeStyle = activeColor;
    ctx.lineWidth = bracketGlow;
    ctx.globalAlpha = isLocked ? (0.7 + 0.3 * Math.sin(age * 32)) : 0.92;

    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2;
      ctx.save();
      ctx.rotate(angle);

      // Tangential cross-bracket bar
      ctx.beginPath();
      ctx.moveTo(-bracketArm, bracketR);
      ctx.lineTo(bracketArm, bracketR);
      ctx.stroke();

      // Inward-pointing directional chevron tick
      ctx.fillStyle = activeColor;
      ctx.beginPath();
      ctx.moveTo(0, bracketR - 5);
      ctx.lineTo(-4.5, bracketR + 2);
      ctx.lineTo(4.5, bracketR + 2);
      ctx.closePath();
      ctx.fill();

      // Perpendicular return tabs at bar ends
      ctx.beginPath();
      ctx.moveTo(-bracketArm, bracketR);
      ctx.lineTo(-bracketArm, bracketR + 4);
      ctx.moveTo(bracketArm, bracketR);
      ctx.lineTo(bracketArm, bracketR + 4);
      ctx.stroke();

      ctx.restore();
    }
    ctx.restore();
  }

  // C. Countdown Sweep (Clock dial indicating lock acquisition progress)
  if (options.showSweep !== false && k < 1.0) {
    const sweepR = currentR * 0.85;
    const startA = -Math.PI / 2;
    const sweepA = startA + clamp(k, 0, 1) * TAU;

    ctx.save();
    // Translucent radial sweep sector
    const sweepGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, sweepR);
    sweepGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    sweepGrad.addColorStop(0.7, isLocked ? 'rgba(239, 68, 68, 0.15)' : 'rgba(245, 158, 11, 0.12)');
    sweepGrad.addColorStop(1.0, isLocked ? 'rgba(239, 68, 68, 0.35)' : 'rgba(245, 158, 11, 0.28)');

    ctx.fillStyle = sweepGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, sweepR, startA, sweepA);
    ctx.closePath();
    ctx.fill();

    // Incandescent sweep needle line
    ctx.strokeStyle = activeColor;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(sweepA) * sweepR, Math.sin(sweepA) * sweepR);
    ctx.stroke();

    // Needle spark dot
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(Math.cos(sweepA) * sweepR, Math.sin(sweepA) * sweepR, 2.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // D. Inner Micro-Crosshair & Center Focal Reticle
  if (options.showCrosshair !== false) {
    ctx.save();
    ctx.strokeStyle = activeColor;
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.85;

    const gap = Math.min(10, currentR * 0.22);
    const armLen = currentR * 0.45;

    // Crosshair arms with center opening for target sprite visibility
    ctx.beginPath();
    ctx.moveTo(-armLen, 0); ctx.lineTo(-gap, 0);
    ctx.moveTo(gap, 0); ctx.lineTo(armLen, 0);
    ctx.moveTo(0, -armLen); ctx.lineTo(0, -gap);
    ctx.moveTo(0, gap); ctx.lineTo(0, armLen);
    ctx.stroke();

    // Center focal indicator
    if (isLocked) {
      // Flashing execution diamond
      const dSize = 5 + Math.sin(age * 25) * 1.5;
      ctx.fillStyle = activeColor;
      ctx.beginPath();
      ctx.moveTo(0, -dSize);
      ctx.lineTo(dSize, 0);
      ctx.lineTo(0, dSize);
      ctx.lineTo(-dSize, 0);
      ctx.closePath();
      ctx.fill();

      // White core dot
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1.5, -1.5, 3, 3);
    } else {
      // Micro center pip
      ctx.fillStyle = activeColor;
      ctx.fillRect(-1.5, -1.5, 3, 3);
    }
    ctx.restore();
  }

  // E. HUD Typography Status Label
  const labelText = options.label ?? (
    isLocked ? (isCrit ? 'CRITICAL EXECUTE' : 'LOCK ENGAGED') : `LOCKING [${Math.round(clamp(k, 0, 1) * 100)}%]`
  );
  ctx.save();
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  const labelY = -currentR * 1.14;

  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 3.5;
  ctx.strokeText(labelText, 0, labelY);

  ctx.fillStyle = isLocked ? '#ffffff' : activeColor;
  ctx.fillText(labelText, 0, labelY);
  ctx.restore();

  ctx.restore();
}

export interface SniperLaserSightOptions {
  phase1Ratio?: number;        // Dotted amber tracking ratio (default: 0.65)
  phase2Ratio?: number;        // Incandescent crimson ray lock ratio (default: 0.90)
  maxJitter?: number;          // Aim sway wobble in px (default: 10)
  beamWidth?: number;          // Crimson ray base thickness (default: 4.5)
  showMuzzleFlare?: boolean;   // Draw muzzle starburst & plume (default: true)
  showTargetPuncture?: boolean;// Draw target puncture flash (default: true)
  colorAmber?: string;         // Warning amber (default: '#f59e0b')
  colorCrimson?: string;       // Crimson ray (default: '#ef4444')
}

/**
 * 6.2 Sniper Tracking Laser Sight
 * - Phase 1 (0.00 to 0.65): Dotted amber tracking sight with aiming jitter & streaming dashes
 * - Phase 2 (0.65 to 0.90): Incandescent crimson ray with zero jitter, solidifying bloom & white core
 * - Phase 3 (0.90 to 1.10): Supersonic discharge & muzzle flare (starburst, barrel blast plume, shock ring, forward embers)
 */
export function drawSniperTrackingLaserSight(
  ctx: CanvasRenderingContext2D,
  sourceX: number,
  sourceY: number,
  targetX: number,
  targetY: number,
  age: number,
  duration = 1.2,
  options: SniperLaserSightOptions = {}
): void {
  const k = clamp(age / duration, 0, 1.1);
  if (k >= 1.1) return;

  const p1Ratio = options.phase1Ratio ?? 0.65;
  const p2Ratio = options.phase2Ratio ?? 0.90;
  const maxJitter = options.maxJitter ?? 10;
  const beamWidth = options.beamWidth ?? 4.5;
  const colorAmber = options.colorAmber ?? '#f59e0b';
  const colorCrimson = options.colorCrimson ?? '#ef4444';

  // Base geometry vector
  const baseDx = targetX - sourceX;
  const baseDy = targetY - sourceY;
  const baseLen = Math.hypot(baseDx, baseDy);
  if (baseLen < 1) return;

  const normalX = -baseDy / baseLen;
  const normalY = baseDx / baseLen;

  // Aiming jitter / sway calculation
  // During Phase 1, the sniper barrel wavers slightly as it zeroes in.
  // During Phase 2, jitter drops to zero as the lock snaps.
  let aimX = targetX;
  let aimY = targetY;

  if (k < p1Ratio) {
    const swayFactor = (1 - k / p1Ratio);
    const sway = Math.sin(age * 18 + 0.4) * maxJitter * swayFactor;
    aimX += normalX * sway;
    aimY += normalY * sway;
  }

  const dx = aimX - sourceX;
  const dy = aimY - sourceY;
  const rayLen = Math.hypot(dx, dy);
  const rayAngle = Math.atan2(dy, dx);

  ctx.save();
  ctx.translate(sourceX, sourceY);
  ctx.rotate(rayAngle);

  // -------------------------------------------------------------
  // PHASE 1: Dotted Amber Tracking Line (0 <= k < p1Ratio)
  // -------------------------------------------------------------
  if (k < p1Ratio) {
    ctx.save();

    // Dotted beam with streaming animated dash
    ctx.strokeStyle = colorAmber;
    ctx.lineWidth = 1.8;
    ctx.globalAlpha = 0.75 + 0.25 * Math.sin(age * 14);
    ctx.setLineDash([5, 6]);
    ctx.lineDashOffset = -age * 45;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(rayLen, 0);
    ctx.stroke();

    // Micro laser diode glow at muzzle
    ctx.setLineDash([]);
    ctx.fillStyle = colorAmber;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, TAU);
    ctx.fill();

    // Amber tracking reticle at aim point
    ctx.translate(rayLen, 0);
    const reticlePulse = 1.0 + 0.2 * Math.sin(age * 20);
    ctx.strokeStyle = colorAmber;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 6 * reticlePulse, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-1, -1, 2, 2);

    ctx.restore();
  }
  // -------------------------------------------------------------
  // PHASE 2: Incandescent Crimson Ray (p1Ratio <= k < p2Ratio)
  // -------------------------------------------------------------
  else if (k < p2Ratio) {
    const p2K = (k - p1Ratio) / (p2Ratio - p1Ratio);
    ctx.save();

    const lockPulse = 0.8 + 0.2 * Math.sin(age * 36);

    // Pass A: Outer Soft Crimson Halo / Bloom
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.28)';
    ctx.lineWidth = beamWidth * 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(rayLen, 0);
    ctx.stroke();

    // Pass B: Intense Crimson Core
    ctx.strokeStyle = colorCrimson;
    ctx.lineWidth = beamWidth * 1.2;
    ctx.globalAlpha = lockPulse;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(rayLen, 0);
    ctx.stroke();

    // Pass C: Blinding White-Hot Filament
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = beamWidth * 0.35;
    ctx.globalAlpha = 1.0;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(rayLen, 0);
    ctx.stroke();

    // Plasma Heat Vibration Sparks along the beam
    const sparkCount = 8;
    for (let i = 1; i <= sparkCount; i++) {
      const sparkDist = (rayLen * i) / (sparkCount + 1);
      const sparkY = Math.sin(age * 40 + i * 2.3) * (beamWidth * 0.8);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(sparkDist - 1, sparkY - 1, 2, 2);
    }

    // Inward-snapping target brackets at target point
    ctx.translate(rayLen, 0);
    const snapR = mix(18, 7, easeOutQuad(p2K));
    ctx.strokeStyle = colorCrimson;
    ctx.lineWidth = 2.0;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(-snapR * 0.6, snapR);
      ctx.lineTo(snapR * 0.6, snapR);
      ctx.stroke();
    }
    // High-frequency center dot
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-1.5, -1.5, 3, 3);

    ctx.restore();
  }
  // -------------------------------------------------------------
  // PHASE 3: Hyper-Velocity Discharge & Muzzle Flare (p2Ratio <= k)
  // -------------------------------------------------------------
  else {
    const p3K = clamp((k - p2Ratio) / (1.0 - p2Ratio), 0, 1);
    const fireFade = Math.max(0, 1 - Math.pow(p3K, 1.4));
    ctx.save();
    ctx.globalAlpha = fireFade;

    // A. Blinding Supersonic Discharge Beam
    // Full width radiant flash
    ctx.strokeStyle = 'rgba(254, 202, 202, 0.45)';
    ctx.lineWidth = beamWidth * 6.0 * (1 - p3K * 0.3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(rayLen, 0);
    ctx.stroke();

    // Searing crimson ray
    ctx.strokeStyle = colorCrimson;
    ctx.lineWidth = beamWidth * 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(rayLen, 0);
    ctx.stroke();

    // Incandescent white core
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = beamWidth * 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(rayLen, 0);
    ctx.stroke();

    // B. Muzzle Flare Starburst at Source (0, 0)
    if (options.showMuzzleFlare !== false) {
      // 8-Pointed Incandescent Flash Star
      drawSparkStar(ctx, 0, 0, 26 * (1 - p3K * 0.5), 7 * (1 - p3K * 0.5), age * 8);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      // Outer Crimson Star Glow
      drawSparkStar(ctx, 0, 0, 36 * (1 - p3K * 0.4), 10 * (1 - p3K * 0.4), age * 8);
      ctx.strokeStyle = colorCrimson;
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // Forward Conical Barrel Blast Plume
      const coneR = 24 + p3K * 20;
      const coneAngle = 0.38; // approx 22 degrees
      ctx.fillStyle = 'rgba(254, 240, 138, 0.5)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, coneR, -coneAngle, coneAngle);
      ctx.closePath();
      ctx.fill();

      // Transverse Mach Barrel Shock Ring
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2 * (1 - p3K);
      ctx.beginPath();
      ctx.ellipse(coneR * 0.4, 0, coneR * 0.3, coneR * 0.8, 0, 0, TAU);
      ctx.stroke();

      // Forward-Spraying Hyper-Velocity Ejection Sparks
      for (let s = 0; s < 10; s++) {
        const sDist = (20 + s * 14) * (0.6 + p3K * 0.8);
        const sAngle = -0.3 + (s * 0.065);
        const sx = Math.cos(sAngle) * sDist;
        const sy = Math.sin(sAngle) * sDist;
        ctx.fillStyle = s % 2 === 0 ? '#ffffff' : '#f59e0b';
        ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
      }
    }

    // C. Target Impact Puncture Spark at (rayLen, 0)
    if (options.showTargetPuncture !== false) {
      ctx.save();
      ctx.translate(rayLen, 0);
      drawSparkStar(ctx, 0, 0, 22 * (1 - p3K * 0.5), 6, 0.4);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      // Radial Impact Spark Spray
      for (let s = 0; s < 8; s++) {
        const sa = (s * TAU) / 8 + age * 12;
        const sd = (8 + s * 4) * (0.5 + p3K * 1.2);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(Math.cos(sa) * sd - 1.5, Math.sin(sa) * sd - 1.5, 3, 3);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  ctx.restore();
}

export interface SpikePitOptions {
  pitWidth?: number;
  pitHeight?: number;
  fissureCount?: number;
  spikeCount?: number;
  spikeColor?: string;
  crackColor?: string;
  showDustPoof?: boolean;
  showRubble?: boolean;
}

/**
 * 6.3 Collapsing Floor Spike Pit / Sudden Sinkhole
 * - Perspective: Ground-plane isometric flattening (scale 1, 0.52) for dungeon tile fissures & abyss
 * - Phase 1 (0.00 to 0.60): Spiderwebbing tile crack fissures with glowing subterranean magma/crypt seam & tremor shudders
 * - Phase 2 (0.60 to 1.15): Sudden sinkhole collapse with jagged rock rim, spring-loaded 3D faceted pop-up spikes & dust billow ring
 */
export function drawCollapsingSpikePit(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  age: number,
  duration = 1.4,
  options: SpikePitOptions = {}
): void {
  const k = clamp(age / duration, 0, 1.15);
  if (k >= 1.15) return;

  const fissureBranches = options.fissureCount ?? 8;
  const spikeCount = options.spikeCount ?? 14;
  const crackColor = options.crackColor ?? '#ea580c';
  const showDust = options.showDustPoof !== false;
  const showRubble = options.showRubble !== false;

  ctx.save();
  ctx.translate(cx, cy);

  // Ground isometric flattening factor for floor elements
  const groundScaleY = 0.52;

  // -------------------------------------------------------------
  // STAGE 1: Tile Crack Fissures & Tremor Warning (0 <= k < 0.60)
  // -------------------------------------------------------------
  if (k < 0.60) {
    const crackK = k / 0.60;
    const tremor = Math.sin(age * 42) * (crackK * 1.6);

    ctx.save();
    ctx.translate(tremor, 0);
    ctx.scale(1, groundScaleY);

    // Soft Pre-collapse Floor Shadow Seep
    const shadowGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 1.1);
    shadowGrad.addColorStop(0, 'rgba(10, 12, 16, 0.7)');
    shadowGrad.addColorStop(0.6, 'rgba(15, 20, 25, 0.4)');
    shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.1, 0, TAU);
    ctx.fill();

    // Radiating Fracture Lines with Zig-Zag Offsets
    for (let b = 0; b < fissureBranches; b++) {
      const baseAngle = (b * TAU) / fissureBranches + vfxHash(b * 19) * 0.25;
      const branchLen = radius * (0.85 + 0.3 * vfxHash(b * 31)) * crackK;
      const segCount = 4;

      // Pass 1: Dark Subterranean Cleft Shadow
      ctx.strokeStyle = '#120b07';
      ctx.lineWidth = mix(1.5, 4.0, crackK);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'bevel';

      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let s = 1; s <= segCount; s++) {
        const segDist = (branchLen * s) / segCount;
        const segNormOffset = Math.sin(s * 2.3 + b) * (5 + s * 2.5);
        const px = Math.cos(baseAngle) * segDist - Math.sin(baseAngle) * segNormOffset;
        const py = Math.sin(baseAngle) * segDist + Math.cos(baseAngle) * segNormOffset;
        ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Pass 2: Glowing Magma / Crypt Fissure Seam
      ctx.strokeStyle = crackColor;
      ctx.lineWidth = mix(0.8, 2.0, crackK);
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(age * 20 + b);

      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let s = 1; s <= segCount; s++) {
        const segDist = (branchLen * s) / segCount;
        const segNormOffset = Math.sin(s * 2.3 + b) * (5 + s * 2.5);
        const px = Math.cos(baseAngle) * segDist - Math.sin(baseAngle) * segNormOffset;
        const py = Math.sin(baseAngle) * segDist + Math.cos(baseAngle) * segNormOffset;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Micro crumbly dust specks shaking out of the fissures
    ctx.fillStyle = '#a89276';
    for (let p = 0; p < 8; p++) {
      const pa = p * 2.1 + age * 5;
      const pd = (radius * 0.5 * ((age * 2 + p * 0.3) % 1));
      ctx.fillRect(Math.cos(pa) * pd - 1, Math.sin(pa) * pd - 1, 2, 2);
    }

    ctx.restore();
  }
  // -------------------------------------------------------------
  // STAGE 2: Sudden Sinkhole Collapse & Spike Pop-Up (0.60 <= k)
  // -------------------------------------------------------------
  else {
    const collapseK = clamp((k - 0.60) / 0.40, 0, 1);
    const popK = clamp((k - 0.62) / 0.14, 0, 1);
    const popExt = easeOutBack(popK);
    const postFade = k > 1.0 ? Math.max(0, 1 - (k - 1.0) / 0.15) : 1.0;

    ctx.save();
    ctx.globalAlpha = postFade;

    // A. Sinkhole Void Crater (Ground Perspective)
    ctx.save();
    ctx.scale(1, groundScaleY);

    // Jagged Crater Perimeter Polygon (20 vertices)
    const craterVerts = 20;
    ctx.beginPath();
    for (let i = 0; i <= craterVerts; i++) {
      const a = (i * TAU) / craterVerts;
      const rJitter = radius * (0.92 + 0.15 * vfxHash(i * 13));
      const vx = Math.cos(a) * rJitter;
      const vy = Math.sin(a) * rJitter;
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();

    // Deep Abyssal Hole Gradient
    const abyssGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    abyssGrad.addColorStop(0, '#020408');
    abyssGrad.addColorStop(0.7, '#111827');
    abyssGrad.addColorStop(0.92, '#291a10');
    abyssGrad.addColorStop(1.0, '#3e2718');
    ctx.fillStyle = abyssGrad;
    ctx.fill();

    // Fractured Crater Lip Rim Stroke
    ctx.strokeStyle = '#44403c';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Broken sunken tile slabs slumping downward into the void
    for (let s = 0; s < 6; s++) {
      const sa = (s * TAU) / 6 + 0.2;
      const sr1 = radius * 0.95;
      const sr2 = radius * 0.65;
      ctx.fillStyle = s % 2 === 0 ? '#262626' : '#1f2937';
      ctx.beginPath();
      ctx.moveTo(Math.cos(sa - 0.2) * sr1, Math.sin(sa - 0.2) * sr1);
      ctx.lineTo(Math.cos(sa + 0.2) * sr1, Math.sin(sa + 0.2) * sr1);
      ctx.lineTo(Math.cos(sa + 0.12) * sr2, Math.sin(sa + 0.12) * sr2);
      ctx.lineTo(Math.cos(sa - 0.12) * sr2, Math.sin(sa - 0.12) * sr2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // B. Spring-Loaded 3D Faceted Pop-Up Spikes
    // Rendered with upright vertical extrusion (-Y)
    if (popK > 0) {
      for (let i = 0; i < spikeCount; i++) {
        // Deterministic placement within elliptical pit interior
        const seed = i * 29 + 7;
        const angle = vfxHash(seed) * TAU;
        const dist = Math.sqrt(vfxHash(seed + 3)) * (radius * 0.72);
        const bx = Math.cos(angle) * dist;
        const by = Math.sin(angle) * dist * groundScaleY;

        // Vertical spike parameters
        const baseH = 34 + 22 * vfxHash(seed + 9);
        const currentH = baseH * popExt;
        const halfW = 4.5 + 3.0 * vfxHash(seed + 15);

        // Spike apex coordinates
        const tipX = bx;
        const tipY = by - currentH;

        // Left facet (Ambient Lit Steel)
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.moveTo(bx - halfW, by);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(bx, by);
        ctx.closePath();
        ctx.fill();

        // Right facet (Deep Cast Shadow)
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(bx + halfW, by);
        ctx.closePath();
        ctx.fill();

        // Center Spine Specular Highlight
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();

        // Lateral Barbed Hook Notches on central spikes
        if (i % 3 === 0 && currentH > 25) {
          ctx.fillStyle = '#1e293b';
          const barbY = by - currentH * 0.55;
          ctx.beginPath();
          ctx.moveTo(bx, barbY);
          ctx.lineTo(bx - halfW * 1.5, barbY + 4);
          ctx.lineTo(bx - halfW * 0.4, barbY + 7);
          ctx.closePath();
          ctx.fill();
        }

        // Blood-Drenched Tip Coating (Top 30% of spike)
        const bloodH = currentH * 0.32;
        const bloodBaseY = tipY + bloodH;
        const bloodW = halfW * 0.38;

        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(tipX - bloodW, bloodBaseY);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(tipX + bloodW, bloodBaseY);
        ctx.closePath();
        ctx.fill();
      }
    }

    // C. Eruption Dust Billow Ring & Ejected Shards
    if (showDust && k >= 0.62 && k <= 0.95) {
      const dustAge = (k - 0.62) / 0.33;
      const dustFade = Math.max(0, 1 - dustAge);
      ctx.save();
      ctx.globalAlpha = dustFade * 0.85;

      const clouds = 12;
      for (let c = 0; c < clouds; c++) {
        const ca = (c * TAU) / clouds + c * 0.1;
        const cd = radius * (0.85 + dustAge * 0.45);
        const cx_d = Math.cos(ca) * cd;
        const cy_d = Math.sin(ca) * cd * groundScaleY - dustAge * 10;
        const cr = (10 + (c % 3) * 4) * (0.8 + dustAge * 1.2);

        // Volumetric dust puff
        ctx.fillStyle = c % 2 === 0 ? '#a89276' : '#786551';
        ctx.beginPath();
        ctx.arc(cx_d, cy_d, cr, 0, TAU);
        ctx.fill();

        // Highlight crest
        ctx.fillStyle = '#d7be98';
        ctx.beginPath();
        ctx.arc(cx_d, cy_d - cr * 0.3, cr * 0.6, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    // Ejected stone rubble flying in parabolic arcs
    if (showRubble && k >= 0.62 && k <= 1.0) {
      const rAge = (k - 0.62) / 0.38;
      const rFade = Math.max(0, 1 - rAge);
      ctx.save();
      ctx.globalAlpha = rFade;

      for (let r = 0; r < 8; r++) {
        const ra = (r * TAU) / 8 + r * 0.2;
        const horizDist = (radius * 0.7 + r * 8) * rAge;
        const vertPeak = 45 + (r % 4) * 12;
        const vertHeight = vertPeak * Math.sin(rAge * Math.PI);

        const rx = Math.cos(ra) * horizDist;
        const ry = Math.sin(ra) * horizDist * groundScaleY - vertHeight;

        ctx.fillStyle = '#44403c';
        ctx.fillRect(rx - 2, ry - 2, 4, 4);
        ctx.fillStyle = '#78716c';
        ctx.fillRect(rx - 2, ry - 2, 2, 2);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  ctx.restore();
}

export interface MagneticVortexOptions {
  armCount?: number;            // Number of logarithmic spiral arms (default: 4)
  particleCount?: number;       // Orbital accretion dust specks (default: 42)
  coreRadius?: number;          // Singularity eye radius (default: radius * 0.18)
  swirlSpeed?: number;          // Swirl angular velocity (default: 2.8)
  colorTheme?: 'void_purple' | 'cobalt_storm' | 'earthen_mire';
  showSuctionVectors?: boolean;// Inward suction wind streaks (default: true)
  showInflowArcs?: boolean;     // Magnetic flux pinch arcs (default: true)
}

/**
 * 6.4 Magnetic Vortex Swirling Dust Lines
 * - Multi-arm logarithmic spiral streamlines coiling inward with streaming dashes
 * - 42 Keplerian orbital accretion dust particles accelerating as radius collapses
 * - Singularity eye with deep absorbing void core, chromatic event horizon & magnetic pinch arcs
 */
export function drawMagneticVortex(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  age: number,
  duration = 2.0,
  t: number,
  options: MagneticVortexOptions = {}
): void {
  const k = clamp(age / duration, 0, 1);
  if (k >= 1) return;

  const armCount = options.armCount ?? 4;
  const particleCount = options.particleCount ?? 42;
  const swirlSpeed = options.swirlSpeed ?? 2.8;
  const theme = options.colorTheme ?? 'void_purple';

  // Lifecycle opacity & dilation
  const openK = easeOutCubic(clamp(age / 0.35, 0, 1));
  const closeFade = age > duration - 0.45 ? Math.max(0, (duration - age) / 0.45) : 1.0;
  const globalFade = openK * closeFade;

  const currentRadius = radius * openK;
  const coreR = options.coreRadius ?? (radius * 0.18);

  // Palette resolution
  const isPurple = theme === 'void_purple';
  const isCobalt = theme === 'cobalt_storm';
  const colorArmOuter = isPurple ? 'rgba(168, 85, 247, 0.15)' : (isCobalt ? 'rgba(56, 189, 248, 0.15)' : 'rgba(163, 230, 53, 0.15)');
  const colorArmCore = isPurple ? '#c084fc' : (isCobalt ? '#38bdf8' : '#bef264');
  const colorHorizon = isPurple ? '#a855f7' : (isCobalt ? '#0284c7' : '#65a30d');
  const colorCorona = isPurple ? '#38bdf8' : (isCobalt ? '#e0f2fe' : '#fef08a');

  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = globalFade;

  // Ground isometric perspective flattening
  ctx.scale(1, 0.55);

  // A. Ambient Gravitational Vacuum Well
  const wellGrad = ctx.createRadialGradient(0, 0, coreR * 0.5, 0, 0, currentRadius);
  wellGrad.addColorStop(0, '#06020f');
  wellGrad.addColorStop(0.35, isPurple ? 'rgba(30, 27, 75, 0.65)' : 'rgba(15, 23, 42, 0.65)');
  wellGrad.addColorStop(0.8, isPurple ? 'rgba(88, 28, 135, 0.25)' : 'rgba(3, 105, 161, 0.25)');
  wellGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = wellGrad;
  ctx.beginPath();
  ctx.arc(0, 0, currentRadius, 0, TAU);
  ctx.fill();

  // B. Multi-Arm Logarithmic Swirling Dust Lines
  for (let a = 0; a < armCount; a++) {
    const baseAngle = (a * TAU) / armCount + t * swirlSpeed;
    const steps = 26;

    ctx.save();
    ctx.setLineDash([10, 14]);
    ctx.lineDashOffset = -t * 62 - a * 15;

    // Linear gradient along arm
    const armGrad = ctx.createLinearGradient(
      Math.cos(baseAngle) * currentRadius,
      Math.sin(baseAngle) * currentRadius,
      0, 0
    );
    armGrad.addColorStop(0, colorArmOuter);
    armGrad.addColorStop(0.5, colorArmCore);
    armGrad.addColorStop(1.0, '#ffffff');

    ctx.strokeStyle = armGrad;
    ctx.lineWidth = 2.2;

    ctx.beginPath();
    for (let s = 0; s <= steps; s++) {
      const ratio = s / steps;
      // Logarithmic spiral progression from outer radius to core
      const r = mix(currentRadius, coreR, Math.pow(ratio, 1.25));
      const theta = baseAngle + 3.8 * Math.pow(ratio, 1.1);
      const px = Math.cos(theta) * r;
      const py = Math.sin(theta) * r;

      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  // C. Keplerian Orbital Accretion Dust Particles
  for (let i = 0; i < particleCount; i++) {
    const seed = i * 47 + 11;
    const baseR = coreR + (vfxHash(seed) * (currentRadius - coreR));
    // Suction drift inwards toward core
    const cycleTime = 1.8 + vfxHash(seed + 3) * 0.8;
    const collapseT = ((t + vfxHash(seed + 7) * cycleTime) % cycleTime) / cycleTime;
    const r = mix(currentRadius * 0.98, coreR, easeInQuad(collapseT));

    // Orbital speed increases dramatically as distance to core decreases (Keplerian speed)
    const angularSpeed = swirlSpeed * Math.pow(currentRadius / (r + 15), 0.85);
    const theta = (vfxHash(seed + 13) * TAU) + (t * angularSpeed);

    const px = Math.cos(theta) * r;
    const py = Math.sin(theta) * r;

    // Curved motion blur trail arc behind particle
    const trailSpan = 0.32;
    const trailStartTheta = theta - trailSpan;
    ctx.strokeStyle = colorArmCore;
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = globalFade * (0.35 + 0.65 * (1 - collapseT));

    ctx.beginPath();
    ctx.arc(0, 0, r, trailStartTheta, theta);
    ctx.stroke();

    // Particle speck
    const pSize = 1.8 + 1.6 * vfxHash(seed + 21);
    ctx.fillStyle = collapseT > 0.7 ? '#ffffff' : colorArmCore;
    ctx.fillRect(px - pSize * 0.5, py - pSize * 0.5, pSize, pSize);
  }

  // D. Singularity Eye & Swirling Event Horizon
  ctx.save();
  // Deep black hole void core
  ctx.fillStyle = '#06020f';
  ctx.beginPath();
  ctx.arc(0, 0, coreR * 1.05, 0, TAU);
  ctx.fill();

  // Chromatic event horizon ring
  ctx.strokeStyle = colorHorizon;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, coreR, 0, TAU);
  ctx.stroke();

  // Outer corona glow
  ctx.strokeStyle = colorCorona;
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = globalFade * (0.6 + 0.4 * Math.sin(t * 12));
  ctx.beginPath();
  ctx.arc(0, 0, coreR * 1.25, 0, TAU);
  ctx.stroke();

  // E. Inward Magnetic Flux Pinch Arcs
  if (options.showInflowArcs !== false) {
    ctx.lineWidth = 2.0;
    ctx.strokeStyle = '#ffffff';
    for (let p = 0; p < 4; p++) {
      const pa = p * (TAU / 4) - t * 4;
      ctx.beginPath();
      ctx.arc(0, 0, coreR * (0.6 + 0.4 * ((t * 2 + p * 0.25) % 1)), pa, pa + 0.7);
      ctx.stroke();
    }
  }
  ctx.restore();

  // F. Peripheral Suction Wind Cavitation Lines
  if (options.showSuctionVectors !== false) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.2;
    for (let w = 0; w < 6; w++) {
      const wa = (w * TAU) / 6 + t * 0.4;
      const wr1 = currentRadius * 1.05;
      const wr2 = currentRadius * 0.88;
      ctx.beginPath();
      ctx.moveTo(Math.cos(wa) * wr1, Math.sin(wa) * wr1);
      ctx.lineTo(Math.cos(wa + 0.15) * wr2, Math.sin(wa + 0.15) * wr2);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

export interface ShockTrooperTrailOptions {
  corridorWidth?: number;       // Width of ground churn channel (default: 44)
  cloudCount?: number;          // Number of billowing dust puffs (default: 14)
  skidRuts?: boolean;           // Draw twin friction skid ruts (default: true)
  machBowWave?: boolean;        // Draw frontal supersonic shockwave (default: true)
  flyingGrit?: boolean;         // Draw ejected dirt clods & pebbles (default: true)
  colorTheme?: 'earthen_dust' | 'molten_ash' | 'spectral_mire';
}

/**
 * 6.5 Shock Trooper Dust Charging Trail
 * - Twin ground friction skid ruts with dark erosion & friction scorch marks
 * - Rolling billows of volumetric dust expanding & rising on alternating flanks behind the runner
 * - Frontal supersonic Mach bow wave pushing compressed air sideways with cavitation speed lines
 * - Ballistic ejected dirt clods & stone shards kicked backwards with gravity drop
 */
export function drawShockTrooperChargingTrail(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  curX: number,
  curY: number,
  dir: number,
  trailLength: number,
  age: number,
  life = 0.8,
  options: ShockTrooperTrailOptions = {}
): void {
  const k = clamp(age / life, 0, 1);
  if (k >= 1) return;

  const corridorWidth = options.corridorWidth ?? 44;
  const cloudCount = options.cloudCount ?? 14;
  const showRuts = options.skidRuts !== false;
  const showBow = options.machBowWave !== false;
  const showGrit = options.flyingGrit !== false;
  const theme = options.colorTheme ?? 'earthen_dust';

  const fade = Math.max(0, 1 - Math.pow(k, 1.25));

  // Color theme setup
  const isMolten = theme === 'molten_ash';
  const isMire = theme === 'spectral_mire';
  const colorDustBase = isMolten ? '#451a03' : (isMire ? '#14532d' : '#786551');
  const colorDustMid = isMolten ? '#78350f' : (isMire ? '#166534' : '#a89276');
  const colorDustHighlight = isMolten ? '#f59e0b' : (isMire ? '#86efac' : '#d7be98');
  const colorRut = isMolten ? '#292524' : (isMire ? '#052e16' : '#1c1917');
  const colorScorch = isMolten ? '#ea580c' : (isMire ? '#22c55e' : '#b45309');

  ctx.save();
  ctx.translate(curX, curY);
  ctx.rotate(dir);
  ctx.globalAlpha = fade;

  const effectiveLen = Math.max(20, trailLength);
  const halfW = corridorWidth * 0.5;

  // -------------------------------------------------------------
  // A. Twin Friction Skid Ruts & Churned Earth Trench
  // -------------------------------------------------------------
  if (showRuts) {
    const rutOffsets = [-halfW * 0.65, halfW * 0.65];

    for (const rutY of rutOffsets) {
      // Dark Gouged Trench
      ctx.strokeStyle = colorRut;
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-effectiveLen, rutY);
      ctx.lineTo(0, rutY);
      ctx.stroke();

      // Glowing Scorch / Friction Core
      ctx.strokeStyle = colorScorch;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-effectiveLen * 0.85, rutY);
      ctx.lineTo(-4, rutY);
      ctx.stroke();

      // Lateral Churned Earth Teeth along the trench
      ctx.fillStyle = colorRut;
      const teethCount = Math.floor(effectiveLen / 24);
      for (let t = 0; t < teethCount; t++) {
        const tx = -t * 24 - 12;
        const toothSign = (t % 2 === 0 ? 1 : -1);
        ctx.beginPath();
        ctx.moveTo(tx - 4, rutY);
        ctx.lineTo(tx, rutY + toothSign * 5);
        ctx.lineTo(tx + 4, rutY);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // -------------------------------------------------------------
  // B. Rolling Billows of Volumetric Dust (Alternating Flanks)
  // -------------------------------------------------------------
  for (let i = 0; i < cloudCount; i++) {
    const cloudProgress = i / (cloudCount - 1);
    const cloudX = -effectiveLen * cloudProgress;
    // Alternating flanks with procedural jitter
    const flankSign = i % 2 === 0 ? 1 : -1;
    const lateralDist = halfW * (0.45 + 0.55 * vfxHash(i * 17));
    const cloudY = flankSign * lateralDist;

    // Older clouds near tail expand more and billow upward (-Y in world coordinates)
    const puffAge = clamp(k + cloudProgress * 0.5, 0, 1);
    const puffRadius = (12 + (i % 3) * 4) * (0.8 + puffAge * 1.5);
    const puffAlpha = Math.max(0, (1 - puffAge) * 0.8);

    ctx.save();
    ctx.translate(cloudX, cloudY);
    ctx.globalAlpha = fade * puffAlpha;

    // Volumetric Dual-Tone Dust Puff (3 overlapping circles)
    for (let c = 0; c < 3; c++) {
      const subOx = (c - 1) * (puffRadius * 0.35);
      const subOy = (c % 2 === 0 ? -1 : 1) * (puffRadius * 0.25);
      const subR = puffRadius * (0.8 + c * 0.1);

      // Base Body Shading
      ctx.fillStyle = colorDustBase;
      ctx.beginPath();
      ctx.arc(subOx, subOy, subR, 0, TAU);
      ctx.fill();

      // Midtone Fill
      ctx.fillStyle = colorDustMid;
      ctx.beginPath();
      ctx.arc(subOx - 2, subOy - 2, subR * 0.78, 0, TAU);
      ctx.fill();

      // Highlight Crest
      ctx.fillStyle = colorDustHighlight;
      ctx.beginPath();
      ctx.arc(subOx - 4, subOy - 4, subR * 0.45, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // -------------------------------------------------------------
  // C. Frontal Supersonic Mach Bow Wave / Displacement Cone
  // -------------------------------------------------------------
  if (showBow) {
    ctx.save();
    const coneLen = 22 + k * 18;
    const coneW = halfW * 1.35;

    // Parabolic Air Compression Shock Wavefront
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.8 * (1 - k * 0.6);
    ctx.beginPath();
    ctx.moveTo(-coneLen, -coneW);
    ctx.quadraticCurveTo(8, 0, -coneLen, coneW);
    ctx.stroke();

    // Secondary Air Refraction Halo
    ctx.strokeStyle = colorDustHighlight;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-coneLen * 1.2, -coneW * 1.15);
    ctx.quadraticCurveTo(14, 0, -coneLen * 1.2, coneW * 1.15);
    ctx.stroke();

    // Wind Cavitation Speed Lines trailing backwards
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.2;
    for (let s of [-coneW * 0.75, -coneW * 0.35, coneW * 0.35, coneW * 0.75]) {
      ctx.beginPath();
      ctx.moveTo(-4, s);
      ctx.lineTo(-effectiveLen * 0.35, s);
      ctx.stroke();
    }
    ctx.restore();
  }

  // -------------------------------------------------------------
  // D. Ballistic Ejected Ground Debris (Kicked Backwards)
  // -------------------------------------------------------------
  if (showGrit) {
    const gritCount = 14;
    for (let g = 0; g < gritCount; g++) {
      const seed = g * 37 + 19;
      const throwSpeed = 120 + 160 * vfxHash(seed);
      const throwAngle = Math.PI + (vfxHash(seed + 5) - 0.5) * 0.7; // Backwards cone
      const dist = throwSpeed * age;
      const gx = Math.cos(throwAngle) * dist;
      const gy = Math.sin(throwAngle) * dist;

      const gSize = 2.0 + 2.0 * vfxHash(seed + 11);
      ctx.fillStyle = g % 2 === 0 ? colorRut : colorDustMid;
      ctx.fillRect(gx, gy, gSize, gSize);

      // White friction spark
      if (g % 3 === 0) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(gx - 1, gy - 1, 2, 2);
      }
    }
  }

  ctx.restore();
}

/**
 * Monster Sprint & Dash Ground Dust Trail
 * Kicks up multi-lobe billowing dust clouds, ground skid ruts, and flying pebbles behind charging feet.
 */
export function drawMonsterSprintDustTrail(
  ctx: CanvasRenderingContext2D,
  footX: number,
  footY: number,
  facing: number,
  speed: number,
  age: number,
  t: number,
  biome = 'biome_drowned_necropolis'
): void {
  const theme = biome.includes('forge') ? 'molten' : biome.includes('tidal') ? 'mire' : 'earth';
  const colorBase = theme === 'molten' ? '#451a03' : theme === 'mire' ? '#143823' : '#3e3125';
  const colorMid = theme === 'molten' ? '#9a3412' : theme === 'mire' ? '#22543d' : '#786551';
  const colorCrest = theme === 'molten' ? '#f59e0b' : theme === 'mire' ? '#68d391' : '#c4b093';

  ctx.save();

  // A. Ground friction skid rut trailing behind feet
  const rutW = Math.max(12, Math.min(38, speed * 0.12));
  ctx.strokeStyle = colorBase;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(footX, footY - 1);
  ctx.lineTo(footX - facing * rutW, footY - 1);
  ctx.stroke();

  // B. Multi-lobe volumetric retro dust puffs
  const puffCount = 3;
  for (let i = 0; i < puffCount; i++) {
    const puffAge = (age * 2.5 + i * 0.3) % 1;
    const fade = Math.max(0, 1 - puffAge);
    const expand = 3.5 + puffAge * 12;
    const px = footX - facing * (8 + i * 8 + puffAge * 18);
    const py = footY - 2 - puffAge * 6 + Math.sin(t * 14 + i) * 1.5;

    ctx.save();
    ctx.translate(px, py);
    ctx.globalAlpha = fade * 0.78;

    // Dark body lobe
    ctx.fillStyle = colorBase;
    ctx.beginPath();
    ctx.arc(0, 0, expand, 0, TAU);
    ctx.fill();

    // Midtone fill
    ctx.fillStyle = colorMid;
    ctx.beginPath();
    ctx.arc(-facing * 1.2, -1, expand * 0.72, 0, TAU);
    ctx.fill();

    // Highlight crest
    ctx.fillStyle = colorCrest;
    ctx.beginPath();
    ctx.arc(-facing * 2.2, -1.8, expand * 0.38, 0, TAU);
    ctx.fill();

    ctx.restore();
  }

  // C. Flying kicked-up dirt flecks
  ctx.fillStyle = colorBase;
  for (let g = 0; g < 3; g++) {
    const gProg = (age * 3.8 + g * 0.33) % 1;
    const gx = footX - facing * (10 + g * 7 + gProg * 24);
    const gy = footY - 3 - Math.sin(gProg * Math.PI) * 10;
    const gAlpha = Math.max(0, 1 - gProg);
    ctx.globalAlpha = gAlpha * 0.82;
    ctx.fillRect(gx, gy, 2.2, 2.2);
  }

  ctx.restore();
}

/**
 * Monster Sprint & Dash Red Eye Glow
 * Aggressive horizontal light streak, radiant bloom aura, and specular white-hot pupil flare.
 */
export function drawMonsterRedEyeGlow(
  ctx: CanvasRenderingContext2D,
  eyeX: number,
  eyeY: number,
  facing: number,
  speed: number,
  t: number,
  isWindingUp = false
): void {
  ctx.save();
  const intensity = isWindingUp ? 1.4 : Math.min(1.5, 0.85 + (speed / 180) * 0.65);

  // A. Horizontal Sweeping Red Eye Light Trail (berserk dash light streak)
  const streakLen = Math.max(16, Math.min(46, (speed > 0 ? (speed * 0.15) : 18) + (isWindingUp ? 14 : 0)));
  const grad = ctx.createLinearGradient(eyeX, eyeY, eyeX - facing * streakLen, eyeY);
  grad.addColorStop(0, 'rgba(255, 30, 30, 0.95)');
  grad.addColorStop(0.35, 'rgba(220, 38, 38, 0.65)');
  grad.addColorStop(1, 'rgba(185, 28, 28, 0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(eyeX, eyeY - 2.2);
  ctx.lineTo(eyeX - facing * streakLen, eyeY - 0.5);
  ctx.lineTo(eyeX - facing * streakLen * 0.72, eyeY + 1.0);
  ctx.lineTo(eyeX, eyeY + 2.2);
  ctx.closePath();
  ctx.fill();

  // B. Blooming Radial Red Eye Aura
  const bloomR = (isWindingUp ? 8 : 6) * intensity;
  const radGrad = ctx.createRadialGradient(eyeX, eyeY, 0.5, eyeX, eyeY, bloomR);
  radGrad.addColorStop(0, 'rgba(255, 20, 20, 0.88)');
  radGrad.addColorStop(0.45, 'rgba(239, 68, 68, 0.42)');
  radGrad.addColorStop(1, 'rgba(185, 28, 28, 0)');
  ctx.fillStyle = radGrad;
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, bloomR, 0, TAU);
  ctx.fill();

  // C. Intense Crimson Iris Core
  ctx.fillStyle = '#ff0033';
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, 2.5 * Math.min(1.3, intensity), 0, TAU);
  ctx.fill();

  // D. Specular Hot-White Glint Pupil
  const pulse = 0.5 + 0.5 * Math.sin(t * 18);
  ctx.fillStyle = pulse > 0.28 ? '#ffffff' : '#fecaca';
  ctx.fillRect(eyeX - 1, eyeY - 1, 2, 2);

  // E. Sharp Cross Lens Flare Gleam
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(eyeX - 4, eyeY); ctx.lineTo(eyeX + 4, eyeY);
  ctx.moveTo(eyeX, eyeY - 3); ctx.lineTo(eyeX, eyeY + 3);
  ctx.stroke();

  ctx.restore();
}

/**
 * Guard Break Shatter Visual Feedback
 * Violent crystalline / glass shield polygon fractures, shockwave ring, and flying sparks.
 */
export function drawGuardBreakShatterFX(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  age: number,
  life = 0.65
): void {
  const k = clamp(age / life, 0, 1);
  if (k >= 1) return;
  const fade = Math.max(0, 1 - k);

  ctx.save();
  ctx.translate(cx, cy);

  // 1. Expanding Shield Fracture Shockwave Ring
  const shockR = 24 + k * 80;
  ctx.strokeStyle = `rgba(245, 158, 11, ${fade * 0.95})`;
  ctx.lineWidth = 3.5 * fade;
  ctx.beginPath();
  ctx.arc(0, 0, shockR, 0, TAU);
  ctx.stroke();

  // 2. High-speed Flying Glass / Crystalline Shield Polygon Shards (8 shards)
  const shardCount = 8;
  for (let i = 0; i < shardCount; i++) {
    const ang = (i * TAU / shardCount) + (i % 2 === 0 ? 0.2 : -0.2);
    const dist = (16 + (i % 3) * 12) + k * (85 + (i % 2) * 40);
    const sx = Math.cos(ang) * dist;
    const sy = Math.sin(ang) * dist + k * k * 24; // Gravity drop
    const rot = ang + k * 4.5 * (i % 2 === 0 ? 1 : -1);
    const sz = (7 + (i % 3) * 4) * fade;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rot);
    ctx.globalAlpha = fade;

    // Outer crystal shard body
    ctx.fillStyle = i % 2 === 0 ? '#fbbf24' : '#ef4444';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -sz);
    ctx.lineTo(sz * 0.65, sz * 0.35);
    ctx.lineTo(0, sz * 0.85);
    ctx.lineTo(-sz * 0.65, sz * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  // 3. Crisp Sparks
  ctx.fillStyle = '#ffffff';
  for (let s = 0; s < 10; s++) {
    const sAng = s * TAU / 10 + 0.3;
    const sDist = k * 95 * (0.6 + 0.4 * ((s * 13) % 7) / 7);
    ctx.globalAlpha = fade * 0.9;
    ctx.fillRect(Math.cos(sAng) * sDist - 1.5, Math.sin(sAng) * sDist - 1.5, 3, 3);
  }

  // 4. "GUARD BREAK" bold retro arcade text
  ctx.globalAlpha = fade;
  ctx.fillStyle = '#ef4444';
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 3;
  ctx.font = '900 15px "Impact", "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.strokeText('GUARD BREAK!', 0, -28 - k * 16);
  ctx.fillText('GUARD BREAK!', 0, -28 - k * 16);

  ctx.restore();
}

