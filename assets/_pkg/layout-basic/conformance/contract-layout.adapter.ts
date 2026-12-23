// The layout as contract-layout asks for it: the declaration of package.md and the template it names.
import { join } from 'node:path';
import { layoutOf } from '../../contract-layout/conformance/package.ts';

export const runsOn = ['any'];
export const create = () => ({ subject: layoutOf(join(import.meta.dir, '..')) });
