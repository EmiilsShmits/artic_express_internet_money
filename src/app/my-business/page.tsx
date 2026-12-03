"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { getFindings, getPastCheckups, getWatchPlans, startWatching } from "@/ux/api";
import { SAMPLE_WATCH_MESSAGES } from "@/ux/sample-data";
import { useSession } from "@/ux/session";
import type { Findings, PastCheckup, WatchPlan } from "@/ux/types";
import { Arrow, Check, Icon } from "@/components/Doodles";
import { Button, EASE, Eyebrow, Page, ProgressRing, RollingNumber } from "@/components/ui";

export default function MyBusinessPage() {
  const { session, update, ready } = useSession();
  const [findings, setFindings] = useState<Findings | null>(null);
  const [past, setPast] = useState<PastCheckup[]>([]);
  const plans = getWatchPlans();
  const [planId, setPlanId] = useState<WatchPlan["id"]>("weekly");
  const [busy, setBusy] = useState(false);

  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([getFindings(session.checkupId), getPastCheckups()])
      .then(([f, p]) => {
        if (!alive) return;
        setFindings(f);
        setPast(p);
      })
      .catch((error: Error) => alive && setProblem(error.message));
    return () => {
      alive = false;
    };
  }, [session.checkupId]);

  if (problem) {
    return (
      <Page width="max-w-xl" className="text-center">
        <h1 className="mt-16 text-[40px] font-semibold leading-tight">Nothing here yet.</h1>
        <p className="mt-3 text-[18px] text-ink-soft">{problem}</p>
        <div className="mt-8">
          <Button href="/" size="lg">
            Start a check-up
          </Button>
        </div>
      </Page>
    );
  }

  if (!findings || !ready) return <Page>{null}</Page>;

  // A real check-up opens as a whole, and the server says whether it is open.
  const mine = findings.cards.filter((c) =>
    findings.live ? Boolean(findings.unlocked) : session.unlocked.includes(c.id),
  );
  const fixes = mine.flatMap((c) => c.fixes);
  const done = fixes.filter((f) => session.done.includes(f.id)).length;
  const plan = plans.find((p) => p.id === planId)!;
  const watching = plans.find((p) => p.id === session.watching);

  const watch = async () => {
    setBusy(true);
    await startWatching(planId);
    update({ watching: planId });
    setBusy(false);
  };

  return (
    <Page width="max-w-5xl">
      <Eyebrow>Good to see you</Eyebrow>
      <h1 className="mt-3 text-[clamp(2.3rem,5.4vw,3.8rem)] font-semibold leading-[1.02]">
        {findings.business.name}
      </h1>
      <p className="mt-2 text-[17px] text-ink-soft">
        {[findings.business.area, session.website || findings.business.website].filter(Boolean).join(" · ")}
      </p>

      <div className="mt-9 grid gap-6 md:grid-cols-2">
        {/* Progress */}
        <motion.div
          className="flex items-center gap-5 rounded-card bg-card p-6 shadow-card"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1, ease: EASE }}
        >
          <ProgressRing value={done} total={fixes.length} size={108}>
            <span className="font-display text-[30px] font-semibold leading-none tabular-nums">
              {done}
              <span className="text-[17px] text-ink-faint">/{fixes.length}</span>
            </span>
          </ProgressRing>
          <div>
            <h2 className="text-[24px] font-semibold leading-tight">
              {mine.length === 0 ? "Your results are still closed" : done === 0 ? "Your results are ready" : "You're moving"}
            </h2>
            <p className="mt-1 text-[16px] leading-snug text-ink-soft">
              {mine.length === 0
                ? "Pick what you want to see and it opens."
                : `${fixes.length - done} things left to do.`}
            </p>
            <div className="mt-4">
              <Button href={mine.length === 0 ? "/found" : "/results"}>
                {mine.length === 0 ? "See what we found" : "Open my results"} <Arrow className="size-4" />
              </Button>
            </div>
          </div>
        </motion.div>

        {/* Check again */}
        <motion.div
          className="sky-panel flex flex-col justify-between rounded-card p-6"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.18, ease: EASE }}
        >
          <div>
            <h2 className="text-[24px] font-semibold leading-tight">Fixed a few things?</h2>
            <p className="mt-1 text-[16px] leading-snug text-ink-soft">
              We look again and show you what got better since last time.
            </p>
          </div>
          <div className="mt-4">
            <Button href="/looking" variant="primary">
              Check again. Looking is free
            </Button>
          </div>
        </motion.div>
      </div>

      {/* Past check-ups */}
      <section className="mt-12">
        <h2 className="text-[26px] font-semibold leading-tight">Your check-ups</h2>
        <ul className="mt-4 divide-y divide-line overflow-hidden rounded-card bg-card shadow-card">
          {past.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-x-5 gap-y-1 px-6 py-4">
              <span className="font-display text-[20px] leading-none">{c.date}</span>
              <span className="flex-1 text-[16px] text-ink-soft">{c.note}</span>
              <span className="text-[15px] font-semibold">{c.things} things found</span>
              <span className="rounded-full bg-leaf-soft px-3 py-1 text-[14px] font-semibold text-leaf">
                {done} fixed
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Keep watch */}
      <section id="watch" className="sky-panel mt-14 scroll-mt-8 overflow-hidden rounded-[2rem]">
        <div className="grid gap-10 p-7 sm:p-10 md:grid-cols-[1.1fr_0.9fr]">
          <div>
            <Eyebrow>Never miss a thing</Eyebrow>
            <h2 className="mt-3 text-[clamp(2rem,4.4vw,3.2rem)] font-semibold leading-[1.03]">
              Let us keep watch.
            </h2>
            <p className="mt-4 max-w-md text-[18px] leading-relaxed text-ink-soft">
              Places near you change prices, start offers and try new things all
              the time. We watch them for you and send one short message with
              what to do about it.
            </p>

            <AnimatePresence mode="wait">
              {watching ? (
                <motion.div
                  key="on"
                  className="mt-7 flex items-center gap-3 rounded-2xl bg-white px-5 py-4 shadow-card"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, ease: EASE }}
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-leaf text-white">
                    <Check className="size-5" draw />
                  </span>
                  <p className="text-[17px] font-semibold leading-snug">
                    We&apos;re watching, {watching.label.toLowerCase()}.
                    <span className="block text-[15px] font-normal text-ink-soft">
                      Your first message arrives soon.
                    </span>
                  </p>
                </motion.div>
              ) : (
                <motion.div key="off" className="mt-7" exit={{ opacity: 0 }}>
                  <div className="inline-flex rounded-full bg-white/70 p-1 shadow-card">
                    {plans.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => setPlanId(p.id)}
                        className={`relative rounded-full px-4 py-2 text-[15px] font-semibold transition-colors duration-200 ${
                          planId === p.id ? "text-white" : "text-ink-soft hover:text-ink"
                        }`}
                      >
                        {planId === p.id && (
                          <motion.span
                            layoutId="plan-pill"
                            className="absolute inset-0 rounded-full bg-ink"
                            transition={{ type: "spring", stiffness: 380, damping: 32 }}
                          />
                        )}
                        <span className="relative">{p.label}</span>
                      </button>
                    ))}
                  </div>
                  <p className="mt-5 flex items-baseline gap-2">
                    <RollingNumber
                      value={plan.pricePerMonth}
                      prefix="€"
                      className="font-display text-[56px] font-semibold leading-none"
                    />
                    <span className="text-[17px] text-ink-soft">a month · stop any time</span>
                  </p>
                  <p className="mt-1 text-[16px] text-ink-soft">{plan.line}</p>
                  <div className="mt-6">
                    <Button onClick={watch} disabled={busy} variant="primary" size="lg">
                      {busy ? "One moment…" : "Start keeping watch"}
                      {!busy && <Arrow className="size-5" />}
                    </Button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <MessagePreview />
        </div>
      </section>
    </Page>
  );
}

