/*
---
name: new
title: "Write the file that names the screens and the test that looks at them (dry run unless --apply)"
helper: scaffold
effect: write
---
*/
// `new [<folder>] [--url <address of a running application>] [--apply]`. It writes what is missing and changes nothing
// that is there.
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { applyEdits, helperArgs } from '../../std-standard/lib/kit.ts';

const { apply, options, positionals } = helperArgs(process.argv.slice(2));
const dir = resolve(positionals[0] ?? '.');
const screens = options.url
  ? `  { id: 'start', url: \`\${APP}/\`, ready: 'main' },\n`
  : `  { id: 'start', html: '<!doctype html><html lang="en"><head><title>Start</title></head><body><main><h1>Start</h1></main></body></html>' },\n`;
const files = {
  'conformance/wcag.ts': `// The screens std-wcag looks at in a browser: every state a person can meet, the empty and the broken one too.
import type { Screen } from '../../std-wcag/lib/screens.ts';
${options.url ? `\nconst APP = ${JSON.stringify(options.url.replace(/\/$/, ''))};\n` : ''}
export default (): Screen[] => [
${screens}];
`,
  'test/wcag.test.ts': `// WCAG 2.2 AA over the screens of conformance/wcag.ts, in a headless browser (std-wcag).
import { join } from 'node:path';
import { wcagSuite } from '../../std-wcag/lib/suite.ts';

wcagSuite(join(import.meta.dir, '..'));
`,
};
applyEdits(dir, Object.entries(files).filter(([path]) => !existsSync(join(dir, path)))
  .map(([path, text]) => ({ path, text, what: path.startsWith('test') ? 'the test that looks at the screens' : 'the screens, one to begin with' })), apply);
