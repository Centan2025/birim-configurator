"use client";
import React from "react";
import { type V11CatalogGroup } from "../v11Constants";

export type KitchenSubFilterId = "all" | "base" | "wall" | "tall" | "corner";
export type WardrobeSubFilterId = "all" | "hinged" | "sliding" | "walkin" | "corner_open";
export type BathroomSubFilterId = "all" | "vanity" | "tall_mirror" | "laundry" | "accessible";
export type LivingSubFilterId = "all" | "tv_media" | "library_bar" | "entryway";
export type ContractSubFilterId = "all" | "hotel" | "office" | "retail_clinic";

export function renderPrimaryGroupVisualSvg(id: V11CatalogGroup["id"], active: boolean) {
  const stroke = active ? "#E8C089" : "#CBD5E1";
  const softFill = active ? "rgba(212,167,106,0.14)" : "rgba(255,255,255,0.04)";
  const accent = active ? "#FDE68A" : "#94A3B8";
  return (
    <svg viewBox="0 0 28 24" className="w-6 h-5 shrink-0" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {id === "wardrobe" && (
        <>
          <rect x="4.5" y="2.5" width="19" height="19" rx="2" fill={softFill} stroke={stroke} strokeWidth="1.45" />
          <line x1="14" y1="2.5" x2="14" y2="21.5" stroke={stroke} strokeWidth="1.3" />
          <line x1="11.6" y1="9.5" x2="11.6" y2="14" stroke={accent} strokeWidth="1.5" />
          <line x1="16.4" y1="9.5" x2="16.4" y2="14" stroke={accent} strokeWidth="1.5" />
        </>
      )}
      {id === "kitchen" && (
        <>
          <rect x="3" y="3" width="14" height="6" rx="1.2" fill={softFill} stroke={stroke} strokeWidth="1.35" />
          <line x1="10" y1="3" x2="10" y2="9" stroke={stroke} strokeWidth="1.15" />
          <rect x="18.8" y="3" width="6.2" height="18" rx="1.2" fill={softFill} stroke={stroke} strokeWidth="1.35" />
          <line x1="2.5" y1="12.8" x2="17.5" y2="12.8" stroke={accent} strokeWidth="1.6" />
          <rect x="3" y="13.5" width="14" height="7.5" rx="1.2" fill={softFill} stroke={stroke} strokeWidth="1.35" />
          <line x1="3" y1="17.3" x2="17" y2="17.3" stroke={stroke} strokeWidth="1.1" />
        </>
      )}
      {id === "bathroom" && (
        <>
          <rect x="7" y="2.5" width="14" height="7" rx="1.5" fill={softFill} stroke={stroke} strokeWidth="1.3" />
          <path d="M9 12.2h10a2 2 0 0 1-2 2.3h-6a2 2 0 0 1-2-2.3z" fill={softFill} stroke={accent} strokeWidth="1.35" />
          <rect x="4.5" y="14.5" width="19" height="6.5" rx="1.3" fill={softFill} stroke={stroke} strokeWidth="1.4" />
          <line x1="14" y1="14.5" x2="14" y2="21" stroke={stroke} strokeWidth="1.1" />
        </>
      )}
      {id === "living" && (
        <>
          <rect x="6.5" y="3" width="15" height="8.5" rx="1.4" fill={softFill} stroke={stroke} strokeWidth="1.4" />
          <line x1="12" y1="11.5" x2="16" y2="11.5" stroke={accent} strokeWidth="1.5" />
          <rect x="2.5" y="14.8" width="23" height="6" rx="1.3" fill={softFill} stroke={stroke} strokeWidth="1.4" />
          <line x1="10" y1="14.8" x2="10" y2="20.8" stroke={stroke} strokeWidth="1.15" />
          <line x1="18" y1="14.8" x2="18" y2="20.8" stroke={stroke} strokeWidth="1.15" />
        </>
      )}
      {id === "contract" && (
        <>
          <rect x="3.5" y="4" width="13" height="17" rx="1.4" fill={softFill} stroke={stroke} strokeWidth="1.4" />
          <line x1="6.5" y1="8" x2="13.5" y2="8" stroke={accent} strokeWidth="1.3" />
          <line x1="6.5" y1="12" x2="13.5" y2="12" stroke={stroke} strokeWidth="1.15" />
          <line x1="6.5" y1="16" x2="13.5" y2="16" stroke={stroke} strokeWidth="1.15" />
          <rect x="18" y="9" width="6.5" height="12" rx="1.2" fill={softFill} stroke={stroke} strokeWidth="1.35" />
          <line x1="19.5" y1="13" x2="23" y2="13" stroke={accent} strokeWidth="1.2" />
        </>
      )}
      {id === "objects" && (
        <>
          <rect x="3.5" y="3.5" width="9.5" height="17" rx="1.5" fill={softFill} stroke={stroke} strokeWidth="1.4" />
          <rect x="5.5" y="6.2" width="5.5" height="4" rx="0.7" stroke={accent} strokeWidth="1.15" />
          <ellipse cx="20" cy="12.8" rx="5.2" ry="2.2" fill={softFill} stroke={stroke} strokeWidth="1.35" />
          <line x1="17" y1="14.7" x2="16" y2="20.5" stroke={stroke} strokeWidth="1.35" />
          <line x1="23" y1="14.7" x2="24" y2="20.5" stroke={stroke} strokeWidth="1.35" />
        </>
      )}
    </svg>
  );
}

