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
  "Polishing match centre…",
  "Syncing live ball sequence…",
  "Locking WebSocket replay…",
] as const;

const FULL_DURATION_MS = 2200;
const REDUCED_DURATION_MS = 650;

interface TrophyThemeConfig {
  backdropGradient: string;
  atmosphereGradient: string;
  trophyMetal: string;
  trophyTrim: string;
  plinthColor: string;
  plinthAccent: string;
  ballGradient: [string, string, string, string];
  ballClearcoat: number;
  ballMetalness: number;
  ballRoughness: number;
  stitchColor: string;
  stitchMetalness: number;
  stitchRoughness: number;
  cupGlowColor: string;
  cupGlowIntensity: number;
  beamColorA: string;
  beamColorB: string;
  haloRingColor: string;
  haloAccentColor: string;
  floorGlowColor: string;
  sparkPrimary: string;
  sparkSecondary: string;
  sparkAccent: string;
  keyLightColor: string;
  rimLightColor: string;
  hemiSky: string;
  hemiGround: string;
  exposure: number;
  envTint: [number, number, number];
  eyebrowClass: string;
  metaClass: string;
  titleGradientClass: string;
  railFillClass: string;
  fallbackBallFill: string;
  fallbackSeamStroke: string;
  fallbackGlow: string;
}

function getTrophyThemeConfig(theme: ThemeId): TrophyThemeConfig {
  if (theme === "alabaster-silver") {
    // Crystal-blue spotlight stage paired with complementary burnished champagne gold trophy + cherry-red ball
    return {
      backdropGradient:
        "radial-gradient(ellipse 72% 60% at 50% 38%, #12496d 0%, #092a42 46%, #03111c 100%)",
      atmosphereGradient:
        "radial-gradient(ellipse 48% 42% at 50% 34%, rgba(251,191,36,0.2) 0%, rgba(56,189,248,0.16) 44%, transparent 74%)",
      trophyMetal: "#f3cf86",
      trophyTrim: "#fff1c7",
      plinthColor: "#0a1c2b",
      plinthAccent: "#e5b869",
      ballGradient: ["#4a040a", "#a60f1a", "#dc2636", "#7a0812"],
      ballClearcoat: 0.9,
      ballMetalness: 0.06,
      ballRoughness: 0.32,
      stitchColor: "#fff8eb",
      stitchMetalness: 0.08,
      stitchRoughness: 0.58,
      cupGlowColor: "#f59e0b",
      cupGlowIntensity: 2.1,
      beamColorA: "#fef3c7",
      beamColorB: "#38bdf8",
      haloRingColor: "#f5cf86",
      haloAccentColor: "#e0f2fe",
      floorGlowColor: "#f5cf86",
      sparkPrimary: "#fff7dc",
      sparkSecondary: "#f5cf86",
      sparkAccent: "#7dd3fc",
      keyLightColor: "#fff6e0",
      rimLightColor: "#7dd3fc",
      hemiSky: "#e0f2fe",
      hemiGround: "#3b2810",
      exposure: 1.22,
      envTint: [1.08, 1.0, 0.88],
      eyebrowClass: "text-amber-200/90",
      metaClass: "text-sky-100/85",
      titleGradientClass:
        "from-white via-slate-100 to-sky-100 drop-shadow-[0_2px_20px_rgba(255,255,255,0.26)]",
      railFillClass:
        "bg-gradient-to-r from-amber-300 via-white to-sky-200 shadow-[0_0_18px_rgba(245,207,134,0.72)]",
      fallbackBallFill: "url(#kb-ball-crimson)",
      fallbackSeamStroke: "#fff8eb",
      fallbackGlow: "rgba(245,158,11,0.34)",
    };
  }

  if (theme === "sky-daylight") {
    return {
      backdropGradient:
        "radial-gradient(ellipse 68% 58% at 50% 38%, #0f3652 0%, #071926 50%, #030a10 100%)",
      atmosphereGradient:
        "radial-gradient(ellipse 46% 42% at 50% 34%, rgba(251,191,36,0.16) 0%, rgba(56,189,248,0.12) 44%, transparent 72%)",
      trophyMetal: "#f0c878",
      trophyTrim: "#fef3c7",
      plinthColor: "#0a1722",
      plinthAccent: "#7dd3fc",
      ballGradient: ["#082f49", "#0369a1", "#0ea5e9", "#075985"],
      ballClearcoat: 0.9,
      ballMetalness: 0.14,
      ballRoughness: 0.3,
      stitchColor: "#ffffff",
      stitchMetalness: 0.08,
      stitchRoughness: 0.56,
      cupGlowColor: "#f59e0b",
      cupGlowIntensity: 1.9,
      beamColorA: "#fef3c7",
      beamColorB: "#38bdf8",
      haloRingColor: "#7dd3fc",
      haloAccentColor: "#fde68a",
      floorGlowColor: "#7dd3fc",
      sparkPrimary: "#ffffff",
      sparkSecondary: "#fde68a",
      sparkAccent: "#38bdf8",
      keyLightColor: "#fff8eb",
      rimLightColor: "#7dd3fc",
      hemiSky: "#e0f2fe",
      hemiGround: "#231a0d",
      exposure: 1.2,
      envTint: [1.04, 1.0, 0.92],
      eyebrowClass: "text-amber-200/90",
      metaClass: "text-sky-100/80",
      titleGradientClass:
        "from-white via-sky-50 to-amber-100 drop-shadow-[0_2px_20px_rgba(125,211,252,0.28)]",
      railFillClass:
        "bg-gradient-to-r from-sky-300 via-white to-amber-200 shadow-[0_0_16px_rgba(125,211,252,0.72)]",
      fallbackBallFill: "url(#kb-ball-sky)",
      fallbackSeamStroke: "#ffffff",
      fallbackGlow: "rgba(56,189,248,0.28)",
    };
  }

  return {
    backdropGradient:
      "radial-gradient(ellipse 68% 58% at 50% 38%, #15181e 0%, #090b0f 48%, #030405 100%)",
    atmosphereGradient:
      "radial-gradient(ellipse 46% 42% at 50% 34%, rgba(255,255,255,0.14) 0%, rgba(212,175,55,0.08) 44%, transparent 72%)",
    trophyMetal: "#eceff3",
    trophyTrim: "#f5d796",
    plinthColor: "#0a0b0e",
    plinthAccent: "#e5c176",
    ballGradient: ["#050608", "#13161c", "#262b35", "#0e1015"],
    ballClearcoat: 0.96,
    ballMetalness: 0.35,
    ballRoughness: 0.24,
    stitchColor: "#f5d796",
    stitchMetalness: 0.78,
    stitchRoughness: 0.24,
    cupGlowColor: "#f5d796",
    cupGlowIntensity: 1.6,
    beamColorA: "#ffffff",
    beamColorB: "#a1a1aa",
    haloRingColor: "#d4d4d8",
    haloAccentColor: "#f5d796",
    floorGlowColor: "#e5c176",
    sparkPrimary: "#ffffff",
    sparkSecondary: "#f5d796",
    sparkAccent: "#a1a1aa",
    keyLightColor: "#fffdf8",
    rimLightColor: "#e4e4e7",
    hemiSky: "#e4e4e7",
    hemiGround: "#15120c",
    exposure: 1.2,
    envTint: [1.02, 1.0, 0.96],
    eyebrowClass: "text-zinc-300",
    metaClass: "text-zinc-300/85",
    titleGradientClass:
      "from-white via-zinc-100 to-zinc-300 drop-shadow-[0_2px_20px_rgba(255,255,255,0.2)]",
    railFillClass:
      "bg-gradient-to-r from-zinc-400 via-white to-amber-200 shadow-[0_0_16px_rgba(255,255,255,0.62)]",
    fallbackBallFill: "url(#kb-ball-obsidian)",
    fallbackSeamStroke: "#f5d796",
    fallbackGlow: "rgba(255,255,255,0.2)",
  };
}

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function easeOutBackSubtle(t: number): number {
  const c1 = 0.85;
  const c3 = c1 + 1;
  const x = t - 1;
  return 1 + c3 * x * x * x + c1 * x * x;
}

