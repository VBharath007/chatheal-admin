"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

import styles from "./horizon-page-loader-utils/horizon-page-loader.module.css";

type HorizonPageLoaderStyle = React.CSSProperties & {
  "--horizon-accent": string;
  "--horizon-ambient-duration": string;
  "--horizon-duration": string;
};

export type HorizonPageLoaderProps =
  React.OutputHTMLAttributes<HTMLOutputElement> & {
    accent?: string;
    eyebrow?: string;
    label?: string;
    logoSrc?: string;
    logoAlt?: string;
    mode?: "fixed" | "contained";
    speed?: number;
  };

function HorizonPageLoader({
  accent = "#eeeae0",
  className,
  eyebrow = "Chat Heal · Coach Workspace",
  label = "Opening your practice…",
  logoSrc = "/logo.png",
  logoAlt = "Chat Heal — Your Wellness Companion",
  mode = "fixed",
  speed = 2200,
  style,
  ...props
}: HorizonPageLoaderProps) {
  const duration = Math.min(Math.max(speed, 1400), 4200);
  const loaderStyle = {
    ...style,
    "--horizon-accent": accent,
    "--horizon-ambient-duration": `${duration * 2}ms`,
    "--horizon-duration": `${duration}ms`,
  } as HorizonPageLoaderStyle;

  return (
    <output
      data-slot="horizon-page-loader"
      data-mode={mode}
      aria-live="polite"
      className={cn(styles.root, className)}
      style={loaderStyle}
      {...props}
    >
      <span className={styles.atmosphere} aria-hidden="true" />
      <span className={styles.content}>
        <span className={styles.logoWrap}>
          <img src={logoSrc} alt={logoAlt} className={styles.logo} />
        </span>
        <span className={styles.eyebrow}>{eyebrow}</span>
        <span className={styles.horizon} aria-hidden="true">
          <span className={styles.light} />
          <span className={styles.pearl} />
        </span>
        <span className={styles.label}>{label}</span>
      </span>
    </output>
  );
}

export { HorizonPageLoader };

export default HorizonPageLoader;
