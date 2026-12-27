import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { FlashEvent, OutcomeKind, ThemeId } from "../types";
import { cn } from "../lib/utils";

export interface SolarSystemBgProps {
  theme: ThemeId;
  flash: FlashEvent | null;
  lastBallKind?: OutcomeKind;
  showCenterSystem?: boolean;
  className?: string;
}

interface SolarThemePalette {
  isLight: boolean;
  exposure: number;
  // Lighting
  keyLight: string;
  keyIntensity: number;
  rimLight: string;
  rimIntensity: number;
  fillLight: string;
  fillIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  // Central hero sphere (eclipse mode: obsidian & daylight)
  coreColor: string;
  coreMetalness: number;
  coreRoughness: number;
  coreClearcoat: number;
  coreEnvIntensity: number;
  rimGlowA: string;
  rimGlowB: string;
  rimIntensityShader: number;
  coronaColor: string;
  coronaOpacity: number;
  // Red ball mode (alabaster-silver only)
  useCricketBall: boolean;
  ballRimTint: string;
  ballRimOpacity: number;
  // Orbits
  ringColor: string;
  ringAccentColor: string;
  ringOpacityScale: number;
  ringAdditive: boolean;
  // Planets & moons
  planetLight: string;
  planetMid: string;
  planetDark: string;
  planetRingColor: string;
  planetRingOpacity: number;
  planetRimTint: string;
  planetRimOpacity: number;
  // Giant horizon planet
  horizonBase: string;
  horizonHighlight: string;
  horizonShadow: string;
  horizonRimA: string;
  horizonRimB: string;
  horizonRimOpacity: number;
  horizonOuterOpacity: number;
  horizonAdditiveRim: boolean;
  // Asteroids
  asteroidLight: string;
  asteroidDark: string;
  asteroidMetalness: number;
  asteroidRoughness: number;
  // Starfield & dust
  starColorA: string;
  starColorB: string;
  starOpacity: number;
  starIsLight: number;
  starAdditive: boolean;
  dustOpacity: number;
  // Diagonal nebula streak
  nebulaColorA: string;
  nebulaColorB: string;
  nebulaOpacity: number;
  nebulaAdditive: boolean;
  // Pulse wave colors (four / six / wicket)
  pulseFour: string;
  pulseSix: string;
  pulseWicket: string;
  pulseAdditive: boolean;
  // Background CSS fallback gradient
  fallbackBg: string;
  fallbackGlowA: string;
  fallbackGlowB: string;
  fallbackOrbBg: string;
  fallbackOrbRing: string;
}

const THEME_PALETTES: Record<ThemeId, SolarThemePalette> = {
  "obsidian-silver": {
    isLight: false,
    exposure: 1.18,
    keyLight: "#f8fafc",
    keyIntensity: 2.8,
    rimLight: "#e4e4e7",
    rimIntensity: 2.2,
    fillLight: "#64748b",
    fillIntensity: 0.48,
    hemiSky: "#cbd5e1",
    hemiGround: "#090a0d",
    hemiIntensity: 0.36,
    coreColor: "#07080b",
    coreMetalness: 0.68,
    coreRoughness: 0.18,
    coreClearcoat: 0.92,
    coreEnvIntensity: 0.95,
    rimGlowA: "#ffffff",
    rimGlowB: "#b7c9be",
    rimIntensityShader: 1.12,
    coronaColor: "#d4dce0",
    coronaOpacity: 0.76,
    useCricketBall: false,
    ballRimTint: "#ffffff",
    ballRimOpacity: 0.12,
    ringColor: "#d4d4d8",
    ringAccentColor: "#ffffff",
    ringOpacityScale: 1.0,
    ringAdditive: true,
    planetLight: "#d4d4d8",
    planetMid: "#52525b",
    planetDark: "#141519",
    planetRingColor: "#e4e4e7",
    planetRingOpacity: 0.56,
    planetRimTint: "#f4f4f5",
    planetRimOpacity: 0.65,
    horizonBase: "#1e2228",
    horizonHighlight: "#9aa1ac",
    horizonShadow: "#050608",
    horizonRimA: "#f4f4f5",
    horizonRimB: "#8f98a6",
    horizonRimOpacity: 0.94,
    horizonOuterOpacity: 0.62,
    horizonAdditiveRim: true,
    asteroidLight: "#4b5059",
    asteroidDark: "#111216",
    asteroidMetalness: 0.28,
    asteroidRoughness: 0.84,
    starColorA: "#ffffff",
    starColorB: "#9ea7b4",
    starOpacity: 0.92,
    starIsLight: 0.0,
    starAdditive: true,
    dustOpacity: 0.42,
    nebulaColorA: "#cbd5e1",
    nebulaColorB: "#64748b",
    nebulaOpacity: 0.34,
    nebulaAdditive: true,
    pulseFour: "#e4e4e7",
    pulseSix: "#ffffff",
    pulseWicket: "#a1a1aa",
    pulseAdditive: true,
    fallbackBg:
      "radial-gradient(ellipse 75% 58% at 54% 48%, rgba(28, 32, 38, 0.55) 0%, #06070a 56%, #020305 100%)",
    fallbackGlowA: "rgba(228, 228, 231, 0.10)",
    fallbackGlowB: "rgba(148, 163, 184, 0.09)",
    fallbackOrbBg:
      "radial-gradient(circle at 34% 28%, rgba(255,255,255,0.22) 0%, rgba(16,18,22,0.92) 48%, rgba(4,5,7,0.98) 100%)",
    fallbackOrbRing: "rgba(244, 244, 245, 0.28)",
  },
  "alabaster-silver": {
    isLight: true,
    exposure: 0.96,
    keyLight: "#ffffff",
    keyIntensity: 2.35,
    rimLight: "#f4f4f5",
    rimIntensity: 1.5,
    fillLight: "#a1a1aa",
    fillIntensity: 0.72,
    hemiSky: "#f4f4f5",
    hemiGround: "#71717a",
    hemiIntensity: 0.58,
    coreColor: "#18181b",
    coreMetalness: 0.2,
    coreRoughness: 0.3,
    coreClearcoat: 0.85,
    coreEnvIntensity: 1.0,
    rimGlowA: "#e4e4e7",
    rimGlowB: "#71717a",
    rimIntensityShader: 0.35,
    coronaColor: "#a1a1aa",
    coronaOpacity: 0.16,
    // Silver theme ONLY: classic cherry-crimson red cricket ball + white seam; everything else strictly monochrome
    useCricketBall: true,
    ballRimTint: "#ffffff",
    ballRimOpacity: 0.24,
    ringColor: "#3f3f46",
    ringAccentColor: "#18181b",
    ringOpacityScale: 0.72,
    ringAdditive: false,
    planetLight: "#e0f2fe",
    planetMid: "#93c5e6",
    planetDark: "#2c5b7c",
    planetRingColor: "#487fa6",
    planetRingOpacity: 0.44,
    planetRimTint: "#f0f9ff",
    planetRimOpacity: 0.42,
    horizonBase: "#26945b",
    horizonHighlight: "#6fd192",
    horizonShadow: "#0f4e6e",
    horizonRimA: "#dcfce7",
    horizonRimB: "#14b8a6",
    horizonRimOpacity: 0.52,
    horizonOuterOpacity: 0.2,
    horizonAdditiveRim: false,
    asteroidLight: "#9ab5c9",
    asteroidDark: "#456378",
    asteroidMetalness: 0.18,
    asteroidRoughness: 0.86,
    starColorA: "#1e5b82",
    starColorB: "#7dd3fc",
    starOpacity: 0.36,
    starIsLight: 1.0,
    starAdditive: false,
    dustOpacity: 0.26,
    nebulaColorA: "#ffffff",
    nebulaColorB: "#7dd3fc",
    nebulaOpacity: 0.36,
    nebulaAdditive: false,
    pulseFour: "#0284c7",
    pulseSix: "#0c2c45",
    pulseWicket: "#475569",
    pulseAdditive: false,
    fallbackBg:
      "radial-gradient(ellipse 80% 62% at 54% 44%, #f0f9ff 0%, #d6effc 52%, #bfe4f7 100%)",
    fallbackGlowA: "rgba(255, 255, 255, 0.85)",
    fallbackGlowB: "rgba(56, 189, 248, 0.22)",
    fallbackOrbBg:
      "radial-gradient(circle at 34% 28%, #dc2636 0%, #a60f1a 54%, #4a040a 100%)",
    fallbackOrbRing: "rgba(39, 39, 42, 0.24)",
  },
  "sky-daylight": {
    isLight: true,
    exposure: 1.06,
    keyLight: "#ffffff",
    keyIntensity: 2.55,
    rimLight: "#bae6fd",
    rimIntensity: 2.0,
    fillLight: "#7dd3fc",
    fillIntensity: 0.62,
    hemiSky: "#f0f9ff",
    hemiGround: "#60a5c8",
    hemiIntensity: 0.66,
    coreColor: "#0a4c7d",
    coreMetalness: 0.36,
    coreRoughness: 0.15,
    coreClearcoat: 1.0,
    coreEnvIntensity: 1.4,
    rimGlowA: "#e0f2fe",
    rimGlowB: "#38bdf8",
    rimIntensityShader: 0.96,
    coronaColor: "#7dd3fc",
    coronaOpacity: 0.42,
    useCricketBall: false,
    ballRimTint: "#e0f2fe",
    ballRimOpacity: 0.2,
    ringColor: "#0369a1",
    ringAccentColor: "#ffffff",
    ringOpacityScale: 0.72,
    ringAdditive: false,
    planetLight: "#e0f2fe",
    planetMid: "#5b9cc6",
    planetDark: "#0c4a6e",
    planetRingColor: "#0284c7",
    planetRingOpacity: 0.42,
    planetRimTint: "#e0f2fe",
    planetRimOpacity: 0.56,
    horizonBase: "#8bc5e8",
    horizonHighlight: "#e6f5ff",
    horizonShadow: "#3576a1",
    horizonRimA: "#f0f9ff",
    horizonRimB: "#38bdf8",
    horizonRimOpacity: 0.76,
    horizonOuterOpacity: 0.28,
    horizonAdditiveRim: false,
    asteroidLight: "#8ca4b8",
    asteroidDark: "#415b70",
    asteroidMetalness: 0.22,
    asteroidRoughness: 0.82,
    starColorA: "#ffffff",
    starColorB: "#38bdf8",
    starOpacity: 0.62,
    starIsLight: 1.0,
    starAdditive: false,
    dustOpacity: 0.34,
    nebulaColorA: "#ffffff",
    nebulaColorB: "#7dd3fc",
    nebulaOpacity: 0.44,
    nebulaAdditive: false,
    pulseFour: "#0284c7",
    pulseSix: "#ea580c",
    pulseWicket: "#be123c",
    pulseAdditive: false,
    fallbackBg:
      "radial-gradient(ellipse 84% 66% at 54% 40%, #f4fbff 0%, #def0ff 54%, #cce7ff 100%)",
    fallbackGlowA: "rgba(56, 189, 248, 0.22)",
    fallbackGlowB: "rgba(255, 255, 255, 0.72)",
    fallbackOrbBg:
      "radial-gradient(circle at 34% 28%, #38bdf8 0%, #0369a1 58%, #062b47 100%)",
    fallbackOrbRing: "rgba(2, 132, 199, 0.28)",
  },
};

const HERO_RADIUS = 1.28;
const STAR_COUNT = 860;
const DUST_COUNT = 160;
const BASE_CAMERA_Z = 10.6;
const BASE_CAMERA_FOV = 38;

interface RingSpec {
  rx: number;
  ry: number;
  tube: number;
  tiltX: number;
  tiltY: number;
  tiltZ: number;
  opacity: number;
  hasCometArc: boolean;
  arcSpeed: number;
  arcOffset: number;
}

const RING_SPECS: readonly RingSpec[] = [
  {
    rx: 1.72,
    ry: 1.56,
    tube: 0.0052,
    tiltX: 1.18,
    tiltY: 0.36,
    tiltZ: -0.24,
    opacity: 0.44,
    hasCometArc: false,
    arcSpeed: 0.22,
    arcOffset: 0.4,
  },
  {
    rx: 2.08,
    ry: 1.88,
    tube: 0.0062,
    tiltX: 1.06,
    tiltY: -0.34,
    tiltZ: 0.28,
    opacity: 0.5,
    hasCometArc: true,
    arcSpeed: 0.16,
    arcOffset: 1.2,
  },
  {
    rx: 2.48,
    ry: 2.24,
    tube: 0.0068,
    tiltX: 1.26,
    tiltY: 0.46,
    tiltZ: 0.12,
    opacity: 0.38,
    hasCometArc: false,
    arcSpeed: -0.11,
    arcOffset: 2.8,
  },
  {
    rx: 2.92,
    ry: 2.66,
    tube: 0.0072,
    tiltX: 1.02,
    tiltY: -0.18,
    tiltZ: -0.32,
    opacity: 0.34,
    hasCometArc: true,
    arcSpeed: -0.09,
    arcOffset: 4.1,
  },
  {
    rx: 3.38,
    ry: 3.04,
    tube: 0.0056,
    tiltX: 1.32,
    tiltY: 0.28,
    tiltZ: -0.12,
    opacity: 0.24,
    hasCometArc: false,
    arcSpeed: 0.07,
    arcOffset: 0.9,
  },
  {
    rx: 3.86,
    ry: 3.42,
    tube: 0.0046,
    tiltX: 1.12,
    tiltY: -0.42,
    tiltZ: 0.18,
    opacity: 0.18,
    hasCometArc: false,
    arcSpeed: -0.05,
    arcOffset: 5.0,
  },
];

