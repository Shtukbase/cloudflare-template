// The suite of contract-app: what the pages of a package state, and what they did in a browser in front of a host that
// answers, asks for another theme, tells of a change, says no, and stands beside a stranger. The browser and the host are
// the package `html-app-kit`; the cases judge what it saw, so they need neither.
import { headerOf, PAGE_TYPES, writes, type Json, type PageHeader } from '../src/index.ts';

/** What was seen of one page. */
export type Seen = {
  /** Opened by itself, from a server that only gives files. */
  alone: { text: string; errors: string[] };
  /** In a frame, before a host that answers. The theme in the address is dark, the theme sent later is light. */
  framed: {
    /** The text of the page at the moment it said `ready`; null when it never did. */
    ready: string | null;
    text: string;
    errors: string[];
    /** Every action it called, once. */
    calls: string[];
    /** `data-theme` when the body began, and after the host sent `light`. */
    theme: { first: string | null; sent: string | null };
    /** What changed after a message that is not of the contract, and after one from a window that is not the host. */
    unknown: string | null;
    stranger: string | null;
    /** Whether it read again after `changed`; null when it had read no records. */
    reread: boolean | null;
    /** Elements that came out of the titles of records. */
    markup: number;
  };
  /** In a frame, before a host that answers every call with an error. */
  refused: { ready: boolean; text: string; errors: string[] };
  /** One change a person makes, when the adapter says how. The host answers it with a conflict. */
  change?: { action: string | null; params: Json; revision: string; before: string; after: string; errors: string[] };
};

export type AppPage = { file: string; html: string; seen?: Seen };
/** The pages of one package, as `html-app-kit` saw them. */
export type AppSubject = { pages: AppPage[] };

export type Case = {
  id: string; norm: string; expects: string; band?: string;
  /** `browser`: the pages were looked at. `change`: the adapter says how a person changes a record. */
  needs?: string[];
  run(subject: unknown, env: { tmp: string; target: string }): void;
};

function fail(message: string): never { throw new Error(message); }
const quote = (text: string) => JSON.stringify(text.length > 120 ? `${text.slice(0, 120)}…` : text);

function pages(subject: unknown): AppPage[] {
  const { pages } = subject as AppSubject;
  if (!Array.isArray(pages) || !pages.length) fail('the subject has no page');
  return pages;
}
const header = (page: AppPage): Partial<PageHeader> => {
  try { return headerOf(page.html); } catch (e) { return fail(`${page.file}: ${(e as Error).message}`); }
};
/** Runs `judge` on everything that was seen, and names the page in what it says. */
function seen(subject: unknown, judge: (seen: Seen, page: AppPage) => string | null | undefined | false) {
  const wrong = pages(subject).flatMap((page) => {
    const said = judge(page.seen ?? fail(`${page.file} was not looked at`), page);
    return said ? [`${page.file}: ${said}`] : [];
  });
  if (wrong.length) fail(wrong.join('; '));
}
const thrown = (errors: string[]) => errors.length > 0 && `an error nobody caught: ${quote(errors[0]!)}`;

export const cases: Case[] = [
  {
    id: 'header', norm: 'HAP-R01', expects: 'the first comment of the page gives its type, title, icon and description',
    run(subject) {
      for (const page of pages(subject)) {
        const h = header(page);
        if (!PAGE_TYPES.includes(h.type as never)) fail(`${page.file}: the type ${JSON.stringify(h.type ?? null)} is none of ${PAGE_TYPES.join(', ')}`);
        for (const key of ['title', 'icon', 'description'] as const) if (typeof h[key] !== 'string' || !h[key].trim()) fail(`${page.file}: the header has no ${key}`);
      }
    },
  },
  {
    id: 'calls-declared', norm: 'HAP-R02', expects: 'the page calls only the actions its header names in `calls`', needs: ['browser'],
    run: (subject) => seen(subject, (s, page) => {
      const declared = header(page).calls ?? [];
      const more = [...new Set([...s.framed.calls, ...(s.change?.action ? [s.change.action] : [])])].filter((name) => !declared.includes(name));
      return more.length > 0 && `it calls ${more.join(', ')}, which \`calls\` does not name`;
    }),
  },
  {
    id: 'only-an-app-writes', norm: 'HAP-R03', expects: 'only a page of the type App names an action that changes something',
    run(subject) {
      for (const page of pages(subject)) {
        const h = header(page), changing = (h.calls ?? []).filter(writes);
        if (h.type !== 'App' && changing.length) fail(`${page.file}: a page of the type ${h.type} calls ${changing.join(', ')}`);
      }
    },
  },
  {
    id: 'opens-without-a-host', norm: 'HAP-R04', expects: 'the page opened by itself says something and no error escapes', needs: ['browser'],
    run: (subject) => seen(subject, ({ alone }) => thrown(alone.errors) || (!alone.text.trim() && 'it is empty without a host')),
  },
  {
    id: 'ready-when-drawn', norm: 'HAP-R05', expects: 'in a frame the page says `ready`, and by then it shows something', needs: ['browser'],
    run: (subject) => seen(subject, ({ framed }) => thrown(framed.errors)
      || (framed.ready === null ? 'it never said `ready`' : !framed.ready.trim() && 'it said `ready` before anything was drawn')),
  },
  {
    id: 'theme', norm: 'HAP-R06', expects: '`data-theme` is there before the body begins, and follows the message `theme`', needs: ['browser'],
    run: (subject) => seen(subject, ({ framed: { theme } }) => (theme.first !== 'dark' ? `the address asks for dark, and the body began with ${theme.first ?? 'no theme'}`
      : theme.sent === 'dark' && 'the message `theme` changed nothing')),
  },
  {
    id: 'stranger-refused', norm: 'HAP-R07', expects: 'a message from a window that is not the host, or of a type nobody knows, changes nothing', needs: ['browser'],
    run: (subject) => seen(subject, ({ framed }) => (framed.stranger ? `a window that is not the host changed it: ${framed.stranger}`
      : framed.unknown && `a message of an unknown type changed it: ${framed.unknown}`)),
  },
  {
    id: 'reads-again', norm: 'HAP-R08', expects: 'after `changed` a page that shows records reads them again', needs: ['browser'],
    run: (subject) => seen(subject, ({ framed }) => framed.reread === false && 'it did not read again after `changed`'),
  },
  {
    id: 'text-stays-text', norm: 'HAP-R09', expects: 'markup in the title of a record is shown as text', needs: ['browser'],
    run: (subject) => seen(subject, ({ framed }) => framed.markup > 0 && `the title of a record became ${framed.markup} element(s) of the page`),
  },
  {
    id: 'refusal-told', norm: 'HAP-R10', expects: 'when the host answers with an error, the page says something, is ready, and no error escapes', needs: ['browser'],
    run: (subject) => seen(subject, ({ refused }) => thrown(refused.errors)
      || (!refused.text.trim() ? 'it is empty when the host refuses' : !refused.ready && 'it never says `ready` when the host refuses')),
  },
  {
    id: 'conflict-told', norm: 'HAP-R11', expects: 'a change carries the `revision` that was read, and a conflict is shown to the person', needs: ['change'],
    run(subject) {
      if (!pages(subject).some((page) => page.seen?.change)) fail('no page was asked to change a record');
      seen(subject, ({ change }) => change && (!change.action ? 'what the person did called no action that changes something'
        : (change.params as { revision?: string }).revision !== change.revision ? `${change.action} was sent without the revision that was read`
        : thrown(change.errors) || (change.after === change.before && 'the conflict is not shown')));
    },
  },
];
