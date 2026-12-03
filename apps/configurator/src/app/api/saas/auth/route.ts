import { NextRequest, NextResponse } from "next/server";
import type {
  BackPanelMountingMode,
  CncMachineFormatId,
  ConnectorSystemType,
  SaasPlanId,
  SaasRoleId,
} from "@birim/core";
import {
  TenantSecurityError,
  assertSameOriginMutation,
  assertTenantPermissionAndEntitlement,
  checkTenantRateLimit,
  extractCookieValue,
  resolveTenantRequestContext,
  resolveTrustedClientIp,
  signTenantSessionToken,
  verifyTenantSessionToken,
} from "../../../../lib/tenant-auth-guard";
import { modulPostgresRepo } from "../../../../lib/modul-postgres-repository";

function resolveClientIpKey(req: NextRequest): string {
  return `ip:${resolveTrustedClientIp(req)}`;
}

export async function POST(req: NextRequest) {
  try {
    assertSameOriginMutation(req);
    const exposeTokenInJson = process.env.NODE_ENV !== "production";
    const body = (await req.json()) as {
      action?: "login" | "register_org" | "create_invite" | "accept_invite" | "logout";
      email?: string;
      password?: string;
      fullName?: string;
      tenantId?: string;
      companyDisplayName?: string;
      companyLegalName?: string;
      slug?: string;
      planId?: SaasPlanId;
      currency?: "EUR" | "TRY";
      carcassThicknessMm?: number;
      backPanelMounting?: BackPanelMountingMode;
      connectorSystem?: ConnectorSystemType;
      primaryCncFormat?: CncMachineFormatId;
      invitedEmail?: string;
      invitedRole?: SaasRoleId;
      inviteToken?: string;
    };

    const clientIpKey = resolveClientIpKey(req);

    if (body.action === "login") {
      checkTenantRateLimit(clientIpKey, "saas_auth_login", 20);
      if (body.email) {
        checkTenantRateLimit(`email:${body.email.trim().toLowerCase()}`, "saas_auth_login_email", 15);
      }
      const auth = modulPostgresRepo.authenticateUser(body.email || "", body.password || "");
      const chosenMembership =
        (body.tenantId
          ? auth.memberships.find((m) => m.tenantId === body.tenantId)
          : auth.memberships[0]) || auth.memberships[0];

      if (!chosenMembership) {
        throw new TenantSecurityError("NO_ACTIVE_MEMBERSHIP", "Kullanıcının aktif bir organizasyon üyeliği bulunamadı.", 403);
      }

      const effectiveRole: SaasRoleId = auth.user.isPlatformSuperAdmin
        ? "platform_admin"
        : chosenMembership.role;

      const sessionToken = signTenantSessionToken({
        tenantId: chosenMembership.tenantId,
        userId: auth.user.id,
        role: effectiveRole,
        branchId: chosenMembership.branchCode || null,
      });

      const res = NextResponse.json({
        ok: true,
        user: auth.user,
        activeMembership: chosenMembership,
        memberships: auth.memberships,
        ...(exposeTokenInJson ? { sessionToken } : {}),
      });
      res.cookies?.set?.("modul_session", sessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 8 * 3600,
      });
      return res;
    }

    if (body.action === "register_org") {
      checkTenantRateLimit(clientIpKey, "saas_auth_register", 10);
      if (!body.password || body.password.trim().length < 8 || body.password.length > 128) {
        throw new TenantSecurityError(
          "WEAK_PASSWORD",
          "Parola 8 ile 128 karakter arasında olmalıdır.",
          400
        );
      }
      if (body.planId === "enterprise") {
        throw new TenantSecurityError(
          "ENTERPRISE_PLAN_REQUIRES_SALES",
          "Enterprise abonelik yalnızca sözleşmeli satış veya ödeme doğrulaması ile aktif edilebilir.",
          403
        );
      }
      const created = await modulPostgresRepo.registerOrganizationAndOwner({
        companyDisplayName: body.companyDisplayName || "Yeni Mobilya Stüdyosu",
        companyLegalName: body.companyLegalName || body.companyDisplayName || "Yeni Mobilya A.Ş.",
        slug: body.slug || `firma-${Date.now()}`,
        ownerFullName: body.fullName || "Firma Yöneticisi",
        ownerEmail: (body.email || "").trim(),
        password: body.password,
        planId: body.planId || "starter",
        currency: body.currency || "TRY",
        carcassThicknessMm: body.carcassThicknessMm || 18,
        backPanelMounting: body.backPanelMounting || "grooved_8mm",
        connectorSystem: body.connectorSystem || "minifix_dowel",
        primaryCncFormat: body.primaryCncFormat || "homag_mpr",
      });

      const sessionToken = signTenantSessionToken({
        tenantId: created.tenant.tenantId,
        userId: created.owner.id,
        role: "org_owner",
      });

      const regRes = NextResponse.json(
        {
          ok: true,
          tenant: created.tenant,
          owner: created.owner,
          membership: created.membership,
          ...(exposeTokenInJson ? { sessionToken } : {}),
        },
        { status: 201 }
      );
      regRes.cookies?.set?.("modul_session", sessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 8 * 3600,
      });
      return regRes;
    }

    if (body.action === "create_invite") {
      const ctx = resolveTenantRequestContext(req, { tenantId: body.tenantId });
      assertTenantPermissionAndEntitlement(ctx, "tenant:manage_members");
      const invite = modulPostgresRepo.createMemberInvitation({
        tenantId: ctx.tenantId,
        invitedEmail: body.invitedEmail || "",
        role: body.invitedRole || "designer",
        invitedByUserId: ctx.userId,
      });
      return NextResponse.json({ ok: true, invite }, { status: 201 });
    }

    if (body.action === "accept_invite") {
      checkTenantRateLimit(clientIpKey, "saas_auth_accept_invite", 15);
      if (!body.password || body.password.trim().length < 8) {
        throw new TenantSecurityError(
          "WEAK_PASSWORD",
          "Parola en az 8 karakter uzunluğunda olmalıdır.",
          400
        );
      }
      const existingClaims = verifyTenantSessionToken(
        req.headers.get("x-modul-session-token") || extractCookieValue(req.headers.get("cookie"), "modul_session")
      );
      const membership = modulPostgresRepo.acceptMemberInvitation({
        inviteToken: body.inviteToken || "",
        fullName: body.fullName || "Ekip Üyesi",
        password: body.password,
        authenticatedUserId: existingClaims?.userId ?? null,
      });
      const sessionToken = signTenantSessionToken({
        tenantId: membership.tenantId,
        userId: membership.userId,
        role: membership.role,
      });
      const invRes = NextResponse.json({
        ok: true,
        membership,
        ...(exposeTokenInJson ? { sessionToken } : {}),
      });
      invRes.cookies?.set?.("modul_session", sessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 8 * 3600,
      });
      return invRes;
    }

    if (body.action === "logout") {
      const res = NextResponse.json({ ok: true });
      res.cookies?.delete?.("modul_session");
      return res;
    }

    return NextResponse.json({ ok: false, error: "Geçersiz auth işlemi." }, { status: 400 });
  } catch (err) {
    if (err instanceof TenantSecurityError) {
      return NextResponse.json({ ok: false, code: err.code, error: err.message }, { status: err.httpStatus });
    }
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Kimlik doğrulama hatası." },
      { status: 500 }
    );
  }
}
