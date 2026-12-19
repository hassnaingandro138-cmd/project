import * as THREE from 'three';
import {
  createBrushedMetalMaps,
  createGalleryPhotographTexture,
  createHologramPromptTexture,
  createStudioScreenTexture,
  type DisposableRegistry,
} from './texturesAndMaterials';

export interface AiCoreHandle {
  group: THREE.Group;
  innerRotor: THREE.Group;
  outerRotor: THREE.Group;
  plasmaCore: THREE.Mesh;
  coreLight: THREE.PointLight;
}

export interface ImageTransformHandle {
  group: THREE.Group;
  shutterTop: THREE.Mesh;
  shutterBottom: THREE.Mesh;
  laserBeam: THREE.Mesh;
  holoPlate: THREE.Group;
  promptBars: THREE.Mesh[];
  holoMaterial: THREE.MeshPhysicalMaterial;
}

export interface CreativeStudioHandle {
  group: THREE.Group;
  displayRigs: THREE.Group[];
  consoleDials: THREE.Mesh[];
}

export interface LogoMonumentHandle {
  group: THREE.Group;
  lettersGroup: THREE.Group;
  letterMeshes: THREE.Mesh[];
  accentStrip: THREE.Mesh;
  heroLight: THREE.PointLight;
}

function createExtrudedGlyphGeometry(char: string): { geo: THREE.ExtrudeGeometry; width: number } | null {
  const shape = new THREE.Shape();
  let width = 0.85;

  const poly = (s: THREE.Shape | THREE.Path, pts: Array<[number, number]>) => {
    s.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
    s.closePath();
  };

  switch (char) {
    case 'P': {
      width = 0.92;
      poly(shape, [
        [0, 0],
        [0.24, 0],
        [0.24, 0.56],
        [0.72, 0.56],
        [0.92, 0.76],
        [0.92, 1.2],
        [0.72, 1.4],
        [0, 1.4],
      ]);
      const hole = new THREE.Path();
      poly(hole, [
        [0.24, 0.78],
        [0.64, 0.78],
        [0.68, 0.84],
        [0.68, 1.12],
        [0.64, 1.18],
        [0.24, 1.18],
      ]);
      shape.holes.push(hole);
      break;
    }
    case 'I': {
      width = 0.3;
      poly(shape, [
        [0.03, 0],
        [0.27, 0],
        [0.27, 1.4],
        [0.03, 1.4],
      ]);
      break;
    }
    case 'X': {
      width = 0.96;
      poly(shape, [
        [0, 0],
        [0.26, 0],
        [0.48, 0.44],
        [0.7, 0],
        [0.96, 0],
        [0.62, 0.7],
        [0.96, 1.4],
        [0.7, 1.4],
        [0.48, 0.96],
        [0.26, 1.4],
        [0, 1.4],
        [0.34, 0.7],
      ]);
      break;
    }
    case 'E': {
      width = 0.86;
      poly(shape, [
        [0, 0],
        [0.86, 0],
        [0.86, 0.24],
        [0.24, 0.24],
        [0.24, 0.58],
        [0.74, 0.58],
        [0.74, 0.82],
        [0.24, 0.82],
        [0.24, 1.16],
        [0.86, 1.16],
        [0.86, 1.4],
        [0, 1.4],
      ]);
      break;
    }
    case 'L': {
      width = 0.8;
      poly(shape, [
        [0, 0],
        [0.8, 0],
        [0.8, 0.24],
        [0.24, 0.24],
        [0.24, 1.4],
        [0, 1.4],
      ]);
      break;
    }
    case 'M': {
      width = 1.16;
      poly(shape, [
        [0, 0],
        [0.24, 0],
        [0.24, 0.94],
        [0.58, 0.38],
        [0.92, 0.94],
        [0.92, 0],
        [1.16, 0],
        [1.16, 1.4],
        [0.9, 1.4],
        [0.58, 0.84],
        [0.26, 1.4],
        [0, 1.4],
      ]);
      break;
    }
    case 'N': {
      width = 0.96;
      poly(shape, [
        [0, 0],
        [0.24, 0],
        [0.24, 0.92],
        [0.72, 0],
        [0.96, 0],
        [0.96, 1.4],
        [0.72, 1.4],
        [0.72, 0.48],
        [0.24, 1.4],
        [0, 1.4],
      ]);
      break;
    }
    case 'D': {
      width = 0.94;
      poly(shape, [
        [0, 0],
        [0.72, 0],
        [0.94, 0.22],
        [0.94, 1.18],
        [0.72, 1.4],
        [0, 1.4],
      ]);
      const hole = new THREE.Path();
      poly(hole, [
        [0.24, 0.24],
        [0.64, 0.24],
        [0.7, 0.32],
        [0.7, 1.08],
        [0.64, 1.16],
        [0.24, 1.16],
      ]);
      shape.holes.push(hole);
      break;
    }
    case 'A': {
      width = 1.02;
      poly(shape, [
        [0, 0],
        [0.25, 0],
        [0.33, 0.34],
        [0.69, 0.34],
        [0.77, 0],
        [1.02, 0],
        [0.66, 1.4],
        [0.36, 1.4],
      ]);
      const hole = new THREE.Path();
      poly(hole, [
        [0.38, 0.56],
        [0.64, 0.56],
        [0.51, 1.1],
      ]);
      shape.holes.push(hole);
      break;
    }
    default:
      return null;
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.035,
    bevelSegments: 4,
    curveSegments: 8,
  });
  geo.computeVertexNormals();
  return { geo, width };
}

