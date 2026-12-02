"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlignCenterHorizontal,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  FlipHorizontal2,
  Layers,
  Plus,
  Search,
  Magnet,
  MousePointer2,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  Trash2,
} from "lucide-react";
import {
  CNC_ROUTER_BIT_LIBRARY,
  DOOR_SURFACE_PRESET_TEMPLATES,
  computeDoorCrossSectionSliceMm,
  evaluateDoorSurfaceMillingEngineering,
  getCncRouterBitById,
  scaleDoorSurfaceZonesToDimensions,
  type CncRouterBitDefinition,
  type CncRouterBitProfileId,
  type DoorCrossSectionProfile,
  type DoorSurfaceMillingZone,
  type DoorSurfaceOperationKind,
} from "@birim/core";

export interface CadPtMm {
  x: number;
  y: number;
}

type SurfacePatternId = "flat" | "shaker" | "fluted" | "arched" | "center_glass";
type EdgeTreatmentId = "pvc_08" | "bevel_paint" | "r2_soft" | "matte_lacquer";

export interface CustomDoorProfilePreset {
  id: string;
  label: string;
  target?: "door" | "drawer";
  baseProfile: DoorCrossSectionProfile;
  isGlass?: boolean;
  svgPaths?: string[];
  customCadPolygon?: Array<{ x: number; y: number }>;
  surfaceMillingZones?: DoorSurfaceMillingZone[];
  activeRouterBitId?: CncRouterBitProfileId;
  thicknessMm?: number;
  surfaceFinishId?: string;
  surfacePattern?: SurfacePatternId;
  edgeTreatment?: EdgeTreatmentId;
}

interface CustomDoorSketchEditorProps {
  defaultTarget?: "door" | "drawer";
  initialZones?: DoorSurfaceMillingZone[];
  initialRouterBitId?: CncRouterBitProfileId;
  initialDoorWidthMm?: number;
  initialDoorHeightMm?: number;
  onSave: (preset: CustomDoorProfilePreset) => void;
  onCancel: () => void;
}

interface WoodFinishOption {
  id: string;
  label: string;
  baseHex: string;
  lightHex: string;
  darkHex: string;
  grooveHex: string;
  grainHex: string;
  isWood: boolean;
}

const WOOD_FINISH_OPTIONS: WoodFinishOption[] = [
  {
    id: "walnut_natural",
    label: "Doğal Ceviz",
    baseHex: "#967150",
    lightHex: "#B58D69",
    darkHex: "#62462E",
    grooveHex: "#422E1D",
    grainHex: "rgba(58, 36, 18, 0.24)",
    isWood: true,
  },
  {
    id: "oak_warm",
    label: "Sıcak Meşe",
    baseHex: "#C7A172",
    lightHex: "#DFBE92",
    darkHex: "#8F6C44",
    grooveHex: "#65492B",
    grainHex: "rgba(92, 62, 30, 0.18)",
    isWood: true,
  },
  {
    id: "smoked_oak",
    label: "Füme Meşe",
    baseHex: "#6D513B",
    lightHex: "#896A50",
    darkHex: "#453122",
    grooveHex: "#2C1E14",
    grainHex: "rgba(28, 16, 8, 0.28)",
    isWood: true,
  },
  {
    id: "anthracite_matte",
    label: "Mat Antrasit",
    baseHex: "#3C4654",
    lightHex: "#515E70",
    darkHex: "#252C36",
    grooveHex: "#181D24",
    grainHex: "rgba(255, 255, 255, 0.04)",
    isWood: false,
  },
  {
    id: "sage_lacquer",
    label: "Adaçayı Lake",
    baseHex: "#8CA191",
    lightHex: "#A8BCA9",
    darkHex: "#5D7262",
    grooveHex: "#435548",
    grainHex: "rgba(255, 255, 255, 0.05)",
    isWood: false,
  },
];

function getShortBitBadge(bitId: CncRouterBitProfileId): string {
  switch (bitId) {
    case "bit_v90_d16":
      return "V90";
    case "bit_v60_d12":
      return "V60";
    case "bit_ball_r6_d12":
      return "R6";
    case "bit_cove_r8_d20":
      return "R8";
    case "bit_ogee_r4_d22":
      return "OGEE";
    case "bit_chamfer45_d24":
      return "45°";
    case "bit_jpull_d28":
      return "J-28";
    case "bit_flat_d10":
    default:
      return "DÜZ";
  }
}

function getShortBitLabel(bit: CncRouterBitDefinition): string {
  switch (bit.id) {
    case "bit_v90_d16":
      return "V90 V-Fuga";
    case "bit_v60_d12":
      return "V60 İnce Fuga";
    case "bit_ball_r6_d12":
      return "Ball-Nose R6";
    case "bit_flat_d10":
      return "Düz Cep Ø10";
    case "bit_ogee_r4_d22":
      return "Ogee R4 (Klasik)";
    case "bit_chamfer45_d24":
      return "Pah 45°";
    case "bit_cove_r8_d20":
      return "Cove R8 (Çukur)";
    case "bit_jpull_d28":
      return "J-Profil (Kulp)";
    default:
      return bit.nameTr;
  }
}

/** Metallic 3D-shaded CNC Router Bit SVG icon driven by bit.profileShape (all 8 bits guaranteed visible!) */
const RouterBitMetalIcon: React.FC<{ bit: CncRouterBitDefinition }> = ({ bit }) => {
  const gradId = `metal_${bit.id}`;
  const isV60 = bit.id === "bit_v60_d12";
  return (
    <svg viewBox="0 0 48 48" className="w-10 h-10 shrink-0 drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)]">
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#64748B" />
          <stop offset="28%" stopColor="#F8FAFC" />
          <stop offset="52%" stopColor="#94A3B8" />
          <stop offset="80%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
      </defs>
      {/* Top Shank */}
      <rect x="19" y="3" width="10" height="14" rx="1.2" fill={`url(#${gradId})`} stroke="#334155" strokeWidth="0.9" />
      {bit.profileShape === "v_groove" && (
        <path
          d={isV60 ? "M14 17 H34 L24 43 Z" : "M9 17 H39 L24 41 Z"}
          fill={`url(#${gradId})`}
          stroke="#334155"
          strokeWidth="1"
        />
      )}
      {bit.profileShape === "ball_nose" && (
        <g>
          <path d="M15 17 H33 V31 A9 9 0 0 1 15 31 Z" fill={`url(#${gradId})`} stroke="#334155" strokeWidth="1" />
          <path d="M17 22 Q24 26 31 20" stroke="#334155" strokeWidth="1.2" fill="none" opacity="0.55" />
        </g>
      )}
      {bit.profileShape === "cove_bowl" && (
        <path
          d="M11 17 H37 V26 C37 35 31 41 24 41 C17 41 11 35 11 26 Z"
          fill={`url(#${gradId})`}
          stroke="#334155"
          strokeWidth="1"
        />
      )}
      {bit.profileShape === "roman_ogee" && (
        <path
          d="M10 17 H38 C38 23 31 24 31 30 C31 35 35 36 35 41 H13 C13 36 17 35 17 30 C17 24 10 23 10 17 Z"
          fill={`url(#${gradId})`}
          stroke="#334155"
          strokeWidth="1"
        />
      )}
      {bit.profileShape === "chamfer_45" && (
        <path d="M9 21 L24 12 L39 21 L34 40 H14 Z" fill={`url(#${gradId})`} stroke="#334155" strokeWidth="1" />
      )}
      {bit.profileShape === "j_pull_edge" && (
        <path
          d="M19 17 H29 V28 H37 V37 H21 C16 37 14 34 14 29 V24 H19 Z"
          fill={`url(#${gradId})`}
          stroke="#334155"
          strokeWidth="1"
        />
      )}
      {bit.profileShape === "flat_pocket" && (
        <g>
          <rect x="14" y="17" width="20" height="24" rx="1.5" fill={`url(#${gradId})`} stroke="#334155" strokeWidth="1" />
          <path d="M15 23 L33 30 M15 31 L33 38" stroke="#334155" strokeWidth="1.4" opacity="0.6" />
        </g>
      )}
    </svg>
  );
};

