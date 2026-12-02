import { NextRequest, NextResponse } from "next/server";
import { getTenantProfileByIdOrSlug, normalizeAllowedEmbedOrigins } from "@birim/core";

// Pure Edge-Runtime synchronous SHA-256 & HMAC-SHA256 (zero node:crypto dependency, 100% sync for middleware & Vitest)
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

function sha256Bytes(msg: Uint8Array): Uint8Array {
  const bitLen = msg.length * 8;
  const padLen = (((msg.length + 9 + 63) >> 6) << 6);
  const buf = new Uint8Array(padLen);
  buf.set(msg);
  buf[msg.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(padLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Uint32Array(64);

  for (let offset = 0; offset < padLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  [h0, h1, h2, h3, h4, h5, h6, h7].forEach((val, idx) => outView.setUint32(idx * 4, val, false));
  return out;
}

function hmacSha256Base64Url(secretStr: string, messageStr: string): string {
  const enc = new TextEncoder();
  let keyBytes: Uint8Array = enc.encode(secretStr);
  if (keyBytes.length > 64) {
    keyBytes = sha256Bytes(keyBytes);
  }
  const blockKey = new Uint8Array(64);
  blockKey.set(keyBytes);
  const oKeyPad = new Uint8Array(64);
  const iKeyPad = new Uint8Array(64);
  for (let i = 0; i < 64; i++) {
    oKeyPad[i] = blockKey[i] ^ 0x5c;
    iKeyPad[i] = blockKey[i] ^ 0x36;
  }
  const msgBytes = enc.encode(messageStr);
  const inner = new Uint8Array(64 + msgBytes.length);
  inner.set(iKeyPad);
  inner.set(msgBytes, 64);
  const innerHash = sha256Bytes(inner);
  const outer = new Uint8Array(64 + 32);
  outer.set(oKeyPad);
  outer.set(innerHash, 64);
  const digest = sha256Bytes(outer);
  let binary = "";
  for (let i = 0; i < digest.length; i++) binary += String.fromCharCode(digest[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function verifyEdgeSessionToken(rawToken: string | null | undefined): {
  tenantId: string;
  tenantSlug: string;
  role: string;
  exp: number;
} | null {
  if (!rawToken || !rawToken.startsWith("mdl_sess_")) return null;
  const secret =
    process.env.MODUL_SAAS_SESSION_SECRET ||
    process.env.BIRIM_SESSION_HMAC_SECRET ||
    process.env.BIRIM_QUOTE_SIGNING_SECRET ||
    (process.env.NODE_ENV === "production" ? "" : "modul-saas-dev-session-hmac-secret-v1");
  if (!secret) return null;
  const body = rawToken.slice("mdl_sess_".length);
  const dotIdx = body.indexOf(".");
  if (dotIdx <= 0) return null;
  const payloadB64 = body.slice(0, dotIdx);
  const providedSig = body.slice(dotIdx + 1);
  const expectedSig = hmacSha256Base64Url(secret, payloadB64);
  if (providedSig.length !== expectedSig.length) return null;
  let diff = 0;
  for (let i = 0; i < providedSig.length; i++) {
    diff |= providedSig.charCodeAt(i) ^ expectedSig.charCodeAt(i);
  }
  if (diff !== 0) return null;
  try {
    const padded = payloadB64.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((payloadB64.length + 3) % 4);
    const jsonStr = new TextDecoder().decode(
      Uint8Array.from(atob(padded), (ch) => ch.charCodeAt(0))
    );
    const claims = JSON.parse(jsonStr) as {
      tenantId?: string;
      tenantSlug?: string;
      role?: string;
      exp?: number;
    };
    const nowSec = Math.floor(Date.now() / 1000);
    if (!claims.tenantId || typeof claims.exp !== "number" || claims.exp < nowSec) return null;
    return {
      tenantId: claims.tenantId,
      tenantSlug: String(claims.tenantSlug || ""),
      role: String(claims.role || "readonly_viewer"),
      exp: claims.exp,
    };
  } catch {
    return null;
  }
}

export function middleware(req: NextRequest) {
  const pathname = req.nextUrl.pathname;
  const hostHeader = (req.headers.get("host") || "").split(":")[0].trim().toLowerCase();
  const explicitSlug = req.nextUrl.searchParams.get("tenant");
  const isEmbedRoute = pathname.startsWith("/embed/");
  const embedPathSlug = isEmbedRoute
    ? pathname.split("/")[2]?.trim().toLowerCase()
    : null;

  let resolvedSlug = "birim";
  if (embedPathSlug) {
    resolvedSlug = getTenantProfileByIdOrSlug(embedPathSlug).slug;
  } else if (explicitSlug) {
    resolvedSlug = getTenantProfileByIdOrSlug(explicitSlug).slug;
  } else if (hostHeader && hostHeader !== "localhost" && hostHeader !== "127.0.0.1") {
    const byDomain = getTenantProfileByIdOrSlug(hostHeader);
    if (byDomain.brand.customDomain.toLowerCase() === hostHeader) {
      resolvedSlug = byDomain.slug;
    } else if (hostHeader.endsWith(".modul.app") || hostHeader.endsWith(".modul.studio")) {
      const sub = hostHeader.split(".")[0];
      if (sub && sub !== "app" && sub !== "www") {
        resolvedSlug = getTenantProfileByIdOrSlug(sub).slug;
      }
    }
  }

  // Edge Route Auth & RBAC Guard for /platform-admin and /[orgSlug]/admin
  const isPlatformAdminPage = pathname === "/platform-admin" || pathname.startsWith("/platform-admin/");
  const orgAdminMatch = !isPlatformAdminPage ? pathname.match(/^\/([^/]+)\/admin(?:\/|$)/) : null;
  if (isPlatformAdminPage || orgAdminMatch) {
    const cookieToken =
      req.cookies?.get?.("modul_session")?.value ||
      req.headers.get("x-modul-session-token") ||
      null;
    const requireStrictAuth =
      (process.env.NODE_ENV === "production" && process.env.MODUL_UNSAFE_ALLOW_UNAUTH_PROD !== "true") ||
      process.env.MODUL_SAAS_REQUIRE_AUTH === "true";

    if (cookieToken || requireStrictAuth) {
      const claims = verifyEdgeSessionToken(cookieToken);
      if (!claims) {
        const loginUrl = req.nextUrl.clone();
        loginUrl.pathname = "/login";
        loginUrl.searchParams.set("next", pathname);
        return NextResponse.redirect(loginUrl, 307);
      }
      if (isPlatformAdminPage && claims.role !== "platform_admin") {
        return NextResponse.json(
          { ok: false, code: "PLATFORM_SUPERADMIN_REQUIRED", error: "Bu yönetim ekranı yalnızca Platform SuperAdmin yetkisine açıktır." },
          { status: 403 }
        );
      }
      if (orgAdminMatch) {
        const targetOrgSlug = orgAdminMatch[1].toLowerCase();
        const allowedRoles = new Set(["platform_admin", "org_owner", "org_admin", "dealer_admin"]);
        const slugMatches =
          claims.role === "platform_admin" ||
          claims.tenantSlug.toLowerCase() === targetOrgSlug ||
          getTenantProfileByIdOrSlug(claims.tenantId).slug.toLowerCase() === targetOrgSlug;
        if (!allowedRoles.has(claims.role) || !slugMatches) {
          return NextResponse.json(
            { ok: false, code: "TENANT_ADMIN_FORBIDDEN", error: "Bu organizasyon yönetim paneline erişim yetkiniz bulunmuyor." },
            { status: 403 }
          );
        }
      }
    }
  }

  const requestHeaders = new Headers(req.headers);
  // Always overwrite incoming header so external clients cannot spoof resolved tenant slug
  requestHeaders.set("x-modul-resolved-tenant-slug", resolvedSlug);

  const res = NextResponse.next({
    request: { headers: requestHeaders },
  });
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

  if (!isEmbedRoute) {
    res.headers.set("X-Frame-Options", "SAMEORIGIN");
    res.headers.set(
      "Content-Security-Policy",
      [
        "default-src 'self' data: blob: https:",
        process.env.NODE_ENV === "production" ? "script-src 'self' 'unsafe-inline'" : "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' data: https://fonts.gstatic.com",
        "img-src 'self' data: blob: https:",
        process.env.NODE_ENV === "production"
          ? "connect-src 'self' blob: data: https: wss:"
          : "connect-src 'self' blob: data: https: ws: wss:",
        "worker-src 'self' blob:",
        "frame-ancestors 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "form-action 'self'",
      ].join("; ")
    );
  } else {
    const tenantProfile = getTenantProfileByIdOrSlug(resolvedSlug);
    const envOrigins = (process.env.MODUL_EMBED_ALLOWED_ORIGINS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const allowedEmbedOrigins = normalizeAllowedEmbedOrigins([
      ...(tenantProfile.allowedEmbedOrigins || []),
      ...envOrigins,
    ]);
    if (allowedEmbedOrigins.length > 0) {
      res.headers.set(
        "Content-Security-Policy",
        `frame-ancestors 'self' ${allowedEmbedOrigins.join(" ")}; base-uri 'self'; object-src 'none'`
      );
    } else {
      res.headers.set("X-Frame-Options", "SAMEORIGIN");
      res.headers.set(
        "Content-Security-Policy",
        "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'"
      );
    }
  }

  if (process.env.NODE_ENV === "production") {
    res.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  const isImmutableAsset =
    pathname.startsWith("/draco/") || pathname.startsWith("/models/scene-objects/thumbs/");
  const isModelAsset = pathname.startsWith("/models/") && !isImmutableAsset;
  const isStaticAsset =
    isImmutableAsset ||
    isModelAsset ||
    pathname.startsWith("/sdk/") ||
    /\.(?:png|jpg|jpeg|webp|svg|ico|glb|wasm|js|css|woff2?)$/i.test(pathname);

  if (isImmutableAsset) {
    res.headers.set("Cache-Control", "public, max-age=31536000, immutable");
  } else if (isModelAsset) {
    res.headers.set("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800");
  } else if (!isStaticAsset) {
    res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.headers.set("Pragma", "no-cache");
    res.headers.set("Expires", "0");
  }
  res.headers.set("X-Modul-Tenant-Slug", resolvedSlug);
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
