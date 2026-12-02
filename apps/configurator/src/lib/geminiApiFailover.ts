/**
 * Dual-Tier & Multi-Model Gemini API Failover Helper
 *
 * Separate model chains for AI Architect (text/JSON) and AI Render (image-to-image):
 *   1) Tries `freeModels` in order with `GEMINI_API_KEY_FREE` (up to `GEMINI_FREE_MAX_RETRIES` total attempts)
 *   2) If all Free attempts fail (429/503/timeout/empty), makes EXACTLY ONE fallback call
 *      using `paidModel` with `GEMINI_API_KEY_PAID`.
 */

export type GeminiApiTierUsed = "free" | "paid" | "none";

export interface GeminiFailoverResult<T> {
  data: T | null;
  tierUsed: GeminiApiTierUsed;
  modelUsed: string | null;
  attempts: number;
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function parseModelList(raw: string | undefined, fallback: string[]): string[] {
  const list = String(raw || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return list.length > 0 ? list : fallback;
}

export async function callGeminiWithFreeToPaidFailover<T>(params: {
  freeModels: string[];
  paidModel: string;
  requestBody: Record<string, unknown>;
  timeoutMs: number;
  extractValidResult: (rawJson: unknown) => T | null;
}): Promise<GeminiFailoverResult<T>> {
  const freeKey = (process.env.GEMINI_API_KEY_FREE || process.env.GEMINI_API_KEY || "").trim();
  const paidKey = (process.env.GEMINI_API_KEY_PAID || "").trim();
  const maxFreeRetries = Math.max(
    1,
    Math.min(4, Number.parseInt(process.env.GEMINI_FREE_MAX_RETRIES || "2", 10) || 2)
  );

  const attemptCall = async (apiKey: string, model: string): Promise<T | null> => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(params.requestBody),
        signal: AbortSignal.timeout(params.timeoutMs),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as unknown;
      return params.extractValidResult(json);
    } catch {
      return null;
    }
  };

  let attempts = 0;

  // Stage 1: Try Free API key across `freeModels` in order (up to `maxFreeRetries` attempts)
  if (freeKey.length > 12 && params.freeModels.length > 0) {
    for (let i = 0; i < maxFreeRetries; i++) {
      const modelHere = params.freeModels[Math.min(i, params.freeModels.length - 1)];
      attempts += 1;
      const extracted = await attemptCall(freeKey, modelHere);
      if (extracted !== null) {
        return { data: extracted, tierUsed: "free", modelUsed: modelHere, attempts };
      }
      if (i < maxFreeRetries - 1) {
        await delay(450);
      }
    }
  }

  // Stage 2: Exactly ONE fallback attempt with Paid / Ultra-Credit API key using `paidModel`
  if (paidKey.length > 12 && paidKey !== freeKey && params.paidModel) {
    attempts += 1;
    const extracted = await attemptCall(paidKey, params.paidModel);
    if (extracted !== null) {
      return { data: extracted, tierUsed: "paid", modelUsed: params.paidModel, attempts };
    }
  }

  return { data: null, tierUsed: "none", modelUsed: null, attempts };
}
