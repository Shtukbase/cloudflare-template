// The text of a contour page and its phase pages, shared by the scaffold `new-contour` and the fix `fix-contour`.
// Pure: options in, texts out.

export type PhaseSpec = { name: string; title?: string; category?: string; next?: string[] };
export type ContourSpec = { at: string; collection: string; title?: string; stageField?: string; entry?: string; phases: PhaseSpec[] };

const q = (s: string) => JSON.stringify(s);
export const human = (name: string) => name.charAt(0).toUpperCase() + name.slice(1).replace(/[-_]/g, ' ');

/** The contour page `<at>.md` (an address under pages/, like `/leads/contours/leads`). */
export function contourText(c: ContourSpec): string {
  const phases = c.phases.map((p) => `  - ${c.at}/${p.name}`).join('\n');
  return `---
type: Contour
title: ${q(c.title ?? human(c.at.split('/').pop() ?? 'contour'))}
stageField: ${c.stageField ?? 'status'}
collection: ${c.collection}
phases:
${phases}
${c.entry ? `entry: ${c.at}/${c.entry}\n` : ''}---

fill: the life cycle in one or two sentences: where a record starts, what moves it, where it ends.
`;
}

/** The page of one phase `<at>/<name>.md`; its exits are the phases named in `next` (names or addresses). */
export function phaseText(at: string, p: PhaseSpec): string {
  const next = (p.next ?? []).map((n) => (n.startsWith('/') ? n : `${at}/${n}`));
  return `---
type: Phase
title: ${q(p.title ?? human(p.name))}
${p.category ? `category: ${p.category}\n` : ''}${next.length ? `next:\n${next.map((n) => `  - ${n}`).join('\n')}\n` : ''}doneWhen: ${q('fill: what holds when a record leaves this phase')}
---

fill: what a record in this phase is waiting for, and who moves it on.
`;
}

/** Phases from a list of names (`a,b,c`) or of objects; a list of names moves each phase to the next one. */
export function phasesOf(v: unknown): PhaseSpec[] {
  if (Array.isArray(v) && v.every((x) => x && typeof x === 'object')) return v as PhaseSpec[];
  const names = (Array.isArray(v) ? v.map(String) : String(v ?? '').split(',')).map((s) => s.trim()).filter(Boolean);
  return names.map((name, i) => ({ name, ...(i + 1 < names.length ? { next: [names[i + 1]] } : {}) }));
}
