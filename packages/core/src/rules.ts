import { BoundedLruCache, computeModuleStructuralSignature, computeModuleIntrinsicSignature, computeProjectStructuralSignature } from "./lru-cache";
import { calculateFourSpaceDimensions } from "./v4-profiles";
import {
  BayConfig,
  ModuleInstance,
  ValidationIssue,
  UnitLength,
  DesignProject,
  ShelfConfig,
} from "./types";
import {
  computeContinuousKitchenLayers,
  computeSlidingSafeBayCustomWidths,
  evaluateSlidingDoorDeadZones,
} from "./parametric-spec-engine";
import { evaluateKitchenWorkTriangleAndErgonomics } from "./scene-objects-engine";
import { evaluateCustomStandardRules } from "./standards-registry";

/**
 * Eliminates IEEE-754 floating-point drift (e.g. 0.1 + 0.2 = 0.30000000000000004)
 * while preserving sub-millimeter precision (default 0.01 mm).
 */
export function roundMm(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return 0;
  const factor = Math.pow(10, decimals);
  const sign = value < 0 ? -1 : 1;
  const rounded = Math.round(Math.abs(value) * factor + 1e-9) / factor;
  return rounded === 0 ? 0 : sign * rounded;
}

/**
 * Rounds to integer millimeters safely, clamping NaN/Infinity to fallback.
 */
export function roundIntMm(value: number, fallback = 0): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.round(value);
}

/**
 * Canonical check whether a module uses floor-standing side uprights (y = 0..height)
 * with plinth recessed between the side panels (wardrobe construction) vs. carcass sitting
 * on top of adjustable legs/plinth (kitchen base/tall construction).
 */
export function isWardrobeModule(module: ModuleInstance): boolean {
  return (
    !module.category ||
    module.category.startsWith("wardrobe") ||
    module.category === "special_corner" ||
    module.moduleFamilyId === "fam_wardrobe" ||
    module.moduleFamilyId === "fam_special_corner" ||
    Boolean(module.templateId?.startsWith("tpl_wd_")) ||
    Boolean(module.templateId?.startsWith("tpl_wardrobe")) ||
    Boolean(module.templateId?.startsWith("tpl_sc_")) ||
    (Boolean(module.isCorner) && module.dimensions.height >= 1400)
  );
}

/**
 * Computes the maximum structurally valid bay count for a given outer width and panel thickness
 * so individual bays never collapse below minClearBayWidthMm (default 140mm).
 */
export function getMaxSafeBayCount(
  outerWidthMm: UnitLength,
  panelThicknessMm = 18,
  minClearBayWidthMm = 140
): number {
  const safeW = Math.max(150, outerWidthMm);
  const safeT = Math.max(12, panelThicknessMm);
  const maxBays = Math.floor((safeW - safeT) / (minClearBayWidthMm + safeT));
  return Math.max(1, Math.min(8, maxBays));
}

export interface SystemRulesConfig {
  minCarcassWidth: UnitLength;
  maxCarcassWidth: UnitLength;
  minCarcassHeight: UnitLength;
  maxCarcassHeight: UnitLength;
  minCarcassDepth: UnitLength;
  maxCarcassDepth: UnitLength;
  maxShelfSpanWithoutSupport: UnitLength; // 900mm for 18mm movable shelves (ISO 7170 / MD Spec #16)
  minDrawerHeight: UnitLength;
  maxDrawerHeight: UnitLength;
  minHangingSpaceHeight: UnitLength;
  standardPanelThicknesses: UnitLength[];
  hingeZonesY: UnitLength[]; // Typical hinge heights: ~100mm from bottom and top
}

export const DEFAULT_RULES: SystemRulesConfig = {
  minCarcassWidth: 200,
  maxCarcassWidth: 3600,
  minCarcassHeight: 300,
  maxCarcassHeight: 2800,
  minCarcassDepth: 200,
  maxCarcassDepth: 950,
  maxShelfSpanWithoutSupport: 980,
  minDrawerHeight: 80,
  maxDrawerHeight: 450,
  minHangingSpaceHeight: 850,
  standardPanelThicknesses: [16, 18, 19, 22, 25],
  hingeZonesY: [100, 850, 1500, 2050],
};

/** Module position is the minimum room-plan corner, rotation is in degrees. */

/**
 * Exact 2D Separating Axis Theorem (OBB) overlap check in room (X, Z) coordinates
 * so 30° / 45° / custom-angled tables, islands, and cabinets NEVER trigger false
 * AABB corner collision errors in the 2D Floor Plan or production validator!
 */
/**
 * Exact 2D Separating Axis Theorem (SAT) overlap check between an arbitrarily rotated
 * `ModuleInstance` (`0° / 30° / 45° / 90° / 270°`) and an axis-aligned room obstacle box `[minX..maxX] × [minZ..maxZ]`.
 * Eliminates false-positive AABB diagonal corner collisions on angled cabinets/tables while catching real hits!
 */
export function doesModuleOverlapRectOBB2D(
  m: ModuleInstance,
  rMinX: number,
  rMaxX: number,
  rMinZ: number,
  rMaxZ: number,
  epsMm = 1.0
): boolean {
  if (rMaxX - rMinX <= epsMm * 2 || rMaxZ - rMinZ <= epsMm * 2) return false;
  const pl = calculateModulePlacement(m);
  const c = Math.cos(pl.rotationYRad);
  const s = Math.sin(pl.rotationYRad);
  const w = Math.max(4, m.dimensions.width - epsMm * 2);
  const d = Math.max(4, m.dimensions.depth - epsMm * 2);
  const modVerts = [
    [epsMm, epsMm],
    [epsMm + w, epsMm],
    [epsMm + w, epsMm + d],
    [epsMm, epsMm + d],
  ].map(([lx, lz]) => ({
    x: pl.origin.x + lx * c + lz * s,
    z: pl.origin.z - lx * s + lz * c,
  }));

  const rectVerts = [
    { x: rMinX + epsMm, z: rMinZ + epsMm },
    { x: rMaxX - epsMm, z: rMinZ + epsMm },
    { x: rMaxX - epsMm, z: rMaxZ - epsMm },
    { x: rMinX + epsMm, z: rMaxZ - epsMm },
  ];

  const axes: [number, number][] = [
    [1, 0],
    [0, 1],
    [c, -s],
    [s, c],
  ];

  for (const [ax, az] of axes) {
    let min1 = Infinity,
      max1 = -Infinity;
    for (const v of modVerts) {
      const p = v.x * ax + v.z * az;
      if (p < min1) min1 = p;
      if (p > max1) max1 = p;
    }
    let min2 = Infinity,
      max2 = -Infinity;
    for (const v of rectVerts) {
      const p = v.x * ax + v.z * az;
      if (p < min2) min2 = p;
      if (p > max2) max2 = p;
    }
    if (max1 <= min2 || max2 <= min1) {
      return false;
    }
  }
  return true;
}

export function doModulesOverlapOBB2D(
  m1: ModuleInstance,
  m2: ModuleInstance,
  epsMm = 0.05
): boolean {
  const getCorners = (m: ModuleInstance) => {
    const pl = calculateModulePlacement(m);
    const c = Math.cos(pl.rotationYRad);
    const s = Math.sin(pl.rotationYRad);
    const w = Math.max(4, m.dimensions.width - epsMm * 2);
    const d = Math.max(4, m.dimensions.depth - epsMm * 2);
    const pts: [number, number][] = [
      [epsMm, epsMm],
      [epsMm + w, epsMm],
      [epsMm + w, epsMm + d],
      [epsMm, epsMm + d],
    ];
    return {
      axes: [
        [c, -s] as [number, number],
        [s, c] as [number, number],
      ],
      verts: pts.map(([lx, lz]) => ({
        x: pl.origin.x + lx * c + lz * s,
        z: pl.origin.z - lx * s + lz * c,
      })),
    };
  };

  const obb1 = getCorners(m1);
  const obb2 = getCorners(m2);
  const axes = [...obb1.axes, ...obb2.axes];

  for (const [ax, az] of axes) {
    let min1 = Infinity,
      max1 = -Infinity;
    for (const v of obb1.verts) {
      const p = v.x * ax + v.z * az;
      if (p < min1) min1 = p;
      if (p > max1) max1 = p;
    }
    let min2 = Infinity,
      max2 = -Infinity;
    for (const v of obb2.verts) {
      const p = v.x * ax + v.z * az;
      if (p < min2) min2 = p;
      if (p > max2) max2 = p;
    }
    if (max1 <= min2 || max2 <= min1) {
      return false;
    }
  }
  return true;
}

export function calculateModulePlacement(module: ModuleInstance) {
  const rotationYRad = ((module.rotation?.y ?? 0) * Math.PI) / 180;
  const c = Math.cos(rotationYRad),
    s = Math.sin(rotationYRad);
  const corners = [0, module.dimensions.width].flatMap((x) =>
    [0, module.dimensions.depth].map((z) => ({ x: x * c + z * s, z: -x * s + z * c }))
  );
  const minX = Math.min(...corners.map((p) => p.x)),
    minZ = Math.min(...corners.map((p) => p.z));
  return {
    rotationYRad,
    origin: {
      x: roundMm(module.position.x - minX),
      y: roundMm(module.position.y),
      z: roundMm(module.position.z - minZ),
    },
    width: roundMm(Math.max(...corners.map((p) => p.x)) - minX),
    depth: roundMm(Math.max(...corners.map((p) => p.z)) - minZ),
  };
}

/**
 * Computes the 3D AABB of a module's front door/drawer opening sweep zone in room coordinates,
 * including handle protrusion (+32mm) for 90° L/U corner clash checks!
 */
