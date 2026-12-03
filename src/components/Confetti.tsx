"use client";

import { motion } from "motion/react";

const COLORS = [
  "var(--color-accent)",
  "#9cc6f5",
  "var(--color-leaf)",
  "#f1cb55",
  "#b9abef",
  "#f2a996",
];

// Fixed "random" spread, so the server and the browser draw the same thing.
const PIECES = Array.from({ length: 30 }, (_, i) => {
  const a = (i * 137.5 * Math.PI) / 180;
  const reach = 140 + ((i * 53) % 180);
  return {
    x: Math.round(Math.cos(a) * reach),
    y: Math.round(Math.sin(a) * reach * 0.8) - 60,
    rotate: (i * 71) % 360,
    color: COLORS[i % COLORS.length],
    round: i % 3 === 0,
    delay: (i % 7) * 0.02,
    w: 7 + (i % 4) * 2,
  };
});

const SECONDS = 2.8;

/** A soft burst of paper pieces from the centre of its parent. */
export function Confetti() {
  return (
    <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-10">
      {PIECES.map((p, i) => (
        <motion.span
          key={i}
          className="absolute block"
          style={{
            width: p.w,
            height: p.round ? p.w : p.w * 1.7,
            background: p.color,
            borderRadius: p.round ? 999 : 3,
          }}
          initial={{ x: 0, y: 0, opacity: 0, scale: 0.4, rotate: 0 }}
          animate={{
            x: p.x,
            y: [0, p.y, p.y + 200],
            opacity: [0, 0.9, 0.9, 0],
            scale: 1,
            rotate: p.rotate + 140,
          }}
          transition={{
            duration: SECONDS,
            delay: 0.15 + p.delay,
            ease: [0.16, 0.84, 0.44, 1],
            y: { duration: SECONDS, delay: 0.15 + p.delay, times: [0, 0.34, 1], ease: "easeOut" },
            opacity: { duration: SECONDS, delay: 0.15 + p.delay, times: [0, 0.08, 0.62, 1] },
          }}
        />
      ))}
    </div>
  );
}
