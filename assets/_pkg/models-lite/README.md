# Models Lite

Load `llm.js` to list models and stream OpenAI-compatible chat completions.
The classic script supports both packaged lenses and desktop pages. The lens
adapter retains existing provider settings and the `shtukLLM.chat` entry point.

For browser development, run `bun --no-env-file apps/chat-desk/proxy.ts`.
The relay binds to loopback and reads `SHTUK_LLM_API_KEY` from the environment
or `~/.config/shtukbase/.env`. Set `SHTUK_LLM_GATEWAY_URL` to use a different
OpenAI-compatible endpoint. The chat can also select a gateway directly.

`complete` keeps `std-openai-compatible`: it reads a stream from any server, gives the reason to end in
`finish_reason` (`length` means the answer is cut), and a refusal is an error with `status` and `code`. It asks once; to
wait for a limit is up to the page. `completions-kit` is the client for programs that can load a module.
