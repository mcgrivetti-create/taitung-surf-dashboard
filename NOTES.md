# Project notes — Formoswell

Decisions and background that aren't obvious from the code. Copied on
2026-11-16 from Claude's per-computer memory so they travel with the repo.
**Claude: read this before changing the site, and treat the decisions here as
settled — ask before reversing one.** Add to it when a new decision is made.

## Working on this project

- Everything lives in GitHub (`mcgrivetti-create/taitung-surf-dashboard`):
  code, `data/` (committed by the data job), and the `CWA_API_KEY` secret.
  The site is GitHub Pages from `main`.
- Each computer has its own copy at **`C:\dev\taitung-surf-dashboard`** (moved
  out of OneDrive on 2026-12-02). Never keep the project in OneDrive or
  Dropbox: their sync and Git overwrite each other. GitHub is the only sync.
- New computer: install Git, then in `C:\dev` run
  `git clone https://github.com/mcgrivetti-create/taitung-surf-dashboard.git`.
  The repo is large (a data commit every 20 min) and a full download can
  break off ("RPC failed; curl 18"). If it does, delete the half-made folder
  and use `git clone --depth 200 <same URL>`; a shallow copy pulls and pushes
  normally. Then set `git config user.name mcgrivetti` and `user.email` in it.
- The bot commits data every ~20 min, so always `git pull --rebase` before
  starting and before pushing.
- The owner prefers questions one at a time, multiple-choice or short answer.

## Data job (`.github/workflows/update-data.yml`, `scripts/fetch-data.mjs`)

- Triggered by **cron-job.org** (job "updates", owner's account) at :13 and
  :33 Asia/Taipei, via `workflow_dispatch`
  (`POST .../actions/workflows/update-data.yml/dispatches`, body `{"ref":"main"}`).
  Set up 2026-10-20 because GitHub's own cron skipped most runs (gaps of
  4–5 h). The GitHub `:05`/`:35` schedule stays as a fallback; it skips itself
  if data is under 40 min old. `workflow_dispatch` always runs.
- Token: fine-grained "cron-job formoswell", this repo only, Actions
  read+write, **expires 2027-10-20**. The `X-GitHub-Api-Version: 2022-11-28`
  header is deprecated, **sunset 2028-03-10** — update it on cron-job.org
  before then.
- CWA timing: land stations post ~10–11 min after the hour; most buoys
  ~30 min. **The Chenggong buoy (46761F) posts ~1 h 20–1 h 30 after the
  hour** — on CWA's own website too (checked 2026-11-20; same since
  October). So at 13:00 the newest Chenggong reading is 11:00; the 12:00 one
  arrives between 13:13 and 13:33. That's CWA, not this site.
- A failed source keeps its previous file. Since 2026-11-20 the job only
  fails (= a GitHub email) when a source has had **no success for 3 h**
  (6 h ECMWF, 12 h logged-only models; logging steps at once), with one
  reminder a day while it stays down. Shorter failures are warnings on the
  run. `lastOkAt` / `stale` / `alertedAt` per source live in `data/meta.json`;
  the page banner only lists `stale` sources.
- api.open-meteo.com (ECMWF IFS, GFS wind) has refused or rate-limited
  GitHub's runners in ~25% of runs since 2026-11-13; retries (`omFetch`)
  didn't help. Those two are fetched once an hour (`hourlyModel`) — the
  models only publish 4×/day. marine-api.open-meteo.com is unaffected.
- Workflow: one run at a time (`concurrency`), 10-min job timeout, 45 s cap
  on every request, push retries with `pull --rebase`.
- Bump the asset version (`version.json`, `ASSET_VERSION` in js/app.js, the
  `?v=` in index.html + accuracy.html) on any css/js change, or open phones
  keep the old code.

## Dashboard (`index.html`, `js/app.js`, `css/theme.css`)

Reorganised 2026-10-13 after a friend's site, WaveSlave (https://waveslave.tw,
derived from this one), showed this one had "too much info". Don't copy
WaveSlave's code verbatim; build our own versions of its features.

- Top: always-visible **Right now** card (Chenggong buoy, Donghe wind +
  offshore call, Donghe tide now/next, sun) + a **5-day** strip (was 3; rows
  tap open a day detail: Dawn/Midday/Evening, CWA vs ECMWF with ✓ for
  closer-lately from 7-day stats, nearest tide turn, day chart with
  rating-coloured bars, period on each bar, wind arrows — **no colour key**).
