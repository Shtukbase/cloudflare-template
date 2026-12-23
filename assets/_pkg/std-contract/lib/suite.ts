// The shape of a conformance suite and of a follower's adapter (package format 1, checks.md section 4, with the
// contract graph's amendments: extensions, bundles, optional features). A contract's `conformance/suite.ts` exports
// `cases`; a follower's `conformance/<contract-id>.adapter.ts` exports `create` and, when it cannot be created
// everywhere, `runsOn`. The shapes are structural: a suite or an adapter need not import this file.

/** What a case and an adapter get: a fresh empty folder, and the target the runner runs on. */
export type Env = { tmp: string; target: string };

export type Case = {
  /** Stable; the key of the finding a failure gives. By convention `<name>.<what>`; a case for a refused request has
   * `refused` in its id, a case for an unknown wire version has `unknown-version`. */
  id: string;
  /** The rule of the contract this case proves (a `ruleId` of one of its rule pages). */
  norm: string;
  /** One sentence; the finding's `expected`. */
  expects: string;
  /** What a failure means; default `missing`. */
  band?: 'missing' | 'fallbacks';
  /** The optional feature the case needs, or several; skipped unless the adapter lists each of them in `features`. */
  needs?: string | readonly string[];
  /** Passes when it returns, fails when it throws; the error's message is the finding's `found`. For a bundle's own
   * cases the subject is a map from each member contract's id to the member's subject. */
  run(subject: any, env: Env): void | Promise<void>;
};

export type Created = { subject: unknown; dispose?(): void | Promise<void> };

export type Adapter = {
  /** The targets this adapter can be created on; default `["any"]`. */
  runsOn?: string[];
  /** The optional features the follower provides (the `needs` of cases). */
  features?: string[];
  create(env: Env): Created | Promise<Created>;
};

/** Throws with a message that says what was expected and what was found. */
export function equal(actual: unknown, expected: unknown, what = 'value'): void {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a !== e) throw new Error(`${what}: expected ${e}, got ${a}`);
}

/** Throws unless `promise` rejects (or `fn` throws): the request must be refused. */
export async function refuses(fn: () => unknown, what: string): Promise<void> {
  try {
    await fn();
  } catch {
    return;
  }
  throw new Error(`${what} was accepted; it must be refused`);
}

/** The error a question must end with: of the contract's own class, with this code. Anything else, an answer too, fails the case. */
export async function refusal<E extends Error & { code: string }>(what: string, ask: () => unknown, type: abstract new (...args: any[]) => E, code: E['code']): Promise<E> {
  let answer: unknown;
  try { answer = await ask(); } catch (error) {
    if (!(error instanceof type)) throw new Error(`${what} ended with ${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}, not with ${type.name}`);
    if (error.code !== code) throw new Error(`${what} is \`${error.code}\`, not \`${code}\``);
    return error;
  }
  throw new Error(`${what} was answered with ${JSON.stringify(answer)}, not refused as \`${code}\``);
}
