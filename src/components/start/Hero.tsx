"use client";

import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { paymentIsReal, startCheckup } from "@/ux/api";
import { BRAND } from "@/ux/brand";
import { SAMPLE_BUSINESS } from "@/ux/sample-data";
import { prettyWebsite, useSession } from "@/ux/session";
import { Arrow, Check, Sparkle } from "@/components/Doodles";
import { Sky } from "@/components/Sky";
import { Button, EASE } from "@/components/ui";

const KINDS = ["café", "salon", "studio", "shop", "bakery", "gym", "restaurant"];

type Extra = "instagram" | "maps" | "notes";

const EXTRAS: { id: Extra; label: string; placeholder: string }[] = [
  { id: "instagram", label: "Instagram", placeholder: "@yourbusiness" },
  // The research takes only the website and Instagram for now, so these two wait.
  // { id: "maps", label: "Google Maps", placeholder: "Paste your Google Maps link" },
  // { id: "notes", label: "Anything else", placeholder: "Anything we should know? One sentence is fine." },
];

/** The big line, word by word. The highlighted phrase stays in one piece so its colour runs across it. */
const LINE: { text: string; accent?: boolean }[] = [
  { text: "See" },
  { text: "where" },
  { text: "you’re" },
  { text: "losing customers", accent: true },
];

const FOCUS_GLOW =
  "shadow-[0_0_0_1px_var(--color-accent),0_0_0_6px_rgba(59,138,240,0.16),0_18px_46px_-14px_rgba(40,96,170,0.36)]";

