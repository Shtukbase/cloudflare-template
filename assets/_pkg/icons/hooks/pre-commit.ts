// The pre-commit hook of icons: judges the packages the staged change touches that follow icons and prints their
// findings; it refuses the commit only on an error at the standard's level. Wired by `hooks:` in package.md.
import { hookMain } from '../../std-standard/lib/kit.ts';
import { standard } from '../standard/check.ts';

process.exitCode = await hookMain(standard);
