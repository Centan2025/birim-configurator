import * as THREE from "three";
import { markSharedGeometry, markSharedMaterial, markSharedTexture } from "../../materials/webglResourceGuard";

let cachedContactAoTex: THREE.CanvasTexture | null = null;
export function getContactAoShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (cachedContactAoTex) return cachedContactAoTex;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 126);
  grad.addColorStop(0, "rgba(10, 9, 8, 0.84)");
  grad.addColorStop(0.48, "rgba(15, 14, 12, 0.52)");
  grad.addColorStop(0.78, "rgba(20, 18, 16, 0.22)");
  grad.addColorStop(1, "rgba(20, 18, 16, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = markSharedTexture(new THREE.CanvasTexture(canvas));
  tex.needsUpdate = true;
  cachedContactAoTex = tex;
  return tex;
}

export const SHARED_UNIT_AO_PLANE_GEO = markSharedGeometry(new THREE.PlaneGeometry(1, 1));
export const SHARED_SUBDIV_GRAB_BOX_GEO = markSharedGeometry(new THREE.BoxGeometry(1, 1, 1));
export const SHARED_SUBDIV_GRAB_MAT = markSharedMaterial(
  new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
  })
);
export const SHARED_BAY_HIT_MAT = markSharedMaterial(
  new THREE.MeshBasicMaterial({
    color: 0x94a3b8,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    colorWrite: false,
  })
);
export const creviceAoMatCache: {
  topMat: THREE.MeshBasicMaterial | null;
  shelfMat: THREE.MeshBasicMaterial | null;
  leftCornerMat: THREE.MeshBasicMaterial | null;
  rightCornerMat: THREE.MeshBasicMaterial | null;
} = { topMat: null, shelfMat: null, leftCornerMat: null, rightCornerMat: null };
export const SHARED_BASE_CREVICE_MAT = markSharedMaterial(
  new THREE.MeshBasicMaterial({
    color: 0x0f0e0d,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  })
);
let cachedGroundAoMat: THREE.MeshBasicMaterial | null = null;
let cachedWallAoMat: THREE.MeshBasicMaterial | null = null;
export function getCachedContactAoMaterials(aoTex: THREE.CanvasTexture) {
  if (!cachedGroundAoMat) {
    cachedGroundAoMat = markSharedMaterial(
      new THREE.MeshBasicMaterial({
        map: aoTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
  }
  if (!cachedWallAoMat) {
    cachedWallAoMat = markSharedMaterial(
      new THREE.MeshBasicMaterial({
        map: aoTex,
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
      })
    );
  }
  return { groundAoMat: cachedGroundAoMat, wallAoMat: cachedWallAoMat };
}

let cachedCreviceAoTex: THREE.CanvasTexture | null = null;
export function getLinearCreviceAoTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (cachedCreviceAoTex) return cachedCreviceAoTex;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, "rgba(10, 9, 8, 0.56)");
  grad.addColorStop(0.38, "rgba(12, 11, 10, 0.22)");
  grad.addColorStop(1, "rgba(12, 11, 10, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);
  const tex = markSharedTexture(new THREE.CanvasTexture(canvas));
  tex.needsUpdate = true;
  cachedCreviceAoTex = tex;
  return tex;
}

export const cachedSideCornerAoMap = new Map<string, THREE.CanvasTexture>();
export function getHorizontalCornerAoTexture(side: "left" | "right"): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const hit = cachedSideCornerAoMap.get(side);
  if (hit) return hit;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const grad =
    side === "left"
      ? ctx.createLinearGradient(0, 0, 128, 0)
      : ctx.createLinearGradient(128, 0, 0, 0);
  grad.addColorStop(0, "rgba(10, 9, 8, 0.46)");
  grad.addColorStop(0.36, "rgba(12, 11, 10, 0.16)");
  grad.addColorStop(1, "rgba(12, 11, 10, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 64);
  const tex = markSharedTexture(new THREE.CanvasTexture(canvas));
  tex.needsUpdate = true;
  cachedSideCornerAoMap.set(side, tex);
  return tex;
}

export const cachedUnderShelfGlowMap = new Map<number, THREE.CanvasTexture>();
export function getKelvinUnderShelfWashTexture(kelvin: number): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const kKey = kelvin <= 2800 ? 2700 : kelvin >= 3800 ? 4000 : 3000;
  const hit = cachedUnderShelfGlowMap.get(kKey);
  if (hit) return hit;
  const W = 96;
  const H = 192;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const img = ctx.createImageData(W, H);
  const [rC, gC, bC] =
    kKey === 2700 ? [255, 208, 142] : kKey === 4000 ? [255, 248, 236] : [255, 228, 182];
  for (let y = 0; y < H; y++) {
    const v = y / (H - 1);
    const vertFade = Math.pow(Math.max(0, 1 - v), 2.35);
    for (let x = 0; x < W; x++) {
      const u = x / (W - 1);
      const horizFade = Math.pow(Math.sin(u * Math.PI), 0.45);
      const a = Math.round(255 * 0.48 * vertFade * horizFade);
      const idx = (y * W + x) * 4;
      img.data[idx] = rC;
      img.data[idx + 1] = gC;
      img.data[idx + 2] = bC;
      img.data[idx + 3] = x === 0 || x === W - 1 || y === H - 1 ? 0 : a;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = markSharedTexture(new THREE.CanvasTexture(canvas));
  tex.needsUpdate = true;
  cachedUnderShelfGlowMap.set(kKey, tex);
  return tex;
}

export const cachedStripBloomMap = new Map<number, THREE.CanvasTexture>();
export function getGaussianLedBloomTexture(kelvin: number): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const kKey = kelvin <= 2800 ? 2700 : kelvin >= 3800 ? 4000 : 3000;
  const hit = cachedStripBloomMap.get(kKey);
  if (hit) return hit;
  const W = 128;
  const H = 64;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const img = ctx.createImageData(W, H);
  const [rC, gC, bC] =
    kKey === 2700 ? [255, 214, 154] : kKey === 4000 ? [255, 250, 242] : [255, 236, 198];
  for (let y = 0; y < H; y++) {
    const v = y / (H - 1);
    const endTipFade = y === 0 || y === H - 1 ? 0 : Math.pow(Math.sin(v * Math.PI), 0.25);
    for (let x = 0; x < W; x++) {
      const u = x / (W - 1);
      // Strict Gaussian bell curve across width so outer edges are 100% transparent (ZERO hard yellow band!)
      const d = (u - 0.5) * 6.4;
      const gauss = x === 0 || x === W - 1 ? 0 : Math.exp(-d * d);
      const a = Math.round(255 * gauss * endTipFade);
      const idx = (y * W + x) * 4;
      img.data[idx] = rC;
      img.data[idx + 1] = gC;
      img.data[idx + 2] = bC;
      img.data[idx + 3] = a;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = markSharedTexture(new THREE.CanvasTexture(canvas));
  tex.needsUpdate = true;
  cachedStripBloomMap.set(kKey, tex);
  return tex;
}

export function computeHeroStudioFraming(
  bounds: THREE.Box3,
  fovDeg: number,
  aspect: number,
  angle: "hero" | "front" = "hero"
): { target: THREE.Vector3; position: THREE.Vector3; dist: number } {
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const target = new THREE.Vector3(
    center.x,
    bounds.min.y + size.y * 0.485,
    center.z
  );
  const halfVertRad = ((fovDeg || 30) * Math.PI) / 360;
  const tanV = Math.max(0.18, Math.tan(halfVertRad));
  const safeAspect = Math.max(0.85, aspect || 1.5);
  const tanH = tanV * safeAspect;
  // Balanced architectural framing (~70% vertical fill, front-biased hero angle)
  const distForHeight = (size.y * 0.74) / tanV;
  const distForWidth = (size.x * 0.78) / tanH;
  const dist = Math.max(2600, distForHeight, distForWidth);
  const dir =
    angle === "front"
      ? new THREE.Vector3(0, 0.02, 1).normalize()
      : new THREE.Vector3(0.16, 0.065, 1.0).normalize();
  const position = target.clone().addScaledVector(dir, dist);
  return { target, position, dist };
}

let cachedLedWashTex: THREE.CanvasTexture | null = null;
export function getWarmLedWashTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (cachedLedWashTex) return cachedLedWashTex;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const grad = ctx.createLinearGradient(0, 0, 128, 0);
  grad.addColorStop(0, "rgba(255, 202, 108, 0.34)");
  grad.addColorStop(0.38, "rgba(255, 206, 124, 0.12)");
  grad.addColorStop(1, "rgba(255, 210, 140, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = markSharedTexture(new THREE.CanvasTexture(canvas));
  tex.needsUpdate = true;
  cachedLedWashTex = tex;
  return tex;
}

export function createActiveWallBadgeMesh(
  wallName: string,
  wallLengthMm: number,
  displayUnit: "mm" | "cm",
  isStrongFocus: boolean,
  inwardIsPositiveLocalZ: boolean
): THREE.Mesh | null {
  if (typeof document === "undefined") return null;
  const dimText =
    displayUnit === "cm"
      ? `${Number((wallLengthMm / 10).toFixed(1))} cm`
      : `${Math.round(wallLengthMm)} mm`;
  const cleanName = (wallName || "Ana Duvar").trim();
  const titleText = `${cleanName} · ${dimText}`;
  const tagText = "AKTİF";

  const dpr = 3;
  const padX = 28;
  const dotBlockW = 28;
  const pillH = 62;
  const arrowH = 14;

  const measureCanvas = document.createElement("canvas");
  const mCtx = measureCanvas.getContext("2d");
  if (!mCtx) return null;
  mCtx.font = "800 15px Inter, system-ui, -apple-system, sans-serif";
  const tagW = mCtx.measureText(tagText).width;
  mCtx.font = "700 22px Inter, system-ui, -apple-system, sans-serif";
  const titleW = mCtx.measureText(titleText).width;

  const tagPillW = Math.ceil(tagW + 22);
  const gapW = 16;
  const logicalW = Math.max(320, Math.min(720, Math.ceil(padX * 2 + dotBlockW + tagPillW + gapW + titleW)));
  const logicalH = pillH + arrowH + 14;

  const canvas = document.createElement("canvas");
  canvas.width = logicalW * dpr;
  canvas.height = logicalH * dpr;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.scale(dpr, dpr);
  const bx = 5;
  const by = 5;
  const bw = logicalW - 10;
  const bh = pillH;
  const r = bh / 2;

  const drawRoundedRect = (x: number, y: number, w: number, h: number, rad: number) => {
    const rr = Math.min(rad, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  };

  // High-contrast backdrop with soft outer glow
  ctx.save();
  ctx.shadowColor = isStrongFocus ? "rgba(56, 189, 248, 0.62)" : "rgba(15, 23, 42, 0.52)";
  ctx.shadowBlur = isStrongFocus ? 14 : 10;
  ctx.shadowOffsetY = 2;
  drawRoundedRect(bx, by, bw, bh, r);
  ctx.fillStyle = isStrongFocus ? "rgba(10, 22, 42, 0.96)" : "rgba(15, 23, 42, 0.92)";
  ctx.fill();
  ctx.restore();

  // Crisp cyan border
  drawRoundedRect(bx, by, bw, bh, r);
  ctx.lineWidth = isStrongFocus ? 3 : 2.4;
  ctx.strokeStyle = isStrongFocus ? "#38bdf8" : "rgba(56, 189, 248, 0.88)";
  ctx.stroke();

  // Bottom pointer triangle pointing straight to the active wall top edge
  const cx = logicalW / 2;
  ctx.beginPath();
  ctx.moveTo(cx - 11, by + bh - 1);
  ctx.lineTo(cx + 11, by + bh - 1);
  ctx.lineTo(cx, by + bh + arrowH);
  ctx.closePath();
  ctx.fillStyle = isStrongFocus ? "#38bdf8" : "rgba(56, 189, 248, 0.9)";
  ctx.fill();

  // Active status glowing dot
  const dotX = bx + padX + 4;
  const dotY = by + bh / 2;
  ctx.beginPath();
  ctx.arc(dotX, dotY, 10, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(56, 189, 248, 0.30)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(dotX, dotY, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = "#7dd3fc";
  ctx.fill();

  // "AKTİF" high-contrast pill
  const tagX = dotX + 20;
  const tagH = 30;
  const tagY = by + (bh - tagH) / 2;
  drawRoundedRect(tagX, tagY, tagPillW, tagH, 15);
  ctx.fillStyle = "rgba(56, 189, 248, 0.28)";
  ctx.fill();
  ctx.font = "800 15px Inter, system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#bae6fd";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillText(tagText, tagX + tagPillW / 2, dotY + 1);

  // Wall name & length (pure white bold for maximum readability)
  ctx.font = "700 22px Inter, system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.fillText(titleText, tagX + tagPillW + gapW, dotY + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;

  const baseOpacity = isStrongFocus ? 0.99 : 0.92;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: baseOpacity,
    side: THREE.DoubleSide,
    depthTest: true,
    depthWrite: false,
  });

  const aspect = logicalW / logicalH;
  const maxWorldW = Math.max(520, wallLengthMm * 0.72);
  const rawWorldH = 225;
  const rawWorldW = aspect * rawWorldH;
  const fitScale = rawWorldW > maxWorldW ? maxWorldW / rawWorldW : 1;
  const worldW = rawWorldW * fitScale;
  const worldH = rawWorldH * fitScale;

  const geo = new THREE.PlaneGeometry(worldW, worldH);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.y = inwardIsPositiveLocalZ ? 0 : Math.PI;
  mesh.renderOrder = 20;
  mesh.raycast = () => {};
  mesh.userData = {
    isWallFocusIndicator: true,
    isWallBadgeSprite: true,
    baseScaleX: 1,
    baseScaleY: 1,
    baseOpacity,
  };
  return mesh;
}

export const xrayIcePanelMat = markSharedMaterial(
  new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: new THREE.Color(0x0284c7),
    emissiveIntensity: 0.26,
    roughness: 0.16,
    metalness: 0.05,
    transmission: 0.0,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
);
export const xrayHoleUnitCylinder = markSharedGeometry(new THREE.CylinderGeometry(0.5, 0.5, 1, 14));
export const hingeMountHole3DMat = markSharedMaterial(new THREE.MeshBasicMaterial({ color: 0x111827 }));
export const hingeMountRing3DMat = markSharedMaterial(new THREE.MeshBasicMaterial({ color: 0xd97706 }));
export const xrayHoleMatD5 = markSharedMaterial(new THREE.MeshBasicMaterial({ color: 0x10b981, toneMapped: false }));
export const xrayHoleMatD8 = markSharedMaterial(new THREE.MeshBasicMaterial({ color: 0x2563eb, toneMapped: false }));
export const xrayHoleMatD15 = markSharedMaterial(new THREE.MeshBasicMaterial({ color: 0xef4444, toneMapped: false }));
export const xrayHoleMatCable = markSharedMaterial(new THREE.MeshBasicMaterial({ color: 0x06b6d4, toneMapped: false }));
export const xrayLedGrooveMat = markSharedMaterial(
  new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.92, toneMapped: false })
);
export const xrayLedDriverMat = markSharedMaterial(
  new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.34, depthWrite: false, toneMapped: false })
);
export const xrayHoleMatD35 = markSharedMaterial(new THREE.MeshBasicMaterial({ color: 0xf59e0b, toneMapped: false }));
export const xrayGrooveMat = markSharedMaterial(
  new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.72 })
);
export const ghostLockedMat = markSharedMaterial(new THREE.MeshBasicMaterial({
  color: 0x10b981,
  transparent: true,
  opacity: 0.28,
  depthWrite: false,
}));
export const ghostFreeMat = markSharedMaterial(new THREE.MeshBasicMaterial({
  color: 0x0ea5e9,
  transparent: true,
  opacity: 0.26,
  depthWrite: false,
}));
export const ghostLockedEdgeMat = markSharedMaterial(new THREE.LineBasicMaterial({
  color: 0x047857,
  transparent: true,
  opacity: 0.95,
}));
export const ghostFreeEdgeMat = markSharedMaterial(new THREE.LineBasicMaterial({
  color: 0x0369a1,
  transparent: true,
  opacity: 0.92,
}));
export const snapSlotActiveRodMat = markSharedMaterial(new THREE.MeshBasicMaterial({
  color: 0x10b981,
  transparent: true,
  opacity: 0.95,
  depthTest: false,
}));
export const snapSlotIdleRodMat = markSharedMaterial(new THREE.MeshBasicMaterial({
  color: 0xf59e0b,
  transparent: true,
  opacity: 0.78,
  depthTest: false,
}));