- No water temp/wetsuit (declined).
- Every section collapsed on **every** visit (no remembering); each bar shows
  title + a generated summary. Order: Typhoon, Forecasts, Tide, Observations,
  Buoys, Forecast Check, Rain, Live cam. Sticky header buttons: Forecasts ·
  Tide · Observations · Buoys · Forecast Check (open + scroll), plus Map.
- Ratings: WaveSlave's Poor/Fair/Good/Firing rules (period ×1.3 inside
  scoring only). Labels Flat / Poor / Fair / Good / "Drop everything and go
  now!!!". Per-day "Best window" — **never call it "Primo"**. Periods shown
  as "1.2 m @ 7.6 s".
- Typhoon line counts only storms active by **our** retirement definition;
  says swell yes/no + date, tail "· N areas being watched".
- Buoy trend: 12 h, avg first 3 vs last 3 readings; height threshold
  **0.3 m**, period 1 s.
- Observations wind in **knots**: light < 8, moderate 8–16, strong > 16;
  trend ±3 kt vs ~3 h.
- Forecast sentence: tomorrow vs today (20% size, 1 s period) + models
  agree (≤ 0.3 m) / some spread (≤ 0.6) / split.
- Rain line: "Today: X% chance of rain · Tonight: Y%…", amount only when a
  QPF band covers Donghe (no "none expected").
- Offshore-early call: CWA dawn-speed rule (scored 11/14, Oct 16–29); ECMWF
  light-N rule (N–NW < 6 kt likely, NNE–E not) only on days CWA doesn't
  reach (9/14).
- Longer-period tag: avg(Open-Meteo, ECMWF mean period) ≥ 9.5 s "long",
  ≥ 9 s "longer".
- Dawn call (Right now, 20:00–08:00): from Donghe station wind since 19:00.
  Since 2026-12-02 it is capped at "Somewhat likely" when CWA forecasts
  15 kt+ (not W–NW) for 05–08 (both misses Nov 19–20 had CWA at 19 kt).
- 5-day offshore line, 11–14 kt band reads "Maybe offshore early" (was
  "Probably not"; it was offshore 4 of 5 such mornings). Scores Oct 30–Nov 20
  vs the Donghe station: CWA rule 17/17 firm calls, Dawn call 18/20, ECMWF
  rule 16/22.
