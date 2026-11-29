// The only place that knows the old names. Until 2026-11-28 a layer package was a "bundle"
// (bundle.md, type: Bundle) and the other kinds were pack / method / set; the registry copies
// published before that still carry the old names. Everything is read under both names and written
// under the new ones only.
/** Manifest file names, the new one first. */
export const MANIFESTS = ['package.md', 'bundle.md'];
/** Lock file names inside `.shtukbase/`; the lock is always written under the first. */
export const LOCKS = ['packages.lock', 'bundles.lock'];
/** The project's list page: written where the project already has it, else under the first name. */
export const LIST_PAGES = ['base/packages.md', 'base/bundles.md', 'bundles.md'];

const KINDS: Record<string, Kind> = {
  '': 'layer', schema: 'layer', layer: 'layer', pack: 'norms', norms: 'norms', method: 'methods', methods: 'methods', set: 'set', package: 'package',
};
/** `package` is the new-style package: a package.md with no `kind` (pages/, actions). */
export type Kind = 'layer' | 'norms' | 'methods' | 'set' | 'package';

/** The kind for a kind written under the new or the old name; undefined when unknown. */
export const normKind = (kind: unknown): Kind | undefined => KINDS[String(kind ?? '')];

/** A value kept under the new key or, in older files, under the old one (`package`/`pack`, `packages`/`bundles`). */
export const pick = <T = any>(o: any, now: string, old: string): T | undefined => (o && now in o ? o[now] : o?.[old]);

/** The manifest file among the files of a package folder. */
export const manifestFile = (paths: Iterable<string>): string | undefined => {
  const set = new Set(paths);
  return MANIFESTS.find((m) => set.has(m));
};
