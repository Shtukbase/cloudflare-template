// demo.html: a package map made of the components (the package-map mock rebuilt from the library) and the catalog:
// every component in every state and status, and one picture per value of each control. Static HTML; one line of
// script turns the dark theme on for `?dark`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Component } from './components.ts';
import { LIB } from './components.ts';
import { CONTROL_SKIP, variants } from './build.ts';

const DATA = join(import.meta.dir, 'demo-data');
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

type Chip = { text: string; value?: string; color?: string; mono?: boolean };
type Card = { id: string; title: string; description: string; big: boolean; chips: Chip[] };

const icon = (id: string) => readFileSync(join(DATA, 'icons', `${id}.svg`), 'utf8').trim();
const chip = (c: Chip) =>
  `<span data-slot="chip" class="chip" data-style="line-grey"${c.color ? ` data-color="${c.color}"` : ''}${c.mono ? ' data-mono' : ''}>` +
  `${esc(c.text)}${c.value ? ` <b data-slot="chip-value" class="chip-value">${esc(c.value)}</b>` : ''}</span>`;

export function packageCard(c: Card, opts: { preset?: string; layout?: string; size?: string } = {}): string {
  const big = c.big
    ? ' data-fill="faint" data-glow="under" style="--package-card-glow-strength: 4; --package-card-glow-width: 1"'
    : '';
  const kicker = c.big ? '<span data-slot="kicker" class="kicker" data-tone="accent" data-size="m">Basic package</span>' : '';
  return `<article data-slot="package-card" class="package-card" data-preset="${opts.preset ?? 'base'}" data-layout="${opts.layout ?? 'side'}" ` +
    `data-size="${opts.size ?? 'm'}" data-chips="under-text"${big} title="${esc(c.title)}">` +
    `<div data-slot="package-card-icon" class="package-card-icon"><span data-slot="icon-plate" class="icon-plate" data-size="m" data-finish="plain">${icon(c.id)}</span></div>` +
    `<div data-slot="package-card-body" class="package-card-body"><h3 data-slot="package-card-title" class="package-card-title">${kicker}${esc(c.title)}</h3>` +
    `<p data-slot="package-card-description" class="package-card-description">${esc(c.description)}</p>` +
    `<div data-slot="package-card-chips" class="package-card-chips">${c.chips.map(chip).join('')}</div></div></article>`;
}

function area(title: string, hint: string, color: string, body: string, count: number): string {
  return `<section data-slot="area" class="area" data-pattern="none" data-color="${color}" style="--package-grid-span: ${Math.min(count, 4)}">` +
    `<header data-slot="area-header" class="area-header"><b data-slot="area-title" class="area-title">${esc(title)}</b>` +
    `<span data-slot="area-count" class="area-count">${count}</span></header><p data-slot="area-hint" class="area-hint">${esc(hint)}</p>` +
    `<div data-slot="area-content" class="area-content"><div data-slot="package-grid-cards" class="package-grid-cards">${body}</div></div></section>`;
}

const tier = (title: string, hint: string, areas: string) =>
  `<section data-slot="package-grid-tier" class="package-grid-tier"><h2 data-slot="package-grid-tier-title" class="package-grid-tier-title">${esc(title)}</h2>` +
  `<p data-slot="package-grid-tier-hint" class="package-grid-tier-hint">${esc(hint)}</p><div data-slot="package-grid-areas" class="package-grid-areas">${areas}</div></section>`;

/** The package map of the mock, made of package-grid, area, package-card, chip, icon-plate and kicker. */
export function packageMap(): string {
  const cards: Card[] = JSON.parse(readFileSync(join(DATA, 'cards.json'), 'utf8'));
  const by = (t: string) => cards.find((c) => c.title === t)!;
  const meta = ['Collections', 'Project frame', 'Norms', 'Tasks', 'Decisions', 'Owner questions and tasks', 'Common ontology', 'Bugs', 'Contours', 'Lenses', 'Layers'];
  const agents = ['Human approves', 'Agents', 'Factory alarms', 'Run log', 'Schedule'];
  const set = `<div data-slot="package-grid-set" class="package-grid-set"><div data-slot="package-grid-set-label" class="package-grid-set-label">Shtukbase Basic · ${meta.length}</div>` +
    `<div data-slot="package-grid-cards" class="package-grid-cards">${packageCard(by('Shtukbase Basic'))}${meta.map((t) => packageCard(by(t))).join('')}</div></div>`;
  return `<div data-slot="package-grid" class="package-grid" data-preset="base" data-layout="side" data-size="m" data-frame="bar">` +
    tier('Core', 'the core package: a page, a package and an action; part of Shtukbase Basic, drawn here',
      area('Core', 'page, package, action', '--sb-hue-1', packageCard(by('Core')), 1)) +
    tier('Meta packages', 'how to run the work and which information to keep where; they go into any project',
      area('Meta', 'the big package Shtukbase Basic in a frame; under it, what is not part of it', '--sb-hue-9', set, 12)) +
    tier('Agents, launch and blueprints', 'who works in the project and how it is launched',
      area('Agents and launch', 'agents, actions and automations, the run log, alarms, the schedule', '--sb-hue-4', agents.map((t) => packageCard(by(t))).join(''), agents.length)) +
    `</div>`;
}

