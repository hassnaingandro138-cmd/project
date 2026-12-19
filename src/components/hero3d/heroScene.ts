import * as THREE from 'three';
import { createDisposableRegistry } from '../intro3d/texturesAndMaterials';
import {
  createHeroEnvTexture,
  createHeroFloorMaps,
  createImageBadgeTexture,
  createMountainSunsetTexture,
  createRadialGlowTexture,
} from './heroTextures';
import { buildRobotMascot } from './robotMascot';

export interface HeroSceneOptions {
  container: HTMLElement;
  initialImageDataUrl?: string | null;
  animationsEnabled?: boolean;
  isAnalyzing?: boolean;
  onImageCardClick?: () => void;
}

export interface HeroSceneController {
  setImageDataUrl: (url: string | null) => void;
  setAnalyzing: (analyzing: boolean) => void;
  setAnimationsEnabled: (enabled: boolean) => void;
  dispose: () => void;
}

// Module-scope reusable math helpers (zero per-frame GC allocation)
const _pointerTarget = new THREE.Vector2(0, 0);
const _pointerSmooth = new THREE.Vector2(0, 0);
const _camTarget = new THREE.Vector3();
const _lookTarget = new THREE.Vector3(0, 1.55, 0);
const _blueColor = new THREE.Color('#2563eb');
const _cyanColor = new THREE.Color('#06b6d4');
const _violetColor = new THREE.Color('#9333ea');
const _purpleColor = new THREE.Color('#a855f7');
const _magentaColor = new THREE.Color('#d946ef');
const _tmpColor = new THREE.Color();
const _tmpVec = new THREE.Vector3();

