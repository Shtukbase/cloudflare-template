// The one list of space tools: names, descriptions and JSON schemas. MCP (mcp.ts) lists them,
// and the API action `space.tools` hands them to in-browser agents (the chat lens).
const path = { type: 'string', description: 'Space-relative Markdown path with a leading slash.' };
const empty = { type: 'object', properties: {} };
export const tools = [
  {
    name: 'space_info',
    description: 'Get the space name and its installed layout and lenses.',
    inputSchema: empty,
  },
  {
    name: 'tree',
    description: 'List Markdown pages with their paths, types, titles, and icons.',
    inputSchema: empty,
  },
  {
    name: 'records_list',
    description: 'Read a collection schema and list its records with their metadata.',
    inputSchema: {
      type: 'object',
      properties: { collection: { ...path, description: 'Path to the Markdown collection page, starting with /.' } },
      required: ['collection'],
    },
  },
  {
    name: 'records_read',
    description: 'Read a Markdown page or record, including metadata, body, and the revision for a guarded write.',
    inputSchema: { type: 'object', properties: { path }, required: ['path'] },
  },
  {
    name: 'records_write',
    description: 'Create or update a Markdown page or record. Pass the revision from records_read when editing and send only changed metadata keys. On conflict, review the current text before retrying with the new revision. Omit revision for legacy unconditional writes.',
    inputSchema: {
      type: 'object',
      properties: {
        path, meta: { type: 'object' }, body: { type: 'string' },
        revision: { type: 'string', description: 'Revision returned by records_read or a conflict.' },
      },
      required: ['path'],
    },
  },
  {
    name: 'space_export',
    description: 'Export the space as paths and raw file contents.',
    inputSchema: empty,
  },
  {
    name: 'packages_list',
    description: 'List installed packages, versions, titles, and contributions.',
    inputSchema: empty,
  },
  {
    name: 'gallery_list',
    description: 'Browse available packages and blueprints and see which are installed.',
    inputSchema: empty,
  },
  {
    name: 'packages_install',
    description: 'Install a registry package and its dependencies into the space.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
  },
  {
    name: 'project_create',
    description: 'Create a project at a space folder from a registry blueprint using default answers.',
    inputSchema: {
      type: 'object',
      properties: {
        blueprint: { type: 'string' },
        at: { type: 'string', description: 'Space folder with a leading slash, for example /clients/acme/.' },
        defaults: { anyOf: [{ const: true }, { type: 'object' }], description: 'Use blueprint defaults or supply a map of answer overrides.' },
      },
      required: ['blueprint', 'at'],
    },
  },
];

// A tool name maps to its API action by its first underscore: records_list -> records.list.
export function toolAction(name: string): string {
  return name.replace('_', '.');
}