function createBrushedMetalTextures(): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;
  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = w;
  roughCanvas.height = h;

  const bctx = bumpCanvas.getContext("2d");
  const rctx = roughCanvas.getContext("2d");
  const rng = createRng(88421);

  if (bctx && rctx) {
    bctx.fillStyle = "#808080";
    bctx.fillRect(0, 0, w, h);
    // Effective roughness = material.roughness (0.22) * roughnessMap => ~0.16 to 0.22
    rctx.fillStyle = "rgb(206,206,206)";
    rctx.fillRect(0, 0, w, h);

    // Fine lathe-turned concentric micro-lines wrapping smoothly around the cup
    for (let y = 0; y < h; y += 1) {
      const band = Math.sin(y * 0.19) * 6;
      const bv = Math.max(95, Math.min(165, Math.round(128 + band + (rng() - 0.5) * 34)));
      const rv = Math.max(182, Math.min(252, Math.round(214 + (rng() - 0.5) * 44)));
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(0, y, w, 1);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(0, y, w, 1);
    }

    for (let i = 0; i < 1600; i += 1) {
      const x = rng() * w;
      const y = rng() * h;
      const len = 36 + rng() * 140;
      const bv = rng() > 0.5 ? 148 : 108;
      bctx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
      bctx.fillRect(x, y, len, 1);
      const rv = rng() > 0.5 ? 186 : 244;
      rctx.fillStyle = `rgba(${rv},${rv},${rv},0.28)`;
      rctx.fillRect(x, y, len, 1);
    }
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);

  return { bumpMap, roughnessMap };
}

function createEngravedPlaqueTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0.0, "#8f96a0");
    grad.addColorStop(0.28, "#f0f3f7");
    grad.addColorStop(0.5, "#cfd5de");
    grad.addColorStop(0.75, "#f7f9fc");
    grad.addColorStop(1.0, "#858c96");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle engraved hairline border & center emblem lines
    ctx.strokeStyle = "rgba(18, 20, 26, 0.55)";
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 14, w - 28, h - 28);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    ctx.fillStyle = "rgba(20, 22, 28, 0.62)";
    ctx.fillRect(108, 46, w - 216, 6);
    ctx.fillStyle = "rgba(20, 22, 28, 0.42)";
    ctx.fillRect(156, 66, w - 312, 4);
    ctx.fillRect(188, 82, w - 376, 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createCricketBallTextures(
  stops: [string, string, string, string],
  seamTint: string,
): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 256;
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
  const rng = createRng(202611);

  if (dctx && bctx && rctx) {
    const grad = dctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, stops[0]);
    grad.addColorStop(0.24, stops[1]);
    grad.addColorStop(0.46, stops[2]);
    grad.addColorStop(0.5, stops[3]);
    grad.addColorStop(0.54, stops[2]);
    grad.addColorStop(0.76, stops[1]);
    grad.addColorStop(1.0, stops[0]);
    dctx.fillStyle = grad;
    dctx.fillRect(0, 0, w, h);

    bctx.fillStyle = "#808080";
    bctx.fillRect(0, 0, w, h);
    rctx.fillStyle = "#c8c8c8";
    rctx.fillRect(0, 0, w, h);

    // Subtle leather pebble texture
    for (let i = 0; i < 4200; i += 1) {
      const x = rng() * w;
      const y = rng() * h;
      const rad = 0.6 + rng() * 1.4;
      const bright = rng() > 0.5;
      dctx.fillStyle = bright
        ? "rgba(255,255,255,0.05)"
        : "rgba(0,0,0,0.1)";
      dctx.beginPath();
      dctx.arc(x, y, rad, 0, Math.PI * 2);
      dctx.fill();

      const bv = bright ? 150 : 108;
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.beginPath();
      bctx.arc(x, y, rad, 0, Math.PI * 2);
      bctx.fill();

      const rv = bright ? 175 : 228;
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.beginPath();
      rctx.arc(x, y, rad, 0, Math.PI * 2);
      rctx.fill();
    }

    // Subtle quarter-panel seam lines
    for (const qx of [w * 0.25, w * 0.75]) {
      dctx.fillStyle = "rgba(0,0,0,0.28)";
      dctx.fillRect(qx - 1, 0, 2, h);
      bctx.fillStyle = "#525252";
      bctx.fillRect(qx - 1, 0, 2, h);
    }

    // Recessed groove along equator beneath the 3D TorusGeometry + InstancedMesh stitches
    const midY = h * 0.5;
    const groove = dctx.createLinearGradient(0, midY - 14, 0, midY + 14);
    groove.addColorStop(0.0, "rgba(0,0,0,0)");
    groove.addColorStop(0.35, "rgba(0,0,0,0.42)");
    groove.addColorStop(0.5, "rgba(255,255,255,0.12)");
    groove.addColorStop(0.65, "rgba(0,0,0,0.42)");
    groove.addColorStop(1.0, "rgba(0,0,0,0)");
    dctx.fillStyle = groove;
    dctx.fillRect(0, midY - 14, w, 28);

    // Delicate inner printed seam flecks to complement the real 3D instanced stitches
    dctx.strokeStyle = seamTint;
    dctx.globalAlpha = 0.25;
    dctx.lineWidth = 1.2;
    for (const oy of [-8, 8]) {
      dctx.beginPath();
      dctx.moveTo(0, midY + oy);
      dctx.lineTo(w, midY + oy);
      dctx.stroke();
    }
    dctx.globalAlpha = 1;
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

function createSoftParticleTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    grad.addColorStop(0.0, "rgba(255,255,255,1)");
    grad.addColorStop(0.32, "rgba(255,255,255,0.72)");
    grad.addColorStop(0.7, "rgba(255,255,255,0.16)");
    grad.addColorStop(1.0, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  return new THREE.CanvasTexture(canvas);
}

function createStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  tint: [number, number, number],
): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  const [tr, tg, tb] = tint;
  const stripGeo = new THREE.PlaneGeometry(4.5, 16);
  const wideGeo = new THREE.PlaneGeometry(14, 7);
  const floorGeo = new THREE.PlaneGeometry(18, 18);

  const brightMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.5 * tr, 2.55 * tg, 2.7 * tb),
    side: THREE.DoubleSide,
  });
  const sideMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.65 * tr, 1.72 * tg, 1.88 * tb),
    side: THREE.DoubleSide,
  });
  const softBounceMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.68 * tr, 0.72 * tg, 0.8 * tb),
    side: THREE.DoubleSide,
  });

  // Overhead wide softbox
  const top = new THREE.Mesh(wideGeo, brightMat);
  top.position.set(0, 7.5, 1.8);
  top.rotation.x = Math.PI * 0.45;
  envScene.add(top);

  // Tall vertical strip softboxes wrap long liquid-silver reflections down the bowl
  const leftStrip = new THREE.Mesh(stripGeo, brightMat);
  leftStrip.position.set(-7.5, 1.4, 2.4);
  leftStrip.rotation.y = Math.PI * 0.44;
  envScene.add(leftStrip);

  const rightStrip = new THREE.Mesh(stripGeo, sideMat);
  rightStrip.position.set(7.8, 1.0, 1.8);
  rightStrip.rotation.y = -Math.PI * 0.44;
  envScene.add(rightStrip);

  // High back rim strip for razor-clean metallic silhouettes
  const backRim = new THREE.Mesh(wideGeo, brightMat);
  backRim.position.set(0, 3.6, -8.5);
  envScene.add(backRim);

  // Subtle dark-grey bounce cards below so undersides stay sculpted platinum instead of black
  const bounce = new THREE.Mesh(floorGeo, softBounceMat);
  bounce.position.set(0, -6.5, 2);
  bounce.rotation.x = -Math.PI * 0.5;
  envScene.add(bounce);

  // Front thin specular strip to glide across the cup waist
  const frontStrip = new THREE.Mesh(stripGeo, sideMat);
  frontStrip.scale.set(0.42, 0.75, 1);
  frontStrip.position.set(2.4, 1.6, 8.2);
  frontStrip.rotation.y = Math.PI * 0.92;
  envScene.add(frontStrip);

  const target = pmrem.fromScene(envScene, 0.032);
  stripGeo.dispose();
  wideGeo.dispose();
  floorGeo.dispose();
  brightMat.dispose();
  sideMat.dispose();
  softBounceMat.dispose();
  pmrem.dispose();
  return target;
}

