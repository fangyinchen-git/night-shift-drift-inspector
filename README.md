# Night Shift Drift Inspector

Two Omega agents patrol a project overnight and catch README/script drift
before it bites the next human who clones the repo.

```
            ┌─────────────┐   JSON findings   ┌─────────────┐
 target ──▶ │  Inspector  │ ────────────────▶ │  Reviewer   │ ──▶ morning report
 project    │ (Omega tool)│                   │ (Omega agent)│
            └─────────────┘                   └─────────────┘
                   every round: atomic checkpoint.json + rounds.jsonl
```

- **Inspector** — deterministic tool agent. Compares `package.json` scripts
  with the `npm …` commands the README promises, checks relative README
  links, counts TODO/FIXME markers, lists dependencies. Read-only, offline.
  - Reports a high-severity `script-target-missing` finding when a `package.json` script references a missing local script file.
- **Reviewer** — turns the Inspector JSON into a morning report naming the
  three most important fixes first. Uses a local Ollama model when
  `REVIEWER_OLLAMA=1`, otherwise a deterministic template, so the patrol
  never dies with the model.
- **Omega** (`@future-agi/omega-sdk` 1.8.3) hosts both agents; every round
  records the Omega run ids in `runs/rounds.jsonl`.
- **Checkpoint/resume** — state is written atomically (tmp file + rename)
  after every round. Kill the process (`kill -9`) and restart with
  `--resume`; it continues from the last completed round.

## Run

```bash
npm install
npm test
npm run once     # one round against fixtures/sample-project
npm start        # patrol every 15 minutes (default target: the fixture)
npm run resume   # resume from runs/checkpoint.json
node src/main.js --target /path/to/project --interval-ms 900000
```

Telemetry is disabled in our runs:
`OMEGA_TELEMETRY=0 DO_NOT_TRACK=1 OMEGA_OFFLINE=1 OMEGA_FI_TRACING=off`.

## Evidence

- `runs/rounds.jsonl` — one line per round with timestamps and Omega run ids
- `runs/checkpoint.json` — latest resumable state
- `runs/morning-report-round-N.md` — Reviewer output per round
- `docs/TIRION-DISCLOSURE.md` — honest disclosure of the Tirion build attempt

## Honest disclosure

Tirion built the `script-target-missing` check and its tests in this repo
(session `sess_4289a1cb9aad8249`, 2026-12-23: 4 tool calls, 3 files,
`npm test` 9/9 pass). An earlier attempt to generate the whole project
inside Tirion with a local 1.5B model failed completely — zero tool calls,
zero files — so the original scaffold was written by a human-directed AI
assistant outside Tirion. We say so plainly rather than fabricate Tirion
evidence. Full record: `docs/TIRION-DISCLOSURE.md`. Run evidence:
`docs/RUN-EVIDENCE.md`.
