/** Calendar-date helpers on YYYY-MM-DD strings (no time zones involved). */
const toUTC = (d: string) => {
  const [y, m, day] = d.split("-").map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, day);
};
const fromUTC = (t: number) => new Date(t).toISOString().slice(0, 10);

export const addDaysISO = (d: string, n: number) => fromUTC(toUTC(d) + n * 86_400_000);
export const nightsISO = (a: string, b: string) => Math.round((toUTC(b) - toUTC(a)) / 86_400_000);
export function eachNight(checkIn: string, checkOut: string): string[] {
  const n = nightsISO(checkIn, checkOut);
  return Array.from({ length: Math.max(0, n) }, (_, i) => addDaysISO(checkIn, i));
}
/** Today's date in Lagos (UTC+1), as YYYY-MM-DD. */
export const todayLagos = () => new Date(Date.now() + 3600_000).toISOString().slice(0, 10);
