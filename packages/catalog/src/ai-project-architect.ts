import {
  DOOR_SURFACE_PRESET_TEMPLATES,
  alignModuleShelvesToSystem32,
  applyModuleTargetDoorCount,
  createInitialProject,
  evaluateUnifiedEngineeringModel,
  roundMm,
  type CncRouterBitProfileId,
  type DesignProject,
  type DoorCrossSectionProfile,
  type DoorSurfaceMillingZone,
  type DoorSystemId,
  type HandleCategory,
  type ModuleInstance,
  type SceneObjectInstance,
  type WallDefinition,
} from "@birim/core";
import { getV4TemplateById, V4_MODULE_TEMPLATES } from "./v4-module-taxonomy";
import { createSceneObjectInstanceFromCatalog } from "./v5-scene-object-catalog";

export type AiArchitectDomain =
  | "kitchen"
  | "wardrobe"
  | "bathroom"
  | "living"
  | "entryway"
  | "contract";

export type AiArchitectActionMode = "create_scene" | "modify_existing" | "append_modules";

export interface AiProjectContextDigest {
  projectName: string;
  wallCount: number;
  primaryWallLengthMm: number;
  secondaryWallLengthMm?: number;
  ceilingHeightMm: number;
  layoutShape: "linear" | "l_shape" | "u_shape";
  mainModuleCount: number;
  occupiedMainWallMm: number;
  remainingMainWallGapMm: number;
  dominantDomain: AiArchitectDomain;
  activeBodyMaterialId: string;
  activeDoorMaterialId: string;
  obstacleSummaryTr: string[];
  moduleSummaryLinesTr: string[];
  engineeringWarningCount: number;
  contextNarrativeTr: string;
}

export interface AiArchitectIntent {
  mode: AiArchitectActionMode;
  domain: AiArchitectDomain;
  layoutShape: "linear" | "l_shape" | "u_shape";
  hasIsland: boolean;
  targetMainWallMm: number;
  targetSideWallMm: number;
  targetCeilingMm: number;
  customTallHeightMm?: number;
  explicitDoorCount?: number;
  bodyMaterialId: string;
  doorMaterialId: string;
  countertopMaterialId: string;
  doorProfile: DoorCrossSectionProfile;
  surfacePresetId?: string;
  routerBitId?: CncRouterBitProfileId;
  doorSystemOverride?: DoorSystemId;
  handleCategory: HandleCategory;
  ledEnabled: boolean;
  joineryMiter45: boolean;
  requestedFeatures: string[];
  explanationStepsTr: string[];
}

export interface AiArchitectBlueprintResult {
  intent: AiArchitectIntent;
  contextBefore: AiProjectContextDigest;
  project: DesignProject;
  addedOrUpdatedModulesCount: number;
  engineeringIssuesCount: number;
  summaryTitleTr: string;
  explanationBulletsTr: string[];
  providerUsed: "deterministic_parametric" | "gemini_hybrid";
}

export interface AiArchitectSamplePrompt {
  id: string;
  badge: string;
  titleTr: string;
  promptTr: string;
}

export const AI_ARCHITECT_SAMPLE_PROMPTS: readonly AiArchitectSamplePrompt[] = [
  {
    id: "prompt_chef_kitchen_island",
    badge: "Mutfak + Ada",
    titleTr: "360 cm Şef Mutfağı + Şelale Ada",
    promptTr:
      "360 cm duvara antrasit gövdeli, doğal meşe kapaklı, solda buzdolabı ve fırın kulesi, ortada evye, bulaşık makinesi ve 3 çekmeceli ocak dolabı, üstte kalkar kapaklı dolapları ve ortada 180 cm Calacatta şelale adası olan modern mutfak oluştur.",
  },
  {
    id: "prompt_l_kitchen_coffee",
    badge: "L-Mutfak",
    titleTr: "400×280 cm L Tipi Köşe & Kahve Garajlı Mutfak",
    promptTr:
      "Ana duvar 400 cm, sol duvar 280 cm L tipi kaşmir lake mutfak oluştur. Köşede LeMans mekanizması, sağda kiler ve fırın kulesi, tezgahta tambur kapaklı kahve garajı, kulpsuz J-kulp ve gizli LED aydınlatma olsun.",
  },
  {
    id: "prompt_sliding_wardrobe_280",
    badge: "Gardırop",
    titleTr: "280 cm Koplanar Sürgülü & Pantolonluklu Gardırop",
    promptTr:
      "280 cm genişliğinde, 220 cm yüksekliğinde ceviz gövdeli, kaşmir ipek mat kapaklı sürgülü gardırop oluştur; içinde pantolonluk, iç çekmeceler ve 3000K LED askılık olsun.",
  },
  {
    id: "prompt_walkin_closet_island",
    badge: "Giyinme Odası",
    titleTr: "360 cm Walk-In Giyinme Odası + Takı Adası",
    promptTr:
      "360 cm duvara açık meşe walk-in giyinme odası ve ortada cam üstlü mücevher/takı adası oluştur; füme cam vitrin, çanta rafları, ayakkabılık ve asansörlü askılık ekle.",
  },
  {
    id: "prompt_bathroom_laundry",
    badge: "Banyo & Çamaşır",
    titleTr: "240 cm Çift Lavabo + Çamaşır/Kurutma Kulesi",
    promptTr:
      "240 cm banyo duvarına 140 cm asma çift lavabo dolabı, üstüne LED aynalı dolap ve yanına çamaşır-kurutma makinesi boy kulesi ile kirli sepetli boy dolap oluştur.",
  },
  {
    id: "prompt_living_tv_library",
    badge: "Salon & TV",
    titleTr: "380 cm Akustik Çıtalı TV & LED Kütüphane Duvarı",
    promptTr:
      "380 cm salon duvarına ceviz 45 derece gönye birleşimli akustik çıtalı TV konsolu ve iki yanına LED raflı vitrin kitaplık üniteleri oluştur.",
  },
  {
    id: "prompt_hotel_suite_ffe",
    badge: "5★ Otel FF&E",
    titleTr: "300 cm Otel Odası Minibar, Valizlik & Gardırop",
    promptTr:
      "300 cm otel odası duvarına minibar, kasa ve valizlik nişli ünite ile meşe kaplamalı 2 kapaklı gardırop ve çalışma nişi oluştur.",
  },
  {
    id: "prompt_modify_current_scene",
    badge: "Sahneyi Düzenle",
    titleTr: "Mevcut Sahneyi Ceviz + Çıtalı CNC Kesite Dönüştür",
    promptTr:
      "Mevcut projedeki tüm dolapların kapaklarını Amerikan ceviz yap, kapak yüzeyine R6 oluklu çıta CNC kesiti uygula ve gizli LED aydınlatmayı aç.",
  },
];

/**
 * Inspects the active DesignProject and produces a human- and LLM-readable architectural digest.
 */
