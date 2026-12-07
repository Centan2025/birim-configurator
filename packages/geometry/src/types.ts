import { UnitLength, Position3D, Dimensions3D } from "@birim/core";

export type ComponentRole =
  | "carcass_side_left"
  | "carcass_side_right"
  | "carcass_bottom"
  | "carcass_top"
  | "carcass_divider"
  | "carcass_sub_divider"
  | "carcass_back"
  | "end_panel"
  | "plinth"
  | "shelf"
  | "hanging_rail"
  | "special_fitting"
  | "drawer_front"
  | "drawer_box"
  | "drawer_bottom"
  | "drawer_side_left"
  | "drawer_side_right"
  | "drawer_back"
  | "door_handle"
  | "door_hinge"
  | "gola_profile"
  | "drawer_handle"
  | "drawer_slide"
  | "door_left"
  | "door_right"
  | "door_stile_left"
  | "door_stile_right"
  | "door_rail_top"
  | "door_rail_bottom"
  | "door_center_panel"
  | "door_sliding"
  | "door_lift"
  | "sub_divider"
  | "carcass_side"
  | "wall_filler"
  | "led_strip"
  | "kerf_curve"
  | "countertop";

export type PanelThicknessAxis = "x" | "y" | "z";

export interface ComponentGeometry {
  id: string;
  role: ComponentRole;
  label: string;
  bayIndex?: number;
  dimensions: Dimensions3D; // width (dx), height (dy), depth (dz) in mm
  position: Position3D; // local position relative to module origin (bottom-left-rear = 0,0,0) in mm
  rotation?: [number, number, number]; // Euler XYZ in radians
  pivot?: Position3D; // module-space pivot in mm; position remains the closed local box origin
  primitive?: "box" | "sphere" | "cylinder";
  parentComponentId?: string;
  handleCategory?: import("@birim/core").HandleCategory;
  handleProfileId?: string;
  bevelPullEdge?: "top" | "bottom";
  slidingMountingType?: import("@birim/core").SlidingMountingType;
  isInternalDrawer?: boolean;
  supportStemHeightMm?: number;
  /** Exact drawer open travel (mm) for 3-stage telescopic runner kinematics (outer 0%, middle 50%, inner 100%) */
  drawerPullExtensionMm?: number;
  /** Exact signed X distance (mm) from door pivot X to the inner surface of the carcass side panel / divider */
  hingeInnerWallOffsetX?: number;
  /** Exact signed Z distance (mm) from door pivot Z to the front edge of the carcass side panel / divider */
  hingeCarcassFrontOffsetZ?: number;
  crossSectionProfile?: import("@birim/core").DoorCrossSectionProfile;
  jPullEdge?: "top" | "bottom" | "left" | "right";
  customCadPolygon?: { x: number; y: number }[];
  surfaceMillingZones?: import("@birim/core").DoorSurfaceMillingZone[];
  /** Optional explicit grain orientation for 3D UV projection */
  grainDirection?: "lengthwise" | "crosswise" | "none";
  /** Analytical rectangular 3D aperture cut through a countertop (sink / cooktop hole) */
  cutoutHole?: {
    centerXMm?: UnitLength;
    centerZMm?: UnitLength;
    widthMm?: UnitLength;
    depthMm?: UnitLength;
    offsetX?: UnitLength;
    offsetZ?: UnitLength;
    width?: UnitLength;
    depth?: UnitLength;
    cornerRadiusMm?: UnitLength;
  };
  /** U-shaped siphon cutout on under-sink drawer bottom & back */
  siphonCutout?: {
    widthMm: UnitLength;
    depthMm: UnitLength;
  };
  materialId: string;
  isFrontFacing?: boolean;
  /** True only if this component represents a cuttable sheet/panel piece in BOM (false for UI hardware/handles/profiles) */
  isManufacturablePanel?: boolean;
  /** Tek parça CNC L-kesim (alt/üst tabla, L-raf) için gerçek tek parça plaka ölçüsü ve iç boşaltma çentiği */
  cncBlankOverride?: {
    lengthMm: number;
    widthMm: number;
    notchWidthMm: number;
    notchDepthMm: number;
  };
  /** Explicit axis along which panel thickness lies ("x" for vertical sides/dividers, "y" for horizontal shelves/top/bottom, "z" for fronts/backs) */
  thicknessAxis?: PanelThicknessAxis;
  /** True 2D CNC outer polygon vertices [xMm, yMm][] for non-rectangular panels (sloped ceiling, capsule stadium) */
  polygonContourMm?: [number, number][];
  /** Parametric CNC kerf-bending engineering data for curved shells */
  kerfBendingMeta?: {
    outerRadiusMm: number;
    bendAngleDeg: number;
    unfoldedArcLengthMm: number;
    kerfCount: number;
    kerfSpacingMm: number;
    residualWebMm: number;
  };
  /** Parametric CNC guide groove routed on inner face of capsule/rounded top & bottom slabs for sliding tambour slats */
  tambourTrackGrooveSpec?: {
    insetFromOuterMm: number;
    widthMm: number;
    depthMm: number;
    cornerRadiusMm: number;
  };
}

export interface ModuleGeometryBreakdown {
  moduleId: string;
  overall: Dimensions3D;
  components: ComponentGeometry[];
  bayWidths: UnitLength[];
  netInnerHeight: UnitLength;
  netInnerDepth: UnitLength;
}

export type ComponentBox3D = ComponentGeometry;