export function getModuleFrontSweepBounds(module: ModuleInstance): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
} | null {
  if (
    module.isOpenFront ||
    module.category === "complementary" ||
    !module.bays.some(
      (b) =>
        (b.door.type !== "open" && b.door.type !== "sliding") || b.drawers.length > 0
    )
  ) {
    return null;
  }
  const place = calculateModulePlacement(module);
  const rotY = (((module.rotation?.y ?? 0) % 360) + 360) % 360;
  const hasProtrudingHandle = module.bays.some(
    (b) =>
      b.door.handleCategory !== "handleless_plain" &&
      b.door.handleCategory !== "gola_profile" &&
      b.door.handleCategory !== "j_pull" &&
      b.door.handleCategory !== "recessed_grip"
  );
  const handleExtra = hasProtrudingHandle ? 30 : 0;
  const sweepDepth =
    Math.min(
      550,
      Math.max(350, Math.round(module.dimensions.width / Math.max(1, module.bays.length)))
    ) + handleExtra;
  const minY = module.position.y;
  const maxY = module.position.y + module.dimensions.height;

  if (rotY === 90) {
    return {
      minX: module.position.x + place.width,
      maxX: module.position.x + place.width + sweepDepth,
      minY,
      maxY,
      minZ: module.position.z,
      maxZ: module.position.z + place.depth,
    };
  }
  if (rotY === 180) {
    return {
      minX: module.position.x,
      maxX: module.position.x + place.width,
      minY,
      maxY,
      minZ: module.position.z - sweepDepth,
      maxZ: module.position.z,
    };
  }
  if (rotY === 270) {
    return {
      minX: module.position.x - sweepDepth,
      maxX: module.position.x,
      minY,
      maxY,
      minZ: module.position.z,
      maxZ: module.position.z + place.depth,
    };
  }
  return {
    minX: module.position.x,
    maxX: module.position.x + place.width,
    minY,
    maxY,
    minZ: module.position.z + place.depth,
    maxZ: module.position.z + place.depth + sweepDepth,
  };
}

/**
 * Canonical bay clear-width solver.
 * Guarantees exact dimensional closure: sum(bayWidths) + (numBays + 1) * panelThickness === outerWidth
 */
export function calculateBayWidths(module: ModuleInstance): UnitLength[] {
  const width = roundMm(module.dimensions.width);
  const panelThickness = roundMm(module.carcass.panelThickness || 18);
  const numBays = Math.max(1, module.bays.length);

  const totalDividerThickness = (numBays - 1) * panelThickness;
  const totalOuterThickness = 2 * panelThickness;
  const availableInnerWidth = roundMm(width - totalOuterThickness - totalDividerThickness);

  if (availableInnerWidth <= 0) {
    return module.bays.map(() => 0);
  }

  const targetWidth = availableInnerWidth;

  const minPerBay = Math.min(60, Math.floor(targetWidth / numBays));
  const fixedIndices: number[] = [];
  const flexIndices: number[] = [];

  module.bays.forEach((b, idx) => {
    if (typeof b.customWidth === "number" && Number.isFinite(b.customWidth) && b.customWidth > 0) {
      fixedIndices.push(idx);
    } else {
      flexIndices.push(idx);
    }
  });

  const rawFixedSum = fixedIndices.reduce(
    (sum, idx) => sum + Math.max(minPerBay, roundIntMm(module.bays[idx].customWidth || 0)),
    0
  );

  const minFlexReserve = flexIndices.length * minPerBay;
  const maxAllowedFixedSum = Math.max(0, targetWidth - minFlexReserve);

  const result = new Array<number>(numBays).fill(0);

  if (fixedIndices.length === numBays || rawFixedSum >= maxAllowedFixedSum) {
    const weights = module.bays.map((b) =>
      typeof b.customWidth === "number" && b.customWidth > 0
        ? b.customWidth
        : (b.widthRatio && b.widthRatio > 0 ? b.widthRatio : 1) *
          Math.max(minPerBay, targetWidth / numBays)
    );
    const weightSum = weights.reduce((a, b) => a + b, 0) || numBays;
    let allocated = 0;
    for (let i = 0; i < numBays; i++) {
      if (i === numBays - 1) {
        result[i] = Math.max(0, roundIntMm(targetWidth - allocated));
      } else {
        const w = Math.max(minPerBay, Math.floor((targetWidth * weights[i]) / weightSum));
        result[i] = w;
        allocated += w;
      }
    }
    return result;
  }

  let fixedAllocated = 0;
  fixedIndices.forEach((idx) => {
    const fw = Math.max(minPerBay, roundIntMm(module.bays[idx].customWidth || 0));
    result[idx] = fw;
    fixedAllocated += fw;
  });

  const remainingForFlex = Math.max(0, targetWidth - fixedAllocated);
  const flexWeights = flexIndices.map((idx) => {
    const r = module.bays[idx].widthRatio;
    return typeof r === "number" && Number.isFinite(r) && r > 0 ? r : 1;
  });
  const totalFlexWeight = flexWeights.reduce((a, b) => a + b, 0) || flexIndices.length;

  let flexAllocated = 0;
  flexIndices.forEach((bayIdx, fPos) => {
    if (fPos === flexIndices.length - 1) {
      result[bayIdx] = Math.max(0, roundIntMm(remainingForFlex - flexAllocated));
    } else {
      const w = Math.max(
        minPerBay,
        Math.floor((remainingForFlex * flexWeights[fPos]) / totalFlexWeight)
      );
      result[bayIdx] = w;
      flexAllocated += w;
    }
  });

  return result;
}

export function calculateNetInnerHeight(module: ModuleInstance): UnitLength {
  const { height } = module.dimensions;
  const { panelThickness, plinthHeight, topPanelThicknessMm } = module.carcass;
  const topT = topPanelThicknessMm || panelThickness;
  return Math.max(0, roundIntMm(height - plinthHeight - panelThickness - topT));
}

/**
 * Computes usable clear internal depth (MD Spec Section 3.2 & Checklist #2):
 * - Grooved (Kanallı): D_internal = D_carcass - d_offset - t_back
 *   (Default d_offset: 12mm wardrobe -> 12+8=20mm; 18mm kitchen/wall -> 18+8=26mm, so 560mm -> 534mm!)
 * - Rebated (Lambalı): D_internal = D_carcass - t_back
 * - Flush (18mm İçten Tam Kalınlık): D_internal = D_carcass - t_back
 * - Nailed (Arkadan Çakma): D_internal = D_carcass (panel sits behind carcass, D_total = D_carcass + t_back)
 * - None (Arkalıksız / Eviye / Cihaz): D_internal = D_carcass
 */
export function calculateNetInnerDepth(module: ModuleInstance): UnitLength {
  const { depth } = module.dimensions;
  const bpType = module.carcass.backPanelType || "grooved";

  if (bpType === "none" || bpType === "nailed") {
    return Math.max(0, roundIntMm(depth));
  }
  if (bpType === "rebated") {
    const tBack = module.carcass.backPanelThickness || 8;
    return Math.max(0, roundIntMm(depth - tBack));
  }
  if (bpType === "flush") {
    const tBack = module.carcass.backPanelThickness || 18;
    return Math.max(0, roundIntMm(depth - tBack));
  }

  // Grooved back panel: D_internal = D_carcass - d_offset - t_back
  const hasConcealedWallHanger =
    module.category === "kitchen_wall" &&
    module.carcass.wallSuspensionType === "concealed_camar_807";
  const defaultOffset = isWardrobeModule(module) ? 12 : 18;
  const rawOffset = module.carcass.backOffsetMm ?? defaultOffset;
  const dOffset = hasConcealedWallHanger ? Math.max(16, rawOffset) : rawOffset;
  const tBack = module.carcass.backPanelThickness ?? 8;
  return Math.max(0, roundIntMm(depth - dOffset - tBack));
}

/**
 * Validates a single module for manufacturing and physical constraints.
 */
const moduleValidationLruCache = new BoundedLruCache<string, ValidationIssue[]>(512);

export function validateModule(
  module: ModuleInstance,
  rules: SystemRulesConfig = DEFAULT_RULES
): ValidationIssue[] {
  if (rules === DEFAULT_RULES) {
    const sig = computeModuleIntrinsicSignature(module);
    const hit = moduleValidationLruCache.get(sig);
    if (hit) return hit;
    const computed = validateModuleUncached(module, rules);
    moduleValidationLruCache.set(sig, computed);
    return computed;
  }
  return validateModuleUncached(module, rules);
}

