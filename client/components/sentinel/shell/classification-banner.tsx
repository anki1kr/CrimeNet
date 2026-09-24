"use client";

import { motion } from "motion/react";

interface ClassificationBannerProps {
  level: "ROUTINE" | "SENSITIVE" | "RESTRICTED";
}

export function ClassificationBanner({ level }: ClassificationBannerProps) {
  // Map level to our okabe-ito semantic variables defined in globals.css
  const bgClass =
    level === "RESTRICTED"
      ? "bg-threat text-primary-foreground"
      : level === "SENSITIVE"
      ? "bg-attention text-primary-foreground"
      : "bg-verified text-primary-foreground";

  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      className={`w-full py-1 text-center text-xs font-bold tracking-widest uppercase ${bgClass}`}
      role="banner"
    >
      OFFICIAL - {level}
    </motion.div>
  );
}
