"use client";

import type {
  DoorCrossSectionProfile,
  EngineeringValidationFinding,
  MaterialDefinition,
} from "@birim/core";
import type { UserExperienceTier } from "../store/useConfiguratorStore";
import type { V4ModuleTemplateDefinition } from "@birim/catalog";

export type V11WorkspaceMode = "3d" | "2d" | "plan" | "showroom";
export type V11CadSubMode = "elevation" | "section" | "split";
export type V11LeftDrawerTab = null | "catalog" | "space" | "modules";
export type V11InspectorTab = "dimensions" | "interior" | "doors" | "hardware" | "materials";

export interface V11CatalogGroup {
  id: "wardrobe" | "kitchen" | "bathroom" | "living" | "contract" | "objects";
  label: string;
  subtitle: string;
}

export const V11_CATALOG_GROUPS: readonly V11CatalogGroup[] = [
  {
    id: "wardrobe",
    label: "Gardırop",
    subtitle: "DIN 68871 / EN 14749 kapaklı, sürgülü, köşe ve walk-in giyinme sistemleri",
  },
  {
    id: "kitchen",
    label: "Mutfak",
    subtitle: "ISO 3055 / NKBA alt-üst dolaplar, ankastre kule, kiler ve mutfak adaları",
  },
  {
    id: "bathroom",
    label: "Banyo",
    subtitle: "EN 14688 / DIN 18040 asma lavabo altı, boy dolap, aynalı ve çamaşır kulesi",
  },
  {
    id: "living",
    label: "Yaşam",
    subtitle: "EN 14749 TV/medya konsolu, kütüphane, akustik panel ve antre/vestiyer",
  },
  {
    id: "contract",
    label: "Ticari",
    subtitle: "EN 527 / 5★ Otel FF&E minibar, yönetici kredenzası, mağaza ve klinik modülleri",
  },
  {
    id: "objects",
    label: "Eşya",
    subtitle: "Ankastre cihazlar, sandalyeler, bar taburesi, koltuk, yatak ve 65\" TV",
  },
] as const;

export function classifyTemplateGroup(
  tpl: V4ModuleTemplateDefinition
): "wardrobe" | "kitchen" | "bathroom" | "living" | "contract" {
  const id = tpl.templateId.toLowerCase();
  const name = tpl.name.toLowerCase();
  const cat = tpl.category;
  const fam = tpl.familyId;

  if (
    fam === "fam_workspace_contract" ||
    cat === "office_workspace" ||
    cat === "hospitality_retail" ||
    id.startsWith("tpl_ws_ct_") ||
    name.includes("otel") ||
    name.includes("kredenza") ||
    name.includes("klinik") ||
    name.includes("minibar")
  ) {
    return "contract";
  }

  if (
    fam === "fam_bathroom_laundry" ||
    cat === "bathroom_vanity" ||
    cat === "bathroom_tall" ||
    cat === "laundry_utility" ||
    id.startsWith("tpl_ws_bt_") ||
    id.includes("bathroom") ||
    id.includes("laundry") ||
    String(cat) === "bathroom" ||
    name.includes("banyo") ||
    name.includes("lavabo") ||
    name.includes("çamaşır")
  ) {
    return "bathroom";
  }

  if (
    fam === "fam_living_entryway" ||
    cat === "living_media" ||
    cat === "entryway_mudroom" ||
    id.startsWith("tpl_ws_lv_") ||
    id.includes("tv_") ||
    id.includes("library") ||
    id.includes("capsule_dining") ||
    id.includes("capsule_bar") ||
    id.includes("vestiyer") ||
    String(cat) === "hallway" ||
    String(cat) === "living" ||
    name.includes("tv") ||
    name.includes("konsol") ||
    name.includes("kitaplık") ||
    name.includes("kütüphane") ||
    name.includes("masa") ||
    name.includes("vestiyer") ||
    name.includes("portmanto")
  ) {
    return "living";
  }

  if (
    cat === "kitchen_base" ||
    cat === "kitchen_wall" ||
    cat === "kitchen_tall" ||
    cat === "kitchen_corner" ||
    cat === "kitchen_island" ||
    fam === "fam_kitchen_base" ||
    fam === "fam_kitchen_wall" ||
    fam === "fam_kitchen_tall" ||
    id.startsWith("tpl_ws_kb_") ||
    id.startsWith("tpl_ws_kw_") ||
    id.startsWith("tpl_ws_kt_") ||
    id.includes("kitchen") ||
    id.includes("coffee_pocket") ||
    name.includes("mutfak") ||
    name.includes("evye") ||
    name.includes("fırın") ||
    name.includes("kiler")
  ) {
    return "kitchen";
  }

  return "wardrobe";
}

