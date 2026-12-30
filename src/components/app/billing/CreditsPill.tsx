import { useLocation, useNavigate } from "react-router-dom";
import { AlertTriangle, Coins, Gift } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useBalance } from "@/hooks/useBilling";
import { usePayg } from "@/hooks/useRecharges";
import { billingNavigation, settingsNavigation } from "@/components/app/settingsNavigation";
import { daysLeft, formatCredits, formatDate } from "./format";

/**
 * The balance, in the app chrome.
 *
 * **Visible in every state, impossible to miss when it matters** (AETEA-AI#146).
 * It used to be quiet by design, and at zero it was a 10% wash of the theme's
 * dark-mode red on a near-black sidebar: the one moment it had to be seen was
 * the moment it all but vanished. So the states now escalate by fill, not by
 * tint:
 *
 * - plenty: a clear outlined figure;
 * - free trial: blue, with the days left, because a deadline is what makes a
 *   trial worth acting on;
 * - credits about to expire: an amber outline, with how many and when;
 * - low: solid amber, with the way to add more in the label;
 * - empty: solid red with a ring pulsing out of it. The pulse is the only
 *   motion and stops for anyone who has asked for reduced motion.
 *
 * Literal red and amber rather than `destructive`: in dark mode that token is
 * a muted brick colour chosen for error text, and this is not an error.
 *
 * It never renders `0` while loading. Showing zero before the fetch lands would
 * tell someone with a full balance that they are broke, and one sighting of
 * that is enough to stop them trusting the figure at all.
 */

/** Below this, the balance is worth noticing. Roughly one substantial job. */
const LOW_CREDITS = 300;

/** Credits about to expire are worth saying so this many days ahead. */
const EXPIRING_DAYS = 3;

export function CreditsPill({
  className,
  preview = false,
  collapsed = false,
}: {
  className?: string;
  preview?: boolean;
  /** In the collapsed sidebar: the icon alone, with the label in the tooltip. */
  collapsed?: boolean;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const balance = useBalance(!preview);
  const payg = usePayg();
  const data = preview
    ? { credits: 0, expiring_next: 0, next_expiry_at: null, expired_credits: 0, expired_at: null }
    : balance.data;
  const isLoading = !preview && balance.isLoading;
  const isError = !preview && balance.isError;

  if (isLoading) {
    return <Skeleton className={cn("h-8 w-24 rounded-full", className)} />;
  }

  // A balance we could not read is not a balance of zero. Say nothing rather
  // than something wrong.
  if (isError || !data) return null;

  const credits = data.credits ?? 0;
  const empty = credits <= 0;
  const low = !empty && credits < LOW_CREDITS;
  const trialDays =
    "entitlement" in data && data.entitlement === "free"
      ? daysLeft("trial_ends_at" in data ? data.trial_ends_at : null)
      : null;
  const onTrial = trialDays !== null && !empty && !low;
  const trialEnded =
    empty && "trial_ends_at" in data && !!data.trial_ends_at && daysLeft(data.trial_ends_at) === null;
  const expiryDate = formatDate(data.next_expiry_at);
  const expiryDays = daysLeft(data.next_expiry_at);
  const expiring =
    payg && !empty && !low && !onTrial && data.expiring_next > 0 && expiryDays !== null && expiryDays <= EXPIRING_DAYS;
  const dayWord = (n: number) => `${n} day${n === 1 ? "" : "s"}`;

  const label = empty
    ? trialEnded
      ? "Trial ended · Add credits"
      : "Out of credits · Add more"
    : low
      ? trialDays !== null
        ? `${formatCredits(credits)} left · ${dayWord(trialDays)}`
        : `${formatCredits(credits)} left · Add credits`
      : onTrial
        ? `${formatCredits(credits)} free · ${dayWord(trialDays)} left`
        : expiring
          ? `${formatCredits(data.expiring_next)} expire in ${dayWord(expiryDays)}`
        : `${formatCredits(credits)} credits`;

  const Icon = empty ? Coins : low || expiring ? AlertTriangle : onTrial ? Gift : Coins;

  // Anything that is a reason to buy goes straight to the buying; a healthy
  // balance opens Billing to read it.
  const wantsCredits = empty || low || onTrial;
  const open = () =>
    navigate(
      ...(wantsCredits
        ? billingNavigation(location, "add")
        : settingsNavigation(location, "billing")),
    );

  const pill = (
    <button
      type="button"
      onClick={open}
      aria-label={`${label}. Open billing.`}
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full border font-semibold transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        collapsed ? "h-8 w-8 justify-center p-0" : "px-3 py-1.5 text-[13px]",
        empty
          ? "border-red-500 bg-red-500 text-white hover:bg-red-600 motion-safe:animate-credits-pulse"
          : low
            ? "border-amber-400 bg-amber-400 text-amber-950 hover:bg-amber-300"
            : onTrial
              ? "border-primary bg-primary/15 text-primary hover:bg-primary/25 dark:text-[#9dbcff]"
              : expiring
                ? "border-amber-500 text-amber-500 hover:bg-amber-500/10"
                : "border-foreground/25 text-foreground hover:bg-muted",
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      {!collapsed && <span className="truncate">{label}</span>}
    </button>
  );

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>{pill}</TooltipTrigger>
        <TooltipContent side={collapsed ? "right" : "top"}>
          {empty ? (
            <span>
              {trialEnded
                ? (payg ? "Your free credits have ended. Add credits to carry on." : "Your free credits have ended. Add credits or pick a plan to carry on.")
                : "You're out of credits. Add more to carry on."}
            </span>
          ) : onTrial ? (
            <span>
              Free credits for {dayWord(trialDays)} more. {payg ? "Your first recharge" : "A plan"} unlocks Campaign
              and AETEA Max, and keeps you going after that.
            </span>
          ) : (
            <span>
              {formatCredits(credits)} credits
              {data.expiring_next > 0 && expiryDate && (
                <>
                  {" · "}
                  {formatCredits(data.expiring_next)} expire {expiryDate}
                </>
              )}
            </span>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
