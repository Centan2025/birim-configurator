import type { SceneObjectInstance, CustomModuleTemplateRecord } from "./scene-objects-engine";
import type { PanelCutoutConfig } from "./panel-cutouts";

export type UnitLength = number; // in millimeters (mm)

export type OpeningDirection =
  | "left"
  | "right"
  | "double"
  | "lift"
  | "sliding"
  | "folding"
  | "open"
  | "none"
  | "single_left"
  | "single_right"
  | "inset_left"
  | "inset_right"
  | "inset_double"
  | "half_overlay_left"
  | "half_overlay_right"
  | "sliding_bottom"
  | "lift_parallel"
  | "lift_bi_fold"
  | "lift_up_stay"
  | "pocket"
  | "tambour";

export type DoorSystemId =
  | "hinged_single"
  | "hinged_double"
  | "hinged_inset"
  | "hinged_overlay_variant"
  | "sliding_top_hung"
  | "sliding_bottom_rolling"
  | "sliding_coplanar"
  | "lift_parallel"
  | "lift_bi_fold"
  | "lift_up_stay"
  | "folding_side"
  | "pocket_retractable"
  | "tambour_roller"
  | "open";

export type DoorOverlayType = "full_overlay" | "half_overlay" | "inset";

export type SlidingMountingType =
  | "inset_inside"
  | "top_hung_exposed"
  | "top_hung_pelmet"
  | "coplanar_flush";

export type HandleCategory =
  | "knob"
  | "bar_handle"
  | "long_profile_handle"
  | "edge_profile"
  | "recessed_grip"
  | "gola_profile"
  | "j_pull"
  | "milled_wood_grip"
  | "decorative_bespoke"
  | "handleless_plain";

export type OpeningTechnology =
  | "manual_standard"
  | "soft_close"
  | "push_to_open"
  | "push_to_open_soft_close"
  | "servo_electric"
  | "sliding_damped"
  | "folding_assisted"
  | "lift_counterbalanced"
  | "pocket_assisted"
  | "drop_down_damped";

export type BackPanelType = "grooved" | "rebated" | "nailed" | "flush" | "none";

export type CarcassJoineryTopology =
  | "sides_through"       // Tip A — Yan dikmeler boyda (standart yapı)
  | "top_bottom_through"  // Tip B — Alt ve üst tabla boyda (TV ünitesi / konsol)
  | "miter_45"            // Tip C — 45° Gönye (Mitered) birleşim
  | "kitchen_stretchers"; // Tip D — Mutfak alt modül ön/arka üst kayıtlı yapı

export type KitchenTopStretcherMode =
  | "horizontal"          // Yatay ön/arka kayıt (standart kapaklı/çekmeceli alt modül)
  | "vertical_sink"       // Dikey ön alın kaydı + iptal arka kayıt (eviye altı)
  | "rear_vertical"       // Yatay ön kayıt + dikey arka alın kaydı
  | "aluminum_reinforced";// Alüminyum/çelik mukavemet kaydı (900-1200mm geniş ocak altı)

export type AppliedEndPanelMode = "none" | "carcass_height" | "floor_to_top";

export type DrawerBoxSystemType =
  | "wooden_undermount"    // Gizli raylı ahşap kasa (Blum Tandem/Movento, Hettich Quadro)
  | "metal_box_legrabox"   // Metal yanaklı kutu (Blum Legrabox / Merivobox — sadece 16mm taban & sırt)
  | "metal_box_tandembox"  // Metal yanaklı kutu (Blum Tandembox — sadece 16mm taban & sırt)
  | "metal_box_avantech"   // Metal yanaklı kutu (Hettich AvanTech — sadece 16mm taban & sırt)
  | "ball_bearing_side";   // Bilyalı teleskopik yan ray (W_cell - 26mm dış kasa)

export type SlopedCeilingMode = "none" | "back_slope" | "left_slope" | "right_slope";

export type MultiHoleBoringMode =
  | "full_system_32"
  | "zone_32"
  | "cluster_5"
  | "cluster_3"
  | "single_pin"
  | "none";

export type CeilingType =
  | "flat_plaster"
  | "dropped_perimeter_cove"
  | "gypsum_soffit_bulkhead"
  | "exposed_wood_beams"
  | "coffered_baffle"
  | "sloped_attic";

export type GrainContinuityMode =
  | "none"
  | "module_vertical"
  | "module_4way"
  | "facade_continuous";

export interface SpaceCeilingConfig {
  enabled: boolean;
  ceilingType: CeilingType;
  showIn3D?: boolean;
  showInElevation2D?: boolean;
  translucentCutawayIn3D?: boolean;
  dropHeightMm?: UnitLength;
  soffitDepthMm?: UnitLength;
  beamHeightMm?: UnitLength;
  beamWidthMm?: UnitLength;
  beamSpacingMm?: UnitLength;
  bafflePitchMm?: UnitLength;
  hasHiddenLedCove?: boolean;
  hasRecessedSpots?: boolean;
  slopeKneeHeightMm?: UnitLength;
  slopeAngleDeg?: number;
  slopeDirection?: "left_to_right" | "right_to_left" | "back_to_front";
  slopeDirections?: ("left_to_right" | "right_to_left" | "back_to_front")[];
  wallSlopes?: Partial<
    Record<
      "left_to_right" | "right_to_left" | "back_to_front",
      { enabled: boolean; kneeHeightMm: number; angleDeg: number }
    >
  >;
  colorHex?: string;
}

