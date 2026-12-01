import fs from "fs";
import os from "os";
import path from "path";

export interface PersistentSaasLedgerState {
  auditLogsByTenant: Record<string, unknown[]>;
  subscriptionsByTenant: Record<string, unknown>;
  usageCounters: Record<string, number>;
  usageIdempotencyKeys: string[];
  outboxByTenant: Record<string, unknown[]>;
  usersByEmail?: Record<string, unknown>;
  membershipsByTenant?: Record<string, unknown[]>;
  invitesByToken?: Record<string, unknown>;
  tenantMaterialsByTenant?: Record<string, unknown[]>;
  tenantTemplatesByTenant?: Record<string, unknown[]>;
  rateLimitBuckets?: Record<string, { count: number; resetAtMs: number }>;
}

const DEFAULT_LEDGER: PersistentSaasLedgerState = {
  auditLogsByTenant: {},
  subscriptionsByTenant: {},
  usageCounters: {},
  usageIdempotencyKeys: [],
  outboxByTenant: {},
  usersByEmail: {},
  membershipsByTenant: {},
  invitesByToken: {},
  tenantMaterialsByTenant: {},
  tenantTemplatesByTenant: {},
  rateLimitBuckets: {},
};

let cachedLedger: PersistentSaasLedgerState | null = null;
let pendingFlushTimer: ReturnType<typeof setTimeout> | null = null;
let flushInFlight = false;
let flushRequestedWhileBusy = false;

export function getSaasLedgerFilePath(): string {
  const dir = process.env.MODUL_SAAS_DATA_DIR || os.tmpdir();
  return path.join(dir, ".modul-saas-persistent-ledger.json");
}

export function readSaasPersistentLedger(): PersistentSaasLedgerState {
  if (cachedLedger) return cachedLedger;
  try {
    const file = getSaasLedgerFilePath();
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<PersistentSaasLedgerState>;
      cachedLedger = {
        auditLogsByTenant: parsed.auditLogsByTenant || {},
        subscriptionsByTenant: parsed.subscriptionsByTenant || {},
        usageCounters: parsed.usageCounters || {},
        usageIdempotencyKeys: Array.isArray(parsed.usageIdempotencyKeys)
          ? parsed.usageIdempotencyKeys
          : [],
        outboxByTenant: parsed.outboxByTenant || {},
        usersByEmail: parsed.usersByEmail || {},
        membershipsByTenant: parsed.membershipsByTenant || {},
        invitesByToken: parsed.invitesByToken || {},
        tenantMaterialsByTenant: parsed.tenantMaterialsByTenant || {},
        tenantTemplatesByTenant: parsed.tenantTemplatesByTenant || {},
        rateLimitBuckets: parsed.rateLimitBuckets || {},
      };
      return cachedLedger;
    }
  } catch {
    // Non-fatal on read-only serverless container
  }
  cachedLedger = structuredClone(DEFAULT_LEDGER);
  return cachedLedger;
}

async function runAtomicAsyncLedgerWrite(): Promise<void> {
  if (!cachedLedger) return;
  if (flushInFlight) {
    flushRequestedWhileBusy = true;
    return;
  }
  flushInFlight = true;
  try {
    const file = getSaasLedgerFilePath();
    const dir = path.dirname(file);
    await fs.promises.mkdir(dir, { recursive: true });
    const tmpFile = `${file}.${process.pid}.${Date.now()}.tmp`;
    const serialized = JSON.stringify(cachedLedger, null, 2);
    await fs.promises.writeFile(tmpFile, serialized, "utf8");
    await fs.promises.rename(tmpFile, file);
  } catch {
    // Non-fatal on read-only serverless container
  } finally {
    flushInFlight = false;
    if (flushRequestedWhileBusy) {
      flushRequestedWhileBusy = false;
      void runAtomicAsyncLedgerWrite();
    }
  }
}

export function flushSaasPersistentLedger(): void {
  if (!cachedLedger) return;
  if (pendingFlushTimer) return;
  pendingFlushTimer = setTimeout(() => {
    pendingFlushTimer = null;
    void runAtomicAsyncLedgerWrite();
  }, 60);
  if (typeof (pendingFlushTimer as { unref?: () => void }).unref === "function") {
    (pendingFlushTimer as { unref: () => void }).unref();
  }
}

export function isLiveSaasPostgrestEnabled(): boolean {
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const key = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !key) return false;
  if (url.includes("qchmdyiakmrfyvphbbok") && process.env.MODUL_ALLOW_LIVE_SAAS_POSTGREST !== "true") {
    return false;
  }
  return true;
}

export async function syncRowToSaasPostgrest(
  tableName:
    | "modul_audit_logs"
    | "modul_usage_events"
    | "modul_subscriptions"
    | "modul_integration_events"
    | "modul_verified_quotes"
    | "modul_billing_webhook_events"
    | "modul_organization_members"
    | "modul_member_invitations",
  tenantId: string,
  rowPayload: Record<string, unknown>
): Promise<boolean> {
  if (!isLiveSaasPostgrestEnabled()) return false;
  const baseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
  const key = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  try {
    const res = await fetch(`${baseUrl}/rest/v1/${tableName}`, {
      method: "POST",
      headers: {
        apikey: key,
        ...(key.startsWith("sb_") ? {} : { Authorization: `Bearer ${key}` }),
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
        "x-modul-tenant-id": tenantId,
      },
      body: JSON.stringify(rowPayload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function queryRowsFromSaasPostgrest<T>(
  tableName: "modul_verified_quotes" | "modul_billing_webhook_events",
  queryString: string
): Promise<T[] | null> {
  if (!isLiveSaasPostgrestEnabled()) return null;
  const baseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
  const key = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  try {
    const res = await fetch(`${baseUrl}/rest/v1/${tableName}?${queryString}`, {
      method: "GET",
      headers: {
        apikey: key,
        ...(key.startsWith("sb_") ? {} : { Authorization: `Bearer ${key}` }),
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as T[];
    return Array.isArray(rows) ? rows : null;
  } catch {
    return null;
  }
}
