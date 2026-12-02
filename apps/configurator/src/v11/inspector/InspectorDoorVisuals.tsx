"use client";

import React from "react";

function getMetalPalette(handleMaterialId?: string): {
  light: string;
  mid: string;
  dark: string;
  edge: string;
} {
  switch (handleMaterialId) {
    case "mat_handle_inox":
      return { light: "#F1F5F9", mid: "#CBD5E1", dark: "#64748B", edge: "#FFFFFF" };
    case "mat_handle_brass":
      return { light: "#F3D98B", mid: "#D4AF37", dark: "#8C6D1F", edge: "#FEF3C7" };
    case "mat_handle_anthracite":
      return { light: "#64748B", mid: "#475569", dark: "#1E293B", edge: "#94A3B8" };
    default:
      // Mat Siyah (studio rim-lit for crisp 3D legibility on dark cards)
      return { light: "#64748B", mid: "#2C3340", dark: "#151922", edge: "#94A3B8" };
  }
}

/**
 * 3D isometric oak door + active handle hero banner matching Birim's dark-glass studio design.
 */
export const ActiveHandleHeroBannerSvg: React.FC<{
  profileId: string;
  category: string;
  handleMaterialId?: string;
  pitchLabel?: string;
  projectionLabel?: string;
}> = ({ profileId, category, handleMaterialId, pitchLabel, projectionLabel }) => {
  const m = getMetalPalette(handleMaterialId);
  const pid = (profileId || "").toLowerCase();
  const cat = (category || "").toLowerCase();
  const isKnob = pid.includes("knob") || cat.includes("knob");
  const isVertGola = pid.includes("gola_vertical") || pid.includes("1020");
  const isGola = cat.includes("gola") || pid.includes("gola");
  const isJPull = cat.includes("j_pull") || pid.includes("j_pull") || pid.includes("bevel");
  const isPush = cat.includes("handleless") || pid.includes("push");
  const pitchTxt =
    pitchLabel ||
    (isKnob
      ? "Ø32 mm"
      : pid.includes("960") || pid.includes("long")
      ? "960 mm"
      : pid.includes("320")
      ? "320 mm"
      : isVertGola
      ? "Dikey Gola 1020"
      : isGola
      ? "Gola Kanal"
      : isJPull
      ? "45° J-Kulp"
      : isPush
      ? "Bas-Aç"
      : "160 mm");
  const projTxt =
    projectionLabel ||
    (isGola || isJPull || isPush ? "0 mm çıkıntı" : "32 mm çıkıntı");

  return (
    <svg viewBox="0 0 280 110" className="w-full h-[106px] block select-none rounded-xl" fill="none">
      <defs>
        <linearGradient id="ah_bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#263042" />
          <stop offset="100%" stopColor="#1A2230" />
        </linearGradient>
        <linearGradient id="ah_oak_top" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#DFB382" />
          <stop offset="100%" stopColor="#B88350" />
        </linearGradient>
        <linearGradient id="ah_oak_front" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C8935F" />
          <stop offset="100%" stopColor="#8F5D33" />
        </linearGradient>
        <linearGradient id="ah_oak_side" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#85562E" />
          <stop offset="100%" stopColor="#56351A" />
        </linearGradient>
        <marker id="ah_arr" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse">
          <path d="M 1 1.5 L 7 4 L 1 6.5 Z" fill="#E2E8F0" />
        </marker>
      </defs>

      <rect width="280" height="110" rx="12" fill="url(#ah_bg)" />

      {/* 3D Isometric Oak Door Slab */}
      {/* Left thickness edge */}
      <polygon points="48,54 70,66 70,110 48,110" fill="url(#ah_oak_side)" stroke="#4A2D15" strokeOpacity="0.6" strokeWidth="0.8" />
      {/* Top horizontal door edge */}
      <polygon points="48,54 176,0 202,12 70,66" fill="url(#ah_oak_top)" stroke="#F6E2C4" strokeOpacity="0.45" strokeWidth="0.8" />
      {/* Main front oak face */}
      <polygon points="70,66 202,12 202,110 70,110" fill="url(#ah_oak_front)" stroke="#4A2D15" strokeOpacity="0.5" strokeWidth="0.8" />
      {/* Subtle wood grain vertical streaks */}
      {[86, 104, 122, 144, 166, 184].map((x) => (
        <line key={x} x1={x} y1={Math.max(18, 66 - (x - 70) * 0.4)} x2={x} y2="110" stroke="#6E4422" strokeOpacity="0.28" strokeWidth="1.2" />
      ))}

      {/* Active Handle Geometry */}
      {isKnob ? (
        <g>
          {/* Knob stem + shadow */}
          <ellipse cx="144" cy="64" rx="13" ry="8" fill="#000" fillOpacity="0.34" />
          <ellipse cx="136" cy="56" rx="7" ry="11" fill={m.dark} />
          <ellipse cx="144" cy="59" rx="12" ry="15" fill={m.mid} stroke={m.edge} strokeOpacity="0.5" strokeWidth="0.9" />
          <ellipse cx="147" cy="58" rx="9.5" ry="12" fill={m.light} fillOpacity="0.35" />
        </g>
      ) : isVertGola ? (
        <g>
          {/* Vertical Aluminum Gola 1020 C-channel recessed along the vertical meeting edge */}
          <polygon points="128,42 146,35 146,110 128,110" fill={m.dark} stroke={m.edge} strokeOpacity="0.65" strokeWidth="0.95" />
          <line x1="128" y1="42" x2="128" y2="110" stroke="#38BDF8" strokeWidth="1.6" />
          <line x1="146" y1="35" x2="146" y2="110" stroke="#F59E0B" strokeWidth="1.4" />
        </g>
      ) : isGola ? (
        <g>
          {/* Recessed dark aluminum Gola C/L channel along top edge */}
          <polygon points="64,61 196,7 204,11 72,65" fill={m.dark} stroke={m.edge} strokeOpacity="0.5" strokeWidth="0.9" />
          <line x1="72" y1="65" x2="202" y2="12" stroke="#38BDF8" strokeWidth="1.5" />
        </g>
      ) : isJPull ? (
        <g>
          {/* Integrated 45-degree milled J-pull top groove */}
          <polygon points="72,65 198,13 198,25 72,77" fill="#6B4220" stroke="#38BDF8" strokeOpacity="0.65" strokeWidth="1" />
          <line x1="72" y1="77" x2="198" y2="25" stroke="#F6E2C4" strokeOpacity="0.55" strokeWidth="1" />
        </g>
      ) : isPush ? (
        <g>
          {/* Push-to-open minimalist magnetic touch indicator */}
          <circle cx="140" cy="62" r="14" stroke="#38BDF8" strokeOpacity="0.7" strokeWidth="1.2" strokeDasharray="3 2" />
          <circle cx="140" cy="62" r="5" fill="#38BDF8" fillOpacity="0.85" />
        </g>
      ) : (
        <g>
          {/* Drop shadow on oak face */}
          <polygon points="104,76 184,42 192,47 112,81" fill="#000" fillOpacity="0.32" />
          {/* Back standoff leg */}
          <polygon points="168,36 179,31 190,37 179,42" fill={m.dark} />
          <polygon points="179,42 190,37 190,46 179,51" fill={m.dark} />
          {/* Front standoff leg */}
          <polygon points="94,67 105,62 116,68 105,73" fill={m.dark} />
          <polygon points="94,67 105,73 105,82 94,76" fill={m.dark} />
          {/* Main bar top face */}
          <polygon points="94,67 179,31 190,37 105,73" fill={m.light} stroke={m.edge} strokeOpacity="0.45" strokeWidth="0.7" />
          {/* Main bar front face */}
          <polygon points="105,73 190,37 190,45 105,81" fill={m.mid} stroke={m.edge} strokeOpacity="0.35" strokeWidth="0.7" />
        </g>
      )}

      {/* Technical Dimension Callout 1: Pitch (e.g. 160 mm) */}
      <line x1="90" y1="53" x2="173" y2="18" stroke="#E2E8F0" strokeOpacity="0.85" strokeWidth="1" markerStart="url(#ah_arr)" markerEnd="url(#ah_arr)" />
      <g transform="translate(128, 30) rotate(-23)">
        <text x="0" y="0" fill="#F8FAFC" fontSize="9.5" fontWeight="700" fontFamily="ui-sans-serif, system-ui, sans-serif" textAnchor="middle">
          {pitchTxt}
        </text>
      </g>

      {/* Technical Dimension Callout 2: Projection (32 mm çıkıntı) */}
      <line x1="196" y1="36" x2="216" y2="36" stroke="#CBD5E1" strokeOpacity="0.65" strokeWidth="0.8" strokeDasharray="2 2" />
      <line x1="196" y1="48" x2="216" y2="48" stroke="#CBD5E1" strokeOpacity="0.65" strokeWidth="0.8" strokeDasharray="2 2" />
      <line x1="212" y1="36" x2="212" y2="48" stroke="#38BDF8" strokeWidth="1.2" />
      <text x="220" y="40" fill="#F1F5F9" fontSize="9.5" fontWeight="700" fontFamily="ui-sans-serif, system-ui, sans-serif">
        {projTxt.split(" ")[0]} {projTxt.split(" ")[1]}
      </text>
      <text x="220" y="51" fill="#94A3B8" fontSize="9" fontWeight="600" fontFamily="ui-sans-serif, system-ui, sans-serif">
        {projTxt.split(" ").slice(2).join(" ") || "çıkıntı"}
      </text>
    </svg>
  );
};

