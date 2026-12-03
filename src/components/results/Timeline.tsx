"use client";

import { motion } from "motion/react";
import type { TimelineEntry } from "@/ux/types";
import { EASE } from "@/components/ui";

/** What changed at places nearby, found by looking back in time. */
export function Timeline({ entries }: { entries: TimelineEntry[] }) {
  return (
    <div className="sky-panel rounded-card p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-[22px] font-semibold leading-tight">What changed around you this year</h3>
        <span className="rounded-full bg-white/80 px-3 py-1 text-[13px] font-semibold text-ink">
          We looked back 5 years
        </span>
      </div>

      <div className="relative mt-8 grid gap-8 md:grid-cols-3 md:gap-5">
        {/* The line through time */}
        <motion.span
          aria-hidden
          className="absolute left-[7px] top-[7px] hidden h-0.5 origin-left bg-ink/10 md:block md:w-[calc(100%-14px)]"
          initial={{ scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1.1, ease: EASE }}
        />
        {entries.map((e, i) => (
          <motion.div
            key={e.who + e.when}
            className="relative"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.3 + i * 0.3, ease: EASE }}
          >
            <span className="relative block size-4 rounded-full bg-accent ring-4 ring-white" />
            {/* The "!" is needed: the eyebrow class sets its own colour. */}
            <p className="eyebrow mt-4 text-accent-deep!">{e.when}</p>
            <p className="mt-2 text-[18px] font-semibold leading-tight">{e.who}</p>
            <p className="mt-1 text-[16px] leading-snug text-ink-soft">{e.changed}</p>
            <p className="mt-2 text-[15px] font-semibold leading-snug text-leaf">→ {e.result}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
