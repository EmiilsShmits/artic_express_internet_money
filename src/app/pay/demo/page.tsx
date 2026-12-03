"use client";

/**
 * Stands in for Creem's payment page while the product runs on sample data.
 * It is clearly a demo: no card fields, no money. The real `createCheckout`
 * sends the browser to Creem instead, and Creem sends it back to /pay/done.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { useEffect, useLayoutEffect, useState } from "react";
import { getFindings, priceFor } from "@/ux/api";
import { useSession } from "@/ux/session";
import { Fresh } from "@/components/Fresh";
import { Button, EASE, Page } from "@/components/ui";

/** A new visit to this step starts clean, even though the last one is kept in the background. */
export default function DemoPaymentPage() {
  return (
    <Fresh>
      <DemoPaymentScreen />
    </Fresh>
  );
}

function DemoPaymentScreen() {
  const router = useRouter();
  const { session } = useSession();
  const [total, setTotal] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  // This screen is kept in the background after you leave it. Without this, coming
  // back with the browser's Back button would show the button still waiting.
  useLayoutEffect(() => () => setBusy(false), []);

  useEffect(() => {
    let alive = true;
    getFindings(session.checkupId).then((f) => alive && setTotal(priceFor(f.cards, session.picked)));
    return () => {
      alive = false;
    };
  }, [session.checkupId, session.picked]);

  const pay = () => {
    setBusy(true);
    window.setTimeout(() => router.push("/pay/done"), 1300);
  };

  return (
    <Page width="max-w-lg" className="flex flex-col items-center justify-center text-center">
      <motion.div
        className="w-full rounded-card border border-dashed border-ink/20 bg-card p-8 shadow-card"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE }}
      >
        <span className="rounded-full bg-butter px-3 py-1 text-[13px] font-semibold">Demo payment</span>
        <h1 className="mt-5 text-[30px] font-semibold leading-tight">
          Here the real payment page opens.
        </h1>
        <p className="mt-3 text-[17px] leading-relaxed text-ink-soft">
          In the live product you pay on Creem&apos;s secure page. In this demo
          no money moves.
        </p>
        <Button onClick={pay} disabled={busy || total === null} size="lg" className="mt-7 w-full">
          {busy ? (
            <span className="flex items-center gap-2">
              <motion.span
                className="block size-4 rounded-full border-2 border-white/40 border-t-white"
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 0.7, ease: "linear" }}
              />
              Paying…
            </span>
          ) : (
            <>Pay €{total ?? "…"} (demo)</>
          )}
        </Button>
        <Link href="/pay" className="mt-4 inline-block text-[15px] font-medium text-ink-soft hover:text-ink">
          ← Go back
        </Link>
      </motion.div>
    </Page>
  );
}
