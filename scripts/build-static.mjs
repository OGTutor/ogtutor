// Builds the hand-designed SVGs (hero banner, divider, stack chips).
// Offline, no dependencies: `node scripts/build-static.mjs`.
import { mkdirSync, writeFileSync } from "node:fs";
import { THEMES, MONO, SANS, esc, rng, f } from "./theme.mjs";

const OUT = new URL("../assets/", import.meta.url);
mkdirSync(new URL("chips/", OUT), { recursive: true });

const NAME = "DANIL CHERNENKO";
const HANDLE = "@OGTutor";
const ROLES = [
  "Full-stack engineer: idea to production",
  "Shipping iOS apps with React Native + Expo",
  "Edge apps on Cloudflare Workers",
  "Rust · TypeScript · C++",
  "Web3 & smart contracts",
  "Building games in Unreal Engine",
];

// ---------- hero ----------
function typingLayer(t, { cx, y, size }) {
  const cw = size * 0.6; // forced monospace advance via textLength
  const TYPE = 0.06, HOLD = 2.0, DEL = 0.028, GAP = 0.4;
  const slots = [];
  let t0 = 0;
  for (const line of ROLES) {
    const n = [...line].length;
    slots.push({ line, n, start: t0 });
    t0 += n * TYPE + HOLD + n * DEL + GAP;
  }
  const total = t0;
  const k = (s) => (s / total).toFixed(5);

  let texts = "";
  let defs = "";
  const cursorPts = [];
  slots.forEach((s, i) => {
    const w = s.n * cw;
    const x0 = cx - w / 2;
    const pts = [[0, 0]];
    for (let c = 1; c <= s.n; c++) pts.push([s.start + c * TYPE, c * cw]);
    const delStart = s.start + s.n * TYPE + HOLD;
    for (let c = s.n - 1; c >= 0; c--) pts.push([delStart + (s.n - c) * DEL, c * cw]);
    // cursor x follows the visible text edge during this slot
    cursorPts.push([s.start, x0]);
    for (const [tt, ww] of pts.slice(1)) cursorPts.push([tt, x0 + ww]);
    const times = pts.map((p) => k(p[0])).concat("1");
    const vals = pts.map((p) => f(p[1])).concat("0");
    defs += `<clipPath id="tc${i}"><rect x="${f(x0)}" y="${y - size}" height="${size * 1.4}" width="0"><animate attributeName="width" calcMode="discrete" dur="${total.toFixed(2)}s" repeatCount="indefinite" keyTimes="0;${times.slice(1).join(";")}" values="${vals.join(";")}"/></rect></clipPath>`;
    texts += `<text clip-path="url(#tc${i})" x="${f(x0)}" y="${y}" textLength="${f(w)}" lengthAdjust="spacingAndGlyphs" font-family="${MONO}" font-size="${size}" font-weight="600" fill="${t.cyan}" filter="url(#soft)">${esc(s.line)}</text>`;
  });
  cursorPts.sort((a, b) => a[0] - b[0]);
  const ct = ["0"].concat(cursorPts.slice(1).map((p) => k(p[0])));
  const cv = [cursorPts[0][1]].concat(cursorPts.slice(1).map((p) => p[1])).map(f);
  const cursor = `<rect class="blink" x="${cv[0]}" y="${y - size * 0.85}" width="${f(size * 0.5)}" height="${f(size * 1.05)}" rx="2" fill="${t.pink}" filter="url(#soft)"><animate attributeName="x" calcMode="discrete" dur="${total.toFixed(2)}s" repeatCount="indefinite" keyTimes="${ct.join(";")}" values="${cv.join(";")}"/></rect>`;
  return { defs, body: texts + cursor };
}

