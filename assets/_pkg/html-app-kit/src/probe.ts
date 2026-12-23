// Runs inside the page, before its own scripts. It keeps the errors nobody caught and the theme the body began with, and
// tells the page's text to the host page. Its messages are stopped here, so the page never sees them.
import type { Ask, State, Step } from './tape.ts';

declare const NEXT: string | null;

const errors: string[] = [];
let first: string | null = null;
const theme = () => document.documentElement.getAttribute('data-theme');
new MutationObserver((_, watch) => {
  if (!document.body) return;
  first = theme();
  watch.disconnect();
}).observe(document.documentElement, { childList: true });
addEventListener('error', (e) => { errors.push((e as ErrorEvent).message); });
addEventListener('unhandledrejection', (e) => { errors.push(String(((e as PromiseRejectionEvent).reason as Error)?.message ?? (e as PromiseRejectionEvent).reason)); });

const look = (missing?: string): State => ({
  text: document.body?.innerText ?? '', theme: theme(), first, errors: [...errors], missing,
  markup: document.querySelectorAll('[data-from-a-title]').length,
});
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function element(selector: string) {
  for (let i = 0; i < 60; i++) {
    const found = document.querySelector<HTMLElement>(selector);
    if (found) return found;
    await wait(25);
  }
  return null;
}
async function act(step: Step) {
  const selector = 'click' in step ? step.click : step.fill;
  const found = await element(selector);
  if (!found) return look(selector);
  if ('click' in step) found.click();
  else {
    (found as HTMLInputElement).value = step.with;
    for (const name of ['input', 'change']) found.dispatchEvent(new Event(name, { bubbles: true }));
  }
  await wait(0);
  return look();
}

addEventListener('message', async (event) => {
  const ask = event.data as Ask | null;
  if (!ask || typeof ask !== 'object' || !('probe' in ask)) return;
  event.stopImmediatePropagation();
  const state = ask.probe === 'look' ? look() : await act(ask.step);
  (event.source as Window).postMessage({ probe: ask.id, state }, '*');
}, true);

// Opened by itself: tell the text once it stands still, then go on to the next page.
if (NEXT !== null) addEventListener('load', async () => {
  let before = '', still = 0;
  for (let i = 0; i < 40 && still < 4; i++) {
    await wait(75);
    const now = look().text;
    still = now === before && now.trim() ? still + 1 : 0;
    before = now;
  }
  await fetch('/__app/alone', { method: 'POST', body: JSON.stringify({ at: location.pathname, text: look().text, errors }) });
  location.replace(NEXT);
});
