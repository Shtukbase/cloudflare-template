// Action `check`: exit 1 when the built lenses (lib/) are stale or missing; the kit's verdict, line by line,
// then the data of the service lenses (lib/base/packages.data.js).
import { lenses } from "./kit.mjs";
import { stalePackages } from "./packages.mjs";

let code = lenses("check");
const stale = code === 2 ? null : stalePackages(process.cwd());
if (stale) {
  console.log(`Package lenses: ${stale}. Run: shtuk run lenses build`);
  code = code || 1;
}
process.exit(code);
