import { roundMm } from "./rules";
import type { ModuleInstance, UnitLength } from "./types";

export type CncRouterBitProfileId =
  | "bit_v90_d16"
  | "bit_v60_d12"
  | "bit_ball_r6_d12"
  | "bit_flat_d10"
  | "bit_ogee_r4_d22"
  | "bit_chamfer45_d24"
  | "bit_cove_r8_d20"
  | "bit_jpull_d28";

export type DoorSurfaceOperationKind =
  | "recess_pocket"          // Girinti (Düz tabanlı veya bıçak profilli iç cep)
  | "cove_depression"        // Çukur / Kaşık oyuk (Oval / kapsül / dairesel çukur)
  | "frame_groove"           // Çerçeve kanalı (Shaker / klasik kontur bıçak kanalı)
  | "linear_flute_array"     // Çoklu çıta / derz / lambri kanalı (Dikey veya yatay dizi)
  | "arched_panel"           // Kemerli üst göbek kanalı / oyuğu
  | "edge_finger_pull";      // Kenar parmak çekme oyuğu (Üst / alt / yan J-kulp)

export interface CncRouterBitDefinition {
  id: CncRouterBitProfileId;
  code: string;
  nameTr: string;
  subtitleTr: string;
  diameterMm: number;
  maxDepthMm: number;
  defaultDepthMm: number;
  includedAngleDeg?: number;
  cornerRadiusMm?: number;
  profileShape:
    | "v_groove"
    | "ball_nose"
    | "flat_pocket"
    | "roman_ogee"
    | "chamfer_45"
    | "cove_bowl"
    | "j_pull_edge";
  recommendedMaterialNoteTr: string;
  costPerMeterEur: number;
  spindleRpm: number;
  feedRateMmPerMin: number;
}

export interface DoorSurfaceMillingZone {
  id: string;
  label: string;
  kind: DoorSurfaceOperationKind;
  routerBitId: CncRouterBitProfileId;
  /** Left-bottom origin on finished front door face (mm, 0..doorWidthMm, 0..doorHeightMm) */
  xMm: UnitLength;
  yMm: UnitLength;
  widthMm: UnitLength;
  heightMm: UnitLength;
  /** Milling plunge depth from front surface (mm, positive into door thickness) */
  depthMm: UnitLength;
  cornerRadiusMm?: UnitLength;
  /** Optional array repetition for fluted/slatted grooves */
  repeatCount?: number;
  repeatAxis?: "x" | "y";
  pitchMm?: UnitLength;
  /** True when the interior is cleared out as a full recessed pocket vs perimeter contour groove */
  clearPocketInterior?: boolean;
  /** Proportional margin lock: keeps edge insets constant when door resizes */
  lockEdgeInsets?: boolean;
  insetLeftMm?: UnitLength;
  insetRightMm?: UnitLength;
  insetTopMm?: UnitLength;
  insetBottomMm?: UnitLength;
}

export const CNC_ROUTER_BIT_LIBRARY: readonly CncRouterBitDefinition[] = [
  {
    id: "bit_v90_d16",
    code: "T201 · V90-Ø16",
    nameTr: "90° V-Fuga Bıçağı (Ø16 mm)",
    subtitleTr: "Keskin üçgen derz, modern lambri ve geometrik kapak çizgileri",
    diameterMm: 16,
    maxDepthMm: 8,
    defaultDepthMm: 4,
    includedAngleDeg: 90,
    profileShape: "v_groove",
    recommendedMaterialNoteTr: "Ham MDF üzeri lake veya membran kaplama için idealdir.",
    costPerMeterEur: 1.9,
    spindleRpm: 18000,
    feedRateMmPerMin: 4500,
  },
  {
    id: "bit_v60_d12",
    code: "T202 · V60-Ø12",
    nameTr: "60° İnce V-Kalem Bıçağı (Ø12 mm)",
    subtitleTr: "İnce zarif çerçeve izi ve mikro derzli cephe desenleri",
    diameterMm: 12,
    maxDepthMm: 6,
    defaultDepthMm: 3,
    includedAngleDeg: 60,
    profileShape: "v_groove",
    recommendedMaterialNoteTr: "İnce gölge hattı istenen ipek mat lake kapaklarda kullanılır.",
    costPerMeterEur: 1.75,
    spindleRpm: 18000,
    feedRateMmPerMin: 4200,
  },
  {
    id: "bit_ball_r6_d12",
    code: "T203 · R6-Ø12",
    nameTr: "R6 Küre Uçlu Oluk / Çukur Bıçağı (Ø12 mm)",
    subtitleTr: "Yarım daire içbükey oluk, kaşık çukur ve akustik çıta (fluted) yüzeyi",
    diameterMm: 12,
    maxDepthMm: 6,
    defaultDepthMm: 4.5,
    cornerRadiusMm: 6,
    profileShape: "ball_nose",
    recommendedMaterialNoteTr: "Zımpara ve boya tutuşu en yüksek yumuşak kavisli çukur kesiti.",
    costPerMeterEur: 2.2,
    spindleRpm: 16500,
    feedRateMmPerMin: 3800,
  },
  {
    id: "bit_flat_d10",
    code: "T204 · DÜZ-Ø10",
    nameTr: "Ø10 mm Düz Parmak Freze (Cep Bıçağı)",
    subtitleTr: "90° dik duvarlı düz kademeli girinti, Shaker göbek ve geometrik cep",
    diameterMm: 10,
    maxDepthMm: 9,
    defaultDepthMm: 5,
    profileShape: "flat_pocket",
    recommendedMaterialNoteTr: "Modern dik omuzlu Shaker göbek ve kademeli girinti boşaltması.",
    costPerMeterEur: 2.6,
    spindleRpm: 18000,
    feedRateMmPerMin: 5000,
  },
  {
    id: "bit_ogee_r4_d22",
    code: "T205 · OGEE-R4",
    nameTr: "R4 Klasik S-Profil Bıçağı (Ø22 mm)",
    subtitleTr: "Çift kavisli geleneksel S-kademe klasik kapak ve taç çerçeve kesiti",
    diameterMm: 22,
    maxDepthMm: 7.5,
    defaultDepthMm: 5.5,
    cornerRadiusMm: 4,
    profileShape: "roman_ogee",
    recommendedMaterialNoteTr: "Klasik / Neoklasik lake kapaklarda 18–22 mm MDF ile kullanılır.",
    costPerMeterEur: 3.1,
    spindleRpm: 15000,
    feedRateMmPerMin: 3200,
  },
  {
    id: "bit_chamfer45_d24",
    code: "T206 · PAH45-Ø24",
    nameTr: "45° Pahlı Göbek & Çerçeve Bıçağı (Ø24 mm)",
    subtitleTr: "Eğik 45° yan duvarlı modern çerçeve girintisi ve pahlı kademe",
    diameterMm: 24,
    maxDepthMm: 8,
    defaultDepthMm: 5,
    includedAngleDeg: 90,
    profileShape: "chamfer_45",
    recommendedMaterialNoteTr: "Geniş açılı gölge kademesi sağlar; boyahane astar akışını kolaylaştırır.",
    costPerMeterEur: 2.5,
    spindleRpm: 16000,
    feedRateMmPerMin: 4000,
  },
  {
    id: "bit_cove_r8_d20",
    code: "T207 · COVE-R8",
    nameTr: "R8 Geniş İçbükey Çanak Bıçağı (Ø20 mm)",
    subtitleTr: "Geniş kavisli çukur göbek, gömme parmak oyuğu ve yumuşak yatak",
    diameterMm: 20,
    maxDepthMm: 7.5,
    defaultDepthMm: 5,
    cornerRadiusMm: 8,
    profileShape: "cove_bowl",
    recommendedMaterialNoteTr: "Gömme dairesel/kapsül çukur kulp ve yumuşak geçişli göbekler için.",
    costPerMeterEur: 2.85,
    spindleRpm: 15500,
    feedRateMmPerMin: 3500,
  },
  {
    id: "bit_jpull_d28",
    code: "T208 · JKULP-Ø28",
    nameTr: "J-Kulp Parmak Çekme Profil Bıçağı (Ø28 mm)",
    subtitleTr: "Kapak üst veya yan kenarında kulpsuz entegre parmak çekme kanalı",
    diameterMm: 28,
    maxDepthMm: 12,
    defaultDepthMm: 10,
    cornerRadiusMm: 5,
    profileShape: "j_pull_edge",
    recommendedMaterialNoteTr: "Minimum 18 mm (tercihen 22 mm) yüksek yoğunluklu MDF gerektirir.",
    costPerMeterEur: 3.6,
    spindleRpm: 14000,
    feedRateMmPerMin: 2800,
  },
] as const;