/**
 * SCENE 2 (z = -18): Precision Multi-Part Industrial AI Core Reactor Machine
 */
export function buildAiCoreMachine(
  maxAniso: number,
  isSoftwareGl: boolean,
  reg: DisposableRegistry
): AiCoreHandle {
  const group = new THREE.Group();
  group.position.set(0, 0, -18);

  const metalMaps = createBrushedMetalMaps(maxAniso, reg);
  const obsidianMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      metalness: 0.78,
      roughness: 0.35,
    })
  );
  const titaniumMat = reg.track(
    new THREE.MeshPhysicalMaterial({
      color: 0x94a3b8,
      metalness: 0.94,
      roughness: 0.2,
      roughnessMap: metalMaps.roughnessMap,
      bumpMap: metalMaps.bumpMap,
      bumpScale: 0.012,
      clearcoat: 0.45,
      anisotropy: 0.6,
    })
  );
  const sapphireGlassMat = reg.track(
    new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      metalness: 0.05,
      roughness: 0.06,
      ior: 1.65,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transmission: isSoftwareGl ? 0 : 0.85,
      transparent: true,
      opacity: isSoftwareGl ? 0.32 : 1,
      depthWrite: false,
    })
  );
  const cyanEmitMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x06b6d4,
      emissiveIntensity: 2.4,
      roughness: 0.15,
      metalness: 0.2,
    })
  );

  // Stepped Machined Plinth grounded at y = 0
  const baseLower = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(4.4, 4.9, 0.42, 32)), obsidianMat);
  baseLower.position.y = 0.21;
  baseLower.receiveShadow = true;
  baseLower.castShadow = true;
  group.add(baseLower);

  const baseMid = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(3.5, 3.8, 0.36, 32)), titaniumMat);
  baseMid.position.y = 0.58;
  baseMid.receiveShadow = true;
  group.add(baseMid);

  const baseRingGlow = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(3.2, 3.2, 0.08, 32)), cyanEmitMat);
  baseRingGlow.position.y = 0.78;
  group.add(baseRingGlow);

  // 4 Structural Cantilevered Gantry Stanchions framing the Core
  const ribShape = new THREE.Shape();
  ribShape.moveTo(0, 0);
  ribShape.lineTo(0.85, 0);
  ribShape.lineTo(0.55, 2.2);
  ribShape.lineTo(0.8, 4.1);
  ribShape.lineTo(0.25, 5.2);
  ribShape.lineTo(-0.15, 5.2);
  ribShape.lineTo(0.25, 3.8);
  ribShape.lineTo(0.05, 1.8);
  ribShape.closePath();

  const ribGeo = reg.track(
    new THREE.ExtrudeGeometry(ribShape, {
      depth: 0.36,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 2,
    })
  );
  ribGeo.center();

  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const arm = new THREE.Mesh(ribGeo, obsidianMat);
    arm.position.set(Math.cos(angle) * 2.85, 3.1, Math.sin(angle) * 2.85);
    arm.rotation.y = -angle + Math.PI;
    arm.castShadow = true;
    group.add(arm);

    // Fin accent trim
    const accent = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.12, 3.2, 0.12)), cyanEmitMat);
    accent.position.set(Math.cos(angle) * 2.45, 2.9, Math.sin(angle) * 2.45);
    group.add(accent);
  }

  // Upper Crown Cap & Conduit Manifold
  const topCrown = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(1.75, 2.35, 0.48, 24)), titaniumMat);
  topCrown.position.y = 5.75;
  topCrown.castShadow = true;
  group.add(topCrown);

  // Precision Machined Outer & Inner Turbine Gimbal Shrouds (Lathe + Housing Blocks)
  const outerRotor = new THREE.Group();
  outerRotor.position.y = 3.25;
  group.add(outerRotor);

  const shroudPts = [
    new THREE.Vector2(1.9, -0.22),
    new THREE.Vector2(2.18, -0.18),
    new THREE.Vector2(2.18, 0.18),
    new THREE.Vector2(1.9, 0.22),
    new THREE.Vector2(1.9, -0.22),
  ];
  const shroudGeo = reg.track(new THREE.LatheGeometry(shroudPts, 48));
  const outerShroud = new THREE.Mesh(shroudGeo, titaniumMat);
  outerShroud.castShadow = true;
  outerRotor.add(outerShroud);

  // 8 turbine vane lugs around outer shroud
  const lugGeo = reg.track(new THREE.BoxGeometry(0.24, 0.5, 0.34));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const lug = new THREE.Mesh(lugGeo, obsidianMat);
    lug.position.set(Math.cos(a) * 2.15, 0, Math.sin(a) * 2.15);
    lug.rotation.y = -a;
    outerRotor.add(lug);
  }

  const innerRotor = new THREE.Group();
  innerRotor.position.y = 3.25;
  group.add(innerRotor);

  const innerShroudPts = [
    new THREE.Vector2(1.38, -0.18),
    new THREE.Vector2(1.6, -0.14),
    new THREE.Vector2(1.6, 0.14),
    new THREE.Vector2(1.38, 0.18),
    new THREE.Vector2(1.38, -0.18),
  ];
  const innerShroud = new THREE.Mesh(reg.track(new THREE.LatheGeometry(innerShroudPts, 40)), obsidianMat);
  innerRotor.add(innerShroud);

  // Glass Optical Containment Sphere + Luminous Neural Core
  const glassDome = new THREE.Mesh(reg.track(new THREE.SphereGeometry(1.18, 32, 24)), sapphireGlassMat);
  glassDome.position.y = 3.25;
  glassDome.renderOrder = 2;
  group.add(glassDome);

  const plasmaCore = new THREE.Mesh(reg.track(new THREE.IcosahedronGeometry(0.68, 2)), cyanEmitMat);
  plasmaCore.position.y = 3.25;
  group.add(plasmaCore);

  const coreLight = new THREE.PointLight(0x38bdf8, 28, 26, 1.5);
  coreLight.position.set(0, 3.3, 0);
  group.add(coreLight);

  return { group, innerRotor, outerRotor, plasmaCore, coreLight };
}

