# Blueprint: leads

A small-business lead tracker with a space home, one collection, and ten fictional sample leads.

From the repository root:

```sh
bun apps/shtuk/src/cli.ts init /tmp/leads --blueprint apps/standard/packages/blueprint-leads --defaults
bun apps/shtuk/src/cli.ts check --dir /tmp/leads
```

Pass `--fact 'business.name=Your studio'` to set the home page title.
