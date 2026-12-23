// The conformance suite of contract-layout 0.2 (the check protocol's conformance form, checks.md section 4).
// The follower's adapter `conformance/contract-layout.adapter.ts` creates the subject below. A layout gives what it
// has: an HTML template that a host fills, a mounted frame with regions for panes, or both. The cases about the frame
// need the feature `frame` of the adapter. The norms are the pages of pages/norms/rules/contract-layout/.
import { renderLayout, slots, templateIssues } from '../src/index.ts';
import { LayoutError, layoutRegions, parseLayoutDeclaration, type LayoutFrame } from '../src/regions.ts';

export type LayoutSubject = {
  /** The declaration as the package writes it: 0.1 or 0.2. */
  declaration: unknown;
  /** A frame mounted fresh for this case; a layout that declares 0.2 regions has one. */
  frame?: LayoutFrame;
  /** The HTML template, when the layout has one: it keeps the 0.1 slots. */
  template?: string;
  /** The scripts the layout brings, by file name. */
  scripts?: Record<string, string>;
};

export type Case = {
  id: string;
  norm: string;
  expects: string;
  band?: 'missing' | 'fallbacks';
  /** Features of the adapter this case needs (the adapter's `features`). */
  needs?: string[];
  run(subject: unknown, env: { tmp: string; target: string }): Promise<void> | void;
};

const fail = (message: string): never => { throw new Error(message); };
const subjectOf = (value: unknown) => value as LayoutSubject;
const framed = (value: unknown) => ({ frame: subjectOf(value).frame ?? fail('the adapter says `frame` and gives none') });
const codeOf = (run: () => unknown) => {
  try { run(); } catch (e) { return e instanceof LayoutError ? e.code : String(e); }
  return 'no error';
};

