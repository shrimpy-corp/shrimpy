/*
 * The water of the tide: rows of dashes below the horizon, in stitches. The
 * tide draws them, and the lighthouse is reflected on them.
 */

/** How deep the water is. */
export const DEPTH = 15;

/** How far below the horizon each row of dashes is. */
export const ROWS = [2, 4, 6, 8, 10, 12, 14];

/** Whether the row `below` the horizon has a dash at `x`. Nearer rows have longer dashes, and every other row drifts the other way. */
export function dashed(x: number, below: number, tick: number): boolean {
  const row = below / 2 - 1;
  const drift = Math.floor(tick / 2) * (row % 2 ? 1 : -1);
  const period = 9 + ((row * 5) % 7);
  const dash = 2 + Math.round((below / DEPTH) * (period - 5));
  return (((x + drift + row * 7) % period) + period) % period < dash;
}