/**
 * 3D studio-lit handle product thumbnail for the 2-column dark-glass handle selector.
 */
export const HandleCard3DSvg: React.FC<{
  profileId: string;
  category: string;
  handleMaterialId?: string;
}> = ({ profileId, category, handleMaterialId }) => {
  const m = getMetalPalette(handleMaterialId);
  const pid = (profileId || "").toLowerCase();
  const cat = (category || "").toLowerCase();

  const isKnob = pid.includes("knob") || cat.includes("knob");
  const isCup = pid.includes("cup");
  const isBridge = pid.includes("bridge");
  const isEdge = pid.includes("edge_profile") || pid.includes("edge");
  const isRecessed = pid.includes("recessed_grip") || cat === "recessed_grip";
  const isLong = pid.includes("960") || pid.includes("1200") || pid.includes("long") || pid.includes("tall");
  const isWide = pid.includes("320") || pid.includes("256") || pid.includes("wide");
  const isGolaVert = pid.includes("gola_vertical");
  const isGola = cat.includes("gola") || pid.includes("gola");
  const isJPull = cat.includes("j_pull") || pid.includes("j_pull") || pid.includes("bevel") || pid.includes("overhang");
  const isPush = pid === "hnd_none" || cat.includes("handleless") || pid.includes("push");

  return (
    <svg viewBox="0 0 104 62" className="w-[88px] h-[54px] shrink-0 block select-none" fill="none">
      {isKnob ? (
        /* 1. Düğme Kulp (Ø32 mm): 3D pedestal mushroom knob with studio specular highlight */
        <g>
          <ellipse cx="52" cy="50" rx="18" ry="4.5" fill="#000" fillOpacity="0.34" />
          {/* Mounting base washer */}
          <ellipse cx="42" cy="36" rx="7" ry="10" fill={m.dark} stroke={m.edge} strokeOpacity="0.45" strokeWidth="0.8" />
          {/* Tapered cylindrical stem */}
          <path d="M 41 29 L 55 24 L 55 41 L 41 42 Z" fill={m.dark} stroke={m.edge} strokeOpacity="0.35" strokeWidth="0.7" />
          {/* Front thick disc rim */}
          <ellipse cx="57" cy="32" rx="14" ry="16" fill={m.dark} stroke={m.edge} strokeOpacity="0.55" strokeWidth="0.9" />
          {/* Front face */}
          <ellipse cx="59.5" cy="31.5" rx="12.5" ry="14.5" fill={m.mid} stroke={m.edge} strokeOpacity="0.65" strokeWidth="0.95" />
          {/* Crisp top-left bevel sheen */}
          <path d="M 52 20 A 11 13 0 0 1 68 23" stroke={m.edge} strokeOpacity="0.65" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      ) : isCup ? (
        /* 2. Çanak / Kupa Çekme Kulp (96 mm): Half-moon domed cup pull with bottom finger recess */
        <g>
          <ellipse cx="52" cy="48" rx="28" ry="5" fill="#000" fillOpacity="0.32" />
          {/* Outer mounting flange */}
          <path d="M 18 39 C 18 18, 86 18, 86 39 L 82 42 L 22 42 Z" fill={m.dark} stroke={m.edge} strokeOpacity="0.55" strokeWidth="0.9" />
          {/* Domed shell body */}
          <path d="M 24 39 C 24 21, 80 21, 80 39 Z" fill={m.mid} stroke={m.edge} strokeOpacity="0.65" strokeWidth="1" />
          {/* Specular arch highlight */}
          <path d="M 32 31 C 38 24, 66 24, 72 31" stroke={m.light} strokeOpacity="0.7" strokeWidth="1.4" strokeLinecap="round" />
          {/* Dark bottom finger grip shadow */}
          <ellipse cx="52" cy="40" rx="23" ry="3.5" fill="#090D16" stroke={m.edge} strokeOpacity="0.35" strokeWidth="0.7" />
          {/* Two side screw heads */}
          <circle cx="22.5" cy="37.5" r="1.6" fill={m.light} />
          <circle cx="81.5" cy="37.5" r="1.6" fill={m.light} />
        </g>
      ) : isBridge ? (
        /* 3. Modern Köprü Çekme Kulp (128 mm): Sleek one-piece U-bridge pull with clear open arch underneath */
        <g>
          <ellipse cx="52" cy="50" rx="30" ry="4" fill="#000" fillOpacity="0.32" />
          {/* Back/side 3D thickness of U-bridge */}
          <path
            d="M 22 44 L 22 28 Q 22 22 29 22 L 75 22 Q 82 22 82 28 L 82 44 L 74 44 L 74 30 Q 74 28 71 28 L 33 28 Q 30 28 30 30 L 30 44 Z"
            fill={m.dark}
            stroke={m.edge}
            strokeOpacity="0.5"
            strokeWidth="0.85"
            transform="translate(3,-3)"
          />
          {/* Front face of sleek U-bridge */}
          <path
            d="M 22 44 L 22 28 Q 22 22 29 22 L 75 22 Q 82 22 82 28 L 82 44 L 74 44 L 74 30 Q 74 28 71 28 L 33 28 Q 30 28 30 30 L 30 44 Z"
            fill={m.mid}
            stroke={m.edge}
            strokeOpacity="0.7"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          {/* Top bridge highlight */}
          <line x1="28" y1="22.5" x2="76" y2="22.5" stroke={m.light} strokeWidth="1.4" strokeLinecap="round" />
        </g>
      ) : isEdge ? (
        /* 4. Kenar Geçme Alüminyum Profil: Slim L-lip aluminum tab wrapped over top edge of door */
        <g>
          {/* Mini oak door top edge context so user immediately sees it's an edge-mount lip profile */}
          <polygon points="16,32 82,20 92,25 26,37" fill="#C79660" stroke="#4A3018" strokeOpacity="0.5" strokeWidth="0.7" />
          <polygon points="26,37 92,25 92,52 26,56" fill="#9A6B3E" fillOpacity="0.78" stroke="#4A3018" strokeOpacity="0.45" strokeWidth="0.7" />
          {/* Top wrap-over aluminum flange */}
          <polygon points="24,29.5 76,20 84,24 32,33.5" fill={m.light} stroke={m.edge} strokeOpacity="0.75" strokeWidth="0.85" />
          {/* Curved front finger-pull lip protruding outward */}
          <polygon points="32,33.5 84,24 84,33 32,42.5" fill={m.mid} stroke={m.edge} strokeOpacity="0.7" strokeWidth="0.9" />
          <line x1="33" y1="42" x2="83" y2="32.8" stroke="#38BDF8" strokeOpacity="0.7" strokeWidth="1" />
        </g>
      ) : isRecessed ? (
        /* 5. Gömme Sürgü Kulpu: Flush recessed rectangular pocket pull */
        <g>
          <rect x="33" y="8" width="38" height="46" rx="4" fill={m.mid} stroke={m.edge} strokeOpacity="0.75" strokeWidth="1.1" />
          <rect x="39" y="14" width="26" height="34" rx="2.5" fill="#0B0F17" stroke={m.light} strokeOpacity="0.55" strokeWidth="0.9" />
          <line x1="41" y1="16" x2="41" y2="46" stroke={m.edge} strokeOpacity="0.4" strokeWidth="1.2" />
        </g>
      ) : isLong ? (
        /* 6. Uzun Dikey Kulp (960 mm): Tall vertical wardrobe bar with visible top & bottom standoffs */
        <g>
          {/* Mounting standoff feet (top & bottom, clearly visible in 3/4 view) */}
          <polygon points="44,10 53,10 53,14 44,14" fill={m.light} stroke={m.edge} strokeOpacity="0.65" strokeWidth="0.75" />
          <polygon points="44,48 53,48 53,52 44,52" fill={m.light} stroke={m.edge} strokeOpacity="0.65" strokeWidth="0.75" />
          {/* Vertical shadow on door behind */}
          <line x1="44" y1="7" x2="44" y2="55" stroke="#000" strokeOpacity="0.35" strokeWidth="2.5" />
          {/* Tall sleek vertical front bar */}
          <rect x="52" y="6" width="6.5" height="50" rx="1.6" fill={m.mid} stroke={m.edge} strokeOpacity="0.75" strokeWidth="0.95" />
          <rect x="53.2" y="7.5" width="1.8" height="47" rx="0.9" fill={m.light} fillOpacity="0.85" />
        </g>
      ) : isWide ? (
        /* 7. Geniş Çekmece Kulpu (320 mm): Extra-wide sleek pull with 2 clearly visible standoff legs + open gap */
        <g>
          <ellipse cx="52" cy="50" rx="38" ry="4" fill="#000" fillOpacity="0.3" />
          {/* Left & Right clearly visible standoff legs */}
          <rect x="19" y="31" width="5.5" height="14" rx="1" fill={m.dark} stroke={m.edge} strokeOpacity="0.65" strokeWidth="0.85" />
          <rect x="79.5" y="31" width="5.5" height="14" rx="1" fill={m.dark} stroke={m.edge} strokeOpacity="0.65" strokeWidth="0.85" />
          {/* Wide top horizontal bar face */}
          <polygon points="12,27 92,27 89,23 15,23" fill={m.light} stroke={m.edge} strokeOpacity="0.65" strokeWidth="0.8" />
          {/* Wide front horizontal bar face */}
          <rect x="12" y="27" width="80" height="6" rx="1.2" fill={m.mid} stroke={m.edge} strokeOpacity="0.75" strokeWidth="0.9" />
        </g>
      ) : isGolaVert ? (
        /* 8. Dikey Alüminyum Gola (1020): Vertical extruded C-channel */
        <g>
          <polygon points="36,8 52,8 52,54 36,54" fill={m.dark} stroke={m.edge} strokeOpacity="0.65" strokeWidth="0.9" />
          <polygon points="52,8 66,13 66,49 52,54" fill={m.mid} stroke={m.edge} strokeOpacity="0.65" strokeWidth="0.9" />
          <line x1="52" y1="8" x2="52" y2="54" stroke="#38BDF8" strokeWidth="1.5" />
        </g>
      ) : profileId === "hnd_gola_c_drawer" ? (
        /* 9a. Alüminyum Gola C-Profil (İki çekmece arası C-kanal kesiti) */
        <g>
          {/* Upper drawer front */}
          <rect x="52" y="5" width="14" height="16" rx="1.5" fill="#C4925D" stroke="#F6E2C4" strokeOpacity="0.45" strokeWidth="0.8" />
          {/* Lower drawer front */}
          <rect x="52" y="40" width="14" height="17" rx="1.5" fill="#C4925D" stroke="#F6E2C4" strokeOpacity="0.45" strokeWidth="0.8" />
          {/* Carcass divider behind */}
          <rect x="16" y="18" width="20" height="25" rx="1" fill="#334155" stroke="#64748B" strokeOpacity="0.5" strokeWidth="0.7" />
          {/* Aluminum C-Profile channel */}
          <path d="M 55 22 L 42 22 L 42 39 L 55 39" fill="none" stroke="#F59E0B" strokeWidth="3.2" strokeLinejoin="round" />
          {/* Finger entry arrow */}
          <path d="M 84 30.5 L 62 30.5 M 67 26.5 L 62 30.5 L 67 34.5" fill="none" stroke="#38BDF8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ) : profileId === "hnd_gola_melamine_box" ? (
        /* 9b. Melamin / Ahşap Gola Kutusu (60x38 — metal profilsiz 2 parçalı ahşap kutu) */
        <g>
          {/* Countertop */}
          <rect x="14" y="6" width="60" height="8" rx="1.5" fill="#CBD5E1" stroke="#94A3B8" strokeWidth="0.7" />
          {/* 2-Piece Wood/Melamine Recessed Box */}
          <rect x="34" y="14" width="9" height="24" fill="#B48352" stroke="#FDE68A" strokeOpacity="0.6" strokeWidth="0.8" />
          <rect x="34" y="30" width="22" height="8" fill="#9A6B3E" stroke="#FDE68A" strokeOpacity="0.6" strokeWidth="0.8" />
          {/* Oak Door below */}
          <rect x="54" y="29" width="14" height="28" rx="1.5" fill="#C4925D" stroke="#F6E2C4" strokeOpacity="0.5" strokeWidth="0.85" />
          {/* Finger entry arrow */}
          <path d="M 86 21 L 64 21 M 69 17.5 L 64 21 L 69 24.5" fill="none" stroke="#38BDF8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ) : profileId === "hnd_gola_moulded_box" ? (
        /* 9c. Tek Parça Şekillendirilmiş Gömme Kutu (60x25 kavisli kalıp kanal) */
        <g>
          {/* Countertop */}
          <rect x="14" y="6" width="60" height="8" rx="1.5" fill="#CBD5E1" stroke="#94A3B8" strokeWidth="0.7" />
          {/* Moulded curved J/U trough */}
          <path d="M 38 14 L 38 28 Q 38 35 46 35 L 54 35" fill="none" stroke="#94A3B8" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 38 14 L 38 28 Q 38 35 46 35 L 54 35" fill="none" stroke="#E2E8F0" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          {/* Oak Door below */}
          <rect x="54" y="29" width="14" height="28" rx="1.5" fill="#C4925D" stroke="#F6E2C4" strokeOpacity="0.5" strokeWidth="0.85" />
          {/* Finger entry arrow */}
          <path d="M 86 21 L 64 21 M 69 17.5 L 64 21 L 69 24.5" fill="none" stroke="#38BDF8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ) : profileId === "hnd_bevel_30_backing" ? (
        /* 9d. 30°/45° Pahlı Kapak + Arka Kapama Bandı */
        <g>
          {/* Countertop */}
          <rect x="14" y="6" width="60" height="8" rx="1.5" fill="#CBD5E1" stroke="#94A3B8" strokeWidth="0.7" />
          {/* Matching wood rear backing strip */}
          <rect x="38" y="14" width="8" height="24" fill="#9A6B3E" stroke="#FDE68A" strokeOpacity="0.55" strokeWidth="0.75" />
          {/* 45° Beveled Oak Door */}
          <polygon points="52,24 66,34 66,57 52,57" fill="#C4925D" stroke="#F6E2C4" strokeOpacity="0.6" strokeWidth="0.85" />
          <line x1="52" y1="24" x2="66" y2="34" stroke="#FBBF24" strokeWidth="1.8" />
          <text x="72" y="23" fill="#FDE68A" fontSize="8.5" fontWeight="700" fontFamily="monospace">45°</text>
          {/* Finger entry arrow */}
          <path d="M 88 29 L 68 29 M 72 26 L 68 29 L 72 32" fill="none" stroke="#38BDF8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ) : profileId === "hnd_gola_wall_268" ? (
        /* 9e. Üst Dolap Altı Gola 268 (+ LED Kanalı) */
        <g>
          {/* Wall cabinet bottom panel */}
          <rect x="14" y="34" width="38" height="9" rx="1" fill="#94A3B8" stroke="#CBD5E1" strokeOpacity="0.5" strokeWidth="0.7" />
          {/* Recessed 268 aluminum channel + warm LED glow */}
          <path d="M 48 34 L 48 43 L 36 43 L 36 37" fill="none" stroke="#F59E0B" strokeWidth="2.4" strokeLinejoin="round" />
          <rect x="38" y="39.5" width="7" height="2.8" rx="1" fill="#FDE047" />
          {/* Oak Door hanging down */}
          <rect x="54" y="8" width="14" height="42" rx="1.5" fill="#C4925D" stroke="#F6E2C4" strokeOpacity="0.5" strokeWidth="0.85" />
          {/* Upward finger entry arrow */}
          <path d="M 46 57 L 46 47 M 42.5 51 L 46 47 L 49.5 51" fill="none" stroke="#38BDF8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ) : profileId === "hnd_overhang_recessed_lip" ? (
        /* 9f. Sarkık Kapak / Gömme Ters Dudak */
        <g>
          {/* Cabinet bottom board */}
          <rect x="14" y="32" width="40" height="9" rx="1" fill="#94A3B8" stroke="#CBD5E1" strokeOpacity="0.5" strokeWidth="0.7" />
          {/* Overhanging oak door extending 14px below bottom board */}
          <rect x="54" y="8" width="14" height="46" rx="1.5" fill="#C4925D" stroke="#F6E2C4" strokeOpacity="0.55" strokeWidth="0.85" />
          <line x1="54" y1="41" x2="54" y2="54" stroke="#FBBF24" strokeWidth="1.8" />
          {/* Upward finger entry arrow behind overhang */}
          <path d="M 44 56 L 44 45 M 40.5 49 L 44 45 L 47.5 49" fill="none" stroke="#38BDF8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ) : isGola ? (
        /* 9g. Alüminyum Gola L-Profil (Tezgâh Altı 49x26 L-kanal kesiti) */
        <g>
          {/* Countertop */}
          <rect x="14" y="6" width="60" height="8" rx="1.5" fill="#CBD5E1" stroke="#94A3B8" strokeWidth="0.7" />
          {/* Aluminum L-Profile under countertop */}
          <path d="M 55 14 L 41 14 L 41 33 L 52 33" fill="none" stroke="#F59E0B" strokeWidth="3.2" strokeLinejoin="round" />
          {/* Oak Door below */}
          <rect x="54" y="29" width="14" height="28" rx="1.5" fill="#C4925D" stroke="#F6E2C4" strokeOpacity="0.5" strokeWidth="0.85" />
          {/* Finger entry arrow */}
          <path d="M 86 21 L 64 21 M 69 17.5 L 64 21 L 69 24.5" fill="none" stroke="#38BDF8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ) : isJPull ? (
        /* 10. CNC J-Kulp (22 mm kapak içine oyulmuş J-kanal kesiti) */
        <g>
          {/* Countertop */}
          <rect x="14" y="6" width="60" height="8" rx="1.5" fill="#CBD5E1" stroke="#94A3B8" strokeWidth="0.7" />
          {/* Thick 22mm oak door with curved CNC J-pocket at top */}
          <path
            d="M 46 16 L 52 16 L 52 24 Q 52 29 58 29 L 66 24 L 66 57 L 46 57 Z"
            fill="#C4925D"
            stroke="#F6E2C4"
            strokeOpacity="0.6"
            strokeWidth="0.9"
          />
          <path d="M 52 16 L 52 24 Q 52 29 58 29 L 66 24" fill="none" stroke="#FBBF24" strokeWidth="1.8" />
          {/* Finger entry arrow into J-groove */}
          <path d="M 86 21 L 66 21 M 70 17.5 L 66 21 L 70 24.5" fill="none" stroke="#38BDF8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ) : isPush ? (
        /* 11. Bas-Aç (TIP-ON): Minimalist door corner + magnetic touch-push indicator */
        <g>
          <rect x="22" y="11" width="60" height="40" rx="4" fill="#263143" stroke="#94A3B8" strokeOpacity="0.55" strokeWidth="1" />
          <circle cx="52" cy="31" r="11" stroke="#38BDF8" strokeOpacity="0.7" strokeWidth="1.2" strokeDasharray="3 2.5" />
          <circle cx="52" cy="31" r="4.5" fill="#38BDF8" />
        </g>
      ) : (
        /* 12. Standart Çekme / Çubuk Kulp (160 mm / K019): Classic T-Bar pull with 2 clearly visible standoff legs & end overhangs */
        <g>
          <ellipse cx="52" cy="50" rx="28" ry="4" fill="#000" fillOpacity="0.32" />
          {/* Two clearly visible standoff posts */}
          <rect x="30" y="30" width="5.5" height="15" rx="1" fill={m.dark} stroke={m.edge} strokeOpacity="0.65" strokeWidth="0.85" />
          <rect x="68.5" y="30" width="5.5" height="15" rx="1" fill={m.dark} stroke={m.edge} strokeOpacity="0.65" strokeWidth="0.85" />
          {/* T-bar top surface with slight end overhangs */}
          <polygon points="20,25 84,25 81,21 23,21" fill={m.light} stroke={m.edge} strokeOpacity="0.65" strokeWidth="0.8" />
          {/* T-bar front cylinder/bar face */}
          <rect x="20" y="25" width="64" height="6.5" rx="1.4" fill={m.mid} stroke={m.edge} strokeOpacity="0.75" strokeWidth="0.95" />
        </g>
      )}
    </svg>
  );
};

