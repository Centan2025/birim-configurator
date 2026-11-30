import type { DesignProject, MaterialDefinition } from "@birim/core";
import type { PricingBreakdown } from "@birim/pricing";

export interface BudgetSwapRecommendation {
  scope: "doors" | "carcass";
  fromMaterialId: string;
  fromMaterialName: string;
  fromColorHex: string;
  fromPricePerM2Eur: number;
  toMaterialId: string;
  toMaterialName: string;
  toColorHex: string;
  toPricePerM2Eur: number;
  estimatedAreaM2: number;
  estimatedSavingsEur: number;
  colorSimilarityPct: number;
  affectedModuleCount: number;
}

export interface BudgetOptimizationPlan {
  currentTotalEur: number;
  optimizedTotalEur: number;
  totalSavingsEur: number;
  savingsPct: number;
  swaps: BudgetSwapRecommendation[];
  summaryTr: string;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || "#cccccc").replace("#", "").trim();
  const norm =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "c").slice(0, 6);
  const n = Number.parseInt(norm, 16);
  if (!Number.isFinite(n)) return [200, 200, 200];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function colorDistance(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  // Perceptually weighted Euclidean RGB distance (max ~765)
  const rMean = (r1 + r2) / 2;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(
    (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db
  );
}

function resolveMaterialPrice(mat: MaterialDefinition): number {
  const raw =
    (mat as unknown as { pricePerM2Eur?: number; unitPricePerM2?: number; costPerM2Eur?: number })
      .pricePerM2Eur ??
    (mat as unknown as { unitPricePerM2?: number }).unitPricePerM2 ??
    (mat as unknown as { costPerM2Eur?: number }).costPerM2Eur;
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) return raw;
  const cat = String(mat.category || "").toLowerCase();
  if (cat.includes("lacquer") || cat.includes("lake")) return 78;
  if (cat.includes("veneer") || cat.includes("kaplama")) return 68;
  if (cat.includes("acrylic") || cat.includes("akrilik")) return 56;
  if (cat.includes("glass") || cat.includes("cam")) return 92;
  if (cat.includes("mdf")) return 38;
  return 26;
}

function findBestCheaperAlternative(
  current: MaterialDefinition,
  allMaterials: MaterialDefinition[],
  scope: "doors" | "carcass"
): { candidate: MaterialDefinition; similarityPct: number; fromPrice: number; toPrice: number } | null {
  const fromPrice = resolveMaterialPrice(current);
  const currentHex = current.colorHex || "#D6CFC2";

  const candidates = allMaterials.filter((m) => {
    if (m.id === current.id) return false;
    const cat = String(m.category || "").toLowerCase();
    if (cat.includes("glass") || cat.includes("metal") || cat.includes("mirror")) return false;
    if (scope === "carcass" && cat.includes("lacquer")) return false;
    const p = resolveMaterialPrice(m);
    return p <= fromPrice * 0.86 && fromPrice - p >= 4;
  });

  if (candidates.length === 0) return null;

  let best: { candidate: MaterialDefinition; score: number; similarityPct: number; toPrice: number } | null =
    null;

  for (const cand of candidates) {
    const dist = colorDistance(currentHex, cand.colorHex || "#D6CFC2");
    const similarityPct = Math.max(0, Math.min(100, Math.round((1 - dist / 765) * 100)));
    const toPrice = resolveMaterialPrice(cand);
    const savingsRatio = (fromPrice - toPrice) / Math.max(1, fromPrice);
    // Prioritize strong visual match (>=60%) while rewarding real unit cost reduction
    const score = similarityPct * 0.72 + savingsRatio * 100 * 0.28;
    if (!best || score > best.score) {
      best = { candidate: cand, score, similarityPct, toPrice };
    }
  }

  if (!best || best.similarityPct < 52) return null;
  return {
    candidate: best.candidate,
    similarityPct: best.similarityPct,
    fromPrice,
    toPrice: best.toPrice,
  };
}

