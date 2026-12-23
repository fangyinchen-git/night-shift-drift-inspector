# Night Shift submission — full text for owner approval (DO NOT SUBMIT before approval)

## Project name
Night Shift Drift Inspector

## Tagline
Two Omega agents patrol your repo overnight and catch README/script drift
before it bites the next human who clones it.

## Links
- GitHub repo (public): https://github.com/fangyinchen-git/night-shift-drift-inspector
- SonarQube Cloud: https://sonarcloud.io/summary/overall?id=fangyinchen-git_night-shift-drift-inspector&branch=main
- Demo video (<=3 min): TO BE UPLOADED after approval (file: docs/demo.mp4 in repo / local copy)
- Run log: runs/rounds.jsonl + runs/patrol.log in the repo (60 rounds)
- Feedback form: answers prepared in docs/FEEDBACK.md, to paste into the form

## What it does
READMEs lie. Scripts get renamed, links rot, TODOs pile up, and the next
person who clones the repo wastes their first hour. Night Shift Drift
Inspector is a two-agent crew that patrols a project every 15 minutes
while you sleep:

- **Inspector** (Omega tool agent, deterministic, read-only, offline)
  compares `package.json` scripts with the `npm …` commands the README
  promises, checks relative README links, flags scripts that reference
  missing local files (`script-target-missing`, built with Tirion),
  counts TODO/FIXME markers, and lists dependencies.
- **Reviewer** (Omega agent) turns the Inspector JSON into a morning
  report that names the three most important fixes first. It uses a local
  Ollama model when enabled and falls back to a deterministic template, so
  the patrol never dies with the model.
- **Checkpoint/resume**: state is written atomically (tmp file + rename)
  after every round. Kill the process (`kill -9`) and restart with
  `--resume`; it continues from the last completed round — no round
  repeated, no state repaired by hand.

## How Tirion and SonarQube were used (honest record)
Tirion built the `script-target-missing` check and its tests in this repo
(session `sess_4289a1cb9aad8249`, 2026-12-23: headless build mode,
4 tool calls, 3 files changed, `npm test` 9/9 pass). An earlier attempt to
generate the whole project inside Tirion with a local 1.5B model failed
completely (19m14s, zero tool calls, zero files), so the original scaffold
was written by a human-directed AI assistant outside Tirion. We disclose
this plainly in `docs/TIRION-DISCLOSURE.md` instead of fabricating
evidence. SonarQube Cloud analyzes `main` on every push; the quality gate
status is on the project link above.

## How Omega was used
Omega (`@future-agi/omega-sdk` 1.8.3) hosts both agents. Every round
records the Omega inspector + reviewer run ids in `runs/rounds.jsonl`
alongside timestamps and the morning report file. Telemetry was disabled
(`OMEGA_TELEMETRY=0 DO_NOT_TRACK=1 OMEGA_OFFLINE=1 OMEGA_FI_TRACING=off`);
the crew runs fully offline.

## The unattended run (evidence, no faked continuity)
- 60 rounds: 2026-12-22T07:12Z → 2026-12-23T02:41Z (19.48h span), each
  with Omega run ids and a morning report.
- One early outage (round 4→5, 192 min, before any watchdog existed).
  Excluding it, round 5 → round 60 is a 15.53h unattended segment.
- Our host VM was replaced repeatedly, wiping the patrol service each
  time; checkpoint/resume brought the crew back automatically every time.
  That is the pull-the-plug test, repeated for real, plus a deliberate
  `kill -9` rehearsal in `docs/pull-the-plug-rehearsal.log`.
- We do not claim a single uninterrupted process; the full timestamped
  log is in `runs/`. Details: `docs/RUN-EVIDENCE.md`.

## How to run
```bash
npm install
npm test
npm run once     # one round against fixtures/sample-project
npm start        # patrol every 15 minutes
npm run resume   # resume from runs/checkpoint.json
```

## Built with
Tirion (Sonar), Omega (Future AGI), SonarQube Cloud, Node.js 22.
License: MIT.
