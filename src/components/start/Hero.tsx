"use client";

import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import { Fragment, useLayoutEffect, useRef, useState } from "react";
import { startCheckup } from "@/ux/api";
import { prettyWebsite, useSession } from "@/ux/session";
import { Arrow, Sparkle } from "@/components/Doodles";
import { LoaderCircle, SkyFrame } from "@/components/SkyFrame";
import { Button, EASE } from "@/components/ui";

/** The big line, word by word. The highlighted phrase stays in one piece so its colour runs across it. */
const LINE: { text: string; accent?: boolean }[] = [
  { text: "Give" },
  { text: "your" },
  { text: "business" },
  { text: "a" },
  { text: "glow-up", accent: true },
];

const FOCUS_GLOW =
  "shadow-[0_0_0_1px_var(--color-accent),0_0_0_6px_rgba(59,138,240,0.16),0_18px_46px_-14px_rgba(40,96,170,0.36)]";

/** The whole start screen: one line, one short line under it, one field. */
export function Hero() {
  const router = useRouter();
  const { session, update } = useSession();
  const inputRef = useRef<HTMLInputElement>(null);
  const [formScope, animateForm] = useAnimate();

  const [website, setWebsite] = useState("");
  const [focused, setFocused] = useState(false);
  const [hint, setHint] = useState(false);
  const [leaving, setLeaving] = useState(false);
  /** The words are giving way to the circle, on the way to the research. */
  const [shrink, setShrink] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // This screen is kept in the background after you leave it. Without this, coming
  // back with the browser's Back button would show the circle instead of the field.
  useLayoutEffect(
    () => () => {
      setLeaving(false);
      setShrink(false);
    },
    [],
  );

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
      ({ id } = await startCheckup({ website: clean, instagram: "", maps: "", notes: "" }));
    } catch (error) {
      setLeaving(false);
      setProblem(error instanceof Error ? error.message : "Something went wrong. Please try again.");
      return;
    }
    update({
      website: clean,
      instagram: "",
      maps: "",
      notes: "",
      checkupId: id,
      picked: [],
      // A new check-up for the same owner keeps what they already paid for.
      unlocked: session.unlocked,
    });
    setShrink(true);
    window.setTimeout(() => router.push("/looking"), 650);
  };

  return (
    <SkyFrame>
      {shrink && (
        <motion.div
          className="absolute inset-0"
          initial={{ opacity: 0, scale: 0.3 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.55, ease: EASE }}
        >
          <LoaderCircle percent={0} />
        </motion.div>
      )}
      <motion.div
        className="relative z-10 flex w-full max-w-[860px] flex-col items-center text-center"
        animate={{ opacity: shrink ? 0 : 1, scale: shrink ? 0.94 : 1 }}
        transition={{ duration: 0.3, ease: EASE }}
      >
        <h1 className="text-balance text-[clamp(2.5rem,6.4vw,4.9rem)] leading-[1.04]">
          {LINE.map((w, i) => (
            <Fragment key={w.text}>
              <motion.span
                className={`relative inline-block whitespace-nowrap ${w.accent ? "text-sky-gradient text-sky-shine" : ""}`}
                initial={{ opacity: 0, y: 26, filter: "blur(10px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{ duration: 0.9, delay: 0.1 + i * 0.09, ease: EASE }}
              >
                {w.text}
                {w.accent && (
                  // A hand-drawn line that draws itself under the highlighted words.
                  <svg
                    viewBox="0 0 300 14"
                    preserveAspectRatio="none"
                    className="absolute inset-x-0 -bottom-[0.06em] h-[0.16em] w-full overflow-visible"
                    aria-hidden
                  >
                    <motion.path
                      d="M3 9 C 60 2, 120 12, 175 6 S 265 3, 297 8"
                      fill="none"
                      stroke="var(--color-accent)"
                      strokeOpacity="0.55"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.9, delay: 1.05, ease: EASE }}
                    />
                  </svg>
                )}
              </motion.span>
              {/* The space sits between the words: inside an inline block it would be dropped. */}
              {i < LINE.length - 1 ? " " : ""}
            </Fragment>
          ))}
          <motion.span
            className="inline-block"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.7 }}
          >
            .
          </motion.span>
        </h1>

        <motion.p
          className="mt-5 text-balance text-[18px] leading-relaxed text-ink-soft sm:text-[19px]"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.5, ease: EASE }}
        >
          We check it, tell you what to fix, and automate the boring bits.
        </motion.p>

        <motion.div
          className="mt-9 w-full max-w-[580px]"
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.65, ease: EASE }}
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
            <span className="shrink-0 text-accent">
              <Sparkle className="size-[18px]" />
            </span>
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

          {/* A fixed-height line, so a message never moves the card's content. */}
          <div className="mt-3 h-6 text-[15px] font-medium text-rose">
            <AnimatePresence mode="wait">
              {hint ? (
                <motion.p key="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  Type your website first.
                </motion.p>
              ) : problem ? (
                <motion.p key="problem" role="alert" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  {problem}
                </motion.p>
              ) : null}
            </AnimatePresence>
          </div>
        </motion.div>
      </motion.div>
    </SkyFrame>
  );
}
