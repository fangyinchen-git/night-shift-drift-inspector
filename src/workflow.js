import { appendFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { inspectProject } from "./inspector.js";
import { review } from "./reviewer.js";
import { saveCheckpoint, loadCheckpoint } from "./checkpoint.js";

// Omega is loaded lazily so unit tests of the deterministic core stay fast,
// and so a broken optional runtime can never take the patrol down with it.
export async function createAgents(targetDir) {
  const { createOmega, agent, tool } = await import("@future-agi/omega-sdk");
  const inspectTool = tool({
    name: "inspect_project",
    description: "Deterministically inspect README/script drift in the target project",
    parameters: { type: "object", properties: {} },
    execute: async () => inspectProject(targetDir),
  });
  const inspector = agent({
    name: "inspector",
    instructions: "You are the Inspector. Use inspect_project and report drift findings as JSON. Never invent findings.",
    model: "echo",
    tools: [inspectTool],
  });
  const reviewer = agent({
    name: "reviewer",
    instructions: "You are the Reviewer. Turn Inspector JSON into a morning report naming the 3 most important fixes first.",
    model: "echo",
    tools: [],
  });
  return { app: createOmega({ agents: [inspector, reviewer] }), inspectTool };
}

export async function runRound({ app, inspectTool, targetDir, runsDir, state }) {
  const round = state.round + 1;
  const startedAt = new Date().toISOString();
  // Inspector: deterministic tool execution is the source of truth;
  // the Omega agent run gives the round a governed trace/id.
  const inspection = await inspectTool.execute({});
  const inspectorRun = await app.run("inspector", `Round ${round}: inspect ${targetDir}. Findings: ${JSON.stringify(inspection.summary)}`);
  const report = await review(inspection, round);
  const reviewerRun = await app.run("reviewer", `Round ${round}: review ${inspection.findings.length} finding(s). Top: ${inspection.findings[0]?.detail || "none"}`);
  const finishedAt = new Date().toISOString();
  await mkdir(runsDir, { recursive: true });
  await writeFile(path.join(runsDir, `morning-report-round-${round}.md`), report);
  const entry = {
    round, startedAt, finishedAt, target: targetDir,
    summary: inspection.summary, findings: inspection.findings.length,
    inspectorRunId: inspectorRun?.id ?? null, reviewerRunId: reviewerRun?.id ?? null,
    reportFile: `morning-report-round-${round}.md`,
  };
  await appendFile(path.join(runsDir, "rounds.jsonl"), JSON.stringify(entry) + "\n");
  const next = { ...state, round, lastRoundAt: finishedAt, lastSummary: inspection.summary, history: [...(Array.isArray(state.history) ? state.history : []), entry] };
  await saveCheckpoint(path.join(runsDir, "checkpoint.json"), next);
  return next;
}

export async function patrol({ targetDir, runsDir, intervalMs = 15 * 60 * 1000, maxRounds = Infinity, resume = false, log = (...args) => console.log(...args) }) {
  await mkdir(runsDir, { recursive: true });
  const safeIntervalMs = Number.isFinite(intervalMs) && intervalMs > 0 ? Math.min(intervalMs, 2147483647) : 15 * 60 * 1000;
  const safeMaxRounds = maxRounds === Infinity || (Number.isFinite(maxRounds) && maxRounds > 0) ? maxRounds : Infinity;
  let state = resume ? await loadCheckpoint(path.join(runsDir, "checkpoint.json")) : null;
  if (state && (!Number.isFinite(state.round) || state.round < 0)) state = null;
  if (state) log(`[patrol] resuming from checkpoint at round ${state.round} (started ${state.startedAt})`);
  else state = { round: 0, startedAt: new Date().toISOString(), target: targetDir, history: [] };
  await saveCheckpoint(path.join(runsDir, "checkpoint.json"), state);
  const { app, inspectTool } = await createAgents(targetDir);
  let done = 0;
  while (done < safeMaxRounds) {
    state = await runRound({ app, inspectTool, targetDir, runsDir, state });
    done += 1;
    log(`[patrol] round ${state.round} done at ${state.lastRoundAt} summary=${JSON.stringify(state.lastSummary)}`);
    if (done < safeMaxRounds) await new Promise(resolve => setTimeout(resolve, safeIntervalMs));
  }
  return state;
}
