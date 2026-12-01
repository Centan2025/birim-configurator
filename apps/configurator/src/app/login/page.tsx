"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Building2, KeyRound } from "lucide-react";
import { useConfiguratorStore, type ConfiguratorState } from "../../store/useConfiguratorStore";
import type { SaasRoleId } from "@birim/core";

function sanitizeInternalNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/v3/studio";
  }
  return rawNext;
}

function ModulSaasLoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const inviteToken = searchParams?.get("invite") || "";
  const nextPath = sanitizeInternalNextPath(searchParams?.get("next"));

  const switchActiveTenant = useConfiguratorStore((s: ConfiguratorState) => s.switchActiveTenant);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);
    try {
      const payload = inviteToken
        ? { action: "accept_invite" as const, inviteToken, fullName, password }
        : { action: "login" as const, email, password };

      const res = await fetch("/api/saas/auth", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        activeMembership?: { tenantId: string; role: SaasRoleId };
        membership?: { tenantId: string; role: SaasRoleId };
      };
      const resolvedMembership = data.activeMembership || data.membership;
      if (!res.ok || !data.ok || !resolvedMembership) {
        setErrorMsg(data.error || "Giriş başarısız oldu.");
        return;
      }
      // Session token is kept exclusively in the httpOnly `modul_session` cookie (never stored in localStorage)
      switchActiveTenant(resolvedMembership.tenantId, resolvedMembership.role);
      router.push(nextPath);
    } catch {
      setErrorMsg("Sunucu bağlantısı kurulamadı.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modul-saas-light-page min-h-screen bg-[#F5F3EE] text-[#141413] flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white border border-[#DED8CC] rounded-3xl p-8 shadow-xl space-y-6">
        <div className="space-y-1.5">
          <div className="w-11 h-11 rounded-2xl bg-[#141413] text-[#E5D3B8] flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
          <h1 className="text-lg font-bold tracking-tight pt-2">
            {inviteToken ? "Ekip Davetini Kabul Et" : "Modül SaaS Organizasyon Girişi"}
          </h1>
          <p className="text-xs text-[#57534E]">
            {inviteToken
              ? "Ad soyad ve yeni parolanızı belirleyerek organizasyon çalışma alanına katılın."
              : "Üretici fabrikanız, iç mimarlık ofisiniz veya bayi hesabınızla oturum açın."}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {inviteToken ? (
            <label className="block space-y-1">
              <span className="font-semibold text-[#44403C]">Ad Soyad</span>
              <input
                type="text"
                required
                placeholder="Örn: Zeynep Kaya"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl border border-[#DED8CC] bg-[#FAF9F6] font-medium"
              />
            </label>
          ) : (
            <label className="block space-y-1">
              <span className="font-semibold text-[#44403C]">Kurumsal E-Posta</span>
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="ornek@firma.com.tr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl border border-[#DED8CC] bg-[#FAF9F6] font-medium"
              />
            </label>
          )}
          <label className="block space-y-1">
            <span className="font-semibold text-[#44403C]">Parola</span>
            <input
              type="password"
              required
              minLength={inviteToken ? 8 : 1}
              autoComplete={inviteToken ? "new-password" : "current-password"}
              placeholder="En az 8 karakter"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-10 px-3.5 rounded-xl border border-[#DED8CC] bg-[#FAF9F6] font-medium"
            />
          </label>

          {errorMsg && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-900 font-semibold">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-10 rounded-xl bg-[#141413] text-white font-bold inline-flex items-center justify-center gap-2 hover:bg-stone-800 cursor-pointer"
          >
            <KeyRound className="w-4 h-4 text-[#E5D3B8]" />
            <span>
              {loading
                ? "Doğrulanıyor..."
                : inviteToken
                ? "Daveti Tamamla ve Başlat"
                : "Oturum Aç ve Devam Et"}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>

        <div className="pt-3 border-t border-[#EFECE5] flex items-center justify-between text-xs text-[#57534E]">
          <span>Yeni üretici veya tasarım ofisi misiniz?</span>
          <Link href="/onboarding" className="font-bold text-[#141413] underline">
            5 Dakikada Firma Kur
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function ModulSaasLoginPage() {
  return (
    <React.Suspense fallback={null}>
      <ModulSaasLoginInner />
    </React.Suspense>
  );
}