export function summarizeLiveProjectContext(project: DesignProject): AiProjectContextDigest {
  const walls = project.space?.walls || [];
  const mainWall = walls[0];
  const sideWall = walls[1];
  const mainW = mainWall?.length || 3600;
  const ceilH = project.space?.ceilingHeight || mainWall?.height || 2600;
  const layoutShape: "linear" | "l_shape" | "u_shape" =
    walls.length >= 3 ? "u_shape" : walls.length === 2 ? "l_shape" : "linear";

  const mainModules = (project.modules || []).filter((m) => m.category !== "complementary");
  const occupiedMainWallMm = mainModules.reduce((mx, m) => {
    const rot = Math.abs((((m.rotation?.y ?? 0) % 360) + 360) % 360);
    if (rot > 15 || m.position.y >= 1000 || m.position.z > 900) return mx;
    return Math.max(mx, roundMm(m.position.x + m.dimensions.width, 0));
  }, 0);
  const remainingMainWallGapMm = Math.max(0, mainW - occupiedMainWallMm);

  const firstMod = mainModules[0];
  const cat = firstMod?.category || "wardrobe";
  const dominantDomain: AiArchitectDomain = cat.startsWith("kitchen")
    ? "kitchen"
    : cat === "bathroom_vanity" || cat === "bathroom_tall" || cat === "laundry_utility"
    ? "bathroom"
    : cat === "entryway_mudroom"
    ? "entryway"
    : cat === "living_media"
    ? "living"
    : cat === "office_workspace" || cat === "hospitality_retail"
    ? "contract"
    : "wardrobe";

  const activeBodyMaterialId = firstMod?.carcass?.bodyMaterialId || "mat_melamine_white";
  const activeDoorMaterialId = firstMod?.carcass?.doorMaterialId || "mat_lacquer_cashmere";

  const obstacles = [
    ...(project.space?.elements || []),
    ...walls.flatMap((w) => w.elements || []),
  ];
  const obstacleSummaryTr = obstacles.map(
    (o) => `${o.name} (${o.dimensions.width}×${o.dimensions.height}mm @ X=${o.position.x}mm)`
  );

  const moduleSummaryLinesTr = mainModules.slice(0, 8).map(
    (m) =>
      `${m.name}: ${m.dimensions.width}×${m.dimensions.height}×${m.dimensions.depth}mm (${m.bays.length} bölme)`
  );

  let engineeringWarningCount = 0;
  try {
    const rep = evaluateUnifiedEngineeringModel(project);
    engineeringWarningCount = rep.findings.filter(
      (f) => f.severity === "error" || f.severity === "warning"
    ).length;
  } catch {
    engineeringWarningCount = 0;
  }

  const shapeTr =
    layoutShape === "u_shape" ? "U-Tipi (3 Duvar)" : layoutShape === "l_shape" ? "L-Tipi (2 Duvar)" : "Düz Tek Duvar";
  const contextNarrativeTr = `${shapeTr} oda (${mainW}mm ana duvar${
    sideWall ? ` + ${sideWall.length}mm yan duvar` : ""
  }, tavan ${ceilH}mm) · Sahnedeki ${mainModules.length} ana modül ${occupiedMainWallMm}mm alanı kaplıyor (${remainingMainWallGapMm}mm boş alan mevcut).`;

  return {
    projectName: project.name || "Birim Tasarım Projesi",
    wallCount: Math.max(1, walls.length),
    primaryWallLengthMm: mainW,
    secondaryWallLengthMm: sideWall?.length,
    ceilingHeightMm: ceilH,
    layoutShape,
    mainModuleCount: mainModules.length,
    occupiedMainWallMm,
    remainingMainWallGapMm,
    dominantDomain,
    activeBodyMaterialId,
    activeDoorMaterialId,
    obstacleSummaryTr,
    moduleSummaryLinesTr,
    engineeringWarningCount,
    contextNarrativeTr,
  };
}

function parseLengthMentionsMm(raw: string): number[] {
  const results: number[] = [];
  const norm = raw.toLowerCase().replace(/,/g, ".");
  // Match e.g. "400x280 cm", "360 cm", "3.6 m", "2800 mm", "80'lik"
  const pairMatch = norm.match(/(\d{2,4})\s*[x×]\s*(\d{2,4})\s*(cm|mm)?/);
  if (pairMatch) {
    const u = pairMatch[3] || (Number(pairMatch[1]) <= 900 ? "cm" : "mm");
    const mult = u === "cm" ? 10 : 1;
    results.push(Number(pairMatch[1]) * mult, Number(pairMatch[2]) * mult);
  }

  const regex = /(\d+(?:\.\d+)?)\s*(cm|mm|metre|mt|m\b)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(norm)) !== null) {
    const val = Number(m[1]);
    const unit = m[2];
    const mm =
      unit === "mm"
        ? Math.round(val)
        : unit === "cm"
        ? Math.round(val * 10)
        : Math.round(val * 1000);
    if (mm >= 1200 && mm <= 9500 && !results.includes(mm)) {
      results.push(mm);
    }
  }
  return results;
}

/**
 * Parses natural-language Turkish/English prompts into a structured parametric blueprint intent.
 */
