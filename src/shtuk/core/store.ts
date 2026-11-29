export interface Store {
  get(path: string): Promise<string | null>;
  put(path: string, text: string): Promise<void>;
  list(prefix: string): Promise<string[]>;
}

export function isSpacePath(path: unknown): path is string {
  return typeof path === 'string' && path.startsWith('/') && !/[\\\0]/.test(path)
    && path.slice(1).split('/').every((part) => part && !part.startsWith('.'));
}
