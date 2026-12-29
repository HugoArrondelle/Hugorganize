import { projectColors } from "../../shared/colors";
import React, { useEffect, useRef } from "react";

export default function Art({ color }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current,
      g = canvas.getContext("2d");
    canvas.width = 800;
    canvas.height = 300;
    const path = (points, fill) => {
      g.beginPath();
      points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.fillStyle = fill;
      g.fill();
    };
    if (color === "coral") {
      g.fillStyle = "#ffae82";
      g.fillRect(0, 0, 800, 300);
      const colors = [
        "#d65337",
        "#f27a52",
        "#ffa77c",
        "#eb6747",
        "#f38c63",
        "#ffb18a",
      ];
      for (let i = 0; i < 13; i++) {
        g.fillStyle = colors[i % 6];
        g.beginPath();
        g.arc(500, 340, 490 - i * 34, Math.PI, Math.PI * 2);
        g.fill();
      }
      for (let i = 0; i < 6; i++) {
        g.fillStyle = colors[(i + 2) % 6];
        g.beginPath();
        g.arc(808, -50, 263 - i * 39, 0, Math.PI);
        g.fill();
      }
    } else if (color === "mint") {
      g.fillStyle = "#b8d5c4";
      g.fillRect(0, 0, 800, 300);
      function block(x, y, w, h) {
        path(
          [
            [x, y],
            [x + w, y - w * 0.47],
            [x + w * 2, y],
            [x + w, y + w * 0.47],
          ],
          "#cee3d2",
        );
        path(
          [
            [x, y],
            [x + w, y + w * 0.47],
            [x + w, y + w * 0.47 + h],
            [x, y + h],
          ],
          "#85b6a3",
        );
        path(
          [
            [x + w, y + w * 0.47],
            [x + w * 2, y],
            [x + w * 2, y + h],
            [x + w, y + w * 0.47 + h],
          ],
          "#517e71",
        );
      }
      for (let row = 0; row < 5; row++)
        for (let col = -2; col < 5; col++)
          block(col * 224 + (row % 2) * 112, -205 + row * 99, 112, 100);
    } else {
      const hex = projectColors[color]?.[1] || projectColors.violet[1];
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
      g.fillStyle = tint(0.65);
      g.fillRect(0, 0, 800, 300);
      const shades = [-0.18, 0, 0.2, 0.55, 0.15, -0.05].map(tint);
      for (let i = 0; i < 16; i++) {
        const x = -980 + i * 105;
        g.fillStyle = shades[i % 6];
        g.beginPath();
        g.moveTo(x, -12);
        g.bezierCurveTo(x + 280, -30, x + 240, 345, x + 620, 322);
        g.lineTo(x + 815, 322);
        g.bezierCurveTo(x + 455, 290, x + 430, -45, x + 205, -20);
        g.closePath();
        g.fill();
      }
    }
    const pixels = g.getImageData(0, 0, 800, 300);
    let seed = 25;
    for (let i = 0; i < pixels.data.length; i += 4) {
      seed = (1664525 * seed + 1013904223) >>> 0;
      const offset = (seed / 4294967296 - 0.5) * 12;
      for (let j = 0; j < 3; j++) pixels.data[i + j] += offset;
    }
    g.putImageData(pixels, 0, 0);
  }, [color]);
  return <canvas aria-hidden="true" ref={ref} />;
}