function validateModuleUncached(
  module: ModuleInstance,
  rules: SystemRulesConfig = DEFAULT_RULES
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const { width, height, depth } = module.dimensions;

  if (module.category === "complementary" || module.complementaryRole || module.carcass.hullShape === "capsule_table") {
    return issues;
  }

  if (width < rules.minCarcassWidth) {
    issues.push({
      severity: "error",
      code: "ERR_WIDTH_TOO_SMALL",
      message: `Genişlik ${width}mm, asgari sınır (${rules.minCarcassWidth}mm) altında.`,
      targetId: module.id,
      blockingProduction: true,
    });
  } else if (width > rules.maxCarcassWidth) {
    issues.push({
      severity: "error",
      code: "ERR_WIDTH_TOO_LARGE",
      message: `Genişlik ${width}mm, azami üretim sınırı (${rules.maxCarcassWidth}mm) üzerinde. Modülü 2 gövdeye bölünüz.`,
      targetId: module.id,
      blockingProduction: true,
    });
  }

  if (height < rules.minCarcassHeight) {
    issues.push({
      severity: "error",
      code: "ERR_HEIGHT_TOO_SMALL",
      message: `Yükseklik ${height}mm, asgari sınır (${rules.minCarcassHeight}mm) altında.`,
      targetId: module.id,
      blockingProduction: true,
    });
  } else if (height > rules.maxCarcassHeight) {
    issues.push({
      severity: "error",
      code: "ERR_HEIGHT_TOO_LARGE",
      message: `Yükseklik ${height}mm, standart plaka boyu (${rules.maxCarcassHeight}mm) üzerinde. Tepe modülü kullanınız.`,
      targetId: module.id,
      blockingProduction: true,
    });
  }

  if (depth < rules.minCarcassDepth) {
    issues.push({
      severity: "error",
      code: "ERR_DEPTH_TOO_SMALL",
      message: `Derinlik ${depth}mm, asgari derinlik (${rules.minCarcassDepth}mm) altında.`,
      targetId: module.id,
      blockingProduction: true,
    });
  }

  // Sliding door overlap dead-zone clash check (Checklist #6)
  issues.push(...evaluateSlidingDoorDeadZones(module));

  // Sloped ceiling side-hinge validation (MD Spec Section 7.4 & Checklist #21)
  const slope = module.carcass.slopedCeiling;
  if (slope && slope.mode !== "none") {
    module.bays.forEach((bay, bIdx) => {
      if (slope.mode === "left_slope" && (bay.door.type === "single_left")) {
        issues.push({
          severity: "error",
          code: "ERR_SLOPED_DOOR_HINGE_SIDE",
          message: `Sol yan eğimli çatı dolabında Bölme ${bIdx + 1} menteşeleri kısa eğimli kenara konulamaz; sağ (uzun dik) kenara alınmalıdır!`,
          targetId: bay.door.id,
          blockingProduction: true,
        });
      } else if (slope.mode === "right_slope" && (bay.door.type === "single_right")) {
        issues.push({
          severity: "error",
          code: "ERR_SLOPED_DOOR_HINGE_SIDE",
          message: `Sağ yan eğimli çatı dolabında Bölme ${bIdx + 1} menteşeleri kısa eğimli kenara konulamaz; sol (uzun dik) kenara alınmalıdır!`,
          targetId: bay.door.id,
          blockingProduction: true,
        });
      }
    });
  }

  const bayWidths = calculateBayWidths(module);
  const netInnerHeight = calculateNetInnerHeight(module);

  bayWidths.forEach((bayWidth, idx) => {
    if (bayWidth < 120) {
      issues.push({
        severity: "error",
        code: "ERR_BAY_TOO_NARROW",
        message: `Bölme ${idx + 1} net iç genişliği (${bayWidth}mm) çok dar (min 120mm). Bölme sayısını azaltın veya dolap genişliğini artırın.`,
        targetId: `bay_${idx}`,
        blockingProduction: true,
      });
    } else {
      const bayObj = module.bays[idx];
      const isHeavyDutyBookOrPantry =
        module.category === "kitchen_tall" || module.name.toLowerCase().includes("kitap");
      const activeWoodenShelves = (bayObj?.shelves || []).filter((sh) => !sh.isHidden && !sh.isGlass);
      const hasThin18mmMovable = activeWoodenShelves.some(
        (sh) => sh.isAdjustable !== false && (sh.thickness || module.carcass.panelThickness || 18) <= 18
      );
      const hasThin18mmFixed = activeWoodenShelves.some(
        (sh) => sh.isAdjustable === false && (sh.thickness || module.carcass.panelThickness || 18) <= 18
      );
      const base18mmLimit = isHeavyDutyBookOrPantry ? 850 : rules.maxShelfSpanWithoutSupport;
      const effMaxSpan = hasThin18mmMovable
        ? base18mmLimit
        : hasThin18mmFixed
        ? base18mmLimit + 20
        : 1200;
      const effShelfSpanMm = module.isCorner ? Math.round(bayWidth * 0.58) : bayWidth;
      if (activeWoodenShelves.length > 0 && effShelfSpanMm > effMaxSpan) {
        issues.push({
          severity: "warning",
          code: "WARN_SHELF_SPAN_DEFLECTION",
          message: `Bölme ${idx + 1} net açıklığı (${bayWidth}mm), 18mm raf sehim sınırını (${effMaxSpan}mm) aşıyor; 25mm raf veya orta ara dikme önerilir.`,
          targetId: `bay_${idx}`,
        });
      }
    }

    const bay = module.bays[idx];
    if (bay) {
      // Structural fixed shelf check for tall bodies > 1800mm (MD Spec Section 4.1)
      const hasStructuralPulloutFrame = (bay.specialFittings || []).some(
        (f) => !f.isHidden && f.type === "pantry_pullout"
      );
      const visibleShelvesInBay = bay.shelves.filter((s) => !s.isHidden);
      const hasFixedStructuralShelf = visibleShelvesInBay.some(
        (s) => s.isAdjustable === false || s.isFixed === true
      );
      if (
        height >= 1800 &&
        module.category !== "complementary" &&
        visibleShelvesInBay.length >= 2 &&
        !hasFixedStructuralShelf &&
        bay.drawers.length === 0 &&
        !hasStructuralPulloutFrame
      ) {
        const isMultiShelfStack = visibleShelvesInBay.length >= 3;
        issues.push({
          severity: isMultiShelfStack ? "warning" : "info",
          code: "INFO_TALL_CARCASS_NEEDS_FIXED_SHELF",
          message: isMultiShelfStack
            ? `Bölme ${idx + 1}: Çok raflı yüksek gövdede (${height}mm) yan dikmelerin bel vermesini ve raf pimi kurtulmasını önlemek için orta kotta en az 1 adet Sabit Taşıyıcı Raf (Minifix/Rafix) bulunmalıdır.`
            : `Bölme ${idx + 1}: 1800mm üzeri gövdede yan dikmelerin bel vermemesi için en az 1 adet sabit taşıyıcı raf önerilir.`,
          targetId: `bay_${idx}`,
        });
      }

      // Pantograph width [500, 1150] & height >= 850mm check (MD Spec Section 4.3)
      const hasPantograph =
        bay.hangingRails.some((r) => r.isLiftMechanism && !r.isHidden) ||
        (bay.specialFittings || []).some((f) => f.type === "wardrobe_lift" && !f.isHidden);
      if (hasPantograph && (bayWidth < 500 || bayWidth > 1150 || netInnerHeight < 850)) {
        issues.push({
          severity: "warning",
          code: "WARN_PANTOGRAPH_BOUNDS",
          message: `Bölme ${idx + 1} asansörlü askı (pantograf) için iç genişlik 500–1150mm ve iç yükseklik ≥850mm olmalıdır (Mevcut: ${bayWidth}×${netInnerHeight}mm).`,
          targetId: `bay_${idx}`,
        });
      }

      // Blind corner LeMans / Magic Corner minimum door opening >= 450mm (MD Spec Section 4.4)
      const hasCornerPullout = (bay.specialFittings || []).some(
        (f) =>
          !f.isHidden &&
          (f.type === "corner_lemans" || f.type === "magic_corner" || f.type === "carousel_half_moon")
      );
      if (hasCornerPullout && bayWidth < 450) {
        issues.push({
          severity: "warning",
          code: "WARN_CORNER_MECHANISM_DOOR_OPENING",
          message: `Bölme ${idx + 1} kör köşe mekanizması (LeMans / Sihirli Köşe) için minimum 450mm kapak açıklığı gerekir.`,
          targetId: `bay_${idx}`,
        });
      }

      bay.drawers.forEach((drawer, dIdx) => {
        if (drawer.height < rules.minDrawerHeight || drawer.height > rules.maxDrawerHeight) {
          issues.push({
            severity: "warning",
            code: "WARN_DRAWER_HEIGHT",
            message: `Çekmece ${dIdx + 1} yüksekliği (${drawer.height}mm) standart sınırlar dışında (${rules.minDrawerHeight}-${rules.maxDrawerHeight}mm).`,
            targetId: drawer.id,
          });
        }
        if (drawer.elevationY + drawer.height > netInnerHeight) {
          issues.push({
            severity: "error",
            code: "ERR_DRAWER_OVERFLOW",
            message: `Çekmece ${dIdx + 1} dolap iç yüksekliğini aşıyor (${drawer.elevationY + drawer.height}mm > ${netInnerHeight}mm).`,
            targetId: drawer.id,
            blockingProduction: true,
          });
        }

        const isHingedBayDoor =
          bay.door.type !== "open" &&
          !bay.door.type.startsWith("sliding") &&
          bay.door.type !== "pocket" &&
          bay.door.doorSystemId !== "pocket_retractable" &&
          !String(bay.door.doorSystemId || "").startsWith("sliding");
        if (drawer.isInternal && isHingedBayDoor) {
          const isZeroProtrusion =
            bay.door.hardwareProductId === "hw_blum_71b7550" ||
            bay.door.hardwareProductId === "hw_hettich_9099540" ||
            module.carcass.internalDrawerHingeSolution === "spacer_block_25mm" ||
            module.carcass.internalDrawerHingeSolution === "blind_panel_filler";
          const dynFourSpace = calculateFourSpaceDimensions(module);
          const dynLeaf = dynFourSpace.doorLeaves[idx];
          const plinthH = module.carcass.plinthHeight || 0;
          const doorBaseRelInnerY = (dynLeaf?.doorY0Mm ?? plinthH) - (plinthH + (module.carcass.panelThickness || 18));
          const actualHingeInnerYs =
            dynLeaf && dynLeaf.hingePositionsY.length > 0
              ? dynLeaf.hingePositionsY.map((hy) => doorBaseRelInnerY + hy)
              : rules.hingeZonesY;
          const runnerAxisY = drawer.elevationY + 22;
          const clashingHingeY = actualHingeInnerYs.find(
            (hy) =>
              Math.abs(runnerAxisY - hy) < 42 ||
              (hy >= drawer.elevationY - 15 && hy <= drawer.elevationY + drawer.height + 15)
          );
          if (clashingHingeY !== undefined && !isZeroProtrusion) {
            issues.push({
              severity: "error",
              code: "ERR_INTERNAL_DRAWER_HINGE_COLLISION",
              message: `Bölme ${idx + 1} iç çekmecesi (Y=${drawer.elevationY}..${drawer.elevationY + drawer.height}mm) menteşe gövdesiyle (Y=${Math.round(
                clashingHingeY
              )}mm) çakışıyor; Kör Dikme + Kapama (40mm) veya 155° sıfır çıkıntılı menteşe seçiniz.`,
              targetId: drawer.id,
              blockingProduction: true,
            });
          } else if (!isZeroProtrusion) {
            issues.push({
              severity: "warning",
              code: "WARN_INTERNAL_DRAWER_HINGE_PROTRUSION",
              message: `Bölme ${idx + 1} iç çekmecesi standart 110° menteşeli kapak arkasında; kapak iç çıkıntısını aşmak için Kör Dikme + Kapama (40mm) veya 155° sıfır çıkıntı menteşe kullanın.`,
              targetId: drawer.id,
            });
          }
        }
      });

      bay.shelves.forEach((shelf, sIdx) => {
        if (shelf.elevationY > netInnerHeight) {
          issues.push({
            severity: "error",
            code: "ERR_SHELF_OVERFLOW",
            message: `Raf ${sIdx + 1} dolap üst sınırını aşıyor (${shelf.elevationY}mm > ${netInnerHeight}mm).`,
            targetId: shelf.id,
            blockingProduction: true,
          });
        }
      });

      const isSlidingBayDoor =
        bay.door.type === "sliding" ||
        bay.door.type === "sliding_bottom" ||
        String(bay.door.doorSystemId || "").startsWith("sliding");

      if (isSlidingBayDoor) {
        bay.drawers.forEach((drawer, dIdx) => {
          if (!drawer.isHidden && !drawer.isInternal) {
            issues.push({
              severity: "error",
              code: "ERR_SLIDING_DOOR_REQUIRES_INTERNAL_DRAWER",
              message: `Bölme ${idx + 1} Çekmece ${dIdx + 1}: Sürgülü kapak arkasında dıştan binmeli çekmece kullanılamaz; ray gerisinde gizli iç çekmece olmalıdır.`,
              targetId: drawer.id,
              blockingProduction: true,
            });
          }
        });
      }

      if (bay.door.type === "sliding" && depth < 580 && module.carcass.hullShape !== "capsule_stadium") {
        issues.push({
          severity: "warning",
          code: "WARN_SLIDING_DOOR_DEPTH",
          message: `Sürgülü kapak mekanizması yaklaşık 80-100mm iç derinlik kaybı yaratır. Minimum 600mm gövde derinliği önerilir (Mevcut: ${depth}mm).`,
          targetId: bay.door.id,
        });
      }
    }
  });

  return issues;
}

