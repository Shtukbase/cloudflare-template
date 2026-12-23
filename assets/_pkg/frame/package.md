---
type: Package
format: 1
id: frame
version: 0.1.2
title: "Project frame"
icon: icon.svg
description: "What a project starts with: the home page, the page \"How the base is built\" and the health log. The other pages of the base's structure are brought by their own packages."
requires: {collections: ^0.2.0}
follows: [std-package@^1]
---

# Project frame

## What it is

The package puts the project's skeleton into it: the home page, the page "How the base is built" and the health log. The
packages of layers, contours and lenses depend on it.

## File map

- `/index.md`: the home page: where we are now and the road through the sections.
- `/base.md`: "How the base is built": which pages all layers share, and which package brings each.
- `/base/health.md`: the health log.

## Start here

Open `/index.md` after the installation and write there what the project is about. The frame comes with any package that
requires it, so it is rarely installed by name: `shtuk install frame`.

## Conventions

- Here: the home page, "How the base is built" and the health log. Collections and field kinds are the package `collections`;
  the "Where things lie" map is `layers`; contours are `contours`; lenses are `lenses`; the project ontology is `ontology`.
- The package accounting (`/base/packages.md`, `.shtukbase/packages.lock`) is written by the tool that installs packages; this
  package does not draw these pages.
- The health log generator is not assigned to the project (the field `generator` is empty).

## Checks

The package has no norms: the frame pages require nothing, there is nothing to check in them.

## Examples

```sh
shtuk init ../my-project --blueprint blueprint-csip --defaults
cat ../my-project/index.md ../my-project/base.md
```

## Related

`collections` · `layers` · `contours` · `lenses` · `ontology`.

## Sources

Taken from the package `base` 0.2.3 (the home page, "How the base is built", "Base health"). The page "Base rules" was not
carried over: it is a table of rules, most of which have no enforcer. The rules with a check went as norms into the packages
where their checks lie.
