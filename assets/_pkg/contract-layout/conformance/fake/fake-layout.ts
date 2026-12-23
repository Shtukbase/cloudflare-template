// The fake follower of contract-layout 0.2: a frame over the fake DOM with every region and tabs. The pane suite
// and the scenario of contract-pane mount into it; it is the smallest layout that passes the suite.
import { checkRegion, type LayoutDeclaration02, type LayoutFrame, type LayoutRegion } from '../../src/regions.ts';
import { element, type FakeElement } from '../fake-dom.ts';

export const fakeDeclaration: LayoutDeclaration02 = {
  contract: 2, mode: 'shell', regions: ['sidebar', 'left', 'main', 'panel', 'dialog'], features: ['tabs'],
};

export type FakeFrame = LayoutFrame & { root: FakeElement; opened: Partial<Record<LayoutRegion, boolean>> };

export function fakeFrame(declaration: LayoutDeclaration02 = fakeDeclaration): FakeFrame {
  const root = element('div', 'shell');
  const els = new Map<LayoutRegion, FakeElement>();
  for (const r of declaration.regions) {
    const el = element(r === 'dialog' ? 'dialog' : 'section', `region-${r}`);
    el.dataset.region = r;
    root.append(el);
    els.set(r, el);
  }
  const opened: Partial<Record<LayoutRegion, boolean>> = Object.fromEntries(
    declaration.regions.map((r) => [r, r !== 'dialog']));
  const frame: FakeFrame = {
    root,
    opened,
    regions: declaration.regions,
    features: declaration.features ?? [],
    region: (name) => els.get(checkRegion(frame, name)) as unknown as HTMLElement,
    open(region, on) {
      checkRegion(frame, region);
      opened[region] = region === 'main' ? true : on;
      els.get(region)!.hidden = !opened[region];
    },
    isOpen: (region) => opened[checkRegion(frame, region)] === true,
    ...(declaration.features?.includes('tabs') ? {
      tab(region: LayoutRegion, target: { kind: string; id?: string; path?: string }, title: string) {
        const el = element('div', 'tab');
        el.dataset.target = `${target.kind}:${target.id ?? target.path ?? ''}`;
        el.setAttribute('title', title);
        els.get(checkRegion(frame, region))!.append(el);
        return el as unknown as HTMLElement;
      },
    } : {}),
  };
  return frame;
}