export function resolveCatalogStandardBadge(tpl: V4ModuleTemplateDefinition): string {
  const descMatch = tpl.description.match(/^\[([^\]]+)\]/);
  if (descMatch && descMatch[1]) return descMatch[1];
  const grp = classifyTemplateGroup(tpl);
  if (grp === "kitchen") return "ISO 3055 · EN 14749";
  if (grp === "bathroom") return "EN 14688 · Islak Hacim";
  if (grp === "contract") return "EN 527 · FF&E";
  if (grp === "living") return "EN 14749 · Sistem-32";
  return "DIN 68871 · Sistem-32";
}



export function getCatalogDatumGuideLabel(groupId: V11CatalogGroup["id"]): string {
  switch (groupId) {
    case "kitchen":
      return "Uyumlu Modülasyon: Alt Y:820/D:580 · Üst Kot:2150/D:350 · Çekmece: 140/264/336 mm";
    case "wardrobe":
      return "Uyumlu Modülasyon: Boy Y:2200 · D:600 (Sürgü 650) · Çekmece: 180 mm · Ada Y:900";
    case "bathroom":
      return "Uyumlu Modülasyon: Lavabo Üst Kot:850/D:500 · Boy Y:2200 · Çekmece: 256 mm";
    case "living":
      return "Uyumlu Modülasyon: TV Y:520 · Konsol Y:900 · Boy Y:2200 · Standart Derinlik: 450 mm";
    case "contract":
      return "Uyumlu Modülasyon: Boy FF&E Y:2200/D:600 · Kredenza/Klinik Y:820 · Çekmece: 180/336 mm";
    default:
      return "3B Sahne Cihazları, Masalar ve Dekoratif Tamamlayıcılar";
  }
}

