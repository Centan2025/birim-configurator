"use client";

import React, { useEffect, useRef, useState } from "react";
import { RefreshCw, X } from "lucide-react";

const CLIENT_BUILD_ID = process.env.NEXT_PUBLIC_APP_BUILD_ID || "";
const BUILD_STORAGE_KEY = "birim_app_build_id_v1";

async function clearBrowserRuntimeCaches(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    if ("caches" in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k)));
    }
  } catch {
    // ignore cache API errors
  }
  try {
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
  } catch {
    // ignore SW errors
  }
}

export const AppVersionWatcher: React.FC = () => {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [reloading, setReloading] = useState(false);
  const checkingRef = useRef(false);

  // 1. On first load of a new build: clear only stale runtime Cache Storage / SW
  //    WITHOUT touching user saved projects, session token, favorites, or custom materials!
  useEffect(() => {
    if (typeof window === "undefined" || !CLIENT_BUILD_ID || CLIENT_BUILD_ID === "dev") return;
    try {
      const prevBuild = window.localStorage.getItem(BUILD_STORAGE_KEY);
      if (prevBuild && prevBuild !== CLIENT_BUILD_ID) {
        void clearBrowserRuntimeCaches();
      }
      window.localStorage.setItem(BUILD_STORAGE_KEY, CLIENT_BUILD_ID);
    } catch {
      // ignore storage quota errors
    }
  }, []);

  // 2. Quietly check /api/app-version on tab focus & every 3 minutes
  useEffect(() => {
    if (typeof window === "undefined" || !CLIENT_BUILD_ID || CLIENT_BUILD_ID === "dev") return;

    const checkLiveVersion = async () => {
      if (checkingRef.current) return;
      checkingRef.current = true;
      try {
        const res = await fetch(`/api/app-version?t=${Date.now()}`, {
          cache: "no-store",
          headers: { "Cache-Control": "no-cache" },
        });
        if (!res.ok) return;
        const data = (await res.json()) as { buildId?: string };
        if (data?.buildId && data.buildId !== "dev" && data.buildId !== CLIENT_BUILD_ID) {
          setUpdateAvailable(true);
        }
      } catch {
        // ignore offline/network hiccups
      } finally {
        checkingRef.current = false;
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void checkLiveVersion();
      }
    };
    const onFocus = () => {
      void checkLiveVersion();
    };

    const timer = window.setInterval(checkLiveVersion, 180_000);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  if (!updateAvailable || dismissed) return null;

  const handleApplyUpdate = async () => {
    setReloading(true);
    await clearBrowserRuntimeCaches();
    try {
      window.location.reload();
    } catch {
      window.location.href = window.location.href;
    }
  };

  return (
    <div
      role="status"
      data-testid="birim-app-version-banner"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-[120] flex items-center gap-2.5 pl-3.5 pr-2 py-1.5 rounded-full bg-[#151B26]/95 border border-[#D4A76A]/65 text-[#F8FAFC] text-xs shadow-[0_12px_32px_rgba(0,0,0,0.48)] backdrop-blur-md"
    >
      <span className="w-2 h-2 rounded-full bg-[#E5B87B] animate-pulse shrink-0" />
      <span className="font-medium whitespace-nowrap">Yeni sürüm yayında</span>
      <button
        type="button"
        disabled={reloading}
        onClick={handleApplyUpdate}
        className="px-3 py-1 rounded-full bg-[#D4A76A] hover:bg-[#E5B87B] text-[#11151C] font-bold text-[11px] flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
      >
        <RefreshCw className={`w-3 h-3 ${reloading ? "animate-spin" : ""}`} />
        <span>{reloading ? "Güncelleniyor..." : "Güncelle"}</span>
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Bildirimi kapat"
        className="w-6 h-6 rounded-full hover:bg-white/10 text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
