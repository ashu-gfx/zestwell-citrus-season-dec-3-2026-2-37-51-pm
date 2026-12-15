import * as THREE from 'three';
import {
  getSheetCell,
  isPortraitSmallScreen,
  isSmallScreen,
  prefersReducedMotion,
  PRINTS,
  SHEET_HEIGHT,
  SHEET_URL,
  SHEET_WIDTH,
} from '../data/prints';

const R = 18;
const RIN = 12.2;
const H = 6.2;
const PW = 1.36;
const PH = (1.36 * 763) / 567;
const PY = 1.95;
const OUTER_COUNT = 36;
const INNER_COUNT = 24;
const STEP = (Math.PI * 2) / OUTER_COUNT;

export interface ScreenRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Pose {
  th: number;
  r: number;
  yaw: number;
  y: number;
  pitch: number;
}

interface PrintMeta {
  printIndex: number;
  wall: 'outer' | 'inner';
  angle: number;
  mesh: THREE.Mesh;
}

interface GalleryCallbacks {
  onIntroStart: () => void;
  onFocusChange: (focused: boolean, printIndex: number | null) => void;
  onOpenPrint: (printIndex: number, rect: ScreenRect) => void;
  onHoverState: (hoveringAny: boolean, hoveringFocused: boolean, x: number, y: number) => void;
  onDragState: (dragging: boolean) => void;
  onSmallPillPosition: (visible: boolean, x: number, y: number) => void;
}

function getWalkOffset(): number {
  return isPortraitSmallScreen() ? 0.14 + 0.9 * STEP : 0.14;
}

function getWalkPoseParams(): Omit<Pose, 'th'> {
  if (isPortraitSmallScreen()) {
    return { r: 15.4, yaw: -0.42, y: 1.9, pitch: -0.1 };
  }
  return { r: 15.6, yaw: -0.3, y: 1.92, pitch: -0.12 };
}

function getFocusPoseParams(wall: 'outer' | 'inner'): Omit<Pose, 'th'> {
  const portrait = isPortraitSmallScreen();
  const dist = portrait ? 5.2 : 4.26;
  const yOffset = portrait ? 1.05 : 0.52;
  if (wall === 'outer') {
    return {
      r: R - dist,
      yaw: Math.PI / 2,
      y: PY - yOffset,
      pitch: 0,
    };
  }
  return {
    r: RIN + dist,
    yaw: -Math.PI / 2,
    y: PY - yOffset,
    pitch: 0,
  };
}

