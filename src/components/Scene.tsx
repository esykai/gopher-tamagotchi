import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SCREEN_H, SCREEN_W, TamagotchiDrawer, type DrawerAction } from './TamagotchiDrawer';
import { onFx, type SceneFx } from '../game/bus';
import type { ActionKey, FxKind, GameState } from '../game/game';

interface SceneProps {
  state: GameState;
  onAction: (action: ActionKey) => void;
  onPet: () => void;
  onHoverAction?: (action: ActionKey | 'pet' | null) => void;
}

const MAX_PARTICLES = 260;

/* ------------------------------------------------------------------ */
/*  Geometry helpers                                                   */
/* ------------------------------------------------------------------ */

function roundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  shape.closePath();
  return shape;
}

/** Плоская панель со скруглениями и корректными UV (0..1), чтобы натягивать CanvasTexture. */
function roundedPanelGeometry(width: number, height: number, radius: number): THREE.ShapeGeometry {
  const geometry = new THREE.ShapeGeometry(roundedRectShape(width, height, radius), 28);
  const position = geometry.attributes.position;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    uv[i * 2] = (position.getX(i) + width / 2) / width;
    uv[i * 2 + 1] = (position.getY(i) + height / 2) / height;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D context is not available');
  return [canvas, ctx];
}

function paintTextLabel(
  canvas: HTMLCanvasElement,
  text: string,
  options: { color: string; size: number; weight: number; family: 'display' | 'body'; tracking?: number },
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);
  const family = options.family === 'display' ? 'Unbounded Variable, Unbounded' : 'Manrope Variable, Manrope';
  ctx.font = `${options.weight} ${options.size}px ${family}, sans-serif`;
  ctx.fillStyle = options.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (options.tracking && 'letterSpacing' in ctx) {
    try {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${options.tracking}px`;
    } catch {
      /* необязательно */
    }
  }
  ctx.fillText(text, width / 2, height / 2 + options.size * 0.04);
}

function makeLabelTexture(
  text: string,
  options: { color: string; size: number; weight: number; family: 'display' | 'body'; tracking?: number },
  width = 512,
  height = 128,
): { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture } {
  const [canvas] = makeCanvas(width, height);
  paintTextLabel(canvas, text, options);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { canvas, texture };
}

function makeRadialTexture(stops: Array<[number, string]>, size = 512): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(size, size);
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function paintButtonIcon(canvas: HTMLCanvasElement, kind: 'feed' | 'play' | 'sleep'): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width: w, height: h } = canvas;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#10231c';
  ctx.strokeStyle = '#10231c';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (kind === 'feed') {
    // Стилизованная шаурма / треугольный бутерброд
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.16);
    ctx.quadraticCurveTo(w * 0.88, h * 0.6, w * 0.78, h * 0.82);
    ctx.quadraticCurveTo(w * 0.5, h * 0.9, w * 0.22, h * 0.82);
    ctx.quadraticCurveTo(w * 0.12, h * 0.6, w * 0.5, h * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffd36e';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(w * 0.32, h * 0.64);
    ctx.quadraticCurveTo(w * 0.5, h * 0.52, w * 0.68, h * 0.64);
    ctx.stroke();
  } else if (kind === 'play') {
    ctx.beginPath();
    ctx.moveTo(w * 0.3, h * 0.2);
    ctx.lineTo(w * 0.82, h * 0.5);
    ctx.lineTo(w * 0.3, h * 0.8);
    ctx.closePath();
    ctx.fill();
  } else {
    // Полумесяц
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, w * 0.31, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(w * 0.62, h * 0.41, w * 0.27, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.arc(w * 0.72, h * 0.3, w * 0.045, 0, Math.PI * 2);
    ctx.arc(w * 0.84, h * 0.48, w * 0.032, 0, Math.PI * 2);
    ctx.fill();
  }
}

function makeIconTexture(kind: 'feed' | 'play' | 'sleep'): THREE.CanvasTexture {
  const [canvas] = makeCanvas(128, 128);
  paintButtonIcon(canvas, kind);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/* ------------------------------------------------------------------ */
/*  Particles                                                          */
/* ------------------------------------------------------------------ */

interface Particle {
  life: number;
  maxLife: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  gravity: number;
  drag: number;
  baseSize: number;
  color: THREE.Color;
}

interface BurstConfig {
  colors: string[];
  count: number;
  speed: number;
  spread: number;
  gravity: number;
  drag: number;
  up: number;
  size: [number, number];
  originY: number;
  originZ: number;
  originSpread: number;
}

const PALETTE = ['#c8ff4d', '#7c5cff', '#4ad7ff', '#ffb35c', '#ff7fb8', '#ffffff'];

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export function Scene({ state, onAction, onPet, onHoverAction }: SceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const latestRef = useRef({ state, onAction, onPet, onHoverAction });

  latestRef.current = { state, onAction, onPet, onHoverAction };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    const cleanups: Array<() => void> = [];

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      const fallback = document.createElement('div');
      fallback.className = 'scene-fallback';
      fallback.textContent = '3D-сцена не запустилась на этом устройстве. Гофер всё равно ждёт тебя в панелях рядом.';
      container.appendChild(fallback);
      return;
    }

    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(pixelRatio);
    renderer.domElement.className = 'scene-canvas';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    container.appendChild(renderer.domElement);

    /* ------------------------- renderer / scene ------------------------- */
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
    camera.position.set(0, 0.12, 10.4);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const envTexture = pmrem.fromScene(room, 0.04).texture;
    scene.environment = envTexture;
    scene.environmentIntensity = 0.58;
    room.dispose();
    pmrem.dispose();

    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.42, 0.88);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());

    /* ----------------------------- lights ------------------------------ */
    scene.add(new THREE.HemisphereLight(0xffe7c2, 0x0a1f18, 0.62));

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.62);
    keyLight.position.set(3.5, 5.5, 6.5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xffb7a0, 0.58);
    fillLight.position.set(-5, 1, 4);
    scene.add(fillLight);

    const violetLight = new THREE.PointLight(0xff5f6d, 14, 16, 2);
    violetLight.position.set(-4.2, 2.6, 3.6);
    scene.add(violetLight);

    const limeLight = new THREE.PointLight(0xffd36e, 11, 14, 2);
    limeLight.position.set(4.2, -2.4, 3.2);
    scene.add(limeLight);

    const cyanLight = new THREE.PointLight(0x7fe2b0, 7, 12, 2);
    cyanLight.position.set(-1.5, 3.4, 4.5);
    scene.add(cyanLight);

    /* ------------------------ background pieces ------------------------ */
    // Тёплое свечение под устройством
    const glowTex = makeRadialTexture([
      [0, 'rgba(255,184,96,0.55)'],
      [0.36, 'rgba(255,95,109,0.26)'],
      [0.7, 'rgba(79,224,140,0.1)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    const glowMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      opacity: 0.9,
    });
    glowMat.opacity = 0.55;
    const glowMesh = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 8.6), glowMat);
    glowMesh.rotation.x = -Math.PI / 2;
    glowMesh.position.set(0, -2.9, -0.8);
    scene.add(glowMesh);

    // Мягкая тень-подложка
    const shadowTex = makeRadialTexture([
      [0, 'rgba(0,0,0,0.7)'],
      [0.45, 'rgba(0,0,0,0.35)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.85 });
    const shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, -2.35, -0.1);
    scene.add(shadowMesh);

    // Звёздная пыль
    const starCount = 150;
    const starPositions = new Float32Array(starCount * 3);
    const starRandom = (() => {
      let seed = 1337;
      return () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
    })();
    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = (starRandom() - 0.5) * 11;
      starPositions[i * 3 + 1] = (starRandom() - 0.5) * 7.5;
      starPositions[i * 3 + 2] = -3.5 + starRandom() * 4.5;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xffe1a8,
      size: 0.045,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
      toneMapped: false,
    });
    const starPoints = new THREE.Points(starGeo, starMat);
    scene.add(starPoints);

    // Снегопад в 3D
    const snowCount = 150;
    const snowPositions = new Float32Array(snowCount * 3);
    const snowDrifts = new Float32Array(snowCount * 2);
    const snowRandom = (() => {
      let seed = 4242;
      return () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
    })();
    for (let i = 0; i < snowCount; i++) {
      snowPositions[i * 3] = (snowRandom() - 0.5) * 10.4;
      snowPositions[i * 3 + 1] = (snowRandom() - 0.5) * 7.2;
      snowPositions[i * 3 + 2] = -3.2 + snowRandom() * 4.7;
      snowDrifts[i * 2] = (snowRandom() - 0.5) * 0.32;
      snowDrifts[i * 2 + 1] = 0.32 + snowRandom() * 0.55;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
    const snowMat = new THREE.PointsMaterial({
      color: 0xfff8ea,
      size: 0.075,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      sizeAttenuation: true,
      toneMapped: false,
    });
    const snowPoints = new THREE.Points(snowGeo, snowMat);
    scene.add(snowPoints);

    /* --------------------------- device group -------------------------- */
    const deviceGroup = new THREE.Group();
    const deviceBaseY = 0.02;
    scene.add(deviceGroup);

    const shellShape = roundedRectShape(3.5, 4.5, 1.12);
    const shellGeo = new THREE.ExtrudeGeometry(shellShape, {
      depth: 0.6,
      bevelEnabled: true,
      bevelThickness: 0.26,
      bevelSize: 0.22,
      bevelSegments: 8,
      curveSegments: 24,
    });
    shellGeo.translate(0, 0, -0.3);
    const shellMat = new THREE.MeshPhysicalMaterial({
      color: 0xc53e4b,
      roughness: 0.28,
      metalness: 0.08,
      clearcoat: 1,
      clearcoatRoughness: 0.14,
      sheen: 0.55,
      sheenColor: new THREE.Color(0xffd7a8),
      sheenRoughness: 0.45,
      envMapIntensity: 0.95,
      emissive: new THREE.Color(0x3d0812),
      emissiveIntensity: 0.32,
    });
    const shellMesh = new THREE.Mesh(shellGeo, shellMat);
    shellMesh.userData.action = 'pet';
    deviceGroup.add(shellMesh);

    // Тёмная лицевая панель
    const faceGeo = roundedPanelGeometry(2.84, 3.58, 0.8);
    const faceMat = new THREE.MeshPhysicalMaterial({
      color: 0x0c211a,
      roughness: 0.36,
      metalness: 0.35,
      clearcoat: 0.85,
      clearcoatRoughness: 0.24,
      envMapIntensity: 0.8,
      emissive: new THREE.Color(0x06140e),
      emissiveIntensity: 0.3,
    });
    // Тонкая светящаяся окантовка лицевой панели (чуть больше панели, выглядывает по краю)
    const faceOutline = new THREE.Mesh(
      roundedPanelGeometry(2.94, 3.68, 0.85),
      new THREE.MeshBasicMaterial({ color: 0xffd36e, transparent: true, opacity: 0.82, toneMapped: false }),
    );
    faceOutline.position.set(0, 0.2, 0.584);
    deviceGroup.add(faceOutline);

    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    faceMesh.position.set(0, 0.2, 0.59);
    deviceGroup.add(faceMesh);

    // Рамка экрана
    const screenFrame = new THREE.Mesh(
      roundedPanelGeometry(2.38, 2.08, 0.52),
      new THREE.MeshPhysicalMaterial({
        color: 0x07130f,
        roughness: 0.16,
        metalness: 0.55,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.4,
      }),
    );
    screenFrame.position.set(0, 0.72, 0.603);
    deviceGroup.add(screenFrame);

    // Экран с живой CanvasTexture
    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = SCREEN_W;
    screenCanvas.height = SCREEN_H;
    const drawer = new TamagotchiDrawer(screenCanvas);
    const screenTexture = new THREE.CanvasTexture(screenCanvas);
    screenTexture.colorSpace = THREE.SRGBColorSpace;
    screenTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    screenTexture.minFilter = THREE.LinearMipmapLinearFilter;
    screenTexture.magFilter = THREE.LinearFilter;
    screenTexture.generateMipmaps = true;

    const screenMat = new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false });
    const screenMesh = new THREE.Mesh(roundedPanelGeometry(2.16, 1.86, 0.4), screenMat);
    screenMesh.position.set(0, 0.72, 0.616);
    screenMesh.userData.action = 'pet';
    deviceGroup.add(screenMesh);

    // Едва заметное защитное стекло поверх экрана
    const glassMesh = new THREE.Mesh(
      roundedPanelGeometry(2.16, 1.86, 0.4),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.028,
        roughness: 0.04,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
        envMapIntensity: 0.5,
        depthWrite: false,
      }),
    );
    glassMesh.position.set(0, 0.72, 0.62);
    deviceGroup.add(glassMesh);

    // Шильдик
    const brand = makeLabelTexture(
      'ГОФЕР 3000',
      { color: '#ffdd9e', size: 46, weight: 700, family: 'display', tracking: 3 },
      640,
      96,
    );
    const brandMat = new THREE.MeshBasicMaterial({ map: brand.texture, transparent: true, depthWrite: false, toneMapped: false });
    const brandMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.21), brandMat);
    brandMesh.position.set(0, -0.43, 0.602);
    deviceGroup.add(brandMesh);

    // Кнопки
    const buttonDefs: Array<{ action: ActionKey; x: number; color: number; emissive: number; label: string }> = [
      { action: 'feed', x: -0.8, color: 0xffd36e, emissive: 0xd99a2e, label: 'КОРМ' },
      { action: 'play', x: 0, color: 0x5fe091, emissive: 0x30b96b, label: 'ИГРА' },
      { action: 'sleep', x: 0.8, color: 0x9bdcff, emissive: 0x4aa8e0, label: 'СОН' },
    ];
    interface ButtonEntry {
      action: ActionKey;
      group: THREE.Group;
      bodyMat: THREE.MeshPhysicalMaterial;
      targetScale: number;
    }
    const buttons: ButtonEntry[] = [];
    const interactive: THREE.Object3D[] = [screenMesh, shellMesh];

    for (const def of buttonDefs) {
      const group = new THREE.Group();
      group.position.set(def.x, -0.94, 0.69);

      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: def.color,
        roughness: 0.26,
        metalness: 0.1,
        clearcoat: 1,
        clearcoatRoughness: 0.1,
        emissive: new THREE.Color(def.emissive),
        emissiveIntensity: 0.22,
        envMapIntensity: 1.1,
      });
      const bodyGeo = new RoundedBoxGeometry(0.56, 0.56, 0.24, 8, 0.2);
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.userData.action = def.action;
      group.add(body);
      interactive.push(body);

      const iconTex = makeIconTexture(def.action as 'feed' | 'play' | 'sleep');
      const icon = new THREE.Mesh(
        new THREE.PlaneGeometry(0.33, 0.33),
        new THREE.MeshBasicMaterial({ map: iconTex, transparent: true, depthWrite: false, toneMapped: false }),
      );
      icon.position.set(0, 0, 0.127);
      group.add(icon);

      deviceGroup.add(group);
      buttons.push({ action: def.action, group, bodyMat, targetScale: 1 });

      const label = makeLabelTexture(def.label, { color: '#f6e2bd', size: 42, weight: 700, family: 'body', tracking: 2 }, 384, 96);
      const labelMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.72, 0.18),
        new THREE.MeshBasicMaterial({ map: label.texture, transparent: true, depthWrite: false, toneMapped: false }),
      );
      labelMesh.position.set(def.x, -1.33, 0.602);
      deviceGroup.add(labelMesh);
    }

    // Винтики
    const screwGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.03, 20);
    const screwMat = new THREE.MeshStandardMaterial({ color: 0xf0cd92, roughness: 0.3, metalness: 0.85 });
    for (const [sx, sy] of [
      [-1.17, 1.74],
      [1.17, 1.74],
      [-1.17, -1.34],
      [1.17, -1.34],
    ] as const) {
      const screw = new THREE.Mesh(screwGeo, screwMat);
      screw.rotation.x = Math.PI / 2;
      screw.position.set(sx, sy, 0.6);
      deviceGroup.add(screw);
    }

    // Динамик снизу
    const speakerMat = new THREE.MeshStandardMaterial({ color: 0x0b1f18, roughness: 0.5, metalness: 0.4 });
    for (let i = -1; i <= 1; i++) {
      const slot = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.075, 0.06, 4, 0.035), speakerMat);
      slot.position.set(i * 0.42, -2.0, 0.575);
      deviceGroup.add(slot);
    }

    // Брелок-петля
    const loopMat = new THREE.MeshPhysicalMaterial({
      color: 0xffd36e,
      roughness: 0.24,
      metalness: 0.25,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
      emissive: new THREE.Color(0xb9822e),
      emissiveIntensity: 0.3,
      envMapIntensity: 1.15,
    });
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.085, 22, 56), loopMat);
    loop.position.set(0, 2.64, -0.08);
    deviceGroup.add(loop);
    const loopConnector = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.24, 0.38, 6, 0.1), loopMat);
    loopConnector.position.set(0, 2.27, -0.08);
    deviceGroup.add(loopConnector);

    /* ------------------------ floating objects ------------------------- */
    interface Floater {
      group: THREE.Group;
      base: THREE.Vector3;
      amplitude: number;
      speed: number;
      phase: number;
      spin: number;
      bobble?: boolean;
    }
    const floaters: Floater[] = [];

    const makeCoin = (): THREE.Group => {
      const g = new THREE.Group();
      const coinMat = new THREE.MeshPhysicalMaterial({
        color: 0xffd36e,
        roughness: 0.22,
        metalness: 0.5,
        clearcoat: 1,
        emissive: new THREE.Color(0xb9822e),
        emissiveIntensity: 0.4,
        envMapIntensity: 1.25,
      });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 36), coinMat);
      body.rotation.x = Math.PI / 2;
      g.add(body);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.026, 10, 36), new THREE.MeshStandardMaterial({ color: 0x5a3a12, roughness: 0.35, metalness: 0.35 }));
      rim.position.z = 0.045;
      g.add(rim);
      const letter = makeLabelTexture('Б', { color: '#5a3a12', size: 84, weight: 800, family: 'body' }, 128, 128);
      const letterMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.24, 0.24),
        new THREE.MeshBasicMaterial({ map: letter.texture, transparent: true, depthWrite: false, toneMapped: false }),
      );
      letterMesh.position.z = 0.047;
      g.add(letterMesh);
      return g;
    };

    const coinPositions: Array<[number, number, number, number]> = [
      [-2.62, 1.62, -0.9, 1.3],
      [2.72, 1.34, -1.05, 1.7],
      [2.38, -1.64, -0.55, 1.05],
    ];
    for (const [x, y, z, size] of coinPositions) {
      const coin = makeCoin();
      coin.position.set(x, y, z);
      coin.rotation.set(0.12, -0.25, 0.05);
      coin.scale.setScalar(size);
      scene.add(coin);
      floaters.push({ group: coin, base: new THREE.Vector3(x, y, z), amplitude: 0.16, speed: 0.9, phase: x * 1.7, spin: 0.85, bobble: true });
    }

    const blobDefs: Array<{ color: number; pos: [number, number, number]; size: number; type: 'ico' | 'plus' | 'heart' }> = [
      { color: 0x3fbf7a, pos: [-2.48, -1.32, -0.55], size: 0.82, type: 'ico' },
      { color: 0xff5f6d, pos: [2.28, 2.28, -1.3], size: 0.85, type: 'heart' },
      { color: 0xffb35c, pos: [2.58, -0.1, -1.35], size: 0.6, type: 'ico' },
    ];

    for (const def of blobDefs) {
      const g = new THREE.Group();
      if (def.type === 'ico') {
        const mat = new THREE.MeshPhysicalMaterial({
          color: def.color,
          roughness: 0.28,
          metalness: 0.15,
          clearcoat: 0.8,
          emissive: new THREE.Color(def.color),
          emissiveIntensity: 0.2,
          flatShading: true,
        });
        g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 0), mat));
      } else if (def.type === 'plus') {
        const mat = new THREE.MeshPhysicalMaterial({
          color: def.color,
          roughness: 0.3,
          metalness: 0.1,
          emissive: new THREE.Color(def.color),
          emissiveIntensity: 0.35,
        });
        const a = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.14), mat);
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.14), mat);
        g.add(a, b);
      } else {
        const heartShape = new THREE.Shape();
        heartShape.moveTo(0, 0.28);
        heartShape.bezierCurveTo(-0.05, 0.36, -0.28, 0.42, -0.28, 0.18);
        heartShape.bezierCurveTo(-0.28, 0.02, -0.08, -0.12, 0, -0.26);
        heartShape.bezierCurveTo(0.08, -0.12, 0.28, 0.02, 0.28, 0.18);
        heartShape.bezierCurveTo(0.28, 0.42, 0.05, 0.36, 0, 0.28);
        const mat = new THREE.MeshPhysicalMaterial({
          color: def.color,
          roughness: 0.25,
          metalness: 0.1,
          clearcoat: 1,
          emissive: new THREE.Color(def.color),
          emissiveIntensity: 0.25,
        });
        const geo = new THREE.ExtrudeGeometry(heartShape, {
          depth: 0.14,
          bevelEnabled: true,
          bevelThickness: 0.06,
          bevelSize: 0.05,
          bevelSegments: 4,
          curveSegments: 12,
        });
        geo.translate(0, 0, -0.07);
        g.add(new THREE.Mesh(geo, mat));
      }
      g.position.set(...def.pos);
      g.scale.setScalar(def.size);
      if (def.type !== 'plus') g.rotation.set(0.3, 0.5, -0.2);
      scene.add(g);
      floaters.push({ group: g, base: new THREE.Vector3(...def.pos), amplitude: 0.2, speed: 1.05, phase: def.pos[0] * 2.1, spin: def.type === 'plus' ? 0.35 : 0.55 });
    }

    /* --------------------- новогодняя ёлка и подарки ------------------- */
    const makeGiftBox = (w: number, h: number, d: number, boxColor: number, ribbonColor: number): THREE.Group => {
      const gift = new THREE.Group();
      const boxMat = new THREE.MeshPhysicalMaterial({
        color: boxColor,
        roughness: 0.42,
        metalness: 0.05,
        clearcoat: 0.55,
        clearcoatRoughness: 0.35,
        envMapIntensity: 0.8,
      });
      const ribbonMat = new THREE.MeshStandardMaterial({
        color: ribbonColor,
        roughness: 0.28,
        metalness: 0.4,
        emissive: new THREE.Color(ribbonColor),
        emissiveIntensity: 0.18,
      });
      const box = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, 0.06), boxMat);
      box.position.y = h / 2;
      gift.add(box);
      const ribbonA = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, h + 0.035, d * 0.16), ribbonMat);
      ribbonA.position.y = h / 2;
      gift.add(ribbonA);
      const ribbonB = new THREE.Mesh(new THREE.BoxGeometry(w * 0.16, h + 0.04, d + 0.03), ribbonMat);
      ribbonB.position.y = h / 2;
      gift.add(ribbonB);
      const bowA = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 8, 20), ribbonMat);
      bowA.position.set(-0.09, h + 0.04, 0);
      bowA.rotation.set(Math.PI / 2, 0, 0.55);
      gift.add(bowA);
      const bowB = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 8, 20), ribbonMat);
      bowB.position.set(0.09, h + 0.04, 0);
      bowB.rotation.set(Math.PI / 2, 0, -0.55);
      gift.add(bowB);
      return gift;
    };

    const giftA = makeGiftBox(0.82, 0.54, 0.68, 0x2a9b68, 0xffd36e);
    giftA.position.set(-2.62, -2.28, -2.15);
    giftA.rotation.y = 0.36;
    scene.add(giftA);
    const giftB = makeGiftBox(0.52, 0.4, 0.46, 0xd94f5c, 0xfff3d6);
    giftB.position.set(-2.0, -2.4, -1.72);
    giftB.rotation.y = -0.34;
    giftB.scale.setScalar(0.95);
    scene.add(giftB);

    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.16, 0.5, 12),
      new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.82 }),
    );
    trunk.position.y = 0.25;
    tree.add(trunk);

    const leafMats = [
      new THREE.MeshStandardMaterial({ color: 0x1f7d57, roughness: 0.58, metalness: 0.04, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x278f64, roughness: 0.56, metalness: 0.04, flatShading: true }),
    ];
    const tiers: Array<[number, number, number, number]> = [
      [0.88, 1.02, 0.92, 0],
      [0.7, 0.9, 1.5, 1],
      [0.52, 0.82, 2.04, 0],
    ];
    for (const [radius, height, y, matIndex] of tiers) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 11, 1), leafMats[matIndex]);
      cone.position.y = y;
      cone.rotation.y = y * 1.7;
      tree.add(cone);
    }

    const ornamentColors = [0xff5f6d, 0xffd36e, 0xfff8ea, 0x9bdcff];
    const ornamentMats = ornamentColors.map(
      (color) =>
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.22,
          metalness: 0.35,
          emissive: new THREE.Color(color),
          emissiveIntensity: 0.38,
        }),
    );
    const ornamentSpots: Array<[number, number, number, number]> = [
      [0.56, 0.74, 0.3, 0.085],
      [0.62, 0.7, 2.3, 0.075],
      [0.52, 0.8, 4.2, 0.07],
      [0.42, 1.24, 0.8, 0.08],
      [0.45, 1.3, 2.7, 0.07],
      [0.37, 1.22, 4.8, 0.068],
      [0.28, 1.8, 0.3, 0.072],
      [0.25, 1.88, 2.2, 0.064],
      [0.22, 1.84, 4.1, 0.068],
    ];
    ornamentSpots.forEach(([radius, y, angle, size], index) => {
      const ornament = new THREE.Mesh(
        new THREE.SphereGeometry(size, 18, 14),
        ornamentMats[index % ornamentMats.length],
      );
      ornament.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      tree.add(ornament);
    });

    const treeStar = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.17, 0),
      new THREE.MeshStandardMaterial({
        color: 0xffe6a0,
        roughness: 0.25,
        metalness: 0.35,
        emissive: new THREE.Color(0xffc34f),
        emissiveIntensity: 1.6,
      }),
    );
    treeStar.position.y = 2.58;
    tree.add(treeStar);

    tree.position.set(2.86, -2.42, -2.3);
    tree.rotation.y = -0.4;
    tree.scale.setScalar(0.98);
    scene.add(tree);

    /* --------------------------- particles ----------------------------- */
    const pPositions = new Float32Array(MAX_PARTICLES * 3);
    const pColors = new Float32Array(MAX_PARTICLES * 3);
    const pSizes = new Float32Array(MAX_PARTICLES);
    const pAlphas = new Float32Array(MAX_PARTICLES);
    const particles: Particle[] = [];
    for (let i = 0; i < MAX_PARTICLES; i++) {
      particles.push({
        life: 0,
        maxLife: 1,
        position: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
        gravity: 0,
        drag: 0,
        baseSize: 0.5,
        color: new THREE.Color(0xffffff),
      });
    }
    let pCursor = 0;

    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    particleGeo.setAttribute('aColor', new THREE.BufferAttribute(pColors, 3));
    particleGeo.setAttribute('aSize', new THREE.BufferAttribute(pSizes, 1));
    particleGeo.setAttribute('aAlpha', new THREE.BufferAttribute(pAlphas, 1));

    const particleMat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 215 * pixelRatio } },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        uniform float uScale;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (uScale / max(1.0, -mvPosition.z));
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c);
          if (d > 0.5 || vAlpha <= 0.001) discard;
          float a = smoothstep(0.5, 0.06, d);
          gl_FragColor = vec4(vColor, vAlpha * a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const particlePoints = new THREE.Points(particleGeo, particleMat);
    particlePoints.frustumCulled = false;
    scene.add(particlePoints);

    const scratchLocal = new THREE.Vector3();

    const getDevicePoint = (lx: number, ly: number, lz: number): THREE.Vector3 => {
      deviceGroup.updateMatrixWorld();
      scratchLocal.set(lx, ly, lz);
      return deviceGroup.localToWorld(scratchLocal.clone());
    };

    const burstConfigs: Record<FxKind, BurstConfig> = {
      feed: { colors: ['#ffb35c', '#ffe0b0', '#c8ff4d'], count: 28, speed: 2.3, spread: 0.5, gravity: 1.8, drag: 0.9, up: 1.2, size: [0.28, 0.62], originY: 0.75, originZ: 1.1, originSpread: 0.35 },
      play: { colors: ['#c8ff4d', '#4ad7ff', '#ffffff', '#7c5cff'], count: 36, speed: 3.5, spread: 0.55, gravity: 1.4, drag: 0.8, up: 0.5, size: [0.25, 0.6], originY: 0.8, originZ: 1.1, originSpread: 0.3 },
      clean: { colors: ['#4ad7ff', '#ffffff', '#b9a3ff', '#c8ff4d'], count: 36, speed: 2.0, spread: 0.95, gravity: -0.5, drag: 1.2, up: 1.5, size: [0.24, 0.58], originY: 0.6, originZ: 1.1, originSpread: 0.45 },
      sleep: { colors: ['#8b6cff', '#cfc4ff', '#ffffff'], count: 16, speed: 0.9, spread: 0.5, gravity: -0.25, drag: 1.0, up: 1.0, size: [0.22, 0.42], originY: 1.0, originZ: 1.05, originSpread: 0.3 },
      wake: { colors: ['#c8ff4d', '#ffffff', '#4ad7ff'], count: 32, speed: 3.0, spread: 0.6, gravity: 1.2, drag: 0.9, up: 0.7, size: [0.25, 0.6], originY: 0.8, originZ: 1.1, originSpread: 0.3 },
      pet: { colors: ['#ff7fb8', '#ffc1dd', '#ffe06e'], count: 22, speed: 1.9, spread: 0.55, gravity: 0.9, drag: 1.0, up: 0.9, size: [0.26, 0.58], originY: 0.6, originZ: 1.1, originSpread: 0.3 },
      love: { colors: ['#ff7fb8', '#ffc1dd', '#ffe06e'], count: 24, speed: 2.0, spread: 0.55, gravity: 0.9, drag: 1.0, up: 0.9, size: [0.26, 0.6], originY: 0.6, originZ: 1.1, originSpread: 0.3 },
      visit: { colors: PALETTE, count: 40, speed: 3.2, spread: 0.75, gravity: 1.4, drag: 0.9, up: 0.6, size: [0.25, 0.6], originY: 0.7, originZ: 1.1, originSpread: 0.35 },
      buy: { colors: ['#ffe06e', '#c8ff4d', '#ffffff', '#ffb35c'], count: 30, speed: 2.7, spread: 0.6, gravity: 1.5, drag: 0.9, up: 0.9, size: [0.25, 0.62], originY: 0.7, originZ: 1.1, originSpread: 0.3 },
      game: { colors: ['#ffe06e', '#c8ff4d', '#4ad7ff', '#ff7fb8', '#ffffff'], count: 54, speed: 4.0, spread: 0.8, gravity: 2.2, drag: 0.7, up: 0.6, size: [0.25, 0.65], originY: 0.7, originZ: 1.1, originSpread: 0.4 },
      level: { colors: PALETTE, count: 100, speed: 4.8, spread: 1.25, gravity: 2.6, drag: 0.55, up: 1.0, size: [0.25, 0.7], originY: 0.7, originZ: 1.0, originSpread: 0.45 },
    };

    const spawnBurst = (fx: FxKind, reducedMotion: boolean): void => {
      if (reducedMotion) return;
      const config = burstConfigs[fx];
      const center = getDevicePoint(0, config.originY, config.originZ);
      for (let n = 0; n < config.count; n++) {
        const index = pCursor;
        pCursor = (pCursor + 1) % MAX_PARTICLES;
        const p = particles[index];
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const dirX = Math.sin(phi) * Math.cos(theta);
        const dirY = Math.sin(phi) * Math.sin(theta);
        const dirZ = Math.cos(phi);
        const speed = config.speed * (0.35 + Math.random() * 0.85);

        p.position.set(
          center.x + dirX * config.originSpread * Math.random(),
          center.y + dirY * config.originSpread * Math.random(),
          center.z + dirZ * config.originSpread * 0.6 * Math.random(),
        );
        p.velocity.set(
          dirX * speed + (Math.random() - 0.5) * 0.6,
          Math.abs(dirY) * speed * 0.75 + config.up * (0.5 + Math.random() * 0.7),
          dirZ * speed * 0.55 + 0.6 + Math.random() * 0.8,
        );
        p.maxLife = 0.7 + Math.random() * 0.8;
        p.life = p.maxLife;
        p.gravity = config.gravity;
        p.drag = config.drag;
        p.baseSize = config.size[0] + Math.random() * (config.size[1] - config.size[0]);
        p.color.set(config.colors[Math.floor(Math.random() * config.colors.length)]);
      }
    };

    /* ------------------------- pointer interaction --------------------- */
    let hoveredAction: ActionKey | 'pet' | null = null;
    let dragging = false;
    let dragMoved = 0;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let dragTargetX = 0;
    let dragTargetY = 0;
    let dragCurrentX = 0;
    let dragCurrentY = 0;
    let parallaxX = 0;
    let parallaxY = 0;
    let pointerNdcX = 0;
    let pointerNdcY = 0;
    let pointerClientX = 0;
    let pointerClientY = 0;
    let hasPointer = false;

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    const updateHover = (): void => {
      if (!hasPointer || dragging) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      ndc.set(((pointerClientX - rect.left) / rect.width) * 2 - 1, -((pointerClientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(interactive, false);
      let action: ActionKey | 'pet' | null = null;
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && !obj.userData.action) obj = obj.parent;
        const raw = obj?.userData.action as string | undefined;
        if (raw === 'pet') action = 'pet';
        else if (raw === 'feed' || raw === 'play' || raw === 'sleep' || raw === 'clean') action = raw;
      }
      if (action !== hoveredAction) {
        hoveredAction = action;
        latestRef.current.onHoverAction?.(action);
      }
      renderer.domElement.style.cursor = action ? 'pointer' : dragging ? 'grabbing' : 'grab';
    };

    const onPointerDown = (event: PointerEvent): void => {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      dragging = true;
      dragMoved = 0;
      lastPointerX = event.clientX;
      lastPointerY = event.clientY;
      renderer.domElement.setPointerCapture?.(event.pointerId);
      renderer.domElement.style.cursor = 'grabbing';
    };

    const onPointerMove = (event: PointerEvent): void => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerClientX = event.clientX;
      pointerClientY = event.clientY;
      hasPointer = true;
      if (rect.width > 0 && rect.height > 0) {
        pointerNdcX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdcY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      }
      if (dragging) {
        const dx = event.clientX - lastPointerX;
        const dy = event.clientY - lastPointerY;
        lastPointerX = event.clientX;
        lastPointerY = event.clientY;
        dragMoved += Math.abs(dx) + Math.abs(dy);
        dragTargetY = THREE.MathUtils.clamp(dragTargetY + dx * 0.0065, -1.15, 1.15);
        dragTargetX = THREE.MathUtils.clamp(dragTargetX + dy * 0.0045, -0.42, 0.42);
      } else if (event.pointerType === 'mouse') {
        updateHover();
      }
    };

    const onPointerUp = (event: PointerEvent): void => {
      const wasDragging = dragging;
      dragging = false;
      renderer.domElement.releasePointerCapture?.(event.pointerId);
      renderer.domElement.style.cursor = 'grab';
      if (!wasDragging) return;
      if (dragMoved < 7) {
        const rect = renderer.domElement.getBoundingClientRect();
        ndc.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(interactive, false);
        if (hits.length > 0) {
          let obj: THREE.Object3D | null = hits[0].object;
          while (obj && !obj.userData.action) obj = obj.parent;
          const action = obj?.userData.action as string | undefined;
          if (action === 'pet') latestRef.current.onPet();
          else if (action === 'feed' || action === 'play' || action === 'sleep') latestRef.current.onAction(action);
        }
      }
      if (event.pointerType === 'mouse') updateHover();
    };

    const onPointerLeave = (): void => {
      hasPointer = false;
      pointerNdcX = 0;
      pointerNdcY = 0;
      if (!dragging && hoveredAction !== null) {
        hoveredAction = null;
        latestRef.current.onHoverAction?.(null);
      }
    };

    const canvas = renderer.domElement;
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('pointerleave', onPointerLeave);
    cleanups.push(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('pointerleave', onPointerLeave);
    });

    /* ----------------------------- resize ------------------------------ */
    const resize = (): void => {
      const width = Math.max(1, container.clientWidth);
      const height = Math.max(1, container.clientHeight);
      const aspect = width / height;
      renderer.setSize(width, height, false);
      composer.setSize(width, height);
      camera.aspect = aspect;
      const fit = aspect < 0.85 ? Math.pow(0.85 / aspect, 0.55) : 1;
      const baseZ = 10.4;
      camera.position.z = baseZ * fit;
      camera.updateProjectionMatrix();
      bloomPass.setSize(width, height);
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    resize();
    cleanups.push(() => resizeObserver.disconnect());

    /* ----------------------------- fx events --------------------------- */
    const nowPerfStart = performance.now();
    let action: DrawerAction | null = null;
    let levelAt: number | null = null;
    let kick = 0;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = reducedMotionQuery.matches;
    const onReducedMotionChange = () => {
      reducedMotion = reducedMotionQuery.matches;
    };
    reducedMotionQuery.addEventListener('change', onReducedMotionChange);
    cleanups.push(() => reducedMotionQuery.removeEventListener('change', onReducedMotionChange));

    const unsubscribeFx = onFx((fx: SceneFx) => {
      const now = performance.now();
      if (fx === 'level') {
        levelAt = now;
        spawnBurst('level', reducedMotion);
        kick = 1;
        return;
      }
      action = { kind: fx, start: now };
      spawnBurst(fx, reducedMotion);
      kick = Math.max(kick, 0.7);
    });
    cleanups.push(unsubscribeFx);

    /* ------------------------------ loop ------------------------------- */
    let raf = 0;
    let previous = performance.now();
    let lastScreenDraw = 0;
    const clockStart = nowPerfStart;

    const renderFrame = (now: number): void => {
      if (disposed) return;
      raf = requestAnimationFrame(renderFrame);
      const dt = Math.min(0.05, (now - previous) / 1000);
      previous = now;
      const t = (now - clockStart) / 1000;
      const motion = reducedMotion ? 0 : 1;

      dragCurrentX += (dragTargetX - dragCurrentX) * Math.min(1, dt * 10);
      dragCurrentY += (dragTargetY - dragCurrentY) * Math.min(1, dt * 10);
      parallaxX += ((reducedMotion ? 0 : pointerNdcX) - parallaxX) * Math.min(1, dt * 4.5);
      parallaxY += ((reducedMotion ? 0 : pointerNdcY) - parallaxY) * Math.min(1, dt * 4.5);

      // Устройство парит и слегка следует за курсором
      kick *= Math.exp(-dt * 5.5);
      deviceGroup.position.y = deviceBaseY + Math.sin(t * 0.95) * 0.075 * motion;
      deviceGroup.position.x = Math.sin(t * 0.5) * 0.03 * motion;
      deviceGroup.rotation.y = -0.14 + dragCurrentY + parallaxX * 0.15 + Math.sin(t * 0.42) * 0.035 * motion;
      deviceGroup.rotation.x = 0.04 + dragCurrentX + parallaxY * 0.09 + Math.sin(t * 0.7) * 0.014 * motion;
      deviceGroup.rotation.z = Math.sin(t * 0.6) * 0.012 * motion;
      const scaleKick = 1 + Math.sin(Math.min(1, kick) * Math.PI) * 0.018 + kick * 0.015;
      deviceGroup.scale.setScalar(scaleKick);

      // Кнопки
      for (const button of buttons) {
        const target = hoveredAction === button.action ? 1.12 : 1;
        button.targetScale += (target - button.targetScale) * Math.min(1, dt * 14);
        button.group.scale.setScalar(button.targetScale);
        const emissiveTarget = hoveredAction === button.action ? 0.55 : 0.22;
        button.bodyMat.emissiveIntensity += (emissiveTarget - button.bodyMat.emissiveIntensity) * Math.min(1, dt * 10);
      }

      // Парящие штуки
      for (const floater of floaters) {
        floater.group.position.y = floater.base.y + Math.sin(t * floater.speed + floater.phase) * floater.amplitude * motion;
        floater.group.position.x = floater.base.x + Math.sin(t * floater.speed * 0.6 + floater.phase * 1.7) * 0.05 * motion;
        if (floater.bobble) {
          floater.group.rotation.y = -0.25 + Math.sin(t * 0.85 + floater.phase) * 0.62 * motion;
          floater.group.rotation.x = 0.12 + Math.sin(t * 0.6 + floater.phase) * 0.08 * motion;
        } else if (floater.spin > 0) {
          floater.group.rotation.y += dt * floater.spin * motion;
        }
      }

      starPoints.rotation.y = t * 0.012 * motion;
      starPoints.rotation.z = Math.sin(t * 0.08) * 0.03 * motion;
      glowMesh.material.opacity = 0.5 + Math.sin(t * 1.2) * 0.06 * motion;
      treeStar.rotation.y += dt * 0.9 * motion;
      tree.rotation.z = Math.sin(t * 0.55) * 0.012 * motion;

      // Снегопад
      if (motion > 0) {
        const snowArray = snowGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < snowCount; i++) {
          const ix = i * 3;
          snowArray[ix] += snowDrifts[i * 2] * dt;
          snowArray[ix + 1] -= snowDrifts[i * 2 + 1] * dt;
          if (snowArray[ix + 1] < -3.7) {
            snowArray[ix + 1] = 3.9;
            snowArray[ix] = Math.sin(i * 12.9898) * 5.2;
          }
          if (snowArray[ix] > 5.4) snowArray[ix] = -5.4;
          if (snowArray[ix] < -5.4) snowArray[ix] = 5.4;
        }
        snowGeo.attributes.position.needsUpdate = true;
      }

      // Частицы
      let anyAlive = false;
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = particles[i];
        if (p.life > 0) {
          anyAlive = true;
          p.life -= dt;
          p.velocity.y -= p.gravity * dt;
          p.velocity.multiplyScalar(Math.exp(-p.drag * dt));
          p.position.addScaledVector(p.velocity, dt);
          const ratio = Math.max(0, p.life / p.maxLife);
          const idx3 = i * 3;
          pPositions[idx3] = p.position.x;
          pPositions[idx3 + 1] = p.position.y;
          pPositions[idx3 + 2] = p.position.z;
          pColors[idx3] = p.color.r;
          pColors[idx3 + 1] = p.color.g;
          pColors[idx3 + 2] = p.color.b;
          pSizes[i] = p.baseSize * (0.65 + 0.35 * ratio);
          pAlphas[i] = Math.min(1, ratio * 2.4) * (ratio > 0.2 ? 1 : ratio / 0.2);
        } else {
          pAlphas[i] = 0;
          pSizes[i] = 0;
        }
      }
      if (anyAlive || particleGeo.attributes.aAlpha.needsUpdate) {
        particleGeo.attributes.position.needsUpdate = true;
        particleGeo.attributes.aColor.needsUpdate = true;
        particleGeo.attributes.aSize.needsUpdate = true;
        particleGeo.attributes.aAlpha.needsUpdate = true;
      }

      // Экран: перерисовываем 2D-сцену ~30 раз в секунду
      const levelFresh = levelAt !== null && now - levelAt < 2250;
      if (action && now - action.start > 2400) action = null;
      if (levelAt !== null && now - levelAt > 2400) levelAt = null;

      if (now - lastScreenDraw > 30 || levelFresh) {
        lastScreenDraw = now;
        drawer.render({
          state: latestRef.current.state,
          action,
          levelAt,
          nowPerf: now,
          reducedMotion,
        });
        screenTexture.needsUpdate = true;
      }

      // Мягкое «дыхание» света
      violetLight.intensity = 14 + Math.sin(t * 0.9) * 2.2 * motion;
      limeLight.intensity = 11 + Math.sin(t * 1.1 + 1) * 1.8 * motion;

      composer.render();
    };

    // Первый кадр рисуем синхронно, чтобы не было вспышки пустого канваса
    drawer.render({ state: latestRef.current.state, action: null, levelAt: null, nowPerf: nowPerfStart, reducedMotion });
    screenTexture.needsUpdate = true;
    resize();
    raf = requestAnimationFrame(renderFrame);

    cleanups.push(() => {
      cancelAnimationFrame(raf);
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else if (material) material.dispose();
      });
      screenTexture.dispose();
      envTexture.dispose();
      composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    });

    return () => {
      disposed = true;
      cleanups.reverse().forEach((cleanup) => cleanup());
    };
  }, []);

  return <div ref={containerRef} className="scene-root" aria-hidden="true" />;
}