export interface SlopedCeilingConfig {
  mode: SlopedCeilingMode;
  kneeHeightMm: UnitLength; // H_knee (diz duvarı / eğim başlangıç yüksekliği)
  slopeAngleDeg: number;    // Eğim açısı (alpha)
  topFlatSpanMm?: UnitLength;
}

export interface BaseboardNotchConfig {
  enabled: boolean;
  depthMm: UnitLength;  // Örn. 15mm süpürgelik kalınlığı
  heightMm: UnitLength; // Örn. 80mm süpürgelik yüksekliği
}

export type ModuleFamilyId =
  | "fam_kitchen_base"
  | "fam_kitchen_wall"
  | "fam_kitchen_tall"
  | "fam_wardrobe"
  | "fam_bathroom_laundry"
  | "fam_living_entryway"
  | "fam_workspace_contract"
  | "fam_special_corner"
  | "fam_complementary";

export type ModuleCategory =
  | "wardrobe"
  | "wardrobe_corner"
  | "wardrobe_walkin"
  | "kitchen_base"
  | "kitchen_wall"
  | "kitchen_tall"
  | "kitchen_corner"
  | "kitchen_island"
  | "bathroom_vanity"
  | "bathroom_tall"
  | "laundry_utility"
  | "living_media"
  | "entryway_mudroom"
  | "office_workspace"
  | "hospitality_retail"
  | "special_corner"
  | "complementary";

export type JointType = "minifix_dowel" | "confirmat" | "dowel_only" | "groove" | "rebate" | "miter_45";

export type GrainDirection = "lengthwise" | "crosswise" | "none";

export interface Dimensions3D {
  width: UnitLength;
  height: UnitLength;
  depth: UnitLength;
}

export interface Position3D {
  x: UnitLength;
  y: UnitLength;
  z: UnitLength;
}

export interface Rotation3D {
  x: number; // degrees
  y: number; // degrees
  z: number; // degrees
}

export interface MaterialDefinition {
  id: string;
  name: string;
  brand?: string;
  decorCode?: string;
  surfaceFinish?: string;
  category: "wood" | "lacquer" | "laminate" | "glass" | "stone" | "metal" | "mirror" | "compact";
  thickness: UnitLength; // standard: 18mm, 8mm, etc.
  densityKgPerM3?: number; // default: 650 laminate, 750 lacquer/MDF, 920 glass
  /** Young's Modulus (MPa) for EN 16122 shelf deflection (e.g. 2200 particleboard, 2800 MDF, 70000 tempered glass) */
  elasticModulusMpa?: number;
  /** True when manufacturer/lab mechanical datasheet is verified; false/omitted on custom materials triggers VERIFICATION_REQUIRED */
  mechanicalDataVerified?: boolean;
  colorHex: string;
  roughness: number;
  metalness: number;
  textureUrl?: string;
  costPerM2: number; // EUR per m²
  edgeBandCostPerM: number;
  hasGrain: boolean;
  requiresEdgeBanding?: boolean;
  requiresPaintshop?: boolean;
}

export interface EdgeBandingSpec {
  top: boolean;
  bottom: boolean;
  left: boolean;
  right: boolean;
  thickness: UnitLength; // e.g. 1mm or 2mm ABS
  colorMatchId?: string;
}

export interface DrillingHole {
  id: string;
  diameter: UnitLength; // e.g. 5, 8, 15, 35 mm
  depth: UnitLength; // e.g. 12.5, 13.5, 30 mm
  x: UnitLength; // coordinate on the piece's coordinate system
  y: UnitLength;
  z: UnitLength; // surface face: 0 for front, thickness for back, or edge
  direction: "face_front" | "face_back" | "edge_top" | "edge_bottom" | "edge_left" | "edge_right";
  purpose:
    | "minifix_cam"
    | "cabineo_pocket"
    | "minifix_bolt"
    | "minifix_through_bolt"
    | "dowel"
    | "hinge_cup"
    | "hinge_mount"
    | "shelf_pin"
    | "slide_mount"
    | "drawer_hook"
    | "drawer_front_fixer"
    | "wall_hanger"
    | "aventos_locator"
    | "cable_exit"
    | "rafix_housing"
    | "rafix_stud"
    | "handle";
}

export type FixedShelfConnectorType = "minifix_dowel" | "rafix_20";