/** Clean orthographic architectural wood door thumbnail (zero distorted skew!) */
const PresetThumbCardSvg: React.FC<{
  zones: DoorSurfaceMillingZone[];
  doorW: number;
  doorH: number;
  finish: WoodFinishOption;
}> = ({ zones, doorW, doorH, finish }) => {
  const thumbW = 54;
  const thumbH = 70;
  const ox = (120 - thumbW) / 2;
  const oy = (84 - thumbH) / 2;
  return (
    <svg viewBox="0 0 120 84" className="w-full h-[74px] rounded-lg overflow-hidden">
      <defs>
        <linearGradient id={`pwood_${finish.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={finish.lightHex} />
          <stop offset="52%" stopColor={finish.baseHex} />
          <stop offset="100%" stopColor={finish.darkHex} />
        </linearGradient>
      </defs>
      <rect width="120" height="84" fill="#0B111B" />
      {/* Subtle studio floor vignette */}
      <ellipse cx="60" cy="79" rx="34" ry="4" fill="rgba(0,0,0,0.65)" />
      {/* 3px right thickness bevel */}
      <rect x={ox + thumbW} y={oy + 1} width="3" height={thumbH - 2} rx="0.8" fill={finish.darkHex} />
      {/* Straight front door panel */}
      <rect
        x={ox}
        y={oy}
        width={thumbW}
        height={thumbH}
        rx="1.8"
        fill={`url(#pwood_${finish.id})`}
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="0.8"
      />
      {zones.slice(0, 6).map((z) => {
        const reps = Math.max(1, Math.min(18, z.repeatCount || 1));
        const axis = z.repeatAxis || "x";
        const pitch = z.pitchMm || (axis === "x" ? z.widthMm * 2 : z.heightMm * 2);
        return Array.from({ length: reps }).map((_, ri) => {
          const x = ox + ((axis === "x" ? z.xMm + ri * pitch : z.xMm) / Math.max(1, doorW)) * thumbW;
          const y = oy + ((doorH - (axis === "y" ? z.yMm + ri * pitch : z.yMm) - z.heightMm) / Math.max(1, doorH)) * thumbH;
          const w = Math.max(1.2, (z.widthMm / Math.max(1, doorW)) * thumbW);
          const h = Math.max(1.2, (z.heightMm / Math.max(1, doorH)) * thumbH);
          const isNarrow = w <= 3.5 || h <= 3.5 || reps >= 3;
          return (
            <rect
              key={`${z.id}_${ri}`}
              x={x}
              y={y}
              width={w}
              height={h}
              rx={Math.min(w * 0.5, h * 0.5, ((z.cornerRadiusMm ?? 4) / Math.max(1, doorW)) * thumbW)}
              fill={z.kind === "frame_groove" && !z.clearPocketInterior ? "none" : finish.grooveHex}
              fillOpacity={isNarrow ? 0.72 : 0.36}
              stroke={isNarrow ? "rgba(255,232,200,0.22)" : finish.darkHex}
              strokeWidth={z.kind === "frame_groove" ? 2.2 : 0.7}
            />
          );
        });
      })}
    </svg>
  );
};

/** True 3D Interactive Orbit + Zoom Perspective Door Preview Canvas (Clipped True-Depth Recesses!) */
const Door3DRealisticPreviewCanvas: React.FC<{
  doorWidthMm: number;
  doorHeightMm: number;
  thicknessMm: number;
  zones: DoorSurfaceMillingZone[];
  finish: WoodFinishOption;
}> = ({ doorWidthMm, doorHeightMm, thicknessMm, zones, finish }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [orbit, setOrbit] = useState<{ yawDeg: number; pitchDeg: number; zoom: number }>({
    yawDeg: -14,
    pitchDeg: 4,
    zoom: 1,
  });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; startYaw: number; startPitch: number }>({
    active: false,
    startX: 0,
    startY: 0,
    startYaw: -14,
    startPitch: 4,
  });

  // Non-passive native wheel listener so zoom never triggers React passive preventDefault warnings
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      setOrbit((prev) => ({
        ...prev,
        zoom: Math.max(0.65, Math.min(2.8, Number((prev.zoom * factor).toFixed(2)))),
      }));
    };
    el.addEventListener("wheel", onNativeWheel, { passive: false });
    return () => el.removeEventListener("wheel", onNativeWheel);
  }, []);

  // True Per-Pixel Heightfield + Normal-Mapped PBR Wood Relief Texture (Vectric VCarve / Aspire CNC simulation method)
  const reliefTextureCanvas = useMemo(() => {
    if (typeof document === "undefined") return null;
    const W = Math.max(200, doorWidthMm);
    const H = Math.max(200, doorHeightMm);
    const T = Math.max(12, thicknessMm);
    const aspect = H / W;
    const texW = 240;
    const texH = Math.max(160, Math.min(440, Math.round(texW * aspect)));

    const off = document.createElement("canvas");
    off.width = texW;
    off.height = texH;
    const octx = off.getContext("2d");
    if (!octx) return null;

    const hexToRgb = (hex: string): [number, number, number] => {
      const clean = hex.replace("#", "");
      const num = parseInt(clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean, 16);
      return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
    };
    const baseRgb = hexToRgb(finish.baseHex);
    const darkRgb = hexToRgb(finish.darkHex);
    const grooveRgb = hexToRgb(finish.grooveHex);

    // Pre-expand all active milling zone instances
    const expanded: Array<{
      cx: number;
      cy: number;
      hx: number;
      hy: number;
      r: number;
      depth: number;
      isCove: boolean;
      isPerimeter: boolean;
      isFlute: boolean;
      kerf: number;
      wallW: number;
      bitProfile: string;
    }> = [];

    for (const z of zones) {
      const reps = Math.max(1, Math.min(48, z.repeatCount || 1));
      const axis = z.repeatAxis || "x";
      const pitchMm = z.pitchMm || (axis === "x" ? z.widthMm * 2 : z.heightMm * 2);
      const bit = getCncRouterBitById(z.routerBitId);
      for (let ri = 0; ri < reps; ri++) {
        const zx = axis === "x" ? z.xMm + ri * pitchMm : z.xMm;
        const zy = axis === "y" ? z.yMm + ri * pitchMm : z.yMm;
        if (zx >= W || zy >= H) continue;
        const zw = Math.max(4, Math.min(W - zx, z.widthMm));
        const zh = Math.max(4, Math.min(H - zy, z.heightMm));
        const hx = zw * 0.5;
        const hy = zh * 0.5;
        const r = Math.max(0, Math.min(hx, hy, z.cornerRadiusMm ?? 4));
        const isPerimeter =
          !z.clearPocketInterior &&
          z.kind !== "linear_flute_array" &&
          z.kind !== "edge_finger_pull" &&
          zw > 36 &&
          zh > 36;
        const isCove = z.kind === "cove_depression";
        const isFlute = z.kind === "linear_flute_array" || zw <= 28 || zh <= 28;
        const kerf = Math.max(8, Math.min(28, Math.max(bit.diameterMm, z.depthMm * 2.4)));
        const wallW = Math.max(3.5, Math.min(18, bit.diameterMm * 0.5));
        expanded.push({
          cx: zx + hx,
          cy: zy + hy,
          hx,
          hy,
          r,
          depth: Math.max(0.5, Math.min(T - 2, z.depthMm)),
          isCove,
          isPerimeter,
          isFlute,
          kerf,
          wallW,
          bitProfile: bit.profileShape,
        });
      }
    }

    // 1. Compute Heightfield Z(x, y) in mm (0 = surface, >0 = carved depth)
    const heightField = new Float32Array(texW * texH);
    const mmPerPxX = W / texW;
    const mmPerPxY = H / texH;

    for (let py = 0; py < texH; py++) {
      const yMm = H - (py + 0.5) * mmPerPxY;
      const rowOff = py * texW;
      for (let px = 0; px < texW; px++) {
        const xMm = (px + 0.5) * mmPerPxX;
        let maxBase = 0;
        let maxRegular = 0;
        let maxFlute = 0;

        for (let zi = 0; zi < expanded.length; zi++) {
          const ez = expanded[zi];
          // Quick AABB reject
          const dxRaw = Math.abs(xMm - ez.cx);
          const dyRaw = Math.abs(yMm - ez.cy);
          if (dxRaw > ez.hx + 2 || dyRaw > ez.hy + 2) continue;

          // Exact Signed Distance to Rounded Box (negative inside)
          const qx = dxRaw - (ez.hx - ez.r);
          const qy = dyRaw - (ez.hy - ez.r);
          const ox = qx > 0 ? qx : 0;
          const oy = qy > 0 ? qy : 0;
          const sd = Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - ez.r;
          if (sd >= 0) continue;

          const distIn = -sd;
          let d = 0;

          if (ez.isPerimeter) {
            // Smooth CNC groove channel along perimeter border
            const halfK = ez.kerf * 0.5;
            const distFromCenter = Math.abs(distIn - halfK);
            if (distFromCenter < halfK) {
              const u = 1 - distFromCenter / halfK; // 0 at edge, 1 at center of groove
              if (ez.bitProfile === "v_groove") {
                d = ez.depth * u;
              } else if (ez.bitProfile === "roman_ogee") {
                // Classic S-curve ogee double-step profile
                d = ez.depth * (0.5 - 0.5 * Math.cos(u * Math.PI) + 0.14 * Math.sin(u * Math.PI * 2));
              } else {
                d = ez.depth * Math.sqrt(Math.max(0, 1 - (1 - u) * (1 - u)));
              }
            }
          } else if (ez.isCove) {
            // True 3D smooth concave bowl / spoon carve (elliptical-parabolic curvature!)
            const bowlBlend = Math.max(16, Math.min(Math.min(ez.hx, ez.hy) * 0.92, ez.depth * 9.5));
            const t = Math.min(1, distIn / bowlBlend);
            // Smooth C2 concave dish curve: steepest near rim, gently flattening at bottom
            const curve = 1 - (1 - t) * (1 - t);
            // Extra subtle central scoop so wide coves still read as softly dished bowls
            const nxC = (xMm - ez.cx) / Math.max(1, ez.hx);
            const nyC = (yMm - ez.cy) / Math.max(1, ez.hy);
            const radialDish = Math.max(0, 1 - (nxC * nxC + nyC * nyC) * 0.35);
            d = ez.depth * (curve * 0.86 + radialDish * curve * 0.14);
          } else if (ez.isFlute) {
            // Cylindrical ball-nose or V-flute trough
            const halfSpan = Math.min(ez.hx, ez.hy);
            const t = Math.min(1, distIn / Math.max(1, halfSpan));
            d = ez.bitProfile === "v_groove"
              ? ez.depth * t
              : ez.depth * Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t)));
          } else {
            // Flat-bottomed pocket with crisp beveled CNC router wall
            const t = Math.min(1, distIn / ez.wallW);
            d = ez.depth * (t * (2 - t));
          }

          if (ez.isFlute) {
            if (d > maxFlute) maxFlute = d;
          } else if (!ez.isPerimeter && !ez.isCove && ez.hx > 40) {
            if (d > maxBase) maxBase = d;
          } else {
            if (d > maxRegular) maxRegular = d;
          }
        }

        const baseReg = Math.max(maxBase, maxRegular);
        const finalZ =
          maxBase > 0 && maxFlute > 0
            ? Math.min(T - 2, Math.max(baseReg, maxBase + maxFlute))
            : Math.max(baseReg, maxFlute);
        heightField[rowOff + px] = finalZ;
      }
    }

    // 2. Normal-Map + Studio Key/Rim Lighting + Cavity AO + Wood Grain Shading
    const imgData = octx.createImageData(texW, texH);
    const data = imgData.data;

    // Key light: upper-left-front; Fill/rim light: lower-right-front
    const l1x = -0.52, l1y = 0.62, l1z = 0.59;
    const l2x = 0.48, l2y = -0.36, l2z = 0.80;
    // Halfway vector for Blinn-Phong specular (View = (0, 0, 1))
    const h1Len = Math.hypot(l1x, l1y, l1z + 1);
    const h1x = l1x / h1Len, h1y = l1y / h1Len, h1z = (l1z + 1) / h1Len;

    const reliefGain = 2.6; // Amplifies subtle mm slope for crisp studio relief readability

    for (let py = 0; py < texH; py++) {
      const pyUp = py > 0 ? py - 1 : 0;
      const pyDn = py < texH - 1 ? py + 1 : texH - 1;
      const rowOff = py * texW;
      const vNorm = py / texH;

      for (let px = 0; px < texW; px++) {
        const pxLt = px > 0 ? px - 1 : 0;
        const pxRt = px < texW - 1 ? px + 1 : texW - 1;
        const zC = heightField[rowOff + px];

        // Central difference height gradients (note: yMm goes up as py goes down)
        const dzdx = ((heightField[rowOff + pxRt] - heightField[rowOff + pxLt]) / (2 * mmPerPxX)) * reliefGain;
        const dzdy = ((heightField[pyUp * texW + px] - heightField[pyDn * texW + px]) / (2 * mmPerPxY)) * reliefGain;

        // Surface normal for depression z(x,y) into -Z: N = normalize(dz/dx, dz/dy, 1)
        const nLen = Math.hypot(dzdx, dzdy, 1);
        const nx = dzdx / nLen;
        const ny = dzdy / nLen;
        const nz = 1 / nLen;

        const ndotl1 = Math.max(0, nx * l1x + ny * l1y + nz * l1z);
        const ndotl2 = Math.max(0, nx * l2x + ny * l2y + nz * l2z);
        const ndoth = Math.max(0, nx * h1x + ny * h1y + nz * h1z);
        const spec = Math.pow(ndoth, 24) * 0.34;

        // Cavity Ambient Occlusion: deepens wall-floor creases & recessed bowls naturally
        const slopeMag = Math.hypot(dzdx, dzdy);
        const depthRatio = Math.min(1, zC / Math.max(6, T * 0.55));
        const ao = 1 - Math.min(0.38, depthRatio * 0.24 + Math.min(0.22, slopeMag * 0.085));

        // Base material color (subtle warm darkening inside carved MDF/wood)
        const uNorm = px / texW;
        const depthMix = Math.min(1, zC / 9);
        let rCol = baseRgb[0] * (1 - depthMix * 0.22) + darkRgb[0] * (depthMix * 0.22);
        let gCol = baseRgb[1] * (1 - depthMix * 0.22) + darkRgb[1] * (depthMix * 0.22);
        let bCol = baseRgb[2] * (1 - depthMix * 0.22) + darkRgb[2] * (depthMix * 0.22);

        // Organic wood grain subtly curving with carved height!
        if (finish.isWood) {
          const grainWave = Math.sin((uNorm * 42 + Math.sin(vNorm * 5.2 + uNorm * 6) * 0.8 + zC * 0.35) * Math.PI);
          const fineGrain = Math.sin((uNorm * 118 + zC * 0.6) * Math.PI) * 0.35;
          const grainFactor = 1 + (grainWave * 0.045 + fineGrain * 0.025);
          rCol *= grainFactor;
          gCol *= grainFactor;
          bCol *= grainFactor;
        }

        // Studio lighting equation
        const light = (0.32 + ndotl1 * 0.68 + ndotl2 * 0.24) * ao;
        // Subtle overall door studio gradient (upper-left slightly brighter)
        const studioGrad = 1.06 - (uNorm * 0.09 + vNorm * 0.07);
        const litR = Math.min(255, Math.max(0, rCol * light * studioGrad + spec * 255));
        const litG = Math.min(255, Math.max(0, gCol * light * studioGrad + spec * 238));
        const litB = Math.min(255, Math.max(0, bCol * light * studioGrad + spec * 212));

        // Deep groove crease darkening for sharp CNC readability
        const outIdx = (rowOff + px) * 4;
        data[outIdx] = Math.round(zC > 0.2 ? litR * 0.96 + grooveRgb[0] * 0.04 : litR);
        data[outIdx + 1] = Math.round(zC > 0.2 ? litG * 0.96 + grooveRgb[1] * 0.04 : litG);
        data[outIdx + 2] = Math.round(zC > 0.2 ? litB * 0.96 + grooveRgb[2] * 0.04 : litB);
        data[outIdx + 3] = 255;
      }
    }

    octx.putImageData(imgData, 0, 0);
    return off;
  }, [doorWidthMm, doorHeightMm, thicknessMm, zones, finish]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssW = canvas.clientWidth || 420;
    const cssH = canvas.clientHeight || 420;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Dark architectural gallery room + matte studio floor
    const bgGrad = ctx.createLinearGradient(0, 0, 0, cssH);
    bgGrad.addColorStop(0, "#0A0E14");
    bgGrad.addColorStop(0.68, "#131922");
    bgGrad.addColorStop(0.84, "#232B35");
    bgGrad.addColorStop(1, "#37404B");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    const spot = ctx.createRadialGradient(
      cssW * 0.54,
      cssH * 0.30,
      10,
      cssW * 0.50,
      cssH * 0.55,
      cssW * 0.68
    );
    spot.addColorStop(0, "rgba(255, 244, 228, 0.14)");
    spot.addColorStop(0.55, "rgba(180, 198, 220, 0.04)");
    spot.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, cssW, cssH);

    // 2. True 3D Pinhole Perspective Camera with Interactive Orbit & Zoom
    const W = Math.max(200, doorWidthMm);
    const H = Math.max(200, doorHeightMm);
    const T = Math.max(12, thicknessMm);
    const { yawDeg, pitchDeg, zoom } = orbit;
    const yaw = (yawDeg * Math.PI) / 180;
    const pitch = (pitchDeg * Math.PI) / 180;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);

    const maxDim = Math.max(W, H);
    const camDist = maxDim * 2.55;
    const focalPx = Math.min(cssW * 0.68, cssH * 0.80) * (camDist / maxDim) * zoom;
    const cx = cssW * 0.5;
    const cy = cssH * 0.505;

    const project = (xMm: number, yMm: number, zMm: number): [number, number] => {
      const lx = xMm - W * 0.5;
      const ly = yMm - H * 0.5;
      const lz = zMm;
      const rx = lx * cosY + lz * sinY;
      const rz1 = -lx * sinY + lz * cosY;
      const ry = ly * cosP - rz1 * sinP;
      const rz = ly * sinP + rz1 * cosP;
      const depth = Math.max(120, camDist - rz);
      const s = focalPx / depth;
      return [cx + rx * s, cy - ry * s];
    };

    const tracePath3D = (pts3D: Array<[number, number, number]>) => {
      ctx.beginPath();
      pts3D.forEach(([x, y, z], idx) => {
        const [px, py] = project(x, y, z);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
    };

    const drawPoly = (
      pts3D: Array<[number, number, number]>,
      fill: string | CanvasGradient,
      stroke?: string,
      lineWidth = 0.75
    ) => {
      tracePath3D(pts3D);
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
    };

    const buildRoundedLoop2D = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      radiusMm: number
    ): Array<[number, number]> => {
      const r = Math.max(0, Math.min(radiusMm, (x2 - x1) * 0.45, (y2 - y1) * 0.45));
      if (r < 2) {
        return [
          [x1, y2],
          [x2, y2],
          [x2, y1],
          [x1, y1],
        ];
      }
      const pts: Array<[number, number]> = [];
      const segs = 9;
      const corners: Array<[number, number, number, number]> = [
        [x1 + r, y2 - r, Math.PI, Math.PI * 0.5],
        [x2 - r, y2 - r, Math.PI * 0.5, 0],
        [x2 - r, y1 + r, 0, -Math.PI * 0.5],
        [x1 + r, y1 + r, -Math.PI * 0.5, -Math.PI],
      ];
      for (const [ccx, ccy, a0, a1] of corners) {
        for (let si = 0; si <= segs; si++) {
          const a = a0 + ((a1 - a0) * si) / segs;
          pts.push([ccx + Math.cos(a) * r, ccy + Math.sin(a) * r]);
        }
      }
      return pts;
    };

    // 3. Soft studio floor contact shadow
    const [blX, blY] = project(0, 0, -T);
    const [brX, brY] = project(W, 0, 0);
    const footCx = (blX + brX) * 0.5;
    const footCy = Math.max(blY, brY) + 4;
    const footRx = Math.max(40, Math.abs(brX - blX) * 0.72);
    const shGrad = ctx.createRadialGradient(footCx, footCy, 6, footCx, footCy + 2, footRx);
    shGrad.addColorStop(0, "rgba(0,0,0,0.72)");
    shGrad.addColorStop(0.55, "rgba(0,0,0,0.28)");
    shGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.ellipse(footCx, footCy + 2, footRx, 14 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4. Outer 3D Thickness Faces (backface-culled by yaw/pitch)
    const sideEdgeDepth = Math.max(T, 22);
    if (yawDeg < -0.5) {
      drawPoly(
        [
          [W, H, 0],
          [W, H, -sideEdgeDepth],
          [W, 0, -sideEdgeDepth],
          [W, 0, 0],
        ],
        finish.darkHex,
        "rgba(255,255,255,0.08)"
      );
    } else if (yawDeg > 0.5) {
      drawPoly(
        [
          [0, H, -sideEdgeDepth],
          [0, H, 0],
          [0, 0, 0],
          [0, 0, -sideEdgeDepth],
        ],
        finish.darkHex,
        "rgba(255,255,255,0.08)"
      );
    }
    if (pitchDeg > 0.5) {
      drawPoly(
        [
          [0, H, -sideEdgeDepth],
          [W, H, -sideEdgeDepth],
          [W, H, 0],
          [0, H, 0],
        ],
        finish.lightHex,
        "rgba(255,255,255,0.12)"
      );
    } else if (pitchDeg < -0.5) {
      drawPoly(
        [
          [0, 0, 0],
          [W, 0, 0],
          [W, 0, -sideEdgeDepth],
          [0, 0, -sideEdgeDepth],
        ],
        finish.grooveHex,
        "rgba(255,255,255,0.06)"
      );
    }

    // 5 & 6. Perspective-Correct PBR Normal-Mapped Relief Door Surface (10×16 subdivided textured mesh)
    const drawTexturedTriangle = (
      img: HTMLCanvasElement,
      x0: number, y0: number, u0: number, v0: number,
      x1: number, y1: number, u1: number, v1: number,
      x2: number, y2: number, u2: number, v2: number
    ) => {
      const det = u0 * (v1 - v2) + u1 * (v2 - v0) + u2 * (v0 - v1);
      if (Math.abs(det) < 1e-6) return;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.clip();

      const m11 = (x0 * (v1 - v2) + x1 * (v2 - v0) + x2 * (v0 - v1)) / det;
      const m12 = (x0 * (u2 - u1) + x1 * (u0 - u2) + x2 * (u1 - u0)) / det;
      const m13 = (x0 * (u1 * v2 - u2 * v1) + x1 * (u2 * v0 - u0 * v2) + x2 * (u0 * v1 - u1 * v0)) / det;
      const m21 = (y0 * (v1 - v2) + y1 * (v2 - v0) + y2 * (v0 - v1)) / det;
      const m22 = (y0 * (u2 - u1) + y1 * (u0 - u2) + y2 * (u1 - u0)) / det;
      const m23 = (y0 * (u1 * v2 - u2 * v1) + y1 * (u2 * v0 - u0 * v2) + y2 * (u0 * v1 - u1 * v0)) / det;

      ctx.transform(m11, m21, m12, m22, m13, m23);
      ctx.drawImage(img, 0, 0);
      ctx.restore();
    };

    if (reliefTextureCanvas) {
      const cols = 10;
      const rows = 14;
      const tw = reliefTextureCanvas.width;
      const th = reliefTextureCanvas.height;
      // Pre-project grid vertices
      const grid: Array<Array<[number, number, number, number]>> = [];
      for (let r = 0; r <= rows; r++) {
        const rowArr: Array<[number, number, number, number]> = [];
        const vFrac = r / rows;
        const yMm = H * (1 - vFrac);
        const vPx = vFrac * th;
        for (let c = 0; c <= cols; c++) {
          const uFrac = c / cols;
          const xMm = W * uFrac;
          const uPx = uFrac * tw;
          const [sx, sy] = project(xMm, yMm, 0);
          rowArr.push([sx, sy, uPx, vPx]);
        }
        grid.push(rowArr);
      }

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const p00 = grid[r][c];
          const p10 = grid[r][c + 1];
          const p11 = grid[r + 1][c + 1];
          const p01 = grid[r + 1][c];
          drawTexturedTriangle(
            reliefTextureCanvas,
            p00[0], p00[1], p00[2], p00[3],
            p10[0], p10[1], p10[2], p10[3],
            p11[0], p11[1], p11[2], p11[3]
          );
          drawTexturedTriangle(
            reliefTextureCanvas,
            p00[0], p00[1], p00[2], p00[3],
            p11[0], p11[1], p11[2], p11[3],
            p01[0], p01[1], p01[2], p01[3]
          );
        }
      }
      // Crisp outer bevel border
      drawPoly(
        [
          [0, H, 0],
          [W, H, 0],
          [W, 0, 0],
          [0, 0, 0],
        ],
        "rgba(0,0,0,0)",
        "rgba(255,255,255,0.16)",
        1
      );
    }

    const hW = Math.max(16, W * 0.032);
    const hH = Math.min(210, H * 0.13);
    const hX = W - Math.max(42, W * 0.095);
    const hY = H * 0.46;
    let zoneCoversHandleArea = false;
    for (const z of zones) {
      if (z.xMm < hX + hW + 10 && z.xMm + z.widthMm > hX - 28 && z.yMm < hY + hH + 10 && z.yMm + z.heightMm > hY - 10) {
        if (z.widthMm < W * 0.5 && z.heightMm < H * 0.4) {
          zoneCoversHandleArea = true;
        }
      }
    }

    // 7. Show modern architectural handle only when a recessed handle/cove isn't already occupying that exact spot
    if (!zoneCoversHandleArea) {
      drawPoly(
        [
          [hX, hY + hH, 1],
          [hX + hW, hY + hH, 1],
          [hX + hW, hY, 1],
          [hX, hY, 1],
        ],
        "#1E1B18",
        "rgba(255,255,255,0.18)",
        0.8
      );
      drawPoly(
        [
          [hX - 24, hY + hH * 0.56, 14],
          [hX + hW * 0.65, hY + hH * 0.56, 14],
          [hX + hW * 0.65, hY + hH * 0.44, 14],
          [hX - 24, hY + hH * 0.44, 14],
        ],
        "#2C2723",
        "rgba(255,255,255,0.22)",
        0.8
      );
    }
  }, [doorWidthMm, doorHeightMm, thicknessMm, zones, finish, orbit, reliefTextureCanvas]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-[260px] overflow-hidden select-none cursor-grab active:cursor-grabbing"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("button")) return;
        dragRef.current = {
          active: true,
          startX: e.clientX,
          startY: e.clientY,
          startYaw: orbit.yawDeg,
          startPitch: orbit.pitchDeg,
        };
        (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        const dx = e.clientX - dragRef.current.startX;
        const dy = e.clientY - dragRef.current.startY;
        setOrbit((prev) => ({
          ...prev,
          yawDeg: Math.max(-72, Math.min(72, dragRef.current.startYaw + dx * 0.35)),
          pitchDeg: Math.max(-32, Math.min(32, dragRef.current.startPitch + dy * 0.25)),
        }));
      }}
      onPointerUp={(e) => {
        if (dragRef.current.active) {
          dragRef.current.active = false;
          try {
            (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
          } catch {}
        }
      }}

    >
      <div className="absolute top-2.5 left-3 z-10 text-[10.5px] font-bold tracking-wider uppercase text-slate-400 pointer-events-none">
        3D GERÇEKÇİ RENDER GÖRÜNÜMÜ
      </div>

      {/* Interactive Zoom & Orbit Reset Toolbar */}
      <div className="absolute top-2 right-2.5 z-10 flex items-center gap-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 px-1.5 py-0.5 text-[10.5px] text-slate-200">
        <button
          type="button"
          title="Uzaklaştır"
          onClick={() => setOrbit((p) => ({ ...p, zoom: Math.max(0.65, Number((p.zoom - 0.2).toFixed(2))) }))}
          className="w-6 h-6 rounded-full hover:bg-white/15 font-bold cursor-pointer"
        >
          −
        </button>
        <span className="font-mono px-1 text-[10px] text-sky-300">{Math.round(orbit.zoom * 100)}%</span>
        <button
          type="button"
          title="Yakınlaştır"
          onClick={() => setOrbit((p) => ({ ...p, zoom: Math.min(2.8, Number((p.zoom + 0.2).toFixed(2))) }))}
          className="w-6 h-6 rounded-full hover:bg-white/15 font-bold cursor-pointer"
        >
          +
        </button>
        <span className="w-px h-3.5 bg-white/15 mx-0.5" />
        <button
          type="button"
          title="Açıyı ve Yakınlaştırmayı Sıfırla"
          onClick={() => setOrbit({ yawDeg: -14, pitchDeg: 4, zoom: 1 })}
          className="px-1.5 h-6 rounded-full hover:bg-white/15 text-[10px] font-semibold cursor-pointer"
        >
          ↺
        </button>
      </div>

      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-10 px-2.5 py-0.5 rounded-full bg-black/50 border border-white/10 text-[10px] text-slate-400 pointer-events-none whitespace-nowrap">
        Sürükle: Döndür ({Math.round(orbit.yawDeg)}°) • Tekerlek: Yakınlaştır
      </div>

      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
};

