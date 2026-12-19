import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { buildArchitecturalWorld } from './intro3d/architecturalWorld';
import {
  buildAiCoreMachine,
  buildCreativeStudioHall,
  buildImageTransformRig,
  buildPixelmindLogo3D,
} from './intro3d/heroModels';
import {
  createDisposableRegistry,
  createSkylineEnvTexture,
} from './intro3d/texturesAndMaterials';

interface CinematicIntro3DProps {
  onComplete: () => void;
}

interface SceneCaption {
  id: number;
  startSec: number;
  endSec: number;
  chapter: string;
  title: string;
  subtitle: string;
}

const TOTAL_DURATION_SEC = 120;

const SCENES: SceneCaption[] = [
  {
    id: 0,
    startSec: 0,
    endSec: 20,
    chapter: '01 · FUTURISTIC WORLD',
    title: 'ARCHITECTURE OF LIGHT & INTELLIGENCE',
    subtitle: 'Traversing the PIXELMIND AI metropolis.',
  },
  {
    id: 1,
    startSec: 20,
    endSec: 40,
    chapter: '02 · AI CORE',
    title: 'AUTONOMOUS NEURAL ENGINE',
    subtitle: 'Precision optical reasoning calibrated across physical geometry and specular light.',
  },
  {
    id: 2,
    startSec: 40,
    endSec: 60,
    chapter: '03 · IMAGE TRANSFORMATION',
    title: 'FROM PHOTOGRAPH TO PRECISION PROMPT',
    subtitle: 'Decoding subject, lens, lighting, and material depth into structured visual language.',
  },
  {
    id: 3,
    startSec: 60,
    endSec: 80,
    chapter: '04 · CREATIVE STUDIO',
    title: 'UNIFIED MULTIMODAL WORKSPACE',
    subtitle: 'Image synthesis, interactive canvas relighting, prompt architecture, and video planning.',
  },
  {
    id: 4,
    startSec: 80,
    endSec: 100,
    chapter: '05 · PIXELMIND AI',
    title: 'CRAFTED FOR CREATORS',
    subtitle: 'Engineered for clarity, physical depth, and studio-grade speed.',
  },
  {
    id: 5,
    startSec: 100,
    endSec: 120,
    chapter: '06 · FINAL REVEAL',
    title: 'PIXELMIND AI',
    subtitle: 'IMAGINE. CREATE. TRANSFORM.',
  },
];

// Reusable math objects outside animation loop (zero per-frame allocations)
const _camTarget = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _currentLook = new THREE.Vector3(0, 4, 15);

