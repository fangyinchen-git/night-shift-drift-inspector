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
    else if ([".md", ".mjs", ".json", ".js", ".ts", ".txt"].some(ext => e.name.endsWith(ext))) out.push(path.relative(base, full));
  }
  return out;
}

export function extractReadmeCommands(readme) {
  const cmds = new Set();
  const words = String(readme).split(/[^A-Za-z0-9:_-]+/).filter(Boolean);
  for (let i = 0; i < words.length; i += 1) {
    if (words[i] !== "npm" || i + 1 >= words.length) continue;
    const next = words[i + 1];
    if (next === "run" && i + 2 < words.length) cmds.add(words[i + 2]);
    else if (!["install", "ci", "init", "exec", "run"].includes(next)) cmds.add(next);
  }
  return [...cmds].sort((a, b) => a.localeCompare(b));
}

export function extractLinks(readme) {
  const links = [];
  const text = String(readme);
  let index = 0;
  while (index < text.length) {
    const open = text.indexOf("](", index);
    if (open < 0) break;
    const close = text.indexOf(")", open + 2);
    if (close < 0) break;
    const link = text.slice(open + 2, close).trim().split(/\s+/)[0];
    if (link) links.push(link);
    index = close + 1;
  }
  return links;
}

export function extractScriptFileRefs(scriptCommand) {
  if (typeof scriptCommand !== "string") return [];
  const refs = new Set();
  const extensions = [".jsx", ".tsx", ".mjs", ".cjs", ".mts", ".cts", ".js", ".ts", ".bash", ".sh", ".py"];
  for (const rawToken of scriptCommand.split(/[\s;&|<>]+/).filter(Boolean)) {
    const ref = rawToken.replace(/^['"]+|['"]+$/g, "");
    if (!ref || ref.startsWith("-") || ref.startsWith("/")) continue;
    if ([":", "=", "*", "$", "?", "{", "}", "[", "]"].some(ch => ref.includes(ch))) continue;
    if (ref.split("/").includes("node_modules")) continue;
    if (path.normalize(ref).startsWith(`..${path.sep}`)) continue;
    if (extensions.some(ext => ref.toLowerCase().endsWith(ext))) refs.add(ref);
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
    if (link.startsWith("http:") || link.startsWith("https:") || link.startsWith("mailto:") || link.startsWith("#")) continue;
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
