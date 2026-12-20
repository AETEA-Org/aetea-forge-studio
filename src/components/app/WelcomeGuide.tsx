import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { X } from "lucide-react";
import { usePayg } from "@/hooks/useRecharges";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

const CONFETTI_DURATION_MS = 1_200;
const NOTE_REVEAL_DELAY_MS = 220;
const CONFETTI_PIECE_COUNT = 144;
const CONFETTI_COLORS = [
  "#3091ff",
  "#65c7ff",
  "#3b82f6",
  "#3091ff",
  "#4de3b0",
  "#2dd4bf",
  "#4de3b0",
  "#8f7cff",
  "#b794f6",
  "#7c5cff",
  "#8f7cff",
  "#ffffff",
  "#ffcf4a",
  "#ff6b8a",
];

function seeded(index: number, factor: number, modulus: number) {
  return ((index * factor) % modulus) / modulus;
}

function HolidayConfetti() {
  const pieces = useMemo(() => Array.from({ length: CONFETTI_PIECE_COUNT }, (_, index) => {
    const angle = (index / CONFETTI_PIECE_COUNT) * Math.PI * 2 + seeded(index, 17, 31) * 0.45;
    const spread = seeded(index, 29, 47);
    const distance = 12 + Math.pow(spread, 1.7) * 39;
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance - 8;
    const size = (4 + Math.round(seeded(index, 13, 19) * 3)) * 1.5;
    const halfSize = size / 2;

    return {
      id: index,
      style: {
        "--confetti-x": `${x.toFixed(1)}vw`,
        "--confetti-y": `${y.toFixed(1)}vh`,
        "--confetti-final-y": `${(y + 20 + seeded(index, 31, 37) * 15).toFixed(1)}vh`,
        "--confetti-rotation": `${Math.round(360 + seeded(index, 37, 43) * 720)}deg`,
        "--confetti-delay": `${Math.round(seeded(index, 11, 23) * 100)}ms`,
        "--confetti-duration": `${Math.round(900 + seeded(index, 41, 53) * 250)}ms`,
        width: 0,
        height: 0,
        borderLeft: `${halfSize}px solid transparent`,
        borderRight: `${halfSize}px solid transparent`,
        borderBottom: `${size}px solid ${CONFETTI_COLORS[index % CONFETTI_COLORS.length]}`,
        filter: "drop-shadow(0 0 4px rgba(255,255,255,0.35))",
      } as CSSProperties,
    };
  }), []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[110] overflow-hidden"
    >
      {pieces.map((piece) => (
        <span
          key={piece.id}
          className="welcome-confetti-piece absolute left-1/2 top-1/2"
          style={piece.style}
        />
      ))}
    </div>
  );
}

interface WelcomeGuideProps {
  open: boolean;
  onClose: () => void;
}

export function WelcomeGuide({ open, onClose }: WelcomeGuideProps) {
  const payg = usePayg();
  const [showConfetti, setShowConfetti] = useState(false);
  const [showDialog, setShowDialog] = useState(false);

  useEffect(() => {
    if (!open) {
      setShowConfetti(false);
      setShowDialog(false);
      return;
    }

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      setShowConfetti(false);
      setShowDialog(true);
      return;
    }

    setShowDialog(false);
    setShowConfetti(true);
    const revealTimer = window.setTimeout(() => {
      setShowDialog(true);
    }, NOTE_REVEAL_DELAY_MS);
    const confettiTimer = window.setTimeout(() => {
      setShowConfetti(false);
    }, CONFETTI_DURATION_MS);

    return () => {
      window.clearTimeout(revealTimer);
      window.clearTimeout(confettiTimer);
    };
  }, [open]);

  return (
    <>
      {showConfetti && <HolidayConfetti />}
      <Dialog open={open && showDialog} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent
        hideCloseButton
        overlayClassName="bg-transparent bg-gradient-to-b from-black/90 to-black/80"
        onEscapeKeyDown={(event) => event.preventDefault()}
        onPointerDownOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        className="welcome-guide-reveal welcome-guide-scrollbar !left-[calc(50%+1rem)] z-[100] max-h-[78vh] min-w-[230px] w-[64vw] max-w-[640px] justify-items-center overflow-y-auto rounded-2xl border border-primary/40 bg-background/95 p-[clamp(1rem,2vw,1.25rem)] shadow-[0_0_42px_rgba(48,145,255,0.28)] backdrop-blur-xl sm:!left-1/2 sm:min-w-[260px] sm:w-[70vw] sm:max-h-[90vh] md:overflow-y-visible"
      >
        <DialogClose
          aria-label="Close welcome guide"
          className="absolute right-1 top-1 rounded-full border border-border/70 p-1 text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:right-3 sm:top-3"
        >
          <X className="h-3 w-3" />
        </DialogClose>

        <header className="w-full text-center">
          <DialogTitle className="font-display text-[clamp(2.5rem,7vw,3rem)] font-bold leading-[0.88] tracking-tight">
            Let’s get started!
          </DialogTitle>
        </header>

        <DialogDescription
          asChild
          className="mx-auto mt-[clamp(0.375rem,1vw,0.5rem)] w-full max-w-[520px] space-y-2.5 break-normal hyphens-none text-center [overflow-wrap:normal] text-[9.5px] leading-4 text-foreground/85 sm:space-y-3 sm:text-[0.75rem] sm:leading-4 [&_strong]:font-bold [&_strong]:text-foreground"
        >
          <div>
            <p>
              <strong>Enjoy 1,000 free credits with 7 days of access to selected AETEA features.</strong>
            </p>
            <p>
              Upload or type your brief. Use <strong>Brainstorm</strong> to develop ideas, create
              specific deliverables, and refine your work through chat.
            </p>
            <p>
              To unlock <strong>Campaign</strong> and its capabilities across research, strategy,
              creative, and asset development, {payg ? "add credits" : "select a subscription plan"} under
              Settings &gt; Billing (see arrow).
            </p>
            <p>Hover over any element to see what it does.</p>
            <p>Happy exploring!</p>
          </div>
        </DialogDescription>
      </DialogContent>
      </Dialog>
    </>
  );
}
