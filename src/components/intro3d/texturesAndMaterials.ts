import * as THREE from 'three';

export interface DisposableRegistry {
  track: <T extends { dispose: () => void }>(item: T) => T;
  disposeAll: () => void;
}

export function createDisposableRegistry(): DisposableRegistry {
  const items: Array<{ dispose: () => void }> = [];
  return {
    track<T extends { dispose: () => void }>(item: T): T {
      items.push(item);
      return item;
    },
    disposeAll() {
      for (const item of items) {
        try {
          item.dispose();
        } catch {
          // Ignore already-disposed resources
        }
      }
      items.length = 0;
    },
  };
}

/**
 * Generates a realistic twilight futuristic skyline equirectangular environment texture
 * so reflective glass towers, titanium machines, and 3D typography receive rich specular reflections.
 */
export function createSkylineEnvTexture(reg: DisposableRegistry): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Deep twilight atmosphere gradient
    const sky = ctx.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0.0, '#02040b');
    sky.addColorStop(0.28, '#071026');
    sky.addColorStop(0.46, '#0d2247');
    sky.addColorStop(0.51, '#1e3a8a');
    sky.addColorStop(0.55, '#0c1836');
    sky.addColorStop(1.0, '#020409');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1024, 512);

    // Soft studio & horizon architectural glow bands for rich anisotropic reflections
    const horizonGlow = ctx.createLinearGradient(0, 220, 0, 285);
    horizonGlow.addColorStop(0, 'rgba(14, 165, 233, 0)');
    horizonGlow.addColorStop(0.5, 'rgba(56, 189, 248, 0.55)');
    horizonGlow.addColorStop(1, 'rgba(139, 92, 246, 0)');
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, 220, 1024, 65);

    // Overhead studio light strips (creates authentic cinema reflections along beveled metal)
    ctx.fillStyle = 'rgba(224, 242, 254, 0.78)';
    ctx.fillRect(110, 48, 220, 16);
    ctx.fillRect(620, 36, 260, 18);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.fillRect(380, 92, 180, 12);
    ctx.fillStyle = 'rgba(167, 139, 250, 0.55)';
    ctx.fillRect(40, 120, 150, 10);
    ctx.fillRect(820, 118, 160, 12);

    // Distant illuminated architectural tower reflections along horizon band
    for (let x = 0; x < 1024; x += 28) {
      const h = 24 + ((x * 37) % 64);
      ctx.fillStyle = x % 56 === 0 ? 'rgba(56, 189, 248, 0.25)' : 'rgba(129, 140, 248, 0.18)';
      ctx.fillRect(x + 2, 256 - h, 14, h);
    }
  }

  const tex = reg.track(new THREE.CanvasTexture(canvas));
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates brushed titanium roughness & bump maps for industrial machinery and sculpted logo metal.
 */
export function createBrushedMetalMaps(
  maxAniso: number,
  reg: DisposableRegistry
): { roughnessMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d');

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d');

  if (rCtx && bCtx) {
    rCtx.fillStyle = '#555555';
    rCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y++) {
      const streak = Math.floor(70 + Math.random() * 55);
      rCtx.fillStyle = `rgb(${streak},${streak},${streak})`;
      rCtx.fillRect(0, y, size, 1);

      const bump = Math.floor(110 + Math.random() * 36);
      bCtx.fillStyle = `rgb(${bump},${bump},${bump})`;
      bCtx.fillRect(0, y, size, 1);
    }

    // Subtle machined seam lines
    rCtx.fillStyle = '#888888';
    rCtx.fillRect(0, 64, size, 2);
    rCtx.fillRect(0, 192, size, 2);
    bCtx.fillStyle = '#383838';
    bCtx.fillRect(0, 64, size, 2);
    bCtx.fillRect(0, 192, size, 2);
  }

  const roughnessMap = reg.track(new THREE.CanvasTexture(rCanvas));
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);
  roughnessMap.anisotropy = maxAniso;

  const bumpMap = reg.track(new THREE.CanvasTexture(bCanvas));
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);
  bumpMap.anisotropy = maxAniso;

  return { roughnessMap, bumpMap };
}

/**
 * Generates realistic architectural skyscraper glass curtain-wall textures:
 * albedo (tinted architectural glass + structural mullions), emissive (subtle lit interior floors), and roughness.
 */