/**
 * Validates entire project including multi-module collisions, front opening sweeps,
 * lift-door ceiling sweeps, countertop slab seams, and architectural space boundaries.
 */
const projectValidationLruCache = new BoundedLruCache<string, ValidationIssue[]>(64);

export function validateProject(project: DesignProject): ValidationIssue[] {
  const sig = computeProjectStructuralSignature(project);
  const hit = projectValidationLruCache.get(sig);
  if (hit) return hit;
  const computed = validateProjectUncached(project);
  projectValidationLruCache.set(sig, computed);
  return computed;
}

function validateProjectUncached(project: DesignProject): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  project.modules.forEach((mod) => {
    issues.push(...validateModule(mod));
  });

  // V5 SceneObjects & Kitchen Work Triangle Ergonomics Check
  if (project.sceneObjects && project.sceneObjects.length > 0) {
    const erg = evaluateKitchenWorkTriangleAndErgonomics(project);
    issues.push(...erg.issues);
  }

  const ceiling = project.space.ceilingHeight || 2600;
  const scenePropObstacles = (project.sceneObjects || [])
    .filter((so) => !so.isHidden && so.category === "architectural_prop")
    .map((so) => {
      const vk = String(so.visualKind || "").toLowerCase();
      const nm = String(so.name || "").toLowerCase();
      const mappedType: "column" | "door" | "window" | "radiator" | "protrusion" =
        vk.includes("column") || nm.includes("kolon")
          ? "column"
          : vk.includes("door") || nm.includes("kapı")
          ? "door"
          : vk.includes("window") || nm.includes("pencere")
          ? "window"
          : vk.includes("radiator") || nm.includes("petek") || nm.includes("radyatör")
          ? "radiator"
          : "protrusion";
      const w = Math.max(40, (so.dimensions?.width || 300) * (so.scaleFactor || 1));
      const h = Math.max(40, (so.dimensions?.height || 2600) * (so.scaleFactor || 1));
      const d = Math.max(40, (so.dimensions?.depth || 300) * (so.scaleFactor || 1));
      return {
        id: so.id,
        name: so.name,
        type: mappedType,
        position: {
          x: Math.round(so.position?.x || 0),
          y: Math.round(so.position?.y || 0),
          z: Math.round(so.position?.z || 0),
        },
        dimensions: { width: w, height: h, depth: d },
        rotationY: so.rotation?.y || 0,
      };
    });

  const allObstacles = [
    ...(project.space.elements || []),
    ...(project.space.walls || []).flatMap((w) => w.elements || []),
    ...scenePropObstacles,
  ];

  // Continuous kitchen countertop seam & island overhang checks (MD Spec Section 7.3 & 8.1)
  const contLayers = computeContinuousKitchenLayers(project);
  contLayers.countertops.forEach((ct) => {
    if (ct.hasSeamCutoutConflict) {
      issues.push({
        severity: "error",
        code: "ERR_COUNTERTOP_SEAM_OVER_CUTOUT",
        message: `Tezgâh ek yeri (${ct.slabMaxLengthMm}mm plaka sınırı) eviye veya ocak boşaltması üzerine denk geliyor!`,
        targetId: ct.moduleIds[0],
        blockingProduction: true,
      });
    }
    if (ct.requiresSupportBrackets) {
      issues.push({
        severity: "warning",
        code: "WARN_ISLAND_OVERHANG_BRACKET",
        message: `Ada/bar tezgâh arka taşması (${ct.rearOverhangMm}mm) 300mm desteksiz sınırı aşıyor; gizli çelik konsol veya bar ayağı zorunludur.`,
        targetId: ct.moduleIds[0],
      });
    }
  });

  const isPlumbingCompatibleModule = (mod: ModuleInstance): boolean => {
    const label = `${mod.id} ${mod.name} ${mod.templateId || ""}`.toLowerCase();
    return (
      label.includes("eviye") ||
      label.includes("evye") ||
      label.includes("sink") ||
      label.includes("snk") ||
      label.includes("ıslak") ||
      label.includes("islak") ||
      label.includes("tesisat") ||
      label.includes("bulaşık") ||
      label.includes("bulasik") ||
      label.includes("dishwasher") ||
      label.includes("dsh")
    );
  };

  project.modules.forEach((mod) => {
    if (mod.category === "complementary") return;
    const worktopExtraH = mod.category === "kitchen_base" ? 40 : 0;
    const modTopY = mod.position.y + mod.dimensions.height + worktopExtraH;
    if (modTopY > ceiling) {
      issues.push({
        severity: "error",
        code: "ERR_CEILING_COLLISION",
        message: `Modül "${mod.name}" yüksekliği (${modTopY}mm) tavan yüksekliğini (${ceiling}mm) aşıyor.`,
        targetId: mod.id,
        blockingProduction: true,
      });
    }

    // Kinematic Upward Lift Door Sweep vs Ceiling / Crown Check (Checklist #14)
    mod.bays.forEach((bay) => {
      const ds: string = bay.door?.doorSystemId || bay.door?.type || "";
      if (ds === "lift_up_stay" || ds === "lift_parallel" || ds === "lift_bi_fold" || ds === "lift") {
        const doorH = Math.max(200, mod.dimensions.height - (mod.carcass.plinthHeight || 0));
        const upwardRiseMm =
          ds === "lift_parallel"
            ? Math.round(doorH * 0.55)
            : ds === "lift_bi_fold"
            ? Math.round(doorH * 0.22)
            : Math.round(doorH * 0.38);
        if (mod.position.y + mod.dimensions.height + upwardRiseMm > ceiling) {
          issues.push({
            severity: "warning",
            code: "WARN_LIFT_DOOR_CEILING_SWEEP",
            message: `"${mod.name}" kalkar kapak açıldığında üst noktası (${
              mod.position.y + mod.dimensions.height + upwardRiseMm
            }mm) tavana (${ceiling}mm) çarpıyor; 86° açı sınırlayıcı klips kullanılmalıdır!`,
            targetId: mod.id,
          });
        }
      }
    });

    const place = calculateModulePlacement(mod);
    const mMinX = mod.position.x;
    const mMaxX = mod.position.x + place.width;
    const mMinY = mod.position.y;
    const mMaxY = modTopY;
    const mMinZ = mod.position.z;
    const mMaxZ = mod.position.z + place.depth;
    const modSweep = getModuleFrontSweepBounds(mod);

    allObstacles.forEach((obs) => {
      const obsRot = (((obs.rotationY || 0) % 360) + 360) % 360;
      const isSideObs = obsRot === 90 || obsRot === 270;
      const oMinX = obs.position.x;
      const oMaxX =
        obs.position.x +
        (isSideObs ? Math.max(180, obs.dimensions.depth || 150) : obs.dimensions.width);
      const oMinY = obs.position.y;
      const oMaxY = obs.position.y + obs.dimensions.height;
      const rawMinZ = obs.position.z;
      const rawMaxZ =
        obs.position.z + (isSideObs ? obs.dimensions.width : obs.dimensions.depth || 150);
      const oMinZ = Math.min(rawMinZ, 0);
      const oMaxZ = Math.max(
        rawMaxZ,
        obs.type === "door" && !isSideObs ? obs.dimensions.width * 0.85 : 220
      );

      const yHit = mMinY < oMaxY - 1 && mMaxY > oMinY + 1;
      const obbSolidHit = doesModuleOverlapRectOBB2D(mod, oMinX, oMaxX, rawMinZ, rawMaxZ, 1.0);

      if (
        obs.type === "column" ||
        obs.type === "beam" ||
        obs.type === "partition" ||
        obs.type === "protrusion" ||
        obs.type === "radiator"
      ) {
        if (obbSolidHit && yHit) {
          const isNotchedForObs =
            Boolean(
              (mod.carcass as unknown as { structuralNotches?: { obstacleId: string }[] })
                .structuralNotches?.some((n) => n.obstacleId === obs.id)
            ) ||
            Boolean(
              (mod.utilityCutouts || []).some(
                (co) => co.id === `auto_notch_${mod.id}_${obs.id}`
              )
            );
          if (isNotchedForObs) {
            issues.push({
              severity: "info",
              code: "INFO_STRUCTURAL_NOTCH_APPLIED",
              message: `Otomatik CNC kertmesi uygulandı: "${mod.name}" parçaları "${obs.name}" etrafına uyarlandı.`,
              targetId: mod.id,
              blockingProduction: false,
            });
            // Check if a column leaves < 280mm clear depth in front of any intersecting drawer (min standard runner NL 270mm won't fit)
            const matchedNotch = (
              mod.carcass as unknown as {
                structuralNotches?: Array<{
                  obstacleId: string;
                  obstacleType: string;
                  localMinX: number;
                  localMaxX: number;
                  localMinY: number;
                  localMaxY: number;
                  localMaxZ: number;
                }>;
              }
            ).structuralNotches?.find((n) => n.obstacleId === obs.id && n.obstacleType !== "beam");
            if (matchedNotch) {
              const T_r = mod.carcass.panelThickness || 18;
              const pl_r = mod.carcass.plinthHeight ?? 80;
              const bCnt = Math.max(1, mod.bays.length);
              const defBw = (mod.dimensions.width - (bCnt + 1) * T_r) / bCnt;
              let bxCursor = T_r;
              for (const b of mod.bays) {
                const bw = b.customWidth || defBw;
                const bx1 = bxCursor;
                const bx2 = bxCursor + bw;
                bxCursor = bx2 + T_r;
                const hitDrw = (b.drawers || []).find((d) => {
                  const dy1 = pl_r + T_r + d.elevationY;
                  const dy2 = dy1 + d.height;
                  return (
                    matchedNotch.localMinX < bx2 - 2 &&
                    matchedNotch.localMaxX > bx1 + 2 &&
                    matchedNotch.localMinY < dy2 - 2 &&
                    matchedNotch.localMaxY > dy1 + 2
                  );
                });
                if (hitDrw) {
                  const clearD = Math.max(0, Math.round(mod.dimensions.depth - matchedNotch.localMaxZ - 15 - (hitDrw.isInternal ? 24 : 20)));
                  if (clearD < 280) {
                    issues.push({
                      severity: "warning",
                      code: "WARN_DRAWER_COLUMN_DEPTH_TOO_SHALLOW",
                      message: `Kolon derinliği nedeniyle "${mod.name}" çekmecesinin önünde yalnızca ${clearD} mm net derinlik kaldı (en kısa standart ray NL 270 mm sığmıyor). Bu bölmede çekmece yerine sığ raf kullanılması önerilir.`,
                      targetId: mod.id,
                      blockingProduction: false,
                    });
                    break;
                  }
                }
              }
            }
          } else {
            issues.push({
              severity: "error",
              code: "ERR_COLUMN_COLLISION",
              message: `Taşıyıcı eleman çakışması: "${mod.name}" ile "${obs.name}" çakışıyor (Kolon/kiriş kertmesi uygulanabilir).`,
              targetId: mod.id,
              blockingProduction: true,
            });
          }
        } else if (
          modSweep &&
          yHit &&
          modSweep.minX < oMaxX - 1 &&
          modSweep.maxX > oMinX + 1 &&
          modSweep.minZ < rawMaxZ - 1 &&
          modSweep.maxZ > rawMinZ + 1
        ) {
          issues.push({
            severity: "error",
            code: "ERR_CABINET_DOOR_BLOCKED",
            message: `Kapak açılım engeli: "${mod.name}" kapağı açılırken "${obs.name}" engeline çarpıyor.`,
            targetId: mod.id,
            blockingProduction: true,
          });
        }
      }

      if (obs.type === "window") {
        const winZoneMinX = isSideObs ? Math.min(oMinX, 0) : oMinX;
        const winZoneMaxX = isSideObs ? Math.max(oMaxX, 350) : oMaxX;
        const winZoneMinZ = isSideObs ? rawMinZ : Math.min(rawMinZ, 0);
        const winZoneMaxZ = isSideObs ? rawMaxZ : Math.max(rawMaxZ, 350);
        const horizHit = doesModuleOverlapRectOBB2D(mod, winZoneMinX, winZoneMaxX, winZoneMinZ, winZoneMaxZ, 2.0);
        if (horizHit && yHit) {
          const isBaseBlockingSash = mod.category === "kitchen_base" && mMaxY > oMinY;
          issues.push({
            severity: "error",
            code: "ERR_WINDOW_COLLISION",
            message: isBaseBlockingSash
              ? `Tezgâh pencere kanadını bloke ediyor! "${mod.name}" tezgâh üst kotu (${mMaxY}mm), "${obs.name}" parapet kotunu (${oMinY}mm) aşıyor.`
              : `Pencere kesişimi: "${mod.name}" üst kotu (${mMaxY}mm), "${obs.name}" denizlik kotunu (Y:${oMinY}mm) aşarak pencereyi kapatıyor.`,
            targetId: mod.id,
            blockingProduction: true,
          });
        }
      }

      if (obs.type === "door") {
        const doorSwingMaxX = isSideObs ? oMinX + obs.dimensions.width * 0.85 : oMaxX;
        const doorSwingMaxZ = isSideObs
          ? rawMaxZ
          : Math.max(oMaxZ, obs.dimensions.width * 0.85);
        const hitsDoorSweep =
          yHit &&
          doesModuleOverlapRectOBB2D(
            mod,
            oMinX,
            doorSwingMaxX,
            Math.min(oMinZ, rawMinZ - 50),
            doorSwingMaxZ,
            4.0
          );
        if (hitsDoorSweep) {
          issues.push({
            severity: "error",
            code: "ERR_DOOR_OBSTACLE_COLLISION",
            message: `Kapı açılım engeli: "${mod.name}" modülü, "${obs.name}" oda kapısının 90° açılış süpürme alanını kapatıyor.`,
            targetId: mod.id,
            blockingProduction: true,
          });
        }
      }

      if (obs.type === "plumbing") {
        const pSpanW = isSideObs ? Math.max(60, obs.dimensions.depth || 100) : Math.max(60, obs.dimensions.width || 100);
        const pSpanD = isSideObs ? Math.max(60, obs.dimensions.width || 100) : Math.max(60, obs.dimensions.depth || 100);
        const pCenterX = obs.position.x + pSpanW / 2;
        const pCenterZ = obs.position.z + Math.min(50, pSpanD / 2);
        const cosM = Math.cos(place.rotationYRad);
        const sinM = Math.sin(place.rotationYRad);
        const dxW = pCenterX - place.origin.x;
        const dzW = pCenterZ - place.origin.z;
        const localU = dxW * cosM - dzW * sinM;
        const localV = dxW * sinM + dzW * cosM;
        const isFloorModule = mod.position.y < 500 && mod.category !== "kitchen_wall";
        const coversPlumbingInOBB =
          localU >= 1 &&
          localU <= mod.dimensions.width - 1 &&
          localV >= -150 &&
          localV <= mod.dimensions.depth + 80;
        if (isFloorModule && coversPlumbingInOBB) {
          if (!isPlumbingCompatibleModule(mod)) {
            issues.push({
              severity: "error",
              code: "ERR_PLUMBING_INCOMPATIBLE_MODULE",
              message: `Tesisat uyumsuzluğu: Su/gider tesisatı (X:${Math.round(
                pCenterX
              )}mm, Z:${Math.round(pCenterZ)}mm) önüne "${mod.name}" yerleştirildi. Eviye veya bulaşık makinesi modülü gereklidir.`,
              targetId: mod.id,
              blockingProduction: true,
            });
          }
        }
      }
    });
  });

  allObstacles
    .filter((o) => o.type === "plumbing")
    .forEach((plumb) => {
      const obsRot = (((plumb.rotationY || 0) % 360) + 360) % 360;
      const isSideObs = obsRot === 90 || obsRot === 270;
      const pSpanW = isSideObs ? Math.max(60, plumb.dimensions.depth || 100) : Math.max(60, plumb.dimensions.width || 100);
      const pSpanD = isSideObs ? Math.max(60, plumb.dimensions.width || 100) : Math.max(60, plumb.dimensions.depth || 100);
      const pCenterX = Math.round(plumb.position.x + pSpanW / 2);
      const pCenterZ = Math.round(plumb.position.z + Math.min(50, pSpanD / 2));
      const coveringFloorMods = project.modules.filter((m) => {
        if (m.category === "complementary" || m.category === "kitchen_wall" || m.position.y >= 500) {
          return false;
        }
        const pl = calculateModulePlacement(m);
        const cosM = Math.cos(pl.rotationYRad);
        const sinM = Math.sin(pl.rotationYRad);
        const dxW = pCenterX - pl.origin.x;
        const dzW = pCenterZ - pl.origin.z;
        const localU = dxW * cosM - dzW * sinM;
        const localV = dxW * sinM + dzW * cosM;
        return (
          localU >= 1 &&
          localU <= m.dimensions.width - 1 &&
          localV >= -150 &&
          localV <= m.dimensions.depth + 80
        );
      });
      if (coveringFloorMods.length === 0) {
        issues.push({
          severity: "warning",
          code: "WARN_PLUMBING_UNASSIGNED",
          message: `Açıkta tesisat: (X:${pCenterX}mm, Z:${pCenterZ}mm) noktasındaki tesisat önünde henüz eviye alt modülü bulunmuyor.`,
          targetId: plumb.id,
        });
      }
    });

  const modCount = project.modules.length;
  const cachedPlacements = new Array<ReturnType<typeof calculateModulePlacement> | null>(modCount);
  const cachedSweeps = new Array<ReturnType<typeof getModuleFrontSweepBounds>>(modCount);
  const cachedRots = new Array<number>(modCount);
  for (let i = 0; i < modCount; i++) {
    const m = project.modules[i];
    if (m.category === "complementary") {
      cachedPlacements[i] = null;
      cachedSweeps[i] = null;
      cachedRots[i] = 0;
    } else {
      cachedPlacements[i] = calculateModulePlacement(m);
      cachedSweeps[i] = getModuleFrontSweepBounds(m);
      cachedRots[i] = (((m.rotation?.y ?? 0) % 360) + 360) % 360;
    }
  }

  for (let i = 0; i < modCount; i++) {
    const a = cachedPlacements[i];
    if (!a) continue;
    const m1 = project.modules[i];
    const sweep1 = cachedSweeps[i];
    const rot1 = cachedRots[i];
    for (let j = i + 1; j < modCount; j++) {
      const b = cachedPlacements[j];
      if (!b) continue;
      const m2 = project.modules[j];

      const collisionTolMm = 2.0;
      const xOverlap =
        m1.position.x < m2.position.x + b.width - collisionTolMm &&
        m1.position.x + a.width > m2.position.x + collisionTolMm;
      const yOverlap =
        m1.position.y < m2.position.y + m2.dimensions.height - collisionTolMm &&
        m1.position.y + m1.dimensions.height > m2.position.y + collisionTolMm;
      const zOverlap =
        m1.position.z < m2.position.z + b.depth - collisionTolMm &&
        m1.position.z + a.depth > m2.position.z + collisionTolMm;

      if (xOverlap && yOverlap && zOverlap && doModulesOverlapOBB2D(m1, m2, collisionTolMm)) {
        issues.push({
          severity: "error",
          code: "ERR_MODULE_COLLISION",
          message: `"${m1.name}" ve "${m2.name}" modülleri 3D uzayda çakışıyor.`,
          targetId: `${m1.id}_${m2.id}`,
          blockingProduction: true,
        });
        continue;
      }

      const sweep2 = cachedSweeps[j];
      const rot2 = cachedRots[j];

      const s1HitsM2Body =
        sweep1 &&
        yOverlap &&
        sweep1.minX < m2.position.x + b.width - 0.001 &&
        sweep1.maxX > m2.position.x + 0.001 &&
        sweep1.minZ < m2.position.z + b.depth - 0.001 &&
        sweep1.maxZ > m2.position.z + 0.001;
      const s2HitsM1Body =
        sweep2 &&
        yOverlap &&
        sweep2.minX < m1.position.x + a.width - 0.001 &&
        sweep2.maxX > m1.position.x + 0.001 &&
        sweep2.minZ < m1.position.z + a.depth - 0.001 &&
        sweep2.maxZ > m1.position.z + 0.001;
      const perpendicularSweepsIntersect =
        sweep1 &&
        sweep2 &&
        rot1 !== rot2 &&
        yOverlap &&
        sweep1.minX < sweep2.maxX - 0.001 &&
        sweep1.maxX > sweep2.minX + 0.001 &&
        sweep1.minZ < sweep2.maxZ - 0.001 &&
        sweep1.maxZ > sweep2.minZ + 0.001;

      if (s1HitsM2Body || s2HitsM1Body || perpendicularSweepsIntersect) {
        issues.push({
          severity: "warning",
          code: "WARN_FRONT_OPENING_SWEEP_COLLISION",
          message: `"${m1.name}" ve "${m2.name}" kapak/kulp/çekmece açılım hacimleri çakışıyor; 90° L-köşe dolgu çıtası (min 50mm) önerilir.`,
          targetId: `${m1.id}_${m2.id}`,
        });
      }
    }
  }

  issues.push(...evaluateCustomStandardRules(project));

  return issues;
}

