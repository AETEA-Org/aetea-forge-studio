/**
 * Recharge prices and words for the public pages (AETEA-AI#174).
 *
 * The public pages are rendered at build time, before any server can be asked,
 * so the terms are repeated here. `AETEA-AI/app/billing/recharge_pricing.py` is
 * the authority: it decides what is charged and granted, and inside the app
 * every figure comes from it. In the browser the pricing page also replaces
 * these with the server's answer.
 */
import type { RechargeTier } from "@/services/recharges";
import type { PricingFaqItem } from "./pricingData";

/** Set when the recharge prices are the ones on sale. Must match the backend's AETEA_PAYG_ENABLED. */
export const PAYG_BUILD = import.meta.env.VITE_PAYG_ENABLED === "true";

export interface RechargeTerms {
  presets: number[];
  tiers: RechargeTier[];
  auto_reload_bonus_pct: number;
  validity_hours: number;
}

export const RECHARGE_TERMS: RechargeTerms = {
  presets: [2500, 5000, 10000, 20000, 50000],
  tiers: [
    { from_cents: 2500, bonus_pct: 20 },
    { from_cents: 5000, bonus_pct: 25 },
    { from_cents: 10000, bonus_pct: 30 },
    { from_cents: 20000, bonus_pct: 35 },
    { from_cents: 50000, bonus_pct: 40 },
  ],
  auto_reload_bonus_pct: 10,
  validity_hours: 720,
};

export function dollars(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: cents % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function tierFor(terms: RechargeTerms, cents: number): RechargeTier {
  return [...terms.tiers].reverse().find((tier) => cents >= tier.from_cents) ?? terms.tiers[0];
}

/** An illustration for the public page. A purchase is always priced by the server. */
export function creditsForRecharge(terms: RechargeTerms, cents: number, auto = false): number {
  const pct = tierFor(terms, cents).bonus_pct + (auto ? terms.auto_reload_bonus_pct : 0);
  return cents + Math.floor((cents * pct) / 100);
}

/** "$25 to $49.99", and "$500 and above" for the last. */
export function tierLabel(terms: RechargeTerms, index: number): string {
  const next = terms.tiers[index + 1];
  const from = dollars(terms.tiers[index].from_cents);
  return next ? `${from} to ${dollars(next.from_cents - 1)}` : `${from} and above`;
}

export const RECHARGE_VARIANTS_NOTE =
  "Every recharge opens all of AETEA, including Campaign and AETEA Max, whatever the amount. Explore ideas and briefs; work through research, strategy, and copy; develop campaign foundations and deliverables; and generate images and videos.";

export const RECHARGE_RULES: string[] = [
  "$1 buys 100 credits. Bonus credits are added on top, and the bonus depends on the size of that one recharge, before tax.",
  "Credits last 30 days from the moment of payment, bonus credits included. Unused credits then expire and do not roll over.",
  "AETEA always uses the credits that expire soonest first.",
  "Auto-reload is optional. It charges your saved card when usage takes you below the level you chose, up to your monthly limit. You can turn it off at any time.",
  "Credits measure work performed. They are not cash or transferable value.",
];

export const RECHARGE_FAQS: PricingFaqItem[] = [
  {
    question: "What is an AETEA credit?",
    answer:
      "A credit is AETEA's unit for measuring chargeable work. $1 buys 100 credits, and every recharge adds bonus credits on top. Credits are non-transferable and have no cash value.",
  },
  {
    question: "What uses credits?",
    answer:
      "The work AETEA does for you: answering, researching, writing, building a campaign, and generating images and video. Opening, saving, reviewing, and organizing your work does not.",
  },
  {
    question: "How is the bonus worked out?",
    answer:
      "It depends on how much you add in one go, before tax. $50 earns 25%, so it becomes 6,250 credits. $100 earns 30%, so it becomes 13,000. Separate recharges are not added together.",
  },
  {
    question: "How long do credits last?",
    answer:
      "30 days from payment, for bought and bonus credits alike. Each recharge keeps its own date, and AETEA uses the credits expiring soonest first.",
  },
  {
    question: "What is auto-reload?",
    answer:
      "An option to recharge the same amount automatically when you run low, for an extra 10% in bonus credits. You choose the amount, the level that triggers it, and the most it can charge in a month before tax.",
  },
  {
    question: "Can I turn auto-reload off?",
    answer:
      "Yes, at any time, in Settings under Billing. A payment already on its way can still complete, and you receive its credits.",
  },
  {
    question: "How can I track what I spend?",
    answer:
      "AETEA shows credit consumption while your work is being generated. Your balance, expiry dates, receipts, and usage stay visible in your account.",
  },
  {
    question: "What happens if I run out mid-way?",
    answer:
      "AETEA stops and saves the work generated up to that point. Add credits and continue from there. Your projects stay in your account, with or without credits.",
  },
  {
    question: "Can I make a video longer than 15 seconds?",
    answer:
      "Yes. AETEA can combine shorter generated clips into a finished video of up to 60 seconds, charged for the total generated seconds.",
  },
  {
    question: "Are all prices in US dollars?",
    answer:
      "Yes. Applicable sales taxes are shown at checkout based on your location, before you pay. Your card may also apply currency-conversion charges.",
  },
];
