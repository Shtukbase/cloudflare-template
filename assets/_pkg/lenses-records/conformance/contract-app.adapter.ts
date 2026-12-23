// The table, the board and the record in front of a host with two leads, for the suite of contract-app.
import { join } from 'node:path';
import type { AppSubject } from '../../contract-app/conformance/suite.ts';
import { appAdapter } from '../../html-app-kit/src/index.ts';

const collection = {
  path: '/leads.md', title: 'Leads',
  properties: {
    status: { kind: 'select', label: 'Status', options: [{ name: 'new', color: 'blue' }, { name: 'won', color: 'green' }] },
    sum: { kind: 'number', label: 'Sum' },
  },
};
const records = [
  { path: '/leads/acme.md', meta: { title: 'Acme', status: 'new', sum: 1200 }, body: 'Asked for **two** pumps.' },
  { path: '/leads/globex.md', meta: { title: 'Globex', status: 'won', sum: 600 } },
];

const pages = appAdapter(join(import.meta.dir, '..'), [
  { file: 'lens/table.html', collection, records },
  { file: 'lens/board.html', collection, records },
  {
    file: 'lens/record.html', path: '/leads/acme.md', collection, records,
    change: [{ click: 'button[aria-label="Status"]' }, { fill: '.record-editor select', with: 'won' }, { click: '[data-submit]' }],
  },
]);

export const { runsOn, features } = pages;
export const create: () => Promise<{ subject: AppSubject }> = pages.create;