export function parseArchitecturalPromptIntent(
  promptText: string,
  currentProject: DesignProject
): AiArchitectIntent {
  const ctx = summarizeLiveProjectContext(currentProject);
  const t = promptText.toLowerCase();

  // 1. Action mode: modify existing vs append vs create fresh scene
  const isModify =
    (t.includes("mevcut") ||
      t.includes("sahnedeki") ||
      t.includes("tüm dolapların") ||
      t.includes("kapaklarını") ||
      t.includes("rengini")) &&
    !t.includes("mutfak oluştur") &&
    !t.includes("gardırop oluştur") &&
    !t.includes("odası oluştur");

  const isAppend =
    !isModify &&
    (t.includes("yanına ekle") || t.includes("boşluğa ekle") || t.includes("ilave et"));

  const mode: AiArchitectActionMode = isModify
    ? "modify_existing"
    : isAppend
    ? "append_modules"
    : "create_scene";

  // 2. Domain detection
  let domain: AiArchitectDomain = ctx.dominantDomain;
  if (
    t.includes("mutfak") ||
    t.includes("evye") ||
    t.includes("ocak") ||
    t.includes("bulaşık") ||
    t.includes("fırın") ||
    t.includes("kiler") ||
    t.includes("ada") && t.includes("şelale")
  ) {
    domain = "kitchen";
  } else if (
    t.includes("banyo") ||
    t.includes("lavabo") ||
    t.includes("çamaşır") ||
    t.includes("kurutma") ||
    t.includes("klozet")
  ) {
    domain = "bathroom";
  } else if (t.includes("vestiyer") || t.includes("portmanto") || t.includes("antre")) {
    domain = "entryway";
  } else if (
    t.includes("tv") ||
    t.includes("medya") ||
    t.includes("salon") ||
    t.includes("kitaplık") ||
    t.includes("kütüphane") ||
    t.includes("konsol")
  ) {
    domain = "living";
  } else if (
    t.includes("otel") ||
    t.includes("minibar") ||
    t.includes("valizlik") ||
    t.includes("ofis") ||
    t.includes("kredenza") ||
    t.includes("klinik") ||
    t.includes("mağaza")
  ) {
    domain = "contract";
  } else if (
    t.includes("gardırop") ||
    t.includes("gardirop") ||
    t.includes("giyinme") ||
    t.includes("elbise") ||
    t.includes("pantolonluk") ||
    t.includes("dolap")
  ) {
    domain = "wardrobe";
  }

  // 3. Room layout shape & wall dimensions
  const layoutShape: "linear" | "l_shape" | "u_shape" =
    /\bu[\s-]*tipi\b|\b3\s*duvar/.test(t)
      ? "u_shape"
      : /\bl[\s-]*tipi\b|\bl\s+mutfak|\bköşe\s+mutfak|\biki\s+duvar|\bsol\s+duvar/.test(t)
      ? "l_shape"
      : mode === "modify_existing"
      ? ctx.layoutShape
      : "linear";

  const hasIsland =
    t.includes("ada") ||
    t.includes("şelale") ||
    t.includes("yarımada") ||
    t.includes("takı adası") ||
    t.includes("mücevher adası");

  const wallLengths = parseLengthMentionsMm(promptText);
  // Separate height mentions like "240 cm yüksekliğinde"
  const doorCountMatch = t.match(/(\d{1,2})\s*kapak(?:lı|li)?/);
  const explicitDoorCount = doorCountMatch ? Math.max(1, Math.min(10, Number(doorCountMatch[1]))) : undefined;
  const heightMatch = t.match(/(\d{3,4})\s*(cm|mm)\s*(?:yükseklik|yüksekliğinde|boyunda|boy)/);
  const parsedTallHeightMm = heightMatch
    ? Math.max(
        1800,
        Math.min(
          2800,
          heightMatch[2] === "cm" ? Number(heightMatch[1]) * 10 : Number(heightMatch[1])
        )
      )
    : undefined;

  const filteredWidths = wallLengths.filter((w) => w !== parsedTallHeightMm);
  const defaultWallW =
    domain === "kitchen"
      ? 3600
      : domain === "bathroom"
      ? 2400
      : domain === "entryway"
      ? 2200
      : 3000;
  const targetMainWallMm = Math.max(
    1400,
    Math.min(7200, filteredWidths[0] || (mode !== "create_scene" ? ctx.primaryWallLengthMm : defaultWallW))
  );
  const targetSideWallMm = Math.max(
    1600,
    Math.min(5400, filteredWidths[1] || 2600)
  );
  const targetCeilingMm = Math.max(
    ctx.ceilingHeightMm || 2600,
    (parsedTallHeightMm || 2200) + 250
  );

  // 4. Material selection (body, door, countertop)
  let bodyMaterialId = mode === "modify_existing" ? ctx.activeBodyMaterialId : "mat_melamine_white";
  let doorMaterialId = mode === "modify_existing" ? ctx.activeDoorMaterialId : "mat_lacquer_cashmere";
  let countertopMaterialId = "mat_quartz_calacatta";

  if (t.includes("antrasit gövde") || t.includes("füme gövde") || t.includes("koyu gövde")) {
    bodyMaterialId = "mat_melamine_anthracite";
  } else if (t.includes("ceviz gövde")) {
    bodyMaterialId = "mat_veneer_walnut";
  } else if (t.includes("meşe gövde") || t.includes("açık meşe")) {
    bodyMaterialId = "mat_veneer_oak";
  } else if (t.includes("kaşmir gövde")) {
    bodyMaterialId = "mat_melamine_cashmere";
  }

  if (t.includes("ceviz")) {
    doorMaterialId = "mat_veneer_walnut";
    if (!t.includes("gövde")) bodyMaterialId = "mat_melamine_anthracite";
  } else if (t.includes("meşe")) {
    doorMaterialId = "mat_veneer_oak";
  } else if (t.includes("adaçayı") || t.includes("yeşil")) {
    doorMaterialId = "mat_lacquer_sage";
  } else if (t.includes("antrasit kapak") || (t.includes("antrasit") && !t.includes("antrasit gövde"))) {
    doorMaterialId = "mat_melamine_anthracite";
  } else if (t.includes("beyaz") || t.includes("krem")) {
    doorMaterialId = "mat_lacquer_cream";
  } else if (t.includes("füme cam") || t.includes("cam kapak")) {
    doorMaterialId = "mat_smoked_glass";
  } else if (t.includes("kaşmir")) {
    doorMaterialId = "mat_lacquer_cashmere";
  }

  if (t.includes("siyah taş") || t.includes("antrasit tezgah") || t.includes("kompakt")) {
    countertopMaterialId = "mat_compact_anthracite";
  } else if (t.includes("ahşap tezgah") || t.includes("masif tezgah")) {
    countertopMaterialId = "mat_veneer_oak";
  }

  // 5. Door profile, CNC router bit & handle system
  let doorProfile: DoorCrossSectionProfile = "flat_slab";
  let surfacePresetId: string | undefined;
  let routerBitId: CncRouterBitProfileId | undefined;
  let handleCategory: HandleCategory =
    domain === "kitchen" || domain === "bathroom" ? "j_pull" : "bar_handle";
  let doorSystemOverride: DoorSystemId | undefined;

  if (t.includes("çıtalı") || t.includes("oluklu") || t.includes("akustik") || t.includes("fluted")) {
    doorProfile = "fluted_ribbed";
    surfacePresetId = "preset_add_fluted_slats";
    routerBitId = "bit_ball_r6_d12";
  } else if (t.includes("s-profil") || t.includes("klasik") || t.includes("ogee")) {
    doorProfile = "custom_cad_profile";
    surfacePresetId = "preset_add_ogee_frame";
    routerBitId = "bit_ogee_r4_d22";
  } else if (t.includes("çukur") || t.includes("kaşık") || t.includes("kapsül oyuk")) {
    doorProfile = "cove_arch";
    surfacePresetId = "preset_add_cove_dish";
    routerBitId = "bit_cove_r8_d20";
  } else if (t.includes("shaker") || t.includes("göbekli") || t.includes("girinti") || t.includes("çerçeveli")) {
    doorProfile = "shaker_frame";
    surfacePresetId = "preset_add_recess_pocket";
    routerBitId = "bit_flat_d10";
  } else if (t.includes("j-kulp") || t.includes("kulpsuz")) {
    doorProfile = "j_pull_bevel";
    handleCategory = "j_pull";
    routerBitId = "bit_jpull_d28";
  }

  if (t.includes("bas-aç") || t.includes("push")) {
    handleCategory = "handleless_plain";
  }
  if (t.includes("koplanar")) {
    doorSystemOverride = "sliding_coplanar";
  } else if (t.includes("sürgü")) {
    doorSystemOverride = "sliding_top_hung";
  }

  const ledEnabled =
    t.includes("led") ||
    t.includes("aydınlatma") ||
    t.includes("ışık") ||
    t.includes("vitrin") ||
    domain === "bathroom";
  const joineryMiter45 = t.includes("45 derece") || t.includes("gönye");

  // 6. Requested functional elements
  const featureKeywords: Array<[string, string]> = [
    ["fridge", "buzdolabı"],
    ["oven_tower", "fırın"],
    ["pantry", "kiler"],
    ["sink", "evye"],
    ["dishwasher", "bulaşık"],
    ["cooktop_drawers", "ocak"],
    ["drawers", "çekmece"],
    ["lift_wall", "kalkar"],
    ["coffee_garage", "kahve"],
    ["wine", "şarap"],
    ["lemans_corner", "lemans"],
    ["trouser", "pantolon"],
    ["shoe", "ayakkabı"],
    ["wardrobe_lift", "asansör"],
    ["glass_showcase", "vitrin"],
    ["jewelry_island", "takı"],
    ["walkin", "giyinme"],
    ["washer_tower", "çamaşır"],
    ["double_vanity", "çift lavabo"],
    ["mirror_cabinet", "aynalı"],
    ["minibar", "minibar"],
  ];
  const requestedFeatures = featureKeywords
    .filter(([, kw]) => t.includes(kw))
    .map(([code]) => code);

  const explanationStepsTr = [
    `Hedef Alan & Yerleşim: ${domain.toUpperCase()} · ${
      layoutShape === "l_shape"
        ? `L-Tipi (${targetMainWallMm}×${targetSideWallMm} mm)`
        : layoutShape === "u_shape"
        ? `U-Tipi (${targetMainWallMm}×${targetSideWallMm} mm)`
        : `Düz Duvar (${targetMainWallMm} mm)`
    }${hasIsland ? " + Orta Ada" : ""}`,
    `Malzeme & Yüzey Eşleşmesi: Gövde ${bodyMaterialId.replace("mat_", "")}, Kapak ${doorMaterialId.replace(
      "mat_",
      ""
    )}${surfacePresetId ? `, CNC Bıçak Kesiti (${routerBitId})` : ""}`,
  ];

  return {
    mode,
    domain,
    layoutShape,
    hasIsland,
    targetMainWallMm,
    targetSideWallMm,
    targetCeilingMm,
    customTallHeightMm: parsedTallHeightMm,
    explicitDoorCount,
    bodyMaterialId,
    doorMaterialId,
    countertopMaterialId,
    doorProfile,
    surfacePresetId,
    routerBitId,
    doorSystemOverride,
    handleCategory,
    ledEnabled,
    joineryMiter45,
    requestedFeatures,
    explanationStepsTr,
  };
}

