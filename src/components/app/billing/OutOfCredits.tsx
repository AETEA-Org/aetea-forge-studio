import { Link } from "react-router-dom";
import { Coins } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { usePayg, useWallet } from "@/hooks/useRecharges";

/**
 * What someone sees when they run out mid-conversation.
 *
 * Deliberately **not** a red error. Nothing went wrong: they used the product
 * and the credits ran out, which is the system working. A destructive banner
 * carrying a server sentence — which is what this replaces — makes a normal
 * commercial moment look like a fault, and the first thing a customer does with
 * a product that looks broken is stop trusting it with their work.
 *
 * So: calm surface, the reassurance first, and two ways forward.
 */
export function OutOfCredits({
  onTopUp,
  className,
  compact = false,
}: {
  onTopUp: () => void;
  className?: string;
  /** Inline in a conversation, rather than filling a settings pane. */
  compact?: boolean;
}) {
  const payg = usePayg();
  const wallet = useWallet(payg);
  // A refusal can also mean the credits exist but running work has them set
  // aside. Telling that person they ran out would be wrong.
  const inUse = payg && (wallet.data?.held ?? 0) > 0;
  // That work has finished since, and gave back what it did not use.
  const back = payg && !inUse && (wallet.data?.credits ?? 0) > 0;
  return (
    <div
      className={cn(
        // Blue, the app's own accent, not red: this is an offer to carry on,
        // and it has to stand out from the reply above it (AETEA-AI#146).
        "rounded-xl border border-primary/70 bg-primary/[0.07] text-center",
        compact ? "p-5" : "p-8",
        className,
      )}
    >
      <h3
        className={cn(
          "flex items-center justify-center gap-2 font-semibold",
          compact ? "text-base" : "text-lg",
        )}
      >
        <Coins className="h-4 w-4 text-primary" aria-hidden="true" />
        {inUse ? "Your credits are in use" : back ? "You have credits again" : "You're out of credits"}
      </h3>
      <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
        {inUse
          ? "What's left is set aside for work that is still running. Wait for it to finish, or add more credits."
          : back
            ? "Send your message again to carry on."
            : "Everything you've made is saved. Add credits and AETEA picks up where it stopped."}
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        <Button onClick={onTopUp}>Add credits</Button>
        {!payg && (
          <Button variant="outline" asChild>
            <Link to="/app/settings?tab=billing&open=plans">See plans</Link>
          </Button>
        )}
      </div>
    </div>
  );
}
