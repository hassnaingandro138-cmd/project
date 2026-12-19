import * as THREE from 'three';
import type { DisposableRegistry } from '../intro3d/texturesAndMaterials';

/**
 * Equirectangular midnight studio environment map with electric-blue, violet,
 * and soft white overhead softbox strips so glossy ceramic, brushed chrome,
 * and glass materials receive authentic luxury reflections.
 */
export function createHeroEnvTexture(reg: DisposableRegistry): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0.0, '#020412');
    bg.addColorStop(0.28, '#08112e');
    bg.addColorStop(0.48, '#162d68');
    bg.addColorStop(0.54, '#241a5e');
    bg.addColorStop(0.68, '#070c22');
    bg.addColorStop(1.0, '#02030a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 512);

    // Overhead studio softbox strips for crisp white specular highlights on white ceramic & chrome
    const drawSoftbox = (x: number, y: number, w: number, h: number, color: string) => {
      const grad = ctx.createRadialGradient(
        x + w / 2,
        y + h / 2,
        4,
        x + w / 2,
        y + h / 2,
        Math.max(w, h) * 0.65
      );
      grad.addColorStop(0, color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - 40, y - 40, w + 80, h + 80);
    };

    drawSoftbox(320, 32, 360, 48, 'rgba(226, 240, 255, 0.92)');
    drawSoftbox(80, 120, 240, 110, 'rgba(56, 189, 248, 0.72)');
    drawSoftbox(700, 110, 260, 120, 'rgba(168, 85, 247, 0.75)');
    drawSoftbox(430, 200, 200, 48, 'rgba(99, 102, 241, 0.55)');
    drawSoftbox(140, 310, 180, 30, 'rgba(14, 165, 233, 0.42)');
    drawSoftbox(680, 300, 200, 32, 'rgba(192, 132, 252, 0.4)');

    // Crisp neon rim bars
    ctx.fillStyle = 'rgba(240, 249, 255, 0.85)';
    ctx.fillRect(360, 50, 280, 10);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.78)';
    ctx.fillRect(90, 225, 210, 8);
    ctx.fillStyle = 'rgba(192, 132, 252, 0.78)';
    ctx.fillRect(720, 225, 220, 8);
  }

  const tex = reg.track(new THREE.CanvasTexture(canvas));
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * High-resolution procedural sunset mountain lake landscape matching the hero concept:
 * snow-capped alpine peak with dramatic alpenglow, golden-magenta sunset clouds,
 * pine forest shoreline, and mirror-calm lake reflection.
 */
