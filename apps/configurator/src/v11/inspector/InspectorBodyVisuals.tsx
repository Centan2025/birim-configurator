"use client";

import React from "react";
import type { BackPanelType, MultiHoleBoringMode, PlinthConstructionType } from "@birim/core";

export const DimensionWireframeCard: React.FC<{
  wMm: number;
  hMm: number;
  dMm: number;
  bayCount: number;
  unitMode: "cm" | "mm";
}> = ({ wMm, hMm, dMm, bayCount, unitMode }) => {
  const fmt = (mm: number) =>
    unitMode === "cm" ? `${Number((mm / 10).toFixed(1))} cm` : `${Math.round(mm)} mm`;
  const bays = Math.max(1, Math.min(5, bayCount));

  // Crisp 3/4 isometric cabinet coordinates centered inside viewBox 0 0 280 176
  const fTL: [number, number] = [66, 26];
  const fTR: [number, number] = [146, 54];
  const bTR: [number, number] = [184, 34];
  const bTL: [number, number] = [104, 8];

  const fBL: [number, number] = [66, 120];
  const fBR: [number, number] = [146, 148];
  const bBR: [number, number] = [184, 128];
  const bBL: [number, number] = [104, 100];

  const lerp = (a: [number, number], b: [number, number], t: number): [number, number] => [
    Number((a[0] + (b[0] - a[0]) * t).toFixed(1)),
    Number((a[1] + (b[1] - a[1]) * t).toFixed(1)),
  ];
  const poly = (pts: Array<[number, number]>) => pts.map(([x, y]) => `${x},${y}`).join(" ");

  return (
    <div className="rounded-2xl bg-gradient-to-b from-[#2B3445]/92 via-[#202736]/94 to-[#181F2B]/96 border border-white/14 px-2 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.10)]">
      <svg viewBox="0 0 280 176" className="w-full h-[156px] block select-none" fill="none">
        <defs>
          <linearGradient id="bw_glass_f" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E2E8F0" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#94A3B8" stopOpacity="0.05" />
          </linearGradient>
          <linearGradient id="bw_glass_s" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#94A3B8" stopOpacity="0.11" />
            <stop offset="100%" stopColor="#475569" stopOpacity="0.03" />
          </linearGradient>
          <marker id="bw_arrow" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M 1 1.5 L 7 4 L 1 6.5 Z" fill="#38BDF8" />
          </marker>
        </defs>

        {/* Translucent glass cabinet faces */}
        <polygon points={poly([fTL, fTR, fBR, fBL])} fill="url(#bw_glass_f)" />
        <polygon points={poly([fTR, bTR, bBR, fBR])} fill="url(#bw_glass_s)" />
        <polygon points={poly([fTL, bTL, bTR, fTR])} fill="#CBD5E1" fillOpacity="0.09" />

        {/* Back hidden dashed structural edges */}
        <line x1={bTL[0]} y1={bTL[1]} x2={bBL[0]} y2={bBL[1]} stroke="#94A3B8" strokeOpacity="0.32" strokeWidth="0.9" strokeDasharray="3 2.5" />
        <line x1={bBL[0]} y1={bBL[1]} x2={fBL[0]} y2={fBL[1]} stroke="#94A3B8" strokeOpacity="0.32" strokeWidth="0.9" strokeDasharray="3 2.5" />
        <line x1={bBL[0]} y1={bBL[1]} x2={bBR[0]} y2={bBR[1]} stroke="#94A3B8" strokeOpacity="0.32" strokeWidth="0.9" strokeDasharray="3 2.5" />

        {/* Lower drawer/shelf internal architectural reference lines */}
        <line x1={fBL[0]} y1={fBL[1] - 28} x2={fBR[0]} y2={fBR[1] - 28} stroke="#CBD5E1" strokeOpacity="0.28" strokeWidth="0.85" />
        <line x1={fBR[0]} y1={fBR[1] - 28} x2={bBR[0]} y2={bBR[1] - 28} stroke="#CBD5E1" strokeOpacity="0.22" strokeWidth="0.8" strokeDasharray="2.5 2" />
        <line x1={fBL[0]} y1={fBL[1] - 14} x2={fBR[0]} y2={fBR[1] - 14} stroke="#CBD5E1" strokeOpacity="0.22" strokeWidth="0.75" />

        {/* Dynamic bay vertical divider lines */}
        {Array.from({ length: bays - 1 }).map((_, idx) => {
          const t = (idx + 1) / bays;
          const topPt = lerp(fTL, fTR, t);
          const botPt = lerp(fBL, fBR, t);
          return (
            <line
              key={idx}
              x1={topPt[0]}
              y1={topPt[1]}
              x2={botPt[0]}
              y2={botPt[1]}
              stroke="#E2E8F0"
              strokeOpacity="0.52"
              strokeWidth="0.95"
            />
          );
        })}

        {/* Crisp outer wireframe edges */}
        <polygon points={poly([fTL, fTR, fBR, fBL])} stroke="#E2E8F0" strokeOpacity="0.80" strokeWidth="1.15" />
        <polyline points={poly([fTL, bTL, bTR, fTR])} stroke="#E2E8F0" strokeOpacity="0.72" strokeWidth="1.1" />
        <polyline points={poly([bTR, bBR, fBR])} stroke="#E2E8F0" strokeOpacity="0.68" strokeWidth="1.1" />

        {/* Cyan Width (G) Arrow + Label (using <g transform> so CSS `svg text { scale: 1 }` never alters rotation) */}
        <line
          x1={fBL[0] - 4}
          y1={fBL[1] + 9}
          x2={fBR[0] - 4}
          y2={fBR[1] + 9}
          stroke="#38BDF8"
          strokeWidth="1.6"
          markerStart="url(#bw_arrow)"
          markerEnd="url(#bw_arrow)"
        />
        <g transform="translate(94, 154) rotate(19.3)">
          <text
            x="0"
            y="0"
            fill="#F1F5F9"
            fontSize="11"
            fontWeight="700"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            textAnchor="middle"
          >
            G: {fmt(wMm)}
          </text>
        </g>

        {/* Cyan Depth (D) Arrow + Label */}
        <line
          x1={fBR[0] + 6}
          y1={fBR[1] + 6}
          x2={bBR[0] + 6}
          y2={bBR[1] + 6}
          stroke="#38BDF8"
          strokeWidth="1.6"
          markerStart="url(#bw_arrow)"
          markerEnd="url(#bw_arrow)"
        />
        <g transform="translate(182, 155) rotate(-27.7)">
          <text
            x="0"
            y="0"
            fill="#F1F5F9"
            fontSize="11"
            fontWeight="700"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            textAnchor="middle"
          >
            D: {fmt(dMm)}
          </text>
        </g>

        {/* Cyan Height (Y) Arrow + Label */}
        <line
          x1={bTR[0] + 14}
          y1={bTR[1] + 2}
          x2={bBR[0] + 14}
          y2={bBR[1] - 2}
          stroke="#38BDF8"
          strokeWidth="1.6"
          markerStart="url(#bw_arrow)"
          markerEnd="url(#bw_arrow)"
        />
        <g transform="translate(216, 81) rotate(-90)">
          <text
            x="0"
            y="0"
            fill="#F1F5F9"
            fontSize="11"
            fontWeight="700"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            textAnchor="middle"
          >
            Y: {fmt(hMm)}
          </text>
        </g>
      </svg>
    </div>
  );
};

