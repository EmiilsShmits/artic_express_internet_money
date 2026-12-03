"use client";

import { useRouter } from "next/navigation";
import { Fragment, type ReactNode } from "react";

/**
 * Next keeps the last few screens alive in the background, so going back feels
 * instant. That also means a screen you arrive on again by a link or a button
 * would still hold what you typed last time (a filled field, a busy button).
 *
 * Wrap a screen in this and every new visit starts clean. Going back and
 * forward with the browser buttons still keeps things as you left them, so a
 * "busy" flag (a button that is waiting) also needs its own reset when the
 * screen is left: `useLayoutEffect(() => () => setBusy(false), [])`.
 */
export function Fresh({ children }: { children: ReactNode }) {
  const { bfcacheId } = useRouter();
  return <Fragment key={bfcacheId}>{children}</Fragment>;
}
