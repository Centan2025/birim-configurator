"use client";

import React, { useState, useRef, useEffect } from "react";
import { computeSunLightingForHour } from "./engines/sunSimulationEngine";
import {
  Eye,
  EyeOff,
  Ruler,
  SlidersHorizontal,
  Maximize2,
  DoorOpen,
  Shirt,
  Sun,
  Moon,
  Scissors,
  Box,
  Download,
  Move,
  Palette,
  PaintBucket,
  Camera,
  ChevronDown,
  Undo2,
  Redo2,
  Scan,
  Focus,
} from "lucide-react";
import type { ModuleInstance } from "@birim/core";
import type { ViewportRenderStyle } from "../store/useConfiguratorStore";
import { SectionPlaneMiniMap } from "./SectionPlaneMiniMap";
import { AnimatedPopoverPresence } from "./AnimatedWindowPresence";

export interface BottomSceneDockProps {
  activeModule?: ModuleInstance;
  doorOpenAngleDeg: number;
  onChangeDoorAngle: (deg: number, animated?: boolean) => void;
  doorsHidden: boolean;
  onToggleDoorsHidden: () => void;
  showDimensions: boolean;
  onToggleDimensions: () => void;
  showInteriorProps: boolean;
  onToggleInteriorProps: () => void;
  renderStyle: ViewportRenderStyle;
  onChangeRenderStyle: (style: ViewportRenderStyle) => void;
  cncXrayMode: boolean;
  onToggleCncXray: () => void;
  explodedFactor: number;
  onChangeExplodedFactor: (val: number) => void;
  isSimpleTier: boolean;
  projectId: string;
  isShowroom?: boolean;
  isQuickPaletteOpen?: boolean;
  onToggleQuickPalette?: () => void;
  paintToolMode?: "none" | "paint" | "eyedropper";
  onTogglePaintBucket?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  /** Mobil/tablet alt çekmece açıkken dock'u çakışmayı önlemek için gizler. */
  isHiddenOnCompactSheet?: boolean;
}

