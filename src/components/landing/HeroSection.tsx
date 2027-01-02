import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PAYG_BUILD } from "@/components/landing/pricing/rechargeTerms";
import heroLogo from "@/assets/aetea-logo.jpeg";

const heroButton = "group h-14 w-full rounded-full px-8 text-base font-medium transition-all duration-300 hover:scale-105";
const heroArrow = "ml-2 h-4 w-4 transition-transform group-hover:translate-x-1";

export function HeroSection() {
  const demoUrl = import.meta.env.VITE_DEMO_BOOKING_URL;
  return (
    <section className="relative min-h-screen flex flex-col items-center overflow-hidden before:grow before:basis-32 md:before:basis-40">
      {/* Pure black background for top section where logo sits */}
      <div className="absolute inset-0 bg-black" />
      
      {/* Futuristic gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-b from-black via-black/90 to-background" />
      
      {/* Animated grid lines - futuristic touch */}
      <div className="absolute inset-0 opacity-[0.03]" style={{
        backgroundImage: `linear-gradient(hsl(220 100% 60% / 0.3) 1px, transparent 1px),
                          linear-gradient(90deg, hsl(220 100% 60% / 0.3) 1px, transparent 1px)`,
        backgroundSize: '60px 60px'
      }} />
      
      {/* Gradient orbs - more subtle */}
      <div className="absolute top-1/3 left-1/4 w-[500px] h-[500px] bg-primary/15 rounded-full blur-[180px] animate-glow-pulse" />
      <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-primary/10 rounded-full blur-[150px] animate-glow-pulse" style={{ animationDelay: '1.5s' }} />

      <div className="container relative z-10 px-6 lg:px-12 flex justify-center">
        <div className="max-w-[1100px] w-full flex flex-col items-center text-center">
          {/* Logo — cropped wordmark (~prev 683×253 proportions) */}
          <div
            className="w-[800px] max-w-full mx-auto mb-2 opacity-0 animate-fade-in flex justify-center"
            style={{ animationDelay: '0.1s' }}
          >
            <img
              src={heroLogo}
              alt="AETEA logo"
              className="w-full h-auto object-contain"
              style={{ aspectRatio: '1350 / 405' }}
            />
          </div>

          {/* Headline */}
          <h1
            className="font-display font-bold tracking-tight leading-[0.95] mb-5 opacity-0 animate-fade-in"
            style={{ fontSize: 'clamp(2.25rem, 5.5vw, 64px)', animationDelay: '0.2s' }}
          >
            <span className="text-foreground">Intelligence at work</span>
          </h1>

          {/* Subline */}
          <p
            className="text-lg sm:text-xl md:text-2xl text-foreground/70 max-w-2xl leading-relaxed mb-5 opacity-0 animate-fade-in mx-auto"
            style={{ animationDelay: '0.3s' }}
          >
            From brief to market. From response to what follows
          </p>

          {/* Body */}
          <p
            className="text-base sm:text-lg text-foreground/60 max-w-2xl leading-[1.75] mb-10 opacity-0 animate-fade-in mx-auto"
            style={{ animationDelay: '0.4s' }}
          >
            AETEA is an intelligence at work across research, strategy, creative, assets, channel deployment, and performance analysis{PAYG_BUILD ? ". Pay as you use." : ", available by subscription."}
          </p>

          {/* CTAs */}
          <div
            className="grid w-max grid-cols-1 sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none gap-4 opacity-0 animate-fade-in"
            style={{ animationDelay: '0.6s' }}
          >
            <Button asChild size="lg" className={`${heroButton} bg-foreground text-background hover:bg-foreground/90`}>
              <Link to="/auth">
                Start a brief
                <ArrowRight className={heroArrow} />
              </Link>
            </Button>
            {demoUrl && (
              <div className="group relative">
                <Button asChild size="lg" variant="outline"
                  className={`${heroButton} border-foreground/30 text-foreground hover:border-foreground/60 hover:bg-foreground/10`}>
                  <a href={demoUrl} target="_blank" rel="noopener noreferrer" aria-describedby="demo-hint">
                    Book a demo
                    <ArrowRight className={heroArrow} />
                  </a>
                </Button>
                <span id="demo-hint" role="tooltip"
                  className="pointer-events-none absolute top-full left-1/2 mt-3 w-max max-w-[85vw] -translate-x-1/2 rounded-full border border-foreground/60 px-2.5 py-0.5 text-[9px] tracking-[0.14em] text-foreground opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
                  EXPLORE AETEA IN A LIVE DEMONSTRATION
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Match the banner's top padding to center the indicator across the full gap. */}
      <div className="relative flex grow basis-40 items-center pt-6 md:basis-48 md:pt-10 opacity-0 animate-fade-in" style={{ animationDelay: '0.9s' }}>
        <div className="w-6 h-10 rounded-full border border-foreground/20 flex items-start justify-center p-2">
          <div className="w-1 h-2 rounded-full bg-foreground/40 animate-bounce" />
        </div>
      </div>
    </section>
  );
}
