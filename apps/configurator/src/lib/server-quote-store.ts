import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import type { VerifiedQuoteRecord } from "./quote-codec";
import { queryRowsFromSaasPostgrest, syncRowToSaasPostgrest } from "./saas-persistent-ledger";

const MEMORY_QUOTES = new Map<string, VerifiedQuoteRecord>();

function getStoreFilePath(): string {
  const customDir = process.env.BIRIM_QUOTES_DATA_DIR || process.env.MODUL_SAAS_DATA_DIR || os.tmpdir();
  return path.join(customDir, ".birim-quotes-store.json");
}

function getSigningSecret(): string {
  const configured = process.env.BIRIM_QUOTE_SIGNING_SECRET;
  if (!configured && process.env.NODE_ENV === "production") {
    throw new Error("SERVER_SECRET_MISSING: BIRIM_QUOTE_SIGNING_SECRET üretim ortamında zorunludur.");
  }
  return configured || "birim-dev-hmac-secret-change-in-production-v46";
}

function loadDiskQuotesOnce(): void {
  if (MEMORY_QUOTES.size > 0) return;
  try {
    const file = getStoreFilePath();
    if (!fs.existsSync(file)) return;
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as VerifiedQuoteRecord[];
    if (Array.isArray(parsed)) {
      for (const rec of parsed) {
        if (rec && typeof rec.code === "string") {
          MEMORY_QUOTES.set(rec.code.toUpperCase(), rec);
        }
      }
    }
  } catch {
    // Non-fatal in read-only serverless containers; MEMORY_QUOTES remains active
  }
}

let quoteFlushTimer: ReturnType<typeof setTimeout> | null = null;

function persistDiskQuotes(): void {
  if (quoteFlushTimer) return;
  quoteFlushTimer = setTimeout(() => {
    quoteFlushTimer = null;
    void (async () => {
      try {
        const file = getStoreFilePath();
        await fs.promises.mkdir(path.dirname(file), { recursive: true });
        const tmpFile = `${file}.${process.pid}.${Date.now()}.tmp`;
        const list = Array.from(MEMORY_QUOTES.values()).slice(-500);
        await fs.promises.writeFile(tmpFile, JSON.stringify(list, null, 2), "utf8");
        await fs.promises.rename(tmpFile, file);
      } catch {
        // Ignore EROFS in read-only edge/serverless deployments
      }
    })();
  }, 50);
  if (typeof (quoteFlushTimer as { unref?: () => void }).unref === "function") {
    (quoteFlushTimer as { unref: () => void }).unref();
  }
}

export function generateShortQuoteCode(prefix = "BRM"): string {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = crypto.randomBytes(10);
  let token = "";
  for (let i = 0; i < 10; i++) {
    token += alphabet[bytes[i] % alphabet.length];
  }
  const cleanPrefix = (prefix || "BRM").replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 6) || "BRM";
  return `${cleanPrefix}-${token}`;
}

export function computeQuoteHmac(payload: Omit<VerifiedQuoteRecord, "hmacSignature">): string {
  const canonical = [
    payload.tenantId || "00000000-0000-0000-0000-000000000001",
    payload.code,
    payload.projectId,
    payload.version,
    payload.createdAt,
    payload.expiresAt,
    payload.discountPercent.toFixed(2),
    payload.serverVerifiedSubtotalEur.toFixed(2),
    payload.serverVerifiedTotalWithVatEur.toFixed(2),
    payload.serverVerifiedDiscountedTotalEur.toFixed(2),
    payload.cutPiecesCount,
  ].join("|");
  return crypto.createHmac("sha256", getSigningSecret()).update(canonical, "utf8").digest("hex");
}

export function verifyQuoteHmac(record: VerifiedQuoteRecord): boolean {
  const { hmacSignature, ...rest } = record;
  const expected = computeQuoteHmac(rest);
  try {
    return crypto.timingSafeEqual(
      Buffer.from(hmacSignature, "hex"),
      Buffer.from(expected, "hex")
    );
  } catch {
    return false;
  }
}

