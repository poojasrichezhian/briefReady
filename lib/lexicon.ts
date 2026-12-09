// Vague words and phrases. Each entry says which brief field it leaves
// open, why it is a problem, and the question it turns into.
import type { Field, QuestionText } from "./types";

export interface VagueEntry {
  pattern: RegExp; // must use the g and i flags
  field: Field;
  why: string;
  question: QuestionText;
}

const STYLE_Q: QuestionText = {
  formal: "Could you share two or three websites or designs you like, and what you like about each?",
  friendly: "Can you send 2–3 sites or designs you like, and what you like about them?",
};

export const VAGUE: VagueEntry[] = [
  {
    pattern: /\b(modern|sleek|clean|attractive|beautiful|stylish|eye[- ]catching|good[- ]looking|fancy|trendy|classy|premium|professional[- ]looking|nice[- ]looking|cool|aesthetic|elegant|catchy|creative|unique|professional (?:manner|way|look|design|feel|finish|touch)|energetic|lively|vibrant|playful)\b/gi,
    field: "design",
    why: "Style words mean different things to different people.",
    question: STYLE_Q,
  },
  {
    pattern: /\b(simple|basic|minimal|straightforward)\b/gi,
    field: "features",
    why: "“Simple” doesn’t say how many pages or which features are included.",
    question: {
      formal: "What exactly should the simple version include: which pages and which features?",
      friendly: "When you say simple, which pages and features do you need?",
    },
  },
  {
    pattern: /\b(asap|a\.s\.a\.p|as soon as possible|at the earliest|as early as possible|(?:quick|fast) (?:turnaround|delivery)|quickly|urgent(?:ly)?|soon|immediately|right away|in no time|at the earliest|jaldi(?: se)?|turant|seekiram|seekkiram|vegama)\b/gi,
    field: "deadline",
    why: "No real date: “quickly” to one person is next week, to another it’s next month.",
    question: {
      formal: "What exact date do you need this to be live by, and is that date fixed?",
      friendly: "What date do you need it live by? Is that date fixed?",
    },
  },
  {
    pattern: /\b(user[- ]friendly|easy to use|intuitive|seamless|smooth|hassle[- ]free)\b/gi,
    field: "done",
    why: "Can’t be checked as written, so nobody can agree when it’s done.",
    question: {
      formal: "Who are the main users, and what is the one task they must be able to complete easily?",
      friendly: "Who will use it, and what’s the main thing they need to do easily?",
    },
  },
  {
    pattern: /\b(cheap|affordable|low[- ]budget|small budget|budget[- ]friendly|low[- ]cost|low price|budget kam(?: hai)?|kam budget|budget (?:is )?flexible|flexible budget|reasonable (?:price|cost|rate)|not too expensive|tight budget|budget is (?:tight|low|limited|small))\b/gi,
    field: "budget",
    why: "Says the budget matters but not what it is.",
    question: {
      formal: "What budget range have you set aside for this project?",
      friendly: "What budget range do you have in mind?",
    },
  },
  {
    pattern: /\b(some|a few|few|several|many|multiple|lots of|a lot of|various)\s+(pages?|screens?|features?|sections?|products?|functions?)\b/gi,
    field: "pages",
    why: "A count without a number.",
    question: {
      formal: "Could you list the pages or sections you need?",
      friendly: "Can you list the pages or sections you need?",
    },
  },
  {
    pattern: /\b(etc\.?|and so on|and more|and stuff|everything|all (?:the )?(?:basic |usual |necessary )?features|whatever is needed|like amazon|like flipkart|like swiggy|like zomato|like uber)\b/gi,
    field: "features",
    why: "Leaves the feature list open-ended, so scope can keep growing.",
    question: {
      formal: "Could you list every feature you need for the first version, so we can agree on a fixed scope?",
      friendly: "Can you list all the features you need in the first version?",
    },
  },
  {
    pattern: /\b(high[- ]quality|world[- ]class|top[- ]notch|perfect|good quality|properly)\b/gi,
    field: "done",
    why: "A quality word with no way to check it.",
    question: {
      formal: "How will you decide the project is finished? What must be working for you to sign it off?",
      friendly: "How will you know it’s done? What has to work before you sign off?",
    },
  },
  {
    pattern: /\b(fast|speedy)\b/gi,
    field: "done",
    why: "“Fast” could mean delivery speed or page speed.",
    question: {
      formal: "When you say fast, do you mean the delivery date or how quickly the pages load?",
      friendly: "Does “fast” mean finish it soon, or pages that load quickly?",
    },
  },
  {
    pattern: /\b(seo[- ]friendly|good seo|rank on google|responsive design|mobile[- ]friendly)\b/gi,
    field: "done",
    why: "A common wish that needs a measurable target.",
    question: {
      formal: "Which devices and screen sizes must it be tested on, and are there specific search terms you want to rank for?",
      friendly: "Which phones/screens should we test on, and any keywords you want to rank for?",
    },
  },
];

/** Default questions for each field when it is missing entirely. */
export const MISSING_QUESTIONS: Record<string, QuestionText> = {
  deliverable: {
    formal: "What exactly should we deliver: a website, an app, designs, or something else?",
    friendly: "What exactly do you need us to make?",
  },
  pages: {
    formal: "Which pages or screens do you need? A simple list is enough.",
    friendly: "Which pages or screens do you need? A quick list is fine.",
  },
  features: {
    formal: "What should users be able to do, for example contact forms, login, payments or bookings?",
    friendly: "What should people be able to do on it: forms, login, payments, bookings?",
  },
  content: {
    formal: "Who will provide the text, images and logo, and when will they be ready?",
    friendly: "Who’s giving us the text, photos and logo, and when?",
  },
  design: STYLE_Q,
  deadline: {
    formal: "What is the target launch date, and is it fixed?",
    friendly: "When do you need it live? Is that date fixed?",
  },
  budget: {
    formal: "What budget range have you planned for this project?",
    friendly: "What budget range are you thinking of?",
  },
  platform: {
    formal: "Which platforms must it support: Android, iOS, web, or all of them?",
    friendly: "Android, iOS, web, or all of them?",
  },
  hosting: {
    formal: "Do you already have a domain name and hosting, or should we arrange them?",
    friendly: "Do you have a domain and hosting already, or should we set it up?",
  },
  revisions: {
    formal: "How many rounds of revisions would you like included?",
    friendly: "How many rounds of changes do you want included?",
  },
  done: {
    formal: "How will you decide the project is finished? What must be working for you to sign it off?",
    friendly: "How will you know it’s done? What has to work before you sign off?",
  },
  length: {
    formal: "How long should the final video be?",
    friendly: "How long should the video be?",
  },
  formats: {
    formal: "Which file formats and sizes do you need delivered?",
    friendly: "Which file formats and sizes do you need?",
  },
};