export interface ParametricPart {
  id: string; // Deterministic stable ID (e.g. "P_mod1_side_left")
  moduleId: string;
  bayIndex?: number;
  label: string;
  role: string;
  dimensions: Dimensions3D; // width, height, depth/thickness (panel local coordinates)
  materialId: string;
  grain: GrainDirection;
  grainGroupId?: string;
  grainOffsetXMm?: UnitLength;
  grainOffsetYMm?: UnitLength;
  grainSequenceLabel?: string;
  multiHoleMode?: MultiHoleBoringMode;
  multiHoleRowCount?: 2 | 3;
  multiHoleFrontSetbackMm?: UnitLength;
  multiHoleEdgeMarginMm?: UnitLength;
  multiHoleDividerThroughBore?: boolean;
  adjustableShelfPositionsY?: UnitLength[];
  edgeBanding: EdgeBandingSpec;
  jointType: JointType;
  holes: DrillingHole[];
  position: Position3D; // Global or module-relative position
  rotation?: [number, number, number];
  isFrontFacing?: boolean;
  hardwareRefId?: string;
  handleSpacingMm?: UnitLength;
  isInsetDoor?: boolean;
  /** Hinge cup/mount Y positions relative to this part's bottom edge (mm) */
  hingePositionsY?: UnitLength[];
  /** Secondary face (back face of middle divider) hinge mount Y positions (mm) */
  hingePositionsBackY?: UnitLength[];
  /** T-junction Y positions on intermediate divider where opposing fixed shelves meet (requires through-bolt minifix) */
  tJunctionFixedShelfYs?: UnitLength[];
  /** Fixed shelf Y positions on a single side of side/divider panel (Minifix 15 + Dowel) */
  fixedShelfJointYs?: UnitLength[];
  /** Exact front setback (mm) of fixed shelves relative to carcass front edge for 0.00mm coaxial side/divider drilling */
  fixedShelfFrontOffsetMm?: number;
  /** Exact net depth (mm) of fixed shelves for 0.00mm coaxial rear bolt alignment on side/divider panels */
  fixedShelfDepthMm?: number;
  /** Blum/Hettich concealed drawer runner Ø5x12mm Euro screw rows on outer side panels */
  drawerRunnerSpecs?: Array<{ y: number; runnerLengthMm: number; isInternal?: boolean; drawerId?: string }>;
  /** Drawer runner Ø5x12mm rows on left face (face_front) of intermediate divider */
  dividerLeftDrawerRunners?: Array<{ y: number; runnerLengthMm: number; isInternal?: boolean; drawerId?: string }>;
  /** Drawer runner Ø5x12mm rows on right face (face_back) of intermediate divider */
  dividerRightDrawerRunners?: Array<{ y: number; runnerLengthMm: number; isInternal?: boolean; drawerId?: string }>;
  /** Fixed shelf Y positions using Rafix 20 cam connector (Ø5mm stud on upright, Ø20mm pocket on shelf) */
  rafixShelfJointYs?: UnitLength[];
  /** Single-sided fixed shelf Y positions on front/left face of intermediate divider */
  dividerLeftFixedShelfYs?: UnitLength[];
  /** Custom CNC surface milling zones (gola, flutes, arches, pockets) propagated to CutPiece */
  surfaceMillingZones?: import("./door-cnc-router-engine").DoorSurfaceMillingZone[];
  /** Single-sided fixed shelf Y positions on back/right face of intermediate divider */
  dividerRightFixedShelfYs?: UnitLength[];
  /** Rafix 20 stud Y positions on front/left face of intermediate divider */
  dividerLeftRafixYs?: UnitLength[];
  /** Rafix 20 stud Y positions on back/right face of intermediate divider */
  dividerRightRafixYs?: UnitLength[];
  /** Vertical offset from bottom of floor-standing upright to bottom carcass panel (e.g. plinthHeight on wardrobes) */
  bottomJointOffsetY?: UnitLength;
  /** Top carcass panel thickness for accurate upper Minifix bolt positioning */
  matingPanelThicknessMm?: UnitLength;
  /** Back groove X offset from rear edge (default 18-20mm) */
  backGrooveOffsetMm?: UnitLength;
  /** Back groove width in mm (t_back + 0.5mm, e.g. 8.5mm) */
  backGrooveWidthMm?: UnitLength;
  /** Whether back groove routing applies to this part */
  hasBackGroove?: boolean;
  /** Optional CNC LED groove routing metadata */
  ledGrooveSpec?: {
    enabled: boolean;
    offsetFromFrontMm: UnitLength;
    widthMm: UnitLength;
    depthMm: UnitLength;
    cableExitHole?: boolean;
  };
  /** Optional Gola L/C profile notches on top/middle of front edge of side/divider panels */
  golaNotches?: {
    kind: "L_TOP" | "C_MID";
    yBottomMm: UnitLength;
    widthMm: UnitLength;
    heightMm: UnitLength;
  }[];
  /** Enable depth-based 3-minifix rule for deep panels (W > 500mm) */
  useDepthBasedConnectorRule?: boolean;
  /** Whether a vertical side panel is mirrored so its inner face is referenced consistently on CNC */
  mirrorInnerFaceX?: boolean;
  /** Explicit sink/hob CNC cutout metadata for countertops */
  hasSinkOrHobCutout?: boolean;
  cutoutWidthMm?: UnitLength;
  cutoutDepthMm?: UnitLength;
  /** Carcass joinery topology for matching cam/bolt faces */
  carcassJoineryTopology?: "sides_through" | "top_bottom_through" | "miter_45" | "kitchen_stretchers";
  /** Optional tenant/module carcass connector system */
  connectorSystem?: "minifix_dowel" | "lamello_cabineo" | "confirmat";
  /** Kitchen top stretcher mode so side-panel top bolts hit actual stretcher positions */
  kitchenStretcherMode?: "horizontal" | "rear_vertical" | "vertical_sink" | "aluminum_reinforced";
  /** Back panel construction mode */
  backPanelMode?: "grooved" | "rebated" | "nailed" | "flush" | "none";
  /** Wooden drawer 8.5x6mm bottom groove (13mm up from bottom edge) */
  hasDrawerBottomGroove?: boolean;
  drawerBottomGrooveOffsetMm?: UnitLength;
  drawerBottomGrooveWidthMm?: UnitLength;
  drawerBottomGrooveDepthMm?: UnitLength;
  isWoodenDrawerBox?: boolean;
  drawerBoxBaseOffsetMm?: number;
  isWallCabinet?: boolean;
  cutoutCenterXMm?: UnitLength;
  /** Actual door leaf thickness (mm) for dynamic inset setback X = 37 + T_door + reveal */
  insetDoorThicknessMm?: UnitLength;
  /** Front flush reveal clearance (mm) on inset doors (default 2mm) */
  insetRevealGapMm?: UnitLength;
  /** Y coordinates along carcass_bottom / carcass_top where intermediate dividers mate coaxially */
  dividerJointPositionsY?: UnitLength[];
  /** Non-rectangular 2D CNC outer contour vertices [xMm, yMm][] (e.g. sloped ceiling trapezoid or stadium slab) */
  polygonContourMm?: [number, number][];
  /** Canonical 3D-synced handle drilling spec so 3D handle posts and CNC Ø5mm through-bores match 1:1 */
  handleDrillSpec?: {
    orientation: "horizontal" | "vertical";
    centerXMm: UnitLength;
    centerYMm: UnitLength;
    spacingCcMm: UnitLength;
  };
}

