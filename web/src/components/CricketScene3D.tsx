import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { FlashEvent, OutcomeKind, ThemeId } from "../types";

export interface CricketScene3DProps {
  theme: ThemeId;
  flash: FlashEvent | null;
  lastBallKind?: OutcomeKind;
  className?: string;
}

interface ThemePalette {
  isLight: boolean;
  brand: string;
  focus: string;
  complement: string;
  wicket: string;
  four: string;
  six: string;
  extra: string;
  run: string;
  ink: string;
  surfaceStrong: string;
  leatherBase: string;
  leatherLight: string;
  leatherShadow: string;
  leatherStamp: string;
  seamCord: string;
  keyLight: string;
  rimLight: string;
  fillLight: string;
  hemiSky: string;
  hemiGround: string;
  orbMetalBase: string;
  ribbonGlassFill: string;
  ribbonEdgeTint: string;
  exposure: number;
}

interface FallbackHexMap {
  brand: string;
  focus: string;
  complement: string;
  wicket: string;
  four: string;
  six: string;
  extra: string;
  run: string;
  ink: string;
  surfaceStrong: string;
}

interface ShockwaveSlot {
  mesh: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>;
  active: boolean;
  age: number;
  duration: number;
  maxScale: number;
  delay: number;
  baseOpacity: number;
}

interface OrbitOrbSpec {
  mesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshPhysicalMaterial>;
  seamRing: THREE.Mesh<THREE.TorusGeometry, THREE.MeshStandardMaterial> | null;
  radiusX: number;
  radiusZ: number;
  tiltX: number;
  tiltZ: number;
  speed: number;
  phase: number;
  bobAmp: number;
  bobFreq: number;
  tintRole: "metal" | "brand" | "focus" | "complement" | "ink";
}

interface SceneResources {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  envRenderTarget: THREE.WebGLRenderTarget;
  heroGroup: THREE.Group;
  ballPulseGroup: THREE.Group;
  ballSpinGroup: THREE.Group;
  ballMat: THREE.MeshPhysicalMaterial;
  ballDiffuseTex: THREE.CanvasTexture;
  seamRidgeMat: THREE.MeshStandardMaterial;
  seamLipMat: THREE.MeshStandardMaterial;
  stitchInnerInst: THREE.InstancedMesh<
    THREE.CapsuleGeometry,
    THREE.MeshStandardMaterial
  >;
  stitchOuterInst: THREE.InstancedMesh<
    THREE.CapsuleGeometry,
    THREE.MeshStandardMaterial
  >;
  ribbonGroup: THREE.Group;
  ribbonMesh: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
  ribbonVeilMesh: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
  ribbonRimMat: THREE.MeshStandardMaterial;
  ribbonTex: THREE.CanvasTexture;
  wireRingA: THREE.Mesh<THREE.TorusGeometry, THREE.MeshStandardMaterial>;
  wireRingB: THREE.Mesh<THREE.TorusGeometry, THREE.MeshStandardMaterial>;
  orbs: OrbitOrbSpec[];
  horizonSphereMat: THREE.MeshPhysicalMaterial;
  horizonGlowMat: THREE.ShaderMaterial;
  horizonRimMat: THREE.MeshBasicMaterial;
  particles: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  particleBasePos: Float32Array;
  particleSeeds: Float32Array;
  particleMat: THREE.PointsMaterial;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  underGlowLight: THREE.PointLight;
  flashLight: THREE.PointLight;
  hemiLight: THREE.HemisphereLight;
  shockwaves: ShockwaveSlot[];
  palette: ThemePalette;
  maxAnisotropy: number;
}

const BALL_RADIUS = 1.08;
const RIBBON_RADIUS = 1.88;
const RIBBON_HEIGHT = 0.25;
const RIBBON_REPEATS = 2;
const RIBBON_TEXT = "LIVE EVERY BALL  •  KRIKBUZZ  •  MUMBAI VS PUNJAB  •  ";
const HORIZON_RADIUS = 3.4;
const PARTICLE_COUNT = 72;
const BASE_CAMERA_Z = 6.85;
const BASE_CAMERA_FOV = 36;

const THEME_FALLBACKS: Record<ThemeId, FallbackHexMap> = {
  "obsidian-silver": {
    brand: "#d4d4d8",
    focus: "#ffffff",
    complement: "#f4f4f5",
    wicket: "#27272a",
    four: "#d4d4d8",
    six: "#ffffff",
    extra: "#a1a1aa",
    run: "#d4d4d8",
    ink: "#fafafa",
    surfaceStrong: "#17171a",
  },
  "alabaster-silver": {
    brand: "#27272a",
    focus: "#09090b",
    complement: "#18181b",
    wicket: "#18181b",
    four: "#3f3f46",
    six: "#09090b",
    extra: "#71717a",
    run: "#52525b",
    ink: "#09090b",
    surfaceStrong: "#ffffff",
  },
  "sky-daylight": {
    brand: "#0369a1",
    focus: "#84cc16",
    complement: "#c2410c",
    wicket: "#be123c",
    four: "#0369a1",
    six: "#ea580c",
    extra: "#b45309",
    run: "#0284c7",
    ink: "#072238",
    surfaceStrong: "#ffffff",
  },
};

function sanitizeCssColor(raw: string, fallback: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  const rgbaMatch =
    /^rgba\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*[\d.]+\s*\)$/i.exec(
      trimmed,
    );
  if (rgbaMatch && rgbaMatch[1] && rgbaMatch[2] && rgbaMatch[3]) {
    return `rgb(${Math.round(Number(rgbaMatch[1]))}, ${Math.round(Number(rgbaMatch[2]))}, ${Math.round(Number(rgbaMatch[3]))})`;
  }
  return trimmed;
}

function makeColor(raw: string, fallback: string): THREE.Color {
  const color = new THREE.Color();
  try {
    color.set(sanitizeCssColor(raw, fallback));
  } catch {
    color.set(fallback);
  }
  return color;
}

