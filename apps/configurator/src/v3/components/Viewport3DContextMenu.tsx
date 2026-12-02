"use client";

import { renderInteriorItemSvg, type InteriorVisualKind } from "../../v11/inspector/inspectorSvgIcons";

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  DoorOpen,
  DoorClosed,
  Eye,
  EyeOff,
  FlipHorizontal,
  Copy,
  ClipboardPaste,
  Plus,
  Files,
  RotateCw,
  Lightbulb,
  Trash2,
  Layers,
  Globe,
  Sparkles,
  ChevronDown,
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  ArrowUpDown,
  Columns2,
  Undo2,
  Redo2,
  Focus,
  AlignVerticalSpaceAround,
  SlidersHorizontal,
} from "lucide-react";
import {
  DEFAULT_MATERIALS,
  computeBayDoorZones,
  resolveDoorZoneKeyFromComponentId,
  getCompatibleInteriorElementsForModuleBay,
  resolveSmartCompatibleDoorPatchForModuleBay,
  type CompatibleInteriorElementKey,
  type DesignProject,
  type ModuleInstance,
} from "@birim/core";
import { V4_MODULE_TEMPLATES } from "@birim/catalog";
import { useConfiguratorStore } from "../../store/useConfiguratorStore";
import {
  getCopiedModuleStyleClipboard,
  setCopiedModuleStyleClipboard,
  extractModuleStyleSnapshot,
  applyCopiedStyleToProjectDraft,
  dispatchLive3DMaterialPreview,
} from "../../v11/quickMaterialAndMoodboardEngine";

type BayDoorKind = ModuleInstance["bays"][number]["door"]["type"];
type ActivePopoverKind = null | "add" | "surface" | "module" | "nudge" | "door";
type MaterialApplyScope = "single" | "module_similar" | "project_similar";

export type Viewport3DContextTarget =
  | {
      kind: "component";
      modIdx: number;
      bayIndex: number;
      componentId: string;
      role: string;
      label: string;
      dimsText?: string;
      hitElevationY?: number;
      clientX: number;
      clientY: number;
    }
  | {
      kind: "obstacle";
      obstacleId: string;
      label: string;
      clientX: number;
      clientY: number;
    }
  | {
      kind: "wall";
      wallId: string;
      wallName: string;
      clientX: number;
      clientY: number;
    }
  | {
      kind: "scene";
      clientX: number;
      clientY: number;
    };

export interface Viewport3DContextMenuProps {
  target: Viewport3DContextTarget | null;
  project: DesignProject;
  doorOpenAngleDeg: number;
  drawerOpenMm: number;
  doorsHiddenIn3D: boolean;
  showDimensions: boolean;
  showInteriorProps3D: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onClose: () => void;
  onToggleDoorOpen: () => void;
  onToggleDoorsHidden: () => void;
  onToggleDrawerOpen: () => void;
  onToggleDimensions: () => void;
  onToggleInteriorProps: () => void;
  onFitScene: () => void;
  onFlipDoorDirection: (bayIndex?: number) => void;
  onSetBayDoorType: (bayIndex: number, type: BayDoorKind) => void;
  onApplyMaterialToSimilar: (
    materialId: string | null,
    explicitComponentId?: string | null,
    scope?: MaterialApplyScope
  ) => void;
  onAddInteriorItemAtElevation: (bayIdx: number, itemKind: string, elevationY: number) => void;
  onApplyBayInteriorPreset: (
    bayIdx: number,
    preset: "rail_double" | "shelves_5" | "rail_drawers_3"
  ) => void;
  onSetShelfElevation: (bayIdx: number, shelfId: string, elevationY: number) => void;
  onSetShelfThickness: (bayIdx: number, shelfId: string | "all", thicknessMm: number) => void;
  onSetDrawerPlacement: (
    bayIdx: number,
    drawerId: string,
    elevationY: number,
    height?: number,
    pushHistory?: boolean,
    hardwareUpdates?: { isInternal?: boolean }
  ) => void;
  onSetHangingRailElevation: (bayIdx: number, railId: string, elevationY: number) => void;
  onMoveInteriorItemToBay: (
    itemType: "shelf" | "drawer" | "rail",
    fromBayIdx: number,
    itemId: string,
    toBayIdx: number
  ) => void;
  onSplitBayIntoTwo: (bayIdx: number) => void;
  onEqualizeBaysAndShelves: (bayIdx?: number) => void;
  onRemoveBayAt: (bayIdx: number) => void;
  onRemoveSelectedInteriorComponent: (compId?: string | null) => void;
  onAddAdjacentModule: (side?: "left" | "right") => void;
  onDuplicateActiveModule: () => void;
  onRotateActiveModule90: (deltaDeg?: number) => void;
  onSwapModuleWithNeighbor: (modIdx: number, direction: -1 | 1) => void;
  onReplaceModuleWithTemplate?: (modIdx: number, templateId: string) => void;
  onToggleModuleLedLighting: (enabled: boolean) => void;
  onSetPlinthHeight: (heightMm: number) => void;
  onRemoveActiveModule: () => void;
  onRemoveSpaceObstacle: (obstacleId: string) => void;
  onUndo: () => void;
  onRedo: () => void;
}

function findBayItemByComponentId(mod: ModuleInstance | undefined, bayIdx: number, compId: string) {
  const bay = mod?.bays[bayIdx];
  if (!bay) return { shelf: undefined, drawer: undefined, rail: undefined };
  const shelf = bay.shelves.find((s) => compId.includes(s.id));
  const drawer = bay.drawers.find((d) => compId.includes(d.id));
  const rail = bay.hangingRails.find((r) => compId.includes(r.id));
  return { shelf, drawer, rail };
}

/** 3D isometric miniature icons for the + Ekle 2x2 grid */
const QuickAddMiniSvg: React.FC<{ kind: "shelf" | "drawer" | "rail" | "divider" }> = ({ kind }) => (
  <svg viewBox="0 0 64 36" className="w-12 h-7 shrink-0 block" fill="none">
    {kind === "shelf" && (
      <g>
        <polygon points="8,18 34,8 56,16 30,26" fill="#D5A673" stroke="#F6E2C4" strokeOpacity="0.55" strokeWidth="0.8" />
        <polygon points="8,18 30,26 30,30 8,22" fill="#9A6B3E" />
        <polygon points="30,26 56,16 56,20 30,30" fill="#B58454" />
      </g>
    )}
    {kind === "drawer" && (
      <g>
        <polygon points="14,14 34,6 52,13 32,21" fill="#8D6137" />
        <polygon points="14,14 32,21 32,31 14,24" fill="#C99865" stroke="#F6E2C4" strokeOpacity="0.45" strokeWidth="0.7" />
        <polygon points="32,21 52,13 52,23 32,31" fill="#A67648" stroke="#4A3018" strokeOpacity="0.45" strokeWidth="0.7" />
        <line x1="20" y1="21" x2="26" y2="23.5" stroke="#1E293B" strokeWidth="1.5" strokeLinecap="round" />
      </g>
    )}
    {kind === "rail" && (
      <g>
        <line x1="12" y1="24" x2="52" y2="12" stroke="#CBD5E1" strokeWidth="4" strokeLinecap="round" />
        <line x1="13" y1="23" x2="51" y2="11" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="11" cy="24.5" r="2.6" fill="#64748B" stroke="#E2E8F0" strokeWidth="0.8" />
        <circle cx="53" cy="11.5" r="2.6" fill="#64748B" stroke="#E2E8F0" strokeWidth="0.8" />
      </g>
    )}
    {kind === "divider" && (
      <g>
        <polygon points="24,6 32,4 42,8 34,10" fill="#E6C296" />
        <polygon points="24,6 34,10 34,32 24,28" fill="#B88655" stroke="#F6E2C4" strokeOpacity="0.4" strokeWidth="0.7" />
        <polygon points="34,10 42,8 42,30 34,32" fill="#8C5F35" />
      </g>
    )}
  </svg>
);