export function createMountainSunsetTexture(
  maxAniso: number,
  reg: DisposableRegistry
): THREE.CanvasTexture {
  const w = 1024;
  const h = 680;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const horizonY = h * 0.635;

    // 1. Dramatic Sunset Sky Gradient
    const sky = ctx.createLinearGradient(0, 0, w * 0.35, horizonY);
    sky.addColorStop(0.0, '#1e3570');
    sky.addColorStop(0.24, '#365da8');
    sky.addColorStop(0.46, '#7b6aa8');
    sky.addColorStop(0.68, '#d9717c');
    sky.addColorStop(0.86, '#f99546');
    sky.addColorStop(1.0, '#ffcf6b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizonY + 4);

    // Radiant warm sun bloom positioned behind right mountain ridge
    const sunX = w * 0.76;
    const sunY = horizonY * 0.68;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, w * 0.56);
    sunGlow.addColorStop(0.0, 'rgba(255, 250, 214, 0.96)');
    sunGlow.addColorStop(0.14, 'rgba(255, 200, 95, 0.72)');
    sunGlow.addColorStop(0.36, 'rgba(249, 108, 72, 0.35)');
    sunGlow.addColorStop(0.68, 'rgba(138, 74, 152, 0.14)');
    sunGlow.addColorStop(1.0, 'rgba(30, 53, 112, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, w, horizonY + 4);

    // Layered sunset clouds (warm undersides, soft lavender tops)
    const drawCloudBand = (
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      topColor: string,
      botColor: string
    ) => {
      const grad = ctx.createLinearGradient(cx, cy - ry, cx, cy + ry);
      grad.addColorStop(0, topColor);
      grad.addColorStop(0.65, botColor);
      grad.addColorStop(1, 'rgba(255, 196, 105, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, -0.08, 0, Math.PI * 2);
      ctx.fill();
    };

    drawCloudBand(170, 95, 230, 40, 'rgba(186, 134, 210, 0.42)', 'rgba(252, 138, 120, 0.55)');
    drawCloudBand(350, 145, 240, 34, 'rgba(218, 122, 178, 0.38)', 'rgba(255, 165, 92, 0.6)');
    drawCloudBand(790, 90, 260, 48, 'rgba(255, 180, 130, 0.45)', 'rgba(255, 122, 68, 0.72)');
    drawCloudBand(870, 185, 230, 42, 'rgba(255, 214, 118, 0.68)', 'rgba(255, 138, 62, 0.78)');
    drawCloudBand(620, 230, 180, 28, 'rgba(255, 230, 158, 0.55)', 'rgba(252, 150, 82, 0.45)');
    drawCloudBand(140, 230, 210, 34, 'rgba(128, 132, 200, 0.42)', 'rgba(245, 148, 132, 0.52)');
    drawCloudBand(380, 56, 200, 26, 'rgba(110, 145, 218, 0.3)', 'rgba(235, 165, 192, 0.34)');

    // 2. Distant Hazy Blue/Violet Ridge Range
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(0, horizonY - 120);
    ctx.lineTo(130, horizonY - 165);
    ctx.lineTo(260, horizonY - 98);
    ctx.lineTo(410, horizonY - 150);
    ctx.lineTo(640, horizonY - 110);
    ctx.lineTo(800, horizonY - 155);
    ctx.lineTo(940, horizonY - 92);
    ctx.lineTo(w, horizonY - 118);
    ctx.lineTo(w, horizonY);
    ctx.closePath();
    const farGrad = ctx.createLinearGradient(0, horizonY - 170, 0, horizonY);
    farGrad.addColorStop(0, '#5a6ca8');
    farGrad.addColorStop(1, '#26345d');
    ctx.fillStyle = farGrad;
    ctx.fill();

    // 3. Hero Snow-Capped Central Mountain Peak (Lit Warm Right, Cool Indigo Left)
    const peakX = w * 0.46;
    const peakY = h * 0.215;

    // Shadowed base mountain silhouette
    ctx.beginPath();
    ctx.moveTo(w * 0.04, horizonY);
    ctx.lineTo(w * 0.19, h * 0.44);
    ctx.lineTo(w * 0.31, h * 0.37);
    ctx.lineTo(peakX, peakY);
    ctx.lineTo(w * 0.61, h * 0.36);
    ctx.lineTo(w * 0.72, h * 0.42);
    ctx.lineTo(w * 0.96, horizonY);
    ctx.closePath();
    const mBaseGrad = ctx.createLinearGradient(w * 0.2, peakY, w * 0.8, horizonY);
    mBaseGrad.addColorStop(0, '#1d2d56');
    mBaseGrad.addColorStop(0.55, '#2b3963');
    mBaseGrad.addColorStop(1, '#1a2342');
    ctx.fillStyle = mBaseGrad;
    ctx.fill();

    // Sunlit right ridge face (warm golden-orange rock & alpenglow snow)
    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(w * 0.54, h * 0.31);
    ctx.lineTo(w * 0.61, h * 0.36);
    ctx.lineTo(w * 0.72, h * 0.42);
    ctx.lineTo(w * 0.88, horizonY);
    ctx.lineTo(w * 0.51, horizonY);
    ctx.lineTo(w * 0.52, h * 0.43);
    ctx.lineTo(w * 0.48, h * 0.31);
    ctx.closePath();
    const sunFace = ctx.createLinearGradient(peakX, peakY, w * 0.72, h * 0.56);
    sunFace.addColorStop(0, '#fff2e6');
    sunFace.addColorStop(0.28, '#ffc8a2');
    sunFace.addColorStop(0.58, '#c57778');
    sunFace.addColorStop(1, '#363c68');
    ctx.fillStyle = sunFace;
    ctx.fill();

    // Cool blue-white snowcap facets on left shadowed side
    const drawFacet = (pts: Array<[number, number]>, color: string) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };

    drawFacet(
      [
        [peakX, peakY],
        [w * 0.48, h * 0.31],
        [w * 0.42, h * 0.36],
        [w * 0.39, h * 0.34],
        [w * 0.35, h * 0.4],
      ],
      '#d9e6fa'
    );
    drawFacet(
      [
        [peakX, peakY],
        [w * 0.43, h * 0.32],
        [w * 0.37, h * 0.37],
        [w * 0.31, h * 0.37],
      ],
      '#a8c0e8'
    );
    drawFacet(
      [
        [w * 0.41, h * 0.36],
        [w * 0.47, h * 0.39],
        [w * 0.44, h * 0.48],
        [w * 0.36, h * 0.46],
      ],
      '#6d88be'
    );
    // Warm orange sunlit snow crest
    drawFacet(
      [
        [peakX, peakY],
        [w * 0.505, h * 0.27],
        [w * 0.54, h * 0.33],
        [w * 0.49, h * 0.35],
        [w * 0.475, h * 0.30],
      ],
      '#ffe5c4'
    );
    drawFacet(
      [
        [w * 0.54, h * 0.33],
        [w * 0.59, h * 0.37],
        [w * 0.56, h * 0.44],
        [w * 0.51, h * 0.4],
      ],
      '#ffb182'
    );
    // Dark crag accents for realistic alpine texture
    drawFacet(
      [
        [w * 0.45, h * 0.29],
        [w * 0.47, h * 0.34],
        [w * 0.435, h * 0.39],
      ],
      '#24335e'
    );
    drawFacet(
      [
        [w * 0.51, h * 0.34],
        [w * 0.535, h * 0.43],
        [w * 0.485, h * 0.48],
      ],
      '#39426e'
    );

    // Subtle mist band hugging the base of the mountain behind the pines
    const mist = ctx.createLinearGradient(0, horizonY - 56, 0, horizonY + 4);
    mist.addColorStop(0, 'rgba(255, 200, 150, 0)');
    mist.addColorStop(0.65, 'rgba(232, 180, 155, 0.28)');
    mist.addColorStop(1, 'rgba(30, 50, 82, 0.6)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, horizonY - 56, w, 60);

    // 4. Layered Evergreen Pine Forest Shoreline (Left & Right framing the peak)
    const drawPine = (px: number, baseY: number, height: number, width: number, color: string) => {
      ctx.fillStyle = color;
      const tiers = 4;
      for (let t = 0; t < tiers; t++) {
        const frac = t / tiers;
        const ty = baseY - height * (0.25 + frac * 0.72);
        const tw = width * (1 - frac * 0.52);
        const th = height * 0.38;
        ctx.beginPath();
        ctx.moveTo(px, ty - th);
        ctx.lineTo(px - tw, ty + th * 0.3);
        ctx.lineTo(px + tw, ty + th * 0.3);
        ctx.closePath();
        ctx.fill();
      }
    };

    // Distant pine line
    for (let x = 0; x < w; x += 22) {
      const dip = Math.exp(-Math.pow((x - w * 0.5) / (w * 0.28), 2));
      const treeH = (76 - dip * 36) + ((x * 29) % 34);
      const col = x > w * 0.65 ? '#1b2b2b' : '#12222c';
      drawPine(x + ((x * 7) % 10), horizonY + 6, treeH, treeH * 0.34, col);
    }

    // Foreground denser silhouette pines framing left and right
    for (let i = 0; i < 18; i++) {
      const lx = i * 24 - 10;
      const lh = 128 - i * 4.5 + ((i * 19) % 28);
      drawPine(lx, horizonY + 14, lh, lh * 0.32, '#0a1620');
    }
    for (let i = 0; i < 18; i++) {
      const rx = w - i * 24 + 10;
      const rh = 136 - i * 4.8 + ((i * 23) % 26);
      drawPine(rx, horizonY + 14, rh, rh * 0.32, '#0c1922');
    }

    // 5. Serene Mirror-Calm Alpine Lake Reflection (Copy upper scene flipped vertically!)
    const lakeH = h - horizonY;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, horizonY, w, lakeH);
    ctx.clip();

    // Flip and draw compressed reflection of sky + peak + pines
    ctx.translate(0, horizonY * 2);
    ctx.scale(1, -1);
    ctx.globalAlpha = 0.72;
    ctx.drawImage(canvas, 0, horizonY - lakeH * 1.15, w, lakeH * 1.15, 0, horizonY - lakeH * 1.15, w, lakeH * 1.15);
    ctx.restore();

    // Deep sapphire/teal water depth tint & golden sunset reflection path
    const waterTint = ctx.createLinearGradient(0, horizonY, 0, h);
    waterTint.addColorStop(0.0, 'rgba(30, 56, 98, 0.22)');
    waterTint.addColorStop(0.42, 'rgba(18, 48, 86, 0.42)');
    waterTint.addColorStop(1.0, 'rgba(5, 16, 40, 0.78)');
    ctx.fillStyle = waterTint;
    ctx.fillRect(0, horizonY, w, lakeH);

    // Subtle shimmer ripples across water surface
    for (let y = horizonY + 6; y < h; y += 5) {
      const dist = (y - horizonY) / lakeH;
      const shimmer = 0.06 + (1 - dist) * 0.14;
      const isWarm = y % 15 === 0;
      ctx.fillStyle = isWarm
        ? `rgba(255, 198, 128, ${shimmer * 0.85})`
        : `rgba(110, 195, 255, ${shimmer * 0.65})`;
      const rx = w * (0.18 + ((y * 53) % 62) / 100);
      const rw = 42 + ((y * 31) % 140) * (0.4 + dist * 0.8);
      ctx.fillRect(rx, y, rw, 1.5);
    }

    // Crisp bright horizon gleam separating forest and lake
    const lineGrad = ctx.createLinearGradient(0, horizonY, w, horizonY);
    lineGrad.addColorStop(0, 'rgba(56, 189, 248, 0.25)');
    lineGrad.addColorStop(0.5, 'rgba(255, 224, 150, 0.55)');
    lineGrad.addColorStop(1, 'rgba(251, 146, 60, 0.45)');
    ctx.fillStyle = lineGrad;
    ctx.fillRect(0, horizonY - 1, w, 2.5);
  }

  const tex = reg.track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Draws the adorable glowing cyan smiling face onto the robot mascot's curved black glass visor.
 */
export function drawRobotFace(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  blinkProgress: number,
  hueShift: number
): void {
  ctx.clearRect(0, 0, w, h);

  // Subtle deep obsidian face background
  ctx.fillStyle = '#040714';
  ctx.fillRect(0, 0, w, h);

  // Gentle screen inner ambient blue glow
  const amb = ctx.createRadialGradient(w * 0.5, h * 0.52, 18, w * 0.5, h * 0.5, w * 0.48);
  amb.addColorStop(0, 'rgba(14, 165, 233, 0.16)');
  amb.addColorStop(1, 'rgba(4, 7, 20, 0)');
  ctx.fillStyle = amb;
  ctx.fillRect(0, 0, w, h);

  // Subtle cyan->electric blue shift
  const r = Math.round(18 + hueShift * 42);
  const g = Math.round(218 - hueShift * 30);
  const b = 255;
  const strokeMain = `rgb(${r}, ${g}, ${b})`;
  const glowColor = `rgba(${r}, ${g}, ${b}, 0.85)`;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 24;

  // Happy curved ^ ^ eyes with smooth blinking
  const eyeScaleY = Math.max(0.12, 1 - blinkProgress * 0.88);
  const drawEye = (cx: number, cy: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, eyeScaleY);
    ctx.strokeStyle = strokeMain;
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.arc(0, 14, 48, Math.PI * 1.12, Math.PI * 1.88, false);
    ctx.stroke();

    // Inner bright specular core
    ctx.strokeStyle = '#e0f7ff';
    ctx.lineWidth = 9;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(0, 14, 48, Math.PI * 1.16, Math.PI * 1.84, false);
    ctx.stroke();
    ctx.restore();
  };

  drawEye(w * 0.31, h * 0.46);
  drawEye(w * 0.69, h * 0.46);

  // Cheerful smiling curved mouth
  ctx.shadowBlur = 22;
  ctx.strokeStyle = strokeMain;
  ctx.lineWidth = 17;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.62, 34, Math.PI * 0.14, Math.PI * 0.86, false);
  ctx.stroke();

  ctx.strokeStyle = '#e0f7ff';
  ctx.lineWidth = 7;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.62, 34, Math.PI * 0.18, Math.PI * 0.82, false);
  ctx.stroke();

  // Subtle rosy cyan cheek accents
  ctx.shadowBlur = 0;
  const drawCheek = (cx: number, cy: number) => {
    const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 34);
    cg.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
    cg.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();
  };
  drawCheek(w * 0.19, h * 0.64);
  drawCheek(w * 0.81, h * 0.64);

  ctx.restore();
}