export const BottomSceneDock: React.FC<BottomSceneDockProps> = React.memo(
  ({
    activeModule,
    doorOpenAngleDeg,
    onChangeDoorAngle,
    doorsHidden,
    onToggleDoorsHidden,
    showDimensions,
    onToggleDimensions,
    showInteriorProps,
    onToggleInteriorProps,
    renderStyle,
    onChangeRenderStyle,
    cncXrayMode,
    onToggleCncXray,
    explodedFactor,
    onChangeExplodedFactor,
    isSimpleTier,
    projectId,
    isShowroom = false,
    isQuickPaletteOpen = false,
    onToggleQuickPalette,
    paintToolMode = "none",
    onTogglePaintBucket,
    canUndo = false,
    canRedo = false,
    onUndo,
    onRedo,
    isHiddenOnCompactSheet = false,
  }) => {
    const [scenePopoverOpen, setScenePopoverOpen] = useState(false);
    const [cameraMenuOpen, setCameraMenuOpen] = useState(false);
    const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
    const [viewMenuOpen, setViewMenuOpen] = useState(false);
    const [sectionPopoverOpen, setSectionPopoverOpen] = useState(false);
    const [activeCam, setActiveCam] = useState<"hero" | "room_front_persp" | "focus_module" | "front" | "side">("hero");
    const [lightMode, setLightMode] = useState<"daylight" | "showroom_warm" | "night_led">(
      "daylight"
    );
    const [sunHour, setSunHour] = useState<number>(13);
    const [floorId, setFloorId] = useState<string>("oak_parquet");
    const [sectionAxis, setSectionAxis] = useState<null | "X" | "Z">(null);
    const [sectionRatio, setSectionRatio] = useState<number>(0.5);
    const [renderingPhoto, setRenderingPhoto] = useState(false);
    const [moveMode3D, setMoveMode3D] = useState(false);
    const [humanScaleVisible, setHumanScaleVisible] = useState(false);
    const [soloModuleMode, setSoloModuleMode] = useState(false);
    const [emptySpaceShowAll, setEmptySpaceShowAll] = useState(false);

    useEffect(() => {
      if (typeof window === "undefined") return;
      const onSoloSync = (ev: Event) => {
        const d = (ev as CustomEvent<{ enabled?: boolean; showAll?: boolean }>).detail;
        if (typeof d?.enabled === "boolean") setSoloModuleMode(d.enabled);
        if (typeof d?.showAll === "boolean") setEmptySpaceShowAll(d.showAll);
      };
      window.addEventListener("birim:solo-module-state-changed", onSoloSync);
      return () => window.removeEventListener("birim:solo-module-state-changed", onSoloSync);
    }, []);

    const toggleSoloModule = () => {
      // 3-way cycle: Oda -> Boş Uzay (Tümü) -> Boş Uzay (Tekil) -> Oda
      let nextEnabled = false;
      let nextShowAll = false;
      if (!soloModuleMode) {
        nextEnabled = true;
        nextShowAll = true;
      } else if (emptySpaceShowAll) {
        nextEnabled = true;
        nextShowAll = false;
      } else {
        nextEnabled = false;
        nextShowAll = false;
      }
      setSoloModuleMode(nextEnabled);
      setEmptySpaceShowAll(nextShowAll);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("birim:set-solo-module", { detail: { enabled: nextEnabled, showAll: nextShowAll } }));
        if (nextEnabled && !nextShowAll) {
          setActiveCam("focus_module");
          window.dispatchEvent(new CustomEvent("birim:fit-camera-3d", { detail: "focus_module" }));
        }
      }
    };
    const popRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
      if (!scenePopoverOpen && !cameraMenuOpen && !mobileMoreOpen && !viewMenuOpen) return;
      const onDown = (e: MouseEvent) => {
        if (popRef.current && !popRef.current.contains(e.target as Node)) {
          setScenePopoverOpen(false);
          setCameraMenuOpen(false);
          setMobileMoreOpen(false);
          setViewMenuOpen(false);
          // Not: sectionPopoverOpen dışarı tıklanınca kapanmaz; kullanıcı 3B sahneyi döndürürken kesit hizasını rahatça ayarlayabilir.
        }
      };
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          setScenePopoverOpen(false);
          setCameraMenuOpen(false);
          setMobileMoreOpen(false);
          setViewMenuOpen(false);
        }
      };
      document.addEventListener("mousedown", onDown);
      window.addEventListener("keydown", onKey);
      return () => {
        document.removeEventListener("mousedown", onDown);
        window.removeEventListener("keydown", onKey);
      };
    }, [scenePopoverOpen, cameraMenuOpen, mobileMoreOpen, viewMenuOpen]);

    const triggerCamera = (preset: "hero" | "room_front_persp" | "focus_module" | "front" | "side") => {
      setActiveCam(preset);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("birim:fit-camera-3d", { detail: preset }));
      }
    };

    const applyLighting = (mode: "daylight" | "showroom_warm" | "night_led") => {
      setLightMode(mode);
      if (mode === "daylight") setSunHour(13);
      else if (mode === "showroom_warm") setSunHour(18);
      else setSunHour(21.5);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("birim:set-lighting-preset", { detail: mode }));
      }
    };

    const applySunHour = (nextHour: number) => {
      const clamped = Math.max(6, Math.min(23, Math.round(nextHour * 2) / 2));
      setSunHour(clamped);
      const frame = computeSunLightingForHour(clamped);
      setLightMode(frame.mappedPreset);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("birim:set-sun-hour", { detail: clamped }));
      }
    };

    const applyFloor = (styleId: string) => {
      setFloorId(styleId);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("birim:set-floor-style", { detail: styleId }));
      }
    };

    const syncSection3D = (axis: null | "X" | "Z", ratioVal: number) => {
      setSectionAxis(axis);
      setSectionRatio(ratioVal);
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("birim:set-section-3d", { detail: { axis, ratio: ratioVal } })
        );
      }
    };

    const doorOpenPct = Math.round(Math.min(100, Math.max(0, (doorOpenAngleDeg / 85) * 100)));

    return (
      <div
        ref={popRef}
        data-testid="v11-bottom-scene-dock"
        style={{ bottom: "max(1rem, env(safe-area-inset-bottom))" }}
        className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-[36] max-w-[calc(100vw-24px)] flex flex-col items-center transition-all duration-200 ${
          isHiddenOnCompactSheet ? "opacity-0 translate-y-6 pointer-events-none" : "opacity-100 translate-y-0"
        }`}
      >
        {/* ETKİLEŞİMLİ 3B GÖRSEL KESİT MİNİ PLAN PENCERESİ (Animasyonlu) */}
        <AnimatedPopoverPresence isOpen={Boolean(sectionPopoverOpen && activeModule)} origin="bottom">
          {activeModule && (
            <div className="mb-2.5 w-80 max-w-[calc(100vw-24px)]">
              <SectionPlaneMiniMap
                activeModule={activeModule}
                axis={sectionAxis || "X"}
                ratio={sectionRatio}
                compact={true}
                onChangeAxis={(nextAx) => syncSection3D(nextAx, sectionRatio)}
                onChangeRatio={(nextR) => syncSection3D(sectionAxis || "X", nextR)}
                onMinimize={() => setSectionPopoverOpen(false)}
                onClose={() => {
                  syncSection3D(null, sectionRatio);
                  setSectionPopoverOpen(false);
                }}
              />
            </div>
          )}
        </AnimatedPopoverPresence>

        {/* YÜZEN SAHNE, GÖRÜNÜM & IŞIK POPOVER (Animasyonlu + Dramatik Cam — Ultra PBR düğmesinin tam üstüne hizalı) */}
        <AnimatedPopoverPresence
          isOpen={scenePopoverOpen}
          origin="bottom"
          className={`self-end max-sm:self-center ${!isShowroom && (onUndo || onRedo) ? "mr-[82px] max-sm:mr-0" : "mr-1 max-sm:mr-0"}`}
        >
          <div
            data-testid="v11-scene-settings-popover"
            className="birim-dramatic-panel mb-2.5 w-80 max-w-[calc(100vw-24px)] rounded-3xl bg-[#2A313F]/68 backdrop-blur-2xl border border-white/[0.22] ring-1 ring-black/60 shadow-[0_26px_64px_rgba(0,0,0,0.62)] p-4 space-y-3.5 text-xs text-[#F3F4F6]"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-[13px]">Sahne, Işık ve Görünüm</span>
              <button
                type="button"
                onClick={() => setScenePopoverOpen(false)}
                className="w-6 h-6 rounded-full hover:bg-[#EFECE4] text-slate-300 hover:text-[#141413] flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10.5px] font-semibold text-slate-300">Stüdyo Aydınlatması</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "daylight", label: "Gün Işığı", icon: Sun },
                    { id: "showroom_warm", label: "3000K Sıcak", icon: Sun },
                    { id: "night_led", label: "Gece & LED", icon: Moon },
                  ] as const
                ).map((lp) => {
                  const Icon = lp.icon;
                  const active = lightMode === lp.id;
                  return (
                    <button
                      key={lp.id}
                      type="button"
                      onClick={() => applyLighting(lp.id)}
                      className={`py-2 px-2 rounded-2xl font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        active
                          ? "bg-[#141413] text-white"
                          : "bg-white hover:bg-[#EFECE4] border border-[#E5DFD3] text-[#44403C]"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{lp.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* V15 Güneş Işığı & Saat Simülasyonu */}
            <div data-testid="v15-sun-simulation-control" className="space-y-1.5 pt-1 border-t border-white/10">
              {(() => {
                const sf = computeSunLightingForHour(sunHour);
                return (
                  <>
                    <div className="flex items-center justify-between text-[10.5px]">
                      <span className="font-semibold text-slate-300">Güneş &amp; Saat Simülasyonu</span>
                      <span className="font-mono font-bold text-sky-300">
                        {sf.formattedTime} • {sf.phaseLabelTr} ({sf.kelvinLabel})
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Güneş saati simülasyonu"
                      min={6}
                      max={23}
                      step={0.5}
                      value={sunHour}
                      onChange={(e) => applySunHour(Number(e.target.value))}
                      className="w-full accent-sky-400 cursor-pointer"
                    />
                    <div className="grid grid-cols-4 gap-1">
                      {[
                        { h: 8.5, lbl: "08:30" },
                        { h: 13, lbl: "13:00" },
                        { h: 18, lbl: "18:00" },
                        { h: 21.5, lbl: "21:30" },
                      ].map((t) => (
                        <button
                          key={t.h}
                          type="button"
                          onClick={() => applySunHour(t.h)}
                          className={`py-1 rounded-lg text-[10px] font-mono font-semibold transition cursor-pointer ${
                            Math.abs(sunHour - t.h) < 0.3
                              ? "bg-[#141413] text-white"
                              : "bg-white/10 hover:bg-white/20 text-slate-200"
                          }`}
                        >
                          {t.lbl}
                        </button>
                      ))}
                    </div>
                  </>
                );
              })()}
            </div>

            <div className="space-y-1.5">
              <div className="text-[10.5px] font-semibold text-slate-300">Zemin Kaplaması</div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: "oak_parquet", label: "Doğal Meşe" },
                  { id: "walnut_parquet", label: "Koyu Ceviz" },
                  { id: "travertine", label: "Traverten" },
                  { id: "neolith_calacatta", label: "Mermer" },
                  { id: "microcement", label: "Mikrobeton" },
                  { id: "studio", label: "Saf Stüdyo" },
                ].map((fl) => (
                  <button
                    key={fl.id}
                    type="button"
                    onClick={() => applyFloor(fl.id)}
                    className={`py-1.5 px-2 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
                      floorId === fl.id
                        ? "bg-[#141413] text-white"
                        : "bg-white hover:bg-[#EFECE4] border border-[#E5DFD3] text-[#44403C]"
                    }`}
                  >
                    {fl.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10.5px] font-semibold text-slate-300">Görünüm Stili</div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onChangeRenderStyle("solid");
                    if (cncXrayMode) onToggleCncXray();
                  }}
                  className={`py-1.5 px-2 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
                    renderStyle === "solid" && !cncXrayMode
                      ? "bg-[#0284C7] text-white shadow-sm"
                      : "bg-white hover:bg-[#EFECE4] border border-[#E5DFD3]"
                  }`}
                >
                  Gerçekçi
                </button>
                <button
                  type="button"
                  data-testid="v11-render-style-clay-btn"
                  onClick={() => {
                    onChangeRenderStyle(renderStyle === "clay" ? "solid" : "clay");
                    if (cncXrayMode) onToggleCncXray();
                  }}
                  className={`py-1.5 px-2 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
                    renderStyle === "clay"
                      ? "bg-[#0284C7] text-white shadow-sm"
                      : "bg-white hover:bg-[#EFECE4] border border-[#E5DFD3]"
                  }`}
                >
                  Katı Model
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChangeRenderStyle(renderStyle === "wireframe" ? "solid" : "wireframe");
                    if (cncXrayMode) onToggleCncXray();
                  }}
                  className={`py-1.5 px-2 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
                    renderStyle === "wireframe"
                      ? "bg-[#0284C7] text-white shadow-sm"
                      : "bg-white hover:bg-[#EFECE4] border border-[#E5DFD3]"
                  }`}
                >
                  Tel Kafes
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-[#E6E1D6] space-y-2">
              {[
                {
                  id: "sw_dims",
                  label: "3B Ölçü Etiketleri",
                  checked: showDimensions,
                  onToggle: onToggleDimensions,
                },
                {
                  id: "sw_props",
                  label: "Dolap İçi Eşya & Askılar",
                  checked: showInteriorProps,
                  onToggle: onToggleInteriorProps,
                },
                {
                  id: "sw_doors",
                  label: "Kapakları Gizle (İçini Gör)",
                  checked: doorsHidden,
                  onToggle: onToggleDoorsHidden,
                },
                {
                  id: "sw_solo_module",
                  label: "Tekil Modül Odak (İzole Et)",
                  checked: soloModuleMode,
                  onToggle: toggleSoloModule,
                },
                {
                  id: "sw_human_scale",
                  label: "175 cm İnsan Boy Ölçeği",
                  checked: humanScaleVisible,
                  onToggle: () => {
                    const next = !humanScaleVisible;
                    setHumanScaleVisible(next);
                    if (typeof window !== "undefined") {
                      window.dispatchEvent(
                        new CustomEvent("birim:set-human-scale-ref", { detail: next })
                      );
                    }
                  },
                },
                ...(!isSimpleTier
                  ? [
                      {
                        id: "sw_xray",
                        label: "CNC X-Ray Delik Görünümü",
                        checked: cncXrayMode,
                        onToggle: onToggleCncXray,
                      },
                    ]
                  : []),
              ].map((sw) => (
                <div key={sw.id} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-[#44403C]">{sw.label}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-label={sw.label}
                    aria-checked={sw.checked}
                    onClick={sw.onToggle}
                    className={`relative inline-flex items-center w-9 h-5 p-[2px] rounded-full border transition-colors duration-200 cursor-pointer ${
                      sw.checked
                        ? "bg-[#141413] border-[#141413]"
                        : "bg-[#E2DDD2] border-[#D3CCC0]"
                    }`}
                  >
                    <span
                      className={`w-3.5 h-3.5 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                        sw.checked ? "translate-x-4" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-[#E6E1D6] space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#57534E] flex items-center gap-1.5">
                  <Box className="w-3.5 h-3.5" />
                  <span>Patlatılmış Montaj Görünümü</span>
                </span>
                <span className="font-mono font-bold">%{Math.round(explodedFactor * 100)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={explodedFactor}
                onChange={(e) => onChangeExplodedFactor(Number(e.target.value))}
                className="w-full accent-[#141413] cursor-pointer"
              />
            </div>

            <button
              type="button"
              disabled={renderingPhoto}
              onClick={async () => {
                const win = window as unknown as {
                  __birimRenderUltraStudioPhoto?: (opts?: {
                    angle?: "current" | "iso" | "front";
                    width?: number;
                    height?: number;
                  }) => Promise<string>;
                };
                if (!win.__birimRenderUltraStudioPhoto) return;
                setRenderingPhoto(true);
                try {
                  const url = await win.__birimRenderUltraStudioPhoto({
                    angle: "current",
                    width: 2048,
                    height: 1280,
                  });
                  if (url) {
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `Birim_Studyo_${projectId}.png`;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                  }
                } finally {
                  setRenderingPhoto(false);
                }
              }}
              className="w-full h-9 rounded-full bg-[#141413] hover:bg-[#292524] disabled:opacity-50 text-white font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#7DD3FC]" />
              <span>{renderingPhoto ? "2K Görsel Hazırlanıyor..." : "2K Stüdyo Fotoğraf İndir (.PNG)"}</span>
            </button>
          </div>
        </AnimatedPopoverPresence>

        {/* KAMERA AÇILARI POPOVER (Overflow kapsülünden bağımsız, asla kırpılmaz) */}
        <AnimatedPopoverPresence
          isOpen={Boolean(cameraMenuOpen && !isShowroom)}
          origin="bottom"
          className="self-start max-sm:self-center"
        >
          <div className="birim-dramatic-panel mb-2.5 w-48 max-w-[calc(100vw-24px)] p-1.5 rounded-2xl bg-[#1C222E]/95 backdrop-blur-2xl border border-white/[0.18] ring-1 ring-black/55 shadow-[0_18px_40px_rgba(0,0,0,0.6)] space-y-0.5 text-xs text-[#F3F4F6]">
            {(
              [
                { id: "hero", label: "Genel 3B" },
                { id: "room_front_persp", label: "Mekân Karşıdan" },
                { id: "side", label: "Yan Görünüş" },
                { id: "focus_module", label: "Modüle Odaklan" },
              ] as const
            ).map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => {
                  triggerCamera(cam.id);
                  setCameraMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
                  activeCam === cam.id
                    ? "bg-[#0284C7] text-white"
                    : "text-slate-200 hover:bg-white/[0.10]"
                }`}
              >
                {cam.label}
              </button>
            ))}
            <div className="my-1 border-t border-white/10" />
            <button
              type="button"
              onClick={() => {
                triggerCamera("hero");
                setCameraMenuOpen(false);
              }}
              className="w-full text-left px-3 py-2 rounded-xl text-[11px] font-semibold text-sky-300 hover:bg-white/[0.10] flex items-center gap-1.5 transition cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Sahneyi Ortala</span>
            </button>
          </div>
        </AnimatedPopoverPresence>

        {/* MOBİL GRUPLANMIŞ GÖRÜNÜM & ARAÇLAR POPOVER (<768px) */}
        <AnimatedPopoverPresence
          isOpen={Boolean(mobileMoreOpen && !isShowroom)}
          origin="bottom"
          className="md:hidden w-[min(340px,calc(100vw-24px))]"
        >
          <div className="birim-dramatic-panel mb-2.5 w-full rounded-3xl bg-[#1C222E]/96 border border-white/[0.20] ring-1 ring-black/60 shadow-[0_24px_60px_rgba(0,0,0,0.65)] p-3.5 space-y-3 text-xs text-[#F3F4F6]">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[12.5px] text-white">Görünüm &amp; Sahne Araçları</span>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                className="w-7 h-7 rounded-full bg-white/[0.08] text-slate-300 flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>
            {/* Kapak açılma kaydırıcısı */}
            <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-2xl bg-white/[0.06] border border-white/[0.10]">
              <DoorOpen className="w-4 h-4 text-sky-300 shrink-0" />
              <span className="text-[11px] font-semibold text-slate-200 whitespace-nowrap">Kapak</span>
              <input
                type="range"
                min={0}
                max={85}
                value={doorOpenAngleDeg}
                onChange={(e) => onChangeDoorAngle(Number(e.target.value), false)}
                className="flex-1 accent-[#0284C7] h-1.5 rounded-full cursor-pointer"
              />
              <span className="font-mono text-[11px] text-sky-300 w-9 text-right">%{doorOpenPct}</span>
            </div>
            {/* 3 sütunlu temiz araç ızgarası */}
            <div className="grid grid-cols-3 gap-1.5">
              {onTogglePaintBucket && (
                <button
                  type="button"
                  onClick={() => { onTogglePaintBucket(); setMobileMoreOpen(false); }}
                  className={`py-2 px-2 rounded-2xl border text-[11px] font-semibold flex flex-col items-center gap-1 cursor-pointer ${
                    paintToolMode !== "none"
                      ? "bg-[#C2410C] border-orange-400/50 text-white"
                      : "bg-white/[0.07] border-white/[0.10] text-slate-200"
                  }`}
                >
                  <PaintBucket className="w-4 h-4" />
                  <span>Boya</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => { onToggleDoorsHidden(); setMobileMoreOpen(false); }}
                className={`py-2 px-2 rounded-2xl border text-[11px] font-semibold flex flex-col items-center gap-1 cursor-pointer ${
                  doorsHidden
                    ? "bg-[#0284C7] border-sky-400/50 text-white"
                    : "bg-white/[0.07] border-white/[0.10] text-slate-200"
                }`}
              >
                {doorsHidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                <span>{doorsHidden ? "Göster" : "Gizle"}</span>
              </button>
              <button
                type="button"
                onClick={() => { onToggleDimensions(); setMobileMoreOpen(false); }}
                className={`py-2 px-2 rounded-2xl border text-[11px] font-semibold flex flex-col items-center gap-1 cursor-pointer ${
                  showDimensions
                    ? "bg-[#0284C7] border-sky-400/50 text-white"
                    : "bg-white/[0.07] border-white/[0.10] text-slate-200"
                }`}
              >
                <Ruler className="w-4 h-4" />
                <span>Ölçüler</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  if (sectionAxis) {
                    syncSection3D(null, sectionRatio);
                    setSectionPopoverOpen(false);
                  } else {
                    syncSection3D("X", sectionRatio);
                    setSectionPopoverOpen(true);
                  }
                }}
                className={`py-2 px-2 rounded-2xl border text-[11px] font-semibold flex flex-col items-center gap-1 cursor-pointer ${
                  sectionAxis
                    ? "bg-[#0284C7] border-sky-400/50 text-white"
                    : "bg-white/[0.07] border-white/[0.10] text-slate-200"
                }`}
              >
                <Scissors className="w-4 h-4" />
                <span>{sectionAxis ? "Kesiti Kapat" : "Kesit Aç"}</span>
              </button>
              <button
                type="button"
                onClick={() => { onToggleInteriorProps(); setMobileMoreOpen(false); }}
                className={`py-2 px-2 rounded-2xl border text-[11px] font-semibold flex flex-col items-center gap-1 cursor-pointer ${
                  showInteriorProps
                    ? "bg-[#0284C7] border-sky-400/50 text-white"
                    : "bg-white/[0.07] border-white/[0.10] text-slate-200"
                }`}
              >
                <Shirt className="w-4 h-4" />
                <span>Eşyalar</span>
              </button>
              <button
                type="button"
                onClick={() => { onToggleCncXray(); setMobileMoreOpen(false); }}
                className={`py-2 px-2 rounded-2xl border text-[11px] font-semibold flex flex-col items-center gap-1 cursor-pointer ${
                  cncXrayMode
                    ? "bg-[#0284C7] border-sky-400/50 text-white"
                    : "bg-white/[0.07] border-white/[0.10] text-slate-200"
                }`}
              >
                <Scan className="w-4 h-4" />
                <span>X-Ray</span>
              </button>
              <button
                type="button"
                onClick={() => { toggleSoloModule(); setMobileMoreOpen(false); }}
                className={`py-2 px-2 rounded-2xl border text-[11px] font-semibold flex flex-col items-center gap-1 cursor-pointer ${
                  soloModuleMode
                    ? "bg-[#C2410C] border-orange-400/50 text-white"
                    : "bg-white/[0.06] border-white/[0.10] text-slate-200"
                }`}
              >
                <Focus className="w-4 h-4" />
                <span>{!soloModuleMode ? "Boş Uzay" : emptySpaceShowAll ? "Uzay: Tümü" : "Uzay: Tekil"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeRenderStyle(renderStyle === "wireframe" ? "solid" : "wireframe");
                  if (cncXrayMode) onToggleCncXray();
                  setMobileMoreOpen(false);
                }}
                className={`py-2 px-2 rounded-2xl border text-[11px] font-semibold flex flex-col items-center gap-1 cursor-pointer ${
                  renderStyle === "wireframe"
                    ? "bg-[#0284C7] border-sky-400/50 text-white"
                    : "bg-white/[0.07] border-white/[0.10] text-slate-200"
                }`}
              >
                <Box className="w-4 h-4" />
                <span>Tel</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  setScenePopoverOpen(true);
                }}
                className={`col-span-2 py-2 px-2 rounded-2xl border text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                  scenePopoverOpen
                    ? "bg-[#0284C7] border-sky-400/50 text-white"
                    : "bg-white/[0.07] border-white/[0.10] text-slate-200"
                }`}
              >
                <SlidersHorizontal className="w-4 h-4 text-sky-300" />
                <span>Sahne &amp; Işık Ayarları</span>
              </button>
            </div>
          </div>
        </AnimatedPopoverPresence>

        {/* MASAÜSTÜ & TABLET KATEGORİZE GÖRÜNÜM / TEKNİK MODLAR POPOVER'I */}
        <AnimatedPopoverPresence
          isOpen={Boolean(viewMenuOpen && !isShowroom)}
          origin="bottom"
          className="hidden md:block self-end mr-[130px]"
        >
          <div
            data-testid="v11-bottom-view-modes-popover"
            className="birim-dramatic-panel mb-2.5 w-64 rounded-3xl bg-[#1C222E]/95 backdrop-blur-2xl border border-white/[0.20] ring-1 ring-black/60 shadow-[0_24px_60px_rgba(0,0,0,0.62)] p-3 space-y-2 text-xs text-[#F3F4F6]"
          >
            <div className="flex items-center justify-between pb-1 border-b border-white/12">
              <span className="font-bold text-[12px] text-white">Teknik Görünüm Modları</span>
              <button
                type="button"
                onClick={() => setViewMenuOpen(false)}
                className="w-6 h-6 rounded-full hover:bg-white/10 text-slate-300 flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                data-testid="v11-bottom-section-btn"
                onClick={() => {
                  setViewMenuOpen(false);
                  setScenePopoverOpen(false);
                  if (sectionAxis) {
                    syncSection3D(null, sectionRatio);
                    setSectionPopoverOpen(false);
                  } else {
                    syncSection3D("X", sectionRatio);
                    setSectionPopoverOpen(true);
                  }
                }}
                className={`py-2 px-2.5 rounded-2xl border text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  sectionAxis
                    ? "bg-[#0284C7] border-sky-400/50 text-white"
                    : "bg-white/[0.07] hover:bg-white/[0.14] border-white/[0.10] text-slate-200"
                }`}
              >
                <Scissors className="w-3.5 h-3.5 shrink-0" />
                <span>{sectionAxis ? "Kesiti Kapat" : "3B Kesit Aç"}</span>
              </button>
              <button
                type="button"
                data-testid="v11-bottom-wireframe-btn"
                onClick={() => {
                  onChangeRenderStyle(renderStyle === "wireframe" ? "solid" : "wireframe");
                  setViewMenuOpen(false);
                }}
                className={`py-2 px-2.5 rounded-2xl border text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  renderStyle === "wireframe"
                    ? "bg-[#0284C7] border-sky-400/50 text-white"
                    : "bg-white/[0.07] hover:bg-white/[0.14] border-white/[0.10] text-slate-200"
                }`}
              >
                <Box className="w-3.5 h-3.5 shrink-0" />
                <span>Tel Kafes</span>
              </button>
              <button
                type="button"
                data-testid="v11-bottom-clay-btn"
                onClick={() => {
                  onChangeRenderStyle(renderStyle === "clay" ? "solid" : "clay");
                  setViewMenuOpen(false);
                }}
                className={`py-2 px-2.5 rounded-2xl border text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  renderStyle === "clay"
                    ? "bg-[#0284C7] border-sky-400/50 text-white"
                    : "bg-white/[0.07] hover:bg-white/[0.14] border-white/[0.10] text-slate-200"
                }`}
              >
                <Box className="w-3.5 h-3.5 shrink-0" />
                <span>Katı Model</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleInteriorProps();
                  setViewMenuOpen(false);
                }}
                className={`py-2 px-2.5 rounded-2xl border text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  showInteriorProps
                    ? "bg-[#0284C7] border-sky-400/50 text-white"
                    : "bg-white/[0.07] hover:bg-white/[0.14] border-white/[0.10] text-slate-200"
                }`}
              >
                <Shirt className="w-3.5 h-3.5 shrink-0" />
                <span>İç Eşyalar</span>
              </button>
              <button
                type="button"
                data-testid="v11-bottom-xray-btn"
                onClick={() => {
                  onToggleCncXray();
                  setViewMenuOpen(false);
                }}
                className={`py-2 px-2.5 rounded-2xl border text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  cncXrayMode
                    ? "bg-[#0284C7] border-sky-400/50 text-white"
                    : "bg-white/[0.07] hover:bg-white/[0.14] border-white/[0.10] text-slate-200"
                }`}
              >
                <Scan className="w-3.5 h-3.5 shrink-0" />
                <span>X-Ray</span>
              </button>
              <button
                type="button"
                data-testid="v11-bottom-solo-module-btn"
                onClick={() => {
                  toggleSoloModule();
                  setViewMenuOpen(false);
                }}
                className={`col-span-2 py-2 px-2.5 rounded-2xl border text-[11px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  soloModuleMode
                    ? "bg-[#C2410C] border-orange-400/60 text-white shadow-[0_0_14px_rgba(194,65,12,0.45)]"
                    : "bg-white/[0.07] hover:bg-white/[0.14] border-white/[0.10] text-slate-200"
                }`}
              >
                <Focus className="w-3.5 h-3.5 shrink-0" />
                <span>{soloModuleMode ? "Tekil Modül Odak Açık (Tüm Sahneyi Göster)" : "Tekil Modül Odak (İzole Et)"}</span>
              </button>
            </div>
            {/* V15 Güneş Işığı & Saat Simülasyonu (Kolay, Pro ve Üretim modlarında Görünüm menüsünden anında erişim) */}
            <div data-testid="v15-viewmenu-sun-simulation" className="pt-2 mt-1 border-t border-white/12 space-y-1.5">
              {(() => {
                const sf = computeSunLightingForHour(sunHour);
                return (
                  <>
                    <div className="flex items-center justify-between text-[10.5px]">
                      <span className="font-semibold text-slate-200 flex items-center gap-1">
                        <Sun className="w-3 h-3 text-amber-300" />
                        <span>Güneş &amp; Saat</span>
                      </span>
                      <span className="font-mono font-bold text-sky-300">
                        {sf.formattedTime} • {sf.phaseLabelTr}
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Görünüm menüsü güneş saati"
                      min={6}
                      max={23}
                      step={0.5}
                      value={sunHour}
                      onChange={(e) => applySunHour(Number(e.target.value))}
                      className="w-full accent-sky-400 cursor-pointer"
                    />
                    <div className="grid grid-cols-4 gap-1">
                      {[
                        { h: 8.5, lbl: "08:30" },
                        { h: 13, lbl: "13:00" },
                        { h: 18, lbl: "18:00" },
                        { h: 21.5, lbl: "21:30" },
                      ].map((t) => (
                        <button
                          key={t.h}
                          type="button"
                          onClick={() => applySunHour(t.h)}
                          className={`py-1 rounded-lg text-[10px] font-mono font-semibold transition cursor-pointer ${
                            Math.abs(sunHour - t.h) < 0.3
                              ? "bg-[#0284C7] text-white"
                              : "bg-white/10 hover:bg-white/20 text-slate-200"
                          }`}
                        >
                          {t.lbl}
                        </button>
                      ))}
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </AnimatedPopoverPresence>

        {/* TEK BİRLEŞİK GRUPLANMIŞ KOYU CAM (GLASSMORPHISM) ALT SAHNE KAPSÜLÜ */}
        <div className="relative max-w-full overflow-x-auto no-scrollbar h-12 max-sm:h-11 px-2 max-sm:px-1.5 rounded-full bg-[#1C222E]/88 backdrop-blur-2xl border border-white/[0.18] ring-1 ring-black/55 shadow-[0_20px_50px_rgba(0,0,0,0.52)] flex items-center gap-1.5 max-sm:gap-1 text-xs text-[#F3F4F6]">
          {/* Kamera Açıları Tek Dropdown Menü */}
          {!isShowroom && (
            <div className="relative">
              <button
                type="button"
                data-testid="v11-bottom-camera-dropdown-btn"
                onClick={() => {
                  setCameraMenuOpen((v) => !v);
                  setViewMenuOpen(false);
                  setScenePopoverOpen(false);
                  setSectionPopoverOpen(false);
                  setMobileMoreOpen(false);
                }}
                title="Kamera Açıları (Genel 3B, Mekân Karşıdan, Yan, Modüle Odaklan)"
                className={`h-8 px-2.5 max-sm:px-2 rounded-full flex items-center gap-1.5 max-sm:gap-0.5 text-[11px] font-semibold transition cursor-pointer shrink-0 ${
                  cameraMenuOpen
                    ? "bg-[#0284C7] text-white"
                    : "bg-white/[0.08] hover:bg-white/[0.16] text-slate-100 border border-white/[0.12]"
                }`}
              >
                <Camera className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span className="hidden sm:inline whitespace-nowrap">
                  {activeCam === "room_front_persp"
                    ? "Karşıdan"
                    : activeCam === "focus_module"
                    ? "Odaklan"
                    : activeCam === "side"
                    ? "Yan"
                    : "Genel 3B"}
                </span>
                <ChevronDown className="w-3 h-3 opacity-80" />
              </button>

            </div>
          )}
          {isShowroom && (
            <div className="flex items-center gap-0.5 p-0.5 rounded-full bg-black/40 border border-white/[0.12]">
              {(
                [
                  { id: "hero", label: "Genel 3B" },
                  { id: "room_front_persp", label: "Mekân Karşıdan" },
                  { id: "focus_module", label: "Modüle Odaklan" },
                  { id: "side", label: "Yan" },
                ] as const
              ).map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => triggerCamera(cam.id)}
                  className={`h-8 px-3 rounded-full text-[11px] font-bold transition-all duration-200 cursor-pointer ${
                    activeCam === cam.id
                      ? "bg-gradient-to-br from-[#0284C7] via-[#1D4ED8] to-[#1E3A8A] text-white shadow-[0_0_18px_rgba(29,78,216,0.54),0_4px_12px_rgba(37,99,235,0.42)]"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  {cam.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => triggerCamera("hero")}
                title="Sahneyi Ekrana Ortala"
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/[0.12] transition cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {!isShowroom && (!isSimpleTier || moveMode3D || isQuickPaletteOpen || paintToolMode !== "none") && (
            <>
              {(!isSimpleTier || moveMode3D) && (
              <button
                type="button"
                data-testid="v11-bottom-move-mode-btn"
                onClick={() => {
                  const next = !moveMode3D;
                  setMoveMode3D(next);
                  if (typeof window !== "undefined") {
                    window.dispatchEvent(new CustomEvent("birim:set-move-mode-3d", { detail: next }));
                  }
                }}
                title={
                  moveMode3D
                    ? "Modül Taşıma Açık — Ekranı sol tuşla döndürmek için kapatın"
                    : "Sol Tuş: Ekranı Döndür • Dolabı duvarda kaydırmak için tıklayın (veya Shift basılı tutun)"
                }
                className={`h-8 px-2.5 max-sm:w-8 max-sm:px-0 max-sm:justify-center rounded-full flex items-center gap-1.5 text-[11px] font-semibold transition cursor-pointer shrink-0 ${
                  moveMode3D
                    ? "bg-[#C2410C] text-white"
                    : "hover:bg-white/[0.14] text-slate-200"
                }`}
              >
                <Move className="w-3.5 h-3.5" />
              </button>
              )}

              {onToggleQuickPalette && (!isSimpleTier || isQuickPaletteOpen) && (
                <button
                  type="button"
                  data-testid="v15-bottom-quick-palette-btn"
                  onClick={() => {
                    setCameraMenuOpen(false);
                    setViewMenuOpen(false);
                    setScenePopoverOpen(false);
                    setSectionPopoverOpen(false);
                    setMobileMoreOpen(false);
                    onToggleQuickPalette();
                  }}
                  title="Bölgesel Hızlı Kartela ve 8 Hazır İmza Kombinasyonu (Kısayol: M)"
                  className={`h-8 px-2.5 max-sm:w-8 max-sm:px-0 max-sm:justify-center rounded-full flex items-center gap-1.5 text-[11px] font-semibold transition cursor-pointer shrink-0 ${
                    isQuickPaletteOpen
                      ? "bg-[#141413] text-white shadow-2xs"
                      : "bg-white/[0.10] hover:bg-white/[0.18] text-[#F3F4F6] border border-white/[0.14]"
                  }`}
                >
                  <Palette className="w-3.5 h-3.5 text-[#8C6D46]" />
                  <span className="hidden xl:inline whitespace-nowrap">Kartela</span>
                </button>
              )}

              {onTogglePaintBucket && (!isSimpleTier || paintToolMode !== "none") && (
                <button
                  type="button"
                  data-testid="v15-bottom-paint-bucket-btn"
                  onClick={onTogglePaintBucket}
                  title="3B Boya Kovası (Kısayol: B) • Alt+Tık: 3B Yüzeyden Malzeme Örnekle"
                  className={`h-8 px-2.5 rounded-full hidden md:flex items-center gap-1.5 text-[11px] font-semibold transition cursor-pointer ${
                    paintToolMode === "paint"
                      ? "bg-[#C2410C] text-white"
                      : paintToolMode === "eyedropper"
                      ? "bg-[#1D4ED8] text-white"
                      : "hover:bg-white/[0.14] text-slate-200"
                  }`}
                >
                  <PaintBucket className="w-3.5 h-3.5" />
                  
                </button>
              )}

              <span className="hidden md:inline-block h-5 w-px bg-white/15 shrink-0" />
            </>
          )}

          <div className="flex items-center gap-1.5 max-sm:gap-0 px-2 max-sm:px-0.5 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.09] shrink-0">
            <button
              type="button"
              onClick={() => onChangeDoorAngle(doorOpenAngleDeg > 10 ? 0 : 82, true)}
              title={doorOpenAngleDeg > 10 ? "Kapak & Çekmeceleri Kapat" : "Kapak & Çekmeceleri Aç"}
              className={`h-8 px-2.5 max-sm:w-8 max-sm:px-0 max-sm:justify-center rounded-full flex items-center gap-1.5 text-[11px] font-semibold transition cursor-pointer shrink-0 ${
                doorOpenAngleDeg > 10
                  ? "bg-[#141413] text-white"
                  : "hover:bg-white/[0.14] text-slate-200"
              }`}
            >
              <DoorOpen className="w-3.5 h-3.5" />
              <span className="hidden lg:inline whitespace-nowrap">{doorOpenAngleDeg > 10 ? "Kapat" : "Kapak Aç"}</span>
            </button>

            <input
              type="range"
              aria-label="Kapak & Çekmece Açılma Oranı"
              min={0}
              max={85}
              step={1}
              value={Math.round(doorOpenAngleDeg)}
              onChange={(e) => onChangeDoorAngle(Number(e.target.value), false)}
              className="hidden sm:block w-18 accent-[#141413] h-1.5 bg-[#DFD9CE] rounded-full cursor-pointer"
            />
            <span className="hidden md:inline-block w-8 font-mono text-[10.5px] text-slate-300">
              %{doorOpenPct}
            </span>

            <button
              type="button"
              onClick={onToggleDoorsHidden}
                  title={doorsHidden ? "Kapakları Yeniden Göster" : "İç Düzeni Görmek İçin Kapakları Gizle"}
                  className={`h-7 rounded-full hidden md:flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    doorsHidden
                      ? "px-2.5 bg-gradient-to-br from-[#0284C7] via-[#1D4ED8] to-[#1E3A8A] text-white text-[11px] font-bold shadow-[0_0_14px_rgba(29,78,216,0.55)]"
                      : "w-7 hover:bg-white/[0.14] text-slate-200"
                  }`}
                >
                  {doorsHidden ? (
                    <>
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      <span>Kapakları Göster</span>
                    </>
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
              
            </button>
          </div>

          <span className="hidden md:inline-block h-5 w-px bg-white/15 shrink-0" />

          {/* Ölçüler ve Kategorize Görünüm Modları */}
          {!isShowroom && (
            <>
              <button
                type="button"
                onClick={onToggleDimensions}
                title="3B Ölçü Etiketlerini Göster / Gizle"
                className={`hidden md:flex h-8 px-2.5 rounded-full items-center gap-1.5 text-[11px] font-semibold transition cursor-pointer shrink-0 ${
                  showDimensions
                    ? "bg-gradient-to-br from-[#0284C7] via-[#1D4ED8] to-[#1E3A8A] text-white shadow-[0_0_16px_rgba(29,78,216,0.45)]"
                    : "hover:bg-white/[0.14] text-slate-200"
                }`}
              >
                <Ruler className="w-3.5 h-3.5" />
                <span className="hidden xl:inline whitespace-nowrap">Ölçüler</span>
              </button>

              <button
                type="button"
                data-testid="v11-bottom-solo-bar-btn"
                onClick={toggleSoloModule}
                title={soloModuleMode ? "Tekil Modül Odağını Kapat ve Tüm Sahneyi Göster" : "Tekil Modül Odak (Diğer Modülleri Gizleyip Seçili Modülü İzole Et)"}
                className={`hidden md:flex h-8 px-2.5 rounded-full items-center gap-1.5 text-[11px] font-semibold transition cursor-pointer shrink-0 ${
                  soloModuleMode
                    ? "bg-gradient-to-br from-[#EA580C] via-[#C2410C] to-[#9A3412] text-white shadow-[0_0_16px_rgba(194,65,12,0.55)]"
                    : "hover:bg-white/[0.14] text-slate-200"
                }`}
              >
                <Focus className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xl:inline whitespace-nowrap">{!soloModuleMode ? "Boş Uzay" : emptySpaceShowAll ? "Uzay: Tümü" : "Uzay: Tekil"}</span>
              </button>

              <button
                type="button"
                data-testid="v11-bottom-view-modes-btn"
                onClick={() => {
                  setCameraMenuOpen(false);
                  setScenePopoverOpen(false);
                  setSectionPopoverOpen(false);
                  setMobileMoreOpen(false);
                  setViewMenuOpen((v) => !v);
                }}
                title="Teknik Görünüm Modları (3B Kesit, Tel Çerçeve, İç Eşyalar, X-Ray)"
                className={`hidden md:flex h-8 px-2.5 rounded-full items-center gap-1.5 text-[11px] font-semibold transition cursor-pointer shrink-0 ${
                  viewMenuOpen || Boolean(sectionAxis) || renderStyle === "wireframe" || renderStyle === "clay" || showInteriorProps || cncXrayMode
                    ? "bg-white/[0.18] text-white border border-sky-400/45"
                    : "bg-white/[0.07] hover:bg-white/[0.15] text-slate-200 border border-white/[0.10]"
                }`}
              >
                <Eye className="w-3.5 h-3.5 text-sky-300" />
                <span className="hidden xl:inline whitespace-nowrap">Görünüm</span>
                {([Boolean(sectionAxis), renderStyle === "wireframe" || renderStyle === "clay", showInteriorProps, cncXrayMode].filter(Boolean).length > 0) && (
                  <span className="w-4 h-4 rounded-full bg-[#0284C7] text-white text-[10px] font-mono font-bold flex items-center justify-center">
                    {[Boolean(sectionAxis), renderStyle === "wireframe" || renderStyle === "clay", showInteriorProps, cncXrayMode].filter(Boolean).length}
                  </span>
                )}
                <ChevronDown className={`w-3 h-3 opacity-75 transition-transform ${viewMenuOpen ? "rotate-180" : ""}`} />
              </button>
              {sectionAxis && (
                <div
                  data-testid="v11-active-section-pill"
                  className="flex h-8 rounded-full items-center bg-[#0284C7] text-white border border-sky-300/50 shadow-[0_0_16px_rgba(2,132,199,0.45)] overflow-hidden shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setViewMenuOpen(false);
                      setScenePopoverOpen(false);
                      setCameraMenuOpen(false);
                      setSectionPopoverOpen((v) => !v);
                    }}
                    title="Kesit Hizası Panelini Göster / Gizle"
                    className="h-full px-2.5 flex items-center gap-1.5 text-[11px] font-semibold hover:bg-white/15 transition cursor-pointer whitespace-nowrap"
                  >
                    <Scissors className="w-3.5 h-3.5 shrink-0" />
                    <span>{sectionAxis === "X" ? "Kesit A–A" : "Kesit B–B"}</span>
                    <span className="text-[10px] opacity-85">{sectionPopoverOpen ? "▾" : "▴"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      syncSection3D(null, sectionRatio);
                      setSectionPopoverOpen(false);
                    }}
                    title="3B Kesiti Kapat"
                    className="h-full px-2 border-l border-white/25 hover:bg-rose-500/80 transition cursor-pointer text-[11px] font-bold flex items-center justify-center"
                  >
                    ✕
                  </button>
                </div>
              )}
            </>
          )}

          {!isShowroom && (!isSimpleTier || scenePopoverOpen || renderStyle !== "solid") && (
            <button
              type="button"
              data-testid="v11-open-scene-settings-btn"
              onClick={() => {
                setScenePopoverOpen((v) => !v);
                setViewMenuOpen(false);
                setSectionPopoverOpen(false);
                setCameraMenuOpen(false);
                setMobileMoreOpen(false);
              }}
              title="Görünüm Stili, Sahne Işığı ve Zemin Ayarları"
              className={`h-8 px-2.5 rounded-full hidden md:flex items-center gap-1.5 text-[11px] font-semibold transition cursor-pointer ${
                scenePopoverOpen || renderStyle !== "solid"
                  ? "bg-[#0284C7] text-white"
                  : "hover:bg-white/[0.14] text-slate-200"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden xl:inline whitespace-nowrap">Sahne &amp; Işık</span>
            </button>
          )}

          {!isShowroom && (onUndo || onRedo) && (
            <>
              {!isShowroom && (
                <button
                  type="button"
                  data-testid="v11-bottom-mobile-more-btn"
                  onClick={() => {
                    setCameraMenuOpen(false);
                    setViewMenuOpen(false);
                    setScenePopoverOpen(false);
                    setSectionPopoverOpen(false);
                    setMobileMoreOpen((v) => !v);
                  }}
                  title="Görünüm, Kesit, Ölçü ve Sahne Araçları"
                  className={`md:hidden h-8 px-2.5 max-sm:w-8 max-sm:px-0 max-sm:justify-center rounded-full flex items-center gap-1 text-[11px] font-semibold transition cursor-pointer shrink-0 ${
                    mobileMoreOpen || cncXrayMode || sectionPopoverOpen || scenePopoverOpen
                      ? "bg-[#0284C7] text-white"
                      : "bg-white/[0.10] text-slate-100 border border-white/[0.14]"
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-sky-300" />
                  <span className="hidden sm:inline">Araçlar</span>
                </button>
              )}
              <span className="h-5 w-px bg-white/15 shrink-0" />
              <div className="flex items-center gap-0.5">
                {onUndo && (
                  <button
                    type="button"
                    disabled={!canUndo}
                    onClick={onUndo}
                    title="Geri Al (Ctrl+Z)"
                    className="w-8 h-8 rounded-full flex items-center justify-center text-slate-200 hover:bg-white/[0.14] disabled:opacity-35 transition cursor-pointer"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                  </button>
                )}
                {onRedo && (
                  <button
                    type="button"
                    disabled={!canRedo}
                    onClick={onRedo}
                    title="İleri Al (Ctrl+Y)"
                    className="w-8 h-8 rounded-full flex items-center justify-center text-slate-200 hover:bg-white/[0.14] disabled:opacity-35 transition cursor-pointer"
                  >
                    <Redo2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    );
  }
);

BottomSceneDock.displayName = "BottomSceneDock";
