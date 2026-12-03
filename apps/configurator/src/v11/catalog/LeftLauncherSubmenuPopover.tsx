"use client";
import { NumericInput } from "../../components/ui/NumericInput";
import React from "react";
import { AnimatedPopoverPresence } from "../AnimatedWindowPresence";
import { Sparkles, X, Copy, ArrowUpFromLine, ChevronRight, PlusSquare, Layers, Maximize2 } from "lucide-react";
import type { ModuleInstance, WallDefinition } from "@birim/core";
import type { V11CatalogGroup, V11LeftDrawerTab } from "../v11Constants";
import { useConfiguratorStore } from "../../store/useConfiguratorStore";

const AddCategoryThumb: React.FC<{ id: V11CatalogGroup["id"] }> = ({ id }) => {
  switch (id) {
    case "wardrobe":
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="3" width="20" height="20" rx="1.8" />
          <line x1="14" y1="3" x2="14" y2="23" />
          <line x1="11.5" y1="10.5" x2="11.5" y2="15.5" strokeWidth="1.8" />
          <line x1="16.5" y1="10.5" x2="16.5" y2="15.5" strokeWidth="1.8" />
          <line x1="5" y1="25" x2="23" y2="25" strokeOpacity="0.6" />
        </svg>
      );
    case "kitchen":
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="3.5" width="20" height="6.5" rx="1.2" />
          <line x1="14" y1="3.5" x2="14" y2="10" />
          <line x1="3" y1="14" x2="25" y2="14" strokeWidth="1.8" />
          <rect x="4" y="14" width="20" height="10.5" rx="1.2" />
          <line x1="12" y1="14" x2="12" y2="24.5" />
          <line x1="12" y1="19" x2="24" y2="19" strokeOpacity="0.7" />
          <line x1="16.5" y1="16.5" x2="19.5" y2="16.5" />
          <line x1="16.5" y1="21.5" x2="19.5" y2="21.5" />
        </svg>
      );
    case "bathroom":
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="8" y="3" width="12" height="8" rx="4" />
          <path d="M5 14.5h18" strokeWidth="1.7" />
          <path d="M9.5 14.5c0 2.2 2 3.2 4.5 3.2s4.5-1 4.5-3.2" strokeOpacity="0.75" />
          <rect x="6" y="14.5" width="16" height="9.5" rx="1.5" />
          <line x1="6" y1="19.2" x2="22" y2="19.2" strokeOpacity="0.7" />
          <line x1="12.5" y1="21.6" x2="15.5" y2="21.6" />
        </svg>
      );
    case "living":
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="6" y="4" width="16" height="9.5" rx="1.5" />
          <line x1="14" y1="13.5" x2="14" y2="16.5" />
          <rect x="3.5" y="16.5" width="21" height="6.5" rx="1.3" />
          <line x1="10.5" y1="16.5" x2="10.5" y2="23" strokeOpacity="0.7" />
          <line x1="17.5" y1="16.5" x2="17.5" y2="23" strokeOpacity="0.7" />
          <line x1="6" y1="23" x2="6" y2="25" />
          <line x1="22" y1="23" x2="22" y2="25" />
        </svg>
      );
    case "contract":
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3.5" y="5" width="21" height="17" rx="1.6" />
          <line x1="3.5" y1="11" x2="24.5" y2="11" />
          <line x1="10.5" y1="11" x2="10.5" y2="22" />
          <line x1="17.5" y1="11" x2="17.5" y2="22" />
          <line x1="7" y1="8" x2="14" y2="8" strokeOpacity="0.7" />
          <line x1="6" y1="22" x2="6" y2="24.5" />
          <line x1="22" y1="22" x2="22" y2="24.5" />
        </svg>
      );
    case "objects":
      return (
        <svg viewBox="0 0 28 28" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="5" y="4" width="18" height="20" rx="2" />
          <line x1="5" y1="9.5" x2="23" y2="9.5" />
          <circle cx="9" cy="6.8" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="14" cy="6.8" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="19" cy="6.8" r="0.9" fill="currentColor" stroke="none" />
          <rect x="8" y="12.5" width="12" height="8" rx="1.2" />
        </svg>
      );
  }
};

