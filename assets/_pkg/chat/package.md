---
type: Package
format: 1
id: chat
version: 0.1.4
title: "Chat"
icon: icon.svg
description: "A chat with an agent that knows Shtukbase and works on the space with the same tools as MCP."
requires:
  models-lite: "^0.1.0"
  layout-basic: "^0.1.0"
  reference-values: "^0.1.1"
contributes:
  - {lens: chat, file: lens/chat.html, title: "Чат", for: Space, slot: panel}
follows: [std-package@^1, lens-spec@^0.1.0]
---
# Чат

Простой чат с агентом, который знает Shtukbase и работает с пространством через те же
инструменты, что и MCP (`space.tools`). Сидит в правой панели или в основной области,
подстраивается под ширину. Открытый как файл, чатится с моделью и (в Chrome) работает с
папкой пространства через File System Access API.

## Answer format

Chat chooses its reply locale from the user's text or the answer-language setting.
It applies Reference Values before displaying a completed reply and uses
collection labels when available. Russian replies with leftover Latin words
or internal fields are held back. Links retain their destinations.