export const v3EdgeCache = new Map<string, THREE.LineBasicMaterial>();

export const cadHardwareMat = markSharedMaterial(
  new THREE.MeshBasicMaterial({
    color: 0xcbd5e1,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
);
export const cadTechnicalMat = markSharedMaterial(new THREE.MeshBasicMaterial({
  color: 0xffffff,
  polygonOffset: true,
  polygonOffsetFactor: 1,
  polygonOffsetUnits: 1,
}));
export const cadSelectedMat = markSharedMaterial(new THREE.MeshBasicMaterial({
  color: 0xdbeafe,
  polygonOffset: true,
  polygonOffsetFactor: 1,
  polygonOffsetUnits: 1,
}));
export const hoverHighlightEdgeMat = markSharedMaterial(new THREE.LineBasicMaterial({
  color: 0x0284c7,
  linewidth: 2,
  opacity: 1,
  transparent: false,
}));

export const SHARED_PROP_BOX_GEO = markSharedGeometry(new THREE.BoxGeometry(1, 1, 1));
export const SHARED_PROP_HOOK_GEO = markSharedGeometry(new THREE.CylinderGeometry(2.2, 2.2, 38, 8));
export const SHARED_HANGER_WOOD_MAT = markSharedMaterial(
  new THREE.MeshStandardMaterial({ color: 0x4a3728, roughness: 0.48, metalness: 0.06 })
);
export const SHARED_CHROME_HOOK_MAT = markSharedMaterial(
  new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.22, metalness: 0.86 })
);
export const SHARED_BOX_LINEN_MAT = markSharedMaterial(
  new THREE.MeshStandardMaterial({ color: 0xd8d3c8, roughness: 0.86, metalness: 0.01 })
);
export const SHARED_BOX_TAB_MAT = markSharedMaterial(
  new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.52 })
);
export const SHARED_GARMENT_MATS = [0xe7e5e4, 0x334155, 0xc7bfb3, 0x475569, 0xf5f5f4, 0x78716c].map(
  (hex) => markSharedMaterial(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.86, metalness: 0.01 }))
);
export const SHARED_FOLD_MATS = [0xd6d3d1, 0x64748b, 0xf5f5f4].map((hex) =>
  markSharedMaterial(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.88 }))
);
export const SHARED_SHOE_DARK_MAT = markSharedMaterial(
  new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.56 })
);
export const SHARED_SHOE_TAUPE_MAT = markSharedMaterial(
  new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.56 })
);