export function analyzeBudgetOptimization(
  project: DesignProject,
  materials: MaterialDefinition[],
  pricing?: PricingBreakdown | null
): BudgetOptimizationPlan {
  const mainModules = project.modules.filter((m) => m.category !== "complementary");
  const currentTotalEur = Math.max(0, pricing?.totalWithVatEur || 0);
  const matById = new Map(materials.map((m) => [m.id, m]));

  const doorAreaByMat = new Map<string, { areaM2: number; modules: Set<string> }>();
  const carcassAreaByMat = new Map<string, { areaM2: number; modules: Set<string> }>();

  for (const mod of mainModules) {
    const wM = (mod.dimensions.width || 900) / 1000;
    const hM = (mod.dimensions.height || 2200) / 1000;
    const dM = (mod.dimensions.depth || 600) / 1000;
    const bayCount = Math.max(1, mod.bays?.length || 1);

    // Front door surface area (m²)
    const doorMatId = mod.carcass?.doorMaterialId;
    if (doorMatId && !mod.isOpenFront) {
      const prev = doorAreaByMat.get(doorMatId) || { areaM2: 0, modules: new Set<string>() };
      prev.areaM2 += wM * hM * 1.08; // 8% kerf/waste allowance
      prev.modules.add(mod.id);
      doorAreaByMat.set(doorMatId, prev);
    }

    // Carcass surface area: 2 sides + top + bottom + internal dividers + shelves
    const carcassMatId = mod.carcass?.bodyMaterialId;
    if (carcassMatId) {
      const shelfCount = (mod.bays || []).reduce((acc, b) => acc + (b.shelves?.length || 0), 0);
      const carcassM2 =
        (2 * hM * dM + 2 * wM * dM + Math.max(0, bayCount - 1) * hM * dM + shelfCount * (wM / bayCount) * dM) *
        1.12;
      const prev = carcassAreaByMat.get(carcassMatId) || { areaM2: 0, modules: new Set<string>() };
      prev.areaM2 += carcassM2;
      prev.modules.add(mod.id);
      carcassAreaByMat.set(carcassMatId, prev);
    }
  }

  const swaps: BudgetSwapRecommendation[] = [];

  for (const [matId, usage] of doorAreaByMat.entries()) {
    const curMat = matById.get(matId);
    if (!curMat) continue;
    const alt = findBestCheaperAlternative(curMat, materials, "doors");
    if (!alt) continue;
    const estimatedSavingsEur = Math.round(usage.areaM2 * (alt.fromPrice - alt.toPrice) * 1.2 * 100) / 100;
    if (estimatedSavingsEur < 10) continue;
    swaps.push({
      scope: "doors",
      fromMaterialId: curMat.id,
      fromMaterialName: curMat.name,
      fromColorHex: curMat.colorHex || "#D6CFC2",
      fromPricePerM2Eur: alt.fromPrice,
      toMaterialId: alt.candidate.id,
      toMaterialName: alt.candidate.name,
      toColorHex: alt.candidate.colorHex || "#D6CFC2",
      toPricePerM2Eur: alt.toPrice,
      estimatedAreaM2: Math.round(usage.areaM2 * 10) / 10,
      estimatedSavingsEur,
      colorSimilarityPct: alt.similarityPct,
      affectedModuleCount: usage.modules.size,
    });
  }

  for (const [matId, usage] of carcassAreaByMat.entries()) {
    const curMat = matById.get(matId);
    if (!curMat) continue;
    const alt = findBestCheaperAlternative(curMat, materials, "carcass");
    if (!alt) continue;
    const estimatedSavingsEur = Math.round(usage.areaM2 * (alt.fromPrice - alt.toPrice) * 1.2 * 100) / 100;
    if (estimatedSavingsEur < 10) continue;
    swaps.push({
      scope: "carcass",
      fromMaterialId: curMat.id,
      fromMaterialName: curMat.name,
      fromColorHex: curMat.colorHex || "#D6CFC2",
      fromPricePerM2Eur: alt.fromPrice,
      toMaterialId: alt.candidate.id,
      toMaterialName: alt.candidate.name,
      toColorHex: alt.candidate.colorHex || "#D6CFC2",
      toPricePerM2Eur: alt.toPrice,
      estimatedAreaM2: Math.round(usage.areaM2 * 10) / 10,
      estimatedSavingsEur,
      colorSimilarityPct: alt.similarityPct,
      affectedModuleCount: usage.modules.size,
    });
  }

  const rawSavings = swaps.reduce((acc, s) => acc + s.estimatedSavingsEur, 0);
  const cappedSavings =
    currentTotalEur > 0 ? Math.min(rawSavings, Math.round(currentTotalEur * 0.35 * 100) / 100) : rawSavings;
  const optimizedTotalEur = Math.max(0, Math.round((currentTotalEur - cappedSavings) * 100) / 100);
  const savingsPct =
    currentTotalEur > 0 ? Math.round((cappedSavings / currentTotalEur) * 1000) / 10 : 0;

  const summaryTr =
    swaps.length === 0
      ? "Mevcut malzeme seçiminiz zaten ekonomik sınıfta; ek malzeme tasarrufu gerekmiyor."
      : `Görünümü koruyarak ${swaps.length} yüzey grubunda tahmini %${savingsPct} (${cappedSavings.toFixed(0)} €) bütçe avantajı sağlanabilir.`;

  return {
    currentTotalEur,
    optimizedTotalEur,
    totalSavingsEur: Math.round(cappedSavings * 100) / 100,
    savingsPct,
    swaps,
    summaryTr,
  };
}

export function applyBudgetOptimizationToDraft(
  draft: DesignProject,
  plan: BudgetOptimizationPlan
): number {
  let updatedCount = 0;
  for (const swap of plan.swaps) {
    for (const mod of draft.modules) {
      if (swap.scope === "doors" && mod.carcass?.doorMaterialId === swap.fromMaterialId) {
        mod.carcass.doorMaterialId = swap.toMaterialId;
        updatedCount++;
      } else if (swap.scope === "carcass" && mod.carcass?.bodyMaterialId === swap.fromMaterialId) {
        mod.carcass.bodyMaterialId = swap.toMaterialId;
        updatedCount++;
      }
    }
  }
  return updatedCount;
}
