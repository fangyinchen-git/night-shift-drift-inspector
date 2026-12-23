export function templateReport(inspection, round) {
  const top = inspection.findings.slice(0, 3);
  const lines = [
    `# Morning report — round ${round}`,
    "",
    `Inspected \`${inspection.target}\` at ${inspection.inspectedAt}.`,
    `Files scanned: ${inspection.filesScanned}. Scripts: ${inspection.scripts.join(", ") || "(none)"}.`,
    `Findings: ${inspection.summary.high} high, ${inspection.summary.medium} medium, ${inspection.summary.low} low.`,
    "", "## Fix first",
  ];
  if (!top.length) lines.push("- Nothing. README and scripts agree.");
  for (const f of top) lines.push(`- [${f.severity}] ${f.detail}`);
  lines.push("", "## All findings");
  for (const f of inspection.findings) lines.push(`- [${f.severity}] (${f.type}) ${f.detail}`);
  if (!inspection.findings.length) lines.push("- None.");
  lines.push("", "_Reviewer mode: deterministic template (model fallback)._");
  return lines.join("\n") + "\n";
}

export async function reviewWithOllama(inspection, round, { host = "http://127.0.0.1:11434", model = "qwen2.5:1.5b", timeoutMs = 60000 } = {}) {
  const prompt = `You are the Reviewer agent on a night shift. Given this JSON inspection, write a short morning report in Markdown naming the 3 most important fixes first.\n${JSON.stringify(inspection)}`;
  const res = await fetch(`${host}/api/generate`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ model, prompt, stream: false }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`ollama HTTP ${res.status}`);
  const data = await res.json();
  if (typeof data?.response !== "string" || !data.response.trim()) throw new Error("ollama empty response");
  return `# Morning report — round ${round}\n\n${data.response.trim()}\n\n_Reviewer mode: Ollama ${model}._\n`;
}

export async function review(inspection, round) {
  if (process.env.REVIEWER_OLLAMA === "1") {
    try { return await reviewWithOllama(inspection, round); }
    catch { /* fall through to template: the night shift must not die with the model */ }
  }
  return templateReport(inspection, round);
}
