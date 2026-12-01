"use client";

import React, { useEffect, useState } from "react";
import { SCENE_OBJECT_THUMB_DATA } from "./sceneObjectThumbsData";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  createSceneObjectInstanceFromCatalog,
  type SceneObjectCatalogItem,
} from "@birim/catalog";
import {
  buildSceneObject3DGroup,
  isSceneObjectGlbCached,
  resolveEffectiveSceneObjectGlbUrl,
  subscribeSceneObjectGlbLoaded,
} from "../materials/sceneObject3DBuilder";
import {
  attachWebGLContextRecovery,
  disposeObject3DTree,
  disposeWebGLRendererCleanly,
  getCachedHardwarePerformanceTier,
  probeWebGL2Support,
} from "../materials/webglResourceGuard";

interface SceneObjectThumbnailProps {
  item: Pick<SceneObjectCatalogItem, "catalogId" | "name" | "primaryColorHex">;
  className?: string;
}

const THUMB_W = 240;
const THUMB_H = 192;
const thumbnailCache = new Map<string, string>();
const glbThumbnailRendered = new Set<string>();

let sharedThumbRenderer: THREE.WebGLRenderer | null = null;
let sharedThumbScene: THREE.Scene | null = null;
let sharedThumbCamera: THREE.PerspectiveCamera | null = null;
let sharedThumbEnvTarget: THREE.WebGLRenderTarget | null = null;
let thumbIdleReleaseTimer: ReturnType<typeof setTimeout> | null = null;
let detachThumbContextRecovery: (() => void) | null = null;

function releaseThumbRigIfIdle(): void {
  if (thumbIdleReleaseTimer) {
    clearTimeout(thumbIdleReleaseTimer);
    thumbIdleReleaseTimer = null;
  }
  if (detachThumbContextRecovery) {
    detachThumbContextRecovery();
    detachThumbContextRecovery = null;
  }
  if (sharedThumbEnvTarget) {
    sharedThumbEnvTarget.dispose();
    sharedThumbEnvTarget = null;
  }
  if (sharedThumbScene) {
    sharedThumbScene.environment = null;
    disposeObject3DTree(sharedThumbScene);
    sharedThumbScene = null;
  }
  if (sharedThumbRenderer) {
    disposeWebGLRendererCleanly(sharedThumbRenderer);
    sharedThumbRenderer = null;
  }
  sharedThumbCamera = null;
}

function scheduleThumbRigIdleRelease(): void {
  if (thumbIdleReleaseTimer) clearTimeout(thumbIdleReleaseTimer);
  thumbIdleReleaseTimer = setTimeout(releaseThumbRigIfIdle, 15_000);
}

function getThumbRig(): {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
} | null {
  if (typeof window === "undefined") return null;
  const hwTier = getCachedHardwarePerformanceTier();
  if (hwTier === "tier0_software") return null;
  const cap = probeWebGL2Support();
  if (!cap.supported || cap.isLegacyOrLowSpecGpu) return null;
  if (sharedThumbRenderer && sharedThumbScene && sharedThumbCamera) {
    return {
      renderer: sharedThumbRenderer,
      scene: sharedThumbScene,
      camera: sharedThumbCamera,
    };
  }

  try {
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: hwTier === "tier3_discrete",
      preserveDrawingBuffer: true,
      powerPreference: "low-power",
    });
    renderer.setSize(THUMB_W, THUMB_H, false);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    scene.environment = envTarget.texture;
    sharedThumbEnvTarget = envTarget;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight("#ffffff", "#d6d3d1", 1.0);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight("#fffaf0", 1.45);
    keyLight.position.set(1800, 2600, 2200);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight("#e0f2fe", 0.6);
    fillLight.position.set(-1800, 900, 1200);
    scene.add(fillLight);

    const camera = new THREE.PerspectiveCamera(30, THUMB_W / THUMB_H, 1, 50000);

    sharedThumbRenderer = renderer;
    sharedThumbScene = scene;
    sharedThumbCamera = camera;
    detachThumbContextRecovery = attachWebGLContextRecovery(renderer.domElement, {
      onContextLost: () => {
        releaseThumbRigIfIdle();
      },
    });
    return { renderer, scene, camera };
  } catch {
    return null;
  }
}

