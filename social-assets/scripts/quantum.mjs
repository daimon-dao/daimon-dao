import fs from "node:fs";
import crypto from "node:crypto";
import { coin, render } from "./lib.mjs";

// "Post-quantum" cards (December 2026). Unlike the g1_* cards, the art is not
// generated here: the three SVG sources were drawn outside this repository and
// live next to their PNGs, in ../quantum_*.svg. This script does two things:
//
//   1. it puts the logo in the top-left corner of each source, between the two
//      marker comments below. The logo comes from ../brand/daimon-logo.svg
//      through lib.mjs, untouched, in the same 96 px medallion and at the same
//      place as g1_result.mjs and g1_executed.mjs. Nothing else in the file is
//      changed: with the marked block taken out, each source must still have
//      the SHA-256 it had when it was received, or the script stops;
//   2. it renders the PNGs with the same toolchain as the other cards (resvg +
//      Inter from fonts/use: Regular and SemiBold only). The bar and the angle
//      bracket of the two ket labels are strokes in the sources, not text:
//      Inter has no U+27E9.
//
//   node quantum.mjs   -> out/quantum_X_en.png  (1600 x 900)
//                         out/quantum_TG_en.png (1200 x 1200)
//                         out/quantum_TG_it.png (1200 x 1200)
//
// The script can be run again: it replaces the marked block, it never adds a
// second one.

const BEGIN = "<!-- daimon-logo:begin (social-assets/scripts/quantum.mjs) -->";
const END = "<!-- daimon-logo:end -->";
const CARD = "#111b3a"; // the medallion's own disc, as in g1_result.mjs
const SIZE = 96;
const CLEAR = 12; // px kept free around the medallion

const CARDS = [
  { name: "quantum_X_en", w: 1600, h: 900, x: 70, y: 70, sha256: "83a19512def530b85572a9a3015c75d81551d1cbbee3a7abb31266360aa3c291" },
  { name: "quantum_TG_en", w: 1200, h: 1200, x: 60, y: 60, sha256: "34600ceaac3dba8f964ff1f65ee9a11e79e62c4861c39a4dbaa47f226aaad4ad" },
  { name: "quantum_TG_it", w: 1200, h: 1200, x: 60, y: 60, sha256: "31ec66f252e11c1e2b029cd999c7a4edf34c631675d8ec832648be135359a187" },
];

const OUT = process.env.QUANTUM_OUT || "out";
fs.mkdirSync(OUT, { recursive: true });

const sha256 = (s) => crypto.createHash("sha256").update(s, "utf8").digest("hex");

/** The source as it was received: the file without the marked logo block. */
function original(svg, name) {
  const a = svg.indexOf(BEGIN);
  const b = svg.indexOf(END);
  if (a === -1 && b === -1) return svg;
  if (a === -1 || b < a) throw new Error(`${name}: logo markers are broken`);
  if (svg.indexOf(BEGIN, a + 1) !== -1) throw new Error(`${name}: more than one logo block`);
  return svg.slice(0, a) + svg.slice(b + END.length);
}

/** The art must stay clear of the medallion (text and strokes are checked on the render). */
function checkClear(svg, c) {
  const x0 = c.x - CLEAR, y0 = c.y - CLEAR, x1 = c.x + SIZE + CLEAR, y1 = c.y + SIZE + CLEAR;
  const re = /<circle cx="([-\d.]+)" cy="([-\d.]+)" r="([-\d.]+)" fill="(#[0-9a-f]{6})"(?: opacity="([\d.]+)")?\/>/g;
  let m, n = 0;
  while ((m = re.exec(svg))) {
    n++;
    const [cx, cy, r] = [m[1], m[2], m[3]].map(Number);
    const grid = m[3] === "1.1" && m[5] === "0.07"; // the background dot grid
    if (grid) continue;
    if (cx + r > x0 && cx - r < x1 && cy + r > y0 && cy - r < y1) {
      throw new Error(`${c.name}: a circle of the art at ${cx},${cy} is under the logo`);
    }
  }
  if (n !== (svg.match(/<circle /g) || []).length) throw new Error(`${c.name}: a circle was not read`);
}

for (const c of CARDS) {
  const file = new URL(`../${c.name}.svg`, import.meta.url);
  const src = original(fs.readFileSync(file, "utf8"), c.name);
  const got = sha256(src);
  if (got !== c.sha256) throw new Error(`${c.name}: the art is not the received source (sha256 ${got})`);
  if (!src.endsWith("</svg>")) throw new Error(`${c.name}: unexpected end of file`);
  if (!src.startsWith(`<svg xmlns="http://www.w3.org/2000/svg" width="${c.w}" height="${c.h}" viewBox="0 0 ${c.w} ${c.h}">`)) {
    throw new Error(`${c.name}: unexpected size`);
  }
  checkClear(src, c);

  const logo = coin(c.x, c.y, SIZE, { coinFill: CARD }).replace(/\r\n/g, "\n");
  const svg = src.slice(0, -"</svg>".length) + BEGIN + logo + END + "</svg>";
  if (original(svg, c.name) !== src) throw new Error(`${c.name}: the logo block does not come out clean`);
  fs.writeFileSync(file, svg);

  render(svg, `${OUT}/${c.name}.png`);
  console.log("ok", `${c.name}.png`, `logo ${SIZE} px at ${c.x},${c.y}`, `art sha256 ${got}`);
}
console.log("ALL DONE");