/**
 * SCENE 3 (z = -46): Physical 3D Studio Photograph Frame -> Holographic Vector Extraction -> Prompt Blocks
 */
export function buildImageTransformRig(
  maxAniso: number,
  isSoftwareGl: boolean,
  reg: DisposableRegistry
): ImageTransformHandle {
  const group = new THREE.Group();
  group.position.set(0, 0, -46);

  const metalMaps = createBrushedMetalMaps(maxAniso, reg);
  const frameMetalMat = reg.track(
    new THREE.MeshPhysicalMaterial({
      color: 0x334155,
      metalness: 0.92,
      roughness: 0.22,
      roughnessMap: metalMaps.roughnessMap,
      clearcoat: 0.6,
    })
  );
  const brassTrimMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: 0xd4a359,
      metalness: 0.94,
      roughness: 0.24,
    })
  );
  const darkBaseMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.72,
      roughness: 0.42,
    })
  );

  // Museum Pedestal Table grounded at y = 0
  const pedestal = new THREE.Mesh(reg.track(new THREE.BoxGeometry(6.8, 1.15, 2.6)), darkBaseMat);
  pedestal.position.y = 0.575;
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  group.add(pedestal);

  const trimBand = new THREE.Mesh(reg.track(new THREE.BoxGeometry(6.9, 0.08, 2.7)), brassTrimMat);
  trimBand.position.y = 1.12;
  group.add(trimBand);

  // Physical Milled Studio Photograph Frame tilted cleanly toward oncoming camera
  const frameMount = new THREE.Group();
  frameMount.position.set(0, 2.75, 0.15);
  frameMount.rotation.x = -0.06;
  group.add(frameMount);

  const backplate = new THREE.Mesh(reg.track(new THREE.BoxGeometry(5.1, 3.5, 0.18)), frameMetalMat);
  backplate.castShadow = true;
  frameMount.add(backplate);

  // 4-Piece Beveled Outer Frame Bezel
  const topBar = new THREE.Mesh(reg.track(new THREE.BoxGeometry(5.26, 0.2, 0.28)), brassTrimMat);
  topBar.position.set(0, 1.68, 0.05);
  const botBar = new THREE.Mesh(reg.track(new THREE.BoxGeometry(5.26, 0.2, 0.28)), brassTrimMat);
  botBar.position.set(0, -1.68, 0.05);
  const leftBar = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.2, 3.36, 0.28)), brassTrimMat);
  leftBar.position.set(-2.53, 0, 0.05);
  const rightBar = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.2, 3.36, 0.28)), brassTrimMat);
  rightBar.position.set(2.53, 0, 0.05);
  frameMount.add(topBar, botBar, leftBar, rightBar);

  // Photograph Artwork Plate inside Frame
  const photoTex = createGalleryPhotographTexture(maxAniso, reg);
  const photoMat = reg.track(
    new THREE.MeshStandardMaterial({
      map: photoTex,
      roughness: 0.3,
      metalness: 0.05,
    })
  );
  const photoPlane = new THREE.Mesh(reg.track(new THREE.PlaneGeometry(4.7, 3.1)), photoMat);
  photoPlane.position.z = 0.1;
  frameMount.add(photoPlane);

  // Protective Specular Glass Cover Pane
  const coverGlassMat = reg.track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.05,
      metalness: 0.0,
      clearcoat: 1.0,
      transparent: true,
      opacity: isSoftwareGl ? 0.16 : 0.18,
      depthWrite: false,
    })
  );
  const coverGlass = new THREE.Mesh(reg.track(new THREE.PlaneGeometry(4.76, 3.16)), coverGlassMat);
  coverGlass.position.z = 0.14;
  coverGlass.renderOrder = 2;
  frameMount.add(coverGlass);

  // Articulated Metallic Shutter Blades (open vertically when Scene 3 scan begins)
  const shutterGeo = reg.track(new THREE.BoxGeometry(4.78, 1.56, 0.08));
  const shutterTop = new THREE.Mesh(shutterGeo, frameMetalMat);
  shutterTop.position.set(0, 0.78, 0.2);
  const shutterBottom = new THREE.Mesh(shutterGeo, frameMetalMat);
  shutterBottom.position.set(0, -0.78, 0.2);
  frameMount.add(shutterTop, shutterBottom);

  // Volumetric Optical Laser Sweep Bar
  const laserMat = reg.track(
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.9,
    })
  );
  const laserBeam = new THREE.Mesh(reg.track(new THREE.BoxGeometry(4.9, 0.06, 0.26)), laserMat);
  laserBeam.position.set(0, 0, 0.28);
  laserBeam.visible = false;
  frameMount.add(laserBeam);

  // Holographic Prompt Output Assembly (rises cleanly forward/upward from frame during transformation)
  const holoPlate = new THREE.Group();
  holoPlate.position.set(0, 2.75, 1.4);
  group.add(holoPlate);

  const holoTex = createHologramPromptTexture(maxAniso, reg);
  const holoMaterial = reg.track(
    new THREE.MeshPhysicalMaterial({
      map: holoTex,
      emissive: 0x38bdf8,
      emissiveMap: holoTex,
      emissiveIntensity: 0.7,
      roughness: 0.1,
      metalness: 0.1,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const holoMesh = new THREE.Mesh(reg.track(new THREE.PlaneGeometry(4.7, 3.1)), holoMaterial);
  holoPlate.add(holoMesh);

  // Sculpted 3D Prompt Semantic Bars (physical glass-titanium token modules flanking holographic prompt)
  const promptBars: THREE.Mesh[] = [];
  const barMat = reg.track(
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.85,
      metalness: 0.65,
      roughness: 0.18,
      transparent: true,
      opacity: 0,
    })
  );
  for (let i = 0; i < 6; i++) {
    const bw = 0.8 + ((i * 37) % 7) * 0.14;
    const bar = new THREE.Mesh(reg.track(new THREE.BoxGeometry(bw, 0.14, 0.16)), barMat);
    const side = i < 3 ? -3.1 : 3.1;
    bar.position.set(side, 0.65 - (i % 3) * 0.65, 0.25);
    holoPlate.add(bar);
    promptBars.push(bar);
  }

  return { group, shutterTop, shutterBottom, laserBeam, holoPlate, promptBars, holoMaterial };
}