export function getCncRouterBitById(bitId: CncRouterBitProfileId | string | undefined): CncRouterBitDefinition {
  return CNC_ROUTER_BIT_LIBRARY.find((b) => b.id === bitId) || CNC_ROUTER_BIT_LIBRARY[3];
}

export interface DoorSurfacePresetTemplate {
  id: string;
  labelTr: string;
  subtitleTr: string;
  badgeTr: string;
  defaultBitId: CncRouterBitProfileId;
  buildZones: (doorW: number, doorH: number, thicknessMm: number) => DoorSurfaceMillingZone[];
}

export const DOOR_SURFACE_PRESET_TEMPLATES: readonly DoorSurfacePresetTemplate[] = [
  {
    id: "preset_add_recess_pocket",
    labelTr: "Girinti Ekle (Kademeli İç Göbek)",
    subtitleTr: "65 mm seren paylı, düz tabanlı modern Shaker girinti cebi",
    badgeTr: "Girinti",
    defaultBitId: "bit_flat_d10",
    buildZones: (w, h) => {
      const m = Math.min(65, Math.max(32, Math.round(Math.min(w, h) * 0.14)));
      return [
        {
          id: `zm_recess_${Date.now()}`,
          label: "Merkez Kademeli Girinti",
          kind: "recess_pocket",
          routerBitId: "bit_flat_d10",
          xMm: m,
          yMm: m,
          widthMm: Math.max(60, w - m * 2),
          heightMm: Math.max(60, h - m * 2),
          depthMm: 5,
          cornerRadiusMm: 5,
          clearPocketInterior: true,
          lockEdgeInsets: true,
          insetLeftMm: m,
          insetRightMm: m,
          insetTopMm: m,
          insetBottomMm: m,
        },
      ];
    },
  },
  {
    id: "preset_add_cove_depression",
    labelTr: "Çukur Ekle (Kavisli Kaşık / Kapsül Oyuk)",
    subtitleTr: "R8 içbükey çanak bıçağıyla yumuşak geçişli gömme çukur veya parmak yuvası",
    badgeTr: "Çukur",
    defaultBitId: "bit_cove_r8_d20",
    buildZones: (w, h) => {
      const cw = Math.min(180, Math.max(44, Math.round(w * 0.28)));
      const ch = Math.min(260, Math.max(44, Math.round(h * 0.16)));
      return [
        {
          id: `zm_cove_${Date.now()}`,
          label: "İçbükey Kapsül Çukur",
          kind: "cove_depression",
          routerBitId: "bit_cove_r8_d20",
          xMm: Math.max(24, w - cw - 36),
          yMm: Math.round(h * 0.5 - ch / 2),
          widthMm: cw,
          heightMm: ch,
          depthMm: 5.5,
          cornerRadiusMm: Math.round(Math.min(cw, ch) / 2),
          clearPocketInterior: true,
        },
      ];
    },
  },
  {
    id: "preset_add_classic_ogee_frame",
    labelTr: "Klasik S-Profil Çerçeve Kanalı",
    subtitleTr: "R4 Roman Ogee bıçağıyla geleneksel profilli çerçeve yolu",
    badgeTr: "S-Kesit",
    defaultBitId: "bit_ogee_r4_d22",
    buildZones: (w, h) => {
      const m = Math.min(72, Math.max(40, Math.round(Math.min(w, h) * 0.15)));
      return [
        {
          id: `zm_ogee_${Date.now()}`,
          label: "S-Profil Çerçeve Kanalı",
          kind: "frame_groove",
          routerBitId: "bit_ogee_r4_d22",
          xMm: m,
          yMm: m,
          widthMm: Math.max(80, w - m * 2),
          heightMm: Math.max(80, h - m * 2),
          depthMm: 5.5,
          cornerRadiusMm: 8,
          clearPocketInterior: false,
          lockEdgeInsets: true,
          insetLeftMm: m,
          insetRightMm: m,
          insetTopMm: m,
          insetBottomMm: m,
        },
      ];
    },
  },
  {
    id: "preset_add_fluted_slats",
    labelTr: "Dikey Oluklu Çıta Dizisi (Ball-Nose R6)",
    subtitleTr: "R6 küre uçlu bıçakla eşit aralıklı içbükey mimari oluk dizisi",
    badgeTr: "Oluklu Dizi",
    defaultBitId: "bit_ball_r6_d12",
    buildZones: (w, h) => {
      const marginX = 28;
      const pitch = 24;
      const usableW = Math.max(48, w - marginX * 2);
      const count = Math.max(3, Math.min(36, Math.floor(usableW / pitch)));
      return [
        {
          id: `zm_flute_${Date.now()}`,
          label: `Dikey R6 Oluk Dizisi (${count}×)`,
          kind: "linear_flute_array",
          routerBitId: "bit_ball_r6_d12",
          xMm: marginX,
          yMm: 24,
          widthMm: 12,
          heightMm: Math.max(80, h - 48),
          depthMm: 4.5,
          repeatCount: count,
          repeatAxis: "x",
          pitchMm: roundMm(usableW / count, 1),
          clearPocketInterior: false,
        },
      ];
    },
  },
  {
    id: "preset_add_v90_horizontal_bands",
    labelTr: "Yatay V90 Fuga Çizgileri",
    subtitleTr: "90° V-bıçakla kapak boyunca simetrik yatay derz hatları",
    badgeTr: "V-Fuga",
    defaultBitId: "bit_v90_d16",
    buildZones: (w, h) => {
      const count = h >= 1400 ? 5 : 3;
      const step = Math.round(h / (count + 1));
      return [
        {
          id: `zm_vband_${Date.now()}`,
          label: `Yatay 90° V-Fuga (${count} Hat)`,
          kind: "linear_flute_array",
          routerBitId: "bit_v90_d16",
          xMm: 18,
          yMm: step,
          widthMm: Math.max(80, w - 36),
          heightMm: 8,
          depthMm: 4,
          repeatCount: count,
          repeatAxis: "y",
          pitchMm: step,
          clearPocketInterior: false,
        },
      ];
    },
  },
  {
    id: "preset_add_twin_shaker_panels",
    labelTr: "Çift Göbekli (Alt + Üst) Girinti",
    subtitleTr: "Boy gardırop kapakları için orta kayıtlı çift kademeli girinti",
    badgeTr: "Çift Göbek",
    defaultBitId: "bit_chamfer45_d24",
    buildZones: (w, h) => {
      const m = 60;
      const midRail = 65;
      const splitY = Math.round(h * 0.38);
      const botH = Math.max(80, splitY - m - midRail / 2);
      const topY = Math.round(splitY + midRail / 2);
      const topH = Math.max(80, h - topY - m);
      return [
        {
          id: `zm_twin_bot_${Date.now()}`,
          label: "Alt Pahlı Göbek Girintisi",
          kind: "recess_pocket",
          routerBitId: "bit_chamfer45_d24",
          xMm: m,
          yMm: m,
          widthMm: Math.max(60, w - m * 2),
          heightMm: botH,
          depthMm: 5,
          cornerRadiusMm: 6,
          clearPocketInterior: true,
        },
        {
          id: `zm_twin_top_${Date.now() + 1}`,
          label: "Üst Pahlı Göbek Girintisi",
          kind: "recess_pocket",
          routerBitId: "bit_chamfer45_d24",
          xMm: m,
          yMm: topY,
          widthMm: Math.max(60, w - m * 2),
          heightMm: topH,
          depthMm: 5,
          cornerRadiusMm: 6,
          clearPocketInterior: true,
        },
      ];
    },
  },
  {
    id: "preset_add_jpull_top_edge",
    labelTr: "Kenar J-Kulp Parmak Oyuğu Ekle",
    subtitleTr: "Üst kenar boyunca Ø28 mm J-profil bıçakla kulpsuz açma kanalı",
    badgeTr: "J-Kulp",
    defaultBitId: "bit_jpull_d28",
    buildZones: (w, h) => [
      {
        id: `zm_jpull_${Date.now()}`,
        label: "Üst Kenar J-Kulp Parmak Kanalı",
        kind: "edge_finger_pull",
        routerBitId: "bit_jpull_d28",
        xMm: 0,
        yMm: Math.max(0, h - 24),
        widthMm: w,
        heightMm: 24,
        depthMm: 10,
        clearPocketInterior: true,
      },
    ],
  },
  {
    id: "preset_slim_micro_shaker",
    labelTr: "İnce Mikro Shaker Girintisi (22 mm Seren)",
    subtitleTr: "Modern İskandinav ince çerçeveli, geniş iç göbekli kademeli girinti",
    badgeTr: "Slim Shaker",
    defaultBitId: "bit_flat_d10",
    buildZones: (w, h, t) => [
      {
        id: "zone_slim_shaker_1",
        label: "22mm İnce Mikro Göbek",
        kind: "recess_pocket",
        routerBitId: "bit_flat_d10",
        xMm: 22,
        yMm: 22,
        widthMm: Math.max(60, w - 44),
        heightMm: Math.max(60, h - 44),
        depthMm: Math.min(t - 6, 4.5),
        cornerRadiusMm: 3,
        clearPocketInterior: true,
        lockEdgeInsets: true,
        insetLeftMm: 22,
        insetRightMm: 22,
        insetTopMm: 22,
        insetBottomMm: 22,
      },
    ],
  },
  {
    id: "preset_stepped_deco_double",
    labelTr: "Art Deco Kademeli Çift Çerçeve",
    subtitleTr: "Dışta 45° pah kanalı ve içte derin düz göbekli çift kademe tasarım",
    badgeTr: "Art Deco",
    defaultBitId: "bit_chamfer45_d24",
    buildZones: (w, h, t) => [
      {
        id: "zone_deco_outer",
        label: "Dış Kademe Kanalı",
        kind: "frame_groove",
        routerBitId: "bit_chamfer45_d24",
        xMm: 54,
        yMm: 54,
        widthMm: Math.max(80, w - 108),
        heightMm: Math.max(80, h - 108),
        depthMm: 3.5,
        cornerRadiusMm: 2,
        clearPocketInterior: false,
        lockEdgeInsets: true,
        insetLeftMm: 54,
        insetRightMm: 54,
        insetTopMm: 54,
        insetBottomMm: 54,
      },
      {
        id: "zone_deco_inner",
        label: "İç Kademe Göbek",
        kind: "recess_pocket",
        routerBitId: "bit_flat_d10",
        xMm: 92,
        yMm: 92,
        widthMm: Math.max(50, w - 184),
        heightMm: Math.max(50, h - 184),
        depthMm: Math.min(t - 6, 6),
        cornerRadiusMm: 4,
        clearPocketInterior: true,
        lockEdgeInsets: true,
        insetLeftMm: 92,
        insetRightMm: 92,
        insetTopMm: 92,
        insetBottomMm: 92,
      },
    ],
  },
  {
    id: "preset_japandi_circle_pull",
    labelTr: "Japandi Dairesel Gömme Kulp Çukuru",
    subtitleTr: "Kulp deliksiz minimalist kapaklar için Ø90 mm kaşık parmak çukuru",
    badgeTr: "Japandi",
    defaultBitId: "bit_cove_r8_d20",
    buildZones: (w, h, t) => [
      {
        id: "zone_japandi_pull",
        label: "Ø90 Dairesel Çukur Kulp",
        kind: "cove_depression",
        routerBitId: "bit_cove_r8_d20",
        xMm: Math.max(28, w - 128),
        yMm: Math.round(h * 0.48),
        widthMm: 90,
        heightMm: 90,
        depthMm: Math.min(t - 6, 6.5),
        cornerRadiusMm: 45,
        clearPocketInterior: true,
      },
    ],
  },
  {
    id: "preset_triple_tower_panels",
    labelTr: "Üçlü Boy Göbek Girintisi",
    subtitleTr: "Yüksek gardırop ve boy kiler kapakları için 3 eşit kademeli göbek",
    badgeTr: "3 Göbek",
    defaultBitId: "bit_ogee_r4_d22",
    buildZones: (w, h, t) => {
      const m = 66;
      const gap = 46;
      const usableH = Math.max(180, h - m * 2 - gap * 2);
      const eachH = Math.round(usableH / 3);
      return [0, 1, 2].map((idx) => ({
        id: `zone_triple_pnl_${idx + 1}`,
        label: `Göbek #${idx + 1}`,
        kind: "recess_pocket" as const,
        routerBitId: "bit_ogee_r4_d22" as const,
        xMm: m,
        yMm: m + idx * (eachH + gap),
        widthMm: Math.max(50, w - m * 2),
        heightMm: eachH,
        depthMm: Math.min(t - 6, 5),
        cornerRadiusMm: 6,
        clearPocketInterior: true,
      }));
    },
  },
  {
    id: "preset_wide_batten_grooves",
    labelTr: "Geniş Lambri Derz Dizisi (68 mm Adım)",
    subtitleTr: "Modern rustik kapaklar için geniş aralıklı V60 dikey derz çizgileri",
    badgeTr: "Lambri",
    defaultBitId: "bit_v60_d12",
    buildZones: (w, h) => {
      const margin = 52;
      const pitch = 68;
      const count = Math.max(3, Math.floor(Math.max(120, w - margin * 2) / pitch));
      return [
        {
          id: "zone_wide_battens",
          label: `Geniş Lambri (${count}x)`,
          kind: "linear_flute_array",
          routerBitId: "bit_v60_d12",
          xMm: margin,
          yMm: 20,
          widthMm: 8,
          heightMm: Math.max(60, h - 40),
          depthMm: 3.5,
          repeatCount: count,
          repeatAxis: "x",
          pitchMm: roundMm(Math.max(120, w - margin * 2) / count, 1),
          clearPocketInterior: false,
        },
      ];
    },
  },
  {
    id: "preset_twin_capsule_coves",
    labelTr: "İkili Dikey Kapsül Çukur",
    subtitleTr: "Sol ve sağ simetrik R8 kaşık bıçaklı heykelsi kapsül oyuklar",
    badgeTr: "Çift Çukur",
    defaultBitId: "bit_cove_r8_d20",
    buildZones: (w, h, t) => {
      const m = Math.max(44, Math.round(w * 0.12));
      const gap = Math.max(28, Math.round(w * 0.08));
      const cw = Math.max(48, Math.round((w - m * 2 - gap) / 2));
      const ch = Math.max(100, h - 150);
      return [0, 1].map((i) => ({
        id: `zone_twin_cove_${i + 1}`,
        label: i === 0 ? "Sol Kapsül Çukur" : "Sağ Kapsül Çukur",
        kind: "cove_depression" as const,
        routerBitId: "bit_cove_r8_d20" as const,
        xMm: m + i * (cw + gap),
        yMm: 75,
        widthMm: cw,
        heightMm: ch,
        depthMm: Math.min(t - 6, 5.5),
        cornerRadiusMm: Math.round(cw / 2),
        clearPocketInterior: true,
      }));
    },
  },
  {
    id: "preset_asymmetric_architectural_lines",
    labelTr: "Asimetrik Mimari V90 Fuga Şeridi",
    subtitleTr: "Kulp kenarında 3 sık dikey V90 çizgi ile heykelsi cephe imzası",
    badgeTr: "V90 Şerit",
    defaultBitId: "bit_v90_d16",
    buildZones: (w, h) => [
      {
        id: "zone_asym_v90",
        label: "Üçlü Mimari V90 Şerit",
        kind: "linear_flute_array",
        routerBitId: "bit_v90_d16",
        xMm: Math.max(40, w - 130),
        yMm: 0,
        widthMm: 10,
        heightMm: h,
        depthMm: 4,
        repeatCount: 3,
        repeatAxis: "x",
        pitchMm: 28,
        clearPocketInterior: false,
      },
    ],
  },
] as const;

