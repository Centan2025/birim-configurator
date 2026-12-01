"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { DEFAULT_MATERIALS, calculateBayWidths, type MaterialDefinition, type ModuleInstance } from "@birim/core";
import type { V4ModuleTemplateDefinition } from "@birim/catalog";
import { generateModuleGeometry } from "../adapter/useV3Adapter";
import { createComponentMesh } from "../../components/componentMesh";
import { disposeRendererPmremEnvironment, getStudioPmremEnvironment } from "../materials/pbrMaterialSystem";
import {
  attachWebGLContextRecovery,
  disposeObject3DTree,
  disposeWebGLRendererCleanly,
  getCachedHardwarePerformanceTier,
  markSharedMaterial,
  probeWebGL2Support,
} from "../materials/webglResourceGuard";
import { V3IsometricModuleIcon } from "./V3IsometricModuleIcon";

export type CatalogPreviewStyle =
  | "studio_3d"
  | "interior_xray"
  | "cad_elevation"
  | "exploded_iso";

const THUMB_SHARED_MATS = {
  metal: markSharedMaterial(new THREE.MeshStandardMaterial({ color: 0x333840, roughness: 0.28, metalness: 0.78 })),
  doorOak: markSharedMaterial(new THREE.MeshStandardMaterial({ color: 0xc89f72, roughness: 0.56, metalness: 0.02 })),
  doorLight: markSharedMaterial(new THREE.MeshStandardMaterial({ color: 0xe6e2da, roughness: 0.64, metalness: 0.02 })),
  darkAccent: markSharedMaterial(new THREE.MeshStandardMaterial({ color: 0x454952, roughness: 0.80, metalness: 0.03 })),
  outerCarcass: markSharedMaterial(new THREE.MeshStandardMaterial({ color: 0xf6f4ef, roughness: 0.72, metalness: 0.02 })),
  innerCarcass: markSharedMaterial(new THREE.MeshStandardMaterial({ color: 0xebe8e1, roughness: 0.74, metalness: 0.02 })),
};

const thumbnailDataUrlCache = new Map<string, string>();
const pendingQueue: Array<{
  template: V4ModuleTemplateDefinition;
  mode: "closed" | "xray" | "exploded" | "exploded";
  resolve: (url: string | null) => void;
}> = [];
let isDrainingQueue = false;

let sharedRenderer: THREE.WebGLRenderer | null = null;
let sharedScene: THREE.Scene | null = null;
let sharedCamera: THREE.PerspectiveCamera | null = null;
let sharedModHolder: THREE.Group | null = null;
let sharedKeyLight: THREE.DirectionalLight | null = null;
let sharedEdgeMat: THREE.LineBasicMaterial | null = null;
let detachStudioThumbRecovery: (() => void) | null = null;
let studioThumbIdleTimer: ReturnType<typeof setTimeout> | null = null;
let webglUnavailable = false;

function resetStudioThumbStage(): void {
  if (studioThumbIdleTimer) {
    clearTimeout(studioThumbIdleTimer);
    studioThumbIdleTimer = null;
  }
  if (detachStudioThumbRecovery) {
    detachStudioThumbRecovery();
    detachStudioThumbRecovery = null;
  }
  if (sharedScene) {
    sharedScene.environment = null;
    disposeObject3DTree(sharedScene);
    sharedScene = null;
  }
  if (sharedRenderer) {
    disposeRendererPmremEnvironment(sharedRenderer);
    disposeWebGLRendererCleanly(sharedRenderer);
    sharedRenderer = null;
  }
  sharedCamera = null;
  sharedModHolder = null;
  sharedKeyLight = null;
  sharedEdgeMat = null;
}

function scheduleStudioThumbIdleRelease(): void {
  if (studioThumbIdleTimer) clearTimeout(studioThumbIdleTimer);
  studioThumbIdleTimer = setTimeout(() => {
    studioThumbIdleTimer = null;
    if (!isDrainingQueue && pendingQueue.length === 0) {
      resetStudioThumbStage();
    }
  }, 12_000);
}

const THUMB_W = 440;
const THUMB_H = 250;

function getOrInitStudioThumbStage(): boolean {
  if (webglUnavailable || typeof document === "undefined") return false;
  const hwTier = getCachedHardwarePerformanceTier();
  if (hwTier === "tier0_software" || hwTier === "tier1_low_igpu") {
    webglUnavailable = true;
    return false;
  }
  const cap = probeWebGL2Support();
  if (!cap.supported || cap.isLegacyOrLowSpecGpu) {
    webglUnavailable = true;
    return false;
  }
  if (sharedRenderer && sharedScene && sharedCamera && sharedModHolder) return true;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = THUMB_W;
    canvas.height = THUMB_H;
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: "low-power",
    });
    renderer.setSize(THUMB_W, THUMB_H, false);
    renderer.setPixelRatio(1);
    detachStudioThumbRecovery = attachWebGLContextRecovery(renderer.domElement, {
      onContextLost: () => {
        resetStudioThumbStage();
      },
    });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xe9e4db);
    scene.environment = getStudioPmremEnvironment(renderer);
    (scene as unknown as { environmentIntensity?: number }).environmentIntensity = 0.48;

    // Warm Scandinavian limestone cyclorama wall & studio floor
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xece7de,
      roughness: 0.94,
      metalness: 0.0,
    });
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(14000, 9000), wallMat);
    backWall.position.set(0, 3200, -14);
    backWall.receiveShadow = true;
    scene.add(backWall);

    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xd9d2c5,
      roughness: 0.88,
      metalness: 0.02,
    });
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(14000, 12000), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, -1, 5800);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x9b9284, 0.82);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff5e6, 1.75);
    key.position.set(-2200, 3200, 2600);
    key.castShadow = true;
    key.shadow.mapSize.width = 1024;
    key.shadow.mapSize.height = 1024;
    key.shadow.camera.left = -2600;
    key.shadow.camera.right = 2600;
    key.shadow.camera.top = 2800;
    key.shadow.camera.bottom = -400;
    key.shadow.camera.near = 200;
    key.shadow.camera.far = 9000;
    key.shadow.bias = -0.0002;
    key.shadow.normalBias = 0.35;
    key.shadow.radius = 2.8;
    scene.add(key.target);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xdceeff, 0.58);
    rim.position.set(2800, 2200, 1200);
    scene.add(rim);

    const fill = new THREE.DirectionalLight(0xfff6ea, 0.42);
    fill.position.set(600, 1400, 3400);
    scene.add(fill);

    const modHolder = new THREE.Group();
    scene.add(modHolder);

    const cam = new THREE.PerspectiveCamera(28, THUMB_W / THUMB_H, 50, 20000);

    sharedRenderer = renderer;
    sharedScene = scene;
    sharedCamera = cam;
    sharedModHolder = modHolder;
    sharedKeyLight = key;
    sharedEdgeMat = new THREE.LineBasicMaterial({
      color: 0x334155,
      transparent: true,
      opacity: 0.30,
    });
    return true;
  } catch {
    webglUnavailable = true;
    return false;
  }
}

