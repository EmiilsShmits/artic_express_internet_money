"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

/**
 * The card every list in the product uses: a picture on top, words below.
 * It lifts on hover and tells the picture inside to come alive
 * (CardArt listens for the "rest" and "hover" states).
 */
export function PictureCard({
  picture,
  children,
  className = "",
}: {
  /** Usually <CardArt … />. */
  picture: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.article
      className={`flex h-full flex-col overflow-hidden rounded-card bg-card shadow-card transition-shadow duration-300 hover:shadow-lift ${className}`}
      initial="rest"
      animate="rest"
      whileHover="hover"
      variants={{ rest: { y: 0 }, hover: { y: -5 } }}
      transition={{ type: "spring", stiffness: 300, damping: 24 }}
    >
      {picture}
      <div className="flex flex-1 flex-col px-5 pb-5 pt-4">{children}</div>
    </motion.article>
  );
}
