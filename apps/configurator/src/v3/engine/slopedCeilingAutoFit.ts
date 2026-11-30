import {
  DesignProject,
  ModuleInstance,
  SpaceDefinition,
  calculateModulePlacement,
  calculateSlopedCeilingGeometry,
  computeEffectiveCeilingClearHeight,
  resolveSpaceCeilingConfig,
} from "@birim/core";

type SlopeSpec = {
  side: "left" | "right" | "rear";
  kneeWallHeightMm: number;
  slopeRunMm: number;
};

/**
 * Fits a single module's height, primary/secondary roof slopes, and hinged-door swing
 * cleanly beneath an active `sloped_attic` room ceiling (single-wall, gable, or corner hip roof).
 * Returns true if the module was modified.
 */
export function fitModuleToRoomSlopedCeiling(
  mod: ModuleInstance,
  space: SpaceDefinition
): boolean {
  const roomCeilCfg = resolveSpaceCeilingConfig(space);
  if (!roomCeilCfg.enabled || roomCeilCfg.ceilingType !== "sloped_attic") {
    return false;
  }

  // Skip freestanding low/island or counter-height base units that never reach the roof slope
  const modY = mod.position?.y || 0;
  const modW = mod.dimensions.width;
  const modH = mod.dimensions.height;
  const modD = mod.dimensions.depth;
  const placement = calculateModulePlacement(mod);
  const origX = placement.origin.x;
  const origZ = placement.origin.z;
  const rotYRad = placement.rotationYRad;
  const sinY = Math.sin(rotYRad);
  const cosY = Math.cos(rotYRad);
  const clearance = 20;

  const toWorldXZ = (lx: number, lz: number) => ({
    x: origX + lx * cosY + lz * sinY,
    z: origZ - lx * sinY + lz * cosY,
  });

  const clearAtLocal = (lx: number, lz: number): number => {
    const wp = toWorldXZ(lx, lz);
    const res = computeEffectiveCeilingClearHeight(
      space,
      Math.max(0, wp.x),
      1,
      Math.max(0, wp.z),
      1
    );
    return res.minClearHeightMm - modY - clearance;
  };

  const cBL = clearAtLocal(0, 0);
  const cBR = clearAtLocal(modW, 0);
  const cFL = clearAtLocal(0, modD);
  const cFR = clearAtLocal(modW, modD);

  let minSpanClear = Math.min(cBL, cBR, cFL, cFR);
  let maxSpanClear = Math.max(cBL, cBR, cFL, cFR);
  let peakXFront = cFR >= cFL ? modW : 0;
  let peakFrontClear = Math.max(cFL, cFR);

  for (let si = 1; si <= 15; si++) {
    const ux = (modW * si) / 16;
    const cf = clearAtLocal(ux, modD);
    const cb = clearAtLocal(ux, 0);
    if (cf > peakFrontClear) {
      peakFrontClear = cf;
      peakXFront = ux;
    }
    if (cf > maxSpanClear) maxSpanClear = cf;
    if (cb > maxSpanClear) maxSpanClear = cb;
    if (cf < minSpanClear) minSpanClear = cf;
    if (cb < minSpanClear) minSpanClear = cb;
  }

  // If the entire module top sits comfortably underneath the sloped ceiling with zero intersection, ensure it stays flat
  if (minSpanClear >= modH - 2) {
    const hadSlope =
      (mod.carcass.roofSlope && mod.carcass.roofSlope.side !== "none") ||
      Boolean(mod.carcass.secondaryRoofSlope) ||
      (mod.carcass.slopedCeiling && mod.carcass.slopedCeiling.mode !== "none");
    if (!hadSlope) return false;
    mod.carcass = {
      ...mod.carcass,
      roofSlope: { side: "none", kneeWallHeightMm: modH, slopeRunMm: 0 },
      secondaryRoofSlope: undefined,
      slopedCeiling: {
        mode: "none",
        kneeHeightMm: modH,
        slopeAngleDeg: 0,
        topFlatSpanMm: modW,
      },
    };
    return true;
  }

  const targetH = Math.max(700, Math.min(modH, Math.floor(maxSpanClear)));

  const solveRunAlongLine = (
    maxSpan: number,
    knee: number,
    sampleFn: (u: number) => number
  ): number => {
    let reqRun = 150;
    const steps = 16;
    for (let i = 1; i <= steps; i++) {
      const u = (maxSpan * i) / steps;
      const sy = sampleFn(u);
      if (sy < targetH - 1) {
        const denom = sy - knee;
        if (denom <= 1) {
          reqRun = maxSpan;
        } else {
          const needed = (u * (targetH - knee)) / denom;
          if (needed > reqRun) reqRun = needed;
        }
      }
    }
    return Math.round(Math.max(150, Math.min(maxSpan, reqRun)));
  };

  // 1) Rear (back-to-front Z) slope evaluated along the tallest X ridge
  const rearHighX = peakXFront;
  const rearLow = clearAtLocal(rearHighX, 0);
  const rearHigh = clearAtLocal(rearHighX, modD);
  let rearSlope: SlopeSpec | undefined;
  if (rearHigh > rearLow + 25 && rearLow < targetH - 25) {
    const knee = Math.max(450, Math.min(targetH - 40, Math.floor(rearLow)));
    const run = solveRunAlongLine(modD, knee, (u) => clearAtLocal(rearHighX, u));
    rearSlope = { side: "rear", kneeWallHeightMm: knee, slopeRunMm: run };
  }

  // 2) Lateral (left AND/OR right X) slopes evaluated along the taller Z face (supports gable & corner hip roofs)
  const latHighZ = peakFrontClear >= Math.max(cBL, cBR) ? modD : 0;
  const latLeft = clearAtLocal(0, latHighZ);
  const latRight = clearAtLocal(modW, latHighZ);
  let leftSlope: SlopeSpec | undefined;
  let rightSlope: SlopeSpec | undefined;

  if (latLeft < targetH - 25 && peakFrontClear > latLeft + 25) {
    const knee = Math.max(450, Math.min(targetH - 40, Math.floor(latLeft)));
    const run = solveRunAlongLine(modW, knee, (u) => clearAtLocal(u, latHighZ));
    leftSlope = { side: "left", kneeWallHeightMm: knee, slopeRunMm: run };
  }
  if (latRight < targetH - 25 && peakFrontClear > latRight + 25) {
    const knee = Math.max(450, Math.min(targetH - 40, Math.floor(latRight)));
    const run = solveRunAlongLine(modW, knee, (u) => clearAtLocal(modW - u, latHighZ));
    rightSlope = { side: "right", kneeWallHeightMm: knee, slopeRunMm: run };
  }

  let primarySlope: SlopeSpec | undefined;
  let secondarySlope: SlopeSpec | undefined;
  if (rearSlope) {
    primarySlope = rearSlope;
    secondarySlope =
      leftSlope && rightSlope
        ? leftSlope.kneeWallHeightMm <= rightSlope.kneeWallHeightMm
          ? leftSlope
          : rightSlope
        : leftSlope || rightSlope;
  } else if (leftSlope && rightSlope) {
    primarySlope = leftSlope;
    secondarySlope = rightSlope;
  } else {
    primarySlope = leftSlope || rightSlope;
    secondarySlope = undefined;
  }

  let changed = false;
  if (targetH !== modH) {
    mod.dimensions = { ...mod.dimensions, height: targetH };
    changed = true;
  }

  if (!primarySlope) {
    const flatH = Math.max(500, Math.min(modH, Math.floor(minSpanClear)));
    if (flatH !== mod.dimensions.height) {
      mod.dimensions = { ...mod.dimensions, height: flatH };
      changed = true;
    }
    const prevMode = mod.carcass.slopedCeiling?.mode || "none";
    const prevSide = mod.carcass.roofSlope?.side || "none";
    if (prevMode !== "none" || prevSide !== "none" || mod.carcass.secondaryRoofSlope) {
      mod.carcass = {
        ...mod.carcass,
        roofSlope: { side: "none", kneeWallHeightMm: flatH, slopeRunMm: 0 },
        secondaryRoofSlope: undefined,
        slopedCeiling: {
          mode: "none",
          kneeHeightMm: flatH,
          slopeAngleDeg: 0,
          topFlatSpanMm: modW,
        },
      };
      changed = true;
    }
    return changed;
  }

  const nextGeom = calculateSlopedCeilingGeometry(modW, targetH, modD, primarySlope);
  const nextSlopedCeiling = {
    mode:
      primarySlope.side === "left"
        ? ("left_slope" as const)
        : primarySlope.side === "right"
          ? ("right_slope" as const)
          : ("back_slope" as const),
    kneeHeightMm: nextGeom.kneeWallHeightMm,
    slopeAngleDeg: Math.max(5, Math.round(nextGeom.slopeAngleDeg || 25)),
    topFlatSpanMm: nextGeom.flatTopLengthMm,
  };

  const prevRs = mod.carcass.roofSlope;
  const prevSec = mod.carcass.secondaryRoofSlope;
  const samePrimary =
    prevRs &&
    prevRs.side === primarySlope.side &&
    prevRs.kneeWallHeightMm === primarySlope.kneeWallHeightMm &&
    prevRs.slopeRunMm === primarySlope.slopeRunMm;
  const sameSecondary =
    (!prevSec && !secondarySlope) ||
    (prevSec &&
      secondarySlope &&
      prevSec.side === secondarySlope.side &&
      prevSec.kneeWallHeightMm === secondarySlope.kneeWallHeightMm &&
      prevSec.slopeRunMm === secondarySlope.slopeRunMm);

  if (!samePrimary || !sameSecondary) {
    mod.carcass = {
      ...mod.carcass,
      roofSlope: primarySlope,
      secondaryRoofSlope: secondarySlope,
      slopedCeiling: nextSlopedCeiling,
    };
    changed = true;
  }

  // Auto-flip hinged single doors away from the shorter lateral sloped edge
  const latDir =
    primarySlope.side === "left" || primarySlope.side === "right"
      ? primarySlope.side
      : secondarySlope?.side === "left" || secondarySlope?.side === "right"
        ? secondarySlope.side
        : null;
  if (latDir && Array.isArray(mod.bays)) {
    for (const bay of mod.bays) {
      if (latDir === "left" && bay.door?.type === "single_right") {
        bay.door = { ...bay.door, type: "single_left" };
        changed = true;
      } else if (latDir === "right" && bay.door?.type === "single_left") {
        bay.door = { ...bay.door, type: "single_right" };
        changed = true;
      }
    }
  }

  return changed;
}

