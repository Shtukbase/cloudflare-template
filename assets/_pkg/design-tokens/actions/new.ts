/*
---
name: new
title: "Lay a new style package: its tokens (every name of the token contract), the CSS built from them and its build action (dry run unless --apply)"
helper: scaffold
effect: write
---
*/
// `new <id> [--apply]`: lays `<id>/` in the working folder (a packages root) as a follower of design-tokens:
// package.md and icon.svg (std-package's form, follows design-tokens, the action build on install and update),
// pages/design/<id>/tokens.json and tokens.dark.json from the skeleton style (every required name of the token
// contract, plain neutral values), tokens.css built from them, and actions/build.ts. It never overwrites a file;
// without --apply it prints what it would create; a second run prints nothing.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { helperArgs, ID, lay } from '../../std-standard/lib/kit.ts';
import { followerFiles } from '../../std-standard/lib/scaffold.ts';
import { RANGE } from '../standard/check.ts';
import { build, styleConfig } from '../lib/tokenslib.ts';

const SKELETON = join(import.meta.dir, '..', 'skeleton', 'style', 'pages', 'design', 'my-style');

/** The CSS the build makes from the given token files, built in a scratch folder that is removed after. */
export function builtCss(id: string, tokens: string, dark: string): string {
  const scratch = mkdtempSync(join(tmpdir(), 'design-tokens-new-'));
  try {
    mkdirSync(join(scratch, 'design', id), { recursive: true });
    writeFileSync(join(scratch, 'design', id, 'tokens.json'), tokens);
    writeFileSync(join(scratch, 'design', id, 'tokens.dark.json'), dark);
    const { text, problems } = build(scratch, styleConfig(id));
    if (problems.length) throw new Error(`the skeleton tokens do not build: ${problems.join('; ')}`);
    return text;
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

const BUILD = (id: string) => `// \`build\` (declared in package.md, run on install and update): writes /design/${id}/tokens.css from tokens.json and tokens.dark.json with the build of design-tokens (the
// same as \`shtuk run design-tokens build --style ${id}\`). Run in a project root, or in pages/ of this package.
import { buildStyle } from '../../design-tokens/actions/build.ts';

const r = buildStyle('${id}', process.cwd());
console.log(r.message);
if (!r.ok) process.exitCode = 1;
`;

if (import.meta.main) {
  const { apply, positionals } = helperArgs(process.argv.slice(2));
  const id = positionals[0];
  if (!id || !ID.test(id)) {
    console.error('usage: new <id> [--apply]; the id is lower-case letters, digits and -');
    process.exit(2);
  }
  const tokens = readFileSync(join(SKELETON, 'tokens.json'), 'utf8');
  const dark = readFileSync(join(SKELETON, 'tokens.dark.json'), 'utf8');
  const keys = {
    requires: '{design-tokens: "^0.2.0"}',
    actions: '[{name: build, run: actions/build.ts, on: [install, update], title: "Build tokens.css of the style from its tokens"}]',
  };
  const files = new Map([...followerFiles(id, [RANGE], keys)].map(([p, t]) => [`${id}/${p}`, t]));
  files.set(`${id}/pages/design/${id}/tokens.json`, tokens);
  files.set(`${id}/pages/design/${id}/tokens.dark.json`, dark);
  files.set(`${id}/pages/design/${id}/tokens.css`, builtCss(id, tokens, dark));
  files.set(`${id}/actions/build.ts`, BUILD(id));
  lay(process.cwd(), files, apply, `change the values in ${id}/pages/design/${id}/, run bun ../design-tokens/actions/fix-css.ts --apply in ${id}, replace the fill: markers, then bun ../design-tokens/actions/doctor.ts ${id}`);
}
