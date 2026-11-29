# Record lenses

This package contributes a table and a board for Collection pages and a reading view for Record pages. It uses the layout client's shell protocol and the kit styles served by the host.

From the repository root, run `bun apps/standard/packages/lenses-records/test/serve-fake.ts` to preview eight sample records. Open the printed table URL. For the board, replace `table.html` with `board.html`. For a record, use `record.html?path=/requests/atlas.md`.

The preview serves the real layout client when it exists and uses an in-memory client otherwise.