/**
 * Architectural front-elevation diagram for Blind Filler (Kör Klapa) & Wall Scribe (Duvar Tıraş Payı).
 */
export const BlindFillerElevationSvg: React.FC<{
  leftFillerMm: number;
  rightFillerMm: number;
  leftScribeMm: number;
  rightScribeMm: number;
}> = ({ leftFillerMm, rightFillerMm, leftScribeMm, rightScribeMm }) => (
  <svg viewBox="0 0 280 124" className="w-full h-[116px] block select-none rounded-xl" fill="none">
    <defs>
      <pattern id="bf_hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="5" stroke="#94A3B8" strokeOpacity="0.55" strokeWidth="1.2" />
      </pattern>
      <linearGradient id="bf_panel" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#1E3A5F" stopOpacity="0.45" />
        <stop offset="100%" stopColor="#0F172A" stopOpacity="0.65" />
      </linearGradient>
    </defs>

    <rect width="280" height="124" rx="12" fill="#1C2433" stroke="#FFFFFF" strokeOpacity="0.10" strokeWidth="1" />

    {/* Left Blind Filler Zone */}
    <rect
      x="14"
      y="14"
      width="50"
      height="86"
      rx="2"
      fill="url(#bf_panel)"
      stroke="#38BDF8"
      strokeOpacity={leftFillerMm > 0 ? "0.95" : "0.6"}
      strokeWidth={leftFillerMm > 0 ? "1.6" : "1.1"}
    />
    <text x="39" y="46" fill="#E2E8F0" fontSize="8.8" fontWeight="600" textAnchor="middle">Sol</text>
    <text x="39" y="57" fill="#E2E8F0" fontSize="8.8" fontWeight="600" textAnchor="middle">Kör</text>
    <text x="39" y="68" fill="#E2E8F0" fontSize="8.8" fontWeight="600" textAnchor="middle">Klapa:</text>
    <text x="39" y="80" fill={leftFillerMm > 0 ? "#38BDF8" : "#CBD5E1"} fontSize="9.5" fontWeight="700" fontFamily="ui-monospace, monospace" textAnchor="middle">
      {leftFillerMm} mm
    </text>

    {/* Left Wall Scribe Hatched Strip */}
    <rect
      x="68"
      y="14"
      width="11"
      height="86"
      fill="url(#bf_hatch)"
      stroke={leftScribeMm > 0 ? "#38BDF8" : "#94A3B8"}
      strokeOpacity={leftScribeMm > 0 ? "0.9" : "0.55"}
      strokeWidth="1"
    />

    {/* Center Wardrobe Carcass & Doors Elevation */}
    <rect x="82" y="16" width="116" height="82" fill="#2A3446" stroke="#CBD5E1" strokeOpacity="0.65" strokeWidth="1.1" />
    <line x1="112" y1="16" x2="112" y2="98" stroke="#94A3B8" strokeOpacity="0.55" strokeWidth="0.9" />
    <line x1="140" y1="16" x2="140" y2="98" stroke="#CBD5E1" strokeOpacity="0.7" strokeWidth="1" />
    <line x1="168" y1="16" x2="168" y2="98" stroke="#94A3B8" strokeOpacity="0.55" strokeWidth="0.9" />
    <rect x="108" y="54" width="2" height="26" rx="1" fill="#CBD5E1" fillOpacity="0.75" />
    <rect x="170" y="54" width="2" height="26" rx="1" fill="#CBD5E1" fillOpacity="0.75" />
    <line x1="82" y1="93" x2="198" y2="93" stroke="#94A3B8" strokeOpacity="0.6" strokeWidth="0.9" />

    {/* Right Wall Scribe Hatched Strip */}
    <rect
      x="201"
      y="14"
      width="11"
      height="86"
      fill="url(#bf_hatch)"
      stroke={rightScribeMm > 0 ? "#38BDF8" : "#94A3B8"}
      strokeOpacity={rightScribeMm > 0 ? "0.9" : "0.55"}
      strokeWidth="1"
    />

    {/* Right Blind Filler Zone */}
    <rect
      x="216"
      y="14"
      width="50"
      height="86"
      rx="2"
      fill="url(#bf_panel)"
      stroke="#38BDF8"
      strokeOpacity={rightFillerMm > 0 ? "0.95" : "0.6"}
      strokeWidth={rightFillerMm > 0 ? "1.6" : "1.1"}
    />
    <text x="241" y="46" fill="#E2E8F0" fontSize="8.8" fontWeight="600" textAnchor="middle">Sağ</text>
    <text x="241" y="57" fill="#E2E8F0" fontSize="8.8" fontWeight="600" textAnchor="middle">Kör</text>
    <text x="241" y="68" fill="#E2E8F0" fontSize="8.8" fontWeight="600" textAnchor="middle">Klapa:</text>
    <text x="241" y="80" fill={rightFillerMm > 0 ? "#38BDF8" : "#CBD5E1"} fontSize="9.5" fontWeight="700" fontFamily="ui-monospace, monospace" textAnchor="middle">
      {rightFillerMm} mm
    </text>

    {/* Bottom Scribe Labels */}
    <text x="58" y="114" fill={leftScribeMm > 0 ? "#38BDF8" : "#94A3B8"} fontSize="8.5" fontWeight="600" textAnchor="middle">
      Duvar Tıraş Payı{leftScribeMm > 0 ? ` (${leftScribeMm})` : ""}
    </text>
    <text x="222" y="114" fill={rightScribeMm > 0 ? "#38BDF8" : "#94A3B8"} fontSize="8.5" fontWeight="600" textAnchor="middle">
      Duvar Tıraş Payı{rightScribeMm > 0 ? ` (${rightScribeMm})` : ""}
    </text>
  </svg>
);