function computeVisibleBounds(root: THREE.Object3D): THREE.Box3 {
  const box = new THREE.Box3();
  const childBox = new THREE.Box3();
  root.updateMatrixWorld(true);

  root.traverse((child) => {
    if (
      child instanceof THREE.Mesh &&
      child.visible &&
      !child.userData?.isSceneObjectHitbox &&
      child.geometry
    ) {
      if (!child.geometry.boundingBox) {
        child.geometry.computeBoundingBox();
      }
      if (child.geometry.boundingBox) {
        childBox.copy(child.geometry.boundingBox).applyMatrix4(child.matrixWorld);
        box.union(childBox);
      }
    }
  });
  return box;
}

function renderCatalogThumbnail(catalogId: string): {
  url: string | null;
  glbKey?: string;
  usedGlb: boolean;
} {
  const rig = getThumbRig();
  if (!rig) return { url: null, usedGlb: false };

  const instance = createSceneObjectInstanceFromCatalog(catalogId, {
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
  });
  if (!instance) return { url: null, usedGlb: false };

  const glbKey = resolveEffectiveSceneObjectGlbUrl(instance);
  const usedGlb = !glbKey || isSceneObjectGlbCached(glbKey);

  const { renderer, scene, camera } = rig;
  const group = buildSceneObject3DGroup(instance, { renderer });
  scene.add(group);

  let dataUrl: string | null = null;
  try {
    const box = computeVisibleBounds(group);
    if (box.isEmpty()) {
      box.set(
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(
          instance.dimensions.width,
          instance.dimensions.height,
          instance.dimensions.depth
        )
      );
    }

    const center = box.getCenter(new THREE.Vector3());
    const min = box.min;
    const max = box.max;

    const viewDir = new THREE.Vector3(0.68, 0.44, 1.0).normalize();
    const worldUp = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(worldUp, viewDir).normalize();
    const up = new THREE.Vector3().crossVectors(viewDir, right).normalize();

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    const corner = new THREE.Vector3();
    for (let ix = 0; ix < 2; ix++) {
      for (let iy = 0; iy < 2; iy++) {
        for (let iz = 0; iz < 2; iz++) {
          corner.set(
            ix === 0 ? min.x : max.x,
            iy === 0 ? min.y : max.y,
            iz === 0 ? min.z : max.z
          );
          corner.sub(center);
          const px = corner.dot(right);
          const py = corner.dot(up);
          const pz = corner.dot(viewDir);
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
          if (pz < minZ) minZ = pz;
          if (pz > maxZ) maxZ = pz;
        }
      }
    }

    const projW = Math.max(10, maxX - minX);
    const projH = Math.max(10, maxY - minY);
    const projD = Math.max(10, maxZ - minZ);

    const vFovRad = THREE.MathUtils.degToRad(camera.fov);
    const halfTanV = Math.tan(vFovRad / 2);
    const halfTanH = halfTanV * camera.aspect;
    const distV = projH / 2 / (halfTanV * 0.78);
    const distH = projW / 2 / (halfTanH * 0.78);
    const dist = Math.max(distV, distH) + projD / 2;

    camera.position.copy(center).addScaledVector(viewDir, dist);
    camera.lookAt(center);
    camera.near = Math.max(1, dist * 0.05);
    camera.far = dist * 4;
    camera.updateProjectionMatrix();

    renderer.render(scene, camera);
    dataUrl = renderer.domElement.toDataURL("image/png");
    thumbnailCache.set(catalogId, dataUrl);
    if (usedGlb) {
      glbThumbnailRendered.add(catalogId);
    }
  } finally {
    scene.remove(group);
    disposeObject3DTree(group);
    scheduleThumbRigIdleRelease();
  }

  return { url: dataUrl, glbKey, usedGlb };
}


