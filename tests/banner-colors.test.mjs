import test from "node:test";
import assert from "node:assert/strict";
import { projectColors } from "../shared/colors.js";
import { bannerPalette } from "../shared/banner-colors.js";
test("Chaque couleur possède une palette de bannière distincte, turquoise inclus", () => {
  const palettes = Object.keys(projectColors).map((color) =>
    bannerPalette(color),
  );
  assert.equal(
    new Set(palettes.map((p) => p.shades[1])).size,
    Object.keys(projectColors).length,
  );
  const rgb = bannerPalette("teal").shades[1].match(/\d+/g).map(Number);
  assert.deepEqual(rgb, [48, 158, 170]);
  assert.notDeepEqual(bannerPalette("teal"), bannerPalette("violet"));
  assert.notDeepEqual(bannerPalette("unknown"), bannerPalette("violet"));
});