export const HullShapeVisualSvg: React.FC<{
  shape: "rectangular" | "capsule_stadium" | "rounded_corners" | "capsule_table";
}> = ({ shape }) => {
  return (
    <svg viewBox="0 0 92 64" className="w-[74px] h-[52px] shrink-0 block select-none" fill="none">
      <defs>
        <linearGradient id="hs_oak_front" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#DEB482" />
          <stop offset="55%" stopColor="#C1915E" />
          <stop offset="100%" stopColor="#9A6C41" />
        </linearGradient>
        <linearGradient id="hs_oak_side" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#A6784B" />
          <stop offset="100%" stopColor="#724D2B" />
        </linearGradient>
        <linearGradient id="hs_oak_top" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#EBD0AC" />
          <stop offset="100%" stopColor="#CEA170" />
        </linearGradient>
        <linearGradient id="hs_cyl_oak" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#8C6038" />
          <stop offset="28%" stopColor="#D7AA78" />
          <stop offset="62%" stopColor="#E4BE92" />
          <stop offset="100%" stopColor="#7A532F" />
        </linearGradient>
        <linearGradient id="hs_metal" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="50%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
      </defs>

      {shape === "rectangular" && (
        <g>
          {/* Soft floor shadow */}
          <ellipse cx="46" cy="57" rx="22" ry="4" fill="#000" fillOpacity="0.28" />
          {/* Top face */}
          <polygon points="46,8 68,16 46,24 24,16" fill="url(#hs_oak_top)" stroke="#F6E2C4" strokeOpacity="0.55" strokeWidth="0.8" />
          {/* Left architectural side face */}
          <polygon points="24,16 46,24 46,55 24,47" fill="url(#hs_oak_side)" stroke="#4A3018" strokeOpacity="0.45" strokeWidth="0.8" />
          {/* Right front doors face */}
          <polygon points="46,24 68,16 68,47 46,55" fill="url(#hs_oak_front)" stroke="#4A3018" strokeOpacity="0.45" strokeWidth="0.8" />
          {/* Crisp door center split & minimalist handles */}
          <line x1="57" y1="20" x2="57" y2="51" stroke="#4A3018" strokeOpacity="0.55" strokeWidth="0.9" />
          <line x1="54.5" y1="33" x2="54.5" y2="41" stroke="#F8FAFC" strokeOpacity="0.8" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="59.5" y1="31.5" x2="59.5" y2="39.5" stroke="#F8FAFC" strokeOpacity="0.8" strokeWidth="1.2" strokeLinecap="round" />
          {/* Plinth shadow line */}
          <line x1="25" y1="44" x2="46" y2="52" stroke="#3D2612" strokeOpacity="0.5" strokeWidth="0.8" />
          <line x1="46" y1="52" x2="67" y2="44" stroke="#3D2612" strokeOpacity="0.5" strokeWidth="0.8" />
        </g>
      )}

      {shape === "capsule_stadium" && (
        <g>
          <ellipse cx="46" cy="57" rx="25" ry="4.5" fill="#000" fillOpacity="0.28" />
          {/* Smooth 180-degree capsule body */}
          <path d="M 22 18 L 22 46 C 22 53, 70 53, 70 46 L 70 18 Z" fill="url(#hs_cyl_oak)" stroke="#4A3018" strokeOpacity="0.5" strokeWidth="0.85" />
          {/* Fluted tambour vertical slats */}
          {[28, 33, 38, 43, 48, 53, 58, 63].map((x) => (
            <line key={x} x1={x} y1="22" x2={x} y2="50.5" stroke="#5A391C" strokeOpacity="0.35" strokeWidth="0.8" />
          ))}
          {/* Top elliptical stadium lid */}
          <ellipse cx="46" cy="18" rx="24" ry="7.5" fill="url(#hs_oak_top)" stroke="#F6E2C4" strokeOpacity="0.65" strokeWidth="0.9" />
          {/* Subtle inner rim */}
          <ellipse cx="46" cy="18" rx="20.5" ry="5.5" stroke="#8C6038" strokeOpacity="0.35" strokeWidth="0.7" />
        </g>
      )}

      {shape === "rounded_corners" && (
        <g>
          <ellipse cx="46" cy="57" rx="23" ry="4.2" fill="#000" fillOpacity="0.28" />
          {/* Architectural 90-degree R-rounded corner carcass (crisp, not blobby) */}
          {/* Top face with smooth R corners */}
          <path d="M 27 16 L 44 10 Q 48 8.8 52 10 L 66 15.5 Q 70 17 67 19.5 L 50 25 Q 46 26.5 42 25 L 26 19.5 Q 22 18 27 16 Z" fill="url(#hs_oak_top)" stroke="#F6E2C4" strokeOpacity="0.6" strokeWidth="0.85" />
          {/* Left side face flowing into front rounded pillar */}
          <path d="M 24 18 L 24 46 Q 24 48.5 27 49.5 L 42 54.5 Q 46 56 50 54.5 L 66 49 Q 69 48 69 45.5 L 69 17.5 L 50 24.5 Q 46 26 42 24.5 Z" fill="url(#hs_oak_front)" stroke="#4A3018" strokeOpacity="0.5" strokeWidth="0.85" />
          {/* Left darker shade plane */}
          <path d="M 24 18 L 41 24.2 L 41 54.2 L 26.5 49.3 Q 24 48.2 24 46 Z" fill="url(#hs_oak_side)" fillOpacity="0.85" />
          {/* Smooth R-radius vertical highlight on front corner */}
          <rect x="42.5" y="24.5" width="6.5" height="30" rx="2" fill="#F6E2C4" fillOpacity="0.26" />
          {/* Cyan architectural R-corner arc accent at top-front */}
          <path d="M 41 24.3 Q 46 26.2 51 24.3" stroke="#38BDF8" strokeWidth="1.35" strokeLinecap="round" />
        </g>
      )}

      {shape === "capsule_table" && (
        <g>
          <ellipse cx="46" cy="57" rx="34" ry="4.5" fill="#000" fillOpacity="0.26" />
          {/* Left tall/base cabinet module */}
          <polygon points="10,18 26,13 38,17.5 22,22.5" fill="url(#hs_oak_top)" stroke="#F6E2C4" strokeOpacity="0.55" strokeWidth="0.75" />
          <polygon points="10,18 22,22.5 22,52 10,47.5" fill="url(#hs_oak_side)" stroke="#4A3018" strokeOpacity="0.45" strokeWidth="0.75" />
          <polygon points="22,22.5 38,17.5 38,47 22,52" fill="url(#hs_oak_front)" stroke="#4A3018" strokeOpacity="0.45" strokeWidth="0.75" />
          {/* Stadium dining table legs */}
          <rect x="51" y="34" width="3.5" height="20" rx="1.4" fill="url(#hs_metal)" />
          <rect x="70" y="34" width="3.5" height="20" rx="1.4" fill="url(#hs_metal)" />
          {/* Attached stadium-curve tabletop */}
          <path d="M 32 30 L 72 30 C 81 30, 81 39, 72 39 L 32 39 Z" fill="url(#hs_oak_side)" stroke="#4A3018" strokeOpacity="0.5" strokeWidth="0.75" />
          <path d="M 32 27.5 L 72 27.5 C 81 27.5, 81 35.5, 72 35.5 L 32 35.5 Z" fill="url(#hs_oak_top)" stroke="#F6E2C4" strokeOpacity="0.65" strokeWidth="0.85" />
          {/* Subtle cyan join line */}
          <line x1="34" y1="28" x2="34" y2="35" stroke="#38BDF8" strokeOpacity="0.8" strokeWidth="1.2" />
        </g>
      )}
    </svg>
  );
};

