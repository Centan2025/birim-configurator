import { ModuleInstance } from "@birim/core";
import { ComponentGeometry } from "../types";

export interface StructuralObstacleNotchLike {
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

/**
 * Builds a 2D [x, z] polygon contour for a horizontal panel (width cw, depth cd)
 * notched around a rear-left, rear-right, or mid-rear column/protrusion.
 */
function buildHorizontalColumnNotchContour(
  cw: number,
  cd: number,
  nx1: number,
  nx2: number,
  nz2: number
): [number, number][] | undefined {
  const x1 = Math.max(0, Math.min(cw, Math.round(nx1)));
  const x2 = Math.max(0, Math.min(cw, Math.round(nx2)));
  const z2 = Math.max(10, Math.min(cd - 40, Math.round(nz2)));
  if (x2 - x1 < 10 || z2 < 10 || z2 >= cd - 40) return undefined;

  // Rear-left corner notch
  if (x1 <= 15 && x2 < cw - 20) {
    return [
      [x2, 0],
      [cw, 0],
      [cw, cd],
      [0, cd],
      [0, z2],
      [x2, z2],
    ];
  }
  // Rear-right corner notch
  if (x2 >= cw - 15 && x1 > 20) {
    return [
      [0, 0],
      [x1, 0],
      [x1, z2],
      [cw, z2],
      [cw, cd],
      [0, cd],
    ];
  }
  // Mid-rear U-notch
  if (x1 > 15 && x2 < cw - 15) {
    return [
      [0, 0],
      [x1, 0],
      [x1, z2],
      [x2, z2],
      [x2, 0],
      [cw, 0],
      [cw, cd],
      [0, cd],
    ];
  }
  return undefined;
}

/**
 * Builds a 2D [z, y] polygon contour for a vertical side/divider panel (depth cd, height ch)
 * notched at its top-rear or top-front corner around an overhead ceiling beam.
 */
function buildSideBeamNotchContour(
  cd: number,
  ch: number,
  nz1: number,
  nz2: number,
  ny1: number
): [number, number][] | undefined {
  const z1 = Math.max(0, Math.min(cd, Math.round(nz1)));
  const z2 = Math.max(0, Math.min(cd, Math.round(nz2)));
  const yCut = Math.max(120, Math.min(ch - 15, Math.round(ny1)));
  if (z2 - z1 < 10 || yCut >= ch - 15) return undefined;

  // Top-rear corner beam notch (most common: beam along rear wall)
  if (z1 <= 20 && z2 < cd - 40) {
    return [
      [0, 0],
      [cd, 0],
      [cd, ch],
      [z2, ch],
      [z2, yCut],
      [0, yCut],
    ];
  }
  // Top-front corner beam notch
  if (z2 >= cd - 20 && z1 > 40) {
    return [
      [0, 0],
      [cd, 0],
      [cd, yCut],
      [z1, yCut],
      [z1, ch],
      [0, ch],
    ];
  }
  return undefined;
}

/**
 * Applies true 3D + CNC + BOM notching to cabinet components when a module intersects
 * wall columns (`column`, `protrusion`) or overhead ceiling beams (`beam`).
 */
/**
 * Builds a 2D [x, y] polygon contour for a vertical X-Y panel (back panel or front door, width cw, height ch)
 * notched at its top-left, top-right, or top-mid around an overhead ceiling beam.
 */
function buildFrontOrBackBeamNotchContour(
  cw: number,
  ch: number,
  nx1: number,
  nx2: number,
  ny1: number
): [number, number][] | undefined {
  const x1 = Math.max(0, Math.min(cw, Math.round(nx1)));
  const x2 = Math.max(0, Math.min(cw, Math.round(nx2)));
  const yCut = Math.max(120, Math.min(ch - 15, Math.round(ny1)));
  if (x2 - x1 < 10 || yCut >= ch - 15) return undefined;

  // Top-left corner beam notch
  if (x1 <= 20 && x2 < cw - 30) {
    return [
      [0, 0],
      [cw, 0],
      [cw, ch],
      [x2, ch],
      [x2, yCut],
      [0, yCut],
    ];
  }
  // Top-right corner beam notch
  if (x2 >= cw - 20 && x1 > 30) {
    return [
      [0, 0],
      [cw, 0],
      [cw, yCut],
      [x1, yCut],
      [x1, ch],
      [0, ch],
    ];
  }
  // Top-mid U-notch
  if (x1 > 20 && x2 < cw - 20) {
    return [
      [0, 0],
      [cw, 0],
      [cw, ch],
      [x2, ch],
      [x2, yCut],
      [x1, yCut],
      [x1, ch],
      [0, ch],
    ];
  }
  return undefined;
}

export function applyStructuralObstacleNotchesToComponents(
  components: ComponentGeometry[],
  module: ModuleInstance,
  panelT: number,
  bodyMatId: string
): void {
  const rawNotches = (
    module.carcass as unknown as { structuralNotches?: StructuralObstacleNotchLike[] }
  )?.structuralNotches;
  if (!Array.isArray(rawNotches) || rawNotches.length === 0) return;

  const W = module.dimensions.width;
  const H = module.dimensions.height;
  const D = module.dimensions.depth;
  const T = Math.max(12, panelT || module.carcass.panelThickness || 18);

  const extraComponents: ComponentGeometry[] = [];
  const removeIds = new Set<string>();

  for (let nIdx = 0; nIdx < rawNotches.length; nIdx++) {
    const n = rawNotches[nIdx];
    const lx1 = Math.max(0, Math.min(W, n.localMinX));
    const lx2 = Math.max(0, Math.min(W, n.localMaxX));
    const ly1 = Math.max(0, Math.min(H, n.localMinY));
    const ly2 = Math.max(0, Math.min(H, n.localMaxY));
    const lz1 = Math.max(0, Math.min(D, n.localMinZ));
    const lz2 = Math.max(0, Math.min(D, n.localMaxZ));

    const ovW = lx2 - lx1;
    const ovH = ly2 - ly1;
    const ovD = lz2 - lz1;
    if (ovW < 8 || ovH < 8 || ovD < 8) continue;

    const isBeam =
      n.obstacleType === "beam" ||
      (ly2 >= H - 25 && ly1 > Math.max(400, H * 0.45));

    if (isBeam) {
      // =========================================================================
      // CASE 1: OVERHEAD CEILING BEAM NOTCHING (Kiriş Kertmesi)
      // =========================================================================
      const beamBottomY = Math.max(450, Math.min(H - 20, Math.floor(ly1)));
      const isRearBeam = lz1 <= 25 && lz2 < D - 70;
      const isFrontBeam = lz2 >= D - 25 && lz1 > 70;
      const isFullDepthBeam = !isRearBeam && !isFrontBeam;

      for (const comp of components) {
        if (removeIds.has(comp.id)) continue;
        const cx1 = comp.position.x;
        const cx2 = cx1 + comp.dimensions.width;
        const cy1 = comp.position.y;
        const cy2 = cy1 + comp.dimensions.height;
        const cz1 = comp.position.z;
        const cz2 = cz1 + comp.dimensions.depth;

        const hitsX = cx1 < lx2 - 1 && cx2 > lx1 + 1;
        const hitsY = cy1 < ly2 - 1 && cy2 > beamBottomY + 1;
        const hitsZ = cz1 < lz2 - 1 && cz2 > lz1 + 1;
        if (!hitsX || !hitsY || !hitsZ) continue;

        // 1a. Side panels & vertical dividers -> L-notched top corner contour around beam
        if (
          comp.role === "carcass_side_left" ||
          comp.role === "carcass_side_right" ||
          comp.role === "carcass_divider" ||
          comp.role === "carcass_sub_divider"
        ) {
          if (isFullDepthBeam) {
            const newH = Math.max(120, Math.floor(beamBottomY - cy1));
            comp.dimensions = { ...comp.dimensions, height: newH };
            comp.polygonContourMm = undefined;
          } else {
            const contour = buildSideBeamNotchContour(
              comp.dimensions.depth,
              comp.dimensions.height,
              lz1 - cz1,
              lz2 - cz1,
              beamBottomY - cy1
            );
            if (contour) {
              comp.polygonContourMm = contour;
              comp.thicknessAxis = "x";
              comp.cncBlankOverride = {
                lengthMm: Math.round(comp.dimensions.height),
                widthMm: Math.round(comp.dimensions.depth),
                notchWidthMm: Math.round(ovD),
                notchDepthMm: Math.round(Math.max(10, cy2 - beamBottomY)),
              };
            }
          }
          continue;
        }

        // 1b. Top panel -> L-notch partial rear beam, or step forward/down + add lowered beam-underside top & vertical riser
        if (comp.role === "carcass_top") {
          const underY = Math.max(T, beamBottomY - T);
          const riserH = Math.max(20, Math.round(cy2 - beamBottomY));
          if (isRearBeam) {
            const coversFullW = lx1 <= cx1 + 25 && lx2 >= cx2 - 25;
            const stepW = Math.max(40, Math.round(Math.min(cx2, lx2) - Math.max(cx1, lx1)));
            const stepX = Math.max(cx1, lx1);
            if (coversFullW) {
              const frontD = Math.max(60, Math.round(cz2 - lz2));
              comp.position = { ...comp.position, z: lz2 };
              comp.dimensions = { ...comp.dimensions, depth: frontD };
            } else {
              const topContour = buildHorizontalColumnNotchContour(
                comp.dimensions.width,
                comp.dimensions.depth,
                lx1 - cx1,
                lx2 - cx1,
                lz2 - cz1
              );
              if (topContour) {
                comp.polygonContourMm = topContour;
                comp.thicknessAxis = "y";
              }
            }
            extraComponents.push(
              {
                id: `${module.id}_beam_step_top_${nIdx}`,
                role: "carcass_top",
                label: `Kiriş Altı Kademeli Üst Tabla (${n.obstacleName})`,
                dimensions: { width: stepW, height: T, depth: Math.max(40, Math.round(lz2 - cz1)) },
                position: { x: stepX, y: underY, z: cz1 },
                materialId: bodyMatId,
                isManufacturablePanel: true,
                thicknessAxis: "y",
              },
              {
                id: `${module.id}_beam_step_riser_${nIdx}`,
                role: "carcass_back",
                label: `Kiriş Kademesi Alın Kapatma (${n.obstacleName})`,
                dimensions: { width: stepW, height: riserH, depth: T },
                position: { x: stepX, y: beamBottomY, z: lz2 },
                materialId: bodyMatId,
                isManufacturablePanel: true,
                thicknessAxis: "z",
              }
            );
          } else if (isFullDepthBeam) {
            // Drop top panel under full-depth beam if beam covers whole width; else notch X + vertical cheek
            if (lx1 <= cx1 + 20 && lx2 >= cx2 - 20) {
              comp.position = { ...comp.position, y: underY };
            } else if (lx1 <= cx1 + 20) {
              const trimW = Math.round(lx2 - cx1);
              comp.position = { ...comp.position, x: lx2 };
              comp.dimensions = { ...comp.dimensions, width: Math.max(40, comp.dimensions.width - trimW) };
              extraComponents.push(
                {
                  id: `${module.id}_beam_step_top_l_${nIdx}`,
                  role: "carcass_top",
                  label: `Kiriş Altı Üst Tabla (${n.obstacleName})`,
                  dimensions: { width: Math.max(40, trimW), height: T, depth: comp.dimensions.depth },
                  position: { x: cx1, y: underY, z: cz1 },
                  materialId: bodyMatId,
                  isManufacturablePanel: true,
                  thicknessAxis: "y",
                },
                {
                  id: `${module.id}_beam_step_cheek_l_${nIdx}`,
                  role: "carcass_divider",
                  label: `Kiriş Kademesi Yan Kapatma (${n.obstacleName})`,
                  dimensions: { width: T, height: riserH, depth: comp.dimensions.depth },
                  position: { x: lx2, y: beamBottomY, z: cz1 },
                  materialId: bodyMatId,
                  isManufacturablePanel: true,
                  thicknessAxis: "x",
                }
              );
            } else if (lx2 >= cx2 - 20) {
              const trimW = Math.round(cx2 - lx1);
              comp.dimensions = { ...comp.dimensions, width: Math.max(40, comp.dimensions.width - trimW) };
              extraComponents.push(
                {
                  id: `${module.id}_beam_step_top_r_${nIdx}`,
                  role: "carcass_top",
                  label: `Kiriş Altı Üst Tabla (${n.obstacleName})`,
                  dimensions: { width: Math.max(40, trimW), height: T, depth: comp.dimensions.depth },
                  position: { x: lx1, y: underY, z: cz1 },
                  materialId: bodyMatId,
                  isManufacturablePanel: true,
                  thicknessAxis: "y",
                },
                {
                  id: `${module.id}_beam_step_cheek_r_${nIdx}`,
                  role: "carcass_divider",
                  label: `Kiriş Kademesi Yan Kapatma (${n.obstacleName})`,
                  dimensions: { width: T, height: riserH, depth: comp.dimensions.depth },
                  position: { x: Math.max(0, lx1 - T), y: beamBottomY, z: cz1 },
                  materialId: bodyMatId,
                  isManufacturablePanel: true,
                  thicknessAxis: "x",
                }
              );
            }
          }
          continue;
        }

        // 1c. Back panel -> L-notch corner for partial-width beams, or trim full height underneath wide beams
        if (comp.role === "carcass_back") {
          const backContour = buildFrontOrBackBeamNotchContour(
            comp.dimensions.width,
            comp.dimensions.height,
            lx1 - cx1,
            lx2 - cx1,
            beamBottomY - cy1
          );
          if (backContour) {
            comp.polygonContourMm = backContour;
            comp.thicknessAxis = "z";
          } else {
            const newH = Math.max(80, Math.floor(beamBottomY - T - cy1));
            if (newH < comp.dimensions.height) {
              comp.dimensions = { ...comp.dimensions, height: newH };
            }
          }
          continue;
        }

        // 1f. Front doors & sliding doors -> trim height or CNC L-notch around front/full-depth ceiling beams!
        if (
          comp.role === "door_left" ||
          comp.role === "door_right" ||
          comp.role === "door_sliding" ||
          comp.role === "drawer_front"
        ) {
          const safeDoorTopY = beamBottomY - 4;
          if (lx1 <= cx1 + 15 && lx2 >= cx2 - 15) {
            const newH = Math.max(120, Math.floor(safeDoorTopY - cy1));
            if (newH < comp.dimensions.height) {
              comp.dimensions = { ...comp.dimensions, height: newH };
              comp.polygonContourMm = undefined;
            }
          } else {
            const doorContour = buildFrontOrBackBeamNotchContour(
              comp.dimensions.width,
              comp.dimensions.height,
              lx1 - cx1,
              lx2 - cx1,
              safeDoorTopY - cy1
            );
            if (doorContour) {
              comp.polygonContourMm = doorContour;
              comp.thicknessAxis = "z";
            }
          }
          continue;
        }

        // 1d. Shelves overlapping beam -> step rear edge forward or drop below beam
        if (comp.role === "shelf") {
          if (isRearBeam && cz2 - lz2 >= 180) {
            comp.position = { ...comp.position, z: lz2 };
            comp.dimensions = { ...comp.dimensions, depth: Math.round(cz2 - lz2) };
          } else {
            comp.position = { ...comp.position, y: Math.max(200, beamBottomY - T - 35) };
          }
          continue;
        }

        // 1e. Hanging rails colliding with beam -> lower cleanly underneath beam
        if (comp.role === "hanging_rail") {
          const safeRailY = Math.max(450, beamBottomY - T - 70);
          if (comp.position.y > safeRailY) {
            comp.position = { ...comp.position, y: safeRailY };
            comp.supportStemHeightMm = Math.max(0, Math.round(beamBottomY - T - (safeRailY + 12.5)));
          }
          continue;
        }

        // 1g. End panels overlapping beam -> notch or shorten just like side panels
        if (comp.role === "end_panel") {
          if (isFullDepthBeam) {
            comp.dimensions = { ...comp.dimensions, height: Math.max(120, Math.floor(beamBottomY - cy1)) };
            comp.polygonContourMm = undefined;
          } else {
            const epContour = buildSideBeamNotchContour(
              comp.dimensions.depth,
              comp.dimensions.height,
              lz1 - cz1,
              lz2 - cz1,
              beamBottomY - cy1
            );
            if (epContour) {
              comp.polygonContourMm = epContour;
              comp.thicknessAxis = "x";
            }
          }
          continue;
        }

        // 1h. Remove floating brackets, hangers, pins & non-panel hardware inside beam cutout
        if (
          !comp.isManufacturablePanel ||
          comp.role === "special_fitting" ||
          comp.role === "door_hinge" ||
          comp.role === "led_strip"
        ) {
          removeIds.add(comp.id);
          continue;
        }
      }
    } else {
      // =========================================================================
      // CASE 2: VERTICAL WALL COLUMN / PROTRUSION NOTCHING (Kolon Kertmesi)
      // =========================================================================
      const notchDepth = Math.min(D - 120, Math.max(20, Math.round(lz2)));
      const isLeftCorner = lx1 <= 25 && lx2 < W - 40;
      const isRightCorner = lx2 >= W - 25 && lx1 > 40;
      const isMidColumn = !isLeftCorner && !isRightCorner && lx1 > 20 && lx2 < W - 20;

      for (const comp of components) {
        if (removeIds.has(comp.id)) continue;
        const cx1 = comp.position.x;
        const cx2 = cx1 + comp.dimensions.width;
        const cy1 = comp.position.y;
        const cy2 = cy1 + comp.dimensions.height;
        const cz1 = comp.position.z;
        const cz2 = cz1 + comp.dimensions.depth;

        const hitsX = cx1 < lx2 - 1 && cx2 > lx1 + 1;
        const hitsY = cy1 < ly2 - 1 && cy2 > ly1 + 1;
        const hitsZ = cz1 < notchDepth - 1 && cz2 > lz1 + 1;
        if (!hitsX || !hitsY || !hitsZ) continue;

        // 2a. Horizontal panels (top, bottom, shelves) -> true L-notch or U-notch 2D CNC polygon!
        if (
          comp.role === "carcass_top" ||
          comp.role === "carcass_bottom" ||
          comp.role === "shelf"
        ) {
          const contour = buildHorizontalColumnNotchContour(
            comp.dimensions.width,
            comp.dimensions.depth,
            lx1 - cx1,
            lx2 - cx1,
            notchDepth - cz1
          );
          if (contour) {
            comp.polygonContourMm = contour;
            comp.thicknessAxis = "y";
            comp.cncBlankOverride = {
              lengthMm: Math.round(comp.dimensions.width),
              widthMm: Math.round(comp.dimensions.depth),
              notchWidthMm: Math.round(Math.min(cx2, lx2) - Math.max(cx1, lx1)),
              notchDepthMm: Math.round(Math.max(10, notchDepth - cz1)),
            };
          } else if (cz2 - notchDepth >= 120) {
            // Column spans full panel width -> step panel rear edge forward
            comp.position = { ...comp.position, z: notchDepth };
            comp.dimensions = { ...comp.dimensions, depth: Math.round(cz2 - notchDepth) };
          }
          continue;
        }

        // 2b. Side panels, end panels & vertical dividers intersecting the column -> step rear edge forward past column
        if (
          comp.role === "carcass_side_left" ||
          comp.role === "carcass_side_right" ||
          comp.role === "end_panel" ||
          comp.role === "carcass_divider" ||
          comp.role === "carcass_sub_divider"
        ) {
          const newD = Math.max(100, Math.round(cz2 - notchDepth));
          comp.position = { ...comp.position, z: notchDepth };
          comp.dimensions = { ...comp.dimensions, depth: newD };
          continue;
        }

        // 2c. Back panel -> trim/split cleanly outside column + build 100% FLUSH 18 mm L-boxing / U-boxing (outer faces strictly on x=lx1/lx2 & z=notchDepth so zero overhang step!)
        if (comp.role === "carcass_back") {
          const backT = Math.max(4, comp.dimensions.depth);
          const plinthH = module.carcass.plinthHeight ?? 80;
          const boxBottomY = Math.max(cy1, plinthH + T);
          const boxTopY = Math.min(cy2, H - T);
          const boxH = Math.max(80, Math.round(boxTopY - boxBottomY));
          const cheekD = Math.max(20, Math.round(notchDepth));

          if (isLeftCorner) {
            const cutW = Math.max(0, Math.round(lx2 + T - cx1));
            if (comp.dimensions.width - cutW >= 40) {
              comp.position = { ...comp.position, x: lx2 + T };
              comp.dimensions = { ...comp.dimensions, width: comp.dimensions.width - cutW };
              extraComponents.push(
                {
                  id: `${module.id}_col_u_front_${nIdx}`,
                  role: "carcass_divider",
                  label: `Kolon L-Kapama Ön Paneli (${n.obstacleName})`,
                  dimensions: { width: Math.max(20, Math.round(lx2)), height: boxH, depth: T },
                  position: { x: T, y: boxBottomY, z: notchDepth },
                  materialId: bodyMatId,
                  isManufacturablePanel: true,
                  thicknessAxis: "z",
                },
                {
                  id: `${module.id}_col_u_right_${nIdx}`,
                  role: "carcass_divider",
                  label: `Kolon L-Kapama Yan Paneli (${n.obstacleName})`,
                  dimensions: { width: T, height: boxH, depth: cheekD },
                  position: { x: lx2, y: boxBottomY, z: 0 },
                  materialId: bodyMatId,
                  isManufacturablePanel: true,
                  thicknessAxis: "x",
                }
              );
            }
          } else if (isRightCorner) {
            const cutW = Math.max(0, Math.round(cx2 - (lx1 - T)));
            if (comp.dimensions.width - cutW >= 40) {
              comp.dimensions = { ...comp.dimensions, width: comp.dimensions.width - cutW };
              extraComponents.push(
                {
                  id: `${module.id}_col_u_front_${nIdx}`,
                  role: "carcass_divider",
                  label: `Kolon L-Kapama Ön Paneli (${n.obstacleName})`,
                  dimensions: { width: Math.max(20, Math.round(W - T - (lx1 - T))), height: boxH, depth: T },
                  position: { x: Math.max(T, lx1 - T), y: boxBottomY, z: notchDepth },
                  materialId: bodyMatId,
                  isManufacturablePanel: true,
                  thicknessAxis: "z",
                },
                {
                  id: `${module.id}_col_u_left_${nIdx}`,
                  role: "carcass_divider",
                  label: `Kolon L-Kapama Yan Paneli (${n.obstacleName})`,
                  dimensions: { width: T, height: boxH, depth: cheekD },
                  position: { x: Math.max(T, lx1 - T), y: boxBottomY, z: 0 },
                  materialId: bodyMatId,
                  isManufacturablePanel: true,
                  thicknessAxis: "x",
                }
              );
            }
          } else if (isMidColumn) {
            const leftW = Math.round(lx1 - T - cx1);
            const rightW = Math.round(cx2 - (lx2 + T));
            if (leftW >= 40 && rightW >= 40) {
              comp.dimensions = { ...comp.dimensions, width: leftW };
              const uFrontW = Math.max(20, Math.round(lx2 - lx1 + 2 * T));
              extraComponents.push(
                {
                  id: `${comp.id}_right_split_${nIdx}`,
                  role: "carcass_back",
                  label: `${comp.label} (Sağ Bölüm)`,
                  dimensions: { width: rightW, height: comp.dimensions.height, depth: backT },
                  position: { x: lx2 + T, y: cy1, z: cz1 },
                  materialId: comp.materialId,
                  isManufacturablePanel: true,
                  thicknessAxis: "z",
                },
                {
                  id: `${module.id}_col_u_left_${nIdx}`,
                  role: "carcass_divider",
                  label: `Kolon U-Kapama Sol Yan (${n.obstacleName})`,
                  dimensions: { width: T, height: boxH, depth: cheekD },
                  position: { x: Math.max(T, lx1 - T), y: boxBottomY, z: 0 },
                  materialId: bodyMatId,
                  isManufacturablePanel: true,
                  thicknessAxis: "x",
                },
                {
                  id: `${module.id}_col_u_front_${nIdx}`,
                  role: "carcass_divider",
                  label: `Kolon U-Kapama Ön Yüz (${n.obstacleName})`,
                  dimensions: { width: uFrontW, height: boxH, depth: T },
                  position: { x: Math.max(T, lx1 - T), y: boxBottomY, z: notchDepth },
                  materialId: bodyMatId,
                  isManufacturablePanel: true,
                  thicknessAxis: "z",
                },
                {
                  id: `${module.id}_col_u_right_${nIdx}`,
                  role: "carcass_divider",
                  label: `Kolon U-Kapama Sağ Yan (${n.obstacleName})`,
                  dimensions: { width: T, height: boxH, depth: cheekD },
                  position: { x: lx2, y: boxBottomY, z: 0 },
                  materialId: bodyMatId,
                  isManufacturablePanel: true,
                  thicknessAxis: "x",
                }
              );
            }
          }
          continue;
        }

        // 2d. Drawers overlapping the column -> step back drawer box & runner depth cleanly in front of column + L-kapama thickness
        if (
          comp.role === "drawer_box" ||
          comp.role === "drawer_side_left" ||
          comp.role === "drawer_side_right" ||
          comp.role === "drawer_bottom" ||
          comp.role === "drawer_slide"
        ) {
          const safeFrontZ = notchDepth + T + 12;
          if (cz1 < safeFrontZ && cz2 - safeFrontZ >= 160) {
            comp.position = { ...comp.position, z: safeFrontZ };
            comp.dimensions = { ...comp.dimensions, depth: Math.round(cz2 - safeFrontZ) };
          }
          continue;
        }
        if (comp.role === "drawer_back") {
          const safeFrontZ = notchDepth + T + 12;
          if (cz1 < safeFrontZ) {
            comp.position = { ...comp.position, z: safeFrontZ };
          }
          continue;
        }

        // 2e. Hanging rail colliding with column -> shift forward into clear front zone
        if (comp.role === "hanging_rail") {
          const clearZ = Math.min(D - 45, Math.max(cz1, notchDepth + T + 30));
          comp.position = { ...comp.position, z: clearZ };
          continue;
        }

        // 2f. Plinth pieces inside column notch -> trim or remove cleanly
        if (comp.role === "plinth") {
          if (comp.dimensions.width > comp.dimensions.depth) {
            if (isLeftCorner && cx2 > lx2 + 40) {
              const trim = Math.round(lx2 - cx1);
              if (trim > 0) {
                comp.position = { ...comp.position, x: lx2 };
                comp.dimensions = { ...comp.dimensions, width: comp.dimensions.width - trim };
              }
            } else if (isRightCorner && cx1 < lx1 - 40) {
              comp.dimensions = { ...comp.dimensions, width: Math.max(40, Math.round(lx1 - cx1)) };
            } else {
              removeIds.add(comp.id);
            }
          } else if (cz2 > notchDepth + 40) {
            comp.position = { ...comp.position, z: notchDepth };
            comp.dimensions = { ...comp.dimensions, depth: Math.round(cz2 - notchDepth) };
          } else {
            removeIds.add(comp.id);
          }
          continue;
        }

        // 2g. Remove ALL floating brackets, wall hangers, anti-tip L-brackets, shelf pins & non-panel hardware inside the column notch!
        if (
          !comp.isManufacturablePanel ||
          comp.role === "special_fitting" ||
          comp.role === "door_hinge" ||
          comp.role === "led_strip"
        ) {
          removeIds.add(comp.id);
          continue;
        }
      }

      // 2h. Extra cleanup pass (15mm proximity margin) so wall-mount L-brackets / shelf pins mounted right on the cut edge never poke into the empty column notch
      for (const comp of components) {
        if (removeIds.has(comp.id)) continue;
        if (
          comp.isManufacturablePanel &&
          comp.role !== "special_fitting" &&
          comp.role !== "led_strip"
        ) {
          continue;
        }
        const cx1 = comp.position.x;
        const cx2 = cx1 + comp.dimensions.width;
        const cy1 = comp.position.y;
        const cy2 = cy1 + comp.dimensions.height;
        const cz1 = comp.position.z;
        const cz2 = cz1 + comp.dimensions.depth;
        if (
          cx1 < lx2 + 15 &&
          cx2 > lx1 - 15 &&
          cy1 < ly2 + 15 &&
          cy2 > ly1 - 15 &&
          cz1 < notchDepth + 15 &&
          cz2 > lz1 - 15
        ) {
          removeIds.add(comp.id);
        }
      }
    }
  }

  if (removeIds.size > 0) {
    for (let i = components.length - 1; i >= 0; i--) {
      if (removeIds.has(components[i].id)) {
        components.splice(i, 1);
      }
    }
  }
  if (extraComponents.length > 0) {
    components.push(...extraComponents);
  }
}