export function renderKitchenSubFilterSvg(kind: KitchenSubFilterId, active: boolean) {
  const stroke = active ? "#E8C089" : "#CBD5E1";
  const softFill = active ? "rgba(212,167,106,0.14)" : "rgba(255,255,255,0.04)";
  const muted = active ? "rgba(232,192,137,0.45)" : "rgba(148,163,184,0.45)";
  const accent = active ? "#FDE68A" : "#94A3B8";
  return (
    <svg viewBox="0 0 26 22" className="w-6 h-5 shrink-0" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {kind === "all" && (
        <>
          <rect x="2.5" y="2.5" width="12.5" height="5.5" rx="1" fill={softFill} stroke={stroke} strokeWidth="1.3" />
          <line x1="2" y1="11.5" x2="15.5" y2="11.5" stroke={accent} strokeWidth="1.5" />
          <rect x="2.5" y="12.2" width="12.5" height="7.3" rx="1" fill={softFill} stroke={stroke} strokeWidth="1.3" />
          <rect x="17" y="2.5" width="6.5" height="17" rx="1" fill={softFill} stroke={stroke} strokeWidth="1.3" />
        </>
      )}
      {kind === "base" && (
        <>
          <rect x="4" y="2.5" width="18" height="4.5" rx="1" stroke={muted} strokeWidth="1.1" strokeDasharray="2 2" />
          <line x1="3" y1="10.2" x2="23" y2="10.2" stroke={accent} strokeWidth="1.65" />
          <rect x="4" y="11" width="18" height="8.5" rx="1.1" fill={softFill} stroke={stroke} strokeWidth="1.35" />
          <line x1="13" y1="11" x2="13" y2="19.5" stroke={stroke} strokeWidth="1.15" />
        </>
      )}
      {kind === "wall" && (
        <>
          <rect x="4" y="2.5" width="18" height="8.5" rx="1.2" fill={softFill} stroke={stroke} strokeWidth="1.35" />
          <line x1="13" y1="2.5" x2="13" y2="11" stroke={stroke} strokeWidth="1.15" />
          <line x1="6" y1="13.2" x2="20" y2="13.2" stroke={accent} strokeWidth="1.5" />
          <line x1="3.5" y1="18.5" x2="22.5" y2="18.5" stroke={muted} strokeWidth="1.2" strokeDasharray="2.5 2" />
        </>
      )}
      {kind === "tall" && (
        <>
          <rect x="7" y="2" width="12" height="18" rx="1.3" fill={softFill} stroke={stroke} strokeWidth="1.35" />
          <rect x="9" y="7.5" width="8" height="4.5" rx="0.7" stroke={accent} strokeWidth="1.2" />
          <line x1="7" y1="14.5" x2="19" y2="14.5" stroke={stroke} strokeWidth="1.15" />
        </>
      )}
      {kind === "corner" && (
        <>
          <polygon points="4,11 11,4 22,4 22,14 14,14 9,19 4,19" fill={softFill} stroke={stroke} strokeWidth="1.35" />
          <polyline points="4,11 9,11 14,6 22,6" stroke={accent} strokeWidth="1.15" />
          <line x1="14" y1="6" x2="14" y2="14" stroke={stroke} strokeWidth="1.15" />
        </>
      )}
    </svg>
  );
}

