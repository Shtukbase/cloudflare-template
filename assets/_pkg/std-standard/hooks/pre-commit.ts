// The pre-commit hook of std-standard: judges the standards the staged change touches and prints their findings; it
// refuses the commit only on an error at the standard's level. Wired by `hooks:` in package.md.
import { hookMain } from '../lib/kit.ts';
import { standard } from '../standard/check.ts';

process.exitCode = await hookMain(standard);
