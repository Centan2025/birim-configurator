"use client";
import { NumericInput } from "../components/ui/NumericInput";

import React, { useState, useEffect, useMemo } from "react";
import { X, Printer, FileSpreadsheet, Store, CheckCircle2, Compass, Sparkles, Truck, Columns3 } from "lucide-react";
import type { DesignProject, MaterialDefinition } from "@birim/core";
import type { PricingBreakdown } from "@birim/pricing";
import { BirimLogo } from "../v3/design-system";
import {
  analyzeBudgetOptimization,
  type BudgetOptimizationPlan,
} from "./engines/budgetOptimizerEngine";
import {
  DELIVERY_ACCESS_PROFILES,
  evaluateDeliveryAccess,
  type DeliveryAccessProfile,
} from "./engines/deliveryAccessChecker";
import {
  buildVariantComparisonMatrix,
  buildVariantComparisonPrintHtml,
  type VariantSnapshotEntry,
} from "./engines/variantComparisonEngine";

export interface QuoteSummaryModalProps {
  isOpen: boolean;
  project: DesignProject;
  materials: MaterialDefinition[];
  pricing: PricingBreakdown;
  onClose: () => void;
  onOpenBomModal: (tab?: "cutlist" | "nesting" | "cnc_mpr_cix") => void;
  onOpenStoreErpModal: () => void;
  variantSnapshots?: Record<"A" | "B" | "C", VariantSnapshotEntry | null>;
  onApplyBudgetOptimization?: (plan: BudgetOptimizationPlan) => void;
  onSelectVariantSlot?: (slot: "A" | "B" | "C") => void;
}

