/*
---
name: fix-css
title: "Rebuild the tokens.css of each token set of a style from its tokens (dry run unless --apply)"
helper: fix
effect: write
---
*/
// `fix-css [--apply] [style]...`: repairs DTK-R10 in a follower's folder (the working folder): for each token set
// pages/design/<style>/tokens.json (or only the styles named) it builds tokens.css with the build of design-tokens and
// writes it when it differs. Invalid tokens (DTK-R09) are left for a person. Without --apply it prints what it would
// change; a second run changes nothing.
import { join } from 'node:path';
import { applyEdits, helperArgs, readText, type Edit } from '../../std-standard/lib/kit.ts';
import { tokenSets } from '../standard/check.ts';
import { build, styleConfig } from '../lib/tokenslib.ts';

if (import.meta.main) {
  const { apply, positionals } = helperArgs(process.argv.slice(2));
  const cwd = process.cwd();
  const pages = join(cwd, 'pages');
  const edits: Edit[] = [];
  for (const set of tokenSets(cwd)) {
    if (positionals.length && !positionals.includes(set)) continue;
    const cfg = styleConfig(set);
    const { text, problems } = build(pages, cfg);
    if (problems.length) {
      console.log(`pages/${cfg.source}: not built: the tokens have ${problems.length} problems (DTK-R09)`);
      continue;
    }
    if (readText(join(pages, cfg.out)) !== text) edits.push({ path: `pages/${cfg.out}`, text, what: 'rebuild from the tokens' });
  }
  applyEdits(cwd, edits, apply);
}
