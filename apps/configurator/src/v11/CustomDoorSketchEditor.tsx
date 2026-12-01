"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  RotateCcw,
  Layers,
  SlidersHorizontal,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Maximize2,
  ZoomIn,
} from "lucide-react";
import type { DoorCrossSectionProfile } from "@birim/core";

export interface CadPtMm {
  x: number; // 0..80 mm inward from outer door edge
  y: number; // 0..thicknessMm (0 = back face, thicknessMm = front face)
}

export interface CustomDoorProfilePreset {
  id: string;
  label: string;
  target?: "door" | "drawer";
  baseProfile: DoorCrossSectionProfile;
  isGlass?: boolean;
  svgPaths?: string[];
  customCadPolygon?: Array<{ x: number; y: number }>;
  thicknessMm?: number;
  surfaceFinishId?: string;
  surfacePattern?: SurfacePatternId;
  edgeTreatment?: EdgeTreatmentId;
}

interface CustomDoorSketchEditorProps {
  defaultTarget?: "door" | "drawer";
  onSave: (preset: CustomDoorProfilePreset) => void;
  onCancel: () => void;
}

type StarterKey = "flat" | "bevel_45" | "j_pull" | "shaker" | "cove" | "glass_rabbet";
type SurfacePatternId = "flat" | "shaker" | "fluted" | "arched" | "center_glass";
type EdgeTreatmentId = "pvc_08" | "bevel_paint" | "r2_soft" | "matte_lacquer";

interface SurfaceMaterialOption {
  id: string;
  label: string;
  frontTop: string;
  frontBot: string;
  sideColor: string;
  grain: boolean;
  gloss: boolean;
  glass: boolean;
  swatch: string;
}

const SURFACE_MATERIALS: SurfaceMaterialOption[] = [
  {
    id: "natural_oak",
    label: "Doğal Meşe",
    frontTop: "#DFB584",
    frontBot: "#B48350",
    sideColor: "#8D5F34",
    grain: true,
    gloss: false,
    glass: false,
    swatch: "linear-gradient(135deg,#E2B98A,#9F6E40)",
  },
  {
    id: "walnut",
    label: "Ceviz Kaplama",
    frontTop: "#8B5E3C",
    frontBot: "#5A3820",
    sideColor: "#422714",
    grain: true,
    gloss: false,
    glass: false,
    swatch: "linear-gradient(135deg,#8E613E,#4A2C18)",
  },
  {
    id: "silk_matte_cream",
    label: "İpek Mat Lake",
    frontTop: "#ECE7DD",
    frontBot: "#D4CEC2",
    sideColor: "#B5AEA0",
    grain: false,
    gloss: false,
    glass: false,
    swatch: "linear-gradient(135deg,#F4F0E8,#CFC8BA)",
  },
  {
    id: "high_gloss_white",
    label: "High Gloss Beyaz",
    frontTop: "#F8FAFC",
    frontBot: "#E2E8F0",
    sideColor: "#CBD5E1",
    grain: false,
    gloss: true,
    glass: false,
    swatch: "linear-gradient(135deg,#FFFFFF,#CBD5E1)",
  },
  {
    id: "anthracite_matte",
    label: "Antrasit Mat",
    frontTop: "#475569",
    frontBot: "#283241",
    sideColor: "#1E2633",
    grain: false,
    gloss: false,
    glass: false,
    swatch: "linear-gradient(135deg,#526075,#222B38)",
  },
  {
    id: "smoked_glass",
    label: "Füme Cam + Alu",
    frontTop: "#334155",
    frontBot: "#1E293B",
    sideColor: "#0F172A",
    grain: false,
    gloss: true,
    glass: true,
    swatch: "linear-gradient(135deg,#475569,#0F172A)",
  },
];

const SECTION_STARTERS: Record<
  StarterKey,
  {
    label: string;
    desc: string;
    baseProfile: DoorCrossSectionProfile;
    defaultPattern: SurfacePatternId;
    isGlass: boolean;
    pts: (t: number) => CadPtMm[];
  }
