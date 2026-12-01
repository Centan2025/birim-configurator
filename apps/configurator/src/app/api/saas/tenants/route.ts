import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  PLAN_ENTITLEMENTS_MATRIX,
  getTenantProfileByIdOrSlug,
  listRegisteredTenantProfiles,
  registerOrUpdateTenantProfile,
  type SaasRoleId,
  type TenantWorkspaceProfile,
} from "@birim/core";
import {
  TenantSecurityError,
  assertSameOriginMutation,
  assertTenantPermissionAndEntitlement,
  listTenantAuditEvents,
  recordTenantAuditEvent,
  resolveTenantRequestContext,
  signTenantSessionToken,
} from "../../../../lib/tenant-auth-guard";

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const RESERVED_PLATFORM_DOMAINS = new Set([
  "birim.com",
  "www.birim.com",
  "modul.birim.com",
  "modul.app",
  "app.modul.app",
  "modul.studio",
  "app.modul.studio",
  "localhost",
  "127.0.0.1",
]);

const TenantPatchSchema = z
  .object({
    brand: z
      .object({
        displayName: z.string().trim().min(1).max(80).optional(),
        legalName: z.string().trim().min(1).max(160).optional(),
        logoVariant: z.enum(["birim_signature", "custom_wordmark"]).optional(),
        badgeSubtitle: z.string().trim().max(24).optional(),
        primaryColorHex: z.string().regex(HEX_COLOR_RE).optional(),
        accentColorHex: z.string().regex(HEX_COLOR_RE).optional(),
        customDomain: z
          .string()
          .trim()
          .toLowerCase()
          .min(3)
          .max(120)
          .regex(/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/)
          .optional(),
        quoteCodePrefix: z.string().trim().toUpperCase().min(2).max(6).regex(/^[A-Z0-9]+$/).optional(),
        supportEmail: z.string().trim().email().max(160).optional(),
        defaultCurrency: z.enum(["EUR", "TRY"]).optional(),
        defaultDisplayUnit: z.enum(["mm", "cm"]).optional(),
      })
      .strict()
      .optional(),
    construction: z
      .object({
        id: z.string().max(80).optional(),
        name: z.string().max(120).optional(),
        defaultCarcassThicknessMm: z.number().min(12).max(36).optional(),
        defaultBackThicknessMm: z.number().min(3).max(19).optional(),
        defaultDoorThicknessMm: z.number().min(8).max(40).optional(),
        defaultEdgeBandMm: z.number().min(0.4).max(3).optional(),
        backPanelMounting: z.enum(["grooved_8mm", "rabbeted_8mm", "surface_nailed_4mm"]).optional(),
        backGrooveDepthMm: z.number().min(0).max(20).optional(),
        backOffsetFromRearMm: z.number().min(0).max(80).optional(),
        connectorSystem: z.enum(["minifix_dowel", "lamello_cabineo", "confirmat"]).optional(),
        system32PitchMm: z.number().min(16).max(64).optional(),
        system32FrontSetbackMm: z.number().min(20).max(120).optional(),
        defaultPlinthHeightMm: z.number().min(0).max(250).optional(),
      })
      .passthrough()
      .optional(),
    machine: z
      .object({
        id: z.string().max(80).optional(),
        name: z.string().max(120).optional(),
        primaryCncFormat: z.enum(["homag_mpr", "biesse_cix", "scm_xcs", "iso_gcode"]).optional(),
        panelSawFormat: z.enum(["selco_xml", "holzma_ptx", "opticut_csv"]).optional(),
        sawKerfMm: z.number().min(1).max(12).optional(),
        sheetTrimMarginMm: z.number().min(0).max(50).optional(),
        preMillingAllowanceMm: z.number().min(0).max(5).optional(),
        toolNumbers: z.record(z.string(), z.number().int().min(1).max(999)).optional(),
      })
      .passthrough()
      .optional(),
    pricing: z
      .object({
        currency: z.enum(["EUR", "TRY"]).optional(),
        eurTryExchangeRate: z.number().min(0.1).max(500).optional(),
        vatRatePercent: z.number().min(0).max(50).optional(),
        markupMultiplier: z.number().min(0.5).max(10).optional(),
        wasteFactorPercent: z.number().min(0).max(60).optional(),
        dealerDiscountPercent: z.number().min(0).max(70).optional(),
        maxSalesRepDiscountPercent: z.number().min(0).max(50).optional(),
        laborCostPerCutPieceEur: z.number().min(0).max(500).optional(),
      })
      .passthrough()
      .optional(),
  })
  .strict();

