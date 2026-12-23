export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
export type JsonObject = { [key: string]: Json };

/** What a page is: it shows records, changes them, is a dated snapshot, leads to pages, shows options. */
export const PAGE_TYPES = ['Lens', 'App', 'Page', 'Hub', 'Stand'] as const;
export type PageType = (typeof PAGE_TYPES)[number];

/** The YAML block in the first comment of the file. */
export type PageHeader = {
  type: PageType;
  title: string;
  icon: string;
  description: string;
  /** The actions of the host the page calls: `records.read`, `records.write`. Absent when it calls none. */
  calls?: string[];
  snapshot?: string;
  sources?: string[];
  generator?: string;
  until?: string;
};

export type LensContribution = { lens: string; file: string; title: string; for: string; slot?: 'main' | 'panel' };
export type LayoutContribution = { layout: string };
export type LensMessage = { type: 'ready'; ownViews?: boolean }
  | { type: 'open'; path: string; lens?: string; mode?: 'tab' | 'split' }
  | { type: 'call'; id: string | number; action: string; params: JsonObject }
  | { type: 'storage'; id: string | number; key: string; value?: Json }
  | { type: 'confirm'; id: string | number; message: string }
  | { type: 'changed'; what: 'packages' };
export type ShellMessage = { type: 'reply'; id: string | number; result: Json }
  | { type: 'reply'; id: string | number; error: string }
  | { type: 'changed'; path?: string }
  | { type: 'theme'; theme: 'light' | 'dark'; skin?: string }
  | { type: 'focus'; path: string };

export interface PageHost {
  call(action: string, params?: JsonObject): Promise<Json>;
  onChanged(listener: () => void): void;
}

export interface Capabilities {
  files: {
    read(path: string): Promise<string>;
    write(path: string, text: string): Promise<void>;
  };
  net: {
    fetch(request: Request): Promise<Response>;
  };
  model: {
    run(model: string, prompt: string): Promise<string>;
  };
  exec: {
    run(name: string): Promise<{ code: number; stdout: string; stderr: string }>;
  };
}

export type Capability = keyof Capabilities;
export type ActionDeclaration<Needs extends Capability = Capability> = { needs: readonly Needs[] };
export type ActionHost<Needs extends Capability = Capability> = Readonly<Pick<Capabilities, Needs>>;
export type ActionRun<Input extends Json, Output extends Json, Needs extends Capability = never> =
  (input: Input, host: ActionHost<Needs>) => Output | Promise<Output>;

export type AppError = 'unsupported' | 'forbidden' | 'invalid_input' | 'action_failed';

export { headerOf, writes } from './header.ts';