export function getCachedEdgeMaterial(
  isSelected: boolean,
  isActiveMod: boolean,
  isLightTheme: boolean,
  isPhotoreal = true
): THREE.LineBasicMaterial {
  const key = `sel:${isSelected ? 1 : 0}_act:${isActiveMod ? 1 : 0}_light:${isLightTheme ? 1 : 0}_pr:${isPhotoreal ? 1 : 0}`;
  let m = v3EdgeCache.get(key);
  if (!m) {
    m = new THREE.LineBasicMaterial({
      color: isSelected
        ? 0x2563eb
        : !isPhotoreal
        ? 0x1e293b
        : isLightTheme
        ? 0x3a3530
        : 0x94a3b8,
      linewidth: 1,
      opacity: isSelected
        ? 0.95
        : !isPhotoreal
        ? 0.88
        : isActiveMod
        ? 0.28
        : 0.20,
      transparent: true,
      depthWrite: false,
    });
    markSharedMaterial(m);
    v3EdgeCache.set(key, m);
  }
  return m;
}


const cachedResizeSpriteTextures = new Map<string, THREE.CanvasTexture>();

export type ResizeHandleVisualState = "idle" | "hover" | "dragging";

export function getResizeHandleSpriteTexture(
  kind: "width" | "height" | "depth",
  isLight: boolean,
  visualState: ResizeHandleVisualState = "idle"
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `${kind}_${isLight ? "L" : "D"}_${visualState}_pill_v3`;
  const existing = cachedResizeSpriteTextures.get(key);
  if (existing) return existing;

  const size = 160;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const cx = size / 2;
  const cy = size / 2;

  const drawRoundedPill = (w: number, h: number, yCenter = cy) => {
    const x = cx - w / 2;
    const y = yCenter - h / 2;
    const r = Math.min(w, h) / 2;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  };

  ctx.clearRect(0, 0, size, size);

  if (visualState === "idle") {
    // 1. BOŞTA: İnce, %75 opaklıkta buzlu cam (bg-slate-900/60) + zarif 1px beyaz kenarlık + iki ince tutma çizgisi (||)
    // Local +X = drag axis, Local +Y = panel edge. Width/height use slim perpendicular capsule (w-5 h-11 -> 44x96).
    const pillW = kind === "depth" ? 62 : 44;
    const pillH = kind === "depth" ? 62 : 96;

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.32)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
    drawRoundedPill(pillW, pillH);
    ctx.fillStyle = "rgba(15, 23, 42, 0.68)";
    ctx.fill();
    ctx.restore();

    // Subtle frosted top sheen
    const sheen = ctx.createLinearGradient(cx, cy - pillH / 2, cx, cy + pillH / 2);
    sheen.addColorStop(0, "rgba(255, 255, 255, 0.16)");
    sheen.addColorStop(1, "rgba(255, 255, 255, 0.02)");
    drawRoundedPill(pillW - 2, pillH - 2);
    ctx.fillStyle = sheen;
    ctx.fill();

    // Crisp 1px-style border-white/25
    drawRoundedPill(pillW - 2, pillH - 2);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.30)";
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Two crisp thin grip lines (||) parallel to the panel edge
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - 5.5, cy - 15);
    ctx.lineTo(cx - 5.5, cy + 15);
    ctx.moveTo(cx + 5.5, cy - 15);
    ctx.lineTo(cx + 5.5, cy + 15);
    ctx.stroke();
  } else if (visualState === "hover") {
    // 2. HOVER: Yatayda genişleyen koyu antrasit kapsül (bg-slate-900/90) + net buz mavisi çerçeve (border-sky-400/90) + gömülü yön okları (‹ | ›)
    const pillW = kind === "depth" ? 86 : 124;
    const pillH = 62;

    ctx.save();
    ctx.shadowColor = "rgba(56, 189, 248, 0.42)";
    ctx.shadowBlur = 18;
    drawRoundedPill(pillW, pillH);
    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.fill();
    ctx.restore();

    drawRoundedPill(pillW - 2, pillH - 2);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.92)";
    ctx.lineWidth = 2.8;
    ctx.stroke();

    if (kind === "depth") {
      // ⤢ diagonal double arrow inside capsule
      ctx.strokeStyle = "#7DD3FC";
      ctx.lineWidth = 4.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy + 14);
      ctx.lineTo(cx + 14, cy - 14);
      ctx.moveTo(cx + 3, cy - 14);
      ctx.lineTo(cx + 14, cy - 14);
      ctx.lineTo(cx + 14, cy - 3);
      ctx.moveTo(cx - 14, cy + 3);
      ctx.lineTo(cx - 14, cy + 14);
      ctx.lineTo(cx - 3, cy + 14);
      ctx.stroke();
    } else {
      // Embedded sky-blue chevrons ‹ and › + center white grip bar |
      ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
      ctx.lineWidth = 3.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx, cy - 14);
      ctx.lineTo(cx, cy + 14);
      ctx.stroke();

      ctx.strokeStyle = "#7DD3FC";
      ctx.lineWidth = 4.0;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      // Left chevron ‹
      ctx.moveTo(cx - 18, cy - 11);
      ctx.lineTo(cx - 31, cy);
      ctx.lineTo(cx - 18, cy + 11);
      // Right chevron ›
      ctx.moveTo(cx + 18, cy - 11);
      ctx.lineTo(cx + 31, cy);
      ctx.lineTo(cx + 18, cy + 11);
      ctx.stroke();
    }
  } else {
    // Fallback dragging state (static sky-500/90 active pill)
    drawRoundedPill(134, 62);
    ctx.fillStyle = "rgba(14, 165, 233, 0.92)";
    ctx.fill();
    drawRoundedPill(132, 60);
    ctx.strokeStyle = "rgba(186, 230, 253, 0.92)";
    ctx.lineWidth = 2.8;
    ctx.stroke();
  }

  const tex = markSharedTexture(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedResizeSpriteTextures.set(key, tex);
  return tex;
}

