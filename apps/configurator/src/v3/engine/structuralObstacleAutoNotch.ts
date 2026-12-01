import {
  ArchitecturalElement,
  DesignProject,
  ModuleInstance,
  PanelCutoutConfig,
  calculateModulePlacement,
} from "@birim/core";

export interface StructuralObstacleNotch {
  id: string;
  obstacleId: string;
  obstacleType: "column" | "beam" | "protrusion";
  obstacleName: string;
  localMinX: number;
  localMaxX: number;
  localMinY: number;
  localMaxY: number;
  localMinZ: number;
  localMaxZ: number;
}

const CLEARANCE_MM = 5;

/**
 * Automatically detects intersections between ALL project modules and structural
 * room obstacles (`column`, `beam`, `protrusion`) and populates both:
 * 1) `mod.carcass.structuralNotches` (driving real 3D/CNC/BOM panel notching)
 * 2) `mod.utilityCutouts` (`auto_notch_*` entries so collision warnings clear cleanly)
 * Automatically removes stale notches when a module is moved clear or an obstacle is deleted.
 */
export function syncAllModulesToStructuralObstacles(project: DesignProject): boolean {
  const space = project.space;
  if (!space) return false;

  const rawObstacles: ArchitecturalElement[] = [
    ...(space.elements || []),
    ...(space.walls || []).flatMap((w) => w.elements || []),
  ].filter(
    (el) => el.type === "column" || el.type === "beam" || el.type === "protrusion"
  );

  let anyChanged = false;

  for (const mod of project.modules || []) {
    if (!mod || mod.category === "complementary") continue;

    const placement = calculateModulePlacement(mod);
    const origX = placement.origin.x;
    const origY = placement.origin.y;
    const origZ = placement.origin.z;
    const rotYRad = placement.rotationYRad;
    const cosY = Math.cos(rotYRad);
    const sinY = Math.sin(rotYRad);
    const W = mod.dimensions.width;
    const H = mod.dimensions.height;
    const D = mod.dimensions.depth;

    const nextNotches: StructuralObstacleNotch[] = [];
    const nextAutoCutouts: PanelCutoutConfig[] = [];

    for (const obs of rawObstacles) {
      const obsRotNorm = (((obs.rotationY || 0) % 360) + 360) % 360;
      const isRot90 = obsRotNorm === 90 || obsRotNorm === 270;
      const effW = isRot90
        ? obs.dimensions.depth || obs.dimensions.width
        : obs.dimensions.width;
      const effD = isRot90
        ? obs.dimensions.width
        : obs.dimensions.depth || obs.dimensions.width;
      const effH = obs.dimensions.height || 2600;

      const ox1 = obs.position.x;
      const ox2 = ox1 + effW;
      const oy1 = obs.position.y;
      const oy2 = oy1 + effH;
      const oz1 = obs.position.z;
      const oz2 = oz1 + effD;

      // Transform the 4 world XZ corners of the obstacle into module-local (lx, lz)
      const worldCorners = [
        [ox1, oz1],
        [ox2, oz1],
        [ox2, oz2],
        [ox1, oz2],
      ];
      let lMinX = Infinity;
      let lMaxX = -Infinity;
      let lMinZ = Infinity;
      let lMaxZ = -Infinity;
      for (const [wx, wz] of worldCorners) {
        const dx = wx - origX;
        const dz = wz - origZ;
        const lx = dx * cosY - dz * sinY;
        const lz = dx * sinY + dz * cosY;
        if (lx < lMinX) lMinX = lx;
        if (lx > lMaxX) lMaxX = lx;
        if (lz < lMinZ) lMinZ = lz;
        if (lz > lMaxZ) lMaxZ = lz;
      }

      const lMinY = oy1 - origY;
      const lMaxY = oy2 - origY;

      const overlapX = Math.min(W, lMaxX) - Math.max(0, lMinX);
      const overlapY = Math.min(H, lMaxY) - Math.max(0, lMinY);
      const overlapZ = Math.min(D, lMaxZ) - Math.max(0, lMinZ);

      if (overlapX <= 4 || overlapY <= 4 || overlapZ <= 4) continue;
      // Ignore if obstacle swallows practically the entire cabinet footprint
      if (overlapX >= W - 40 && overlapZ >= D - 60 && overlapY >= H - 100) continue;

      const cMinX = Math.max(0, Math.floor(lMinX - CLEARANCE_MM));
      const cMaxX = Math.min(W, Math.ceil(lMaxX + CLEARANCE_MM));
      const cMinY = Math.max(0, Math.floor(lMinY - CLEARANCE_MM));
      const cMaxY = Math.min(H, Math.ceil(lMaxY + CLEARANCE_MM));
      const cMinZ = Math.max(0, Math.floor(lMinZ - CLEARANCE_MM));
      const cMaxZ = Math.min(D, Math.ceil(lMaxZ + CLEARANCE_MM));

      const notchId = `auto_notch_${mod.id}_${obs.id}`;
      nextNotches.push({
        id: notchId,
        obstacleId: obs.id,
        obstacleType: obs.type as "column" | "beam" | "protrusion",
        obstacleName: obs.name || (obs.type === "beam" ? "Tavan Kirişi" : "Kolon"),
        localMinX: cMinX,
        localMaxX: cMaxX,
        localMinY: cMinY,
        localMaxY: cMaxY,
        localMinZ: cMinZ,
        localMaxZ: cMaxZ,
      });

      const onLeftHalf = (cMinX + cMaxX) * 0.5 <= W * 0.5;
      nextAutoCutouts.push({
        id: notchId,
        targetPanel: onLeftHalf ? "left_side" : "right_side",
        kind: "baseboard_notch",
        shape: "corner_notch",
        centerXMm: Math.round((cMinZ + cMaxZ) * 0.5),
        centerYMm: Math.round((cMinY + cMaxY) * 0.5),
        widthMm: Math.min(D - 80, Math.max(30, cMaxZ - cMinZ)),
        heightMm: Math.min(H, Math.max(40, cMaxY - cMinY)),
        label:
          obs.type === "beam"
            ? `Kiriş Kertmesi (${obs.name || "Tavan Kirişi"})`
            : `Kolon Kertmesi (${obs.name || "Kolon"})`,
      });
    }

    const prevNotches = (
      mod.carcass as unknown as { structuralNotches?: StructuralObstacleNotch[] }
    ).structuralNotches;
    const prevSig = JSON.stringify(prevNotches || []);
    const nextSig = JSON.stringify(nextNotches);

    // Keep user/manual cutouts and non-structural auto cutouts (like plumbing/electrical), replace structural ones
    const preservedCutouts = (mod.utilityCutouts || []).filter(
      (c) =>
        !(
          c.id.startsWith(`auto_notch_${mod.id}_`) &&
          c.kind === "baseboard_notch" &&
          c.shape === "corner_notch"
        )
    );
    const mergedCutouts = [...preservedCutouts, ...nextAutoCutouts];
    const prevCutoutsSig = JSON.stringify(mod.utilityCutouts || []);
    const nextCutoutsSig = JSON.stringify(mergedCutouts);

    // Sync drawer runner nominalLengthMm (NL) in BOM & 3D to the remaining clear depth in front of any intersecting column
    const STANDARD_NLS = [600, 550, 500, 450, 400, 350, 300, 270];
    const T_mod = mod.carcass.panelThickness || 18;
    const plinth_mod = mod.carcass.plinthHeight ?? 80;
    const bayCount = Math.max(1, mod.bays.length);
    const defaultBayW = (W - (bayCount + 1) * T_mod) / bayCount;
    let curBayX = T_mod;
    for (let bi = 0; bi < mod.bays.length; bi++) {
      const bay = mod.bays[bi];
      const bw = bay.customWidth || defaultBayW;
      const bx1 = curBayX;
      const bx2 = curBayX + bw;
      curBayX = bx2 + T_mod;

      for (const drw of bay.drawers || []) {
        const dy1 = plinth_mod + T_mod + drw.elevationY;
        const dy2 = dy1 + drw.height;
        const colHits = nextNotches.filter(
          (n) =>
            n.obstacleType !== "beam" &&
            n.localMinX < bx2 - 2 &&
            n.localMaxX > bx1 + 2 &&
            n.localMinY < dy2 - 2 &&
            n.localMaxY > dy1 + 2
        );
        if (colHits.length > 0) {
          const maxNotchZ = Math.max(...colHits.map((n) => n.localMaxZ));
          const clearDepth = D - maxNotchZ - 15 - (drw.isInternal ? 24 : 20);
          const fitNl = STANDARD_NLS.find((nl) => nl <= clearDepth - 10) ?? 270;
          if (drw.nominalLengthMm !== fitNl) {
            drw.nominalLengthMm = fitNl;
            anyChanged = true;
          }
        } else if (prevNotches && prevNotches.length > 0) {
          // Column removed/moved away -> restore optimal full-depth NL
          const fullClear = D - 28;
          const fullNl = STANDARD_NLS.find((nl) => nl <= fullClear) ?? 500;
          if (drw.nominalLengthMm !== fullNl) {
            drw.nominalLengthMm = fullNl;
            anyChanged = true;
          }
        }
      }
    }

    if (prevSig !== nextSig || prevCutoutsSig !== nextCutoutsSig) {
      (mod.carcass as unknown as { structuralNotches?: StructuralObstacleNotch[] }).structuralNotches =
        nextNotches.length > 0 ? nextNotches : undefined;
      mod.utilityCutouts = mergedCutouts.length > 0 ? mergedCutouts : undefined;
      anyChanged = true;
    }
  }

  return anyChanged;
}


