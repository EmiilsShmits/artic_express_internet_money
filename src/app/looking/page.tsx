"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SAMPLE_ID, watchResearch } from "@/ux/api";
import { RESEARCH_STEPS, SAMPLE_BUSINESS } from "@/ux/sample-data";
import { useSession } from "@/ux/session";
import { Fresh } from "@/components/Fresh";
import type { ResearchProgress } from "@/ux/types";
import { Arrow } from "@/components/Doodles";
import { LoaderCircle, SkyFrame } from "@/components/SkyFrame";
import { Button } from "@/components/ui";

const START: ResearchProgress = {
  percent: 0,
  step: 0,
  steps: RESEARCH_STEPS,
  counters: { pagesRead: 0, placesCompared: 0, yearsBack: 0 },
  year: 2026,
  trail: [],
  done: false,
};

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
    // The same sky card as the start screen: the circle appears where the words were.
    <SkyFrame>
      <LoaderCircle percent={p.percent} state={p.error ? "error" : finished ? "done" : "busy"} />

      {/* One quiet line, placed under the circle so the circle itself stays dead centre. */}
      <div className="absolute inset-x-0 top-[calc(50%+128px)] z-10 flex flex-col items-center gap-3 px-5 text-center">
        {p.error ? (
          <>
            <p role="alert" className="max-w-md rounded-2xl bg-white/80 px-4 py-2 text-[16px] font-medium text-rose backdrop-blur">
              {p.error}
            </p>
            <Button href="/" size="lg">
              Start again
              <Arrow className="size-5" />
            </Button>
          </>
        ) : (
          <>
            <p className="text-[18px] font-semibold text-ink">
              {finished ? `Found ${p.foundCount ?? "some"} things` : site}
            </p>
            <p className="text-[13px] text-ink-soft">
              Research by <span className="font-semibold text-ink">Keenable</span>
            </p>
          </>
        )}
      </div>
    </SkyFrame>
  );
}
