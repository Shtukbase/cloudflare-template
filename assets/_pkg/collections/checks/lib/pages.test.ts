import { expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { excludedFolders, walk } from './pages.ts';

test('the page walker skips named projects and their places', () => {
  const repo = mkdtempSync(join(tmpdir(), 'shtuk-pages-'));
  try {
    const project = join(repo, 'project');
    const child = join(project, 'nested', 'child');
    const sibling = join(project, 'nested', 'child-other');
    const place = join(repo, 'apps', 'child-site');
    for (const dir of [join(child, '.shtukbase'), join(child, 'base'), join(sibling, '.shtukbase'), place]) {
      mkdirSync(dir, { recursive: true });
    }
    writeFileSync(join(child, 'base', 'packages.md'), '---\nname: Child project\n---\n');
    writeFileSync(join(child, 'index.md'), '---\nplaces:\n  - apps/child-site\n---\n');
    writeFileSync(join(place, 'outside.md'), 'Outside');
    writeFileSync(join(sibling, 'inside.md'), 'Inside');

    const enter = (name: string) => !name.startsWith('.');
    expect([...walk(project, enter)].map(([dir]) => dir)).toContain('nested/child');
    const excluded = excludedFolders(project, repo, ['Child project']);
    expect(excluded).toEqual([child, place]);
    expect(excludedFolders(project, repo, ['child'])).toEqual(excluded);
    expect([...walk(project, enter, excluded)]).toEqual([
      ['.', []],
      ['nested', []],
      ['nested/child-other', ['inside.md']],
    ]);
    expect([...walk(place, enter, excluded)]).toEqual([]);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});
