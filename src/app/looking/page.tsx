"use client";

import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { SAMPLE_ID, watchResearch } from "@/ux/api";
import { RESEARCH_STEPS, SAMPLE_BUSINESS } from "@/ux/sample-data";
import { useSession } from "@/ux/session";
import { Fresh } from "@/components/Fresh";
import type { ResearchProgress } from "@/ux/types";
import { Arrow, Check } from "@/components/Doodles";
import { Sky } from "@/components/Sky";
import { Cloud, SKY_CIRCLE } from "@/components/SkyFrame";
import { Button, EASE } from "@/components/ui";

const START: ResearchProgress = {
  percent: 0,
  step: 0,
  steps: RESEARCH_STEPS,
  counters: { pagesRead: 0, placesCompared: 0, yearsBack: 0 },
  year: 2026,
  trail: [],
  done: false,
};

const SIZE = SKY_CIRCLE * 2;
/** The progress ring sits just outside the circle. */
const RING = SKY_CIRCLE + 12;
const RING_BOX = (RING + 6) * 2;

/** Small clouds that drift in from all around and melt into the circle. */
const CLOUDS = Array.from({ length: 9 }, (_, i) => {
  const a = ((i * 137.5) / 180) * Math.PI;
  const far = 250 + (i % 3) * 40;
  // Rounded so the server and the browser print the same numbers.
  return {
    x: Math.round(Math.cos(a) * far),
    y: Math.round(Math.sin(a) * far * 0.72),
    size: 44 + (i % 3) * 14,
    delay: i * 0.75,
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

  const finished = p.done && !p.error;

  useEffect(() => {
    if (!finished) return;
    const id = window.setTimeout(() => router.push("/found"), 1500);
    return () => window.clearTimeout(id);
  }, [finished, router]);

  const site = session.website || SAMPLE_BUSINESS.website;

  return (
    // Same box as the start screen's card, so the circle sits exactly where the card closed.
    <div className="relative -mt-[76px] flex h-[100svh] min-h-[520px] flex-col items-center justify-center overflow-hidden">
      <div className="relative grid place-items-center" style={{ width: SIZE, height: SIZE }}>
        {!p.done &&
          !p.error &&
          CLOUDS.map((c, i) => (
            <motion.div
              key={i}
              aria-hidden
              className="absolute text-sky-mid"
              style={{ width: c.size }}
              initial={{ x: c.x, y: c.y, opacity: 0, scale: 1 }}
              animate={{ x: 0, y: 0, opacity: [0, 1, 1, 0], scale: [1, 1, 0.8, 0.4] }}
              transition={{
                duration: 4.2,
                delay: c.delay,
                repeat: Infinity,
                repeatDelay: 2.4,
                ease: [0.45, 0, 0.55, 1],
              }}
            >
              <Cloud className="w-full" />
            </motion.div>
          ))}

        {/* Progress ring */}
        <svg
          viewBox={`0 0 ${RING_BOX} ${RING_BOX}`}
          className="absolute -rotate-90"
          style={{ width: RING_BOX, height: RING_BOX }}
          aria-hidden
        >
          <circle cx={RING_BOX / 2} cy={RING_BOX / 2} r={RING} fill="none" stroke="var(--color-sky-low)" strokeWidth="4" />
          <motion.circle
            cx={RING_BOX / 2}
            cy={RING_BOX / 2}
            r={RING}
            fill="none"
            stroke={p.error ? "var(--color-rose)" : p.done ? "var(--color-leaf)" : "var(--color-accent)"}
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * RING}
            animate={{ strokeDashoffset: 2 * Math.PI * RING * (1 - p.percent / 100) }}
            transition={{ ease: "linear", duration: 0.15 }}
          />
        </svg>

        {/* The piece of sky */}
        <motion.div
          className="relative grid size-full place-items-center overflow-hidden rounded-full"
          animate={finished ? { scale: [1, 1.06, 1] } : p.error ? { scale: 1 } : { scale: [1, 1.035, 1] }}
          transition={
            finished || p.error
              ? { duration: 0.7, ease: EASE }
              : { repeat: Infinity, duration: 2.8, ease: "easeInOut" }
          }
        >
          <Sky clouds={false} fade="none" />
          <AnimatePresence>
            {finished && (
              <motion.div
                className="relative grid size-20 place-items-center rounded-full bg-white text-leaf shadow-float"
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, ease: EASE }}
              >
                <Check className="size-11" draw />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* One quiet line, placed under the circle so the circle itself stays dead centre. */}
      <div className="absolute inset-x-0 top-[calc(50%+140px)] flex flex-col items-center gap-3 px-5 text-center">
        {p.error ? (
          <>
            <p role="alert" className="max-w-md text-[16px] font-medium text-rose">
              {p.error}
            </p>
            <Button href="/" size="lg">
              Start again
              <Arrow className="size-5" />
            </Button>
          </>
        ) : (
          <>
            <motion.p
              className="text-[17px] font-medium text-ink"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.3 }}
            >
              {finished ? `Found ${p.foundCount ?? ""} things`.replace("  ", " ") : site}
            </motion.p>
            <motion.p
              className="text-[13px] text-ink-faint"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.5 }}
            >
              Research by <span className="font-semibold text-ink-soft">Keenable</span>
            </motion.p>
          </>
        )}
      </div>
    </div>
  );
}
