#!/usr/bin/env node
/* global console, process, fetch, URL */
// Spike X1 probe (throwaway). Checks what Garmin's Personal API returns for ONE
// account. It prints only HTTP statuses, counts and FIELD NAMES, never values,
// so the output is safe to paste. It does not read any .env file: the key must
// be in the environment of your own terminal.
//
//   read -rs GARMIN_PERSONAL_API_KEY && export GARMIN_PERSONAL_API_KEY
//   node scripts/garmin-probe.mjs [days]        (default 14, max 90)

const KEY = process.env.GARMIN_PERSONAL_API_KEY;
if (!KEY) {
  console.error("Set GARMIN_PERSONAL_API_KEY in your terminal first (see header).");
  process.exit(1);
}
const BASE = "https://personal.connectapi.garmin.com";
const TOKEN_URL = `${BASE}/personalapitoken-service/personal-api/personal-api-key/token`;
const DAYS = Math.min(Math.max(Number(process.argv[2]) || 14, 1), 90);

const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return iso(d);
};

const typeOf = (v) => (v === null ? "null" : Array.isArray(v) ? "array" : typeof v);

// Collect "path:type" for every field, up to depth 3. Never records values.
function fieldPaths(value, prefix = "", depth = 0, out = new Set()) {
  if (Array.isArray(value)) {
    for (const item of value.slice(0, 25)) fieldPaths(item, `${prefix}[]`, depth, out);
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      const p = prefix ? `${prefix}.${k}` : k;
      out.add(`${p}:${typeOf(v)}`);
      if (depth < 2) fieldPaths(v, p, depth + 1, out);
    }
  }
  return out;
}

function countItems(body) {
  if (Array.isArray(body)) return body.length;
  if (body && typeof body === "object") {
    for (const v of Object.values(body)) if (Array.isArray(v)) return `${v.length} (in a list field)`;
    return "object";
  }
  return typeOf(body);
}

let token;

async function exchange() {
  const res = await fetch(TOKEN_URL, { method: "POST", headers: { Authorization: `ApiKey ${KEY}` } });
  console.log(`\n== token exchange: HTTP ${res.status}`);
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    // Not JSON: the body may be the bare token. Never print it, only its shape.
    const bare = text.trim().replace(/^"|"$/g, "");
    if (/^[\w.~+/=-]{20,}$/.test(bare)) {
      token = bare;
      console.log(`   response is a bare token (${bare.length} chars, ${bare.split(".").length} dot-separated parts)`);
    } else {
      console.log(`   response is not JSON and does not look like a token (${text.length} chars)`);
    }
  }
  if (json) {
    console.log("   fields:", [...fieldPaths(json)].join(", "));
    token = json.access_token ?? json.token ?? json.accessToken;
    for (const k of ["expires_in", "expiresIn"]) if (typeof json[k] === "number") console.log(`   ${k}: ${json[k]}`);
  }
  if (!token) {
    console.log("   no access token found in the response; stopping.");
    process.exit(2);
  }
}

async function probe(label, path, query = {}) {
  const url = new URL(path, BASE);
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, String(v));
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const rate = [...res.headers.entries()]
    .filter(([k]) => /rate|limit|retry|quota/i.test(k))
    .map(([k, v]) => `${k}=${v}`);
  console.log(`\n== ${label}: HTTP ${res.status}${rate.length ? `  [${rate.join("; ")}]` : ""}`);
  const text = await res.text();
  if (!res.ok) {
    console.log(`   error snippet: ${text.slice(0, 120).replace(/\s+/g, " ")}`);
    return null;
  }
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    console.log(`   not JSON, ${text.length} bytes`);
    return null;
  }
  console.log(`   items: ${countItems(body)}`);
  const paths = [...fieldPaths(body)];
  console.log(`   fields (${paths.length}): ${paths.slice(0, 120).join(", ")}${paths.length > 120 ? ", ..." : ""}`);
  return body;
}

await exchange();

const from = daysAgo(DAYS);
const to = daysAgo(0);
const yesterday = daysAgo(1);

// 1. Activities: do CrossFit and strength sessions appear, and as which type keys?
const acts = await probe("activities (recent window)", "/activitylist-service/activities/search/activities", {
  startDate: from,
  endDate: to,
  limit: 99,
});
const list = Array.isArray(acts) ? acts : (acts && Object.values(acts).find(Array.isArray)) || [];
if (list.length) {
  const counts = {};
  for (const a of list) {
    const k = a?.activityType?.typeKey ?? "(no typeKey)";
    counts[k] = (counts[k] ?? 0) + 1;
  }
  console.log("   activity type keys:", JSON.stringify(counts));
}

// 2. Same data through the summary-range endpoint
await probe("activity summary range", `/wellnessactivity-service/activity/summary/range/${from}/${to}`);

// 3. Recovery metrics
await probe("sleep (yesterday)", "/sleep-service/sleep/dailySleep", { date: yesterday });
await probe("HRV range", `/hrv-service/hrv/daily/${from}/${to}`);
await probe("stress range", `/usersummary-service/stats/stress/daily/${from}/${to}`);
await probe("body battery range", "/wellness-service/wellness/bodyBattery/reports/daily", {
  startDate: from,
  endDate: to,
});
await probe("daily heart rate (yesterday)", "/wellness-service/wellness/dailyHeartRate", { date: yesterday });
await probe("daily summary (yesterday)", "/usersummary-service/usersummary/daily", { calendarDate: yesterday });
await probe("VO2 max range", `/metrics-service/metrics/maxmet/daily/${from}/${to}`);
await probe("heart rate zones", "/biometric-service/heartRateZones/v2");

// 4. History depth and range limits (names, statuses and counts only)
console.log("\n--- history depth and limits ---");
const oldest = await probe("oldest activity in the last 3 years (asc, limit 1)", "/activitylist-service/activities/search/activities", {
  startDate: daysAgo(365 * 3),
  endDate: to,
  sortOrder: "asc",
  limit: 1,
});
const first = Array.isArray(oldest) ? oldest[0] : undefined;
if (first?.startTimeLocal) console.log(`   earliest activity month in window: ${String(first.startTimeLocal).slice(0, 7)}`);
await probe("sleep one year ago", "/sleep-service/sleep/dailySleep", { date: daysAgo(365) });
await probe("HRV range of 90 days", `/hrv-service/hrv/daily/${daysAgo(90)}/${to}`);
await probe("HRV range of 365 days", `/hrv-service/hrv/daily/${daysAgo(365)}/${to}`);

console.log("\nDone. Nothing above contains values from your data, only names, counts and statuses.");