export async function GET(req: NextRequest) {
  try {
    const requestedTenant = req.nextUrl.searchParams.get("tenantId") || undefined;
    const ctx = resolveTenantRequestContext(req, { tenantId: requestedTenant });
    const entitlements = PLAN_ENTITLEMENTS_MATRIX[ctx.profile.planId];
    const isProd = process.env.NODE_ENV === "production";
    const visibleTenants =
      ctx.role === "platform_admin"
        ? listRegisteredTenantProfiles()
        : [ctx.profile];
    const canViewAuditLogs =
      ctx.role === "platform_admin" ||
      ctx.role === "org_owner" ||
      ctx.role === "org_admin";

    return NextResponse.json({
      ok: true,
      activeTenant: ctx.profile,
      entitlements,
      role: ctx.role,
      ...(!isProd && ctx.authenticated
        ? {
            demoSessionToken: signTenantSessionToken({
              tenantId: ctx.tenantId,
              role: ctx.role,
              userId: ctx.userId,
            }),
          }
        : {}),
      auditLogs: canViewAuditLogs ? listTenantAuditEvents(ctx.tenantId).slice(0, 25) : [],
      availableTenants: visibleTenants.map((t) => ({
        tenantId: t.tenantId,
        slug: t.slug,
        displayName: t.brand.displayName,
        legalName: t.brand.legalName,
        planId: t.planId,
        currency: t.pricing.currency,
        carcassThicknessMm: t.construction.defaultCarcassThicknessMm,
        connectorSystem: t.construction.connectorSystem,
        cncFormat: t.machine.primaryCncFormat,
      })),
    });
  } catch (err) {
    if (err instanceof TenantSecurityError) {
      return NextResponse.json({ ok: false, code: err.code, error: err.message }, { status: err.httpStatus });
    }
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "SaaS kiracı bilgisi alınamadı." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    assertSameOriginMutation(req);
    const body = (await req.json()) as {
      tenantId?: string;
      role?: SaasRoleId;
      patch?: Partial<Pick<TenantWorkspaceProfile, "construction" | "machine" | "pricing" | "brand">>;
    };
    const ctx = resolveTenantRequestContext(req, {
      tenantId: body.tenantId,
      sessionRole: body.role,
    });
    assertTenantPermissionAndEntitlement(ctx, "tenant:manage_settings");

    const parsedPatch = TenantPatchSchema.safeParse(body.patch || {});
    if (!parsedPatch.success) {
      const issue = parsedPatch.error.issues[0];
      return NextResponse.json(
        {
          ok: false,
          code: "INVALID_TENANT_PATCH",
          error: `Geçersiz organizasyon ayarı (${issue?.path.join(".") || "patch"}): ${issue?.message || "Şema hatası"}`,
        },
        { status: 400 }
      );
    }

    const base = getTenantProfileByIdOrSlug(ctx.tenantId);
    const validatedPatch = parsedPatch.data;

    if (
      validatedPatch.brand?.customDomain &&
      validatedPatch.brand.customDomain.toLowerCase() !== base.brand.customDomain.toLowerCase()
    ) {
      assertTenantPermissionAndEntitlement(ctx, "tenant:manage_settings", "allowCustomDomain");
      const candidateDomain = validatedPatch.brand.customDomain.toLowerCase();
      if (RESERVED_PLATFORM_DOMAINS.has(candidateDomain) && base.slug !== "birim") {
        throw new TenantSecurityError(
          "CUSTOM_DOMAIN_RESERVED",
          `'${candidateDomain}' platform ana alan adıdır ve başka bir organizasyona atanamaz.`,
          409
        );
      }
      const collision = listRegisteredTenantProfiles().find(
        (t) =>
          t.tenantId !== base.tenantId &&
          t.brand.customDomain.toLowerCase() === candidateDomain
      );
      if (collision) {
        throw new TenantSecurityError(
          "CUSTOM_DOMAIN_ALREADY_CLAIMED",
          `'${candidateDomain}' özel alan adı başka bir organizasyon tarafından kullanılmaktadır.`,
          409
        );
      }
    }

    const updated: TenantWorkspaceProfile = {
      ...base,
      brand: {
        ...base.brand,
        ...((validatedPatch.brand as Partial<TenantWorkspaceProfile["brand"]>) || {}),
      },
      construction: {
        ...base.construction,
        ...((validatedPatch.construction as Partial<TenantWorkspaceProfile["construction"]>) || {}),
      },
      machine: {
        ...base.machine,
        ...((validatedPatch.machine as Partial<TenantWorkspaceProfile["machine"]>) || {}),
        toolNumbers: {
          ...base.machine.toolNumbers,
          ...(validatedPatch.machine?.toolNumbers || {}),
        },
      },
      pricing: {
        ...base.pricing,
        ...((validatedPatch.pricing as Partial<TenantWorkspaceProfile["pricing"]>) || {}),
      },
    };
    const saved = registerOrUpdateTenantProfile(updated);
    const audit = recordTenantAuditEvent({
      tenantId: saved.tenantId,
      actorUserId: ctx.userId,
      actorRole: ctx.role,
      action: "TENANT_PROFILE_UPDATED",
      targetType: "tenant_settings",
      targetId: saved.tenantId,
      metadata: { updatedKeys: Object.keys(validatedPatch) },
    });

    return NextResponse.json({
      ok: true,
      tenant: saved,
      entitlements: PLAN_ENTITLEMENTS_MATRIX[saved.planId],
      audit,
    });
  } catch (err) {
    if (err instanceof TenantSecurityError) {
      return NextResponse.json({ ok: false, code: err.code, error: err.message }, { status: err.httpStatus });
    }
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Kiracı ayarları güncellenemedi." },
      { status: 500 }
    );
  }
}