/** Crisp wireframe silhouette icons for Hazır Düzen */
const PresetSilhouetteSvg: React.FC<{ kind: "shelves_5" | "rail_double" | "rail_drawers_3" }> = ({ kind }) => (
  <svg viewBox="0 0 42 36" className="w-9 h-8 shrink-0 block" fill="none">
    <rect x="4" y="3" width="34" height="30" rx="2" stroke="#94A3B8" strokeWidth="1.2" fill="#1E293B" fillOpacity="0.45" />
    {kind === "shelves_5" && (
      <g stroke="#CBD5E1" strokeWidth="1">
        <line x1="5" y1="9" x2="37" y2="9" />
        <line x1="5" y1="15" x2="37" y2="15" />
        <line x1="5" y1="21" x2="37" y2="21" />
        <line x1="5" y1="27" x2="37" y2="27" />
      </g>
    )}
    {kind === "rail_double" && (
      <g stroke="#7DD3FC" strokeWidth="1.2">
        <line x1="7" y1="9" x2="35" y2="9" />
        <line x1="5" y1="18" x2="37" y2="18" stroke="#CBD5E1" />
        <line x1="7" y1="23" x2="35" y2="23" />
      </g>
    )}
    {kind === "rail_drawers_3" && (
      <g>
        <line x1="7" y1="9" x2="35" y2="9" stroke="#7DD3FC" strokeWidth="1.2" />
        <rect x="7" y="16" width="28" height="4.5" rx="0.8" stroke="#CBD5E1" strokeWidth="0.9" fill="#38BDF8" fillOpacity="0.16" />
        <rect x="7" y="21.5" width="28" height="4.5" rx="0.8" stroke="#CBD5E1" strokeWidth="0.9" fill="#38BDF8" fillOpacity="0.16" />
        <rect x="7" y="27" width="28" height="4.5" rx="0.8" stroke="#CBD5E1" strokeWidth="0.9" fill="#38BDF8" fillOpacity="0.16" />
      </g>
    )}
  </svg>
);

interface FloatingContextToolbarProps {
  title: string;
  dimsText?: string;
  canDelete: boolean;
  deleteTitle: string;
  onDelete: () => void;
  children: React.ReactNode;
}