function renderTemplateThumbnailSync(
  template: V4ModuleTemplateDefinition,
  mode: "closed" | "xray" | "exploded"
): string | null {
  const cacheKey = `${template.templateId}__${mode}`;
  const cached = thumbnailDataUrlCache.get(cacheKey);
  if (cached) return cached;
  if (!getOrInitStudioThumbStage() || !sharedRenderer || !sharedScene || !sharedCamera || !sharedModHolder || !sharedEdgeMat) {
    return null;
  }

  try {
    const inst = template.createInstance(`thumb_${template.templateId}`);
    const isWallUpper = inst.category === "kitchen_wall" || inst.moduleFamilyId === "fam_kitchen_wall";
    inst.position = { x: 0, y: isWallUpper ? 420 : 0, z: 0 };
    inst.rotation = { x: 0, y: 0, z: 0 };

    const geom = generateModuleGeometry(inst, {
      drawerOpenMm: mode === "xray" ? 160 : 0,
      explodedFactor: mode === "exploded" ? 0.44 : 0,
    });
    const matMap = new Map<string, MaterialDefinition>(
      DEFAULT_MATERIALS.map((m) => [m.id, m])
    );

    disposeObject3DTree(sharedModHolder);
    sharedModHolder.clear();

    const w = Math.max(300, inst.dimensions.width);
    const h = Math.max(300, inst.dimensions.height);
    const d = Math.max(200, inst.dimensions.depth);

    const innerGrp = new THREE.Group();
    innerGrp.position.set(-w * 0.5, inst.position.y, 0);

    for (const comp of geom.components) {
      const roleStr = comp.role as string;
      if (
        roleStr === "hinge_cup" ||
        roleStr === "drawer_slide" ||
        roleStr === "shelf_pin" ||
        roleStr === "cam_lock" ||
        roleStr === "dowel"
      ) {
        continue;
      }
      // In X-Ray Interior mode, hide ALL outer door leaves, frames, tracks, handles & hinges so interior shelves/rails/drawers are 100% visible!
      if (
        mode === "xray" &&
        (comp.role.startsWith("door") ||
          comp.id.toLowerCase().includes("door_leaf") ||
          comp.id.toLowerCase().includes("sliding_door"))
      ) {
        continue;
      }
      const matDef =
        matMap.get(comp.materialId) ||
        matMap.get(inst.carcass.doorMaterialId) ||
        DEFAULT_MATERIALS[0];
      const isMetal =
        comp.role === "door_handle" ||
        comp.role === "hanging_rail" ||
        comp.role === "gola_profile" ||
        matDef.category === "metal";
      const isDoorLike =
        comp.role === "door_left" ||
        comp.role === "door_right" ||
        comp.role === "door_sliding" ||
        comp.role === "door_lift" ||
        comp.role === "drawer_front";
      const isOuterCarcass =
        comp.role === "carcass_side_left" ||
        comp.role === "carcass_side_right" ||
        comp.role === "carcass_top" ||
        comp.role === "carcass_bottom" ||
        comp.role === "plinth";
      const pbrMat = isMetal
        ? THUMB_SHARED_MATS.metal
        : isDoorLike
        ? THUMB_SHARED_MATS.doorOak
        : isOuterCarcass
        ? THUMB_SHARED_MATS.outerCarcass
        : THUMB_SHARED_MATS.innerCarcass;
      const meshGrp = createComponentMesh(comp, pbrMat, sharedEdgeMat, {
        role: comp.role,
      });
      meshGrp.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
      innerGrp.add(meshGrp);
    }

    sharedModHolder.add(innerGrp);

    const bounds = new THREE.Box3().setFromObject(innerGrp);
    const bSize = new THREE.Vector3();
    const bCenter = new THREE.Vector3();
    bounds.getSize(bSize);
    bounds.getCenter(bCenter);

    const effW = Math.max(w, bSize.x || w);
    const effH = Math.max(h, bSize.y || h);
    const effD = Math.max(d, bSize.z || d);
    const targetX = Number.isFinite(bCenter.x) ? bCenter.x : 0;
    const targetY = Number.isFinite(bCenter.y) ? bCenter.y : inst.position.y + effH * 0.5;
    const targetZ = Number.isFinite(bCenter.z) ? bCenter.z : effD * 0.45;

    const tanHalfV = Math.tan(THREE.MathUtils.degToRad(sharedCamera.fov) / 2);
    const tanHalfH = tanHalfV * (THUMB_W / THUMB_H);
    const distV = (effH * 0.54) / (tanHalfV * 0.72);
    const distH = (effW * 0.56 + effD * 0.34) / (tanHalfH * 0.74);
    const dist = Math.max(1060, distV, distH) + effD * 0.62;

    const modeDistMult = mode === "exploded" ? 1.18 : 1.0;
    sharedCamera.position.set(
      targetX - dist * modeDistMult * (mode === "xray" ? 0.16 : mode === "exploded" ? 0.34 : 0.24),
      targetY + Math.min(280, effH * (mode === "exploded" ? 0.14 : 0.07)),
      targetZ + dist * modeDistMult * 0.97
    );
    sharedCamera.lookAt(targetX, targetY, targetZ);
    sharedCamera.updateProjectionMatrix();

    if (sharedKeyLight) {
      sharedKeyLight.target.position.set(targetX, targetY, targetZ);
      sharedKeyLight.target.updateMatrixWorld();
    }

    sharedRenderer.shadowMap.needsUpdate = true;
    sharedRenderer.render(sharedScene, sharedCamera);
    const dataUrl = sharedRenderer.domElement.toDataURL("image/webp", 0.9);
    if (dataUrl && dataUrl.length > 200) {
      thumbnailDataUrlCache.set(cacheKey, dataUrl);
      return dataUrl;
    }
    return null;
  } catch {
    return null;
  }
}

function scheduleDrainQueue() {
  if (isDrainingQueue || pendingQueue.length === 0) return;
  isDrainingQueue = true;
  const step = () => {
    const item = pendingQueue.shift();
    if (item) {
      const url = renderTemplateThumbnailSync(item.template, item.mode);
      item.resolve(url);
    }
    if (pendingQueue.length > 0) {
      window.requestAnimationFrame(step);
    } else {
      isDrainingQueue = false;
      scheduleStudioThumbIdleRelease();
    }
  };
  window.requestAnimationFrame(step);
}

function enqueueTemplateThumbnail(
  template: V4ModuleTemplateDefinition,
  mode: "closed" | "xray" | "exploded"
): Promise<string | null> {
  const cacheKey = `${template.templateId}__${mode}`;
  const cached = thumbnailDataUrlCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);
  return new Promise((resolve) => {
    pendingQueue.push({ template, mode, resolve });
    scheduleDrainQueue();
  });
}

/**
 * Mode 3: Architectural 2D CAD Front Elevation Blueprint (`cad_elevation`)
 * Renders true W×H dimensions, bay widths, dashed DIN door-swing triangles, shelves, rails & drawers.
 */
