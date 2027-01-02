import { Navbar } from "@/components/landing/Navbar";
import { HeroSection } from "@/components/landing/HeroSection";
import { VideoBanner } from "@/components/landing/VideoBanner";
import { WhatAeteaIs } from "@/components/landing/WhatAeteaIs";
import { CreateLaunchGrow } from "@/components/landing/CreateLaunchGrow";
import { ServicesGrid } from "@/components/landing/ServicesGrid";
import { WhoItsFor } from "@/components/landing/WhoItsFor";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { AeteaAlly } from "@/components/landing/AeteaAlly";
import { TrustSafety } from "@/components/landing/TrustSafety";
import { FinalCTA } from "@/components/landing/FinalCTA";
import { Footer } from "@/components/landing/Footer";
import { HOME_PAGE } from "@/seo/pages";
import { usePageMetadata } from "@/seo/usePageMetadata";
import type { SyntheticEvent } from "react";

function preventMediaSave(event: SyntheticEvent) {
  if (event.target instanceof Element && event.target.closest("img, video")) {
    event.preventDefault();
  }
}

export default function Landing() {
  usePageMetadata(HOME_PAGE);

  return (
    <div className="landing-media min-h-screen bg-background dark"
      onContextMenuCapture={preventMediaSave} onDragStartCapture={preventMediaSave}>
      <Navbar />
      <main>
        <HeroSection />
        <VideoBanner />
        <WhatAeteaIs />
        <CreateLaunchGrow />
        <ServicesGrid />
        <WhoItsFor />
        <HowItWorks />
        <AeteaAlly />
        <TrustSafety />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  );
}