export const PlinthVisualArtSvg: React.FC<{ kind: PlinthConstructionType }> = ({ kind }) => {
  const uid = `plv2_${kind}`;
  return (
    <svg viewBox="0 0 100 54" className="w-full h-[50px] block select-none" fill="none">
      <defs>
        <linearGradient id={`${uid}_top`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#DEB482" />
          <stop offset="100%" stopColor="#B8824E" />
        </linearGradient>
        <linearGradient id={`${uid}_left`} x1="0" y1="0" x2="1" y2="0.2">
          <stop offset="0%" stopColor="#8A572C" />
          <stop offset="100%" stopColor="#AA703D" />
        </linearGradient>
        <linearGradient id={`${uid}_right`} x1="0" y1="0" x2="1" y2="0.2">
          <stop offset="0%" stopColor="#CE9B66" />
          <stop offset="100%" stopColor="#9B6637" />
        </linearGradient>
        <linearGradient id={`${uid}_metal`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="45%" stopColor="#F1F5F9" />
          <stop offset="78%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
      </defs>
      <rect width="100" height="54" fill="#18202D" />

      {kind === "pedestal_box" && (
        <>
          {/* Ground shadow */}
          <polygon points="10,41 50,53 92,38 52,27" fill="#060911" fillOpacity="0.70" />
          {/* Recessed oak plinth box (Baza) */}
          <polygon points="14,30 50,42 50,50 14,38" fill="#6A401E" />
          <polygon points="50,42 88,29 88,37 50,50" fill="#8B582E" />
          {/* Closed solid cabinet base resting flush on plinth */}
          <polygon points="4,12 50,0 96,12 50,25" fill={`url(#${uid}_top)`} />
          <polygon points="4,12 50,25 50,41 4,27" fill={`url(#${uid}_left)`} />
          <polygon points="50,25 96,12 96,27 50,41" fill={`url(#${uid}_right)`} />
          {/* Crisp wood edges */}
          <polyline points="4,12 50,25 96,12" stroke="#F0CFA3" strokeOpacity="0.55" strokeWidth="0.9" />
          <line x1="50" y1="25" x2="50" y2="41" stroke="#5A3516" strokeOpacity="0.6" strokeWidth="1" />
        </>
      )}

      {kind === "adjustable_legs_clip" && (
        <>
          {/* Floor shadow under DIN foot */}
          <ellipse cx="50" cy="46" rx="18" ry="5" fill="#060911" fillOpacity="0.72" />
          {/* Wide brushed-steel adjustable foot base */}
          <ellipse cx="50" cy="44.5" rx="13.5" ry="4.2" fill={`url(#${uid}_metal)`} stroke="#E2E8F0" strokeOpacity="0.55" strokeWidth="0.7" />
          <ellipse cx="50" cy="43.2" rx="11.5" ry="3.2" fill="#94A3B8" fillOpacity="0.45" />
          {/* Threaded metallic cylinder shaft */}
          <rect x="46.2" y="27" width="7.6" height="16.5" rx="1" fill={`url(#${uid}_metal)`} />
          {/* Top mounting socket collar */}
          <ellipse cx="50" cy="27.5" rx="7.5" ry="2.4" fill="#334155" stroke="#64748B" strokeWidth="0.6" />
          {/* Solid cabinet bottom shelf hovering cleanly on adjustable leg */}
          <polygon points="4,8 50,0 96,8 50,23" fill={`url(#${uid}_top)`} />
          <polygon points="4,8 50,23 50,30 4,15" fill={`url(#${uid}_left)`} />
          <polygon points="50,23 96,8 96,15 50,30" fill={`url(#${uid}_right)`} />
          <polyline points="4,8 50,23 96,8" stroke="#F0CFA3" strokeOpacity="0.55" strokeWidth="0.9" />
          <line x1="50" y1="23" x2="50" y2="30" stroke="#5A3516" strokeOpacity="0.6" strokeWidth="0.9" />
        </>
      )}

      {kind === "gable_rails" && (
        <>
          {/* Floor shadow */}
          <ellipse cx="52" cy="47" rx="15" ry="4.2" fill="#060911" fillOpacity="0.72" />
          {/* Recessed inner leveling glide */}
          <ellipse cx="52" cy="45.5" rx="8.5" ry="2.8" fill={`url(#${uid}_metal)`} />
          <rect x="48.5" y="34" width="7" height="11.5" rx="1" fill={`url(#${uid}_metal)`} />
          {/* Inner cabinet bottom panel raised between gables */}
          <polygon points="4,10 50,0 96,10 50,23" fill={`url(#${uid}_top)`} />
          <polygon points="50,23 96,10 96,18 50,31" fill={`url(#${uid}_right)`} />
          {/* Recessed inner plinth rail */}
          <polygon points="50,31 92,19 92,35 50,47" fill="#5D381B" fillOpacity="0.92" />
          {/* Full-height left gable side panel descending all the way to the floor */}
          <polygon points="4,10 42,21 42,46 4,34" fill={`url(#${uid}_left)`} />
          <polygon points="42,21 50,23 50,48 42,46" fill="#C9935E" />
          <polyline points="4,10 50,23 96,10" stroke="#F0CFA3" strokeOpacity="0.55" strokeWidth="0.9" />
          <line x1="42" y1="21" x2="42" y2="46" stroke="#5A3516" strokeOpacity="0.65" strokeWidth="0.9" />
          <line x1="50" y1="23" x2="50" y2="48" stroke="#5A3516" strokeOpacity="0.65" strokeWidth="0.9" />
        </>
      )}
    </svg>
  );
};

export const RoofSlopeVisualSvg: React.FC<{ side: "none" | "left" | "right" | "rear" }> = ({ side }) => {
  return (
    <svg viewBox="0 0 48 40" className="w-11 h-9 block select-none" fill="none">
      {side === "none" && (
        <>
          <rect x="11" y="9" width="26" height="24" rx="1.5" fill="#94A3B8" fillOpacity="0.72" />
          <line x1="8" y1="9" x2="40" y2="9" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
          <line x1="8" y1="33" x2="40" y2="33" stroke="#64748B" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
      {side === "left" && (
        <>
          <polygon points="10,9 38,21 38,33 10,33" fill="#94A3B8" fillOpacity="0.72" />
          <line x1="8" y1="8" x2="40" y2="21.5" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
          <line x1="8" y1="33" x2="40" y2="33" stroke="#64748B" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
      {side === "right" && (
        <>
          <polygon points="10,21 38,9 38,33 10,33" fill="#94A3B8" fillOpacity="0.72" />
          <line x1="8" y1="21.5" x2="40" y2="8" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
          <line x1="8" y1="33" x2="40" y2="33" stroke="#64748B" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
      {side === "rear" && (
        <>
          <polygon points="10,10 38,18 38,33 10,33" fill="#94A3B8" fillOpacity="0.72" />
          <line x1="8" y1="9.5" x2="40" y2="18.5" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
          <line x1="16" y1="12" x2="16" y2="33" stroke="#475569" strokeWidth="1" strokeDasharray="2 2" />
          <line x1="8" y1="33" x2="40" y2="33" stroke="#64748B" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
};

export const BackPanelJoineryArtSvg: React.FC<{ kind: BackPanelType }> = ({ kind }) => {
  const uid = `bpj2_${kind}`;
  return (
    <svg viewBox="0 0 60 56" className="w-full h-[52px] block select-none" fill="none">
      <defs>
        <linearGradient id={`${uid}_side`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#9C6430" />
          <stop offset="35%" stopColor="#D7A167" />
          <stop offset="72%" stopColor="#C1874C" />
          <stop offset="100%" stopColor="#855123" />
        </linearGradient>
        <linearGradient id={`${uid}_back`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E6B982" />
          <stop offset="55%" stopColor="#C88D52" />
          <stop offset="100%" stopColor="#8E5929" />
        </linearGradient>
      </defs>

      {/* Subtle rear-of-cabinet reference dashed guide line on right */}
      <line x1="4" y1="49" x2="56" y2="49" stroke="#64748B" strokeOpacity="0.30" strokeWidth="0.9" strokeDasharray="2.5 2.5" />

      {kind === "grooved" && (
        <>
          {/* Vertical oak carcass side with precision routed dado groove */}
          <path d="M9 5 H28 V21 H17 V34 H28 V49 H9 Z" fill={`url(#${uid}_side)`} stroke="#4A2B11" strokeWidth="1.35" strokeLinejoin="round" />
          {/* Wood grain detail */}
          <line x1="13.5" y1="6" x2="13.5" y2="48" stroke="#5C3616" strokeOpacity="0.32" strokeWidth="0.8" />
          {/* Bright cyan routed groove clearance */}
          <path d="M17.5 21.5 V33.5 H28" stroke="#38BDF8" strokeWidth="2.1" strokeLinecap="square" />
          {/* 8mm back panel seated deep inside groove */}
          <rect x="19" y="23" width="33" height="9" rx="0.8" fill={`url(#${uid}_back)`} stroke="#4A2B11" strokeWidth="1.25" />
          <line x1="20" y1="27.5" x2="51" y2="27.5" stroke="#5C3616" strokeOpacity="0.28" strokeWidth="0.7" />
        </>
      )}

      {kind === "rebated" && (
        <>
          {/* Vertical oak carcass side with rear corner L-rabbet cut */}
          <path d="M9 5 H28 V33 H18 V49 H9 Z" fill={`url(#${uid}_side)`} stroke="#4A2B11" strokeWidth="1.35" strokeLinejoin="round" />
          <line x1="13.5" y1="6" x2="13.5" y2="48" stroke="#5C3616" strokeOpacity="0.32" strokeWidth="0.8" />
          {/* Cyan L-rabbet step highlight */}
          <path d="M18 49 V33 H28" stroke="#38BDF8" strokeWidth="1.9" />
          {/* Back panel seated flush in rear rabbet step */}
          <rect x="19" y="34" width="33" height="14" rx="0.8" fill={`url(#${uid}_back)`} stroke="#4A2B11" strokeWidth="1.25" />
          <line x1="20" y1="41" x2="51" y2="41" stroke="#5C3616" strokeOpacity="0.28" strokeWidth="0.7" />
        </>
      )}

      {kind === "flush" && (
        <>
          {/* Vertical oak side panel */}
          <rect x="9" y="5" width="17" height="44" rx="0.8" fill={`url(#${uid}_side)`} stroke="#4A2B11" strokeWidth="1.35" />
          <line x1="14" y1="6" x2="14" y2="48" stroke="#5C3616" strokeOpacity="0.32" strokeWidth="0.8" />
          {/* Cyan flush butt-joint dowel/minifix indicator */}
          <rect x="26" y="31" width="3" height="17" fill="#38BDF8" fillOpacity="0.65" />
          {/* Thick 18mm flush back panel mounted strictly between sides */}
          <rect x="29" y="31" width="24" height="17.5" rx="0.8" fill={`url(#${uid}_back)`} stroke="#4A2B11" strokeWidth="1.25" />
          <line x1="30" y1="39.5" x2="52" y2="39.5" stroke="#5C3616" strokeOpacity="0.28" strokeWidth="0.7" />
        </>
      )}

      {kind === "nailed" && (
        <>
          {/* Unbroken vertical oak side panel */}
          <rect x="9" y="5" width="18" height="36" rx="0.8" fill={`url(#${uid}_side)`} stroke="#4A2B11" strokeWidth="1.35" />
          <line x1="14.5" y1="6" x2="14.5" y2="40" stroke="#5C3616" strokeOpacity="0.32" strokeWidth="0.8" />
          {/* Thin 4mm HDF back panel nailed on rear surface */}
          <rect x="9" y="41.5" width="43" height="7" rx="0.8" fill={`url(#${uid}_back)`} stroke="#4A2B11" strokeWidth="1.25" />
          {/* Crisp metallic nail/pin fastener */}
          <line x1="18" y1="33" x2="18" y2="49" stroke="#38BDF8" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="14.5" y1="49" x2="21.5" y2="49" stroke="#E2E8F0" strokeWidth="2" strokeLinecap="round" />
        </>
      )}

      {kind === "none" && (
        <>
          <rect x="10" y="5" width="16" height="44" rx="0.8" fill={`url(#${uid}_side)`} stroke="#4A2B11" strokeWidth="1.35" />
          <line x1="34" y1="17" x2="49" y2="37" stroke="#94A3B8" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="49" y1="17" x2="34" y2="37" stroke="#94A3B8" strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
};

export const MultiHoleCabinetDiagramSvg: React.FC<{
  mode: MultiHoleBoringMode;
  frontSetbackMm: number;
  edgeMarginMm: number;
  rowCount: 2 | 3;
}> = ({ mode, frontSetbackMm, edgeMarginMm, rowCount }) => {
  const holeRows =
    mode === "none"
      ? []
      : mode === "single_pin"
      ? [0.5]
      : mode === "cluster_3"
      ? [0.40, 0.50, 0.60]
      : mode === "cluster_5"
      ? [0.32, 0.41, 0.50, 0.59, 0.68]
      : mode === "zone_32"
      ? [0.22, 0.30, 0.38, 0.46, 0.54, 0.62, 0.70, 0.78]
      : [0.15, 0.22, 0.29, 0.36, 0.43, 0.50, 0.57, 0.64, 0.71, 0.78, 0.85];

  const colFracs = rowCount === 3 ? [0.18, 0.50, 0.82] : [0.18, 0.80];

  // Bilinear corner interpolation on perspective quads (exact 3D camera projection)
  const bilerp = (
    bt: [number, number],
    ft: [number, number],
    fb: [number, number],
    bb: [number, number],
    u: number,
    v: number
  ): [number, number] => {
    const tx = bt[0] + (ft[0] - bt[0]) * u;
    const ty = bt[1] + (ft[1] - bt[1]) * u;
    const bx = bb[0] + (fb[0] - bb[0]) * u;
    const by = bb[1] + (fb[1] - bb[1]) * u;
    return [tx + (bx - tx) * v, ty + (by - ty) * v];
  };

  const L_BT: [number, number] = [53.1, 15.3];
  const L_FT: [number, number] = [71.3, -2.1];
  const L_FB: [number, number] = [71.7, 196.7];
  const L_BB: [number, number] = [53.6, 177.6];

  const R_BT: [number, number] = [119.3, 25.4];
  const R_FT: [number, number] = [147.4, 12.6];
  const R_FB: [number, number] = [146.9, 180.7];
  const R_BB: [number, number] = [119.2, 166.6];

  // Callout anchors along mid-height (v = 0.46)
  const lEdgeMid = bilerp(L_BT, L_FT, L_FB, L_BB, 0.0, 0.46);
  const lCol1Mid = bilerp(L_BT, L_FT, L_FB, L_BB, colFracs[0], 0.46);
  const rCol1Mid = bilerp(R_BT, R_FT, R_FB, R_BB, colFracs[0], 0.46);
  const rFrontMid = bilerp(R_BT, R_FT, R_FB, R_BB, 1.0, 0.46);

  return (
    <svg viewBox="-8 -14 230 252" className="w-full h-[220px] block select-none" fill="none">
      <defs>
        <linearGradient id="mh_back_grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1C2432" />
          <stop offset="100%" stopColor="#263143" />
        </linearGradient>
        <linearGradient id="mh_left_glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7A879C" stopOpacity="0.62" />
          <stop offset="100%" stopColor="#4A5568" stopOpacity="0.74" />
        </linearGradient>
        <linearGradient id="mh_right_inner" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#323C4D" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#4B576C" stopOpacity="0.82" />
        </linearGradient>
        <marker id="mh_arr2" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="4.8" markerHeight="4.8" orient="auto-start-reverse">
          <path d="M 1 1.5 L 7 4 L 1 6.5 Z" fill="#38BDF8" />
        </marker>
      </defs>

      {/* 1. Back recessed wall */}
      <polygon points="56.0,18.7 119.3,27.9 119.2,157.0 56.4,166.2" fill="url(#mh_back_grad)" stroke="#64748B" strokeOpacity="0.45" strokeWidth="0.9" />

      {/* 2. Right gable INNER face + 18mm front edge */}
      <polygon points="119.3,25.4 147.4,12.6 146.9,180.7 119.2,166.6" fill="url(#mh_right_inner)" stroke="#CBD5E1" strokeOpacity="0.58" strokeWidth="1" />
      <polygon points="147.4,12.6 149.8,13.0 149.3,180.2 146.9,180.7" fill="#64748B" fillOpacity="0.72" stroke="#E2E8F0" strokeOpacity="0.72" strokeWidth="0.9" />

      {/* 3. Top panel (underside + 18mm front edge) */}
      <polygon points="56.0,18.7 119.3,27.9 147.3,15.6 74.7,2.2" fill="#2A3446" stroke="#94A3B8" strokeOpacity="0.5" strokeWidth="0.85" />
      <polygon points="74.7,-1.4 147.4,12.6 147.3,15.6 74.7,2.2" fill="#536178" stroke="#CBD5E1" strokeOpacity="0.75" strokeWidth="0.95" />

      {/* 4. Bottom panel (raised above gable feet, visible top face + 18mm front edge) */}
      <polygon points="56.4,166.2 119.2,157.0 146.9,169.2 75.0,182.6" fill="#465369" stroke="#CBD5E1" strokeOpacity="0.65" strokeWidth="0.95" />
      <polygon points="75.0,182.6 146.9,169.2 146.9,172.2 75.0,186.1" fill="#354054" stroke="#94A3B8" strokeOpacity="0.65" strokeWidth="0.9" />

      {/* 5. Right inner-wall System 32 holes */}
      {holeRows.map((v, rIdx) => (
        <g key={`r-${rIdx}`}>
          {colFracs.map((u, cIdx) => {
            const [rx, ry] = bilerp(R_BT, R_FT, R_FB, R_BB, u, v);
            return (
              <circle
                key={cIdx}
                cx={rx.toFixed(1)}
                cy={ry.toFixed(1)}
                r="1.45"
                fill="#111827"
                stroke="#E2E8F0"
                strokeOpacity="0.85"
                strokeWidth="0.7"
              />
            );
          })}
        </g>
      ))}

      {/* 6. Left gable FOREGROUND translucent outer face + 18mm front edge */}
      <polygon points="53.1,15.3 71.3,-2.1 71.7,196.7 53.6,177.6" fill="url(#mh_left_glass)" stroke="#E2E8F0" strokeOpacity="0.78" strokeWidth="1.05" />
      <polygon points="71.3,-2.1 74.7,-1.4 75.1,196.0 71.7,196.7" fill="#6E7C93" fillOpacity="0.85" stroke="#F1F5F9" strokeOpacity="0.82" strokeWidth="0.95" />

      {/* Subtle corner dowel pins on left gable (matching reference) */}
      <circle cx={bilerp(L_BT, L_FT, L_FB, L_BB, 0.16, 0.035)[0].toFixed(1)} cy={bilerp(L_BT, L_FT, L_FB, L_BB, 0.16, 0.035)[1].toFixed(1)} r="1.05" fill="#E2E8F0" fillOpacity="0.65" />
      <circle cx={bilerp(L_BT, L_FT, L_FB, L_BB, 0.80, 0.035)[0].toFixed(1)} cy={bilerp(L_BT, L_FT, L_FB, L_BB, 0.80, 0.035)[1].toFixed(1)} r="1.05" fill="#E2E8F0" fillOpacity="0.65" />
      <circle cx={bilerp(L_BT, L_FT, L_FB, L_BB, 0.16, 0.945)[0].toFixed(1)} cy={bilerp(L_BT, L_FT, L_FB, L_BB, 0.16, 0.945)[1].toFixed(1)} r="1.05" fill="#E2E8F0" fillOpacity="0.65" />
      <circle cx={bilerp(L_BT, L_FT, L_FB, L_BB, 0.80, 0.945)[0].toFixed(1)} cy={bilerp(L_BT, L_FT, L_FB, L_BB, 0.80, 0.945)[1].toFixed(1)} r="1.05" fill="#E2E8F0" fillOpacity="0.65" />

      {/* 7. Left gable System 32 holes */}
      {holeRows.map((v, rIdx) => (
        <g key={`l-${rIdx}`}>
          {colFracs.map((u, cIdx) => {
            const [lx, ly] = bilerp(L_BT, L_FT, L_FB, L_BB, u, v);
            return (
              <circle
                key={cIdx}
                cx={lx.toFixed(1)}
                cy={ly.toFixed(1)}
                r="1.55"
                fill="#1E293B"
                stroke="#F1F5F9"
                strokeOpacity="0.9"
                strokeWidth="0.75"
              />
            );
          })}
        </g>
      ))}

      {/* 8. Cyan front setback callout (37 mm) */}
      <line
        x1={(lEdgeMid[0] - 2).toFixed(1)}
        y1={lEdgeMid[1].toFixed(1)}
        x2={(lCol1Mid[0] + 1).toFixed(1)}
        y2={lCol1Mid[1].toFixed(1)}
        stroke="#38BDF8"
        strokeWidth="1.5"
        markerStart="url(#mh_arr2)"
        markerEnd="url(#mh_arr2)"
      />
      <text
        x={(lEdgeMid[0] - 8).toFixed(1)}
        y={(lEdgeMid[1] + 3.5).toFixed(1)}
        fill="#E2E8F0"
        fontSize="10"
        fontWeight="600"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
        textAnchor="end"
      >
        {frontSetbackMm} mm
      </text>

      {/* 9. Cyan right-side inner margin callout (96 mm) */}
      <line
        x1={(rCol1Mid[0] + 2).toFixed(1)}
        y1={rCol1Mid[1].toFixed(1)}
        x2={(rFrontMid[0] - 2).toFixed(1)}
        y2={rFrontMid[1].toFixed(1)}
        stroke="#38BDF8"
        strokeWidth="1.5"
        markerStart="url(#mh_arr2)"
        markerEnd="url(#mh_arr2)"
      />
      <text
        x={(rFrontMid[0] + 8).toFixed(1)}
        y={(rFrontMid[1] + 3.5).toFixed(1)}
        fill="#E2E8F0"
        fontSize="10"
        fontWeight="600"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
        textAnchor="start"
      >
        {edgeMarginMm} mm
      </text>

      {/* 10. Cyan bottom depth/pitch callout aligned parallel to left bottom edge */}
      <line
        x1={(L_BB[0] + 2).toFixed(1)}
        y1={(L_BB[1] + 10).toFixed(1)}
        x2={(L_FB[0] - 2).toFixed(1)}
        y2={(L_FB[1] + 10).toFixed(1)}
        stroke="#38BDF8"
        strokeWidth="1.45"
        markerStart="url(#mh_arr2)"
        markerEnd="url(#mh_arr2)"
      />
      <text
        x={((L_BB[0] + L_FB[0]) / 2 - 4).toFixed(1)}
        y={(L_FB[1] + 22).toFixed(1)}
        fill="#E2E8F0"
        fontSize="10"
        fontWeight="700"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
        textAnchor="middle"
      >
        32 mm
      </text>
    </svg>
  );
};

export const GrainContinuityIconSvg: React.FC = () => (
  <svg viewBox="0 0 38 38" className="w-9 h-9 rounded-lg border border-white/15 shrink-0 block" fill="none">
    <rect width="38" height="38" rx="7" fill="#2A3342" />
    <path d="M5 4 C9 12 4 24 8 34" stroke="#94A3B8" strokeOpacity="0.65" strokeWidth="1.2" />
    <path d="M12 4 C16 14 11 24 14 34" stroke="#CBD5E1" strokeOpacity="0.7" strokeWidth="1.2" />
    <path d="M19 4 C24 13 15 24 20 34" stroke="#E2E8F0" strokeOpacity="0.75" strokeWidth="1.3" />
    <path d="M26 4 C22 15 30 23 26 34" stroke="#CBD5E1" strokeOpacity="0.65" strokeWidth="1.2" />
    <path d="M32 4 C35 14 31 24 33 34" stroke="#94A3B8" strokeOpacity="0.55" strokeWidth="1.1" />
  </svg>
);

export const BaseboardNotchIconSvg: React.FC = () => (
  <svg viewBox="0 0 42 42" className="w-10 h-10 rounded-lg border border-white/15 shrink-0 block" fill="none">
    <rect width="42" height="42" rx="7" fill="#232C3C" />
    {/* Floor line & rear wall reference */}
    <line x1="5" y1="35" x2="37" y2="35" stroke="#64748B" strokeOpacity="0.55" strokeWidth="1" />
    <line x1="34" y1="6" x2="34" y2="35" stroke="#64748B" strokeOpacity="0.45" strokeWidth="1" strokeDasharray="2 2" />
    {/* Cabinet side panel with TALL, NARROW rear baseboard notch (yüksekliği fazla, derinliği az) */}
    <path d="M 7 7 H 34 V 18 H 27.5 V 35 H 7 Z" fill="#4B576C" stroke="#CBD5E1" strokeWidth="1.25" strokeLinejoin="round" />
    {/* Crisp cyan notch cut lines (tall vertical + shallow horizontal) */}
    <path d="M 27.5 35 V 18 H 34" stroke="#38BDF8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    {/* Tall slim wall skirting board (süpürgelik) sitting flush inside the notch */}
    <path d="M 29.5 20.5 L 32.5 19.5 V 35 H 29.5 Z" fill="#C49A6C" stroke="#F6E2C4" strokeOpacity="0.7" strokeWidth="0.75" />
  </svg>
);
