import type { DesignProject } from "@birim/core";

export interface DeliveryAccessProfile {
  id: "std_elevator" | "wide_elevator" | "narrow_stair" | "freight_elevator" | "custom";
  labelTr: string;
  doorWidthMm: number;
  doorHeightMm: number;
  cabinWidthMm: number;
  cabinDepthMm: number;
  cabinHeightMm: number;
}

export const DELIVERY_ACCESS_PROFILES: DeliveryAccessProfile[] = [
  {
    id: "std_elevator",
    labelTr: "Standart Asansör (80×110×210 cm)",
    doorWidthMm: 800,
    doorHeightMm: 2000,
    cabinWidthMm: 900,
    cabinDepthMm: 1100,
    cabinHeightMm: 2100,
  },
  {
    id: "wide_elevator",
    labelTr: "Geniş Asansör (110×140×220 cm)",
    doorWidthMm: 900,
    doorHeightMm: 2100,
    cabinWidthMm: 1100,
    cabinDepthMm: 1400,
    cabinHeightMm: 2200,
  },
  {
    id: "freight_elevator",
    labelTr: "Yük Asansörü (140×210×240 cm)",
    doorWidthMm: 1100,
    doorHeightMm: 2200,
    cabinWidthMm: 1400,
    cabinDepthMm: 2100,
    cabinHeightMm: 2400,
  },
  {
    id: "narrow_stair",
    labelTr: "Dar Apartman Merdiveni (85×200 cm)",
    doorWidthMm: 820,
    doorHeightMm: 1980,
    cabinWidthMm: 850,
    cabinDepthMm: 1650,
    cabinHeightMm: 2250,
  },
];

export interface DeliveryPartCheckItem {
  moduleId: string;
  moduleName: string;
  partLabel: string;
  lengthMm: number;
  widthMm: number;
  thicknessMm: number;
  status: "ok" | "tight" | "blocked";
  clearanceMm: number;
  reasonTr: string;
}

export interface DeliveryAccessReport {
  profile: DeliveryAccessProfile;
  overallStatus: "ok" | "tight" | "blocked";
  maxCabinDiagonalMm: number;
  checkedPartCount: number;
  blockedCount: number;
  tightCount: number;
  items: DeliveryPartCheckItem[];
  recommendationTr: string;
}

export function evaluateDeliveryAccess(
  project: DesignProject,
  profile: DeliveryAccessProfile
): DeliveryAccessReport {
  // Effective usable diagonal inside elevator/staircase turn for flat panel transport
  const horizontalDiagMm = Math.hypot(profile.cabinWidthMm, profile.cabinDepthMm);
  const full3DDiagMm = Math.round(Math.hypot(horizontalDiagMm, profile.cabinHeightMm));
  // Real-world flat panel tilt limit (~94% of geometric diagonal to allow handling clearance)
  const usableLengthLimitMm = Math.round(
    Math.max(profile.cabinHeightMm, Math.hypot(profile.cabinHeightMm, Math.max(profile.cabinWidthMm, profile.cabinDepthMm)) * 0.94)
  );
  const usableWidthLimitMm = Math.round(
    Math.max(profile.doorWidthMm, Math.hypot(profile.doorWidthMm, profile.doorHeightMm) * 0.48)
  );

  const items: DeliveryPartCheckItem[] = [];
  const mainModules = project.modules.filter((m) => m.category !== "complementary");

  for (const mod of mainModules) {
    const h = Math.round(mod.dimensions.height || 2200);
    const w = Math.round(mod.dimensions.width || 900);
    const d = Math.round(mod.dimensions.depth || 600);
    const thick = Math.round(mod.carcass?.panelThickness || 18);

    const candidatePanels: Array<{ label: string; len: number; wid: number; thk: number }> = [
      { label: "Yan Dikme Paneli", len: Math.max(h, d), wid: Math.min(h, d), thk: thick },
      { label: "Üst / Alt Tabla", len: Math.max(w, d), wid: Math.min(w, d), thk: thick },
    ];

    const bayCount = Math.max(1, mod.bays?.length || 1);
    const avgDoorW = Math.round(w / bayCount);
    if (!mod.isOpenFront) {
      candidatePanels.push({
        label: "Tek Parça Kapak",
        len: Math.max(h - (mod.carcass?.plinthHeight || 80), avgDoorW),
        wid: Math.min(h - (mod.carcass?.plinthHeight || 80), avgDoorW),
        thk: thick + 4,
      });
    }

    for (const p of candidatePanels) {
      const lenClearance = usableLengthLimitMm - p.len;
      const widClearance = usableWidthLimitMm - p.wid;
      const minClearance = Math.min(lenClearance, widClearance);

      let status: "ok" | "tight" | "blocked" = "ok";
      let reasonTr = "Asansör/kapı açıklığından rahat geçer.";

      if (minClearance < 0) {
        status = "blocked";
        reasonTr =
          lenClearance < 0
            ? `Parça boyu (${(p.len / 10).toFixed(0)} cm) kabin çapraz limitini (${(usableLengthLimitMm / 10).toFixed(0)} cm) ${Math.abs(lenClearance)} mm aşıyor.`
            : `Parça eni (${(p.wid / 10).toFixed(0)} cm) kapı açıklığını ${Math.abs(widClearance)} mm aşıyor.`;
      } else if (minClearance < 80) {
        status = "tight";
        reasonTr = `Dar geçiş (${minClearance} mm pay) — çapraz taşıma ve köşe koruyucu önerilir.`;
      }

      items.push({
        moduleId: mod.id,
        moduleName: mod.name || "Modül",
        partLabel: p.label,
        lengthMm: p.len,
        widthMm: p.wid,
        thicknessMm: p.thk,
        status,
        clearanceMm: Math.round(minClearance),
        reasonTr,
      });
    }
  }

  // Sort most critical items first
  const rank = { blocked: 0, tight: 1, ok: 2 };
  items.sort((a, b) => rank[a.status] - rank[b.status] || a.clearanceMm - b.clearanceMm);

  const blockedCount = items.filter((i) => i.status === "blocked").length;
  const tightCount = items.filter((i) => i.status === "tight").length;
  const overallStatus = blockedCount > 0 ? "blocked" : tightCount > 0 ? "tight" : "ok";

  const recommendationTr =
    blockedCount > 0
      ? `${blockedCount} parça seçili geçiş ölçüsüne sığmıyor. Üst yüklük (parçalı gövde) bölmesi veya merdiven/dış cephe taşıması planlayın.`
      : tightCount > 0
      ? `Tüm parçalar geçiyor ancak ${tightCount} parçada <8 cm pay var; paket köşe koruması kullanın.`
      : `Tüm parçalar (${items.length} kritik panel) seçili asansör ve kapı ölçüsünden sorunsuz geçer.`;

  return {
    profile,
    overallStatus,
    maxCabinDiagonalMm: full3DDiagMm,
    checkedPartCount: items.length,
    blockedCount,
    tightCount,
    items,
    recommendationTr,
  };
}
