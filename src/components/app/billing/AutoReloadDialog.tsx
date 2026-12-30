import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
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
import { useToast } from "@/hooks/use-toast";
import { useQuote } from "@/hooks/useRecharges";
import { refreshBilling } from "@/services/billing";
import { saveAutoReload, type AutoReloadState } from "@/services/recharges";
import { AutoReloadFields, reloadChoice } from "./AutoReloadFields";
import { toCents, toText } from "./amount";

/** Change auto-reload, or turn it on with the card already saved. */
export function AutoReloadDialog({
  open,
  onOpenChange,
  state,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  state: AutoReloadState;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-[470px]">
        <DialogHeader className="text-left">
          <DialogTitle>Auto-reload</DialogTitle>
          <DialogDescription>
            Nothing is charged when you save.
            {state.card && (
              <>
                {" "}Uses your <span className="capitalize">{state.card.brand}</span> card ending {state.card.last4}.
              </>
            )}
          </DialogDescription>
        </DialogHeader>
        {open && <AutoReloadForm state={state} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function AutoReloadForm({ state, onDone }: { state: AutoReloadState; onDone: () => void }) {
  const { toast } = useToast();
  const [amount, setAmount] = useState(toText(state.amount_cents ?? 5000));
  const [trigger, setTrigger] = useState(String(state.trigger_credits ?? 500));
  const [cap, setCap] = useState(String((state.monthly_cap_cents ?? 20000) / 100));
  const [agreed, setAgreed] = useState(false);

  const cents = toCents(amount);
  const choice = reloadChoice(trigger, cap);
  // Asking for a price is how the server checks the settings and gives the
  // words to agree to. The price itself is not bought.
  const { quote, fresh, error, isError } = useQuote(choice ? cents : null, choice);

  const save = useMutation({
    mutationFn: () =>
      saveAutoReload({ ...choice!, amount_cents: cents!, consent_version: quote!.consent_version! }),
    onSuccess: () => {
      refreshBilling();
      toast({ title: "Auto-reload is on" });
      onDone();
    },
  });
  // A failed save belongs to the settings it was for.
  const { reset } = save;
  useEffect(() => {
    setAgreed(false);
    reset();
  }, [amount, trigger, cap, reset]);
  const problem =
    cents === null
      ? "Enter the amount in dollars and cents, like 49.99."
      : !choice
        ? "Enter both a level and a monthly limit."
        : isError
          ? (error as Error).message
          : save.isError
            ? save.error.message
            : null;

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (fresh && agreed && !save.isPending) save.mutate();
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="reload-amount" className="text-xs text-muted-foreground">
          Recharge amount ($, before tax)
        </Label>
        <Input
          id="reload-amount"
          inputMode="decimal"
          maxLength={12}
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
        />
      </div>
      <AutoReloadFields
        trigger={trigger}
        cap={cap}
        onTrigger={setTrigger}
        onCap={setCap}
        consentText={fresh ? quote?.consent_text ?? null : null}
        agreed={agreed}
        onAgreed={setAgreed}
        error={problem}
      />
      <DialogFooter className="gap-2 sm:gap-0">
        <Button type="button" variant="ghost" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={!fresh || !agreed || save.isPending}>
          {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {state.enabled ? "Save" : "Turn on"}
        </Button>
      </DialogFooter>
    </form>
  );
}
