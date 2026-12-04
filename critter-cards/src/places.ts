import {mulberry} from "./anim";
import type {Kind} from "./critters";

// Where a beast lives, painted behind it on its card. Every kind has its own
// place, and each place comes two ways: sunny and peaceful for a cute first
// form, stormy and dangerous for an evolved or Mega one. That is 24 scenes,
// and each card moves things about a little by its own seed, so no two cards
// are quite alike.
//
// A scene is drawn into any rectangle. A connecting card draws its scene
// three cards wide and shows its own third, so the cards line up into one
// picture; everything here is therefore placed as a fraction of the width,
// and counted per card-width, so a wide scene isn't sparse.

type G = CanvasRenderingContext2D;

/** What every painter gets: where to draw, how fierce, and its dice. */
interface Paint {
  g: G;
  x: number;
  y: number;
  w: number;
  h: number;
  /** How many card-widths wide this scene is: 1, or 3 for a connected one. */
  span: number;
  fierce: boolean;
  rng: () => number;
}

/** The height of a card picture, which the sizes below are measured against. */
const UNIT = 180;

function sky(p: Paint, stops: Array<string>): void {
  const grad = p.g.createLinearGradient(0, p.y, 0, p.y + p.h);
  stops.forEach((c, i) => grad.addColorStop(i / (stops.length - 1), c));
  p.g.fillStyle = grad;
  p.g.fillRect(p.x, p.y, p.w, p.h);
}

/** A sun or a moon: a disc with a soft glow round it. */
function orb(p: Paint, fx: number, fy: number, r: number, colour: string) {
  const u = p.h / UNIT;
  const cx = p.x + p.w * fx;
  const cy = p.y + p.h * fy;
  const glow = p.g.createRadialGradient(cx, cy, r * u * 0.5, cx, cy, r * u * 3);
  glow.addColorStop(0, colour);
  glow.addColorStop(1, "rgba(255,255,255,0)");
  p.g.globalAlpha = 0.5;
  p.g.fillStyle = glow;
  p.g.fillRect(p.x, p.y, p.w, p.h);
  p.g.globalAlpha = 1;
  p.g.fillStyle = colour;
  p.g.beginPath();
  p.g.arc(cx, cy, r * u, 0, Math.PI * 2);
  p.g.fill();
}

function stars(p: Paint, count: number, colour = "#ffffff"): void {
  p.g.fillStyle = colour;
  for (let i = 0; i < count * p.span; i++) {
    p.g.globalAlpha = 0.4 + p.rng() * 0.6;
    const s = 1 + p.rng() * 1.5;
    p.g.fillRect(p.x + p.rng() * p.w, p.y + p.rng() * p.h * 0.55, s, s);
  }
  p.g.globalAlpha = 1;
}

/** Puffy clouds near the top, white on a fine day or dark in a storm. */
function clouds(p: Paint, colour: string, count = 3, low = 0.3): void {
  const u = p.h / UNIT;
  p.g.fillStyle = colour;
  for (let i = 0; i < count * p.span; i++) {
    const cx = p.x + p.rng() * p.w;
    const cy = p.y + p.h * (0.06 + p.rng() * low);
    const r = (9 + p.rng() * 9) * u;
    for (let k = -1; k <= 1; k++) {
      p.g.beginPath();
      p.g.arc(cx + k * r * 1.1, cy + Math.abs(k) * r * 0.25, r, 0, Math.PI * 2);
      p.g.fill();
    }
  }
}

/** A heavy storm ceiling: dark clouds right across the top. */
function storm(p: Paint, colour: string): void {
  const u = p.h / UNIT;
  p.g.fillStyle = colour;
  const n = Math.ceil(9 * p.span);
  for (let i = 0; i <= n; i++) {
    p.g.beginPath();
    p.g.arc(
      p.x + (i / n) * p.w,
      p.y + (6 + p.rng() * 12) * u,
      (20 + p.rng() * 12) * u,
      0,
      Math.PI * 2,
    );
    p.g.fill();
  }
}

function lightning(p: Paint, fx: number, colour = "#e8f4ff"): void {
  const {g} = p;
  let x = p.x + p.w * fx;
  let y = p.y + p.h * 0.08;
  g.strokeStyle = colour;
  g.lineWidth = 2.5 * (p.h / UNIT);
  g.shadowColor = "#9ad8ff";
  g.shadowBlur = 12;
  g.beginPath();
  g.moveTo(x, y);
  while (y < p.y + p.h * 0.62) {
    x += (p.rng() - 0.5) * p.h * 0.12;
    y += p.h * (0.06 + p.rng() * 0.06);
    g.lineTo(x, y);
  }
  g.stroke();
  g.shadowBlur = 0;
}

/**
 * A ridge of hills or mountains across the scene, from `base` (a fraction of
 * the height) up by about `rise`. Sharp ones are mountains.
 */
