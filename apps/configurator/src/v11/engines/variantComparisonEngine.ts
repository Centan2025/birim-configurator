import type { DesignProject, MaterialDefinition } from "@birim/core";

export interface VariantSnapshotEntry {
  project: DesignProject;
  priceEur: number;
  summaryTr: string;
}

export interface VariantComparisonRow {
  slot: "Mevcut" | "A" | "B" | "C";
  title: string;
  doorMaterialName: string;
  carcassMaterialName: string;
  moduleCount: number;
  totalWidthCm: number;
  maxHeightCm: number;
  bayCount: number;
  drawerCount: number;
  shelfCount: number;
  priceEur: number;
  deltaFromCheapestEur: number;
  isCheapest: boolean;
}

export function buildVariantComparisonMatrix(
  currentProject: DesignProject,
  currentPriceEur: number,
  variantSnapshots: Record<"A" | "B" | "C", VariantSnapshotEntry | null>,
  materials: MaterialDefinition[]
): VariantComparisonRow[] {
  const matName = (id?: string) => materials.find((m) => m.id === id)?.name || id || "Standart";

  const summarizeProject = (
    slot: "Mevcut" | "A" | "B" | "C",
    proj: DesignProject,
    priceEur: number,
    fallbackLabel?: string
  ): Omit<VariantComparisonRow, "deltaFromCheapestEur" | "isCheapest"> => {
    const mainMods = proj.modules.filter((m) => m.category !== "complementary");
    const firstMod = mainMods[0] || proj.modules[0];
    const totalWidthMm = mainMods.reduce((acc, m) => acc + (m.dimensions.width || 0), 0);
    const maxHeightMm = mainMods.reduce((acc, m) => Math.max(acc, m.dimensions.height || 0), 0);
    const bayCount = mainMods.reduce((acc, m) => acc + (m.bays?.length || 0), 0);
    const drawerCount = mainMods.reduce(
      (acc, m) => acc + (m.bays || []).reduce((bAcc, b) => bAcc + (b.drawers?.length || 0), 0),
      0
    );
    const shelfCount = mainMods.reduce(
      (acc, m) => acc + (m.bays || []).reduce((bAcc, b) => bAcc + (b.shelves?.length || 0), 0),
      0
    );
    return {
      slot,
      title: fallbackLabel || proj.title || `Seçenek ${slot}`,
      doorMaterialName: matName(firstMod?.carcass?.doorMaterialId),
      carcassMaterialName: matName(firstMod?.carcass?.bodyMaterialId),
      moduleCount: mainMods.length,
      totalWidthCm: Math.round(totalWidthMm / 10),
      maxHeightCm: Math.round(maxHeightMm / 10),
      bayCount,
      drawerCount,
      shelfCount,
      priceEur: Math.round((priceEur || 0) * 100) / 100,
    };
  };

  const rawRows: Array<Omit<VariantComparisonRow, "deltaFromCheapestEur" | "isCheapest">> = [
    summarizeProject("Mevcut", currentProject, currentPriceEur, "Aktif Tasarım"),
  ];

  for (const slot of ["A", "B", "C"] as const) {
    const snap = variantSnapshots[slot];
    if (snap) {
      rawRows.push(summarizeProject(slot, snap.project, snap.priceEur, `Seçenek ${slot}`));
    }
  }

  const minPrice = rawRows.reduce((mn, r) => Math.min(mn, r.priceEur), Infinity);
  return rawRows.map((r) => {
    const delta = Math.round((r.priceEur - minPrice) * 100) / 100;
    return {
      ...r,
      deltaFromCheapestEur: delta,
      isCheapest: delta <= 0.01,
    };
  });
}

export function buildVariantComparisonPrintHtml(
  projectTitle: string,
  rows: VariantComparisonRow[],
  escapeHtml: (raw: unknown) => string
): string {
  const trs = rows
    .map(
      (r) => `<tr>
        <td><b>${escapeHtml(r.slot)}</b></td>
        <td>${escapeHtml(r.doorMaterialName)}</td>
        <td>${escapeHtml(r.carcassMaterialName)}</td>
        <td>${escapeHtml(r.totalWidthCm)} × ${escapeHtml(r.maxHeightCm)} cm</td>
        <td>${escapeHtml(r.moduleCount)} modül / ${escapeHtml(r.bayCount)} bölme / ${escapeHtml(r.drawerCount)} çekmece</td>
        <td><b>${escapeHtml(r.priceEur.toFixed(2))} €</b></td>
        <td>${r.isCheapest ? "En Ekonomik" : `+${escapeHtml(r.deltaFromCheapestEur.toFixed(2))} €`}</td>
      </tr>`
    )
    .join("");

  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${escapeHtml(
    projectTitle
  )} — Seçenek Karşılaştırma</title><style>
    body{font-family:Inter,Arial,sans-serif;padding:28px;color:#111827}
    h1{font-size:20px;margin:0 0 6px}
    p{font-size:12px;color:#4b5563;margin:0 0 18px}
    table{width:100%;border-collapse:collapse;font-size:12px}
    th,td{border:1px solid #d1d5db;padding:8px 10px;text-align:left}
    th{background:#f3f4f6}
  </style></head><body>
    <h1>${escapeHtml(projectTitle)} — Teklif A / B / C Karşılaştırma Matrisi</h1>
    <p>Oluşturulma: ${escapeHtml(new Date().toLocaleDateString("tr-TR"))}</p>
    <table><thead><tr>
      <th>Seçenek</th><th>Kapak Yüzeyi</th><th>Gövde</th><th>Ölçü</th><th>İçerik</th><th>KDV Dahil</th><th>Fark</th>
    </tr></thead><tbody>${trs}</tbody></table>
  </body></html>`;
}