// Continuous 60 FPS animated morph renderer (Idle <-> Hover <-> Dragging) on a reusable 320x160 canvas per handle sprite
function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpAngleShortest(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function renderMorphedResizeHandleCanvas(
  ctx: CanvasRenderingContext2D,
  kind: "width" | "height" | "depth",
  hoverT: number,
  dragT: number
): void {
  const S = 160;
  const cx = S / 2;
  const cy = S / 2;
  ctx.clearRect(0, 0, S, S);

  const drawRoundRect = (x: number, y: number, w: number, h: number, r: number) => {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.arcTo(x + w, y, x + w, y + rad, rad);
    ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
    ctx.lineTo(x + rad, y + h);
    ctx.arcTo(x, y + h, x, y + h - rad, rad);
    ctx.arcTo(x, y, x + rad, y, rad);
    ctx.closePath();
  };

  // Smooth pill geometry: Idle (slim 44x96 or 62x62) -> Hover (122x58 or 82x58) -> Dragging (compact 126x58 active pill — zero jump!)
  const idleW = kind === "depth" ? 62 : 44;
  const idleH = kind === "depth" ? 62 : 96;
  const hoverW = kind === "depth" ? 82 : 122;
  const hoverH = 58;
  const dragW = kind === "depth" ? 86 : 126;
  const dragH = 58;

  const pillW = lerpNum(lerpNum(idleW, hoverW, hoverT), dragW, dragT);
  const pillH = lerpNum(lerpNum(idleH, hoverH, hoverT), dragH, dragT);

  // Morph fill color: frosted slate-900/68 -> dark anthracite slate-900/92 -> crisp active sky-500/94
  const fillR = Math.round(lerpNum(15, 14, dragT));
  const fillG = Math.round(lerpNum(23, 165, dragT));
  const fillB = Math.round(lerpNum(42, 233, dragT));
  const fillA = lerpNum(lerpNum(0.68, 0.92, hoverT), 0.94, dragT);

  // Morph border color: white/30 -> sky-400/92 -> crisp white/95
  const brdR = Math.round(lerpNum(lerpNum(255, 56, hoverT), 240, dragT));
  const brdG = Math.round(lerpNum(lerpNum(255, 189, hoverT), 249, dragT));
  const brdB = Math.round(lerpNum(lerpNum(255, 248, hoverT), 255, dragT));
  const brdA = lerpNum(lerpNum(0.30, 0.92, hoverT), 0.95, dragT);

  // Main capsule body + soft sky-blue glow
  const px = cx - pillW / 2;
  const py = cy - pillH / 2;
  ctx.save();
  const glowA = lerpNum(lerpNum(0.0, 0.42, hoverT), 0.58, dragT);
  if (glowA > 0.02) {
    ctx.shadowColor = `rgba(56, 189, 248, ${glowA.toFixed(3)})`;
    ctx.shadowBlur = lerpNum(14, 20, dragT);
  } else {
    ctx.shadowColor = "rgba(0, 0, 0, 0.32)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
  }
  drawRoundRect(px, py, pillW, pillH, pillH / 2);
  ctx.fillStyle = `rgba(${fillR}, ${fillG}, ${fillB}, ${fillA.toFixed(3)})`;
  ctx.fill();
  ctx.restore();

  // Subtle frosted glass top highlight
  const sheen = ctx.createLinearGradient(cx, py, cx, py + pillH);
  sheen.addColorStop(0, `rgba(255, 255, 255, ${lerpNum(0.16, 0.24, dragT).toFixed(3)})`);
  sheen.addColorStop(1, "rgba(255, 255, 255, 0.02)");
  drawRoundRect(px + 1, py + 1, pillW - 2, pillH - 2, (pillH - 2) / 2);
  ctx.fillStyle = sheen;
  ctx.fill();

  // Crisp outer border
  drawRoundRect(px + 1, py + 1, pillW - 2, pillH - 2, (pillH - 2) / 2);
  ctx.strokeStyle = `rgba(${brdR}, ${brdG}, ${brdB}, ${brdA.toFixed(3)})`;
  ctx.lineWidth = lerpNum(2.4, 2.8, hoverT);
  ctx.stroke();

  // Inner icons: Idle (||) smoothly morphs into Hover (‹ | ›) and lights up crisp white on Dragging (‹ | ›)
  const chevR = Math.round(lerpNum(125, 255, dragT));
  const chevG = Math.round(lerpNum(211, 255, dragT));
  const chevB = Math.round(lerpNum(252, 255, dragT));

  if (kind === "depth") {
    const idleOnlyA = Math.max(0, 1 - hoverT * 1.4);
    if (idleOnlyA > 0.02) {
      ctx.save();
      ctx.globalAlpha = idleOnlyA;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 3.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx - 5.5, cy - 14);
      ctx.lineTo(cx - 5.5, cy + 14);
      ctx.moveTo(cx + 5.5, cy - 14);
      ctx.lineTo(cx + 5.5, cy + 14);
      ctx.stroke();
      ctx.restore();
    }
    if (hoverT > 0.05) {
      ctx.save();
      ctx.globalAlpha = hoverT;
      const s = lerpNum(0.65, 1.0, hoverT);
      ctx.strokeStyle = `rgb(${chevR}, ${chevG}, ${chevB})`;
      ctx.lineWidth = lerpNum(4.0, 4.6, dragT);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(cx - 14 * s, cy + 14 * s);
      ctx.lineTo(cx + 14 * s, cy - 14 * s);
      ctx.moveTo(cx + 3 * s, cy - 14 * s);
      ctx.lineTo(cx + 14 * s, cy - 14 * s);
      ctx.lineTo(cx + 14 * s, cy - 3 * s);
      ctx.moveTo(cx - 14 * s, cy + 3 * s);
      ctx.lineTo(cx - 14 * s, cy + 14 * s);
      ctx.lineTo(cx - 3 * s, cy + 14 * s);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // Two idle grip lines (||) smoothly converge to center (|) as hoverT: 0 -> 1
    const barOff = lerpNum(5.5, 0, hoverT);
    const barHalfH = lerpNum(15, 13, hoverT);
    ctx.strokeStyle = `rgba(255, 255, 255, ${lerpNum(0.85, 0.92, dragT).toFixed(3)})`;
    ctx.lineWidth = lerpNum(3.2, 3.6, dragT);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - barOff, cy - barHalfH);
    ctx.lineTo(cx - barOff, cy + barHalfH);
    if (barOff > 0.4) {
      ctx.moveTo(cx + barOff, cy - barHalfH);
      ctx.lineTo(cx + barOff, cy + barHalfH);
    }
    ctx.stroke();

    // Directional chevrons ‹ and › slide outward on hover and turn crisp bright white on drag
    if (hoverT > 0.04) {
      ctx.save();
      ctx.globalAlpha = hoverT;
      const chevInner = lerpNum(10, 18, hoverT) + lerpNum(0, 3, dragT);
      const chevOuter = lerpNum(19, 31, hoverT) + lerpNum(0, 4, dragT);
      ctx.strokeStyle = `rgb(${chevR}, ${chevG}, ${chevB})`;
      ctx.lineWidth = lerpNum(4.0, 4.6, dragT);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(cx - chevInner, cy - 11);
      ctx.lineTo(cx - chevOuter, cy);
      ctx.lineTo(cx - chevInner, cy + 11);
      ctx.moveTo(cx + chevInner, cy - 11);
      ctx.lineTo(cx + chevOuter, cy);
      ctx.lineTo(cx + chevInner, cy + 11);
      ctx.stroke();
      ctx.restore();
    }
  }
}

