---
type: Package
id: llm-provider
version: 0.1.0
title: "LLM provider"
description: "Settings for an OpenAI-compatible model provider and a tiny streaming client (llm.js) that lenses use."
settings:
  - {key: baseUrl, kind: text, label: "Адрес провайдера", default: "https://openrouter.ai/api/v1"}
  - {key: model, kind: text, label: "Модель", default: "openai/gpt-4o-mini"}
  - {key: apiKey, kind: secret, label: "Ключ API"}
---
# LLM provider

Настройки провайдера модели для чата и других линз: адрес OpenAI-совместимого API,
модель и ключ. Клиент — `llm.js`, без зависимостей.
