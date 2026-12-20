import { PAYG_BUILD } from "@/components/landing/pricing/rechargeTerms";

export const ADVISORY_BOOKING_URL =
  "https://calendar.google.com/calendar/appointments/schedules/AcZssZ2hd5VaNvEad7HJZSJN2NU-RH4kCxUuDRJZ1YrrmdBD5kRsFf7Mpdqrh850o7RU3lsGt4C2Nqk6";

export const ADVISORY_LINKS = {
  ashLinkedIn: "https://www.linkedin.com/in/syedaayesha/",
  ashPortfolio: "https://syedaayeshaikram.myportfolio.com",
  talLinkedIn: "https://www.linkedin.com/in/talhabinhisaam/",
} as const;

export const ADVISORY_HERO = {
  title: "The 80 Ones Advisory",
  wisdomTagline: "Wisdom at play",
  tagline: "For consequential uncertainty",
  subscriptionNote: PAYG_BUILD
    ? "AETEA is intelligence at work, paid for as you use it."
    : "AETEA is intelligence at work, available by subscription.",
  distinction:
    "The 80 Ones Advisory is distinct: a direct engagement with Ash Tal, founders of AETEA, for decision-makers facing choices when the underlying issue, viable path, or consequences are not yet understood.",
  uncertainty: [
    "Consequential uncertainty rarely arrives neatly labelled. It may appear as an intention without form, an unclear offer or position, an unresolved launch or market move, a decision with public consequences, or a team caught between strategy and execution.",
    "It may sit in the business, product, audience, purpose, brand, creative, execution, or organizational behaviour. It may also concern the shaping of ideas, public policy, institutional direction, resource allocation, security, public safety, or public trust. Often, it crosses several at once.",
  ],
  closing:
    "The Advisory begins by examining the whole and locating where judgment is required.",
} as const;

export const ADVISORY_PHILOSOPHY = {
  eyebrow: "Our philosophy",
  title: "Wisdom at play, intelligence at work",
  paragraphs: [
    "Wisdom at play reveals possibilities in a world still unfolding. It holds thoughts beside their opposites, questions what seems settled, remains open to what was not anticipated, and allows the unforeseen to enter.",
    "Intelligence at work gives form to what can be. It connects what is sensed and known, reasons through it, shapes, tests, refines, adapts, and allows consequences to follow.",
    "The movement continues, with each consequence of intelligence at work becoming another possibility for wisdom at play. Neither half is complete alone.",
    "Understanding this movement, the Advisory seeks to improve the quality of your decisions, making desirable outcomes more probable and probable outcomes more desirable.",
  ],
} as const;

export const ADVISORY_CLARIFIES = {
  title: "What Advisory clarifies",
  lead:
    "Clients know their situation from within. Advisory brings the vantage point from which the situation can be seen differently. It provides direction and clarity around:",
  items: [
    "the real problem;",
    "what requires action and what does not;",
    "what must be made, changed, or stopped;",
    "the path worth taking;",
    "who is fit to carry it; and",
    "how to protect the decision.",
  ],
} as const;

export const ADVISORY_HOW_WE_WORK = {
  title: "How Ash Tal work",
  intro: [
    "Ash Tal are engaged for their attention, taste, judgment, diagnosis, direction, perspective, and lived experience.",
    "They ask, listen, challenge, and dissect layers. They separate urgency from importance, facts from opinion, activity from progress, and what must be done from what merely wants to justify its existence.",
  ],
  quote: [
    "We do nothing for you except enable you to do right by yourself. We do not staff teams, manage your employees, or serve as a route into employment.",
    "The only thing you pay us for is our calories, time, and mind to see what you miss. If you are looking for a compass to navigate the uncharted, find us.",
  ],
} as const;

export const ADVISORY_AUDIENCE = {
  title: "Who Advisory is and isn’t for",
  primary: "The Advisory is for decision-makers.",
  alsoRelevant: [
    "Most often, they are founders of startups or scaleups. They may also be CEOs, senior executives, CMOs, brand heads, or others with comparable responsibility in agencies, purpose-led organizations, or other institutions, including those working in sustainability, circularity, or impact.",
    "Beyond business, the Advisory is for leaders in philanthropy and public policy, members of the intelligentsia, and decision-makers across government, public service, and national security.",
  ],
  posture:
    "Relevance depends less on title or organization than posture: the ability to tolerate truth without becoming defensive, practise self-diagnosis, value candid judgment over performative agreement, and act on what becomes clear.",
} as const;

export const ADVISORY_BOUNDARIES = {
  title: "What Advisory is and isn’t",
  not:
    "The Advisory is not free strategy, speculative creative, packaged answers, labour by volume, staffing, or execution as the core offer.",
  credentials:
    "Ash Tal do not audition or prove worth through unpaid work. Credentials establish fit.",
  subscription: PAYG_BUILD
    ? "The Advisory remains distinct from AETEA and its credits; neither requires the other."
    : "The Advisory remains distinct from the AETEA subscription; neither requires the other.",
  followThrough:
    "What follows may be carried by the client, their own teams, AETEA, or others suited to the work. Human judgment determines the way forward.",
} as const;

export const ADVISORY_BOOK_CTA = {
  label: "Book time with Ash Tal",
} as const;

export const ADVISORY_ABOUT = {
  eyebrow: "About us",
  jointTitle: "Ash Tal",
  jointLead: "Founders of AETEA and architects of The 80 Ones.",
  jointBody:
    "Ash’s experience is centred in creative; Tal’s in strategy. These distinct foundations inform one combined judgment. The Advisory is one.",
  ash: {
    name: "Ash",
    bio: [
      "Ash is an executive creative director with more than 20 years of experience across North America, the Middle East, North Africa, and Asia-Pacific.",
      "Her work spans creative direction, art direction, design systems, integrated campaigns, digital and content ecosystems, film, video, and creative operations. She has led multidisciplinary teams of more than 35 people and guided ideas from strategic intent into market-facing expression.",
    ],
  },
  tal: {
    name: "Tal",
    bio: [
      "Tal is a C-suite strategist with more than 20 years of experience across business, brand, product, marketing, and communications.",
      "His work spans enterprise and go-to-market strategy, commercial growth, brand architecture, marketing effectiveness, corporate communications, and distributed operations. He has led businesses and teams, translating founder and board priorities into product, market, and organizational action.",
    ],
  },
  closing: [
    "Beyond their executive careers, Ash Tal have independently studied comparative religion, civilizational history, and psychology to investigate how indoctrination and social pressure shape human thought and behaviour. They combine this inquiry with cultural insights, threat assessment, preventive intelligence, political and economic analysis, and strategic foresight. Their counsel to decision-makers guides pre-emptive decisions concerning security, social conflict, civic integration, lawmaking, and public policy.",
    "Together, they connect what is intended with what must be understood, decided, made, and carried into the world.",
  ],
} as const;