function ridge(
  p: Paint,
  colour: string,
  base: number,
  rise: number,
  bumps: number,
  sharp = false,
): void {
  const {g} = p;
  g.fillStyle = colour;
  g.beginPath();
  g.moveTo(p.x, p.y + p.h);
  const n = Math.max(2, Math.round(bumps * p.span));
  let px = p.x;
  let py = p.y + p.h * (base - rise * p.rng());
  g.lineTo(px, py);
  for (let i = 1; i <= n; i++) {
    const nx = p.x + (i / n) * p.w;
    const ny = p.y + p.h * (base - rise * (0.3 + p.rng() * 0.7));
    if (sharp) {
      const mx = (px + nx) / 2;
      g.lineTo(mx, p.y + p.h * (base - rise * (0.8 + p.rng() * 0.6)));
      g.lineTo(nx, ny);
    } else {
      g.quadraticCurveTo(
        (px + nx) / 2,
        p.y + p.h * (base - rise * (1 + p.rng() * 0.4)),
        nx,
        ny,
      );
    }
    px = nx;
    py = ny;
  }
  g.lineTo(p.x + p.w, p.y + p.h);
  g.closePath();
  g.fill();
}

/** The flat ground the beast stands on, from `top` down. */
function ground(p: Paint, top: string, bottom: string, from = 0.78): void {
  const grad = p.g.createLinearGradient(0, p.y + p.h * from, 0, p.y + p.h);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bottom);
  p.g.fillStyle = grad;
  p.g.fillRect(p.x, p.y + p.h * from, p.w, p.h * (1 - from));
}

/** Dots scattered over a band: flowers, pebbles, embers, fireflies. */
function dots(
  p: Paint,
  colours: Array<string>,
  count: number,
  top: number,
  bottom: number,
  size: number,
): void {
  const u = p.h / UNIT;
  for (let i = 0; i < count * p.span; i++) {
    p.g.fillStyle = colours[i % colours.length];
    p.g.beginPath();
    p.g.arc(
      p.x + p.rng() * p.w,
      p.y + p.h * (top + p.rng() * (bottom - top)),
      size * u * (0.6 + p.rng() * 0.6),
      0,
      Math.PI * 2,
    );
    p.g.fill();
  }
}

/** Trees along a line: round leafy ones, pointed pines, or bare spooky ones. */
function trees(
  p: Paint,
  kind: "round" | "pine" | "bare" | "palm",
  leaf: string,
  trunk: string,
  count: number,
  baseline: number,
  height: number,
): void {
  const {g} = p;
  const u = p.h / UNIT;
  for (let i = 0; i < count * p.span; i++) {
    const tx = p.x + ((i + 0.2 + p.rng() * 0.6) / (count * p.span)) * p.w;
    const ty = p.y + p.h * (baseline + p.rng() * 0.04);
    const t = height * u * (0.7 + p.rng() * 0.5);
    g.fillStyle = trunk;
    g.strokeStyle = trunk;
    if (kind === "bare") {
      g.lineWidth = 3 * u;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(tx, ty);
      g.lineTo(tx, ty - t);
      for (let b = 0; b < 4; b++) {
        const by = ty - t * (0.45 + b * 0.15);
        const side = b % 2 ? 1 : -1;
        g.moveTo(tx, by);
        g.lineTo(tx + side * t * 0.35, by - t * 0.22);
      }
      g.stroke();
      continue;
    }
    if (kind === "palm") {
      g.lineWidth = 4 * u;
      g.beginPath();
      g.moveTo(tx, ty);
      g.quadraticCurveTo(tx + t * 0.2, ty - t * 0.5, tx + t * 0.1, ty - t);
      g.stroke();
      g.fillStyle = leaf;
      for (let f = 0; f < 5; f++) {
        const a = -Math.PI + (f / 4) * Math.PI;
        g.beginPath();
        g.ellipse(
          tx + t * 0.1 + Math.cos(a) * t * 0.25,
          ty - t + Math.sin(a) * t * 0.08 + t * 0.06,
          t * 0.28,
          t * 0.07,
          a,
          0,
          Math.PI * 2,
        );
        g.fill();
      }
      continue;
    }
    g.fillRect(tx - t * 0.06, ty - t * 0.45, t * 0.12, t * 0.45);
    g.fillStyle = leaf;
    if (kind === "pine") {
      for (let k = 0; k < 3; k++) {
        const ky = ty - t * (0.25 + k * 0.25);
        const kw = t * (0.38 - k * 0.09);
        g.beginPath();
        g.moveTo(tx - kw, ky);
        g.lineTo(tx + kw, ky);
        g.lineTo(tx, ky - t * 0.4);
        g.fill();
      }
    } else {
      g.beginPath();
      g.arc(tx, ty - t * 0.68, t * 0.32, 0, Math.PI * 2);
      g.arc(tx - t * 0.2, ty - t * 0.5, t * 0.22, 0, Math.PI * 2);
      g.arc(tx + t * 0.2, ty - t * 0.52, t * 0.24, 0, Math.PI * 2);
      g.fill();
    }
  }
}

