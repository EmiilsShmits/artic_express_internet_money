"use client";

import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { SAMPLE_ID, watchResearch } from "@/ux/api";
import { RESEARCH_STEPS, SAMPLE_BUSINESS } from "@/ux/sample-data";
import { useSession } from "@/ux/session";
import { Fresh } from "@/components/Fresh";
import type { ResearchProgress } from "@/ux/types";
import { Arrow, Check, Icon } from "@/components/Doodles";
import { Sky } from "@/components/Sky";
import { Button, EASE, RollingNumber } from "@/components/ui";

const START: ResearchProgress = {
  percent: 0,
  step: 0,
  steps: RESEARCH_STEPS,
  counters: { pagesRead: 0, placesCompared: 0, yearsBack: 0 },
  year: 2026,
  trail: [],
  done: false,
};

/** Soft rings that spread out from the centre, one after the other. */
const RIPPLES = [
  { color: "#fff", peak: 0.9 },
  { color: "var(--color-accent)", peak: 0.32 },
  { color: "#fff", peak: 0.9 },
];
const RIPPLE_SECONDS = 3.6;
/** Ring size as a share of the box: just outside the progress ring, and at the edge. */
const RIPPLE_NEAR = 0.47;
const RIPPLE_FAR = 1;

/** Little pages that fly in to be read. */
const PAGES = Array.from({ length: 10 }, (_, i) => {
  const a = ((i * 137.5) / 180) * Math.PI;
  // Rounded so the server and the browser print the same numbers.
  return {
    x: Math.round(Math.cos(a) * 250),
    y: Math.round(Math.sin(a) * 250),
    delay: i * 0.6,
  };
});

/** A new visit to this step starts clean, even though the last one is kept in the background. */
export default function LookingPage() {
  return (
    <Fresh>
      <LookingScreen />
    </Fresh>
  );
}

