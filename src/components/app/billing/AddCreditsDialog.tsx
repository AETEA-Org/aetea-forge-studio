import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { dollars } from "@/components/landing/pricing/rechargeTerms";
import { usePricing, useQuote } from "@/hooks/useRecharges";
import { isUnreachable } from "@/services/errorDetail";
import { RechargeError, startRecharge } from "@/services/recharges";
import { AutoReloadFields, reloadChoice } from "./AutoReloadFields";
import { toCents, toText } from "./amount";
import { formatCredits } from "./format";

/**
 * Buy credits (AETEA-AI#174). Replaces both the top-up and the plans dialogs.
 *
 * The customer picks an amount of money and the server says what it becomes.
 * The button works only while the figures above it are the server's answer for
 * exactly what is selected, so nobody pays for a total they were not shown.
 */
export function AddCreditsDialog({
  open,
  onOpenChange,
  title = "Add credits",
  description = "Bigger recharges earn a bigger bonus. Credits last 30 days.",
  initialCents,
  initialAuto,
  autoReloadOn,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  initialCents?: number | null;
  /** Start with auto-reload chosen. It is still agreed to here before paying. */
  initialAuto?: boolean;
  /** Auto-reload is already on, so choosing it here replaces those settings. */
  autoReloadOn?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-[470px]">
        <DialogHeader className="text-left">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {/* Mounted only while open, so each visit starts from a clean choice. */}
        {open && (
          <AddCreditsForm
            initialCents={initialCents}
            initialAuto={initialAuto}
            autoReloadOn={autoReloadOn}
            onCancel={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function AddCreditsForm({
  initialCents,
  initialAuto = false,
  autoReloadOn = false,
  onCancel,
}: {
  initialCents?: number | null;
  initialAuto?: boolean;
  autoReloadOn?: boolean;
  onCancel: () => void;
}) {
  const pricing = usePricing();
  const client = useQueryClient();
  const terms = pricing.data;
  const startOnPreset = !initialCents || !!terms?.presets.includes(initialCents);
  const [preset, setPreset] = useState(startOnPreset && initialCents ? initialCents : 5000);
  const [custom, setCustom] = useState(startOnPreset ? "" : toText(initialCents!));
  const [auto, setAuto] = useState(initialAuto);
  const [trigger, setTrigger] = useState("500");
  const [capTyped, setCap] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const typed = custom.trim() !== "";
  const cents = typed ? toCents(custom) : preset;
  const amountError = !terms || !typed
    ? null
    : cents === null
      ? "Enter dollars and cents, like 49.99."
      : cents < terms.min_cents
        ? `The smallest recharge is ${dollars(terms.min_cents)}.`
        : cents > terms.max_cents
          ? `The largest recharge is ${dollars(terms.max_cents)}.`
          : null;

  // Until they set a limit themselves, suggest one that covers two recharges of
  // this size. Never carried over from an amount they have moved on from.
  const cap = capTyped ?? String(Math.max(200, amountError || !cents ? 0 : Math.ceil(cents / 100) * 2));

  const choice = auto ? reloadChoice(trigger, cap) : null;
  const incomplete = auto && !choice;
  const { quote, fresh, error, isError, refetch } = useQuote(
    !terms || cents === null || amountError || incomplete ? null : cents,
    choice,
  );
  const quoteError = !isError || amountError
    ? null
    : isUnreachable(error)
      ? "Can't reach AETEA. Check your connection."
      : (error as Error).message;

  // Agreeing covers one set of terms. Change a figure and it is asked again.
  const consentText = fresh && auto ? quote?.consent_text ?? null : null;
  useEffect(() => {
    setAgreed(false);
    setNotice(null);
  }, [cents, auto, trigger, cap]);

  const pay = useMutation({
    mutationFn: () => startRecharge(quote!.quote_id, auto ? quote!.consent_version : null),
    onMutate: () => setNotice(null),
    onSuccess: ({ checkout_url }) => {
      window.location.href = checkout_url;
    },
    onError: (failure: Error) => {
      // Whatever was wrong with that quote, the next try needs a new one.
      if (failure instanceof RechargeError) {
        void client.invalidateQueries({ queryKey: ["recharge-quote"] });
        setAgreed(false);
      }
      setNotice(isUnreachable(failure) ? "Can't reach AETEA. Nothing was charged. Try again." : failure.message);
    },
  });

  // The back button can bring this page back exactly as it was left, still
  // waiting to go to Stripe.
  const { reset } = pay;
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => event.persisted && reset();
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, [reset]);

  if (pricing.isError) {
    return (
      <div>
        <p className="text-sm text-muted-foreground">Couldn't load prices.</p>
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => pricing.refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  if (!terms) return <Skeleton className="h-96 w-full rounded-lg" />;

  // Stays busy after success too: the browser is on its way to Stripe.
  const leaving = pay.isPending || pay.isSuccess;
  const bonusFor = (amount: number) =>
    [...terms.tiers].reverse().find((tier) => amount >= tier.from_cents)!.bonus_pct;

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (fresh && !leaving && (!auto || agreed)) pay.mutate();
      }}
    >
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5" role="group" aria-label="Amount">
        {terms.presets.map((amount) => {
          const active = !typed && preset === amount;
          return (
            <button
              key={amount}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setPreset(amount);
                setCustom("");
              }}
              className={cn(
                "rounded-lg border px-1 py-2.5 text-center transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active ? "border-primary bg-primary/10" : "border-border hover:border-foreground/30 hover:bg-muted/40",
              )}
            >
              <span className="block text-[17px] font-semibold">{dollars(amount)}</span>
              <span className="block text-[11px] text-emerald-500">+{bonusFor(amount)}%</span>
            </button>
          );
        })}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="recharge-amount" className="text-xs text-muted-foreground">
          Or enter an amount
        </Label>
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
          <Input
            id="recharge-amount"
            inputMode="decimal"
            maxLength={12}
            autoComplete="off"
            placeholder={`${(terms.min_cents / 100).toFixed(2)} or more`}
            value={custom}
            aria-invalid={!!amountError}
            aria-describedby="recharge-amount-error"
            onChange={(event) => setCustom(event.target.value)}
            className="pl-7"
          />
        </div>
        <p id="recharge-amount-error" aria-live="polite" className="text-xs text-red-400 empty:hidden">
          {amountError}
        </p>
      </div>

      <div className="space-y-3 rounded-xl border border-border p-3.5">
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="auto-reload" className="cursor-pointer">
            <span className="block text-sm font-semibold">
              Auto-reload, {terms.auto_reload_bonus_pct}% extra
            </span>
            <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
              {autoReloadOn
                ? "Already set up. Choosing it here replaces your current settings."
                : "Recharge this amount when you run low."}
            </span>
          </Label>
          <Switch id="auto-reload" checked={auto} onCheckedChange={setAuto} />
        </div>
        {auto && (
          <AutoReloadFields
            trigger={trigger}
            cap={cap}
            onTrigger={setTrigger}
            onCap={setCap}
            consentText={consentText}
            agreed={agreed}
            onAgreed={setAgreed}
            error={incomplete ? "Enter both a level and a monthly limit." : quoteError}
          />
        )}
      </div>

      <div aria-live="polite" className={cn("text-sm transition-opacity", quote && !fresh && "opacity-50")}>
        {quote && !quoteError ? (
          <dl>
            <Line label="Purchased credits" value={formatCredits(quote.purchased_credits)} />
            <Line
              label={`Bonus credits (${quote.bonus_pct}%)`}
              value={`+${formatCredits(quote.standard_bonus_credits)}`}
              good
            />
            {quote.auto_bonus_credits > 0 && (
              <Line
                label={`Auto-reload bonus credits (${quote.auto_bonus_pct}%)`}
                value={`+${formatCredits(quote.auto_bonus_credits)}`}
                good
              />
            )}
            <div className="flex items-baseline justify-between gap-4 border-t border-border py-2 font-semibold">
              <dt>Total credits</dt>
              <dd className="font-price text-xl tabular-nums">{formatCredits(quote.total_credits)}</dd>
            </div>
            <Line label="Valid for" value={`${quote.validity_hours / 24} days from payment`} />
            <Line label="Price" value={`${dollars(quote.amount_cents)} + tax`} />
          </dl>
        ) : quoteError ? (
          <div>
            {!auto && <p className="text-red-400">{quoteError}</p>}
            <Button type="button" variant="ghost" size="sm" className="mt-1" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        ) : amountError || incomplete ? null : (
          <Skeleton className="h-44 w-full" />
        )}
        {auto && fresh && quote && quote.auto_bonus_credits === 0 && (
          <p className="pt-1 text-xs text-muted-foreground">
            You've already had the {terms.auto_reload_bonus_pct}% for turning on auto-reload. Each automatic
            recharge still earns it.
          </p>
        )}
      </div>

      {notice && (
        <p role="alert" className="text-sm text-red-400">
          {notice}
        </p>
      )}

      <DialogFooter className="gap-2 sm:gap-0">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={leaving}>
          Cancel
        </Button>
        <Button type="submit" disabled={!fresh || leaving || (auto && !agreed)}>
          {leaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Continue to payment
        </Button>
      </DialogFooter>
    </form>
  );
}

function Line({ label, value, good }: { label: string; value: string; good?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-4 border-t border-border py-2 first:border-t-0", good && "text-emerald-500")}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
