"use client";

import React, { useEffect, useRef, useState } from "react";

export type NumericInputProps = React.InputHTMLAttributes<HTMLInputElement>;

/**
 * Drop-in replacement for `<input type="number" />` that allows users to freely
 * clear (backspace) and type multi-digit values without parent `Math.max(min, ...)`
 * handlers hijacking intermediate keystrokes.
 *
 * - Valid in-range values commit live (preserving 3D live preview & spinner arrows).
 * - Empty / partial / out-of-range intermediate drafts stay editable until Enter or Blur.
 * - Enter / Blur commits the final number (clamped to min/max if provided) or restores the prior valid value if left empty.
 * - Escape cancels the edit and restores the prior valid value.
 */
export const NumericInput = React.forwardRef<HTMLInputElement, NumericInputProps>(
  function NumericInput(props, forwardedRef) {
    const {
      value,
      onChange,
      onFocus,
      onBlur,
      onKeyDown,
      min,
      max,
      type: _ignoredType,
      ...rest
    } = props;

    const innerRef = useRef<HTMLInputElement | null>(null);
    const setRefs = (el: HTMLInputElement | null) => {
      innerRef.current = el;
      if (typeof forwardedRef === "function") {
        forwardedRef(el);
      } else if (forwardedRef && typeof forwardedRef === "object") {
        (forwardedRef as React.MutableRefObject<HTMLInputElement | null>).current = el;
      }
    };

    const isControlled = value !== undefined;
    const externalStr = value === undefined || value === null ? "" : String(value);

    const [isFocused, setIsFocused] = useState(false);
    const [draft, setDraft] = useState<string>(externalStr);

    useEffect(() => {
      if (!isFocused) {
        setDraft(externalStr);
      }
    }, [externalStr, isFocused]);

    if (!isControlled) {
      return (
        <input
          ref={setRefs}
          type="number"
          onChange={onChange}
          onFocus={onFocus}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
          min={min}
          max={max}
          {...rest}
        />
      );
    }

    const minNum =
      min !== undefined && min !== "" && Number.isFinite(Number(min)) ? Number(min) : undefined;
    const maxNum =
      max !== undefined && max !== "" && Number.isFinite(Number(max)) ? Number(max) : undefined;

    const emitValueChange = (nextStr: string, sourceEvent?: React.SyntheticEvent<HTMLInputElement>) => {
      if (!onChange) return;
      const el = innerRef.current;
      const syntheticTarget = Object.assign(Object.create(el || {}), {
        value: nextStr,
        valueAsNumber: nextStr === "" ? Number.NaN : Number(nextStr),
        name: rest.name ?? el?.name ?? "",
        id: rest.id ?? el?.id ?? "",
      });
      const syntheticEvent = {
        ...(sourceEvent || {}),
        target: syntheticTarget,
        currentTarget: syntheticTarget,
        preventDefault: () => sourceEvent?.preventDefault?.(),
        stopPropagation: () => sourceEvent?.stopPropagation?.(),
      } as unknown as React.ChangeEvent<HTMLInputElement>;
      onChange(syntheticEvent);
    };

    const commitDraft = (sourceEvent?: React.SyntheticEvent<HTMLInputElement>) => {
      const trimmed = draft.trim().replace(",", ".");
      if (trimmed === "" || trimmed === "-" || trimmed === "." || trimmed === "-.") {
        setDraft(externalStr);
        return;
      }
      const parsed = Number(trimmed);
      if (!Number.isFinite(parsed)) {
        setDraft(externalStr);
        return;
      }
      let finalVal = parsed;
      if (minNum !== undefined && finalVal < minNum) finalVal = minNum;
      if (maxNum !== undefined && finalVal > maxNum) finalVal = maxNum;
      const finalStr = String(finalVal);
      setDraft(finalStr);
      if (finalStr !== externalStr) {
        emitValueChange(finalStr, sourceEvent);
      }
    };

    return (
      <input
        ref={setRefs}
        type="number"
        min={min}
        max={max}
        value={isFocused ? draft : externalStr}
        onFocus={(e) => {
          setIsFocused(true);
          setDraft(externalStr);
          onFocus?.(e);
        }}
        onChange={(e) => {
          const raw = e.target.value;
          setDraft(raw);
          const trimmed = raw.trim().replace(",", ".");
          if (
            trimmed === "" ||
            trimmed === "-" ||
            trimmed.endsWith(".")
          ) {
            return;
          }
          const parsed = Number(trimmed);
          if (!Number.isFinite(parsed)) return;
          const withinMin = minNum === undefined || parsed >= minNum;
          const withinMax = maxNum === undefined || parsed <= maxNum;
          if (withinMin && withinMax) {
            onChange?.(e);
          }
        }}
        onBlur={(e) => {
          commitDraft(e);
          setIsFocused(false);
          onBlur?.(e);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            commitDraft(e);
            innerRef.current?.blur();
          } else if (e.key === "Escape") {
            setDraft(externalStr);
            setIsFocused(false);
            innerRef.current?.blur();
          }
          onKeyDown?.(e);
        }}
        {...rest}
      />
    );
  }
);

NumericInput.displayName = "NumericInput";
export default NumericInput;
