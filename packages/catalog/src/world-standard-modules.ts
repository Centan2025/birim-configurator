import {
  alignModuleShelvesToSystem32,
  type DoorSystemId,
  type ModuleCategory,
  type ModuleFamilyId,
  type ModuleInstance,
} from "@birim/core";
import type { V4ModuleTemplateDefinition } from "./v4-module-taxonomy";

export type WorldCatalogDomainId =
  | "wardrobe"
  | "kitchen"
  | "bathroom"
  | "living"
  | "contract";

export interface WorldStandardTemplateSeed {
  templateId: string;
  domain: WorldCatalogDomainId;
  subGroup: string;
  worldStandardCode: string;
  familyId: ModuleFamilyId;
  category: ModuleCategory;
  name: string;
  description: string;
  w: number;
  h: number;
  d: number;
  minW: number;
  maxW: number;
  minH?: number;
  maxH?: number;
  minD?: number;
  maxD?: number;
  plinth?: number;
  baysCount?: number;
  doorSystemId: DoorSystemId;
  shelvesPerBay?: number;
  drawersHeights?: number[];
  drawerBayIndices?: number[];
  isInternalDrawers?: boolean;
  hasSiphonCutout?: boolean;
  hangingRailsPerBay?: number;
  specialFitting?: ModuleInstance["bays"][0]["specialFittings"][0]["type"];
  isOpenFront?: boolean;
  isCorner?: boolean;
  wallMountedElevationY?: number;
  bodyMaterialId?: string;
  doorMaterialId?: string;
  countertopMaterialId?: string;
  joineryTopology?: ModuleInstance["carcass"]["carcassJoineryTopology"];
  hasWaterfall?: boolean;
  ledEnabled?: boolean;
}

export const WORLD_STANDARD_TEMPLATE_METADATA = new Map<
  string,
  { domain: WorldCatalogDomainId; subGroup: string; worldStandardCode: string }
>();

