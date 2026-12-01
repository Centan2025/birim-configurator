"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

export type MobileSheetSnapState = "compact" | "default" | "expanded";

export interface UseMobileSheetDragOptions {
  isOpen: boolean;
  defaultDvh: number;
  compactDvh?: number;
  expandedDvh?: number;
  closeThresholdDvh?: number;
  onClose: () => void;
}

interface DragLiveState {
  active: boolean;
  heightPx: number | null;
  translateYPx: number;
  opacity: number;
}

const IDLE_DRAG_STATE: DragLiveState = {
  active: false,
  heightPx: null,
  translateYPx: 0,
  opacity: 1,
};

/**
 * Mobile (<1024px) bottom-sheet gesture controller:
 * - Tap top handle bar: toggles Default <-> Expanded (88dvh)
 * - Drag UP: smoothly expands toward 88dvh
 * - Drag DOWN (middle/lower-middle): smoothly shrinks toward defaultDvh or compactDvh (42dvh)
 * - Drag ALL THE WAY DOWN (near bottom edge / decisive downward pull from compact): closes completely
 */
export function useMobileSheetDrag({
  isOpen,
  defaultDvh,
  compactDvh = 42,
  expandedDvh = 88,
  closeThresholdDvh = 26,
  onClose,
}: UseMobileSheetDragOptions) {
  const sheetRef = useRef<HTMLElement | null>(null);
  const [snapState, setSnapState] = useState<MobileSheetSnapState>("default");
  const [dragLive, setDragLive] = useState<DragLiveState>(IDLE_DRAG_STATE);

  const gestureRef = useRef<{
    pointerId: number;
    startY: number;
    lastY: number;
    lastTs: number;
    velocityY: number;
    startHeightPx: number;
    startSnap: MobileSheetSnapState;
    allowTapToggle: boolean;
    didMove: boolean;
  } | null>(null);

  const suppressClickUntilRef = useRef<number>(0);

  // Reset snap state & any transient drag state whenever panel closes
  useEffect(() => {
    if (!isOpen) {
      setSnapState("default");
      setDragLive(IDLE_DRAG_STATE);
      gestureRef.current = null;
      if (typeof document !== "undefined") {
        delete document.body.dataset.birimUiDragging;
      }
    }
  }, [isOpen]);

  // Clean up body dragging flag on unmount
  useEffect(() => {
    return () => {
      if (typeof document !== "undefined") {
        delete document.body.dataset.birimUiDragging;
      }
    };
  }, []);

  const resolvedDvh =
    snapState === "expanded"
      ? expandedDvh
      : snapState === "compact"
      ? Math.min(compactDvh, defaultDvh)
      : defaultDvh;

  const isExpanded = snapState === "expanded";

  const toggleExpanded = useCallback(() => {
    setSnapState((prev) => (prev === "expanded" ? "default" : "expanded"));
  }, []);

  const finishGesture = useCallback(
    (clientY: number, cancelled: boolean) => {
      const g = gestureRef.current;
      gestureRef.current = null;
      if (typeof document !== "undefined") {
        delete document.body.dataset.birimUiDragging;
      }
      if (!g) return;

      if (cancelled) {
        setDragLive(IDLE_DRAG_STATE);
        return;
      }

      const deltaY = clientY - g.startY;
      const absDy = Math.abs(deltaY);

      // 1. Short tap on handle bar -> toggle Expanded <-> Default
      if (!g.didMove && absDy <= 7) {
        setDragLive(IDLE_DRAG_STATE);
        if (g.allowTapToggle) {
          suppressClickUntilRef.current = Date.now() + 380;
          setSnapState((prev) => (prev === "expanded" ? "default" : "expanded"));
        }
        return;
      }

      suppressClickUntilRef.current = Date.now() + 380;

      const vh = typeof window !== "undefined" && window.innerHeight > 0 ? window.innerHeight : 800;
      const rawHeightPx = g.startHeightPx - deltaY;
      const remainingDvh = (rawHeightPx / vh) * 100;
      const fingerBottomRatio = clientY / vh;
      const vy = g.velocityY; // px/ms (>0 downward, <0 upward)

      const minSnapDvh = Math.min(compactDvh, defaultDvh);

      // 2. Pulled all the way down -> close panel completely
      const pulledIntoCloseZone =
        deltaY > 24 && (remainingDvh <= closeThresholdDvh || fingerBottomRatio >= 0.78);
      const pulledDownFromCompact =
        g.startSnap === "compact" &&
        (deltaY > 68 || (vy > 0.55 && deltaY > 32));
      const fastSwipeToBottom =
        vy > 0.9 && deltaY > 76 && fingerBottomRatio >= 0.62;

      if (pulledIntoCloseZone || pulledDownFromCompact || fastSwipeToBottom) {
        setDragLive(IDLE_DRAG_STATE);
        setSnapState("default");
        onClose();
        return;
      }

      // 3. Snap cleanly to Expanded, Default, or Compact
      let nextSnap: MobileSheetSnapState = g.startSnap;
      const midUpperDvh = (defaultDvh + expandedDvh) * 0.5;
      const midLowerDvh = (minSnapDvh + defaultDvh) * 0.5;

      if (vy < -0.45 && deltaY < -22) {
        // Upward flick
        if (g.startSnap === "compact" && remainingDvh < midUpperDvh && vy > -0.9) {
          nextSnap = "default";
        } else {
          nextSnap = "expanded";
        }
      } else if (vy > 0.45 && deltaY > 22) {
        // Downward flick (above close threshold)
        if (g.startSnap === "expanded" && remainingDvh >= midLowerDvh) {
          nextSnap = "default";
        } else {
          nextSnap = "compact";
        }
      } else {
        // Position-based nearest snap
        if (remainingDvh >= midUpperDvh) {
          nextSnap = "expanded";
        } else if (remainingDvh >= midLowerDvh) {
          nextSnap = "default";
        } else {
          nextSnap = "compact";
        }
      }

      setSnapState(nextSnap);
      setDragLive(IDLE_DRAG_STATE);
    },
    [compactDvh, defaultDvh, expandedDvh, closeThresholdDvh, onClose]
  );

  const beginDrag = useCallback(
    (e: React.PointerEvent<HTMLElement>, allowTapToggle: boolean) => {
      if (typeof window === "undefined" || window.innerWidth >= 1024) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;

      if (!allowTapToggle) {
        const target = e.target as HTMLElement | null;
        if (target?.closest("button, input, select, textarea, a, [role='button']")) {
          return;
        }
      }

      const vh = window.innerHeight > 0 ? window.innerHeight : 800;
      const rectH = sheetRef.current?.getBoundingClientRect().height;
      const fallbackH = (resolvedDvh / 100) * vh;
      const startHeightPx = rectH && rectH > 40 ? rectH : fallbackH;

      gestureRef.current = {
        pointerId: e.pointerId,
        startY: e.clientY,
        lastY: e.clientY,
        lastTs: performance.now(),
        velocityY: 0,
        startHeightPx,
        startSnap: snapState,
        allowTapToggle,
        didMove: false,
      };

      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if synthetic/unsupported pointer capture
      }
    },
    [resolvedDvh, snapState]
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      const g = gestureRef.current;
      if (!g || e.pointerId !== g.pointerId) return;

      const now = performance.now();
      const dt = Math.max(1, now - g.lastTs);
      const instVy = (e.clientY - g.lastY) / dt;
      g.velocityY = g.velocityY * 0.35 + instVy * 0.65;
      g.lastY = e.clientY;
      g.lastTs = now;

      const deltaY = e.clientY - g.startY;
      if (!g.didMove && Math.abs(deltaY) > 5) {
        g.didMove = true;
        if (typeof document !== "undefined") {
          document.body.dataset.birimUiDragging = "1";
        }
      }
      if (!g.didMove) return;

      const vh = typeof window !== "undefined" && window.innerHeight > 0 ? window.innerHeight : 800;
      const minSnapPx = (Math.min(compactDvh, defaultDvh) / 100) * vh;
      const maxSnapPx = (expandedDvh / 100) * vh;
      const rawHeightPx = g.startHeightPx - deltaY;

      if (rawHeightPx >= minSnapPx) {
        // Smooth resize between compactDvh and expandedDvh (with soft rubber-band above max)
        const clampedHeightPx =
          rawHeightPx <= maxSnapPx
            ? rawHeightPx
            : maxSnapPx + Math.min(vh * 0.04, (rawHeightPx - maxSnapPx) * 0.22);
        setDragLive({
          active: true,
          heightPx: Math.round(clampedHeightPx),
          translateYPx: 0,
          opacity: 1,
        });
      } else {
        // Pulled below compact stop -> slide sheet downward toward bottom edge to dismiss
        const pullBelowPx = Math.max(0, minSnapPx - rawHeightPx);
        const fade = Math.max(0.42, 1 - pullBelowPx / Math.max(180, minSnapPx * 0.95));
        setDragLive({
          active: true,
          heightPx: Math.round(minSnapPx),
          translateYPx: Math.round(pullBelowPx),
          opacity: Number(fade.toFixed(3)),
        });
      }
    },
    [compactDvh, defaultDvh, expandedDvh]
  );

  const onPointerUp = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      const g = gestureRef.current;
      if (!g || e.pointerId !== g.pointerId) return;
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {}
      finishGesture(e.clientY, false);
    },
    [finishGesture]
  );

  const onPointerCancel = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      const g = gestureRef.current;
      if (!g || e.pointerId !== g.pointerId) return;
      finishGesture(e.clientY, true);
    },
    [finishGesture]
  );

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      // Keyboard activation (Enter/Space -> e.detail === 0) or fallback click when pointerup didn't fire
      if (Date.now() < suppressClickUntilRef.current) {
        e.preventDefault();
        return;
      }
      toggleExpanded();
    },
    [toggleExpanded]
  );

  const sheetCssHeight =
    dragLive.active && dragLive.heightPx !== null
      ? `${dragLive.heightPx}px`
      : `${resolvedDvh}dvh`;

  return {
    sheetRef,
    snapState,
    isExpanded,
    setSnapState,
    toggleExpanded,
    isSheetDragging: dragLive.active,
    sheetCssHeight,
    dragTranslateYPx: dragLive.active ? dragLive.translateYPx : 0,
    dragOpacity: dragLive.active ? dragLive.opacity : undefined,
    handleDragProps: {
      onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => beginDrag(e, true),
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onClick: handleClick,
    },
    headerDragProps: {
      onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => beginDrag(e, false),
      onPointerMove,
      onPointerUp,
      onPointerCancel,
    },
  };
}
