import fs from "node:fs";
import { coin, render } from "./lib.mjs";

// "Migration: 14 days left" cards ("stat" type, Monday 14 Dec 2026): the time
// the migration window closes as the giant figure, its date above it. The
// figure is `migrationDeadline` 1798420124 = 2026-12-28 01:08:44 UTC, as
// recorded in docs/MAINNET_LAUNCH_RECORD.md. Same toolchain as g1_reminder.mjs
// (resvg + Inter from fonts/use: Medium, Bold and Black only); the logo comes
// from ../brand/daimon-logo.svg through lib.mjs, untouched, in the same 96 px
// medallion and at the same place as the G1 cards.
//
//   node migclose.mjs   -> out/migclose_X_en.png  (1600 x 900)
//                          out/migclose_TG_en.png (1200 x 1200)
//                          out/migclose_TG_it.png (1200 x 1200)
//
// Palette: navy #0a1128, gold #c9a227, cream #f5e9c8 (the medallion keeps its
// own disc, #111b3a, as in the G1 cards). One font (Inter).
// X safe zone: nothing on the edges, no text bottom-left (the avatar).

const NAVY = "#0a1128";
const CARD = "#111b3a";
const GOLD = "#c9a227";
const CREAM = "#f5e9c8";

const OUT = process.env.MIGCLOSE_OUT || "out";
fs.mkdirSync(OUT, { recursive: true });

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function T(x, y, s, { size = 40, weight = 700, fill = CREAM, anchor = "start", op = 1, spacing = 0 } = {}) {
  return `<text x="${x}" y="${y}" font-family="Inter" font-weight="${weight}" font-size="${size}" fill="${fill}" fill-opacity="${op}" text-anchor="${anchor}"${spacing ? ` letter-spacing="${spacing}"` : ""}>${esc(s)}</text>`;
}

// faint concentric rings, cream tone-on-tone (the only watermark allowed)
function faintRings(cx, cy, op = 0.035) {
  let r = "";
  for (const rad of [120, 200, 290, 400, 520]) {
    r += `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="none" stroke="${CREAM}" stroke-opacity="${op}" stroke-width="1.5"/>`;
  }
  return r;
}

const head = (w, h) =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`;

// `line` is the caption on one line (X); `lines` is the same caption broken
// at the full stop for the square Telegram card.
const TEXT = {
  en: {
    date: "28 December 2026",
    big: "01:08:44 UTC",
    line: "The window closes in code. The old DMX pool stays until then.",
    lines: ["The window closes in code.", "The old DMX pool stays until then."],
  },
  it: {
    date: "28 dicembre 2026",
    big: "01:08:44 UTC",
    line: "La finestra si chiude nel codice. La vecchia pool DMX resta fino ad allora.",
    lines: ["La finestra si chiude nel codice.", "La vecchia pool DMX resta fino ad allora."],
  },
};

/* ============ X card 1600×900 ============ */
function xCard(lang) {
  const t = TEXT[lang];
  const cx = 800;
  return head(1600, 900) +
    `<rect width="1600" height="900" fill="${NAVY}"/>` +
    faintRings(cx, 450) +
    coin(70, 70, 96, { coinFill: CARD }) +
    T(1530, 128, "daimon-dao", { size: 26, weight: 500, fill: CREAM, op: 0.5, anchor: "end" }) +
    T(cx, 318, t.date, { size: 52, weight: 700, fill: CREAM, anchor: "middle" }) +
    T(cx, 500, t.big, { size: 180, weight: 900, fill: GOLD, anchor: "middle" }) +
    T(cx, 600, t.line, { size: 40, weight: 500, fill: CREAM, anchor: "middle" }) +
    `</svg>`;
}

/* ============ Telegram card 1200×1200 ============ */
function tgCard(lang) {
  const t = TEXT[lang];
  const cx = 600;
  return head(1200, 1200) +
    `<rect width="1200" height="1200" fill="${NAVY}"/>` +
    faintRings(cx, 600) +
    coin(60, 60, 96, { coinFill: CARD }) +
    T(1140, 118, "daimon-dao", { size: 26, weight: 500, fill: CREAM, op: 0.5, anchor: "end" }) +
    T(cx, 468, t.date, { size: 50, weight: 700, fill: CREAM, anchor: "middle" }) +
    T(cx, 620, t.big, { size: 140, weight: 900, fill: GOLD, anchor: "middle" }) +
    T(cx, 724, t.lines[0], { size: 44, weight: 500, fill: CREAM, anchor: "middle" }) +
    T(cx, 784, t.lines[1], { size: 44, weight: 500, fill: CREAM, anchor: "middle" }) +
    `</svg>`;
}

/* ============ RENDER ============ */
const jobs = [
  ["migclose_X_en.png", xCard("en")],
  ["migclose_TG_en.png", tgCard("en")],
  ["migclose_TG_it.png", tgCard("it")],
];

for (const [name, svg] of jobs) {
  render(svg, `${OUT}/${name}`);
  console.log("ok", name);
}
console.log("ALL DONE");
