// Runs in the browser, not in Bun: the page that opens the screens one after another in a frame of its own origin, runs
// axe-core and our two measures in each, and sends the report back. `lib/browser.ts` serves it.
import type { Found, Report, Screen } from './screens.ts';

type Rule = { id: string; tags: string[]; help: string; nodes: { target: unknown[]; html: string; any: Said[]; all: Said[]; none: Said[] }[] };
type Said = { message: string };
type Axe = { run(root: Document, options: object): Promise<{ violations: Rule[]; incomplete: Rule[] }> };
type Task = Screen & { src: string };

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
/** The narrowest page of WCAG 1.4.10. */
const NARROW = 320;
const FOCUSABLE = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [tabindex], [contenteditable=true], audio[controls], video[controls]';

const frame = document.querySelector('iframe')!;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const event = (target: EventTarget, name: string) => new Promise((done) => target.addEventListener(name, done, { once: true }));
const short = (element: Element) => (element.cloneNode(false) as Element).outerHTML.slice(0, 200);

/** A short address of an element that a person can read and an exception can match. */
function address(element: Element): string {
  const parts: string[] = [];
  for (let at: Element | null = element; at && at.tagName !== 'BODY' && parts.length < 4; at = at.parentElement) {
    const slot = at.getAttribute('data-slot');
    const same = [...(at.parentElement?.children ?? [])].filter((e) => e.tagName === at!.tagName);
    parts.unshift(at.id ? `#${at.id}` : slot ? `[data-slot="${slot}"]` : at.tagName.toLowerCase() + (same.length > 1 ? `:nth-of-type(${same.indexOf(at) + 1})` : ''));
  }
  return parts.join(' > ') || element.tagName.toLowerCase();
}

/** What an eye could notice around an element: itself, what it stands in and what stands beside it. */
function look(element: Element, view: Window): string {
  const near = new Set<Element>([element]);
  for (let at = element.parentElement, up = 0; at && up < 3; at = at.parentElement, up++) near.add(at);
  for (const e of element.parentElement?.querySelectorAll('*') ?? []) if (near.size < 60) near.add(e);
  for (const e of element.querySelectorAll('*')) if (near.size < 90) near.add(e);
  return [...near].flatMap((e) => [null, '::before', '::after'].map((part) => {
    const s = view.getComputedStyle(e, part);
    const outline = s.outlineStyle === 'none' || s.outlineWidth === '0px' ? '' : `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`;
    return [outline, s.boxShadow, s.borderColor, s.borderWidth, s.borderStyle, s.backgroundColor, s.backgroundImage, s.color, s.textDecoration, s.opacity, s.transform, s.filter, s.visibility].join('|');
  })).join('\n');
}

/** WCAG 2.4.7: every element the Tab key stops at looks different while it has the focus. */
function unseenFocus(doc: Document, view: Window): Element[] {
  const stops = [...doc.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((e) =>
    e.tabIndex >= 0 && !e.matches(':disabled') && !e.closest('[inert]') && e.checkVisibility({ visibilityProperty: true }));
  return stops.filter((element) => {
    (doc.activeElement as HTMLElement | null)?.blur();
    const before = look(element, view);
    element.focus({ preventScroll: true });
    // What does not take the focus cannot be judged here: a frame, or a control that hands it to another one.
    return doc.activeElement === element && look(element, view) === before;
  });
}

async function open(task: Task): Promise<{ doc: Document; view: Window & { axe?: Axe } }> {
  frame.style.width = `${task.width ?? 1280}px`;
  frame.style.height = `${task.height ?? 800}px`;
  const loaded = event(frame, 'load');
  frame.src = task.src;
  await loaded;
  const doc = frame.contentDocument!;
  for (const until = Date.now() + 15_000; task.ready && !doc.querySelector(task.ready); await wait(50))
    if (Date.now() > until) throw new Error(`${task.id}: ${task.ready} did not appear in 15 seconds`);
  await doc.fonts.ready;
  return { doc, view: frame.contentWindow! };
}

async function judge(task: Task, report: Report) {
  const { doc, view } = await open(task);
  // A text that is still fading in has the contrast of its first moment.
  for (const a of doc.getAnimations()) a.effect?.getComputedTiming().endTime === Infinity ? a.cancel() : a.finish();
  const add = (rule: string, tags: string[], target: string, html: string, what: string) =>
    report.found.push({ screen: task.id, rule, tags, target, html, what } satisfies Found);

  const script = doc.createElement('script');
  script.src = '/__wcag/axe.js';
  const ready = event(script, 'load');
  doc.head.append(script);
  await ready;
  const seen = await view.axe!.run(doc, {
    runOnly: { type: 'tag', values: TAGS }, resultTypes: ['violations', 'incomplete'],
    rules: { 'target-size': { enabled: true }, ...(task.part ? { 'document-title': { enabled: false }, bypass: { enabled: false } } : {}) },
  });
  for (const rule of seen.violations) for (const node of rule.nodes) {
    const said = [...node.any, ...node.all, ...node.none].map((s) => s.message);
    const element = typeof node.target[0] === 'string' ? doc.querySelector(node.target[0]) : null;
    add(rule.id, rule.tags, element ? address(element) : String(node.target), node.html.slice(0, 200), said[0] ?? rule.help);
  }
  for (const rule of seen.incomplete) report.unsure[rule.id] = (report.unsure[rule.id] ?? 0) + rule.nodes.length;

  for (const element of unseenFocus(doc, view)) add('focus-visible', ['wcag247'], address(element), short(element), 'looks the same with the focus and without it');
  if (!task.part) {
    frame.style.width = `${NARROW}px`;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const wide = doc.documentElement.scrollWidth;
    if (wide > NARROW + 1) {
      const leaves = (e: Element) => e.getBoundingClientRect().right > NARROW + 1;
      const out = [...doc.body.querySelectorAll('*')].find((e) => leaves(e) && ![...e.children].some(leaves)) ?? doc.body;
      add('reflow', ['wcag1410'], address(out), short(out), `the page is ${wide}px wide on a screen of ${NARROW}px and scrolls sideways`);
    }
  }
}

const send = (body: object) => fetch(`/__wcag/done${location.search}`, { method: 'POST', body: JSON.stringify(body) });
try {
  const tasks = (await (await fetch(`/__wcag/tasks${location.search}`)).json()) as Task[];
  const report: Report = { screens: tasks.map((t) => t.id), found: [], unsure: {} };
  for (const task of tasks) await judge(task, report);
  await send(report);
} catch (error) {
  await send({ error: String((error as Error).stack ?? error) });
}
