import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_MATERIALS } from "@birim/core";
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

interface AiRenderStyleProfile {
  id: string;
  titleTr: string;
  architecturalPromptEn: string;
  kelvinShift: number;
  contrastGain: number;
  bloomStrength: number;
  vignetteStrength: number;
  clayDesaturate: boolean;
}

const RENDER_STYLE_PROFILES: Record<string, AiRenderStyleProfile> = {
  birim_loft: {
    id: "birim_loft",
    titleTr: "Birim Mimari Galeri Loft (Brüt Beton & Doğal Işık)",
    architecturalPromptEn:
      "Architectural interior photography in a minimalist brutalist loft gallery with raw architectural concrete walls, floor-to-ceiling daylight windows, dramatic natural sunlight and crisp soft shadows, sculptural bespoke cabinetry, high-end architectural digest style, 8k photorealistic.",
    kelvinShift: 6,
    contrastGain: 1.14,
    bloomStrength: 0.22,
    vignetteStrength: 0.26,
    clayDesaturate: false,
  },
  nordic_golden: {
    id: "nordic_golden",
    titleTr: "İskandinav Gün Batımı (Golden Hour & Sıcak Meşe)",
    architecturalPromptEn:
      "Warm Scandinavian architectural interior at golden hour, soft low-angle warm sunlight streaming across natural oak parquet and linen textures, ultra-realistic PBR wood grain and matte lacquer reflections.",
    kelvinShift: 22,
    contrastGain: 1.1,
    bloomStrength: 0.3,
    vignetteStrength: 0.2,
    clayDesaturate: false,
  },
  milano_luxury_night: {
    id: "milano_luxury_night",
    titleTr: "Milano Lüks Akşam (2700K Gizli LED & Mermer Yansıma)",
    architecturalPromptEn:
      "Evening Milanese luxury penthouse interior, moody architectural ambient lighting with warm 2700K concealed linear LED cabinet strips, smoked glass reflections, honed Calacatta stone floor.",
    kelvinShift: 14,
    contrastGain: 1.22,
    bloomStrength: 0.36,
    vignetteStrength: 0.42,
    clayDesaturate: false,
  },
  japandi_studio: {
    id: "japandi_studio",
    titleTr: "Japandi Minimalist (Kuzey Işığı & Mikro-Beton)",
    architecturalPromptEn:
      "Serene Japandi architectural interior with micro-cement floor, diffused north-facing overcast daylight, wabi-sabi minimal styling, ultra-clean matte joinery lines.",
    kelvinShift: -4,
    contrastGain: 1.06,
    bloomStrength: 0.18,
    vignetteStrength: 0.16,
    clayDesaturate: false,
  },
  architectural_clay: {
    id: "architectural_clay",
    titleTr: "Mimari Beyaz Maket / Clay Işık Analizi",
    architecturalPromptEn:
      "Pure matte white architectural museum scale model clay render, soft global illumination ambient occlusion, crisp shadow study highlighting every cabinet reveal and CNC door groove.",
    kelvinShift: -2,
    contrastGain: 1.18,
    bloomStrength: 0.14,
    vignetteStrength: 0.22,
    clayDesaturate: true,
  },
  catalog_packshot: {
    id: "catalog_packshot",
    titleTr: "Katalog Sonsuz Stüdyo Ürün Çekimi",
    architecturalPromptEn:
      "Commercial furniture catalog studio photography on a clean seamless architectural cyclorama backdrop, three-point softbox lighting, tack-sharp joinery details.",
    kelvinShift: 0,
    contrastGain: 1.12,
    bloomStrength: 0.15,
    vignetteStrength: 0.1,
    clayDesaturate: false,
  },
};

