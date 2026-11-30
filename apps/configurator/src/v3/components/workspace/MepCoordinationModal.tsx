"use client";
import { NumericInput } from "../../../components/ui/NumericInput";

import React, { useMemo, useState } from "react";
import { computeSiteSurveyRecommendation, type SiteSurveyMeasurements } from "../../../v11/engines/siteSurveyEngine";
import type { DesignProject } from "@birim/core";
import {
  computeProjectMepUtilityPoints,
  exportArchitecturalMepDxf,
  generateMepCoordinationPlanSvg,
} from "@birim/manufacturing";
import { startZeroLagModalDrag } from "../../design-system/zeroLagDrag";
import { Download, Zap, X } from "lucide-react";

interface MepCoordinationModalProps {
  isOpen: boolean;
  project: DesignProject;
  onClose: () => void;
  onApplySurveyDimensions?: (wallWidthMm: number, ceilingHeightMm: number) => void;
}

function triggerFileDownload(fileName: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    if (a.parentNode) a.parentNode.removeChild(a);
    URL.revokeObjectURL(url);
  }, 500);
}

export const MepCoordinationModal: React.FC<MepCoordinationModalProps> = ({
  isOpen,
  project,
  onClose,
  onApplySurveyDimensions,
}) => {
  const [activeTab, setActiveTab] = useState<"mep" | "survey">("mep");
  const initWallW = project.space?.walls?.[0]?.length || 3600;
  const initCeilH = project.space?.ceilingHeight || 2600;
  const [surveyInput, setSurveyInput] = useState<SiteSurveyMeasurements>({
    ceilingLeftMm: initCeilH,
    ceilingCenterMm: initCeilH,
    ceilingRightMm: initCeilH,
    wallWidthTopMm: initWallW,
    wallWidthMidMm: initWallW,
    wallWidthBottomMm: initWallW,
    leftPlumbDeviationMm: 6,
    rightPlumbDeviationMm: 6,
    skirtingBoardThicknessMm: 14,
    topAssemblyGapMm: 25,
  });
  const surveyRec = useMemo(
    () => computeSiteSurveyRecommendation(surveyInput),
    [surveyInput]
  );
  const mepPoints = useMemo(
    () => (isOpen ? computeProjectMepUtilityPoints(project) : []),
    [isOpen, project]
  );
  const mepSvg = useMemo(
    () => (isOpen ? generateMepCoordinationPlanSvg(project) : ""),
    [isOpen, project]
  );

  if (!isOpen) return null;

  const safeSlug = (project.title || "Birim_Proje").replace(/[^a-zA-Z0-9_-]/g, "_");

  return (
    <div
      data-testid="mep-coordination-modal"
      className="fixed inset-0 z-[175] flex items-center justify-center bg-stone-950/50 backdrop-blur-xs p-0 md:p-5 select-none"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="birim-ice-modal rounded-[28px] max-md:rounded-none max-md:h-[100dvh] max-md:max-h-[100dvh] w-full max-w-5xl max-h-[90dvh] flex flex-col overflow-hidden text-[#141413]"
      >
        <div
          onPointerDown={(e) => startZeroLagModalDrag(e)}
          className="px-5 py-3.5 birim-ice-shell-header flex flex-wrap items-center justify-between gap-3 cursor-grab active:cursor-grabbing"
        >
          <div className="flex items-center gap-2.5">
            <Zap className="w-4 h-4 text-amber-600" />
            <div>
              <h2 className="text-sm font-bold tracking-tight">Tesisat Planı</h2>
              <p className="text-[11px] text-stone-500">
                Elektrik, su, gider ve baca noktaları
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="download-mep-dxf-btn"
              onClick={() =>
                triggerFileDownload(
                  `${safeSlug}_Mimari_MEP_Tesisat.dxf`,
                  exportArchitecturalMepDxf(project),
                  "application/dxf"
                )
              }
              className="px-3 py-1.5 rounded-xl bg-[#141413] hover:bg-stone-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>AutoCAD / Revit .DXF İndir</span>
            </button>
            <button
              type="button"
              data-testid="download-mep-svg-btn"
              onClick={() =>
                triggerFileDownload(
                  `${safeSlug}_Santiye_MEP_Paftasi.svg`,
                  mepSvg,
                  "image/svg+xml;charset=utf-8"
                )
              }
              className="px-3 py-1.5 rounded-xl bg-white/85 hover:bg-white border border-stone-300 text-stone-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>.SVG Pafta</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl hover:bg-stone-200/70 flex items-center justify-center text-stone-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-5 pt-2.5 pb-2 border-b border-white/12 flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="v15-mep-tab-mep"
            onClick={() => setActiveTab("mep")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition ${
              activeTab === "mep"
                ? "bg-[#141413] text-white"
                : "bg-white/10 text-slate-200 hover:bg-white/20"
            }`}
          >
            Tesisat &amp; Elektrik Planı
          </button>
          <button
            type="button"
            data-testid="v15-mep-tab-survey"
            onClick={() => setActiveTab("survey")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition ${
              activeTab === "survey"
                ? "bg-[#141413] text-white"
                : "bg-white/10 text-slate-200 hover:bg-white/20"
            }`}
          >
            Saha Keşif &amp; Lazer Ölçü
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F8F6F2]">
          {activeTab === "survey" && (
            <div data-testid="v15-site-survey-panel" className="space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-white border border-stone-200 space-y-3">
                  <div className="font-bold text-stone-900">Lazer Metre Saha Ölçüleri (mm)</div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { k: "ceilingLeftMm", lbl: "Tavan Sol" },
                        { k: "ceilingCenterMm", lbl: "Tavan Orta" },
                        { k: "ceilingRightMm", lbl: "Tavan Sağ" },
                        { k: "wallWidthTopMm", lbl: "Duvar Üst" },
                        { k: "wallWidthMidMm", lbl: "Duvar Orta" },
                        { k: "wallWidthBottomMm", lbl: "Duvar Alt" },
                        { k: "leftPlumbDeviationMm", lbl: "Sol Şakül (±)" },
                        { k: "rightPlumbDeviationMm", lbl: "Sağ Şakül (±)" },
                        { k: "skirtingBoardThicknessMm", lbl: "Süpürgelik" },
                      ] as const
                    ).map((f) => (
                      <label key={f.k} className="space-y-1">
                        <span className="text-[10.5px] text-stone-500 block">{f.lbl}</span>
                        <NumericInput
                          type="number"
                          value={surveyInput[f.k]}
                          onChange={(e) =>
                            setSurveyInput((prev) => ({
                              ...prev,
                              [f.k]: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-full h-8 px-2 rounded-lg font-mono text-xs"
                        />
                      </label>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white border border-stone-200 flex flex-col justify-between space-y-3">
                  <div className="space-y-2.5">
                    <div className="font-bold text-stone-900">Otomatik Net Dolap &amp; Kör Klapa Hesabı</div>
                    <div className="grid grid-cols-2 gap-2 font-mono">
                      <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200">
                        <div className="text-[10px] text-stone-500">Güvenli Net Genişlik</div>
                        <div className="text-sm font-black text-sky-300">{surveyRec.safeNetCabinetWidthMm} mm</div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200">
                        <div className="text-[10px] text-stone-500">Güvenli Net Yükseklik</div>
                        <div className="text-sm font-black text-sky-300">{surveyRec.safeNetCabinetHeightMm} mm</div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200">
                        <div className="text-[10px] text-stone-500">Sol / Sağ Kör Klapa</div>
                        <div className="text-xs font-bold">{surveyRec.recommendedLeftFillerMm} mm / {surveyRec.recommendedRightFillerMm} mm</div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200">
                        <div className="text-[10px] text-stone-500">Üst Taç / Kapatma Payı</div>
                        <div className="text-xs font-bold">{surveyRec.recommendedTopCrownMm} mm</div>
                      </div>
                    </div>
                    <div className="space-y-1">
                      {surveyRec.notesTr.map((n, i) => (
                        <div key={i} className="text-[11px] text-stone-600 leading-snug">• {n}</div>
                      ))}
                    </div>
                  </div>
                  {onApplySurveyDimensions && (
                    <button
                      type="button"
                      data-testid="v15-apply-survey-dims-btn"
                      onClick={() =>
                        onApplySurveyDimensions(
                          surveyRec.minWallWidthMm,
                          surveyRec.minCeilingHeightMm
                        )
                      }
                      className="w-full py-2.5 px-4 rounded-xl bg-[#141413] text-white font-bold text-xs cursor-pointer"
                    >
                      Keşif Ölçülerini Odaya Uygula ({Math.round(surveyRec.minWallWidthMm / 10)}×{Math.round(surveyRec.minCeilingHeightMm / 10)} cm)
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === "mep" && (
          <>
          <div
            className="w-full rounded-2xl bg-white border border-stone-200 shadow-xs overflow-hidden p-2"
            dangerouslySetInnerHTML={{ __html: mepSvg }}
          />

          <div className="rounded-2xl bg-white border border-stone-200 overflow-hidden">
            <div className="px-4 py-2.5 bg-stone-100 border-b border-stone-200 text-xs font-bold text-stone-800">
              Uygulama Aks Çizelgesi ({mepPoints.length} Tesisat / Elektrik Noktası)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-stone-50 text-stone-500 border-b border-stone-200">
                  <tr>
                    <th className="py-2 px-3 font-semibold">Nokta Tanımı</th>
                    <th className="py-2 px-3 font-semibold">Sol Duvardan (X)</th>
                    <th className="py-2 px-3 font-semibold">Yerden Kot (FFL H)</th>
                    <th className="py-2 px-3 font-semibold">Teknik Özellik</th>
                    <th className="py-2 px-3 font-semibold">Şantiye Notu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {mepPoints.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-4 px-3 text-center text-stone-400">
                        Bu projede aktif su, ankastre cihaz veya LED trafo besleme noktası bulunmuyor.
                      </td>
                    </tr>
                  ) : (
                    mepPoints.map((pt) => (
                      <tr key={pt.id} className="hover:bg-stone-50/80">
                        <td className="py-2 px-3 font-semibold text-stone-900">{pt.label}</td>
                        <td className="py-2 px-3 font-mono font-bold text-sky-800">{pt.xFromLeftWallMm} mm</td>
                        <td className="py-2 px-3 font-mono font-bold text-emerald-800">+{pt.yFromFloorMm} mm</td>
                        <td className="py-2 px-3 text-stone-700">{pt.diameterOrSpec}</td>
                        <td className="py-2 px-3 text-stone-500">{pt.codeNote}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          </>
          )}
        </div>
      </div>
    </div>
  );
};
