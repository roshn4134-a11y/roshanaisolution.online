import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ThemeMode,
  computeAdaptiveParticleCount,
  computeCameraFlight,
  computeLenisWarpFactor,
  computePolyhedronPulse,
} from './logic';

gsap.registerPlugin(ScrollTrigger);

export interface FounderSceneHandle {
  setTheme: (theme: ThemeMode) => void;
  setActive: (active: boolean) => void;
  setReducedMotion: (reduced: boolean) => void;
  focusCapabilityDepth: (index: number) => void;
  setScrollVelocity: (velocity: number) => void;
  pulsePolyCore: () => void;
  triggerShockwave: (clientX?: number, clientY?: number) => void;
  refreshScroll: () => void;
  destroy: () => void;
}

interface SceneOptions {
  mountEl: HTMLElement;
  founderSection: HTMLElement;
  initialTheme: ThemeMode;
  reducedMotion: boolean;
  onWebGLUnavailable: () => void;
  onCanvasPulse?: () => void;
  onPolyInteract?: (index: number) => void;
}

interface PolySpeciesRig {
  group: THREE.Group;
  core: THREE.Object3D;
  shell: THREE.LineSegments;
  ring: THREE.Mesh;
  coreMat: THREE.MeshPhysicalMaterial;
  shellMat: THREE.LineBasicMaterial;
  geometries: THREE.BufferGeometry[];
}

const _mouseNdc = new THREE.Vector2(0, 0);
const _raycaster = new THREE.Raycaster();
const _pulsePlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const _hitPoint = new THREE.Vector3();
const _dummyObj = new THREE.Object3D();
const _tmpColor = new THREE.Color();

function detectSoftwareWebGL(): { supported: boolean; isSoftwareGl: boolean } {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) {
      return { supported: false, isSoftwareGl: true };
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: true };
  }
}

function createCapabilityPolyhedron(
  speciesIndex: number,
  initialTheme: ThemeMode,
  gyroMat: THREE.MeshStandardMaterial,
  scale = 1
): PolySpeciesRig {
  const group = new THREE.Group();
  group.scale.setScalar(scale);

  const geometries: THREE.BufferGeometry[] = [];
  const register = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const isLight = initialTheme === 'light';
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: isLight ? 0x3b82f6 : 0x0b162c,
    emissive: isLight ? 0x3b82f6 : 0x06b6d4,
    emissiveIntensity: isLight ? 0.18 : 0.68,
    metalness: 0.72,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    iridescence: 0.9,
    iridescenceIOR: 1.45,
    flatShading: true,
    transparent: true,
    opacity: isLight ? 0.35 : 0.92,
  });

  const shellMat = new THREE.LineBasicMaterial({
    color: isLight ? 0x3b82f6 : 0x22d3ee,
    transparent: true,
    opacity: isLight ? 0.35 : 0.78,
  });

  const coreGroup = new THREE.Group();
  let primaryGeo: THREE.BufferGeometry;

  switch (speciesIndex % 10) {
    case 0: {
      // 01: Icosahedron + nested Octahedron heart
      primaryGeo = register(new THREE.IcosahedronGeometry(1.16, 0));
      coreGroup.add(new THREE.Mesh(primaryGeo, coreMat));
      const innerGeo = register(new THREE.OctahedronGeometry(0.66, 0));
      coreGroup.add(new THREE.Mesh(innerGeo, gyroMat));
      break;
    }
    case 1: {
      // 02: Stella Octangula (dual interlocked inverted tetrahedra)
      primaryGeo = register(new THREE.TetrahedronGeometry(1.24, 0));
      const meshA = new THREE.Mesh(primaryGeo, coreMat);
      const meshB = new THREE.Mesh(primaryGeo, coreMat);
      meshB.rotation.set(Math.PI, Math.PI * 0.5, 0);
      coreGroup.add(meshA, meshB);
      break;
    }
    case 2: {
      // 03: Dodecahedron + glowing crystalline center
      primaryGeo = register(new THREE.DodecahedronGeometry(1.1, 0));
      coreGroup.add(new THREE.Mesh(primaryGeo, coreMat));
      const crystalGeo = register(new THREE.IcosahedronGeometry(0.58, 0));
      coreGroup.add(new THREE.Mesh(crystalGeo, gyroMat));
      break;
    }
    case 3: {
      // 04: Compound Cubic Architecture (dual 45-degree rotated cubes)
      primaryGeo = register(new THREE.BoxGeometry(1.36, 1.36, 1.36));
      const boxA = new THREE.Mesh(primaryGeo, coreMat);
      const boxB = new THREE.Mesh(primaryGeo, coreMat);
      boxB.rotation.set(Math.PI * 0.25, Math.PI * 0.25, Math.PI * 0.16);
      coreGroup.add(boxA, boxB);
      break;
    }
    case 4: {
      // 05: Hexagonal Extraction Spire
      primaryGeo = register(new THREE.CylinderGeometry(0.92, 0.92, 1.9, 6, 1));
      const spire = new THREE.Mesh(primaryGeo, coreMat);
      const capGeo = register(new THREE.ConeGeometry(0.75, 0.6, 6));
      const topCap = new THREE.Mesh(capGeo, gyroMat);
      topCap.position.y = 1.2;
      const botCap = new THREE.Mesh(capGeo, gyroMat);
      botCap.position.y = -1.2;
      botCap.rotation.z = Math.PI;
      coreGroup.add(spire, topCap, botCap);
      break;
    }
    case 5: {
      // 06: Faceted Torus-Knot Sculptural Manifold
      primaryGeo = register(new THREE.TorusKnotGeometry(0.72, 0.22, 34, 6, 2, 3));
      coreGroup.add(new THREE.Mesh(primaryGeo, coreMat));
      break;
    }
    case 6: {
      // 07: Dual Synchronized Bipyramid API Bridge
      primaryGeo = register(new THREE.ConeGeometry(0.88, 1.18, 4));
      const topPyr = new THREE.Mesh(primaryGeo, coreMat);
      topPyr.position.y = 0.65;
      const botPyr = new THREE.Mesh(primaryGeo, coreMat);
      botPyr.position.y = -0.65;
      botPyr.rotation.z = Math.PI;
      const bridgeGeo = register(new THREE.BoxGeometry(0.42, 0.42, 0.42));
      const bridge = new THREE.Mesh(bridgeGeo, gyroMat);
      coreGroup.add(topPyr, botPyr, bridge);
      break;
    }
    case 7: {
      // 08: Geodesic Signal Beacon (Subdivided Octahedron + Radar Crown)
      primaryGeo = register(new THREE.OctahedronGeometry(1.12, 1));
      coreGroup.add(new THREE.Mesh(primaryGeo, coreMat));
      const crownGeo = register(new THREE.TorusGeometry(0.92, 0.055, 8, 28));
      const crown = new THREE.Mesh(crownGeo, gyroMat);
      crown.rotation.x = Math.PI * 0.5;
      coreGroup.add(crown);
      break;
    }
    case 8: {
      // 09: Pentagonal Field Knot
      primaryGeo = register(new THREE.TorusKnotGeometry(0.68, 0.19, 36, 5, 3, 5));
      coreGroup.add(new THREE.Mesh(primaryGeo, coreMat));
      break;
    }
    case 9:
    default: {
      // 10: Tri-Beam Optical Diamond Prism
      primaryGeo = register(new THREE.CylinderGeometry(0.06, 1.08, 1.32, 3));
      const upperPrism = new THREE.Mesh(primaryGeo, coreMat);
      upperPrism.position.y = 0.42;
      const lowerGeo = register(new THREE.CylinderGeometry(1.08, 0.06, 0.92, 3));
      const lowerPrism = new THREE.Mesh(lowerGeo, coreMat);
      lowerPrism.position.y = -0.68;
      coreGroup.add(upperPrism, lowerPrism);
      break;
    }
  }

  const edgeGeo = register(new THREE.EdgesGeometry(primaryGeo, 14));
  const shell = new THREE.LineSegments(edgeGeo, shellMat);
  shell.scale.setScalar(1.18);

  const ringGeo = register(new THREE.TorusGeometry(1.66, 0.036, 10, 48));
  const ring = new THREE.Mesh(ringGeo, gyroMat);
  ring.rotation.set(Math.PI * 0.36, 0.25, 0);

  group.add(coreGroup, shell, ring);

  return {
    group,
    core: coreGroup,
    shell,
    ring,
    coreMat,
    shellMat,
    geometries,
  };
}