interface PlanetSpec {
  ringIndex: number;
  radius: number;
  phase: number;
  speed: number;
  shade: "light" | "mid" | "dark";
  metalness: number;
  roughness: number;
  hasRim: boolean;
  hasMiniRing: boolean;
  spinSpeed: number;
}

const PLANET_SPECS: readonly PlanetSpec[] = [
  // 1: crisp inner silver bead
  {
    ringIndex: 0,
    radius: 0.09,
    phase: 0.85,
    speed: 0.26,
    shade: "light",
    metalness: 0.65,
    roughness: 0.22,
    hasRim: false,
    hasMiniRing: false,
    spinSpeed: 0.3,
  },
  // 2: brushed titanium sphere (upper-left quadrant vibe)
  {
    ringIndex: 1,
    radius: 0.19,
    phase: 2.38,
    speed: 0.19,
    shade: "mid",
    metalness: 0.56,
    roughness: 0.3,
    hasRim: true,
    hasMiniRing: false,
    spinSpeed: 0.18,
  },
  // 3: bold smoked metallic hero moon (lower-front orbit vibe)
  {
    ringIndex: 2,
    radius: 0.25,
    phase: 4.18,
    speed: 0.145,
    shade: "dark",
    metalness: 0.52,
    roughness: 0.28,
    hasRim: true,
    hasMiniRing: false,
    spinSpeed: -0.14,
  },
  // 4: sleek miniature ringed planet!
  {
    ringIndex: 3,
    radius: 0.205,
    phase: 0.55,
    speed: -0.11,
    shade: "mid",
    metalness: 0.38,
    roughness: 0.42,
    hasRim: true,
    hasMiniRing: true,
    spinSpeed: 0.22,
  },
  // 5: bright silver satellite moon opposite the ringed planet
  {
    ringIndex: 3,
    radius: 0.125,
    phase: 3.62,
    speed: -0.11,
    shade: "light",
    metalness: 0.62,
    roughness: 0.26,
    hasRim: false,
    hasMiniRing: false,
    spinSpeed: 0.25,
  },
  // 6: matte cratered graphite moon
  {
    ringIndex: 4,
    radius: 0.215,
    phase: 5.15,
    speed: 0.088,
    shade: "dark",
    metalness: 0.26,
    roughness: 0.68,
    hasRim: true,
    hasMiniRing: false,
    spinSpeed: 0.11,
  },
  // 7: distant tiny silver glint bead
  {
    ringIndex: 5,
    radius: 0.095,
    phase: 2.05,
    speed: 0.068,
    shade: "light",
    metalness: 0.72,
    roughness: 0.2,
    hasRim: false,
    hasMiniRing: false,
    spinSpeed: 0.36,
  },
];

interface AsteroidSpec {
  pos: [number, number, number];
  scale: [number, number, number];
  rot: [number, number, number];
  spin: [number, number, number];
  seed: number;
  parallax: number;
  bobAmp: number;
  bobFreq: number;
  phase: number;
}

// Mirrors the Orbit screenshot silhouettes: far-left edge, upper-right planet limb, lower-center rock, scatter shards
const ASTEROID_SPECS: readonly AsteroidSpec[] = [
  // Far-left upper edge crag
  {
    pos: [-6.15, 2.05, 0.35],
    scale: [0.68, 0.56, 0.52],
    rot: [0.4, 0.8, -0.3],
    spin: [0.025, 0.04, 0.015],
    seed: 101,
    parallax: 1.15,
    bobAmp: 0.06,
    bobFreq: 0.32,
    phase: 0.4,
  },
  // Upper-right large sculpted rock near giant planet limb
  {
    pos: [4.75, 1.48, -1.65],
    scale: [0.58, 0.5, 0.46],
    rot: [-0.3, 1.1, 0.45],
    spin: [-0.032, 0.048, 0.02],
    seed: 207,
    parallax: 0.82,
    bobAmp: 0.08,
    bobFreq: 0.28,
    phase: 1.7,
  },
  // Upper-right secondary shard flanking limb
  {
    pos: [3.95, 2.28, -2.4],
    scale: [0.22, 0.19, 0.17],
    rot: [0.9, -0.4, 0.2],
    spin: [0.06, -0.045, 0.03],
    seed: 311,
    parallax: 0.65,
    bobAmp: 0.05,
    bobFreq: 0.42,
    phase: 3.1,
  },
  // Iconic lower-center sculpted asteroid
  {
    pos: [-0.12, -2.25, 0.85],
    scale: [0.46, 0.37, 0.36],
    rot: [0.25, -0.65, 0.38],
    spin: [0.028, -0.038, 0.022],
    seed: 419,
    parallax: 1.25,
    bobAmp: 0.055,
    bobFreq: 0.36,
    phase: 2.3,
  },
  // Lower-right tumbling rock fragment
  {
    pos: [3.12, -2.35, -0.9],
    scale: [0.21, 0.16, 0.15],
    rot: [-0.6, 0.3, 0.7],
    spin: [-0.055, 0.062, -0.03],
    seed: 523,
    parallax: 0.9,
    bobAmp: 0.045,
    bobFreq: 0.48,
    phase: 4.5,
  },
  // Far-left lower pebble shard
  {
    pos: [-4.85, -2.15, -1.8],
    scale: [0.19, 0.15, 0.14],
    rot: [0.8, 0.4, -0.5],
    spin: [0.05, 0.035, -0.04],
    seed: 617,
    parallax: 0.72,
    bobAmp: 0.05,
    bobFreq: 0.38,
    phase: 5.2,
  },
  // Upper-left distant horizon silhouette
  {
    pos: [-3.25, 2.75, -3.9],
    scale: [0.28, 0.22, 0.21],
    rot: [-0.2, 0.9, 0.15],
    spin: [0.022, -0.03, 0.018],
    seed: 733,
    parallax: 0.5,
    bobAmp: 0.04,
    bobFreq: 0.25,
    phase: 0.9,
  },
];

interface OrbitingPlanetRecord {
  spec: PlanetSpec;
  pivotGroup: THREE.Group;
  holder: THREE.Group;
  spinMesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshPhysicalMaterial>;
  rimMat: THREE.ShaderMaterial | null;
  miniRingMat: THREE.MeshBasicMaterial | null;
}

interface RingRecord {
  spec: RingSpec;
  group: THREE.Group;
  mat: THREE.MeshBasicMaterial | THREE.ShaderMaterial;
  isShader: boolean;
}

interface AsteroidRecord {
  spec: AsteroidSpec;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  basePos: THREE.Vector3;
}

interface PulseWaveSlot {
  mesh: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>;
  active: boolean;
  age: number;
  delay: number;
  duration: number;
  maxScale: number;
  baseOpacity: number;
}

interface SceneResources {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  envTarget: THREE.WebGLRenderTarget;
  disposables: { dispose: () => void }[];
  // Lights
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  flashLight: THREE.PointLight;
  // Background elements
  starsMat: THREE.ShaderMaterial;
  dustMat: THREE.ShaderMaterial;
  nebulaMainMat: THREE.ShaderMaterial;
  nebulaEchoMat: THREE.ShaderMaterial;
  // Giant distant planet
  horizonGroup: THREE.Group;
  horizonSphereMat: THREE.MeshStandardMaterial;
  horizonRimMat: THREE.ShaderMaterial;
  horizonOuterMat: THREE.ShaderMaterial;
  horizonTextures: Record<ThemeId, THREE.CanvasTexture>;
  horizonMoonBump: THREE.CanvasTexture;
  horizonEarthBump: THREE.CanvasTexture;
  horizonEarthRoughness: THREE.CanvasTexture;
  // Central solar system
  solarGroup: THREE.Group;
  solarTiltGroup: THREE.Group;
  heroCoreGroup: THREE.Group;
  eclipseGroup: THREE.Group;
  eclipseMat: THREE.MeshPhysicalMaterial;
  eclipseRimMat: THREE.ShaderMaterial;
  eclipseCoronaMat: THREE.ShaderMaterial;
  cricketBallGroup: THREE.Group;
  cricketBallRimMat: THREE.ShaderMaterial;
  rings: RingRecord[];
  planets: OrbitingPlanetRecord[];
  pulseWaves: PulseWaveSlot[];
  // Asteroids
  asteroidGroup: THREE.Group;
  asteroidMat: THREE.MeshStandardMaterial;
  asteroids: AsteroidRecord[];
  // State
  palette: SolarThemePalette;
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

function makeColor(hex: string): THREE.Color {
  return new THREE.Color(hex);
}

function colorToRgba(color: THREE.Color, alpha: number): string {
  const r = Math.round(THREE.MathUtils.clamp(color.r, 0, 1) * 255);
  const g = Math.round(THREE.MathUtils.clamp(color.g, 0, 1) * 255);
  const b = Math.round(THREE.MathUtils.clamp(color.b, 0, 1) * 255);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function outcomePulseColor(
  kind: FlashEvent["kind"],
  palette: SolarThemePalette,
): string {
  if (kind === "six") return palette.pulseSix;
  if (kind === "wicket") return palette.pulseWicket;
  return palette.pulseFour;
}

function createStudioEnvironment(
  renderer: THREE.WebGLRenderer,
): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#06070a");

  const tempDisposables: { dispose: () => void }[] = [];

  const addSoftbox = (
    w: number,
    h: number,
    colorHex: string,
    intensity: number,
    pos: [number, number, number],
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
    tempDisposables.push(geo, mat);
  };

  // Sculpted monochrome silver studio softboxes for liquid clearcoat reflections
  addSoftbox(12, 2.8, "#f8fafc", 3.4, [-5.2, 6.4, 5.0]);
  addSoftbox(2.4, 10.5, "#e2e8f0", 2.9, [7.6, 1.8, 2.2]);
  addSoftbox(3.4, 9.0, "#cbd5e1", 2.0, [-7.2, 0.5, -2.5]);
  addSoftbox(14, 1.4, "#e4e4e7", 1.5, [0, -5.8, 4.4]);
  addSoftbox(9.0, 4.2, "#f1f5f9", 1.8, [0, 7.8, -5.4]);
  addSoftbox(18, 0.7, "#94a3b8", 1.1, [0, 0.2, -9.2]);

  const domeGeo = new THREE.SphereGeometry(14, 24, 16);
  const domeMat = new THREE.MeshBasicMaterial({
    color: "#111318",
    side: THREE.BackSide,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));
  tempDisposables.push(domeGeo, domeMat);

  const rt = pmrem.fromScene(envScene, 0.03);
  for (const item of tempDisposables) {
    item.dispose();
  }
  pmrem.dispose();
  return rt;
}

function createLeatherMaps(): {
  diffuse: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;
  const rng = mulberry32(4217);

  const diffCanvas = document.createElement("canvas");
  diffCanvas.width = w;
  diffCanvas.height = h;
  const dctx = diffCanvas.getContext("2d");

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext("2d");

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rctx = roughCanvas.getContext("2d");

  if (dctx && bctx && rctx) {
    // Authentic cherry-crimson match cricket leather (#4a040a -> #a60f1a -> #dc2636)
    const lightCol = makeColor("#dc2636");
    const shadowCol = makeColor("#4a040a");
    const seamWhite = makeColor("#fafaf9");

    const bg = dctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0.0, "#4a040a");
    bg.addColorStop(0.22, "#c61b28");
    bg.addColorStop(0.32, "#dc2636");
    bg.addColorStop(0.45, "#a60f1a");
    bg.addColorStop(0.5, "#3d0308");
    bg.addColorStop(0.55, "#a60f1a");
    bg.addColorStop(0.68, "#dc2636");
    bg.addColorStop(0.78, "#b71420");
    bg.addColorStop(1.0, "#4a040a");
    dctx.fillStyle = bg;
    dctx.fillRect(0, 0, w, h);

    bctx.fillStyle = "#808080";
    bctx.fillRect(0, 0, w, h);
    rctx.fillStyle = "#d2d2d2";
    rctx.fillRect(0, 0, w, h);

    // Subtle organic sheen patina + pebble leather grain
    for (let i = 0; i < 14000; i += 1) {
      const x = rng() * w;
      const y = rng() * h;
      const r = 0.7 + rng() * 1.9;
      const highlight = rng() > 0.48;

      if (i < 7500) {
        dctx.fillStyle = highlight
          ? colorToRgba(lightCol, 0.08 + rng() * 0.08)
          : colorToRgba(shadowCol, 0.09 + rng() * 0.09);
        dctx.beginPath();
        dctx.arc(x, y, r * 1.15, 0, Math.PI * 2);
        dctx.fill();
      }

      const bv = Math.floor(108 + rng() * 48);
      bctx.fillStyle = `rgba(${bv},${bv},${bv},0.24)`;
      bctx.beginPath();
      bctx.arc(x, y, r, 0, Math.PI * 2);
      bctx.fill();

      const rv = Math.floor(194 + rng() * 54);
      rctx.fillStyle = `rgba(${rv},${rv},${rv},0.18)`;
      rctx.beginPath();
      rctx.arc(x, y, r * 1.2, 0, Math.PI * 2);
      rctx.fill();
    }

    // Subtle quarter-panel seam lines perpendicular to equator
    for (const qx of [w * 0.25, w * 0.75]) {
      dctx.fillStyle = "rgba(48, 3, 7, 0.34)";
      dctx.fillRect(qx - 1, 0, 2, h);
      bctx.fillStyle = "rgba(62, 62, 62, 0.26)";
      bctx.fillRect(qx - 1, 0, 2, h);
    }

    // Deep equatorial seam channel
    const midY = h * 0.5;
    const groove = dctx.createLinearGradient(0, midY - 24, 0, midY + 24);
    groove.addColorStop(0, "rgba(0,0,0,0)");
    groove.addColorStop(0.28, colorToRgba(shadowCol, 0.72));
    groove.addColorStop(0.5, "rgba(28, 2, 5, 0.96)");
    groove.addColorStop(0.72, colorToRgba(shadowCol, 0.72));
    groove.addColorStop(1, "rgba(0,0,0,0)");
    dctx.fillStyle = groove;
    dctx.fillRect(0, midY - 24, w, 48);

    const bGroove = bctx.createLinearGradient(0, midY - 24, 0, midY + 24);
    bGroove.addColorStop(0, "rgba(128,128,128,0)");
    bGroove.addColorStop(0.3, "rgba(52,52,52,0.68)");
    bGroove.addColorStop(0.5, "rgba(18,18,18,0.95)");
    bGroove.addColorStop(0.7, "rgba(52,52,52,0.68)");
    bGroove.addColorStop(1, "rgba(128,128,128,0)");
    bctx.fillStyle = bGroove;
    bctx.fillRect(0, midY - 24, w, 48);

    const rGroove = rctx.createLinearGradient(0, midY - 26, 0, midY + 26);
    rGroove.addColorStop(0, "rgba(255,255,255,0)");
    rGroove.addColorStop(0.5, "rgba(255,255,255,0.88)");
    rGroove.addColorStop(1, "rgba(255,255,255,0)");
    rctx.fillStyle = rGroove;
    rctx.fillRect(0, midY - 26, w, 52);

    // Subtle crisp white seam base thread marks flanking equator
    const drawRow = (count: number, offsetY: number, dashW: number, dashH: number, alpha: number) => {
      dctx.fillStyle = colorToRgba(seamWhite, alpha);
      bctx.fillStyle = "rgba(218,218,218,0.5)";
      for (let i = 0; i < count; i += 1) {
        const x = (i / count) * w;
        dctx.save();
        dctx.translate(x + dashW * 0.5, midY + offsetY);
        dctx.rotate(offsetY < 0 ? 0.16 : -0.16);
        dctx.fillRect(-dashW * 0.5, -dashH * 0.5, dashW, dashH);
        dctx.restore();
        bctx.fillRect(x, midY + offsetY - 1.2, dashW, 2.4);
      }
    };

    drawRow(92, -6.5, 6.2, 2.1, 0.88);
    drawRow(92, 6.5, 6.2, 2.1, 0.88);
    drawRow(78, -16, 5.2, 1.8, 0.72);
    drawRow(78, 16, 5.2, 1.8, 0.72);

    // Refined silver foil stamp on opposite cheeks
    const drawCrest = (cx: number, cy: number) => {
      dctx.save();
      dctx.translate(cx, cy);
      dctx.strokeStyle = "rgba(250, 250, 249, 0.34)";
      dctx.fillStyle = "rgba(250, 250, 249, 0.34)";
      dctx.lineWidth = 1.6;
      dctx.beginPath();
      dctx.arc(0, 0, 24, 0, Math.PI * 2);
      dctx.stroke();
      dctx.lineWidth = 1.0;
      dctx.beginPath();
      dctx.arc(0, 0, 19, 0, Math.PI * 2);
      dctx.stroke();
      dctx.font = '700 12px system-ui, -apple-system, "Segoe UI", sans-serif';
      dctx.textAlign = "center";
      dctx.textBaseline = "middle";
      dctx.fillText("KB", 0, -2);
      dctx.font = '600 6px system-ui, -apple-system, "Segoe UI", sans-serif';
      dctx.fillText("MATCH", 0, 9);
      dctx.restore();
    };

    drawCrest(w * 0.22, h * 0.27);
    drawCrest(w * 0.72, h * 0.73);
  }