export function createTowerFacadeMaps(
  accentHex: string,
  maxAniso: number,
  reg: DisposableRegistry
): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;

  const cCanvas = document.createElement('canvas');
  cCanvas.width = w;
  cCanvas.height = h;
  const cCtx = cCanvas.getContext('2d');

  const eCanvas = document.createElement('canvas');
  eCanvas.width = w;
  eCanvas.height = h;
  const eCtx = eCanvas.getContext('2d');

  const rCanvas = document.createElement('canvas');
  rCanvas.width = w;
  rCanvas.height = h;
  const rCtx = rCanvas.getContext('2d');

  if (cCtx && eCtx && rCtx) {
    cCtx.fillStyle = '#0b1324';
    cCtx.fillRect(0, 0, w, h);

    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, w, h);

    // Glossy low roughness on glass panes, higher roughness on mullions
    rCtx.fillStyle = '#242424';
    rCtx.fillRect(0, 0, w, h);

    const cols = 8;
    const rows = 16;
    const cellW = w / cols;
    const cellH = h / rows;

    for (let r = 0; r < rows; r++) {
      const isLitBand = r % 5 === 1 || r % 7 === 3;
      for (let c = 0; c < cols; c++) {
        const px = c * cellW + 4;
        const py = r * cellH + 3;
        const pw = cellW - 8;
        const ph = cellH - 6;

        // Subtle glass variation
        const tone = 16 + ((r * 13 + c * 7) % 14);
        cCtx.fillStyle = `rgb(${tone}, ${tone + 12}, ${tone + 30})`;
        cCtx.fillRect(px, py, pw, ph);

        // Realistic sparse illuminated interior bays
        const seed = (r * 31 + c * 17) % 19;
        if (isLitBand && seed < 6) {
          eCtx.fillStyle = seed < 2 ? accentHex : '#bae6fd';
          eCtx.globalAlpha = seed < 2 ? 0.55 : 0.28;
          eCtx.fillRect(px + 2, py + 4, pw - 4, ph * 0.45);
          eCtx.globalAlpha = 1;
        }
      }

      // Horizontal structural floor spandrel
      cCtx.fillStyle = '#141b2d';
      cCtx.fillRect(0, r * cellH, w, 4);
      rCtx.fillStyle = '#999999';
      rCtx.fillRect(0, r * cellH, w, 4);
    }

    // Vertical structural mullions
    cCtx.fillStyle = '#161e31';
    rCtx.fillStyle = '#9a9a9a';
    for (let c = 0; c < cols; c++) {
      cCtx.fillRect(c * cellW, 0, 4, h);
      rCtx.fillRect(c * cellW, 0, 4, h);
    }
  }

  const map = reg.track(new THREE.CanvasTexture(cCanvas));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const emissiveMap = reg.track(new THREE.CanvasTexture(eCanvas));
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.anisotropy = maxAniso;

  const roughnessMap = reg.track(new THREE.CanvasTexture(rCanvas));
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAniso;

  return { map, emissiveMap, roughnessMap };
}

/**
 * Generates dark architectural basalt / slate plaza tile maps with specular puddle variation.
 */