function colorToRgba(color: THREE.Color, alpha: number): string {
  const r = Math.round(THREE.MathUtils.clamp(color.r, 0, 1) * 255);
  const g = Math.round(THREE.MathUtils.clamp(color.g, 0, 1) * 255);
  const b = Math.round(THREE.MathUtils.clamp(color.b, 0, 1) * 255);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function readThemePalette(theme: ThemeId): ThemePalette {
  const fb = THEME_FALLBACKS[theme];
  const styles =
    typeof window !== "undefined"
      ? window.getComputedStyle(document.documentElement)
      : null;

  const read = (cssVar: string, fallback: string): string => {
    const val = styles?.getPropertyValue(cssVar).trim() ?? "";
    return sanitizeCssColor(val, fallback);
  };

  const brand = read("--t-brand", fb.brand);
  const focus = read("--t-focus", fb.focus);
  const complement = read("--t-complement", fb.complement);
  const wicket = read("--t-wicket", fb.wicket);
  const four = read("--t-four", fb.four);
  const six = read("--t-six", fb.six);
  const extra = read("--t-extra", fb.extra);
  const run = read("--t-run", fb.run);
  const ink = read("--t-ink", fb.ink);
  const surfaceStrong = read("--t-surface-strong", fb.surfaceStrong);

  if (theme === "obsidian-silver") {
    return {
      isLight: false,
      brand,
      focus,
      complement,
      wicket,
      four,
      six,
      extra,
      run,
      ink,
      surfaceStrong,
      leatherBase: "#141416",
      leatherLight: "#343439",
      leatherShadow: "#050506",
      leatherStamp: "#d4d4d8",
      seamCord: "#26262a",
      keyLight: "#ffffff",
      rimLight: "#e4e4e7",
      fillLight: "#71717a",
      hemiSky: "#f4f4f5",
      hemiGround: "#18181b",
      orbMetalBase: "#c4c4ca",
      ribbonGlassFill: "rgba(20, 20, 23, 0.56)",
      ribbonEdgeTint: "#d4d4d8",
      exposure: 1.18,
    };
  }

  if (theme === "alabaster-silver") {
    return {
      isLight: true,
      brand,
      focus,
      complement,
      wicket,
      four,
      six,
      extra,
      run,
      ink,
      surfaceStrong,
      leatherBase: "#a60f1a",
      leatherLight: "#dc2636",
      leatherShadow: "#4a040a",
      leatherStamp: "#f5f5f4",
      seamCord: "#ffffff",
      keyLight: "#ffffff",
      rimLight: "#e4e4e7",
      fillLight: "#9a9aa2",
      hemiSky: "#d4d4d8",
      hemiGround: "#71717a",
      orbMetalBase: "#c4c4ca",
      ribbonGlassFill: "rgba(255, 255, 255, 0.54)",
      ribbonEdgeTint: "#3f3f46",
      exposure: 0.9,
    };
  }

  return {
    isLight: true,
    brand,
    focus,
    complement,
    wicket,
    four,
    six,
    extra,
    run,
    ink,
    surfaceStrong,
    leatherBase: "#0b4672",
    leatherLight: "#186ca3",
    leatherShadow: "#04223a",
    leatherStamp: "#d8f2ff",
    seamCord: "#072d4c",
    keyLight: "#ffffff",
    rimLight: "#7dd3fc",
    fillLight: "#fed7aa",
    hemiSky: "#e0f2fe",
    hemiGround: "#7db5d8",
    orbMetalBase: "#cbd5e1",
    ribbonGlassFill: "rgba(255, 255, 255, 0.56)",
    ribbonEdgeTint: brand,
    exposure: 1.06,
  };
}

function outcomeColorHex(kind: OutcomeKind | undefined, palette: ThemePalette): string {
  switch (kind) {
    case "four":
      return palette.four;
    case "six":
      return palette.six;
    case "wicket":
      return palette.wicket;
    case "extra":
      return palette.extra;
    case "run":
      return palette.run;
    default:
      return palette.focus;
  }
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createStudioEnvironment(
  renderer: THREE.WebGLRenderer,
): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#070b0d");

  const disposables: { dispose: () => void }[] = [];

  const addLightCard = (
    w: number,
    h: number,
    colorHex: string,
    intensity: number,
    pos: [number, number, number],
    lookAt: [number, number, number] = [0, 0, 0],
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const col = new THREE.Color(colorHex).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({
      color: col,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
    disposables.push(geo, mat);
  };

  // Luxury curved studio softboxes for crisp clearcoat specular ribbons
  addLightCard(11, 3.2, "#f4f8f5", 3.1, [-4.5, 6.2, 5.2]);
  addLightCard(2.6, 10, "#ddeee5", 2.8, [7.2, 2.2, 2.0]);
  addLightCard(3.2, 9.5, "#cbe0d5", 1.9, [-7.0, 0.8, -2.5]);
  addLightCard(14, 1.5, "#c7e4c5", 1.4, [0, -5.5, 4.5]);
  addLightCard(8.5, 4.5, "#e6eef0", 1.6, [0, 7.5, -5.5]);
  addLightCard(18, 0.65, "#9bb3a5", 0.9, [0, 0.2, -9.0]);

  const roomGeo = new THREE.SphereGeometry(14, 24, 16);
  const roomMat = new THREE.MeshBasicMaterial({
    color: "#151d1b",
    side: THREE.BackSide,
  });
  envScene.add(new THREE.Mesh(roomGeo, roomMat));
  disposables.push(roomGeo, roomMat);

  const rt = pmrem.fromScene(envScene, 0.032);
  for (const d of disposables) {
    d.dispose();
  }
  pmrem.dispose();
  return rt;
}

function createLeatherMaps(): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;
  const rng = mulberry32(4217);

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext("2d");

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rctx = roughCanvas.getContext("2d");

  if (bctx && rctx) {
    bctx.fillStyle = "#808080";
    bctx.fillRect(0, 0, w, h);
    rctx.fillStyle = "#d9d9d9";
    rctx.fillRect(0, 0, w, h);

    // Fine pebble grain for authentic match-ball leather
    for (let i = 0; i < 16000; i += 1) {
      const x = rng() * w;
      const y = rng() * h;
      const r = 0.7 + rng() * 1.9;
      const val = Math.floor(110 + rng() * 44);
      bctx.fillStyle = `rgba(${val},${val},${val},0.22)`;
      bctx.beginPath();
      bctx.arc(x, y, r, 0, Math.PI * 2);
      bctx.fill();

      const rv = Math.floor(204 + rng() * 46);
      rctx.fillStyle = `rgba(${rv},${rv},${rv},0.18)`;
      rctx.beginPath();
      rctx.arc(x, y, r * 1.2, 0, Math.PI * 2);
      rctx.fill();
    }

    // Subtle quarter-panel hairline creases perpendicular to seam
    for (const qx of [w * 0.25, w * 0.75]) {
      bctx.fillStyle = "rgba(64,64,64,0.22)";
      bctx.fillRect(qx - 1, 0, 2, h);
    }

    // Recessed center equatorial seam groove
    const midY = h * 0.5;
    const groove = bctx.createLinearGradient(0, midY - 22, 0, midY + 22);
    groove.addColorStop(0, "rgba(128,128,128,0)");
    groove.addColorStop(0.28, "rgba(60,60,60,0.65)");
    groove.addColorStop(0.5, "rgba(22,22,22,0.95)");
    groove.addColorStop(0.72, "rgba(60,60,60,0.65)");
    groove.addColorStop(1, "rgba(128,128,128,0)");
    bctx.fillStyle = groove;
    bctx.fillRect(0, midY - 22, w, 44);

    // Slightly rougher leather inside seam channel
    const rGroove = rctx.createLinearGradient(0, midY - 24, 0, midY + 24);
    rGroove.addColorStop(0, "rgba(255,255,255,0)");
    rGroove.addColorStop(0.5, "rgba(255,255,255,0.85)");
    rGroove.addColorStop(1, "rgba(255,255,255,0)");
    rctx.fillStyle = rGroove;
    rctx.fillRect(0, midY - 24, w, 48);

    // Subtle embossed stitch dimples flanking the equator
    const stitchCount = 96;
    const rowOffsets = [-16, -7, 7, 16];
    bctx.fillStyle = "rgba(215,215,215,0.55)";
    for (const ry of rowOffsets) {
      for (let i = 0; i < stitchCount; i += 1) {
        const sx = (i / stitchCount) * w + (Math.abs(ry) > 10 ? 4 : 0);
        bctx.fillRect(sx, midY + ry - 1.2, 5.5, 2.4);
      }
    }
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.colorSpace = THREE.NoColorSpace;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.colorSpace = THREE.NoColorSpace;

  return { bumpMap, roughnessMap };
}

function createBallDiffuseTexture(
  palette: ThemePalette,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const baseCol = makeColor(palette.leatherBase, "#18211c");
    const lightCol = makeColor(palette.leatherLight, "#33423a");
    const shadowCol = makeColor(palette.leatherShadow, "#070a08");
    const focusCol = makeColor(palette.focus, "#92bd74");
    const brandCol = makeColor(palette.brand, "#a5bb9d");
    const stampCol = makeColor(palette.leatherStamp, "#a5bb9d");

    // Rich vertical leather gradient with subtle patina on both hemispheres
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0.0, colorToRgba(shadowCol, 1));
    bg.addColorStop(0.24, colorToRgba(lightCol, 1));
    bg.addColorStop(0.46, colorToRgba(baseCol, 1));
    bg.addColorStop(0.5, colorToRgba(shadowCol, 1));
    bg.addColorStop(0.54, colorToRgba(baseCol, 1));
    bg.addColorStop(0.76, colorToRgba(lightCol, 1));
    bg.addColorStop(1.0, colorToRgba(shadowCol, 1));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle organic sheen variation across panels
    const rng = mulberry32(9001);
    for (let i = 0; i < 6500; i += 1) {
      const x = rng() * w;
      const y = rng() * h;
      const r = 0.8 + rng() * 2.4;
      const isHighlight = rng() > 0.48;
      ctx.fillStyle = isHighlight
        ? colorToRgba(lightCol, 0.08 + rng() * 0.07)
        : colorToRgba(shadowCol, 0.08 + rng() * 0.09);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center equatorial dark seam recess
    const midY = h * 0.5;
    const seamBand = ctx.createLinearGradient(0, midY - 22, 0, midY + 22);
    seamBand.addColorStop(0, "rgba(0,0,0,0)");
    seamBand.addColorStop(0.28, colorToRgba(shadowCol, 0.65));
    seamBand.addColorStop(0.5, colorToRgba(shadowCol, 0.94));
    seamBand.addColorStop(0.72, colorToRgba(shadowCol, 0.65));
    seamBand.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = seamBand;
    ctx.fillRect(0, midY - 22, w, 44);

    // Hairline painted accent along seam groove
    ctx.fillStyle = colorToRgba(focusCol, 0.22);
    ctx.fillRect(0, midY - 1.5, w, 3);

    // Procedural dashed stitched seam marks in theme focus/brand colors
    const innerCount = 96;
    const outerCount = 80;
    const drawStitchRow = (
      count: number,
      offsetY: number,
      color: THREE.Color,
      dashW: number,
      dashH: number,
      alpha: number,
    ) => {
      ctx.fillStyle = colorToRgba(color, alpha);
      for (let i = 0; i < count; i += 1) {
        const x = (i / count) * w;
        ctx.save();
        ctx.translate(x + dashW * 0.5, midY + offsetY);
        ctx.rotate(offsetY < 0 ? 0.14 : -0.14);
        ctx.fillRect(-dashW * 0.5, -dashH * 0.5, dashW, dashH);
        ctx.restore();
      }
    };

    drawStitchRow(innerCount, -6.5, focusCol, 6.2, 2.2, 0.92);
    drawStitchRow(innerCount, 6.5, focusCol, 6.2, 2.2, 0.92);
    drawStitchRow(outerCount, -15.5, brandCol, 5.2, 1.9, 0.78);
    drawStitchRow(outerCount, 15.5, brandCol, 5.2, 1.9, 0.78);

    // Subtle luxury foil crest stamp on opposite cheeks of the leather
    const drawCrest = (cx: number, cy: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = colorToRgba(stampCol, 0.22);
      ctx.fillStyle = colorToRgba(stampCol, 0.22);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = colorToRgba(focusCol, 0.18);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = '700 13px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("KB", 0, -2);
      ctx.font = '600 6.5px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.fillText("MATCH", 0, 10);
      ctx.restore();
    };

    drawCrest(w * 0.22, h * 0.27);
    drawCrest(w * 0.72, h * 0.73);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createRibbonTexture(
  palette: ThemePalette,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 2048;
  const h = 192;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.clearRect(0, 0, w, h);

    const inkCol = makeColor(palette.ink, "#e8ece9");
    const brandCol = makeColor(palette.brand, "#a5bb9d");
    const focusCol = makeColor(palette.focus, "#92bd74");

    // Translucent frosted glass band
    const glassGrad = ctx.createLinearGradient(0, 0, 0, h);
    if (palette.isLight) {
      glassGrad.addColorStop(0.0, "rgba(255, 255, 255, 0.78)");
      glassGrad.addColorStop(0.25, "rgba(235, 246, 255, 0.62)");
      glassGrad.addColorStop(0.55, "rgba(255, 255, 255, 0.50)");
      glassGrad.addColorStop(1.0, "rgba(219, 240, 255, 0.72)");
    } else {
      glassGrad.addColorStop(0.0, colorToRgba(brandCol, 0.24));
      glassGrad.addColorStop(0.14, palette.ribbonGlassFill);
      glassGrad.addColorStop(0.5, colorToRgba(inkCol, 0.08));
      glassGrad.addColorStop(0.86, palette.ribbonGlassFill);
      glassGrad.addColorStop(1.0, colorToRgba(focusCol, 0.20));
    }
    ctx.fillStyle = glassGrad;
    ctx.fillRect(0, 0, w, h);

    // Delicate diagonal frosted sheen streaks
    const streakGrad = ctx.createLinearGradient(0, 0, w, 0);
    streakGrad.addColorStop(0, "rgba(255,255,255,0)");
    streakGrad.addColorStop(0.22, colorToRgba(inkCol, palette.isLight ? 0.18 : 0.09));
    streakGrad.addColorStop(0.5, "rgba(255,255,255,0)");
    streakGrad.addColorStop(0.76, colorToRgba(brandCol, palette.isLight ? 0.16 : 0.12));
    streakGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = streakGrad;
    ctx.fillRect(0, 0, w, h);

    // Crisp hairline top and bottom borders
    ctx.fillStyle = colorToRgba(brandCol, palette.isLight ? 0.55 : 0.58);
    ctx.fillRect(0, 0, w, 7);
    ctx.fillRect(0, h - 7, w, 7);

    ctx.fillStyle = colorToRgba(inkCol, palette.isLight ? 0.24 : 0.34);
    ctx.fillRect(0, 12, w, 2.5);
    ctx.fillRect(0, h - 14.5, w, 2.5);

    // Scale X so glyphs keep true 1:1 natural proportions on the cylinder UV map
    const tileWorldWidth = (Math.PI * 2 * RIBBON_RADIUS) / RIBBON_REPEATS;
    const tileWorldAspect = tileWorldWidth / RIBBON_HEIGHT;
    const canvasAspect = w / h;
    const scaleX = canvasAspect / tileWorldAspect;
    const virtualW = w / scaleX;

    ctx.save();
    ctx.scale(scaleX, 1);

    let fontPx = 92;
    ctx.font = `700 ${fontPx}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    const chars = Array.from(RIBBON_TEXT);
    const rawWidths = chars.map((ch) => ctx.measureText(ch).width);
    const initialSum = rawWidths.reduce((acc, cw) => acc + cw, 0);
    const maxAllowedSum = virtualW * 0.88;
    let glyphWidths = rawWidths;
    if (initialSum > maxAllowedSum && initialSum > 0) {
      fontPx = Math.max(48, Math.floor((fontPx * maxAllowedSum) / initialSum));
      ctx.font = `700 ${fontPx}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      glyphWidths = chars.map((ch) => ctx.measureText(ch).width);
    }
    const rawSum = glyphWidths.reduce((acc, cw) => acc + cw, 0);
    const extraSpace = Math.max(0, virtualW - rawSum);
    const tracking = extraSpace / Math.max(1, chars.length);

    let cursorX = tracking * 0.5;
    for (let i = 0; i < chars.length; i += 1) {
      const ch = chars[i] ?? "";
      const cw = glyphWidths[i] ?? 0;
      if (ch === "•") {
        ctx.fillStyle = colorToRgba(focusCol, palette.isLight ? 0.96 : 0.95);
        ctx.beginPath();
        ctx.arc(cursorX + cw * 0.5, h * 0.51, 13, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = colorToRgba(inkCol, palette.isLight ? 0.9 : 0.94);
        ctx.fillText(ch, cursorX, h * 0.525);
      }
      cursorX += cw + tracking;
    }

    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(RIBBON_REPEATS, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSoftDotTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      0,
      size * 0.5,
      size * 0.5,
      size * 0.5,
    );
    grad.addColorStop(0.0, "rgba(255,255,255,1)");
    grad.addColorStop(0.28, "rgba(255,255,255,0.75)");
    grad.addColorStop(0.62, "rgba(255,255,255,0.22)");
    grad.addColorStop(1.0, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSeamStitches(
  count: number,
  radius: number,
  yOffset: number,
  tiltAngle: number,
  geo: THREE.CapsuleGeometry,
  mat: THREE.MeshStandardMaterial,
): THREE.InstancedMesh<THREE.CapsuleGeometry, THREE.MeshStandardMaterial> {
  const inst = new THREE.InstancedMesh(geo, mat, count * 2);
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  const tangent = new THREE.Vector3();
  const radial = new THREE.Vector3();
  const bitangent = new THREE.Vector3();
  const basis = new THREE.Matrix4();

  let index = 0;
  for (const side of [-1, 1] as const) {
    const phaseShift = side > 0 ? Math.PI / count : 0;
    for (let i = 0; i < count; i += 1) {
      const theta = (i / count) * Math.PI * 2 + phaseShift;
      const cx = Math.cos(theta) * radius;
      const cz = Math.sin(theta) * radius;
      const cy = side * yOffset;

      radial.set(cx, cy, cz).normalize();
      tangent.set(-Math.sin(theta), 0, Math.cos(theta)).normalize();
      bitangent.crossVectors(radial, tangent).normalize();

      // Angle stitch along seam like a hand-sewn match cricket ball
      const angle = side * tiltAngle;
      const dir = tangent
        .clone()
        .multiplyScalar(Math.cos(angle))
        .addScaledVector(bitangent, Math.sin(angle))
        .normalize();
      const perp = bitangent.clone().crossVectors(radial, dir).normalize();

      basis.makeBasis(perp, dir, radial);
      dummy.position.set(cx, cy, cz);
      dummy.quaternion.setFromRotationMatrix(basis);
      if (Number.isNaN(dummy.quaternion.x)) {
        dummy.quaternion.setFromUnitVectors(up, radial);
      }
      dummy.updateMatrix();
      inst.setMatrixAt(index, dummy.matrix);
      index += 1;
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.renderOrder = 2;
  return inst;
}

function updateParticleColors(
  particles: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>,
  palette: ThemePalette,
): void {
  const colorAttr = particles.geometry.getAttribute("color");
  if (!(colorAttr instanceof THREE.BufferAttribute)) return;

  const brandCol = makeColor(palette.brand, "#a5bb9d");
  const focusCol = makeColor(palette.focus, "#92bd74");
  const inkCol = makeColor(palette.ink, "#e8ece9");

  for (let i = 0; i < colorAttr.count; i += 1) {
    const slot = i % 5;
    const chosen = slot === 0 ? focusCol : slot < 3 ? brandCol : inkCol;
    colorAttr.setXYZ(i, chosen.r, chosen.g, chosen.b);
  }
  colorAttr.needsUpdate = true;
}

function updateOrbMaterials(orbs: OrbitOrbSpec[], palette: ThemePalette): void {
  const metalCol = makeColor(palette.orbMetalBase, "#8e9f95");
  const brandCol = makeColor(palette.brand, "#a5bb9d");
  const focusCol = makeColor(palette.focus, "#92bd74");
  const compCol = makeColor(palette.complement, "#d8e5d2");
  const inkCol = makeColor(palette.ink, "#e8ece9");

  for (const spec of orbs) {
    let base: THREE.Color;
    switch (spec.tintRole) {
      case "brand":
        base = brandCol.clone().lerp(metalCol, 0.25);
        break;
      case "focus":
        base = focusCol.clone().lerp(metalCol, 0.2);
        break;
      case "complement":
        base = compCol.clone().lerp(metalCol, 0.28);
        break;
      case "ink":
        base = inkCol.clone().lerp(metalCol, 0.35);
        break;
      default:
        base = metalCol.clone();
    }
    spec.mesh.material.color.copy(base);
    spec.mesh.material.emissive.copy(base);
    spec.mesh.material.emissiveIntensity = palette.isLight ? 0.08 : 0.14;
    if (spec.seamRing) {
      spec.seamRing.material.color.copy(focusCol);
      spec.seamRing.material.emissive.copy(focusCol);
      spec.seamRing.material.emissiveIntensity = palette.isLight ? 0.18 : 0.42;
    }
  }
}

function applyThemeToResources(
  res: SceneResources,
  palette: ThemePalette,
  regenerateTextures = true,
): void {
  res.palette = palette;
  res.renderer.toneMappingExposure = palette.exposure;

  if (regenerateTextures) {
    const nextBallTex = createBallDiffuseTexture(palette, res.maxAnisotropy);
    const oldBallTex = res.ballDiffuseTex;
    res.ballDiffuseTex = nextBallTex;
    res.ballMat.map = nextBallTex;
    oldBallTex.dispose();
  }
  res.ballMat.emissive.copy(makeColor(palette.leatherBase, "#18211c"));
  res.ballMat.emissiveIntensity = palette.isLight ? 0.12 : 0.08;
  res.ballMat.envMapIntensity = palette.isLight ? 1.1 : 1.48;
  res.ballMat.needsUpdate = true;

  const seamCordCol = makeColor(palette.seamCord, "#101713");
  res.seamRidgeMat.color.copy(seamCordCol);
  res.seamLipMat.color.copy(makeColor(palette.leatherBase, "#18211c"));

  const focusCol = makeColor(palette.focus, "#92bd74");
  const brandCol = makeColor(palette.brand, "#a5bb9d");
  const inkCol = makeColor(palette.ink, "#e8ece9");

  res.stitchInnerInst.material.color.copy(focusCol);
  res.stitchInnerInst.material.emissive.copy(focusCol);
  res.stitchInnerInst.material.emissiveIntensity = palette.isLight ? 0.16 : 0.42;

  res.stitchOuterInst.material.color.copy(brandCol);
  res.stitchOuterInst.material.emissive.copy(brandCol);
  res.stitchOuterInst.material.emissiveIntensity = palette.isLight ? 0.12 : 0.3;

  // Ribbon frosted glass band texture
  if (regenerateTextures) {
    const nextRibbonTex = createRibbonTexture(palette, res.maxAnisotropy);
    const oldRibbonTex = res.ribbonTex;
    res.ribbonTex = nextRibbonTex;
    res.ribbonMesh.material.map = nextRibbonTex;
    oldRibbonTex.dispose();
  }
  res.ribbonMesh.material.opacity = palette.isLight ? 0.96 : 0.92;
  res.ribbonMesh.material.needsUpdate = true;

  res.ribbonVeilMesh.material.color.copy(
    makeColor(palette.surfaceStrong, "#111713"),
  );
  res.ribbonVeilMesh.material.opacity = palette.isLight ? 0.24 : 0.34;
  res.ribbonRimMat.color.copy(brandCol);
  res.ribbonRimMat.emissive.copy(brandCol);
  res.ribbonRimMat.emissiveIntensity = palette.isLight ? 0.12 : 0.38;

  // Orbital wire rings & mini delivery orbs
  res.wireRingA.material.color.copy(inkCol);
  res.wireRingA.material.emissive.copy(brandCol);
  res.wireRingA.material.emissiveIntensity = palette.isLight ? 0.1 : 0.28;
  res.wireRingA.material.opacity = palette.isLight ? 0.34 : 0.38;

  res.wireRingB.material.color.copy(brandCol);
  res.wireRingB.material.emissive.copy(focusCol);
  res.wireRingB.material.emissiveIntensity = palette.isLight ? 0.08 : 0.2;
  res.wireRingB.material.opacity = palette.isLight ? 0.22 : 0.24;

  updateOrbMaterials(res.orbs, palette);

  // Horizon planet sphere + Fresnel luminous atmospheric rim
  res.horizonSphereMat.color.copy(makeColor(palette.surfaceStrong, "#111713"));
  res.horizonSphereMat.opacity = palette.isLight ? 0.28 : 0.84;
  res.horizonSphereMat.emissive.copy(brandCol);
  res.horizonSphereMat.emissiveIntensity = palette.isLight ? 0.05 : 0.08;

  const glowColorUniform = res.horizonGlowMat.uniforms["uGlowColor"];
  const rimAccentUniform = res.horizonGlowMat.uniforms["uAccentColor"];
  const intensityUniform = res.horizonGlowMat.uniforms["uIntensity"];
  if (glowColorUniform) glowColorUniform.value = brandCol.clone();
  if (rimAccentUniform) rimAccentUniform.value = focusCol.clone();
  if (intensityUniform) intensityUniform.value = palette.isLight ? 0.42 : 0.92;
  res.horizonGlowMat.blending = palette.isLight
    ? THREE.NormalBlending
    : THREE.AdditiveBlending;
  res.horizonGlowMat.needsUpdate = true;

  res.horizonRimMat.color.copy(brandCol.clone().lerp(focusCol, 0.35));
  res.horizonRimMat.opacity = palette.isLight ? 0.42 : 0.68;

  // Ambient dust particles
  updateParticleColors(res.particles, palette);
  res.particleMat.opacity = palette.isLight ? 0.5 : 0.68;
  res.particleMat.blending = palette.isLight
    ? THREE.NormalBlending
    : THREE.AdditiveBlending;
  res.particleMat.needsUpdate = true;

  // Studio lights
  res.keyLight.color.copy(makeColor(palette.keyLight, "#f3f7f4"));
  res.keyLight.intensity = palette.isLight ? 2.4 : 2.9;
  res.rimLight.color.copy(makeColor(palette.rimLight, "#d8e5d2"));
  res.rimLight.intensity = palette.isLight ? 1.8 : 2.85;
  res.fillLight.color.copy(makeColor(palette.fillLight, "#a5bb9d"));
  res.fillLight.intensity = palette.isLight ? 1.15 : 1.35;
  res.underGlowLight.color.copy(brandCol.clone().lerp(focusCol, 0.3));
  res.underGlowLight.intensity = palette.isLight ? 1.4 : 3.4;
  res.hemiLight.color.copy(makeColor(palette.hemiSky, "#c9d8cd"));
  res.hemiLight.groundColor.copy(makeColor(palette.hemiGround, "#0a100c"));
  res.hemiLight.intensity = palette.isLight ? 1.15 : 0.72;
}

function buildSceneResources(
  canvas: HTMLCanvasElement,
  initialTheme: ThemeId,
): SceneResources {
  const palette = readThemePalette(initialTheme);
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = palette.exposure;

  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const envRenderTarget = createStudioEnvironment(renderer);

  const scene = new THREE.Scene();
  scene.environment = envRenderTarget.texture;

  const camera = new THREE.PerspectiveCamera(BASE_CAMERA_FOV, 1, 0.1, 60);
  camera.position.set(0, 0.14, BASE_CAMERA_Z);
  camera.lookAt(0, -0.1, 0);

  // Studio lighting rig
  const hemiLight = new THREE.HemisphereLight(
    makeColor(palette.hemiSky, "#c9d8cd"),
    makeColor(palette.hemiGround, "#0a100c"),
    0.72,
  );
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(
    makeColor(palette.keyLight, "#f3f7f4"),
    2.9,
  );
  keyLight.position.set(-4.2, 5.2, 5.8);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(
    makeColor(palette.rimLight, "#d8e5d2"),
    2.85,
  );
  rimLight.position.set(5.4, 2.8, -3.6);
  scene.add(rimLight);

  const fillLight = new THREE.DirectionalLight(
    makeColor(palette.fillLight, "#a5bb9d"),
    1.35,
  );
  fillLight.position.set(-4.6, -2.4, 2.8);
  scene.add(fillLight);

  const underGlowLight = new THREE.PointLight(
    makeColor(palette.brand, "#a5bb9d"),
    3.4,
    9.5,
    1.8,
  );
  underGlowLight.position.set(0, -2.15, 0.85);
  scene.add(underGlowLight);

  const flashLight = new THREE.PointLight(
    makeColor(palette.focus, "#92bd74"),
    0,
    9.0,
    1.6,
  );
  flashLight.position.set(0.4, 0.6, 3.2);
  scene.add(flashLight);

  // Root hero group driven by pointer parallax
  const heroGroup = new THREE.Group();
  heroGroup.position.set(0, 0.1, 0);
  scene.add(heroGroup);

  // Ball assembly: dramatic ~24 deg seam-up presentation angle
  const ballPulseGroup = new THREE.Group();
  heroGroup.add(ballPulseGroup);

  const ballYawGroup = new THREE.Group();
  ballYawGroup.rotation.y = 0.28;
  ballPulseGroup.add(ballYawGroup);

  const ballTiltGroup = new THREE.Group();
  // Seam lies in local XZ plane (+Y normal); tilt ~24 deg off vertical
  ballTiltGroup.rotation.set(0.16, 0, -(Math.PI / 2 - 0.42));
  ballYawGroup.add(ballTiltGroup);

  const ballSpinGroup = new THREE.Group();
  ballTiltGroup.add(ballSpinGroup);

  const { bumpMap, roughnessMap } = createLeatherMaps();
  const ballDiffuseTex = createBallDiffuseTexture(palette, maxAnisotropy);

  const ballGeo = new THREE.SphereGeometry(BALL_RADIUS, 64, 64);
  const ballMat = new THREE.MeshPhysicalMaterial({
    map: ballDiffuseTex,
    bumpMap,
    bumpScale: 0.022,
    roughnessMap,
    roughness: 0.3,
    metalness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
    reflectivity: 0.92,
    envMapIntensity: 1.48,
  });
  const ballMesh = new THREE.Mesh(ballGeo, ballMat);
  ballSpinGroup.add(ballMesh);

  // Double raised stitched seam ridges wrapping equatorially
  const seamRidgeMat = new THREE.MeshStandardMaterial({
    color: makeColor(palette.seamCord, "#101713"),
    roughness: 0.44,
    metalness: 0.18,
  });
  const seamLipMat = new THREE.MeshStandardMaterial({
    color: makeColor(palette.leatherBase, "#18211c"),
    roughness: 0.36,
    metalness: 0.24,
  });

  const ridgeGeo = new THREE.TorusGeometry(BALL_RADIUS + 0.004, 0.0155, 16, 128);
  const lipGeo = new THREE.TorusGeometry(BALL_RADIUS + 0.001, 0.009, 12, 128);
  for (const offset of [-0.024, 0.024]) {
    const ridge = new THREE.Mesh(ridgeGeo, seamRidgeMat);
    ridge.rotation.x = Math.PI / 2;
    ridge.position.y = offset;
    ballSpinGroup.add(ridge);
  }
  for (const offset of [-0.056, 0.056]) {
    const lip = new THREE.Mesh(lipGeo, seamLipMat);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = offset;
    ballSpinGroup.add(lip);
  }

  // 3D instanced stitches in theme focus (inner rows) & brand (outer rows)
  const stitchInnerGeo = new THREE.CapsuleGeometry(0.0068, 0.026, 4, 8);
  const stitchInnerMat = new THREE.MeshStandardMaterial({
    color: makeColor(palette.focus, "#92bd74"),
    emissive: makeColor(palette.focus, "#92bd74"),
    emissiveIntensity: 0.42,
    roughness: 0.38,
    metalness: 0.15,
  });
  const stitchInnerInst = buildSeamStitches(
    72,
    BALL_RADIUS + 0.019,
    0.024,
    0.22,
    stitchInnerGeo,
    stitchInnerMat,
  );
  ballSpinGroup.add(stitchInnerInst);

  const stitchOuterGeo = new THREE.CapsuleGeometry(0.0056, 0.022, 4, 8);
  const stitchOuterMat = new THREE.MeshStandardMaterial({
    color: makeColor(palette.brand, "#a5bb9d"),
    emissive: makeColor(palette.brand, "#a5bb9d"),
    emissiveIntensity: 0.3,
    roughness: 0.42,
    metalness: 0.18,
  });
  const stitchOuterInst = buildSeamStitches(
    64,
    BALL_RADIUS + 0.013,
    0.058,
    -0.18,
    stitchOuterGeo,
    stitchOuterMat,
  );
  ballSpinGroup.add(stitchOuterInst);

  // Iconic orbiting frosted glass ribbon ring
  const ribbonGroup = new THREE.Group();
  ribbonGroup.rotation.set(0.36, 0.24, -0.18);
  heroGroup.add(ribbonGroup);

  const ribbonTex = createRibbonTexture(palette, maxAnisotropy);
  const ribbonGeo = new THREE.CylinderGeometry(
    RIBBON_RADIUS,
    RIBBON_RADIUS,
    RIBBON_HEIGHT,
    96,
    1,
    true,
  );
  const ribbonMat = new THREE.MeshBasicMaterial({
    map: ribbonTex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbonMesh.renderOrder = 4;
  ribbonGroup.add(ribbonMesh);

  // Subtle smoked backing cylinder for frosted glass thickness
  const ribbonVeilGeo = new THREE.CylinderGeometry(
    RIBBON_RADIUS - 0.012,
    RIBBON_RADIUS - 0.012,
    RIBBON_HEIGHT - 0.006,
    96,
    1,
    true,
  );
  const ribbonVeilMat = new THREE.MeshBasicMaterial({
    color: makeColor(palette.surfaceStrong, "#111713"),
    transparent: true,
    opacity: 0.34,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const ribbonVeilMesh = new THREE.Mesh(ribbonVeilGeo, ribbonVeilMat);
  ribbonVeilMesh.renderOrder = 1;
  ribbonGroup.add(ribbonVeilMesh);

  // Delicate hairline bevel edges on ribbon top & bottom
  const ribbonRimGeo = new THREE.TorusGeometry(RIBBON_RADIUS, 0.0046, 10, 128);
  const ribbonRimMat = new THREE.MeshStandardMaterial({
    color: makeColor(palette.brand, "#a5bb9d"),
    emissive: makeColor(palette.brand, "#a5bb9d"),
    emissiveIntensity: 0.38,
    metalness: 0.9,
    roughness: 0.2,
  });
  for (const rimY of [-RIBBON_HEIGHT * 0.5, RIBBON_HEIGHT * 0.5]) {
    const rim = new THREE.Mesh(ribbonRimGeo, ribbonRimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = rimY;
    ribbonGroup.add(rim);
  }

  // Razor-thin orbital wire rings
  const wireRingAGeo = new THREE.TorusGeometry(2.28, 0.0072, 10, 128);
  const wireRingAMat = new THREE.MeshStandardMaterial({
    color: makeColor(palette.ink, "#e8ece9"),
    emissive: makeColor(palette.brand, "#a5bb9d"),
    emissiveIntensity: 0.28,
    metalness: 0.95,
    roughness: 0.16,
    transparent: true,
    opacity: 0.38,
  });
  const wireRingA = new THREE.Mesh(wireRingAGeo, wireRingAMat);
  wireRingA.rotation.set(1.26, -0.22, 0.42);
  heroGroup.add(wireRingA);

  const wireRingBGeo = new THREE.TorusGeometry(2.58, 0.0055, 8, 128);
  const wireRingBMat = new THREE.MeshStandardMaterial({
    color: makeColor(palette.brand, "#a5bb9d"),
    emissive: makeColor(palette.focus, "#92bd74"),
    emissiveIntensity: 0.2,
    metalness: 0.92,
    roughness: 0.2,
    transparent: true,
    opacity: 0.24,
  });
  const wireRingB = new THREE.Mesh(wireRingBGeo, wireRingBMat);
  wireRingB.rotation.set(1.04, 0.58, -0.34);
  wireRingB.scale.set(1.06, 0.94, 1);
  heroGroup.add(wireRingB);

  // 5 floating glossy metallic mini delivery orbs
  const orbConfigs: Array<{
    size: number;
    radiusX: number;
    radiusZ: number;
    tiltX: number;
    tiltZ: number;
    speed: number;
    phase: number;
    bobAmp: number;
    bobFreq: number;
    withSeam: boolean;
    tintRole: OrbitOrbSpec["tintRole"];
  }> = [
    {
      size: 0.128,
      radiusX: 2.28,
      radiusZ: 2.08,
      tiltX: 0.34,
      tiltZ: -0.24,
      speed: 0.34,
      phase: 0.65,
      bobAmp: 0.09,
      bobFreq: 1.35,
      withSeam: true,
      tintRole: "brand",
    },
    {
      size: 0.098,
      radiusX: 2.52,
      radiusZ: 2.16,
      tiltX: -0.46,
      tiltZ: 0.38,
      speed: -0.26,
      phase: 2.45,
      bobAmp: 0.11,
      bobFreq: 1.15,
      withSeam: true,
      tintRole: "focus",
    },
    {
      size: 0.078,
      radiusX: 2.12,
      radiusZ: 2.24,
      tiltX: 0.58,
      tiltZ: 0.18,
      speed: 0.42,
      phase: 4.1,
      bobAmp: 0.08,
      bobFreq: 1.6,
      withSeam: false,
      tintRole: "ink",
    },
    {
      size: 0.11,
      radiusX: 2.66,
      radiusZ: 2.38,
      tiltX: -0.28,
      tiltZ: -0.42,
      speed: 0.21,
      phase: 5.2,
      bobAmp: 0.12,
      bobFreq: 0.95,
      withSeam: false,
      tintRole: "complement",
    },
    {
      size: 0.068,
      radiusX: 1.98,
      radiusZ: 1.92,
      tiltX: 0.72,
      tiltZ: -0.52,
      speed: -0.48,
      phase: 1.55,
      bobAmp: 0.07,
      bobFreq: 1.9,
      withSeam: false,
      tintRole: "metal",
    },
  ];

  const orbs: OrbitOrbSpec[] = orbConfigs.map((cfg) => {
    const geo = new THREE.SphereGeometry(cfg.size, 32, 32);
    const mat = new THREE.MeshPhysicalMaterial({
      color: makeColor(palette.orbMetalBase, "#8e9f95"),
      metalness: 0.88,
      roughness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.5,
    });
    const mesh = new THREE.Mesh(geo, mat);
    let seamRing: THREE.Mesh<THREE.TorusGeometry, THREE.MeshStandardMaterial> | null =
      null;
    if (cfg.withSeam) {
      const sGeo = new THREE.TorusGeometry(cfg.size + 0.002, cfg.size * 0.07, 8, 48);
      const sMat = new THREE.MeshStandardMaterial({
        color: makeColor(palette.focus, "#92bd74"),
        emissive: makeColor(palette.focus, "#92bd74"),
        emissiveIntensity: 0.42,
        roughness: 0.35,
        metalness: 0.35,
      });
      seamRing = new THREE.Mesh(sGeo, sMat);
      seamRing.rotation.set(0.42, 0.25, 0.55);
      mesh.add(seamRing);
    }
    heroGroup.add(mesh);
    return {
      mesh,
      seamRing,
      radiusX: cfg.radiusX,
      radiusZ: cfg.radiusZ,
      tiltX: cfg.tiltX,
      tiltZ: cfg.tiltZ,
      speed: cfg.speed,
      phase: cfg.phase,
      bobAmp: cfg.bobAmp,
      bobFreq: cfg.bobFreq,
      tintRole: cfg.tintRole,
    };
  });

  // Subtle planetary stadium horizon sphere peeking from the bottom edge
  const horizonGroup = new THREE.Group();
  horizonGroup.position.set(0, -4.92, -0.95);
  scene.add(horizonGroup);

  const horizonGeo = new THREE.SphereGeometry(HORIZON_RADIUS, 72, 48);
  const horizonSphereMat = new THREE.MeshPhysicalMaterial({
    color: makeColor(palette.surfaceStrong, "#111713"),
    roughness: 0.58,
    metalness: 0.24,
    transparent: true,
    opacity: 0.84,
    envMapIntensity: 0.6,
  });
  const horizonSphere = new THREE.Mesh(horizonGeo, horizonSphereMat);
  horizonGroup.add(horizonSphere);

  // Fresnel atmospheric rim glow shell around the planetary horizon
  const horizonGlowGeo = new THREE.SphereGeometry(HORIZON_RADIUS + 0.06, 72, 48);
  const horizonGlowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uGlowColor: { value: makeColor(palette.brand, "#a5bb9d") },
      uAccentColor: { value: makeColor(palette.focus, "#92bd74") },
      uIntensity: { value: 0.92 },
    },
    vertexShader: `
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uGlowColor;
      uniform vec3 uAccentColor;
      uniform float uIntensity;
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndotv = clamp(dot(normalize(vNormalWorld), viewDir), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 3.4);
        float topMask = smoothstep(-0.35, 0.98, normalize(vNormalWorld).y);
        vec3 col = mix(uGlowColor, uAccentColor, smoothstep(0.65, 1.0, fresnel) * 0.55);
        float alpha = fresnel * topMask * uIntensity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const horizonGlow = new THREE.Mesh(horizonGlowGeo, horizonGlowMat);
  horizonGlow.renderOrder = 2;
  horizonGroup.add(horizonGlow);

  // Crisp luminous rim hairline along the crest of the stadium horizon
  const horizonRimGeo = new THREE.TorusGeometry(HORIZON_RADIUS + 0.015, 0.011, 10, 140);
  const horizonRimMat = new THREE.MeshBasicMaterial({
    color: makeColor(palette.brand, "#a5bb9d"),
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  const horizonRim = new THREE.Mesh(horizonRimGeo, horizonRimMat);
  horizonRim.renderOrder = 3;
  horizonGroup.add(horizonRim);

  // Drifting ambient dust particles for spatial depth
  const pRng = mulberry32(2026);
  const positions = new Float32Array(PARTICLE_COUNT * 3);
  const basePos = new Float32Array(PARTICLE_COUNT * 3);
  const colors = new Float32Array(PARTICLE_COUNT * 3);
  const seeds = new Float32Array(PARTICLE_COUNT * 2);

  for (let i = 0; i < PARTICLE_COUNT; i += 1) {
    const angle = pRng() * Math.PI * 2;
    const radius = 1.65 + pRng() * 2.25;
    const y = (pRng() - 0.45) * 3.1;
    const x = Math.cos(angle) * radius * 1.15;
    const z = Math.sin(angle) * radius * 0.72 - 0.35;

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    basePos[i * 3] = x;
    basePos[i * 3 + 1] = y;
    basePos[i * 3 + 2] = z;
    seeds[i * 2] = pRng() * Math.PI * 2;
    seeds[i * 2 + 1] = 0.28 + pRng() * 0.65;
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  pGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const dotTex = createSoftDotTexture();
  const particleMat = new THREE.PointsMaterial({
    size: 0.09,
    map: dotTex,
    transparent: true,
    opacity: 0.68,
    vertexColors: true,
    depthWrite: false,
    sizeAttenuation: true,
    blending: THREE.AdditiveBlending,
  });
  const particles = new THREE.Points(pGeo, particleMat);
  particles.renderOrder = 2;
  scene.add(particles);

  // Pool of 3D expanding shockwave rings triggered on FOUR / SIX / WICKET flashes
  const shockwaveGeo = new THREE.TorusGeometry(BALL_RADIUS + 0.08, 0.022, 14, 96);
  const shockwaves: ShockwaveSlot[] = [];
  for (let i = 0; i < 4; i += 1) {
    const swMat = new THREE.MeshBasicMaterial({
      color: makeColor(palette.focus, "#92bd74"),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const swMesh = new THREE.Mesh(shockwaveGeo, swMat);
    swMesh.visible = false;
    swMesh.renderOrder = 5;
    heroGroup.add(swMesh);
    shockwaves.push({
      mesh: swMesh,
      active: false,
      age: 0,
      duration: 1.05,
      maxScale: 2.9,
      delay: 0,
      baseOpacity: 0.9,
    });
  }

  const resources: SceneResources = {
    renderer,
    scene,
    camera,
    envRenderTarget,
    heroGroup,
    ballPulseGroup,
    ballSpinGroup,
    ballMat,
    ballDiffuseTex,
    seamRidgeMat,
    seamLipMat,
    stitchInnerInst,
    stitchOuterInst,
    ribbonGroup,
    ribbonMesh,
    ribbonVeilMesh,
    ribbonRimMat,
    ribbonTex,
    wireRingA,
    wireRingB,
    orbs,
    horizonSphereMat,
    horizonGlowMat,
    horizonRimMat,
    particles,
    particleBasePos: basePos,
    particleSeeds: seeds,
    particleMat,
    keyLight,
    rimLight,
    fillLight,
    underGlowLight,
    flashLight,
    hemiLight,
    shockwaves,
    palette,
    maxAnisotropy,
  };

  applyThemeToResources(resources, palette, false);
  return resources;
}

function positionOrbs(orbs: OrbitOrbSpec[], elapsed: number): void {
  for (const orb of orbs) {
    const a = orb.phase + elapsed * orb.speed;
    const x0 = Math.cos(a) * orb.radiusX;
    const z0 = Math.sin(a) * orb.radiusZ;
    const y0 = Math.sin(elapsed * orb.bobFreq + orb.phase) * orb.bobAmp;

    // Tilt orbital plane around X then Z
    const cosX = Math.cos(orb.tiltX);
    const sinX = Math.sin(orb.tiltX);
    const y1 = y0 * cosX - z0 * sinX;
    const z1 = y0 * sinX + z0 * cosX;

    const cosZ = Math.cos(orb.tiltZ);
    const sinZ = Math.sin(orb.tiltZ);
    const x2 = x0 * cosZ - y1 * sinZ;
    const y2 = x0 * sinZ + y1 * cosZ;

    orb.mesh.position.set(x2, y2, z1);
    orb.mesh.rotation.y = elapsed * 0.45 + orb.phase;
    orb.mesh.rotation.x = elapsed * 0.22;
  }
}

function disposeResources(res: SceneResources): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  res.scene.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Points ||
      obj instanceof THREE.InstancedMesh
    ) {
      if (obj.geometry instanceof THREE.BufferGeometry) {
        geometries.add(obj.geometry);
      }
      const rawMat = obj.material;
      const matList = Array.isArray(rawMat) ? rawMat : [rawMat];
      for (const m of matList) {
        materials.add(m);
        for (const val of Object.values(m as unknown as Record<string, unknown>)) {
          if (val instanceof THREE.Texture) {
            textures.add(val);
          }
        }
      }
    }
  });

  for (const tex of textures) {
    tex.dispose();
  }
  for (const mat of materials) {
    mat.dispose();
  }
  for (const geo of geometries) {
    geo.dispose();
  }

  res.envRenderTarget.dispose();
  res.scene.environment = null;
  res.scene.clear();
  res.renderer.dispose();
}

function CricketSceneFallback({ className }: { className?: string }) {
  return (
    <div
      className={className}
      aria-hidden="true"
      style={{
        position: "relative",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        minHeight: "240px",
        overflow: "hidden",
        pointerEvents: "none",
      }}
    >
      {/* Horizon glow */}
      <div
        style={{
          position: "absolute",
          bottom: "-38%",
          left: "50%",
          width: "130%",
          height: "62%",
          transform: "translateX(-50%)",
          borderRadius: "50%",
          background:
            "radial-gradient(ellipse at 50% 0%, var(--t-brand-soft, rgba(165,187,157,0.22)), transparent 68%)",
          borderTop: "1px solid var(--t-line-strong, rgba(226,229,227,0.24))",
        }}
      />
      <svg
        viewBox="0 0 360 280"
        fill="none"
        style={{ width: "min(100%, 380px)", height: "auto", overflow: "visible" }}
      >
        <defs>
          <radialGradient id="kb-ball-grad" cx="35%" cy="28%" r="72%">
            <stop offset="0%" stopColor="var(--t-ink, #e8ece9)" stopOpacity="0.28" />
            <stop offset="26%" stopColor="var(--t-surface-strong, #111713)" stopOpacity="1" />
            <stop offset="100%" stopColor="#050806" stopOpacity="1" />
          </radialGradient>
        </defs>
        {/* Orbital rings */}
        <ellipse
          cx="180"
          cy="140"
          rx="142"
          ry="44"
          transform="rotate(-14 180 140)"
          stroke="var(--t-line-strong, rgba(226,229,227,0.28))"
          strokeWidth="1"
        />
        <ellipse
          cx="180"
          cy="140"
          rx="126"
          ry="34"
          transform="rotate(-11 180 140)"
          stroke="var(--t-brand, #a5bb9d)"
          strokeOpacity="0.5"
          strokeWidth="1.2"
        />
        {/* Glossy ball sphere */}
        <circle cx="180" cy="140" r="76" fill="url(#kb-ball-grad)" />
        <circle
          cx="180"
          cy="140"
          r="75.5"
          stroke="var(--t-line-strong, rgba(226,229,227,0.22))"
          strokeWidth="1"
        />
        {/* Stitched seam */}
        <path
          d="M150 70 C198 112 204 166 176 212"
          stroke="var(--t-focus, #92bd74)"
          strokeWidth="2.4"
          strokeDasharray="5 4"
          strokeLinecap="round"
        />
        <path
          d="M140 74 C188 116 194 170 166 215"
          stroke="var(--t-brand, #a5bb9d)"
          strokeOpacity="0.72"
          strokeWidth="1.8"
          strokeDasharray="4 4"
          strokeLinecap="round"
        />
        {/* Floating mini orbs */}
        <circle cx="62" cy="122" r="8" fill="var(--t-brand, #a5bb9d)" opacity="0.85" />
        <circle cx="300" cy="112" r="6" fill="var(--t-focus, #92bd74)" opacity="0.88" />
        <circle cx="272" cy="186" r="5" fill="var(--t-complement, #d8e5d2)" opacity="0.8" />
      </svg>
    </div>
  );
}

export function CricketScene3D({
  theme,
  flash,
  lastBallKind,
  className,
}: CricketScene3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const resourcesRef = useRef<SceneResources | null>(null);
  const themeRef = useRef<ThemeId>(theme);
  const lastBallKindRef = useRef<OutcomeKind | undefined>(lastBallKind);
  const reducedMotionRef = useRef(false);
  const targetParallaxRef = useRef({ x: 0, y: 0 });
  const currentParallaxRef = useRef({ x: 0, y: 0 });
  const spinImpulseRef = useRef(0);
  const wobbleImpulseRef = useRef(0);
  const flashLightEnergyRef = useRef(0);
  const lastFlashIdRef = useRef<number | null>(null);
  const renderOnceRef = useRef<(() => void) | null>(null);

  const [webglFailed, setWebglFailed] = useState(false);

  themeRef.current = theme;
  lastBallKindRef.current = lastBallKind;

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let res: SceneResources;
    try {
      res = buildSceneResources(canvas, themeRef.current);
    } catch {
      setWebglFailed(true);
      return;
    }

    resourcesRef.current = res;

    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedMotionRef.current = mql.matches;

    let rafId: number | null = null;
    let isDisposed = false;
    let isHidden = document.hidden;
    let isContextLost = false;
    let elapsed = 0;
    let lastTimestamp = performance.now();

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const aspect = rect.width / rect.height;
      res.camera.aspect = aspect;
      // Gently pull camera back on narrow containers so tilted ribbon & orbs stay framed
      const zScale = aspect < 1.15 ? 1.15 / Math.max(aspect, 0.68) : 1;
      res.camera.position.z = Math.min(9.8, BASE_CAMERA_Z * zScale);
      res.camera.updateProjectionMatrix();

      res.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      res.renderer.setSize(rect.width, rect.height, false);
    };

    const advanceShockwaves = (dt: number) => {
      for (const slot of res.shockwaves) {
        if (!slot.active) continue;
        slot.age += dt;
        const localTime = slot.age - slot.delay;
        if (localTime < 0) {
          slot.mesh.visible = false;
          continue;
        }
        const progress = localTime / slot.duration;
        if (progress >= 1) {
          slot.active = false;
          slot.mesh.visible = false;
          slot.mesh.material.opacity = 0;
          continue;
        }
        const eased = 1 - Math.pow(1 - progress, 3);
        const scale = 1 + (slot.maxScale - 1) * eased;
        slot.mesh.visible = true;
        slot.mesh.scale.set(scale, scale, 1);
        slot.mesh.material.opacity = slot.baseOpacity * (1 - eased) * (1 - progress * 0.25);
      }
    };

    const renderFrame = (dt: number, allowMotion: boolean) => {
      if (isDisposed || isContextLost) return;

      if (allowMotion) {
        elapsed += dt;
        spinImpulseRef.current *= Math.exp(-dt * 2.1);
        wobbleImpulseRef.current *= Math.exp(-dt * 3.1);
        flashLightEnergyRef.current *= Math.exp(-dt * 2.4);

        const baseSpin = 0.22;
        res.ballSpinGroup.rotation.y +=
          (baseSpin + spinImpulseRef.current) * dt;
        res.ballPulseGroup.rotation.z =
          Math.sin(elapsed * 0.85) * 0.032 +
          Math.sin(elapsed * 14) * wobbleImpulseRef.current;
        res.ballPulseGroup.position.y = Math.sin(elapsed * 1.15) * 0.065;

        // Counter-rotate the iconic frosted ribbon ring gently
        res.ribbonGroup.rotation.y = 0.24 - elapsed * 0.14;
        res.wireRingA.rotation.z = 0.42 + elapsed * 0.045;
        res.wireRingB.rotation.z = -0.34 - elapsed * 0.032;

        positionOrbs(res.orbs, elapsed);

        // Subtle atmospheric particle drift
        const posAttr = res.particles.geometry.getAttribute("position");
        if (posAttr instanceof THREE.BufferAttribute) {
          for (let i = 0; i < PARTICLE_COUNT; i += 1) {
            const bx = res.particleBasePos[i * 3] ?? 0;
            const by = res.particleBasePos[i * 3 + 1] ?? 0;
            const bz = res.particleBasePos[i * 3 + 2] ?? 0;
            const phase = res.particleSeeds[i * 2] ?? 0;
            const speed = res.particleSeeds[i * 2 + 1] ?? 0.5;
            const driftX = Math.sin(elapsed * speed * 0.55 + phase) * 0.14;
            const driftY = Math.cos(elapsed * speed * 0.72 + phase) * 0.18;
            posAttr.setXYZ(i, bx + driftX, by + driftY, bz);
          }
          posAttr.needsUpdate = true;
        }
        res.particles.rotation.y = elapsed * 0.025;

        advanceShockwaves(dt);
      } else {
        res.ribbonGroup.rotation.y = 0.24;
        positionOrbs(res.orbs, 0.35);
      }

      // Smooth pointer parallax lerp clamped to ±0.24 rad
      const lerpAlpha = allowMotion ? Math.min(1, dt * 6.5) : 0.35;
      currentParallaxRef.current.x +=
        (targetParallaxRef.current.x - currentParallaxRef.current.x) * lerpAlpha;
      currentParallaxRef.current.y +=
        (targetParallaxRef.current.y - currentParallaxRef.current.y) * lerpAlpha;

      res.heroGroup.rotation.y = currentParallaxRef.current.x * 0.24;
      res.heroGroup.rotation.x = currentParallaxRef.current.y * 0.24;

      // Subtle under-glow accent tracking last ball outcome between flashes
      const activeKind = lastBallKindRef.current;
      const accentHex = outcomeColorHex(activeKind, res.palette);
      const accentTarget = makeColor(accentHex, res.palette.brand);
      const blendAmount =
        activeKind && activeKind !== "dot" ? 0.28 : 0.08;
      const restingGlow = makeColor(res.palette.brand, "#a5bb9d").lerp(
        accentTarget,
        blendAmount,
      );
      res.underGlowLight.color.lerp(restingGlow, Math.min(1, dt * 4 + 0.08));
      res.flashLight.intensity = flashLightEnergyRef.current;

      res.renderer.render(res.scene, res.camera);
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const tick = (now: number) => {
      if (isDisposed || isHidden || isContextLost || reducedMotionRef.current) {
        rafId = null;
        return;
      }
      const rawDt = (now - lastTimestamp) / 1000;
      lastTimestamp = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      renderFrame(dt, true);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (
        isDisposed ||
        isHidden ||
        isContextLost ||
        reducedMotionRef.current ||
        rafId !== null
      ) {
        return;
      }
      lastTimestamp = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    renderOnceRef.current = () => {
      renderFrame(0.016, false);
    };

    const handleResize = () => {
      updateSize();
      if (reducedMotionRef.current || isHidden) {
        renderFrame(0.016, false);
      }
    };

    const handleVisibility = () => {
      isHidden = document.hidden;
      if (isHidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    const handleMotionChange = (event: MediaQueryListEvent) => {
      reducedMotionRef.current = event.matches;
      if (event.matches) {
        stopLoop();
        targetParallaxRef.current = { x: 0, y: 0 };
        currentParallaxRef.current = { x: 0, y: 0 };
        renderFrame(0.016, false);
      } else {
        startLoop();
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch" || reducedMotionRef.current) return;
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      targetParallaxRef.current.x = THREE.MathUtils.clamp(nx, -1, 1);
      targetParallaxRef.current.y = THREE.MathUtils.clamp(ny, -1, 1);
    };

    const handlePointerLeave = () => {
      targetParallaxRef.current.x = 0;
      targetParallaxRef.current.y = 0;
    };

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      isContextLost = true;
      stopLoop();
      setWebglFailed(true);
    };

    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    updateSize();
    renderFrame(0.016, false);
    startLoop();

    document.addEventListener("visibilitychange", handleVisibility);
    mql.addEventListener("change", handleMotionChange);
    // Listen on window so parallax still responds inside pointer-events-none hero backdrops
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", handlePointerLeave, {
      passive: true,
    });
    canvas.addEventListener("webglcontextlost", handleContextLost, false);

    return () => {
      isDisposed = true;
      renderOnceRef.current = null;
      stopLoop();
      ro.disconnect();
      document.removeEventListener("visibilitychange", handleVisibility);
      mql.removeEventListener("change", handleMotionChange);
      window.removeEventListener("pointermove", handlePointerMove);
      document.documentElement.removeEventListener("pointerleave", handlePointerLeave);
      canvas.removeEventListener("webglcontextlost", handleContextLost, false);
      disposeResources(res);
      resourcesRef.current = null;
    };
  }, []);

  // Synchronize lights, material tints, seam colors, ribbon texture & horizon glow with theme
  useEffect(() => {
    const res = resourcesRef.current;
    if (!res) return;
    applyThemeToResources(res, readThemePalette(theme));
    if (reducedMotionRef.current) {
      renderOnceRef.current?.();
    }
  }, [theme]);

  // Trigger subtle static re-render on lastBallKind change when reduced motion is enabled
  useEffect(() => {
    if (reducedMotionRef.current) {
      renderOnceRef.current?.();
    }
  }, [lastBallKind]);

  // Live delivery reaction: decaying spin impulse + expanding 3D shockwave rings
  useEffect(() => {
    if (!flash || flash.id === lastFlashIdRef.current) return;
    lastFlashIdRef.current = flash.id;

    const res = resourcesRef.current;
    if (!res) return;

    const waveHex = outcomeColorHex(flash.kind, res.palette);
    const waveCol = makeColor(waveHex, res.palette.focus);

    if (reducedMotionRef.current) {
      res.underGlowLight.color.copy(waveCol);
      renderOnceRef.current?.();
      return;
    }

    // Apply kinetic spin impulse scaled to outcome intensity
    if (flash.kind === "six") {
      spinImpulseRef.current += 8.4;
      wobbleImpulseRef.current = 0.055;
      flashLightEnergyRef.current = 10.5;
    } else if (flash.kind === "wicket") {
      spinImpulseRef.current += 10.2;
      wobbleImpulseRef.current = 0.095;
      flashLightEnergyRef.current = 12.0;
    } else {
      spinImpulseRef.current += 6.0;
      wobbleImpulseRef.current = 0.036;
      flashLightEnergyRef.current = 8.0;
    }
    res.flashLight.color.copy(waveCol);

    const spawnRing = (delay: number, maxScale: number, baseOpacity: number) => {
      const slot =
        res.shockwaves.find((s) => !s.active) ?? res.shockwaves[0];
      if (!slot) return;
      slot.active = true;
      slot.age = 0;
      slot.delay = delay;
      slot.duration = flash.kind === "wicket" ? 1.15 : 1.02;
      slot.maxScale = maxScale;
      slot.baseOpacity = baseOpacity;
      slot.mesh.visible = delay === 0;
      slot.mesh.scale.set(1, 1, 1);
      slot.mesh.rotation.set(
        flash.kind === "wicket" ? 0.34 : 0.16,
        0,
        flash.kind === "six" ? -0.18 : 0.12,
      );
      slot.mesh.material.color.copy(waveCol);
      slot.mesh.material.blending = res.palette.isLight
        ? THREE.NormalBlending
        : THREE.AdditiveBlending;
      slot.mesh.material.opacity = delay === 0 ? baseOpacity : 0;
      slot.mesh.material.needsUpdate = true;
    };

    spawnRing(0, flash.kind === "four" ? 2.6 : 3.05, res.palette.isLight ? 0.72 : 0.92);
    if (flash.kind === "six" || flash.kind === "wicket") {
      spawnRing(0.14, 3.35, res.palette.isLight ? 0.45 : 0.62);
    }
  }, [flash]);

  if (webglFailed) {
    return <CricketSceneFallback className={className} />;
  }

  return (
    <div
      ref={containerRef}
      className={className}
      aria-hidden="true"
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        minHeight: "240px",
        overflow: "hidden",
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          display: "block",
          width: "100%",
          height: "100%",
        }}
      />
    </div>
  );
}

export default CricketScene3D;
