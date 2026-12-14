// Builds the stats / languages / activity cards from the GitHub GraphQL API.
// Runs daily in GitHub Actions with the PROFILE_TOKEN secret (read-only personal
// token, so private repos count toward languages), falling back to GITHUB_TOKEN.
// Only aggregate language shares are published, never private repo names.
// Local run: GITHUB_TOKEN=$(gh auth token) node scripts/build-stats.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { THEMES, MONO, SANS, esc, f } from "./theme.mjs";

const LOGIN = process.env.PROFILE_LOGIN || "OGTutor";
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
if (!TOKEN) throw new Error("GITHUB_TOKEN is required");
const OUT = new URL("../assets/generated/", import.meta.url);
mkdirSync(OUT, { recursive: true });

async function gql(query, variables = {}) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { authorization: `bearer ${TOKEN}`, "content-type": "application/json", "user-agent": "profile-cards" },
      body: JSON.stringify({ query, variables }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && !json.errors) return json.data;
    if (attempt >= 3) throw new Error(`GraphQL ${res.status}: ${JSON.stringify(json.errors || json)}`);
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
}

const main = await gql(
  `query($login:String!){user(login:$login){
    createdAt followers{totalCount}
    contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}
    repositories(first:100,ownerAffiliations:OWNER,privacy:PUBLIC,isFork:false){totalCount nodes{stargazerCount}}
  }}`,
  { login: LOGIN },
);
const u = main.user;

// languages: every owned non-fork repo the token can see (private ones too with PROFILE_TOKEN)
const langRepos = [];
for (let after = null; ; ) {
  const d = await gql(
    `query($login:String!,$after:String){user(login:$login){
      repositories(first:100,after:$after,ownerAffiliations:OWNER,isFork:false){
        pageInfo{hasNextPage endCursor}
        nodes{isPrivate languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name color}}}}}
    }}`,
    { login: LOGIN, after },
  );
  const page = d.user.repositories;
  langRepos.push(...page.nodes);
  if (!page.pageInfo.hasNextPage) break;
  after = page.pageInfo.endCursor;
}
const sawPrivate = langRepos.some((r) => r.isPrivate);

// all-time contributions, one calendar year per request
let allTime = 0;
const firstYear = new Date(u.createdAt).getUTCFullYear();
const thisYear = new Date().getUTCFullYear();
for (let y = firstYear; y <= thisYear; y++) {
  const d = await gql(
    `query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){contributionsCollection(from:$from,to:$to){contributionCalendar{totalContributions}}}}`,
    { login: LOGIN, from: `${y}-01-01T00:00:00Z`, to: `${y}-12-31T23:59:59Z` },
  );
  allTime += d.user.contributionsCollection.contributionCalendar.totalContributions;
}

const cal = u.contributionsCollection.contributionCalendar;
const days = cal.weeks.flatMap((w) => w.contributionDays).sort((a, b) => a.date.localeCompare(b.date));