function buildWorldStandardTemplate(seed: WorldStandardTemplateSeed): V4ModuleTemplateDefinition {
  WORLD_STANDARD_TEMPLATE_METADATA.set(seed.templateId, {
    domain: seed.domain,
    subGroup: seed.subGroup,
    worldStandardCode: seed.worldStandardCode,
  });

  const compatibleDoorSystems: DoorSystemId[] = [
    "hinged_single",
    "hinged_double",
    "hinged_inset",
    "sliding_top_hung",
    "sliding_coplanar",
    "lift_up_stay",
    "lift_bi_fold",
    "lift_parallel",
    "folding_side",
    "pocket_retractable",
    "tambour_roller",
    "open",
  ];

  return {
    templateId: seed.templateId,
    familyId: seed.familyId,
    category: seed.category,
    name: seed.name,
    description: `[${seed.worldStandardCode}] ${seed.description}`,
    defaultDimensions: { width: seed.w, height: seed.h, depth: seed.d },
    dimensionLimits: {
      minW: seed.minW,
      maxW: seed.maxW,
      minH: seed.minH ?? Math.min(seed.h, 240),
      maxH: seed.maxH ?? 2850,
      minD: seed.minD ?? Math.min(seed.d, 160),
      maxD: seed.maxD ?? 1100,
    },
    defaultDoorSystemId: seed.doorSystemId,
    defaultOverlayType: "full_overlay",
    compatibleDoorSystems,
    isCorner: seed.isCorner,
    createInstance: (id: string, customName?: string): ModuleInstance => {
      const baysCount = seed.baysCount || 1;
      const isWallHung = Boolean(seed.wallMountedElevationY && seed.wallMountedElevationY > 0);
      const plinthHeight = isWallHung ? 0 : (seed.plinth ?? 80);
      const innerH = Math.max(120, seed.h - plinthHeight - 36);
      const shelfCount = seed.shelvesPerBay ?? 0;

      const bays: ModuleInstance["bays"] = Array.from({ length: baysCount }, (_, bayIdx) => {
        const bayHasDrawers = !seed.drawerBayIndices || seed.drawerBayIndices.includes(bayIdx);
        const drawersHeights = bayHasDrawers ? (seed.drawersHeights || []) : [];
        const totalGap = Math.max(0, (drawersHeights.length - 1) * 4);
        const requestedSum = drawersHeights.reduce((acc, v) => acc + v, 0);
        const availDrawerH = Math.max(80, innerH - totalGap);
        const scaleFactor = requestedSum > availDrawerH ? availDrawerH / Math.max(1, requestedSum) : 1;
        let curDrwY = 0;
        const drawers: ModuleInstance["bays"][0]["drawers"] = drawersHeights.map((dh, dIdx) => {
          let safeDh = Math.max(80, Math.floor(dh * scaleFactor));
          // On full-drawer base modules (open front), stretch top drawer cleanly to innerH so zero gap remains under countertop
          if (
            seed.doorSystemId === "open" &&
            !seed.isInternalDrawers &&
            dIdx === drawersHeights.length - 1 &&
            requestedSum >= innerH * 0.78
          ) {
            safeDh = Math.max(80, innerH - curDrwY);
          }
          const elY = curDrwY;
          curDrwY += safeDh + 4;
          return {
            id: `drw_${id}_${bayIdx}_${dIdx}`,
            bayIndex: bayIdx,
            elevationY: elY,
            height: safeDh,
            slideType: "soft_close",
            boxSystemType: "metal_box_legrabox",
            isInternal: Boolean(seed.isInternalDrawers),
            hasSiphonCutout: Boolean(seed.hasSiphonCutout && dIdx === drawersHeights.length - 1),
            siphonCutoutWidthMm: seed.hasSiphonCutout ? 150 : undefined,
            siphonCutoutDepthMm: seed.hasSiphonCutout ? 200 : undefined,
            hardwareProductId: safeDh >= 200 ? "hw_blum_legrabox_c40" : "hw_blum_legrabox_m40",
          };
        });

        const hasFullHeightExtDrawers = !seed.isInternalDrawers && curDrwY > 0 && innerH - curDrwY < 160;
        const effShelfCount = hasFullHeightExtDrawers ? 0 : shelfCount;
        const minShelfBase = curDrwY > 0 ? curDrwY + 32 : 0;
        const availShelfSpan = Math.max(80, innerH - minShelfBase);
        const shelves: ModuleInstance["bays"][0]["shelves"] = Array.from(
          { length: effShelfCount },
          (_, sIdx) => {
            const rawElev = Math.round(minShelfBase + ((sIdx + 1) * availShelfSpan) / (effShelfCount + 1));
            const elev = Math.max(48, Math.min(innerH - 48, rawElev));
            const isMidTie = innerH >= 1300 && effShelfCount >= 2 && sIdx === Math.floor(effShelfCount / 2);
            return {
              id: `sh_${id}_${bayIdx}_${sIdx}`,
              bayIndex: bayIdx,
              elevationY: elev,
              isAdjustable: !isMidTie,
              isFixed: isMidTie,
              thickness: seed.w / baysCount >= 850 ? 25 : 18,
            };
          }
        );

        const railsCount = seed.hangingRailsPerBay ?? 0;
        const hangingRails: ModuleInstance["bays"][0]["hangingRails"] = Array.from(
          { length: railsCount },
          (_, rIdx) => ({
            id: `rail_${id}_${bayIdx}_${rIdx}`,
            bayIndex: bayIdx,
            elevationY: rIdx === 0 ? Math.max(900, innerH - 96) : Math.round(innerH * 0.48),
            hasIntegratedLed: Boolean(seed.ledEnabled),
          })
        );

        const specialFittings: ModuleInstance["bays"][0]["specialFittings"] = seed.specialFitting
          ? [
              {
                id: `fit_${id}_${bayIdx}_0`,
                bayIndex: bayIdx,
                elevationY: curDrwY > 0 ? curDrwY + 24 : 220,
                height: 120,
                type: seed.specialFitting,
              },
            ]
          : [];

        const doorType: ModuleInstance["bays"][0]["door"]["type"] =
          seed.doorSystemId === "hinged_double"
            ? "double"
            : seed.doorSystemId === "sliding_top_hung" || seed.doorSystemId === "sliding_coplanar"
            ? "sliding"
            : seed.doorSystemId === "lift_bi_fold"
            ? "lift_bi_fold"
            : seed.doorSystemId === "lift_up_stay"
            ? "lift_up_stay"
            : seed.doorSystemId === "folding_side"
            ? "folding"
            : seed.doorSystemId === "pocket_retractable"
            ? "pocket"
            : seed.doorSystemId === "tambour_roller"
            ? "tambour"
            : seed.doorSystemId === "open"
            ? "open"
            : "single_left";

        const isFiveHingedLast = seed.templateId === "tpl_ws_wd_hinged_5door_2500" && bayIdx === 2;
        const effDoorType = hasFullHeightExtDrawers ? "open" : isFiveHingedLast ? "single_right" : doorType;
        return {
          index: bayIdx,
          widthRatio: seed.templateId === "tpl_ws_wd_hinged_5door_2500" ? (isFiveHingedLast ? 1 : 2) : undefined,
          shelves,
          hangingRails,
          drawers,
          specialFittings,
          door: {
            id: `door_${id}_${bayIdx}`,
            bayIndex: bayIdx,
            type: effDoorType,
            doorSystemId: hasFullHeightExtDrawers ? "open" : seed.doorSystemId,
            doorBottomGapMm:
              !seed.isInternalDrawers && curDrwY > 0 && !hasFullHeightExtDrawers && doorType !== "open"
                ? curDrwY + 18
                : undefined,
            overlayType: "full_overlay",
            openingTechnology: "soft_close",
            handleCategory:
              seed.doorSystemId === "open"
                ? "handleless_plain"
                : seed.domain === "bathroom" || seed.domain === "kitchen"
                ? "j_pull"
                : "bar_handle",
            softClose: true,
          },
        };
      });

      const mod: ModuleInstance = {
        id,
        name: customName || seed.name,
        category: seed.category,
        moduleFamilyId: seed.familyId,
        moduleSubType: `${seed.domain}:${seed.subGroup}`,
        templateId: seed.templateId,
        position: { x: 0, y: seed.wallMountedElevationY ?? 0, z: 0 },
        dimensions: { width: seed.w, height: seed.h, depth: seed.d },
        carcass: {
          panelThickness: 18,
          backPanelThickness: 8,
          backPanelType: seed.hasSiphonCutout ? "none" : "grooved",
          plinthHeight,
          doorPerimeterGap: 2,
          edgeBandThickness: 1,
          bodyMaterialId: seed.bodyMaterialId || "mat_melamine_white",
          doorMaterialId: seed.doorMaterialId || "mat_lacquer_cashmere",
          countertopMaterialId: seed.countertopMaterialId,
          carcassJoineryTopology: seed.joineryTopology || "sides_through",
          hasWaterfallLeft: seed.hasWaterfall,
          hasWaterfallRight: seed.hasWaterfall,
          ledLightingEnabled: seed.ledEnabled,
          wallSuspensionType: isWallHung ? "concealed_camar_807" : undefined,
          wallAnchored: seed.h >= 1200 || isWallHung,
          jointType: seed.joineryTopology === "miter_45" ? "miter_45" : "minifix_dowel",
        },
        isOpenFront:
          seed.isOpenFront ??
          (seed.doorSystemId === "open" && (!seed.drawersHeights?.length || seed.isInternalDrawers)),
        isCorner: seed.isCorner,
        bays,
      };
      alignModuleShelvesToSystem32(mod);
      return mod;
    },
  };
}

