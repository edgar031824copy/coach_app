#!/usr/bin/env node
/* global console, process, fetch, URL, setTimeout */
// Spike X2 (throwaway). Pulls the owner's own Garmin history through the official
// Personal API into ONE local JSON file, for analysis. The file holds personal
// training data, so this script refuses to write inside the repository. It keeps an
// allowlist of fields: no location, name or profile data. It prints only counts.
//
//   node --env-file=.env scripts/garmin-pull-history.mjs <out.json> [days]
//
// days: how far back (default 365, max 800). Takes a few minutes: one call per day
// for sleep and for the daily summary, with a short pause and backoff on 429.
import { writeFileSync } from "node:fs";
import { resolve, sep } from "node:path";

const KEY = process.env.GARMIN_PERSONAL_API_KEY;
const outArg = process.argv[2];
if (!KEY || !outArg) {
  console.error("Usage: node --env-file=.env scripts/garmin-pull-history.mjs <out.json> [days]");
  process.exit(1);
}
const out = resolve(outArg);
const repo = resolve(process.cwd());
if (out === repo || out.startsWith(repo + sep)) {
  console.error("Refusing to write personal data inside the repository. Choose a path outside it.");
  process.exit(1);
}
const DAYS = Math.min(Math.max(Number(process.argv[3]) || 365, 7), 800);

const BASE = "https://personal.connectapi.garmin.com";
const TOKEN_URL = `${BASE}/personalapitoken-service/personal-api/personal-api-key/token`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
};

let token;
async function exchange() {
  const res = await fetch(TOKEN_URL, { method: "POST", headers: { Authorization: `ApiKey ${KEY}` } });
  if (!res.ok) throw new Error(`token exchange failed: HTTP ${res.status}`);
  const text = (await res.text()).trim();
  try {
    const j = JSON.parse(text);
    token = j.access_token ?? j.token;
  } catch {
    token = text.replace(/^"|"$/g, "");
  }
  if (!token) throw new Error("no token in the exchange response");
}

const stats = { calls: 0, retries: 0, failures: 0 };
async function get(path, query = {}) {
  const url = new URL(path, BASE);
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, String(v));
  for (let attempt = 0; attempt < 6; attempt++) {
    stats.calls++;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (res.status === 429 || res.status >= 500) {
      stats.retries++;
      const wait = Number(res.headers.get("retry-after")) * 1000 || 1000 * 2 ** attempt;
      await sleep(Math.min(wait, 30000));
      continue;
    }
    if (res.status === 204) return null;
    if (!res.ok) {
      stats.failures++;
      return null;
    }
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      stats.failures++;
      return null;
    }
  }
  stats.failures++;
  return null;
}

const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => obj && obj[k] !== undefined).map((k) => [k, obj[k]]));

const ACTIVITY_KEYS = [
  "activityId", "startTimeLocal", "duration", "elapsedDuration", "movingDuration", "distance", "averageSpeed",
  "averageHR", "maxHR", "calories", "aerobicTrainingEffect", "anaerobicTrainingEffect", "trainingEffectLabel",
  "activityTrainingLoad", "hrTimeInZone_1", "hrTimeInZone_2", "hrTimeInZone_3", "hrTimeInZone_4", "hrTimeInZone_5",
  "vO2MaxValue", "differenceBodyBattery", "moderateIntensityMinutes", "vigorousIntensityMinutes", "avgPower",
  "normPower", "lapCount", "totalSets", "activeSets", "totalReps", "summarizedExerciseSets", "elevationGain",
];

async function activities() {
  const rows = [];
  for (let start = 0; ; start += 99) {
    const page = await get("/activitylist-service/activities/search/activities", {
      startDate: iso(daysAgo(DAYS)),
      endDate: iso(daysAgo(0)),
      start,
      limit: 99,
      sortOrder: "asc",
    });
    if (!Array.isArray(page) || page.length === 0) break;
    for (const a of page) rows.push({ ...pick(a, ACTIVITY_KEYS), type: a.activityType?.typeKey ?? null });
    if (page.length < 99) break;
  }
  return rows;
}

async function perDay(path, param, shape) {
  const rows = [];
  for (let i = DAYS; i >= 0; i--) {
    const date = iso(daysAgo(i));
    const body = await get(path, { [param]: date });
    if (body) rows.push({ date, ...shape(body) });
    await sleep(120);
    if (i % 60 === 0) console.error(`  ${path.split("/").pop()}: ${DAYS - i} of ${DAYS} days`);
  }
  return rows;
}

const sleepShape = (b) => {
  const s = b.dailySleepDTO ?? b;
  return {
    ...pick(s, ["sleepTimeSeconds", "deepSleepSeconds", "lightSleepSeconds", "remSleepSeconds", "awakeSleepSeconds", "avgSleepStress", "avgHeartRate", "awakeCount"]),
    score: s.sleepScores?.overall?.value ?? null,
    scoreKey: s.sleepScores?.overall?.qualifierKey ?? null,
    hrvAdjustment: s.sleepNeed?.hrvAdjustment ?? null,
    trainingFeedback: s.sleepNeed?.trainingFeedback ?? null,
  };
};

const summaryShape = (b) =>
  pick(b, [
    "totalSteps", "restingHeartRate", "lastSevenDaysAvgRestingHeartRate", "averageStressLevel", "maxStressLevel",
    "moderateIntensityMinutes", "vigorousIntensityMinutes", "bodyBatteryChargedValue", "bodyBatteryDrainedValue",
    "bodyBatteryHighestValue", "bodyBatteryLowestValue", "bodyBatteryAtWakeTime", "bodyBatteryDuringSleep", "activeKilocalories",
  ]);

await exchange();
console.error(`Pulling ${DAYS} days. Output stays outside the repo.`);
const result = { pulledAt: new Date().toISOString(), days: DAYS };

result.activities = await activities();
const hrv = await get(`/hrv-service/hrv/daily/${iso(daysAgo(DAYS))}/${iso(daysAgo(0))}`);
result.hrv = (hrv?.hrvSummaries ?? []).map((h) => ({
  date: h.calendarDate,
  ...pick(h, ["weeklyAvg", "lastNightAvg", "lastNight5MinHigh", "status"]),
  baselineLow: h.baseline?.balancedLow ?? null,
  baselineHigh: h.baseline?.balancedUpper ?? null,
}));
const zones = await get("/biometric-service/heartRateZones/v2");
result.hrZones = (Array.isArray(zones) ? zones : []).map((z) =>
  pick(z, ["sport", "restingHeartRateUsed", "lactateThresholdHeartRateUsed", "maxHeartRateUsed", "zone1Floor", "zone2Floor", "zone3Floor", "zone4Floor", "zone5Floor"]),
);
result.sleep = await perDay("/sleep-service/sleep/dailySleep", "date", sleepShape);
result.daily = await perDay("/usersummary-service/usersummary/daily", "calendarDate", summaryShape);

writeFileSync(out, JSON.stringify(result), { mode: 0o600 });

const byType = {};
for (const a of result.activities) byType[a.type] = (byType[a.type] ?? 0) + 1;
console.log(`\nSaved to the path you gave (outside the repo, mode 600).`);
console.log(`activities: ${result.activities.length} ${JSON.stringify(byType)}`);
console.log(`hrv days: ${result.hrv.length}, sleep days: ${result.sleep.length}, daily-summary days: ${result.daily.length}, hr zone sets: ${result.hrZones.length}`);
console.log(`calls: ${stats.calls}, retries: ${stats.retries}, failures: ${stats.failures}`);