function instantiateHarmonizedModule(
  templateId: string,
  instanceId: string,
  widthOverrideMm: number | undefined,
  intent: AiArchitectIntent,
  surfaceZones?: DoorSurfaceMillingZone[]
): ModuleInstance {
  const tpl =
    getV4TemplateById(templateId) ||
    V4_MODULE_TEMPLATES.find((t) => t.templateId === templateId) ||
    V4_MODULE_TEMPLATES[0];
  const mod = tpl.createInstance(instanceId);

  if (widthOverrideMm && widthOverrideMm >= 150) {
    mod.dimensions.width = Math.round(widthOverrideMm);
  }
  if (
    intent.customTallHeightMm &&
    mod.dimensions.height >= 1800 &&
    mod.position.y === 0
  ) {
    mod.dimensions.height = intent.customTallHeightMm;
  }

  mod.carcass.bodyMaterialId = intent.bodyMaterialId;
  const jPullSafeDoorMat =
    intent.handleCategory === "j_pull" &&
    ![
      "mat_lacquer_cream",
      "mat_lacquer_cashmere",
      "mat_lacquer_sage",
      "mat_veneer_oak",
      "mat_veneer_walnut",
    ].includes(intent.doorMaterialId)
      ? "mat_lacquer_cashmere"
      : intent.doorMaterialId;
  if (mod.carcass.doorMaterialId !== "mat_smoked_glass") {
    mod.carcass.doorMaterialId = jPullSafeDoorMat;
  }
  if (intent.handleCategory === "j_pull") {
    mod.carcass.doorThickness = 22;
  }
  // EN 14749: confirm wall/floor anti-tip anchoring for all AI-engineered cabinetry (tall, wall-hung, heavy-drawer bases & islands)
  mod.carcass.wallAnchored = true;
  if (templateId.includes("island") || templateId.includes("peninsula") || mod.category === "kitchen_island") {
    mod.carcass.floorAnchored = true;
  }
  mod.carcass.countertopMaterialId = intent.countertopMaterialId;
  if (intent.joineryMiter45) {
    mod.carcass.carcassJoineryTopology = "miter_45";
  }
  if (intent.ledEnabled) {
    mod.carcass.ledLightingEnabled = true;
    mod.carcass.ledColorTempK = 3000;
    mod.carcass.ledPlacementMode = "shelf_underside";
  }
  if (intent.doorProfile !== "flat_slab") {
    mod.carcass.crossSectionProfile = intent.doorProfile;
    mod.carcass.drawerFrontProfile = intent.doorProfile;
  }
  if (surfaceZones && surfaceZones.length > 0) {
    mod.carcass.surfaceMillingZones = surfaceZones.map((z) => ({ ...z }));
    mod.carcass.activeRouterBitId = intent.routerBitId;
  }

  mod.bays = mod.bays.map((b) => ({
    ...b,
    door: {
      ...b.door,
      doorMaterialId:
        b.door.doorMaterialId === "mat_smoked_glass"
          ? "mat_smoked_glass"
          : jPullSafeDoorMat,
      doorThicknessMm:
        intent.handleCategory === "j_pull" ? 22 : b.door.doorThicknessMm,
      handleCategory:
        b.door.type === "open" && (!b.drawers || b.drawers.length === 0)
          ? "handleless_plain"
          : intent.handleCategory,
      handleProfileId:
        b.door.type === "open" && (!b.drawers || b.drawers.length === 0)
          ? "hnd_none"
          : intent.handleCategory === "j_pull"
          ? "hnd_j_pull"
          : intent.handleCategory === "gola_profile"
          ? "hnd_gola_profile"
          : intent.handleCategory === "handleless_plain"
          ? "hnd_none"
          : "hnd_bar_160",
      crossSectionProfile:
        b.door.isGlassFramed || b.door.doorMaterialId === "mat_smoked_glass"
          ? b.door.crossSectionProfile
          : intent.doorProfile,
      surfaceMillingZones:
        surfaceZones && surfaceZones.length > 0 && b.door.type !== "open"
          ? surfaceZones.map((z) => ({ ...z }))
          : b.door.surfaceMillingZones,
      activeRouterBitId: intent.routerBitId ?? b.door.activeRouterBitId,
    },
  }));

  // Uniform European / DIN 68901 kitchen depth & datum standardization (zero jagged front steps!)
  if (mod.category === "kitchen_tall") {
    mod.dimensions.depth = 580;
    if (!intent.customTallHeightMm) mod.dimensions.height = 2150;
    mod.carcass.plinthHeight = 100;
  } else if (mod.category === "kitchen_base" && !mod.isCorner) {
    mod.dimensions.depth = 580;
    mod.dimensions.height = 820;
    mod.carcass.plinthHeight = 100;
  } else if (mod.category === "kitchen_wall" && !mod.isCorner) {
    mod.dimensions.depth = 350;
    if (mod.dimensions.height >= 600) mod.dimensions.height = 720;
  }

  // Keep oven/microwave appliance niches unobstructed by a full front wooden door so 3D built-in appliances are visible
  if (
    templateId === "tpl_kt_05_oven_microwave_tower" ||
    templateId === "tpl_kt_04_oven_tower" ||
    templateId === "tpl_kb_09_oven_housing"
  ) {
    mod.bays = mod.bays.map((b) => ({
      ...b,
      door: {
        ...b.door,
        type: "open",
        doorSystemId: "open",
        handleCategory: "handleless_plain",
      },
    }));
  }

  alignModuleShelvesToSystem32(mod);
  return mod;
}