interface StudioNumericInputProps {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  allowDecimal?: boolean;
  onCommit: (nextVal: number) => void;
  className?: string;
}

const StudioNumericInput: React.FC<StudioNumericInputProps> = ({
  value,
  min = 0,
  max = 9999,
  step = 1,
  allowDecimal = false,
  onCommit,
  className = "w-full h-9 px-2.5 rounded-xl bg-[#151D2B] border border-slate-700/80 text-xs font-mono text-white focus:outline-none focus:border-sky-400",
}) => {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState<string>(String(value));

  useEffect(() => {
    if (!focused) {
      setDraft(String(value));
    }
  }, [value, focused]);

  const clampVal = (n: number) => {
    const clamped = Math.max(min, Math.min(max, n));
    return allowDecimal ? Math.round(clamped * 10) / 10 : Math.round(clamped);
  };

  const commitDraft = (raw: string) => {
    const normalized = raw.replace(",", ".").trim();
    if (normalized === "" || normalized === "." || normalized === "-") {
      setDraft(String(value));
      return;
    }
    const parsed = Number(normalized);
    if (!Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const next = clampVal(parsed);
    onCommit(next);
    setDraft(String(next));
  };

  return (
    <input
      type="text"
      inputMode={allowDecimal ? "decimal" : "numeric"}
      value={focused ? draft : String(value)}
      onFocus={(e) => {
        setFocused(true);
        setDraft(String(value));
        const target = e.currentTarget;
        requestAnimationFrame(() => target.select());
      }}
      onChange={(e) => {
        const raw = e.target.value;
        const pattern = allowDecimal ? /^[0-9]*[.,]?[0-9]*$/ : /^[0-9]*$/;
        if (!pattern.test(raw)) return;
        setDraft(raw);
        const normalized = raw.replace(",", ".").trim();
        if (normalized !== "" && normalized !== ".") {
          const parsed = Number(normalized);
          if (Number.isFinite(parsed) && parsed >= min && parsed <= max) {
            onCommit(allowDecimal ? Math.round(parsed * 10) / 10 : Math.round(parsed));
          }
        }
      }}
      onBlur={() => {
        setFocused(false);
        commitDraft(draft);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          commitDraft(draft);
          e.currentTarget.blur();
        } else if (e.key === "Escape") {
          setDraft(String(value));
          setFocused(false);
          e.currentTarget.blur();
        } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          const base = Number(draft.replace(",", "."));
          const curr = Number.isFinite(base) ? base : value;
          const next = clampVal(curr + (e.key === "ArrowUp" ? step : -step));
          onCommit(next);
          setDraft(String(next));
        }
      }}
      className={className}
    />
  );
};

interface PremiumDropdownOption<T extends string | number> {
  value: T;
  label: string;
  badge?: string;
}