function makeVerticalWallTexture(stops: Array<[number, string]>): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const innerR = (512 * RIN) / R;
  const grad = ctx.createRadialGradient(512, 512, innerR, 512, 512, 512);
  grad.addColorStop(0, '#EDD6B0');
  grad.addColorStop(0.55, '#F3E1C3');
  grad.addColorStop(1, '#EFDAB8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRadialTexture(innerStop: number, innerColor: string, outerColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(innerStop, innerColor);
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawLabelCanvas(canvas: HTMLCanvasElement, printIndex: number): void {
  const print = PRINTS[printIndex];
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#3A3550';
  ctx.globalAlpha = 1;
  ctx.font = '500 58px "Newsreader", Georgia, serif';
  ctx.fillText(print.artist, 30, 82);

  ctx.font = 'italic 400 54px "Newsreader", Georgia, serif';
  ctx.fillText(print.title, 30, 150);

  ctx.globalAlpha = 0.7;
  ctx.font = '400 30px "DM Mono", ui-monospace, monospace';
  ctx.fillText(`${print.year} · PRINT`, 30, 215);
  ctx.globalAlpha = 1;
}

export class GalleryController {
  private container: HTMLElement;
  private callbacks: GalleryCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

  private printMaterials: THREE.MeshBasicMaterial[] = [];
  private labelTextures: THREE.CanvasTexture[] = [];
  private labelCanvases: HTMLCanvasElement[] = [];
  private clickablePrints: THREE.Mesh[] = [];
  private outerPrintsByPrintIndex: PrintMeta[][] = Array.from({ length: 9 }, () => []);
  private disposables: Array<{ dispose: () => void }> = [];

  private pose: Pose;
  private targetTh: number;
  private focusedMeta: PrintMeta | null = null;
  private isFocusState = false;
  private lastPrintIndex = 0;

  private introStarted = false;
  private introDone = false;
  private introStartTime = 0;
  private introDuration = 1400;
  private introFromTh = 0;
  private introFromR = 0;
  private introToTh = 0;
  private introToR = 0;

  private glideActive = false;
  private glideStart = 0;
  private glideDuration = 950;
  private glideFrom: Pose;
  private glideTo: Pose;
  private glideThFollowsWalk = false;

  private pointerDown = false;
  private pointerMoved = false;
  private pointerStartX = 0;
  private pointerStartY = 0;
  private pointerStartTarget = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private rafId = 0;
  private lastTime = 0;
  private paused = false;
  private failsafeTimer = 0;
  private destroyed = false;

  // Pre-allocated math helpers (zero GC in loop)
  private readonly _pos = new THREE.Vector3();
  private readonly _dir = new THREE.Vector3();
  private readonly _look = new THREE.Vector3();
  private readonly _corner = new THREE.Vector3();

  constructor(container: HTMLElement, callbacks: GalleryCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    container.prepend(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#FFF9EC');
    this.scene.fog = new THREE.Fog('#FFF9EC', 10, 46);

    const fov = width >= height ? 56 : 70;
    this.camera = new THREE.PerspectiveCamera(fov, width / height, 0.05, 100);

    this.scene.add(new THREE.HemisphereLight(0xfffdf6, 0xe9cfa6, 1.55));
    this.scene.add(new THREE.AmbientLight(0xfff6e6, 0.55));

    const d = getWalkOffset();
    const walk = getWalkPoseParams();
    this.targetTh = d;
    this.pose = {
      th: d + 0.16,
      r: walk.r - 0.35,
      yaw: walk.yaw,
      y: walk.y,
      pitch: walk.pitch,
    };
    this.glideFrom = { ...this.pose };
    this.glideTo = { ...this.pose };

    this.buildRoom();
    this.buildPrints();
    this.applyCameraPose();

    this.bindEvents();
    this.loadAssetsAndStartIntro();

    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private buildRoom(): void {
    const outerTex = makeVerticalWallTexture([
      [0, '#F5EBD8'],
      [0.2, '#FBF3E3'],
      [0.6, '#FBF3E3'],
      [0.86, '#F8EDD9'],
      [1, '#EFDFC4'],
    ]);
    const outerGeo = new THREE.CylinderGeometry(R, R, H, 160, 1, true);
    const outerMat = new THREE.MeshBasicMaterial({ map: outerTex, side: THREE.BackSide });
    const outerWall = new THREE.Mesh(outerGeo, outerMat);
    outerWall.position.y = 3.1;
    this.scene.add(outerWall);
    this.disposables.push(outerTex, outerGeo, outerMat);

    const innerTex = makeVerticalWallTexture([
      [0, '#F7EEDD'],
      [0.3, '#FFFAF0'],
      [0.8, '#FDF5E6'],
      [1, '#F1E1C6'],
    ]);
    const innerGeo = new THREE.CylinderGeometry(RIN, RIN, H, 120, 1, true);
    const innerMat = new THREE.MeshBasicMaterial({ map: innerTex, side: THREE.FrontSide });
    const innerWall = new THREE.Mesh(innerGeo, innerMat);
    innerWall.position.y = 3.1;
    this.scene.add(innerWall);
    this.disposables.push(innerTex, innerGeo, innerMat);

    const floorTex = makeFloorTexture();
    const floorGeo = new THREE.CircleGeometry(R, 160);
    const floorMat = new THREE.MeshBasicMaterial({ map: floorTex });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);
    this.disposables.push(floorTex, floorGeo, floorMat);

    const ceilGeo = new THREE.CircleGeometry(R, 160);
    const ceilMat = new THREE.MeshBasicMaterial({ color: '#FAF1E0', side: THREE.BackSide });
    const ceiling = new THREE.Mesh(ceilGeo, ceilMat);
    ceiling.rotation.x = -Math.PI / 2;
    ceiling.position.y = H;
    this.scene.add(ceiling);
    this.disposables.push(ceilGeo, ceilMat);
  }

  private buildPrints(): void {
    const haloTex = makeRadialTexture(0.35, 'rgba(255,255,255,0.95)', 'rgba(255,255,255,0)');
    const shadowTex = makeRadialTexture(0.25, 'rgba(120,90,50,0.28)', 'rgba(120,90,50,0)');

    const haloGeo = new THREE.PlaneGeometry(2.1 * PW, 1.75 * PH);
    const haloMat = new THREE.MeshBasicMaterial({
      map: haloTex,
      transparent: true,
      depthWrite: false,
      fog: true,
    });

    const shadowGeo = new THREE.PlaneGeometry(1.25 * PW, 1.18 * PH);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      fog: true,
    });

    const frameGeo = new THREE.BoxGeometry(PW + 0.07, PH + 0.07, 0.06);
    const frameMat = new THREE.MeshBasicMaterial({ color: '#D3AA72' });

    const printGeo = new THREE.PlaneGeometry(PW, PH);
    const labelGeo = new THREE.PlaneGeometry(0.92, (0.92 * 260) / 640);

    this.disposables.push(haloTex, shadowTex, haloGeo, haloMat, shadowGeo, shadowMat, frameGeo, frameMat, printGeo, labelGeo);

    for (let i = 0; i < 9; i++) {
      const pMat = new THREE.MeshBasicMaterial({ color: '#F6EAD8' });
      this.printMaterials.push(pMat);
      this.disposables.push(pMat);

      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 260;
      drawLabelCanvas(canvas, i);
      const lTex = new THREE.CanvasTexture(canvas);
      lTex.colorSpace = THREE.SRGBColorSpace;
      this.labelCanvases.push(canvas);
      this.labelTextures.push(lTex);
      this.disposables.push(lTex);
    }

    const labelMaterials = this.labelTextures.map((tex) => {
      const m = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
      });
      this.disposables.push(m);
      return m;
    });

    const addGroup = (wall: 'outer' | 'inner', angle: number, printIndex: number) => {
      const group = new THREE.Group();
      const radius = wall === 'outer' ? 17.98 : 12.22;
      const gx = radius * Math.cos(angle);
      const gz = radius * Math.sin(angle);
      group.position.set(gx, 0, gz);
      if (wall === 'outer') {
        group.lookAt(0, 0, 0);
      } else {
        group.lookAt(2 * gx, 0, 2 * gz);
      }

      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.set(0, PY + 0.05, 0.005);
      group.add(halo);

      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.position.set(0.05, PY - 0.06, 0.01);
      group.add(shadow);

      const frame = new THREE.Mesh(frameGeo, frameMat);
      frame.position.set(0, PY, 0.045);
      group.add(frame);

      const printMesh = new THREE.Mesh(printGeo, this.printMaterials[printIndex]);
      printMesh.position.set(0, PY, 0.077);
      const meta: PrintMeta = {
        printIndex,
        wall,
        angle,
        mesh: printMesh,
      };
      printMesh.userData = meta;
      group.add(printMesh);
      this.clickablePrints.push(printMesh);
      if (wall === 'outer') {
        this.outerPrintsByPrintIndex[printIndex].push(meta);
      }

      const label = new THREE.Mesh(labelGeo, labelMaterials[printIndex]);
      label.position.set(-PW / 2 + 0.46, PY - PH / 2 - 0.42, 0.02);
      group.add(label);

      this.scene.add(group);
    };

    for (let s = 0; s < OUTER_COUNT; s++) {
      const angle = (s * Math.PI * 2) / OUTER_COUNT;
      addGroup('outer', angle, s % 9);
    }

    for (let k = 0; k < INNER_COUNT; k++) {
      const angle = ((k + 0.5) * Math.PI * 2) / INNER_COUNT;
      addGroup('inner', angle, (k + 4) % 9);
    }
  }

  private loadAssetsAndStartIntro(): void {
    let artReady = false;
    let fontsReady = false;

    const tryStart = () => {
      if (this.destroyed || this.introStarted) return;
      if (artReady && fontsReady) {
        this.startIntro();
      }
    };

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (this.destroyed) return;
      const baseTex = new THREE.Texture(img);
      baseTex.needsUpdate = true;
      const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

      for (let i = 0; i < 9; i++) {
        const cell = getSheetCell(i);
        const tex = baseTex.clone();
        tex.repeat.set(cell.w / SHEET_WIDTH, cell.h / SHEET_HEIGHT);
        tex.offset.set(cell.x / SHEET_WIDTH, 1 - (cell.y + cell.h) / SHEET_HEIGHT);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAniso;
        tex.needsUpdate = true;

        const mat = this.printMaterials[i];
        mat.color.setHex(0xffffff);
        mat.map = tex;
        mat.needsUpdate = true;
        this.disposables.push(tex);
      }

      baseTex.dispose();
      artReady = true;
      tryStart();
    };
    img.onerror = () => {
      artReady = true;
      tryStart();
    };
    img.src = SHEET_URL;

    document.fonts.ready.then(() => {
      if (this.destroyed) return;
      for (let i = 0; i < 9; i++) {
        drawLabelCanvas(this.labelCanvases[i], i);
        this.labelTextures[i].needsUpdate = true;
      }
      fontsReady = true;
      tryStart();
    });

    this.failsafeTimer = window.setTimeout(() => {
      if (!this.introStarted && !this.destroyed) {
        for (let i = 0; i < 9; i++) {
          drawLabelCanvas(this.labelCanvases[i], i);
          this.labelTextures[i].needsUpdate = true;
        }
        this.startIntro();
      }
    }, 4000);
  }

  private startIntro(): void {
    if (this.introStarted || this.destroyed) return;
    this.introStarted = true;
    window.clearTimeout(this.failsafeTimer);

    const d = getWalkOffset();
    const walk = getWalkPoseParams();
    this.targetTh = d;
    this.introFromTh = d + 0.16;
    this.introFromR = walk.r - 0.35;
    this.introToTh = d;
    this.introToR = walk.r;
    this.introStartTime = performance.now();

    if (prefersReducedMotion()) {
      this.pose.th = d;
      this.pose.r = walk.r;
      this.introDone = true;
    }

    this.callbacks.onIntroStart();
  }

  private applyCameraPose(): void {
    const { th, r, yaw, y, pitch } = this.pose;
    const cosTh = Math.cos(th);
    const sinTh = Math.sin(th);

    this._pos.set(r * cosTh, y, r * sinTh);
    // tangent = (sin th, 0, -cos th), normal = (cos th, 0, sin th)
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    this._dir.set(
      cosYaw * sinTh + sinYaw * cosTh,
      pitch,
      cosYaw * -cosTh + sinYaw * sinTh,
    );
    this._look.copy(this._pos).add(this._dir);

    this.camera.position.copy(this._pos);
    this.camera.lookAt(this._look);
    this.camera.updateMatrixWorld();
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;

    const onWheel = (e: WheelEvent) => {
      if (this.paused) return;
      e.preventDefault();
      const deltaY = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      if (this.isFocusState) {
        this.stepBackInternal(-deltaY * 0.0016);
        return;
      }
      if (!this.introDone) {
        this.introDone = true;
      }
      if (this.glideActive) {
        this.glideThFollowsWalk = true;
      }
      this.targetTh -= deltaY * 0.0016;
      if (prefersReducedMotion()) {
        this.pose.th = this.targetTh;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (this.paused || e.button !== 0) return;
      this.pointerDown = true;
      this.pointerMoved = false;
      this.pointerStartX = e.clientX;
      this.pointerStartY = e.clientY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.pointerStartTarget = this.isFocusState ? this.pose.th + getWalkOffset() : this.targetTh;
      dom.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (this.paused) return;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;

      if (this.pointerDown) {
        const dx = e.clientX - this.pointerStartX;
        const dy = e.clientY - this.pointerStartY;
        if (!this.pointerMoved && Math.hypot(dx, dy) > 6) {
          this.pointerMoved = true;
          this.callbacks.onDragState(true);
          if (this.isFocusState) {
            this.stepBackInternal(0);
            this.pointerStartTarget = this.targetTh;
          }
          if (!this.introDone) {
            this.introDone = true;
          }
          if (this.glideActive) {
            this.glideThFollowsWalk = true;
          }
        }
        if (this.pointerMoved) {
          const sens = isSmallScreen() ? 0.0042 : 0.0022;
          const deltaPx = Math.abs(dx) > Math.abs(dy) ? dx : dy;
          this.targetTh = this.pointerStartTarget + deltaPx * sens;
          if (prefersReducedMotion()) {
            this.pose.th = this.targetTh;
          }
        }
        return;
      }

      this.updateHover(e.clientX, e.clientY);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!this.pointerDown) return;
      this.pointerDown = false;
      if (dom.hasPointerCapture(e.pointerId)) {
        dom.releasePointerCapture(e.pointerId);
      }
      this.callbacks.onDragState(false);

      if (this.paused) return;
      if (!this.pointerMoved) {
        this.handleClick(e.clientX, e.clientY);
      } else {
        this.updateHover(e.clientX, e.clientY);
      }
    };

    const onPointerLeave = () => {
      if (!this.pointerDown) {
        this.callbacks.onHoverState(false, false, 0, 0);
      }
    };

    const onResize = () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.fov = w >= h ? 56 : 70;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(w, h);
    };

    dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('resize', onResize);

    this.disposables.push({
      dispose: () => {
        dom.removeEventListener('wheel', onWheel);
        dom.removeEventListener('pointerdown', onPointerDown);
        dom.removeEventListener('pointermove', onPointerMove);
        dom.removeEventListener('pointerup', onPointerUp);
        dom.removeEventListener('pointercancel', onPointerUp);
        dom.removeEventListener('pointerleave', onPointerLeave);
        window.removeEventListener('resize', onResize);
      },
    });
  }

  private raycastPrints(clientX: number, clientY: number): PrintMeta | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickablePrints, false);
    if (hits.length === 0) return null;
    return hits[0].object.userData as PrintMeta;
  }

  private updateHover(clientX: number, clientY: number): void {
    const hit = this.raycastPrints(clientX, clientY);
    const hoveringAny = hit !== null;
    const hoveringFocused =
      this.isFocusState && hit !== null && this.focusedMeta !== null && hit.mesh === this.focusedMeta.mesh;
    this.callbacks.onHoverState(hoveringAny, hoveringFocused, clientX, clientY);
  }

  private handleClick(clientX: number, clientY: number): void {
    const hit = this.raycastPrints(clientX, clientY);
    if (hit) {
      if (this.isFocusState && this.focusedMeta && hit.mesh === this.focusedMeta.mesh) {
        const rect = this.getMeshScreenRect(hit.mesh);
        this.callbacks.onOpenPrint(hit.printIndex, rect);
        return;
      }
      this.focusMeta(hit);
    } else if (this.isFocusState) {
      this.stepBack();
    }
  }

  private focusMeta(meta: PrintMeta): void {
    this.introDone = true;
    this.focusedMeta = meta;
    this.isFocusState = true;
    this.lastPrintIndex = meta.printIndex;
    this.glideThFollowsWalk = false;

    const nearestTh =
      meta.angle + Math.round((this.pose.th - meta.angle) / (Math.PI * 2)) * (Math.PI * 2);
    const focusParams = getFocusPoseParams(meta.wall);

    this.glideFrom = { ...this.pose };
    this.glideTo = {
      th: nearestTh,
      ...focusParams,
    };
    this.targetTh = nearestTh;
    this.glideStart = performance.now();
    this.glideDuration = prefersReducedMotion() ? 0 : 950;
    this.glideActive = true;

    if (this.glideDuration === 0) {
      this.pose = { ...this.glideTo };
      this.glideActive = false;
    }

    this.callbacks.onFocusChange(true, meta.printIndex);
    this.updateHover(this.lastPointerX, this.lastPointerY);
  }

  public focusPrintIndexOuter(printIndex: number): void {
    const candidates = this.outerPrintsByPrintIndex[printIndex];
    if (!candidates || candidates.length === 0) return;

    let bestMeta = candidates[0];
    let bestDist = Infinity;
    for (const candidate of candidates) {
      const nearestTh =
        candidate.angle +
        Math.round((this.pose.th - candidate.angle) / (Math.PI * 2)) * (Math.PI * 2);
      const dist = Math.abs(nearestTh - this.pose.th);
      if (dist < bestDist) {
        bestDist = dist;
        bestMeta = candidate;
      }
    }
    this.focusMeta(bestMeta);
  }

  public stepBack(): void {
    if (!this.isFocusState) return;
    this.stepBackInternal(0);
  }

  private stepBackInternal(extraWheelDelta: number): void {
    this.isFocusState = false;
    this.focusedMeta = null;
    this.introDone = true;
    this.glideThFollowsWalk = extraWheelDelta !== 0;

    const d = getWalkOffset();
    const walk = getWalkPoseParams();
    const destTh = this.pose.th + d + extraWheelDelta;

    this.glideFrom = { ...this.pose };
    this.glideTo = {
      th: destTh,
      ...walk,
    };
    this.targetTh = destTh;
    this.glideStart = performance.now();
    this.glideDuration = prefersReducedMotion() ? 0 : 950;
    this.glideActive = true;

    if (this.glideDuration === 0) {
      this.pose = { ...this.glideTo };
      this.glideActive = false;
    }

    this.callbacks.onFocusChange(false, null);
    this.callbacks.onSmallPillPosition(false, 0, 0);
    this.callbacks.onHoverState(false, false, 0, 0);
  }

  public stepArrow(dir: 1 | -1): void {
    if (this.isFocusState) {
      this.stepBack();
      return;
    }
    this.introDone = true;
    if (this.glideActive) {
      this.glideThFollowsWalk = true;
    }
    const d = getWalkOffset();
    this.targetTh = (Math.round((this.targetTh - d) / STEP) - dir) * STEP + d;
    if (prefersReducedMotion()) {
      this.pose.th = this.targetTh;
    }
  }

  public getLastPrintIndex(): number {
    return this.lastPrintIndex;
  }

  public getIsFocused(): boolean {
    return this.isFocusState;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.callbacks.onHoverState(false, false, 0, 0);
    }
  }

  private getMeshScreenRect(mesh: THREE.Mesh): ScreenRect {
    mesh.updateWorldMatrix(true, false);
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const hw = PW / 2;
    const hh = PH / 2;
    const corners: [number, number][] = [
      [-hw, -hh],
      [hw, -hh],
      [hw, hh],
      [-hw, hh],
    ];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const [cx, cy] of corners) {
      this._corner.set(cx, cy, 0).applyMatrix4(mesh.matrixWorld).project(this.camera);
      const sx = ((this._corner.x + 1) / 2) * width;
      const sy = ((-this._corner.y + 1) / 2) * height;
      if (sx < minX) minX = sx;
      if (sx > maxX) maxX = sx;
      if (sy < minY) minY = sy;
      if (sy > maxY) maxY = sy;
    }

    return {
      left: minX,
      top: minY,
      width: maxX - minX,
      height: maxY - minY,
    };
  }

  private loop = (now: number): void => {
    if (this.destroyed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const dt = Math.min((now - this.lastTime) / 1000, 0.1);
    this.lastTime = now;

    if (this.introStarted && !this.introDone) {
      const t = Math.min((now - this.introStartTime) / this.introDuration, 1);
      const easeExpo = t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
      this.pose.th = this.introFromTh + (this.introToTh - this.introFromTh) * easeExpo;
      this.pose.r = this.introFromR + (this.introToR - this.introFromR) * easeExpo;
      if (t >= 1) {
        this.introDone = true;
      }
    } else if (this.glideActive) {
      const t = this.glideDuration === 0 ? 1 : Math.min((now - this.glideStart) / this.glideDuration, 1);
      const easeQuart = 1 - Math.pow(1 - t, 4);
      const easeQuad = 1 - Math.pow(1 - t, 2);
      const easeCubic = 1 - Math.pow(1 - t, 3);

      if (this.glideThFollowsWalk) {
        if (prefersReducedMotion()) {
          this.pose.th = this.targetTh;
        } else {
          this.pose.th += (this.targetTh - this.pose.th) * (1 - Math.exp(-dt / 0.36));
        }
      } else {
        this.pose.th = this.glideFrom.th + (this.glideTo.th - this.glideFrom.th) * easeQuart;
      }
      this.pose.yaw = this.glideFrom.yaw + (this.glideTo.yaw - this.glideFrom.yaw) * easeQuad;
      this.pose.r = this.glideFrom.r + (this.glideTo.r - this.glideFrom.r) * easeCubic;
      this.pose.y = this.glideFrom.y + (this.glideTo.y - this.glideFrom.y) * easeCubic;
      this.pose.pitch = this.glideFrom.pitch + (this.glideTo.pitch - this.glideFrom.pitch) * easeCubic;

      if (t >= 1) {
        this.glideActive = false;
        this.glideThFollowsWalk = false;
        if (!this.isFocusState) {
          this.pose.r = this.glideTo.r;
          this.pose.yaw = this.glideTo.yaw;
          this.pose.y = this.glideTo.y;
          this.pose.pitch = this.glideTo.pitch;
        } else {
          this.pose = { ...this.glideTo };
        }
      }
    } else if (!this.isFocusState) {
      if (prefersReducedMotion()) {
        this.pose.th = this.targetTh;
      } else {
        this.pose.th += (this.targetTh - this.pose.th) * (1 - Math.exp(-dt / 0.36));
      }
      const walk = getWalkPoseParams();
      this.pose.r = walk.r;
      this.pose.yaw = walk.yaw;
      this.pose.y = walk.y;
      this.pose.pitch = walk.pitch;
    }

    this.applyCameraPose();
    this.renderer.render(this.scene, this.camera);

    if (this.isFocusState && this.focusedMeta && !this.paused && isSmallScreen()) {
      const rect = this.getMeshScreenRect(this.focusedMeta.mesh);
      this.callbacks.onSmallPillPosition(
        true,
        rect.left + rect.width * 0.5,
        rect.top + rect.height * 0.55,
      );
    } else if (isSmallScreen()) {
      this.callbacks.onSmallPillPosition(false, 0, 0);
    }
  };

  public dispose(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.failsafeTimer);
    for (const d of this.disposables) {
      d.dispose();
    }
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
