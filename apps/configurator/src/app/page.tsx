"use client";

import dynamic from "next/dynamic";
import React from "react";

const BirimStudioWorkspace = dynamic(
  () => import("../v11/BirimStudioWorkspace").then((m) => m.BirimStudioWorkspace),
  {
    ssr: false,
    loading: () => (
      <div className="fixed inset-0 bg-[#141619] text-[#F3F4F6] flex flex-col items-center justify-center gap-3 font-sans">
        <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-sky-400 animate-spin" />
        <p className="text-xs font-medium tracking-wide text-slate-300">
          3B Parametrik Stüdyo Yükleniyor…
        </p>
      </div>
    ),
  }
);

export default function ConfiguratorRootPage() {
  return <BirimStudioWorkspace initialMode="studio" />;
}
