import fs from "node:fs";
import { coin, render } from "./lib.mjs";

// G1 "executed" cards (Sunday 29 Nov 2026): the 7 days of the Timelock have
// passed and the proposal has been executed. Same toolchain as g1_result.mjs
// (resvg + Inter from fonts/use); the logo comes from ../brand/daimon-logo.svg
// through lib.mjs, untouched, in the same 96 px medallion as g1_result.mjs.
//
//   node g1_executed.mjs   -> out/g1_executed_X_en.png  (1600 x 900)
//                             out/g1_executed_TG_en.png (1200 x 1200)
//                             out/g1_executed_TG_it.png (1200 x 1200)
//
// The picture is the hourglass of g1_result.mjs (same PRNG, same bulb profile,
// same cream particles), after the sand has run: the 45 gold particles, one
// per address that voted, all rest in the lower bulb. None remains in the
// upper bulb and none is in flight, so there are no wakes. Every gold particle
// has the same radius and the same opacity: they count addresses, not votes.
//
// The scene is built once, in unit coordinates, from a fixed seed, and is the
// same in the three images: a card only chooses where to put it and how large.
//
// Palette: navy #0a1128, gold #c9a227, cream #f5e9c8 (the medallion keeps its
// own disc, #111b3a, as in g1_result.mjs). One font (Inter).
// X safe zone: nothing on the edges, no text bottom-left (the avatar).

const NAVY = "#0a1128";
const CARD = "#111b3a";
const GOLD = "#c9a227";
const CREAM = "#f5e9c8";

const SEED = 20261129; // the day G1 was executed
const VOTERS = 45; // addresses that voted on G1
const ROWS = [10, 9, 8, 7, 6, 5]; // the heap, bottom row first (sums to 45)

const OUT = process.env.G1_OUT || "out";
fs.mkdirSync(OUT, { recursive: true });

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const f2 = (v) => v.toFixed(2);

function T(x, y, s, { size = 40, weight = 700, fill = CREAM, anchor = "start", op = 1, spacing = 0 } = {}) {
  return `<text x="${x}" y="${y}" font-family="Inter" font-weight="${weight}" font-size="${size}" fill="${fill}" fill-opacity="${op}" text-anchor="${anchor}"${spacing ? ` letter-spacing="${spacing}"` : ""}>${esc(s)}</text>`;
}

