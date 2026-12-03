"use client";

/**
 * The sky behind the big moments: a soft blue that fades into the white
 * page, warm morning light in one corner, and two layers of clouds that
 * drift slowly and lean a little towards the pointer.
 *
 * Put it as the first child of a `relative` box. It fills the box and
 * never catches clicks.
 */
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { useEffect } from "react";

export function Sky({
  className = "",
  clouds = true,
  /** How much of the bottom fades into the white page: "long" for a hero, "short" for a panel. */
  fade = "long",
}: {
  className?: string;
  clouds?: boolean;
  fade?: "long" | "short" | "none";
}) {
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 30, damping: 18 });
  const sy = useSpring(py, { stiffness: 30, damping: 18 });
  const farX = useTransform(sx, (v) => v * -10);
  const farY = useTransform(sy, (v) => v * -6);
  const nearX = useTransform(sx, (v) => v * -26);
  const nearY = useTransform(sy, (v) => v * -14);

  useEffect(() => {
    if (!clouds) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const move = (e: PointerEvent) => {
      px.set(e.clientX / window.innerWidth - 0.5);
      py.set(e.clientY / window.innerHeight - 0.5);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [clouds, px, py]);

  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      <div
        className="absolute inset-0"
        style={{
          background:
            fade === "none"
              ? "linear-gradient(180deg, var(--color-sky-top) 0%, var(--color-sky-mid) 48%, var(--color-sky-low) 100%)"
              : "linear-gradient(180deg, var(--color-sky-top) 0%, var(--color-sky-mid) 36%, var(--color-sky-low) 68%, #fff 100%)",
        }}
      />
      {/* Morning light */}
      <div
        className="absolute -right-[12%] -top-[38%] aspect-square w-[78%] min-w-[560px] rounded-full"
        style={{
          background:
            "radial-gradient(closest-side, rgba(255, 236, 208, 0.9) 0%, rgba(255, 232, 200, 0.45) 38%, rgba(255, 232, 200, 0) 72%)",
        }}
      />

      {clouds && (
        <>
          <motion.div
            className="absolute -inset-x-8 top-[4%] h-[78%]"
            style={{
              x: farX,
              y: farY,
              opacity: 0.75,
              maskImage:
                "radial-gradient(ellipse 46% 62% at 50% 46%, transparent 38%, #000 96%), linear-gradient(180deg, transparent 0%, #000 22%, #000 70%, transparent 100%)",
              maskComposite: "intersect",
              WebkitMaskComposite: "source-in",
            }}
          >
            <CloudStrip src="/sky/clouds-far.svg?v=2" seconds={190} />
          </motion.div>
          <motion.div
            className="absolute -inset-x-8 top-[26%] h-[74%]"
            style={{
              x: nearX,
              y: nearY,
              maskImage:
                "radial-gradient(ellipse 40% 56% at 50% 30%, transparent 46%, #000 100%), linear-gradient(180deg, transparent 0%, #000 34%, #000 78%, transparent 100%)",
              maskComposite: "intersect",
              WebkitMaskComposite: "source-in",
            }}
          >
            <CloudStrip src="/sky/clouds-near.svg?v=2" seconds={120} />
          </motion.div>
        </>
      )}

      {fade !== "none" && (
        <div
          className={`absolute inset-x-0 bottom-0 ${fade === "long" ? "h-[42%]" : "h-[22%]"}`}
          style={{ background: "linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.86) 62%, #fff 100%)" }}
        />
      )}
    </div>
  );
}

/** One cloud picture laid twice side by side and slid one width, for ever. */
function CloudStrip({ src, seconds }: { src: string; seconds: number }) {
  return (
    <div
      className="h-full w-[200%]"
      style={{
        backgroundImage: `url(${src})`,
        backgroundSize: "50% 100%",
        backgroundRepeat: "repeat-x",
        animation: `drift ${seconds}s linear infinite`,
        willChange: "transform",
      }}
    />
  );
}
