// The conformance suite of contract-editor (package format 1, checks.md section 4). The subject is an editor on a stage in a
// real browser; the browser is in the package `html-app-kit` (`src/editor.ts`), and the cases need only what is typed here.
// They type, press and click as a person does and read what the editor says. A case passes when `run` returns.
import { FEATURES } from '../src/index.ts';

/** An open editor with a person's hands on it. */
export interface StagedEditor {
  markdown(): Promise<string>;
  /** Everything `change` said, in order. */
  changes(): Promise<string[]>;
  set(text: string): Promise<void>;
  readOnly(value: boolean): Promise<void>;
  focus(at?: 'start' | 'end'): Promise<void>;
  /** Takes the editor away and tells how many nodes stayed in its element. */
  destroy(): Promise<number>;
  type(text: string): Promise<void>;
  /** A key with those held down, such as `Control+z`. */
  press(chord: string): Promise<void>;
  /** Puts the caret right after these words, by the pointer and the keys a person has. */
  after(words: string): Promise<void>;
  page: {
    /** Runs a function inside the page. The editor stands in `#stage`; `stage.ran` counts code of the text that ran. */
    run<T>(work: () => T): Promise<T>;
    /** What a screen reader is told. */
    spoken(): Promise<{ role: string; name: string; focused: boolean }[]>;
  };
}
export type EditorSubject = {
  id: string;
  /** What the editor says of itself. */
  features: string[]; title: string;
  open(markdown: string, options?: { readOnly?: boolean }): Promise<StagedEditor>;
};

export type Case = {
  id: string; norm: string; expects: string; band?: 'missing' | 'fallbacks'; needs?: string[];
  run(subject: unknown, env: { tmp: string; target: string }): Promise<void>;
};

/** A page as people and programs really leave it: every sign here is one that some editor writes in its own manner. */
export const AWKWARD = `# The boiler room   \n\nIntro with *one* and _two_, **three** and __four__, a \`code\` and a line that  \nbreaks here.\n
Setext heading\n--------------\n\n* first\n* second\n    * deeper, by four spaces\n\n1) one\n2) two\n
- [ ] call Ann\n- [x] order pumps\n\n| Pump | Price |\n|:-----|------:|\n| P-1  |   120 |\n
***\n\n> [!NOTE]\n> Keep it dry.\n\n\`\`\`js\nconst a = "*";   // two  spaces\n\`\`\`\n
[[Pump room]] and [a link](/pumps/p-1.md "P-1") and <https://example.com>\n
::collection-view{path="/pumps.md"}\n\n- A card<!--sb #c12 at="0,0" w="240"-->\n
Last words here.\n`;

const fail = (message: string): never => { throw new Error(message); };
const quote = (text: string) => JSON.stringify(text.length > 160 ? `${text.slice(0, 160)}…` : text);
const of = (subject: unknown) => subject as EditorSubject;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** What `change` said last, once it stands still. An editor may gather keys for a moment, and no longer than a second. */
async function said(on: StagedEditor, holds: (text: string) => boolean): Promise<string> {
  let last: string | undefined;
  for (let i = 0; i < 50; i++) {
    last = (await on.changes()).at(-1);
    if (last !== undefined && holds(last)) return last;
    await wait(20);
  }
  return fail(last === undefined ? '`change` was not called within a second' : `\`change\` said ${quote(last)}`);
}
function firstDifference(expected: string, got: string): string {
  const a = expected.split('\n'), b = got.split('\n'), at = a.findIndex((line, i) => line !== b[i]);
  return at < 0 ? `lines were added at the end: ${quote(b.slice(a.length).join('\n'))}` : `line ${at + 1} was ${quote(a[at]!)} and is ${quote(b[at] ?? 'gone')}`;
}

const browser = ['browser'];