const CadBlueprintCardSvg: React.FC<{ mod: ModuleInstance }> = React.memo(({ mod }) => {
  const W = Math.max(300, mod.dimensions.width);
  const H = Math.max(300, mod.dimensions.height);
  const plinth = mod.carcass.plinthHeight ?? 80;
  const T = mod.carcass.panelThickness || 18;
  const innerH = Math.max(100, H - plinth - 2 * T);

  const padX = 34;
  const padTop = 24;
  const padBot = 24;
  const vbW = 240;
  const vbH = 152;
  const scale = Math.min((vbW - padX * 2) / W, (vbH - padTop - padBot) / H);
  const dw = W * scale;
  const dh = H * scale;
  const x0 = (vbW - dw) / 2;
  const y0 = (vbH - dh) / 2 + 3;
  const plPx = plinth * scale;
  const bodyH = dh - plPx;
  const bayWidths = calculateBayWidths(mod);
  const sumBw = Math.max(1, bayWidths.reduce((a, b) => a + b, 0));

  return (
    <svg viewBox={`0 0 ${vbW} ${vbH}`} className="w-full h-full">
      <defs>
        <pattern id="cad_grid_sm" width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M 12 0 L 0 0 0 12" fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth="0.6" />
        </pattern>
      </defs>
      <rect width={vbW} height={vbH} fill="#0F172A" />
      <rect width={vbW} height={vbH} fill="url(#cad_grid_sm)" />

      {/* Top overall Width dimension line */}
      <line x1={x0} y1={y0 - 9} x2={x0 + dw} y2={y0 - 9} stroke="#38BDF8" strokeWidth="1" />
      <line x1={x0} y1={y0 - 13} x2={x0} y2={y0 - 4} stroke="#38BDF8" strokeWidth="1" />
      <line x1={x0 + dw} y1={y0 - 13} x2={x0 + dw} y2={y0 - 4} stroke="#38BDF8" strokeWidth="1" />
      <text x={x0 + dw / 2} y={y0 - 12} textAnchor="middle" fontSize="8.2" fontWeight="700" fontFamily="monospace" fill="#BAE6FD">
        {Math.round(W)} mm
      </text>

      {/* Left overall Height dimension line */}
      <line x1={x0 - 9} y1={y0} x2={x0 - 9} y2={y0 + dh} stroke="#38BDF8" strokeWidth="1" />
      <line x1={x0 - 13} y1={y0} x2={x0 - 4} y2={y0} stroke="#38BDF8" strokeWidth="1" />
      <line x1={x0 - 13} y1={y0 + dh} x2={x0 - 4} y2={y0 + dh} stroke="#38BDF8" strokeWidth="1" />
      <text
        x={x0 - 13}
        y={y0 + dh / 2}
        textAnchor="middle"
        fontSize="8"
        fontWeight="700"
        fontFamily="monospace"
        fill="#BAE6FD"
        transform={`rotate(-90 ${x0 - 13} ${y0 + dh / 2})`}
      >
        {Math.round(H)}
      </text>

      {/* Carcass outer frame */}
      <rect x={x0} y={y0} width={dw} height={bodyH} fill="rgba(30,41,59,0.75)" stroke="#E2E8F0" strokeWidth="1.3" />
      {plPx > 1 && (
        <rect x={x0 + 2} y={y0 + bodyH} width={Math.max(4, dw - 4)} height={plPx} fill="rgba(51,65,85,0.8)" stroke="#94A3B8" strokeWidth="1" />
      )}

      {/* Per-bay CAD interior + dashed DIN door-swing symbols */}
      {(() => {
        let curX = x0;
        return mod.bays.map((b, bi) => {
          const bw = (bayWidths[bi] / sumBw) * dw;
          const bx = curX;
          curX += bw;
          const extDrws = (b.drawers || []).filter((d) => !d.isInternal);
          const maxDrwTop = extDrws.reduce((m, d) => Math.max(m, d.elevationY + d.height), 0);
          const doorTopPx = y0;
          const doorBotPx = y0 + bodyH - (maxDrwTop / innerH) * bodyH;
          const dType = b.door?.type || "open";
          const isOpen = mod.isOpenFront || dType === "open" || b.door?.doorSystemId === "open";

          return (
            <g key={bi}>
              {bi < mod.bays.length - 1 && (
                <line x1={bx + bw} y1={y0} x2={bx + bw} y2={y0 + bodyH} stroke="#CBD5E1" strokeWidth="1.1" />
              )}
              {/* Shelves (dashed when behind door, solid when open) */}
              {(b.shelves || []).map((s, si) => {
                const sy = y0 + bodyH - (s.elevationY / innerH) * bodyH;
                return (
                  <line
                    key={si}
                    x1={bx + 1.5}
                    y1={sy}
                    x2={bx + bw - 1.5}
                    y2={sy}
                    stroke="#FBBF24"
                    strokeWidth="1.05"
                    strokeDasharray={isOpen ? undefined : "3 2"}
                  />
                );
              })}
              {/* Hanging rails */}
              {(b.hangingRails || []).map((r, ri) => {
                const ry = y0 + bodyH - (r.elevationY / innerH) * bodyH;
                return (
                  <line key={ri} x1={bx + 2.5} y1={ry} x2={bx + bw - 2.5} y2={ry} stroke="#38BDF8" strokeWidth="1.4" />
                );
              })}
              {/* External drawers */}
              {extDrws.map((d, di) => {
                const dy1 = y0 + bodyH - ((d.elevationY + d.height) / innerH) * bodyH;
                const dhPx = Math.max(3, (d.height / innerH) * bodyH);
                return (
                  <g key={di}>
                    <rect x={bx + 1} y={dy1} width={Math.max(4, bw - 2)} height={dhPx} fill="rgba(56,189,248,0.08)" stroke="#E2E8F0" strokeWidth="1" />
                    <line x1={bx + bw * 0.36} y1={dy1 + dhPx / 2} x2={bx + bw * 0.64} y2={dy1 + dhPx / 2} stroke="#94A3B8" strokeWidth="1.3" />
                  </g>
                );
              })}
              {/* DIN door swing lines */}
              {!isOpen && doorBotPx - doorTopPx > 8 && (
                dType === "double" || b.door?.doorSystemId === "hinged_double" ? (
                  <g stroke="rgba(148,163,184,0.62)" strokeWidth="0.85" strokeDasharray="2.5 2">
                    <line x1={bx + bw / 2} y1={doorTopPx} x2={bx + bw / 2} y2={doorBotPx} stroke="#CBD5E1" strokeDasharray="none" strokeWidth="0.9" />
                    <polyline points={`${bx + 1},${doorTopPx} ${bx + bw / 2},${(doorTopPx + doorBotPx) / 2} ${bx + 1},${doorBotPx}`} fill="none" />
                    <polyline points={`${bx + bw - 1},${doorTopPx} ${bx + bw / 2},${(doorTopPx + doorBotPx) / 2} ${bx + bw - 1},${doorBotPx}`} fill="none" />
                  </g>
                ) : dType.includes("sliding") || b.door?.doorSystemId?.startsWith("sliding") ? (
                  <text x={bx + bw / 2} y={(doorTopPx + doorBotPx) / 2 + 3} textAnchor="middle" fontSize="10" fill="#38BDF8" fontWeight="700">
                    ⇄
                  </text>
                ) : (
                  <polyline
                    points={
                      dType === "single_right"
                        ? `${bx + bw - 1},${doorTopPx} ${bx + 1},${(doorTopPx + doorBotPx) / 2} ${bx + bw - 1},${doorBotPx}`
                        : `${bx + 1},${doorTopPx} ${bx + bw - 1},${(doorTopPx + doorBotPx) / 2} ${bx + 1},${doorBotPx}`
                    }
                    fill="none"
                    stroke="rgba(148,163,184,0.65)"
                    strokeWidth="0.85"
                    strokeDasharray="2.5 2"
                  />
                )
              )}
            </g>
          );
        });
      })()}
    </svg>
  );
});
CadBlueprintCardSvg.displayName = "CadBlueprintCardSvg";

