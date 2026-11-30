"use client";

import * as React from "react";
import { MotionConfig, useReducedMotion } from "motion/react";

export function ReducedMotionConfig({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

export function useShouldReduceMotion(): boolean {
  return Boolean(useReducedMotion());
}

export function usePageVisible(): boolean {
  const [visible, setVisible] = React.useState<boolean>(() =>
    typeof document === "undefined" ? true : document.visibilityState !== "hidden"
  );

  React.useEffect(() => {
    const onVisibilityChange = () => {
      setVisible(document.visibilityState !== "hidden");
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  return visible;
}
