# 0009. Garmin data through the official Personal API

**Status:** Proposed
**Date:** 2026-12-08

## Context

ADR 0002 chose an unofficial npm library with the owner's Garmin password, because the official route's availability and terms were unchecked. Spike X1 (`docs/spikes/X1-garmin-access.md`) checked them. Garmin reopened its developer program on 21 October 2026 with a free Personal tier: the owner creates a key in Garmin Connect, with no application and no approval. The key is for one person's own data, is pull-only, and expires after 30 days to one year. A live probe on the owner's account returned activities (with per-activity training load and training effect), sleep, HRV, resting heart rate, Body Battery, stress, VO2 max and HR zones, with at least 12 months of history. The unofficial route broke in March 2026 when Garmin added TLS fingerprinting to its login, and the old npm package has had no release since January 2024.

## Options considered

- **Official Personal API (chosen).** Allowed, documented, no password held. Costs: the key must be renewed by hand at least once a year; no training readiness, training status or daily load endpoint; single owner only.
- **Unofficial library with the owner's password (ADR 0002).** More metrics, but outside Garmin's terms, already broken once by a login change, no maintained version known to pass the block, and it needs the password on the server. Kept only as a fallback if a needed metric turns out to be missing; none is today.
- **Garmin Starter tier (official, for other athletes).** Free, requires an application; push only, no history from before a user connects. Not needed for the owner alone; the route for opening the app to others later.
- **Other athletes' Personal keys, or their passwords.** Keys: grey area against the Personal tier's single-user wording, only for a few known testers and after asking Garmin. Passwords: rejected.

## Decision

E2 reads the owner's Garmin data through the official Personal API, with the key only in server environment variables. Access sits behind one module and every stored row carries an `athlete_id`, so another source can replace it. Opening the app to other athletes is a separate decision after the validation checkpoint (PRD §10), starting with the Starter tier.

## Consequences

- If accepted, this supersedes the decision in ADR 0002; the owner then sets 0002's status to "Superseded by 0009".
- The app must show a clear "key expired" state and never fail silently (PRD Principle 3).
- Daily load is computed by us from per-activity load and heart-rate data (spikes and epics X2, E3), not read from Garmin.
- Stored data uses an allowlist of fields; location and profile fields are never stored.
- Garmin can change terms or add fees on 30 days' notice; revisit if that happens.
