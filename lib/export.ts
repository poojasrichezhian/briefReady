// Turning the brief and questions into text people can paste.
import type { Analysis, BriefField, Question } from "./types";

export type Tone = "formal" | "friendly";

export function briefToMarkdown(a: Analysis, brief: BriefField[], title = "Project brief"): string {
  const lines = [`# ${title}`, "", `Project type: ${a.projectType}  `, `Version: v${a.version}  `, `Clarity score: ${a.score.total}/100`, ""];
  for (const b of brief) {
    lines.push(`**${b.label}:** ${b.value.trim() ? b.value.trim() : "_To be confirmed_"}${b.edited ? " _(edited)_" : ""}`);
  }
  const checklist = brief.filter((b) => b.value.trim());
  if (checklist.length) {
    lines.push("", "## Deliverables checklist", "");
    for (const b of checklist) lines.push(`- [ ] ${b.label}: ${b.value.trim()}`);
  }
  const open = brief.filter((b) => !b.value.trim());
  if (open.length) {
    lines.push("", "## Still to be confirmed", "");
    for (const b of open) lines.push(`- ${b.label}`);
  }
  lines.push("", "_Made with BriefReady. Only details the client actually stated are filled in._");
  return lines.join("\n");
}

export function questionsText(qs: Question[], tone: Tone, style: "email" | "whatsapp", name = ""): string {
  const list = qs.map((q, i) => `${i + 1}. ${q.text[tone]}`).join(style === "email" ? "\n\n" : "\n");
  if (style === "whatsapp") {
    const hi = tone === "formal" ? `Hello${name ? " " + name : ""}, thank you for the details.` : `Hi${name ? " " + name : ""}! Thanks for sending this.`;
    const ask = tone === "formal" ? "Before we start, could you help with a few questions?" : "Quick questions before we start:";
    return `${hi} ${ask}\n\n${list}\n\n${tone === "formal" ? "Thank you!" : "Thanks! 🙂"}`;
  }
  const hi = tone === "formal" ? `Dear ${name || "[Client name]"},` : `Hi ${name || "[Client name]"},`;
  const intro =
    tone === "formal"
      ? "Thank you for sharing your project. To give you an accurate quote and timeline, could you please answer the following questions?"
      : "Thanks for sending over the project details! A few quick questions so we can give you an accurate quote and timeline:";
  const end = tone === "formal" ? "Kind regards,\n[Your name]" : "Thanks,\n[Your name]";
  return `Subject: A few questions about your project\n\n${hi}\n\n${intro}\n\n${list}\n\n${end}`;
}
