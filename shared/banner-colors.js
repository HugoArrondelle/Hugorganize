import { projectColors } from "./colors.js";
export function bannerPalette(color) {
  // Unknown legacy colors use a neutral cover, never another project's color.
  const hex = Object.hasOwn(projectColors, color)
    ? projectColors[color][1]
    : "#94a3b8";
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const tint = (mix) =>
    "rgb(" +
    rgb
      .map((v) =>
        Math.round(
          v * (1 - Math.abs(mix)) + (mix >= 0 ? 255 : 0) * Math.abs(mix),
        ),
      )
      .join(",") +
    ")";
  return {
    background: tint(0.65),
    shades: [-0.18, 0, 0.2, 0.55, 0.15, -0.05].map(tint),
  };
}