/**
 * Mode 4: Exploded Isometric Kit Preview (`exploded_iso`)
 * Shows separated top board, left/right side panels, shelves, drawers & detached front doors with dashed assembly vectors!
 */
const ExplodedKitCardSvg: React.FC<{ mod: ModuleInstance }> = React.memo(({ mod }) => {
  const bayCnt = Math.max(1, mod.bays.length);
  const shelfCnt = mod.bays.reduce((s, b) => s + (b.shelves?.length || 0), 0);
  const drwCnt = mod.bays.reduce((s, b) => s + (b.drawers?.length || 0), 0);
  const hasDoor = !mod.isOpenFront && mod.bays.some((b) => b.door && b.door.type !== "open");
  const totalParts = 4 + (bayCnt - 1) + shelfCnt + drwCnt * 4 + (hasDoor ? bayCnt : 0);

  return (
    <svg viewBox="0 0 240 152" className="w-full h-full">
      <rect width="240" height="152" fill="#F6F3EC" />
      {/* Explode vector dashed guides */}
      <g stroke="#C8A878" strokeWidth="1" strokeDasharray="3 2.5" opacity="0.85">
        <line x1="78" y1="30" x2="78" y2="50" />
        <line x1="146" y1="24" x2="146" y2="44" />
        <line x1="48" y1="78" x2="68" y2="78" />
        <line x1="158" y1="74" x2="178" y2="74" />
        {hasDoor && <line x1="128" y1="92" x2="156" y2="108" />}
      </g>

      {/* Back panel (rear-left) */}
      <polygon points="74,40 142,32 142,104 74,112" fill="#E7E2D8" stroke="#78716C" strokeWidth="1.1" />

      {/* Exploded Left Side Upright */}
      <polygon points="40,50 52,43 52,117 40,124" fill="#FAF8F4" stroke="#44403C" strokeWidth="1.2" />

      {/* Exploded Top Panel (floating above) */}
      <polygon points="68,26 82,18 154,18 140,26" fill="#FFFFFF" stroke="#44403C" strokeWidth="1.25" />

      {/* Core Interior Shelves & Rails */}
      {Array.from({ length: Math.min(3, Math.max(1, shelfCnt)) }).map((_, idx) => {
        const sy = 56 + idx * 18;
        return (
          <polygon
            key={idx}
            points={`72,${sy} 84,${sy - 6} 144,${sy - 6} 132,${sy}`}
            fill="#EFE9DC"
            stroke="#57534E"
            strokeWidth="1.05"
          />
        );
      })}

      {/* Exploded Bottom + Plinth */}
      <polygon points="68,122 82,114 154,114 140,122" fill="#F5F2EB" stroke="#44403C" strokeWidth="1.2" />

      {/* Exploded Right Side Upright */}
      <polygon points="172,44 184,37 184,111 172,118" fill="#EDE8DF" stroke="#44403C" strokeWidth="1.2" />

      {/* Detached Oak Drawers / Doors floating forward-right */}
      {drwCnt > 0 && (
        <polygon points="94,104 150,98 150,114 94,120" fill="#D4AA7D" stroke="#57534E" strokeWidth="1.2" />
      )}
      {hasDoor && (
        <polygon
          points="142,58 196,52 196,126 142,132"
          fill="rgba(204,160,112,0.88)"
          stroke="#44403C"
          strokeWidth="1.3"
        />
      )}

      {/* Part-count badge */}
      <rect x="8" y="126" width="76" height="18" rx="9" fill="#1C1917" />
      <text x="46" y="138" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#F5E6CC">
        {totalParts} Parça Kit
      </text>
    </svg>
  );
});
ExplodedKitCardSvg.displayName = "ExplodedKitCardSvg";

export interface V3StudioModuleThumbnailProps {
  template: V4ModuleTemplateDefinition;
  isWallUpper?: boolean;
  previewStyle?: CatalogPreviewStyle;
  className?: string;
}



/**
 * Luxury Architectural Half-Solid / Half-X-Ray Cutaway Card SVG
 * - Left portion: warm brushed oak & cream lacquer solid 3D render
 * - Right portion: luminous architectural wireframe / glass X-Ray revealing real shelves, rails & drawers
 * - Glowing amber dashed motion arc (hinged swing / sliding track / lift-up / drawer pull)
 * Works instantaneously on 100% of GPUs from each module's true parametric geometry.
 */
