// The pre-commit hook of collections: judges the packages the staged change touches that follow collections and prints their
// findings; it refuses the commit only on an error at the standard's level. Wired by `hooks:` in package.md.
import { hookMain } from '../../std-standard/lib/kit.ts';
import { standard } from '../standard/check.ts';

process.exitCode = await hookMain(standard);
