import { useEffect, useState } from "react";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { PAYG_BUILD } from "@/components/landing/pricing/rechargeTerms";
import {
  getPricing,
  getQuote,
  getTransactions,
  getWallet,
  type AutoReloadChoice,
} from "@/services/recharges";
import { useAuth } from "./useAuth";

export function usePricing() {
  return useQuery({ queryKey: ["recharge-pricing"], queryFn: () => getPricing(), staleTime: 5 * 60_000, retry: 1 });
}

/**
 * Whether this account buys recharges rather than plans.
 *
 * The server's answer, so the app can never offer something checkout would
 * refuse. Until it arrives, what this build was made for.
 */
export function usePayg(): boolean {
  return usePricing().data?.enabled ?? PAYG_BUILD;
}

// Under `billing`, so `refreshBilling()` refreshes these with the balance pill.
export function useWallet(enabled = true) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["billing", "wallet", user?.email],
    queryFn: getWallet,
    enabled: enabled && !!user?.email,
    staleTime: 15_000,
    refetchInterval: 60_000,
  });
}

export function useTransactions() {
  const { user } = useAuth();
  return useInfiniteQuery({
    queryKey: ["billing", "transactions", user?.email],
    queryFn: ({ pageParam }) => getTransactions(pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => last.next_cursor,
    enabled: !!user?.email,
    staleTime: 15_000,
  });
}

/** A value that has stopped changing, so typing an amount asks once. */
function useSettled<T>(value: T, ms = 350): T {
  const key = JSON.stringify(value);
  const [settled, setSettled] = useState(key);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(key), ms);
    return () => clearTimeout(timer);
  }, [key, ms]);
  return JSON.parse(settled) as T;
}

/**
 * The server's price for an amount, or for nothing while `cents` is null.
 *
 * `fresh` is false while the figures on screen belong to the previous amount:
 * they stay visible, dimmed, but cannot be bought.
 */
export function useQuote(cents: number | null, autoReload: AutoReloadChoice | null) {
  const { user } = useAuth();
  const wanted = { cents, autoReload };
  const asked = useSettled(wanted);
  const query = useQuery({
    // A quote belongs to whoever asked for it.
    queryKey: ["recharge-quote", user?.email, asked],
    queryFn: () => getQuote(asked.cents!, asked.autoReload),
    enabled: asked.cents !== null,
    placeholderData: keepPreviousData,
    retry: false,
    // Held for 15 minutes by the server. Ask again well before that.
    staleTime: 10 * 60_000,
    gcTime: 10 * 60_000,
    refetchOnWindowFocus: false,
  });
  const fresh =
    JSON.stringify(wanted) === JSON.stringify(asked) && !!query.data && !query.isPlaceholderData && !query.isFetching;
  return { ...query, quote: cents === null ? undefined : query.data, fresh };
}
