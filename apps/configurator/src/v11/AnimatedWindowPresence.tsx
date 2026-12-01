"use client";

import React, { useEffect, useRef, useState } from "react";

export interface AnimatedModalPresenceProps {
  isOpen: boolean;
  durationMs?: number;
  ariaLabel?: string;
  onRequestClose?: () => void;
  children: (renderOpen: boolean) => React.ReactNode;
}

const FOCUSABLE_SELECTOR = [
  "a[href]:not([tabindex='-1'])",
  "button:not(:disabled):not([tabindex='-1'])",
  "input:not(:disabled):not([type='hidden']):not([tabindex='-1'])",
  "select:not(:disabled):not([tabindex='-1'])",
  "textarea:not(:disabled):not([tabindex='-1'])",
  "[tabindex]:not([tabindex='-1'])",
].join(", ");

/**
 * Keeps any modal/dialog mounted during its closing animation (`durationMs`) while providing
 * centralized WAI-ARIA `role="dialog"`, `aria-modal="true"`, `Tab` / `Shift+Tab` focus trapping,
 * `Escape` dismissal, and automatic focus restoration to the trigger element on close.
 */
export const AnimatedModalPresence: React.FC<AnimatedModalPresenceProps> = ({
  isOpen,
  durationMs = 230,
  ariaLabel = "Stüdyo Penceresi",
  onRequestClose,
  children,
}) => {
  const [shouldRender, setShouldRender] = useState<boolean>(isOpen);
  const [phase, setPhase] = useState<"entering" | "open" | "exiting">(
    isOpen ? "open" : "exiting"
  );
  const stageRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
        previousFocusRef.current = document.activeElement;
      }
      setShouldRender(true);
      setPhase("entering");
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setPhase("open");
          const stage = stageRef.current;
          if (stage && typeof document !== "undefined" && !stage.contains(document.activeElement)) {
            const firstFocusable = stage.querySelector<HTMLElement>(
              "input:not(:disabled), [autofocus], button:not(:disabled)"
            );
            firstFocusable?.focus({ preventScroll: true });
          }
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        if (raf2) cancelAnimationFrame(raf2);
      };
    }

    setPhase("exiting");
    const timer = setTimeout(() => {
      setShouldRender(false);
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prev && typeof document !== "undefined" && document.contains(prev)) {
        try {
          prev.focus({ preventScroll: true });
        } catch {
          // ignore
        }
      }
    }, durationMs);
    return () => clearTimeout(timer);
  }, [isOpen, durationMs]);

  useEffect(() => {
    if (!isOpen || !shouldRender) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const stage = stageRef.current;
      if (!stage) return;

      if (e.key === "Escape" && !e.defaultPrevented) {
        if (onRequestClose) {
          e.stopPropagation();
          onRequestClose();
          return;
        }
        // Trigger explicit close button inside dialog if modal didn't attach its own Escape listener
        const closeBtn = stage.querySelector<HTMLButtonElement>(
          "button[data-modal-close], button[aria-label*='Kapat'], button[title*='Kapat']"
        );
        if (closeBtn) {
          e.stopPropagation();
          closeBtn.click();
        }
        return;
      }

      if (e.key === "Tab") {
        const focusables = Array.from(
          stage.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null || el.getClientRects().length > 0);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (e.shiftKey) {
          if (!active || active === first || !stage.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !stage.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, shouldRender, onRequestClose]);

  if (!shouldRender) return null;

  return (
    <div
      ref={stageRef}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      data-birim-modal-stage={phase}
      className="birim-animated-modal-stage"
    >
      {children(true)}
    </div>
  );
};

export interface AnimatedPopoverPresenceProps {
  isOpen: boolean;
  origin?: "top" | "bottom" | "top-right" | "top-left" | "bottom-center" | "left";
  durationMs?: number;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

export const AnimatedPopoverPresence: React.FC<AnimatedPopoverPresenceProps> = ({
  isOpen,
  origin = "top-left",
  durationMs = 190,
  className = "",
  style,
  children,
}) => {
  const [mounted, setMounted] = useState<boolean>(isOpen);
  const [visible, setVisible] = useState<boolean>(isOpen);
  const [settled, setSettled] = useState<boolean>(isOpen);

  useEffect(() => {
    if (isOpen) {
      setMounted(true);
      setSettled(false);
      let raf2 = 0;
      let settleTimer = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setVisible(true);
          settleTimer = window.setTimeout(() => setSettled(true), durationMs + 20);
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        if (raf2) cancelAnimationFrame(raf2);
        if (settleTimer) window.clearTimeout(settleTimer);
      };
    }

    setSettled(false);
    setVisible(false);
    const t = setTimeout(() => {
      setMounted(false);
    }, durationMs);
    return () => clearTimeout(t);
  }, [isOpen, durationMs]);

  if (!mounted) return null;

  const originClass =
    origin === "left"
      ? "origin-left"
      : origin === "bottom" || origin === "bottom-center"
      ? "origin-bottom"
      : origin === "top-right"
      ? "origin-top-right"
      : origin === "top-left"
      ? "origin-top-left"
      : "origin-top";

  const hiddenTransform =
    origin === "left"
      ? "opacity-0 scale-[0.96] -translate-x-4 pointer-events-none"
      : origin === "bottom" || origin === "bottom-center"
      ? "opacity-0 scale-y-[0.94] translate-y-1.5 pointer-events-none"
      : "opacity-0 scale-y-[0.94] -translate-y-1.5 pointer-events-none";

  const visibleTransform =
    origin === "left"
      ? "opacity-100 scale-100 translate-x-0"
      : "opacity-100 scale-y-100 translate-y-0";

  const animClasses =
    visible && settled
      ? ""
      : `${originClass} transition-[opacity,transform] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          visible ? visibleTransform : hiddenTransform
        }`;

  return (
    <div style={style} className={`${animClasses} ${className}`.trim()}>
      {children}
    </div>
  );
};

export interface AnimatedValuePresenceProps<T> {
  value: T | null | undefined;
  durationMs?: number;
  children: (latchedValue: T) => React.ReactNode;
}

export function AnimatedValuePresence<T>({
  value,
  durationMs = 230,
  children,
}: AnimatedValuePresenceProps<T>): React.ReactElement | null {
  const [latched, setLatched] = useState<T | null>(value ?? null);
  const isOpen = value !== null && value !== undefined;

  useEffect(() => {
    if (value !== null && value !== undefined) {
      setLatched(value);
    }
  }, [value]);

  if (latched === null) return null;

  return (
    <AnimatedModalPresence isOpen={isOpen} durationMs={durationMs}>
      {() => children(latched)}
    </AnimatedModalPresence>
  );
}