const SEL = (label: string, opts: string[]) =>
  `<span data-slot="select" class="select" data-variant="filled" data-size="sm"><select data-slot="select-trigger" class="select-trigger" aria-label="${esc(label)}">` +
  opts.map((o) => `<option>${esc(o)}</option>`).join('') +
  `</select><svg data-slot="select-icon" class="select-icon" viewBox="0 0 8 5" aria-hidden="true"><path d="M.5.5 4 4 7.5.5"/></svg></span>`;
const FIELD = (label: string, control: string) =>
  `<div data-slot="field" class="field" data-orientation="inline"><span data-slot="field-label" class="field-label">${esc(label)}</span><div data-slot="field-control" class="field-control">${control}</div></div>`;
const SLIDER = (label: string, v: number, max: number) =>
  `<span data-slot="field-label" class="field-label">${esc(label)}</span><span data-slot="slider" class="slider" style="--slider-width: 64px"><input data-slot="slider-input" class="slider-input" type="range" min="0" max="${max}" value="${v}" aria-label="${esc(label)}"><output data-slot="slider-value" class="slider-value">${v}</output></span>`;
const HUES = [9, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12];

/** The settings bar of the mock, made of settings-bar, field, select, slider, swatches and kicker (static). */
export function settingsBar(): string {
  const sw = `<span data-slot="swatches" class="swatches" role="radiogroup" aria-label="glow colour" data-size="s">` +
    HUES.map((h, i) => `<button type="button" role="radio" aria-checked="${i === 0}" data-slot="swatches-item" class="swatches-item" style="--swatches-color: var(--sb-hue-${h})" title="hue ${h}"></button>`).join('') + `</span>`;
  return `<div data-slot="settings-bar" class="settings-bar" data-sticky>` +
    `<div data-slot="settings-bar-brand" class="settings-bar-brand"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V6a2 2 0 0 1 2-2h3M15 4h3a2 2 0 0 1 2 2v3M20 15v3a2 2 0 0 1-2 2h-3M9 20H6a2 2 0 0 1-2-2v-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><rect x="9" y="9" width="6" height="6" rx="1.5"/></svg>shtukbase</div>` +
    `<button type="button" data-slot="settings-bar-fold" class="settings-bar-fold" aria-expanded="true">fold settings</button>` +
    `<div data-slot="settings-bar-section" class="settings-bar-section"><span data-slot="kicker" class="kicker" data-tone="faint" data-size="s">Cards</span>${SEL('preset', ['preset: base', 'preset: compact', 'preset: editorial', 'preset: cover', 'preset: tiles'])}${SEL('layout', ['icon left', 'head', 'icon on top', 'badge'])}${SEL('size', ['medium', 'small', 'large'])}</div>` +
    FIELD('cover', SEL('cover', ['hairline, fades to the edges', 'hairline, fades right', 'tick on top', 'thin edge', 'colour only at the icon'])) +
    FIELD('chips', SEL('chip style', ['grey outline', 'tone', 'juicy', 'line', 'liner', 'grey', 'lifted']) + SEL('radius', ['radius 6', 'radius 3', 'round'])) +
    `<span data-slot="settings-bar-separator" class="settings-bar-separator"></span>` +
    `<div data-slot="settings-bar-section" class="settings-bar-section"><span data-slot="kicker" class="kicker" data-tone="faint" data-size="s">Basic</span><span data-slot="field-label" class="field-label">frame</span>${SEL('frame', ['bar on the left', 'tint', 'line', 'dashed', 'label only'])}</div>` +
    FIELD('card', SEL('fill', ['barely there', 'pale', 'light', 'muted', 'solid', 'none'])) +
    FIELD('glow', SEL('glow', ['light from under the card', 'soft halo', 'glowing rim', 'thinner rim', 'none'])) +
    `<div data-slot="settings-bar-section" class="settings-bar-section"><span data-slot="field-label" class="field-label">colour</span>${sw}${SLIDER('strength', 4, 100)}${SLIDER('width', 1, 8)}</div>` +
    `<span data-slot="settings-bar-separator" class="settings-bar-separator"></span>` +
    `<div data-slot="settings-bar-section" class="settings-bar-section"><span data-slot="kicker" class="kicker" data-tone="faint" data-size="s">Background</span><span data-slot="field-label" class="field-label">canvas</span>${SEL('canvas', ['dots', 'white'])}</div>` +
    FIELD('areas', SEL('areas', ['white', 'paper', 'tint', 'fade', 'dots', 'grid', 'lines'])) +
    `</div>`;
}

