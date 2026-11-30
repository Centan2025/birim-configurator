export interface SiteSurveyMeasurements {
  ceilingLeftMm: number;
  ceilingCenterMm: number;
  ceilingRightMm: number;
  wallWidthTopMm: number;
  wallWidthMidMm: number;
  wallWidthBottomMm: number;
  leftPlumbDeviationMm: number;
  rightPlumbDeviationMm: number;
  skirtingBoardThicknessMm: number;
  topAssemblyGapMm: number;
}

export interface SiteSurveyRecommendation {
  minWallWidthMm: number;
  minCeilingHeightMm: number;
  widthOutOfSquareMm: number;
  ceilingOutOfLevelMm: number;
  recommendedLeftFillerMm: number;
  recommendedRightFillerMm: number;
  recommendedTopCrownMm: number;
  safeNetCabinetWidthMm: number;
  safeNetCabinetHeightMm: number;
  severity: "ok" | "caution" | "critical";
  notesTr: string[];
}

export function computeSiteSurveyRecommendation(
  input: SiteSurveyMeasurements
): SiteSurveyRecommendation {
  const cLeft = Math.max(1200, Math.round(input.ceilingLeftMm || 2600));
  const cMid = Math.max(1200, Math.round(input.ceilingCenterMm || 2600));
  const cRight = Math.max(1200, Math.round(input.ceilingRightMm || 2600));

  const wTop = Math.max(400, Math.round(input.wallWidthTopMm || 3000));
  const wMid = Math.max(400, Math.round(input.wallWidthMidMm || 3000));
  const wBot = Math.max(400, Math.round(input.wallWidthBottomMm || 3000));

  const leftPlumb = Math.max(0, Math.round(Math.abs(input.leftPlumbDeviationMm || 0)));
  const rightPlumb = Math.max(0, Math.round(Math.abs(input.rightPlumbDeviationMm || 0)));
  const skirting = Math.max(0, Math.round(input.skirtingBoardThicknessMm || 0));
  const topGap = Math.max(15, Math.round(input.topAssemblyGapMm || 25));

  const minCeilingHeightMm = Math.min(cLeft, cMid, cRight);
  const maxCeilingHeightMm = Math.max(cLeft, cMid, cRight);
  const ceilingOutOfLevelMm = maxCeilingHeightMm - minCeilingHeightMm;

  const minWallWidthMm = Math.min(wTop, wMid, wBot);
  const maxWallWidthMm = Math.max(wTop, wMid, wBot);
  const widthOutOfSquareMm = maxWallWidthMm - minWallWidthMm;

  // Filler must absorb plumb error + skirting + at least 15mm scribing allowance when wall is uneven
  const baseFillerMin = 20;
  const recommendedLeftFillerMm = Math.max(
    baseFillerMin,
    Math.ceil((leftPlumb + Math.max(skirting, 12) + 8) / 5) * 5
  );
  const recommendedRightFillerMm = Math.max(
    baseFillerMin,
    Math.ceil((rightPlumb + Math.max(skirting, 12) + 8) / 5) * 5
  );
  const recommendedTopCrownMm = Math.max(
    topGap,
    Math.ceil((ceilingOutOfLevelMm + topGap) / 5) * 5
  );

  const safeNetCabinetWidthMm = Math.max(
    300,
    minWallWidthMm - recommendedLeftFillerMm - recommendedRightFillerMm
  );
  const safeNetCabinetHeightMm = Math.max(
    600,
    minCeilingHeightMm - recommendedTopCrownMm
  );

  const notesTr: string[] = [];
  let severity: "ok" | "caution" | "critical" = "ok";

  if (ceilingOutOfLevelMm > 25 || widthOutOfSquareMm > 25 || leftPlumb > 20 || rightPlumb > 20) {
    severity = "critical";
    notesTr.push(
      `Yüksek duvar/tavan gönye sapması tespit edildi (Tavan farkı: ${ceilingOutOfLevelMm} mm, Genişlik farkı: ${widthOutOfSquareMm} mm). Yerinde alıştırmalı kör klapa zorunludur.`
    );
  } else if (ceilingOutOfLevelMm > 10 || widthOutOfSquareMm > 10 || leftPlumb > 8 || rightPlumb > 8) {
    severity = "caution";
    notesTr.push(
      `Orta seviye duvar eğriliği var (Tavan farkı: ${ceilingOutOfLevelMm} mm, Genişlik farkı: ${widthOutOfSquareMm} mm). Kör klapa payları otomatik eklendi.`
    );
  } else {
    notesTr.push("Duvar ve tavan gönyesi standart montaj toleransı içinde.");
  }

  if (skirting > 0) {
    notesTr.push(
      `${skirting} mm süpürgelik kalınlığı sol/sağ bitiş klapasına dahil edildi (alternatif: arka yan dikme süpürgelik kertmesi).`
    );
  }

  return {
    minWallWidthMm,
    minCeilingHeightMm,
    widthOutOfSquareMm,
    ceilingOutOfLevelMm,
    recommendedLeftFillerMm,
    recommendedRightFillerMm,
    recommendedTopCrownMm,
    safeNetCabinetWidthMm,
    safeNetCabinetHeightMm,
    severity,
    notesTr,
  };
}
