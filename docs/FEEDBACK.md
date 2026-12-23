# Feedback form answers (paste into WeMakeDevs feedback form after approval)

## Tirion — what worked
With a capable model behind the OpenAI-compatible provider, Tirion's
headless build mode was excellent: one prompt implemented a real feature
(`script-target-missing` check), wrote tests, updated the README, ran
`npm test` (9/9 pass) and finished in 45 seconds with a clear summary and
token accounting. Session evidence made provenance easy to document.

## Tirion — what broke
With a local Ollama `qwen2.5:1.5b` model, Tirion silently failed: a
19m14s full-project session made zero tool calls and wrote zero files —
the model described files in prose instead of calling write tools, and
nothing warned us. Chunked prompts failed the same way. The native
tool mode's ~37,852-token context also exceeded our 7.8 GiB machine.
Direct Ollama tool-calling worked, so this was the tool-description mode
plus small model combination.

## Tirion — what's missing
1. A "model is not calling tools" detector that errors loudly instead of
   accepting prose as progress.
2. A smaller default tool-schema footprint / context budget preset for
   local models, with a warning when the chosen model is likely too weak
   for build mode.
3. A pre-flight capability probe (one tiny write-tool call) before a long
   build session starts.

## Omega — what worked
Omega 1.8.3 hosted our two agents reliably for 60 rounds over ~19.5
hours. Per-round run ids gave us a clean audit trail, telemetry could be
fully disabled for offline running, and the checkpoint/resume pattern we
built on top survived repeated host VM replacements — the crew came back
automatically every time with no manual state repair.

## Omega — what broke / friction
Our agents are mostly deterministic tooling with a template fallback, so
we could not tell how much of Omega's multi-agent machinery we were
actually exercising versus echoing. Clearer examples of agents genuinely
consuming each other's tool outputs (and of long-running scheduling
built into Omega rather than an external timer) would help.

## Omega — what's missing
1. Built-in interval scheduling / daemon mode for "run every 15 minutes
   for 6+ hours" so the hackathon pattern does not need systemd/cron glue.
2. First-class checkpoint/resume helpers with atomic state writes.
3. A local run-log viewer that renders run ids, timestamps and agent
   handoffs as a morning-report timeline.