/**
 * Evaluates the exact CNC cutter depth profile `carveDepthMm(distFromWallMm)` inside a groove/pocket
 * of half-width `halfSpanMm` and target depth `depthMm` according to the physical router bit geometry.
 */
export function evaluateBitWallDepthProfile(
  bit: CncRouterBitDefinition,
  distInwardFromOuterEdgeMm: number,
  targetDepthMm: number
): number {
  const d = Math.max(0, Math.min(bit.maxDepthMm, targetDepthMm));
  const u = Math.max(0, distInwardFromOuterEdgeMm);
  if (d <= 0.05) return 0;

  switch (bit.profileShape) {
    case "v_groove": {
      const halfAngleRad = (((bit.includedAngleDeg || 90) / 2) * Math.PI) / 180;
      const slopeWallW = Math.max(1.2, d * Math.tan(halfAngleRad));
      if (u >= slopeWallW) return d;
      return roundMm((u / slopeWallW) * d, 2);
    }
    case "chamfer_45": {
      const slopeW = Math.max(1.5, d);
      if (u >= slopeW) return d;
      return roundMm((u / slopeW) * d, 2);
    }
    case "ball_nose":
    case "cove_bowl": {
      const R = Math.max(2, bit.cornerRadiusMm || bit.diameterMm / 2);
      const transitionW = Math.min(R, Math.sqrt(Math.max(0, 2 * R * d - d * d)));
      if (u >= transitionW) return d;
      const dx = transitionW - u;
      const dy = R - Math.sqrt(Math.max(0, R * R - dx * dx));
      return roundMm(Math.max(0, Math.min(d, d - dy)), 2);
    }
    case "roman_ogee": {
      // Classic S-curve inflection: convex upper shoulder -> concave lower cove
      const ogeeSpan = Math.max(5, (bit.cornerRadiusMm || 4) * 2.4);
      if (u >= ogeeSpan) return d;
      const t = u / ogeeSpan;
      const sCurve = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      return roundMm(sCurve * d, 2);
    }
    case "j_pull_edge": {
      const lipW = Math.max(6, bit.diameterMm * 0.55);
      if (u >= lipW) return d * 0.55;
      const t = u / lipW;
      return roundMm(d * Math.sin(Math.min(1, t) * Math.PI * 0.65), 2);
    }
    case "flat_pocket":
    default: {
      // Crisp 90° vertical shoulder (0.6mm micro-kerf transition for clean SVG rendering)
      if (u <= 0.4) return roundMm((u / 0.4) * d, 2);
      return d;
    }
  }
}

