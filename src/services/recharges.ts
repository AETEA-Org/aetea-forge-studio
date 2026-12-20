/**
 * Pay-as-you-use credits: prices, recharges, the wallet and auto-reload.
 *
 * Every figure comes from the backend, including the ones shown while someone
 * is still choosing an amount. Nothing here works out a bonus: a total we
 * calculated ourselves could differ from the one the customer is given.
 */
import { API_BASE_URL } from "@/services/config";
import { backendHeaders } from "@/services/authHeaders";
import { detailToMessage } from "./errorDetail";

export interface RechargeTier {
  from_cents: number;
  bonus_pct: number;
}

export interface RechargePricing {
  /** Whether recharges are what is on sale. False means the older plans are. */
  enabled: boolean;
  version: string;
  currency: string;
  min_cents: number;
  max_cents: number;
  presets: number[];
  tiers: RechargeTier[];
  auto_reload_bonus_pct: number;
  validity_hours: number;
}

export interface AutoReloadChoice {
  trigger_credits: number;
  monthly_cap_cents: number;
}

export interface RechargeQuote {
  quote_id: string;
  amount_cents: number;
  currency: string;
  bonus_pct: number;
  auto_bonus_pct: number;
  purchased_credits: number;
  standard_bonus_credits: number;
  auto_bonus_credits: number;
  total_credits: number;
  pricing_version: string;
  expires_at: string;
  validity_hours: number;
  consent_version: string | null;
  /** The exact words the customer agrees to. Show them as they are. */
  consent_text: string | null;
}

export type RechargeStatus = "pending" | "granted" | "failed" | "expired" | "action_required";

export interface RechargeProgress {
  recharge_id: string;
  status: RechargeStatus;
  kind: "manual" | "auto";
  amount_cents: number;
  total_credits: number;
  expires_at: string | null;
  created_at: string;
  approve_url: string | null;
}

export interface WalletLot {
  id: string;
  source: "recharge" | "free" | "plan" | "topup" | "refund" | "other";
  amount_cents: number | null;
  granted: number;
  remaining: number;
  purchased_remaining: number;
  bonus_remaining: number;
  expires_at: string | null;
}

export interface AutoReloadState {
  enabled: boolean;
  amount_cents: number | null;
  trigger_credits: number | null;
  monthly_cap_cents: number | null;
  used_cents: number;
  paused_reason: "card_failed" | "authentication" | "dispute" | null;
  retry_at: string | null;
  /** Below the trigger through expiry or a changed setting, which never charges anyone. */
  waits_for_recharge: boolean;
  pending: { recharge_id: string; amount_cents: number; approve_url: string | null } | null;
  card: { brand: string; last4: string } | null;
  enrolment_bonus_available: boolean;
}

export interface Wallet {
  credits: number;
  /** Part of `credits` that running work has set aside. */
  held: number;
  purchased: number;
  bonus: number;
  lots: WalletLot[];
  auto_reload: AutoReloadState;
  /** A plan someone still has from before recharges. */
  plan: { plan_id: string; current_period_end: string | null; cancel_at_period_end: boolean } | null;
  has_billing_account: boolean;
}

export interface WalletTransaction {
  id: string;
  kind: "recharge" | "free" | "plan" | "topup" | "expired" | "reversed" | "restored" | "refund" | "adjustment";
  credits: number;
  created_at: string;
  amount_cents?: number;
  automatic?: boolean;
  purchased_credits?: number;
  standard_bonus_credits?: number;
  auto_bonus_credits?: number;
  tax_cents?: number | null;
  total_cents?: number | null;
  refunded_cents?: number;
  receipt_url?: string | null;
  expires_at?: string | null;
}

/** A refusal with a code. `quote` is the replacement when a price has lapsed. */
export class RechargeError extends Error {
  constructor(
    message: string,
    readonly code?: string,
    readonly quote?: RechargeQuote,
    readonly status?: number,
  ) {
    super(message);
    this.name = "RechargeError";
  }
}

async function call<T>(path: string, fallback: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = { ...(await backendHeaders()) };
  if (init.body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(new URL(`/billing${path}`, API_BASE_URL).toString(), {
    method: init.method ?? "GET",
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (response.ok) return response.json();
  const body = await response.json().catch(() => undefined);
  const detail = body?.detail;
  if (typeof detail?.message === "string") throw new RechargeError(detail.message, detail.code, detail.quote, response.status);
  throw new RechargeError(detailToMessage(body) ?? fallback, undefined, undefined, response.status);
}

/** What is for sale. Public, so it works before anyone signs in. */
export async function getPricing(signal?: AbortSignal): Promise<RechargePricing> {
  const response = await fetch(new URL("/billing/pricing", API_BASE_URL).toString(), { signal });
  if (!response.ok) throw new RechargeError("Could not load prices");
  return response.json();
}

export const getQuote = (amountCents: number, autoReload: AutoReloadChoice | null) =>
  call<RechargeQuote>("/quotes", "Could not work out the credits", {
    method: "POST",
    body: { amount_cents: amountCents, auto_reload: autoReload },
  });

export const startRecharge = (quoteId: string, consentVersion: string | null) =>
  call<{ recharge_id: string; checkout_url: string }>("/recharges", "Could not start the payment", {
    method: "POST",
    body: { quote_id: quoteId, consent_version: consentVersion },
  });

export const getRecharge = (id: string) =>
  call<RechargeProgress>(`/recharges/${encodeURIComponent(id)}`, "Could not check the payment");

export const getWallet = () => call<Wallet>("/wallet", "Could not load your balance");

export const getTransactions = (cursor: number) =>
  call<{ items: WalletTransaction[]; next_cursor: number | null }>(
    `/transactions?cursor=${cursor}`,
    "Could not load your history",
  );

export const saveAutoReload = (choice: AutoReloadChoice & { amount_cents: number; consent_version: string }) =>
  call<{ enabled: true }>("/auto-reload", "Could not save auto-reload", { method: "PATCH", body: choice });

export const stopAutoReload = () =>
  call<{ enabled: false; payment_in_flight: boolean }>("/auto-reload", "Could not turn off auto-reload", {
    method: "DELETE",
  });

/** Stripe's own page for saving a card. Card details never reach AETEA. */
export const changeCard = () =>
  call<{ url: string }>("/payment-method", "Could not open the card page", { method: "POST" });