/**
 * Generates the glowing "P" PIXELMIND logo emblem for the robot chest screen.
 */
export function createChestEmblemTexture(
  maxAniso: number,
  reg: DisposableRegistry
): THREE.CanvasTexture {
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#050816';
    ctx.fillRect(0, 0, s, s);

    // Subtle purple/blue radial core glow
    const bg = ctx.createRadialGradient(s * 0.5, s * 0.5, 8, s * 0.5, s * 0.5, s * 0.48);
    bg.addColorStop(0, 'rgba(139, 92, 246, 0.35)');
    bg.addColorStop(0.55, 'rgba(14, 165, 233, 0.16)');
    bg.addColorStop(1, 'rgba(5, 8, 22, 0)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, s, s);

    // Stylized geometric gradient "P"
    const grad = ctx.createLinearGradient(58, 46, 198, 210);
    grad.addColorStop(0, '#22d3ee');
    grad.addColorStop(0.45, '#3b82f6');
    grad.addColorStop(0.8, '#a855f7');
    grad.addColorStop(1, '#e879f9');

    ctx.save();
    ctx.shadowColor = '#8b5cf6';
    ctx.shadowBlur = 18;
    ctx.fillStyle = grad;

    // Stem + loop with rounded slant feel
    ctx.beginPath();
    ctx.moveTo(74, 206);
    ctx.lineTo(96, 56);
    ctx.lineTo(166, 56);
    ctx.quadraticCurveTo(206, 56, 202, 102);
    ctx.quadraticCurveTo(198, 146, 152, 146);
    ctx.lineTo(118, 146);
    ctx.lineTo(109, 206);
    ctx.closePath();
    ctx.fill();

    // Inner cutout
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#070b1e';
    ctx.beginPath();
    ctx.moveTo(123, 86);
    ctx.lineTo(156, 86);
    ctx.quadraticCurveTo(174, 86, 171, 104);
    ctx.quadraticCurveTo(169, 120, 149, 120);
    ctx.lineTo(118, 120);
    ctx.closePath();
    ctx.fill();

    // Tiny sparkle star at top-right
    ctx.fillStyle = '#f8fafc';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 10;
    const sx = 196;
    const sy = 44;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 14);
    ctx.quadraticCurveTo(sx + 2, sy - 2, sx + 14, sy);
    ctx.quadraticCurveTo(sx + 2, sy + 2, sx, sy + 14);
    ctx.quadraticCurveTo(sx - 2, sy + 2, sx - 14, sy);
    ctx.quadraticCurveTo(sx - 2, sy - 2, sx, sy - 14);
    ctx.fill();
    ctx.restore();
  }

  const tex = reg.track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Generates the small purple glass photo-icon tile floating on the top-left of the landscape card.
 */
