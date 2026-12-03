"use client";

import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { demoUnlock, demoUnlockOffered, getFindings, getPartners, openResults, paymentIsReal, priceFor } from "@/ux/api";
import { BRAND } from "@/ux/brand";
import { LiveError } from "@/ux/live";
import { useSession } from "@/ux/session";
import { TOPIC_GROUPS, groupForCard, groupLabel } from "@/ux/topics";
import type { Findings, Partner, ResultCard } from "@/ux/types";
import { CardArt, IconTile, artForCard } from "@/components/art/CardArt";
import { Arrow, Check, Lock } from "@/components/Doodles";
import { Button, EASE, Eyebrow, FilterPills, Page, RollingNumber } from "@/components/ui";

export default function FoundPage() {
  const router = useRouter();
  const { session, update } = useSession();
  const [findings, setFindings] = useState<Findings | null>(null);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [group, setGroup] = useState("all");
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
    Promise.all([getFindings(session.checkupId), getPartners()])
      .then(([f, p]) => {
        if (!alive) return;
        setFindings(f);
        setPartners(p);
      })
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
  const firstFree = findings.live && !findings.unlocked
    ? cards.flatMap(card => card.fixes).find(fix => fix.free && !fix.locked)
    : undefined;
  // A real check-up opens as a whole, and the server says whether it is open.
  const isOwned = (id: string) => (findings.live ? Boolean(findings.unlocked) : session.unlocked.includes(id));
  const everythingOpen = cards.length > 0 && cards.every((c) => isOwned(c.id));
  const demoReady = demo && Boolean(findings.live) && !findings.unlocked;
  const open = cards.filter((c) => !isOwned(c.id));
  const picked = session.picked.filter((id) => open.some((c) => c.id === id));
  const total = priceFor(cards, picked);
  const allPicked = open.length > 0 && picked.length === open.length;

  // Only the promises that have a card get a filter.
  const filters = [
    { id: "all", label: "Everything", count: cards.length },
    ...TOPIC_GROUPS.map((g) => ({
      id: g.id as string,
      label: g.label,
      count: cards.filter((c) => groupForCard(c) === g.id).length,
    })).filter((g) => g.count > 0),
  ];
  const shown = group === "all" ? cards : cards.filter((c) => groupForCard(c) === group);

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

  const toggle = (id: string) =>
    update({
      picked: picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id],
    });

  return (
    <Page width="max-w-[1240px]">
      <div className="mx-auto max-w-3xl text-center">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }}>
          <Eyebrow>{[business.name, business.area].filter(Boolean).join(" · ")}</Eyebrow>
        </motion.div>
        <motion.h1
          className="mt-4 text-balance text-[clamp(2.3rem,5.2vw,3.9rem)] leading-[1.05]"
          initial={{ opacity: 0, y: 20, filter: "blur(8px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.8, delay: 0.05, ease: EASE }}
        >
          We found <span className="text-sky-gradient">{totals.things} {totals.things === 1 ? "way" : "ways"}</span> to get
          you more customers.
        </motion.h1>
        <motion.p
          className="mx-auto mt-5 max-w-xl text-balance text-[18px] leading-relaxed text-ink-soft"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.15, ease: EASE }}
        >
          {findings.summary && <span className="mb-2 block text-ink">{findings.summary}</span>}
          {pay
            ? "Pick the ones you want to open. You only pay for what you pick."
            : "Open them to see what we saw, where we saw it, and what to change."}
        </motion.p>
        {totals.perMonth && totals.hoursPerWeek && (
        <motion.p
          className="mt-5 inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 rounded-2xl bg-leaf-soft px-4 py-1.5 text-[14px] font-medium text-leaf sm:rounded-full"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.22, ease: EASE }}
        >
          All together: about {totals.perMonth} more a month and {totals.hoursPerWeek} hours back a week
          <span className="font-normal opacity-70">(our estimate)</span>
        </motion.p>
        )}
      </div>

      {firstFree && (
        <section className="mx-auto mt-8 max-w-3xl rounded-card bg-card p-6 shadow-card">
          <Eyebrow>Your first finding</Eyebrow>
          <h2 className="mt-2 text-xl font-semibold">{firstFree.title}</h2>
          <p className="mt-2 text-ink-soft">{firstFree.saw}</p>
          {firstFree.change?.after && <p className="mt-3">{firstFree.change.after}</p>}
          {firstFree.sources?.map(source => (
            <a key={source.url} className="mt-3 block break-words text-accent underline" href={source.url} target="_blank" rel="noreferrer">
              {source.title || source.url}{source.date && ` · ${source.date}`}
            </a>
          ))}
        </section>
      )}

      <motion.div
        className="mt-12 flex flex-wrap items-center justify-between gap-3"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.3, ease: EASE }}
      >
        <FilterPills name="found" items={filters} value={group} onChange={setGroup} />
        {pay && open.length > 0 && (
          <Button
            variant="soft"
            className="!h-10 !rounded-xl !px-3.5 !font-medium"
            onClick={() => update({ picked: allPicked ? [] : open.map((c) => c.id) })}
          >
            {allPicked ? "Clear my picks" : `Pick everything · €${priceFor(cards, open.map((c) => c.id))}`}
          </Button>
        )}
      </motion.div>

      <motion.div layout className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout" initial={false}>
          {shown.map((card, i) => (
            <CardTile
              key={card.id}
              card={card}
              index={i}
              partner={partners.find((p) => p.id === card.partnerId)}
              picked={picked.includes(card.id)}
              owned={isOwned(card.id)}
              pay={pay}
              onToggle={() => (pay ? toggle(card.id) : void openAll())}
            />
          ))}
        </AnimatePresence>
      </motion.div>

      <p className="mt-10 text-center text-[14px] text-ink-faint">
        Each card opens with the exact fixes, where we saw them, and who can do them for you.
      </p>

      {/* Payment off: one bar that opens everything (or goes to the plan once open). */}
      {!pay && cards.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-16 z-40 flex flex-col items-center gap-2 px-4 sm:bottom-5">
          {openError && (
            <p role="alert" className="pointer-events-auto max-w-md rounded-2xl bg-rose-soft px-4 py-2 text-center text-[14px] font-medium text-rose shadow-card">
              {openError}
            </p>
          )}
          <motion.div
            className="pointer-events-auto flex items-center gap-3 rounded-full bg-white/95 py-2 pl-3 pr-2 shadow-lift backdrop-blur"
            initial={{ y: 90, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 240, damping: 26, delay: 0.6 }}
          >
            <div className="hidden -space-x-2 sm:flex">
              {cards.slice(0, 5).map((c) => (
                <span key={c.id} className="rounded-full ring-2 ring-white">
                  <IconTile icon={c.icon} tint={c.tint} className="size-9 !rounded-full" iconClassName="size-4" />
                </span>
              ))}
            </div>
            {everythingOpen ? (
              <Button href="/results" size="lg" className="!h-12">
                See my plan <Arrow className="size-[18px]" />
              </Button>
            ) : (
              <Button onClick={openAll} size="lg" className="!h-12" disabled={opening}>
                {opening ? (realPay ? "Going to payment…" : "Opening…") : `Open all ${totals.things} results`}
                <Arrow className="size-[18px]" />
              </Button>
            )}
          </motion.div>
          {realPay && !everythingOpen && (
            <p className="pointer-events-auto rounded-full bg-white/90 px-3 py-1 text-[12.5px] font-medium text-ink-soft shadow-card backdrop-blur">
              One payment opens everything · secure checkout by CREEM
            </p>
          )}
        </div>
      )}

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

      {/* The bar that appears once something is picked */}
      <div className="pointer-events-none fixed inset-x-0 bottom-16 z-40 flex justify-center px-4 sm:bottom-5">
        <AnimatePresence>
          {pay && picked.length > 0 && (
            <motion.div
              layout
              className="pointer-events-auto flex items-center gap-3 rounded-full bg-white/95 py-2 pl-3 pr-2 shadow-lift backdrop-blur"
              initial={{ y: 90, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 90, opacity: 0 }}
              transition={{ type: "spring", stiffness: 240, damping: 26 }}
            >
              <div className="flex -space-x-2">
                <AnimatePresence initial={false} mode="popLayout">
                  {cards
                    .filter((c) => picked.includes(c.id))
                    .map((c) => (
                      <motion.span
                        key={c.id}
                        layout
                        className="rounded-full ring-2 ring-white"
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        exit={{ scale: 0 }}
                        transition={{ type: "spring", stiffness: 340, damping: 26 }}
                      >
                        <IconTile icon={c.icon} tint={c.tint} className="size-9 !rounded-full" iconClassName="size-4" />
                      </motion.span>
                    ))}
                </AnimatePresence>
              </div>
              <motion.p layout className="hidden text-[15px] font-medium text-ink-soft sm:block">
                {picked.length} picked
              </motion.p>
              <motion.div layout>
                <Button onClick={() => router.push("/pay")} size="lg" className="!h-12">
                  Open my results ·
                  <RollingNumber value={total} prefix="€" />
                  <Arrow className="size-[18px]" />
                </Button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Page>
  );
}

