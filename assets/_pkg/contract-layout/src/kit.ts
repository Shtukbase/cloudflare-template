// The kit's page as a 0.2 frame. `Lens.page(cfg)` (apps/standard/packages/lenses/kit/kit/kit.js) returns
// {shell, main, sidebar, panel, left, layout, ...}; its layout is the Layout convention's mounted frame, whose
// `open(region, on, focus)` already names the regions `sidebar`, `panel` and `left` and records each one's state
// in `shell.dataset[region]` ("open" | "closed").
import { checkRegion, type LayoutFrame, type LayoutRegion } from './regions.ts';

type El = HTMLElement;
export type KitPage = {
  shell?: El;
  main: El;
  sidebar: El;
  panel: El;
  /** `ui.left()` with no title returns a bare box in the left panel; the first call mounts the panel. */
  left?: (title?: string) => El;
  layout?: { shell?: El; open(region: string, on: boolean, focus?: boolean): void };
};

const box = (parent: El, region: LayoutRegion) => {
  const el = parent.ownerDocument.createElement(region === 'dialog' ? 'dialog' : 'div');
  el.setAttribute('class', 'pane-region');
  el.setAttribute('data-region', region);
  return el;
};

/**
 * A frame over the kit's page. `sidebar` draws into the sidebar's content (its head with the search stays the
 * kit's); `panel` is a box at the top of the panel body, above the lens's sections (where the Factory console puts
 * its detail today); `left` is the bare box of `ui.left()`; `dialog` is a `<dialog>` in the shell.
 */
export function kitFrame(ui: KitPage): LayoutFrame {
  const shell = ui.layout?.shell ?? ui.shell ?? ui.main.ownerDocument.body;
  const regions: LayoutRegion[] = ['sidebar', 'main', 'panel', ...(ui.left ? ['left' as const] : []), 'dialog'];
  const made = new Map<LayoutRegion, El>();
  const make = (name: LayoutRegion): El => {
    if (name === 'main') return ui.main;
    if (name === 'sidebar') return ui.sidebar.querySelector('.sidebar-content') ?? ui.sidebar;
    if (name === 'left' && ui.left) return ui.left();
    if (name === 'panel') {
      const el = box(ui.panel, 'panel');
      const secs = ui.panel.querySelector('.lx-secs');
      const body = ui.panel.querySelector('.panel-body') ?? ui.panel;
      if (secs?.parentNode) secs.parentNode.insertBefore(el, secs); else body.append(el);
      return el;
    }
    const el = box(shell, 'dialog');
    shell.append(el);
    return el;
  };
  const frame: LayoutFrame = {
    regions,
    features: [],
    region(name) {
      checkRegion(frame, name);
      let el = made.get(name);
      if (!el) made.set(name, el = make(name));
      return el;
    },
    open(region, on) {
      checkRegion(frame, region);
      if (region === 'main') return;
      if (region === 'dialog') {
        const d = frame.region('dialog') as HTMLDialogElement;
        if (on && !d.open) d.showModal(); else if (!on && d.open) d.close();
        return;
      }
      if (region === 'left') frame.region('left');
      ui.layout?.open(region, on);
      if (!ui.layout) shell.dataset[region] = on ? 'open' : 'closed';
    },
    isOpen(region) {
      checkRegion(frame, region);
      if (region === 'main') return true;
      if (region === 'dialog') return made.has('dialog') && (made.get('dialog') as HTMLDialogElement).open;
      return shell.dataset[region] !== 'closed';
    },
  };
  return frame;
}
