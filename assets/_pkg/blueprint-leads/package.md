---
type: Package
id: blueprint-leads
version: 0.1.0
title: "Blueprint: leads"
icon: icon.svg
description: "Пространство для малого бизнеса, где видно каждую заявку и дату следующего шага."
includes:
  - {package: kit-style, version: ^0.4.0}
  - {package: layout-basic, version: ^0.1.0}
  - {package: lenses-records, version: ^0.1.0}
  - {package: collections, version: ^0.2.0}
questions:
  - {fact: business.name, ask: "Как называется ваш бизнес?", default: "Моя студия"}
checks:
  - {id: lead-required, file: checks/lead-required.ts, norm: /norms/rules/lead-required.md, mode: enforce, needs: files}
  - {id: won-amount, file: checks/won-amount.ts, norm: /norms/rules/won-amount.md, mode: warn, needs: files}
---
