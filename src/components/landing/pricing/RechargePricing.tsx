import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { PRICING_BODY, PRICING_DISCLAIMER, PRICING_PAGE_TITLE } from "./pricingStyles";
import { creditsForRecharge, dollars, tierFor, tierLabel, type RechargeTerms } from "./rechargeTerms";

const MAX_ON_SLIDER = 100_000;
const STEP = 500;

/**
 * What a recharge becomes, and the five bonus levels (AETEA-AI#174).
 *
 * Takes the place of the plan cards. The slider is an illustration: the
 * purchase itself is priced again by the server, in the app.
 */
export function RechargePricing({
  terms,
  onAdd,
}: {
  terms: RechargeTerms;
  onAdd: (cents: number, autoReload: boolean) => void;
}) {
  const [cents, setCents] = useState(10_000);
  const [autoReload, setAutoReload] = useState(false);
  const current = tierFor(terms, cents);
  const manual = creditsForRecharge(terms, cents);
  const withAuto = creditsForRecharge(terms, cents, true);

  return (
    <section className="relative overflow-hidden pt-28 md:pt-36">
      <div className="mx-auto grid w-full max-w-[1100px] gap-10 px-6 lg:grid-cols-[1fr_1.25fr] lg:items-start xl:px-0">
        <div>
          <h1 className={`${PRICING_PAGE_TITLE} text-white`}>Pay for what you use</h1>
          <p className={`mb-8 mt-5 ${PRICING_BODY}`}>
            Add credits when you need them. The more you recharge, the bigger the bonus. No subscription required.
            Enable auto-reload for an extra {terms.auto_reload_bonus_pct}% bonus, with a monthly spending limit you
            control.
          </p>

          <div className="flex items-baseline justify-between gap-3">
            <span className="font-price text-4xl leading-none tabular-nums">{dollars(cents)}</span>
            <span className="text-sm text-muted-foreground">+ tax</span>
          </div>
          <Slider
            className="my-5"
            min={terms.tiers[0].from_cents}
            max={MAX_ON_SLIDER}
            step={STEP}
            value={[cents]}
            onValueChange={([value]) => setCents(value)}
            aria-label="Recharge amount"
            aria-valuetext={dollars(cents)}
          />
          <dl className="border-t border-border pt-2.5 text-sm">
            {/* $1 buys 100 credits, so cents and purchased credits are the same number. */}
            <Line label="Purchased credits" value={cents.toLocaleString("en-US")} />
            <Line label={`Bonus credits (${current.bonus_pct}%)`} value={(manual - cents).toLocaleString("en-US")} />
            <Line
              label={`Auto-reload bonus credits (${terms.auto_reload_bonus_pct}%)`}
              value={`+${(withAuto - manual).toLocaleString("en-US")}`}
              good
            />
          </dl>
          <div className="flex items-center gap-2.5 pb-3.5 pt-1.5">
            <Checkbox
              id="pricing-auto-reload"
              checked={autoReload}
              onCheckedChange={(value) => setAutoReload(value === true)}
            />
            <Label htmlFor="pricing-auto-reload" className="cursor-pointer font-normal">
              Enable auto-reload
            </Label>
          </div>
          <dl aria-live="polite" className="flex items-baseline justify-between gap-4 border-t border-border pt-3">
            <dt className="text-sm font-semibold">Total credits</dt>
            <dd className={cn("font-price text-xl tabular-nums", autoReload && "text-emerald-500")}>
              {(autoReload ? withAuto : manual).toLocaleString("en-US")}
            </dd>
          </dl>
          <Button type="button" className="mt-4 h-11 w-full" onClick={() => onAdd(cents, autoReload)}>
            Add credits
          </Button>
          <p className={`mt-3 ${PRICING_DISCLAIMER}`}>
            New accounts start with 1,000 free credits, valid for 7 days. Purchased and bonus credits are valid for 30
            days from each recharge.
          </p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#1a1a1a] lg:mt-2">
          <table className="w-full table-fixed text-center text-sm text-white">
            <thead>
              <tr className="text-primary">
                <th scope="col" className="w-[44%] px-2 py-4 font-normal">
                  Recharge
                </th>
                <th scope="col" className="px-2 py-4 font-normal">
                  Bonus
                </th>
                <th scope="col" className="px-2 py-4 font-normal">
                  With auto-reload
                </th>
              </tr>
            </thead>
            <tbody>
              {terms.tiers.map((tier, index) => (
                <tr
                  key={tier.from_cents}
                  className={cn(
                    "border-t border-black/60 transition-colors",
                    tier === current && "bg-primary/[0.14]",
                  )}
                >
                  <th scope="row" className="px-2 py-5 font-normal">
                    {tierLabel(terms, index)}
                  </th>
                  <td className="px-2 py-5">{tier.bonus_pct}%</td>
                  <td className="px-2 py-5">{tier.bonus_pct + terms.auto_reload_bonus_pct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function Line({ label, value, good }: { label: string; value: string; good?: boolean }) {
  return (
    <div className="flex justify-between gap-4 py-1.5">
      <dt>{label}</dt>
      <dd className={cn("tabular-nums", good && "text-emerald-500")}>{value}</dd>
    </div>
  );
}
