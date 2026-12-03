"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Camera,
  Sparkles,
  X,
  Download,
  Sliders,
  Sun,
  CheckCircle2,
  RefreshCw,
  Image as ImageIcon,
} from "lucide-react";
import { DEFAULT_MATERIALS, type DesignProject } from "@birim/core";

interface AiRenderStudioModalProps {
  isOpen: boolean;
  project: DesignProject;
  onClose: () => void;
}

type RenderAspectRatio = "16:9" | "9:16" | "4:5" | "1:1";

interface RenderStyleCard {
  id: string;
  labelTr: string;
  subtitleTr: string;
  kelvinShift: number;
  contrastGain: number;
  bloomStrength: number;
  vignetteStrength: number;
  clayDesaturate: boolean;
  swatch: string;
}

const RENDER_STYLES: readonly RenderStyleCard[] = [
  {
    id: "birim_loft",
    labelTr: "Birim Mimari Galeri Loft",
    subtitleTr: "Brüt beton, yüksek tavan ve dramatik doğal gün ışığı",
    kelvinShift: 6,
    contrastGain: 1.15,
    bloomStrength: 0.24,
    vignetteStrength: 0.26,
    clayDesaturate: false,
    swatch: "linear-gradient(135deg,#334155,#94A3B8,#E2C799)",
  },
  {
    id: "nordic_golden",
    labelTr: "İskandinav Gün Batımı",
    subtitleTr: "Golden hour sıcak güneş hüzmesi ve doğal ahşap dokusu",
    kelvinShift: 24,
    contrastGain: 1.11,
    bloomStrength: 0.32,
    vignetteStrength: 0.2,
    clayDesaturate: false,
    swatch: "linear-gradient(135deg,#92400E,#D97706,#FDE68A)",
  },
  {
    id: "milano_luxury_night",
    labelTr: "Milano Lüks Akşam (2700K LED)",
    subtitleTr: "Loş akşam atmosferi, sıcak gizli LED ve mermer yansıma",
    kelvinShift: 14,
    contrastGain: 1.24,
    bloomStrength: 0.38,
    vignetteStrength: 0.44,
    clayDesaturate: false,
    swatch: "linear-gradient(135deg,#0F172A,#1E293B,#D4A76A)",
  },
  {
    id: "japandi_studio",
    labelTr: "Japandi Minimalist Stüdyo",
    subtitleTr: "Yumuşak kuzey ışığı, mikro-beton ve dingin mat yüzeyler",
    kelvinShift: -5,
    contrastGain: 1.07,
    bloomStrength: 0.18,
    vignetteStrength: 0.16,
    clayDesaturate: false,
    swatch: "linear-gradient(135deg,#9CA3AF,#D1D5DB,#F3F4F6)",
  },
  {
    id: "architectural_clay",
    labelTr: "Mimari Beyaz Maket (Clay)",
    subtitleTr: "Saf ışık-gölge, derz ve kapak CNC kesit analizi",
    kelvinShift: -2,
    contrastGain: 1.2,
    bloomStrength: 0.14,
    vignetteStrength: 0.22,
    clayDesaturate: true,
    swatch: "linear-gradient(135deg,#64748B,#CBD5E1,#FFFFFF)",
  },
  {
    id: "catalog_packshot",
    labelTr: "Katalog Sonsuz Stüdyo",
    subtitleTr: "Üç noktalı softbox aydınlatma ile net katalog çekimi",
    kelvinShift: 0,
    contrastGain: 1.13,
    bloomStrength: 0.16,
    vignetteStrength: 0.1,
    clayDesaturate: false,
    swatch: "linear-gradient(135deg,#E2E8F0,#F8FAFC,#CBD5E1)",
  },
];

interface GeneratedRenderItem {
  id: string;
  styleLabel: string;
  aspectRatio: RenderAspectRatio;
  engineLabel: string;
  rawBeforeUrl: string;
  renderedUrl: string;
  promptUsed: string;
  createdAtLabel: string;
}

