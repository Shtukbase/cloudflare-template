---
type: Package
id: chat
version: 0.1.0
title: "Chat"
description: "A chat with an agent that knows Shtukbase and works on the space with the same tools as MCP."
requires:
  llm-provider: "^0.1.0"
  layout-basic: "^0.1.0"
contributes:
  - {lens: chat, file: lens/chat.html, title: "Чат", for: Space, slot: panel}
---
# Чат

Простой чат с агентом, который знает Shtukbase и работает с пространством через те же
инструменты, что и MCP (`space.tools`). Сидит в правой панели или в основной области,
подстраивается под ширину. Открытый как файл, чатится с моделью и (в Chrome) работает с
папкой пространства через File System Access API.