const SKIP = CONTROL_SKIP;
/** Cell widths of the catalog: a component that fills its container gets a width it would have in a panel or a page. */
const WIDTH: Record<string, number> = {
  card: 340, 'package-card': 340, 'record-card': 300, 'property-row': 320, 'details-card': 300, 'settings-group': 280,
  'tree-item': 260, 'search-field': 260, command: 380, dialog: 420, alert: 380, accordion: 380, tabs: 380, 'empty-state': 340,
  toast: 400, textarea: 280, progress: 200, skeleton: 200, breadcrumb: 320, 'dropdown-menu': 240, popover: 300, separator: 200, field: 320,
};
const WIDE = new Set(['package-grid', 'settings-bar', 'area', 'table', 'toolbar']);
const LEVEL_TITLES: Record<string, string> = { primitive: 'Primitives', composite: 'Composites', block: 'Blocks', page: 'Pages', shell: 'Shell' };
let cells = 0;
/** One picture; radio names get the number of the cell, so the pictures of one group do not uncheck each other. */
const cell = (label: string, markup: string, width?: number) => {
  const n = ++cells;
  const own = markup.replace(/\bname="([^"]*)"/g, (_, v: string) => `name="${v}-${n}"`);
  return `<figure class="demo-cell"${width ? ` style="width:${width}px"` : ''}><figcaption>${esc(label)}</figcaption><div class="demo-cell-body">${own}</div></figure>`;
};

export function catalog(comps: Component[]): string {
  const out: string[] = [];
  let level = '';
  for (const c of comps) {
    const h = c.header;
    if (h.level !== level) {
      level = h.level;
      out.push(`<h2 class="demo-level" id="level-${level}">${LEVEL_TITLES[level] ?? level}</h2>`);
    }
    const w = WIDE.has(h.id) || h.level === 'shell' ? undefined : WIDTH[h.id];
    const states = [...h.states, ...h.status].filter((s) => c.templates[s] !== undefined)
      .map((s) => cell(s, c.templates[s], w)).join('');
    const ctls = Object.entries(h.controls).filter(([n]) => !(SKIP[h.id] ?? []).includes(n)).map(([n, ctl]) => {
      const vs = variants(c, n, ctl);
      return vs.length ? `<div class="demo-row"><h4>${esc(ctl.label ?? n)}</h4><div class="demo-cells">${vs.map(([l, m]) => cell(l, m, w)).join('')}</div></div>` : '';
    }).join('');
    // the title only: the level is the heading above, the id is the anchor
    out.push(`<section class="demo-comp${WIDE.has(h.id) || h.level === 'shell' ? ' wide' : ''}" id="${h.id}"><h3>${esc(h.title)}</h3>` +
      `<p>${esc(h.description)}</p><div class="demo-row"><h4>States</h4><div class="demo-cells">${states}</div></div>${ctls}</section>`);
  }
  return out.join('\n');
}