export interface ShelfConfig {
  id: string;
  bayIndex: number;
  elevationY: UnitLength; // offset from inner bottom panel
  isAdjustable: boolean;
  /** Synchronized structural tie flag (`true` === `!isAdjustable`, Konstruktionsboden) */
  isFixed?: boolean;
  /** Industrial KD connector hardware used when shelf is fixed (`!isAdjustable`) */
  fixedConnectorType?: FixedShelfConnectorType;
  thickness?: UnitLength;
  frontSetbackMm?: UnitLength; // default 10-20mm, >=25mm when vertical LED active
  pinHoleGroup?: "single" | "triple_32" | "five_64" | "full_line";
  isGlass?: boolean;
  isHidden?: boolean;
}

export interface HangingRailConfig {
  id: string;
  bayIndex: number;
  elevationY: UnitLength;
  profileType?:
    | "oval_30x15"
    | "round_25"
    | "led_black_30x15"
    | "brass_25"
    | "lift_pantograph"
    | "pullout_front";
  hasIntegratedLed?: boolean;
  isLiftMechanism?: boolean; // Pull-down wardrobe lift (Pantograf)
  isHidden?: boolean;
}

export interface DrawerConfig {
  id: string;
  bayIndex: number;
  elevationY: UnitLength;
  height: UnitLength;
  slideType:
    | "soft_close"
    | "push_to_open"
    | "standard"
    | "push_to_open_soft_close"
    | "servo_electric";
  boxSystemType?: DrawerBoxSystemType;
  boxSideProfileCode?: "N" | "M" | "K" | "C" | "F";
  isInternal?: boolean; // İç çekmece (behind door)
  hasSiphonCutout?: boolean; // Eviye altı U-kesimli sifon boşluğu
  siphonCutoutWidthMm?: UnitLength;
  siphonCutoutDepthMm?: UnitLength;
  hasCooktopHeatShield?: boolean; // Ocak altı sığ çekmece + ısı koruma sacı
  grainGroupId?: string; // Damar takibi grubu
  frontMaterialId?: string;
  frontProfile?: DoorCrossSectionProfile;
  surfaceMillingZones?: import("./door-cnc-router-engine").DoorSurfaceMillingZone[];
  activeRouterBitId?: import("./door-cnc-router-engine").CncRouterBitProfileId;
  hardwareProductId?: string;
  nominalLengthMm?: UnitLength;
  isHidden?: boolean;
}

export interface SpecialFittingConfig {
  id: string;
  bayIndex: number;
  elevationY: UnitLength;
  type:
    | "trouser_rack"
    | "shoe_rack"
    | "wire_basket"
    | "tie_rack"
    | "belt_rack"
    | "led_profile"
    | "led_vertical_strip"
    | "led_rod_strip"
    | "wardrobe_lift"
    | "jewelry_tray"
    | "corner_lemans"
    | "magic_corner"
    | "carousel_half_moon"
    | "pantry_pullout"
    | "waste_bin"
    | "spice_pullout"
    | "dish_drainer"
    | "imove_pull_down"
    | "foldable_ironing_board"
    | "swivel_mirror"
    | "cutlery_tray";
  swingDirection?: "left" | "right";
  height: UnitLength;
  width?: UnitLength;
  depth?: UnitLength;
  hardwareProductId?: string;
  isHidden?: boolean;
}

export type DoorCrossSectionProfile =
  | "flat_slab"
  | "shaker_frame"
  | "slim_micro_shaker"
  | "double_shaker_panel"
  | "roman_ogee_classic"
  | "stepped_deco_frame"
  | "fluted_ribbed"
  | "wide_batten_slats"
  | "horizontal_v_groove"
  | "chevron_herringbone"
  | "reeded_half_round"
  | "recessed_oval_pill"
  | "pocket_circle_pull"
  | "louvered_vent"
  | "glass_frame"
  | "full_smoked_glass"
  | "french_mullion_glass"
  | "fluted_reeded_glass"
  | "mirror_door"
  | "mirror_frameless"
  | "bronze_tinted_mirror"
  | "bevel_45"
  | "j_pull_bevel"
  | "cove_arch"
  | "center_glass_frame"
  | "u_glass_open_top"
  | "custom_cad_profile";

