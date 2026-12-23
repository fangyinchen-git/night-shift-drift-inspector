import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";

const SKIP = new Set(["node_modules", ".git", "runs"]);

async function walk(dir, base, out, depth = 0) {
  if (depth > 20) return out;
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { /* unreadable directory: skip it */ return out; }
  for (const e of entries) {
    if (SKIP.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) await walk(full, base, out, depth + 1);
    else if (/\.(?:md|mjs|json|js|ts|txt)$/.test(e.name)) out.push(path.relative(base, full));
  }
  return out;
}

export function extractReadmeCommands(readme) {
  const cmds = new Set();
  for (const m of readme.matchAll(/\bnpm[ \t]+run[ \t]+([A-Za-z][\w:-]*)/g)) cmds.add(m[1]);
  for (const m of readme.matchAll(/\bnpm[ \t]+([A-Za-z][\w:-]*)/g)) {
    if (!["install", "ci", "init", "exec", "run"].includes(m[1])) cmds.add(m[1]);
  }
  return [...cmds].sort((a, b) => a.localeCompare(b));
}

export function extractLinks(readme) {
  const links = [];
  for (const m of readme.matchAll(/\[[^\]\n]*\]\(([^)\s]+)\)/g)) links.push(m[1]);
  return links;
}

export function extractScriptFileRefs(scriptCommand) {
  if (typeof scriptCommand !== "string") return [];
  const refs = new Set();
  for (const token of scriptCommand.match(/"[^"]*"|'[^']*'|[^\s;&|<>]+/g) || []) {
    const ref = token.replace(/^['"]|['"]$/g, "");
    if (/^[-/]|[:=*$?{}\[\]]/.test(ref) || ref.split("/").includes("node_modules")) continue;
    if (path.normalize(ref).startsWith(`..${path.sep}`)) continue;
    if (/\.(?:jsx|tsx|mjs|cjs|mts|cts|js|ts|bash|sh|py)$/i.test(ref)) refs.add(ref);
  }
  return [...refs];
}

export async function inspectProject(targetDir) {
  const findings = [];
  let pkg = null;
  try { pkg = JSON.parse(await readFile(path.join(targetDir, "package.json"), "utf8")); }
  catch { findings.push({ type: "missing-package-json", severity: "high", detail: "package.json not found or invalid" }); }
  let readme = "";
  try { readme = await readFile(path.join(targetDir, "README.md"), "utf8"); }
  catch { findings.push({ type: "missing-readme", severity: "high", detail: "README.md not found" }); }

  const scriptMap = pkg?.scripts && typeof pkg.scripts === "object" ? pkg.scripts : {};
  const scripts = Object.keys(scriptMap).sort((a, b) => a.localeCompare(b));
  const documented = extractReadmeCommands(readme);
  for (const c of documented) if (!scripts.includes(c))
    findings.push({ type: "documented-script-missing", severity: "high", detail: `README mentions "npm ${c}" but package.json has no "${c}" script` });
  for (const s of scripts) if (!documented.includes(s))
    findings.push({ type: "undocumented-script", severity: "low", detail: `package.json script "${s}" is not mentioned in README` });

  for (const s of scripts) {
    for (const ref of extractScriptFileRefs(scriptMap[s])) {
      const file = await stat(path.join(targetDir, ref)).catch(() => null);
      if (!file?.isFile())
        findings.push({ type: "script-target-missing", severity: "high", detail: `package.json script "${s}" references missing file: ${ref}` });
    }
  }

  for (const link of extractLinks(readme)) {
    if (/^(?:https?|mailto):|^#/.test(link)) continue;
    const clean = link.split("#")[0];
    const target = clean ? await stat(path.join(targetDir, clean)).catch(() => null) : null;
    if (clean && !target)
      findings.push({ type: "broken-link", severity: "medium", detail: `README link target missing: ${link}` });
  }

  const files = await walk(targetDir, targetDir, []);
  let todoCount = 0; const todoFiles = [];
  for (const f of files) {
    try {
      const text = await readFile(path.join(targetDir, f), "utf8");
      const n = (text.match(/\b(TODO|FIXME)\b/g) || []).length;
      if (n) { todoCount += n; todoFiles.push({ file: f, count: n }); }
    } catch { /* unreadable file: skip */ }
  }
  if (todoCount) findings.push({ type: "todo-markers", severity: "low", detail: `${todoCount} TODO/FIXME marker(s) in ${todoFiles.length} file(s)` });

  const depMap = pkg?.dependencies && typeof pkg.dependencies === "object" ? pkg.dependencies : {};
  const dependencies = Object.keys(depMap).sort((a, b) => a.localeCompare(b));
  const sev = { high: 0, medium: 1, low: 2 };
  findings.sort((a, b) => sev[a.severity] - sev[b.severity] || a.detail.localeCompare(b.detail));
  return {
    target: targetDir, inspectedAt: new Date().toISOString(),
    scripts, documentedCommands: documented, dependencies,
    todoCount, todoFiles, filesScanned: files.length, findings,
    summary: {
      high: findings.filter(f => f.severity === "high").length,
      medium: findings.filter(f => f.severity === "medium").length,
      low: findings.filter(f => f.severity === "low").length,
    },
  };
}
