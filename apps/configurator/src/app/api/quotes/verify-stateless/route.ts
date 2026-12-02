import { NextRequest, NextResponse } from "next/server";
import { getTenantProfileByIdOrSlug } from "@birim/core";
import { decodeSharePayloadBase64Url } from "../../../../lib/quote-codec";
import { verifyStatelessShareHmac } from "../../../../lib/server-quote-store";
import { checkTenantRateLimit, resolveTrustedClientIp } from "../../../../lib/tenant-auth-guard";

export async function POST(req: NextRequest) {
  try {
    const ip = resolveTrustedClientIp(req);
    checkTenantRateLimit(`ip:${ip}`, "quotes_verify_stateless", 45);
    const body = (await req.json()) as { token?: string; expectedCode?: string };
    if (!body?.token || typeof body.token !== "string") {
      return NextResponse.json({ ok: false, error: "Geçersiz paylaşım jetonu." }, { status: 400 });
    }
    const decoded = decodeSharePayloadBase64Url<{
      code?: string;
      tenantId?: string;
      verifiedTotalEur?: number;
      sig?: string;
      project?: unknown;
    }>(body.token);
    if (!decoded || !decoded.code || !decoded.tenantId || !decoded.sig || !decoded.project) {
      return NextResponse.json({ ok: false, error: "İmzasız veya eksik paylaşım verisi reddedildi." }, { status: 400 });
    }
    if (body.expectedCode && decoded.code.toUpperCase() !== body.expectedCode.toUpperCase()) {
      return NextResponse.json({ ok: false, error: "Teklif kodu uyuşmazlığı." }, { status: 403 });
    }
    const projectJson = JSON.stringify(decoded.project);
    const isValid = verifyStatelessShareHmac({
      code: decoded.code,
      tenantId: decoded.tenantId,
      verifiedTotalEur: Number(decoded.verifiedTotalEur || 0),
      projectJson,
      sig: decoded.sig,
    });
    if (!isValid) {
      return NextResponse.json({ ok: false, error: "Paylaşım bağlantısı kriptografik imzası geçersiz." }, { status: 403 });
    }
    const tenantProfile = getTenantProfileByIdOrSlug(decoded.tenantId);
    return NextResponse.json({
      ok: true,
      code: decoded.code,
      tenantId: tenantProfile.tenantId,
      brand: tenantProfile.brand,
      currency: tenantProfile.pricing.currency,
      verifiedTotalEur: Number(decoded.verifiedTotalEur || 0),
      hmacShort: decoded.sig.slice(0, 10),
      project: decoded.project,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Doğrulama işlemi başarısız." }, { status: 400 });
  }
}
