# Shtukbase Vault on Cloudflare

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Shtukbase/cloudflare-template/tree/main/vault)

A vault for the keys of your services, in your own Cloudflare account. An agent asks the vault to do something, the vault does it with the
key, and the agent never sees the key. What changes something waits for your yes, as you decide for each agent. Shtukbase has no way
in and is not told that you use it.

## Put it up

1. **Make a key.** A password manager or `openssl rand -hex 32` makes a good one: 24 characters or more. Keep it. It opens the
   vault and seals what is inside, and nobody can replace it for you.
2. **Press Deploy to Cloudflare** and follow the setup. Give the key when it asks for `VAULT_KEY`.
3. **Open the address** that Cloudflare shows at the end and sign in with the key.
4. **Add a service**, then **let an agent in** and say what it may do. The vault shows the agent's own key once.

## Services

- **Customers and sales:** HubSpot, Pipedrive, Attio, Close
- **Messages and mail:** Slack, Telegram, Discord, Resend, Postmark, Brevo, ntfy
- **Support:** Zendesk, Intercom, Crisp
- **Money:** Stripe, Paddle, Wise Business
- **Work:** Linear, Asana, Airtable, Cal.com, Calendly, DocuSeal, GitLab
- **Sites and the web:** Webflow, Ghost, Tavily, Firecrawl

## What an agent may do

| You choose | It means |
| --- | --- |
| nothing | The agent does not see that the service is there |
| only read | It reads. Every change is refused |
| read, and change after your yes | Each change waits in the vault, with everything that would be sent, until you answer |
| read and change | It changes data by itself, and still asks before anything that people see, that is about money or that cannot be undone |

A question shows all that would be sent. Empty lines are counted, signs that cannot be seen are marked, files can be downloaded, and a long text has to
be opened before it can be allowed. A yes sends the call at once, and once only, however often the agent asks. When the line breaks and nobody knows whether
the service did it, the vault does not send it again. "Always allow this" holds for one operation of one agent. It is not offered for letters and messages,
for money and for what cannot be undone. A question that nobody answers ends after seven days.

Agents connect to `https://<your-worker>.workers.dev/mcp` (Streamable HTTP) with their key in the header `Authorization: Bearer <key>`.
The vault has four tools: `services`, `describe`, `run` and `request`.

## How the keys are kept

Each key is sealed with AES-256-GCM. The sealing key is made of `VAULT_KEY`, which Cloudflare keeps as a secret of the Worker, apart from the
data. No page, answer, log line or journal entry shows a key. Whoever controls your Cloudflare account can change the Worker, so
protect that account with a second factor.

## Change the owner's key

Put the present key into a second secret, `npx wrangler secret put VAULT_KEY_BEFORE`, and the new one into `VAULT_KEY`. At its next start the vault
seals everything with the new key. Then remove `VAULT_KEY_BEFORE`. Without the old key the vault stays locked.

If somebody else knew the old key, look through the agents too and take back the keys you do not know: they stay as they are.

## What anybody can see

`/_about` says that this is a Shtukbase vault, and its version. Everything else needs a key.

## Run it on your computer

```sh
npm install
cp .dev.vars.example .dev.vars   # and write a key there
npx wrangler dev
```

`src/worker.js` is one file made from the sources of Shtukbase and left readable. Licensed under Apache-2.0, see [LICENSE](LICENSE).
