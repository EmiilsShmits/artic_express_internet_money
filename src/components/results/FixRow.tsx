"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import HelpPanel, { type HelpPanelProps } from "@/screens/HelpPanel";
import { hostOf } from "@/ux/live";
import type { Fix, Partner } from "@/ux/types";
import { IconTile } from "@/components/art/CardArt";
import { Arrow, Check, Icon } from "@/components/Doodles";
import { Button, EASE } from "@/components/ui";

type Panel = "forme" | "myself" | null;

/** A picture of the page, made by the screenshot service thum.io from the page's public address. */
function pictureOf(url: string): string {
  return `https://image.thum.io/get/width/640/crop/800/${url}`;
}

/** The page's address with the quoted words marked, so the browser scrolls to them and highlights them. */
function quoteLink(url: string, quote: string): string {
  const start = quote.split(/\s+/).slice(0, 8).join(" ");
  return `${url.split("#")[0]}#:~:text=${encodeURIComponent(start).replace(/-/g, "%2D")}`;
}

/** The link that goes with a fix, named after what it opens (by the finding's kind). */
const OPEN_LABEL: Record<string, string> = {
  listing: "Open the listing",
  review: "Open the review page",
};

export function FixRow({
  fix,
  number,
  partners,
  done,
  onToggleDone,
  help,
}: {
  fix: Fix;
  number: number;
  partners: Partner[];
  done: boolean;
  onToggleDone: () => void;
  /** The helper that can do this fix (real research only): its questions, its work, its result. */
  help?: HelpPanelProps;
}) {
  const [panel, setPanel] = useState<Panel>(null);
  const [copied, setCopied] = useState(false);
  const [asked, setAsked] = useState(false);
  /** The picture of the page could not be loaded: the clipping shows the words only. */
  const [noPicture, setNoPicture] = useState(false);

  const helper = fix.doneForYou ? partners.find((p) => p.id === fix.doneForYou!.by) : undefined;
  const byUs = fix.doneForYou?.by === "us";
  const showMe = fix.showMe;

  const copy = async () => {
    if (!fix.diy?.prompt) return;
    try {
      await navigator.clipboard.writeText(fix.diy.prompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked: the text is on screen to select by hand.
    }
  };

  return (
    <motion.article
      layout="position"
      className={`rounded-card bg-card p-5 shadow-card transition-opacity sm:p-7 ${done ? "opacity-60" : ""}`}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: done ? 0.6 : 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.6, ease: EASE }}
    >
      <div className="flex items-start gap-4">
        <span className="mt-0.5 font-display text-[26px] leading-none text-ink-faint tabular-nums">{number}</span>
        <div className="min-w-0 flex-1">
          <h3 className={`text-[21px] font-semibold leading-snug sm:text-[22px] ${done ? "line-through decoration-2" : ""}`}>
            {fix.title}
          </h3>

          {fix.saw && (
            <p className="mt-3 whitespace-pre-line text-[17px] leading-relaxed text-ink-soft">
              <span className="font-semibold text-ink">What we saw. </span>
              {fix.saw}
            </p>
          )}

          {/* The evidence: a picture of the page and the exact words we read there. */}
          {fix.evidence && (
            <figure className="mt-4 flex flex-col overflow-hidden rounded-2xl border border-line bg-white sm:flex-row">
              {!noPicture && (
                <a
                  href={quoteLink(fix.evidence.url, fix.evidence.quote)}
                  target="_blank"
                  rel="noreferrer"
                  className="block shrink-0 bg-mist sm:w-[230px]"
                  title="Open the page"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={pictureOf(fix.evidence.url)}
                    alt={`Picture of ${hostOf(fix.evidence.url)}`}
                    loading="lazy"
                    className="h-[150px] w-full object-cover object-top sm:h-full sm:min-h-[150px]"
                    onError={() => setNoPicture(true)}
                  />
                </a>
              )}
              <div className="min-w-0 flex-1 p-4 sm:p-5">
                <figcaption className="text-[12px] font-semibold uppercase tracking-wider text-ink-faint">
                  {fix.evidence.fromSearch ? "From the search result for " : "Written on "}
                  <span className="text-ink-soft">{hostOf(fix.evidence.url)}</span>
                  {fix.evidence.date ? ` · read ${fix.evidence.date}` : ""}
                </figcaption>
                <blockquote className="mt-2 border-l-4 border-accent pl-3 text-[16px] leading-relaxed text-ink">
                  “{fix.evidence.quote}”
                </blockquote>
                <a
                  href={quoteLink(fix.evidence.url, fix.evidence.quote)}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1 text-[14px] font-semibold text-accent-deep hover:underline"
                >
                  See it on the page <Arrow className="size-3.5" />
                </a>
              </div>
            </figure>
          )}

          {/* Without a clipping: a plain link that opens the page at the quoted words. */}
          {!fix.evidence && showMe && (
            <a
              href={showMe}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3.5 py-1.5 text-[14px] font-semibold text-accent-deep transition-colors hover:bg-sky"
            >
              Show me on the page <Arrow className="size-3.5" />
            </a>
          )}

          {/* A ready change, such as a rewritten line: what it says now, and what it could say. */}
          {fix.change && (fix.change.before || fix.change.after || fix.change.url) && (
            <div className="mt-4 rounded-2xl bg-mist p-4 sm:p-5">
              <p className="text-[12px] font-semibold uppercase tracking-wider text-ink-faint">{fix.change.label}</p>
              {fix.change.before && (
                <p className="mt-2 text-[15.5px] leading-relaxed text-ink-soft">
                  <span className="font-semibold text-ink-faint">Now </span>
                  {fix.change.before}
                </p>
              )}
              {fix.change.after && (
                <p className="mt-2 text-[16.5px] font-medium leading-relaxed text-ink">
                  <span className="font-semibold text-leaf">Better </span>
                  {fix.change.after}
                </p>
              )}
              {fix.change.url && (
                <a
                  href={fix.change.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1 text-[14px] font-semibold text-accent-deep hover:underline"
                >
                  {OPEN_LABEL[fix.kind ?? ""] ?? "Open it"} <Arrow className="size-3.5" />
                </a>
              )}
            </div>
          )}

          {(fix.gain || fix.effort) && (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-[14px] font-semibold">
              {fix.gain && (
                <span className="flex items-center gap-1.5 rounded-full bg-leaf-soft px-3 py-1 text-leaf">
                  ↑ {fix.gain}
                  <span className="font-normal opacity-70">(estimate)</span>
                </span>
              )}
              {fix.effort && (
                <span className="flex items-center gap-1.5 rounded-full bg-mist px-3 py-1 text-ink-soft">
                  <Icon name="clock" className="size-4" /> {fix.effort}
                </span>
              )}
            </div>
          )}

          {/* Where we saw it: every page, with the date it was read. */}
          {fix.sources?.length ? (
            <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-ink-faint">
              <span>Seen on:</span>
              {fix.sources.map((s) => (
                <a
                  key={s.url}
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="underline decoration-line underline-offset-2 hover:text-ink"
                >
                  {s.title || hostOf(s.url)}
                  {s.date ? ` · ${s.date}` : ""}
                </a>
              ))}
            </p>
          ) : fix.source.where ? (
            <p className="mt-3 text-[13px] text-ink-faint">
              Seen on: {fix.source.where}
              {fix.source.when ? ` · ${fix.source.when}` : ""}
            </p>
          ) : null}

          {/* A service that can help, named by the research. */}
          {fix.partner && !done && (
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
              <Button variant="soft" href={fix.partner.url} external>
                {fix.partner.name} <Arrow className="size-4" />
              </Button>
              {fix.partner.offer && <span className="text-[15px] text-ink-soft">{fix.partner.offer}</span>}
            </div>
          )}

          {/* A helper that does it for you: asks a few questions, then works. */}
          {help && !done && <HelpPanel {...help} />}

          {!done && (
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              {fix.doneForYou && (
                <Button
                  variant={panel === "forme" ? "accent" : "primary"}
                  onClick={() => setPanel(panel === "forme" ? null : "forme")}
                >
                  Do it for me
                </Button>
              )}
              {fix.diy && (
                <Button
                  variant={panel === "myself" ? "accent" : "soft"}
                  onClick={() => setPanel(panel === "myself" ? null : "myself")}
                >
                  I&apos;ll do it myself
                </Button>
              )}
            </div>
          )}

          <AnimatePresence initial={false}>
            {panel === "forme" && fix.doneForYou && !done && (
              <Drawer key="forme">
                <div className="flex items-start gap-4">
                  <IconTile icon={helper?.icon ?? "spark"} tint={helper?.tint ?? "butter"} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[18px] font-semibold leading-tight">
                      {byUs ? "Our team does this for you" : `${helper?.name} does this for you`}
                    </p>
                    <p className="mt-1 text-[16px] leading-relaxed text-ink-soft">{fix.doneForYou.line}</p>
                    {fix.doneForYou.offer && (
                      <p className="mt-3 inline-block rounded-full bg-butter px-3 py-1 text-[14px] font-semibold">
                        {fix.doneForYou.offer}
                      </p>
                    )}
                    <div className="mt-4">
                      {byUs ? (
                        asked ? (
                          <p className="flex items-center gap-2 text-[16px] font-semibold text-leaf">
                            <Check className="size-5" draw /> Got it. We&apos;ll write to you today.
                          </p>
                        ) : (
                          <Button variant="primary" onClick={() => setAsked(true)}>
                            Yes, do it{fix.doneForYou.priceFrom ? ` · from ${fix.doneForYou.priceFrom}` : ""}
                          </Button>
                        )
                      ) : (
                        <Button variant="primary" href={helper?.url || "/partners"} external={Boolean(helper?.url)}>
                          Get it done with {helper?.name} <Arrow className="size-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </Drawer>
            )}

            {panel === "myself" && fix.diy && !done && (
              <Drawer key="myself">
                <p className="text-[14px] font-semibold uppercase tracking-wider text-ink-faint">
                  You&apos;ll need: <span className="text-ink">{fix.diy.tool}</span>
                </p>
                <ol className="mt-3 space-y-2.5">
                  {fix.diy.steps.map((s, i) => (
                    <li key={s} className="flex items-start gap-3 text-[16px] leading-relaxed">
                      <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-ink text-[13px] font-semibold text-white">
                        {i + 1}
                      </span>
                      {s}
                    </li>
                  ))}
                </ol>
                {fix.diy.prompt && (
                  <div className="mt-4 rounded-2xl bg-white p-4 shadow-card">
                    <p className="text-[15px] leading-relaxed text-ink-soft">{fix.diy.prompt}</p>
                    <div className="mt-3">
                      <Button variant="soft" onClick={copy}>
                        {copied ? (
                          <>
                            <Check className="size-4 text-leaf" draw /> Copied
                          </>
                        ) : (
                          "Copy this text"
                        )}
                      </Button>
                    </div>
                  </div>
                )}
              </Drawer>
            )}
          </AnimatePresence>
        </div>

        {/* Done toggle */}
        <motion.button
          type="button"
          onClick={() => {
            onToggleDone();
            setPanel(null);
          }}
          aria-pressed={done}
          aria-label={done ? "Mark as not done" : "Mark as done"}
          title={done ? "Done" : "Mark as done"}
          className={`grid size-11 shrink-0 place-items-center rounded-full shadow-card transition-colors duration-200 ${
            done ? "bg-leaf text-white" : "bg-white text-ink/25 hover:text-ink/60"
          }`}
          whileTap={{ scale: 0.94 }}
          animate={done ? { scale: [1, 1.12, 1] } : { scale: 1 }}
          transition={{ duration: 0.35, ease: EASE }}
        >
          <Check className="size-6" draw={done} />
        </motion.button>
      </div>
    </motion.article>
  );
}

function Drawer({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.3, ease: EASE }}
      className="overflow-hidden"
    >
      <div className="mt-5 rounded-2xl bg-mist p-5">{children}</div>
    </motion.div>
  );
}
