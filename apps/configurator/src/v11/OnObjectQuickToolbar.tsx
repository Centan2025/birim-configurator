"use client";
import { NumericInput } from "../components/ui/NumericInput";

import React, { useMemo, useState } from "react";
import { Plus, SlidersHorizontal, ArrowUp, ArrowDown, Trash2, X, ArrowLeftRight, Palette } from "lucide-react";
import { getMaterialSwatchStyle } from "../v3/materials/pbrMaterialSystem";
import { classifyModuleArchitecturalZone, dispatchLive3DMaterialPreview, type QuickZoneScope } from "./quickMaterialAndMoodboardEngine";
import type { HardwareSwapGroup } from "./HardwareQuickSwapPopover";
import {
  calculateFourSpaceDimensions,
  resolveDoorZoneKeyFromComponentId,
  type DoorCrossSectionProfile,
  type MaterialDefinition,
  type ModuleInstance,
} from "@birim/core";
import { getBayShelfIntervalsForSubDivider } from "../v3/adapter/useV3Adapter";
import { useConfiguratorStore } from "../store/useConfiguratorStore";

export type Selected3DPartKind =
  | "door"
  | "shelf"
  | "sub_divider"
  | "drawer"
  | "rail"
  | "bay";

export interface OnObjectQuickToolbarProps {
  activeModule: ModuleInstance;
  activeBayIndex: number;
  selectedPartKind: Selected3DPartKind;
  selectedComponentId: string | null;
  selectedContextLabel: string | null;
  displayUnit?: "cm" | "mm";
  placementMode?: "docked" | "stage";
  leftSafePx?: number;
  rightSafePx?: number;
  hasGuidedStepStrip?: boolean;
  hasTopPaintBanner?: boolean;
  materials: MaterialDefinition[];
  isInspectorOpen: boolean;
  onAddShelf: (bayIdx: number) => void;
  onAddDrawerOrInternal: (bayIdx: number) => void;
  onAddHangingRail: (bayIdx: number) => void;
  onAddSubDivider: (bayIdx: number) => void;
  onCycleDoorType: (bayIdx: number) => void;
  onSetDoorProfile: (bayIdx: number, profile: DoorCrossSectionProfile, isGlass: boolean) => void;
  onRemoveBayDoor: (bayIdx: number) => void;
  onQuickApplyDoorMaterial: (materialId: string) => void;
  onToggleShelfMount: (bayIdx: number, shelfId: string) => void;
  onSetShelfThickness: (bayIdx: number, shelfId: string, thicknessMm: number) => void;
  onShiftShelfElevation: (bayIdx: number, shelfId: string, deltaMm: number) => void;
  onMoveSubDividerToInterval: (
    bayIdx: number,
    subDividerId: string,
    botY: number,
    height: number
  ) => void;
  onCenterSubDividerX: (bayIdx: number, subDividerId: string, bayClearWidthMm: number) => void;
  onShiftRailElevation: (bayIdx: number, railId: string, deltaMm: number) => void;
  onToggleDrawerInternal?: (bayIdx: number, drawerId: string) => void;
  onUpdateCarcassConfig?: (patch: Partial<ModuleInstance["carcass"]>) => void;
  onDeleteSelectedPart: () => void;
  onOpenHardwareSwap?: (group: HardwareSwapGroup, bayIdx: number) => void;
  onOpenQuickPaletteDock?: () => void;
  onQuickApplyZoneMaterial?: (scope: QuickZoneScope, materialId: string) => void;
  onOpenInspectorDetails: () => void;
  onDismiss: () => void;
}

