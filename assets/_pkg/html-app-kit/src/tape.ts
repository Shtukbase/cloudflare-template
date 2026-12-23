// What the program outside the browser and the script inside it tell each other.
import type { Json, JsonObject } from '../../contract-app/src/index.ts';
import type { Seen } from '../../contract-app/conformance/suite.ts';

export type SpaceRecord = { path: string; meta: JsonObject; body?: string };

/** What the host has. Answers to `records.read`, `records.list`, `tree` and `space.info` are made of it. */
export type Space = {
  /** The page the lens is opened on: the path of a collection or a record. `/` unless said. */
  path?: string;
  collection?: { path: string; title: string; properties?: JsonObject; meta?: JsonObject };
  records?: SpaceRecord[];
  /** Answers to other actions, by name. */
  answers?: Record<string, Json>;
};

/** What a person does, one step after the other: the element is waited for, then clicked or filled in. */
export type Step = { click: string } | { fill: string; with: string };

export type Look = { file: string; src: string; space: Space; change?: Step[] };
export type FromHost = { framed: Seen['framed']; refused: Seen['refused']; change?: Seen['change'] };

/** What the probe inside a page is asked for, and what it answers. */
export type Ask = { probe: 'look'; id: number } | { probe: 'step'; id: number; step: Step };
export type State = { text: string; theme: string | null; first: string | null; markup: number; errors: string[]; missing?: string };