export function escapeHtmlForQuotePrint(raw: unknown): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export const QuoteSummaryModal: React.FC<QuoteSummaryModalProps> = React.memo(
  ({
    isOpen,
    project,
    materials,
    pricing,
    onClose,
    onOpenBomModal,
    onOpenStoreErpModal,
    variantSnapshots,
    onApplyBudgetOptimization,
    onSelectVariantSlot,
  }) => {
    const [activeQuoteTab, setActiveQuoteTab] = useState<"summary" | "budget" | "delivery" | "compare">("summary");
    const [budgetApplied, setBudgetApplied] = useState(false);
    const [deliveryProfileId, setDeliveryProfileId] = useState<DeliveryAccessProfile["id"]>("std_elevator");
    const [customElevator, setCustomElevator] = useState({ doorW: 850, doorH: 2000, cabW: 950, cabD: 1200, cabH: 2150 });
    const [clientName, setClientName] = useState("");
    const [projectNote, setProjectNote] = useState("");
    const [discountPct, setDiscountPct] = useState(0);
    const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
    const [selectedPackageTier, setSelectedPackageTier] = useState<"eco" | "std" | "pro">("std");
    const [sampleRequested, setSampleRequested] = useState(false);
    const [sampleTrackingCode, setSampleTrackingCode] = useState<string | null>(null);
    const [architectRequested, setArchitectRequested] = useState(false);
    const [architectTrackingCode, setArchitectTrackingCode] = useState<string | null>(null);
    const [conciergeBusy, setConciergeBusy] = useState(false);

    useEffect(() => {
      if (!isOpen || typeof window === "undefined") return;
      const onEsc = (e: KeyboardEvent) => {
        if (e.key === "Escape") onClose();
      };
      window.addEventListener("keydown", onEsc);
      const win = window as unknown as {
        __birimCapture3DSnapshot?: (opts?: {
          angle?: "current" | "iso" | "front";
          hideOverlays?: boolean;
        }) => string | null;
      };
      if (typeof win.__birimCapture3DSnapshot === "function") {
        try {
          const snap = win.__birimCapture3DSnapshot({ angle: "current", hideOverlays: true });
          if (snap && snap.startsWith("data:image/")) setSnapshotUrl(snap);
        } catch {
          // ignore snapshot error
        }
      }
      return () => window.removeEventListener("keydown", onEsc);
    }, [isOpen, onClose]);

    const budgetPlan = useMemo(
      () => (isOpen ? analyzeBudgetOptimization(project, materials, pricing) : null),
      [isOpen, project, materials, pricing]
    );
    const activeDeliveryProfile = useMemo<DeliveryAccessProfile>(() => {
      if (deliveryProfileId === "custom") {
        return {
          id: "custom",
          labelTr: "Özel Bina Ölçüsü",
          doorWidthMm: customElevator.doorW,
          doorHeightMm: customElevator.doorH,
          cabinWidthMm: customElevator.cabW,
          cabinDepthMm: customElevator.cabD,
          cabinHeightMm: customElevator.cabH,
        };
      }
      return (
        DELIVERY_ACCESS_PROFILES.find((p) => p.id === deliveryProfileId) ||
        DELIVERY_ACCESS_PROFILES[0]
      );
    }, [deliveryProfileId, customElevator]);

    const deliveryReport = useMemo(
      () => (isOpen ? evaluateDeliveryAccess(project, activeDeliveryProfile) : null),
      [isOpen, project, activeDeliveryProfile]
    );

    const comparisonRows = useMemo(
      () =>
        isOpen
          ? buildVariantComparisonMatrix(
              project,
              pricing?.totalWithVatEur || 0,
              variantSnapshots || { A: null, B: null, C: null },
              materials
            )
          : [],
      [isOpen, project, pricing?.totalWithVatEur, variantSnapshots, materials]
    );

    if (!isOpen) return null;

    const mainModules = project.modules.filter((m) => m.category !== "complementary");
    const rawTotal = pricing?.totalWithVatEur || 0;
    const packageMultiplier =
      selectedPackageTier === "eco" ? 0.88 : selectedPackageTier === "pro" ? 1.18 : 1;
    const discountedTotal = Math.max(0, rawTotal * packageMultiplier * (1 - discountPct / 100));

    const fmtEur = (v: number) =>
      new Intl.NumberFormat("tr-TR", {
        style: "currency",
        currency: "EUR",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(v || 0);

    const resolveMatName = (id?: string) =>
      materials.find((m) => m.id === id)?.name || id || "Standart";

    const submitConciergeRequest = async (kind: "sample_box" | "architect_review") => {
      if (conciergeBusy) return;
      setConciergeBusy(true);
      const uniqueSwatches = Array.from(
        new Set(
          mainModules.flatMap((m) => [
            m.carcass.doorMaterialId,
            m.carcass.bodyMaterialId,
            m.carcass.countertopMaterialId,
          ])
        )
      )
        .filter((x): x is string => Boolean(x))
        .slice(0, 3);

      try {
        const res = await fetch("/api/quotes/concierge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requestKind: kind,
            tenantId: project.tenantId,
            projectId: project.id,
            projectTitle: project.title,
            customerName: clientName,
            contactNote: projectNote,
            swatchIds: uniqueSwatches,
            moduleCount: mainModules.length,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          request?: { trackingCode?: string };
        };
        const code =
          data?.request?.trackingCode ||
          `${kind === "sample_box" ? "SMP" : "ARC"}-${project.id.slice(-6).toUpperCase()}`;
        if (kind === "sample_box") {
          setSampleRequested(true);
          setSampleTrackingCode(code);
        } else {
          setArchitectRequested(true);
          setArchitectTrackingCode(code);
        }
      } catch {
        const fallbackCode = `${kind === "sample_box" ? "SMP" : "ARC"}-LOCAL`;
        if (kind === "sample_box") {
          setSampleRequested(true);
          setSampleTrackingCode(fallbackCode);
        } else {
          setArchitectRequested(true);
          setArchitectTrackingCode(fallbackCode);
        }
      } finally {
        setConciergeBusy(false);
      }
    };

    const handlePrintOffer = () => {
      if (typeof window === "undefined") return;
      const w = window.open("", "_blank", "width=960,height=780");
      if (!w) return;
      const safeProjectTitle = escapeHtmlForQuotePrint(project.title);
      const safeClientName = escapeHtmlForQuotePrint(clientName);
      const safeProjectNote = escapeHtmlForQuotePrint(projectNote);
      const safeSnapshot =
        snapshotUrl && snapshotUrl.startsWith("data:image/")
          ? escapeHtmlForQuotePrint(snapshotUrl)
          : null;

      const rowsHtml = mainModules
        .map(
          (m, i) => `
          <tr>
            <td style="padding:10px 12px;border-bottom:1px solid #e5e0d5;">${i + 1}. ${escapeHtmlForQuotePrint(
              m.name
            )}</td>
            <td style="padding:10px 12px;border-bottom:1px solid #e5e0d5;font-family:monospace;">${Math.round(
              m.dimensions.width / 10
            )} × ${Math.round(m.dimensions.height / 10)} × ${Math.round(
            m.dimensions.depth / 10
          )} cm</td>
            <td style="padding:10px 12px;border-bottom:1px solid #e5e0d5;">${escapeHtmlForQuotePrint(
              resolveMatName(m.carcass.doorMaterialId)
            )} / ${escapeHtmlForQuotePrint(resolveMatName(m.carcass.bodyMaterialId))}</td>
            <td style="padding:10px 12px;border-bottom:1px solid #e5e0d5;text-align:center;">${
              m.bays.length
            }</td>
          </tr>`
        )
        .join("");

      w.document.write(`<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8" />
  <title>BİRİM Teklif — ${safeProjectTitle}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #141413; background: #fff; margin: 36px; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 18px; }
    th { text-align: left; padding: 10px 12px; background: #f5f2ea; border-bottom: 2px solid #ded8cc; }
  </style>
</head>
<body>
  <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #141413;padding-bottom:16px;">
    <div>
      <h1>BİRİM® Mimari Modüler Mobilya Teklifi</h1>
      <div style="font-size:13px;color:#57534e;">Proje: ${safeProjectTitle} ${
        safeClientName ? `• Müşteri: ${safeClientName}` : ""
      }</div>
    </div>
    <div style="font-size:12px;color:#78716c;">Tarih: ${new Date().toLocaleDateString("tr-TR")}</div>
  </div>
  ${
    safeSnapshot
      ? `<div style="margin:20px 0;text-align:center;"><img src="${safeSnapshot}" style="max-width:100%;max-height:340px;border-radius:16px;border:1px solid #e5dfd3;" /></div>`
      : ""
  }
  <table>
    <thead>
      <tr><th>Modül</th><th>Ölçüler (G×Y×D)</th><th>Kapak / Gövde Yüzeyi</th><th style="text-align:center;">Bölme</th></tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  ${safeProjectNote ? `<p style="margin-top:16px;font-size:13px;color:#44403c;"><strong>Proje Notu:</strong> ${safeProjectNote}</p>` : ""}
  ${
    sampleTrackingCode || architectTrackingCode
      ? `<p style="margin-top:10px;font-size:12px;color:#1e3a8a;font-family:monospace;">${
          sampleTrackingCode ? `Numune Kodu: ${escapeHtmlForQuotePrint(sampleTrackingCode)} ` : ""
        }${
          architectTrackingCode
            ? `• Mimari İnceleme Kodu: ${escapeHtmlForQuotePrint(architectTrackingCode)}`
            : ""
        }</p>`
      : ""
  }
  <div style="margin-top:24px;padding:18px;border-radius:14px;background:#f5f2ea;display:flex;justify-content:space-between;align-items:center;">
    <span style="font-size:14px;font-weight:600;">KDV Dahil Toplam Teklif Bedeli${
      discountPct > 0 ? ` (%${discountPct} İskontolu)` : ""
    }</span>
    <span style="font-size:22px;font-weight:800;font-family:monospace;">${fmtEur(
      discountedTotal
    )}</span>
  </div>
</body>
</html>`);
      w.document.close();
      w.focus();
      w.print();
    };

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Fiyat Özeti, Teklif ve Sipariş Penceresi"
        data-testid="v11-quote-summary-modal"
        className="fixed inset-0 z-[154] bg-[#141413]/50 backdrop-blur-xs flex items-center justify-center p-0 md:p-5"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-2xl max-h-[90dvh] flex flex-col birim-ice-modal rounded-[28px] max-md:rounded-none max-md:h-[100dvh] max-md:max-h-[100dvh] overflow-hidden text-[#141413]"
        >
          <div className="px-3.5 sm:px-6 py-3 sm:py-4 birim-ice-shell-header flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <BirimLogo className="h-[18px] w-auto" />
              <span className="h-4 w-px bg-[#DFD9CE]" />
              <span className="text-sm font-bold">Fiyat Özeti, Teklif ve Sipariş</span>
            </div>
            <button
              type="button"
              aria-label="Teklif penceresini kapat"
              onClick={onClose}
              className="w-8 h-8 rounded-full hover:bg-[#EFECE4] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* V15 Sekme Çubuğu: Teklif Özeti / Bütçe Optimizasyonu / Teslimat & Geçiş / A-B-C Karşılaştırma */}
          <div className="px-4 sm:px-6 pt-2.5 pb-2 border-b border-white/12 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            {(
              [
                { id: "summary", label: "Teklif Özeti", badge: null },
                {
                  id: "budget",
                  label: "Bütçe Optimizasyonu",
                  badge: budgetPlan && budgetPlan.totalSavingsEur > 0 ? `-${budgetPlan.savingsPct}%` : null,
                },
                {
                  id: "delivery",
                  label: "Teslimat & Geçiş",
                  badge:
                    deliveryReport && deliveryReport.blockedCount > 0
                      ? `${deliveryReport.blockedCount} Risk`
                      : "Uygun",
                },
                {
                  id: "compare",
                  label: "A / B / C Karşılaştır",
                  badge: comparisonRows.length > 1 ? `${comparisonRows.length}` : null,
                },
              ] as const
            ).map((tb) => {
              const active = activeQuoteTab === tb.id;
              return (
                <button
                  key={tb.id}
                  type="button"
                  data-testid={`v15-quote-tab-${tb.id}`}
                  onClick={() => setActiveQuoteTab(tb.id)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap inline-flex items-center gap-1.5 transition cursor-pointer ${
                    active
                      ? "bg-[#141413] text-white"
                      : "bg-[#F5F2EA] hover:bg-[#EFECE4] text-[#44403C] border border-[#E5DFD3]"
                  }`}
                >
                  <span>{tb.label}</span>
                  {tb.badge && (
                    <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded-full bg-white/15 text-sky-200">
                      {tb.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="p-6 space-y-5 max-h-[72dvh] overflow-y-auto text-xs">
            {activeQuoteTab === "budget" && budgetPlan && (
              <div data-testid="v15-budget-optimizer-panel" className="space-y-4">
                <div className="p-4 rounded-2xl bg-white border border-[#E5DFD3] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-bold text-[#141413] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                      <span>Aynı Görünüm, Daha Ekonomik Bütçe Analizi</span>
                    </div>
                    <p className="text-[11px] text-[#57534E] mt-1">{budgetPlan.summaryTr}</p>
                  </div>
                  {budgetPlan.swaps.length > 0 && (
                    <div className="text-right font-mono">
                      <div className="text-[10px] text-[#78716C] line-through">
                        {fmtEur(budgetPlan.currentTotalEur)}
                      </div>
                      <div className="text-base font-black text-emerald-300">
                        {fmtEur(budgetPlan.optimizedTotalEur)}
                      </div>
                    </div>
                  )}
                </div>

                {budgetPlan.swaps.length > 0 ? (
                  <div className="space-y-2">
                    {budgetPlan.swaps.map((sw, idx) => (
                      <div
                        key={`${sw.scope}_${sw.fromMaterialId}_${idx}`}
                        className="p-3.5 rounded-2xl bg-white border border-[#E5DFD3] flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="text-[10px] uppercase tracking-wider font-bold text-sky-300">
                            {sw.scope === "doors" ? "Kapak Yüzeyi" : "Gövde Yüzeyi"} • {sw.affectedModuleCount} Modül (~{sw.estimatedAreaM2} m²)
                          </div>
                          <div className="flex items-center gap-2 text-xs font-semibold">
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-white/30 inline-block"
                              style={{ backgroundColor: sw.fromColorHex }}
                            />
                            <span>{sw.fromMaterialName}</span>
                            <span className="text-slate-400">→</span>
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-white/30 inline-block"
                              style={{ backgroundColor: sw.toColorHex }}
                            />
                            <span className="text-emerald-300">{sw.toMaterialName}</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono font-bold text-emerald-300">
                            -{fmtEur(sw.estimatedSavingsEur)}
                          </div>
                          <div className="text-[10px] text-[#78716C]">
                            Renk Uyumu: %{sw.colorSimilarityPct}
                          </div>
                        </div>
                      </div>
                    ))}
                    {onApplyBudgetOptimization && (
                      <button
                        type="button"
                        data-testid="v15-apply-budget-optimization-btn"
                        onClick={() => {
                          onApplyBudgetOptimization(budgetPlan);
                          setBudgetApplied(true);
                        }}
                        className="w-full py-2.5 px-4 rounded-xl bg-[#141413] text-white font-bold text-xs cursor-pointer"
                      >
                        {budgetApplied
                          ? "✓ Ekonomik Yüzeyler Uygulandı (Ctrl+Z ile geri alabilirsiniz)"
                          : `Tek Tıkla Uygula (~${fmtEur(budgetPlan.totalSavingsEur)} Tasarruf)`}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                    Tasarımınız zaten ekonomik yüzey sınıfında. İsterseniz Teklif Özeti sekmesindeki Donanım Paketi kıyaslamasını inceleyebilirsiniz.
                  </div>
                )}
              </div>
            )}

            {activeQuoteTab === "delivery" && deliveryReport && (
              <div data-testid="v15-delivery-access-panel" className="space-y-4">
                <div className="p-4 rounded-2xl bg-white border border-[#E5DFD3] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-[#141413] flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-sky-400" />
                      <span>Asansör, Merdiven &amp; Kapı Geçiş Kontrolü</span>
                    </div>
                    <span className="font-mono text-[10px] text-[#78716C]">
                      Kabin Çaprazı: {(deliveryReport.maxCabinDiagonalMm / 10).toFixed(0)} cm
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {[...DELIVERY_ACCESS_PROFILES, { id: "custom" as const, labelTr: "Özel Ölçü Gir" }].map((prof) => (
                      <button
                        key={prof.id}
                        type="button"
                        onClick={() => setDeliveryProfileId(prof.id)}
                        className={`px-3 py-2 rounded-xl text-left text-[11px] font-semibold border transition cursor-pointer ${
                          deliveryProfileId === prof.id
                            ? "bg-[#141413] text-white border-[#141413]"
                            : "bg-[#FAF8F4] text-[#44403C] border-[#E5DFD3]"
                        }`}
                      >
                        {prof.labelTr}
                      </button>
                    ))}
                  </div>
                  {deliveryProfileId === "custom" && (
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                      {(
                        [
                          { k: "doorW", lbl: "Kapı En (mm)" },
                          { k: "doorH", lbl: "Kapı Boy (mm)" },
                          { k: "cabW", lbl: "Kabin En" },
                          { k: "cabD", lbl: "Kabin Der." },
                          { k: "cabH", lbl: "Kabin Yük." },
                        ] as const
                      ).map((f) => (
                        <label key={f.k} className="space-y-1">
                          <span className="text-[10px] text-[#78716C] block">{f.lbl}</span>
                          <NumericInput
                            type="number"
                            value={customElevator[f.k]}
                            onChange={(e) =>
                              setCustomElevator((prev) => ({
                                ...prev,
                                [f.k]: Math.max(500, Number(e.target.value) || 800),
                              }))
                            }
                            className="w-full h-8 px-2 rounded-lg font-mono text-[11px]"
                          />
                        </label>
                      ))}
                    </div>
                  )}
                  <div
                    className={`p-3 rounded-xl border text-[11px] font-medium ${
                      deliveryReport.overallStatus === "blocked"
                        ? "bg-red-50 border-red-200 text-red-900"
                        : deliveryReport.overallStatus === "tight"
                        ? "bg-amber-50 border-amber-200 text-amber-900"
                        : "bg-emerald-50 border-emerald-200 text-emerald-900"
                    }`}
                  >
                    {deliveryReport.recommendationTr}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white border border-[#E5DFD3] space-y-2">
                  <div className="font-bold text-[#141413]">
                    Kritik Panel Geçiş Listesi ({deliveryReport.checkedPartCount} Parça)
                  </div>
                  <div className="divide-y divide-[#F0ECE3] max-h-56 overflow-y-auto">
                    {deliveryReport.items.map((item, idx) => (
                      <div key={`${item.moduleId}_${idx}`} className="py-2 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-semibold truncate">
                            {item.moduleName} — {item.partLabel}
                          </div>
                          <div className="text-[10.5px] text-[#78716C]">{item.reasonTr}</div>
                        </div>
                        <div className="text-right shrink-0 font-mono">
                          <div className="text-[11px] font-bold">
                            {(item.lengthMm / 10).toFixed(0)}×{(item.widthMm / 10).toFixed(0)} cm
                          </div>
                          <div
                            className={`text-[10px] font-bold ${
                              item.status === "blocked"
                                ? "text-red-400"
                                : item.status === "tight"
                                ? "text-amber-300"
                                : "text-emerald-300"
                            }`}
                          >
                            {item.status === "blocked"
                              ? `${item.clearanceMm} mm`
                              : `+${item.clearanceMm} mm pay`}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeQuoteTab === "compare" && (
              <div data-testid="v15-variant-compare-panel" className="space-y-4">
                <div className="p-4 rounded-2xl bg-white border border-[#E5DFD3] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-[#141413] flex items-center gap-1.5">
                      <Columns3 className="w-3.5 h-3.5 text-sky-400" />
                      <span>Teklif A / B / C Karşılaştırma Matrisi</span>
                    </div>
                    <p className="text-[11px] text-[#78716C] mt-0.5">
                      Üst bardaki <b>Seçenek</b> menüsünden A, B veya C kaydedip yan yana kıyaslayabilirsiniz.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof window === "undefined") return;
                      const w = window.open("", "_blank", "width=920,height=680");
                      if (!w) return;
                      w.document.write(
                        buildVariantComparisonPrintHtml(
                          project.title || "Birim Projesi",
                          comparisonRows,
                          escapeHtmlForQuotePrint
                        )
                      );
                      w.document.close();
                      w.focus();
                      w.print();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#141413] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Matrisi Yazdır</span>
                  </button>
                </div>

                <div className="rounded-2xl bg-white border border-[#E5DFD3] overflow-x-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead className="border-b border-white/15">
                      <tr>
                        <th className="py-2.5 px-3">Seçenek</th>
                        <th className="py-2.5 px-3">Kapak / Gövde</th>
                        <th className="py-2.5 px-3">Ölçü</th>
                        <th className="py-2.5 px-3">İçerik</th>
                        <th className="py-2.5 px-3 text-right">KDV Dahil</th>
                        <th className="py-2.5 px-3 text-right">Fark</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {comparisonRows.map((row) => (
                        <tr key={row.slot}>
                          <td className="py-2.5 px-3 font-bold">
                            <div className="flex items-center gap-1.5">
                              <span>{row.title}</span>
                              {row.slot !== "Mevcut" && onSelectVariantSlot && (
                                <button
                                  type="button"
                                  onClick={() => onSelectVariantSlot(row.slot as "A" | "B" | "C")}
                                  className="px-2 py-0.5 rounded-lg bg-sky-500/20 text-sky-200 text-[10px] font-semibold cursor-pointer"
                                >
                                  Yükle
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div>{row.doorMaterialName}</div>
                            <div className="text-[10px] text-[#78716C]">{row.carcassMaterialName}</div>
                          </td>
                          <td className="py-2.5 px-3 font-mono">
                            {row.totalWidthCm}×{row.maxHeightCm} cm
                          </td>
                          <td className="py-2.5 px-3">
                            {row.moduleCount} modül · {row.bayCount} bölme · {row.drawerCount} çekm.
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold">
                            {fmtEur(row.priceEur)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            {row.isCheapest ? (
                              <span className="text-emerald-300 font-bold">En Ekonomik</span>
                            ) : (
                              <span className="text-amber-300">+{fmtEur(row.deltaFromCheapestEur)}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeQuoteTab === "summary" && (
            <>
            {/* Sahne Görseli + Toplam Fiyat Kartı */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[#EFECE4] border border-[#DFD9CE] h-44 flex items-center justify-center overflow-hidden">
                {snapshotUrl ? (
                  <img
                    src={snapshotUrl}
                    alt="3B Dolap Önizlemesi"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[#78716C]">Canlı 3B Tasarım Özeti</span>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-white border border-[#E5DFD3] flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#8C7A6B] uppercase tracking-wider">
                    Maliyet Dağılımı
                  </div>
                  <div className="flex justify-between text-[#57534E]">
                    <span>Panel & Yüzeyler</span>
                    <span className="font-mono">{fmtEur(pricing?.materialCostEur || 0)}</span>
                  </div>
                  <div className="flex justify-between text-[#57534E]">
                    <span>Donanım & Mekanizma</span>
                    <span className="font-mono">{fmtEur(pricing?.hardwareCostEur || 0)}</span>
                  </div>
                  <div className="flex justify-between text-[#57534E]">
                    <span>Üretim & Kenar Bandı</span>
                    <span className="font-mono">
                      {fmtEur((pricing?.laborCostEur || 0) + (pricing?.edgeBandCostEur || 0))}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[#57534E]">Özel İskonto (%)</span>
                    <NumericInput
                      type="number"
                      inputMode="decimal"
                      aria-label="Özel iskonto yüzdesi"
                      min={0}
                      max={40}
                      value={discountPct}
                      onChange={(e) =>
                        setDiscountPct(Math.min(40, Math.max(0, Number(e.target.value) || 0)))
                      }
                      className="w-16 h-7 px-2 rounded-lg bg-[#FAF8F4] border border-[#DED8CC] font-mono text-right"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-[#F0ECE3] flex items-baseline justify-between">
                  <span className="font-bold text-[#141413]">KDV Dahil Toplam</span>
                  <span className="text-xl font-black font-mono text-[#141413]">
                    {fmtEur(discountedTotal)}
                  </span>
                </div>
              </div>
            </div>

            {/* Modül Özeti Listesi */}
            <div className="p-4 rounded-2xl bg-white border border-[#E5DFD3] space-y-2">
              <div className="font-bold text-[#141413]">
                Projede Yer Alan Modüller ({mainModules.length})
              </div>
              <div className="divide-y divide-[#F0ECE3]">
                {mainModules.map((m, i) => (
                  <div key={m.id} className="py-2 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold">
                        {i + 1}. {m.name}
                      </div>
                      <div className="text-[11px] text-[#78716C]">
                        Kapak: {resolveMatName(m.carcass.doorMaterialId)} • Gövde:{" "}
                        {resolveMatName(m.carcass.bodyMaterialId)}
                      </div>
                    </div>
                    <span className="font-mono text-[11px] px-2.5 py-1 rounded-full bg-[#F5F2EA]">
                      {Math.round(m.dimensions.width / 10)}×{Math.round(m.dimensions.height / 10)}×
                      {Math.round(m.dimensions.depth / 10)} cm
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* 3-Katmanlı Donanım & Yüzey Paketi Kıyaslama */}
            <div className="p-4 rounded-2xl bg-white border border-[#E5DFD3] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-[#141413]">Donanım Paketi Kıyaslama</div>
                <span className="text-[11px] text-[#78716C]">Tek tıkla fiyat farkını inceleyin</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: "eco",
                      title: "Ekonomik Paket",
                      desc: "Standart frenli menteşe · Kısmi açılım ray",
                      mult: 0.88,
                      tag: "-12%",
                    },
                    {
                      id: "std",
                      title: "Standart (Seçili)",
                      desc: "Tam açılım teleskopik · System 32 pim",
                      mult: 1,
                      tag: "Mevcut",
                    },
                    {
                      id: "pro",
                      title: "Premium Blum/Hettich",
                      desc: "LEGRABOX / TIP-ON · LED & köşe mekanizma",
                      mult: 1.18,
                      tag: "+18%",
                    },
                  ] as const
                ).map((pkg) => {
                  const active = selectedPackageTier === pkg.id;
                  const pkgPrice = Math.max(0, rawTotal * pkg.mult * (1 - discountPct / 100));
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setSelectedPackageTier(pkg.id)}
                      className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                        active
                          ? "bg-[#141413] text-white border-[#141413] shadow-xs"
                          : "bg-[#FAF8F4] hover:bg-[#F3EFE6] text-[#141413] border-[#E5DFD3]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold">{pkg.title}</span>
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full ${
                            active ? "bg-white/15 text-white" : "bg-[#EAE4D8] text-[#57534E]"
                          }`}
                        >
                          {pkg.tag}
                        </span>
                      </div>
                      <div
                        className={`text-[10px] mt-1 leading-snug ${
                          active ? "text-[#D6D3D1]" : "text-[#78716C]"
                        }`}
                      >
                        {pkg.desc}
                      </div>
                      <div className="font-mono text-xs font-bold mt-2">
                        {fmtEur(pkgPrice)}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Ücretsiz 3 Yüzey Numunesi & Uzman İç Mimar Röleve İnceleme Talebi */}
              <div className="pt-2.5 border-t border-[#F0ECE3] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] text-[#57534E]">
                    <strong className="text-[#141413]">Ücretsiz 3 Malzeme Numunesi:</strong>{" "}
                    Seçili kapak ve gövde renklerini sipariş öncesi evinizde inceleyin.
                  </div>
                  <button
                    type="button"
                    data-testid="quote-request-sample-box-btn"
                    disabled={conciergeBusy}
                    onClick={() => void submitConciergeRequest("sample_box")}
                    className={`h-8 px-3.5 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                      sampleRequested
                        ? "bg-emerald-700 text-white"
                        : "bg-[#F1EDE4] hover:bg-[#E7E1D5] text-[#141413] border border-[#DED7C8]"
                    }`}
                  >
                    {sampleRequested
                      ? `✓ Numune Kaydedildi (${sampleTrackingCode || "SMP"})`
                      : "3 Ücretsiz Numune İste"}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#F6F3EC]">
                  <div className="text-[11px] text-[#57534E]">
                    <strong className="text-[#141413]">Uzman İç Mimar Kontrolü:</strong>{" "}
                    Köşe, kolon veya süpürgelik detaylarını Birim mimarı ücretsiz doğrulasın.
                  </div>
                  <button
                    type="button"
                    data-testid="quote-request-architect-review-btn"
                    disabled={conciergeBusy}
                    onClick={() => void submitConciergeRequest("architect_review")}
                    className={`h-8 px-3.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                      architectRequested
                        ? "bg-[#1D4ED8] text-white"
                        : "bg-white hover:bg-[#F3EFE6] text-[#141413] border border-[#DED7C8]"
                    }`}
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>
                      {architectRequested
                        ? `✓ Mimar İncelemede (${architectTrackingCode || "ARC"})`
                        : "İç Mimar Desteği İste"}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Müşteri Bilgisi */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                aria-label="Müşteri adı soyadı veya firma"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Müşteri Adı Soyadı / Firma..."
                className="h-10 px-3.5 rounded-2xl bg-white border border-[#DED8CC] text-xs"
              />
              <input
                type="text"
                aria-label="Teslimat veya montaj notu"
                value={projectNote}
                onChange={(e) => setProjectNote(e.target.value)}
                placeholder="Teslimat veya montaj notu..."
                className="h-10 px-3.5 rounded-2xl bg-white border border-[#DED8CC] text-xs"
              />
            </div>
            </>
            )}
          </div>

          <div className="px-3.5 sm:px-6 py-3 sm:py-4 bg-[#F3EFE6] border-t border-[#E6E1D6] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenBomModal("cutlist");
                }}
                className="h-10 px-4 rounded-full bg-white hover:bg-[#EFECE4] border border-[#DED8CC] font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#57534E]" />
                <span>Kesim & CNC Listesi</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenStoreErpModal();
                }}
                className="h-10 px-4 rounded-full bg-white hover:bg-[#EFECE4] border border-[#DED8CC] font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Store className="w-3.5 h-3.5 text-[#57534E]" />
                <span>Birim Store / ERP Aktar</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handlePrintOffer}
              className="h-10 px-5 rounded-full bg-[#141413] hover:bg-[#292524] text-white font-semibold text-xs flex items-center gap-2 shadow-sm cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-[#D6C7B2]" />
              <span>Görselli Teklif Yazdır / PDF</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            </button>
          </div>
        </div>
      </div>
    );
  }
);

QuoteSummaryModal.displayName = "QuoteSummaryModal";
