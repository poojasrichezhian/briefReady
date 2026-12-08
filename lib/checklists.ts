// Project types, how to detect them, and the decisions each type needs.
import type { Field, ProjectType } from "./types";

export const FIELD_LABELS: Record<Field, string> = {
  deliverable: "Deliverables",
  pages: "Pages / screens",
  features: "Features",
  content: "Content and assets",
  design: "Look and feel",
  deadline: "Deadline",
  budget: "Budget",
  platform: "Platforms and technology",
  hosting: "Domain and hosting",
  revisions: "Revisions",
  done: "Definition of done",
  length: "Length / duration",
  formats: "File formats",
};

/** Order the brief shows fields in. */
export const FIELD_ORDER: Field[] = [
  "deliverable",
  "pages",
  "features",
  "content",
  "design",
  "platform",
  "length",
  "formats",
  "deadline",
  "budget",
  "hosting",
  "revisions",
  "done",
];

export const REQUIRED: Record<ProjectType, Field[]> = {
  website: ["deliverable", "pages", "features", "content", "design", "deadline", "budget", "hosting", "revisions", "done"],
  ecommerce: ["deliverable", "pages", "features", "content", "design", "deadline", "budget", "hosting", "platform", "done"],
  "mobile app": ["deliverable", "platform", "pages", "features", "content", "design", "deadline", "budget", "done"],
  "logo / branding": ["deliverable", "design", "formats", "deadline", "budget", "revisions", "done"],
  video: ["deliverable", "length", "content", "design", "formats", "deadline", "budget", "revisions"],
  general: ["deliverable", "features", "content", "deadline", "budget", "done"],
};

/** Fields whose absence blocks a quote or a start date. */
export const BLOCKING: Field[] = ["deliverable", "pages", "features", "deadline", "budget", "length"];
export const IMPORTANT: Field[] = ["content", "design", "platform", "hosting", "done", "formats"];

const TYPE_PATTERNS: [ProjectType, RegExp][] = [
  ["ecommerce", /\b(e-?commerce|online (store|shop)|shopping (site|website)|sell (my |our )?products online|shopify|woocommerce|cart)\b/i],
  ["mobile app", /\b(mobile app|android app|ios app|iphone app|play ?store|app ?store|flutter|react native|\bapp\b)/i],
  ["website", /\b(website|web ?site|web ?page|landing page|portfolio site|web app|webapp|site)\b/i],
  ["logo / branding", /\b(logo|branding|brand identity|visiting card|business card|letterhead)\b/i],
  ["video", /\b(video|reel|reels|youtube|animation|explainer|edit(ing)? (my|our|a) (video|footage))\b/i],
];

export function detectProjectType(text: string): ProjectType {
  // A website mention wins over "app" when both appear without "mobile".
  const hits = TYPE_PATTERNS.filter(([, re]) => re.test(text)).map(([t]) => t);
  if (hits.includes("ecommerce")) return "ecommerce";
  if (hits.includes("mobile app") && hits.includes("website") && !/\b(mobile app|android|ios|play ?store|app ?store)\b/i.test(text))
    return "website";
  return hits[0] ?? "general";
}
