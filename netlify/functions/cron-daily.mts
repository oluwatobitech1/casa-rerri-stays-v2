/**
 * Netlify scheduled function: calls /api/cron/daily once a day at 01:30 UTC (02:30 in Lagos),
 * the same schedule as vercel.json.
 */
export default async () => {
  const base = process.env.URL;
  const secret = process.env.CRON_SECRET;
  if (!base || !secret) {
    console.error("cron-daily: URL or CRON_SECRET is missing");
    return;
  }
  const res = await fetch(`${base}/api/cron/daily`, { headers: { authorization: `Bearer ${secret}` } });
  console.log(`cron-daily: ${res.status}`);
};

export const config = { schedule: "30 1 * * *" };
