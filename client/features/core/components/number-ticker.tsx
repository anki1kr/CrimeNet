// @ts-nocheck
"use client";

import React, { useEffect, useRef } from "react";
import { animate, useInView, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export interface NumberTickerProps {
  /** Target numeric value */
  value: number;
  /** Direction of ticker count */
  direction?: "up" | "down";
  /** Delay before animation begins (in seconds) */
  delay?: number;
  /** Total animation duration (in seconds) */
  duration?: number;
  /** Number of decimal places to display */
  decimalPlaces?: number;
  /** Prefix string (e.g., '₹' or '+') */
  prefix?: string;
  /** Suffix string (e.g., '%' or ' cases') */
  suffix?: string;
  /** Whether to format numbers according to the Indian numbering system */
  useIndianLocale?: boolean;
  /** Optional custom formatter */
  formatNumber?: (val: number) => string;
  /** Optional className */
  className?: string;
}

/**
 * NumberTicker provides smooth KPI count-up / count-down animations.
 * Features:
 * - Direct DOM manipulation for 60/120fps smooth performance
 * - Indian police context locale formatting (en-IN)
 * - Viewport detection via useInView
 * - Respects prefers-reduced-motion
 */
export function NumberTicker({
  value,
  direction = "up",
  delay = 0,
  duration = 1.0,
  decimalPlaces = 0,
  prefix = "",
  suffix = "",
  useIndianLocale = true,
  formatNumber,
  className,
}: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: "0px" });
  const shouldReduceMotion = useReducedMotion();

  const format = (n: number): string => {
    if (formatNumber) {
      return formatNumber(n);
    }
    const fixed = Number(n.toFixed(decimalPlaces));
    const locale = useIndianLocale ? "en-IN" : "en-US";
    const formattedNum = fixed.toLocaleString(locale, {
      minimumFractionDigits: decimalPlaces,
      maximumFractionDigits: decimalPlaces,
    });
    return `${prefix}${formattedNum}${suffix}`;
  };

  useEffect(() => {
    if (!isInView || !ref.current) return;

    if (shouldReduceMotion) {
      ref.current.textContent = format(value);
      return;
    }

    const startValue = direction === "down" ? value : 0;
    const endValue = direction === "down" ? 0 : value;

    // Immediately set initial value
    ref.current.textContent = format(startValue);

    const controls = animate(startValue, endValue, {
      duration,
      delay,
      ease: [0.16, 1, 0.3, 1], // snappy ease-out
      onUpdate(current) {
        if (ref.current) {
          ref.current.textContent = format(current);
        }
      },
    });

    return () => controls.stop();
  /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [value, isInView, delay, duration, decimalPlaces, prefix, suffix, direction, shouldReduceMotion]);

  return (
    <span
      ref={ref}
      data-testid="number-ticker"
      className={cn("inline-block tabular-nums tracking-normal font-semibold", className)}
    >
      {format(direction === "down" ? value : 0)}
    </span>
  );
}

export default NumberTicker;