export interface ShelfDeflectionResult {
  spanMm: number;
  depthMm: number;
  thicknessMm: number;
  elasticModulusMpa: number;
  uniformLoadKg: number;
  deflectionMm: number;
  maxAllowedDeflectionMm: number;
  safetyRatio: number;
  passed: boolean;
  recommendation?: string;
}

/**
 * Computes physical shelf deflection (sag) in millimeters using Euler-Bernoulli beam bending
 * with long-term wood composite creep factor and ISO 7170 L/300 limit.
 */
export function calculateShelfDeflection(
  spanMm: number,
  depthMm: number,
  thicknessMm = 18,
  materialCategory: "melamine" | "laminate" | "lacquer" | "wood" | "glass" | "metal" | "stone" | "compact" | "mirror" = "melamine",
  loadKgPerMeter = 35,
  customElasticModulusMpa?: number
): ShelfDeflectionResult {
  const L = Math.max(100, spanMm);
  const b = Math.max(100, depthMm);
  const t = Math.max(8, thicknessMm);

  const elasticModulusMpa =
    typeof customElasticModulusMpa === "number" && customElasticModulusMpa > 100
      ? customElasticModulusMpa
      : materialCategory === "metal"
      ? 69000
      : materialCategory === "glass" || materialCategory === "mirror"
      ? 70000
      : materialCategory === "stone"
      ? 45000
      : materialCategory === "compact"
      ? 9000
      : materialCategory === "wood"
      ? 3400
      : materialCategory === "lacquer"
      ? 3500
      : 3200;

  const creepFactor =
    materialCategory === "melamine" || materialCategory === "lacquer"
      ? 1.25
      : materialCategory === "wood"
      ? 1.15
      : 1.0;

  const depthLoadScale = b >= 500 ? 1 : Math.max(0.5, b / 500);
  const uniformLoadKg = roundMm((loadKgPerMeter * depthLoadScale * L) / 1000, 2);
  const totalForceN = uniformLoadKg * 9.80665;
  const momentOfInertiaMm4 = (b * Math.pow(t, 3)) / 12;

  const rawDeflectionMm =
    creepFactor *
    ((5 * totalForceN * Math.pow(L, 3)) / (384 * elasticModulusMpa * momentOfInertiaMm4));
  const deflectionMm = roundMm(rawDeflectionMm, 2);
  const maxAllowedDeflectionMm = roundMm(L / 300, 2);
  const maxSafeSpanForThickness = t <= 18 ? 980 : 1200;
  const passed = deflectionMm <= maxAllowedDeflectionMm && L <= maxSafeSpanForThickness;
  const safetyRatio = roundMm(maxAllowedDeflectionMm / Math.max(0.01, deflectionMm), 2);

  let recommendation: string | undefined;
  if (!passed) {
    recommendation =
      t < 25
        ? `Raf kalınlığını 25mm'ye yükseltin veya orta ara dikme ekleyerek açıklığı (${L}mm) ikiye bölün.`
        : `Açıklık (${L}mm) 25mm raf için bile yüksek; ortaya dikey ara dikme (bölme) ekleyin.`;
  }

  return {
    spanMm: L,
    depthMm: b,
    thicknessMm: t,
    elasticModulusMpa,
    uniformLoadKg,
    deflectionMm,
    maxAllowedDeflectionMm,
    safetyRatio,
    passed,
    recommendation,
  };
}