  const diffuse = new THREE.CanvasTexture(diffCanvas);
  diffuse.wrapS = THREE.RepeatWrapping;
  diffuse.wrapT = THREE.ClampToEdgeWrapping;
  diffuse.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.colorSpace = THREE.NoColorSpace;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.colorSpace = THREE.NoColorSpace;

  return { diffuse, bumpMap, roughnessMap };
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
  const radial = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const bitangent = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const perp = new THREE.Vector3();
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

      const angle = side * tiltAngle;
      dir
        .copy(tangent)
        .multiplyScalar(Math.cos(angle))
        .addScaledVector(bitangent, Math.sin(angle))
        .normalize();
      perp.crossVectors(radial, dir).normalize();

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
  return inst;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash3(ix: number, iy: number, iz: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2147483647);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function valueNoise3(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const c000 = hash3(ix, iy, iz);
  const c100 = hash3(ix + 1, iy, iz);
  const c010 = hash3(ix, iy + 1, iz);
  const c110 = hash3(ix + 1, iy + 1, iz);
  const c001 = hash3(ix, iy, iz + 1);
  const c101 = hash3(ix + 1, iy, iz + 1);
  const c011 = hash3(ix, iy + 1, iz + 1);
  const c111 = hash3(ix + 1, iy + 1, iz + 1);

  const x00 = c000 + (c100 - c000) * ux;
  const x10 = c010 + (c110 - c010) * ux;
  const x01 = c001 + (c101 - c001) * ux;
  const x11 = c011 + (c111 - c011) * ux;
  const y0 = x00 + (x10 - x00) * uy;
  const y1 = x01 + (x11 - x01) * uy;
  return y0 + (y1 - y0) * uz;
}

function fbm3(x: number, y: number, z: number, octaves: number): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    sum += amp * valueNoise3(x * freq, y * freq, z * freq);
    norm += amp;
    freq *= 2.04;
    amp *= 0.5;
  }
  return sum / norm;
}

