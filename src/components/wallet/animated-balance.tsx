"use client";

import { useEffect, useRef, useState } from "react";
import { formatMoney } from "@/lib/format";

/** Compteur animé respectant prefers-reduced-motion, en unités minimales (centimes). */
export function AnimatedBalance({
  amountMinor,
  currency,
  className,
}: {
  amountMinor: number;
  currency: string;
  className?: string;
}) {
  const [display, setDisplay] = useState(amountMinor);
  const previous = useRef(amountMinor);

  useEffect(() => {
    const from = previous.current;
    const to = amountMinor;
    previous.current = to;
    if (from === to || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplay(to);
      return;
    }
    const duration = 550;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) ** 3;
      setDisplay(Math.round(from + (to - from) * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [amountMinor]);

  return <span className={className}>{formatMoney(display, currency)}</span>;
}