/**
 * SCENE 4 (z = -74): Architectural 3D Creative Studio Workstation & Curved Cinema Displays
 */
export function buildCreativeStudioHall(
  maxAniso: number,
  reg: DisposableRegistry
): CreativeStudioHandle {
  const group = new THREE.Group();
  group.position.set(0, 0, -74);

  const displayRigs: THREE.Group[] = [];
  const consoleDials: THREE.Mesh[] = [];

  const carbonMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.65,
      roughness: 0.4,
    })
  );
  const alloyMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      metalness: 0.92,
      roughness: 0.22,
    })
  );
  const accentGlowMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    })
  );

  // Curved Studio Floor Stage Platform grounded at y = 0
  const stageDisk = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(7.2, 7.6, 0.26, 40)), carbonMat);
  stageDisk.position.y = 0.13;
  stageDisk.receiveShadow = true;
  group.add(stageDisk);

  // Director's Cantilevered Carbon & Titanium Desk Workstation
  const deskGroup = new THREE.Group();
  deskGroup.position.set(0, 0.26, 1.2);
  group.add(deskGroup);

  const deskLegGeo = reg.track(new THREE.BoxGeometry(0.28, 1.05, 1.4));
  [-2.2, 2.2].forEach((lx) => {
    const leg = new THREE.Mesh(deskLegGeo, alloyMat);
    leg.position.set(lx, 0.525, 0);
    leg.castShadow = true;
    deskGroup.add(leg);
  });

  const deskTop = new THREE.Mesh(reg.track(new THREE.BoxGeometry(5.6, 0.14, 1.75)), carbonMat);
  deskTop.position.set(0, 1.08, 0);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  deskGroup.add(deskTop);

  const deskEdgeTrim = new THREE.Mesh(reg.track(new THREE.BoxGeometry(5.64, 0.04, 1.78)), accentGlowMat);
  deskEdgeTrim.position.set(0, 1.08, 0);
  deskGroup.add(deskEdgeTrim);

  // Precision Tactile Studio Console Sliders & Rotary Dials
  const dialGeo = reg.track(new THREE.CylinderGeometry(0.11, 0.13, 0.12, 16));
  for (let i = 0; i < 6; i++) {
    const dial = new THREE.Mesh(dialGeo, alloyMat);
    dial.position.set(-1.3 + i * 0.52, 1.21, 0.35);
    deskGroup.add(dial);
    consoleDials.push(dial);
  }

  // 4 Physical Machined Studio Monitors Arranged in a Curved Panoramic Arc
  const screenVariants: Array<{
    variant: 'image-gen' | 'video-timeline' | 'color-grade' | 'prompt-arch';
    x: number;
    y: number;
    z: number;
    ry: number;
    w: number;
    h: number;
  }> = [
    { variant: 'image-gen', x: -3.6, y: 2.85, z: -0.6, ry: 0.48, w: 3.1, h: 1.85 },
    { variant: 'video-timeline', x: -1.15, y: 3.1, z: -2.0, ry: 0.16, w: 3.3, h: 1.95 },
    { variant: 'color-grade', x: 1.45, y: 3.1, z: -1.95, ry: -0.18, w: 3.3, h: 1.95 },
    { variant: 'prompt-arch', x: 3.7, y: 2.85, z: -0.5, ry: -0.5, w: 3.1, h: 1.85 },
  ];

  screenVariants.forEach((sv) => {
    const monitor = new THREE.Group();
    monitor.position.set(sv.x, sv.y, sv.z);
    monitor.rotation.y = sv.ry;

    // Articulated Structural Floor/Desk Stanchion Arm
    const stand = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.08, 0.1, sv.y - 0.3, 12)), alloyMat);
    stand.position.set(0, -(sv.y - 0.3) / 2, -0.18);
    monitor.add(stand);

    // Machined Chassis Bezel
    const chassis = new THREE.Mesh(reg.track(new THREE.BoxGeometry(sv.w + 0.18, sv.h + 0.18, 0.14)), carbonMat);
    chassis.castShadow = true;
    monitor.add(chassis);

    // Active Illuminated Screen Surface
    const tex = createStudioScreenTexture(sv.variant, maxAniso, reg);
    const screenMat = reg.track(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.85,
        roughness: 0.16,
        metalness: 0.08,
      })
    );
    const screenPlane = new THREE.Mesh(reg.track(new THREE.PlaneGeometry(sv.w, sv.h)), screenMat);
    screenPlane.position.z = 0.08;
    monitor.add(screenPlane);

    group.add(monitor);
    displayRigs.push(monitor);
  });

  return { group, displayRigs, consoleDials };
}