function lerpRgb(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): [number, number, number] {
  const k = THREE.MathUtils.clamp(t, 0, 1);
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

// Unit-sphere Earth height shared by diffuse, roughness, and bump maps (zero seam, zero pole pinching)
// Bias places a lush hero continent facing the camera limb near rotation.set(0.32, -0.65, -0.25)
function sampleEarthField(nx: number, ny: number, nz: number): {
  elev: number;
  detail: number;
  cloud: number;
  heroMask: number;
  heroU: number;
  heroV: number;
} {
  // Subtle hero continent anchor on the upper-left camera-facing hemisphere (world ≈ (-0.36, 0.20, 0.91))
  const hx = -0.34;
  const hy = 0.24;
  const hz = 0.91;
  const heroDot = nx * hx + ny * hy + nz * hz;
  const heroLift = smoothstep(0.45, 0.96, heroDot) * 0.22;

  // Tangent basis around the hero anchor for gentle outfield stripes & subtle cricket pitch contour
  const tx = hz;
  const ty = 0;
  const tz = -hx;
  const tLen = Math.hypot(tx, ty, tz) || 1;
  const ux = tx / tLen;
  const uz = tz / tLen;
  const vx = hy * uz;
  const vy = hz * ux - hx * uz;
  const vz = -hy * ux;
  const heroU = (nx - hx) * ux + (nz - hz) * uz;
  const heroV = (nx - hx) * vx + (ny - hy) * vy + (nz - hz) * vz;
  const heroMask = smoothstep(0.56, 0.93, heroDot);

  const warp = fbm3(nx * 2.1 + 4.3, ny * 2.1 - 1.7, nz * 2.1 + 2.9, 3) - 0.5;
  const macro = fbm3(nx * 2.25 + warp * 0.85, ny * 2.25 + 3.1, nz * 2.25 - warp * 0.75, 4);
  const detail = fbm3(nx * 5.8 - 2.4, ny * 5.8 + 5.2, nz * 5.8 + 1.9, 3);
  const elev = macro + (detail - 0.5) * 0.16 + heroLift;

  // Domain-warped swirling cloud bands resembling Earth's weather systems
  const cw = fbm3(nx * 1.9 - 6.1, ny * 2.4 + 2.7, nz * 1.9 + 5.4, 3);
  const cloud = fbm3(
    nx * 2.8 + (cw - 0.5) * 1.65 + ny * 0.75,
    ny * 4.2 + (cw - 0.5) * 0.7,
    nz * 2.8 - (cw - 0.5) * 1.45,
    4,
  );

  return { elev, detail, cloud, heroMask, heroU, heroV };
}

function createHorizonMaps(theme: ThemeId): {
  diffuse: THREE.CanvasTexture;
} {
  // Only the Silver theme uses the lush green Earth + cricket-pitch globe; Obsidian & Daylight keep the classic moon
  if (theme !== "alabaster-silver") {
    const palette = THEME_PALETTES[theme];
    const w = 1024;
    const h = 512;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    if (ctx) {
      const rng = mulberry32(theme === "sky-daylight" ? 8021 : 5113);
      const base = makeColor(palette.horizonBase);
      const high = makeColor(palette.horizonHighlight);
      const dark = makeColor(palette.horizonShadow);

      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0.0, colorToRgba(high, 1));
      grad.addColorStop(0.42, colorToRgba(base, 1));
      grad.addColorStop(1.0, colorToRgba(dark, 1));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Sweeping planetary cloud / dust bands
      for (let i = 0; i < 42; i += 1) {
        const y = rng() * h;
        const bandH = 8 + rng() * 34;
        const isLight = rng() > 0.45;
        const g = ctx.createLinearGradient(0, y - bandH, 0, y + bandH);
        const col = isLight ? high : dark;
        const alpha = theme === "sky-daylight" ? 0.12 + rng() * 0.14 : 0.06 + rng() * 0.12;
        g.addColorStop(0, colorToRgba(col, 0));
        g.addColorStop(0.5, colorToRgba(col, alpha));
        g.addColorStop(1, colorToRgba(col, 0));
        ctx.fillStyle = g;
        ctx.fillRect(0, y - bandH, w, bandH * 2);
      }

      // Large soft lunar mare patches
      for (let i = 0; i < 28; i += 1) {
        const cx = rng() * w;
        const cy = rng() * h;
        const rx = 28 + rng() * 96;
        const g = ctx.createRadialGradient(cx, cy, rx * 0.1, cx, cy, rx);
        g.addColorStop(0, colorToRgba(dark, 0.24 + rng() * 0.18));
        g.addColorStop(1, colorToRgba(dark, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, rx, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp multi-scale lunar craters (subtle on sky-daylight)
      const craterCount = theme === "sky-daylight" ? 36 : 120;
      const craterOpacity = theme === "sky-daylight" ? 0.12 : 0.34;
      for (let i = 0; i < craterCount; i += 1) {
        const cx = rng() * w;
        const cy = rng() * h;
        const cr = 3 + rng() * rng() * 28;
        ctx.fillStyle = colorToRgba(dark, craterOpacity * (0.35 + rng() * 0.55));
        ctx.beginPath();
        ctx.arc(cx, cy, cr, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = colorToRgba(high, craterOpacity * 0.72);
        ctx.lineWidth = Math.max(0.8, cr * 0.08);
        ctx.beginPath();
        ctx.arc(cx - cr * 0.08, cy - cr * 0.08, cr * 0.96, Math.PI * 0.85, Math.PI * 1.9);
        ctx.stroke();
      }
    }

    const diffuse = new THREE.CanvasTexture(canvas);
    diffuse.wrapS = THREE.RepeatWrapping;
    diffuse.wrapT = THREE.ClampToEdgeWrapping;
    diffuse.colorSpace = THREE.SRGBColorSpace;
    return { diffuse };
  }

  const w = 768;
  const h = 384;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const img = ctx.createImageData(w, h);
    const data = img.data;

    // Rich Blue-Marble Earth oceans paired with lush Lord's/MCG turf-emerald greens
    const deepOcean: readonly [number, number, number] = [14, 72, 116];
    const shallowOcean: readonly [number, number, number] = [34, 144, 174];
    const forestGreen: readonly [number, number, number] = [22, 108, 64];
    const meadowGreen: readonly [number, number, number] = [44, 158, 90];
    const sunlitGreen: readonly [number, number, number] = [92, 194, 122];
    const pitchSand: readonly [number, number, number] = [216, 204, 158];
    const snowCap: readonly [number, number, number] = [236, 249, 244];
    const cloudCol: readonly [number, number, number] = [246, 252, 250];

    // Balanced ~52% lush emerald continents & ~48% deep sapphire ocean so coastlines pop clearly
    const seaLevel = 0.548;

    for (let y = 0; y < h; y += 1) {
      const v = (y + 0.5) / h;
      const theta = v * Math.PI;
      const sinT = Math.sin(theta);
      const ny = Math.cos(theta);
      const absLat = Math.abs(ny);

      for (let x = 0; x < w; x += 1) {
        const u = (x + 0.5) / w;
        const phi = u * Math.PI * 2;
        const nx = -Math.cos(phi) * sinT;
        const nz = Math.sin(phi) * sinT;

        const { elev, detail, cloud, heroMask, heroU, heroV } = sampleEarthField(nx, ny, nz);

        let rgb: [number, number, number];

        if (elev < seaLevel) {
          // Deep tranquil ocean warming into turquoise continental shelves near green coastlines
          const shelf = smoothstep(seaLevel - 0.14, seaLevel, elev);
          const depthTint = smoothstep(seaLevel - 0.3, seaLevel - 0.04, elev);
          rgb = lerpRgb(deepOcean, shallowOcean, shelf * 0.85 + depthTint * 0.15);
        } else {
          // Pretty layered emerald & sunlit cricket-outfield greens
          const landH = smoothstep(seaLevel, seaLevel + 0.24, elev);
          const canopy = smoothstep(0.28, 0.78, detail);
          rgb = lerpRgb(forestGreen, meadowGreen, smoothstep(0.0, 0.35, landH) * 0.55 + canopy * 0.45);
          rgb = lerpRgb(rgb, sunlitGreen, smoothstep(0.45, 0.92, landH) * 0.52);

          // Delicate coastal rim darkening/brightening for crisp Earth shoreline readability
          const coast = 1 - smoothstep(seaLevel, seaLevel + 0.018, elev);
          rgb = lerpRgb(rgb, sunlitGreen, coast * 0.22);

          // Tasteful cricket-outfield mowing stripes woven smoothly inside continents
          const stripeWave = Math.sin((heroU * 26 + heroV * 14) * Math.PI);
          const stripeAmt = stripeWave * 0.5 + 0.5;
          const stripeBlend = (0.045 + heroMask * 0.095) * (1 - smoothstep(0.75, 0.98, absLat));
          rgb = lerpRgb(rgb, sunlitGreen, stripeAmt * stripeBlend);

          // Faint organic cricket pitch oval & 22-yard sunlit strip nestled in the hero landmass
          const ovalR = Math.hypot(heroU / 0.24, heroV / 0.19);
          const boundaryRing =
            Math.exp(-Math.pow((ovalR - 1.0) / 0.032, 2)) * heroMask * 0.24;
          const innerRing =
            Math.exp(-Math.pow((ovalR - 0.46) / 0.022, 2)) * heroMask * 0.16;
          rgb = lerpRgb(rgb, snowCap, boundaryRing + innerRing);

          // Rotated subtle 22-yard pitch clearing (blended softly so it stays planetary)
          const pDist = Math.max(Math.abs(heroU) / 0.024, Math.abs(heroV) / 0.082);
          const pitchBlend = (1 - smoothstep(0.78, 1.15, pDist)) * heroMask * 0.46;
          rgb = lerpRgb(rgb, pitchSand, pitchBlend);
        }

        // Subtle polar frost tint (gentle so the globe stays predominantly green)
        const polar = smoothstep(0.84, 0.975, absLat + (detail - 0.5) * 0.14);
        rgb = lerpRgb(rgb, snowCap, polar * 0.72);

        // Wispy translucent Earth clouds drifting gracefully over ocean and meadow
        const cloudMask = smoothstep(0.58, 0.8, cloud) * 0.48;
        rgb = lerpRgb(rgb, cloudCol, cloudMask);

        const idx = (y * w + x) * 4;
        data[idx] = Math.round(rgb[0]);
        data[idx + 1] = Math.round(rgb[1]);
        data[idx + 2] = Math.round(rgb[2]);
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);
  }

  const diffuse = new THREE.CanvasTexture(canvas);
  diffuse.wrapS = THREE.RepeatWrapping;
  diffuse.wrapT = THREE.ClampToEdgeWrapping;
  diffuse.colorSpace = THREE.SRGBColorSpace;
  return { diffuse };
}

function createHorizonMoonBumpMap(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const rng = mulberry32(9241);
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 4200; i += 1) {
      const x = rng() * w;
      const y = rng() * h;
      const r = 0.8 + rng() * 2.8;
      const v = Math.floor(96 + rng() * 64);
      ctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 95; i += 1) {
      const cx = rng() * w;
      const cy = rng() * h;
      const cr = 2 + rng() * rng() * 18;
      const inner = ctx.createRadialGradient(cx, cy, cr * 0.1, cx, cy, cr);
      inner.addColorStop(0, "rgba(44,44,44,0.65)");
      inner.addColorStop(0.75, "rgba(70,70,70,0.45)");
      inner.addColorStop(0.92, "rgba(218,218,218,0.55)");
      inner.addColorStop(1, "rgba(128,128,128,0)");
      ctx.fillStyle = inner;
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const bump = new THREE.CanvasTexture(canvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.ClampToEdgeWrapping;
  bump.colorSpace = THREE.NoColorSpace;
  return bump;
}

function createHorizonBumpAndRoughness(): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 256;
  const bCanvas = document.createElement("canvas");
  bCanvas.width = w;
  bCanvas.height = h;
  const bctx = bCanvas.getContext("2d");

  const rCanvas = document.createElement("canvas");
  rCanvas.width = w;
  rCanvas.height = h;
  const rctx = rCanvas.getContext("2d");

  if (bctx && rctx) {
    const bImg = bctx.createImageData(w, h);
    const rImg = rctx.createImageData(w, h);
    const bData = bImg.data;
    const rData = rImg.data;
    const seaLevel = 0.548;

    for (let y = 0; y < h; y += 1) {
      const theta = ((y + 0.5) / h) * Math.PI;
      const sinT = Math.sin(theta);
      const ny = Math.cos(theta);

      for (let x = 0; x < w; x += 1) {
        const phi = ((x + 0.5) / w) * Math.PI * 2;
        const nx = -Math.cos(phi) * sinT;
        const nz = Math.sin(phi) * sinT;

        const { elev, detail, cloud } = sampleEarthField(nx, ny, nz);
        const isLand = elev >= seaLevel;

        // Soft continental relief (zero lunar craters)
        const bumpNorm = isLand
          ? 0.52 + smoothstep(seaLevel, seaLevel + 0.28, elev) * 0.34 + (detail - 0.5) * 0.14
          : 0.46 + (detail - 0.5) * 0.04;
        const bVal = Math.round(THREE.MathUtils.clamp(bumpNorm, 0, 1) * 255);

        // Oceans shimmer softly (low roughness); emerald continents stay velvety matte
        const cloudAmt = smoothstep(0.58, 0.8, cloud);
        const baseRough = isLand ? 0.88 : 0.34;
        const rough = baseRough + (0.78 - baseRough) * cloudAmt * 0.7;
        const rVal = Math.round(THREE.MathUtils.clamp(rough, 0, 1) * 255);

        const idx = (y * w + x) * 4;
        bData[idx] = bVal;
        bData[idx + 1] = bVal;
        bData[idx + 2] = bVal;
        bData[idx + 3] = 255;

        rData[idx] = rVal;
        rData[idx + 1] = rVal;
        rData[idx + 2] = rVal;
        rData[idx + 3] = 255;
      }
    }

    bctx.putImageData(bImg, 0, 0);
    rctx.putImageData(rImg, 0, 0);
  }

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.colorSpace = THREE.NoColorSpace;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.colorSpace = THREE.NoColorSpace;

  return { bumpMap, roughnessMap };
}

function createRockBumpMap(): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const bCanvas = document.createElement("canvas");
  bCanvas.width = size;
  bCanvas.height = size;
  const bctx = bCanvas.getContext("2d");

  const rCanvas = document.createElement("canvas");
  rCanvas.width = size;
  rCanvas.height = size;
  const rctx = rCanvas.getContext("2d");

  if (bctx && rctx) {
    const rng = mulberry32(3319);
    bctx.fillStyle = "#808080";
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = "#c8c8c8";
    rctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 2400; i += 1) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 1 + rng() * 5;
      const v = Math.floor(68 + rng() * 124);
      bctx.fillStyle = `rgba(${v},${v},${v},0.26)`;
      bctx.beginPath();
      bctx.arc(x, y, r, 0, Math.PI * 2);
      bctx.fill();

      const rv = Math.floor(170 + rng() * 78);
      rctx.fillStyle = `rgba(${rv},${rv},${rv},0.24)`;
      rctx.beginPath();
      rctx.arc(x, y, r * 1.1, 0, Math.PI * 2);
      rctx.fill();
    }

    for (let i = 0; i < 36; i += 1) {
      const cx = rng() * size;
      const cy = rng() * size;
      const cr = 3 + rng() * 12;
      const g = bctx.createRadialGradient(cx, cy, cr * 0.1, cx, cy, cr);
      g.addColorStop(0, "rgba(32,32,32,0.75)");
      g.addColorStop(0.82, "rgba(210,210,210,0.48)");
      g.addColorStop(1, "rgba(128,128,128,0)");
      bctx.fillStyle = g;
      bctx.beginPath();
      bctx.arc(cx, cy, cr, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.colorSpace = THREE.NoColorSpace;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.colorSpace = THREE.NoColorSpace;

  return { bumpMap, roughnessMap };
}

function createMiniRingAlphaTexture(): THREE.CanvasTexture {
  const size = 256;
  const half = size * 0.5;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // RingGeometry(1.42, 2.28) planar UVs span [0,1]^2 centered at (0.5, 0.5),
    // with inner radius ~0.311 (1.42/2.28 * 0.5) and outer radius 0.5.
    ctx.fillStyle = "rgb(0,0,0)";
    ctx.fillRect(0, 0, size, size);
    const g = ctx.createRadialGradient(half, half, half * 0.62, half, half, half * 1.0);
    g.addColorStop(0.0, "rgb(0,0,0)");
    g.addColorStop(0.14, "rgb(185,185,185)");
    g.addColorStop(0.32, "rgb(245,245,245)");
    g.addColorStop(0.46, "rgb(145,145,145)");
    // Crisp Cassini-style division
    g.addColorStop(0.56, "rgb(28,28,28)");
    g.addColorStop(0.64, "rgb(220,220,220)");
    g.addColorStop(0.84, "rgb(165,165,165)");
    g.addColorStop(1.0, "rgb(0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

function createSculptedAsteroidGeometry(seed: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const pos = geo.attributes.position;
  if (!pos) return geo;

  const rng = mulberry32(seed);
  const p1 = rng() * Math.PI * 2;
  const p2 = rng() * Math.PI * 2;
  const p3 = rng() * Math.PI * 2;
  const f1 = 1.6 + rng() * 0.9;
  const f2 = 2.6 + rng() * 1.1;
  const f3 = 3.8 + rng() * 1.4;
  const shearX = (rng() - 0.5) * 0.24;
  const shearY = (rng() - 0.5) * 0.24;

  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const n = v.clone().normalize();
    // Deterministic displacement keyed purely on unit direction keeps seams watertight
    const low =
      Math.sin(n.x * f1 + p1) * Math.cos(n.y * (f1 * 0.92) + p2) * 0.2 +
      Math.sin(n.z * (f1 * 1.15) + p3) * 0.14;
    const mid =
      Math.cos(n.y * f2 - n.x * 1.9 + p2) * 0.085 +
      Math.sin(n.z * f2 + n.y * 1.4 - p1) * 0.07;
    const ridge = Math.abs(Math.sin(n.x * f3 + n.z * (f3 * 0.8) + p3)) * -0.07;
    // Slight flat shear facets for chiseled space-rock silhouette
    const planeCut = Math.max(-0.14, Math.min(0.14, n.x * shearX + n.y * shearY));
    const radialScale = THREE.MathUtils.clamp(0.92 + low + mid + ridge + planeCut, 0.58, 1.24);

    v.copy(n).multiplyScalar(radialScale);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createFresnelMaterial(
  colorA: string,
  colorB: string,
  power: number,
  opacity: number,
  side: THREE.Side,
  additive: boolean,
  lightBias: THREE.Vector3,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      uColorA: { value: makeColor(colorA) },
      uColorB: { value: makeColor(colorB) },
      uPower: { value: power },
      uOpacity: { value: opacity },
      uPulse: { value: 0.0 },
      uIsBackHalo: { value: side === THREE.BackSide ? 1.0 : 0.0 },
      uLightDir: { value: lightBias.clone().normalize() },
      uCoolDir: { value: new THREE.Vector3(0.65, -0.58, 0.42).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uPower;
      uniform float uOpacity;
      uniform float uPulse;
      uniform float uIsBackHalo;
      uniform vec3 uLightDir;
      uniform vec3 uCoolDir;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec3 n = normalize(vNormalView);
        vec3 v = normalize(vViewPos);
        float ndotv = abs(dot(n, v));
        // FrontSide: razor-crisp limb rim; BackSide: soft corona fading cleanly to zero at outer edge
        float frontRim = pow(clamp(1.0 - ndotv, 0.0, 1.0), uPower);
        float backHalo = pow(clamp(ndotv, 0.0, 1.0), uPower);
        float rim = mix(frontRim, backHalo, uIsBackHalo);
        float keyMask = clamp(dot(n, uLightDir) * 0.65 + 0.52, 0.0, 1.0);
        float coolMask = clamp(dot(n, uCoolDir) * 0.72 + 0.25, 0.0, 1.0);
        vec3 tint = mix(uColorB, uColorA, clamp(keyMask * 1.15 - coolMask * 0.35, 0.0, 1.0));
        float crescent = mix(0.28, 1.25, keyMask) + coolMask * 0.32;
        float alpha = clamp(rim * uOpacity * (crescent + uPulse * 0.75), 0.0, 1.0);
        gl_FragColor = vec4(tint * (1.0 + uPulse * 0.45), alpha);
      }
    `,
  });
}

function createStarfieldMaterial(
  palette: SolarThemePalette,
  opacity: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: palette.starAdditive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uColorA: { value: makeColor(palette.starColorA) },
      uColorB: { value: makeColor(palette.starColorB) },
      uOpacity: { value: opacity },
      uMotion: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute float aSpeed;
      attribute float aTone;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uMotion;
      varying float vTwinkle;
      varying float vTone;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float wave = sin(uTime * aSpeed + aPhase) * 0.5 + 0.5;
        vTwinkle = mix(0.86, 0.45 + wave * 0.55, uMotion);
        vTone = aTone;
        float distScale = clamp(13.0 / max(2.2, -mvPosition.z), 0.45, 2.2);
        gl_PointSize = aSize * distScale * uPixelRatio;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uOpacity;
      varying float vTwinkle;
      varying float vTone;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;
        float core = smoothstep(0.48, 0.0, d);
        float pinpoint = pow(core, 2.6);
        float halo = pow(core, 1.35) * 0.28;
        float alpha = clamp((pinpoint + halo) * uOpacity * vTwinkle, 0.0, 1.0);
        vec3 col = mix(uColorB, uColorA, vTone);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function createNebulaMaterial(
  palette: SolarThemePalette,
  opacityScale: number,
  seedShift: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: palette.nebulaAdditive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: makeColor(palette.nebulaColorA) },
      uColorB: { value: makeColor(palette.nebulaColorB) },
      uOpacity: { value: palette.nebulaOpacity * opacityScale },
      uSeed: { value: seedShift },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uOpacity;
      uniform float uSeed;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float sum = 0.0;
        float amp = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          sum += amp * noise(p);
          p = rot * p * 2.04 + vec2(1.7, 9.2);
          amp *= 0.5;
        }
        return sum;
      }

      void main() {
        vec2 p = vUv - 0.5;
        // Soft tapered diagonal shaft envelope so edges vanish seamlessly
        float along = smoothstep(0.52, 0.08, abs(p.x));
        float across = exp(-pow(p.y * 3.15, 2.0));
        float beam = along * across;

        vec2 flow = vec2(vUv.x * 3.6 + uSeed + uTime * 0.022, vUv.y * 2.6 - uTime * 0.012);
        float wispA = fbm(flow);
        float wispB = fbm(flow * 1.85 + vec2(wispA * 1.35, -wispA * 0.65));
        float density = smoothstep(0.24, 0.88, wispA * 0.55 + wispB * 0.52);

        // Bright subtle core streak running along the center of the beam
        float spine = exp(-pow((p.y + (wispA - 0.5) * 0.14) * 7.5, 2.0)) * along * 0.42;
        float alpha = clamp((beam * density * 0.92 + spine) * uOpacity, 0.0, 0.95);
        vec3 col = mix(uColorB, uColorA, clamp(wispB * 0.9 + spine * 1.3, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function createCometRingShader(
  colorHex: string,
  accentHex: string,
  baseOpacity: number,
  additive: boolean,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      uColor: { value: makeColor(colorHex) },
      uAccent: { value: makeColor(accentHex) },
      uOpacity: { value: baseOpacity },
      uArcAngle: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uAccent;
      uniform float uOpacity;
      uniform float uArcAngle;
      varying vec2 vUv;
      void main() {
        float tau = 6.28318530718;
        float diff = mod(vUv.x * tau - uArcAngle + tau * 2.0, tau);
        // Subtle luminous comet trail hugging the hairline orbit
        float head = exp(-pow((diff - 0.06) * 6.5, 2.0));
        float tail = smoothstep(2.1, 0.0, diff) * 0.55;
        float gleam = max(head, tail);
        vec3 col = mix(uColor, uAccent, clamp(gleam * 0.9, 0.0, 1.0));
        float alpha = clamp(uOpacity * (0.62 + gleam * 1.65), 0.0, 0.95);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function applyThemeToResources(res: SceneResources, theme: ThemeId): void {
  const p = THEME_PALETTES[theme];
  res.palette = p;

  res.renderer.toneMappingExposure = p.exposure;

  res.keyLight.color.set(p.keyLight);
  res.keyLight.intensity = p.keyIntensity;
  res.rimLight.color.set(p.rimLight);
  res.rimLight.intensity = p.rimIntensity;
  res.fillLight.color.set(p.fillLight);
  res.fillLight.intensity = p.fillIntensity;
  res.hemiLight.color.set(p.hemiSky);
  res.hemiLight.groundColor.set(p.hemiGround);
  res.hemiLight.intensity = p.hemiIntensity;

  // Toggle eclipse orb vs classic cherry-crimson cricket ball (Silver theme ONLY)
  res.eclipseGroup.visible = !p.useCricketBall;
  res.cricketBallGroup.visible = p.useCricketBall;

  res.eclipseMat.color.set(p.coreColor);
  res.eclipseMat.metalness = p.coreMetalness;
  res.eclipseMat.roughness = p.coreRoughness;
  res.eclipseMat.clearcoat = p.coreClearcoat;
  res.eclipseMat.envMapIntensity = p.coreEnvIntensity;
  res.eclipseMat.needsUpdate = true;

  res.eclipseRimMat.uniforms.uColorA!.value = makeColor(p.rimGlowA);
  res.eclipseRimMat.uniforms.uColorB!.value = makeColor(p.rimGlowB);
  res.eclipseRimMat.uniforms.uOpacity!.value = p.rimIntensityShader;
  res.eclipseRimMat.blending = p.isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
  res.eclipseRimMat.needsUpdate = true;

  res.eclipseCoronaMat.uniforms.uColorA!.value = makeColor(p.coronaColor);
  res.eclipseCoronaMat.uniforms.uColorB!.value = makeColor(p.rimGlowB);
  res.eclipseCoronaMat.uniforms.uOpacity!.value = p.coronaOpacity;
  res.eclipseCoronaMat.blending = p.isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
  res.eclipseCoronaMat.needsUpdate = true;

  res.cricketBallRimMat.uniforms.uColorA!.value = makeColor(p.ballRimTint);
  res.cricketBallRimMat.uniforms.uColorB!.value = makeColor(p.ballRimTint);
  res.cricketBallRimMat.uniforms.uOpacity!.value = p.ballRimOpacity;

  // Concentric orbital rings
  for (const ring of res.rings) {
    if (ring.isShader) {
      const mat = ring.mat as THREE.ShaderMaterial;
      mat.uniforms.uColor!.value = makeColor(p.ringColor);
      mat.uniforms.uAccent!.value = makeColor(p.ringAccentColor);
      mat.uniforms.uOpacity!.value = ring.spec.opacity * p.ringOpacityScale;
      mat.blending = p.ringAdditive ? THREE.AdditiveBlending : THREE.NormalBlending;
      mat.needsUpdate = true;
    } else {
      const mat = ring.mat as THREE.MeshBasicMaterial;
      mat.color.set(p.ringColor);
      mat.opacity = ring.spec.opacity * p.ringOpacityScale;
      mat.blending = p.ringAdditive ? THREE.AdditiveBlending : THREE.NormalBlending;
      mat.needsUpdate = true;
    }
  }

  // Orbiting planets & moons
  for (const planet of res.planets) {
    const shadeColor =
      planet.spec.shade === "light"
        ? p.planetLight
        : planet.spec.shade === "dark"
          ? p.planetDark
          : p.planetMid;
    planet.spinMesh.material.color.set(shadeColor);
    planet.spinMesh.material.metalness = p.isLight
      ? planet.spec.metalness * 0.72
      : planet.spec.metalness;
    planet.spinMesh.material.roughness = planet.spec.roughness;
    planet.spinMesh.material.envMapIntensity = p.isLight ? 1.05 : 1.35;
    planet.spinMesh.material.needsUpdate = true;

    if (planet.rimMat) {
      planet.rimMat.uniforms.uColorA!.value = makeColor(p.planetRimTint);
      planet.rimMat.uniforms.uColorB!.value = makeColor(p.planetLight);
      planet.rimMat.uniforms.uOpacity!.value = p.planetRimOpacity;
      planet.rimMat.blending = p.isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
      planet.rimMat.needsUpdate = true;
    }

    if (planet.miniRingMat) {
      planet.miniRingMat.color.set(p.planetRingColor);
      planet.miniRingMat.opacity = p.planetRingOpacity;
      planet.miniRingMat.needsUpdate = true;
    }
  }

  // Giant distant horizon planet: lush Earth/cricket-pitch globe ONLY on Silver; classic moon on Obsidian & Daylight
  const isEarthHorizon = theme === "alabaster-silver";
  res.horizonSphereMat.map = res.horizonTextures[theme];
  res.horizonSphereMat.bumpMap = isEarthHorizon ? res.horizonEarthBump : res.horizonMoonBump;
  res.horizonSphereMat.bumpScale = isEarthHorizon ? 0.024 : 0.045;
  res.horizonSphereMat.roughnessMap = isEarthHorizon ? res.horizonEarthRoughness : null;
  res.horizonSphereMat.color.set(
    isEarthHorizon ? "#ebf5ef" : p.isLight ? "#f4f4f5" : "#d4d8de",
  );
  res.horizonSphereMat.roughness = isEarthHorizon
    ? 1.0
    : theme === "sky-daylight"
      ? 0.78
      : 0.9;
  res.horizonSphereMat.metalness = isEarthHorizon
    ? 0.04
    : theme === "obsidian-silver"
      ? 0.22
      : 0.08;
  res.horizonSphereMat.envMapIntensity = isEarthHorizon ? 0.72 : 1.0;
  res.horizonSphereMat.needsUpdate = true;

  res.horizonRimMat.uniforms.uColorA!.value = makeColor(p.horizonRimA);
  res.horizonRimMat.uniforms.uColorB!.value = makeColor(p.horizonRimB);
  res.horizonRimMat.uniforms.uOpacity!.value = p.horizonRimOpacity;
  res.horizonRimMat.blending = p.horizonAdditiveRim
    ? THREE.AdditiveBlending
    : THREE.NormalBlending;
  res.horizonRimMat.needsUpdate = true;

  res.horizonOuterMat.uniforms.uColorA!.value = makeColor(p.horizonRimA);
  res.horizonOuterMat.uniforms.uColorB!.value = makeColor(p.horizonRimB);
  res.horizonOuterMat.uniforms.uOpacity!.value = p.horizonOuterOpacity;
  res.horizonOuterMat.blending = p.horizonAdditiveRim
    ? THREE.AdditiveBlending
    : THREE.NormalBlending;
  res.horizonOuterMat.needsUpdate = true;

  // Asteroids
  res.asteroidMat.color.set(p.asteroidLight);
  res.asteroidMat.emissive.set(p.asteroidDark);
  res.asteroidMat.emissiveIntensity = p.isLight ? 0.14 : 0.18;
  res.asteroidMat.metalness = p.asteroidMetalness;
  res.asteroidMat.roughness = p.asteroidRoughness;
  res.asteroidMat.needsUpdate = true;

  // Starfield & dust
  res.starsMat.uniforms.uColorA!.value = makeColor(p.starColorA);
  res.starsMat.uniforms.uColorB!.value = makeColor(p.starColorB);
  res.starsMat.uniforms.uOpacity!.value = p.starOpacity;
  res.starsMat.blending = p.starAdditive ? THREE.AdditiveBlending : THREE.NormalBlending;
  res.starsMat.needsUpdate = true;

  res.dustMat.uniforms.uColorA!.value = makeColor(p.starColorA);
  res.dustMat.uniforms.uColorB!.value = makeColor(p.starColorB);
  res.dustMat.uniforms.uOpacity!.value = p.dustOpacity;
  res.dustMat.blending = p.starAdditive ? THREE.AdditiveBlending : THREE.NormalBlending;
  res.dustMat.needsUpdate = true;

  // Diagonal nebula streak
  res.nebulaMainMat.uniforms.uColorA!.value = makeColor(p.nebulaColorA);
  res.nebulaMainMat.uniforms.uColorB!.value = makeColor(p.nebulaColorB);
  res.nebulaMainMat.uniforms.uOpacity!.value = p.nebulaOpacity;
  res.nebulaMainMat.blending = p.nebulaAdditive
    ? THREE.AdditiveBlending
    : THREE.NormalBlending;
  res.nebulaMainMat.needsUpdate = true;

  res.nebulaEchoMat.uniforms.uColorA!.value = makeColor(p.nebulaColorA);
  res.nebulaEchoMat.uniforms.uColorB!.value = makeColor(p.nebulaColorB);
  res.nebulaEchoMat.uniforms.uOpacity!.value = p.nebulaOpacity * 0.48;
  res.nebulaEchoMat.blending = p.nebulaAdditive
    ? THREE.AdditiveBlending
    : THREE.NormalBlending;
  res.nebulaEchoMat.needsUpdate = true;

  // Update shockwave blend mode cleanly
  for (const wave of res.pulseWaves) {
    wave.mesh.material.blending = p.pulseAdditive
      ? THREE.AdditiveBlending
      : THREE.NormalBlending;
    wave.mesh.material.needsUpdate = true;
  }
}

function layoutForViewport(res: SceneResources, width: number, height: number): void {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const aspect = safeW / safeH;

  res.camera.aspect = aspect;
  res.camera.position.z =
    aspect < 0.85 ? BASE_CAMERA_Z + 1.8 : aspect < 1.15 ? BASE_CAMERA_Z + 0.8 : BASE_CAMERA_Z;
  res.camera.updateProjectionMatrix();

  const isDesktopWide = aspect > 1.1;
  const solarScale = isDesktopWide
    ? THREE.MathUtils.clamp(aspect / 1.62, 0.84, 1.06)
    : THREE.MathUtils.clamp(aspect / 0.92, 0.56, 0.78);

  res.solarGroup.scale.setScalar(solarScale);
  res.solarGroup.position.set(
    isDesktopWide ? 0.55 : 0.0,
    isDesktopWide ? 0.15 : -0.45,
    0,
  );

  // Giant curved horizon planet tucked upper-right behind right cards
  if (isDesktopWide) {
    const frustumHalfWAtZ =
      Math.tan(THREE.MathUtils.degToRad(BASE_CAMERA_FOV * 0.5)) *
      (res.camera.position.z + 7.5) *
      aspect;
    res.horizonGroup.position.set(
      Math.max(5.85, frustumHalfWAtZ * 0.6),
      1.35,
      -7.5,
    );
    res.horizonGroup.scale.setScalar(THREE.MathUtils.clamp(aspect / 1.55, 0.92, 1.24));
  } else {
    res.horizonGroup.position.set(3.2, 2.75, -8.2);
    res.horizonGroup.scale.setScalar(0.8);
  }

  // Spread asteroids comfortably to viewport edges across aspect ratios
  const spreadX = isDesktopWide ? THREE.MathUtils.clamp(aspect / 1.68, 0.78, 1.22) : 0.62;
  const spreadY = isDesktopWide ? 1.0 : 0.92;
  for (const ast of res.asteroids) {
    ast.basePos.set(
      ast.spec.pos[0] * spreadX,
      ast.spec.pos[1] * spreadY,
      ast.spec.pos[2],
    );
    ast.mesh.position.copy(ast.basePos);
  }
}

export function SolarSystemBg({
  theme,
  flash,
  lastBallKind,
  showCenterSystem = true,
  className,
}: SolarSystemBgProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const resourcesRef = useRef<SceneResources | null>(null);
  const themeRef = useRef<ThemeId>(theme);
  const showCenterRef = useRef<boolean>(showCenterSystem);
  const lastBallKindRef = useRef<OutcomeKind | undefined>(lastBallKind);
  const lastFlashIdRef = useRef<number | null>(null);
  const boostRef = useRef<number>(0);
  const pulseGlowRef = useRef<number>(0);
  const pulseColorRef = useRef<THREE.Color>(new THREE.Color("#ffffff"));
  const requestRenderRef = useRef<(() => void) | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  themeRef.current = theme;
  showCenterRef.current = showCenterSystem;
  lastBallKindRef.current = lastBallKind;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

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
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = THEME_PALETTES[themeRef.current].exposure;

    const canvas = renderer.domElement;
    canvas.style.position = "absolute";
    canvas.style.inset = "0";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    canvas.setAttribute("aria-hidden", "true");
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(BASE_CAMERA_FOV, 1, 0.1, 120);
    camera.position.set(0, 0, BASE_CAMERA_Z);

    const envTarget = createStudioEnvironment(renderer);
    scene.environment = envTarget.texture;

    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(obj: T): T => {
      disposables.push(obj);
      return obj;
    };

    const initialPalette = THEME_PALETTES[themeRef.current];

    // ── Studio Lighting Rig ──
    const hemiLight = new THREE.HemisphereLight(
      initialPalette.hemiSky,
      initialPalette.hemiGround,
      initialPalette.hemiIntensity,
    );
    const keyLight = new THREE.DirectionalLight(
      initialPalette.keyLight,
      initialPalette.keyIntensity,
    );
    keyLight.position.set(-5.8, 6.2, 5.8);
    const rimLight = new THREE.DirectionalLight(
      initialPalette.rimLight,
      initialPalette.rimIntensity,
    );
    rimLight.position.set(6.4, 4.2, -4.5);
    const fillLight = new THREE.DirectionalLight(
      initialPalette.fillLight,
      initialPalette.fillIntensity,
    );
    fillLight.position.set(-4.5, -3.5, 3.2);
    const flashLight = new THREE.PointLight("#ffffff", 0, 14, 1.5);
    flashLight.position.set(0.55, 0.15, 2.2);

    scene.add(hemiLight, keyLight, rimLight, fillLight, flashLight);

    // ── 1. Cosmic Starfield + Near Micro-Dust ──
    const starRng = mulberry32(202612);
    const starPos = new Float32Array(STAR_COUNT * 3);
    const starSize = new Float32Array(STAR_COUNT);
    const starPhase = new Float32Array(STAR_COUNT);
    const starSpeed = new Float32Array(STAR_COUNT);
    const starTone = new Float32Array(STAR_COUNT);

    for (let i = 0; i < STAR_COUNT; i += 1) {
      const z = -3.8 - starRng() * 20.0;
      const spread = 12.0 + Math.abs(z) * 1.15;
      starPos[i * 3] = (starRng() - 0.5) * spread * 2.1;
      starPos[i * 3 + 1] = (starRng() - 0.5) * spread * 1.25;
      starPos[i * 3 + 2] = z;
      const mag = starRng();
      starSize[i] = mag > 0.96 ? 4.6 + starRng() * 2.4 : mag > 0.8 ? 2.6 + starRng() * 1.5 : 1.15 + starRng() * 1.3;
      starPhase[i] = starRng() * Math.PI * 2;
      starSpeed[i] = 0.65 + starRng() * 1.9;
      starTone[i] = starRng() > 0.36 ? 0.65 + starRng() * 0.35 : starRng() * 0.5;
    }

    const starGeo = track(new THREE.BufferGeometry());
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute("aSize", new THREE.BufferAttribute(starSize, 1));
    starGeo.setAttribute("aPhase", new THREE.BufferAttribute(starPhase, 1));
    starGeo.setAttribute("aSpeed", new THREE.BufferAttribute(starSpeed, 1));
    starGeo.setAttribute("aTone", new THREE.BufferAttribute(starTone, 1));

    const starsMat = track(createStarfieldMaterial(initialPalette, initialPalette.starOpacity));
    starsMat.uniforms.uPixelRatio!.value = dpr;
    const starsPoints = new THREE.Points(starGeo, starsMat);
    scene.add(starsPoints);

    const dustPos = new Float32Array(DUST_COUNT * 3);
    const dustSize = new Float32Array(DUST_COUNT);
    const dustPhase = new Float32Array(DUST_COUNT);
    const dustSpeed = new Float32Array(DUST_COUNT);
    const dustTone = new Float32Array(DUST_COUNT);
    for (let i = 0; i < DUST_COUNT; i += 1) {
      dustPos[i * 3] = (starRng() - 0.5) * 16.5;
      dustPos[i * 3 + 1] = (starRng() - 0.5) * 9.5;
      dustPos[i * 3 + 2] = -3.2 + starRng() * 5.2;
      dustSize[i] = 1.6 + starRng() * 2.1;
      dustPhase[i] = starRng() * Math.PI * 2;
      dustSpeed[i] = 0.4 + starRng() * 0.9;
      dustTone[i] = 0.5 + starRng() * 0.5;
    }
    const dustGeo = track(new THREE.BufferGeometry());
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute("aSize", new THREE.BufferAttribute(dustSize, 1));
    dustGeo.setAttribute("aPhase", new THREE.BufferAttribute(dustPhase, 1));
    dustGeo.setAttribute("aSpeed", new THREE.BufferAttribute(dustSpeed, 1));
    dustGeo.setAttribute("aTone", new THREE.BufferAttribute(dustTone, 1));

    const dustMat = track(createStarfieldMaterial(initialPalette, initialPalette.dustOpacity));
    dustMat.uniforms.uPixelRatio!.value = dpr;
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);

    // ── Diagonal Volumetric Nebula / Dust Light Shaft (bottom-left -> top-right) ──
    const nebulaMainGeo = track(new THREE.PlaneGeometry(24, 6.8));
    const nebulaMainMat = track(createNebulaMaterial(initialPalette, 1.0, 0.0));
    const nebulaMainMesh = new THREE.Mesh(nebulaMainGeo, nebulaMainMat);
    nebulaMainMesh.position.set(0.3, 0.15, -5.6);
    nebulaMainMesh.rotation.z = 0.62;
    scene.add(nebulaMainMesh);

    const nebulaEchoGeo = track(new THREE.PlaneGeometry(20, 4.6));
    const nebulaEchoMat = track(createNebulaMaterial(initialPalette, 0.48, 3.8));
    const nebulaEchoMesh = new THREE.Mesh(nebulaEchoGeo, nebulaEchoMat);
    nebulaEchoMesh.position.set(1.1, -0.45, -6.2);
    nebulaEchoMesh.rotation.z = 0.48;
    scene.add(nebulaEchoMesh);

    // ── 2. Giant Curved Distant Planet Horizon (Upper-Right) ──
    const horizonGroup = new THREE.Group();
    const horizonRadius = 4.65;
    const horizonTextures: Record<ThemeId, THREE.CanvasTexture> = {
      "obsidian-silver": track(createHorizonMaps("obsidian-silver").diffuse),
      "alabaster-silver": track(createHorizonMaps("alabaster-silver").diffuse),
      "sky-daylight": track(createHorizonMaps("sky-daylight").diffuse),
    };
    const horizonMoonBump = track(createHorizonMoonBumpMap());
    const { bumpMap: horizonEarthBumpRaw, roughnessMap: horizonEarthRoughnessRaw } =
      createHorizonBumpAndRoughness();
    const horizonEarthBump = track(horizonEarthBumpRaw);
    const horizonEarthRoughness = track(horizonEarthRoughnessRaw);

    const startEarth = themeRef.current === "alabaster-silver";
    const horizonGeo = track(new THREE.SphereGeometry(horizonRadius, 72, 56));
    const horizonSphereMat = track(
      new THREE.MeshStandardMaterial({
        map: horizonTextures[themeRef.current],
        bumpMap: startEarth ? horizonEarthBump : horizonMoonBump,
        bumpScale: startEarth ? 0.024 : 0.045,
        roughnessMap: startEarth ? horizonEarthRoughness : null,
        roughness: startEarth ? 1.0 : themeRef.current === "sky-daylight" ? 0.78 : 0.9,
        metalness: startEarth ? 0.04 : themeRef.current === "obsidian-silver" ? 0.22 : 0.08,
        envMapIntensity: startEarth ? 0.72 : 1.0,
        color: startEarth ? "#ebf5ef" : initialPalette.isLight ? "#f4f4f5" : "#d4d8de",
      }),
    );
    const horizonMesh = new THREE.Mesh(horizonGeo, horizonSphereMat);
    horizonMesh.rotation.set(0.32, -0.65, -0.25);
    horizonGroup.add(horizonMesh);

    const horizonRimGeo = track(new THREE.SphereGeometry(horizonRadius * 1.018, 64, 48));
    const horizonRimMat = track(
      createFresnelMaterial(
        initialPalette.horizonRimA,
        initialPalette.horizonRimB,
        3.6,
        initialPalette.horizonRimOpacity,
        THREE.FrontSide,
        initialPalette.horizonAdditiveRim,
        new THREE.Vector3(-0.78, 0.68, 0.25),
      ),
    );
    horizonGroup.add(new THREE.Mesh(horizonRimGeo, horizonRimMat));

    const horizonOuterGeo = track(new THREE.SphereGeometry(horizonRadius * 1.12, 48, 36));
    const horizonOuterMat = track(
      createFresnelMaterial(
        initialPalette.horizonRimA,
        initialPalette.horizonRimB,
        2.1,
        initialPalette.horizonOuterOpacity,
        THREE.BackSide,
        initialPalette.horizonAdditiveRim,
        new THREE.Vector3(-0.72, 0.72, 0.2),
      ),
    );
    horizonGroup.add(new THREE.Mesh(horizonOuterGeo, horizonOuterMat));
    scene.add(horizonGroup);

    // ── 3. Central Solar System ──
    const solarGroup = new THREE.Group();
    const solarTiltGroup = new THREE.Group();
    solarGroup.add(solarTiltGroup);
    scene.add(solarGroup);

    const heroCoreGroup = new THREE.Group();
    solarTiltGroup.add(heroCoreGroup);

    // 3a. Eclipse Hero Sphere (Obsidian & Sky Daylight)
    const eclipseGroup = new THREE.Group();
    const heroSphereGeo = track(new THREE.SphereGeometry(HERO_RADIUS, 64, 64));
    const eclipseMat = track(
      new THREE.MeshPhysicalMaterial({
        color: initialPalette.coreColor,
        metalness: initialPalette.coreMetalness,
        roughness: initialPalette.coreRoughness,
        clearcoat: initialPalette.coreClearcoat,
        clearcoatRoughness: 0.06,
        envMapIntensity: initialPalette.coreEnvIntensity,
      }),
    );
    eclipseGroup.add(new THREE.Mesh(heroSphereGeo, eclipseMat));

    const eclipseRimGeo = track(new THREE.SphereGeometry(HERO_RADIUS * 1.016, 64, 64));
    const eclipseRimMat = track(
      createFresnelMaterial(
        initialPalette.rimGlowA,
        initialPalette.rimGlowB,
        2.75,
        initialPalette.rimIntensityShader,
        THREE.FrontSide,
        !initialPalette.isLight,
        new THREE.Vector3(-0.62, 0.72, 0.34),
      ),
    );
    eclipseGroup.add(new THREE.Mesh(eclipseRimGeo, eclipseRimMat));

    const eclipseCoronaGeo = track(new THREE.SphereGeometry(HERO_RADIUS * 1.32, 48, 48));
    const eclipseCoronaMat = track(
      createFresnelMaterial(
        initialPalette.coronaColor,
        initialPalette.rimGlowB,
        2.1,
        initialPalette.coronaOpacity,
        THREE.BackSide,
        !initialPalette.isLight,
        new THREE.Vector3(-0.55, 0.65, 0.25),
      ),
    );
    eclipseGroup.add(new THREE.Mesh(eclipseCoronaGeo, eclipseCoronaMat));
    heroCoreGroup.add(eclipseGroup);

    // 3b. Cherry-Crimson Red Leather Cricket Ball + White Seam (Alabaster Silver ONLY)
    const cricketBallGroup = new THREE.Group();
    cricketBallGroup.rotation.set(0.32, 0.45, -0.46);
    const leatherMaps = createLeatherMaps();
    track(leatherMaps.diffuse);
    track(leatherMaps.bumpMap);
    track(leatherMaps.roughnessMap);

    const cricketBallMat = track(
      new THREE.MeshPhysicalMaterial({
        map: leatherMaps.diffuse,
        bumpMap: leatherMaps.bumpMap,
        bumpScale: 0.022,
        roughnessMap: leatherMaps.roughnessMap,
        roughness: 0.34,
        metalness: 0.06,
        clearcoat: 0.85,
        clearcoatRoughness: 0.16,
        envMapIntensity: 1.32,
      }),
    );
    cricketBallGroup.add(new THREE.Mesh(heroSphereGeo, cricketBallMat));

    // Raised equatorial seam lips + bright cotton white stitches
    const seamLipGeo = track(new THREE.TorusGeometry(HERO_RADIUS * 0.999, 0.021, 14, 128));
    seamLipGeo.rotateX(Math.PI / 2);
    const seamLipMat = track(
      new THREE.MeshStandardMaterial({
        color: "#6b0810",
        roughness: 0.64,
        metalness: 0.05,
      }),
    );
    const lipTop = new THREE.Mesh(seamLipGeo, seamLipMat);
    lipTop.position.y = 0.018;
    const lipBot = new THREE.Mesh(seamLipGeo, seamLipMat);
    lipBot.position.y = -0.018;
    cricketBallGroup.add(lipTop, lipBot);

    const whiteStitchMat = track(
      new THREE.MeshStandardMaterial({
        color: "#fafaf9",
        emissive: "#ffffff",
        emissiveIntensity: 0.08,
        roughness: 0.72,
        metalness: 0.02,
      }),
    );
    const innerStitchGeo = track(new THREE.CapsuleGeometry(0.0115, 0.044, 6, 8));
    const outerStitchGeo = track(new THREE.CapsuleGeometry(0.0095, 0.036, 5, 8));
    const innerStitches = track(
      buildSeamStitches(
        92,
        HERO_RADIUS + 0.013,
        0.036,
        0.22,
        innerStitchGeo,
        whiteStitchMat,
      ),
    );
    const outerStitches = track(
      buildSeamStitches(
        76,
        HERO_RADIUS + 0.009,
        0.086,
        -0.16,
        outerStitchGeo,
        whiteStitchMat,
      ),
    );
    cricketBallGroup.add(innerStitches, outerStitches);

    // Subtle monochrome white sheen rim around red ball (zero red glow bleed)
    const cricketBallRimMat = track(
      createFresnelMaterial(
        initialPalette.ballRimTint,
        initialPalette.ballRimTint,
        3.8,
        initialPalette.ballRimOpacity,
        THREE.FrontSide,
        false,
        new THREE.Vector3(-0.62, 0.72, 0.34),
      ),
    );
    cricketBallGroup.add(new THREE.Mesh(eclipseRimGeo, cricketBallRimMat));
    heroCoreGroup.add(cricketBallGroup);

    // 3c. Concentric Tilted Orbital Rings
    const rings: RingRecord[] = [];
    for (const spec of RING_SPECS) {
      const group = new THREE.Group();
      group.rotation.set(spec.tiltX, spec.tiltY, spec.tiltZ);
      const torusGeo = track(new THREE.TorusGeometry(1, spec.tube / spec.rx, 8, 160));
      let mat: THREE.MeshBasicMaterial | THREE.ShaderMaterial;
      if (spec.hasCometArc) {
        mat = track(
          createCometRingShader(
            initialPalette.ringColor,
            initialPalette.ringAccentColor,
            spec.opacity * initialPalette.ringOpacityScale,
            initialPalette.ringAdditive,
          ),
        );
      } else {
        mat = track(
          new THREE.MeshBasicMaterial({
            color: initialPalette.ringColor,
            transparent: true,
            opacity: spec.opacity * initialPalette.ringOpacityScale,
            depthWrite: false,
            blending: initialPalette.ringAdditive
              ? THREE.AdditiveBlending
              : THREE.NormalBlending,
          }),
        );
      }
      const mesh = new THREE.Mesh(torusGeo, mat);
      mesh.scale.set(spec.rx, spec.ry, 1);
      group.add(mesh);
      solarTiltGroup.add(group);
      rings.push({ spec, group, mat, isShader: spec.hasCometArc });
    }

    // 3d. 7 Orbiting Planets & Moons locked to exact tilted tracks
    const rockMaps = createRockBumpMap();
    track(rockMaps.bumpMap);
    track(rockMaps.roughnessMap);
    const miniRingAlpha = track(createMiniRingAlphaTexture());

    const unitSphereGeo = track(new THREE.SphereGeometry(1, 32, 24));
    const miniRingGeo = track(new THREE.RingGeometry(1.42, 2.28, 64));
    const planets: OrbitingPlanetRecord[] = [];

    for (const pSpec of PLANET_SPECS) {
      const parentRing = rings[pSpec.ringIndex];
      if (!parentRing) continue;
      const pivotGroup = new THREE.Group();
      pivotGroup.rotation.copy(parentRing.group.rotation);
      solarTiltGroup.add(pivotGroup);

      const holder = new THREE.Group();
      const shadeHex =
        pSpec.shade === "light"
          ? initialPalette.planetLight
          : pSpec.shade === "dark"
            ? initialPalette.planetDark
            : initialPalette.planetMid;
      const pMat = track(
        new THREE.MeshPhysicalMaterial({
          color: shadeHex,
          bumpMap: rockMaps.bumpMap,
          bumpScale: 0.015,
          metalness: pSpec.metalness,
          roughness: pSpec.roughness,
          clearcoat: pSpec.shade === "dark" ? 0.55 : 0.25,
          clearcoatRoughness: 0.28,
          envMapIntensity: 1.32,
        }),
      );
      const spinMesh = new THREE.Mesh(unitSphereGeo, pMat);
      spinMesh.scale.setScalar(pSpec.radius);
      holder.add(spinMesh);

      let rimMat: THREE.ShaderMaterial | null = null;
      if (pSpec.hasRim) {
        rimMat = track(
          createFresnelMaterial(
            initialPalette.planetRimTint,
            initialPalette.planetLight,
            2.9,
            initialPalette.planetRimOpacity,
            THREE.FrontSide,
            !initialPalette.isLight,
            new THREE.Vector3(-0.65, 0.72, 0.35),
          ),
        );
        const rimShell = new THREE.Mesh(unitSphereGeo, rimMat);
        rimShell.scale.setScalar(pSpec.radius * 1.03);
        holder.add(rimShell);
      }

      let miniRingMat: THREE.MeshBasicMaterial | null = null;
      if (pSpec.hasMiniRing) {
        miniRingMat = track(
          new THREE.MeshBasicMaterial({
            color: initialPalette.planetRingColor,
            alphaMap: miniRingAlpha,
            transparent: true,
            opacity: initialPalette.planetRingOpacity,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        const miniRing = new THREE.Mesh(miniRingGeo, miniRingMat);
        miniRing.scale.setScalar(pSpec.radius);
        miniRing.rotation.set(1.22, 0.34, -0.22);
        holder.add(miniRing);
      }

      const initX = Math.cos(pSpec.phase) * parentRing.spec.rx;
      const initY = Math.sin(pSpec.phase) * parentRing.spec.ry;
      holder.position.set(initX, initY, 0);
      pivotGroup.add(holder);

      planets.push({
        spec: pSpec,
        pivotGroup,
        holder,
        spinMesh,
        rimMat,
        miniRingMat,
      });
    }

    // 3e. Expanding Pulse Wave Pool (triggered on flash?.id changes)
    const pulseWaveGeo = track(new THREE.TorusGeometry(HERO_RADIUS, 0.018, 12, 128));
    const pulseWaves: PulseWaveSlot[] = [0, 1, 2].map((i) => {
      const mat = track(
        new THREE.MeshBasicMaterial({
          color: initialPalette.pulseSix,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: initialPalette.pulseAdditive
            ? THREE.AdditiveBlending
            : THREE.NormalBlending,
        }),
      );
      const mesh = new THREE.Mesh(pulseWaveGeo, mat);
      mesh.visible = false;
      solarGroup.add(mesh);
      return {
        mesh,
        active: false,
        age: 0,
        delay: i * 0.14,
        duration: 1.25 + i * 0.2,
        maxScale: 3.15 + i * 0.45,
        baseOpacity: 0.72 - i * 0.18,
      };
    });

    // ── 4. Sculpted Floating Asteroids ──
    const asteroidGroup = new THREE.Group();
    const asteroidMat = track(
      new THREE.MeshStandardMaterial({
        color: initialPalette.asteroidLight,
        emissive: initialPalette.asteroidDark,
        emissiveIntensity: 0.18,
        bumpMap: rockMaps.bumpMap,
        bumpScale: 0.075,
        roughnessMap: rockMaps.roughnessMap,
        roughness: initialPalette.asteroidRoughness,
        metalness: initialPalette.asteroidMetalness,
      }),
    );

    const asteroids: AsteroidRecord[] = ASTEROID_SPECS.map((spec) => {
      const geo = track(createSculptedAsteroidGeometry(spec.seed));
      const mesh = new THREE.Mesh(geo, asteroidMat);
      mesh.scale.set(spec.scale[0], spec.scale[1], spec.scale[2]);
      mesh.rotation.set(spec.rot[0], spec.rot[1], spec.rot[2]);
      const basePos = new THREE.Vector3(spec.pos[0], spec.pos[1], spec.pos[2]);
      mesh.position.copy(basePos);
      asteroidGroup.add(mesh);
      return { spec, mesh, basePos };
    });
    scene.add(asteroidGroup);

    const resources: SceneResources = {
      renderer,
      scene,
      camera,
      envTarget,
      disposables,
      keyLight,
      rimLight,
      fillLight,
      hemiLight,
      flashLight,
      starsMat,
      dustMat,
      nebulaMainMat,
      nebulaEchoMat,
      horizonGroup,
      horizonSphereMat,
      horizonRimMat,
      horizonOuterMat,
      horizonTextures,
      horizonMoonBump,
      horizonEarthBump,
      horizonEarthRoughness,
      solarGroup,
      solarTiltGroup,
      heroCoreGroup,
      eclipseGroup,
      eclipseMat,
      eclipseRimMat,
      eclipseCoronaMat,
      cricketBallGroup,
      cricketBallRimMat,
      rings,
      planets,
      pulseWaves,
      asteroidGroup,
      asteroidMat,
      asteroids,
      palette: initialPalette,
    };

    resourcesRef.current = resources;
    applyThemeToResources(resources, themeRef.current);

    // ── Motion / Viewport / Pointer / Context Loss Setup ──
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionQuery.matches;
    let disposed = false;
    let contextLost = false;
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const targetPointer = new THREE.Vector2(0, 0);
    const smoothPointer = new THREE.Vector2(0, 0);
    let targetScrollY = window.scrollY || 0;
    let smoothScrollY = targetScrollY;
    let solarVisibilityBlend = showCenterRef.current ? 1 : 0;

    const planetAngles = PLANET_SPECS.map((s) => s.phase);

    const handleResize = () => {
      if (disposed) return;
      const rect = container.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(nextDpr);
      renderer.setSize(w, h, false);
      starsMat.uniforms.uPixelRatio!.value = nextDpr;
      dustMat.uniforms.uPixelRatio!.value = nextDpr;
      layoutForViewport(resources, w, h);
    };

    const renderFrame = (dt: number) => {
      if (disposed || contextLost) return;

      const motionFactor = reducedMotion ? 0 : 1;
      elapsed += dt * motionFactor;

      // Damped pointer & scroll parallax
      const lerpAmt = reducedMotion ? 1 : 1 - Math.exp(-4.5 * dt);
      smoothPointer.lerp(targetPointer, lerpAmt);
      smoothScrollY += (targetScrollY - smoothScrollY) * lerpAmt;
      const scrollNorm = THREE.MathUtils.clamp(smoothScrollY / 900, 0, 1);

      // Gentle camera parallax (±0.14 rad tilt equivalent across orbit + depth)
      camera.position.x = smoothPointer.x * 0.48;
      camera.position.y = -smoothPointer.y * 0.34 - scrollNorm * 0.42;
      camera.lookAt(smoothPointer.x * 0.08, -smoothPointer.y * 0.05 - scrollNorm * 0.14, 0);

      // Transient flash acceleration decay
      boostRef.current *= Math.exp(-1.55 * dt);
      if (boostRef.current < 0.005) boostRef.current = 0;
      const speedMultiplier = 1 + boostRef.current * motionFactor;

      pulseGlowRef.current *= Math.exp(-2.1 * dt);
      if (pulseGlowRef.current < 0.004) pulseGlowRef.current = 0;

      // Show/hide center solar system cleanly
      const targetVis = showCenterRef.current ? 1 : 0;
      solarVisibilityBlend += (targetVis - solarVisibilityBlend) * (reducedMotion ? 1 : 1 - Math.exp(-5.0 * dt));
      solarGroup.visible = solarVisibilityBlend > 0.015;
      const visScale = 0.88 + solarVisibilityBlend * 0.12;
      const currentAspect = camera.aspect;
      const isDesktopWide = currentAspect > 1.1;
      const baseSolarScale = isDesktopWide
        ? THREE.MathUtils.clamp(currentAspect / 1.62, 0.84, 1.06)
        : THREE.MathUtils.clamp(currentAspect / 0.92, 0.56, 0.78);
      solarGroup.scale.setScalar(baseSolarScale * visScale);

      // Subtle tilt response (±0.14 rad max from pointer)
      solarTiltGroup.rotation.y =
        smoothPointer.x * 0.14 + Math.sin(elapsed * 0.18) * 0.04 * motionFactor;
      solarTiltGroup.rotation.x =
        smoothPointer.y * 0.12 + Math.cos(elapsed * 0.15) * 0.025 * motionFactor;

      // Gentle hero sphere rotation (especially showcases stitched white seam on Silver cricket ball!)
      if (resources.cricketBallGroup.visible) {
        resources.cricketBallGroup.rotation.y = 0.45 + elapsed * 0.19;
        resources.cricketBallGroup.rotation.z = -0.46 + Math.sin(elapsed * 0.25) * 0.06;
      }

      // Subtle live rim shimmer luminance response
      const kindBonus =
        lastBallKindRef.current === "six"
          ? 0.14
          : lastBallKindRef.current === "four"
            ? 0.08
            : lastBallKindRef.current === "wicket"
              ? 0.1
              : 0;
      const rimPulse = pulseGlowRef.current + (reducedMotion ? 0 : kindBonus * (0.5 + 0.5 * Math.sin(elapsed * 1.4)));
      eclipseRimMat.uniforms.uPulse!.value = rimPulse;
      eclipseCoronaMat.uniforms.uPulse!.value = rimPulse * 0.8;

      flashLight.color.copy(pulseColorRef.current);
      flashLight.intensity = pulseGlowRef.current * (resources.palette.isLight ? 1.8 : 4.2);

      // Update shader uniforms
      starsMat.uniforms.uTime!.value = elapsed;
      starsMat.uniforms.uMotion!.value = motionFactor;
      dustMat.uniforms.uTime!.value = elapsed * 0.8;
      dustMat.uniforms.uMotion!.value = motionFactor;
      nebulaMainMat.uniforms.uTime!.value = elapsed;
      nebulaEchoMat.uniforms.uTime!.value = elapsed * 0.85;

      // Delicate slow parallax drift for stars & giant planet horizon
      starsPoints.rotation.y = smoothPointer.x * 0.022 + elapsed * 0.004;
      starsPoints.rotation.x = smoothPointer.y * 0.016;
      dustPoints.rotation.y = smoothPointer.x * 0.048 - elapsed * 0.009;
      dustPoints.position.y = -scrollNorm * 0.35;

      horizonMesh.rotation.y = -0.65 + elapsed * 0.012;
      horizonGroup.position.y =
        (isDesktopWide ? 1.35 : 2.75) + smoothPointer.y * 0.16 + scrollNorm * 0.25;

      // Advance comet highlight arcs on orbital rings
      for (const ring of rings) {
        if (ring.isShader) {
          const mat = ring.mat as THREE.ShaderMaterial;
          mat.uniforms.uArcAngle!.value =
            ring.spec.arcOffset + elapsed * ring.spec.arcSpeed * 1.8;
        }
      }

      // Advance orbiting planets mathematically along their tilted ring ellipses
      for (let i = 0; i < planets.length; i += 1) {
        const record = planets[i];
        if (!record) continue;
        const parentRing = rings[record.spec.ringIndex];
        if (!parentRing) continue;
        const nextAngle =
          (planetAngles[i] ?? record.spec.phase) +
          record.spec.speed * dt * speedMultiplier * motionFactor;
        planetAngles[i] = nextAngle;
        record.holder.position.set(
          Math.cos(nextAngle) * parentRing.spec.rx,
          Math.sin(nextAngle) * parentRing.spec.ry,
          0,
        );
        record.spinMesh.rotation.y += record.spec.spinSpeed * dt * motionFactor;
      }

      // Update expanding pulse waves from central orb
      for (const wave of pulseWaves) {
        if (!wave.active) continue;
        if (reducedMotion) {
          wave.active = false;
          wave.mesh.visible = false;
          continue;
        }
        wave.age += dt;
        const localT = wave.age - wave.delay;
        if (localT < 0) continue;
        const progress = localT / wave.duration;
        if (progress >= 1) {
          wave.active = false;
          wave.mesh.visible = false;
          continue;
        }
        const eased = 1 - Math.pow(1 - progress, 3);
        const scale = 1.0 + eased * (wave.maxScale - 1.0);
        wave.mesh.visible = true;
        wave.mesh.scale.setScalar(scale);
        wave.mesh.quaternion.copy(camera.quaternion);
        wave.mesh.material.opacity = wave.baseOpacity * (1 - eased) * (1 - progress * 0.25);
        wave.mesh.material.color.copy(pulseColorRef.current);
      }

      // Tumble & bob sculpted asteroids in parallax depth
      for (const ast of asteroids) {
        ast.mesh.rotation.x += ast.spec.spin[0] * dt * motionFactor;
        ast.mesh.rotation.y += ast.spec.spin[1] * dt * motionFactor;
        ast.mesh.rotation.z += ast.spec.spin[2] * dt * motionFactor;
        const bob = Math.sin(elapsed * ast.spec.bobFreq + ast.spec.phase) * ast.spec.bobAmp * motionFactor;
        ast.mesh.position.set(
          ast.basePos.x - smoothPointer.x * 0.22 * ast.spec.parallax,
          ast.basePos.y + bob + smoothPointer.y * 0.16 * ast.spec.parallax + scrollNorm * 0.28 * ast.spec.parallax,
          ast.basePos.z,
        );
      }

      renderer.render(scene, camera);
    };

    const tick = (now: number) => {
      if (disposed || document.hidden || reducedMotion || contextLost) {
        rafId = 0;
        return;
      }
      const rawDt = (now - lastTime) * 0.001;
      lastTime = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      renderFrame(dt);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (disposed || document.hidden || reducedMotion || contextLost || rafId !== 0) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const renderSingleFrame = () => {
      renderFrame(0);
    };
    requestRenderRef.current = () => {
      if (reducedMotion) {
        renderSingleFrame();
      } else if (rafId === 0) {
        startLoop();
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      targetPointer.set(
        THREE.MathUtils.clamp((e.clientX / vw) * 2 - 1, -1, 1),
        THREE.MathUtils.clamp((e.clientY / vh) * 2 - 1, -1, 1),
      );
      if (reducedMotion) renderSingleFrame();
    };

    const handleScroll = () => {
      targetScrollY = window.scrollY || 0;
      if (reducedMotion) renderSingleFrame();
    };

    const handleVisibility = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        lastTime = performance.now();
        if (reducedMotion) {
          renderSingleFrame();
        } else {
          startLoop();
        }
      }
    };

    const handleMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      if (reducedMotion) {
        stopLoop();
        renderSingleFrame();
      } else {
        startLoop();
      }
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      stopLoop();
      setWebglFailed(true);
    };

    const handleContextRestored = () => {
      contextLost = false;
      setWebglFailed(false);
      handleResize();
      renderSingleFrame();
      startLoop();
    };

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            handleResize();
            if (reducedMotion) renderSingleFrame();
          })
        : null;
    resizeObserver?.observe(container);
    window.addEventListener("resize", handleResize, { passive: true });
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("scroll", handleScroll, { passive: true });
    document.addEventListener("visibilitychange", handleVisibility);
    motionQuery.addEventListener("change", handleMotionChange);
    canvas.addEventListener("webglcontextlost", handleContextLost);
    canvas.addEventListener("webglcontextrestored", handleContextRestored);

    handleResize();
    renderSingleFrame();
    if (!reducedMotion && !document.hidden) {
      startLoop();
    }

    return () => {
      disposed = true;
      stopLoop();
      requestRenderRef.current = null;
      resourcesRef.current = null;

      resizeObserver?.disconnect();
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("scroll", handleScroll);
      document.removeEventListener("visibilitychange", handleVisibility);
      motionQuery.removeEventListener("change", handleMotionChange);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      canvas.removeEventListener("webglcontextrestored", handleContextRestored);

      scene.environment = null;
      envTarget.dispose();
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  // Seamless live theme switching
  useEffect(() => {
    const res = resourcesRef.current;
    if (!res) return;
    applyThemeToResources(res, theme);
    requestRenderRef.current?.();
  }, [theme]);

  // Trigger render immediately on center-system toggle when reduced motion is enabled
  useEffect(() => {
    requestRenderRef.current?.();
  }, [showCenterSystem]);

  // Soft expanding pulse wave + transient orbital boost on boundary / wicket events
  useEffect(() => {
    if (!flash) return;
    if (lastFlashIdRef.current === flash.id) return;
    lastFlashIdRef.current = flash.id;

    const res = resourcesRef.current;
    if (!res) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    pulseColorRef.current.set(outcomePulseColor(flash.kind, res.palette));
    boostRef.current =
      flash.kind === "six" ? 1.85 : flash.kind === "four" ? 1.35 : 1.15;
    pulseGlowRef.current = flash.kind === "six" ? 1.0 : 0.78;

    for (const wave of res.pulseWaves) {
      wave.active = true;
      wave.age = 0;
      wave.mesh.visible = false;
      wave.mesh.material.color.copy(pulseColorRef.current);
      wave.mesh.material.blending = res.palette.pulseAdditive
        ? THREE.AdditiveBlending
        : THREE.NormalBlending;
    }
    requestRenderRef.current?.();
  }, [flash]);

  const palette = THEME_PALETTES[theme];

  return (
    <div
      aria-hidden="true"
      className={cn(
        "fixed inset-0 z-0 pointer-events-none overflow-hidden select-none",
        className,
      )}
      style={{ background: palette.fallbackBg }}
    >
      {/* Sleek diagonal atmospheric sheen / CSS fallback base */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `radial-gradient(ellipse 68% 42% at 62% 28%, ${palette.fallbackGlowA}, transparent 68%), radial-gradient(ellipse 54% 38% at 28% 72%, ${palette.fallbackGlowB}, transparent 70%)`,
        }}
      />

      {/* Graceful CSS eclipse/ball fallback if WebGL is unavailable or lost */}
      {webglFailed && (
        <div className="absolute inset-0">
          <div
            className="absolute top-1/2 left-[53%] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-55"
            style={{
              width: "min(68vw, 620px)",
              height: "min(68vw, 620px)",
              border: `1px solid ${palette.fallbackOrbRing}`,
              transform: "translate(-50%, -50%) rotate(-18deg) scaleY(0.76)",
            }}
          />
          <div
            className="absolute top-1/2 left-[53%] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-35"
            style={{
              width: "min(84vw, 790px)",
              height: "min(84vw, 790px)",
              border: `1px solid ${palette.fallbackOrbRing}`,
              transform: "translate(-50%, -50%) rotate(14deg) scaleY(0.72)",
            }}
          />
          {showCenterSystem && (
            <div
              className="absolute top-1/2 left-[53%] -translate-x-1/2 -translate-y-1/2 rounded-full shadow-2xl"
              style={{
                width: "min(36vw, 280px)",
                height: "min(36vw, 280px)",
                background: palette.fallbackOrbBg,
                boxShadow: `0 0 80px ${palette.fallbackGlowA}, inset 0 1px 18px rgba(255,255,255,0.28)`,
              }}
            />
          )}
        </div>
      )}

      {/* Three.js WebGL host */}
      <div
        ref={containerRef}
        className={cn(
          "absolute inset-0 transition-opacity duration-500",
          webglFailed ? "opacity-0" : "opacity-100",
        )}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-canvas/45 xl:hidden"
      />
    </div>
  );
}

export default SolarSystemBg;
