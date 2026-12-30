import { Skeleton } from "@/components/ui/skeleton";
import { PAYG_BUILD } from "@/components/landing/pricing/rechargeTerms";
import { usePricing } from "@/hooks/useRecharges";
import { BillingPane } from "./BillingPane";
import { WalletPane } from "./WalletPane";

/** Settings > Billing: recharges where they are on sale, otherwise the plans. */
export function BillingTab() {
  const pricing = usePricing();
  // Waits for the server rather than guessing: this is the one screen where
  // showing the wrong one for a second would show the wrong prices.
  if (pricing.data) return pricing.data.enabled ? <WalletPane /> : <BillingPane />;
  // No answer, or a backend from before recharges: what this build was made for.
  // A subscriber must be able to reach their plan and cancel it either way.
  // Counted rather than `isError`: the pane asks again as it opens, which clears
  // `isError`, and the two would take turns for ever.
  if (pricing.errorUpdateCount > 0) return PAYG_BUILD ? <WalletPane /> : <BillingPane />;
  return <Skeleton className="h-44 w-full rounded-xl" />;
}