export interface CrossSectionSamplePoint {
  xMm: number;
  frontYMm: number; // Remaining material thickness at xMm (thicknessMm = untouched front, thicknessMm - depth = carved)
}

export interface DoorMillingEngineeringCheck {
  ok: boolean;
  severity: "ok" | "warning" | "error";
  minRemainingWebMm: number;
  hasHingeCupClashRisk: boolean;
  estimatedMillingMeters: number;
  estimatedCncCostEur: number;
  estimatedCycleSeconds: number;
  messagesTr: string[];
}

/**
 * Computes a high-resolution X-Z cross-section polyline across the door width (`0..doorWidthMm`)
 * at horizontal cut height `sliceYMm`, reflecting every active surface zone and its router bit shape.
 */
export function computeDoorCrossSectionSliceMm(params: {
  doorWidthMm: number;
  doorHeightMm: number;
  thicknessMm: number;
  sliceYMm: number;
  zones: ReadonlyArray<DoorSurfaceMillingZone>;
  sampleCount?: number;
}): CrossSectionSamplePoint[] {
  const W = Math.max(120, params.doorWidthMm);
  const T = Math.max(12, params.thicknessMm);
  const yCut = params.sliceYMm;
  const steps = Math.max(80, Math.min(360, params.sampleCount ?? 180));

  // Expand arrayed zones into concrete intervals intersecting yCut
  const activeIntervals: Array<{
    x0: number;
    x1: number;
    depthMm: number;
    bit: CncRouterBitDefinition;
    isBasePocket: boolean;
    isNestedFlute: boolean;
  }> = [];

  for (const z of params.zones) {
    const bit = getCncRouterBitById(z.routerBitId);
    const count = Math.max(1, Math.min(48, z.repeatCount || 1));
    const axis = z.repeatAxis || "x";
    const pitch = z.pitchMm || (axis === "x" ? z.widthMm * 2 : z.heightMm * 2);

    for (let i = 0; i < count; i++) {
      const zx = axis === "x" ? z.xMm + i * pitch : z.xMm;
      const zy = axis === "y" ? z.yMm + i * pitch : z.yMm;
      if (zx >= W || zy >= params.doorHeightMm) continue;
      const zw = Math.max(4, Math.min(W - zx, z.widthMm));
      const zh = Math.max(4, Math.min(params.doorHeightMm - zy, z.heightMm));

      if (yCut < zy || yCut > zy + zh) continue;

      // Exact corner-radius chord inset at yCut so KESİT A-A reflects Köşe R accurately
      const rawR = Math.max(0, Math.min(zw * 0.5, zh * 0.5, z.cornerRadiusMm ?? 0));
      let cornerInsetX = 0;
      if (rawR > 1) {
        const distFromBottom = yCut - zy;
        const distFromTop = zy + zh - yCut;
        const dyEdge = Math.min(distFromBottom, distFromTop);
        if (dyEdge < rawR) {
          const dyFromCenter = rawR - dyEdge;
          cornerInsetX = rawR - Math.sqrt(Math.max(0, rawR * rawR - dyFromCenter * dyFromCenter));
        }
      }
      const effX0 = zx + cornerInsetX;
      const effX1 = Math.max(effX0 + 1, zx + zw - cornerInsetX);
      const effW = effX1 - effX0;

      const isPerimeterChannel =
        !z.clearPocketInterior &&
        z.kind !== "linear_flute_array" &&
        z.kind !== "edge_finger_pull" &&
        zw > 36 &&
        zh > 36;

      if (isPerimeterChannel) {
        // Hollow perimeter channel cuts LEFT and RIGHT vertical edges at yCut, OR top/bottom rails when yCut hits a horizontal rail
        const kerf = Math.max(6, Math.min(effW * 0.4, Math.max(bit.diameterMm, z.depthMm * 2.2)));
        const onHorizRail = yCut <= zy + kerf || yCut >= zy + zh - kerf;
        if (onHorizRail) {
          activeIntervals.push({ x0: effX0, x1: effX1, depthMm: z.depthMm, bit, isBasePocket: false, isNestedFlute: false });
        } else {
          activeIntervals.push(
            { x0: effX0, x1: effX0 + kerf, depthMm: z.depthMm, bit, isBasePocket: false, isNestedFlute: false },
            { x0: Math.max(effX0, effX1 - kerf), x1: effX1, depthMm: z.depthMm, bit, isBasePocket: false, isNestedFlute: false }
          );
        }
      } else {
        const isBasePocket = z.kind === "recess_pocket" && count === 1 && zw > 80;
        const isNestedFlute = z.kind === "linear_flute_array" || (zw <= 36 && count >= 2);
        activeIntervals.push({ x0: effX0, x1: effX1, depthMm: z.depthMm, bit, isBasePocket, isNestedFlute });
      }
    }
  }

  const samples: CrossSectionSamplePoint[] = [];
  for (let s = 0; s <= steps; s++) {
    const x = roundMm((W * s) / steps, 2);
    let maxBasePocket = 0;
    let maxRegularCarve = 0;
    let maxNestedFlute = 0;
    for (const iv of activeIntervals) {
      if (x >= iv.x0 && x <= iv.x1) {
        const distFromNearestEdge = Math.min(x - iv.x0, iv.x1 - x);
        const dHere = evaluateBitWallDepthProfile(iv.bit, distFromNearestEdge, iv.depthMm);
        if (iv.isBasePocket) {
          if (dHere > maxBasePocket) maxBasePocket = dHere;
        } else if (iv.isNestedFlute) {
          if (dHere > maxNestedFlute) maxNestedFlute = dHere;
        } else {
          if (dHere > maxRegularCarve) maxRegularCarve = dHere;
        }
      }
    }
    // Additive carving ONLY when narrow flutes/grooves sit inside a base pocket; overlapping wide pockets take true CNC Z=0 max depth
    const baseAndRegular = Math.max(maxBasePocket, maxRegularCarve);
    const totalCarve =
      maxBasePocket > 0 && maxNestedFlute > 0
        ? Math.min(T - 2, Math.max(baseAndRegular, maxBasePocket + maxNestedFlute))
        : Math.max(baseAndRegular, maxNestedFlute);
    samples.push({
      xMm: x,
      frontYMm: roundMm(Math.max(1.5, T - totalCarve), 2),
    });
  }
  return samples;
}

