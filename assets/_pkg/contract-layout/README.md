# Layout contract v1

A package declares `{layout: shell.html, contract: 1, mode: shell, regions: [tabs, panel]}`
and depends on `contract-layout`. The template has one each of `{{title}}`,
`{{head}}`, `{{nav}}`, `{{main}}` and `{{scripts}}`. The host escapes the
title and supplies trusted HTML for the other slots. Empty slots are valid.
Extra slots belong to the layout. A document layout can supply their
space defaults as a package-relative JSON map via `defaults`.

## Hosts and extensions

- A shell renders its own space navigation and mounts full lens documents.
- A document layout can render trusted app content directly for a Fetch app
  or a static site. In a served space, the same template receives the shared
  shell mount and runs the same full lens documents in sandboxed frames.
- `space.info` returns the space name, the selected layout, lens contributions
  and the optional event channel. `tree` supplies record paths and labels.
  Lens contributions select a record kind through `for` and use `main` or `panel`.
- Lens or page tabs, a panel and split views are optional declared regions. A shell
  without tabs or split opens the requested destination in its main view.
  Panel-only lenses require a panel. Layouts can add their own chrome.

## Lens protocol

Keep the existing `window.shtuk` client at `/_pkg/layout-basic/lens.js`.
Each lens runs with `sandbox="allow-scripts"` and without same-origin access.
The host owns authorization. No token of the space goes into a frame URL or a
message.

**A frame belongs to one lens.** The window of a frame stays the same when its
page goes to another address, so the sender of a message proves nothing. Three
things in `bridge.js` keep another page out, and a shell gets them with
`holdLens(frame, …)` and `fromLens(frame, message)`:

1. a policy on the page of the shell: a frame shows files under `/_pkg/` and
   nothing else, whoever starts the navigation;
2. a secret of the page that `lens.js` puts into every message as `page`; a page
   with another one, or with none, is not answered. A page that speaks the
   messages itself may leave it out and has the other two;
3. a second load of the frame ends it.

The shell then shows a notice in place of the frame, with a button that opens the
lens again. For a lens this means: do not load another address into your own frame
and do not call `location.reload()`; draw again, call `open(path)` for a page of the
space, and give a link out `target="_blank"`. A shell shows no frames but lenses.

| Lens API | Message to the shell |
| --- | --- |
| `call(action, params)` | `call` with action, params and request id |
| `open(path, {lens, mode, part})` | `open` with a path and optional lens, mode and part (a heading of the page) |
| `open('https://…')` | the same message; the shell shows the whole address and a person opens it in a new tab (`openOutside`) |
| `confirm(message)` | `confirm` with a message and request id |
| `ready()` | `ready`, optionally with `ownViews` |
| `at(part)` | `at` with the heading in sight, as a link names it; '' above the first one |
| `unsaved(on)` | `unsaved` with `on`: whether words of the person are not in the space yet |
| `storage.get/set` | `storage` with key, id and optional value |

Replies carry the same id and either a result or an error. An active frame can ask for a confirmation. The result is a boolean for local UI. Action authorization remains with the host.
Shells can send `theme`, `invalidate`, `changed`, `focus` and `part` events. `part` carries the heading a link named; it comes after
the page has said `ready`, also to a page that was open before.
`part` also comes when a person changes to another lens of the same page: it is what the lens before it said by `at`, so both show the same
place. `invalidate` names all `paths` that changed on the disk at once; a lens gets it as `changed` too, with `paths` in place of `path`.
While a lens has said `unsaved(true)`, the browser asks before the page is closed and the shell keeps the frame.
The frame receives its initial path and theme in the URL.

## Theme

Templates link `/_kit/style.css` and `/_kit/components.css`. The host chooses
the style. Use `data-theme` and the existing `lx-theme` preference, falling
back to the system setting. Shells pass the initial theme to frames before
paint and propagate changes to mounted frames.

## Local comparison

Install Basic and Studio into the same space. Start
`shtuk serve --dir <space> --layout layout-basic` and open
`/_layout-preview?path=/leads.md&lens=table` on its printed address.
The page reads from the same space on both sides. Omit the query to start
at the space home. Each side can navigate independently.
