---
type: Lens
title: Base ontology
icon: "🧬"
description: "Which record types the base has, how many of them, and by which fields they link to each other"
template: types
skipTypes: [Collection, Contour, Phase, Page, Lens, Project]
skipFields: [sourceDocs, sourceMeetings]
layout:
  columns: "250px 250px 520px 270px"
  stacks:
    - [business]
    - [deal]
    - [product]
    - [ops, decisions, questions, research, executor, work, documents]
layers:
  - {id: business, title: Business, hint: how the customer is organized, color: green}
  - {id: deal, title: Deal, hint: terms and course of work, color: orange}
  - {id: product, title: Product, hint: what we build, color: blue, columns: 2}
  - {id: ops, title: Operations, color: teal}
  - {id: decisions, title: Decisions, color: purple}
  - {id: questions, title: Questions, color: pink}
  - {id: research, title: Research, color: brown}
  - {id: documents, title: Documents, color: gray}
  - {id: work, title: Work, color: yellow}
  - {id: executor, title: Contractor, color: red}
---

Record types by the base's layers. The number on a card is how many records of this type there are.
An arrow from type A to type B means: records of A have a field with a link to records of B.
The arrow's label is the field names and how many such links there are in all.

Links to source documents and meetings (`sourceDocs`, `sourceMeetings`) are not drawn: there are too many.

Click a type — the collection opens with its description, fields and the list of records.
