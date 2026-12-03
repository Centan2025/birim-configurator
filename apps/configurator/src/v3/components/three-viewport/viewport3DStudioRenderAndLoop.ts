"use client";

import * as THREE from "three";
import { unbatchStaticModuleMeshes } from "../staticCarcassBatcher";
import { build3DModuleMultiHoleInstancedMesh } from "../../materials/ceilingAndMultiHole3DBuilder";
import { generateModuleGeometry } from "../../adapter/useV3Adapter";
import { calculateModulePlacement } from "@birim/core";
import { useConfiguratorStore } from "../../../store/useConfiguratorStore";
import {
  classifyPartAssemblyStage,
  computeRaniPartPose,
} from "../../../v11/engines/assemblyVideoExporter";
import { renderSceneWithBlenderCycles } from "../../engine/blenderRenderClient";
import { computeHeroStudioFraming, syncResizeHandleScreenScales } from "./viewport3DSharedAssets";

import type { AttachViewport3DStudioRenderAndLoopCtx } from "./viewport3DTypes";

export function attachViewport3DStudioRenderAndLoop(ctx: AttachViewport3DStudioRenderAndLoopCtx) {
  const { activeModFrameGroupRef, cameraFlightRef, container, controlsRef, dimGroupRef, ghostSnapGroupRef, gridRef, hoverOverlayGroup, interiorPropsGroupRef, isOrbitingRef, keyLightRef, meshGroupRef, needsRenderRef, onFastFrameWindow, onPerformanceSample, onSlowFrameWindow, pausedRef, perspCamRef, rendererRef, rimLightRef, roomArchGroupRef, sceneObjectsGroupRef, sceneRef, selectionFrameGroupRef, ultraPhotoLimits, updateProjectedDimensionLabels, wakeRenderLoopRef, wallPulseRef } = ctx;
      const captureStudioSnapshot = (opts?: {
        angle?: "current" | "iso" | "front";
        hideOverlays?: boolean;
      }): string => {
        const curRenderer = rendererRef.current;
        const curScene = sceneRef.current;
        const curControls = controlsRef.current;
        const perspCam = perspCamRef.current;
        const curMeshGroup = meshGroupRef.current;
        if (!curRenderer || !curScene || !perspCam) return "";

        const prevSize = new THREE.Vector2();
        curRenderer.getSize(prevSize);
        const needsTempSize = prevSize.x < 64 || prevSize.y < 64 || container.clientWidth < 64;
        if (needsTempSize) {
          curRenderer.setSize(1280, 800, false);
          perspCam.aspect = 1280 / 800;
          perspCam.updateProjectionMatrix();
        }

        const overlayGroups = [
          dimGroupRef.current,
          selectionFrameGroupRef.current,
          activeModFrameGroupRef.current,
          ghostSnapGroupRef.current,
          hoverOverlayGroup,
        ];
        const prevVis = overlayGroups.map((g) => (g ? g.visible : false));
        if (opts?.hideOverlays !== false) {
          overlayGroups.forEach((g) => {
            if (g) g.visible = false;
          });
        }

        const savedCamPos = perspCam.position.clone();
        const savedCamQuat = perspCam.quaternion.clone();
        const useCustomAngle =
          opts?.angle === "iso" || opts?.angle === "front" || needsTempSize;
        let renderCam: THREE.Camera =
          (curControls?.object as THREE.Camera) || perspCam;

        if (useCustomAngle && curMeshGroup && curMeshGroup.children.length > 0) {
          curMeshGroup.updateMatrixWorld(true);
          const bounds = new THREE.Box3().setFromObject(curMeshGroup);
          if (!bounds.isEmpty()) {
            const framed = computeHeroStudioFraming(
              bounds,
              perspCam.fov,
              perspCam.aspect,
              opts?.angle === "front" ? "front" : "hero"
            );
            perspCam.position.copy(framed.position);
            perspCam.lookAt(framed.target);
            perspCam.updateProjectionMatrix();
            perspCam.updateMatrixWorld();
            renderCam = perspCam;
          }
        }

        if (curRenderer.shadowMap.enabled) {
          curRenderer.shadowMap.needsUpdate = true;
        }

        let dataUrl = "";
        try {
          curRenderer.render(curScene, renderCam);
          dataUrl = curRenderer.domElement.toDataURL("image/png");
        } catch {
          dataUrl = "";
        }

        if (useCustomAngle) {
          perspCam.position.copy(savedCamPos);
          perspCam.quaternion.copy(savedCamQuat);
          perspCam.updateProjectionMatrix();
          perspCam.updateMatrixWorld();
        }
        overlayGroups.forEach((g, idx) => {
          if (g) g.visible = prevVis[idx];
        });
        if (needsTempSize && prevSize.x >= 64 && prevSize.y >= 64) {
          curRenderer.setSize(prevSize.x, prevSize.y, false);
          perspCam.aspect = prevSize.x / prevSize.y;
          perspCam.updateProjectionMatrix();
        }
        needsRenderRef.current = true;
        return dataUrl;
      };

      /**
       * 16-Sample Progressive Area-Light Softbox + Halton Sub-Pixel Supersampled 2K Studio Renderer:
       * Jitters key & rim studio light positions across a physical softbox disk while jittering camera
       * sub-pixel frustum offsets, accumulating exact unweighted binary-tree averages for raytraced-grade
       * soft penumbra shadows and crisp beveled wood/lacquer edges.
       */
      const renderUltraStudioPhoto = async (opts?: {
        angle?: "current" | "iso" | "front";
        width?: number;
        height?: number;
        samples?: number;
        onProgress?: (pct: number, previewDataUrl?: string) => void;
      }): Promise<string> => {
        const curRenderer = rendererRef.current;
        const curScene = sceneRef.current;
        const curControls = controlsRef.current;
        const perspCam = perspCamRef.current;
        const curMeshGroup = meshGroupRef.current;
        const kLight = keyLightRef.current;
        const rLight = rimLightRef.current;
        if (!curRenderer || !curScene || !perspCam) return "";

        const capW = ultraPhotoLimits?.maxWidth ?? 2048;
        const capH = ultraPhotoLimits?.maxHeight ?? 1280;
        const capSamples = ultraPhotoLimits?.maxSamples ?? 16;
        const targetW = Math.min(opts?.width || 2048, capW);
        const targetH = Math.min(opts?.height || 1280, capH);
        const requestedSamples = opts?.samples ?? capSamples;
        const totalSamples = requestedSamples >= 16 && capSamples >= 16 ? 16 : requestedSamples >= 8 && capSamples >= 8 ? 8 : 4;

        const prevSize = new THREE.Vector2();
        curRenderer.getSize(prevSize);
        const prevPixelRatio = curRenderer.getPixelRatio();

        const overlayGroups = [
          dimGroupRef.current,
          selectionFrameGroupRef.current,
          activeModFrameGroupRef.current,
          ghostSnapGroupRef.current,
          hoverOverlayGroup,
        ];
        const prevVis = overlayGroups.map((g) => (g ? g.visible : false));
        overlayGroups.forEach((g) => {
          if (g) g.visible = false;
        });

        const prevGridVis = gridRef.current ? gridRef.current.visible : false;
        if (gridRef.current) gridRef.current.visible = false;

        const savedCamPos = perspCam.position.clone();
        const savedCamQuat = perspCam.quaternion.clone();
        const savedCamAspect = perspCam.aspect;
        const savedKeyPos = kLight ? kLight.position.clone() : null;
        const savedRimPos = rLight ? rLight.position.clone() : null;
        const savedShadowsEnabled = curRenderer.shadowMap.enabled;

        curRenderer.shadowMap.enabled = true;
        curRenderer.setPixelRatio(1);
        curRenderer.setSize(targetW, targetH, false);
        perspCam.aspect = targetW / targetH;
        perspCam.updateProjectionMatrix();

        if (
          (opts?.angle === "iso" || opts?.angle === "front") &&
          curMeshGroup &&
          curMeshGroup.children.length > 0
        ) {
          curMeshGroup.updateMatrixWorld(true);
          const bounds = new THREE.Box3().setFromObject(curMeshGroup);
          if (!bounds.isEmpty()) {
            const framed = computeHeroStudioFraming(
              bounds,
              perspCam.fov,
              perspCam.aspect,
              opts?.angle === "front" ? "front" : "hero"
            );
            perspCam.position.copy(framed.position);
            perspCam.lookAt(framed.target);
            perspCam.updateMatrixWorld();
          }
        } else if (curControls?.object && curControls.object !== perspCam) {
          perspCam.position.copy(curControls.object.position);
          perspCam.quaternion.copy(curControls.object.quaternion);
          perspCam.updateMatrixWorld();
        }

        const halton = (index: number, base: number): number => {
          let result = 0;
          let f = 1 / base;
          let i = index;
          while (i > 0) {
            result += f * (i % base);
            i = Math.floor(i / base);
            f /= base;
          }
          return result;
        };

        // 4-tier binary reduction buffers for exact unweighted 16-sample averaging at globalAlpha=0.5
        const tiers = [0, 1, 2, 3].map(() => {
          const c = document.createElement("canvas");
          c.width = targetW;
          c.height = targetH;
          return { canvas: c, ctx: c.getContext("2d")! };
        });

        const softboxRadiusMm = 310;
        const goldenAngle = Math.PI * (3 - Math.sqrt(5));

        try {
          for (let s = 0; s < totalSamples; s++) {
            // Sub-pixel Halton camera jitter [-0.5 .. +0.5] px
            const jx = s === 0 ? 0 : halton(s + 1, 2) - 0.5;
            const jy = s === 0 ? 0 : halton(s + 1, 3) - 0.5;
            perspCam.setViewOffset(targetW, targetH, jx, jy, targetW, targetH);

            // Vogel disk softbox area-light sampling for silky natural penumbra shadows
            if (kLight && savedKeyPos) {
              const rFrac = Math.sqrt((s + 0.5) / totalSamples);
              const theta = s * goldenAngle;
              const ox = Math.cos(theta) * rFrac * softboxRadiusMm;
              const oz = Math.sin(theta) * rFrac * softboxRadiusMm;
              const oy = Math.sin(theta * 1.7) * rFrac * (softboxRadiusMm * 0.55);
              kLight.position.set(
                savedKeyPos.x + ox,
                savedKeyPos.y + oy,
                savedKeyPos.z + oz
              );
              curRenderer.shadowMap.needsUpdate = true;
            }
            if (rLight && savedRimPos) {
              const theta = s * goldenAngle + 1.2;
              rLight.position.set(
                savedRimPos.x + Math.cos(theta) * 140,
                savedRimPos.y + Math.sin(theta) * 90,
                savedRimPos.z
              );
            }

            curRenderer.render(curScene, perspCam);

            // Binary-tree 0.5 alpha blend reduction
            tiers[0].ctx.globalAlpha = s % 2 === 0 ? 1.0 : 0.5;
            tiers[0].ctx.drawImage(curRenderer.domElement, 0, 0);
            if (s % 2 === 1) {
              const p1 = s >> 1;
              tiers[1].ctx.globalAlpha = p1 % 2 === 0 ? 1.0 : 0.5;
              tiers[1].ctx.drawImage(tiers[0].canvas, 0, 0);
              if (p1 % 2 === 1) {
                const p2 = s >> 2;
                tiers[2].ctx.globalAlpha = p2 % 2 === 0 ? 1.0 : 0.5;
                tiers[2].ctx.drawImage(tiers[1].canvas, 0, 0);
                if (p2 % 2 === 1) {
                  const p3 = s >> 3;
                  tiers[3].ctx.globalAlpha = p3 % 2 === 0 ? 1.0 : 0.5;
                  tiers[3].ctx.drawImage(tiers[2].canvas, 0, 0);
                }
              }
            }

            const pct = Math.round(((s + 1) / totalSamples) * 100);
            const shouldEmitPreview = s === 0 || s === 1 || s === 3 || s === 7 || s === 11 || s === totalSamples - 1;
            let previewUrl: string | undefined;
            if (opts?.onProgress && shouldEmitPreview) {
              const activeTier = s >= 7 ? tiers[3] : s >= 3 ? tiers[2] : s >= 1 ? tiers[1] : tiers[0];
              try {
                previewUrl = activeTier.canvas.toDataURL("image/jpeg", 0.78);
              } catch {
                previewUrl = undefined;
              }
            }
            if (opts?.onProgress) opts.onProgress(pct, previewUrl);
            if ((shouldEmitPreview || s % 2 === 1) && s < totalSamples - 1) {
              await new Promise<void>((r) => requestAnimationFrame(() => r()));
            }
          }

          // Pick highest populated binary reduction tier for 4, 8, or 16 samples
          const finalTierIdx = totalSamples >= 16 ? 3 : totalSamples >= 8 ? 2 : 1;
          const finalCtx = tiers[finalTierIdx].ctx;
          finalCtx.globalAlpha = 1.0;
          const vig = finalCtx.createRadialGradient(
            targetW * 0.5,
            targetH * 0.48,
            Math.min(targetW, targetH) * 0.36,
            targetW * 0.5,
            targetH * 0.5,
            Math.max(targetW, targetH) * 0.74
          );
          vig.addColorStop(0, "rgba(20, 20, 19, 0)");
          vig.addColorStop(1, "rgba(20, 20, 19, 0.11)");
          finalCtx.fillStyle = vig;
          finalCtx.fillRect(0, 0, targetW, targetH);

          return tiers[finalTierIdx].canvas.toDataURL("image/png");
        } catch {
          return "";
        } finally {
          // Immediately release 2D canvas GPU backing stores to prevent mobile/4GB RAM OOM
          for (const t of tiers) {
            t.canvas.width = 0;
            t.canvas.height = 0;
          }
          perspCam.clearViewOffset();
          perspCam.position.copy(savedCamPos);
          perspCam.quaternion.copy(savedCamQuat);
          perspCam.aspect = savedCamAspect;
          perspCam.updateProjectionMatrix();
          perspCam.updateMatrixWorld();

          if (kLight && savedKeyPos) kLight.position.copy(savedKeyPos);
          if (rLight && savedRimPos) rLight.position.copy(savedRimPos);
          curRenderer.shadowMap.enabled = savedShadowsEnabled;
          curRenderer.shadowMap.needsUpdate = true;

          if (prevSize.x >= 64 && prevSize.y >= 64) {
            curRenderer.setPixelRatio(prevPixelRatio);
            curRenderer.setSize(prevSize.x, prevSize.y, false);
          }
          if (gridRef.current) gridRef.current.visible = prevGridVis;
          overlayGroups.forEach((g, idx) => {
            if (g) g.visible = prevVis[idx];
          });
          needsRenderRef.current = true;
        }
      };

      const renderPathTracedPhoto = async (opts?: {
        samples?: number;
        bounces?: number;
        softboxSizeMm?: number;
        width?: number;
        height?: number;
        angle?: "current" | "iso" | "front";
        onProgress?: (pct: number, currentPreviewUrl?: string) => void;
        shouldCancel?: () => boolean;
      }): Promise<{
        dataUrl: string;
        elapsedMs: number;
        samplesCompleted: number;
        metrics: { drawCalls: number; triangles: number; geometries: number; textures: number };
        engine?: string;
        device?: string;
        error?: string;
      }> => {
        const tStart = performance.now();
        const curRenderer = rendererRef.current;
        const curScene = sceneRef.current;
        const perspCam = perspCamRef.current;
        const curControls = controlsRef.current;
        const curGroup = meshGroupRef.current;
        const emptyMetrics = { drawCalls: 0, triangles: 0, geometries: 0, textures: 0 };

        if (!curRenderer || !curScene || !perspCam || !curControls || !curGroup) {
          return { dataUrl: "", elapsedMs: 0, samplesCompleted: 0, metrics: emptyMetrics, error: "3D sahne hazir degil." };
        }

        const totalSamples = Math.max(8, Math.min(256, opts?.samples ?? 48));
        const targetW = Math.max(640, Math.min(3840, opts?.width ?? 1920));
        const targetH = Math.max(400, Math.min(2160, opts?.height ?? 1080));
        const bounces = Math.max(2, Math.min(10, opts?.bounces ?? 5));

        const camPos = perspCam.position.clone();
        const camTarget = curControls.target.clone();
        if (curControls.object && curControls.object !== perspCam) {
          camPos.copy(curControls.object.position);
        }

        if (opts?.angle && opts.angle !== "current" && curGroup.children.length > 0) {
          curGroup.updateMatrixWorld(true);
          const bounds = new THREE.Box3().setFromObject(curGroup);
          if (!bounds.isEmpty()) {
            const framed = computeHeroStudioFraming(
              bounds,
              perspCam.fov,
              targetW / targetH,
              opts.angle === "front" ? "front" : "hero"
            );
            camPos.copy(framed.position);
            camTarget.copy(framed.target);
          }
        }

        const roots: THREE.Object3D[] = [curGroup];
        if (sceneObjectsGroupRef.current && sceneObjectsGroupRef.current.children.length > 0) {
          roots.push(sceneObjectsGroupRef.current);
        }
        if (roomArchGroupRef.current && roomArchGroupRef.current.children.length > 0) {
          roots.push(roomArchGroupRef.current);
        }

        const metrics = {
          drawCalls: curRenderer.info.render.calls,
          triangles: curRenderer.info.render.triangles,
          geometries: curRenderer.info.memory.geometries,
          textures: curRenderer.info.memory.textures,
        };

        const isDarkBg =
          curScene.background instanceof THREE.Color
            ? curScene.background.getHSL({ h: 0, s: 0, l: 0 }).l < 0.35
            : false;

        try {
          const result = await renderSceneWithBlenderCycles({
            roots,
            cameraPosition: camPos,
            cameraTarget: camTarget,
            cameraFov: perspCam.fov,
            width: targetW,
            height: targetH,
            samples: totalSamples,
            bounces,
            isDark: isDarkBg,
            onProgress: (pct: number) => opts?.onProgress?.(pct),
            shouldCancel: opts?.shouldCancel,
          });

          return {
            dataUrl: result.dataUrl,
            elapsedMs: result.elapsedMs,
            samplesCompleted: totalSamples,
            metrics,
            engine: result.engine,
            device: result.device,
          };
        } catch (err) {
          return {
            dataUrl: "",
            elapsedMs: Math.round(performance.now() - tStart),
            samplesCompleted: 0,
            metrics,
            error: err instanceof Error ? err.message : "Blender Cycles render hatasi",
          };
        }
      };

      let lastMeasuredFrameMs = 4.2;
      const getLiveSceneStats = () => {
        const curR = rendererRef.current;
        if (!curR) return null;
        return {
          drawCalls: curR.info.render.calls,
          triangles: curR.info.render.triangles,
          geometries: curR.info.memory.geometries,
          textures: curR.info.memory.textures,
          lastFrameMs: Math.round(lastMeasuredFrameMs * 10) / 10,
        };
      };

      const winHooks = window as unknown as {
        __birimCapture3DSnapshot?: typeof captureStudioSnapshot;
        __birimRenderUltraStudioPhoto?: typeof renderUltraStudioPhoto;
        __birimRenderPathTracedPhoto?: typeof renderPathTracedPhoto;
        __birimGetLiveSceneStats?: typeof getLiveSceneStats;
      };
      winHooks.__birimCapture3DSnapshot = captureStudioSnapshot;
      winHooks.__birimRenderUltraStudioPhoto = renderUltraStudioPhoto;
      winHooks.__birimRenderPathTracedPhoto = renderPathTracedPhoto;
      winHooks.__birimGetLiveSceneStats = getLiveSceneStats;

      // V15.5: Rani F3M8 Style Horizonless Studio Director (Intro -> Top-Down Single-Row Inventory -> Step-by-Step Build -> Doors Close -> Outro)
      interface RaniMember {
        obj: THREE.Mesh;
        origPos: THREE.Vector3;
        origQuat: THREE.Quaternion;
        origVisible: boolean;
        origMatrixAuto: boolean;
        origCastShadow: boolean;
        origReceiveShadow: boolean;
        relOffsetFromGroup: THREE.Vector3;
        relOffsetFromHinge: THREE.Vector3;
      }
      interface RaniRigidGroup {
        id: string;
        stage: 1 | 2 | 3 | 4 | 5 | 6;
        role: string;
        indexInStage: number;
        totalInStage: number;
        targetCenter: THREE.Vector3;
        hingePivotWorld: THREE.Vector3;
        spreadCenter: THREE.Vector3;
        spreadEuler: THREE.Euler;
        members: RaniMember[];
      }
      let stagedSession: {
        groups: RaniRigidGroup[];
        hiddenSceneObjs: Array<{ obj: THREE.Object3D; prevVis: boolean }>;
        prevBg: THREE.Color | THREE.Texture | null;
        prevShadowEnabled: boolean;
          prevExposure?: number;
          groupHighlightMats?: Map<string, THREE.LineBasicMaterial>;
          cabBox?: THREE.Box3;
        tempLights: THREE.Light[];
        tempEdgeLines: THREE.LineSegments[];
        tempHardwareGroup: THREE.Group | null;
        animatedHardwarePins: Array<{
          mesh: THREE.Mesh;
          stage: 3 | 5;
          targetPos: THREE.Vector3;
          slideOffset: THREE.Vector3;
          index: number;
          total: number;
        }>;
        origCamPos: THREE.Vector3;
        origTarget: THREE.Vector3;
        cabinetCenter: THREE.Vector3;
        heroDist: number;
        spreadCenter: THREE.Vector3;
        spreadSpanX: number;
      } | null = null;

      (
        window as unknown as {
          __birimStaged3DAssembly?: {
            begin: () => boolean;
            renderFrame: (tNorm: number) => void;
            renderMacroInsetFrame?: (tNorm: number) => { anchorScreenNorm?: [number, number] } | null;
            applyStepFreeOrbit: (tNorm: number) => void;
            end: () => void;
          };
        }
      ).__birimStaged3DAssembly = {
        begin: () => {
          const curMeshGrp = meshGroupRef.current;
          const curScene = sceneRef.current;
          const curCam = perspCamRef.current;
          const curCtrl = controlsRef.current;
          const curRenderer = rendererRef.current;
          if (!curMeshGrp || !curScene || !curCam || !curCtrl || !curRenderer) return false;

          // 1. Unbatch merged static carcass meshes so every single panel moves independently
          curMeshGrp.children.forEach((modGrp) => {
            try {
              if (modGrp instanceof THREE.Group) {
                unbatchStaticModuleMeshes(modGrp);
              }
            } catch {
              // ignore non-module children
            }
          });
          curMeshGrp.updateMatrixWorld(true);

          // 2. Hide room, walls, floor shadow plane, grid, dimensions, gizmos, beacons & props
          const hiddenSceneObjs: Array<{ obj: THREE.Object3D; prevVis: boolean }> = [];
          const hideObj = (o: THREE.Object3D | null | undefined) => {
            if (!o) return;
            hiddenSceneObjs.push({ obj: o, prevVis: o.visible });
            o.visible = false;
          };
          hideObj(roomArchGroupRef.current);
          hideObj(dimGroupRef.current);
          hideObj(activeModFrameGroupRef.current);
          hideObj(selectionFrameGroupRef.current);
          hideObj(ghostSnapGroupRef.current);
          hideObj(hoverOverlayGroup);
          hideObj(interiorPropsGroupRef.current);
          hideObj(sceneObjectsGroupRef.current);
          hideObj(gridRef.current);
          curScene.children.forEach((ch) => {
            if (
              ch.name === "v11_engineering_beacons_3d" ||
              (ch instanceof THREE.Mesh && ch.material instanceof THREE.ShadowMaterial)
            ) {
              hideObj(ch);
            }
          });

          // 3. Luxury Scandinavian Warm Limestone Studio Cyclorama + Warm/Cool 3-Point Architectural Lighting + AgX Color Grading
          const prevBg = curScene.background;
          const prevShadowEnabled = curRenderer.shadowMap.enabled;
          const prevExposure = curRenderer.toneMappingExposure;
          curRenderer.shadowMap.enabled = false;
          curRenderer.toneMappingExposure = 1.02;
          curScene.background = new THREE.Color(0xeae5dc);

          // High-craft 3-point product studio lighting (warm sunlit key, cool sky fill, champagne rim for crisp wood & white edge separation)
          const hemi = new THREE.HemisphereLight(0xffffff, 0xb8afa2, 0.48);
          const amb = new THREE.AmbientLight(0xf7f4ee, 0.24);
          const key = new THREE.DirectionalLight(0xfff3e0, 1.04);
          key.position.set(2600, 3400, 4600);
          const fill = new THREE.DirectionalLight(0xdceeff, 0.44);
          fill.position.set(-3100, 1950, 3600);
          const rim = new THREE.DirectionalLight(0xfff7e6, 0.38);
          rim.position.set(-400, 3700, -3000);
          const tempLights: THREE.Light[] = [hemi, amb, key, fill, rim];
          tempLights.forEach((l) => curScene.add(l));

          // 4. Filter strictly REAL furniture meshes & hide ALL AO/crevice/shadow/hitbox overlays!
          const groupedMap = new Map<
            string,
            { stage: 1 | 2 | 3 | 4 | 5 | 6; role: string; meshes: THREE.Mesh[] }
          >();
          const resolveGroupKey = (m: THREE.Mesh, idx: number): string => {
            const ud = m.userData || {};
            const modIdx = ud.moduleIndex ?? 0;
            const role = String(ud.role || "");
            const compId = String(ud.componentId || "");
            const parentId = String(ud.parentComponentId || "");

            if (parentId) return `m${modIdx}_p_${parentId}`;
            if (
              role.includes("rail") ||
              role.includes("flange") ||
              role.includes("wardrobe_lift") ||
              compId.includes("rail")
            ) {
              const rm = compId.match(/(rail_[^_]+(?:_\d+)?|hr_[^_]+)/i);
              return `m${modIdx}_bay${ud.bayIndex ?? 0}_${rm ? rm[1] : "hanging_rail"}`;
            }
            if (role.includes("drawer") || role.includes("runner") || compId.includes("drawer")) {
              const dm = compId.match(/(drawer_[^_]+(?:_\d+)?|drw_[^_]+)/i);
              return `m${modIdx}_bay${ud.bayIndex ?? 0}_${dm ? dm[1] : compId || "drawer"}`;
            }
            if (role.includes("hinge") && ud.bayIndex !== undefined) {
              return `m${modIdx}_bay${ud.bayIndex}_door_group`;
            }
            if (role.includes("door") && ud.bayIndex !== undefined && compId) {
              return `m${modIdx}_p_${compId}`;
            }
            return compId ? `m${modIdx}_c_${compId}` : `m${modIdx}_mesh_${idx}`;
          };

          let meshCounter = 0;
          curMeshGrp.traverse((obj) => {
            if (obj === curMeshGrp) return;
            if (
              obj instanceof THREE.Line ||
              obj instanceof THREE.LineSegments ||
              obj instanceof THREE.Sprite ||
              (obj as THREE.InstancedMesh).isInstancedMesh
            ) {
              hideObj(obj);
              return;
            }
            const m = obj as THREE.Mesh;
            if (!m.isMesh || !m.visible) return;
            const ud = m.userData || {};
            const role = String(ud.role || "");
            const compId = String(ud.componentId || "");
            const parentId = String(ud.parentComponentId || "");

            const mat = m.material as THREE.MeshBasicMaterial | undefined;
            const isOverlayPlane =
              m.geometry instanceof THREE.PlaneGeometry &&
              Boolean((mat && (mat.transparent || mat.opacity < 0.99)) || (!compId && !parentId));

            if (
              isOverlayPlane ||
              (!compId && !parentId && !role) ||
              role === "bay_compartment" ||
              role.includes("ao") ||
              role.includes("shadow") ||
              role.includes("crevice") ||
              ud.isSelectionHelper ||
              ud.isContactShadow ||
              ud.isBatchedCarcass ||
              ud.isAoPlane ||
              Boolean(ud.shelfOwnerId)
            ) {
              hideObj(m);
              return;
            }

            const gKey = resolveGroupKey(m, meshCounter++);
            const stage = classifyPartAssemblyStage(role, m.name);
            const existing = groupedMap.get(gKey);
            if (existing) {
              existing.meshes.push(m);
              if (stage > existing.stage) {
                existing.stage = stage;
                existing.role = role;
              }
            } else {
              groupedMap.set(gKey, { stage, role, meshes: [m] });
            }
          });

          if (groupedMap.size === 0) {
            curRenderer.shadowMap.enabled = prevShadowEnabled;
            tempLights.forEach((l) => curScene.remove(l));
            curScene.background = prevBg;
            hiddenSceneObjs.forEach((h) => {
              h.obj.visible = h.prevVis;
            });
            return false;
          }

          // 5. Measure exact cabinet bounds and build single-row top-down inventory slots (Rani 00:07 style!)
          const cabBox = new THREE.Box3();
          const groupEntries: Array<{
            id: string;
            stage: 1 | 2 | 3 | 4 | 5 | 6;
            role: string;
            box: THREE.Box3;
            center: THREE.Vector3;
            size: THREE.Vector3;
            meshes: THREE.Mesh[];
          }> = [];

          groupedMap.forEach((val, gKey) => {
            const gBox = new THREE.Box3();
            val.meshes.forEach((m) => gBox.expandByObject(m));
            if (gBox.isEmpty()) return;
            cabBox.union(gBox);
            groupEntries.push({
              id: gKey,
              stage: val.stage,
              role: val.role,
              box: gBox,
              center: gBox.getCenter(new THREE.Vector3()),
              size: gBox.getSize(new THREE.Vector3()),
              meshes: val.meshes,
            });
          });

          groupEntries.sort((a, b) => a.stage - b.stage || a.center.y * 0.4 + a.center.x - (b.center.y * 0.4 + b.center.x));

          const cabinetCenter = cabBox.getCenter(new THREE.Vector3());
          const cabSize = cabBox.getSize(new THREE.Vector3());

          // Sort spread order strictly LEFT-TO-RIGHT by real X coordinate so left parts go left & right parts go right (zero crossing!)
          const spreadOrderedEntries = [...groupEntries].sort(
            (a, b) => a.center.x - b.center.x || b.center.y - a.center.y
          );
          const spreadItems = spreadOrderedEntries.map((ge) => {
            const sx = Math.max(20, ge.size.x);
            const sy = Math.max(20, ge.size.y);
            const sz = Math.max(20, ge.size.z);
            let euler = new THREE.Euler(0, 0, 0, "XYZ");
            let fpX = sx;
            let fpZ = sz;
            if (sy > sx * 1.45 && sz > sx * 1.45) {
              // Side panels -> lay flat
              euler = new THREE.Euler(0, 0, Math.PI / 2, "XYZ");
              fpX = sy;
              fpZ = sz;
            } else if (sy > sz * 1.45 && sx >= sz) {
              // Doors & back panel -> lay flat
              euler = new THREE.Euler(-Math.PI / 2, 0, 0, "XYZ");
              fpX = sx;
              fpZ = sy;
            }
            return { ge, euler, fpX, fpZ };
          });

          const maxSpreadRowW = Math.max(4200, cabSize.x * 3.1);
          const gapMm = 180;
          const rows: Array<typeof spreadItems> = [];
          let curRow: typeof spreadItems = [];
          let curW = 0;
          for (const it of spreadItems) {
            const nextW = curRow.length === 0 ? it.fpX : curW + gapMm + it.fpX;
            if (curRow.length > 0 && nextW > maxSpreadRowW) {
              rows.push(curRow);
              curRow = [it];
              curW = it.fpX;
            } else {
              curRow.push(it);
              curW = nextW;
            }
          }
          if (curRow.length > 0) rows.push(curRow);

          const totalDepthZ = rows.reduce(
            (acc, r) => acc + r.reduce((mx, it) => Math.max(mx, it.fpZ), 200) + gapMm,
            0
          );
          let cursorZ = cabinetCenter.z - totalDepthZ / 2;
          const spreadPosMap = new Map<string, { center: THREE.Vector3; euler: THREE.Euler }>();
          let maxRowActualW = 2400;

          for (const row of rows) {
            const rowW =
              row.reduce((acc, it) => acc + it.fpX, 0) + Math.max(0, row.length - 1) * gapMm;
            maxRowActualW = Math.max(maxRowActualW, rowW);
            const rowD = row.reduce((mx, it) => Math.max(mx, it.fpZ), 200);
            let cursorX = cabinetCenter.x - rowW / 2;
            for (const it of row) {
              spreadPosMap.set(it.ge.id, {
                center: new THREE.Vector3(
                  cursorX + it.fpX / 2,
                  cabinetCenter.y * 0.45,
                  cursorZ + rowD / 2
                ),
                euler: it.euler,
              });
              cursorX += it.fpX + gapMm;
            }
            cursorZ += rowD + gapMm;
          }

          const stageTotals: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
          groupEntries.forEach((g) => {
            stageTotals[g.stage] = (stageTotals[g.stage] || 0) + 1;
          });
          const stageCursor: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };

          const groups: RaniRigidGroup[] = groupEntries.map((ge) => {
            const sp = spreadPosMap.get(ge.id)!;
            const isRightDoor = ge.role.toLowerCase().includes("right");
            const hingePivotWorld = new THREE.Vector3(
              isRightDoor ? ge.box.max.x : ge.box.min.x,
              ge.center.y,
              ge.box.max.z
            );
            const members: RaniMember[] = ge.meshes.map((m) => {
              const wp = new THREE.Vector3();
              m.getWorldPosition(wp);
              return {
                obj: m,
                origPos: m.position.clone(),
                origQuat: m.quaternion.clone(),
                origVisible: m.visible,
                origMatrixAuto: m.matrixAutoUpdate,
                origCastShadow: m.castShadow,
                origReceiveShadow: m.receiveShadow,
                relOffsetFromGroup: wp.clone().sub(ge.center),
                relOffsetFromHinge: wp.clone().sub(hingePivotWorld),
              };
            });
            return {
              id: ge.id,
              stage: ge.stage,
              role: ge.role,
              indexInStage: stageCursor[ge.stage]++,
              totalInStage: stageTotals[ge.stage] || 1,
              targetCenter: ge.center,
              hingePivotWorld,
              spreadCenter: sp.center,
              spreadEuler: sp.euler,
              members,
            };
          });

          const fovRad = (curCam.fov * Math.PI) / 180;
          const fitH = (cabSize.y * 0.72) / Math.tan(fovRad / 2);
          const fitW = (cabSize.x * 0.80) / (Math.tan(fovRad / 2) * Math.max(1.2, curCam.aspect));
          const heroDist = Math.max(2500, fitH, fitW);

          // Add crisp architectural edge outlines + per-group warm copper active-step highlight edges!
          const tempEdgeLines: THREE.LineSegments[] = [];
          const sharedEdgeMat = new THREE.LineBasicMaterial({
            color: 0x475569,
            transparent: true,
            opacity: 0.34,
          });
          const groupHighlightMats = new Map<string, THREE.LineBasicMaterial>();
          for (const grp of groups) {
            const hlMat = new THREE.LineBasicMaterial({
              color: 0xd97706,
              transparent: true,
              opacity: 0,
              depthTest: true,
            });
            groupHighlightMats.set(grp.id, hlMat);
            for (const mem of grp.members) {
              try {
                if (mem.obj.geometry) {
                  const eGeo = new THREE.EdgesGeometry(mem.obj.geometry, 28);
                  const eLine = new THREE.LineSegments(eGeo, sharedEdgeMat);
                  eLine.raycast = () => {};
                  eLine.userData = { __birimVideoTempEdge: true };
                  mem.obj.add(eLine);
                  tempEdgeLines.push(eLine);

                  const hlGeo = eGeo.clone();
                  const hlLine = new THREE.LineSegments(hlGeo, hlMat);
                  hlLine.scale.set(1.004, 1.004, 1.004);
                  hlLine.raycast = () => {};
                  hlLine.userData = { __birimVideoTempEdge: true };
                  mem.obj.add(hlLine);
                  tempEdgeLines.push(hlLine);
                }
              } catch {
                // skip exotic geometry
              }
            }
          }

          // Build realistic 3D CNC drill holes, Minifix bolts, wooden dowels & System-32 shelf pins at exact cabinet joints!
          const tempHardwareGroup = new THREE.Group();
          tempHardwareGroup.name = "__birim_video_3d_hardware_details";
          const animatedHardwarePins: Array<{
            mesh: THREE.Mesh;
            stage: 3 | 5;
            targetPos: THREE.Vector3;
            slideOffset: THREE.Vector3;
            index: number;
            total: number;
          }> = [];

          const holeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
          const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.72, roughness: 0.28 });
          const dowelMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 });
          const camMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.65, roughness: 0.32 });

          const holeGeo15 = new THREE.CylinderGeometry(7.8, 7.8, 4, 16);
          const minifixBoltGeo = new THREE.CylinderGeometry(3.2, 3.2, 34, 12);
          const dowelGeo = new THREE.CylinderGeometry(4.0, 4.0, 30, 12);
          const shelfPinGeo = new THREE.CylinderGeometry(2.6, 2.6, 18, 12);

          // Corner joints (Left & Right side panels meeting Top & Bottom boards)
          const leftX = cabBox.min.x + 18;
          const rightX = cabBox.max.x - 18;
          const topY = cabBox.max.y - 18;
          const botY = cabBox.min.y + 110;
          const zFront = cabBox.max.z - 80;
          const zBack = cabBox.min.z + 80;

          const cornerSpots: Array<{ x: number; y: number; z: number; dirX: number }> = [
            { x: leftX, y: topY, z: zFront, dirX: 1 },
            { x: leftX, y: topY, z: zBack, dirX: 1 },
            { x: rightX, y: topY, z: zFront, dirX: -1 },
            { x: rightX, y: topY, z: zBack, dirX: -1 },
            { x: leftX, y: botY, z: zFront, dirX: 1 },
            { x: rightX, y: botY, z: zFront, dirX: -1 },
          ];

          cornerSpots.forEach((sp, idx) => {
            // 15mm CNC cam hole ring on horizontal board underside
            const h15 = new THREE.Mesh(holeGeo15, holeMat);
            h15.position.set(sp.x + sp.dirX * 34, sp.y - 9, sp.z);
            tempHardwareGroup.add(h15);

            // Cam lock cylinder
            const cam = new THREE.Mesh(holeGeo15, camMat);
            cam.scale.set(0.88, 2.4, 0.88);
            cam.position.set(sp.x + sp.dirX * 34, sp.y - 12, sp.z);
            tempHardwareGroup.add(cam);
            animatedHardwarePins.push({
              mesh: cam,
              stage: 3,
              targetPos: cam.position.clone(),
              slideOffset: new THREE.Vector3(0, -75, 0),
              index: idx * 3,
              total: cornerSpots.length * 3,
            });

            // Minifix steel bolt sliding horizontally into side panel
            const bolt = new THREE.Mesh(minifixBoltGeo, steelMat);
            bolt.rotation.z = Math.PI / 2;
            bolt.position.set(sp.x + sp.dirX * 14, sp.y, sp.z);
            tempHardwareGroup.add(bolt);
            animatedHardwarePins.push({
              mesh: bolt,
              stage: 3,
              targetPos: bolt.position.clone(),
              slideOffset: new THREE.Vector3(sp.dirX * 95, 0, 0),
              index: idx * 3 + 1,
              total: cornerSpots.length * 3,
            });

            // 8x30mm Wooden Dowel next to Minifix bolt
            const dowel = new THREE.Mesh(dowelGeo, dowelMat);
            dowel.rotation.z = Math.PI / 2;
            dowel.position.set(sp.x + sp.dirX * 12, sp.y, sp.z + (sp.z > cabinetCenter.z ? -32 : 32));
            tempHardwareGroup.add(dowel);
            animatedHardwarePins.push({
              mesh: dowel,
              stage: 3,
              targetPos: dowel.position.clone(),
              slideOffset: new THREE.Vector3(sp.dirX * 85, 0, 0),
              index: idx * 3 + 2,
              total: cornerSpots.length * 3,
            });
          });

          // 100% Source-of-Truth (3D = CNC = Video): Mount the EXACT project System-32 multi-hole InstancedMesh
          // matching workspace multiHoleBoringMode (full_system_32 / zone_32 / cluster_5 / cluster_3) & real bay shelves!
          const liveProject = useConfiguratorStore.getState().project;
          let pinIdx = 0;
          const realPinSpecs: Array<{ pos: THREE.Vector3; dirX: number }> = [];

          for (const mod of liveProject.modules) {
            if (mod.category === "complementary") continue;
            try {
              const bd = generateModuleGeometry(mod, {
                doorOpenAngleDeg: 0,
                drawerOpenMm: 0,
                explodedFactor: 0,
              });
              const pl = calculateModulePlacement(mod);
              const realMultiHoleMesh = build3DModuleMultiHoleInstancedMesh(mod, bd.components);
              if (realMultiHoleMesh) {
                const mhHolder = new THREE.Group();
                mhHolder.name = "__birim_video_multihole_holder";
                mhHolder.position.set(pl.origin.x, pl.origin.y, pl.origin.z);
                mhHolder.rotation.y = pl.rotationYRad;
                mhHolder.visible = false;
                mhHolder.add(realMultiHoleMesh);
                tempHardwareGroup.add(mhHolder);
              }
              // Place animated 5mm steel shelf pins strictly at real adjustable shelf elevations
              const pT = mod.carcass?.panelThickness || 18;
              const plH = mod.carcass?.plinthHeight ?? 80;
              const baseY = pl.origin.y + plH + pT;
              const modD = mod.dimensions.depth || 600;
              const bayCount = Math.max(1, mod.bays.length);
              const defaultBayW = (mod.dimensions.width - (bayCount + 1) * pT) / bayCount;
              let cursorX = pT;
              for (const b of mod.bays) {
                const bw = b.customWidth && b.customWidth > 120 ? b.customWidth : defaultBayW;
                for (const sh of b.shelves || []) {
                  if (sh.isFixed || sh.isAdjustable === false) continue;
                  const sy = baseY + sh.elevationY;
                  for (const pz of [pl.origin.z + 65, pl.origin.z + modD - 65]) {
                    realPinSpecs.push({
                      pos: new THREE.Vector3(pl.origin.x + cursorX + 7, sy, pz),
                      dirX: 1,
                    });
                    realPinSpecs.push({
                      pos: new THREE.Vector3(pl.origin.x + cursorX + bw - 7, sy, pz),
                      dirX: -1,
                    });
                  }
                }
                cursorX += bw + pT;
              }
            } catch {
              // ignore individual module hole error
            }
          }

          const totalPins = Math.max(1, realPinSpecs.length);
          for (const ps of realPinSpecs) {
            const pin = new THREE.Mesh(shelfPinGeo, steelMat);
            pin.rotation.z = Math.PI / 2;
            pin.position.copy(ps.pos);
            tempHardwareGroup.add(pin);
            animatedHardwarePins.push({
              mesh: pin,
              stage: 5,
              targetPos: pin.position.clone(),
              slideOffset: new THREE.Vector3(ps.dirX * 65, 0, 0),
              index: pinIdx++,
              total: totalPins,
            });
          }
          curScene.add(tempHardwareGroup);

          stagedSession = {
            groups,
            hiddenSceneObjs,
            prevBg,
            prevShadowEnabled,
            prevExposure,
            groupHighlightMats,
            cabBox,
            tempLights,
            tempEdgeLines,
            tempHardwareGroup,
            animatedHardwarePins,
            origCamPos: curCam.position.clone(),
            origTarget: curCtrl.target.clone(),
            cabinetCenter,
            heroDist,
            spreadCenter: new THREE.Vector3(cabinetCenter.x, cabinetCenter.y * 0.45, cabinetCenter.z),
            spreadSpanX: Math.max(3200, maxRowActualW),
          };
          return true;
        },
        renderFrame: (tNorm: number) => {
          const s = stagedSession;
          const curRenderer = rendererRef.current;
          const curScene = sceneRef.current;
          const curCam = perspCamRef.current;
          const curCtrl = controlsRef.current;
          if (!s || !curRenderer || !curScene || !curCam || !curCtrl) return;

          const tmpEuler = new THREE.Euler();
          const tmpQuat = new THREE.Quaternion();
          const tmpWorldCenter = new THREE.Vector3();
          const tmpWorldPos = new THREE.Vector3();
          const tmpRel = new THREE.Vector3();
          const yAxis = new THREE.Vector3(0, 1, 0);

          for (const grp of s.groups) {
            const pose = computeRaniPartPose(
              grp.stage,
              tNorm,
              grp.indexInStage,
              grp.totalInStage,
              grp.role
            );
            const hlMat = s.groupHighlightMats?.get(grp.id);
            if (hlMat) {
              hlMat.opacity = pose.visible && pose.activeHighlight ? Math.min(0.95, pose.activeHighlight) : 0;
            }

            for (const mem of grp.members) {
              mem.obj.matrixAutoUpdate = true;
              mem.obj.visible = pose.visible;
              mem.obj.castShadow = false;
              mem.obj.receiveShadow = false;
              if (!pose.visible) continue;

              if (pose.spreadFactor > 0.0001) {
                const sf = pose.spreadFactor;
                tmpEuler.set(
                  grp.spreadEuler.x * sf,
                  grp.spreadEuler.y * sf,
                  grp.spreadEuler.z * sf,
                  "XYZ"
                );
                tmpQuat.setFromEuler(tmpEuler);
                tmpWorldCenter.copy(grp.targetCenter).lerp(grp.spreadCenter, sf);
                tmpRel.copy(mem.relOffsetFromGroup).applyQuaternion(tmpQuat);
                tmpWorldPos.copy(tmpWorldCenter).add(tmpRel);
                if (mem.obj.parent) mem.obj.parent.worldToLocal(tmpWorldPos);
                mem.obj.position.copy(tmpWorldPos);
                mem.obj.quaternion.copy(tmpQuat).multiply(mem.origQuat);
                mem.obj.updateMatrix();
              } else if (Math.abs(pose.doorSwingRad) > 0.001) {
                // Realistic door swing around its own hinge edge!
                tmpQuat.setFromAxisAngle(yAxis, pose.doorSwingRad);
                tmpRel.copy(mem.relOffsetFromHinge).applyQuaternion(tmpQuat);
                tmpWorldPos
                  .copy(grp.hingePivotWorld)
                  .add(tmpRel)
                  .add(new THREE.Vector3(pose.offsetX, pose.offsetY, pose.offsetZ));
                if (mem.obj.parent) mem.obj.parent.worldToLocal(tmpWorldPos);
                mem.obj.position.copy(tmpWorldPos);
                mem.obj.quaternion.copy(tmpQuat).multiply(mem.origQuat);
                mem.obj.updateMatrix();
              } else {
                mem.obj.position.set(
                  mem.origPos.x + pose.offsetX,
                  mem.origPos.y + pose.offsetY,
                  mem.origPos.z + pose.offsetZ
                );
                mem.obj.quaternion.copy(mem.origQuat);
                mem.obj.updateMatrix();
              }
            }
          }

          // Camera choreography matching Rani F3M8:
          // - [0.00..0.11] Intro: clean 3/4 hero view
          // - [0.11..0.25] Inventory spread: smooth crane UP to crisp top-down overview of all panels
          // - [0.25..0.92] Step-by-step assembly: centered 3/4 front view sweeping gently -18 deg -> +18 deg
          // - [0.92..1.00] Outro: crisp final 3/4 showroom hero
          const fovRad = (curCam.fov * Math.PI) / 180;
          const topDownDist = Math.max(4200, (s.spreadSpanX * 0.62) / (Math.tan(fovRad / 2) * Math.max(1.2, curCam.aspect)));

          if (tNorm < 0.09) {
            const azim = -0.26;
            curCam.position.set(
              s.cabinetCenter.x + Math.sin(azim) * s.heroDist,
              s.cabinetCenter.y * 1.06,
              s.cabinetCenter.z + Math.cos(azim) * s.heroDist
            );
            curCtrl.target.copy(s.cabinetCenter);
          } else if (tNorm < 0.21) {
            const u = Math.min(1, (tNorm - 0.09) / 0.085);
            const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
            const startPos = new THREE.Vector3(
              s.cabinetCenter.x + Math.sin(-0.26) * s.heroDist,
              s.cabinetCenter.y * 1.06,
              s.cabinetCenter.z + Math.cos(-0.26) * s.heroDist
            );
            const topPos = new THREE.Vector3(
              s.spreadCenter.x,
              s.spreadCenter.y + topDownDist,
              s.spreadCenter.z + topDownDist * 0.22
            );
            curCam.position.copy(startPos).lerp(topPos, ease);
            curCtrl.target.copy(s.cabinetCenter).lerp(s.spreadCenter, ease);
          } else if (tNorm < 0.94) {
            // Dynamic Close-Up Camera Director:
            // Zooms gracefully into each active joinery zone (base -> top Minifix corner -> back -> shelves -> drawers -> hinge edge)
            const buildT = (tNorm - 0.21) / 0.73;
            const settleU = Math.min(1, buildT / 0.06);
            const settleEase = 1 - Math.pow(1 - settleU, 3);

            // Calm, steady Master Establishing Camera (never lunges wildly in/out; macro details live in the PiP 3D Macro Lens!)
            const smoothWave = Math.sin(buildT * Math.PI * 2);
            const focusOffsetY = smoothWave * 45;
            const focusOffsetX = 0;
            const zoomFactor = 0.96 - 0.05 * Math.sin(buildT * Math.PI);
            const stageAzim = -0.30 + buildT * 0.58;

            const focusTarget = new THREE.Vector3(
              s.cabinetCenter.x + focusOffsetX,
              Math.max(220, s.cabinetCenter.y + focusOffsetY),
              s.cabinetCenter.z
            );
            const targetCam = new THREE.Vector3(
              focusTarget.x + Math.sin(stageAzim) * (s.heroDist * zoomFactor),
              Math.max(420, focusTarget.y * 1.08),
              focusTarget.z + Math.cos(stageAzim) * (s.heroDist * zoomFactor)
            );
            const topPos = new THREE.Vector3(
              s.spreadCenter.x,
              s.spreadCenter.y + topDownDist,
              s.spreadCenter.z + topDownDist * 0.22
            );
            curCam.position.copy(topPos).lerp(targetCam, settleEase);
            curCtrl.target.copy(s.spreadCenter).lerp(focusTarget, settleEase);
          } else {
            const azim = 0.28;
            curCam.position.set(
              s.cabinetCenter.x + Math.sin(azim) * s.heroDist,
              s.cabinetCenter.y * 1.06,
              s.cabinetCenter.z + Math.cos(azim) * s.heroDist
            );
            curCtrl.target.copy(s.cabinetCenter);
          }

          // Animate 3D CNC holes, Minifix bolts, wooden dowels & System-32 shelf pins during assembly stages!
          if (s.tempHardwareGroup) {
            const showHw = tNorm >= 0.32 && tNorm < 0.86;
            s.tempHardwareGroup.visible = showHw;
            if (showHw) {
              // Real System-32 multi-holes only appear AFTER side panels are settled (tNorm >= 0.46) so zero holes float in mid-air!
              const showMultiHoles = tNorm >= 0.46 && tNorm < 0.86;
              s.tempHardwareGroup.children.forEach((ch) => {
                if (ch.name === "__birim_video_multihole_holder") {
                  ch.visible = showMultiHoles;
                }
              });
              for (const hp of s.animatedHardwarePins) {
                const winA = hp.stage === 3 ? 0.32 : 0.56;
                const winB = hp.stage === 3 ? 0.44 : 0.65;
                const u = Math.max(0, Math.min(1, (tNorm - winA) / Math.max(0.01, winB - winA)));
                const rem = Math.pow(1 - u, 3);
                hp.mesh.visible = tNorm >= winA - 0.02;
                hp.mesh.position.set(
                  hp.targetPos.x + hp.slideOffset.x * rem,
                  hp.targetPos.y + hp.slideOffset.y * rem,
                  hp.targetPos.z + hp.slideOffset.z * rem
                );
              }
            }
          }

          curCam.lookAt(curCtrl.target);
          curCam.updateMatrixWorld();
          curRenderer.render(curScene, curCam);
        },
        renderMacroInsetFrame: (tNorm: number): { anchorScreenNorm?: [number, number] } | null => {
          const s = stagedSession;
          const curRenderer = rendererRef.current;
          const curScene = sceneRef.current;
          const curCam = perspCamRef.current;
          if (!s || !curRenderer || !curScene || !curCam || !s.cabBox) return null;
          if (tNorm < 0.21 || tNorm >= 0.94) return null;

          // 1) Determine exact 3D joint anchor on the real cabinet for the active stage
          const cb = s.cabBox;
          const jointTarget = new THREE.Vector3();
          const camOffset = new THREE.Vector3();

          if (tNorm < 0.32) {
            // Plinth & leveling foot joint (bottom-left front corner)
            jointTarget.set(cb.min.x + 140, cb.min.y + 85, cb.max.z - 40);
            camOffset.set(-340, 180, 520);
          } else if (tNorm < 0.46) {
            // Top-left Minifix cam & wooden dowel joint
            jointTarget.set(cb.min.x + 42, cb.max.y - 42, cb.max.z - 90);
            camOffset.set(290, -140, 480);
          } else if (tNorm < 0.56) {
            // Rear back-panel 8mm groove corner
            jointTarget.set(cb.max.x - 48, s.cabinetCenter.y + 180, cb.min.z + 30);
            camOffset.set(420, 160, 440);
          } else if (tNorm < 0.68) {
            // System-32 Ø5mm shelf pin & side upright holes
            jointTarget.set(cb.min.x + 28, s.cabinetCenter.y + 80, cb.max.z - 75);
            camOffset.set(320, 95, 430);
          } else if (tNorm < 0.78) {
            // Drawer concealed runner & front 4D orange locking latch
            jointTarget.set(s.cabinetCenter.x + 60, cb.min.y + 240, cb.max.z - 30);
            camOffset.set(-360, 175, 520);
          } else {
            // Ø35mm soft-close cup hinge & 3-way adjustment screws
            jointTarget.set(cb.max.x - 32, s.cabinetCenter.y + 220, cb.max.z - 18);
            camOffset.set(-340, 110, 460);
          }

          // Project jointTarget using CURRENT wide master camera BEFORE switching to macro camera!
          const proj = jointTarget.clone().project(curCam);
          const anchorScreenNorm: [number, number] | undefined =
            proj.z >= -1 && proj.z <= 1
              ? [(proj.x + 1) * 0.5, (1 - proj.y) * 0.5]
              : undefined;

          // Save wide camera pose, render genuine close-up 3D Macro view, then restore wide pose
          const savedPos = curCam.position.clone();
          const savedQuat = curCam.quaternion.clone();
          const savedFov = curCam.fov;

          curCam.fov = 30;
          curCam.updateProjectionMatrix();
          curCam.position.copy(jointTarget).add(camOffset);
          curCam.lookAt(jointTarget);
          curCam.updateMatrixWorld();
          curRenderer.render(curScene, curCam);

          curCam.fov = savedFov;
          curCam.updateProjectionMatrix();
          curCam.position.copy(savedPos);
          curCam.quaternion.copy(savedQuat);
          curCam.updateMatrixWorld();

          return { anchorScreenNorm };
        },
                applyStepFreeOrbit: (tNorm: number) => {
          const s = stagedSession;
          const curRenderer = rendererRef.current;
          const curScene = sceneRef.current;
          const curCam = perspCamRef.current;
          if (!s || !curRenderer || !curScene || !curCam) return;

          const tmpEuler = new THREE.Euler();
          const tmpQuat = new THREE.Quaternion();
          const tmpWorldCenter = new THREE.Vector3();
          const tmpWorldPos = new THREE.Vector3();
          const tmpRel = new THREE.Vector3();
          const yAxis = new THREE.Vector3(0, 1, 0);

          for (const grp of s.groups) {
            const pose = computeRaniPartPose(
              grp.stage,
              tNorm,
              grp.indexInStage,
              grp.totalInStage,
              grp.role
            );
            for (const mem of grp.members) {
              mem.obj.matrixAutoUpdate = true;
              mem.obj.visible = pose.visible;
              mem.obj.castShadow = false;
              mem.obj.receiveShadow = false;
              if (!pose.visible) continue;
              if (pose.spreadFactor > 0.0001) {
                const sf = pose.spreadFactor;
                tmpEuler.set(grp.spreadEuler.x * sf, grp.spreadEuler.y * sf, grp.spreadEuler.z * sf, "XYZ");
                tmpQuat.setFromEuler(tmpEuler);
                tmpWorldCenter.copy(grp.targetCenter).lerp(grp.spreadCenter, sf);
                tmpRel.copy(mem.relOffsetFromGroup).applyQuaternion(tmpQuat);
                tmpWorldPos.copy(tmpWorldCenter).add(tmpRel);
                if (mem.obj.parent) mem.obj.parent.worldToLocal(tmpWorldPos);
                mem.obj.position.copy(tmpWorldPos);
                mem.obj.quaternion.copy(tmpQuat).multiply(mem.origQuat);
                mem.obj.updateMatrix();
              } else if (Math.abs(pose.doorSwingRad) > 0.001) {
                tmpQuat.setFromAxisAngle(yAxis, pose.doorSwingRad);
                tmpRel.copy(mem.relOffsetFromHinge).applyQuaternion(tmpQuat);
                tmpWorldPos
                  .copy(grp.hingePivotWorld)
                  .add(tmpRel)
                  .add(new THREE.Vector3(pose.offsetX, pose.offsetY, pose.offsetZ));
                if (mem.obj.parent) mem.obj.parent.worldToLocal(tmpWorldPos);
                mem.obj.position.copy(tmpWorldPos);
                mem.obj.quaternion.copy(tmpQuat).multiply(mem.origQuat);
                mem.obj.updateMatrix();
              } else {
                mem.obj.position.set(
                  mem.origPos.x + pose.offsetX,
                  mem.origPos.y + pose.offsetY,
                  mem.origPos.z + pose.offsetZ
                );
                mem.obj.quaternion.copy(mem.origQuat);
                mem.obj.updateMatrix();
              }
            }
          }

          if (s.tempHardwareGroup) {
            const showHw = tNorm >= 0.30 && tNorm < 0.80;
            s.tempHardwareGroup.visible = showHw;
            if (showHw) {
              for (const hp of s.animatedHardwarePins) {
                const winA = hp.stage === 3 ? 0.32 : 0.56;
                const winB = hp.stage === 3 ? 0.44 : 0.65;
                const u = Math.max(0, Math.min(1, (tNorm - winA) / Math.max(0.01, winB - winA)));
                const rem = Math.pow(1 - u, 3);
                hp.mesh.visible = tNorm >= winA - 0.02;
                hp.mesh.position.set(
                  hp.targetPos.x + hp.slideOffset.x * rem,
                  hp.targetPos.y + hp.slideOffset.y * rem,
                  hp.targetPos.z + hp.slideOffset.z * rem
                );
              }
            }
          }
          // Leave OrbitControls & camera free so user can rotate/zoom 360 deg around the active assembly step!
          needsRenderRef.current = true;
          curRenderer.render(curScene, curCam);
        },
        end: () => {
          const s = stagedSession;
          stagedSession = null;
          if (!s) return;
          const curScene = sceneRef.current;
          const curRenderer = rendererRef.current;
          if (curRenderer) {
            curRenderer.shadowMap.enabled = s.prevShadowEnabled;
            if (typeof (s as { prevExposure?: number }).prevExposure === 'number') curRenderer.toneMappingExposure = (s as { prevExposure?: number }).prevExposure!;
            curRenderer.shadowMap.needsUpdate = true;
          }
          if (s.tempEdgeLines.length > 0) {
            const matsToDispose = new Set<THREE.Material>();
            s.tempEdgeLines.forEach((el) => {
              el.parent?.remove(el);
              el.geometry.dispose();
              if (el.material && !Array.isArray(el.material)) matsToDispose.add(el.material);
            });
            matsToDispose.forEach((m) => m.dispose());
          }
          if (curScene) {
            if (s.tempHardwareGroup) {
              curScene.remove(s.tempHardwareGroup);
              const geos = new Set<THREE.BufferGeometry>();
              const mats = new Set<THREE.Material>();
              s.tempHardwareGroup.traverse((o) => {
                if ((o as THREE.InstancedMesh).isInstancedMesh) {
                  (o as THREE.InstancedMesh).dispose();
                  return;
                }
                const m = o as THREE.Mesh;
                if (m.isMesh) {
                  if (m.geometry && !m.geometry.userData?.__birimShared) geos.add(m.geometry);
                  if (m.material && !Array.isArray(m.material) && !m.material.userData?.__birimShared) {
                    mats.add(m.material);
                  }
                }
              });
              geos.forEach((g) => g.dispose());
              mats.forEach((m) => m.dispose());
            }
            s.tempLights.forEach((l) => curScene.remove(l));
            curScene.background = s.prevBg;
          }
          s.hiddenSceneObjs.forEach((h) => {
            h.obj.visible = h.prevVis;
          });
          for (const grp of s.groups) {
            for (const mem of grp.members) {
              mem.obj.position.copy(mem.origPos);
              mem.obj.quaternion.copy(mem.origQuat);
              mem.obj.visible = mem.origVisible;
              mem.obj.castShadow = mem.origCastShadow;
              mem.obj.receiveShadow = mem.origReceiveShadow;
              mem.obj.updateMatrix();
              mem.obj.matrixAutoUpdate = mem.origMatrixAuto;
            }
          }
          if (perspCamRef.current && controlsRef.current) {
            perspCamRef.current.position.copy(s.origCamPos);
            controlsRef.current.target.copy(s.origTarget);
            perspCamRef.current.lookAt(s.origTarget);
            controlsRef.current.update();
          }
          needsRenderRef.current = true;
        },
      };

      const isAuditMode =
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).has("audit");
      const defaultBaseCyan = new THREE.Color(0x0ea5e9);
      const flashCyan = new THREE.Color(0xf0f9ff);
      const tmpBaseCol = new THREE.Color();
      const tmpPulseCol = new THREE.Color();

      let animId: number | null = null;
      let isDisposed = false;
      let idleTickStreak = 0;
      let lastDimSyncMs = 0;
      let slowFrameSumMs = 0;
      let slowFrameCount = 0;
      let fastFrameSumMs = 0;
      let fastFrameCount = 0;
      let lastGovernorTriggerMs = 0;

      const scheduleNextFrame = () => {
        if (isDisposed || animId !== null) return;
        animId = requestAnimationFrame(animate);
      };

      const wakeLoop = () => {
        if (isDisposed) return;
        idleTickStreak = 0;
        scheduleNextFrame();
      };

      if (wakeRenderLoopRef) {
        wakeRenderLoopRef.current = wakeLoop;
      }

      const animate = () => {
        animId = null;
        if (isDisposed) return;
        if (pausedRef.current) return;
        const curControls = controlsRef.current;
        const curRenderer = rendererRef.current;
        const curScene = sceneRef.current;
        if (!curControls || !curRenderer || !curScene) return;

        let isFlying = false;
        const flight = cameraFlightRef.current;
        if (flight && perspCamRef.current) {
          const nowMs = performance.now();
          const rawT = Math.min(1, Math.max(0, (nowMs - flight.startTime) / Math.max(1, flight.durationMs)));
          const ease = rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;
          perspCamRef.current.position.lerpVectors(flight.startPos, flight.endPos, ease);
          curControls.target.lerpVectors(flight.startTarget, flight.endTarget, ease);
          perspCamRef.current.lookAt(curControls.target);
          isFlying = true;
          needsRenderRef.current = true;
          if (rawT >= 1) {
            cameraFlightRef.current = null;
            if (curRenderer.shadowMap.enabled) {
              curRenderer.shadowMap.needsUpdate = true;
            }
          }
        }
        const updated = curControls.update();
        let isWallPulsing = false;
        const wallPulse = wallPulseRef.current;
        if (wallPulse && roomArchGroupRef.current) {
          const rawP = (performance.now() - wallPulse.startTime) / Math.max(1, wallPulse.durationMs);
          const clampedP = Math.min(1, Math.max(0, rawP));
          // Fast bright attack (0..0.22) followed by smooth ease-out decay (0.22..1)
          const env =
            clampedP >= 1
              ? 0
              : clampedP < 0.22
                ? clampedP / 0.22
                : Math.pow(1 - (clampedP - 0.22) / 0.78, 1.65);

          roomArchGroupRef.current.traverse((node) => {
            if (node.userData?.isRoomWallGroup && node.userData.wallId === wallPulse.wallId) {
              node.traverse((child) => {
                if (child.userData?.isWallFocusRail && child instanceof THREE.Mesh) {
                  const mat = child.material as THREE.MeshBasicMaterial;
                  if (mat && mat.isMeshBasicMaterial) {
                    const baseOp = typeof child.userData.baseOpacity === "number" ? child.userData.baseOpacity : 0.85;
                    if (typeof child.userData.baseColorHex === "number") {
                      tmpBaseCol.setHex(child.userData.baseColorHex);
                    } else {
                      tmpBaseCol.copy(defaultBaseCyan);
                    }
                    tmpPulseCol.copy(tmpBaseCol).lerp(flashCyan, env * 0.85);
                    mat.opacity = Math.min(1, baseOp + (1 - baseOp) * env);
                    mat.color.copy(clampedP >= 1 ? tmpBaseCol : tmpPulseCol);
                  }
                  const railAxis = child.userData.railAxis as "horiz" | "vert" | "bracket" | undefined;
                  const thicknessBoost = 1 + 0.75 * env;
                  if (railAxis === "horiz") {
                    child.scale.set(1, clampedP >= 1 ? 1 : thicknessBoost, clampedP >= 1 ? 1 : thicknessBoost);
                  } else if (railAxis === "vert") {
                    child.scale.set(clampedP >= 1 ? 1 : thicknessBoost, 1, clampedP >= 1 ? 1 : thicknessBoost);
                  } else if (railAxis === "bracket") {
                    const bScale = 1 + 0.14 * env;
                    child.scale.set(clampedP >= 1 ? 1 : bScale, clampedP >= 1 ? 1 : bScale, 1);
                  }
                } else if (
                  child.userData?.isWallBadgeSprite &&
                  (child instanceof THREE.Mesh || child instanceof THREE.Sprite)
                ) {
                  const bsx = typeof child.userData.baseScaleX === "number" ? child.userData.baseScaleX : 1;
                  const bsy = typeof child.userData.baseScaleY === "number" ? child.userData.baseScaleY : 1;
                  const s = clampedP >= 1 ? 1 : 1 + 0.22 * env;
                  child.scale.set(bsx * s, bsy * s, 1);
                  const mat = child.material as THREE.MeshBasicMaterial | THREE.SpriteMaterial;
                  if (mat) {
                    const baseOp = typeof child.userData.baseOpacity === "number" ? child.userData.baseOpacity : 0.92;
                    mat.opacity = clampedP >= 1 ? baseOp : Math.min(1, baseOp + (1 - baseOp) * env);
                  }
                } else if (
                  child.userData?.isRoomWall &&
                  child.userData.wallId === wallPulse.wallId &&
                  child instanceof THREE.Mesh
                ) {
                  const mat = child.material as THREE.MeshStandardMaterial;
                  if (mat && mat.isMeshStandardMaterial && mat.userData?.isIsolatedSelectedWallMat) {
                    const baseEm =
                      typeof mat.userData.baseEmissiveIntensity === "number"
                        ? mat.userData.baseEmissiveIntensity
                        : 0;
                    mat.emissive.setHex(0x0ea5e9);
                    mat.emissiveIntensity = clampedP >= 1 ? baseEm : baseEm + 0.28 * env;
                  }
                }
              });
            }
          });

          if (clampedP >= 1) {
            wallPulseRef.current = null;
            needsRenderRef.current = true;
          } else {
            isWallPulsing = true;
            needsRenderRef.current = true;
          }
        }
        const shouldRender = Boolean(needsRenderRef.current || updated || isFlying || isWallPulsing);
        let isMorphingHandles = false;
        if (shouldRender) {
          idleTickStreak = 0;
          const t0 = performance.now();
          const cam = (curControls.object as THREE.Camera) || perspCamRef.current;
          if (cam) {
            // Guarantee 0-frame lock between every cabinet module in meshGroup and its belongings in interiorPropsGroup
            const mGrp = meshGroupRef.current;
            const pGrp = interiorPropsGroupRef.current;
            if (mGrp && pGrp && pGrp.visible && pGrp.children.length > 0) {
              for (let pi = 0; pi < pGrp.children.length; pi++) {
                const ph = pGrp.children[pi];
                const phModId = ph.userData?.moduleId;
                const phModIdx = ph.userData?.moduleIndex;
                let liveMod: THREE.Object3D | undefined;
                for (let mi = 0; mi < mGrp.children.length; mi++) {
                  const cand = mGrp.children[mi];
                  if (
                    (phModId && cand.userData?.moduleId === phModId) ||
                    (typeof phModIdx === "number" && cand.userData?.moduleIndex === phModIdx)
                  ) {
                    liveMod = cand;
                    break;
                  }
                }
                if (
                  liveMod &&
                  (Math.abs(ph.position.x - liveMod.position.x) > 0.05 ||
                    Math.abs(ph.position.y - liveMod.position.y) > 0.05 ||
                    Math.abs(ph.position.z - liveMod.position.z) > 0.05 ||
                    Math.abs(ph.rotation.y - liveMod.rotation.y) > 0.0005 ||
                    Math.abs(ph.scale.x - liveMod.scale.x) > 0.001 ||
                    Math.abs(ph.scale.y - liveMod.scale.y) > 0.001 ||
                    Math.abs(ph.scale.z - liveMod.scale.z) > 0.001)
                ) {
                  ph.position.copy(liveMod.position);
                  ph.rotation.copy(liveMod.rotation);
                  ph.scale.copy(liveMod.scale);
                  ph.updateMatrix();
                  ph.updateMatrixWorld(true);
                }
              }
            }
            if (roomArchGroupRef.current && cam) {
              const cp = cam.position;
              for (const ch of roomArchGroupRef.current.children) {
                if (ch.userData?.isRoomWallGroup && ch.userData.inwardNormal && ch.userData.wallMid) {
                  const wn = ch.userData.inwardNormal;
                  const wm = ch.userData.wallMid;
                  const camSideDot = (cp.x - wm.x) * wn.x + (cp.z - wm.z) * wn.z;
                  ch.visible = camSideDot >= -150;
                } else if (ch instanceof THREE.Mesh && ch.position.z < 10 && ch.geometry instanceof THREE.PlaneGeometry) {
                  ch.visible = cp.z >= -100;
                }
              }
            }
            isMorphingHandles = syncResizeHandleScreenScales(activeModFrameGroupRef.current, cam, curRenderer.domElement.clientHeight || 800, curRenderer.domElement.clientWidth || 1200);
            curRenderer.render(curScene, cam);
            if (!isOrbitingRef.current || t0 - lastDimSyncMs >= 24) {
              lastDimSyncMs = t0;
              updateProjectedDimensionLabels();
            }
          }
          const dt = performance.now() - t0;
          lastMeasuredFrameMs = dt;
          if (onSlowFrameWindow || onFastFrameWindow) {
            if (dt > 32) {
              fastFrameSumMs = 0;
              fastFrameCount = 0;
              slowFrameSumMs += dt;
              slowFrameCount += 1;
              if (slowFrameCount >= 8 && onSlowFrameWindow) {
                const nowMs = performance.now();
                if (nowMs - lastGovernorTriggerMs > 4000) {
                  lastGovernorTriggerMs = nowMs;
                  onSlowFrameWindow(slowFrameSumMs / slowFrameCount);
                }
                slowFrameSumMs = 0;
                slowFrameCount = 0;
              }
            } else {
              slowFrameSumMs = 0;
              slowFrameCount = 0;
              if (dt < 14 && onFastFrameWindow) {
                fastFrameSumMs += dt;
                fastFrameCount += 1;
                if (fastFrameCount >= 24) {
                  const nowMs = performance.now();
                  if (nowMs - lastGovernorTriggerMs > 8000) {
                    lastGovernorTriggerMs = nowMs;
                    onFastFrameWindow(fastFrameSumMs / fastFrameCount);
                  }
                  fastFrameSumMs = 0;
                  fastFrameCount = 0;
                }
              } else {
                fastFrameSumMs = 0;
                fastFrameCount = 0;
              }
            }
          }
          if (isAuditMode) {
            curRenderer.domElement.dataset.performance = JSON.stringify({
              renderCpuMs: dt,
              drawCalls: curRenderer.info.render.calls,
              triangles: curRenderer.info.render.triangles,
              geometries: curRenderer.info.memory.geometries,
              textures: curRenderer.info.memory.textures,
            });
          }
          if (onPerformanceSample) onPerformanceSample({ lastRenderMs: dt });
          needsRenderRef.current = isMorphingHandles;
        } else {
          idleTickStreak += 1;
        }

        // On-demand sleep: stop 60Hz rAF once scene & OrbitControls damping settle (0% idle CPU/battery)
        if (shouldRender || isMorphingHandles || isOrbitingRef.current || idleTickStreak < 4) {
          scheduleNextFrame();
        }
      };
      wakeLoop();
  return () => {
    isDisposed = true;
    if (wakeRenderLoopRef) {
      wakeRenderLoopRef.current = null;
    }
    if (animId !== null) {
      cancelAnimationFrame(animId);
      animId = null;
    }
  };
}
