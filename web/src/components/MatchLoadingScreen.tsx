import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { cn } from "../lib/utils";
import type { ThemeId } from "../types";

export interface MatchLoadingScreenProps {
  visible: boolean;
  theme: ThemeId;
  matchTitle: string;
  venue?: string;
  selectedCount: number;
  onComplete?: () => void;
}

const LOADING_MESSAGES = [
  "Syncing ball sequence…",
  "Locking WebSocket replay…",
  "Calibrating live telemetry…",
] as const;

const FULL_DURATION_MS = 2100;
const REDUCED_DURATION_MS = 650;

function readCssColor(varName: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(varName)
    .trim();
  return value || fallback;
}

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function createCricketBallTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;
  const diffuse = document.createElement("canvas");
  diffuse.width = w;
  diffuse.height = h;
  const bump = document.createElement("canvas");
  bump.width = w;
  bump.height = h;
  const roughness = document.createElement("canvas");
  roughness.width = w;
  roughness.height = h;

  const dctx = diffuse.getContext("2d");
  const bctx = bump.getContext("2d");
  const rctx = roughness.getContext("2d");
  const rng = createRng(202607);

  if (dctx && bctx && rctx) {
    // Cherry-crimson leather base gradient (procedural, matches alabaster-silver hero orb)
    const grad = dctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, "#4a040a");
    grad.addColorStop(0.24, "#8f0c16");
    grad.addColorStop(0.45, "#c41b29");
    grad.addColorStop(0.5, "#9c101b");
    grad.addColorStop(0.55, "#c41b29");
    grad.addColorStop(0.76, "#8f0c16");
    grad.addColorStop(1.0, "#4a040a");
    dctx.fillStyle = grad;
    dctx.fillRect(0, 0, w, h);

    bctx.fillStyle = "#808080";
    bctx.fillRect(0, 0, w, h);
    rctx.fillStyle = "#6e6e6e";
    rctx.fillRect(0, 0, w, h);

    // Subtle organic leather pebble grain
    for (let i = 0; i < 8500; i += 1) {
      const x = rng() * w;
      const y = rng() * h;
      const rad = 0.7 + rng() * 1.9;
      const bright = rng() > 0.5;
      dctx.fillStyle = bright
        ? "rgba(255, 196, 196, 0.045)"
        : "rgba(38, 2, 5, 0.09)";
      dctx.beginPath();
      dctx.arc(x, y, rad, 0, Math.PI * 2);
      dctx.fill();

      const bv = bright ? 148 : 108;
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.beginPath();
      bctx.arc(x, y, rad, 0, Math.PI * 2);
      bctx.fill();

      const rv = bright ? 92 : 126;
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.beginPath();
      rctx.arc(x, y, rad, 0, Math.PI * 2);
      rctx.fill();
    }

    // Quarter-panel join lines
    for (const qx of [w * 0.25, w * 0.75]) {
      dctx.fillStyle = "rgba(48, 3, 7, 0.34)";
      dctx.fillRect(qx - 1.5, 0, 3, h);
      bctx.fillStyle = "#525252";
      bctx.fillRect(qx - 1.5, 0, 3, h);
    }

    // Central raised seam ridge + recessed leather groove
    const midY = h * 0.5;
    const groove = dctx.createLinearGradient(0, midY - 22, 0, midY + 22);
    groove.addColorStop(0.0, "rgba(74, 4, 10, 0)");
    groove.addColorStop(0.32, "rgba(42, 2, 5, 0.55)");
    groove.addColorStop(0.5, "rgba(250, 250, 249, 0.16)");
    groove.addColorStop(0.68, "rgba(42, 2, 5, 0.55)");
    groove.addColorStop(1.0, "rgba(74, 4, 10, 0)");
    dctx.fillStyle = groove;
    dctx.fillRect(0, midY - 22, w, 44);

    // 6 parallel white stitched seam rows
    const rowOffsets = [-16, -11, -6, 6, 11, 16];
    const stitchCount = 92;
    const step = w / stitchCount;

    for (let r = 0; r < rowOffsets.length; r += 1) {
      const oy = rowOffsets[r] ?? 0;
      const yCenter = midY + oy;
      const slant = oy < 0 ? 1 : -1;

      for (let i = 0; i < stitchCount; i += 1) {
        const sx = i * step + (r % 2 === 0 ? 0 : step * 0.35);
        const len = 5.4;

        // Shadow socket
        dctx.strokeStyle = "rgba(28, 2, 4, 0.72)";
        dctx.lineWidth = 3.2;
        dctx.lineCap = "round";
        dctx.beginPath();
        dctx.moveTo(sx - len * 0.5, yCenter - slant * 1.1 + 0.9);
        dctx.lineTo(sx + len * 0.5, yCenter + slant * 1.1 + 0.9);
        dctx.stroke();

        // Crisp white cotton thread
        dctx.strokeStyle = "#fafaf9";
        dctx.lineWidth = 2.1;
        dctx.beginPath();
        dctx.moveTo(sx - len * 0.5, yCenter - slant * 1.1);
        dctx.lineTo(sx + len * 0.5, yCenter + slant * 1.1);
        dctx.stroke();

        bctx.strokeStyle = "#ffffff";
        bctx.lineWidth = 2.6;
        bctx.beginPath();
        bctx.moveTo(sx - len * 0.5, yCenter - slant * 1.1);
        bctx.lineTo(sx + len * 0.5, yCenter + slant * 1.1);
        bctx.stroke();

        rctx.strokeStyle = "#dcdcdc";
        rctx.lineWidth = 2.4;
        rctx.beginPath();
        rctx.moveTo(sx - len * 0.5, yCenter - slant * 1.1);
        rctx.lineTo(sx + len * 0.5, yCenter + slant * 1.1);
        rctx.stroke();
      }
    }
  }

  const map = new THREE.CanvasTexture(diffuse);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.wrapS = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(roughness);
  roughnessMap.wrapS = THREE.RepeatWrapping;

  return { map, bumpMap, roughnessMap };
}