export function initFounderScene(options: SceneOptions): FounderSceneHandle {
  const {
    mountEl,
    founderSection,
    initialTheme,
    reducedMotion: initialReduced,
    onWebGLUnavailable,
    onCanvasPulse,
    onPolyInteract,
  } = options;

  let active = true;
  let reducedMotion = initialReduced;
  let targetThemeMix = initialTheme === 'light' ? 1 : 0;
  let currentThemeMix = targetThemeMix;

  const probe = detectSoftwareWebGL();
  if (!probe.supported) {
    onWebGLUnavailable();
    return {
      setTheme: () => {},
      setActive: () => {},
      setReducedMotion: () => {},
      focusCapabilityDepth: () => {},
      setScrollVelocity: () => {},
      pulsePolyCore: () => {},
      triggerShockwave: () => {},
      refreshScroll: () => {},
      destroy: () => {},
    };
  }

  const isSoftwareGl = probe.isSoftwareGl;
  const isMobileViewport = window.innerWidth < 768;
  const initialParticleCount = isMobileViewport ? 1800 : 7200;
  const minParticleCount = isMobileViewport ? 500 : 1100;
  let activeParticleCount = initialParticleCount;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch {
    onWebGLUnavailable();
    return {
      setTheme: () => {},
      setActive: () => {},
      setReducedMotion: () => {},
      focusCapabilityDepth: () => {},
      setScrollVelocity: () => {},
      pulsePolyCore: () => {},
      triggerShockwave: () => {},
      refreshScroll: () => {},
      destroy: () => {},
    };
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = initialTheme === 'light' ? 1.06 : 1.14;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  mountEl.replaceChildren();
  mountEl.appendChild(renderer.domElement);

  const darkBgColor = new THREE.Color('#04070F');
  const lightBgColor = new THREE.Color('#F8FAFC');
  const activeBgColor = darkBgColor.clone().lerp(lightBgColor, currentThemeMix);

  const scene = new THREE.Scene();
  scene.background = activeBgColor;
  const fog = new THREE.FogExp2(activeBgColor.getHex(), initialTheme === 'light' ? 0.0052 : 0.0085);
  scene.fog = fog;

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTexture = pmremGenerator.fromScene(roomEnv, 0.04).texture;
  scene.environment = envTexture;
  roomEnv.dispose();
  pmremGenerator.dispose();

  const camera = new THREE.PerspectiveCamera(
    58,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.1,
    240
  );
  camera.position.set(0, 0, 30);

  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  if (!isSoftwareGl) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      initialTheme === 'light' ? 0.06 : 0.54,
      0.55,
      0.74
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  }

  // --------------------------------------------------------------------------
  // STUDIO LIGHTING RIG (Hemisphere + Warm Key + 3 Moving Chromatic PointLights)
  // --------------------------------------------------------------------------
  const hemiLight = new THREE.HemisphereLight(0x67e8f9, 0x1e1b4b, 0.92);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.55);
  keyLight.position.set(14, 18, 22);
  scene.add(keyLight);

  const cyanPoint = new THREE.PointLight(0x06b6d4, 46, 68, 1.55);
  cyanPoint.position.set(8, 5, 18);
  scene.add(cyanPoint);

  const indigoPoint = new THREE.PointLight(0x6366f1, 42, 68, 1.55);
  indigoPoint.position.set(-10, -4, 14);
  scene.add(indigoPoint);

  const rimPoint = new THREE.PointLight(0x38bdf8, 36, 75, 1.55);
  rimPoint.position.set(0, 9, 10);
  scene.add(rimPoint);

  const sharedUniforms = {
    uTime: { value: 0 },
    uScroll: { value: 0 },
    uWarpBoost: { value: 0 },
    uPixelRatio: { value: renderer.getPixelRatio() },
    uThemeMix: { value: currentThemeMix },
    uPulseOrigin: { value: new THREE.Vector3(0, 0, 6) },
    uPulseTime: { value: 999 },
    uMouse: { value: new THREE.Vector2(0, 0) },
    uActiveCap: { value: 0 },
    uCapEnergy: { value: 0 },
    uDarkCyan: { value: new THREE.Color('#06B6D4') },
    uDarkIndigo: { value: new THREE.Color('#6366F1') },
    uLightCyan: { value: new THREE.Color('#3B82F6') },
    uLightCobalt: { value: new THREE.Color('#3B82F6') },
  };

  // --------------------------------------------------------------------------
  // LAYER 0: Volumetric GLSL Aurora Nebula Horizon (Rich in Dark, Clean #F8FAFC in Light)
  // --------------------------------------------------------------------------
  const auroraGeo = new THREE.PlaneGeometry(250, 150, 1, 1);
  const auroraMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uScroll;
      uniform float uThemeMix;
      uniform float uCapEnergy;
      uniform float uWarpBoost;
      uniform vec2 uMouse;
      uniform vec3 uDarkCyan;
      uniform vec3 uDarkIndigo;
      uniform vec3 uLightCyan;
      uniform vec3 uLightCobalt;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * vec2(1.78, 1.0);
        p += uMouse * 0.08;

        float t = uTime * 0.34 + uScroll * 2.8;
        float w1 = sin(p.x * 3.2 + t + cos(p.y * 2.5 - t * 0.72));
        float w2 = cos(p.y * 4.3 - t * 0.92 + sin(p.x * 2.9 + t));
        float band = smoothstep(-0.35, 0.85, w1 * 0.55 + w2 * 0.45);

        float radial = smoothstep(0.98, 0.04, length(p * vec2(0.84, 1.12)));
        float coreRing = exp(-pow((length(p) - (0.30 + 0.05 * sin(uTime * 0.9))) * 4.5, 2.0));

        vec3 darkCol = mix(uDarkIndigo * 0.58, uDarkCyan, band);
        vec3 lightCol = mix(uLightCobalt, uLightCyan, band);
        vec3 col = mix(darkCol, lightCol, uThemeMix);

        float boost = 1.0 + uCapEnergy * 0.65 + uWarpBoost * 0.35;
        float alpha = radial * (0.20 + band * 0.16 + coreRing * 0.22) * boost * mix(1.0, 0.0, uThemeMix);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.65));
      }
    `,
  });
  const auroraBackdrop = new THREE.Mesh(auroraGeo, auroraMat);
  auroraBackdrop.position.set(0, 0, -90);
  scene.add(auroraBackdrop);

  // --------------------------------------------------------------------------
  // HERO FOCAL POLYHEDRAL CHAMBER (Swaps cleanly among all 10 distinct species!)
  // --------------------------------------------------------------------------
  const gyroMat = new THREE.MeshStandardMaterial({
    color: initialTheme === 'light' ? 0x3b82f6 : 0xcbd5e1,
    emissive: initialTheme === 'light' ? 0x3b82f6 : 0x6366f1,
    emissiveIntensity: initialTheme === 'light' ? 0.18 : 0.62,
    metalness: 0.86,
    roughness: 0.18,
    transparent: true,
    opacity: initialTheme === 'light' ? 0.35 : 0.95,
  });

  const polyCoreGroup = new THREE.Group();
  polyCoreGroup.position.set(isMobileViewport ? 0 : 0.4, isMobileViewport ? 3.2 : 0.6, 12.2);
  scene.add(polyCoreGroup);

  const heroSpeciesRigs: PolySpeciesRig[] = [];
  for (let i = 0; i < 10; i += 1) {
    const rig = createCapabilityPolyhedron(i, initialTheme, gyroMat, 1.65);
    rig.group.visible = i === 0;
    polyCoreGroup.add(rig.group);
    heroSpeciesRigs.push(rig);
  }

  const outerGyroRings: THREE.Mesh[] = [];
  const heroRingConfigs: Array<[number, number, number, number]> = [
    [3.35, 0.042, 0.55, 0.2],
    [3.92, 0.035, -0.78, 0.9],
    [4.45, 0.03, 1.15, -0.45],
  ];
  heroRingConfigs.forEach(([radius, tube, rx, ry]) => {
    const rGeo = new THREE.TorusGeometry(radius, tube, 12, 72);
    const rMesh = new THREE.Mesh(rGeo, gyroMat);
    rMesh.rotation.set(rx, ry, 0);
    polyCoreGroup.add(rMesh);
    outerGyroRings.push(rMesh);
  });

  const coreHaloGeo = new THREE.PlaneGeometry(14, 14);
  const coreHaloMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uThemeMix;
      uniform float uCapEnergy;
      uniform vec3 uDarkCyan;
      uniform vec3 uDarkIndigo;
      uniform vec3 uLightCyan;
      uniform vec3 uLightCobalt;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float glow = exp(-d * 3.5) * (0.36 + 0.1 * sin(uTime * 2.1) + uCapEnergy * 0.36);
        vec3 darkCol = mix(uDarkIndigo, uDarkCyan, smoothstep(0.9, 0.0, d));
        vec3 lightCol = mix(uLightCobalt, uLightCyan, smoothstep(0.9, 0.0, d));
        vec3 col = mix(darkCol, lightCol, uThemeMix);
        float alpha = glow * mix(0.72, 0.05, uThemeMix);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.72));
      }
    `,
  });
  const coreHaloMesh = new THREE.Mesh(coreHaloGeo, coreHaloMat);
  coreHaloMesh.position.z = -1.2;
  polyCoreGroup.add(coreHaloMesh);

  // --------------------------------------------------------------------------
  // LAYER 1: Active Theory–inspired GLSL Harmonic Energy Field / Ribbon Mesh
  // --------------------------------------------------------------------------
  const ribbonGeo = new THREE.PlaneGeometry(66, 180, isSoftwareGl ? 38 : 76, isSoftwareGl ? 50 : 100);
  ribbonGeo.rotateX(-Math.PI * 0.5);

  const ribbonMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    transparent: true,
    depthWrite: false,
    wireframe: true,
    blending: THREE.NormalBlending,
    vertexShader: `
      uniform float uTime;
      uniform float uScroll;
      uniform vec2 uMouse;
      uniform vec3 uPulseOrigin;
      uniform float uPulseTime;
      uniform float uCapEnergy;
      uniform float uWarpBoost;
      varying float vWave;
      varying float vDist;
      varying float vPulse;
      varying float vCenterFade;

      void main() {
        vec3 pos = position;
        float zShift = pos.z - 44.0;
        pos.z = zShift;

        float phaseA = sin(pos.x * 0.25 + uTime * 0.88 + zShift * 0.085);
        float phaseB = cos(zShift * 0.115 - uTime * 0.68 + pos.x * 0.16);
        float swell = (phaseA * 1.65 + phaseB * 1.35) * (1.0 + uCapEnergy * 0.58 + uWarpBoost * 0.36);

        float corridor = smoothstep(1.8, 18.0, abs(pos.x));
        pos.y = -7.0 + swell * (0.45 + corridor * 1.0) + uMouse.y * 1.1;
        vCenterFade = smoothstep(2.0, 14.0, abs(pos.x));

        float dPulse = distance(pos.xz, uPulseOrigin.xz);
        float waveRadius = uPulseTime * 36.0;
        float ring = exp(-pow((dPulse - waveRadius) * 0.2, 2.0)) * exp(-uPulseTime * 1.5);
        vPulse = clamp(ring, 0.0, 1.0);
        pos.y += vPulse * 2.8;

        vWave = clamp((swell + 2.8) * 0.2, 0.0, 1.0);
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vDist = -mvPos.z;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uThemeMix;
      uniform vec3 uDarkCyan;
      uniform vec3 uDarkIndigo;
      uniform vec3 uLightCyan;
      uniform vec3 uLightCobalt;
      varying float vWave;
      varying float vDist;
      varying float vPulse;
      varying float vCenterFade;

      void main() {
        float depthFade = smoothstep(125.0, 12.0, vDist) * smoothstep(2.5, 11.0, vDist);
        vec3 darkCol = mix(uDarkIndigo, uDarkCyan, vWave);
        vec3 lightCol = mix(uLightCobalt, uLightCyan, vWave);
        vec3 col = mix(darkCol, lightCol, uThemeMix);
        col = mix(col, mix(uDarkCyan, uLightCobalt, uThemeMix), vPulse * 0.92);

        float baseAlpha = mix(0.26, 0.10 * (0.25 + 0.75 * vCenterFade), uThemeMix);
        float pulseAlpha = mix(0.56, 0.0, uThemeMix);
        float alpha = depthFade * (baseAlpha + vPulse * pulseAlpha);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
      }
    `,
  });

  const lowerField = new THREE.Mesh(ribbonGeo, ribbonMat);
  scene.add(lowerField);

  const upperField = new THREE.Mesh(ribbonGeo, ribbonMat);
  upperField.rotation.z = Math.PI;
  upperField.position.y = 1.8;
  scene.add(upperField);

  // --------------------------------------------------------------------------
  // LAYER 2: Dual Helix Filaments + 10 Octagonal Gates + 10 DISTINCT POLYHEDRA
  // --------------------------------------------------------------------------
  const portalGroup = new THREE.Group();
  scene.add(portalGroup);

  const helixMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float aStrandPos;
      varying float vStrandPos;
      void main() {
        vStrandPos = aStrandPos;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uThemeMix;
      uniform float uCapEnergy;
      uniform vec3 uDarkCyan;
      uniform vec3 uDarkIndigo;
      uniform vec3 uLightCyan;
      uniform vec3 uLightCobalt;
      varying float vStrandPos;

      void main() {
        float pulse = 0.5 + 0.5 * sin(vStrandPos * 26.0 - uTime * 3.8);
        vec3 darkCol = mix(uDarkIndigo, uDarkCyan, pulse);
        vec3 lightCol = mix(uLightCobalt, uLightCyan, pulse);
        vec3 col = mix(darkCol, lightCol, uThemeMix);
        float darkAlpha = 0.24 + pow(pulse, 3.0) * 0.45 + uCapEnergy * 0.22;
        float alpha = mix(darkAlpha, 0.22, uThemeMix);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.9));
      }
    `,
  });

  const helixLines: THREE.Line[] = [];
  const strandSteps = 160;
  for (let s = 0; s < 2; s += 1) {
    const hPositions = new Float32Array(strandSteps * 3);
    const hProgress = new Float32Array(strandSteps);
    const phaseOffset = s * Math.PI;
    for (let i = 0; i < strandSteps; i += 1) {
      const t = i / (strandSteps - 1);
      const angle = t * Math.PI * 7.5 + phaseOffset;
      const rad = 11.4 + Math.sin(t * Math.PI * 3) * 1.4;
      hPositions[i * 3] = Math.cos(angle) * rad;
      hPositions[i * 3 + 1] = Math.sin(angle) * rad * 0.68;
      hPositions[i * 3 + 2] = 24 - t * 144;
      hProgress[i] = t;
    }
    const hGeo = new THREE.BufferGeometry();
    hGeo.setAttribute('position', new THREE.BufferAttribute(hPositions, 3));
    hGeo.setAttribute('aStrandPos', new THREE.BufferAttribute(hProgress, 1));
    const hLine = new THREE.Line(hGeo, helixMat);
    portalGroup.add(hLine);
    helixLines.push(hLine);
  }

  const portalRings: THREE.LineLoop[] = [];
  const portalMats: THREE.LineBasicMaterial[] = [];
  const tunnelPolyBeacons: PolySpeciesRig[] = [];

  const monolithMatDark = new THREE.Color('#6366F1');
  const monolithMatLight = new THREE.Color('#3B82F6');
  const ringDarkColor = new THREE.Color('#06B6D4');
  const ringLightColor = new THREE.Color('#3B82F6');

  const portalCount = 10;
  for (let i = 0; i < portalCount; i += 1) {
    const zPos = 10 - i * 12.2;
    const radiusX = 11.4 + (i % 3) * 1.5;
    const radiusY = 7.4 + (i % 2) * 1.0;
    const pts: THREE.Vector3[] = [];
    const sides = 8;
    for (let s = 0; s < sides; s += 1) {
      const a = (s / sides) * Math.PI * 2 + Math.PI / 8;
      pts.push(new THREE.Vector3(Math.cos(a) * radiusX, Math.sin(a) * radiusY, 0));
    }
    const loopGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: initialTheme === 'light' ? 0x3b82f6 : 0x06b6d4,
      transparent: true,
      opacity: initialTheme === 'light' ? 0.35 : 0.28,
    });
    const loop = new THREE.LineLoop(loopGeo, mat);
    loop.position.set(0, 0, zPos);
    loop.rotation.z = i * 0.12;
    portalGroup.add(loop);
    portalRings.push(loop);
    portalMats.push(mat);

    const rig = createCapabilityPolyhedron(i, initialTheme, gyroMat, 0.88 + (i % 3) * 0.14);
    const side = i % 2 === 0 ? -1 : 1;
    rig.group.position.set(side * (12.8 + (i % 3) * 1.35), i % 2 === 0 ? 2.8 : -2.6, zPos - 4);
    rig.group.userData.capIndex = i;
    portalGroup.add(rig.group);
    tunnelPolyBeacons.push(rig);
  }

  // --------------------------------------------------------------------------
  // LAYER 3: Instanced Low-Poly Crystal Shards (64 faceted tetrahedra)
  // --------------------------------------------------------------------------
  const shardCount = isMobileViewport ? 32 : 64;
  const shardGeo = new THREE.TetrahedronGeometry(0.42, 0);
  const shardMat = new THREE.MeshStandardMaterial({
    color: initialTheme === 'light' ? 0x3b82f6 : 0xffffff,
    emissive: initialTheme === 'light' ? 0x3b82f6 : 0x06b6d4,
    emissiveIntensity: initialTheme === 'light' ? 0.15 : 0.45,
    metalness: 0.72,
    roughness: 0.22,
    flatShading: true,
    transparent: true,
    opacity: initialTheme === 'light' ? 0.35 : 1.0,
  });
  const shardInstanced = new THREE.InstancedMesh(shardGeo, shardMat, shardCount);
  shardInstanced.frustumCulled = false;

  const shardOrigins: Array<{ x: number; y: number; z: number; scale: number; phase: number; speed: number }> = [];
  for (let i = 0; i < shardCount; i += 1) {
    const angle = i * 2.3999632;
    const rad = 9.4 + ((i * 5381) % 100) / 100 * 11.5;
    const x = Math.cos(angle) * rad * 1.28;
    const y = Math.sin(angle) * rad * 0.76;
    const z = 18 - (i / shardCount) * 136;
    const scale = 0.68 + ((i * 197) % 100) / 100 * 0.5;
    shardOrigins.push({
      x,
      y,
      z,
      scale,
      phase: i * 0.618,
      speed: 0.3 + (i % 5) * 0.12,
    });
    _dummyObj.position.set(x, y, z);
    _dummyObj.scale.setScalar(scale);
    _dummyObj.rotation.set(i * 0.4, i * 0.7, 0);
    _dummyObj.updateMatrix();
    shardInstanced.setMatrixAt(i, _dummyObj.matrix);

    _tmpColor.copy(i % 2 === 0 ? ringDarkColor : monolithMatDark);
    shardInstanced.setColorAt(i, _tmpColor);
  }
  shardInstanced.instanceMatrix.needsUpdate = true;
  if (shardInstanced.instanceColor) shardInstanced.instanceColor.needsUpdate = true;
  shardInstanced.computeBoundingSphere();
  scene.add(shardInstanced);

  // --------------------------------------------------------------------------
  // LAYER 4: Kinetic Scroll-Velocity Warp Streaks + Deep Particle Cloud
  // --------------------------------------------------------------------------
  const streakCount = isMobileViewport ? 70 : 180;
  const streakPos = new Float32Array(streakCount * 6);
  const streakBaseZ = new Float32Array(streakCount);
  const streakBaseX = new Float32Array(streakCount);
  const streakBaseY = new Float32Array(streakCount);
  for (let i = 0; i < streakCount; i += 1) {
    const angle = (i * 2.3999632) % (Math.PI * 2);
    const rad = 7.5 + (((i * 3797) % 100) / 100) * 14;
    const x = Math.cos(angle) * rad * 1.25;
    const y = Math.sin(angle) * rad * 0.78;
    const z = 26 - (i / streakCount) * 148;
    streakBaseX[i] = x;
    streakBaseY[i] = y;
    streakBaseZ[i] = z;
    const i6 = i * 6;
    streakPos[i6] = x;
    streakPos[i6 + 1] = y;
    streakPos[i6 + 2] = z;
    streakPos[i6 + 3] = x;
    streakPos[i6 + 4] = y;
    streakPos[i6 + 5] = z - 1.6;
  }
  const streakGeo = new THREE.BufferGeometry();
  const streakAttr = new THREE.BufferAttribute(streakPos, 3);
  streakGeo.setAttribute('position', streakAttr);
  const streakMat = new THREE.LineBasicMaterial({
    color: initialTheme === 'light' ? 0x3b82f6 : 0x22d3ee,
    transparent: true,
    opacity: initialTheme === 'light' ? 0.35 : 0.34,
  });
  const warpStreaks = new THREE.LineSegments(streakGeo, streakMat);
  scene.add(warpStreaks);

  const positions = new Float32Array(initialParticleCount * 3);
  const seeds = new Float32Array(initialParticleCount);
  const sizes = new Float32Array(initialParticleCount);

  for (let i = 0; i < initialParticleCount; i += 1) {
    const i3 = i * 3;
    const angle = (i * 2.3999632) % (Math.PI * 2);
    const radius = 3.8 + Math.pow(((i * 7919) % 1000) / 1000, 0.72) * 29;
    const zNorm = i / initialParticleCount;
    positions[i3] = Math.cos(angle) * radius * 1.32;
    positions[i3 + 1] = Math.sin(angle) * radius * 0.84;
    positions[i3 + 2] = 28 - zNorm * 156 + (((i * 3571) % 100) / 100 - 0.5) * 4.0;

    seeds[i] = ((i * 104729) % 1000) / 1000;
    sizes[i] = 1.6 + (((i * 4999) % 100) / 100) * 2.8;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  particleGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  particleGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  particleGeo.setDrawRange(0, activeParticleCount);

  const particleMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    vertexShader: `
      attribute float aSeed;
      attribute float aSize;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform vec3 uPulseOrigin;
      uniform float uPulseTime;
      uniform float uCapEnergy;
      varying float vSeed;
      varying float vDepthAlpha;
      varying float vPulse;

      void main() {
        vSeed = aSeed;
        vec3 pos = position;
        pos.x += sin(uTime * 0.45 + aSeed * 6.2831) * (0.3 + uCapEnergy * 0.35);
        pos.y += cos(uTime * 0.36 + aSeed * 6.2831) * (0.26 + uCapEnergy * 0.25);

        float distToPulse = distance(pos.xy, uPulseOrigin.xy);
        float waveRadius = uPulseTime * 36.0;
        float ring = exp(-pow((distToPulse - waveRadius) * 0.26, 2.0)) * exp(-uPulseTime * 1.6);
        vPulse = clamp(ring, 0.0, 1.0);
        pos.z += vPulse * 3.2;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float dist = max(1.0, -mvPosition.z);
        gl_PointSize = (aSize + vPulse * 3.6) * uPixelRatio * (58.0 / dist);
        vDepthAlpha = smoothstep(86.0, 7.0, dist) * smoothstep(0.6, 4.5, dist);
      }
    `,
    fragmentShader: `
      uniform float uThemeMix;
      uniform vec3 uDarkCyan;
      uniform vec3 uDarkIndigo;
      uniform vec3 uLightCyan;
      uniform vec3 uLightCobalt;
      varying float vSeed;
      varying float vDepthAlpha;
      varying float vPulse;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;

        float soft = smoothstep(0.5, 0.05, d);
        vec3 darkCol = mix(uDarkCyan, uDarkIndigo, smoothstep(0.18, 0.86, vSeed));
        vec3 lightCol = mix(uLightCyan, uLightCobalt, smoothstep(0.18, 0.86, vSeed));
        vec3 baseCol = mix(darkCol, lightCol, uThemeMix);
        vec3 pulseCol = mix(baseCol, mix(uDarkCyan, uLightCobalt, uThemeMix), vPulse * 0.9);

        float themeOpacity = mix(0.78, 0.22, uThemeMix);
        float alpha = soft * vDepthAlpha * (themeOpacity + vPulse * mix(0.52, 0.0, uThemeMix));
        gl_FragColor = vec4(pulseCol, clamp(alpha, 0.0, 0.95));
      }
    `,
  });

  const particleCloud = new THREE.Points(particleGeo, particleMat);
  scene.add(particleCloud);

  let targetTiltX = 0;
  let targetTiltY = 0;
  let currentTiltX = 0;
  let currentTiltY = 0;
  let currentCapIdx = 0;
  let capEnergy = 0;
  let capZoomBump = 0;
  let lastProgress = 0;
  let externalScrollVelocity = 0;
  let warpBoost = 0;
  let polyPulseElapsed = 99;

  const scrollProxy = { progress: 0 };
  let scrollTween: gsap.core.Tween | null = null;

  const setupScrollCamera = () => {
    if (scrollTween) {
      scrollTween.scrollTrigger?.kill();
      scrollTween.kill();
      scrollTween = null;
    }
    if (reducedMotion) {
      scrollProxy.progress = 0;
      return;
    }
    scrollTween = gsap.to(scrollProxy, {
      progress: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: founderSection,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.45,
        invalidateOnRefresh: true,
      },
    });
  };

  setupScrollCamera();

  const triggerShockwave = (clientX?: number, clientY?: number) => {
    if (reducedMotion || !active) return;
    const x = clientX ?? window.innerWidth * 0.5;
    const y = clientY ?? window.innerHeight * 0.5;
    _mouseNdc.set(
      (x / Math.max(1, window.innerWidth)) * 2 - 1,
      -(y / Math.max(1, window.innerHeight)) * 2 + 1
    );
    _pulsePlane.constant = -(camera.position.z - 16);
    _raycaster.setFromCamera(_mouseNdc, camera);
    if (_raycaster.ray.intersectPlane(_pulsePlane, _hitPoint)) {
      sharedUniforms.uPulseOrigin.value.copy(_hitPoint);
      sharedUniforms.uPulseTime.value = 0;
    }
  };

  const pulsePolyCore = () => {
    if (reducedMotion || !active) return;
    polyPulseElapsed = 0;
    capEnergy = Math.max(capEnergy, 0.92);
    triggerShockwave(window.innerWidth * 0.52, window.innerHeight * 0.48);
  };

  const onPointerMove = (e: PointerEvent) => {
    if (reducedMotion || !active) return;
    const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    targetTiltY = nx * 0.145;
    targetTiltX = ny * 0.095;
    sharedUniforms.uMouse.value.set(nx, ny);
  };

  const onPointerDown = (e: PointerEvent) => {
    if (reducedMotion || !active) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest('a, button, input, select, textarea, .cap-stage-wrap, .founder-portrait-frame, .pipeline-stage-btn')) {
      return;
    }
    _mouseNdc.set(
      (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1,
      -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1
    );
    _raycaster.setFromCamera(_mouseNdc, camera);
    const heroHits = _raycaster.intersectObject(polyCoreGroup, true);
    const beaconHits = _raycaster.intersectObjects(
      tunnelPolyBeacons.map((b) => b.group),
      true
    );

    triggerShockwave(e.clientX, e.clientY);

    if (beaconHits.length > 0) {
      let obj: THREE.Object3D | null = beaconHits[0].object;
      let hitCapIdx = currentCapIdx;
      while (obj) {
        if (typeof obj.userData.capIndex === 'number') {
          hitCapIdx = obj.userData.capIndex;
          break;
        }
        obj = obj.parent;
      }
      polyPulseElapsed = 0;
      capEnergy = 1.0;
      onPolyInteract?.(hitCapIdx);
    } else if (heroHits.length > 0) {
      polyPulseElapsed = 0;
      capEnergy = 1.0;
      onPolyInteract?.(currentCapIdx);
    } else {
      onCanvasPulse?.();
    }
  };

  const onResize = () => {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const pr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h);
    composer?.setSize(w, h);
    bloomPass?.resolution.set(w, h);
    sharedUniforms.uPixelRatio.value = pr;
    ScrollTrigger.refresh();
  };

  const onContextLost = (e: Event) => {
    e.preventDefault();
    stopLoop();
    onWebGLUnavailable();
  };

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('resize', onResize);
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  let frameId = 0;
  let lastFrameTs = performance.now();
  let lastWallTs = performance.now();
  let fpsSampleFrames = 0;
  let fpsSampleElapsed = 0;

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (!active) return;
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

  function renderOneFrame(dt: number, rawDt = dt) {
    const scrollDelta = Math.abs(scrollProxy.progress - lastProgress);
    lastProgress = scrollProxy.progress;

    if (!reducedMotion) {
      sharedUniforms.uTime.value += dt;
      if (sharedUniforms.uPulseTime.value < 6) {
        sharedUniforms.uPulseTime.value += dt;
      }
      if (polyPulseElapsed < 1.2) {
        polyPulseElapsed += dt;
      }
      capEnergy = Math.max(0, capEnergy - dt * 1.3);
      capZoomBump = Math.max(0, capZoomBump - dt * 2.5);
      externalScrollVelocity *= Math.exp(-5 * dt);

      const lenisBoost = computeLenisWarpFactor(externalScrollVelocity, 1.8);
      const instantWarp = Math.min(1.8, Math.max(lenisBoost, scrollDelta * 55) + capEnergy * 0.45);
      warpBoost += (instantWarp - warpBoost) * (1 - Math.exp(-8 * dt));
      sharedUniforms.uCapEnergy.value = capEnergy;
      sharedUniforms.uWarpBoost.value = warpBoost;

      const damp = 1 - Math.exp(-5.5 * dt);
      currentTiltX += (targetTiltX - currentTiltX) * damp;
      currentTiltY += (targetTiltY - currentTiltY) * damp;

      particleCloud.rotation.x = currentTiltX;
      particleCloud.rotation.y = currentTiltY + sharedUniforms.uTime.value * 0.016;
      portalGroup.rotation.x = currentTiltX * 0.72;
      portalGroup.rotation.y = currentTiltY * 0.9;
      helixLines.forEach((line, idx) => {
        line.rotation.z = sharedUniforms.uTime.value * (idx === 0 ? 0.048 : -0.048);
      });
    } else {
      particleCloud.rotation.set(0, 0, 0);
      portalGroup.rotation.set(0, 0, 0);
    }

    const t = sharedUniforms.uTime.value;
    sharedUniforms.uScroll.value = scrollProxy.progress;
    currentThemeMix += (targetThemeMix - currentThemeMix) * (1 - Math.exp(-16 * rawDt));
    if (Math.abs(targetThemeMix - currentThemeMix) < 0.004) {
      currentThemeMix = targetThemeMix;
    }
    sharedUniforms.uThemeMix.value = currentThemeMix;

    activeBgColor.copy(darkBgColor).lerp(lightBgColor, currentThemeMix);
    fog.color.copy(activeBgColor);
    fog.density = THREE.MathUtils.lerp(0.0085, 0.0052, currentThemeMix);
    renderer.toneMappingExposure = THREE.MathUtils.lerp(1.14, 1.06, currentThemeMix);
    if (bloomPass) {
      bloomPass.strength =
        THREE.MathUtils.lerp(0.54, 0.06, currentThemeMix) +
        warpBoost * THREE.MathUtils.lerp(0.12, 0.02, currentThemeMix);
    }

    const flight = computeCameraFlight(scrollProxy.progress);
    const nextFov = Math.max(36, flight.fov - capZoomBump * 2.5 - warpBoost * 1.8);
    if (Math.abs(camera.fov - nextFov) > 0.02) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
    camera.position.z = flight.z - capZoomBump * 2.1;
    camera.position.y = flight.y;
    camera.position.x = currentTiltY * 4.8;
    camera.lookAt(0, flight.y * 0.35, camera.position.z - 24);
    camera.rotation.z = reducedMotion ? 0 : flight.roll + currentTiltY * 0.16;

    // Hero & Corridor Polyhedron Core (morphs among all 10 distinct polyhedra!)
    const polyPulse = reducedMotion ? 0 : computePolyhedronPulse(polyPulseElapsed, 1.1);
    const heroMix = Math.max(0, 1 - scrollProxy.progress * 3.6);
    const coreScale = THREE.MathUtils.lerp(0.58, 0.84, heroMix) * (1 + polyPulse * 0.16 + capEnergy * 0.08);
    const orbitAngle = scrollProxy.progress * Math.PI * 2.2 + t * 0.14;
    const targetCoreX =
      (isMobileViewport ? 0 : 2.15) * heroMix +
      Math.cos(orbitAngle) * (1 - heroMix) * (isMobileViewport ? 6.2 : 17.2);
    const targetCoreY =
      (isMobileViewport ? 3.2 : -1.05) * heroMix +
      Math.sin(orbitAngle) * (1 - heroMix) * (isMobileViewport ? 6.5 : 9.4);
    const targetCoreZ = camera.position.z - 21.5 - (1 - heroMix) * 8.5;
    polyCoreGroup.position.set(
      targetCoreX + currentTiltY * 2.2,
      targetCoreY - currentTiltX * 1.6,
      targetCoreZ
    );
    polyCoreGroup.scale.setScalar(coreScale);

    gyroMat.color.setHex(0xcbd5e1).lerp(ringLightColor, currentThemeMix);
    gyroMat.emissive.copy(monolithMatDark).lerp(ringLightColor, currentThemeMix);
    gyroMat.emissiveIntensity = THREE.MathUtils.lerp(
      0.55 + polyPulse * 0.85,
      0.18 + polyPulse * 0.2,
      currentThemeMix
    );
    gyroMat.opacity = THREE.MathUtils.lerp(0.95, 0.35, currentThemeMix);

    heroSpeciesRigs.forEach((rig, idx) => {
      rig.group.visible = idx === currentCapIdx;
      if (!rig.group.visible) return;
      rig.core.rotation.set(t * 0.26 + currentTiltX * 2.4, t * 0.34 + currentTiltY * 2.4, 0);
      rig.shell.rotation.set(-t * 0.2, -t * 0.28, t * 0.14);
      rig.shell.scale.setScalar(1.18 + polyPulse * 0.22);
      rig.ring.rotation.z = t * 0.52;
      rig.coreMat.color.setHex(0x0b162c).lerp(ringLightColor, currentThemeMix);
      rig.coreMat.emissive.copy(ringDarkColor).lerp(ringLightColor, currentThemeMix);
      rig.coreMat.emissiveIntensity = THREE.MathUtils.lerp(
        0.58 + polyPulse * 0.95 + warpBoost * 0.25,
        0.18 + polyPulse * 0.25,
        currentThemeMix
      );
      rig.coreMat.opacity = THREE.MathUtils.lerp(0.92, 0.35, currentThemeMix);
      rig.shellMat.color.copy(ringDarkColor).lerp(ringLightColor, currentThemeMix);
      rig.shellMat.opacity = THREE.MathUtils.lerp(0.78, 0.35, currentThemeMix);
    });

    outerGyroRings.forEach((ring, idx) => {
      const spin = (idx % 2 === 0 ? 1 : -1) * (0.35 + idx * 0.14 + polyPulse * 1.6);
      ring.rotation.z = t * spin;
      ring.rotation.y += dt * (0.25 + polyPulse * 1.4);
      ring.scale.setScalar(1 + polyPulse * (0.12 + idx * 0.05));
    });

    // 3 Moving Studio PointLights orbiting focal core & corridor
    cyanPoint.position.set(
      polyCoreGroup.position.x + Math.cos(t * 0.88) * 9.5,
      polyCoreGroup.position.y + Math.sin(t * 0.65) * 5.2,
      camera.position.z - 9
    );
    cyanPoint.color.copy(ringDarkColor).lerp(ringLightColor, currentThemeMix);
    cyanPoint.intensity = THREE.MathUtils.lerp(
      40 + warpBoost * 24 + polyPulse * 55,
      24 + polyPulse * 18,
      currentThemeMix
    );

    indigoPoint.position.set(
      -polyCoreGroup.position.x * 0.6 + Math.sin(t * 0.72) * 10.5,
      Math.cos(t * 0.58) * 6.0,
      camera.position.z - 18
    );
    indigoPoint.color.copy(monolithMatDark).lerp(monolithMatLight, currentThemeMix);
    indigoPoint.intensity = THREE.MathUtils.lerp(
      36 + capEnergy * 28 + polyPulse * 42,
      20 + capEnergy * 12,
      currentThemeMix
    );

    rimPoint.position.set(
      Math.sin(t * 0.52) * 12.0,
      Math.cos(t * 0.44) * 7.5 + 3.0,
      camera.position.z - 13
    );
    rimPoint.color.setHex(currentThemeMix > 0.5 ? 0x3b82f6 : 0x38bdf8);
    rimPoint.intensity = THREE.MathUtils.lerp(
      32 + polyPulse * 46 + warpBoost * 18,
      18 + polyPulse * 14,
      currentThemeMix
    );

    auroraBackdrop.position.z = camera.position.z - 125;

    shardMat.color.setHex(0xffffff).lerp(ringLightColor, currentThemeMix);
    shardMat.emissive.copy(ringDarkColor).lerp(ringLightColor, currentThemeMix);
    shardMat.emissiveIntensity = THREE.MathUtils.lerp(0.45, 0.15, currentThemeMix);
    shardMat.opacity = THREE.MathUtils.lerp(1.0, 0.35, currentThemeMix);
    for (let i = 0; i < shardCount; i += 1) {
      const s = shardOrigins[i];
      const bob = reducedMotion ? 0 : Math.sin(t * s.speed + s.phase) * 0.65;
      _dummyObj.position.set(s.x, s.y + bob, s.z);
      _dummyObj.rotation.set(
        reducedMotion ? s.phase : t * s.speed + s.phase,
        reducedMotion ? s.phase : t * s.speed * 0.75,
        0
      );
      _dummyObj.scale.setScalar(s.scale * (1 + polyPulse * 0.25));
      _dummyObj.updateMatrix();
      shardInstanced.setMatrixAt(i, _dummyObj.matrix);
    }
    shardInstanced.instanceMatrix.needsUpdate = true;

    const streakLen = 1.6 + warpBoost * 5.4 + capEnergy * 2.2;
    const arr = streakAttr.array as Float32Array;
    for (let i = 0; i < streakCount; i += 1) {
      const i6 = i * 6;
      const zTravel = reducedMotion ? 0 : (t * (5.2 + warpBoost * 9.5) + i * 0.9) % 150;
      const zPos = 26 - ((26 - streakBaseZ[i] + zTravel) % 150);
      arr[i6] = streakBaseX[i];
      arr[i6 + 1] = streakBaseY[i];
      arr[i6 + 2] = zPos;
      arr[i6 + 3] = streakBaseX[i];
      arr[i6 + 4] = streakBaseY[i];
      arr[i6 + 5] = zPos - streakLen;
    }
    streakAttr.needsUpdate = true;
    streakMat.color.copy(ringDarkColor).lerp(monolithMatLight, currentThemeMix);
    streakMat.opacity = THREE.MathUtils.lerp(0.24 + warpBoost * 0.26, 0.16, currentThemeMix);

    portalRings.forEach((ring, idx) => {
      const mat = portalMats[idx];
      const isFocused = idx === currentCapIdx;
      const darkOpacity = isFocused
        ? Math.min(0.86, 0.26 + 0.4 * (0.45 + capEnergy))
        : 0.26;
      mat.color.copy(ringDarkColor).lerp(ringLightColor, currentThemeMix);
      mat.opacity = THREE.MathUtils.lerp(darkOpacity, isFocused ? 0.35 : 0.18, currentThemeMix);
      ring.rotation.z = reducedMotion
        ? idx * 0.12
        : idx * 0.12 + t * (idx % 2 === 0 ? 0.06 : -0.05);
      const pulseScale = isFocused ? 1 + capEnergy * 0.08 : 1;
      ring.scale.setScalar(pulseScale);
    });

    tunnelPolyBeacons.forEach((beacon, idx) => {
      const isFocused = idx === currentCapIdx;
      beacon.coreMat.color.setHex(0x111827).lerp(ringLightColor, currentThemeMix);
      beacon.coreMat.emissive.copy(monolithMatDark).lerp(ringLightColor, currentThemeMix);
      beacon.coreMat.emissiveIntensity = THREE.MathUtils.lerp(
        isFocused ? 1.55 + capEnergy * 1.15 : 0.72,
        isFocused ? 0.26 : 0.14,
        currentThemeMix
      );
      beacon.coreMat.opacity = THREE.MathUtils.lerp(0.92, 0.35, currentThemeMix);
      beacon.shellMat.color.copy(ringDarkColor).lerp(monolithMatLight, currentThemeMix);
      beacon.shellMat.opacity = THREE.MathUtils.lerp(isFocused ? 0.92 : 0.62, 0.35, currentThemeMix);
      if (!reducedMotion) {
        beacon.core.rotation.set(t * (0.3 + idx * 0.02), t * (0.36 - idx * 0.015), 0);
        beacon.shell.rotation.set(-t * 0.22, t * 0.26, 0);
        beacon.ring.rotation.z = t * (idx % 2 === 0 ? 0.45 : -0.45);
      }
      const bScale = (0.92 + (idx % 3) * 0.15) * (isFocused ? 1.24 + capEnergy * 0.14 : 1);
      beacon.group.scale.setScalar(bScale);
    });

    if (composer) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  }

  function tick() {
    if (!active || document.hidden) return;
    const now = performance.now();
    const rawDt = Math.min(0.6, Math.max(0.001, (now - lastWallTs) / 1000));
    lastWallTs = now;
    const dt = Math.min(0.1, Math.max(0.001, (now - lastFrameTs) / 1000));
    lastFrameTs = now;

    if (!isSoftwareGl && !reducedMotion) {
      fpsSampleFrames += 1;
      fpsSampleElapsed += dt;
      if (fpsSampleElapsed >= 1.5) {
        const avgFps = fpsSampleFrames / fpsSampleElapsed;
        const nextCount = computeAdaptiveParticleCount(activeParticleCount, avgFps, minParticleCount);
        if (nextCount < activeParticleCount) {
          activeParticleCount = nextCount;
          particleGeo.setDrawRange(0, activeParticleCount);
        }
        fpsSampleFrames = 0;
        fpsSampleElapsed = 0;
      }
    }

    renderOneFrame(dt, rawDt);

    if (reducedMotion) return;

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  function startLoop() {
    stopLoop();
    if (!active) return;
    lastFrameTs = performance.now();
    lastWallTs = performance.now();
    renderOneFrame(0.016, 0.016);
    if (reducedMotion) return;
    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  function stopLoop() {
    if (frameId) {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      frameId = 0;
    }
  }

  const onVisibilityChange = () => {
    if (document.hidden) {
      stopLoop();
    } else if (active) {
      startLoop();
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  startLoop();

  return {
    setTheme(theme: ThemeMode) {
      targetThemeMix = theme === 'light' ? 1 : 0;
      if ((reducedMotion || isSoftwareGl) && active) {
        currentThemeMix = targetThemeMix;
        renderOneFrame(0.016, 0.016);
      }
    },
    setActive(nextActive: boolean) {
      active = nextActive;
      if (active) {
        ScrollTrigger.refresh();
        startLoop();
      } else {
        stopLoop();
      }
    },
    setReducedMotion(reduced: boolean) {
      reducedMotion = reduced;
      setupScrollCamera();
      if (active) {
        startLoop();
      }
    },
    focusCapabilityDepth(index: number) {
      currentCapIdx = Math.max(0, Math.min(portalCount - 1, Math.trunc(index)));
      sharedUniforms.uActiveCap.value = currentCapIdx;
      capEnergy = 1.0;
      capZoomBump = 1.0;
      polyPulseElapsed = 0;
      triggerShockwave(window.innerWidth * 0.52, window.innerHeight * 0.48);
    },
    setScrollVelocity(velocity: number) {
      externalScrollVelocity = Math.max(externalScrollVelocity, Math.abs(velocity));
    },
    pulsePolyCore,
    triggerShockwave,
    refreshScroll() {
      ScrollTrigger.refresh();
    },
    destroy() {
      active = false;
      stopLoop();
      if (scrollTween) {
        scrollTween.scrollTrigger?.kill();
        scrollTween.kill();
      }
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      envTexture.dispose();
      composer?.dispose();
      auroraGeo.dispose();
      auroraMat.dispose();
      gyroMat.dispose();
      outerGyroRings.forEach((r) => r.geometry.dispose());
      coreHaloGeo.dispose();
      coreHaloMat.dispose();
      ribbonGeo.dispose();
      ribbonMat.dispose();
      helixMat.dispose();
      helixLines.forEach((l) => l.geometry.dispose());
      shardGeo.dispose();
      shardMat.dispose();
      streakGeo.dispose();
      streakMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      portalRings.forEach((r) => r.geometry.dispose());
      portalMats.forEach((m) => m.dispose());
      heroSpeciesRigs.forEach((rig) => {
        rig.geometries.forEach((g) => g.dispose());
        rig.coreMat.dispose();
        rig.shellMat.dispose();
      });
      tunnelPolyBeacons.forEach((rig) => {
        rig.geometries.forEach((g) => g.dispose());
        rig.coreMat.dispose();
        rig.shellMat.dispose();
      });
      renderer.dispose();
    },
  };
}