export default function CinematicIntro3D({ onComplete }: CinematicIntro3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [elapsedSec, setElapsedSec] = useState(0);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const [webglFallback, setWebglFallback] = useState(false);

  const finishIntro = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    setIsFadingOut(true);
    window.setTimeout(() => {
      onCompleteRef.current();
    }, 650);
  };

  useEffect(() => {
    // Strictly prevent accidental Escape or Spacebar interactions from bypassing or scrolling during intro
    const blockBypassKeys = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', blockBypassKeys, true);

    // Optional procedural Web Audio API cinematic ambient pad & scene transition swells
    let audioCtx: AudioContext | null = null;
    let masterGain: GainNode | null = null;
    let lastChimeScene = -1;

    const initProceduralAudio = () => {
      try {
        if (audioCtx) {
          if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
          return;
        }
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return;
        audioCtx = new Ctx();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = 0.045;
        masterGain.connect(audioCtx.destination);

        // Deep futuristic harmonic drone
        const freqs = [55, 82.41, 110, 164.81];
        freqs.forEach((f, idx) => {
          if (!audioCtx || !masterGain) return;
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.value = f;
          gain.gain.value = 0.22 / (idx + 1);
          osc.connect(gain);
          gain.connect(masterGain);
          osc.start();
        });
      } catch {
        // Ignore browser audio restrictions cleanly
      }
    };

    const playTransitionSwell = (sceneIdx: number) => {
      try {
        if (!audioCtx || !masterGain || audioCtx.state !== 'running') return;
        const nowA = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        const baseNote = [220, 261.63, 293.66, 329.63, 392, 440][sceneIdx % 6];
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseNote, nowA);
        osc.frequency.exponentialRampToValueAtTime(baseNote * 1.5, nowA + 1.4);
        g.gain.setValueAtTime(0.001, nowA);
        g.gain.linearRampToValueAtTime(0.18, nowA + 0.3);
        g.gain.exponentialRampToValueAtTime(0.001, nowA + 1.8);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(nowA);
        osc.stop(nowA + 1.9);
      } catch {
        // Ignore
      }
    };

    initProceduralAudio();
    const unlockAudioOnPointer = () => initProceduralAudio();
    window.addEventListener('pointerdown', unlockAudioOnPointer, { passive: true });

    const container = mountRef.current;
    if (!container) {
      return () => {
        window.removeEventListener('keydown', blockBypassKeys, true);
        window.removeEventListener('pointerdown', unlockAudioOnPointer);
        audioCtx?.close().catch(() => {});
      };
    }

    const probeCanvas = document.createElement('canvas');
    const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!probeGl) {
      setWebglFallback(true);
      const timer = window.setInterval(() => {
        setElapsedSec((prev) => {
          const next = prev + 0.5;
          if (next >= TOTAL_DURATION_SEC) {
            window.clearInterval(timer);
            finishIntro();
            return TOTAL_DURATION_SEC;
          }
          return next;
        });
      }, 500);
      return () => {
        window.clearInterval(timer);
        window.removeEventListener('keydown', blockBypassKeys, true);
        window.removeEventListener('pointerdown', unlockAudioOnPointer);
        audioCtx?.close().catch(() => {});
      };
    }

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

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const reg = createDisposableRegistry();
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Scene + Twilight Atmospheric Depth
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#040814');
    scene.fog = new THREE.FogExp2('#040917', 0.013);

    const camera = new THREE.PerspectiveCamera(54, width / height, 0.15, 520);
    camera.position.set(0, 10.5, 52);

    // Custom Equirectangular Architectural Twilight Environment Map via PMREM
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envRaw = createSkylineEnvTexture(reg);
    const envRT = pmrem.fromEquirectangular(envRaw);
    scene.environment = envRT.texture;
    pmrem.dispose();

    // Balanced Physically Based 3-Point + Architectural Area Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 0.9);
    scene.add(hemiLight);

    const keyDirLight = new THREE.DirectionalLight(0xe0f2fe, 2.1);
    keyDirLight.position.set(22, 42, 26);
    keyDirLight.castShadow = !isSoftwareGl;
    keyDirLight.shadow.mapSize.set(1024, 1024);
    keyDirLight.shadow.camera.near = 5;
    keyDirLight.shadow.camera.far = 160;
    keyDirLight.shadow.camera.left = -45;
    keyDirLight.shadow.camera.right = 45;
    keyDirLight.shadow.camera.top = 45;
    keyDirLight.shadow.camera.bottom = -45;
    keyDirLight.shadow.bias = -0.0005;
    keyDirLight.shadow.normalBias = 0.02;
    scene.add(keyDirLight);

    const rimDirLight = new THREE.DirectionalLight(0x818cf8, 1.15);
    rimDirLight.position.set(-24, 24, -125);
    scene.add(rimDirLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const studioSoftbox = new THREE.RectAreaLight(0xbae6fd, 5.5, 14, 3.2);
      studioSoftbox.position.set(0, 7.2, -96);
      studioSoftbox.lookAt(0, 2.0, -102);
      scene.add(studioSoftbox);
    }

    // Build Real 3D World & 4 Hero Architectural Installations
    const world = buildArchitecturalWorld(maxAniso, isSoftwareGl, reg);
    scene.add(world.group);

    const aiCore = buildAiCoreMachine(maxAniso, isSoftwareGl, reg);
    scene.add(aiCore.group);

    const photoRig = buildImageTransformRig(maxAniso, isSoftwareGl, reg);
    scene.add(photoRig.group);

    const studioHall = buildCreativeStudioHall(maxAniso, reg);
    scene.add(studioHall.group);

    const logoMonument = buildPixelmindLogo3D(maxAniso, reg);
    scene.add(logoMonument.group);

    // Subtle Atmospheric Volumetric Mist Dust inside light corridors (240 points max for 8GB RAM smoothness)
    const dustCount = 240;
    const dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPositions[i * 3] = (Math.random() - 0.5) * 24;
      dustPositions[i * 3 + 1] = 0.5 + Math.random() * 14;
      dustPositions[i * 3 + 2] = 45 - Math.random() * 155;
    }
    const dustGeo = reg.track(new THREE.BufferGeometry());
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustMat = reg.track(
      new THREE.PointsMaterial({
        color: 0xbae6fd,
        size: 0.09,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    );
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);

    // Calibrated Post-Processing on GPU (Bloom only on bright highlights, skipped on software WebGL)
    let composer: EffectComposer | null = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.36, 0.38, 0.86);
      composer.addPass(bloomPass);
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) composer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let frameId = 0;
    const startMs = performance.now();
    let lastTime = startMs;
    let lastUiSync = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function renderFrame() {
      if (composer) composer.render();
      else renderer.render(scene, camera);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const delta = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      const t = Math.min((now - startMs) / 1000, TOTAL_DURATION_SEC);

      if (now - lastUiSync > 200) {
        lastUiSync = now;
        setElapsedSec(t);
        const currentSceneIdx = Math.min(5, Math.floor(t / 20));
        if (currentSceneIdx !== lastChimeScene) {
          lastChimeScene = currentSceneIdx;
          playTransitionSwell(currentSceneIdx);
        }
      }

      const mf = prefersReducedMotion ? 0.25 : 1.0;

      // Subtle atmospheric beacons & mist drift
      world.beacons.forEach((b, idx) => {
        b.visible = Math.sin(t * 2.5 + idx) > -0.35;
      });
      dustPoints.position.y = Math.sin(t * 0.25) * 0.25;

      // Scene 2 Kinematics: Precision AI Core Reactor counter-rotation & plasma light
      aiCore.outerRotor.rotation.y = t * 0.45 * mf;
      aiCore.outerRotor.rotation.z = Math.sin(t * 0.35) * 0.14 * mf;
      aiCore.innerRotor.rotation.y = -t * 0.72 * mf;
      aiCore.innerRotor.rotation.x = Math.cos(t * 0.4) * 0.18 * mf;
      aiCore.plasmaCore.rotation.y = t * 0.9 * mf;
      aiCore.coreLight.intensity = 24 + Math.sin(t * 3.0) * 5;

      // Scene 3 Kinematics: Shutter Opening -> Laser Scan -> Holographic Prompt Reveal (40s-60s)
      const openProgress = THREE.MathUtils.smoothstep(t, 41.5, 45.5);
      photoRig.shutterTop.position.y = 0.78 + openProgress * 1.15;
      photoRig.shutterBottom.position.y = -0.78 - openProgress * 1.15;
      photoRig.shutterTop.visible = openProgress < 0.98;
      photoRig.shutterBottom.visible = openProgress < 0.98;

      const scanActive = t >= 45.2 && t <= 53.5;
      photoRig.laserBeam.visible = scanActive;
      if (scanActive) {
        const sweepP = (t - 45.2) / 8.3;
        photoRig.laserBeam.position.y = Math.sin(sweepP * Math.PI * 3) * 1.38;
      }

      const holoFade = THREE.MathUtils.smoothstep(t, 49.5, 53.5);
      photoRig.holoMaterial.opacity = holoFade * 0.92;
      photoRig.holoPlate.position.z = 0.35 + holoFade * 1.45;
      photoRig.holoPlate.position.y = 2.75 + Math.sin(t * 1.1) * 0.04 * holoFade;
      photoRig.promptBars.forEach((bar, idx) => {
        const m = bar.material as THREE.MeshPhysicalMaterial;
        m.opacity = holoFade * 0.9;
        bar.scale.x = 0.25 + 0.75 * THREE.MathUtils.smoothstep(t, 50.5 + idx * 0.4, 53.5 + idx * 0.4);
      });

      // Scene 4 Kinematics: Workstation console dials & subtle display float
      studioHall.consoleDials.forEach((dial, i) => {
        dial.rotation.y = t * (0.4 + i * 0.1) * mf;
      });

      // Scene 5 & 6 Kinematics: Sweeping Studio Key Light across 3D Metallic "PIXELMIND AI" Monument
      const lightSweep = t >= 80 ? Math.sin((t - 80) * 0.35) * 6.5 : 0;
      logoMonument.heroLight.position.x = lightSweep;

      // Smooth Architectural Camera Choreography Across the 120s Journey
      let targetFov = 50;

      if (t < 20) {
        // Scene 1: Flight down the monumental futuristic skyscraper avenue under skybridges
        const p = t / 20;
        _camTarget.set(
          Math.sin(p * Math.PI) * 2.4,
          10.2 - p * 6.2,
          52 - p * 54
        );
        _lookTarget.set(Math.sin(p * 1.4) * 1.2, 4.2 - p * 1.0, 12 - p * 30);
        targetFov = 56 - p * 6;
      } else if (t < 40) {
        // Scene 2: Low sweeping cinematic orbit around the AI Core Reactor (z = -18)
        const p = (t - 20) / 20;
        const orbitAngle = THREE.MathUtils.lerp(-0.45, Math.PI * 0.65, p);
        const radius = 8.4 - Math.sin(p * Math.PI) * 1.4;
        _camTarget.set(
          Math.sin(orbitAngle) * radius,
          2.2 + Math.sin(p * Math.PI) * 2.1,
          -18 + Math.cos(orbitAngle) * radius
        );
        _lookTarget.set(0, 3.25, -18);
        targetFov = 46;
      } else if (t < 60) {
        // Scene 3: Smooth dolly arc past the 3D Photograph Frame transformation (z = -46)
        const p = (t - 40) / 20;
        _camTarget.set(
          THREE.MathUtils.lerp(-2.6, 2.2, p),
          2.6 + Math.sin(p * Math.PI) * 0.7,
          THREE.MathUtils.lerp(-35.5, -39.2, p)
        );
        _lookTarget.set(0, 2.75, -45.4);
        targetFov = 42;
      } else if (t < 80) {
        // Scene 4: Panoramic sweep through the Creative Studio Pavilion workstations (z = -74)
        const p = (t - 60) / 20;
        _camTarget.set(
          THREE.MathUtils.lerp(-4.8, 4.6, p),
          3.4 - Math.sin(p * Math.PI) * 0.6,
          THREE.MathUtils.lerp(-64.5, -67.5, p)
        );
        _lookTarget.set(0, 2.65, -75.2);
        targetFov = 48;
      } else if (t < 100) {
        // Scene 5: Low-angle dramatic reveal ascending toward sculpted 3D PIXELMIND AI monument (z = -102)
        const p = (t - 80) / 20;
        _camTarget.set(
          THREE.MathUtils.lerp(-4.2, 0.8, p),
          THREE.MathUtils.lerp(1.55, 2.85, p),
          THREE.MathUtils.lerp(-89.5, -92.6, p)
        );
        _lookTarget.set(0, 2.1, -102);
        targetFov = 44;
      } else {
        // Scene 6: Majestic wide steady pull-back framing the full monument + cityscape
        const p = (t - 100) / 20;
        _camTarget.set(
          THREE.MathUtils.lerp(0.8, 0, p),
          THREE.MathUtils.lerp(2.85, 3.6, p),
          THREE.MathUtils.lerp(-92.6, -87.5, p)
        );
        _lookTarget.set(0, 2.35, -102);
        targetFov = THREE.MathUtils.lerp(44, 50, p);
      }

      const damp = isSoftwareGl ? 6.5 : 2.6;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTarget.x, damp, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTarget.y, damp, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTarget.z, damp, delta);

      _currentLook.x = THREE.MathUtils.damp(_currentLook.x, _lookTarget.x, damp, delta);
      _currentLook.y = THREE.MathUtils.damp(_currentLook.y, _lookTarget.y, damp, delta);
      _currentLook.z = THREE.MathUtils.damp(_currentLook.z, _lookTarget.z, damp, delta);
      camera.lookAt(_currentLook);

      const aspectRatio = (container?.clientWidth || window.innerWidth) / Math.max(1, container?.clientHeight || window.innerHeight);
      const portraitBoost = aspectRatio < 1 ? Math.min(20, (1 - aspectRatio) * 28) : 0;
      const finalTargetFov = targetFov + portraitBoost;

      if (Math.abs(camera.fov - finalTargetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, finalTargetFov, 2.2, delta);
        camera.updateProjectionMatrix();
      }

      renderFrame();

      if (t >= TOTAL_DURATION_SEC) {
        setElapsedSec(TOTAL_DURATION_SEC);
        finishIntro();
        return;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      renderFrame();
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      window.removeEventListener('keydown', blockBypassKeys, true);
      window.removeEventListener('pointerdown', unlockAudioOnPointer);
      audioCtx?.close().catch(() => {});
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      if (composer) composer.dispose();
      if (world.reflector) world.reflector.dispose();
      reg.disposeAll();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const activeScene =
    SCENES.find((s) => elapsedSec >= s.startSec && elapsedSec < s.endSec) ??
    SCENES[SCENES.length - 1];

  const progressPct = Math.min((elapsedSec / TOTAL_DURATION_SEC) * 100, 100);
  const formatTime = (sec: number) => {
    const s = Math.floor(sec);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  };

  return (
    <div
      className={`fixed inset-0 z-50 overflow-hidden bg-[#040814] text-slate-100 select-none transition-opacity duration-700 ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Dedicated Unobstructed 3D WebGL Viewport */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {webglFallback && (
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, #02040a 0%, #0a1936 55%, #040814 100%)',
          }}
        />
      )}

      {/* Subtle Bottom Vignette Gradient for Clean Film Typography (No Boxed Cards) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#02040a]/90 via-[#02040a]/45 to-transparent"
      />

      {/* Minimal Cinema Overlay — Zero Skip Buttons, Zero Box Cards, Unobstructed 3D Center */}
      <div className="relative z-10 flex flex-col justify-between h-full w-full px-6 py-5 sm:px-12 sm:py-8 pointer-events-none">
        {/* Top Corner Minimal Telemetry */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-display text-sm sm:text-base font-bold tracking-[0.22em] text-white/90">
              PIXELMIND AI
            </p>
            <p className="text-[11px] font-mono tracking-[0.26em] text-cyan-300/80 mt-0.5">
              {activeScene.chapter}
            </p>
          </div>

          <div className="font-mono text-xs sm:text-sm text-cyan-100/85 tabular-nums tracking-wider">
            {formatTime(elapsedSec)} / 02:00
          </div>
        </div>

        {/* Scene 6 Final Cinema Reveal Lockup (Only appears during 100-120s above lower-third) */}
        {activeScene.id === 5 ? (
          <div className="mt-auto mb-8 text-center max-w-4xl mx-auto">
            <h1 className="font-display text-4xl sm:text-6xl font-extrabold tracking-[0.14em] text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.85)]">
              PIXELMIND AI
            </h1>
            <p className="mt-2 font-display text-sm sm:text-xl font-semibold tracking-[0.3em] text-cyan-300 drop-shadow">
              IMAGINE. CREATE. TRANSFORM.
            </p>
            <p className="mt-3 text-xs sm:text-base tracking-[0.18em] text-slate-200/90 uppercase">
              WELCOME TO THE FUTURE OF AI CREATIVITY.
            </p>
          </div>
        ) : (
          /* Sleek Lower-Third Cinema Subtitle (Zero Box Cards) */
          <div className="mt-auto mb-6 max-w-2xl">
            <h2 className="font-display text-xl sm:text-3xl font-bold tracking-wide text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)]">
              {activeScene.title}
            </h2>
            <p className="mt-1.5 text-xs sm:text-base text-slate-200/85 tracking-wide drop-shadow">
              {activeScene.subtitle}
            </p>
          </div>
        )}

        {/* Slim Read-Only Cinema Timeline Bar */}
        <div className="w-full max-w-6xl mx-auto">
          <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono tracking-wider text-slate-400 mb-2">
            {SCENES.map((sc) => {
              const active = sc.id === activeScene.id;
              return (
                <span
                  key={sc.id}
                  className={`truncate px-1 transition-colors ${
                    active ? 'text-cyan-300 font-semibold' : 'text-slate-500'
                  }`}
                >
                  {sc.chapter}
                </span>
              );
            })}
          </div>
          <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-400 transition-[width] duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