export function resolveTemplateMicroSubCategory(tpl: V4ModuleTemplateDefinition): string {
  const grp = classifyTemplateGroup(tpl);
  const tid = tpl.templateId.toLowerCase();
  const nm = tpl.name.toLowerCase();

  if (grp === "kitchen") {
    if (tpl.category === "kitchen_island" || tid.includes("island") || tid.includes("peninsula") || nm.includes("ada")) {
      return "Mutfak Adası & Yarımada Üniteleri";
    }
    if (tpl.isCorner || tid.includes("corner") || nm.includes("köşe")) {
      return "Köşe Dönüş & Mekanizmalı Üniteler";
    }
    if (tpl.familyId === "fam_kitchen_tall" || tid.startsWith("tpl_kt_") || tid.startsWith("tpl_ws_kt_") || tid.includes("coffee_pocket")) {
      if (tid.includes("oven") || tid.includes("fridge") || tid.includes("wine") || tid.includes("appliance") || nm.includes("fırın") || nm.includes("buzdolabı") || nm.includes("şarap")) {
        return "Ankastre Cihaz & Soğutucu Boy Kuleleri (Y:2150)";
      }
      return "Kiler, Pocket & Temizlik Boy Kuleleri (Y:2150)";
    }
    if (tpl.familyId === "fam_kitchen_wall" || tid.startsWith("tpl_kw_") || tid.startsWith("tpl_ws_kw_")) {
      if (tpl.defaultDoorSystemId.startsWith("lift") || nm.includes("kalkar") || nm.includes("aventos")) {
        return "Kalkar Kapaklı (Aventos) Üst Dolaplar";
      }
      return "Menteşeli, Camlı & Tambur Üst Dolaplar";
    }
    if (tid.includes("sink") || tid.includes("dishwasher") || tid.includes("waste") || tid.includes("oven") || nm.includes("evye") || nm.includes("bulaşık") || nm.includes("atık")) {
      return "Evye, Ocak, Bulaşık & Atık Alt Üniteleri (Y:820)";
    }
    if (tid.includes("drawer") || tid.includes("legrabox") || nm.includes("çekmece")) {
      return "Senkronize Çekmeceli Alt Üniteler (140/264/336mm)";
    }
    return "Kapaklı & Şişelik Alt Dolaplar (Y:820 · D:580)";
  }

  if (grp === "wardrobe") {
    if (tid.includes("island") || nm.includes("ada")) {
      return "Giyinme Odası Orta Ada Şifonyerler (Y:900 · D:800)";
    }
    if (tpl.isCorner || tid.includes("corner") || nm.includes("köşe")) {
      return "L / Diyagonal Köşe Gardıroplar (Y:2200)";
    }
    if (tpl.category === "wardrobe_walkin" || tpl.defaultDoorSystemId === "open" || tid.includes("walkin") || nm.includes("giyinme")) {
      return "Walk-In Açık Giyinme & Butik Modüller (Y:2200)";
    }
    if (tpl.defaultDoorSystemId.startsWith("sliding") || tid.includes("sliding") || tid.includes("coplanar") || nm.includes("sürgü")) {
      return "Sürgülü & Koplanar Raylı Gardıroplar (Y:2200 · D:650)";
    }
    if (tid.includes("trouser") || tid.includes("shoe") || tid.includes("valet") || tid.includes("ironing") || tid.includes("safe") || tid.includes("glass") || nm.includes("pantolon") || nm.includes("vitrin")) {
      return "Özel Aksesuar, Vitrin & Kasa Modülleri (Y:2200 · D:600)";
    }
    return "Standart Menteşeli & Katlanır Gardıroplar (Y:2200 · D:600)";
  }

  if (grp === "bathroom") {
    if (tid.includes("accessible") || nm.includes("engelsiz")) return "Engelsiz (DIN 18040) Lavabo Modülleri";
    if (tpl.category === "laundry_utility" || tid.includes("washer") || tid.includes("laundry") || nm.includes("çamaşır")) return "Çamaşır & Kurutma Makinesi Kuleleri (D:650)";
    if (tid.includes("mirror") || tid.includes("over_wc") || tid.includes("linen") || nm.includes("aynalı") || nm.includes("kirli")) return "Boy Dolap, Kirli Sepeti & Aynalı Üst Modüller";
    return "Asma Lavabo Altı Dolapları (Üst Kot:850 · D:500)";
  }

  if (grp === "living") {
    if (tpl.category === "entryway_mudroom" || tid.includes("mudroom") || tid.includes("vestiyer") || tid.includes("shoe") || nm.includes("vestiyer") || nm.includes("ayakkabı")) {
      return "Antre Vestiyer, Portmanto & Ayakkabılık (D:450/350)";
    }
    if (tid.includes("tv") || tid.includes("media") || tid.includes("fireplace") || nm.includes("tv") || nm.includes("medya")) {
      return "TV Konsolu, Akustik & Şömine Duvar Üniteleri (D:450)";
    }
    return "Kütüphane, Vitrin, Büfe & Kapsül Masalar (D:450)";
  }

  if (tid.includes("hotel") || nm.includes("otel") || nm.includes("minibar")) return "5★ Otel Odası Minibar, Valizlik & Gardırop (FF&E)";
  if (tpl.category === "office_workspace" || tid.includes("office") || tid.includes("exec") || nm.includes("yönetici") || nm.includes("ofis")) return "Kurumsal Ofis Kredenza, Kahve & Çalışma Nişi";
  return "Mağaza Teşhir & Medikal Klinik Modülleri";
}

