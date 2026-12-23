# Tirion usage — honest record (no fabricated evidence)

## First attempt: local small model failed (2026-12-21/22, Asia/Taipei)

We first tried Tirion (Sonar beta, version 0.5.0.983, telemetry and session
traces disabled) driving a local Ollama `qwen2.5:1.5b` model, because that
was the free, offline route available to us.

- A small "ask" probe succeeded: 5,490 input tokens, 2m38s, $0.
- The full-project build session `sess_86a8f394185d7e2c` ran 19m14s, was
  truncated, made **zero tool calls and wrote zero files**.
- Chunked prompts still failed: the 1.5B model described files in prose
  instead of calling Tirion's write tools. Direct Ollama tool-calling
  worked, so the failure was Tirion's tool-description mode combined with
  the small model; the native mode's ~37,852-token context exceeded this
  machine's memory (7.8 GiB total).

The initial scaffold was therefore written outside Tirion by a
human-directed AI assistant. We did not fabricate Tirion session evidence,
screenshots, or logs for that phase.

## Second attempt: Tirion built a real feature (2026-12-23, Asia/Taipei)

With a capable model behind Tirion's OpenAI-compatible provider, Tirion
genuinely built and verified a feature in this repo:

- Session `sess_4289a1cb9aad8249`, headless build mode, 45 seconds,
  4 tool calls, 3 files changed.
- Implemented `extractScriptFileRefs()` and the high-severity
  `script-target-missing` Inspector check in `src/inspector.js`
  (flags `package.json` scripts that reference missing local files),
  added tests in `test/inspector.test.js`, documented it in `README.md`,
  and ran `npm test`: **9/9 tests pass**.
- Model usage reported by Tirion: 50,937 input / 1,402 output tokens.

So the accurate claim is: Tirion was our build tool for the
script-target feature and its tests; the original scaffold came from a
human-directed assistant after the documented local-model failure. The
Omega runtime, checkpoint/resume, and the unattended run are real and
verifiable in `runs/`.

Feedback for the Tirion team: a "model is not calling tools" detector with
a clear error (instead of silent prose) and a smaller default tool-schema
footprint for local models would have saved us hours. With a strong model,
the same workflow completed in 45 seconds.
