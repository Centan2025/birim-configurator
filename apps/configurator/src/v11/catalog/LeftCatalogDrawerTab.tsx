"use client";
import React from "react";
import { Plus, ArrowLeft, ArrowRight, ArrowUp, Shuffle, UtensilsCrossed, Box } from "lucide-react";
import { V3StudioModuleThumbnail, type CatalogPreviewStyle } from "../../v3/components/V3StudioModuleThumbnail";
import { SceneObjectThumbnail } from "../../v3/components/SceneObjectThumbnail";
import type { V4ModuleTemplateDefinition, SceneObjectCatalogItem } from "@birim/catalog";
import { V11_CATALOG_GROUPS, resolveCatalogStandardBadge, resolveTemplateMicroSubCategory, getCatalogDatumGuideLabel, type V11CatalogGroup, type V11LeftDrawerTab } from "../v11Constants";
import { startModuleSilhouetteDrag, setActiveDraggedTemplateId } from "../../v3/engine/kitchenSpatialEngine";
import { startSceneObjectSilhouetteDrag, setActiveDraggedSceneCatalogId } from "../../v3/engine/multiWallSnapAndBvhEngine";
import { renderPrimaryGroupVisualSvg, renderKitchenSubFilterSvg, renderWardrobeSubFilterSvg, type KitchenSubFilterId, type WardrobeSubFilterId, type BathroomSubFilterId, type LivingSubFilterId, type ContractSubFilterId } from "./catalogFilterSvgs";

export interface LeftCatalogDrawerTabProps {
  activeGroup: V11CatalogGroup["id"];
  bathroomSubFilter: BathroomSubFilterId;
  classifyBathroomSub: (tpl: V4ModuleTemplateDefinition) => Exclude<BathroomSubFilterId, "all">;
  classifyContractSub: (tpl: V4ModuleTemplateDefinition) => Exclude<ContractSubFilterId, "all">;
  classifyKitchenSub: (tpl: V4ModuleTemplateDefinition) => KitchenSubFilterId;
  classifyLivingSub: (tpl: V4ModuleTemplateDefinition) => Exclude<LivingSubFilterId, "all">;
  classifyWardrobeSub: (tpl: V4ModuleTemplateDefinition) => WardrobeSubFilterId;
  contractSubFilter: ContractSubFilterId;
  livingSubFilter: LivingSubFilterId;
  displayUnit: "cm" | "mm";
  filteredSceneObjects: SceneObjectCatalogItem[];
  filteredTemplates: V4ModuleTemplateDefinition[];
  fmtLen: (mm: number, withUnit?: boolean) => string;
  groupBaseTemplates: V4ModuleTemplateDefinition[];
  kitchenSubFilter: KitchenSubFilterId;
  objectFilter: "all" | "appliance" | "furniture" | "plants" | "decor";
  onAddCompositeAssembly: (presetId: string) => void;
  onAddSceneObject: (catalogId: string) => void;
  onAppendTemplateAdjacent: (templateId: string, side?: "left" | "right" | "above") => void;
  onApplyTemplateToActive: (templateId: string) => void;
  onChangeDrawer: (tab: V11LeftDrawerTab) => void;
  onLoadKitchenPreset: (kind: "linear" | "l" | "u") => void;
  onOpenCapsuleAndGlbHub: (tab: "modules" | "capsule_curved" | "custom_glb" | "automation") => void;
  onOpenKitchenIslandModal: () => void;
  renderedDrawer: V11LeftDrawerTab;
  searchQuery: string;
  setActiveGroup: React.Dispatch<React.SetStateAction<V11CatalogGroup["id"]>>;
  setIsDraggingCatalogItem: React.Dispatch<React.SetStateAction<boolean>>;
  setKitchenSubFilter: React.Dispatch<React.SetStateAction<KitchenSubFilterId>>;
  setObjectFilter: React.Dispatch<React.SetStateAction<"all" | "appliance" | "furniture" | "plants" | "decor">>;
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  setBathroomSubFilter: React.Dispatch<React.SetStateAction<BathroomSubFilterId>>;
  setContractSubFilter: React.Dispatch<React.SetStateAction<ContractSubFilterId>>;
  setLivingSubFilter: React.Dispatch<React.SetStateAction<LivingSubFilterId>>;
  setWardrobeSubFilter: React.Dispatch<React.SetStateAction<WardrobeSubFilterId>>;
  wardrobeSubFilter: WardrobeSubFilterId;
}