export function saveVerifiedQuote(
  unsignedRecord: Omit<VerifiedQuoteRecord, "hmacSignature">
): VerifiedQuoteRecord {
  loadDiskQuotesOnce();
  const hmacSignature = computeQuoteHmac(unsignedRecord);
  const signed: VerifiedQuoteRecord = {
    ...unsignedRecord,
    hmacSignature,
  };
  MEMORY_QUOTES.set(signed.code.toUpperCase(), signed);
  persistDiskQuotes();
  void syncRowToSaasPostgrest("modul_verified_quotes", signed.tenantId || "00000000-0000-0000-0000-000000000001", {
    code: signed.code.toUpperCase(),
    tenant_id: signed.tenantId || "00000000-0000-0000-0000-000000000001",
    project_id: signed.projectId,
    hmac_signature: signed.hmacSignature,
    expires_at: signed.expiresAt,
    record_payload: signed,
  });
  return signed;
}

export function getVerifiedQuoteByCode(code: string): VerifiedQuoteRecord | null {
  loadDiskQuotesOnce();
  const rec = MEMORY_QUOTES.get(String(code || "").trim().toUpperCase());
  if (!rec) return null;
  if (!verifyQuoteHmac(rec)) return null;
  return rec;
}

export async function getVerifiedQuoteByCodeAsync(code: string): Promise<VerifiedQuoteRecord | null> {
  const local = getVerifiedQuoteByCode(code);
  if (local) return local;
  const normalizedCode = String(code || "").trim().toUpperCase();
  if (!normalizedCode) return null;
  const rows = await queryRowsFromSaasPostgrest<{ record_payload?: VerifiedQuoteRecord }>(
    "modul_verified_quotes",
    `code=eq.${encodeURIComponent(normalizedCode)}&select=record_payload&limit=1`
  );
  const rec = rows?.[0]?.record_payload;
  if (!rec || !verifyQuoteHmac(rec)) return null;
  MEMORY_QUOTES.set(normalizedCode, rec);
  return rec;
}

export function getVerifiedQuoteByCodeForTenant(
  code: string,
  tenantId: string
): VerifiedQuoteRecord | null {
  const rec = getVerifiedQuoteByCode(code);
  if (!rec) return null;
  const recTenant = rec.tenantId || "00000000-0000-0000-0000-000000000001";
  if (recTenant !== tenantId) return null;
  return rec;
}

export function computeStatelessShareHmac(params: {
  code: string;
  tenantId: string;
  verifiedTotalEur: number;
  projectJson: string;
}): string {
  const projDigest = crypto.createHash("sha256").update(params.projectJson, "utf8").digest("hex");
  const canonical = `${params.code.toUpperCase()}|${params.tenantId}|${Number(params.verifiedTotalEur).toFixed(2)}|${projDigest}`;
  return crypto.createHmac("sha256", getSigningSecret()).update(canonical, "utf8").digest("hex");
}

export function verifyStatelessShareHmac(params: {
  code: string;
  tenantId: string;
  verifiedTotalEur: number;
  projectJson: string;
  sig: string;
}): boolean {
  if (!params.sig || params.sig.length !== 64) return false;
  const expected = computeStatelessShareHmac(params);
  try {
    return crypto.timingSafeEqual(Buffer.from(params.sig, "hex"), Buffer.from(expected, "hex"));
  } catch {
    return false;
  }
}

export async function getVerifiedQuoteByCodeForTenantAsync(
  code: string,
  tenantId: string
): Promise<VerifiedQuoteRecord | null> {
  const local = getVerifiedQuoteByCodeForTenant(code, tenantId);
  if (local) return local;
  const normalizedCode = String(code || "").trim().toUpperCase();
  if (!normalizedCode) return null;
  const rows = await queryRowsFromSaasPostgrest<{ record_payload?: VerifiedQuoteRecord }>(
    "modul_verified_quotes",
    `code=eq.${encodeURIComponent(normalizedCode)}&select=record_payload&limit=1`,
    tenantId
  );
  const scopedFromDb = rows?.[0]?.record_payload;
  if (scopedFromDb && verifyQuoteHmac(scopedFromDb) && scopedFromDb.tenantId === tenantId) {
    MEMORY_QUOTES.set(normalizedCode, scopedFromDb);
    return scopedFromDb;
  }
  const rec = await getVerifiedQuoteByCodeAsync(code);
  if (!rec) return null;
  const recTenant = rec.tenantId || "00000000-0000-0000-0000-000000000001";
  if (recTenant !== tenantId) return null;
  return rec;
}
