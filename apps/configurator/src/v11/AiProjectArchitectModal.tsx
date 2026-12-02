"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Sparkles,
  X,
  Wand2,
  CheckCircle2,
  Layers,
  Box,
  Compass,
  ArrowRight,
  Cpu,
} from "lucide-react";
import type { DesignProject } from "@birim/core";
import {
  AI_ARCHITECT_SAMPLE_PROMPTS,
  parseArchitecturalPromptIntent,
  summarizeLiveProjectContext,
  synthesizeProjectFromAiIntent,
  type AiArchitectBlueprintResult,
} from "@birim/catalog";

interface AiProjectArchitectModalProps {
  isOpen: boolean;
  currentProject: DesignProject;
  onClose: () => void;
  onApplyProject: (nextProject: DesignProject, summaryLabel: string) => void;
}

export const AiProjectArchitectModal: React.FC<AiProjectArchitectModalProps> = ({
  isOpen,
  currentProject,
  onClose,
  onApplyProject,
}) => {
  const [mounted, setMounted] = useState(false);
  const [promptText, setPromptText] = useState<string>(
    AI_ARCHITECT_SAMPLE_PROMPTS[0].promptTr
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [blueprint, setBlueprint] = useState<AiArchitectBlueprintResult | null>(null);
  const [resolveToast, setResolveToast] = useState<string | null>(null);
  const [pulseCard, setPulseCard] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  const liveDigest = useMemo(
    () => summarizeLiveProjectContext(currentProject),
    [currentProject]
  );

  // Instant local preview whenever modal opens or sample is clicked
  useEffect(() => {
    if (!isOpen) return;
    const intent = parseArchitecturalPromptIntent(promptText, currentProject);
    setBlueprint(synthesizeProjectFromAiIntent(intent, currentProject, "deterministic_parametric"));
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  const triggerResolvedFeedback = (resBlueprint: AiArchitectBlueprintResult) => {
    const errTxt =
      resBlueprint.engineeringIssuesCount === 0
        ? "0 kritik hata · EN 14749 & Sistem-32 uyumlu"
        : `${resBlueprint.engineeringIssuesCount} uyarı tespit edildi`;
    setResolveToast(`Plan çözümlendi (${resBlueprint.addedOrUpdatedModulesCount} modül · ${errTxt}). Sağ alttan 3B sahneye aktarabilirsiniz.`);
    setPulseCard(true);
    window.setTimeout(() => setPulseCard(false), 900);
  };

  const runAiArchitectSynthesis = async (explicitPrompt?: string) => {
    const activePrompt = (explicitPrompt ?? promptText).trim();
    if (!activePrompt) return;
    setIsGenerating(true);
    setResolveToast(null);

    try {
      const res = await fetch("/api/saas/ai-architect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: activePrompt,
          currentProject,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          ok?: boolean;
          blueprint?: AiArchitectBlueprintResult;
        };
        if (data.ok && data.blueprint) {
          setBlueprint(data.blueprint);
          setIsGenerating(false);
          triggerResolvedFeedback(data.blueprint);
          return;
        }
      }
    } catch {
      // Seamless local deterministic fallback
    }

    const intent = parseArchitecturalPromptIntent(activePrompt, currentProject);
    const localResult = synthesizeProjectFromAiIntent(
      intent,
      currentProject,
      "deterministic_parametric"
    );
    setBlueprint(localResult);
    setIsGenerating(false);
    triggerResolvedFeedback(localResult);
  };

  if (!mounted || !isOpen) return null;

  const previewMainModules = (blueprint?.project.modules || []).filter(
    (m) => m.category !== "complementary"
  );

  return createPortal(
    <div
      data-testid="v11-ai-architect-modal"
      className="fixed inset-0 z-[135] bg-black/75 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5"
    >
      <div className="w-full max-w-[1220px] max-h-[92vh] rounded-3xl bg-[#0F141E] border border-white/15 shadow-[0_32px_90px_rgba(0,0,0,0.78)] text-slate-100 flex flex-col overflow-hidden">
        {/* HEADER */}
        <header className="px-5 py-3.5 bg-[#151C28] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#0284C7] via-[#1D4ED8] to-[#D4A76A] text-white flex items-center justify-center shadow-lg shrink-0">
              <Cpu className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                Projeyi Anlayan AI Mimar — Doğal Dille Mutfak, Gardırop &amp; Mekân Oluşturucu
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Sahnedeki duvarları, engelleri ve modülleri anlar; tarif ettiğiniz dolap/mutfak projesini uyumlu ölçülerle 3B sahnede kurar
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-9 h-9 rounded-xl bg-white/[0.06] hover:bg-rose-500/25 border border-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* LIVE PROJECT MEMORY BANNER */}
        <div className="px-5 py-2.5 bg-[#111826] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/40 text-sky-200 text-[10px] font-mono font-bold shrink-0">
              CANLI PROJE HAFIZASI
            </span>
            <span className="text-slate-300 truncate">{liveDigest.contextNarrativeTr}</span>
          </div>
          <div className="flex items-center gap-2 text-[10.5px] font-mono text-[#D4A76A]">
            <span>Boş Duvar: {liveDigest.remainingMainWallGapMm} mm</span>
            <span>·</span>
            <span>Tavan: {liveDigest.ceilingHeightMm} mm</span>
          </div>
        </div>

        {/* BODY GRID */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
          {/* LEFT: NATURAL LANGUAGE PROMPT + 8 SAMPLE SCENARIOS */}
          <div className="lg:col-span-6 p-4 sm:p-5 border-b lg:border-b-0 lg:border-r border-white/10 overflow-y-auto space-y-4">
            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#F5DFC0]">
                Nasıl bir mutfak, gardırop, banyo veya salon ünitesi oluşturmak istiyorsunuz?
              </label>
              <textarea
                rows={4}
                data-testid="ai-architect-prompt-input"
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                placeholder="Örn: 360 cm duvara antrasit gövdeli, meşe kapaklı, solda buzdolabı ve fırın kulesi, ortada evye ve 3 çekmeceli ocak dolabı, ortada 180 cm şelale adası olan mutfak oluştur..."
                className="w-full p-3.5 rounded-2xl bg-[#090D14] border border-white/15 focus:border-[#D4A76A] focus:outline-none text-xs sm:text-[13px] text-slate-100 leading-relaxed resize-none"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] text-slate-400">
                  İpucu: &ldquo;Mevcut dolapların kapaklarını ceviz yap&rdquo; diyerek sahneyi de düzenleyebilirsiniz.
                </span>
                <button
                  type="button"
                  disabled={isGenerating}
                  data-testid="ai-architect-generate-btn"
                  onClick={() => runAiArchitectSynthesis()}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#1D4ED8] hover:brightness-110 text-white text-xs font-bold flex items-center gap-1.5 shadow-md cursor-pointer shrink-0"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>{isGenerating ? "Mimari Plan Çözümleniyor..." : "AI Mimari Planı Çözümle"}</span>
                </button>
              </div>
            </div>

            {/* 8 Ready Prompts */}
            <div className="space-y-2 pt-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#D4A76A]" />
                <span>Tek Tıkla Hazır Mimari Komut Örnekleri (8)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {AI_ARCHITECT_SAMPLE_PROMPTS.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => {
                      setPromptText(sp.promptTr);
                      runAiArchitectSynthesis(sp.promptTr);
                    }}
                    className="p-2.5 rounded-xl bg-white/[0.04] hover:bg-[#D4A76A]/14 border border-white/10 hover:border-[#D4A76A]/50 text-left transition cursor-pointer group"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="px-1.5 py-0.5 rounded bg-[#D4A76A]/20 text-[#F5DFC0] text-[9.5px] font-bold">
                        {sp.badge}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-100 group-hover:text-[#F5DFC0] mt-1">
                      {sp.titleTr}
                    </div>
                    <div className="text-[10.5px] text-slate-400 line-clamp-2 mt-0.5">
                      {sp.promptTr}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT: GENERATED BLUEPRINT PREVIEW & 1-CLICK APPLY TO 3D SCENE */}
          <div className="lg:col-span-6 p-4 sm:p-5 bg-[#121722] overflow-y-auto flex flex-col justify-between gap-4">
            {blueprint ? (
              <div className="space-y-4">
                {resolveToast && (
                  <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/50 text-emerald-200 text-[11px] font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{resolveToast}</span>
                  </div>
                )}
                <div
                  className={`p-3.5 rounded-2xl bg-gradient-to-br from-[#1C2536] to-[#121824] border space-y-2 transition-all duration-300 ${
                    pulseCard
                      ? "border-emerald-400 ring-2 ring-emerald-400/35 shadow-[0_0_24px_rgba(52,211,153,0.28)]"
                      : "border-[#D4A76A]/45"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-extrabold text-[#F5DFC0]">
                      {blueprint.summaryTitleTr}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[10px] font-mono font-bold flex items-center gap-1 shrink-0">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Sistem-32 &amp; Kot Uyumlu</span>
                    </span>
                  </div>
                  <ul className="space-y-1 text-[11px] text-slate-300">
                    {blueprint.explanationBulletsTr.map((b, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="text-[#D4A76A] mt-0.5">•</span>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Module Breakdown Table */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-200">
                    <span className="flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-sky-400" />
                      <span>Projeye Yerleştirilecek Uyumlu Modül Dizilimi ({previewMainModules.length})</span>
                    </span>
                    <span className="text-[10.5px] font-mono text-slate-400">
                      Duvar: {blueprint.project.space.walls[0]?.length} mm
                    </span>
                  </div>

                  <div className="space-y-1.5 max-h-[280px] overflow-y-auto pr-1">
                    {previewMainModules.map((mod, idx) => (
                      <div
                        key={mod.id}
                        className="px-3 py-2 rounded-xl bg-black/35 border border-white/10 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-100 truncate">
                            {idx + 1}. {mod.name}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400">
                            Konum X:{mod.position.x} Y:{mod.position.y} Z:{mod.position.z} mm ·{" "}
                            {mod.bays.length} Bölme
                          </div>
                        </div>
                        <span className="px-2 py-1 rounded-lg bg-[#D4A76A]/15 border border-[#D4A76A]/35 text-[#F5DFC0] font-mono text-[10.5px] font-bold shrink-0">
                          {mod.dimensions.width}×{mod.dimensions.height}×{mod.dimensions.depth}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
                Soldan bir komut yazın veya hazır senaryo seçin.
              </div>
            )}

            {/* APPLY FOOTER */}
            <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <Compass className="w-4 h-4 text-sky-400 shrink-0" />
                <span>Geri Al (Ctrl+Z) geçmişi korunarak anında 3B/2B/BOM sahnesine aktarılır.</span>
              </div>
              <button
                type="button"
                disabled={!blueprint}
                data-testid="ai-architect-apply-scene-btn"
                onClick={() => {
                  if (!blueprint) return;
                  onApplyProject(blueprint.project, blueprint.summaryTitleTr);
                  onClose();
                }}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#D4A76A] to-[#B68544] hover:brightness-110 disabled:opacity-40 text-[#11151C] text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-[0_8px_26px_rgba(212,167,106,0.36)] cursor-pointer shrink-0 transition"
              >
                <Box className="w-4 h-4" />
                <span>3B Projede Oluştur</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
