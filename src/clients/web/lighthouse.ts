/*
 * The lighthouse on its rock, with its lamp, its beam and their reflection on
 * the water.
 */
import { type Mode, WOOLS } from "../look/index.ts";
import { bayer } from "./stitches.ts";
import { dashed, ROWS } from "./water.ts";

/*
 * The lighthouse, a letter to a stitch. Its last row is on the horizon. The
 * light comes from the upper left, so most parts have a lit tone, a middle one
 * and a shaded one:
 *   R r q  roof           T t u  tower              l m  the lamp's glass, and its far side
 *   f  lantern frame      B b v  bands around it    p g s  rail posts, gallery, and the shadow under it
 *   o  door               H K k j  rock, from its lit edges to its crevices
 */
const BEACON = [
  "...............r...............",
  "..............RRr..............",
  ".............RRrrq.............",
  "............RRRrrqq............",
  ".............flllf.............",
  ".............fllmf.............",
  "...........p.fllmf.p...........",
  "...........ggggggggg...........",
  ".............sssss.............",
  ".............TTtuu.............",
  ".............TTtuu.............",
  ".............TTtuu.............",
  ".............BBbvv.............",
  ".............BBbvv.............",
  ".............TTtuu.............",
  "............TTTttuu............",
  "............TTTttuu............",
  "............BBBbbvv............",
  "............BBBbbvv............",
  "............TTTttuu............",
  "............TTottuu............",
  ".........HH.TTottuu............",
  "......HHHKKkKKKKKkkjj.HK.......",
  "....HHKKKKkkkkkkkkjjjkKKkk.....",
  ".HHHKKKKkkkjjkkkkkjjjkkkkkkkj..",
  "HKKKKKkkkjjjkkkkkkkjjjkkkkkkjjk",
];

const WIDTH = BEACON[0]?.length ?? 0;
const LAST = BEACON.length - 1;

/** Each letter's tone: how much of an ink is mixed into the ground. */
const TONES: Record<Mode, Record<string, ["ink" | "ink3", number]>> = {
  dusk: {
    R: ["ink3", 0.62], r: ["ink3", 0.48], q: ["ink3", 0.34], f: ["ink3", 0.42],
    g: ["ink3", 0.5], p: ["ink3", 0.4], s: ["ink3", 0.26],
    T: ["ink", 0.7], t: ["ink", 0.56], u: ["ink3", 0.76],
    B: ["ink3", 0.5], b: ["ink3", 0.4], v: ["ink3", 0.3], o: ["ink3", 0.3],
    H: ["ink3", 0.7], K: ["ink3", 0.52], k: ["ink3", 0.38], j: ["ink3", 0.22],
  },
  day: {
    R: ["ink", 0.4], r: ["ink", 0.52], q: ["ink", 0.64], f: ["ink", 0.58],
    g: ["ink", 0.6], p: ["ink", 0.42], s: ["ink", 0.5],
    T: ["ink3", 0.24], t: ["ink3", 0.42], u: ["ink3", 0.64],
    B: ["ink", 0.44], b: ["ink", 0.54], v: ["ink", 0.66], o: ["ink", 0.6],
    H: ["ink3", 0.3], K: ["ink3", 0.46], k: ["ink3", 0.62], j: ["ink", 0.52],
  },
};

/**
 * The beam: its opacity in equal parts of its length, how fast it thins with
 * the distance, and the most opacity its reflection has. Coral stands out more
 * at dusk, so the beam is fainter there.
 */
const BEAM: Record<Mode, { tints: number[]; fall: number; water: number }> = {
  dusk: { tints: [0.7, 0.54, 0.38], fall: 1.15, water: 0.55 },
  day: { tints: [0.8], fall: 1, water: 0.7 },
};

/** A beat is 125 ms, and only the beam moves on every one. The rest moves on a tick, which is this many beats. */
export const BEATS = 4;

/** How many beats the beam takes to turn once around. */
const TURN = 24;

export const FROM_RIGHT = 34;

export type Put = (x: number, y: number, color: string, alpha?: number) => void;

export interface Lighthouse {
  /** The column of its center, and the row of the horizon. */
  cx: number;
  hz: number;
  /** Whether the client is connected to the gateway. The lamp is dark only when it isn't. */
  connected: boolean;
  working: boolean;
  fresh: boolean;
  /** A count of beats. */
  beat: number;
  /** How far the beam goes to each side. */
  reach: { left: number; right: number };
}

export const rockOf = (cx: number): { from: number; to: number } => ({ from: cx - (WIDTH - 1) / 2, to: cx + (WIDTH - 1) / 2 });