export const OnObjectQuickToolbar: React.FC<OnObjectQuickToolbarProps> = React.memo(
  ({
    activeModule,
    activeBayIndex,
    selectedPartKind,
    selectedComponentId,
    selectedContextLabel,
    displayUnit = "cm",
    placementMode = "docked",
    leftSafePx = 76,
    rightSafePx = 64,
    hasGuidedStepStrip = false,
    hasTopPaintBanner = false,
    materials,
    isInspectorOpen,
    onAddShelf,
    onAddDrawerOrInternal,
    onAddHangingRail,
    onAddSubDivider,
    onCycleDoorType,
    onSetDoorProfile,
    onRemoveBayDoor,
    onQuickApplyDoorMaterial,
    onToggleShelfMount,
    onSetShelfThickness,
    onShiftShelfElevation,
    onMoveSubDividerToInterval,
    onCenterSubDividerX,
    onShiftRailElevation,
    onToggleDrawerInternal,
    onUpdateCarcassConfig,
    onDeleteSelectedPart,
    onOpenHardwareSwap,
    onOpenQuickPaletteDock,
    onQuickApplyZoneMaterial,
    onOpenInspectorDetails,
    onDismiss,
  }) => {
    const [applyToZoneGroup, setApplyToZoneGroup] = useState(false);
    const safeBayIdx = Math.min(activeBayIndex, Math.max(0, activeModule.bays.length - 1));
    const bay = activeModule.bays[safeBayIdx];
    const isSliding = activeModule.bays.some((b) => b.door?.type === "sliding");
    const activeDoorMatId = activeModule.carcass.doorMaterialId;
    const modZone = classifyModuleArchitecturalZone(activeModule);
    const groupScopeForMod: QuickZoneScope =
      modZone === "wall"
        ? "wall_cabinets"
        : modZone === "tall_or_island"
        ? "tall_and_island"
        : "base_cabinets";
    const groupScopeLabelTr =
      modZone === "wall" ? "Tüm Üstler" : modZone === "tall_or_island" ? "Boy/Ada" : "Tüm Altlar";
    const quickSwatches = useMemo(() => {
      const preferredIds = [
        activeDoorMatId,
        "mat_camsan_iskandinav_mese",
        "mat_veneer_oak",
        "mat_veneer_walnut",
        "mat_lacquer_cream",
        "mat_lacquer_sage",
        "mat_ke_mattplus_vizon",
        "mat_melamine_anthracite",
      ];
      const out: MaterialDefinition[] = [];
      const seen = new Set<string>();
      for (const id of preferredIds) {
        if (!id || seen.has(id)) continue;
        const found = materials.find((m) => m.id === id);
        if (found) {
          seen.add(found.id);
          out.push(found);
        }
        if (out.length >= 6) break;
      }
      for (const m of materials) {
        if (out.length >= 6) break;
        if (!seen.has(m.id) && m.category !== "stone" && m.category !== "metal") {
          seen.add(m.id);
          out.push(m);
        }
      }
      return out;
    }, [materials, activeDoorMatId]);

    const fourSpace = useMemo(
      () => calculateFourSpaceDimensions(activeModule),
      [activeModule]
    );
    const bayClearW = fourSpace.usableInternal.bayClearWidthsMm[safeBayIdx] || 600;
    const panelT = activeModule.carcass.panelThickness || 18;
    const plinthH = activeModule.carcass.plinthHeight ?? 80;
    const netInnerH =
      fourSpace.usableInternal.netInnerHeightMm ||
      Math.max(300, activeModule.dimensions.height - plinthH - 2 * panelT);

    const subIntervals = useMemo(
      () => (bay ? getBayShelfIntervalsForSubDivider(bay, netInnerH, panelT) : []),
      [bay, netInnerH, panelT]
    );

    if (!selectedContextLabel || !bay) return null;

    const matchedShelf =
      bay.shelves.find(
        (s, idx) =>
          s.id === selectedComponentId ||
          `${activeModule.id}_bay_${safeBayIdx}_shelf_${idx}` === selectedComponentId
      ) || bay.shelves[0];

    const matchedSubDiv =
      (bay.subDividers || []).find(
        (sd, idx) =>
          sd.id === selectedComponentId ||
          `${activeModule.id}_bay_${safeBayIdx}_subdiv_${idx}` === selectedComponentId
      ) || (bay.subDividers || [])[0];

    const matchedRail =
      bay.hangingRails.find(
        (r, idx) =>
          r.id === selectedComponentId ||
          `${activeModule.id}_bay_${safeBayIdx}_rail_${idx}` === selectedComponentId
      ) || bay.hangingRails[0];

    const matchedDrawer =
      bay.drawers.find(
        (dr, idx) =>
          (selectedComponentId && (selectedComponentId === dr.id || selectedComponentId.startsWith(`${dr.id}_`))) ||
          `${activeModule.id}_bay_${safeBayIdx}_drawer_${idx}` === selectedComponentId
      ) || bay.drawers[0];

    const isSlidingBay = bay.door?.type === "sliding" || activeModule.bays.some((b) => b.door?.type === "sliding");

    const curDoorProfile =
      bay.door?.crossSectionProfile || activeModule.carcass.crossSectionProfile || "flat_slab";

    const currentSubIntervalIdx = matchedSubDiv
      ? Math.max(
          0,
          subIntervals.findIndex(
            (iv) =>
              Math.abs(iv.botY - matchedSubDiv.elevationY) <= 22 ||
              (matchedSubDiv.elevationY + matchedSubDiv.height / 2 >= iv.botY &&
                matchedSubDiv.elevationY + matchedSubDiv.height / 2 <= iv.topY)
          )
        )
      : 0;

    const compactTopClass = hasGuidedStepStrip
      ? hasTopPaintBanner
        ? "max-xl:!top-[206px]"
        : "max-xl:!top-[164px]"
      : hasTopPaintBanner
      ? "max-xl:!top-[162px]"
      : "max-xl:!top-[120px]";

    const isDarkBayCard = selectedPartKind === "bay";
    const containerClass = isDarkBayCard
      ? placementMode === "docked"
        ? "mx-3.5 mt-2.5 p-3.5 rounded-2xl bg-[#182232]/92 backdrop-blur-xl border border-white/15 text-white shadow-[0_18px_46px_rgba(2,6,23,0.48)] space-y-3 shrink-0"
        : `fixed z-[42] ${compactTopClass} w-[min(560px,calc(100vw-24px))] p-3.5 rounded-2xl bg-[#182232]/92 backdrop-blur-xl border border-white/15 text-white shadow-[0_22px_54px_rgba(2,6,23,0.52)] space-y-3`
      : placementMode === "docked"
        ? "mx-3.5 mt-2.5 p-2.5 rounded-2xl bg-[#FAF8F4]/95 border border-[#E5DFD3] text-[#141413] shadow-sm space-y-2 shrink-0"
        : `fixed z-[42] ${compactTopClass} w-[min(420px,calc(100vw-24px))] p-2.5 rounded-2xl bg-[#FAF8F4]/95 backdrop-blur-xl border border-[#DFD9CE] text-[#141413] shadow-[0_18px_42px_rgba(20,20,19,0.16)] space-y-2`;

    const containerStyle: React.CSSProperties | undefined =
      placementMode === "stage"
        ? {
            top: `${(hasGuidedStepStrip ? 118 : 78) + (hasTopPaintBanner ? 44 : 0)}px`,
            left: `calc(${leftSafePx}px + (100vw - ${leftSafePx + rightSafePx}px) / 2)`,
            maxWidth: `min(${isDarkBayCard ? 560 : 420}px, calc(100vw - ${leftSafePx + rightSafePx + 20}px))`,
            transform: "translateX(-50%)",
          }
        : undefined;

    return (
      <div
        data-testid="v12-on-object-quick-toolbar"
        style={containerStyle}
        className={containerClass}
      >
        {/* Üst Satır: Seçili Parça Başlığı + Sağda Detay/Kapat */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`rounded-full shrink-0 ${
                isDarkBayCard
                  ? "w-2.5 h-2.5 bg-[#22D3EE] shadow-[0_0_10px_#22D3EE]"
                  : "w-2 h-2 bg-[#38BDF8]"
              }`}
            />
            <span
              className={`font-bold truncate ${
                isDarkBayCard
                  ? "text-[13.5px] tracking-tight text-white"
                  : "text-[11px] text-[#141413]"
              }`}
            >
              {selectedContextLabel}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {onOpenHardwareSwap &&
              (selectedPartKind === "door" ||
                selectedPartKind === "drawer" ||
                selectedPartKind === "rail") && (
                <button
                  type="button"
                  data-testid="v12-on-object-swap-hardware"
                  onClick={() =>
                    onOpenHardwareSwap(
                      selectedPartKind === "door"
                        ? "hinge"
                        : selectedPartKind === "drawer"
                        ? "drawer_slide"
                        : "rail",
                      safeBayIdx
                    )
                  }
                  className="h-6 px-2 rounded-lg bg-[#141413] hover:bg-[#292524] text-white text-[10.5px] font-semibold inline-flex items-center gap-1 transition cursor-pointer"
                  title="Donanımı alternatifleriyle değiştir"
                >
                  <ArrowLeftRight className="w-3 h-3" />
                  <span>Donanım</span>
                </button>
              )}
            {!isInspectorOpen && (
              <button
                type="button"
                data-testid="v12-on-object-open-details"
                onClick={onOpenInspectorDetails}
                className={`h-6 px-2 rounded-lg text-[10.5px] font-semibold inline-flex items-center gap-1 transition cursor-pointer ${
                  isDarkBayCard
                    ? "bg-white/10 hover:bg-white/20 text-slate-100 border border-white/12"
                    : "bg-[#EFECE4] hover:bg-[#E4DEC9]"
                }`}
                title="Sağ tasarım panelini aç"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>Panel</span>
              </button>
            )}
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Seçili parça kartını kapat"
              className={`w-6 h-6 rounded-full flex items-center justify-center cursor-pointer transition ${
                isDarkBayCard
                  ? "hover:bg-white/12 text-slate-300 hover:text-white"
                  : "hover:bg-[#EFECE4] text-[#78716C] hover:text-[#141413]"
              }`}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Alt Satır: Taşmayan (flex-wrap) Parçaya Özgü Hızlı Kontroller */}
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {/* 1. KAPAK SEÇİLDİĞİNDE */}
          {selectedPartKind === "door" && (
            <>
              {!isSliding && (
                <button
                  type="button"
                  data-testid="v12-on-object-cycle-door"
                  onClick={() => onCycleDoorType(safeBayIdx)}
                  className="h-7 px-2.5 rounded-xl bg-white hover:bg-[#F3EFE6] border border-[#E5DFD3] text-[11px] font-semibold transition cursor-pointer"
                >
                  {bay.door?.type === "single_left"
                    ? "Yön: Sol"
                    : bay.door?.type === "single_right"
                    ? "Yön: Sağ"
                    : bay.door?.type === "open"
                    ? "Kapaksız"
                    : "Yön: Çift"}
                </button>
              )}

              <div className="inline-flex items-center p-0.5 rounded-xl bg-[#ECE7DD] border border-[#DFD9CE]">
                {(
                  [
                    { id: "flat_slab", label: "Düz", glass: false },
                    { id: "shaker_frame", label: "Çerçeve", glass: false },
                    { id: "glass_frame", label: "Cam", glass: true },
                  ] as const
                ).map((pf) => {
                  const active = curDoorProfile === pf.id;
                  return (
                    <button
                      key={pf.id}
                      type="button"
                      onClick={() => onSetDoorProfile(safeBayIdx, pf.id, pf.glass)}
                      className={`h-6 px-2 rounded-lg text-[10.5px] font-semibold transition cursor-pointer ${
                        active ? "bg-[#141413] text-white" : "text-[#57534E] hover:text-[#141413]"
                      }`}
                    >
                      {pf.label}
                    </button>
                  );
                })}
              </div>

              <div
                onMouseLeave={() => dispatchLive3DMaterialPreview(null)}
                className="inline-flex items-center gap-1 px-1"
                title="Üzerine gelince 3B önizler, tıklayınca uygular"
              >
                {onQuickApplyZoneMaterial && (
                  <button
                    type="button"
                    onClick={() => setApplyToZoneGroup((v) => !v)}
                    title={
                      applyToZoneGroup
                        ? `Grup Modu Açık: Seçilen renk "${groupScopeLabelTr}" grubuna uygulanır`
                        : "Tek Modül Modu: Yalnızca bu dolaba uygulanır (Gruba yaymak için tıklayın)"
                    }
                    className={`h-5.5 px-1.5 rounded-md text-[9.5px] font-bold border transition cursor-pointer ${
                      applyToZoneGroup
                        ? "bg-[#141413] border-[#141413] text-white"
                        : "bg-white border-[#DED8CC] text-[#57534E] hover:text-[#141413]"
                    }`}
                  >
                    {applyToZoneGroup ? groupScopeLabelTr : "Bu Dolap"}
                  </button>
                )}
                {quickSwatches.map((m) => {
                  const active = activeDoorMatId === m.id;
                  const targetScope: QuickZoneScope = applyToZoneGroup ? groupScopeForMod : "active_doors";
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onMouseEnter={() =>
                        dispatchLive3DMaterialPreview({
                          materialId: m.id,
                          scope: targetScope,
                        })
                      }
                      onClick={() => {
                        dispatchLive3DMaterialPreview(null);
                        if (applyToZoneGroup && onQuickApplyZoneMaterial) {
                          onQuickApplyZoneMaterial(groupScopeForMod, m.id);
                        } else {
                          onQuickApplyDoorMaterial(m.id);
                        }
                      }}
                      title={`${m.name} (${applyToZoneGroup ? groupScopeLabelTr : "Bu Dolap"})`}
                      className={`w-5 h-5 rounded-full border transition cursor-pointer ${
                        active
                          ? "border-[#141413] scale-110 ring-2 ring-[#141413]/20"
                          : "border-black/20 opacity-90 hover:opacity-100 hover:scale-110"
                      }`}
                      style={getMaterialSwatchStyle(m)}
                    />
                  );
                })}
                {onOpenQuickPaletteDock && (
                  <button
                    type="button"
                    onClick={onOpenQuickPaletteDock}
                    title="Tüm Kartela ve Hazır Kombinasyonları Aç (M)"
                    className="h-5.5 px-1.5 rounded-md bg-[#EFEAE0] hover:bg-[#E4DEC9] border border-[#DED8CC] text-[10px] font-bold text-[#141413] inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <Palette className="w-2.5 h-2.5 text-[#8C6D46]" />
                    <span>+</span>
                  </button>
                )}
              </div>

              {bay.door?.type !== "open" && (() => {
                const hasExtDrw = bay.drawers.some((d) => !d.isInternal && !d.isHidden);
                const zKey = resolveDoorZoneKeyFromComponentId(selectedComponentId);
                const removeLabel = !hasExtDrw
                  ? "Kapağı Sil"
                  : zKey === "lower"
                  ? "Alt Kapağı Sil"
                  : zKey.startsWith("mid_")
                  ? `Orta Kapak ${Number(zKey.slice(4)) + 1}'i Sil`
                  : "Üst Kapağı Sil";
                return (
                  <button
                    type="button"
                    onClick={() => onRemoveBayDoor(safeBayIdx)}
                    title={`${removeLabel} (Del)`}
                    className="h-7 px-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/28 border border-rose-400/40 text-[11px] font-semibold text-rose-200 hover:text-white inline-flex items-center gap-1 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{removeLabel}</span>
                  </button>
                );
              })()}
            </>
          )}

          {/* 2. RAF ARASI DİKME SEÇİLDİĞİNDE */}
          {selectedPartKind === "sub_divider" && matchedSubDiv && (
            <>
              {subIntervals.length > 0 && (
                <select
                  aria-label="Raf Arası Dikme Raf Aralığı Seçimi"
                  value={currentSubIntervalIdx}
                  onChange={(e) => {
                    const targetIv = subIntervals[Number(e.target.value)];
                    if (targetIv) {
                      onMoveSubDividerToInterval(
                        safeBayIdx,
                        matchedSubDiv.id,
                        targetIv.botY,
                        targetIv.height
                      );
                    }
                  }}
                  className="flex-1 min-w-[140px] h-7 px-2 rounded-xl bg-white border border-[#DED8CC] text-[11px] font-semibold text-[#141413] outline-none cursor-pointer"
                >
                  {subIntervals.map((iv, idx) => (
                    <option key={`${iv.botY}_${idx}`} value={idx}>
                      {iv.label}
                    </option>
                  ))}
                </select>
              )}

              {subIntervals.length > 1 && (
                <>
                  <button
                    type="button"
                    disabled={currentSubIntervalIdx >= subIntervals.length - 1}
                    onClick={() => {
                      const nextIv = subIntervals[currentSubIntervalIdx + 1];
                      if (nextIv) {
                        onMoveSubDividerToInterval(
                          safeBayIdx,
                          matchedSubDiv.id,
                          nextIv.botY,
                          nextIv.height
                        );
                      }
                    }}
                    title="Üst raf aralığına taşı"
                    className="h-7 px-2 rounded-xl bg-white hover:bg-[#F3EFE6] disabled:opacity-35 border border-[#E5DFD3] inline-flex items-center justify-center cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={currentSubIntervalIdx <= 0}
                    onClick={() => {
                      const prevIv = subIntervals[currentSubIntervalIdx - 1];
                      if (prevIv) {
                        onMoveSubDividerToInterval(
                          safeBayIdx,
                          matchedSubDiv.id,
                          prevIv.botY,
                          prevIv.height
                        );
                      }
                    }}
                    title="Alt raf aralığına taşı"
                    className="h-7 px-2 rounded-xl bg-white hover:bg-[#F3EFE6] disabled:opacity-35 border border-[#E5DFD3] inline-flex items-center justify-center cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => onCenterSubDividerX(safeBayIdx, matchedSubDiv.id, bayClearW)}
                className="h-7 px-2.5 rounded-xl bg-white hover:bg-[#F3EFE6] border border-[#E5DFD3] text-[11px] font-semibold transition cursor-pointer"
              >
                Ortala
              </button>

              <button
                type="button"
                onClick={onDeleteSelectedPart}
                title="Raf Arası Dikmeyi Sil"
                className="h-7 px-2 rounded-xl bg-white hover:bg-red-50 border border-[#E5DFD3] text-[#78716C] hover:text-red-600 inline-flex items-center cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          {/* 3. RAF SEÇİLDİĞİNDE */}
          {selectedPartKind === "shelf" && matchedShelf && (() => {
            const isFixedShelf = matchedShelf.isAdjustable === false || matchedShelf.isFixed;
            const shelfElevMm = Math.round(Number(matchedShelf.elevationY ?? 0));
            const shelfElevText =
              displayUnit === "cm"
                ? `${Number((shelfElevMm / 10).toFixed(1))} cm`
                : `${shelfElevMm} mm`;
            return (
            <>
              <span
                data-testid="v11-shelf-mode-badge"
                title={
                  isFixedShelf
                    ? "Sabit yapısal raf (Minifix/Rafix) — serbest konumlandırılabilir"
                    : "Hareketli pimli raf — System 32 çoklu deliklere 32 mm adımla kilitlenir"
                }
                className={`h-7 px-2.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1.5 select-none ${
                  isFixedShelf
                    ? "bg-amber-50/90 border-amber-300/80 text-amber-900"
                    : "bg-blue-50/90 border-blue-300/80 text-blue-900"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isFixedShelf ? "bg-amber-600" : "bg-blue-600"
                  }`}
                />
                <span>{isFixedShelf ? "Sabit Raf · Serbest" : "Pimli · 32 mm"}</span>
                <span className="font-mono text-[10px] opacity-80">Y:{shelfElevText}</span>
              </span>

              <button
                type="button"
                onClick={() => onToggleShelfMount(safeBayIdx, matchedShelf.id)}
                title={isFixedShelf ? "Hareketli pimli rafa çevir (System 32)" : "Sabit yapısal rafa çevir (Minifix/Rafix)"}
                className="h-7 px-2.5 rounded-xl bg-white hover:bg-[#F3EFE6] border border-[#E5DFD3] text-[11px] font-semibold transition cursor-pointer"
              >
                {isFixedShelf ? "Sabit → Hareketli" : "Hareketli → Sabit"}
              </button>

              <button
                type="button"
                onClick={() =>
                  onSetShelfThickness(
                    safeBayIdx,
                    matchedShelf.id,
                    (matchedShelf.thickness || panelT) >= 25 ? 18 : 25
                  )
                }
                className="h-7 px-2.5 rounded-xl bg-white hover:bg-[#F3EFE6] border border-[#E5DFD3] font-mono text-[11px] font-semibold transition cursor-pointer"
              >
                {displayUnit === "cm" ? `${Number(((matchedShelf.thickness || panelT) / 10).toFixed(1))} cm` : `${matchedShelf.thickness || panelT} mm`}
              </button>

              <button
                type="button"
                onClick={() => onShiftShelfElevation(safeBayIdx, matchedShelf.id, 32)}
                title="Rafı 32 mm yukarı taşı"
                className="h-7 px-2 rounded-xl bg-white hover:bg-[#F3EFE6] border border-[#E5DFD3] inline-flex items-center cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onShiftShelfElevation(safeBayIdx, matchedShelf.id, -32)}
                title="Rafı 32 mm aşağı taşı"
                className="h-7 px-2 rounded-xl bg-white hover:bg-[#F3EFE6] border border-[#E5DFD3] inline-flex items-center cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={onDeleteSelectedPart}
                title="Seçili Rafı Sil"
                className="h-7 px-2 rounded-xl bg-white hover:bg-red-50 border border-[#E5DFD3] text-[#78716C] hover:text-red-600 inline-flex items-center cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
            );
          })()}

          {/* 4. ÇEKMECE VEYA ASKI SEÇİLDİĞİNDE */}
          {(selectedPartKind === "drawer" || selectedPartKind === "rail") && (
            <>
              {selectedPartKind === "drawer" ? (
                <>
                  {matchedDrawer && onToggleDrawerInternal && !isSlidingBay && (
                    <button
                      type="button"
                      title="Dış Çekmece ↔ Gizli İç Çekmece Dönüştür"
                      onClick={() => onToggleDrawerInternal(safeBayIdx, matchedDrawer.id)}
                      className={`h-7 px-2.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition ${
                        matchedDrawer.isInternal
                          ? "bg-[#1C1917] text-white border-[#1C1917]"
                          : "bg-white hover:bg-[#F3EFE6] border-[#E5DFD3] text-[#1C1917]"
                      }`}
                    >
                      <span>{matchedDrawer.isInternal ? "İç → Dış" : "Dış → İç"}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onAddDrawerOrInternal(safeBayIdx)}
                    className="h-7 px-2.5 rounded-xl bg-white hover:bg-[#F3EFE6] border border-[#E5DFD3] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Üstüne Çekmece</span>
                  </button>
                </>
              ) : (
                matchedRail && (
                  <>
                    <button
                      type="button"
                      onClick={() => onShiftRailElevation(safeBayIdx, matchedRail.id, 32)}
                      className="h-7 px-2 rounded-xl bg-white hover:bg-[#F3EFE6] border border-[#E5DFD3] inline-flex items-center cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onShiftRailElevation(safeBayIdx, matchedRail.id, -32)}
                      className="h-7 px-2 rounded-xl bg-white hover:bg-[#F3EFE6] border border-[#E5DFD3] inline-flex items-center cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </>
                )
              )}
              <button
                type="button"
                onClick={onDeleteSelectedPart}
                title="Seçili Elemanı Sil"
                className="h-7 px-2 rounded-xl bg-white hover:bg-red-50 border border-[#E5DFD3] text-[#78716C] hover:text-red-600 inline-flex items-center cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>

              {selectedPartKind === "drawer" &&
                matchedDrawer?.isInternal &&
                onUpdateCarcassConfig && (
                  <div className="w-full mt-1.5 pt-2 border-t border-[#E8E2D5] space-y-1.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[10.5px] font-bold text-[#141413]">
                        Kör Dikme & Menteşe
                      </span>
                      <div className="flex items-center gap-1">
                        {(
                          [
                            { id: "blind_panel_filler", label: "Kör Dikme" },
                            { id: "auto_155_hinge", label: "155°" },
                            { id: "spacer_block_25mm", label: "25mm" },
                          ] as const
                        ).map((opt) => {
                          const curSol =
                            activeModule.carcass.internalDrawerHingeSolution || "auto_155_hinge";
                          const isSel = curSol === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                onUpdateCarcassConfig({
                                  internalDrawerHingeSolution: opt.id,
                                })
                              }
                              className={`h-6 px-2 rounded-lg text-[10px] font-semibold transition cursor-pointer ${
                                isSel
                                  ? "bg-[#1C1917] text-white"
                                  : "bg-white hover:bg-[#F3EFE6] border border-[#E5DFD3] text-[#44403C]"
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {activeModule.carcass.internalDrawerHingeSolution === "blind_panel_filler" && (
                      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl bg-[#F5F2EA] px-2 py-1.5 border border-[#E5DFD3]">
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] font-medium text-[#57534E]">Kör Alan:</span>
                          {[36, 40, 50].map((w) => (
                            <button
                              key={w}
                              type="button"
                              onClick={() =>
                                onUpdateCarcassConfig({ internalDrawerBlindWidthMm: w })
                              }
                              className={`px-1.5 py-0.5 rounded text-[9.5px] font-semibold cursor-pointer ${
                                (activeModule.carcass.internalDrawerBlindWidthMm ?? 40) === w
                                  ? "bg-[#141413] text-white"
                                  : "bg-white text-[#57534E] hover:bg-[#EAE3D5]"
                              }`}
                            >
                              {w}
                            </button>
                          ))}
                          <NumericInput
                            type="number" inputMode="decimal"
                            min={32}
                            max={100}
                            step={1}
                            aria-label="Kör Alan Genişliği"
                            value={activeModule.carcass.internalDrawerBlindWidthMm ?? 40}
                            onChange={(e) => {
                              const n = Number(e.target.value);
                              if (Number.isFinite(n)) {
                                onUpdateCarcassConfig({
                                  internalDrawerBlindWidthMm: Math.max(32, Math.min(100, Math.round(n))),
                                });
                              }
                            }}
                            className="w-11 px-1 py-0.5 text-[10px] font-semibold text-right rounded border border-[#D6D3CD] bg-white text-[#141413]"
                          />
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] font-medium text-[#57534E]">Klapadan:</span>
                          {[0, 18, 35].map((s) => (
                            <button
                              key={s}
                              type="button"
                              onClick={() =>
                                onUpdateCarcassConfig({
                                  internalDrawerBlindSetbackFromFrontMm: s,
                                })
                              }
                              className={`px-1.5 py-0.5 rounded text-[9.5px] font-semibold cursor-pointer ${
                                (activeModule.carcass.internalDrawerBlindSetbackFromFrontMm ?? 0) === s
                                  ? "bg-[#141413] text-white"
                                  : "bg-white text-[#57534E] hover:bg-[#EAE3D5]"
                              }`}
                            >
                              {s}
                            </button>
                          ))}
                          <NumericInput
                            type="number" inputMode="decimal"
                            min={0}
                            max={80}
                            step={1}
                            aria-label="Klapadan İçeri"
                            value={activeModule.carcass.internalDrawerBlindSetbackFromFrontMm ?? 0}
                            onChange={(e) => {
                              const n = Number(e.target.value);
                              if (Number.isFinite(n)) {
                                onUpdateCarcassConfig({
                                  internalDrawerBlindSetbackFromFrontMm: Math.max(0, Math.min(80, Math.round(n))),
                                });
                              }
                            }}
                            className="w-11 px-1 py-0.5 text-[10px] font-semibold text-right rounded border border-[#D6D3CD] bg-white text-[#141413]"
                          />
                        </div>
                        <label className="flex items-center gap-1 text-[10px] text-[#57534E] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(activeModule.carcass.internalDrawerBlindSymmetric)}
                            onChange={(e) =>
                              onUpdateCarcassConfig({
                                internalDrawerBlindSymmetric: e.target.checked,
                              })
                            }
                            className="h-3 w-3 accent-[#141413]"
                          />
                          <span>Simetrik</span>
                        </label>
                      </div>
                    )}
                  </div>
                )}
            </>
          )}

          {/* 5. GENEL BÖLME İÇİ SEÇİLDİĞİNDE — İki Gruplu Koyu Cam Mimari Kart */}
          {selectedPartKind === "bay" && (
            <div className="w-full flex flex-wrap items-start justify-between gap-3">
              {/* Sol Grup: BÖLME İÇİ ELEMANLAR */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-semibold tracking-[0.07em] uppercase text-slate-300/90 px-0.5">
                  BÖLME İÇİ ELEMANLAR
                </div>
                <div className="flex items-start gap-2">
                  {/* + Raf */}
                  <button
                    type="button"
                    data-testid="v12-on-object-add-shelf"
                    onClick={() => onAddShelf(safeBayIdx)}
                    className="group flex flex-col items-center gap-1.5 cursor-pointer"
                  >
                    <div className="relative w-[68px] h-[64px] rounded-xl bg-[#222E40]/85 group-hover:bg-[#2B3A50] border border-white/15 group-hover:border-[#38BDF8]/70 flex items-center justify-center transition shadow-inner">
                      <svg width="52" height="44" viewBox="0 0 52 44" fill="none">
                        <defs>
                          <linearGradient id="qb_woodTop" x1="0" y1="0" x2="1" y2="1">
                            <stop offset="0%" stopColor="#D69E6B" />
                            <stop offset="100%" stopColor="#9C6134" />
                          </linearGradient>
                          <linearGradient id="qb_woodFront" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stopColor="#8F552B" />
                            <stop offset="100%" stopColor="#6D3E1C" />
                          </linearGradient>
                        </defs>
                        <polygon points="7,20 22,12 46,22 31,30" fill="url(#qb_woodTop)" stroke="#E7B98A" strokeOpacity="0.6" strokeWidth="0.7" />
                        <polygon points="7,20 31,30 31,35 7,25" fill="url(#qb_woodFront)" />
                        <polygon points="31,30 46,22 46,27 31,35" fill="#593115" />
                        <line x1="12" y1="19" x2="34" y2="28" stroke="#7A4520" strokeOpacity="0.45" strokeWidth="0.7" />
                        <line x1="17" y1="16" x2="39" y2="25" stroke="#7A4520" strokeOpacity="0.4" strokeWidth="0.7" />
                      </svg>
                      <span className="absolute bottom-1 right-1 w-4 h-4 rounded-md bg-white/14 border border-white/15 text-slate-100 text-[11px] font-bold leading-none flex items-center justify-center">+</span>
                    </div>
                    <span className="text-[11px] font-medium text-slate-100 inline-flex items-center gap-0.5">
                      <span className="text-[#38BDF8] font-bold">+</span> Raf
                    </span>
                  </button>

                  {/* + Ara Dikme */}
                  <button
                    type="button"
                    onClick={() => onAddSubDivider(safeBayIdx)}
                    className="group flex flex-col items-center gap-1.5 cursor-pointer"
                  >
                    <div className="relative w-[68px] h-[64px] rounded-xl bg-[#222E40]/85 group-hover:bg-[#2B3A50] border border-white/15 group-hover:border-[#38BDF8]/70 flex items-center justify-center transition shadow-inner">
                      <svg width="52" height="44" viewBox="0 0 52 44" fill="none">
                        <polygon points="18,9 33,4 37,6 22,11" fill="#D8A270" />
                        <polygon points="18,9 22,11 22,40 18,38" fill="#8C532A" />
                        <polygon points="22,11 37,6 37,34 22,40" fill="#B17140" stroke="#E4B483" strokeOpacity="0.45" strokeWidth="0.6" />
                        <line x1="26" y1="10" x2="26" y2="38" stroke="#6E3D1B" strokeOpacity="0.4" strokeWidth="0.7" />
                        <line x1="31" y1="8.5" x2="31" y2="36" stroke="#6E3D1B" strokeOpacity="0.35" strokeWidth="0.7" />
                      </svg>
                      <span className="absolute bottom-1 right-1 w-4 h-4 rounded-md bg-white/14 border border-white/15 text-slate-100 text-[11px] font-bold leading-none flex items-center justify-center">+</span>
                    </div>
                    <span className="text-[11px] font-medium text-slate-100 inline-flex items-center gap-0.5">
                      <span className="text-[#38BDF8] font-bold">+</span> Ara Dikme
                    </span>
                  </button>

                  {/* + Çekmece */}
                  <button
                    type="button"
                    data-testid="v12-on-object-add-drawer"
                    onClick={() => onAddDrawerOrInternal(safeBayIdx)}
                    className="group flex flex-col items-center gap-1.5 cursor-pointer"
                  >
                    <div className="relative w-[68px] h-[64px] rounded-xl bg-[#222E40]/85 group-hover:bg-[#2B3A50] border border-white/15 group-hover:border-[#38BDF8]/70 flex items-center justify-center transition shadow-inner">
                      <svg width="52" height="44" viewBox="0 0 52 44" fill="none">
                        {/* Open wooden drawer box */}
                        <polygon points="9,16 24,8 44,17 29,25" fill="#4E2D16" />
                        <polygon points="12,16 24,10 41,17.5 29,23.5" fill="#3B200E" />
                        <polygon points="9,16 29,25 29,38 9,29" fill="#B57441" stroke="#E5B685" strokeOpacity="0.45" strokeWidth="0.6" />
                        <polygon points="29,25 44,17 44,30 29,38" fill="#7D4924" />
                        {/* Top edges */}
                        <polyline points="9,16 24,8 44,17 29,25 9,16" stroke="#D9A370" strokeWidth="1.2" fill="none" />
                        {/* Front finger grip cutout */}
                        <path d="M 15.5 21.5 L 22.5 24.6 L 22.5 27 L 15.5 23.9 Z" fill="#5A3015" />
                      </svg>
                      <span className="absolute bottom-1 right-1 w-4 h-4 rounded-md bg-white/14 border border-white/15 text-slate-100 text-[11px] font-bold leading-none flex items-center justify-center">+</span>
                    </div>
                    <span className="text-[11px] font-medium text-slate-100 inline-flex items-center gap-0.5">
                      <span className="text-[#38BDF8] font-bold">+</span> Çekmece
                    </span>
                  </button>

                  {/* + Askı */}
                  <button
                    type="button"
                    onClick={() => onAddHangingRail(safeBayIdx)}
                    className="group flex flex-col items-center gap-1.5 cursor-pointer"
                  >
                    <div className="relative w-[68px] h-[64px] rounded-xl bg-[#222E40]/85 group-hover:bg-[#2B3A50] border border-white/15 group-hover:border-[#38BDF8]/70 flex items-center justify-center transition shadow-inner">
                      <svg width="52" height="44" viewBox="0 0 52 44" fill="none">
                        <defs>
                          <linearGradient id="qb_chrome" x1="0" y1="0" x2="1" y2="1">
                            <stop offset="0%" stopColor="#F8FAFC" />
                            <stop offset="50%" stopColor="#94A3B8" />
                            <stop offset="100%" stopColor="#E2E8F0" />
                          </linearGradient>
                        </defs>
                        {/* Rosette flange */}
                        <ellipse cx="11" cy="11" rx="3.5" ry="4.5" fill="url(#qb_chrome)" stroke="#475569" strokeWidth="0.7" />
                        {/* Chrome oval hanging bar */}
                        <path d="M 11.5 11 L 43 24" stroke="url(#qb_chrome)" strokeWidth="4.2" strokeLinecap="round" />
                        <path d="M 12 10.2 L 42.5 22.9" stroke="#FFFFFF" strokeOpacity="0.75" strokeWidth="1" strokeLinecap="round" />
                        {/* Chrome hanger hook & triangle */}
                        <path d="M 27 17.5 C 25.5 20.5 28 22 27.5 24 L 15 36.5 C 14 37.5 14.8 39 16.4 38.4 L 36.5 31.2 C 38.2 30.6 38.3 28.8 36.8 27.8 L 27.5 24" stroke="#CBD5E1" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                      </svg>
                      <span className="absolute bottom-1 right-1 w-4 h-4 rounded-md bg-white/14 border border-white/15 text-slate-100 text-[11px] font-bold leading-none flex items-center justify-center">+</span>
                    </div>
                    <span className="text-[11px] font-medium text-slate-100 inline-flex items-center gap-0.5">
                      <span className="text-[#38BDF8] font-bold">+</span> Askı
                    </span>
                  </button>
                </div>
              </div>

              {/* Sağ Grup: MODÜL EKLE (Cyan Vurgulu Kutu) */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-semibold tracking-[0.07em] uppercase text-slate-300/90 px-0.5">
                  MODÜL EKLE
                </div>
                <div className="p-1.5 rounded-2xl bg-[#0EA5E9]/[0.10] border border-[#38BDF8]/55 shadow-[0_0_22px_rgba(56,189,248,0.16)] flex items-start gap-2">
                  {/* + Yan Modül */}
                  <button
                    type="button"
                    data-testid="v13-on-object-grow-adjacent"
                    aria-label="Sağına uyumlu yan modül ekle"
                    title="USM tarzı mıknatıslı büyütme: Yanına bitişik modül ekle"
                    onClick={() => useConfiguratorStore.getState().addAdjacentModule()}
                    className="group flex flex-col items-center gap-1.5 cursor-pointer"
                  >
                    <div className="w-[68px] h-[64px] rounded-xl bg-[#1E2A3C]/85 group-hover:bg-[#253650] border border-white/15 group-hover:border-[#38BDF8] flex items-center justify-center transition">
                      <svg width="54" height="48" viewBox="0 0 54 48" fill="none">
                        {/* Existing wireframe wardrobe */}
                        <polygon points="8,12 22,5 34,10 20,17" stroke="#94A3B8" strokeWidth="1" fill="none" />
                        <polygon points="8,12 20,17 20,42 8,37" stroke="#94A3B8" strokeWidth="1" fill="none" />
                        <polygon points="20,17 34,10 34,35 20,42" stroke="#94A3B8" strokeOpacity="0.7" strokeWidth="1" fill="none" />
                        <line x1="27" y1="13.5" x2="27" y2="38.5" stroke="#94A3B8" strokeOpacity="0.5" strokeWidth="0.8" />
                        {/* Glowing cyan adjacent module */}
                        <polygon points="29,21 38,16.5 47,20.5 38,25" fill="#38BDF8" fillOpacity="0.38" stroke="#7DD3FC" strokeWidth="1.2" />
                        <polygon points="29,21 38,25 38,43 29,39" fill="#0EA5E9" fillOpacity="0.28" stroke="#7DD3FC" strokeWidth="1.2" />
                        <polygon points="38,25 47,20.5 47,38.5 38,43" fill="#38BDF8" fillOpacity="0.45" stroke="#BAE6FD" strokeWidth="1.2" />
                      </svg>
                    </div>
                    <span className="text-[11px] font-medium text-slate-100 inline-flex items-center gap-0.5">
                      <span className="text-[#38BDF8] font-bold">+</span> Yan Modül
                    </span>
                  </button>

                  {/* ↑ Üst Modül */}
                  {activeModule.dimensions.height <= 2350 && (
                    <button
                      type="button"
                      data-testid="v13-on-object-grow-top"
                      aria-label="Üstüne modül ekle"
                      title="Seçili modülün üstüne istifli üst dolap ekle"
                      onClick={() => useConfiguratorStore.getState().addStackedTopModule()}
                      className="group flex flex-col items-center gap-1.5 cursor-pointer"
                    >
                      <div className="w-[68px] h-[64px] rounded-xl bg-[#1E2A3C]/85 group-hover:bg-[#253650] border border-white/15 group-hover:border-[#38BDF8] flex items-center justify-center transition">
                        <svg width="54" height="48" viewBox="0 0 54 48" fill="none">
                          {/* Existing wireframe lower cabinet */}
                          <polygon points="13,22 25,27 25,44 13,39" stroke="#94A3B8" strokeWidth="1" fill="none" />
                          <polygon points="25,27 41,20 41,37 25,44" stroke="#94A3B8" strokeWidth="1" fill="none" />
                          <line x1="33" y1="23.5" x2="33" y2="40.5" stroke="#94A3B8" strokeOpacity="0.6" strokeWidth="0.9" />
                          <line x1="31" y1="30" x2="31" y2="33.5" stroke="#CBD5E1" strokeWidth="1.1" strokeLinecap="round" />
                          <line x1="35" y1="28.5" x2="35" y2="32" stroke="#CBD5E1" strokeWidth="1.1" strokeLinecap="round" />
                          {/* Glowing cyan stacked top cabinet */}
                          <polygon points="13,12 29,5 41,10 25,17" fill="#38BDF8" fillOpacity="0.42" stroke="#BAE6FD" strokeWidth="1.2" />
                          <polygon points="13,12 25,17 25,25 13,20" fill="#0EA5E9" fillOpacity="0.30" stroke="#7DD3FC" strokeWidth="1.2" />
                          <polygon points="25,17 41,10 41,18 25,25" fill="#38BDF8" fillOpacity="0.48" stroke="#BAE6FD" strokeWidth="1.2" />
                        </svg>
                      </div>
                      <span className="text-[11px] font-medium text-slate-100 inline-flex items-center gap-0.5">
                        <span className="text-[#38BDF8] font-bold">↑</span> Üst Modül
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }
);
OnObjectQuickToolbar.displayName = "OnObjectQuickToolbar";
