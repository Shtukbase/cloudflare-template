// A classic script for lenses, also bundled into desktop pages.
(function (root) {
  'use strict';
  const KEY = 'shtuk-llm';
  const defaults = { baseUrl: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini', apiKey: '' };

  function loadSettings() {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
    return Object.fromEntries(Object.entries(defaults).map(([key, value]) => [key, saved?.[key] || value]));
  }

  function saveSettings(settings) {
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch {}
  }

  async function* events(response) {
    if (!response.headers.get('content-type')?.includes('text/event-stream')) {
      yield await response.json();
      return;
    }
    if (!response.body) throw new Error('The model returned an empty stream.');
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let pending = '';
    let finished = false;
    try {
      for (;;) {
        const { value, done } = await reader.read();
        pending += decoder.decode(value, { stream: !done });
        const lines = pending.split('\n');
        pending = lines.pop() ?? '';
        if (done && pending) lines.push(pending);
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const data = line.slice(5).trim();
          if (data === '[DONE]') return;
          if (data) {
            const chunk = JSON.parse(data);
            finished ||= !!chunk.choices?.[0]?.finish_reason;
            yield chunk;
          }
        }
        if (done) {
          if (!finished) throw new Error('The model stream ended before completing the response.');
          return;
        }
      }
    } finally {
      await reader.cancel().catch(() => {});
    }
  }

  /** @returns {import('../contract-models/src/index.ts').CompletionModels} */
  function createModels(endpoint, key = '', extraHeaders = {}) {
    const base = endpoint.replace(/\/+$/, '');
    const groq = /^https:\/\/api\.groq\.com(?::443)?\//i.test(base + '/');
    const headers = { ...extraHeaders, ...(key && { authorization: 'Bearer ' + key }) };
    async function request(route, signal, body) {
      const response = await fetch(base + route, {
        method: body ? 'POST' : 'GET', signal, credentials: 'omit', redirect: 'manual',
        headers: body ? { ...headers, 'content-type': 'application/json' } : headers,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (response.type === 'opaqueredirect' || (response.status >= 300 && response.status < 400)) {
        void response.body?.cancel().catch(() => {});
        throw new Error('LLM Gateway redirect refused');
      }
      if (!response.ok) {
        const detail = await response.json().catch(() => ({}));
        const code = detail?.error?.code;
        const long = code === 'context_length_exceeded' || code === 'context_window_exceeded' || response.status === 413;
        // The words of the server may repeat the request or the key, so only its status and code go on.
        throw Object.assign(new Error(long
          ? 'Conversation exceeds the gateway limit. History was preserved. Select a larger context window or start a new chat.'
          : `LLM Gateway HTTP ${response.status}`), { status: response.status, ...(typeof code === 'string' && { code }) });
      }
      return response;
    }

    return {
      async list(signal) {
        const { data } = await (await request('/models', signal)).json();
        return data.map(({ id }) => id);
      },
      async complete(body, onDelta, signal) {
        // The OpenAI format counts the tokens of a stream only when it is asked to.
        const payload = { ...body, stream: true, stream_options: { include_usage: true, ...body.stream_options } };
        if (groq && Array.isArray(payload.messages)) {
          // Groq returns reasoning in completions but rejects reasoning_content in assistant input.
          payload.messages = payload.messages.map(message => {
            if (message?.role !== 'assistant' || !Object.hasOwn(message, 'reasoning_content')) return message;
            const { reasoning_content, ...history } = message;
            return history;
          });
        }
        const response = await request('/chat/completions', signal, payload);
        const out = { role: 'assistant', content: '', thinking: '', tool_calls: [], finish_reason: undefined, usage: undefined };
        for await (const chunk of events(response)) {
          if (chunk.error) throw new Error('The model stream returned an error.');
          out.usage = chunk.usage ?? out.usage;
          out.finish_reason = chunk.choices?.[0]?.finish_reason ?? out.finish_reason;
          const delta = chunk.choices?.[0]?.delta ?? chunk.choices?.[0]?.message;
          if (!delta) continue;
          out.content += delta.content ?? '';
          out.thinking += delta.reasoning_content ?? delta.reasoning ?? '';
          for (const [index, part] of (delta.tool_calls ?? []).entries()) {
            const call = out.tool_calls[part.index ?? index] ??= { id: '', type: 'function', function: { name: '', arguments: '' } };
            if (part.id) call.id = part.id;
            call.function.name += part.function?.name ?? '';
            call.function.arguments += part.function?.arguments ?? '';
          }
          onDelta?.(delta);
        }
        // Some gateways number the first call 1, after the text.
        out.tool_calls = out.tool_calls.filter(Boolean);
        return out;
      },
    };
  }

  async function chat(settings, messages, tools, onDelta, signal) {
    const body = { model: settings.model, messages };
    if (tools?.length) body.tools = tools.map(({ name, description, inputSchema }) => ({
      type: 'function', function: { name, description, parameters: inputSchema || { type: 'object', properties: {} } },
    }));
    const out = await createModels(settings.baseUrl, settings.apiKey).complete(body, delta => {
      if (delta.content) onDelta?.({ text: delta.content });
      delta.tool_calls?.forEach((call, index) => onDelta?.({ toolCall: call.index ?? index }));
    }, signal);
    const toolCalls = out.tool_calls;
    toolCalls.forEach((call, index) => { call.id ||= `call_${index}_${Date.now()}`; });
    return { role: out.role, content: out.content, ...(toolCalls.length ? { tool_calls: toolCalls } : {}) };
  }

  root.shtukLLM = { createModels, chat, loadSettings, saveSettings, defaults };
})(globalThis);
