// The skeleton of a component of an HTML library: its header (the shape lib/header.ts parses), a template per state,
// and its CSS coloured only by tokens. Shared by the scaffolds `new` and `new-component` and the fix `fix-header`.
// Pure: options in, texts out.
import { LEVELS, titleOf, type Level } from './header.ts';

export type ComponentOptions = { id: string; level: Level; title?: string; description?: string; uses?: string[]; states?: string[] };

const list = (xs: readonly string[]) => `[${xs.join(', ')}]`;
export const isLevel = (v: string): v is Level => (LEVELS as readonly string[]).includes(v);

/** The header comment of a component. */
export function componentHeader(o: ComponentOptions): string {
  return `<!---
id: ${o.id}
title: ${o.title ?? titleOf(o.id)}
level: ${o.level}
description: ${JSON.stringify(o.description ?? 'fill: one sentence: what the component shows and when to use it')}
uses: ${list(o.uses ?? [])}
parts: []
states: ${list(o.states ?? ['default'])}
status: []
controls: {}
cssProperties: []
--->
`;
}

/** The HTML of a new component: its header and a template per state. */
export function componentHtml(o: ComponentOptions): string {
  const states = o.states ?? ['default'];
  const body = states.map((s) => `<template data-state="${s}">
<div data-slot="${o.id}" class="${o.id}"${s === 'default' ? '' : ` data-${s}`}>${titleOf(o.id)}</div>
</template>
`).join('');
  return `${componentHeader(o)}${body}<!--
fill: the markup of each state, with data-slot names the lenses can fill.
-->
`;
}

/** The CSS of a new component: tokens only. */
export function componentCss(o: ComponentOptions): string {
  return `/* ${o.id}: fill: what the styles do. Colours only from var(--...) of the token contract. */
.${o.id} {
  color: var(--foreground);
  background: var(--background);
  border-radius: var(--radius);
}
`;
}

/** Where a component of a library lies, under the package folder. */
export const componentDir = (lib: string, o: Pick<ComponentOptions, 'id' | 'level'>) => `pages/design/${lib}/components/${o.level}/${o.id}`;
