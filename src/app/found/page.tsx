"use client";

import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { demoUnlock, demoUnlockOffered, getFindings, openResults, paymentIsReal, priceFor } from "@/ux/api";
import { BRAND } from "@/ux/brand";
import { LiveError } from "@/ux/live";
import { useSession } from "@/ux/session";
import type { Findings } from "@/ux/types";
import { Arrow } from "@/components/Doodles";
import { Button, EASE, Page } from "@/components/ui";

export default function FoundPage() {
  const router = useRouter();
  const { session, update } = useSession();
  const [findings, setFindings] = useState<Findings | null>(null);
  const [problem, setProblem] = useState<LiveError | Error | null>(null);
  const [opening, setOpening] = useState(false);
  const [openError, setOpenError] = useState<string | null>(null);
  const pay = BRAND.payments;
  /** True when opening costs money: the server has a CREEM key. */
  const [realPay, setRealPay] = useState(false);
  /** True when the server offers the demo unlock (DEMO_UNLOCK=on): a small button opens the results without payment. */
  const [demo, setDemo] = useState(false);

  useEffect(() => {
    let alive = true;
    void paymentIsReal().then((real) => alive && setRealPay(real));
    void demoUnlockOffered().then((offered) => alive && setDemo(offered));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    getFindings(session.checkupId)
      .then((f) => alive && setFindings(f))
      .catch((error: Error) => alive && setProblem(error));
    return () => {
      alive = false;
    };
  }, [session.checkupId]);

  /** Demo unlock: opens the results on the server, then shows the screen the owner sees after paying. */
  const demoOpen = async () => {
    const id = session.checkupId;
    if (!demo || !id || !findings?.live || findings.unlocked) return;
    try {
      await demoUnlock(id);
      router.push(`/pay/done?checkup=${encodeURIComponent(id)}`);
    } catch (error) {
      setOpenError(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    }
  };

  // Alt+U does the same as the small demo button.
  useEffect(() => {
    if (!demo) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey && event.code === "KeyU") void demoOpen();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (problem) {
    const running = problem instanceof LiveError && problem.kind === "running";
    return (
      <Page width="max-w-xl" className="text-center">
        <h1 className="mt-16 text-[40px] font-semibold leading-tight">
          {running ? "Almost there." : "We couldn't show your results."}
        </h1>
        <p className="mt-3 text-[18px] text-ink-soft">{problem.message}</p>
        <div className="mt-8">
          <Button href={running ? "/looking" : "/"} size="lg">
            {running ? "Back to the research" : "Start a new check-up"}
          </Button>
        </div>
      </Page>
    );
  }

  if (!findings) return <Page>{null}</Page>;

  const { cards, business, totals } = findings;
  // A real check-up opens as a whole, and the server says whether it is open.
  const isOwned = (id: string) => (findings.live ? Boolean(findings.unlocked) : session.unlocked.includes(id));
  const everythingOpen = cards.length > 0 && cards.every((c) => isOwned(c.id));
  const open = cards.filter((c) => !isOwned(c.id));
  const demoReady = demo && Boolean(findings.live) && !findings.unlocked;

  /** Payment is off: open every result at once. */
  const openAll = async () => {
    setOpening(true);
    setOpenError(null);
    try {
      // With a CREEM key the browser now leaves for the payment page and comes back on /pay/done.
      if ((await openResults(session.checkupId)) === "paying") return;
      update({ unlocked: Array.from(new Set([...session.unlocked, ...cards.map((c) => c.id)])), picked: [] });
      router.push("/results");
    } catch (error) {
      setOpenError(error instanceof Error ? error.message : "Something went wrong. Please try again.");
      setOpening(false);
    }
  };

  // The three things to look at first: the top finding of each card, then whatever is next.
  const firsts = cards.flatMap((card) => (card.fixes[0] ? [{ card, fix: card.fixes[0] }] : []));
  const rest = cards.flatMap((card) => card.fixes.slice(1).map((fix) => ({ card, fix })));
  const top = [...firsts, ...rest].slice(0, 3);
  const name = business.name || session.website;

  /** Payment on: pick every card that is still closed and go and pay. */
  const payForAll = () => {
    update({ picked: open.map((c) => c.id) });
    router.push("/pay");
  };

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col px-4 pb-6 sm:px-6 md:h-[calc(100svh-76px)] md:flex-none">
      <motion.h1
        className="py-3 text-center text-[clamp(1.6rem,2.6vw,2.2rem)] leading-tight sm:py-5"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.5, ease: EASE }}
      >
        {name ? `${name}: ` : ""}
        <span className="text-sky-gradient">
          {totals.things} {totals.things === 1 ? "thing" : "things"}
        </span>{" "}
        to fix. Start here.
      </motion.h1>

      {/* The cards grow out of the middle, where the loading circle was. */}
      <div className={`grid min-h-0 flex-1 gap-4 sm:gap-5 ${top.length >= 3 ? "md:grid-cols-3" : top.length === 2 ? "md:grid-cols-2" : ""}`}>
        {top.map(({ card, fix }, i) => (
          <motion.article
            key={fix.id}
            className="sky-panel relative flex min-h-[300px] flex-col overflow-hidden rounded-[28px] p-7 sm:rounded-[36px] lg:p-10"
            initial={{ opacity: 0, scale: 0.3, x: `${(1 - i) * (top.length >= 3 ? 100 : 0)}%`, borderRadius: 200 }}
            animate={{ opacity: 1, scale: 1, x: "0%", borderRadius: 36 }}
            transition={{ duration: 0.9, delay: i * 0.06, ease: EASE }}
          >
            <p className="flex items-center gap-3 text-[13px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
              <span className="grid size-9 place-items-center rounded-full bg-white font-display text-[17px] tracking-normal text-ink shadow-card">
                {i + 1}
              </span>
              {card.title}
            </p>
            <h2 className="mt-auto text-balance pt-10 text-[clamp(1.7rem,2.5vw,2.5rem)] leading-[1.1]">{fix.title}</h2>
            {!fix.locked && fix.saw && (
              <p className="mt-4 line-clamp-3 text-[16px] leading-relaxed text-ink-soft">{fix.saw}</p>
            )}
          </motion.article>
        ))}
      </div>

      <motion.div
        className="flex flex-col items-center gap-2 pt-5"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.9, ease: EASE }}
      >
        {openError && (
          <p role="alert" className="max-w-md rounded-2xl bg-rose-soft px-4 py-2 text-center text-[14px] font-medium text-rose">
            {openError}
          </p>
        )}
        {everythingOpen ? (
          <Button href="/results" size="lg">
            See all {totals.things} results <Arrow className="size-[18px]" />
          </Button>
        ) : pay ? (
          <Button onClick={payForAll} size="lg">
            Open all {totals.things} results · €{priceFor(cards, open.map((c) => c.id))}
            <Arrow className="size-[18px]" />
          </Button>
        ) : (
          <Button onClick={openAll} size="lg" disabled={opening}>
            {opening ? (realPay ? "Going to payment…" : "Opening…") : `Open all ${totals.things} results`}
            <Arrow className="size-[18px]" />
          </Button>
        )}
        {realPay && !pay && !everythingOpen && (
          <p className="text-[12.5px] font-medium text-ink-soft">One payment opens everything · secure checkout by CREEM</p>
        )}
      </motion.div>

      {/* Demo unlock (DEMO_UNLOCK=on): opens the results without payment and shows the "payment done" screen. */}
      {demoReady && (
        <button
          type="button"
          onClick={() => void demoOpen()}
          title="Demo: open the results (Alt+U)"
          aria-label="Demo: open the results"
          className="fixed bottom-3 right-3 z-50 size-4 rounded-full bg-ink/10 transition hover:bg-ink/40"
        />
      )}
    </div>
  );
}