export interface V11InteriorPresetOption {
  id: "rail_double" | "shelves_5" | "rail_drawers_3" | "mixed_combo";
  title: string;
  subtitle: string;
  diagram: "double_hang" | "shelves" | "hang_drawers" | "combo";
}

export const V11_INTERIOR_PRESETS: readonly V11InteriorPresetOption[] = [
  {
    id: "rail_double",
    title: "Çift Askı",
    subtitle: "Üst ve alt gömlek/ceket askısı",
    diagram: "double_hang",
  },
  {
    id: "shelves_5",
    title: "Çok Raflı",
    subtitle: "1 orta sabit + 4 hareketli raf",
    diagram: "shelves",
  },
  {
    id: "rail_drawers_3",
    title: "Askı + 3 Çekmece",
    subtitle: "Üst askı borusu ve 3 frenli çekmece",
    diagram: "hang_drawers",
  },
  {
    id: "mixed_combo",
    title: "Dengeli Karma",
    subtitle: "Üst raf, orta askı ve alt çekmece",
    diagram: "combo",
  },
] as const;

export interface V11DoorProfileOption {
  id: DoorCrossSectionProfile;
  label: string;
  subtitle: string;
  group: "modern" | "framed" | "textured" | "glass_mirror";
  isGlass?: boolean;
}

export const V11_DOOR_PROFILES: readonly V11DoorProfileOption[] = [
  // A. Modern & Kulpsuz (5)
  { id: "flat_slab", label: "Düz Modern", subtitle: "Minimalist düz panel kapak", group: "modern" },
  { id: "bevel_45", label: "45° Pahlı", subtitle: "Üst kenarı 45° kulpsuz kesim", group: "modern" },
  { id: "j_pull_bevel", label: "J-Kulplu", subtitle: "Entegre J-profil kulplu kapak", group: "modern" },
  { id: "pocket_circle_pull", label: "Japandi Çukur Kulp", subtitle: "Ø90 mm dairesel gömme parmak çukuru", group: "modern" },
  { id: "recessed_oval_pill", label: "Kapsül Çukur", subtitle: "Kavisli oval kaşık oyuklu heykelsi kapak", group: "modern" },

  // B. Çerçeveli & Klasik (6)
  { id: "slim_micro_shaker", label: "İnce Mikro Çerçeve", subtitle: "22 mm ince serenli modern İskandinav Shaker", group: "framed" },
  { id: "shaker_frame", label: "Klasik Shaker", subtitle: "65 mm serenli klasik çerçeve profili", group: "framed" },
  { id: "double_shaker_panel", label: "Çift Göbekli", subtitle: "Üst ve alt simetrik çift çerçeve göbek", group: "framed" },
  { id: "roman_ogee_classic", label: "S-Profil Klasik", subtitle: "Roman Ogee bıçaklı klasik oyma çerçeve", group: "framed" },
  { id: "stepped_deco_frame", label: "Art Deco Kademeli", subtitle: "İki kademeli iç içe mimari çerçeve", group: "framed" },
  { id: "cove_arch", label: "Kemerli Göbek", subtitle: "Yumuşak kavisli kemer oyma profil", group: "framed" },

  // C. Çıtalı, Derzli & Dokulu (6)
  { id: "fluted_ribbed", label: "İnce Çıtalı", subtitle: "30 mm aralıklı dikey akustik çıta dokusu", group: "textured" },
  { id: "wide_batten_slats", label: "Geniş Lambri", subtitle: "68 mm geniş aralıklı dikey lambri derz", group: "textured" },
  { id: "reeded_half_round", label: "Bombeli Tambur", subtitle: "Yarım yuvarlak dışbükey çıta dokusu", group: "textured" },
  { id: "horizontal_v_groove", label: "Yatay V-Fuga", subtitle: "Yatay 90° V-bıçak derz çizgili kapak", group: "textured" },
  { id: "chevron_herringbone", label: "Balıksırtı Derz", subtitle: "45° açılı V-fuga chevron desenli kapak", group: "textured" },
  { id: "louvered_vent", label: "Panjurlu Kapak", subtitle: "Hava sirkülasyonlu yatay panjur kanatları", group: "textured" },

  // D. Cam & Ayna Vitrin (9)
  { id: "glass_frame", label: "Füme Cam (Çerçeveli)", subtitle: "İnce alüminyum çerçeveli füme vitrin", group: "glass_mirror", isGlass: true },
  { id: "full_smoked_glass", label: "Tam Füme Cam", subtitle: "Kenardan kenara çerçevesiz füme cam", group: "glass_mirror", isGlass: true },
  { id: "french_mullion_glass", label: "Karolajlı Vitrin", subtitle: "6 bölmeli Fransız kayıtlı cam kapak", group: "glass_mirror", isGlass: true },
  { id: "fluted_reeded_glass", label: "Oluklu Reeds Cam", subtitle: "Dikey buzlu oluklu cam + metal çerçeve", group: "glass_mirror", isGlass: true },
  { id: "center_glass_frame", label: "Ortası Camlı", subtitle: "Ahşap 4 kenar çerçeve + orta füme cam", group: "glass_mirror", isGlass: true },
  { id: "u_glass_open_top", label: "Üstü Açık U-Cam", subtitle: "Üstü açık U çerçeve + vitrin çekmece camı", group: "glass_mirror", isGlass: true },
  { id: "mirror_door", label: "Gümüş Ayna (Çerçeveli)", subtitle: "14 mm çerçeveli boy aynası", group: "glass_mirror" },
  { id: "mirror_frameless", label: "Tam Ayna (Çerçevesiz)", subtitle: "Kenardan kenara sıfır çerçeve ayna", group: "glass_mirror" },
  { id: "bronze_tinted_mirror", label: "Bronz Reflekte Ayna", subtitle: "Sıcak bronz/füme reflekte boy aynası", group: "glass_mirror" },
] as const;