/**
 * Automatically fits ALL modules in the project to the active `sloped_attic` room ceiling.
 */
export function syncAllModulesToRoomSlopedCeiling(project: DesignProject): boolean {
  const space = project.space;
  if (!space) return false;
  const cfg = resolveSpaceCeilingConfig(space);
  if (!cfg.enabled || cfg.ceilingType !== "sloped_attic") return false;

  let anyChanged = false;
  for (const mod of project.modules || []) {
    if (fitModuleToRoomSlopedCeiling(mod, space)) {
      anyChanged = true;
    }
  }
  return anyChanged;
}

/**
 * Clears roof-slope clipping across all modules when `sloped_attic` ceiling is disabled or changed to flat.
 */
export function clearAllModulesSlopedCeiling(project: DesignProject): boolean {
  let anyChanged = false;
  for (const mod of project.modules || []) {
    const hasSlope =
      (mod.carcass.roofSlope && mod.carcass.roofSlope.side !== "none") ||
      Boolean(mod.carcass.secondaryRoofSlope) ||
      (mod.carcass.slopedCeiling && mod.carcass.slopedCeiling.mode !== "none");
    if (hasSlope) {
      mod.carcass = {
        ...mod.carcass,
        roofSlope: { side: "none", kneeWallHeightMm: mod.dimensions.height, slopeRunMm: 0 },
        secondaryRoofSlope: undefined,
        slopedCeiling: {
          mode: "none",
          kneeHeightMm: mod.dimensions.height,
          slopeAngleDeg: 0,
          topFlatSpanMm: mod.dimensions.width,
        },
      };
      anyChanged = true;
    }
  }
  return anyChanged;
}
