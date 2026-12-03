"use client";

/**
 * A small helper for the team while the product runs on sample data:
 * jump to any screen, or start over. Turn it off in `lib/brand.ts`.
 */
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { useSession } from "@/ux/session";
import { EASE } from "@/components/ui";

const SCREENS: { label: string; href: string }[] = [
  { label: "1 · Start", href: "/" },
  { label: "2 · Looking", href: "/looking" },
  { label: "3 · What we found", href: "/found" },
  { label: "4 · Pay", href: "/pay" },
  { label: "5 · Thank you", href: "/pay/done" },
  { label: "6 · Your plan", href: "/results" },
  { label: "7 · My business", href: "/my-business" },
  { label: "8 · Helpers", href: "/partners" },
];

const SAMPLE_PICKS = ["website", "neighbours", "paid"];

export function DemoBar() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { session, update, reset } = useSession();

  const go = (href: string) => {
    // Later screens need something picked or paid to show their best side.
    if (["/pay", "/pay/done"].includes(href) && session.picked.length === 0) {
      update({ picked: SAMPLE_PICKS, website: session.website || "kahvilakaneli.fi" });
    }
    if (["/results", "/my-business"].includes(href) && session.unlocked.length === 0) {
      update({
        picked: SAMPLE_PICKS,
        unlocked: SAMPLE_PICKS,
        website: session.website || "kahvilakaneli.fi",
      });
    }
    setOpen(false);
    router.push(href);
  };

  return (
    <div className="fixed bottom-4 left-4 z-50 text-[13px]">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="mb-2 w-52 rounded-2xl bg-white p-2 shadow-lift"
          >
            <p className="px-2 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wider text-ink-faint">
              Jump to a screen
            </p>
            {SCREENS.map((s) => (
              <button
                key={s.href}
                onClick={() => go(s.href)}
                className="block w-full rounded-lg px-2 py-1.5 text-left font-medium hover:bg-mist"
              >
                {s.label}
              </button>
            ))}
            <div className="my-1 h-px bg-line" />
            <button
              onClick={() => {
                reset();
                setOpen(false);
                router.push("/");
              }}
              className="block w-full rounded-lg px-2 py-1.5 text-left font-medium text-rose hover:bg-rose-soft"
            >
              Start over
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 font-medium text-ink-soft shadow-card backdrop-blur hover:text-ink"
        aria-expanded={open}
      >
        <span className="size-2 rounded-full bg-accent" />
        Sample data
      </button>
    </div>
  );
}