export interface V11MaterialGroup {
  id: "all" | "mdflam_uni" | "wood" | "lacquer" | "agt_suntalam" | "glass_stone";
  label: string;
}

export const V11_MATERIAL_GROUPS: readonly V11MaterialGroup[] = [
  { id: "all", label: "Tümü" },
  { id: "agt_suntalam", label: "AGT & Suntalam" },
  { id: "mdflam_uni", label: "Düz MDFLam" },
  { id: "wood", label: "Ahşap & MDFLam" },
  { id: "lacquer", label: "Supramat & Lake" },
  { id: "glass_stone", label: "Cam & Taş" },
] as const;

export function filterMaterialsByGroup(
  materials: MaterialDefinition[],
  group: V11MaterialGroup["id"]
): MaterialDefinition[] {
  // Exclude hardware-only materials (handles, LED strips, 4mm HDF back) from cabinet surface swatches
  const surfaceMaterials = materials.filter(
    (m) =>
      !m.id.startsWith("mat_led_") &&
      !m.id.startsWith("mat_handle_") &&
      m.id !== "mat_egger_4mm_hdf_back"
  );
  if (group === "all") return surfaceMaterials;
  if (group === "agt_suntalam") {
    return surfaceMaterials.filter(
      (m) =>
        m.brand === "AGT" ||
        m.name.toLowerCase().includes("suntalam") ||
        m.id.includes("suntalam") ||
        m.id.includes("_agt_")
    );
  }
  if (group === "mdflam_uni") {
    return surfaceMaterials.filter((m) => m.category === "laminate" && !m.hasGrain);
  }
  if (group === "wood") {
    return surfaceMaterials.filter(
      (m) => m.category === "wood" || (m.category === "laminate" && Boolean(m.hasGrain))
    );
  }
  if (group === "lacquer") {
    return surfaceMaterials.filter((m) => m.category === "lacquer" && !m.hasGrain);
  }
  return surfaceMaterials.filter(
    (m) =>
      m.category === "glass" ||
      m.category === "mirror" ||
      m.category === "stone" ||
      m.category === "compact"
  );
}