function buildGlowPedestal(
  radius: number,
  height: number,
  darkAlloyMat: THREE.Material,
  chromeMat: THREE.Material,
  glowMat: THREE.Material,
  radialGlowTex: THREE.Texture,
  haloColor: number,
  reg: ReturnType<typeof createDisposableRegistry>
): { group: THREE.Group; topY: number } {
  const group = new THREE.Group();

  // Bottom wide tier flush at y = 0
  const baseH = height * 0.42;
  const base = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(radius * 0.96, radius * 1.06, baseH, 48)),
    darkAlloyMat
  );
  base.position.y = baseH / 2;
  base.receiveShadow = true;
  base.castShadow = true;
  group.add(base);

  // Lower glowing rim ring
  const lowRing = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(radius * 0.99, 0.026, 12, 48)),
    glowMat
  );
  lowRing.rotation.x = Math.PI / 2;
  lowRing.position.y = baseH + 0.01;
  group.add(lowRing);

  // Middle brushed chrome step
  const midH = height * 0.34;
  const mid = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(radius * 0.82, radius * 0.88, midH, 48)),
    chromeMat
  );
  mid.position.y = baseH + midH / 2;
  mid.receiveShadow = true;
  group.add(mid);

  // Upper dark deck platform
  const topH = height * 0.24;
  const top = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(radius * 0.74, radius * 0.78, topH, 48)),
    darkAlloyMat
  );
  top.position.y = baseH + midH + topH / 2;
  top.receiveShadow = true;
  group.add(top);

  const topY = baseH + midH + topH;

  // Crisp glowing top perimeter ring
  const topRing = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(radius * 0.74, 0.022, 12, 48)),
    glowMat
  );
  topRing.rotation.x = Math.PI / 2;
  topRing.position.y = topY + 0.008;
  group.add(topRing);

  // Soft floor contact glow halo directly under pedestal (offset slightly to prevent z-fighting)
  const haloMat = reg.track(
    new THREE.MeshBasicMaterial({
      map: radialGlowTex,
      color: haloColor,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const halo = new THREE.Mesh(
    reg.track(new THREE.PlaneGeometry(radius * 3.1, radius * 3.1)),
    haloMat
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.018;
  group.add(halo);

  return { group, topY };
}

export function initHeroScene(options: HeroSceneOptions): HeroSceneController | null {
  const { container, onImageCardClick } = options;

  // Probe WebGL support & detect software WebGL renderer (cost scaling only)
  const probeCanvas = document.createElement('canvas');
  const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
  if (!probeGl) return null;

  let isSoftwareGl = false;
  try {
    const ext = probeGl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probeGl.RENDERER;
    const gpuName = String(probeGl.getParameter(param) || '');
    isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuName);
    probeGl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    isSoftwareGl = false;
  }

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
  } catch {
    return null;
  }

  const width = container.clientWidth || 1280;
  const height = container.clientHeight || 680;
  renderer.setSize(width, height);
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  container.appendChild(renderer.domElement);

  let contextLost = false;
  const handleContextLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
  };
  const handleContextRestored = () => {
    contextLost = false;
  };
  renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

  const reg = createDisposableRegistry();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  let animationsEnabled = options.animationsEnabled !== false && !prefersReduced;
  let isAnalyzing = Boolean(options.isAnalyzing);
  let disposed = false;

  // --- 1. SCENE, CAMERA, FOG & STUDIO ENVIRONMENT REFLECTIONS ---
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#040717');
  scene.fog = new THREE.FogExp2('#040717', 0.036);

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.2, 80);
  camera.position.set(0, 2.05, 9.6);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const heroEnvTex = createHeroEnvTexture(reg);
  const envFromEqui = pmrem.fromEquirectangular(heroEnvTex);
  scene.environment = envFromEqui.texture;
  pmrem.dispose();

  // --- 2. BALANCED 3-POINT + SHIFTING NEON BLUE/VIOLET LIGHTING RIG ---
  const hemi = new THREE.HemisphereLight(0xc7dcff, 0x1a1040, 0.92);
  scene.add(hemi);

  // Soft warm-neutral key light so white ceramic & mountain frame look sculpted
  const keyLight = new THREE.DirectionalLight(0xf6f0ff, 2.05);
  keyLight.position.set(-4.5, 9.5, 8.5);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 26;
  keyLight.shadow.camera.left = -8;
  keyLight.shadow.camera.right = 8;
  keyLight.shadow.camera.top = 7;
  keyLight.shadow.camera.bottom = -4;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  // Dynamic shifting neon electric-blue light (left/front rim)
  const blueLight = new THREE.PointLight(0x0ea5e9, 26, 20, 1.5);
  blueLight.position.set(-4.2, 2.8, 3.2);
  scene.add(blueLight);

  // Dynamic shifting violet/purple neon light (right/back rim)
  const violetLight = new THREE.PointLight(0xa855f7, 28, 22, 1.5);
  violetLight.position.set(3.4, 3.2, 2.4);
  scene.add(violetLight);

  // Subtle back silhouette rim light behind robot & floating card
  const rimLight = new THREE.DirectionalLight(0x60a5fa, 1.15);
  rimLight.position.set(2.5, 5.5, -6.5);
  scene.add(rimLight);

  // --- 3. SHARED PROCEDURAL MATERIALS & TEXTURES ---
  const radialGlowTex = createRadialGlowTexture(reg);
  const floorMaps = createHeroFloorMaps(maxAniso, reg);

  const floorMat = reg.track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0a1026,
      map: floorMaps.map,
      roughnessMap: floorMaps.roughnessMap,
      metalness: 0.56,
      roughness: 0.22,
      clearcoat: 0.88,
      clearcoatRoughness: 0.14,
    })
  );

  const darkAlloyMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: 0x0f1529,
      metalness: 0.82,
      roughness: 0.34,
    })
  );

  const chromeMat = reg.track(
    new THREE.MeshPhysicalMaterial({
      color: 0xcbd5e1,
      metalness: 0.94,
      roughness: 0.16,
      clearcoat: 0.72,
    })
  );

  const cyanLedMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: 0xe0f7ff,
      emissive: 0x00c8ff,
      emissiveIntensity: 2.2,
      roughness: 0.15,
    })
  );

  const violetLedMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: 0xf5e8ff,
      emissive: 0xa855f7,
      emissiveIntensity: 2.1,
      roughness: 0.15,
    })
  );

  // --- 4. FUTURISTIC ARCHITECTURAL STUDIO STAGE & REFLECTIVE FLOOR ---
  const floor = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(18, 18, 0.3, 64)), floorMat);
  floor.position.set(0, -0.15, 0);
  floor.receiveShadow = true;
  scene.add(floor);

  // Subtle curved midnight navy studio backdrop wall behind the pedestals
  const backWallMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: 0x060a1e,
      metalness: 0.45,
      roughness: 0.58,
      side: THREE.BackSide,
    })
  );
  const studioShell = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(11.5, 11.5, 9.5, 48, 1, true, Math.PI * 0.55, Math.PI * 0.9)),
    backWallMat
  );
  studioShell.position.set(0, 4.4, 2.5);
  scene.add(studioShell);

  // Vertical illuminated architectural light strip pillars flanking the studio backdrop
  const brightWhiteCyanMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xbae6fd,
      emissiveIntensity: 3.1,
      roughness: 0.1,
    })
  );
  const leftPillar = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(0.18, 7.2, 0.14)),
    brightWhiteCyanMat
  );
  leftPillar.position.set(-4.65, 3.6, -2.55);
  leftPillar.rotation.z = -0.02;
  scene.add(leftPillar);

  const leftOuterGlow = new THREE.Mesh(
    reg.track(new THREE.PlaneGeometry(0.95, 7.2)),
    reg.track(
      new THREE.MeshBasicMaterial({
        map: radialGlowTex,
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );
  leftOuterGlow.position.set(-4.65, 3.6, -2.42);
  scene.add(leftOuterGlow);

  const rightPillar = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(0.12, 6.8, 0.12)),
    violetLedMat
  );
  rightPillar.position.set(5.9, 3.4, -3.6);
  rightPillar.rotation.z = 0.06;
  scene.add(rightPillar);

  // Subtle floor specular bloom pools matching left cyan & right magenta reflections in reference
  const cyanFloorPool = new THREE.Mesh(
    reg.track(new THREE.PlaneGeometry(6.8, 5.4)),
    reg.track(
      new THREE.MeshBasicMaterial({
        map: radialGlowTex,
        color: 0x0ea5e9,
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );
  cyanFloorPool.rotation.x = -Math.PI / 2;
  cyanFloorPool.position.set(-2.55, 0.015, 0.75);
  scene.add(cyanFloorPool);

  const magentaFloorPool = new THREE.Mesh(
    reg.track(new THREE.PlaneGeometry(7.2, 5.8)),
    reg.track(
      new THREE.MeshBasicMaterial({
        map: radialGlowTex,
        color: 0xc026d3,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );
  magentaFloorPool.rotation.x = -Math.PI / 2;
  magentaFloorPool.position.set(2.55, 0.016, 0.85);
  scene.add(magentaFloorPool);

  // Left background potted broad-leaf tropical plant (adds real studio warmth just like reference!)
  const plantGroup = new THREE.Group();
  plantGroup.position.set(-5.05, 0.92, -0.55);
  const potMat = reg.track(
    new THREE.MeshPhysicalMaterial({
      color: 0x475569,
      metalness: 0.88,
      roughness: 0.28,
      clearcoat: 0.45,
    })
  );
  const pot = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.46, 0.34, 0.95, 24)),
    potMat
  );
  pot.position.y = 0.48;
  plantGroup.add(pot);

  const soil = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.43, 0.43, 0.08, 20)),
    darkAlloyMat
  );
  soil.position.y = 0.92;
  plantGroup.add(soil);

  const leafMat = reg.track(
    new THREE.MeshPhysicalMaterial({
      color: 0x22543d,
      emissive: 0x064e3b,
      emissiveIntensity: 0.22,
      roughness: 0.38,
      metalness: 0.05,
      clearcoat: 0.4,
      side: THREE.DoubleSide,
    })
  );
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.28, 0.42, 0, 0.98);
  leafShape.quadraticCurveTo(-0.28, 0.42, 0, 0);
  const leafGeo = reg.track(new THREE.ShapeGeometry(leafShape, 10));

  const leavesPivot = new THREE.Group();
  leavesPivot.position.y = 0.95;
  plantGroup.add(leavesPivot);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + 0.3;
    const stemGroup = new THREE.Group();
    stemGroup.rotation.y = angle;
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    const scale = 0.88 + (i % 3) * 0.22;
    leaf.scale.set(scale, scale * 1.15, 1);
    leaf.position.set(0, 0.04, 0.1);
    leaf.rotation.x = 0.42 + (i % 2) * 0.26;
    leaf.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.14;
    stemGroup.add(leaf);
    leavesPivot.add(stemGroup);
  }
  scene.add(plantGroup);

  // Subtle dark horizontal studio console shelves on far left below plant
  for (let i = 0; i < 3; i++) {
    const shelf = new THREE.Mesh(
      reg.track(new THREE.BoxGeometry(1.75, 0.09, 1.0)),
      chromeMat
    );
    shelf.position.set(-4.85, 0.3 + i * 0.28, -0.45);
    scene.add(shelf);
  }

  // Large curved glowing arch bezel behind the center hero showcase
  const backArchMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: 0x101835,
      metalness: 0.78,
      roughness: 0.28,
    })
  );
  const backArch = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(6.8, 0.14, 14, 64, Math.PI)),
    backArchMat
  );
  backArch.position.set(0, 0.05, -4.4);
  scene.add(backArch);

  const backArchGlow = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(6.62, 0.025, 10, 64, Math.PI)),
    cyanLedMat
  );
  backArchGlow.position.set(0, 0.05, -4.34);
  scene.add(backArchGlow);

  // --- 5. LEFT PEDESTAL & FRIENDLY 3D AI ROBOT MASCOT ---
  const leftPedestal = buildGlowPedestal(
    1.54,
    0.42,
    darkAlloyMat,
    chromeMat,
    cyanLedMat,
    radialGlowTex,
    0x00b4ff,
    reg
  );
  leftPedestal.group.position.set(-2.9, 0, 0.74);
  scene.add(leftPedestal.group);

  const robot = buildRobotMascot(reg, maxAniso);
  // Pivot bottom-center sits flush on pedestal top surface
  robot.group.position.set(-2.9, leftPedestal.topY - 0.02, 0.74);
  robot.group.scale.setScalar(1.02);
  scene.add(robot.group);

  // --- 6. CENTER EMITTER PEDESTAL & FLOATING 3D LANDSCAPE IMAGE PANEL ---
  const centerPedestal = buildGlowPedestal(
    1.42,
    0.4,
    darkAlloyMat,
    chromeMat,
    cyanLedMat,
    radialGlowTex,
    0x38bdf8,
    reg
  );
  centerPedestal.group.position.set(-0.22, 0, -0.15);
  scene.add(centerPedestal.group);

  // Volumetric additive holographic light beam cone rising from emitter pedestal to floating card
  const beamUniforms = {
    uTime: { value: 0 },
    uColorBottom: { value: new THREE.Color('#00d2ff') },
    uColorTop: { value: new THREE.Color('#8b5cf6') },
  };
  const beamMat = reg.track(
    new THREE.ShaderMaterial({
      uniforms: beamUniforms,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColorBottom;
        uniform vec3 uColorTop;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float rays = 0.65 + 0.35 * sin(vUv.x * 62.8318 + uTime * 1.4) * sin(vUv.x * 31.4159 - uTime * 0.8);
          float vertFade = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.32, 1.0, vUv.y));
          float fresnel = pow(abs(dot(vNormal, vViewDir)), 1.35);
          vec3 col = mix(uColorBottom, uColorTop, vUv.y);
          float alpha = vertFade * fresnel * rays * 0.48;
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  const beamCone = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(1.56, 0.68, 1.24, 48, 1, true)),
    beamMat
  );
  beamCone.position.set(-0.22, centerPedestal.topY + 0.58, -0.12);
  beamCone.renderOrder = 2;
  scene.add(beamCone);

  // Floating 3D Image Panel Group (right edge angled forward toward viewer just like reference!)
  const imageCardGroup = new THREE.Group();
  const cardBaseY = 2.0;
  imageCardGroup.position.set(-0.24, cardBaseY, -0.04);
  imageCardGroup.rotation.y = 0.24;
  scene.add(imageCardGroup);

  const cardW = 2.66;
  const cardH = 1.76;

  // Translucent dark back frame backing plate
  const cardBack = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(cardW + 0.14, cardH + 0.14, 0.06)),
    reg.track(
      new THREE.MeshPhysicalMaterial({
        color: 0x0b122a,
        metalness: 0.72,
        roughness: 0.22,
        clearcoat: 0.9,
      })
    )
  );
  cardBack.position.z = -0.04;
  imageCardGroup.add(cardBack);

  // Landscape Artwork Texture (high-res procedural sunset alpine lake, replaceable on real user upload)
  const defaultLandscapeTex = createMountainSunsetTexture(maxAniso, reg);
  let userUploadedTex: THREE.Texture | null = null;

  const artMat = reg.track(
    new THREE.MeshStandardMaterial({
      map: defaultLandscapeTex,
      emissive: 0xffffff,
      emissiveMap: defaultLandscapeTex,
      emissiveIntensity: 0.34,
      roughness: 0.22,
      metalness: 0.04,
    })
  );
  const artPlane = new THREE.Mesh(reg.track(new THREE.PlaneGeometry(cardW, cardH)), artMat);
  artPlane.position.z = 0.005;
  artPlane.userData = { interactive: 'upload-card' };
  artPlane.layers.set(1);
  imageCardGroup.add(artPlane);

  // Glossy protective crystal sheen plane over artwork
  const glassOverlay = new THREE.Mesh(
    reg.track(new THREE.PlaneGeometry(cardW, cardH)),
    reg.track(
      new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        metalness: 0.06,
        roughness: 0.04,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.11,
        depthWrite: false,
      })
    )
  );
  glassOverlay.position.z = 0.025;
  glassOverlay.renderOrder = 3;
  imageCardGroup.add(glassOverlay);

  // Glowing holographic scan beam line sweeping across artwork
  const scanMat = reg.track(
    new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const scanBar = new THREE.Mesh(
    reg.track(new THREE.PlaneGeometry(cardW * 0.98, 0.065)),
    scanMat
  );
  scanBar.position.set(0, 0, 0.035);
  scanBar.renderOrder = 4;
  imageCardGroup.add(scanBar);

  // Razor-sharp neon cyan-to-violet beveled border tubes around floating card
  const hw = cardW / 2 + 0.055;
  const hh = cardH / 2 + 0.055;
  const makeBorderBar = (len: number, horiz: boolean, x: number, y: number, mat: THREE.Material) => {
    const bar = new THREE.Mesh(
      reg.track(new THREE.CylinderGeometry(0.026, 0.026, len, 12)),
      mat
    );
    if (horiz) bar.rotation.z = Math.PI / 2;
    bar.position.set(x, y, 0.015);
    imageCardGroup.add(bar);
  };
  makeBorderBar(cardW + 0.12, true, 0, hh, cyanLedMat);
  makeBorderBar(cardW + 0.12, true, 0, -hh, cyanLedMat);
  makeBorderBar(cardH + 0.12, false, -hw, 0, cyanLedMat);
  makeBorderBar(cardH + 0.12, false, hw, 0, violetLedMat);

  // Floating glowing purple glass image-icon badge at top-left corner of floating card
  const badgeTex = createImageBadgeTexture(maxAniso, reg);
  const badgeMat = reg.track(
    new THREE.MeshPhysicalMaterial({
      map: badgeTex,
      emissive: 0x7c3aed,
      emissiveMap: badgeTex,
      emissiveIntensity: 0.52,
      roughness: 0.14,
      metalness: 0.15,
      clearcoat: 1.0,
    })
  );
  const badgeTile = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(0.56, 0.56, 0.075)),
    badgeMat
  );
  badgeTile.position.set(-hw + 0.12, hh + 0.08, 0.14);
  badgeTile.rotation.y = 0.08;
  imageCardGroup.add(badgeTile);

  const badgeRim = new THREE.Mesh(
    reg.track(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.58, 0.58, 0.085))),
    reg.track(new THREE.LineBasicMaterial({ color: 0xd8b4fe }))
  );
  badgeRim.position.copy(badgeTile.position);
  badgeRim.rotation.copy(badgeTile.rotation);
  imageCardGroup.add(badgeRim);

  // --- 7. BOLD SCULPTED 3D HOLOGRAPHIC TRANSFORMATION ARROW & STREAMING LIGHT TRAIL ---
  const arrowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.16, 2.38, 0.22),
    new THREE.Vector3(1.56, 2.74, 0.34),
    new THREE.Vector3(2.02, 2.52, 0.38),
  ]);
  const arrowTubeMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: 0xfdf4ff,
      emissive: 0xd946ef,
      emissiveIntensity: 2.65,
      roughness: 0.14,
      transparent: true,
      opacity: 0.96,
    })
  );

  // Custom beveled flat curved ribbon arrow matching reference silhouette
  const flatArrowShape = new THREE.Shape();
  flatArrowShape.moveTo(0, -0.02);
  flatArrowShape.quadraticCurveTo(0.28, 0.34, 0.62, 0.26);
  flatArrowShape.lineTo(0.6, 0.39);
  flatArrowShape.lineTo(0.89, 0.16);
  flatArrowShape.lineTo(0.56, 0.01);
  flatArrowShape.lineTo(0.58, 0.13);
  flatArrowShape.quadraticCurveTo(0.3, 0.22, 0.04, -0.09);
  flatArrowShape.closePath();

  const ribbonArrowGeo = reg.track(
    new THREE.ExtrudeGeometry(flatArrowShape, {
      depth: 0.075,
      bevelEnabled: true,
      bevelThickness: 0.024,
      bevelSize: 0.02,
      bevelSegments: 3,
      curveSegments: 24,
    })
  );
  const arrowSculpt = new THREE.Mesh(ribbonArrowGeo, arrowTubeMat);
  arrowSculpt.position.set(1.12, 2.3, 0.18);
  arrowSculpt.rotation.y = 0.08;
  arrowSculpt.rotation.z = -0.14;
  scene.add(arrowSculpt);

  // Animated energy packets flowing continuously along the arc from Image Card -> Prompt Panel
  const trailCount = 26;
  const trailPositions = new Float32Array(trailCount * 3);
  const trailColors = new Float32Array(trailCount * 3);
  for (let i = 0; i < trailCount; i++) {
    const t = i / trailCount;
    arrowCurve.getPoint(t, _tmpVec);
    trailPositions[i * 3] = _tmpVec.x;
    trailPositions[i * 3 + 1] = _tmpVec.y;
    trailPositions[i * 3 + 2] = _tmpVec.z;
    _tmpColor.copy(_cyanColor).lerp(_magentaColor, t);
    trailColors[i * 3] = _tmpColor.r;
    trailColors[i * 3 + 1] = _tmpColor.g;
    trailColors[i * 3 + 2] = _tmpColor.b;
  }
  const trailGeo = reg.track(new THREE.BufferGeometry());
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
  trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
  const trailMat = reg.track(
    new THREE.PointsMaterial({
      size: 0.24,
      map: radialGlowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const trailPoints = new THREE.Points(trailGeo, trailMat);
  scene.add(trailPoints);

  // Flowing secondary neon ribbon curve looping smoothly behind pedestals
  const ribbonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4.6, 0.5, -1.2),
    new THREE.Vector3(-2.6, 1.35, -1.9),
    new THREE.Vector3(0.0, 0.95, -1.8),
    new THREE.Vector3(2.8, 1.6, -1.6),
    new THREE.Vector3(5.2, 2.2, -1.1),
  ]);
  const ribbonLine = new THREE.Mesh(
    reg.track(new THREE.TubeGeometry(ribbonCurve, 48, 0.018, 8, false)),
    reg.track(
      new THREE.MeshBasicMaterial({
        color: 0x60a5fa,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );
  scene.add(ribbonLine);

  // --- 8. FLOATING 3D GLASS GEOMETRIC CUBES (Matches Exact Reference Cube Placement) ---
  const cubeConfigs = [
    { pos: [1.34, 1.38, 0.62], size: 0.36, rot: [0.45, 0.72, 0.22], color: 0x8b5cf6 },
    { pos: [4.62, 3.28, -0.8], size: 0.44, rot: [0.55, 0.42, 0.48], color: 0x7c3aed },
    { pos: [-4.65, 3.2, -1.8], size: 0.3, rot: [0.3, 1.1, 0.2], color: 0x38bdf8 },
    { pos: [2.25, 0.72, 1.2], size: 0.2, rot: [0.8, 0.5, 0.3], color: 0xc084fc },
    { pos: [-1.55, 3.15, -1.5], size: 0.22, rot: [0.5, 0.9, 0.4], color: 0x60a5fa },
  ];
  const floatingCubes: Array<{ mesh: THREE.Group; baseY: number; phase: number; speed: number }> = [];

  cubeConfigs.forEach((cfg, idx) => {
    const g = new THREE.Group();
    const boxGeo = reg.track(new THREE.BoxGeometry(cfg.size, cfg.size, cfg.size));
    const glassCubeMat = reg.track(
      new THREE.MeshPhysicalMaterial({
        color: cfg.color,
        emissive: cfg.color,
        emissiveIntensity: 0.45,
        metalness: 0.25,
        roughness: 0.1,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      })
    );
    const cubeMesh = new THREE.Mesh(boxGeo, glassCubeMat);
    g.add(cubeMesh);

    const edges = new THREE.LineSegments(
      reg.track(new THREE.EdgesGeometry(boxGeo)),
      reg.track(
        new THREE.LineBasicMaterial({
          color: idx % 2 === 0 ? 0xe879f9 : 0x7dd3fc,
          transparent: true,
          opacity: 0.9,
        })
      )
    );
    g.add(edges);

    g.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    g.rotation.set(cfg.rot[0], cfg.rot[1], cfg.rot[2]);
    scene.add(g);
    floatingCubes.push({
      mesh: g,
      baseY: cfg.pos[1],
      phase: idx * 1.37,
      speed: 0.45 + idx * 0.12,
    });
  });

  // --- 9. AMBIENT GLOWING PARTICLES FIELD ---
  const starCount = 260;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 16;
    starPos[i * 3 + 1] = 0.2 + Math.random() * 5.8;
    starPos[i * 3 + 2] = -5.5 + Math.random() * 9.5;
    const t = Math.random();
    _tmpColor.copy(t < 0.5 ? _cyanColor : _purpleColor);
    if (t > 0.8) _tmpColor.set('#f8fafc');
    starCol[i * 3] = _tmpColor.r;
    starCol[i * 3 + 1] = _tmpColor.g;
    starCol[i * 3 + 2] = _tmpColor.b;
  }
  const starGeo = reg.track(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  const starMat = reg.track(
    new THREE.PointsMaterial({
      size: 0.13,
      map: radialGlowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const starField = new THREE.Points(starGeo, starMat);
  scene.add(starField);

  // Pre-compile shaders once on real GPU to prevent first-frame hiccup
  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // --- 10. IMAGE TEXTURE SYNC (Live update when user uploads a photo!) ---
  let latestUrlToken = '';
  const setImageDataUrl = (dataUrl: string | null) => {
    latestUrlToken = dataUrl || '';
    if (!dataUrl) {
      if (userUploadedTex) {
        userUploadedTex.dispose();
        userUploadedTex = null;
      }
      artMat.map = defaultLandscapeTex;
      artMat.emissiveMap = defaultLandscapeTex;
      artMat.needsUpdate = true;
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (disposed || latestUrlToken !== dataUrl) return;
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      tex.needsUpdate = true;
      if (userUploadedTex) userUploadedTex.dispose();
      userUploadedTex = tex;
      artMat.map = tex;
      artMat.emissiveMap = tex;
      artMat.needsUpdate = true;
    };
    img.src = dataUrl;
  };
  if (options.initialImageDataUrl) {
    setImageDataUrl(options.initialImageDataUrl);
  }

  // --- 11. POINTER PARALLAX & RAYCAST CLICK ON FLOATING IMAGE CARD ---
  const raycaster = new THREE.Raycaster();
  raycaster.layers.set(1);

  const handlePointerMove = (e: PointerEvent) => {
    const rect = container.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    _pointerTarget.x = THREE.MathUtils.clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    _pointerTarget.y = THREE.MathUtils.clamp(-((e.clientY - rect.top) / rect.height) * 2 + 1, -1, 1);
  };

  const handlePointerLeave = () => {
    _pointerTarget.set(0, 0);
  };

  const handleCanvasClick = (e: MouseEvent) => {
    if (!onImageCardClick) return;
    const rect = container.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    _tmpVec.set(nx, ny, 0);
    raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera);
    const hits = raycaster.intersectObject(artPlane, false);
    if (hits.length > 0) {
      onImageCardClick();
    }
  };

  container.addEventListener('pointermove', handlePointerMove, { passive: true });
  container.addEventListener('pointerleave', handlePointerLeave, { passive: true });
  renderer.domElement.addEventListener('click', handleCanvasClick);

  const applyCameraLayout = (w: number, h: number) => {
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };

  const handleResize = () => {
    if (!container || disposed) return;
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || 600;
    applyCameraLayout(w, h);
  };
  const resizeObserver = new ResizeObserver(handleResize);
  resizeObserver.observe(container);

  // --- 12. ANIMATION LOOP (Software-WebGL Paced, Visibility-Paused) ---
  let frameId = 0;
  let lastTime = performance.now();
  const startMs = lastTime;

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(cb, 85);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed || document.hidden) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 85);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  const scheduleNext = () => {
    if (disposed || document.hidden) return;
    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);
  };

  function tick() {
    if (disposed || document.hidden) return;
    const now = performance.now();
    const delta = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    const elapsed = (now - startMs) / 1000;
    const motionScale = animationsEnabled ? 1.0 : 0.08;

    // Smooth pointer parallax damping
    _pointerSmooth.x = THREE.MathUtils.damp(_pointerSmooth.x, _pointerTarget.x, 3.8, delta);
    _pointerSmooth.y = THREE.MathUtils.damp(_pointerSmooth.y, _pointerTarget.y, 3.8, delta);

    // Automatically shifting electric blue <-> violet neon lighting cycle
    const huePhase = 0.5 + 0.5 * Math.sin(elapsed * 0.42);
    _tmpColor.copy(_blueColor).lerp(_cyanColor, huePhase * 0.55);
    blueLight.color.copy(_tmpColor);
    blueLight.intensity = 24 + Math.sin(elapsed * 1.1) * 4 * motionScale;

    _tmpColor.copy(_violetColor).lerp(_purpleColor, 1 - huePhase * 0.65);
    violetLight.color.copy(_tmpColor);
    violetLight.intensity = 25 + Math.cos(elapsed * 0.95) * 4 * motionScale;

    // Subtle accent shift across holographic LEDs
    cyanLedMat.emissive.copy(_cyanColor).lerp(_blueColor, huePhase * 0.35);
    violetLedMat.emissive.copy(_violetColor).lerp(_magentaColor, 0.3 + 0.4 * Math.sin(elapsed * 0.6));
    arrowTubeMat.emissiveIntensity = 2.0 + Math.sin(elapsed * 2.8) * 0.55 * motionScale;

    // Animate holographic light cone shader
    beamUniforms.uTime.value = elapsed * motionScale;

    // Animate friendly 3D robot mascot
    robot.update(elapsed, delta, _pointerSmooth.x, _pointerSmooth.y, motionScale, huePhase * 0.6);

    // Float & subtly tilt center landscape image panel (keeps right edge angled forward!)
    imageCardGroup.position.y = cardBaseY + Math.sin(elapsed * 1.35) * 0.075 * motionScale;
    imageCardGroup.rotation.y = 0.24 + _pointerSmooth.x * 0.08 * motionScale;
    imageCardGroup.rotation.x = _pointerSmooth.y * 0.05 * motionScale;
    badgeTile.position.y = hh + 0.08 + Math.sin(elapsed * 2.1) * 0.03 * motionScale;
    badgeRim.position.y = badgeTile.position.y;

    // Subtle alive sway on sculpted transformation arrow & potted plant leaves
    arrowSculpt.position.y = 2.3 + Math.sin(elapsed * 1.85) * 0.045 * motionScale;
    leavesPivot.rotation.z = Math.sin(elapsed * 0.9) * 0.035 * motionScale;

    // Scanning shimmer beam glides smoothly across artwork
    const scanSpeed = isAnalyzing ? 2.6 : 0.62;
    scanBar.position.y = Math.sin(elapsed * scanSpeed) * (cardH * 0.44);
    scanMat.opacity = isAnalyzing
      ? 0.85
      : 0.24 + 0.22 * (0.5 + 0.5 * Math.cos(elapsed * scanSpeed * 2));

    // Stream glowing energy particles continuously along the Image -> Prompt arrow curve
    const tAttr = trailGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < trailCount; i++) {
      const progress = ((i / trailCount) + elapsed * (isAnalyzing ? 0.95 : 0.38) * motionScale) % 1;
      arrowCurve.getPoint(progress, _tmpVec);
      _tmpVec.y += Math.sin(progress * Math.PI * 2 + elapsed * 3 + i) * 0.04;
      tAttr.setXYZ(i, _tmpVec.x, _tmpVec.y, _tmpVec.z);
    }
    tAttr.needsUpdate = true;

    // Gently tumble floating glass cubes
    floatingCubes.forEach((fc) => {
      fc.mesh.position.y = fc.baseY + Math.sin(elapsed * fc.speed * 1.6 + fc.phase) * 0.14 * motionScale;
      fc.mesh.rotation.x += delta * 0.32 * motionScale;
      fc.mesh.rotation.y += delta * 0.44 * motionScale;
    });

    // Drift ambient star/dust particles
    starField.rotation.y = Math.sin(elapsed * 0.08) * 0.12 * motionScale;
    starField.position.y = Math.sin(elapsed * 0.24) * 0.08 * motionScale;

    // Responsive camera framing so robot + image card fit cleanly on desktop, tablet, and mobile
    const curW = container.clientWidth || 1280;
    const isNarrow = curW < 920;
    const isMobile = curW < 640;
    if (isMobile) {
      // Shift look slightly left to frame robot + landscape card nicely on vertical viewports
      _camTarget.set(-1.35 + _pointerSmooth.x * 0.28, 2.05 + _pointerSmooth.y * 0.18, 10.6);
      _lookTarget.set(-1.35, 1.62, 0);
    } else if (isNarrow) {
      _camTarget.set(-0.7 + _pointerSmooth.x * 0.35, 2.0 + _pointerSmooth.y * 0.2, 10.2);
      _lookTarget.set(-0.65, 1.65, 0);
    } else {
      // Desktop composition mirrors reference: Robot prominent left, Image Card center, Prompt Card right
      _camTarget.set(0.32 + _pointerSmooth.x * 0.52, 1.98 + _pointerSmooth.y * 0.24, 8.75);
      _lookTarget.set(0.18, 1.56, 0);
    }

    const camDamp = isSoftwareGl ? 6.5 : 3.4;
    camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTarget.x, camDamp, delta);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTarget.y, camDamp, delta);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTarget.z, camDamp, delta);
    camera.lookAt(_lookTarget);

    if (!contextLost) {
      renderer.render(scene, camera);
    }
    scheduleNext();
  }

  const handleVisibility = () => {
    if (!document.hidden && !disposed) {
      lastTime = performance.now();
      scheduleNext();
    } else {
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
    }
  };
  document.addEventListener('visibilitychange', handleVisibility);

  scheduleNext();

  return {
    setImageDataUrl,
    setAnalyzing(analyzing: boolean) {
      isAnalyzing = analyzing;
    },
    setAnimationsEnabled(enabled: boolean) {
      animationsEnabled = enabled && !prefersReduced;
    },
    dispose() {
      disposed = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('click', handleCanvasClick);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      resizeObserver.disconnect();
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      if (userUploadedTex) userUploadedTex.dispose();
      reg.disposeAll();
      envFromEqui.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
