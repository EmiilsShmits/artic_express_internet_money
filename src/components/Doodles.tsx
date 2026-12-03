"use client";

import { motion } from "motion/react";
import type { IconName } from "@/ux/types";

export function Sparkle({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M12 1.5c.5 5.6 3.4 8.500 9 10.500-5.600 2-8.500 4.900-9 10.500-.5-5.600-3.400-8.500-9-10.500 5.600-2 8.500-4.900 9-10.500Z" />
    </svg>
  );
}

export function Check({ className = "", draw = false }: { className?: string; draw?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <motion.path
        d="M5 12.5 10 17.500 19.500 7"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={draw ? { pathLength: 0 } : false}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
      />
    </svg>
  );
}

export function Lock({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <rect x="5" y="10.500" width="14" height="10" rx="3" stroke="currentColor" strokeWidth="2" />
      <path d="M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function Arrow({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <path
        d="M4.500 12h14m-5.500-6 6 6-6 6"
        stroke="currentColor"
        strokeWidth="2.400"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const ICONS: Record<IconName, React.ReactNode> = {
  shop: (
    <>
      <path d="M5 11v8.500h14V11" />
      <path d="M3.500 6.500 5 4h14l1.500 2.500c0 2-1.500 3.500-3.200 3.500S14.300 8.700 14.300 6.800c0 1.900-1 3.200-2.300 3.200S9.700 8.700 9.700 6.800C9.700 8.700 8.400 10 6.700 10S3.500 8.500 3.500 6.500Z" />
      <path d="M10 19.500v-4.500h4v4.500" />
    </>
  ),
  neighbours: (
    <>
      <path d="M3 19.500V11l4.500-3.500L12 11v8.500" />
      <path d="M12 19.500V8.500L16.500 5 21 8.500v11" />
      <path d="M2 19.500h20M6.500 14v2M16.500 11.500v2.500" />
    </>
  ),
  posts: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="4.500" />
      <circle cx="12" cy="12" r="3.600" />
      <circle cx="16.700" cy="7.300" r="0.600" fill="currentColor" />
    </>
  ),
  coins: (
    <>
      <ellipse cx="9.500" cy="8" rx="5.500" ry="3" />
      <path d="M4 8v4c0 1.700 2.500 3 5.500 3" />
      <ellipse cx="14.500" cy="15" rx="5.500" ry="3" />
      <path d="M9 15v2.500c0 1.700 2.500 3 5.500 3s5.500-1.300 5.500-3V15" />
    </>
  ),
  cube: (
    <>
      <path d="m12 3 8 4.500v9L12 21l-8-4.500v-9L12 3Z" />
      <path d="m4 7.500 8 4.500 8-4.500M12 12v9" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12.500" r="8" />
      <path d="M12 8v4.800l3 1.800M9.500 2.500h5" />
    </>
  ),
  spark: <path d="M12 3c.4 4.600 2.800 7 7.500 9-4.700 2-7.100 4.400-7.500 9-.4-4.600-2.800-7-7.500-9 4.700-2 7.100-4.400 7.500-9Z" />,
  wand: (
    <>
      <path d="m4 20 11-11M13 7l4 4" />
      <path d="M18 3v3M16.500 4.500h3M20 10v2M19 11h2M8 3v2M7 4h2" />
    </>
  ),
  cloud: (
    <path d="M7 18.500a4.500 4.500 0 0 1-.6-8.960 6 6 0 0 1 11.500 1.100A4 4 0 0 1 17 18.500H7Z" />
  ),
  boat: (
    <>
      <path d="M3 15.500h18l-2.500 4.500h-13L3 15.500Z" />
      <path d="M12 3.500v9.500M12 4.500l6 8.500h-6M12 7.500 7.500 13H12" />
    </>
  ),
  search: (
    <>
      <circle cx="10.500" cy="10.500" r="6" />
      <path d="m15 15 5.500 5.500" />
    </>
  ),
};

/** Small line icons with rounded ends. */
export function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      {ICONS[name]}
    </svg>
  );
}
