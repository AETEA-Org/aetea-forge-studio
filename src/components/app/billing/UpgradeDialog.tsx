import { usePlan } from "@/hooks/useBilling";
import { usePayg } from "@/hooks/useRecharges";
import { AddCreditsDialog } from "./AddCreditsDialog";
import { PlansDialog } from "./PlansDialog";

/**
 * What unlocks a locked feature (AETEA-AI#146): a first recharge, or a plan
 * where plans are still sold.
 *
 * Opened in place rather than by navigating to Billing, because the person was
 * in the middle of writing something: a lock on the model picker or on
 * Campaign should not take their draft away to show them a price.
 */
export function UpgradeDialog({
  feature,
  open,
  onOpenChange,
}: {
  feature: "Campaign" | "AETEA Max";
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const payg = usePayg();
  const plan = usePlan(open && !payg);
  if (payg) {
    return (
      <AddCreditsDialog
        open={open}
        onOpenChange={onOpenChange}
        title={`${feature} unlocks with your first recharge`}
        description="Any amount opens both Campaign and AETEA Max. Brainstorm stays open in the meantime."
      />
    );
  }
  return (
    <PlansDialog open={open} onOpenChange={onOpenChange} currentPlanId={plan.data?.plan_id ?? null} />
  );
}