/** Buildings: blocks along the skyline, with lit windows. */
function buildings(
  p: Paint,
  colour: string,
  windows: string,
  count: number,
  baseline: number,
  height: number,
  ruined = false,
): void {
  const {g} = p;
  const u = p.h / UNIT;
  for (let i = 0; i < count * p.span; i++) {
    const bw = (16 + p.rng() * 18) * u;
    const bx = p.x + ((i + p.rng() * 0.5) / (count * p.span)) * p.w;
    const bh = height * p.h * (0.5 + p.rng() * 0.5);
    const by = p.y + p.h * baseline - bh;
    g.fillStyle = colour;
    if (ruined) {
      g.beginPath();
      g.moveTo(bx, by + bh);
      g.lineTo(bx, by + bh * 0.1);
      g.lineTo(bx + bw * 0.3, by);
      g.lineTo(bx + bw * 0.55, by + bh * 0.2);
      g.lineTo(bx + bw * 0.8, by + bh * 0.05);
      g.lineTo(bx + bw, by + bh * 0.3);
      g.lineTo(bx + bw, by + bh);
      g.fill();
    } else {
      g.fillRect(bx, by, bw, bh);
    }
    g.fillStyle = windows;
    for (let wy = by + 6 * u; wy < by + bh - 6 * u; wy += 8 * u) {
      for (let wx = bx + 3 * u; wx < bx + bw - 5 * u; wx += 6 * u) {
        if (p.rng() < 0.45 && (!ruined || wy > by + bh * 0.35)) {
          g.fillRect(wx, wy, 2.5 * u, 3.5 * u);
        }
      }
    }
  }
}

/** Rain streaks slanting down over everything. */
function rain(p: Paint, colour: string): void {
  const u = p.h / UNIT;
  p.g.strokeStyle = colour;
  p.g.lineWidth = 1;
  p.g.beginPath();
  for (let i = 0; i < 60 * p.span; i++) {
    const rx = p.x + p.rng() * p.w;
    const ry = p.y + p.rng() * p.h;
    p.g.moveTo(rx, ry);
    p.g.lineTo(rx - 3 * u, ry + 10 * u);
  }
  p.g.stroke();
}

