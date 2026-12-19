import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type { NavSection, ThemeMode } from '../types';
import {
  createBrushedMetalMaps,
  createDisposableRegistry,
  createGalleryPhotographTexture,
  createPlazaFloorMaps,
  createSkylineEnvTexture,
  type DisposableRegistry,
} from './intro3d/texturesAndMaterials';
import { createExtrudedBrandTextGroup } from './intro3d/heroModels';

interface StudioLab3DProps {
  activeSection: NavSection;
  quality: 'low' | 'balanced' | 'high';
  animationsEnabled: boolean;
  particlesEnabled?: boolean;
  theme: ThemeMode;
  activeImageDataUrl?: string | null;
  isAnalyzing?: boolean;
  paused?: boolean;
  onSelectStation: (section: NavSection) => void;
  onHoverStation?: (station: { id: NavSection; label: string } | null) => void;
}

interface StationSpec {
  id: NavSection;
  label: string;
  subtitle: string;
  angle: number;
  radius: number;
  accent: string;
}

const LAB_STATIONS: StationSpec[] = [
  {
    id: 'image-to-prompt',
    label: 'Image to Prompt',
    subtitle: 'VISION ANALYZER',
    angle: -Math.PI * 0.72,
    radius: 5.5,
    accent: '#22d3ee',
  },
  {
    id: 'image-generator',
    label: 'Image Generator',
    subtitle: 'SYNTHESIS ENGINE',
    angle: -Math.PI * 0.45,
    radius: 5.8,
    accent: '#3b82f6',
  },
  {
    id: 'video-generator',
    label: 'Video Studio',
    subtitle: 'MOTION DIRECTOR',
    angle: -Math.PI * 0.18,
    radius: 5.5,
    accent: '#8b5cf6',
  },
  {
    id: 'prompt-enhancer',
    label: 'Prompt Studio',
    subtitle: '10 PRO TOOLS',
    angle: Math.PI * 0.18,
    radius: 5.5,
    accent: '#a855f7',
  },
  {
    id: 'image-editor',
    label: 'Image Editor',
    subtitle: 'CANVAS & CUTOUT',
    angle: Math.PI * 0.45,
    radius: 5.8,
    accent: '#06b6d4',
  },
  {
    id: 'ai-assistant',
    label: 'AI Assistant',
    subtitle: 'CREATIVE COPILOT',
    angle: Math.PI * 0.72,
    radius: 5.5,
    accent: '#6366f1',
  },
];

// Reusable math vectors outside tick loop (zero GC churn)
const _camPosTarget = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _currentLook = new THREE.Vector3(0, 2.2, -1.6);
const _pointerNdc = new THREE.Vector2(0, 0);
const _accentColorTarget = new THREE.Color('#22d3ee');
const _violetColorTarget = new THREE.Color('#7c3aed');

function createStationScreenTexture(
  label: string,
  subtitle: string,
  accent: string,
  maxAniso: number,
  reg: DisposableRegistry
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 288;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 512, 288);
    bg.addColorStop(0, '#060c1c');
    bg.addColorStop(1, '#0c1630');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 288);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 5;
    ctx.strokeRect(10, 10, 492, 268);

    ctx.fillStyle = accent;
    ctx.fillRect(30, 36, 54, 6);
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(subtitle, 30, 74);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 38px "Outfit", sans-serif';
    ctx.fillText(label, 30, 148);

    ctx.fillStyle = 'rgba(148, 163, 184, 0.8)';
    ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('CLICK 3D CONSOLE TO LAUNCH →', 30, 224);
  }
  const tex = reg.track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function getCameraPresetForSection(
  section: NavSection,
  isMobileViewport: boolean
): { cam: [number, number, number]; look: [number, number, number]; accent: string } {
  const distBoost = isMobileViewport ? 3.2 : 0;
  switch (section) {
    case 'dashboard':
      return {
        cam: [0, 3.05, 10.6 + distBoost],
        look: [0, 2.05, -1.6],
        accent: '#22d3ee',
      };
    case 'image-to-prompt':
      return {
        cam: [3.8, 2.7, 9.4 + distBoost],
        look: [-1.1, 2.2, -1.8],
        accent: '#06b6d4',
      };
    case 'image-generator':
    case 'storyboard-studio':
    case 'video-generator':
    case 'video-editor':
      return {
        cam: [-4.1, 3.1, 9.8 + distBoost],
        look: [1.0, 2.2, -1.8],
        accent: '#3b82f6',
      };
    case 'image-editor':
    case 'background-remover':
      return {
        cam: [3.2, 2.4, 8.9 + distBoost],
        look: [-0.8, 2.0, -1.6],
        accent: '#0ea5e9',
      };
    case 'prompt-enhancer':
    case 'ai-assistant':
      return {
        cam: [-3.4, 2.6, 9.2 + distBoost],
        look: [0.8, 2.3, -1.8],
        accent: '#8b5cf6',
      };
    case 'media-library':
    case 'projects':
    case 'history':
    case 'favorites':
    case 'settings':
    default:
      return {
        cam: [0, 4.6, 11.8 + distBoost],
        look: [0, 1.8, -1.6],
        accent: '#6366f1',
      };
  }
}

