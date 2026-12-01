"use client";

import React from "react";

/**
 * Architectural 3D isometric drawer runner & box system illustrations
 * matching the Birim dark-glass studio design language.
 */
export const DrawerSystemVisualSvg: React.FC<{
  kind: "metal_box_legrabox" | "metal_box_tandembox" | "wooden_undermount";
}> = ({ kind }) => (
  <svg viewBox="0 0 84 62" className="w-[70px] h-[52px] shrink-0 block select-none" fill="none">
    <defs>
      <linearGradient id="ds_oak" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#DEB482" />
        <stop offset="100%" stopColor="#A67648" />
      </linearGradient>
      <linearGradient id="ds_oak_dark" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#9A6D42" />
        <stop offset="100%" stopColor="#6D4826" />
      </linearGradient>
      <linearGradient id="ds_anthracite" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#525E72" />
        <stop offset="100%" stopColor="#2B3342" />
      </linearGradient>
      <linearGradient id="ds_steel" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#CBD5E1" />
        <stop offset="50%" stopColor="#F1F5F9" />
        <stop offset="100%" stopColor="#94A3B8" />
      </linearGradient>
    </defs>

    {kind === "metal_box_legrabox" && (
      <g>
        {/* Back metal wall */}
        <polygon points="16,22 42,10 68,20 42,32" fill="#2A3342" stroke="#64748B" strokeWidth="0.7" />
        {/* Bottom floor */}
        <polygon points="16,38 42,26 68,36 42,48" fill="#1F2735" stroke="#475569" strokeWidth="0.7" />
        {/* Ultra-slim straight anthracite metal right side wall */}
        <polygon points="42,32 68,20 68,36 42,48" fill="url(#ds_anthracite)" stroke="#94A3B8" strokeOpacity="0.65" strokeWidth="0.8" />
        {/* Metallic runner rail strip */}
        <polygon points="44,44 68,33 68,37 44,48" fill="url(#ds_steel)" />
        {/* Oak drawer front */}
        <polygon points="14,22 42,33 42,51 14,40" fill="url(#ds_oak)" stroke="#F6E2C4" strokeOpacity="0.55" strokeWidth="0.8" />
      </g>
    )}

    {kind === "metal_box_tandembox" && (
      <g>
        {/* Back wall */}
        <polygon points="16,22 42,10 68,20 42,32" fill="#8C6239" stroke="#C89B6C" strokeOpacity="0.5" strokeWidth="0.7" />
        {/* Warm oak floor */}
        <polygon points="16,38 42,26 68,36 42,48" fill="#B58454" stroke="#6D4826" strokeWidth="0.7" />
        {/* Brushed steel rounded-top Tandembox side wall */}
        <polygon points="42,32 68,20 68,36 42,48" fill="url(#ds_steel)" stroke="#64748B" strokeWidth="0.8" />
        {/* Side runner groove */}
        <line x1="45" y1="42" x2="66" y2="32" stroke="#475569" strokeWidth="1.2" />
        {/* Oak front with inner bevel */}
        <polygon points="14,22 42,33 42,51 14,40" fill="url(#ds_oak)" stroke="#F6E2C4" strokeOpacity="0.55" strokeWidth="0.8" />
        <path d="M 24 27 L 31 30 L 31 33 L 24 30 Z" fill="#6D4826" fillOpacity="0.65" />
      </g>
    )}

    {kind === "wooden_undermount" && (
      <g>
        {/* Translucent architectural wireframe box highlighting concealed undermount Movento runners */}
        <polygon points="16,20 42,9 68,19 42,30" fill="#38BDF8" fillOpacity="0.08" stroke="#94A3B8" strokeOpacity="0.55" strokeWidth="0.8" />
        <polygon points="16,20 42,30 42,48 16,38" fill="#38BDF8" fillOpacity="0.10" stroke="#CBD5E1" strokeOpacity="0.65" strokeWidth="0.85" />
        <polygon points="42,30 68,19 68,37 42,48" fill="#1E293B" fillOpacity="0.45" stroke="#94A3B8" strokeOpacity="0.6" strokeWidth="0.85" />
        {/* Left concealed telescopic undermount Movento slide (highlighted bright silver + cyan) */}
        <polygon points="18,35 42,24 45,25.5 21,36.5" fill="url(#ds_steel)" stroke="#38BDF8" strokeWidth="0.7" />
        {/* Right concealed telescopic undermount Movento slide */}
        <polygon points="42,45 66,34 69,35.5 45,46.5" fill="url(#ds_steel)" stroke="#38BDF8" strokeWidth="0.75" />
        {/* Synchronization locking clip */}
        <circle cx="44" cy="45.5" r="2" fill="#38BDF8" />
      </g>
    )}
  </svg>
);