function hero(mode) {
  const t = THEMES[mode];
  const W = 1200, H = 360, HZ = 262, VX = W / 2;
  const r = rng(7);

  // perspective grid: verticals from the vanishing point, horizontals scrolling toward the viewer
  let grid = "";
  for (let i = -14; i <= 14; i++) {
    const xb = VX + i * 95;
    grid += `<line x1="${VX}" y1="${HZ}" x2="${xb}" y2="${H + 40}"/>`;
  }
  const N = 9, depth = H - HZ + 10;
  const yAt = (p) => HZ + depth * p * p;
  for (let i = 0; i < N; i++) {
    const samples = [0, 0.25, 0.5, 0.75, 1].map((ph) => f(yAt((i + ph) / N)));
    grid += `<line x1="0" x2="${W}" y1="${samples[0]}" y2="${samples[0]}"><animate attributeName="y1" dur="2.6s" repeatCount="indefinite" values="${samples.join(";")}"/><animate attributeName="y2" dur="2.6s" repeatCount="indefinite" values="${samples.join(";")}"/></line>`;
  }

  let stars = "";
  for (let i = 0; i < 46; i++) {
    const x = f(r() * W), y = f(r() * (HZ - 30)), rad = f(0.6 + r() * 1.4);
    const d = (2 + r() * 4).toFixed(1), dl = (r() * 4).toFixed(1);
    stars += `<circle cx="${x}" cy="${y}" r="${rad}" style="animation-duration:${d}s;animation-delay:-${dl}s" class="tw"/>`;
  }

  const typing = typingLayer(t, { cx: VX, y: 214, size: 28 });
  const bracket = (x, y, sx, sy) =>
    `<path d="M${x} ${y + sy * 22}V${y}H${x + sx * 22}" fill="none" stroke="${t.cyan}" stroke-width="2" opacity=".7"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${NAME}: full-stack, mobile, Web3 and game developer">
<title>${NAME} | ${HANDLE}</title>
<style>
.tw{fill:${t.text};animation:tw ease-in-out infinite}
@keyframes tw{0%,100%{opacity:.15}50%{opacity:.9}}
.blink{animation:bl 1s steps(1) infinite}
@keyframes bl{50%{opacity:0}}
.flick{animation:fl 6s linear infinite}
@keyframes fl{0%,18%,22%,62%,64%,100%{opacity:1}20%,63%{opacity:.55}}
.drift1{animation:d1 14s ease-in-out infinite alternate}
.drift2{animation:d2 17s ease-in-out infinite alternate}
@keyframes d1{to{transform:translate(120px,30px)}}
@keyframes d2{to{transform:translate(-140px,-20px)}}
.pulse{animation:pu 1.6s ease-in-out infinite;transform-origin:1112px 44px}
@keyframes pu{50%{opacity:.35}}
</style>
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.bg0}"/><stop offset="1" stop-color="${t.bg1}"/></linearGradient>
<radialGradient id="gp"><stop offset="0" stop-color="${t.pink}" stop-opacity="${0.42 * t.glow}"/><stop offset="1" stop-color="${t.pink}" stop-opacity="0"/></radialGradient>
<radialGradient id="gc"><stop offset="0" stop-color="${t.cyan}" stop-opacity="${0.38 * t.glow}"/><stop offset="1" stop-color="${t.cyan}" stop-opacity="0"/></radialGradient>
<linearGradient id="name" x1="0" y1="0" x2="1200" y2="0" gradientUnits="userSpaceOnUse">
<stop offset="0" stop-color="${t.pink}"/><stop offset=".33" stop-color="${t.violet}"/><stop offset=".66" stop-color="${t.cyan}"/><stop offset="1" stop-color="${t.pink}"/>
<animateTransform attributeName="gradientTransform" type="translate" values="-600 0;0 0;-600 0" dur="10s" repeatCount="indefinite"/>
</linearGradient>
<linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".25" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="1"/></linearGradient>
<mask id="gm"><rect x="0" y="${HZ}" width="${W}" height="${H - HZ}" fill="url(#fade)"/></mask>
<filter id="glow" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="${mode === "dark" ? 5 : 1.6}" result="b"/><feComponentTransfer in="b" result="bb"><feFuncA type="linear" slope="${mode === "dark" ? 1.1 : 0.5}"/></feComponentTransfer><feMerge><feMergeNode in="bb"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="soft" x="-10%" y="-50%" width="120%" height="200%"><feGaussianBlur stdDeviation="${2.2 * t.glow + 0.3}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="line" x="-5%" y="-400%" width="110%" height="900%"><feGaussianBlur stdDeviation="3"/></filter>
${typing.defs}
</defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/>
<g class="drift1"><circle cx="230" cy="110" r="300" fill="url(#gp)"/></g>
<g class="drift2"><circle cx="980" cy="250" r="320" fill="url(#gc)"/></g>
${stars}
<g mask="url(#gm)" stroke="${t.grid}" stroke-width="1.3" opacity="${mode === "dark" ? 0.75 : 0.5}">${grid}</g>
<line x1="0" x2="${W}" y1="${HZ}" y2="${HZ}" stroke="${t.pink}" stroke-width="6" filter="url(#line)" opacity="${0.9 * t.glow + 0.1}"/>
<line x1="0" x2="${W}" y1="${HZ}" y2="${HZ}" stroke="${t.pink}" stroke-width="1.5"/>
${bracket(24, 24, 1, 1)}${bracket(W - 24, 24, -1, 1)}
<text x="52" y="50" font-family="${MONO}" font-size="15" fill="${t.muted}">~/ogtutor $ whoami</text>
<circle class="pulse" cx="1040" cy="45" r="5" fill="${t.lime}"/>
<text x="1054" y="50" font-family="${MONO}" font-size="15" fill="${t.muted}">shipping</text>
<text x="${VX}" y="96" text-anchor="middle" font-family="${MONO}" font-size="18" letter-spacing="6" fill="${t.muted}">${HANDLE}</text>
<g class="flick" filter="url(#glow)">
<text x="${VX}" y="160" text-anchor="middle" textLength="780" lengthAdjust="spacing" font-family="${SANS}" font-size="66" font-weight="800" fill="url(#name)">${NAME}</text>
</g>
${typing.body}
</svg>
`;
}

