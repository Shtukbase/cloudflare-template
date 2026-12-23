---
type: Collection
title: "Payments"
icon: "🧾"
description: "Tickets, beds and fees of the trip: how much and whether it is paid."
itemType: Payment
items: {mode: path, path: /payments, recursive: false}
writeTo: /payments
properties:
  description: {kind: text, label: "Gist", required: true}
  statement: {kind: text, label: "Text"}
  amount: {kind: number, label: "Amount, crowns"}
  order: {kind: number, label: "Order"}
  status:
    kind: select
    label: "State"
    required: true
    options:
      - {name: due, label: "To pay", color: yellow}
      - {name: paid, label: "Paid", color: green}
---

One payment is one page. A step names what has to be paid for it in its field "To pay"; a return ticket is one payment that two steps point to.
The [route map](/route.html) shows only such payments: [A new rucksack](/payments/rucksack.md) belongs to no step and is not on the map.
