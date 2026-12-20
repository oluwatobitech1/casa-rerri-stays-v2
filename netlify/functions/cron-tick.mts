/**
 * Netlify scheduled function: calls the site's own /api/cron/tick every 5 minutes
 * (jobs, payment re-verification, alerts, housekeeping). Runs on published deploys only.
 * Needs CRON_SECRET in the site's environment variables.
 */
export default async () => {
  const base = process.env.URL;
  const secret = process.env.CRON_SECRET;
  if (!base || !secret) {
    console.error("cron-tick: URL or CRON_SECRET is missing");
    return;
  }
  const res = await fetch(`${base}/api/cron/tick`, { headers: { authorization: `Bearer ${secret}` } });
  console.log(`cron-tick: ${res.status}`);
};

export const config = { schedule: "*/5 * * * *" };