function CardTile({
  card,
  index,
  partner,
  picked,
  owned,
  pay,
  onToggle,
}: {
  card: ResultCard;
  index: number;
  partner?: Partner;
  picked: boolean;
  owned: boolean;
  /** False while payment is off: no prices and no picking. */
  pay: boolean;
  onToggle: () => void;
}) {
  return (
    // The outer layer brings the card in and moves it when the filter changes;
    // the inner one reacts to hovering and picking.
    <motion.div
      layout
      className="flex min-w-0"
      initial={{ opacity: 0, y: 28, filter: "blur(6px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
      transition={{
        duration: 0.7,
        delay: 0.3 + index * 0.07,
        ease: EASE,
        layout: { duration: 0.5, ease: EASE },
      }}
    >
      <motion.button
        type="button"
        onClick={owned ? undefined : onToggle}
        aria-pressed={picked}
        className={`group relative flex w-full min-w-0 flex-col overflow-hidden rounded-card bg-card text-left outline-offset-4 transition-shadow duration-300 ${
          picked
            ? "shadow-[0_0_0_2px_var(--color-accent),0_26px_52px_-22px_rgba(36,103,207,0.5)]"
            : "shadow-card hover:shadow-lift"
        } ${owned ? "cursor-default" : ""}`}
        initial="rest"
        animate="rest"
        whileHover={owned ? undefined : "hover"}
        whileTap={owned ? undefined : { scale: 0.985 }}
        variants={{ rest: { y: 0 }, hover: { y: -5 } }}
        transition={{ type: "spring", stiffness: 300, damping: 24 }}
      >
        <div className="relative">
          <CardArt name={artForCard(card)} tint={card.tint} icon={card.icon} image={card.image} />
          <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[12px] font-semibold shadow-[0_2px_8px_-2px_rgba(28,60,110,0.2)] backdrop-blur">
            {card.count} {card.countLabel}
          </span>
        </div>

        <div className="flex min-w-0 flex-1 flex-col px-5 pb-5 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <Eyebrow>{groupLabel(groupForCard(card))}</Eyebrow>
            {partner && (
              <span className="rounded-full bg-mist px-2 py-0.5 text-[12px] font-medium text-ink-soft">
                with {partner.name}
              </span>
            )}
          </div>
          <h3 className="mt-1.5 text-[21px] font-semibold leading-snug">{card.title}</h3>
          <p className="mt-1.5 text-[15.5px] leading-relaxed text-ink-soft">{card.teaser}</p>

          {/* The real fixes are there, just not readable yet. */}
          <div className="relative mt-4 rounded-xl bg-mist px-4 py-3">
            <ul className={`space-y-1.5 text-[14px] font-medium ${owned ? "" : "fogged"}`} aria-hidden={!owned}>
              {card.fixes.slice(0, 3).map((f) => (
                <li key={f.id} className="truncate">
                  {f.title}
                </li>
              ))}
            </ul>
            {!owned && (
              <span className="absolute inset-0 flex items-center justify-center gap-1.5 text-[13px] font-semibold text-ink-soft">
                <Lock className="size-4" /> {pay ? "Opens when you pick it" : "Opens with your results"}
              </span>
            )}
          </div>

          {card.gain && (
            <p className="mt-4 flex items-start gap-2 text-[14.5px] font-semibold text-leaf">
              <span className="mt-px grid size-5 shrink-0 place-items-center rounded-full bg-leaf-soft text-[12px]">↑</span>
              {card.gain}
            </p>
          )}

          {!pay ? (
            owned && <p className="mt-auto pt-5 text-[15px] font-semibold text-leaf">Open in your plan</p>
          ) : (
          <div className="mt-auto flex items-end justify-between pt-5">
            {owned ? (
              <p className="text-[15px] font-semibold text-leaf">Already in your plan</p>
            ) : (
              <p className="font-display text-[28px] font-semibold leading-none tracking-[-0.02em]">
                €{card.price}
                <span className="ml-1.5 font-sans text-[13px] font-medium tracking-normal text-ink-faint">once</span>
              </p>
            )}
            <span
              className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold transition-colors duration-200 ${
                owned
                  ? "bg-leaf-soft text-leaf"
                  : picked
                    ? "bg-accent text-white"
                    : "bg-mist text-ink group-hover:bg-ink group-hover:text-white"
              }`}
            >
              {(picked || owned) && <Check className="size-4" draw />}
              {owned ? "Yours" : picked ? "Picked" : "Pick"}
            </span>
          </div>
          )}
        </div>
      </motion.button>
    </motion.div>
  );
}