/** The color `t` of the way from `a` to `b`. */
function mix(a: string, b: string, t: number): string {
  const rgb = (hex: string): number[] => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x.map((v, i) => Math.round(v + ((y[i] ?? v) - v) * t).toString(16).padStart(2, "0")).join("")}`;
}

/** A number from 0 to 1 that looks random and is always the same for a stitch. */
function hash(x: number, y: number): number {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function drawLighthouse(put: Put, mode: Mode, at: Lighthouse): void {
  const wool = WOOLS[mode];
  const { cx, hz, working, fresh, beat } = at;
  const tick = Math.floor(beat / BEATS);
  const ripple = Math.floor(tick / 2);
  const rock = rockOf(cx);
  const top = hz - LAST;
  const lamp = top + 5;
  const busy = wool.pigments.ochre.mark;
  const coral = wool.pigments.coral.mark;

  // Where the beam points: `across` goes from -1 at the left to 1 at the right, and `toward` from 1 toward the viewer to -1 away.
  const angle = ((beat % TURN) / TURN) * Math.PI * 2;
  const across = -Math.cos(angle);
  const toward = Math.sin(angle);
  // It thins out as it turns away, and is gone before it is behind the lantern.
  const power = fresh ? Math.min(1, Math.max(0, (toward + 0.7) / 0.7)) : 0;
  const shining = working ? busy : power > 0 ? coral : undefined;
  const light = shining ?? (at.connected ? wool.lamp : undefined);

  const glow = (color: string, reach: number): void => {
    for (let dy = -12; dy <= 12; dy++) {
      for (let dx = -12; dx <= 12; dx++) {
        const dist = Math.hypot(dx, dy);
        if (dist < reach && bayer(cx + dx, lamp + dy) < (1 - dist / reach) * 0.8) put(cx + dx, lamp + dy, color, 0.5);
      }
    }
  };
  // Toward the viewer, the beam's end shows as a halo that grows and shrinks again.
  if (fresh && toward > 0.7) glow(coral, 4 + (7 * (toward - 0.7)) / 0.3);
  if (working) glow(busy, [7.2, 9, 8][tick % 3] ?? 8);

  // The beam, tilted down to the water. As it comes around, it gets shorter and steeper. A dash takes its color where the beam is as far above the horizon as the dash is below it.
  const span = Math.abs(across);
  if (power > 0 && span > 0.2) {
    const { tints, fall, water } = BEAM[mode];
    const side = Math.sign(across);
    const length = Math.min(64, side < 0 ? at.reach.left : at.reach.right);
    for (let d = 3; d <= Math.round(length * span); d++) {
      const along = Math.min(1, d / span / length);
      const thin = (1 - along) ** fall * power;
      const tint = tints[Math.min(tints.length - 1, Math.floor(along * tints.length))];
      const drop = d / Math.max(span, 0.5);
      const from = lamp - 1 + drop * 0.06;
      const to = lamp + 1 + drop * 0.3;
      const x = cx + side * d;
      for (let y = Math.round(from); y <= Math.round(to); y++) {
        if (y < hz && bayer(x, y) < thin * 0.85) put(x, y, coral, tint);
      }
      for (const below of ROWS) {
        if (hz - below >= from && hz - below <= to && dashed(x, below, tick)) put(x, hz + below, coral, thin * water);
      }
    }
  }

  const tones: Record<string, string> = {};
  for (const [letter, [ink, much]] of Object.entries(TONES[mode])) tones[letter] = mix(wool.ground, wool[ink], much);
  const frame = tones.f ?? wool.ground;
  tones.l = light ?? frame;
  tones.m = light === undefined ? frame : mix(light, frame, 0.3);
  BEACON.forEach((line, dy) => {
    for (let dx = 0; dx < WIDTH; dx++) {
      const tone = tones[line.charAt(dx)];
      if (tone !== undefined) put(rock.from + dx, top + dy, tone);
    }
  });
  if (working) put(cx, lamp - 1 + (tick % 3), wool.pigments.sand.mark);

  // The tower and the rock on the water. Each row of dashes takes the colors of the row as far above the horizon, faded. It moves sideways with the ripple and loses stitches at its ends, and the rock's has gaps.
  for (const below of ROWS) {
    const line = BEACON[LAST - below] ?? "";
    const push = below > 2 ? ([0, 1, 0, -1][(below + ripple) % 4] ?? 0) : 0;
    for (let dx = 0; dx < WIDTH; dx++) {
      const letter = line.charAt(dx);
      const tone = tones[letter];
      if (tone === undefined) continue;
      const x = rock.from + dx + push;
      const end = line.charAt(dx - 1) === "." || line.charAt(dx + 1) === ".";
      const stone = "HKkj".includes(letter);
      if (below > 2 && end && (x + below + ripple) % 3 === 0) continue;
      if (stone && hash((x + ripple) >> 1, below) < 0.3) continue;
      put(x, hz + below, mix(mode === "day" ? mix(tone, wool.tide2, 0.3) : tone, wool.ground, (stone ? 0.5 : 0.3) + below * 0.03));
    }
  }

  // The lamp on the water. The steady light's is short and holds still. A working lamp's and the beam's is long and sways, and the dashes beside it flicker.
  if (shining !== undefined) {
    ROWS.forEach((below, row) => {
      const strength = 1 - (below - 2) / 26;
      const half = below > 4 ? 2 : 1;
      const x = cx + ((row + tick) % 3 === 0 ? 1 : 0);
      for (let dx = -half; dx <= half; dx++) {
        const outer = Math.abs(dx) > 1;
        if (!outer || (row + tick + (dx > 0 ? 1 : 0)) % 2 === 1) put(x + dx, hz + below, shining, 0.95 * strength * (outer ? 0.7 : 1));
      }
      for (let far = 1; far <= 5; far++) {
        for (const beside of [x - half - far, x + half + far]) {
          if (dashed(beside, below, tick) && bayer(beside + tick, hz + below + row) < (0.5 - far * 0.09) * strength) put(beside, hz + below, shining, 0.55 - far * 0.06);
        }
      }
    });
  } else if (light !== undefined) {
    for (const below of [2, 4, 6]) for (let dx = -1; dx <= 1; dx++) put(cx + dx, hz + below, light, 0.6 * (1 - (below - 2) / 6));
  }

  // Foam at the rock's ends, on every other ripple.
  if (ripple % 2 === 1) {
    const foam = mode === "day" ? wool.tide2 : mix(wool.tide2, wool.ink, 0.25);
    for (const [end, out] of [[rock.from, -1], [rock.to, 1]] as const) {
      put(end + out, hz, foam);
      put(end, hz + 1, foam, 0.7);
    }
  }
}
