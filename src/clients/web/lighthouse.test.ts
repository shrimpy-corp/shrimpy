import assert from "node:assert/strict";
import { test } from "node:test";
import { WOOLS } from "../look/index.ts";
import { BEATS, drawLighthouse } from "./lighthouse.ts";

test("the lighthouse's lamp is lit at every beat while the client is connected, and dark only while it isn't", () => {
  const wool = WOOLS.dusk;
  /** The color the left of the lamp was drawn in last, which nothing else is drawn over. */
  const lamp = (sign: { connected: boolean; working: boolean; fresh: boolean }, beat: number): string | undefined => {
    let shown: string | undefined;
    drawLighthouse((x, y, color) => { if (x === 49 && y === 20) shown = color; }, "dusk", { cx: 50, hz: 40, ...sign, beat, reach: { left: 40, right: 20 } });
    return shown;
  };
  for (let beat = 0; beat < 6 * BEATS; beat++) {
    assert.equal(lamp({ connected: true, working: false, fresh: false }, beat), wool.lamp, "steady while idle");
    const between = lamp({ connected: true, working: false, fresh: true }, beat);
    assert.ok(between === wool.lamp || between === wool.pigments.coral.mark, `lit between turns of the beam: ${String(between)}`);
    assert.notEqual(lamp({ connected: true, working: true, fresh: false }, beat), wool.lamp, "and told apart while an agent works");
    assert.notEqual(lamp({ connected: false, working: false, fresh: false }, beat), wool.lamp, "dark with no connection");
  }
});
