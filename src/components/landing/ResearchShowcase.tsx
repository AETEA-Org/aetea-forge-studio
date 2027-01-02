import { useEffect, useRef, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { Maximize, Minimize, Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const titles = ["Market & Category", "Audience & Culture", "Competitors & Positioning", "SWOT Analysis", "Sources"];
const motionQuery = "(prefers-reduced-motion: reduce)";
const slideOptions = { loop: true, duration: 26, breakpoints: { [motionQuery]: { duration: 0 } } };
const control = "grid size-10 place-items-center rounded-full hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-current";

function useSlides(playing: boolean) {
  const [index, setIndex] = useState(0);
  const [viewport, api] = useEmblaCarousel({
    ...slideOptions,
  });

  useEffect(() => {
    if (!api) return;
    const select = () => setIndex(api.selectedScrollSnap());
    api.on("select", select);
    return () => { api.off("select", select); };
  }, [api]);

  useEffect(() => {
    if (!api || !playing) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) api.scrollNext();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [api, playing, index]);

  return { viewport, index };
}

function Screenshot({ position }: { position: number }) {
  return (
    <img
      src={`/research-preview/${position + 1}-small.webp`}
      alt={`Custom Sneakers launch research: ${titles[position]}`}
      className="size-full object-contain"
      decoding="async"
      draggable={false}
    />
  );
}

const secondsPerSlide = 5;
const length = titles.length * secondsPerSlide;
const timestamp = (seconds: number) => "0:" + String(Math.floor(seconds)).padStart(2, "0");

function ResearchViewer({ startIndex }: { startIndex: number }) {
  const player = useRef<HTMLVideoElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [elapsed, setElapsed] = useState(startIndex * secondsPerSlide);
  const index = Math.min(titles.length - 1, Math.floor(elapsed / secondsPerSlide));

  useEffect(() => {
    const update = () => setFullscreen(document.fullscreenElement === frame.current);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);

  function seek(seconds: number) {
    player.current!.currentTime = seconds;
    setElapsed(seconds);
  }

  function move(step: number) {
    seek(((index + step + titles.length) % titles.length) * secondsPerSlide);
  }

  function togglePlayback() {
    const video = player.current!;
    if (video.paused) void video.play().catch(() => setPlaying(false));
    else video.pause();
  }

  function toggleFullscreen() {
    if (fullscreen) return document.exitFullscreen();
    if (document.fullscreenEnabled) return frame.current?.requestFullscreen();
    const video = player.current as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
    video.webkitEnterFullscreen?.();
  }

  return (
    <DialogContent hideCloseButton aria-describedby={undefined}
      overlayClassName="bg-black/[0.94]"
      className="landing-media block w-[96vw] max-w-[min(1600px,calc((100dvh-6rem)*1.62))] rounded-[11px] border-0 [--frame-blue:#4088ff] bg-[var(--frame-blue)] p-[3px] text-white shadow-[0_0_16px_rgba(38,118,255,0.45)] sm:rounded-[15px]"
      onKeyDown={(event) => {
        if (event.target instanceof HTMLInputElement) return;
        if (["ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"].includes(event.key)) {
          event.preventDefault();
          move(["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : -1);
        }
      }}>
      <DialogTitle className="sr-only">Research slideshow</DialogTitle>
      <div ref={frame} className="relative flex flex-col rounded-lg bg-[#060d1c] sm:rounded-xl fullscreen:rounded-none">
        <DialogClose className="group absolute right-0.5 top-0.5 z-10 grid size-10 place-items-center rounded-full text-white focus-visible:outline focus-visible:outline-white sm:right-1 sm:top-1" aria-label="Close slideshow">
          <span className="grid size-6 place-items-center rounded-full border border-current bg-black/90 text-[color:var(--frame-blue)] transition-colors group-hover:text-white group-focus-visible:text-white sm:size-7">
            <X className="size-3.5 sm:size-4" />
          </span>
        </DialogClose>
        <div className={fullscreen ? "relative min-h-0 flex-1 bg-black" : "relative aspect-[60/37] overflow-hidden rounded-t-lg bg-black sm:rounded-t-xl"}>
          <video
            ref={player}
            className="absolute inset-0 size-full object-contain"
            aria-label="Custom Sneakers research slideshow"
            src="/research-preview/research.mp4"
            controlsList="nodownload"
            draggable={false}
            poster={`/research-preview/${startIndex + 1}-small.webp`}
            autoPlay muted loop playsInline
            onLoadedMetadata={() => seek(startIndex * secondsPerSlide)}
            onTimeUpdate={(event) => setElapsed(event.currentTarget.currentTime)}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onClick={togglePlayback}
          />
        </div>
        <div className={`flex items-center gap-1 bg-[#092b68] px-1 py-1 font-medium text-white sm:gap-2 sm:px-3 ${
          fullscreen ? "" : "-mx-[3px] -mb-[3px] rounded-b-[11px] border-x-[3px] border-b-[3px] border-[#092b68] sm:rounded-b-[15px]"
        }`}>
          <button className={control} aria-label={playing ? "Pause slideshow" : "Resume slideshow"} onClick={togglePlayback}>
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <button className={control + " hidden sm:grid"} aria-label="Previous slide" onClick={() => move(-1)}><SkipBack size={16} /></button>
          <span className="text-xs tabular-nums">{timestamp(elapsed)}</span>
          <input type="range" min={0} max={length} step={0.05} value={elapsed}
            aria-label="Seek research video" aria-valuetext={timestamp(elapsed)}
            className="banner-slider h-8 min-w-0 flex-1 !text-inherit"
            style={{ backgroundSize: `${100 * elapsed / length}% 2px, 100% 2px` }}
            onChange={(event) => seek(event.currentTarget.valueAsNumber)} />
          <span className="text-xs tabular-nums">{timestamp(length)}</span>
          <button className={control + " hidden sm:grid"} aria-label="Next slide" onClick={() => move(1)}><SkipForward size={16} /></button>
          <button className={control} aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"} onClick={toggleFullscreen}>
            {fullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
          </button>
        </div>
      </div>
    </DialogContent>
  );
}

export function ResearchShowcase() {
  const card = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const { viewport, index } = useSlides(visible && !open);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setLoaded(true);
      setVisible(entry.isIntersecting && !window.matchMedia(motionQuery).matches);
    });
    observer.observe(card.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={card} className="mx-auto w-full min-w-0 max-w-xl">
      <Dialog open={open} onOpenChange={setOpen}>
        <div className="relative rounded-xl bg-primary p-[1.25%]">
          <div ref={viewport} className="overflow-hidden rounded-lg bg-[#080808]">
            <div className="flex touch-pan-y">
              {titles.map((title, position) => (
                <div key={title} className="aspect-[1.62] min-w-0 flex-[0_0_100%]" aria-hidden={position !== index}>
                  {loaded && <Screenshot position={position} />}
                </div>
              ))}
            </div>
          </div>
          <DialogTrigger asChild>
            <button aria-label="Play research slideshow"
              className="absolute left-1/2 top-1/2 grid w-[16%] aspect-square -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/30 text-white transition-colors hover:bg-white/50 focus-visible:ring-2 focus-visible:ring-white">
              <Play className="ml-[5%] size-[43%] fill-current" strokeWidth={1} />
            </button>
          </DialogTrigger>
        </div>
        <p className="mt-4 flex min-h-14 items-center justify-center rounded-xl bg-[#001f54] px-3 py-3 text-center font-display text-lg font-medium text-white sm:mt-6 sm:min-h-[68px] sm:text-2xl">
          {titles[index]}
        </p>
        {open && <ResearchViewer startIndex={index} />}
      </Dialog>
    </div>
  );
}
