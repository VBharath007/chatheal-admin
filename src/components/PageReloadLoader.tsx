"use client";

import * as React from "react";
import HorizonPageLoader from "./HorizonPageLoader";

export default function PageReloadLoader({
  eyebrow = "Chat Heal · Coach Workspace",
  label = "Opening your practice…",
  minDisplayMs = 720,
}: {
  eyebrow?: string;
  label?: string;
  minDisplayMs?: number;
}) {
  const [phase, setPhase] = React.useState<"visible" | "fading" | "done">("visible");

  React.useEffect(() => {
    let minElapsed = false;
    let docLoaded = document.readyState === "complete";
    let startedFade = false;
    let doneTimer: number | undefined;

    const tryFade = () => {
      if (!minElapsed || !docLoaded || startedFade) return;
      startedFade = true;
      setPhase("fading");
      doneTimer = window.setTimeout(() => {
        setPhase("done");
      }, 380);
    };

    const minTimer = window.setTimeout(() => {
      minElapsed = true;
      tryFade();
    }, minDisplayMs);

    const onLoad = () => {
      docLoaded = true;
      tryFade();
    };

    if (!docLoaded) {
      window.addEventListener("load", onLoad, { once: true });
    }

    const safetyTimer = window.setTimeout(() => {
      minElapsed = true;
      docLoaded = true;
      tryFade();
    }, 2200);

    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(safetyTimer);
      if (doneTimer) window.clearTimeout(doneTimer);
      window.removeEventListener("load", onLoad);
    };
  }, [minDisplayMs]);

  if (phase === "done") return null;

  return (
    <HorizonPageLoader
      eyebrow={eyebrow}
      label={label}
      mode="fixed"
      style={{
        opacity: phase === "fading" ? 0 : 1,
        pointerEvents: phase === "fading" ? "none" : "auto",
        transition: "opacity 380ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    />
  );
}
