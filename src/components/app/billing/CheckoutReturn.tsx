import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { CheckCircle2, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { refreshBilling } from "@/services/billing";
import { getRecharge, RechargeError } from "@/services/recharges";
import { formatCredits, formatDate } from "./format";

/** After this long, say it is slow. It keeps checking either way. */
const SLOW_MS = 30_000;

const isMissing = (error: unknown) => error instanceof RechargeError && error.status === 404;

/**
 * What happened to a payment, after Stripe sends someone back (AETEA-AI#174).
 *
 * Coming back proves nothing: only the server, once Stripe has told it the
 * money arrived, can say the credits are there. So this asks, and says
 * "ready" for that answer alone. It sits in a corner because they came back to
 * work, not to watch a payment.
 */
export function CheckoutReturn({ rechargeId, onClose }: { rechargeId: string; onClose: () => void }) {
  const [slow, setSlow] = useState(false);
  const told = useRef(false);
  const check = useQuery({
    queryKey: ["recharge", rechargeId],
    queryFn: () => getRecharge(rechargeId),
    retry: (count, error) => !isMissing(error) && count < 2,
    refetchInterval: (query) => {
      if (isMissing(query.state.error)) return false;
      const status = query.state.data?.status;
      return status && status !== "pending" ? false : slow ? 10_000 : 2_000;
    },
  });
  const status = check.data?.status ?? "pending";

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (status === "granted" && !told.current) {
      told.current = true;
      refreshBilling();
    }
  }, [status]);

  const failed = status === "failed" || status === "expired";
  const ready = status === "granted";
  const missing = isMissing(check.error);
  const expires = formatDate(check.data?.expires_at);
  const [title, text] = missing
    ? ["We couldn't find that payment", "Open Billing to see your balance and payments."]
    : ready
      ? [
          "Your credits are ready",
          `${formatCredits(check.data?.total_credits)} credits added.${expires ? ` They expire on ${expires}.` : ""}`,
        ]
      : failed
        ? ["The payment didn't go through", "No credits were added. You can try again whenever you like."]
        : slow
          ? ["Still confirming your payment", "We'll add the credits as soon as it clears. You don't need to pay again."]
          : ["Confirming your payment", "This usually takes a few seconds. You can keep working."];

  return (
    <div
      role="status"
      className={cn(
        "fixed inset-x-4 top-4 z-[75] rounded-xl border bg-background p-4 pr-11 shadow-lg sm:bottom-4 sm:left-auto sm:top-auto sm:w-[360px]",
        failed || missing || (slow && !ready) ? "border-amber-500" : ready ? "border-emerald-500/60" : "border-border",
      )}
    >
      <p className="flex items-center gap-2 text-sm font-semibold">
        {ready ? (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
        ) : !failed && !missing ? (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" aria-hidden="true" />
        ) : null}
        {title}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      {missing && (
        <Button size="sm" variant="outline" className="mt-3" asChild onClick={onClose}>
          <Link to="/app/settings?tab=billing">Open Billing</Link>
        </Button>
      )}
      {failed && (
        <Button size="sm" className="mt-3" asChild onClick={onClose}>
          <Link to="/app/settings?tab=billing&open=add">Try again</Link>
        </Button>
      )}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute right-3 top-3 rounded-sm p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