function renderArchitecturalObjectSvg(catalogId: string, name: string) {
  const key = `${catalogId} ${name}`.toLowerCase();
  const isHob = key.includes("ocak") || key.includes("hob") || key.includes("indüksiyon") || key.includes("cooktop");
  const isMicrowave = key.includes("mikrodalga") || key.includes("microwave");
  const isOven = !isMicrowave && (key.includes("fırın") || key.includes("oven"));
  const isIslandHood = (key.includes("davlumbaz") || key.includes("hood")) && (key.includes("ada") || key.includes("silindir") || key.includes("island") || key.includes("tavan"));
  const isWallHood = !isIslandHood && (key.includes("davlumbaz") || key.includes("hood"));
  const isFridge = key.includes("buzdolab") || key.includes("fridge") || key.includes("refrigerator");
  const isWasher = key.includes("bulaşık") || key.includes("çamaşır") || key.includes("kurutma") || key.includes("washer") || key.includes("dishwasher");
  const isSink = key.includes("evye") || key.includes("lavabo") || key.includes("sink") || key.includes("batarya");
  const isTv = key.includes("tv") || key.includes("ekran") || key.includes("monitör");
  const isPlant = key.includes("bitki") || key.includes("saksı") || key.includes("monstera") || key.includes("zeytin") || key.includes("plant") || key.includes("palmiye");
  const isLamp = key.includes("lamba") || key.includes("sarkıt") || key.includes("avize") || key.includes("lambader") || key.includes("lamp") || key.includes("light");
  const isSofa = key.includes("koltuk") || key.includes("kanepe") || key.includes("sofa") || key.includes("berjer") || key.includes("puf");
  const isStool = key.includes("tabure") || key.includes("stool");
  const isChair = !isStool && (key.includes("sandalye") || key.includes("chair"));
  const isTable = key.includes("masa") || key.includes("sehpa") || key.includes("table") || key.includes("desk");

  return (
    <svg viewBox="0 0 120 96" className="w-full h-full max-w-[118px] max-h-[92px]" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <ellipse cx="60" cy="84" rx="38" ry="6.5" fill="rgba(0,0,0,0.38)" />
      {isHob ? (
        <g>
          {/* Isometric induction glass cooktop */}
          <polygon points="18,52 60,30 102,52 60,74" fill="#1E293B" stroke="#CBD5E1" strokeWidth="1.6" />
          <polygon points="18,52 60,74 60,79 18,57" fill="#0F172A" stroke="#64748B" strokeWidth="1.2" />
          <polygon points="102,52 60,74 60,79 102,57" fill="#334155" stroke="#64748B" strokeWidth="1.2" />
          {/* 4 glowing induction zones */}
          <ellipse cx="44" cy="49" rx="10" ry="5.5" stroke="#38BDF8" strokeWidth="1.4" fill="rgba(56,189,248,0.10)" />
          <ellipse cx="64" cy="41" rx="8" ry="4.4" stroke="#E5B87B" strokeWidth="1.3" fill="rgba(229,184,123,0.10)" />
          <ellipse cx="76" cy="54" rx="10.5" ry="5.8" stroke="#38BDF8" strokeWidth="1.4" fill="rgba(56,189,248,0.10)" />
          <ellipse cx="56" cy="61" rx="7.5" ry="4.1" stroke="#E5B87B" strokeWidth="1.3" fill="rgba(229,184,123,0.10)" />
          <line x1="53" y1="68" x2="67" y2="61" stroke="#94A3B8" strokeWidth="1.4" strokeDasharray="2 2.5" />
        </g>
      ) : isOven || isMicrowave ? (
        <g>
          {/* Built-in Oven / Microwave */}
          <rect x={isMicrowave ? 24 : 26} y={isMicrowave ? 24 : 16} width={isMicrowave ? 72 : 68} height={isMicrowave ? 48 : 64} rx="4" fill="#1E293B" stroke="#CBD5E1" strokeWidth="1.6" />
          {/* Control header */}
          <rect x={isMicrowave ? 28 : 30} y={isMicrowave ? 28 : 20} width={isMicrowave ? 64 : 60} height="10" rx="2" fill="#0F172A" stroke="#475569" strokeWidth="1" />
          <rect x="52" y={isMicrowave ? 31 : 23} width="16" height="4" rx="1" fill="#38BDF8" opacity="0.85" />
          <circle cx="38" cy={isMicrowave ? 33 : 25} r="2" stroke="#E5B87B" strokeWidth="1.2" />
          <circle cx="82" cy={isMicrowave ? 33 : 25} r="2" stroke="#E5B87B" strokeWidth="1.2" />
          {/* Handle bar */}
          <line x1="36" y1={isMicrowave ? 43 : 35} x2="84" y2={isMicrowave ? 43 : 35} stroke="#E2E8F0" strokeWidth="2.4" />
          {/* Smoked glass door */}
          <rect x="33" y={isMicrowave ? 47 : 40} width="54" height={isMicrowave ? 20 : 34} rx="2.5" fill="rgba(15,23,42,0.85)" stroke="#94A3B8" strokeWidth="1.3" />
          <line x1="38" y1={isMicrowave ? 57 : 56} x2="82" y2={isMicrowave ? 57 : 56} stroke="#E5B87B" strokeWidth="1.1" strokeDasharray="3 3" opacity="0.7" />
        </g>
      ) : isIslandHood ? (
        <g>
          {/* Ceiling suspended island hood */}
          <line x1="46" y1="8" x2="46" y2="30" stroke="#94A3B8" strokeWidth="1.4" />
          <line x1="74" y1="8" x2="74" y2="30" stroke="#94A3B8" strokeWidth="1.4" />
          <rect x="38" y="8" width="44" height="5" rx="1.5" fill="#334155" stroke="#CBD5E1" strokeWidth="1.2" />
          <rect x="30" y="30" width="60" height="34" rx="6" fill="#1E293B" stroke="#E2E8F0" strokeWidth="1.6" />
          <line x1="36" y1="60" x2="84" y2="60" stroke="#38BDF8" strokeWidth="2" />
          <path d="M40 65 L34 78 M80 65 L86 78" stroke="#38BDF8" strokeWidth="1" strokeDasharray="2.5 2.5" opacity="0.55" />
        </g>
      ) : isWallHood ? (
        <g>
          {/* Angled wall glass/inox hood */}
          <rect x="50" y="10" width="20" height="24" rx="1.5" fill="#334155" stroke="#CBD5E1" strokeWidth="1.4" />
          <polygon points="24,62 34,30 86,30 96,62" fill="#1E293B" stroke="#E2E8F0" strokeWidth="1.6" />
          <line x1="30" y1="54" x2="90" y2="54" stroke="#E5B87B" strokeWidth="1.4" opacity="0.85" />
          <line x1="34" y1="65" x2="86" y2="65" stroke="#38BDF8" strokeWidth="1.8" />
        </g>
      ) : isFridge ? (
        <g>
          {/* Tall double-door fridge */}
          <rect x="34" y="10" width="52" height="72" rx="4" fill="#273244" stroke="#E2E8F0" strokeWidth="1.6" />
          <line x1="60" y1="10" x2="60" y2="56" stroke="#94A3B8" strokeWidth="1.3" />
          <line x1="34" y1="56" x2="86" y2="56" stroke="#94A3B8" strokeWidth="1.3" />
          <line x1="55" y1="26" x2="55" y2="44" stroke="#E5B87B" strokeWidth="2" />
          <line x1="65" y1="26" x2="65" y2="44" stroke="#E5B87B" strokeWidth="2" />
          <line x1="48" y1="63" x2="72" y2="63" stroke="#E5B87B" strokeWidth="1.8" />
        </g>
      ) : isWasher ? (
        <g>
          <rect x="28" y="14" width="64" height="66" rx="4" fill="#1E293B" stroke="#CBD5E1" strokeWidth="1.6" />
          <line x1="28" y1="29" x2="92" y2="29" stroke="#64748B" strokeWidth="1.2" />
          <circle cx="80" cy="21.5" r="3" stroke="#38BDF8" strokeWidth="1.3" />
          <circle cx="60" cy="54" r="18" fill="#0F172A" stroke="#E2E8F0" strokeWidth="1.8" />
          <circle cx="60" cy="54" r="12" stroke="#38BDF8" strokeWidth="1.1" strokeDasharray="3 2.5" opacity="0.7" />
        </g>
      ) : isSink ? (
        <g>
          <polygon points="22,48 60,32 98,48 60,66" fill="#1E293B" stroke="#CBD5E1" strokeWidth="1.5" />
          <polygon points="34,48 60,37 86,48 60,59" fill="#0F172A" stroke="#94A3B8" strokeWidth="1.3" />
          <path d="M60 36 V20 C60 13 72 13 72 22 V28" stroke="#E5B87B" strokeWidth="2.2" />
          <circle cx="60" cy="48" r="2.5" stroke="#38BDF8" strokeWidth="1.2" />
        </g>
      ) : isTv ? (
        <g>
          <rect x="18" y="16" width="84" height="50" rx="3" fill="#0F172A" stroke="#E2E8F0" strokeWidth="1.8" />
          <line x1="28" y1="26" x2="48" y2="56" stroke="rgba(56,189,248,0.28)" strokeWidth="2" />
          <line x1="38" y1="26" x2="54" y2="50" stroke="rgba(56,189,248,0.16)" strokeWidth="1.5" />
          <line x1="60" y1="66" x2="60" y2="76" stroke="#94A3B8" strokeWidth="2.4" />
          <line x1="42" y1="76" x2="78" y2="76" stroke="#CBD5E1" strokeWidth="2.2" />
        </g>
      ) : isPlant ? (
        <g>
          <polygon points="44,54 76,54 70,80 50,80" fill="#2B241D" stroke="#D4A76A" strokeWidth="1.5" />
          <path d="M60 54 V24" stroke="#6EE7B7" strokeWidth="1.6" />
          <path d="M60 44 C42 42 36 28 46 22 C54 18 60 30 60 38" fill="rgba(52,211,153,0.18)" stroke="#6EE7B7" strokeWidth="1.5" />
          <path d="M60 40 C78 38 84 24 74 18 C66 14 60 26 60 34" fill="rgba(52,211,153,0.18)" stroke="#6EE7B7" strokeWidth="1.5" />
          <path d="M60 32 C54 16 66 12 64 26" fill="rgba(52,211,153,0.22)" stroke="#A7F3D0" strokeWidth="1.4" />
        </g>
      ) : isLamp ? (
        <g>
          <line x1="60" y1="8" x2="60" y2="32" stroke="#CBD5E1" strokeWidth="1.5" />
          <path d="M36 52 C36 36 46 30 60 30 C74 30 84 36 84 52 Z" fill="#2A241E" stroke="#E5B87B" strokeWidth="1.6" />
          <ellipse cx="60" cy="52" rx="24" ry="5" fill="rgba(253,230,138,0.25)" stroke="#FDE68A" strokeWidth="1.2" />
          <path d="M44 57 L36 78 M76 57 L84 78" stroke="#FDE68A" strokeWidth="1" strokeDasharray="3 3" opacity="0.5" />
        </g>
      ) : isSofa ? (
        <g>
          <rect x="20" y="34" width="80" height="24" rx="5" fill="#273244" stroke="#CBD5E1" strokeWidth="1.5" />
          <rect x="16" y="46" width="88" height="22" rx="4" fill="#334155" stroke="#E2E8F0" strokeWidth="1.6" />
          <line x1="60" y1="46" x2="60" y2="68" stroke="#94A3B8" strokeWidth="1.2" />
          <line x1="26" y1="68" x2="24" y2="79" stroke="#D4A76A" strokeWidth="2.2" />
          <line x1="94" y1="68" x2="96" y2="79" stroke="#D4A76A" strokeWidth="2.2" />
        </g>
      ) : isStool || isChair ? (
        <g>
          {!isStool && <path d="M40 20 C40 16 80 16 80 20 V44 H40 Z" fill="#2B241D" stroke="#D4A76A" strokeWidth="1.5" />}
          <rect x="36" y={isStool ? 34 : 44} width="48" height="9" rx="3.5" fill="#CFA67A" stroke="#F3E8D8" strokeWidth="1.4" />
          <line x1="44" y1={isStool ? 43 : 53} x2="38" y2="80" stroke="#CBD5E1" strokeWidth="2" />
          <line x1="76" y1={isStool ? 43 : 53} x2="82" y2="80" stroke="#CBD5E1" strokeWidth="2" />
          <line x1="41" y1="65" x2="79" y2="65" stroke="#94A3B8" strokeWidth="1.4" />
        </g>
      ) : isTable ? (
        <g>
          <polygon points="18,42 60,26 102,42 60,58" fill="#CFA67A" stroke="#F5ECE0" strokeWidth="1.5" />
          <polygon points="18,42 60,58 60,63 18,47" fill="#A67C52" stroke="#E5B87B" strokeWidth="1" />
          <polygon points="102,42 60,58 60,63 102,47" fill="#8C6540" stroke="#E5B87B" strokeWidth="1" />
          <line x1="30" y1="50" x2="28" y2="78" stroke="#CBD5E1" strokeWidth="2.2" />
          <line x1="90" y1="50" x2="92" y2="78" stroke="#CBD5E1" strokeWidth="2.2" />
          <line x1="60" y1="63" x2="60" y2="80" stroke="#94A3B8" strokeWidth="2" />
        </g>
      ) : (
        <g>
          {/* Default isometric architectural object */}
          <polygon points="60,18 92,34 60,50 28,34" fill="rgba(212,167,106,0.22)" stroke="#E5B87B" strokeWidth="1.5" />
          <polygon points="28,34 60,50 60,78 28,62" fill="rgba(226,232,240,0.08)" stroke="#CBD5E1" strokeWidth="1.4" />
          <polygon points="92,34 60,50 60,78 92,62" fill="rgba(148,163,184,0.12)" stroke="#94A3B8" strokeWidth="1.4" />
        </g>
      )}
    </svg>
  );
}

