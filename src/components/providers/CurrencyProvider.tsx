"use client";

import { preferencesAllowed } from "@/lib/consent";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { CurrencyCode } from "@/lib/types";

/**
 * Display currency (FR-9.3). Prices arrive from the server in NGN; USD
 * display uses the admin-set daily rate passed in from the server. The
 * charge currency is chosen when a room is selected and then locked.
 */
const Ctx = createContext<{ currency: CurrencyCode; setCurrency: (c: CurrencyCode) => void; ngnPerUsd: number }>({ currency: "NGN", setCurrency: () => {}, ngnPerUsd: 1 });
const KEY = "crs.currency";

export function CurrencyProvider({ children, ngnPerUsd, initial = "NGN" }: { children: ReactNode; ngnPerUsd: number; initial?: CurrencyCode }) {
  const [currency, setState] = useState<CurrencyCode>(initial);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === "USD" || saved === "NGN") setState(saved);
    } catch {
      /* storage unavailable */
    }
  }, []);
  const setCurrency = useCallback((c: CurrencyCode) => {
    setState(c);
    if (!preferencesAllowed()) return; // remembered only with the visitor's consent
    try {
      localStorage.setItem(KEY, c);
    } catch {
      /* ignore */
    }
    document.cookie = `crs_currency=${c}; path=/; max-age=31536000; samesite=lax`;
  }, []);
  return <Ctx.Provider value={{ currency, setCurrency, ngnPerUsd }}>{children}</Ctx.Provider>;
}

export const useCurrency = () => useContext(Ctx);
