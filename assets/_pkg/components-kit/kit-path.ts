// The stable kit addresses for the test hosts of this repository (the real hosts use kitFile of apps/shtuk/src/manifest.ts):
// /_kit/components.css and /_kit/page.js come from components-kit, /_kit/style.css from the style package named by
// KIT_STYLE (default style-desktop); any other /_kit/<path> is the compatibility package kit-style.
import { join } from 'node:path';

export function kitPath(packagesDir: string, rest: string, style = process.env.KIT_STYLE || 'style-desktop'): string {
  if (rest === 'components.css' || rest === 'page.js') return join(packagesDir, 'components-kit', rest);
  if (rest === 'style.css') return join(packagesDir, style, 'style.css');
  return join(packagesDir, 'kit-style/pages/design/kit-style', rest);
}
