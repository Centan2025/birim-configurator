import type { CutPiece } from "./types";

export interface CncKerfBendingInput {
  outerRadiusMm: number;
  bendAngleDeg: number;
  unfoldedArcLengthMm: number;
  kerfCount: number;
  kerfSpacingMm: number;
  slotDepthMm: number;
  skinRemainingMm: number;
}

export interface CncDrillOpInput {
  x: number;
  y: number;
  diameter: number;
  depth: number;
  face:
    | "top"
    | "bottom"
    | "front"
    | "back"
    | "left"
    | "right"
    | "edge_top"
    | "edge_bottom"
    | "edge_left"
    | "edge_right";
  type: string;
}

export interface CncCutoutInput {
  id: string;
  shape: "rect" | "circle" | "corner_notch";
  centerXMm: number;
  centerYMm: number;
  widthMm: number;
  heightMm: number;
  diameterMm?: number;
  cornerRadiusMm?: number;
  depthMm?: number;
  label: string;
}

export interface CncPieceInput {
  id: string;
  moduleId: string;
  moduleName: string;
  partRole: string;
  pieceName: string;
  thicknessMm: number;
  lengthMm: number;
  widthMm: number;
  netCutLengthMm?: number;
  netCutWidthMm?: number;
  rawOriginOffsetXMm?: number;
  rawOriginOffsetYMm?: number;
  /** Default "pre_banding_raw" shifts bore coordinates to raw pre-banded panel edges when netCut differs from nominal */
  boreReferenceMode?: "pre_banding_raw" | "post_banding_finished";
  mirrorInnerFaceX?: boolean;
  hasBackGroove?: boolean;
  backGrooveOffsetMm?: number;
  hasSinkOrHobCutout?: boolean;
  cutoutWidthMm?: number;
  cutoutDepthMm?: number;
  utilityCutouts?: CncCutoutInput[];
  /** True non-rectangular 2D outer contour [xMm, yMm][] (sloped ceiling trapezoids, capsule stadium tops/bottoms) */
  polygonContourMm?: [number, number][];
  /** Parametric CNC kerf-bending saw/router slot schedule for curved shells */
  kerfBendingMeta?: CncKerfBendingInput;
  /** Additional DXF-parity CNC milling features */
  backGrooveWidthMm?: number;
  backPanelMode?: CutPiece["backPanelMode"];
  ledGrooveSpec?: CutPiece["ledGrooveSpec"];
  golaNotches?: CutPiece["golaNotches"];
  siphonCutout?: CutPiece["siphonCutout"];
  hasDrawerBottomGroove?: boolean;
  drawerBottomGrooveOffsetMm?: number;
  drawerBottomGrooveWidthMm?: number;
  drawerBottomGrooveDepthMm?: number;
  wallHangerCornerNotches?: CutPiece["wallHangerCornerNotches"];
  carcassJoineryTopology?: CutPiece["carcassJoineryTopology"];
  miterBevelAngleDeg?: number;
  tambourTrackGrooveSpec?: CutPiece["tambourTrackGrooveSpec"];
  surfaceMillingZones?: CutPiece["surfaceMillingZones"];
  drillingOperations: CncDrillOpInput[];
}

export interface CanonicalCncLinearGrooveOp {
  id: string;
  xStartMm: number;
  yStartMm: number;
  xEndMm: number;
  yEndMm: number;
  widthMm: number;
  depthMm: number;
  bevelAngleDeg?: number;
  comment: string;
}

/**
 * Canonical CutPiece -> CncPieceInput mapper ensuring zero data loss between BOM/DXF and .MPR/.CIX/.XCS postprocessors.
 */
export function mapCutPieceToCncPieceInput(cp: CutPiece): CncPieceInput {
  return {
    id: cp.id,
    moduleId: cp.moduleId,
    moduleName: cp.moduleName,
    partRole: cp.componentRole,
    pieceName: cp.pieceName,
    thicknessMm: cp.thicknessMm,
    lengthMm: cp.lengthMm,
    widthMm: cp.widthMm,
    netCutLengthMm: cp.netCutLengthMm,
    netCutWidthMm: cp.netCutWidthMm,
    rawOriginOffsetXMm: cp.rawOriginOffsetXMm,
    rawOriginOffsetYMm: cp.rawOriginOffsetYMm,
    mirrorInnerFaceX: cp.mirrorInnerFaceX,
    hasBackGroove: Boolean(cp.hasBackGroove),
    backGrooveOffsetMm: cp.backGrooveOffsetMm,
    backGrooveWidthMm: cp.backGrooveWidthMm,
    backPanelMode: cp.backPanelMode,
    ledGrooveSpec: cp.ledGrooveSpec,
    golaNotches: cp.golaNotches,
    siphonCutout: cp.siphonCutout,
    hasDrawerBottomGroove: cp.hasDrawerBottomGroove,
    drawerBottomGrooveOffsetMm: cp.drawerBottomGrooveOffsetMm,
    drawerBottomGrooveWidthMm: cp.drawerBottomGrooveWidthMm,
    drawerBottomGrooveDepthMm: cp.drawerBottomGrooveDepthMm,
    wallHangerCornerNotches: cp.wallHangerCornerNotches,
    carcassJoineryTopology: cp.carcassJoineryTopology,
    miterBevelAngleDeg: cp.miterBevelAngleDeg,
    tambourTrackGrooveSpec: cp.tambourTrackGrooveSpec,
    surfaceMillingZones: cp.surfaceMillingZones,
    hasSinkOrHobCutout: cp.hasSinkOrHobCutout,
    cutoutWidthMm: cp.cutoutWidthMm,
    cutoutDepthMm: cp.cutoutDepthMm,
    utilityCutouts: cp.utilityCutouts,
    polygonContourMm: cp.polygonContourMm,
    kerfBendingMeta: cp.kerfBendingMeta
      ? {
          ...cp.kerfBendingMeta,
          slotDepthMm: (cp.kerfBendingMeta as { slotDepthMm?: number }).slotDepthMm ?? 15,
          skinRemainingMm:
            (cp.kerfBendingMeta as { skinRemainingMm?: number }).skinRemainingMm ??
            cp.kerfBendingMeta.residualWebMm ??
            2,
        }
      : undefined,
    drillingOperations: (cp.holes || []).map((h) => ({
      x: h.x,
      y: h.y,
      diameter: h.diameter,
      depth: h.depth,
      face:
        h.direction === "face_back"
          ? "bottom"
          : h.direction.startsWith("edge_")
          ? (h.direction as CncDrillOpInput["face"])
          : "top",
      type: h.purpose || "drill",
    })),
  };
}

export interface CncProgramFile {
  fileName: string;
  format: "homag_mpr" | "biesse_cix" | "scm_xcs";
  pieceId: string;
  pieceName: string;
  faceSetup: "TOP_SETUP_1" | "FLIP_BOTTOM_SETUP_2" | "UNIFIED_MULTI_SIDE";
  requiresOperatorFlip: boolean;
  operationsCount: number;
  content: string;
}

