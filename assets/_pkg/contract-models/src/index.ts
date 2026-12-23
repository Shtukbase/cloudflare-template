// The types of contract-models: how a program asks a language model, and how a choice of a model and its receipt
// travel between hosts. A model that runs where the program runs has its weights in contract-model-runtime.

export interface CompletionDelta {
  content?: string | null;
  reasoning_content?: string;
  reasoning?: string;
  tool_calls?: Array<{
    index?: number;
    id?: string;
    function?: { name?: string; arguments?: string };
  }>;
}

export interface Completion {
  role: 'assistant';
  content: string;
  thinking: string;
  /** In the order of the model, without gaps. */
  tool_calls: Array<{
    id: string;
    type: 'function';
    function: { name: string; arguments: string };
  }>;
  /** Why the answer ended. After `length` and `content_filter` its text is cut, so do not take it for the whole. */
  finish_reason?: string;
  /** Absent when nobody counted. */
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    prompt_tokens_details?: { cached_tokens?: number };
    prompt_cache_hit_tokens?: number;
  };
}

export interface CompletionModels {
  /** The names `complete` takes in `request.model`. */
  list(signal?: AbortSignal): Promise<string[]>;
  /** `request` is a chat completion in the OpenAI format; the parts come through `onDelta`, the whole answer at the end. */
  complete(request: object, onDelta?: (delta: CompletionDelta) => void, signal?: AbortSignal): Promise<Completion>;
}

/** Pin a billing connection and credential generation before admitting a model effect. */
export type ModelLimits = { input: number; output: number };
export type ModelSelection = { connectionId: string; generation: number; model: string; limits?: ModelLimits };

/** The host resolves these identities from the current account and execution lease. */
export type ModelExecutionScope = {
  accountId: string;
  hostId: string;
  chatId: string;
  streamId: string;
  projectId?: string;
};

export type ModelPlacement = { kind: 'vault' } | { kind: 'native'; hostId: string };
export type ModelConnectionState = 'not_configured' | 'unverified' | 'ready' | 'needs_sign_in' | 'rate_limited' | 'host_offline' | 'revoked';

export type ModelConnection = {
  id: string;
  label: string;
  provider: string;
  credentialType: 'api-key' | 'native-session';
  generation: number;
  placement: ModelPlacement;
  state: ModelConnectionState;
  lastVerifiedAt: number | null; // Unix milliseconds
};

export type ModelDispatch = ModelSelection & {
  effectId: string;
  scope: ModelExecutionScope;
  request: Readonly<Record<string, unknown>>;
};

export type ModelError = 'connection_required' | 'access_denied' | 'invalid_request' | 'stale_generation'
  | 'model_unavailable' | 'needs_sign_in' | 'rate_limited' | 'host_offline' | 'revoked' | 'cancelled'
  | 'provider_failed' | 'outcome_unknown';

export type ModelResult<T> = { result: T } | { error: ModelError };

export type ModelReceipt = ModelSelection & {
  effectId: string;
  provider: string;
  placement: ModelPlacement;
  scope: ModelExecutionScope;
};

export type ModelDispatchResult =
  | { result: Completion; receipt: ModelReceipt }
  | { error: ModelError; receipt?: ModelReceipt };