export const cases: Case[] = [
  {
    id: 'declaration',
    norm: 'LAY-R01',
    expects: 'The declaration reads, there is a template or a frame, and the frame provides exactly the declared regions.',
    run(s) {
      const { declaration, frame, template } = subjectOf(s);
      const d = parseLayoutDeclaration(declaration);
      if (!frame) {
        if (template === undefined) fail('the layout gives neither a template nor a frame');
        if ((declaration as { contract?: number }).contract === 2) fail('it declares regions for panes and gives no frame to mount them in');
        return;
      }
      const got = [...frame.regions].sort().join(','), want = [...d.regions].sort().join(',');
      if (got !== want) fail(`the frame provides [${got}], the declaration says [${want}]`);
      const fg = [...frame.features].sort().join(','), fw = [...(d.features ?? [])].sort().join(',');
      if (fg !== fw) fail(`the frame has features [${fg}], the declaration says [${fw}]`);
    },
  },
  {
    id: 'unknown-version',
    norm: 'LAY-R02',
    expects: 'The same declaration with contract 3 is refused with unsupported_version.',
    run(s) {
      const d = subjectOf(s).declaration as Record<string, unknown>;
      const code = codeOf(() => parseLayoutDeclaration({ ...d, contract: 3 }));
      if (code !== 'unsupported_version') fail(`got ${code}`);
    },
  },
  {
    id: 'regions-exposed',
    norm: 'LAY-R03',
    expects: 'region(name) returns a distinct element for each declared region and the same one when asked again.',
    needs: ['frame'],
    run(s) {
      const { frame } = framed(s);
      if (!frame.regions.includes('main')) fail('main is missing');
      const seen = new Set<unknown>();
      for (const r of frame.regions) {
        const el = frame.region(r);
        if (!el || typeof el !== 'object') fail(`region(${r}) returned ${String(el)}`);
        if (seen.has(el)) fail(`region(${r}) is the element of another region`);
        if (frame.region(r) !== el) fail(`region(${r}) changed between two calls`);
        seen.add(el);
      }
    },
  },
  {
    id: 'unknown-region-refused',
    norm: 'LAY-R04',
    expects: 'region() and open() of an undeclared region throw unknown_region.',
    needs: ['frame'],
    run(s) {
      const { frame } = framed(s);
      const missing = [...layoutRegions.filter((r) => !frame.regions.includes(r)), 'nowhere' as never];
      for (const r of missing) {
        for (const [what, run] of [['region', () => frame.region(r)], ['open', () => frame.open(r, true)]] as const) {
          const code = codeOf(run);
          if (code !== 'unknown_region') fail(`${what}(${r}) gave ${code}`);
        }
      }
    },
  },
  {
    id: 'open-and-fold',
    norm: 'LAY-R05',
    expects: 'After open(r, false) isOpen(r) is false, after open(r, true) it is true; main is always open.',
    needs: ['frame'],
    run(s) {
      const { frame } = framed(s);
      for (const r of frame.regions) {
        frame.open(r, false);
        if (frame.isOpen(r) !== (r === 'main')) fail(`after open(${r}, false) isOpen is ${frame.isOpen(r)}`);
        frame.open(r, true);
        if (!frame.isOpen(r)) fail(`after open(${r}, true) isOpen is false`);
      }
    },
  },
  {
    id: 'tabs',
    norm: 'LAY-R06',
    expects: 'tab(region, target, title) returns a new element in each tabbed region; without the feature, no tab().',
    needs: ['frame'],
    run(s) {
      const { frame } = framed(s);
      if (!frame.features.includes('tabs')) {
        if (frame.tab) fail('tab() is there but the layout does not declare the tabs feature');
        return;
      }
      if (!frame.tab) fail('the layout declares tabs but has no tab()');
      const a = frame.tab!('main', { kind: 'session', id: 'a' }, 'A');
      const b = frame.tab!('main', { kind: 'session', id: 'b' }, 'B');
      if (!a || a === b) fail('two targets did not get two tabs');
    },
  },
  {
    id: 'template-slots',
    norm: 'LAY-R07',
    expects: 'The template has each of {{title}}, {{head}}, {{nav}}, {{main}} and {{scripts}} once and links the kit CSS.',
    band: 'fallbacks',
    run(s) {
      const { template } = subjectOf(s);
      if (template === undefined) return;
      const issues = templateIssues(template);
      if (issues.length) fail(issues.join('; '));
    },
  },
  {
    id: 'slots-in-place',
    norm: 'LAY-R08',
    expects: 'Filled by a host, the title stands in <title>, the head in <head>, and the menu, the content and the scripts in <body>.',
    run(s) {
      const { template } = subjectOf(s);
      if (template === undefined) return;
      const html = renderLayout(template, Object.fromEntries(slots.map((slot) => [slot, `[${slot}]`])));
      const part = (tag: string) => new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'i').exec(html)?.[1] ?? '';
      const places = { title: 'title', head: 'head', nav: 'body', main: 'body', scripts: 'body' };
      const lost = slots.filter((slot) => !part(places[slot]).includes(`[${slot}]`));
      if (lost.length) fail(lost.map((slot) => `{{${slot}}} is not in <${places[slot]}>`).join('; '));
    },
  },
  {
    id: 'lens-held',
    norm: 'LAY-R09',
    expects: 'A script that makes frames and listens to messages takes holdLens and fromLens of contract-layout/bridge.js and calls both.',
    run(s) {
      for (const [file, text] of Object.entries(subjectOf(s).scripts ?? {})) {
        if (!/createElement\(\s*['"`]iframe/.test(text) || !/addEventListener\(\s*['"`]message/.test(text)) continue;
        const taken = /import\s*{([^}]*)}\s*from\s*['"][^'"]*contract-layout\/bridge\.js['"]/.exec(text)?.[1] ?? '';
        const lost = ['holdLens', 'fromLens'].filter((name) => !new RegExp(`\\b${name}\\b`).test(taken) || !new RegExp(`\\b${name}\\(`).test(text));
        if (lost.length) fail(`${file} answers the messages of its frames without ${lost.join(' and ')} of contract-layout/bridge.js`);
      }
    },
  },
];