export default function StudioLab3D({
  activeSection,
  quality,
  animationsEnabled,
  particlesEnabled = true,
  theme,
  activeImageDataUrl = null,
  isAnalyzing = false,
  paused = false,
  onSelectStation,
  onHoverStation,
}: StudioLab3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Store reactive props in refs so WebGLRenderer is never torn down when navigating or toggling quality
  const activeSectionRef = useRef(activeSection);
  activeSectionRef.current = activeSection;

  const qualityRef = useRef(quality);
  qualityRef.current = quality;

  const animationsRef = useRef(animationsEnabled);
  animationsRef.current = animationsEnabled;

  const particlesRef = useRef(particlesEnabled);
  particlesRef.current = particlesEnabled;

  const themeRef = useRef(theme);
  themeRef.current = theme;

  const isAnalyzingRef = useRef(isAnalyzing);
  isAnalyzingRef.current = isAnalyzing;

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const resumeLoopRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!paused) {
      resumeLoopRef.current?.();
    }
  }, [paused]);

  const imageUpdateHookRef = useRef<((url: string | null) => void) | null>(null);

  const onSelectRef = useRef(onSelectStation);
  onSelectRef.current = onSelectStation;

  const onHoverRef = useRef(onHoverStation);
  onHoverRef.current = onHoverStation;

  useEffect(() => {
    imageUpdateHookRef.current?.(activeImageDataUrl ?? null);
  }, [activeImageDataUrl]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const probeCanvas = document.createElement('canvas');
    const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!probeGl) return;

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
        antialias: !isSoftwareGl && qualityRef.current !== 'low',
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      return;
    }

    const getTargetDpr = (q: 'low' | 'balanced' | 'high') => {
      if (isSoftwareGl || q === 'low') return 1;
      if (q === 'balanced') return Math.min(window.devicePixelRatio || 1, 1.25);
      return Math.min(window.devicePixelRatio || 1, 1.75);
    };

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height);
    renderer.setPixelRatio(getTargetDpr(qualityRef.current));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl && qualityRef.current !== 'low';
    renderer.shadowMap.type =
      qualityRef.current === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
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

    // 1. Scene, Fog & Procedural Environment Reflections
    const scene = new THREE.Scene();
    const darkBg = new THREE.Color('#040712');
    const lightBg = new THREE.Color('#0b152c'); // Deep architectural navy-slate even in light UI mode so 3D metal gleams cleanly
    scene.background = darkBg.clone();
    scene.fog = new THREE.FogExp2('#040815', 0.022);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.15, 160);
    camera.position.set(0, 3.05, 10.6);

    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envRaw = createSkylineEnvTexture(reg);
    const envRT = pmrem.fromEquirectangular(envRaw);
    scene.environment = envRT.texture;
    pmrem.dispose();

    // 2. Physically Based Luxury Laboratory Lighting Rig (Warm Champagne + Electric Blue + Subtle Violet)
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x161233, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xf8edd6, 2.05);
    keyLight.position.set(8, 16, 12);
    keyLight.castShadow = !isSoftwareGl && qualityRef.current !== 'low';
    const sRes = qualityRef.current === 'high' ? 1024 : 512;
    keyLight.shadow.mapSize.set(sRes, sRes);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 45;
    keyLight.shadow.camera.left = -14;
    keyLight.shadow.camera.right = 14;
    keyLight.shadow.camera.top = 14;
    keyLight.shadow.camera.bottom = -14;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const violetLight = new THREE.PointLight(0x7c3aed, 22, 28, 1.5);
    violetLight.position.set(-7, 5, -5);
    scene.add(violetLight);

    const blueLight = new THREE.PointLight(0x2563eb, 24, 28, 1.5);
    blueLight.position.set(7, 4, 2);
    scene.add(blueLight);

    const champagneSpot = new THREE.PointLight(0xf3d7a3, 18, 22, 1.5);
    champagneSpot.position.set(0, 6.8, -2.5);
    scene.add(champagneSpot);

    // 3. Laboratory Materials
    const floorMaps = createPlazaFloorMaps(maxAniso, reg);
    const metalMaps = createBrushedMetalMaps(maxAniso, reg);

    const labFloorMat = reg.track(
      new THREE.MeshPhysicalMaterial({
        color: 0x0a1120,
        map: floorMaps.map,
        roughnessMap: floorMaps.roughnessMap,
        bumpMap: floorMaps.bumpMap,
        bumpScale: 0.012,
        metalness: 0.35,
        roughness: 0.28,
        clearcoat: 0.78,
        clearcoatRoughness: 0.16,
      })
    );

    const darkAlloyMat = reg.track(
      new THREE.MeshStandardMaterial({
        color: 0x11192b,
        metalness: 0.84,
        roughness: 0.36,
      })
    );

    const brushedTitaniumMat = reg.track(
      new THREE.MeshPhysicalMaterial({
        color: 0xcbd5e1,
        metalness: 0.94,
        roughness: 0.18,
        roughnessMap: metalMaps.roughnessMap,
        bumpMap: metalMaps.bumpMap,
        bumpScale: 0.009,
        clearcoat: 0.65,
        anisotropy: 0.72,
      })
    );

    const champagneGoldMat = reg.track(
      new THREE.MeshPhysicalMaterial({
        color: 0xe6c37e,
        metalness: 0.95,
        roughness: 0.2,
        roughnessMap: metalMaps.roughnessMap,
        clearcoat: 0.75,
        anisotropy: 0.68,
      })
    );

    const glassWallMat = reg.track(
      new THREE.MeshPhysicalMaterial({
        color: 0xbfdbfe,
        metalness: 0.08,
        roughness: 0.06,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      })
    );

    const cyanConduitMat = reg.track(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.7,
        roughness: 0.2,
      })
    );

    // 4. Futuristic Architectural AI Laboratory Chamber
    const labGroup = new THREE.Group();
    scene.add(labGroup);

    const floorDisk = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(28, 28, 0.4, 48)), labFloorMat);
    floorDisk.position.set(0, -0.2, -2);
    floorDisk.receiveShadow = true;
    labGroup.add(floorDisk);

    // Real-time planar mirror ring beneath the Central AI Core (active on HIGH quality & real GPU)
    let floorReflector: Reflector | null = null;
    if (!isSoftwareGl && qualityRef.current === 'high') {
      const refGeo = reg.track(new THREE.CircleGeometry(6.8, 48));
      floorReflector = new Reflector(refGeo, {
        clipBias: 0.003,
        textureWidth: 512,
        textureHeight: 512,
        color: 0x28364d,
      });
      floorReflector.rotation.x = -Math.PI / 2;
      floorReflector.position.set(0, 0.02, -1.6);
      labGroup.add(floorReflector);
    }

    // 8 Architectural Vaulted Rib Columns + Glass Partition Bays framing the Laboratory
    const pillarCount = 8;
    const colRadius = 11.8;
    const colShape = new THREE.Shape();
    colShape.moveTo(-0.38, 0);
    colShape.lineTo(0.38, 0);
    colShape.lineTo(0.26, 5.2);
    colShape.lineTo(-1.1, 8.6);
    colShape.lineTo(-1.6, 8.6);
    colShape.lineTo(-0.22, 5.0);
    colShape.closePath();

    const colGeo = reg.track(
      new THREE.ExtrudeGeometry(colShape, {
        depth: 0.52,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.04,
        bevelSegments: 2,
      })
    );
    colGeo.translate(0, 0, -0.26);

    const glassPanelGeo = reg.track(new THREE.BoxGeometry(5.6, 6.2, 0.14));
    const conduitStripGeo = reg.track(new THREE.BoxGeometry(0.1, 5.4, 0.1));

    for (let i = 0; i < pillarCount; i++) {
      const ang = (i / pillarCount) * Math.PI * 2 + Math.PI / pillarCount;
      const px = Math.cos(ang) * colRadius;
      const pz = -1.6 + Math.sin(ang) * colRadius;

      const rib = new THREE.Mesh(colGeo, darkAlloyMat);
      rib.position.set(px, 0, pz);
      rib.rotation.y = -ang + Math.PI;
      rib.castShadow = i < 4;
      rib.receiveShadow = true;
      labGroup.add(rib);

      const strip = new THREE.Mesh(conduitStripGeo, cyanConduitMat);
      strip.position.set(Math.cos(ang) * (colRadius - 0.44), 2.75, -1.6 + Math.sin(ang) * (colRadius - 0.44));
      strip.rotation.y = -ang;
      labGroup.add(strip);

      // Curved glass laboratory bay dividers along rear/side perimeter
      if (Math.sin(ang) < 0.45) {
        const nextAng = ang + Math.PI / pillarCount;
        const gx = Math.cos(nextAng) * (colRadius + 0.8);
        const gz = -1.6 + Math.sin(nextAng) * (colRadius + 0.8);
        const glassWall = new THREE.Mesh(glassPanelGeo, glassWallMat);
        glassWall.position.set(gx, 3.1, gz);
        glassWall.lookAt(0, 3.1, -1.6);
        glassWall.renderOrder = 1;
        labGroup.add(glassWall);
      }
    }

    // Upper Architectural Halo Roof Ring + Champagne Accent Ring connecting all 8 laboratory ribs
    const roofRing = new THREE.Mesh(
      reg.track(new THREE.TorusGeometry(9.6, 0.34, 12, 48)),
      darkAlloyMat
    );
    roofRing.rotation.x = Math.PI / 2;
    roofRing.position.set(0, 8.6, -1.6);
    labGroup.add(roofRing);

    const champagneHalo = new THREE.Mesh(
      reg.track(new THREE.TorusGeometry(9.15, 0.06, 10, 48)),
      champagneGoldMat
    );
    champagneHalo.rotation.x = Math.PI / 2;
    champagneHalo.position.set(0, 8.38, -1.6);
    labGroup.add(champagneHalo);

    // 4B. Sculpted 3D Metallic "PIXELMIND AI" Hero Brand Crest above the Rear Sanctuary Arch
    const brandCrestMount = new THREE.Group();
    brandCrestMount.position.set(0, 5.25, -5.6);
    labGroup.add(brandCrestMount);

    const crestPlinth = new THREE.Mesh(
      reg.track(new THREE.BoxGeometry(6.8, 0.14, 0.45)),
      champagneGoldMat
    );
    crestPlinth.position.y = -0.14;
    brandCrestMount.add(crestPlinth);

    const brandLogo3D = createExtrudedBrandTextGroup(
      'PIXELMIND AI',
      brushedTitaniumMat,
      champagneGoldMat,
      reg,
      0.46
    );
    brandCrestMount.add(brandLogo3D);

    // 5. HERO CENTRAL 3D AI CORE (Grounded at (0, 0, -1.6))
    const aiCoreGroup = new THREE.Group();
    aiCoreGroup.position.set(0, 0, -1.6);
    scene.add(aiCoreGroup);

    const corePedestal = new THREE.Mesh(
      reg.track(new THREE.CylinderGeometry(2.35, 2.75, 0.32, 32)),
      darkAlloyMat
    );
    corePedestal.position.y = 0.16;
    corePedestal.receiveShadow = true;
    corePedestal.castShadow = true;
    aiCoreGroup.add(corePedestal);

    const coreUpperBase = new THREE.Mesh(
      reg.track(new THREE.CylinderGeometry(1.75, 2.0, 0.28, 32)),
      brushedTitaniumMat
    );
    coreUpperBase.position.y = 0.44;
    coreUpperBase.receiveShadow = true;
    aiCoreGroup.add(coreUpperBase);

    const baseGlowRing = new THREE.Mesh(
      reg.track(new THREE.CylinderGeometry(1.56, 1.56, 0.06, 32)),
      champagneGoldMat
    );
    baseGlowRing.position.y = 0.6;
    aiCoreGroup.add(baseGlowRing);

    const baseElectricRing = new THREE.Mesh(
      reg.track(new THREE.CylinderGeometry(1.66, 1.66, 0.035, 32)),
      cyanConduitMat
    );
    baseElectricRing.position.y = 0.57;
    aiCoreGroup.add(baseElectricRing);

    // Interactive rotating assembly centered at y = 2.15
    const coreGimbalCenter = new THREE.Group();
    coreGimbalCenter.position.y = 2.15;
    aiCoreGroup.add(coreGimbalCenter);

    // Outer Mechanical Shroud Ring (Machined Lathe + 8 Titanium Lugs — NO wireframes!)
    const outerShroudGroup = new THREE.Group();
    coreGimbalCenter.add(outerShroudGroup);

    const outerPts = [
      new THREE.Vector2(1.32, -0.14),
      new THREE.Vector2(1.52, -0.11),
      new THREE.Vector2(1.52, 0.11),
      new THREE.Vector2(1.32, 0.14),
      new THREE.Vector2(1.32, -0.14),
    ];
    const outerShroud = new THREE.Mesh(
      reg.track(new THREE.LatheGeometry(outerPts, 44)),
      brushedTitaniumMat
    );
    outerShroud.castShadow = true;
    outerShroudGroup.add(outerShroud);

    const lugGeo = reg.track(new THREE.BoxGeometry(0.16, 0.34, 0.22));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const lug = new THREE.Mesh(lugGeo, i % 2 === 0 ? champagneGoldMat : darkAlloyMat);
      lug.position.set(Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5);
      lug.rotation.y = -a;
      outerShroudGroup.add(lug);
    }

    // Middle Counter-Rotating Ring
    const midShroudGroup = new THREE.Group();
    coreGimbalCenter.add(midShroudGroup);
    const midPts = [
      new THREE.Vector2(0.98, -0.11),
      new THREE.Vector2(1.14, -0.09),
      new THREE.Vector2(1.14, 0.09),
      new THREE.Vector2(0.98, 0.11),
      new THREE.Vector2(0.98, -0.11),
    ];
    const midShroud = new THREE.Mesh(
      reg.track(new THREE.LatheGeometry(midPts, 40)),
      darkAlloyMat
    );
    midShroudGroup.add(midShroud);

    // Sapphire Optical Dome + Luminous Internal Neural Energy Core
    const sapphireMat = reg.track(
      new THREE.MeshPhysicalMaterial({
        color: 0xbae6fd,
        metalness: 0.05,
        roughness: 0.05,
        ior: 1.65,
        clearcoat: 1.0,
        transmission: !isSoftwareGl && qualityRef.current === 'high' ? 0.85 : 0,
        transparent: true,
        opacity: !isSoftwareGl && qualityRef.current === 'high' ? 1 : 0.34,
        depthWrite: false,
      })
    );
    const coreGlass = new THREE.Mesh(reg.track(new THREE.SphereGeometry(0.84, 32, 24)), sapphireMat);
    coreGlass.renderOrder = 2;
    coreGimbalCenter.add(coreGlass);

    const plasmaMat = reg.track(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x0ea5e9,
        emissiveIntensity: 2.3,
        roughness: 0.18,
      })
    );
    const plasmaInner = new THREE.Mesh(reg.track(new THREE.IcosahedronGeometry(0.48, 2)), plasmaMat);
    coreGimbalCenter.add(plasmaInner);

    const coreLight = new THREE.PointLight(0x38bdf8, 22, 18, 1.5);
    coreLight.position.set(0, 2.15, 0);
    aiCoreGroup.add(coreLight);

    // Raycast Hit Proxy for Core Interaction
    const coreHitProxy = new THREE.Mesh(
      reg.track(new THREE.SphereGeometry(1.65, 12, 10)),
      reg.track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    coreHitProxy.position.set(0, 2.15, 0);
    coreHitProxy.userData = { stationId: 'image-to-prompt' as NavSection, label: 'AI Core · Image to Prompt' };
    coreHitProxy.layers.set(1);
    aiCoreGroup.add(coreHitProxy);

    // 5B. Live 3D Luxury Image Display Frame & Holographic Optical Blades (syncs to user's uploaded image)
    const imageFrameGroup = new THREE.Group();
    imageFrameGroup.position.set(3.85, 2.1, -2.55);
    imageFrameGroup.rotation.y = -0.38;
    scene.add(imageFrameGroup);

    const framePlinth = new THREE.Mesh(
      reg.track(new THREE.CylinderGeometry(0.55, 0.72, 0.85, 24)),
      darkAlloyMat
    );
    framePlinth.position.y = -1.68;
    framePlinth.castShadow = true;
    imageFrameGroup.add(framePlinth);

    const frameBack = new THREE.Mesh(
      reg.track(new THREE.BoxGeometry(2.65, 1.88, 0.12)),
      brushedTitaniumMat
    );
    frameBack.castShadow = true;
    imageFrameGroup.add(frameBack);

    const trimHGeo = reg.track(new THREE.BoxGeometry(2.78, 0.1, 0.18));
    const trimVGeo = reg.track(new THREE.BoxGeometry(0.1, 1.88, 0.18));
    const topTrim = new THREE.Mesh(trimHGeo, champagneGoldMat);
    topTrim.position.set(0, 0.94, 0.03);
    const botTrim = new THREE.Mesh(trimHGeo, champagneGoldMat);
    botTrim.position.set(0, -0.94, 0.03);
    const leftTrim = new THREE.Mesh(trimVGeo, champagneGoldMat);
    leftTrim.position.set(-1.34, 0, 0.03);
    const rightTrim = new THREE.Mesh(trimVGeo, champagneGoldMat);
    rightTrim.position.set(1.34, 0, 0.03);
    imageFrameGroup.add(topTrim, botTrim, leftTrim, rightTrim);

    const defaultFrameTex = createGalleryPhotographTexture(maxAniso, reg);
    let customUploadedTex: THREE.Texture | null = null;
    const frameArtMat = reg.track(
      new THREE.MeshStandardMaterial({
        map: defaultFrameTex,
        emissive: 0xffffff,
        emissiveMap: defaultFrameTex,
        emissiveIntensity: 0.25,
        roughness: 0.24,
        metalness: 0.05,
      })
    );
    const frameArtPlane = new THREE.Mesh(
      reg.track(new THREE.PlaneGeometry(2.46, 1.66)),
      frameArtMat
    );
    frameArtPlane.position.z = 0.08;
    imageFrameGroup.add(frameArtPlane);

    const frameGlass = new THREE.Mesh(
      reg.track(new THREE.PlaneGeometry(2.5, 1.7)),
      glassWallMat
    );
    frameGlass.position.z = 0.11;
    frameGlass.renderOrder = 3;
    imageFrameGroup.add(frameGlass);

    const frameScannerBeam = new THREE.Mesh(
      reg.track(new THREE.BoxGeometry(2.52, 0.045, 0.08)),
      cyanConduitMat
    );
    frameScannerBeam.position.set(0, 0, 0.14);
    frameScannerBeam.visible = false;
    imageFrameGroup.add(frameScannerBeam);

    // Synchronize uploaded image texture cleanly without recreating WebGL context
    let latestUrlToken = '';
    const applyUploadedImageTo3DFrame = (dataUrl: string | null) => {
      latestUrlToken = dataUrl || '';
      if (!dataUrl) {
        if (customUploadedTex) {
          customUploadedTex.dispose();
          customUploadedTex = null;
        }
        frameArtMat.map = defaultFrameTex;
        frameArtMat.emissiveMap = defaultFrameTex;
        frameArtMat.needsUpdate = true;
        return;
      }

      const img = new Image();
      img.onload = () => {
        if (disposed || latestUrlToken !== dataUrl) return;
        const tex = new THREE.Texture(img);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAniso;
        tex.needsUpdate = true;
        if (customUploadedTex) customUploadedTex.dispose();
        customUploadedTex = tex;
        frameArtMat.map = tex;
        frameArtMat.emissiveMap = tex;
        frameArtMat.needsUpdate = true;
      };
      img.src = dataUrl;
    };
    imageUpdateHookRef.current = applyUploadedImageTo3DFrame;
    if (activeImageDataUrl) {
      applyUploadedImageTo3DFrame(activeImageDataUrl);
    }

    // Floating Holographic Glass Blades orbiting symmetrically for true spatial depth
    const holoBlades: THREE.Mesh[] = [];
    const bladeGeo = reg.track(new THREE.BoxGeometry(1.15, 0.68, 0.03));
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(bladeGeo, glassWallMat);
      blade.renderOrder = 3;
      scene.add(blade);
      holoBlades.push(blade);
    }

    // 6. 6 INTERACTIVE SPATIAL HOLOGRAPHIC LAB STATIONS AROUND THE CORE
    const interactables: THREE.Object3D[] = [coreHitProxy];
    const stationHandles: Array<{
      spec: StationSpec;
      root: THREE.Group;
      screenMat: THREE.MeshStandardMaterial;
      bezelMesh: THREE.Mesh;
      baseY: number;
    }> = [];

    const stanchionGeo = reg.track(new THREE.CylinderGeometry(0.05, 0.08, 1.15, 10));
    const bezelGeo = reg.track(new THREE.BoxGeometry(1.86, 1.1, 0.09));
    const screenGeo = reg.track(new THREE.PlaneGeometry(1.72, 0.96));

    LAB_STATIONS.forEach((st) => {
      const root = new THREE.Group();
      const sx = Math.sin(st.angle) * st.radius;
      const sz = -1.6 - Math.cos(st.angle) * st.radius;
      root.position.set(sx, 0, sz);
      root.lookAt(0, 0, 2.5);

      const post = new THREE.Mesh(stanchionGeo, darkAlloyMat);
      post.position.y = 0.575;
      post.castShadow = true;
      root.add(post);

      const bezel = new THREE.Mesh(bezelGeo, darkAlloyMat);
      bezel.position.set(0, 1.5, 0);
      bezel.rotation.x = -0.14;
      bezel.castShadow = true;
      root.add(bezel);

      const tex = createStationScreenTexture(st.label, st.subtitle, st.accent, maxAniso, reg);
      const screenMat = reg.track(
        new THREE.MeshStandardMaterial({
          map: tex,
          emissive: 0xffffff,
          emissiveMap: tex,
          emissiveIntensity: 0.72,
          roughness: 0.18,
          metalness: 0.1,
        })
      );
      const screen = new THREE.Mesh(screenGeo, screenMat);
      screen.position.set(0, 1.5, 0.055);
      screen.rotation.x = -0.14;
      screen.userData = { stationId: st.id, label: st.label };
      screen.layers.set(1);
      root.add(screen);

      interactables.push(screen);
      scene.add(root);
      stationHandles.push({
        spec: st,
        root,
        screenMat,
        bezelMesh: bezel,
        baseY: 0,
      });
    });

    // 7. Ambient Laboratory Dust Motes (Scaled by quality: Low 120 / Medium 280 / High 500)
    const maxParticles = 500;
    const dustPositions = new Float32Array(maxParticles * 3);
    for (let i = 0; i < maxParticles; i++) {
      dustPositions[i * 3] = (Math.random() - 0.5) * 22;
      dustPositions[i * 3 + 1] = 0.3 + Math.random() * 8.5;
      dustPositions[i * 3 + 2] = -1.6 + (Math.random() - 0.5) * 20;
    }
    const dustGeo = reg.track(new THREE.BufferGeometry());
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustMat = reg.track(
      new THREE.PointsMaterial({
        color: 0xbae6fd,
        size: 0.065,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      })
    );
    const dustField = new THREE.Points(dustGeo, dustMat);
    scene.add(dustField);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 8. Throttled Pointer Parallax & Raycasting (Only clicks/hovers stations when on Dashboard)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    let lastRaycastMs = 0;
    let hoveredId: NavSection | null = null;
    let pointerDownPos = { x: 0, y: 0 };

    const updatePointer = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handlePointerMove = (e: PointerEvent) => {
      updatePointer(e.clientX, e.clientY);
      if (activeSectionRef.current !== 'dashboard') {
        if (hoveredId !== null) {
          hoveredId = null;
          onHoverRef.current?.(null);
          document.body.style.cursor = '';
        }
        return;
      }

      const now = performance.now();
      if (now - lastRaycastMs < 55) return;
      lastRaycastMs = now;

      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactables, false);
      if (hits.length > 0) {
        const hitData = hits[0].object.userData as { stationId: NavSection; label: string };
        if (hoveredId !== hitData.stationId) {
          hoveredId = hitData.stationId;
          onHoverRef.current?.({ id: hitData.stationId, label: hitData.label });
          document.body.style.cursor = 'pointer';
        }
      } else if (hoveredId !== null) {
        hoveredId = null;
        onHoverRef.current?.(null);
        document.body.style.cursor = '';
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (activeSectionRef.current !== 'dashboard') return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 8) return; // Ignore drags/scrolls

      // Only trigger if clicking directly on the unobstructed background viewport (not HTML buttons)
      const targetEl = e.target as HTMLElement | null;
      if (targetEl && targetEl.closest('button, a, input, select, textarea, [data-interactive-ui="true"]')) {
        return;
      }

      updatePointer(e.clientX, e.clientY);
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactables, false);
      if (hits.length > 0) {
        const hitData = hits[0].object.userData as { stationId: NavSection };
        if (hitData?.stationId) {
          hoveredId = null;
          onHoverRef.current?.(null);
          document.body.style.cursor = '';
          onSelectRef.current(hitData.stationId);
        }
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // 9. Animation Loop with Visibility Pause & Software WebGL Pacing
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    const startMs = lastTime;
    let lastAppliedQuality = qualityRef.current;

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
      if (disposed || document.hidden || pausedRef.current) return;
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    resumeLoopRef.current = () => {
      if (disposed || document.hidden || pausedRef.current) return;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      lastTime = performance.now();
      scheduleNext();
    };

    function tick() {
      if (disposed || document.hidden || pausedRef.current) return;

      const now = performance.now();
      const delta = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      const elapsed = (now - startMs) / 1000;

      // Apply live quality settings changes without recreating WebGL context
      const q = qualityRef.current;
      if (q !== lastAppliedQuality) {
        lastAppliedQuality = q;
        renderer.setPixelRatio(getTargetDpr(q));
        renderer.shadowMap.enabled = !isSoftwareGl && q !== 'low';
        keyLight.castShadow = !isSoftwareGl && q !== 'low';
        if (floorReflector) {
          floorReflector.visible = q === 'high';
        }
      }

      // Scale visible particle count dynamically by quality preset & toggle
      dustField.visible = particlesRef.current;
      const activeCount = q === 'low' ? 120 : q === 'balanced' ? 280 : 500;
      dustGeo.setDrawRange(0, activeCount);

      const motionScale = !animationsRef.current ? 0.12 : q === 'low' ? 0.55 : 1.0;

      // Theme & Section Color Adaptation
      const targetBg = themeRef.current === 'light' ? lightBg : darkBg;
      (scene.background as THREE.Color).lerp(targetBg, Math.min(1, delta * 3));
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(scene.background as THREE.Color);
      }

      const w = container?.clientWidth || window.innerWidth;
      const h = container?.clientHeight || window.innerHeight;
      const isMobile = w < 768 || w < h;
      const preset = getCameraPresetForSection(activeSectionRef.current, isMobile);

      _accentColorTarget.set(preset.accent);
      cyanConduitMat.emissive.lerp(_accentColorTarget, Math.min(1, delta * 2.5));
      plasmaMat.emissive.lerp(_accentColorTarget, Math.min(1, delta * 2.5));
      coreLight.color.lerp(_accentColorTarget, Math.min(1, delta * 2.5));
      blueLight.color.lerp(_accentColorTarget, Math.min(1, delta * 2.5));
      violetLight.color.lerp(_violetColorTarget, Math.min(1, delta * 2.0));

      // AI Core Mechanical Rotation + Mouse-Responsive Tracking
      const targetTiltY = _pointerNdc.x * 0.28 * motionScale;
      const targetTiltX = _pointerNdc.y * 0.16 * motionScale;
      coreGimbalCenter.rotation.y = THREE.MathUtils.damp(
        coreGimbalCenter.rotation.y,
        targetTiltY,
        3.2,
        delta
      );
      coreGimbalCenter.rotation.x = THREE.MathUtils.damp(
        coreGimbalCenter.rotation.x,
        targetTiltX,
        3.2,
        delta
      );

      outerShroudGroup.rotation.y += delta * 0.42 * motionScale;
      outerShroudGroup.rotation.z = Math.sin(elapsed * 0.5) * 0.18 * motionScale;
      midShroudGroup.rotation.y -= delta * 0.68 * motionScale;
      midShroudGroup.rotation.x = Math.cos(elapsed * 0.45) * 0.22 * motionScale;
      plasmaInner.rotation.y += delta * 0.95 * motionScale;
      plasmaInner.rotation.x += delta * 0.35 * motionScale;

      const coreHoverBoost = hoveredId === 'image-to-prompt' ? 6 : 0;
      const analyzingBoost = isAnalyzingRef.current ? 7 : 0;
      coreLight.intensity =
        20 + Math.sin(elapsed * 2.4) * 3.5 * motionScale + coreHoverBoost + analyzingBoost;

      // Live 3D Image Display Frame gentle hover + real-time scanner sweep during active analysis
      imageFrameGroup.position.y = 2.08 + Math.sin(elapsed * 1.1) * 0.055 * motionScale;
      if (isAnalyzingRef.current) {
        frameScannerBeam.visible = true;
        frameScannerBeam.position.y = Math.sin(elapsed * 3.8) * 0.78;
      } else {
        frameScannerBeam.visible = false;
      }

      // Floating Holographic Glass Blades gentle orbital drift
      holoBlades.forEach((blade, idx) => {
        const ang = elapsed * (0.24 + idx * 0.06) * motionScale + idx * ((Math.PI * 2) / 3);
        const rad = 2.95 + idx * 0.25;
        blade.position.set(
          Math.cos(ang) * rad,
          1.75 + Math.sin(elapsed * 0.9 + idx * 1.4) * 0.22 * motionScale,
          -1.6 + Math.sin(ang) * rad
        );
        blade.lookAt(0, 1.9, -1.6);
      });

      // Station Hover Elevation & Visibility (subtle dimming when user works inside a focused panel)
      const onDash = activeSectionRef.current === 'dashboard';
      stationHandles.forEach((sh, idx) => {
        const isHovered = onDash && hoveredId === sh.spec.id;
        const targetY = isHovered ? 0.26 : Math.sin(elapsed * 1.1 + idx) * 0.03 * motionScale;
        sh.root.position.y = THREE.MathUtils.damp(sh.root.position.y, targetY, 6, delta);
        const targetEmissive = isHovered ? 1.3 : onDash ? 0.78 : 0.32;
        sh.screenMat.emissiveIntensity = THREE.MathUtils.damp(
          sh.screenMat.emissiveIntensity,
          targetEmissive,
          6,
          delta
        );
      });

      // Dust motes drift
      dustField.rotation.y += delta * 0.025 * motionScale;

      // Camera Parallax + Smooth Section Framing
      const parallaxX = _pointerNdc.x * (onDash ? 0.95 : 0.38) * motionScale;
      const parallaxY = _pointerNdc.y * (onDash ? 0.45 : 0.2) * motionScale;
      _camPosTarget.set(
        preset.cam[0] + parallaxX,
        preset.cam[1] + parallaxY,
        preset.cam[2]
      );
      _lookTarget.set(preset.look[0], preset.look[1], preset.look[2]);

      const camDamp = isSoftwareGl ? 6.0 : 3.2;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camPosTarget.x, camDamp, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camPosTarget.y, camDamp, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camPosTarget.z, camDamp, delta);

      _currentLook.x = THREE.MathUtils.damp(_currentLook.x, _lookTarget.x, camDamp, delta);
      _currentLook.y = THREE.MathUtils.damp(_currentLook.y, _lookTarget.y, camDamp, delta);
      _currentLook.z = THREE.MathUtils.damp(_currentLook.z, _lookTarget.z, camDamp, delta);
      camera.lookAt(_currentLook);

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

    return () => {
      disposed = true;
      document.body.style.cursor = '';
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resumeLoopRef.current = null;
      imageUpdateHookRef.current = null;
      if (customUploadedTex) customUploadedTex.dispose();
      if (floorReflector) floorReflector.dispose();
      reg.disposeAll();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      aria-label="PIXELMIND 3D AI Laboratory Environment"
      className={`fixed inset-0 z-0 w-full h-full transition-opacity duration-300 ${
        paused ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    />
  );
}
