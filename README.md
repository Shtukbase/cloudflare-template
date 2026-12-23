# Shtukbase Space on Cloudflare

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Shtukbase/cloudflare-template)

A Shtukbase space in your own Cloudflare account. It is one Worker with one SQLite Durable Object. Your pages, people and
keys live in that object, in your account. Shtukbase has no way in and is not told that you use it.

## Put it up

1. **Make a key.** A password manager or `openssl rand -hex 32` makes a good one: 24 characters or more. Keep it, you sign in with it.
2. **Press Deploy to Cloudflare** and follow the setup. Give the key when it asks for `SPACE_TOKEN`.
3. **Open the address** that Cloudflare shows at the end and sign in with the key. To sign out in this browser, open `/_login` there.
4. **Choose what to start with**, or an empty space:

- **Leads inbox.** Leads from the site, email and Telegram in one queue. An agent drafts the answer, you approve it.
- **Content and social.** An idea, a draft, a style check and publishing. Two agents and you.
- **Reviews and maps.** A queue of answers to reviews. The manager sees complaints first.
- **Lead generator.** Every day an agent finds companies that fit and drafts the first letter.
- **Company OS.** Who may do what, what AI costs, and a record of every call.
- **Leads and sales.** Every lead and the date of its next step on one board.
- **Local events.** Every day an agent collects what is on nearby and writes a weekly digest.

It fits the free plan of Cloudflare for a small team. The limits and prices are Cloudflare's own.

## Connect an agent

The address for agents is `https://<your-worker>.workers.dev/mcp` (Streamable HTTP). A client that can sign in asks you in the
browser what it may do. Another one takes the key in a header:

```sh
claude mcp add --transport http shtukbase https://shtukbase-space.example.workers.dev/mcp \
  --header "Authorization: Bearer ${SPACE_TOKEN}"
```

The key of the owner opens everything. For a colleague or an agent make a key of its own, which can be taken back:

```sh
curl https://shtukbase-space.example.workers.dev/_api -H "Authorization: Bearer ${SPACE_TOKEN}" \
  -H 'Content-Type: application/json' -d '{"do": "members.add", "name": "Anna", "role": "editor"}'
```

`viewer` reads, `editor` also writes, `owner` also lets people in. `members.list` shows them, `members.remove` with an `id` takes a key back.

## What anybody can see

`/_about` says that this is a Shtukbase space, its version and whether it was started, so that a list of your places can show that it
answers. The look and the code of the pages are open too: style sheets, scripts and `.svg` pictures under `/_kit/` and `/_pkg/`, also those you put
into the folder `design/kit-style`. Everything else needs a key.

## Update

The button made a copy of this repository in your account and connected it to the Worker. Take the new files of this repository into
that copy and push: Cloudflare puts them up, and the pages, people and keys stay.

## Change the key

`npx wrangler secret put SPACE_TOKEN`, or the settings of the Worker in Cloudflare. The old key stops at once.

## Run it on your computer

```sh
npm install
cp .dev.vars.example .dev.vars   # and write a key there
npx wrangler dev
```

`src/worker.js` is one file made from the sources of Shtukbase and left readable. Licensed under Apache-2.0, see [LICENSE](LICENSE).
