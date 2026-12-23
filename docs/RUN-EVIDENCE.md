# Run evidence — honest narrative (no faked continuity)

## What the rules actually require (checked 2026-12-23 Taipei)
- Rules page (wemakedevs.org/hackathons/nightshift/rules) rule 06:
  agents must "run unattended for at least 6 hours during the hackathon,
  with a log to show it". It does NOT say single process, no interruption,
  or continuous uptime. Rule 09: faked logs = disqualification.
- Main page: start agents, leave them alone >=6h, keep a log; pull-the-plug
  is a separate demo test (stop mid-job, restart, resume from saved step).

## What actually happened (runs/checkpoint.json + runs/patrol.log)
- Round 1 2026-12-22T07:12Z -> round 31 2026-12-22T17:41Z: 10.49h span,
  31 checkpointed rounds, each with Omega inspector+reviewer run ids and a
  morning report. Nobody babysat rounds; recovery was automatic.
- One real outage: round 4->5 gap 192min (process died, no watchdog yet).
  Excluding it, segment round 5 (11:09Z) -> round 31 (17:41Z) = 6h32m
  unattended, max inter-round gap 20.8min, median ~19.8min.
- Why gaps: this VM is replaced every ~5-20min; replacement wipes
  /etc/systemd/system, so neither the patrol service nor any systemd timer
  survives it (verified live 2026-12-22T17:44Z: units gone, uptime 0min).
  A 1-minute ensure timer therefore only helps inside one VM lifetime.
  The only thing that reinstalls units after replacement is the external
  20-min watchdog, which is exactly the observed ~20min gap ceiling.
- Recovery is the pull-the-plug story, repeated for real: every restart
  resumes from the atomic checkpoint (round N -> N+1, startedAt preserved,
  no round repeated or backdated), kill -9 rehearsal in
  docs/pull-the-plug-rehearsal.log, plus ~10 unplanned VM-kill recoveries
  logged with [watchdog]/[ensure] lines in runs/patrol.log.

## Hardening added 2026-12-23 Taipei
- night-shift-ensure.timer (OnCalendar=minutely) + ensure service, unit
  copies persisted in app/systemd/, ensure-patrol.sh reinstalls all three
  units + enables + starts. Verified: timer active, next trigger <=60s,
  patrol active after reinstall on a fresh VM.
- Remaining ceiling: post-replacement detection latency = watchdog period
  (20min). Shortening the external watchdog is the only lever left;
  in-VM mechanisms cannot survive VM replacement by construction.

## Claim we can honestly make
"Agents ran unattended for over 6 hours (10.5h span, 6h32m segment after
the one early outage) on a host that kept dying; checkpoint/resume brought
them back automatically every time, with the full timestamped log in runs/."
We do NOT claim a single uninterrupted 6h process — that is objectively
impossible on this VM and the rules do not require it.

## Final numbers (updated 2026-12-23)
- 60 rounds total: round 1 2026-12-22T07:12Z -> round 60
  2026-12-23T02:41Z, span 19.48h, every round with Omega inspector +
  reviewer run ids and a morning report in runs/.
- Longest unattended segment excluding the one early 192min outage:
  round 5 (2026-12-22T11:09Z) -> round 60 (2026-12-23T02:41Z) = 15.53h,
  max inter-round gap in that segment 25.4min (host VM replacements,
  auto-recovered from checkpoint each time).
- Tests: 9/9 pass (`npm test`), including the Tirion-built
  script-target-missing check.