function streaks(ds) {
  let longest = 0, run = 0;
  for (const d of ds) {
    run = d.contributionCount > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  let current = 0;
  let i = ds.length - 1;
  if (i >= 0 && ds[i].contributionCount === 0) i--; // today may still be empty
  for (; i >= 0 && ds[i].contributionCount > 0; i--) current++;
  return { longest, current };
}
const st = streaks(days);
const stars = u.repositories.nodes.reduce((s, r) => s + r.stargazerCount, 0);

const langBytes = new Map();
const langColor = new Map();
for (const r of langRepos)
  for (const e of r.languages.edges) {
    langBytes.set(e.node.name, (langBytes.get(e.node.name) || 0) + e.size);
    if (e.node.color) langColor.set(e.node.name, e.node.color);
  }
const langTotal = [...langBytes.values()].reduce((a, b) => a + b, 0) || 1;
let langs = [...langBytes.entries()].sort((a, b) => b[1] - a[1]);
const top = langs.slice(0, 5).map(([name, b]) => ({ name, pct: (b / langTotal) * 100 }));
const rest = 100 - top.reduce((s, l) => s + l.pct, 0);
if (rest > 0.05) top.push({ name: "Other", pct: rest });

// aggregate shares for scripts/patch-3d-langs.mjs (the 3D graph's pie)
{
  const pie = langs.slice(0, 7).map(([name, b]) => ({ name, color: langColor.get(name) || "#8b949e", pct: (b / langTotal) * 100 }));
  const pieRest = 100 - pie.reduce((s, l) => s + l.pct, 0);
  if (pieRest > 0.05) pie.push({ name: "Other", color: "#8b949e", pct: pieRest });
  writeFileSync(new URL("languages.json", OUT), JSON.stringify({ allRepos: sawPrivate, languages: pie }, null, 2) + "\n");
}

const updated = new Date().toISOString().slice(0, 10);
const fmt = (n) => n.toLocaleString("en-US");

// ---------- shared card chrome ----------
function card(t, mode, W, H, title, body, extraDefs = "") {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>
.in{opacity:0;animation:in .7s ease-out forwards}
@keyframes in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.lbl{font-family:${MONO};font-size:12px;fill:${t.muted};letter-spacing:.5px}
.ttl{font-family:${MONO};font-size:13px;font-weight:700;fill:${t.text};letter-spacing:2.5px}
</style>
<defs>
<linearGradient id="bd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.pink}"/><stop offset=".5" stop-color="${t.violet}"/><stop offset="1" stop-color="${t.cyan}"/></linearGradient>
<linearGradient id="bgc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.bg0}"/><stop offset="1" stop-color="${t.bg1}"/></linearGradient>
<linearGradient id="num" x1="0" x2="1"><stop offset="0" stop-color="${t.pink}"/><stop offset="1" stop-color="${t.cyan}"/></linearGradient>
<pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="${t.muted}" opacity="${mode === "dark" ? 0.18 : 0.22}"/></pattern>
<filter id="ng" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="${mode === "dark" ? 3 : 1}" result="b"/><feComponentTransfer in="b" result="bb"><feFuncA type="linear" slope="${mode === "dark" ? 0.9 : 0.35}"/></feComponentTransfer><feMerge><feMergeNode in="bb"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
${extraDefs}
</defs>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="16" fill="url(#bgc)"/>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="16" fill="url(#dots)"/>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="16" fill="none" stroke="url(#bd)" stroke-width="1.5" opacity=".85"/>
<path d="M22 24l5 -5 5 5 -5 5z" fill="url(#num)"/>
<text x="40" y="29" class="ttl">${esc(title)}</text>
<text x="${W - 22}" y="29" text-anchor="end" class="lbl" opacity=".75">${updated}</text>
${body}
</svg>
`;
}

function statsCard(mode) {
  const t = THEMES[mode];
  const W = 420, H = 230;
  const items = [
    [fmt(cal.totalContributions), "contributions · 12 mo"],
    [fmt(allTime), "contributions · all time"],
    [`${st.current}d`, "current streak"],
    [`${st.longest}d`, "longest streak · 12 mo"],
    [fmt(u.repositories.totalCount), "public repos"],
    [fmt(stars), "stars earned"],
  ];
  const body = items
    .map(([v, l], i) => {
      const x = 26 + (i % 2) * 196, y = 78 + Math.floor(i / 2) * 50;
      return `<g class="in" style="animation-delay:${(0.1 + i * 0.12).toFixed(2)}s"><text x="${x}" y="${y}" font-family="${SANS}" font-size="26" font-weight="800" fill="url(#num)" filter="url(#ng)">${esc(v)}</text><text x="${x}" y="${y + 17}" class="lbl">${esc(l)}</text></g>`;
    })
    .join("\n");
  return card(t, mode, W, H, "GITHUB PULSE", body);
}

function langsCard(mode) {
  const t = THEMES[mode];
  const W = 420, H = 230;
  const colors = [t.pink, t.violet, t.cyan, t.lime, "#ff9f1c", t.muted];
  const bx = 26, bw = W - 52, by = 54;
  let x = bx, segs = "";
  top.forEach((l, i) => {
    const w = (l.pct / 100) * bw;
    segs += `<rect x="${f(x)}" y="${by}" width="${f(Math.max(w - 2, 0.5))}" height="12" fill="${colors[i]}"><animate attributeName="width" from="0" to="${f(Math.max(w - 2, 0.5))}" dur="1s" begin="${(i * 0.15).toFixed(2)}s" fill="freeze"/></rect>`;
    x += w;
  });
  const legend = top
    .map((l, i) => {
      const lx = 26 + (i % 2) * 196, ly = 104 + Math.floor(i / 2) * 36;
      return `<g class="in" style="animation-delay:${(0.3 + i * 0.1).toFixed(2)}s"><circle cx="${lx + 6}" cy="${ly - 5}" r="6" fill="${colors[i]}" filter="url(#ng)"/><text x="${lx + 20}" y="${ly}" font-family="${SANS}" font-size="15" font-weight="600" fill="${t.text}">${esc(l.name)}</text><text x="${lx + 20}" y="${ly + 16}" class="lbl">${l.pct.toFixed(1)}%</text></g>`;
    })
    .join("\n");
  const body = `<clipPath id="bar"><rect x="${bx}" y="${by}" width="${bw}" height="12" rx="6"/></clipPath><rect x="${bx}" y="${by}" width="${bw}" height="12" rx="6" fill="${t.border}" opacity=".5"/><g clip-path="url(#bar)">${segs}</g>\n${legend}`;
  return card(t, mode, W, H, sawPrivate ? "LANGUAGES · ALL REPOS" : "LANGUAGES · PUBLIC REPOS", body);
}

function activityCard(mode) {
  const t = THEMES[mode];
  const W = 860, H = 270;
  const weeks = cal.weeks.map((w) => ({
    total: w.contributionDays.reduce((s, d) => s + d.contributionCount, 0),
    date: w.contributionDays[0].date,
  }));
  const L = 46, R = W - 26, T = 62, B = H - 44;
  const max = Math.max(4, ...weeks.map((w) => w.total));
  // integer tick step from 1-2-5 series so 4 ticks cover the max
  const mag = Math.pow(10, Math.floor(Math.log10(max / 4)));
  const tick = [1, 2, 5, 10].map((m) => m * mag).find((s) => s * 4 >= max && Number.isInteger(s)) || Math.ceil(max / 4);
  const nice = tick * 4;
  const X = (i) => L + (i / (weeks.length - 1)) * (R - L);
  const Y = (v) => B - (v / nice) * (B - T);
  const pts = weeks.map((w, i) => [X(i), Y(w.total)]);

  // Catmull-Rom → Bézier, control points clamped to the plot so the curve never dips below zero
  const clampY = (y) => Math.min(B, Math.max(T - 4, y));
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, clampY(p1[1] + (p2[1] - p0[1]) / 6)];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, clampY(p2[1] - (p3[1] - p1[1]) / 6)];
    d += ` C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  const area = `${d} L${f(R)} ${B} L${L} ${B} Z`;

  let gridLines = "";
  for (let k = 0; k <= 4; k++) {
    const v = (nice / 4) * k, y = Y(v);
    gridLines += `<line x1="${L}" x2="${R}" y1="${f(y)}" y2="${f(y)}" stroke="${t.muted}" stroke-opacity=".18" stroke-dasharray="3 5"/><text x="${L - 10}" y="${f(y + 4)}" text-anchor="end" class="lbl">${fmt(v)}</text>`;
  }
  let months = "";
  let lastM = "";
  weeks.forEach((w, i) => {
    const m = new Date(w.date + "T00:00:00Z").toLocaleString("en-US", { month: "short", timeZone: "UTC" });
    if (m !== lastM && i > 0 && i < weeks.length - 2) months += `<text x="${f(X(i))}" y="${B + 22}" text-anchor="middle" class="lbl">${m}</text>`;
    lastM = m;
  });
  const best = weeks.reduce((a, w) => (w.total > a.total ? w : a), weeks[0]);
  const last = pts[pts.length - 1];
  const defs = `<linearGradient id="ln" x1="0" x2="1"><stop offset="0" stop-color="${t.pink}"/><stop offset=".5" stop-color="${t.violet}"/><stop offset="1" stop-color="${t.cyan}"/></linearGradient>
<linearGradient id="ar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.violet}" stop-opacity="${mode === "dark" ? 0.45 : 0.25}"/><stop offset="1" stop-color="${t.cyan}" stop-opacity="0"/></linearGradient>
<style>.draw{stroke-dasharray:1;stroke-dashoffset:1;animation:dr 2.4s ease-out .2s forwards}@keyframes dr{to{stroke-dashoffset:0}}.fadein{opacity:0;animation:in 1.2s ease-out 1.2s forwards}.ping{animation:pg 1.8s ease-out infinite;transform-origin:${f(last[0])}px ${f(last[1])}px}@keyframes pg{from{transform:scale(1);opacity:.8}to{transform:scale(3.2);opacity:0}}</style>`;
  const body = `<text x="${W - 120}" y="29" text-anchor="end" class="lbl">${fmt(cal.totalContributions)} total · best week ${best.total}</text>
${gridLines}${months}
<path d="${area}" fill="url(#ar)" class="fadein"/>
<path d="${d}" fill="none" stroke="url(#ln)" stroke-width="3" stroke-linecap="round" pathLength="1" class="draw" filter="url(#ng)"/>
<circle cx="${f(last[0])}" cy="${f(last[1])}" r="5" fill="${t.cyan}" class="ping"/>
<circle cx="${f(last[0])}" cy="${f(last[1])}" r="4.5" fill="${t.cyan}" filter="url(#ng)"/>`;
  return card(t, mode, W, H, "CONTRIBUTIONS · LAST 12 MONTHS", body, defs);
}

for (const mode of ["dark", "light"]) {
  writeFileSync(new URL(`stats-${mode}.svg`, OUT), statsCard(mode));
  writeFileSync(new URL(`langs-${mode}.svg`, OUT), langsCard(mode));
  writeFileSync(new URL(`activity-${mode}.svg`, OUT), activityCard(mode));
}
console.log(`cards written: ${cal.totalContributions} contributions (12 mo), ${allTime} all-time, streak ${st.current}/${st.longest}`);
