import { useCallback } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  getBalance,
  getPlan,
  getUsage,
  openPortal,
  refreshBilling,
  startCheckout,
  type BillingPeriodChoice,
  type ExpectedCost,
  type PlanId,
} from "@/services/billing";
import { useAuth } from "./useAuth";

/**
 * The customer's balance, plan and history.
 *
 * All three share one refresh path, so the pill in the header and the settings
 * pane cannot show different numbers — which is the sort of thing that makes
 * someone doubt every figure on the page, not just the wrong one.
 */
export function useBalance(enabled: boolean = true) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["billing", "balance", user?.email],
    queryFn: () => getBalance(),
    enabled: enabled && !!user?.email,
    // A balance changes while the customer watches a run spend it.
    refetchInterval: 60_000,
    staleTime: 15_000,
  });
}

/**
 * Whether a feature is locked for this account, by the backend's own list.
 *
 * False while the balance is loading or failed: a lock is an upgrade prompt,
 * and showing one to a paying customer because a request was slow is worse
 * than letting the backend refuse the odd request it would refuse anyway.
 */
export function useLocked(feature: "max" | "campaign"): boolean {
  const balance = useBalance();
  return balance.data?.locked?.includes(feature) ?? false;
}

export function usePlan(enabled: boolean = true) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["billing", "plan", user?.email],
    queryFn: () => getPlan(),
    enabled: enabled && !!user?.email,
    // Plans change when someone buys, which already forces a refresh.
    staleTime: 5 * 60_000,
  });
}

export function useUsage(limit = 50, enabled: boolean = true) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["billing", "usage", user?.email, limit],
    queryFn: () => getUsage(limit),
    enabled: enabled && !!user?.email,
    staleTime: 30_000,
  });
}

/**
 * Refetch everything billing-related. Call after a purchase or a run.
 *
 * A thin wrapper over `refreshBilling`, which is where the key lives — the
 * run's stream reader needs the same refresh and cannot call a hook.
 */
export function useRefreshBilling() {
  return useCallback(() => refreshBilling(), []);
}

/**
 * Send the customer to Stripe.
 *
 * A full navigation rather than a new tab: Checkout is a destination, and
 * `window.open` here is what popup blockers eat.
 */
export function useCheckout() {
  return useMutation({
    mutationFn: (
      intent:
        | { planId: PlanId; billingPeriod?: BillingPeriodChoice }
        | { topupDollars: number },
    ) => startCheckout(intent),
    onSuccess: (url) => {
      window.location.href = url;
    },
  });
}

export function usePortal() {
  return useMutation({
    mutationFn: () => openPortal(),
    onSuccess: (url) => {
      if (url) {
        window.location.href = url;
      }
    },
  });
}

/**
 * The expected range for one action at the tier the customer has chosen.
 *
 * `null` when the meter has not seen enough runs of that combination to say
 * anything. Showing nothing is the honest answer; a placeholder range would be
 * read as a quote.
 */
export function expectedFor(
  costs: ExpectedCost[] | undefined,
  actionCode: string,
  tier: string,
): ExpectedCost | null {
  if (!costs?.length) return null;
  return (
    costs.find((c) => c.action_code === actionCode && c.tier === tier) ?? null
  );
}
