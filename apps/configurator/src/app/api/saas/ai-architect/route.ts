import { NextRequest, NextResponse } from "next/server";
import { createInitialProject, parseAndMigrateProject, type DesignProject } from "@birim/core";
import {
  parseArchitecturalPromptIntent,
  summarizeLiveProjectContext,
  synthesizeProjectFromAiIntent,
  type AiArchitectIntent,
} from "@birim/catalog";
import {
  TenantSecurityError,
  assertSameOriginMutation,
  checkTenantRateLimit,
  resolveTenantRequestContext,
  resolveTrustedClientIp,
} from "../../../../lib/tenant-auth-guard";
import { callGeminiWithFreeToPaidFailover, parseModelList } from "../../../../lib/geminiApiFailover";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    assertSameOriginMutation(req);

    // Rate-limit per authenticated tenant or trusted client IP
    let rateKey = `ai_arch_ip:${resolveTrustedClientIp(req)}`;
    try {
      const ctx = resolveTenantRequestContext(req);
      rateKey = `ai_arch_tenant:${ctx.tenantId}`;
    } catch {
      // Allow interactive studio guests under strict per-IP rate limit
    }
    checkTenantRateLimit(rateKey, "ai_architect_post", 30);

    const body = (await req.json()) as {
      prompt?: string;
      currentProject?: unknown;
    };

    const promptText = String(body?.prompt || "").trim();
    if (!promptText || promptText.length < 4 || promptText.length > 2500) {
      return NextResponse.json(
        { ok: false, error: "Lütfen 4–2500 karakter arasında bir tasarım komutu girin." },
        { status: 400 }
      );
    }

    let safeProject: DesignProject;
    try {
      if (body?.currentProject) {
        const parsed = parseAndMigrateProject(body.currentProject);
        safeProject =
          "ok" in parsed ? (parsed.ok ? parsed.project : createInitialProject()) : parsed;
      } else {
        safeProject = createInitialProject();
      }
    } catch {
      safeProject = createInitialProject();
    }

    // Step 1: Deterministic Turkish/English architectural NLP intent extraction
    let intent: AiArchitectIntent = parseArchitecturalPromptIntent(promptText, safeProject);
    let providerUsed: "deterministic_parametric" | "gemini_hybrid" = "deterministic_parametric";

    // Step 2: Dual-Tier Gemini Failover (Free retries -> 1 Paid fallback)
    const digest = summarizeLiveProjectContext(safeProject);
    const sysInstruction = [
      "Sen Birim Mobilya'nın baş parametrik CAD/CAM mimarısın.",
      "Kullanıcının doğal dil talebini ve mevcut sahne özetini okuyup yalnızca geçerli bir JSON nesnesi döndür.",
      `Mevcut Sahne Özeti: ${JSON.stringify(digest)}`,
      "JSON alanları (yalnızca emin olduklarını doldur): mode ('create_scene'|'modify_existing'), domain ('kitchen'|'wardrobe'|'bathroom'|'living'|'entryway'|'contract'), layoutShape ('linear'|'l_shape'|'u_shape'), hasIsland (boolean), targetMainWallMm (1400..7200), targetSideWallMm (1600..5400), bodyMaterialId, doorMaterialId, ledEnabled (boolean).",
    ].join("\n");

    const architectFreeModels = parseModelList(
      process.env.GEMINI_ARCHITECT_FREE_MODELS || process.env.GEMINI_ARCHITECT_MODEL,
      ["gemini-2.5-flash", "gemini-2.5-flash-lite"]
    );
    const architectPaidModel = (
      process.env.GEMINI_ARCHITECT_PAID_MODEL ||
      process.env.GEMINI_ARCHITECT_MODEL ||
      "gemini-2.5-pro"
    ).trim();
    const failoverRes = await callGeminiWithFreeToPaidFailover<Partial<AiArchitectIntent>>({
      freeModels: architectFreeModels,
      paidModel: architectPaidModel,
      requestBody: {
        contents: [{ role: "user", parts: [{ text: `${sysInstruction}\n\nKullanıcı Talebi: ${promptText}` }] }],
        generationConfig: {
          temperature: 0.15,
          responseMimeType: "application/json",
        },
      },
      timeoutMs: 8500,
      extractValidResult: (rawJson) => {
        const llmJson = rawJson as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const rawText = llmJson?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) return null;
        try {
          return JSON.parse(rawText) as Partial<AiArchitectIntent>;
        } catch {
          return null;
        }
      },
    });

    if (failoverRes.data) {
      const parsed = failoverRes.data;
      intent = {
        ...intent,
        ...(parsed.mode ? { mode: parsed.mode } : {}),
        ...(parsed.domain ? { domain: parsed.domain } : {}),
        ...(parsed.layoutShape ? { layoutShape: parsed.layoutShape } : {}),
        ...(typeof parsed.hasIsland === "boolean" ? { hasIsland: parsed.hasIsland } : {}),
        ...(typeof parsed.targetMainWallMm === "number" &&
        parsed.targetMainWallMm >= 1400 &&
        parsed.targetMainWallMm <= 7200
          ? { targetMainWallMm: Math.round(parsed.targetMainWallMm) }
          : {}),
        ...(typeof parsed.ledEnabled === "boolean" ? { ledEnabled: parsed.ledEnabled } : {}),
      };
      providerUsed = "gemini_hybrid";
    }

    const blueprint = synthesizeProjectFromAiIntent(intent, safeProject, providerUsed);
    return NextResponse.json({
      ok: true,
      apiTierUsed: failoverRes.tierUsed,
      apiModelUsed: failoverRes.modelUsed,
      apiAttempts: failoverRes.attempts,
      blueprint,
    });
  } catch (err) {
    if (err instanceof TenantSecurityError) {
      return NextResponse.json(
        { ok: false, code: err.code, error: err.message },
        { status: err.httpStatus }
      );
    }
    return NextResponse.json(
      { ok: false, error: "AI Mimar proje sentezi sırasında beklenmeyen bir hata oluştu." },
      { status: 500 }
    );
  }
}