function createVolumetricBeamMaterial(
  colorA: string,
  colorB: string,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uOpacity: { value: 0.12 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec3 n = normalize(vNormalView);
        vec3 v = normalize(vViewPos);
        float edge = pow(abs(dot(n, v)), 1.75);
        float vertical = smoothstep(0.0, 0.34, vUv.y) * (1.0 - smoothstep(0.72, 1.0, vUv.y));
        float alpha = edge * vertical * uOpacity;
        vec3 col = mix(uColorB, uColorA, smoothstep(0.1, 0.9, vUv.y));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function createHaloBackdropMaterial(
  colorA: string,
  colorB: string,
  opacity = 0.24,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - vec2(0.5)) * 2.0;
        float glow = exp(-d * d * 3.8) * smoothstep(1.0, 0.15, d);
        vec3 col = mix(uColorB, uColorA, smoothstep(0.65, 0.0, d));
        gl_FragColor = vec4(col, glow * uOpacity);
      }
    `,
  });
}

function createTrophyFallbackIcon(cfg: TrophyThemeConfig) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative flex h-56 w-56 items-center justify-center sm:h-64 sm:w-64"
    >
      <div
        className="absolute inset-4 rounded-full blur-2xl"
        style={{ background: cfg.fallbackGlow }}
      />
      <span className="absolute inset-0 rounded-full border border-white/15 border-t-white/60 [animation:spin_9s_linear_infinite] motion-reduce:animate-none" />
      <span className="absolute inset-5 rounded-full border border-white/10 border-b-white/45 [animation:spin_6.5s_linear_infinite_reverse] motion-reduce:animate-none" />
      <svg
        viewBox="0 0 180 220"
        className="relative z-10 h-44 w-36 drop-shadow-[0_14px_30px_rgba(0,0,0,0.65)] sm:h-52 sm:w-44"
        fill="none"
      >
        <defs>
          <linearGradient id="kb-silver-cup" x1="36" y1="54" x2="144" y2="178" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="28%" stopColor="#d4d8df" />
            <stop offset="56%" stopColor="#f4f6f9" />
            <stop offset="82%" stopColor="#8d96a5" />
            <stop offset="100%" stopColor="#e5e7eb" />
          </linearGradient>
          <linearGradient id="kb-plinth" x1="44" y1="176" x2="136" y2="210" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#262930" />
            <stop offset="50%" stopColor="#14161a" />
            <stop offset="100%" stopColor="#090a0d" />
          </linearGradient>
          <radialGradient id="kb-ball-crimson" cx="38%" cy="32%" r="72%">
            <stop offset="0%" stopColor="#f87171" />
            <stop offset="35%" stopColor="#dc2636" />
            <stop offset="78%" stopColor="#8f0c16" />
            <stop offset="100%" stopColor="#4a040a" />
          </radialGradient>
          <radialGradient id="kb-ball-sky" cx="38%" cy="32%" r="72%">
            <stop offset="0%" stopColor="#7dd3fc" />
            <stop offset="40%" stopColor="#0ea5e9" />
            <stop offset="82%" stopColor="#0369a1" />
            <stop offset="100%" stopColor="#082f49" />
          </radialGradient>
          <radialGradient id="kb-ball-obsidian" cx="38%" cy="32%" r="72%">
            <stop offset="0%" stopColor="#525866" />
            <stop offset="40%" stopColor="#1e222a" />
            <stop offset="85%" stopColor="#090a0d" />
            <stop offset="100%" stopColor="#020304" />
          </radialGradient>
        </defs>

        {/* Levitating cricket ball */}
        <g>
          <circle cx="90" cy="34" r="19" fill={cfg.fallbackBallFill} />
          <path
            d="M73 25 C84 35, 96 35, 107 43"
            stroke={cfg.fallbackSeamStroke}
            strokeWidth="2.1"
            strokeDasharray="3.2 2.4"
            strokeLinecap="round"
          />
          <circle cx="83" cy="26" r="4" fill="#ffffff" fillOpacity="0.28" />
        </g>

        {/* Twin sculpted handles */}
        <path
          d="M54 70 C28 66, 28 108, 60 116"
          stroke="url(#kb-silver-cup)"
          strokeWidth="6.5"
          strokeLinecap="round"
        />
        <path
          d="M126 70 C152 66, 152 108, 120 116"
          stroke="url(#kb-silver-cup)"
          strokeWidth="6.5"
          strokeLinecap="round"
        />

        {/* Goblet bowl & stem */}
        <path
          d="M48 62 H132 L127 88 C124 114, 111 128, 96 135 L95 148 C103 151, 103 159, 95 162 L98 169 C110 171, 116 175, 117 180 H63 C64 175, 70 171, 82 169 L85 162 C77 159, 77 151, 85 148 L84 135 C69 128, 56 114, 53 88 Z"
          fill="url(#kb-silver-cup)"
        />
        <ellipse cx="90" cy="62" rx="42" ry="6.5" fill="#f8fafc" fillOpacity="0.88" />
        <ellipse cx="90" cy="62" rx="35" ry="4" fill="#181b22" fillOpacity="0.55" />

        {/* Stepped championship plinth */}
        <rect x="54" y="180" width="72" height="14" rx="2.5" fill="url(#kb-plinth)" stroke="#d4d8df" strokeWidth="1" />
        <rect x="40" y="194" width="100" height="14" rx="3" fill="url(#kb-plinth)" stroke="#a1a9b8" strokeWidth="1" />
        <line x1="68" y1="187" x2="112" y2="187" stroke="#e5e7eb" strokeWidth="1.4" strokeOpacity="0.7" />
      </svg>
    </div>
  );
}

function createTrophyBowlGeometry(): THREE.LatheGeometry {
  const profile: [number, number][] = [
    [0.004, -1.0],
    [0.62, -1.0],
    [0.642, -0.965],
    [0.618, -0.925],
    [0.54, -0.875],
    [0.44, -0.82],
    [0.32, -0.745],
    [0.215, -0.66],
    [0.165, -0.585],
    [0.148, -0.5],
    [0.195, -0.448],
    [0.268, -0.388],
    [0.252, -0.342],
    [0.185, -0.298],
    [0.158, -0.24],
    [0.188, -0.17],
    [0.282, -0.1],
    [0.242, -0.052],
    [0.32, 0.04],
    [0.46, 0.165],
    [0.585, 0.34],
    [0.675, 0.54],
    [0.735, 0.76],
    [0.775, 0.96],
    [0.818, 1.11],
    [0.892, 1.225],
    [0.926, 1.275],
    [0.905, 1.32],
    [0.858, 1.322],
    [0.812, 1.272],
    [0.752, 1.145],
    [0.682, 0.88],
    [0.568, 0.52],
    [0.38, 0.21],
    [0.18, 0.08],
    [0.004, 0.05],
  ];
  const points = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(points, 48);
  geo.computeVertexNormals();
  return geo;
}

function createPlinthTierGeometry(
  bottomRadius: number,
  topRadius: number,
  yBottom: number,
  height: number,
): THREE.LatheGeometry {
  const chamfer = 0.032;
  const pts = [
    new THREE.Vector2(0.004, yBottom),
    new THREE.Vector2(bottomRadius, yBottom),
    new THREE.Vector2(bottomRadius + 0.014, yBottom + chamfer * 0.6),
    new THREE.Vector2(bottomRadius - 0.01, yBottom + chamfer * 1.4),
    new THREE.Vector2(topRadius + 0.016, yBottom + height - chamfer),
    new THREE.Vector2(topRadius - 0.02, yBottom + height),
    new THREE.Vector2(0.004, yBottom + height),
  ];
  const geo = new THREE.LatheGeometry(pts, 64);
  geo.computeVertexNormals();
  return geo;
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
  const progressBarRef = useRef<HTMLDivElement>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [webglFailed, setWebglFailed] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  const durationMs = reducedMotion ? REDUCED_DURATION_MS : FULL_DURATION_MS;
  const cfg = getTrophyThemeConfig(theme);

  // Fallback timer when WebGL is unavailable
  useEffect(() => {
    if (!webglFailed) return;
    setStepIndex(0);
    let start: number | null = null;
    let done = false;
    let rafId = 0;

    const tick = (now: number) => {
      if (start === null) start = now;
      const t = Math.min(1, (now - start) / durationMs);
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${t})`;
      }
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
  }, [webglFailed, durationMs]);

  // Procedural Three.js Championship Cricket Trophy Reveal
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    setStepIndex(0);
    const disposables: { dispose: () => void }[] = [];
    let renderer: THREE.WebGLRenderer | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let rafId = 0;
    let contextLostHandler: ((event: Event) => void) | null = null;

    const cleanupResources = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (resizeObserver) resizeObserver.disconnect();
      if (renderer && contextLostHandler) {
        renderer.domElement.removeEventListener(
          "webglcontextlost",
          contextLostHandler,
        );
      }
      for (const item of disposables) {
        item.dispose();
      }
      disposables.length = 0;
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === host) {
          host.removeChild(renderer.domElement);
        }
        renderer = null;
      }
    };

    try {
      const sceneCfg = getTrophyThemeConfig(theme);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
      const activeRenderer = renderer;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      let viewWidth = host.clientWidth || window.innerWidth;
      let viewHeight = host.clientHeight || window.innerHeight;
      activeRenderer.setPixelRatio(dpr);
      activeRenderer.setSize(viewWidth, viewHeight);
      activeRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      activeRenderer.toneMappingExposure = sceneCfg.exposure;
      activeRenderer.outputColorSpace = THREE.SRGBColorSpace;
      host.appendChild(activeRenderer.domElement);

      const scene = new THREE.Scene();
      const envTarget = createStudioEnvironment(activeRenderer, sceneCfg.envTint);
      scene.environment = envTarget.texture;
      disposables.push(envTarget);

      const fovDeg = 38;
      const fovRad = THREE.MathUtils.degToRad(fovDeg);
      const camera = new THREE.PerspectiveCamera(
        fovDeg,
        viewWidth / Math.max(1, viewHeight),
        0.1,
        100,
      );

      const computeBaseZ = (w: number, h: number): number => {
        const aspect = w / Math.max(1, h);
        const minZForHeight = 9.6;
        const minZForWidth = 2.4 / Math.max(0.35, Math.tan(fovRad / 2) * aspect);
        return Math.max(minZForHeight, minZForWidth);
      };
      let baseZ = computeBaseZ(viewWidth, viewHeight);
      camera.position.set(0, 0.35, baseZ);

      // Studio lighting rig with animated sweeping spotlight key
      const hemi = new THREE.HemisphereLight(
        sceneCfg.hemiSky,
        sceneCfg.hemiGround,
        0.58,
      );
      scene.add(hemi);

      const sweepKey = new THREE.DirectionalLight(sceneCfg.keyLightColor, 3.15);
      sweepKey.position.set(-4.2, 4.6, 5.2);
      scene.add(sweepKey);

      const rimLeft = new THREE.DirectionalLight(sceneCfg.rimLightColor, 2.35);
      rimLeft.position.set(-5.2, 2.1, -4.6);
      scene.add(rimLeft);

      const rimRight = new THREE.DirectionalLight(sceneCfg.keyLightColor, 1.9);
      rimRight.position.set(5.4, 2.6, -4.2);
      scene.add(rimRight);

      const baseFill = new THREE.PointLight(sceneCfg.trophyTrim, 1.15, 16);
      baseFill.position.set(0, -2.4, 3.8);
      scene.add(baseFill);

      // Root hero group shifted upward so typography sits cleanly beneath the plinth
      const trophyRoot = new THREE.Group();
      const targetRootY = 0.62;
      trophyRoot.position.set(0, targetRootY, 0);
      scene.add(trophyRoot);

      // Volumetric overhead spotlight beam + soft radial rim halo behind the goblet
      const beamGeo = new THREE.CylinderGeometry(0.62, 2.55, 6.4, 48, 1, true);
      const beamMat = createVolumetricBeamMaterial(
        sceneCfg.beamColorA,
        sceneCfg.beamColorB,
      );
      disposables.push(beamGeo, beamMat);
      const beamMesh = new THREE.Mesh(beamGeo, beamMat);
      beamMesh.position.set(0, 0.95, -1.1);
      trophyRoot.add(beamMesh);

      const backdropHaloGeo = new THREE.PlaneGeometry(5.2, 5.2);
      const backdropHaloMat = createHaloBackdropMaterial(
        sceneCfg.beamColorA,
        sceneCfg.beamColorB,
      );
      disposables.push(backdropHaloGeo, backdropHaloMat);
      const backdropHalo = new THREE.Mesh(backdropHaloGeo, backdropHaloMat);
      backdropHalo.position.set(0, 0.68, -1.55);
      trophyRoot.add(backdropHalo);

      // Rotating trophy assembly
      const trophySpin = new THREE.Group();
      trophyRoot.add(trophySpin);

      // Brushed silver / platinum material
      const metalTextures = createBrushedMetalTextures();
      disposables.push(metalTextures.bumpMap, metalTextures.roughnessMap);

      const silverMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(sceneCfg.trophyMetal),
        metalness: 0.92,
        roughness: 0.22,
        roughnessMap: metalTextures.roughnessMap,
        bumpMap: metalTextures.bumpMap,
        bumpScale: 0.008,
        clearcoat: 0.28,
        clearcoatRoughness: 0.14,
        envMapIntensity: 1.5,
      });
      const trimSilverMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(sceneCfg.trophyTrim),
        metalness: 0.96,
        roughness: 0.16,
        clearcoat: 0.35,
        clearcoatRoughness: 0.1,
        envMapIntensity: 1.65,
      });
      const plinthMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(sceneCfg.plinthColor),
        metalness: 0.38,
        roughness: 0.56,
        clearcoat: 0.24,
        clearcoatRoughness: 0.42,
        envMapIntensity: 0.9,
      });
      disposables.push(silverMat, trimSilverMat, plinthMat);

      // 1. Stepped two-tier matte obsidian plinth with brushed silver trim rings
      const lowerPlinthGeo = createPlinthTierGeometry(1.12, 1.06, -1.62, 0.24);
      const upperPlinthGeo = createPlinthTierGeometry(0.86, 0.78, -1.38, 0.38);
      disposables.push(lowerPlinthGeo, upperPlinthGeo);

      const lowerPlinth = new THREE.Mesh(lowerPlinthGeo, plinthMat);
      const upperPlinth = new THREE.Mesh(upperPlinthGeo, plinthMat);
      trophySpin.add(lowerPlinth, upperPlinth);

      const plinthRings = [
        { radius: 1.125, tube: 0.013, y: -1.585 },
        { radius: 1.042, tube: 0.016, y: -1.38 },
        { radius: 0.785, tube: 0.014, y: -1.008 },
      ] as const;
      for (const spec of plinthRings) {
        const ringGeo = new THREE.TorusGeometry(spec.radius, spec.tube, 16, 96);
        disposables.push(ringGeo);
        const ringMesh = new THREE.Mesh(ringGeo, trimSilverMat);
        ringMesh.rotation.x = Math.PI * 0.5;
        ringMesh.position.y = spec.y;
        trophySpin.add(ringMesh);
      }

      // Subtle engraved silver plaque hugging the front slope of the upper plinth
      const plaqueTex = createEngravedPlaqueTexture();
      const plaqueGeo = new THREE.CylinderGeometry(
        0.818,
        0.846,
        0.155,
        28,
        1,
        true,
        -0.42,
        0.84,
      );
      const plaqueMat = new THREE.MeshPhysicalMaterial({
        map: plaqueTex,
        color: new THREE.Color(sceneCfg.plinthAccent),
        metalness: 0.88,
        roughness: 0.24,
        side: THREE.DoubleSide,
        envMapIntensity: 1.35,
      });
      disposables.push(plaqueTex, plaqueGeo, plaqueMat);
      const plaqueMesh = new THREE.Mesh(plaqueGeo, plaqueMat);
      plaqueMesh.position.y = -1.19;
      trophySpin.add(plaqueMesh);

      // Luminous base floor under-ring
      const floorGlowGeo = new THREE.PlaneGeometry(3.4, 3.4);
      const floorGlowMat = createHaloBackdropMaterial(
        sceneCfg.floorGlowColor,
        sceneCfg.beamColorB,
        0.34,
      );
      disposables.push(floorGlowGeo, floorGlowMat);
      const floorGlow = new THREE.Mesh(floorGlowGeo, floorGlowMat);
      floorGlow.rotation.x = -Math.PI * 0.5;
      floorGlow.position.y = -1.622;
      trophyRoot.add(floorGlow);

      const floorRingGeo = new THREE.TorusGeometry(1.28, 0.011, 12, 96);
      const floorRingMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(sceneCfg.floorGlowColor),
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      disposables.push(floorRingGeo, floorRingMat);
      const floorRing = new THREE.Mesh(floorRingGeo, floorRingMat);
      floorRing.rotation.x = Math.PI * 0.5;
      floorRing.position.y = -1.615;
      trophyRoot.add(floorRing);

      // 2. Sculpted Championship Cup Bowl & Stem (LatheGeometry, 48 radial segments)
      const bowlGeo = createTrophyBowlGeometry();
      disposables.push(bowlGeo);
      const bowlMesh = new THREE.Mesh(bowlGeo, silverMat);
      trophySpin.add(bowlMesh);

      // Polished chrome accent collar rings on foot, knop bulge, stem waist, and upper cup
      const cupRings = [
        { radius: 0.642, tube: 0.013, y: -0.965 },
        { radius: 0.27, tube: 0.014, y: -0.388 },
        { radius: 0.282, tube: 0.013, y: -0.1 },
        { radius: 0.785, tube: 0.012, y: 0.99 },
        { radius: 0.922, tube: 0.014, y: 1.285 },
      ] as const;
      for (const spec of cupRings) {
        const ringGeo = new THREE.TorusGeometry(spec.radius, spec.tube, 16, 84);
        disposables.push(ringGeo);
        const ringMesh = new THREE.Mesh(ringGeo, trimSilverMat);
        ringMesh.rotation.x = Math.PI * 0.5;
        ringMesh.position.y = spec.y;
        trophySpin.add(ringMesh);
      }

      // Interior rim point light reflects the floating ball color onto the brushed silver bowl
      const cupInnerLight = new THREE.PointLight(
        sceneCfg.cupGlowColor,
        sceneCfg.cupGlowIntensity,
        3.6,
        2,
      );
      cupInnerLight.position.set(0, 1.38, 0);
      trophySpin.add(cupInnerLight);

      // 3. Twin Sculpted Ribbon Handles (TubeGeometry along CatmullRomCurve3) + Finial Collars
      const finialGeo = new THREE.TorusGeometry(0.068, 0.014, 14, 32);
      const crestBeadGeo = new THREE.SphereGeometry(0.044, 16, 16);
      disposables.push(finialGeo, crestBeadGeo);

      for (const side of [-1, 1] as const) {
        const handleCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.73, 1.07, 0),
          new THREE.Vector3(side * 1.07, 1.15, 0),
          new THREE.Vector3(side * 1.27, 0.95, 0),
          new THREE.Vector3(side * 1.21, 0.61, 0),
          new THREE.Vector3(side * 0.96, 0.3, 0),
          new THREE.Vector3(side * 0.53, 0.2, 0),
        ]);
        const handleGeo = new THREE.TubeGeometry(handleCurve, 44, 0.052, 16, false);
        disposables.push(handleGeo);

        const handleMesh = new THREE.Mesh(handleGeo, silverMat);
        // Flatten Z slightly for a sleek forged ribbon handle profile
        handleMesh.scale.set(1, 1, 0.6);
        trophySpin.add(handleMesh);

        // Top and bottom finial collar rings where handle meets the cup bowl
        const topCollar = new THREE.Mesh(finialGeo, trimSilverMat);
        topCollar.position.set(side * 0.81, 1.09, 0);
        topCollar.rotation.y = Math.PI * 0.5;
        topCollar.rotation.x = side * 0.28;
        topCollar.scale.set(0.68, 1, 1);
        trophySpin.add(topCollar);

        const botCollar = new THREE.Mesh(finialGeo, trimSilverMat);
        botCollar.position.set(side * 0.6, 0.22, 0);
        botCollar.rotation.y = Math.PI * 0.5;
        botCollar.rotation.x = -side * 0.45;
        botCollar.scale.set(0.62, 0.92, 0.92);
        trophySpin.add(botCollar);

        // Subtle outer shoulder finial bead
        const crestBead = new THREE.Mesh(crestBeadGeo, trimSilverMat);
        crestBead.position.set(side * 1.275, 0.945, 0);
        trophySpin.add(crestBead);
      }

      // 4. Levitating Cricket Ball Above the Cup (TorusGeometry Seam + InstancedMesh Stitches)
      const ballRadius = 0.3;
      const ballGroup = new THREE.Group();
      const ballBaseY = 1.72;
      ballGroup.position.set(0, ballBaseY, 0);
      ballGroup.rotation.set(0.24, 0, 0.48);
      trophyRoot.add(ballGroup);

      const ballSpinPivot = new THREE.Group();
      ballSpinPivot.rotation.y = 0.35;
      ballGroup.add(ballSpinPivot);

      const ballTextures = createCricketBallTextures(
        sceneCfg.ballGradient,
        sceneCfg.stitchColor,
      );
      disposables.push(
        ballTextures.map,
        ballTextures.bumpMap,
        ballTextures.roughnessMap,
      );

      const ballGeo = new THREE.SphereGeometry(ballRadius, 48, 48);
      const ballMat = new THREE.MeshPhysicalMaterial({
        map: ballTextures.map,
        bumpMap: ballTextures.bumpMap,
        bumpScale: 0.016,
        roughnessMap: ballTextures.roughnessMap,
        roughness: sceneCfg.ballRoughness,
        metalness: sceneCfg.ballMetalness,
        clearcoat: sceneCfg.ballClearcoat,
        clearcoatRoughness: 0.16,
        envMapIntensity: 1.25,
      });
      disposables.push(ballGeo, ballMat);
      const ballMesh = new THREE.Mesh(ballGeo, ballMat);
      ballSpinPivot.add(ballMesh);

      // Raised primary leather seam cord (TorusGeometry)
      const seamMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(sceneCfg.stitchColor),
        metalness: sceneCfg.stitchMetalness,
        roughness: sceneCfg.stitchRoughness,
        envMapIntensity: 1.15,
      });
      const mainSeamGeo = new THREE.TorusGeometry(ballRadius + 0.002, 0.0095, 12, 72);
      const lipSeamGeo = new THREE.TorusGeometry(ballRadius - 0.001, 0.005, 10, 72);
      disposables.push(seamMat, mainSeamGeo, lipSeamGeo);

      const mainSeam = new THREE.Mesh(mainSeamGeo, seamMat);
      mainSeam.rotation.x = Math.PI * 0.5;
      ballSpinPivot.add(mainSeam);

      for (const offset of [-0.014, 0.014] as const) {
        const lip = new THREE.Mesh(lipSeamGeo, seamMat);
        lip.rotation.x = Math.PI * 0.5;
        lip.position.y = offset;
        ballSpinPivot.add(lip);
      }

      // 4 rows of individual 3D raised stitched threads via InstancedMesh
      const stitchRowOffsets = [-0.044, -0.028, 0.028, 0.044] as const;
      const stitchesPerRow = 44;
      const totalStitches = stitchRowOffsets.length * stitchesPerRow;
      const stitchGeo = new THREE.CapsuleGeometry(0.0038, 0.011, 4, 8);
      const stitchMesh = new THREE.InstancedMesh(
        stitchGeo,
        seamMat,
        totalStitches,
      );
      disposables.push(stitchGeo, stitchMesh);

      const dummy = new THREE.Object3D();
      const upVec = new THREE.Vector3(0, 1, 0);
      const dirVec = new THREE.Vector3();
      const tangentVec = new THREE.Vector3();
      const baseQuat = new THREE.Quaternion();
      const slantQuat = new THREE.Quaternion();

      let instanceIdx = 0;
      for (let r = 0; r < stitchRowOffsets.length; r += 1) {
        const yOff = stitchRowOffsets[r] ?? 0;
        const latRadius = Math.sqrt(
          Math.max(0.01, (ballRadius + 0.004) ** 2 - yOff * yOff),
        );
        const slantSign = yOff < 0 ? 1 : -1;

        for (let i = 0; i < stitchesPerRow; i += 1) {
          const angle =
            (i / stitchesPerRow) * Math.PI * 2 +
            (r % 2 === 0 ? 0 : Math.PI / stitchesPerRow);
          const x = Math.cos(angle) * latRadius;
          const z = Math.sin(angle) * latRadius;

          dummy.position.set(x, yOff, z);
          dirVec.set(x, yOff, z).normalize();
          tangentVec.set(-Math.sin(angle), 0, Math.cos(angle)).normalize();
          baseQuat.setFromUnitVectors(upVec, tangentVec);
          slantQuat.setFromAxisAngle(dirVec, slantSign * 0.48);
          dummy.quaternion.copy(slantQuat).multiply(baseQuat);
          dummy.updateMatrix();
          stitchMesh.setMatrixAt(instanceIdx, dummy.matrix);
          instanceIdx += 1;
        }
      }
      stitchMesh.instanceMatrix.needsUpdate = true;
      ballSpinPivot.add(stitchMesh);

      // Faint levitation ring glowing right beneath the hovering cricket ball
      const levitationGeo = new THREE.TorusGeometry(0.46, 0.0085, 12, 64);
      const levitationMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(sceneCfg.cupGlowColor),
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      disposables.push(levitationGeo, levitationMat);
      const levitationRing = new THREE.Mesh(levitationGeo, levitationMat);
      levitationRing.rotation.x = Math.PI * 0.5;
      levitationRing.position.y = 1.38;
      trophyRoot.add(levitationRing);

      // 5. Two Counter-Rotating Ultra-Thin Metallic Halo Rings
      const haloSpecs = [
        {
          radius: 1.66,
          tube: 0.0095,
          tiltX: 1.18,
          tiltY: 0.34,
          speed: 0.72,
          color: sceneCfg.haloAccentColor,
          opacity: 0.68,
        },
        {
          radius: 2.02,
          tube: 0.0075,
          tiltX: -0.94,
          tiltY: 0.58,
          speed: -0.52,
          color: sceneCfg.haloRingColor,
          opacity: 0.46,
        },
      ] as const;

      const orbitalBeadGeo = new THREE.SphereGeometry(0.036, 16, 16);
      const orbitalBeadMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(sceneCfg.sparkPrimary),
      });
      disposables.push(orbitalBeadGeo, orbitalBeadMat);

      const haloPivots = haloSpecs.map((spec) => {
        const pivot = new THREE.Group();
        pivot.position.y = 0.56;
        const geo = new THREE.TorusGeometry(spec.radius, spec.tube, 14, 128);
        const mat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(spec.color),
          metalness: 0.9,
          roughness: 0.18,
          transparent: true,
          opacity: spec.opacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          envMapIntensity: 1.4,
        });
        disposables.push(geo, mat);

        const torus = new THREE.Mesh(geo, mat);
        pivot.add(torus);

        for (const angle of [0.3, Math.PI + 0.3] as const) {
          const bead = new THREE.Mesh(orbitalBeadGeo, orbitalBeadMat);
          bead.position.set(
            Math.cos(angle) * spec.radius,
            Math.sin(angle) * spec.radius,
            0,
          );
          pivot.add(bead);
        }

        trophyRoot.add(pivot);
        return { pivot, spec };
      });

      // 6. Rising Celebration Sparks / Embers (~120 glowing particles)
      const sparkCount = 120;
      const sparkPositions = new Float32Array(sparkCount * 3);
      const sparkColors = new Float32Array(sparkCount * 3);
      const sparkMeta = new Float32Array(sparkCount * 4); // speed, radius, angle, phase
      const rng = createRng(55021);
      const colorPrimary = new THREE.Color(sceneCfg.sparkPrimary);
      const colorSecondary = new THREE.Color(sceneCfg.sparkSecondary);
      const colorAccent = new THREE.Color(sceneCfg.sparkAccent);
      const tmpColor = new THREE.Color();

      for (let i = 0; i < sparkCount; i += 1) {
        const radius = 0.55 + rng() * 2.15;
        const angle = rng() * Math.PI * 2;
        const y = -1.65 + rng() * 4.25;
        const speed = 0.32 + rng() * 0.58;
        const phase = rng() * Math.PI * 2;

        sparkPositions[i * 3] = Math.cos(angle) * radius;
        sparkPositions[i * 3 + 1] = y;
        sparkPositions[i * 3 + 2] = Math.sin(angle) * radius * 0.85;

        sparkMeta[i * 4] = speed;
        sparkMeta[i * 4 + 1] = radius;
        sparkMeta[i * 4 + 2] = angle;
        sparkMeta[i * 4 + 3] = phase;

        const pick = rng();
        if (pick < 0.45) {
          tmpColor.copy(colorPrimary);
        } else if (pick < 0.8) {
          tmpColor.copy(colorSecondary);
        } else {
          tmpColor.copy(colorAccent);
        }
        sparkColors[i * 3] = tmpColor.r;
        sparkColors[i * 3 + 1] = tmpColor.g;
        sparkColors[i * 3 + 2] = tmpColor.b;
      }

      const sparkGeo = new THREE.BufferGeometry();
      const sparkPosAttr = new THREE.BufferAttribute(sparkPositions, 3);
      sparkGeo.setAttribute("position", sparkPosAttr);
      sparkGeo.setAttribute("color", new THREE.BufferAttribute(sparkColors, 3));

      const sparkTex = createSoftParticleTexture();
      const sparkMat = new THREE.PointsMaterial({
        size: 0.088,
        map: sparkTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      disposables.push(sparkGeo, sparkTex, sparkMat);
      const sparks = new THREE.Points(sparkGeo, sparkMat);
      trophyRoot.add(sparks);

      contextLostHandler = (event: Event) => {
        event.preventDefault();
        setWebglFailed(true);
      };
      activeRenderer.domElement.addEventListener(
        "webglcontextlost",
        contextLostHandler,
      );

      resizeObserver = new ResizeObserver(() => {
        if (!renderer) return;
        viewWidth = host.clientWidth || window.innerWidth;
        viewHeight = host.clientHeight || window.innerHeight;
        camera.aspect = viewWidth / Math.max(1, viewHeight);
        camera.updateProjectionMatrix();
        baseZ = computeBaseZ(viewWidth, viewHeight);
        renderer.setSize(viewWidth, viewHeight);
      });
      resizeObserver.observe(host);

      // Single unified RAF loop: start = now on the FIRST painted frame
      // so slow GPUs / SwiftShader never skip the reveal animation.
      let start: number | null = null;
      let lastNow: number | null = null;
      let done = false;

      const animate = (now: number) => {
        if (!renderer) return;
        if (start === null) start = now;
        const dt =
          lastNow === null
            ? 0.016
            : Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
        lastNow = now;

        const elapsed = now - start;
        const t = Math.min(1, elapsed / durationMs);

        if (progressBarRef.current) {
          progressBarRef.current.style.transform = `scaleX(${t})`;
        }

        const nextStep = t < 0.34 ? 0 : t < 0.68 ? 1 : 2;
        setStepIndex((prev) => (prev === nextStep ? prev : nextStep));

        // 0.00 -> 0.45: Smooth rise-in (easeOutBack subtle) + turn into front hero view
        const riseProgress = Math.min(1, t / 0.45);
        const riseEase = reducedMotion ? 1 : easeOutBackSubtle(riseProgress);

        // 0.45 -> 0.80: Steady regal spin, sweeping spotlight, bobbing cricket ball
        const spinPhase = Math.max(0, t - 0.45);

        // 0.80 -> 1.00: Subtle ease-in camera push-in zoom toward Arena
        const zoomRaw = Math.max(0, (t - 0.8) / 0.2);
        const exitZoom = reducedMotion ? 0 : zoomRaw * zoomRaw * zoomRaw;

        // Trophy vertical reveal & gentle settle (base anchored at floor ring y = -1.62)
        const entryOffsetY = reducedMotion ? 0 : (1 - riseEase) * -0.95;
        trophyRoot.position.y = targetRootY + entryOffsetY;
        const heroScale = reducedMotion ? 1 : 0.86 + riseEase * 0.14;
        trophySpin.scale.setScalar(heroScale);
        trophySpin.position.y = -1.62 * (1 - heroScale);

        // Hero rotation: turns gracefully to face front plaque at t=0.45, then steady regal spin
        if (reducedMotion) {
          trophySpin.rotation.y = 0.22;
        } else if (t < 0.45) {
          const turnEase = 1 - Math.pow(1 - riseProgress, 3);
          trophySpin.rotation.y = THREE.MathUtils.lerp(-1.12, 0, turnEase);
        } else {
          trophySpin.rotation.y = spinPhase * 1.15;
        }

        // Levitating cricket ball: spins smoothly around tilted seam axis & bobs above rim
        const sec = elapsed / 1000;
        ballGroup.position.y =
          ballBaseY + (reducedMotion ? 0 : Math.sin(sec * 2.8) * 0.068);
        ballSpinPivot.rotation.y += dt * (reducedMotion ? 0.5 : 1.75);
        ballGroup.rotation.x =
          0.24 + (reducedMotion ? 0 : Math.sin(sec * 1.6) * 0.08);

        // Subtle pulse on levitation ring & interior cup reflection light
        const pulse = 0.5 + 0.5 * Math.sin(sec * 3.6);
        levitationRing.scale.setScalar(0.94 + pulse * 0.14);
        levitationMat.opacity = 0.26 + pulse * 0.28;
        cupInnerLight.intensity = sceneCfg.cupGlowIntensity * (0.86 + pulse * 0.28);

        // Overhead studio spotlight sweep gliding across the trophy curvature
        const sweepAngle = (t - 0.1) * Math.PI * 1.15;
        sweepKey.position.set(
          Math.sin(sweepAngle) * 5.2,
          4.4 + Math.cos(sweepAngle) * 0.8,
          4.8,
        );

        // Volumetric beam & halo gentle fade-in (update uniform .value without reallocating)
        const glowIn = Math.min(1, t / 0.28);
        const beamOpacity = beamMat.uniforms.uOpacity;
        if (beamOpacity) beamOpacity.value = 0.13 * glowIn;
        const haloOpacity = backdropHaloMat.uniforms.uOpacity;
        if (haloOpacity) haloOpacity.value = 0.26 * glowIn;

        // Counter-rotating ultra-thin metallic halo rings
        for (let i = 0; i < haloPivots.length; i += 1) {
          const item = haloPivots[i];
          if (!item) continue;
          const { pivot, spec } = item;
          const expand = reducedMotion ? 1 : 1.24 - Math.min(1, riseEase) * 0.24;
          pivot.scale.setScalar(expand);
          pivot.rotation.x = spec.tiltX;
          pivot.rotation.y = spec.tiltY + sec * 0.18 * (i === 0 ? 1 : -1);
          pivot.rotation.z = sec * spec.speed;
        }

        // Rising celebration sparks drifting upward around the trophy
        if (!reducedMotion) {
          for (let i = 0; i < sparkCount; i += 1) {
            const speed = sparkMeta[i * 4] ?? 0.4;
            const radius = sparkMeta[i * 4 + 1] ?? 1.2;
            const angle = sparkMeta[i * 4 + 2] ?? 0;
            const phase = sparkMeta[i * 4 + 3] ?? 0;

            let y = (sparkPositions[i * 3 + 1] ?? 0) + speed * dt;
            if (y > 2.65) y = -1.65;

            const swirl = angle + sec * 0.28 + Math.sin(sec * 1.3 + phase) * 0.16;
            sparkPositions[i * 3] = Math.cos(swirl) * radius;
            sparkPositions[i * 3 + 1] = y;
            sparkPositions[i * 3 + 2] = Math.sin(swirl) * radius * 0.85;
          }
          sparkPosAttr.needsUpdate = true;
        }

        // Camera framing & subtle ease-in push-in zoom toward the cup
        const targetZoom = exitZoom * Math.min(2.35, baseZ * 0.24);
        camera.position.z = baseZ - targetZoom;
        camera.position.y = THREE.MathUtils.lerp(0.28, 0.92, exitZoom);
        camera.lookAt(0, THREE.MathUtils.lerp(0.0, 0.92, exitZoom), 0);

        renderer.render(scene, camera);

        if (t >= 1) {
          if (!done) {
            done = true;
            onCompleteRef.current?.();
          }
          return;
        }
        rafId = window.requestAnimationFrame(animate);
      };

      rafId = window.requestAnimationFrame(animate);
    } catch {
      cleanupResources();
      setWebglFailed(true);
      return;
    }

    return cleanupResources;
  }, [theme, durationMs, reducedMotion]);

  const statusText = LOADING_MESSAGES[stepIndex] ?? LOADING_MESSAGES[0];

  return (
    <motion.div
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={`Entering ${matchTitle}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 1.04 }}
      transition={
        reducedMotion
          ? { duration: 0.18 }
          : { duration: 0.42, ease: [0.22, 1, 0.36, 1] }
      }
      style={{ backgroundImage: cfg.backdropGradient }}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-end overflow-hidden pb-10 sm:pb-14"
    >
      {/* Dramatic stadium-spotlight atmospheric radial sheen */}
      <div
        aria-hidden="true"
        style={{ backgroundImage: cfg.atmosphereGradient }}
        className="pointer-events-none absolute inset-0"
      />

      {/* Subtle vignette framing for crisp studio depth */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_90%_85%_at_50%_45%,transparent_48%,rgba(0,0,0,0.62)_100%)]"
      />

      {/* Procedural Three.js 3D Championship Trophy Canvas */}
      <div
        ref={canvasHostRef}
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0",
          webglFailed && "hidden",
        )}
      />

      {/* Graceful pure-CSS/SVG silver trophy icon fallback */}
      {webglFailed && (
        <div className="pointer-events-none absolute inset-x-0 top-[14%] flex items-center justify-center sm:top-[16%]">
          {createTrophyFallbackIcon(cfg)}
        </div>
      )}

      {/* High-contrast crisp white / silver typography beneath the trophy */}
      <div className="relative z-10 flex w-full max-w-xl flex-col items-center px-6 text-center">
        <p
          className={cn(
            "text-[11px] font-semibold uppercase tracking-[0.28em] tabular",
            cfg.eyebrowClass,
          )}
        >
          Entering Arena
          {selectedCount > 1 && (
            <span className="ml-2 opacity-80">· {selectedCount} selected</span>
          )}
        </p>

        <h2
          className={cn(
            "mt-2.5 bg-gradient-to-b bg-clip-text text-2xl font-semibold tracking-tight text-white supports-[background-clip:text]:text-transparent sm:text-3xl",
            cfg.titleGradientClass,
          )}
        >
          {matchTitle}
        </h2>

        {venue && (
          <p
            className={cn(
              "mt-1.5 text-xs font-medium tracking-wide sm:text-sm",
              cfg.metaClass,
            )}
          >
            {venue}
          </p>
        )}

        {/* Sleek chrome white/silver progress rail synced to animation clock */}
        <div
          aria-hidden="true"
          className="mt-5 h-[2px] w-64 overflow-hidden rounded-full bg-white/15 sm:mt-6 sm:w-72"
        >
          <div
            ref={progressBarRef}
            style={{ transform: "scaleX(0)" }}
            className={cn(
              "h-full w-full origin-left rounded-full will-change-transform",
              cfg.railFillClass,
            )}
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
              className={cn("text-xs font-medium tracking-wide", cfg.metaClass)}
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