/**
 * SCENE 5 & 6 (z = -102): Sculpted Extruded Beveled 3D Metallic "PIXELMIND AI" Logo Monument
 */
export function buildPixelmindLogo3D(
  maxAniso: number,
  reg: DisposableRegistry
): LogoMonumentHandle {
  const group = new THREE.Group();
  group.position.set(0, 0, -102);

  const metalMaps = createBrushedMetalMaps(maxAniso, reg);

  const obsidianPlinthMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: 0x0b101d,
      metalness: 0.72,
      roughness: 0.28,
    })
  );

  // Luxury Brushed Chrome-Titanium Metallic Typography Material
  const chromeLogoMat = reg.track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      metalness: 0.96,
      roughness: 0.16,
      roughnessMap: metalMaps.roughnessMap,
      bumpMap: metalMaps.bumpMap,
      bumpScale: 0.008,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
      anisotropy: 0.8,
    })
  );

  const cyanTrimMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x06b6d4,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    })
  );

  // Stepped Monument Sanctuary Pedestal grounded at y = 0
  const plinth1 = new THREE.Mesh(reg.track(new THREE.BoxGeometry(15.2, 0.45, 4.4)), obsidianPlinthMat);
  plinth1.position.y = 0.225;
  plinth1.receiveShadow = true;
  plinth1.castShadow = true;
  group.add(plinth1);

  const plinth2 = new THREE.Mesh(reg.track(new THREE.BoxGeometry(13.8, 0.55, 3.2)), obsidianPlinthMat);
  plinth2.position.y = 0.725;
  plinth2.receiveShadow = true;
  plinth2.castShadow = true;
  group.add(plinth2);

  const accentStrip = new THREE.Mesh(reg.track(new THREE.BoxGeometry(13.9, 0.08, 3.26)), cyanTrimMat);
  accentStrip.position.y = 1.01;
  group.add(accentStrip);

  // Build True 3D Sculpted "PIXELMIND AI" Extruded Beveled Letters
  const lettersGroup = new THREE.Group();
  lettersGroup.position.set(0, 1.08, 0);
  group.add(lettersGroup);

  const text = 'PIXELMIND AI';
  const letterSpacing = 0.22;
  const wordGap = 0.72;
  const glyphItems: Array<{ geo: THREE.ExtrudeGeometry; width: number }> = [];
  let totalWidth = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === ' ') {
      totalWidth += wordGap;
      continue;
    }
    const built = createExtrudedGlyphGeometry(ch);
    if (built) {
      reg.track(built.geo);
      glyphItems.push(built);
      totalWidth += built.width + (i < text.length - 1 && text[i + 1] !== ' ' ? letterSpacing : 0);
    }
  }

  let cursorX = -totalWidth / 2;
  let glyphIdx = 0;
  const letterMeshes: THREE.Mesh[] = [];

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === ' ') {
      cursorX += wordGap;
      continue;
    }
    const item = glyphItems[glyphIdx++];
    const mesh = new THREE.Mesh(item.geo, chromeLogoMat);
    mesh.position.set(cursorX, 0, -0.21);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    lettersGroup.add(mesh);
    letterMeshes.push(mesh);
    cursorX += item.width + (i < text.length - 1 && text[i + 1] !== ' ' ? letterSpacing : 0);
  }

  // Sweeping Architectural Halo Arch framing the monument behind the letters (solid brushed steel, NOT wireframe)
  const archGeo = reg.track(new THREE.TorusGeometry(6.8, 0.22, 16, 64, Math.PI));
  const archMesh = new THREE.Mesh(archGeo, obsidianPlinthMat);
  archMesh.position.set(0, 0.9, -1.6);
  archMesh.castShadow = true;
  group.add(archMesh);

  const heroLight = new THREE.PointLight(0x67e8f9, 34, 28, 1.4);
  heroLight.position.set(0, 4.2, 4.5);
  group.add(heroLight);

  return { group, lettersGroup, letterMeshes, accentStrip, heroLight };
}

