"use client";
import { NumericInput } from "../../components/ui/NumericInput";

import React from "react";
import { Check, ChevronDown, AlertCircle, Info, Sparkles } from "lucide-react";
import { useConfiguratorStore } from "../../store/useConfiguratorStore";

// ---------------------------------------------------------------------------
// 1. OFFICIAL BİRİM® BRAND LOGO (Authentic B1R1M® Geometric Wordmark from birim-store)
// ---------------------------------------------------------------------------
export const BirimLogo: React.FC<{ className?: string; dark?: boolean }> = ({
  className = "h-5 w-auto",
  dark = false,
}) => (
  <svg
    viewBox="0 0 256 48"
    className={`shrink-0 overflow-visible ${dark ? "text-white" : "text-[#141413]"} ${className}`}
    aria-label="BİRİM Logo"
    role="img"
  >
    <path
      fill="currentColor"
      d="M2 15 L15 6 H46 C54 6 59 10 59 16 C59 20 56 23 51 24.5 C57 26 60 29.5 60 35 C60 41.5 54.5 45 46 45 H2 Z M16 15 V21 H41 C43.5 21 45 19.8 45 18 C45 16.2 43.5 15 41 15 Z M16 29 V36 H42 C44.5 36 46 34.6 46 32.5 C46 30.4 44.5 29 42 29 Z"
    />
    <path fill="currentColor" d="M65 15 L79 6 V45 H65 V28 H73 V23.5 H65 Z" />
    <path
      fill="currentColor"
      d="M84 15 L98 6 H129 C137.5 6 143 10.5 143 17.5 C143 23 139.5 26.5 133.5 28 C138.5 29.2 141.5 32.5 142.5 38 L143.5 45 H128.5 L127.5 37.5 C126.8 33.5 124.5 32 119.5 32 H99 V45 H84 Z M99 15 V23 H123.5 C126.5 23 128.5 21.3 128.5 19 C128.5 16.7 126.5 15 123.5 15 Z"
    />
    <path fill="currentColor" d="M148 15 L162 6 V45 H148 V28 H156 V23.5 H148 Z" />
    <path
      fill="currentColor"
      d="M167 15 L181 6 H188 L201.5 26 L215 6 H229 V45 H215 V23 L201.5 42 H199.5 L181 23 V45 H167 Z"
    />
    <circle cx="241" cy="10" r="5.2" fill="none" stroke="currentColor" strokeWidth="1.35" />
    <text
      x="241"
      y="12.4"
      textAnchor="middle"
      fill="currentColor"
      fontSize="6.8"
      fontWeight="800"
      fontFamily="sans-serif"
    >
      R
    </text>
  </svg>
);

