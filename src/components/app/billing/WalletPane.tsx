import { useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { ExternalLink, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { usePortal } from "@/hooks/useBilling";
import { usePricing, useTransactions, useWallet } from "@/hooks/useRecharges";
import { planById } from "@/components/landing/pricing/pricingData";
import { dollars } from "@/components/landing/pricing/rechargeTerms";
import { refreshBilling } from "@/services/billing";
import {
  changeCard,
  stopAutoReload,
  type AutoReloadState,
  type Wallet,
  type WalletLot,
  type WalletTransaction,
} from "@/services/recharges";
import { AddCreditsDialog } from "./AddCreditsDialog";
import { AutoReloadDialog } from "./AutoReloadDialog";
import { daysLeft, formatCredits, formatDate } from "./format";

/**
 * Billing for an account that buys recharges (AETEA-AI#174).
 *
 * The balance leads, then what makes it up: each recharge keeps its own expiry
 * date, so one total with one date would be wrong for anyone with two.
 */

const CARD = "rounded-xl border border-border p-5";
const WARNING = "rounded-xl border border-amber-500 bg-amber-500/[0.07] p-5";
const EYEBROW = "text-xs font-semibold uppercase tracking-widest text-muted-foreground";

/** Days before expiry at which a date starts to matter. */
const SOON_DAYS = 7;

export function WalletPane() {
  const wallet = useWallet();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const [adding, setAdding] = useState(false);
  const [amount, setAmount] = useState<number | null>(null);
  const [auto, setAuto] = useState(false);

  // Arrived to buy something (`billingNavigation`, or the pricing page with an
  // amount and perhaps auto-reload). Then drop the parameters, so closing does not reopen it.
  const opening = searchParams.get("open");
  useEffect(() => {
    if (!opening) return;
    const dollarsAsked = Number(searchParams.get("amount"));
    setAmount(dollarsAsked > 0 ? Math.round(dollarsAsked * 100) : null);
    setAuto(searchParams.get("auto") === "1");
    setAdding(true);
    const next = new URLSearchParams(searchParams);
    next.delete("open");
    next.delete("amount");
    next.delete("auto");
    // Keep the router state: it holds the screen Settings returns to.
    setSearchParams(next, { replace: true, state: location.state });
  }, [opening, searchParams, setSearchParams, location.state]);

  const add = () => {
    setAmount(null);
    setAuto(false);
    setAdding(true);
  };
  const reloading = !!wallet.data?.auto_reload.enabled;
  // The dialog keeps one place in the page whatever the wallet is doing. Moved
  // between branches, it is rebuilt when the balance loads, and an amount being
  // typed is lost.
  return (
    <>
      <WalletContent wallet={wallet} onAdd={add} />
      <AddCreditsDialog
        // Arriving with auto-reload chosen waits for the wallet: whether it is
        // already on decides how the form starts. Not `isError`: a retry clears
        // it, which would close the form while someone is typing.
        open={adding && (!auto || !!wallet.data || wallet.errorUpdateCount > 0)}
        onOpenChange={setAdding}
        initialCents={amount}
        initialAuto={auto && wallet.data?.auto_reload.enabled === false}
        autoReloadOn={reloading}
      />
    </>
  );
}

function WalletContent({ wallet, onAdd }: { wallet: ReturnType<typeof useWallet>; onAdd: () => void }) {
  if (wallet.isError && !wallet.data) {
    return (
      <div className={CARD}>
        <p className="text-sm text-muted-foreground">Couldn't load your balance.</p>
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => wallet.refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  if (!wallet.data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-44 w-full rounded-xl" />
        <Skeleton className="h-20 w-full rounded-xl" />
      </div>
    );
  }

  const data = wallet.data;
  return (
    <div className="space-y-4">
      <PausedNotice state={data.auto_reload} />
      <PlanNotice plan={data.plan} />
      <Balance wallet={data} onAdd={onAdd} />
      <AutoReload wallet={data} onAdd={onAdd} />
      <History />
      {data.has_billing_account && !data.plan && <PortalButton />}
    </div>
  );
}

function Balance({ wallet, onAdd }: { wallet: Wallet; onAdd: () => void }) {
  return (
    <section className={CARD} aria-label="Balance">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className={EYEBROW}>Balance</span>
        <Button size="sm" onClick={onAdd}>
          Add credits
        </Button>
      </div>
      <div className="mb-3 mt-2.5 flex items-end gap-2">
        <span className="font-price text-4xl leading-none tabular-nums sm:text-5xl">
          {formatCredits(wallet.credits)}
        </span>
        <span className="pb-1 text-sm text-muted-foreground">credits</span>
      </div>
      {wallet.purchased > 0 && wallet.bonus > 0 && (
        <p className="mb-3 text-xs text-muted-foreground">
          {formatCredits(wallet.purchased)} purchased, {formatCredits(wallet.bonus)} bonus and free
        </p>
      )}
      {wallet.held > 0 && (
        <p className="mb-3 text-xs text-muted-foreground">
          {formatCredits(wallet.held)} set aside for work that is running now. Anything it doesn't use comes back.
        </p>
      )}
      {wallet.lots.length > 0 ? (
        <>
          <ul>
            {wallet.lots.map((lot) => (
              <Lot key={lot.id} lot={lot} />
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">
            The credits expiring soonest are always used first.
          </p>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          You have no credits. Your projects and everything you made are still here.
        </p>
      )}
    </section>
  );
}

function lotName(lot: WalletLot): string {
  if (lot.source === "recharge" && lot.amount_cents) return `${dollars(lot.amount_cents)} recharge`;
  return { free: "Free credits", plan: "Plan credits", topup: "Top-up", refund: "Returned credits", recharge: "Recharge", other: "Credits" }[lot.source];
}

function Lot({ lot }: { lot: WalletLot }) {
  const days = daysLeft(lot.expires_at);
  const soon = days !== null && days <= SOON_DAYS;
  const date = formatDate(lot.expires_at);
  return (
    <li className="flex justify-between gap-4 border-t border-border py-2.5 text-sm first:border-t-0">
      <span className="min-w-0">
        {lotName(lot)}
        <span className="block text-xs text-muted-foreground">
          {formatCredits(lot.remaining)} left of {formatCredits(lot.granted)}
        </span>
      </span>
      {date && (
        <span className={soon ? "text-right text-xs text-amber-500" : "text-right text-xs text-muted-foreground"} title={date}>
          {soon ? (
            <>
              {days} day{days === 1 ? "" : "s"} left
              <span className="block text-muted-foreground">{date}</span>
            </>
          ) : (
            `Expires ${date}`
          )}
        </span>
      )}
    </li>
  );
}

/** Someone on a plan from before recharges. What they paid for still stands. */
function PlanNotice({ plan }: { plan: Wallet["plan"] }) {
  if (!plan) return null;
  const name = planById(plan.plan_id)?.name ?? "AETEA";
  const date = formatDate(plan.current_period_end);
  const on = date ? ` on ${date}` : "";
  return (
    <section className={CARD}>
      <p className="text-sm font-semibold">Your {name} subscription</p>
      <p className="mb-3 mt-1 text-sm text-muted-foreground">
        {plan.cancel_at_period_end
          ? `Plans are no longer sold. Yours ends${on} and will not renew.`
          : `Plans are no longer sold. Yours continues and renews${on} unless it is cancelled first.`}{" "}
        The credits you paid for stay valid until the dates below.
      </p>
      <PortalButton />
    </section>
  );
}

function useCardPage() {
  const { toast } = useToast();
  return useMutation({
    mutationFn: changeCard,
    onSuccess: ({ url }) => {
      window.location.href = url;
    },
    onError: (error: Error) =>
      toast({ title: "Could not open the card page", description: error.message, variant: "destructive" }),
  });
}

/** Why automatic recharges have stopped, and the way to start them again. */
function PausedNotice({ state }: { state: AutoReloadState }) {
  const card = useCardPage();
  const [resuming, setResuming] = useState(false);
  if (!state.enabled || !state.paused_reason) return null;
  const amount = dollars(state.pending?.amount_cents ?? state.amount_cents ?? 0);
  const approve = state.paused_reason === "authentication" ? state.pending?.approve_url : null;
  const why = {
    authentication: `Your bank asked you to approve the ${amount} payment. Nothing was charged.`,
    card_failed: `We couldn't charge your card for the ${amount} payment. No money was taken and no credits were added.`,
    dispute: "A payment on this account is disputed. Auto-reload can be used again once that is settled.",
  }[state.paused_reason];
  return (
    <section role="status" className={WARNING}>
      <p className="text-sm font-semibold">Auto-reload is paused</p>
      <p className="mt-1 text-sm text-muted-foreground">{why}</p>
      {state.paused_reason !== "dispute" && (
        <div className="mt-3 flex flex-wrap gap-2">
          {approve && (
            <Button size="sm" asChild>
              <a href={approve}>Approve payment</a>
            </Button>
          )}
          {!approve && (
            <Button size="sm" onClick={() => setResuming(true)}>
              Turn back on
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => card.mutate()} disabled={card.isPending}>
            Use another card
          </Button>
        </div>
      )}
      <AutoReloadDialog open={resuming} onOpenChange={setResuming} state={state} />
    </section>
  );
}

function AutoReload({ wallet, onAdd }: { wallet: Wallet; onAdd: () => void }) {
  const state = wallet.auto_reload;
  const { toast } = useToast();
  const pct = usePricing().data?.auto_reload_bonus_pct ?? 10;
  const [editing, setEditing] = useState(false);
  const card = useCardPage();
  const stop = useMutation({
    mutationFn: stopAutoReload,
    onSuccess: ({ payment_in_flight }) => {
      refreshBilling();
      toast({
        title: "Auto-reload is off",
        description: payment_in_flight
          ? "A payment had already started. If it completes, you'll get its credits."
          : undefined,
      });
    },
    onError: (error: Error) =>
      toast({ title: "Could not turn off auto-reload", description: error.message, variant: "destructive" }),
  });

  // Nothing to say yet to someone who has never bought anything, and a
  // subscriber already has credits arriving on their own.
  const onlyFree = wallet.lots.length > 0 && wallet.lots.every((lot) => lot.source === "free");
  if (!state.enabled && !state.pending && (wallet.plan || onlyFree)) return null;

  // The first time is done with a recharge, which earns the bonus. After that
  // there is nothing to gain by paying again just to switch it on.
  const canTurnOn = !!state.card && !state.enrolment_bonus_available;
  const summary = state.enabled
    ? state.paused_reason
      ? "Paused. See the note above."
      : `Adds ${dollars(state.amount_cents ?? 0)} when usage takes you below ${formatCredits(state.trigger_credits)} credits. Up to ${dollars(state.monthly_cap_cents ?? 0)} a month before tax, ${dollars(state.used_cents)} used.`
    : canTurnOn
      ? `Off. Each automatic recharge earns an extra ${pct}%.`
      : `Off. Turn it on with your next recharge for an extra ${pct}%.`;
  const retry = state.enabled && !state.paused_reason ? formatDate(state.retry_at) : null;

  return (
    <section className={CARD} aria-label="Auto-reload">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1 basis-56">
          <p className="text-sm font-semibold">Auto-reload</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{summary}</p>
          {retry && (
            <p className="mt-1 text-xs text-amber-500">
              The last payment didn't go through. We'll try once more on {retry}.
            </p>
          )}
          {state.waits_for_recharge && !state.paused_reason && !state.pending && (
            <p className="mt-1 text-xs text-amber-500">
              You're already below {formatCredits(state.trigger_credits)} credits, so it starts working after your next
              recharge.
            </p>
          )}
          {state.pending && !(state.enabled && state.paused_reason) && (
            <p className="mt-1 text-xs text-amber-500">
              {state.pending.approve_url ? (
                <>
                  Your bank asked you to approve a {dollars(state.pending.amount_cents)} payment.{" "}
                  <a href={state.pending.approve_url} className="underline underline-offset-2">
                    Approve payment
                  </a>
                </>
              ) : (
                `A ${dollars(state.pending.amount_cents)} payment is in progress. Its credits arrive when it completes.`
              )}
            </p>
          )}
          {state.enabled && state.card && (
            <p className="mt-1 text-xs text-muted-foreground">
              <span className="capitalize">{state.card.brand}</span> ending {state.card.last4}.{" "}
              <button
                type="button"
                className="underline underline-offset-2 hover:text-foreground"
                onClick={() => card.mutate()}
                disabled={card.isPending}
              >
                Change card
              </button>
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {state.enabled ? (
            <>
              {state.paused_reason !== "dispute" && (
                <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
                  Change
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => stop.mutate()} disabled={stop.isPending}>
                {stop.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Turn off
              </Button>
            </>
          ) : (
            <Button size="sm" variant="outline" onClick={canTurnOn ? () => setEditing(true) : onAdd}>
              {canTurnOn ? "Turn on" : "Add credits"}
            </Button>
          )}
        </div>
      </div>
      <AutoReloadDialog open={editing} onOpenChange={setEditing} state={state} />
    </section>
  );
}

function History() {
  const history = useTransactions();
  const items = history.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <section className={CARD} aria-label="History">
      <p className={`${EYEBROW} mb-2`}>History</p>
      {history.isLoading ? (
        <Skeleton className="h-16 w-full" />
      ) : history.isError && !items.length ? (
        <div>
          <p className="text-sm text-muted-foreground">Couldn't load your history.</p>
          <Button variant="ghost" size="sm" className="mt-1" onClick={() => history.refetch()}>
            Try again
          </Button>
        </div>
      ) : !items.length ? (
        <p className="text-sm text-muted-foreground">Recharges and expired credits will show here.</p>
      ) : (
        <ul>
          {items.map((item) => (
            <Transaction key={item.id} item={item} />
          ))}
        </ul>
      )}
      {history.isFetchNextPageError && <p className="mt-2 text-xs text-red-400">Couldn't load more. Try again.</p>}
      {history.hasNextPage && (
        <Button
          variant="ghost"
          size="sm"
          className="mt-2"
          onClick={() => history.fetchNextPage()}
          disabled={history.isFetchingNextPage}
        >
          Show more
        </Button>
      )}
    </section>
  );
}

function transactionName(item: WalletTransaction): string {
  const amount = item.amount_cents ? dollars(item.amount_cents) : "";
  switch (item.kind) {
    case "recharge":
      return item.automatic ? `Automatic recharge, ${amount}` : `Recharge, ${amount}`;
    case "reversed":
      return amount ? `Taken back, ${amount} recharge` : "Taken back";
    case "restored":
      return amount ? `Restored, ${amount} recharge` : "Restored";
    default:
      return { free: "Free credits", plan: "Plan credits", topup: "Top-up", expired: "Expired", refund: "Returned credits", adjustment: "Adjustment" }[item.kind];
  }
}

function Transaction({ item }: { item: WalletTransaction }) {
  const bonus = (item.standard_bonus_credits ?? 0) + (item.auto_bonus_credits ?? 0);
  const paid =
    item.kind === "recharge" && item.total_cents != null
      ? `${dollars(item.total_cents)} paid${item.tax_cents ? `, ${dollars(item.tax_cents)} of it tax` : ""}`
      : null;
  return (
    <li className="flex justify-between gap-4 border-t border-border py-2.5 text-sm first:border-t-0">
      <span className="min-w-0">
        {transactionName(item)}
        <span className="block text-xs text-muted-foreground">
          {formatDate(item.created_at)}
          {paid && <> · {paid}</>}
          {!!item.refunded_cents && <> · {dollars(item.refunded_cents)} refunded</>}
          {item.receipt_url && (
            <>
              {" · "}
              <a
                href={item.receipt_url}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-2 hover:text-foreground"
              >
                Receipt
              </a>
            </>
          )}
        </span>
      </span>
      <span className="shrink-0 text-right tabular-nums">
        {item.credits > 0 ? "+" : ""}
        {formatCredits(item.credits)}
        {item.kind === "recharge" && (
          <span className="block text-xs text-muted-foreground">
            {formatCredits(item.purchased_credits)} purchased
            <br className="sm:hidden" />
            <span className="hidden sm:inline">, </span>
            {formatCredits(bonus)} bonus
          </span>
        )}
      </span>
    </li>
  );
}

function PortalButton() {
  const portal = usePortal();
  const { toast } = useToast();
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={portal.isPending}
      onClick={() =>
        portal.mutate(undefined, {
          onSuccess: (url) => {
            if (!url) toast({ title: "Nothing to manage yet", description: "Your payments will show here." });
          },
          onError: () =>
            toast({
              title: "Could not open your payments",
              description: "Please try again shortly.",
              variant: "destructive",
            }),
        })
      }
    >
      {portal.isPending ? (
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
      ) : (
        <ExternalLink className="mr-2 h-4 w-4" />
      )}
      Payments and invoices
    </Button>
  );
}
