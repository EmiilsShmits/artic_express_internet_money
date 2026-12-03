"use client";

import { AnimatePresence, animate, motion, useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { TOPICS, TOPIC_GROUPS, groupLabel } from "@/ux/topics";
import type { Tint } from "@/ux/types";
import { CardArt, type ArtName } from "@/components/art/CardArt";
import { Arrow } from "@/components/Doodles";
import { PictureCard } from "@/components/PictureCard";
import { Sky } from "@/components/Sky";
import { Button, EASE, Eyebrow, FilterPills, Reveal } from "@/components/ui";

/** What happens out of sight. Sample numbers from a check-up of a café. */
const DEEP: { value: number; suffix?: string; label: string }[] = [
  { value: 214, label: "pages read" },
  { value: 12, label: "places near you compared" },
  { value: 5, suffix: " years", label: "looked back in time" },
  { value: 96, label: "reviews read" },
  { value: 24, label: "of your posts checked" },
  { value: 38, label: "prices compared" },
];

const STEPS: { n: string; title: string; text: string; art: ArtName; tint: Tint }[] = [
  {
    n: "Step 1",
    title: "Show us your business",
    text: "Your website is enough. Add your Instagram if you like.",
    art: "show",
    tint: "sky",
  },
  {
    n: "Step 2",
    title: "Pick what you want to see",
    text: "We show what we found for free. You pay only for the parts you want.",
    art: "pick",
    tint: "butter",
  },
  {
    n: "Step 3",
    title: "Get it done",
    text: "Fix it yourself with our steps, or let a trusted helper do it for you.",
    art: "done",
    tint: "mint",
  },
];

export function Underneath() {
  return (
    <>
      <WhatWeLookAt />
      <HowItWorks />
      <DeepUnderneath />
      <Closing />
    </>
  );
}

/** Every card we can hand back, sorted under the four promises. */
function WhatWeLookAt() {
  const [group, setGroup] = useState("all");
  const shown = group === "all" ? TOPICS : TOPICS.filter((t) => t.group === group);
  const items = [
    { id: "all", label: "Everything", count: TOPICS.length },
    ...TOPIC_GROUPS.map((g) => ({
      id: g.id,
      label: g.label,
      count: TOPICS.filter((t) => t.group === g.id).length,
    })),
  ];

  return (
    <section id="what" className="mx-auto w-full max-w-[1240px] scroll-mt-10 px-5 pb-10 pt-24 sm:px-8">
      <Reveal className="max-w-2xl">
        <Eyebrow>What we look at</Eyebrow>
        <h2 className="mt-3 text-[clamp(2.1rem,4.4vw,3.3rem)] leading-[1.06]">
          One look at your business. A short list of what to fix.
        </h2>
        <p className="mt-4 max-w-xl text-[18px] leading-relaxed text-ink-soft">
          You get your results as cards. Each one covers one part of your
          business, in plain words.
        </p>
      </Reveal>

      <Reveal delay={0.1} className="mt-10">
        <FilterPills name="topics" items={items} value={group} onChange={setGroup} />
      </Reveal>

      <motion.div layout className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <AnimatePresence mode="popLayout" initial={false}>
          {shown.map((t, i) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 26, filter: "blur(6px)" }}
              whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{
                duration: 0.7,
                delay: (i % 4) * 0.07,
                ease: EASE,
                layout: { duration: 0.5, ease: EASE },
              }}
            >
              <PictureCard picture={<CardArt name={t.art} tint={t.tint} />}>
                <Eyebrow>{groupLabel(t.group)}</Eyebrow>
                <h3 className="mt-1.5 text-[19px] font-semibold leading-snug">{t.title}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-ink-soft">{t.text}</p>
              </PictureCard>
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section className="mx-auto w-full max-w-[1240px] px-5 pt-24 sm:px-8">
      <Reveal className="mx-auto max-w-2xl text-center">
        <Eyebrow>How it works</Eyebrow>
        <h2 className="mt-3 text-[clamp(2.1rem,4.4vw,3.3rem)] leading-[1.06]">Three steps. That&apos;s all.</h2>
      </Reveal>
      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <Reveal key={s.n} delay={i * 0.09}>
            <PictureCard picture={<CardArt name={s.art} tint={s.tint} />}>
              <Eyebrow className="!text-accent-deep">{s.n}</Eyebrow>
              <h3 className="mt-1.5 text-[21px] font-semibold leading-snug">{s.title}</h3>
              <p className="mt-1.5 text-[16px] leading-relaxed text-ink-soft">{s.text}</p>
            </PictureCard>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function DeepUnderneath() {
  return (
    <section id="underneath" className="mx-auto w-full max-w-[1240px] scroll-mt-10 px-5 pt-28 sm:px-8">
      <div className="grid items-center gap-12 lg:grid-cols-[0.85fr_1.15fr]">
        <Reveal>
          <Eyebrow>The secret</Eyebrow>
          <h2 className="mt-3 text-[clamp(2.1rem,4.4vw,3.3rem)] leading-[1.06]">
            Simple on top.
            <br />
            <span className="text-sky-gradient">Deep underneath.</span>
          </h2>
          <p className="mt-6 max-w-md text-[18px] leading-relaxed text-ink-soft">
            There are thousands of tools and a new one every week. You don&apos;t
            need to know any of them.
          </p>
          <p className="mt-4 max-w-md text-[18px] leading-relaxed text-ink-soft">
            You give us one link. We read, compare and look back years, with the
            newest research technology there is. Then we tell you only what
            matters for your place.
          </p>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="sky-panel rounded-[2rem] p-5 shadow-card sm:p-8">
            <Eyebrow className="!text-ink-soft">What you do</Eyebrow>
            <div className="mt-3 flex items-center justify-between rounded-[18px] bg-white py-2 pl-5 pr-2 shadow-float">
              <span className="text-[17px] font-medium">yourbusiness.com</span>
              <span className="grid size-10 place-items-center rounded-[12px] bg-ink text-white">
                <Arrow className="size-4" />
              </span>
            </div>

            <Eyebrow className="mt-8 !text-ink-soft">What we do</Eyebrow>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {DEEP.map((d, i) => (
                <motion.div
                  key={d.label}
                  className="rounded-2xl bg-white/85 px-4 py-4 shadow-card backdrop-blur"
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{ duration: 0.6, delay: 0.15 + i * 0.07, ease: EASE }}
                >
                  <p className="font-display text-[30px] font-semibold leading-none tracking-[-0.02em] sm:text-[34px]">
                    <CountUp to={d.value} />
                    {d.suffix && <span className="text-[18px] sm:text-[20px]">{d.suffix}</span>}
                  </p>
                  <p className="mt-2 text-[13px] font-medium leading-tight text-ink-soft">{d.label}</p>
                </motion.div>
              ))}
            </div>
            <p className="mt-4 text-[12px] text-ink-faint">Numbers from a sample check-up of a café.</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Closing() {
  return (
    <section className="mx-auto w-full max-w-[1240px] px-5 pb-28 pt-28 sm:px-8">
      <Reveal>
        <div className="relative overflow-hidden rounded-[2.25rem] px-6 py-20 text-center shadow-card sm:py-24">
          <Sky fade="none" />
          <div className="relative">
            <h2 className="text-[clamp(2.4rem,5.6vw,4.2rem)] leading-[1.04]">
              Work less. <span className="text-sky-gradient">Earn more.</span>
            </h2>
            <p className="mx-auto mt-4 max-w-md text-[18px] leading-relaxed text-ink-soft">
              Find out what is holding your business back. It takes about a minute.
            </p>
            <div className="mt-8 flex flex-col items-center gap-3">
              <Button href="/#top" size="lg">
                Start now. Looking is free
                <Arrow className="size-[18px]" />
              </Button>
              <p className="text-[14px] text-ink-soft">No account. No card to look.</p>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

/** A number that counts up from zero the first time it is scrolled to. */
function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true, margin: "-40px" });

  useEffect(() => {
    if (!seen || !ref.current) return;
    const node = ref.current;
    const controls = animate(0, to, {
      duration: 1.4,
      ease: EASE,
      onUpdate: (v) => {
        node.textContent = String(Math.round(v));
      },
    });
    return () => controls.stop();
  }, [seen, to]);

  // The real number is in the page from the start, so it reads right without scripts.
  return (
    <span ref={ref} className="tabular-nums">
      {to}
    </span>
  );
}
