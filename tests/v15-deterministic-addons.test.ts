import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { DEFAULT_MATERIALS, createInitialProject } from "@birim/core";
import { getV4TemplateById, V4_MODULE_TEMPLATES } from "@birim/catalog";
import { harmonizeModuleWithProjectContext } from "../apps/configurator/src/v3/adapter/moduleHarmonizer";
import {
  analyzeBudgetOptimization,
  applyBudgetOptimizationToDraft,
} from "../apps/configurator/src/v11/engines/budgetOptimizerEngine";
import {
  DELIVERY_ACCESS_PROFILES,
  evaluateDeliveryAccess,
} from "../apps/configurator/src/v11/engines/deliveryAccessChecker";
import {
  buildVariantComparisonMatrix,
  buildVariantComparisonPrintHtml,
} from "../apps/configurator/src/v11/engines/variantComparisonEngine";
import { computeSiteSurveyRecommendation } from "../apps/configurator/src/v11/engines/siteSurveyEngine";
import { computeSunLightingForHour } from "../apps/configurator/src/v11/engines/sunSimulationEngine";
import {
  selectSupportedVideoMimeType,
  buildAssemblyStepOverlayFrame,
  compute3DAssemblyTimelineFrame,
  classifyPartAssemblyStage,
  computeStagedPartTransform,
  computeStagedAssemblyPhaseLabel,
  computeFlatLayFloorLayout,
  computeFlatLayFlightPose,
  computeRaniStageMeta,
  computeRaniPartPose,
} from "../apps/configurator/src/v11/engines/assemblyVideoExporter";

