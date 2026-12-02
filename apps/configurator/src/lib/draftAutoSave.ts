import {
  buildTenantScopedStorageKey,
  parseAndMigrateProject,
  type DesignProject,
} from "@birim/core";
import {
  safeLocalStorageGet,
  safeLocalStorageRemove,
  safeLocalStorageSet,
} from "./safeStorage";

export type AutoSaveStatus = "saved" | "saving" | "unsaved";

export const AUTOSAVE_STORAGE_SUFFIX = "autosave_draft_v4";
export const MAX_UNDERLAY_DATA_URL_BYTES = 150 * 1024;

interface StoredAutoSaveEnvelope {
  savedAt: string;
  project: DesignProject;
}

/**
 * Strips oversized base64 underlay payloads (>150 KB) before writing to localStorage
 * so browser storage quotas (~5 MB) never silently break auto-save for large floor plans.
 */
export function sanitizeProjectForAutoSave(project: DesignProject): DesignProject {
  const underlay = project.space?.floorPlanUnderlay;
  if (!underlay) return project;

  const dataUrlOversized =
    typeof underlay.dataUrl === "string" && underlay.dataUrl.length > MAX_UNDERLAY_DATA_URL_BYTES;

  if (!dataUrlOversized) return project;

  return {
    ...project,
    space: {
      ...project.space,
      floorPlanUnderlay: {
        ...underlay,
        dataUrl: "",
      },
    },
  };
}

export function getAutoSaveStorageKey(tenantId: string): string {
  return buildTenantScopedStorageKey(tenantId, AUTOSAVE_STORAGE_SUFFIX);
}

const IDB_DRAFT_DB_NAME = "birim_configurator_drafts_v1";
const IDB_DRAFT_STORE_NAME = "tenant_project_drafts";

function openDraftIndexedDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_DRAFT_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_DRAFT_STORE_NAME)) {
          db.createObjectStore(IDB_DRAFT_STORE_NAME, { keyPath: "key" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveAutoSaveDraftIndexedDbAsync(
  tenantId: string,
  project: DesignProject
): Promise<boolean> {
  const db = await openDraftIndexedDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_DRAFT_STORE_NAME, "readwrite");
      tx.objectStore(IDB_DRAFT_STORE_NAME).put({
        key: getAutoSaveStorageKey(tenantId),
        savedAt: new Date().toISOString(),
        project,
      });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function loadAutoSavedDraftAsync(
  tenantId: string
): Promise<{ project: DesignProject; savedAt: string } | null> {
  const db = await openDraftIndexedDb();
  if (db) {
    const fromIdb = await new Promise<{ project: DesignProject; savedAt: string } | null>((resolve) => {
      try {
        const tx = db.transaction(IDB_DRAFT_STORE_NAME, "readonly");
        const req = tx.objectStore(IDB_DRAFT_STORE_NAME).get(getAutoSaveStorageKey(tenantId));
        req.onsuccess = () => {
          const res = req.result as { project?: unknown; savedAt?: string } | undefined;
          if (!res?.project) {
            resolve(null);
            return;
          }
          const migrated = parseAndMigrateProject(res.project);
          if (!migrated.success || !migrated.data) {
            resolve(null);
            return;
          }
          resolve({
            project: migrated.data,
            savedAt: typeof res.savedAt === "string" ? res.savedAt : new Date().toISOString(),
          });
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    if (fromIdb) return fromIdb;
  }
  return loadAutoSavedDraft(tenantId);
}

export function saveAutoSaveDraftNow(
  tenantId: string,
  project: DesignProject,
  onUnderlayStripped?: () => void
): boolean {
  const hasIdbSupport = typeof indexedDB !== "undefined";
  if (hasIdbSupport) {
    // Store full unstripped project (including >150KB floor-plan underlays) asynchronously in IndexedDB!
    void saveAutoSaveDraftIndexedDbAsync(tenantId, project);
  }
  const hadOversizedUnderlay =
    typeof project.space?.floorPlanUnderlay?.dataUrl === "string" &&
    project.space.floorPlanUnderlay.dataUrl.length > MAX_UNDERLAY_DATA_URL_BYTES;
  const sanitized = sanitizeProjectForAutoSave(project);
  const envelope: StoredAutoSaveEnvelope = {
    savedAt: new Date().toISOString(),
    project: sanitized,
  };
  try {
    const serialized = JSON.stringify(envelope);
    const saved = safeLocalStorageSet(getAutoSaveStorageKey(tenantId), serialized);
    if (saved && hadOversizedUnderlay && !hasIdbSupport) {
      onUnderlayStripped?.();
    }
    return saved || hasIdbSupport;
  } catch {
    return hasIdbSupport;
  }
}

export function loadAutoSavedDraft(
  tenantId: string
): { project: DesignProject; savedAt: string } | null {
  const raw = safeLocalStorageGet(getAutoSaveStorageKey(tenantId));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredAutoSaveEnvelope>;
    if (!parsed || typeof parsed !== "object" || !parsed.project) return null;
    const migrated = parseAndMigrateProject(parsed.project);
    if (!migrated.success || !migrated.data) return null;
    return {
      project: migrated.data,
      savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function clearAutoSavedDraft(tenantId: string): void {
  safeLocalStorageRemove(getAutoSaveStorageKey(tenantId));
  void openDraftIndexedDb().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(IDB_DRAFT_STORE_NAME, "readwrite");
      tx.objectStore(IDB_DRAFT_STORE_NAME).delete(getAutoSaveStorageKey(tenantId));
    } catch {
      // ignore
    }
  });
}

export interface DebouncedDraftAutoSaver {
  schedule: (
    tenantId: string,
    project: DesignProject,
    onStatusChange?: (status: AutoSaveStatus) => void,
    onUnderlayStripped?: () => void
  ) => void;
  flush: () => boolean;
  cancel: () => void;
  hasPending: () => boolean;
}

export function createDebouncedDraftAutoSaver(delayMs = 1500): DebouncedDraftAutoSaver {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: {
    tenantId: string;
    project: DesignProject;
    onStatusChange?: (status: AutoSaveStatus) => void;
    onUnderlayStripped?: () => void;
  } | null = null;

  const flush = (): boolean => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (!pending) return false;
    const current = pending;
    pending = null;
    const ok = saveAutoSaveDraftNow(current.tenantId, current.project, current.onUnderlayStripped);
    current.onStatusChange?.(ok ? "saved" : "unsaved");
    return ok;
  };

  const cancel = (): void => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    pending = null;
  };

  const schedule = (
    tenantId: string,
    project: DesignProject,
    onStatusChange?: (status: AutoSaveStatus) => void,
    onUnderlayStripped?: () => void
  ): void => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    pending = { tenantId, project, onStatusChange, onUnderlayStripped };
    onStatusChange?.("saving");
    timer = setTimeout(() => {
      flush();
    }, delayMs);
  };

  return {
    schedule,
    flush,
    cancel,
    hasPending: () => pending !== null,
  };
}