export function Hero() {
  const router = useRouter();
  const { session, update } = useSession();
  const inputRef = useRef<HTMLInputElement>(null);
  const [formScope, animateForm] = useAnimate();

  const [website, setWebsite] = useState("");
  /** True when the server takes real payment (a CREEM key is set). */
  const [realPay, setRealPay] = useState(false);
  useEffect(() => {
    let alive = true;
    void paymentIsReal().then((real) => alive && setRealPay(real));
    return () => {
      alive = false;
    };
  }, []);
  const [extras, setExtras] = useState<Record<Extra, string>>({ instagram: "", maps: "", notes: "" });
  const [open, setOpen] = useState<Extra[]>([]);
  const [focused, setFocused] = useState(false);
  const [hint, setHint] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [kind, setKind] = useState(0);

  // This screen is kept in the background after you leave it. Without this, coming
  // back with the browser's Back button would show the button still waiting.
  useLayoutEffect(() => () => setLeaving(false), []);

  useEffect(() => {
    const id = window.setInterval(() => setKind((k) => (k + 1) % KINDS.length), 3200);
    return () => window.clearInterval(id);
  }, []);

  const begin = async (site: string) => {
    const clean = prettyWebsite(site);
    if (!clean) {
      setHint(true);
      animateForm(formScope.current, { x: [0, -7, 7, -4, 4, 0] }, { duration: 0.4 });
      inputRef.current?.focus();
      return;
    }
    setLeaving(true);
    setProblem(null);
    let id: string;
    try {
      ({ id } = await startCheckup({ website: clean, ...extras }));
    } catch (error) {
      setLeaving(false);
      setProblem(error instanceof Error ? error.message : "Something went wrong. Please try again.");
      return;
    }
    update({
      website: clean,
      instagram: extras.instagram,
      maps: extras.maps,
      notes: extras.notes,
      checkupId: id,
      picked: [],
      // A new check-up for the same owner keeps what they already paid for.
      unlocked: session.unlocked,
    });
    router.push("/looking");
  };

  return (
    // Pulled up behind the header (76px), so the sky starts at the very top.
    <section className="relative -mt-[76px] flex min-h-[max(100svh,760px)] flex-col items-center justify-center px-5 pb-28 pt-[124px]">
      <Sky />

      <div className="relative z-10 flex w-full max-w-[860px] flex-col items-center text-center">
        <motion.p
          className="mb-8 inline-flex items-center gap-1.5 rounded-full bg-white/70 py-1.5 pl-4 pr-4 text-[14px] font-medium text-ink-soft shadow-[0_0_0_1px_rgba(255,255,255,0.7),0_6px_20px_-10px_rgba(40,96,170,0.35)] backdrop-blur-md"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.05, ease: EASE }}
        >
          Made for your
          <span className="relative inline-block h-[1.5em] overflow-hidden align-bottom">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={KINDS[kind]}
                className="inline-block font-semibold text-ink"
                initial={{ y: "100%", opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: "-100%", opacity: 0 }}
                transition={{ duration: 0.5, ease: EASE }}
              >
                {KINDS[kind]}
              </motion.span>
            </AnimatePresence>
          </span>
        </motion.p>

        <h1 className="text-balance text-[clamp(2.6rem,6.4vw,4.9rem)] leading-[1.04]">
          {LINE.map((w, i) => (
            <motion.span
              key={w.text}
              className={`inline-block whitespace-nowrap ${w.accent ? "text-sky-gradient" : ""}`}
              initial={{ opacity: 0, y: 26, filter: "blur(10px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ duration: 0.9, delay: 0.15 + i * 0.09, ease: EASE }}
            >
              {w.text}
              {i < LINE.length - 1 ? " " : ""}
            </motion.span>
          ))}
          <motion.span
            className="inline-block"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.75 }}
          >
            .
          </motion.span>
        </h1>

        <motion.p
          className="mt-6 max-w-[560px] text-balance text-[18px] leading-relaxed text-ink-soft sm:text-[19px]"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.55, ease: EASE }}
        >
          We look at your business and show you what to fix first, and who can
          fix it for you.
        </motion.p>

        <motion.div
          className="mt-10 w-full max-w-[620px]"
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.7, ease: EASE }}
        >
          <form
            ref={formScope}
            onSubmit={(e) => {
              e.preventDefault();
              begin(website);
            }}
            className={`flex items-center gap-2 rounded-[20px] bg-white py-2 pl-5 pr-2 transition-shadow duration-300 ${
              focused ? FOCUS_GLOW : "shadow-float"
            }`}
          >
            <motion.span
              className="shrink-0 text-accent"
              animate={{ rotate: focused ? 90 : 0, scale: focused ? 1.12 : 1 }}
              transition={{ type: "spring", stiffness: 200, damping: 18 }}
            >
              <Sparkle className="size-[18px]" />
            </motion.span>
            <label htmlFor="website" className="sr-only">
              Your website
            </label>
            <input
              id="website"
              ref={inputRef}
              value={website}
              onChange={(e) => {
                setWebsite(e.target.value);
                setHint(false);
              }}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder="yourbusiness.com"
              autoComplete="url"
              inputMode="url"
              spellCheck={false}
              className="h-12 min-w-0 flex-1 bg-transparent pl-1 text-[18px] font-medium outline-none placeholder:font-normal placeholder:text-ink-faint"
            />
            <Button type="submit" size="lg" disabled={leaving} className="!h-12 shrink-0 !rounded-[14px] !px-5">
              <span className="hidden sm:inline">Take a look</span>
              <Arrow className="size-[18px]" />
            </Button>
          </form>

          <AnimatePresence>
            {hint && (
              <motion.p
                className="mt-3 text-[15px] font-medium text-rose"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
              >
                Type your website first. No website? Try the sample café below.
              </motion.p>
            )}
            {problem && !hint && (
              <motion.p
                role="alert"
                className="mt-3 text-[15px] font-medium text-rose"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
              >
                {problem}
              </motion.p>
            )}
          </AnimatePresence>

          {/* Optional extras */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[14px]">
            <span className="text-ink-faint">Add if you like:</span>
            {EXTRAS.map((x) => {
              const on = open.includes(x.id);
              return (
                <motion.button
                  key={x.id}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setOpen((o) => (on ? o.filter((v) => v !== x.id) : [...o, x.id]))}
                  className={`rounded-full px-3 py-1 font-medium transition-colors duration-200 ${
                    on
                      ? "bg-ink text-white"
                      : "bg-white/70 text-ink-soft shadow-[0_0_0_1px_rgba(20,23,28,0.08)] hover:bg-white hover:text-ink"
                  }`}
                >
                  {on ? "−" : "+"} {x.label}
                </motion.button>
              );
            })}
          </div>

          <AnimatePresence initial={false}>
            {EXTRAS.filter((x) => open.includes(x.id)).map((x) => (
              <motion.div
                key={x.id}
                initial={{ opacity: 0, height: 0, marginTop: 0 }}
                animate={{ opacity: 1, height: "auto", marginTop: 10 }}
                exit={{ opacity: 0, height: 0, marginTop: 0 }}
                transition={{ duration: 0.35, ease: EASE }}
                // Room for the focus glow, which would otherwise be cut off while the row opens.
                className="-mx-2 overflow-hidden px-2 pb-2"
              >
                <label className="sr-only" htmlFor={`extra-${x.id}`}>
                  {x.label}
                </label>
                <input
                  id={`extra-${x.id}`}
                  value={extras[x.id]}
                  onChange={(e) => setExtras((s) => ({ ...s, [x.id]: e.target.value }))}
                  placeholder={x.placeholder}
                  className="mt-1.5 h-12 w-full rounded-2xl bg-white px-5 text-[16px] shadow-card outline-none transition-shadow duration-200 placeholder:text-ink-faint focus:shadow-[0_0_0_1px_var(--color-accent),0_0_0_5px_var(--color-accent-soft)]"
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>

        <motion.ul
          className="mt-9 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[14px] font-medium text-ink-soft"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.95 }}
        >
          {[
            "Looking is free",
            "Takes a few minutes",
            BRAND.payments
              ? "Pay only for the results you pick"
              : realPay
                ? "One payment opens your whole plan"
                : "Every result is open for now",
          ].map((t) => (
            <li key={t} className="flex items-center gap-1.5">
              <span className="grid size-[18px] place-items-center rounded-full bg-leaf-soft text-leaf">
                <Check className="size-3" />
              </span>
              {t}
            </li>
          ))}
        </motion.ul>

        <motion.button
          type="button"
          onClick={() => {
            setWebsite(SAMPLE_BUSINESS.website);
            begin(SAMPLE_BUSINESS.website);
          }}
          className="mt-5 text-[14px] font-medium text-ink-faint underline decoration-ink/20 underline-offset-4 transition-colors hover:text-ink"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 1.1 }}
        >
          or try it with a sample café
        </motion.button>
      </div>

      <motion.a
        href="#what"
        className="absolute bottom-7 z-10 flex flex-col items-center gap-1 text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-faint transition-colors hover:text-ink"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.5 }}
      >
        What we look at
        <motion.span
          className="text-[14px]"
          animate={{ y: [0, 4, 0] }}
          transition={{ repeat: Infinity, duration: 2.4, ease: "easeInOut" }}
        >
          ↓
        </motion.span>
      </motion.a>
    </section>
  );
}
