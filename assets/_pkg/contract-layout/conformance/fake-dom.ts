// A tiny element for the suites under Bun, where there is no DOM. It keeps only what panes and frames in the
// fixtures use, and it counts event listeners so a suite can see what an unmount left behind.

type Listener = (event: { type: string; target: FakeElement; detail?: unknown }) => void;

export class FakeElement {
  readonly children: FakeElement[] = [];
  readonly dataset: Record<string, string> = {};
  readonly attributes = new Map<string, string>();
  parent: FakeElement | null = null;
  hidden = false;
  open = false;
  private text = '';
  private readonly listeners = new Map<string, Set<Listener>>();

  constructor(readonly tagName: string, className = '') {
    if (className) this.attributes.set('class', className);
  }

  get className() { return this.attributes.get('class') ?? ''; }
  get parentNode() { return this.parent; }
  get ownerDocument() { return fakeDocument; }
  get textContent(): string { return this.text + this.children.map((child) => child.textContent).join(''); }
  set textContent(value: string) { this.detach(); this.text = value; }

  setAttribute(name: string, value: string) { this.attributes.set(name, value); }
  getAttribute(name: string) { return this.attributes.get(name) ?? null; }

  append(...nodes: (FakeElement | string)[]) {
    for (const node of nodes) {
      if (typeof node === 'string') { this.text += node; continue; }
      node.remove();
      node.parent = this;
      this.children.push(node);
    }
  }
  insertBefore(node: FakeElement, before: FakeElement | null) {
    node.remove();
    node.parent = this;
    const at = before ? this.children.indexOf(before) : -1;
    if (at < 0) this.children.push(node); else this.children.splice(at, 0, node);
    return node;
  }
  replaceChildren(...nodes: (FakeElement | string)[]) { this.detach(); this.text = ''; this.append(...nodes); }
  remove() {
    if (!this.parent) return;
    const list = this.parent.children;
    list.splice(list.indexOf(this), 1);
    this.parent = null;
  }
  contains(node: FakeElement | null): boolean {
    for (let at = node; at; at = at.parent) if (at === this) return true;
    return false;
  }

  /** A class selector (`.name`) or a tag name; the first match in document order below this element. */
  querySelector(selector: string): FakeElement | null {
    for (const child of this.children) {
      if (matches(child, selector)) return child;
      const deep = child.querySelector(selector);
      if (deep) return deep;
    }
    return null;
  }

  addEventListener(type: string, listener: Listener) {
    const set = this.listeners.get(type) ?? new Set<Listener>();
    set.add(listener);
    this.listeners.set(type, set);
  }
  removeEventListener(type: string, listener: Listener) { this.listeners.get(type)?.delete(listener); }
  dispatch(type: string, detail?: unknown) {
    for (let at: FakeElement | null = this; at; at = at.parent)
      for (const listener of [...(at.listeners.get(type) ?? [])]) listener({ type, target: this, detail });
  }
  click() { this.dispatch('click'); }
  showModal() { this.open = true; }
  close() { this.open = false; }

  /** Listeners on this element and everything below it. */
  listenerCount(): number {
    let count = 0;
    for (const set of this.listeners.values()) count += set.size;
    return count + this.children.reduce((sum, child) => sum + child.listenerCount(), 0);
  }

  private detach() { for (const child of [...this.children]) child.remove(); }
}

const matches = (element: FakeElement, selector: string) => selector.startsWith('.')
  ? element.className.split(/\s+/).includes(selector.slice(1))
  : element.tagName === selector;

export const fakeDocument = {
  body: new FakeElement('body'),
  createElement: (tag: string) => new FakeElement(tag),
};

export const element = (tag = 'div', className = '') => new FakeElement(tag, className);
