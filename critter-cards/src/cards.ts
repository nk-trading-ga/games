import * as THREE from "three";
import {mulberry} from "./anim";
import {CARD, PACKS} from "./config";
import {
  FORM_NAME,
  KIND_ICON,
  KIND_NAME,
  RARITY,
  RARITY_STARS,
  cardNumber,
  rarityOf,
  type Critter,
} from "./critters";
import {buildCritter} from "./models";
import {
  NEON,
  cardByNumber,
  cardId,
  linkOf,
  pairOf,
  statsOf,
  type CardSet,
} from "./dex";
import {paintPlace} from "./places";
import {RoomEnvironment} from "three/examples/jsm/environments/RoomEnvironment.js";

// The cards: their art, drawn on a canvas and used twice — as the picture on
// the screens, and as the face of the 3D card a beast jumps out of. There are a
// thousand of them, far too many to draw up front, so each is drawn the first
// time it is wanted and kept for a while.

const FONT = `"Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif`;
const PORTRAIT = 256;

/** Card art kept, newest last; the oldest are dropped past this many. */
const KEEP = 90;

export const RARITY_COLOUR = [
  "#9aa0a8",
  "#3fa0ff",
  "#b06bff",
  "#ffc21a",
  "#ff5ecf",
] as const;

function css(colour: number): string {
  return `#${colour.toString(16).padStart(6, "0")}`;
}

let portraitRig:
  | {
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
    }
  | undefined;

/**
 * A picture of one beast, taken by a little renderer of its own with a clear
 * background so the card's colour shows through behind it. The renderer is
 * kept, since cards are drawn all the time now: in packs, in the book.
 */
function portrait(critter: Critter, back = false): HTMLCanvasElement {
  if (!portraitRig) {
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(1);
    renderer.setSize(PORTRAIT, PORTRAIT, false);
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.8);
    sun.position.set(2, 4, 3);
    scene.add(sun);
    // Three-quarters on, the way a beast is drawn on a card; back far enough
    // for the tallest of them — a scorpion's tail, a crown — to stay in.
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
    camera.position.set(1.9, 2.0, 4.4);
    camera.lookAt(0, 1.0, 0.1);
    // Something for a futuristic beast's chrome to reflect.
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    portraitRig = {renderer, scene, camera};
  }
  const {renderer, scene, camera} = portraitRig;
  const model = buildCritter(critter);
  // Shrunk back to the size of a plain first form, so a bigger beast still
  // fits its picture; the card's banner and its details say how big it is.
  const box = new THREE.Box3().setFromObject(model.group);
  const tall = Math.max(box.max.y / 1.9, (box.max.x - box.min.x) / 2.2, 1);
  model.group.scale.setScalar(1 / tall);
  // Seen from behind, for the beast far off on a perspective card.
  model.group.rotation.y = back ? Math.PI : 0;
  scene.add(model.group);
  renderer.render(scene, camera);
  const canvas = document.createElement("canvas");
  canvas.width = PORTRAIT;
  canvas.height = PORTRAIT;
  canvas.getContext("2d")?.drawImage(renderer.domElement, 0, 0);
  scene.remove(model.group);
  model.group.traverse(o => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
    }
  });
  model.material.dispose();
  return canvas;
}

/** Which card art goes with a beast in a form. */
export function cardKey(critter: Critter): string {
  return `${critter.id}:${critter.form}${critter.future ? ":future" : ""}${critter.promo ? `:promo${critter.promo}` : ""}${critter.shiny ? ":shiny" : ""}${critter.holo ? ":holo" : ""}`;
}