export function formatFindingForTier(
  finding: EngineeringValidationFinding,
  tier: "simple" | "architect" | "factory"
): { title: string; detail: string } {
  const raw = finding.message || "";
  const codeUpper = (finding.code || "").toUpperCase();

  const resolveTurkishTitle = (): string => {
    if (codeUpper === "INFO_TALL_CARCASS_NEEDS_FIXED_SHELF") {
      return "Sabit Taşıyıcı Raf Önerisi";
    }
    if (codeUpper.includes("SPAN") || codeUpper.includes("DEFLECTION") || raw.toLowerCase().includes("sehim")) {
      return "Raf Sehim & Açıklık Kontrolü";
    }
    if (codeUpper.includes("TIP") || raw.toLowerCase().includes("devrilme")) {
      return "Duvar Sabitleme Önerisi";
    }
    if (codeUpper.includes("HINGE") || raw.toLowerCase().includes("menteşe")) {
      return "Menteşe Yerleşim Kontrolü";
    }
    if (codeUpper.includes("DRAWER") || raw.toLowerCase().includes("çekmece")) {
      return "Çekmece & Donanım Kontrolü";
    }
    if (codeUpper.includes("COLLISION") || raw.toLowerCase().includes("çakış")) {
      return "Parça Çakışma Kontrolü";
    }
    return tier === "factory" ? "Teknik Üretim Kontrolü" : "Tasarım İyileştirme Önerisi";
  };

  if (tier === "factory") {
    return {
      title: resolveTurkishTitle(),
      detail: raw,
    };
  }

  const cleaned = raw
    .replace(/\b(?:DIN|TS\s*EN|EN|ISO)\s*\d+(?:[-:]\d+)?\s*(?:standardına göre\s*)?/gi, "")
    .replace(/\(\d+\s*mm\)/g, (m) => {
      const num = parseInt(m.replace(/\D/g, ""), 10);
      return Number.isFinite(num) && tier === "simple" ? `(${Math.round(num / 10)} cm)` : m;
    })
    .replace(/\s{2,}/g, " ")
    .trim();

  if (finding.code === "INFO_TALL_CARCASS_NEEDS_FIXED_SHELF") {
    return {
      title: "Sabit Taşıyıcı Raf Önerisi",
      detail:
        tier === "simple"
          ? "Yüksek raflı dolaplarda yan panellerin bel vermesini önlemek için orta kottaki rafın Sabit Raf (Minifix/Rafix) olması önerilir."
          : cleaned,
    };
  }

  if (finding.code.includes("SPAN") || raw.toLowerCase().includes("sehim")) {
    return {
      title: "Geniş Bölme Desteği Önerisi",
      detail:
        tier === "simple"
          ? "Bu bölme geniş olduğu için zamanla raf esnemesini önlemek adına 25 mm kalın raf veya ara dikme önerilir."
          : cleaned,
    };
  }

  if (finding.code.includes("TIP") || raw.toLowerCase().includes("devrilme")) {
    return {
      title: "Duvar Sabitleme Önerisi",
      detail:
        tier === "simple"
          ? "Yüksek modüllerin güvenli kullanımı için montajda duvara L-braket ile sabitlenmesi önerilir."
          : cleaned,
    };
  }

  return {
    title: "Tasarım İyileştirme Önerisi",
    detail: cleaned.charAt(0).toUpperCase() + cleaned.slice(1),
  };
}

export type ExperienceTierKey = UserExperienceTier;
