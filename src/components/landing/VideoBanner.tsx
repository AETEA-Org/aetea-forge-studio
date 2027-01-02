import { useCallback, useEffect, useRef, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { Maximize, Minimize, Pause, Play, Volume2, VolumeX } from "lucide-react";
import "./VideoBanner.css";

const clips = [
  { name: "Dad", file: "dad-balanced" },
  { name: "Pay as you use", file: "pay-as-you-use" },
  { name: "Mom", file: "mom" },
];

// Two playlist positions share the same video and navigation dot.
const sequence = [0, 1, 2, 1];

// Even metadata preloading can fetch large ranges. Attach sources only on
// demand and keep them attached so scrolling away preserves playback position.
function prepareClip(video: HTMLVideoElement, position: number) {
  if (video.hasAttribute("src")) return;
  const folder = window.matchMedia("(max-width: 767px)").matches ? "mobile/" : "";
  video.src = `/banner/${folder}${clips[sequence[position]].file}.mp4`;
}

const control = "grid size-9 shrink-0 place-items-center rounded-full text-white hover:bg-white/15 focus-visible:outline focus-visible:outline-white sm:size-11";
const time = (seconds: number) =>
  Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");

export function VideoBanner() {
  const frame = useRef<HTMLDivElement>(null);
  const videos = useRef<HTMLVideoElement[]>([]);
  const [viewport, carousel] = useEmblaCarousel({
    loop: true,
    duration: 22,
    breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } },
  });
  const [index, setIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const [volume, setVolume] = useState(1);
  const [volumeOpen, setVolumeOpen] = useState(false);
  const volumeTimer = useRef<number>();
  const soundControls = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [showPosters, setShowPosters] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const hideTimer = useRef<number>();

  function showVolume(temporary: boolean) {
    window.clearTimeout(volumeTimer.current);
    setVolumeOpen(true);
    if (temporary) {
      volumeTimer.current = window.setTimeout(() => setVolumeOpen(false), 3000);
    }
  }

  useEffect(() => {
    if (!volumeOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!soundControls.current?.contains(event.target as Node)) setVolumeOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      window.clearTimeout(volumeTimer.current);
    };
  }, [volumeOpen]);

  const revealControls = useCallback(() => {
    window.clearTimeout(hideTimer.current);
    setControlsVisible(true);
    if (visible && !paused) {
      hideTimer.current = window.setTimeout(() => setControlsVisible(false), 3000);
    }
  }, [visible, paused]);

  useEffect(() => {
    revealControls();
    return () => window.clearTimeout(hideTimer.current);
  }, [revealControls]);

  useEffect(() => {
    if (!carousel) return;
    const select = () => setIndex(carousel.selectedScrollSnap());
    carousel.on("select", select);
    return () => { carousel.off("select", select); };
  }, [carousel]);

  useEffect(() => {
    let inView = false;
    const update = () => setVisible(inView && !document.hidden);
    const resize = () => setFullscreen(document.fullscreenElement === frame.current);
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setShowPosters(true);
      inView = entry.intersectionRatio >= 0.25;
      update();
    }, { threshold: [0, 0.25] });
    observer.observe(frame.current!);
    document.addEventListener("visibilitychange", update);
    document.addEventListener("fullscreenchange", resize);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      document.removeEventListener("fullscreenchange", resize);
    };
  }, []);

  useEffect(() => {
    const video = videos.current[index];
    video.currentTime = 0;
    setElapsed(0);
    setDuration(video.duration || 0);
  }, [index]);

  useEffect(() => {
    const video = videos.current[index];
    video.volume = volume;
    video.muted = muted;
  }, [index, volume, muted]);

  useEffect(() => {
    const video = videos.current[index];
    if (!visible) return;
    prepareClip(video, index);
    if (paused) return;
    let cancelled = false;
    video.play().catch(() => {
      if (!cancelled) setPaused(true);
    });
    return () => {
      cancelled = true;
      video.pause();
    };
  }, [visible, paused, index]);

  function sound(level: number) {
    const video = videos.current[index];
    if (level > 0) {
      video.volume = level;
      setVolume(level);
    }
    video.muted = level === 0;
    setMuted(video.muted);
  }

  async function toggleFullscreen() {
    if (document.fullscreenElement) return document.exitFullscreen();
    if (frame.current?.requestFullscreen && document.fullscreenEnabled) {
      return frame.current.requestFullscreen();
    }
    const video = videos.current[index] as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
    video.webkitEnterFullscreen?.();
  }

  return (
    <section aria-label="AETEA videos" className="bg-black pt-6 md:pt-10">
      <div className="container px-6 lg:px-12">
        <div ref={frame}
          onPointerEnter={revealControls}
          onPointerMove={revealControls}
          onPointerDown={revealControls}
          onFocus={revealControls}
          onKeyDown={revealControls}
          className="relative mx-auto aspect-video max-w-4xl overflow-hidden rounded-xl bg-black md:rounded-2xl [@media(orientation:landscape)_and_(max-height:600px)]:max-w-[calc((100svh-6rem)*16/9)] fullscreen:!max-w-none fullscreen:rounded-none">
          <div ref={viewport} className="h-full overflow-hidden">
            <div className="flex h-full touch-pan-y cursor-grab active:cursor-grabbing">
              {sequence.map((id, position) => (
                <video
                  key={position}
                  ref={(element) => { if (element) videos.current[position] = element; }}
                  aria-label={clips[id].name}
                  aria-hidden={position !== index}
                  className="mr-4 h-full min-w-0 flex-[0_0_100%] rounded-xl object-contain md:mr-6 md:rounded-2xl"
                  poster={showPosters ? `/banner/${clips[id].file}.webp` : undefined}
                  preload="metadata"
                  controlsList="nodownload"
                  draggable={false}
                  muted={position !== index || muted}
                  playsInline
                  onLoadedMetadata={(event) => {
                    if (position === index) setDuration(event.currentTarget.duration);
                  }}
                  onTimeUpdate={(event) => {
                    if (position !== index) return;
                    const video = event.currentTarget;
                    setElapsed(video.currentTime);
                    if (visible && !video.paused && video.duration - video.currentTime <= 3) {
                      const next = (index + 1) % sequence.length;
                      prepareClip(videos.current[next], next);
                    }
                  }}
                  onEnded={() => { if (position === index) carousel?.scrollNext(); }}
                />
              ))}
            </div>
          </div>
          <div className={`absolute inset-x-0 bottom-0 flex items-center gap-1 bg-gradient-to-t from-black/90 to-transparent pb-1 pl-1 pr-11 pt-3 text-white transition-opacity duration-200 motion-reduce:transition-none sm:gap-2 sm:pb-2 sm:pl-3 sm:pr-16 ${
            controlsVisible ? "opacity-100" : "pointer-events-none opacity-0 has-[:focus-visible]:pointer-events-auto has-[:focus-visible]:opacity-100"
          }`}>
            <button type="button" className={control} aria-label={paused ? "Play video" : "Pause video"}
              onClick={() => setPaused(!paused)}>
              {paused ? <Play size={18} /> : <Pause size={18} />}
            </button>
            <span className="text-[11px] tabular-nums sm:text-xs">{time(elapsed)}</span>
            <input type="range" aria-label="Seek video" min={0} max={duration} step={0.1}
              value={elapsed} aria-valuetext={time(elapsed)}
              className="banner-slider h-8 min-w-0 flex-1"
              style={{ backgroundSize: `${duration ? elapsed / duration * 100 : 0}% 2px, 100% 2px` }}
              onChange={(event) => {
                const target = event.currentTarget.valueAsNumber;
                videos.current[index].currentTime = target;
                setElapsed(target);
              }} />
            <span className="text-[11px] tabular-nums sm:text-xs">{time(duration)}</span>
            <button type="button" className={control} aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
              onClick={toggleFullscreen}>
              {fullscreen ? <Minimize size={17} /> : <Maximize size={17} />}
            </button>
          </div>
          <div ref={soundControls} className="absolute bottom-1 right-1 sm:bottom-2 sm:right-3"
            onPointerEnter={(event) => { if (event.pointerType === "mouse") showVolume(false); }}
            onPointerLeave={(event) => { if (event.pointerType === "mouse") setVolumeOpen(false); }}
            onPointerDown={(event) => { if (event.pointerType !== "mouse") showVolume(false); }}
            onPointerUp={(event) => { if (event.pointerType !== "mouse") showVolume(true); }}
            onFocus={(event) => { if (event.target.matches(":focus-visible")) showVolume(false); }}
            onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setVolumeOpen(false); }}
            onKeyDown={(event) => { if (event.key === "Escape") setVolumeOpen(false); }}>
            <button type="button" className={`${control} bg-black/45 hover:bg-black/65`}
              aria-label={muted ? "Unmute video" : "Mute video"}
              onClick={() => sound(muted ? volume : 0)}>
              {muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
            </button>
            {volumeOpen && (
              <div className="absolute inset-x-0 bottom-full flex justify-center pb-1">
                <input type="range" aria-label="Volume" aria-orientation="vertical" min={0} max={1} step={0.01}
                  className="banner-slider h-12 w-full touch-none sm:h-14"
                  style={{ backgroundSize: `2px ${muted ? 0 : volume * 100}%, 2px 100%` }}
                  value={muted ? 0 : volume} onChange={(event) => sound(event.currentTarget.valueAsNumber)} />
              </div>
            )}
          </div>
        </div>
        <div className="mt-2 flex justify-center">
          {clips.map(({ name }, id) => (
            <button key={name} type="button" aria-label={`Show ${name}`}
              aria-current={sequence[index] === id ? "true" : undefined}
              className="grid h-8 w-5 place-items-center rounded-full focus-visible:outline focus-visible:outline-white"
              onClick={() => {
                if (id !== sequence[index]) carousel?.scrollTo(id === 1 ? index + 1 : id);
              }}>
              <span className={`size-2.5 rounded-full transition-colors ${sequence[index] === id ? "bg-blue-400" : "bg-blue-600/60 hover:bg-blue-500"}`} />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