export interface DoorConfig {
  id: string;
  bayIndex: number;
  type:
    | "single_left"
    | "single_right"
    | "double"
    | "sliding"
    | "folding"
    | "open"
    | "inset_left"
    | "inset_right"
    | "inset_double"
    | "half_overlay_left"
    | "half_overlay_right"
    | "sliding_bottom"
    | "lift_parallel"
    | "lift_bi_fold"
    | "lift_up_stay"
    | "pocket"
    | "tambour";
  doorSystemId?: DoorSystemId;
  slidingMountingType?: SlidingMountingType;
  overlayType?: DoorOverlayType;
  openingTechnology?: OpeningTechnology;
  handleCategory?: HandleCategory;
  handleProfileId?: string;
  hardwareProductId?: string;
  doorThicknessMm?: UnitLength;
  doorMaterialId?: string;
  grainGroupId?: string;
  bottomOverhangMm?: UnitLength; // Örn. üst dolapta -15mm kulpsuz alt sarkıtma
  doorBottomGapMm?: UnitLength; // Kısmi kapak: alttan açık bırakılan yükseklik (mm)
  doorTopGapMm?: UnitLength; // Kısmi kapak: üstten açık bırakılan yükseklik (mm)
  handleType?: "standard" | "integrated_profile" | "push_to_open" | "none";
  softClose: boolean;
  hingeCount?: number;
  hingeBottomOffsetMm?: UnitLength;
  hingeTopOffsetMm?: UnitLength;
  isGlassFramed?: boolean;
  crossSectionProfile?: DoorCrossSectionProfile;
  drawerFrontProfile?: DoorCrossSectionProfile;
  customCadProfileName?: string;
  customCadPolygon?: { x: number; y: number }[];
  surfaceMillingZones?: import("./door-cnc-router-engine").DoorSurfaceMillingZone[];
  activeRouterBitId?: import("./door-cnc-router-engine").CncRouterBitProfileId;
  handleOrientation?: "auto" | "vertical" | "horizontal";
  handleOffsetY?: UnitLength;
  handleEdgeInsetX?: UnitLength;
  handleLengthMm?: UnitLength;
  handleMaterialId?: string;
  doorEdgeBandThicknessMm?: UnitLength;
  /** Distinguishes CNC-routed 1-piece MDF shaker vs true 5-piece rail-and-stile frame construction */
  doorFrameConstruction?: "monoblock_cnc" | "five_piece_rail_stile";
  /** Sol kör klapa genişliği (mm) — Eş-düzlem klapada menteşe eksenini otomatik uyarlar */
  frontFillerLeftMm?: UnitLength;
  /** Sağ kör klapa genişliği (mm) */
  frontFillerRightMm?: UnitLength;
  /** Klapa konumu: dış kapakla eş-düzlem (robot/95° menteşe) veya içerlek kayıt (110° düz menteşe) */
  frontFillerPosition?: "coplanar_front" | "recessed_inner";
  /** Optional legacy hinge swing direction alias */
  direction?: "left" | "right";
  /** Optional legacy alias for slidingMountingType */
  slidingMountType?: SlidingMountingType;
  /** Dış çekmece üstündeki bölgenin kapak durumu (varsayılan: auto/closed) */
  upperZoneDoorState?: "auto" | "closed" | "open";
  /** Dış çekmece altındaki bölgenin kapak durumu (varsayılan: auto/closed, >=140mm boşlukta alt kapak üretir) */
  lowerZoneDoorState?: "auto" | "closed" | "open";
  /** Çoklu dış çekmece aralıklarındaki her kapak bölgesinin bağımsız durumu ("lower" | "mid_0" | "mid_1" | ... | "upper") */
  zoneDoorStates?: Record<string, "closed" | "open">;
}

export interface SubDividerConfig {
  id: string;
  bayIndex: number;
  offsetX: UnitLength;
  elevationY: UnitLength;
  height: UnitLength;
  thickness?: UnitLength;
  isHidden?: boolean;
}

export interface BayConfig {
  index: number;
  widthRatio?: number;
  customWidth?: UnitLength;
  shelves: ShelfConfig[];
  hangingRails: HangingRailConfig[];
  drawers: DrawerConfig[];
  specialFittings: SpecialFittingConfig[];
  subDividers?: SubDividerConfig[];
  door: DoorConfig;
}

/**
 * Recursive Interior Partition Cell Tree (MD Spec Section 1.2 & Section 4)
 */
export interface PartitionCellBounds3D {
  minX: UnitLength;
  maxX: UnitLength;
  minY: UnitLength;
  maxY: UnitLength;
  minZ: UnitLength;
  maxZ: UnitLength;
}

export interface PartitionCellNode {
  id: string;
  bounds: PartitionCellBounds3D;
  splitType: "NONE" | "HORIZONTAL_STACK" | "VERTICAL_COLUMNS";
  dividerThicknessMm?: UnitLength;
  children: PartitionCellNode[];
  contents?: {
    shelves?: ShelfConfig[];
    drawers?: DrawerConfig[];
    hangingRails?: HangingRailConfig[];
    specialFittings?: SpecialFittingConfig[];
    applianceType?: "oven" | "microwave" | "fridge" | "dishwasher" | "washer_dryer";
  };
  assignedDoor?: DoorConfig;
}

export type PlinthConstructionType =
  | "pedestal_box" // Independent 4-sided leveled structural plinth box + cross-ribs + bottom PVC seal (Wardrobe/Living standard)
  | "adjustable_legs_clip" // DIN 68935 / Häfele Axilo legs + snap-on C-clip front/side plinth + PVC water seal (Kitchen/Bath standard)
  | "gable_rails"; // Full-height side panels to floor + dual front/rear structural plinth rails + divider ribs (Built-in standard)

