# Card pictures: detailed stickers first

A card picture is the SVG that the canvas shows at the left of a card (the card option `art`, see
["A map on a canvas"](map.md)). **Since 22.12.2026 the owner wants the detailed stickers first and everywhere**: take the
picture from the package `studio-icons` (`shtuk run studio-icons export --split` writes one SVG file per sticker), and draw
a missing one into that set. No muted colours. What follows is the simple set, for a map whose own things no detailed
sticker shows, and for small pictures in rows.

A picture of the simple set is a sticker of the package `shtukbase-icons`: style 79 "sticker, soft coloured outline", and on cards its half sticker `79h` (a coloured outline in
the dark step of each shape's hue, a white rim, a soft shadow). The owner chose the style on 29.11.2026 and confirmed it on
03.12.2026: "cards always carry these stickers; it is our standard style and we use it everywhere". It replaces the flat
style of 28.11.2026. A flat drawing never goes on a card.

**The build holds it.** `shtukbase-lenses build` and `check` refuse a base whose card picture (a field named by `art:`
in a lens) is an SVG that is not a sticker of one of the two sets, and print the command that fixes it.

## Where a picture comes from

1. **Reuse an icon of the registry first.** The registry of `shtukbase-icons`
   (`apps/standard/packages/shtukbase-icons/pages/design/shtukbase-icons/registry.json`) says what each icon means, where
   it fits and where not. The same thing gets the same icon everywhere. Its rules for agents are
   [Icons for agents](../../../shtukbase-icons/pages/design/shtukbase-icons/agents.md).
2. **A new kind of thing: add it to the set.** Draw the flat drawing (below), bring it in with
   `shtuk run shtukbase-icons import <file.svg> --name <name> --write`, add its record to the registry, and render the set
   with `shtuk run shtukbase-icons build --style 79h --out <base>/assets/icons/set` (the set rendered in `79` stays the
   shipped Iconify JSON: build `79` last). The package's tests check the registry (`bun test` in the package).
3. **Pictures that belong to one base only** (a map of the base's own records): keep the flat drawings in
   `<base>/assets/icons/flat/` and render them with `shtuk run shtukbase-icons sticker <base>/assets/icons/flat --out
   <base>/assets/icons`. Run it again after any change to a drawing; `--check` says whether the stickers are fresh.

In every case the record field points at the rendered sticker (`art: /assets/icons/<name>.svg` or
`/assets/icons/set/<name>.svg`), never at a file in `flat/`.

## The flat drawing

You draw only the flat drawing; the renderer adds the outline, the rim and the shadow.

- The canvas is `viewBox="0 0 96 96"`; keep the drawing inside 8 to 88, so the rim and the shadow fit.
- One recognisable thing: two or three big shapes and one or two details. No text, no raster, no gradient, no filter.
- **No plate**: no square, circle or tile behind the thing (SBS-R06). The import drops a shape that covers almost the
  whole canvas as a tile; a window or a board that is the thing itself must stay smaller than about 70 × 70.
- No outline of your own; a line is a stroke at least 2 wide (better 4–6) with round caps.
- Colours: any of the palette below; the import and the sticker action snap every colour to the palette of style 79.
- Only `path`, `rect`, `circle`, `ellipse`, `polygon`, `polyline` and `line`, paint as attributes, no groups with a
  transform.

The helper `node apps/standard/packages/lenses/kit/bin/shtukbase-icons.js` makes a blank (`new`), checks the drafts
(`check <folder>`) and shows a sheet of a folder at card sizes (`sheet`). It works on the flat drafts only; a card shows
what the icon set renders from them.

## Draft palette

| Color | Main | Light shades | Dark shades |
|---|---|---|---|
| red | `#FF7369` | `#FFC2BD`, `#FFE4E1` | |
| orange | `#FFA344` | | `#E8842A` |
| yellow | `#FFDC49` | `#FFF0A8` | `#CB912F`, `#9A6700` |
| green | `#4DAB9A` | `#E4F1EE`, `#9CC8BC`, `#8FD0C3`, `#7CE0B0`, `#6FE3C1` | |
| blue | `#529CCA` | `#DCEEF7`, `#A8D3EC` | `#337EA9` |
| purple | `#9A6DD7` | `#EDE4F7` | `#7A52B8` |
| pink | `#E255A1` | | |
| neutrals | | `#FFFFFF`, `#B4B2AC` | `#3D4A66` |

The palette of the drafts is `PALETTE` in `bin/shtukbase-icons.js`; the palette of the stickers is the one of
[style 79](../../../shtukbase-icons/pages/design/shtukbase-icons/styles/79.md).

## The example

The 14 pictures of `examples/base/`: the flat drawings in `examples/base/assets/icons/flat/`, the stickers the cards show
in `examples/base/assets/icons/`. The file is named as the record (`plants/dill.md` → `assets/icons/dill.svg`).
