# Spike X1: Garmin access

**Status:** Done (research and live probe of the owner's own account complete; owner reviews and approves)
**Date:** 2026-12-08
**Decides:** the data-access design of E2 (Garmin connection). Updates ADR 0002 (Proposed).

## Question

Which route to the owner's Garmin data is realistic and allowed, what data it returns, and what its limits are.

## Routes compared

| | Official Personal API | Unofficial library (`garmin-connect` family) |
|---|---|---|
| Access | Free. The owner creates a key in Garmin Connect web. No application, no approval. | Garmin email and password |
| Allowed | Yes, for one person's own data. Garmin says it is not intended for commercial apps serving multiple end users. | Outside Garmin's terms. Can be blocked at any time. |
| Stability | Documented, versioned API (Swagger). | Broke in March 2026 when Garmin added Cloudflare TLS fingerprinting to its login. The old npm package `garmin-connect` 1.6.2 was last released in January 2024. The fork `@flow-js/garmin-connect` 1.7.2 is active (December 2026); whether its login passes the block is untested. |
| Secrets we hold | A key that expires (30 days, 90 days, 180 days or 1 year). Revocable by the owner. | The account password. |
| MFA | Not involved | Old package: none. Fork: callback, awkward on a server. |
| Delivery | Pull only | Pull |

**Decision (proposed): use the official Personal API for E2.** The unofficial library is a fallback only if the Personal API proves to lack a metric the coach needs.

## What the Personal API offers (from Garmin's Swagger, read 2026-12-04)

Base `https://personal.connectapi.garmin.com`. The key is exchanged at `/personalapitoken-service/personal-api/personal-api-key/token` (`Authorization: ApiKey <key>`) for an access token that lasts 24 hours or until the key expires. There are no refresh tokens, so the server asks for a new token when needed.

Endpoints relevant to the coach:

- **Activities:** `/activitylist-service/activities/search/activities` (filters: `startDate`, `endDate`, `activityType`, `limit` up to 99, `start` offset, sort), `/wellnessactivity-service/activity/summary/range/{from}/{until}`, `/activity-service/activity/{id}`, `/download-service/files/activity/{id}` (FIT file).
- **Recovery and load:** `/sleep-service/sleep/dailySleep`, `/hrv-service/hrv/daily/{from}/{to}`, `/usersummary-service/stats/stress/daily/{from}/{to}`, `/wellness-service/wellness/bodyBattery/reports/daily`, `/wellness-service/wellness/dailyHeartRate`, `/usersummary-service/usersummary/daily`, `/usersummary-service/v2/dailysummaries`, `/metrics-service/metrics/maxmet/daily/{from}/{to}` (VO2 max), `/biometric-service/heartRateZones/v2`.
- Also listed: weight, hydration, steps, nutrition logs, fitness age, SpO2, menstrual cycle (not needed).
- **Not listed:** training readiness, training status, acute and chronic load, recovery time. These exist in the unofficial library but not here. The per-activity load and training effect do come with each activity (see the probe results). Reports also say Garmin removes some computed fields from API FIT files; FIT files are not needed for E2.

## Limits and risks

- **Key expiry.** The longest key lasts one year and cannot renew itself. Garmin emails a reminder about a week before expiry. E2 must show a clear "key expired, add a new one" state (PRD Principle 3), not fail silently.
- **Terms.** Single owner, own data only. Hosting the sync on our server is not explicitly addressed by Garmin's pages. Treat it as allowed for the owner's own account, and ask Garmin's developer support if this is doubted.
- **Rate limits and history depth:** not documented. The probe records what it observes.
- **Garmin can change terms or add fees on 30 days' notice** (API agreement, clause 10.1, per Sahha's summary; not read from Garmin's own text).

## Multi-user path (a later decision, not E2)

E2 is single-user, behind an owner access gate (PRD §7.1 precondition). To keep the door open, store Garmin data with an `athlete_id` and put all Garmin access behind one module so the source can change.

Routes for other athletes, best first:

1. **Garmin Starter tier.** Free, official, apply through Garmin's form (privacy policy URL, business model, expected users, third-party processors). Push only (Garmin calls our server), and no history from before the user connects. Moves E2 from pull to receive-and-store.
2. **Each tester pastes their own Personal key.** Steps for a user: Garmin Connect web, Personal API Key page, create a key, choose an expiry, copy it once, paste it into the app. The key must be stored encrypted and its expiry tracked per user. This is a grey area against the Personal tier's single-user wording: use it only with a few known testers, and ask Garmin first.
3. **Storing Garmin passwords: rejected.** It makes us hold other people's Garmin accounts, depends on a login Garmin has already broken once, and ADR 0002 forbids it.

Any multi-user step also needs E7 (accounts), the Garmin attribution rule, and the AI-processing consent rule in Garmin's agreement (clause 15.10).

## Probe results (owner's own account, 2026-12-08)

Run with `scripts/garmin-probe.mjs` (90-day window). The script printed only statuses, counts and field names. A first run used a key from the wrong account and returned empty records; it is not counted here.

| Question | Result |
|---|---|
| Token exchange | HTTP 200. The body is the bare token (a 3-part, 1,182-character string), not JSON. Data calls use `Authorization: Bearer <token>`. |
| Activities | 75 activities in 90 days: 45 `hiit`, 30 `running`. The owner's CrossFit sessions most likely appear as `hiit` (to confirm in X2). |
| Per-activity load data | Present: `activityTrainingLoad`, `aerobicTrainingEffect`, `anaerobicTrainingEffect`, `trainingEffectLabel`, `hrTimeInZone_1` to `_5`, `vO2MaxValue`, `differenceBodyBattery`, running dynamics, splits, `summarizedExerciseSets` (category, reps, volume, sets, max weight), `totalSets`, `totalReps`. Whether `hiit` sessions fill the set fields is not yet checked. |
| Sleep | Full record: stages, sleep score and its parts, respiration, sleep stress, sleep need with an HRV adjustment. Data exists for a date one year ago. |
| HRV | `hrvSummaries` with last night, weekly average, baseline bands and status. A 365-day range returned 348 entries; some days have null values. |
| Daily heart rate and summary | Resting HR and its 7-day average; steps, stress averages, intensity minutes, Body Battery (charged, drained, at wake, during sleep), respiration. |
| VO2 max | 29 entries over 90 days. |
| HR zones | Zone floors, resting HR and lactate-threshold HR used. |
| History depth | Activities go back at least to June 2025 (the earliest in a 3-year window; older data may not exist). Sleep and HRV return data for a year ago. |
| Range limits | HRV accepts 365 days in one call. **Stress and Body Battery returned HTTP 400 for a 90-day range**, but Body Battery worked for 14 days (earlier run). The exact maximum is not measured; E2 should request at most 14 days at a time. |
| Rate limits | About 16 calls in a few seconds, no 429 and no rate-limit headers. Real limits are unknown; E2 must back off on 429 anyway. |
| Not useful | `/wellnessactivity-service/activity/summary/range` returned 0 items in both runs. Use the activity search instead. |
| Not available | Training readiness, training status, acute and chronic load, recovery time (no endpoint in the Personal API). The per-activity load and training effect are available; a daily load must be computed by us (X2 and E3). |

## Design implications for E2

- **Source:** Personal API, behind one module with a narrow interface, so the source can change.
- **Sync:** pull with a daily token exchange; fetch activities by date window and the daily metrics in windows of at most 14 days; back off on 429; treat an empty or 204 answer as "no data" (HRV returned 204 for an empty window earlier).
- **Key expiry:** keep the key in server environment variables only; show a clear "key expired" state before and after expiry. Garmin emails a reminder about a week ahead; the app should not rely on it.
- **Fields to keep:** an allowlist. Do **not** store `startLatitude`, `startLongitude`, `endLatitude`, `endLongitude`, `locationName`, `ownerDisplayName`, `ownerFullName`, profile image URLs or `ownerId`. The coach does not need them, and the app will be public.
- **Initial import:** the data supports at least 12 months of activities and daily recovery metrics; the exact amount is set when E2's change is defined (PRD §7.1).
- **Storage:** every row carries an `athlete_id` from the start (multi-user path above).

## Still open (does not block E2's design)

- Whether `hiit` activities include `summarizedExerciseSets` values for the owner's CrossFit sessions (X2).
- The exact maximum range for stress and Body Battery, and Garmin's real rate limits.
- Whether Garmin accepts a server-hosted sync for the owner's own account (not explicitly addressed in its pages).

## Sources

- Garmin: [program overview](https://developer.garmin.com/gc-developer-program/overview/), [Personal API](https://developer.garmin.com/gc-developer-program/personal/personal-api), [Personal API FAQ](https://developer.garmin.com/gc-developer-program/personal/personal-faq/), [Swagger docs](https://developer.garmin.com/gc-developer-program/personal/swagger-docs/)
- [Sahha: new tiers, fees and terms](https://sahha.ai/blog/garmin-connect-api-reopened-fees/) (tiers, Starter and Enterprise terms; secondary source)
- [the5krunner: Garmin personal API](https://the5krunner.com/2026/10/22/garmin-personal-api/) (stripped FIT fields; secondary)
- [garth deprecation discussion](https://github.com/matin/garth/discussions/222), [Garmin forum: TLS fingerprinting](https://forums.garmin.com/apps-software/mobile-apps-web/f/garmin-connect-web/433892/tls-fingerprinting-blocks-third-party-clients/2022560) (the March 2026 login break; no official Garmin reply)
- npm registry: `garmin-connect` 1.6.2 (2024-01-17), `@flow-js/garmin-connect` 1.7.2 (2026-12-02)