// ---------- divider ----------
function divider(mode) {
  const t = THEMES[mode];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="14" viewBox="0 0 1200 14" role="img" aria-label="divider">
<defs>
<linearGradient id="l" x1="0" x2="1"><stop offset="0" stop-color="${t.pink}" stop-opacity="0"/><stop offset=".2" stop-color="${t.pink}"/><stop offset=".5" stop-color="${t.violet}"/><stop offset=".8" stop-color="${t.cyan}"/><stop offset="1" stop-color="${t.cyan}" stop-opacity="0"/></linearGradient>
<radialGradient id="s"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="${t.cyan}"/><stop offset="1" stop-color="${t.cyan}" stop-opacity="0"/></radialGradient>
<filter id="b"><feGaussianBlur stdDeviation="2"/></filter>
</defs>
<rect x="0" y="6" width="1200" height="2" fill="url(#l)" opacity=".9"/>
<rect x="0" y="5" width="1200" height="4" fill="url(#l)" filter="url(#b)" opacity="${0.7 * t.glow}"/>
<ellipse cy="7" rx="70" ry="5" fill="url(#s)"><animate attributeName="cx" values="-80;1280" dur="4.5s" repeatCount="indefinite"/></ellipse>
</svg>
`;
}

// ---------- chips (stack items without an icon) ----------
// Theme-agnostic dark tiles, same height as the 48px skill icons.
const CHIPS = {
  "react-native-expo": "React Native · Expo",
  drizzle: "Drizzle ORM",
  playwright: "Playwright",
  "ai-tooling": "AI agents · LLM tooling",
  evm: "Ethereum · EVM",
  wallets: "Wallets · JSON-RPC",
  axum: "Axum",
};
function chip(label, i) {
  const t = THEMES.dark;
  const w = Math.round([...label].length * 9.6 + 34);
  const a = [t.pink, t.violet, t.cyan][i % 3], b = [t.cyan, t.pink, t.violet][i % 3];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="48" viewBox="0 0 ${w} 48" role="img" aria-label="${esc(label)}">
<defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
<rect x="1" y="1" width="${w - 2}" height="46" rx="11" fill="#242938"/>
<rect x="1.5" y="1.5" width="${w - 3}" height="45" rx="10.5" fill="none" stroke="url(#g)" stroke-width="1.6"/>
<text x="${w / 2}" y="29.5" text-anchor="middle" font-family="${MONO}" font-size="15" font-weight="600" fill="#f2efff">${esc(label)}</text>
</svg>
`;
}

for (const mode of ["dark", "light"]) {
  writeFileSync(new URL(`hero-${mode}.svg`, OUT), hero(mode));
  writeFileSync(new URL(`divider-${mode}.svg`, OUT), divider(mode));
}
Object.entries(CHIPS).forEach(([k, v], i) => writeFileSync(new URL(`chips/${k}.svg`, OUT), chip(v, i)));
console.log("static assets written");
