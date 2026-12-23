export * from './regions.ts';
export { kitFrame, type KitPage } from './kit.ts';

export const slots = ['title', 'head', 'nav', 'main', 'scripts'] as const;
export type LayoutMode = 'shell' | 'document';
/** The optional parts a 0.1 layout declares. In 0.2 `panel` is a region and `tabs` and `split` are features. */
export type Region = 'tabs' | 'panel' | 'split';
export type LayoutDeclaration = {
  contract: 1;
  mode: LayoutMode;
  regions?: Region[];
  defaults?: string;
};
export type SpaceParts = {
  layout: { package: string; file: string };
  lenses: { id: string; package: string; file: string; title: string; for: string; slot: 'main' | 'panel' }[];
};
export type SpaceInfo = SpaceParts & { name: string; events?: string };
export type LensRequest =
  | { type: 'call'; id: number; action: string; params?: Record<string, unknown> }
  | { type: 'open'; path: string; lens?: string; mode?: 'tab' | 'split' }
  | { type: 'confirm'; id: number; message: string }
  | { type: 'ready'; ownViews?: boolean }
  | { type: 'storage'; id: number; key: string; value?: unknown }
  | { type: 'changed'; what: 'packages' };

export type ShellMessage =
  | { type: 'reply'; id: number; result: unknown }
  | { type: 'reply'; id: number; error: string }
  | { type: 'theme'; theme: 'light' | 'dark'; skin?: string }
  | { type: 'invalidate'; paths: string[]; collections: string[] }
  | { type: 'changed'; path?: string; what?: 'packages' }
  | { type: 'focus'; path: string };

const slotPattern = /{{([\w:-]+)}}/g;

export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);

export function renderLayout(template: string, values: Record<string, string>, extension?: (key: string) => string) {
  return template.replace(slotPattern, (_, key: string) =>
    Object.hasOwn(values, key) ? values[key] : extension?.(key) ?? '');
}

export function templateIssues(template: string): string[] {
  const keys = [...template.matchAll(slotPattern)].map((match) => match[1]);
  const issues = slots.filter((key) => keys.filter((found) => found === key).length !== 1)
    .map((key) => `Expected exactly one {{${key}}} slot`);
  for (const style of ['style', 'components']) {
    if (!template.includes(`href="/_kit/${style}.css"`)) issues.push(`Missing /_kit/${style}.css`);
  }
  return issues;
}
