const systemFolders = new Set(['/base', '/design', '/norms']);

// A node can be a page, a folder with a landing page, or a folder with no page of its own.
export function groupSidebar(pages, locale = 'ru') {
  const folders = new Map();
  const russian = locale.toLowerCase().startsWith('ru');
  const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
  const parentPath = (path) => path.slice(0, path.lastIndexOf('/'));
  const folder = (key) => {
    if (!folders.has(key)) {
      const title = key === '/norms/rules' ? (russian ? 'Правила' : 'Rules') : key.split('/').pop();
      const node = { key, title, page: null, children: [] };
      folders.set(key, node);
      if (key) folder(parentPath(key)).children.push(node);
    }
    return folders.get(key);
  };

  const root = folder('');
  const collections = new Set(pages.filter((page) => page.type === 'Collection').map((page) => page.path.slice(0, -3)));
  const visible = pages.filter((page) => {
    for (let dir = parentPath(page.path); dir; dir = parentPath(dir)) {
      if (collections.has(dir)) return false;
    }
    return true;
  });
  for (const page of visible) folder(parentPath(page.path));
  for (const page of visible) {
    const dir = parentPath(page.path);
    const index = dir && page.path === dir + '/index.md' && page.type !== 'Collection';
    const landing = index ? folder(dir) : folders.get(page.path.slice(0, -3));
    if (landing && page.path !== '/index.md') {
      // An explicit folder index wins over the same-named sibling page. Keep both reachable.
      if (index && landing.page) landing.children.push(pageNode(landing.page));
      if (index || !landing.page) {
        landing.page = page;
        if (landing.key !== '/norms/rules') landing.title = page.title;
        continue;
      }
      landing.children.push(pageNode(page));
      continue;
    }
    folder(dir).children.push(pageNode(page));
  }

  const sort = (a, b) => collator.compare(a.title, b.title) || a.key.localeCompare(b.key, locale);
  for (const node of folders.values()) node.children.sort(sort);
  const home = root.children.find((node) => node.key === '/index.md');
  // System folders become flat, named groups: no English folder names, no deep nesting.
  const names = { '/base': ['Основа', 'Basics'], '/design': ['Оформление', 'Design'], '/norms': ['Правила', 'Rules'] };
  const flat = (node) => [...(node.page ? [pageNode(node.page)] : []), ...node.children.flatMap((child) =>
    child.children.length ? flat(child) : [child])];
  const system = root.children.filter((node) => systemFolders.has(node.key)).map((node) => ({
    key: node.key, title: names[node.key][russian ? 0 : 1], page: null, children: flat(node).sort(sort),
  }));
  const main = root.children.filter((node) => node !== home && !systemFolders.has(node.key));
  if (home) main.unshift(home);
  if (system.length) main.push({
    key: 'system', title: russian ? 'Устройство пространства' : 'How this space works',
    page: null, children: system, collapsed: true,
  });
  return main;
}

function pageNode(page) {
  return { key: page.path, title: page.title, page, children: [] };
}
