// Deterministic rules engine. Finds explicit facts in the request, flags
// vague words, and never invents anything: every item it returns carries
// an exact quote and span from the text.
import type { Field, Item, ProjectType, VagueTerm } from "./types";
import { contextQuote, isDeferred, isNegated, matchAll, overlaps, uid } from "./text";
import { VAGUE } from "./lexicon";

interface Detector {
  field: Field;
  re: RegExp;
  title: (m: RegExpExecArray) => string;
  reason: string;
  /** Optional filter, e.g. only for some project types. */
  when?: (type: ProjectType) => boolean;
  /** Label to give; defaults to confirmed. */
  label?: "confirmed" | "unclear";
  /** Allow "no X" to become an excluded item. */
  negatable?: boolean;
  /** Return true to ignore a match because the surrounding words show it is not what it looks like. */
  skipIf?: (text: string, start: number, end: number) => boolean;
}

/**
 * Builds a regex alternation at runtime. Do NOT replace these with plain string constants: the production
 * compiler folds constants into the template literals below and corrupts the escapes (\\b becomes a literal
 * backslash), so "5 pages" matched in tests but never in the deployed app. scripts/parity.ts guards this.
 */
const alt = (...parts: string[]) => "(?:" + parts.join("|") + ")";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const clean = (s: string) => s.replace(/\s+/g, " ").trim();

// Money: "₹1.5 lakh", "Rs 25,000", "30k". "lakh" comes before "l" so "1.5 lakh" is never cut short.
const CUR = alt("₹", "\\brs\\.?", "\\binr", "\\$", "\\busd");
const AMT = "\\d[\\d,]*(?:\\.\\d+)?(?:\\s*" + alt("lakhs?", "lacs?", "crores?", "thousand", "k", "l") + "\\b)?";

const MONTH =
  alt("jan(?:uary)?", "feb(?:ruary)?", "mar(?:ch)?", "apr(?:il)?", "may", "june?", "july?", "aug(?:ust)?", "sept?(?:ember)?", "oct(?:ober)?", "nov(?:ember)?", "dec(?:ember)?") + "\\.?";
const MONTH_FULL = alt("january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december");
const NUMWORD = alt("\\d{1,3}", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "fifteen", "twenty");
const COLOUR = alt("red", "blue", "green", "black", "white", "yellow", "orange", "purple", "pink", "gold", "golden", "grey", "gray", "navy", "maroon", "teal", "beige", "brown");

type Skip = (text: string, start: number, end: number) => boolean;
const around = (t: string, a: number, b: number, w = 30) => ({ before: t.slice(Math.max(0, a - w), a).toLowerCase(), after: t.slice(b, b + w).toLowerCase() });
/** "payment terms: 50% advance" is how the freelancer is paid, not a payment feature of the product. */
const skipPaymentTerms: Skip = (t, a, b) => {
  const { before, after } = around(t, a, b);
  return /\b(advance|upfront|milestones?|installments?|terms|balance|deposit|\d+\s*%)\b/.test(before + after) || /^\s*[:=-]/.test(after);
};
/** "Tamil Nadu" is a place, not a request for a Tamil version of the site. */
const skipPlaceName: Skip = (t, _a, b) => /^\s+nadu\b/i.test(t.slice(b, b + 8));