/**
 * Synthesizes a complete, System-32 & datum-harmonized DesignProject (or mutates the active scene)
 * from a parsed AiArchitectIntent.
 */
export function synthesizeProjectFromAiIntent(
  intent: AiArchitectIntent,
  currentProject: DesignProject,
  providerUsed: "deterministic_parametric" | "gemini_hybrid" = "deterministic_parametric"
): AiArchitectBlueprintResult {
  const contextBefore = summarizeLiveProjectContext(currentProject);
  const presetObj = intent.surfacePresetId
    ? DOOR_SURFACE_PRESET_TEMPLATES.find((p) => p.id === intent.surfacePresetId)
    : undefined;
  const builtSurfaceZones = presetObj ? presetObj.buildZones(600, 720, 18) : undefined;

  // MODE A: MODIFY EXISTING SCENE IN PLACE
  if (intent.mode === "modify_existing" && currentProject.modules.length > 0) {
    const nextProj: DesignProject = structuredClone(currentProject);
    nextProj.updatedAt = new Date().toISOString();
    let updatedCount = 0;

    nextProj.modules = nextProj.modules.map((m) => {
      if (m.category === "complementary") {
        if (m.complementaryRole === "countertop" || m.complementaryRole === "waterfall_edge") {
          m.carcass.bodyMaterialId = intent.countertopMaterialId;
        }
        return m;
      }
      updatedCount++;
      m.carcass.bodyMaterialId = intent.bodyMaterialId;
      m.carcass.doorMaterialId = intent.doorMaterialId;
      if (intent.customTallHeightMm && m.dimensions.height >= 1800) {
        m.dimensions.height = intent.customTallHeightMm;
      }
      if (intent.ledEnabled) {
        m.carcass.ledLightingEnabled = true;
        m.carcass.ledColorTempK = 3000;
      }
      if (intent.doorProfile !== "flat_slab") {
        m.carcass.crossSectionProfile = intent.doorProfile;
        m.carcass.drawerFrontProfile = intent.doorProfile;
      }
      if (builtSurfaceZones) {
        m.carcass.surfaceMillingZones = builtSurfaceZones.map((z) => ({ ...z }));
        m.carcass.activeRouterBitId = intent.routerBitId;
      }
      m.bays = m.bays.map((b) => ({
        ...b,
        door: {
          ...b.door,
          doorMaterialId: intent.doorMaterialId,
          crossSectionProfile: intent.doorProfile !== "flat_slab" ? intent.doorProfile : b.door.crossSectionProfile,
          surfaceMillingZones: builtSurfaceZones
            ? builtSurfaceZones.map((z) => ({ ...z }))
            : b.door.surfaceMillingZones,
          activeRouterBitId: intent.routerBitId ?? b.door.activeRouterBitId,
        },
      }));
      alignModuleShelvesToSystem32(m);
      return m;
    });

    const eng = evaluateUnifiedEngineeringModel(nextProj);
    return {
      intent,
      contextBefore,
      project: nextProj,
      addedOrUpdatedModulesCount: updatedCount,
      engineeringIssuesCount: eng.findings.filter((f) => f.severity === "error").length,
      summaryTitleTr: `Mevcut Sahnedeki ${updatedCount} Modül Güncellendi`,
      explanationBulletsTr: [
        `Mevcut modül yerleşimi korunarak ${updatedCount} ana üniteye yeni malzeme ve kapak yüzeyi uygulandı.`,
        ...intent.explanationStepsTr,
      ],
      providerUsed,
    };
  }

  // MODE B: CREATE COMPLETE ARCHITECTURAL SCENE FROM SCRATCH
  const baseProj = createInitialProject();
  const mainW = intent.targetMainWallMm;
  const sideW = intent.targetSideWallMm;
  const ceilH = intent.targetCeilingMm;

  const walls: WallDefinition[] = [
    {
      id: "wall_main",
      name: "Ana Duvar",
      length: mainW,
      height: ceilH,
      thickness: 150,
      position: { x: 0, y: 0, z: 0 },
      rotationY: 0,
      elements: [],
    },
  ];
  if (intent.layoutShape === "l_shape" || intent.layoutShape === "u_shape") {
    walls.push({
      id: "wall_left",
      name: "Sol Yan Duvar",
      length: sideW,
      height: ceilH,
      thickness: 150,
      position: { x: 0, y: 0, z: 0 },
      rotationY: 90,
      elements: [],
    });
  }
  if (intent.layoutShape === "u_shape") {
    walls.push({
      id: "wall_right",
      name: "Sağ Yan Duvar",
      length: sideW,
      height: ceilH,
      thickness: 150,
      position: { x: mainW, y: 0, z: 0 },
      rotationY: 270,
      elements: [],
    });
  }

  baseProj.space.walls = walls;
  baseProj.space.ceilingHeight = ceilH;
  baseProj.space.elements = [];
  baseProj.space.skirtingConfig = { enabled: false, heightMm: 0, thicknessMm: 0 };
  (baseProj.space as typeof baseProj.space & { wizardCleanRoom?: boolean }).wizardCleanRoom = true;
  if (intent.domain === "kitchen") {
    baseProj.space.type =
      intent.layoutShape === "l_shape"
        ? "kitchen_l"
        : intent.layoutShape === "u_shape"
        ? "kitchen_u"
        : "kitchen_straight";
  } else if (intent.domain === "bathroom") {
    baseProj.space.type = "bathroom";
  } else if (intent.domain === "living" || intent.domain === "entryway") {
    baseProj.space.type = "living_room";
  }

  const modules: ModuleInstance[] = [];
  const sceneObjects: SceneObjectInstance[] = [];
  let seq = 1;
  const nextId = (prefix: string) => `${prefix}_ai_${seq++}`;

  if (intent.domain === "kitchen") {
    baseProj.name = `AI Mutfak Projesi (${Math.round(mainW / 10)} cm)`;
    let cursorX = 0;

    // 1. Optional L-Corner at x=0 (900x900mm)
    if (intent.layoutShape !== "linear" && mainW >= 2400) {
      const cornerTid = intent.requestedFeatures.includes("lemans_corner")
        ? "tpl_ws_kb_magic_corner_1100"
        : "tpl_kb_14_l_corner";
      const cw = cornerTid === "tpl_ws_kb_magic_corner_1100" ? 1050 : 900;
      const cMod = instantiateHarmonizedModule(cornerTid, nextId("kb_corner"), cw, intent, builtSurfaceZones);
      cMod.position = { x: 0, y: 0, z: 0 };
      modules.push(cMod);
      cursorX += cw;

      // Side-wall modules along left wall (rotationY = 90)
      let sideCursorZ = 950;
      while (sideCursorZ + 600 <= sideW) {
        const remSide = sideW - sideCursorZ;
        const sw = remSide >= 800 && remSide < 1200 ? remSide : Math.min(800, remSide);
        const sideMod = instantiateHarmonizedModule(
          sideCursorZ === 950 ? "tpl_kb_05_three_drawers" : "tpl_kb_02_double_door",
          nextId("kb_side"),
          sw,
          intent,
          builtSurfaceZones
        );
        sideMod.position = { x: 0, y: 0, z: sideCursorZ };
        sideMod.rotation = { x: 0, y: 90, z: 0 };
        modules.push(sideMod);
        sideCursorZ += sw;
      }
    }

    // 2. Reserve Tall Columns (Fridge + Oven/MW + Optional Pantry) at left or right end
    const tallSpecs: Array<{ tid: string; w: number }> = [];
    if (mainW - cursorX >= 2400) {
      tallSpecs.push({ tid: "tpl_kt_06_builtin_fridge", w: 600 });
    }
    if (mainW - cursorX >= 3000) {
      tallSpecs.push({ tid: "tpl_kt_05_oven_microwave_tower", w: 600 });
    }
    if (
      (intent.requestedFeatures.includes("pantry") || intent.requestedFeatures.includes("wine") || mainW - cursorX >= 4200) &&
      mainW - cursorX >= 3600
    ) {
      tallSpecs.push({
        tid: intent.requestedFeatures.includes("wine")
          ? "tpl_ws_kt_wine_column_600"
          : "tpl_kt_03_pantry_internal_drawers",
        w: 600,
      });
    }

    // If linear, place tall columns cleanly on the left (`x = 0..tallSpan`), otherwise on the right end!
    const tallTotalW = tallSpecs.reduce((s, x) => s + x.w, 0);
    const placeTallsLeft = intent.layoutShape === "linear";
    if (placeTallsLeft) {
      for (const ts of tallSpecs) {
        const tm = instantiateHarmonizedModule(ts.tid, nextId("kt"), ts.w, intent, builtSurfaceZones);
        tm.position = { x: cursorX, y: 0, z: 0 };
        modules.push(tm);
        if (ts.tid === "tpl_kt_05_oven_microwave_tower" || ts.tid === "tpl_kt_04_oven_tower") {
          const fullTallH = tm.dimensions.height;
          if (ts.tid === "tpl_kt_05_oven_microwave_tower" && fullTallH >= 2000) {
            tm.dimensions.height = 1660;
            const topCupboard = instantiateHarmonizedModule(
              "tpl_kw_05_lift_stay_single",
              nextId("kt_top"),
              ts.w,
              intent,
              builtSurfaceZones
            );
            topCupboard.name = "Fırın Kulesi Üst Dolabı";
            topCupboard.templateId = "tpl_kt_12_custom_tall";
            topCupboard.category = "kitchen_tall";
            topCupboard.carcass.plinthHeight = 0;
            topCupboard.dimensions.height = fullTallH - 1660;
            topCupboard.dimensions.depth = 580;
            topCupboard.position = { x: cursorX, y: 1660, z: 0 };
            modules.push(topCupboard);
          }
          const ovenObj = createSceneObjectInstanceFromCatalog("obj_oven_builtin_600", {
            hostModuleId: tm.id,
            position: { x: cursorX + 3, y: 515, z: 58 },
          });
          if (ovenObj) sceneObjects.push(ovenObj);
          if (ts.tid === "tpl_kt_05_oven_microwave_tower") {
            const mwObj = createSceneObjectInstanceFromCatalog("obj_microwave_builtin_600", {
              hostModuleId: tm.id,
              position: { x: cursorX + 3, y: 1150, z: 218 },
            });
            if (mwObj) sceneObjects.push(mwObj);
          }
        }
        cursorX += ts.w;
      }
    }

    const baseStartX = cursorX;
    const baseEndX = placeTallsLeft ? mainW : mainW - tallTotalW;
    let baseSpan = Math.max(600, baseEndX - baseStartX);

    // 3. Pack Base Run (`H=820, D=580`) with Sink + Dishwasher + 3-Drawer Chef Cooktop + Filler/Pullout to exact 0mm!
    const baseQueue: Array<{ tid: string; w: number }> = [];
    if (baseSpan >= 2000) {
      baseQueue.push(
        { tid: "tpl_kb_08_sink_base", w: baseSpan >= 2600 ? 800 : 600 },
        { tid: "tpl_kb_10_dishwasher_front", w: 600 },
        { tid: "tpl_ws_kb_legrabox_chef_900", w: baseSpan >= 2500 ? 900 : 600 }
      );
    } else if (baseSpan >= 1200) {
      baseQueue.push(
        { tid: "tpl_kb_08_sink_base", w: 600 },
        { tid: "tpl_kb_05_three_drawers", w: baseSpan - 600 }
      );
    } else {
      baseQueue.push({ tid: "tpl_kb_05_three_drawers", w: baseSpan });
    }

    let usedBase = baseQueue.reduce((s, q) => s + q.w, 0);
    let remBase = baseSpan - usedBase;
    while (remBase > 0) {
      if (remBase >= 450) {
        const chunk = remBase > 900 ? 600 : remBase;
        baseQueue.push({ tid: "tpl_kb_04_two_drawers", w: chunk });
        remBase -= chunk;
      } else if (remBase >= 200) {
        baseQueue.push({ tid: "tpl_kb_17_bottle_rack", w: remBase });
        remBase = 0;
      } else {
        // Absorb <200mm remainder into the chef drawer cabinet so zero awkward sliver exists!
        baseQueue[baseQueue.length - 1].w += remBase;
        remBase = 0;
      }
    }

    let bx = baseStartX;
    for (let bIdx = 0; bIdx < baseQueue.length; bIdx++) {
      const bq = baseQueue[bIdx];
      const bm = instantiateHarmonizedModule(bq.tid, nextId("kb"), bq.w, intent, builtSurfaceZones);
      bm.position = { x: bx, y: 0, z: 0 };
      modules.push(bm);
      if (
        bq.tid === "tpl_ws_kb_legrabox_chef_900" ||
        bq.tid === "tpl_kb_18_cooktop_base" ||
        (bq.tid === "tpl_kb_05_three_drawers" && !sceneObjects.some((so) => so.catalogId.startsWith("obj_cooktop_")))
      ) {
        const use800 = bq.w >= 800;
        const hobCatId = use800 ? "obj_cooktop_ind_800" : "obj_cooktop_ind_600";
        const hobW = use800 ? 792 : 592;
        const hobObj = createSceneObjectInstanceFromCatalog(hobCatId, {
          hostModuleId: bm.id,
          position: { x: bx + Math.max(4, Math.round((bq.w - hobW) / 2)), y: 858, z: 48 },
        });
        if (hobObj) sceneObjects.push(hobObj);
      }

      // Matching Upper Wall Cabinet (`Y=1430, H=720, D=350 -> Top=2150mm` aligned with Tall Towers!)
      if (intent.requestedFeatures.includes("coffee_garage") && bIdx === baseQueue.length - 1 && bq.w >= 500) {
        const gm = instantiateHarmonizedModule("tpl_ws_kw_tambour_garage_600", nextId("kw"), bq.w, intent, builtSurfaceZones);
        gm.position = { x: bx, y: 860, z: 0 };
        modules.push(gm);
      } else {
        const upperTid =
          bq.tid.includes("sink")
            ? "tpl_ws_kw_dish_drainer_900"
            : intent.requestedFeatures.includes("lift_wall") || bq.w >= 750
            ? "tpl_kw_06_lift_bifold"
            : "tpl_kw_01_single_door";
        const wm = instantiateHarmonizedModule(upperTid, nextId("kw"), bq.w, intent, builtSurfaceZones);
        wm.position = { x: bx, y: 2150 - wm.dimensions.height, z: 0 };
        modules.push(wm);
      }
      bx += bq.w;
    }

    if (!placeTallsLeft) {
      for (const ts of tallSpecs) {
        const tm = instantiateHarmonizedModule(ts.tid, nextId("kt"), ts.w, intent, builtSurfaceZones);
        tm.position = { x: bx, y: 0, z: 0 };
        modules.push(tm);
        if (ts.tid === "tpl_kt_05_oven_microwave_tower" || ts.tid === "tpl_kt_04_oven_tower") {
          const fullTallH = tm.dimensions.height;
          if (ts.tid === "tpl_kt_05_oven_microwave_tower" && fullTallH >= 2000) {
            tm.dimensions.height = 1660;
            const topCupboard = instantiateHarmonizedModule(
              "tpl_kw_05_lift_stay_single",
              nextId("kt_top"),
              ts.w,
              intent,
              builtSurfaceZones
            );
            topCupboard.name = "Fırın Kulesi Üst Dolabı";
            topCupboard.templateId = "tpl_kt_12_custom_tall";
            topCupboard.category = "kitchen_tall";
            topCupboard.carcass.plinthHeight = 0;
            topCupboard.dimensions.height = fullTallH - 1660;
            topCupboard.dimensions.depth = 580;
            topCupboard.position = { x: bx, y: 1660, z: 0 };
            modules.push(topCupboard);
          }
          const ovenObj = createSceneObjectInstanceFromCatalog("obj_oven_builtin_600", {
            hostModuleId: tm.id,
            position: { x: bx + 3, y: 515, z: 58 },
          });
          if (ovenObj) sceneObjects.push(ovenObj);
          if (ts.tid === "tpl_kt_05_oven_microwave_tower") {
            const mwObj = createSceneObjectInstanceFromCatalog("obj_microwave_builtin_600", {
              hostModuleId: tm.id,
              position: { x: bx + 3, y: 1150, z: 218 },
            });
            if (mwObj) sceneObjects.push(mwObj);
          }
        }
        bx += ts.w;
      }
    }

    // Continuous Quartz Countertop over Base Run (`Y=820, H=40, D=600`)
    if (baseEndX - baseStartX >= 600) {
      const ctop = instantiateHarmonizedModule(
        "tpl_cm_09_countertop",
        nextId("ctop"),
        baseEndX - baseStartX,
        intent
      );
      ctop.position = { x: baseStartX, y: 820, z: 0 };
      ctop.dimensions.depth = 620;
      ctop.dimensions.height = 40;
      ctop.carcass.bodyMaterialId = intent.countertopMaterialId;
      modules.push(ctop);
    }

    // Optional Center Waterfall Kitchen Island (`z = 1750mm` -> 1150mm NKBA clearance!)
    if (intent.hasIsland && mainW >= 2400) {
      const iw = Math.min(2200, Math.max(1400, Math.round((mainW - 1200) / 100) * 100));
      const ix = Math.round((mainW - iw) / 2);
      const isl = instantiateHarmonizedModule(
        "tpl_ws_ki_peninsula_breakfast_1800",
        nextId("island"),
        iw,
        intent,
        builtSurfaceZones
      );
      isl.position = { x: ix, y: 0, z: 1750 };
      modules.push(isl);

      const stool1 = createSceneObjectInstanceFromCatalog("obj_birim_bar_stool", {
        position: { x: ix + 350, y: 0, z: 2720 },
        rotation: { x: 0, y: 180, z: 0 },
      });
      const stool2 = createSceneObjectInstanceFromCatalog("obj_birim_bar_stool", {
        position: { x: ix + iw - 450, y: 0, z: 2720 },
        rotation: { x: 0, y: 180, z: 0 },
      });
      if (stool1) sceneObjects.push(stool1);
      if (stool2) sceneObjects.push(stool2);
      const pendant = createSceneObjectInstanceFromCatalog("obj_pendant_linear_1200", {
        position: { x: ix + Math.max(0, Math.round((iw - 1200) / 2)), y: 1820, z: 1750 + 420 },
      });
      if (pendant) sceneObjects.push(pendant);
    }
  } else if (intent.domain === "wardrobe") {
    baseProj.name = `AI Gardırop & Giyinme Projesi (${Math.round(mainW / 10)} cm)`;
    const isWalkin = intent.requestedFeatures.includes("walkin");
    const isSliding = Boolean(intent.doorSystemOverride?.startsWith("sliding"));

    if (intent.explicitDoorCount && !isWalkin) {
      const baseTid = isSliding ? "tpl_wd_05_sliding_2door" : "tpl_wd_04_four_door";
      let singleMaster = instantiateHarmonizedModule(baseTid, nextId("wd_master"), Math.max(mainW, intent.explicitDoorCount * (isSliding ? 580 : 450)), intent, builtSurfaceZones);
      singleMaster = applyModuleTargetDoorCount(singleMaster, intent.explicitDoorCount);
      alignModuleShelvesToSystem32(singleMaster);
      singleMaster.dimensions.width = Math.max(singleMaster.dimensions.width, mainW);
      singleMaster.position = { x: 0, y: 0, z: 0 };
      if (singleMaster.dimensions.width > baseProj.space.walls[0].length) {
        baseProj.space.walls[0].length = singleMaster.dimensions.width;
      }
      modules.push(singleMaster);
    } else if (isSliding && mainW >= 1600 && !isWalkin) {
      // Single or twin seamless sliding wardrobe(s)
      const count = mainW > 3400 ? 2 : 1;
      const eachW = Math.round(mainW / count);
      for (let i = 0; i < count; i++) {
        const tid =
          intent.doorSystemOverride === "sliding_coplanar"
            ? "tpl_ws_wd_coplanar_2400"
            : eachW >= 2500
            ? "tpl_wd_06_sliding_3door"
            : "tpl_wd_05_sliding_2door";
        const wm = instantiateHarmonizedModule(tid, nextId("wd"), eachW, intent, builtSurfaceZones);
        wm.position = { x: i * eachW, y: 0, z: 0 };
        modules.push(wm);
      }
    } else {
      // Multi-module architectural wardrobe / walk-in run packed to exact wall width
      let wx = 0;
      const planTids: string[] = [];
      if (isWalkin) {
        planTids.push("tpl_wd_08_open_walkin", "tpl_wd_15_walkin_u_unit", "tpl_ws_wd_boutique_bag_1000");
      } else {
        if (intent.requestedFeatures.includes("trouser")) planTids.push("tpl_wd_17_trouser_unit");
        if (intent.requestedFeatures.includes("glass_showcase")) planTids.push("tpl_wd_19_glass_showcase");
        if (intent.requestedFeatures.includes("wardrobe_lift")) planTids.push("tpl_wd_09_hanging_heavy");
        if (intent.requestedFeatures.includes("shoe")) planTids.push("tpl_wd_18_shoe_tower");
        planTids.push("tpl_wd_12_mixed_organizer", "tpl_wd_02_two_door", "tpl_wd_11_drawer_heavy");
      }

      const unitCount = Math.max(2, Math.min(5, Math.round(mainW / 950)));
      const baseUnitW = Math.floor(mainW / unitCount);
      for (let i = 0; i < unitCount; i++) {
        const wHere = i === unitCount - 1 ? mainW - wx : baseUnitW;
        const tid = planTids[i % planTids.length];
        const wm = instantiateHarmonizedModule(tid, nextId("wd"), wHere, intent, builtSurfaceZones);
        wm.position = { x: wx, y: 0, z: 0 };
        modules.push(wm);
        wx += wHere;
      }
    }

    if ((intent.hasIsland || intent.requestedFeatures.includes("jewelry_island")) && mainW >= 2600) {
      const iw = Math.min(1600, Math.max(1100, mainW - 1600));
      const isl = instantiateHarmonizedModule(
        "tpl_ws_wd_jewelry_island_1400",
        nextId("wd_isl"),
        iw,
        intent,
        builtSurfaceZones
      );
      isl.position = { x: Math.round((mainW - iw) / 2), y: 0, z: 1650 };
      modules.push(isl);
    }
  } else if (intent.domain === "bathroom") {
    baseProj.name = `AI Banyo & Çamaşır Projesi (${Math.round(mainW / 10)} cm)`;
    let bx = 0;
    const vanityW = Math.min(1400, Math.max(800, mainW >= 2200 ? 1200 : mainW - 700));
    const vanityTid =
      vanityW >= 1200
        ? "tpl_ws_bt_floating_double_vanity_1400"
        : "tpl_ws_bt_floating_single_vanity_900";
    const vMod = instantiateHarmonizedModule(vanityTid, nextId("bt_van"), vanityW, intent, builtSurfaceZones);
    vMod.position = { x: bx, y: 290, z: 0 };
    modules.push(vMod);

    const mirMod = instantiateHarmonizedModule(
      "tpl_ws_bt_mirror_medicine_1200",
      nextId("bt_mir"),
      vanityW,
      intent
    );
    mirMod.position = { x: bx, y: 1480, z: 0 };
    modules.push(mirMod);
    bx += vanityW;

    if (mainW - bx >= 650 && intent.requestedFeatures.includes("washer_tower")) {
      const wtMod = instantiateHarmonizedModule(
        "tpl_ws_bt_washer_dryer_tower_700",
        nextId("bt_wash"),
        700,
        intent,
        builtSurfaceZones
      );
      wtMod.position = { x: bx, y: 0, z: 0 };
      modules.push(wtMod);
      bx += 700;
    }
    if (mainW - bx >= 380) {
      const linMod = instantiateHarmonizedModule(
        "tpl_ws_bt_linen_hamper_450",
        nextId("bt_linen"),
        mainW - bx,
        intent,
        builtSurfaceZones
      );
      linMod.position = { x: bx, y: 0, z: 0 };
      modules.push(linMod);
    }
  } else if (intent.domain === "living" || intent.domain === "entryway") {
    baseProj.name =
      intent.domain === "entryway"
        ? `AI Antre & Vestiyer Projesi (${Math.round(mainW / 10)} cm)`
        : `AI Salon TV & Kütüphane Projesi (${Math.round(mainW / 10)} cm)`;

    if (intent.domain === "entryway") {
      const benchW = Math.min(1600, Math.round(mainW * 0.62));
      const m1 = instantiateHarmonizedModule(
        "tpl_ws_lv_mudroom_bench_1600",
        nextId("lv_mud"),
        benchW,
        intent,
        builtSurfaceZones
      );
      m1.position = { x: 0, y: 0, z: 0 };
      modules.push(m1);
      if (mainW - benchW >= 400) {
        const m2 = instantiateHarmonizedModule(
          "tpl_wd_18_shoe_tower",
          nextId("lv_shoe"),
          mainW - benchW,
          intent,
          builtSurfaceZones
        );
        m2.dimensions.depth = 450;
        m2.position = { x: benchW, y: 0, z: 0 };
        modules.push(m2);
      }
    } else {
      // Symmetrical Tall Curio + Center TV Lowboard + Tall Library
      if (mainW >= 3000) {
        const sideBookW = Math.round((mainW - 2000) / 2);
        const leftBook = instantiateHarmonizedModule(
          "tpl_ws_lv_display_curio_900",
          nextId("lv_left"),
          sideBookW,
          intent,
          builtSurfaceZones
        );
        leftBook.position = { x: 0, y: 0, z: 0 };
        const centerTv = instantiateHarmonizedModule(
          "tpl_ws_lv_acoustic_media_2400",
          nextId("lv_tv"),
          2000,
          intent,
          builtSurfaceZones
        );
        centerTv.position = { x: sideBookW, y: 0, z: 0 };
        const rightBook = instantiateHarmonizedModule(
          "tpl_ws_lv_display_curio_900",
          nextId("lv_right"),
          mainW - sideBookW - 2000,
          intent,
          builtSurfaceZones
        );
        rightBook.position = { x: sideBookW + 2000, y: 0, z: 0 };
        modules.push(leftBook, centerTv, rightBook);
      } else {
        const tvMod = instantiateHarmonizedModule(
          "tpl_ws_lv_acoustic_media_2400",
          nextId("lv_tv"),
          mainW,
          intent,
          builtSurfaceZones
        );
        tvMod.position = { x: 0, y: 0, z: 0 };
        modules.push(tvMod);
      }
    }
  } else {
    // Contract: Hotel FF&E or Corporate Office
    baseProj.name = `AI Ticari / Otel FF&E Projesi (${Math.round(mainW / 10)} cm)`;
    const leftW = Math.min(1800, Math.round(mainW * 0.56));
    const m1 = instantiateHarmonizedModule(
      intent.requestedFeatures.includes("minibar") || mainW >= 2400
        ? "tpl_ws_ct_hotel_minibar_luggage_1800"
        : "tpl_ws_ct_exec_credenza_1800",
      nextId("ct_1"),
      leftW,
      intent,
      builtSurfaceZones
    );
    m1.position = { x: 0, y: 0, z: 0 };
    modules.push(m1);
    if (mainW - leftW >= 500) {
      const m2 = instantiateHarmonizedModule(
        "tpl_ws_ct_home_office_niche_1400",
        nextId("ct_2"),
        mainW - leftW,
        intent,
        builtSurfaceZones
      );
      m2.position = { x: leftW, y: 0, z: 0 };
      modules.push(m2);
    }
  }

  baseProj.modules = modules;
  baseProj.sceneObjects = sceneObjects;
  baseProj.updatedAt = new Date().toISOString();

  const eng = evaluateUnifiedEngineeringModel(baseProj);
  const hardErrCount = eng.findings.filter((f) => f.severity === "error").length;

  return {
    intent,
    contextBefore,
    project: baseProj,
    addedOrUpdatedModulesCount: modules.filter((m) => m.category !== "complementary").length,
    engineeringIssuesCount: hardErrCount,
    summaryTitleTr: `${baseProj.name} — ${modules.filter((m) => m.category !== "complementary").length} Modül Oluşturuldu`,
    explanationBulletsTr: [
      ...intent.explanationStepsTr,
      `Tüm modüller uyumlu yatay derz, derinlik ve Sistem-32 delik standardına göre ${mainW} mm duvara sıfır boşlukla yerleştirildi.`,
      hardErrCount === 0
        ? "Mühendislik ve 3B çakışma denetimi: 0 kritik hata (üretim ve CNC çıktısına hazır)."
        : `${hardErrCount} mühendislik uyarısı tespit edildi.`,
    ],
    providerUsed,
  };
}