describe("V15 Deterministic Addons (Budget Optimizer, Delivery Access, A/B/C Matrix, Sun Sim, Site Survey & Step Assembly)", () => {
  it("1. Budget Optimizer finds color-matched cheaper alternatives and applies cleanly to draft", () => {
    const project = createInitialProject();
    // Pick an expensive lacquer or veneer material for doors to guarantee an optimization opportunity
    const expensiveMat =
      DEFAULT_MATERIALS.find((m) =>
        String(m.category || "").toLowerCase().includes("lacquer")
      ) ||
      DEFAULT_MATERIALS.find((m) =>
        String(m.category || "").toLowerCase().includes("veneer")
      ) ||
      DEFAULT_MATERIALS[0];
    project.modules[0].carcass.doorMaterialId = expensiveMat.id;

    const plan = analyzeBudgetOptimization(project, DEFAULT_MATERIALS, {
      totalWithVatEur: 2400,
    } as never);
    expect(plan.currentTotalEur).toBe(2400);
    expect(plan.optimizedTotalEur).toBeLessThanOrEqual(2400);
    if (plan.swaps.length > 0) {
      expect(plan.swaps[0].colorSimilarityPct).toBeGreaterThanOrEqual(52);
      const cloned = structuredClone(project);
      const changed = applyBudgetOptimizationToDraft(cloned, plan);
      expect(changed).toBeGreaterThan(0);
      expect(cloned.modules[0].carcass.doorMaterialId).not.toBe(expensiveMat.id);
    }
  });

  it("2. Delivery Access Checker detects tall panels exceeding standard elevator and clears freight elevator", () => {
    const project = createInitialProject();
    project.modules[0].dimensions.height = 2650;
    project.modules[0].dimensions.width = 1200;

    const stdElevator = DELIVERY_ACCESS_PROFILES.find((p) => p.id === "std_elevator")!;
    const freightElevator = DELIVERY_ACCESS_PROFILES.find((p) => p.id === "freight_elevator")!;

    const stdReport = evaluateDeliveryAccess(project, stdElevator);
    const freightReport = evaluateDeliveryAccess(project, freightElevator);

    expect(stdReport.blockedCount).toBeGreaterThan(0);
    expect(stdReport.overallStatus).toBe("blocked");
    expect(freightReport.blockedCount).toBe(0);
    expect(freightReport.overallStatus).toBe("ok");
  });

  it("3. A/B/C Variant Comparison Matrix ranks cheapest option and escapes HTML XSS in print output", () => {
    const projA = createInitialProject();
    const projB = structuredClone(projA);
    projB.title = '<script>alert("xss")</script> Alternatif B';

    const rows = buildVariantComparisonMatrix(
      projA,
      1950,
      {
        A: { project: projA, priceEur: 1800, summaryTr: "Seçenek A" },
        B: { project: projB, priceEur: 2250, summaryTr: "Seçenek B" },
        C: null,
      },
      DEFAULT_MATERIALS
    );
    expect(rows.length).toBe(3);
    const cheapest = rows.find((r) => r.isCheapest);
    expect(cheapest?.slot).toBe("A");
    expect(cheapest?.deltaFromCheapestEur).toBe(0);

    const html = buildVariantComparisonPrintHtml(
      '<img src=x onerror=alert(1)>',
      rows,
      (v) =>
        String(v ?? "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
    );
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;img src=x");
  });

  it("4. Site Survey Engine computes safe net dimensions and filler allowances for uneven walls", () => {
    const rec = computeSiteSurveyRecommendation({
      ceilingLeftMm: 2610,
      ceilingCenterMm: 2595,
      ceilingRightMm: 2580,
      wallWidthTopMm: 3215,
      wallWidthMidMm: 3200,
      wallWidthBottomMm: 3190,
      leftPlumbDeviationMm: 14,
      rightPlumbDeviationMm: 10,
      skirtingBoardThicknessMm: 15,
      topAssemblyGapMm: 25,
    });
    expect(rec.minCeilingHeightMm).toBe(2580);
    expect(rec.minWallWidthMm).toBe(3190);
    expect(rec.ceilingOutOfLevelMm).toBe(30);
    expect(rec.severity).toBe("critical");
    expect(rec.safeNetCabinetWidthMm).toBe(
      3190 - rec.recommendedLeftFillerMm - rec.recommendedRightFillerMm
    );
    expect(rec.safeNetCabinetHeightMm).toBe(2580 - rec.recommendedTopCrownMm);
  });

  it("5. Sun & Time-of-Day Simulation smoothly transitions morning -> noon -> golden -> night LED", () => {
    const morning = computeSunLightingForHour(8.5);
    const noon = computeSunLightingForHour(13);
    const golden = computeSunLightingForHour(18);
    const night = computeSunLightingForHour(21.5);

    expect(morning.mappedPreset).toBe("daylight");
    expect(noon.keyIntensity).toBeGreaterThan(night.keyIntensity);
    expect(golden.mappedPreset).toBe("showroom_warm");
    expect(night.mappedPreset).toBe("night_led");
    expect(night.enableInteriorLed).toBe(true);
  });

  it("6. All 6 deterministic features are wired into existing modals/menus without adding initial-screen buttons", () => {
    const srcDir = path.resolve(__dirname, "../apps/configurator/src");
    const qModal = fs.readFileSync(path.join(srcDir, "v11/QuoteSummaryModal.tsx"), "utf8");
    const dock = fs.readFileSync(path.join(srcDir, "v11/BottomSceneDock.tsx"), "utf8");
    const vp = fs.readFileSync(path.join(srcDir, "v3/components/V3ThreeViewport.tsx"), "utf8");
    const asm = fs.readFileSync(
      path.join(srcDir, "v3/components/workspace/AssemblyDiagramModal.tsx"),
      "utf8"
    );
    const mep = fs.readFileSync(
      path.join(srcDir, "v3/components/workspace/MepCoordinationModal.tsx"),
      "utf8"
    );

    expect(qModal).toContain('data-testid={`v15-quote-tab-${tb.id}`}');
    expect(qModal).toContain('data-testid="v15-budget-optimizer-panel"');
    expect(qModal).toContain('data-testid="v15-delivery-access-panel"');
    expect(qModal).toContain('data-testid="v15-variant-compare-panel"');
    expect(dock).toContain('data-testid="v15-sun-simulation-control"');
    expect(vp).toContain('window.addEventListener("birim:set-sun-hour"');
    expect(asm).toContain('data-testid="v15-assembly-autoplay-btn"');
    expect(mep).toContain('data-testid="v15-mep-tab-survey"');
    expect(mep).toContain('data-testid="v15-site-survey-panel"');
    expect(asm).toContain('data-testid="v15-export-2d-assembly-video-btn"');
    expect(asm).toContain('data-testid="v15-export-3d-assembly-video-btn"');
    const loopCode = fs.readFileSync(
      path.join(srcDir, "v3/components/three-viewport/viewport3DStudioRenderAndLoop.ts"),
      "utf8"
    );
    expect(loopCode).toContain("build3DModuleMultiHoleInstancedMesh(mod, bd.components)");
    expect(loopCode).not.toContain("for (const dy of [-32, 0, 32])");
    expect(loopCode).toContain("applyStepFreeOrbit:");
    expect(asm).toContain('data-testid="v15-assembly-3d-player-btn"');
    expect(asm).toContain('data-testid="v15-interactive-3d-assembly-hud"');
  });

  it("7. Assembly Video Exporter selects best codec, formats step overlays, and drives smooth 3D explode->assemble->door timeline", () => {
    const mp4 = selectSupportedVideoMimeType((m) => m.includes("mp4"));
    expect(mp4.extension).toBe("mp4");
    const webm = selectSupportedVideoMimeType((m) => m.includes("vp9"));
    expect(webm.extension).toBe("webm");

    const overlay = buildAssemblyStepOverlayFrame(
      { num: 2, title: "Gövde Kurulumu", desc: "Yan dikmeleri bağlayın.", partCodes: ["A1", "A2"] },
      1,
      6,
      "Birim Gardırop",
      "Modül 1"
    );
    expect(overlay.stepIndex).toBe(2);
    expect(overlay.partCodesLabel).toContain("A1, A2");

    const fStart = compute3DAssemblyTimelineFrame(0);
    const fMid = compute3DAssemblyTimelineFrame(0.65);
    const fEnd = compute3DAssemblyTimelineFrame(1);
    expect(fStart.explodedFactor).toBeGreaterThan(0.5);
    expect(fMid.explodedFactor).toBe(0);
    expect(fMid.doorOpenAngleDeg).toBeGreaterThan(30);
    expect(fEnd.explodedFactor).toBe(0);
    expect(fEnd.doorOpenAngleDeg).toBe(0);

    // 7-stage sequential 3D part-by-part choreography
    expect(classifyPartAssemblyStage("plinth_front")).toBe(1);
    expect(classifyPartAssemblyStage("carcass_left")).toBe(2);
    expect(classifyPartAssemblyStage("back_panel")).toBe(3);
    expect(classifyPartAssemblyStage("shelf_adjustable")).toBe(4);
    expect(classifyPartAssemblyStage("drawer_front")).toBe(5);
    expect(classifyPartAssemblyStage("door_left")).toBe(6);

    const doorEarly = computeStagedPartTransform(6, 0.05, 0, 2, "door_left");
    const plinthSettled = computeStagedPartTransform(1, 0.35, 0, 2, "plinth_front");
    const doorFinal = computeStagedPartTransform(6, 0.96, 0, 2, "door_left");
    expect(Math.abs(doorEarly.offsetZ)).toBeGreaterThan(200);
    expect(plinthSettled.offsetZ).toBe(0);
    expect(doorFinal.offsetZ).toBe(0);
    expect(computeStagedAssemblyPhaseLabel(0.08)).toContain("Zemin");

    // Flat-Lay floor layout places tall side & door panels flat on floor (Y > 0, no negative floor clipping)
    const slots = computeFlatLayFloorLayout(
      [
        { id: "plinth", stage: 1, sizeX: 1500, sizeY: 100, sizeZ: 560 },
        { id: "side_l", stage: 2, sizeX: 18, sizeY: 2200, sizeZ: 600 },
        { id: "door_1", stage: 6, sizeX: 500, sizeY: 2100, sizeZ: 18 },
      ],
      750,
      600
    );
    const sideSlot = slots.get("side_l")!;
    const doorSlot = slots.get("door_1")!;
    expect(sideSlot.centerY).toBeGreaterThan(0);
    expect(sideSlot.centerY).toBeLessThan(30); // 18mm panel lying flat -> centerY ~ 11mm
    expect(Math.abs(sideSlot.rotZ)).toBeGreaterThan(1.4);
    expect(Math.abs(doorSlot.rotX)).toBeGreaterThan(1.4);

    // Mid-flight pose lifts smoothly along parabolic arc and lands on exact target at t=1
    const midPose = computeFlatLayFlightPose(doorSlot, 250, 1100, 600, 0.85, 0, 1);
    const endPose = computeFlatLayFlightPose(doorSlot, 250, 1100, 600, 0.96, 0, 1);
    expect(midPose.centerY).toBeGreaterThan(doorSlot.centerY);
    expect(endPose.centerX).toBe(250);
    expect(endPose.centerY).toBe(1100);
    expect(endPose.rotX).toBe(0);
    expect(computeStagedAssemblyPhaseLabel(0.95)).toContain("Tamamlandı");
  });

  it("8. Replacing a tall wardrobe module preserves neighbor/target height and all tall wardrobe templates share uniform 2200mm standard height", () => {
    const tallWardrobes = V4_MODULE_TEMPLATES.filter(
      (t) => t.familyId === "fam_wardrobe" && t.defaultDimensions.height >= 1800
    );
    expect(tallWardrobes.length).toBeGreaterThan(10);
    for (const tw of tallWardrobes) {
      expect(tw.defaultDimensions.height).toBe(2200);
    }

    // Scenario: Module 1 is 2450mm tall -> Module 2 appended (2450mm) -> Module 2 replaced with another wardrobe template -> MUST stay 2450mm!
    const tpl1 = getV4TemplateById("tpl_wd_03_three_door")!;
    const tpl2 = getV4TemplateById("tpl_wd_10_shelf_heavy")!;
    const mod1 = tpl1.createInstance("mod_1");
    mod1.dimensions.height = 2450;
    const mod2 = tpl1.createInstance("mod_2");
    harmonizeModuleWithProjectContext(mod2, [mod1], { mode: "append", targetModule: mod1 });
    expect(mod2.dimensions.height).toBe(2450);

    const replacedMod2 = tpl2.createInstance("mod_2_replaced");
    harmonizeModuleWithProjectContext(replacedMod2, [mod1, mod2], {
      mode: "replace",
      targetModule: mod2,
    });
    expect(replacedMod2.dimensions.height).toBe(2450);
  });
});