"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";
import { CUE_SPARK_DIAGONAL_OPACITY, CUE_SPARK_RAYS } from "./cue-spark";

/**
 * The icon's paint order (indices into CUE_SPARK_RAYS, which is clockwise from
 * the top) and each diagonal's pulse delay. Kept as the icon always drew them,
 * so the output is unchanged.
 */
const ICON_PAINT_ORDER: readonly { ray: number; delay?: string }[] = [
  { ray: 0 },
  { ray: 4 },
  { ray: 6 },
  { ray: 2 },
  { ray: 7, delay: "0s" },
  { ray: 3, delay: "0.6s" },
  { ray: 5, delay: "1.2s" },
  { ray: 1, delay: "1.8s" },
];

interface AIIconProps {
  className?: string;
  size?: number;
  animated?: boolean;
}

/**
 * Sleek AI spark icon - modern and minimal with animated spikes
 */
export function AISparkIcon({ className, size = 20, animated = true }: AIIconProps) {
  const uniqueId = useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {animated && (
        <style>{`
          @keyframes spike-pulse-${uniqueId.replace(/:/g, "")} {
            0%, 100% { opacity: 0.4; transform: scale(0.8); }
            50% { opacity: 1; transform: scale(1.05); }
          }
          .spike-${uniqueId.replace(/:/g, "")} {
            transform-origin: center;
            animation: spike-pulse-${uniqueId.replace(/:/g, "")} 2.5s ease-in-out infinite;
          }
        `}</style>
      )}

      {/* Cardinal sparks (up, down, left, right), then the diagonals with staggered delays */}
      {ICON_PAINT_ORDER.map(({ ray, delay }) => {
        const { d, kind } = CUE_SPARK_RAYS[ray];
        // data-ray: the voice lamp renders this same icon and stretches each ray by index.
        if (kind === "cardinal") return <path key={ray} data-ray={ray} d={d} fill="currentColor" />;
        return (
          <path
            key={ray}
            data-ray={ray}
            className={animated ? `spike-${uniqueId.replace(/:/g, "")}` : undefined}
            style={animated ? { animationDelay: delay } : { opacity: CUE_SPARK_DIAGONAL_OPACITY }}
            d={d}
            fill="currentColor"
          />
        );
      })}
    </svg>
  );
}

/**
 * Minimal AI icon - just the core symbol, super clean
 */
export function AIIconMinimal({ className, size = 20 }: AIIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Central star burst */}
      <path
        d="M12 2L13.5 9.5L21 8L14.5 12L21 16L13.5 14.5L12 22L10.5 14.5L3 16L9.5 12L3 8L10.5 9.5L12 2Z"
        fill="currentColor"
        opacity="0.9"
      />
    </svg>
  );
}

/**
 * Gradient AI icon with animated glow effect
 */
export function AIGlowIcon({ className, size = 20, animated = false }: AIIconProps) {
  const id = useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn(animated && "animate-spin-slow", className)}
      style={{ animationDuration: "8s" }}
    >
      <defs>
        <radialGradient id={`${id}-grad`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="currentColor" stopOpacity="1" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0.3" />
        </radialGradient>
      </defs>

      {/* Outer glow ring */}
      <circle
        cx="12"
        cy="12"
        r="10"
        stroke={`url(#${id}-grad)`}
        strokeWidth="1"
        fill="none"
        opacity="0.3"
      />

      {/* Inner structure */}
      <circle cx="12" cy="12" r="3" fill="currentColor" />

      {/* Orbital dots */}
      <circle cx="12" cy="5" r="1.5" fill="currentColor" opacity="0.8" />
      <circle cx="18" cy="9.5" r="1.5" fill="currentColor" opacity="0.8" />
      <circle cx="18" cy="14.5" r="1.5" fill="currentColor" opacity="0.8" />
      <circle cx="12" cy="19" r="1.5" fill="currentColor" opacity="0.8" />
      <circle cx="6" cy="14.5" r="1.5" fill="currentColor" opacity="0.8" />
      <circle cx="6" cy="9.5" r="1.5" fill="currentColor" opacity="0.8" />
    </svg>
  );
}
