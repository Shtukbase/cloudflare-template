// contract-editor 0.1: what an editor of a page's text is, for whoever writes one and whoever puts one on a screen.
// The runtime (runtime/editor.js, `window.shtukEditors`) implements the rest of this file as one classic script.

/** What an editor can do beyond the core. `source` shows the signs of Markdown; without it the text is typeset. */
export const FEATURES = ['source', 'files'] as const;
export type Feature = (typeof FEATURES)[number];

/** An editor. A package registers it with `shtukEditors.define(id, editor)`; an application may also import it. */
export interface Editor {
  title: string;
  features: Feature[];
  /** Draws the editor into an empty element. It may answer later, when its own code has come. */
  mount(element: HTMLElement, options: EditorOptions): EditorView | Promise<EditorView>;
}

export interface EditorOptions {
  /** The text to edit. Lines end with \n. */
  markdown: string;
  /** The whole text after a change a person made. Never called for opening, for `set` or for a click. */
  change(markdown: string): void;
  readOnly?: boolean;
  /** What a screen reader calls the field. */
  label?: string;
  placeholder?: string;
  /** The language of the text, such as `en`: for spelling and for the words of the editor itself. */
  language?: string;
  /** A person follows a link. Without it links lead nowhere. */
  open?(href: string): void;
  /** The address to show a picture from, or null when it must not be loaded. Without it no picture is loaded. */
  picture?(src: string): string | null;
  /** Feature `files`: keeps a file a person pasted or dropped, and answers with the address to write into the text. */
  keep?(file: File): Promise<string>;
}

export interface EditorView {
  /** The text as it stands. Until a person changed something it is the text that was given, to the letter. */
  markdown(): string;
  /** A newer text has come from elsewhere. The caret stays with its words, and `change` is not called. */
  set(markdown: string): void;
  readOnly(value: boolean): void;
  focus(at?: 'start' | 'end'): void;
  /** Takes everything away: the elements, the listeners, the timers. */
  destroy(): void;
}

/** An editor a package offers to a space: a lens with `for: PageEditor`. */
export type Offered = { id: string; title: string; package: string; file: string };

/** Two texts put together. `clashes`: the places both changed in different ways. */
export type Merged = { text: string; clashes: number };
export type MergeOptions = { prefer?: 'mine' | 'theirs'; both?: boolean };
export type Change = { from: number; to: number; insert: string };
export type Fence = { found: boolean; language: string; line: number; text: string; put(text: string): string };

export type PageState = 'loading' | 'saved' | 'changed' | 'saving' | 'conflict' | 'failed' | 'reading';
export type Meta = Record<string, unknown>;
export type Conflict = { mine: string; theirs: string; fields: string[] };
export type PageOptions = {
  /** `shtuk.call` of the page, or anything that answers `records.read` and `records.write` the same way. */
  call(action: string, params: Record<string, unknown>): Promise<unknown>;
  path: string;
  readOnly?: boolean;
  /** Milliseconds without a key before a save. */
  pause?: number;
  /** How two changed texts are joined, for a page whose text is not prose: a drawing kept as data. `prefer` comes with the answer of a person after a clash. */
  merge?(base: string, mine: string, theirs: string, options?: MergeOptions): Merged;
};

/** A page of the space that is open for writing. */
export interface OpenPage {
  readonly path: string;
  readonly state: PageState;
  /** The words of the host when `state` is `failed`. */
  readonly error: string | null;
  readonly conflict: Conflict | null;
  open(): Promise<OpenPage>;
  body(): string;
  meta(): Meta;
  dirty(): boolean;
  write(body: string): void;
  field(name: string, value: unknown): void;
  save(): Promise<void>;
  refresh(): Promise<void>;
  /** The answer after a clash, for the lines and the fields both changed. What only one of the two changed stays. */
  choose(side: 'mine' | 'theirs'): Promise<void>;
  close(): Promise<void>;
  on(name: 'state', listener: (page: OpenPage) => void): OpenPage;
  /** The text or a field is another one than the screen shows: it came from the space, or from both sides joined. */
  on(name: 'newer', listener: (now: { body: string; meta: Meta; first: boolean }) => void): OpenPage;
}

export interface Runtime {
  define(id: string, editor: Editor): void;
  get(id: string): Editor | null;
  whenDefined(id: string, ms?: number): Promise<Editor | null>;
  offered(info: unknown): Offered[];
  load(entry: Offered, base?: string): Promise<Editor>;
  page(options: PageOptions): OpenPage;
  bar(element: HTMLElement, page: OpenPage, words?: Record<string, string | ((conflict: Conflict) => string)>): { draw(): void };
  merge(base: string, mine: string, theirs: string, options?: MergeOptions): Merged;
  changes(before: string, after: string): Change[];
  faithful(original: string, written: string): (now: string) => string;
  fence(body: string, languages: string | string[]): Fence;
}
