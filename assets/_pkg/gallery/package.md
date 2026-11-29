---
type: Package
id: gallery
version: 0.1.0
title: "Package gallery"
description: "Browse packages and create projects from blueprints inside a space."
icon: icon.svg
requires:
  layout-basic: ^0.1.0
  kit-style: ^0.4.0
contributes:
  - {lens: gallery, file: lens/gallery.html, title: "Галерея", for: Space}
---

The gallery opens from the space sidebar. Install packages into the space or give a blueprint a path such as `/clients/acme/` to create a project with its default answers.