/** A sample of the message an owner gets. The bubbles arrive one by one, then start over. */
function MessagePreview() {
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const id = window.setInterval(
      () => setShown((s) => (s > SAMPLE_WATCH_MESSAGES.length + 1 ? 0 : s + 1)),
      1500,
    );
    return () => window.clearInterval(id);
  }, []);

  const typing = shown < SAMPLE_WATCH_MESSAGES.length;

  return (
    <div className="mx-auto w-full max-w-[340px] self-center rounded-[1.75rem] bg-white p-4 shadow-lift">
      <div className="flex items-center gap-2.5 border-b border-line pb-3">
        <span className="grid size-9 place-items-center rounded-full bg-ink text-white">
          <Icon name="spark" className="size-4" />
        </span>
        <div>
          <p className="text-[15px] font-semibold leading-none">Your Monday message</p>
          <p className="mt-1 text-[12px] text-ink-faint">sample</p>
        </div>
      </div>
      <div className="flex min-h-[250px] flex-col justify-end gap-2 pt-3">
        <AnimatePresence initial={false}>
          {SAMPLE_WATCH_MESSAGES.slice(0, shown).map((m) => (
            <motion.p
              key={m}
              layout
              className="max-w-[92%] rounded-2xl rounded-bl-md bg-mist px-3.5 py-2.5 text-[15px] leading-snug"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: EASE }}
            >
              {m}
            </motion.p>
          ))}
          {typing && (
            <motion.div
              key="typing"
              layout
              className="flex w-14 items-center justify-center gap-1 rounded-2xl rounded-bl-md bg-mist px-3 py-3"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3, ease: EASE }}
            >
              {/* A gentle pulse, one dot after the other. */}
              {[0, 1, 2].map((d) => (
                <motion.span
                  key={d}
                  className="block size-1.5 rounded-full bg-ink/40"
                  animate={{ opacity: [0.35, 1, 0.35] }}
                  transition={{ repeat: Infinity, duration: 1.2, delay: d * 0.2, ease: "easeInOut" }}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