const IslandMiniIcon: React.FC = () => (
  <svg viewBox="0 0 20 20" className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2.5 7.5h15" strokeWidth="1.9" />
    <rect x="4" y="7.5" width="12" height="8.5" rx="1.1" />
    <line x1="10" y1="7.5" x2="10" y2="16" strokeOpacity="0.75" />
  </svg>
);

const WallShapeMiniIcon: React.FC<{ shape: "linear" | "l" | "u" }> = ({ shape }) => (
  <svg viewBox="0 0 18 14" className="w-4 h-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {shape === "linear" && <line x1="2.5" y1="7" x2="15.5" y2="7" />}
    {shape === "l" && <polyline points="4,2.5 4,11 14.5,11" />}
    {shape === "u" && <polyline points="3.5,11.5 3.5,3 14.5,3 14.5,11.5" />}
  </svg>
);

export interface LeftLauncherSubmenuPopoverProps {
  activeDrawer: V11LeftDrawerTab;
  activeModuleIndex: number;
  activeWallId: string | null;
  ceilingHeightMm: number;
  effectiveWalls: WallDefinition[];
  latchedLeftSubmenu: "add" | "modules" | "room";
  mainModules: Array<{ mod: ModuleInstance; idx: number }>;
  onAddStackedTopModule: () => void;
  onChangeDrawer: (tab: V11LeftDrawerTab) => void;
  onDuplicateActiveModule: () => void;
  onFillRemainingWallGap: () => void;
  onOpenKitchenIslandModal: () => void;
  onOpenWizardModal: () => void;
  onSelectModuleIndex: (idx: number) => void;
  onSetRoomDimensions: (wallW: number, ceilH: number) => void;
  openLeftSubmenu: null | "add" | "modules" | "room";
  setActiveGroup: React.Dispatch<React.SetStateAction<V11CatalogGroup["id"]>>;
  setActiveWallId: (wallId: string) => void;
  setOpenLeftSubmenu: React.Dispatch<React.SetStateAction<null | "add" | "modules" | "room">>;
  totalItemsBadge: number;
  wallWidthMm: number;
}

