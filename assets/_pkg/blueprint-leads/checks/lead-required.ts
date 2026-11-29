type View = { get(path: string): Promise<string | null> };
type ReadMeta = (text: string) => Record<string, unknown>;

export async function* leadFields(view: View, changed: string[], readMeta: ReadMeta) {
  for (const path of changed) {
    if (!path.startsWith('/leads/') || !path.endsWith('.md')) continue;
    const text = await view.get(path);
    if (text !== null) yield { path, meta: readMeta(text) };
  }
}

const filled = (value: unknown) => typeof value === 'string' && value.trim().length > 0;

export default async function (view: View, changed: string[], readMeta: ReadMeta) {
  const findings: { path: string; message: string }[] = [];
  for await (const { path, meta } of leadFields(view, changed, readMeta)) {
    if (!filled(meta.status)) findings.push({ path, message: 'Укажите статус заявки.' });
    if (!filled(meta.contact)) findings.push({ path, message: 'Укажите контакт клиента.' });
  }
  return findings;
}
