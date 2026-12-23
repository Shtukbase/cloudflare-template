---
type: Package
format: 1
id: gallery
version: 0.1.2
title: "Package gallery"
description: "Browse packages and create projects from blueprints inside a space."
icon: icon.svg
requires:
  layout-basic: ^0.1.0
  kit-style: ^0.4.0
  lenses-records: ^0.1.0
contributes:
  - {lens: gallery, file: lens/gallery.html, title: "Галерея", for: Space, slot: panel}
follows: [std-package@^1, lens-spec@^0.1.0]
---

The gallery opens from the sidebar in Basic and from the right panel in Studio. Install packages into the space or give a blueprint a path such as `/clients/acme/` to create a project with its default answers.

On Cloudflare, `bun apps/cloud/deploy.ts --dir "$SPACE_DIR"` builds the gallery catalog itself.
Installable by default: the space's installed packages, Leads, and every public blueprint whose files
and new dependencies stay under 100 000 characters. Add another package or blueprint with `--bundle <id>`
(repeatable); bundles from the previous deploy are kept. Any other card shows the redeploy command:
`--keep-pages` updates the catalog without importing the local pages over the live ones.
Run it from the repository root with `SPACE_DIR` set to the original local space folder.
After an install the shell reads the space's lenses again, so a new lens appears without a reload.