function StudioPremiumDropdown<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: Array<PremiumDropdownOption<T>>;
  onChange: (val: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const current = options.find((o) => o.value === value) || options[0];

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full h-9 px-2.5 rounded-xl bg-gradient-to-b from-[#1A2436] to-[#131B29] border text-xs font-medium text-white flex items-center justify-between gap-1.5 transition cursor-pointer ${
          open
            ? "border-sky-400 shadow-[0_0_14px_rgba(56,189,248,0.22)]"
            : "border-slate-700/80 hover:border-slate-500/80"
        }`}
      >
        <span className="truncate font-mono text-[11.5px]">{current?.label}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${open ? "rotate-180 text-sky-300" : ""}`} />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 z-40 rounded-xl bg-[#111927]/98 backdrop-blur-xl border border-slate-600/70 shadow-[0_18px_42px_rgba(0,0,0,0.75)] py-1 overflow-hidden">
          {options.map((opt) => {
            const isSel = opt.value === value;
            return (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full px-2.5 py-2 text-left text-[11.5px] flex items-center justify-between gap-2 transition cursor-pointer ${
                  isSel
                    ? "bg-sky-500/18 text-sky-200 font-semibold"
                    : "text-slate-200 hover:bg-white/[0.06]"
                }`}
              >
                <div className="min-w-0 flex items-center gap-1.5">
                  <span className="truncate">{opt.label}</span>
                  {opt.badge && (
                    <span className="px-1.5 py-0.5 rounded-md bg-white/[0.07] text-[9.5px] font-mono text-slate-400 shrink-0">
                      {opt.badge}
                    </span>
                  )}
                </div>
                {isSel && <Check className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const StudioToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  sublabel?: string;
}> = ({ checked, onChange, label, sublabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[#131B29]/90 hover:bg-[#182234] border border-slate-700/70 text-left transition cursor-pointer"
  >
    <div className="min-w-0">
      <div className="text-[11px] font-semibold text-slate-100 leading-tight">{label}</div>
      {sublabel && <div className="text-[9.5px] text-slate-400 mt-0.5 leading-snug">{sublabel}</div>}
    </div>
    <span
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 border ${
        checked
          ? "bg-sky-500 border-sky-300/70 shadow-[0_0_12px_rgba(56,189,248,0.45)]"
          : "bg-slate-800 border-slate-600/80"
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform duration-200 ${
          checked ? "translate-x-[18px]" : "translate-x-[2px]"
        }`}
      />
    </span>
  </button>
);

export const CustomDoorSketchEditor: React.FC<CustomDoorSketchEditorProps> = ({
  defaultTarget = "door",
  initialZones,
  initialRouterBitId = "bit_ball_r6_d12",
  initialDoorWidthMm = 796,
  initialDoorHeightMm = 2116,
  onSave,
  onCancel,
}) => {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const [doorWidthMm, setDoorWidthMm] = useState<number>(
    defaultTarget === "drawer" ? Math.max(400, initialDoorWidthMm) : Math.max(300, initialDoorWidthMm)
  );
  const [doorHeightMm, setDoorHeightMm] = useState<number>(
    defaultTarget === "drawer" ? 264 : Math.max(240, initialDoorHeightMm)
  );
  const [thicknessMm, setThicknessMm] = useState<number>(18);
  const [presetLabel, setPresetLabel] = useState<string>("Oluklu Çıta R6");
  const [activeBitId, setActiveBitId] = useState<CncRouterBitProfileId>(initialRouterBitId);
  const [finishId, setFinishId] = useState<string>("walnut_natural");
  const [rightTab, setRightTab] = useState<"dimensions" | "templates" | "audit">("templates");
  const [templateQuery, setTemplateQuery] = useState<string>("");
  const [templateCat, setTemplateCat] = useState<"all" | "fluted" | "framed" | "recess">("all");
  const [activePresetId, setActivePresetId] = useState<string>("preset_add_fluted_slats");
  const [keepStileMargin, setKeepStileMargin] = useState<boolean>(true);

  const [zones, setZones] = useState<DoorSurfaceMillingZone[]>(() => {
    if (initialZones && initialZones.length > 0) {
      return initialZones.map((z) => ({ ...z }));
    }
    const defTpl =
      DOOR_SURFACE_PRESET_TEMPLATES.find((t) => t.id === "preset_add_fluted_slats") ||
      DOOR_SURFACE_PRESET_TEMPLATES[0];
    return defTpl ? defTpl.buildZones(initialDoorWidthMm, initialDoorHeightMm, 18) : [];
  });

  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(() => zones[0]?.id ?? null);
  const [sectionYMm, setSectionYMm] = useState<number>(() => Math.round(doorHeightMm * 0.5));
  const [draggingSectionLine, setDraggingSectionLine] = useState<boolean>(false);
  const [cadTool, setCadTool] = useState<"select" | "draw_recess" | "draw_cove" | "draw_frame">("select");
  const [snap5mm, setSnap5mm] = useState<boolean>(true);
  const [showSafetyOverlay, setShowSafetyOverlay] = useState<boolean>(true);
  const [cadInteraction, setCadInteraction] = useState<
    | {
        mode: "draw";
        kind: "recess_pocket" | "cove_depression" | "frame_groove";
        startXMm: number;
        startYMm: number;
        currXMm: number;
        currYMm: number;
      }
    | {
        mode: "move";
        zoneId: string;
        pointerStartXMm: number;
        pointerStartYMm: number;
        origXMm: number;
        origYMm: number;
        origWMm: number;
        origHMm: number;
      }
    | {
        mode: "resize_tl" | "resize_tr" | "resize_bl" | "resize_br";
        zoneId: string;
        origXMm: number;
        origYMm: number;
        origWMm: number;
        origHMm: number;
      }
    | {
        mode: "fillet";
        zoneId: string;
        origXMm: number;
        origYMm: number;
        origWMm: number;
        origHMm: number;
      }
    | null
  >(null);
  const [snapAxisGuide, setSnapAxisGuide] = useState<{ cx: boolean; cy: boolean }>({ cx: false, cy: false });
  const cadSvgRef = useRef<SVGSVGElement | null>(null);

  const activeFinish = useMemo(
    () => WOOD_FINISH_OPTIONS.find((f) => f.id === finishId) || WOOD_FINISH_OPTIONS[0],
    [finishId]
  );
  const activeBit = useMemo(() => getCncRouterBitById(activeBitId), [activeBitId]);
  const selectedZone = useMemo(
    () => zones.find((z) => z.id === selectedZoneId) || zones[0] || null,
    [zones, selectedZoneId]
  );

  useEffect(() => {
    if (selectedZone?.routerBitId) {
      setActiveBitId(selectedZone.routerBitId);
    }
  }, [selectedZone?.id, selectedZone?.routerBitId]);

  const audit = useMemo(
    () =>
      evaluateDoorSurfaceMillingEngineering({
        doorWidthMm,
        doorHeightMm,
        thicknessMm,
        zones,
        hasHingeCups: true,
      }),
    [doorWidthMm, doorHeightMm, thicknessMm, zones]
  );

  const sectionSlice = useMemo(
    () =>
      computeDoorCrossSectionSliceMm({
        doorWidthMm,
        doorHeightMm,
        thicknessMm,
        sliceYMm: sectionYMm,
        zones,
        sampleCount: 360,
      }),
    [doorWidthMm, doorHeightMm, thicknessMm, sectionYMm, zones]
  );

  const estimatedSurchargeEur = audit.estimatedCncCostEur;

  const applyPresetTemplate = (tplId: string) => {
    const tpl = DOOR_SURFACE_PRESET_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    const built = tpl.buildZones(doorWidthMm, doorHeightMm, thicknessMm);
    setActivePresetId(tpl.id);
    setPresetLabel(tpl.labelTr);
    setActiveBitId(tpl.defaultBitId);
    setZones(built);
    setSelectedZoneId(built[0]?.id ?? null);
  };

  const handleSelectBit = (bitId: CncRouterBitProfileId) => {
    setActiveBitId(bitId);
    const bit = getCncRouterBitById(bitId);
    setZones((prev) =>
      prev.map((z) =>
        selectedZone && z.id === selectedZone.id
          ? {
              ...z,
              routerBitId: bitId,
              depthMm: Math.min(z.depthMm, Math.max(2, bit.maxDepthMm)),
            }
          : z
      )
    );
  };

  const updateSelectedZone = (patch: Partial<DoorSurfaceMillingZone>) => {
    if (!selectedZone) return;
    setZones((prev) => prev.map((z) => (z.id === selectedZone.id ? { ...z, ...patch } : z)));
  };

  const addQuickZone = (kind: DoorSurfaceOperationKind, labelTr: string) => {
    const id = `zone_${Date.now().toString(36).slice(-5)}`;
    const margin = Math.min(60, Math.round(doorWidthMm * 0.08));
    const hostPocket = zones.find((z) => z.kind === "recess_pocket" && z.widthMm > 120 && z.heightMm > 120);
    const fluteX = hostPocket ? hostPocket.xMm + 12 : margin;
    const fluteY = hostPocket ? hostPocket.yMm + 12 : margin;
    const fluteSpanW = hostPocket ? Math.max(60, hostPocket.widthMm - 24) : Math.max(80, doorWidthMm - margin * 2);
    const fluteH = hostPocket ? Math.max(60, hostPocket.heightMm - 24) : Math.max(80, doorHeightMm - margin * 2);
    const newZone: DoorSurfaceMillingZone =
      kind === "linear_flute_array"
        ? {
            id,
            kind,
            label: labelTr,
            routerBitId: "bit_ball_r6_d12",
            xMm: fluteX,
            yMm: fluteY,
            widthMm: 12,
            heightMm: fluteH,
            depthMm: hostPocket ? 3.5 : 4.5,
            cornerRadiusMm: 4,
            repeatCount: Math.max(3, Math.floor(fluteSpanW / 28)),
            repeatAxis: "x",
            pitchMm: 28,
            clearPocketInterior: true,
          }
        : {
            id,
            kind,
            label: labelTr,
            routerBitId: activeBitId,
            xMm: margin,
            yMm: margin,
            widthMm: Math.max(80, doorWidthMm - margin * 2),
            heightMm: Math.max(80, doorHeightMm - margin * 2),
            depthMm: kind === "cove_depression" ? 6 : 5,
            cornerRadiusMm: kind === "cove_depression" ? 28 : 8,
            repeatCount: 1,
            repeatAxis: "x",
            clearPocketInterior: kind !== "frame_groove",
          };
    setZones((prev) => [...prev, newZone]);
    setSelectedZoneId(id);
    setRightTab("dimensions");
  };

  const filteredPresets = useMemo(() => {
    const q = templateQuery.trim().toLowerCase();
    return DOOR_SURFACE_PRESET_TEMPLATES.filter((t) => {
      if (templateCat === "fluted" && !/oluk|fuga|çita|çizgi|balıksırtı|fluted|slat|groove/i.test(`${t.labelTr} ${t.id}`)) {
        return false;
      }
      if (templateCat === "framed" && !/çerçeve|shaker|göbek|klasik|art deco|frame|ogee|step/i.test(`${t.labelTr} ${t.id}`)) {
        return false;
      }
      if (templateCat === "recess" && !/çukur|girinti|kapsül|kulp|kemer|cove|dish|recess|j_pull|arch/i.test(`${t.labelTr} ${t.id}`)) {
        return false;
      }
      if (!q) return true;
      return `${t.labelTr} ${t.subtitleTr} ${t.defaultBitId}`.toLowerCase().includes(q);
    });
  }, [templateQuery, templateCat]);

  const handleSave = () => {
    onSave({
      id: `custom_surface_${Date.now().toString(36)}`,
      label: presetLabel.trim() || "Özel CNC Kapak Yüzeyi",
      target: defaultTarget,
      baseProfile: "flat_slab",
      surfaceMillingZones: zones.map((z) => ({ ...z })),
      activeRouterBitId: activeBitId,
      thicknessMm,
      surfaceFinishId: finishId,
      surfacePattern: "fluted",
      edgeTreatment: "matte_lacquer",
    });
  };

  // Build SVG path for the MDF Cross-Section A–A wood strip
  const sectionSvgPath = useMemo(() => {
    if (!sectionSlice || sectionSlice.length < 2) return "";
    const viewW = 900;
    const viewH = 56;
    const mapX = (xMm: number) => (xMm / Math.max(1, doorWidthMm)) * viewW;
    const mapY = (zMm: number) => viewH - (Math.max(0, Math.min(thicknessMm, zMm)) / Math.max(1, thicknessMm)) * viewH;
    const topStr = sectionSlice.map((pt, i) => `${i === 0 ? "M" : "L"} ${mapX(pt.xMm).toFixed(1)} ${mapY(pt.frontYMm).toFixed(1)}`).join(" ");
    return `${topStr} L ${viewW} ${viewH} L 0 ${viewH} Z`;
  }, [sectionSlice, doorWidthMm, thicknessMm]);

  if (!mounted) return null;

  // 2B CAD viewport coordinates
  const cadPadX = 64;
  const cadPadY = 44;
  const cadViewW = 420;
  const cadViewH = 440;
  const cadScale = Math.min(
    (cadViewW - cadPadX * 2) / Math.max(180, doorWidthMm),
    (cadViewH - cadPadY * 2) / Math.max(180, doorHeightMm)
  );
  const cadDoorW = doorWidthMm * cadScale;
  const cadDoorH = doorHeightMm * cadScale;
  const cadX0 = (cadViewW - cadDoorW) / 2;
  const cadY0 = (cadViewH - cadDoorH) / 2;
  const cadSectionY = cadY0 + (1 - Math.max(0, Math.min(1, sectionYMm / Math.max(1, doorHeightMm)))) * cadDoorH;

  const snapMm = (val: number) => (snap5mm ? Math.round(val / 5) * 5 : Math.round(val));

  const getDoorMmFromClient = (clientX: number, clientY: number): { xMm: number; yMm: number } | null => {
    const svg = cadSvgRef.current;
    if (!svg) return null;
    let svgX = 0;
    let svgY = 0;
    const ctm = svg.getScreenCTM();
    if (ctm) {
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const localPt = pt.matrixTransform(ctm.inverse());
      svgX = localPt.x;
      svgY = localPt.y;
    } else {
      const rect = svg.getBoundingClientRect();
      svgX = ((clientX - rect.left) / Math.max(1, rect.width)) * cadViewW;
      svgY = ((clientY - rect.top) / Math.max(1, rect.height)) * cadViewH;
    }
    const rawX = (svgX - cadX0) / Math.max(0.001, cadScale);
    const rawY = doorHeightMm - (svgY - cadY0) / Math.max(0.001, cadScale);
    return {
      xMm: Math.max(0, Math.min(doorWidthMm, rawX)),
      yMm: Math.max(0, Math.min(doorHeightMm, rawY)),
    };
  };

  const validateZoneParametric = (z: {
    xMm: number;
    yMm: number;
    widthMm: number;
    heightMm: number;
    depthMm: number;
  }) => {
    const leftMargin = z.xMm;
    const rightMargin = doorWidthMm - (z.xMm + z.widthMm);
    const bottomMargin = z.yMm;
    const topMargin = doorHeightMm - (z.yMm + z.heightMm);
    const minEdge = Math.min(leftMargin, rightMargin, bottomMargin, topMargin);
    const remainingWeb = thicknessMm - z.depthMm;
    const reasons: string[] = [];
    let status: "ok" | "warn" | "error" = "ok";

    if (remainingWeb < 4.5) {
      status = "error";
      reasons.push(`Arka et ${remainingWeb.toFixed(1)} mm (< 4.5 mm)`);
    }
    if (z.depthMm > 5 && (leftMargin < 58 || rightMargin < 58)) {
      if (status !== "error") status = "warn";
      reasons.push("Menteşe tası (58 mm) çakışması");
    }
    if (minEdge < 18) {
      if (status !== "error") status = "warn";
      reasons.push(`Kenar seren payı ${Math.max(0, Math.round(minEdge))} mm (< 18 mm)`);
    }
    if (z.widthMm < 24 || z.heightMm < 24) {
      if (status !== "error") status = "warn";
      reasons.push("Min. 24×24 mm");
    }
    return { status, reasons, minEdge, remainingWeb };
  };

  const updateSectionFromPointer = (clientY: number) => {
    const pt = getDoorMmFromClient(0, clientY);
    if (!pt) return;
    const nextY = Math.round(Math.max(20, Math.min(doorHeightMm - 20, pt.yMm)));
    setSectionYMm(nextY);
  };

  const handleCadSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (cadTool === "select") return;
    const pt = getDoorMmFromClient(e.clientX, e.clientY);
    if (!pt) return;
    const sx = snapMm(pt.xMm);
    const sy = snapMm(pt.yMm);
    const kind =
      cadTool === "draw_recess"
        ? "recess_pocket"
        : cadTool === "draw_cove"
        ? "cove_depression"
        : "frame_groove";
    setCadInteraction({
      mode: "draw",
      kind,
      startXMm: sx,
      startYMm: sy,
      currXMm: sx,
      currYMm: sy,
    });
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const handleCadPointerMove = (clientX: number, clientY: number) => {
    if (!cadInteraction) return;
    const pt = getDoorMmFromClient(clientX, clientY);
    if (!pt) return;
    const cx = snapMm(pt.xMm);
    const cy = snapMm(pt.yMm);

    if (cadInteraction.mode === "draw") {
      setCadInteraction((prev) =>
        prev && prev.mode === "draw" ? { ...prev, currXMm: cx, currYMm: cy } : prev
      );
      return;
    }

    if (cadInteraction.mode === "fillet") {
      const topY = cadInteraction.origYMm + cadInteraction.origHMm;
      const dxFromCorner = Math.max(0, pt.xMm - cadInteraction.origXMm);
      const dyFromCorner = Math.max(0, topY - pt.yMm);
      const maxR = Math.floor(Math.min(cadInteraction.origWMm, cadInteraction.origHMm) * 0.5);
      const nextR = Math.max(0, Math.min(maxR, snapMm(Math.max(dxFromCorner, dyFromCorner))));
      setZones((prev) =>
        prev.map((z) => (z.id === cadInteraction.zoneId ? { ...z, cornerRadiusMm: nextR } : z))
      );
      return;
    }

    if (cadInteraction.mode === "move") {
      const dx = cx - cadInteraction.pointerStartXMm;
      const dy = cy - cadInteraction.pointerStartYMm;
      let nextX = Math.max(
        0,
        Math.min(doorWidthMm - cadInteraction.origWMm, snapMm(cadInteraction.origXMm + dx))
      );
      let nextY = Math.max(
        0,
        Math.min(doorHeightMm - cadInteraction.origHMm, snapMm(cadInteraction.origYMm + dy))
      );
      // Soft center-axis magnetic snap (like Fusion 360 / Shapr3D)
      const centeredX = (doorWidthMm - cadInteraction.origWMm) * 0.5;
      const centeredY = (doorHeightMm - cadInteraction.origHMm) * 0.5;
      const snappedCx = Math.abs(nextX - centeredX) <= 8;
      const snappedCy = Math.abs(nextY - centeredY) <= 8;
      if (snappedCx) nextX = Math.round(centeredX);
      if (snappedCy) nextY = Math.round(centeredY);
      setSnapAxisGuide({ cx: snappedCx, cy: snappedCy });
      setZones((prev) =>
        prev.map((z) => (z.id === cadInteraction.zoneId ? { ...z, xMm: nextX, yMm: nextY } : z))
      );
      return;
    }

    // Corner resize handles
    const minSize = 24;
    const origLeft = cadInteraction.origXMm;
    const origRight = cadInteraction.origXMm + cadInteraction.origWMm;
    const origBottom = cadInteraction.origYMm;
    const origTop = cadInteraction.origYMm + cadInteraction.origHMm;

    let nextLeft = origLeft;
    let nextRight = origRight;
    let nextBottom = origBottom;
    let nextTop = origTop;

    if (cadInteraction.mode === "resize_tl") {
      nextLeft = Math.max(0, Math.min(origRight - minSize, cx));
      nextTop = Math.min(doorHeightMm, Math.max(origBottom + minSize, cy));
    } else if (cadInteraction.mode === "resize_tr") {
      nextRight = Math.min(doorWidthMm, Math.max(origLeft + minSize, cx));
      nextTop = Math.min(doorHeightMm, Math.max(origBottom + minSize, cy));
    } else if (cadInteraction.mode === "resize_bl") {
      nextLeft = Math.max(0, Math.min(origRight - minSize, cx));
      nextBottom = Math.max(0, Math.min(origTop - minSize, cy));
    } else if (cadInteraction.mode === "resize_br") {
      nextRight = Math.min(doorWidthMm, Math.max(origLeft + minSize, cx));
      nextBottom = Math.max(0, Math.min(origTop - minSize, cy));
    }

    setZones((prev) =>
      prev.map((z) =>
        z.id === cadInteraction.zoneId
          ? {
              ...z,
              xMm: Math.round(nextLeft),
              yMm: Math.round(nextBottom),
              widthMm: Math.round(Math.max(minSize, nextRight - nextLeft)),
              heightMm: Math.round(Math.max(minSize, nextTop - nextBottom)),
            }
          : z
      )
    );
  };

  const handleCadPointerUp = () => {
    if (!cadInteraction) return;
    if (cadInteraction.mode === "draw") {
      const xMm = Math.min(cadInteraction.startXMm, cadInteraction.currXMm);
      const yMm = Math.min(cadInteraction.startYMm, cadInteraction.currYMm);
      const widthMm = Math.abs(cadInteraction.currXMm - cadInteraction.startXMm);
      const heightMm = Math.abs(cadInteraction.currYMm - cadInteraction.startYMm);
      if (widthMm >= 24 && heightMm >= 24) {
        const id = `zone_${Date.now().toString(36).slice(-5)}`;
        const isCove = cadInteraction.kind === "cove_depression";
        const isFrame = cadInteraction.kind === "frame_groove";
        const defaultDepth = Math.min(5, Math.max(2, thicknessMm - 5));
        const newZone: DoorSurfaceMillingZone = {
          id,
          kind: cadInteraction.kind,
          label: isCove ? "Elle Çukur" : isFrame ? "Elle Çerçeve Kanalı" : "Elle Girinti",
          routerBitId: isCove ? "bit_cove_r8_d20" : activeBitId,
          xMm: Math.round(xMm),
          yMm: Math.round(yMm),
          widthMm: Math.round(widthMm),
          heightMm: Math.round(heightMm),
          depthMm: defaultDepth,
          cornerRadiusMm: isCove ? Math.min(28, Math.round(Math.min(widthMm, heightMm) * 0.25)) : isFrame ? 4 : 6,
          repeatCount: 1,
          repeatAxis: "x",
          clearPocketInterior: !isFrame,
        };
        setZones((prev) => [...prev, newZone]);
        setSelectedZoneId(id);
        setRightTab("dimensions");
        setCadTool("select");
      }
    }
    setCadInteraction(null);
    setSnapAxisGuide({ cx: false, cy: false });
  };

  const clampSelectedZoneToSafeArea = () => {
    if (!selectedZone) return;
    const minSide = selectedZone.depthMm > 5 ? 60 : 20;
    const minVert = 20;
    const safeDepth = Math.min(selectedZone.depthMm, Math.max(2, Number((thicknessMm - 4.5).toFixed(1))));
    const maxW = Math.max(24, doorWidthMm - minSide * 2);
    const maxH = Math.max(24, doorHeightMm - minVert * 2);
    const nextW = Math.min(selectedZone.widthMm, maxW);
    const nextH = Math.min(selectedZone.heightMm, maxH);
    const nextX = Math.max(minSide, Math.min(doorWidthMm - minSide - nextW, selectedZone.xMm));
    const nextY = Math.max(minVert, Math.min(doorHeightMm - minVert - nextH, selectedZone.yMm));
    updateSelectedZone({
      xMm: Math.round(nextX),
      yMm: Math.round(nextY),
      widthMm: Math.round(nextW),
      heightMm: Math.round(nextH),
      depthMm: safeDepth,
    });
  };

  const selectedZoneCheck = selectedZone ? validateZoneParametric(selectedZone) : null;
  const draftRectMm =
    cadInteraction && cadInteraction.mode === "draw"
      ? {
          xMm: Math.min(cadInteraction.startXMm, cadInteraction.currXMm),
          yMm: Math.min(cadInteraction.startYMm, cadInteraction.currYMm),
          widthMm: Math.abs(cadInteraction.currXMm - cadInteraction.startXMm),
          heightMm: Math.abs(cadInteraction.currYMm - cadInteraction.startYMm),
          depthMm: Math.min(5, Math.max(2, thicknessMm - 5)),
        }
      : null;
  const draftRectCheck = draftRectMm ? validateZoneParametric(draftRectMm) : null;
  const activeDepthForOverlay = selectedZone?.depthMm ?? 5;

  const hasAuditWarn = !audit.ok || audit.severity !== 'ok' || audit.messagesTr.length > 0;

  return createPortal(
    <div
      data-testid="custom-door-surface-studio-modal"
      className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4"
      onPointerMove={(e) => {
        if (draggingSectionLine) updateSectionFromPointer(e.clientY);
        if (cadInteraction) handleCadPointerMove(e.clientX, e.clientY);
      }}
      onPointerUp={() => {
        if (draggingSectionLine) setDraggingSectionLine(false);
        if (cadInteraction) handleCadPointerUp();
      }}
    >
      <div className="w-full max-w-[1520px] h-[94dvh] max-h-[960px] rounded-2xl bg-[#0B1018] border border-slate-700/70 shadow-[0_32px_90px_rgba(0,0,0,0.85)] text-slate-100 flex flex-col overflow-hidden">
        {/* 1. TOP BAR: Title + 8 Metallic CNC Router Bit Cards + Cancel / Apply CTA */}
        <header className="shrink-0 bg-[#0F1520] border-b border-slate-800/90 px-4 py-2.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-3">
          <div className="min-w-0 shrink-0">
            <h2 className="text-[17px] sm:text-[19px] font-bold tracking-tight text-white leading-tight">
              Kapak Yüzey &amp; CNC Bıçak Stüdyosu
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              MODÜL 1/1 • Sancaktepe Fabrika • {doorWidthMm}×{doorHeightMm}×{thicknessMm} mm
            </p>
          </div>

          {/* Metallic CNC Router Bit Selector */}
          <div className="flex-1 min-w-0 overflow-x-auto no-scrollbar py-0.5">
            <div className="flex items-center justify-start lg:justify-center gap-1.5 w-max mx-auto">
              {CNC_ROUTER_BIT_LIBRARY.map((bit) => {
                const isActive = bit.id === activeBitId;
                return (
                  <button
                    key={bit.id}
                    type="button"
                    onClick={() => handleSelectBit(bit.id)}
                    title={`${bit.nameTr} — Ø${bit.diameterMm}mm · Maks. ${bit.maxDepthMm}mm`}
                    className={`relative px-2.5 py-1.5 rounded-xl border flex flex-col items-center justify-center min-w-[84px] transition cursor-pointer ${
                      isActive
                        ? "bg-sky-500/18 border-sky-400 shadow-[0_0_18px_rgba(56,189,248,0.32)] text-white"
                        : "bg-[#151C28] hover:bg-[#1C2636] border-slate-700/70 text-slate-300"
                    }`}
                  >
                    {isActive && (
                      <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-sky-400 text-slate-950 flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                    <RouterBitMetalIcon bit={bit} />
                    <span className="text-[10px] font-semibold mt-0.5 whitespace-nowrap">
                      {getShortBitLabel(bit)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onCancel}
              className="h-9 px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-slate-700/80 text-slate-200 text-xs font-semibold transition cursor-pointer"
            >
              Vazgeç
            </button>
            <button
              type="button"
              data-testid="door-surface-apply-btn"
              onClick={handleSave}
              className="h-9 px-4 rounded-xl bg-gradient-to-r from-[#38BDF8] via-[#60A5FA] to-[#F3BE7A] hover:brightness-110 text-slate-950 text-xs font-extrabold shadow-[0_0_24px_rgba(56,189,248,0.35)] transition cursor-pointer whitespace-nowrap"
            >
              Kapağa &amp; CNC Üretime Uygula
            </button>
          </div>
        </header>

        {/* 2. MAIN WORKSPACE: Left (2B CAD + 3D Render + Bottom Section A-A) | Right (3-Tab Inspector + Pinned CNC Audit) */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[1fr_340px] xl:grid-cols-[1fr_365px] overflow-hidden">
          {/* LEFT STAGE */}
          <div className="flex flex-col min-h-0 overflow-hidden bg-[#090E16]">
            {/* Dual 2B CAD + 3D Render Split */}
            <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-800/80 overflow-hidden">
              {/* 2B ORTOGRAFİK CAD GÖRÜNÜMÜ — ELLE PARAMETRİK ÇİZİM & DOĞRULAMA */}
              <div className="relative flex flex-col min-h-[260px] bg-[#090F18] overflow-hidden">
                {/* Top Interactive 2B CAD Drawing Toolbar */}
                <div className="shrink-0 z-10 flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 bg-[#0C1320]/95 border-b border-slate-800/80">
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: "select", label: "Seç / Taşı", title: "Bölge seç, sürükleyerek taşı veya köşelerden boyutlandır" },
                        { id: "draw_recess", label: "+ Girinti", title: "Kapak üzerinde sürükleyerek düz cep / girinti çiz" },
                        { id: "draw_cove", label: "+ Çukur", title: "Kapak üzerinde sürükleyerek kavisli çukur çiz" },
                        { id: "draw_frame", label: "+ Kanal", title: "Kapak üzerinde sürükleyerek çerçeve kanalı çiz" },
                      ] as const
                    ).map((tool) => {
                      const active = cadTool === tool.id;
                      return (
                        <button
                          key={tool.id}
                          type="button"
                          title={tool.title}
                          onClick={() => setCadTool(tool.id)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-semibold transition cursor-pointer border ${
                            active
                              ? "bg-sky-500/20 border-sky-400/80 text-sky-200 shadow-[0_0_12px_rgba(56,189,248,0.25)]"
                              : "bg-white/[0.03] hover:bg-white/[0.08] border-slate-700/70 text-slate-300"
                          }`}
                        >
                          {tool.id === "select" ? (
                            <MousePointer2 className="w-3 h-3" />
                          ) : (
                            <Square className="w-2.5 h-2.5" />
                          )}
                          <span>{tool.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1">
                    {selectedZone && (
                      <>
                        <button
                          type="button"
                          title="Seçili bölgeyi kapak merkezine ortala"
                          onClick={() =>
                            updateSelectedZone({
                              xMm: Math.max(0, Math.round((doorWidthMm - selectedZone.widthMm) * 0.5)),
                              yMm: Math.max(0, Math.round((doorHeightMm - selectedZone.heightMm) * 0.5)),
                            })
                          }
                          className="inline-flex items-center gap-1 px-1.5 py-1 rounded-lg text-[10px] font-semibold bg-white/[0.04] hover:bg-white/[0.10] border border-slate-700/70 text-slate-200 transition cursor-pointer"
                        >
                          <AlignCenterHorizontal className="w-3 h-3 text-sky-300" />
                          Ortala
                        </button>
                        <button
                          type="button"
                          title="Dikey eksene göre simetrik kopya (Aynala)"
                          onClick={() => {
                            const mirroredX = Math.max(0, Math.round(doorWidthMm - selectedZone.xMm - selectedZone.widthMm));
                            const copy: DoorSurfaceMillingZone = {
                              ...selectedZone,
                              id: `zone_${Date.now().toString(36).slice(-5)}`,
                              label: `${selectedZone.label || "Bölge"} (Simetri)`,
                              xMm: mirroredX,
                            };
                            setZones((prev) => [...prev, copy]);
                            setSelectedZoneId(copy.id);
                          }}
                          className="inline-flex items-center gap-1 px-1.5 py-1 rounded-lg text-[10px] font-semibold bg-white/[0.04] hover:bg-white/[0.10] border border-slate-700/70 text-slate-200 transition cursor-pointer"
                        >
                          <FlipHorizontal2 className="w-3 h-3 text-violet-300" />
                          Aynala
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      title="5 mm ızgaraya mıknatısla"
                      onClick={() => setSnap5mm((v) => !v)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold border transition cursor-pointer ${
                        snap5mm
                          ? "bg-emerald-500/15 border-emerald-400/60 text-emerald-300"
                          : "bg-white/[0.03] border-slate-700/70 text-slate-400"
                      }`}
                    >
                      <Magnet className="w-3 h-3" />
                      5mm
                    </button>
                    <button
                      type="button"
                      title="Ø35 mm menteşe tası (58 mm) ve 18 mm seren güvenlik sınırlarını göster"
                      onClick={() => setShowSafetyOverlay((v) => !v)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold border transition cursor-pointer ${
                        showSafetyOverlay
                          ? "bg-amber-500/15 border-amber-400/60 text-amber-300"
                          : "bg-white/[0.03] border-slate-700/70 text-slate-400"
                      }`}
                    >
                      <ShieldCheck className="w-3 h-3" />
                      CNC Sınır
                    </button>
                  </div>
                </div>

                <div className="relative flex-1 min-h-0">
                <svg
                  ref={cadSvgRef}
                  viewBox={`0 0 ${cadViewW} ${cadViewH}`}
                  onPointerDown={handleCadSvgPointerDown}
                  className={`w-full h-full select-none ${
                    cadTool === "select" ? "cursor-default" : "cursor-crosshair"
                  }`}
                >
                  <defs>
                    <pattern id="cadSmallGrid" width="16" height="16" patternUnits="userSpaceOnUse">
                      <path d="M 16 0 L 0 0 0 16" fill="none" stroke="rgba(56,189,248,0.06)" strokeWidth="0.7" />
                    </pattern>
                    <pattern id="cadBigGrid" width="64" height="64" patternUnits="userSpaceOnUse">
                      <rect width="64" height="64" fill="url(#cadSmallGrid)" />
                      <path d="M 64 0 L 0 0 0 64" fill="none" stroke="rgba(56,189,248,0.12)" strokeWidth="0.9" />
                    </pattern>
                    <pattern id="hingeDangerHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                      <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(251, 191, 36, 0.28)" strokeWidth="1.5" />
                    </pattern>
                  </defs>
                  <rect width={cadViewW} height={cadViewH} fill="url(#cadBigGrid)" />

                  {/* Top Width Dimension Line */}
                  <g stroke="#38BDF8" strokeWidth="0.85" fill="#7DD3FC" fontSize="9.5" fontFamily="monospace">
                    <line x1={cadX0} y1={cadY0 - 16} x2={cadX0 + cadDoorW} y2={cadY0 - 16} />
                    <line x1={cadX0} y1={cadY0 - 21} x2={cadX0} y2={cadY0 - 4} opacity="0.6" />
                    <line x1={cadX0 + cadDoorW} y1={cadY0 - 21} x2={cadX0 + cadDoorW} y2={cadY0 - 4} opacity="0.6" />
                    <rect x={cadViewW / 2 - 26} y={cadY0 - 23} width="52" height="13" fill="#090F18" stroke="none" />
                    <text x={cadViewW / 2} y={cadY0 - 13} textAnchor="middle" stroke="none">
                      {doorWidthMm} mm
                    </text>

                    {/* Right Height Dimension Line (offset cleanly away from section label A) */}
                    <line x1={cadX0 + cadDoorW + 22} y1={cadY0} x2={cadX0 + cadDoorW + 22} y2={cadY0 + cadDoorH} />
                    <line x1={cadX0 + cadDoorW + 4} y1={cadY0} x2={cadX0 + cadDoorW + 28} y2={cadY0} opacity="0.6" />
                    <line x1={cadX0 + cadDoorW + 4} y1={cadY0 + cadDoorH} x2={cadX0 + cadDoorW + 28} y2={cadY0 + cadDoorH} opacity="0.6" />
                    <g transform={`translate(${cadX0 + cadDoorW + 22} ${cadY0 + cadDoorH * 0.28}) rotate(-90)`}>
                      <rect x="-28" y="-8" width="56" height="15" rx="3" fill="#090F18" stroke="none" />
                      <text x="0" y="3.5" textAnchor="middle" stroke="none">
                        {doorHeightMm} mm
                      </text>
                    </g>
                  </g>

                  {/* Door Outer Outline */}
                  <rect
                    x={cadX0}
                    y={cadY0}
                    width={cadDoorW}
                    height={cadDoorH}
                    fill="rgba(30, 41, 59, 0.38)"
                    stroke="#94A3B8"
                    strokeWidth="1.2"
                  />

                  {/* Parametric CNC Safety Overlay: 18 mm Min Stile + 58 mm Ø35 Hinge-Cup Restricted Zone */}
                  {showSafetyOverlay && (
                    <g className="pointer-events-none">
                      {/* 18 mm Minimum Stile Margin Perimeter */}
                      {doorWidthMm > 40 && doorHeightMm > 40 && (
                        <rect
                          x={cadX0 + 18 * cadScale}
                          y={cadY0 + 18 * cadScale}
                          width={Math.max(0, (doorWidthMm - 36) * cadScale)}
                          height={Math.max(0, (doorHeightMm - 36) * cadScale)}
                          fill="none"
                          stroke="rgba(52, 211, 153, 0.35)"
                          strokeWidth="0.7"
                          strokeDasharray="3 3"
                        />
                      )}
                      {/* 58 mm Hinge-Cup Clearance Strips (Left & Right) */}
                      {doorWidthMm > 140 && (
                        <>
                          <rect
                            x={cadX0}
                            y={cadY0}
                            width={58 * cadScale}
                            height={cadDoorH}
                            fill={activeDepthForOverlay > 5 ? "url(#hingeDangerHatch)" : "rgba(251, 191, 36, 0.04)"}
                            stroke={activeDepthForOverlay > 5 ? "rgba(251, 191, 36, 0.55)" : "rgba(251, 191, 36, 0.22)"}
                            strokeWidth="0.65"
                            strokeDasharray="3 2"
                          />
                          <rect
                            x={cadX0 + (doorWidthMm - 58) * cadScale}
                            y={cadY0}
                            width={58 * cadScale}
                            height={cadDoorH}
                            fill={activeDepthForOverlay > 5 ? "url(#hingeDangerHatch)" : "rgba(251, 191, 36, 0.04)"}
                            stroke={activeDepthForOverlay > 5 ? "rgba(251, 191, 36, 0.55)" : "rgba(251, 191, 36, 0.22)"}
                            strokeWidth="0.65"
                            strokeDasharray="3 2"
                          />
                        </>
                      )}
                    </g>
                  )}

                  {/* Ø35 mm Hinge Cup Reference Circles */}
                  {[
                    [cadX0 + 22 * cadScale, cadY0 + 100 * cadScale],
                    [cadX0 + 22 * cadScale, cadY0 + cadDoorH - 100 * cadScale],
                    [cadX0 + cadDoorW - 22 * cadScale, cadY0 + 100 * cadScale],
                    [cadX0 + cadDoorW - 22 * cadScale, cadY0 + cadDoorH - 100 * cadScale],
                  ].map(([hx, hy], hi) => (
                    <g key={hi} stroke="#38BDF8" strokeWidth="0.8" fill="rgba(56,189,248,0.14)" className="pointer-events-none">
                      <circle cx={hx} cy={hy} r={Math.max(3, 17.5 * cadScale)} />
                      <line x1={hx - 4} y1={hy} x2={hx + 4} y2={hy} />
                      <line x1={hx} y1={hy - 4} x2={hx} y2={hy + 4} />
                    </g>
                  ))}

                  {/* Milling Zones in 2B CAD (Selectable, Draggable, Resizable with Live Parametric Color) */}
                  {zones.map((z) => {
                    const isSel = selectedZone?.id === z.id;
                    const zCheck = validateZoneParametric(z);
                    const strokeColor =
                      zCheck.status === "error"
                        ? "#F87171"
                        : zCheck.status === "warn"
                        ? "#FBBF24"
                        : isSel
                        ? "#38BDF8"
                        : "#94A3B8";
                    const fillColor =
                      zCheck.status === "error"
                        ? "rgba(248, 113, 113, 0.20)"
                        : zCheck.status === "warn"
                        ? "rgba(251, 191, 36, 0.16)"
                        : isSel
                        ? "rgba(56, 189, 248, 0.18)"
                        : "rgba(148, 163, 184, 0.10)";
                    const reps = Math.max(1, Math.min(48, z.repeatCount || 1));
                    const axis = z.repeatAxis || "x";
                    const pitch = z.pitchMm || (axis === "x" ? z.widthMm * 2 : z.heightMm * 2);

                    const primaryRx = cadX0 + z.xMm * cadScale;
                    const primaryRy = cadY0 + (doorHeightMm - z.yMm - z.heightMm) * cadScale;
                    const primaryRw = z.widthMm * cadScale;
                    const primaryRh = z.heightMm * cadScale;

                    return (
                      <g
                        key={z.id}
                        onPointerDown={(e) => {
                          if (cadTool !== "select") return;
                          e.stopPropagation();
                          setSelectedZoneId(z.id);
                          const pt = getDoorMmFromClient(e.clientX, e.clientY);
                          if (!pt) return;
                          setCadInteraction({
                            mode: "move",
                            zoneId: z.id,
                            pointerStartXMm: snapMm(pt.xMm),
                            pointerStartYMm: snapMm(pt.yMm),
                            origXMm: z.xMm,
                            origYMm: z.yMm,
                            origWMm: z.widthMm,
                            origHMm: z.heightMm,
                          });
                        }}
                        className={cadTool === "select" ? "cursor-move" : "pointer-events-none"}
                      >
                        {Array.from({ length: reps }).map((_, ri) => {
                          const zx = axis === "x" ? z.xMm + ri * pitch : z.xMm;
                          const zy = axis === "y" ? z.yMm + ri * pitch : z.yMm;
                          const zw = Math.max(4, Math.min(doorWidthMm - zx, z.widthMm));
                          const zh = Math.max(4, Math.min(doorHeightMm - zy, z.heightMm));
                          if (zx >= doorWidthMm || zy >= doorHeightMm) return null;
                          const rx = cadX0 + zx * cadScale;
                          const ry = cadY0 + (doorHeightMm - zy - zh) * cadScale;
                          const rw = zw * cadScale;
                          const rh = zh * cadScale;
                          const rCornerPx = Math.max(
                            0,
                            Math.min(rw * 0.5, rh * 0.5, (z.cornerRadiusMm ?? 4) * cadScale)
                          );
                          const isFrameChannel =
                            !z.clearPocketInterior &&
                            z.kind !== "linear_flute_array" &&
                            z.kind !== "edge_finger_pull" &&
                            zw > 36 &&
                            zh > 36;
                          const kerfPx = Math.max(2, Math.min(rw * 0.25, rh * 0.25, Math.max(8, z.depthMm * 2.2) * cadScale));
                          return (
                            <g key={`${z.id}_${ri}`}>
                              <rect
                                x={rx}
                                y={ry}
                                width={rw}
                                height={rh}
                                rx={rCornerPx}
                                fill={isFrameChannel ? "none" : fillColor}
                                stroke={strokeColor}
                                strokeWidth={isSel ? 1.25 : 0.75}
                              />
                              {isFrameChannel && (
                                <rect
                                  x={rx + kerfPx}
                                  y={ry + kerfPx}
                                  width={Math.max(2, rw - kerfPx * 2)}
                                  height={Math.max(2, rh - kerfPx * 2)}
                                  rx={Math.max(0, rCornerPx - kerfPx * 0.5)}
                                  fill={fillColor}
                                  stroke={strokeColor}
                                  strokeDasharray="3 2"
                                  strokeWidth="0.75"
                                />
                              )}
                            </g>
                          );
                        })}

                        {/* 4 Corner Resize Handles + Live Size Pill on Selected Zone */}
                        {isSel && cadTool === "select" && (
                          <g>
                            {(
                              [
                                { mode: "resize_tl", cx: primaryRx, cy: primaryRy, cursor: "nwse-resize" },
                                { mode: "resize_tr", cx: primaryRx + primaryRw, cy: primaryRy, cursor: "nesw-resize" },
                                { mode: "resize_bl", cx: primaryRx, cy: primaryRy + primaryRh, cursor: "nesw-resize" },
                                { mode: "resize_br", cx: primaryRx + primaryRw, cy: primaryRy + primaryRh, cursor: "nwse-resize" },
                              ] as const
                            ).map((h) => (
                              <rect
                                key={h.mode}
                                x={h.cx - 3.5}
                                y={h.cy - 3.5}
                                width={7}
                                height={7}
                                rx={1.5}
                                fill="#38BDF8"
                                stroke="#090F18"
                                strokeWidth="1.2"
                                style={{ cursor: h.cursor }}
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  setCadInteraction({
                                    mode: h.mode,
                                    zoneId: z.id,
                                    origXMm: z.xMm,
                                    origYMm: z.yMm,
                                    origWMm: z.widthMm,
                                    origHMm: z.heightMm,
                                  });
                                }}
                              />
                            ))}
                            {/* Live Edge Offset Dimension Witness Lines (Sol / Sağ) */}
                            <g className="pointer-events-none" fontSize="7.5" fontFamily="monospace" fill="#93C5FD">
                              {z.xMm >= 8 && (
                                <>
                                  <line x1={cadX0} y1={primaryRy + primaryRh * 0.5} x2={primaryRx} y2={primaryRy + primaryRh * 0.5} stroke="#38BDF8" strokeWidth="0.6" strokeDasharray="2 2" opacity="0.7" />
                                  <text x={(cadX0 + primaryRx) * 0.5} y={primaryRy + primaryRh * 0.5 - 2.5} textAnchor="middle">{Math.round(z.xMm)}</text>
                                </>
                              )}
                              {doorWidthMm - (z.xMm + z.widthMm) >= 8 && (
                                <>
                                  <line x1={primaryRx + primaryRw} y1={primaryRy + primaryRh * 0.5} x2={cadX0 + cadDoorW} y2={primaryRy + primaryRh * 0.5} stroke="#38BDF8" strokeWidth="0.6" strokeDasharray="2 2" opacity="0.7" />
                                  <text x={(primaryRx + primaryRw + cadX0 + cadDoorW) * 0.5} y={primaryRy + primaryRh * 0.5 - 2.5} textAnchor="middle">{Math.round(doorWidthMm - z.xMm - z.widthMm)}</text>
                                </>
                              )}
                            </g>

                            {/* Zone Dimension + Radius Label — Positioned cleanly ABOVE the box so corner handles stay 100% unobstructed */}
                            <g className="pointer-events-none">
                              {(() => {
                                const badgeY = primaryRy - 18 >= cadY0 + 2 ? primaryRy - 18 : primaryRy + primaryRh + 5;
                                return (
                                  <>
                                    <rect
                                      x={primaryRx + primaryRw / 2 - 48}
                                      y={badgeY}
                                      width="96"
                                      height="14"
                                      rx="4"
                                      fill="rgba(9, 15, 24, 0.92)"
                                      stroke={strokeColor}
                                      strokeWidth="0.8"
                                    />
                                    <text
                                      x={primaryRx + primaryRw / 2}
                                      y={badgeY + 10}
                                      textAnchor="middle"
                                      fill="#E2E8F0"
                                      fontSize="8"
                                      fontFamily="monospace"
                                    >
                                      {Math.round(z.widthMm)}×{Math.round(z.heightMm)} · R{Math.round(z.cornerRadiusMm ?? 4)}
                                    </text>
                                  </>
                                );
                              })()}
                            </g>

                            {/* Interactive High-Contrast Amber Corner-Radius (Fillet) Drag Handle — Always On Top */}
                            {(() => {
                              const curR = Math.max(0, Math.min(z.widthMm * 0.5, z.heightMm * 0.5, z.cornerRadiusMm ?? 4));
                              const handleOffsetPx = Math.max(14, curR * cadScale);
                              const fx = Math.min(primaryRx + primaryRw * 0.46, primaryRx + handleOffsetPx);
                              const fy = Math.min(primaryRy + primaryRh * 0.46, primaryRy + handleOffsetPx);
                              const isDraggingFillet = cadInteraction?.mode === "fillet" && cadInteraction.zoneId === z.id;
                              return (
                                <g>
                                  <line
                                    x1={primaryRx}
                                    y1={primaryRy}
                                    x2={fx}
                                    y2={fy}
                                    stroke="#FBBF24"
                                    strokeWidth="1.1"
                                    strokeDasharray="2.5 2"
                                    className="pointer-events-none"
                                  />
                                  <g
                                    style={{ cursor: "nwse-resize" }}
                                    onPointerDown={(e) => {
                                      e.stopPropagation();
                                      setCadInteraction({
                                        mode: "fillet",
                                        zoneId: z.id,
                                        origXMm: z.xMm,
                                        origYMm: z.yMm,
                                        origWMm: z.widthMm,
                                        origHMm: z.heightMm,
                                      });
                                    }}
                                  >
                                    {/* Outer glow ring for instant visibility */}
                                    <circle
                                      cx={fx}
                                      cy={fy}
                                      r={isDraggingFillet ? 10 : 8.5}
                                      fill="rgba(245, 158, 11, 0.28)"
                                    />
                                    <circle
                                      cx={fx}
                                      cy={fy}
                                      r={6.2}
                                      fill="#F59E0B"
                                      stroke="#FFFBEB"
                                      strokeWidth="1.3"
                                    />
                                    <text
                                      x={fx}
                                      y={fy + 2.8}
                                      textAnchor="middle"
                                      fill="#090F18"
                                      fontSize="8"
                                      fontWeight="900"
                                      fontFamily="sans-serif"
                                      className="pointer-events-none"
                                    >
                                      R
                                    </text>
                                    <title>Köşe Radiusu (R={Math.round(curR)} mm) — sürükleyerek ayarla</title>
                                  </g>
                                  {isDraggingFillet && (
                                    <g className="pointer-events-none">
                                      <rect x={fx + 10} y={fy - 8} width="52" height="16" rx="4" fill="#0B1220" stroke="#FBBF24" strokeWidth="1" />
                                      <text x={fx + 36} y={fy + 3} textAnchor="middle" fill="#FDE68A" fontSize="8.5" fontWeight="700" fontFamily="monospace">
                                        R={Math.round(curR)} mm
                                      </text>
                                    </g>
                                  )}
                                </g>
                              );
                            })()}
                          </g>
                        )}
                      </g>
                    );
                  })}

                  {/* Live Draft Zone Preview while Drawing */}
                  {draftRectMm && draftRectCheck && (
                    <g className="pointer-events-none">
                      {(() => {
                        const dx = cadX0 + draftRectMm.xMm * cadScale;
                        const dy = cadY0 + (doorHeightMm - draftRectMm.yMm - draftRectMm.heightMm) * cadScale;
                        const dw = Math.max(1, draftRectMm.widthMm * cadScale);
                        const dh = Math.max(1, draftRectMm.heightMm * cadScale);
                        const draftColor =
                          draftRectCheck.status === "error"
                            ? "#F87171"
                            : draftRectCheck.status === "warn"
                            ? "#FBBF24"
                            : "#38BDF8";
                        return (
                          <>
                            <rect
                              x={dx}
                              y={dy}
                              width={dw}
                              height={dh}
                              rx={cadTool === "draw_cove" ? Math.min(dw * 0.25, dh * 0.25, 12) : 3}
                              fill={
                                draftRectCheck.status === "warn"
                                  ? "rgba(251, 191, 36, 0.20)"
                                  : "rgba(56, 189, 248, 0.22)"
                              }
                              stroke={draftColor}
                              strokeWidth="1.4"
                              strokeDasharray="4 2"
                            />
                            <g transform={`translate(${Math.min(cadViewW - 68, Math.max(68, dx + dw / 2))}, ${Math.max(20, dy - 10)})`}>
                              <rect x="-64" y="-12" width="128" height="16" rx="4" fill="#0B1220" stroke={draftColor} strokeWidth="0.9" />
                              <text x="0" y="-1" textAnchor="middle" fill="#F8FAFC" fontSize="8.5" fontFamily="monospace">
                                {Math.round(draftRectMm.widthMm)}×{Math.round(draftRectMm.heightMm)} mm •{" "}
                                {draftRectCheck.status === "ok" ? "✓ Uygun" : "⚠ Sınır"}
                              </text>
                            </g>
                          </>
                        );
                      })()}
                    </g>
                  )}

                  {/* Magnetic Center-Axis Symmetry Guides */}
                  {snapAxisGuide.cx && (
                    <line
                      x1={cadX0 + cadDoorW * 0.5}
                      y1={cadY0 - 6}
                      x2={cadX0 + cadDoorW * 0.5}
                      y2={cadY0 + cadDoorH + 6}
                      stroke="#38BDF8"
                      strokeWidth="0.9"
                      strokeDasharray="4 3"
                      className="pointer-events-none"
                    />
                  )}
                  {snapAxisGuide.cy && (
                    <line
                      x1={cadX0 - 6}
                      y1={cadY0 + cadDoorH * 0.5}
                      x2={cadX0 + cadDoorW + 6}
                      y2={cadY0 + cadDoorH * 0.5}
                      stroke="#38BDF8"
                      strokeWidth="0.9"
                      strokeDasharray="4 3"
                      className="pointer-events-none"
                    />
                  )}

                  {/* Draggable Section Line A — A */}
                  <g
                    className="cursor-ns-resize"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      setDraggingSectionLine(true);
                      updateSectionFromPointer(e.clientY);
                    }}
                  >
                    <rect
                      x={cadX0 - 34}
                      y={cadSectionY - 10}
                      width={cadDoorW + 68}
                      height="20"
                      fill="transparent"
                    />
                    <line
                      x1={cadX0 - 26}
                      y1={cadSectionY}
                      x2={cadX0 + cadDoorW + 26}
                      y2={cadSectionY}
                      stroke="#E2E8F0"
                      strokeWidth="1.2"
                      strokeDasharray="6 3"
                    />
                    <text x={cadX0 - 32} y={cadSectionY + 4} fill="#E2E8F0" fontSize="11" fontWeight="700">
                      A
                    </text>
                    <text x={cadX0 + cadDoorW + 30} y={cadSectionY + 4} fill="#E2E8F0" fontSize="11" fontWeight="700">
                      A
                    </text>
                  </g>
                </svg>

                {/* Bottom Live Parametric Validation Status Bar */}
                <div className="absolute bottom-2 left-2.5 right-2.5 z-10 flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-[#0B1220]/90 backdrop-blur-md border border-slate-700/70 text-[10px]">
                  {cadTool !== "select" ? (
                    <span className="text-sky-300 font-medium truncate">
                      Kapak üzerinde sürükleyerek yeni{" "}
                      {cadTool === "draw_recess" ? "girinti" : cadTool === "draw_cove" ? "çukur" : "çerçeve kanalı"} çizin
                      {snap5mm ? " (5 mm kılavuz)" : ""}
                    </span>
                  ) : selectedZone && selectedZoneCheck ? (
                    <>
                      <span
                        className={`font-semibold truncate ${
                          selectedZoneCheck.status === "error"
                            ? "text-red-300"
                            : selectedZoneCheck.status === "warn"
                            ? "text-amber-300"
                            : "text-emerald-300"
                        }`}
                      >
                        {selectedZoneCheck.status === "ok"
                          ? `✓ CNC Uygun • Kenar: ${Math.max(0, Math.round(selectedZoneCheck.minEdge))} mm · Arka Et: ${selectedZoneCheck.remainingWeb.toFixed(1)} mm`
                          : `⚠ ${selectedZoneCheck.reasons.join(" · ")}`}
                      </span>
                      {selectedZoneCheck.status !== "ok" && (
                        <button
                          type="button"
                          onClick={clampSelectedZoneToSafeArea}
                          className="shrink-0 px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/60 text-amber-200 font-bold transition cursor-pointer"
                        >
                          Güvenli Alana Hizala
                        </button>
                      )}
                    </>
                  ) : (
                    <span className="text-slate-400">Yukarıdan çizim aracı seçerek kapak yüzeyine elle işleme çizebilirsiniz.</span>
                  )}
                </div>
                </div>
              </div>

              {/* 3D GERÇEKÇİ RENDER GÖRÜNÜMÜ */}
              <Door3DRealisticPreviewCanvas
                doorWidthMm={doorWidthMm}
                doorHeightMm={doorHeightMm}
                thicknessMm={thicknessMm}
                zones={zones}
                finish={activeFinish}
              />
            </div>

            {/* BOTTOM FULL-WIDTH LIVE MDF CROSS-SECTION A–A BAR */}
            <div className="shrink-0 bg-[#0D131E] border-t border-slate-800/90 px-4 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-amber-300 tracking-wide">KESİT A-A</span>
                  <span className="text-slate-400">
                    Kotu: Y={sectionYMm} mm • {thicknessMm} mm MDF Panel
                  </span>
                </div>
                <span className="text-slate-300 font-semibold hidden sm:inline">MDF Kazıma Kesiti</span>
                <span className={`font-mono font-bold ${audit.minRemainingWebMm < 4.5 ? "text-red-400" : "text-amber-300"}`}>
                  Min. Arka Et: {audit.minRemainingWebMm.toFixed(1)} mm
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-slate-400 shrink-0">{thicknessMm}mm</span>
                <div className="flex-1 h-[58px] rounded-md overflow-hidden border border-slate-700/70 bg-[#080C12] relative">
                  <svg viewBox="0 0 900 56" preserveAspectRatio="none" className="w-full h-full block">
                    <defs>
                      <linearGradient id="mdfCrossWood" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor={activeFinish.lightHex} />
                        <stop offset="45%" stopColor={activeFinish.baseHex} />
                        <stop offset="100%" stopColor={activeFinish.darkHex} />
                      </linearGradient>
                    </defs>
                    {/* Original top surface dashed reference line */}
                    <line x1="0" y1="1" x2="900" y2="1" stroke="#38BDF8" strokeWidth="1" strokeDasharray="5 4" opacity="0.65" />
                    {/* Carved MDF cross-section polygon */}
                    <path d={sectionSvgPath} fill="url(#mdfCrossWood)" stroke="#E2B784" strokeWidth="1" />
                    {/* Subtle horizontal MDF fiber lines */}
                    <line x1="0" y1="22" x2="900" y2="22" stroke="rgba(0,0,0,0.22)" strokeWidth="0.8" />
                    <line x1="0" y1="38" x2="900" y2="38" stroke="rgba(0,0,0,0.26)" strokeWidth="0.8" />
                  </svg>
                </div>
              </div>

              <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
                <span>Sol kenar (0 mm)</span>
                <span>Sağ Kenar ({doorWidthMm} mm) — Min. Güvenli Et Sınırı: 4.5 mm</span>
              </div>
            </div>
          </div>

          {/* RIGHT SIDEBAR: 3 Tabs + Scrollable Body + Pinned CNC Audit Card */}
          <aside className="bg-[#0E141F] border-t lg:border-t-0 lg:border-l border-slate-800/90 flex flex-col min-h-0 overflow-hidden">
            {/* 3 Tabs */}
            <div className="shrink-0 grid grid-cols-3 border-b border-slate-800/90 px-2 pt-1.5">
              {(
                [
                  { id: "dimensions", label: "Ölçü & Dizi" },
                  { id: "templates", label: "Şablonlar" },
                  { id: "audit", label: "CNC Denetim" },
                ] as const
              ).map((tab) => {
                const active = rightTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRightTab(tab.id)}
                    className={`py-2 text-xs font-bold border-b-2 transition cursor-pointer ${
                      active
                        ? "border-sky-400 text-white"
                        : "border-transparent text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
              {rightTab === "templates" && (
                <>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={templateQuery}
                      onChange={(e) => setTemplateQuery(e.target.value)}
                      placeholder={`Şablon ara (${DOOR_SURFACE_PRESET_TEMPLATES.length})...`}
                      className="w-full h-9 pl-8 pr-3 rounded-xl bg-[#151D2B] border border-slate-700/80 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 text-[11px]">
                    {(
                      [
                        { id: "all", label: "Tümü" },
                        { id: "fluted", label: "Oluklu" },
                        { id: "framed", label: "Çerçeveli" },
                        { id: "recess", label: "Çukur" },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setTemplateCat(cat.id)}
                        className={`px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                          templateCat === cat.id
                            ? "bg-white/14 text-white"
                            : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.05]"
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {filteredPresets.map((tpl) => {
                      const isSel = activePresetId === tpl.id;
                      const previewZones = tpl.buildZones(doorWidthMm, doorHeightMm, thicknessMm);
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => applyPresetTemplate(tpl.id)}
                          className={`relative rounded-xl p-1.5 border text-left transition cursor-pointer ${
                            isSel
                              ? "bg-sky-500/16 border-sky-400 shadow-[0_0_16px_rgba(56,189,248,0.28)]"
                              : "bg-[#141C29] hover:bg-[#1A2434] border-slate-700/70"
                          }`}
                        >
                          {isSel && (
                            <span className="absolute top-2 left-2 z-10 w-4 h-4 rounded-full bg-sky-400 text-slate-950 flex items-center justify-center">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </span>
                          )}
                          <span className="absolute top-2 right-2 z-10 px-1.5 py-0.5 rounded bg-black/75 border border-white/15 font-mono text-[9px] font-bold text-slate-200">
                            {getShortBitBadge(tpl.defaultBitId)}
                          </span>
                          <PresetThumbCardSvg
                            zones={previewZones}
                            doorW={doorWidthMm}
                            doorH={doorHeightMm}
                            finish={activeFinish}
                          />
                          <div className="mt-1.5 px-0.5 text-[11px] font-semibold text-slate-100 truncate text-center">
                            {tpl.labelTr}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {rightTab === "dimensions" && (
                <>
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400 font-semibold">Kapak Adı</label>
                    <input
                      type="text"
                      value={presetLabel}
                      onChange={(e) => setPresetLabel(e.target.value)}
                      className="w-full h-9 px-3 rounded-xl bg-[#151D2B] border border-slate-700/80 text-xs text-white focus:outline-none focus:border-sky-400"
                    />
                  </div>

                  {/* En / Boy / Kalınlık */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <label className="text-[10.5px] text-slate-400">En (mm)</label>
                      <StudioNumericInput
                        min={200}
                        max={1200}
                        step={10}
                        value={doorWidthMm}
                        onCommit={(nextW) => {
                          if (keepStileMargin && zones.length > 0) {
                            setZones((prev) => scaleDoorSurfaceZonesToDimensions(prev, doorWidthMm, doorHeightMm, nextW, doorHeightMm));
                          }
                          setDoorWidthMm(nextW);
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10.5px] text-slate-400">Boy (mm)</label>
                      <StudioNumericInput
                        min={160}
                        max={2800}
                        step={10}
                        value={doorHeightMm}
                        onCommit={(nextH) => {
                          if (keepStileMargin && zones.length > 0) {
                            setZones((prev) => scaleDoorSurfaceZonesToDimensions(prev, doorWidthMm, doorHeightMm, doorWidthMm, nextH));
                          }
                          setDoorHeightMm(nextH);
                          setSectionYMm((prevY) => Math.min(nextH - 20, Math.max(20, prevY)));
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10.5px] text-slate-400">Kalınlık</label>
                      <StudioPremiumDropdown
                        value={thicknessMm}
                        onChange={(val) => setThicknessMm(val)}
                        options={[
                          { value: 18, label: "18 mm MDF", badge: "Std" },
                          { value: 22, label: "22 mm MDF", badge: "Derin" },
                          { value: 25, label: "25 mm MDF", badge: "Ağır" },
                        ]}
                      />
                    </div>
                  </div>

                  {/* Quick Zone Add / Switch */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => addQuickZone("recess_pocket", "Dikdörtgen Girinti")}
                      className="px-2.5 py-1 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] border border-slate-700/80 text-[10.5px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3 text-sky-400" /> Girinti
                    </button>
                    <button
                      type="button"
                      onClick={() => addQuickZone("cove_depression", "Kavisli Çukur")}
                      className="px-2.5 py-1 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] border border-slate-700/80 text-[10.5px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3 text-amber-400" /> Çukur
                    </button>
                    <button
                      type="button"
                      onClick={() => addQuickZone("linear_flute_array", "Oluk Dizisi")}
                      className="px-2.5 py-1 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] border border-slate-700/80 text-[10.5px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer"
                    >
                      <Layers className="w-3 h-3 text-emerald-400" /> Oluk
                    </button>
                    {selectedZone && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const dup: DoorSurfaceMillingZone = {
                              ...selectedZone,
                              id: `zone_${Date.now().toString(36).slice(-5)}`,
                              xMm: Math.min(doorWidthMm - 40, selectedZone.xMm + 24),
                            };
                            setZones((prev) => [...prev, dup]);
                            setSelectedZoneId(dup.id);
                          }}
                          title="Seçili bölgeyi çoğalt"
                          className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-slate-700/80 text-slate-300 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = zones.filter((z) => z.id !== selectedZone.id);
                            setZones(next);
                            setSelectedZoneId(next[0]?.id ?? null);
                          }}
                          title="Seçili bölgeyi sil"
                          className="p-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/30 border border-red-400/40 text-red-300 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </>
                    )}
                  </div>

                  {zones.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {zones.map((z, zi) => {
                        const isSel = selectedZone?.id === z.id;
                        return (
                          <button
                            key={z.id}
                            type="button"
                            onClick={() => setSelectedZoneId(z.id)}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition cursor-pointer ${
                              isSel
                                ? "bg-sky-500/22 border-sky-400 text-sky-200"
                                : "bg-white/[0.04] hover:bg-white/[0.10] border-slate-700/80 text-slate-400"
                            }`}
                          >
                            {zi + 1}. {z.label || z.kind}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {selectedZone && (
                    <div className="grid grid-cols-2 gap-2">
                      <div className="col-span-2 space-y-1">
                        <label className="text-[10.5px] text-slate-400">İşlem Tipi (CNC Formu)</label>
                        <StudioPremiumDropdown
                          value={selectedZone.kind}
                          onChange={(kind) =>
                            updateSelectedZone({
                              kind,
                              clearPocketInterior: kind !== "frame_groove",
                            })
                          }
                          options={[
                            { value: "recess_pocket", label: "Kademeli Girinti (Cep)", badge: "Düz" },
                            { value: "cove_depression", label: "Kavisli Çukur (Kaşık)", badge: "3B Yay" },
                            { value: "frame_groove", label: "Çerçeve Kanalı", badge: "Çevre" },
                            { value: "linear_flute_array", label: "Oluklu Çıta Dizisi", badge: "Dizi" },
                          ]}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10.5px] text-slate-400">Bölge En (mm)</label>
                        <StudioNumericInput
                          min={6}
                          max={doorWidthMm}
                          step={5}
                          value={Math.round(selectedZone.widthMm)}
                          onCommit={(widthMm) => updateSelectedZone({ widthMm })}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10.5px] text-slate-400">Bölge Boy (mm)</label>
                        <StudioNumericInput
                          min={6}
                          max={doorHeightMm}
                          step={5}
                          value={Math.round(selectedZone.heightMm)}
                          onCommit={(heightMm) => updateSelectedZone({ heightMm })}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10.5px] text-slate-400">Sol X (mm)</label>
                        <StudioNumericInput
                          min={0}
                          max={Math.max(0, doorWidthMm - 6)}
                          step={5}
                          value={Math.round(selectedZone.xMm)}
                          onCommit={(xMm) => updateSelectedZone({ xMm })}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10.5px] text-slate-400">Alt Y (mm)</label>
                        <StudioNumericInput
                          min={0}
                          max={Math.max(0, doorHeightMm - 6)}
                          step={5}
                          value={Math.round(selectedZone.yMm)}
                          onCommit={(yMm) => updateSelectedZone({ yMm })}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10.5px] text-slate-400">Derinlik Z (mm)</label>
                        <StudioNumericInput
                          min={1}
                          max={Math.max(1, thicknessMm - 4)}
                          step={0.5}
                          allowDecimal
                          value={selectedZone.depthMm}
                          onCommit={(depthMm) => updateSelectedZone({ depthMm })}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10.5px] text-slate-400">Köşe R (mm)</label>
                        <StudioNumericInput
                          min={0}
                          max={240}
                          step={2}
                          value={Math.round(selectedZone.cornerRadiusMm ?? 4)}
                          onCommit={(cornerRadiusMm) => updateSelectedZone({ cornerRadiusMm })}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10.5px] text-slate-400">Dizi Tekrarı</label>
                        <StudioNumericInput
                          min={1}
                          max={48}
                          step={1}
                          value={selectedZone.repeatCount ?? 1}
                          onCommit={(repeatCount) => updateSelectedZone({ repeatCount })}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10.5px] text-slate-400">Adım Pitch (mm)</label>
                        <StudioNumericInput
                          min={8}
                          max={240}
                          step={2}
                          value={Math.round(selectedZone.pitchMm ?? 28)}
                          onCommit={(pitchMm) => updateSelectedZone({ pitchMm })}
                        />
                      </div>
                      {(selectedZone.repeatCount ?? 1) > 1 && (
                        <div className="col-span-2 flex items-center justify-between gap-2 pt-0.5">
                          <span className="text-[10.5px] text-slate-400">Dizi Yönü</span>
                          <div className="inline-flex rounded-lg bg-[#151D2B] border border-slate-700/80 p-0.5 text-[10.5px]">
                            <button
                              type="button"
                              onClick={() => updateSelectedZone({ repeatAxis: "x" })}
                              className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                                (selectedZone.repeatAxis || "x") === "x" ? "bg-sky-500 text-slate-950" : "text-slate-300"
                              }`}
                            >
                              Dikey Oluklar (X)
                            </button>
                            <button
                              type="button"
                              onClick={() => updateSelectedZone({ repeatAxis: "y" })}
                              className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                                selectedZone.repeatAxis === "y" ? "bg-sky-500 text-slate-950" : "text-slate-300"
                              }`}
                            >
                              Yatay Çizgiler (Y)
                            </button>
                          </div>
                        </div>
                      )}
                      {(selectedZone.repeatCount ?? 1) > 1 && (() => {
                        const axis = selectedZone.repeatAxis || "x";
                        const pitch = selectedZone.pitchMm ?? 28;
                        const itemSpan = axis === "x" ? selectedZone.widthMm : selectedZone.heightMm;
                        const count = selectedZone.repeatCount ?? 1;
                        const totalSpan = (axis === "x" ? selectedZone.xMm : selectedZone.yMm) + (count - 1) * pitch + itemSpan;
                        const limitSpan = axis === "x" ? doorWidthMm : doorHeightMm;
                        const isOverlapping = pitch <= itemSpan;
                        const isOverflowing = totalSpan > limitSpan;
                        if (!isOverlapping && !isOverflowing) return null;
                        return (
                          <div className="col-span-2 rounded-lg bg-amber-500/12 border border-amber-400/50 px-2.5 py-1.5 flex items-center justify-between gap-2 text-[10px] text-amber-200">
                            <span className="leading-snug">
                              {isOverlapping
                                ? `Adım (${pitch} mm) ≤ Bölge ${axis === "x" ? "Eni" : "Boyu"} (${Math.round(itemSpan)} mm): kopyalar üst üste biniyor.`
                                : `Dizi kapak sınırını (${limitSpan} mm) aşıyor.`}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const margin = Math.max(20, Math.min(60, axis === "x" ? selectedZone.xMm : selectedZone.yMm));
                                const avail = Math.max(40, limitSpan - margin * 2);
                                const gap = 12;
                                const maxPerItem = Math.max(6, Math.floor((avail - gap * (count - 1)) / count));
                                const nextSpan = Math.min(itemSpan, maxPerItem);
                                const nextPitch = Math.max(nextSpan + 4, Math.floor(avail / count));
                                if (axis === "x") {
                                  updateSelectedZone({ xMm: margin, widthMm: nextSpan, pitchMm: nextPitch });
                                } else {
                                  updateSelectedZone({ yMm: margin, heightMm: nextSpan, pitchMm: nextPitch });
                                }
                              }}
                              className="shrink-0 px-2 py-1 rounded bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/60 text-amber-100 font-bold cursor-pointer"
                            >
                              Kapağa Sığdır
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* 5 Material Swatch Circles */}
                  <div className="flex items-center gap-2.5 pt-1">
                    {WOOD_FINISH_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        title={opt.label}
                        onClick={() => setFinishId(opt.id)}
                        style={{
                          background: `radial-gradient(circle at 30% 30%, ${opt.lightHex}, ${opt.darkHex})`,
                        }}
                        className={`w-7 h-7 rounded-full border-2 transition cursor-pointer ${
                          finishId === opt.id
                            ? "border-sky-400 ring-2 ring-sky-400/50 scale-110"
                            : "border-white/20 hover:border-white/50"
                        }`}
                      />
                    ))}
                  </div>

                  {/* Premium Toggle Switches */}
                  <div className="space-y-2 pt-1">
                    <StudioToggleSwitch
                      checked={Boolean(selectedZone?.clearPocketInterior)}
                      onChange={(checked) => updateSelectedZone({ clearPocketInterior: checked })}
                      label="İç göbeği tamamen boşalt"
                      sublabel="Kapalıyken sadece çevre kanalı kazınır"
                    />
                    <StudioToggleSwitch
                      checked={keepStileMargin}
                      onChange={setKeepStileMargin}
                      label="Seren payını otomatik koru"
                      sublabel="Farklı kapak ölçülerinde kenar payını sabit tutar"
                    />
                  </div>
                </>
              )}

              {rightTab === "audit" && (
                <div className="space-y-2.5 text-xs">
                  <div className="rounded-xl bg-[#141C29] border border-slate-700/70 p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Aktif CNC Bıçağı</span>
                      <span className="font-semibold text-white">{activeBit.nameTr}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Bıçak Çapı / Maks. Paso</span>
                      <span className="font-mono text-sky-300">
                        Ø{activeBit.diameterMm} mm / {activeBit.maxDepthMm} mm
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Min. Arka Et Kalınlığı</span>
                      <span className={`font-mono font-bold ${audit.minRemainingWebMm < 4.5 ? "text-red-400" : "text-emerald-400"}`}>
                        {audit.minRemainingWebMm.toFixed(1)} mm (Sınır ≥ 4.5 mm)
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Tahmini CNC İşleme Farkı</span>
                      <span className="font-mono font-bold text-amber-300">+{estimatedSurchargeEur.toFixed(2)} €</span>
                    </div>
                  </div>

                  {audit.messagesTr.length > 0 ? (
                    audit.messagesTr.map((w, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl bg-amber-500/12 border border-amber-400/40 p-2.5 text-[11px] text-amber-100 flex items-start gap-2"
                      >
                        <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                        <span>{w}</span>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-xl bg-emerald-500/12 border border-emerald-400/40 p-3 text-[11px] text-emerald-100 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                      <span>Tüm CNC güvenlik sınırları, arka et kalınlığı ve Ø35 mm menteşe tası mesafeleri uygun.</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* PINNED BOTTOM CNC AUDIT STATUS CARD */}
            <div className="shrink-0 p-3 border-t border-slate-800/90 bg-[#0B1018]">
              <button
                type="button"
                onClick={() => setRightTab("audit")}
                className={`w-full rounded-xl p-2.5 border text-left transition cursor-pointer ${
                  hasAuditWarn
                    ? "bg-amber-500/12 hover:bg-amber-500/18 border-amber-400/45"
                    : "bg-emerald-500/12 hover:bg-emerald-500/18 border-emerald-400/45"
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11.5px] font-bold">
                  <span className={`flex items-center gap-1.5 ${hasAuditWarn ? "text-amber-300" : "text-emerald-300"}`}>
                    {hasAuditWarn ? (
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>CNC Denetim: {audit.minRemainingWebMm.toFixed(1)} mm Arka Et</span>
                  </span>
                  <span className="font-mono text-amber-200">+{estimatedSurchargeEur.toFixed(2)} €</span>
                </div>
                <p className="text-[10.5px] text-slate-300 mt-1 line-clamp-2 leading-snug">
                  {audit.messagesTr[0] ||
                    "Menteşe tası (Ø35×12.8mm) ve minimum 4.5mm arka et kalınlığı güvenli; .MPR / .CIX / .XCS üretime hazır."}
                </p>
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>,
    document.body
  );
};