export function createImageBadgeTexture(
  maxAniso: number,
  reg: DisposableRegistry
): THREE.CanvasTexture {
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, s, s);
    grad.addColorStop(0, '#4f46e5');
    grad.addColorStop(0.55, '#6d28d9');
    grad.addColorStop(1, '#312e81');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);

    // Subtle glass sheen diagonal
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(s * 0.72, 0);
    ctx.lineTo(0, s * 0.72);
    ctx.closePath();
    ctx.fill();

    // Crisp white landscape frame icon
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 12;
    ctx.lineJoin = 'round';
    ctx.strokeRect(48, 62, 160, 132);

    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(102, 106, 15, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(58, 184);
    ctx.lineTo(110, 132);
    ctx.lineTo(142, 162);
    ctx.lineTo(168, 134);
    ctx.lineTo(198, 184);
    ctx.closePath();
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
  }

  const tex = reg.track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Generates sleek dark navy floor roughness & subtle circular concentric sheen rings.
 */
export function createHeroFloorMaps(
  maxAniso: number,
  reg: DisposableRegistry
): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const s = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = s;
  cCanvas.height = s;
  const cCtx = cCanvas.getContext('2d');

  const rCanvas = document.createElement('canvas');
  rCanvas.width = s;
  rCanvas.height = s;
  const rCtx = rCanvas.getContext('2d');

  if (cCtx && rCtx) {
    cCtx.fillStyle = '#070a1c';
    cCtx.fillRect(0, 0, s, s);
    rCtx.fillStyle = '#383838';
    rCtx.fillRect(0, 0, s, s);

    // Subtle radial glossy finish with concentric machined rings
    const rad = cCtx.createRadialGradient(s / 2, s / 2, 20, s / 2, s / 2, s / 2);
    rad.addColorStop(0, '#12193a');
    rad.addColorStop(0.45, '#0b1028');
    rad.addColorStop(1, '#040614');
    cCtx.fillStyle = rad;
    cCtx.fillRect(0, 0, s, s);

    for (let r = 64; r < 248; r += 44) {
      cCtx.strokeStyle = 'rgba(110, 148, 255, 0.14)';
      cCtx.lineWidth = 2;
      cCtx.beginPath();
      cCtx.arc(s / 2, s / 2, r, 0, Math.PI * 2);
      cCtx.stroke();

      rCtx.strokeStyle = '#606060';
      rCtx.lineWidth = 3;
      rCtx.beginPath();
      rCtx.arc(s / 2, s / 2, r, 0, Math.PI * 2);
      rCtx.stroke();
    }
  }

  const map = reg.track(new THREE.CanvasTexture(cCanvas));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;

  const roughnessMap = reg.track(new THREE.CanvasTexture(rCanvas));
  roughnessMap.anisotropy = maxAniso;

  return { map, roughnessMap };
}

/**
 * Generates a soft glowing radial sprite texture for ambient particles & contact floor halos.
 */
export function createRadialGlowTexture(reg: DisposableRegistry): THREE.CanvasTexture {
  const s = 128;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.28, 'rgba(180, 226, 255, 0.72)');
    grad.addColorStop(0.62, 'rgba(120, 140, 255, 0.2)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
  }
  const tex = reg.track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