/**
 * Reusable Extruded Beveled 3D Metallic Brand Typography for Hero Laboratory Crest
 */
export function createExtrudedBrandTextGroup(
  text: string,
  primaryMat: THREE.Material,
  accentMat: THREE.Material,
  reg: DisposableRegistry,
  scale = 0.55
): THREE.Group {
  const group = new THREE.Group();
  const letterSpacing = 0.22;
  const wordGap = 0.68;
  const glyphItems: Array<{ geo: THREE.ExtrudeGeometry; width: number }> = [];
  let totalWidth = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === ' ') {
      totalWidth += wordGap;
      continue;
    }
    const built = createExtrudedGlyphGeometry(ch);
    if (built) {
      reg.track(built.geo);
      glyphItems.push(built);
      totalWidth += built.width + (i < text.length - 1 && text[i + 1] !== ' ' ? letterSpacing : 0);
    }
  }

  let cursorX = -totalWidth / 2;
  let glyphIdx = 0;
  let inSecondWord = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === ' ') {
      cursorX += wordGap;
      inSecondWord = true;
      continue;
    }
    const item = glyphItems[glyphIdx++];
    const mesh = new THREE.Mesh(item.geo, inSecondWord ? accentMat : primaryMat);
    mesh.position.set(cursorX, 0, -0.21);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    cursorX += item.width + (i < text.length - 1 && text[i + 1] !== ' ' ? letterSpacing : 0);
  }

  group.scale.setScalar(scale);
  return group;
}
