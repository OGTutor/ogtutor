// Shared neon palette for every generated SVG.
export const THEMES = {
  dark: {
    bg0: "#05040d",
    bg1: "#110c2b",
    panel: "#0c0a1f",
    border: "#2a2350",
    text: "#efeaff",
    muted: "#9b93c9",
    grid: "#ff2bd6",
    pink: "#ff2bd6",
    violet: "#8b5cff",
    cyan: "#22e6ff",
    lime: "#b6ff3b",
    glow: 1,
  },
  light: {
    bg0: "#fdfcff",
    bg1: "#eef1ff",
    panel: "#ffffff",
    border: "#ddd6fe",
    text: "#1b1636",
    muted: "#5f5a80",
    grid: "#b4009a",
    pink: "#d1008f",
    violet: "#6a2cff",
    cyan: "#0088b0",
    lime: "#4d8a00",
    glow: 0.45,
  },
};

export const MONO = "'JetBrains Mono','Fira Code','SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace";
export const SANS = "'Segoe UI','Inter',-apple-system,'Helvetica Neue',Arial,sans-serif";

export const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Deterministic pseudo-random so regenerated files do not churn in git.
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const f = (n) => Number(n.toFixed(2));