/**
 * Computes effective world-aligned (width, depth) for an obstacle accounting for its 90°/270° rotationY.
 */
function getObstacleEffectiveXZ(el: ArchitecturalElement): { effW: number; effD: number } {
  const rotNorm = (((el.rotationY || 0) % 360) + 360) % 360;
  const isRot90 = rotNorm === 90 || rotNorm === 270;
  const w = el.dimensions.width || 250;
  const d = el.dimensions.depth || w;
  return {
    effW: isRot90 ? d : w,
    effD: isRot90 ? w : d,
  };
}

/**
 * Magnetic snap for dragging an architectural element (column, beam, door, window, radiator, etc.)
 * against ALL other architectural elements (edge-to-edge, flush-face, and centerline alignment)
 * as well as room wall/floor/ceiling boundaries.
 */
export function snapObstaclePositionToArchitecturalElements(
  movingEl: ArchitecturalElement,
  rawX: number,
  rawZ: number,
  rawY: number,
  allElements: ArchitecturalElement[],
  roomBounds: { wallW: number; roomD: number; ceilingH: number },
  snapThresholdMm = 65
): { x: number; y: number; z: number; snappedToId?: string } {
  const { effW, effD } = getObstacleEffectiveXZ(movingEl);
  const effH = movingEl.dimensions.height || 300;

  let bestX = rawX;
  let bestDx = snapThresholdMm + 1;
  let bestZ = rawZ;
  let bestDz = snapThresholdMm + 1;
  let bestY = rawY;
  let bestDy = snapThresholdMm + 1;
  let snappedToId: string | undefined;

  const tryX = (cand: number, srcId?: string) => {
    const d = Math.abs(rawX - cand);
    if (d <= snapThresholdMm && d < bestDx) {
      bestDx = d;
      bestX = cand;
      if (srcId) snappedToId = srcId;
    }
  };
  const tryZ = (cand: number, srcId?: string) => {
    const d = Math.abs(rawZ - cand);
    if (d <= snapThresholdMm && d < bestDz) {
      bestDz = d;
      bestZ = cand;
      if (srcId) snappedToId = srcId;
    }
  };
  const tryY = (cand: number, srcId?: string) => {
    const d = Math.abs(rawY - cand);
    if (d <= snapThresholdMm && d < bestDy) {
      bestDy = d;
      bestY = cand;
      if (srcId) snappedToId = srcId;
    }
  };

  // Room boundary snaps (walls, floor, ceiling)
  tryX(0);
  tryX(Math.max(0, roomBounds.wallW - effW));
  tryZ(0);
  tryZ(Math.max(0, roomBounds.roomD - effD));
  tryY(0);
  tryY(Math.max(0, roomBounds.ceilingH - effH));

  // Element-to-element magnetic snaps (flush faces, edge-to-edge, centerlines)
  for (const other of allElements) {
    if (!other || other.id === movingEl.id) continue;
    const { effW: oW, effD: oD } = getObstacleEffectiveXZ(other);
    const oH = other.dimensions.height || 300;
    const ox1 = other.position.x;
    const ox2 = ox1 + oW;
    const oz1 = other.position.z;
    const oz2 = oz1 + oD;
    const oy1 = other.position.y;
    const oy2 = oy1 + oH;

    // X alignment candidates: flush-left, flush-right, butt-right, butt-left, center-to-center
    tryX(ox1, other.id);
    tryX(ox2 - effW, other.id);
    tryX(ox2, other.id);
    tryX(ox1 - effW, other.id);
    tryX(Math.round((ox1 + ox2 - effW) * 0.5), other.id);

    // Z alignment candidates: flush-rear, flush-front, butt-front, butt-rear, center-to-center
    tryZ(oz1, other.id);
    tryZ(oz2 - effD, other.id);
    tryZ(oz2, other.id);
    tryZ(oz1 - effD, other.id);
    tryZ(Math.round((oz1 + oz2 - effD) * 0.5), other.id);

    // Y alignment candidates: flush-bottom, flush-top, stack-on-top, hang-underneath
    tryY(oy1, other.id);
    tryY(oy2 - effH, other.id);
    tryY(oy2, other.id);
    tryY(oy1 - effH, other.id);
  }

  return {
    x: Math.max(0, Math.round(bestX)),
    y: Math.max(0, Math.round(bestY)),
    z: Math.max(0, Math.round(bestZ)),
    snappedToId,
  };
}
