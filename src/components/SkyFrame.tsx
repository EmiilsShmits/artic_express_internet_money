"use client";

import type { ReactNode } from "react";
import { Sky } from "@/components/Sky";

/** Radius of the small sky circle the big card shrinks into, and the loader starts from. */
export const SKY_CIRCLE = 100;

/**
 * The whole screen as one card: white ground, and a big rounded piece of sky
 * that fills the window. Nothing scrolls. With `shrink`, the card closes into
 * a small circle in the middle (the start of the research).
 */
export function SkyFrame({ children, shrink = false }: { children: ReactNode; shrink?: boolean }) {
  return (
    // Pulled up behind the header (76px), so the card starts at the very top.
    <div className="relative -mt-[76px] h-[100svh] min-h-[520px] px-3 pb-6 pt-3 sm:px-5 sm:pb-8 sm:pt-4">
      {/* The shadow has its own layer: the card below is cut to a shape, which would cut its shadow off too. */}
      <div
        className={`h-full rounded-[28px] transition-shadow duration-300 sm:rounded-[40px] ${
          shrink ? "" : "shadow-[0_0_0_1px_rgba(28,60,110,0.06),0_2px_6px_rgba(28,60,110,0.06),0_30px_60px_-24px_rgba(28,72,140,0.38)]"
        }`}
      >
        <div
          className="relative flex h-full flex-col items-center justify-center overflow-hidden rounded-[28px] px-5 pb-8 pt-[76px] transition-[clip-path] duration-700 ease-[cubic-bezier(0.65,0,0.35,1)] sm:rounded-[40px]"
          style={{ clipPath: shrink ? `circle(${SKY_CIRCLE}px at 50% 50%)` : "circle(150% at 50% 50%)" }}
        >
          <Sky fade="none" />
          {children}
        </div>
      </div>
    </div>
  );
}

/** A small soft cloud. Colour comes from `className` (text colour). */
export function Cloud({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 40" fill="currentColor" aria-hidden className={className}>
      <path d="M17 36a12 12 0 0 1-1.6-23.9A16 16 0 0 1 46.200 14.500 11 11 0 0 1 48 36Z" />
    </svg>
  );
}
