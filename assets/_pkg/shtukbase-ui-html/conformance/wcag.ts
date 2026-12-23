// The screens std-wcag looks at in a browser: every state of every component and one picture per value of each control,
// in the light and in the dark theme of the style.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Screen } from '../../std-wcag/lib/screens.ts';
import { CONTROL_SKIP, uiCss, variants } from '../lib/build.ts';
import { type Component, LIB_DIR, scan } from '../lib/components.ts';

const PAGES = join(import.meta.dir, '..', 'pages');
/** What a component must stand in, as every page that uses it has it. */
const AROUND: Record<string, (markup: string) => string> = {
  'tree-item': (markup) => `<div role="tree" aria-label="Pages">${markup}</div>`,
};

function pictures(c: Component): [string, string][] {
  const controls = Object.entries(c.header.controls).filter(([name]) => !(CONTROL_SKIP[c.header.id] ?? []).includes(name));
  return [...Object.entries(c.templates), ...controls.flatMap(([name, control]) => variants(c, name, control).map(([value, markup]): [string, string] => [`${name}=${value}`, markup]))];
}

/** One component on the page of the style. `data-focus` is the picture of the focus; here the browser gives the real one. */
export function componentPage(css: string, id: string, markup: string, theme: 'light' | 'dark' = 'light'): string {
  return `<!doctype html><html lang="en"${theme === 'dark' ? ' class="dark"' : ''}><head><meta charset="utf-8"><title>${id}</title><style>${css}
body { margin: 0; padding: 24px; font-family: var(--font-sans); background: var(--background); color: var(--foreground) }</style></head>
<body>${(AROUND[id] ?? String)(markup.replace(/ data-focus(="[^"]*")?/g, ''))}</body></html>`;
}

export default (): Screen[] => {
  const components = scan(PAGES);
  const css = readFileSync(join(PAGES, LIB_DIR, 'demo-tokens.css'), 'utf8') + uiCss(PAGES, components);
  return (['light', 'dark'] as const).flatMap((theme) => components.flatMap((c) => pictures(c).map(([state, markup]) =>
    ({ id: `${c.header.id}/${state}, ${theme}`, part: true, html: componentPage(css, c.header.id, markup, theme) }))));
};