function createMicroGrainRoughness(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const rng = createRng(99173);
  if (ctx) {
    ctx.fillStyle = "#363636";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 3600; i += 1) {
      const x = rng() * size;
      const y = rng() * size;
      const v = Math.floor(42 + rng() * 38);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createStudioEnvironment(
  renderer: THREE.WebGLRenderer,
): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  const panelGeo = new THREE.PlaneGeometry(10, 4);
  const topMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.8, 1.85, 1.95),
    side: THREE.DoubleSide,
  });
  const sideMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.1, 1.15, 1.25),
    side: THREE.DoubleSide,
  });

  const top = new THREE.Mesh(panelGeo, topMat);
  top.position.set(0, 6, 2);
  top.rotation.x = Math.PI * 0.45;
  envScene.add(top);

  const left = new THREE.Mesh(panelGeo, sideMat);
  left.position.set(-7, 1, 1);
  left.rotation.y = Math.PI * 0.45;
  envScene.add(left);

  const right = new THREE.Mesh(panelGeo, topMat);
  right.position.set(7, 2.2, -1);
  right.rotation.y = -Math.PI * 0.55;
  envScene.add(right);

  const target = pmrem.fromScene(envScene, 0.04);
  panelGeo.dispose();
  topMat.dispose();
  sideMat.dispose();
  pmrem.dispose();
  return target;
}

