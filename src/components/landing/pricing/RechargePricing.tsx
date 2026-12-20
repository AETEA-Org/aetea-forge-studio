import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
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
export function RechargePricing({ terms, onAdd }: { terms: RechargeTerms; onAdd: (cents: number) => void }) {
  const [cents, setCents] = useState(10_000);
  const labelId = useId();
  const current = tierFor(terms, cents);
  const manual = creditsForRecharge(terms, cents);
  const auto = creditsForRecharge(terms, cents, true);

  return (
    <section className="relative overflow-hidden pt-28 md:pt-36">
      <div className="mx-auto grid w-full max-w-[1100px] gap-10 px-6 lg:grid-cols-[1fr_1.25fr] lg:items-start xl:px-0">
        <div>
          <h1 className={`${PRICING_PAGE_TITLE} text-white`}>Pay for what you use</h1>
          <p className={`mb-8 mt-5 ${PRICING_BODY}`}>
            Add credits when you need them. The more you add at once, the bigger the bonus. No subscription, nothing
            to cancel.
          </p>

          <div className="flex items-baseline justify-between gap-3">
            <span id={labelId} className="sr-only">
              Recharge amount
            </span>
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
            aria-labelledby={labelId}
          />
          <dl aria-live="polite">
            <div className="flex items-baseline justify-between gap-4 py-2.5">
              <dt className="text-sm">Credits</dt>
              <dd className="font-price text-xl tabular-nums">{manual.toLocaleString("en-US")}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-t border-border py-2.5">
              <dt className="text-sm">With auto-reload</dt>
              <dd className="font-price text-xl tabular-nums text-emerald-500">{auto.toLocaleString("en-US")}</dd>
            </div>
          </dl>
          <Button type="button" className="mt-4 h-11 w-full" onClick={() => onAdd(cents)}>
            Add credits
          </Button>
          <p className={`mt-3 ${PRICING_DISCLAIMER}`}>
            New accounts start with 1,000 free credits for 7 days. Bought and bonus credits last 30 days.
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
