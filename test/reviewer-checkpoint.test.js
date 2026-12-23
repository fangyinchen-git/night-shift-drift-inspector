import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { templateReport, review } from "../src/reviewer.js";
import { saveCheckpoint, loadCheckpoint } from "../src/checkpoint.js";

const inspection = {
  target: "/x", inspectedAt: "2026-12-22T00:00:00Z", filesScanned: 3,
  scripts: ["start"], summary: { high: 1, medium: 0, low: 0 },
  findings: [{ type: "documented-script-missing", severity: "high", detail: "README mentions deploy" }],
};
test("template report names top fix", () => {
  const md = templateReport(inspection, 7);
  assert.match(md, /round 7/);
  assert.match(md, /README mentions deploy/);
});
test("review falls back to template without Ollama opt-in", async () => {
  process.env.REVIEWER_OLLAMA = "";
  assert.match(await review(inspection, 1), /deterministic template/);
});
test("checkpoint round-trips and missing file is null", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "ns-ckpt-"));
  const file = path.join(dir, "checkpoint.json");
  assert.strictEqual(await loadCheckpoint(file), null);
  await saveCheckpoint(file, { round: 5, history: [] });
  const loaded = await loadCheckpoint(file);
  assert.ok(loaded);
  assert.strictEqual(loaded.round, 5);
  assert.match(await readFile(file, "utf8"), /"round": 5/);
});
