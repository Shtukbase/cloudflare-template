# Shtukbase Space on Cloudflare

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Shtukbase/cloudflare-template)

Run a Shtukbase space in your own Cloudflare account. The Worker serves the browser shell and MCP endpoint. A SQLite-backed Durable Object stores your Markdown files.

1. Click **Deploy to Cloudflare** and follow Cloudflare's setup. Generate a random token of at least 32 letters and digits in your password manager, or use `openssl rand -hex 32`. Save it and enter it as the `SPACE_TOKEN` secret.
2. Open the deployed Worker's URL and sign in with the same token.
3. Choose **Leads** for an empty lead tracker or **Empty space** to start with a home page. Both open in Studio. Open the gallery to create a project from a blueprint later.

## Connect an agent

Add an MCP server using Streamable HTTP at `https://<your-worker>.workers.dev/mcp`. Set its `Authorization` header to `Bearer <your-space-token>`.

For example, with Claude Code and the token already in your shell environment:

```sh
claude mcp add --transport http shtukbase https://shtukbase-space.example.workers.dev/mcp \
  --header "Authorization: Bearer ${SPACE_TOKEN}"
```

Use the Worker's full hostname from Cloudflare. The token gives the agent read and write access to the space.

If available in your deployment, add that MCP URL as a custom connector in your client and follow its OAuth sign-in prompts.

## Set up chat

Open **Chat** in Studio's side panel. Enter your model provider's API key in the chat settings. You can also set the provider URL and model there.

## Update

For a new copy, run the Deploy to Cloudflare button again. To update an existing space, pull the latest template changes into the Git repository connected to its Worker and sync that repository with GitHub. Workers Builds deploys the changes to the same Worker and keeps its Durable Object data.

To add a package that needs a redeploy, run the gallery card's export command from the Shtukbase
monorepo. Set `TEMPLATE_EXPORT` to a new directory and repeat `--bundle <id>` for any extra packages
you already ship. Copy the export's `assets/_registry.json` into the repository connected to the
Worker and sync it with GitHub.

## Run locally

Run `bun install`. Copy `.dev.vars.example` to `.dev.vars` and set a local token. Run `bunx wrangler dev --local`, open the local URL, and sign in with that token.

Licensed under Apache-2.0. See [LICENSE](LICENSE).
