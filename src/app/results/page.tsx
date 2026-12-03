"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { askHelper, getFindings, getPartners, openResults } from "@/ux/api";
import { BRAND } from "@/ux/brand";
import { useSession } from "@/ux/session";
import type { Findings, Partner } from "@/ux/types";
import { CardArt, IconTile, artForCard } from "@/components/art/CardArt";
import { Arrow, Lock } from "@/components/Doodles";
import { PictureCard } from "@/components/PictureCard";
import { FixRow } from "@/components/results/FixRow";
import { Timeline } from "@/components/results/Timeline";
import { Button, Eyebrow, FilterPills, Page, ProgressRing, Reveal } from "@/components/ui";

export default function ResultsPage() {
  const router = useRouter();
  const { session, update, ready } = useSession();
  const [findings, setFindings] = useState<Findings | null>(null);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [problem, setProblem] = useState<string | null>(null);
  /** Bumped to load the check-up again (after asking a helper, and while one works). */
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    Promise.all([getFindings(session.checkupId), getPartners()])
      .then(([f, p]) => {
        if (!alive) return;
        setFindings(f);
        setPartners(p);
      })
      .catch((error: Error) => alive && setProblem(error.message));
    return () => {
      alive = false;
    };
  }, [session.checkupId, reload]);

  // While a helper is working on a fix, look again every second and a half.
  const helping = Object.values(findings?.help ?? {}).some((run) => run.status === "running");
  useEffect(() => {
    if (!helping) return;
    const id = window.setTimeout(() => setReload((n) => n + 1), 1500);
    return () => window.clearTimeout(id);
  }, [helping, findings]);

  if (problem) {
    return (
      <Page width="max-w-xl" className="text-center">
        <h1 className="mt-16 text-[40px] font-semibold leading-tight">We couldn&apos;t open your results.</h1>
        <p className="mt-3 text-[18px] text-ink-soft">{problem}</p>
        <div className="mt-8">
          <Button href="/" size="lg">
            Start a new check-up
          </Button>
        </div>
      </Page>
    );
  }

  if (!findings || !ready) return <Page>{null}</Page>;

  // A real check-up opens as a whole, and the server says whether it is open.
  const isOwned = (id: string) => (findings.live ? Boolean(findings.unlocked) : session.unlocked.includes(id));
  const mine = findings.cards.filter((c) => isOwned(c.id));
  const locked = findings.cards.filter((c) => !isOwned(c.id));

  if (mine.length === 0) {
    return (
      <Page width="max-w-xl" className="text-center">
        <h1 className="mt-16 text-[40px] font-semibold leading-tight">Your results are still closed.</h1>
        <p className="mt-3 text-[18px] text-ink-soft">
          Pick what you want to see and it opens right here.
        </p>
        <div className="mt-8">
          <Button href="/found" size="lg">
            See what we found
          </Button>
        </div>
      </Page>
    );
  }

  const allFixes = mine.flatMap((c) => c.fixes);
  const doneCount = allFixes.filter((f) => session.done.includes(f.id)).length;
  const shown = filter === "all" ? mine : mine.filter((c) => c.id === filter);
  const next = allFixes.find((f) => !session.done.includes(f.id));

  const toggleDone = (id: string) =>
    update({
      done: session.done.includes(id) ? session.done.filter((d) => d !== id) : [...session.done, id],
    });

  const openMore = async (id: string) => {
    if (BRAND.payments) {
      update({ picked: [id] });
      router.push("/pay");
      return;
    }
    try {
      // With a CREEM key the browser now leaves for the payment page and comes back on /pay/done.
      if ((await openResults(findings.checkupId)) === "paying") return;
      update({ unlocked: Array.from(new Set([...session.unlocked, ...findings.cards.map((c) => c.id)])) });
      setReload((n) => n + 1);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    }
  };

  /** The helper that can do this fix for the owner, if the research named one. */
  const helpFor = (fixId: string, agentId?: string) => {
    const agent = agentId ? findings.agents?.[agentId] : undefined;
    if (!agent) return undefined;
    return {
      agent,
      run: findings.help?.[fixId],
      onSubmit: async (answers: Record<string, string>) => {
        await askHelper(findings.checkupId, fixId, answers);
        setReload((n) => n + 1);
      },
    };
  };

  const numberOf = new Map(allFixes.map((f, i) => [f.id, i + 1]));

  return (
    <Page width="max-w-4xl">
      <div className="flex flex-col-reverse items-start justify-between gap-6 sm:flex-row sm:items-center">
        <div>
          <Eyebrow>{[findings.business.name, findings.business.area].filter(Boolean).join(" · ")}</Eyebrow>
          <h1 className="mt-3 text-[clamp(2.3rem,5.4vw,3.8rem)] font-semibold leading-[1.02]">
            Here are your results.
          </h1>
          <p className="mt-3 max-w-lg text-[19px] leading-relaxed text-ink-soft">
            {allFixes.length} {allFixes.length === 1 ? "thing" : "things"} to do
            {findings.live ? "." : ", the most valuable first."} Do them yourself, or let someone do them for you.
          </p>
        </div>
        <div className="flex items-center gap-4 rounded-card bg-card py-4 pl-4 pr-6 shadow-card">
          <ProgressRing value={doneCount} total={allFixes.length}>
            <span className="font-display text-[26px] font-semibold leading-none tabular-nums">
              {doneCount}
              <span className="text-[16px] text-ink-faint">/{allFixes.length}</span>
            </span>
          </ProgressRing>
          <div>
            <p className="text-[17px] font-semibold leading-tight">
              {doneCount === 0 ? "Let's start" : doneCount === allFixes.length ? "All done!" : "Nice going"}
            </p>
            <p className="max-w-[170px] text-[14px] leading-snug text-ink-soft">
              {next ? "Tick each one off when it's done." : "Time for a fresh check-up."}
            </p>
          </div>
        </div>
      </div>

      {/* Filter */}
      <FilterPills
        name="plan"
        className="mt-9"
        items={[
          { id: "all", label: "Everything", count: allFixes.length },
          ...mine.map((c) => ({ id: c.id, label: c.title, count: c.fixes.length })),
        ]}
        value={filter}
        onChange={setFilter}
      />

      <div className="mt-8 space-y-14">
        {shown.map((card) => {
          const partner = partners.find((p) => p.id === card.partnerId);
          return (
            <section key={card.id}>
              <div className="mb-5 flex items-center gap-3">
                <IconTile icon={card.icon} tint={card.tint} />
                <div>
                  <h2 className="text-[30px] font-semibold leading-none">{card.title}</h2>
                  <p className="mt-1.5 text-[15px] font-medium text-ink-soft">
                    {card.count} {card.countLabel}
                    {partner ? ` · with ${partner.name}` : ""}
                  </p>
                </div>
              </div>

              <div className="space-y-5">
                {card.timeline && <Timeline entries={card.timeline} />}
                {card.fixes.map((fix) => (
                  <FixRow
                    key={fix.id}
                    fix={fix}
                    number={numberOf.get(fix.id) ?? 0}
                    partners={partners}
                    done={session.done.includes(fix.id)}
                    onToggleDone={() => toggleDone(fix.id)}
                    help={helpFor(fix.id, fix.helpAgent)}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {/* What is still closed */}
      {locked.length > 0 && filter === "all" && (
        <section className="mt-16">
          <h2 className="text-[28px] font-semibold leading-tight">Still waiting for you</h2>
          <p className="mt-1 text-[16px] text-ink-soft">We found these too. Open one any time.</p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {locked.map((c, i) => (
              <Reveal key={c.id} delay={i * 0.06} className="h-full">
                {/* The whole card is one button, so the words inside stay plain text. */}
                <button
                  type="button"
                  onClick={() => openMore(c.id)}
                  className="flex h-full w-full flex-col rounded-card text-left transition-transform duration-200 active:scale-[0.985]"
                >
                  <PictureCard
                    className="w-full flex-1"
                    picture={<CardArt name={artForCard(c)} tint={c.tint} icon={c.icon} image={c.image} />}
                  >
                    <h3 className="text-[20px] font-semibold leading-tight">{c.title}</h3>
                    <p className="mt-1.5 text-[15px] leading-snug text-ink-soft">
                      {c.count} {c.countLabel}
                      {c.gain ? ` · ${c.gain}` : ""}
                    </p>
                    <span className="mt-auto block pt-5">
                      <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-mist px-3.5 text-[14px] font-semibold text-ink">
                        <Lock className="size-4" /> {BRAND.payments ? `Open · €${c.price}` : "Open"}
                      </span>
                    </span>
                  </PictureCard>
                </button>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* Services that can take work off the owner's hands, with their offers. */}
      {filter === "all" && partners.some((p) => !p.behindTheScenes) && (
        <section className="mt-16">
          <h2 className="text-[28px] font-semibold leading-tight">Rather not do it yourself?</h2>
          <p className="mt-1 text-[16px] text-ink-soft">These helpers can do it for you.</p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {partners
              .filter((p) => !p.behindTheScenes)
              .slice(0, 3)
              .map((p, i) => (
                <Reveal key={p.id} delay={i * 0.06} className="h-full">
                  <PictureCard picture={<CardArt icon={p.icon} tint={p.tint} image={p.image} />}>
                    <Eyebrow>{p.helpsWith}</Eyebrow>
                    <h3 className="mt-2 text-[20px] font-semibold leading-tight">{p.name}</h3>
                    <p className="mt-1.5 text-[15px] leading-snug text-ink-soft">{p.does}</p>
                    <p className="mt-3 self-start rounded-full bg-butter px-3 py-1 text-[13px] font-semibold">{p.offer}</p>
                    {p.url && (
                      <div className="mt-auto pt-5">
                        <Button href={p.url} external variant="soft">
                          Visit {p.name} <Arrow className="size-4" />
                        </Button>
                      </div>
                    )}
                  </PictureCard>
                </Reveal>
              ))}
          </div>
        </section>
      )}

      {/* Keep watch */}
      <section className="sky-panel mt-16 flex flex-col items-start justify-between gap-5 rounded-card p-7 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-[28px] font-semibold leading-tight">Things keep changing around you.</h2>
          <p className="mt-1 max-w-md text-[17px] leading-relaxed text-ink-soft">
            We can keep watch and tell you the moment a place near you changes something.
          </p>
        </div>
        <Button href="/my-business#watch" variant="primary" size="lg">
          Keep watch for me <Arrow className="size-5" />
        </Button>
      </section>
    </Page>
  );
}