/**
 * Audits manufacturability, rear web blow-through, Ø35×13mm hinge cup clash on vertical hinge strip,
 * and calculates exact linear toolpath meters & CNC machining surcharge.
 */
export function evaluateDoorSurfaceMillingEngineering(params: {
  doorWidthMm: number;
  doorHeightMm: number;
  thicknessMm: number;
  zones: ReadonlyArray<DoorSurfaceMillingZone>;
  hasHingeCups?: boolean;
}): DoorMillingEngineeringCheck {
  const T = params.thicknessMm || 18;
  let minRemainingWebMm = T;
  let hasHingeCupClashRisk = false;
  let totalPathMeters = 0;
  let totalCostEur = 0;
  let totalCycleSec = 0;
  const messagesTr: string[] = [];

  for (const z of params.zones) {
    const bit = getCncRouterBitById(z.routerBitId);
    const effDepth = Math.max(0, z.depthMm);
    const rem = roundMm(T - effDepth, 2);
    if (rem < minRemainingWebMm) minRemainingWebMm = rem;

    const reps = Math.max(1, z.repeatCount || 1);
    const perimM = ((z.widthMm + z.heightMm) * 2) / 1000;
    const areaM2 = (z.widthMm * z.heightMm) / 1_000_000;
    const stepoverMm = Math.max(3, bit.diameterMm * 0.55);
    const pocketPassMeters = z.clearPocketInterior ? (areaM2 * 1000) / stepoverMm : 0;
    const zoneMeters = (perimM + pocketPassMeters) * reps;

    totalPathMeters += zoneMeters;
    totalCostEur += zoneMeters * bit.costPerMeterEur;
    totalCycleSec += (zoneMeters * 1000) / Math.max(1200, bit.feedRateMmPerMin) * 60 + 3.5;

    // Check Ø35mm × 12.8mm rear hinge cup collision along left/right 21..58mm stile strip!
    if (params.hasHingeCups !== false) {
      const overlapsLeftHingeStrip = z.xMm < 58;
      const overlapsRightHingeStrip = z.xMm + z.widthMm > params.doorWidthMm - 58;
      if ((overlapsLeftHingeStrip || overlapsRightHingeStrip) && effDepth + 12.8 > T - 1.8) {
        hasHingeCupClashRisk = true;
      }
    }
  }

  let severity: "ok" | "warning" | "error" = "ok";
  if (minRemainingWebMm < 4.5) {
    severity = "error";
    messagesTr.push(
      `KRİTİK ET KALINLIĞI: Arka yüzeyde kalan et (${minRemainingWebMm} mm), 4.5 mm güvenli vakum ve kırılma sınırının altında!`
    );
  } else if (minRemainingWebMm < 6.5) {
    severity = "warning";
    messagesTr.push(
      `İnce Et Uyarısı: Kalan ${minRemainingWebMm} mm arka et kalınlığı için yüksek yoğunluklu (≥760 kg/m³) ham MDF kullanılmalıdır.`
    );
  }

  if (hasHingeCupClashRisk) {
    if (severity === "ok") severity = "warning";
    messagesTr.push(
      `MENTEŞE TASI ÇAKIŞMA RİSKİ: Kenardan ilk 58 mm içinde ${roundMm(T - minRemainingWebMm, 1)} mm derinlik, arka Ø35×12.8 mm menteşe tasıyla çakışabilir; seren payını ≥60 mm tutun veya 22 mm kapak seçin.`
    );
  }

  if (messagesTr.length === 0 && params.zones.length > 0) {
    messagesTr.push(
      `Üretime Uygun: Min. ${minRemainingWebMm} mm arka et kalınlığı, ${roundMm(totalPathMeters, 2)} m CNC takım yolu.`
    );
  }

  return {
    ok: severity !== "error",
    severity,
    minRemainingWebMm,
    hasHingeCupClashRisk,
    estimatedMillingMeters: roundMm(totalPathMeters, 2),
    estimatedCncCostEur: roundMm(totalCostEur, 2),
    estimatedCycleSeconds: Math.round(totalCycleSec),
    messagesTr,
  };
}

