// Puts an editor on a stage in a real browser and gives the suite of contract-editor the hands of a person on it. A follower's
// adapter is one call of `editorAdapter`.
import { basename, join, resolve } from 'node:path';
import type { EditorSubject, StagedEditor } from '../../contract-editor/conformance/suite.ts';
import type { EditorOptions } from '../../contract-editor/src/index.ts';
import { openPage, type Opened } from './hands.ts';
import { canLook } from './index.ts';

type Stage = {
  changes: string[]; opened: string[]; pictures: string[]; ran: number; features: string[]; title: string;
  open(options: Partial<EditorOptions>): Promise<void>; markdown(): string; left(): number;
  view: { set(text: string): void; readOnly(value: boolean): void; focus(at?: string): void; destroy(): void };
};
declare const stage: Stage;

/** An open editor: what a person does to it and what it says. */
class OnStage implements StagedEditor {
  constructor(readonly page: Opened) {}
  markdown() { return this.page.run(() => stage.markdown()); }
  changes() { return this.page.run(() => stage.changes); }
  set(text: string) { return this.page.run((t: string) => { stage.view.set(t); }, text); }
  readOnly(value: boolean) { return this.page.run((v: boolean) => { stage.view.readOnly(v); }, value); }
  focus(at?: 'start' | 'end') { return this.page.run((a?: string) => { stage.view.focus(a); }, ...(at ? [at] : [])); }
  /** What is left in the element after the editor was taken away. */
  destroy() { return this.page.run(() => { stage.view.destroy(); return stage.left(); }); }
  type(text: string) { return this.page.type(text); }
  press(chord: string) { return this.page.press(chord); }
  /** Puts the caret right after these words, by the pointer and the keys a person has. */
  async after(words: string) {
    const field = await this.page.run((w: string) => {
      const area = document.querySelector<HTMLTextAreaElement>('#stage textarea');
      if (!area || !area.value.includes(w)) return false;
      area.focus();
      const at = area.value.indexOf(w) + w.length;
      area.setSelectionRange(at, at);
      return true;
    }, words);
    if (field) return;
    const { x, y, width, height } = await this.page.box(`text=${words}`);
    await this.page.click({ x: x + width - 1, y: y + height / 2 });
    // An editor that shows a block as text only while it is written has another element there now.
    await this.page.run((w: string) => {
      const area = document.activeElement;
      if (area instanceof HTMLTextAreaElement && area.value.includes(w)) { const at = area.value.indexOf(w) + w.length; return area.setSelectionRange(at, at); }
      const walk = document.createTreeWalker(document.querySelector('#stage')!, NodeFilter.SHOW_TEXT);
      for (let node = walk.nextNode() as Text | null; node; node = walk.nextNode() as Text | null) {
        const at = node.data.indexOf(w);
        if (at >= 0) { getSelection()!.collapse(node, at + w.length); return; }
      }
    }, words);
    await this.page.run(() => new Promise((r) => setTimeout(r, 30)));
  }
}

export type StageOptions = {
  /** The folder of the package that has the editor. */
  dir: string;
  /** The name it is registered under, and its script inside the package. */
  id: string; file: string;
  features?: string[];
};

/** What an adapter exports: `runsOn`, `features` and `create`. Without a Chrome or Chromium no case can be judged. */
export function editorAdapter({ dir, id, file, features = [] }: StageOptions) {
  return {
    runsOn: ['any'],
    features: canLook() ? ['browser', ...features] : [],
    create: async () => {
      const opened: Opened[] = [];
      const open = async (markdown: string, options = {}) => {
        const page = await openPage(join(import.meta.dir, '..'), {
          file: 'stage/editor.html', path: '/page.md', space: {}, query: `&id=${id}&package=${basename(resolve(dir))}&script=${encodeURIComponent(file)}`,
        });
        opened.push(page);
        await page.run((o: object) => stage.open(o), { markdown, ...options });
        await page.run(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        return new OnStage(page);
      };
      const first = await open('');
      const said = await first.page.run(() => ({ features: stage.features, title: stage.title }));
      return { subject: { id, ...said, open } satisfies EditorSubject, dispose: async () => { for (const page of opened) await page.close(); } };
    },
  };
}