export function getDraggingResizeHandleSpriteTexture(
  kind: "width" | "height" | "depth",
  _valueMm: number,
  _deltaMm: number
): THREE.CanvasTexture | null {
  return getResizeHandleSpriteTexture(kind, false, "dragging");
}

const _rhWorldPos = new THREE.Vector3();
const _rhWorldAxisEnd = new THREE.Vector3();
const _rhNdc0 = new THREE.Vector3();
const _rhNdc1 = new THREE.Vector3();
const _rhWorldQuat = new THREE.Quaternion();
const _rhParentScale = new THREE.Vector3();
const _rhFaceNormal = new THREE.Vector3();
const _rhAxisVec = new THREE.Vector3();
const _rhToCam = new THREE.Vector3();
const _rhCamDir = new THREE.Vector3();

let _lastResizeMorphMs = 0;

export function syncResizeHandleScreenScales(
  actModGroup: THREE.Object3D | null,
  cam: THREE.Camera | null,
  viewportHeightPx: number,
  viewportWidthPx?: number
): boolean {
  if (!actModGroup || !actModGroup.visible || !cam || viewportHeightPx <= 0) return false;
  actModGroup.updateMatrixWorld(true);
  const isPersp = (cam as THREE.PerspectiveCamera).isPerspectiveCamera;
  const isOrtho = (cam as THREE.OrthographicCamera).isOrthographicCamera;
  if (!isPersp && !isOrtho) return false;

  const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
  const dtSec = _lastResizeMorphMs > 0 ? Math.min(0.05, Math.max(0.004, (nowMs - _lastResizeMorphMs) / 1000)) : 0.016;
  _lastResizeMorphMs = nowMs;

  const vpW = viewportWidthPx && viewportWidthPx > 0 ? viewportWidthPx : viewportHeightPx * 1.5;
  const perspTan = isPersp
    ? Math.tan(((cam as THREE.PerspectiveCamera).fov * Math.PI) / 360)
    : 0;
  const orthoSpan = isOrtho
    ? ((cam as THREE.OrthographicCamera).top - (cam as THREE.OrthographicCamera).bottom) /
      Math.max(0.01, (cam as THREE.OrthographicCamera).zoom)
    : 0;

  if (isOrtho) {
    cam.getWorldDirection(_rhCamDir);
  }

  const visibleAxisMap = new Map<string, boolean>();
  let draggingAxis: string | null = null;
  actModGroup.traverse((obj) => {
    if (obj instanceof THREE.Sprite && obj.userData?.isResizeSprite && obj.userData.visualState === "dragging") {
      draggingAxis = String(obj.userData.resizeAxis || "");
    }
  });

  let anyMorphing = false;

  actModGroup.traverse((obj) => {
    if (!(obj instanceof THREE.Sprite) || !obj.userData?.isResizeSprite) return;
    const axisKey = String(obj.userData.resizeAxis || "");
    if (draggingAxis && axisKey !== draggingAxis) {
      obj.visible = false;
      visibleAxisMap.set(axisKey, false);
      return;
    }

    obj.getWorldPosition(_rhWorldPos);
    const parentObj = obj.parent;
    if (parentObj) {
      parentObj.getWorldQuaternion(_rhWorldQuat);
      parentObj.getWorldScale(_rhParentScale);
    } else {
      _rhWorldQuat.identity();
      _rhParentScale.set(1, 1, 1);
    }

    // 1. Back-face culling (always keep visible while actively dragging that axis)
    const fn = obj.userData.localFaceNormal as [number, number, number] | undefined;
    let isFacingCam = true;
    if (fn && !draggingAxis) {
      _rhFaceNormal.set(fn[0], fn[1], fn[2]).applyQuaternion(_rhWorldQuat).normalize();
      if (isPersp) {
        _rhToCam.subVectors(cam.position, _rhWorldPos).normalize();
      } else {
        _rhToCam.copy(_rhCamDir).negate().normalize();
      }
      isFacingCam = _rhFaceNormal.dot(_rhToCam) > -0.10;
    }
    if (axisKey) visibleAxisMap.set(axisKey, isFacingCam);
    obj.visible = isFacingCam;
    if (!isFacingCam) return;

    // 2. True time-based 60 FPS cubic-bezier morph (260ms idle<->hover, 220ms hover<->drag) with zero Frame-1 jump!
    const vState = (obj.userData.visualState as ResizeHandleVisualState) || (obj.userData.isHovered ? "hover" : "idle");
    const targetHoverT = vState === "hover" || vState === "dragging" ? 1 : 0;
    const targetDragT = vState === "dragging" ? 1 : 0;

    let curHoverT = typeof obj.userData.animHoverT === "number" ? obj.userData.animHoverT : targetHoverT;
    let curDragT = typeof obj.userData.animDragT === "number" ? obj.userData.animDragT : targetDragT;

    if (obj.userData.hoverTarget !== targetHoverT) {
      obj.userData.hoverTarget = targetHoverT;
      obj.userData.hoverFrom = curHoverT;
      obj.userData.hoverStartMs = nowMs;
    }
    if (obj.userData.dragTarget !== targetDragT) {
      obj.userData.dragTarget = targetDragT;
      obj.userData.dragFrom = curDragT;
      obj.userData.dragStartMs = nowMs;
    }

    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
    if (curHoverT !== targetHoverT) {
      const pH = Math.min(1, Math.max(0, (nowMs - (Number(obj.userData.hoverStartMs) || nowMs)) / 260));
      curHoverT = lerpNum(Number(obj.userData.hoverFrom) || 0, targetHoverT, easeOutCubic(pH));
      if (pH >= 1) curHoverT = targetHoverT;
      else anyMorphing = true;
    }
    if (curDragT !== targetDragT) {
      const pD = Math.min(1, Math.max(0, (nowMs - (Number(obj.userData.dragStartMs) || nowMs)) / 220));
      curDragT = lerpNum(Number(obj.userData.dragFrom) || 0, targetDragT, easeOutCubic(pD));
      if (pD >= 1) curDragT = targetDragT;
      else anyMorphing = true;
    }

    obj.userData.animHoverT = curHoverT;
    obj.userData.animDragT = curDragT;

    // Ensure per-handle reusable 320x160 morph canvas texture
    if (typeof document !== "undefined") {
      let mCanvas = obj.userData.morphCanvas as HTMLCanvasElement | undefined;
      let mTex = obj.userData.morphTex as THREE.CanvasTexture | undefined;
      if (!mCanvas || !mTex) {
        mCanvas = document.createElement("canvas");
        mCanvas.width = 160;
        mCanvas.height = 160;
        mTex = new THREE.CanvasTexture(mCanvas);
        mTex.colorSpace = THREE.SRGBColorSpace;
        obj.userData.morphCanvas = mCanvas;
        obj.userData.morphTex = mTex;
      }
      if (obj.material.map !== mTex) {
        obj.material.map = mTex;
        obj.material.needsUpdate = true;
      }
      const kind = (obj.userData.resizeKind as "width" | "height" | "depth") || "width";
      const morphSig = `${kind}_${Math.round(curHoverT * 120)}_${Math.round(curDragT * 120)}`;
      if (obj.userData.lastMorphSig !== morphSig) {
        const ctx = mCanvas.getContext("2d");
        if (ctx) {
          renderMorphedResizeHandleCanvas(ctx, kind, curHoverT, curDragT);
          mTex.needsUpdate = true;
          obj.userData.lastMorphSig = morphSig;
        }
      }
    }

    // Smooth opacity interpolation (0.78 idle -> 1.0 hover/dragging)
    obj.material.opacity = lerpNum(0.78, 1.0, Math.max(curHoverT, curDragT));

    // 3. Smooth 3D-axis-aligned rotation that gracefully un-rotates to 0° upright during dragging
    let axisAngle = 0;
    const ax = obj.userData.localAxisDir as [number, number, number] | undefined;
    if (ax) {
      _rhAxisVec.set(ax[0], ax[1], ax[2]).applyQuaternion(_rhWorldQuat).normalize();
      _rhWorldAxisEnd.copy(_rhWorldPos).addScaledVector(_rhAxisVec, 120);
      _rhNdc0.copy(_rhWorldPos).project(cam);
      _rhNdc1.copy(_rhWorldAxisEnd).project(cam);
      const dxPx = (_rhNdc1.x - _rhNdc0.x) * (vpW * 0.5);
      const dyPx = (_rhNdc1.y - _rhNdc0.y) * (viewportHeightPx * 0.5);
      if (Math.hypot(dxPx, dyPx) > 1.5) {
        axisAngle = Math.atan2(dyPx, dxPx);
      }
    }
    obj.material.rotation = axisAngle;

    // 4. Rock-solid constant screen-space 1:1 size (hover === drag size so handle NEVER bounces or grows/shrinks mid-drag!)
    const basePx = Number(obj.userData.basePx) || 64;
    const hoverPx = Number(obj.userData.hoverPx) || 74;
    const targetPx = lerpNum(basePx, hoverPx, Math.max(curHoverT, curDragT));

    let worldSize = 56;
    if (isPersp) {
      const dist = Math.max(80, cam.position.distanceTo(_rhWorldPos));
      worldSize = (targetPx / viewportHeightPx) * 2 * dist * perspTan;
    } else if (isOrtho) {
      worldSize = (targetPx / viewportHeightPx) * orthoSpan;
    }
    const sxComp = Math.max(0.15, Math.abs(_rhParentScale.x));
    const syComp = Math.max(0.15, Math.abs(_rhParentScale.y));
    obj.scale.set(worldSize / sxComp, worldSize / syComp, 1);
  });

  if (visibleAxisMap.size > 0) {
    actModGroup.traverse((obj) => {
      if (obj.userData?.isResizeHitVolume) {
        const axKey = String(obj.userData.resizeAxis || "");
        if (visibleAxisMap.has(axKey)) {
          obj.visible = Boolean(visibleAxisMap.get(axKey));
        }
      } else if (obj.userData?.isResizeEdgeGuide) {
        const axKey = String(obj.userData.resizeAxis || "");
        if (visibleAxisMap.has(axKey) && !visibleAxisMap.get(axKey)) {
          obj.visible = false;
        }
      }
    });
  }

  return anyMorphing;
}
