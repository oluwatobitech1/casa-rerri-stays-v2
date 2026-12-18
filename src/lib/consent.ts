/**
 * Cookie consent (NDPA 2023). Essential storage (sign-in, booking access, the consent
 * choice itself, remembering a dismissed pop-up) is always on. "Preferences"
 * (saved currency, chat history) is stored only after the visitor accepts it.
 * Casa Rerri Stays uses no advertising or analytics cookies.
 */
export type Consent = "all" | "essential";
export const CONSENT_COOKIE = "crs_consent";
export const CONSENT_EVENT = "crs:consent";

export function readConsent(): Consent | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(/(?:^|;\s*)crs_consent=(all|essential)/);
  return (m?.[1] as Consent | undefined) ?? null;
}

export function saveConsent(c: Consent) {
  document.cookie = `${CONSENT_COOKIE}=${c}; path=/; max-age=${60 * 60 * 24 * 180}; samesite=lax`;
  if (c === "essential") {
    // withdraw: remove preference storage set earlier
    document.cookie = "crs_currency=; path=/; max-age=0; samesite=lax";
    try {
      localStorage.removeItem("crs_currency");
      localStorage.removeItem("crs_chat");
    } catch {
      /* storage unavailable */
    }
  }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: c }));
}

export const preferencesAllowed = () => readConsent() === "all";