const FloatingContextToolbar: React.FC<FloatingContextToolbarProps> = ({
  title,
  dimsText,
  canDelete,
  deleteTitle,
  onDelete,
  children,
}) => (
  <div className="flex flex-col gap-1.5 max-w-[calc(100vw-20px)]">
    {/* Top info badge capsule */}
    <div className="flex items-center justify-between gap-2 pl-3 pr-1.5 py-1 rounded-full bg-[#161D29]/92 backdrop-blur-xl border border-white/16 shadow-[0_12px_36px_rgba(0,0,0,0.52)]">
      <div className="flex items-center gap-1.5 min-w-0 text-[11px] leading-tight">
        <span className="font-bold text-slate-100 truncate max-w-[200px] sm:max-w-[280px]">{title}</span>
        {dimsText && (
          <span className="text-[10px] font-mono text-slate-300/85 shrink-0">
            • {dimsText}
          </span>
        )}
      </div>
      {canDelete && (
        <button
          type="button"
          title={deleteTitle}
          aria-label={deleteTitle}
          onClick={onDelete}
          className="w-7 h-7 rounded-full bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/35 text-rose-300 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
    </div>

    {/* Horizontal Quick Action Capsule Strip (horizontally scrollable on small mobile screens) */}
    <div className="flex items-center gap-1 p-1 rounded-full bg-[#161D29]/92 backdrop-blur-xl border border-white/16 shadow-[0_16px_44px_rgba(0,0,0,0.58)] overflow-x-auto no-scrollbar max-w-[calc(100vw-20px)]">
      {children}
    </div>
  </div>
);

interface ContextPopoverCardProps {
  openUpward: boolean;
  alignRight: boolean;
  children: React.ReactNode;
}

const ContextPopoverCard: React.FC<ContextPopoverCardProps> = ({
  openUpward,
  alignRight,
  children,
}) => (
  <div
    className={`absolute z-10 w-[min(338px,calc(100vw-24px))] max-h-[min(68dvh,460px)] overflow-y-auto rounded-2xl p-3 bg-[#171F2C]/96 backdrop-blur-2xl border border-white/18 shadow-[0_24px_64px_rgba(0,0,0,0.68)] space-y-2.5 text-slate-100 ${
      openUpward ? "bottom-full mb-2" : "top-full mt-2"
    } ${alignRight ? "right-0" : "left-0"}`}
  >
    {children}
  </div>
);

export const Viewport3DContextMenu: React.FC<Viewport3DContextMenuProps> = ({
  target,
  project,
  doorOpenAngleDeg,
  drawerOpenMm,
  doorsHiddenIn3D,
  showDimensions,
  showInteriorProps3D,
  canUndo,
  canRedo,
  onClose,
  onToggleDoorOpen,
  onToggleDoorsHidden,
  onToggleDrawerOpen,
  onToggleDimensions,
  onToggleInteriorProps,
  onFitScene,
  onFlipDoorDirection,
  onSetBayDoorType,
  onApplyMaterialToSimilar,
  onAddInteriorItemAtElevation,
  onApplyBayInteriorPreset,
  onSetShelfElevation,
  onSetShelfThickness,
  onSetDrawerPlacement,
  onSetHangingRailElevation,
  onMoveInteriorItemToBay,
  onSplitBayIntoTwo,
  onEqualizeBaysAndShelves,
  onRemoveBayAt,
  onRemoveSelectedInteriorComponent,
  onAddAdjacentModule,
  onDuplicateActiveModule,
  onRotateActiveModule90,
  onSwapModuleWithNeighbor,
  onReplaceModuleWithTemplate,
  onToggleModuleLedLighting,
  onSetPlinthHeight,
  onRemoveActiveModule,
  onRemoveSpaceObstacle,
  onUndo,
  onRedo,
}) => {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{
    left: number;
    top: number;
    openUpward: boolean;
    alignRight: boolean;
  }>({ left: -9999, top: -9999, openUpward: false, alignRight: false });
  const [activePopover, setActivePopover] = useState<ActivePopoverKind>(null);
  const [showAllMaterials, setShowAllMaterials] = useState(false);
  const [materialScope, setMaterialScope] = useState<MaterialApplyScope>("single");
  const [showReplaceTemplates, setShowReplaceTemplates] = useState(false);
  const [replaceQuery, setReplaceQuery] = useState("");
  const [soloModuleMode, setSoloModuleMode] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onSoloChanged = (ev: Event) => {
      const d = (ev as CustomEvent<{ enabled?: boolean }>).detail;
      if (typeof d?.enabled === "boolean") setSoloModuleMode(d.enabled);
    };
    window.addEventListener("birim:solo-module-state-changed", onSoloChanged);
    return () => window.removeEventListener("birim:solo-module-state-changed", onSoloChanged);
  }, []);

  const focusTargetSmoothly = (modIdx?: number, compId?: string) => {
    if (typeof modIdx === "number") {
      useConfiguratorStore.getState().setActiveModuleIndex(modIdx);
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("birim:fit-camera-3d", {
          detail: compId
            ? { preset: "focus_part", componentId: compId, moduleIndex: modIdx }
            : { preset: "focus_module", moduleIndex: modIdx },
        })
      );
    }
  };

  const toggleSoloFocus = (modIdx?: number) => {
    if (typeof modIdx === "number") {
      useConfiguratorStore.getState().setActiveModuleIndex(modIdx);
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("birim:set-solo-module", { detail: {} }));
    }
  };

  useEffect(() => {
    setActivePopover(null);
    setShowAllMaterials(false);
    setMaterialScope("single");
    setShowReplaceTemplates(false);
    setReplaceQuery("");
  }, [target]);

  useLayoutEffect(() => {
    if (!target || !menuRef.current) return;
    const el = menuRef.current;
    const pad = 10;

    const recalcPosition = () => {
      if (!menuRef.current) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isMobileVw = vw < 640;
      // Reserve top header bar (+ guided step pill on mobile) and bottom dock so context menu NEVER overlaps header/dock
      const headerEl = typeof document !== "undefined" ? document.querySelector("header") : null;
      const measuredHeaderBottom = headerEl ? Math.ceil(headerEl.getBoundingClientRect().bottom) : 0;
      const minTop = Math.max(isMobileVw ? 112 : 72, measuredHeaderBottom + (isMobileVw ? 44 : 10));
      const bottomSafe = isMobileVw ? 88 : 76;

      const rawW = Math.min(vw - pad * 2, Math.max(menuRef.current.offsetWidth || 320, 220));
      const rawH = Math.min(Math.max(86, vh - minTop - bottomSafe), menuRef.current.offsetHeight || 86);

      // Center toolbar horizontally on mobile; near cursor on desktop, clamped strictly inside viewport
      const idealLeft = isMobileVw ? (vw - rawW) / 2 : target.clientX - rawW * 0.35;
      const left = Math.max(pad, Math.min(vw - rawW - pad, idealLeft));

      const maxTop = Math.max(minTop, vh - rawH - bottomSafe);
      // Prefer placing just below tap on mobile (never colliding with top header) or above cursor on desktop when safe
      const preferredTop = isMobileVw ? target.clientY + 14 : target.clientY - rawH - 12;
      const fallbackTop = isMobileVw ? target.clientY - rawH - 14 : target.clientY + 14;
      const top =
        preferredTop >= minTop && preferredTop <= maxTop
          ? preferredTop
          : Math.max(minTop, Math.min(maxTop, fallbackTop));

      const spaceAbove = top - minTop;
      const spaceBelow = (vh - bottomSafe) - (top + rawH);
      const openUpward = spaceBelow < 310 && spaceAbove > spaceBelow;
      const alignRight = left + 342 > vw - pad;
      setPos({ left, top, openUpward, alignRight });
    };

    recalcPosition();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(recalcPosition) : null;
    ro?.observe(el);
    window.addEventListener("resize", recalcPosition);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", recalcPosition);
    };
  }, [target, activePopover, showAllMaterials, showReplaceTemplates]);

  // Compute component context safely even when target is null/non-component (for Delete shortcut)
  const compCtx = useMemo(() => {
    if (!target || target.kind !== "component") return null;
    const mod = project.modules[target.modIdx];
    const bayIdx = Math.max(0, Math.min((mod?.bays.length || 1) - 1, target.bayIndex));
    const bay = mod?.bays[bayIdx];
    const role = target.role;
    const isDoor = role === "door" || role.startsWith("door_") || role === "gola_profile";
    const isShelf = role === "shelf";
    const isDrawer = role.startsWith("drawer_");
    const isRail = role === "hanging_rail";
    const isSpecialFitting = role === "special_fitting" || target.componentId.includes("_fitting_");
    const matchedFitting = bay?.specialFittings?.find(
      (f) => target.componentId.startsWith(f.id) || target.componentId.includes(f.id)
    );
    const isBayInterior = role === "bay_compartment";
    const { shelf, drawer, rail } = findBayItemByComponentId(mod, bayIdx, target.componentId);
    const spawnElevationY =
      typeof target.hitElevationY === "number" && target.hitElevationY > 60
        ? target.hitElevationY
        : 640;
    const activeMatId =
      mod?.componentMaterialOverrides?.[target.componentId] ||
      (isDoor ? mod?.carcass.doorMaterialId : mod?.carcass.bodyMaterialId);
    const activeMatObj = DEFAULT_MATERIALS.find((m) => m.id === activeMatId) || DEFAULT_MATERIALS[0];
    return {
      mod,
      bayIdx,
      bay,
      role,
      isDoor,
      isShelf,
      isDrawer,
      isRail,
      isSpecialFitting,
      matchedFitting,
      isBayInterior,
      shelf,
      drawer,
      rail,
      spawnElevationY,
      activeMatObj,
    };
  }, [target, project.modules]);

  const run = (fn: () => void) => {
    fn();
    onClose();
  };

  const handlePrimaryDelete = () => {
    if (!target) return;
    if (target.kind === "obstacle") {
      run(() => onRemoveSpaceObstacle(target.obstacleId));
      return;
    }
    if (target.kind !== "component" || !compCtx) return;
    const { mod, bayIdx, bay, isDoor, isShelf, isDrawer, isRail, isSpecialFitting, matchedFitting } = compCtx;

    if (isDoor && bay && bay.door.type !== "open") {
      run(() => {
        const st = useConfiguratorStore.getState();
        const zones = mod ? computeBayDoorZones(mod, bayIdx) : [];
        const zKey = resolveDoorZoneKeyFromComponentId(target.componentId);
        if (zones.length > 0) {
          const nextStates: Record<string, "closed" | "open"> = {
            ...(bay.door.zoneDoorStates || {}),
            [zKey]: "open",
          };
          const anyRemainingClosed = zones.some((z) =>
            z.key in nextStates ? nextStates[z.key] !== "open" : !z.isOpen
          );
          if (!anyRemainingClosed) {
            onSetBayDoorType(bayIdx, "open");
          } else {
            st.applyBatchProjectUpdate((draft) => {
              const b = draft.modules[target.modIdx]?.bays[bayIdx];
              if (b?.door) {
                b.door.zoneDoorStates = nextStates;
                if (zKey === "upper") b.door.upperZoneDoorState = "open";
                if (zKey === "lower") b.door.lowerZoneDoorState = "open";
              }
            }, "Kapak bölgesi kaldırıldı");
          }
        } else {
          onSetBayDoorType(bayIdx, "open");
        }
        st.setSelectedComponentId(null);
      });
      return;
    }
    if (isSpecialFitting && matchedFitting) {
      run(() => {
        const st = useConfiguratorStore.getState();
        st.applyBatchProjectUpdate((draft) => {
          const b = draft.modules[target.modIdx]?.bays[bayIdx];
          if (b?.specialFittings) {
            b.specialFittings = b.specialFittings.filter((x) => x.id !== matchedFitting.id);
          }
        }, "İç donanım silindi");
        st.setSelectedComponentId(null);
      });
      return;
    }
    if (isShelf || isDrawer || isRail) {
      run(() => onRemoveSelectedInteriorComponent(target.componentId));
      return;
    }
    if (project.modules.length > 1) {
      run(onRemoveActiveModule);
    }
  };

  useEffect(() => {
    if (!target) return;
    const handleOutside = (e: PointerEvent) => {
      if (menuRef.current && e.target instanceof Node && !menuRef.current.contains(e.target)) {
        dispatchLive3DMaterialPreview(null);
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (activePopover) {
          setActivePopover(null);
        } else {
          dispatchLive3DMaterialPreview(null);
          onClose();
        }
      } else if (
        (e.key === "Delete" || e.key === "Backspace") &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        handlePrimaryDelete();
      }
    };
    window.addEventListener("pointerdown", handleOutside, { capture: true });
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("pointerdown", handleOutside, { capture: true });
      window.removeEventListener("keydown", handleKey);
    };
  }, [target, onClose, activePopover, compCtx, project.modules.length]);

  if (!target) return null;

  const pillCls = (active?: boolean, primary?: boolean, danger?: boolean) =>
    `min-h-[34px] px-2.5 py-1.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer shrink-0 ${
      danger
        ? "bg-rose-500/18 hover:bg-rose-500/32 border border-rose-400/35 text-rose-200 hover:text-white"
        : primary || active
        ? "bg-gradient-to-r from-[#2563EB] to-[#0284C7] text-white border border-sky-300/60 shadow-[0_0_16px_rgba(56,189,248,0.42)]"
        : "bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 text-slate-100"
    }`;

  // 1. WALL CONTEXT MENU (Dark Glass Floating Capsule)
  if (target.kind === "wall") {
    const isMainWall = target.wallId === "wall_main";
    const canDeleteWall = !isMainWall && (project.space?.walls?.length || 0) > 1;
    return (
      <div
        ref={menuRef}
        data-testid="viewport-3d-context-menu"
        style={{ left: pos.left, top: pos.top }}
        onContextMenu={(e) => e.preventDefault()}
        className="fixed z-50"
      >
        <FloatingContextToolbar
          title={target.wallName}
          dimsText="Oda Duvarı"
          canDelete={canDeleteWall}
          deleteTitle="Duvarı Sahneden Sil"
          onDelete={() =>
            run(() => {
              const st = useConfiguratorStore.getState();
              st.applyBatchProjectUpdate((draft) => {
                draft.space.walls = (draft.space.walls || []).filter((w) => w.id !== target.wallId);
                if (draft.space.walls.length === 1) {
                  (draft.space as unknown as { shape?: string }).shape = "rectangular";
                } else if (draft.space.walls.length === 2) {
                  (draft.space as unknown as { shape?: string }).shape = "l_shape";
                }
              }, `${target.wallName} silindi`);
              st.setActiveWallId("wall_main");
            })
          }
        >
          <button
            type="button"
            onClick={() =>
              run(() => {
                useConfiguratorStore.getState().setActiveWallId(target.wallId);
                if (typeof window !== "undefined") {
                  window.dispatchEvent(
                    new CustomEvent("birim:wall-selected-3d", {
                      detail: { wallId: target.wallId, wallName: target.wallName },
                    })
                  );
                }
              })
            }
            className={pillCls(false, true)}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Hedef Duvar Yap</span>
          </button>
          {!canDeleteWall && (
            <span className="px-2.5 text-[10px] text-slate-400 whitespace-nowrap">Ana duvar silinemez</span>
          )}
        </FloatingContextToolbar>
      </div>
    );
  }

  // 2. OBSTACLE CONTEXT MENU (Dark Glass Floating Capsule)
  if (target.kind === "obstacle") {
    const obs3d = (project.space.elements || []).find((o) => o.id === target.obstacleId);
    return (
      <div
        ref={menuRef}
        data-testid="viewport-3d-context-menu"
        style={{ left: pos.left, top: pos.top }}
        onContextMenu={(e) => e.preventDefault()}
        className="fixed z-50"
      >
        <FloatingContextToolbar
          title={target.label}
          dimsText="Yapı Elemanı"
          canDelete={true}
          deleteTitle="Engeli Sahneden Sil (Del)"
          onDelete={handlePrimaryDelete}
        >
          <button
            type="button"
            onClick={() =>
              run(() =>
                useConfiguratorStore.getState().updateSpaceObstacle(target.obstacleId, {
                  doorSwing: obs3d?.doorSwing === "right" ? "left" : "right",
                })
              )
            }
            className={pillCls(false, true)}
          >
            <FlipHorizontal className="w-3.5 h-3.5" />
            <span>Aynala</span>
          </button>
          {obs3d?.type === "door" && (
            <button
              type="button"
              onClick={() =>
                run(() =>
                  useConfiguratorStore.getState().updateSpaceObstacle(target.obstacleId, {
                    doorOpenSide: obs3d.doorOpenSide === "outward" ? "inward" : "outward",
                  })
                )
              }
              className={pillCls()}
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>{obs3d.doorOpenSide === "outward" ? "Dışa → İçe" : "İçe → Dışa"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              run(() =>
                useConfiguratorStore.getState().updateSpaceObstacle(target.obstacleId, {
                  rotationY: ((obs3d?.rotationY || 0) + 90) % 360,
                })
              )
            }
            className={pillCls()}
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>90°</span>
          </button>
          <button type="button" onClick={handlePrimaryDelete} className={pillCls(false, false, true)}>
            <span>Sil</span>
          </button>
        </FloatingContextToolbar>
      </div>
    );
  }

  // 3. SCENE CONTEXT MENU (Dark Glass Floating Capsule)
  if (target.kind === "scene") {
    return (
      <div
        ref={menuRef}
        data-testid="viewport-3d-context-menu"
        style={{ left: pos.left, top: pos.top }}
        onContextMenu={(e) => e.preventDefault()}
        className="fixed z-50"
      >
        <FloatingContextToolbar
          title="3B Sahne"
          dimsText="Görünüm & Geçmiş"
          canDelete={false}
          deleteTitle=""
          onDelete={() => {}}
        >
          <button type="button" onClick={() => run(onFitScene)} className={pillCls(false, true)}>
            <Focus className="w-3.5 h-3.5" />
            <span>Sahneyi Sığdır</span>
          </button>
          <button
            type="button"
            onClick={() => run(() => toggleSoloFocus())}
            className={pillCls(soloModuleMode)}
          >
            <Focus className="w-3.5 h-3.5" />
            <span>{soloModuleMode ? "Tüm Sahne" : "Boş Uzay"}</span>
          </button>
          <button
            type="button"
            disabled={!canUndo}
            onClick={() => run(onUndo)}
            className={`${pillCls()} disabled:opacity-40`}
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Geri</span>
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={() => run(onRedo)}
            className={`${pillCls()} disabled:opacity-40`}
          >
            <Redo2 className="w-3.5 h-3.5" />
            <span>İleri</span>
          </button>
          <button type="button" onClick={() => run(onToggleDoorOpen)} className={pillCls(doorOpenAngleDeg > 10)}>
            {doorOpenAngleDeg > 10 ? <DoorClosed className="w-3.5 h-3.5" /> : <DoorOpen className="w-3.5 h-3.5" />}
            <span>{doorOpenAngleDeg > 10 ? "Kapat" : "Kapak Aç"}</span>
          </button>
          <button type="button" onClick={() => run(onToggleDoorsHidden)} className={pillCls(doorsHiddenIn3D)}>
            {doorsHiddenIn3D ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{doorsHiddenIn3D ? "Kapak Göster" : "Kapak Gizle"}</span>
          </button>
          <button type="button" onClick={() => run(onToggleDimensions)} className={pillCls(showDimensions)}>
            <span>Ölçü</span>
          </button>
          <button type="button" onClick={() => run(onToggleInteriorProps)} className={pillCls(showInteriorProps3D)}>
            <span>Eşya</span>
          </button>
        </FloatingContextToolbar>
      </div>
    );
  }

  // 4. COMPONENT CONTEXT MENU (Two-Layer Floating Toolbar + Contextual Popover)
  if (!compCtx) return null;
  const {
    mod,
    bayIdx,
    bay,
    isDoor,
    isShelf,
    isDrawer,
    isRail,
    isSpecialFitting,
    matchedFitting,
    isBayInterior,
    shelf,
    drawer,
    rail,
    spawnElevationY,
    activeMatObj,
  } = compCtx;

  const isTambourDoor =
    bay?.door.type === "tambour" ||
    bay?.door.doorSystemId === "tambour_roller" ||
    mod?.carcass?.hullShape === "capsule_stadium" ||
    mod?.carcass?.hullShape === "capsule_table";

  const isSingleSwingDoor =
    bay?.door.type === "single_left" ||
    bay?.door.type === "single_right" ||
    bay?.door.type === "inset_left" ||
    bay?.door.type === "inset_right" ||
    bay?.door.type === "half_overlay_left" ||
    bay?.door.type === "half_overlay_right" ||
    bay?.door.doorSystemId === "hinged_single";

  const canDeleteActive =
    (isDoor && Boolean(bay && bay.door.type !== "open")) ||
    Boolean(isSpecialFitting && matchedFitting) ||
    isShelf ||
    isDrawer ||
    isRail ||
    project.modules.length > 1;

  const togglePop = (k: ActivePopoverKind) =>
    setActivePopover((cur) => (cur === k ? null : k));

  const copiedStyle = getCopiedModuleStyleClipboard();

  return (
    <div
      ref={menuRef}
      data-testid="viewport-3d-context-menu"
      style={{ left: pos.left, top: pos.top }}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed z-50"
    >
      <div className="relative">
        {/* LAYER 1: Floating Horizontal Capsule Toolbar */}
        <FloatingContextToolbar
          title={target.label || `${mod?.name || "Modül"} • B${bayIdx + 1}`}
          dimsText={target.dimsText || `M${target.modIdx + 1} • B${bayIdx + 1}`}
          canDelete={canDeleteActive}
          deleteTitle="Seçili Parçayı Sil (Del)"
          onDelete={handlePrimaryDelete}
        >
          {/* Prominent Show Door button when door is hidden & body is right-clicked */}
          {!isDoor && doorsHiddenIn3D && (
            <button
              type="button"
              data-testid="ctx-menu-show-door-btn"
              onClick={() => run(onToggleDoorsHidden)}
              className={pillCls(false, true)}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Kapağı Göster</span>
            </button>
          )}

          {/* DOOR QUICK ACTIONS */}
          {isDoor && bay && (
            <>
              <button
                type="button"
                title={doorOpenAngleDeg > 5 ? "Kapağı Kapat (Space)" : "Kapağı Aç (Space)"}
                onClick={() => run(onToggleDoorOpen)}
                className={pillCls(doorOpenAngleDeg > 5, true)}
              >
                {doorOpenAngleDeg > 5 ? (
                  <DoorClosed className="w-3.5 h-3.5" />
                ) : (
                  <DoorOpen className="w-3.5 h-3.5" />
                )}
                <span>{doorOpenAngleDeg > 5 ? "Kapat" : "Aç"}</span>
              </button>
              <button
                type="button"
                onClick={() => run(onToggleDoorsHidden)}
                className={pillCls(doorsHiddenIn3D)}
              >
                {doorsHiddenIn3D ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{doorsHiddenIn3D ? "Göster" : "Gizle"}</span>
              </button>
              {isSingleSwingDoor && !isTambourDoor && (
                <button
                  type="button"
                  data-testid="ctx-menu-flip-door-btn"
                  onClick={() => run(() => onFlipDoorDirection(bayIdx))}
                  className={pillCls()}
                >
                  <FlipHorizontal className="w-3.5 h-3.5 text-amber-300" />
                  <span>Sol ⇄ Sağ</span>
                </button>
              )}
              {!isTambourDoor && (
                <button
                  type="button"
                  onClick={() => togglePop("door")}
                  className={pillCls(activePopover === "door")}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Kapak</span>
                </button>
              )}
            </>
          )}

          {/* DRAWER QUICK ACTIONS */}
          {isDrawer && drawer && (
            <>
              <button
                type="button"
                onClick={() => run(onToggleDrawerOpen)}
                className={pillCls(drawerOpenMm > 10, true)}
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>{drawerOpenMm > 10 ? "Kapat" : "Aç"}</span>
              </button>
              {bay?.door?.type !== "sliding" && !mod?.bays.some((b) => b.door?.type === "sliding") && (
                <button
                  type="button"
                  onClick={() =>
                    run(() =>
                      onSetDrawerPlacement(bayIdx, drawer.id, drawer.elevationY, drawer.height, true, {
                        isInternal: !drawer.isInternal,
                      })
                    )
                  }
                  className={pillCls(Boolean(drawer.isInternal))}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>{drawer.isInternal ? "İç → Dış" : "Dış → İç"}</span>
                </button>
              )}
            </>
          )}

          {/* ±32 mm NUDGE & TRANSFER POPOVER TRIGGER (Drawer / Shelf / Rail / Special Fitting) */}
          {((isDrawer && drawer) || (isShelf && shelf) || (isRail && rail) || (isSpecialFitting && matchedFitting)) && (
            <button
              type="button"
              onClick={() => togglePop("nudge")}
              className={pillCls(activePopover === "nudge", !isDrawer && !doorsHiddenIn3D)}
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>±32mm</span>
            </button>
          )}

          {/* SURFACE / MATERIAL POPOVER TRIGGER */}
          <button
            type="button"
            onClick={() => togglePop("surface")}
            className={pillCls(activePopover === "surface")}
          >
            <span>Yüzey</span>
            <span
              className="w-3.5 h-3.5 rounded-full border border-white/40 shrink-0 shadow-inner"
              style={{ backgroundColor: activeMatObj?.colorHex || "#C49A6C" }}
            />
          </button>

          {/* + EKLE POPOVER TRIGGER (Always available on any module component with a bay) */}
          {bay && (
            <button
              type="button"
              onClick={() => togglePop("add")}
              className={pillCls(activePopover === "add", isBayInterior && !doorsHiddenIn3D)}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Ekle</span>
            </button>
          )}

          {/* MODÜL POPOVER TRIGGER */}
          {mod && (
            <button
              type="button"
              onClick={() => togglePop("module")}
              className={pillCls(activePopover === "module")}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Modül</span>
            </button>
          )}

          {/* SMOOTH CAMERA FOCUS TO CLICKED PART / MODULE */}
          {mod && (
            <button
              type="button"
              title="Kamerayı bu alana yumuşakça kaydır"
              onClick={() =>
                run(() =>
                  focusTargetSmoothly(
                    target.modIdx,
                    target.kind === "component" ? target.componentId : undefined
                  )
                )
              }
              className={pillCls(false)}
            >
              <Focus className="w-3.5 h-3.5" />
              <span>Odaklan</span>
            </button>
          )}

          {/* EMPTY SPACE (BOŞ UZAY) ISOLATION TOGGLE */}
          {mod && (
            <button
              type="button"
              title={soloModuleMode ? "Oda ve tüm sahneye dön" : "Modülü duvarlardan ayırıp boş uzayda izole et"}
              onClick={() => run(() => toggleSoloFocus(target.modIdx))}
              className={pillCls(soloModuleMode)}
            >
              <span>{soloModuleMode ? "Tüm Sahne" : "Boş Uzay"}</span>
            </button>
          )}

          {/* COMPACT DEL PILL */}
          {canDeleteActive && (
            <button
              type="button"
              title="Sil (Del)"
              onClick={handlePrimaryDelete}
              className={pillCls(false, false, true)}
            >
              <span>Sil</span>
            </button>
          )}
        </FloatingContextToolbar>

        {/* LAYER 2: CONTEXTUAL POPOVER CARD (Only 1 open at a time) */}
        {activePopover === "add" && (
          <ContextPopoverCard openUpward={pos.openUpward} alignRight={pos.alignRight}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-100">Bölme {bayIdx + 1} — Hızlı Ekle</span>
              <span className="text-[10px] font-mono text-slate-400">Kot: {Math.round(spawnElevationY)} mm</span>
            </div>

            {/* 2x2 Primary Visual Mini-Icon Cards + Right-Panel Compatible Extras */}
            {(() => {
              const allowed = mod
                ? getCompatibleInteriorElementsForModuleBay(mod, bayIdx)
                : new Set<CompatibleInteriorElementKey>();
              const allPrimaryItems: Array<{
                compatKey: CompatibleInteriorElementKey;
                id: string;
                lbl: string;
                visual: InteriorVisualKind;
              }> = [
                { compatKey: "movable_shelf", id: "shelf", lbl: "Hareketli Raf", visual: "shelf" },
                { compatKey: "fixed_shelf", id: "fixed_shelf", lbl: "Sabit Taşıyıcı Raf", visual: "fixed_shelf" },
                { compatKey: "external_drawer", id: "drawer", lbl: "Dış Çekmece", visual: "drawer" },
                { compatKey: "internal_drawer", id: "internal_drawer", lbl: "Gizli İç Çekmece", visual: "internal_drawer" },
                { compatKey: "sub_divider", id: "sub_divider", lbl: "Raf Arası Dikme", visual: "sub_divider" },
                { compatKey: "hanging_rail", id: "hanging_rail", lbl: "Elbise Askısı", visual: "rail" },
                { compatKey: "wire_basket", id: "wire_basket", lbl: "Tel Sepet", visual: "wire_basket" },
                { compatKey: "trouser_pullout", id: "trouser_rack", lbl: "Pantolonluk", visual: "trouser_rack" },
                { compatKey: "shoe_pullout", id: "shoe_rack", lbl: "Ayakkabılık", visual: "shoe_rack" },
                { compatKey: "jewelry_tray", id: "jewelry_tray", lbl: "Takı Çekmecesi", visual: "jewelry_tray" },
                { compatKey: "waste_bin", id: "waste_bin", lbl: "Raylı Çöp Sistemi", visual: "waste_bin" },
                { compatKey: "spice_pullout", id: "spice_pullout", lbl: "Teleskopik Şişelik", visual: "spice_pullout" },
                { compatKey: "pantry_pullout", id: "pantry_pullout", lbl: "Boy Kiler", visual: "pantry_pullout" },
                { compatKey: "corner_lemans", id: "corner_lemans", lbl: "Kör Köşe LeMans", visual: "corner_lemans" },
                { compatKey: "pantograph_lift", id: "lib_rail_lift", lbl: "Asansörlü Askı", visual: "rail" },
              ];
              const primaryItems = allPrimaryItems.filter(
                (x) => !mod || allowed.size === 0 || allowed.has(x.compatKey)
              );

              return (
                <div className="grid grid-cols-2 gap-1.5 max-h-[212px] overflow-y-auto pr-0.5">
                  {primaryItems.map((it) => (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => run(() => onAddInteriorItemAtElevation(bayIdx, it.id, spawnElevationY))}
                      className="group p-1.5 rounded-xl bg-[#182234]/80 hover:bg-[#1E2B42] border border-white/10 hover:border-[#38BDF8]/70 flex flex-col items-center gap-1 transition cursor-pointer"
                    >
                      <div className="w-full h-[46px] rounded-lg bg-[#0F1623]/90 border border-white/[0.06] flex items-center justify-center overflow-hidden [&_svg]:w-[52px] [&_svg]:h-[38px]">
                        {renderInteriorItemSvg(it.visual, it.id)}
                      </div>
                      <span className="text-[10px] font-semibold text-slate-100 leading-tight text-center truncate w-full px-0.5">
                        {it.lbl}
                      </span>
                    </button>
                  ))}
                </div>
              );
            })()}

            {/* Single-row Hazır Düzen silhouettes */}
            <div className="space-y-1.5 pt-1 border-t border-white/10">
              <div className="text-[10.5px] font-bold text-slate-300">Hazır Düzen &amp; Hizalama</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "shelves_5" as const, lbl: "5 Raf" },
                    { id: "rail_double" as const, lbl: "Çift Askı" },
                    { id: "rail_drawers_3" as const, lbl: "Askı + 3 Çek" },
                  ]
                ).map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() => run(() => onApplyBayInteriorPreset(bayIdx, pr.id))}
                    className="py-2 px-1 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 hover:border-[#38BDF8]/55 flex flex-col items-center gap-1 transition cursor-pointer"
                  >
                    <PresetSilhouetteSvg kind={pr.id} />
                    <span className="text-[10px] font-semibold text-slate-200">{pr.lbl}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Bottom Split / Equalize / Delete Bay Actions */}
            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-white/10">
              <button
                type="button"
                onClick={() => run(() => onSplitBayIntoTwo(bayIdx))}
                className="min-h-[34px] px-2.5 py-1.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.15] border border-white/12 text-[11px] font-semibold text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <Columns2 className="w-3.5 h-3.5 text-sky-300" />
                <span>İkiye Böl</span>
              </button>
              <button
                type="button"
                onClick={() => run(() => onEqualizeBaysAndShelves(bayIdx))}
                className="min-h-[34px] px-2.5 py-1.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.15] border border-white/12 text-[11px] font-semibold text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <AlignVerticalSpaceAround className="w-3.5 h-3.5 text-sky-300" />
                <span>Eşitle</span>
              </button>
            </div>
            {mod && mod.bays.length > 1 && (
              <button
                type="button"
                onClick={() => run(() => onRemoveBayAt(bayIdx))}
                className="w-full min-h-[32px] px-2.5 py-1 rounded-xl bg-rose-500/16 hover:bg-rose-500/28 border border-rose-400/30 text-[10.5px] font-semibold text-rose-200 inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Bölme {bayIdx + 1}&apos;i Sil</span>
              </button>
            )}
          </ContextPopoverCard>
        )}

        {activePopover === "surface" && (
          <ContextPopoverCard openUpward={pos.openUpward} alignRight={pos.alignRight}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-100">Parçaya Malzeme Ata</span>
              <span className="text-[10px] text-slate-400 truncate max-w-[120px]">{activeMatObj?.name}</span>
            </div>

            <div
              onMouseLeave={() => dispatchLive3DMaterialPreview(null)}
              className={`grid grid-cols-5 gap-2 py-1 ${showAllMaterials ? "max-h-48 overflow-y-auto pr-1" : ""}`}
            >
              {(showAllMaterials ? DEFAULT_MATERIALS : DEFAULT_MATERIALS.slice(0, 9)).map((mat) => {
                const isCur = activeMatObj?.id === mat.id;
                return (
                  <button
                    key={mat.id}
                    type="button"
                    title={mat.name}
                    onMouseEnter={() =>
                      dispatchLive3DMaterialPreview({
                        materialId: mat.id,
                        scope: isDoor ? "active_doors" : "active_module",
                        activeModuleIndex: target.modIdx,
                      })
                    }
                    onClick={() => {
                      dispatchLive3DMaterialPreview(null);
                      run(() => onApplyMaterialToSimilar(mat.id, target.componentId, materialScope));
                    }}
                    className={`w-10 h-10 mx-auto rounded-full border-2 transition cursor-pointer ${
                      isCur
                        ? "border-[#38BDF8] ring-2 ring-[#38BDF8]/40 scale-105"
                        : "border-white/25 hover:border-white/60 hover:scale-105"
                    }`}
                    style={{ backgroundColor: mat.colorHex }}
                  />
                );
              })}
              {DEFAULT_MATERIALS.length > 9 && (
                <button
                  type="button"
                  onClick={() => setShowAllMaterials((v) => !v)}
                  className="w-10 h-10 mx-auto rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-[10.5px] font-bold text-slate-100 flex items-center justify-center cursor-pointer transition"
                >
                  {showAllMaterials ? "Az" : `+${DEFAULT_MATERIALS.length - 9}`}
                </button>
              )}
            </div>

            {/* Scope Selector: Parçaya / Modüle / Projeye */}
            <div className="pt-1.5 border-t border-white/10 space-y-1.5">
              <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-white/[0.06] border border-white/14">
                {(
                  [
                    { id: "single" as const, lbl: "Parçaya" },
                    { id: "module_similar" as const, lbl: "Modüle" },
                    { id: "project_similar" as const, lbl: "Projeye" },
                  ]
                ).map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setMaterialScope(sc.id)}
                    className={`py-1.5 rounded-full text-[10.5px] font-semibold transition cursor-pointer ${
                      materialScope === sc.id
                        ? "bg-[#0284C7] text-white shadow-sm"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    {sc.lbl}
                  </button>
                ))}
              </div>
              {materialScope !== "single" && (
                <button
                  type="button"
                  onClick={() =>
                    run(() =>
                      onApplyMaterialToSimilar(activeMatObj?.id || null, target.componentId, materialScope)
                    )
                  }
                  className="w-full min-h-[32px] rounded-xl bg-white/10 hover:bg-[#0284C7] text-[10.5px] font-semibold text-slate-100 transition cursor-pointer"
                >
                  Mevcut Yüzeyi {materialScope === "module_similar" ? "Modüle" : "Projeye"} Yay
                </button>
              )}
            </div>
          </ContextPopoverCard>
        )}

        {activePopover === "nudge" && (
          <ContextPopoverCard openUpward={pos.openUpward} alignRight={pos.alignRight}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-100">Konum &amp; Taşıma (±32 mm)</span>
              <span className="text-[10px] font-mono text-sky-300">
                Y:{" "}
                {Math.round(
                  drawer?.elevationY ?? shelf?.elevationY ?? rail?.elevationY ?? matchedFitting?.elevationY ?? 0
                )}{" "}
                mm
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (isDrawer && drawer) {
                    onSetDrawerPlacement(bayIdx, drawer.id, drawer.elevationY + 32, drawer.height);
                  } else if (isShelf && shelf) {
                    onSetShelfElevation(bayIdx, shelf.id, shelf.elevationY + 32);
                  } else if (isRail && rail) {
                    onSetHangingRailElevation(bayIdx, rail.id, rail.elevationY + 32);
                  } else if (isSpecialFitting && matchedFitting) {
                    useConfiguratorStore.getState().applyBatchProjectUpdate((draft) => {
                      const f = draft.modules[target.modIdx]?.bays[bayIdx]?.specialFittings?.find(
                        (x) => x.id === matchedFitting.id
                      );
                      if (f) f.elevationY = Math.round((f.elevationY || 0) + 32);
                    }, "Donanım kotu yükseltildi");
                  }
                }}
                className="min-h-[36px] rounded-xl bg-white/[0.08] hover:bg-[#0284C7] border border-white/12 text-xs font-bold text-slate-100 cursor-pointer transition"
              >
                ↑ +32 mm
              </button>
              <button
                type="button"
                onClick={() => {
                  if (isDrawer && drawer) {
                    onSetDrawerPlacement(
                      bayIdx,
                      drawer.id,
                      Math.max(0, drawer.elevationY - 32),
                      drawer.height
                    );
                  } else if (isShelf && shelf) {
                    onSetShelfElevation(bayIdx, shelf.id, Math.max(64, shelf.elevationY - 32));
                  } else if (isRail && rail) {
                    onSetHangingRailElevation(bayIdx, rail.id, Math.max(200, rail.elevationY - 32));
                  } else if (isSpecialFitting && matchedFitting) {
                    useConfiguratorStore.getState().applyBatchProjectUpdate((draft) => {
                      const f = draft.modules[target.modIdx]?.bays[bayIdx]?.specialFittings?.find(
                        (x) => x.id === matchedFitting.id
                      );
                      if (f) f.elevationY = Math.max(40, Math.round((f.elevationY || 0) - 32));
                    }, "Donanım kotu indirildi");
                  }
                }}
                className="min-h-[36px] rounded-xl bg-white/[0.08] hover:bg-[#0284C7] border border-white/12 text-xs font-bold text-slate-100 cursor-pointer transition"
              >
                ↓ -32 mm
              </button>
            </div>

            {isShelf && shelf && (
              <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-white/10">
                {[18, 25].map((th) => (
                  <button
                    key={th}
                    type="button"
                    onClick={() => run(() => onSetShelfThickness(bayIdx, shelf.id, th))}
                    className={`min-h-[34px] rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                      (shelf.thickness || mod?.carcass.panelThickness || 18) === th
                        ? "bg-[#0284C7] border-sky-400 text-white"
                        : "bg-white/[0.06] hover:bg-white/[0.14] border-white/12 text-slate-200"
                    }`}
                  >
                    {th} mm Kalınlık
                  </button>
                ))}
              </div>
            )}

            {mod && mod.bays.length > 1 && (shelf || drawer || rail) && (
              <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-white/10">
                <button
                  type="button"
                  disabled={bayIdx === 0}
                  onClick={() => {
                    const kind = shelf ? "shelf" : drawer ? "drawer" : "rail";
                    const id = (shelf || drawer || rail)!.id;
                    run(() => onMoveInteriorItemToBay(kind, bayIdx, id, bayIdx - 1));
                  }}
                  className="min-h-[34px] rounded-xl bg-white/[0.07] hover:bg-white/[0.15] disabled:opacity-35 border border-white/12 text-[10.5px] font-semibold text-slate-100 inline-flex items-center justify-center gap-1 cursor-pointer transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Sol Bölme</span>
                </button>
                <button
                  type="button"
                  disabled={bayIdx >= mod.bays.length - 1}
                  onClick={() => {
                    const kind = shelf ? "shelf" : drawer ? "drawer" : "rail";
                    const id = (shelf || drawer || rail)!.id;
                    run(() => onMoveInteriorItemToBay(kind, bayIdx, id, bayIdx + 1));
                  }}
                  className="min-h-[34px] rounded-xl bg-white/[0.07] hover:bg-white/[0.15] disabled:opacity-35 border border-white/12 text-[10.5px] font-semibold text-slate-100 inline-flex items-center justify-center gap-1 cursor-pointer transition"
                >
                  <span>Sağ Bölme</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </ContextPopoverCard>
        )}

        {activePopover === "door" && isDoor && bay && mod && (
          <ContextPopoverCard openUpward={pos.openUpward} alignRight={pos.alignRight}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-100">Hızlı Kapak &amp; Kulp Kontrolü</span>
              <span className="text-[9.5px] font-mono text-sky-300">Bölme {bayIdx + 1}</span>
            </div>

            {/* 1. Kapak Tipi & Yönü */}
            <div className="grid grid-cols-5 gap-1">
              {(
                [
                  { id: "single_left", label: "Sol" },
                  { id: "single_right", label: "Sağ" },
                  { id: "double", label: "Çift" },
                  { id: "sliding", label: "Sürme" },
                  { id: "open", label: "Açık" },
                ] as const
              ).map((dt) => {
                const slideDisabled =
                  dt.id === "sliding" &&
                  bay.door.type !== "sliding" &&
                  (mod.category === "kitchen_wall" || mod.dimensions.width < 900 || mod.bays.length < 2);
                return (
                  <button
                    key={dt.id}
                    type="button"
                    disabled={slideDisabled}
                    title={slideDisabled ? "Sürme kapak için ≥90cm ve 2+ bölme gerekir" : dt.label}
                    onClick={() => run(() => onSetBayDoorType(bayIdx, dt.id))}
                    className={`min-h-[32px] rounded-xl text-[10.5px] font-bold border transition ${
                      slideDisabled
                        ? "opacity-35 cursor-not-allowed bg-white/[0.03] border-white/5 text-slate-500"
                        : bay.door.type === dt.id
                        ? "bg-[#0284C7] border-sky-400 text-white cursor-pointer"
                        : "bg-white/[0.06] hover:bg-white/[0.14] border-white/12 text-slate-200 cursor-pointer"
                    }`}
                  >
                    {dt.label}
                  </button>
                );
              })}
            </div>

            {/* 2. Akıllı Uyumlu Kulp / Gola Hızlı Geçiş */}
            <div className="space-y-1 pt-1 border-t border-white/10">
              <div className="text-[10px] font-semibold text-slate-400">Hızlı Kulp / Gola (Otomatik Uyumlu)</div>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    {
                      id: "gola",
                      label: "Gola",
                      active: bay.door.handleCategory === "gola_profile",
                      patch: { handleCategory: "gola_profile" as const, handleProfileId: "hnd_gola_profile", openingTechnology: "soft_close" as const },
                    },
                    {
                      id: "jpull",
                      label: "J-Kulp",
                      active: bay.door.handleCategory === "j_pull",
                      patch: { handleCategory: "j_pull" as const, handleProfileId: "hnd_j_pull", crossSectionProfile: "j_pull_bevel" as const, openingTechnology: "soft_close" as const },
                    },
                    {
                      id: "push",
                      label: "Bas-Aç",
                      active: bay.door.handleCategory === "handleless_plain",
                      patch: { handleCategory: "handleless_plain" as const, handleProfileId: "hnd_none", openingTechnology: "push_to_open" as const, handleType: "push_to_open" as const },
                    },
                    {
                      id: "bar",
                      label: "Çubuk",
                      active: bay.door.handleCategory === "bar_handle",
                      patch: { handleCategory: "bar_handle" as const, handleProfileId: "hnd_bar_160", openingTechnology: "soft_close" as const, handleType: "standard" as const },
                    },
                  ]
                ).map((hq) => (
                  <button
                    key={hq.id}
                    type="button"
                    onClick={() =>
                      run(() => {
                        const st = useConfiguratorStore.getState();
                        st.applyBatchProjectUpdate((draft) => {
                          const targetMod = draft.modules[target.modIdx];
                          if (!targetMod) return;
                          targetMod.bays.forEach((b, bIdx) => {
                            if (b.door.type === "open" && b.drawers.length === 0) return;
                            const smart = resolveSmartCompatibleDoorPatchForModuleBay(hq.patch, targetMod, bIdx);
                            Object.assign(b.door, smart);
                            if (smart.handleCategory === "j_pull") {
                              b.door.doorThicknessMm = 22;
                              targetMod.carcass.doorThickness = 22;
                            }
                          });
                        }, `Hızlı kulp: ${hq.label}`);
                      })
                    }
                    className={`min-h-[30px] rounded-xl text-[10.5px] font-bold border transition cursor-pointer ${
                      hq.active
                        ? "bg-sky-500/25 border-sky-400 text-sky-100"
                        : "bg-white/[0.06] hover:bg-white/[0.14] border-white/10 text-slate-200"
                    }`}
                  >
                    {hq.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Kapak Yüzey & CNC Bıçak Stüdyosu Kısayolu */}
            <button
              type="button"
              onClick={() =>
                run(() => {
                  window.dispatchEvent(new CustomEvent("birim:open-door-surface-studio"));
                })
              }
              className="w-full min-h-[34px] px-3 rounded-xl bg-gradient-to-r from-[#0284C7]/35 to-[#D4A76A]/30 hover:brightness-115 border border-sky-400/45 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-amber-300" />
              <span>Kapak Yüzey &amp; CNC Çizim Stüdyosu</span>
            </button>

            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-white/10">
              <button
                type="button"
                onClick={() =>
                  run(() => {
                    const st = useConfiguratorStore.getState();
                    const srcDoor = bay.door;
                    st.applyBatchProjectUpdate((draft) => {
                      draft.modules.forEach((m) => {
                        if (m.category === "complementary") return;
                        m.bays.forEach((b, bIdx) => {
                          if (b.door && (b.door.type !== "open" || b.drawers.length > 0)) {
                            const smart = resolveSmartCompatibleDoorPatchForModuleBay(
                              {
                                handleProfileId: srcDoor.handleProfileId,
                                handleCategory: srcDoor.handleCategory,
                                crossSectionProfile: srcDoor.crossSectionProfile,
                                openingTechnology: srcDoor.openingTechnology,
                                handleType: srcDoor.handleType,
                              },
                              m,
                              bIdx
                            );
                            Object.assign(b.door, smart);
                            b.door.handleMaterialId = srcDoor.handleMaterialId;
                            b.door.handleLengthMm = srcDoor.handleLengthMm;
                            b.door.isGlassFramed = srcDoor.isGlassFramed;
                          }
                        });
                      });
                    }, "Kulp ve kapak stili tüm sahneye uyumlu eşitlendi");
                  })
                }
                className="min-h-[34px] px-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.15] border border-white/12 text-[10.5px] font-semibold text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-300" />
                <span>Tüm Kapaklara Eşitle</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  run(() =>
                    onApplyMaterialToSimilar(
                      mod?.carcass.doorMaterialId || null,
                      target.componentId,
                      "project_similar"
                    )
                  )
                }
                className="min-h-[34px] px-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.15] border border-white/12 text-[10.5px] font-semibold text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <Globe className="w-3.5 h-3.5 text-sky-300" />
                <span>Projeye Yay</span>
              </button>
            </div>
          </ContextPopoverCard>
        )}

        {activePopover === "module" && mod && (
          <ContextPopoverCard openUpward={pos.openUpward} alignRight={pos.alignRight}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-100">Modül {target.modIdx + 1} İşlemleri</span>
              <span className="text-[10px] font-mono text-sky-300">
                {Math.round(mod.dimensions.width)}×{Math.round(mod.dimensions.height)}×{Math.round(mod.dimensions.depth)}
              </span>
            </div>

            {/* Hızlı Modül Ölçüleri (Genişlik / Yükseklik / Derinlik) */}
            <div className="grid grid-cols-3 gap-1.5 p-2 rounded-xl bg-white/[0.06] border border-white/14">
              {(
                [
                  { key: "width" as const, lbl: "Genişlik", val: Math.round(mod.dimensions.width), min: 280, max: 3600, step: 50 },
                  { key: "height" as const, lbl: "Yükseklik", val: Math.round(mod.dimensions.height), min: 260, max: 2900, step: 50 },
                  { key: "depth" as const, lbl: "Derinlik", val: Math.round(mod.dimensions.depth), min: 240, max: 1400, step: 20 },
                ]
              ).map((d) => {
                const applyDim = (nextVal: number) => {
                  const clamped = Math.max(d.min, Math.min(d.max, Math.round(nextVal)));
                  useConfiguratorStore.getState().applyBatchProjectUpdate((draft) => {
                    const m = draft.modules[target.modIdx];
                    if (m) m.dimensions[d.key] = clamped;
                  }, `Modül ${d.lbl.toLowerCase()} güncellendi (${clamped} mm)`);
                };
                return (
                  <div key={d.key} className="space-y-1 text-center">
                    <div className="text-[9.5px] font-semibold text-slate-400">{d.lbl}</div>
                    <div className="flex items-center justify-between gap-0.5 bg-white/[0.08] border border-white/14 rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() => applyDim(d.val - d.step)}
                        className="w-5 h-6 rounded bg-white/8 hover:bg-white/18 text-slate-200 text-xs font-bold cursor-pointer shrink-0"
                      >
                        −
                      </button>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={String(d.val)}
                        aria-label={`${d.lbl} (mm)`}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/[^0-9]/g, "");
                          if (!digits) return;
                          const parsed = Number(digits);
                          if (Number.isFinite(parsed) && parsed >= d.min && parsed <= d.max) {
                            applyDim(parsed);
                          }
                        }}
                        className="w-full min-w-[38px] bg-transparent text-center font-mono tabular-nums text-[11px] font-bold text-white outline-none px-0"
                      />
                      <button
                        type="button"
                        onClick={() => applyDim(d.val + d.step)}
                        className="w-5 h-6 rounded bg-white/8 hover:bg-white/18 text-slate-200 text-xs font-bold cursor-pointer shrink-0"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 5-Icon Horizontal Strip: Stil, Ekle, Çoğalt, 90°, LED */}
            <div className="grid grid-cols-5 gap-1">
              <button
                type="button"
                title="Modül Stilini Kopyala"
                onClick={() =>
                  run(() => {
                    const snap = extractModuleStyleSnapshot(mod);
                    setCopiedModuleStyleClipboard(snap);
                  })
                }
                className="min-h-[44px] rounded-xl bg-white/[0.07] hover:bg-white/[0.15] border border-white/10 text-slate-100 flex flex-col items-center justify-center gap-0.5 text-[9.5px] font-semibold cursor-pointer transition"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Stil</span>
              </button>
              <button
                type="button"
                title="Yanına Modül Ekle"
                onClick={() => run(() => onAddAdjacentModule("right"))}
                className="min-h-[44px] rounded-xl bg-white/[0.07] hover:bg-white/[0.15] border border-white/10 text-slate-100 flex flex-col items-center justify-center gap-0.5 text-[9.5px] font-semibold cursor-pointer transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ekle</span>
              </button>
              <button
                type="button"
                title="Modülü Çoğalt"
                onClick={() => run(onDuplicateActiveModule)}
                className="min-h-[44px] rounded-xl bg-white/[0.07] hover:bg-white/[0.15] border border-white/10 text-slate-100 flex flex-col items-center justify-center gap-0.5 text-[9.5px] font-semibold cursor-pointer transition"
              >
                <Files className="w-3.5 h-3.5" />
                <span>Çoğalt</span>
              </button>
              <button
                type="button"
                title="90° Döndür"
                onClick={() => run(() => onRotateActiveModule90(90))}
                className="min-h-[44px] rounded-xl bg-white/[0.07] hover:bg-white/[0.15] border border-white/10 text-slate-100 flex flex-col items-center justify-center gap-0.5 text-[9.5px] font-semibold cursor-pointer transition"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>90°</span>
              </button>
              <button
                type="button"
                title={mod.carcass.ledLightingEnabled ? "LED: Açık" : "LED: Kapalı"}
                onClick={() => run(() => onToggleModuleLedLighting(!Boolean(mod.carcass.ledLightingEnabled)))}
                className={`min-h-[44px] rounded-xl border flex flex-col items-center justify-center gap-0.5 text-[9.5px] font-semibold cursor-pointer transition ${
                  mod.carcass.ledLightingEnabled
                    ? "bg-amber-600/80 border-amber-400/70 text-white shadow-[0_0_12px_rgba(245,158,11,0.35)]"
                    : "bg-white/[0.07] hover:bg-white/[0.15] border-white/10 text-slate-100"
                }`}
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span>LED</span>
              </button>
            </div>

            {copiedStyle && (
              <div className="grid grid-cols-4 gap-1">
                <button
                  type="button"
                  onClick={() =>
                    run(() => {
                      useConfiguratorStore.getState().applyBatchProjectUpdate((draft) => {
                        applyCopiedStyleToProjectDraft(draft, target.modIdx, "single_module", copiedStyle);
                      }, "Kopyalanan modül stili yapıştırıldı");
                    })
                  }
                  className="py-1.5 rounded-lg text-[10px] font-bold bg-[#0284C7] text-white inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <ClipboardPaste className="w-3 h-3" />
                  <span>Yapıştır</span>
                </button>
                {(
                  [
                    { id: "base_cabinets" as const, lbl: "Altlar" },
                    { id: "wall_cabinets" as const, lbl: "Üstler" },
                    { id: "all_project" as const, lbl: "Tümü" },
                  ]
                ).map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() =>
                      run(() => {
                        useConfiguratorStore.getState().applyBatchProjectUpdate((draft) => {
                          applyCopiedStyleToProjectDraft(draft, target.modIdx, sc.id, copiedStyle);
                        }, `Stil uygulandı (${sc.lbl})`);
                      })
                    }
                    className="py-1.5 rounded-lg text-[10px] font-semibold bg-white/10 hover:bg-white/18 text-slate-200 cursor-pointer"
                  >
                    {sc.lbl}
                  </button>
                ))}
              </div>
            )}

            {/* Şablonla Değiştir */}
            {onReplaceModuleWithTemplate && (
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => setShowReplaceTemplates((v) => !v)}
                  className={`w-full min-h-[34px] px-3 rounded-xl text-[11px] font-semibold flex items-center justify-between border cursor-pointer transition ${
                    showReplaceTemplates
                      ? "bg-[#0284C7] border-sky-400 text-white"
                      : "bg-white/[0.07] hover:bg-white/[0.14] border-white/12 text-slate-100"
                  }`}
                >
                  <span>Şablonla Değiştir</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showReplaceTemplates ? "rotate-180" : ""}`} />
                </button>
                {showReplaceTemplates && (
                  <div className="p-2 rounded-xl bg-white/[0.06] border border-white/14 space-y-1.5">
                    <input
                      type="text"
                      value={replaceQuery}
                      onChange={(e) => setReplaceQuery(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      placeholder="Modül ara..."
                      className="w-full h-8 px-2.5 rounded-lg bg-white/[0.08] border border-white/16 text-[11px] text-white placeholder:text-slate-400 focus:outline-none focus:border-[#38BDF8]"
                    />
                    <div className="max-h-36 overflow-y-auto space-y-0.5 pr-0.5">
                      {V4_MODULE_TEMPLATES.filter((t) => {
                        const isWallMod =
                          mod.moduleFamilyId === "fam_kitchen_wall" ||
                          mod.category === "kitchen_wall" ||
                          mod.position.y >= 1100;
                        const isBaseMod =
                          !isWallMod &&
                          (mod.moduleFamilyId === "fam_kitchen_base" ||
                            mod.category === "kitchen_base" ||
                            mod.category === "kitchen_corner" ||
                            mod.dimensions.height <= 1050);
                        const familyOk = isWallMod
                          ? t.familyId === "fam_kitchen_wall"
                          : isBaseMod
                          ? t.familyId === "fam_kitchen_base"
                          : !t.familyId.startsWith("fam_kitchen_base") &&
                            !t.familyId.startsWith("fam_kitchen_wall") &&
                            t.familyId !== "fam_complementary";
                        if (!familyOk) return false;
                        const q = replaceQuery.trim().toLowerCase();
                        return !q || `${t.name} ${t.description || ""}`.toLowerCase().includes(q);
                      })
                        .slice(0, 18)
                        .map((tpl) => (
                          <button
                            key={tpl.templateId}
                            type="button"
                            onClick={() => run(() => onReplaceModuleWithTemplate(target.modIdx, tpl.templateId))}
                            className={`w-full px-2 py-1.5 rounded-lg text-left text-[11px] font-medium transition cursor-pointer flex items-center justify-between gap-2 ${
                              mod.templateId === tpl.templateId
                                ? "bg-[#0284C7] text-white"
                                : "hover:bg-white/10 text-slate-200"
                            }`}
                          >
                            <span className="truncate">{tpl.name}</span>
                            <span className="text-[9px] font-mono opacity-70 shrink-0">Uyumlu</span>
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Swap Neighbor */}
            {project.modules.length > 1 && (
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={target.modIdx === 0}
                  onClick={() => run(() => onSwapModuleWithNeighbor(target.modIdx, -1))}
                  className="min-h-[32px] rounded-xl bg-white/[0.06] hover:bg-white/[0.14] disabled:opacity-35 border border-white/10 text-[10.5px] font-semibold text-slate-200 inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Sola</span>
                </button>
                <button
                  type="button"
                  disabled={target.modIdx >= project.modules.length - 1}
                  onClick={() => run(() => onSwapModuleWithNeighbor(target.modIdx, 1))}
                  className="min-h-[32px] rounded-xl bg-white/[0.06] hover:bg-white/[0.14] disabled:opacity-35 border border-white/10 text-[10.5px] font-semibold text-slate-200 inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span>Sağa</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Fixed Bottom Plinth Capsule Bar: Baza: 0 | 80 | 100 */}
            <div className="flex items-center justify-between gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/14">
              <span className="text-[10.5px] font-semibold text-slate-400">Baza:</span>
              <div className="flex items-center gap-1">
                {[0, 80, 100, 150].map((ph) => {
                  const active = (mod.carcass.plinthHeight ?? 80) === ph;
                  return (
                    <button
                      key={ph}
                      type="button"
                      onClick={() => run(() => onSetPlinthHeight(ph))}
                      className={`px-2.5 py-1 rounded-full text-[10.5px] font-mono font-bold transition cursor-pointer ${
                        active
                          ? "bg-[#0284C7] text-white"
                          : "text-slate-300 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {ph}
                    </button>
                  );
                })}
              </div>
            </div>

            {project.modules.length > 1 && (
              <button
                type="button"
                onClick={() => run(onRemoveActiveModule)}
                className="w-full min-h-[34px] rounded-xl bg-rose-500/18 hover:bg-rose-500/30 border border-rose-400/35 text-rose-200 text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Modülü Sil</span>
              </button>
            )}
          </ContextPopoverCard>
        )}
      </div>
    </div>
  );
};