export const LeftCatalogDrawerTab: React.FC<LeftCatalogDrawerTabProps> = React.memo((props) => {
  const [previewStyle, setPreviewStyle] = React.useState<CatalogPreviewStyle>("studio_3d");
  const [microSubCat, setMicroSubCat] = React.useState<string>("all");
    const closeIfMobile = () => {
      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        onChangeDrawer(null);
      }
    };
  const {
    activeGroup,
    bathroomSubFilter,
    classifyBathroomSub,
    classifyContractSub,
    classifyKitchenSub,
    classifyLivingSub,
    classifyWardrobeSub,
    contractSubFilter,
    livingSubFilter,
    displayUnit,
    filteredSceneObjects,
    filteredTemplates,
    fmtLen,
    groupBaseTemplates,
    kitchenSubFilter,
    objectFilter,
    onAddCompositeAssembly,
    onAddSceneObject,
    onAppendTemplateAdjacent,
    onApplyTemplateToActive,
    onChangeDrawer,
    onLoadKitchenPreset,
    onOpenCapsuleAndGlbHub,
    onOpenKitchenIslandModal,
    renderedDrawer,
    searchQuery,
    setActiveGroup,
    setIsDraggingCatalogItem,
    setKitchenSubFilter,
    setObjectFilter,
    setSearchQuery,
    setBathroomSubFilter,
    setContractSubFilter,
    setLivingSubFilter,
    setWardrobeSubFilter,
    wardrobeSubFilter,
  } = props;
  React.useEffect(() => { setMicroSubCat("all"); }, [activeGroup, kitchenSubFilter, wardrobeSubFilter, bathroomSubFilter, livingSubFilter, contractSubFilter, searchQuery]);

  return (
    <>
            {/* SEKME 1: ÜRÜN & EŞYA KATALOĞU */}
            {renderedDrawer === "catalog" && (
              <>
                <div className="px-3 pt-2 pb-1.5 space-y-1.5 lg:px-4 lg:pt-3 lg:pb-2 lg:space-y-2.5 shrink-0">
                  {/* 6 Dünya Standartlarında Ana Kategori Kartı (Gardırop · Mutfak · Banyo · Yaşam · Ticari · Eşya) */}
                  <div className="relative grid grid-cols-6 gap-1 p-1 rounded-2xl bg-[#111622]/90 border border-white/[0.10] shadow-inner">
                    {!searchQuery && (
                      <span
                        aria-hidden="true"
                        style={{
                          width: "calc((100% - 8px - 20px) / 6)",
                          transform: `translate3d(calc(${Math.max(
                            0,
                            V11_CATALOG_GROUPS.findIndex((g) => g.id === activeGroup)
                          )} * (100% + 4px)), 0, 0)`,
                        }}
                        className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-xl bg-gradient-to-br from-[#2B231A] via-[#221C16] to-[#171411] border border-[#D4A76A]/65 shadow-[0_6px_18px_rgba(212,167,106,0.20),inset_0_1px_0_rgba(245,213,165,0.20)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      />
                    )}
                    {V11_CATALOG_GROUPS.map((grp) => {
                      const active = !searchQuery && activeGroup === grp.id;
                      return (
                        <button
                          key={grp.id}
                          type="button"
                          onClick={() => {
                            setSearchQuery("");
                            setActiveGroup(grp.id);
                          }}
                          className={`relative z-10 py-1.5 lg:py-2 px-1 rounded-xl flex flex-row lg:flex-col items-center justify-center gap-1 transition-all duration-250 cursor-pointer ${
                            active
                              ? "text-[#F5DFC0]"
                              : "bg-white/[0.03] hover:bg-white/[0.08] text-slate-300 hover:text-white border border-transparent hover:border-white/[0.08]"
                          }`}
                        >
                          <span className="max-lg:hidden">{renderPrimaryGroupVisualSvg(grp.id, active)}</span>
                          <span className="text-[10px] font-bold leading-tight text-center">
                            {grp.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Görsel Alt Dolap / Üst Dolap / Boy / Köşe Filtre Düğmeleri (Kayarak Giden Gölgeli Seçici) */}
                  {!searchQuery && activeGroup === "kitchen" && (() => {
                    const kTabs = [
                      { id: "all", label: "Tümü" },
                      { id: "base", label: "Alt Dolap" },
                      { id: "wall", label: "Üst Dolap" },
                      { id: "tall", label: "Boy Kule" },
                      { id: "corner", label: "Köşe" },
                    ] as const;
                    const kIdx = Math.max(0, kTabs.findIndex((x) => x.id === kitchenSubFilter));
                    return (
                      <div className="relative grid grid-cols-5 gap-1 p-1 rounded-2xl bg-[#111622]/85 border border-white/[0.09]">
                        <span
                          aria-hidden="true"
                          style={{
                            width: "calc((100% - 8px - 16px) / 5)",
                            transform: `translate3d(calc(${kIdx} * (100% + 4px)), 0, 0)`,
                          }}
                          className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-xl bg-gradient-to-br from-[#2B231A] via-[#221C16] to-[#171411] border border-[#D4A76A]/60 shadow-[0_4px_14px_rgba(212,167,106,0.18),inset_0_1px_0_rgba(245,213,165,0.18)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        />
                        {kTabs.map((sf) => {
                          const active = kitchenSubFilter === sf.id;
                          const cnt =
                            sf.id === "all"
                              ? groupBaseTemplates.length
                              : groupBaseTemplates.filter((t) => classifyKitchenSub(t) === sf.id).length;
                          return (
                            <button
                              key={sf.id}
                              type="button"
                              data-testid={`v11-kitchen-subfilter-${sf.id}`}
                              onClick={() => setKitchenSubFilter(sf.id)}
                              className={`relative z-10 min-w-0 py-1 lg:py-1.5 px-0.5 sm:px-1 rounded-xl flex flex-row lg:flex-col items-center justify-center gap-0.5 sm:gap-1 lg:gap-0.5 transition-all duration-250 cursor-pointer ${
                                active
                                  ? "text-[#F5DFC0]"
                                  : "bg-white/[0.03] hover:bg-white/[0.08] text-slate-300 hover:text-white"
                              }`}
                            >
                              <span className="max-lg:hidden">{renderKitchenSubFilterSvg(sf.id, active)}</span>
                              <span className="text-[9px] sm:text-[9.5px] font-bold leading-none mt-0.5 whitespace-nowrap truncate">{sf.label}</span>
                              <span
                                className={`text-[8.5px] font-mono ${
                                  active ? "text-[#D4A76A]" : "text-slate-400"
                                }`}
                              >
                                {cnt}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {!searchQuery && activeGroup === "wardrobe" && (() => {
                    const wTabs = [
                      { id: "all", label: "Tümü" },
                      { id: "hinged", label: "Menteşeli" },
                      { id: "sliding", label: "Sürgülü" },
                      { id: "walkin", label: "Giyinme" },
                      { id: "corner_open", label: "Köşe" },
                    ] as const;
                    const wIdx = Math.max(0, wTabs.findIndex((x) => x.id === wardrobeSubFilter));
                    return (
                      <div className="relative grid grid-cols-5 gap-1 p-1 rounded-2xl bg-[#111622]/85 border border-white/[0.09]">
                        <span
                          aria-hidden="true"
                          style={{
                            width: "calc((100% - 8px - 16px) / 5)",
                            transform: `translate3d(calc(${wIdx} * (100% + 4px)), 0, 0)`,
                          }}
                          className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-xl bg-gradient-to-br from-[#2B231A] via-[#221C16] to-[#171411] border border-[#D4A76A]/60 shadow-[0_4px_14px_rgba(212,167,106,0.18),inset_0_1px_0_rgba(245,213,165,0.18)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        />
                        {wTabs.map((wf) => {
                          const active = wardrobeSubFilter === wf.id;
                          const cnt =
                            wf.id === "all"
                              ? groupBaseTemplates.length
                              : groupBaseTemplates.filter((t) => classifyWardrobeSub(t) === wf.id).length;
                          return (
                            <button
                              key={wf.id}
                              type="button"
                              data-testid={`v11-wardrobe-subfilter-${wf.id}`}
                              onClick={() => setWardrobeSubFilter(wf.id)}
                              className={`relative z-10 py-1 lg:py-1.5 px-1 rounded-xl flex flex-row lg:flex-col items-center justify-center gap-1 lg:gap-0.5 transition-all duration-250 cursor-pointer ${
                                active
                                  ? "text-[#F5DFC0]"
                                  : "bg-white/[0.03] hover:bg-white/[0.08] text-slate-300 hover:text-white"
                              }`}
                            >
                              <span className="max-lg:hidden">{renderWardrobeSubFilterSvg(wf.id, active)}</span>
                              <span className="text-[9.5px] font-bold leading-none mt-0.5">{wf.label}</span>
                              <span
                                className={`text-[8.5px] font-mono ${
                                  active ? "text-[#D4A76A]" : "text-slate-400"
                                }`}
                              >
                                {cnt}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {!searchQuery && activeGroup === "bathroom" && (() => {
                    const bTabs = [
                      { id: "all", label: "Tümü" },
                      { id: "vanity", label: "Lavabo Altı" },
                      { id: "tall_mirror", label: "Boy & Ayna" },
                      { id: "laundry", label: "Çamaşır" },
                      { id: "accessible", label: "Engelsiz" },
                    ] as const;
                    return (
                      <div className="grid grid-cols-5 gap-1 p-1 rounded-2xl bg-[#111622]/85 border border-white/[0.09]">
                        {bTabs.map((bf) => {
                          const active = bathroomSubFilter === bf.id;
                          const cnt =
                            bf.id === "all"
                              ? groupBaseTemplates.length
                              : groupBaseTemplates.filter((t) => classifyBathroomSub(t) === bf.id).length;
                          return (
                            <button
                              key={bf.id}
                              type="button"
                              data-testid={`v11-bathroom-subfilter-${bf.id}`}
                              onClick={() => setBathroomSubFilter(bf.id)}
                              className={`py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                                active
                                  ? "bg-gradient-to-br from-[#2B231A] via-[#221C16] to-[#171411] border border-[#D4A76A]/60 text-[#F5DFC0]"
                                  : "bg-white/[0.03] hover:bg-white/[0.08] text-slate-300 hover:text-white border border-transparent"
                              }`}
                            >
                              <span className="text-[9px] font-bold leading-none whitespace-nowrap truncate">{bf.label}</span>
                              <span className={`text-[8.5px] font-mono ${active ? "text-[#D4A76A]" : "text-slate-400"}`}>{cnt}</span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {!searchQuery && activeGroup === "living" && (() => {
                    const lvTabs = [
                      { id: "all", label: "Tümü" },
                      { id: "tv_media", label: "TV & Medya" },
                      { id: "library_bar", label: "Kitaplık & Bar" },
                      { id: "entryway", label: "Antre & Vestiyer" },
                    ] as const;
                    return (
                      <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-[#111622]/85 border border-white/[0.09]">
                        {lvTabs.map((lf) => {
                          const active = livingSubFilter === lf.id;
                          const cnt =
                            lf.id === "all"
                              ? groupBaseTemplates.length
                              : groupBaseTemplates.filter((t) => classifyLivingSub(t) === lf.id).length;
                          return (
                            <button
                              key={lf.id}
                              type="button"
                              data-testid={`v11-living-subfilter-${lf.id}`}
                              onClick={() => setLivingSubFilter(lf.id)}
                              className={`py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                                active
                                  ? "bg-gradient-to-br from-[#2B231A] via-[#221C16] to-[#171411] border border-[#D4A76A]/60 text-[#F5DFC0]"
                                  : "bg-white/[0.03] hover:bg-white/[0.08] text-slate-300 hover:text-white border border-transparent"
                              }`}
                            >
                              <span className="text-[9px] font-bold leading-none whitespace-nowrap truncate">{lf.label}</span>
                              <span className={`text-[8.5px] font-mono ${active ? "text-[#D4A76A]" : "text-slate-400"}`}>{cnt}</span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {!searchQuery && activeGroup === "contract" && (() => {
                    const ctTabs = [
                      { id: "all", label: "Tümü" },
                      { id: "hotel", label: "5★ Otel FF&E" },
                      { id: "office", label: "Kurumsal Ofis" },
                      { id: "retail_clinic", label: "Mağaza & Klinik" },
                    ] as const;
                    return (
                      <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-[#111622]/85 border border-white/[0.09]">
                        {ctTabs.map((cf) => {
                          const active = contractSubFilter === cf.id;
                          const cnt =
                            cf.id === "all"
                              ? groupBaseTemplates.length
                              : groupBaseTemplates.filter((t) => classifyContractSub(t) === cf.id).length;
                          return (
                            <button
                              key={cf.id}
                              type="button"
                              data-testid={`v11-contract-subfilter-${cf.id}`}
                              onClick={() => setContractSubFilter(cf.id)}
                              className={`py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                                active
                                  ? "bg-gradient-to-br from-[#2B231A] via-[#221C16] to-[#171411] border border-[#D4A76A]/60 text-[#F5DFC0]"
                                  : "bg-white/[0.03] hover:bg-white/[0.08] text-slate-300 hover:text-white border border-transparent"
                              }`}
                            >
                              <span className="text-[9px] font-bold leading-none whitespace-nowrap truncate">{cf.label}</span>
                              <span className={`text-[8.5px] font-mono ${active ? "text-[#D4A76A]" : "text-slate-400"}`}>{cnt}</span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>

                {(activeGroup !== "objects" || Boolean(searchQuery)) && (
                <div className="px-4 pb-1.5">
                  <div
                    data-testid="v11-catalog-preview-style-bar"
                    className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#111622]/90 border border-white/[0.10]"
                  >
                    {([
                      { id: "studio_3d", label: "3B Vitrin", title: "Sıcak İskandinav 3B Stüdyo (üzerine gelince içini gösterir)" },
                      { id: "interior_xray", label: "İç Röntgen", title: "Kapaksız İç Düzen: raf, askı ve çekmece görünümü" },
                      { id: "cad_elevation", label: "2B Teknik", title: "Ölçülü 2B Mimari CAD cephe ve kapak açılım şeması" },
                      { id: "exploded_iso", label: "Patlatılmış", title: "Demonte parça kiti ve montaj vektörleri görünümü" },
                    ] as const).map((opt) => {
                      const active = previewStyle === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          title={opt.title}
                          data-testid={`v11-catalog-style-${opt.id}`}
                          onClick={() => setPreviewStyle(opt.id)}
                          className={`min-w-0 py-1.5 px-1 rounded-lg text-[9.5px] sm:text-[10px] font-semibold border transition cursor-pointer whitespace-nowrap truncate ${
                            active
                              ? "bg-gradient-to-br from-[#2B231A] via-[#221C16] to-[#171411] border-[#D4A76A]/65 text-[#F5DFC0] shadow-[0_4px_12px_rgba(212,167,106,0.18),inset_0_1px_0_rgba(245,213,165,0.18)]"
                              : "border-transparent text-slate-300/90 hover:text-white hover:bg-white/[0.06]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                )}
                <div className="flex-1 overflow-y-auto px-4 pb-4 pt-1 space-y-3">
                  {/* MUTFAK & ADA ÖZEL GÖRSEL HIZLI KARTLARI */}
                  {!searchQuery && activeGroup === "kitchen" && (
                    <div className="p-2.5 rounded-2xl bg-black/25 border border-white/12 space-y-2">
                      <div className="text-[11px] font-bold text-slate-100 flex items-center gap-1.5 px-0.5">
                        <UtensilsCrossed className="w-3.5 h-3.5 text-sky-300" />
                        <span>Mutfak Adası, Masa ve Hazır Setler</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          title="Şelale Tezgâhlı Ada + 0°/30°/45°/90° bağlı yemek/bar masası"
                          onClick={() => {
                            onChangeDrawer(null);
                            onOpenKitchenIslandModal();
                          }}
                          className="p-2.5 rounded-xl bg-gradient-to-br from-[#0284C7] via-[#1D4ED8] to-[#1E3A8A] text-white flex flex-col items-center justify-center gap-1.5 text-center shadow-[0_6px_16px_rgba(29,78,216,0.45)] transition hover:scale-[1.02] cursor-pointer"
                        >
                          <svg viewBox="0 0 88 44" className="w-20 h-10" fill="none">
                            {/* Waterfall island body */}
                            <path d="M8 14 H52 V38 H47 V19 H13 V38 H8 Z" stroke="#FFFFFF" strokeWidth="1.5" fill="rgba(255,255,255,0.22)" strokeLinejoin="round" />
                            <rect x="14" y="20" width="32" height="16" rx="1" stroke="#BAE6FD" strokeWidth="1.1" fill="rgba(186,230,253,0.14)" />
                            <line x1="30" y1="20" x2="30" y2="36" stroke="#BAE6FD" strokeWidth="1" />
                            <line x1="14" y1="28" x2="46" y2="28" stroke="#BAE6FD" strokeWidth="1" />
                            {/* Attached extending dining/bar table */}
                            <rect x="48" y="20" width="32" height="4.5" rx="1.5" stroke="#FDE68A" strokeWidth="1.4" fill="rgba(253,230,138,0.28)" />
                            <line x1="76" y1="24.5" x2="76" y2="38" stroke="#FDE68A" strokeWidth="1.8" strokeLinecap="round" />
                            <line x1="4" y1="39" x2="84" y2="39" stroke="rgba(255,255,255,0.25)" strokeWidth="1" />
                          </svg>
                          <div>
                            <div className="text-[11px] font-bold leading-tight">Şelale Ada &amp; Masa</div>
                            <div className="text-[9.5px] text-sky-200/90 mt-0.5">0°/30°/45°/90° bağlı masa</div>
                          </div>
                        </button>

                        <button
                          type="button"
                          title="180 cm ada + 80 cm indüksiyon ocak + lineer sarkıt + 3 bar taburesi"
                          onClick={() => onAddCompositeAssembly("comp_island_social_set")}
                          className="p-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-slate-100 flex flex-col items-center justify-center gap-1.5 text-center transition hover:scale-[1.02] cursor-pointer"
                        >
                          <svg viewBox="0 0 88 44" className="w-20 h-10" fill="none">
                            {/* Linear ceiling pendant */}
                            <line x1="30" y1="2" x2="30" y2="9" stroke="#94A3B8" strokeWidth="1.1" />
                            <line x1="58" y1="2" x2="58" y2="9" stroke="#94A3B8" strokeWidth="1.1" />
                            <line x1="25" y1="9" x2="63" y2="9" stroke="#FBBF24" strokeWidth="2.2" strokeLinecap="round" />
                            {/* Island + cooktop */}
                            <rect x="14" y="18" width="60" height="19" rx="2" stroke="#E2E8F0" strokeWidth="1.4" fill="rgba(148,163,184,0.16)" />
                            <line x1="36" y1="16.5" x2="52" y2="16.5" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" />
                            {/* 3 Bar stools */}
                            {[24, 44, 64].map((sx) => (
                              <g key={sx}>
                                <rect x={sx - 5} y="27" width="10" height="3.2" rx="1.2" fill="#D6A874" stroke="#FDE68A" strokeWidth="0.9" />
                                <line x1={sx - 3.5} y1="30.2" x2={sx - 4.5} y2="39" stroke="#CBD5E1" strokeWidth="1.2" strokeLinecap="round" />
                                <line x1={sx + 3.5} y1="30.2" x2={sx + 4.5} y2="39" stroke="#CBD5E1" strokeWidth="1.2" strokeLinecap="round" />
                              </g>
                            ))}
                            <line x1="6" y1="39.5" x2="82" y2="39.5" stroke="rgba(255,255,255,0.20)" strokeWidth="1" />
                          </svg>
                          <div>
                            <div className="text-[11px] font-bold leading-tight">Sosyal Ada + 3 Tabure</div>
                            <div className="text-[9.5px] text-slate-300/90 mt-0.5">180 cm + ocak + sarkıt</div>
                          </div>
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          title="Buzdolabı + Fırın/Mikrodalga Kulesi + Boy Kiler Seti"
                          onClick={() => onAddCompositeAssembly("comp_appliance_wall_trio")}
                          className="py-2 px-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-slate-100 flex flex-col items-center justify-center gap-1 transition cursor-pointer"
                        >
                          <svg viewBox="0 0 54 30" className="w-12 h-7" fill="none">
                            {/* Fridge */}
                            <rect x="4" y="3" width="15" height="24" rx="1.5" stroke="#CBD5E1" strokeWidth="1.3" fill="rgba(148,163,184,0.16)" />
                            <line x1="11.5" y1="3" x2="11.5" y2="18" stroke="#94A3B8" strokeWidth="0.9" />
                            <line x1="4" y1="18" x2="19" y2="18" stroke="#94A3B8" strokeWidth="0.9" />
                            {/* Oven + MW tower */}
                            <rect x="21" y="3" width="13" height="24" rx="1.5" stroke="#E2E8F0" strokeWidth="1.3" fill="rgba(148,163,184,0.12)" />
                            <rect x="23" y="9" width="9" height="4.5" rx="0.8" fill="#0F172A" stroke="#38BDF8" strokeWidth="0.9" />
                            <rect x="23" y="15" width="9" height="6" rx="0.8" fill="#0F172A" stroke="#38BDF8" strokeWidth="0.9" />
                            {/* Pantry column */}
                            <rect x="36" y="3" width="14" height="24" rx="1.5" stroke="#CBD5E1" strokeWidth="1.3" fill="rgba(148,163,184,0.14)" />
                            <line x1="39" y1="10" x2="47" y2="10" stroke="#94A3B8" strokeWidth="0.9" />
                            <line x1="39" y1="16" x2="47" y2="16" stroke="#94A3B8" strokeWidth="0.9" />
                            <line x1="39" y1="22" x2="47" y2="22" stroke="#94A3B8" strokeWidth="0.9" />
                          </svg>
                          <span className="text-[10px] font-bold leading-tight">Ankastre Kule</span>
                        </button>

                        <button
                          type="button"
                          title="Hazır L-Tipi Köşe Mutfak Planı"
                          onClick={() => onLoadKitchenPreset("l")}
                          className="py-2 px-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-slate-100 flex flex-col items-center justify-center gap-1 transition cursor-pointer"
                        >
                          <svg viewBox="0 0 54 30" className="w-12 h-7" fill="none">
                            <path d="M11 25 V5 H44" stroke="#E2E8F0" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                            <path d="M14 8 H42 V15 H21 V24 H14 Z" stroke="#38BDF8" strokeWidth="1.3" fill="rgba(56,189,248,0.22)" strokeLinejoin="round" />
                          </svg>
                          <span className="text-[10px] font-bold leading-tight">L-Mutfak</span>
                        </button>

                        <button
                          type="button"
                          title="Hazır U-Tipi Üç Duvar Mutfak Planı"
                          onClick={() => onLoadKitchenPreset("u")}
                          className="py-2 px-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-slate-100 flex flex-col items-center justify-center gap-1 transition cursor-pointer"
                        >
                          <svg viewBox="0 0 54 30" className="w-12 h-7" fill="none">
                            <path d="M9 25 V5 H45 V25" stroke="#E2E8F0" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                            <path d="M12 8 H42 V24 H35 V15 H19 V24 H12 Z" stroke="#38BDF8" strokeWidth="1.3" fill="rgba(56,189,248,0.22)" strokeLinejoin="round" />
                          </svg>
                          <span className="text-[10px] font-bold leading-tight">U-Mutfak</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* V64 İKON AĞIRLIKLI TV, KAPSÜL, MASA & SANDALYE HIZLI KARTLARI */}
                  {!searchQuery && activeGroup === "living" && (
                    <div className="p-2.5 rounded-2xl bg-black/25 border border-white/12 space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          title="Salon TV Bench + 65 inç TV Seti (240 cm gönye konsol + ekran + vitrin)"
                          onClick={() => onAddCompositeAssembly("comp_living_tv_wall_set")}
                          className="py-2.5 px-2 rounded-xl bg-gradient-to-br from-[#0284C7] via-[#1D4ED8] to-[#1E3A8A] text-white flex flex-col items-center justify-center gap-1.5 shadow-[0_6px_16px_rgba(29,78,216,0.45)] transition hover:scale-[1.02] cursor-pointer"
                        >
                          <svg viewBox="0 0 72 42" className="w-16 h-10" fill="none">
                            <rect x="14" y="4" width="32" height="19" rx="2" stroke="#FFFFFF" strokeWidth="1.6" fill="rgba(255,255,255,0.14)" />
                            <rect x="6" y="27" width="48" height="10" rx="2" stroke="#BAE6FD" strokeWidth="1.5" fill="rgba(186,230,253,0.18)" />
                            <line x1="22" y1="27" x2="22" y2="37" stroke="#BAE6FD" strokeWidth="1.1" />
                            <line x1="38" y1="27" x2="38" y2="37" stroke="#BAE6FD" strokeWidth="1.1" />
                            <rect x="57" y="5" width="10" height="32" rx="1.5" stroke="#E0F2FE" strokeWidth="1.3" fill="rgba(255,255,255,0.10)" />
                            <line x1="57" y1="16" x2="67" y2="16" stroke="#E0F2FE" strokeWidth="1" />
                            <line x1="57" y1="26" x2="67" y2="26" stroke="#E0F2FE" strokeWidth="1" />
                          </svg>
                          <span className="text-[11px] font-bold">TV Seti</span>
                        </button>

                        <button
                          type="button"
                          title="Özel Kapsül Masa & Tamburlu Bar Tasarla"
                          onClick={() => {
                            onChangeDrawer(null);
                            onOpenCapsuleAndGlbHub("capsule_curved");
                          }}
                          className="py-2.5 px-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-slate-100 flex flex-col items-center justify-center gap-1.5 transition hover:scale-[1.02] cursor-pointer"
                        >
                          <svg viewBox="0 0 72 42" className="w-16 h-10" fill="none">
                            <rect x="10" y="9" width="52" height="14" rx="7" stroke="#E2E8F0" strokeWidth="1.6" fill="rgba(214,168,116,0.22)" />
                            <rect x="20" y="23" width="8" height="14" rx="3" stroke="#CBD5E1" strokeWidth="1.4" fill="rgba(148,163,184,0.18)" />
                            <rect x="44" y="23" width="8" height="14" rx="3" stroke="#CBD5E1" strokeWidth="1.4" fill="rgba(148,163,184,0.18)" />
                            <line x1="24" y1="25" x2="24" y2="35" stroke="#94A3B8" strokeWidth="1" />
                            <line x1="48" y1="25" x2="48" y2="35" stroke="#94A3B8" strokeWidth="1" />
                          </svg>
                          <span className="text-[11px] font-bold">Kapsül & Bar</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          draggable={true}
                          onDragStart={(e) => { startSceneObjectSilhouetteDrag(e, "obj_birim_dining_table_1800"); requestAnimationFrame(() => setIsDraggingCatalogItem(true)); }}
                          onDragEnd={() => { setActiveDraggedSceneCatalogId(null); setIsDraggingCatalogItem(false); }}
                          title="Masif Meşe Yemek Masası (180×90 cm) — Tıkla veya sahneye sürükle"
                          onClick={() => onAddSceneObject("obj_birim_dining_table_1800")}
                          className="py-2 px-1 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-slate-200 flex flex-col items-center justify-center gap-1 transition cursor-pointer"
                        >
                          <svg viewBox="0 0 44 28" className="w-10 h-6" fill="none">
                            <rect x="5" y="7" width="34" height="4.5" rx="1.5" stroke="#E2E8F0" strokeWidth="1.5" fill="rgba(214,168,116,0.25)" />
                            <line x1="9" y1="11.5" x2="9" y2="24" stroke="#CBD5E1" strokeWidth="1.8" strokeLinecap="round" />
                            <line x1="35" y1="11.5" x2="35" y2="24" stroke="#CBD5E1" strokeWidth="1.8" strokeLinecap="round" />
                          </svg>
                          <span className="text-[10px] font-bold">Masa</span>
                        </button>

                        <button
                          type="button"
                          draggable={true}
                          onDragStart={(e) => { startSceneObjectSilhouetteDrag(e, "obj_birim_dining_chair"); requestAnimationFrame(() => setIsDraggingCatalogItem(true)); }}
                          onDragEnd={() => { setActiveDraggedSceneCatalogId(null); setIsDraggingCatalogItem(false); }}
                          title="Yemek Sandalyesi — Tıkla veya sahneye sürükle"
                          onClick={() => onAddSceneObject("obj_birim_dining_chair")}
                          className="py-2 px-1 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-slate-200 flex flex-col items-center justify-center gap-1 transition cursor-pointer"
                        >
                          <svg viewBox="0 0 44 28" className="w-10 h-6" fill="none">
                            <path d="M15 5 V15 H29" stroke="#E2E8F0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                            <line x1="15" y1="15" x2="15" y2="24" stroke="#CBD5E1" strokeWidth="1.8" strokeLinecap="round" />
                            <line x1="29" y1="15" x2="29" y2="24" stroke="#CBD5E1" strokeWidth="1.8" strokeLinecap="round" />
                          </svg>
                          <span className="text-[10px] font-bold">Sandalye</span>
                        </button>

                        <button
                          type="button"
                          draggable={true}
                          onDragStart={(e) => { startSceneObjectSilhouetteDrag(e, "obj_birim_bar_stool"); requestAnimationFrame(() => setIsDraggingCatalogItem(true)); }}
                          onDragEnd={() => { setActiveDraggedSceneCatalogId(null); setIsDraggingCatalogItem(false); }}
                          title="Bar Taburesi — Tıkla veya sahneye sürükle"
                          onClick={() => onAddSceneObject("obj_birim_bar_stool")}
                          className="py-2 px-1 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-slate-200 flex flex-col items-center justify-center gap-1 transition cursor-pointer"
                        >
                          <svg viewBox="0 0 44 28" className="w-10 h-6" fill="none">
                            <rect x="14" y="6" width="16" height="4" rx="2" stroke="#E2E8F0" strokeWidth="1.6" fill="rgba(214,168,116,0.25)" />
                            <line x1="17" y1="10" x2="15" y2="24" stroke="#CBD5E1" strokeWidth="1.6" strokeLinecap="round" />
                            <line x1="27" y1="10" x2="29" y2="24" stroke="#CBD5E1" strokeWidth="1.6" strokeLinecap="round" />
                            <line x1="16" y1="18" x2="28" y2="18" stroke="#94A3B8" strokeWidth="1.4" />
                          </svg>
                          <span className="text-[10px] font-bold">Tabure</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 3B CİHAZLAR, MASALAR VE SAHNE EŞYALARI SEKMESİ */}
                  {(activeGroup === "objects" || Boolean(searchQuery)) &&
                    filteredSceneObjects.length > 0 && (
                      <div className="space-y-2.5">
                        {!searchQuery && (
                          <div className="grid grid-cols-5 gap-1">
                            {(
                              [
                                { id: "all", label: "Tümü" },
                                { id: "appliance", label: "Cihazlar" },
                                { id: "furniture", label: "Mobilya" },
                                { id: "plants", label: "Bitkiler" },
                                { id: "decor", label: "TV & Işık" },
                              ] as const
                            ).map((flt) => {
                              const active = objectFilter === flt.id;
                              const strk = active ? "#FAF8F4" : "#292524";
                              const fill = active ? "#CFC6B8" : "#E5DDD0";
                              return (
                                <button
                                  key={flt.id}
                                  type="button"
                                  onClick={() => setObjectFilter(flt.id)}
                                  className={`py-1.5 px-1 rounded-xl border flex flex-col items-center gap-1 transition cursor-pointer ${
                                    active
                                      ? "bg-[#292524] text-white border-[#141413]"
                                      : "bg-white/90 hover:bg-white border-[#E5DFD3] text-[#44403C]"
                                  }`}
                                >
                                  <svg viewBox="0 0 28 20" className="w-6 h-4.5" fill="none" aria-hidden="true">
                                    {flt.id === "all" && (
                                      <>
                                        <rect x="4" y="3" width="8" height="14" rx="1" fill={fill} stroke={strk} strokeWidth="1.2" />
                                        <ellipse cx="19" cy="11" rx="5.5" ry="2.2" fill={fill} stroke={strk} strokeWidth="1.2" />
                                        <line x1="16" y1="13" x2="15" y2="17.5" stroke={strk} strokeWidth="1.2" />
                                        <line x1="22" y1="13" x2="23" y2="17.5" stroke={strk} strokeWidth="1.2" />
                                      </>
                                    )}
                                    {flt.id === "appliance" && (
                                      <>
                                        <rect x="7" y="2" width="14" height="16" rx="1.5" fill={fill} stroke={strk} strokeWidth="1.3" />
                                        <rect x="9.5" y="5" width="9" height="6" rx="0.8" fill="#1E293B" />
                                        <circle cx="11.5" cy="14.5" r="1" fill={strk} />
                                        <circle cx="16.5" cy="14.5" r="1" fill={strk} />
                                      </>
                                    )}
                                    {flt.id === "furniture" && (
                                      <>
                                        <ellipse cx="14" cy="9.5" rx="9" ry="3.2" fill={fill} stroke={strk} strokeWidth="1.3" />
                                        <line x1="8" y1="12" x2="7" y2="18" stroke={strk} strokeWidth="1.3" strokeLinecap="round" />
                                        <line x1="20" y1="12" x2="21" y2="18" stroke={strk} strokeWidth="1.3" strokeLinecap="round" />
                                      </>
                                    )}
                                    {flt.id === "plants" && (
                                      <>
                                        <polygon points="10,13 18,13 16.5,18.5 11.5,18.5" fill={fill} stroke={strk} strokeWidth="1.2" />
                                        <path d="M14 13V6M14 9c-3-3-5.5-2-5.5 0.5S12 11 14 10M14 8c3-3 5.5-2 5.5 0.5S16 10 14 9" stroke={strk} strokeWidth="1.25" strokeLinecap="round" />
                                      </>
                                    )}
                                    {flt.id === "decor" && (
                                      <>
                                        <line x1="14" y1="2" x2="14" y2="8" stroke={strk} strokeWidth="1.2" />
                                        <path d="M9 12a5 4 0 0 1 10 0H9z" fill="#FDE68A" stroke={strk} strokeWidth="1.2" />
                                        <circle cx="14" cy="13.5" r="1.4" fill="#F59E0B" />
                                      </>
                                    )}
                                  </svg>
                                  <span className="text-[9.5px] font-bold leading-none">{flt.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {searchQuery && (
                          <div className="text-[11px] font-bold text-[#78716C] pt-1">
                            3B Cihazlar, Masalar ve Mekân Eşyaları
                          </div>
                        )}

                        <div className="grid grid-cols-1 gap-2.5">
                          {filteredSceneObjects.map((obj) => (
                            <div
                              key={obj.catalogId}
                              draggable={true}
                              onDragStart={(e) => {
                                startSceneObjectSilhouetteDrag(e, obj.catalogId);
                                requestAnimationFrame(() => setIsDraggingCatalogItem(true));
                              }}
                              onDragEnd={() => {
                                setActiveDraggedSceneCatalogId(null);
                                setIsDraggingCatalogItem(false);
                              }}
                              title="Sahneye sürükleyip bırakın veya tıklayarak ekleyin"
                              className="group relative rounded-2xl bg-gradient-to-br from-[#1C2331] via-[#151B26] to-[#0F141D] hover:from-[#212A3A] hover:to-[#131924] border border-white/[0.11] hover:border-[#D4A76A]/55 p-3 max-sm:p-2.5 flex items-stretch gap-2 transition-all duration-200 shadow-[0_10px_24px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.08)] hover:shadow-[0_14px_30px_rgba(0,0,0,0.55),0_0_18px_rgba(212,167,106,0.12)] cursor-grab active:cursor-grabbing overflow-hidden min-h-[120px] lg:h-[132px]"
                            >
                              <div
                                className="pointer-events-none absolute -right-8 -top-8 w-36 h-36 rounded-full opacity-35 group-hover:opacity-55 transition"
                                style={{
                                  background:
                                    "radial-gradient(circle, rgba(212,167,106,0.20) 0%, rgba(15,20,29,0) 70%)",
                                }}
                              />

                              <button
                                type="button"
                                draggable={false}
                                onClick={() => { onAddSceneObject(obj.catalogId); closeIfMobile(); }}
                                className="relative z-10 w-[48%] min-w-[116px] shrink-0 self-stretch text-left flex flex-col justify-between gap-1.5 cursor-pointer pr-1"
                              >
                                <div className="space-y-1">
                                  <div className="text-[12px] lg:text-[12.5px] font-bold text-[#F8FAFC] leading-snug line-clamp-2">
                                    {obj.name}
                                  </div>
                                  <div className="text-[10.5px] font-mono text-slate-400">
                                    {fmtLen(obj.defaultDimensions.width, false)}×{fmtLen(obj.defaultDimensions.depth)}
                                  </div>
                                  <div className="w-7 h-[2px] rounded-full bg-gradient-to-r from-[#D4A76A] to-[#D4A76A]/15 mt-1" />
                                </div>
                                <span className="text-[10px] font-medium text-slate-400 group-hover:text-[#E5B87B] transition">
                                  Sürükle veya ekle
                                </span>
                              </button>

                              <button
                                type="button"
                                draggable={false}
                                onClick={() => { onAddSceneObject(obj.catalogId); closeIfMobile(); }}
                                className="relative z-10 flex-1 min-w-0 self-stretch flex items-center justify-center py-1 pr-7 lg:pr-6 cursor-pointer pointer-events-auto overflow-hidden"
                              >
                                <div className="w-full h-[92px] sm:h-[100px] lg:h-[108px] flex items-center justify-center">
                                  <SceneObjectThumbnail item={obj} className="w-full h-full max-w-full max-h-full object-contain" />
                                </div>
                              </button>

                              <button
                                type="button"
                                draggable={false}
                                onClick={() => { onAddSceneObject(obj.catalogId); closeIfMobile(); }}
                                title="Sahneye Ekle"
                                className="absolute bottom-2.5 right-2.5 z-20 w-7 h-7 rounded-lg bg-[#202735]/95 hover:bg-[#D4A76A] border border-[#D4A76A]/45 text-[#E5B87B] hover:text-[#11151C] flex items-center justify-center shadow-[0_6px_14px_rgba(0,0,0,0.45)] transition cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5 stroke-[2.4]" />
                              </button>
                            </div>
                          ))}
                        </div>

                        {!searchQuery && (
                          <button
                            type="button"
                            onClick={() => {
                              onChangeDrawer(null);
                              onOpenCapsuleAndGlbHub("custom_glb");
                            }}
                            className="w-full py-2.5 px-3.5 rounded-2xl bg-[#181F2C] hover:bg-[#212A3A] border border-[#D4A76A]/35 text-[#F5DFC0] text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
                          >
                            <Box className="w-3.5 h-3.5 text-[#E5B87B]" />
                            <span>+ Dışarıdan Özel 3B Model (.GLB) Yükle</span>
                          </button>
                        )}
                      </div>
                    )}

                  {/* PARAMETRİK MODÜL KARTLARI — 3B & 2B Mıknatıslı Sürükle-Bırak Destekli */}
                  {(activeGroup !== "objects" || Boolean(searchQuery)) &&
                    filteredTemplates.length > 0 && (
                      <div className="space-y-2">
                        {(() => {
                          const subCatMap = new Map<string, number>();
                          for (const t of filteredTemplates) {
                            const sc = resolveTemplateMicroSubCategory(t);
                            subCatMap.set(sc, (subCatMap.get(sc) || 0) + 1);
                          }
                          const subCatEntries = Array.from(subCatMap.entries());
                          const visibleList =
                            microSubCat === "all"
                              ? filteredTemplates
                              : filteredTemplates.filter((t) => resolveTemplateMicroSubCategory(t) === microSubCat);
                          let lastRenderedSubCat = "";

                          return (
                            <>
                              <div className="px-2.5 py-1.5 rounded-xl bg-[#111723]/90 border border-[#D4A76A]/25 flex items-center justify-between gap-2 text-[9.5px]">
                                <span className="text-[#F5DFC0]/90 font-medium truncate">
                                  {getCatalogDatumGuideLabel(activeGroup)}
                                </span>
                                <span className="font-mono font-bold text-[#D4A76A] shrink-0">
                                  {visibleList.length} model
                                </span>
                              </div>

                              {subCatEntries.length > 1 && (
                                <div className="flex items-center gap-1 overflow-x-auto pb-1 no-scrollbar">
                                  <button
                                    type="button"
                                    onClick={() => setMicroSubCat("all")}
                                    className={`px-2 py-1 rounded-lg text-[9.5px] font-semibold border whitespace-nowrap transition cursor-pointer ${
                                      microSubCat === "all"
                                        ? "bg-[#D4A76A]/22 border-[#D4A76A]/65 text-[#F5DFC0]"
                                        : "bg-white/[0.04] border-white/[0.10] text-slate-300 hover:text-white"
                                    }`}
                                  >
                                    Tüm Alt Gruplar ({filteredTemplates.length})
                                  </button>
                                  {subCatEntries.map(([scName, scCount]) => (
                                    <button
                                      key={scName}
                                      type="button"
                                      onClick={() => setMicroSubCat(scName)}
                                      className={`px-2 py-1 rounded-lg text-[9.5px] font-semibold border whitespace-nowrap transition cursor-pointer ${
                                        microSubCat === scName
                                          ? "bg-[#D4A76A]/22 border-[#D4A76A]/65 text-[#F5DFC0]"
                                          : "bg-white/[0.04] border-white/[0.10] text-slate-300 hover:text-white"
                                      }`}
                                    >
                                      {scName.split("(")[0].trim()} ({scCount})
                                    </button>
                                  ))}
                                </div>
                              )}

                              <div className="grid grid-cols-1 gap-2.5 content-start">
                                {visibleList.map((tpl) => {
                                  const tplSubCat = resolveTemplateMicroSubCategory(tpl);
                                  const showSubHeader = microSubCat === "all" && subCatEntries.length > 1 && tplSubCat !== lastRenderedSubCat;
                                  if (showSubHeader) lastRenderedSubCat = tplSubCat;
                            const minVal = fmtLen(tpl.dimensionLimits.minW, false);
                            const maxVal = fmtLen(tpl.dimensionLimits.maxW, false);
                            const nameLower = tpl.name.toLowerCase();
                            const isSlidingTpl =
                              nameLower.includes("sürgü") || tpl.templateId.includes("sliding");
                            const isDrawerTpl =
                              nameLower.includes("çekmece") || tpl.templateId.includes("drawer");
                            const isFourDoor = nameLower.includes("dört") || tpl.templateId.includes("4door");
                            const isThreeDoor = nameLower.includes("üç") || tpl.templateId.includes("3door");
                            const isDoubleDoor = nameLower.includes("çift") || nameLower.includes("iki") || tpl.templateId.includes("2door");
                            const isKitchenTpl =
                              tpl.familyId === "fam_kitchen_base" ||
                              tpl.familyId === "fam_kitchen_wall" ||
                              tpl.familyId === "fam_kitchen_tall" ||
                              (tpl.familyId as string) === "fam_kitchen_island" ||
                              tpl.templateId.includes("kitchen");
                            const kSub = isKitchenTpl ? classifyKitchenSub(tpl) : null;
                            const isWallUpper =
                              kSub === "wall" || tpl.familyId === "fam_kitchen_wall";

                            return (
                              <React.Fragment key={tpl.templateId}>
                                {showSubHeader && (
                                  <div className="pt-2 pb-0.5 px-1 flex items-center gap-2">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#E5B87B]">
                                      {tplSubCat}
                                    </span>
                                    <span className="flex-1 h-px bg-gradient-to-r from-[#D4A76A]/35 to-transparent" />
                                  </div>
                                )}
                              <div
                                data-testid={`v11-tpl-${tpl.templateId}`}
                                draggable={true}
                                onDragStart={(e) => {
                                  startModuleSilhouetteDrag(e, tpl.templateId);
                                  requestAnimationFrame(() => setIsDraggingCatalogItem(true));
                                }}
                                onDragEnd={() => {
                                  setActiveDraggedTemplateId(null);
                                  setIsDraggingCatalogItem(false);
                                }}
                                title="3B sahneye sürükleyin veya tıklayarak uygulayın"
                                className="group relative rounded-2xl bg-gradient-to-br from-[#1C2331] via-[#151B26] to-[#0F141D] hover:from-[#212A3A] hover:to-[#131924] border border-white/[0.11] hover:border-[#D4A76A]/55 p-3 max-sm:p-2.5 flex items-stretch gap-2 sm:gap-2.5 transition-all duration-200 shadow-[0_12px_28px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] hover:shadow-[0_16px_34px_rgba(0,0,0,0.58),0_0_20px_rgba(212,167,106,0.12)] cursor-grab active:cursor-grabbing overflow-hidden min-h-[158px] lg:h-[192px]"
                              >
                                {/* Subtle warm ambient glow behind the 3D cutaway */}
                                <div
                                  className="pointer-events-none absolute -right-8 -top-8 w-44 h-44 rounded-full opacity-35 group-hover:opacity-55 transition"
                                  style={{
                                    background:
                                      "radial-gradient(circle, rgba(212,167,106,0.22) 0%, rgba(15,20,29,0) 70%)",
                                  }}
                                />

                                {/* LEFT COLUMN: Bronze Icon Badge + Bold Title + Dimension Range + Bronze Accent Bar + Subtle Actions */}
                                <div className="relative z-10 w-[46%] sm:w-[43%] lg:w-[40%] min-w-[126px] shrink-0 flex flex-col justify-between gap-2 pr-0.5">
                                  <button
                                    type="button"
                                    draggable={false}
                                    onClick={() => { onApplyTemplateToActive(tpl.templateId); closeIfMobile(); }}
                                    className="text-left cursor-pointer space-y-1 lg:space-y-1.5"
                                  >
                                    {/* Minimalist Bronze-Framed Module Glyph */}
                                    <div className="w-6 h-6 lg:w-7 lg:h-7 rounded-lg bg-[#232A38]/90 border border-[#D4A76A]/40 text-[#E5B87B] flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                                      <svg viewBox="0 0 20 20" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
                                        {isSlidingTpl ? (
                                          <>
                                            <rect x="2.5" y="3.5" width="15" height="13" rx="1.2" />
                                            <line x1="10" y1="3.5" x2="10" y2="16.5" />
                                            <path d="M6 10h2.2M11.8 10H14" />
                                          </>
                                        ) : isDrawerTpl ? (
                                          <>
                                            <rect x="3" y="3.5" width="14" height="13" rx="1.2" />
                                            <line x1="3" y1="8" x2="17" y2="8" />
                                            <line x1="3" y1="12.2" x2="17" y2="12.2" />
                                            <line x1="8.5" y1="5.8" x2="11.5" y2="5.8" />
                                            <line x1="8.5" y1="10.1" x2="11.5" y2="10.1" />
                                          </>
                                        ) : isFourDoor ? (
                                          <>
                                            <rect x="2" y="3.5" width="16" height="13" rx="1.2" />
                                            <line x1="6" y1="3.5" x2="6" y2="16.5" />
                                            <line x1="10" y1="3.5" x2="10" y2="16.5" />
                                            <line x1="14" y1="3.5" x2="14" y2="16.5" />
                                          </>
                                        ) : isThreeDoor ? (
                                          <>
                                            <rect x="2.5" y="3.5" width="15" height="13" rx="1.2" />
                                            <line x1="7.5" y1="3.5" x2="7.5" y2="16.5" />
                                            <line x1="12.5" y1="3.5" x2="12.5" y2="16.5" />
                                          </>
                                        ) : isDoubleDoor ? (
                                          <>
                                            <rect x="3" y="3.5" width="14" height="13" rx="1.2" />
                                            <line x1="10" y1="3.5" x2="10" y2="16.5" />
                                          </>
                                        ) : (
                                          <>
                                            <rect x="4" y="3" width="12" height="14" rx="1.2" />
                                            <circle cx="13.2" cy="10" r="0.8" fill="currentColor" stroke="none" />
                                          </>
                                        )}
                                      </svg>
                                    </div>

                                    <div className="text-[12.5px] lg:text-[13px] font-bold text-[#F8FAFC] leading-snug tracking-[-0.01em] line-clamp-2 pt-0.5">
                                      {tpl.name}
                                    </div>
                                    <div className="text-[10.5px] lg:text-[11px] font-mono text-slate-400">
                                      {minVal === maxVal
                                        ? `${minVal} ${displayUnit}`
                                        : `${minVal}–${maxVal} ${displayUnit}`}
                                    </div>
                                    <div className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[#D4A76A]/14 border border-[#D4A76A]/35 text-[8.5px] font-mono font-semibold text-[#F5DFC0] tracking-tight max-w-full truncate">
                                      {resolveCatalogStandardBadge(tpl)}
                                    </div>
                                    {/* Signature Warm Bronze Accent Line */}
                                    <div className="w-8 h-[2px] rounded-full bg-gradient-to-r from-[#D4A76A] to-[#D4A76A]/15 mt-1" />
                                  </button>

                                  {/* Compact Quick-Action Strip (Left Insert + Swap) */}
                                  <div className="pt-0.5 flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      draggable={false}
                                      data-testid={`v40-add-left-${tpl.templateId}`}
                                      onClick={() => { onAppendTemplateAdjacent(tpl.templateId, "left"); closeIfMobile(); }}
                                      title="Seçili modülün SOL tarafına ekle"
                                      className="h-7 px-2 max-sm:px-1.5 rounded-lg bg-[#1F2634]/90 hover:bg-[#2A3346] border border-white/[0.12] hover:border-white/[0.25] text-slate-200 hover:text-white text-[10px] font-semibold inline-flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap shrink-0"
                                    >
                                      <Plus className="w-3 h-3 stroke-[2.2] text-slate-300" />
                                      <span>Sol</span>
                                    </button>
                                    <button
                                      type="button"
                                      draggable={false}
                                      onClick={() => { onApplyTemplateToActive(tpl.templateId); closeIfMobile(); }}
                                      title="Seçili mevcut modülü bu modelle değiştir"
                                      className="h-7 px-2 max-sm:px-1.5 rounded-lg bg-[#202735]/90 hover:bg-[#D4A76A]/20 border border-[#D4A76A]/40 text-[#E5B87B] text-[10px] font-semibold inline-flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap shrink-0"
                                    >
                                      <Shuffle className="w-3 h-3 stroke-[2.2]" />
                                      <span>Değiştir</span>
                                    </button>
                                  </div>
                                </div>

                                {/* RIGHT COLUMN: Floating Architectural 3D Cutaway / X-Ray / Exploded / 2D Blueprint */}
                                <button
                                  type="button"
                                  draggable={false}
                                  onClick={() => { onApplyTemplateToActive(tpl.templateId); closeIfMobile(); }}
                                  className="relative z-10 flex-1 min-w-0 self-stretch flex items-center justify-center py-1 pl-0.5 pr-7 lg:pr-5 cursor-pointer overflow-hidden"
                                >
                                  <V3StudioModuleThumbnail
                                    template={tpl}
                                    isWallUpper={isWallUpper}
                                    previewStyle={previewStyle}
                                    className="h-[124px] sm:h-[136px] lg:h-[168px]"
                                  />
                                </button>

                                {/* Signature Bottom-Right Bronze '+' Add Button */}
                                <button
                                  type="button"
                                  draggable={false}
                                  data-testid={`v40-add-right-${tpl.templateId}`}
                                  onClick={() => { onAppendTemplateAdjacent(tpl.templateId, "right"); closeIfMobile(); }}
                                  title="Seçili modülün SAĞ tarafına ekle"
                                  className="absolute bottom-2.5 right-2.5 z-20 w-7 h-7 rounded-lg bg-[#202735]/95 hover:bg-[#D4A76A] border border-[#D4A76A]/45 text-[#E5B87B] hover:text-[#11151C] flex items-center justify-center shadow-[0_6px_14px_rgba(0,0,0,0.45)] transition cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5 stroke-[2.4]" />
                                </button>
                              </div>
                              </React.Fragment>
                            );
                          })}
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    )}
                </div>
              </>
            )}
    </>
  );
});
LeftCatalogDrawerTab.displayName = "LeftCatalogDrawerTab";

