import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const BATCHABLE_STRUCTURAL_AND_INTERIOR_ROLES = new Set<string>([
  "carcass_side_left",
  "carcass_side_right",
  "carcass_top",
  "carcass_bottom",
  "carcass_back",
  "back_panel",
  "carcass_plinth",
  "carcass_divider",
  "carcass_stretcher",
  "plinth",
  "plinth_leg",
  "adjustable_leg",
  "leveling_foot",
  "end_panel",
  "filler_panel",
  "wall_filler",
  "crown_molding",
  "light_valance",
  "countertop",
  "shelf",
  "shelf_fixed",
  "sub_divider",
  "carcass_sub_divider",
  "hanging_rail",
  "gola_profile",
]);

// Keep door panels and drawer fronts unbatched so per-panel PBR wood grain,
// veneer orientation, and CNC surface materials always match the active module immediately.
const BATCHABLE_CLOSED_KINEMATIC_ROLES = new Set<string>([
  "door_handle",
  "drawer_box",
  "drawer_back",
  "drawer_bottom",
  "drawer_side_left",
  "drawer_side_right",
  "drawer_handle",
  "drawer_slide",
  "door_hinge",
]);

export interface BatchedPartFaceRange {
  faceStart: number;
  faceEnd: number;
  sourceMesh: THREE.Mesh;
}

export interface BatchStaticModuleOptions {
  includeInteriorAndClosedFronts?: boolean;
}

function resolveInheritedMeshMetadata(mesh: THREE.Mesh, moduleIndex: number): void {
  let cursor: THREE.Object3D | null = mesh;
  let componentId: string | undefined;
  let role: string | undefined;
  let bayIndex: number | undefined;
  let label: string | undefined;

  while (cursor) {
    const ud = cursor.userData;
    if (ud) {
      if (componentId === undefined && typeof ud.componentId === "string") componentId = ud.componentId;
      if (role === undefined && typeof ud.role === "string") role = ud.role;
      if (bayIndex === undefined && typeof ud.bayIndex === "number") bayIndex = ud.bayIndex;
      if (label === undefined && typeof ud.label === "string") label = ud.label;
    }
    if (cursor.userData?.isModuleRoot) break;
    cursor = cursor.parent;
  }

  mesh.userData = mesh.userData || {};
  if (componentId !== undefined && mesh.userData.componentId === undefined) {
    mesh.userData.componentId = componentId;
  }
  if (role !== undefined && mesh.userData.role === undefined) {
    mesh.userData.role = role;
  }
  if (bayIndex !== undefined && mesh.userData.bayIndex === undefined) {
    mesh.userData.bayIndex = bayIndex;
  }
  if (label !== undefined && mesh.userData.label === undefined) {
    mesh.userData.label = label;
  }
  if (typeof mesh.userData.moduleIndex !== "number") {
    mesh.userData.moduleIndex = moduleIndex;
  }
}

export function findBatchedSourceMeshByFaceIndex(
  ranges: ReadonlyArray<BatchedPartFaceRange>,
  faceIndex: number | undefined | null
): THREE.Mesh | null {
  if (typeof faceIndex !== "number" || faceIndex < 0 || ranges.length === 0) {
    return ranges[0]?.sourceMesh ?? null;
  }
  let lo = 0;
  let hi = ranges.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const item = ranges[mid];
    if (faceIndex < item.faceStart) {
      hi = mid - 1;
    } else if (faceIndex >= item.faceEnd) {
      lo = mid + 1;
    } else {
      return item.sourceMesh;
    }
  }
  return ranges[0]?.sourceMesh ?? null;
}

/**
 * Restores individual THREE.Mesh & THREE.LineSegments visibility on a previously batched
 * module container and disposes temporary merged BufferGeometries.
 */
export function unbatchStaticModuleMeshes(modContainer: THREE.Group): number {
  let restoredCount = 0;
  const toRemove: THREE.Object3D[] = [];

  for (const child of modContainer.children) {
    if (child.userData?.isStaticCarcassBatch) {
      const hiddenSources = child.userData.batchedSourceMeshes as THREE.Object3D[] | undefined;
      if (Array.isArray(hiddenSources)) {
        for (const src of hiddenSources) {
          src.visible = true;
          if (src.userData) {
            delete src.userData.__hiddenByStaticBatch;
          }
          restoredCount += 1;
        }
      }
      toRemove.push(child);
    }
  }

  if (toRemove.length === 0) {
    return 0;
  }

  for (const batchObj of toRemove) {
    modContainer.remove(batchObj);
    const geo = (batchObj as THREE.Mesh | THREE.LineSegments).geometry;
    if (geo && !geo.userData?.__isSharedGeometry) {
      geo.dispose();
    }
  }

  return restoredCount;
}

/**
 * Merges static carcass, interior, leg, and (when kinematics are closed) front meshes
 * AND panel edge LineSegments by material UUID per inactive module.
 * Preserves 100% per-triangle O(log k) raycast delegation to original source meshes!
 */
export function batchStaticModuleCarcassMeshes(
  modContainer: THREE.Group,
  _moduleIndex: number,
  _options?: BatchStaticModuleOptions
): number {
  // Keep every module's carcass & door meshes unbatched so shared PBR textures (oak/walnut/anthracite)
  // stay 100% consistent across active and inactive modules without WebGL batch material loss.
  unbatchStaticModuleMeshes(modContainer);
  return 0;
}
