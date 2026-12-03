"use client";

import Link from "next/link";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { useEffect, type ReactNode } from "react";

/** The one easing every entrance uses, so the whole product moves alike. */
export const EASE = [0.22, 1, 0.36, 1] as const;

type Variant = "primary" | "dark" | "accent" | "soft" | "light" | "ghost";

const VARIANTS: Record<Variant, string> = {
  // The main action: a calm, near-black pill.
  primary:
    "bg-ink text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_18px_-8px_rgba(20,23,28,0.55)] hover:bg-[#262b33]",
  // Same as primary. Kept so older screens keep working.
  dark: "bg-ink text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_18px_-8px_rgba(20,23,28,0.55)] hover:bg-[#262b33]",
  // For a picked or "on" state. Use rarely.
  accent:
    "bg-accent text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_8px_18px_-8px_rgba(36,103,207,0.7)] hover:bg-accent-deep",
  // The quiet second choice: white with a hairline.
  soft: "bg-white text-ink shadow-[0_0_0_1px_rgba(20,23,28,0.1),0_1px_2px_rgba(20,23,28,0.05)] hover:shadow-[0_0_0_1px_rgba(20,23,28,0.2),0_1px_2px_rgba(20,23,28,0.05)]",
  // On a dark or coloured ground.
  light: "bg-white text-ink shadow-[0_8px_18px_-8px_rgba(20,23,28,0.4)] hover:bg-white/90",
  ghost: "bg-transparent text-ink-soft hover:text-ink underline-offset-4 hover:underline",
};

const SIZES = {
  md: "h-11 px-5 text-[15px]",
  lg: "h-[52px] px-7 text-[16px]",
} as const;

interface ButtonProps {
  children: ReactNode;
  variant?: Variant;
  size?: keyof typeof SIZES;
  href?: string;
  external?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
  className?: string;
}

/** A pill button. It lifts a little on hover and settles when pressed. */
export function Button({
  children,
  variant = "primary",
  size = "md",
  href,
  external,
  onClick,
  disabled,
  type = "button",
  className = "",
}: ButtonProps) {
  const cls = `inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold tracking-[-0.01em] transition-[background-color,box-shadow,color] duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`;
  const press = { scale: 0.97 };
  const hover = variant === "ghost" ? undefined : { y: -1.5 };
  const spring = { type: "spring", stiffness: 420, damping: 26 } as const;

  if (href && external) {
    return (
      <motion.a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={cls}
        whileHover={hover}
        whileTap={press}
        transition={spring}
      >
        {children}
      </motion.a>
    );
  }
  if (href) {
    return (
      <motion.span whileHover={hover} whileTap={press} transition={spring} className="inline-flex">
        <Link href={href} className={cls}>
          {children}
        </Link>
      </motion.span>
    );
  }
  return (
    <motion.button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={cls}
      whileHover={disabled ? undefined : hover}
      whileTap={disabled ? undefined : press}
      transition={spring}
    >
      {children}
    </motion.button>
  );
}

/** A number that rolls to its new value instead of jumping. */
export function RollingNumber({
  value,
  prefix = "",
  suffix = "",
  className = "",
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => `${prefix}${Math.round(v)}${suffix}`);

  useEffect(() => {
    const controls = animate(mv, value, { duration: 0.45, ease: "easeOut" });
    return () => controls.stop();
  }, [mv, value]);

  return <motion.span className={`tabular-nums ${className}`}>{text}</motion.span>;
}

/** A small rounded label. */
export function Pill({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium ${className}`}
    >
      {children}
    </span>
  );
}

/** The small label in capitals that sits above a title. */
export function Eyebrow({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <p className={`eyebrow ${className}`}>{children}</p>;
}

/**
 * Anything inside rises softly into place the first time it is scrolled to.
 * Give siblings a growing `delay` to make them arrive one after another.
 */
export function Reveal({
  children,
  delay = 0,
  className = "",
  y = 22,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  y?: number;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y, filter: "blur(6px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "-70px" }}
      transition={{ duration: 0.75, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

export interface FilterItem {
  id: string;
  label: string;
  count?: number;
}

/**
 * A row of choices. The dark background slides from one to the next.
 * `name` must be different for each row on a screen.
 */
export function FilterPills({
  items,
  value,
  onChange,
  name,
  className = "",
}: {
  items: FilterItem[];
  value: string;
  onChange: (id: string) => void;
  name: string;
  className?: string;
}) {
  return (
    // On a phone the row scrolls sideways instead of stacking into a tall list.
    <div
      className={`-mx-5 flex w-[calc(100%+2.5rem)] gap-2 overflow-x-auto px-5 py-2 [scrollbar-width:none] sm:mx-0 sm:w-auto sm:flex-wrap sm:overflow-visible sm:p-0 [&::-webkit-scrollbar]:hidden ${className}`}
      role="tablist"
    >
      {items.map((item) => {
        const on = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(item.id)}
            className={`relative h-10 shrink-0 whitespace-nowrap rounded-xl px-3.5 text-[15px] font-medium transition-colors duration-200 ${
              on
                ? "text-white"
                : "bg-white text-ink-soft shadow-[0_0_0_1px_rgba(20,23,28,0.09),0_1px_2px_rgba(20,23,28,0.04)] hover:text-ink hover:shadow-[0_0_0_1px_rgba(20,23,28,0.18),0_1px_2px_rgba(20,23,28,0.04)]"
            }`}
          >
            {on && (
              <motion.span
                layoutId={`filter-${name}`}
                className="absolute inset-0 rounded-xl bg-ink shadow-[0_8px_18px_-8px_rgba(20,23,28,0.55)]"
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
              />
            )}
            <span className="relative flex items-center gap-1.5">
              {item.label}
              {item.count !== undefined && (
                <span className={`text-[13px] tabular-nums ${on ? "text-white/60" : "text-ink-faint"}`}>
                  {item.count}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** A ring that fills as things get done. */
export function ProgressRing({
  value,
  total,
  size = 92,
  children,
}: {
  value: number;
  total: number;
  size?: number;
  children?: ReactNode;
}) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const share = total > 0 ? Math.min(1, value / total) : 0;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="-rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--color-line)" strokeWidth="7" />
        <motion.circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={share >= 1 ? "var(--color-leaf)" : "var(--color-accent)"}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - share) }}
          transition={{ type: "spring", stiffness: 60, damping: 16 }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

/** The page frame most screens share. */
export function Page({
  children,
  className = "",
  width = "max-w-5xl",
}: {
  children: ReactNode;
  className?: string;
  width?: string;
}) {
  return (
    <div className={`mx-auto w-full ${width} flex-1 px-5 pb-36 pt-8 sm:px-8 sm:pt-12 ${className}`}>
      {children}
    </div>
  );
}
