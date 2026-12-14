// Redraws the language pie + legend inside the 3D contribution graphs.
// github-profile-3d-contrib colours the pie from per-repo commit contributions,
// but GitHub's API reports private-repo contributions only as an anonymous
// "restricted" count, so the pie only ever saw public repos. This swaps it for
// the byte shares across all owned repos that build-stats.mjs wrote to
// assets/generated/languages.json. Skips quietly if anything doesn't match.
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";

const DIR = new URL("../profile-3d-contrib/", import.meta.url);
const DATA = new URL("../assets/generated/languages.json", import.meta.url);

if (!existsSync(DATA)) {
  console.log("patch-3d-langs: no languages.json, skipping");
  process.exit(0);
}
const { allRepos, languages } = JSON.parse(readFileSync(DATA, "utf8"));
if (!allRepos || !languages?.length) {
  console.log("patch-3d-langs: language data has no private repos, keeping the original pie");
  process.exit(0);
}

const R = 117, r = 65; // same radii as the original pie
const n = (v) => +v.toFixed(3);
const pt = (rad, a) => `${n(rad * Math.sin(a))},${n(-rad * Math.cos(a))}`;
const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const fade = (i) => `<animate attributeName="fill-opacity" values="0;1" dur="${(0.8 + i * 0.25).toFixed(2)}s" repeatCount="1"></animate>`;

let a0 = 0;
const slices = languages
  .map((l, i) => {
    const a1 = Math.min(a0 + (l.pct / 100) * 2 * Math.PI, 2 * Math.PI - 1e-6);
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const d = `M${pt(R, a0)}A${R},${R},0,${large},1,${pt(R, a1)}L${pt(r, a1)}A${r},${r},0,${large},0,${pt(r, a0)}Z`;
    a0 = a1;
    return `<path d="${d}" style="fill: ${l.color};" class="stroke-bg" stroke-width="2px"><title>${esc(l.name)} ${l.pct.toFixed(1)}%</title>${fade(i)}</path>`;
  })
  .join("");

// legend rows centred on the pie (centre y = 130), like the original layout
const row = 32.5, box = row * (2 / 3);
const top = 130 - (languages.length * row) / 2;
const legend = languages
  .map((l, i) => {
    const y = top + i * row;
    return `<rect x="0" y="${n(y + (row - box) / 2)}" width="${n(box)}" height="${n(box)}" fill="${l.color}" class="stroke-bg" stroke-width="1px">${fade(i)}</rect>` +
      `<text dominant-baseline="middle" x="${n(box + 8)}" y="${n(y + row / 2)}" class="fill-fg" font-size="${n(box)}px">${esc(l.name)} <tspan fill-opacity="0.6">${l.pct.toFixed(1)}%</tspan>${fade(i)}</text>`;
  })
  .join("");

const LEGEND_OPEN = '<g transform="translate(273, 0)">';
const PIE_OPEN = '<g transform="translate(130, 130)">';
let patched = 0;
for (const file of readdirSync(DIR).filter((f) => f.endsWith(".svg"))) {
  const url = new URL(file, DIR);
  const svg = readFileSync(url, "utf8");
  const ls = svg.indexOf(LEGEND_OPEN);
  const ps = svg.indexOf(PIE_OPEN, ls);
  const pe = ps < 0 ? -1 : svg.indexOf("</g>", ps);
  if (ls < 0 || ps < 0 || pe < 0 || svg.slice(ls, ps).split("<g").length !== 2) {
    console.log(`patch-3d-langs: ${file}: pie markup not found, left as is`);
    continue;
  }
  const out = svg.slice(0, ls) + `${LEGEND_OPEN}${legend}</g>${PIE_OPEN}${slices}</g>` + svg.slice(pe + 4);
  writeFileSync(url, out);
  patched++;
}
console.log(`patch-3d-langs: ${patched} file(s) patched with ${languages.length} languages`);