const FEATURES: [RegExp, string, Skip?][] = [
  [/\b(log ?in|sign ?in|sign ?up(?!\s+form)|register(?!\s+(?:for|now|form))|registration(?!\s+form)|user accounts?|authentication|otp login)\b/gi, "User login / accounts"],
  [/\b((?:registration|sign-?up|rsvp|admission|enrol?lment|application) forms?)\b/gi, "Registration / sign-up form"],
  [/\b(online payments?|payment gateway|payments?|razorpay|stripe|paytm|upi|checkout)\b/gi, "Online payments", skipPaymentTerms],
  [/\b(add to cart|shopping cart|cart)\b/gi, "Shopping cart"],
  [/\b(blogs?)\b/gi, "Blog"],
  [/\b(contact form|enquiry form|inquiry form|lead form|feedback form)\b/gi, "Contact / enquiry form"],
  [/\b(online booking|booking|book (?:a |an |their |classes|appointments?|slots?|tables?|sessions?)|appointments?|reservations?|schedule a call|slot booking)\b/gi, "Booking / appointments"],
  [/\b(admin panel|admin dashboard|admin|cms|content management|update (?:the )?(?:content|products|prices) (?:myself|ourselves))\b/gi, "Admin panel / content editing"],
  [/\b(search (?:bar|box|feature|function(?:ality)?|option|filters?)|searchable|(?:to|can|should|able to) search|filters? and search)\b/gi, "Search"],
  [/\b(live chat|chat ?bot|chat (?:widget|support|feature|option|box|system)|in-app chat|chat with (?:the )?(?:customers|users|clients|doctors|sellers|vendors|students|teachers|support|agents))\b/gi, "Chat"],
  [/\b(whatsapp (?:button|chat|integration|link|order(?:ing)?))\b/gi, "WhatsApp button"],
  [/\b(push notifications?|notifications?|email alerts?|sms alerts?|sms)\b/gi, "Notifications"],
  [/\b(multi-?lingual|multi-?language|multiple languages|tamil|hindi|marathi|kannada|telugu|malayalam|bengali)\b/gi, "Language support", skipPlaceName],
  [/\b(photo gallery|image gallery|gallery)\b/gi, "Gallery"],
  [/\b(google maps?|(?:location|store) (?:map|locator)|(?:embed(?:ded)?|show(?:ing)?|add|with|include)\s+(?:a\s+|the\s+|our\s+)?(?:location\s+)?map|map (?:embed|integration))\b/gi, "Map / location"],
  [/\b(reviews?|ratings?|testimonials?)\b/gi, "Reviews / testimonials"],
  [/\b(newsletter|email subscription)\b/gi, "Newsletter"],
  [/\b(google analytics|analytics)\b/gi, "Analytics"],
  [/\b(inventory|stock management)\b/gi, "Inventory"],
  [/\b(order tracking|delivery tracking|track(?:ing)? orders?)\b/gi, "Order tracking"],
  [/\b(invoices?|invoicing|billing)\b/gi, "Invoices / billing"],
  [/\b(video calls?|video calling)\b/gi, "Video calls"],
  [/\b(social media (?:links|integration|icons|feed))\b/gi, "Social media links"],
  [/\b(product (?:listing|catalog|catalogue|pages?)|product listings?)\b/gi, "Product catalogue"],
  [/\b(coupons?|discount codes?|promo codes?)\b/gi, "Coupons / discounts"],
  [/\b(seo)\b/gi, "SEO setup"],
  [/\b(dark mode)\b/gi, "Dark mode"],
  [/\b(file uploads?|upload (?:documents|files|photos))\b/gi, "File uploads"],
];