export function createPlazaFloorMaps(
  maxAniso: number,
  reg: DisposableRegistry
): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const cCan = document.createElement('canvas');
  cCan.width = size;
  cCan.height = size;
  const cCtx = cCan.getContext('2d');

  const rCan = document.createElement('canvas');
  rCan.width = size;
  rCan.height = size;
  const rCtx = rCan.getContext('2d');

  const bCan = document.createElement('canvas');
  bCan.width = size;
  bCan.height = size;
  const bCtx = bCan.getContext('2d');

  if (cCtx && rCtx && bCtx) {
    cCtx.fillStyle = '#090d16';
    cCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#2c2c2c'; // low-ish roughness for polished wet architectural stone
    rCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    const tiles = 4;
    const step = size / tiles;

    for (let y = 0; y < tiles; y++) {
      for (let x = 0; x < tiles; x++) {
        const shade = 10 + ((x * 7 + y * 11) % 8);
        cCtx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 12})`;
        cCtx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);

        const rVal = 36 + ((x * 19 + y * 23) % 34);
        rCtx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
        rCtx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
      }
    }

    // Precision slab seams
    cCtx.strokeStyle = '#04060b';
    cCtx.lineWidth = 3;
    bCtx.strokeStyle = '#202020';
    bCtx.lineWidth = 3;
    for (let i = 0; i <= tiles; i++) {
      const p = i * step;
      cCtx.beginPath();
      cCtx.moveTo(p, 0);
      cCtx.lineTo(p, size);
      cCtx.stroke();
      cCtx.beginPath();
      cCtx.moveTo(0, p);
      cCtx.lineTo(size, p);
      cCtx.stroke();

      bCtx.beginPath();
      bCtx.moveTo(p, 0);
      bCtx.lineTo(p, size);
      bCtx.stroke();
      bCtx.beginPath();
      bCtx.moveTo(0, p);
      bCtx.lineTo(size, p);
      bCtx.stroke();
    }
  }

  const map = reg.track(new THREE.CanvasTexture(cCan));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(20, 36);
  map.anisotropy = maxAniso;

  const roughnessMap = reg.track(new THREE.CanvasTexture(rCan));
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(20, 36);
  roughnessMap.anisotropy = maxAniso;

  const bumpMap = reg.track(new THREE.CanvasTexture(bCan));
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(20, 36);
  bumpMap.anisotropy = maxAniso;

  return { map, roughnessMap, bumpMap };
}

/**
 * Generates high-detail photographic architectural scene texture for Scene 3's 3D physical gallery frame.
 */
export function createGalleryPhotographTexture(
  maxAniso: number,
  reg: DisposableRegistry
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Twilight alpine lake & brutalist glass pavilion photograph
    const sky = ctx.createLinearGradient(0, 0, 0, 310);
    sky.addColorStop(0, '#091128');
    sky.addColorStop(0.55, '#1d4ed8');
    sky.addColorStop(0.88, '#38bdf8');
    sky.addColorStop(1, '#fbbf24');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 768, 310);

    // Distant mountain ridge silhouettes
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(0, 310);
    ctx.lineTo(130, 210);
    ctx.lineTo(260, 255);
    ctx.lineTo(420, 175);
    ctx.lineTo(590, 245);
    ctx.lineTo(768, 195);
    ctx.lineTo(768, 310);
    ctx.closePath();
    ctx.fill();

    // Illuminated cantilevered glass pavilion silhouette on cliff
    ctx.fillStyle = '#020617';
    ctx.fillRect(280, 232, 230, 48);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.88)';
    ctx.fillRect(298, 244, 190, 22);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(356, 244, 8, 22);
    ctx.fillRect(428, 244, 8, 22);

    // Mirror lake water reflection
    const water = ctx.createLinearGradient(0, 310, 0, 512);
    water.addColorStop(0, '#0c4a6e');
    water.addColorStop(0.4, '#082f49');
    water.addColorStop(1, '#030712');
    ctx.fillStyle = water;
    ctx.fillRect(0, 310, 768, 202);

    // Shimmer reflection of warm pavilion window on water
    for (let y = 320; y < 480; y += 6) {
      const alpha = Math.max(0, 0.55 - (y - 320) / 300);
      ctx.fillStyle = `rgba(253, 224, 71, ${alpha})`;
      const jitter = Math.sin(y * 0.4) * 14;
      ctx.fillRect(305 + jitter, y, 170 - (y - 320) * 0.25, 2.5);
    }
  }

  const tex = reg.track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Generates holographic prompt & optical telemetry projection texture for Scene 3's risen holographic plate.
 */
export function createHologramPromptTexture(
  maxAniso: number,
  reg: DisposableRegistry
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, 768, 512);

    // Deep translucent glass backing
    ctx.fillStyle = 'rgba(6, 18, 42, 0.72)';
    ctx.fillRect(0, 0, 768, 512);

    // Fine calibrated architectural grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= 768; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (let y = 0; y <= 512; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(768, y);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, 732, 476);

    ctx.fillStyle = '#22d3ee';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText('VISION VECTOR EXTRACTION · 16 DIMENSIONS', 44, 62);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 28px "Outfit", sans-serif';
    ctx.fillText('GENERATED PROMPT ARCHITECTURE', 44, 110);

    const lines = [
      '"Cantilevered glass pavilion overlooking a twilight alpine lake,',
      'warm interior architectural glow reflecting across dark mirror water,',
      '35mm f/2.8 anamorphic lens, golden-blue hour atmospheric haze,',
      'crisp wet basalt textures, natural global illumination, 8K cinema still"',
    ];
    ctx.fillStyle = '#bae6fd';
    ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
    lines.forEach((line, idx) => {
      ctx.fillText(line, 44, 168 + idx * 36);
    });

    // Optical metadata columns
    const specs = [
      { k: 'OPTICS', v: '35mm Anamorphic · f/2.8' },
      { k: 'LIGHTING', v: 'Twilight Rim + Warm Interior' },
      { k: 'MATERIAL', v: 'Tinted Glass · Basalt · Water' },
    ];
    specs.forEach((sp, i) => {
      const bx = 44 + i * 234;
      ctx.fillStyle = 'rgba(14, 165, 233, 0.14)';
      ctx.fillRect(bx, 345, 214, 102);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, 345, 214, 102);
      ctx.fillStyle = '#38bdf8';
      ctx.font = '600 14px "JetBrains Mono", monospace';
      ctx.fillText(sp.k, bx + 14, 378);
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(sp.v, bx + 14, 412);
    });
  }

  const tex = reg.track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Generates realistic high-contrast screen display textures for Scene 4 Creative Studio monitors.
 */
export function createStudioScreenTexture(
  variant: 'image-gen' | 'video-timeline' | 'color-grade' | 'prompt-arch',
  maxAniso: number,
  reg: DisposableRegistry
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 432;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#070b16';
    ctx.fillRect(0, 0, 768, 432);

    // Top workstation header strip
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 768, 42);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 15px "JetBrains Mono", monospace';

    if (variant === 'image-gen') {
      ctx.fillText('PIXELMIND STUDIO // AI IMAGE SYNTHESIS VIEWPORT', 20, 26);
      // Render visual preview inside screen
      const imgGrad = ctx.createRadialGradient(384, 215, 18, 384, 215, 260);
      imgGrad.addColorStop(0, '#38bdf8');
      imgGrad.addColorStop(0.45, '#1d4ed8');
      imgGrad.addColorStop(1, '#090d1b');
      ctx.fillStyle = imgGrad;
      ctx.fillRect(28, 60, 480, 344);

      // Architectural silhouette inside rendered artwork
      ctx.fillStyle = '#020617';
      ctx.fillRect(140, 150, 70, 254);
      ctx.fillRect(235, 110, 95, 294);
      ctx.fillRect(355, 170, 72, 234);
      ctx.fillStyle = '#67e8f9';
      ctx.fillRect(245, 130, 14, 250);

      // Right parameter inspector bars
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(524, 60, 216, 344);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(542, 92 + i * 48, 180, 14);
        ctx.fillStyle = i % 2 === 0 ? '#06b6d4' : '#8b5cf6';
        ctx.fillRect(542, 92 + i * 48, 80 + (i * 23) % 95, 14);
      }
    } else if (variant === 'video-timeline') {
      ctx.fillText('PIXELMIND STUDIO // MULTI-SCENE VIDEO DIRECTOR', 20, 26);
      const vidGrad = ctx.createLinearGradient(28, 60, 740, 265);
      vidGrad.addColorStop(0, '#0f172a');
      vidGrad.addColorStop(0.5, '#312e81');
      vidGrad.addColorStop(1, '#0e7490');
      ctx.fillStyle = vidGrad;
      ctx.fillRect(28, 60, 712, 210);

      // Cinema aspect crop bars inside monitor
      ctx.fillStyle = '#020617';
      ctx.fillRect(28, 60, 712, 24);
      ctx.fillRect(28, 246, 712, 24);

      // Timeline tracks
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(28, 288, 712, 118);
      const trackColors = ['#06b6d4', '#3b82f6', '#8b5cf6'];
      trackColors.forEach((col, row) => {
        ctx.fillStyle = col;
        ctx.fillRect(48 + row * 38, 304 + row * 32, 220, 22);
        ctx.fillRect(300 + row * 28, 304 + row * 32, 180, 22);
        ctx.fillRect(520, 304 + row * 32, 175, 22);
      });
    } else if (variant === 'color-grade') {
      ctx.fillText('PIXELMIND STUDIO // CANVAS RELIGHT & CUTOUT ENGINE', 20, 26);
      // Split before/after studio preview
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(28, 60, 354, 344);
      const afterGrad = ctx.createLinearGradient(386, 60, 740, 404);
      afterGrad.addColorStop(0, '#0284c7');
      afterGrad.addColorStop(1, '#4c1d95');
      ctx.fillStyle = afterGrad;
      ctx.fillRect(386, 60, 354, 344);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(382, 60, 4, 344);
    } else {
      ctx.fillText('PIXELMIND STUDIO // NEURAL PROMPT ARCHITECTURE', 20, 26);
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(6, 182, 212, 0.16)' : 'rgba(139, 92, 246, 0.14)';
        ctx.fillRect(32, 68 + i * 42, 704, 30);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(48, 79 + i * 42, 260 + ((i * 97) % 360), 8);
      }
    }
  }

  const tex = reg.track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}