export const V3BrandBadge: React.FC<{ subtitle?: string; dark?: boolean }> = ({
  subtitle = "V6.6",
  dark = false,
}) => {
  const tenantProfile = useConfiguratorStore((s) => s.activeTenantProfile);
  const isBirimAuthentic = !tenantProfile || tenantProfile.brand.logoVariant === "birim_authentic";
  const badgeLabel =
    tenantProfile && tenantProfile.slug !== "birim"
      ? tenantProfile.brand.badgeSubtitle
      : subtitle;

  return (
    <div className="inline-flex items-center gap-2.5 pr-1 select-none shrink-0">
      {isBirimAuthentic ? (
        <BirimLogo className="h-[21px] w-auto" dark={dark} />
      ) : (
        <div className="inline-flex items-center gap-2">
          <span
            className="w-5 h-5 rounded-md inline-flex items-center justify-center text-[11px] font-black text-white shadow-xs shrink-0"
            style={{ backgroundColor: tenantProfile.brand.accentColorHex || "#0284C7" }}
          >
            {tenantProfile.brand.displayName.slice(0, 1)}
          </span>
          <span
            className={`text-[13px] font-black tracking-tight uppercase ${
              dark ? "text-white" : "text-[#141413]"
            }`}
          >
            {tenantProfile.brand.displayName}
          </span>
        </div>
      )}
      {badgeLabel && (
        <span
          className={`text-[10px] px-2 py-0.5 rounded-lg font-mono font-bold border shrink-0 ${
            dark
              ? "bg-stone-800 text-stone-200 border-stone-700"
              : "bg-white/65 text-[#334155] border-white/80"
          }`}
        >
          {badgeLabel}
        </span>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. BUTTONS (Warm Cashmere & Espresso Monochrome Style)
// ---------------------------------------------------------------------------
interface V3ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "touch";
  active?: boolean;
}

export const V3Button: React.FC<V3ButtonProps> = ({
  variant = "secondary",
  size = "md",
  active = false,
  className = "",
  children,
  ...props
}) => {
  const sizeCls =
    size === "touch"
      ? "min-h-[42px] px-4 py-2 text-xs font-bold rounded-xl"
      : size === "sm"
      ? "min-h-[32px] px-2.5 py-1 text-xs font-semibold rounded-lg"
      : "min-h-[36px] px-3.5 py-1.5 text-xs font-bold rounded-xl";

  const variantCls = active
    ? "birim-ice-btn-active"
    : variant === "primary"
    ? "birim-ice-btn-active hover:opacity-95"
    : variant === "outline"
    ? "birim-ice-btn text-[#1C1917]"
    : variant === "danger"
    ? "bg-rose-500/15 hover:bg-rose-500/25 backdrop-blur-md text-[#9E2A2B] border border-rose-300/60"
    : variant === "ghost"
    ? "bg-transparent hover:bg-white/55 text-[#44403C]"
    : "birim-ice-btn text-[#1C1917]";

  return (
    <button
      className={`inline-flex items-center justify-center gap-1.5 transition-all disabled:opacity-40 disabled:pointer-events-none cursor-pointer ${sizeCls} ${variantCls} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

// ---------------------------------------------------------------------------
// 5. DIMENSION INPUT WITH TOUCH STEPPERS & QUICK PRESETS
// ---------------------------------------------------------------------------
interface V3DimensionControlProps {
  label: string;
  code: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  presets: number[];
  onChange: (val: number) => void;
  testIdPrefix?: string;
}

export const V3DimensionControl: React.FC<V3DimensionControlProps> = ({
  label,
  code,
  value,
  min,
  max,
  step = 50,
  presets,
  onChange,
  testIdPrefix = "dim",
}) => {
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v)));
  const [draftText, setDraftText] = React.useState<string>(String(value));
  const [isFocused, setIsFocused] = React.useState<boolean>(false);
  const [rangeHint, setRangeHint] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isFocused) {
      setDraftText(String(value));
    }
  }, [value, isFocused]);

  const commitDraft = (rawStr: string) => {
    const trimmed = rawStr.trim();
    if (!trimmed) {
      setDraftText(String(value));
      setRangeHint(null);
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      setDraftText(String(value));
      setRangeHint(null);
      return;
    }
    if (parsed < min || parsed > max) {
      const clamped = clamp(parsed);
      setRangeHint(`Üretim sınırı ${min}–${max} mm (${clamped} mm uygulandı)`);
      setDraftText(String(clamped));
      onChange(clamped);
      return;
    }
    setRangeHint(null);
    const rounded = clamp(parsed);
    setDraftText(String(rounded));
    onChange(rounded);
  };

  return (
    <div className="p-3 rounded-2xl bg-white/58 backdrop-blur-xl border border-white/75 shadow-2xs space-y-2.5 transition-colors hover:bg-white/72">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-6 h-6 rounded-lg bg-[#F5F3EE] border border-[#DED8CC] text-[#141413] font-mono text-xs font-bold flex items-center justify-center shrink-0">
            {code}
          </span>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-[#141413] block truncate">{label}</span>
            <span className="text-[10px] text-[#78716C] block">
              {(value / 10).toFixed(value % 10 === 0 ? 0 : 1)} cm
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-testid={`${testIdPrefix}-minus`}
            onClick={() => {
              setRangeHint(null);
              onChange(clamp(value - step));
            }}
            className="w-7 h-7 rounded-lg bg-[#FAF9F6] hover:bg-[#EFECE5] border border-[#DED8CC] text-[#141413] font-bold text-sm flex items-center justify-center transition cursor-pointer"
            title={`-${step} mm`}
          >
            −
          </button>
          <NumericInput
            type="number" inputMode="decimal"
            data-testid={`${testIdPrefix}-input`}
            min={min}
            max={max}
            step={10}
            value={isFocused ? draftText : value}
            onFocus={() => {
              setIsFocused(true);
              setDraftText(String(value));
            }}
            onChange={(e) => {
              const raw = e.target.value;
              setDraftText(raw);
              const parsed = Number(raw);
              if (raw.trim() !== "" && Number.isFinite(parsed)) {
                if (parsed >= min && parsed <= max) {
                  setRangeHint(null);
                  onChange(Math.round(parsed));
                } else {
                  setRangeHint(`Geçerli aralık: ${min} – ${max} mm`);
                }
              }
            }}
            onBlur={(e) => {
              setIsFocused(false);
              commitDraft(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.currentTarget.blur();
              } else if (e.key === "Escape") {
                setIsFocused(false);
                setDraftText(String(value));
                setRangeHint(null);
              }
            }}
            className={`w-18 h-7 px-1.5 bg-white border rounded-lg text-center font-mono text-xs font-bold text-[#141413] focus:outline-none ${
              rangeHint
                ? "border-amber-500 ring-1 ring-amber-400/40"
                : "border-[#DED8CC] focus:border-[#141413]"
            }`}
          />
          <button
            type="button"
            data-testid={`${testIdPrefix}-plus`}
            onClick={() => {
              setRangeHint(null);
              onChange(clamp(value + step));
            }}
            className="w-7 h-7 rounded-lg bg-[#FAF9F6] hover:bg-[#EFECE5] border border-[#DED8CC] text-[#141413] font-bold text-sm flex items-center justify-center transition cursor-pointer"
            title={`+${step} mm`}
          >
            +
          </button>
          <span className="text-[10px] font-mono font-medium text-[#78716C]">mm</span>
        </div>
      </div>

      {rangeHint && (
        <div
          role="status"
          className="text-[10px] font-medium text-[#8C5A2B] bg-[#FDF8F2] border border-[#EAD5BE] rounded-lg px-2 py-1"
        >
          {rangeHint}
        </div>
      )}

      <div className="flex items-center gap-1 flex-wrap">
        {presets.map((p) => {
          const isSelected = value === p;
          return (
            <button
              key={p}
              type="button"
              data-testid={`${testIdPrefix}-preset-${p}`}
              onClick={() => {
                setRangeHint(null);
                onChange(p);
              }}
              className={`flex-1 min-w-[44px] py-1 px-1.5 rounded-lg font-mono text-[10px] font-semibold transition cursor-pointer ${
                isSelected
                  ? "bg-[#141413] text-white border border-[#141413]"
                  : "bg-[#FAF9F6] hover:bg-[#EFECE5] text-[#44403C] border border-[#E4DFD5]"
              }`}
            >
              {p}
            </button>
          );
        })}
      </div>

      <input
        type="range"
        data-testid={`${testIdPrefix}-slider`}
        min={min}
        max={max}
        step={50}
        value={value}
        onPointerDown={() => {
          useConfiguratorStore.getState().beginHistoryTransaction();
        }}
        onPointerUp={() => {
          useConfiguratorStore.getState().commitHistoryTransaction();
        }}
        onPointerCancel={() => {
          useConfiguratorStore.getState().commitHistoryTransaction();
        }}
        onChange={(e) => {
          setRangeHint(null);
          onChange(Number(e.target.value));
        }}
        className="w-full accent-[#141413] h-1.5 bg-[#E4DFD5] rounded-lg cursor-pointer"
      />
    </div>
  );
};

// ---------------------------------------------------------------------------
// 6. MATERIAL SWATCH CARD
// ---------------------------------------------------------------------------
interface V3MaterialSwatchProps {
  id: string;
  name: string;
  colorHex: string;
  costPerM2: number;
  category: string;
  selected: boolean;
  onSelect: () => void;
  compact?: boolean;
  testId?: string;
}

export const V3MaterialSwatch: React.FC<V3MaterialSwatchProps> = ({
  name,
  colorHex,
  costPerM2,
  category,
  selected,
  onSelect,
  compact = false,
  testId,
}) => {
  if (compact) {
    return (
      <button
        type="button"
        data-testid={testId}
        onClick={onSelect}
        className={`flex items-center gap-2 p-2 rounded-xl border text-left transition cursor-pointer ${
          selected
            ? "bg-[#F8FAFC] border-[#2C2A29] text-[#1C1917] ring-1 ring-[#2C2A29]"
            : "bg-white hover:bg-[#FFFFFF] border-[#E2E8F0] text-[#44403C]"
        }`}
      >
        <span
          className="w-6 h-6 rounded-full border border-stone-300 shadow-inner shrink-0 flex items-center justify-center"
          style={{ backgroundColor: colorHex }}
        >
          {selected && (
            <Check
              className={`w-3.5 h-3.5 ${
                colorHex.toLowerCase() === "#f3f4f6" || colorHex.toLowerCase() === "#ede8d0"
                  ? "text-stone-950"
                  : "text-white"
              }`}
            />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-bold text-[#111827] truncate">{name}</div>
          <div className="text-[10px] font-mono text-[#78716C]">€{costPerM2}/m²</div>
        </div>
      </button>
    );
  }

  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onSelect}
      className={`w-full flex items-center justify-between p-2 rounded-xl border text-left transition cursor-pointer ${
        selected
          ? "bg-[#F8FAFC] border-[#2C2A29] text-[#1C1917] ring-1 ring-[#2C2A29] shadow-2xs"
          : "bg-white hover:bg-[#FFFFFF] border-[#E2E8F0] text-[#44403C]"
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span
          className="w-7 h-7 rounded-lg border border-stone-300 shadow-inner shrink-0 flex items-center justify-center"
          style={{ backgroundColor: colorHex }}
        >
          {selected && (
            <Check
              className={`w-3.5 h-3.5 ${
                colorHex.toLowerCase() === "#f3f4f6" || colorHex.toLowerCase() === "#ede8d0"
                  ? "text-stone-950"
                  : "text-white"
              }`}
            />
          )}
        </span>
        <div className="truncate">
          <div className="text-[13px] font-bold text-[#111827] truncate">{name}</div>
          <div className="text-xs text-[#475569] truncate">
            {category || "18mm Kalibrasyonlu Plaka"}
          </div>
        </div>
      </div>
      <span className="font-mono text-xs font-bold text-[#44403C] shrink-0 ml-2">
        €{costPerM2}
      </span>
    </button>
  );
};

// ---------------------------------------------------------------------------
// 7. ANIMATED STRETCH-DOWN COLLAPSIBLE ACCORDION SECTION
// ---------------------------------------------------------------------------
interface V3SectionProps {
  title: string;
  badge?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

export const V3CollapsibleSection: React.FC<V3SectionProps> = ({
  title,
  badge,
  defaultOpen = true,
  children,
}) => {
  const [open, setOpen] = React.useState(defaultOpen);
  return (
    <div className="border border-[#E2E8F0] rounded-2xl bg-white overflow-hidden shadow-2xs transition-all">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between bg-[#F8FAFC] hover:bg-[#EFECE4] transition cursor-pointer"
      >
        <span className="text-sm font-bold tracking-tight text-[#111827]">
          {title}
        </span>
        <div className="flex items-center gap-2">
          {badge && (
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-white text-[#44403C] border border-[#CBD5E1]">
              {badge}
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-[#57534E] transition-transform duration-300 ease-out ${
              open ? "rotate-180" : ""
            }`}
          />
        </div>
      </button>
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 pointer-events-none"
        }`}
      >
        <div className="overflow-hidden">
          <div className="p-3 space-y-2.5 border-t border-[#E2E8F0]">{children}</div>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 8. PREMIUM STRETCH-DOWN DROPDOWN MENU (Smooth vertical stretch animation)
// ---------------------------------------------------------------------------
export interface V3PremiumDropdownOption {
  value: string;
  label: string;
  sub?: string;
  subLabel?: string;
  badge?: string;
  colorHex?: string;
  icon?: React.ReactNode;
}

function renderAutoOptionVisual(opt?: V3PremiumDropdownOption) {
  if (!opt) return null;
  if (opt.icon) return <span className="shrink-0 text-[#2563EB]">{opt.icon}</span>;
  const v = (opt.value || "").toLowerCase();
  const lbl = (opt.label || "").toLowerCase();

  // Auto color swatch for materials
  const matColorMap: Record<string, string> = {
    mat_melamine_white: "#F8FAFC",
    mat_melamine_cashmere: "#DFD7CC",
    mat_mdf_anthracite: "#334155",
    mat_wood_natural_oak: "#C8A476",
    mat_wood_smoked_walnut: "#5C4028",
    mat_lacquer_cashmere: "#CFC6B8",
    mat_lacquer_sage: "#849B87",
    mat_lacquer_sand: "#E2D9C8",
    mat_glass_bronze: "#785A46",
    mat_mirror_silver: "#CBD5E1",
    mat_neolith_calacatta_luxe: "#F4F1EA",
  };
  const hex = opt.colorHex || matColorMap[v];
  if (hex || v.startsWith("mat_")) {
    return (
      <span
        className="w-5 h-5 rounded-lg border border-slate-300 shadow-inner shrink-0 inline-block"
        style={{ backgroundColor: hex || "#E2E8F0" }}
      />
    );
  }
  if (v.includes("blum") || lbl.includes("blum")) {
    return (
      <span className="px-1.5 py-0.5 rounded bg-orange-50 border border-orange-200 text-[#FF5500] font-black text-[9px] shrink-0">
        blum
      </span>
    );
  }
  if (v.includes("hafele") || lbl.includes("häfele") || lbl.includes("loox")) {
    return (
      <span className="px-1.5 py-0.5 rounded bg-red-50 border border-red-200 text-[#DC2626] font-extrabold text-[9px] shrink-0">
        HÄF
      </span>
    );
  }
  return (
    <span className="w-5 h-5 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 shrink-0">
      <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="4" y="4" width="16" height="16" rx="3" />
        <path d="M9 12h6" />
      </svg>
    </span>
  );
}

export const V3PremiumDropdown: React.FC<{
  label?: string;
  placeholder?: string;
  value: string;
  options: V3PremiumDropdownOption[];
  onChange: (value: string) => void;
  testId?: string;
  variant?: "inline" | "popover";
  placement?: "auto" | "top" | "bottom";
  size?: "sm" | "md";
  dark?: boolean;
  disabled?: boolean;
  className?: string;
}> = ({
  label,
  placeholder,
  value,
  options,
  onChange,
  testId,
  variant = "inline",
  placement = "auto",
  size = "md",
  dark = true,
  disabled = false,
  className = "",
}) => {
  const [open, setOpen] = React.useState(false);
  const [openUpward, setOpenUpward] = React.useState(placement === "top");
  const rootRef = React.useRef<HTMLDivElement>(null);
  const selectedOpt = options.find((o) => o.value === value) || options[0];

  React.useEffect(() => {
    if (!open || variant !== "popover") return;
    const onDocDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, variant]);

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next && variant === "popover") {
        if (placement === "top") {
          setOpenUpward(true);
        } else if (placement === "bottom") {
          setOpenUpward(false);
        } else if (rootRef.current) {
          const rect = rootRef.current.getBoundingClientRect();
          const spaceBelow = window.innerHeight - rect.bottom;
          const spaceAbove = rect.top;
          setOpenUpward(spaceBelow < 220 && spaceAbove > spaceBelow);
        }
      }
      return next;
    });
  };

  const isSm = size === "sm";
  const isPopover = variant === "popover";
  const showVisual = (opt?: V3PremiumDropdownOption) =>
    !isSm || Boolean(opt?.icon || opt?.colorHex || opt?.value?.startsWith("mat_"));

  const optionList = (
    <div
      className={`p-1.5 space-y-0.5 max-h-64 overflow-y-auto ${
        dark ? "bg-[#151A23]/98 backdrop-blur-2xl" : "bg-white/98 backdrop-blur-xl"
      }`}
    >
      {options.map((opt, optIdx) => {
        const isSel = opt.value === value;
        const subTxt = opt.sub || opt.subLabel;
        return (
          <button
            key={`${opt.value}_${optIdx}`}
            type="button"
            onClick={() => {
              onChange(opt.value);
              setOpen(false);
            }}
            className={`w-full px-2.5 ${isSm ? "py-1.5" : "py-2"} rounded-xl text-left flex items-center justify-between gap-2 transition-all duration-150 cursor-pointer ${
              isSel
                ? dark
                  ? "bg-[#2563EB]/25 text-white border border-[#3B82F6]/60 shadow-2xs"
                  : "bg-blue-50/90 text-blue-950 border border-blue-400 shadow-2xs"
                : dark
                ? "hover:bg-white/10 text-slate-100 border border-transparent"
                : "hover:bg-slate-100/80 text-[#111827] border border-transparent"
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {showVisual(opt) && renderAutoOptionVisual(opt)}
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">{opt.label}</div>
                {subTxt && (
                  <div
                    className={`text-[10px] truncate ${
                      isSel
                        ? dark
                          ? "text-neutral-300"
                          : "text-blue-700"
                        : dark
                        ? "text-neutral-400"
                        : "text-[#64748B]"
                    }`}
                  >
                    {subTxt}
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {opt.badge && (
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${
                    isSel
                      ? "bg-blue-600 text-white font-bold"
                      : dark
                      ? "bg-white/10 text-neutral-300"
                      : "bg-[#F1F5F9] text-[#475569]"
                  }`}
                >
                  {opt.badge}
                </span>
              )}
              {isSel && (
                <Check className={`w-3.5 h-3.5 shrink-0 ${dark ? "text-white" : "text-blue-600"}`} />
              )}
            </div>
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      ref={rootRef}
      data-testid={testId ? `${testId}-wrapper` : undefined}
      className={`relative ${
        isPopover ? "overflow-visible" : "overflow-hidden"
      } ${isSm ? "rounded-xl" : "rounded-2xl"} border transition-all duration-200 ${
        dark
          ? "border-white/18 bg-[#1B212C]/92 backdrop-blur-xl shadow-sm hover:border-[#3B82F6]/60"
          : "border-slate-300/90 bg-white/90 backdrop-blur-xl shadow-xs hover:border-blue-400"
      } ${disabled ? "opacity-50 pointer-events-none" : ""} ${className}`}
    >
      {/* Hidden native select for automated test compatibility */}
      {testId && (
        <select
          aria-label={label || "Seçim Menüsü"}
          data-testid={testId}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="sr-only"
        >
          {options.map((o, oIdx) => (
            <option key={`${o.value}_${oIdx}`} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
      <button
        type="button"
        disabled={disabled}
        onClick={handleToggle}
        className={`w-full ${isSm ? "min-h-[34px] px-2.5 py-1.5" : "min-h-[40px] px-3 py-2"} flex items-center justify-between gap-2 text-left transition-all duration-150 cursor-pointer active:scale-[0.99] ${
          isPopover ? (isSm ? "rounded-xl" : "rounded-2xl") : ""
        } ${
          dark
            ? "bg-transparent hover:bg-white/8 text-[#F8FAFC]"
            : "bg-white hover:bg-blue-50/40 text-[#0F172A]"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {showVisual(selectedOpt) && renderAutoOptionVisual(selectedOpt)}
          <div className="min-w-0">
            {label && (
              <span
                className={`text-[10px] font-semibold block leading-tight mb-0.5 ${
                  dark ? "text-neutral-400" : "text-[#475569]"
                }`}
              >
                {label}
              </span>
            )}
            <span
              className={`text-xs font-bold truncate block ${
                dark ? "text-white" : "text-[#111827]"
              }`}
            >
              {selectedOpt?.label || placeholder || value}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {selectedOpt?.badge && (
            <span
              className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-lg border ${
                dark
                  ? "bg-white/10 text-neutral-200 border-white/15"
                  : "bg-blue-50 text-blue-700 border-blue-200/80"
              }`}
            >
              {selectedOpt.badge}
            </span>
          )}
          <span
            className={`${isSm ? "w-5 h-5" : "w-6 h-6"} rounded-lg border flex items-center justify-center ${
              dark ? "bg-white/10 border-white/15" : "bg-slate-100 border-slate-200"
            }`}
          >
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-300 ease-out ${
                dark ? "text-neutral-300" : "text-[#334155]"
              } ${open ? (dark ? "rotate-180 text-white" : "rotate-180 text-blue-600") : ""}`}
            />
          </span>
        </div>
      </button>

      {isPopover ? (
        open && (
          <div
            className={`absolute left-0 min-w-full ${
              openUpward ? "bottom-full mb-1.5" : "top-full mt-1.5"
            } z-[240] rounded-xl border shadow-2xl overflow-hidden ${
              dark ? "border-white/18 bg-[#151A23]" : "border-slate-200/90 bg-white"
            }`}
          >
            {optionList}
          </div>
        )
      ) : (
        <div
          className={`grid transition-[grid-template-rows,opacity,transform] duration-250 ease-out origin-top ${
            open
              ? "grid-rows-[1fr] opacity-100 scale-y-100"
              : "grid-rows-[0fr] opacity-0 scale-y-95 pointer-events-none"
          }`}
        >
          <div className="overflow-hidden border-t border-slate-200/80">{optionList}</div>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 9. STATUS & VALIDATION BANNER
// ---------------------------------------------------------------------------
export const V3AlertBanner: React.FC<{
  type: "warning" | "info" | "success";
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ type, title, message, actionLabel, onAction }) => {
  const styles =
    type === "warning"
      ? "bg-[#FAF6F0] border-[#E5D5C0] text-[#5C3A1E]"
      : type === "success"
      ? "bg-[#F2F7F4] border-[#C5DDD0] text-[#1E462E]"
      : "bg-[#F8FAFC] border-[#CBD5E1] text-[#2C2A29]";

  return (
    <div className={`p-3 rounded-xl border text-xs space-y-2 ${styles}`}>
      <div className="flex items-start gap-2">
        {type === "warning" ? (
          <AlertCircle className="w-4 h-4 text-[#8C5A2B] shrink-0 mt-0.5" />
        ) : type === "success" ? (
          <Sparkles className="w-4 h-4 text-[#2E6F40] shrink-0 mt-0.5" />
        ) : (
          <Info className="w-4 h-4 text-[#57534E] shrink-0 mt-0.5" />
        )}
        <div className="space-y-0.5 flex-1">
          <div className="font-bold">{title}</div>
          <p className="text-[11px] leading-relaxed">{message}</p>
        </div>
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="w-full py-1.5 px-3 rounded-lg bg-[#EEF3F8] hover:bg-[#E4ECF4] text-[#1C1917] border border-[#CBD5E1] font-bold text-xs transition cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};

export { BirimTooltip, BirimTooltipPortal } from "./BirimTooltip";
export type { BirimTooltipProps, BirimTooltipPlacement, BirimTooltipVisualId } from "./BirimTooltip";