/**
 * Glowing architectural cabinet LED placement cards matching Birim dark-glass style.
 */
export const LedPlacementVisualSvg: React.FC<{
  kind: "led_profile" | "led_vertical_strip" | "led_rod_strip" | "full_showcase";
  active?: boolean;
}> = ({ kind, active = false }) => (
  <svg viewBox="0 0 88 58" className="w-[74px] h-[48px] shrink-0 block select-none" fill="none">
    <defs>
      <linearGradient id="led_glow_down" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FDE68A" stopOpacity={active ? "0.78" : "0.52"} />
        <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="led_glow_right" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#FDE68A" stopOpacity={active ? "0.82" : "0.55"} />
        <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="led_glow_left" x1="1" y1="0" x2="0" y2="0">
        <stop offset="0%" stopColor="#FDE68A" stopOpacity={active ? "0.82" : "0.55"} />
        <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
      </linearGradient>
    </defs>

    {kind === "led_profile" && (
      <g>
        <rect x="16" y="7" width="56" height="44" rx="2.5" fill="#1C2432" stroke="#94A3B8" strokeOpacity="0.55" strokeWidth="1.1" />
        {/* Top shelf + mid shelf */}
        <rect x="18" y="10" width="52" height="3" fill="#B8895A" />
        <rect x="18" y="29" width="52" height="3" fill="#B8895A" />
        {/* Warm LED strips under top & mid shelf */}
        <rect x="20" y="13" width="48" height="2" rx="1" fill="#FEF3C7" />
        <polygon points="20,15 68,15 64,28 24,28" fill="url(#led_glow_down)" />
        <rect x="20" y="32" width="48" height="2" rx="1" fill="#FEF3C7" />
        <polygon points="20,34 68,34 64,48 24,48" fill="url(#led_glow_down)" />
      </g>
    )}

    {kind === "led_vertical_strip" && (
      <g>
        <rect x="18" y="7" width="52" height="44" rx="2.5" fill="#1C2432" stroke="#94A3B8" strokeOpacity="0.55" strokeWidth="1.1" />
        {/* Left & right vertical recessed LED channels */}
        <rect x="20.5" y="10" width="2.5" height="38" rx="1.2" fill="#FEF3C7" />
        <rect x="23" y="10" width="16" height="38" fill="url(#led_glow_right)" />
        <rect x="65" y="10" width="2.5" height="38" rx="1.2" fill="#FEF3C7" />
        <rect x="49" y="10" width="16" height="38" fill="url(#led_glow_left)" />
      </g>
    )}

    {kind === "led_rod_strip" && (
      <g>
        <rect x="16" y="7" width="56" height="44" rx="2.5" fill="#1C2432" stroke="#94A3B8" strokeOpacity="0.45" strokeWidth="1" />
        {/* Glowing hanging rod */}
        <rect x="18" y="16" width="52" height="3.2" rx="1.6" fill="#FEF3C7" />
        <polygon points="20,19.2 68,19.2 71,48 17,48" fill="url(#led_glow_down)" />
        {/* Hanger silhouette */}
        <path d="M 44 19.5 C 44 22 46.5 23 44 25 L 28 38 H 60 L 44 25" stroke="#F8FAFC" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
      </g>
    )}

    {kind === "full_showcase" && (
      <g>
        <rect x="16" y="7" width="56" height="44" rx="2.5" fill="#1C2432" stroke="#FDE68A" strokeOpacity="0.65" strokeWidth="1.2" />
        {/* Full top + vertical perimeter showcase glow */}
        <rect x="19" y="9.5" width="50" height="2.2" rx="1" fill="#FEF3C7" />
        <polygon points="19,11.7 69,11.7 67,38 21,38" fill="url(#led_glow_down)" />
        <rect x="18.5" y="10" width="2" height="38" rx="1" fill="#FEF3C7" />
        <rect x="20.5" y="10" width="13" height="38" fill="url(#led_glow_right)" />
        <rect x="67.5" y="10" width="2" height="38" rx="1" fill="#FEF3C7" />
        <rect x="54.5" y="10" width="13" height="38" fill="url(#led_glow_left)" />
        {/* Subtle glass center divider */}
        <line x1="44" y1="10" x2="44" y2="49" stroke="#E2E8F0" strokeOpacity="0.4" strokeWidth="0.9" />
      </g>
    )}
  </svg>
);