> = {
  flat: {
    label: "Düz Modern",
    desc: "Sade 90° kenar",
    baseProfile: "flat_slab",
    defaultPattern: "flat",
    isGlass: false,
    pts: (t) => [
      { x: 0, y: t },
      { x: 65, y: t },
    ],
  },
  bevel_45: {
    label: "45° Pahlı",
    desc: "Üst/yan eğimli tutuş",
    baseProfile: "bevel_45",
    defaultPattern: "flat",
    isGlass: false,
    pts: (t) => [
      { x: 0, y: Math.max(4, t - 10) },
      { x: 10, y: t },
      { x: 65, y: t },
    ],
  },
  j_pull: {
    label: "J-Kulp Kanalı",
    desc: "CNC gizli parmak oyuğu",
    baseProfile: "j_pull_bevel",
    defaultPattern: "flat",
    isGlass: false,
    pts: (t) => [
      { x: 0, y: Math.max(5, t - 11) },
      { x: 6, y: Math.max(5, t - 11) },
      { x: 12, y: Math.max(8, t - 5) },
      { x: 18, y: t },
      { x: 65, y: t },
    ],
  },
  shaker: {
    label: "Çerçeveli Shaker",
    desc: "65 mm seren + göbek",
    baseProfile: "shaker_frame",
    defaultPattern: "shaker",
    isGlass: false,
    pts: (t) => [
      { x: 0, y: t },
      { x: 46, y: t },
      { x: 52, y: Math.max(8, t - 6) },
      { x: 65, y: Math.max(8, t - 6) },
    ],
  },
  cove: {
    label: "Kemerli / Fitilli",
    desc: "Yumuşak iç bükey kademe",
    baseProfile: "cove_arch",
    defaultPattern: "fluted",
    isGlass: false,
    pts: (t) => [
      { x: 0, y: t },
      { x: 34, y: t },
      { x: 40, y: Math.max(10, t - 3) },
      { x: 48, y: Math.max(8, t - 6) },
      { x: 65, y: Math.max(8, t - 6) },
    ],
  },
  glass_rabbet: {
    label: "Cam Lamba",
    desc: "4 mm cam yuvası",
    baseProfile: "center_glass_frame",
    defaultPattern: "center_glass",
    isGlass: true,
    pts: (t) => [
      { x: 0, y: t },
      { x: 44, y: t },
      { x: 44, y: Math.max(6, t - 9) },
      { x: 65, y: Math.max(6, t - 9) },
    ],
  },
};

const SCALE_PRESETS = [
  { id: "drawer", label: "Çekmece", w: 600, h: 180 },
  { id: "wall", label: "Üst Dolap", w: 450, h: 720 },
  { id: "wardrobe", label: "Gardırop", w: 500, h: 2200 },
  { id: "wide", label: "Geniş Kapak", w: 800, h: 2400 },
] as const;

const MAX_PROF_W_MM = 70;
const VB_W = 360;
const VB_H = 148;
const PAD_L = 28;
const PAD_R = 16;
const PAD_T = 18;
const PAD_B = 22;