export interface CrownMoldingConfig {
  enabled: boolean;
  style: "modern_flat" | "stepped" | "classic_coving" | "led_channel";
  heightMm: UnitLength;
  projectionMm: UnitLength;
  materialId?: string;
}

export interface CarcassConfig {
  roofSlope?: { side: "none" | "left" | "right" | "rear"; kneeWallHeightMm: number; slopeRunMm: number };
  secondaryRoofSlope?: { side: "none" | "left" | "right" | "rear"; kneeWallHeightMm: number; slopeRunMm: number };
  panelThickness: UnitLength; // default 18
  topPanelThicknessMm?: UnitLength; // Bağımsız üst tabla kalınlığı (TV bench, konsol vb. için)
  backPanelThickness: UnitLength; // default 8
  backPanelType: BackPanelType;
  backOffsetMm?: UnitLength; // Rear plumbing/hanger offset for grooved back (default 18mm)
  preMillingMm?: UnitLength;
  /** Explicitly opt in to 3660x1830mm Jumbo boards when net panel length exceeds 2770mm */
  allowJumboSheet3660?: boolean; // Factory edgebander pre-milling depth (default 0mm)
  carcassJoineryTopology?: CarcassJoineryTopology; // Tip A, B, C, D
  connectorSystem?: "minifix_dowel" | "lamello_cabineo" | "confirmat";
  kitchenTopStretcherMode?: KitchenTopStretcherMode; // Horizontal, vertical_sink, aluminum_reinforced
  appliedEndPanelLeft?: AppliedEndPanelMode; // Decorative exposed left side cladding
  appliedEndPanelRight?: AppliedEndPanelMode; // Decorative exposed right side cladding
  /** Görünen sol yan dikmenin ek panel eklenmeden doğrudan kapak malzemesinden üretilmesi */
  exposedLeftSideUseDoorMaterial?: boolean;
  /** Görünen sağ yan dikmenin ek panel eklenmeden doğrudan kapak malzemesinden üretilmesi */
  exposedRightSideUseDoorMaterial?: boolean;
  /** Yamuk duvar için sol yan/kör parçaya eklenecek montaj tıraş payı (mm) */
  scribeAllowanceLeftMm?: UnitLength;
  /** Yamuk duvar için sağ yan/kör parçaya eklenecek montaj tıraş payı (mm) */
  scribeAllowanceRightMm?: UnitLength;
  baseboardNotch?: BaseboardNotchConfig; // Automatic rear bottom skirting notch (e.g. 15x80mm)
  slopedCeiling?: SlopedCeilingConfig;
  ceilingConfig?: SpaceCeilingConfig; // Mansard / under-stairs sloped ceiling cut
  crownMolding?: CrownMoldingConfig; // Üst taç profili (Modern düz, basamaklı, klasik, LED kanallı)
  hasPlinthDrawer?: boolean; // Toe-kick plinth drawer option
  hasWaterfallLeft?: boolean; // 45° mitered waterfall countertop left
  hasWaterfallRight?: boolean; // 45° mitered waterfall countertop right
  countertopJointMode?: "butt_90" | "miter_45" | "masons_miter";
  hasCountertopUpstand?: boolean; // 30mm rear water upstand strip
  hasUnderSinkAluminumTray?: boolean; // Waterproof aluminum drip tray inside sink base
  islandBackCladding?: boolean; // Decorative rear cladding for kitchen island
  islandOverhangRearMm?: UnitLength; // Seating bar overhang (250-350mm; >300mm steel bracket rule)
  internalDrawerHingeSolution?: "auto_155_hinge" | "spacer_block_25mm" | "blind_panel_filler";
  /** Total blind zone width (mm) including inner divider thickness when internalDrawerHingeSolution === "blind_panel_filler" (default 40mm) */
  internalDrawerBlindWidthMm?: UnitLength;
  /** Recess of the blind front filler behind the internal drawer front face (0mm = flush with drawer front, 18mm = behind drawer front, max 80mm) */
  internalDrawerBlindSetbackFromFrontMm?: UnitLength;
  /** Force symmetric left + right blind zones even for single-leaf hinged doors */
  internalDrawerBlindSymmetric?: boolean;
  wallSuspensionType?: "visible_bracket" | "concealed_camar_807";
  /** EN 14749 anti-tip wall anchor confirmation for tall/slender floor-standing units */
  wallAnchored?: boolean;
  /** Structural floor anchor confirmation for freestanding island/room-divider tall units */
  floorAnchored?: boolean;
  /** Depth-based 3-connector rule toggle for deep panels (>500mm) */
  useDepthBasedConnectors?: boolean;
  plinthHeight: UnitLength; // default 80 or 100
  plinthConstruction?: PlinthConstructionType;
  plinthSetbackMm?: UnitLength; // Front toe-kick recess from carcass front edge (default 35mm wardrobe, 55mm kitchen)
  doorPerimeterGap: UnitLength; // default 2
  centerRevealGapMm?: UnitLength; // default 3
  edgeBandThickness: UnitLength; // default 1
  bodyMaterialId: string;
  doorMaterialId: string;
  countertopMaterialId?: string;
  plinthMaterialId?: string;
  hasAdjustableLegs?: boolean;
  crossSectionProfile?: DoorCrossSectionProfile;
  drawerFrontProfile?: DoorCrossSectionProfile;
  customCadProfileName?: string;
  customCadPolygon?: { x: number; y: number }[];
  surfaceMillingZones?: import("./door-cnc-router-engine").DoorSurfaceMillingZone[];
  activeRouterBitId?: import("./door-cnc-router-engine").CncRouterBitProfileId;
  hullShape?: "rectangular" | "capsule_stadium" | "capsule_table" | "rounded_corners";
  cornerRadiusMm?: UnitLength;
  tambourSlatPitchMm?: UnitLength;
  tambourDirection?: "horizontal" | "vertical";
  hasCountertopTray?: boolean;
  jointType: JointType;
  doorThickness?: UnitLength; // default 18
  overlayDistance?: UnitLength;
  system32FrontSetback?: UnitLength; // default 37
  multiHoleMode?: MultiHoleBoringMode;
  multiHoleRowCount?: 2 | 3;
  multiHoleFrontSetbackMm?: UnitLength;
  multiHoleEdgeMarginMm?: UnitLength;
  multiHoleDividerThroughBore?: boolean;
  showMultiHolesIn3D?: boolean;
  grainContinuityMode?: GrainContinuityMode;
  constructionProfileId?: string;
  hingeDrillingTemplateId?: string;
  drawerDrillingSetId?: string;
  cncProductionNote?: string;
  ledLightingEnabled?: boolean;
  ledColorTempK?: 2700 | 3000 | 4000;
  ledSensorType?: "ir_door" | "pir_motion" | "manual_switch";
  ledPlacementMode?: "shelf_underside" | "vertical_sides" | "hanging_rod" | "full_showcase" | "top_and_shelves";
  ledDimmerPct?: number;
  ledFrontSetbackMm?: number; // Default 75mm from front carcass edge (System-32 safe axis)
  ledShelfSetbackMm?: number; // Independent shelf LED setback when ledAlignShelfAndSide === false
  ledAlignShelfAndSide?: boolean; // Default true: locks shelf & vertical LEDs on one continuous plane
  ledChannelWidthMm?: number; // Default 12mm CNC groove width (6..32mm)
  ledChannelDepthMm?: number; // Default 8mm CNC groove depth (4..15mm)
  /** Optional front material alias for legacy icon/preset comparators */
  frontMaterialId?: string;
  /** Optional carcass-level default sliding mounting system */
  slidingMountingType?: SlidingMountingType;
  /** Optional carcass-level default drawer box system */
  drawerBoxSystem?: DrawerBoxSystemType;
  /** Optional top construction mode alias */
  topConstruction?: string;
}