export const cases: Case[] = [
  {
    id: 'opens-unchanged', norm: 'EDT-R01', needs: browser, expects: 'a text that was opened, looked at and clicked into is the text that was given, to the letter, and `change` was not called',
    async run(subject) {
      for (const text of [AWKWARD, '', 'One line without an end', '\n\nTwo empty lines before\n\n\n']) {
        const on = await of(subject).open(text);
        await on.focus('end');
        if (text === AWKWARD) await on.after('Last words');
        await wait(150);
        const now = await on.markdown(), changes = await on.changes();
        if (now !== text) fail(`nobody wrote anything: ${firstDifference(text, now)}`);
        if (changes.length) fail(`\`change\` was called ${changes.length} time(s) although nobody wrote anything`);
      }
    },
  },
  {
    id: 'says-a-change', norm: 'EDT-R02', needs: browser, expects: 'what a person types is in the text `change` gives within a second, and `markdown()` gives the same',
    async run(subject) {
      const on = await of(subject).open('Order two pumps\n\nCall Ann\n');
      await on.after('Order two');
      await on.type(' new');
      const last = await said(on, (text) => text.includes('Order two new pumps')), now = await on.markdown();
      if (now !== last) fail(`\`change\` said ${quote(last)} and markdown() gives ${quote(now)}`);
      const empty = await of(subject).open('');
      await empty.focus();
      await empty.type('First words');
      if ((await said(empty, (text) => text.includes('First words'))).trim() !== 'First words') fail(`an empty page with "First words" typed became ${quote(await empty.markdown())}`);
    },
  },
  {
    id: 'touches-one-place', norm: 'EDT-R03', needs: browser, expects: 'after a change in one paragraph every other line of the page is as it was',
    async run(subject) {
      const on = await of(subject).open(AWKWARD);
      await on.after('Last words');
      await on.type(' written');
      const now = await said(on, (text) => /Last words written/.test(text)), expected = AWKWARD.replace('Last words', 'Last words written');
      if (now !== expected) fail(`words were typed into the last paragraph only: ${firstDifference(expected, now)}`);
    },
  },
  {
    id: 'takes-a-newer-text', norm: 'EDT-R04', needs: browser, expects: 'after `set` the newer text is there, `change` was not called, and the caret is still after the words it stood after',
    async run(subject) {
      const on = await of(subject).open('Alpha one\n\nBeta two\n\nGamma three\n');
      await on.after('Beta two');
      await on.set('Alpha one, longer than before\n\nA new paragraph\n\nBeta two\n\nGamma three\n');
      await wait(100);
      if ((await on.changes()).length) fail('`change` was called for a text that came by `set`');
      const now = await on.markdown();
      if (now !== 'Alpha one, longer than before\n\nA new paragraph\n\nBeta two\n\nGamma three\n') fail(`after \`set\` the text is ${quote(now)}`);
      await on.type(' and more');
      const last = await said(on, (text) => text.includes('and more'));
      if (!last.includes('Beta two and more')) fail(`the caret stood after "Beta two"; the next words went elsewhere: ${quote(last)}`);
    },
  },
  {
    id: 'refused-keys', norm: 'EDT-R05', needs: browser, expects: 'opened to read, keys change nothing; after `readOnly(false)` they do, and after `readOnly(true)` no more',
    async run(subject) {
      const on = await of(subject).open('Only to read\n', { readOnly: true });
      await on.after('Only to').catch(() => undefined);
      await on.focus('end');
      await on.type('x'); await on.press('Enter'); await on.press('Backspace');
      await wait(150);
      if (await on.markdown() !== 'Only to read\n' || (await on.changes()).length) fail(`a text to read was changed by keys: ${quote(await on.markdown())}`);
      await on.readOnly(false);
      await on.after('Only to');
      await on.type(' write and');
      await said(on, (text) => text.includes('Only to write and read'));
      const count = (await on.changes()).length;
      await on.readOnly(true);
      await on.type('zzz');
      await wait(150);
      if ((await on.markdown()).includes('z') || (await on.changes()).length !== count) fail('after `readOnly(true)` keys still changed the text');
    },
  },
  {
    id: 'undo', norm: 'EDT-R06', needs: browser, expects: 'Ctrl+Z takes back what the person typed and never the text the page was opened with',
    async run(subject) {
      const text = 'Keep this line\n\nAnd this one\n', on = await of(subject).open(text);
      await on.after('Keep this');
      await on.type(' whole');
      await said(on, (now) => now.includes('Keep this whole line'));
      for (let i = 0; i < 12; i++) await on.press('Control+z');
      await wait(150);
      const now = await on.markdown();
      if (now !== text) fail(now.trim() ? `after Ctrl+Z ${firstDifference(text, now)}` : 'Ctrl+Z took away the text the page was opened with');
      if ((await on.changes()).at(-1) !== text) fail('`change` did not say what Ctrl+Z took back');
    },
  },
  {
    id: 'text-stays-text', norm: 'EDT-R07', needs: browser, expects: 'markup and addresses in a page run nothing: no script, no handler, no `javascript:` link, no picture the host did not allow',
    async run(subject) {
      const on = await of(subject).open('<img src="x.png" onerror="stage.ran++">\n\n<script>stage.ran++</script>\n\n<svg onload="stage.ran++"></svg>\n\n[press](javascript:stage.ran++) ![p](https://example.com/p.png)\n\n<iframe src="javascript:parent.stage.ran++"></iframe>\n\nEnd\n');
      await wait(300);
      const found = await on.page.run(() => {
        const inside = [...document.querySelectorAll('#stage *')];
        return {
          ran: (window as unknown as { stage: { ran: number } }).stage.ran,
          bad: inside.filter((e) => /^(SCRIPT|IFRAME|OBJECT|EMBED)$/i.test(e.tagName) || [...e.attributes].some((a) => /^on/i.test(a.name) || /^\s*javascript:/i.test(a.value))).map((e) => e.outerHTML.slice(0, 80)),
          far: inside.filter((e) => e instanceof HTMLImageElement && /^https?:/.test(e.getAttribute('src') ?? '')).map((e) => e.outerHTML.slice(0, 80)),
        };
      });
      if (found.ran) fail(`code of the page ran ${found.ran} time(s)`);
      if (found.bad.length) fail(`the page made this element: ${found.bad[0]}`);
      if (found.far.length) fail(`a picture was loaded that the host did not allow: ${found.far[0]}`);
    },
  },
  {
    id: 'named', norm: 'EDT-R08', needs: browser, expects: 'after `focus()` a screen reader stands in a text field with the name given as `label`, or inside one',
    async run(subject) {
      const on = await of(subject).open('Some words\n');
      await on.focus();
      const spoken = await on.page.spoken(), named = spoken.filter((n) => n.name === 'Text of the page');
      if (!named.length) fail('nothing on the page has the name given as `label`');
      if (!spoken.some((n) => n.focused && /^(textbox|searchbox)$/i.test(n.role))) fail(`the keyboard is not in a text field after \`focus()\`: ${JSON.stringify(spoken.filter((n) => n.focused).map((n) => n.role))}`);
    },
  },
  {
    id: 'leaves-nothing', norm: 'EDT-R09', needs: browser, expects: 'after `destroy` the element is empty and nothing is said any more, also when keys were pressed right before',
    async run(subject) {
      const on = await of(subject).open('Good bye\n');
      await on.after('Good');
      await on.type(' x');
      await said(on, (text) => text.includes('x'));
      // Keys right before the end: an editor that gathers them for a moment has to say them now or never.
      await on.type('y');
      const left = await on.destroy(), count = (await on.changes()).length;
      if (left) fail(`${left} element(s) stayed after \`destroy\``);
      await on.type('late');
      await wait(400);
      if ((await on.changes()).length !== count) fail('`change` was called after `destroy`');
    },
  },
  {
    id: 'long-page', norm: 'EDT-R10', band: 'fallbacks', needs: browser, expects: 'a page of 180 KB opens whole within four seconds and takes a letter within two',
    async run(subject) {
      const text = Array.from({ length: 2000 }, (_, i) => `Paragraph ${i} with enough words in it to stand for a real one, and **something** bold.`).join('\n\n') + '\n';
      let from = performance.now();
      const on = await of(subject).open(text), opened = performance.now() - from;
      if (await on.markdown() !== text) fail(`not all of it is there: ${firstDifference(text, await on.markdown())}`);
      await on.focus('start');
      await on.after('Paragraph 1 with');
      from = performance.now();
      await on.type('X');
      await said(on, (now) => now.includes('Paragraph 1 withX'));
      const typed = performance.now() - from;
      if (opened > 4000 || typed > 2000) fail(`it took ${Math.round(opened)} ms to open and ${Math.round(typed)} ms to take one letter`);
    },
  },
  {
    id: 'says-what-it-can', norm: 'EDT-R11', needs: browser, expects: 'the editor has a title, and its features are words of the contract',
    async run(subject) {
      const { title, features } = of(subject);
      if (typeof title !== 'string' || !title.trim()) fail('the editor has no title');
      const strange = (Array.isArray(features) ? features : fail('the editor names no features')).filter((f) => !(FEATURES as readonly string[]).includes(f));
      if (strange.length) fail(`${strange.join(', ')}: not a feature of the contract (${FEATURES.join(', ')})`);
    },
  },
  {
    id: 'keeps-a-file', norm: 'EDT-R12', needs: [...browser, 'files'], expects: 'a pasted picture goes to `keep` and stands in the text with the address it answered',
    async run(subject) {
      if (!of(subject).features.includes('files')) fail('the adapter names the feature files and the editor does not');
      const on = await of(subject).open('Before\n');
      await on.focus('end');
      await on.page.run(() => {
        const data = new DataTransfer();
        data.items.add(new File([new Uint8Array([137, 80, 78, 71])], 'pump.png', { type: 'image/png' }));
        document.activeElement!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
      });
      await said(on, (text) => /!\[[^\]]*\]\(\/files\/pump\.png\)/.test(text) && text.includes('Before'));
    },
  },
];
