import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import {
  createBrushedMetalMaps,
  createPlazaFloorMaps,
  createTowerFacadeMaps,
  type DisposableRegistry,
} from './texturesAndMaterials';

export interface ArchitecturalWorldHandle {
  group: THREE.Group;
  reflector: Reflector | null;
  beacons: THREE.Mesh[];
}

function createSkyDomeTexture(reg: DisposableRegistry): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#02040a');
    grad.addColorStop(0.45, '#071229');
    grad.addColorStop(0.68, '#0f2854');
    grad.addColorStop(0.84, '#0c1b3a');
    grad.addColorStop(1.0, '#03060f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
  }
  const tex = reg.track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVolumetricRayMaterial(colorHex: number, opacity: number, reg: DisposableRegistry): THREE.ShaderMaterial {
  return reg.track(
    new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uOpacity: { value: opacity },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPosition.xyz;
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vec3 viewDir = normalize(vViewPos);
          float fresnel = pow(abs(dot(vNormal, viewDir)), 1.7);
          float verticalFade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
          float alpha = fresnel * verticalFade * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    })
  );
}

export function buildArchitecturalWorld(
  maxAniso: number,
  isSoftwareGl: boolean,
  reg: DisposableRegistry
): ArchitecturalWorldHandle {
  const group = new THREE.Group();
  const beacons: THREE.Mesh[] = [];

  // 1. Atmospheric Sky Dome
  const skyTex = createSkyDomeTexture(reg);
  const skyGeo = reg.track(new THREE.SphereGeometry(240, 24, 16));
  const skyMat = reg.track(
    new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
    })
  );
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.position.set(0, 0, -40);
  group.add(skyDome);

  // 2. Shared Architectural Materials
  const floorMaps = createPlazaFloorMaps(maxAniso, reg);
  const metalMaps = createBrushedMetalMaps(maxAniso, reg);

  const plazaMat = reg.track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0c1322,
      map: floorMaps.map,
      roughnessMap: floorMaps.roughnessMap,
      bumpMap: floorMaps.bumpMap,
      bumpScale: 0.015,
      metalness: 0.25,
      roughness: 0.35,
      clearcoat: 0.72,
      clearcoatRoughness: 0.18,
    })
  );

  const titaniumMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: 0x3b485e,
      metalness: 0.9,
      roughness: 0.28,
      roughnessMap: metalMaps.roughnessMap,
      bumpMap: metalMaps.bumpMap,
      bumpScale: 0.01,
    })
  );

  const darkSteelMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: 0x161e2e,
      metalness: 0.85,
      roughness: 0.38,
    })
  );

  const facadeCyan = createTowerFacadeMaps('#38bdf8', maxAniso, reg);
  const facadeViolet = createTowerFacadeMaps('#818cf8', maxAniso, reg);

  const towerGlassMats = [facadeCyan, facadeViolet].map((fMaps, idx) =>
    reg.track(
      new THREE.MeshPhysicalMaterial({
        color: 0x1e293b,
        map: fMaps.map,
        emissive: idx === 0 ? 0x0ea5e9 : 0x6366f1,
        emissiveMap: fMaps.emissiveMap,
        emissiveIntensity: 1.15,
        roughnessMap: fMaps.roughnessMap,
        roughness: 0.18,
        metalness: 0.45,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      })
    )
  );

  const lightStripMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.2,
      roughness: 0.2,
      metalness: 0.1,
    })
  );

  // 3. Monumental Architectural Plaza Ground & Stepped Walkways
  const mainFloorGeo = reg.track(new THREE.PlaneGeometry(240, 280));
  const mainFloor = new THREE.Mesh(mainFloorGeo, plazaMat);
  mainFloor.rotation.x = -Math.PI / 2;
  mainFloor.position.set(0, 0, -40);
  mainFloor.receiveShadow = true;
  group.add(mainFloor);

  // Real-time Planar Mirror Promenade down the central avenue (skipped on software WebGL for speed)
  let reflector: Reflector | null = null;
  const walkwayLength = 210;
  if (!isSoftwareGl) {
    const refGeo = reg.track(new THREE.PlaneGeometry(11.6, walkwayLength));
    reflector = new Reflector(refGeo, {
      clipBias: 0.003,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x2a3548,
    });
    reflector.rotation.x = -Math.PI / 2;
    reflector.position.set(0, 0.02, -38);
    group.add(reflector);
  } else {
    const mirrorFallbackGeo = reg.track(new THREE.PlaneGeometry(11.6, walkwayLength));
    const mirrorFallbackMat = reg.track(
      new THREE.MeshPhysicalMaterial({
        color: 0x0a1324,
        metalness: 0.85,
        roughness: 0.08,
        clearcoat: 1.0,
      })
    );
    const mirrorFallback = new THREE.Mesh(mirrorFallbackGeo, mirrorFallbackMat);
    mirrorFallback.rotation.x = -Math.PI / 2;
    mirrorFallback.position.set(0, 0.02, -38);
    group.add(mirrorFallback);
  }

  // Raised Architectural Side Promenade Curbs & Light Channels (offset Y >= 0.04 so zero Z-fighting)
  const curbGeo = reg.track(new THREE.BoxGeometry(3.2, 0.14, walkwayLength));
  const stripGeo = reg.track(new THREE.BoxGeometry(0.16, 0.06, walkwayLength));
  [-7.6, 7.6].forEach((x) => {
    const curb = new THREE.Mesh(curbGeo, darkSteelMat);
    curb.position.set(x, 0.07, -38);
    curb.receiveShadow = true;
    group.add(curb);

    const strip = new THREE.Mesh(stripGeo, lightStripMat);
    strip.position.set(x > 0 ? x - 1.55 : x + 1.55, 0.05, -38);
    group.add(strip);
  });

  // 4. Composite Multi-Tier Skyscrapers Flanking the Boulevard (24 Primary Hero Towers)
  const towerLayouts: Array<{ x: number; z: number; w: number; d: number; h: number; variant: number }> = [
    // Left Avenue Canyon
    { x: -17, z: 38, w: 9, d: 11, h: 36, variant: 0 },
    { x: -21, z: 18, w: 12, d: 13, h: 52, variant: 1 },
    { x: -16, z: -2, w: 8.5, d: 10, h: 42, variant: 0 },
    { x: -23, z: -22, w: 13, d: 14, h: 64, variant: 1 },
    { x: -18, z: -42, w: 10, d: 11, h: 48, variant: 0 },
    { x: -24, z: -64, w: 14, d: 14, h: 68, variant: 1 },
    { x: -19, z: -86, w: 11, d: 12, h: 56, variant: 0 },
    { x: -25, z: -108, w: 15, d: 15, h: 74, variant: 1 },
    // Right Avenue Canyon
    { x: 17, z: 36, w: 9.5, d: 11, h: 40, variant: 1 },
    { x: 22, z: 14, w: 12, d: 14, h: 58, variant: 0 },
    { x: 16.5, z: -6, w: 9, d: 10.5, h: 44, variant: 1 },
    { x: 23, z: -24, w: 13, d: 13, h: 62, variant: 0 },
    { x: 18, z: -46, w: 10, d: 11, h: 50, variant: 1 },
    { x: 24, z: -66, w: 14, d: 14, h: 70, variant: 0 },
    { x: 19, z: -88, w: 11, d: 12, h: 54, variant: 1 },
    { x: 25, z: -110, w: 15, d: 14, h: 76, variant: 0 },
    // Outer Second Row Skyline Depth
    { x: -38, z: 24, w: 14, d: 14, h: 78, variant: 0 },
    { x: 38, z: 20, w: 15, d: 15, h: 82, variant: 1 },
    { x: -40, z: -16, w: 16, d: 16, h: 88, variant: 1 },
    { x: 40, z: -20, w: 15, d: 15, h: 84, variant: 0 },
    { x: -42, z: -60, w: 16, d: 16, h: 92, variant: 0 },
    { x: 42, z: -62, w: 16, d: 16, h: 90, variant: 1 },
    { x: -38, z: -104, w: 15, d: 15, h: 86, variant: 1 },
    { x: 38, z: -106, w: 15, d: 15, h: 88, variant: 0 },
  ];

  const beaconGeo = reg.track(new THREE.CylinderGeometry(0.14, 0.14, 0.4, 8));
  const beaconMat = reg.track(
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );

  towerLayouts.forEach((spec, idx) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(spec.x, 0, spec.z);

    // Tier 1: Ground Podium Base
    const podiumH = 4.2;
    const podiumGeo = reg.track(new THREE.BoxGeometry(spec.w + 1.4, podiumH, spec.d + 1.4));
    const podium = new THREE.Mesh(podiumGeo, darkSteelMat);
    podium.position.y = podiumH / 2;
    podium.castShadow = idx < 12;
    podium.receiveShadow = true;
    tGroup.add(podium);

    // Tier 2: Main Glass Curtain-Wall Shaft
    const shaftH = spec.h * 0.72;
    const shaftGeo = reg.track(new THREE.BoxGeometry(spec.w, shaftH, spec.d));
    const shaft = new THREE.Mesh(shaftGeo, towerGlassMats[spec.variant % 2]);
    shaft.position.y = podiumH + shaftH / 2;
    shaft.castShadow = idx < 12;
    shaft.receiveShadow = true;
    tGroup.add(shaft);

    // Tier 3: Vertical Structural Steel Exoskeleton Corner Columns
    const colGeo = reg.track(new THREE.BoxGeometry(0.55, shaftH + 1.2, 0.55));
    const cx = spec.w * 0.5 + 0.12;
    const cz = spec.d * 0.5 + 0.12;
    [
      [-cx, -cz],
      [cx, -cz],
      [-cx, cz],
      [cx, cz],
    ].forEach(([ox, oz]) => {
      const col = new THREE.Mesh(colGeo, titaniumMat);
      col.position.set(ox, podiumH + shaftH / 2, oz);
      tGroup.add(col);
    });

    // Tier 4: Setback Upper Architectural Crown
    const crownH = spec.h * 0.24;
    const crownGeo = reg.track(new THREE.BoxGeometry(spec.w * 0.72, crownH, spec.d * 0.72));
    const crown = new THREE.Mesh(crownGeo, towerGlassMats[(spec.variant + 1) % 2]);
    crown.position.y = podiumH + shaftH + crownH / 2;
    tGroup.add(crown);

    // Rooftop Illuminated Parapet Trim & Spire
    const trimGeo = reg.track(new THREE.BoxGeometry(spec.w * 0.75, 0.25, spec.d * 0.75));
    const trim = new THREE.Mesh(trimGeo, lightStripMat);
    trim.position.y = podiumH + shaftH + crownH + 0.12;
    tGroup.add(trim);

    const spireH = 6 + (idx % 4) * 2.5;
    const spireGeo = reg.track(new THREE.CylinderGeometry(0.06, 0.22, spireH, 6));
    const spire = new THREE.Mesh(spireGeo, titaniumMat);
    spire.position.y = podiumH + shaftH + crownH + spireH / 2;
    tGroup.add(spire);

    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.y = podiumH + shaftH + crownH + spireH + 0.2;
    tGroup.add(beacon);
    beacons.push(beacon);

    group.add(tGroup);
  });

  // 5. Overhead Monumental Skybridges Spanning the Avenue
  const bridgeZPositions = [18, -32, -60, -88];
  bridgeZPositions.forEach((bz, idx) => {
    const bridgeGroup = new THREE.Group();
    const by = 16 + (idx % 2) * 3.5;
    bridgeGroup.position.set(0, by, bz);

    const deckGeo = reg.track(new THREE.BoxGeometry(34, 1.4, 3.8));
    const deck = new THREE.Mesh(deckGeo, darkSteelMat);
    deck.castShadow = true;
    bridgeGroup.add(deck);

    const glassBandGeo = reg.track(new THREE.BoxGeometry(33.8, 1.8, 3.2));
    const glassBand = new THREE.Mesh(glassBandGeo, towerGlassMats[idx % 2]);
    glassBand.position.y = 1.5;
    bridgeGroup.add(glassBand);

    const underStripGeo = reg.track(new THREE.BoxGeometry(28, 0.14, 0.28));
    const underStrip = new THREE.Mesh(underStripGeo, lightStripMat);
    underStrip.position.y = -0.75;
    bridgeGroup.add(underStrip);

    group.add(bridgeGroup);
  });

  // 6. Distant Background Skyline Horizon Wall (replaces flat background completely)
  const backdropGeo = reg.track(new THREE.BoxGeometry(10, 1, 10));
  const backdropMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: 0x0b1529,
      roughness: 0.55,
      metalness: 0.4,
    })
  );
  const bgCount = 34;
  const bgTowers = reg.track(new THREE.InstancedMesh(backdropGeo, backdropMat, bgCount));
  bgTowers.frustumCulled = false;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < bgCount; i++) {
    const angle = (i / bgCount) * Math.PI * 1.4 - Math.PI * 0.7;
    const dist = 128 + (i % 5) * 14;
    const h = 45 + ((i * 29) % 75);
    const w = 1.1 + (i % 3) * 0.5;
    dummy.position.set(Math.sin(angle) * dist, h / 2, -45 - Math.cos(angle) * dist);
    dummy.scale.set(w, h, w);
    dummy.updateMatrix();
    bgTowers.setMatrixAt(i, dummy.matrix);
  }
  bgTowers.instanceMatrix.needsUpdate = true;
  group.add(bgTowers);

  // 7. Architectural Volumetric Light Cones Slicing Across the Plaza
  const rayMatCyan = createVolumetricRayMaterial(0x38bdf8, 0.14, reg);
  const rayMatViolet = createVolumetricRayMaterial(0x818cf8, 0.11, reg);
  const rayGeo = reg.track(new THREE.ConeGeometry(8.5, 42, 24, 1, true));
  const rayConfigs = [
    { x: -4, z: 22, rz: -0.24, mat: rayMatCyan },
    { x: 5, z: -18, rz: 0.22, mat: rayMatCyan },
    { x: -3, z: -46, rz: -0.18, mat: rayMatViolet },
    { x: 4, z: -74, rz: 0.2, mat: rayMatCyan },
    { x: 0, z: -102, rz: 0.05, mat: rayMatCyan },
  ];
  rayConfigs.forEach((rc) => {
    const cone = new THREE.Mesh(rayGeo, rc.mat);
    cone.position.set(rc.x, 19, rc.z);
    cone.rotation.z = rc.rz;
    group.add(cone);
  });

  return { group, reflector, beacons };
}
