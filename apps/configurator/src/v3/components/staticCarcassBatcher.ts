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

const BATCHABLE_CLOSED_KINEMATIC_ROLES = new Set<string>([
  "door_left",
  "door_right",
  "door_single",
  "door_sliding",
  "door_lift",
  "door_handle",
  "drawer_front",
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
  moduleIndex: number,
  options?: BatchStaticModuleOptions
): number {
  unbatchStaticModuleMeshes(modContainer);

  const includeClosedFronts = options?.includeInteriorAndClosedFronts !== false;
  modContainer.updateMatrixWorld(true);
  const invContainer = new THREE.Matrix4().copy(modContainer.matrixWorld).invert();

  const groupsByMat = new Map<
    string,
    { material: THREE.Material; meshes: THREE.Mesh[]; roles: string[] }
  >();
  const lineGroupsByMat = new Map<
    string,
    { material: THREE.Material; lines: THREE.LineSegments[] }
  >();

  modContainer.traverse((obj) => {
    if (!obj.visible) return;
    if (
      obj.userData?.isStaticCarcassBatch ||
      obj.userData?.isResizeHandle3D ||
      obj.userData?.isSelectionHelper ||
      obj.userData?.isContactShadow ||
      obj.userData?.role === "bay_compartment"
    ) {
      return;
    }

    // Batch decorative architectural edge LineSegments on eligible parent components
    if (obj instanceof THREE.LineSegments && !Array.isArray(obj.material)) {
      let p: THREE.Object3D | null = obj.parent;
      let parentRole = "";
      while (p && !p.userData?.isModuleRoot) {
        if (typeof p.userData?.role === "string") {
          parentRole = p.userData.role;
          break;
        }
        p = p.parent;
      }
      const lineAllowed =
        BATCHABLE_STRUCTURAL_AND_INTERIOR_ROLES.has(parentRole) ||
        (includeClosedFronts && BATCHABLE_CLOSED_KINEMATIC_ROLES.has(parentRole));
      if (lineAllowed && obj.geometry instanceof THREE.BufferGeometry && obj.geometry.attributes.position) {
        const lKey = obj.material.uuid;
        let lBucket = lineGroupsByMat.get(lKey);
        if (!lBucket) {
          lBucket = { material: obj.material, lines: [] };
          lineGroupsByMat.set(lKey, lBucket);
        }
        lBucket.lines.push(obj);
      }
      return;
    }

    if (!(obj instanceof THREE.Mesh) || obj instanceof THREE.InstancedMesh) return;
    if (Array.isArray(obj.material)) return;

    const role = String(obj.userData?.role || obj.parent?.userData?.role || "");
    const isAllowedRole =
      BATCHABLE_STRUCTURAL_AND_INTERIOR_ROLES.has(role) ||
      (includeClosedFronts && BATCHABLE_CLOSED_KINEMATIC_ROLES.has(role));
    if (!isAllowedRole) return;

    const geo = obj.geometry;
    if (!(geo instanceof THREE.BufferGeometry)) return;
    if (!geo.attributes.position || !geo.attributes.normal) return;

    resolveInheritedMeshMetadata(obj, moduleIndex);

    const matKey = `${obj.material.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}`;
    let bucket = groupsByMat.get(matKey);
    if (!bucket) {
      bucket = { material: obj.material, meshes: [], roles: [] };
      groupsByMat.set(matKey, bucket);
    }
    bucket.meshes.push(obj);
    bucket.roles.push(role);
  });

  let savedDrawCalls = 0;
  const relMatrix = new THREE.Matrix4();

  for (const bucket of groupsByMat.values()) {
    if (bucket.meshes.length < 2) continue;

    const prepared: THREE.BufferGeometry[] = [];
    const faceRanges: BatchedPartFaceRange[] = [];
    let currentFaceOffset = 0;
    let compatible = true;
    const hasUv = Boolean(bucket.meshes[0].geometry.attributes.uv);

    for (const m of bucket.meshes) {
      if (Boolean(m.geometry.attributes.uv) !== hasUv) {
        compatible = false;
        break;
      }
      const cloned = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const attrName of Object.keys(cloned.attributes)) {
        if (attrName !== "position" && attrName !== "normal" && attrName !== "uv") {
          cloned.deleteAttribute(attrName);
        }
      }
      const posCount = cloned.attributes.position?.count || 0;
      const triCount = Math.floor(posCount / 3);
      if (triCount <= 0) {
        cloned.dispose();
        compatible = false;
        break;
      }
      relMatrix.multiplyMatrices(invContainer, m.matrixWorld);
      cloned.applyMatrix4(relMatrix);
      prepared.push(cloned);
      faceRanges.push({
        faceStart: currentFaceOffset,
        faceEnd: currentFaceOffset + triCount,
        sourceMesh: m,
      });
      currentFaceOffset += triCount;
    }

    if (!compatible || prepared.length < 2) {
      for (const g of prepared) g.dispose();
      continue;
    }

    const merged = mergeGeometries(prepared, false);
    for (const g of prepared) g.dispose();
    if (!merged) continue;

    const refMesh = bucket.meshes[0];
    const batchedMesh = new THREE.Mesh(merged, bucket.material);
    batchedMesh.castShadow = refMesh.castShadow;
    batchedMesh.receiveShadow = refMesh.receiveShadow;
    batchedMesh.updateMatrix();
    batchedMesh.matrixAutoUpdate = false;
    batchedMesh.userData = {
      isStaticCarcassBatch: true,
      moduleIndex,
      role: bucket.roles[0] || "carcass_side_left",
      componentId:
        refMesh.userData?.componentId ||
        refMesh.parent?.userData?.componentId ||
        `static_carcass_${moduleIndex}`,
      batchedSourceMeshes: bucket.meshes,
      batchedFaceRanges: faceRanges,
    };

    batchedMesh.raycast = function (
      raycaster: THREE.Raycaster,
      intersects: THREE.Intersection[]
    ): void {
      const localHits: THREE.Intersection[] = [];
      THREE.Mesh.prototype.raycast.call(batchedMesh, raycaster, localHits);
      if (localHits.length === 0) return;
      for (let i = 0; i < localHits.length; i++) {
        const hit = localHits[i];
        const srcMesh = findBatchedSourceMeshByFaceIndex(faceRanges, hit.faceIndex);
        if (srcMesh) {
          srcMesh.updateWorldMatrix(true, false);
          intersects.push({
            ...hit,
            object: srcMesh,
          });
        } else {
          intersects.push(hit);
        }
      }
    };

    for (const m of bucket.meshes) {
      m.visible = false;
      m.userData.__hiddenByStaticBatch = true;
    }
    modContainer.add(batchedMesh);
    savedDrawCalls += bucket.meshes.length - 1;
  }

  // Merge static architectural edge LineSegments per LineBasicMaterial
  for (const lBucket of lineGroupsByMat.values()) {
    if (lBucket.lines.length < 2) continue;
    const preparedLines: THREE.BufferGeometry[] = [];
    for (const ls of lBucket.lines) {
      const cloned = ls.geometry.index ? ls.geometry.toNonIndexed() : ls.geometry.clone();
      for (const attrName of Object.keys(cloned.attributes)) {
        if (attrName !== "position") {
          cloned.deleteAttribute(attrName);
        }
      }
      relMatrix.multiplyMatrices(invContainer, ls.matrixWorld);
      cloned.applyMatrix4(relMatrix);
      preparedLines.push(cloned);
    }
    const mergedLinesGeo = mergeGeometries(preparedLines, false);
    for (const g of preparedLines) g.dispose();
    if (!mergedLinesGeo) continue;

    const batchedLines = new THREE.LineSegments(mergedLinesGeo, lBucket.material);
    batchedLines.raycast = () => {};
    batchedLines.updateMatrix();
    batchedLines.matrixAutoUpdate = false;
    batchedLines.userData = {
      isStaticCarcassBatch: true,
      moduleIndex,
      batchedSourceMeshes: lBucket.lines,
    };
    for (const ls of lBucket.lines) {
      ls.visible = false;
      ls.userData = ls.userData || {};
      ls.userData.__hiddenByStaticBatch = true;
    }
    modContainer.add(batchedLines);
    savedDrawCalls += lBucket.lines.length - 1;
  }

  return savedDrawCalls;
}
