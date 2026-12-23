import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import path from "node:path";

export async function saveCheckpoint(file, state) {
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}`;
  await writeFile(tmp, JSON.stringify(state, null, 2) + "\n");
  await rename(tmp, file); // atomic: a kill -9 mid-write never corrupts the checkpoint
}

export async function loadCheckpoint(file) {
  try {
    const parsed = JSON.parse(await readFile(file, "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch { /* missing or corrupt checkpoint: start fresh */ return null; }
}