const DETECTORS: Detector[] = [
  {
    field: "deliverable",
    re: /\b(e-?commerce (?:website|site|store|app)|online (?:store|shop)|landing page|portfolio (?:website|site)|web ?app|website|web ?site|site|mobile app|android app|ios app|app|logo|brand identity|dashboard|portal|chatbot|brochure|flyer|poster|business card|visiting card|explainer video|promo(?:tional)? video|video|reels?|presentation|mockups?|wireframes?|ui design)\b/gi,
    title: (m) => `Deliverable: ${clean(m[1]).toLowerCase()}`,
    reason: "The request names this deliverable.",
    // "Our site search is slow" describes an existing site, it is not a request to build one.
    skipIf: (t, a, b) => {
      if (t.slice(a, b).toLowerCase() !== "site") return false;
      const { before, after } = around(t, a, b, 14);
      return /\b(our|my|your|this|existing|current|old|the)\s+$/.test(before) || /^\s+(search|speed|is|has|was|traffic|visitors|loads?|loading|crash\w*|down|url|link)\b/.test(after);
    },
  },
  {
    field: "pages",
    re: new RegExp(`\\b(${NUMWORD})\\s*-?\\s*(pages?|screens?|sections?)\\b`, "gi"),
    title: (m) => `${cap(m[1].toLowerCase())} ${m[2].toLowerCase()}`,
    reason: "A page or screen count is stated.",
  },
  {
    field: "pages",
    re: /\b(home|about(?: us)?|contact(?: us)?|services|portfolio|gallery|pricing|faq|team|careers|testimonials|products?|menu|shop|checkout|profile|landing)\s+(?:page|screen)s?\b/gi,
    title: (m) => `${cap(clean(m[1]).toLowerCase())} page`,
    reason: "This page is named in the request.",
  },
  ...FEATURES.map(
    ([re, name, skipIf]): Detector => ({
      field: "features",
      re,
      title: () => name,
      reason: "This feature is named in the request.",
      negatable: true,
      skipIf,
    }),
  ),
  {
    field: "deadline",
    re: new RegExp(
      `\\b(?:(?:by|before|on|till|until)\\s+)?(\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}(?:\\s+\\d{4})?|\\b${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?|\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{2,4})\\b`,
      "gi",
    ),
    title: (m) => `Deadline: ${clean(m[0])}`,
    reason: "A specific date is stated.",
  },
  {
    field: "deadline",
    re: new RegExp(`\\b(?:by|before|till|until)\\s+(?:the\\s+)?(?:(?:end|start|beginning|middle) of\\s+|mid[- ]|early\\s+|late\\s+)?(?:the\\s+)?${MONTH_FULL}\\b(?!\\s+\\d)`, "gi"),
    title: (m) => `Deadline: ${clean(m[0])}`,
    reason: "A month is stated.",
  },
  {
    field: "deadline",
    re: /\b(?:by|before|within|in|under|till|until)\s+(?:the\s+)?(?:(?:\d+|one|two|three|four|five|six|seven|eight|ten|a|an)\s+(?:days?|weeks?|months?)|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|next (?:week|month)|this (?:week|month)|(?:the\s+)?end of (?:the |this |next )?(?:week|month)|diwali|pongal|onam|new year|christmas|eid)\b|\b(?:next|this|coming) (?:week|month|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi,
    title: (m) => `Deadline: ${clean(m[0])}`,
    reason: "A time frame is stated.",
  },
  {
    // A range such as "20k-30k" or "₹20,000 to ₹30,000" is ONE budget, not two.
    field: "budget",
    re: new RegExp(`(?:${CUR})?\\s*${AMT}\\s*(?:-|–|—|to)\\s*(?:${CUR})?\\s*${AMT}`, "gi"),
    title: (m) => `Budget: ${clean(m[0]).replace(/^[,.\s]+|[,.\s]+$/g, "")}`,
    reason: "A budget range is stated.",
    skipIf: (t, a, b) => !/\b(?:budget|rs\.?|inr|usd|rupees|lakhs?|lacs?|k|thousand)\b|[₹$]/i.test(t.slice(Math.max(0, a - 20), b + 12)),
  },
  {
    field: "budget",
    re: new RegExp(
      `(?:${CUR})\\s*${AMT}|${AMT}\\s*(?:rupees|rs\\b|inr\\b|usd\\b|dollars)|\\bbudget\\s+(?:is\\s+|of\\s+|around\\s+|approx(?:imately)?\\s+|:\\s*)?(?:${CUR})?\\s*${AMT}|\\b\\d[\\d,]*(?:\\.\\d+)?\\s*(?:k|lakhs?|lacs?)\\b(?!\\s*(?:followers|users|subscribers|views|visitors|downloads|likes|customers|products|items))`,
      "gi",
    ),
    title: (m) => `Budget: ${clean(m[0]).replace(/^budget\s+(?:is\s+|of\s+|around\s+|approx(?:imately)?\s+|:\s*)?/i, "").replace(/[,.\s]+$/, "")}`,
    reason: "An amount is stated.",
  },
  {
    field: "content",
    re: /\b(?:i|we)\s*(?:will|'ll|’ll|shall|can)\s+(?:provide|send|give|share|supply|write|arrange)\b[^.,!?\n]{0,60}/gi,
    title: (m) => `Client will provide: ${clean(m[0].replace(/^\s*(i|we)\s*(will|'ll|’ll|shall|can)\s+\w+\s*/i, "")) || "content"}`,
    reason: "The client says they will supply this.",
  },
  {
    field: "content",
    re: /\b(?:i|we)\s+(?:already\s+)?(?:have|got)\s+(?:the\s+|all\s+(?:the\s+)?|our\s+|my\s+)?(?:content|text|images|photos|pictures|logo|script|footage|clips|videos?|assets|material|product (?:details|photos|images)|copy)\b(?:\s+(?:ready|prepared|written))?/gi,
    title: (m) => `Client already has: ${clean(m[0].replace(/^\s*(i|we)\s+(already\s+)?(have|got)\s+/i, ""))}`,
    reason: "The client says they already have this.",
  },
  {
    field: "content",
    re: /\b(?:content|text|images|photos|pictures|logo|script|clips|footage|assets)(?:\s*(?:,|and|&)\s*\w+)?\s+(?:is|are)\s+(?:already\s+)?ready(?:\s+with\s+(?:us|me))?\b/gi,
    title: (m) => `Client already has: ${clean(m[0].replace(/\s+(?:is|are)\s+.*$/i, ""))}`,
    reason: "The client says this is already prepared.",
  },
  {
    field: "content",
    re: /\b(?:we|i)\b[^.!?\n]{0,40}\band\s+will\s+(?:send|provide|share|give)\b[^.,!?\n]{0,60}/gi,
    title: (m) => `Client will provide: ${clean(m[0].replace(/^.*?\bwill\s+\w+\s*/i, "")) || "content"}`,
    reason: "The client says they will supply this.",
  },
  {
    field: "content",
    re: /\b(?:you|your team)\s+(?:will|should|can|need to|have to|must)\s+(?:write|create|provide|arrange|design|take|shoot|source)\b[^.,!?\n]{0,50}/gi,
    title: (m) => `Builder to provide: ${clean(m[0].replace(/^\s*(you|your team)\s+\w+(\s+to)?\s+/i, ""))}`,
    reason: "The client expects the builder to supply this.",
  },
  {
    field: "content",
    re: /\b(?:content|photos|images|text|details|logo)\s+(?:hum|main|mai|naan|naanga)\s+(?:de denge|dunga|dungi|bhej denge|denge|tharen|tharom|anuppuren)\b/gi,
    title: (m) => `Client will provide: ${clean(m[0].split(/\s+/)[0]).toLowerCase()}`,
    reason: "The client says they will supply this.",
  },
  {
    field: "content",
    re: /\b(?:no content yet|(?:i|we)\s+(?:don['’]?t|do not)\s+have\s+(?:any\s+)?(?:content|text|images|photos|logo))\b/gi,
    title: () => "Client has no content yet",
    reason: "The client has no content yet, so who creates it is still open.",
    label: "unclear",
  },
  {
    field: "hosting",
    re: /\b(?:i|we)\s+(?:already\s+)?(?:have|own|bought|purchased|registered|booked|got)\s+(?:a\s+|the\s+|our\s+|my\s+)?(?:domain|hosting|server)\b[^.!?\n]{0,30}|\b(?:godaddy|hostinger|bluehost|namecheap|aws|vercel|netlify)\b/gi,
    title: (m) => `Domain / hosting: ${clean(m[0])}`,
    reason: "Domain or hosting is mentioned.",
  },
  {
    field: "hosting",
    re: /\b(?:need|want|buy|get)\s+(?:a\s+)?(?:domain|hosting)\b/gi,
    title: () => "Needs domain / hosting arranged",
    reason: "The client says domain or hosting is needed.",
  },
  {
    field: "platform",
    re: /\b(android|ios|iphone|both platforms|cross[- ]platform|wordpress|shopify|wix|react|next\.?js|flutter|php|laravel|django|node(?:\.?js)?|firebase|mongodb|mysql|figma|canva|after effects|premiere pro|responsive)\b/gi,
    title: (m) => `Platform / tech: ${clean(m[1])}`,
    reason: "A platform or technology is named.",
  },
  {
    field: "revisions",
    re: /\b(\d+|one|two|three|four|five|unlimited)\s+(?:rounds?\s+of\s+)?(?:revisions?|changes|iterations|corrections)\b/gi,
    title: (m) => `Revisions: ${clean(m[0])}`,
    reason: "A number of revision rounds is stated.",
  },
  {
    field: "done",
    re: /\b(go(?:es)? live|deploy(?:ed)? (?:on|to) \w+|hand ?over|source code|sign[- ]off|publish(?:ed)? (?:it )?on (?:the )?(?:play ?store|app ?store))\b/gi,
    title: (m) => `Done when: ${clean(m[1]).toLowerCase()}`,
    reason: "The request says what finishing looks like.",
  },
  {
    field: "length",
    re: /\b(\d+(?:\.\d+)?)\s*-?\s*(seconds?|secs?|minutes?|mins?)\b/gi,
    title: (m) => `Length: ${clean(m[0])}`,
    reason: "A length is stated.",
    when: (t) => t === "video",
  },
  {
    field: "formats",
    re: /\b(png|jpe?g|svg|pdf|ai file|eps|mp4|mov|4k|1080p|vertical|9:16|16:9|square)\b/gi,
    title: (m) => `Format: ${clean(m[1])}`,
    reason: "A file format is stated.",
  },
  {
    field: "design",
    re: new RegExp(`\\b${COLOUR}(?:\\s*(?:and|&|,)\\s*${COLOUR})*\\s+(?:colou?rs?|theme|palette)\\b|\\bcolou?rs?\\s+(?:are\\s+)?${COLOUR}(?:\\s*(?:and|&|,)\\s*${COLOUR})*|\\b(?:colou?rs?|theme)\\s*(?:should be|:|of|in)\\s*(?:our\\s+)?(?:brand\\s+)?${COLOUR}(?:\\s*(?:and|&|,)\\s*${COLOUR})*`, "gi"),
    title: (m) => `Colours: ${clean(m[0]).replace(/^(?:colou?rs?|theme)\s*(?:should be|:|of|in)?\s*(?:our\s+)?(?:brand\s+)?/i, "")}`,
    reason: "Colours are stated.",
  },
  {
    field: "design",
    re: /\b(?:similar to|inspired by|something like|looks? like|reference(?: site)?:?)\s+([A-Z][\w.-]+|[a-z0-9-]+\.(?:com|in|io|co|org|net))/g,
    title: (m) => `Style reference: ${m[1]}`,
    reason: "A reference site or brand is named.",
  },
];

/** Run every detector over the text. */
export function runRules(text: string, type: ProjectType): Item[] {
  const items: Item[] = [];
  for (const d of DETECTORS) {
    if (d.when && !d.when(type)) continue;
    for (const { m, span } of matchAll(text, new RegExp(d.re.source, d.re.flags))) {
      if (d.skipIf?.(text, span[0], span[1])) continue;
      const negated = d.negatable && isNegated(text, span[0]);
      const later = d.negatable && !negated && isDeferred(text, span[1]);
      const quote: string = negated
        ? contextQuote(text, Math.max(0, text.lastIndexOf(" ", Math.max(0, span[0] - 12))), span[1], 10).quote
        : d.field === "content" || d.field === "hosting"
          ? text.slice(span[0], span[1]).trim()
          : contextQuote(text, span[0], span[1], 24).quote;
      // "maybe by end of next month" is a wish, not a deadline
      const hedged = d.field === "deadline" && !d.label && /\b(maybe|probably|perhaps|hopefully|ideally|if possible|try to|roughly)\s*$/i.test(text.slice(Math.max(0, span[0] - 24), span[0]));
      const title = negated ? `Not wanted: ${d.title(m).toLowerCase()}` : later ? `Later phase: ${d.title(m).toLowerCase()}` : d.title(m);
      items.push({
        id: uid("r"),
        field: d.field,
        title,
        label: hedged ? "unclear" : (d.label ?? "confirmed"),
        quote,
        // highlight the key phrase itself; the quote gives the context
        span: negated ? [Math.max(0, text.lastIndexOf(" ", Math.max(0, span[0] - 2)) + 1), span[1]] : span,
        spanIn: "request",
        source: "rules",
        reason: negated ? "The request says this is not needed." : later ? "The client says this can come later." : hedged ? "The client sounds unsure (“maybe”, “hopefully”), so this is not a fixed date." : d.reason,
        verified: true,
        excluded: negated || later || undefined,
      });
    }
  }
  return dedupe([...items, ...capabilityItems(text, items)]);
}

const ACTORS = "(?:users|customers|students|clients|visitors|members|patients|people|parents|guests|staff|teachers)";
const CAPABILITY = new RegExp(
  `\\b(?:${ACTORS}\\s+(?:should be able to|must be able to|will be able to|need to be able to|can)|(?:let|allow|enable)\\s+(?:the\\s+|our\\s+|my\\s+)?${ACTORS}(?:\\s+to)?)\\s+([^.,;!?\\n]{3,60})`,
  "gi",
);
/** "Users should be able to log workouts": the client's own words become a feature, only if no named feature already covers them. */
function capabilityItems(text: string, existing: Item[]): Item[] {
  const out: Item[] = [];
  for (const { m, span } of matchAll(text, CAPABILITY)) {
    if (existing.some((i) => i.field === "features" && i.span && overlaps(i.span, span))) continue;
    if (isNegated(text, span[0])) continue;
    const what = clean(m[1]).replace(/\s+(?:and|or)$/i, "");
    out.push({
      id: uid("r"),
      field: "features",
      title: `Users can: ${what}`,
      label: "confirmed",
      quote: clean(m[0]),
      span,
      spanIn: "request",
      source: "rules",
      reason: "The client describes what users should be able to do.",
      verified: true,
    });
  }
  return out;
}

/** Remove duplicates: same title, or the same field at overlapping places (keep the longer quote). */
export function dedupe(items: Item[]): Item[] {
  const out: Item[] = [];
  for (const it of items) {
    const dupe = out.findIndex(
      (o) =>
        o.field === it.field &&
        (o.title.toLowerCase() === it.title.toLowerCase() ||
          (o.span && it.span && o.spanIn === it.spanIn && overlaps(o.span, it.span) && (o.source === it.source))),
    );
    if (dupe < 0) {
      out.push(it);
      continue;
    }
    const o = out[dupe];
    // keep the more specific one (longer title), merge sources
    if (it.title.length > o.title.length && it.field !== "deliverable") out[dupe] = { ...it, source: mergeSource(o.source, it.source) };
    else if (it.field === "deliverable" && it.title.length > o.title.length) out[dupe] = { ...it, source: mergeSource(o.source, it.source) };
    else out[dupe] = { ...o, source: mergeSource(o.source, it.source) };
  }
  return out;
}

function mergeSource(a: Item["source"], b: Item["source"]): Item["source"] {
  if (a === b) return a;
  if ((a === "ai" && b === "rules") || (a === "rules" && b === "ai") || a === "ai+rules" || b === "ai+rules") return "ai+rules";
  return a;
}

/** Find vague words. */
export function findVague(text: string): VagueTerm[] {
  const out: VagueTerm[] = [];
  for (const v of VAGUE) {
    for (const { m, span } of matchAll(text, new RegExp(v.pattern.source, v.pattern.flags))) {
      if (out.some((o) => overlaps(o.span, span))) continue;
      out.push({ id: uid("v"), term: m[0], span, field: v.field, why: v.why });
    }
  }
  return out.sort((a, b) => a.span[0] - b.span[0]);
}

export function vagueEntryFor(term: string) {
  return VAGUE.find((v) => new RegExp(`^(?:${v.pattern.source})$`, "i").test(term));
}
