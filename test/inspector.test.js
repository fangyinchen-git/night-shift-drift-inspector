import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inspectProject, extractReadmeCommands, extractLinks, extractScriptFileRefs } from "../src/inspector.js";

const fixture = path.join(path.dirname(fileURLToPath(import.meta.url)), "../fixtures/sample-project");

test("extracts npm commands, ignoring install", () => {
  assert.deepEqual(extractReadmeCommands("npm install then npm start and npm run deploy, npm test"), ["deploy", "start", "test"]);
});
test("extracts links", () => {
  assert.deepEqual(extractLinks("[a](docs/x.md) [b](https://example.com)"), ["docs/x.md", "https://example.com"]);
});
test("extracts local script files, ignoring flags, URLs, dependencies and globs", () => {
  assert.deepEqual(extractScriptFileRefs("node src/main.js --once"), ["src/main.js"]);
  assert.deepEqual(extractScriptFileRefs("node ./tools/x.mjs && bash scripts/run.sh"), ["./tools/x.mjs", "scripts/run.sh"]);
  assert.deepEqual(extractScriptFileRefs("node --config=other.js https://example.com/a.js | node ./node_modules/pkg/run.js test/*.js"), []);
});
test("reports a missing script target until the file exists", async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "ns-inspector-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(path.join(dir, "package.json"), JSON.stringify({ scripts: { start: "node index.js" } }));
  await writeFile(path.join(dir, "README.md"), "npm start");
  const missing = (await inspectProject(dir)).findings.find(f => f.type === "script-target-missing");
  assert.ok(missing);
  assert.strictEqual(missing.severity, "high");
  assert.match(missing.detail, /start/);
  assert.match(missing.detail, /index\.js/);
  await writeFile(path.join(dir, "index.js"), "");
  assert.ok(!(await inspectProject(dir)).findings.some(f => f.type === "script-target-missing"));
});
test("fixture drift is found: missing deploy script, broken link, TODOs", async () => {
  const r = await inspectProject(fixture);
  const types = r.findings.map(f => f.type);
  assert.ok(types.includes("documented-script-missing"));
  assert.ok(types.includes("broken-link"));
  assert.ok(types.includes("todo-markers"));
  assert.ok(types.includes("undocumented-script")); // lint
  assert.strictEqual(r.summary.high, 1);
  assert.ok(r.todoCount >= 2);
  assert.deepEqual(r.dependencies, ["left-pad"]);
});
test("missing project reports high findings instead of throwing", async () => {
  const r = await inspectProject("/nonexistent-night-shift-target");
  assert.ok(r.summary.high >= 2);
});
