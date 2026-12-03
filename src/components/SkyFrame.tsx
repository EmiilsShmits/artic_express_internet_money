"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import { Check, Sparkle } from "@/components/Doodles";
import { Sky } from "@/components/Sky";
import { EASE } from "@/components/ui";

/**
 * The whole screen as one card: white ground, and a big rounded piece of sky
 * with slow clouds that fills the window. Nothing scrolls.
 */
export function SkyFrame({ children }: { children: ReactNode }) {
  return (
    // Pulled up behind the header (76px), so the card starts at the very top.
    <div className="relative -mt-[76px] h-[100svh] min-h-[520px] px-3 pb-6 pt-3 sm:px-5 sm:pb-8 sm:pt-4">
      <div className="relative flex h-full flex-col items-center justify-center overflow-hidden rounded-[28px] px-5 pb-8 pt-[76px] shadow-[0_0_0_1px_rgba(28,60,110,0.06),0_2px_6px_rgba(28,60,110,0.06),0_30px_60px_-24px_rgba(28,72,140,0.38)] sm:rounded-[40px]">
        <Sky fade="none" />
        {children}
      </div>
    </div>
  );
}

const CIRCLE = 168;
const RING = CIRCLE / 2 + 12;
const RING_BOX = (RING + 4) * 2;
const RIPPLES = [0, 1, 2];
const RIPPLE_SECONDS = 4.5;

/**
 * The research, as one calm circle in the middle of the sky card: soft rings
 * spread out from it, and a thin line around it fills as the work goes on.
 * Put it inside a <SkyFrame>; it centres itself in the card.
 */
export function LoaderCircle({
  percent,
  state = "busy",
}: {
  /** 0–100. */
  percent: number;
  state?: "busy" | "done" | "error";
}) {
  const busy = state === "busy";
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden>
      <div className="relative grid place-items-center" style={{ width: CIRCLE, height: CIRCLE }}>
        {busy &&
          RIPPLES.map((i) => (
            <motion.span
              key={i}
              className="absolute inset-0 rounded-full border border-white"
              initial={{ opacity: 0, scale: 1 }}
              animate={{ opacity: [0, 0.8, 0], scale: [1, 3.4] }}
              transition={{
                duration: RIPPLE_SECONDS,
                delay: (i * RIPPLE_SECONDS) / RIPPLES.length,
                repeat: Infinity,
                ease: "easeOut",
              }}
            />
          ))}

        <svg
          viewBox={`0 0 ${RING_BOX} ${RING_BOX}`}
          className="absolute -rotate-90"
          style={{ width: RING_BOX, height: RING_BOX }}
        >
          <circle cx={RING_BOX / 2} cy={RING_BOX / 2} r={RING} fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="3" />
          <motion.circle
            cx={RING_BOX / 2}
            cy={RING_BOX / 2}
            r={RING}
            fill="none"
            stroke={state === "error" ? "var(--color-rose)" : state === "done" ? "var(--color-leaf)" : "var(--color-accent)"}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * RING}
            animate={{ strokeDashoffset: 2 * Math.PI * RING * (1 - percent / 100) }}
            transition={{ ease: "linear", duration: 0.15 }}
          />
        </svg>

        <motion.div
          className="grid size-full place-items-center rounded-full bg-white/75 shadow-float backdrop-blur-md"
          animate={busy ? { scale: [1, 1.04, 1] } : { scale: 1 }}
          transition={busy ? { repeat: Infinity, duration: 2.8, ease: "easeInOut" } : { duration: 0.5, ease: EASE }}
        >
          {state === "done" ? (
            <motion.span
              className="text-leaf"
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, ease: EASE }}
            >
              <Check className="size-16" draw />
            </motion.span>
          ) : (
            <motion.span
              className={state === "error" ? "text-rose" : "text-accent"}
              animate={busy ? { rotate: 360 } : { rotate: 0 }}
              transition={busy ? { repeat: Infinity, duration: 9, ease: "linear" } : { duration: 0.3 }}
            >
              <Sparkle className="size-9" />
            </motion.span>
          )}
        </motion.div>
      </div>
    </div>
  );
}