const DEMO_CSS = `
*{box-sizing:border-box}
html,body{margin:0}
body{font:14px/1.45 var(--font-sans);color:var(--foreground);-webkit-font-smoothing:antialiased;background:var(--background)}
.demo-canvas{background:radial-gradient(circle,color-mix(in srgb,var(--muted-foreground) 27%,var(--background)) 1.1px,transparent 1.3px) 0 0/22px 22px,var(--background)}
main{max-width:1500px;margin:0 auto;padding:36px 28px 80px}
.intro{max-width:760px;margin:0 auto 30px;text-align:center}
.intro h1{font:600 30px/1.15 var(--font-display,var(--font-sans));letter-spacing:-.015em;margin:0 0 8px}
.intro p{margin:0;color:var(--muted-foreground);font-size:14.5px}
.demo-library{background:var(--background);border-top:1px solid var(--border)}
.demo-library-in{max-width:1180px;margin:0 auto;padding:56px 32px 120px}
.demo-title{font:600 28px/1.15 var(--font-display,var(--font-sans));letter-spacing:-.015em;margin:0 0 6px}
.demo-sub{color:var(--muted-foreground);margin:0 0 20px;max-width:640px}
.demo-theme{font-size:13px;color:var(--muted-foreground)}
.demo-theme a{color:var(--foreground)}
.demo-toc{display:flex;flex-wrap:wrap;gap:4px 14px;margin:0 0 8px;font-size:13px}
.demo-toc a{color:var(--muted-foreground);text-decoration:none}
.demo-toc a:hover{color:var(--foreground)}
.demo-level{font:600 12px/1 var(--font-sans);letter-spacing:.06em;text-transform:uppercase;color:var(--muted-foreground);margin:64px 0 0}
.demo-comp{padding:28px 0 32px;border-bottom:1px solid var(--border)}
.demo-comp>h3{margin:0 0 4px;font:600 17px/1.25 var(--font-sans);letter-spacing:-.005em}
.demo-comp>p{margin:0 0 6px;color:var(--muted-foreground);font-size:13px;max-width:720px}
.demo-row{margin:16px 0 0}
.demo-row h4{margin:0 0 10px;font:500 12px/1 var(--font-sans);color:var(--muted-foreground)}
.demo-cells{display:flex;flex-wrap:wrap;gap:20px 28px;align-items:flex-start}
.demo-cell{margin:0;min-width:0;max-width:100%;isolation:isolate}
.demo-cell figcaption{font:11px/1 var(--font-mono);color:color-mix(in srgb,var(--muted-foreground) 75%,var(--background));margin:0 0 8px}
.demo-cell-body{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start}
.demo-cell[style] .demo-cell-body>*{flex:1 1 100%}
.demo-comp.wide .demo-cell{width:100%}
.demo-comp.wide .demo-cell-body{display:block}
.demo-comp[id=area] .demo-cell{width:calc(50% - 14px)}
.demo-comp[id=package-card] .package-card[data-preset=tiles]{width:118px;flex:none}
`;

export function demoPage(comps: Component[]): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${LIB}: every component, every state</title>
<!-- Built by \`shtuk run ${LIB} build\`; do not edit. Fonts as in the package-map mock (Google Fonts, SIL OFL). -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Outfit:wght@500..700&family=Onest:wght@400..700&family=Geist+Mono:wght@400..600&display=swap">
<!-- the mock's values first; the installed style (shtukbase-style) after them wins -->
<link rel="stylesheet" href="demo-tokens.css">
<link rel="stylesheet" href="../shtukbase-style/fonts.css">
<link rel="stylesheet" href="../shtukbase-style/tokens.css">
<link rel="stylesheet" href="ui.css">
<style>${DEMO_CSS}</style>
<script>if (/[?&#]dark\\b/.test(location.href)) document.documentElement.classList.add('dark');</script>
</head>
<body>
<div class="demo-canvas sb-canvas">
${settingsBar()}
<main>
<div class="intro"><h1>Core and packages</h1><p>The package map of the mock, rebuilt from the components of ${LIB}: package-grid, area, package-card, chip, icon-plate and kicker on the token contract.</p></div>
${packageMap()}
</main>
</div>
<div class="demo-library" id="components"><div class="demo-library-in">
<h1 class="demo-title">Components</h1>
<p class="demo-sub">${comps.length} components on the token contract: every state and data state, and one picture per value of each control. <span class="demo-theme">Theme: <a href="?">light</a> · <a href="?dark">dark</a></span></p>
<nav class="demo-toc">${comps.map((c) => `<a href="#${c.header.id}">${esc(c.header.title)}</a>`).join('')}</nav>
${catalog(comps)}
</div></div>
</body>
</html>
`;
}