export function renderWardrobeSubFilterSvg(kind: WardrobeSubFilterId, active: boolean) {
  const stroke = active ? "#E8C089" : "#CBD5E1";
  const softFill = active ? "rgba(212,167,106,0.14)" : "rgba(255,255,255,0.04)";
  const accent = active ? "#FDE68A" : "#94A3B8";
  return (
    <svg viewBox="0 0 26 20" className="w-6 h-5 shrink-0" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {kind === "all" && (
        <>
          <rect x="3" y="2" width="20" height="16" rx="1.6" fill={softFill} stroke={stroke} strokeWidth="1.35" />
          <line x1="9.6" y1="2" x2="9.6" y2="18" stroke={stroke} strokeWidth="1.15" />
          <line x1="16.4" y1="2" x2="16.4" y2="18" stroke={stroke} strokeWidth="1.15" />
        </>
      )}
      {kind === "hinged" && (
        <>
          <rect x="4.5" y="2" width="17" height="16" rx="1.6" fill={softFill} stroke={stroke} strokeWidth="1.35" />
          <line x1="13" y1="2" x2="13" y2="18" stroke={stroke} strokeWidth="1.2" />
          <line x1="10.8" y1="8.2" x2="10.8" y2="11.8" stroke={accent} strokeWidth="1.45" />
          <line x1="15.2" y1="8.2" x2="15.2" y2="11.8" stroke={accent} strokeWidth="1.45" />
        </>
      )}
      {kind === "sliding" && (
        <>
          <rect x="3" y="2" width="20" height="16" rx="1.6" fill={softFill} stroke={stroke} strokeWidth="1.35" />
          <line x1="13" y1="2" x2="13" y2="18" stroke={stroke} strokeWidth="1.15" />
          <path d="M6.2 10h3.6m-1.3-1.4L9.8 10l-1.3 1.4M19.8 10h-3.6m1.3-1.4L16.2 10l1.3 1.4" stroke={accent} strokeWidth="1.3" />
        </>
      )}
      {kind === "walkin" && (
        <>
          <rect x="4" y="2" width="18" height="16" rx="1.4" fill={softFill} stroke={stroke} strokeWidth="1.35" />
          <line x1="6" y1="6.2" x2="20" y2="6.2" stroke={accent} strokeWidth="1.4" />
          <line x1="6" y1="13" x2="20" y2="13" stroke={stroke} strokeWidth="1.15" />
          <line x1="13" y1="13" x2="13" y2="18" stroke={stroke} strokeWidth="1.1" />
        </>
      )}
      {kind === "corner_open" && (
        <>
          <polygon points="4,9 10,3 22,3 22,12 13,12 9,17 4,17" fill={softFill} stroke={stroke} strokeWidth="1.35" />
          <polyline points="4,9 9,9 13,5 22,5" stroke={accent} strokeWidth="1.15" />
        </>
      )}
    </svg>
  );
}