export async function POST(req: NextRequest) {
  try {
    assertSameOriginMutation(req);

    let rateKey = `ai_render_ip:${resolveTrustedClientIp(req)}`;
    try {
      const ctx = resolveTenantRequestContext(req);
      rateKey = `ai_render_tenant:${ctx.tenantId}`;
    } catch {
      // Studio guest fallback with strict IP rate limit
    }
    checkTenantRateLimit(rateKey, "ai_render_post", 20);

    const body = (await req.json()) as {
      styleId?: string;
      aspectRatio?: "16:9" | "9:16" | "4:5" | "1:1";
      customPromptNote?: string;
      viewportPngDataUrl?: string;
      sceneSummary?: {
        projectName?: string;
        moduleCount?: number;
        wallWidthMm?: number;
        ceilingHeightMm?: number;
        bodyMaterialId?: string;
        doorMaterialId?: string;
        doorProfile?: string;
      };
    };

    const styleProfile =
      RENDER_STYLE_PROFILES[body.styleId || "birim_loft"] || RENDER_STYLE_PROFILES.birim_loft;
    const bodyMat =
      DEFAULT_MATERIALS.find((m) => m.id === body.sceneSummary?.bodyMaterialId)?.name ||
      "Mat Beyaz";
    const doorMat =
      DEFAULT_MATERIALS.find((m) => m.id === body.sceneSummary?.doorMaterialId)?.name ||
      "İpek Mat Kaşmir Lake";

    const synthesizedPrompt = [
      styleProfile.architecturalPromptEn,
      `Preserve exact cabinet geometry, bay divisions, reveal gaps, and proportions from the reference 3D CAD viewport (${
        body.sceneSummary?.moduleCount || 1
      } modules across ${body.sceneSummary?.wallWidthMm || 3600}mm wall).`,
      `Cabinet carcass material: ${bodyMat}; Front door/drawer finish: ${doorMat}; Door profile: ${
        body.sceneSummary?.doorProfile || "flat_slab"
      }.`,
      body.customPromptNote ? `User direction: ${String(body.customPromptNote).slice(0, 400)}` : "",
      "No text, no watermarks, no distorted logos.",
    ]
      .filter(Boolean)
      .join(" ");

    // Dual-Tier Cloud Gemini Multimodal Image-to-Image Render (Free retries -> 1 Paid/Ultra-Credit fallback)
    const rawDataUrl = String(body.viewportPngDataUrl || "");
    const base64Match = rawDataUrl.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);

    if (base64Match && base64Match[2].length < 8_000_000) {
      const mimeType = `image/${base64Match[1]}`;
      const imgBase64 = base64Match[2];
      const renderFreeModels = parseModelList(
        process.env.GEMINI_RENDER_FREE_MODELS || process.env.GEMINI_RENDER_MODEL,
        ["gemini-2.5-flash-image"]
      );
      const renderPaidModel = (
        process.env.GEMINI_RENDER_PAID_MODEL ||
        process.env.GEMINI_RENDER_MODEL ||
        "gemini-2.5-flash-image"
      ).trim();

      const renderFailover = await callGeminiWithFreeToPaidFailover<{ mimeType: string; data: string }>({
        freeModels: renderFreeModels,
        paidModel: renderPaidModel,
        requestBody: {
          contents: [
            {
              role: "user",
              parts: [
                { inlineData: { mimeType, data: imgBase64 } },
                { text: synthesizedPrompt },
              ],
            },
          ],
          generationConfig: {
            responseModalities: ["IMAGE", "TEXT"],
          },
        },
        timeoutMs: 25000,
        extractValidResult: (rawJson) => {
          const gData = rawJson as {
            candidates?: Array<{
              content?: {
                parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }>;
              };
            }>;
          };
          const imgPart = gData?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
          if (!imgPart?.inlineData?.data) return null;
          return {
            mimeType: imgPart.inlineData.mimeType || "image/png",
            data: imgPart.inlineData.data,
          };
        },
      });

      if (renderFailover.data) {
        return NextResponse.json({
          ok: true,
          engineMode: "cloud_gemini_img2img",
          apiTierUsed: renderFailover.tierUsed,
          apiModelUsed: renderFailover.modelUsed,
          apiAttempts: renderFailover.attempts,
          renderedDataUrl: `data:${renderFailover.data.mimeType};base64,${renderFailover.data.data}`,
          synthesizedPrompt,
          styleProfile,
        });
      }
    }

    return NextResponse.json({
      ok: true,
      engineMode: "studio_hdr_multipass",
      synthesizedPrompt,
      styleProfile,
    });
  } catch (err) {
    if (err instanceof TenantSecurityError) {
      return NextResponse.json(
        { ok: false, code: err.code, error: err.message },
        { status: err.httpStatus }
      );
    }
    return NextResponse.json(
      { ok: false, error: "AI Render işlemi sırasında beklenmeyen bir hata oluştu." },
      { status: 500 }
    );
  }
}
