// contract-layout 0.2: the named regions that panes are mounted into. 0.1 declarations stay valid.
import type { LayoutMode } from './index.ts';

/** The regions of a 0.2 layout. `main` is always there; the others are declared. */
export const layoutRegions = ['sidebar', 'left', 'main', 'panel', 'dialog'] as const;
export type LayoutRegion = (typeof layoutRegions)[number];
export const layoutFeatures = ['tabs', 'split'] as const;
export type LayoutFeature = (typeof layoutFeatures)[number];

/** A 0.2 layout declares the regions it provides. */
export type LayoutDeclaration02 = {
  contract: 2;
  mode: LayoutMode;
  regions: LayoutRegion[];
  features?: LayoutFeature[];
  defaults?: string;
};

/** What to show: a session, a task, a record by path, a settings section. `kind` decides which panes accept it. */
export type Target = { kind: string; id?: string; path?: string };

/** The mounted frame of a layout, as panes and their host see it. */
export interface LayoutFrame {
  /** The regions this frame provides: the same list as its declaration. */
  readonly regions: readonly LayoutRegion[];
  readonly features: readonly LayoutFeature[];
  /** The element a pane bound to the region draws into. A region outside `regions` throws `unknown_region`. */
  region(name: LayoutRegion): HTMLElement;
  /** Show or fold a region. `main` stays open. A region outside `regions` throws `unknown_region`. */
  open(region: LayoutRegion, on: boolean): void;
  isOpen(region: LayoutRegion): boolean;
  /** With the `tabs` feature: a tab for the target in the region; the element a pane draws into. */
  tab?(region: LayoutRegion, target: Target, title: string): HTMLElement;
}

export type LayoutErrorCode = 'unknown_region' | 'unsupported_version' | 'invalid_declaration';
export class LayoutError extends Error {
  constructor(readonly code: LayoutErrorCode, message: string) {
    super(`${code}: ${message}`);
    this.name = 'LayoutError';
  }
}

export const isRegion = (value: unknown): value is LayoutRegion => layoutRegions.includes(value as LayoutRegion);
const isFeature = (value: unknown): value is LayoutFeature => layoutFeatures.includes(value as LayoutFeature);

/**
 * Reads a layout declaration of either version into the 0.2 shape. A 0.1 declaration gets the regions every 0.1
 * shell had (`sidebar`, `main`) plus `panel` when it declared one; its `tabs` and `split` become features.
 * An unknown `contract` throws `unsupported_version`; a malformed declaration throws `invalid_declaration`.
 */
export function parseLayoutDeclaration(value: unknown): LayoutDeclaration02 {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new LayoutError('invalid_declaration', 'a layout declaration is an object');
  const d = value as Record<string, unknown>;
  if (d.contract !== 1 && d.contract !== 2)
    throw new LayoutError('unsupported_version', `contract ${JSON.stringify(d.contract)} is not 1 or 2`);
  if (d.mode !== 'shell' && d.mode !== 'document')
    throw new LayoutError('invalid_declaration', 'mode is shell or document');
  const mode: LayoutMode = d.mode;
  const list = (key: string): unknown[] => {
    const v = d[key] ?? [];
    if (!Array.isArray(v)) throw new LayoutError('invalid_declaration', `${key} is a list`);
    return v;
  };
  const defaults = typeof d.defaults === 'string' ? { defaults: d.defaults } : {};
  if (d.contract === 1) {
    const old = list('regions');
    if (old.some((r) => r !== 'tabs' && r !== 'panel' && r !== 'split'))
      throw new LayoutError('invalid_declaration', '0.1 regions are tabs, panel and split');
    const features = old.filter(isFeature);
    const regions: LayoutRegion[] = old.includes('panel') ? ['sidebar', 'main', 'panel'] : ['sidebar', 'main'];
    return { contract: 2, mode, regions, ...(features.length ? { features } : {}), ...defaults };
  }
  const regions = list('regions'), features = list('features');
  const bad = [...regions.filter((r) => !isRegion(r)), ...features.filter((f) => !isFeature(f))];
  if (bad.length) throw new LayoutError('invalid_declaration', `unknown regions or features: ${bad.join(', ')}`);
  if (!regions.includes('main')) throw new LayoutError('invalid_declaration', 'a layout provides main');
  const fs = [...new Set(features.filter(isFeature))];
  return { contract: 2, mode, regions: [...new Set(regions.filter(isRegion))], ...(fs.length ? { features: fs } : {}), ...defaults };
}

/** The guard every frame uses: a region the frame does not provide throws `unknown_region`. */
export function checkRegion(frame: Pick<LayoutFrame, 'regions'>, name: string): LayoutRegion {
  if (!isRegion(name) || !frame.regions.includes(name))
    throw new LayoutError('unknown_region', `this layout provides ${frame.regions.join(', ')}, not ${name}`);
  return name;
}
