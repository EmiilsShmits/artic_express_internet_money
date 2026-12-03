"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { useEffect, useLayoutEffect, useState } from "react";
import { createCheckout, getFindings, priceFor } from "@/ux/api";
import { useSession } from "@/ux/session";
import { Fresh } from "@/components/Fresh";
import type { Findings } from "@/ux/types";
import { IconTile } from "@/components/art/CardArt";
import { Arrow, Check, Lock } from "@/components/Doodles";
import { Button, EASE, Eyebrow, Page } from "@/components/ui";

/** A new visit to this step starts clean, even though the last one is kept in the background. */
export default function PayPage() {
  return (
    <Fresh>
      <PayScreen />
    </Fresh>
  );
}

function PayScreen() {
  const router = useRouter();
  const { session, update, ready } = useSession();
  const [findings, setFindings] = useState<Findings | null>(null);
  const [email, setEmail] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  // This screen is kept in the background after you leave it. Without this, coming
  // back with the browser's Back button would show the button still waiting.
  useLayoutEffect(() => () => setBusy(false), []);

  useEffect(() => {
    let alive = true;
    getFindings(session.checkupId).then((f) => alive && setFindings(f));
    return () => {
      alive = false;
    };
  }, [session.checkupId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (ready && session.email) setEmail(session.email);
  }, [ready, session.email]);

  if (!findings || !ready) return <Page>{null}</Page>;

  const picked = findings.cards.filter((c) => session.picked.includes(c.id));
  const total = priceFor(findings.cards, session.picked);

  if (picked.length === 0) {
    return (
      <Page width="max-w-xl" className="text-center">
        <h1 className="mt-16 text-[40px] font-semibold leading-tight">Nothing picked yet.</h1>
        <p className="mt-3 text-[18px] text-ink-soft">Pick at least one card and come back here.</p>
        <div className="mt-8">
          <Button href="/found" size="lg">
            See what we found
          </Button>
        </div>
      </Page>
    );
  }

  const pay = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError(true);
      return;
    }
    setBusy(true);
    update({ email: email.trim() });
    const { url } = await createCheckout({
      checkupId: findings.checkupId,
      cardIds: session.picked,
      email: email.trim(),
    });
    // A real payment page lives on another site; the demo one is a screen here.
    if (/^https?:\/\//.test(url)) window.location.href = url;
    else router.push(url);
  };

  return (
    <Page width="max-w-4xl">
      <Link href="/found" className="text-[15px] font-medium text-ink-soft hover:text-ink">
        ← Change my picks
      </Link>
      <h1 className="mt-4 text-[clamp(2.2rem,5vw,3.4rem)] font-semibold leading-tight">
        Almost there.
      </h1>

      <div className="mt-8 grid items-start gap-10 md:grid-cols-[1fr_1.05fr]">
        {/* The order summary */}
        <motion.div
          className="rounded-card bg-card p-7 shadow-card"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EASE }}
        >
          <Eyebrow>Your picks</Eyebrow>
          <p className="mt-1.5 text-[14px] text-ink-soft">
            {[findings.business.name, findings.business.area].filter(Boolean).join(" · ")}
          </p>
          <ul className="mt-6 space-y-3.5">
            {picked.map((c, i) => (
              <motion.li
                key={c.id}
                className="flex items-center gap-3"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.15 + i * 0.06, ease: EASE }}
              >
                <IconTile icon={c.icon} tint={c.tint} className="size-11" iconClassName="size-5" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[17px] font-semibold leading-tight">{c.title}</span>
                  <span className="block text-[14px] text-ink-soft">
                    {c.count} {c.countLabel}
                  </span>
                </span>
                <span className="font-display text-[20px] font-semibold tabular-nums">€{c.price}</span>
              </motion.li>
            ))}
          </ul>
          <div className="my-6 border-t border-line" />
          <div className="flex items-baseline justify-between">
            <span className="text-[17px] font-semibold">Total</span>
            <span className="font-display text-[40px] font-semibold leading-none tabular-nums">€{total}</span>
          </div>
          <p className="mt-2 text-[14px] text-ink-soft">One payment. No subscription.</p>
        </motion.div>

        {/* Email and pay */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1, ease: EASE }}
        >
          <h2 className="text-[26px] font-semibold leading-tight">Where should we send your results?</h2>
          <p className="mt-2 text-[16px] leading-relaxed text-ink-soft">
            Your email is also your key to come back later. No password to remember.
          </p>
          <form
            className="mt-5"
            onSubmit={(e) => {
              e.preventDefault();
              pay();
            }}
          >
            <label htmlFor="email" className="sr-only">
              Your email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError(false);
              }}
              placeholder="you@yourbusiness.com"
              autoComplete="email"
              className={`h-14 w-full rounded-2xl bg-white px-5 text-[18px] font-medium outline-none transition-shadow duration-200 placeholder:font-normal placeholder:text-ink-faint ${
                error
                  ? "shadow-[0_0_0_1px_var(--color-rose),0_0_0_5px_var(--color-rose-soft)]"
                  : "shadow-card focus:shadow-[0_0_0_1px_var(--color-accent),0_0_0_5px_var(--color-accent-soft)]"
              }`}
            />
            {error && (
              <p className="mt-2 text-[15px] font-medium text-rose">
                That email doesn&apos;t look right. Check it and try again.
              </p>
            )}
            <Button type="submit" size="lg" disabled={busy} className="mt-4 w-full">
              {busy ? (
                "One moment…"
              ) : (
                <>
                  Pay €{total} and open my results <Arrow className="size-5" />
                </>
              )}
            </Button>
          </form>

          <ul className="mt-6 space-y-2.5 text-[15px] text-ink-soft">
            <li className="flex items-center gap-2">
              <Lock className="size-4 shrink-0" /> Secure payment by{" "}
              <span className="font-semibold text-ink">Creem</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="size-4 shrink-0 text-leaf" /> Your results open right after you pay
            </li>
            <li className="flex items-center gap-2">
              <Check className="size-4 shrink-0 text-leaf" /> It stays yours. Come back any time
            </li>
          </ul>
        </motion.div>
      </div>
    </Page>
  );
}
