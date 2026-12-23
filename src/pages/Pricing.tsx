import { useNavigate } from "react-router-dom";
import { Footer } from "@/components/landing/Footer";
import { Navbar } from "@/components/landing/Navbar";
import { PricingAdvisory } from "@/components/landing/pricing/PricingAdvisory";
import { PricingCreditsTable } from "@/components/landing/pricing/PricingCreditsTable";
import { PricingFaq } from "@/components/landing/pricing/PricingFaq";
import { PricingPackageVariantsNote } from "@/components/landing/pricing/PricingPackageVariantsNote";
import { PricingRules } from "@/components/landing/pricing/PricingRules";
import { RechargePricing } from "@/components/landing/pricing/RechargePricing";
import { CREDIT_ACTIONS, VARIABLE_ACTIONS_NOTE } from "@/components/landing/pricing/pricingData";
import {
  PAYG_BUILD,
  RECHARGE_FAQS,
  RECHARGE_RULES,
  RECHARGE_TERMS,
  RECHARGE_VARIANTS_NOTE,
} from "@/components/landing/pricing/rechargeTerms";
import { useAuth } from "@/hooks/useAuth";
import { usePricing } from "@/hooks/useRecharges";
import { PRICING_PAGE } from "@/seo/pages";
import { usePageMetadata } from "@/seo/usePageMetadata";
import PlansPricing from "./PlansPricing";

/** /pricing: recharges in a build made for them, otherwise the plans. */
export default function Pricing() {
  return PAYG_BUILD ? <RechargePricingPage /> : <PlansPricing />;
}

function RechargePricingPage() {
  usePageMetadata(PRICING_PAGE);
  const { user } = useAuth();
  const navigate = useNavigate();
  const live = usePricing().data;

  // Straight to the dialog in Billing, with these choices made. Signing in
  // first keeps them: the address carries them, not this tab's memory.
  const add = (cents: number, autoReload: boolean) => {
    const target = `/app/settings?tab=billing&open=add&amount=${cents / 100}${autoReload ? "&auto=1" : ""}`;
    navigate(user ? target : `/auth?next=${encodeURIComponent(target)}`);
  };

  return (
    <div className="min-h-screen bg-background dark">
      <Navbar />
      <main className="flex flex-col gap-[50px] md:gap-[74px]">
        <RechargePricing terms={live?.enabled ? live : RECHARGE_TERMS} onAdd={add} />
        <PricingPackageVariantsNote note={RECHARGE_VARIANTS_NOTE} />
        <PricingCreditsTable rows={CREDIT_ACTIONS} variableNote={VARIABLE_ACTIONS_NOTE} />
        <PricingRules rules={RECHARGE_RULES} />
        <PricingAdvisory />
        <PricingFaq items={RECHARGE_FAQS} />
      </main>
      <Footer />
    </div>
  );
}
