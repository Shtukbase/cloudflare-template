import { leadFields } from './lead-required.ts';

export default async function (...args: Parameters<typeof leadFields>) {
  const findings: { path: string; message: string }[] = [];
  for await (const { path, meta } of leadFields(...args)) {
    if (meta.status === 'won' && (typeof meta.amount !== 'number' || !Number.isFinite(meta.amount))) {
      findings.push({ path, message: 'Укажите сумму сделки.' });
    }
  }
  return findings;
}