export const CustomDoorSketchEditor: React.FC<CustomDoorSketchEditorProps> = ({
  defaultTarget = "door",
  onSave,
  onCancel,
}) => {
  const [mounted, setMounted] = useState(false);
  const [target, setTarget] = useState<"door" | "drawer">(defaultTarget);
  const [label, setLabel] = useState(
    defaultTarget === "drawer" ? "Özel Klapa Kesiti" : "Özel Kapak Kesiti"
  );
  const [thicknessMm, setThicknessMm] = useState<number>(18);
  const [starter, setStarter] = useState<StarterKey>("shaker");
  const [points, setPoints] = useState<CadPtMm[]>(() => SECTION_STARTERS.shaker.pts(18));
  const [surfaceMatId, setSurfaceMatId] = useState<string>("natural_oak");
  const [surfacePattern, setSurfacePattern] = useState<SurfacePatternId>("shaker");
  const [edgeTreatment, setEdgeTreatment] = useState<EdgeTreatmentId>("bevel_paint");

  // 3D Preview & Scalability Tester states
  const [yawDeg, setYawDeg] = useState<number>(-22);
  const [previewZoom, setPreviewZoom] = useState<"full" | "section">("full");
  const [testWidthMm, setTestWidthMm] = useState<number>(defaultTarget === "drawer" ? 600 : 500);
  const [testHeightMm, setTestHeightMm] = useState<number>(defaultTarget === "drawer" ? 180 : 2200);
  const [dragPtIdx, setDragPtIdx] = useState<number | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const orbitDragRef = useRef<{ startX: number; startYaw: number } | null>(null);

  useEffect(() => {
    setMounted(true);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const activeMat = useMemo(
    () => SURFACE_MATERIALS.find((m) => m.id === surfaceMatId) || SURFACE_MATERIALS[0],
    [surfaceMatId]
  );

  const applyStarter = (key: StarterKey) => {
    setStarter(key);
    setPoints(SECTION_STARTERS[key].pts(thicknessMm));
    setSurfacePattern(SECTION_STARTERS[key].defaultPattern);
    if (SECTION_STARTERS[key].isGlass) {
      setSurfaceMatId("smoked_glass");
    }
  };

  const handleThicknessChange = (nextT: number) => {
    setThicknessMm(nextT);
    setPoints((prev) =>
      prev.map((p) => ({
        x: p.x,
        y: Math.min(nextT, Math.max(2, Number(((p.y / thicknessMm) * nextT).toFixed(1)))),
      }))
    );
  };

  // 2D Cross-section SVG coordinate transforms
  const plotW = VB_W - PAD_L - PAD_R;
  const plotH = VB_H - PAD_T - PAD_B;
  const toSvgX = (mmX: number) => PAD_L + (mmX / MAX_PROF_W_MM) * plotW;
  const toSvgY = (mmY: number) => PAD_T + plotH - (mmY / Math.max(24, thicknessMm + 4)) * plotH;
  const fromSvgX = (sx: number) =>
    Math.max(0, Math.min(MAX_PROF_W_MM, Math.round(((sx - PAD_L) / plotW) * MAX_PROF_W_MM)));
  const fromSvgY = (sy: number) =>
    Math.max(
      2,
      Math.min(
        thicknessMm,
        Math.round(((PAD_T + plotH - sy) / plotH) * Math.max(24, thicknessMm + 4))
      )
    );

  const handleSectionPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragPtIdx === null || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * VB_W;
    const sy = ((e.clientY - rect.top) / rect.height) * VB_H;
    const nextX = dragPtIdx === 0 ? 0 : dragPtIdx === points.length - 1 ? 65 : fromSvgX(sx);
    const nextY = fromSvgY(sy);
    setPoints((prev) =>
      prev.map((p, idx) => (idx === dragPtIdx ? { x: nextX, y: nextY } : p))
    );
  };

  // Closed polygon for 2D cross-section
  const closedPolyMm = useMemo<CadPtMm[]>(() => {
    const sorted = [...points].sort((a, b) => a.x - b.x);
    return [{ x: 0, y: 0 }, ...sorted, { x: MAX_PROF_W_MM, y: sorted[sorted.length - 1]?.y ?? thicknessMm }, { x: MAX_PROF_W_MM, y: 0 }];
  }, [points, thicknessMm]);

  // Scalability & Manufacturability live engineering calculation
  const scaleReport = useMemo(() => {
    const frameW = surfacePattern === "shaker" || surfacePattern === "center_glass" ? 65 : 0;
    const innerW = Math.max(0, testWidthMm - frameW * 2);
    const innerH = Math.max(0, testHeightMm - frameW * 2);
    const slatCount = surfacePattern === "fluted" ? Math.max(3, Math.floor((testWidthMm - 24) / 22)) : 0;
    const hinges =
      testHeightMm <= 900 ? 2 : testHeightMm <= 1600 ? 3 : testHeightMm <= 2150 ? 4 : 5;
    const minGrooveThickness = Math.min(...points.map((p) => p.y));

    if (frameW > 0 && (innerW < 60 || innerH < 40)) {
      return {
        level: "error" as const,
        title: "Çerçeve Göbeği Sığmıyor",
        detail: `${testWidthMm}×${testHeightMm} mm ölçüsünde 65 mm serenler çakışıyor. Daha dar kesit veya düz profil seçin.`,
        innerW,
        innerH,
        slatCount,
        hinges,
      };
    }
    if (minGrooveThickness < 6) {
      return {
        level: "error" as const,
        title: "Et Kalınlığı Çok İnce (<6 mm)",
        detail: `Kesitteki en ince nokta ${minGrooveThickness} mm. CNC frezelemede kırılma riski var.`,
        innerW,
        innerH,
        slatCount,
        hinges,
      };
    }
    if (testHeightMm > 2100 || testWidthMm > 650) {
      return {
        level: "warn" as const,
        title: "Ölçeklenir — Takviye Önerilir",
        detail: `${hinges} menteşe + kapak düzleştirici (gergi çubuğu) ile ${testWidthMm}×${testHeightMm} mm güvenle üretilir.`,
        innerW,
        innerH,
        slatCount,
        hinges,
      };
    }
    return {
      level: "ok" as const,
      title: "Sorunsuz Ölçeklenir",
      detail: `${testWidthMm}×${testHeightMm} mm için 9-dilim parametrik ölçekleme ve ${hinges} menteşe yerleşimi tam uyumlu.`,
      innerW,
      innerH,
      slatCount,
      hinges,
    };
  }, [testWidthMm, testHeightMm, surfacePattern, points]);

  // Live 3D Perspective Door Preview geometry driven by yawDeg + testWidthMm/testHeightMm + previewZoom
  const preview3D = useMemo(() => {
    const yawRad = (yawDeg * Math.PI) / 180;
    const cosY = Math.cos(yawRad);
    const sinY = Math.sin(yawRad);

    // Normalize door aspect ratio to fit cleanly inside 300x260 canvas
    const maxW = previewZoom === "section" ? 130 : 155;
    const maxH = previewZoom === "section" ? 195 : 205;
    const ratio = testWidthMm / Math.max(120, testHeightMm);
    let drawW = maxH * ratio;
    let drawH = maxH;
    if (drawW > maxW) {
      drawW = maxW;
      drawH = Math.max(54, maxW / ratio);
    }
    if (drawW < 58) drawW = 58;

    const projW = drawW * Math.max(0.55, Math.abs(cosY));
    const depthPx = Math.max(8, (thicknessMm / 18) * (previewZoom === "section" ? 28 : 16)) * Math.abs(sinY) + (previewZoom === "section" ? 10 : 5);
    const skewY = Math.round(sinY * (previewZoom === "section" ? 16 : 12));

    const cx = 152;
    const cy = 128;
    const xL = cx - projW / 2;
    const xR = cx + projW / 2;
    const yT = cy - drawH / 2;
    const yB = cy + drawH / 2;

    const sideOnLeft = yawDeg <= 0;
    const sideX = sideOnLeft ? xL - depthPx : xR + depthPx;

    // Front face quad
    const fTL: [number, number] = [xL, yT + (sideOnLeft ? 0 : skewY)];
    const fTR: [number, number] = [xR, yT + (sideOnLeft ? -skewY : 0)];
    const fBR: [number, number] = [xR, yB + (sideOnLeft ? -skewY : 0)];
    const fBL: [number, number] = [xL, yB + (sideOnLeft ? 0 : skewY)];

    // Side thickness quad
    const sTop: [number, number] = sideOnLeft ? [sideX, fTL[1] - 4] : [sideX, fTR[1] - 4];
    const sBot: [number, number] = sideOnLeft ? [sideX, fBL[1] - 4] : [sideX, fBR[1] - 4];

    // Bilinear point helper on front face
    const fp = (u: number, v: number): [number, number] => {
      const tx = fTL[0] + (fTR[0] - fTL[0]) * u;
      const ty = fTL[1] + (fTR[1] - fTL[1]) * u;
      const bx = fBL[0] + (fBR[0] - fBL[0]) * u;
      const by = fBL[1] + (fBR[1] - fBL[1]) * u;
      return [tx + (bx - tx) * v, ty + (by - ty) * v];
    };

    const polyStr = (arr: Array<[number, number]>) =>
      arr.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

    return { fTL, fTR, fBR, fBL, sTop, sBot, sideOnLeft, fp, polyStr, drawW, drawH };
  }, [yawDeg, testWidthMm, testHeightMm, thicknessMm, previewZoom]);

  const handleSave = () => {
    const cleanName = label.trim() || "Özel Kapak Kesiti";
    const resolvedBase: DoorCrossSectionProfile =
      surfacePattern === "shaker"
        ? "shaker_frame"
        : surfacePattern === "fluted"
        ? "fluted_ribbed"
        : surfacePattern === "center_glass"
        ? "center_glass_frame"
        : SECTION_STARTERS[starter].baseProfile;

    onSave({
      id: `custom_door_${Date.now()}`,
      label: cleanName,
      target,
      baseProfile: resolvedBase,
      isGlass: surfacePattern === "center_glass" || activeMat.glass,
      customCadPolygon: closedPolyMm,
      thicknessMm,
      surfaceFinishId: surfaceMatId,
      surfacePattern,
      edgeTreatment,
    });
  };

  if (!mounted) return null;

  return createPortal(
    <div
      data-testid="v11-custom-door-sketch-modal"
      className="fixed inset-0 z-[240] bg-[#090D16]/75 backdrop-blur-sm flex items-center justify-center p-3 md:p-6"
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[92dvh] flex flex-col rounded-[26px] bg-[#161D2A]/98 border border-white/16 shadow-[0_28px_80px_rgba(0,0,0,0.65)] text-slate-100 overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-white/12 flex items-center justify-between gap-3 shrink-0 bg-[#1B2333]/90">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#0284C7] text-white flex items-center justify-center shadow-[0_0_16px_rgba(37,99,235,0.45)] shrink-0">
              <Layers className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white truncate">
                Kapak Kesit, Yüzey İşlemi &amp; Ölçeklenebilirlik Stüdyosu
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Kenar kesitini ve yüzey işlemini birlikte tasarlayın, canlı 3B önizlemede farklı ölçülerde test edin
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Kapat"
            className="w-8 h-8 rounded-full bg-white/8 hover:bg-white/16 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main 2-Column Workspace */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* LEFT COLUMN: Cross-Section Profile + Surface Treatment */}
          <div className="lg:col-span-7 space-y-3.5">
            {/* Target, Name & Thickness */}
            <div className="p-3 rounded-2xl bg-[#1E2636]/90 border border-white/10 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex p-0.5 rounded-full bg-[#131924] border border-white/10">
                  {(
                    [
                      { id: "door", lbl: "Kapak" },
                      { id: "drawer", lbl: "Çekmece Klapası" },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setTarget(t.id);
                        if (t.id === "drawer") {
                          setTestWidthMm(600);
                          setTestHeightMm(180);
                        } else {
                          setTestWidthMm(500);
                          setTestHeightMm(2200);
                        }
                      }}
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                        target === t.id
                          ? "bg-[#0284C7] text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      {t.lbl}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Profil adı..."
                  className="flex-1 min-w-[140px] px-3 py-1.5 rounded-xl bg-[#131924] border border-white/14 text-xs text-white focus:border-[#38BDF8] outline-none"
                />
                <div className="inline-flex items-center gap-1 bg-[#131924] p-0.5 rounded-xl border border-white/10">
                  {[18, 19, 22].map((th) => (
                    <button
                      key={th}
                      type="button"
                      onClick={() => handleThicknessChange(th)}
                      className={`px-2 py-1 rounded-lg text-[10.5px] font-mono font-bold transition cursor-pointer ${
                        thicknessMm === th
                          ? "bg-[#38BDF8] text-[#090D16]"
                          : "text-slate-300 hover:text-white"
                      }`}
                    >
                      {th}mm
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 1. Cross-Section Starters + Interactive 2D Profile */}
            <div className="p-3 rounded-2xl bg-[#1E2636]/90 border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-100">
                  1. Kenar Kesit Profili (Noktaları sürükleyerek düzenleyin)
                </span>
                <button
                  type="button"
                  onClick={() => applyStarter(starter)}
                  className="text-[10.5px] text-sky-300 hover:text-sky-200 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Sıfırla</span>
                </button>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {(Object.keys(SECTION_STARTERS) as StarterKey[]).map((key) => {
                  const st = SECTION_STARTERS[key];
                  const active = starter === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => applyStarter(key)}
                      className={`py-1.5 px-1.5 rounded-xl border text-center transition cursor-pointer ${
                        active
                          ? "bg-[#1B2C47] border-[#38BDF8] text-white shadow-[0_0_12px_rgba(56,189,248,0.25)]"
                          : "bg-[#141A26] hover:bg-[#1B2333] border-white/10 text-slate-300"
                      }`}
                    >
                      <div className="text-[10px] font-bold leading-tight">{st.label}</div>
                    </button>
                  );
                })}
              </div>

              {/* Clean Interactive 2D Cross-Section SVG */}
              <div className="rounded-xl bg-[#111722] border border-white/10 overflow-hidden">
                <svg
                  ref={svgRef}
                  viewBox={`0 0 ${VB_W} ${VB_H}`}
                  className="w-full h-[142px] block select-none touch-none"
                  onPointerMove={handleSectionPointerMove}
                  onPointerUp={() => setDragPtIdx(null)}
                  onPointerLeave={() => setDragPtIdx(null)}
                >
                  {/* Grid lines */}
                  {[0, 10, 20, 30, 40, 50, 60, 70].map((gx) => (
                    <g key={gx}>
                      <line
                        x1={toSvgX(gx)}
                        y1={PAD_T}
                        x2={toSvgX(gx)}
                        y2={PAD_T + plotH}
                        stroke="#334155"
                        strokeOpacity="0.45"
                        strokeWidth="0.7"
                      />
                      <text
                        x={toSvgX(gx)}
                        y={VB_H - 6}
                        fill="#64748B"
                        fontSize="8.5"
                        fontFamily="ui-monospace, monospace"
                        textAnchor="middle"
                      >
                        {gx}
                      </text>
                    </g>
                  ))}
                  {[0, 9, thicknessMm].map((gy) => (
                    <g key={gy}>
                      <line
                        x1={PAD_L}
                        y1={toSvgY(gy)}
                        x2={VB_W - PAD_R}
                        y2={toSvgY(gy)}
                        stroke="#334155"
                        strokeOpacity="0.5"
                        strokeWidth="0.7"
                      />
                      <text
                        x={PAD_L - 5}
                        y={toSvgY(gy) + 3}
                        fill="#94A3B8"
                        fontSize="8.5"
                        fontFamily="ui-monospace, monospace"
                        textAnchor="end"
                      >
                        {gy}
                      </text>
                    </g>
                  ))}

                  {/* Filled door cross-section */}
                  <polygon
                    points={closedPolyMm.map((p) => `${toSvgX(p.x)},${toSvgY(p.y)}`).join(" ")}
                    fill={activeMat.frontBot}
                    fillOpacity="0.48"
                    stroke="#38BDF8"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />

                  {/* Draggable profile control nodes */}
                  {points.map((pt, idx) => (
                    <g
                      key={idx}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setDragPtIdx(idx);
                      }}
                      className="cursor-grab active:cursor-grabbing"
                    >
                      <circle cx={toSvgX(pt.x)} cy={toSvgY(pt.y)} r="8" fill="transparent" />
                      <circle
                        cx={toSvgX(pt.x)}
                        cy={toSvgY(pt.y)}
                        r="4.2"
                        fill={dragPtIdx === idx ? "#F59E0B" : "#38BDF8"}
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                    </g>
                  ))}

                  <text x={PAD_L + 4} y={12} fill="#94A3B8" fontSize="8.5" fontWeight="600">
                    Dış Kenar (0 mm) → İç Göbek ({MAX_PROF_W_MM} mm) • Kalınlık: {thicknessMm} mm
                  </text>
                </svg>
              </div>
            </div>

            {/* 2. Integrated Surface Finish & CNC Treatment */}
            <div className="p-3 rounded-2xl bg-[#1E2636]/90 border border-white/10 space-y-3">
              <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                <span>2. Kapak Yüzey İşlemi &amp; Desen</span>
              </div>

              {/* Surface Material Swatches */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {SURFACE_MATERIALS.map((mat) => {
                  const sel = surfaceMatId === mat.id;
                  return (
                    <button
                      key={mat.id}
                      type="button"
                      onClick={() => setSurfaceMatId(mat.id)}
                      className={`p-1.5 rounded-xl border flex flex-col items-center gap-1 transition cursor-pointer ${
                        sel
                          ? "bg-[#1B2C47] border-[#38BDF8] text-white"
                          : "bg-[#141A26] hover:bg-[#1B2333] border-white/10 text-slate-300"
                      }`}
                    >
                      <span
                        className="w-full h-5 rounded-lg border border-white/20"
                        style={{ background: mat.swatch }}
                      />
                      <span className="text-[9.5px] font-semibold leading-tight text-center">
                        {mat.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* CNC Pattern + Edge Banding */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <div className="text-[10.5px] font-semibold text-slate-400">Yüzey İşleme / Desen</div>
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        { id: "flat", lbl: "Düz" },
                        { id: "shaker", lbl: "Çerçeveli" },
                        { id: "fluted", lbl: "Çıtalı / Fitilli" },
                        { id: "arched", lbl: "Kemerli" },
                        { id: "center_glass", lbl: "Ortası Cam" },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSurfacePattern(p.id)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border transition cursor-pointer ${
                          surfacePattern === p.id
                            ? "bg-[#0284C7] border-sky-400 text-white"
                            : "bg-[#141A26] border-white/10 text-slate-300 hover:text-white"
                        }`}
                      >
                        {p.lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-[10.5px] font-semibold text-slate-400">Kenar Bandı &amp; Yüzey Cila</div>
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        { id: "pvc_08", lbl: "0.8mm PVC" },
                        { id: "bevel_paint", lbl: "45° Boyalı Pah" },
                        { id: "r2_soft", lbl: "R2 Yumuşak" },
                        { id: "matte_lacquer", lbl: "İpek Vernik" },
                      ] as const
                    ).map((et) => (
                      <button
                        key={et.id}
                        type="button"
                        onClick={() => setEdgeTreatment(et.id)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border transition cursor-pointer ${
                          edgeTreatment === et.id
                            ? "bg-[#0284C7] border-sky-400 text-white"
                            : "bg-[#141A26] border-white/10 text-slate-300 hover:text-white"
                        }`}
                      >
                        {et.lbl}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Live Interactive 3D Preview + Scalability Tester */}
          <div className="lg:col-span-5 space-y-3.5 flex flex-col">
            {/* 3D Interactive Door Preview */}
            <div className="p-3 rounded-2xl bg-[#1E2636]/90 border border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-100">
                  Canlı 3B Önizleme (Sürükleyip Döndür)
                </span>
                <div className="inline-flex p-0.5 rounded-lg bg-[#131924] border border-white/10">
                  <button
                    type="button"
                    onClick={() => setPreviewZoom("full")}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold flex items-center gap-1 cursor-pointer ${
                      previewZoom === "full" ? "bg-[#0284C7] text-white" : "text-slate-400"
                    }`}
                  >
                    <Maximize2 className="w-2.5 h-2.5" />
                    <span>Tam</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewZoom("section")}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold flex items-center gap-1 cursor-pointer ${
                      previewZoom === "section" ? "bg-[#0284C7] text-white" : "text-slate-400"
                    }`}
                  >
                    <ZoomIn className="w-2.5 h-2.5" />
                    <span>Kesit</span>
                  </button>
                </div>
              </div>

              <div
                className="relative rounded-xl bg-gradient-to-b from-[#131B2A] to-[#0E1420] border border-white/10 overflow-hidden cursor-grab active:cursor-grabbing select-none"
                onPointerDown={(e) => {
                  orbitDragRef.current = { startX: e.clientX, startYaw: yawDeg };
                }}
                onPointerMove={(e) => {
                  if (!orbitDragRef.current) return;
                  const dx = e.clientX - orbitDragRef.current.startX;
                  setYawDeg(Math.max(-42, Math.min(42, Math.round(orbitDragRef.current.startYaw + dx * 0.45))));
                }}
                onPointerUp={() => {
                  orbitDragRef.current = null;
                }}
                onPointerLeave={() => {
                  orbitDragRef.current = null;
                }}
              >
                <svg viewBox="0 0 304 252" className="w-full h-[228px] block" fill="none">
                  <defs>
                    <linearGradient id="cd_front_mat" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor={activeMat.frontTop} />
                      <stop offset="100%" stopColor={activeMat.frontBot} />
                    </linearGradient>
                    <linearGradient id="cd_glass_sheen" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.26" />
                      <stop offset="50%" stopColor="#94A3B8" stopOpacity="0.06" />
                      <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.16" />
                    </linearGradient>
                  </defs>

                  {/* Soft studio floor shadow */}
                  <ellipse cx="152" cy="236" rx="74" ry="8" fill="#000" fillOpacity="0.4" />

                  {/* 3D Side Thickness Face */}
                  <polygon
                    points={
                      preview3D.sideOnLeft
                        ? preview3D.polyStr([preview3D.sTop, preview3D.fTL, preview3D.fBL, preview3D.sBot])
                        : preview3D.polyStr([preview3D.fTR, preview3D.sTop, preview3D.sBot, preview3D.fBR])
                    }
                    fill={activeMat.sideColor}
                    stroke="#E2E8F0"
                    strokeOpacity="0.32"
                    strokeWidth="0.9"
                  />

                  {/* Main 3D Door Front Face */}
                  <polygon
                    points={preview3D.polyStr([preview3D.fTL, preview3D.fTR, preview3D.fBR, preview3D.fBL])}
                    fill="url(#cd_front_mat)"
                    stroke="#F8FAFC"
                    strokeOpacity="0.38"
                    strokeWidth="1"
                  />

                  {/* Wood grain vertical streaks */}
                  {activeMat.grain &&
                    [0.14, 0.28, 0.44, 0.62, 0.78, 0.90].map((u) => {
                      const p1 = preview3D.fp(u, 0.01);
                      const p2 = preview3D.fp(u, 0.99);
                      return (
                        <line
                          key={u}
                          x1={p1[0]}
                          y1={p1[1]}
                          x2={p2[0]}
                          y2={p2[1]}
                          stroke="#3E230E"
                          strokeOpacity="0.22"
                          strokeWidth="1"
                        />
                      );
                    })}

                  {/* Surface Pattern Rendering (Live 9-slice parametric scaling!) */}
                  {(surfacePattern === "shaker" || surfacePattern === "center_glass") &&
                    scaleReport.innerW >= 60 &&
                    scaleReport.innerH >= 40 && (() => {
                      const uPad = Math.min(0.32, 65 / Math.max(200, testWidthMm));
                      const vPad = Math.min(0.32, 65 / Math.max(180, testHeightMm));
                      const iTL = preview3D.fp(uPad, vPad);
                      const iTR = preview3D.fp(1 - uPad, vPad);
                      const iBR = preview3D.fp(1 - uPad, 1 - vPad);
                      const iBL = preview3D.fp(uPad, 1 - vPad);
                      return (
                        <polygon
                          points={preview3D.polyStr([iTL, iTR, iBR, iBL])}
                          fill={surfacePattern === "center_glass" ? "#0F172A" : activeMat.sideColor}
                          fillOpacity={surfacePattern === "center_glass" ? "0.72" : "0.42"}
                          stroke={surfacePattern === "center_glass" ? "#7DD3FC" : "#000"}
                          strokeOpacity={surfacePattern === "center_glass" ? "0.55" : "0.35"}
                          strokeWidth="1.1"
                        />
                      );
                    })()}

                  {surfacePattern === "fluted" &&
                    Array.from({ length: Math.min(20, Math.max(4, scaleReport.slatCount)) }).map(
                      (_, idx, arr) => {
                        const u = (idx + 1) / (arr.length + 1);
                        const p1 = preview3D.fp(u, 0.015);
                        const p2 = preview3D.fp(u, 0.985);
                        return (
                          <line
                            key={idx}
                            x1={p1[0]}
                            y1={p1[1]}
                            x2={p2[0]}
                            y2={p2[1]}
                            stroke="#1E120A"
                            strokeOpacity="0.42"
                            strokeWidth="1.2"
                          />
                        );
                      }
                    )}

                  {surfacePattern === "arched" && (() => {
                    const aL = preview3D.fp(0.14, 0.24);
                    const aC = preview3D.fp(0.5, 0.08);
                    const aR = preview3D.fp(0.86, 0.24);
                    const bR = preview3D.fp(0.86, 0.88);
                    const bL = preview3D.fp(0.14, 0.88);
                    return (
                      <path
                        d={`M ${bL[0]} ${bL[1]} L ${aL[0]} ${aL[1]} Q ${aC[0]} ${aC[1]} ${aR[0]} ${aR[1]} L ${bR[0]} ${bR[1]} Z`}
                        fill={activeMat.sideColor}
                        fillOpacity="0.34"
                        stroke="#F8FAFC"
                        strokeOpacity="0.32"
                        strokeWidth="1"
                      />
                    );
                  })()}

                  {/* Gloss / Glass reflection */}
                  {(activeMat.gloss || activeMat.glass) && (
                    <polygon
                      points={preview3D.polyStr([
                        preview3D.fp(0.05, 0.04),
                        preview3D.fp(0.52, 0.04),
                        preview3D.fp(0.28, 0.96),
                        preview3D.fp(0.05, 0.96),
                      ])}
                      fill="url(#cd_glass_sheen)"
                    />
                  )}

                  {/* Edge bevel / J-pull highlight */}
                  {(starter === "bevel_45" || starter === "j_pull") && (
                    <line
                      x1={preview3D.fTL[0]}
                      y1={preview3D.fTL[1] + 5}
                      x2={preview3D.fTR[0]}
                      y2={preview3D.fTR[1] + 5}
                      stroke="#38BDF8"
                      strokeOpacity="0.85"
                      strokeWidth="1.8"
                    />
                  )}

                  {/* Dimension badges on 3D preview */}
                  <text x="152" y="16" fill="#94A3B8" fontSize="9.5" fontFamily="ui-monospace, monospace" textAnchor="middle">
                    {testWidthMm} × {testHeightMm} × {thicknessMm} mm • Açı: {yawDeg}°
                  </text>
                </svg>

                {/* Orbit angle slider */}
                <div className="px-3 py-1.5 bg-[#121824]/90 border-t border-white/10 flex items-center gap-2">
                  <span className="text-[10px] text-slate-400 shrink-0">3B Açı</span>
                  <input
                    type="range"
                    min={-42}
                    max={42}
                    value={yawDeg}
                    onChange={(e) => setYawDeg(Number(e.target.value))}
                    className="flex-1 accent-[#38BDF8] cursor-pointer"
                  />
                  <span className="text-[10px] font-mono text-sky-300 w-9 text-right">{yawDeg}°</span>
                </div>
              </div>
            </div>

            {/* Live Scalability & Ratio Tester */}
            <div className="p-3 rounded-2xl bg-[#1E2636]/90 border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
                  <span>Ölçeklenebilirlik Testi</span>
                </span>
                <span className="text-[10px] font-mono text-slate-400">
                  {scaleReport.hinges} Menteşe
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1">
                {SCALE_PRESETS.map((sp) => {
                  const sel = testWidthMm === sp.w && testHeightMm === sp.h;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => {
                        setTestWidthMm(sp.w);
                        setTestHeightMm(sp.h);
                      }}
                      className={`py-1 px-1 rounded-lg border text-center transition cursor-pointer ${
                        sel
                          ? "bg-[#0284C7] border-sky-400 text-white"
                          : "bg-[#141A26] hover:bg-[#1B2333] border-white/10 text-slate-300"
                      }`}
                    >
                      <div className="text-[9.5px] font-bold leading-tight">{sp.label}</div>
                      <div className="text-[8.5px] font-mono opacity-80">
                        {sp.w}×{sp.h}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-slate-400">Test Genişlik</span>
                    <span className="font-mono font-bold text-white">{testWidthMm} mm</span>
                  </div>
                  <input
                    type="range"
                    min={250}
                    max={900}
                    step={10}
                    value={testWidthMm}
                    onChange={(e) => setTestWidthMm(Number(e.target.value))}
                    className="w-full accent-[#38BDF8] cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-slate-400">Test Yükseklik</span>
                    <span className="font-mono font-bold text-white">{testHeightMm} mm</span>
                  </div>
                  <input
                    type="range"
                    min={140}
                    max={2600}
                    step={20}
                    value={testHeightMm}
                    onChange={(e) => setTestHeightMm(Number(e.target.value))}
                    className="w-full accent-[#38BDF8] cursor-pointer"
                  />
                </div>
              </div>

              {/* Scalability Verdict */}
              <div
                className={`p-2.5 rounded-xl border flex items-start gap-2 text-[10.5px] ${
                  scaleReport.level === "error"
                    ? "bg-red-500/12 border-red-400/40 text-red-200"
                    : scaleReport.level === "warn"
                    ? "bg-amber-500/12 border-amber-400/40 text-amber-200"
                    : "bg-emerald-500/12 border-emerald-400/40 text-emerald-200"
                }`}
              >
                {scaleReport.level === "ok" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                )}
                <div className="min-w-0">
                  <div className="font-bold">{scaleReport.title}</div>
                  <div className="text-[10px] opacity-90 leading-snug">{scaleReport.detail}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-white/12 bg-[#1B2333]/90 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[10.5px] text-slate-400">
            Yüzey: <strong className="text-slate-200">{activeMat.label}</strong> • Kalınlık:{" "}
            <strong className="text-slate-200">{thicknessMm} mm</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-1.5 rounded-full bg-white/8 hover:bg-white/15 border border-white/12 text-xs font-semibold text-slate-200 cursor-pointer transition"
            >
              Vazgeç
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={scaleReport.level === "error"}
              className="px-5 py-1.5 rounded-full bg-gradient-to-r from-[#2563EB] to-[#0284C7] hover:brightness-110 disabled:opacity-45 text-xs font-bold text-white shadow-[0_0_16px_rgba(37,99,235,0.45)] cursor-pointer transition"
            >
              Kesiti Kaydet ve Uygula
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default CustomDoorSketchEditor;
