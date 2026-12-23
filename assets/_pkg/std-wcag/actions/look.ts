/*
---
name: look
title: "Look at an address, an HTML file or the screens of a package in a browser and say what breaks WCAG 2.2 AA"
helper: doctor
effect: read
---
*/
// `look <address | file.html | package folder> [--ready <selector>] [--json]`. An address or a file is looked at as a
// whole page. Exit 1 when something is found.
import { existsSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { helperArgs } from '../../std-standard/lib/kit.ts';
import { left, line, type Looked } from '../conformance/suite.ts';
import { lookAt, notHere } from '../lib/browser.ts';
import { LOOKED, normOf } from '../lib/norms.ts';
import { look } from '../lib/look.ts';

const { options, positionals: [what] } = helperArgs(process.argv.slice(2));
const ready = options.ready ? { ready: options.ready } : {};

async function page(url: string): Promise<Looked> {
  return { report: await lookAt([{ id: new URL(url).pathname, url, ...ready }]), exceptions: [] };
}

async function see(): Promise<Looked> {
  if (/^https?:/.test(what)) return page(what);
  const path = resolve(what);
  if (statSync(path).isDirectory()) return look(path);
  // Served from its folder, so that its styles and pictures are found.
  const files = Bun.serve({ port: 0, hostname: '127.0.0.1', async fetch(request) {
    const file = Bun.file(join(dirname(path), decodeURIComponent(new URL(request.url).pathname)));
    return await file.exists() ? new Response(file) : new Response(null, { status: 404 });
  } });
  try { return await page(new URL(encodeURIComponent(basename(path)), files.url).href); } finally { files.stop(true); }
}

const why = !what ? 'usage: look <address | file.html | package folder> [--ready <selector>] [--json]'
  : /^https?:/.test(what) || existsSync(join(resolve(what), 'conformance/wcag.ts')) || (/\.html?$/.test(what) && existsSync(resolve(what))) ? notHere() : `${what} is no HTML file and has no conformance/wcag.ts (the action new writes one)`;
if (why) {
  console.error(`look: ${why}`);
  process.exit(2);
}
const looked = await see(), found = left(looked);
if (options.json) console.log(JSON.stringify(found.map((f) => ({ norm: normOf(f), ...f })), null, 2));
else {
  for (const [norm, { title }] of Object.entries(LOOKED)) {
    const mine = found.filter((f) => normOf(f) === norm);
    if (mine.length) console.log(`${norm} ${title}: no, ${mine.length}\n${mine.map((f) => `  ${line(f)}`).join('\n')}\n`);
  }
  const unsure = Object.values(looked.report.unsure).reduce((a, b) => a + b, 0);
  console.log(`${looked.report.screens.length} looked at, ${found.length} found${unsure ? `; ${unsure} places a person has to look at (${Object.keys(looked.report.unsure).join(', ')})` : ''}`);
}
process.exitCode = found.length ? 1 : 0;