export interface AutoFixModuleResult {
  updatedModule: ModuleInstance;
  appliedFixes: string[];
}

/**
 * One-click intelligent engineering auto-fix for store customers, architects, and factory engineers.
 */
export function autoFixModuleIssues(module: ModuleInstance): AutoFixModuleResult {
  const nextMod: ModuleInstance = JSON.parse(JSON.stringify(module));
  const appliedFixes: string[] = [];

  const isAppliance =
    nextMod.templateId?.includes("oven") ||
    nextMod.templateId?.includes("fridge") ||
    nextMod.templateId?.includes("microwave") ||
    nextMod.name.toLowerCase().includes("fırın") ||
    nextMod.name.toLowerCase().includes("ankastre");

  if (isAppliance) {
    if (nextMod.dimensions.width !== 600) {
      nextMod.dimensions.width = 600;
      appliedFixes.push("Ankastre cihaz modül genişliği EN 1116 standardına (600mm) sabitlendi.");
    }
    const minD = nextMod.templateId?.includes("microwave_wall") ? 380 : 580;
    if (nextMod.dimensions.depth < minD) {
      nextMod.dimensions.depth = minD;
      appliedFixes.push(`Ankastre arka havalandırma (min 50mm baca) için derinlik ${minD}mm yapıldı.`);
    }
  }

  if (nextMod.carcass.panelThickness < 16) {
    nextMod.carcass.panelThickness = 18;
    appliedFixes.push("Gövde panel kalınlığı System 32 standardı için 18mm yapıldı.");
  }

  const maxSafeBays = getMaxSafeBayCount(
    nextMod.dimensions.width,
    nextMod.carcass.panelThickness,
    140
  );
  if (nextMod.bays.length > maxSafeBays) {
    nextMod.bays = nextMod.bays.slice(0, maxSafeBays).map((b, idx) => ({ ...b, index: idx }));
    appliedFixes.push(
      `Dar gövde genişliğine uyum için bölme sayısı ${maxSafeBays} adede düşürüldü.`
    );
  }

  const hasSliding = nextMod.bays.some(
    (b) =>
      b.door.type === "sliding" ||
      b.door.type === "sliding_bottom" ||
      b.door.doorSystemId === "sliding_top_hung" ||
      b.door.doorSystemId === "sliding_bottom_rolling" ||
      String(b.door.doorSystemId || "").startsWith("sliding")
  );
  if (hasSliding) {
    if (nextMod.dimensions.depth < 600) {
      nextMod.dimensions.depth = 600;
      appliedFixes.push("Sürgülü kapak ray payı için gövde derinliği 600mm'ye çıkarıldı.");
    }
    if (nextMod.dimensions.width < 1200) {
      nextMod.dimensions.width = 1200;
      appliedFixes.push("Sürgülü kapak için gövde genişliği en az 1200mm yapıldı.");
    }
    let convertedInternalCount = 0;
    nextMod.bays.forEach((b) => {
      const bayIsSliding =
        b.door.type === "sliding" ||
        b.door.type === "sliding_bottom" ||
        String(b.door.doorSystemId || "").startsWith("sliding");
      if (!bayIsSliding) return;
      b.drawers.forEach((d) => {
        if (!d.isHidden && !d.isInternal) {
          d.isInternal = true;
          convertedInternalCount += 1;
        }
      });
    });
    if (convertedInternalCount > 0) {
      appliedFixes.push("Sürgülü kapak arkasındaki çekmeceler gizli iç çekmeceye (isInternal) çevrildi.");
    }
    // Fix sliding door dead-zone clashes using safe asymmetrical bay widths when pull-outs exist
    const deadZoneIssues = evaluateSlidingDoorDeadZones(nextMod);
    if (deadZoneIssues.length > 0) {
      const pulloutIdx = nextMod.bays.findIndex(
        (b) =>
          b.drawers.some((d) => !d.isHidden) ||
          (b.specialFittings || []).some(
            (f) =>
              !f.isHidden &&
              ["trouser_rack", "wire_basket", "jewelry_tray", "shoe_rack"].includes(f.type)
          )
      );
      const safeCustoms = computeSlidingSafeBayCustomWidths(
        nextMod.dimensions.width,
        nextMod.carcass.panelThickness || 18,
        nextMod.bays.length,
        pulloutIdx >= 0 ? pulloutIdx : 1
      );
      nextMod.bays.forEach((b, idx) => {
        b.customWidth = safeCustoms[idx];
      });
      appliedFixes.push("Sürgü kapak ölü bölge çekmece çakışmasını önlemek için bölmeler ray açıklığına uyarlandı.");
    }
  }

  // Fix sloped ceiling hinge orientation (Checklist #21)
  if (nextMod.carcass.slopedCeiling?.mode === "left_slope") {
    nextMod.bays.forEach((b) => {
      if (b.door.type === "single_left") {
        b.door.type = "single_right";
        appliedFixes.push("Sol eğimli tavan kapağı menteşeleri uzun dik (sağ) kenara alındı.");
      }
    });
  } else if (nextMod.carcass.slopedCeiling?.mode === "right_slope") {
    nextMod.bays.forEach((b) => {
      if (b.door.type === "single_right") {
        b.door.type = "single_left";
        appliedFixes.push("Sağ eğimli tavan kapağı menteşeleri uzun dik (sol) kenara alındı.");
      }
    });
  }

  let bayWidths = calculateBayWidths(nextMod);
  const expectedInnerW =
    nextMod.dimensions.width - (nextMod.bays.length + 1) * nextMod.carcass.panelThickness;
  const currentSumW = bayWidths.reduce((a, b) => a + b, 0);
  if (Math.abs(currentSumW - expectedInnerW) > 1 && !nextMod.bays.some((b) => b.door.doorSystemId === "pocket_retractable")) {
    nextMod.bays.forEach((b) => {
      b.customWidth = undefined;
    });
    bayWidths = calculateBayWidths(nextMod);
    appliedFixes.push("Bölme iç genişlikleri dış gövde ölçüsüne göre dengelendi.");
  }

  const hasWideSpan = bayWidths.some((bw) => bw > 900);
  if (hasWideSpan && nextMod.bays.length < 6) {
    const idealBays = Math.min(6, Math.max(2, Math.ceil(nextMod.dimensions.width / 800)));
    while (nextMod.bays.length < idealBays) {
      const templateBay = JSON.parse(
        JSON.stringify(nextMod.bays[nextMod.bays.length - 1])
      ) as ModuleInstance["bays"][number];
      const newIdx = nextMod.bays.length;
      templateBay.index = newIdx;
      templateBay.customWidth = undefined;
      templateBay.door.id = `door_${nextMod.id}_${newIdx}_${Date.now()}`;
      templateBay.shelves = templateBay.shelves.map((s: ShelfConfig, si: number) => ({
        ...s,
        bayIndex: newIdx,
        id: `shelf_${nextMod.id}_${newIdx}_${si}`,
      }));
      templateBay.drawers = [];
      nextMod.bays.push(templateBay);
    }
    nextMod.bays.forEach((b) => {
      b.customWidth = undefined;
    });
    bayWidths = calculateBayWidths(nextMod);
    appliedFixes.push(`Raf sehimini (>900mm) önlemek için modül ${nextMod.bays.length} eşit bölmeye ayrıldı.`);
  }

  const netInnerH = calculateNetInnerHeight(nextMod);
  const netInnerD = calculateNetInnerDepth(nextMod);
  nextMod.bays.forEach((bay, bIdx) => {
    const bw = bayWidths[bIdx] || 600;
    if (
      (bay.door.doorSystemId === "hinged_single" ||
        bay.door.type === "single_left" ||
        bay.door.type === "single_right") &&
      bw > 600
    ) {
      bay.door.doorSystemId = "hinged_double";
      bay.door.type = "double";
      appliedFixes.push(
        `Bölme ${bIdx + 1} geniş kapağı (>600mm) sarkmayı önlemek için çift kapağa dönüştürüldü.`
      );
    }

    // Internal drawer behind hinged door -> auto upgrade to Blum 155° Zero-Protrusion Hinge (Checklist #5)
    if (
      bay.drawers.some((d) => d.isInternal) &&
      bay.door.type !== "open" &&
      bay.door.hardwareProductId !== "hw_blum_71b7550" &&
      bay.door.hardwareProductId !== "hw_hettich_9099540" &&
      nextMod.carcass.internalDrawerHingeSolution !== "spacer_block_25mm" &&
      nextMod.carcass.internalDrawerHingeSolution !== "blind_panel_filler"
    ) {
      bay.door.hardwareProductId = "hw_blum_71b7550";
      appliedFixes.push(
        `Bölme ${bIdx + 1}: İç çekmece çakışmasını önlemek için menteşe 155° Sıfır Çıkıntılı (Blum 71B7550) yapıldı.`
      );
    }

    if (
      bay.door.handleCategory === "gola_profile" &&
      (bay.door.overlayType === "inset" || bay.door.doorSystemId === "hinged_inset")
    ) {
      bay.door.overlayType = "full_overlay";
      if (bay.door.doorSystemId === "hinged_inset") {
        bay.door.doorSystemId = bw > 600 ? "hinged_double" : "hinged_single";
        bay.door.type = bw > 600 ? "double" : "single_left";
      }
      appliedFixes.push(
        `Bölme ${bIdx + 1}: Gola profil için kapak bini tipi Tam Bini (full_overlay) yapıldı.`
      );
    }

    if (
      bay.door.handleCategory === "handleless_plain" &&
      bay.door.openingTechnology !== "push_to_open" &&
      bay.door.openingTechnology !== "push_to_open_soft_close" &&
      bay.door.openingTechnology !== "servo_electric"
    ) {
      bay.door.openingTechnology = "push_to_open_soft_close";
      bay.door.handleType = "push_to_open";
      appliedFixes.push(
        `Bölme ${bIdx + 1}: Kulpsuz düz kapak için Bas-Aç + Frenli (TIP-ON BLUMOTION) mekanizma aktif edildi.`
      );
    }

    if (bay.door.handleCategory === "j_pull") {
      bay.door.doorThicknessMm = Math.max(22, bay.door.doorThicknessMm || 22);
      nextMod.carcass.doorThickness = 22;
      if (
        nextMod.carcass.doorMaterialId !== "mat_lacquer_cream" &&
        nextMod.carcass.doorMaterialId !== "mat_lacquer_cashmere" &&
        nextMod.carcass.doorMaterialId !== "mat_lacquer_sage" &&
        nextMod.carcass.doorMaterialId !== "mat_veneer_oak" &&
        nextMod.carcass.doorMaterialId !== "mat_veneer_walnut"
      ) {
        nextMod.carcass.doorMaterialId = "mat_lacquer_cream";
      }
      appliedFixes.push(
        `Bölme ${bIdx + 1}: J-Pull kulp için 22mm MDF İpek Mat Lake kapak standardı uygulandı.`
      );
    }

    bay.shelves.forEach((s) => {
      s.elevationY = roundIntMm(s.elevationY);
      if (s.elevationY > netInnerH - 40) {
        s.elevationY = Math.max(60, netInnerH - 120);
        appliedFixes.push(`Bölme ${bIdx + 1}: Üst sınırı aşan raf yüksekliği iç hacme çekildi.`);
      }
    });
    bay.drawers.forEach((d) => {
      d.elevationY = roundIntMm(d.elevationY);
      d.height = roundIntMm(d.height);
      if (d.nominalLengthMm && d.nominalLengthMm + 10 > netInnerD) {
        d.nominalLengthMm = Math.max(250, Math.floor((netInnerD - 10) / 50) * 50);
        appliedFixes.push(
          `Bölme ${bIdx + 1}: Çekmece ray boyu kanallı arkalık net iç derinliğine (${d.nominalLengthMm}mm) uyarlandı.`
        );
      }
    });
  });

  return { updatedModule: nextMod, appliedFixes };
}