/** One painter per kind of beast: its home, sunny or stormy. */
const PLACES: Record<Kind, (p: Paint) => void> = {
  // A volcano island: smoking gently on a warm evening, or erupting.
  fire: p => {
    if (p.fierce) {
      sky(p, ["#120404", "#5a0c04", "#c8320a"]);
      storm(p, "rgba(30,8,6,0.9)");
    } else {
      sky(p, ["#ff9a5a", "#ffd08a", "#fff0c8"]);
      orb(p, 0.2 + p.rng() * 0.2, 0.25, 10, "#fff4c8");
      clouds(p, "rgba(255,220,200,0.8)", 2);
    }
    const peak = 0.55 + p.rng() * 0.3;
    const {g} = p;
    const px = p.x + p.w * peak;
    const top = p.y + p.h * 0.3;
    g.fillStyle = p.fierce ? "#1a0a08" : "#7a4a3a";
    g.beginPath();
    g.moveTo(px - p.h * 0.6, p.y + p.h * 0.8);
    g.lineTo(px - p.h * 0.1, top);
    g.lineTo(px + p.h * 0.1, top);
    g.lineTo(px + p.h * 0.6, p.y + p.h * 0.8);
    g.fill();
    // Lava running down from the crater.
    g.strokeStyle = p.fierce ? "#ff6a1f" : "#ff8a3a";
    g.lineWidth = (p.fierce ? 4 : 2) * (p.h / UNIT);
    g.shadowColor = "#ff8a3a";
    g.shadowBlur = p.fierce ? 14 : 6;
    for (let k = -1; k <= 1; k += 2) {
      g.beginPath();
      g.moveTo(px + k * p.h * 0.05, top);
      g.quadraticCurveTo(
        px + k * p.h * 0.2,
        p.y + p.h * 0.5,
        px + k * p.h * 0.3,
        p.y + p.h * 0.8,
      );
      g.stroke();
    }
    g.shadowBlur = 0;
    if (p.fierce) {
      // Fire bursting out of the top.
      dots(p, ["#ffd84a", "#ff6a1f", "#ff3a1a"], 12, 0.12, 0.3, 4);
      dots(p, ["#ffb04a"], 22, 0.3, 0.95, 1.2);
    } else {
      g.fillStyle = "rgba(120,110,110,0.5)";
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.arc(px + k * 6, top - 10 - k * 12, 8 + k * 3, 0, Math.PI * 2);
        g.fill();
      }
    }
    ground(
      p,
      p.fierce ? "#2a0c06" : "#c8865a",
      p.fierce ? "#0c0402" : "#9a5a3a",
    );
  },

  // The seaside: a calm beach with palm trees, or a raging sea.
  water: p => {
    if (p.fierce) {
      sky(p, ["#06101e", "#1a2f4a", "#3a5a7a"]);
      storm(p, "rgba(10,18,30,0.92)");
      lightning(p, 0.2 + p.rng() * 0.6);
    } else {
      sky(p, ["#4ab0ff", "#a8e0ff", "#e8f8ff"]);
      orb(p, 0.75, 0.2, 11, "#fffbe0");
      clouds(p, "rgba(255,255,255,0.9)", 2);
    }
    const {g} = p;
    g.fillStyle = p.fierce ? "#0c2a4a" : "#1f8fd6";
    g.fillRect(p.x, p.y + p.h * 0.55, p.w, p.h * 0.45);
    // Waves: little white curls, or towering dark ones.
    const u = p.h / UNIT;
    const n = Math.round(8 * p.span);
    for (let i = 0; i < n; i++) {
      const wx = p.x + ((i + p.rng() * 0.5) / n) * p.w;
      const wy = p.y + p.h * (0.58 + p.rng() * 0.15);
      const r = (p.fierce ? 20 : 6) * u * (0.6 + p.rng() * 0.6);
      g.fillStyle = p.fierce ? "#1a4a7a" : "#5ac0f0";
      g.beginPath();
      g.arc(wx, wy, r, Math.PI, 0);
      g.fill();
      g.strokeStyle = "rgba(255,255,255,0.85)";
      g.lineWidth = 2 * u;
      g.beginPath();
      g.arc(wx, wy, r, Math.PI * 1.1, Math.PI * 1.7);
      g.stroke();
    }
    if (p.fierce) {
      // A lighthouse on a rock, its beam cutting the storm.
      const lx = p.x + p.w * (0.1 + p.rng() * 0.15);
      g.fillStyle = "#14202e";
      g.fillRect(lx - 6 * u, p.y + p.h * 0.3, 12 * u, p.h * 0.3);
      g.fillStyle = "rgba(255,240,170,0.35)";
      g.beginPath();
      g.moveTo(lx, p.y + p.h * 0.32);
      g.lineTo(lx + p.w * 0.6, p.y + p.h * 0.15);
      g.lineTo(lx + p.w * 0.6, p.y + p.h * 0.32);
      g.fill();
      rain(p, "rgba(180,210,255,0.4)");
    } else {
      ground(p, "#ffe8a8", "#f0c878", 0.8);
      trees(p, "palm", "#3fa04a", "#8a5a3a", 1, 0.82, 70);
      dots(p, ["#ffffff", "#ff9a8a"], 6, 0.85, 0.98, 2);
    }
  },

  // A forest: sunny, with mushrooms, or a dark thorn wood with eyes in it.
  leaf: p => {
    if (p.fierce) {
      sky(p, ["#0a140a", "#1a2a14", "#3a2a1a"]);
      storm(p, "rgba(8,14,8,0.9)");
    } else {
      sky(p, ["#8ad8ff", "#c8f0d8"]);
      orb(p, 0.5 + p.rng() * 0.3, 0.15, 10, "#fffbe0");
    }
    trees(
      p,
      "pine",
      p.fierce ? "#142a14" : "#3f9a4a",
      p.fierce ? "#1a1008" : "#6a4a2a",
      7,
      0.72,
      90,
    );
    trees(
      p,
      p.fierce ? "bare" : "round",
      p.fierce ? "#1a3a1a" : "#5cbf5a",
      p.fierce ? "#2a1a10" : "#7a5030",
      4,
      0.88,
      110,
    );
    ground(
      p,
      p.fierce ? "#1a2410" : "#6ac85a",
      p.fierce ? "#0a1006" : "#3f9a3a",
    );
    if (p.fierce) {
      // Red eyes glinting in the dark between the trees.
      dots(p, ["#ff3a2a"], 5, 0.45, 0.7, 1.6);
    } else {
      dots(p, ["#ff5a5a", "#ffffff", "#ffd84a"], 10, 0.84, 0.98, 2.6);
    }
  },

  // Wind turbines on breezy hills, or a power station throwing sparks.
  spark: p => {
    const u = p.h / UNIT;
    const {g} = p;
    if (p.fierce) {
      sky(p, ["#0c0a1a", "#2a2050", "#5a3a8a"]);
      storm(p, "rgba(14,10,30,0.9)");
      lightning(p, 0.15 + p.rng() * 0.3, "#fff4a0");
      lightning(p, 0.6 + p.rng() * 0.3, "#fff4a0");
      buildings(p, "#14101e", "#ffe14a", 4, 0.82, 0.45);
      // Pylons with cables sparking between them.
      g.strokeStyle = "#ffe14a";
      g.lineWidth = 1.5 * u;
      g.shadowColor = "#ffe14a";
      g.shadowBlur = 10;
      g.beginPath();
      g.moveTo(p.x, p.y + p.h * 0.4);
      g.quadraticCurveTo(
        p.x + p.w / 2,
        p.y + p.h * 0.5,
        p.x + p.w,
        p.y + p.h * 0.4,
      );
      g.stroke();
      g.shadowBlur = 0;
      ground(p, "#1a1628", "#0a0812");
      dots(p, ["#fff4a0", "#ffffff"], 10, 0.3, 0.6, 1.5);
      return;
    }
    sky(p, ["#5ab8ff", "#d0f0ff"]);
    clouds(p, "rgba(255,255,255,0.95)", 3);
    ridge(p, "#9ad87a", 0.72, 0.15, 3);
    // Wind turbines, white, blades turning.
    const n = Math.round(3 * p.span);
    for (let i = 0; i < n; i++) {
      const tx = p.x + ((i + 0.3 + p.rng() * 0.4) / n) * p.w;
      const top = p.y + p.h * (0.25 + p.rng() * 0.1);
      g.strokeStyle = "#ffffff";
      g.lineWidth = 3 * u;
      g.beginPath();
      g.moveTo(tx, p.y + p.h * 0.72);
      g.lineTo(tx, top);
      const spin = p.rng() * Math.PI;
      for (let b = 0; b < 3; b++) {
        const a = spin + (b / 3) * Math.PI * 2;
        g.moveTo(tx, top);
        g.lineTo(tx + Math.cos(a) * 22 * u, top + Math.sin(a) * 22 * u);
      }
      g.stroke();
    }
    ridge(p, "#6ac84a", 0.84, 0.08, 2);
    ground(p, "#6ac84a", "#4aa83a", 0.86);
    dots(p, ["#ffd84a", "#ffffff"], 10, 0.86, 0.98, 2);
  },

  // A desert canyon of red mesas, or crumbling mountains with rocks falling.
  rock: p => {
    if (p.fierce) {
      sky(p, ["#1a0c08", "#5a2a14", "#a85a2a"]);
      storm(p, "rgba(30,16,10,0.9)");
      ridge(p, "#3a2014", 0.6, 0.35, 3, true);
      ridge(p, "#24140c", 0.78, 0.25, 4, true);
      dots(p, ["#5a3a2a", "#7a5a4a"], 10, 0.1, 0.6, 4);
      ground(p, "#2a180e", "#140a06");
      return;
    }
    sky(p, ["#5ab0f0", "#ffe0b0"]);
    orb(p, 0.2 + p.rng() * 0.6, 0.2, 10, "#fff8d8");
    const {g} = p;
    const u = p.h / UNIT;
    // Flat-topped mesas.
    const n = Math.round(3 * p.span);
    for (let i = 0; i < n; i++) {
      const mx = p.x + ((i + p.rng() * 0.5) / n) * p.w;
      const mw = (40 + p.rng() * 50) * u;
      const mt = p.y + p.h * (0.35 + p.rng() * 0.2);
      g.fillStyle = i % 2 ? "#c8643a" : "#b8542a";
      g.beginPath();
      g.moveTo(mx - mw * 0.6, p.y + p.h * 0.8);
      g.lineTo(mx - mw * 0.45, mt);
      g.lineTo(mx + mw * 0.45, mt);
      g.lineTo(mx + mw * 0.6, p.y + p.h * 0.8);
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.15)";
      g.fillRect(mx - mw * 0.45, mt, mw * 0.9, 4 * u);
    }
    ground(p, "#e8b07a", "#c8884a");
    // Cactuses.
    g.fillStyle = "#4a9a4a";
    for (let i = 0; i < 2 * p.span; i++) {
      const cx = p.x + p.rng() * p.w;
      const cy = p.y + p.h * (0.82 + p.rng() * 0.08);
      g.fillRect(cx - 3 * u, cy - 26 * u, 6 * u, 26 * u);
      g.fillRect(cx - 10 * u, cy - 18 * u, 4 * u, 10 * u);
      g.fillRect(cx - 10 * u, cy - 12 * u, 8 * u, 4 * u);
    }
  },

  // High misty peaks with a temple, or a dragon's castle on fire.
  dragon: p => {
    if (p.fierce) {
      sky(p, ["#140808", "#4a0a14", "#8a1a1a"]);
      orb(p, 0.75, 0.22, 14, "#ff4a2a");
      storm(p, "rgba(24,6,10,0.85)");
    } else {
      sky(p, ["#8ac0ff", "#f0d8ff"]);
      clouds(p, "rgba(255,255,255,0.9)", 2, 0.2);
    }
    ridge(p, p.fierce ? "#2a0c14" : "#9a8ac8", 0.55, 0.35, 3, true);
    // Snow caps on the near peaks, or burning ones.
    ridge(p, p.fierce ? "#1a080c" : "#7a6aa8", 0.7, 0.25, 4, true);
    const {g} = p;
    const u = p.h / UNIT;
    const cx = p.x + p.w * (0.25 + p.rng() * 0.5);
    const cy = p.y + p.h * 0.5;
    g.fillStyle = p.fierce ? "#0c0406" : "#d84a4a";
    if (p.fierce) {
      // A black castle with towers.
      g.fillRect(cx - 24 * u, cy - 10 * u, 48 * u, 30 * u);
      for (const k of [-1, 0, 1]) {
        g.fillRect(cx + k * 22 * u - 5 * u, cy - 30 * u, 10 * u, 25 * u);
        g.beginPath();
        g.moveTo(cx + k * 22 * u - 7 * u, cy - 30 * u);
        g.lineTo(cx + k * 22 * u, cy - 42 * u);
        g.lineTo(cx + k * 22 * u + 7 * u, cy - 30 * u);
        g.fill();
      }
      dots(p, ["#ff6a1f", "#ffd84a"], 14, 0.3, 0.75, 2);
    } else {
      // A little red pagoda.
      for (let k = 0; k < 3; k++) {
        g.fillRect(
          cx - (12 - k * 3) * u,
          cy - k * 12 * u,
          (24 - k * 6) * u,
          9 * u,
        );
        g.beginPath();
        g.moveTo(cx - (18 - k * 3) * u, cy - k * 12 * u);
        g.lineTo(cx + (18 - k * 3) * u, cy - k * 12 * u);
        g.lineTo(cx, cy - (k * 12 + 6) * u);
        g.fill();
      }
    }
    ground(
      p,
      p.fierce ? "#2a0a0c" : "#8ac87a",
      p.fierce ? "#0c0406" : "#5aa84a",
    );
  },

  // A twilight of floating crystals and pyramids, or a sky torn open.
  psychic: p => {
    const {g} = p;
    const u = p.h / UNIT;
    if (p.fierce) {
      sky(p, ["#0a0414", "#3a0a5a", "#8a1a8a"]);
      // A swirling vortex in the sky.
      const vx = p.x + p.w * (0.3 + p.rng() * 0.4);
      const vy = p.y + p.h * 0.28;
      g.strokeStyle = "rgba(255,120,255,0.5)";
      g.lineWidth = 2 * u;
      for (let k = 1; k < 6; k++) {
        g.beginPath();
        g.ellipse(vx, vy, k * 10 * u, k * 4 * u, k * 0.3, 0, Math.PI * 1.6);
        g.stroke();
      }
    } else {
      sky(p, ["#2a2a7a", "#8a6ad8", "#ffb8e0"]);
      stars(p, 25);
      orb(p, 0.8, 0.2, 8, "#fff4ff");
    }
    // Pyramids on the horizon.
    const n = Math.round(2 * p.span);
    for (let i = 0; i < n; i++) {
      const px = p.x + ((i + 0.2 + p.rng() * 0.6) / n) * p.w;
      const ph = (30 + p.rng() * 30) * u;
      g.fillStyle = p.fierce ? "#1a0a2a" : "#6a4aa8";
      g.beginPath();
      g.moveTo(px - ph, p.y + p.h * 0.78);
      g.lineTo(px, p.y + p.h * 0.78 - ph);
      g.lineTo(px + ph, p.y + p.h * 0.78);
      g.fill();
    }
    // Floating crystals, or floating broken rocks.
    for (let i = 0; i < 5 * p.span; i++) {
      const cx = p.x + p.rng() * p.w;
      const cy = p.y + p.h * (0.2 + p.rng() * 0.45);
      const s = (5 + p.rng() * 6) * u;
      g.fillStyle = p.fierce ? "#2a1a3a" : "#c8a0ff";
      g.shadowColor = p.fierce ? "#ff5ecf" : "#ffffff";
      g.shadowBlur = 8;
      g.beginPath();
      g.moveTo(cx, cy - s * 1.6);
      g.lineTo(cx + s, cy);
      g.lineTo(cx, cy + s * 1.6);
      g.lineTo(cx - s, cy);
      g.fill();
      g.shadowBlur = 0;
    }
    ground(
      p,
      p.fierce ? "#2a0a3a" : "#8a6ab8",
      p.fierce ? "#0a0414" : "#5a3a8a",
    );
  },

  // A dojo under cherry blossom, or a torchlit fighting pit.
  fighting: p => {
    const {g} = p;
    const u = p.h / UNIT;
    if (p.fierce) {
      sky(p, ["#140808", "#3a140a", "#6a2a10"]);
      storm(p, "rgba(20,8,6,0.9)");
      // The stands of a great stone arena, all round.
      g.fillStyle = "#2a1810";
      g.fillRect(p.x, p.y + p.h * 0.4, p.w, p.h * 0.4);
      g.fillStyle = "#1a0c08";
      const arches = Math.round(8 * p.span);
      for (let i = 0; i < arches; i++) {
        const ax = p.x + ((i + 0.5) / arches) * p.w;
        g.beginPath();
        g.arc(ax, p.y + p.h * 0.6, 8 * u, Math.PI, 0);
        g.fillRect(ax - 8 * u, p.y + p.h * 0.6, 16 * u, 14 * u);
        g.fill();
      }
      // Torches.
      dots(p, ["#ff8a2a", "#ffd84a"], 6, 0.42, 0.46, 3);
      ground(p, "#5a3a20", "#2a180c");
      return;
    }
    sky(p, ["#8ad0ff", "#ffe0f0"]);
    ridge(p, "#b8c8e8", 0.6, 0.25, 2, true);
    // The dojo: a wooden hall with a curved roof.
    const dx = p.x + p.w * (0.3 + p.rng() * 0.4);
    const dy = p.y + p.h * 0.75;
    g.fillStyle = "#c88a5a";
    g.fillRect(dx - 40 * u, dy - 34 * u, 80 * u, 34 * u);
    g.fillStyle = "#5a2a1a";
    g.beginPath();
    g.moveTo(dx - 52 * u, dy - 32 * u);
    g.quadraticCurveTo(dx, dy - 40 * u, dx + 52 * u, dy - 32 * u);
    g.lineTo(dx + 36 * u, dy - 52 * u);
    g.lineTo(dx - 36 * u, dy - 52 * u);
    g.fill();
    g.fillStyle = "#3a2010";
    g.fillRect(dx - 8 * u, dy - 22 * u, 16 * u, 22 * u);
    trees(p, "round", "#ffb8d8", "#6a3a2a", 2, 0.8, 70);
    ground(p, "#d8c08a", "#b89a6a");
    dots(p, ["#ffb8d8", "#ffffff"], 14, 0.3, 0.95, 1.6);
  },

  // A moonlit village with fireflies, or a black castle under a red moon.
  dark: p => {
    if (p.fierce) {
      sky(p, ["#05030a", "#1a0814", "#3a0a14"]);
      orb(p, 0.3 + p.rng() * 0.4, 0.25, 16, "#ff2a3a");
      buildings(p, "#0a0408", "#ff3a3a", 5, 0.82, 0.5, true);
      // Bats.
      const {g} = p;
      const u = p.h / UNIT;
      g.fillStyle = "#05030a";
      for (let i = 0; i < 5 * p.span; i++) {
        const bx = p.x + p.rng() * p.w;
        const by = p.y + p.h * (0.1 + p.rng() * 0.3);
        g.beginPath();
        g.moveTo(bx, by);
        g.quadraticCurveTo(bx - 6 * u, by - 5 * u, bx - 10 * u, by);
        g.quadraticCurveTo(bx - 5 * u, by - 1 * u, bx, by + 2 * u);
        g.quadraticCurveTo(bx + 5 * u, by - 1 * u, bx + 10 * u, by);
        g.quadraticCurveTo(bx + 6 * u, by - 5 * u, bx, by);
        g.fill();
      }
      ground(p, "#14080c", "#05030a");
      return;
    }
    sky(p, ["#0c1440", "#2a3a7a", "#4a5a9a"]);
    stars(p, 30);
    orb(p, 0.2 + p.rng() * 0.6, 0.2, 12, "#fffbe0");
    ridge(p, "#1a2450", 0.7, 0.2, 3);
    buildings(p, "#24305a", "#ffd88a", 4, 0.82, 0.25);
    ground(p, "#2a3a5a", "#14203a");
    dots(p, ["#e8ff8a"], 12, 0.4, 0.95, 1.6);
  },

  // A misty graveyard with glowing lanterns, or a haunted house.
  ghost: p => {
    const {g} = p;
    const u = p.h / UNIT;
    if (p.fierce) {
      sky(p, ["#040a08", "#0a2a1a", "#1a4a2a"]);
      orb(p, 0.75, 0.2, 13, "#c8ffd8");
      storm(p, "rgba(4,10,8,0.8)");
      // The haunted house, crooked, its windows glowing green.
      const hx = p.x + p.w * (0.2 + p.rng() * 0.6);
      const hy = p.y + p.h * 0.78;
      g.fillStyle = "#0a100c";
      g.fillRect(hx - 30 * u, hy - 50 * u, 60 * u, 50 * u);
      g.beginPath();
      g.moveTo(hx - 38 * u, hy - 50 * u);
      g.lineTo(hx + 4 * u, hy - 82 * u);
      g.lineTo(hx + 38 * u, hy - 50 * u);
      g.fill();
      g.fillStyle = "#7aff9a";
      g.shadowColor = "#7aff9a";
      g.shadowBlur = 10;
      g.fillRect(hx - 20 * u, hy - 40 * u, 9 * u, 11 * u);
      g.fillRect(hx + 10 * u, hy - 40 * u, 9 * u, 11 * u);
      g.shadowBlur = 0;
    } else {
      sky(p, ["#2a2a5a", "#6a6aa8", "#b8b0d8"]);
      stars(p, 20);
      orb(p, 0.2 + p.rng() * 0.6, 0.2, 13, "#fff8e8");
    }
    trees(p, "bare", "", p.fierce ? "#0a140c" : "#3a3a5a", 2, 0.8, 80);
    ground(
      p,
      p.fierce ? "#0a1a10" : "#5a6a8a",
      p.fierce ? "#040a06" : "#3a4a6a",
    );
    // Gravestones.
    g.fillStyle = p.fierce ? "#2a3a30" : "#9aa0b8";
    for (let i = 0; i < 4 * p.span; i++) {
      const sx = p.x + p.rng() * p.w;
      const sy = p.y + p.h * (0.82 + p.rng() * 0.08);
      g.beginPath();
      g.moveTo(sx - 6 * u, sy);
      g.lineTo(sx - 6 * u, sy - 12 * u);
      g.arc(sx, sy - 12 * u, 6 * u, Math.PI, 0);
      g.lineTo(sx + 6 * u, sy);
      g.fill();
    }
    // Mist, and lanterns or will-o'-the-wisps.
    g.fillStyle = p.fierce
      ? "rgba(120,255,160,0.12)"
      : "rgba(255,255,255,0.18)";
    g.fillRect(p.x, p.y + p.h * 0.7, p.w, p.h * 0.15);
    dots(p, p.fierce ? ["#7aff9a"] : ["#ffd88a", "#ffb8e0"], 7, 0.4, 0.8, 2.4);
  },

  // A rainbow garden of giant flowers, or an enchanted wood of glowing thorns.
  fairy: p => {
    const {g} = p;
    const u = p.h / UNIT;
    if (p.fierce) {
      sky(p, ["#140a1a", "#3a1440", "#6a2a6a"]);
      storm(p, "rgba(20,8,24,0.85)");
      trees(p, "bare", "", "#2a0a2a", 5, 0.8, 100);
      // Thorny vines glowing pink.
      g.strokeStyle = "#ff5ecf";
      g.lineWidth = 2 * u;
      g.shadowColor = "#ff5ecf";
      g.shadowBlur = 8;
      for (let i = 0; i < 3 * p.span; i++) {
        const vx = p.x + p.rng() * p.w;
        g.beginPath();
        g.moveTo(vx, p.y + p.h);
        g.bezierCurveTo(
          vx - 20 * u,
          p.y + p.h * 0.7,
          vx + 20 * u,
          p.y + p.h * 0.6,
          vx,
          p.y + p.h * 0.45,
        );
        g.stroke();
      }
      g.shadowBlur = 0;
      ground(p, "#2a0a2a", "#100410");
      dots(p, ["#ff8ae0", "#c08aff"], 10, 0.3, 0.9, 1.6);
      return;
    }
    sky(p, ["#a8d8ff", "#ffe0f8"]);
    // A rainbow.
    const rx = p.x + p.w * (0.3 + p.rng() * 0.4);
    const ry = p.y + p.h * 0.8;
    ["#ff6a6a", "#ffb04a", "#ffe14a", "#6ad86a", "#5ab0ff", "#a87aff"].forEach(
      (c, i) => {
        g.strokeStyle = c;
        g.globalAlpha = 0.6;
        g.lineWidth = 5 * u;
        g.beginPath();
        g.arc(rx, ry, (90 - i * 5) * u, Math.PI, 0);
        g.stroke();
      },
    );
    g.globalAlpha = 1;
    clouds(p, "rgba(255,255,255,0.95)", 2, 0.15);
    ground(p, "#a8e88a", "#7ac86a", 0.74);
    // Giant flowers.
    for (let i = 0; i < 3 * p.span; i++) {
      const fx = p.x + p.rng() * p.w;
      const fy = p.y + p.h * (0.55 + p.rng() * 0.15);
      g.strokeStyle = "#4aa84a";
      g.lineWidth = 3 * u;
      g.beginPath();
      g.moveTo(fx, p.y + p.h * 0.85);
      g.lineTo(fx, fy);
      g.stroke();
      g.fillStyle = ["#ff8ac8", "#ffd84a", "#c08aff"][i % 3];
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        g.beginPath();
        g.arc(fx + Math.cos(a) * 7 * u, fy + Math.sin(a) * 7 * u, 6 * u, 0, 7);
        g.fill();
      }
      g.fillStyle = "#fff4a8";
      g.beginPath();
      g.arc(fx, fy, 5 * u, 0, Math.PI * 2);
      g.fill();
    }
    dots(p, ["#ffffff", "#ffe14a", "#ff8ac8"], 14, 0.2, 0.7, 1.2);
  },

  // A harbour of cranes and ships, or a factory of chimneys and fire.
  steel: p => {
    const {g} = p;
    const u = p.h / UNIT;
    if (p.fierce) {
      sky(p, ["#0a0a0c", "#2a1a14", "#6a2a14"]);
      storm(p, "rgba(14,12,12,0.92)");
      buildings(p, "#14141a", "#ff6a1f", 4, 0.82, 0.4);
      // Chimneys pouring smoke.
      for (let i = 0; i < 3 * p.span; i++) {
        const cx = p.x + p.rng() * p.w;
        g.fillStyle = "#1a1a20";
        g.fillRect(cx - 5 * u, p.y + p.h * 0.25, 10 * u, p.h * 0.6);
        g.fillStyle = "rgba(40,36,36,0.8)";
        for (let k = 0; k < 4; k++) {
          g.beginPath();
          g.arc(
            cx + k * 8 * u,
            p.y + p.h * 0.22 - k * 9 * u,
            (8 + k * 3) * u,
            0,
            7,
          );
          g.fill();
        }
      }
      ground(p, "#2a2224", "#0c0a0a");
      dots(p, ["#ff8a2a", "#ffd84a"], 14, 0.4, 0.95, 1.4);
      return;
    }
    sky(p, ["#6ab8f0", "#e0f0ff"]);
    clouds(p, "rgba(255,255,255,0.9)", 2);
    g.fillStyle = "#2a7ac8";
    g.fillRect(p.x, p.y + p.h * 0.62, p.w, p.h * 0.2);
    // Cranes on the dock.
    for (let i = 0; i < 2 * p.span; i++) {
      const cx = p.x + ((i + 0.3 + p.rng() * 0.4) / (2 * p.span)) * p.w;
      g.strokeStyle = i % 2 ? "#ff8a2a" : "#ffd23a";
      g.lineWidth = 3 * u;
      g.beginPath();
      g.moveTo(cx, p.y + p.h * 0.78);
      g.lineTo(cx, p.y + p.h * 0.25);
      g.lineTo(cx + 40 * u, p.y + p.h * 0.25);
      g.moveTo(cx + 30 * u, p.y + p.h * 0.25);
      g.lineTo(cx + 30 * u, p.y + p.h * 0.45);
      g.stroke();
    }
    // A ship.
    const sx = p.x + p.w * (0.2 + p.rng() * 0.6);
    g.fillStyle = "#c83a3a";
    g.fillRect(sx - 30 * u, p.y + p.h * 0.6, 60 * u, 10 * u);
    g.fillStyle = "#ffffff";
    g.fillRect(sx - 10 * u, p.y + p.h * 0.52, 22 * u, 9 * u);
    ground(p, "#a8b0b8", "#7a8490");
  },
};

/**
 * Paint a beast's home into a rectangle. `seed` moves things about so each
 * card is a little different; `span` is how many cards wide the scene is.
 */
export function paintPlace(
  g: G,
  kind: Kind,
  fierce: boolean,
  seed: number,
  x: number,
  y: number,
  w: number,
  h: number,
  span = 1,
): void {
  g.save();
  PLACES[kind]({g, x, y, w, h, span, fierce, rng: mulberry(seed * 7919 + 13)});
  g.restore();
}