/**
 * Proportionally scales or preserves locked stile/rail insets when a custom surface-milled door
 * is applied across bays/drawers of varying widths and heights.
 */
export function scaleDoorSurfaceZonesToDimensions(
  zones: ReadonlyArray<DoorSurfaceMillingZone>,
  sourceWidthMm: number,
  sourceHeightMm: number,
  targetWidthMm: number,
  targetHeightMm: number
): DoorSurfaceMillingZone[] {
  const sw = Math.max(100, sourceWidthMm);
  const sh = Math.max(100, sourceHeightMm);
  const tw = Math.max(100, targetWidthMm);
  const th = Math.max(100, targetHeightMm);
  const rx = tw / sw;
  const ry = th / sh;

  return zones.map((z) => {
    if (z.lockEdgeInsets && z.insetLeftMm !== undefined && z.insetRightMm !== undefined) {
      const il = z.insetLeftMm;
      const ir = z.insetRightMm;
      const it = z.insetTopMm ?? il;
      const ib = z.insetBottomMm ?? il;
      return {
        ...z,
        xMm: il,
        yMm: ib,
        widthMm: Math.max(36, roundMm(tw - il - ir, 1)),
        heightMm: Math.max(36, roundMm(th - it - ib, 1)),
      };
    }
    if (z.kind === "edge_finger_pull") {
      return {
        ...z,
        xMm: 0,
        yMm: Math.max(0, roundMm(th - z.heightMm, 1)),
        widthMm: tw,
      };
    }
    if (z.kind === "linear_flute_array" && z.repeatAxis === "x" && z.pitchMm) {
      const margin = z.xMm;
      const usable = Math.max(40, tw - margin * 2);
      const nextCount = Math.max(2, Math.round(usable / z.pitchMm));
      return {
        ...z,
        heightMm: Math.max(40, roundMm(th - 48, 1)),
        repeatCount: nextCount,
        pitchMm: roundMm(usable / nextCount, 1),
      };
    }
    return {
      ...z,
      xMm: roundMm(z.xMm * rx, 1),
      yMm: roundMm(z.yMm * ry, 1),
      widthMm: Math.max(10, roundMm(z.widthMm * rx, 1)),
      heightMm: Math.max(10, roundMm(z.heightMm * ry, 1)),
    };
  });
}