export interface BayDoorZoneInterval {
  /** Deterministic key: "lower", "mid_0", "mid_1", ..., or "upper" */
  key: string;
  label: string;
  y: number;
  height: number;
  isOpen: boolean;
}

/**
 * Resolves whether a given door zone key ("lower" | "mid_k" | "upper") is open (removed).
 * Harmonizes new `zoneDoorStates` map with legacy `upperZoneDoorState` / `lowerZoneDoorState`.
 */
export function isDoorZoneOpen(
  door: ModuleInstance["bays"][number]["door"] | undefined,
  zoneKey: string
): boolean {
  if (!door) return true;
  if (door.zoneDoorStates && zoneKey in door.zoneDoorStates) {
    return door.zoneDoorStates[zoneKey] === "open";
  }
  if (zoneKey === "upper") return door.upperZoneDoorState === "open";
  if (zoneKey === "lower") return door.lowerZoneDoorState === "open";
  return false;
}

/**
 * Extracts the deterministic door zone key from a 3D door component ID.
 * Examples: "..._lower_left" -> "lower", "..._mid_2_leaf_right" -> "mid_2", "..._left" -> "upper".
 */
export function resolveDoorZoneKeyFromComponentId(componentId: string | null | undefined): string {
  if (!componentId) return "upper";
  if (componentId.includes("_lower_")) return "lower";
  const midMatch = componentId.match(/_mid_(\d+)_/);
  if (midMatch) return `mid_${midMatch[1]}`;
  return "upper";
}