const ArchitecturalCutawayCardSvg: React.FC<{
  mod: ModuleInstance;
  fullXray?: boolean;
}> = React.memo(({ mod, fullXray = false }) => {
  const uid = useMemo(
    () => `cut_${(mod.templateId || mod.id || "m").replace(/[^a-zA-Z0-9]/g, "")}_${fullXray ? "x" : "s"}`,
    [mod.templateId, mod.id, fullXray]
  );

  const rendered = useMemo(() => {
    const geom = generateModuleGeometry(mod, {
      explodedFactor: 0,
      drawerOpenMm: fullXray ? 110 : 0,
    });

    const W = Math.max(300, mod.dimensions.width);
    const H = Math.max(300, mod.dimensions.height);
    const D = Math.max(220, mod.dimensions.depth);

    const firstDoorSys = String(mod.bays[0]?.door?.doorSystemId || "").toLowerCase();
    const tplLower = String(mod.templateId || mod.name || "").toLowerCase();
    const isSliding = firstDoorSys.startsWith("sliding") || tplLower.includes("sliding") || tplLower.includes("sürgü");
    const isLift = firstDoorSys.startsWith("lift_") || tplLower.includes("lift") || tplLower.includes("kalkar");
    const isOpen =
      Boolean(mod.isOpenFront) ||
      mod.bays.every((b) => b.door.type === "open" || b.door.doorSystemId === "open");
    const isDrawerOnly =
      !isSliding &&
      !isLift &&
      !isOpen &&
      geom.components.some((c) => c.role === "drawer_front") &&
      !geom.components.some(
        (c) => c.role === "door_left" || c.role === "door_right" || c.role === "door_sliding" || c.role === "door_lift"
      );

    // Split line X: keep the left bay (or ~46% of width for 1-bay / 2-bay) SOLID warm wood,
    // and transition the right side into crisp architectural glass/X-Ray wireframe!
    const bayWidths = calculateBayWidths(mod);
    const T = mod.carcass.panelThickness || 18;
    const splitX = fullXray
      ? -1000
      : bayWidths.length >= 3
      ? T + bayWidths[0] + T * 0.5
      : bayWidths.length === 2
      ? T + bayWidths[0] * 0.96
      : W * 0.52;

    const ALLOWED_ROLES = new Set([
      "carcass_side_left",
      "carcass_side_right",
      "carcass_top",
      "carcass_bottom",
      "carcass_back",
      "carcass_divider",
      "plinth",
      "countertop",
      "shelf",
      "fixed_shelf",
      "hanging_rail",
      "drawer_front",
      "drawer_bottom",
      "drawer_side_left",
      "drawer_side_right",
      "drawer_back",
      "door_left",
      "door_right",
      "door_sliding",
      "door_lift",
      "door_handle",
      "gola_profile",
    ]);

    // 3/4 architectural isometric projection matching luxury dark-slate showcase
    const proj = (x: number, y: number, z: number): [number, number] => [
      x * 0.84 + z * 0.50,
      -y * 0.92 + (z * 0.34 - x * 0.24),
    ];

    const visibleComps = geom.components.filter((c) => {
      const r = String(c.role || "");
      if (!ALLOWED_ROLES.has(r)) return false;
      if (fullXray && (r.startsWith("door") || c.id.toLowerCase().includes("door_leaf"))) return false;
      return c.dimensions.width > 2 && c.dimensions.height > 2 && c.dimensions.depth > 2;
    });

    const roleOrder = (r: string, id: string): number => {
      if (r === "carcass_back") return 0;
      if (r === "plinth" || r === "carcass_bottom") return 1;
      if (r === "shelf" || r === "fixed_shelf" || r === "carcass_divider" || r === "hanging_rail") return 2;
      if (r.startsWith("drawer_")) return 3;
      if (r === "carcass_side_right") return 4;
      if (r === "carcass_side_left" || r === "carcass_top") return 5;
      if (r.startsWith("door")) return 6;
      if (r === "countertop") return id.includes("backsplash") ? 8 : 7;
      return 2;
    };

    const sorted = [...visibleComps].sort((a, b) => {
      const oa = roleOrder(String(a.role), a.id);
      const ob = roleOrder(String(b.role), b.id);
      if (oa !== ob) return oa - ob;
      const acx = a.position.x + a.dimensions.width * 0.5;
      const acy = a.position.y + a.dimensions.height * 0.5;
      const acz = a.position.z + a.dimensions.depth * 0.5;
      const bcx = b.position.x + b.dimensions.width * 0.5;
      const bcy = b.position.y + b.dimensions.height * 0.5;
      const bcz = b.position.z + b.dimensions.depth * 0.5;
      const da = acz * 1.1 + acx * 0.65 + acy * 0.15;
      const db = bcz * 1.1 + bcx * 0.65 + bcy * 0.15;
      return da - db;
    });

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const track = (pt: [number, number]) => {
      if (pt[0] < minX) minX = pt[0];
      if (pt[0] > maxX) maxX = pt[0];
      if (pt[1] < minY) minY = pt[1];
      if (pt[1] > maxY) maxY = pt[1];
    };

    const fmt = (pts: Array<[number, number]>) =>
      pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");

    // Track full outer bounding box so framing is always rock-solid
    [
      proj(0, 0, 0),
      proj(W, 0, 0),
      proj(W, H, 0),
      proj(0, H, 0),
      proj(0, 0, D),
      proj(W, 0, D),
      proj(W, H, D),
      proj(0, H, D),
    ].forEach(track);

    const boxes: Array<{
      id: string;
      topFace: string;
      leftFace: string;
      frontFace: string;
      mode: "solid_door" | "solid_carcass" | "ghost" | "interior_warm" | "metal";
    }> = [];

    for (const c of sorted) {
      const r = String(c.role || "");
      let x0 = c.position.x;
      let x1 = c.position.x + c.dimensions.width;
      const y0 = c.position.y;
      const y1 = c.position.y + c.dimensions.height;
      const z0 = c.position.z;
      const z1 = c.position.z + c.dimensions.depth;
      const midX = (x0 + x1) * 0.5;

      const isDoor = r.startsWith("door") && r !== "door_handle";
      const isGhostRightDoor = !fullXray && isDoor && midX > splitX + 12;

      // For outer horizontal panels (top, bottom, plinth) spanning across splitX,
      // split them into solid left half + ghost right half for the exact cutaway look!
      const shouldSplitHoriz =
        !fullXray &&
        (r === "carcass_top" || r === "carcass_bottom" || r === "plinth") &&
        x0 < splitX - 10 &&
        x1 > splitX + 10;

      const segments: Array<{ sx0: number; sx1: number; isGhostSeg: boolean }> = shouldSplitHoriz
        ? [
            { sx0: x0, sx1: splitX, isGhostSeg: false },
            { sx0: splitX, sx1: x1, isGhostSeg: true },
          ]
        : [
            {
              sx0: x0,
              sx1: x1,
              isGhostSeg:
                fullXray
                  ? r === "carcass_side_left" ||
                    r === "carcass_side_right" ||
                    r === "carcass_top" ||
                    r === "carcass_bottom" ||
                    r === "carcass_back" ||
                    r === "plinth"
                  : isGhostRightDoor ||
                    r === "carcass_side_right" ||
                    r === "carcass_back" ||
                    (r === "carcass_divider" && midX > splitX),
            },
          ];

      for (let sIdx = 0; sIdx < segments.length; sIdx++) {
        const seg = segments[sIdx];
        // Slight outward swing angle feel for single-door solid leaf
        const p000 = proj(seg.sx0, y0, z0);
        const p100 = proj(seg.sx1, y0, z0);
        const p110 = proj(seg.sx1, y1, z0);
        const p010 = proj(seg.sx0, y1, z0);
        const p001 = proj(seg.sx0, y0, z1);
        const p101 = proj(seg.sx1, y0, z1);
        const p111 = proj(seg.sx1, y1, z1);
        const p011 = proj(seg.sx0, y1, z1);

        [p000, p100, p110, p010, p001, p101, p111, p011].forEach(track);

        let mode: "solid_door" | "solid_carcass" | "ghost" | "interior_warm" | "metal" = "solid_carcass";
        if (r === "hanging_rail" || r === "door_handle" || r === "gola_profile") {
          mode = "metal";
        } else if (seg.isGhostSeg) {
          mode = "ghost";
        } else if (isDoor || r === "drawer_front") {
          mode = "solid_door";
        } else if (r === "shelf" || r === "fixed_shelf" || r.startsWith("drawer_")) {
          mode = "interior_warm";
        } else {
          mode = "solid_carcass";
        }

        boxes.push({
          id: `${c.id}_${sIdx}`,
          topFace: fmt([p010, p110, p111, p011]),
          leftFace: fmt([p000, p010, p011, p001]),
          frontFace: fmt([p001, p101, p111, p011]),
          mode,
        });
      }
    }

    // Outer ghost wireframe cage for the right cutaway half (gives crisp architectural blueprint edges)
    const cageX0 = fullXray ? 0 : Math.min(W * 0.92, Math.max(0, splitX));
    const c000 = proj(cageX0, 0, 0);
    const c100 = proj(W, 0, 0);
    const c110 = proj(W, H, 0);
    const c010 = proj(cageX0, H, 0);
    const c001 = proj(cageX0, 0, D);
    const c101 = proj(W, 0, D);
    const c111 = proj(W, H, D);
    const c011 = proj(cageX0, H, D);

    const cageEdges: Array<[[number, number], [number, number]]> = [
      [c000, c100], [c100, c110], [c110, c010], [c010, c000],
      [c001, c101], [c101, c111], [c111, c011], [c011, c001],
      [c000, c001], [c100, c101], [c110, c111], [c010, c011],
    ];

    // Floor contact shadow polygon (tracked in viewBox so plinth & shadow never clip)
    const shCorners: Array<[number, number]> = [
      proj(-W * 0.06, -4, -D * 0.04),
      proj(W * 1.08, -4, -D * 0.04),
      proj(W * 1.08, -4, D * 1.14),
      proj(-W * 0.06, -4, D * 1.14),
    ];
    shCorners.forEach(track);
    const shadowPts = fmt(shCorners);

    // Glowing amber motion arrow (hinged arc / sliding straight / lift arc / drawer pull)
    let arrowPath = "";
    if (!fullXray && !isOpen) {
      if (isSliding) {
        const pStart = proj(W * 0.24, H * 0.50, D + 45);
        const pEnd = proj(W * 0.84, H * 0.50, D + 45);
        track(pStart);
        track(pEnd);
        arrowPath = `M ${pStart[0].toFixed(1)} ${pStart[1].toFixed(1)} L ${pEnd[0].toFixed(1)} ${pEnd[1].toFixed(1)}`;
      } else if (isLift) {
        const pStart = proj(W * 0.52, H * 0.26, D + 40);
        const pCtrl = proj(W * 0.54, H * 0.62, D + 260);
        const pEnd = proj(W * 0.52, H * 0.88, D + 110);
        const pMid: [number, number] = [
          0.25 * pStart[0] + 0.5 * pCtrl[0] + 0.25 * pEnd[0],
          0.25 * pStart[1] + 0.5 * pCtrl[1] + 0.25 * pEnd[1],
        ];
        [pStart, pMid, pEnd].forEach(track);
        arrowPath = `M ${pStart[0].toFixed(1)} ${pStart[1].toFixed(1)} Q ${pCtrl[0].toFixed(1)} ${pCtrl[1].toFixed(1)} ${pEnd[0].toFixed(1)} ${pEnd[1].toFixed(1)}`;
      } else if (isDrawerOnly) {
        const pStart = proj(W * 0.52, H * 0.50, D + 15);
        const pEnd = proj(W * 0.52, H * 0.50, D + Math.min(340, D * 0.65));
        track(pStart);
        track(pEnd);
        arrowPath = `M ${pStart[0].toFixed(1)} ${pStart[1].toFixed(1)} L ${pEnd[0].toFixed(1)} ${pEnd[1].toFixed(1)}`;
      } else {
        // Signature curved hinged swing arc from right cutaway toward solid left door
        const pStart = proj(Math.min(W * 0.88, splitX + W * 0.30), H * 0.60, D + 45);
        const pCtrl = proj(Math.min(W * 0.96, splitX + W * 0.28), H * 0.34, D + Math.min(440, Math.max(240, W * 0.52)));
        const pEnd = proj(Math.max(W * 0.18, splitX * 0.48), H * 0.36, D + Math.min(320, Math.max(180, W * 0.38)));
        const pMid: [number, number] = [
          0.25 * pStart[0] + 0.5 * pCtrl[0] + 0.25 * pEnd[0],
          0.25 * pStart[1] + 0.5 * pCtrl[1] + 0.25 * pEnd[1],
        ];
        [pStart, pMid, pEnd].forEach(track);
        arrowPath = `M ${pStart[0].toFixed(1)} ${pStart[1].toFixed(1)} Q ${pCtrl[0].toFixed(1)} ${pCtrl[1].toFixed(1)} ${pEnd[0].toFixed(1)} ${pEnd[1].toFixed(1)}`;
      }
    }

    const spanX = Math.max(180, maxX - minX);
    const spanY = Math.max(180, maxY - minY);
    const padX = spanX * 0.075;
    const padY = spanY * 0.075;
    const strokeW = Math.max(2.0, Math.min(6.2, Math.max(spanX, spanY) * 0.0036));

    return {
      viewBox: `${(minX - padX).toFixed(1)} ${(minY - padY).toFixed(1)} ${(spanX + padX * 2).toFixed(1)} ${(spanY + padY * 2).toFixed(1)}`,
      boxes,
      cageEdges,
      shadowPts,
      arrowPath,
      strokeW,
    };
  }, [mod, fullXray]);

  return (
    <svg
      viewBox={rendered.viewBox}
      preserveAspectRatio="xMidYMid meet"
      className="w-full h-full max-w-full max-h-full transition-transform duration-300 ease-out lg:group-hover:scale-[1.03]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}_oak_front`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E4C6A0" />
          <stop offset="55%" stopColor="#CFA67A" />
          <stop offset="100%" stopColor="#B68A5C" />
        </linearGradient>
        <linearGradient id={`${uid}_oak_top`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F5ECE0" />
          <stop offset="100%" stopColor="#E4D4BE" />
        </linearGradient>
        <linearGradient id={`${uid}_oak_side`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#C9B9A6" />
          <stop offset="100%" stopColor="#8F8275" />
        </linearGradient>
        <linearGradient id={`${uid}_carcass_front`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#EAE2D6" />
          <stop offset="100%" stopColor="#C7BCAE" />
        </linearGradient>
        <linearGradient id={`${uid}_amber`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0284C7" stopOpacity="0.45" />
          <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.96" />
          <stop offset="100%" stopColor="#E0F2FE" stopOpacity="1" />
        </linearGradient>
        <filter id={`${uid}_glow`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation={rendered.strokeW * 1.4} result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <marker
          id={`${uid}_arrow`}
          viewBox="0 0 10 10"
          refX="7"
          refY="5"
          markerWidth="5.5"
          markerHeight="5.5"
          orient="auto-start-reverse"
        >
          <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="#BAE6FD" />
        </marker>
      </defs>

      {/* Soft dark floor contact shadow */}
      <polygon points={rendered.shadowPts} fill="rgba(0,0,0,0.42)" />

      {/* 3D isometric components */}
      {rendered.boxes.map((b) => {
        if (b.mode === "ghost") {
          return (
            <g key={b.id} stroke="rgba(226,232,240,0.34)" strokeWidth={(rendered.strokeW * 0.72).toFixed(1)} strokeLinejoin="round">
              <polygon points={b.topFace} fill="rgba(226,232,240,0.06)" />
              <polygon points={b.leftFace} fill="rgba(148,163,184,0.04)" />
              <polygon points={b.frontFace} fill="rgba(226,232,240,0.05)" />
            </g>
          );
        }
        if (b.mode === "interior_warm") {
          return (
            <g key={b.id} stroke="rgba(241,230,212,0.50)" strokeWidth={(rendered.strokeW * 0.75).toFixed(1)} strokeLinejoin="round">
              <polygon points={b.topFace} fill="rgba(218,186,148,0.48)" />
              <polygon points={b.leftFace} fill="rgba(168,132,94,0.38)" />
              <polygon points={b.frontFace} fill="rgba(196,158,118,0.52)" />
            </g>
          );
        }
        if (b.mode === "metal") {
          return (
            <g key={b.id} stroke="rgba(248,250,252,0.65)" strokeWidth={(rendered.strokeW * 0.7).toFixed(1)} strokeLinejoin="round">
              <polygon points={b.topFace} fill="#CBD5E1" />
              <polygon points={b.leftFace} fill="#64748B" />
              <polygon points={b.frontFace} fill="#94A3B8" />
            </g>
          );
        }
        if (b.mode === "solid_door") {
          return (
            <g key={b.id} stroke="rgba(120,82,45,0.68)" strokeWidth={(rendered.strokeW * 0.85).toFixed(1)} strokeLinejoin="round">
              <polygon points={b.topFace} fill={`url(#${uid}_oak_top)`} />
              <polygon points={b.leftFace} fill={`url(#${uid}_oak_side)`} />
              <polygon points={b.frontFace} fill={`url(#${uid}_oak_front)`} />
            </g>
          );
        }
        return (
          <g key={b.id} stroke="rgba(100,92,84,0.55)" strokeWidth={(rendered.strokeW * 0.8).toFixed(1)} strokeLinejoin="round">
            <polygon points={b.topFace} fill={`url(#${uid}_oak_top)`} />
            <polygon points={b.leftFace} fill={`url(#${uid}_oak_side)`} />
            <polygon points={b.frontFace} fill={`url(#${uid}_carcass_front)`} />
          </g>
        );
      })}

      {/* Crisp luminous architectural wireframe cage on cutaway zone */}
      <g stroke="rgba(226,232,240,0.48)" strokeWidth={(rendered.strokeW * 0.85).toFixed(1)} strokeLinecap="round">
        {rendered.cageEdges.map(([a, b], idx) => (
          <line key={idx} x1={a[0].toFixed(1)} y1={a[1].toFixed(1)} x2={b[0].toFixed(1)} y2={b[1].toFixed(1)} />
        ))}
      </g>

      {/* Glowing amber motion arc / slide arrow */}
      {rendered.arrowPath && (
        <path
          d={rendered.arrowPath}
          fill="none"
          stroke={`url(#${uid}_amber)`}
          strokeWidth={(rendered.strokeW * 2.55).toFixed(1)}
          strokeDasharray={`${(rendered.strokeW * 2.2).toFixed(1)} ${(rendered.strokeW * 1.6).toFixed(1)}`}
          strokeLinecap="round"
          markerEnd={`url(#${uid}_arrow)`}
          filter={`url(#${uid}_glow)`}
        />
      )}
    </svg>
  );
});
ArchitecturalCutawayCardSvg.displayName = "ArchitecturalCutawayCardSvg";

const RealExplodedIsoCardSvg: React.FC<{ mod: ModuleInstance; className?: string }> = React.memo(({ mod, className = "h-[176px]" }) => {
  const rendered = useMemo(() => {
    const geom = generateModuleGeometry(mod, {
      explodedFactor: 0.78,
      drawerOpenMm: 140,
    });
    const assembled = generateModuleGeometry(mod, {
      explodedFactor: 0,
      drawerOpenMm: 0,
    });
    const assembledMap = new Map(assembled.components.map((c) => [c.id, c]));

    const ALLOWED_ROLES = new Set([
      "carcass_side_left",
      "carcass_side_right",
      "carcass_top",
      "carcass_bottom",
      "carcass_back",
      "carcass_divider",
      "plinth",
      "countertop",
      "shelf",
      "fixed_shelf",
      "hanging_rail",
      "drawer_front",
      "drawer_bottom",
      "drawer_side_left",
      "drawer_side_right",
      "drawer_back",
      "door_left",
      "door_right",
      "door_sliding",
      "door_lift",
      "door_handle",
      "gola_profile",
    ]);

    const visibleComps = geom.components.filter((c) => {
      const r = String(c.role || "");
      if (!ALLOWED_ROLES.has(r)) return false;
      const { width, height, depth } = c.dimensions;
      return width > 2 && height > 2 && depth > 2;
    });

    const partCount = visibleComps.length;

    // 3/4 architectural isometric projection (front-right-above)
    const proj = (x: number, y: number, z: number): [number, number] => [
      x * 0.86 - z * 0.50,
      -y * 0.94 + (x * 0.28 + z * 0.44),
    ];

    const roleLayer = (role: string): number => {
      if (role === "carcass_back") return 0;
      if (role === "plinth" || role === "carcass_bottom") return 1;
      if (role === "carcass_side_left") return 2;
      if (role === "carcass_side_right") return 4;
      if (role === "carcass_top") return 5;
      if (role === "drawer_front") return 6;
      if (role.startsWith("door")) return 7;
      return 3; // shelves, dividers, rails, drawer boxes
    };

    const sorted = [...visibleComps].sort((a, b) => {
      const la = roleLayer(String(a.role));
      const lb = roleLayer(String(b.role));
      if (la !== lb) return la - lb;
      const da = (a.position.z + a.dimensions.depth * 0.5) * 1.35 + (a.position.x + a.dimensions.width * 0.5) * 0.65 + (a.position.y + a.dimensions.height * 0.5) * 0.18;
      const db = (b.position.z + b.dimensions.depth * 0.5) * 1.35 + (b.position.x + b.dimensions.width * 0.5) * 0.65 + (b.position.y + b.dimensions.height * 0.5) * 0.18;
      return da - db;
    });

    const roleColors = (role: string) => {
      if (role === "door_handle" || role === "hanging_rail" || role === "gola_profile") {
        return { top: "#475569", front: "#334155", right: "#1E293B", stroke: "#0F172A" };
      }
      if (role.startsWith("door") || role === "drawer_front") {
        return { top: "#DDB98E", front: "#C69765", right: "#A57749", stroke: "#6B4A28" };
      }
      if (role === "carcass_back" || role === "plinth") {
        return { top: "#EFECE4", front: "#E1DCD0", right: "#C8C1B2", stroke: "#64748B" };
      }
      if (role === "shelf" || role === "fixed_shelf" || role === "carcass_divider") {
        return { top: "#FAF8F3", front: "#F0ECE3", right: "#D7D1C4", stroke: "#64748B" };
      }
      return { top: "#FFFFFF", front: "#F6F3EC", right: "#DDD7CA", stroke: "#475569" };
    };

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    const track = (pt: [number, number]) => {
      if (pt[0] < minX) minX = pt[0];
      if (pt[0] > maxX) maxX = pt[0];
      if (pt[1] < minY) minY = pt[1];
      if (pt[1] > maxY) maxY = pt[1];
    };

    const boxes = sorted.map((c) => {
      const x0 = c.position.x;
      const x1 = c.position.x + c.dimensions.width;
      const y0 = c.position.y;
      const y1 = c.position.y + c.dimensions.height;
      const z0 = c.position.z;
      const z1 = c.position.z + c.dimensions.depth;

      const p000 = proj(x0, y0, z0);
      const p100 = proj(x1, y0, z0);
      const p110 = proj(x1, y1, z0);
      const p010 = proj(x0, y1, z0);
      const p001 = proj(x0, y0, z1);
      const p101 = proj(x1, y0, z1);
      const p111 = proj(x1, y1, z1);
      const p011 = proj(x0, y1, z1);

      [p000, p100, p110, p010, p001, p101, p111, p011].forEach(track);

      const fmt = (pts: Array<[number, number]>) =>
        pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");

      return {
        id: c.id,
        colors: roleColors(String(c.role)),
        topFace: fmt([p010, p110, p111, p011]),
        rightFace: fmt([p100, p110, p111, p101]),
        frontFace: fmt([p001, p101, p111, p011]),
      };
    });

    // Dashed assembly guide lines connecting exploded panels to their assembled anchors
    const GUIDE_ROLES = new Set([
      "carcass_side_left",
      "carcass_side_right",
      "carcass_top",
      "carcass_back",
      "door_left",
      "door_right",
      "door_sliding",
      "door_lift",
    ]);
    const guides: Array<{ id: string; x1: number; y1: number; x2: number; y2: number }> = [];
    for (const c of visibleComps) {
      if (!GUIDE_ROLES.has(String(c.role))) continue;
      const orig = assembledMap.get(c.id);
      if (!orig) continue;
      const dx = c.position.x - orig.position.x;
      const dy = c.position.y - orig.position.y;
      const dz = c.position.z - orig.position.z;
      if (Math.hypot(dx, dy, dz) < 35) continue;
      const a = proj(
        orig.position.x + orig.dimensions.width * 0.5,
        orig.position.y + orig.dimensions.height * 0.5,
        orig.position.z + orig.dimensions.depth * 0.5
      );
      const b = proj(
        c.position.x + c.dimensions.width * 0.5,
        c.position.y + c.dimensions.height * 0.5,
        c.position.z + c.dimensions.depth * 0.5
      );
      guides.push({ id: c.id, x1: a[0], y1: a[1], x2: b[0], y2: b[1] });
    }

    if (!Number.isFinite(minX)) {
      minX = -200;
      maxX = 200;
      minY = -200;
      maxY = 200;
    }
    const spanX = Math.max(120, maxX - minX);
    const spanY = Math.max(120, maxY - minY);
    const padX = spanX * 0.05;
    const padY = spanY * 0.045;
    const strokeW = Math.max(2.2, Math.min(7.5, Math.max(spanX, spanY) * 0.0042));
    const dashLen = strokeW * 3.2;

    return {
      viewBox: `${(minX - padX).toFixed(1)} ${(minY - padY).toFixed(1)} ${(spanX + padX * 2).toFixed(1)} ${(spanY + padY * 2).toFixed(1)}`,
      boxes,
      guides,
      strokeW,
      dashLen,
      partCount,
    };
  }, [mod]);

  return (
    <div className={`relative w-full ${className} flex items-center justify-center overflow-hidden pointer-events-none`}>
      <svg
        viewBox={rendered.viewBox}
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full p-1.5"
        aria-hidden="true"
      >
        {/* Dashed explosion assembly trajectories */}
        {rendered.guides.map((g) => (
          <line
            key={`g_${g.id}`}
            x1={g.x1.toFixed(1)}
            y1={g.y1.toFixed(1)}
            x2={g.x2.toFixed(1)}
            y2={g.y2.toFixed(1)}
            stroke="#FBBF24"
            strokeOpacity="0.82"
            strokeWidth={(rendered.strokeW * 1.15).toFixed(1)}
            strokeDasharray={`${rendered.dashLen.toFixed(1)} ${(rendered.dashLen * 0.85).toFixed(1)}`}
          />
        ))}
        {/* Real exploded 3D components sorted back-to-front */}
        {rendered.boxes.map((b) => (
          <g
            key={b.id}
            stroke={b.colors.stroke}
            strokeWidth={rendered.strokeW.toFixed(1)}
            strokeLinejoin="round"
          >
            <polygon points={b.topFace} fill={b.colors.top} />
            <polygon points={b.rightFace} fill={b.colors.right} />
            <polygon points={b.frontFace} fill={b.colors.front} />
          </g>
        ))}
      </svg>
      <span className="absolute left-2 bottom-1.5 text-[9px] font-mono font-bold text-[#FAF8F4] bg-[#1C1917]/85 px-2 py-0.5 rounded-full shadow-xs">
        {rendered.partCount} Parça
      </span>
    </div>
  );
});
RealExplodedIsoCardSvg.displayName = "RealExplodedIsoCardSvg";

export const V3StudioModuleThumbnail: React.FC<V3StudioModuleThumbnailProps> = React.memo(
  ({ template, isWallUpper = false, previewStyle = "studio_3d", className = "h-[176px]" }) => {
    const hostRef = useRef<HTMLDivElement | null>(null);
    const [isHovered, setIsHovered] = useState(false);

    const webglMode: "closed" | "xray" | "exploded" =
      previewStyle === "interior_xray"
        ? "xray"
        : previewStyle === "exploded_iso"
        ? "exploded"
        : "closed";
    const cacheKey = `${template.templateId}__${webglMode}`;

    const [imgUrl, setImgUrl] = useState<string | null>(
      () => thumbnailDataUrlCache.get(cacheKey) || null
    );
    const [hoverXrayUrl, setHoverXrayUrl] = useState<string | null>(
      () => thumbnailDataUrlCache.get(`${template.templateId}__xray`) || null
    );

    const previewModule = useMemo(
      () => template.createInstance(`card_${template.templateId}`),
      [template]
    );

    useEffect(() => {
      if (previewStyle === "cad_elevation" || previewStyle === "exploded_iso") return;
      const existing = thumbnailDataUrlCache.get(cacheKey);
      // Immediately sync (or clear stale mode image) so switching 3B Vitrin <-> İç Röntgen <-> Patlatılmış NEVER shows stale cache!
      setImgUrl(existing || null);
      if (existing) return;
      const el = hostRef.current;
      let active = true;
      if (!el || typeof IntersectionObserver === "undefined") {
        enqueueTemplateThumbnail(template, webglMode)
          .then((url) => {
            if (active && url) setImgUrl(url);
          })
          .catch(() => {});
        return () => {
          active = false;
        };
      }
      const obs = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            obs.disconnect();
            enqueueTemplateThumbnail(template, webglMode)
              .then((url) => {
                if (active && url) setImgUrl(url);
              })
              .catch(() => {});
          }
        },
        { rootMargin: "160px" }
      );
      obs.observe(el);
      return () => {
        active = false;
        obs.disconnect();
      };
    }, [template, previewStyle, webglMode, cacheKey]);

    // Lazy X-ray peek on hover in studio_3d mode
    useEffect(() => {
      if (!isHovered || previewStyle !== "studio_3d" || hoverXrayUrl) return;
      let active = true;
      enqueueTemplateThumbnail(template, "xray")
        .then((url) => {
          if (active && url) setHoverXrayUrl(url);
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [isHovered, previewStyle, template, hoverXrayUrl]);

    if (previewStyle === "cad_elevation" && previewModule) {
      return (
        <div className={`relative w-full ${className} rounded-xl bg-[#0B1220]/90 border border-slate-700/60 flex items-center justify-center overflow-hidden pointer-events-none`}>
          <CadBlueprintCardSvg mod={previewModule} />
        </div>
      );
    }

    if (previewStyle === "exploded_iso" && previewModule) {
      return <RealExplodedIsoCardSvg mod={previewModule} className={className} />;
    }

    return (
      <div
        ref={hostRef}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`relative w-full ${className} flex items-center justify-center overflow-hidden`}
      >
        <ArchitecturalCutawayCardSvg
          mod={previewModule}
          fullXray={previewStyle === "interior_xray" || (previewStyle === "studio_3d" && isHovered)}
        />
        {isWallUpper && (
          <span className="pointer-events-none absolute right-1 top-1 text-[8.5px] font-mono font-bold text-amber-200/95 bg-black/55 border border-amber-400/35 px-1.5 py-0.5 rounded">
            Y: 145 cm
          </span>
        )}
      </div>
    );
  }
);

V3StudioModuleThumbnail.displayName = "V3StudioModuleThumbnail";