export const SceneObjectThumbnail: React.FC<SceneObjectThumbnailProps> = React.memo(
  ({ item, className = "w-full h-full object-contain" }) => {
    const embeddedThumbUrl = SCENE_OBJECT_THUMB_DATA[item.catalogId] || null;
    const staticThumbUrl = embeddedThumbUrl || `/models/scene-objects/thumbs/${item.catalogId}.webp`;
    const [staticFailed, setStaticFailed] = useState(false);
    const [src, setSrc] = useState<string | null>(
      () => thumbnailCache.get(item.catalogId) || null
    );

    useEffect(() => {
      setStaticFailed(false);
    }, [item.catalogId]);

    useEffect(() => {
      if (!staticFailed) return;
      const cached = thumbnailCache.get(item.catalogId);
      if (cached) {
        setSrc(cached);
        if (glbThumbnailRendered.has(item.catalogId)) return;
      } else {
        setSrc(null);
      }

      let cancelled = false;
      let expectedGlbKey: string | undefined;

      const renderNow = () => {
        if (cancelled) return;
        const result = renderCatalogThumbnail(item.catalogId);
        expectedGlbKey = result.glbKey;
        if (result.url) {
          setSrc(result.url);
        }
      };

      const raf = requestAnimationFrame(renderNow);
      const unsub = subscribeSceneObjectGlbLoaded((loadedKey) => {
        if (glbThumbnailRendered.has(item.catalogId)) return;
        if (loadedKey && expectedGlbKey && loadedKey !== expectedGlbKey) return;
        thumbnailCache.delete(item.catalogId);
        requestAnimationFrame(renderNow);
      });
      return () => {
        cancelled = true;
        cancelAnimationFrame(raf);
        unsub();
      };
    }, [item.catalogId, staticFailed]);

    if (!staticFailed) {
      return (
        <img
          src={staticThumbUrl}
          alt={item.name}
          className={className}
          draggable={false}
          loading="lazy"
          onError={() => setStaticFailed(true)}
        />
      );
    }

    if (!src) {
      return renderArchitecturalObjectSvg(item.catalogId, item.name);
    }

    return (
      <img
        src={src}
        alt={item.name}
        className={className}
        draggable={false}
      />
    );
  }
);

SceneObjectThumbnail.displayName = "SceneObjectThumbnail";
export default SceneObjectThumbnail;
