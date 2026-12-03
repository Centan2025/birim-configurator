"use client";

import React, { useState } from "react";

export type ResizeAxis = "width" | "height" | "depth";

export interface ResizeHandlePillProps {
  axis: ResizeAxis;
  valueMm: number;
  deltaMm?: number; // Sürükleme sırasındaki değişim (örn. +10, -20)
  isDragging: boolean;
  onPointerDown: (e: React.PointerEvent) => void;
  onHoverChange?: (axis: ResizeAxis | null) => void;
}

export const ResizeHandlePill: React.FC<ResizeHandlePillProps> = ({
  axis,
  valueMm,
  deltaMm = 0,
  isDragging,
  onPointerDown,
  onHoverChange,
}) => {
  const [isHovered, setIsHovered] = useState(false);

  const state: "idle" | "hover" | "dragging" = isDragging
    ? "dragging"
    : isHovered
      ? "hover"
      : "idle";

  const isHorizontalDrag = axis === "width";
  const isVerticalDrag = axis === "height";

  const cursorClass = isHorizontalDrag
    ? "cursor-ew-resize"
    : isVerticalDrag
      ? "cursor-ns-resize"
      : "cursor-nesw-resize";

  const idleSizeClass = isHorizontalDrag
    ? "w-5 h-11"
    : isVerticalDrag
      ? "w-11 h-5"
      : "w-7 h-7";

  const formattedDelta =
    deltaMm > 0 ? `+${deltaMm} mm` : deltaMm < 0 ? `${deltaMm} mm` : null;

  return (
    <div
      className="relative inline-flex items-center justify-center select-none touch-none"
      onPointerEnter={() => {
        setIsHovered(true);
        onHoverChange?.(axis);
      }}
      onPointerLeave={() => {
        setIsHovered(false);
        if (!isDragging) onHoverChange?.(null);
      }}
    >
      {/* 3. Aşama: Sürükleme sırasında üstte beliren adım/fark rozeti */}
      {state === "dragging" && formattedDelta && (
        <div
          className="
            pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2
            whitespace-nowrap rounded-md bg-slate-900/90 px-2 py-0.5
            text-[11px] font-medium tracking-tight text-sky-200
            border border-sky-400/30 shadow-md backdrop-blur-md
            animate-in fade-in zoom-in-95 duration-150
          "
        >
          {formattedDelta}
        </div>
      )}

      {/* Ana Tutamaç Kapsülü */}
      <button
        type="button"
        onPointerDown={onPointerDown}
        aria-label={`${axis} boyutlandırma tutamacı`}
        className={[
          "group relative flex items-center justify-center rounded-full",
          "transition-all duration-200 ease-out will-change-[width,height,transform,background-color]",
          "backdrop-blur-md outline-none",
          cursorClass,
          state === "idle" &&
            `${idleSizeClass} bg-slate-900/60 border border-white/25 opacity-75 shadow-sm`,
          state === "hover" &&
            "h-8 px-3 bg-slate-900/90 border border-sky-400/90 opacity-100 shadow-[0_0_14px_rgba(56,189,248,0.35)] scale-105",
          state === "dragging" &&
            "h-8 px-3.5 bg-sky-500/90 border border-sky-200/90 opacity-100 shadow-[0_0_18px_rgba(56,189,248,0.55)] scale-105",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {/* 1. BOŞTA İKONU: İki ince tutma çizgisi (|| veya =) */}
        {state === "idle" && (
          <div
            className={`flex items-center justify-center gap-[3px] ${
              isVerticalDrag ? "flex-col" : "flex-row"
            }`}
          >
            <span
              className={`rounded-full bg-white/80 ${
                isVerticalDrag ? "h-[1.5px] w-3.5" : "w-[1.5px] h-3.5"
              }`}
            />
            <span
              className={`rounded-full bg-white/80 ${
                isVerticalDrag ? "h-[1.5px] w-3.5" : "w-[1.5px] h-3.5"
              }`}
            />
          </div>
        )}

        {/* 2. HOVER İKONU: Kapsül içine gömülü yön okları (‹ | › veya ⌃ — ⌄) */}
        {state === "hover" && (
          <div className="flex items-center gap-1.5 text-white">
            {isHorizontalDrag && (
              <>
                <svg className="w-3 h-3 text-sky-300" viewBox="0 0 12 12" fill="none">
                  <path
                    d="M7.5 2.5L4 6L7.5 9.5"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="h-3.5 w-[1.5px] rounded-full bg-white/70" />
                <svg className="w-3 h-3 text-sky-300" viewBox="0 0 12 12" fill="none">
                  <path
                    d="M4.5 2.5L8 6L4.5 9.5"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </>
            )}

            {isVerticalDrag && (
              <>
                <svg className="w-3 h-3 text-sky-300" viewBox="0 0 12 12" fill="none">
                  <path
                    d="M2.5 7.5L6 4L9.5 7.5"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="w-3.5 h-[1.5px] rounded-full bg-white/70" />
                <svg className="w-3 h-3 text-sky-300" viewBox="0 0 12 12" fill="none">
                  <path
                    d="M2.5 4.5L6 8L9.5 4.5"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </>
            )}

            {axis === "depth" && (
              <span className="text-xs font-semibold text-sky-300 leading-none">⤢</span>
            )}
          </div>
        )}

        {/* 3. UZATMA İÇERİĞİ: Ok + Canlı mm değeri */}
        {state === "dragging" && (
          <div className="flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold tracking-tight text-white">
            <span className="text-[13px] leading-none">
              {isHorizontalDrag ? "↔" : isVerticalDrag ? "↕" : "⤢"}
            </span>
            <span className="tabular-nums">{Math.round(valueMm)} mm</span>
          </div>
        )}
      </button>
    </div>
  );
};
