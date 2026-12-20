import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePricing } from "@/hooks/useRecharges";
import { BillingPane } from "./BillingPane";
import { WalletPane } from "./WalletPane";

/** Settings > Billing: recharges where they are on sale, otherwise the plans. */
export function BillingTab() {
  const pricing = usePricing();
  // Waits for the server rather than guessing: this is the one screen where
  // showing the wrong one for a second would show the wrong prices.
  if (pricing.data) return pricing.data.enabled ? <WalletPane /> : <BillingPane />;
  if (pricing.isError) {
    return (
      <div className="rounded-xl border border-border p-5">
        <p className="text-sm text-muted-foreground">Couldn't load your billing.</p>
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => pricing.refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  return <Skeleton className="h-44 w-full rounded-xl" />;
}
