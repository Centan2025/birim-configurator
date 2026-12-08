import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import {
  CNC_ROUTER_BIT_LIBRARY,
  DOOR_SURFACE_PRESET_TEMPLATES,
  computeDoorCrossSectionSliceMm,
  createInitialProject,
  evaluateDoorSurfaceMillingEngineering,
  evaluateUnifiedEngineeringModel,
} from "@birim/core";
import {
  AI_ARCHITECT_SAMPLE_PROMPTS,
  V4_MODULE_FAMILIES,
  V4_MODULE_TEMPLATES,
  WORLD_STANDARD_MODULE_TEMPLATES,
  parseArchitecturalPromptIntent,
  summarizeLiveProjectContext,
  synthesizeProjectFromAiIntent,
} from "@birim/catalog";
import {
  generateBOMForProject,
  generatePanelDXF,
  generateProjectCncPostProcessorBundle,
  mapCutPieceToCncPieceInput,
} from "@birim/manufacturing";
import { calculateProjectPrice } from "@birim/pricing";
import {
  V11_CATALOG_GROUPS,
  V11_DOOR_PROFILES,
  classifyTemplateGroup,
  resolveTemplateMicroSubCategory,
} from "../apps/configurator/src/v11/v11Constants";

describe("V9.5 World-Standard Harmonized Catalog, 2-Tier Categorization, AI Project Architect, AI Render & Door Surface CNC Studio", () => {
  it("expands catalog to 6 domains & 9 V4 families with harmonized modular datum heights, depths, and drawer heights", () => {
    expect(V11_CATALOG_GROUPS.map((g) => g.id)).toEqual([
      "wardrobe",
      "kitchen",
      "bathroom",
      "living",
      "contract",
      "objects",
    ]);
    expect(V4_MODULE_FAMILIES.length).toBeGreaterThanOrEqual(9);
    expect(WORLD_STANDARD_MODULE_TEMPLATES.length).toBeGreaterThanOrEqual(43);
    expect(V11_DOOR_PROFILES.length).toBe(26);
    expect(V4_MODULE_TEMPLATES.length).toBeGreaterThanOrEqual(130);

    for (const tpl of V4_MODULE_TEMPLATES) {
      if (tpl.complementaryRole || tpl.requiresFactoryValidation) continue;
      const grp = classifyTemplateGroup(tpl);
      expect(["wardrobe", "kitchen", "bathroom", "living", "contract"]).toContain(grp);
      expect(resolveTemplateMicroSubCategory(tpl).length).toBeGreaterThan(5);

      const mod = tpl.createInstance("datum_" + tpl.templateId);
      // Kitchen base datum = 820mm, Kitchen tall datum = 2150mm, Kitchen wall top datum = 2150mm
      if (grp === "kitchen" && (mod.category === "kitchen_base" || mod.category === "kitchen_island")) {
        expect(mod.dimensions.height).toBe(820);
      }
      if (grp === "kitchen" && !tpl.templateId.startsWith("v5_") && mod.category === "kitchen_tall") {
        expect(mod.dimensions.height).toBe(2150);
        expect(mod.dimensions.depth).toBe(580);
      }
      if (mod.category === "kitchen_wall" && mod.position.y > 0) {
        expect(mod.position.y + mod.dimensions.height).toBe(2150);
      }
    }
  });

  it("computes accurate CNC router-bit X-Z cross-sections, safety checks, blind pocket Z-depths (.MPR/.CIX/.XCS), DXF layers & pricing", () => {
    expect(CNC_ROUTER_BIT_LIBRARY).toHaveLength(8);
    expect(DOOR_SURFACE_PRESET_TEMPLATES).toHaveLength(14);

    const proj = createInitialProject();
    const zones = DOOR_SURFACE_PRESET_TEMPLATES[0].buildZones(600, 720, 18);
    proj.modules[0].carcass.surfaceMillingZones = zones;
    proj.modules[0].bays[0].door.surfaceMillingZones = zones;

    const slice = computeDoorCrossSectionSliceMm({
      doorWidthMm: 600,
      doorHeightMm: 720,
      thicknessMm: 18,
      sliceYMm: 360,
      zones,
    });
    expect(slice.length).toBeGreaterThan(100);

    const audit = evaluateDoorSurfaceMillingEngineering({
      doorWidthMm: 600,
      doorHeightMm: 720,
      thicknessMm: 18,
      zones,
    });
    expect(audit.ok).toBe(true);
    expect(audit.minRemainingWebMm).toBeGreaterThanOrEqual(4.5);

    const bom = generateBOMForProject(proj);
    const doorPiece = bom.cutList.find((p) => p.componentRole.startsWith("door_"))!;
    expect(doorPiece.surfaceMillingZones?.length).toBeGreaterThan(0);

    const dxf = generatePanelDXF(doorPiece);
    expect(dxf).toContain("DOOR_POCKET_");

    const cncBundle = generateProjectCncPostProcessorBundle([mapCutPieceToCncPieceInput(doorPiece)]);
    expect(cncBundle.homagMprFiles[0].content).toContain('TI="5.00"');
    expect(cncBundle.biesseCixFiles[0].content).toContain("NAME=DP,VALUE=5.00");
    expect(cncBundle.scmXcsFiles[0].content).toContain("CreateRoughFinishCut");

    const price = calculateProjectPrice(bom);
    expect(
      price.details.surchargeLines.some((s) => s.label.includes("CNC Kapak Yüzey"))
    ).toBe(true);
  });

  it("understands active project context and synthesizes clash-free 3D projects from natural-language prompts", () => {
    const initial = createInitialProject();
    const digest = summarizeLiveProjectContext(initial);
    expect(digest.primaryWallLengthMm).toBeGreaterThan(1000);

    for (const sp of AI_ARCHITECT_SAMPLE_PROMPTS) {
      const intent = parseArchitecturalPromptIntent(sp.promptTr, initial);
      const blueprint = synthesizeProjectFromAiIntent(intent, initial);
      expect(blueprint.addedOrUpdatedModulesCount).toBeGreaterThan(0);
      expect(blueprint.project.modules.length).toBeGreaterThan(0);
      const rep = evaluateUnifiedEngineeringModel(blueprint.project);
      expect(rep.findings.filter((f) => f.code === "ERR_SPATIAL_MODULE_OVERLAP")).toHaveLength(0);
    }
  });

  it("wires /api/saas/ai-architect and /api/saas/ai-render routes and UI modals cleanly", () => {
    const root = path.resolve(__dirname, "..");
    expect(
      fs.existsSync(path.join(root, "apps/configurator/src/app/api/saas/ai-architect/route.ts"))
    ).toBe(true);
    expect(
      fs.existsSync(path.join(root, "apps/configurator/src/app/api/saas/ai-render/route.ts"))
    ).toBe(true);
    expect(
      fs.existsSync(path.join(root, "apps/configurator/src/v11/AiProjectArchitectModal.tsx"))
    ).toBe(true);
    expect(
      fs.existsSync(path.join(root, "apps/configurator/src/v11/AiRenderStudioModal.tsx"))
    ).toBe(true);
  });
});
