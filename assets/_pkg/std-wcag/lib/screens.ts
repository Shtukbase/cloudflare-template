// The words the runner, the probe in the page and the suite share.

/** What a follower gives to be looked at: whole HTML documents, or addresses of one running application. */
export type Screen = {
  /** A name a person finds it by: `button/disabled`, `inbox (dark)`. */
  id: string;
  html?: string;
  /** An absolute http address. All the addresses of one run have the same origin. */
  url?: string;
  /** A selector that is in the page once it is drawn, for a page that draws itself later. */
  ready?: string;
  /** A component shown alone: the norms of a whole page (WCAG-R09, WCAG-R10) say nothing about it. */
  part?: boolean;
  /** The size it is looked at in, in CSS pixels. */
  width?: number;
  height?: number;
};

/** One element that breaks one rule. `rule` is a rule of axe-core, or `focus-visible` or `reflow`, which are ours. */
export type Found = { screen: string; rule: string; tags: string[]; target: string; html: string; what: string };
export type Report = {
  screens: string[];
  found: Found[];
  /** Places the program saw and could not decide, by rule: for a person. */
  unsure: Record<string, number>;
};

/** `screen` and `target` may hold `*`. */
export type Exception = { screen: string; rule: string; target?: string; because: string };

const like = (pattern: string, text: string) =>
  new RegExp(`^${pattern.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`, 's').test(text);

export const excuses = (e: Exception, f: Found) => e.rule === f.rule && like(e.screen, f.screen) && like(e.target ?? '*', f.target);