function captureActiveWebglViewportDataUrl(): string | null {
  if (typeof document === "undefined") return null;
  const canvases = Array.from(document.querySelectorAll("canvas"));
  if (canvases.length === 0) return null;
  // Pick the largest visible Three.js WebGL canvas
  const sorted = canvases.sort(
    (a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight
  );
  for (const cv of sorted) {
    try {
      if (cv.width > 64 && cv.height > 64) {
        const url = cv.toDataURL("image/png");
        if (url && url.length > 512) return url;
      }
    } catch {
      // Ignore tainted canvas if any
    }
  }
  return null;
}

async function runStudioHdrMultipassRender(params: {
  sourceDataUrl: string | null;
  aspectRatio: RenderAspectRatio;
  resolutionScale: 1 | 2;
  style: RenderStyleCard;
  project: DesignProject;
  includeSpecOverlay: boolean;
}): Promise<{ rawCropUrl: string; renderedUrl: string }> {
  const baseLong = params.resolutionScale === 2 ? 2560 : 1600;
  const dims: Record<RenderAspectRatio, [number, number]> = {
    "16:9": [baseLong, Math.round((baseLong * 9) / 16)],
    "9:16": [Math.round((baseLong * 9) / 16), baseLong],
    "4:5": [Math.round((baseLong * 4) / 5), baseLong],
    "1:1": [baseLong, baseLong],
  };
  const [outW, outH] = dims[params.aspectRatio];

  const rawCanvas = document.createElement("canvas");
  rawCanvas.width = outW;
  rawCanvas.height = outH;
  const rCtx = rawCanvas.getContext("2d")!;

  if (params.sourceDataUrl) {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const im = new window.Image();
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = params.sourceDataUrl!;
    });
    // Cover-crop cleanly to target aspect ratio
    const srcRatio = img.width / Math.max(1, img.height);
    const dstRatio = outW / outH;
    let sx = 0;
    let sy = 0;
    let sw = img.width;
    let sh = img.height;
    if (srcRatio > dstRatio) {
      sw = Math.round(img.height * dstRatio);
      sx = Math.round((img.width - sw) / 2);
    } else {
      sh = Math.round(img.width / dstRatio);
      sy = Math.round((img.height - sh) / 2);
    }
    rCtx.imageSmoothingEnabled = true;
    rCtx.imageSmoothingQuality = "high";
    rCtx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
  } else {
    // Architectural fallback elevation canvas when 3D WebGL is hidden
    const grad = rCtx.createLinearGradient(0, 0, outW, outH);
    grad.addColorStop(0, "#1E2430");
    grad.addColorStop(1, "#0F141D");
    rCtx.fillStyle = grad;
    rCtx.fillRect(0, 0, outW, outH);
  }

  const rawCropUrl = rawCanvas.toDataURL("image/jpeg", 0.92);

  // PASS 2: HDR Tonemapping, Kelvin Color Grading, Soft GI Bloom & Architectural Sunlight Shafts
  const outCanvas = document.createElement("canvas");
  outCanvas.width = outW;
  outCanvas.height = outH;
  const ctx = outCanvas.getContext("2d")!;

  const st = params.style;
  const satPct = st.clayDesaturate ? 8 : 108;
  const contrastPct = Math.round(st.contrastGain * 100);
  const brightPct = st.id === "milano_luxury_night" ? 94 : 104;

  ctx.filter = `contrast(${contrastPct}%) saturate(${satPct}%) brightness(${brightPct}%)`;
  ctx.drawImage(rawCanvas, 0, 0, outW, outH);
  ctx.filter = "none";

  // Soft Global Illumination Bloom Pass
  if (st.bloomStrength > 0.05) {
    const bloomCanvas = document.createElement("canvas");
    bloomCanvas.width = Math.round(outW / 4);
    bloomCanvas.height = Math.round(outH / 4);
    const bCtx = bloomCanvas.getContext("2d")!;
    bCtx.filter = "blur(14px) brightness(125%)";
    bCtx.drawImage(rawCanvas, 0, 0, bloomCanvas.width, bloomCanvas.height);

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = st.bloomStrength;
    ctx.drawImage(bloomCanvas, 0, 0, outW, outH);
    ctx.restore();
  }

  // Directional Architectural Window Daylight / Warm Kelvin Wash
  ctx.save();
  ctx.globalCompositeOperation = "soft-light";
  const lightGrad = ctx.createLinearGradient(0, 0, outW * 0.85, outH);
  if (st.kelvinShift > 12) {
    lightGrad.addColorStop(0, "rgba(255, 214, 153, 0.34)");
    lightGrad.addColorStop(0.6, "rgba(255, 236, 209, 0.10)");
    lightGrad.addColorStop(1, "rgba(15, 23, 42, 0.25)");
  } else if (st.kelvinShift < 0) {
    lightGrad.addColorStop(0, "rgba(224, 242, 254, 0.24)");
    lightGrad.addColorStop(1, "rgba(30, 41, 59, 0.20)");
  } else {
    lightGrad.addColorStop(0, "rgba(255, 250, 240, 0.22)");
    lightGrad.addColorStop(1, "rgba(15, 20, 29, 0.24)");
  }
  ctx.fillStyle = lightGrad;
  ctx.fillRect(0, 0, outW, outH);
  ctx.restore();

  // Subtle Architectural Contact Vignette
  if (st.vignetteStrength > 0.05) {
    const vig = ctx.createRadialGradient(
      outW * 0.5,
      outH * 0.48,
      Math.min(outW, outH) * 0.32,
      outW * 0.5,
      outH * 0.5,
      Math.max(outW, outH) * 0.72
    );
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, `rgba(8,11,18,${st.vignetteStrength})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, outW, outH);
  }

  // Optional Subtle Architectural Spec Strip at Bottom
  if (params.includeSpecOverlay) {
    const mainMods = params.project.modules.filter((m) => m.category !== "complementary");
    const doorMatId = mainMods[0]?.carcass.doorMaterialId || "mat_lacquer_cashmere";
    const doorMatName =
      DEFAULT_MATERIALS.find((m) => m.id === doorMatId)?.name || "İpek Mat Kaşmir";
    const barH = Math.max(46, Math.round(outH * 0.052));
    ctx.fillStyle = "rgba(12, 16, 23, 0.82)";
    ctx.fillRect(0, outH - barH, outW, barH);
    ctx.fillStyle = "#D4A76A";
    ctx.fillRect(0, outH - barH, outW, 2);

    ctx.fillStyle = "#F8FAFC";
    ctx.font = `600 ${Math.max(14, Math.round(barH * 0.34))}px system-ui, sans-serif`;
    ctx.fillText(
      `${params.project.title || "Birim Tasarım"} · ${st.labelTr}`,
      Math.round(outW * 0.028),
      outH - Math.round(barH * 0.36)
    );

    ctx.fillStyle = "#CBD5E1";
    ctx.textAlign = "right";
    ctx.font = `500 ${Math.max(12, Math.round(barH * 0.28))}px monospace`;
    ctx.fillText(
      `${mainMods.length} Modül · ${doorMatName} · ${params.aspectRatio}`,
      outW - Math.round(outW * 0.028),
      outH - Math.round(barH * 0.36)
    );
  }

  const renderedUrl = outCanvas.toDataURL("image/png");
  return { rawCropUrl, renderedUrl };
}

export const AiRenderStudioModal: React.FC<AiRenderStudioModalProps> = ({
  isOpen,
  project,
  onClose,
}) => {
  const [mounted, setMounted] = useState(false);
  const [selectedStyleId, setSelectedStyleId] = useState<string>("birim_loft");
  const [aspectRatio, setAspectRatio] = useState<RenderAspectRatio>("16:9");
  const [resolutionScale, setResolutionScale] = useState<1 | 2>(1);
  const [customNote, setCustomNote] = useState<string>("");
  const [includeSpecOverlay, setIncludeSpecOverlay] = useState<boolean>(true);
  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [compareSplitPct, setCompareSplitPct] = useState<number>(78);
  const [gallery, setGallery] = useState<GeneratedRenderItem[]>([]);
  const [activeRenderId, setActiveRenderId] = useState<string | null>(null);
  const capturedLiveUrlRef = useRef<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Capture fresh 3D WebGL frame immediately when modal opens
  useEffect(() => {
    if (!isOpen) return;
    capturedLiveUrlRef.current = captureActiveWebglViewportDataUrl();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  const activeStyle =
    RENDER_STYLES.find((s) => s.id === selectedStyleId) || RENDER_STYLES[0];
  const activeRender =
    gallery.find((g) => g.id === activeRenderId) || gallery[0] || null;

  const handleGenerateRender = async () => {
    setIsRendering(true);
    const liveUrl = captureActiveWebglViewportDataUrl() || capturedLiveUrlRef.current;
    capturedLiveUrlRef.current = liveUrl;

    const mainMods = project.modules.filter((m) => m.category !== "complementary");
    const firstMod = mainMods[0];

    let cloudDataUrl: string | null = null;
    let promptUsed = activeStyle.subtitleTr;
    let engineLabel = "Birim Stüdyo HDR Çok Katmanlı Render";

    try {
      const apiRes = await fetch("/api/saas/ai-render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          styleId: selectedStyleId,
          aspectRatio,
          customPromptNote: customNote,
          viewportPngDataUrl: liveUrl,
          sceneSummary: {
            projectName: project.title,
            moduleCount: mainMods.length,
            wallWidthMm: project.space.walls[0]?.length || 3600,
            ceilingHeightMm: project.space.ceilingHeight || 2600,
            bodyMaterialId: firstMod?.carcass.bodyMaterialId,
            doorMaterialId: firstMod?.carcass.doorMaterialId,
            doorProfile: firstMod?.carcass.crossSectionProfile,
          },
        }),
      });
      if (apiRes.ok) {
        const json = (await apiRes.json()) as {
          ok?: boolean;
          engineMode?: string;
          renderedDataUrl?: string;
          synthesizedPrompt?: string;
        };
        if (json.synthesizedPrompt) promptUsed = json.synthesizedPrompt;
        if (json.engineMode === "cloud_gemini_img2img" && json.renderedDataUrl) {
          cloudDataUrl = json.renderedDataUrl;
          engineLabel = "Gemini AI Fotogerçekçi Render (img2img)";
        }
      }
    } catch {
      // Offline / local studio render pass
    }

    const localPasses = await runStudioHdrMultipassRender({
      sourceDataUrl: cloudDataUrl || liveUrl,
      aspectRatio,
      resolutionScale,
      style: activeStyle,
      project,
      includeSpecOverlay,
    });

    const item: GeneratedRenderItem = {
      id: `ren_${Date.now().toString(36)}`,
      styleLabel: activeStyle.labelTr,
      aspectRatio,
      engineLabel,
      rawBeforeUrl: localPasses.rawCropUrl,
      renderedUrl: cloudDataUrl ? localPasses.renderedUrl : localPasses.renderedUrl,
      promptUsed,
      createdAtLabel: new Date().toLocaleTimeString("tr-TR", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    setGallery((prev) => [item, ...prev.slice(0, 7)]);
    setActiveRenderId(item.id);
    setIsRendering(false);
  };

  // Auto-generate initial preview on first open
  useEffect(() => {
    if (isOpen && gallery.length === 0 && !isRendering) {
      handleGenerateRender();
    }
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleDownloadActive = () => {
    if (!activeRender) return;
    const a = document.createElement("a");
    a.href = activeRender.renderedUrl;
    a.download = `birim-ai-render-${activeRender.aspectRatio.replace(":", "x")}-${Date.now()}.png`;
    a.click();
  };

  if (!mounted || !isOpen) return null;

  return createPortal(
    <div
      data-testid="v11-ai-render-modal"
      className="fixed inset-0 z-[135] bg-black/80 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5"
    >
      <div className="w-full max-w-[1340px] h-[92vh] rounded-3xl bg-[#0D121B] border border-white/15 shadow-[0_32px_90px_rgba(0,0,0,0.82)] text-slate-100 flex flex-col overflow-hidden">
        {/* HEADER */}
        <header className="px-5 py-3.5 bg-[#141B27] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#D4A76A] via-[#B68544] to-[#0284C7] text-[#11151C] flex items-center justify-center shadow-lg shrink-0">
              <Camera className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                AI Destekli Fotogerçekçi Render &amp; Mimari Atmosfer Stüdyosu
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Canlı 3B sahne geometrisini koruyarak malzeme, doğal ışık, gizli LED ve mekân atmosferi üretir
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeRender && (
              <button
                type="button"
                onClick={handleDownloadActive}
                className="px-3.5 py-2 rounded-xl bg-[#D4A76A] hover:brightness-110 text-[#11151C] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PNG İndir</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="w-9 h-9 rounded-xl bg-white/[0.06] hover:bg-rose-500/25 border border-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* BODY */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
          {/* LEFT CONTROLS (4 COLS) */}
          <aside className="lg:col-span-4 p-4 border-b lg:border-b-0 lg:border-r border-white/10 bg-[#111723] overflow-y-auto space-y-4">
            {/* Aspect Ratio Selector (16:9 Presentation, 9:16 Reels/Shorts per Birim Brand Rule, 4:5 Catalog, 1:1) */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#D4A76A]">
                Kadraj &amp; Paylaşım Formatı
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: "16:9", sub: "Sunum" },
                    { id: "9:16", sub: "Reels/Shorts" },
                    { id: "4:5", sub: "Katalog" },
                    { id: "1:1", sub: "Kare" },
                  ] as const
                ).map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setAspectRatio(fmt.id)}
                    className={`py-2 px-1.5 rounded-xl border text-center transition cursor-pointer ${
                      aspectRatio === fmt.id
                        ? "bg-[#D4A76A]/22 border-[#D4A76A] text-[#F5DFC0]"
                        : "bg-white/[0.04] border-white/10 text-slate-300 hover:text-white"
                    }`}
                  >
                    <div className="text-xs font-bold font-mono">{fmt.id}</div>
                    <div className="text-[9.5px] text-slate-400">{fmt.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* 6 Architectural Atmosphere Styles */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                <Sun className="w-3.5 h-3.5" />
                <span>Mimari Mekan &amp; Işık Atmosferi (6)</span>
              </span>
              <div className="grid grid-cols-1 gap-1.5">
                {RENDER_STYLES.map((st) => {
                  const sel = selectedStyleId === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setSelectedStyleId(st.id)}
                      className={`p-2.5 rounded-xl border flex items-center gap-2.5 text-left transition cursor-pointer ${
                        sel
                          ? "bg-gradient-to-r from-[#2B231A] to-[#172030] border-[#D4A76A] text-white"
                          : "bg-white/[0.03] hover:bg-white/[0.07] border-white/10 text-slate-300"
                      }`}
                    >
                      <span
                        style={{ background: st.swatch }}
                        className="w-9 h-9 rounded-xl border border-white/20 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{st.labelTr}</div>
                        <div className="text-[10px] text-slate-400 line-clamp-1">
                          {st.subtitleTr}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Resolution & Custom Prompt Direction */}
            <div className="space-y-2 pt-1 border-t border-white/10">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">Çözünürlük Kalitesi</span>
                <div className="flex items-center gap-1 p-0.5 rounded-lg bg-black/40 border border-white/10">
                  <button
                    type="button"
                    onClick={() => setResolutionScale(1)}
                    className={`px-2.5 py-1 rounded-md text-[10.5px] font-bold cursor-pointer ${
                      resolutionScale === 1 ? "bg-sky-600 text-white" : "text-slate-400"
                    }`}
                  >
                    HD Hızlı
                  </button>
                  <button
                    type="button"
                    onClick={() => setResolutionScale(2)}
                    className={`px-2.5 py-1 rounded-md text-[10.5px] font-bold cursor-pointer ${
                      resolutionScale === 2 ? "bg-sky-600 text-white" : "text-slate-400"
                    }`}
                  >
                    Ultra 2.5K
                  </button>
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] text-slate-400">Ek Sahne / Dekor Notu (İsteğe Bağlı)</span>
                <input
                  type="text"
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="Örn: Tezgah üzerinde seramik vazo, sabah güneşi, keten perde..."
                  className="w-full h-8 px-2.5 rounded-xl bg-black/45 border border-white/15 text-xs text-white"
                />
              </label>

              <label className="flex items-center gap-2 text-xs text-slate-300 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeSpecOverlay}
                  onChange={(e) => setIncludeSpecOverlay(e.target.checked)}
                />
                <span>Alt bantta proje &amp; malzeme künyesini göster</span>
              </label>
            </div>

            <button
              type="button"
              disabled={isRendering}
              data-testid="ai-render-generate-btn"
              onClick={handleGenerateRender}
              className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-[#D4A76A] to-[#B68544] hover:brightness-110 text-[#11151C] text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_10px_28px_rgba(212,167,106,0.34)] cursor-pointer transition"
            >
              {isRendering ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>AI Render İşleniyor...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>AI Fotogerçekçi Render Üret</span>
                </>
              )}
            </button>
          </aside>

          {/* RIGHT VIEWPORT PREVIEW + BEFORE/AFTER COMPARE + GALLERY (8 COLS) */}
          <main className="lg:col-span-8 p-4 bg-[#090D14] flex flex-col justify-between gap-3 overflow-y-auto">
            {activeRender ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#131A26] border border-white/10 text-xs">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="font-bold text-white">{activeRender.styleLabel}</span>
                    <span className="px-2 py-0.5 rounded bg-white/10 font-mono text-[10px] text-[#D4A76A]">
                      {activeRender.engineLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Sliders className="w-3.5 h-3.5 text-sky-300" />
                    <span className="text-[11px] text-slate-300">Önce / Sonra Kıyasla:</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={compareSplitPct}
                      onChange={(e) => setCompareSplitPct(Number(e.target.value))}
                      className="w-28 accent-[#D4A76A]"
                    />
                  </div>
                </div>

                {/* Interactive Split Before/After Stage */}
                <div className="flex-1 min-h-[340px] rounded-2xl bg-black/60 border border-white/10 flex items-center justify-center p-3 overflow-hidden relative">
                  <div className="relative max-h-[54vh] flex items-center justify-center overflow-hidden rounded-xl shadow-2xl border border-white/15">
                    <img
                      src={activeRender.rawBeforeUrl}
                      alt="Ham 3B Sahne"
                      className="max-h-[54vh] w-auto object-contain block select-none"
                    />
                    <div
                      style={{ clipPath: `inset(0 ${100 - compareSplitPct}% 0 0)` }}
                      className="absolute inset-0 pointer-events-none"
                    >
                      <img
                        src={activeRender.renderedUrl}
                        alt="AI Fotogerçekçi Render"
                        className="w-full h-full object-contain block select-none"
                      />
                    </div>
                    <div
                      style={{ left: `${compareSplitPct}%` }}
                      className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[#D4A76A] shadow-[0_0_10px_rgba(212,167,106,0.9)]"
                    />
                  </div>
                </div>

                {/* Render History Filmstrip */}
                <div className="space-y-1.5 shrink-0">
                  <div className="text-[10.5px] font-bold text-slate-400 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-[#D4A76A]" />
                    <span>Üretilen Render Galerisi ({gallery.length})</span>
                  </div>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {gallery.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setActiveRenderId(g.id)}
                        className={`shrink-0 p-1.5 rounded-xl border flex items-center gap-2 transition cursor-pointer ${
                          activeRender.id === g.id
                            ? "bg-[#1B2434] border-[#D4A76A]"
                            : "bg-white/[0.03] border-white/10 opacity-75 hover:opacity-100"
                        }`}
                      >
                        <img
                          src={g.renderedUrl}
                          alt={g.styleLabel}
                          className="w-14 h-10 object-cover rounded-lg"
                        />
                        <div className="text-left pr-1">
                          <div className="text-[10.5px] font-bold text-slate-100 max-w-[110px] truncate">
                            {g.styleLabel}
                          </div>
                          <div className="text-[9.5px] font-mono text-slate-400">
                            {g.aspectRatio} · {g.createdAtLabel}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
                3B sahne yakalanıyor...
              </div>
            )}
          </main>
        </div>
      </div>
    </div>,
    document.body
  );
};