const WORLD_STANDARD_SEEDS: WorldStandardTemplateSeed[] = [
  // ==========================================================================
  // 1. MUTFAK — NKBA / ISO 3055 / EN 14749 DÜNYA STANDARTLARI (8 YENİ MODÜL)
  // ==========================================================================
  {
    templateId: "tpl_ws_kb_spacestep_sink_1000",
    domain: "kitchen",
    subGroup: "base",
    worldStandardCode: "ISO 3055 · Blum SPACE STEP",
    familyId: "fam_kitchen_base",
    category: "kitchen_base",
    name: "Çift Evye + SPACE STEP Baza Çekmeceli Alt Dolap",
    description: "1000mm çift evye, U-sifon kesimli çekmece ve basamaklı baza çekmecesi",
    w: 1000,
    h: 820,
    d: 580,
    minW: 800,
    maxW: 1200,
    plinth: 100,
    doorSystemId: "open",
    drawersHeights: [336, 336],
    hasSiphonCutout: true,
    specialFitting: "waste_bin",
    doorMaterialId: "mat_lacquer_cashmere",
  },
  {
    templateId: "tpl_ws_kb_legrabox_chef_900",
    domain: "kitchen",
    subGroup: "base",
    worldStandardCode: "NKBA Prep Zone · EN 14749",
    familyId: "fam_kitchen_base",
    category: "kitchen_base",
    name: "Şef Hazırlık İstasyonu (3× LEGRABOX + Bıçaklık)",
    description: "900mm 70kg tam açılımlı 3 kademeli şef hazırlık ve çatal-bıçak istasyonu",
    w: 900,
    h: 820,
    d: 580,
    minW: 600,
    maxW: 1200,
    plinth: 100,
    doorSystemId: "open",
    drawersHeights: [274, 274, 166],
    specialFitting: "cutlery_tray",
    doorMaterialId: "mat_veneer_oak",
  },
  {
    templateId: "tpl_ws_kb_magic_corner_1100",
    domain: "kitchen",
    subGroup: "corner",
    worldStandardCode: "DIN 68871 · Kesseböhmer",
    familyId: "fam_kitchen_base",
    category: "kitchen_corner",
    name: "Magic Corner Tam Çekmeli Kör Köşe Modülü",
    description: "1100mm kapakla birlikte dışarı çıkan 4 sepetli Magic Corner kör köşe",
    w: 1100,
    h: 820,
    d: 580,
    minW: 950,
    maxW: 1250,
    plinth: 100,
    doorSystemId: "hinged_single",
    specialFitting: "magic_corner",
    isCorner: true,
  },
  {
    templateId: "tpl_ws_kw_tambour_garage_600",
    domain: "kitchen",
    subGroup: "wall",
    worldStandardCode: "NKBA Appliance Garage",
    familyId: "fam_kitchen_wall",
    category: "kitchen_wall",
    name: "Tezgâh Üstü Tambur Stor Cihaz Garajı",
    description: "600×1380×380mm dikey stor (tambur) kapaklı kahve ve küçük ev aleti garajı",
    w: 600,
    h: 1290,
    d: 350,
    minW: 450,
    maxW: 900,
    plinth: 0,
    wallMountedElevationY: 860,
    doorSystemId: "tambour_roller",
    shelvesPerBay: 3,
    ledEnabled: true,
  },
  {
    templateId: "tpl_ws_kw_dish_drainer_900",
    domain: "kitchen",
    subGroup: "wall",
    worldStandardCode: "EN 14749 · İtalyan Süzgeçli",
    familyId: "fam_kitchen_wall",
    category: "kitchen_wall",
    name: "Paslanmaz Tabaklıklı AVENTOS HF Üst Dolap",
    description: "900×780mm evye üstü alt tabanı havalandırmalı çift katlı bulaşıklık dolabı",
    w: 900,
    h: 720,
    d: 350,
    minW: 600,
    maxW: 1200,
    wallMountedElevationY: 1430,
    doorSystemId: "lift_bi_fold",
    specialFitting: "dish_drainer",
    shelvesPerBay: 1,
  },
  {
    templateId: "tpl_ws_kt_wine_column_600",
    domain: "kitchen",
    subGroup: "tall",
    worldStandardCode: "EN 1116 · 200cm² Menfez",
    familyId: "fam_kitchen_tall",
    category: "kitchen_tall",
    name: "Ankastre Şarap Soğutucu & Kadehlik Kulesi",
    description: "600×2150mm ankastre şarap dolabı yuvası, alt çekmece ve üst meşe kadehlik",
    w: 600,
    h: 2150,
    d: 580,
    minW: 600,
    maxW: 600,
    plinth: 100,
    doorSystemId: "hinged_single",
    drawersHeights: [180, 180],
    shelvesPerBay: 3,
    ledEnabled: true,
    doorMaterialId: "mat_smoked_glass",
  },
  {
    templateId: "tpl_ws_kt_double_appliance_1200",
    domain: "kitchen",
    subGroup: "tall",
    worldStandardCode: "EN 1116 · Çift Ankastre Kule",
    familyId: "fam_kitchen_tall",
    category: "kitchen_tall",
    name: "Çiftli Fırın + Buharlı Fırın & Sıcak Tutma Kulesi",
    description: "1200×2150mm yan yana ergonomik göz hizası fırın, kahve makinesi ve 4 derin çekmece",
    w: 1200,
    h: 2150,
    d: 580,
    minW: 1150,
    maxW: 1300,
    plinth: 100,
    baysCount: 2,
    doorSystemId: "hinged_single",
    drawersHeights: [180, 180],
    shelvesPerBay: 2,
  },
  {
    templateId: "tpl_ws_ki_peninsula_breakfast_1800",
    domain: "kitchen",
    subGroup: "island",
    worldStandardCode: "NKBA Ada · 300mm Bar Çıkıntısı",
    familyId: "fam_kitchen_base",
    category: "kitchen_island",
    name: "Şelale Kuvars Tezgâhlı Mutfak Adası (180cm)",
    description: "1800×880×950mm çift şelale yan dikmeli, arka bar oturumlu 2 bölmeli ada",
    w: 1800,
    h: 820,
    d: 900,
    minW: 1200,
    maxW: 2800,
    plinth: 100,
    baysCount: 2,
    doorSystemId: "open",
    drawersHeights: [336, 336],
    hasWaterfall: true,
    countertopMaterialId: "mat_quartz_calacatta",
    doorMaterialId: "mat_veneer_oak",
  },

  // ==========================================================================
  // 2. GARDIROP & WALK-IN — EN 14749 / SYSTEM-32 DÜNYA STANDARTLARI (8 YENİ)
  // ==========================================================================
  {
    templateId: "tpl_ws_wd_jewelry_island_1400",
    domain: "wardrobe",
    subGroup: "walkin",
    worldStandardCode: "System-32 · Luxury Walk-In",
    familyId: "fam_wardrobe",
    category: "wardrobe_walkin",
    name: "Cam Tablalı Mücevher & Saat Orta Adası",
    description: "1400×920×850mm üstü temperli füme cam vitrinli, kadife takı çekmeceli giyinme adası",
    w: 1400,
    h: 900,
    d: 800,
    minW: 900,
    maxW: 2000,
    plinth: 80,
    baysCount: 2,
    doorSystemId: "open",
    drawersHeights: [240, 240, 140],
    specialFitting: "jewelry_tray",
    ledEnabled: true,
    bodyMaterialId: "mat_veneer_walnut",
    doorMaterialId: "mat_veneer_walnut",
  },
  {
    templateId: "tpl_ws_wd_valet_steamer_600",
    domain: "wardrobe",
    subGroup: "hinged",
    worldStandardCode: "EN 14749 · Giysi Bakım",
    familyId: "fam_wardrobe",
    category: "wardrobe",
    name: "Buharlı Giysi Bakım (Styler) & Valet Kulesi",
    description: "600×2200×620mm akıllı buharlı dolap nişi ve çekmeli valet askı bölmesi",
    w: 600,
    h: 2200,
    d: 600,
    minW: 500,
    maxW: 750,
    doorSystemId: "hinged_single",
    shelvesPerBay: 2,
    hangingRailsPerBay: 1,
  },
  {
    templateId: "tpl_ws_wd_ironing_laundry_800",
    domain: "wardrobe",
    subGroup: "hinged",
    worldStandardCode: "Häfele Ironfix · System-32",
    familyId: "fam_wardrobe",
    category: "wardrobe",
    name: "Katlanır Ütü Masalı & Çamaşır Sepetli Gardırop",
    description: "800×2200×600mm döner katlanır ütü masası ve çift tel çamaşır sepetli modül",
    w: 800,
    h: 2200,
    d: 600,
    minW: 600,
    maxW: 1000,
    doorSystemId: "hinged_double",
    shelvesPerBay: 3,
    specialFitting: "foldable_ironing_board",
  },
  {
    templateId: "tpl_ws_wd_boutique_bag_1000",
    domain: "wardrobe",
    subGroup: "walkin",
    worldStandardCode: "EN 16122 · Cam Raf Sehim Sınıfı",
    familyId: "fam_wardrobe",
    category: "wardrobe_walkin",
    name: "Işıklı Çanta & Ayakkabı Butik Vitrin Modülü",
    description: "1000×2200×480mm dikey LED kanallı, 5 raflı ve alt çekmeceli açık/cam vitrin",
    w: 1000,
    h: 2200,
    d: 600,
    minW: 600,
    maxW: 1400,
    doorSystemId: "hinged_double",
    shelvesPerBay: 5,
    drawersHeights: [180],
    ledEnabled: true,
    doorMaterialId: "mat_smoked_glass",
  },
  {
    templateId: "tpl_ws_wd_coplanar_2400",
    domain: "wardrobe",
    subGroup: "sliding",
    worldStandardCode: "EN 15706 · Coplanar Hemzemin",
    familyId: "fam_wardrobe",
    category: "wardrobe",
    name: "Eş-Düzlem (Coplanar) Hemzemin Sürgülü Gardırop",
    description: "2400×2350×660mm kapalıyken tek düzlem görünen sönümlemeli 2 dev sürgü kapak",
    w: 2400,
    h: 2200,
    d: 650,
    minW: 1800,
    maxW: 3200,
    baysCount: 2,
    doorSystemId: "sliding_coplanar",
    shelvesPerBay: 2,
    hangingRailsPerBay: 1,
    drawersHeights: [180, 180],
    isInternalDrawers: true,
    ledEnabled: true,
  },
  {
    templateId: "tpl_ws_wd_folding_wingline_1600",
    domain: "wardrobe",
    subGroup: "sliding",
    worldStandardCode: "Hettich WingLine · Panoramik",
    familyId: "fam_wardrobe",
    category: "wardrobe",
    name: "Panoramik Katlanır Sürgü Gardırop (WingLine)",
    description: "1600×2250×600mm sıfır kör noktalı katlanır kapak ve iç çekmece düzeni",
    w: 1600,
    h: 2200,
    d: 600,
    minW: 1200,
    maxW: 2400,
    baysCount: 2,
    doorSystemId: "folding_side",
    shelvesPerBay: 2,
    hangingRailsPerBay: 1,
    drawersHeights: [180, 180],
    isInternalDrawers: true,
  },
  {
    templateId: "tpl_ws_wd_his_hers_2200",
    domain: "wardrobe",
    subGroup: "hinged",
    worldStandardCode: "DIN 68871 · Ergonomik Çift Bölge",
    familyId: "fam_wardrobe",
    category: "wardrobe",
    name: "Çift Kişilik Simetrik Master Gardırop (Pantograf + Pantolonluk)",
    description: "2200×2350×600mm 3 bölmeli; sol/sağ asansör askı, orta 4 çekmece ve pantolonluk",
    w: 2200,
    h: 2200,
    d: 600,
    minW: 1800,
    maxW: 3000,
    baysCount: 3,
    doorSystemId: "hinged_double",
    shelvesPerBay: 2,
    hangingRailsPerBay: 1,
    specialFitting: "trouser_rack",
  },
  {
    templateId: "tpl_ws_wd_hinged_5door_2500",
    domain: "wardrobe",
    subGroup: "hinged",
    worldStandardCode: "DIN 68871 · 5 Kapaklı Sistem",
    familyId: "fam_wardrobe",
    category: "wardrobe",
    name: "Beş Kapaklı Geniş Gardırop (250cm · Eşit Kanat)",
    description: "2500×2200×600mm 5 eşit kapaklı, askı, raf ve iç çekmeceli master gardırop",
    w: 2500,
    h: 2200,
    d: 600,
    minW: 2000,
    maxW: 3250,
    baysCount: 3,
    doorSystemId: "hinged_double",
    shelvesPerBay: 2,
    hangingRailsPerBay: 1,
    drawersHeights: [180, 180],
    isInternalDrawers: true,
    ledEnabled: true,
    doorMaterialId: "mat_lacquer_cashmere",
  },
  {
    templateId: "tpl_ws_wd_hinged_6door_3000",
    domain: "wardrobe",
    subGroup: "hinged",
    worldStandardCode: "DIN 68871 · 6 Kapaklı Master",
    familyId: "fam_wardrobe",
    category: "wardrobe",
    name: "Altı Kapaklı Master Gardırop (300cm)",
    description: "3000×2200×600mm 3 çift bölme (6 kapak), LED askılık ve iç çekmece organizasyonlu gardırop",
    w: 3000,
    h: 2200,
    d: 600,
    minW: 2400,
    maxW: 3900,
    baysCount: 3,
    doorSystemId: "hinged_double",
    shelvesPerBay: 2,
    hangingRailsPerBay: 1,
    drawersHeights: [180, 180],
    isInternalDrawers: true,
    ledEnabled: true,
    doorMaterialId: "mat_lacquer_cashmere",
  },
  {
    templateId: "tpl_ws_wd_hinged_8door_4000",
    domain: "wardrobe",
    subGroup: "hinged",
    worldStandardCode: "DIN 68871 · 8 Kapaklı Galeri",
    familyId: "fam_wardrobe",
    category: "wardrobe",
    name: "Sekiz Kapaklı Panoramik Galeri Gardırop (400cm)",
    description: "4000×2200×600mm 4 çift bölme (8 eşit kapak), boydan boya mimari duvar gardırobu",
    w: 4000,
    h: 2200,
    d: 600,
    minW: 3200,
    maxW: 5200,
    baysCount: 4,
    doorSystemId: "hinged_double",
    shelvesPerBay: 2,
    hangingRailsPerBay: 1,
    drawersHeights: [180, 180],
    isInternalDrawers: true,
    ledEnabled: true,
    doorMaterialId: "mat_veneer_oak",
  },
  {
    templateId: "tpl_ws_wd_sliding_5door_3500",
    domain: "wardrobe",
    subGroup: "sliding",
    worldStandardCode: "EN 15706 · 5 Kanat Sürgü",
    familyId: "fam_wardrobe",
    category: "wardrobe",
    name: "Sürgülü Beş Kapaklı Panoramik Gardırop (350cm)",
    description: "3500×2200×650mm 5 bölmeli yavaşlatıcılı geniş sürgülü gardırop",
    w: 3500,
    h: 2200,
    d: 650,
    minW: 2900,
    maxW: 4800,
    baysCount: 5,
    doorSystemId: "sliding_top_hung",
    shelvesPerBay: 2,
    hangingRailsPerBay: 1,
    ledEnabled: true,
    doorMaterialId: "mat_lacquer_cashmere",
  },
  {
    templateId: "tpl_ws_wd_sliding_6door_4200",
    domain: "wardrobe",
    subGroup: "sliding",
    worldStandardCode: "EN 15706 · 6 Kanat Sürgü",
    familyId: "fam_wardrobe",
    category: "wardrobe",
    name: "Sürgülü Altı Kapaklı Master Gardırop (420cm)",
    description: "4200×2200×650mm 6 bölmeli senkronize raylı ultra geniş sürgülü gardırop",
    w: 4200,
    h: 2200,
    d: 650,
    minW: 3400,
    maxW: 5800,
    baysCount: 6,
    doorSystemId: "sliding_top_hung",
    shelvesPerBay: 2,
    hangingRailsPerBay: 1,
    ledEnabled: true,
    doorMaterialId: "mat_veneer_walnut",
  },
  {
    templateId: "tpl_ws_wd_safe_executive_900",
    domain: "wardrobe",
    subGroup: "hinged",
    worldStandardCode: "EN 14749 · Güçlendirilmiş Taban",
    familyId: "fam_wardrobe",
    category: "wardrobe",
    name: "Gizli Çelik Kasa & Evrak Bölmeli Gardırop",
    description: "900×2200×600mm 25mm çift sabit taşıyıcı raflı gizli kasa ve iç çekmece modülü",
    w: 900,
    h: 2200,
    d: 600,
    minW: 700,
    maxW: 1200,
    doorSystemId: "hinged_double",
    shelvesPerBay: 3,
    drawersHeights: [180, 180],
    isInternalDrawers: true,
  },

  // ==========================================================================
  // 3. BANYO & ÇAMAŞIR ODASI — EN 14688 / DIN 18040 STANDARTLARI (8 YENİ)
  // ==========================================================================
  {
    templateId: "tpl_ws_bt_floating_double_vanity_1400",
    domain: "bathroom",
    subGroup: "vanity",
    worldStandardCode: "EN 14688 · Camar 807 Askılı",
    familyId: "fam_bathroom_laundry",
    category: "bathroom_vanity",
    name: "Yüzer Çift Lavabo Banyo Dolabı (4 Çekmeceli, 140cm)",
    description: "1400×540×520mm duvara askılı, çift U-sifon kesimli ve neme dayanıklı ipek mat lake",
    w: 1400,
    h: 560,
    d: 500,
    minW: 1100,
    maxW: 1800,
    wallMountedElevationY: 290,
    baysCount: 2,
    doorSystemId: "open",
    drawersHeights: [256, 256],
    hasSiphonCutout: true,
    countertopMaterialId: "mat_quartz_calacatta",
    doorMaterialId: "mat_lacquer_cashmere",
  },
  {
    templateId: "tpl_ws_bt_floating_single_vanity_900",
    domain: "bathroom",
    subGroup: "vanity",
    worldStandardCode: "EN 14688 · U-Sifon Kesimli",
    familyId: "fam_bathroom_laundry",
    category: "bathroom_vanity",
    name: "Yüzer Tek Lavabo Dolabı (2 Derin Çekmece, 90cm)",
    description: "900×540×520mm U-sifon boşaltmalı, kulpsuz J-çekme kapaklı modern banyo dolabı",
    w: 900,
    h: 560,
    d: 500,
    minW: 600,
    maxW: 1100,
    wallMountedElevationY: 290,
    doorSystemId: "open",
    drawersHeights: [256, 256],
    hasSiphonCutout: true,
    countertopMaterialId: "mat_quartz_calacatta",
    doorMaterialId: "mat_veneer_oak",
  },
  {
    templateId: "tpl_ws_bt_accessible_vanity_1000",
    domain: "bathroom",
    subGroup: "vanity",
    worldStandardCode: "DIN 18040-2 · Engelsiz Erişim",
    familyId: "fam_bathroom_laundry",
    category: "bathroom_vanity",
    name: "Engelsiz (DIN 18040) Diz Boşluklu Lavabo Ünitesi",
    description: "1000×280×550mm tekerlekli sandalye 670mm diz boşluğu bırakan sığ sifonlu ünite",
    w: 1000,
    h: 280,
    d: 500,
    minW: 850,
    maxW: 1200,
    wallMountedElevationY: 570,
    doorSystemId: "open",
    drawersHeights: [220],
    hasSiphonCutout: true,
  },
  {
    templateId: "tpl_ws_bt_washer_dryer_tower_700",
    domain: "bathroom",
    subGroup: "laundry",
    worldStandardCode: "IEC 60335 · Titreşim Toleranslı",
    familyId: "fam_bathroom_laundry",
    category: "laundry_utility",
    name: "Çamaşır + Kurutma Makinesi Kulesi (Çekme Katlama Raflı)",
    description: "700×2200×680mm 25mm güçlendirilmiş orta taşıyıcı tablalı ve deterjan üst dolaplı kule",
    w: 700,
    h: 2200,
    d: 650,
    minW: 650,
    maxW: 780,
    plinth: 0,
    doorSystemId: "hinged_double",
    shelvesPerBay: 3,
  },
  {
    templateId: "tpl_ws_bt_side_by_side_laundry_1350",
    domain: "bathroom",
    subGroup: "laundry",
    worldStandardCode: "NKBA Laundry · Katlama Tezgâhı",
    familyId: "fam_bathroom_laundry",
    category: "laundry_utility",
    name: "Yan Yana Çamaşır & Kurutma Katlama Tezgâh Ünitesi",
    description: "1350×920×680mm su geçirmez kompakt üst tablalı ikili çamaşır odası tezgâhı",
    w: 1350,
    h: 900,
    d: 650,
    minW: 1250,
    maxW: 1800,
    plinth: 0,
    baysCount: 2,
    doorSystemId: "open",
    isOpenFront: true,
    shelvesPerBay: 1,
    countertopMaterialId: "mat_quartz_calacatta",
  },
  {
    templateId: "tpl_ws_bt_linen_hamper_450",
    domain: "bathroom",
    subGroup: "tall",
    worldStandardCode: "EN 14749 · Nem Dayanımlı",
    familyId: "fam_bathroom_laundry",
    category: "bathroom_tall",
    name: "Kirli Çamaşır Sepetli Banyo Boy Dolabı",
    description: "450×1950×400mm alt bölmede tel kirli sepeti, üstte 3 havlu rafı bulunan boy dolap",
    w: 450,
    h: 2200,
    d: 500,
    minW: 350,
    maxW: 600,
    wallMountedElevationY: 200,
    doorSystemId: "hinged_single",
    shelvesPerBay: 3,
    specialFitting: "wire_basket",
  },
  {
    templateId: "tpl_ws_bt_mirror_medicine_1200",
    domain: "bathroom",
    subGroup: "mirror_wall",
    worldStandardCode: "IP44 LED · Sığ Ayna Dolap",
    familyId: "fam_bathroom_laundry",
    category: "bathroom_vanity",
    name: "LED Aydınlatmalı Üç Kapaklı Aynalı Ecza Dolabı",
    description: "1200×750×180mm çerçevesiz ayna kapaklı, cam raflı ve alt lavabo LED aydınlatmalı",
    w: 1200,
    h: 720,
    d: 180,
    minW: 600,
    maxW: 1600,
    wallMountedElevationY: 1480,
    baysCount: 3,
    doorSystemId: "hinged_single",
    shelvesPerBay: 2,
    ledEnabled: true,
    doorMaterialId: "mat_mirror_clear",
  },
  {
    templateId: "tpl_ws_bt_over_wc_storage_650",
    domain: "bathroom",
    subGroup: "mirror_wall",
    worldStandardCode: "DIN 18022 · Gömme Rezervuar Üstü",
    familyId: "fam_bathroom_laundry",
    category: "bathroom_vanity",
    name: "Gömme Rezervuar Üstü Sığ Depolama Dolabı",
    description: "650×1050×220mm bas-aç kulpsuz kapaklı kağıtlık ve yedek havlu dolabı",
    w: 650,
    h: 720,
    d: 180,
    minW: 500,
    maxW: 900,
    wallMountedElevationY: 1480,
    doorSystemId: "hinged_double",
    shelvesPerBay: 3,
  },

  // ==========================================================================
  // 4. YAŞAM ALANI & ANTRE / VESTİYER — EN 14749 STANDARTLARI (7 YENİ)
  // ==========================================================================
  {
    templateId: "tpl_ws_lv_acoustic_media_2400",
    domain: "living",
    subGroup: "media",
    worldStandardCode: "EN 14749 · 45° Gönye Yüzer",
    familyId: "fam_living_entryway",
    category: "living_media",
    name: "Akustik Çıtalı Yüzer TV & Soundbar Konsolu (240cm)",
    description: "2400×420×440mm 45° gönye kasa, kablo geçişli ve 3 geniş çekmeceli duvara askılı konsol",
    w: 2400,
    h: 520,
    d: 450,
    minW: 1500,
    maxW: 3200,
    wallMountedElevationY: 240,
    baysCount: 3,
    doorSystemId: "open",
    drawersHeights: [360],
    joineryTopology: "miter_45",
    bodyMaterialId: "mat_veneer_walnut",
    doorMaterialId: "mat_veneer_walnut",
  },
  {
    templateId: "tpl_ws_lv_mudroom_bench_1600",
    domain: "living",
    subGroup: "entryway",
    worldStandardCode: "EN 14749 · Antre Mudroom",
    familyId: "fam_living_entryway",
    category: "entryway_mudroom",
    name: "Oturma Banklı & Ayakkabılıklı Antre Vestiyer (160cm)",
    description: "1600×2200×460mm sol boy palto dolabı, sağ oturma nişi ve alt ayakkabı çekmecesi",
    w: 1600,
    h: 2200,
    d: 450,
    minW: 1100,
    maxW: 2400,
    baysCount: 2,
    doorSystemId: "hinged_single",
    shelvesPerBay: 3,
    hangingRailsPerBay: 1,
    drawersHeights: [280],
    specialFitting: "shoe_rack",
    doorMaterialId: "mat_lacquer_cashmere",
  },
  {
    templateId: "tpl_ws_lv_shoe_slim_1000",
    domain: "living",
    subGroup: "entryway",
    worldStandardCode: "DIN 68871 · Sığ Koridor 34cm",
    familyId: "fam_living_entryway",
    category: "entryway_mudroom",
    name: "Dar Koridor Ayakkabılık & Anahtarlık Konsolu",
    description: "1000×1050×340mm dar antreler için üst evrak/anahtar çekmeceli 4 raflı ayakkabılık",
    w: 1000,
    h: 900,
    d: 350,
    minW: 600,
    maxW: 1500,
    baysCount: 2,
    doorSystemId: "hinged_single",
    drawersHeights: [180],
    shelvesPerBay: 3,
  },
  {
    templateId: "tpl_ws_lv_dry_bar_sideboard_1500",
    domain: "living",
    subGroup: "sideboard",
    worldStandardCode: "EN 14749 · 45° Gönye Büfe",
    familyId: "fam_living_entryway",
    category: "living_media",
    name: "Işıklı Kuru Bar, Şaraplık & Kadehlik Büfesi",
    description: "1500×920×450mm 45° gönye birleşimli, LED aydınlatmalı füme cam kapaklı yemek odası büfesi",
    w: 1500,
    h: 900,
    d: 450,
    minW: 1000,
    maxW: 2200,
    baysCount: 3,
    doorSystemId: "hinged_single",
    shelvesPerBay: 2,
    joineryTopology: "miter_45",
    ledEnabled: true,
    doorMaterialId: "mat_smoked_glass",
  },
  {
    templateId: "tpl_ws_lv_library_wall_2000",
    domain: "living",
    subGroup: "library",
    worldStandardCode: "EN 16122 · Ağır Kitap Yükü 25mm",
    familyId: "fam_living_entryway",
    category: "living_media",
    name: "Mimarî Duvar Kütüphanesi & Alt Kapaklı Arşiv (200cm)",
    description: "2000×2400×360mm 25mm sehim dirençli sabit raflı ve alt kapalı depolamalı kitaplık",
    w: 2000,
    h: 2200,
    d: 450,
    minW: 1200,
    maxW: 3200,
    baysCount: 3,
    doorSystemId: "open",
    isOpenFront: true,
    shelvesPerBay: 6,
    drawersHeights: [280],
    bodyMaterialId: "mat_veneer_oak",
    doorMaterialId: "mat_veneer_oak",
  },
  {
    templateId: "tpl_ws_lv_fireplace_media_1800",
    domain: "living",
    subGroup: "media",
    worldStandardCode: "EN 16647 · Isı Kalkanlı Medya",
    familyId: "fam_living_entryway",
    category: "living_media",
    name: "Biyo-Şömine & Medya Duvar Ünitesi",
    description: "1800×2200×420mm ısı yalıtımlı alt konsol ve dikey LED vitrinli salon ünitesi",
    w: 1800,
    h: 2200,
    d: 450,
    minW: 1400,
    maxW: 2600,
    baysCount: 2,
    doorSystemId: "hinged_single",
    shelvesPerBay: 4,
    ledEnabled: true,
  },
  {
    templateId: "tpl_ws_lv_display_curio_900",
    domain: "living",
    subGroup: "library",
    worldStandardCode: "EN 14749 · Cam Koleksiyon Vitrini",
    familyId: "fam_living_entryway",
    category: "living_media",
    name: "Çerçeveli Füme Cam Koleksiyon Vitrini",
    description: "900×2150×420mm boydan dikey gömme LED aydınlatmalı çift cam kapaklı vitrin",
    w: 900,
    h: 2200,
    d: 450,
    minW: 500,
    maxW: 1200,
    doorSystemId: "hinged_double",
    shelvesPerBay: 4,
    ledEnabled: true,
    doorMaterialId: "mat_smoked_glass",
  },

  // ==========================================================================
  // 5. TİCARİ PROJE, OTEL & OFİS (CONTRACT / TENDER FF&E) (7 YENİ MODÜL)
  // ==========================================================================
  {
    templateId: "tpl_ws_ct_hotel_minibar_luggage_1800",
    domain: "contract",
    subGroup: "hospitality",
    worldStandardCode: "5★ Hospitality FF&E · Minibar",
    familyId: "fam_workspace_contract",
    category: "hospitality_retail",
    name: "5★ Otel Odası Minibar + Bavulluk + Kasalı Gardırop",
    description: "1800×2200×600mm havalandırmalı minibar nişi, valizlik, çelik kasa rafı ve askılık kombini",
    w: 1800,
    h: 2200,
    d: 600,
    minW: 1400,
    maxW: 2400,
    baysCount: 2,
    doorSystemId: "hinged_single",
    shelvesPerBay: 2,
    hangingRailsPerBay: 1,
    drawersHeights: [180],
    ledEnabled: true,
    bodyMaterialId: "mat_veneer_oak",
    doorMaterialId: "mat_veneer_oak",
  },
  {
    templateId: "tpl_ws_ct_hotel_headboard_wardrobe_2600",
    domain: "contract",
    subGroup: "hospitality",
    worldStandardCode: "Hospitality FF&E · Akustik Suit",
    familyId: "fam_workspace_contract",
    category: "hospitality_retail",
    name: "Otel Suit Köprü Dolaplı Gardırop Sistemi (260cm)",
    description: "2600×2250×580mm sağ-sol boy gardırop ve üst köprü depolamalı kompakt otel modülü",
    w: 2600,
    h: 2200,
    d: 600,
    minW: 2200,
    maxW: 3400,
    baysCount: 3,
    doorSystemId: "hinged_double",
    shelvesPerBay: 2,
    hangingRailsPerBay: 1,
  },
  {
    templateId: "tpl_ws_ct_home_office_niche_1400",
    domain: "contract",
    subGroup: "office",
    worldStandardCode: "EN 527-1 · ISO 9241 Ergonomi",
    familyId: "fam_workspace_contract",
    category: "office_workspace",
    name: "Gömme Ev-Ofis Çalışma İstasyonu & Üst Kitaplık",
    description: "1400×2200×600mm ergonomik 740mm çalışma tablası, kablo kanalı ve üst klasör rafları",
    w: 1400,
    h: 2200,
    d: 600,
    minW: 1000,
    maxW: 2000,
    doorSystemId: "open",
    isOpenFront: true,
    shelvesPerBay: 3,
    drawersHeights: [180],
    ledEnabled: true,
  },
  {
    templateId: "tpl_ws_ct_exec_credenza_1800",
    domain: "contract",
    subGroup: "office",
    worldStandardCode: "EN 14073 · Kurumsal Dosya Arşiv",
    familyId: "fam_workspace_contract",
    category: "office_workspace",
    name: "Yönetici Dosya, Klasör & Yazıcı Kredenzası (180cm)",
    description: "1800×800×500mm 45° gönye kasa, A4 askılı dosya çekmeceleri ve kilitlenebilir dolap",
    w: 1800,
    h: 820,
    d: 450,
    minW: 1200,
    maxW: 2400,
    baysCount: 3,
    plinth: 100,
    doorSystemId: "hinged_single",
    drawersHeights: [336, 336],
    drawerBayIndices: [0],
    shelvesPerBay: 1,
    joineryTopology: "miter_45",
    bodyMaterialId: "mat_veneer_walnut",
    doorMaterialId: "mat_lacquer_cashmere",
  },
  {
    templateId: "tpl_ws_ct_office_coffee_point_1200",
    domain: "contract",
    subGroup: "office",
    worldStandardCode: "Kurumsal İhale · Tea/Coffee Point",
    familyId: "fam_workspace_contract",
    category: "office_workspace",
    name: "Kurumsal Ofis Tea/Coffee Point İkram Ünitesi",
    description: "1200×2150×600mm mini buzdolabı yuvası, atık ayrıştırma kovası ve bardaklık üst nişi",
    w: 1200,
    h: 2200,
    d: 600,
    minW: 900,
    maxW: 1800,
    baysCount: 2,
    doorSystemId: "hinged_single",
    drawersHeights: [180],
    shelvesPerBay: 3,
    specialFitting: "waste_bin",
    ledEnabled: true,
  },
  {
    templateId: "tpl_ws_ct_retail_display_bay_1200",
    domain: "contract",
    subGroup: "retail",
    worldStandardCode: "EN 16122 · Perakende Mağaza",
    familyId: "fam_workspace_contract",
    category: "hospitality_retail",
    name: "Perakende Mağaza Işıklı Duvar Teşhir & Alt Stok Ünitesi",
    description: "1200×2300×450mm her rafta gömme LED kanalı ve altta 2 derin stok çekmecesi",
    w: 1200,
    h: 2200,
    d: 450,
    minW: 800,
    maxW: 1800,
    doorSystemId: "open",
    isOpenFront: true,
    shelvesPerBay: 4,
    drawersHeights: [280, 280],
    ledEnabled: true,
  },
  {
    templateId: "tpl_ws_ct_clinic_sterile_1200",
    domain: "contract",
    subGroup: "healthcare",
    worldStandardCode: "DIN 13080 · Medikal Hijyenik",
    familyId: "fam_workspace_contract",
    category: "hospitality_retail",
    name: "Klinik / Medikal Steril Evye & Sarf Malzeme Ünitesi",
    description: "1200×860×580mm antibakteriyel kompakt tezgâhlı, temassız çöp ve medikal çekmece modülü",
    w: 1200,
    h: 820,
    d: 580,
    minW: 900,
    maxW: 1800,
    baysCount: 2,
    plinth: 100,
    doorSystemId: "hinged_single",
    drawersHeights: [140, 264],
    hasSiphonCutout: true,
    specialFitting: "waste_bin",
    countertopMaterialId: "mat_quartz_calacatta",
    bodyMaterialId: "mat_melamine_white",
    doorMaterialId: "mat_melamine_white",
  },
];

export const WORLD_STANDARD_MODULE_TEMPLATES: V4ModuleTemplateDefinition[] =
  WORLD_STANDARD_SEEDS.map(buildWorldStandardTemplate);

export function getTemplateWorldStandardBadge(templateId: string): string | null {
  const meta = WORLD_STANDARD_TEMPLATE_METADATA.get(templateId);
  if (meta) return meta.worldStandardCode;
  if (templateId.startsWith("tpl_kb_") || templateId.startsWith("tpl_kw_") || templateId.startsWith("tpl_kt_")) {
    return "EN 14749 · ISO 3055";
  }
  if (templateId.startsWith("tpl_wd_")) {
    return "EN 14749 · System-32";
  }
  if (templateId.startsWith("v5_")) {
    return "Birim Özel Koleksiyon";
  }
  return null;
}
