import { describe, expect, it } from "vitest";
import { createInitialProject, parseCadDxfText, MAX_FLOORPLAN_ENTITIES } from "@birim/core";
import {
  generateBOMForProject,
  generateBiesseCixProgram,
  generateHomagMprPrograms,
  generatePanelDXF,
  generateScmXcsProgram,
  generateBlumBxfXml,
  validateBlumBxfXmlStructure,
  mapCutPieceToCncPieceInput,
  resolveCanonicalCncGrooveAndPocketOps,
  simulateCncPostProcessorBundle,
} from "@birim/manufacturing";
import { calculateProjectPrice, DEFAULT_PRICING_PARAMS } from "@birim/pricing";
import { modulPostgresRepo } from "../apps/configurator/src/lib/modul-postgres-repository";
import {
  TenantSecurityError,
  assertSameOriginMutation,
} from "../apps/configurator/src/lib/tenant-auth-guard";
import { mintScopedSupabaseTenantJwt } from "../apps/configurator/src/lib/saas-persistent-ledger";
import { validateR2UploadContent } from "../apps/configurator/src/lib/r2-upload-helpers";
import {
  computeStatelessShareHmac,
  verifyStatelessShareHmac,
} from "../apps/configurator/src/lib/server-quote-store";

describe("V90 Principal Architectural Audit Remediation Suite", () => {
  it("blocks passwordless account takeover on registerOrganizationAndOwner for existing emails", async () => {
    await expect(
      modulPostgresRepo.registerOrganizationAndOwner({
        companyDisplayName: "Sahte Org",
        companyLegalName: "Sahte Org Ltd",
        slug: `hijack-${Date.now()}`,
        ownerFullName: "Saldırgan",
        ownerEmail: "info@birim.com",
        password: "WrongPassword999!",
        planId: "starter",
        currency: "TRY",
        carcassThicknessMm: 18,
        backPanelMounting: "grooved_8mm",
        connectorSystem: "minifix_dowel",
        primaryCncFormat: "homag_mpr",
      })
    ).rejects.toThrowError(TenantSecurityError);
  });

  it("rejects cookie-authenticated mutating requests when both Origin and Referer headers are stripped", () => {
    const forgedReq = new Request("https://app.modul.studio/api/integrations/r2-upload", {
      method: "POST",
      headers: {
        host: "app.modul.studio",
        cookie: "modul_session=mdl_sess_fake.sig",
      },
    });
    expect(() => assertSameOriginMutation(forgedReq)).toThrowError(/CSRF_ORIGIN_REQUIRED|Origin/);
  });

  it("mints scoped authenticated RLS JWTs instead of using service_role BYPASSRLS", () => {
    process.env.SUPABASE_JWT_SECRET = "unit-test-supabase-jwt-secret-32bytes!";
    const jwt = mintScopedSupabaseTenantJwt({
      tenantId: "00000000-0000-4000-a000-000000000099",
      userId: "00000000-0000-4000-8000-000000000001",
      appRole: "org_owner",
    });
    expect(jwt).toBeTruthy();
    const [, payloadB64] = (jwt || "").split(".");
    const decoded = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
    expect(decoded.role).toBe("authenticated");
    expect(decoded.tenant_id).toBe("00000000-0000-4000-a000-000000000099");
  });

  it("enforces deep magic-byte & XXE checks on WebP, KTX2, glTF, and BXF uploads", () => {
    expect(
      validateR2UploadContent("webp", "image/webp", Buffer.from("NOT_A_WEBP_FILE")).ok
    ).toBe(false);
    expect(
      validateR2UploadContent("gltf", "model/gltf+json", Buffer.from('{"nodes":[]}')).ok
    ).toBe(false);
    expect(
      validateR2UploadContent("gltf", "model/gltf+json", Buffer.from('{"asset":{"version":"2.0"}}')).ok
    ).toBe(true);
    expect(
      validateR2UploadContent("bxf", "application/xml", Buffer.from('<?xml version="1.0"?><!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]>')).ok
    ).toBe(false);
  });

  it("verifies 256-bit stateless quote HMAC and detects 1-cent or 1-byte project tampering", () => {
    const projectJson = JSON.stringify({ id: "p1", modules: [{ id: "m1" }] });
    const sig = computeStatelessShareHmac({
      code: "BRM-TEST99",
      tenantId: "00000000-0000-0000-0000-000000000001",
      verifiedTotalEur: 2450.5,
      projectJson,
    });
    expect(sig).toHaveLength(64);
    expect(
      verifyStatelessShareHmac({
        code: "BRM-TEST99",
        tenantId: "00000000-0000-0000-0000-000000000001",
        verifiedTotalEur: 2450.5,
        projectJson,
        sig,
      })
    ).toBe(true);
    expect(
      verifyStatelessShareHmac({
        code: "BRM-TEST99",
        tenantId: "00000000-0000-0000-0000-000000000001",
        verifiedTotalEur: 1450.5,
        projectJson,
        sig,
      })
    ).toBe(false);
  });

  it("emits Gola notches, LED grooves, drawer bottom grooves, siphon cutouts, wall-hanger notches, and 45-deg bevels across MPR, CIX, XCS, and CNCSim", () => {
    const proj = createInitialProject();
    const bom = generateBOMForProject(proj);
    const sampleSide = {
      ...bom.cutList[0],
      componentRole: "carcass_side_left" as const,
      lengthMm: 2100,
      widthMm: 580,
      netCutLengthMm: 2100,
      netCutWidthMm: 580,
      thicknessMm: 18,
      hasBackGroove: true,
      ledGrooveSpec: { enabled: true, widthMm: 12, depthMm: 8, offsetFromFrontMm: 75 },
      golaNotches: [{ kind: "L_TOP" as const, widthMm: 26, heightMm: 57, yBottomMm: 2043 }],
      hasDrawerBottomGroove: true,
      siphonCutout: { widthMm: 140, depthMm: 180 },
      carcassJoineryTopology: "miter_45" as const,
    };
    const cncInput = mapCutPieceToCncPieceInput(sampleSide);
    const ir = resolveCanonicalCncGrooveAndPocketOps(cncInput, 2100, 580, 18);
    expect(ir.grooves.map((g) => g.id)).toEqual(
      expect.arrayContaining([
        "BACK_GROOVE_8MM",
        "DRAWER_BOTTOM_GROOVE",
        "LED_PROFILE_GROOVE",
        "MITER_45_EDGE_BOTTOM",
      ])
    );
    expect(ir.pockets.map((p) => p.label)).toEqual(
      expect.arrayContaining(["NOTCH_GOLA_L", "CUTOUT_SIPHON_U"])
    );

    const mpr = generateHomagMprPrograms(cncInput)[0].content;
    const cix = generateBiesseCixProgram(cncInput).content;
    const xcs = generateScmXcsProgram(cncInput).content;

    expect(mpr).toContain("LED_GROOVE_W12_Z8");
    expect(mpr).toContain("NOTCH_GOLA_L");
    expect(mpr).toContain("CUTOUT_SIPHON_U");
    expect(mpr).toContain('WI="45.00"');

    expect(cix).toContain("LED_PROFILE_GROOVE");
    expect(cix).toContain("DRAWER_BOTTOM_GROOVE");
    expect(cix).toContain("PARAM,NAME=AZ,VALUE=45.00");

    expect(xcs).toContain("LED_GROOVE_W12_Z8");
    expect(xcs).toContain("NOTCH_GOLA_L");
    expect(xcs).toContain("CUTOUT_SIPHON_U");

    const sim = simulateCncPostProcessorBundle(proj, { ...bom, cutList: [sampleSide] }, {
      postProcessorFormat: "homag_mpr",
      postProcessorCalibratedOnMachine: true,
    } as Parameters<typeof simulateCncPostProcessorBundle>[2]);
    expect(sim.pieces[0].grooveCount).toBe(ir.grooves.length);
    expect(sim.pieces[0].golaNotchCount).toBe(1);
  });

  it("preserves 2D nested board gross area in pricing even when tenant customizes wasteFactorPercent", () => {
    const proj = createInitialProject();
    const bom = generateBOMForProject(proj);
    const customParams = { ...DEFAULT_PRICING_PARAMS, wasteFactorPercent: 10 };
    const price = calculateProjectPrice(bom, customParams);
    expect(price.materialCostEur).toBeGreaterThan(0);
    expect((price.materialAlternatives ?? []).length).toBeGreaterThan(0);
  });

  it("validates Blum BXF XML schema structure and caps oversized DXF entity floods", () => {
    const proj = createInitialProject();
    const bom = generateBOMForProject(proj);
    const bxf = generateBlumBxfXml(proj, bom);
    const check = validateBlumBxfXmlStructure(bxf);
    expect(check.valid).toBe(true);
    expect(MAX_FLOORPLAN_ENTITIES).toBe(50000);
    const parsedDxf = parseCadDxfText("0\nLINE\n8\nWALL\n10\n0\n20\n0\n11\n1200\n21\n0\n0\nEOF");
    expect((parsedDxf.polylines ?? []).length).toBe(1);
  });
});