const head = (w, h) =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`;

/* ============ the scene (unit coordinates, y down, height 1) ============ */

// Same seeded PRNG as the website (src/lib/shapes.ts).
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WIDTH = 0.9; // the scene box is 0.9 wide and 1 high
const CX = WIDTH / 2;
const TOP = 0.345; // open mouth of the upper bulb
const NECK = 0.65;
const BOTTOM = 0.955;
const HALF_NECK = 0.02;
const HALF_BULB = 0.205;
const R_GOLD = 0.0105; // radius of every gold particle

/** Half-width of a bulb at `t` (0 = wide end, 1 = neck): the website's profile. */
const halfWidth = (t) => HALF_NECK + HALF_BULB * Math.pow(1 - t, 1.55);
/** Half-width of the lower bulb at height y. */
const lowerHalfWidth = (y) => halfWidth((BOTTOM - y) / (BOTTOM - NECK));

function buildScene(seed) {
  /* --- the hourglass: cream particles on the outline of the two bulbs --- */
  const glass = [];
  {
    const rand = mulberry32(seed + 1);
    for (let k = 0; k < 1500; k++) {
      const t = rand();
      const side = rand() < 0.5 ? -1 : 1;
      const upper = rand() < 0.5;
      const y = upper ? TOP + t * (NECK - TOP) : BOTTOM - t * (BOTTOM - NECK);
      glass.push({
        x: CX + side * halfWidth(t) + (rand() - 0.5) * 0.007,
        y: y + (rand() - 0.5) * 0.004,
        r: 0.0013 + rand() * 0.0021,
        o: 0.35 + rand() * 0.65,
      });
    }
    // the base it stands on (particles, not a line)
    for (let k = 0; k < 150; k++) {
      glass.push({
        x: CX + (rand() * 2 - 1) * (HALF_NECK + HALF_BULB + 0.03),
        y: BOTTOM + 0.014 + (rand() - 0.5) * 0.005,
        r: 0.0013 + rand() * 0.0019,
        o: 0.35 + rand() * 0.55,
      });
    }
  }

  /* --- 45 gold particles: a heap at rest on the floor of the lower bulb --- */
  const gold = [];
  {
    const rand = mulberry32(seed + 2);
    const dx = R_GOLD * 2.5; // centre to centre within a row
    const dy = R_GOLD * 2.15; // row to row; successive rows are staggered
    ROWS.forEach((n, row) => {
      const y = BOTTOM - R_GOLD * 1.7 - row * dy;
      for (let j = 0; j < n; j++) {
        gold.push({
          x: CX + (j - (n - 1) / 2) * dx + (rand() - 0.5) * 0.002,
          y: y + (rand() - 0.5) * 0.003,
        });
      }
    });
  }
  if (gold.length !== VOTERS) throw new Error(`${gold.length} gold particles, expected ${VOTERS}`);
  for (const g of gold) {
    if (g.y - R_GOLD <= NECK) throw new Error("a gold particle is not below the neck");
    if (g.y + R_GOLD >= BOTTOM) throw new Error("a gold particle is below the floor");
    if (Math.abs(g.x - CX) + R_GOLD * 1.5 > lowerHalfWidth(g.y)) throw new Error("a gold particle touches the glass");
  }
  for (let i = 0; i < gold.length; i++) {
    for (let j = i + 1; j < gold.length; j++) {
      if (Math.hypot(gold[i].x - gold[j].x, gold[i].y - gold[j].y) < R_GOLD * 2.1) {
        throw new Error(`gold particles ${i} and ${j} overlap (seed ${seed})`);
      }
    }
  }

  /* --- the watermark: a sparse cream dust, tone on tone --- */
  const dust = [];
  {
    const rand = mulberry32(seed + 4);
    for (let k = 0; k < 520; k++) {
      dust.push({
        x: -1.4 + rand() * 3.4,
        y: -0.6 + rand() * 2.2,
        r: 0.0012 + rand() * 0.002,
        o: 0.04 + rand() * 0.07,
      });
    }
  }
  return { glass, gold, dust };
}

const SCENE = buildScene(SEED);

/** The scene placed on a card: unit (0,0) at (ox,oy), 1 unit = s px. */
function scene({ s, ox, oy }) {
  const dots = (list) =>
    list
      .map((p) => `<circle cx="${f2(ox + p.x * s)}" cy="${f2(oy + p.y * s)}" r="${f2(p.r * s)}" fill-opacity="${p.o.toFixed(3)}"/>`)
      .join("");
  const gold = SCENE.gold
    .map((p) => `<circle cx="${f2(ox + p.x * s)}" cy="${f2(oy + p.y * s)}" r="${f2(R_GOLD * s)}"/>`)
    .join("");
  return (
    `<g fill="${CREAM}">${dots(SCENE.dust)}${dots(SCENE.glass)}</g>` +
    `<g fill="${GOLD}">${gold}</g>`
  );
}

// `line` is the sentence on one line (Telegram); `lines` is the same sentence
// broken in two for the narrower text column of the X card.
const TEXT = {
  en: {
    kicker: "G1 · executed",
    big: "60 / 40",
    line: "Of the BNB from fees: 60% to stakers, 40% to the treasury",
    lines: ["Of the BNB from fees:", "60% to stakers, 40% to the treasury"],
  },
  it: {
    kicker: "G1 · eseguita",
    big: "60 / 40",
    line: "Dei BNB delle fee: 60% agli staker, 40% alla treasury",
    lines: ["Dei BNB delle fee:", "60% agli staker, 40% alla treasury"],
  },
};

/* ============ X card 1600×900 ============ */
function xCard(lang) {
  const t = TEXT[lang];
  const x = 120;
  return head(1600, 900) +
    `<rect width="1600" height="900" fill="${NAVY}"/>` +
    scene({ s: 800, ox: 800, oy: 44 }) +
    coin(70, 70, 96, { coinFill: CARD }) +
    T(x, 330, t.kicker, { size: 48, weight: 700, fill: CREAM }) +
    T(x - 5, 470, t.big, { size: 132, weight: 900, fill: GOLD }) +
    T(x, 546, t.lines[0], { size: 30, weight: 500, fill: CREAM, op: 0.72 }) +
    T(x, 588, t.lines[1], { size: 30, weight: 500, fill: CREAM, op: 0.72 }) +
    `</svg>`;
}

/* ============ Telegram card 1200×1200 ============ */
function tgCard(lang) {
  const t = TEXT[lang];
  const cx = 600;
  return head(1200, 1200) +
    `<rect width="1200" height="1200" fill="${NAVY}"/>` +
    scene({ s: 780, ox: cx - CX * 780, oy: 36 }) +
    coin(60, 60, 96, { coinFill: CARD }) +
    T(cx, 902, t.kicker, { size: 46, weight: 700, fill: CREAM, anchor: "middle" }) +
    T(cx, 1030, t.big, { size: 124, weight: 900, fill: GOLD, anchor: "middle" }) +
    T(cx, 1104, t.line, { size: 32, weight: 500, fill: CREAM, anchor: "middle", op: 0.72 }) +
    `</svg>`;
}

/* ============ RENDER ============ */
const jobs = [
  ["g1_executed_X_en.png", xCard("en")],
  ["g1_executed_TG_en.png", tgCard("en")],
  ["g1_executed_TG_it.png", tgCard("it")],
];

for (const [name, svg] of jobs) {
  render(svg, `${OUT}/${name}`);
  console.log("ok", name);
}
console.log(`ALL DONE (seed ${SEED}, ${SCENE.gold.length} gold particles, all in the lower bulb)`);
