import path from "node:path";
import { fileURLToPath } from "node:url";
import { patrol } from "./workflow.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const targetDir = path.resolve(arg("--target", path.join(root, "fixtures/sample-project")));
const runsDir = path.resolve(arg("--runs", path.join(root, "runs")));
const intervalMs = Number(arg("--interval-ms", String(15 * 60 * 1000)));
const maxRounds = args.includes("--once") ? 1 : Number(arg("--rounds", "Infinity"));
const resume = args.includes("--resume");

console.log(`[main] target=${targetDir} runs=${runsDir} intervalMs=${intervalMs} resume=${resume} pid=${process.pid} at=${new Date().toISOString()}`);
try {
  const state = await patrol({ targetDir, runsDir, intervalMs, maxRounds, resume });
  console.log(`[main] finished rounds=${state.round} at=${new Date().toISOString()}`);
} catch (error) {
  console.error(`[main] patrol failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
