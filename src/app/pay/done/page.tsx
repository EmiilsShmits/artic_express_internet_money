"use client";

/**
 * Where the payment page sends the owner back to (CREEM returns to `/r/<id>`, which passes on to here).
 * It asks the server which cards are now paid for, opens them, and moves on to the plan.
 */
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { confirmPayment } from "@/ux/api";
import { useSession } from "@/ux/session";
import { Fresh } from "@/components/Fresh";
import { Confetti } from "@/components/Confetti";
import { Arrow, Check } from "@/components/Doodles";
import { Button, EASE, Page } from "@/components/ui";

type State = "checking" | "open" | "nothing";

/** A new visit to this step starts clean, even though the last one is kept in the background. */
export default function PaymentDonePage() {
  return (
    <Fresh>
      <PaymentDoneScreen />
    </Fresh>
  );
}

function PaymentDoneScreen() {
  const router = useRouter();
  const { session, update, ready } = useSession();
  const [state, setState] = useState<State>("checking");
  const asked = useRef(false);

  useEffect(() => {
    if (!ready || asked.current) return;
    asked.current = true;
    // Coming back from CREEM the address names the check-up (`?checkup=<id>`), so this also works
    // in a browser that does not remember the visit.
    const fromLink = new URLSearchParams(window.location.search).get("checkup");
    const checkupId = fromLink || session.checkupId;
    confirmPayment(checkupId, session.picked).then((paid) => {
      const unlocked = Array.from(new Set([...session.unlocked, ...paid]));
      update({ unlocked, picked: [], ...(fromLink ? { checkupId: fromLink } : {}) });
      setState(unlocked.length > 0 ? "open" : "nothing");
    });
  }, [ready, session.checkupId, session.picked, session.unlocked, update]);

  useEffect(() => {
    if (state !== "open") return;
    const id = window.setTimeout(() => router.push("/results"), 3200);
    return () => window.clearTimeout(id);
  }, [state, router]);

  return (
    <Page width="max-w-xl" className="relative flex flex-col items-center justify-center text-center">
      {state === "checking" && (
        <>
          <motion.span
            className="block size-12 rounded-full border-4 border-line border-t-accent"
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 0.8, ease: "linear" }}
          />
          <p className="mt-5 text-[18px] font-medium text-ink-soft">Opening your results…</p>
        </>
      )}

      {state === "open" && (
        <div className="relative">
          <Confetti />
          <motion.div
            className="mx-auto grid size-28 place-items-center rounded-full bg-leaf text-white shadow-[0_0_36px_6px_rgba(23,148,106,0.18),0_18px_44px_-12px_rgba(23,148,106,0.5)]"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, ease: EASE }}
          >
            <Check className="size-14" draw />
          </motion.div>
          <motion.h1
            className="mt-7 text-[clamp(2.4rem,6vw,3.6rem)] font-semibold leading-tight"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2, ease: EASE }}
          >
            Thank you. It&apos;s all yours.
          </motion.h1>
          <motion.p
            className="mt-3 text-[19px] text-ink-soft"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.32, ease: EASE }}
          >
            Your results are open
            {session.email ? (
              <>
                {" "}
                and on its way to <span className="font-semibold text-ink">{session.email}</span>
              </>
            ) : null}
            .
          </motion.p>
          <motion.div
            className="mt-8"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.44, ease: EASE }}
          >
            <Button href="/results" size="lg">
              Show me my results <Arrow className="size-5" />
            </Button>
          </motion.div>
        </div>
      )}

      {state === "nothing" && (
        <>
          <h1 className="text-[36px] font-semibold leading-tight">Nothing to open yet.</h1>
          <p className="mt-3 text-[18px] text-ink-soft">
            We could not see a finished payment. If you paid, wait a moment and open your results again.
          </p>
          <div className="mt-7">
            <Button href="/found" size="lg">
              See what we found
            </Button>
          </div>
        </>
      )}
    </Page>
  );
}
