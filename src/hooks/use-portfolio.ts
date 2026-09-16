"use client";

import { useEffect, useState } from "react";
import { getPortfolio } from "@/app/actions/portfolio";
import type { ConfirmedPortfolio } from "@/lib/portfolio";

export function usePortfolio(): { portfolio: ConfirmedPortfolio | null; refetch: () => void } {
  const [portfolio, setPortfolio] = useState<ConfirmedPortfolio | null>(null);
  const [key, setKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getPortfolio().then((result) => {
      if (!cancelled) setPortfolio(result);
    });
    return () => {
      cancelled = true;
    };
  }, [key]);

  return { portfolio, refetch: () => setKey((k) => k + 1) };
}
