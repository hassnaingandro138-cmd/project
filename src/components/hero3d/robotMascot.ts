import * as THREE from 'three';
import type { DisposableRegistry } from '../intro3d/texturesAndMaterials';
import { createChestEmblemTexture, drawRobotFace } from './heroTextures';

export interface RobotMascotHandle {
  group: THREE.Group;
  headGroup: THREE.Group;
  pointingArmGroup: THREE.Group;
  restingArmGroup: THREE.Group;
  accentMats: THREE.MeshStandardMaterial[];
  update: (
    elapsed: number,
    delta: number,
    pointerX: number,
    pointerY: number,
    motionScale: number,
    hueShift: number
  ) => void;
}

/**
 * Builds an ultra-detailed, friendly, seated 3D AI robot mascot matching the
 * luxury white-ceramic & glowing electric-cyan headphone reference design.
 * Local origin sits flush at bottom-center (y = 0) so mounting on a pedestal
 * never floats or clips.
 */
export function buildRobotMascot(
  reg: DisposableRegistry,
  maxAniso: number
): RobotMascotHandle {
  const root = new THREE.Group();

  // --- Calibrated PBR Materials (high roughness/metalness contrast between neighbors) ---
  const pearlWhiteMat = reg.track(
    new THREE.MeshPhysicalMaterial({
      color: 0xeef3ff,
      metalness: 0.08,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      reflectivity: 0.9,
    })
  );

  const silverTrimMat = reg.track(
    new THREE.MeshPhysicalMaterial({
      color: 0xcbd5e1,
      metalness: 0.92,
      roughness: 0.18,
      clearcoat: 0.55,
    })
  );

  const darkJointMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: 0x11172a,
      metalness: 0.68,
      roughness: 0.44,
    })
  );

  const visorGlassMat = reg.track(
    new THREE.MeshPhysicalMaterial({
      color: 0x050918,
      metalness: 0.12,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    })
  );

  const cyanGlowMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: 0xe0f7ff,
      emissive: 0x00d2ff,
      emissiveIntensity: 2.15,
      roughness: 0.18,
      metalness: 0.1,
    })
  );

  const accentMats = [cyanGlowMat];

  // Dynamic Face CanvasTexture for smiling ^ ^ eyes & smooth blinking
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 512;
  faceCanvas.height = 320;
  const faceCtx = faceCanvas.getContext('2d');
  if (faceCtx) {
    drawRobotFace(faceCtx, 512, 320, 0, 0);
  }
  const faceTex = reg.track(new THREE.CanvasTexture(faceCanvas));
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.anisotropy = maxAniso;

  const faceMat = reg.track(
    new THREE.MeshBasicMaterial({
      map: faceTex,
    })
  );

  const chestTex = createChestEmblemTexture(maxAniso, reg);
  const chestScreenMat = reg.track(
    new THREE.MeshStandardMaterial({
      map: chestTex,
      emissive: 0xffffff,
      emissiveMap: chestTex,
      emissiveIntensity: 1.05,
      roughness: 0.12,
      metalness: 0.08,
    })
  );

  // --- 1. SEATED TORSO & HIP CHASSIS (Grounded at bottom) ---
  const hipBase = new THREE.Mesh(
    reg.track(new THREE.SphereGeometry(0.46, 28, 22)),
    darkJointMat
  );
  hipBase.scale.set(1.18, 0.56, 0.96);
  hipBase.position.set(0, 0.25, -0.02);
  hipBase.castShadow = true;
  root.add(hipBase);

  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.48, 0);
  root.add(torsoGroup);

  // Main sculpted pearl-white torso shell
  const torsoPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.32, 0.02),
    new THREE.Vector2(0.44, 0.16),
    new THREE.Vector2(0.48, 0.46),
    new THREE.Vector2(0.43, 0.68),
    new THREE.Vector2(0.28, 0.78),
    new THREE.Vector2(0.0, 0.8),
  ];
  const torsoShell = new THREE.Mesh(
    reg.track(new THREE.LatheGeometry(torsoPts, 32)),
    pearlWhiteMat
  );
  torsoShell.scale.set(1.06, 1.0, 0.88);
  torsoShell.castShadow = true;
  torsoShell.receiveShadow = true;
  torsoGroup.add(torsoShell);

  // Dark waist trim ring & subtle glowing belly arc
  const waistRing = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(0.35, 0.04, 12, 32)),
    darkJointMat
  );
  waistRing.rotation.x = Math.PI / 2;
  waistRing.scale.set(1.06, 0.9, 1);
  waistRing.position.set(0, 0.09, 0);
  torsoGroup.add(waistRing);

  const waistLed = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(0.38, 0.015, 10, 32)),
    cyanGlowMat
  );
  waistLed.rotation.x = Math.PI / 2;
  waistLed.scale.set(1.06, 0.9, 1);
  waistLed.position.set(0, 0.12, 0);
  torsoGroup.add(waistLed);

  // Recessed glowing chest display frame with PIXELMIND "P" emblem
  const chestBezel = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(0.44, 0.36, 0.1)),
    darkJointMat
  );
  chestBezel.position.set(0, 0.46, 0.38);
  chestBezel.rotation.x = -0.06;
  torsoGroup.add(chestBezel);

  const chestLedBorder = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(0.47, 0.39, 0.06)),
    cyanGlowMat
  );
  chestLedBorder.position.set(0, 0.46, 0.36);
  chestLedBorder.rotation.x = -0.06;
  torsoGroup.add(chestLedBorder);

  const chestScreen = new THREE.Mesh(
    reg.track(new THREE.PlaneGeometry(0.35, 0.28)),
    chestScreenMat
  );
  chestScreen.position.set(0, 0.46, 0.435);
  chestScreen.rotation.x = -0.06;
  torsoGroup.add(chestScreen);

  // Dark anodized neck collar
  const neckCollar = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.24, 0.3, 0.15, 24)),
    darkJointMat
  );
  neckCollar.position.set(0, 0.8, 0);
  torsoGroup.add(neckCollar);

  // --- 2. HEAD, VISOR & FUTURISTIC GLOWING HEADPHONES ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.46, 0.02);
  torsoGroup.add(headGroup);

  // Glossy pearl-white rounded helmet head
  const helmetGeo = reg.track(new THREE.SphereGeometry(0.68, 40, 32));
  const helmet = new THREE.Mesh(helmetGeo, pearlWhiteMat);
  helmet.scale.set(1.16, 0.94, 0.96);
  helmet.castShadow = true;
  helmet.receiveShadow = true;
  headGroup.add(helmet);

  // Dark recessed visor housing frame
  const visorBack = new THREE.Mesh(
    reg.track(new THREE.SphereGeometry(0.62, 36, 28, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.24, Math.PI * 0.52)),
    darkJointMat
  );
  visorBack.rotation.y = Math.PI / 2;
  visorBack.scale.set(1.06, 0.93, 1.09);
  visorBack.position.set(0, -0.02, 0.06);
  headGroup.add(visorBack);

  // Curved smiling face display plane right behind glass dome
  const faceGeo = reg.track(new THREE.SphereGeometry(0.628, 32, 24, -Math.PI * 0.29, Math.PI * 0.58, Math.PI * 0.29, Math.PI * 0.42));
  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  faceMesh.rotation.y = -Math.PI / 2;
  faceMesh.scale.set(1.06, 0.93, 1.11);
  faceMesh.position.set(0, -0.02, 0.068);
  headGroup.add(faceMesh);

  // Outer curved sapphire-obsidian clearcoat visor glass
  const visorGlass = new THREE.Mesh(
    reg.track(new THREE.SphereGeometry(0.642, 36, 26, -Math.PI * 0.32, Math.PI * 0.64, Math.PI * 0.26, Math.PI * 0.48)),
    visorGlassMat
  );
  visorGlass.rotation.y = -Math.PI / 2;
  visorGlass.scale.set(1.06, 0.93, 1.115);
  visorGlass.position.set(0, -0.02, 0.072);
  visorGlass.renderOrder = 3;
  headGroup.add(visorGlass);

  // Sleek Over-Ear Futuristic Headphones (Headband Arch + Dual Glowing Earcups)
  const headbandPts = [
    new THREE.Vector3(-0.8, 0.08, 0),
    new THREE.Vector3(-0.76, 0.48, 0),
    new THREE.Vector3(-0.46, 0.78, 0),
    new THREE.Vector3(0, 0.86, 0),
    new THREE.Vector3(0.46, 0.78, 0),
    new THREE.Vector3(0.76, 0.48, 0),
    new THREE.Vector3(0.8, 0.08, 0),
  ];
  const headbandCurve = new THREE.CatmullRomCurve3(headbandPts);
  const headband = new THREE.Mesh(
    reg.track(new THREE.TubeGeometry(headbandCurve, 36, 0.065, 14, false)),
    darkJointMat
  );
  headband.castShadow = true;
  headGroup.add(headband);

  // Metallic silver top cushion highlight strip along headband
  const headbandHighlight = new THREE.Mesh(
    reg.track(new THREE.TubeGeometry(headbandCurve, 36, 0.07, 10, false)),
    silverTrimMat
  );
  headbandHighlight.scale.set(0.99, 0.99, 0.48);
  headbandHighlight.position.y = 0.02;
  headGroup.add(headbandHighlight);

  const buildEarcup = (side: -1 | 1) => {
    const cup = new THREE.Group();
    cup.position.set(side * 0.78, 0.0, 0.0);

    // Inner dark cushion ring
    const cushion = new THREE.Mesh(
      reg.track(new THREE.CylinderGeometry(0.28, 0.28, 0.14, 28)),
      darkJointMat
    );
    cushion.rotation.z = Math.PI / 2;
    cup.add(cushion);

    // Brushed chrome earcup shell
    const shell = new THREE.Mesh(
      reg.track(new THREE.CylinderGeometry(0.25, 0.29, 0.16, 28)),
      silverTrimMat
    );
    shell.rotation.z = Math.PI / 2;
    shell.position.x = side * 0.1;
    shell.castShadow = true;
    cup.add(shell);

    // Vivid glowing outer electric-cyan LED ring
    const outerRing = new THREE.Mesh(
      reg.track(new THREE.TorusGeometry(0.21, 0.032, 14, 32)),
      cyanGlowMat
    );
    outerRing.rotation.y = Math.PI / 2;
    outerRing.position.x = side * 0.18;
    cup.add(outerRing);

    // Inner glowing dot ring
    const innerRing = new THREE.Mesh(
      reg.track(new THREE.TorusGeometry(0.11, 0.018, 12, 24)),
      cyanGlowMat
    );
    innerRing.rotation.y = Math.PI / 2;
    innerRing.position.x = side * 0.19;
    cup.add(innerRing);

    // Glossy dark center cap
    const cap = new THREE.Mesh(
      reg.track(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 20)),
      darkJointMat
    );
    cap.rotation.z = Math.PI / 2;
    cap.position.x = side * 0.18;
    cup.add(cap);

    headGroup.add(cup);
  };
  buildEarcup(-1);
  buildEarcup(1);

  // --- 3. ARMS (Robot's Left Arm Points Right Toward Floating Image Panel!) ---
  // Note: Viewer faces -Z, robot faces +Z (turned slightly right).
  // Robot's anatomical LEFT arm (+X side) points toward the center image card!
  const pointingArmGroup = new THREE.Group();
  pointingArmGroup.position.set(0.56, 0.62, 0.06);
  torsoGroup.add(pointingArmGroup);

  const lShoulder = new THREE.Mesh(
    reg.track(new THREE.SphereGeometry(0.16, 20, 16)),
    darkJointMat
  );
  pointingArmGroup.add(lShoulder);

  const lShoulderRing = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(0.15, 0.02, 10, 24)),
    cyanGlowMat
  );
  lShoulderRing.rotation.y = Math.PI / 2;
  lShoulderRing.position.x = 0.08;
  pointingArmGroup.add(lShoulderRing);

  const lUpperArm = new THREE.Mesh(
    reg.track(new THREE.CapsuleGeometry(0.11, 0.24, 8, 16)),
    pearlWhiteMat
  );
  lUpperArm.rotation.z = -Math.PI * 0.34;
  lUpperArm.position.set(0.2, 0.06, 0.05);
  lUpperArm.castShadow = true;
  pointingArmGroup.add(lUpperArm);

  const lElbow = new THREE.Mesh(
    reg.track(new THREE.SphereGeometry(0.1, 16, 14)),
    darkJointMat
  );
  lElbow.position.set(0.36, 0.15, 0.12);
  pointingArmGroup.add(lElbow);

  const lForearm = new THREE.Mesh(
    reg.track(new THREE.CapsuleGeometry(0.1, 0.26, 8, 16)),
    pearlWhiteMat
  );
  lForearm.rotation.z = -Math.PI * 0.42;
  lForearm.position.set(0.54, 0.22, 0.15);
  lForearm.castShadow = true;
  pointingArmGroup.add(lForearm);

  const lCuff = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(0.105, 0.018, 10, 20)),
    cyanGlowMat
  );
  lCuff.rotation.y = Math.PI / 2;
  lCuff.position.set(0.65, 0.25, 0.16);
  pointingArmGroup.add(lCuff);

  // Articulated pointing hand + glowing fingertip accent
  const lPalm = new THREE.Mesh(
    reg.track(new THREE.SphereGeometry(0.105, 16, 14)),
    darkJointMat
  );
  lPalm.position.set(0.75, 0.28, 0.17);
  pointingArmGroup.add(lPalm);

  const indexFinger = new THREE.Mesh(
    reg.track(new THREE.CapsuleGeometry(0.032, 0.17, 6, 10)),
    pearlWhiteMat
  );
  indexFinger.rotation.z = -Math.PI * 0.44;
  indexFinger.position.set(0.89, 0.32, 0.17);
  pointingArmGroup.add(indexFinger);

  const tipGlow = new THREE.Mesh(
    reg.track(new THREE.SphereGeometry(0.032, 12, 10)),
    cyanGlowMat
  );
  tipGlow.position.set(0.99, 0.35, 0.17);
  pointingArmGroup.add(tipGlow);

  // Right arm (viewer's left side) resting naturally toward seated knee
  const restingArmGroup = new THREE.Group();
  restingArmGroup.position.set(-0.56, 0.62, 0.04);
  torsoGroup.add(restingArmGroup);

  const rShoulder = new THREE.Mesh(
    reg.track(new THREE.SphereGeometry(0.16, 20, 16)),
    darkJointMat
  );
  restingArmGroup.add(rShoulder);

  const rShoulderRing = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(0.15, 0.02, 10, 24)),
    cyanGlowMat
  );
  rShoulderRing.rotation.y = Math.PI / 2;
  rShoulderRing.position.x = -0.08;
  restingArmGroup.add(rShoulderRing);

  const rUpperArm = new THREE.Mesh(
    reg.track(new THREE.CapsuleGeometry(0.11, 0.26, 8, 16)),
    pearlWhiteMat
  );
  rUpperArm.rotation.z = -0.32;
  rUpperArm.position.set(-0.1, -0.2, 0.08);
  rUpperArm.castShadow = true;
  restingArmGroup.add(rUpperArm);

  const rForearm = new THREE.Mesh(
    reg.track(new THREE.CapsuleGeometry(0.102, 0.26, 8, 16)),
    pearlWhiteMat
  );
  rForearm.rotation.x = Math.PI * 0.36;
  rForearm.rotation.z = 0.28;
  rForearm.position.set(-0.04, -0.35, 0.3);
  rForearm.castShadow = true;
  restingArmGroup.add(rForearm);

  const rHand = new THREE.Mesh(
    reg.track(new THREE.SphereGeometry(0.105, 16, 14)),
    darkJointMat
  );
  rHand.position.set(0.06, -0.34, 0.48);
  restingArmGroup.add(rHand);

  // --- 4. SEATED CROSS-LEGGED BOOTS & LEGS (Flush at y = 0!) ---
  const buildLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    const thigh = new THREE.Mesh(
      reg.track(new THREE.CapsuleGeometry(0.155, 0.34, 8, 16)),
      pearlWhiteMat
    );
    thigh.rotation.x = Math.PI * 0.48;
    thigh.rotation.z = side * 0.42;
    thigh.position.set(side * 0.38, 0.24, 0.26);
    thigh.castShadow = true;
    leg.add(thigh);

    const kneeJoint = new THREE.Mesh(
      reg.track(new THREE.SphereGeometry(0.13, 18, 14)),
      darkJointMat
    );
    kneeJoint.position.set(side * 0.56, 0.22, 0.42);
    leg.add(kneeJoint);

    const kneeRing = new THREE.Mesh(
      reg.track(new THREE.TorusGeometry(0.115, 0.018, 10, 22)),
      cyanGlowMat
    );
    kneeRing.rotation.y = side * 0.65;
    kneeRing.position.set(side * 0.62, 0.22, 0.45);
    leg.add(kneeRing);

    // Lower shin tucked across front
    const shin = new THREE.Mesh(
      reg.track(new THREE.CapsuleGeometry(0.14, 0.34, 8, 16)),
      pearlWhiteMat
    );
    shin.rotation.z = Math.PI * 0.47;
    shin.rotation.y = -side * 0.34;
    shin.position.set(side * 0.28, 0.16, 0.52 + (side === 1 ? 0.08 : -0.05));
    shin.castShadow = true;
    leg.add(shin);

    // Sculpted rounded boot resting flush on pedestal y = 0
    const boot = new THREE.Mesh(
      reg.track(new THREE.SphereGeometry(0.22, 22, 16)),
      pearlWhiteMat
    );
    boot.scale.set(0.86, 0.62, 1.05);
    boot.position.set(side * -0.08, 0.14, 0.62 + (side === 1 ? 0.1 : -0.06));
    boot.castShadow = true;
    leg.add(boot);

    const soleLed = new THREE.Mesh(
      reg.track(new THREE.TorusGeometry(0.14, 0.022, 10, 24)),
      cyanGlowMat
    );
    soleLed.rotation.x = Math.PI / 2;
    soleLed.position.set(side * -0.08, 0.08, 0.66 + (side === 1 ? 0.1 : -0.06));
    leg.add(soleLed);

    root.add(leg);
  };
  buildLeg(-1);
  buildLeg(1);

  // Subtle internal blink & face refresh scheduler (cheap canvas redraw only while blinking)
  let nextBlinkTime = 2.6;
  let blinkElapsed = -1;
  let lastFaceDrawMs = 0;

  // Base orientation faces viewer angled gently right toward center image panel
  root.rotation.y = 0.28;

  const update = (
    elapsed: number,
    delta: number,
    pointerX: number,
    pointerY: number,
    motionScale: number,
    hueShift: number
  ) => {
    // Gentle alive torso breathing & subtle head tilt tracking pointer
    torsoGroup.position.y = 0.48 + Math.sin(elapsed * 1.9) * 0.018 * motionScale;

    const targetHeadY = pointerX * 0.22 * motionScale + Math.sin(elapsed * 0.85) * 0.05 * motionScale;
    const targetHeadX = -pointerY * 0.12 * motionScale + Math.sin(elapsed * 1.2) * 0.03 * motionScale;
    headGroup.rotation.y = THREE.MathUtils.damp(headGroup.rotation.y, targetHeadY, 4.2, delta);
    headGroup.rotation.x = THREE.MathUtils.damp(headGroup.rotation.x, targetHeadX, 4.2, delta);
    headGroup.rotation.z = Math.sin(elapsed * 1.1) * 0.035 * motionScale;

    // Gentle friendly sway on the pointing arm pointing right at the image card
    pointingArmGroup.rotation.z = Math.sin(elapsed * 1.7) * 0.05 * motionScale;
    pointingArmGroup.rotation.y = Math.cos(elapsed * 1.1) * 0.04 * motionScale;

    restingArmGroup.rotation.x = Math.sin(elapsed * 1.9) * 0.025 * motionScale;

    // Smooth periodic blink animation on visor CanvasTexture
    let blinkProgress = 0;
    if (elapsed >= nextBlinkTime && blinkElapsed < 0) {
      blinkElapsed = 0;
    }
    if (blinkElapsed >= 0) {
      blinkElapsed += delta;
      const blinkDur = 0.24;
      if (blinkElapsed >= blinkDur) {
        blinkElapsed = -1;
        nextBlinkTime = elapsed + 2.8 + Math.random() * 2.2;
      } else {
        blinkProgress = Math.sin((blinkElapsed / blinkDur) * Math.PI);
      }
    }

    const nowMs = performance.now();
    if (faceCtx && (blinkElapsed >= 0 || nowMs - lastFaceDrawMs > 180)) {
      lastFaceDrawMs = nowMs;
      drawRobotFace(faceCtx, 512, 320, blinkProgress, hueShift);
      faceTex.needsUpdate = true;
    }
  };

  return {
    group: root,
    headGroup,
    pointingArmGroup,
    restingArmGroup,
    accentMats,
    update,
  };
}