function createFresnelMaterial(
  colorA: string,
  colorB: string,
  intensity: number,
  additive: boolean,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uIntensity: { value: intensity },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uIntensity;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec3 n = normalize(vNormalView);
        vec3 v = normalize(vViewPos);
        float rim = clamp(0.66 - dot(-n, v), 0.0, 1.0);
        float glow = pow(rim, 3.2) * uIntensity;
        vec3 col = mix(uColorB, uColorA, smoothstep(0.15, 0.9, rim));
        gl_FragColor = vec4(col, clamp(glow, 0.0, 1.0));
      }
    `,
  });
}

function createDustTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.45, "rgba(255,255,255,0.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  return new THREE.CanvasTexture(canvas);
}

interface OrbSceneConfig {
  coreColor: string;
  rimA: string;
  rimB: string;
  rimIntensity: number;
  ringColor: string;
  ringAccent: string;
  beadColor: string;
  dustColor: string;
  isLight: boolean;
  useCricketBall: boolean;
  additive: boolean;
  keyIntensity: number;
  rimLightColor: string;
  hemiSky: string;
  hemiGround: string;
}

function getOrbSceneConfig(theme: ThemeId): OrbSceneConfig {
  const brand = readCssColor("--t-brand", "#d4d4d8");
  const focus = readCssColor("--t-focus", "#ffffff");
  const ink = readCssColor("--t-ink", "#fafafa");

  if (theme === "alabaster-silver") {
    return {
      coreColor: "#8f0c16",
      rimA: "#ffffff",
      rimB: readCssColor("--t-brand-deep", "#52525b"),
      rimIntensity: 0.42,
      ringColor: readCssColor("--t-brand-deep", "#3f3f46"),
      ringAccent: readCssColor("--t-focus", "#18181b"),
      beadColor: "#18181b",
      dustColor: "#52525b",
      isLight: true,
      useCricketBall: true,
      additive: false,
      keyIntensity: 2.5,
      rimLightColor: "#ffffff",
      hemiSky: "#f4f4f5",
      hemiGround: "#71717a",
    };
  }

  if (theme === "sky-daylight") {
    return {
      coreColor: readCssColor("--t-brand-deep", "#075985"),
      rimA: "#e0f2fe",
      rimB: "#38bdf8",
      rimIntensity: 1.05,
      ringColor: brand,
      ringAccent: focus,
      beadColor: "#0369a1",
      dustColor: "#0284c7",
      isLight: true,
      useCricketBall: false,
      additive: false,
      keyIntensity: 2.6,
      rimLightColor: "#bae6fd",
      hemiSky: "#f0f9ff",
      hemiGround: "#60a5c8",
    };
  }

  return {
    coreColor: "#07080b",
    rimA: focus,
    rimB: "#b7c9be",
    rimIntensity: 1.25,
    ringColor: brand,
    ringAccent: ink,
    beadColor: "#e4e4e7",
    dustColor: "#d4d4d8",
    isLight: false,
    useCricketBall: false,
    additive: true,
    keyIntensity: 2.9,
    rimLightColor: "#e4e4e7",
    hemiSky: "#cbd5e1",
    hemiGround: "#090a0d",
  };
}

function LoadingOverlay({
  theme,
  matchTitle,
  venue,
  selectedCount,
  onComplete,
}: Omit<MatchLoadingScreenProps, "visible">) {
  const reducedMotion = useReducedMotion();
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [webglFailed, setWebglFailed] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  const durationMs = reducedMotion ? REDUCED_DURATION_MS : FULL_DURATION_MS;

  useEffect(() => {
    progressRef.current = 0;
    setStepIndex(0);

    let start: number | null = null;
    let done = false;
    let rafId = 0;

    const tick = (now: number) => {
      if (start === null) start = now;
      const elapsed = now - start;
      const t = Math.min(1, elapsed / durationMs);
      progressRef.current = t;

      const nextStep = t < 0.34 ? 0 : t < 0.68 ? 1 : 2;
      setStepIndex((prev) => (prev === nextStep ? prev : nextStep));

      if (t >= 1) {
        if (!done) {
          done = true;
          onCompleteRef.current?.();
        }
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [durationMs]);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const cfg = getOrbSceneConfig(theme);
    const disposables: { dispose: () => void }[] = [];

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(host.clientWidth || window.innerWidth, host.clientHeight || window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = cfg.isLight ? 1.04 : 1.18;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const envTarget = createStudioEnvironment(renderer);
    scene.environment = envTarget.texture;
    disposables.push(envTarget);

    let viewWidth = host.clientWidth || window.innerWidth;
    let viewHeight = host.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(
      40,
      viewWidth / Math.max(1, viewHeight),
      0.1,
      100,
    );
    camera.position.set(0, 0, viewWidth < 640 ? 7.4 : 6.2);

    // Studio lighting rig
    const hemi = new THREE.HemisphereLight(
      cfg.hemiSky,
      cfg.hemiGround,
      cfg.isLight ? 0.65 : 0.4,
    );
    scene.add(hemi);

    const key = new THREE.DirectionalLight("#ffffff", cfg.keyIntensity);
    key.position.set(4.5, 5.2, 5.6);
    scene.add(key);

    const rim = new THREE.DirectionalLight(
      cfg.rimLightColor,
      cfg.isLight ? 1.55 : 2.35,
    );
    rim.position.set(-4.8, 1.8, -4.2);
    scene.add(rim);

    const fill = new THREE.PointLight(cfg.ringAccent, cfg.isLight ? 0.8 : 1.4, 18);
    fill.position.set(0, -3.5, 3.5);
    scene.add(fill);

    // Centerpiece group shifted slightly upward so typography sits cleanly beneath
    const heroGroup = new THREE.Group();
    heroGroup.position.set(0, 0.62, 0);
    scene.add(heroGroup);

    // Glossy center orb (eclipse / sky / cherry-crimson stitched cricket ball)
    const orbGeo = new THREE.SphereGeometry(0.96, 64, 64);
    disposables.push(orbGeo);

    let orbMat: THREE.MeshPhysicalMaterial;
    if (cfg.useCricketBall) {
      const { map, bumpMap, roughnessMap } = createCricketBallTextures();
      disposables.push(map, bumpMap, roughnessMap);
      orbMat = new THREE.MeshPhysicalMaterial({
        map,
        bumpMap,
        bumpScale: 0.028,
        roughnessMap,
        roughness: 0.44,
        metalness: 0.04,
        clearcoat: 0.72,
        clearcoatRoughness: 0.24,
        envMapIntensity: 0.85,
      });
    } else {
      const grain = createMicroGrainRoughness();
      disposables.push(grain);
      orbMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(cfg.coreColor),
        roughnessMap: grain,
        roughness: theme === "sky-daylight" ? 0.14 : 0.18,
        metalness: theme === "sky-daylight" ? 0.36 : 0.72,
        clearcoat: 0.96,
        clearcoatRoughness: 0.1,
        envMapIntensity: theme === "sky-daylight" ? 1.28 : 1.0,
      });
    }
    disposables.push(orbMat);

    const orbMesh = new THREE.Mesh(orbGeo, orbMat);
    orbMesh.rotation.z = cfg.useCricketBall ? 0.58 : 0.22;
    heroGroup.add(orbMesh);

    // Fresnel rim halo shell
    const haloGeo = new THREE.SphereGeometry(1.14, 48, 48);
    const haloMat = createFresnelMaterial(
      cfg.rimA,
      cfg.rimB,
      cfg.rimIntensity,
      cfg.additive,
    );
    disposables.push(haloGeo, haloMat);
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    heroGroup.add(haloMesh);

    // 3 counter-rotating concentric tilted gyro rings + 6 orbiting metallic beads
    const ringSpecs = [
      {
        radius: 1.48,
        tube: 0.014,
        targetTiltX: 1.18,
        targetTiltY: 0.24,
        speed: 1.35,
        beadAngles: [0.2, Math.PI + 0.2],
        useAccent: true,
      },
      {
        radius: 1.84,
        tube: 0.011,
        targetTiltX: -0.92,
        targetTiltY: 0.68,
        speed: -0.98,
        beadAngles: [1.1, Math.PI + 1.1],
        useAccent: false,
      },
      {
        radius: 2.18,
        tube: 0.009,
        targetTiltX: 0.62,
        targetTiltY: -1.04,
        speed: 0.76,
        beadAngles: [2.2, Math.PI + 2.2],
        useAccent: false,
      },
    ] as const;

    const beadGeo = new THREE.SphereGeometry(0.052, 24, 24);
    const beadMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cfg.beadColor),
      metalness: 0.92,
      roughness: 0.16,
      envMapIntensity: 1.35,
    });
    disposables.push(beadGeo, beadMat);

    const rings = ringSpecs.map((spec) => {
      const pivot = new THREE.Group();
      const geo = new THREE.TorusGeometry(spec.radius, spec.tube, 18, 128);
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(spec.useAccent ? cfg.ringAccent : cfg.ringColor),
        metalness: 0.78,
        roughness: 0.24,
        transparent: true,
        opacity: cfg.isLight ? (spec.useAccent ? 0.85 : 0.56) : spec.useAccent ? 0.92 : 0.6,
        blending: cfg.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      disposables.push(geo, mat);

      const torus = new THREE.Mesh(geo, mat);
      pivot.add(torus);

      for (const angle of spec.beadAngles) {
        const bead = new THREE.Mesh(beadGeo, beadMat);
        bead.position.set(
          Math.cos(angle) * spec.radius,
          Math.sin(angle) * spec.radius,
          0,
        );
        pivot.add(bead);
      }

      heroGroup.add(pivot);
      return { pivot, spec };
    });

    // Gentle drifting cosmic dust motes
    const dustCount = 140;
    const dustPositions = new Float32Array(dustCount * 3);
    const rng = createRng(40499);
    for (let i = 0; i < dustCount; i += 1) {
      const r = 2.1 + rng() * 5.2;
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(2 * rng() - 1);
      dustPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      dustPositions[i * 3 + 1] = r * Math.cos(phi) * 0.7;
      dustPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) - 0.8;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
    const dustTex = createDustTexture();
    const dustMat = new THREE.PointsMaterial({
      color: new THREE.Color(cfg.dustColor),
      map: dustTex,
      size: 0.085,
      transparent: true,
      opacity: cfg.isLight ? 0.42 : 0.65,
      depthWrite: false,
      blending: cfg.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    disposables.push(dustGeo, dustTex, dustMat);
    const dust = new THREE.Points(dustGeo, dustMat);
    heroGroup.add(dust);

    const onContextLost = (event: Event) => {
      event.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);

    const onResize = () => {
      viewWidth = host.clientWidth || window.innerWidth;
      viewHeight = host.clientHeight || window.innerHeight;
      camera.aspect = viewWidth / Math.max(1, viewHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(viewWidth, viewHeight);
    };
    window.addEventListener("resize", onResize);

    let rafId = 0;
    let lastTime = performance.now();
    let spinAccum = 0;

    const animate = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const t = progressRef.current;
      // Ease-out cubic for crisp ring convergence
      const converge = 1 - Math.pow(1 - t, 3);
      // Ease-in cubic for camera push-in zoom toward exit
      const exitZoom = Math.pow(Math.max(0, (t - 0.72) / 0.28), 2.4);

      const speedBoost = reducedMotion ? 0.45 : 0.9 + t * t * 3.8;
      spinAccum += dt * speedBoost;

      orbMesh.rotation.y += dt * (reducedMotion ? 0.6 : 0.8 + t * t * 4.4);
      if (cfg.useCricketBall) {
        orbMesh.rotation.x = Math.sin(spinAccum * 0.45) * 0.24;
      }

      for (let i = 0; i < rings.length; i += 1) {
        const item = rings[i];
        if (!item) continue;
        const { pivot, spec } = item;
        const spread = 1 + (1 - converge) * (0.42 + i * 0.14);
        pivot.scale.setScalar(spread + exitZoom * 0.16);
        pivot.rotation.x = THREE.MathUtils.lerp(
          spec.targetTiltX + (i % 2 === 0 ? 0.65 : -0.65),
          spec.targetTiltX,
          converge,
        );
        pivot.rotation.y = THREE.MathUtils.lerp(
          spec.targetTiltY - (i % 2 === 0 ? 0.55 : -0.55),
          spec.targetTiltY,
          converge,
        );
        pivot.rotation.z = spinAccum * spec.speed;
      }

      dust.rotation.y += dt * 0.08;
      dust.rotation.x += dt * 0.025;

      const baseZ = viewWidth < 640 ? 7.4 : 6.15;
      camera.position.z =
        THREE.MathUtils.lerp(baseZ + 0.55, baseZ, converge) -
        exitZoom * 1.9;
      camera.lookAt(0, 0.18, 0);

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener(
        "webglcontextlost",
        onContextLost,
      );
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [theme, reducedMotion]);

  const statusText = LOADING_MESSAGES[stepIndex] ?? LOADING_MESSAGES[0];

  return (
    <motion.div
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={`Entering ${matchTitle}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 1.05 }}
      transition={
        reducedMotion
          ? { duration: 0.18 }
          : { duration: 0.42, ease: [0.22, 1, 0.36, 1] }
      }
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-canvas/95 backdrop-blur-xl"
    >
      {/* Subtle radial atmosphere glow behind the 3D orb */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_48%_at_50%_44%,var(--t-focus-soft),transparent_68%)]"
      />

      {/* Real procedural Three.js WebGL 3D Canvas */}
      <div
        ref={canvasHostRef}
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0",
          webglFailed && "hidden",
        )}
      />

      {/* Graceful pure-CSS fallback when WebGL is unavailable */}
      {webglFailed && (
        <div
          aria-hidden="true"
          className="pointer-events-none relative -mt-20 flex h-64 w-64 items-center justify-center"
        >
          <span className="absolute inset-0 animate-spin rounded-full border border-line-strong border-t-focus/80 [animation-duration:4s] motion-reduce:animate-none" />
          <span className="absolute inset-6 animate-spin rounded-full border border-line border-b-brand [animation-direction:reverse] [animation-duration:3s] motion-reduce:animate-none" />
          <span className="h-28 w-28 rounded-full border border-line-strong bg-gradient-to-br from-brand/35 via-surface-strong to-canvas shadow-glow-focus" />
        </div>
      )}

      {/* Editorial typography centered cleanly below the 3D orb */}
      <div
        className={cn(
          "relative z-10 flex w-full max-w-lg flex-col items-center px-6 text-center",
          webglFailed ? "mt-8" : "mt-52 sm:mt-60",
        )}
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-ink-dim tabular">
          Entering Arena
          {selectedCount > 1 && (
            <span className="ml-2 text-ink-muted">
              · {selectedCount} selected
            </span>
          )}
        </p>

        <h2 className="mt-2.5 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          {matchTitle}
        </h2>

        {venue && (
          <p className="mt-1.5 text-xs font-medium text-ink-muted sm:text-sm">
            {venue}
          </p>
        )}

        {/* Sleek animated scaleX progress rail */}
        <div
          aria-hidden="true"
          className="mt-6 h-[2px] w-64 overflow-hidden rounded-full bg-line sm:w-72"
        >
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{
              duration: durationMs / 1000,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="h-full w-full origin-left rounded-full bg-focus shadow-glow-focus"
          />
        </div>

        {/* Cycling status line */}
        <div className="mt-3 flex h-5 items-center justify-center">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={statusText}
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
              animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
              className="text-xs font-medium tracking-wide text-ink-muted"
            >
              {statusText}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}

export function MatchLoadingScreen({
  visible,
  theme,
  matchTitle,
  venue,
  selectedCount,
  onComplete,
}: MatchLoadingScreenProps) {
  return (
    <AnimatePresence>
      {visible && (
        <LoadingOverlay
          key="match-loading-overlay"
          theme={theme}
          matchTitle={matchTitle}
          venue={venue}
          selectedCount={selectedCount}
          onComplete={onComplete}
        />
      )}
    </AnimatePresence>
  );
}