function sanitizeCncComment(raw: string): string {
  return String(raw || "")
    .replace(/[\r\n"\\<>]/g, " ")
    .trim();
}

function fmtNum(n: number): string {
  return (Math.round(n * 100) / 100).toFixed(2);
}

function isOppositeFaceOp(face: CncDrillOpInput["face"]): boolean {
  return face === "bottom" || face === "back";
}

function isHorizontalEdgeOp(face: CncDrillOpInput["face"]): boolean {
  return (
    face === "edge_top" ||
    face === "edge_bottom" ||
    face === "edge_left" ||
    face === "edge_right" ||
    face === "left" ||
    face === "right"
  );
}

/**
 * Generates Homag WoodWOP 5.0 (.MPR) CNC program(s) for a cut piece.
 * Automatically splits double-sided parts (such as `carcass_divider`) into:
 *   1) `_SETUP1_TOP.mpr` (Primary Setup + Horizontal Edge Boring + Grooves + Pockets)
 *   2) `_SETUP2_FLIP_BOTTOM.mpr` (Mirrored LPY=B-x Flip Setup so stop-pins match!)
 */
function adjustOpToWorkpieceOrigin(
  op: CncDrillOpInput,
  piece: CncPieceInput
): { x: number; y: number } {
  const useRawPreBand =
    (piece.boreReferenceMode ?? "pre_banding_raw") === "pre_banding_raw" &&
    (piece.netCutLengthMm !== undefined || piece.netCutWidthMm !== undefined);
  const offX = useRawPreBand ? (piece.rawOriginOffsetXMm ?? 0) : 0;
  const offY = useRawPreBand ? (piece.rawOriginOffsetYMm ?? 0) : 0;
  return {
    x: op.x - offX,
    y: op.y - offY,
  };
}

function assertValidCncWorkpiece(piece: CncPieceInput, L: number, B: number, D: number): void {
  if (!Number.isFinite(L) || !Number.isFinite(B) || !Number.isFinite(D) || L <= 0 || B <= 0 || D <= 0) {
    throw new Error(
      `[ERR_CNC_INVALID_WORKPIECE] Parça "${piece.pieceName || piece.id}" geçersiz iş parçası ölçüsüne sahip (${L}x${B}x${D}mm).`
    );
  }
}

function resolveCheckedCncHoleCoords(
  piece: CncPieceInput,
  op: CncDrillOpInput,
  L: number,
  B: number
): { xWork: number; yWork: number } {
  const adj = adjustOpToWorkpieceOrigin(op, piece);
  const tol = 0.75;
  if (adj.y < -tol || adj.y > L + tol || adj.x < -tol || adj.x > B + tol) {
    throw new Error(
      `[ERR_CNC_HOLE_OUT_OF_BOUNDS] Parça "${piece.pieceName || piece.id}" (${L}x${B}mm) üzerinde delik (${op.type}) sınır dışı (X=${fmtNum(adj.y)}, Y=${fmtNum(adj.x)}mm).`
    );
  }
  return {
    xWork: Math.max(0, Math.min(L, adj.y)),
    yWork: Math.max(0, Math.min(B, adj.x)),
  };
}

function computeRawBackGrooveCenterY(piece: CncPieceInput, B: number): number {
  const grooveW = 8.5;
  const grooveOff = piece.backGrooveOffsetMm ?? 20;
  const finishedW = piece.widthMm > 0 ? piece.widthMm : B;
  const useRawPreBand =
    (piece.boreReferenceMode ?? "pre_banding_raw") === "pre_banding_raw" &&
    (piece.netCutLengthMm !== undefined || piece.netCutWidthMm !== undefined);
  const offX = useRawPreBand ? (piece.rawOriginOffsetXMm ?? 0) : 0;
  // Matches technical-outputs.ts DXF groove rectangle centerline to 0.00 mm
  const finishedGrooveStart = piece.mirrorInnerFaceX
    ? Math.max(8, grooveOff - grooveW)
    : Math.max(12, finishedW - grooveOff);
  const finishedCenter = finishedGrooveStart + grooveW / 2;
  return Math.max(grooveW / 2, Math.min(B - grooveW / 2, finishedCenter - offX));
}

/**
 * Single source of truth (IR) for all linear grooves, rebates, bevels, Gola notches,
 * siphon U-cutouts, wall-hanger notches, and utility pockets across MPR, CIX, XCS, and CNCSim.
 * Workpiece axes: X in [0..L] (lengthMm / Boy), Y in [0..B] (widthMm / En).
 */
export function resolveCanonicalCncGrooveAndPocketOps(
  piece: CncPieceInput,
  L: number,
  B: number,
  D: number
): { grooves: CanonicalCncLinearGrooveOp[]; pockets: CncCutoutInput[] } {
  const grooves: CanonicalCncLinearGrooveOp[] = [];
  const pockets: CncCutoutInput[] = [...(piece.utilityCutouts || [])];
  const useRawPreBand =
    (piece.boreReferenceMode ?? "pre_banding_raw") === "pre_banding_raw" &&
    (piece.netCutLengthMm !== undefined || piece.netCutWidthMm !== undefined);
  const offX = useRawPreBand ? (piece.rawOriginOffsetXMm ?? 0) : 0;
  const offY = useRawPreBand ? (piece.rawOriginOffsetYMm ?? 0) : 0;
  const finishedW = piece.widthMm > 0 ? piece.widthMm : B;

  const isCarcassShellPanel =
    piece.partRole === "carcass_side" ||
    piece.partRole === "carcass_side_left" ||
    piece.partRole === "carcass_side_right" ||
    piece.partRole === "side_left" ||
    piece.partRole === "side_right" ||
    piece.partRole === "carcass_top" ||
    piece.partRole === "carcass_bottom";

  // 1. 8.5mm Back Panel Groove
  if (piece.hasBackGroove === true && isCarcassShellPanel && B >= 100) {
    const gw = piece.backGrooveWidthMm ?? 8.5;
    const grooveY = computeRawBackGrooveCenterY(piece, B);
    grooves.push({
      id: "BACK_GROOVE_8MM",
      xStartMm: 0,
      yStartMm: grooveY,
      xEndMm: L,
      yEndMm: grooveY,
      widthMm: gw,
      depthMm: 8.5,
      comment: "BACK_GROOVE_8MM",
    });
  }

  // 2. Rebated Back Panel Step Milling (10x8.5mm)
  if (piece.backPanelMode === "rebated" && isCarcassShellPanel && B >= 100) {
    const rebateW = 10;
    const finStart = piece.mirrorInnerFaceX ? 0 : finishedW - rebateW;
    const centerY = Math.max(rebateW / 2, Math.min(B - rebateW / 2, finStart + rebateW / 2 - offX));
    grooves.push({
      id: "REBATE_BACK_8MM",
      xStartMm: 0,
      yStartMm: centerY,
      xEndMm: L,
      yEndMm: centerY,
      widthMm: rebateW,
      depthMm: 8.5,
      comment: "REBATE_BACK_8MM",
    });
  }

  // 3. Wooden Drawer 8.5x6mm Bottom Groove (13mm from bottom edge)
  if (piece.hasDrawerBottomGroove && B >= 55 && L >= 120) {
    const dgw = piece.drawerBottomGrooveWidthMm ?? 8.5;
    const dgd = piece.drawerBottomGrooveDepthMm ?? 6;
    const dgo = piece.drawerBottomGrooveOffsetMm ?? 13;
    const finStart = Math.min(finishedW - dgw - 4, dgo);
    const centerY = Math.max(dgw / 2, Math.min(B - dgw / 2, finStart + dgw / 2 - offX));
    grooves.push({
      id: "DRAWER_BOTTOM_GROOVE",
      xStartMm: 0,
      yStartMm: centerY,
      xEndMm: L,
      yEndMm: centerY,
      widthMm: dgw,
      depthMm: dgd,
      comment: "DRAWER_BOTTOM_GROOVE_8MM",
    });
  }

  // 4. Recessed LED Profile Groove (e.g. 12x8mm)
  if (piece.ledGrooveSpec?.enabled && B >= 80) {
    const lw = piece.ledGrooveSpec.widthMm || 12;
    const ld = Math.min(D - 3, piece.ledGrooveSpec.depthMm || 8);
    const lOff = piece.ledGrooveSpec.offsetFromFrontMm || 75;
    const finStart = piece.mirrorInnerFaceX
      ? Math.max(8, finishedW - lOff - lw / 2)
      : Math.min(finishedW - lw - 8, lOff - lw / 2);
    const centerY = Math.max(lw / 2, Math.min(B - lw / 2, finStart + lw / 2 - offX));
    grooves.push({
      id: "LED_PROFILE_GROOVE",
      xStartMm: 0,
      yStartMm: centerY,
      xEndMm: L,
      yEndMm: centerY,
      widthMm: lw,
      depthMm: ld,
      comment: `LED_GROOVE_W${lw}_Z${ld}`,
    });
  }

  // 5. Tambour Track Perimeter Guide Slots
  if (piece.tambourTrackGrooveSpec && B >= 120 && L >= 120) {
    const ts = piece.tambourTrackGrooveSpec;
    const ins = Math.max(12, ts.insetFromOuterMm || 24);
    grooves.push(
      {
        id: "TAMBOUR_TRACK_FRONT",
        xStartMm: ins,
        yStartMm: ins,
        xEndMm: Math.max(ins + 20, L - ins),
        yEndMm: ins,
        widthMm: ts.widthMm || 8,
        depthMm: ts.depthMm || 8,
        comment: "TAMBOUR_TRACK_FRONT",
      },
      {
        id: "TAMBOUR_TRACK_REAR",
        xStartMm: ins,
        yStartMm: Math.max(ins + 20, B - ins),
        xEndMm: Math.max(ins + 20, L - ins),
        yEndMm: Math.max(ins + 20, B - ins),
        widthMm: ts.widthMm || 8,
        depthMm: ts.depthMm || 8,
        comment: "TAMBOUR_TRACK_REAR",
      }
    );
  }

  // 6. 5-Axis 45° Carcass Miter & Angled Table Scarf Bevel
  if (piece.carcassJoineryTopology === "miter_45" && isCarcassShellPanel) {
    grooves.push(
      {
        id: "MITER_45_EDGE_BOTTOM",
        xStartMm: 0,
        yStartMm: 0,
        xEndMm: 0,
        yEndMm: B,
        widthMm: D,
        depthMm: D,
        bevelAngleDeg: 45,
        comment: "MITER_45_BEVEL_START",
      },
      {
        id: "MITER_45_EDGE_TOP",
        xStartMm: L,
        yStartMm: 0,
        xEndMm: L,
        yEndMm: B,
        widthMm: D,
        depthMm: D,
        bevelAngleDeg: 45,
        comment: "MITER_45_BEVEL_END",
      }
    );
  } else if (piece.miterBevelAngleDeg && Math.abs(piece.miterBevelAngleDeg) > 0.5) {
    grooves.push({
      id: "SCARF_MITER_BEVEL",
      xStartMm: 0,
      yStartMm: 0,
      xEndMm: 0,
      yEndMm: B,
      widthMm: D,
      depthMm: D,
      bevelAngleDeg: Math.abs(piece.miterBevelAngleDeg),
      comment: `MITER_BEVEL_${Math.round(Math.abs(piece.miterBevelAngleDeg))}DEG`,
    });
  }

  // 7. Countertop Sink/Hob Fallback Cutout
  const hasExplicitSinkHobUtility = pockets.some((c) => c.id.startsWith("cutout_"));
  if (piece.partRole === "countertop" && piece.hasSinkOrHobCutout && !hasExplicitSinkHobUtility) {
    pockets.push({
      id: `${piece.id}_sink_cutout`,
      shape: "rect",
      centerXMm: B / 2,
      centerYMm: L / 2,
      widthMm: piece.cutoutDepthMm ?? Math.min(490, B - 110),
      heightMm: piece.cutoutWidthMm ?? Math.min(560, L - 120),
      cornerRadiusMm: 10,
      label: "Eviye / Ocak Kesimi",
    });
  }

  // 8. Handleless Gola L/C Side Panel Notches
  if (piece.golaNotches && piece.golaNotches.length > 0) {
    piece.golaNotches.forEach((gn, gi) => {
      const gxStart = piece.mirrorInnerFaceX ? Math.max(0, B - gn.widthMm) : 0;
      const gyStart = Math.max(0, Math.min(L - gn.heightMm, gn.yBottomMm - offY));
      pockets.push({
        id: `${piece.id}_gola_${gn.kind}_${gi + 1}`,
        shape: "corner_notch",
        centerXMm: gxStart + gn.widthMm / 2,
        centerYMm: gyStart + gn.heightMm / 2,
        widthMm: gn.widthMm,
        heightMm: gn.heightMm,
        cornerRadiusMm: 2,
        label: gn.kind === "L_TOP" ? "NOTCH_GOLA_L" : "NOTCH_GOLA_C",
      });
    });
  }

  // 9. Under-Sink Drawer U-Shaped Siphon Cutout
  if (piece.siphonCutout) {
    const sw = Math.min(B - 40, piece.siphonCutout.widthMm);
    const sd = Math.min(L - 40, piece.siphonCutout.depthMm);
    if (sw > 40 && sd > 40) {
      pockets.push({
        id: `${piece.id}_siphon_u`,
        shape: "rect",
        centerXMm: B / 2,
        centerYMm: L - sd / 2,
        widthMm: sw,
        heightMm: sd,
        cornerRadiusMm: 8,
        label: "CUTOUT_SIPHON_U",
      });
    }
  }

  // 10. Wall Cabinet Grooved Back Panel Top-Corner Hanger Cutouts (2x 45x65mm)
  if (piece.wallHangerCornerNotches && B >= 200 && L >= 200) {
    const nw = piece.wallHangerCornerNotches.widthMm;
    const nh = piece.wallHangerCornerNotches.heightMm;
    pockets.push(
      {
        id: `${piece.id}_wall_hanger_L`,
        shape: "corner_notch",
        centerXMm: nw / 2,
        centerYMm: L - nh / 2,
        widthMm: nw,
        heightMm: nh,
        cornerRadiusMm: 2,
        label: "NOTCH_WALL_HANGER_L",
      },
      {
        id: `${piece.id}_wall_hanger_R`,
        shape: "corner_notch",
        centerXMm: B - nw / 2,
        centerYMm: L - nh / 2,
        widthMm: nw,
        heightMm: nh,
        cornerRadiusMm: 2,
        label: "NOTCH_WALL_HANGER_R",
      }
    );
  }

  // 9. Parametric Door & Drawer Front Surface Milling Zones (Girinti / Çukur / Bıçak Kesit Kanalı)
  if (piece.surfaceMillingZones && piece.surfaceMillingZones.length > 0 && B >= 80 && L >= 80) {
    // Workpiece axes on doors: L = lengthMm (height), B = widthMm (width)
    for (const z of piece.surfaceMillingZones) {
      const reps = Math.max(1, Math.min(80, z.repeatCount || 1));
      const axis = z.repeatAxis || "x";
      const pitch = z.pitchMm || (axis === "x" ? z.widthMm * 2 : z.heightMm * 2);
      const safeDepth = Math.max(0.5, Math.min(D - 3, z.depthMm || 4));
      const bitTag = z.routerBitId.toUpperCase();
      const bevelDeg =
        z.routerBitId === "bit_v90_d16" || z.routerBitId === "bit_chamfer45_d24"
          ? 45
          : z.routerBitId === "bit_v60_d12"
          ? 30
          : undefined;
      const toolDiam =
        z.routerBitId === "bit_jpull_d28"
          ? 28
          : z.routerBitId === "bit_chamfer45_d24"
          ? 24
          : z.routerBitId === "bit_ogee_r4_d22"
          ? 22
          : z.routerBitId === "bit_cove_r8_d20"
          ? 20
          : z.routerBitId === "bit_v90_d16"
          ? 16
          : z.routerBitId === "bit_flat_d10"
          ? 10
          : 12;

      for (let rIdx = 0; rIdx < reps; rIdx++) {
        // Door face coordinates: xMm is across width B (`0..B`), yMm is along height L (`0..L`)
        const faceX = axis === "x" ? z.xMm + rIdx * pitch : z.xMm;
        const faceY = axis === "y" ? z.yMm + rIdx * pitch : z.yMm;
        const zw = Math.max(4, Math.min(B, z.widthMm));
        const zh = Math.max(4, Math.min(L, z.heightMm));

        if (z.clearPocketInterior || z.kind === "recess_pocket" || z.kind === "cove_depression" || z.kind === "arched_panel" || z.kind === "edge_finger_pull") {
          pockets.push({
            id: `${z.id}_${rIdx}`,
            shape: "rect",
            centerXMm: Math.max(zw / 2, Math.min(B - zw / 2, faceX + zw / 2)),
            centerYMm: Math.max(zh / 2, Math.min(L - zh / 2, faceY + zh / 2)),
            widthMm: zw,
            heightMm: zh,
            cornerRadiusMm: z.cornerRadiusMm ?? Math.round(toolDiam / 2),
            depthMm: safeDepth,
            label: `SURF_${z.kind.toUpperCase()}_${bitTag}_Z${safeDepth}`,
          });
        } else if (z.kind === "frame_groove") {
          const x0 = Math.max(toolDiam / 2, Math.min(L - toolDiam / 2, faceY));
          const x1 = Math.max(toolDiam / 2, Math.min(L - toolDiam / 2, faceY + zh));
          const y0 = Math.max(toolDiam / 2, Math.min(B - toolDiam / 2, faceX));
          const y1 = Math.max(toolDiam / 2, Math.min(B - toolDiam / 2, faceX + zw));
          grooves.push(
            { id: `${z.id}_BTM`, xStartMm: x0, yStartMm: y0, xEndMm: x0, yEndMm: y1, widthMm: toolDiam, depthMm: safeDepth, bevelAngleDeg: bevelDeg, comment: `FRAME_BTM_${bitTag}` },
            { id: `${z.id}_TOP`, xStartMm: x1, yStartMm: y0, xEndMm: x1, yEndMm: y1, widthMm: toolDiam, depthMm: safeDepth, bevelAngleDeg: bevelDeg, comment: `FRAME_TOP_${bitTag}` },
            { id: `${z.id}_LFT`, xStartMm: x0, yStartMm: y0, xEndMm: x1, yEndMm: y0, widthMm: toolDiam, depthMm: safeDepth, bevelAngleDeg: bevelDeg, comment: `FRAME_LFT_${bitTag}` },
            { id: `${z.id}_RGT`, xStartMm: x0, yStartMm: y1, xEndMm: x1, yEndMm: y1, widthMm: toolDiam, depthMm: safeDepth, bevelAngleDeg: bevelDeg, comment: `FRAME_RGT_${bitTag}` }
          );
        } else {
          // linear_flute_array single groove stroke
          const isVerticalFlute = zh >= zw;
          if (isVerticalFlute) {
            const cy = Math.max(toolDiam / 2, Math.min(B - toolDiam / 2, faceX + zw / 2));
            grooves.push({
              id: `${z.id}_${rIdx}`,
              xStartMm: Math.max(0, faceY),
              yStartMm: cy,
              xEndMm: Math.min(L, faceY + zh),
              yEndMm: cy,
              widthMm: Math.max(4, zw),
              depthMm: safeDepth,
              bevelAngleDeg: bevelDeg,
              comment: `FLUTE_V_${bitTag}_Z${safeDepth}`,
            });
          } else {
            const cxLine = Math.max(toolDiam / 2, Math.min(L - toolDiam / 2, faceY + zh / 2));
            grooves.push({
              id: `${z.id}_${rIdx}`,
              xStartMm: cxLine,
              yStartMm: Math.max(0, faceX),
              xEndMm: cxLine,
              yEndMm: Math.min(B, faceX + zw),
              widthMm: Math.max(4, zh),
              depthMm: safeDepth,
              bevelAngleDeg: bevelDeg,
              comment: `FLUTE_H_${bitTag}_Z${safeDepth}`,
            });
          }
        }
      }
    }
  }

  return { grooves, pockets };
}

export function generateHomagMprPrograms(piece: CncPieceInput): CncProgramFile[] {
  const L = piece.netCutLengthMm ?? piece.lengthMm;
  const B = piece.netCutWidthMm ?? piece.widthMm;
  const D = piece.thicknessMm || 18;
  assertValidCncWorkpiece(piece, L, B, D);

  const primaryVertOps = piece.drillingOperations.filter(
    (op) => !isOppositeFaceOp(op.face) && !isHorizontalEdgeOp(op.face)
  );
  const oppositeVertOps = piece.drillingOperations.filter((op) => isOppositeFaceOp(op.face));
  const horizOps = piece.drillingOperations.filter((op) => isHorizontalEdgeOp(op.face));
  const { grooves: canonicalGrooves, pockets: cutouts } = resolveCanonicalCncGrooveAndPocketOps(piece, L, B, D);

  const requiresFlip = oppositeVertOps.length > 0;
  const safeSlug = `${piece.moduleId}_${piece.partRole}_${piece.id}`.replace(/[^a-zA-Z0-9_-]/g, "_");
  const programs: CncProgramFile[] = [];

  const buildMprText = (
    vertOps: CncDrillOpInput[],
    includeHorizAndGroove: boolean,
    isFlipSetup: boolean
  ): { text: string; opCount: number } => {
    const lines: string[] = [
      "[H",
      'VERSION="4.0 Alpha"',
      'WW="5.0.22"',
      'OP="1"',
      'FM="1"',
      'GP="0"',
      'UP="0"',
      'DW="0"',
      'VIEW="NOMIRROR"',
      `KOM1="${sanitizeCncComment(piece.moduleName + " - " + piece.pieceName)}"`,
      `KOM2="${isFlipSetup ? "SETUP-2: PARCAYI X EKSENINDE CEVIRIN (FLIP)" : "SETUP-1: ANA YUZEY (TOP)"}"`,
      "",
      "[001",
      `LPX="${fmtNum(L)}"`,
      'KM="Parca Boyu (mm)"',
      `LPY="${fmtNum(B)}"`,
      'KM="Parca Eni (mm)"',
      `LPZ="${fmtNum(D)}"`,
      'KM="Parca Kalinligi (mm)"',
      "",
      "]",
      "$E0",
      "KP",
      "X=0.0",
      "Y=0.0",
      "Z=0.0",
      "KO=00",
      ".X=0.000000",
      ".Y=0.000000",
      ".Z=0.000000",
      ".KO=0",
      "",
    ];

    const polyPts =
      !isFlipSetup && piece.polygonContourMm && piece.polygonContourMm.length >= 3
        ? piece.polygonContourMm
        : null;
    if (polyPts) {
      const [p0x, p0y] = polyPts[0];
      lines.push(
        "$E1",
        "KP",
        `X=${fmtNum(p0y)}`,
        `Y=${fmtNum(p0x)}`,
        "Z=0.0",
        "KO=00",
        ""
      );
      for (let vi = 1; vi <= polyPts.length; vi++) {
        const [vx, vy] = polyPts[vi % polyPts.length];
        lines.push(
          "KL",
          `X=${fmtNum(vy)}`,
          `Y=${fmtNum(vx)}`,
          ""
        );
      }
    }

    let opCount = 0;

    for (const op of vertOps) {
      const { xWork: mprX, yWork: rawY } = resolveCheckedCncHoleCoords(piece, op, L, B);
      const mprY = isFlipSetup ? Math.max(0, B - rawY) : rawY;
      lines.push(
        "<102 \\BohrVert\\",
        `XA="${fmtNum(mprX)}"`,
        `YA="${fmtNum(mprY)}"`,
        'BM="LS"',
        `TI="${fmtNum(Math.min(D + 2, op.depth))}"`,
        `DU="${fmtNum(op.diameter)}"`,
        'AN="1"',
        'MI="0"',
        'S_="1"',
        `KM="${sanitizeCncComment(op.type)}"`,
        ""
      );
      opCount++;
    }

    if (includeHorizAndGroove) {
      for (const hop of horizOps) {
        const { xWork, yWork } = resolveCheckedCncHoleCoords(piece, hop, L, B);
        const zCenter = fmtNum(D / 2);
        let xa = fmtNum(xWork);
        let ya = fmtNum(yWork);
        let bm = "XP";
        if (hop.face === "edge_bottom") {
          xa = "0.00";
          bm = "XP";
        } else if (hop.face === "edge_top") {
          xa = fmtNum(L);
          bm = "XM";
        } else if (hop.face === "edge_left" || hop.face === "left") {
          ya = "0.00";
          bm = "YP";
        } else if (hop.face === "edge_right" || hop.face === "right") {
          ya = fmtNum(B);
          bm = "YM";
        }

        lines.push(
          "<103 \\BohrHoriz\\",
          `XA="${xa}"`,
          `YA="${ya}"`,
          `ZA="${zCenter}"`,
          `BM="${bm}"`,
          `TI="${fmtNum(hop.depth)}"`,
          `DU="${fmtNum(hop.diameter)}"`,
          'AN="1"',
          'MI="0"',
          `KM="${sanitizeCncComment(hop.type + "_" + hop.face)}"`,
          ""
        );
        opCount++;
      }

      for (const gr of canonicalGrooves) {
        lines.push(
          "<109 \\Nut\\",
          `XA="${fmtNum(gr.xStartMm)}"`,
          `YA="${fmtNum(gr.yStartMm)}"`,
          `XE="${fmtNum(gr.xEndMm)}"`,
          `YE="${fmtNum(gr.yEndMm)}"`,
          `NB="${fmtNum(gr.widthMm)}"`,
          'RK="NOWRK"',
          `TI="${fmtNum(gr.depthMm)}"`,
          ...(gr.bevelAngleDeg ? [`WI="${fmtNum(gr.bevelAngleDeg)}"`] : []),
          'MN="GL"',
          `KM="${sanitizeCncComment(gr.comment)}"`,
          ""
        );
        opCount++;
      }

      for (const co of cutouts) {
        const cx = Math.max(0, Math.min(L, co.centerYMm));
        const cy = Math.max(0, Math.min(B, co.centerXMm));
        const dia = co.diameterMm ?? co.widthMm;
        lines.push(
          "<112 \\Tasche\\",
          `XA="${fmtNum(cx)}"`,
          `YA="${fmtNum(cy)}"`,
          `LA="${fmtNum(co.shape === "circle" ? dia : co.heightMm)}"`,
          `BR="${fmtNum(co.shape === "circle" ? dia : co.widthMm)}"`,
          `RD="${fmtNum(co.shape === "circle" ? dia / 2 : co.cornerRadiusMm ?? 5)}"`,
          `TI="${fmtNum(co.depthMm ?? D + 2)}"`,
          'T_="120"',
          `KM="${sanitizeCncComment(co.label)}"`,
          ""
        );
        opCount++;
      }

      if (polyPts) {
        lines.push(
          "<105 \\Konturfraesen\\",
          `EA="1:0"`,
          `EE="1:${polyPts.length}"`,
          'MDA="SEN"',
          'MDE="SEN_AB"',
          'STUFEN="0"',
          `Z_="${fmtNum(D + 1)}"`,
          'RK="WRKL"',
          'T_="120"',
          'KM="POLYGON_OUTER_CONTOUR"',
          ""
        );
        opCount++;
      }

      if (piece.kerfBendingMeta && piece.kerfBendingMeta.kerfCount > 0) {
        const km = piece.kerfBendingMeta;
        const slotDepth = Math.min(D - Math.max(1.2, km.skinRemainingMm || 2), km.slotDepthMm || D - 2);
        const startOffset = Math.max(2, km.kerfSpacingMm * 0.5);
        for (let ki = 0; ki < km.kerfCount; ki++) {
          const slotPos = Math.min(B - 2, startOffset + ki * km.kerfSpacingMm);
          lines.push(
            "<109 \\Nut\\",
            'XA="0.00"',
            `YA="${fmtNum(slotPos)}"`,
            `XE="${fmtNum(L)}"`,
            `YE="${fmtNum(slotPos)}"`,
            'NB="3.20"',
            'RK="NOWRK"',
            `TI="${fmtNum(slotDepth)}"`,
            'MN="GL"',
            `KM="CNC_KERF_BEND_SLOT_${ki + 1}_OF_${km.kerfCount}"`,
            ""
          );
          opCount++;
        }
      }
    }

    lines.push("!");
    return { text: lines.join("\r\n"), opCount };
  };

  const setup1 = buildMprText(primaryVertOps, true, false);
  programs.push({
    fileName: `${safeSlug}${requiresFlip ? "_SETUP1_TOP" : ""}.mpr`,
    format: "homag_mpr",
    pieceId: piece.id,
    pieceName: piece.pieceName,
    faceSetup: "TOP_SETUP_1",
    requiresOperatorFlip: requiresFlip,
    operationsCount: setup1.opCount,
    content: setup1.text,
  });

  if (requiresFlip) {
    const setup2 = buildMprText(oppositeVertOps, false, true);
    programs.push({
      fileName: `${safeSlug}_SETUP2_FLIP_BOTTOM.mpr`,
      format: "homag_mpr",
      pieceId: piece.id,
      pieceName: `${piece.pieceName} (Arka/Alt Yüzey Çevirme)`,
      faceSetup: "FLIP_BOTTOM_SETUP_2",
      requiresOperatorFlip: true,
      operationsCount: setup2.opCount,
      content: setup2.text,
    });
  }

  return programs;
}

/**
 * Generates a BiesseWorks (.CIX) multi-side parametric CNC macro file (`SIDE=0` top, `SIDE=5` bottom/flip, `SIDE=1..4` edges).
 */
export function generateBiesseCixProgram(piece: CncPieceInput): CncProgramFile {
  const LPX = piece.netCutLengthMm ?? piece.lengthMm;
  const LPY = piece.netCutWidthMm ?? piece.widthMm;
  const LPZ = piece.thicknessMm || 18;
  assertValidCncWorkpiece(piece, LPX, LPY, LPZ);
  const safeSlug = `${piece.moduleId}_${piece.partRole}_${piece.id}`.replace(/[^a-zA-Z0-9_-]/g, "_");

  const lines: string[] = [
    "BEGIN ID CID3",
    "  REL= 5.0",
    "END ID",
    "",
    "BEGIN MAINDATA",
    `  LPX=${fmtNum(LPX)}`,
    `  LPY=${fmtNum(LPY)}`,
    `  LPZ=${fmtNum(LPZ)}`,
    '  ORLST="1"',
    "  SIMMETRY=1",
    "  TLCHK=0",
    `  CUSTSTR="${sanitizeCncComment(piece.moduleName + " | " + piece.pieceName)}"`,
    "END MAINDATA",
    "",
  ];

  let opIdx = 1;
  let hasBottomSide = false;

  for (const op of piece.drillingOperations) {
    const { xWork: xVal, yWork: yVal } = resolveCheckedCncHoleCoords(piece, op, LPX, LPY);

    if (isHorizontalEdgeOp(op.face)) {
      const cixSide =
        op.face === "edge_bottom"
          ? 1
          : op.face === "edge_top"
          ? 3
          : op.face === "edge_left" || op.face === "left"
          ? 4
          : 2;
      const edgeCoord = cixSide === 1 || cixSide === 3 ? yVal : xVal;
      lines.push(
        "BEGIN MACRO",
        "  NAME=BH",
        `  PARAM,NAME=ID,VALUE="BH_${opIdx++}"`,
        `  PARAM,NAME=SIDE,VALUE=${cixSide}`,
        '  PARAM,NAME=CRN,VALUE="1"',
        `  PARAM,NAME=X,VALUE=${fmtNum(edgeCoord)}`,
        `  PARAM,NAME=Y,VALUE=${fmtNum(LPZ / 2)}`,
        "  PARAM,NAME=Z,VALUE=0",
        `  PARAM,NAME=DP,VALUE=${fmtNum(op.depth)}`,
        `  PARAM,NAME=DIA,VALUE=${fmtNum(op.diameter)}`,
        "END MACRO",
        ""
      );
    } else {
      const isBottom = isOppositeFaceOp(op.face);
      if (isBottom) hasBottomSide = true;
      const sideCode = isBottom ? 5 : 0;
      const effY = isBottom ? Math.max(0, LPY - yVal) : yVal;
      lines.push(
        "BEGIN MACRO",
        "  NAME=BV",
        `  PARAM,NAME=ID,VALUE="BV_${opIdx++}"`,
        `  PARAM,NAME=SIDE,VALUE=${sideCode}`,
        '  PARAM,NAME=CRN,VALUE="1"',
        `  PARAM,NAME=X,VALUE=${fmtNum(xVal)}`,
        `  PARAM,NAME=Y,VALUE=${fmtNum(effY)}`,
        "  PARAM,NAME=Z,VALUE=0",
        `  PARAM,NAME=DP,VALUE=${fmtNum(Math.min(LPZ + 2, op.depth))}`,
        `  PARAM,NAME=DIA,VALUE=${fmtNum(op.diameter)}`,
        "END MACRO",
        ""
      );
    }
  }

  const { grooves: cixGrooves, pockets: cixCutouts } = resolveCanonicalCncGrooveAndPocketOps(
    piece,
    LPX,
    LPY,
    LPZ
  );

  for (const gr of cixGrooves) {
    lines.push(
      "BEGIN MACRO",
      "  NAME=CUT_G",
      `  PARAM,NAME=ID,VALUE="${sanitizeCncComment(gr.id)}_${opIdx++}"`,
      "  PARAM,NAME=SIDE,VALUE=0",
      '  PARAM,NAME=CRN,VALUE="1"',
      `  PARAM,NAME=X,VALUE=${fmtNum(gr.xStartMm)}`,
      `  PARAM,NAME=Y,VALUE=${fmtNum(gr.yStartMm)}`,
      `  PARAM,NAME=XE,VALUE=${fmtNum(gr.xEndMm)}`,
      `  PARAM,NAME=YE,VALUE=${fmtNum(gr.yEndMm)}`,
      `  PARAM,NAME=DP,VALUE=${fmtNum(gr.depthMm)}`,
      `  PARAM,NAME=TH,VALUE=${fmtNum(gr.widthMm)}`,
      ...(gr.bevelAngleDeg ? [`  PARAM,NAME=AZ,VALUE=${fmtNum(gr.bevelAngleDeg)}`] : []),
      "END MACRO",
      ""
    );
  }

  for (const co of cixCutouts) {
    const cx = Math.max(0, Math.min(LPX, co.centerYMm));
    const cy = Math.max(0, Math.min(LPY, co.centerXMm));
    const dia = co.diameterMm ?? co.widthMm;
    lines.push(
      "BEGIN MACRO",
      "  NAME=POCKET",
      `  PARAM,NAME=ID,VALUE="PKT_${sanitizeCncComment(co.label)}_${opIdx++}"`,
      "  PARAM,NAME=SIDE,VALUE=0",
      '  PARAM,NAME=CRN,VALUE="1"',
      `  PARAM,NAME=X,VALUE=${fmtNum(cx)}`,
      `  PARAM,NAME=Y,VALUE=${fmtNum(cy)}`,
      `  PARAM,NAME=LX,VALUE=${fmtNum(co.shape === "circle" ? dia : co.heightMm)}`,
      `  PARAM,NAME=LY,VALUE=${fmtNum(co.shape === "circle" ? dia : co.widthMm)}`,
      `  PARAM,NAME=DP,VALUE=${fmtNum(co.depthMm ?? LPZ + 2)}`,
      `  PARAM,NAME=RAD,VALUE=${fmtNum(co.shape === "circle" ? dia / 2 : co.cornerRadiusMm ?? 5)}`,
      "END MACRO",
      ""
    );
  }

  if (piece.polygonContourMm && piece.polygonContourMm.length >= 3) {
    const poly = piece.polygonContourMm;
    const [sx, sy] = poly[0];
    lines.push(
      "BEGIN MACRO",
      "  NAME=GEO",
      '  PARAM,NAME=ID,VALUE="POLY_GEO_1"',
      "  PARAM,NAME=SIDE,VALUE=0",
      '  PARAM,NAME=CRN,VALUE="1"',
      "END MACRO",
      "",
      "BEGIN MACRO",
      "  NAME=START_POINT",
      `  PARAM,NAME=X,VALUE=${fmtNum(sy)}`,
      `  PARAM,NAME=Y,VALUE=${fmtNum(sx)}`,
      "END MACRO",
      ""
    );
    for (let vi = 1; vi <= poly.length; vi++) {
      const [vx, vy] = poly[vi % poly.length];
      lines.push(
        "BEGIN MACRO",
        "  NAME=LINE_EP",
        `  PARAM,NAME=XE,VALUE=${fmtNum(vy)}`,
        `  PARAM,NAME=YE,VALUE=${fmtNum(vx)}`,
        "END MACRO",
        ""
      );
    }
    lines.push(
      "BEGIN MACRO",
      "  NAME=ENDPATH",
      "END MACRO",
      "",
      "BEGIN MACRO",
      "  NAME=ROUTG",
      `  PARAM,NAME=ID,VALUE="ROUT_POLY_${opIdx++}"`,
      '  PARAM,NAME=GID,VALUE="POLY_GEO_1"',
      `  PARAM,NAME=DP,VALUE=${fmtNum(LPZ + 1)}`,
      "  PARAM,NAME=DIA,VALUE=12.00",
      "  PARAM,NAME=TRC,VALUE=1",
      "END MACRO",
      ""
    );
  }

  if (piece.kerfBendingMeta && piece.kerfBendingMeta.kerfCount > 0) {
    const km = piece.kerfBendingMeta;
    const slotDepth = Math.min(LPZ - Math.max(1.2, km.skinRemainingMm || 2), km.slotDepthMm || LPZ - 2);
    const startOffset = Math.max(2, km.kerfSpacingMm * 0.5);
    for (let ki = 0; ki < km.kerfCount; ki++) {
      const slotY = Math.min(LPY - 2, startOffset + ki * km.kerfSpacingMm);
      lines.push(
        "BEGIN MACRO",
        "  NAME=CUT_G",
        `  PARAM,NAME=ID,VALUE="KERF_SLOT_${ki + 1}"`,
        "  PARAM,NAME=SIDE,VALUE=0",
        '  PARAM,NAME=CRN,VALUE="1"',
        "  PARAM,NAME=X,VALUE=0",
        `  PARAM,NAME=Y,VALUE=${fmtNum(slotY)}`,
        `  PARAM,NAME=XE,VALUE=${fmtNum(LPX)}`,
        `  PARAM,NAME=YE,VALUE=${fmtNum(slotY)}`,
        `  PARAM,NAME=DP,VALUE=${fmtNum(slotDepth)}`,
        "  PARAM,NAME=TH,VALUE=3.20",
        "END MACRO",
        ""
      );
      opIdx++;
    }
  }

  return {
    fileName: `${safeSlug}.cix`,
    format: "biesse_cix",
    pieceId: piece.id,
    pieceName: piece.pieceName,
    faceSetup: "UNIFIED_MULTI_SIDE",
    requiresOperatorFlip: hasBottomSide,
    operationsCount: opIdx - 1,
    content: lines.join("\r\n"),
  };
}

export function generateProjectCncPostProcessorBundle(pieces: CncPieceInput[]): {
  homagMprFiles: CncProgramFile[];
  biesseCixFiles: CncProgramFile[];
  scmXcsFiles: CncProgramFile[];
  flipRequiredPieceIds: string[];
} {
  const homagMprFiles: CncProgramFile[] = [];
  const biesseCixFiles: CncProgramFile[] = [];
  const scmXcsFiles: CncProgramFile[] = [];
  const flipRequiredPieceIds: string[] = [];

  for (const p of pieces) {
    const mprs = generateHomagMprPrograms(p);
    homagMprFiles.push(...mprs);
    const cix = generateBiesseCixProgram(p);
    biesseCixFiles.push(cix);
    const xcs = generateScmXcsProgram(p);
    scmXcsFiles.push(xcs);
    if (cix.requiresOperatorFlip) {
      flipRequiredPieceIds.push(p.id);
    }
  }

  return { homagMprFiles, biesseCixFiles, scmXcsFiles, flipRequiredPieceIds };
}

/**
 * Generates SCM Maestro (.XCS) CNC macro script with pre-milling offset and G41/G42 tool radius compensation
 * for SCM Morbidelli / Accord 5-axis and nesting machining centers.
 */
export function generateScmXcsProgram(piece: CncPieceInput): CncProgramFile {
  const L = piece.netCutLengthMm ?? piece.lengthMm;
  const B = piece.netCutWidthMm ?? piece.widthMm;
  const D = piece.thicknessMm || 18;
  assertValidCncWorkpiece(piece, L, B, D);
  const safeName = sanitizeCncComment(piece.pieceName || piece.id);
  const lines: string[] = [
    `// Birim Configurator V6.2 — SCM Maestro .XCS Post-Processor`,
    `// Parca: ${safeName} (${piece.id}) | Modul: ${sanitizeCncComment(piece.moduleName)}`,
    `SetMachiningParameters("AD", 1, 10, 0, false);`,
    `CreateFinishedWorkpieceBox("${piece.id}", ${fmtNum(L)}, ${fmtNum(B)}, ${fmtNum(D)});`,
    `SetWorkpieceSetupPosition(0, 0, 0, 0);`,
  ];

  let opCount = 0;
  if (piece.polygonContourMm && piece.polygonContourMm.length >= 3) {
    const poly = piece.polygonContourMm;
    const [sx, sy] = poly[0];
    lines.push(`CreatePolyline("POLY_CONTOUR_${piece.id}", ${fmtNum(sy)}, ${fmtNum(sx)});`);
    for (let vi = 1; vi <= poly.length; vi++) {
      const [vx, vy] = poly[vi % poly.length];
      lines.push(`AddSegmentToPolyline(${fmtNum(vy)}, ${fmtNum(vx)});`);
    }
    lines.push(
      `CreateRoughFinishCut("POLYGON_SIZING_PASS", ${fmtNum(D + 0.5)}, "", TypeOfProcess.GeneralRouting, "E010", "-1", 1, -1, -1, -1, 0);`
    );
    opCount++;
  } else {
    // Standard rectangular perimeter sizing pass with left-hand tool radius compensation (ToolComp = 1 -> G41)
    lines.push(
      `CreatePolyline("PERIM_${piece.id}", 0, 0);`,
      `AddSegmentToPolyline(${fmtNum(L)}, 0);`,
      `AddSegmentToPolyline(${fmtNum(L)}, ${fmtNum(B)});`,
      `AddSegmentToPolyline(0, ${fmtNum(B)});`,
      `AddSegmentToPolyline(0, 0);`,
      `CreateRoughFinishCut("SIZING_PASS", ${fmtNum(D + 0.5)}, "", TypeOfProcess.GeneralRouting, "E010", "-1", 1, -1, -1, -1, 0);`
    );
    opCount++;
  }

  piece.drillingOperations.forEach((op, idx) => {
    const { xWork: scmX, yWork: rawScmY } = resolveCheckedCncHoleCoords(piece, op, L, B);
    if (isHorizontalEdgeOp(op.face)) {
      let edgeX = scmX;
      let edgeY = rawScmY;
      let scmSideFace = 3; // Maestro XCS edge face: 3=X0(bottom), 4=XL(top), 5=Y0(left), 6=YB(right)
      if (op.face === "edge_bottom") {
        edgeX = 0;
        scmSideFace = 3;
      } else if (op.face === "edge_top") {
        edgeX = L;
        scmSideFace = 4;
      } else if (op.face === "edge_left" || op.face === "left") {
        edgeY = 0;
        scmSideFace = 5;
      } else if (op.face === "edge_right" || op.face === "right") {
        edgeY = B;
        scmSideFace = 6;
      }
      const horizDepth = Math.max(6, Math.min(45, op.depth || 22));
      lines.push(
        `CreateDrill("H_DRILL_${idx + 1}", ${fmtNum(edgeX)}, ${fmtNum(edgeY)}, ${fmtNum(horizDepth)}, ${fmtNum(op.diameter)}, "", TypeOfProcess.Drilling, "-1", "-1", ${scmSideFace}, ${fmtNum(D / 2)}, -1, "P");`
      );
    } else {
      const isOpp = isOppositeFaceOp(op.face);
      const effScmY = isOpp ? Math.max(0, B - rawScmY) : rawScmY;
      const sideFlag = isOpp ? 2 : 1;
      lines.push(
        `CreateDrill("V_DRILL_${idx + 1}", ${fmtNum(scmX)}, ${fmtNum(effScmY)}, ${fmtNum(Math.min(D + 2, op.depth))}, ${fmtNum(op.diameter)}, "", TypeOfProcess.Drilling, "-1", "-1", ${sideFlag}, -1, -1, "P");`
      );
    }
    opCount++;
  });

  const { grooves: scmGrooves, pockets: scmPockets } = resolveCanonicalCncGrooveAndPocketOps(piece, L, B, D);
  for (const gr of scmGrooves) {
    const bladeTilt = gr.bevelAngleDeg ? 90 - gr.bevelAngleDeg : 90;
    lines.push(
      `CreateBladeCut("${sanitizeCncComment(gr.comment)}", "GROOVE_SAW", TypeOfProcess.Groove, ${fmtNum(gr.xStartMm)}, ${fmtNum(gr.yStartMm)}, ${fmtNum(gr.xEndMm)}, ${fmtNum(gr.yEndMm)}, ${fmtNum(gr.widthMm)}, ${fmtNum(gr.depthMm)}, ${fmtNum(bladeTilt)}, 0, true);`
    );
    opCount++;
  }

  scmPockets.forEach((co, pIdx) => {
    const cx = Math.max(0, Math.min(L, co.centerYMm));
    const cy = Math.max(0, Math.min(B, co.centerXMm));
    const lx = co.shape === "circle" ? (co.diameterMm ?? co.widthMm) : co.heightMm;
    const ly = co.shape === "circle" ? (co.diameterMm ?? co.widthMm) : co.widthMm;
    const x0 = Math.max(0, cx - lx / 2);
    const y0 = Math.max(0, cy - ly / 2);
    const x1 = Math.min(L, cx + lx / 2);
    const y1 = Math.min(B, cy + ly / 2);
    const polyId = `PKT_${pIdx + 1}_${sanitizeCncComment(co.label).replace(/\s+/g, "_")}`;
    lines.push(
      `CreatePolyline("${polyId}", ${fmtNum(x0)}, ${fmtNum(y0)});`,
      `AddSegmentToPolyline(${fmtNum(x1)}, ${fmtNum(y0)});`,
      `AddSegmentToPolyline(${fmtNum(x1)}, ${fmtNum(y1)});`,
      `AddSegmentToPolyline(${fmtNum(x0)}, ${fmtNum(y1)});`,
      `AddSegmentToPolyline(${fmtNum(x0)}, ${fmtNum(y0)});`,
      `CreateRoughFinishCut("${polyId}_CUT", ${fmtNum(co.depthMm ?? D + 1.0)}, "", TypeOfProcess.GeneralRouting, "E010", "-1", 2, -1, -1, -1, 0);`
    );
    opCount++;
  });

  if (piece.kerfBendingMeta && piece.kerfBendingMeta.kerfCount > 0) {
    const km = piece.kerfBendingMeta;
    const slotDepth = Math.min(D - Math.max(1.2, km.skinRemainingMm || 2), km.slotDepthMm || D - 2);
    const startOffset = Math.max(2, km.kerfSpacingMm * 0.5);
    for (let ki = 0; ki < km.kerfCount; ki++) {
      const slotPos = Math.min(B - 2, startOffset + ki * km.kerfSpacingMm);
      lines.push(
        `CreateBladeCut("KERF_SLOT_${ki + 1}", "KERF_SAW_3_2MM", TypeOfProcess.Groove, 0, ${fmtNum(slotPos)}, ${fmtNum(L)}, ${fmtNum(slotPos)}, 3.2, ${fmtNum(slotDepth)}, 90, 0, true);`
      );
      opCount++;
    }
  }

  return {
    fileName: `${piece.id}_SCM_MAESTRO.xcs`,
    format: "scm_xcs",
    pieceId: piece.id,
    pieceName: piece.pieceName,
    faceSetup: "UNIFIED_MULTI_SIDE",
    requiresOperatorFlip: piece.drillingOperations.some((op) => isOppositeFaceOp(op.face)),
    operationsCount: opCount,
    content: lines.join("\n"),
  };
}