/** A four-pointed twinkle, the sparkle on a shiny card. */
function star(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  colour: string,
): void {
  g.fillStyle = colour;
  g.beginPath();
  g.moveTo(x, y - r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.quadraticCurveTo(x, y, x, y + r);
  g.quadraticCurveTo(x, y, x - r, y);
  g.quadraticCurveTo(x, y, x, y - r);
  g.fill();
}

function roundRect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

/** Words wrapped to a width, one line per array entry. */
function wrap(g: CanvasRenderingContext2D, text: string, width: number) {
  const lines: Array<string> = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width > width && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  lines.push(line);
  return lines;
}

/**
 * A card's face. `picture` is the beast; with none, the card is drawn without
 * it, for a live beast to stand in its place (see LiveCard). `behind` is the
 * other beast on a perspective card, seen from the back, far off.
 */
function drawFace(
  critter: Critter,
  picture: HTMLCanvasElement | null,
  behind?: HTMLCanvasElement,
) {
  const W = CARD.artWidth;
  const H = CARD.artHeight;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d");
  if (!g) {
    return canvas;
  }
  const rarity = rarityOf(critter);
  const mega = critter.form === 2;
  // The edge says how rare it is at a glance: white, then gold for a Mega or
  // a Legendary, and a shimmer for the one Mythic card.
  const future = critter.future === true;
  const promo = critter.promo !== undefined;
  const neon = css(NEON[critter.kind]);
  if (promo) {
    // A promo: a thick edge of gold, bright to dark like real gold leaf.
    const edge = g.createLinearGradient(0, 0, W, H);
    ["#fff2a8", "#ffc21a", "#a8740a", "#ffe68a", "#c8900a"].forEach(
      (c, i, all) => edge.addColorStop(i / (all.length - 1), c),
    );
    g.fillStyle = edge;
  } else if (future) {
    // Futuristic: a rainbow holographic edge round dark brushed metal.
    const edge = g.createLinearGradient(0, 0, W, H);
    ["#3fd0ff", "#9a5bff", "#ff5ecf", "#ffd23a", "#5aff7a", "#3fd0ff"].forEach(
      (c, i, all) => edge.addColorStop(i / (all.length - 1), c),
    );
    g.fillStyle = edge;
  } else if (critter.holo) {
    // Holographic: a bright rainbow foil edge, every colour at once.
    const edge = g.createLinearGradient(0, 0, W, H);
    [
      "#ff3b5c",
      "#ffb52e",
      "#fff27a",
      "#5aff7a",
      "#3fd0ff",
      "#9a5bff",
      "#ff5ecf",
      "#ff3b5c",
    ].forEach((c, i, all) => edge.addColorStop(i / (all.length - 1), c));
    g.fillStyle = edge;
  } else if (critter.shiny) {
    // Shiny: a pearly edge, silver shot through with soft rainbow.
    const edge = g.createLinearGradient(0, 0, W, H);
    ["#ffffff", "#ffd6f5", "#c9f2ff", "#fff6b8", "#d8ffd0", "#ffffff"].forEach(
      (c, i, all) => edge.addColorStop(i / (all.length - 1), c),
    );
    g.fillStyle = edge;
  } else if (rarity >= 4) {
    const edge = g.createLinearGradient(0, 0, W, H);
    edge.addColorStop(0, "#ff5ecf");
    edge.addColorStop(0.5, "#9a5bff");
    edge.addColorStop(1, "#3fd0ff");
    g.fillStyle = edge;
  } else {
    g.fillStyle = mega || rarity >= 3 ? "#ffd23a" : "#ffffff";
  }
  roundRect(g, 0, 0, W, H, 22);
  g.fill();
  if (future) {
    const metal = g.createLinearGradient(0, 0, 0, H);
    metal.addColorStop(0, "#2a3442");
    metal.addColorStop(0.5, "#151b24");
    metal.addColorStop(1, "#2a3442");
    g.fillStyle = metal;
  } else {
    g.fillStyle = css(critter.colour);
  }
  roundRect(g, 10, 10, W - 20, H - 20, 16);
  g.fill();
  if (future) {
    // Circuit lines etched into the metal, glowing faintly.
    g.strokeStyle = neon;
    g.globalAlpha = 0.35;
    g.lineWidth = 1.5;
    for (let i = 0; i < 9; i++) {
      const y = 20 + i * 48;
      g.beginPath();
      g.moveTo(14, y);
      g.lineTo(40 + (i % 3) * 20, y);
      g.lineTo(52 + (i % 3) * 20, y + 12);
      g.moveTo(W - 14, y + 20);
      g.lineTo(W - 46 - (i % 2) * 18, y + 20);
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  // Name along the top, and its kind in a circle at the right. Long names
  // shrink until they fit beside the badge.
  g.fillStyle = "#ffffff";
  let px = 32;
  g.font = `bold ${px}px ${FONT}`;
  while (g.measureText(critter.name).width > W - 100 && px > 17) {
    px -= 1;
    g.font = `bold ${px}px ${FONT}`;
  }
  g.textBaseline = "middle";
  g.shadowColor = "rgba(0,0,0,0.45)";
  g.shadowOffsetY = 2;
  g.fillText(critter.name, 24, 36);
  g.shadowColor = "transparent";
  g.beginPath();
  g.arc(W - 44, 40, 22, 0, Math.PI * 2);
  g.fill();
  g.font = `26px ${FONT}`;
  g.textAlign = "center";
  g.fillText(KIND_ICON[critter.kind], W - 44, 42);
  g.textAlign = "left";

  // Its number in the thousand, and its rarity.
  g.font = `bold 14px ${FONT}`;
  g.fillStyle = "rgba(255,255,255,0.9)";
  const number = promo ? `#P${critter.promo}` : `#${cardNumber(critter)}`;
  g.fillText(number, 24, 63);
  const nw = g.measureText(number).width;
  g.fillStyle = RARITY_COLOUR[rarity];
  g.strokeStyle = "rgba(0,0,0,0.6)";
  g.lineWidth = 3;
  const stars = promo
    ? "⭐ PROMO ⭐"
    : future
      ? `${RARITY_STARS[rarity]} Futuristic`
      : `${RARITY_STARS[rarity]} ${RARITY[rarity]}`;
  if (future) {
    g.fillStyle = "#3fd0ff";
  }
  if (promo) {
    g.fillStyle = "#ffe14a";
  }
  g.strokeText(stars, 34 + nw, 63);
  g.fillText(stars, 34 + nw, 63);

  // The picture window: a glow in the beast's light colour.
  const wx = 22;
  const wy = 76;
  const ww = W - 44;
  const wh = 180;
  const glow = g.createRadialGradient(
    W / 2,
    wy + wh * 0.55,
    10,
    W / 2,
    wy + wh * 0.55,
    ww * 0.7,
  );
  glow.addColorStop(0, future ? "#203a50" : css(critter.light));
  glow.addColorStop(1, future ? "#05080c" : "#2a2030");
  g.fillStyle = glow;
  roundRect(g, wx, wy, ww, wh, 12);
  g.fill();
  // Where it lives: its kind's home, sunny for a cute first form and stormy
  // for a fierce one. A connecting card shows its third of a scene three
  // cards wide; both cards of a perspective pair show the first beast's home.
  const n = cardNumber(critter);
  const link = future || promo ? undefined : linkOf(n);
  const pair = future || promo ? undefined : pairOf(n);
  if (!future && !promo) {
    g.save();
    roundRect(g, wx, wy, ww, wh, 12);
    g.clip();
    if (link) {
      paintPlace(
        g,
        critter.kind,
        critter.form > 0,
        1000 + link.group,
        wx - link.part * ww,
        wy,
        ww * 3,
        wh,
        3,
      );
    } else if (pair) {
      const home = cardByNumber(pair.place);
      paintPlace(
        g,
        home.kind,
        critter.form > 0,
        2000 + pair.pair,
        wx,
        wy,
        ww,
        wh,
      );
    } else {
      paintPlace(g, critter.kind, critter.form > 0, n, wx, wy, ww, wh);
    }
    if (critter.form > 0) {
      // A fierce one's home is dark: a pool of its own light behind it, so it
      // stands out against the storm.
      const pool = g.createRadialGradient(
        W / 2,
        wy + wh * 0.6,
        4,
        W / 2,
        wy + wh * 0.6,
        wh * 0.55,
      );
      pool.addColorStop(0, css(critter.light));
      pool.addColorStop(1, "rgba(0,0,0,0)");
      g.globalAlpha = 0.55;
      g.fillStyle = pool;
      g.fillRect(wx, wy, ww, wh);
      g.globalAlpha = 1;
    }
    if (behind) {
      // The other beast, far off with its back to us, a little hazy.
      const far = wh * 0.52;
      const fx = pair?.first ? wx + ww - far * 0.95 : wx - far * 0.05;
      // Faded a touch, the way things far off are.
      g.globalAlpha = 0.85;
      g.drawImage(behind, fx, wy + wh * 0.12, far, far);
      g.globalAlpha = 1;
    }
    g.restore();
  }
  if (future) {
    // A glowing grid behind the beast, like a hologram's stage.
    g.save();
    roundRect(g, wx, wy, ww, wh, 12);
    g.clip();
    g.strokeStyle = neon;
    g.globalAlpha = 0.3;
    g.lineWidth = 1;
    for (let x = wx; x < wx + ww; x += 18) {
      g.beginPath();
      g.moveTo(x, wy);
      g.lineTo(x, wy + wh);
      g.stroke();
    }
    for (let y = wy; y < wy + wh; y += 18) {
      g.beginPath();
      g.moveTo(wx, y);
      g.lineTo(wx + ww, y);
      g.stroke();
    }
    g.restore();
  }
  g.save();
  roundRect(g, wx, wy, ww, wh, 12);
  g.clip();
  const size = wh * 1.1;
  if (picture) {
    g.drawImage(picture, W / 2 - size / 2, wy - wh * 0.06, size, size);
  }
  g.restore();
  // A tag in the corner for a card that goes with others.
  const tag = link
    ? `🔗 ${link.part + 1} of 3`
    : pair
      ? `👀 ${pair.first ? "A" : "B"} side`
      : "";
  if (tag) {
    g.font = `bold 13px ${FONT}`;
    const tw = g.measureText(tag).width + 16;
    g.fillStyle = "rgba(20,14,30,0.75)";
    roundRect(g, wx + 6, wy + 6, tw, 22, 11);
    g.fill();
    g.fillStyle = "#ffffff";
    g.textBaseline = "middle";
    g.fillText(tag, wx + 14, wy + 17);
  }
  g.strokeStyle = future ? neon : mega ? "#ffd23a" : "rgba(255,255,255,0.9)";
  g.lineWidth = 4;
  roundRect(g, wx, wy, ww, wh, 12);
  g.stroke();
  if (future) {
    // A rainbow sheen across the whole card, the way a holo card shimmers.
    const sheen = g.createLinearGradient(0, 0, W, H);
    sheen.addColorStop(0.2, "rgba(255,255,255,0)");
    sheen.addColorStop(0.4, "rgba(63,208,255,0.18)");
    sheen.addColorStop(0.5, "rgba(255,94,207,0.2)");
    sheen.addColorStop(0.6, "rgba(255,210,58,0.18)");
    sheen.addColorStop(0.8, "rgba(255,255,255,0)");
    g.fillStyle = sheen;
    roundRect(g, 10, 10, W - 20, H - 20, 16);
    g.fill();
  }

  // A banner across the bottom of the picture: promo, futuristic, or a later
  // form.
  if (promo) {
    // A gold star stamped across the corner, the way a promo card is marked.
    g.save();
    g.translate(W - 58, wy + 30);
    g.rotate(0.3);
    g.fillStyle = "#ffc21a";
    g.strokeStyle = "#5a3a00";
    g.lineWidth = 2;
    g.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k / 10) * Math.PI * 2;
      const r = k % 2 === 0 ? 30 : 14;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = "#5a3a00";
    g.font = `bold 11px ${FONT}`;
    g.textAlign = "center";
    g.fillText("PROMO", 0, 4);
    g.restore();
    g.textAlign = "left";
    g.fillStyle = "#1a1408";
    roundRect(g, W / 2 - 70, wy + wh - 28, 140, 24, 12);
    g.fill();
    g.strokeStyle = "#ffc21a";
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = "#ffe14a";
    g.font = `bold 15px ${FONT}`;
    g.textAlign = "center";
    g.fillText("⭐ PROMO CARD ⭐", W / 2, wy + wh - 15);
    g.textAlign = "left";
  } else if (future) {
    g.fillStyle = "#05080c";
    roundRect(g, W / 2 - 78, wy + wh - 28, 156, 24, 12);
    g.fill();
    g.strokeStyle = neon;
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = neon;
    g.font = `bold 15px ${FONT}`;
    g.textAlign = "center";
    const tag =
      critter.form > 0 ? ` ${FORM_NAME[critter.form].toUpperCase()}` : "";
    g.fillText(`🤖 FUTURISTIC${tag}`, W / 2, wy + wh - 15);
    g.textAlign = "left";
  } else if (critter.form > 0 && rarity < 4) {
    const label = FORM_NAME[critter.form].toUpperCase();
    g.fillStyle = mega ? "#ffd23a" : "#ffffff";
    roundRect(g, W / 2 - 62, wy + wh - 28, 124, 24, 12);
    g.fill();
    g.fillStyle = mega ? "#5a0a0a" : css(critter.colour);
    g.font = `bold 16px ${FONT}`;
    g.textAlign = "center";
    g.fillText(label, W / 2, wy + wh - 15);
    g.textAlign = "left";
  }

  if (critter.holo) {
    // Rainbow foil over the picture: bands of colour on a slant, laid on
    // lightly so the beast still shows through.
    g.save();
    roundRect(g, wx, wy, ww, wh, 12);
    g.clip();
    g.globalCompositeOperation = "screen";
    g.globalAlpha = 0.32;
    const foil = g.createLinearGradient(wx, wy + wh, wx + ww, wy);
    const bands = ["#ff3b5c", "#fff27a", "#5aff7a", "#3fd0ff", "#ff5ecf"];
    for (let i = 0; i <= 10; i++) {
      foil.addColorStop(i / 10, bands[i % bands.length]);
    }
    g.fillStyle = foil;
    g.fillRect(wx, wy, ww, wh);
    g.restore();
    g.fillStyle = "rgba(20,10,40,0.85)";
    roundRect(g, wx + ww - 92, wy + 6, 86, 24, 12);
    g.fill();
    const word = g.createLinearGradient(wx + ww - 80, 0, wx + ww - 14, 0);
    ["#ff5ecf", "#fff27a", "#3fd0ff"].forEach((c, i) =>
      word.addColorStop(i / 2, c),
    );
    g.fillStyle = word;
    g.font = `bold 14px ${FONT}`;
    g.textAlign = "center";
    g.fillText("🌈 HOLO", wx + ww - 49, wy + 23);
    g.textAlign = "left";
  }
  if (critter.shiny) {
    // Twinkles all over the picture, and a SHINY tag in its corner.
    const twinkle = mulberry(cardId(critter));
    for (let i = 0; i < 14; i++) {
      star(
        g,
        wx + twinkle() * ww,
        wy + twinkle() * (wh - 30),
        3 + twinkle() * 7,
        ["#ffffff", "#fff27a", "#8ae9ff", "#ff9ae0"][i % 4],
      );
    }
    g.fillStyle = "rgba(255,255,255,0.92)";
    roundRect(g, wx + ww - 92, wy + 6, 86, 24, 12);
    g.fill();
    g.fillStyle = "#b0389a";
    g.font = `bold 14px ${FONT}`;
    g.textAlign = "center";
    g.fillText("✨ SHINY", wx + ww - 49, wy + 23);
    g.textAlign = "left";
  }

  // The details: kind and size, where it lives, a line about it, its moves.
  g.fillStyle = "rgba(255,255,255,0.93)";
  roundRect(g, wx, 264, ww, H - 264 - 20, 12);
  g.fill();
  const ink = "#3b3346";
  const left = wx + 10;
  g.fillStyle = ink;
  g.font = `bold 14px ${FONT}`;
  g.fillText(
    `${KIND_NAME[critter.kind]} beast · ${critter.height} m · ${critter.weight} kg`,
    left,
    279,
  );
  g.font = `12px ${FONT}`;
  g.fillStyle = "#6a6278";
  g.fillText(`Lives in ${critter.home}`, left, 296);
  g.fillStyle = ink;
  g.font = `13px ${FONT}`;
  wrap(g, critter.blurb, ww - 20)
    .slice(0, 2)
    .forEach((line, i) => {
      g.fillText(line, left, 315 + i * 16);
    });
  g.font = `bold 14px ${FONT}`;
  critter.moves.forEach((move, i) => {
    g.fillText(`${move.icon} ${move.name}`, left, 359 + i * 20);
  });
  // Its health and attack, the numbers the battle really uses: health is the
  // puff it starts with, attack scales every hit it lands.
  const stats = statsOf(critter);
  const badge = (text: string, colour: string, y: number) => {
    g.font = `bold 15px ${FONT}`;
    const bw = g.measureText(text).width + 16;
    const bx = wx + ww - 8 - bw;
    g.fillStyle = colour;
    roundRect(g, bx, y, bw, 24, 12);
    g.fill();
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.fillText(text, bx + bw / 2, y + 17);
    g.textAlign = "left";
  };
  badge(`❤️ ${stats.puff} HP`, "#e8455a", 352);
  badge(`⚔️ ${stats.power} ATK`, "#3a6fd8", 382);
  return canvas;
}

function drawBack(): HTMLCanvasElement {
  const W = CARD.artWidth;
  const H = CARD.artHeight;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d");
  if (!g) {
    return canvas;
  }
  g.fillStyle = "#ffffff";
  roundRect(g, 0, 0, W, H, 22);
  g.fill();
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#3a1020");
  bg.addColorStop(1, "#7a1a1a");
  g.fillStyle = bg;
  roundRect(g, 10, 10, W - 20, H - 20, 16);
  g.fill();
  // Rings and a star in the middle.
  g.strokeStyle = "rgba(255,255,255,0.25)";
  g.lineWidth = 10;
  for (const r of [60, 95, 130]) {
    g.beginPath();
    g.arc(W / 2, H / 2, r, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = "#ff8a1f";
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const r = i % 2 === 0 ? 48 : 21;
    g.lineTo(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
  return canvas;
}

/** Card art, drawn when first wanted. */
export class CardArt {
  readonly back = drawBack();
  private readonly faces = new Map<string, HTMLCanvasElement>();
  private readonly urls = new Map<string, string>();

  /** The face of a beast's card, as a canvas. */
  face(critter: Critter): HTMLCanvasElement {
    const key = cardKey(critter);
    let face = this.faces.get(key);
    if (face) {
      // Seen again: to the back of the queue, so it's the last to be dropped.
      this.faces.delete(key);
    } else {
      face = drawFace(critter, portrait(critter), this.behind(critter));
    }
    this.faces.set(key, face);
    trim(this.faces);
    return face;
  }

  /** On a perspective card, the other beast, seen from behind. */
  private behind(critter: Critter): HTMLCanvasElement | undefined {
    if (critter.future || critter.promo) {
      return undefined;
    }
    const pair = pairOf(cardNumber(critter));
    return pair ? portrait(cardByNumber(pair.other), true) : undefined;
  }

  /** A card with no beast on it, for a live one to stand on (LiveCard). */
  bareUrl(critter: Critter): string {
    const key = `bare:${cardKey(critter)}`;
    let url = this.urls.get(key);
    if (url) {
      this.urls.delete(key);
    } else {
      url = drawFace(critter, null, this.behind(critter)).toDataURL();
    }
    this.urls.set(key, url);
    trim(this.urls);
    return url;
  }

  /** The same, as a picture an <img> can show. */
  url(critter: Critter): string {
    const key = cardKey(critter);
    let url = this.urls.get(key);
    if (url) {
      this.urls.delete(key);
    } else {
      url = this.face(critter).toDataURL("image/png");
    }
    this.urls.set(key, url);
    trim(this.urls);
    return url;
  }
}

function trim<T>(map: Map<string, T>): void {
  while (map.size > KEEP) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) {
      return;
    }
    map.delete(oldest);
  }
}

function texture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

let glowTexture: THREE.CanvasTexture | undefined;

function glowMap(): THREE.CanvasTexture {
  if (!glowTexture) {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const g = c.getContext("2d");
    if (g) {
      const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      r.addColorStop(0, "rgba(255,255,255,1)");
      r.addColorStop(0.35, "rgba(255,250,200,0.7)");
      r.addColorStop(1, "rgba(255,240,160,0)");
      g.fillStyle = r;
      g.fillRect(0, 0, 128, 128);
    }
    glowTexture = texture(c);
  }
  return glowTexture;
}

/** A card in the world, with a glow behind it for when it opens. */
export class Card3D {
  readonly root = new THREE.Group();
  private readonly glow: THREE.Sprite;

  constructor(face: HTMLCanvasElement, back: HTMLCanvasElement) {
    // A shade under white, so a card lying on the roof doesn't glow.
    const edge = new THREE.MeshBasicMaterial({color: 0xd8d8d8});
    // Unlit, so the card's colours are exactly the ones drawn on it.
    const front = new THREE.MeshBasicMaterial({
      map: texture(face),
      color: 0xd8d8d8,
    });
    const rear = new THREE.MeshBasicMaterial({
      map: texture(back),
      color: 0xd8d8d8,
    });
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(CARD.width, CARD.height, CARD.thickness),
      [edge, edge, edge, edge, front, rear],
    );
    this.root.add(mesh);

    this.glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowMap(),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    this.glow.renderOrder = 2;
    // Just behind the card, so it shines out round the edges rather than
    // cutting through the middle of the picture.
    this.glow.position.z = -0.12;
    this.setGlow(0);
    this.root.add(this.glow);
  }

  /** A new picture on the front, when the beast on it evolves. */
  setFace(face: HTMLCanvasElement): void {
    const mesh = this.root.children[0] as THREE.Mesh;
    const front = (mesh.material as Array<THREE.MeshBasicMaterial>)[4];
    front.map?.dispose();
    front.map = texture(face);
    front.needsUpdate = true;
  }

  /** 0 is no glow; 1 is a blaze about three cards across. */
  setGlow(amount: number): void {
    this.glow.visible = amount > 0.001;
    this.glow.scale.setScalar(0.5 + amount * 3);
    this.glow.material.opacity = Math.min(1, amount * 1.2);
  }
}

// ---- packs and boxes ------------------------------------------------------

const packs = new Map<string, HTMLCanvasElement>();

/** Diagonal foil stripes, the shimmer printed on a pack. */
function foil(g: CanvasRenderingContext2D, W: number, H: number) {
  g.save();
  g.globalAlpha = 0.12;
  g.fillStyle = "#ffffff";
  for (let x = -H; x < W; x += 28) {
    g.beginPath();
    g.moveTo(x, H);
    g.lineTo(x + 12, H);
    g.lineTo(x + 12 + H, 0);
    g.lineTo(x + H, 0);
    g.fill();
  }
  g.restore();
}

/**
 * The front of a booster pack for a set: its colours and foil, the set's
 * beast bursting out of the middle, the name across it, and the tear strip
 * along the top with its zig-zag where it rips off.
 */
export function packArt(set: CardSet): HTMLCanvasElement {
  const key = `pack:${set.name}`;
  const hit = packs.get(key);
  if (hit) {
    return hit;
  }
  const W = 300;
  const H = 420;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  if (g) {
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, set.colours[0]);
    bg.addColorStop(1, set.colours[1]);
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    // Rays of light behind the beast.
    g.save();
    g.translate(W / 2, H * 0.52);
    g.globalAlpha = 0.18;
    g.fillStyle = set.accent;
    for (let k = 0; k < 16; k++) {
      g.rotate((Math.PI * 2) / 16);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(-16, -260);
      g.lineTo(16, -260);
      g.fill();
    }
    g.restore();
    foil(g, W, H);
    const glow = g.createRadialGradient(
      W / 2,
      H * 0.52,
      10,
      W / 2,
      H * 0.52,
      150,
    );
    glow.addColorStop(0, set.accent);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    g.globalAlpha = 0.55;
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 1;
    g.drawImage(
      portrait(cardByNumber(set.mascot)),
      W / 2 - 140,
      H * 0.52 - 150,
      280,
      280,
    );
    // The tear strip, and its zig-zag edge.
    g.fillStyle = "rgba(0,0,0,0.35)";
    g.fillRect(0, 0, W, 46);
    g.strokeStyle = "rgba(255,255,255,0.8)";
    g.lineWidth = 2;
    g.setLineDash([6, 5]);
    g.beginPath();
    g.moveTo(0, 46);
    g.lineTo(W, 46);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = "#ffffff";
    g.font = `bold 15px ${FONT}`;
    g.textAlign = "center";
    g.fillText("✂ SLIDE TO OPEN ✂", W / 2, 29);
    // The name, and the set's name under it.
    g.shadowColor = "rgba(0,0,0,0.7)";
    g.shadowBlur = 8;
    g.font = `bold 34px ${FONT}`;
    g.fillText("CRITTER CARDS", W / 2, 92);
    g.fillStyle = set.accent;
    g.font = `bold 22px ${FONT}`;
    g.fillText(set.name.toUpperCase(), W / 2, 120);
    g.shadowBlur = 0;
    g.fillStyle = "rgba(0,0,0,0.55)";
    roundRect(g, W / 2 - 60, H - 52, 120, 32, 16);
    g.fill();
    g.fillStyle = "#ffffff";
    g.font = `bold 17px ${FONT}`;
    g.fillText(`${PACKS.cards} CARDS`, W / 2, H - 30);
    g.textAlign = "left";
    // The crimped seal along the bottom.
    g.fillStyle = "rgba(255,255,255,0.25)";
    for (let x = 0; x < W; x += 10) {
      g.fillRect(x, H - 10, 5, 10);
    }
  }
  packs.set(key, c);
  return c;
}

/** The front of a booster box: wider, the set's beast, and BOOSTER BOX. */
export function boxArt(set: CardSet): HTMLCanvasElement {
  const key = `box:${set.name}`;
  const hit = packs.get(key);
  if (hit) {
    return hit;
  }
  const W = 440;
  const H = 300;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  if (g) {
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, set.colours[0]);
    bg.addColorStop(1, set.colours[1]);
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    foil(g, W, H);
    const glow = g.createRadialGradient(
      W * 0.72,
      H * 0.55,
      10,
      W * 0.72,
      H * 0.55,
      170,
    );
    glow.addColorStop(0, set.accent);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    g.globalAlpha = 0.6;
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 1;
    g.drawImage(
      portrait(cardByNumber(set.mascot)),
      W * 0.72 - 130,
      H * 0.55 - 135,
      260,
      260,
    );
    // A gold band round it, and the words.
    g.fillStyle = "#ffc21a";
    g.fillRect(0, H - 34, W, 10);
    g.shadowColor = "rgba(0,0,0,0.7)";
    g.shadowBlur = 8;
    g.fillStyle = "#ffffff";
    g.font = `bold 40px ${FONT}`;
    g.fillText("BOOSTER", 22, 120);
    g.fillText("BOX", 22, 164);
    g.fillStyle = set.accent;
    g.font = `bold 20px ${FONT}`;
    g.fillText(set.name.toUpperCase(), 24, 70);
    g.shadowBlur = 0;
    g.fillStyle = "#ffffff";
    g.font = `16px ${FONT}`;
    g.fillText("8 packs · 5 bonus cards", 24, 200);
    g.fillText("⭐ 1 PROMO CARD inside!", 24, 226);
    g.strokeStyle = "rgba(255,255,255,0.8)";
    g.lineWidth = 2;
    g.setLineDash([6, 5]);
    g.beginPath();
    g.moveTo(0, 26);
    g.lineTo(W, 26);
    g.stroke();
    g.setLineDash([]);
  }
  packs.set(key, c);
  return c;
}
