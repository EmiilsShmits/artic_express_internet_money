"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { getPartners, joinAsHelper } from "@/ux/api";
import type { Partner } from "@/ux/types";
import { CardArt } from "@/components/art/CardArt";
import { Arrow, Check } from "@/components/Doodles";
import { PictureCard } from "@/components/PictureCard";
import { Button, EASE, Eyebrow, Page, Reveal } from "@/components/ui";

export default function PartnersPage() {
  const [partners, setPartners] = useState<Partner[]>([]);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");

  useEffect(() => {
    let alive = true;
    getPartners().then((p) => alive && setPartners(p));
    return () => {
      alive = false;
    };
  }, []);

  const join = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return;
    setState("busy");
    await joinAsHelper(email.trim());
    setState("sent");
  };

  return (
    <Page width="max-w-6xl">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="text-[clamp(2.4rem,5.6vw,4rem)] font-semibold leading-[1.02]">
          Helpers we trust.
        </h1>
        <p className="mt-5 text-balance text-[19px] leading-relaxed text-ink-soft">
          The tools and people who can do a fix for you.
        </p>
      </div>

      <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {partners.map((p, i) => (
          <Reveal key={p.id} delay={i * 0.06} className="h-full">
            <PictureCard picture={<PartnerPicture partner={p} />}>
              <Eyebrow>{p.helpsWith}</Eyebrow>
              <h3 className="mt-2 text-[22px] font-semibold leading-tight">{p.name}</h3>
              <p className="mt-2 text-[16px] leading-relaxed text-ink-soft">{p.does}</p>
              <p
                className={`mt-4 self-start rounded-full px-3 py-1 text-[14px] font-semibold ${
                  p.behindTheScenes ? "bg-mist text-ink-soft" : "bg-butter"
                }`}
              >
                {p.offer}
              </p>
              <div className="mt-auto pt-6">
                {p.url ? (
                  <Button href={p.url} external variant="soft">
                    Visit {p.name} <Arrow className="size-4" />
                  </Button>
                ) : (
                  <span className="text-[15px] font-medium text-ink-faint">Link coming soon</span>
                )}
              </div>
            </PictureCard>
          </Reveal>
        ))}
      </div>

      <p className="mt-6 text-center text-[14px] text-ink-faint">
        Offers on this page are examples.
      </p>

      {/* For builders */}
      <motion.section
        className="sky-panel mt-16 overflow-hidden rounded-[2rem] px-7 py-12 text-center sm:px-12"
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={{ duration: 0.7, ease: EASE }}
      >
        <Eyebrow>For builders</Eyebrow>
        <h2 className="mx-auto mt-3 max-w-2xl text-[clamp(2rem,4.6vw,3.3rem)] font-semibold leading-[1.04]">
          Built something that helps local businesses?
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-[18px] leading-relaxed text-ink-soft">
          We show it to owners at the exact moment our check-up says they need
          it. You get customers who are ready. They get help they can trust.
        </p>

        {state === "sent" ? (
          <p className="mt-8 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-[17px] font-semibold text-leaf shadow-card">
            <Check className="size-5" draw /> Thank you. We&apos;ll write to you soon.
          </p>
        ) : (
          <form
            className="mx-auto mt-8 flex max-w-md flex-col gap-3 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              join();
            }}
          >
            <label htmlFor="join-email" className="sr-only">
              Your email
            </label>
            <input
              id="join-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@yourproduct.com"
              className="h-[52px] w-full min-w-0 rounded-full bg-white px-6 text-[17px] text-ink shadow-card outline-none transition-shadow duration-200 placeholder:text-ink-faint focus:shadow-[0_0_0_1px_var(--color-accent),0_0_0_5px_var(--color-accent-soft)] sm:w-auto sm:flex-1"
            />
            <Button type="submit" variant="primary" size="lg" disabled={state === "busy"}>
              {state === "busy" ? "One moment…" : "Join as a helper"}
            </Button>
          </form>
        )}
      </motion.section>
    </Page>
  );
}

/** The service's own picture. If it cannot be loaded (no connection), the drawn one shows instead. */
function PartnerPicture({ partner }: { partner: Partner }) {
  const [broken, setBroken] = useState(false);
  if (!partner.image || broken) return <CardArt icon={partner.icon} tint={partner.tint} />;
  return (
    <div className="relative aspect-[1200/630] w-full shrink-0 overflow-hidden bg-mist">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={partner.image}
        alt=""
        loading="lazy"
        className="size-full object-cover"
        onError={() => setBroken(true)}
      />
    </div>
  );
}
