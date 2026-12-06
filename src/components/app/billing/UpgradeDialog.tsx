import { usePlan } from "@/hooks/useBilling";
import { PlansDialog } from "./PlansDialog";

/**
 * The plans dialog, opened from a locked feature (AETEA-AI#146).
 *
 * Opened in place rather than by navigating to Billing, because the person was
 * in the middle of writing something: a lock on the model picker or on
 * Campaign should not take their draft away to show them a price.
 */
export function UpgradeDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const plan = usePlan(open);
  return (
    <PlansDialog open={open} onOpenChange={onOpenChange} currentPlanId={plan.data?.plan_id ?? null} />
  );
}