export interface ModuleInstance {
  id: string;
  name: string;
  category: ModuleCategory;
  moduleFamilyId?: ModuleFamilyId;
  moduleSubType?: string;
  templateId?: string;
  position: Position3D;
  rotation?: Rotation3D;
  dimensions: Dimensions3D;
  bays: BayConfig[];
  rootCell?: PartitionCellNode;
  carcass: CarcassConfig;
  isOpenFront?: boolean;
  isCorner?: boolean;
  roofSlope?: { side: "none" | "left" | "right" | "rear"; kneeWallHeightMm: number; slopeRunMm: number };
  secondaryRoofSlope?: { side: "none" | "left" | "right" | "rear"; kneeWallHeightMm: number; slopeRunMm: number };
  cornerAngleDeg?: number; // 90 for standard L-corner
  isFixedWidth?: boolean;
  isFreestandingDishwasher?: boolean;
  includeInProduction?: boolean;
  includeInPricing?: boolean;
  complementaryRole?:
    | "plinth_strip"
    | "leveling_feet"
    | "skirting"
    | "wall_filler"
    | "end_panel"
    | "top_infill"
    | "fascia_panel"
    | "back_cladding"
    | "countertop"
    | "waterfall_edge"
    | "backsplash"
    | "crown_molding"
    | "led_channel"
    | "wall_bracket"
    | "service_spacer"
    | "attached_table";
  islandCountertopConfig?: {
    barOverhangMm?: number;
    waterfallLeft?: boolean;
    waterfallRight?: boolean;
    countertopMaterialId?: string;
  };
  attachedTableConfig?: {
    anchorModuleId?: string;
    angleDeg?: number;
    legStyle?: "waterfall_slab" | "metal_u_frame" | "pedestal_column";
    topThicknessMm?: number;
  };
  requiresFactoryValidation?: boolean;
  componentMaterialOverrides?: Record<string, string>;
  componentGrainOverrides?: Record<string, "lengthwise" | "crosswise" | "custom">;
  surfaceFinishOverride?: "matte" | "satin" | "gloss";
  edgeBandMaterialId?: string;
  utilityCutouts?: PanelCutoutConfig[];
}

export interface ArchitecturalElement {
  id: string;
  type:
    | "door"
    | "window"
    | "column"
    | "beam"
    | "plumbing"
    | "electrical"
    | "gas_valve"
    | "flue_duct"
    | "radiator"
    | "baseboard"
    | "ventilation"
    | "niche"
    | "protrusion"
    | "partition";
  name: string;
  position: Position3D;
  dimensions: Dimensions3D;
  rotationY?: number; // 0, 90, 180, 270 degrees
  doorSwing?: "left" | "right";
  doorOpenSide?: "inward" | "outward";
  sillProtrusionMm?: UnitLength;
  metadata?: Record<string, string | number>;
}

export interface WallDefinition {
  id: string;
  name: string;
  length: UnitLength;
  height: UnitLength;
  thickness: UnitLength;
  position: Position3D;
  rotationY: number; // degrees (supports arbitrary wall angles like 88.5°)
  wallType?: "standard" | "concrete" | "drywall" | "niche_wall";
  elements: ArchitecturalElement[];
}