/**
 * Counts the total physical door leaves on a module across all bays (0 if completely open).
 */
export function countModuleDoorLeaves(mod: ModuleInstance): number {
  if (!mod.bays || mod.bays.length === 0) return 0;
  const firstType = mod.bays[0]?.door?.type;
  const firstSys = mod.bays[0]?.door?.doorSystemId;
  if (firstType === "sliding" || firstType === "sliding_bottom" || firstSys?.startsWith("sliding")) {
    return Math.max(2, mod.bays.length);
  }
  let total = 0;
  for (const b of mod.bays) {
    const dt = b.door?.type || "open";
    if (dt === "open") continue;
    if (dt === "double" || dt === "inset_double" || dt === "folding") {
      total += 2;
    } else {
      total += 1;
    }
  }
  return total;
}

/**
 * Reconfigures a module cleanly to have `targetDoorCount` (0..10) equal-width door leaves,
 * automatically adjusting bay topology (`widthRatio` 2 for double-door bays vs 1 for single-door bays)
 * and widening narrow modules so every leaf satisfies DIN 68871 ergonomic leaf width limits.
 */
export function applyModuleTargetDoorCount(
  mod: ModuleInstance,
  targetDoorCount: number
): ModuleInstance {
  const cloned: ModuleInstance = structuredClone(mod);
  const clampedCount = Math.max(0, Math.min(10, Math.round(targetDoorCount)));
  const tplBay = cloned.bays[0];

  if (clampedCount === 0) {
    cloned.isOpenFront = true;
    cloned.bays = cloned.bays.map((b) => ({
      ...b,
      door: {
        ...b.door,
        type: "open",
        doorSystemId: "open",
      },
    }));
    return cloned;
  }

  cloned.isOpenFront = false;
  const isSliding =
    tplBay?.door?.type === "sliding" ||
    tplBay?.door?.type === "sliding_bottom" ||
    Boolean(tplBay?.door?.doorSystemId?.startsWith("sliding"));

  if (isSliding && clampedCount >= 2) {
    const slideLeaves = Math.max(2, Math.min(8, clampedCount));
    const minSlideWidth = slideLeaves * 580;
    if (cloned.dimensions.width < minSlideWidth) {
      cloned.dimensions.width = Math.min(6400, minSlideWidth);
    }
    cloned.bays = Array.from({ length: slideLeaves }, (_, idx) => {
      const src = cloned.bays[idx] || tplBay;
      return {
        ...structuredClone(src),
        index: idx,
        customWidth: undefined,
        widthRatio: 1,
        shelves: (src?.shelves || []).map((s, sIdx) => ({
          ...s,
          id: `sh_${cloned.id}_${idx}_${sIdx}`,
          bayIndex: idx,
        })),
        hangingRails: (src?.hangingRails || []).map((r, rIdx) => ({
          ...r,
          id: `rail_${cloned.id}_${idx}_${rIdx}`,
          bayIndex: idx,
        })),
        drawers: (src?.drawers || []).map((d, dIdx) => ({
          ...d,
          id: `drw_${cloned.id}_${idx}_${dIdx}`,
          bayIndex: idx,
        })),
        specialFittings: (src?.specialFittings || []).map((f, fIdx) => ({
          ...f,
          id: `fit_${cloned.id}_${idx}_${fIdx}`,
          bayIndex: idx,
        })),
        door: {
          ...(src?.door || { id: `door_${cloned.id}_${idx}`, bayIndex: idx, softClose: true, type: "sliding" }),
          id: `door_${cloned.id}_${idx}`,
          bayIndex: idx,
          type: "sliding",
          doorSystemId: src?.door?.doorSystemId?.startsWith("sliding")
            ? src.door.doorSystemId
            : "sliding_top_hung",
        },
      };
    });
    return cloned;
  }

  // Hinged leaf packing: pair leaves into structural `double` bays (widthRatio=2) + optional trailing `single_right` bay (widthRatio=1)
  // For 2 leaves on wide cabinets (>1200mm), keep 2 separate single bays or 1 double bay <=1200mm so shelf span stays <=1050mm!
  const bayLeafPlan: Array<"single_left" | "single_right" | "double"> = [];
  if (clampedCount === 1) {
    bayLeafPlan.push("single_left");
  } else if (clampedCount === 2 && cloned.dimensions.width > 1150) {
    bayLeafPlan.push("single_left", "single_right");
  } else {
    let rem = clampedCount;
    while (rem >= 2) {
      bayLeafPlan.push("double");
      rem -= 2;
    }
    if (rem === 1) {
      bayLeafPlan.push("single_right");
    }
  }

  // Ensure ergonomic minimum leaf width (>= 380mm per hinged leaf, >= 300mm for kitchen/bathroom)
  const minLeafMm =
    cloned.category.startsWith("kitchen") || cloned.category.startsWith("bathroom") ? 350 : 420;
  const maxLeafMm = 600;
  const minTotalW = clampedCount * minLeafMm;
  const maxComfortW = clampedCount * maxLeafMm;
  if (cloned.dimensions.width < minTotalW) {
    cloned.dimensions.width = Math.min(6400, minTotalW);
  } else if (clampedCount === 1 && cloned.dimensions.width > 650) {
    cloned.dimensions.width = 600;
  } else if (cloned.dimensions.width > maxComfortW + 200) {
    cloned.dimensions.width = Math.max(minTotalW, clampedCount * 500);
  }

  cloned.bays = bayLeafPlan.map((doorKind, idx) => {
    const src = cloned.bays[idx] || tplBay;
    const baseDoor = src?.door || {
      id: `door_${cloned.id}_${idx}`,
      bayIndex: idx,
      type: doorKind,
      softClose: true,
    };
    return {
      ...structuredClone(src),
      index: idx,
      customWidth: undefined,
      widthRatio: doorKind === "double" ? 2 : 1,
      shelves: (src?.shelves || []).map((s, sIdx) => ({
        ...s,
        id: `sh_${cloned.id}_${idx}_${sIdx}`,
        bayIndex: idx,
      })),
      hangingRails: (src?.hangingRails || []).map((r, rIdx) => ({
        ...r,
        id: `rail_${cloned.id}_${idx}_${rIdx}`,
        bayIndex: idx,
      })),
      drawers: (src?.drawers || []).map((d, dIdx) => ({
        ...d,
        id: `drw_${cloned.id}_${idx}_${dIdx}`,
        bayIndex: idx,
      })),
      specialFittings: (src?.specialFittings || []).map((f, fIdx) => ({
        ...f,
        id: `fit_${cloned.id}_${idx}_${fIdx}`,
        bayIndex: idx,
      })),
      door: {
        ...baseDoor,
        id: `door_${cloned.id}_${idx}`,
        bayIndex: idx,
        type: doorKind,
        doorSystemId: doorKind === "double" ? "hinged_double" : "hinged_single",
        softClose: baseDoor.softClose ?? true,
      },
    };
  });

  return cloned;
}
