import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** When to recharge, the most it may charge in a month, and agreeing to it. */
export function AutoReloadFields({
  trigger,
  cap,
  onTrigger,
  onCap,
  consentText,
  agreed,
  onAgreed,
  error,
}: {
  trigger: string;
  cap: string;
  onTrigger: (value: string) => void;
  onCap: (value: string) => void;
  /** The server's wording for these exact settings, or null until it has one. */
  consentText: string | null;
  agreed: boolean;
  onAgreed: (value: boolean) => void;
  error?: string | null;
}) {
  const digits = (value: string) => value.replace(/\D/g, "").slice(0, 7);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="reload-trigger" className="text-xs text-muted-foreground">
            When below (credits)
          </Label>
          <Input
            id="reload-trigger"
            inputMode="numeric"
            value={trigger}
            onChange={(event) => onTrigger(digits(event.target.value))}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reload-cap" className="text-xs text-muted-foreground">
            Monthly limit ($, before tax)
          </Label>
          <Input
            id="reload-cap"
            inputMode="numeric"
            value={cap}
            onChange={(event) => onCap(digits(event.target.value))}
          />
        </div>
      </div>
      {error && (
        <p role="alert" className="text-xs text-red-400">
          {error}
        </p>
      )}
      {consentText && !error && (
        <div className="flex items-start gap-2.5">
          <Checkbox
            id="reload-consent"
            checked={agreed}
            onCheckedChange={(value) => onAgreed(value === true)}
            // The theme's radius turns a box this small into a circle, which reads
            // as a radio button.
            className="mt-0.5 rounded-[4px]"
          />
          <Label htmlFor="reload-consent" className="text-xs font-normal leading-relaxed text-muted-foreground">
            {consentText}
          </Label>
        </div>
      )}
    </div>
  );
}

/** The two fields as the API wants them, or null while either is empty. */
export function reloadChoice(trigger: string, cap: string) {
  if (!Number(trigger) || !Number(cap)) return null;
  return { trigger_credits: Number(trigger), monthly_cap_cents: Number(cap) * 100 };
}