- Under the Right now cells, one generated **wind sentence** (2026-12-02):
  Donghe station + open water (Taitung and Lanyu buoys, called against
  Donghe's beach) + building/easing (±2 kt vs 3 h earlier). The user
  dropped the bigger "Wind at a glance" card idea for this.
  Chenggong buoy has no wind sensor; Duli's has read 0 since 2026-11-12.
- Right now shows **both buoys** side by side (layout A, chosen 2026-11-20):
  Chenggong and Taitung (WRA007), "newest" tag on the later reading.
  Taitung usually reads ~80% of Chenggong (Oct–Nov, middle half 68–100%).
  The rating still uses Chenggong. Mock-up: https://claude.ai/artifact/BqLJUnSoG54v1Zhp7me2gy

### Analysis findings (Sep 14 – Oct 29 logs)

- Donghe wind: offshore share 75–80% at 03–06, 62% 07, 46% 08, 26% 09,
  ~0 10–17, rebuilds after 18. On offshore dawns, onshore (≥ 3 kt E-sector)
  arrives median 11:00 (9–14). Calm (< 4 kt) or offshore evening →
  next dawn offshore ~26/30.
- Speed bias at 24 h: CWA +4 kt dawn, +7 midday, +9 evening; ECMWF ±1;
  GFS +2–3. CWA almost never forecasts NW.
- Period: Chenggong buoy mean period runs ~0.8× model mean period. Best
  predictors Open-Meteo and ECMWF mean period (r 0.84); swell-partition
  periods poor; GFS-Wave +4 s, useless.

## Look and name

- Name **Formoswell**; subtitle "Donghe · Taitung". Icon "Peaks & swell"
  (sun behind ridges + swell lines), since 2026-10-21; the old seal logo
  looked too like WaveSlave (kept in `design/logo/retired-seal/`).
- Theme **Mountain Mist** (launched 2026-10-14, `css/theme.css`): light
  default + night mist toggle; the map stays neon. Numbers in sans (mincho
  digits are uneven); day names never wrap.
- Other theme mock-ups (Lantern, Night Session, Endless Summer, Tide Chart,
  Outrun, Coast Weave): https://claude.ai/artifact/TuduKcESfDnmUTrAUnVZpx

## Surf map (`js/map.js`, `css/map.css`, `data/wxgrid.json`)

- Launched 2026-10-13. WaveSlave-style weather map (wind/waves/swell layers,
  animated wind lines, day time bar + play) over 0–45N 100–160E on a 3°
  Open-Meteo grid, refreshed 6-hourly. Opens on Taiwan + the sea to the east;
  no grid lines.
- Opens full screen from the header Map button with an X to close.
  Open/close effect: barrel wave in, whitewater close-out out.

## Forecast Check (`accuracy.html`, `js/accuracy.js`)

Launched 2026-10-07. Tabs Waves / Wind / Tide / Typhoon swells, each Live +
Accuracy history.

- Label Météo-France MFWAM as **"Open-Meteo"** in the UI.
- Groundswell rule-of-thumb overlay = buoy period × **1.3** (not 1.5);
  scoring uses the raw buoy period.
- CWA forecast stays **Donghe only** (Taitung City point rejected). Models
  are also logged at the buoy positions (`site` records, since 2026-10-06).
- Each tab opens with a generated 2–3 sentence summary (templates, no LLM).
  A source needs ≥ 72 matched hours to be called "most accurate".
- Air pressure logged only to explain tide gauge-vs-prediction gaps.
- Bias-corrected forecast: proposed, **skipped** for now.
- Typhoon retirement rule (trial since 2026-10-07): retire after 2
  consecutive warnings that are receding + ≥ 28N + swell verdict "none".
  Owner will report misses.
- Phase 4 = the owner's own surf-session log. Don't backfill past wind
  forecasts.
- Mock-ups: waves https://claude.ai/artifact/TF5Wq5KcUBy3vWpnp7AiSP,
  tide https://claude.ai/artifact/9PxXp7Tz3YUqJnnKwDj14c, offshore mornings
  https://claude.ai/artifact/HSJ8HoBr8hNZ9bNGzagjMA

## CG Alert (2026-12-25) — "might Chenggong break?"
Owner's request: combine the Chenggong buoy, Longdong (46694A) and Hualien
(46699A) buoys and the forecasts into one rule; show a **"CG Alert"** in Right
now and on the 5-day rows. Rule lives in `js/cg-rule.js` (UMD, testable in
Node); UI in `cgPrepare / cgDayAlert / renderCgNow / cgRowTag / cgDetailHtml`
in `js/app.js`. Hidden when nothing is likely. Never call it "Primo".
- Owner's facts: last Sunday's size (buoy ≈3.0 m, 6.3–7 s, 58–63°) was the
  minimum; better angle (further E of N) and longer period wrap more; works
  on mid tides = outside ±1.5 h of dead high/low; his window is 6–8 am.
- Effective height E = H × angle factor (+1 %/° from 60°, direction capped at
  70°, clamp 0.85–1.10) × period factor (+6 %/s from 6.6 s, clamp 0.90–1.15).
  **Likely E ≥ 2.9 m, Possible E ≥ 2.5 m**, ≥ 3 forecast hours in the day.
  The alert level ignores tide and daylight (owner, 12-25). Tide only picks the
  "best windows": civil-twilight daylight on a mid tide with E ≥ 2.5 (Likely
  and smaller Possible windows both listed).
- Forecast = median of Open-Meteo, ECMWF, GFS-Wave, CWA coastal, each corrected
  to the Chenggong buoy (NE regime, lead 24): OM H×1.04 T×0.82 dir−1; ECMWF
  H×0.71 T×0.77 dir+14; GFS H×0.95 T×0.70 dir+12; CWA H×0.78 T×0.89.
- Upstream heads-up: Longdong or Hualien ≥ 3.0 m, ≥ 6.3 s, 20–90°, reading
  < 6 h old; Chenggong followed by about 8–11 h in the three NE events.
  Typhoon swell / Longdong-only readings gave false alarms (3 of 12 followed).
- Backtest: replay of Dec 19–22 reproduces "best window = Sunday afternoon into
  evening" (E 2.55 at 09:00 → 3.0+ from 15:00; Monday ≤ 2.4). Forecast hindcast,
  80 days, lead 24, pred ≥ 2.5: 8 hits / 2 false / 4 misses.
- Caveat: coefficients are judgment from one weekend plus log fits. Re-tune
  once the Phase 4 session log has real breaks. Untested above ~4.5 m (flagged).

### CG Alert update (2026-12-26), corrected 2026-12-28
Dec 26: forecast said 3.3 m / E 3.2 at 6 am; buoy read 2.4 m @ 6.4 s / E 2.6 at
06:00 and 2.2–2.6 m all day, peaking 3.7 m at 02:00 (dark). I first took it as a
no-break and raised thresholds. **Owner then reported it broke and was fun 6:00–7:30**
(the alert's 06:09–06:43 window), so those raises were reverted: Possible 2.5,
Likely 2.9 (buoy and forecast). Kept: day level counts daylight hours only; the
detail line says forecasts can run ~20% high, confirm with the buoy.
- E 2.5–2.6 at dawn breaks (fun). E 2.2 (08:00) and 2.0–2.2 (afternoon) did not.
- It was fun until 07:30, ~45 min inside the owner's "±1.5 h of high" cutoff
  (high 08:13). One observation; the 1.5 h rule may be a bit conservative on the
  rising tide. Log sessions before changing it.
- Models Dec 26: Open-Meteo 2.4 m (right), GFS 3.1, ECMWF 4.1, CWA 4.4+. Refit:
  factors barely move (OM x1.03, ECMWF x0.69, GFS x0.89, CWA x0.76).
- Hualien read 3.3–3.8 m all day while Chenggong was 2.4; Longdong tracked. Over
  the season both correlate with Chenggong equally (0.66/0.67), so upstream stays.

### CG Alert scope (2026-12-26)
Owner decision: the rule stays as it is for now (no NE-only gating). A separate
**typhoon rule** comes next typhoon season, built from the **Oct 7–8** typhoon
swell. Facts to start from: Oct 7 at Chenggong was 2.6–3.5 m, 7.8–9.1 s, 63–80°
in daylight (longer period than NE-monsoon events, which run 5.8–7.5 s), and the
24 h forecast peaked at E 2.6 against 4.4 observed, so the current rule misses it.

## 5-day bar charts (2026-12-28)

Two charts under the 5-day strip (`renderFiveDayCharts` in `js/app.js`,
`.fd-*` in `css/theme.css`): wave height, and Donghe wind speed in knots.

- **Three bars a day — Dawn / Midday / Evening** (owner's choice), reusing
  the same `DAY_BLOCKS` ranges (5–9, 9–15, 15–19) as the day details, so the
  two can't drift apart. One bar a day was rejected: it averages away the
  offshore dawn, which is the thing that matters here.
- They reuse the day chart's vocabulary rather than adding a second one —
  the same `.odc-bar` rating colours, the period printed on the bar
  (convention since 2026-10-29), and the same arrow rotated `dir + 180` to
  point where the swell or wind is heading. **No colour key**, as decided
  2026-10-14.
- **Wave bars are coloured by rating**, so the chart answers "how good", not
  only "how big". **Wind bars are coloured by `windCallDonghe`** — green
  offshore, amber cross-shore, red onshore — which makes an offshore dawn
  visible without reading a number.
- Wind source matches the row above it: CWA while it reaches the day, ECMWF
  after, and the note says so when any day is on model wind.
- Blocks already past are dimmed (`.fd-past`), not dropped.
- Directions are averaged as **vectors**, not arithmetically — the plain
  mean of 350° and 10° is 180°, exactly backwards.
- Caveat accepted at build time: these sit in the always-visible top region,
  which cuts against the 2026-10-13 "too much info" reorganisation. Move
  them into a collapsed section if the page starts to feel long.

### Traffic-light ratings (2026-12-28)

Owner found the chart colours hard to read. The cause was real, not taste:
`--danger` (Poor) was `#a8452f` and `--seal` (Firing) was `#c8553d` — two
near-identical red-browns for the **worst** and **best** ratings, so the best
rating looked like a warning. Good `#2f6b4f` and offshore `#2f7a52` were two
indistinguishable greens as well.

One scale now, `--rate-*` in `css/theme.css`, used by the chart bars, the
wind arrows, the rating pills and the offshore/onshore words in prose, so a
rating means one colour everywhere:

| | light | night mist |
| --- | --- | --- |
| Flat | `#9aa8a0` grey | `#6d7f76` |
| Poor | `#c0392b` red | `#e9907a` |
| Fair | `#d4a017` yellow | `#e8c766` |
| Good | `#2e8b57` green | `#7fc49b` |
| Firing | `#1faa4d` brighter green | `#5fe08f` |

Wind keeps the same three: offshore green, cross-shore yellow, onshore red.

Two deliberate departures from a strict three-colour traffic light:
- **Flat stays grey, not red.** Flat and Poor are different situations — a
  red bar at 0.2 m shouts about nothing. Grey recedes.
- **Firing is a brighter green than Good**, so the rare "Drop everything"
  day still jumps out instead of merging into an ordinary good one.

Hues are tuned to Mountain Mist rather than pure traffic-light values.
Colour-blind accommodation was considered and declined by the owner.