/**
 * Computes all valid (>= 140mm) hinged door intervals around external drawers in a bay,
 * ordered top-to-bottom for UI clarity (Upper -> Mid N..1 -> Lower).
 */
export function computeBayDoorZones(
  module: ModuleInstance,
  bayIdx: number
): BayDoorZoneInterval[] {
  const bay = module.bays[bayIdx];
  if (!bay || !bay.door) return [];
  const extDrawers = (bay.drawers || [])
    .filter((d) => !d.isInternal && !d.isHidden)
    .sort((a, b) => a.elevationY - b.elevationY);
  if (extDrawers.length === 0) return [];

  const T = module.carcass.panelThickness || 18;
  const plinthH = module.carcass.plinthHeight ?? 100;
  const gap = module.carcass.doorPerimeterGap ?? 2;
  const totalH = module.dimensions.height;
  const zones: BayDoorZoneInterval[] = [];

  // 1. Lower zone (below lowest external drawer)
  const lowY0 = plinthH + gap;
  const lowY1 = plinthH + T + extDrawers[0].elevationY - 4;
  const lowH = Math.round(lowY1 - lowY0 - 3);
  if (lowH >= 140) {
    zones.push({
      key: "lower",
      label: "Alt Bölge",
      y: lowY0,
      height: lowH,
      isOpen: isDoorZoneOpen(bay.door, "lower"),
    });
  }

  // 2. Middle zones (between consecutive external drawers)
  for (let i = 0; i < extDrawers.length - 1; i++) {
    const prev = extDrawers[i];
    const next = extDrawers[i + 1];
    const midY0 = plinthH + T + prev.elevationY + prev.height + 3;
    const midY1 = plinthH + T + next.elevationY - 4;
    const midH = Math.round(midY1 - midY0 - 3);
    if (midH >= 140) {
      zones.push({
        key: `mid_${i}`,
        label: extDrawers.length === 2 ? "Orta Bölge" : `Orta Bölge ${i + 1}`,
        y: midY0,
        height: midH,
        isOpen: isDoorZoneOpen(bay.door, `mid_${i}`),
      });
    }
  }

  // 3. Upper zone (above highest external drawer)
  const topDrw = extDrawers[extDrawers.length - 1];
  const upY0 = plinthH + T + topDrw.elevationY + topDrw.height + 3;
  const upY1 = totalH - gap;
  const upH = Math.round(upY1 - upY0);
  if (upH >= 140) {
    zones.push({
      key: "upper",
      label: "Üst Bölge",
      y: upY0,
      height: upH,
      isOpen: isDoorZoneOpen(bay.door, "upper"),
    });
  }

  // Return top-to-bottom so UI matches visual cabinet order
  return zones.reverse();
}

export interface InternalDrawerBlindPlan {
  solution: "auto_155_hinge" | "spacer_block_25mm" | "blind_panel_filler";
  hasInternalDrawers: boolean;
  isHingedDoor: boolean;
  leftDeductionMm: number;
  rightDeductionMm: number;
  hasLeftBlindFiller: boolean;
  hasRightBlindFiller: boolean;
  blindWidthMm: number;
  blindSetbackFromFrontMm: number;
  blockBottomInnerYMm: number;
  blockTopInnerYMm: number;
  blockHeightMm: number;
}

/**
 * Single Source of Truth (0.00 mm) for internal drawer hinge clearance behind hinged doors.
 * Resolves blind-panel + front-filler zone dimensions along the entire internal drawer block,
 * or legacy 25mm spacer deduction, automatically from hinge side (with optional symmetry).
 */
export function resolveInternalDrawerHingeClearance(
  module: ModuleInstance,
  bay: BayConfig | undefined
): InternalDrawerBlindPlan {
  const solution = module.carcass.internalDrawerHingeSolution || "auto_155_hinge";
  const panelT = module.carcass.panelThickness || 18;
  const plinthH = module.carcass.plinthHeight || 0;
  const netInnerH = Math.max(100, module.dimensions.height - plinthH - 2 * panelT);
  const blindWidthMm = Math.round(
    Math.max(panelT + 14, Math.min(100, module.carcass.internalDrawerBlindWidthMm ?? 40))
  );
  const blindSetbackFromFrontMm = Math.round(
    Math.max(0, Math.min(80, module.carcass.internalDrawerBlindSetbackFromFrontMm ?? 0))
  );

  const empty: InternalDrawerBlindPlan = {
    solution,
    hasInternalDrawers: false,
    isHingedDoor: false,
    leftDeductionMm: 0,
    rightDeductionMm: 0,
    hasLeftBlindFiller: false,
    hasRightBlindFiller: false,
    blindWidthMm,
    blindSetbackFromFrontMm,
    blockBottomInnerYMm: 0,
    blockTopInnerYMm: 0,
    blockHeightMm: 0,
  };

  if (!bay) return empty;
  const internalDrawers = (bay.drawers || []).filter((d) => d.isInternal && !d.isHidden);
  if (internalDrawers.length === 0) return empty;

  const door = bay.door;
  const dType = door?.type || "open";
  const dSys = String(door?.doorSystemId || "");
  const isHingedDoor =
    Boolean(door) &&
    !module.isOpenFront &&
    dType !== "open" &&
    dSys !== "open" &&
    !dType.startsWith("sliding") &&
    !dSys.startsWith("sliding") &&
    dType !== "pocket" &&
    dType !== "tambour" &&
    dSys !== "pocket_retractable" &&
    dSys !== "tambour_roller" &&
    !dSys.startsWith("lift");

  if (!isHingedDoor || solution === "auto_155_hinge") {
    return {
      ...empty,
      hasInternalDrawers: true,
      isHingedDoor,
    };
  }

  const isDouble =
    dType === "double" || dType === "inset_double" || dSys === "hinged_double";
  const isRightOnly = dType === "single_right" || dType === "inset_right";
  const isLeftOnly =
    dType === "single_left" ||
    dType === "inset_left" ||
    (!isDouble && !isRightOnly && dSys.startsWith("hinged"));

  const symmetric = Boolean(module.carcass.internalDrawerBlindSymmetric);
  const activeLeft = isDouble || isLeftOnly || (symmetric && isRightOnly);
  const activeRight = isDouble || isRightOnly || (symmetric && isLeftOnly);

  const minDrwY = Math.min(...internalDrawers.map((d) => Math.max(0, d.elevationY || 0)));
  const maxDrwTopY = Math.max(
    ...internalDrawers.map((d) => (d.elevationY || 0) + (d.height || 160))
  );

  // Snap bottom of blind block to bottom carcass panel if lowest drawer starts near bottom,
  // or to the top of a closely underlying shelf.
  const visibleShelves = (bay.shelves || []).filter((s) => !s.isHidden);
  let blockBottomInnerYMm = minDrwY <= 35 ? 0 : minDrwY;
  if (blockBottomInnerYMm > 0) {
    const supportingShelf = visibleShelves
      .map((s) => (s.elevationY || 0) + (s.thickness || panelT))
      .filter((topY) => topY <= minDrwY + 2 && minDrwY - topY <= 35)
      .sort((a, b) => b - a)[0];
    if (supportingShelf !== undefined) {
      blockBottomInnerYMm = supportingShelf;
    }
  }

  // Snap top of blind block to the underside of an immediately overlying shelf (within 45mm),
  // otherwise match the top of the highest internal drawer.
  let blockTopInnerYMm = Math.min(netInnerH, maxDrwTopY);
  const cappingShelf = visibleShelves
    .map((s) => s.elevationY || 0)
    .filter((botY) => botY >= maxDrwTopY - 2 && botY - maxDrwTopY <= 45)
    .sort((a, b) => a - b)[0];
  if (cappingShelf !== undefined) {
    blockTopInnerYMm = Math.min(netInnerH, cappingShelf);
  }
  const blockHeightMm = Math.max(80, Math.round(blockTopInnerYMm - blockBottomInnerYMm));

  if (solution === "blind_panel_filler") {
    return {
      solution,
      hasInternalDrawers: true,
      isHingedDoor: true,
      leftDeductionMm: activeLeft ? blindWidthMm : 0,
      rightDeductionMm: activeRight ? blindWidthMm : 0,
      hasLeftBlindFiller: activeLeft,
      hasRightBlindFiller: activeRight,
      blindWidthMm,
      blindSetbackFromFrontMm,
      blockBottomInnerYMm: Math.round(blockBottomInnerYMm),
      blockTopInnerYMm: Math.round(blockTopInnerYMm),
      blockHeightMm,
    };
  }

  // Legacy spacer_block_25mm
  const spacerW = 25;
  return {
    solution,
    hasInternalDrawers: true,
    isHingedDoor: true,
    leftDeductionMm: activeLeft ? spacerW : 0,
    rightDeductionMm: activeRight ? spacerW : 0,
    hasLeftBlindFiller: false,
    hasRightBlindFiller: false,
    blindWidthMm: spacerW,
    blindSetbackFromFrontMm: 0,
    blockBottomInnerYMm: Math.round(blockBottomInnerYMm),
    blockTopInnerYMm: Math.round(blockTopInnerYMm),
    blockHeightMm,
  };
}
