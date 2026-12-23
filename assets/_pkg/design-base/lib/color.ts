// Colors for the design checks: CSS color text → sRGB, and the WCAG 2.2 contrast ratio.
// Understood: #rgb #rgba #rrggbb #rrggbbaa, rgb()/rgba(), hsl()/hsla() (comma and space syntax), oklch(), oklab(),
// a bare "H S% L%" triplet (shadcn themes for Tailwind 3), white, black, transparent. Anything else → null.

export type RGBA = { r: number; g: number; b: number; a: number }; // sRGB, gamma-encoded, 0..1

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const num = (s: string, pctScale = 1): number => (s.endsWith('%') ? (parseFloat(s) / 100) * pctScale : parseFloat(s));

function args(s: string): { parts: string[]; alpha: number } | null {
  const inner = s.trim();
  let main = inner;
  let alpha = 1;
  const slash = inner.indexOf('/');
  if (slash >= 0) { main = inner.slice(0, slash); alpha = num(inner.slice(slash + 1).trim()); }
  const parts = main.split(/[\s,]+/).filter(Boolean);
  if (slash < 0 && parts.length === 4) alpha = num(parts.pop() as string);
  if (parts.length !== 3 || parts.some((p) => Number.isNaN(parseFloat(p))) || Number.isNaN(alpha)) return null;
  return { parts, alpha: clamp(alpha) };
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 360) + 360) % 360;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}

const encode = (x: number) => (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055);

function oklabToRgb(L: number, a: number, b: number): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bl = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  return [encode(clamp(r)), encode(clamp(g)), encode(clamp(bl))];
}

export function parseColor(text: string): RGBA | null {
  const s = text.trim().toLowerCase();
  if (s === 'white') return { r: 1, g: 1, b: 1, a: 1 };
  if (s === 'black') return { r: 0, g: 0, b: 0, a: 1 };
  if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  let m = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(s);
  if (m) {
    let h = m[1];
    if (h.length <= 4) h = [...h].map((c) => c + c).join('');
    const v = (i: number) => parseInt(h.slice(i, i + 2), 16) / 255;
    return { r: v(0), g: v(2), b: v(4), a: h.length === 8 ? v(6) : 1 };
  }
  m = /^(rgba?|hsla?|oklch|oklab)\((.*)\)$/.exec(s);
  if (m) {
    const p = args(m[2]);
    if (!p) return null;
    const [x, y, z] = p.parts;
    if (m[1].startsWith('rgb')) return { r: clamp(num(x, 255) / 255), g: clamp(num(y, 255) / 255), b: clamp(num(z, 255) / 255), a: p.alpha };
    if (m[1].startsWith('hsl')) {
      const [r, g, b] = hslToRgb(parseFloat(x), num(y.endsWith('%') ? y : `${y}%`), num(z.endsWith('%') ? z : `${z}%`));
      return { r, g, b, a: p.alpha };
    }
    if (m[1] === 'oklch') {
      const L = num(x), C = num(y, 0.4), H = (parseFloat(z) * Math.PI) / 180;
      const [r, g, b] = oklabToRgb(L, C * Math.cos(H), C * Math.sin(H));
      return { r, g, b, a: p.alpha };
    }
    const [r, g, b] = oklabToRgb(num(x), num(y, 0.4), num(z, 0.4));
    return { r, g, b, a: p.alpha };
  }
  m = /^(-?[\d.]+)(?:deg)?\s+([\d.]+)%\s+([\d.]+)%(?:\s*\/\s*([\d.]+%?))?$/.exec(s);
  if (m) {
    const [r, g, b] = hslToRgb(parseFloat(m[1]), parseFloat(m[2]) / 100, parseFloat(m[3]) / 100);
    return { r, g, b, a: m[4] ? clamp(num(m[4])) : 1 };
  }
  return null;
}

const decode = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);

/** Lightness (0..1), chroma and hue angle (degrees) in OKLCH; the way back is `parseColor('oklch(...)')`. */
export function toOklch(color: RGBA): { l: number; c: number; h: number } {
  const [r, g, b] = [color.r, color.g, color.b].map(decode) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const e = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(a, e), h: ((Math.atan2(e, a) * 180) / Math.PI + 360) % 360 };
}

/** `top` laid over an opaque `under`. */
export function over(top: RGBA, under: RGBA): RGBA {
  const a = top.a;
  return { r: top.r * a + under.r * (1 - a), g: top.g * a + under.g * (1 - a), b: top.b * a + under.b * (1 - a), a: 1 };
}

/** WCAG 2.2 relative luminance. */
export function luminance(c: RGBA): number {
  const lin = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}

/** WCAG contrast ratio of two opaque colors, 1..21. */
export function contrast(a: RGBA, b: RGBA): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

export function hex(c: RGBA): string {
  const h = (x: number) => Math.round(clamp(x) * 255).toString(16).padStart(2, '0');
  return `#${h(c.r)}${h(c.g)}${h(c.b)}${c.a < 1 ? h(c.a) : ''}`;
}

/** A raw color written in text: hex, or a color function. Used to find hard-coded colors. */
export const RAW_COLOR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color)\(/;