export interface FloorPlanPolyline {
  points: { x: UnitLength; z: UnitLength }[];
  layer?: string;
}

export interface FloorPlanUnderlay {
  fileName: string;
  fileType: "dxf" | "dwg" | "pdf" | "svg" | "image";
  scaleMmPerUnit: number;
  widthMm: UnitLength;
  depthMm: UnitLength;
  offsetXMm: UnitLength;
  offsetZMm: UnitLength;
  opacity: number;
  dataUrl?: string;
  polylines?: FloorPlanPolyline[];
}

export interface SpaceDefinition {
  id: string;
  name: string;
  type:
    | "room"
    | "wardrobe_zone"
    | "kitchen_straight"
    | "kitchen_l"
    | "kitchen_u"
    | "kitchen_parallel"
    | "kitchen_island"
    | "kitchen_peninsula";
  walls: WallDefinition[];
  ceilingHeight: UnitLength;
  /** Structural wall substrate material for EN 14749 wall-hanger anchor verification */
  wallSubstrateType?: "reinforced_concrete" | "solid_brick" | "hollow_brick" | "aerated_concrete" | "drywall_reinforced" | "drywall_unreinforced";
  slopedCeiling?: SlopedCeilingConfig;
  ceilingConfig?: SpaceCeilingConfig;
  skirtingConfig?: {
    enabled: boolean;
    heightMm: number;
    thicknessMm: number;
    colorHex?: string;
  };
  elements: ArchitecturalElement[];
  floorPlanUnderlay?: FloorPlanUnderlay;
}

export const SUPPORTED_PROJECT_SCHEMA_VERSION = 4;

export interface ProjectVerificationSnapshot {
  overallStatus: CompatibilityStatus;
  canApproveProduction: boolean;
  unverifiedCount: number;
  evaluatedAt: string;
}

export interface ContinuousCountertopSegment {
  id: string;
  moduleIds: string[];
  x: UnitLength;
  y: UnitLength;
  z: UnitLength;
  width: UnitLength;
  thickness: UnitLength;
  depth: UnitLength;
  rotationY: number;
  materialId: string;
  frontOverhangMm: UnitLength;
  leftOverhangMm: UnitLength;
  rightOverhangMm: UnitLength;
  rearOverhangMm: UnitLength;
  waterfallLeft: boolean;
  waterfallRight: boolean;
  slabMaxLengthMm: UnitLength;
  seamPositionsXMm: UnitLength[];
  hasSeamCutoutConflict: boolean;
  requiresSupportBrackets: boolean;
  cutouts: {
    id: string;
    kind: "sink" | "cooktop";
    localCenterXMm: UnitLength;
    localCenterZMm: UnitLength;
    widthMm: UnitLength;
    depthMm: UnitLength;
  }[];
}

export interface ContinuousPlinthSegment {
  id: string;
  moduleIds: string[];
  x: UnitLength;
  y: UnitLength;
  z: UnitLength;
  lengthMm: UnitLength;
  heightMm: UnitLength;
  thicknessMm: UnitLength;
  setbackMm: UnitLength;
  rotationY: number;
  hasLeftReturn: boolean;
  hasRightReturn: boolean;
  returnDepthMm: UnitLength;
  materialId: string;
}

export interface ContinuousBacksplashSegment {
  id: string;
  x: UnitLength;
  y: UnitLength;
  z: UnitLength;
  widthMm: UnitLength;
  heightMm: UnitLength;
  thicknessMm: UnitLength;
  areaM2: number;
  materialId: string;
}

export interface ContinuousLayersSummary {
  countertops: ContinuousCountertopSegment[];
  plinths: ContinuousPlinthSegment[];
  backsplashes: ContinuousBacksplashSegment[];
}

export interface DesignProject {
  id: string;
  tenantId?: string;
  version: number;
  schemaVersion?: number;
  catalogVersion?: string;
  revisionId?: string;
  libraryVersionId?: string;
  constructionProfileId?: string;
  ergonomicProfileId?: "TR_RESIDENTIAL" | "EU_EN_STANDARD" | "ACCESSIBLE_EN17210";
  displayUnit?: "mm" | "cm";
  facadeGrainContinuity?: boolean;
  title: string;
  customerName?: string;
  branchId: string;
  status:
    | "draft"
    | "technically_validated"
    | "quoted"
    | "production_approved"
    | "exported_to_erp";
  space: SpaceDefinition;
  modules: ModuleInstance[];
  sceneObjects?: SceneObjectInstance[];
  customModuleTemplates?: CustomModuleTemplateRecord[];
  customMaterials?: MaterialDefinition[];
  /** Proje genelinde tek tıkla geçiş için 5 kapak + 5 gövde malzemesi hızlı paleti */
  materialPaletteSlots?: {
    doorMaterialIds: string[];
    bodyMaterialIds: string[];
  };
  continuousLayers?: ContinuousLayersSummary;
  verificationSnapshot?: ProjectVerificationSnapshot;
  createdAt: string;
  updatedAt: string;
}

export type CompatibilityStatus =
  | "COMPATIBLE"
  | "COMPATIBLE_WITH_CONDITIONS"
  | "INCOMPATIBLE"
  | "UNVERIFIED";

export interface ValidationIssue {
  severity: "error" | "warning" | "info";
  code: string;
  message: string;
  targetId?: string;
  blockingProduction?: boolean;
  compatibilityStatus?: CompatibilityStatus;
  categoryIndex?: number;
  suggestions?: string[];
  sourceId?: string;
}
