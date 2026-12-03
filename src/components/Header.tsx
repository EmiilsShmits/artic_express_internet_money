"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { BRAND } from "@/ux/brand";
import { useSession } from "@/ux/session";

export function Logo() {
  return (
    <Link href="/" aria-label={`${BRAND.name} home`}>
      <motion.span className="inline-flex items-center gap-2.5" initial="rest" whileHover="hover" animate="rest">
        <span className="grid size-8 place-items-center rounded-[10px] bg-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_6px_14px_-6px_rgba(20,23,28,0.5)]">
          {/* A rising line: things going up. It draws itself again on hover. */}
          <svg viewBox="0 0 24 24" fill="none" className="size-[18px]" aria-hidden>
            <motion.path
              d="M4.5 16.5 9.5 11.5l3.5 3 6.5-7.5"
              stroke="#fff"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              variants={{
                rest: { pathLength: 1 },
                hover: { pathLength: [0, 1], transition: { duration: 0.6, ease: "easeOut" } },
              }}
            />
          </svg>
        </span>
        <span className="font-display text-[23px] font-semibold lowercase tracking-[-0.03em]">
          {BRAND.name}
        </span>
      </motion.span>
    </Link>
  );
}

export function Header() {
  const pathname = usePathname();
  const { session } = useSession();
  const hasPlan = session.unlocked.length > 0;
  // Keep the working screens free of anything to click away to.
  const inCard = pathname === "/" || pathname === "/looking";
  const quiet = pathname === "/looking" || pathname.startsWith("/pay");

  return (
    <header
      className={`relative z-30 mx-auto flex h-[76px] w-full items-center justify-between ${
        // On the start screen the header sits inside the sky card, so it keeps a clear distance from the card's edge.
        inCard ? "top-3 px-8 sm:top-5 sm:px-14" : "max-w-[1240px] px-5 sm:px-8"
      }`}
    >
      <Logo />
      {!quiet && (
        <nav className="flex items-center gap-0.5 whitespace-nowrap sm:gap-1">
          <span className={hasPlan ? "hidden sm:inline" : ""}>
            <NavLink href="/partners" active={pathname === "/partners"}>
              Helpers
            </NavLink>
          </span>
          {hasPlan && (
            <NavLink href="/results" active={pathname === "/results"}>
              Results
            </NavLink>
          )}
          <NavLink href="/my-business" active={pathname === "/my-business"}>
            My business
          </NavLink>
          {pathname !== "/" && (
            <Link
              href="/"
              className="ml-2 hidden h-10 items-center rounded-full bg-ink px-4 text-[13px] font-semibold uppercase tracking-[0.08em] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_18px_-8px_rgba(20,23,28,0.55)] transition-colors hover:bg-[#262b33] md:inline-flex"
            >
              New check-up
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}

function NavLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`relative rounded-full px-3 py-2 text-[13px] font-semibold uppercase tracking-[0.08em] transition-colors hover:text-ink ${
        active ? "text-ink" : "text-ink-soft"
      }`}
    >
      {children}
      {active && (
        <motion.span
          layoutId="nav-dot"
          className="absolute inset-x-3 -bottom-0.5 h-[2px] rounded-full bg-ink"
          transition={{ type: "spring", stiffness: 380, damping: 30 }}
        />
      )}
    </Link>
  );
}
