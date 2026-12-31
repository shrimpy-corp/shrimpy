/*
 * The tide over the list of agents: water that drifts, and a lighthouse. Its
 * lamp is lit while the client is connected and flickers while any agent works,
 * and its beam turns while something is new to you. It is drawn on the stitch
 * and redrawn twice a second, or on every beat while the beam turns.
 */
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { type Mode, WOOLS } from "../look/index.ts";
import { lighthouseWords } from "../view/index.ts";
import { BEATS, drawLighthouse, FROM_RIGHT, rockOf } from "./lighthouse.ts";
import { STITCH } from "./stitches.ts";
import { dashed, DEPTH, ROWS } from "./water.ts";

const BEAT_MS = 125;

/** A count of beats that goes up while the page is on show and motion is welcome: by one while the beam is `turning`, and otherwise by a whole tick at a time. */
function useBeat(turning: boolean): number {
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const step = turning ? 1 : BEATS;
    const timer = setInterval(() => {
      if (!still.matches && !document.hidden) setBeat((n) => n + step - (n % step));
    }, step * BEAT_MS);
    return () => clearInterval(timer);
  }, [turning]);
  return beat;
}

interface Size {
  width: number;
  height: number;
  band: number;
  wordmark: number;
}

const STRIP = 100;

function draw(canvas: HTMLCanvasElement, size: Size, sign: { connected: boolean; working: boolean; fresh: boolean }, mode: Mode, beat: number): void {
  const dpr = Math.max(1, Math.round(window.devicePixelRatio));
  const px = STITCH * dpr;
  const W = Math.ceil(size.width / STITCH);
  const H = Math.ceil(size.height / STITCH);
  if (canvas.width !== W * px || canvas.height !== H * px) {
    canvas.width = W * px;
    canvas.height = H * px;
  }
  const g = canvas.getContext("2d");
  if (g === null) return;
  g.clearRect(0, 0, canvas.width, canvas.height);
  const put = (x: number, y: number, color: string, alpha = 1): void => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    g.globalAlpha = alpha;
    g.fillStyle = color;
    g.fillRect(x * px, y * px, px, px);
  };
  const wool = WOOLS[mode];
  const hz = H - DEPTH;
  const tick = Math.floor(beat / BEATS);
  for (const below of ROWS) {
    for (let x = 0; x < W; x++) if (dashed(x, below, tick)) put(x, hz + below, below / DEPTH > 0.55 ? wool.tide2 : wool.tide);
  }
  const strip = size.width < STRIP;
  const cx = W - FROM_RIGHT - Math.round(size.band / STITCH);
  const rock = rockOf(cx);
  for (let x = 0; x < W; x += 2) if (strip || x <= rock.from || x >= rock.to) put(x, hz, wool.tide2);
  if (strip) return;
  const reach = { left: cx - Math.ceil(size.wordmark / STITCH) - 2, right: W - cx - 4 };
  drawLighthouse(put, mode, { cx, hz, ...sign, beat, reach });
}

interface TideProps {
  connected: boolean;
  /** How many agents work. */
  working: number;
  /** How many messages are new to the person. */
  fresh: number;
  mode: Mode;
  children: ComponentChildren;
}

export function Tide({ connected, working, fresh, mode, children }: TideProps) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState<Size>({ width: 0, height: 0, band: 0, wordmark: 0 });

  useEffect(() => {
    const element = box.current;
    if (element === null) return;
    const seen = new ResizeObserver(() => {
      const brand = element.querySelector(".brand");
      setSize({
        width: element.clientWidth,
        height: element.clientHeight,
        band: parseFloat(getComputedStyle(element).paddingRight) || 0,
        wordmark: brand === null ? 0 : brand.getBoundingClientRect().right - element.getBoundingClientRect().left,
      });
    });
    seen.observe(element);
    return () => seen.disconnect();
  }, []);

  const lit = working > 0;
  const turning = fresh > 0;
  const beat = useBeat(turning);
  useEffect(() => {
    if (canvas.current === null || size.width === 0) return;
    draw(canvas.current, size, { connected, working: lit, fresh: turning }, mode, beat);
  }, [size, connected, lit, turning, mode, beat]);

  const words = lighthouseWords(connected, working, fresh);
  return (
    <div class="tide" ref={box}>
      <canvas ref={canvas} role="img" aria-label={words} title={words} />
      {children}
    </div>
  );
}