export const LeftLauncherSubmenuPopover: React.FC<LeftLauncherSubmenuPopoverProps> = (props) => {
  const {
    activeDrawer,
    activeModuleIndex,
    activeWallId,
    ceilingHeightMm,
    effectiveWalls,
    latchedLeftSubmenu,
    mainModules,
    onAddStackedTopModule,
    onChangeDrawer,
    onDuplicateActiveModule,
    onFillRemainingWallGap,
    onOpenKitchenIslandModal,
    onOpenWizardModal,
    onSelectModuleIndex,
    onSetRoomDimensions,
    openLeftSubmenu,
    setActiveGroup,
    setActiveWallId,
    setOpenLeftSubmenu,
    totalItemsBadge,
    wallWidthMm,
  } = props;
  return (
    <>
        {/* İNCE DİKEY ÇUBUKTAN ANİMASYONLA AÇILAN YAN ALT MENÜ POPOVER'I */}
        <AnimatedPopoverPresence
          isOpen={Boolean(openLeftSubmenu && !activeDrawer)}
          origin="left"
          durationMs={220}
          className="fixed left-[72px] max-md:left-[56px] top-1/2 -translate-y-1/2 z-40 pointer-events-none"
        >
          <div
            data-testid={`v11-left-submenu-${openLeftSubmenu || latchedLeftSubmenu}`}
            style={{ width: openLeftSubmenu === "modules" ? "268px" : openLeftSubmenu === "room" ? "244px" : "286px", transition: "width 320ms cubic-bezier(0.16, 1, 0.3, 1)" }} className="pointer-events-auto max-w-[calc(100vw-68px)] p-3 rounded-2xl bg-[#1C222E]/94 backdrop-blur-2xl border border-white/[0.18] ring-1 ring-black/55 shadow-[0_24px_60px_rgba(0,0,0,0.62)] text-xs text-slate-100 space-y-2"
          >
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
              <span className="text-[12px] font-bold text-white flex items-center gap-1.5">
                {(openLeftSubmenu || latchedLeftSubmenu) === "add" ? (
                  <PlusSquare className="w-3.5 h-3.5 text-sky-400" />
                ) : (openLeftSubmenu || latchedLeftSubmenu) === "modules" ? (
                  <Layers className="w-3.5 h-3.5 text-sky-400" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5 text-sky-400" />
                )}
                <span>
                  {(openLeftSubmenu || latchedLeftSubmenu) === "add"
                    ? "Modül Ekle"
                    : (openLeftSubmenu || latchedLeftSubmenu) === "modules"
                    ? `Modül Listesi (${totalItemsBadge})`
                    : "Oda / Duvar Ayarları"}
                </span>
              </span>
              <button
                type="button"
                aria-label="Alt Menüyü Kapat"
                onClick={() => setOpenLeftSubmenu(null)}
                className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {(openLeftSubmenu || latchedLeftSubmenu) === "add" && (
              <div className="space-y-1.5 text-[11.5px]">
                {(
                  [
                    {
                      id: "wardrobe",
                      label: "Gardırop & Giyinme",
                      hint: "Kapaklı, sürgülü & walk-in",
                      accent: "bg-amber-500/15 text-amber-300 border-amber-400/25 group-hover:bg-amber-500/25",
                    },
                    {
                      id: "kitchen",
                      label: "Mutfak Modülleri",
                      hint: "Alt-üst dolap, kule & ankastre",
                      accent: "bg-sky-500/15 text-sky-300 border-sky-400/25 group-hover:bg-sky-500/25",
                    },
                    {
                      id: "bathroom",
                      label: "Banyo & Çamaşır",
                      hint: "Lavabo altı, ayna & çamaşır",
                      accent: "bg-cyan-500/15 text-cyan-300 border-cyan-400/25 group-hover:bg-cyan-500/25",
                    },
                    {
                      id: "living",
                      label: "TV, Salon & Antre",
                      hint: "TV ünitesi, kitaplık & vestiyer",
                      accent: "bg-violet-500/15 text-violet-300 border-violet-400/25 group-hover:bg-violet-500/25",
                    },
                    {
                      id: "contract",
                      label: "Ofis, Otel & Ticari",
                      hint: "Resepsiyon, otel & ofis dolabı",
                      accent: "bg-emerald-500/15 text-emerald-300 border-emerald-400/25 group-hover:bg-emerald-500/25",
                    },
                    {
                      id: "objects",
                      label: "3B Eşya & Cihazlar",
                      hint: "Fırın, buzdolabı, sandalye & TV",
                      accent: "bg-orange-500/15 text-orange-300 border-orange-400/25 group-hover:bg-orange-500/25",
                    },
                  ] as const
                ).map((grp) => (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => {
                      setActiveGroup(grp.id);
                      setOpenLeftSubmenu(null);
                      onChangeDrawer("catalog");
                    }}
                    className="group w-full px-2 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.11] border border-white/[0.05] hover:border-white/[0.14] text-left text-slate-100 flex items-center justify-between gap-2.5 cursor-pointer transition"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 transition ${grp.accent}`}
                      >
                        <AddCategoryThumb id={grp.id} />
                      </span>
                      <div className="min-w-0 leading-tight">
                        <div className="text-[11.5px] font-semibold text-slate-100 truncate">
                          {grp.label}
                        </div>
                        <div className="text-[10px] text-slate-400 group-hover:text-slate-300 truncate mt-0.5">
                          {grp.hint}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-300 group-hover:translate-x-0.5 transition shrink-0" />
                  </button>
                ))}
                <div className="pt-2 mt-1 border-t border-white/10 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenLeftSubmenu(null);
                      onOpenWizardModal();
                    }}
                    className="py-2 px-2.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/25 text-sky-200 font-semibold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Sihirbaz</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenLeftSubmenu(null);
                      onOpenKitchenIslandModal();
                    }}
                    className="py-2 px-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.15] border border-white/[0.10] text-slate-200 font-semibold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition"
                  >
                    <IslandMiniIcon />
                    <span>Ada / Masa</span>
                  </button>
                </div>
              </div>
            )}

            {(openLeftSubmenu || latchedLeftSubmenu) === "room" && (
              <div className="space-y-2.5 text-[11px]">
                <div className="grid grid-cols-2 gap-2">
                  {effectiveWalls.map((w, idx) => {
                    const isMain = idx === 0;
                    const wallLbl = w.name || `Duvar ${idx + 1}`;
                    return (
                      <label key={w.id} className="space-y-1">
                        <span className="text-[10px] text-slate-400 block truncate" title={`${wallLbl} Uzunluğu (mm)`}>
                          {wallLbl} (mm)
                        </span>
                        <NumericInput
                          type="number" inputMode="decimal"
                          min={600}
                          max={12000}
                          step={100}
                          value={w.length}
                          onChange={(e) => {
                            const nextLen = Math.max(600, Math.min(12000, Number(e.target.value) || w.length));
                            if (isMain) {
                              onSetRoomDimensions(nextLen, ceilingHeightMm);
                            } else {
                              const st = useConfiguratorStore.getState();
                              if (!st.project.space.walls.some((sw) => sw.id === w.id)) {
                                st.applyBatchProjectUpdate((draft) => {
                                  draft.space.walls = effectiveWalls.map((ew) => ({
                                    ...ew,
                                    position: { ...ew.position },
                                  }));
                                }, "Oda duvarları hazırlandı");
                              }
                              useConfiguratorStore.getState().updateWallSegment(w.id, { length: nextLen });
                            }
                          }}
                          className="w-full h-7 px-2 rounded-lg bg-black/40 border border-white/15 font-mono text-[11px] text-white"
                        />
                      </label>
                    );
                  })}
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400 block">Tavan (mm)</span>
                    <NumericInput
                      type="number" inputMode="decimal"
                      min={2000}
                      max={4500}
                      step={50}
                      value={ceilingHeightMm}
                      onChange={(e) =>
                        onSetRoomDimensions(
                          wallWidthMm,
                          Math.max(2000, Number(e.target.value) || ceilingHeightMm)
                        )
                      }
                      className="w-full h-7 px-2 rounded-lg bg-black/40 border border-white/15 font-mono text-[11px] text-white"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: "linear", label: "Düz" },
                      { id: "l", label: "L Tipi" },
                      { id: "u", label: "U Tipi" },
                    ] as const
                  ).map((kp) => {
                    const isActiveWallShape =
                      (kp.id === "linear" && effectiveWalls.length === 1) ||
                      (kp.id === "l" && effectiveWalls.length === 2) ||
                      (kp.id === "u" && effectiveWalls.length >= 3);
                    return (
                      <button
                        key={kp.id}
                        type="button"
                        onClick={() => {
                          const st = useConfiguratorStore.getState();
                          const mainW = effectiveWalls[0]?.length || wallWidthMm || 3600;
                          const ceilH = ceilingHeightMm || st.project.space?.ceilingHeight || 2600;
                          const thick = effectiveWalls[0]?.thickness || 150;
                          const existingLeft = effectiveWalls.find(
                            (w) => Math.abs((((w.rotationY || 0) % 180) + 180) % 180 - 90) <= 15 && w.position.x <= 80
                          );
                          const existingRight = effectiveWalls.find(
                            (w) =>
                              Math.abs((((w.rotationY || 0) % 180) + 180) % 180 - 90) <= 15 &&
                              w.position.x > 80
                          );
                          const mainWall = {
                            id: effectiveWalls[0]?.id || "wall_main",
                            name: effectiveWalls[0]?.name || "Ana Duvar",
                            length: mainW,
                            height: ceilH,
                            thickness: thick,
                            position: { x: 0, y: 0, z: 0 },
                            rotationY: 0,
                            elements: effectiveWalls[0]?.elements || [],
                          };
                          const leftWall = {
                            id: existingLeft?.id || "wall_left",
                            name: existingLeft?.name || "Sol Yan Duvar",
                            length: existingLeft?.length || 2400,
                            height: ceilH,
                            thickness: thick,
                            position: { x: 0, y: 0, z: 0 },
                            rotationY: 90,
                            elements: existingLeft?.elements || [],
                          };
                          const rightWall = {
                            id: existingRight?.id || "wall_right",
                            name: existingRight?.name || "Sağ Yan Duvar",
                            length: existingRight?.length || 2400,
                            height: ceilH,
                            thickness: thick,
                            position: { x: mainW, y: 0, z: 0 },
                            rotationY: 90,
                            elements: existingRight?.elements || [],
                          };
                          const nextWalls =
                            kp.id === "linear"
                              ? [mainWall]
                              : kp.id === "l"
                              ? [mainWall, leftWall]
                              : [mainWall, leftWall, rightWall];
                          st.applyBatchProjectUpdate((draft) => {
                            draft.space.walls = nextWalls;
                          }, `Duvar tipi: ${kp.label}`);
                          if (!nextWalls.some((w) => w.id === activeWallId)) {
                            setActiveWallId(mainWall.id);
                          }
                        }}
                        className={`py-1.5 rounded-lg text-[10.5px] font-semibold cursor-pointer transition border ${
                          isActiveWallShape
                            ? "bg-sky-500/25 border-sky-400/70 text-sky-200"
                            : "bg-white/[0.08] hover:bg-white/[0.16] border-transparent text-slate-200"
                        }`}
                      >
                        <span className="flex items-center justify-center gap-1">
                          <WallShapeMiniIcon shape={kp.id} />
                          <span>{kp.label}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOpenLeftSubmenu(null);
                    onChangeDrawer("space");
                  }}
                  className="w-full py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 font-semibold text-[11px] cursor-pointer"
                >
                  Tüm Engel &amp; Duvar Ayarları →
                </button>
              </div>
            )}

            {(openLeftSubmenu || latchedLeftSubmenu) === "modules" && (
              <div className="space-y-2">
                <div className="space-y-1 max-h-[220px] overflow-y-auto pr-0.5">
                  {mainModules.map(({ mod, idx }) => {
                    const isSel = idx === activeModuleIndex;
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        onClick={() => onSelectModuleIndex(idx)}
                        className={`w-full px-2.5 py-1.5 rounded-xl text-left border flex items-center justify-between gap-2 transition cursor-pointer ${
                          isSel
                            ? "bg-[#0284C7]/25 border-sky-400/50 text-white"
                            : "bg-white/[0.04] hover:bg-white/[0.10] border-transparent text-slate-300"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold truncate">{mod.name}</div>
                          <div className="text-[9.5px] font-mono text-slate-400">
                            {mod.dimensions.width}×{mod.dimensions.height}×{mod.dimensions.depth}
                          </div>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      </button>
                    );
                  })}
                </div>
                <div className="pt-1.5 border-t border-white/10 grid grid-cols-2 gap-1 text-[10.5px]">
                  <button
                    type="button"
                    onClick={onDuplicateActiveModule}
                    className="py-1.5 px-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] text-slate-200 font-semibold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3 text-sky-300" />
                    <span>Çoğalt</span>
                  </button>
                  <button
                    type="button"
                    onClick={onAddStackedTopModule}
                    className="py-1.5 px-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] text-slate-200 font-semibold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ArrowUpFromLine className="w-3 h-3 text-sky-300" />
                    <span>Üst Modül</span>
                  </button>
                  <button
                    type="button"
                    onClick={onFillRemainingWallGap}
                    className="py-1.5 px-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] text-slate-200 font-semibold text-center cursor-pointer"
                  >
                    Boşluk Doldur
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenLeftSubmenu(null);
                      onChangeDrawer("modules");
                    }}
                    className="py-1.5 px-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 font-semibold text-center cursor-pointer"
                  >
                    Tüm Liste →
                  </button>
                </div>
              </div>
            )}
          </div>
        </AnimatedPopoverPresence>
    </>
  );
};