function LookingScreen() {
  const router = useRouter();
  const { session, ready } = useSession();
  const [p, setP] = useState<ResearchProgress>(START);

  useEffect(() => {
    if (!ready) return;
    return watchResearch(session.checkupId ?? SAMPLE_ID, setP);
  }, [ready, session.checkupId]);

  useEffect(() => {
    if (!p.done || p.error) return;
    const id = window.setTimeout(() => router.push("/found"), 2600);
    return () => window.clearTimeout(id);
  }, [p.done, p.error, router]);

  const site = session.website || SAMPLE_BUSINESS.website;
  const timeTravel = !p.live && !p.done && p.step === 3;
  const lastSeen = p.trail[p.trail.length - 1];

  return (
    <div className="relative -mt-[76px] flex flex-1 flex-col items-center justify-center overflow-hidden px-5 pb-20 pt-[76px] text-center">
      <Sky />

      <motion.p
        className="relative rounded-full bg-white/80 px-4 py-1.5 text-[15px] font-medium text-ink-soft shadow-card backdrop-blur"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE }}
      >
        Looking into <span className="font-semibold text-ink">{site}</span>
      </motion.p>

      {/* The ripples */}
      <div className="relative mt-2 grid size-[300px] place-items-center sm:size-[400px]">
        {!p.done &&
          PAGES.map((pg, i) => (
            <motion.div
              key={i}
              aria-hidden
              className="absolute h-12 w-10 rounded-lg bg-white p-1.5 shadow-card"
              initial={{ x: pg.x, y: pg.y, opacity: 0, scale: 1 }}
              animate={{ x: 0, y: 0, opacity: [0, 0.95, 0.95, 0], scale: [1, 1, 0.92, 0.5] }}
              transition={{
                duration: 3.4,
                delay: pg.delay,
                repeat: Infinity,
                repeatDelay: 2.6,
                ease: [0.45, 0, 0.55, 1],
              }}
            >
              <span className="block h-1 w-5 rounded bg-ink/25" />
              <span className="mt-1 block h-1 w-6 rounded bg-ink/10" />
              <span className="mt-1 block h-1 w-4 rounded bg-ink/10" />
            </motion.div>
          ))}

        {/* Rings spread out while we look around, and draw back in while we look back in time. */}
        {p.done ? (
          <motion.span
            key="ripple-done"
            aria-hidden
            className="absolute inset-0 size-full rounded-full border-[1.5px]"
            style={{ borderColor: "var(--color-leaf)" }}
            initial={{ opacity: 0, scale: RIPPLE_NEAR }}
            animate={{ opacity: 0.4, scale: 0.62 }}
            transition={{ duration: 0.9, ease: EASE }}
          />
        ) : (
          RIPPLES.map((ring, i) => {
            const delay = (i * RIPPLE_SECONDS) / RIPPLES.length;
            return (
              <motion.span
                key={`${timeTravel ? "in" : "out"}-${i}`}
                aria-hidden
                className="absolute inset-0 size-full rounded-full border-[1.5px]"
                style={{ borderColor: ring.color }}
                initial={{ opacity: 0, scale: timeTravel ? RIPPLE_FAR : RIPPLE_NEAR }}
                animate={{
                  opacity: [0, ring.peak, 0],
                  scale: timeTravel ? [RIPPLE_FAR, RIPPLE_NEAR] : [RIPPLE_NEAR, RIPPLE_FAR],
                }}
                transition={{
                  duration: RIPPLE_SECONDS,
                  delay,
                  repeat: Infinity,
                  ease: "easeOut",
                  opacity: {
                    duration: RIPPLE_SECONDS,
                    delay,
                    repeat: Infinity,
                    ease: "linear",
                    times: timeTravel ? [0, 0.7, 1] : [0, 0.3, 1],
                  },
                }}
              />
            );
          })
        )}

        {/* Progress ring */}
        <svg viewBox="0 0 420 420" className="absolute inset-0 size-full -rotate-90" aria-hidden>
          <circle cx="210" cy="210" r="94" fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="5" />
          <motion.circle
            cx="210"
            cy="210"
            r="94"
            fill="none"
            stroke={p.done ? "var(--color-leaf)" : "var(--color-accent)"}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 94}
            animate={{ strokeDashoffset: 2 * Math.PI * 94 * (1 - p.percent / 100) }}
            transition={{ ease: "linear", duration: 0.15 }}
          />
        </svg>

        {/* Centre */}
        <motion.div
          className={`relative grid size-[120px] place-items-center rounded-full shadow-float transition-colors duration-500 sm:size-[160px] ${
            p.done ? "bg-leaf text-white" : timeTravel ? "bg-lilac" : "bg-white"
          }`}
          animate={p.done ? { scale: 1 } : { scale: [1, 1.03, 1] }}
          transition={
            p.done
              ? { duration: 0.6, ease: EASE }
              : { repeat: Infinity, duration: 2.6, ease: "easeInOut" }
          }
        >
          <AnimatePresence mode="wait">
            {p.done ? (
              <motion.div
                key="done"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, ease: EASE }}
              >
                <Check className="size-16 sm:size-20" draw />
              </motion.div>
            ) : timeTravel ? (
              <motion.div
                key="year"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={{ duration: 0.35, ease: EASE }}
              >
                <p className="text-[12px] font-semibold uppercase tracking-wider text-ink/60">back to</p>
                <p className="font-display text-[38px] font-semibold leading-none tabular-nums sm:text-[50px]">
                  {p.year}
                </p>
              </motion.div>
            ) : (
              <motion.div
                key="shop"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={{ duration: 0.35, ease: EASE }}
              >
                <Icon name="shop" className="size-12 sm:size-16" />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* What is happening, in plain words */}
      <div className="relative mt-1 min-h-[104px]">
        <AnimatePresence mode="wait">
          <motion.h1
            key={p.done ? "done" : p.step}
            className="text-[clamp(1.9rem,4.6vw,3rem)] font-semibold leading-tight"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.4, ease: EASE }}
          >
            {p.error ? (
              <>The research stopped.</>
            ) : p.done ? (
              <>
                Done. We found <span className="text-leaf">{p.foundCount} things</span>.
              </>
            ) : (
              <>{p.steps[p.step]}…</>
            )}
          </motion.h1>
        </AnimatePresence>
        <div className="mt-2 h-6 text-[15px] text-ink-faint">
          <AnimatePresence mode="wait">
            {p.error ? (
              <motion.p key="error" role="alert" className="text-rose">
                {p.error}
              </motion.p>
            ) : !p.done && lastSeen && (
              <motion.p
                key={lastSeen}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: EASE }}
              >
                Just looked at: {lastSeen}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Step dots */}
      <div className="relative flex items-center gap-2" aria-hidden>
        {p.steps.map((s, i) => (
          <motion.span
            key={i}
            className="h-2 rounded-full"
            animate={{
              width: !p.done && i === p.step ? 28 : 8,
              backgroundColor:
                p.done || i < p.step
                  ? "var(--color-leaf)"
                  : i === p.step
                    ? "var(--color-accent)"
                    : "rgba(20,23,28,0.12)",
            }}
            transition={{ duration: 0.45, ease: EASE }}
          />
        ))}
      </div>

      {/* Counters. Only the sample has them: the real research does not count pages yet. */}
      {!p.live && (
        <div className="relative mt-8 grid w-full max-w-[520px] grid-cols-3 gap-3">
          <Counter value={p.counters.pagesRead} label="pages read" />
          <Counter value={p.counters.placesCompared} label="places compared" />
          <Counter value={p.counters.yearsBack} label="years looked back" />
        </div>
      )}

      <div className="relative mt-8 flex h-14 items-center">
        {p.error ? (
          <Button href="/" size="lg">
            Start again
            <Arrow className="size-5" />
          </Button>
        ) : p.done ? (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
          >
            <Button href="/found" size="lg">
              Show me
              <Arrow className="size-5" />
            </Button>
          </motion.div>
        ) : (
          <p className="flex items-center gap-2 text-[14px] text-ink-faint">
            <span className="rounded-full bg-white/80 px-3 py-1 font-medium text-ink-soft shadow-card backdrop-blur">
              Deep research by <span className="font-semibold text-ink">Keenable</span>
            </span>
            You can sit back. {p.live ? "This takes a few minutes." : "This takes about a minute."}
          </p>
        )}
      </div>
    </div>
  );
}

function Counter({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-2xl bg-white/80 px-3 py-3 shadow-card backdrop-blur">
      <RollingNumber value={value} className="font-display text-[30px] font-semibold leading-none sm:text-[34px]" />
      <p className="mt-1 text-[13px] font-medium text-ink-soft">{label}</p>
    </div>
  );
}
